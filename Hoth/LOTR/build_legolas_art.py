"""Build hyper-photorealistic Legolas Greenleaf static sprite (LOTR/game/32.png)
and a razor-sharp 6x8 (48-frame) walk + bow-shoot sheet (LOTR/game/motion_32.webp).

Uses exact padding matching mobile.js for weaponCycles bow users:
  padX = 0.65, pad = 0.30, layout = 6 columns x 8 rows (0..23 walk, 24..47 attack).
"""
from collections import deque
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
GAME_DIR = ROOT / 'game'
SRC_JPG = Path('/Users/danieltagg/.gemini/antigravity/brain/63560ea6-0ce2-4e23-beaa-698e96892a06/legolas_rts_sprite_v2_1797969146131.jpg')
SCRATCH_DIR = Path('/Users/danieltagg/.gemini/antigravity/brain/63560ea6-0ce2-4e23-beaa-698e96892a06/scratch')


def cutout_white_bg(im: Image.Image) -> Image.Image:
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

    # Remove enclosed white background pockets (bowstring loops, bow/thigh gap, quiver gap)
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
                if len(comp) >= 60:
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
    rim_bright = rim & (lum > 220) & (sat < 20)
    alpha[rim_bright] *= 0.40
    rgb[rim_bright] *= 0.84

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


def rotate_around(layer: Image.Image, piv_x: float, piv_y: float, deg: float, tx: float = 0.0, ty: float = 0.0) -> Image.Image:
    W, H = layer.size
    rad = math.radians(-deg)
    c, s = math.cos(rad), math.sin(rad)
    ox, oy = piv_x + tx, piv_y + ty
    a, b = c, -s
    d, e = s, c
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
    amp = np.clip((35.0 - xn) / 30.0, 0.0, 1.0) ** 1.15
    sx = xx - np.cos(phi - amp * 1.4) * 5.5 * amp
    sy = yy - np.sin(phi - amp * 2.2) * 8.2 * amp
    x0 = np.clip(np.floor(sx).astype(np.int32), 0, PW - 1)
    y0 = np.clip(np.floor(sy).astype(np.int32), 0, PH - 1)
    x1 = np.clip(x0 + 1, 0, PW - 1)
    y1 = np.clip(y0 + 1, 0, PH - 1)
    fx = (sx - x0)[..., None]; fy = (sy - y0)[..., None]
    p = (premul[y0, x0] * (1 - fx) + premul[y0, x1] * fx) * (1 - fy) + (premul[y1, x0] * (1 - fx) + premul[y1, x1] * fx) * fy
    ao = p[:, :, 3:4]
    rgb = np.where(ao > 0.5, p[:, :, :3] / np.maximum(ao / 255.0, 1e-4), 0.0)
    return Image.fromarray(np.concatenate([np.clip(rgb, 0, 255), np.clip(ao, 0, 255)], axis=2).astype(np.uint8), 'RGBA')


def main():
    raw_cut = cutout_white_bg(Image.open(SRC_JPG))
    tw = 420
    th = int(round(raw_cut.height * tw / raw_cut.width))
    hero_im = raw_cut.resize((tw, th), Image.Resampling.LANCZOS)
    out_png = GAME_DIR / '32.png'
    hero_im.save(out_png, optimize=True)
    print(f'Saved {out_png} ({hero_im.size}, {out_png.stat().st_size // 1024} KB)')

    # Build 6x8 (48-frame) walk + bow-attack sheet matching mobile.js exact combat padding!
    W, H = hero_im.size
    pad_x, pad_y = 0.65, 0.30
    px_s, py_s = int(round(W * pad_x)), int(round(H * pad_y))
    PW, PH = W + 2 * px_s, H + 2 * py_s

    def to_pad(im: Image.Image) -> Image.Image:
        c = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))
        c.alpha_composite(im, (px_s, py_s))
        return c

    # Exact clean anatomy polygons matching legolas_cut_grid.jpg!
    cloak_poly = [(-0.5, 22.0), (31.0, 22.0), (31.0, 74.0), (-0.5, 76.0)]
    leg_b_poly = [(20.0, 69.0), (42.5, 68.0), (40.0, 96.5), (19.5, 96.5)]
    leg_f_poly = [(54.0, 66.0), (66.5, 66.0), (74.5, 99.5), (53.5, 99.5)]
    # Rigid bow + extended bow arm + string + arrow (cleanly separated from torso right of x=59%!)
    bow_poly = [
        (59.0, 0.0), (99.5, 0.0), (99.5, 52.0), (72.0, 64.0),
        (53.0, 77.5), (50.0, 75.5), (54.5, 63.0), (63.5, 51.0),
        (57.5, 41.0), (57.0, 32.0), (60.0, 24.0)
    ]

    cloak_m = poly_mask(W, H, cloak_poly, blur_r=2.5)
    leg_b_m = poly_mask(W, H, leg_b_poly, blur_r=1.3)
    leg_f_m = poly_mask(W, H, leg_f_poly, blur_r=1.3)
    bow_m = poly_mask(W, H, bow_poly, blur_r=1.0)

    cloak_layer = to_pad(cut_layer(hero_im, cloak_poly, blur_r=2.5))
    bow_layer = to_pad(cut_layer(hero_im, bow_poly, blur_r=1.0))

    # Extend thighs subtly up inside tunic hem shadow so lifting legs never shows a gap!
    def make_leg(poly, is_front):
        ll = cut_layer(hero_im, poly, blur_r=1.3)
        ext = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        dr = ImageDraw.Draw(ext)
        if is_front:
            dr.rectangle((W * 0.555, H * 0.610, W * 0.628, H * 0.695), fill=(62, 54, 38, 255))
        else:
            dr.rectangle((W * 0.305, H * 0.640, W * 0.405, H * 0.720), fill=(52, 46, 33, 255))
        ext.alpha_composite(ll)
        return to_pad(ext)

    leg_b_layer = make_leg(leg_b_poly, False)
    leg_f_layer = make_leg(leg_f_poly, True)

    # Subtract moving layers from upper torso/tunic/head/quiver
    body_im = hero_im
    for mm in (cloak_m, leg_b_m, leg_f_m, bow_m):
        body_im = sub_layer(body_im, mm)
    body_layer = to_pad(body_im)

    # Target cell dimensions matching mobile.js padX=0.65, pad=0.30!
    cw_core = 140
    ch_core = int(round(H * cw_core / W / 2) * 2)
    cw = int(round(cw_core * (1 + 2 * pad_x) / 2) * 2)
    ch = int(round(ch_core * (1 + 2 * pad_y) / 2) * 2)

    piv = lambda xp, yp: (px_s + W * xp / 100.0, py_s + H * yp / 100.0)
    sheet = Image.new('RGBA', (6 * cw, 8 * ch), (0, 0, 0, 0))
    qc_walk, qc_atk = [], []

    for f in range(48):
        canvas = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))
        if f < 24:
            # AGILE ELVEN WALK CYCLE (frames 0..23)
            phi = (f / 24.0) * math.tau
            sf = math.sin(phi)
            sb = -sf
            body_dy = -4.2 * math.cos(2.0 * phi) + 1.0
            body_dx = 1.6 * sf
            body_tilt = 1.6 * sf

            cl_w = wave_cloak(cloak_layer, phi, W, px_s)
            canvas.alpha_composite(rotate_around(cl_w, *piv(30.0, 26.0), body_tilt * 0.6, body_dx, body_dy))
            lb_ty = -max(0.0, math.cos(phi + math.pi - 0.12)) * 9.5 + body_dy * 0.3
            lf_ty = -max(0.0, math.cos(phi - 0.12)) * 10.5 + body_dy * 0.3
            canvas.alpha_composite(rotate_around(leg_b_layer, *piv(37.0, 68.0), -11.5 * sb, body_dx + 6.5 * sb, lb_ty))
            canvas.alpha_composite(rotate_around(leg_f_layer, *piv(58.5, 66.0), -12.0 * sf, body_dx + 7.5 * sf, lf_ty))
            canvas.alpha_composite(rotate_around(body_layer, *piv(50.0, 48.0), body_tilt, body_dx, body_dy))
            canvas.alpha_composite(rotate_around(bow_layer, *piv(60.5, 32.0), -2.8 * sf + body_tilt * 0.5, body_dx, body_dy))
        else:
            # BOW AIM, DRAW, RELEASE & RECOIL CYCLE (frames 24..47)
            p = (f - 24) / 23.0
            if p < 0.48:
                aim = math.sin((p / 0.48) * math.pi * 0.5)
                recoil = 0.0
            elif p < 0.60:
                q = (p - 0.48) / 0.12
                aim = 1.0 - q * 0.15
                recoil = math.sin(q * math.pi)
            else:
                q = (p - 0.60) / 0.40
                aim = 0.85 * (1.0 - q * q * (3.0 - 2.0 * q))
                recoil = 0.0
            body_tilt = -2.2 * aim + 1.8 * recoil
            body_dx = -3.0 * aim - 2.2 * recoil
            body_dy = -1.5 * aim

            cl_w = wave_cloak(cloak_layer, p * math.tau * 0.5, W, px_s)
            canvas.alpha_composite(rotate_around(cl_w, *piv(30.0, 26.0), body_tilt * 0.5, body_dx, body_dy))
            canvas.alpha_composite(leg_b_layer)
            canvas.alpha_composite(leg_f_layer)
            canvas.alpha_composite(rotate_around(body_layer, *piv(50.0, 48.0), body_tilt, body_dx, body_dy))
            canvas.alpha_composite(rotate_around(bow_layer, *piv(60.5, 32.0), 10.5 * aim - 3.5 * recoil, body_dx + 2.5 * aim, body_dy - 4.0 * aim))

        fr = canvas.resize((cw, ch), Image.Resampling.LANCZOS)
        sheet.paste(fr, ((f % 6) * cw, (f // 6) * ch))
        if f in (0, 6, 12, 18):
            qc_walk.append((f, fr))
        elif f in (24, 34, 37, 44):
            qc_atk.append((f, fr))

    out_webp = GAME_DIR / 'motion_32.webp'
    sheet.save(out_webp, 'WEBP', quality=88, method=5)
    print(f'Saved {out_webp} ({sheet.size}, cell=({cw},{ch}), {out_webp.stat().st_size // 1024} KB)')

    # Visual QC sheet showing walk (top row) and bow action (bottom row) on Pelennor olive grass!
    qc = Image.new('RGBA', (4 * (cw + 8) + 8, 2 * (ch + 24) + 12), (112, 102, 36, 255))
    dr = ImageDraw.Draw(qc)
    for row_idx, group in enumerate((qc_walk, qc_atk)):
        for col_idx, (f, fim) in enumerate(group):
            x = 8 + col_idx * (cw + 8)
            y = 20 + row_idx * (ch + 24)
            gy = y + int(ch * (1 - pad_y / (1 + 2 * pad_y)))
            dr.line([(x, gy), (x + cw, gy)], fill=(215, 200, 110, 140), width=1)
            qc.alpha_composite(fim, (x, y))
            dr.text((x + 6, y - 15), f'frame {f}', fill=(255, 248, 210, 255))
    qc_path = SCRATCH_DIR / 'qc_legolas_motion.jpg'
    qc.convert('RGB').save(qc_path, quality=92)
    print(f'Saved {qc_path}')


if __name__ == '__main__':
    main()
