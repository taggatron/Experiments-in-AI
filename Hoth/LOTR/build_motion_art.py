"""Bake strictly rigid-body motion sheets from the original transparent paintings (ZERO TPS rubber warping!)."""
from math import cos, pi, sin
from pathlib import Path

import numpy as np
from PIL import Image
from combat_art import COMBAT, CombatPainting
from rigid_motion import (
    BIPED_SPECS,
    FLYER_SPECS,
    QUADRUPED_SPECS,
    RigidBipedRig,
    RigidFlyerRig,
    RigidQuadrupedRig,
    make_placer,
)

GAME = Path(__file__).resolve().parent / 'game'
FRAMES = 24
TAU = 2 * pi

FOOT_UNITS = (set(BIPED_SPECS) | {'17'}) - {'35', '36'}

# Visible wheel faces in a 300 by 280 reference view. Axle points project slightly
# down the image, so the wheel plane is an inclined ellipse, not a screen-space circle.
WHEELS = {
    '21': [(147,240,21,34,-.44),(271,181,16,28,-.40),(41,177,11,19,-.43)],
    '27': [(181,236,17,32,.42),(265,192,13,23,.34)],
    '29': [(181,242,18,30,.54),(273,198,16,26,.54)],
}


def rolling_pose(kind, phase, grid):
    source = grid.copy()
    for cx,cy,rx,ry,tilt in WHEELS[kind]:
        x,y = (grid * [300,280] - [cx,cy]).T
        u = (x*cos(tilt) + y*sin(tilt))/rx
        v = (-x*sin(tilt) + y*cos(tilt))/ry
        inside = u*u + v*v <= 1
        angle = TAU*phase*(1 if kind=='21' else -1)
        dx = rx*(cos(angle)*u+sin(angle)*v)
        dy = ry*(-sin(angle)*u+cos(angle)*v)
        source[inside,0] = (cx + dx[inside]*cos(tilt)-dy[inside]*sin(tilt))/300
        source[inside,1] = (cy + dx[inside]*sin(tilt)+dy[inside]*cos(tilt))/280
    return source


def bake(kind):
    im = Image.open(GAME / f'{kind}.png').convert('RGBA')
    is_foot = kind in FOOT_UNITS
    resolution = 192 if is_foot else 256
    w, h = [round(d * resolution / max(im.size) / 8) * 8 for d in im.size]
    pad = .30 if kind in ('30', 'eagle') or is_foot else .125
    px, py = round(w * (.65 if kind in COMBAT else pad)), round(h * pad)
    fw, fh = w + 2 * px, h + 2 * py
    frames = FRAMES + (24 if kind in COMBAT else 12 if is_foot else 0)
    sheet = Image.new('RGBA', (6 * fw, (frames // 6) * fh))

    def canvas():
        return Image.new('RGBA', (fw, fh))

    place_rigid = make_placer(im.size, (w, h), fw, fh, px, py)

    if kind in WHEELS:
        raster = im.convert('RGBa').resize((w, h), Image.Resampling.LANCZOS)
        coords = np.indices((h, w))[::-1].reshape(2, -1).T / [w, h]
        pixels = np.asarray(raster).astype(float)
    else:
        rigid_rig = None
        if kind in BIPED_SPECS:
            rigid_rig = RigidBipedRig(kind, im)
        elif kind in QUADRUPED_SPECS:
            rigid_rig = RigidQuadrupedRig(kind, im)
        elif kind in FLYER_SPECS:
            rigid_rig = RigidFlyerRig(kind, im)

    if kind in COMBAT:
        painting = CombatPainting(kind, im.convert('RGBa'))
        scale = np.array([w, h]) / im.size
        origin = np.array([px, py])

        def point(p):
            return origin + np.asarray(p) * scale

        def place(layer, pivot, dest, rotation):
            inverse = np.linalg.inv(np.diag(scale) @ rotation)
            offset = pivot - inverse @ point(dest)
            matrix = np.column_stack((inverse, offset)).ravel()
            return layer.convert('RGBa').transform((fw, fh), Image.Transform.AFFINE, matrix, Image.Resampling.BICUBIC).convert('RGBA')

    for frame in range(frames):
        action = frame >= FRAMES
        phase = (frame - FRAMES) / (frames - FRAMES - 1) if action else frame / FRAMES
        if kind in WHEELS:
            uv = np.clip(rolling_pose(kind, phase, coords) * [w, h], [0, 0], [w - 1, h - 1])
            x, y = uv.astype(int).T
            fx, fy = (uv - uv.astype(int)).T[:, :, None]
            nx, ny = np.minimum(x + 1, w - 1), np.minimum(y + 1, h - 1)
            color = ((1 - fx) * pixels[y, x] + fx * pixels[y, nx]) * (1 - fy) + ((1 - fx) * pixels[ny, x] + fx * pixels[ny, nx]) * fy
            wheel = Image.frombytes('RGBa', (w, h), color.astype('uint8').tobytes())
            pose = Image.new('RGBA', (fw, fh))
            pose.paste(wheel.convert('RGBA'), (px, py))
        elif kind in COMBAT and (action or kind == '17'):
            pose = painting.pose(phase, not action, place, point, canvas)
        elif kind in BIPED_SPECS:
            pose = rigid_rig.render_action(phase, place_rigid, canvas) if action else rigid_rig.render_walk(phase, place_rigid, canvas)
        elif kind in QUADRUPED_SPECS:
            pose = rigid_rig.render_walk(phase, place_rigid, canvas)
        elif kind in FLYER_SPECS:
            pose = rigid_rig.render_flight(phase, place_rigid, canvas)
        else:
            raise ValueError(f'Unhandled motion unit: {kind}')
        sheet.paste(pose, (frame % 6 * fw, frame // 6 * fh))

    if kind in ('17', '23'):
        if kind == '23':
            painting.prepare_orc_guard()
        guard_sheet = Image.new('RGBA', (6 * fw, 2 * fh))
        for f in range(12):
            lift = f / 11
            pose = (painting.orc_guard_pose(lift, place) if kind == '23'
                    else painting.sword_pose(0, place, canvas, guard=lift))
            guard_sheet.paste(pose, (f % 6 * fw, f // 6 * fh))
        guard_sheet.save(GAME / f'guard_{kind}.webp', quality=92, method=5)
    sheet.save(GAME / f'motion_{kind}.webp', quality=89, method=5)
    print(f'Baked rigid motion_{kind}.webp ({sheet.width}x{sheet.height}, {frames} frames)')


if __name__ == '__main__':
    all_kinds = sorted(FOOT_UNITS, key=int) + sorted(WHEELS.keys(), key=int) + ['20', '28', '30', '35', '36', 'eagle']
    for kind in all_kinds:
        bake(kind)
