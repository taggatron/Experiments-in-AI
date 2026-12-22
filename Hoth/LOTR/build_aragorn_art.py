"""Build hyper-photorealistic Aragorn / King Elessar static sprite (LOTR/game/33.png)
and a clean, artifact-free 6x8 (48-frame) walk + two-handed Andúril sword-cleave sheet
(LOTR/game/motion_33.webp).

Replaces the broken legacy motion_33.webp (which had detached boot scraps, a torn cloak slit,
and gaping shoulder holes during swings). Uses exact mobile.js combat padding:
  padX = 0.65, pad = 0.30, layout = 6 cols x 8 rows (0..23 walk, 24..47 sword attack).
"""
from collections import deque
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
GAME_DIR = ROOT / 'game'
ART_DIR = Path('/Users/danieltagg/.gemini/antigravity/brain/63560ea6-0ce2-4e23-beaa-698e96892a06')
SCRATCH_DIR = ART_DIR / 'scratch'

SRC_READY = ART_DIR / 'aragorn_elessar_rts_sprite_1797972217096.jpg'
SRC_SWING = ART_DIR / 'aragorn_elessar_combat_swing_v3_1797972310738.jpg'


def cutout_white_bg(im: Image.Image, min_pocket: int = 120) -> Image.Image:
    arr = np.array(im.convert('RGB'), dtype=np.int16)
    H, W = arr.shape[:2]
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    lum = (r + g + b) / 3.0
    sat = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    is_bg = (lum >= 242) & (sat <= 12)
    bg = np.zeros((H, W), dtype=bool)
    q = deque()
    for x in range(W):
        for y in (0, H - 1):
            if is_bg[y, x] and not bg[y, x]:
                bg[y, x] = True; q.append((y, x))
    for y in range(H):
        for x in (0, W - 1):
            if is_bg[y, x] and not bg[y, x]:
                bg[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < H and 0 <= nx < W and not bg[ny, nx] and is_bg[ny, nx]:
                bg[ny, nx] = True; q.append((ny, nx))

    cand = (lum >= 244) & (sat <= 9) & (~bg)
    vis = np.zeros((H, W), dtype=bool)
    for y in range(H):
        for x in range(W):
            if cand[y, x] and not vis[y, x]:
                comp = []
                qq = deque([(y, x)])
                vis[y, x] = True
                while qq:
                    cy, cx = qq.popleft()
                    comp.append((cy, cx))
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < H and 0 <= nx < W and not vis[ny, nx] and cand[ny, nx]:
                            vis[ny, nx] = True; qq.append((ny, nx))
                if len(comp) >= min_pocket:
                    for cy, cx in comp:
                        bg[cy, cx] = True

    alpha = np.where(bg, 0.0, 255.0).astype(np.float32)
    rgb = arr.astype(np.float32)
    adj_bg = np.zeros((H, W), dtype=bool)
    adj_bg[1:, :] |= bg[:-1, :]
    adj_bg[:-1, :] |= bg[1:, :]
    adj_bg[:, 1:] |= bg[:, :-1]
    adj_bg[:, :-1] |= bg[:, 1:]
    rim = (~bg) & adj_bg
    rim_bright = rim & (lum > 218) & (sat < 22)
    alpha[rim_bright] *= 0.36
    rgb[rim_bright] *= 0.82

    ys, xs = np.where(~bg)
    pad = 14
    x0, y0 = max(0, int(xs.min()) - pad), max(0, int(ys.min()) - pad)
    x1, y1 = min(W, int(xs.max()) + pad), min(H, int(ys.max()) + pad)
    out = np.dstack([np.clip(rgb, 0, 255), np.clip(alpha, 0, 255)]).astype(np.uint8)[y0:y1, x0:x1]
    return Image.fromarray(out, 'RGBA')


def poly_mask(W: int, H: int, pts_pct, blur_r: float = 1.4) -> Image.Image:
    m = Image.new('L', (W, H), 0)
    ImageDraw.Draw(m).polygon([(W * x / 100.0, H * y / 100.0) for x, y in pts_pct], fill=255)
    if blur_r > 0:
        m = m.filter(ImageFilter.GaussianBlur(radius=blur_r))
    return m


def cut_layer(src: Image.Image, pts_pct, blur_r: float = 1.4) -> Image.Image:
    m = np.asarray(poly_mask(*src.size, pts_pct, blur_r), dtype=np.float32) / 255.0
    arr = np.array(src, dtype=np.float32)
    arr[:, :, 3] *= m
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGBA')


def sub_layer(src: Image.Image, mask_img: Image.Image) -> Image.Image:
    m = 1.0 - (np.asarray(mask_img, dtype=np.float32) / 255.0)
    arr = np.array(src, dtype=np.float32)
    arr[:, :, 3] *= m
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGBA')


def rotate_around(layer: Image.Image, piv_x: float, piv_y: float, deg: float,
                  tx: float = 0.0, ty: float = 0.0, sx: float = 1.0, sy: float = 1.0) -> Image.Image:
    W, H = layer.size
    rad = math.radians(-deg)
    ca, sa = math.cos(rad), math.sin(rad)
    ox, oy = piv_x + tx, piv_y + ty
    isx, isy = 1.0 / max(sx, 0.25), 1.0 / max(sy, 0.25)
    a, b = ca * isx, sa * isx
    d, e = -sa * isy, ca * isy
    cc = piv_x - (a * ox + b * oy)
    ff = piv_y - (d * ox + e * oy)
    return layer.transform((W, H), Image.Transform.AFFINE, (a, b, cc, d, e, ff), resample=Image.Resampling.BICUBIC)


def wave_cloak(cloak_im: Image.Image, phi: float, src_W: int, px_s: int) -> Image.Image:
    arr = np.asarray(cloak_im, dtype=np.float32)
    PH, PW = arr.shape[:2]
    a0 = arr[:, :, 3:4] / 255.0
    premul = np.concatenate([arr[:, :, :3] * a0, arr[:, :, 3:4]], axis=2)
    yy, xx = np.mgrid[0:PH, 0:PW].astype(np.float32)
    xn = (xx - px_s) / src_W * 100.0
    amp = np.clip((33.0 - xn) / 28.0, 0.0, 1.0) ** 1.15
    sx = xx - np.cos(phi - amp * 1.4) * 5.6 * amp
    sy = yy - np.sin(phi - amp * 2.2) * 8.4 * amp
    x0 = np.clip(np.floor(sx).astype(np.int32), 0, PW - 1)
    y0 = np.clip(np.floor(sy).astype(np.int32), 0, PH - 1)
    x1 = np.clip(x0 + 1, 0, PW - 1)
    y1 = np.clip(y0 + 1, 0, PH - 1)
    fx = (sx - x0)[..., None]; fy = (sy - y0)[..., None]
    p = (premul[y0, x0] * (1 - fx) + premul[y0, x1] * fx) * (1 - fy) + (premul[y1, x0] * (1 - fx) + premul[y1, x1] * fx) * fy
    ao = p[:, :, 3:4]
    rgb = np.where(ao > 0.5, p[:, :, :3] / np.maximum(ao / 255.0, 1e-4), 0.0)
    return Image.fromarray(np.concatenate([np.clip(rgb, 0, 255), np.clip(ao, 0, 255)], axis=2).astype(np.uint8), 'RGBA')


def place_pose(src: Image.Image, PW: int, PH: int, target_h: float,
               anchor_x_pct: float, anchor_y_pct: float,
               dest_x: float, dest_y: float) -> Image.Image:
    sc = target_h / src.height
    nw = max(1, int(round(src.width * sc)))
    nh = max(1, int(round(src.height * sc)))
    resized = src.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))
    px = int(round(dest_x - nw * anchor_x_pct / 100.0))
    py = int(round(dest_y - nh * anchor_y_pct / 100.0))
    canvas.alpha_composite(resized, (px, py))
    return canvas


def main():
    raw_ready = cutout_white_bg(Image.open(SRC_READY), min_pocket=120)
    raw_swing = cutout_white_bg(Image.open(SRC_SWING), min_pocket=120)

    tw = 420
    th = int(round(raw_ready.height * tw / raw_ready.width))
    hero_im = raw_ready.resize((tw, th), Image.Resampling.LANCZOS)
    out_png = GAME_DIR / '33.png'
    hero_im.save(out_png, optimize=True)
    print(f'Saved {out_png} ({hero_im.size}, {out_png.stat().st_size // 1024} KB)')

    # Exact padding matching mobile.js padX=0.65, pad=0.30
    W, H = hero_im.size
    pad_x, pad_y = 0.65, 0.30
    px_s, py_s = int(round(W * pad_x)), int(round(H * pad_y))
    PW, PH = W + 2 * px_s, H + 2 * py_s

    def to_pad(im: Image.Image) -> Image.Image:
        c = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))
        c.alpha_composite(im, (px_s, py_s))
        return c

    # Clean anatomy polygons matching aragorn_cut_grid.jpg (zero tears, zero detached scraps!)
    cloak_poly = [(-0.5, 22.0), (31.5, 22.0), (29.5, 72.0), (25.0, 76.5), (-0.5, 77.5)]
    leg_b_poly = [(21.0, 74.0), (38.0, 73.5), (34.0, 99.5), (20.5, 99.5)]
    leg_f_poly = [(56.5, 70.0), (74.5, 70.0), (75.5, 98.5), (57.5, 98.5)]
    # Andúril + front gloved forearm cleanly in white space right of x=63% (top=8% clears blade tip completely!)
    sword_poly = [(63.5, 8.0), (100.5, 8.0), (100.5, 57.0), (64.5, 57.0)]

    cloak_m = poly_mask(W, H, cloak_poly, blur_r=2.4)
    leg_b_m = poly_mask(W, H, leg_b_poly, blur_r=1.3)
    leg_f_m = poly_mask(W, H, leg_f_poly, blur_r=1.3)
    sword_m = poly_mask(W, H, sword_poly, blur_r=1.0)

    cloak_layer = to_pad(cut_layer(hero_im, cloak_poly, blur_r=2.4))
    sword_layer = to_pad(cut_layer(hero_im, sword_poly, blur_r=1.0))

    # Subtle dark trousers tucked safely up behind the chainmail/surcoat hem so lifted legs never show gaps
    def make_leg(poly, is_front):
        ll = cut_layer(hero_im, poly, blur_r=1.3)
        ext = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        dr = ImageDraw.Draw(ext)
        if is_front:
            dr.rectangle((W * 0.585, H * 0.635, W * 0.655, H * 0.725), fill=(32, 30, 31, 255))
        else:
            dr.rectangle((W * 0.280, H * 0.665, W * 0.355, H * 0.755), fill=(30, 27, 28, 255))
        ext.alpha_composite(ll)
        return to_pad(ext)

    leg_b_layer = make_leg(leg_b_poly, False)
    leg_f_layer = make_leg(leg_f_poly, True)

    body_im = hero_im
    for mm in (cloak_m, leg_b_m, leg_f_m, sword_m):
        body_im = sub_layer(body_im, mm)
    body_layer = to_pad(body_im)

    # Full-body pre-aligned combat swing pose (matched head/torso size & boot baseline!)
    cx_dest = px_s + W * 0.51
    yb_dest = py_s + H * 0.980
    pose_ready = to_pad(hero_im)
    # In swing: head top ~19%, boots ~98% (79% body span) vs ready 96% -> scale 1.21x fits sword tip cleanly inside pad_y=0.30!
    pose_swing = place_pose(raw_swing, PW, PH, H * 1.19, 57.5, 97.5, cx_dest, yb_dest)

    cw_core = 140
    ch_core = int(round(H * cw_core / W / 2) * 2)
    cw = int(round(cw_core * (1 + 2 * pad_x) / 2) * 2)
    ch = int(round(ch_core * (1 + 2 * pad_y) / 2) * 2)

    piv = lambda xp, yp: (px_s + W * xp / 100.0, py_s + H * yp / 100.0)
    waist_piv = (cx_dest, py_s + H * 0.52)

    # 24-frame noble two-handed Andúril longsword attack cycle (frames 24..47, contact @ f=38 = 14/23!)
    #   (kind, body_deg, tx, ty, sx, sy, sword_extra_deg)
    atk_spec = [
        ('ready',  +2.0,  -4.0,   2.0, 1.01, 0.99,  +5.0),  # 24: subtle coil
        ('ready',  +5.0,  -8.0,   4.0, 1.02, 0.98, +10.0),  # 25: brace
        ('swing', +11.0,  -9.0,  -4.0, 0.99, 1.02,   0.0),  # 26: raise Andúril high
        ('swing', +13.0, -11.0,  -9.0, 0.98, 1.03,   0.0),  # 27: apex guard
        ('swing', +12.0, -10.0, -10.0, 0.98, 1.03,   0.0),  # 28: coiled peak
        ('swing',  +9.0,  -6.0,  -8.0, 0.99, 1.02,   0.0),  # 29: hold breath
        ('swing',  +5.0,  -2.0,  -6.0, 1.00, 1.01,   0.0),  # 30: lunge begins
        ('swing',  +1.0,  +4.0,  -3.0, 1.01, 1.00,   0.0),  # 31: step forward
        ('swing',  -4.0, +10.0,   0.0, 1.02, 0.99,   0.0),  # 32: driving down
        ('swing', -10.0, +16.0,  +2.0, 1.03, 0.98,   0.0),  # 33: accelerating cleave
        ('swing', -17.0, +21.0,  +4.0, 1.04, 0.97,   0.0),  # 34: steep cut
        ('swing', -24.0, +25.0,  +5.0, 1.05, 0.96,   0.0),  # 35: heavy swing
        ('ready', -14.0, +26.0,  +6.0, 1.04, 0.96, -24.0),  # 36: slashing through!
        ('ready', -16.0, +28.0,  +7.0, 1.05, 0.95, -38.0),  # 37: deep sweeping strike
        ('ready', -17.0, +28.0,  +7.0, 1.05, 0.95, -46.0),  # 38: CONTACT BEAT (14/23)
        ('ready', -15.0, +25.0,  +6.0, 1.04, 0.96, -42.0),  # 39: follow-through
        ('ready', -12.0, +21.0,  +5.0, 1.03, 0.97, -34.0),  # 40: low arc settle
        ('ready',  -9.0, +16.0,  +4.0, 1.02, 0.98, -24.0),  # 41: retracting sword
        ('ready',  -6.0, +11.0,  +3.0, 1.01, 0.99, -15.0),  # 42: rising back
        ('ready',  -4.0,  +7.0,  +2.0, 1.01, 0.99,  -8.0),  # 43: regaining balance
        ('ready',  -2.0,  +4.0,  +1.0, 1.00, 1.00,  -4.0),  # 44: near guard
        ('ready',  -1.0,  +2.0,   0.0, 1.00, 1.00,  -1.0),  # 45: poised
        ('ready',   0.0,   0.0,   0.0, 1.00, 1.00,   0.0),  # 46: ready
        ('ready',   0.0,   0.0,   0.0, 1.00, 1.00,   0.0),  # 47: ready
    ]

    sheet = Image.new('RGBA', (6 * cw, 8 * ch), (0, 0, 0, 0))
    qc_walk, qc_atk = [], []

    for f in range(48):
        if f < 24:
            # CLEAN, HEROIC KING'S STRIDE WALK CYCLE (frames 0..23)
            phi = (f / 24.0) * math.tau
            sf = math.sin(phi)
            sb = -sf
            body_dy = -4.2 * math.cos(2.0 * phi) + 1.0
            body_dx = 1.6 * sf
            body_tilt = 1.8 * sf

            canvas = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))
            cl_w = wave_cloak(cloak_layer, phi, W, px_s)
            canvas.alpha_composite(rotate_around(cl_w, *piv(30.0, 26.0), body_tilt * 0.65, body_dx, body_dy))
            lb_ty = -max(0.0, math.cos(phi + math.pi - 0.12)) * 9.5 + body_dy * 0.3
            lf_ty = -max(0.0, math.cos(phi - 0.12)) * 10.0 + body_dy * 0.3
            canvas.alpha_composite(rotate_around(leg_b_layer, *piv(32.0, 72.0), -11.5 * sb, body_dx + 7.5 * sb, lb_ty))
            canvas.alpha_composite(rotate_around(leg_f_layer, *piv(63.0, 69.0), -12.0 * sf, body_dx + 8.0 * sf, lf_ty))
            canvas.alpha_composite(rotate_around(body_layer, *piv(51.0, 48.0), body_tilt, body_dx, body_dy))
            canvas.alpha_composite(rotate_around(sword_layer, *piv(64.5, 38.0), -3.2 * sf + body_tilt * 0.6, body_dx, body_dy))
        else:
            kind, deg, tx, ty, sx, sy, sdeg = atk_spec[f - 24]
            if kind == 'swing':
                canvas = rotate_around(pose_swing, waist_piv[0], waist_piv[1], deg, tx, ty, sx, sy)
            else:
                comp = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))
                comp.alpha_composite(cloak_layer)
                comp.alpha_composite(leg_b_layer)
                comp.alpha_composite(leg_f_layer)
                comp.alpha_composite(body_layer)
                comp.alpha_composite(rotate_around(sword_layer, *piv(65.5, 39.0), sdeg))
                canvas = rotate_around(comp, waist_piv[0], waist_piv[1], deg, tx, ty, sx, sy)

        cell = canvas.resize((cw, ch), Image.Resampling.LANCZOS)
        r, c_idx = divmod(f, 6)
        sheet.paste(cell, (c_idx * cw, r * ch), cell)
        if f in (0, 6, 12, 18):
            qc_walk.append((f, cell))
        if f in (24, 28, 33, 38):
            qc_atk.append((f, cell))

    out_webp = GAME_DIR / 'motion_33.webp'
    sheet.save(out_webp, 'WEBP', quality=86, method=4)
    print(f'Saved {out_webp} ({sheet.size}, cell=({cw},{ch}), {out_webp.stat().st_size // 1024} KB)')

    qc = Image.new('RGB', (cw * 4, ch * 2), (96, 86, 32))
    dr = ImageDraw.Draw(qc)
    for i, (f, cell) in enumerate(qc_walk + qc_atk):
        ox, oy = (i % 4) * cw, (i // 4) * ch
        qc.paste(cell, (ox, oy), cell)
        dr.line((ox, oy + ch - 2, ox + cw, oy + ch - 2), fill=(240, 220, 120), width=1)
        dr.text((ox + 8, oy + 6), f'frame {f}', fill=(255, 244, 180))
    qc_path = SCRATCH_DIR / 'qc_aragorn_motion.jpg'
    qc.save(qc_path, quality=92)
    print(f'Saved {qc_path}')


if __name__ == '__main__':
    main()
