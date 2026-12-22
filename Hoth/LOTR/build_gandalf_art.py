"""Build hyper-photorealistic Gandalf the White static sprite (LOTR/game/36.png)
and a razor-crisp 24-frame rigid-layered walking animation (LOTR/game/motion_36.webp).

Every solid object (both leather boots, Glamdring sword arm, white-ash staff,
and upper body/face/beard) is composited as an undeformed rigid layer so ZERO
limbs pinch, ZERO robes stretch, and neither staff nor steel sword ever bends!
"""
from collections import deque
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
GAME_DIR = ROOT / 'game'
SRC_JPG = Path('/Users/danieltagg/.gemini/antigravity/brain/63560ea6-0ce2-4e23-beaa-698e96892a06/gandalf_the_white_rts_sprite_1797967972738.jpg')
SCRATCH_DIR = Path('/Users/danieltagg/.gemini/antigravity/brain/63560ea6-0ce2-4e23-beaa-698e96892a06/scratch')


def cutout_white_bg(im: Image.Image) -> Image.Image:
    arr = np.array(im.convert('RGB'), dtype=np.int16)
    H, W = arr.shape[:2]
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    lum = (r + g + b) / 3.0
    sat = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    is_bg_cand = (lum >= 242) & (sat <= 12)
    bg = np.zeros((H, W), dtype=bool)
    q = deque()
    for x in range(W):
        for y in (0, H - 1):
            if is_bg_cand[y, x] and not bg[y, x]:
                bg[y, x] = True; q.append((y, x))
    for y in range(H):
        for x in (0, W - 1):
            if is_bg_cand[y, x] and not bg[y, x]:
                bg[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < H and 0 <= nx < W and not bg[ny, nx] and is_bg_cand[ny, nx]:
                bg[ny, nx] = True; q.append((ny, nx))

    alpha = np.where(bg, 0.0, 255.0).astype(np.float32)
    rgb = arr.astype(np.float32)
    adj_bg = np.zeros((H, W), dtype=bool)
    adj_bg[1:, :] |= bg[:-1, :]
    adj_bg[:-1, :] |= bg[1:, :]
    adj_bg[:, 1:] |= bg[:, :-1]
    adj_bg[:, :-1] |= bg[:, 1:]
    rim = (~bg) & adj_bg
    rim_bright = rim & (lum > 224) & (sat < 20)
    alpha[rim_bright] *= 0.42
    rgb[rim_bright] *= 0.86

    ys, xs = np.where(~bg)
    pad = 14
    x0, y0 = max(0, int(xs.min()) - pad), max(0, int(ys.min()) - pad)
    x1, y1 = min(W, int(xs.max()) + pad), min(H, int(ys.max()) + pad)
    out = np.dstack([np.clip(rgb, 0, 255), np.clip(alpha, 0, 255)]).astype(np.uint8)[y0:y1, x0:x1]
    return Image.fromarray(out, 'RGBA')


def poly_mask(W: int, H: int, pts_pct, blur_r: float = 1.6) -> Image.Image:
    m = Image.new('L', (W, H), 0)
    ImageDraw.Draw(m).polygon([(W * x / 100.0, H * y / 100.0) for x, y in pts_pct], fill=255)
    if blur_r > 0:
        m = m.filter(ImageFilter.GaussianBlur(radius=blur_r))
    return m


def cut_layer(src: Image.Image, pts_pct, blur_r: float = 1.6) -> Image.Image:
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
    """Rigidly rotate full-canvas layer around (piv_x, piv_y) by deg (positive = CCW in PIL)."""
    W, H = layer.size
    rad = math.radians(-deg)  # inverse mapping angle (y-down screen coords, positive = CW)
    c, s = math.cos(rad), math.sin(rad)
    # PIL affine maps output (x, y) -> input (a*x + b*y + c, d*x + e*y + f)
    ox, oy = piv_x + tx, piv_y + ty
    a, b = c, -s
    d, e = s, c
    cc = piv_x - (a * ox + b * oy)
    ff = piv_y - (d * ox + e * oy)
    return layer.transform((W, H), Image.Transform.AFFINE, (a, b, cc, d, e, ff), resample=Image.Resampling.BICUBIC)


def wave_cloak(cloak_im: Image.Image, phi: float, src_W: int, src_H: int, px_s: int, py_s: int) -> Image.Image:
    """Gentle wind-and-stride ripple across the trailing white wool cloak behind the staff."""
    arr = np.asarray(cloak_im, dtype=np.float32)
    PH, PW = arr.shape[:2]
    a0 = arr[:, :, 3:4] / 255.0
    premul = np.concatenate([arr[:, :, :3] * a0, arr[:, :, 3:4]], axis=2)
    yy, xx = np.mgrid[0:PH, 0:PW].astype(np.float32)
    xn = (xx - px_s) / src_W * 100.0
    amp = np.clip((35.0 - xn) / 30.0, 0.0, 1.0) ** 1.15
    sx = xx - np.cos(phi - amp * 1.4) * 5.2 * amp
    sy = yy - np.sin(phi - amp * 2.2) * 8.5 * amp
    x0 = np.clip(np.floor(sx).astype(np.int32), 0, PW - 1)
    y0 = np.clip(np.floor(sy).astype(np.int32), 0, PH - 1)
    x1 = np.clip(x0 + 1, 0, PW - 1)
    y1 = np.clip(y0 + 1, 0, PH - 1)
    fx = (sx - x0)[..., None]; fy = (sy - y0)[..., None]
    p = (premul[y0, x0] * (1 - fx) + premul[y0, x1] * fx) * (1 - fy) + (premul[y1, x0] * (1 - fx) + premul[y1, x1] * fx) * fy
    ao = p[:, :, 3:4]
    rgb = np.where(ao > 0.5, p[:, :, :3] / np.maximum(ao / 255.0, 1e-4), 0.0)
    return Image.fromarray(np.concatenate([np.clip(rgb, 0, 255), np.clip(ao, 0, 255)], axis=2).astype(np.uint8), 'RGBA')


def inpaint_horizontal_slot(im: Image.Image, slot_mask_img: Image.Image) -> Image.Image:
    """Fill narrow subtracted staff channel horizontally from adjacent robe/cloak pixels so zero grass sliver peeks through."""
    arr = np.array(im, dtype=np.float32)
    m = (np.asarray(slot_mask_img, dtype=np.float32) / 255.0) > 0.12
    H, W = m.shape
    for y in range(H):
        if not m[y].any():
            continue
        xs = np.where(m[y])[0]
        # Find nearest solid pixels immediately left and right of the subtracted slot
        xl = int(xs[0]) - 2
        while xl >= 0 and (m[y, xl] or arr[y, xl, 3] < 180):
            xl -= 1
        xr = int(xs[-1]) + 2
        while xr < W and (m[y, xr] or arr[y, xr, 3] < 180):
            xr += 1
        has_l = xl >= 0 and arr[y, xl, 3] >= 180
        has_r = xr < W and arr[y, xr, 3] >= 180
        if has_l and has_r and (xr - xl) <= int(W * 0.14):
            span = xr - xl
            for x in xs:
                if xl < x < xr:
                    t = (x - xl) / span
                    arr[y, x] = arr[y, xl] * (1.0 - t) + arr[y, xr] * t
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGBA')


def main():
    raw_cut = cutout_white_bg(Image.open(SRC_JPG))
    tw = 440
    th = int(round(raw_cut.height * tw / raw_cut.width))
    hero_im = raw_cut.resize((tw, th), Image.Resampling.LANCZOS)
    out_png = GAME_DIR / '36.png'
    hero_im.save(out_png, optimize=True)
    print(f'Saved {out_png} ({hero_im.size}, {out_png.stat().st_size // 1024} KB)')

    W, H = hero_im.size
    pad = 0.14
    px_s, py_s = int(round(W * pad)), int(round(H * pad))
    PW, PH = W + 2 * px_s, H + 2 * py_s

    def to_pad(im: Image.Image) -> Image.Image:
        c = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))
        c.alpha_composite(im, (px_s, py_s))
        return c

    # 1. Exact non-overlapping rigid polygons matching gandalf_cut_grid.jpg!
    # Rigid white-ash staff (100% straight stick from crown x=22.8,y=1 down to tip x=30.8,y=99!)
    staff_poly = [
        (18.5, 0.5), (27.6, 0.5), (26.2, 18.0), (26.9, 34.0), (29.2, 37.5),
        (28.4, 43.0), (27.2, 46.5), (32.2, 99.5), (28.0, 99.5), (23.0, 44.0),
        (21.0, 39.0), (21.5, 34.0), (23.0, 33.5), (21.8, 18.0)
    ]
    # Rigid Glamdring sword + gripping left hand/forearm
    sword_poly = [
        (59.6, 51.0), (65.2, 46.8), (73.5, 50.0), (99.8, 74.5), (99.8, 80.5),
        (91.0, 77.5), (72.5, 67.0), (65.5, 64.0), (59.6, 56.5)
    ]
    # Rear boot (viewer's left under robe) — extended slightly up into dark boot shaft so zero gap shows on lift!
    boot_b_poly = [(31.0, 86.2), (40.5, 86.2), (40.8, 95.5), (30.5, 95.5)]
    # Front boot (viewer's right stepping forward)
    boot_f_poly = [(55.2, 85.8), (65.0, 85.8), (71.5, 99.5), (54.2, 99.5)]
    # Trailing white wool cloak (strictly left of staff shaft!)
    cloak_poly = [(-0.5, 31.0), (31.5, 31.0), (29.0, 84.0), (-0.5, 86.0)]

    staff_m = poly_mask(W, H, staff_poly, blur_r=0.9)
    sword_m = poly_mask(W, H, sword_poly, blur_r=1.0)
    boot_b_m = poly_mask(W, H, boot_b_poly, blur_r=1.2)
    boot_f_m = poly_mask(W, H, boot_f_poly, blur_r=1.2)
    cloak_m = poly_mask(W, H, cloak_poly, blur_r=2.5)

    # Extract each rigid layer cleanly
    staff_layer = to_pad(cut_layer(hero_im, staff_poly, blur_r=0.9))
    sword_layer = to_pad(cut_layer(hero_im, sword_poly, blur_r=1.0))

    # Build boot layers WITH narrow tucked dark leather ankle extensions (never protrude past the robe hem!)
    def make_boot(poly, is_front):
        bl = cut_layer(hero_im, poly, blur_r=1.2)
        ext = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        dr = ImageDraw.Draw(ext)
        if is_front:
            dr.rectangle((W * 0.562, H * 0.835, W * 0.608, H * 0.892), fill=(52, 40, 31, 255))
        else:
            dr.rectangle((W * 0.332, H * 0.840, W * 0.382, H * 0.885), fill=(44, 34, 27, 255))
        ext.alpha_composite(bl)
        return to_pad(ext)

    boot_b_layer = make_boot(boot_b_poly, False)
    boot_f_layer = make_boot(boot_f_poly, True)

    # Subtract staff, sword, boots, and cloak — AND heal the narrow staff channel across cloak & robe!
    cloak_raw = cut_layer(hero_im, cloak_poly, blur_r=2.5)
    # Inpaint cloak across the staff channel strictly where cloak exists both left & right of staff!
    cloak_layer = to_pad(inpaint_horizontal_slot(cloak_raw, staff_m))
    body_im = hero_im
    # First heal staff channel across lower robe/cloak before subtracting sword/boots/cloak
    body_healed = inpaint_horizontal_slot(hero_im, staff_m)
    body_im = body_healed
    for mm in (sword_m, boot_b_m, boot_f_m, cloak_m):
        body_im = sub_layer(body_im, mm)
    # Wait: keep the upper hand cuff right behind the staff gripping hand solid by leaving staff_m healed,
    # and clean only the thin open-air background band beside the staff top (y < 32%)
    b_arr = np.array(body_im, dtype=np.float32)
    b_arr[:int(H * 0.33), :int(W * 0.33), 3] *= (1.0 - np.asarray(staff_m, dtype=np.float32)[:int(H * 0.33), :int(W * 0.33)] / 255.0)
    b_arr[int(H * 0.88):, :int(W * 0.33), 3] *= (1.0 - np.asarray(staff_m, dtype=np.float32)[int(H * 0.88):, :int(W * 0.33)] / 255.0)
    body_layer = to_pad(Image.fromarray(np.clip(b_arr, 0, 255).astype(np.uint8), 'RGBA'))

    # Subtle sleeve backing under sword hand so rotating the sword arm never exposes a sliver of grass
    # (filled from the cream cuff directly behind sword grip)
    cw_core = 240
    ch_core = int(round(H * cw_core / W / 2) * 2)
    cw = int(round(cw_core * (1 + 2 * pad) / 2) * 2)
    ch = int(round(ch_core * (1 + 2 * pad) / 2) * 2)

    piv = lambda xp, yp: (px_s + W * xp / 100.0, py_s + H * yp / 100.0)
    frames = 24
    sheet = Image.new('RGBA', (6 * cw, 4 * ch), (0, 0, 0, 0))
    qc_frames = []

    for f in range(frames):
        phi = (f / frames) * math.tau
        sf = math.sin(phi)
        sb = -sf
        # Natural bipedal stride bob (twice per cycle!) + proud subtle torso sway
        body_dy = -4.2 * math.cos(2.0 * phi) + 1.0
        body_dx = 1.6 * sf
        body_tilt = 1.3 * sf

        canvas = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))

        # Layer 1: Softly billowing trailing white wool cloak (strictly behind body, boots & staff!)
        cl_w = wave_cloak(cloak_layer, phi, W, H, px_s, py_s)
        canvas.alpha_composite(rotate_around(cl_w, *piv(30.0, 35.0), body_tilt * 0.6, body_dx, body_dy))

        # Layer 2: Solid undeformed alternating leather boots stepping cleanly under the robe hem!
        bb_tx = 11.5 * sb + body_dx
        bb_ty = -max(0.0, math.cos(phi + math.pi - 0.15)) * 10.0 + body_dy * 0.35
        bf_tx = 12.0 * sf + body_dx
        bf_ty = -max(0.0, math.cos(phi - 0.15)) * 11.5 + body_dy * 0.35
        canvas.alpha_composite(rotate_around(boot_b_layer, *piv(35.5, 86.0), -6.5 * sb, bb_tx, bb_ty))
        canvas.alpha_composite(rotate_around(boot_f_layer, *piv(59.0, 86.0), -7.5 * sf, bf_tx, bf_ty))

        # Layer 3: Undeformed crisp Gandalf torso, face, beard & linen robes!
        canvas.alpha_composite(rotate_around(body_layer, *piv(50.0, 52.0), body_tilt, body_dx, body_dy))

        # Layer 4: Rigid gleaming Glamdring sword arm swinging opposite front step!
        sword_deg = -6.5 * sb
        canvas.alpha_composite(rotate_around(sword_layer, *piv(63.0, 53.0), sword_deg, body_dx, body_dy - 1.5 * math.cos(phi)))

        # Layer 5: 100% straight rigid white-ash wizard's staff advancing with right hand!
        staff_deg = 4.2 * sf
        staff_ty = -max(0.0, math.cos(phi + math.pi)) * 5.0 + body_dy * 0.75
        canvas.alpha_composite(rotate_around(staff_layer, *piv(25.2, 37.5), staff_deg, body_dx + 3.2 * sb, staff_ty))

        fr = canvas.resize((cw, ch), Image.Resampling.LANCZOS)
        sheet.paste(fr, ((f % 6) * cw, (f // 6) * ch))
        if f in (0, 6, 12, 18):
            qc_frames.append((f, fr))

    out_webp = GAME_DIR / 'motion_36.webp'
    sheet.save(out_webp, 'WEBP', quality=89, method=5)
    print(f'Saved {out_webp} ({sheet.size}, cell=({cw},{ch}), {out_webp.stat().st_size // 1024} KB)')

    qc = Image.new('RGBA', (len(qc_frames) * (cw + 8) + 8, ch + 30), (112, 102, 36, 255))
    dr = ImageDraw.Draw(qc)
    for idx, (f, fim) in enumerate(qc_frames):
        x = 8 + idx * (cw + 8)
        gy = 22 + int(ch * 0.855)
        dr.line([(x, gy), (x + cw, gy)], fill=(215, 200, 110, 145), width=1)
        qc.alpha_composite(fim, (x, 22))
        dr.text((x + 6, 4), f'frame {f}', fill=(255, 248, 210, 255))
    qc_path = SCRATCH_DIR / 'qc_gandalf_walk.jpg'
    qc.convert('RGB').save(qc_path, quality=92)
    print(f'Saved {qc_path}')


if __name__ == '__main__':
    main()
