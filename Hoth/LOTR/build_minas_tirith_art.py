"""Synthesize AAA photorealistic Minas Tirith architectural layers & 2x-supersampled curved wall atlas
matching 0.png (Citadel), 1.png (Gatehouse) & 2.png (Watchtower) pixel-for-pixel:

1. DOUBLE-HEIGHT ULTRA-DETAILED CURVED WALLS (mt_walls.png + mt_wall_atlas.js):
   - All 15 buildable Level 1, 2 & 3 curved wall segments rendered with 2x supersampling (LANCZOS anti-aliased)
     and exact plumb-vertical cylindrical UV projection (split cleanly at sin(a) < 0 inner face vs
     sin(a) >= 0 outer face + true 3D end-caps + seamless wall-to-wall locking).
   - TRUE DOUBLE HEIGHT:
       * Level 1 Outer Black Wall:  110px tall above Pelennor (+72px above Level 1 terrace)
       * Level 2 Middle White Wall: 140px exterior facade (+68px above Level 2 terrace)
       * Level 3 Upper White Wall:  132px exterior facade (+64px above Level 3 terrace)
   - Fine weathered ashlar limestone/basalt blocks, overhanging cornice & deep 3D arched machicolation
     corbel galleries, twin beveled horizontal belt moldings + battered base plinth, slender recessed
     Gothic arrow slits, vertical stone buttress pilasters, damp mossy rainwater weathering, 3D textured
     crenellated merlons with cast walkway shadows, solid stone-carriage interior stairs, Gondor banners,
     and fused 2x-supersampled cylindrical stone Trebuchet bastion drums.

2. LEVEL-STEPPED JUTTING PROW OF ECTHELION (mt_prow.png, 2x supersampled):
   - The rocky cliff foot steps down sharply in exact alignment with each level of Minas Tirith:
       * Level 3 Terrace (r = 188..354): cliff rests cleanly on Level 3 floor (elev = 194 ->  82px tall)
       * Level 2 Terrace (r = 366..538): cliff steps cleanly down at L3 wall onto L2 floor (elev = 118 -> 158px tall)
       * Level 1 Terrace (r = 550..622): cliff steps cleanly down at L2 wall onto L1 floor (elev =  38 -> 238px tall!)
   - Dressed white Gondorian parapet & carved corbel frieze crowning pure Mount Mindolluin granite,
     with level-grounded terrace shadows resting flush on each terrace.

3. EXPANDED MULTI-LEVEL BASE (mt_base.png) & SEAMLESS TEXTURES:
   - Synced elevations: Ground 0 -> L1 38 (Wall 110) -> L2 118 (Wall 186) -> L3 194 (Wall 258) -> L4 Summit/Prow 276.
"""
import json
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ART_DIR = Path('/Users/danieltagg/.gemini/antigravity/brain/01f6c092-367e-4cff-a7a0-195987b3413a')
GAME_DIR = Path('LOTR/game')

# Must match LOTR/game/minastirith.js world geometry EXACTLY!
BW_WORLD, BH_WORLD = 2100.0, 1920.0
OX_WORLD, OY_WORLD = BW_WORLD / 2.0, BH_WORLD / 2.0 + 235.0
RY = 0.72
PROW_ANG = 0.56

# Crisp high-res render scale (0.90 px per world unit -> 1890 x 1728)
BW, BH = 1890, 1728
SC = BW / BW_WORLD
OX, OY = OX_WORLD * SC, OY_WORLD * SC

# Synced Multi-Level Elevations (TRUE DOUBLE-HEIGHT WALLS!)
E_L1, E_L1_WALL = 38.0,  110.0
E_L2, E_L2_WALL = 118.0, 186.0
E_L3, E_L3_WALL = 194.0, 258.0
E_L4 = 276.0

MT_STAIRS = [
    {'id': 'gate',    'wallIdx': 0, 'aCenter': 0.56,  'halfSpan': 0.125, 'rStart': 788, 'rEnd': 706, 'fromElev': 0.0,  'toElev': E_L1, 'isGate': True},
    {'id': 's12_w',   'wallIdx': 1, 'aCenter': 2.26,  'halfSpan': 0.145, 'rStart': 576, 'rEnd': 508, 'fromElev': E_L1, 'toElev': E_L2, 'isGate': False},
    {'id': 's12_e',   'wallIdx': 1, 'aCenter': -0.08, 'halfSpan': 0.145, 'rStart': 576, 'rEnd': 508, 'fromElev': E_L1, 'toElev': E_L2, 'isGate': False},
    {'id': 's23_sw',  'wallIdx': 2, 'aCenter': 1.76,  'halfSpan': 0.175, 'rStart': 390, 'rEnd': 326, 'fromElev': E_L2, 'toElev': E_L3, 'isGate': False},
    {'id': 's23_ne',  'wallIdx': 2, 'aCenter': -0.46, 'halfSpan': 0.175, 'rStart': 390, 'rEnd': 326, 'fromElev': E_L2, 'toElev': E_L3, 'isGate': False},
    {'id': 's34_cit', 'wallIdx': 3, 'aCenter': 2.18,  'halfSpan': 0.235, 'rStart': 218, 'rEnd': 158, 'fromElev': E_L3, 'toElev': E_L4, 'isGate': False},
]

# Exact match to MT_WALL_SLOTS in LOTR/game/minastirith.js!
# Obtuse mountain wedge: open city spans [-0.80, +2.70] (200 deg), nestled into Mount Mindolluin's 160 deg obtuse cove!
CITY_A0, CITY_A1 = -0.80, 2.70

WALL_SLOTS = [
    # Level 1 Outer Pelennor Black Wall (5 segments terminating directly into Mount Mindolluin at -0.79 and +2.69!)
    {'id': 'w1_ne', 'lvl': 1, 'rIn': 718, 'rOut': 774, 'eBot': 0.0,   'eDeck': E_L1, 'eTop': E_L1_WALL, 'a0': -0.79, 'a1': -0.14, 'dark': True,  'trebA': -0.44, 'banner': True,  'join0': False, 'join1': True},
    {'id': 'w1_e',  'lvl': 1, 'rIn': 718, 'rOut': 774, 'eBot': 0.0,   'eDeck': E_L1, 'eTop': E_L1_WALL, 'a0': -0.10, 'a1':  0.41, 'dark': True,  'trebA':  0.18, 'banner': True,  'join0': True,  'join1': True},
    {'id': 'w1_se', 'lvl': 1, 'rIn': 718, 'rOut': 774, 'eBot': 0.0,   'eDeck': E_L1, 'eTop': E_L1_WALL, 'a0':  0.71, 'a1':  1.26, 'dark': True,  'trebA':  0.96, 'banner': True,  'join0': True,  'join1': True},
    {'id': 'w1_s',  'lvl': 1, 'rIn': 718, 'rOut': 774, 'eBot': 0.0,   'eDeck': E_L1, 'eTop': E_L1_WALL, 'a0':  1.30, 'a1':  1.96, 'dark': True,  'trebA':  1.62, 'banner': False, 'join0': True,  'join1': True},
    {'id': 'w1_sw', 'lvl': 1, 'rIn': 718, 'rOut': 774, 'eBot': 0.0,   'eDeck': E_L1, 'eTop': E_L1_WALL, 'a0':  2.00, 'a1':  2.69, 'dark': True,  'trebA':  None,  'banner': False, 'join0': True,  'join1': False},
    # Level 2 Middle White Wall (5 segments terminating cleanly into Mount Mindolluin at -0.79 and +2.69!)
    {'id': 'w2_ne', 'lvl': 2, 'rIn': 522, 'rOut': 562, 'eBot': 46.0,  'eDeck': E_L2, 'eTop': E_L2_WALL, 'a0': -0.79, 'a1': -0.25, 'dark': False, 'trebA':  None,  'banner': False, 'join0': False, 'join1': False},
    {'id': 'w2_e',  'lvl': 2, 'rIn': 522, 'rOut': 562, 'eBot': 46.0,  'eDeck': E_L2, 'eTop': E_L2_WALL, 'a0':  0.09, 'a1':  0.42, 'dark': False, 'trebA':  0.24, 'banner': True,  'join0': False, 'join1': False},
    {'id': 'w2_se', 'lvl': 2, 'rIn': 522, 'rOut': 562, 'eBot': 46.0,  'eDeck': E_L2, 'eTop': E_L2_WALL, 'a0':  0.72, 'a1':  1.42, 'dark': False, 'trebA':  1.06, 'banner': True,  'join0': False, 'join1': True},
    {'id': 'w2_s',  'lvl': 2, 'rIn': 522, 'rOut': 562, 'eBot': 46.0,  'eDeck': E_L2, 'eTop': E_L2_WALL, 'a0':  1.46, 'a1':  2.09, 'dark': False, 'trebA':  None,  'banner': False, 'join0': True,  'join1': False},
    {'id': 'w2_sw', 'lvl': 2, 'rIn': 522, 'rOut': 562, 'eBot': 46.0,  'eDeck': E_L2, 'eTop': E_L2_WALL, 'a0':  2.43, 'a1':  2.69, 'dark': False, 'trebA':  None,  'banner': False, 'join0': False, 'join1': False},
    # Level 3 Upper Citadel White Wall (3 segments clear of s23_ne/-0.46, s23_sw/1.76 & Prow/0.56!)
    {'id': 'w3_e',  'lvl': 3, 'rIn': 340, 'rOut': 376, 'eBot': 126.0, 'eDeck': E_L3, 'eTop': E_L3_WALL, 'a0': -0.26, 'a1':  0.34, 'dark': False, 'trebA': -0.06, 'banner': True,  'join0': False, 'join1': False},
    {'id': 'w3_se', 'lvl': 3, 'rIn': 340, 'rOut': 376, 'eBot': 126.0, 'eDeck': E_L3, 'eTop': E_L3_WALL, 'a0':  0.78, 'a1':  1.56, 'dark': False, 'trebA':  1.16, 'banner': True,  'join0': False, 'join1': False},
    {'id': 'w3_sw', 'lvl': 3, 'rIn': 340, 'rOut': 376, 'eBot': 126.0, 'eDeck': E_L3, 'eTop': E_L3_WALL, 'a0':  1.96, 'a1':  2.69, 'dark': False, 'trebA':  None,  'banner': False, 'join0': False, 'join1': False},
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
    rows, cols = 20, 10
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

    j_jit = n_fine * 0.04
    mort_h = smoothstep(0.0, 0.10, row_y + j_jit) * smoothstep(0.0, 0.10, 1.0 - row_y - j_jit)
    mort_v = smoothstep(0.0, 0.055, col_x + j_jit * 0.55) * smoothstep(0.0, 0.055, 1.0 - col_x - j_jit * 0.55)
    mortar = np.minimum(mort_h, mort_v)

    bevel_top = np.exp(-((row_y - 0.14) / 0.10) ** 2) * mortar * 0.09
    bevel_bot = np.exp(-((row_y - 0.88) / 0.10) ** 2) * mortar * 0.10

    if dark:
        base = np.array([86.0, 89.0, 94.0], dtype=np.float32)
        mort_col = np.array([38.0, 40.0, 44.0], dtype=np.float32)
        tone = 1.0 + stone_var * 0.20 + n_macro * 0.15 + n_fine * 0.13 - streak_v * 0.08 + bevel_top - bevel_bot
        rgb = base[None, None, :] * tone[:, :, None]
        rgb[:, :, 0] += stone_warm * 7.0
        rgb[:, :, 2] += (0.5 - stone_warm) * 7.5
    else:
        base = np.array([207.0, 205.0, 196.0], dtype=np.float32)
        mort_col = np.array([128.0, 126.0, 118.0], dtype=np.float32)
        tone = 1.0 + stone_var * 0.14 + n_macro * 0.12 + n_fine * 0.10 - streak_v * 0.075 + bevel_top - bevel_bot
        rgb = base[None, None, :] * tone[:, :, None]
        rgb[:, :, 0] += stone_warm * 7.5
        rgb[:, :, 1] += stone_warm * 4.5
        rgb[:, :, 2] -= stone_warm * 5.0

    out = mort_col[None, None, :] * (1.0 - mortar[:, :, None]) + rgb * mortar[:, :, None]
    moss_m = smoothstep(0.58, 1.35, n_macro + n_fine * 0.55) * (0.14 if not dark else 0.10)
    moss_col = np.array([98.0, 104.0, 78.0], dtype=np.float32)
    out = out * (1.0 - moss_m[:, :, None]) + moss_col[None, None, :] * moss_m[:, :, None]
    return np.clip(out, 0, 255)


def make_flagstone_texture(size=256):
    """Fine weathered ivory-grey Gondor courtyard flagstone matching 0.png & 1.png parapet deck!"""
    yy, xx = np.mgrid[:size, :size].astype(np.float32)
    rows, cols = 18, 18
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

    jit = n_fine * 0.045
    mh = smoothstep(0.0, 0.075, ry + jit) * smoothstep(0.0, 0.075, 1.0 - ry - jit)
    mv = smoothstep(0.0, 0.075, cx + jit) * smoothstep(0.0, 0.075, 1.0 - cx - jit)
    mortar = np.minimum(mh, mv)

    base = np.array([208.0, 204.0, 193.0], dtype=np.float32)
    mort_col = np.array([158.0, 154.0, 143.0], dtype=np.float32)
    tone = 1.0 + s_var * 0.075 + n_macro * 0.095 + n_fine * 0.07
    rgb = base[None, None, :] * tone[:, :, None]
    rgb[:, :, 0] += s_warm * 5.5
    rgb[:, :, 1] += s_warm * 3.8
    rgb[:, :, 2] -= s_warm * 4.2

    out = mort_col[None, None, :] * (1.0 - mortar[:, :, None]) + rgb * mortar[:, :, None]
    dust = smoothstep(0.28, 1.22, n_macro) * 0.16
    out = out * (1.0 - dust[:, :, None]) + np.array([186.0, 178.0, 158.0], dtype=np.float32) * dust[:, :, None]
    return np.clip(out, 0, 255)


def ang_diff(a, b):
    return (a - b + math.pi) % (2 * math.pi) - math.pi


def lp(r, a, elev=0.0, ox=OX, oy=OY, sc=SC):
    return (ox + math.cos(a) * r * sc, oy + math.sin(a) * r * RY * sc - elev * sc)


def alpha_over_arr(dst, src_rgb, src_a):
    """Standard Porter-Duff alpha-over in float32 arrays (0..255). Works for (..., 4)."""
    sa = src_a
    da = dst[..., 3:4] / 255.0
    oa = sa + da * (1.0 - sa)
    out = np.empty_like(dst)
    out[..., :3] = (src_rgb * sa + dst[..., :3] * da * (1.0 - sa)) / np.maximum(oa, 1e-5)
    out[..., 3:4] = oa * 255.0
    return out


def composite_textured_poly(canvas_arr, poly_pts, tex_arr, shade_fn=None, u_scale=1.0, v_scale=1.0, world_off=(0.0, 0.0), aa_blur=0.0):
    xs = [p[0] for p in poly_pts]
    ys = [p[1] for p in poly_pts]
    H, W = canvas_arr.shape[:2]
    x0 = max(0, int(math.floor(min(xs))) - 2)
    y0 = max(0, int(math.floor(min(ys))) - 2)
    x1 = min(W, int(math.ceil(max(xs))) + 3)
    y1 = min(H, int(math.ceil(max(ys))) + 3)
    if x1 <= x0 or y1 <= y0:
        return
    bw, bh = x1 - x0, y1 - y0
    mask_im = Image.new('L', (bw, bh), 0)
    ImageDraw.Draw(mask_im).polygon([(p[0] - x0, p[1] - y0) for p in poly_pts], fill=255)
    if aa_blur > 0.0:
        mask_im = mask_im.filter(ImageFilter.GaussianBlur(radius=aa_blur))
    m = np.asarray(mask_im, dtype=np.float32) / 255.0
    if m.max() <= 0.0:
        return

    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    th, tw = tex_arr.shape[:2]
    u = np.mod(((xx + world_off[0]) * u_scale).astype(np.int32), tw)
    v = np.mod(((yy + world_off[1]) * v_scale).astype(np.int32), th)
    col = tex_arr[v, u].copy()

    if shade_fn is not None:
        sh = shade_fn(xx, yy)
        if sh.ndim == 2:
            col *= sh[:, :, None]
        else:
            col *= sh

    canvas_arr[y0:y1, x0:x1] = alpha_over_arr(canvas_arr[y0:y1, x0:x1], np.clip(col, 0, 255), m[:, :, None])


def paint_textured_merlon(canvas_arr, cx, cy, w, h, d_depth, wall_tex, dark=False, sc_factor=1.0, cast_shadow_dir=None):
    """Draw a chunky 3D ashlar-textured crenellated merlon matching 1.png & 2.png — soft stone lighting, ZERO cartoon outlines!"""
    H, W = canvas_arr.shape[:2]
    hw = w * 0.5
    pad = int(max(w, h) + d_depth + 10 * sc_factor)
    x0, y0 = max(0, int(cx - pad)), max(0, int(cy - pad))
    x1, y1 = min(W, int(cx + pad)), min(H, int(cy + pad))
    if x1 <= x0 or y1 <= y0:
        return
    sub = canvas_arr[y0:y1, x0:x1]
    lx, ly = cx - x0, cy - y0
    th, tw = wall_tex.shape[:2]
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    tex_s = 1.65 / max(0.5, sc_factor)
    tex_patch = wall_tex[np.mod((yy * tex_s).astype(np.int32), th), np.mod((xx * tex_s).astype(np.int32), tw)]

    def poly(pts, shade_rgb, alpha_mul=1.0):
        m_im = Image.new('L', (x1 - x0, y1 - y0), 0)
        ImageDraw.Draw(m_im).polygon(pts, fill=255)
        m = (np.asarray(m_im, dtype=np.float32) / 255.0) * alpha_mul
        if m.max() <= 0:
            return
        col = tex_patch * shade_rgb[None, None, :]
        sub[:, :, :] = alpha_over_arr(sub, np.clip(col, 0, 255), m[:, :, None])

    if cast_shadow_dir is not None:
        sx, sy = cast_shadow_dir
        sh_im = Image.new('L', (x1 - x0, y1 - y0), 0)
        ImageDraw.Draw(sh_im).polygon([
            (lx - hw, ly), (lx + hw, ly),
            (lx + hw + sx, ly + sy), (lx - hw + sx, ly + sy)
        ], fill=105)
        sh_m = np.asarray(sh_im, dtype=np.float32) / 255.0
        sub[:, :, :] = alpha_over_arr(sub, np.full_like(tex_patch, 28.0), sh_m[:, :, None])

    if dark:
        s_shd = np.array([0.72, 0.75, 0.80], dtype=np.float32)
        s_lit = np.array([1.22, 1.24, 1.26], dtype=np.float32)
        s_top = np.array([1.56, 1.56, 1.52], dtype=np.float32)
        c_edge = (46, 48, 54, 155)
        c_hi = (198, 200, 204, 165)
    else:
        s_shd = np.array([0.74, 0.74, 0.73], dtype=np.float32)
        s_lit = np.array([1.09, 1.07, 1.02], dtype=np.float32)
        s_top = np.array([1.24, 1.22, 1.16], dtype=np.float32)
        c_edge = (96, 94, 86, 130)
        c_hi = (248, 244, 234, 175)

    poly([(lx - hw, ly - h), (lx - hw * 0.16, ly - h + 1.8 * sc_factor), (lx - hw * 0.16, ly), (lx - hw, ly - 1.8 * sc_factor)], s_shd)
    poly([(lx - hw * 0.16, ly - h + 1.8 * sc_factor), (lx + hw, ly - h), (lx + hw, ly - 1.0 * sc_factor), (lx - hw * 0.16, ly)], s_lit)
    ov = 0.9 * sc_factor
    poly([
        (lx - hw - ov, ly - h),
        (lx - hw + d_depth * 0.36 - ov, ly - h - d_depth),
        (lx + hw + d_depth * 0.36 + ov, ly - h - d_depth),
        (lx + hw + ov, ly - h)
    ], s_top)

    im_m = Image.fromarray(np.uint8(np.clip(sub, 0, 255)), 'RGBA')
    dr = ImageDraw.Draw(im_m)
    w_line = max(1, int(round(1.0 * sc_factor)))
    dr.line([(lx - hw, ly - h), (lx - hw, ly - 1.5 * sc_factor), (lx - hw * 0.16, ly), (lx + hw, ly - 1.0 * sc_factor)], fill=c_edge, width=w_line)
    dr.line([(lx - hw + d_depth * 0.36 - ov, ly - h - d_depth), (lx + hw + d_depth * 0.36 + ov, ly - h - d_depth), (lx + hw + ov, ly - h)], fill=c_hi, width=w_line)
    canvas_arr[y0:y1, x0:x1] = np.asarray(im_m, dtype=np.float32)


def clip_arc_intervals(a0, a1, side):
    """Clip an angular interval [a0, a1] (with a0 < a1) strictly to the visible half of an upright cylinder:
       side='south' -> intervals where sin(a) >= 0
       side='north' -> intervals where sin(a) <= 0"""
    out = []
    windows = [(0.0, math.pi), (2 * math.pi, 3 * math.pi), (-2 * math.pi, -math.pi)] if side == 'south' else \
              [(-math.pi, 0.0), (math.pi, 2 * math.pi)]
    for w0, w1 in windows:
        s0 = max(a0, w0)
        s1 = min(a1, w1)
        if s1 - s0 > 1e-4:
            out.append((s0, s1))
    return out


def render_cylindrical_ashlar_face(arr, r_cyl, a0, a1, elev_top, elev_bot, wall_tex, is_black,
                                   side='south', ox=OX, oy=OY, sc=SC,
                                   skip_gate=False, add_belt_courses=True, add_slits=True,
                                   add_machicolations=True, aa_blur=0.0):
    """EXACT plumb-vertical cylindrical UV-mapped weathered Gondorian ashlar masonry!
    ang_w = ±arccos((x - ox)/(r * sc)) guarantees EVERY vertical stone seam, buttress pilaster,
    machicolation arch, and Gothic arrow slit stands 100% RAZOR-VERTICAL while horizontal ashlar
    courses and belt moldings curve smoothly along the arc!"""
    H, W = arr.shape[:2]
    intervals = clip_arc_intervals(a0, a1, side)
    if not intervals:
        return

    wall_h_world = max(1.0, elev_top - elev_bot)
    th, tw = wall_tex.shape[:2]

    for s0, s1 in intervals:
        steps = max(24, int(round((s1 - s0) * 72)))
        mask_im = Image.new('L', (W, H), 0)
        wd = ImageDraw.Draw(mask_im)
        for i in range(steps):
            aa0 = s0 + (s1 - s0) * (i / steps)
            aa1 = s0 + (s1 - s0) * ((i + 1) / steps)
            a_mid = (aa0 + aa1) * 0.5
            if skip_gate and abs(ang_diff(a_mid, 0.56)) < 0.12:
                continue
            t0 = lp(r_cyl, aa0, elev_top, ox, oy, sc)
            t1 = lp(r_cyl, aa1, elev_top, ox, oy, sc)
            b0 = lp(r_cyl, aa0, elev_bot, ox, oy, sc)
            b1 = lp(r_cyl, aa1, elev_bot, ox, oy, sc)
            wd.polygon([t0, t1, b1, b0], fill=255)
        if aa_blur > 0.0:
            mask_im = mask_im.filter(ImageFilter.GaussianBlur(radius=aa_blur))
        wm = np.asarray(mask_im, dtype=np.float32) / 255.0
        ys, xs = np.where(wm > 0.01)
        if not len(ys):
            continue

        cos_a = np.clip((xs - ox) / (r_cyl * sc), -1.0, 1.0)
        ang_w = np.arccos(cos_a) if side == 'south' else -np.arccos(cos_a)

        y_top_w = oy + np.sin(ang_w) * r_cyl * RY * sc - elev_top * sc
        y_bot_w = oy + np.sin(ang_w) * r_cyl * RY * sc - elev_bot * sc
        v_frac = np.clip((ys - y_top_w) / np.maximum(1.0, y_bot_w - y_top_w), 0.0, 1.0)

        arc_u = (ang_w + math.pi) * r_cyl * 1.32
        arc_v = v_frac * wall_h_world * 2.25
        wcol = wall_tex[np.mod(arc_v.astype(np.int32), th), np.mod(arc_u.astype(np.int32), tw)].copy()

        n_ang = ang_w if side == 'south' else (ang_w + math.pi)
        sun = 0.5 + 0.5 * np.cos(n_ang - 0.42)
        if side == 'north':
            wcol[:, 0] *= 0.64 + 0.36 * sun
            wcol[:, 1] *= 0.65 + 0.35 * sun
            wcol[:, 2] *= 0.70 + 0.30 * sun
        else:
            wcol[:, 0] *= 0.68 + 0.46 * sun
            wcol[:, 1] *= 0.69 + 0.44 * sun
            wcol[:, 2] *= 0.74 + 0.36 * sun

        mach_bot = min(0.22, 16.5 / wall_h_world)
        if add_machicolations:
            corbel_phase = np.mod(arc_u * 0.088, 1.0)
            in_corbel = (v_frac >= mach_bot * 0.16) & (v_frac <= mach_bot * 1.04)
            arch_d = np.hypot((corbel_phase - 0.5) * 2.1, (v_frac - mach_bot * 0.62) / max(0.008, mach_bot * 0.44))
            corbel_niche = np.where(in_corbel, (1.0 - smoothstep(0.42, 0.86, arch_d)) * 0.62, 0.0)
            corbel_tooth = np.where(in_corbel & ((corbel_phase < 0.22) | (corbel_phase > 0.78)), 0.16, 0.0)
            wcol = wcol * (1.0 - corbel_niche[:, None]) * (1.0 + corbel_tooth[:, None])
            top_lip = np.exp(-((v_frac - mach_bot * 0.08) / max(0.008, mach_bot * 0.14)) ** 2)
            wcol *= (1.0 + top_lip[:, None] * 0.18)
            wcol *= (1.0 - 0.38 * np.exp(-((v_frac - mach_bot * 1.12) / max(0.012, mach_bot * 0.22)) ** 2))[:, None]

        if add_belt_courses:
            for bm_v, bw_v in [(0.52, 0.028), (0.80, 0.036)]:
                hi_ledge = np.exp(-((v_frac - bm_v) / (bw_v * 0.42)) ** 2)
                sh_ledge = np.exp(-((v_frac - (bm_v + bw_v * 0.95)) / (bw_v * 0.52)) ** 2)
                wcol = wcol * (1.0 + hi_ledge[:, None] * 0.24) * (1.0 - sh_ledge[:, None] * 0.36)
            in_plinth = smoothstep(0.79, 0.84, v_frac)
            wcol *= (1.0 - in_plinth[:, None] * 0.11)

        pil_freq = 0.0135
        pil_phase = np.mod(arc_u * pil_freq, 1.0)
        v_below_mach = v_frac > (mach_bot * 1.04 if add_machicolations else 0.06)
        pil_face = (pil_phase < 0.105) & v_below_mach
        pil_shd = (pil_phase >= 0.105) & (pil_phase < 0.145) & v_below_mach
        pil_hi = (pil_phase >= 0.0) & (pil_phase < 0.025) & v_below_mach
        wcol = np.where(pil_hi[:, None], wcol * 1.18,
                        np.where(pil_face[:, None], wcol * 1.10,
                                 np.where(pil_shd[:, None], wcol * 0.74, wcol)))

        if add_slits:
            slit_phase = np.mod(arc_u * pil_freq + 0.5, 1.0)
            in_slit_y = (v_frac >= 0.27) & (v_frac <= 0.44)
            in_slit_x = np.abs(slit_phase - 0.5) < 0.024
            in_frame_x = (np.abs(slit_phase - 0.5) >= 0.024) & (np.abs(slit_phase - 0.5) < 0.048)
            in_cross = (np.abs(v_frac - 0.355) < 0.011) & (np.abs(slit_phase - 0.5) < 0.042)
            is_slit = (in_slit_y & in_slit_x) | in_cross
            is_frame = (in_slit_y & in_frame_x) & (~in_cross)
            wcol = np.where(is_slit[:, None], np.array([22.0, 24.0, 26.0], dtype=np.float32),
                            np.where(is_frame[:, None], wcol * 0.82, wcol))
            is_sill = (v_frac > 0.44) & (v_frac <= 0.468) & (np.abs(slit_phase - 0.5) < 0.048)
            wcol = np.where(is_sill[:, None], wcol * 1.18, wcol)

            if wall_h_world >= 100.0:
                in_slit2_y = (v_frac >= 0.61) & (v_frac <= 0.72)
                is_slit2 = in_slit2_y & (np.abs(slit_phase - 0.5) < 0.020)
                is_frame2 = in_slit2_y & (np.abs(slit_phase - 0.5) >= 0.020) & (np.abs(slit_phase - 0.5) < 0.040)
                wcol = np.where(is_slit2[:, None], np.array([24.0, 26.0, 28.0], dtype=np.float32),
                                np.where(is_frame2[:, None], wcol * 0.84, wcol))

        if side == 'north' and wall_h_world >= 50.0:
            arc_ph = np.mod(arc_u * 0.019, 1.0)
            in_ga = (v_frac >= 0.24) & (v_frac <= 0.82)
            ga_d = np.hypot((arc_ph - 0.5) * 2.2, np.maximum(0.0, (0.42 - v_frac) / 0.18))
            in_recess = in_ga & (ga_d < 0.66)
            wcol = np.where(in_recess[:, None], wcol * 0.78, wcol)

        rain_streak = np.sin(arc_u * 0.16) * 0.5 + np.sin(arc_u * 0.41 + 1.3) * 0.5
        grime = smoothstep(0.64, 1.0, v_frac + rain_streak * 0.055) * (0.48 if not is_black else 0.38)
        grime_col = np.array([62.0, 64.0, 52.0], dtype=np.float32) if not is_black else np.array([24.0, 26.0, 30.0], dtype=np.float32)
        wcol = wcol * (1.0 - grime[:, None]) + grime_col[None, :] * grime[:, None]

        a_w = wm[ys, xs, None]
        dst_px = arr[ys, xs]
        a_d = dst_px[:, 3:4] / 255.0
        oa = a_w + a_d * (1.0 - a_w)
        arr[ys, xs, :3] = (np.clip(wcol, 0, 255) * a_w + dst_px[:, :3] * a_d * (1.0 - a_w)) / np.maximum(oa, 1e-5)
        arr[ys, xs, 3:4] = oa * 255.0


def build_mt_base(white_tex, black_tex, pave_tex, mtn_src):
    """Build photorealistic mt_base.png synced to double-height tier elevations (0 / 38 / 118 / 194 / 276)."""
    arr = np.zeros((BH, BW, 4), dtype=np.float32)

    def draw_tier(r_outer, r_inner, elev_top, elev_bot, is_black, wall_idx):
        nonlocal arr
        steps = 220
        # Obtuse mountain wedge: Levels 1-3 span [CITY_A0 (-0.80), CITY_A1 (+2.70)] (200 deg city, 160 deg obtuse mountain cove!)
        # Level 4 Citadel Summit sits as a full circular crown nestled directly into Mount Mindolluin's central peak!
        a_start, a_end = (-math.pi, math.pi) if wall_idx == 3 else (CITY_A0, CITY_A1)
        wall_tex = black_tex if is_black else white_tex

        sh_im = Image.new('RGBA', (BW, BH), (0, 0, 0, 0))
        outer_pts = [lp(r_outer + 30, a_start + (a_end - a_start) * (i / steps), elev_bot) for i in range(steps + 1)]
        inner_pts = [lp(max(20, r_inner), a_start + (a_end - a_start) * (i / steps), elev_bot) for i in range(steps, -1, -1)]
        ImageDraw.Draw(sh_im).polygon([(p[0] - 15 * SC, p[1] + 13 * SC) for p in outer_pts] + inner_pts, fill=(22, 24, 18, 108))
        sh_arr = np.asarray(sh_im.filter(ImageFilter.GaussianBlur(radius=10)), dtype=np.float32)
        arr = alpha_over_arr(arr, sh_arr[:, :, :3], sh_arr[:, :, 3:4] / 255.0)

        render_cylindrical_ashlar_face(
            arr, r_outer, a_start, a_end, elev_top, elev_bot, wall_tex, is_black,
            side='south', skip_gate=(wall_idx == 0),
            add_belt_courses=(elev_top - elev_bot >= 65),
            add_slits=(wall_idx == 3), add_machicolations=True, aa_blur=0.45
        )

        # Organic rocky contact abutment along NE (CITY_A0) and SW (CITY_A1) mountain flanks for Levels 1-3!
        deck_mask_im = Image.new('L', (BW, BH), 0)
        deck_out = [lp(r_outer - 1.5, a_start + (a_end - a_start) * (i / steps), elev_top) for i in range(steps + 1)]
        if wall_idx == 3:
            ImageDraw.Draw(deck_mask_im).polygon(deck_out, fill=255)
        else:
            n_ab = 18
            sw_abut = [lp(r_outer - (r_outer - r_inner) * (i / n_ab),
                          a_end + 0.022 * math.sin(i * 1.35 + wall_idx), elev_top) for i in range(n_ab + 1)]
            deck_in = [lp(r_inner, a_end - (a_end - a_start) * (i / steps), elev_top) for i in range(steps + 1)]
            ne_abut = [lp(r_inner + (r_outer - r_inner) * (i / n_ab),
                          a_start - 0.022 * math.sin(i * 1.45 + wall_idx * 2), elev_top) for i in range(n_ab + 1)]
            ImageDraw.Draw(deck_mask_im).polygon(deck_out + sw_abut + deck_in + ne_abut, fill=255)
        deck_mask_im = deck_mask_im.filter(ImageFilter.GaussianBlur(radius=0.55))
        dm = np.asarray(deck_mask_im, dtype=np.float32) / 255.0
        ys_d, xs_d = np.where(dm > 0.01)
        if len(ys_d):
            dx_d = (xs_d - OX) / SC
            dy_d = (ys_d + elev_top * SC - OY) / (RY * SC)
            r_d = np.hypot(dx_d, dy_d)
            a_d_ang = np.arctan2(dy_d, dx_d)

            ph, pw = pave_tex.shape[:2]
            pcol = pave_tex[np.mod((ys_d * 1.15).astype(np.int32), ph), np.mod((xs_d * 1.15).astype(np.int32), pw)].copy()

            ring_course = np.mod(r_d / 34.0, 1.0)
            ring_idx = np.floor(r_d / 34.0).astype(np.int32)
            rad_div = np.maximum(8.0, np.round((r_d * 2 * math.pi) / 48.0))
            rad_course = np.mod((a_d_ang + math.pi) / (2 * math.pi) * rad_div + (ring_idx % 2) * 0.5, 1.0)
            slab_mortar = np.minimum(
                smoothstep(0.0, 0.06, ring_course) * smoothstep(0.0, 0.06, 1.0 - ring_course),
                smoothstep(0.0, 0.05, rad_course) * smoothstep(0.0, 0.05, 1.0 - rad_course)
            )
            sh = np.sin(ring_idx * 91.7 + np.floor((a_d_ang + math.pi) * 10.0) * 173.1) * 43758.5453
            pcol *= (1.0 + ((sh - np.floor(sh)) - 0.5) * 0.055)[:, None]
            pcol *= (0.90 + 0.10 * slab_mortar)[:, None]

            sun_d = np.clip((dx_d / 780.0) * 0.5 + 0.5, 0.0, 1.0)
            pcol[:, 0] *= 0.87 + 0.23 * sun_d
            pcol[:, 1] *= 0.87 + 0.22 * sun_d
            pcol[:, 2] *= 0.90 + 0.17 * sun_d

            if r_inner > 10:
                inner_ao = 1.0 - smoothstep(0.0, 48.0, r_d - r_inner)
                pcol *= (1.0 - 0.28 * inner_ao)[:, None]
            rim_ao = 1.0 - smoothstep(0.0, 18.0, r_outer - r_d)
            pcol *= (1.0 - 0.14 * rim_ao)[:, None]

            if wall_idx < 3:
                d_ne = np.maximum(0.0, a_d_ang - a_start) * r_d
                d_sw = np.maximum(0.0, a_end - a_d_ang) * r_d
                mtn_edge_d = np.minimum(d_ne, d_sw)
                mtn_ao = 1.0 - smoothstep(0.0, 62.0, mtn_edge_d)
                pcol = pcol * (1.0 - 0.42 * mtn_ao[:, None]) + np.array([76.0, 74.0, 64.0], dtype=np.float32) * (0.24 * mtn_ao[:, None])
                edge_fade = smoothstep(0.0, 16.0, mtn_edge_d)
                a_m = (dm[ys_d, xs_d] * (0.28 + 0.72 * edge_fade))[:, None]
            else:
                north_f = smoothstep(0.20, 0.95, -np.sin(a_d_ang)) * smoothstep(95.0, 188.0, r_d)
                pcol *= (1.0 - 0.26 * north_f)[:, None]
                a_m = dm[ys_d, xs_d, None]

            dst_px = arr[ys_d, xs_d]
            a_dst = dst_px[:, 3:4] / 255.0
            oa = a_m + a_dst * (1.0 - a_m)
            arr[ys_d, xs_d, :3] = (np.clip(pcol, 0, 255) * a_m + dst_px[:, :3] * a_dst * (1.0 - a_m)) / np.maximum(oa, 1e-5)
            arr[ys_d, xs_d, 3:4] = oa * 255.0

        # Sculpted Gondor stone abutment retaining curbs along NE & SW mountain edges!
        if wall_idx < 3:
            for a_ab, sh_ab in [(a_start, 0.88), (a_end, 0.78)]:
                p_b0 = lp(r_inner, a_ab, elev_top)
                p_b1 = lp(r_outer - 2, a_ab, elev_top)
                p_t1 = lp(r_outer - 2, a_ab, elev_top + 14)
                p_t0 = lp(r_inner, a_ab, elev_top + 14)
                composite_textured_poly(arr, [p_b0, p_b1, p_t1, p_t0], wall_tex,
                                        shade_fn=lambda xx, yy, s=sh_ab: np.array([s, s, s * 0.98], dtype=np.float32),
                                        u_scale=1.15, v_scale=1.15, aa_blur=0.4)

        im_tmp = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
        dr = ImageDraw.Draw(im_tmp)
        pts_rim = [lp(r_outer - 1, a_start + (a_end - a_start) * (i / 180), elev_top) for i in range(181)]
        dr.line(pts_rim, fill=(116, 114, 106, 200) if not is_black else (62, 65, 72, 220), width=max(2, int(4.5 * SC)))
        dr.line([(p[0], p[1] - 1.4) for p in pts_rim], fill=(238, 234, 222, 225) if not is_black else (144, 146, 150, 220), width=max(1, int(2.2 * SC)))
        arr = np.asarray(im_tmp, dtype=np.float32)

        if wall_idx == 3:
            for i in range(44):
                a = CITY_A0 + (CITY_A1 - CITY_A0) * (i / 43.0)
                if abs(ang_diff(a, PROW_ANG)) < 0.25 or abs(ang_diff(a, 2.18)) < 0.22:
                    continue
                p = lp(r_outer - 1, a, elev_top)
                paint_textured_merlon(arr, p[0], p[1], 11.5 * SC, 11.5 * SC, 3.8 * SC, white_tex, dark=False, sc_factor=SC)

    draw_tier(774, 548, E_L1, 0.0,  is_black=True,  wall_idx=0)
    draw_tier(562, 362, E_L2, E_L1, is_black=False, wall_idx=1)
    draw_tier(376, 188, E_L3, E_L2, is_black=False, wall_idx=2)
    draw_tier(204, 0,   E_L4, E_L3, is_black=False, wall_idx=3)

    cx_f, cy_f = lp(0, 0, E_L4)
    im_tmp = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    dr = ImageDraw.Draw(im_tmp)
    dr.ellipse((cx_f - 108 * SC, cy_f - 78 * SC, cx_f + 108 * SC, cy_f + 78 * SC), outline=(146, 144, 134, 175), width=3)
    dr.ellipse((cx_f - 74 * SC, cy_f - 54 * SC, cx_f + 74 * SC, cy_f + 54 * SC), fill=(82, 108, 66, 232), outline=(228, 224, 212, 235), width=4)
    dr.line([(cx_f - 74 * SC, cy_f), (cx_f + 74 * SC, cy_f)], fill=(224, 220, 208, 240), width=int(9 * SC))
    dr.line([(cx_f, cy_f - 54 * SC), (cx_f, cy_f + 54 * SC)], fill=(224, 220, 208, 240), width=int(9 * SC))
    dr.ellipse((cx_f - 22 * SC, cy_f - 16 * SC, cx_f + 22 * SC, cy_f + 16 * SC), fill=(216, 212, 200, 255), outline=(112, 110, 102, 235), width=2)
    dr.ellipse((cx_f - 16 * SC, cy_f - 11.5 * SC, cx_f + 16 * SC, cy_f + 11.5 * SC), fill=(88, 152, 174, 245))
    arr = np.asarray(im_tmp, dtype=np.float32)

    for st in MT_STAIRS:
        if st['isGate']:
            continue
        r0, r1 = st['rStart'], st['rEnd']
        e0, e1 = st['fromElev'], st['toElev']
        aC, hs = st['aCenter'], st['halfSpan'] * 0.80
        n_steps = 16

        sh_s = Image.new('RGBA', (BW, BH), (0, 0, 0, 0))
        ImageDraw.Draw(sh_s).polygon([
            lp(r0 + 10, aC - hs * 1.15, e0), lp(r0 + 10, aC + hs * 1.15, e0),
            lp(r1 - 4, aC + hs * 1.15, e0), lp(r1 - 4, aC - hs * 1.15, e0)
        ], fill=(22, 24, 18, 92))
        sh_sa = np.asarray(sh_s.filter(ImageFilter.GaussianBlur(radius=6)), dtype=np.float32)
        arr = alpha_over_arr(arr, sh_sa[:, :, :3], sh_sa[:, :, 3:4] / 255.0)

        for i in range(n_steps):
            f0, f1 = i / float(n_steps), (i + 1) / float(n_steps)
            ra, rb = r0 + (r1 - r0) * f0, r0 + (r1 - r0) * f1
            ea, eb = e0 + (e1 - e0) * f0, e0 + (e1 - e0) * f1
            p_b0, p_b1 = lp(ra, aC - hs, ea), lp(ra, aC + hs, ea)
            p_t0, p_t1 = lp(ra, aC - hs, eb), lp(ra, aC + hs, eb)
            p_u0, p_u1 = lp(rb, aC - hs, eb), lp(rb, aC + hs, eb)
            composite_textured_poly(arr, [p_b0, p_b1, p_t1, p_t0], white_tex,
                                    shade_fn=lambda xx, yy: np.array([0.75, 0.75, 0.73], dtype=np.float32), u_scale=1.25, v_scale=1.25)
            composite_textured_poly(arr, [p_t0, p_t1, p_u1, p_u0], pave_tex,
                                    shade_fn=lambda xx, yy, f=f1: np.array([0.96 + 0.14 * f, 0.95 + 0.13 * f, 0.92 + 0.11 * f], dtype=np.float32),
                                    u_scale=1.2, v_scale=1.2)
            im_st = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
            ImageDraw.Draw(im_st).line([p_t0, p_t1], fill=(244, 240, 230, 170), width=1)
            arr = np.asarray(im_st, dtype=np.float32)

        for side_s in (-1, 1):
            a_w = aC + side_s * (hs + 0.015)
            a_wo = aC + side_s * (hs + 0.045)
            b0_p, b1_p = lp(r0 + 8, a_w, e0), lp(r1 - 4, a_w, e1)
            t0_p, t1_p = lp(r0 + 8, a_w, e0 + 18), lp(r1 - 4, a_w, e1 + 18)
            o0_p, o1_p = lp(r0 + 8, a_wo, e0 + 18), lp(r1 - 4, a_wo, e1 + 18)
            ob0_p, ob1_p = lp(r0 + 8, a_wo, e0), lp(r1 - 4, a_wo, e1)
            composite_textured_poly(arr, [b0_p, b1_p, t1_p, t0_p], white_tex,
                                    shade_fn=lambda xx, yy, s=side_s: np.array([0.82 if s < 0 else 1.05, 0.82 if s < 0 else 1.04, 0.80 if s < 0 else 1.00], dtype=np.float32))
            composite_textured_poly(arr, [ob0_p, ob1_p, o1_p, o0_p], white_tex,
                                    shade_fn=lambda xx, yy: np.array([0.86, 0.86, 0.83], dtype=np.float32))
            composite_textured_poly(arr, [t0_p, t1_p, o1_p, o0_p], pave_tex,
                                    shade_fn=lambda xx, yy: np.array([1.14, 1.13, 1.09], dtype=np.float32))
            for rp, ep in [(r0 + 8, e0 + 18), (r1 - 4, e1 + 18)]:
                pp = lp(rp, a_w, ep)
                paint_textured_merlon(arr, pp[0], pp[1], 14 * SC, 17 * SC, 5 * SC, white_tex, dark=False, sc_factor=SC)

    # NO pasted fake mountain crop! Native hand-painted Mount Mindolluin peaks in world.jpg
    # sit directly behind the 160-degree obtuse wedge with zero clipped seams!

    im_out = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    im_out.save(GAME_DIR / 'mt_base.png', optimize=True)
    print(f'Saved LOTR/game/mt_base.png ({im_out.width}x{im_out.height}, {(GAME_DIR / "mt_base.png").stat().st_size // 1024} KB)')
    return im_out


def build_mt_prow_stepped(white_tex, pave_tex, mtn_src):
    """Build 2x-SUPERSAMPLED Level-Stepped Jutting Prow of Ecthelion (mt_prow.png):
    The side rock keel steps down cleanly at EACH Minas Tirith tier wall so its height ALWAYS matches
    the exact terrace it crosses (L3 82px -> L2 158px -> L1 238px) with ZERO tip smearing!"""
    cos_a, sin_a = math.cos(PROW_ANG), math.sin(PROW_ANG)
    nx_v, ny_v = -sin_a, cos_a

    def prow_hw(al):
        return max(10.0, 56.0 * (1.0 - (al - 120.0) / 565.0))

    def terrace_elev_at_world_pt(al, across):
        wx = cos_a * al + nx_v * across
        wy = sin_a * al + ny_v * across
        r = math.hypot(wx, wy)
        if r <= 198.0:
            return E_L4
        if r <= 208.0:
            return E_L4 + (E_L3 - E_L4) * ((r - 198.0) / 10.0)
        if r <= 370.0:
            return E_L3
        if r <= 380.0:
            return E_L3 + (E_L2 - E_L3) * ((r - 370.0) / 10.0)
        if r <= 556.0:
            return E_L2
        if r <= 566.0:
            return E_L2 + (E_L1 - E_L2) * ((r - 556.0) / 10.0)
        return E_L1

    prow_base, prow_tip = 120.0, 598.0

    SS = 2
    sc_hi = SC * SS
    crop_x0 = int(OX + 10 * SC)
    crop_y0 = int(OY - 295 * SC)
    crop_x1 = min(BW, int(OX + 625 * SC))
    crop_y1 = min(BH, int(OY + 355 * SC))
    cw_lo, ch_lo = crop_x1 - crop_x0, crop_y1 - crop_y0
    cw_hi, ch_hi = cw_lo * SS, ch_lo * SS
    ox_hi = (OX - crop_x0) * SS
    oy_hi = (OY - crop_y0) * SS

    def prow_pt(al, ac, elev):
        wx = cos_a * al + nx_v * ac
        wy = sin_a * al + ny_v * ac
        return (ox_hi + wx * sc_hi, oy_hi + wy * RY * sc_hi - elev * sc_hi)

    tL0, tR0 = prow_pt(prow_base, -54, E_L4), prow_pt(prow_base, 54, E_L4)
    tL1, tR1 = prow_pt(prow_tip, -11, E_L4 + 5), prow_pt(prow_tip, 11, E_L4 + 5)
    tTip = prow_pt(prow_tip + 20, 0, E_L4 + 8)

    n_samples = 140
    cliff_top_pts = []
    cliff_bot_pts = []
    shadow_bot_pts = []
    for i in range(n_samples + 1):
        f = i / float(n_samples)
        al = prow_base + (prow_tip + 19 - prow_base) * f
        hw = prow_hw(al) if al <= prow_tip else max(0.0, 11.0 * (1.0 - (al - prow_tip) / 20.0))
        el_top = E_L4 + 7.5 * f
        el_ground = terrace_elev_at_world_pt(al, hw + 4.0)
        drop_h = max(0.0, el_top - el_ground)
        flare = 3.0 + drop_h * 0.055 + math.sin(i * 1.4) * 1.8
        cliff_top_pts.append(prow_pt(al, hw, el_top))
        cliff_bot_pts.append(prow_pt(al, hw + flare, el_ground))
        sh_off = 8.0 + drop_h * 0.14
        shadow_bot_pts.append(prow_pt(al, hw + flare + sh_off, el_ground))

    # 1. Grounded stepped drop shadow resting flush on Level 3, Level 2 & Level 1 terraces!
    sh = Image.new('RGBA', (cw_hi, ch_hi), (0, 0, 0, 0))
    ImageDraw.Draw(sh).polygon(cliff_bot_pts + shadow_bot_pts[::-1], fill=(18, 20, 16, 130))
    arr = np.asarray(sh.filter(ImageFilter.GaussianBlur(radius=14)), dtype=np.float32)

    # 2. Pure photographic Mount Mindolluin granite rock (100% pure steep crag — ZERO grassy/sky corners!)
    msw, msh = mtn_src.size
    peak_a = mtn_src.crop((int(msw * 0.220), int(msh * 0.055), int(msw * 0.295), int(msh * 0.165)))
    peak_b = mtn_src.crop((int(msw * 0.228), int(msh * 0.062), int(msw * 0.295), int(msh * 0.165))).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    pa_arr = np.asarray(peak_a.resize((480, 560), Image.Resampling.LANCZOS), dtype=np.float32)
    pb_arr = np.asarray(peak_b.resize((480, 560), Image.Resampling.LANCZOS), dtype=np.float32)
    cliff_tex = np.zeros((560, 840, 3), dtype=np.float32)
    cliff_tex[:, :480] = pa_arr
    blend = smoothstep(0.0, 1.0, np.linspace(0.0, 1.0, 120, dtype=np.float32))[None, :, None]
    cliff_tex[:, 360:480] = pa_arr[:, 360:480] * (1.0 - blend) + pb_arr[:, :120] * blend
    cliff_tex[:, 480:840] = pb_arr[:, 120:]
    lum_c = 0.299 * cliff_tex[:, :, 0] + 0.587 * cliff_tex[:, :, 1] + 0.114 * cliff_tex[:, :, 2]
    lum_soft = np.where(lum_c > 152.0, 152.0 + (lum_c - 152.0) * 0.36, lum_c)
    cliff_tex[:, :, 0] = lum_soft * 1.03 + 6.0
    cliff_tex[:, :, 1] = lum_soft * 1.01 + 5.0
    cliff_tex[:, :, 2] = lum_soft * 0.98 + 4.0

    cliff_poly = cliff_top_pts + cliff_bot_pts[::-1]
    xs = [p[0] for p in cliff_poly]
    ys = [p[1] for p in cliff_poly]
    x0, y0 = max(0, int(min(xs)) - 2), max(0, int(min(ys)) - 2)
    x1, y1 = min(cw_hi, int(max(xs)) + 3), min(ch_hi, int(max(ys)) + 3)
    cm_im = Image.new('L', (x1 - x0, y1 - y0), 0)
    ImageDraw.Draw(cm_im).polygon([(p[0] - x0, p[1] - y0) for p in cliff_poly], fill=255)
    cm = np.asarray(cm_im, dtype=np.float32) / 255.0

    yy_c, xx_c = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    ch_p, cw_p = cliff_tex.shape[:2]
    # EXACT plumb-vertical column lookup from xx_c ONLY (a vertical cliff drops straight down — ZERO tip smearing!)
    top_xs = np.array([p[0] for p in cliff_top_pts], dtype=np.float32)
    top_ys = np.array([p[1] for p in cliff_top_pts], dtype=np.float32)
    bot_ys = np.array([p[1] for p in cliff_bot_pts], dtype=np.float32)
    u_along = np.clip((xx_c - top_xs[0]) / max(1.0, top_xs[-1] - top_xs[0]), 0.0, 1.0)
    y_top_c = np.interp(xx_c, top_xs, top_ys).astype(np.float32)
    y_bot_c = np.interp(xx_c, top_xs, bot_ys).astype(np.float32)
    depth_px = np.maximum(0.0, yy_c - y_top_c)
    span_px = np.maximum(1.0, y_bot_c - y_top_c)
    vf_c = np.clip(depth_px / span_px, 0.0, 1.0)

    tx = np.clip((u_along * (cw_p - 1)).astype(np.int32), 0, cw_p - 1)
    ty = np.clip(((depth_px / (248.0 * sc_hi)) * (ch_p - 1)).astype(np.int32), 0, ch_p - 1)
    rock_col = cliff_tex[ty, tx].copy()

    # Dressed white Gondorian stone cornice apron crowning the jagged rock spur (~23px world height!)
    th_w, tw_w = white_tex.shape[:2]
    masonry_top = white_tex[np.mod((depth_px * 1.15).astype(np.int32), th_w), np.mod((xx_c * 0.65).astype(np.int32), tw_w)].copy()
    masonry_top *= np.array([0.93, 0.92, 0.89], dtype=np.float32)
    pil_p = np.mod((xx_c - x0) * 0.024, 1.0)
    masonry_top = np.where((pil_p < 0.14)[:, :, None], masonry_top * 1.12, np.where((pil_p < 0.20)[:, :, None], masonry_top * 0.78, masonry_top))

    apron_depth = 22.0 * sc_hi + np.sin(xx_c * 0.032) * 4.5 * sc_hi
    is_top_apron = 1.0 - smoothstep(apron_depth - 6.0 * sc_hi, apron_depth + 6.0 * sc_hi, depth_px)

    rock_col *= (1.00 - 0.26 * vf_c)[:, :, None]
    rock_col *= (0.80 + 0.34 * smoothstep(0.08, 0.96, u_along))[:, :, None]
    keel_hi = smoothstep(0.89, 0.99, u_along)
    rock_col *= (1.0 + keel_hi[:, :, None] * 0.22)
    rock_col = rock_col * (1.0 - is_top_apron[:, :, None]) + masonry_top * is_top_apron[:, :, None]
    rock_col *= (1.0 - 0.40 * np.exp(-((depth_px - 8.5 * sc_hi) / (4.5 * sc_hi)) ** 2))[:, :, None]
    foot_ao = smoothstep(0.80, 1.0, vf_c)
    rock_col = rock_col * (1.0 - foot_ao[:, :, None] * 0.42) + np.array([50.0, 52.0, 44.0], dtype=np.float32) * (foot_ao[:, :, None] * 0.24)

    arr[y0:y1, x0:x1] = alpha_over_arr(arr[y0:y1, x0:x1], np.clip(rock_col, 0, 255), cm[:, :, None])

    # 3. Carved White-Stone Arched Machicolation Corbel Frieze under the Promenade Overhang!
    im_p = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    dr = ImageDraw.Draw(im_p)
    for i in range(32):
        f = i / 32.0
        al = prow_base + (prow_tip + 12 - prow_base) * f
        hw = prow_hw(al)
        cp = prow_pt(al, hw, E_L4 + f * 6.5)
        dr.ellipse((cp[0] - 4.2 * sc_hi, cp[1] + 3.2 * sc_hi, cp[0] + 4.2 * sc_hi, cp[1] + 13.5 * sc_hi), fill=(52, 52, 48, 200))
        dr.rectangle((cp[0] - 5.6 * sc_hi, cp[1] + 1.0 * sc_hi, cp[0] - 2.2 * sc_hi, cp[1] + 13.0 * sc_hi), fill=(216, 212, 200, 238))
    dr.line([tR0, tR1, tTip], fill=(108, 106, 98, 240), width=int(7.0 * sc_hi))
    dr.line([(tR0[0], tR0[1] - 2 * SS), (tR1[0], tR1[1] - 2 * SS), (tTip[0], tTip[1] - 2 * SS)], fill=(238, 234, 222, 250), width=int(3.8 * sc_hi))
    arr = np.asarray(im_p, dtype=np.float32)

    # 4. Gleaming Weathered Ivory Gondor Flagstone Promenade Deck + Thick Sculpted Parapets!
    composite_textured_poly(arr, [tL0, tL1, tTip, tR1, tR0], pave_tex,
                            shade_fn=lambda xx, yy: np.array([1.10, 1.09, 1.06], dtype=np.float32), u_scale=0.62, v_scale=0.62)
    tL0_in, tL1_in = prow_pt(prow_base, -44, E_L4), prow_pt(prow_tip, -5.5, E_L4 + 5)
    tR0_in, tR1_in = prow_pt(prow_base, 44, E_L4), prow_pt(prow_tip, 5.5, E_L4 + 5)
    composite_textured_poly(arr, [tL0, tL1, tTip, tL1_in, tL0_in], white_tex, shade_fn=lambda xx, yy: np.array([0.85, 0.85, 0.83], dtype=np.float32), u_scale=0.62, v_scale=0.62)
    composite_textured_poly(arr, [tR0, tR1, tTip, tR1_in, tR0_in], white_tex, shade_fn=lambda xx, yy: np.array([1.06, 1.05, 1.01], dtype=np.float32), u_scale=0.62, v_scale=0.62)

    im_p = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    dr = ImageDraw.Draw(im_p)
    for al in range(int(prow_base) + 24, int(prow_tip), 28):
        hw = prow_hw(al) - 8
        aL = prow_pt(al, -hw, E_L4 + 1 + (al - prow_base) / 480.0 * 5)
        aR = prow_pt(al, hw, E_L4 + 1 + (al - prow_base) / 480.0 * 5)
        dr.line([aL, aR], fill=(144, 140, 128, 120), width=SS)
    dr.line([tL0, tL1, tTip], fill=(116, 114, 106, 235), width=int(5.2 * sc_hi))
    dr.line([(tL0[0], tL0[1] - 2 * SS), (tL1[0], tL1[1] - 2 * SS), (tTip[0], tTip[1] - 2 * SS)], fill=(240, 236, 224, 245), width=int(3.0 * sc_hi))
    dr.line([tR0, tR1, tTip], fill=(108, 106, 98, 235), width=int(5.2 * sc_hi))
    dr.line([(tR0[0], tR0[1] - 2 * SS), (tR1[0], tR1[1] - 2 * SS), (tTip[0], tTip[1] - 2 * SS)], fill=(244, 240, 228, 245), width=int(3.0 * sc_hi))
    arr = np.asarray(im_p, dtype=np.float32)

    # 5. Chunky 3D textured merlons along BOTH edges of the Jutting Prow!
    for al in range(int(prow_base) + 14, int(prow_tip), 23):
        f = (al - prow_base) / 480.0
        hw = prow_hw(al) - 1
        pL = prow_pt(al, -hw, E_L4 + 1 + f * 5)
        pR = prow_pt(al, hw, E_L4 + 1 + f * 5)
        paint_textured_merlon(arr, pL[0], pL[1], 11.5 * sc_hi, 11.5 * sc_hi, 4.2 * sc_hi, white_tex, dark=False, sc_factor=sc_hi)
        paint_textured_merlon(arr, pR[0], pR[1], 12.0 * sc_hi, 12.0 * sc_hi, 4.4 * sc_hi, white_tex, dark=False, sc_factor=sc_hi)

    paint_textured_merlon(arr, tTip[0], tTip[1] + 1 * SS, 15.5 * sc_hi, 14.5 * sc_hi, 5.0 * sc_hi, white_tex, dark=False, sc_factor=sc_hi)
    im_hi = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    ImageDraw.Draw(im_hi).ellipse((tTip[0] - 4.5 * sc_hi, tTip[1] - 20 * sc_hi, tTip[0] + 4.5 * sc_hi, tTip[1] - 11 * sc_hi),
                                  fill=(238, 200, 96, 255), outline=(108, 82, 34, 240), width=SS)

    im_lo = im_hi.resize((cw_lo, ch_lo), Image.Resampling.LANCZOS)
    full = Image.new('RGBA', (BW, BH), (0, 0, 0, 0))
    full.paste(im_lo, (crop_x0, crop_y0))
    full.save(GAME_DIR / 'mt_prow.png', optimize=True)
    print(f'Saved LOTR/game/mt_prow.png ({full.width}x{full.height}, {(GAME_DIR / "mt_prow.png").stat().st_size // 1024} KB)')
    return full


def render_single_wall_segment(sl, white_tex, black_tex, pave_tex):
    """Pre-render ONE DOUBLE-HEIGHT photorealistic curved Minas Tirith wall segment at 2x SUPERSAMPLING."""
    r_in, r_out = sl['rIn'] + 3, sl['rOut'] + 4
    r_wall = (sl['rIn'] + sl['rOut']) * 0.5
    e_bot, e_deck, e_top = sl['eBot'], sl['eDeck'], sl['eTop']
    pad0 = 0.022 if sl.get('join0') else 0.0
    pad1 = 0.022 if sl.get('join1') else 0.0
    a0, a1 = sl['a0'] - pad0, sl['a1'] + pad1
    dark = sl['dark']
    wall_tex = black_tex if dark else white_tex

    sample_pts = []
    for i in range(40):
        a = a0 + (a1 - a0) * (i / 39.0)
        for rr in (r_in - 34, r_out + 45):
            for ee in (e_bot - 14, e_top + 36):
                sample_pts.append((math.cos(a) * rr, math.sin(a) * rr * RY - ee))
    if sl['trebA'] is not None:
        ta = sl['trebA']
        bx_w = math.cos(ta) * (r_wall + 16)
        by_top_w = math.sin(ta) * (r_wall + 16) * RY - e_top
        by_bot_w = math.sin(ta) * (r_wall + 16) * RY - e_bot
        sample_pts += [(bx_w - 55, by_top_w - 40), (bx_w + 55, by_bot_w + 45)]

    wx_min = math.floor(min(p[0] for p in sample_pts)) - 12
    wy_min = math.floor(min(p[1] for p in sample_pts)) - 12
    wx_max = math.ceil(max(p[0] for p in sample_pts)) + 12
    wy_max = math.ceil(max(p[1] for p in sample_pts)) + 12

    SS = 2
    sc_lo = SC
    sc_hi = SC * SS
    cw_lo = max(16, int(math.ceil((wx_max - wx_min) * sc_lo)))
    ch_lo = max(16, int(math.ceil((wy_max - wy_min) * sc_lo)))
    cw_hi, ch_hi = cw_lo * SS, ch_lo * SS
    ox_hi = -wx_min * sc_hi
    oy_hi = -wy_min * sc_hi

    def wlp(r, a, elev):
        return lp(r, a, elev, ox_hi, oy_hi, sc_hi)

    arr = np.zeros((ch_hi, cw_hi, 4), dtype=np.float32)
    north_arcs = clip_arc_intervals(a0, a1, 'north')
    south_arcs = clip_arc_intervals(a0, a1, 'south')

    def draw_walkway_arc(s0, s1):
        steps = max(20, int(round((s1 - s0) * 64)))
        walk_out = [wlp(r_out, s0 + (s1 - s0) * (i / steps), e_top) for i in range(steps + 1)]
        walk_in = [wlp(r_in, s0 + (s1 - s0) * (i / steps), e_top) for i in range(steps, -1, -1)]
        composite_textured_poly(
            arr, walk_out + walk_in, pave_tex,
            shade_fn=lambda xx, yy, d=dark: np.array([0.84, 0.85, 0.89] if d else [1.05, 1.04, 1.00], dtype=np.float32),
            u_scale=0.62, v_scale=0.62, world_off=(wx_min * sc_hi, wy_min * sc_hi)
        )
        im_w = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
        dr = ImageDraw.Draw(im_w)
        dr.line(walk_in, fill=(96, 94, 86, 195) if not dark else (48, 50, 56, 210), width=int(3.0 * sc_hi))
        dr.line(walk_out, fill=(104, 102, 94, 210) if not dark else (52, 54, 60, 220), width=int(4.2 * sc_hi))
        dr.line([(p[0], p[1] - 1.5 * SS) for p in walk_out], fill=(242, 238, 226, 225) if not dark else (158, 160, 164, 215), width=int(2.2 * sc_hi))
        return np.asarray(im_w, dtype=np.float32)

    def draw_endcap(a_cap, is_start):
        south_dot = -math.cos(a_cap) if is_start else math.cos(a_cap)
        if south_dot <= 0.08:
            return
        e_low_in = e_deck
        e_low_out = e_bot if math.sin(a_cap) >= -0.05 else e_deck
        p_ti, p_to = wlp(r_in, a_cap, e_top), wlp(r_out, a_cap, e_top)
        p_bi, p_bo = wlp(r_in, a_cap, e_low_in), wlp(r_out, a_cap, e_low_out)
        sh_f = 0.72 + 0.28 * max(0.0, south_dot)
        composite_textured_poly(
            arr, [p_ti, p_to, p_bo, p_bi], wall_tex,
            shade_fn=lambda xx, yy, s=sh_f: np.array([s, s, s * 1.02], dtype=np.float32),
            u_scale=0.68, v_scale=0.72, world_off=(wx_min * sc_hi, wy_min * sc_hi)
        )

    def draw_merlons_arc(s0, s1, back_side=False):
        n_merlons = max(4, int(round((s1 - s0) * 16.5)))
        for i in range(n_merlons + 1):
            a = s0 + (s1 - s0) * (i / float(n_merlons))
            if sl['trebA'] is not None and abs(ang_diff(a, sl['trebA'])) < 0.058:
                continue
            p = wlp(r_out - 1.5, a, e_top)
            sh_dir = (-5.0 * sc_hi, 7.0 * sc_hi) if back_side else (-5.0 * sc_hi, -3.5 * sc_hi)
            paint_textured_merlon(arr, p[0], p[1], 13.5 * sc_hi, 14.5 * sc_hi, 5.0 * sc_hi,
                                  wall_tex, dark=dark, sc_factor=sc_hi, cast_shadow_dir=sh_dir)

    def draw_interior_stair(a_st):
        """Solid carved stone access staircase with solid masonry carriage block & stone cheek walls!"""
        sa_span = 0.020 * (740.0 / r_in)
        for side_c in (-1, 1):
            a_c = a_st + side_c * sa_span
            p_b0 = wlp(r_in - 30, a_c, e_deck)
            p_b1 = wlp(r_in + 2, a_c, e_deck)
            p_t1 = wlp(r_in + 2, a_c, e_top)
            p_t0 = wlp(r_in - 30, a_c, e_deck + 5)
            composite_textured_poly(
                arr, [p_b0, p_b1, p_t1, p_t0], wall_tex,
                shade_fn=lambda xx, yy, s=side_c: np.array([0.72 if s < 0 else 0.94, 0.72 if s < 0 else 0.93, 0.70 if s < 0 else 0.90], dtype=np.float32),
                u_scale=0.65, v_scale=0.65
            )
        for i in range(9):
            f0, f1 = i / 9.0, (i + 1) / 9.0
            sr0, sr1 = (r_in - 30) + 32 * f0, (r_in - 30) + 32 * f1
            se0, se1 = e_deck + (e_top - e_deck) * f0, e_deck + (e_top - e_deck) * f1
            sb0, sb1 = wlp(sr0, a_st - sa_span, se0), wlp(sr0, a_st + sa_span, se0)
            st1, st0 = wlp(sr0, a_st + sa_span, se1), wlp(sr0, a_st - sa_span, se1)
            su1, su0 = wlp(sr1, a_st + sa_span, se1), wlp(sr1, a_st - sa_span, se1)
            composite_textured_poly(arr, [sb0, sb1, st1, st0], wall_tex, shade_fn=lambda xx, yy: np.array([0.74, 0.74, 0.72], dtype=np.float32), u_scale=0.62, v_scale=0.62)
            composite_textured_poly(arr, [st0, st1, su1, su0], pave_tex, shade_fn=lambda xx, yy: np.array([1.06, 1.05, 1.01], dtype=np.float32), u_scale=0.62, v_scale=0.62)

    # 1. Soft grounded drop shadow outside the tall curved wall!
    sh_im = Image.new('RGBA', (cw_hi, ch_hi), (0, 0, 0, 0))
    steps_all = max(24, int(round((a1 - a0) * 56)))
    sh_out = [wlp(r_out + 24, a0 + (a1 - a0) * (i / steps_all), e_bot) for i in range(steps_all + 1)]
    sh_in = [wlp(r_in - 10, a0 + (a1 - a0) * (i / steps_all), e_deck) for i in range(steps_all, -1, -1)]
    ImageDraw.Draw(sh_im).polygon([(p[0] - 12 * sc_hi, p[1] + 10 * sc_hi) for p in sh_out] + sh_in, fill=(18, 20, 16, 95))
    sh_a = np.asarray(sh_im.filter(ImageFilter.GaussianBlur(radius=10)), dtype=np.float32)
    arr = alpha_over_arr(arr, sh_a[:, :, :3], sh_a[:, :, 3:4] / 255.0)

    # 2. NORTHERN HALF FIRST (sin(a) < 0)
    for s0, s1 in north_arcs:
        draw_merlons_arc(s0, s1, back_side=True)
        arr = draw_walkway_arc(s0, s1)
        render_cylindrical_ashlar_face(
            arr, r_in, s0, s1, e_top, e_deck, wall_tex, dark,
            side='north', ox=ox_hi, oy=oy_hi, sc=sc_hi,
            add_belt_courses=True, add_slits=False, add_machicolations=False
        )

    # 3. Interior stairs on southern walls (drawn behind front outer wall!)
    a_mid = (sl['a0'] + sl['a1']) * 0.5
    if math.sin(a_mid) >= -0.05:
        draw_interior_stair(a_mid)

    # 4. SOUTHERN HALF SECOND (sin(a) >= 0 — FULL DOUBLE-HEIGHT CASTLE FACADE!)
    for s0, s1 in south_arcs:
        arr = draw_walkway_arc(s0, s1)
        render_cylindrical_ashlar_face(
            arr, r_out, s0, s1, e_top, e_bot, wall_tex, dark,
            side='south', ox=ox_hi, oy=oy_hi, sc=sc_hi,
            add_belt_courses=True, add_slits=True, add_machicolations=True
        )

    # 5. Architectural stone end-caps
    draw_endcap(a0, is_start=True)
    draw_endcap(a1, is_start=False)

    # Interior stairs on northern walls (solid stone staircase flush against inner wall!)
    if math.sin(a_mid) < -0.05:
        draw_interior_stair(a_mid)

    # 6. Front-crest chunky 3D textured merlons
    for s0, s1 in south_arcs:
        draw_merlons_arc(s0, s1, back_side=False)

    # 7. Fused 2x-Supersampled DOUBLE-HEIGHT Photorealistic Cylindrical Stone Trebuchet Bastion Drum!
    if sl['trebA'] is not None:
        ta = sl['trebA']
        bx, by_top = wlp(r_wall + 14, ta, e_top)
        e_drum_bot = e_bot if math.sin(ta) >= -0.05 else e_deck
        _, by_bot = wlp(r_wall + 14, ta, e_drum_bot)
        rx_b, ry_b = 38.0 * sc_hi, 25.0 * sc_hi

        bsh_im = Image.new('RGBA', (cw_hi, ch_hi), (0, 0, 0, 0))
        ImageDraw.Draw(bsh_im).ellipse((bx - rx_b * 1.15 - 10 * sc_hi, by_bot - ry_b * 0.65 + 6 * sc_hi,
                                        bx + rx_b * 1.10 - 4 * sc_hi, by_bot + ry_b * 0.95 + 10 * sc_hi), fill=(18, 20, 16, 108))
        bsh_a = np.asarray(bsh_im.filter(ImageFilter.GaussianBlur(radius=9)), dtype=np.float32)
        arr = alpha_over_arr(arr, bsh_a[:, :, :3], bsh_a[:, :, 3:4] / 255.0)

        bm_im = Image.new('L', (cw_hi, ch_hi), 0)
        bd = ImageDraw.Draw(bm_im)
        bd.rectangle((bx - rx_b, by_top, bx + rx_b, by_bot), fill=255)
        bd.ellipse((bx - rx_b, by_bot - ry_b * 0.72, bx + rx_b, by_bot + ry_b * 0.72), fill=255)
        bm = np.asarray(bm_im, dtype=np.float32) / 255.0
        ys_b, xs_b = np.where(bm > 0.01)
        if len(ys_b):
            th_t, tw_t = wall_tex.shape[:2]
            nx_b = np.clip((xs_b - bx) / rx_b, -1.0, 1.0)
            b_ang = np.arcsin(nx_b)
            y_btop_col = by_top + np.cos(b_ang) * ry_b * 0.72
            y_bbot_col = by_bot + np.cos(b_ang) * ry_b * 0.72
            bvf = np.clip((ys_b - y_btop_col) / np.maximum(1.0, y_bbot_col - y_btop_col), 0.0, 1.0)
            bu = (b_ang + 1.6) * (38.0 * 1.38)
            bv = bvf * max(40.0, e_top - e_drum_bot) * 2.25
            bcol = wall_tex[np.mod(bv.astype(np.int32), th_t), np.mod(bu.astype(np.int32), tw_t)].copy()
            bsun = 0.5 + 0.5 * np.cos(b_ang - 0.52)
            bcol[:, 0] *= 0.66 + 0.48 * bsun
            bcol[:, 1] *= 0.67 + 0.45 * bsun
            bcol[:, 2] *= 0.72 + 0.36 * bsun
            c_ph = np.mod(bu * 0.095, 1.0)
            in_cb = (bvf >= 0.03) & (bvf <= 0.19)
            a_db = np.hypot((c_ph - 0.5) * 2.1, (bvf - 0.11) / 0.08)
            bcol *= (1.0 - np.where(in_cb, (1.0 - smoothstep(0.42, 0.86, a_db)) * 0.62, 0.0))[:, None]
            bcol *= (1.0 - 0.35 * np.exp(-((bvf - 0.21) / 0.028) ** 2))[:, None]
            for bmv, bwv in [(0.52, 0.026), (0.80, 0.032)]:
                bcol *= (1.0 + np.exp(-((bvf - bmv) / (bwv * 0.45)) ** 2) * 0.24)[:, None]
                bcol *= (1.0 - np.exp(-((bvf - (bmv + bwv)) / (bwv * 0.55)) ** 2) * 0.36)[:, None]
            in_bs = (bvf >= 0.27) & (bvf <= 0.44) & (np.abs(b_ang) < 0.075)
            bcol = np.where(in_bs[:, None], np.array([22.0, 24.0, 26.0], dtype=np.float32), bcol)
            bg_m = smoothstep(0.66, 1.0, bvf) * 0.46
            bcol = bcol * (1.0 - bg_m[:, None]) + np.array([50.0, 52.0, 42.0] if not dark else [22.0, 24.0, 28.0], dtype=np.float32) * bg_m[:, None]
            arr[ys_b, xs_b] = alpha_over_arr(arr[ys_b, xs_b], np.clip(bcol, 0, 255), bm[ys_b, xs_b, None])

        deck_pts = [(bx + math.cos(k * math.pi / 24) * rx_b, by_top + math.sin(k * math.pi / 24) * ry_b) for k in range(48)]
        composite_textured_poly(arr, deck_pts, pave_tex,
                                shade_fn=lambda xx, yy: np.array([1.06, 1.05, 1.02], dtype=np.float32),
                                u_scale=0.62, v_scale=0.62, world_off=(wx_min * sc_hi, wy_min * sc_hi))
        im_b = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
        dr_b = ImageDraw.Draw(im_b)
        dr_b.ellipse((bx - rx_b, by_top - ry_b, bx + rx_b, by_top + ry_b),
                     outline=(104, 102, 94, 210) if not dark else (50, 52, 58, 220), width=int(2.4 * SS))
        dr_b.ellipse((bx - rx_b + 3 * SS, by_top - ry_b + 2 * SS, bx + rx_b - 3 * SS, by_top + ry_b - 2 * SS),
                     outline=(242, 238, 226, 195), width=int(1.8 * SS))
        dr_b.ellipse((bx - 24 * sc_hi, by_top - 15 * sc_hi, bx + 24 * sc_hi, by_top + 15 * sc_hi), outline=(104, 78, 44, 215), width=int(3.6 * sc_hi))
        dr_b.ellipse((bx - 21 * sc_hi, by_top - 13 * sc_hi, bx + 21 * sc_hi, by_top + 13 * sc_hi), outline=(156, 164, 172, 205), width=int(1.8 * sc_hi))
        dr_b.line([(bx - 16 * sc_hi, by_top), (bx + 16 * sc_hi, by_top)], fill=(104, 78, 44, 190), width=int(2.8 * sc_hi))
        dr_b.line([(bx, by_top - 10 * sc_hi), (bx, by_top + 10 * sc_hi)], fill=(104, 78, 44, 190), width=int(2.8 * sc_hi))
        arr = np.asarray(im_b, dtype=np.float32)

    # 8. Draped Royal Gondor Blue-and-White Heraldic Pennant on key south-facing walls
    if sl.get('banner') and south_arcs:
        sa0, sa1 = south_arcs[0]
        ba = (sa0 + sa1) * 0.5
        if sl['trebA'] is not None and abs(ba - sl['trebA']) < 0.14:
            ba = min(sa1 - 0.08, sl['trebA'] + 0.18) if sl['trebA'] + 0.18 < sa1 - 0.06 else max(sa0 + 0.08, sl['trebA'] - 0.18)
        if sa0 + 0.04 <= ba <= sa1 - 0.04:
            bx_f, by_f = wlp(r_out + 1, ba, e_top - 18)
            im_f = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
            dr_f = ImageDraw.Draw(im_f)
            bw_f, bh_f = 13.5 * sc_hi, 32.0 * sc_hi
            dr_f.polygon([
                (bx_f - bw_f * 0.5 + 2 * SS, by_f + 2 * SS), (bx_f + bw_f * 0.5 + 2 * SS, by_f + 2 * SS),
                (bx_f + bw_f * 0.5 + 2 * SS, by_f + bh_f - 5 * SS), (bx_f + 2 * SS, by_f + bh_f + 2 * SS),
                (bx_f - bw_f * 0.5 + 2 * SS, by_f + bh_f - 5 * SS)
            ], fill=(18, 20, 22, 95))
            dr_f.line([(bx_f - bw_f * 0.5 - 2 * SS, by_f), (bx_f + bw_f * 0.5 + 2 * SS, by_f)], fill=(58, 52, 42, 255), width=int(2.2 * SS))
            dr_f.polygon([
                (bx_f - bw_f * 0.5, by_f), (bx_f + bw_f * 0.5, by_f),
                (bx_f + bw_f * 0.5, by_f + bh_f - 5 * SS), (bx_f, by_f + bh_f), (bx_f - bw_f * 0.5, by_f + bh_f - 5 * SS)
            ], fill=(38, 72, 128, 252), outline=(218, 224, 232, 235), width=SS)
            dr_f.polygon([
                (bx_f, by_f + 2 * SS), (bx_f + bw_f * 0.5 - SS, by_f + 2 * SS),
                (bx_f + bw_f * 0.5 - SS, by_f + bh_f - 6 * SS), (bx_f, by_f + bh_f - 2 * SS)
            ], fill=(230, 234, 240, 248))
            arr = np.asarray(im_f, dtype=np.float32)

    im_hi = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    im_lo = im_hi.resize((cw_lo, ch_lo), Image.Resampling.LANCZOS)

    alpha_lo = np.asarray(im_lo)[:, :, 3]
    ys_a, xs_a = np.where(alpha_lo > 4)
    if not len(ys_a):
        return Image.new('RGBA', (4, 4), (0, 0, 0, 0)), 0, 0, 4, 4
    tx0, ty0 = max(0, int(xs_a.min()) - 2), max(0, int(ys_a.min()) - 2)
    tx1, ty1 = min(cw_lo, int(xs_a.max()) + 3), min(ch_lo, int(ys_a.max()) + 3)
    crop = im_lo.crop((tx0, ty0, tx1, ty1))
    wx = round(wx_min + tx0 / sc_lo, 2)
    wy = round(wy_min + ty0 / sc_lo, 2)
    ww = round((tx1 - tx0) / sc_lo, 2)
    wh = round((ty1 - ty0) / sc_lo, 2)
    return crop, wx, wy, ww, wh


def build_wall_atlas(white_tex, black_tex, pave_tex):
    tiles = []
    for sl in WALL_SLOTS:
        im, wx, wy, ww, wh = render_single_wall_segment(sl, white_tex, black_tex, pave_tex)
        tiles.append((sl['id'], im, wx, wy, ww, wh))

    tiles_sorted = sorted(tiles, key=lambda t: t[1].height, reverse=True)
    atlas_w = 2048
    pad = 6
    cx, cy, row_h = pad, pad, 0
    placements = []
    for wid, im, wx, wy, ww, wh in tiles_sorted:
        if cx + im.width + pad > atlas_w:
            cx = pad
            cy += row_h + pad
            row_h = 0
        placements.append((wid, im, cx, cy, wx, wy, ww, wh))
        cx += im.width + pad
        row_h = max(row_h, im.height)

    atlas_h = cy + row_h + pad
    atlas_im = Image.new('RGBA', (atlas_w, atlas_h), (0, 0, 0, 0))
    meta = {}
    for wid, im, sx, sy, wx, wy, ww, wh in placements:
        atlas_im.paste(im, (sx, sy))
        meta[wid] = {'sx': sx, 'sy': sy, 'sw': im.width, 'sh': im.height, 'wx': wx, 'wy': wy, 'ww': ww, 'wh': wh}

    atlas_im.save(GAME_DIR / 'mt_walls.png', optimize=True)
    js = '/* Auto-generated by LOTR/build_minas_tirith_art.py — 2x-supersampled double-height Minas Tirith wall atlas */\n'
    js += 'const MT_WALL_ATLAS = ' + json.dumps(meta, separators=(',', ':')) + ';\n'
    (GAME_DIR / 'mt_wall_atlas.js').write_text(js, encoding='utf-8')
    print(f'Saved LOTR/game/mt_walls.png ({atlas_w}x{atlas_h}, {(GAME_DIR / "mt_walls.png").stat().st_size // 1024} KB) & mt_wall_atlas.js ({len(meta)} walls)')
    return atlas_im, meta


def main():
    white_tex = make_ashlar_texture(256, dark=False)
    black_tex = make_ashlar_texture(256, dark=True)
    pave_tex = make_flagstone_texture(256)

    Image.fromarray(np.uint8(white_tex)).save(GAME_DIR / 'mt_stone_white.jpg', quality=92, optimize=True)
    Image.fromarray(np.uint8(black_tex)).save(GAME_DIR / 'mt_stone_black.jpg', quality=92, optimize=True)
    Image.fromarray(np.uint8(pave_tex)).save(GAME_DIR / 'mt_pave.jpg', quality=92, optimize=True)

    mtn_src = Image.open(ART_DIR / 'pelennor_base_v3_1796606447261.jpg').convert('RGB')
    base_im = build_mt_base(white_tex, black_tex, pave_tex, mtn_src)
    prow_im = build_mt_prow_stepped(white_tex, pave_tex, mtn_src)
    atlas_im, meta = build_wall_atlas(white_tex, black_tex, pave_tex)

    # Composite live preview DIRECTLY onto world.jpg at MT=(2000, 1070) to verify obtuse mountain fit!
    world_im = Image.open(GAME_DIR / 'world.jpg').convert('RGBA')
    mt_wx, mt_wy = 2000.0, 1070.0
    crop_w0 = (int(mt_wx - 1150), int(mt_wy - 900), int(mt_wx + 1150), int(mt_wy + 820))
    bg_world = world_im.crop(crop_w0)
    pw_lo, ph_lo = int(round((crop_w0[2] - crop_w0[0]) * SC)), int(round((crop_w0[3] - crop_w0[1]) * SC))
    prev = bg_world.resize((pw_lo, ph_lo), Image.Resampling.LANCZOS)
    ox_p = int(round((mt_wx - crop_w0[0]) * SC - OX))
    oy_p = int(round((mt_wy - crop_w0[1]) * SC - OY))

    def paste_mt(im_layer, dx=0, dy=0):
        px, py = ox_p + dx, oy_p + dy
        prev.alpha_composite(im_layer, (px, py))

    paste_mt(base_im)
    preview_order = ['w1_ne', 'w2_ne', 'w3_e', 'w2_e', 'w1_e', 'w3_sw', 'w3_se', 'w2_sw', 'w2_s', 'w2_se', 'w1_sw', 'w1_s', 'w1_se']
    for wid in preview_order:
        r = meta[wid]
        tile = atlas_im.crop((r['sx'], r['sy'], r['sx'] + r['sw'], r['sy'] + r['sh']))
        paste_mt(tile, int(round(OX + r['wx'] * SC)), int(round(OY + r['wy'] * SC)))
    paste_mt(prow_im)
    c_im = Image.open(GAME_DIR / '0.png').convert('RGBA')
    c_w = int(265 * SC); c_h = int(c_w * c_im.height / c_im.width)
    cx, cy = lp(0, 0, E_L4)
    paste_mt(c_im.resize((c_w, c_h), Image.Resampling.LANCZOS), int(cx - c_w * 0.5), int(cy - c_h * 0.78))
    g_im = Image.open(GAME_DIR / '1.png').convert('RGBA')
    g_w = int(218 * SC); g_h = int(g_w * g_im.height / g_im.width)
    gx, gy = lp(752, 0.56, 0)
    paste_mt(g_im.resize((g_w, g_h), Image.Resampling.LANCZOS), int(gx - g_w * 0.5), int(gy - g_h * 0.72))
    t_im = Image.open(GAME_DIR / '2.png').convert('RGBA')
    t_w = int(96 * SC); t_h = int(t_w * t_im.height / t_im.width)
    for tr, ta, te in [(746, 0.73, E_L1), (542, 1.24, E_L2), (358, 1.04, E_L3)]:
        tx, ty = lp(tr, ta, te)
        paste_mt(t_im.resize((t_w, t_h), Image.Resampling.LANCZOS), int(tx - t_w * 0.5), int(ty - t_h * 0.76))

    prev.resize((1380, 1032), Image.Resampling.LANCZOS).convert('RGB').save('LOTR/art-raw/mt_photoreal_preview.jpg', quality=93)
    print('Saved LOTR/art-raw/mt_photoreal_preview.jpg')


if __name__ == '__main__':
    main()
