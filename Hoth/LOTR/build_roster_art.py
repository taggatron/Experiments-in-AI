"""Build hyper-photorealistic static sprites (<k>.png), motion sheets (motion_<k>.webp),
and auxiliary sheets (guard_17/23, sauron_*, balrog_whip) for all 13 remaining
heroes and core troops:
  Heroes: 34 (Gothmog), 35 (Witch-king foot), 39 (Sauron), 41 (Balrog), 42 (Éomer), 43 (Éowyn)
  Troops: 17 (Gondor Soldier), 18 (Gondor Pikeman), 19 (Gondor Archer), 20 (Rider of Rohan),
          23 (Orc Warrior), 24 (Mordor Pikeman), 25 (Orc Archer)

Matches exact canonical facing (Gondor/Rohan -> RIGHT, Mordor -> LEFT) and exact mobile.js
grid layouts & padding (padX=0.65/pad=0.30 for combat 6x8, pad=0.30 for 6x6, pad=0.125 for 6x4).
"""
from collections import deque
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
GAME_DIR = ROOT / 'game'
ART_DIR = Path('/Users/danieltagg/.gemini/antigravity/brain/63560ea6-0ce2-4e23-beaa-698e96892a06/scratch/portraits')
SCRATCH_DIR = ART_DIR.parent


def cutout_bg(im: Image.Image, flip_x: bool = False, min_pocket: int = 75, bg_tol: int = 24, floor_shadow: bool = False) -> Image.Image:
    if flip_x:
        im = im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    arr = np.array(im.convert('RGB'), dtype=np.int16)
    H, W = arr.shape[:2]
    # Sample border median color so both #FFFFFF and slight off-white (#F5F5F5) peel cleanly
    border = np.concatenate([arr[0, :, :], arr[-1, :, :], arr[:, 0, :], arr[:, -1, :]], axis=0)
    bg_rgb = np.median(border, axis=0)
    dist_bg = np.max(np.abs(arr - bg_rgb[None, None, :]), axis=2)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    lum = (r + g + b) / 3.0
    sat = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    is_bg = (dist_bg <= bg_tol) & (lum >= 224) & (sat <= 16)
    if floor_shadow:
        yy_grid = np.arange(H)[:, None]
        is_bg |= (yy_grid >= int(H * 0.78)) & (lum >= 188) & (sat <= 18)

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

    # Remove enclosed white background pockets (bowstring loops, bridle gaps, arm/cloak gaps)
    cand = (dist_bg <= max(14, bg_tol - 6)) & (lum >= 232) & (sat <= 12) & (~bg)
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
    rim_bright = rim & (lum > 205) & (sat < 22)
    alpha[rim_bright] *= 0.36
    rgb[rim_bright] *= 0.80

    ys, xs = np.where(~bg)
    pad = 12
    x0, y0 = max(0, int(xs.min()) - pad), max(0, int(ys.min()) - pad)
    x1, y1 = min(W, int(xs.max()) + pad), min(H, int(ys.max()) + pad)
    out = np.dstack([np.clip(rgb, 0, 255), np.clip(alpha, 0, 255)]).astype(np.uint8)[y0:y1, x0:x1]
    return Image.fromarray(out, 'RGBA')


def rect_mask(W: int, H: int, x0p, y0p, x1p, y1p, blur_r=1.6):
    m = Image.new('L', (W, H), 0)
    ImageDraw.Draw(m).rectangle((W * x0p / 100.0, H * y0p / 100.0, W * x1p / 100.0, H * y1p / 100.0), fill=255)
    if blur_r > 0:
        m = m.filter(ImageFilter.GaussianBlur(radius=blur_r))
    return m


def apply_mask(src: Image.Image, mask: Image.Image, invert: bool = False) -> Image.Image:
    m = np.asarray(mask, dtype=np.float32) / 255.0
    if invert:
        m = 1.0 - m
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


def split_biped(im: Image.Image, PW: int, PH: int, px_s: int, py_s: int, leg_y: float = 70.0, split_x: float = 50.0):
    W, H = im.size
    def to_pad(x):
        c = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))
        c.alpha_composite(x, (px_s, py_s))
        return c

    m_l = rect_mask(W, H, 0, leg_y, split_x, 100.5, blur_r=1.8)
    m_r = rect_mask(W, H, split_x, leg_y, 100.5, 100.5, blur_r=1.8)
    m_legs = rect_mask(W, H, 0, leg_y, 100.5, 100.5, blur_r=1.8)

    # Subtle dark hip connector tucked just behind torso hem so leg rotation never exposes a gap
    def pad_leg(mask, is_right):
        ll = apply_mask(im, mask)
        ext = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        arr = np.array(ll)
        ys, xs = np.where(arr[:, :, 3] > 60)
        if len(xs):
            # Sample dark average near top of leg
            sel = ys < ys.min() + max(6, H // 20)
            vis_px = arr[ys[sel], xs[sel]]
            col = tuple(int(v * 0.72) for v in (np.median(vis_px[:, :3], axis=0) if len(vis_px) else (36, 32, 30))) + (255,)
            lx0, lx1 = int(np.percentile(xs, 25)), int(np.percentile(xs, 75))
            ly0 = max(0, int(H * (leg_y - 5.5) / 100.0))
            ly1 = min(H, int(H * (leg_y + 3.0) / 100.0))
            if lx1 > lx0 + 2:
                ImageDraw.Draw(ext).rectangle((lx0, ly0, lx1, ly1), fill=col)
        ext.alpha_composite(ll)
        return to_pad(ext)

    leg_l = pad_leg(m_l, False)
    leg_r = pad_leg(m_r, True)
    body = to_pad(apply_mask(im, m_legs, invert=True))
    return body, leg_l, leg_r


def build_biped_unit(k: int, src_name: str, flip_x: bool, facing_sign: int,
                     rows: int, pad_x: float, pad_y: float, atk_kind: str,
                     tw: int = 380, core_w: int = 128, leg_y: float = 70.0, split_x: float = 50.0,
                     extra_sheets: bool = False, floor_shadow: bool = False):
    raw = cutout_bg(Image.open(ART_DIR / src_name), flip_x=flip_x, floor_shadow=floor_shadow)
    th = int(round(raw.height * tw / raw.width))
    hero = raw.resize((tw, th), Image.Resampling.LANCZOS)
    out_png = GAME_DIR / f'{k}.png'
    hero.save(out_png, optimize=True)

    W, H = hero.size
    px_s, py_s = int(round(W * pad_x)), int(round(H * pad_y))
    PW, PH = W + 2 * px_s, H + 2 * py_s
    body, leg_l, leg_r = split_biped(hero, PW, PH, px_s, py_s, leg_y=leg_y, split_x=split_x)
    full = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))
    full.alpha_composite(hero, (px_s, py_s))

    ch_core = int(round(H * core_w / W / 2) * 2)
    cw = int(round(core_w * (1 + 2 * pad_x) / 2) * 2)
    ch = int(round(ch_core * (1 + 2 * pad_y) / 2) * 2)

    piv = lambda xp, yp: (px_s + W * xp / 100.0, py_s + H * yp / 100.0)
    waist = piv(50.0, 52.0)
    hip_l = piv(split_x - 14.0, leg_y)
    hip_r = piv(split_x + 14.0, leg_y)
    d = facing_sign  # +1 for right-facing Gondor, -1 for left-facing Mordor

    total_frames = 6 * rows
    sheet = Image.new('RGBA', (6 * cw, rows * ch), (0, 0, 0, 0))
    qc_samples = []

    for f in range(total_frames):
        if f < 24:
            phi = (f / 24.0) * math.tau
            sf = math.sin(phi)
            sb = -sf
            amp_leg = 8.5 if k == 35 else 11.5
            body_dy = -3.8 * math.cos(2.0 * phi) + 1.0
            body_dx = 1.6 * sf * d
            body_tilt = 2.0 * sf * d
            ly_l = -max(0.0, math.cos(phi + math.pi - 0.1)) * (6.0 if k == 35 else 9.0) + body_dy * 0.3
            ly_r = -max(0.0, math.cos(phi - 0.1)) * (6.0 if k == 35 else 9.0) + body_dy * 0.3
            canvas = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))
            canvas.alpha_composite(rotate_around(leg_l, *hip_l, -amp_leg * sb, body_dx + 6.0 * sb, ly_l))
            canvas.alpha_composite(rotate_around(leg_r, *hip_r, -amp_leg * sf, body_dx + 6.0 * sf, ly_r))
            canvas.alpha_composite(rotate_around(body, *waist, body_tilt, body_dx, body_dy))
        else:
            n_atk = total_frames - 24
            p = (f - 24) / max(1, n_atk - 1)
            if atk_kind == 'bow':
                # Aim lift -> taut hold -> crisp recoil -> settle
                if p < 0.55:
                    a = math.sin((p / 0.55) * math.pi * 0.5)
                    deg, tx, ty, sx, sy = 7.5 * a * d, -4.0 * a * d, -3.0 * a, 1.0, 1.01
                elif p < 0.72:
                    q = (p - 0.55) / 0.17
                    r = math.sin(q * math.pi)
                    deg, tx, ty, sx, sy = (7.5 - 5.0 * r) * d, (-4.0 - 4.0 * r) * d, -2.0, 1.0, 1.0
                else:
                    q = 1.0 - (p - 0.72) / 0.28
                    deg, tx, ty, sx, sy = 7.0 * q * d, -3.0 * q * d, -2.0 * q, 1.0, 1.0
            elif atk_kind == 'pike':
                # Brace back -> explosive forward spear lunge -> withdraw
                if p < 0.42:
                    a = math.sin((p / 0.42) * math.pi * 0.5)
                    deg, tx, ty, sx, sy = 8.0 * a * d, -14.0 * a * d, 3.0 * a, 0.98, 1.02
                elif p < 0.68:
                    q = (p - 0.42) / 0.26
                    s = math.sin(q * math.pi * 0.5)
                    deg, tx, ty, sx, sy = (8.0 - 20.0 * s) * d, (-14.0 + 46.0 * s) * d, 3.0 - 1.0 * s, 1.04, 0.97
                else:
                    q = 1.0 - (p - 0.68) / 0.32
                    q2 = q * q * (3 - 2 * q)
                    deg, tx, ty, sx, sy = -12.0 * q2 * d, 32.0 * q2 * d, 2.0 * q2, 1.0 + 0.04 * q2, 1.0 - 0.03 * q2
            else:
                # Heavy sword / mace / Balrog cleave: coil back -> violent forward hack -> recover
                reach = 36.0 if k in (39, 41) else 26.0
                ang_bk = 13.0 if k in (39, 41) else 10.5
                ang_fw = -21.0 if k in (39, 41) else -17.5
                if p < 0.42:
                    a = math.sin((p / 0.42) * math.pi * 0.5)
                    deg, tx, ty, sx, sy = ang_bk * a * d, -12.0 * a * d, -8.0 * a, 0.98, 1.03
                elif p < 0.64:
                    q = (p - 0.42) / 0.22
                    s = math.sin(q * math.pi * 0.5)
                    deg = (ang_bk + (ang_fw - ang_bk) * s) * d
                    tx = (-12.0 + (reach + 12.0) * s) * d
                    ty = -8.0 + 13.0 * s
                    sx, sy = 1.0 + 0.05 * s, 1.0 - 0.05 * s
                else:
                    q = 1.0 - (p - 0.64) / 0.36
                    q2 = q * q * (3 - 2 * q)
                    deg, tx, ty = ang_fw * q2 * d, reach * q2 * d, 5.0 * q2
                    sx, sy = 1.0 + 0.05 * q2, 1.0 - 0.05 * q2
            canvas = rotate_around(full, *waist, deg, tx, ty, sx, sy)

        cell = canvas.resize((cw, ch), Image.Resampling.LANCZOS)
        r_i, c_i = divmod(f, 6)
        sheet.paste(cell, (c_i * cw, r_i * ch), cell)
        if f in (0, 12, total_frames - max(1, (total_frames - 24) // 2)):
            qc_samples.append((f, cell))

    out_webp = GAME_DIR / f'motion_{k}.webp'
    sheet.save(out_webp, 'WEBP', quality=84, method=4)

    # Auxiliary sheets for exact compatibility with shields.js & mobile.js!
    if extra_sheets and k in (17, 23):
        # guard_17.webp / guard_23.webp: 6x2 (12 frames), padX=0.65, padY=0.30
        gsheet = Image.new('RGBA', (6 * cw, 2 * ch), (0, 0, 0, 0))
        for gf in range(12):
            lv = gf / 11.0
            gcan = rotate_around(full, *waist, 8.5 * lv * d, -6.0 * lv * d, 5.0 * lv, 1.02, 0.96)
            gcell = gcan.resize((cw, ch), Image.Resampling.LANCZOS)
            rr, cc = divmod(gf, 6)
            gsheet.paste(gcell, (cc * cw, rr * ch), gcell)
        gsheet.save(GAME_DIR / f'guard_{k}.webp', 'WEBP', quality=84, method=4)

    if extra_sheets and k == 39:
        # sauron_lift / strike / follow + sauron_start / sauron_stop (6x2, padX=0.65, padY=0.30)
        for nm, deg, tx, ty in (('sauron_lift', -12, 8, -10), ('sauron_strike', 18, -24, 6), ('sauron_follow', 9, -12, 3)):
            im_p = rotate_around(full, *waist, deg, tx, ty).crop((px_s, py_s, px_s + W, py_s + H))
            im_p.save(GAME_DIR / f'{nm}.webp', 'WEBP', quality=86, method=4)
        for nm, is_start in (('sauron_start', True), ('sauron_stop', False)):
            tsheet = Image.new('RGBA', (6 * cw, 2 * ch), (0, 0, 0, 0))
            for tf in range(12):
                u = tf / 11.0
                wgt = u if is_start else (1.0 - u)
                phi = u * math.pi * 0.5
                tcan = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))
                tcan.alpha_composite(rotate_around(leg_l, *hip_l, 8.0 * wgt * math.sin(phi), -4.0 * wgt, -4.0 * wgt * math.sin(phi)))
                tcan.alpha_composite(rotate_around(leg_r, *hip_r, -8.0 * wgt * math.sin(phi), 4.0 * wgt, 0.0))
                tcan.alpha_composite(rotate_around(body, *waist, -2.5 * wgt, -2.0 * wgt, -2.0 * wgt))
                tcell = tcan.resize((cw, ch), Image.Resampling.LANCZOS)
                rr, cc = divmod(tf, 6)
                tsheet.paste(tcell, (cc * cw, rr * ch), tcell)
            tsheet.save(GAME_DIR / f'{nm}.webp', 'WEBP', quality=84, method=4)

    if extra_sheets and k == 41:
        # balrog_whip.webp: 6x2 (12 frames), padX=0.65, padY=0.30 (rearing volcanic roar & Fire Whip lash!)
        wsheet = Image.new('RGBA', (6 * cw, 2 * ch), (0, 0, 0, 0))
        for wf in range(12):
            u = wf / 11.0
            rear = math.sin(u * math.pi)
            lash = math.sin(max(0.0, (u - 0.38) / 0.62) * math.pi)
            wcan = rotate_around(full, *waist, (-14.0 * rear + 22.0 * lash), (-18.0 * lash + 8.0 * rear), -14.0 * rear + 4.0 * lash, 1.0 + 0.06 * rear, 1.04 * rear + (1.0 - rear))
            wcell = wcan.resize((cw, ch), Image.Resampling.LANCZOS)
            rr, cc = divmod(wf, 6)
            wsheet.paste(wcell, (cc * cw, rr * ch), wcell)
        wsheet.save(GAME_DIR / 'balrog_whip.webp', 'WEBP', quality=84, method=4)

    print(f'k={k:2d} ({src_name:22s}): {hero.size} ({out_png.stat().st_size//1024} KB), motion_{k}.webp {sheet.size} ({out_webp.stat().st_size//1024} KB)')
    return hero, qc_samples


def build_cavalry_unit(k: int, src_name: str, tw: int = 440, core_w: int = 160):
    raw = cutout_bg(Image.open(ART_DIR / src_name), flip_x=False, min_pocket=70, bg_tol=26)
    th = int(round(raw.height * tw / raw.width))
    hero = raw.resize((tw, th), Image.Resampling.LANCZOS)
    out_png = GAME_DIR / f'{k}.png'
    hero.save(out_png, optimize=True)

    # Cavalry uses 6x4 (24 frames), pad = 0.125 matching mobile.js!
    W, H = hero.size
    pad = 0.125
    px_s, py_s = int(round(W * pad)), int(round(H * pad))
    PW, PH = W + 2 * px_s, H + 2 * py_s

    def to_pad(x):
        c = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))
        c.alpha_composite(x, (px_s, py_s))
        return c

    # Cleanly split horse forelegs & hindlegs below barrel (~65% height) so hooves gallop dynamically!
    m_hind = rect_mask(W, H, 18.0, 64.0, 52.0, 100.5, blur_r=2.0)
    m_fore = rect_mask(W, H, 52.0, 62.0, 96.0, 100.5, blur_r=2.0)
    m_legs = rect_mask(W, H, 18.0, 63.0, 96.0, 100.5, blur_r=2.0)
    hind_l = to_pad(apply_mask(hero, m_hind))
    fore_l = to_pad(apply_mask(hero, m_fore))
    body_l = to_pad(apply_mask(hero, m_legs, invert=True))

    ch_core = int(round(H * core_w / W / 2) * 2)
    cw = int(round(core_w * (1 + 2 * pad) / 2) * 2)
    ch = int(round(ch_core * (1 + 2 * pad) / 2) * 2)

    piv = lambda xp, yp: (px_s + W * xp / 100.0, py_s + H * yp / 100.0)
    sheet = Image.new('RGBA', (6 * cw, 4 * ch), (0, 0, 0, 0))
    qc_samples = []
    for f in range(24):
        phi = (f / 24.0) * math.tau
        s1 = math.sin(phi)
        s2 = math.sin(phi + 1.15)
        bob = -4.8 * math.cos(phi)
        pitch = 3.2 * s1
        canvas = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))
        canvas.alpha_composite(rotate_around(hind_l, *piv(38.0, 64.0), 13.5 * s2, -3.5 * s2, bob * 0.55))
        canvas.alpha_composite(rotate_around(fore_l, *piv(66.0, 62.0), -14.5 * s1, 4.5 * s1, bob * 0.55))
        canvas.alpha_composite(rotate_around(body_l, *piv(52.0, 52.0), pitch, 2.0 * s1, bob))
        cell = canvas.resize((cw, ch), Image.Resampling.LANCZOS)
        r_i, c_i = divmod(f, 6)
        sheet.paste(cell, (c_i * cw, r_i * ch), cell)
        if f in (0, 12):
            qc_samples.append((f, cell))

    out_webp = GAME_DIR / f'motion_{k}.webp'
    sheet.save(out_webp, 'WEBP', quality=84, method=4)
    print(f'k={k:2d} ({src_name:22s}): {hero.size} ({out_png.stat().st_size//1024} KB), motion_{k}.webp {sheet.size} ({out_webp.stat().st_size//1024} KB)')
    return hero, qc_samples


def main():
    built = []
    # 6 Remaining Heroes
    built.append((34, *build_biped_unit(34, '34_gothmog.jpg', True, -1, rows=6, pad_x=0.30, pad_y=0.30, atk_kind='sword', tw=400, core_w=136, leg_y=69.0, split_x=52.0)))
    built.append((35, *build_biped_unit(35, '35_witchking.jpg', False, -1, rows=4, pad_x=0.125, pad_y=0.125, atk_kind='sword', tw=400, core_w=136, leg_y=74.0, split_x=52.0)))
    built.append((39, *build_biped_unit(39, '39_sauron.jpg', False, -1, rows=8, pad_x=0.65, pad_y=0.30, atk_kind='sword', tw=420, core_w=144, leg_y=68.0, split_x=52.0, extra_sheets=True)))
    built.append((41, *build_biped_unit(41, '41_balrog_v2.jpg', False, -1, rows=8, pad_x=0.65, pad_y=0.30, atk_kind='sword', tw=480, core_w=168, leg_y=72.0, split_x=44.0, extra_sheets=True, floor_shadow=True)))
    built.append((42, *build_cavalry_unit(42, '42_eomer.jpg', tw=440, core_w=160)))
    built.append((43, *build_cavalry_unit(43, '43_eowyn.jpg', tw=440, core_w=160)))

    # 7 Core Troops
    built.append((17, *build_biped_unit(17, '17_gondor_soldier.jpg', False, +1, rows=8, pad_x=0.65, pad_y=0.30, atk_kind='sword', tw=340, core_w=116, leg_y=71.0, split_x=48.0, extra_sheets=True)))
    built.append((18, *build_biped_unit(18, '18_gondor_pikeman.jpg', False, +1, rows=8, pad_x=0.65, pad_y=0.30, atk_kind='pike', tw=380, core_w=132, leg_y=72.0, split_x=38.0)))
    built.append((19, *build_biped_unit(19, '19_gondor_archer.jpg', False, +1, rows=8, pad_x=0.65, pad_y=0.30, atk_kind='bow', tw=360, core_w=122, leg_y=70.0, split_x=44.0)))
    built.append((20, *build_cavalry_unit(20, '20_rohan_rider.jpg', tw=420, core_w=152)))
    built.append((23, *build_biped_unit(23, '23_orc_warrior.jpg', True, -1, rows=8, pad_x=0.65, pad_y=0.30, atk_kind='sword', tw=340, core_w=116, leg_y=72.0, split_x=52.0, extra_sheets=True)))
    built.append((24, *build_biped_unit(24, '24_orc_pikeman.jpg', True, -1, rows=8, pad_x=0.65, pad_y=0.30, atk_kind='pike', tw=380, core_w=132, leg_y=72.0, split_x=60.0)))
    built.append((25, *build_biped_unit(25, '25_orc_archer.jpg', False, -1, rows=8, pad_x=0.65, pad_y=0.30, atk_kind='bow', tw=360, core_w=122, leg_y=69.0, split_x=62.0)))

    # Master QC contact sheet showing all 13 cutouts on Pelennor grass green
    qc = Image.new('RGB', (220 * 5, 220 * 3), (96, 86, 32))
    dr = ImageDraw.Draw(qc)
    for i, (k, hero, _) in enumerate(built):
        thumb = hero.copy()
        thumb.thumbnail((202, 194), Image.Resampling.LANCZOS)
        ox, oy = (i % 5) * 220, (i // 5) * 220
        qc.paste(thumb, (ox + (220 - thumb.width) // 2, oy + (220 - thumb.height) // 2 + 6), thumb)
        dr.text((ox + 8, oy + 4), f'k={k}', fill=(255, 240, 130))
    qc_path = SCRATCH_DIR / 'qc_roster_cutouts.jpg'
    qc.save(qc_path, quality=92)
    print(f'Saved {qc_path}')


if __name__ == '__main__':
    main()
