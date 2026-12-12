"""Build the complete tile-only multi-biome terrain asset suite (NO world.jpg required!):

Outputs in LOTR/game/:
  1. ground_materials.webp  (5x2 = 10 full-color seamless calibrated PBR biome tiles, 3840x1536)
  2. ground_coverage.png    (5x2 normalized partition-of-unity splat masks, 4500x1000 LA PNG)
  3. ground_macro.webp      (1800x1000 crisp multiplicative macro sunlight/shadow/rut/river lightmap, ~320 KB)
  4. ground_mini.webp       (900x500 synthesized full-color overview for minimap & instant pan underfill, ~75 KB)
  5. mt_mindolluin.webp     (standalone tight-cropped 3D granite Mount Mindolluin mountain massif, RGBA WebP)
  6. ground_props.webp      (4x1 chroma-keyed photorealistic boulders, outcrops, ruin rubble & Pelennor scrub)
  7. ground_meta.js         (exact Mount Mindolluin bounds, biome scales & deterministic field prop coordinates)

10 Full-Color Biome Tile Types (5 cols x 2 rows):
  0 (0,0): Sunlit Pelennor Meadow Grass
  1 (1,0): Wild Moorland Tussock & Mossy Scrub
  2 (2,0): Dry Golden Sun-Baked Steppe Grass
  3 (3,0): Muddy Battle Roads & Wagon-Rut Clay
  4 (4,0): Scorched Siege Craters & Charred Ash
  5 (0,1): Alpine Granite Crags & Mountain Scree
  6 (1,1): Osgiliath Ruined Flagstone Quays & Plaza
  7 (2,1): Wet Riverbank Shingle & Pebbles
  8 (3,1): River Anduin Shallow Shoals & Foam
  9 (4,1): Deep Flowing River Anduin Water
"""
import base64
import json
import re
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
GAME = ROOT / "game"
RAW = ROOT / "art-raw"

ATLAS_COLS = 5
ATLAS_ROWS = 2
TILE_SIDE = 768
COV_W, COV_H = 900, 500
MACRO_W, MACRO_H = 2880, 1600
MW, MH = 7200, 4000

# Exact Pelennor Fields road & wagon-track network (world coordinates on 7200x4000).
# Single source of truth shared with LOTR/game/game.js (via ground_meta.js) so:
#  1. build_ground_detail.py cleans blurry painted rut smudges inside road corridors in ground_macro.webp
#  2. makeGroundTile() splats crisp pebbled roadbeds and carves infinite-resolution 3D-lit wheel ruts!
# Format: (id, half_width_world_px, axle_pairs, taper_start, taper_end, control_points)
PELENNOR_ROADS = [
    ("sw_main", 50, 2, 190, 210, [
        [2580, 1480], [2625, 1660], [2550, 1855], [2425, 2030], [2245, 2190],
        [2045, 2350], [1845, 2530], [1675, 2725], [1565, 2890], [1415, 3080],
        [1225, 3250], [1070, 3405], [945, 3530],
    ]),
    ("w_spur", 30, 1, 120, 0, [
        [1560, 2885], [1260, 2995], [910, 3115], [540, 3230], [180, 3325], [0, 3365],
    ]),
    ("sw_fork", 28, 1, 120, 190, [
        [1505, 2955], [1330, 3100], [1145, 3240], [990, 3360],
    ]),
    ("s_main", 42, 2, 200, 210, [
        [2645, 1495], [2710, 1715], [2745, 1955], [2795, 2200], [2865, 2465],
        [2855, 2720], [2885, 2950], [2945, 3160],
    ]),
    ("s_branch", 24, 1, 140, 180, [
        [2745, 1980], [2775, 2215], [2825, 2480], [2800, 2745], [2825, 2965],
    ]),
    ("se_main", 56, 3, 210, 230, [
        [2690, 1500], [2865, 1710], [3065, 1920], [3295, 2135], [3515, 2350],
        [3745, 2585], [3960, 2825], [4155, 3045], [4285, 3230], [4305, 3375],
        [4180, 3505], [3965, 3600],
    ]),
    ("se_fork", 34, 2, 150, 200, [
        [3690, 2540], [3950, 2735], [4180, 2865], [4350, 2935],
    ]),
    ("se_south", 26, 1, 140, 190, [
        [3870, 2755], [3975, 2995], [4015, 3210], [4005, 3330],
    ]),
    ("ese_mid", 26, 1, 190, 230, [
        [2770, 1550], [3085, 1695], [3425, 1805], [3770, 1875], [4115, 1935],
        [4395, 2005], [4565, 2065],
    ]),
    ("ne_main", 46, 2, 200, 220, [
        [2770, 1520], [3090, 1575], [3400, 1465], [3700, 1320], [3995, 1165],
        [4275, 1025], [4515, 905], [4675, 805], [4790, 715],
    ]),
    ("osg_east", 26, 1, 140, 200, [
        [4240, 1075], [4540, 1180], [4840, 1310], [5130, 1420], [5390, 1505],
    ]),
    ("mordor_e", 28, 1, 180, 0, [
        [5960, 2865], [6360, 2970], [6800, 3075], [7200, 3155],
    ]),
]

# (name, sx, sy, target_rgb_sunlit, sat_mul, detail_boost, allow_rot90)
# Calibrated to the warm sunlit upper crests (~1.22x) of each biome's Pelennor palette so
# Canvas2D 'multiply' with 2880x1600 ground_macro.webp reproduces full highlights, foam glints & shadows without clipping!
BIOME_SPECS = [
    ("meadow_grass",  0.21,  0.15,  (196, 182,  86), 1.04, 1.18, True),   # 0
    ("tussock_scrub", 0.24,  0.17,  (146, 144,  68), 1.05, 1.15, True),   # 1
    ("golden_grass",  0.23,  0.16,  (226, 206, 114), 1.04, 1.15, True),   # 2
    ("muddy_road",    0.175, 0.115, (194, 164, 112), 0.94, 1.26, True),   # 3
    ("scorched_ash",  0.20,  0.14,  ( 98,  92,  86), 0.85, 1.24, True),   # 4
    ("granite_crag",  0.24,  0.17,  (186, 182, 172), 0.88, 1.18, True),   # 5
    ("flagstone",     0.21,  0.15,  (202, 194, 172), 0.90, 1.14, False),  # 6
    ("river_shingle", 0.17,  0.12,  (178, 164, 130), 0.92, 1.18, True),   # 7
    ("river_shoals",  0.23,  0.16,  (124, 154, 146), 1.06, 1.18, True),   # 8
    ("river_deep",    0.28,  0.19,  ( 50, 108, 118), 1.12, 1.22, False),  # 9
]


def smooth(low, high, values):
    t = np.clip((values - low) / (high - low + 1e-6), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def periodic_crop(pixels, height, width, border):
    def wrap_axis(a, span):
        result = a[:span].copy()
        weight = smooth(0, 1, np.arange(border) / border).reshape(-1, 1, 1)
        result[:border] = a[span:span + border] * (1.0 - weight) + a[:border] * weight
        return result

    cropped = wrap_axis(pixels, height)
    return wrap_axis(cropped.swapaxes(0, 1), width).swapaxes(0, 1)


def make_fullcolor_tile(src_im: Image.Image, side: int, target_rgb, sat_mul: float,
                        detail_boost: float, allow_rot90: bool, rng: np.random.Generator) -> Image.Image:
    """Create a seamless, illumination-flattened, palette-calibrated full-color RGB PBR tile."""
    pw, ph = src_im.size
    if min(pw, ph) < 920:
        sc = 960.0 / min(pw, ph)
        src_im = src_im.resize((int(round(pw * sc)), int(round(ph * sc))), Image.Resampling.LANCZOS)

    arr = np.asarray(src_im, dtype=np.float32)
    # Remove broad uneven lighting gradients (>55px) while keeping all rich local color & micro-contrast!
    broad = np.asarray(src_im.filter(ImageFilter.GaussianBlur(52)), dtype=np.float32)
    broad_mean = np.mean(broad, axis=(0, 1), keepdims=True)
    flat = arr - (broad - broad_mean) * 0.92

    # Crisp micro-detail clarity boost
    fine_blur = np.asarray(
        Image.fromarray(np.uint8(np.clip(flat, 0, 255))).filter(ImageFilter.GaussianBlur(4.5)),
        dtype=np.float32,
    )
    flat = flat + (flat - fine_blur) * (detail_boost - 1.0)

    # Calibrate saturation & shift mean cleanly to target_rgb (multiplicative ratio preserves natural shadows!)
    lum = 0.299 * flat[:, :, 0:1] + 0.587 * flat[:, :, 1:2] + 0.114 * flat[:, :, 2:3]
    flat = lum + (flat - lum) * sat_mul
    cur_mean = np.maximum(12.0, np.mean(flat, axis=(0, 1), keepdims=True))
    tgt = np.array(target_rgb, dtype=np.float32).reshape(1, 1, 3)
    flat = flat * (tgt / cur_mean)
    flat = np.clip(flat, 0.0, 255.0)

    # Randomized patch quilting + periodic crossfade wrap for 100% seamless zero-repeat tiling
    sh, sw = flat.shape[:2]
    patch_size = min(340, sh - 16, sw - 16)
    overlap = 48
    span = side + overlap
    quilt = np.zeros((span, span, 3), dtype=np.float32)
    step = patch_size - overlap
    for y in range(0, span, step):
        for x in range(0, span, step):
            px = int(rng.integers(0, max(1, sw - patch_size)))
            py = int(rng.integers(0, max(1, sh - patch_size)))
            piece = flat[py:py + patch_size, px:px + patch_size]
            if rng.integers(2):
                piece = piece[:, ::-1]
            if rng.integers(2):
                piece = piece[::-1, :]
            if allow_rot90 and rng.integers(2):
                piece = np.rot90(piece, int(rng.integers(1, 4)))
            target = quilt[y:y + patch_size, x:x + patch_size]
            h, w = target.shape[:2]
            wx = smooth(0, overlap, np.arange(w)) if x else np.ones(w)
            wy = smooth(0, overlap, np.arange(h)) if y else np.ones(h)
            weight = np.minimum(wy[:, None], wx)[..., None]
            target[:] = target * (1.0 - weight) + piece[:h, :w] * weight

    wrapped = periodic_crop(quilt, side, side, overlap)
    # Exact final mean lock to target_rgb so macro lightmap math is exact!
    wm = np.maximum(10.0, np.mean(wrapped, axis=(0, 1), keepdims=True))
    wrapped = np.clip(wrapped * (tgt / wm), 0.0, 255.0)
    return Image.fromarray(np.uint8(wrapped), "RGB")


def make_materials():
    """Build 5x2 (3840x1536) full-color seamless calibrated PBR biome atlas (ground_materials.webp)."""
    pel = Image.open(RAW / "pelennor-ground-materials.jpg").convert("RGB")
    half = pel.width // 2
    sources = [
        pel.crop((4, 4, half - 4, pel.height - 4)),                   # 0: meadow_grass
        Image.open(RAW / "ai_tex_tussock_scrub.jpg").convert("RGB"),  # 1: tussock_scrub
        Image.open(RAW / "ai_tex_golden_grass.jpg").convert("RGB"),   # 2: golden_grass
        pel.crop((half + 4, 4, pel.width - 4, pel.height - 4)),       # 3: muddy_road
        Image.open(RAW / "ai_tex_scorched_ash.jpg").convert("RGB"),   # 4: scorched_ash
        Image.open(RAW / "ai_tex_granite_crag.jpg").convert("RGB"),   # 5: granite_crag
        Image.open(RAW / "ai_tex_pave_flagstone.jpg").convert("RGB"), # 6: flagstone
        Image.open(RAW / "ai_tex_river_shingle.jpg").convert("RGB"),  # 7: river_shingle
        Image.open(RAW / "ai_tex_river_shoals.jpg").convert("RGB"),   # 8: river_shoals
        Image.open(RAW / "ai_tex_river_ripples.jpg").convert("RGB"),  # 9: river_deep
    ]

    atlas = Image.new("RGB", (TILE_SIDE * ATLAS_COLS, TILE_SIDE * ATLAS_ROWS))
    rng = np.random.default_rng(2028)
    actual_means = []
    for idx, (src_im, spec) in enumerate(zip(sources, BIOME_SPECS)):
        name, sx, sy, tgt_rgb, sat_m, det_b, allow_rot = spec
        tile_im = make_fullcolor_tile(src_im, TILE_SIDE, tgt_rgb, sat_m, det_b, allow_rot, rng)
        actual_means.append(np.mean(np.asarray(tile_im, dtype=np.float32), axis=(0, 1)))
        col, row = idx % ATLAS_COLS, idx // ATLAS_COLS
        atlas.paste(tile_im, (col * TILE_SIDE, row * TILE_SIDE))
        print(f"  [{idx}] {name:14s} -> atlas({col},{row}) meanRGB=({actual_means[-1][0]:.0f},{actual_means[-1][1]:.0f},{actual_means[-1][2]:.0f})")

    out_path = GAME / "ground_materials.webp"
    atlas.save(out_path, quality=85, method=6)
    print(f"Saved {out_path} ({atlas.width}x{atlas.height}, {out_path.stat().st_size // 1024} KB)")
    return np.array(actual_means, dtype=np.float32)


def make_macro_fbm(h, w, seed=7731):
    rng = np.random.default_rng(seed)
    acc = np.zeros((h, w), dtype=np.float32)
    for div, wt in ((28, 0.52), (12, 0.30), (5, 0.18)):
        gh, gw = max(3, h // div), max(3, w // div)
        g = rng.normal(0.0, 1.0, (gh, gw)).astype(np.float32)
        up = np.asarray(Image.fromarray(g).resize((w, h), Image.Resampling.BICUBIC), dtype=np.float32)
        acc += up * wt
    return acc


def load_terrain_cells():
    grid_js = (GAME / "terrain_grid.js").read_text()
    cols, rows = map(int, re.search(r"COLS=(\d+),TERRAIN_GRID_ROWS=(\d+)", grid_js).groups())
    encoded = re.search(r'TERRAIN_GRID_B64="([^"]+)"', grid_js).group(1)
    packed = np.frombuffer(base64.b64decode(encoded), dtype=np.uint8)
    return ((packed[:, None] >> (2 * np.arange(4))) & 3).ravel()[:rows * cols].reshape(rows, cols)


def sample_catmull_rom(pts, step=18.0):
    arr = [np.array(p, dtype=np.float64) for p in pts]
    out = []
    for i in range(len(arr) - 1):
        p0 = arr[max(0, i - 1)]
        p1 = arr[i]
        p2 = arr[i + 1]
        p3 = arr[min(len(arr) - 1, i + 2)]
        dist = float(np.linalg.norm(p2 - p1))
        n = max(2, int(np.ceil(dist / step)))
        for k in range(n):
            t = k / n
            t2, t3 = t * t, t * t * t
            pos = 0.5 * (
                (2.0 * p1)
                + (-p0 + p2) * t
                + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
                + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
            )
            out.append(pos)
    out.append(arr[-1])
    return np.array(out, dtype=np.float64)


def build_road_corridor_mask(w, h, width_scale=1.35, blur_px=5.5):
    """Render a smooth [0,1] corridor mask over all PELENNOR_ROADS so ground_macro.webp
    can replace blurry low-res painted rut streaks with clean broad roadbed illumination."""
    mask_im = Image.new("L", (w, h), 0)
    dr = ImageDraw.Draw(mask_im)
    sx, sy = w / MW, h / MH
    for _rid, hw, _pairs, _ts, _te, pts in PELENNOR_ROADS:
        sp = sample_catmull_rom(pts, 18.0)
        line_pts = [(float(p[0] * sx), float(p[1] * sy)) for p in sp]
        rad = max(2, int(round(hw * width_scale * sx)))
        dr.line(line_pts, fill=255, width=rad * 2, joint="curve")
        for x, y in (line_pts[0], line_pts[-1]):
            dr.ellipse((x - rad, y - rad, x + rad, y + rad), fill=255)
    if blur_px > 0:
        mask_im = mask_im.filter(ImageFilter.GaussianBlur(blur_px))
    return np.asarray(mask_im, dtype=np.float32) / 255.0


def build_coverage_and_macro(tile_means: np.ndarray):
    """Build exact partition-of-unity 5x2 splat masks (ground_coverage.png, 900x500/biome) AND
    crisp 2880x1600 multiplicative macro lighting/trench/crater/river lightmap (ground_macro.webp)
    with blurry painted road-rut streaks cleaned inside road corridors for crisp tile-space wheel ruts!"""
    ref_im = Image.open(RAW / "world_painted_backup.jpg").convert("RGB")
    bw, bh = COV_W, COV_H
    sample = ref_im.resize((bw, bh), Image.Resampling.LANCZOS)
    rgb = np.asarray(sample, dtype=np.float32)
    red, green, blue = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]

    lum = 0.299 * red + 0.587 * green + 0.114 * blue
    cmax = np.maximum(np.maximum(red, green), blue)
    cmin = np.minimum(np.minimum(red, green), blue)
    sat = (cmax - cmin) / np.maximum(1.0, cmax)
    warmth = green - blue
    clay = (red - green) / np.maximum(6.0, warmth + 4.0)

    cells = load_terrain_cells()

    def up_mask(cond, blur_r):
        m = Image.fromarray(np.uint8(cond) * 255).resize((bw, bh), Image.Resampling.BILINEAR)
        if blur_r > 0:
            m = m.filter(ImageFilter.GaussianBlur(blur_r))
        return np.asarray(m, dtype=np.float32) / 255.0

    # Pixel-accurate ragged River Anduin shoreline: combine dilated nav-grid river corridor
    # with exact cool blue-teal river RGB signature (water b-r ~ +32 vs wet shingle bank b-r ~ -42!)
    nav_water_im = Image.fromarray(np.uint8(cells == 1) * 255)
    river_corridor = np.asarray(
        nav_water_im.filter(ImageFilter.MaxFilter(5)).resize((bw, bh), Image.Resampling.BILINEAR)
        .filter(ImageFilter.GaussianBlur(1.0)),
        dtype=np.float32,
    ) / 255.0
    river_core = np.asarray(
        nav_water_im.filter(ImageFilter.MinFilter(3)).resize((bw, bh), Image.Resampling.BILINEAR)
        .filter(ImageFilter.GaussianBlur(0.8)),
        dtype=np.float32,
    ) / 255.0
    water_color = smooth(-6.0, 14.0, blue - red)
    is_water = np.clip(np.maximum(river_core, river_corridor * water_color), 0.0, 1.0)
    is_cliff = up_mask(cells == 2, 1.6)
    water_im = Image.fromarray(np.uint8(np.clip(is_water * 255.0, 0, 255)))
    water_inner = np.asarray(water_im.filter(ImageFilter.GaussianBlur(5.0)), dtype=np.float32) / 255.0
    water_shore = np.asarray(water_im.filter(ImageFilter.GaussianBlur(9.5)), dtype=np.float32) / 255.0
    is_land = np.clip(1.0 - is_water - is_cliff, 0.0, 1.0)

    yy, xx = np.mgrid[0:bh, 0:bw].astype(np.float32)
    wx = xx * (MW / bw)
    wy = yy * (MH / bh)
    yn = wy / MH
    river_x = 6480.0 - 1520.0 * yn + 175.0 * np.sin(yn * np.pi * 2.1 + 0.3) - 70.0 * np.sin(yn * np.pi * 4.1)
    bank_dist = np.abs(wx - river_x)
    east_bank = smooth(0.0, 260.0, wx - river_x)
    mt_dist = np.hypot(wx - 2000.0, wy - 1070.0)

    # --- 8 & 9: River Anduin Shallow Shoals vs Deep Flowing Channel ---
    w_water_total = smooth(0.16, 0.72, is_water)
    deep_core = smooth(0.62, 0.96, water_inner) * smooth(104.0, 54.0, lum)
    deep_frac = np.clip(deep_core * 1.15, 0.0, 1.0)
    w_river_deep = w_water_total * deep_frac
    w_river_shoals = w_water_total * (1.0 - deep_frac)

    # --- 6: Osgiliath Ruined Flagstone Quays & Minas Tirith Paved Stone Apron ---
    osg_zone = smooth(1260, 1620, wy) * (1.0 - smooth(2940, 3340, wy)) * (1.0 - smooth(380, 660, bank_dist))
    osg_stone = osg_zone * smooth(34.0, 18.0, warmth) * smooth(0.38, 0.22, sat) * smooth(74, 108, lum)
    mt_apron = (1.0 - smooth(720, 1060, mt_dist)) * smooth(134, 162, lum) * smooth(0.38, 0.24, sat)
    w_pave = is_land * np.clip(np.maximum(osg_stone * 1.25, mt_apron), 0.0, 1.0)

    # --- 7: Wet Riverbank Shingle & Pebbles ---
    shore_ring = np.clip(water_shore * 2.85, 0.0, 1.0) * (1.0 - w_water_total) * is_land
    w_shingle = shore_ring * (1.0 - w_pave * 0.88) * smooth(0.08, 0.44, shore_ring)

    # --- 5: Alpine Granite Crags & Mountain Scree ---
    foothill = up_mask(cells == 2, 6.8) * smooth(0.36, 0.18, sat) * is_land
    w_rock = np.clip(is_cliff + foothill * 0.88 * (1.0 - w_pave) * (1.0 - w_water_total), 0.0, 1.0)

    # --- 4: Scorched Siege Craters & Charred Ash ---
    scorch_lum = smooth(92.0, 50.0, lum)
    scorch_char = smooth(0.42, 0.16, sat) * 0.65 + 0.35
    w_scorch = is_land * scorch_lum * scorch_char * (1.0 - w_pave * 0.8) * (1.0 - w_rock * 0.8) * (1.0 - w_shingle * 0.6)

    # --- 3: Muddy Battle Roads & Wagon-Rut Clay ---
    nearby_green = np.asarray(sample.getchannel("G").filter(ImageFilter.GaussianBlur(3.2)), dtype=np.float32)
    ruts = smooth(4.0, 18.0, nearby_green - green) * smooth(0.18, 0.31, clay)
    earth_raw = np.maximum(smooth(0.24, 0.44, clay), ruts) * smooth(6.0, 24.0, warmth)
    w_road = is_land * earth_raw * (1.0 - w_pave) * (1.0 - w_rock) * (1.0 - w_shingle * 0.65) * (1.0 - w_scorch * 0.65)

    # --- 0, 1, 2: Sunlit Meadow Grass / Wild Tussock Scrub / Dry Golden Sun-Baked Steppe ---
    special_sum = np.clip(w_water_total + w_pave + w_shingle + w_rock + w_scorch + w_road, 0.0, 1.0)
    grass_avail = np.clip(1.0 - special_sum, 0.0, 1.0)
    macro_n = make_macro_fbm(bh, bw, seed=7731)
    macro_g = make_macro_fbm(bh, bw, seed=9143)

    # Dry golden sunlit highland grass: bright warm sunlit ridges (NW hills + sunlit western plains!)
    golden_score = smooth(122.0, 158.0, lum) * 0.72 + smooth(-0.05, 0.65, macro_g) * 0.44 - east_bank * 0.55
    golden_frac = smooth(0.32, 0.70, golden_score)

    # Coarse dark mossy tussock scrub: shaded hollows, trench berms, organic patches & Mordor east bank!
    tussock_score = smooth(136.0, 96.0, lum) * 0.56 + east_bank * 0.40 + smooth(-0.32, 0.55, macro_n) * 0.48 - 0.10
    tussock_frac = smooth(0.34, 0.74, tussock_score) * (1.0 - golden_frac * 0.85)

    meadow_frac = np.clip(1.0 - golden_frac - tussock_frac, 0.0, 1.0)
    gsum = np.maximum(1e-6, golden_frac + tussock_frac + meadow_frac)
    w_meadow = grass_avail * (meadow_frac / gsum)
    w_tussock = grass_avail * (tussock_frac / gsum)
    w_golden = grass_avail * (golden_frac / gsum)

    # STRICT PARTITION OF UNITY: every pixel sums to EXACTLY 1.000 across all 10 biomes!
    weights = [w_meadow, w_tussock, w_golden, w_road, w_scorch, w_rock, w_pave, w_shingle, w_river_shoals, w_river_deep]
    total = np.zeros((bh, bw), dtype=np.float32)
    for w in weights:
        total += w
    # Any tiny rounding gap falls cleanly into meadow_grass so sum === 1.000 everywhere (ZERO transparent leaks!)
    weights[0] += np.maximum(0.0, 1.0 - total)
    total = np.maximum(1e-6, sum(weights))
    weights = [w / total for w in weights]

    # Quantize masks to uint8 ensuring exact row sum == 255 at every pixel (eliminates rounding cracks!)
    q_weights = [np.floor(w * 255.0).astype(np.int32) for w in weights]
    q_rem = 255 - sum(q_weights)
    # Assign remainder pixels to the highest-weight biome at each pixel
    stacked = np.stack(weights, axis=0)
    dom = np.argmax(stacked, axis=0)
    for idx in range(len(weights)):
        q_weights[idx] = np.clip(q_weights[idx] + np.where(dom == idx, q_rem, 0), 0, 255).astype(np.uint8)

    cov = Image.new("LA", (bw * ATLAS_COLS, bh * ATLAS_ROWS))
    for idx, qw in enumerate(q_weights):
        alpha = Image.fromarray(qw)
        sec = Image.new("LA", (bw, bh), (255, 0))
        sec.putalpha(alpha)
        col, row = idx % ATLAS_COLS, idx // ATLAS_COLS
        cov.paste(sec, (col * bw, row * bh))
        print(f"  Biome [{idx}] {BIOME_SPECS[idx][0]:14s}: avg coverage = {float(np.mean(qw) / 255.0 * 100.0):5.1f}%")

    cov_path = GAME / "ground_coverage.png"
    cov.save(cov_path, optimize=True)
    print(f"Saved {cov_path} ({cov.width}x{cov.height}, {cov_path.stat().st_size // 1024} KB)")

    # ---- BUILD CRISP 2880x1600 MULTIPLICATIVE MACRO LIGHTMAP (ground_macro.webp) ----
    # Exact average tile RGB from quantized uint8 masks (matching Canvas2D splat identically!),
    # upsampled BILINEAR to 2880x1600 so macro lighting registers pixel-cleanly across biome edges!
    splat_avg_cov = np.zeros((bh, bw, 3), dtype=np.float32)
    for idx, qw in enumerate(q_weights):
        splat_avg_cov += (qw.astype(np.float32) / 255.0)[:, :, None] * tile_means[idx][None, None, :]
    splat_avg_macro = np.stack([
        np.asarray(Image.fromarray(splat_avg_cov[:, :, ch]).resize((MACRO_W, MACRO_H), Image.Resampling.BILINEAR), dtype=np.float32)
        for ch in range(3)
    ], axis=-1)

    # Crisp 2880x1600 target (2.5 world px/texel) + UnsharpMask preserves blast craters,
    # 3D trench embankments, hill contours & River Anduin shore foam; inside the Pelennor road
    # corridors we smoothly suppress the old blurry painted rut streaks so our infinite-resolution
    # 3D-lit sculpted wheel ruts in makeGroundTile() sit over a clean, warm, un-ghosted roadbed!
    target_sharp_im = ref_im.resize((MACRO_W, MACRO_H), Image.Resampling.LANCZOS).filter(
        ImageFilter.UnsharpMask(radius=1.2, percent=48, threshold=2)
    )
    target_broad_im = target_sharp_im.filter(ImageFilter.GaussianBlur(17.0))
    road_corr = build_road_corridor_mask(MACRO_W, MACRO_H, width_scale=1.32, blur_px=6.5)
    # Keep dark scorched craters crisp even right beside/overlapping the SE road!
    sharp_arr = np.asarray(target_sharp_im, dtype=np.float32)
    broad_arr = np.asarray(target_broad_im, dtype=np.float32)
    sharp_lum = 0.299 * sharp_arr[:, :, 0] + 0.587 * sharp_arr[:, :, 1] + 0.114 * sharp_arr[:, :, 2]
    # Protect deep black scorch cores (lum < 62) from being washed out while smoothing muddy road ruts (lum 75..155)
    crater_keep = smooth(76.0, 50.0, sharp_lum) * 0.72
    deghost_w = np.clip(road_corr * (1.0 - crater_keep) * 0.88, 0.0, 0.90)[:, :, None]
    # Lift cleaned roadbed envelope slightly (~4%) so carved multiply ruts + sunlit clay rims pop with full dynamic range!
    target_macro = sharp_arr * (1.0 - deghost_w) + (broad_arr * 1.04) * deghost_w

    raw_ratio = target_macro / np.maximum(20.0, splat_avg_macro)
    clip_pct = float(np.mean(raw_ratio > 1.0) * 100.0)
    ratio_macro = np.clip(raw_ratio, 0.16, 1.0)
    macro_im = Image.fromarray(np.uint8(np.clip(ratio_macro * 255.0, 0, 255)), "RGB")
    macro_path = GAME / "ground_macro.webp"
    macro_im.save(macro_path, quality=83, method=6)
    print(f"Saved {macro_path} ({macro_im.width}x{macro_im.height}, {macro_path.stat().st_size // 1024} KB, highlight_clip={clip_pct:.2f}%)")

    ratio_cov = np.asarray(macro_im.resize((bw, bh), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0
    return weights, ratio_cov


def build_mindolluin_ridge():
    """Extract & super-sharpen Mount Mindolluin as a tight-cropped standalone 3D granite ridge sprite
    (mt_mindolluin.webp) so zero 7200x4000 world.jpg is needed for the mountain peaks!"""
    ref_im = Image.open(RAW / "world_painted_backup.jpg").convert("RGB")
    cells = load_terrain_cells()
    # Tight world bounding box enclosing all Mount Mindolluin peaks, ridges, and immediate cast cliff shadows
    wx0, wy0, wx1, wy1 = 360, 0, 3620, 1780
    ww, wh = wx1 - wx0, wy1 - wy0
    crop_rgb = ref_im.crop((wx0, wy0, wx1, wy1))

    # Output at crisp 0.62x world scale (~2020 x 1104) with photorealistic granite crag micro-detail baked in!
    out_w, out_h = int(round(ww * 0.62)), int(round(wh * 0.62))
    crop_rs = crop_rgb.resize((out_w, out_h), Image.Resampling.LANCZOS)
    arr = np.asarray(crop_rs, dtype=np.float32)

    # Blend photorealistic granite crag high-pass relief onto the mountain faces for ultra-crisp 3D rock grain!
    gran = Image.open(RAW / "ai_tex_granite_crag.jpg").convert("RGB")
    g_arr = np.asarray(gran, dtype=np.float32)
    g_blur = np.asarray(gran.filter(ImageFilter.GaussianBlur(14)), dtype=np.float32)
    g_rel = np.clip(128.0 + (g_arr - g_blur) * 1.45, 0, 255) / 255.0
    gh, gw = g_rel.shape[:2]
    ys = np.arange(out_h, dtype=np.int32)
    xs = np.arange(out_w, dtype=np.int32)
    tex = g_rel[np.mod(ys * 2, gh)[:, None], np.mod(xs * 2, gw)[None, :]]
    norm_a = arr / 255.0
    ov = np.where(norm_a < 0.5, 2.0 * norm_a * tex, 1.0 - 2.0 * (1.0 - norm_a) * (1.0 - tex))
    arr = (norm_a * 0.52 + ov * 0.48) * 255.0

    # Build clean feathered alpha mask around Mount Mindolluin cliffs + rocky skirt + cast cliff shadow
    m_full = Image.fromarray(np.uint8(cells == 2) * 255).resize((MW, MH), Image.Resampling.BILINEAR)
    m_crop = m_full.crop((wx0, wy0, wx1, wy1)).resize((out_w, out_h), Image.Resampling.BILINEAR)
    # Dilate slightly to include the painted sunlit rock footings & jagged cast shadow fringe
    m_dil = m_crop.filter(ImageFilter.MaxFilter(25)).filter(ImageFilter.MaxFilter(25))
    m_soft = np.asarray(m_dil.filter(ImageFilter.GaussianBlur(18)), dtype=np.float32) / 255.0
    # Fade smoothly to 0 along the southern/eastern/western crop edges (keep top edge y=0 solid!)
    yy, xx = np.mgrid[0:out_h, 0:out_w].astype(np.float32)
    edge_fade = smooth(0, 48, xx) * smooth(out_w, out_w - 48, xx) * smooth(out_h, out_h - 48, yy)
    alpha = np.clip(smooth(0.12, 0.78, m_soft) * edge_fade, 0.0, 1.0)

    # Crisp unsharp relief on the rock ridges
    rgb_im = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), "RGB").filter(
        ImageFilter.UnsharpMask(radius=1.4, percent=42, threshold=2)
    )
    rgba = np.dstack([np.asarray(rgb_im, dtype=np.uint8), np.uint8(alpha * 255.0)])
    out_im = Image.fromarray(rgba, "RGBA")
    out_path = GAME / "mt_mindolluin.webp"
    out_im.save(out_path, quality=86, method=6)
    print(f"Saved {out_path} ({out_im.width}x{out_im.height}, {out_path.stat().st_size // 1024} KB)")
    return {"wx": wx0, "wy": wy0, "ww": ww, "wh": wh}


def chroma_key_prop(im_rgb: Image.Image, keep_olive_plants=False) -> Image.Image:
    """Studio Vlahos chroma-key for pure #00FF00 green screen (preserves natural mossy/olive plant greens!)."""
    arr = np.asarray(im_rgb.convert("RGB"), dtype=np.float32) / 255.0
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    rb_max = np.maximum(r, b)
    g_ex = g - rb_max
    # Pure chroma-screen green has huge g > 0.62 & g_ex > 0.30, whereas olive moss/bushes have g < 0.55 & g_ex < 0.18!
    lo = 0.20 if keep_olive_plants else 0.11
    hi = 0.42 if keep_olive_plants else 0.30
    t = np.clip((g_ex - lo) / (hi - lo), 0.0, 1.0)
    alpha = 1.0 - (t * t * (3.0 - 2.0 * t))
    alpha = np.where((g > 0.65) & (g_ex > 0.32), 0.0, alpha)
    # Despill ONLY on semi-transparent fringe & pure chroma spill (protecting interior olive bush foliage!)
    edge = (alpha > 0.02) & (alpha < 0.98)
    spill = np.maximum(0.0, g - rb_max - (0.08 if keep_olive_plants else 0.01))
    g_clean = np.where(edge | (g_ex > 0.18), g - spill * 0.92, g)
    alpha = np.where(alpha < 0.05, 0.0, alpha)
    rgba = np.zeros((arr.shape[0], arr.shape[1], 4), dtype=np.uint8)
    rgba[:, :, 0] = np.uint8(np.clip(r * 255.0, 0, 255))
    rgba[:, :, 1] = np.uint8(np.clip(g_clean * 255.0, 0, 255))
    rgba[:, :, 2] = np.uint8(np.clip(b * 255.0, 0, 255))
    rgba[:, :, 3] = np.uint8(np.clip(alpha * 255.0, 0, 255))
    return Image.fromarray(rgba, "RGBA")


def build_props_and_placements(weights):
    """Chroma-key 4 photorealistic Pelennor field props into ground_props.webp (4x1 = 1024x256)
    and generate curated deterministic placements across Pelennor, Osgiliath & Mordor East Bank."""
    raw = Image.open(RAW / "ai_pelennor_props_raw.jpg").convert("RGB")
    hw, hh = raw.width // 2, raw.height // 2
    quads = [
        (raw.crop((0, 0, hw, hh)), False),       # 0: limestone boulder cluster
        (raw.crop((hw, 0, raw.width, hh)), False),# 1: low fractured granite outcrop
        (raw.crop((0, hh, hw, raw.height)), False),# 2: broken Gondorian ruin stones
        (raw.crop((hw, hh, raw.width, raw.height)), True), # 3: Pelennor scrub bush & reeds
    ]
    cell = 256
    sheet = Image.new("RGBA", (cell * 4, cell), (0, 0, 0, 0))
    for i, (qim, is_plant) in enumerate(quads):
        keyed = chroma_key_prop(qim, keep_olive_plants=is_plant)
        # Warm-grade stone props slightly so they sit naturally in Pelennor golden sunlight!
        if not is_plant:
            ka = np.asarray(keyed, dtype=np.float32)
            ka[:, :, 0] = np.clip(ka[:, :, 0] * 1.04, 0, 255)
            ka[:, :, 1] = np.clip(ka[:, :, 1] * 1.00, 0, 255)
            ka[:, :, 2] = np.clip(ka[:, :, 2] * 0.89, 0, 255)
            keyed = Image.fromarray(np.uint8(ka), "RGBA")
        a = np.asarray(keyed)[:, :, 3]
        ys, xs = np.where(a > 16)
        x0, y0, x1, y1 = max(0, int(xs.min()) - 4), max(0, int(ys.min()) - 4), min(keyed.width, int(xs.max()) + 5), min(keyed.height, int(ys.max()) + 5)
        tight = keyed.crop((x0, y0, x1, y1))
        sc = min((cell - 16) / tight.width, (cell - 16) / tight.height)
        nw, nh = max(8, int(round(tight.width * sc))), max(8, int(round(tight.height * sc)))
        rs = tight.resize((nw, nh), Image.Resampling.LANCZOS)
        sheet.alpha_composite(rs, (i * cell + (cell - nw) // 2, cell - nh - 8))

    prop_path = GAME / "ground_props.webp"
    sheet.save(prop_path, quality=88, method=6)
    print(f"Saved {prop_path} ({sheet.width}x{sheet.height}, {prop_path.stat().st_size // 1024} KB)")

    # Save quick QC preview of chroma-keyed props on Pelennor olive grass
    qc = Image.new("RGBA", sheet.size, (124, 130, 66, 255))
    qc.alpha_composite(sheet)
    qc.convert("RGB").save(RAW / "qc_ground_props.jpg", quality=92)

    # Curated deterministic placements matching natural Pelennor rock outcrops, Osgiliath ruin rubble & scrub tufts
    # Avoids Minas Tirith city amphitheatre, River Anduin water, roads & spawn points!
    cells = load_terrain_cells()
    w_road = weights[3]
    w_scorch = weights[4]
    w_pave = weights[6]
    w_shingle = weights[7]
    rng = np.random.default_rng(4096)
    props = []

    def is_clear(x, y, min_dist=200):
        if x < 140 or x > MW - 140 or y < 140 or y > MH - 140:
            return False
        if np.hypot((x - 2000) / 1.05, (y - 1070) / 0.78) < 920:
            return False
        gc = int(np.clip(x / 25, 0, cells.shape[1] - 1))
        gr = int(np.clip(y / 25, 0, cells.shape[0] - 1))
        if cells[gr, gc] != 0:
            return False
        mx = int(np.clip(x / MW * COV_W, 0, COV_W - 1))
        my = int(np.clip(y / MH * COV_H, 0, COV_H - 1))
        if w_road[my, mx] > 0.30 or w_scorch[my, mx] > 0.12:
            return False
        for px, py, _, _, _ in props:
            if np.hypot(x - px, y - py) < min_dist:
                return False
        return True

    # 1. Iconic weathered boulder clusters across western, southern & northern Pelennor (matching painted outcrops!)
    seeded_boulders = [
        (680, 1420, 0, 118), (940, 1890, 1, 134), (560, 2410, 0, 112), (1680, 2320, 1, 128),
        (2280, 2410, 0, 108), (3180, 2310, 1, 116), (3440, 1660, 0, 110), (3920, 1520, 1, 122),
        (4180, 3260, 0, 116), (2620, 3680, 1, 132), (1240, 3490, 0, 120), (410, 2940, 1, 126),
        (4820, 820, 0, 114), (4240, 620, 1, 128), (6420, 1340, 0, 122), (6680, 2480, 1, 130),
        (6260, 3420, 0, 118), (5840, 3580, 1, 124), (3560, 3640, 0, 112), (760, 3620, 1, 118),
    ]
    for x, y, kind, sz in seeded_boulders:
        if is_clear(x, y, 160):
            props.append([int(x), int(y), kind, int(sz), int(rng.integers(2))])

    # 2. Broken Gondorian ruin stone piles scattered near Osgiliath quays & outer Minas Tirith causeway
    seeded_ruins = [
        (4920, 1960, 2, 108), (5180, 2580, 2, 112), (4760, 2720, 2, 102), (5940, 1880, 2, 106),
        (5860, 2680, 2, 114), (5460, 1460, 2, 104), (4640, 1620, 2, 98), (3080, 1980, 2, 96),
        (5740, 3120, 2, 106), (4880, 3040, 2, 102),
    ]
    for x, y, kind, sz in seeded_ruins:
        if is_clear(x, y, 150):
            props.append([int(x), int(y), kind, int(sz), int(rng.integers(2))])

    # 3. Natural Pelennor scrub bushes & reed tufts along hillsides, trenches & Mordor east bank!
    for _ in range(240):
        if len(props) >= 54:
            break
        x = float(rng.uniform(180, MW - 180))
        y = float(rng.uniform(180, MH - 180))
        if not is_clear(x, y, 340):
            continue
        mx = int(np.clip(x / MW * COV_W, 0, COV_W - 1))
        my = int(np.clip(y / MH * COV_H, 0, COV_H - 1))
        # Prefer scrub tufts near shoreline shingle, eastern bank, or grassy field scatter
        kind = 3 if (w_shingle[my, mx] > 0.15 or rng.random() < 0.68) else int(rng.integers(0, 2))
        sz = int(rng.integers(82, 122))
        props.append([int(x), int(y), kind, sz, int(rng.integers(2))])

    print(f"Curated {len(props)} deterministic Pelennor/Osgiliath field props")
    return props


def build_mini_and_preview(weights, macro_ratio, mindolluin_meta):
    """Synthesize silky-smooth 720x400 ground_mini.webp (~45 KB, for minimap & zero-flash pan underfill)
    directly from pre-filtered 10 full-color biome tiles * macro lightmap + Mount Mindolluin ridge!"""
    mats_im = Image.open(GAME / "ground_materials.webp").convert("RGB")
    bw, bh = COV_W, COV_H
    xs = np.arange(bw, dtype=np.float32) * (MW / bw)
    ys = np.arange(bh, dtype=np.float32) * (MH / bh)

    splat = np.zeros((bh, bw, 3), dtype=np.float32)
    for idx, spec in enumerate(BIOME_SPECS):
        col, row = idx % ATLAS_COLS, idx // ATLAS_COLS
        # Pre-filter tile to 96x96 (exact anti-aliased mip level for 720x400!) so zero high-freq grass sparkle!
        tile_crop = mats_im.crop((col * TILE_SIDE, row * TILE_SIDE, (col + 1) * TILE_SIDE, (row + 1) * TILE_SIDE))
        mat_lo = np.asarray(tile_crop.resize((96, 96), Image.Resampling.LANCZOS), dtype=np.float32)
        _, sx, sy, *_ = spec
        # Scale UV cleanly into the 96x96 pre-filtered mip tile
        mip_scale = 96.0 / TILE_SIDE
        ux = np.mod((xs / sx) * mip_scale, 96.0)
        vy = np.mod((ys / sy) * mip_scale, 96.0)
        ix0 = np.floor(ux).astype(np.int32); iy0 = np.floor(vy).astype(np.int32)
        ix1 = (ix0 + 1) % 96; iy1 = (iy0 + 1) % 96
        fx = (ux - ix0)[None, :, None]; fy = (vy - iy0)[:, None, None]
        tex = (
            mat_lo[iy0[:, None], ix0[None, :]] * (1.0 - fx) * (1.0 - fy) +
            mat_lo[iy0[:, None], ix1[None, :]] * fx * (1.0 - fy) +
            mat_lo[iy1[:, None], ix0[None, :]] * (1.0 - fx) * fy +
            mat_lo[iy1[:, None], ix1[None, :]] * fx * fy
        )
        splat += weights[idx][:, :, None] * tex

    comp = np.clip(splat * macro_ratio, 0, 255)
    mini_im = Image.fromarray(np.uint8(comp), "RGB").convert("RGBA")

    # Crisp Pelennor wagon-rut strokes on ground_mini.webp so minimap & pan-underfill match live tiles!
    rut_ov = Image.new("RGBA", (bw, bh), (0, 0, 0, 0))
    rdr = ImageDraw.Draw(rut_ov)
    msx, msy = bw / MW, bh / MH
    for _rid, hw, pairs, _ts, _te, pts in PELENNOR_ROADS:
        sp = sample_catmull_rom(pts, 20.0)
        # Compute unit normals along spline
        tang = np.zeros_like(sp)
        tang[1:-1] = sp[2:] - sp[:-2]
        tang[0] = sp[1] - sp[0]
        tang[-1] = sp[-1] - sp[-2]
        tlen = np.maximum(1e-6, np.hypot(tang[:, 0], tang[:, 1]))[:, None]
        tang /= tlen
        norm = np.stack([-tang[:, 1], tang[:, 0]], axis=-1)
        offsets = [-12.0, 12.0] if pairs == 1 else ([-19.0, 6.0, 22.0] if pairs == 2 else [-26.0, 2.0, 27.0])
        for off in offsets:
            rpts = [((p[0] + n[0] * off) * msx, (p[1] + n[1] * off) * msy) for p, n in zip(sp, norm)]
            rdr.line(rpts, fill=(68, 50, 28, 52), width=1)
    mini_im.alpha_composite(rut_ov)

    # Composite Mount Mindolluin ridge directly onto ground_mini.webp so minimap shows the peaks!
    mtn = Image.open(GAME / "mt_mindolluin.webp").convert("RGBA")
    mx = int(round(mindolluin_meta["wx"] / MW * bw))
    my = int(round(mindolluin_meta["wy"] / MH * bh))
    mw_p = int(round(mindolluin_meta["ww"] / MW * bw))
    mh_p = int(round(mindolluin_meta["wh"] / MH * bh))
    mini_im.alpha_composite(mtn.resize((mw_p, mh_p), Image.Resampling.LANCZOS), (mx, my))

    out_mini = GAME / "ground_mini.webp"
    mini_im.convert("RGB").save(out_mini, quality=84, method=6)
    mini_im.convert("RGB").save(RAW / "qc_tile_only_overview.jpg", quality=92)
    print(f"Saved {out_mini} ({mini_im.width}x{mini_im.height}, {out_mini.stat().st_size // 1024} KB) & qc_tile_only_overview.jpg")


def write_ground_meta(mindolluin_meta, props):
    scales = [[s[1], s[2]] for s in BIOME_SPECS]
    roads_export = [
        {"id": r[0], "hw": r[1], "pairs": r[2], "ts": r[3], "te": r[4], "pts": r[5]}
        for r in PELENNOR_ROADS
    ]
    js = (
        "/* Auto-generated by LOTR/build_ground_detail.py — 10-biome tile-only terrain metadata (zero world.jpg!) */\n"
        f"const GROUND_ATLAS_COLS = {ATLAS_COLS}, GROUND_ATLAS_ROWS = {ATLAS_ROWS};\n"
        f"const GROUND_BIOME_SCALES = {json.dumps(scales)};\n"
        f"const MT_MINDOLLUIN_META = {json.dumps(mindolluin_meta)};\n"
        f"const GROUND_PROPS = {json.dumps(props)};\n"
        f"const GROUND_ROADS = {json.dumps(roads_export)};\n"
    )
    out = GAME / "ground_meta.js"
    out.write_text(js)
    print(f"Saved {out} ({len(js)} bytes)")


def main():
    print("1. Building 10-biome full-color seamless PBR material atlas (ground_materials.webp)...")
    tile_means = make_materials()
    print("2. Building 5x2 partition-of-unity splat masks (900x500) & 1800x1000 macro lightmap...")
    weights, macro_ratio = build_coverage_and_macro(tile_means)
    print("3. Building standalone tight-cropped 3D Mount Mindolluin ridge (mt_mindolluin.webp)...")
    mindolluin_meta = build_mindolluin_ridge()
    print("4. Keying photorealistic Pelennor field props & curating placements (ground_props.webp)...")
    props = build_props_and_placements(weights)
    print("5. Synthesizing tile-only minimap / pan underfill (ground_mini.webp) & ground_meta.js...")
    build_mini_and_preview(weights, macro_ratio, mindolluin_meta)
    write_ground_meta(mindolluin_meta, props)


if __name__ == "__main__":
    main()
