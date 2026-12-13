"""Process the photorealistic Mordor Siege Catapult sprite into:
  - LOTR/game/46.png             (cleanly chroma-keyed, halo-decontaminated idle sprite)
  - LOTR/game/motion_46.webp     (24-frame 6x4 rigid-body locomotion sheet: spinning wheels, gears & striding Orc crew!)
  - LOTR/game/catapult_fire.webp (12-frame 6x2 firing throw-arm launch, impact shudder & winch reload animation!)
  - LOTR/art-raw/qc_catapult.jpg (visual QC of idle, rolling motion poses & firing launch sequence!)
"""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
GAME_DIR = ROOT / 'game'
RAW_DIR = ROOT / 'art-raw'

SRC_PATH = Path('/Users/danieltagg/.gemini/antigravity/brain/63560ea6-0ce2-4e23-beaa-698e96892a06/mordor_siege_catapult_sprite_1797173991922.jpg')

# Shared tight crop in original 1152x864 coordinates
CROP_BOX = (100, 90, 1072, 796)  # 972 x 706
CROP_W = CROP_BOX[2] - CROP_BOX[0]
CROP_H = CROP_BOX[3] - CROP_BOX[1]


def chroma_key_magenta(im_rgb):
    """Exact magenta (#FF00FF) chroma-key removal + edge spill decontamination (preserves fiery orange boulder & dark wood)."""
    arr = np.asarray(im_rgb.convert('RGB'), dtype=np.float32)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    # Magenta dominance metric: high R & B compared to G, and R ≈ B (warm fire has high R, mid G, LOW B -> safely untouched!)
    rb_min = np.minimum(r, b)
    mag_excess = rb_min - g
    rb_diff = np.abs(r - b)
    key = np.clip((mag_excess - 38.0) / 72.0, 0.0, 1.0) * np.clip((110.0 - rb_diff) / 65.0, 0.0, 1.0)
    alpha = np.clip(1.0 - key, 0.0, 1.0)
    alpha = np.where(alpha < 0.06, 0.0, np.where(alpha > 0.92, 1.0, alpha))

    # Decontaminate magenta fringe on semi-transparent boundary pixels (only where B is also elevated near R!)
    edge = (alpha > 0.01) & (alpha < 0.99)
    spill = np.maximum(0.0, np.minimum(r, b) - g - 12.0) * np.clip((120.0 - rb_diff) / 65.0, 0.0, 1.0)
    decont = np.where(edge | (mag_excess > 18.0), spill, 0.0)
    r2 = np.clip(r - decont * 0.92, 0, 255)
    b2 = np.clip(b - decont * 0.95, 0, 255)
    g2 = np.clip(g + decont * 0.08, 0, 255)

    out = np.stack([r2, g2, b2, alpha * 255.0], axis=-1)
    return Image.fromarray(np.uint8(np.clip(out, 0, 255)), 'RGBA')


def rotate_elliptical_wheel(arr, cx, cy, rx, ry, angle_rad, clip_mask=None):
    """Rigidly rotate an isometric elliptical spoked wheel disc around (cx, cy) without squishing."""
    H, W = arr.shape[:2]
    x0 = max(0, int(cx - rx - 3))
    y0 = max(0, int(cy - ry - 3))
    x1 = min(W, int(cx + rx + 4))
    y1 = min(H, int(cy + ry + 4))
    if x1 <= x0 or y1 <= y0:
        return arr

    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    ux = (xx - cx) / rx
    uy = (yy - cy) / ry
    r2 = ux * ux + uy * uy
    mask = r2 <= 0.94
    if not np.any(mask):
        return arr

    w_m = np.clip((0.94 - r2) / 0.16, 0.0, 1.0)
    if clip_mask is not None:
        w_m *= clip_mask[y0:y1, x0:x1]

    c, s = math.cos(-angle_rad), math.sin(-angle_rad)
    sx = cx + (ux * c - uy * s) * rx
    sy = cy + (ux * s + uy * c) * ry

    ix0 = np.clip(np.floor(sx).astype(np.int32), 0, W - 2)
    iy0 = np.clip(np.floor(sy).astype(np.int32), 0, H - 2)
    fx = (sx - ix0).astype(np.float32)
    fy = (sy - iy0).astype(np.float32)
    sampled = (
        arr[iy0, ix0] * ((1 - fx) * (1 - fy))[:, :, None] +
        arr[iy0, ix0 + 1] * (fx * (1 - fy))[:, :, None] +
        arr[iy0 + 1, ix0] * ((1 - fx) * fy)[:, :, None] +
        arr[iy0 + 1, ix0 + 1] * (fx * fy)[:, :, None]
    )
    out = arr.copy()
    sub = out[y0:y1, x0:x1]
    wm3 = (w_m * (sub[:, :, 3] > 200))[:, :, None]
    out[y0:y1, x0:x1] = sampled * wm3 + sub * (1.0 - wm3)
    return out


def build_rolling_frame(base_rgba, phase):
    """Synthesize one rigid-body rolling & pushing frame (phase in [0..1]):
    - All 3 iron-rimmed wooden spoked siege wheels + toothed side gear spin smoothly 0..2*pi!
    - Rear Orc siege engineer strides rigidly with alternating legs & subtle push heave!
    - Subtle heavy timber frame rolling rumble (1.4px vertical bounce) synced to wheel spokes!"""
    W, H = base_rgba.size
    rad = phase * 2.0 * math.pi
    arr = np.asarray(base_rgba, dtype=np.float32)

    sx = W / float(CROP_W)
    sy = H / float(CROP_H)

    def cxy(ox, oy):
        return (ox - CROP_BOX[0]) * sx, (oy - CROP_BOX[1]) * sy

    # Mask protecting the front-left diagonal strut from being rotated with the far-left wheel
    strut_protect = Image.new('L', (W, H), 255)
    ImageDraw.Draw(strut_protect).polygon([
        cxy(185, 420), cxy(305, 420), cxy(265, 625), cxy(175, 595)
    ], fill=0)
    far_clip = np.asarray(strut_protect.filter(ImageFilter.GaussianBlur(radius=1.0)), dtype=np.float32) / 255.0

    # Spin spoked wheels counter-clockwise (catapult moves LEFT!)
    wheels = [
        (515, 704, 60, 76, None),      # Prominent front-near wheel
        (852, 536, 58, 74, None),      # Prominent rear-near wheel
        (166, 535, 46, 74, far_clip),  # Far-left front wheel (behind diagonal strut)
        (634, 586, 22, 26, None),      # Side toothed iron drive gear
    ]
    for wx, wy, wrx, wry, cmask in wheels:
        cx, cy = cxy(wx, wy)
        arr = rotate_elliptical_wheel(arr, cx, cy, wrx * sx, wry * sy, -rad, cmask)

    # Rear Orc rigid-body leg articulation (alternating pushing stride — zero rubber squishing!)
    def articulate_part(src_arr, poly_orig, pivot_orig, ang_deg, dx_orig=0.0, dy_orig=0.0):
        m_part = Image.new('L', (W, H), 0)
        ImageDraw.Draw(m_part).polygon([cxy(px, py) for px, py in poly_orig], fill=255)
        lm = np.asarray(m_part.filter(ImageFilter.GaussianBlur(radius=0.9)), dtype=np.float32) / 255.0
        part_rgba = src_arr.copy()
        part_rgba[:, :, 3] *= lm
        part_im = Image.fromarray(np.uint8(np.clip(part_rgba, 0, 255)), 'RGBA')
        hx, hy = cxy(*pivot_orig)
        rot = part_im.rotate(ang_deg, resample=Image.Resampling.BICUBIC, center=(hx, hy))
        if abs(dx_orig) > 0.01 or abs(dy_orig) > 0.01:
            tmp = Image.new('RGBA', (W, H), (0, 0, 0, 0))
            tmp.alpha_composite(rot, (int(round(dx_orig * sx)), int(round(dy_orig * sy))))
            rot = tmp
        return rot, lm

    orc_front_leg = [(944, 444), (1000, 444), (1002, 566), (928, 566)]
    orc_back_leg  = [(1000, 434), (1070, 434), (1070, 542), (1000, 542)]

    a_f = math.sin(rad) * 13.0
    a_b = -math.sin(rad) * 13.0
    rot_f, m_f = articulate_part(arr, orc_front_leg, (978, 446), a_f, dy_orig=max(0.0, -math.sin(rad)) * -5.0)
    rot_b, m_b = articulate_part(arr, orc_back_leg,  (1018, 440), a_b, dy_orig=max(0.0,  math.sin(rad)) * -5.0)

    # Erase static rear Orc lower legs from body chassis before compositing articulated legs underneath tunic!
    erase_m = np.clip(m_f + m_b, 0.0, 1.0)
    body_arr = arr.copy()
    body_arr[:, :, 3] *= (1.0 - erase_m)
    body_im = Image.fromarray(np.uint8(np.clip(body_arr, 0, 255)), 'RGBA')

    bob_y = int(round(math.sin(rad * 2.0) * (1.8 * sy)))
    heave_x = int(round(math.sin(rad) * (2.2 * sx)))

    canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    canvas.alpha_composite(rot_b, (heave_x, bob_y))
    canvas.alpha_composite(rot_f, (heave_x, bob_y))
    canvas.alpha_composite(body_im, (0, bob_y))
    return canvas


def build_firing_sheet(cropped_rgba, cw, ch, pad_x, pad_y):
    """Build 12-frame 6x2 throwing-arm launch, crossbeam slam & winch-reload animation sheet!
    Frames 0-1:  Arm pulls slightly back under tension (windup) + glowing embers flare
    Frames 2-4:  Arm whips VIOLENTLY counter-clockwise forward up to slam against the padded rope crossbeam!
    Frames 5-6:  Impact recoil shudder, empty iron cage at stop beam (boulder launched!)
    Frames 7-11: Rear Orc winches throwing arm smoothly back down to cocked ready pose with fresh magma boulder!
    """
    base = cropped_rgba.resize((cw, ch), Image.Resampling.LANCZOS)
    arr = np.asarray(base, dtype=np.float32)
    W, H = cw, ch
    sx = W / float(CROP_W)
    sy = H / float(CROP_H)

    def cxy(ox, oy):
        return (ox - CROP_BOX[0]) * sx, (oy - CROP_BOX[1]) * sy

    # 1. Exact mask of the throwing arm + iron-caged flaming boulder (above lower torsion pivot at (602, 385))
    m_arm = Image.new('L', (W, H), 0)
    dr = ImageDraw.Draw(m_arm)
    # Throwing timber shaft + iron straps + entire iron-caged volcanic boulder!
    dr.polygon([
        cxy(582, 370), cxy(770, 212), cxy(778, 128), cxy(856, 86),
        cxy(948, 118), cxy(948, 224), cxy(868, 266), cxy(792, 266),
        cxy(622, 408)
    ], fill=255)
    # Remove any small bleed onto middle Orc's helmet/shoulder on top-left of shaft!
    dr.polygon([cxy(565, 165), cxy(725, 165), cxy(720, 250), cxy(668, 286), cxy(565, 290)], fill=0)
    arm_m = np.asarray(m_arm.filter(ImageFilter.GaussianBlur(radius=0.8)), dtype=np.float32) / 255.0

    # Extract loaded arm (with glowing magma boulder) & empty-cage arm (after boulder launches!)
    arm_loaded_arr = arr.copy()
    arm_loaded_arr[:, :, 3] *= arm_m

    # Make empty-cage arm by dimming the glowing orange rock interior inside the iron cage bars!
    arm_empty_arr = arm_loaded_arr.copy()
    m_rock = Image.new('L', (W, H), 0)
    cx_b, cy_b = cxy(862, 174)
    rx_b, ry_b = 64 * sx, 64 * sy
    ImageDraw.Draw(m_rock).ellipse([cx_b - rx_b, cy_b - ry_b, cx_b + rx_b, cy_b + ry_b], fill=255)
    rock_m = np.asarray(m_rock.filter(ImageFilter.GaussianBlur(radius=1.2)), dtype=np.float32) / 255.0
    # Detect glowing lava/rock pixels (warm R > B + 22) vs dark iron cage bars (neutral gray)
    r_a, g_a, b_a = arm_empty_arr[:, :, 0], arm_empty_arr[:, :, 1], arm_empty_arr[:, :, 2]
    is_lava = np.clip(((r_a - b_a) - 18.0) / 30.0, 0.0, 1.0) * rock_m
    # Make hollow interior semi-transparent dark ember soot so the empty iron basket silhouette reads unmistakably!
    arm_empty_arr[:, :, 0] = r_a * (1.0 - is_lava * 0.78)
    arm_empty_arr[:, :, 1] = g_a * (1.0 - is_lava * 0.86)
    arm_empty_arr[:, :, 2] = b_a * (1.0 - is_lava * 0.86)
    arm_empty_arr[:, :, 3] *= (1.0 - is_lava * 0.72)

    arm_loaded_im = Image.fromarray(np.uint8(np.clip(arm_loaded_arr, 0, 255)), 'RGBA')
    arm_empty_im  = Image.fromarray(np.uint8(np.clip(arm_empty_arr, 0, 255)), 'RGBA')

    # 2. Clean static chassis (erase the original static throwing arm + loose rope ends that tied to the arm!)
    m_rope = Image.new('L', (W, H), 0)
    dr_r = ImageDraw.Draw(m_rope)
    # Upper horizontal tether rope that tied to the cocked arm & lower diagonal winch rope
    dr_r.polygon([cxy(362, 184), cxy(748, 228), cxy(748, 258), cxy(362, 214)], fill=255)
    dr_r.polygon([cxy(760, 248), cxy(838, 378), cxy(812, 392), cxy(740, 260)], fill=255)
    # Keep the middle Orc's torso/head/arms completely intact!
    dr_r.polygon([cxy(572, 155), cxy(716, 155), cxy(716, 336), cxy(572, 336)], fill=0)
    rope_m = np.asarray(m_rope.filter(ImageFilter.GaussianBlur(radius=0.7)), dtype=np.float32) / 255.0

    chassis_arr = arr.copy()
    chassis_arr[:, :, 3] *= (1.0 - np.clip(arm_m + rope_m, 0.0, 1.0))
    chassis_im = Image.fromarray(np.uint8(np.clip(chassis_arr, 0, 255)), 'RGBA')

    # Patch the narrow lower-beam gap (x=590..660, y=325..390) with real cloned dark timber from the lower crossbeam
    # so there's zero transparent slit through the oak chassis when the throwing arm whips forward!
    wood_patch = base.crop((int(cxy(650, 465)[0]), int(cxy(650, 465)[1]), int(cxy(715, 515)[0]), int(cxy(715, 515)[1])))
    patch_layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    patch_layer.alpha_composite(wood_patch, (int(cxy(586, 336)[0]), int(cxy(586, 336)[1])))
    m_patch = Image.new('L', (W, H), 0)
    ImageDraw.Draw(m_patch).polygon([cxy(590, 345), cxy(645, 340), cxy(645, 392), cxy(590, 392)], fill=255)
    pm = np.asarray(m_patch.filter(ImageFilter.GaussianBlur(radius=1.0)), dtype=np.float32) / 255.0
    pl_arr = np.asarray(patch_layer, dtype=np.float32)
    pl_arr[:, :, 3] *= pm * arm_m
    chassis_im.alpha_composite(Image.fromarray(np.uint8(np.clip(pl_arr, 0, 255)), 'RGBA'))

    # 3. Build 6x2 padded canvas matching mobile.js pad = 0.125 (extra headroom above for the vertical throwing arm arc!)
    # Use generous pad_x/pad_y (0.28) so the swinging arm at 12 o'clock NEVER clips the cell border!
    cell_w, cell_h = cw + 2 * pad_x, ch + 2 * pad_y
    sheet = Image.new('RGBA', (cell_w * 6, cell_h * 2), (0, 0, 0, 0))

    # Throwing arm pivot in cell coordinates (lower torsion rope axle inside frame!)
    piv_x, piv_y = cxy(602, 385)
    cell_piv = (pad_x + piv_x, pad_y + piv_y)

    # Frame keyframe schedule: (angle_deg CCW+, is_empty, chassis_recoil_x, chassis_recoil_y, gear_ang_deg)
    keyframes = [
        (-4.0,  False,  0.0,  0.0,  -8),   # 0: tension pull back
        (-8.0,  False,  0.5,  0.5, -16),   # 1: max cocked tension
        (24.0,  False, -1.5, -1.0,  35),   # 2: explosive release whip!
        (64.0,  True,   3.5, -2.0,  90),   # 3: SLAM against front rope crossbeam -> BOULDER LAUNCHED!
        (72.0,  True,   5.0,  1.2, 110),   # 4: impact shudder & recoil back
        (65.0,  True,   2.5,  0.5, 105),   # 5: arm rebound off padded crossbeam
        (56.0,  True,   0.8,  0.0,  88),   # 6: arm settling, rear Orc starts winching
        (42.0,  True,   0.0,  0.0,  65),   # 7: winching arm halfway back
        (26.0,  True,   0.0,  0.0,  42),   # 8: winching down
        (13.0,  False,  0.0,  0.0,  22),   # 9: nearly cocked, fresh flaming boulder loaded!
        (4.0,   False,  0.0,  0.0,   8),   # 10: locked into ratchet
        (0.0,   False,  0.0,  0.0,   0),   # 11: idle ready pose
    ]

    qc_fire = []
    for f, (ang_deg, is_empty, rx_o, ry_o, g_deg) in enumerate(keyframes):
        cell = Image.new('RGBA', (cell_w, cell_h), (0, 0, 0, 0))
        dx_c = int(round(rx_o * sx))
        dy_c = int(round(ry_o * sy))

        # Spin the rear winch gear subtly on the chassis as arm snaps & winches back!
        ch_arr = np.asarray(chassis_im, dtype=np.float32)
        gx, gy = cxy(848, 392)
        ch_arr = rotate_elliptical_wheel(ch_arr, gx, gy, 24 * sx, 28 * sy, math.radians(g_deg))
        ch_cur = Image.fromarray(np.uint8(np.clip(ch_arr, 0, 255)), 'RGBA')

        # Place throwing arm on full cell canvas so rotation never clips at top!
        arm_canvas = Image.new('RGBA', (cell_w, cell_h), (0, 0, 0, 0))
        arm_src = arm_empty_im if is_empty else arm_loaded_im
        arm_canvas.alpha_composite(arm_src, (pad_x, pad_y))
        arm_rot = arm_canvas.rotate(ang_deg, resample=Image.Resampling.BICUBIC, center=cell_piv)

        # Draw chassis first, then rotated throwing arm on top, then re-composite front crossbeam & front-left upright post over arm base!
        cell.alpha_composite(ch_cur, (pad_x + dx_c, pad_y + dy_c))
        cell.alpha_composite(arm_rot, (dx_c, dy_c))

        # Restore front padded rope crossbeam & near upright timber post cleanly OVER the throwing arm when it slams upright!
        m_front = Image.new('L', (W, H), 0)
        ImageDraw.Draw(m_front).polygon([
            cxy(250, 150), cxy(590, 245), cxy(590, 620), cxy(220, 620)
        ], fill=255)
        fm = np.asarray(m_front.filter(ImageFilter.GaussianBlur(radius=0.8)), dtype=np.float32) / 255.0
        front_arr = ch_arr.copy()
        front_arr[:, :, 3] *= fm
        front_im = Image.fromarray(np.uint8(np.clip(front_arr, 0, 255)), 'RGBA')
        cell.alpha_composite(front_im, (pad_x + dx_c, pad_y + dy_c))

        gx_s = (f % 6) * cell_w
        gy_s = (f // 6) * cell_h
        sheet.alpha_composite(cell, (gx_s, gy_s))
        if f in (0, 2, 3, 7):
            qc_fire.append(cell)

    return sheet, qc_fire


def build():
    print('Loading photorealistic Mordor Siege Catapult sprite...')
    raw = Image.open(SRC_PATH).convert('RGB')
    rgba = chroma_key_magenta(raw)
    cropped = rgba.crop(CROP_BOX)

    # Save crisp 512x372 idle sprite LOTR/game/46.png
    tw, th = 512, 372
    idle_512 = cropped.resize((tw, th), Image.Resampling.LANCZOS)
    idle_512.save(GAME_DIR / '46.png', optimize=True)
    print(f'Saved LOTR/game/46.png ({tw}x{th}, {(GAME_DIR / "46.png").stat().st_size // 1024} KB)')

    # Build 24-frame 6x4 locomotion WebP sheet (pad = 0.125 matching mobile.js paintMotionFrame!)
    cw, ch = 264, 192
    pad_x = int(round(cw * 0.125))  # 33
    pad_y = int(round(ch * 0.125))  # 24
    cell_w, cell_h = cw + 2 * pad_x, ch + 2 * pad_y
    sheet = Image.new('RGBA', (cell_w * 6, cell_h * 4), (0, 0, 0, 0))
    base_mid = cropped.resize((cw, ch), Image.Resampling.LANCZOS)

    qc_walk = []
    for f in range(24):
        fr = build_rolling_frame(base_mid, f / 24.0)
        gx, gy = (f % 6) * cell_w + pad_x, (f // 6) * cell_h + pad_y
        sheet.alpha_composite(fr, (gx, gy))
        if f in (0, 6, 12, 18):
            qc_walk.append(fr)

    sheet.save(GAME_DIR / 'motion_46.webp', quality=88, method=5)
    print(f'Saved LOTR/game/motion_46.webp ({sheet.width}x{sheet.height}, {(GAME_DIR / "motion_46.webp").stat().st_size // 1024} KB)')

    # Build 12-frame 6x2 throwing-arm firing sheet (pad = 0.28 for high vertical launch clearance!)
    f_pad_x = int(round(cw * 0.28))  # 74
    f_pad_y = int(round(ch * 0.28))  # 54
    fire_sheet, qc_fire = build_firing_sheet(cropped, cw, ch, f_pad_x, f_pad_y)
    fire_sheet.save(GAME_DIR / 'catapult_fire.webp', quality=88, method=5)
    print(f'Saved LOTR/game/catapult_fire.webp ({fire_sheet.width}x{fire_sheet.height}, {(GAME_DIR / "catapult_fire.webp").stat().st_size // 1024} KB)')

    # Build visual QC sheet on Pelennor grass green background showing: Idle + 4 rolling poses + 4 firing keyframes!
    fcw, fch = cw + 2 * f_pad_x, ch + 2 * f_pad_y
    qc_w = max(tw + cw * 2, fcw * 4)
    qc_h = th + fch
    qc = Image.new('RGB', (qc_w, qc_h), (74, 82, 52))
    qc.paste(idle_512, (0, 0), idle_512)
    for idx, fr in enumerate(qc_walk):
        qc.paste(fr, (tw + (idx % 2) * cw, (idx // 2) * ch), fr)
    for idx, fr in enumerate(qc_fire):
        qc.paste(fr, (idx * fcw, th), fr)
    qc.save(RAW_DIR / 'qc_catapult.jpg', quality=93)
    print('Saved LOTR/art-raw/qc_catapult.jpg')


if __name__ == '__main__':
    build()
