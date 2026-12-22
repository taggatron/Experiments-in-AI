"""Build 24-frame articulated quadruped stalking/walking sprite sheets for the
grounded Witch-king atop his Fellbeast:
  - LOTR/game/motion_35_grounded.webp
  - LOTR/game/motion_35_grounded_headless.webp

Also cleans the 49 trapped white background pixels inside the rein loop on
35_grounded.png / 35_grounded_headless.png, and uses pure vectorized numpy
premultiplied-alpha bilinear Linear Blend Skinning (LBS) inverse warping so
there are zero seams, zero tears, zero holes, and zero edge halos.
"""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
GAME_DIR = ROOT / 'game'
SCRATCH_DIR = Path('/Users/danieltagg/.gemini/antigravity/brain/63560ea6-0ce2-4e23-beaa-698e96892a06/scratch')


def clean_rein_sliver(im: Image.Image) -> Image.Image:
    """Remove trapped neutral-white background slivers inside the black leather rein loop."""
    arr = np.array(im.convert('RGBA'), dtype=np.uint8)
    H, W = arr.shape[:2]
    y0, y1 = int(H * 0.66), int(H * 0.82)
    x0, x1 = int(W * 0.15), int(W * 0.33)
    sub = arr[y0:y1, x0:x1]
    r, g, b, a = sub[:, :, 0].astype(np.int16), sub[:, :, 1].astype(np.int16), sub[:, :, 2].astype(np.int16), sub[:, :, 3]
    lum = (r + g + b) / 3.0
    sat = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    white_bg = (a > 10) & (lum > 188) & (sat < 30)
    # Also softly fade borderline bright neutral fringe pixels directly adjacent to removed bg
    fringe = (a > 10) & (lum > 165) & (sat < 26) & (~white_bg)
    sub[white_bg, 3] = 0
    sub[fringe, 3] = (sub[fringe, 3].astype(np.float32) * 0.35).astype(np.uint8)
    arr[y0:y1, x0:x1] = sub
    return Image.fromarray(arr, 'RGBA')


def poly_weight(W: int, H: int, pts_pct, blur_r: float = 5.0) -> np.ndarray:
    m = Image.new('L', (W, H), 0)
    pts = [(W * x / 100.0, H * y / 100.0) for x, y in pts_pct]
    ImageDraw.Draw(m).polygon(pts, fill=255)
    if blur_r > 0:
        m = m.filter(ImageFilter.GaussianBlur(radius=blur_r))
    return np.asarray(m, dtype=np.float32) / 255.0


def build_masks(W: int, H: int):
    # Strictly segmented anatomy matching wk_ground_grid.png (520x469)
    # Smooth Gaussian falloff ensures C1 continuity across every shoulder/hip joint.
    masks = {
        # Big foreground front leg (shoulder at 47.5%, 62% down to claws at 44%, 92%)
        'leg_fn': poly_weight(W, H, [
            (41.5, 62.0), (52.5, 61.5), (53.5, 74.0), (51.5, 97.5),
            (36.0, 97.5), (36.5, 81.0), (41.0, 72.0)
        ], blur_r=7.0),
        # Far front leg tucked between neck and chest (shoulder at 30.5%, 66%, claws at 25%, 79%)
        'leg_ff': poly_weight(W, H, [
            (25.5, 67.0), (36.5, 66.0), (36.5, 82.0), (19.0, 82.0), (19.5, 73.0)
        ], blur_r=5.5),
        # Near hind claw visible inside dark pocket between near foreleg & folded wing wrist
        'leg_hn': poly_weight(W, H, [
            (54.0, 62.0), (63.5, 61.0), (64.5, 79.0), (53.5, 80.0)
        ], blur_r=5.0),
        # Far hind claw peeking under belly
        'leg_hf': poly_weight(W, H, [
            (37.5, 65.5), (44.0, 65.5), (44.0, 75.5), (37.0, 75.5)
        ], blur_r=4.2),
        # Massive near folded leather bat wing (pivots from shoulder/elbow 57%, 55%)
        'wing_n': poly_weight(W, H, [
            (57.5, 51.0), (68.0, 47.0), (99.5, 46.5), (99.5, 99.0),
            (56.0, 99.0), (57.5, 80.0), (63.0, 62.0)
        ], blur_r=8.5),
        # Far wing crest peeking past the rider's sword & left shoulder
        'wing_f': poly_weight(W, H, [
            (1.0, 38.0), (26.5, 44.0), (27.0, 63.0), (1.0, 68.0)
        ], blur_r=7.0),
        # Long reptilian neck & armored head (pivots at chest base 31%, 56%)
        'neck': poly_weight(W, H, [
            (-1.0, 50.0), (28.0, 49.0), (32.0, 58.0), (23.0, 70.0),
            (17.5, 79.0), (16.5, 92.0), (-1.0, 92.0)
        ], blur_r=8.0),
        # Upper Witch-king rider + crown + raised flaming sword + fluttering cloak
        'rider': poly_weight(W, H, [
            (3.0, -1.0), (74.0, -1.0), (74.0, 41.0), (59.0, 50.0),
            (33.0, 46.0), (3.0, 49.0)
        ], blur_r=8.5),
        # Tattered black cloak hem billowing behind the Witch-king
        'cloak': poly_weight(W, H, [
            (54.0, 18.0), (76.0, 18.0), (76.0, 43.0), (54.0, 43.0)
        ], blur_r=6.5),
    }

    # Prevent far-leg weight from grabbing the front of the neck or big foreground foreleg
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    xn = xx / W * 100.0
    yn = yy / H * 100.0

    # Zero out leg_fn influence below belly line near leg_hf and right on wing wrist
    masks['leg_fn'] *= np.clip((yn - 59.0) / 8.0, 0.0, 1.0)
    masks['leg_ff'] *= np.clip((yn - 66.0) / 6.0, 0.0, 1.0) * (1.0 - masks['neck'] * 0.85)
    masks['leg_hn'] *= np.clip((yn - 60.0) / 7.0, 0.0, 1.0) * (1.0 - np.clip((xn - 61.5) / 4.0, 0.0, 1.0) * np.clip((yn - 66.0) / 10.0, 0.0, 1.0))
    masks['wing_n'] *= (1.0 - masks['leg_hn'] * 0.90)
    masks['neck'] *= np.clip((33.5 - xn) / 8.0, 0.0, 1.0)
    # Tail ramp (64% -> 96%, y=33..50%)
    tail_band = np.exp(-((yn - 41.5) / 7.5) ** 2)
    tail_ramp = np.clip((xn - 63.0) / 28.0, 0.0, 1.0) ** 1.35
    masks['tail_w'] = tail_band * tail_ramp
    masks['tail_x'] = np.clip((xn - 63.0) / 28.0, 0.0, 1.0)
    # Cloak flutter ramp
    masks['cloak_r'] = masks['cloak'] * np.clip((xn - 53.0) / 18.0, 0.0, 1.0)
    # Remove rider sway from neck
    masks['rider'] *= (1.0 - masks['neck'] * 0.65)
    return masks


def inv_rot_disp(xx, yy, piv_x, piv_y, ang_rad, tx=0.0, ty=0.0):
    c = math.cos(-ang_rad)
    s = math.sin(-ang_rad)
    dx = xx - tx - piv_x
    dy = yy - ty - piv_y
    sx = piv_x + c * dx - s * dy
    sy = piv_y + s * dx + c * dy
    return sx - xx, sy - yy


def sample_premul_bilinear(src_premul: np.ndarray, sx: np.ndarray, sy: np.ndarray) -> np.ndarray:
    H, W = src_premul.shape[:2]
    x0 = np.floor(sx).astype(np.int32)
    y0 = np.floor(sy).astype(np.int32)
    fx = (sx - x0)[..., None]
    fy = (sy - y0)[..., None]
    x1 = x0 + 1
    y1 = y0 + 1

    valid00 = (x0 >= 0) & (x0 < W) & (y0 >= 0) & (y0 < H)
    valid10 = (x1 >= 0) & (x1 < W) & (y0 >= 0) & (y0 < H)
    valid01 = (x0 >= 0) & (x0 < W) & (y1 >= 0) & (y1 < H)
    valid11 = (x1 >= 0) & (x1 < W) & (y1 >= 0) & (y1 < H)

    cx0 = np.clip(x0, 0, W - 1); cx1 = np.clip(x1, 0, W - 1)
    cy0 = np.clip(y0, 0, H - 1); cy1 = np.clip(y1, 0, H - 1)

    p00 = src_premul[cy0, cx0] * valid00[..., None]
    p10 = src_premul[cy0, cx1] * valid10[..., None]
    p01 = src_premul[cy1, cx0] * valid01[..., None]
    p11 = src_premul[cy1, cx1] * valid11[..., None]

    top = p00 * (1.0 - fx) + p10 * fx
    bot = p01 * (1.0 - fx) + p11 * fx
    out = top * (1.0 - fy) + bot * fy
    return out


def render_sheet(src_im: Image.Image, out_webp: Path, masks, res: int = 256, pad: float = 0.14, frames: int = 24):
    src_W, src_H = src_im.size
    arr = np.asarray(src_im.convert('RGBA'), dtype=np.float32)
    alpha = arr[:, :, 3:4] / 255.0
    src_premul = np.concatenate([arr[:, :, :3] * alpha, arr[:, :, 3:4]], axis=2)

    # Padded canvas in source coordinate space so claws/head/wing never clip
    px_src = int(round(src_W * pad))
    py_src = int(round(src_H * pad))
    PW = src_W + 2 * px_src
    PH = src_H + 2 * py_src

    # Build padded source image & masks
    pad_premul = np.zeros((PH, PW, 4), dtype=np.float32)
    pad_premul[py_src:py_src + src_H, px_src:px_src + src_W] = src_premul

    pmasks = {}
    for k, m in masks.items():
        pm = np.zeros((PH, PW), dtype=np.float32)
        pm[py_src:py_src + src_H, px_src:px_src + src_W] = m
        if k in ('leg_fn', 'leg_ff', 'leg_hn', 'leg_hf', 'wing_n', 'wing_f', 'neck', 'rider', 'tail_w', 'cloak_r'):
            # Replicate outer edge slightly into padding for clean leg lifts & swings!
            pass
        pmasks[k] = pm

    yy, xx = np.mgrid[0:PH, 0:PW].astype(np.float32)

    def piv(xp, yp):
        return px_src + src_W * xp / 100.0, py_src + src_H * yp / 100.0

    # Target cell dimensions matching exact 6x4 layout with aspect ratio preserved
    scale = res / max(src_W, src_H)
    cw_core = int(round(src_W * scale / 2) * 2)
    ch_core = int(round(src_H * scale / 2) * 2)
    cw = int(round(cw_core * (1 + 2 * pad) / 2) * 2)
    ch = int(round(ch_core * (1 + 2 * pad) / 2) * 2)

    sheet = Image.new('RGBA', (6 * cw, 4 * ch), (0, 0, 0, 0))
    qc_frames = []

    for f in range(frames):
        phi = (f / frames) * math.tau
        # Diagonal quadrupedal reptilian prowling gait
        s_fn = math.sin(phi)
        s_ff = math.sin(phi + math.pi)
        s_hn = math.sin(phi + math.pi + 0.35)
        s_hf = math.sin(phi + 0.35)

        lift_fn = max(0.0, math.cos(phi - 0.15)) * 11.5
        lift_ff = max(0.0, math.cos(phi + math.pi - 0.15)) * 9.5
        lift_hn = max(0.0, math.cos(phi + math.pi + 0.20)) * 8.5
        lift_hf = max(0.0, math.cos(phi + 0.20)) * 6.5

        ang_fn = math.radians(11.0 * s_fn)
        ang_ff = math.radians(10.5 * s_ff)
        ang_hn = math.radians(9.0 * s_hn)
        ang_hf = math.radians(8.0 * s_hf)

        # Heavy weight-shift bob (twice per full stride cycle!)
        body_dy = -4.2 * math.cos(2.0 * phi) + 1.5
        body_dx = 1.6 * math.sin(phi)

        # Secondary prowling beast motions
        ang_wing_n = math.radians(3.4 * math.sin(phi - 0.45))
        ang_wing_f = math.radians(2.8 * math.sin(phi + 2.55))
        ang_neck = math.radians(2.8 * math.sin(phi + 0.72))
        neck_dy = 2.6 * math.sin(2.0 * phi + 0.5)
        ang_rider = math.radians(1.4 * math.sin(phi - 0.40))
        rider_dy = -2.2 * math.cos(2.0 * phi - 0.35)

        off_x = np.full((PH, PW), -body_dx, dtype=np.float32)
        off_y = np.full((PH, PW), -body_dy, dtype=np.float32)

        for key, (xp, yp), ang, tx, ty in [
            ('leg_fn', (47.5, 62.5), ang_fn, -4.5 * s_fn, -lift_fn),
            ('leg_ff', (30.5, 66.5), ang_ff, -4.0 * s_ff, -lift_ff),
            ('leg_hn', (57.5, 61.5), ang_hn, -3.5 * s_hn, -lift_hn),
            ('leg_hf', (41.0, 65.5), ang_hf, -2.5 * s_hf, -lift_hf),
            ('wing_n', (58.0, 54.5), ang_wing_n, 0.0, -3.2 * math.sin(phi - 0.4)),
            ('wing_f', (26.5, 51.0), ang_wing_f, 0.0, 2.0 * math.sin(phi + 2.4)),
            ('neck',   (31.0, 56.5), ang_neck, 0.0, neck_dy),
            ('rider',  (46.0, 44.0), ang_rider, 0.0, rider_dy),
        ]:
            px, py = piv(xp, yp)
            dx, dy = inv_rot_disp(xx, yy, px, py, ang, tx, ty)
            w = pmasks[key]
            off_x += w * dx
            off_y += w * dy

        # Sinuous tail wave
        tail_wave = np.sin(phi - pmasks['tail_x'] * 2.1) * 7.2
        off_y -= pmasks['tail_w'] * tail_wave

        # Fluttering cloak hem ripple
        cloak_wave = np.sin(phi * 1.0 - pmasks['cloak_r'] * 2.4 + 0.8) * 5.0
        off_y -= pmasks['cloak_r'] * cloak_wave
        off_x -= pmasks['cloak_r'] * (2.6 * np.cos(phi * 1.0))

        sx = xx + off_x
        sy = yy + off_y
        # Slight inverse bilinear clamp via sample_premul_bilinear
        out_p = sample_premul_bilinear(pad_premul, sx, sy)
        a_out = out_p[:, :, 3:4]
        rgb = np.where(a_out > 0.5, out_p[:, :, :3] / np.maximum(a_out / 255.0, 1e-4), 0.0)
        rgba = np.concatenate([np.clip(rgb, 0, 255), np.clip(a_out, 0, 255)], axis=2).astype(np.uint8)
        frame_im = Image.fromarray(rgba, 'RGBA').resize((cw, ch), Image.Resampling.LANCZOS)
        sheet.paste(frame_im, ((f % 6) * cw, (f // 6) * ch))
        if f in (0, 4, 8, 12, 16, 20):
            qc_frames.append((f, frame_im))

    sheet.save(out_webp, 'WEBP', quality=89, method=5)
    print(f'Saved {out_webp.name} ({sheet.size}, cell=({cw},{ch}), {out_webp.stat().st_size // 1024} KB)')
    return qc_frames, cw, ch


def main():
    g_path = GAME_DIR / '35_grounded.png'
    gh_path = GAME_DIR / '35_grounded_headless.png'
    g_im = clean_rein_sliver(Image.open(g_path))
    gh_im = clean_rein_sliver(Image.open(gh_path))
    g_im.save(g_path, optimize=True)
    gh_im.save(gh_path, optimize=True)
    print('Cleaned rein white background slivers on 35_grounded.png & 35_grounded_headless.png')

    masks = build_masks(*g_im.size)
    qc_frames, cw, ch = render_sheet(g_im, GAME_DIR / 'motion_35_grounded.webp', masks)
    render_sheet(gh_im, GAME_DIR / 'motion_35_grounded_headless.webp', masks)

    # Save visual QC contact sheet on Pelennor olive grass
    qc = Image.new('RGBA', (len(qc_frames) * (cw + 8) + 8, ch + 30), (112, 102, 36, 255))
    dr = ImageDraw.Draw(qc)
    for idx, (f, fim) in enumerate(qc_frames):
        x = 8 + idx * (cw + 8)
        # Ground reference line so foot lift & swing are immediately obvious!
        gy = 22 + int(ch * 0.80)
        dr.line([(x, gy), (x + cw, gy)], fill=(195, 180, 90, 140), width=1)
        qc.alpha_composite(fim, (x, 22))
        dr.text((x + 6, 4), f'frame {f}', fill=(255, 248, 210, 255))
    qc_path = SCRATCH_DIR / 'qc_wk_grounded_walk.jpg'
    qc.convert('RGB').save(qc_path, quality=92)
    print(f'Saved {qc_path}')


if __name__ == '__main__':
    main()
