"""Build an 8-biome photorealistic ground material tile atlas (ground_materials.webp),
matching 4x2 spatial biome coverage masks (ground_coverage.png), and pixel-registered
world.jpg micro-grain baking for the 7200x4000 Battle of Minas Tirith map.

8 Biome Tile Types (4 cols x 2 rows):
  0 (0,0): Sunlit Pelennor Meadow Grass      (scale 0.21 x 0.15)
  1 (1,0): Wild Moorland Tussock & Scrub     (scale 0.24 x 0.17)
  2 (2,0): Muddy Battle Roads & Clay Ruts    (scale 0.19 x 0.125)
  3 (3,0): Scorched Siege Craters & Ash      (scale 0.20 x 0.14)
  4 (0,1): Alpine Granite Crags & Scree      (scale 0.24 x 0.17)
  5 (1,1): Osgiliath Flagstone Quays & Plaza (scale 0.20 x 0.14)
  6 (2,1): Wet Riverbank Shingle & Pebbles   (scale 0.17 x 0.12)
  7 (3,1): Wind-Rippled River Anduin Water   (scale 0.28 x 0.19)
"""
import base64
import re
import shutil
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent
GAME = ROOT / "game"
RAW = ROOT / "art-raw"

ATLAS_COLS = 4
ATLAS_ROWS = 2
TILE_SIDE = 896

# Exact world-space pattern scales & bake strengths shared between build_ground_detail.py and game.js!
BIOME_SPECS = [
    # (name,         sx,    sy,    hi_gain, lo_gain, blur_r, bake_alpha)
    ("meadow_grass", 0.21,  0.15,  1.42,    0.36,    14,     0.50),
    ("tussock_scrub",0.24,  0.17,  1.38,    0.34,    14,     0.52),
    ("muddy_road",   0.19,  0.125, 1.42,    0.38,    14,     0.52),
    ("scorched_ash", 0.20,  0.14,  1.48,    0.34,    14,     0.56),
    ("granite_crag", 0.24,  0.17,  1.34,    0.26,    12,     0.46),
    ("flagstone",    0.20,  0.14,  1.32,    0.28,    12,     0.48),
    ("river_shingle",0.17,  0.12,  1.40,    0.32,    12,     0.54),
    ("river_ripples",0.28,  0.19,  1.52,    0.16,    11,     0.48),
]


def smooth(low, high, values):
    t = np.clip((values - low) / (high - low + 1e-6), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def periodic_crop(pixels, height, width, border):
    """Crossfade a small overlapping strip at each edge so interior detail stays razor-sharp & seamless."""
    def wrap_axis(a, span):
        result = a[:span].copy()
        weight = smooth(0, 1, np.arange(border) / border).reshape(-1, 1, 1)
        result[:border] = a[span:span + border] * (1.0 - weight) + a[:border] * weight
        return result

    cropped = wrap_axis(pixels, height)
    return wrap_axis(cropped.swapaxes(0, 1), width).swapaxes(0, 1)


def make_seamless_relief(patch_im: Image.Image, side: int, hi_gain: float, lo_gain: float,
                         blur_r: float, rng: np.random.Generator, allow_rot90=True) -> Image.Image:
    """Flatten uneven illumination to neutral grey (128) for Canvas overlay blending,
    quilt randomized irregular samples to eliminate repetition, and periodic-wrap seamlessly."""
    # Ensure source is at least ~960px on shorter edge for rich quilting without over-upscaling
    pw, ph = patch_im.size
    if min(pw, ph) < 900:
        sc = 960.0 / min(pw, ph)
        patch_im = patch_im.resize((int(round(pw * sc)), int(round(ph * sc))), Image.Resampling.LANCZOS)
    source = np.asarray(patch_im, dtype=np.float32)
    blur = np.asarray(patch_im.filter(ImageFilter.GaussianBlur(blur_r)), dtype=np.float32)
    # Remove any broad low-frequency lighting vignette (e.g. top-to-bottom overcast gradient on river water!)
    very_blur = np.asarray(patch_im.filter(ImageFilter.GaussianBlur(blur_r * 4.5)), dtype=np.float32)
    relief = 128.0 + (source - blur) * hi_gain + (blur - very_blur) * lo_gain
    # Recenter exact mean to 128 so overlay blend preserves exact painted map brightness & hue!
    relief = relief - np.mean(relief, axis=(0, 1), keepdims=True) + 128.0

    sh, sw = relief.shape[:2]
    patch_size = min(380, sh - 16, sw - 16)
    overlap = 52
    span = side + overlap
    quilt = np.zeros((span, span, 3), np.float32)
    step = patch_size - overlap
    for y in range(0, span, step):
        for x in range(0, span, step):
            px = int(rng.integers(0, max(1, sw - patch_size)))
            py = int(rng.integers(0, max(1, sh - patch_size)))
            piece = relief[py:py + patch_size, px:px + patch_size]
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
    # Final subtle high-pass centering to guarantee neutral 128 mean
    wrapped = wrapped - np.mean(wrapped, axis=(0, 1), keepdims=True) + 128.0
    return Image.fromarray(wrapped.clip(0, 255).astype(np.uint8), "RGB")


def make_materials():
    """Assemble 4x2 (3584x1792) seamless neutral-grey high-pass relief atlas (ground_materials.webp)."""
    pel = Image.open(RAW / "pelennor-ground-materials.jpg").convert("RGB")
    half = pel.width // 2
    sources = [
        (pel.crop((4, 4, half - 4, pel.height - 4)), True),                       # 0: meadow_grass
        (Image.open(RAW / "ai_tex_tussock_scrub.jpg").convert("RGB"), True),      # 1: tussock_scrub
        (pel.crop((half + 4, 4, pel.width - 4, pel.height - 4)), True),           # 2: muddy_road
        (Image.open(RAW / "ai_tex_scorched_ash.jpg").convert("RGB"), True),       # 3: scorched_ash
        (Image.open(RAW / "ai_tex_granite_crag.jpg").convert("RGB"), True),       # 4: granite_crag
        (Image.open(RAW / "ai_tex_pave_flagstone.jpg").convert("RGB"), False),    # 5: flagstone (keep rectilinear orientation!)
        (Image.open(RAW / "ai_tex_river_shingle.jpg").convert("RGB"), True),      # 6: river_shingle
        (Image.open(RAW / "ai_tex_river_ripples.jpg").convert("RGB"), False),     # 7: river_ripples (keep flow alignment!)
    ]

    atlas = Image.new("RGB", (TILE_SIDE * ATLAS_COLS, TILE_SIDE * ATLAS_ROWS))
    rng = np.random.default_rng(1632)
    for idx, ((src_im, allow_rot), spec) in enumerate(zip(sources, BIOME_SPECS)):
        name, sx, sy, hi_g, lo_g, blur_r, _ = spec
        tile_im = make_seamless_relief(src_im, TILE_SIDE, hi_g, lo_g, blur_r, rng, allow_rot90=allow_rot)
        col = idx % ATLAS_COLS
        row = idx // ATLAS_COLS
        atlas.paste(tile_im, (col * TILE_SIDE, row * TILE_SIDE))
        print(f"  [{idx}] {name:14s} -> atlas({col},{row}) {TILE_SIDE}x{TILE_SIDE}")

    out_path = GAME / "ground_materials.webp"
    atlas.save(out_path, quality=86, method=6)
    print(f"Saved {out_path} ({atlas.width}x{atlas.height}, {out_path.stat().st_size // 1024} KB)")


def make_macro_fbm(h, w, seed=7731):
    rng = np.random.default_rng(seed)
    acc = np.zeros((h, w), dtype=np.float32)
    for div, wt in ((32, 0.52), (14, 0.30), (6, 0.18)):
        gh, gw = max(3, h // div), max(3, w // div)
        g = rng.normal(0.0, 1.0, (gh, gw)).astype(np.float32)
        up = np.asarray(Image.fromarray(g).resize((w, h), Image.Resampling.BICUBIC), dtype=np.float32)
        acc += up * wt
    return acc


def make_coverage():
    """Classify the 7200x4000 painted Pelennor map into 8 smooth, normalized biome masks
    packed as a 4x2 grid (3600x1000 LA PNG -> each biome mask is 900x500)."""
    backup = RAW / "world_painted_backup.jpg"
    painted = Image.open(backup if backup.exists() else GAME / "world.jpg").convert("RGB")
    MW, MH = painted.size  # 7200 x 4000
    bw, bh = 900, 500      # 4x2 = 3600 x 1000 total coverage atlas!
    sample = painted.resize((bw, bh), Image.Resampling.LANCZOS)
    rgb = np.asarray(sample, dtype=np.float32)
    red, green, blue = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]

    lum = 0.299 * red + 0.587 * green + 0.114 * blue
    cmax = np.maximum(np.maximum(red, green), blue)
    cmin = np.minimum(np.minimum(red, green), blue)
    sat = (cmax - cmin) / np.maximum(1.0, cmax)
    warmth = green - blue
    clay = (red - green) / np.maximum(6.0, warmth + 4.0)

    # Load exact 288x160 terrain navigation grid (0=land, 1=River Anduin water, 2=Mount Mindolluin cliffs)
    grid_js = (GAME / "terrain_grid.js").read_text()
    cols, rows = map(int, re.search(r"COLS=(\d+),TERRAIN_GRID_ROWS=(\d+)", grid_js).groups())
    encoded = re.search(r'TERRAIN_GRID_B64="([^"]+)"', grid_js).group(1)
    packed = np.frombuffer(base64.b64decode(encoded), dtype=np.uint8)
    cells = ((packed[:, None] >> (2 * np.arange(4))) & 3).ravel()[:rows * cols].reshape(rows, cols)

    def up_mask(cond, blur_r):
        m = Image.fromarray(np.uint8(cond) * 255).resize((bw, bh), Image.Resampling.BILINEAR)
        if blur_r > 0:
            m = m.filter(ImageFilter.GaussianBlur(blur_r))
        return np.asarray(m, dtype=np.float32) / 255.0

    is_water = up_mask(cells == 1, 1.4)
    is_cliff = up_mask(cells == 2, 1.8)
    water_wide = up_mask(cells == 1, 7.5)
    is_land = np.clip(1.0 - is_water - is_cliff, 0.0, 1.0)

    # World coordinate grids at (bh, bw)
    yy, xx = np.mgrid[0:bh, 0:bw].astype(np.float32)
    wx = xx * (MW / bw)
    wy = yy * (MH / bh)
    yn = wy / MH
    river_x = 6480.0 - 1520.0 * yn + 175.0 * np.sin(yn * np.pi * 2.1 + 0.3) - 70.0 * np.sin(yn * np.pi * 4.1)
    bank_dist = np.abs(wx - river_x)
    east_bank = smooth(0.0, 260.0, wx - river_x)
    mt_dist = np.hypot(wx - 2000.0, wy - 1070.0)

    # --- 7: Wind-Rippled River Anduin Water ---
    w_water = smooth(0.18, 0.72, is_water)

    # --- 5: Osgiliath Ruined Flagstone Quays & Minas Tirith Paved Stone Apron ---
    # Osgiliath stone quays: weathered grey-limestone waterfront aprons on both sides of the river (y in 1260..3340)
    osg_zone = smooth(1260, 1620, wy) * (1.0 - smooth(2940, 3340, wy)) * (1.0 - smooth(380, 660, bank_dist))
    # Painted Osgiliath stone is cooler & less green-saturated than Pelennor meadow (warmth G-B < 30, sat < 0.36)
    osg_stone = osg_zone * smooth(34.0, 18.0, warmth) * smooth(0.38, 0.22, sat) * smooth(74, 108, lum)
    # Minas Tirith pale paved approach apron right outside the city base
    mt_apron = (1.0 - smooth(720, 1060, mt_dist)) * smooth(134, 162, lum) * smooth(0.38, 0.24, sat)
    w_pave = is_land * np.clip(np.maximum(osg_stone * 1.25, mt_apron), 0.0, 1.0)

    # --- 6: Wet Riverbank Shingle & Pebbled Shoals ---
    # Hugs the immediate shoreline of the River Anduin (~0..115px from water) outside the paved Osgiliath quays
    water_shore = up_mask(cells == 1, 9.5)
    shore_ring = np.clip(water_shore * 2.85, 0.0, 1.0) * (1.0 - w_water) * is_land
    w_shingle = shore_ring * (1.0 - w_pave * 0.90) * smooth(0.08, 0.42, shore_ring)

    # --- 4: Alpine Granite Crags, Scree & Pelennor Rocky Boulders ---
    # All Mount Mindolluin cliffs + rocky foothill fringe + scattered pale grey Pelennor boulder piles
    foothill = up_mask(cells == 2, 6.5) * smooth(0.36, 0.18, sat) * is_land
    boulders = is_land * smooth(30.0, 14.0, warmth) * smooth(0.34, 0.18, sat) * smooth(136, 172, lum) * (1.0 - osg_zone) * (1.0 - mt_apron)
    w_rock = np.clip(is_cliff + np.maximum(foothill * 0.85, boulders * 0.95) * (1.0 - w_pave) * (1.0 - w_water), 0.0, 1.0)

    # --- 3: Scorched Siege Craters, Charred Ash & Burnt Scars ---
    # Deep darkened craters & burnt siege scars on the battlefield (low luminance + charred low warmth/green)
    scorch_lum = smooth(92.0, 50.0, lum)
    scorch_char = smooth(0.42, 0.16, sat) * 0.65 + 0.35
    w_scorch = is_land * scorch_lum * scorch_char * (1.0 - w_pave * 0.8) * (1.0 - w_rock * 0.8) * (1.0 - w_shingle * 0.6)

    # --- 2: Muddy Battle Roads & Wagon-Rut Clay ---
    nearby_green = np.asarray(sample.getchannel("G").filter(ImageFilter.GaussianBlur(3.0)), dtype=np.float32)
    ruts = smooth(4.0, 18.0, nearby_green - green) * smooth(0.18, 0.31, clay)
    earth_raw = np.maximum(smooth(0.24, 0.44, clay), ruts) * smooth(6.0, 24.0, warmth)
    w_road = is_land * earth_raw * (1.0 - w_pave) * (1.0 - w_rock) * (1.0 - w_shingle * 0.7) * (1.0 - w_scorch * 0.65)

    # --- 0 & 1: Sunlit Pelennor Meadow Grass vs Wild Moorland Tussock Scrub ---
    # Smoothly partition remaining walkable grassland so sunlit plains are golden meadow grass
    # while shaded hollows, trench berms, organic patches & Mordor's eastern bank are coarse tussock scrub!
    special_sum = np.clip(w_water + w_pave + w_shingle + w_rock + w_scorch + w_road, 0.0, 1.0)
    grass_avail = np.clip(1.0 - special_sum, 0.0, 1.0)
    macro = make_macro_fbm(bh, bw, seed=7731)
    # Tussock affinity: deeper olive/shaded turf + eastern Mordor shore + organic FBM patches!
    tussock_score = (
        smooth(138.0, 96.0, lum) * 0.58 +
        east_bank * 0.38 +
        smooth(-0.35, 0.55, macro) * 0.52 - 0.12
    )
    tussock_frac = smooth(0.32, 0.72, tussock_score)
    w_tussock = grass_avail * tussock_frac
    w_meadow = grass_avail * (1.0 - tussock_frac)

    # Partition-of-unity normalization across all 8 biomes so total weight never exceeds 1.0!
    weights = [w_meadow, w_tussock, w_road, w_scorch, w_rock, w_pave, w_shingle, w_water]
    total = np.zeros((bh, bw), dtype=np.float32)
    for w in weights:
        total += w
    scale_norm = np.where(total > 1.0, 1.0 / np.maximum(total, 1e-6), 1.0)
    weights = [np.clip(w * scale_norm, 0.0, 1.0) for w in weights]

    # Pack into 4x2 LA PNG (3600 x 1000) — exact same byte footprint as the old 2x1 PNG!
    cov = Image.new("LA", (bw * ATLAS_COLS, bh * ATLAS_ROWS))
    for idx, w in enumerate(weights):
        alpha = Image.fromarray(np.uint8(np.clip(w * 255.0, 0, 255)))
        sec = Image.new("LA", (bw, bh), (255, 0))
        sec.putalpha(alpha)
        col = idx % ATLAS_COLS
        row = idx // ATLAS_COLS
        cov.paste(sec, (col * bw, row * bh))
        pct = float(np.mean(w) * 100.0)
        print(f"  Biome [{idx}] {BIOME_SPECS[idx][0]:14s}: avg map coverage = {pct:5.1f}%")

    cov_path = GAME / "ground_coverage.png"
    cov.save(cov_path, optimize=True)
    print(f"Saved {cov_path} ({cov.width}x{cov.height}, {cov_path.stat().st_size // 1024} KB)")

    # Export color-coded diagnostic biome preview so we can visually inspect mask alignment!
    palette = np.array([
        [156, 178, 72],   # 0: meadow_grass (warm sunlit olive)
        [78, 108, 52],    # 1: tussock_scrub (deep mossy green)
        [168, 122, 74],   # 2: muddy_road (ochre clay)
        [52, 44, 42],     # 3: scorched_ash (charcoal black)
        [165, 168, 174],  # 4: granite_crag (alpine stone grey)
        [218, 212, 196],  # 5: flagstone (warm pale limestone)
        [124, 114, 98],   # 6: river_shingle (wet pebble taupe)
        [44, 116, 148],   # 7: river_ripples (Anduin teal)
    ], dtype=np.float32)
    vis = np.zeros((bh, bw, 3), dtype=np.float32)
    for idx, w in enumerate(weights):
        vis += w[:, :, None] * palette[idx][None, None, :]
    Image.fromarray(np.uint8(np.clip(vis, 0, 255)), "RGB").save(RAW / "qc_biome_map.jpg", quality=90)
    print("Saved LOTR/art-raw/qc_biome_map.jpg")


def bake_world_micro_detail():
    """Pre-bake all 8 pixel-aligned biome relief tiles into world.jpg (7200x4000)
    at the EXACT world coordinates used by game.js so wide/mid zoom and panning are 100% crisp!"""
    backup = RAW / "world_painted_backup.jpg"
    world_path = GAME / "world.jpg"
    if not backup.exists():
        shutil.copy2(world_path, backup)
        print(f"Backed up original painted map -> {backup.name}")

    base = np.asarray(Image.open(backup).convert("RGB"), dtype=np.float32) / 255.0
    H, W = base.shape[:2]

    mats_im = Image.open(GAME / "ground_materials.webp").convert("RGB")
    mats = []
    for idx in range(len(BIOME_SPECS)):
        col, row = idx % ATLAS_COLS, idx // ATLAS_COLS
        crop = mats_im.crop((col * TILE_SIDE, row * TILE_SIDE, (col + 1) * TILE_SIDE, (row + 1) * TILE_SIDE))
        mats.append(np.asarray(crop, dtype=np.float32) / 255.0)

    cov_im = Image.open(GAME / "ground_coverage.png").convert("LA")
    cov_a = cov_im.getchannel("A")
    bw, bh = cov_im.width // ATLAS_COLS, cov_im.height // ATLAS_ROWS
    masks = []
    for idx in range(len(BIOME_SPECS)):
        col, row = idx % ATLAS_COLS, idx // ATLAS_ROWS
        m_crop = cov_a.crop((col * bw, row * bh, (col + 1) * bw, (row + 1) * bh))
        masks.append(np.asarray(m_crop.resize((W, H), Image.Resampling.BILINEAR), dtype=np.float32) / 255.0)

    out = base.copy()
    xs = np.arange(W, dtype=np.float32)
    for y0 in range(0, H, 500):
        y1 = min(H, y0 + 500)
        ys = np.arange(y0, y1, dtype=np.float32)
        band = out[y0:y1].copy()
        acc = np.zeros_like(band)
        wsum = np.zeros((y1 - y0, W, 1), dtype=np.float32)
        for idx, spec in enumerate(BIOME_SPECS):
            m = masks[idx][y0:y1]
            if float(m.max()) < 0.005:
                continue
            _, sx, sy, _, _, _, bake_alpha = spec
            mat = mats[idx]
            mh, mw = mat.shape[:2]
            ux = np.mod(xs / sx, mw)
            vy = np.mod(ys / sy, mh)
            ix0 = np.floor(ux).astype(np.int32)
            iy0 = np.floor(vy).astype(np.int32)
            ix1 = (ix0 + 1) % mw
            iy1 = (iy0 + 1) % mh
            fx = (ux - ix0)[None, :, None]
            fy = (vy - iy0)[:, None, None]
            tex = (
                mat[iy0[:, None], ix0[None, :]] * (1.0 - fx) * (1.0 - fy) +
                mat[iy0[:, None], ix1[None, :]] * fx * (1.0 - fy) +
                mat[iy1[:, None], ix0[None, :]] * (1.0 - fx) * fy +
                mat[iy1[:, None], ix1[None, :]] * fx * fy
            )
            ov = np.where(band < 0.5, 2.0 * band * tex, 1.0 - 2.0 * (1.0 - band) * (1.0 - tex))
            mw3 = (m * bake_alpha)[:, :, None]
            acc += ov * mw3
            wsum += mw3
        out[y0:y1] = band * (1.0 - wsum) + acc

    out_im = Image.fromarray(np.uint8(np.clip(out * 255.0, 0, 255)), "RGB")
    out_im = out_im.filter(ImageFilter.UnsharpMask(radius=1.3, percent=34, threshold=3))
    out_im.save(world_path, quality=78, optimize=True, progressive=True)
    print(f"Baked 8-biome world-registered micro-grain -> {world_path} ({world_path.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    print("1. Building 8-biome seamless material atlas (ground_materials.webp)...")
    make_materials()
    print("2. Building 4x2 spatial biome coverage masks (ground_coverage.png)...")
    make_coverage()
    print("3. Baking pixel-aligned 8-biome relief into world.jpg...")
    bake_world_micro_detail()
