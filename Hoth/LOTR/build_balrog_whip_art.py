"""Build photorealistic Balrog Fire Whip VFX assets:
  - LOTR/game/balrog_whip_flames.webp (512x512 2x2 roaring volcanic fire plumes, true alpha)
  - LOTR/game/balrog_whip_burst.webp  (560x420 3/4 molten magma whip-crack blast ring, true alpha)
  - LOTR/game/balrog_whip.webp        (6x2 12-frame whip-casting Balrog sheet matching mobile.js padX=0.65, padY=0.30)
"""
from collections import deque
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
GAME_DIR = ROOT / 'game'
SCRATCH = Path('/Users/danieltagg/.gemini/antigravity/brain/63560ea6-0ce2-4e23-beaa-698e96892a06/scratch')
WHIP_DIR = SCRATCH / 'whip'


def black_to_fire_alpha(im: Image.Image, thresh: float = 16.0, gamma: float = 0.88) -> Image.Image:
    """Convert pitch-black studio fire plate to crisp un-premultiplied RGBA so flames glow cleanly with zero black box."""
    arr = np.asarray(im.convert('RGB'), dtype=np.float32)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    # Soft circular vignette fade near outer edges of each image only if needed; here flames have generous black margin
    mx = np.maximum(np.maximum(r, g), b)
    a_norm = np.clip((mx - thresh) / (255.0 - thresh), 0.0, 1.0) ** gamma
    # Un-premultiply color slightly so low-alpha wisps stay rich fiery orange/red instead of turning muddy dark
    denom = np.maximum(a_norm, 0.14)[..., None]
    rgb = np.clip(arr / denom, 0.0, 255.0)
    # Zero RGB wherever alpha is negligible
    rgb = np.where((a_norm > 0.01)[..., None], rgb, 0.0)
    out = np.dstack([rgb, np.clip(a_norm * 255.0, 0.0, 255.0)]).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


def cutout_white_floor(im: Image.Image, flip_x: bool = True) -> Image.Image:
    if flip_x:
        im = im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    arr = np.array(im.convert('RGB'), dtype=np.int16)
    H, W = arr.shape[:2]
    border = np.concatenate([arr[0, :, :], arr[-1, :, :], arr[:, 0, :], arr[:, -1, :]], axis=0)
    bg_rgb = np.median(border, axis=0)
    dist_bg = np.max(np.abs(arr - bg_rgb[None, None, :]), axis=2)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    lum = (r + g + b) / 3.0
    sat = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    is_bg = (dist_bg <= 26) & (lum >= 224) & (sat <= 16)
    yy_grid = np.arange(H)[:, None]
    is_bg |= (yy_grid >= int(H * 0.78)) & (lum >= 184) & (sat <= 20)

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

    cand = (dist_bg <= 20) & (lum >= 232) & (sat <= 14) & (~bg)
    vis = np.zeros((H, W), dtype=bool)
    for y in range(H):
        for x in range(W):
            if cand[y, x] and not vis[y, x]:
                comp = []
                qq = deque([(y, x)]); vis[y, x] = True
                while qq:
                    cy, cx = qq.popleft(); comp.append((cy, cx))
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < H and 0 <= nx < W and not vis[ny, nx] and cand[ny, nx]:
                            vis[ny, nx] = True; qq.append((ny, nx))
                if len(comp) >= 75:
                    for cy, cx in comp: bg[cy, cx] = True

    alpha = np.where(bg, 0.0, 255.0).astype(np.float32)
    rgb = arr.astype(np.float32)
    adj_bg = np.zeros((H, W), dtype=bool)
    adj_bg[1:, :] |= bg[:-1, :]
    adj_bg[:-1, :] |= bg[1:, :]
    adj_bg[:, 1:] |= bg[:, :-1]
    adj_bg[:, :-1] |= bg[:, 1:]
    rim = (~bg) & adj_bg
    rim_bright = rim & (lum > 200) & (sat < 22)
    alpha[rim_bright] *= 0.34
    rgb[rim_bright] *= 0.80

    ys, xs = np.where(~bg)
    pad = 10
    x0, y0 = max(0, int(xs.min()) - pad), max(0, int(ys.min()) - pad)
    x1, y1 = min(W, int(xs.max()) + pad), min(H, int(ys.max()) + pad)
    out = np.dstack([np.clip(rgb, 0, 255), np.clip(alpha, 0, 255)]).astype(np.uint8)[y0:y1, x0:x1]
    return Image.fromarray(out, 'RGBA')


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


def main():
    # 1. Build balrog_whip_flames.webp (512x512 2x2 true-alpha volcanic flame plumes)
    flames_raw = Image.open(WHIP_DIR / 'balrog_whip_flames_black.jpg')
    flames_rgba = black_to_fire_alpha(flames_raw, thresh=15.0, gamma=0.86).resize((512, 512), Image.Resampling.LANCZOS)
    f_out = GAME_DIR / 'balrog_whip_flames.webp'
    flames_rgba.save(f_out, 'WEBP', quality=86, method=4)
    print(f'Saved {f_out} ({flames_rgba.size}, {f_out.stat().st_size // 1024} KB)')

    # 2. Build balrog_whip_burst.webp (560x420 3/4 molten magma & fire whip-crack eruption ring)
    burst_raw = Image.open(WHIP_DIR / 'balrog_whip_burst_raw.jpg')
    burst_rgba = black_to_fire_alpha(burst_raw, thresh=14.0, gamma=0.84)
    # Crop tightly around glowing burst with clean soft margin
    ba = np.asarray(burst_rgba)[:, :, 3]
    ys, xs = np.where(ba > 12)
    x0, y0 = max(0, int(xs.min()) - 24), max(0, int(ys.min()) - 24)
    x1, y1 = min(burst_rgba.width, int(xs.max()) + 24), min(burst_rgba.height, int(ys.max()) + 24)
    burst_crop = burst_rgba.crop((x0, y0, x1, y1)).resize((560, 420), Image.Resampling.LANCZOS)
    b_out = GAME_DIR / 'balrog_whip_burst.webp'
    burst_crop.save(b_out, 'WEBP', quality=86, method=4)
    print(f'Saved {b_out} ({burst_crop.size}, {b_out.stat().st_size // 1024} KB)')

    # 3. Build 6x2 (12-frame) balrog_whip.webp matching 41.png scale & mobile.js padX=0.65, padY=0.30!
    base_41 = Image.open(GAME_DIR / '41.png').convert('RGBA')
    whip_pose = cutout_white_floor(Image.open(WHIP_DIR / '41_balrog_whip_pose.jpg'), flip_x=True)

    W, H = base_41.size
    pad_x, pad_y = 0.65, 0.30
    px_s, py_s = int(round(W * pad_x)), int(round(H * pad_y))
    PW, PH = W + 2 * px_s, H + 2 * py_s

    base_pad = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))
    base_pad.alpha_composite(base_41, (px_s, py_s))

    # Align coiled Fire-Whip Balrog pose to match 41.png hooves baseline & torso height cleanly!
    sc = (H * 1.12) / whip_pose.height
    nw, nh = int(round(whip_pose.width * sc)), int(round(whip_pose.height * sc))
    wp_res = whip_pose.resize((nw, nh), Image.Resampling.LANCZOS)
    whip_pad = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))
    # Anchor hooves & torso center right onto 41.png's center-bottom
    wx = int(round(px_s + W * 0.44 - nw * 0.38))
    wy = int(round(py_s + H * 0.99 - nh * 0.98))
    whip_pad.alpha_composite(wp_res, (wx, wy))

    core_w = 168
    ch_core = int(round(H * core_w / W / 2) * 2)
    cw = int(round(core_w * (1 + 2 * pad_x) / 2) * 2)
    ch = int(round(ch_core * (1 + 2 * pad_y) / 2) * 2)
    waist = (px_s + W * 0.48, py_s + H * 0.60)

    # 12 frames: 0..2 coiled roaring rear-back holding braided Fire Whip -> 3..8 violent forward lash -> 9..11 settle
    # (Switching to forward-lashing base_pad at f=3 ensures ZERO double-whip once the flying lash launches!)
    spec = [
        (whip_pad,  -4.0,   6.0,  -4.0, 1.00, 1.01),  # 0: ignite coiled whip behind
        (whip_pad, -10.0,  16.0, -12.0, 1.03, 1.04),  # 1: peak coil roar!
        (whip_pad,  -3.0,   4.0,  -8.0, 1.02, 1.02),  # 2: snap begins
        (base_pad,  +8.0, -10.0,  -6.0, 1.02, 1.01),  # 3: whip launches forward!
        (base_pad, +14.0, -20.0,  -1.0, 1.04, 0.99),  # 4: violent lash forward!
        (base_pad, +18.0, -28.0,   4.0, 1.06, 0.96),  # 5: FULL CRACK EXTENSION!
        (base_pad, +17.0, -26.0,   5.0, 1.05, 0.97),  # 6: hold impact crack
        (base_pad, +14.0, -22.0,   4.0, 1.04, 0.97),  # 7: inferno roar
        (base_pad, +10.0, -16.0,   3.0, 1.03, 0.98),  # 8: follow-through
        (base_pad,  +6.0, -10.0,   2.0, 1.02, 0.99),  # 9: recoil
        (base_pad,  +2.5,  -4.0,   1.0, 1.01, 1.00),  # 10: settle
        (base_pad,   0.0,   0.0,   0.0, 1.00, 1.00),  # 11: ready stance
    ]
    sheet = Image.new('RGBA', (6 * cw, 2 * ch), (0, 0, 0, 0))
    qc = Image.new('RGB', (cw * 4, ch * 2), (76, 68, 28))
    dr = ImageDraw.Draw(qc)
    for idx, (src_l, deg, tx, ty, sx, sy) in enumerate(spec):
        can = rotate_around(src_l, *waist, deg, tx, ty, sx, sy)
        cell = can.resize((cw, ch), Image.Resampling.LANCZOS)
        r_i, c_i = divmod(idx, 6)
        sheet.paste(cell, (c_i * cw, r_i * ch), cell)
        if idx in (0, 2, 4, 6):
            qi = (0, 2, 4, 6).index(idx)
            qc.paste(cell, (qi * cw, 0), cell)
            dr.text((qi * cw + 8, 6), f'whip f{idx}', fill=(255, 235, 130))

    # Put burst + flames preview on row 2 of QC image
    b_prev = burst_crop.copy(); b_prev.thumbnail((cw * 2 - 12, ch - 12))
    f_prev = flames_rgba.copy(); f_prev.thumbnail((cw * 2 - 12, ch - 12))
    qc.paste(b_prev, (8, ch + 6), b_prev)
    qc.paste(f_prev, (cw * 2 + 8, ch + 6), f_prev)
    dr.text((10, ch + 4), 'balrog_whip_burst.webp', fill=(255, 220, 110))
    dr.text((cw * 2 + 10, ch + 4), 'balrog_whip_flames.webp', fill=(255, 220, 110))

    w_out = GAME_DIR / 'balrog_whip.webp'
    sheet.save(w_out, 'WEBP', quality=85, method=4)
    qc_out = SCRATCH / 'qc_balrog_whip_assets.jpg'
    qc.save(qc_out, quality=92)
    print(f'Saved {w_out} ({sheet.size}, {w_out.stat().st_size // 1024} KB)')
    print(f'Saved {qc_out}')


if __name__ == '__main__':
    main()
