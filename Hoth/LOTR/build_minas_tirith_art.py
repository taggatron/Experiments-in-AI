"""Synthesize photorealistic, weathered medieval stone Minas Tirith architectural layers and
seamless tileable stone textures matching the EXACT cool-ivory weathered limestone palette,
soft fine-grained courtyard flagstones, arched machicolations, 3D crenellated merlons,
carved stone staircases, and sheer craggy rock prow of 0.png, 1.png (Gatehouse) & 2.png (Watchtower)!

Outputs into LOTR/game/:
- mt_stone_white.jpg  (256x256 seamless weathered ivory-grey Gondor ashlar masonry matching 1.png & 2.png)
- mt_stone_black.jpg  (256x256 seamless weathered black Pelennor basalt-slate ashlar masonry)
- mt_pave.jpg         (256x256 seamless subtle weathered Gondor courtyard flagstones matching 0.png & 1.png)
- mt_base.png         (1840x1560 photorealistic multi-level terraces, stone cliffs, staircases & mountain merge)
- mt_prow.png         (1840x1560 photorealistic fractured limestone rock prow & crenellated marble promenade)
"""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ART_DIR = Path('/Users/danieltagg/.gemini/antigravity/brain/01f6c092-367e-4cff-a7a0-195987b3413a')
GAME_DIR = Path('LOTR/game')

BW_WORLD, BH_WORLD = 2100.0, 1780.0
OX_WORLD, OY_WORLD = BW_WORLD / 2.0, BH_WORLD / 2.0 + 165.0
RY = 0.72
PROW_ANG = 0.56

BW, BH = 1840, 1560
SC = BW / BW_WORLD
OX, OY = OX_WORLD * SC, OY_WORLD * SC

MT_STAIRS = [
    {'id': 'gate',    'wallIdx': 0, 'aCenter': 0.56,  'halfSpan': 0.125, 'rStart': 788, 'rEnd': 706, 'fromElev': 0,   'toElev': 36,  'isGate': True},
    {'id': 's12_w',   'wallIdx': 1, 'aCenter': 2.38,  'halfSpan': 0.145, 'rStart': 576, 'rEnd': 508, 'fromElev': 36,  'toElev': 88,  'isGate': False},
    {'id': 's12_e',   'wallIdx': 1, 'aCenter': -0.08, 'halfSpan': 0.145, 'rStart': 576, 'rEnd': 508, 'fromElev': 36,  'toElev': 88,  'isGate': False},
    {'id': 's23_sw',  'wallIdx': 2, 'aCenter': 1.76,  'halfSpan': 0.175, 'rStart': 390, 'rEnd': 326, 'fromElev': 88,  'toElev': 140, 'isGate': False},
    {'id': 's23_ne',  'wallIdx': 2, 'aCenter': -0.52, 'halfSpan': 0.175, 'rStart': 390, 'rEnd': 326, 'fromElev': 88,  'toElev': 140, 'isGate': False},
    {'id': 's34_cit', 'wallIdx': 3, 'aCenter': 2.28,  'halfSpan': 0.235, 'rStart': 218, 'rEnd': 158, 'fromElev': 140, 'toElev': 196, 'isGate': False},
]

rng = np.random.default_rng(4242)


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0 + 1e-6), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def tileable_noise(size, freq):
    g = rng.normal(0.0, 1.0, size=(freq, freq)).astype(np.float32)
    wrapped = np.tile(g, (3, 3))
    big = np.asarray(Image.fromarray(wrapped).resize((size * 3, size * 3), Image.Resampling.BICUBIC), dtype=np.float32)
    return big[size:size * 2, size:size * 2]


def tileable_fbm(size, freqs=(4, 8, 16, 32, 64), weights=(0.34, 0.26, 0.20, 0.12, 0.08)):
    acc = np.zeros((size, size), dtype=np.float32)
    for f, w in zip(freqs, weights):
        acc += tileable_noise(size, f) * w
    return acc


def make_ashlar_texture(size=256, dark=False):
    """Photorealistic weathered Gondor ashlar masonry calibrated EXACTLY to 1.png & 2.png limestone!"""
    yy, xx = np.mgrid[:size, :size].astype(np.float32)
    rows, cols = 16, 8
    row_h, col_w = size / rows, size / cols

    row_i = np.floor(yy / row_h).astype(np.int32)
    row_y = np.mod(yy, row_h) / row_h
    x_stagger = np.mod(xx + (row_i % 2) * (col_w * 0.5), size)
    col_i = np.floor(x_stagger / col_w).astype(np.int32)
    col_x = np.mod(x_stagger, col_w) / col_w

    h1 = np.sin(row_i * 127.1 + col_i * 311.7) * 43758.5453
    stone_var = (h1 - np.floor(h1)) - 0.5
    h2 = np.sin(row_i * 269.5 + col_i * 183.3) * 21743.2917
    stone_warm = (h2 - np.floor(h2)) - 0.5

    n_macro = tileable_fbm(size, (4, 8, 16), (0.48, 0.34, 0.18))
    n_fine = tileable_fbm(size, (16, 32, 64), (0.42, 0.36, 0.22))
    n_streak = tileable_noise(size, 32) * 0.5 + tileable_noise(size, 64) * 0.5
    streak_v = np.asarray(
        Image.fromarray(n_streak).resize((size, size // 3), Image.Resampling.BILINEAR).resize((size, size), Image.Resampling.BICUBIC),
        dtype=np.float32
    )

    # Gentle weathered mortar joints matching 1.png & 2.png (crisp yet natural, never harsh black grid!)
    j_jit = n_fine * 0.045
    mort_h = smoothstep(0.0, 0.10, row_y + j_jit) * smoothstep(0.0, 0.10, 1.0 - row_y - j_jit)
    mort_v = smoothstep(0.0, 0.055, col_x + j_jit * 0.6) * smoothstep(0.0, 0.055, 1.0 - col_x - j_jit * 0.6)
    mortar = np.minimum(mort_h, mort_v)

    bevel_top = np.exp(-((row_y - 0.14) / 0.10) ** 2) * mortar * 0.09
    bevel_bot = np.exp(-((row_y - 0.88) / 0.10) ** 2) * mortar * 0.10

    if dark:
        # Weathered Black Pelennor Basalt-Slate (Outer Ring — rich carved dark basalt with pale weathered edges)
        base = np.array([76.0, 79.0, 84.0], dtype=np.float32)
        mort_col = np.array([34.0, 36.0, 40.0], dtype=np.float32)
        tone = 1.0 + stone_var * 0.20 + n_macro * 0.15 + n_fine * 0.13 - streak_v * 0.08 + bevel_top - bevel_bot
        rgb = base[None, None, :] * tone[:, :, None]
        rgb[:, :, 0] += stone_warm * 6.0
        rgb[:, :, 2] += (0.5 - stone_warm) * 7.0
    else:
        # EXACT cool-ivory weathered limestone tone of 1.png (Gatehouse) & 2.png (Watchtower)!
        base = np.array([204.0, 203.0, 195.0], dtype=np.float32)
        mort_col = np.array([124.0, 122.0, 114.0], dtype=np.float32)
        tone = 1.0 + stone_var * 0.14 + n_macro * 0.12 + n_fine * 0.10 - streak_v * 0.07 + bevel_top - bevel_bot
        rgb = base[None, None, :] * tone[:, :, None]
        rgb[:, :, 0] += stone_warm * 7.5
        rgb[:, :, 1] += stone_warm * 5.0
        rgb[:, :, 2] -= stone_warm * 5.0

    out = mort_col[None, None, :] * (1.0 - mortar[:, :, None]) + rgb * mortar[:, :, None]
    moss_m = smoothstep(0.60, 1.40, n_macro + n_fine * 0.55) * (0.12 if not dark else 0.08)
    moss_col = np.array([102.0, 108.0, 84.0], dtype=np.float32)
    out = out * (1.0 - moss_m[:, :, None]) + moss_col[None, None, :] * moss_m[:, :, None]
    return np.clip(out, 0, 255)


def make_flagstone_texture(size=256):
    """Fine, subtle weathered ivory-grey Gondor courtyard flagstone matching 0.png & 1.png parapet deck!
    (Zero loud dark rectangular grids — soft sunlit limestone grain & subtle stone joints!)"""
    yy, xx = np.mgrid[:size, :size].astype(np.float32)
    rows, cols = 18, 18  # Fine courtyard paving stones!
    rh, cw = size / rows, size / cols

    ri = np.floor(yy / rh).astype(np.int32)
    ry = np.mod(yy, rh) / rh
    xs = np.mod(xx + (ri % 2) * (cw * 0.5), size)
    ci = np.floor(xs / cw).astype(np.int32)
    cx = np.mod(xs, cw) / cw

    h1 = np.sin(ri * 149.3 + ci * 271.9) * 43758.5453
    s_var = (h1 - np.floor(h1)) - 0.5
    h2 = np.sin(ri * 313.7 + ci * 197.1) * 19843.112
    s_warm = (h2 - np.floor(h2)) - 0.5

    n_macro = tileable_fbm(size, (4, 8, 16), (0.50, 0.32, 0.18))
    n_fine = tileable_fbm(size, (16, 32, 64), (0.42, 0.36, 0.22))

    # Subtle weathered stone joints (soft 14% darkening, NOT harsh black grid!)
    jit = n_fine * 0.05
    mh = smoothstep(0.0, 0.08, ry + jit) * smoothstep(0.0, 0.08, 1.0 - ry - jit)
    mv = smoothstep(0.0, 0.08, cx + jit) * smoothstep(0.0, 0.08, 1.0 - cx - jit)
    mortar = np.minimum(mh, mv)

    base = np.array([208.0, 204.0, 193.0], dtype=np.float32)
    mort_col = np.array([156.0, 152.0, 140.0], dtype=np.float32)
    tone = 1.0 + s_var * 0.08 + n_macro * 0.10 + n_fine * 0.075
    rgb = base[None, None, :] * tone[:, :, None]
    rgb[:, :, 0] += s_warm * 6.0
    rgb[:, :, 1] += s_warm * 4.0
    rgb[:, :, 2] -= s_warm * 4.5

    out = mort_col[None, None, :] * (1.0 - mortar[:, :, None]) + rgb * mortar[:, :, None]
    # Gentle warm sandstone weathering blotches (matching 0.png & 1.png courtyard top!)
    dust = smoothstep(0.25, 1.20, n_macro) * 0.18
    out = out * (1.0 - dust[:, :, None]) + np.array([186.0, 178.0, 158.0], dtype=np.float32) * dust[:, :, None]
    return np.clip(out, 0, 255)


def make_craggy_cliff_texture(w=640, h=420):
    """Synthesize painterly, sweeping angular fractured alpine limestone cliff rock matching Mount Mindolluin
    & Picture 4 (Hall of Kings) — bold rock strata planes & carved weathered crags, ZERO gravel noise!"""
    def n2d(gw, gh):
        a = rng.normal(0.0, 1.0, size=(gh, gw)).astype(np.float32)
        return np.asarray(Image.fromarray(a).resize((w, h), Image.Resampling.BICUBIC), dtype=np.float32)

    yy, xx = np.mgrid[:h, :w].astype(np.float32)
    # Tall bold fractured mountain crag ribs & sweeping strata shelves (low-to-mid freq, zero pebble static!)
    warp_x = n2d(8, 5) * 28.0 + n2d(16, 10) * 10.0
    x_s = xx + warp_x
    ribs = np.sin(x_s * 0.055) * 0.55 + np.sin(x_s * 0.13 + yy * 0.015) * 0.30 + n2d(14, 7) * 0.45
    strata = np.sin(yy * 0.075 + n2d(10, 6) * 2.2) * 0.28 + n2d(18, 12) * 0.35
    height = ribs * 0.72 + strata * 0.28
    # Sharp angular ridge creases via abs()
    ridge_crevice = smoothstep(0.08, 0.36, np.abs(ribs))
    fine_grain = n2d(48, 36) * 0.55 + n2d(96, 72) * 0.45

    gx = np.gradient(height, axis=1)
    gy = np.gradient(height, axis=0)
    # Sun from upper-right matching 1.png & 2.png!
    lit = np.clip(0.56 + gx * 11.5 - gy * 5.0 + strata * 0.14, 0.14, 1.32)

    col_lit = np.array([204.0, 200.0, 190.0], dtype=np.float32)
    col_mid = np.array([134.0, 134.0, 130.0], dtype=np.float32)
    col_shd = np.array([62.0, 65.0, 68.0], dtype=np.float32)

    t_hi = np.clip((lit - 0.54) / 0.62, 0.0, 1.0)
    t_lo = np.clip(lit / 0.54, 0.0, 1.0)
    rock = col_shd * (1.0 - t_lo[:, :, None]) + col_mid * t_lo[:, :, None]
    rock = rock * (1.0 - t_hi[:, :, None]) + col_lit * t_hi[:, :, None]
    rock *= (0.74 + 0.26 * ridge_crevice[:, :, None])
    rock += fine_grain[:, :, None] * 7.5
    ochre = smoothstep(0.35, 1.15, n2d(10, 7) + fine_grain * 0.35) * 0.14
    rock = rock * (1.0 - ochre[:, :, None]) + np.array([164.0, 156.0, 138.0], dtype=np.float32) * ochre[:, :, None]
    return np.clip(rock, 0, 255)


def ang_diff(a, b):
    return (a - b + math.pi) % (2 * math.pi) - math.pi


def lp(r, a, elev=0.0):
    return (OX + math.cos(a) * r * SC, OY + math.sin(a) * r * RY * SC - elev * SC)


def paint_chunky_merlon(dr, x, y, w, h, d_depth, dark=False):
    """Chunky 3D volumetric shaded crenellated stone merlon matching 1.png & 2.png (NO cartoon lines!)."""
    hw = w * 0.5
    dr.polygon([(x - hw - 1, y + 1), (x + hw + 2, y + 1), (x + hw + 3, y + 4), (x - hw, y + 4)], fill=(38, 38, 34, 88))
    if dark:
        c_top = (164, 165, 162, 255)
        c_lit = (120, 123, 128, 255)
        c_shd = (66, 70, 76, 255)
        c_out = (44, 46, 50, 220)
    else:
        c_top = (238, 235, 224, 255)
        c_lit = (218, 214, 201, 255)
        c_shd = (146, 147, 141, 255)
        c_out = (102, 100, 92, 200)
    # Cool shaded left side face
    dr.polygon([(x - hw, y - h), (x - hw * 0.15, y - h + 1.5), (x - hw * 0.15, y), (x - hw, y - 1.5)], fill=c_shd)
    # Warm sunlit right/front face
    dr.polygon([(x - hw * 0.15, y - h + 1.5), (x + hw, y - h), (x + hw, y - 1), (x - hw * 0.15, y)], fill=c_lit)
    # Bright weathered stone coping top cap
    dr.polygon([
        (x - hw, y - h),
        (x - hw + d_depth * 0.35, y - h - d_depth),
        (x + hw + d_depth * 0.35, y - h - d_depth),
        (x + hw, y - h),
    ], fill=c_top, outline=c_out)
    dr.line([(x - hw, y - h), (x - hw, y - 1.5), (x - hw * 0.15, y), (x + hw, y - 1), (x + hw, y - h)], fill=c_out, width=1)


def composite_textured_poly(canvas_arr, poly_pts, tex_arr, shade_fn=None, grime_y=None, u_scale=1.0, v_scale=1.0):
    xs = [p[0] for p in poly_pts]
    ys = [p[1] for p in poly_pts]
    H, W = canvas_arr.shape[:2]
    x0 = max(0, int(math.floor(min(xs))) - 1)
    y0 = max(0, int(math.floor(min(ys))) - 1)
    x1 = min(W, int(math.ceil(max(xs))) + 2)
    y1 = min(H, int(math.ceil(max(ys))) + 2)
    if x1 <= x0 or y1 <= y0:
        return
    bw, bh = x1 - x0, y1 - y0
    mask_im = Image.new('L', (bw, bh), 0)
    ImageDraw.Draw(mask_im).polygon([(p[0] - x0, p[1] - y0) for p in poly_pts], fill=255)
    m = np.asarray(mask_im, dtype=np.float32) / 255.0
    if m.max() == 0:
        return

    th, tw = tex_arr.shape[:2]
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    tx = np.mod((xx * u_scale).astype(np.int32), tw)
    ty = np.mod((yy * v_scale).astype(np.int32), th)
    col = tex_arr[ty, tx].copy()

    if shade_fn is not None:
        col = np.clip(col * shade_fn(xx, yy), 0.0, 255.0)
    if grime_y is not None:
        top_y, bot_y = grime_y
        gf = smoothstep(top_y + (bot_y - top_y) * 0.45, bot_y, yy)
        col = col * (1.0 - gf[:, :, None] * 0.44) + np.array([66.0, 68.0, 58.0], dtype=np.float32) * (gf[:, :, None] * 0.44)

    dst = canvas_arr[y0:y1, x0:x1]
    a_src = m[:, :, None]
    a_dst = dst[:, :, 3:4] / 255.0
    out_a = a_src + a_dst * (1.0 - a_src)
    safe_a = np.maximum(out_a, 1e-5)
    canvas_arr[y0:y1, x0:x1, :3] = (col * a_src + dst[:, :, :3] * a_dst * (1.0 - a_src)) / safe_a
    canvas_arr[y0:y1, x0:x1, 3:4] = out_a * 255.0


def build_mt_base(white_tex, black_tex, pave_tex, mtn_src):
    """Build photorealistic 1840x1560 mt_base.png matching 0.png, 1.png & 2.png stone quality."""
    arr = np.zeros((BH, BW, 4), dtype=np.float32)

    def draw_tier(r_outer, r_inner, elev_top, elev_bot, is_black, wall_idx):
        nonlocal arr
        steps = 220
        # Extend rear arc slightly deeper behind mountain so Mount Mindolluin rock overlays it cleanly with ZERO straight V-edge!
        a_start, a_end = -1.04, math.pi + 0.90
        wall_tex = black_tex if is_black else white_tex

        # 1. Soft ambient drop shadow cast below outer wall (matching 1.png & 2.png upper-right sun!)
        sh_im = Image.new('RGBA', (BW, BH), (0, 0, 0, 0))
        sd = ImageDraw.Draw(sh_im)
        outer_pts = [lp(r_outer + 28, a_start + (a_end - a_start) * (i / steps), elev_bot) for i in range(steps + 1)]
        inner_pts = [lp(max(20, r_inner), a_start + (a_end - a_start) * (i / steps), elev_bot) for i in range(steps, -1, -1)]
        sd.polygon([(p[0] - 14 * SC, p[1] + 12 * SC) for p in outer_pts] + inner_pts, fill=(22, 24, 18, 102))
        sh_im = sh_im.filter(ImageFilter.GaussianBlur(radius=9))
        sh_arr = np.asarray(sh_im, dtype=np.float32)
        sa, da = sh_arr[:, :, 3:4] / 255.0, arr[:, :, 3:4] / 255.0
        oa = sa + da * (1.0 - sa)
        arr[:, :, :3] = (sh_arr[:, :, :3] * sa + arr[:, :, :3] * da * (1.0 - sa)) / np.maximum(oa, 1e-5)
        arr[:, :, 3:4] = oa * 255.0

        # 2. Curved Cylindrical Ashlar Masonry Retaining Wall Face!
        wall_mask_im = Image.new('L', (BW, BH), 0)
        wd = ImageDraw.Draw(wall_mask_im)
        for i in range(steps):
            a0 = a_start + (a_end - a_start) * (i / steps)
            a1 = a_start + (a_end - a_start) * ((i + 1) / steps)
            a_mid = (a0 + a1) * 0.5
            if wall_idx == 0 and abs(ang_diff(a_mid, 0.56)) < 0.12:
                continue
            t0, t1 = lp(r_outer, a0, elev_top), lp(r_outer, a1, elev_top)
            b0, b1 = lp(r_outer, a0, elev_bot), lp(r_outer, a1, elev_bot)
            wd.polygon([t0, t1, b1, b0], fill=255)
        wm = np.asarray(wall_mask_im, dtype=np.float32) / 255.0
        ys_w, xs_w = np.where(wm > 0.01)
        if len(ys_w):
            e_mid = (elev_top + elev_bot) * 0.5 * SC
            dx_w = (xs_w - OX) / (r_outer * SC)
            dy_w = (ys_w + e_mid - OY) / (r_outer * RY * SC)
            ang_w = np.arctan2(dy_w, dx_w)
            y_top_w = OY + np.sin(ang_w) * r_outer * RY * SC - elev_top * SC
            y_bot_w = OY + np.sin(ang_w) * r_outer * RY * SC - elev_bot * SC
            v_frac = np.clip((ys_w - y_top_w) / np.maximum(1.0, y_bot_w - y_top_w), 0.0, 1.0)

            th, tw = wall_tex.shape[:2]
            arc_u = (ang_w + math.pi) * r_outer * SC * 1.15
            arc_v = v_frac * (elev_top - elev_bot) * SC * 2.15
            wcol = wall_tex[np.mod(arc_v.astype(np.int32), th), np.mod(arc_u.astype(np.int32), tw)].copy()

            # Directional 3D limestone illumination matching 1.png & 2.png (sunlit right/front, cool stone-grey left!)
            sun = 0.5 + 0.5 * np.cos(ang_w - 0.35)
            wcol[:, 0] *= 0.72 + 0.42 * sun
            wcol[:, 1] *= 0.73 + 0.40 * sun
            wcol[:, 2] *= 0.77 + 0.33 * sun

            # Overhanging cornice shadow & carved arched machicolation corbel row (matching 1.png & 2.png!)
            lip_shd = 1.0 - 0.34 * np.exp(-((v_frac - 0.08) / 0.085) ** 2)
            wcol *= lip_shd[:, None]
            corbel_phase = np.mod(arc_u * 0.135, 1.0)
            in_corbel = (v_frac >= 0.05) & (v_frac <= 0.28)
            arch_d = np.hypot((corbel_phase - 0.5) * 2.0, (v_frac - 0.17) / 0.11)
            corbel_shd = np.where(in_corbel, (1.0 - smoothstep(0.50, 0.92, arch_d)) * 0.55, 0.0)
            wcol *= (1.0 - corbel_shd[:, None])

            # Projecting carved stone pilasters (like 0.png!)
            pil_phase = np.mod(arc_u * 0.022, 1.0)
            pil_face = (pil_phase < 0.13) & (v_frac > 0.12)
            pil_shd = (pil_phase >= 0.13) & (pil_phase < 0.19) & (v_frac > 0.12)
            wcol = np.where(pil_face[:, None], wcol * 1.11, np.where(pil_shd[:, None], wcol * 0.76, wcol))

            # Dark weathered damp moss/grime patina near wall foot (matching bottom of 1.png & 2.png!)
            grime = smoothstep(0.55, 1.0, v_frac) * (0.48 if not is_black else 0.36)
            grime_col = np.array([68.0, 70.0, 60.0], dtype=np.float32) if not is_black else np.array([26.0, 28.0, 32.0], dtype=np.float32)
            wcol = wcol * (1.0 - grime[:, None]) + grime_col[None, :] * grime[:, None]

            a_w = wm[ys_w, xs_w, None]
            dst_px = arr[ys_w, xs_w]
            a_d = dst_px[:, 3:4] / 255.0
            oa = a_w + a_d * (1.0 - a_w)
            arr[ys_w, xs_w, :3] = (np.clip(wcol, 0, 255) * a_w + dst_px[:, :3] * a_d * (1.0 - a_w)) / np.maximum(oa, 1e-5)
            arr[ys_w, xs_w, 3:4] = oa * 255.0

        # 3. Subtle Fine-Grained Weathered Gondor Flagstone Terrace Pavement (matching 0.png & 1.png!)
        deck_mask_im = Image.new('L', (BW, BH), 0)
        dd = ImageDraw.Draw(deck_mask_im)
        deck_out = [lp(r_outer - 2, a_start + (a_end - a_start) * (i / steps), elev_top) for i in range(steps + 1)]
        deck_in = [lp(max(0, r_inner), a_start + (a_end - a_start) * (i / steps), elev_top) for i in range(steps, -1, -1)]
        dd.polygon(deck_out + deck_in, fill=255)
        dm = np.asarray(deck_mask_im, dtype=np.float32) / 255.0
        ys_d, xs_d = np.where(dm > 0.01)
        if len(ys_d):
            dx_d = (xs_d - OX) / SC
            dy_d = (ys_d + elev_top * SC - OY) / (RY * SC)
            r_d = np.hypot(dx_d, dy_d)
            a_d_ang = np.arctan2(dy_d, dx_d)

            ph, pw = pave_tex.shape[:2]
            pcol = pave_tex[np.mod((ys_d * 1.15).astype(np.int32), ph), np.mod((xs_d * 1.15).astype(np.int32), pw)].copy()

            # Delicate, soft concentric Gondor limestone courtyard rings (subtle ~12% joint, zero loud grid!)
            ring_course = np.mod(r_d / 34.0, 1.0)
            ring_idx = np.floor(r_d / 34.0).astype(np.int32)
            rad_div = np.maximum(8.0, np.round((r_d * 2 * math.pi) / 48.0))
            rad_course = np.mod((a_d_ang + math.pi) / (2 * math.pi) * rad_div + (ring_idx % 2) * 0.5, 1.0)
            slab_mortar = np.minimum(
                smoothstep(0.0, 0.06, ring_course) * smoothstep(0.0, 0.06, 1.0 - ring_course),
                smoothstep(0.0, 0.05, rad_course) * smoothstep(0.0, 0.05, 1.0 - rad_course)
            )
            sh = np.sin(ring_idx * 91.7 + np.floor((a_d_ang + math.pi) * 10.0) * 173.1) * 43758.5453
            s_shift = ((sh - np.floor(sh)) - 0.5) * 0.055
            pcol *= (1.0 + s_shift[:, None])
            pcol = pcol * (0.89 + 0.11 * slab_mortar[:, None])

            # Warm sunlit right / cool shaded left illumination matching 0.png, 1.png & 2.png!
            sun_d = np.clip((dx_d / 780.0) * 0.5 + 0.5, 0.0, 1.0)
            pcol[:, 0] *= 0.86 + 0.24 * sun_d
            pcol[:, 1] *= 0.87 + 0.21 * sun_d
            pcol[:, 2] *= 0.90 + 0.15 * sun_d

            # Deep soft contact AO shadow + subtle moss along inner cliff wall foot (matching 0.png!)
            if r_inner > 0:
                ao_in = 1.0 - smoothstep(r_inner, r_inner + 48.0, r_d)
                pcol = pcol * (1.0 - ao_in[:, None] * 0.42) + np.array([82.0, 86.0, 72.0], dtype=np.float32) * (ao_in[:, None] * 0.20)

            # Subtle brighter weathered stone walkway band along outer coping
            rim_hi = smoothstep(r_outer - 18.0, r_outer - 3.0, r_d)
            pcol *= (1.0 + rim_hi[:, None] * 0.07)

            a_p = dm[ys_d, xs_d, None]
            dst_px = arr[ys_d, xs_d]
            a_o = dst_px[:, 3:4] / 255.0
            oa = a_p + a_o * (1.0 - a_p)
            arr[ys_d, xs_d, :3] = (np.clip(pcol, 0, 255) * a_p + dst_px[:, :3] * a_o * (1.0 - a_p)) / np.maximum(oa, 1e-5)
            arr[ys_d, xs_d, 3:4] = oa * 255.0

        # 4. Sculpted Stone Coping Ledge (+ Chunky 3D Merlons on Level 4 Summit)
        im_tmp = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
        dr = ImageDraw.Draw(im_tmp)
        for i in range(steps):
            a0 = a_start + (a_end - a_start) * (i / steps)
            a1 = a_start + (a_end - a_start) * ((i + 1) / steps)
            a_mid = (a0 + a1) * 0.5
            if wall_idx == 0 and abs(ang_diff(a_mid, 0.56)) < 0.12:
                continue
            if any(st['wallIdx'] == wall_idx and abs(ang_diff(a_mid, st['aCenter'])) < st['halfSpan'] * 0.92 for st in MT_STAIRS):
                continue
            p0, p1 = lp(r_outer, a0, elev_top), lp(r_outer, a1, elev_top)
            dr.line([p0, p1], fill=(116, 114, 106, 255) if not is_black else (50, 52, 56, 255), width=max(3, int(6 * SC)))
            dr.line([(p0[0], p0[1] - 1.5), (p1[0], p1[1] - 1.5)], fill=(232, 229, 218, 255) if not is_black else (142, 144, 142, 255), width=max(2, int(3.2 * SC)))
            if wall_idx == 3 and i % 4 == 0 and a_mid > -0.92 and a_mid < math.pi + 0.78:
                paint_chunky_merlon(dr, p0[0], p0[1], 11 * SC, 11 * SC, 4 * SC, dark=False)
        arr = np.asarray(im_tmp, dtype=np.float32)

    draw_tier(756, 536, 36,  0,   True,  0)
    draw_tier(548, 354, 88,  36,  False, 1)
    draw_tier(362, 184, 140, 88,  False, 2)
    draw_tier(192, 0,   196, 140, False, 3)

    # 5. Court of the Fountain & White Tree of Gondor on Level 4 Summit (soft painterly emerald lawn matching 0.png!)
    im_base = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    dr = ImageDraw.Draw(im_base)
    cfx, cfy = lp(42, 0.56, 196)
    rx_c, ry_c = 74 * SC, 50 * SC
    dr.ellipse((cfx - rx_c - 4, cfy - ry_c - 4, cfx + rx_c + 4, cfy + ry_c + 4), fill=(118, 116, 106, 255))
    dr.ellipse((cfx - rx_c, cfy - ry_c, cfx + rx_c, cfy + ry_c), fill=(88, 112, 52, 255), outline=(228, 224, 210, 255), width=3)
    dr.line([(cfx - rx_c + 3, cfy), (cfx + rx_c - 3, cfy)], fill=(224, 220, 206, 255), width=int(8 * SC))
    dr.line([(cfx, cfy - ry_c + 3), (cfx, cfy + ry_c - 3)], fill=(224, 220, 206, 255), width=int(8 * SC))
    dr.ellipse((cfx - 16 * SC, cfy - 11 * SC, cfx + 16 * SC, cfy + 11 * SC), fill=(76, 132, 144, 255), outline=(234, 230, 218, 255), width=3)
    arr = np.asarray(im_base, dtype=np.float32)

    # 6. PHOTOREALISTIC CARVED GRAND MARBLE STAIRCASES (real weathered stone steps + 3D ashlar balustrades!)
    for st in MT_STAIRS:
        if st['isGate']:
            continue
        num_steps = 15
        span = st['halfSpan'] * 0.90
        sh_s = Image.new('RGBA', (BW, BH), (0, 0, 0, 0))
        sp0 = lp(st['rStart'] + 8, st['aCenter'] - span - 0.02, st['fromElev'])
        sp1 = lp(st['rStart'] + 8, st['aCenter'] + span + 0.02, st['fromElev'])
        sp2 = lp(st['rEnd'] - 4, st['aCenter'] + span + 0.02, st['toElev'])
        sp3 = lp(st['rEnd'] - 4, st['aCenter'] - span - 0.02, st['toElev'])
        ImageDraw.Draw(sh_s).polygon([(p[0] - 8, p[1] + 7) for p in (sp0, sp1, sp2, sp3)], fill=(26, 26, 22, 92))
        sh_s = sh_s.filter(ImageFilter.GaussianBlur(radius=4))
        s_arr = np.asarray(sh_s, dtype=np.float32)
        sa, da = s_arr[:, :, 3:4] / 255.0, arr[:, :, 3:4] / 255.0
        oa = sa + da * (1.0 - sa)
        arr[:, :, :3] = (s_arr[:, :, :3] * sa + arr[:, :, :3] * da * (1.0 - sa)) / np.maximum(oa, 1e-5)
        arr[:, :, 3:4] = oa * 255.0

        for i in range(num_steps):
            f0, f1 = i / num_steps, (i + 1) / num_steps
            r0 = st['rStart'] + (st['rEnd'] - st['rStart']) * f0
            r1 = st['rStart'] + (st['rEnd'] - st['rStart']) * f1
            e0 = st['fromElev'] + (st['toElev'] - st['fromElev']) * f0
            e1 = st['fromElev'] + (st['toElev'] - st['fromElev']) * f1
            p_b0 = lp(r0, st['aCenter'] - span, e0)
            p_b1 = lp(r0, st['aCenter'] + span, e0)
            p_t1 = lp(r0, st['aCenter'] + span, e1)
            p_t0 = lp(r0, st['aCenter'] - span, e1)
            composite_textured_poly(
                arr, [p_b0, p_b1, p_t1, p_t0], white_tex,
                shade_fn=lambda xx, yy: np.array([0.76, 0.76, 0.75], dtype=np.float32)
            )
            p_u1 = lp(r1, st['aCenter'] + span, e1)
            p_u0 = lp(r1, st['aCenter'] - span, e1)
            step_tint = 1.03 + (0.03 if i % 2 == 0 else -0.02)
            composite_textured_poly(
                arr, [p_t0, p_t1, p_u1, p_u0], pave_tex,
                shade_fn=lambda xx, yy, stt=step_tint: np.array([stt, stt, stt * 0.98], dtype=np.float32)
            )
            im_s = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
            dr_s = ImageDraw.Draw(im_s)
            dr_s.line([p_t0, p_t1], fill=(242, 238, 226, 200), width=1)
            dr_s.line([p_b0, p_b1], fill=(104, 102, 94, 165), width=1)
            arr = np.asarray(im_s, dtype=np.float32)

        for sgn in (-1, 1):
            a_side = st['aCenter'] + sgn * span
            a_out = st['aCenter'] + sgn * (span + 0.024)
            wb0 = lp(st['rStart'] + 5, a_out, st['fromElev'])
            wb1 = lp(st['rEnd'] - 3, a_out, st['toElev'])
            wt1 = lp(st['rEnd'] - 3, a_out, st['toElev'] + 14)
            wt0 = lp(st['rStart'] + 5, a_out, st['fromElev'] + 14)
            composite_textured_poly(
                arr, [wb0, wb1, wt1, wt0], white_tex,
                shade_fn=lambda xx, yy, s=sgn: np.array([0.82, 0.82, 0.80] if s < 0 else [1.02, 1.00, 0.96], dtype=np.float32)
            )
            ct0 = lp(st['rStart'] + 5, a_side, st['fromElev'] + 14)
            ct1 = lp(st['rEnd'] - 3, a_side, st['toElev'] + 14)
            composite_textured_poly(
                arr, [wt0, wt1, ct1, ct0], pave_tex,
                shade_fn=lambda xx, yy: np.array([1.08, 1.07, 1.04], dtype=np.float32)
            )
            for r_pier, el_pier in [(st['rStart'] + 5, st['fromElev']), (st['rEnd'] - 3, st['toElev'])]:
                px, py = lp(r_pier, a_out, el_pier)
                pw_p, ph_p = 15 * SC, 22 * SC
                composite_textured_poly(
                    arr, [(px - pw_p / 2, py - ph_p), (px + pw_p / 2, py - ph_p), (px + pw_p / 2, py + 2), (px - pw_p / 2, py + 2)],
                    white_tex, shade_fn=lambda xx, yy: np.array([0.96, 0.95, 0.92], dtype=np.float32)
                )
                im_p = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
                paint_chunky_merlon(ImageDraw.Draw(im_p), px, py - ph_p + 4, 15 * SC, 6 * SC, 5 * SC, dark=False)
                arr = np.asarray(im_p, dtype=np.float32)

    # 7. SEAMLESS MOUNT MINDOLLUIN REAR ROCK MERGE (composite alpine crags OVER rear V-seam so Minas Tirith grows out of the mountain!)
    msw, msh = mtn_src.size
    rock_crop = np.asarray(
        mtn_src.crop((int(msw * 0.16), int(msh * 0.00), int(msw * 0.50), int(msh * 0.25))).resize((int(1480 * SC), int(640 * SC)), Image.Resampling.LANCZOS),
        dtype=np.float32
    )
    rh_c, rw_c = rock_crop.shape[:2]
    ry0 = max(0, int(OY - 690 * SC))
    rx0 = max(0, int(OX - rw_c // 2))
    ry1 = min(BH, ry0 + rh_c)
    rx1 = min(BW, rx0 + rw_c)
    yy_r, xx_r = np.mgrid[ry0:ry1, rx0:rx1].astype(np.float32)
    # Polar wedge cleanly covering the rear mountain-back sector (angDiff(a, -1.60) in [-0.74, +0.68], r > 180)
    dx_m = (xx_r - OX) / SC
    dy_m = (yy_r + 120 * SC - OY) / (RY * SC)
    r_m = np.hypot(dx_m, dy_m)
    a_m = np.arctan2(dy_m, dx_m)
    ad_m = ((a_m - (-1.60) + math.pi) % (2 * math.pi)) - math.pi
    # Soft organic crag jitter along the mountain-to-terrace boundary
    n_edge = np.sin(xx_r * 0.045) * 28.0 + np.cos(xx_r * 0.11 + yy_r * 0.07) * 16.0
    in_wedge = smoothstep(-0.84, -0.62, ad_m) * (1.0 - smoothstep(0.56, 0.78, ad_m))
    in_rad = smoothstep(185.0, 265.0, r_m + n_edge) * (1.0 - smoothstep(700.0, 880.0, r_m + n_edge))
    m_alpha = np.clip(in_wedge * in_rad, 0.0, 1.0)
    m_patch = rock_crop[:ry1 - ry0, :rx1 - rx0]
    dst_m = arr[ry0:ry1, rx0:rx1]
    a_sm = m_alpha[:, :, None]
    a_dm = dst_m[:, :, 3:4] / 255.0
    oa_m = a_sm + a_dm * (1.0 - a_sm)
    arr[ry0:ry1, rx0:rx1, :3] = (m_patch * a_sm + dst_m[:, :, :3] * a_dm * (1.0 - a_sm)) / np.maximum(oa_m, 1e-5)
    arr[ry0:ry1, rx0:rx1, 3:4] = oa_m * 255.0

    out_im = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    out_im.save(GAME_DIR / 'mt_base.png', optimize=True)
    print(f'Saved LOTR/game/mt_base.png ({out_im.width}x{out_im.height}, {(GAME_DIR / "mt_base.png").stat().st_size // 1024} KB)')
    return out_im


def build_mt_prow(white_tex, pave_tex, mtn_src):
    """Build photorealistic mt_prow.png: pure photographic jagged Mount Mindolluin cliff rock
    (cropped strictly from grass-free alpine peaks!) + dressed white Gondorian ashlar upper
    retaining wall & arched machicolations + gleaming weathered ivory promenade deck!"""
    arr = np.zeros((BH, BW, 4), dtype=np.float32)

    ax, ay = math.cos(PROW_ANG), math.sin(PROW_ANG) * RY
    alen = math.hypot(ax, ay)
    ux, uy = ax / alen, ay / alen
    px, py = -uy, ux

    def prow_pt(along, across, elev):
        return (OX + (ux * along + px * across) * SC, OY + (uy * along + py * across - elev) * SC)

    def prow_hw(along):
        f = max(0.0, min(1.0, (along - 125.0) / 440.0))
        return 54.0 * (1.0 - f * 0.78)

    prow_base, prow_tip = 120.0, 565.0
    tL0, tR0 = prow_pt(prow_base, -54, 196), prow_pt(prow_base, 54, 196)
    tL1, tR1 = prow_pt(prow_tip, -12, 200), prow_pt(prow_tip, 12, 200)
    tTip = prow_pt(prow_tip + 20, 0, 203)
    bL0, bR0 = prow_pt(prow_base, -68, 36), prow_pt(prow_base, 68, 36)
    bTip = prow_pt(prow_tip + 18, 0, 36)

    # 1. Grounded ambient drop shadow cast by the sheer rock prow onto the lower wards!
    sh = Image.new('RGBA', (BW, BH), (0, 0, 0, 0))
    ImageDraw.Draw(sh).polygon([
        (bL0[0] - 24 * SC, bL0[1] + 20 * SC),
        (bTip[0] - 28 * SC, bTip[1] + 24 * SC),
        (bTip[0] + 16 * SC, bTip[1] + 14 * SC),
        (bR0[0] + 18 * SC, bR0[1] + 16 * SC),
    ], fill=(18, 20, 16, 125))
    arr = np.asarray(sh.filter(ImageFilter.GaussianBlur(radius=14)), dtype=np.float32)

    # 2. PURE PHOTOGRAPHIC JAGGED MOUNT MINDOLLUIN CLIFF ROCK (strictly grass-free alpine peak crop!)
    msw, msh = mtn_src.size
    # Pure crisp grey-white jagged sunlit/shadowed granite cliffs from Mount Mindolluin (zero grass/meadow!)
    peak_a = mtn_src.crop((int(msw * 0.20), int(msh * 0.00), int(msw * 0.33), int(msh * 0.19)))
    peak_b = mtn_src.crop((int(msw * 0.23), int(msh * 0.01), int(msw * 0.35), int(msh * 0.17))).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    # Seamlessly join two real photographic rock peaks side-by-side to span the full prow cliff!
    pa_arr = np.asarray(peak_a.resize((360, 420), Image.Resampling.LANCZOS), dtype=np.float32)
    pb_arr = np.asarray(peak_b.resize((360, 420), Image.Resampling.LANCZOS), dtype=np.float32)
    cliff_tex = np.zeros((420, 640, 3), dtype=np.float32)
    cliff_tex[:, :360] = pa_arr
    # Cross-fade 80px overlap so there is ZERO seam between the two photographic rock faces!
    blend = smoothstep(0.0, 1.0, np.linspace(0.0, 1.0, 80, dtype=np.float32))[None, :, None]
    cliff_tex[:, 280:360] = pa_arr[:, 280:360] * (1.0 - blend) + pb_arr[:, :80] * blend
    cliff_tex[:, 360:640] = pb_arr[:, 80:]
    # Remove any slight greenish/olive cast so 100% pure cool-ivory mountain granite matching 1.png & 2.png!
    lum_c = 0.299 * cliff_tex[:, :, 0] + 0.587 * cliff_tex[:, :, 1] + 0.114 * cliff_tex[:, :, 2]
    cliff_tex[:, :, 0] = cliff_tex[:, :, 0] * 0.45 + lum_c * 0.56
    cliff_tex[:, :, 1] = cliff_tex[:, :, 1] * 0.45 + lum_c * 0.55
    cliff_tex[:, :, 2] = cliff_tex[:, :, 2] * 0.45 + lum_c * 0.53
    cliff_top = [tR0, tR1, tTip]
    cliff_bot_pts = []
    for i in range(18, -1, -1):
        f = i / 18.0
        al = prow_base + (prow_tip + 16 - prow_base) * f
        hw = prow_hw(al) + 12.0 + math.sin(i * 2.1) * 5.5
        el_b = 34.0 + math.sin(i * 3.4) * 4.0
        cliff_bot_pts.append(prow_pt(al, hw if i < 18 else 0.0, el_b))
    cliff_poly = cliff_top + cliff_bot_pts

    xs = [p[0] for p in cliff_poly]
    ys = [p[1] for p in cliff_poly]
    x0, y0 = max(0, int(min(xs)) - 2), max(0, int(min(ys)) - 2)
    x1, y1 = min(BW, int(max(xs)) + 3), min(BH, int(max(ys)) + 3)
    bw_c, bh_c = x1 - x0, y1 - y0
    cm_im = Image.new('L', (bw_c, bh_c), 0)
    ImageDraw.Draw(cm_im).polygon([(p[0] - x0, p[1] - y0) for p in cliff_poly], fill=255)
    cm = np.asarray(cm_im, dtype=np.float32) / 255.0

    yy_c, xx_c = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    ch_p, cw_p = cliff_tex.shape[:2]
    tx = np.clip(((xx_c - x0) / max(1.0, bw_c) * (cw_p - 1)).astype(np.int32), 0, cw_p - 1)
    ty = np.clip(((yy_c - y0) / max(1.0, bh_c) * (ch_p - 1)).astype(np.int32), 0, ch_p - 1)
    rock_col = cliff_tex[ty, tx].copy()

    u_along = ((xx_c - tR0[0]) * (tTip[0] - tR0[0]) + (yy_c - tR0[1]) * (tTip[1] - tR0[1])) / max(1.0, (tTip[0] - tR0[0]) ** 2 + (tTip[1] - tR0[1]) ** 2)
    u_along = np.clip(u_along, 0.0, 1.0)
    y_top_c = tR0[1] + (tTip[1] - tR0[1]) * u_along
    y_bot_c = bR0[1] + (bTip[1] - bR0[1]) * u_along
    vf_c = np.clip((yy_c - y_top_c) / np.maximum(1.0, y_bot_c - y_top_c), 0.0, 1.0)

    # Upper dressed white Gondorian ashlar retaining wall organically keyed into natural mountain rock below!
    th_w, tw_w = white_tex.shape[:2]
    masonry_top = white_tex[np.mod((yy_c * 1.25).astype(np.int32), th_w), np.mod((xx_c * 1.15).astype(np.int32), tw_w)].copy()
    masonry_top *= np.array([0.92, 0.91, 0.88], dtype=np.float32)
    # Add projecting vertical carved stone buttress ribs along the upper dressed stone facade of the Prow!
    pil_p = np.mod((xx_c - x0) * 0.048, 1.0)
    masonry_top = np.where((pil_p < 0.16)[:, :, None], masonry_top * 1.12, np.where((pil_p < 0.24)[:, :, None], masonry_top * 0.78, masonry_top))
    is_top_apron = 1.0 - smoothstep(0.18, 0.34, vf_c + np.sin(xx_c * 0.055) * 0.04)
    rock_col = rock_col * (0.98 - 0.28 * vf_c[:, :, None])
    rock_col *= (0.82 + 0.30 * smoothstep(0.15, 0.95, u_along))[:, :, None]
    rock_col = rock_col * (1.0 - is_top_apron[:, :, None]) + masonry_top * is_top_apron[:, :, None]
    # Shadow line beneath overhanging promenade cornice & damp darkening at base
    rock_col *= (1.0 - 0.36 * np.exp(-((vf_c - 0.06) / 0.045) ** 2))[:, :, None]
    rock_col *= (1.0 - 0.30 * smoothstep(0.76, 1.0, vf_c))[:, :, None]

    a_c = cm[:, :, None]
    dst_c = arr[y0:y1, x0:x1]
    a_dc = dst_c[:, :, 3:4] / 255.0
    oa_c = a_c + a_dc * (1.0 - a_c)
    arr[y0:y1, x0:x1, :3] = (np.clip(rock_col, 0, 255) * a_c + dst_c[:, :, :3] * a_dc * (1.0 - a_c)) / np.maximum(oa_c, 1e-5)
    arr[y0:y1, x0:x1, 3:4] = oa_c * 255.0

    # 3. Carved White-Stone Arched Machicolation Corbel Frieze under the Promenade Overhang (matching 1.png & 2.png!)
    im_p = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    dr = ImageDraw.Draw(im_p)
    for i in range(28):
        f = i / 28.0
        al = prow_base + (prow_tip + 10 - prow_base) * f
        hw = prow_hw(al)
        cp = prow_pt(al, hw, 196 + f * 5)
        dr.ellipse((cp[0] - 4.4 * SC, cp[1] + 3.5 * SC, cp[0] + 4.4 * SC, cp[1] + 15 * SC), fill=(54, 54, 50, 200))
        dr.rectangle((cp[0] - 6.0 * SC, cp[1] + 1 * SC, cp[0] - 2.2 * SC, cp[1] + 14.5 * SC), fill=(214, 210, 198, 240))
    dr.line([tR0, tR1, tTip], fill=(108, 106, 98, 255), width=int(8 * SC))
    dr.line([(tR0[0], tR0[1] - 2), (tR1[0], tR1[1] - 2), (tTip[0], tTip[1] - 2)], fill=(238, 234, 222, 255), width=int(4.5 * SC))
    arr = np.asarray(im_p, dtype=np.float32)

    # 4. Gleaming Weathered Ivory Gondor Flagstone Promenade Deck (brighter & distinctly framed from terraces below!)
    deck_poly = [tL0, tL1, tTip, tR1, tR0]
    composite_textured_poly(
        arr, deck_poly, pave_tex,
        shade_fn=lambda xx, yy: np.array([1.10, 1.09, 1.06], dtype=np.float32),
        u_scale=1.15, v_scale=1.15
    )

    # 5. Thick Solid Sculpted Stone Side Parapet Walls + Chunky 3D Crenellated Merlons along BOTH edges!
    # Rear parapet solid stone wall lip
    tL0_in, tL1_in = prow_pt(prow_base, -44, 196), prow_pt(prow_tip, -6, 200)
    tR0_in, tR1_in = prow_pt(prow_base, 44, 196), prow_pt(prow_tip, 6, 200)
    composite_textured_poly(arr, [tL0, tL1, tTip, tL1_in, tL0_in], white_tex, shade_fn=lambda xx, yy: np.array([0.84, 0.84, 0.82], dtype=np.float32))
    composite_textured_poly(arr, [tR0, tR1, tTip, tR1_in, tR0_in], white_tex, shade_fn=lambda xx, yy: np.array([1.06, 1.05, 1.01], dtype=np.float32))

    im_p = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    dr = ImageDraw.Draw(im_p)
    # Subtle stone flagstone cross-seams along the promenade
    for al in range(int(prow_base) + 24, int(prow_tip), 28):
        hw = prow_hw(al) - 8
        aL = prow_pt(al, -hw, 197 + (al - prow_base) / 445.0 * 4)
        aR = prow_pt(al, hw, 197 + (al - prow_base) / 445.0 * 4)
        dr.line([aL, aR], fill=(144, 140, 128, 120), width=1)

    # Solid parapet coping edges
    dr.line([tL0, tL1, tTip], fill=(112, 110, 102, 255), width=int(6 * SC))
    dr.line([(tL0[0], tL0[1] - 2), (tL1[0], tL1[1] - 2), (tTip[0], tTip[1] - 2)], fill=(238, 234, 222, 255), width=int(3.5 * SC))
    dr.line([tR0, tR1, tTip], fill=(104, 102, 94, 255), width=int(6 * SC))
    dr.line([(tR0[0], tR0[1] - 2), (tR1[0], tR1[1] - 2), (tTip[0], tTip[1] - 2)], fill=(244, 240, 228, 255), width=int(3.5 * SC))

    # Chunky 3D merlons along BOTH parapets (matching 1.png battlements!)
    for al in range(int(prow_base) + 14, int(prow_tip), 23):
        f = (al - prow_base) / 445.0
        hw = prow_hw(al) - 1
        pL = prow_pt(al, -hw, 197 + f * 4)
        pR = prow_pt(al, hw, 197 + f * 4)
        paint_chunky_merlon(dr, pL[0], pL[1], 11 * SC, 10.5 * SC, 4 * SC, dark=False)
        paint_chunky_merlon(dr, pR[0], pR[1], 11.5 * SC, 11 * SC, 4.2 * SC, dark=False)

    # Sculpted prow bastion finial
    paint_chunky_merlon(dr, tTip[0], tTip[1] + 1, 15 * SC, 14 * SC, 5 * SC, dark=False)
    dr.ellipse((tTip[0] - 4.5 * SC, tTip[1] - 19 * SC, tTip[0] + 4.5 * SC, tTip[1] - 10 * SC), fill=(236, 198, 96, 255), outline=(104, 80, 34, 255), width=1)

    im_p.save(GAME_DIR / 'mt_prow.png', optimize=True)
    print(f'Saved LOTR/game/mt_prow.png ({im_p.width}x{im_p.height}, {(GAME_DIR / "mt_prow.png").stat().st_size // 1024} KB)')
    return im_p


def main():
    mtn_src = Image.open(ART_DIR / 'pelennor_base_v3_1796606447261.jpg').convert('RGB')

    white_tex = make_ashlar_texture(256, dark=False)
    black_tex = make_ashlar_texture(256, dark=True)
    pave_tex = make_flagstone_texture(256)

    Image.fromarray(np.uint8(white_tex), 'RGB').save(GAME_DIR / 'mt_stone_white.jpg', quality=90, optimize=True)
    Image.fromarray(np.uint8(black_tex), 'RGB').save(GAME_DIR / 'mt_stone_black.jpg', quality=90, optimize=True)
    Image.fromarray(np.uint8(pave_tex), 'RGB').save(GAME_DIR / 'mt_pave.jpg', quality=90, optimize=True)
    print('Saved seamless stone textures: mt_stone_white.jpg, mt_stone_black.jpg, mt_pave.jpg')

    base_im = build_mt_base(white_tex, black_tex, pave_tex, mtn_src)
    prow_im = build_mt_prow(white_tex, pave_tex, mtn_src)

    prev = Image.new('RGB', (1200, 960), (112, 118, 66))
    comb = Image.alpha_composite(base_im, prow_im)
    crop = comb.crop((int(OX - 260), int(OY - 460), int(OX + 740), int(OY + 380))).resize((1120, 940), Image.Resampling.LANCZOS)
    prev.paste(crop, (40, 10), crop)
    g1 = Image.open(GAME_DIR / '1.png').convert('RGBA').resize((180, 184), Image.Resampling.LANCZOS)
    g2 = Image.open(GAME_DIR / '2.png').convert('RGBA').resize((78, 224), Image.Resampling.LANCZOS)
    prev.paste(g1, (940, 740), g1)
    prev.paste(g2, (845, 700), g2)
    prev.save('LOTR/art-raw/mt_photoreal_preview.jpg', quality=92)
    print('Saved LOTR/art-raw/mt_photoreal_preview.jpg')


if __name__ == '__main__':
    main()
