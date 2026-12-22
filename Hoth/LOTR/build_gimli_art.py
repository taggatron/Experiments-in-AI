"""Build hyper-photorealistic Gimli, son of Glóin static sprite (LOTR/game/31.png)
and a 6x8 (48-frame) walk + elaborate 360-degree Axe Dance combat sheet (LOTR/game/motion_31.webp).

Uses three studio-matched live-action poses of Gimli:
  - front:    gimli_rts_sprite_1797970918949.jpg (3/4 front-right ready stance)
  - overhead: gimli_rts_sprite_overhead_cleave_v3_1797971108355.jpg (roaring two-handed overhead cleave)
  - rear:     gimli_rts_sprite_rear_spin_1797970976505.jpg (3/4 rear-left spinning lunge)

Exact mobile.js combat padding:
  padX = 0.65, pad = 0.30, layout = 6 cols x 8 rows (0..23 walk, 24..47 Axe Dance).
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

SRC_FRONT = ART_DIR / 'gimli_rts_sprite_1797970918949.jpg'
SRC_OVER = ART_DIR / 'gimli_rts_sprite_overhead_cleave_v3_1797971108355.jpg'
SRC_REAR = ART_DIR / 'gimli_rts_sprite_rear_spin_1797970976505.jpg'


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
    """Rotate (deg CCW) and optionally squash/stretch (sx, sy) around pivot, then translate."""
    W, H = layer.size
    rad = math.radians(-deg)
    ca, sa = math.cos(rad), math.sin(rad)
    # Forward: p' = piv + T + R * S * (p - piv)
    # Inverse: p = piv + S^-1 * R^-1 * (p' - piv - T)
    ox, oy = piv_x + tx, piv_y + ty
    isx = 1.0 / max(sx, 0.25)
    isy = 1.0 / max(sy, 0.25)
    a, b = ca * isx, sa * isx
    d, e = -sa * isy, ca * isy
    cc = piv_x - (a * ox + b * oy)
    ff = piv_y - (d * ox + e * oy)
    return layer.transform((W, H), Image.Transform.AFFINE, (a, b, cc, d, e, ff), resample=Image.Resampling.BICUBIC)


def wave_cloak(cloak_im: Image.Image, phi: float, src_W: int, px_s: int, amp_mul: float = 1.0) -> Image.Image:
    arr = np.asarray(cloak_im, dtype=np.float32)
    PH, PW = arr.shape[:2]
    a0 = arr[:, :, 3:4] / 255.0
    premul = np.concatenate([arr[:, :, :3] * a0, arr[:, :, 3:4]], axis=2)
    yy, xx = np.mgrid[0:PH, 0:PW].astype(np.float32)
    xn = (xx - px_s) / src_W * 100.0
    amp = (np.clip((35.0 - xn) / 30.0, 0.0, 1.0) ** 1.15) * amp_mul
    sx = xx - np.cos(phi - amp * 1.4) * 5.8 * amp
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


def ease_smooth(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)


def place_pose(src: Image.Image, PW: int, PH: int, target_h: float,
               anchor_x_pct: float, anchor_y_pct: float,
               dest_x: float, dest_y: float, flip: bool = False) -> Image.Image:
    im = src.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if flip else src
    ax_pct = (100.0 - anchor_x_pct) if flip else anchor_x_pct
    sc = target_h / im.height
    nw = max(1, int(round(im.width * sc)))
    nh = max(1, int(round(im.height * sc)))
    resized = im.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))
    px = int(round(dest_x - nw * ax_pct / 100.0))
    py = int(round(dest_y - nh * anchor_y_pct / 100.0))
    canvas.alpha_composite(resized, (px, py))
    return canvas


def main():
    raw_front = cutout_white_bg(Image.open(SRC_FRONT), min_pocket=120)
    raw_over = cutout_white_bg(Image.open(SRC_OVER), min_pocket=120)
    raw_rear = cutout_white_bg(Image.open(SRC_REAR), min_pocket=120)

    tw = 420
    th = int(round(raw_front.height * tw / raw_front.width))
    hero_im = raw_front.resize((tw, th), Image.Resampling.LANCZOS)
    out_png = GAME_DIR / '31.png'
    hero_im.save(out_png, optimize=True)
    print(f'Saved {out_png} ({hero_im.size}, {out_png.stat().st_size // 1024} KB)')

    # Shared padded high-res canvas matching mobile.js padX=0.65, pad=0.30
    W, H = hero_im.size
    pad_x, pad_y = 0.65, 0.30
    px_s, py_s = int(round(W * pad_x)), int(round(H * pad_y))
    PW, PH = W + 2 * px_s, H + 2 * py_s

    def to_pad(im: Image.Image) -> Image.Image:
        c = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))
        c.alpha_composite(im, (px_s, py_s))
        return c

    # Rigid layers for front walk cycle matching gimli_cut_grid.jpg
    cloak_poly = [(-0.5, 22.0), (31.5, 22.0), (31.0, 56.0), (24.0, 77.5), (-0.5, 79.0)]
    leg_b_poly = [(20.0, 72.0), (42.5, 71.0), (38.0, 99.5), (19.0, 99.5)]
    leg_f_poly = [(53.5, 68.5), (76.5, 68.5), (77.5, 98.0), (55.5, 98.0)]
    # Upper double-bladed axe head + outer shaft + gloved front hand (cleanly in white space right of torso!)
    axe_poly = [(61.5, 8.0), (100.0, 8.0), (100.0, 38.0), (77.0, 41.5), (61.5, 42.0)]

    cloak_m = poly_mask(W, H, cloak_poly, blur_r=2.4)
    leg_b_m = poly_mask(W, H, leg_b_poly, blur_r=1.3)
    leg_f_m = poly_mask(W, H, leg_f_poly, blur_r=1.3)
    axe_m = poly_mask(W, H, axe_poly, blur_r=1.0)

    cloak_layer = to_pad(cut_layer(hero_im, cloak_poly, blur_r=2.4))
    axe_layer = to_pad(cut_layer(hero_im, axe_poly, blur_r=1.0))

    # Subtle dark trousers tucked up behind the chainmail skirt so lifted boots never reveal a gap!
    def make_leg(poly, is_front):
        ll = cut_layer(hero_im, poly, blur_r=1.3)
        ext = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        dr = ImageDraw.Draw(ext)
        if is_front:
            dr.rectangle((W * 0.560, H * 0.625, W * 0.675, H * 0.720), fill=(52, 41, 32, 255))
        else:
            dr.rectangle((W * 0.275, H * 0.660, W * 0.395, H * 0.745), fill=(46, 36, 28, 255))
        ext.alpha_composite(ll)
        return to_pad(ext)

    leg_b_layer = make_leg(leg_b_poly, False)
    leg_f_layer = make_leg(leg_f_poly, True)

    body_im = hero_im
    for mm in (cloak_m, leg_b_m, leg_f_m, axe_m):
        body_im = sub_layer(body_im, mm)
    body_layer = to_pad(body_im)

    # Pre-aligned full-body pose layers for the 360-degree Axe Dance (matched Dwarf scale & boot baseline!)
    cx_dest = px_s + W * 0.50
    yb_dest = py_s + H * 0.980

    # Front: helmet top ~2%, boots ~98%, torso center ~51%
    pose_front_R = place_pose(raw_front, PW, PH, H * 1.00, 51.0, 98.0, cx_dest, yb_dest, flip=False)
    pose_front_L = place_pose(raw_front, PW, PH, H * 1.00, 51.0, 98.0, cx_dest, yb_dest, flip=True)
    # Overhead: raised arms & axe add ~9% headroom, torso center ~51%, left boot sole ~98%
    pose_over_R = place_pose(raw_over, PW, PH, H * 1.08, 52.0, 97.5, cx_dest, yb_dest, flip=False)
    # Rear: helmet top ~2%, boots ~98%, torso center ~50%
    pose_rear_L = place_pose(raw_rear, PW, PH, H * 1.01, 50.0, 98.0, cx_dest, yb_dest, flip=False)
    pose_rear_R = place_pose(raw_rear, PW, PH, H * 1.01, 50.0, 98.0, cx_dest, yb_dest, flip=True)

    # Target cell dimensions matching mobile.js padX=0.65, pad=0.30
    cw_core = 140
    ch_core = int(round(H * cw_core / W / 2) * 2)
    cw = int(round(cw_core * (1 + 2 * pad_x) / 2) * 2)
    ch = int(round(ch_core * (1 + 2 * pad_y) / 2) * 2)

    piv = lambda xp, yp: (px_s + W * xp / 100.0, py_s + H * yp / 100.0)
    waist_piv = (cx_dest, py_s + H * 0.54)
    foot_piv = (cx_dest, py_s + H * 0.94)

    # Subtle steel motion-blur ghost helper for fast spin-transition frames
    def ghost_spin(im_a: Image.Image, im_b: Image.Image, w_b: float) -> Image.Image:
        out = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))
        a = np.array(im_a, dtype=np.float32); a[:, :, 3] *= (1.0 - w_b * 0.72)
        b = np.array(im_b, dtype=np.float32); b[:, :, 3] *= (0.45 + 0.55 * w_b)
        out.alpha_composite(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA'))
        out.alpha_composite(Image.fromarray(np.clip(b, 0, 255).astype(np.uint8), 'RGBA'))
        return out

    sheet = Image.new('RGBA', (6 * cw, 8 * ch), (0, 0, 0, 0))
    qc_walk, qc_dance = [], []

    # 24-frame Elaborate 360-Degree Dwarven Axe Dance (frames 24..47):
    #   Act I   (0..6):  Coiled crouch -> Roaring Overhead Raise -> Violent Diagonal Smash Down (Contact #1 @ f=31!)
    #   Act II  (7..14): Full 360-deg Whirlwind Spin: Rear-Right Sweep -> Rear-Left Whip -> Front-Left Low Reverse Cleave!
    #   Act III (15..20): Leaping Spin-Vault back to Overhead -> Crushing Slam Finisher!
    #   Act IV  (21..23): Grounded Impact Brace & Heavy Recovery back to Ready Stance
    dance_spec = [
        # (pose, deg, tx, ty, sx, sy, cross_pose, cross_w) — pure razor-sharp frames, zero double-image ghosts!
        # Act I: Coiled crouch & overhead raise -> smashing cleave down
        (pose_front_R,  +4.0,  -8.0,   6.0, 1.03, 0.96, None, 0.0),  # 24: coil crouch
        (pose_front_R,  +8.0, -13.0,   9.0, 1.04, 0.95, None, 0.0),  # 25: deep coil
        (pose_over_R,   +8.0,  -8.0, -12.0, 0.98, 1.03, None, 0.0),  # 26: roaring hop raise
        (pose_over_R,   +4.0,  -2.0, -20.0, 0.98, 1.04, None, 0.0),  # 27: apex windup
        (pose_over_R,   -5.0,   9.0, -10.0, 1.01, 1.01, None, 0.0),  # 28: plunge begins
        (pose_over_R,  -15.0,  20.0,  -1.0, 1.04, 0.97, None, 0.0),  # 29: heavy downward arc
        (pose_over_R,  -23.0,  28.0,   5.0, 1.06, 0.94, None, 0.0),  # 30: brutal chop smash
        (pose_front_R, -13.0,  24.0,   6.0, 1.04, 0.95, None, 0.0),  # 31: CONTACT #1 follow-through
        # Act II: True 360° Dwarven whirlwind spin (cloak flying!)
        (pose_rear_R,   -8.0,  16.0,   4.0, 0.92, 0.98, None, 0.0),  # 32: pivot right -> back turns
        (pose_rear_R,   -3.0,  12.0,   2.0, 1.03, 0.97, None, 0.0),  # 33: wide rear-right sweep!
        (pose_rear_R,   +4.0,   5.0,   1.0, 1.05, 0.97, None, 0.0),  # 34: momentum across rear
        (pose_rear_L,   +7.0,  -6.0,   2.0, 0.94, 0.98, None, 0.0),  # 35: rear-center spin whip
        (pose_rear_L,   +3.0, -14.0,   4.0, 1.04, 0.96, None, 0.0),  # 36: full rear-left whirl!
        (pose_rear_L,   -4.0, -16.0,   4.0, 1.02, 0.98, None, 0.0),  # 37: whip back to front-left
        (pose_front_L,  +9.0,  -8.0,   5.0, 0.94, 0.97, None, 0.0),  # 38: reverse-face swing
        (pose_front_L, +15.0,  +4.0,   4.0, 1.05, 0.96, None, 0.0),  # 39: reverse cleave!
        # Act III: Vaulting 360-finisher leap & overhead slam!
        (pose_front_L,  +7.0,  -2.0, -12.0, 0.98, 1.03, None, 0.0),  # 40: coil spring leap
        (pose_over_R,   +8.0,   2.0, -24.0, 0.98, 1.04, None, 0.0),  # 41: soaring Dwarven leap!
        (pose_over_R,   +2.0,  10.0, -22.0, 1.00, 1.03, None, 0.0),  # 42: roaring peak!
        (pose_over_R,  -12.0,  22.0,  -6.0, 1.04, 0.98, None, 0.0),  # 43: descending meteor chop
        (pose_over_R,  -23.0,  29.0,   6.0, 1.07, 0.93, None, 0.0),  # 44: SLAM FINISHER!
        # Act IV: Grounded heavy impact recovery
        (pose_front_R, -10.0,  20.0,   6.0, 1.04, 0.95, None, 0.0),  # 45: deep landing absorb
        (pose_front_R,  -4.0,   9.0,   3.0, 1.01, 0.98, None, 0.0),  # 46: rising back to guard
        (pose_front_R,   0.0,   0.0,   0.0, 1.00, 1.00, None, 0.0),  # 47: clean ready stance
    ]

    for f in range(48):
        if f < 24:
            # HEAVY, PURPOSEFUL DWARVEN MARCH / RUN CYCLE (frames 0..23)
            phi = (f / 24.0) * math.tau
            sf = math.sin(phi)
            sb = -sf
            body_dy = -4.6 * math.cos(2.0 * phi) + 1.4
            body_dx = 2.0 * sf
            body_tilt = 2.2 * sf

            canvas = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))
            cl_w = wave_cloak(cloak_layer, phi, W, px_s, amp_mul=1.05)
            canvas.alpha_composite(rotate_around(cl_w, *piv(30.0, 26.0), body_tilt * 0.7, body_dx, body_dy))
            lb_ty = -max(0.0, math.cos(phi + math.pi - 0.10)) * 9.0 + body_dy * 0.3
            lf_ty = -max(0.0, math.cos(phi - 0.10)) * 9.5 + body_dy * 0.3
            canvas.alpha_composite(rotate_around(leg_b_layer, *piv(34.0, 72.0), -11.5 * sb, body_dx + 6.5 * sb, lb_ty))
            canvas.alpha_composite(rotate_around(leg_f_layer, *piv(62.0, 69.0), -11.5 * sf, body_dx + 7.5 * sf, lf_ty))
            canvas.alpha_composite(rotate_around(body_layer, *piv(50.0, 48.0), body_tilt, body_dx, body_dy))
            # Heft massive double-axe cleanly with sturdy Dwarven march rhythm!
            canvas.alpha_composite(rotate_around(axe_layer, *piv(64.0, 38.0), -4.2 * sf + body_tilt * 0.8, body_dx, body_dy))
        else:
            pose, deg, tx, ty, sx, sy, cross_pose, cross_w = dance_spec[f - 24]
            base_im = ghost_spin(cross_pose, pose, 1.0 - cross_w) if cross_pose is not None else pose
            canvas = rotate_around(base_im, waist_piv[0], waist_piv[1], deg, tx, ty, sx, sy)

        cell = canvas.resize((cw, ch), Image.Resampling.LANCZOS)
        r, c_idx = divmod(f, 6)
        sheet.paste(cell, (c_idx * cw, r * ch), cell)

        if f in (0, 6, 12, 18):
            qc_walk.append((f, cell))
        if f in (24, 27, 30, 33, 36, 39, 41, 44):
            qc_dance.append((f, cell))

    out_webp = GAME_DIR / 'motion_31.webp'
    sheet.save(out_webp, 'WEBP', quality=86, method=4)
    print(f'Saved {out_webp} ({sheet.size}, cell=({cw},{ch}), {out_webp.stat().st_size // 1024} KB)')

    # Build comprehensive QC sheet: 4 walk frames + 8 Axe Dance keyframes!
    qc = Image.new('RGB', (cw * 4, ch * 3), (96, 86, 32))
    dr = ImageDraw.Draw(qc)
    for i, (f, cell) in enumerate(qc_walk):
        ox, oy = i * cw, 0
        qc.paste(cell, (ox, oy), cell)
        dr.line((ox, oy + ch - 2, ox + cw, oy + ch - 2), fill=(240, 220, 120), width=1)
        dr.text((ox + 8, oy + 6), f'walk f{f}', fill=(255, 244, 180))
    for i, (f, cell) in enumerate(qc_dance):
        ox, oy = (i % 4) * cw, (1 + i // 4) * ch
        qc.paste(cell, (ox, oy), cell)
        dr.line((ox, oy + ch - 2, ox + cw, oy + ch - 2), fill=(240, 220, 120), width=1)
        dr.text((ox + 8, oy + 6), f'dance f{f}', fill=(255, 220, 120))
    qc_path = SCRATCH_DIR / 'qc_gimli_motion.jpg'
    qc.save(qc_path, quality=92)
    print(f'Saved {qc_path}')


if __name__ == '__main__':
    main()
