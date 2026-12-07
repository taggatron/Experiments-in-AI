"""Synthesize an ultra-detailed, seamless 5600x3200 Pelennor Fields + Mount Mindolluin + River Anduin +
Ruins of Osgiliath terrain map with ZERO tiling artifacts, organic domain-warped river currents,
crisp stone Causeway & Osgiliath cobbles, and pixel-accurate 224x128 navigation grid."""
import base64
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ART_DIR = Path('/Users/danieltagg/.gemini/antigravity/brain/01f6c092-367e-4cff-a7a0-195987b3413a')
GAME_DIR = Path('LOTR/game')
W, H = 5600, 3200
rng = np.random.default_rng(2026)


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0 + 1e-6), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def make_noise(w, h, scale):
    gw, gh = max(3, w // scale), max(3, h // scale)
    arr = rng.normal(0.0, 1.0, size=(gh, gw)).astype(np.float32)
    return np.asarray(Image.fromarray(arr).resize((w, h), Image.Resampling.BICUBIC), dtype=np.float32)


def fbm(w, h, scales=(260, 110, 46, 18, 7), weights=(0.42, 0.26, 0.16, 0.10, 0.06)):
    acc = np.zeros((h, w), dtype=np.float32)
    for sc, wt in zip(scales, weights):
        acc += make_noise(w, h, sc) * wt
    return acc


def dist_to_polyline(X, Y, pts):
    best = np.full(X.shape, 1e9, dtype=np.float32)
    for (ax, ay), (bx, by) in zip(pts[:-1], pts[1:]):
        dx, dy = bx - ax, by - ay
        l2 = dx * dx + dy * dy + 1e-6
        proj = np.clip(((X - ax) * dx + (Y - ay) * dy) / l2, 0.0, 1.0)
        px, py = ax + proj * dx, ay + proj * dy
        best = np.minimum(best, np.hypot(X - px, Y - py))
    return best


def river_center_x(Y):
    """River Anduin sweeping diagonally NE -> SSW across the eastern battlefield (like reference map)."""
    yn = Y / float(H)
    return (
        4760.0
        - 1380.0 * yn
        + 155.0 * np.sin(yn * np.pi * 2.15 + 0.35)
        - 65.0 * np.sin(yn * np.pi * 4.2)
    )


def river_half_width(Y):
    yn = Y / float(H)
    narrow = np.exp(-((yn - 0.56) / 0.14) ** 2)
    return 295.0 - 48.0 * narrow + 28.0 * np.sin(yn * np.pi * 3.1)


def main():
    src = Image.open(ART_DIR / 'pelennor_base_v3_1796606447261.jpg').convert('RGB')
    RW, RH = 2800, 1600
    s_scale = RW / float(W)
    src_hi = src.resize((RW, RH), Image.Resampling.LANCZOS)
    src_arr = np.asarray(src_hi, dtype=np.float32)

    Y_idx, X_idx = np.mgrid[:RH, :RW].astype(np.float32)
    X = X_idx / s_scale
    Y = Y_idx / s_scale

    # Rich multi-octave organic noise fields (zero tiling, completely natural landscape!)
    n_macro = fbm(RW, RH, (360, 170, 82), (0.55, 0.30, 0.15))
    n_detail = fbm(RW, RH, (42, 18, 7, 3), (0.36, 0.30, 0.22, 0.12))
    n_blades = fbm(RW, RH, (12, 5, 2), (0.40, 0.38, 0.22))
    n_warp_x = make_noise(RW, RH, 140) * 140.0 + make_noise(RW, RH, 48) * 38.0
    n_warp_y = make_noise(RW, RH, 140) * 140.0 + make_noise(RW, RH, 48) * 38.0

    # 1. ORGANIC PHOTOREALISTIC PELENNOR FIELDS (rich olive, sunlit golden-wheat, lush emerald patches, earthy soil)
    c_golden = np.array([154.0, 148.0, 68.0], dtype=np.float32)
    c_lush = np.array([96.0, 114.0, 48.0], dtype=np.float32)
    c_deep_olive = np.array([72.0, 84.0, 39.0], dtype=np.float32)
    c_dry_earth = np.array([116.0, 98.0, 64.0], dtype=np.float32)

    east_grad = smoothstep(800.0, 4900.0, X + n_macro * 480.0)
    w1 = np.clip(0.55 - 0.42 * east_grad + 0.34 * n_macro + 0.14 * n_detail, 0.0, 1.0)
    w2 = np.clip(0.35 + 0.35 * east_grad + 0.32 * make_noise(RW, RH, 180) + 0.16 * n_detail, 0.0, 1.0)
    soil_patch = smoothstep(0.45, 1.35, make_noise(RW, RH, 120) + 0.55 * n_detail)

    canvas = c_lush * (1.0 - w1[:, :, None]) + c_golden * w1[:, :, None]
    canvas = canvas * (1.0 - w2[:, :, None] * 0.62) + c_deep_olive * (w2[:, :, None] * 0.62)
    canvas = canvas * (1.0 - soil_patch[:, :, None] * 0.42) + c_dry_earth * (soil_patch[:, :, None] * 0.42)

    # High-frequency directional grass blade & sunlit pasture relief shading (upper-left sun!)
    gx = np.gradient(n_detail + n_blades * 0.5, axis=1)
    gy = np.gradient(n_detail + n_blades * 0.5, axis=0)
    relief = np.clip(1.0 + (-gx * 0.72 - gy * 0.72) * 0.95 + n_blades * 0.11, 0.74, 1.28)
    canvas *= relief[:, :, None]

    # Subtle large sunlit cloud-shafts & rolling hill shading across Pelennor Fields
    hill_shade = 1.08 - 0.16 * smoothstep(1800.0, 5200.0, X + n_macro * 380.0) + 0.09 * np.sin((X * 0.4 + Y * 0.6) / 650.0 + n_macro * 1.8)
    canvas *= hill_shade[:, :, None]

    # 2. MOUNT MINDOLLUIN (real photographic jagged white-grey alpine peaks transplanted seamlessly!)
    mtn_y_cut = 780.0 + 170.0 * np.exp(-((X - 1420.0) / 520.0) ** 2) - 210.0 * smoothstep(2320.0, 3050.0, X)
    mtn_x_mask = smoothstep(420.0, 960.0, X + n_detail * 130.0) * (1.0 - smoothstep(2540.0, 3180.0, X + n_detail * 130.0))
    mtn_y_mask = 1.0 - smoothstep(mtn_y_cut - 170.0, mtn_y_cut + 185.0, Y + n_detail * 115.0)
    city_d = np.hypot((X - 2050.0) / 1.15, (Y - 1060.0) / 0.92)
    mtn_mask = np.clip(mtn_x_mask * mtn_y_mask * smoothstep(470.0, 660.0, city_d + n_detail * 45.0), 0.0, 1.0)
    mtn_src = np.roll(src_arr, shift=-int(RW * 0.02), axis=1)
    canvas = canvas * (1.0 - mtn_mask[:, :, None]) + mtn_src * mtn_mask[:, :, None]

    # 3. MINAS TIRITH HIGHLAND ROCK APRON (crisp pale limestone slope below Mount Mindolluin)
    apron_mask = (1.0 - smoothstep(540.0, 820.0, city_d + n_detail * 65.0)) * (1.0 - mtn_mask * 0.72)
    limestone = np.array([176.0, 168.0, 144.0], dtype=np.float32) * (0.90 + 0.16 * n_detail[:, :, None] + 0.07 * n_blades[:, :, None])
    canvas = canvas * (1.0 - apron_mask[:, :, None] * 0.62) + limestone * (apron_mask[:, :, None] * 0.62)

    # 4. RUINS OF OSGILIATH ANCIENT COBBLESTONE PLAZAS & SHATTERED QUAYS (both banks of River Anduin)
    rcx = river_center_x(Y)
    rhw = river_half_width(Y)
    dist_from_river = X - rcx
    abs_river_d = np.abs(dist_from_river)

    osg_y = smoothstep(950.0, 1300.0, Y) * (1.0 - smoothstep(2380.0, 2740.0, Y))
    osg_west = osg_y * (1.0 - smoothstep(rhw + 260.0, rhw + 720.0, -dist_from_river + n_detail * 130.0)) * smoothstep(rhw - 30.0, rhw + 50.0, -dist_from_river)
    osg_east = osg_y * (1.0 - smoothstep(rhw + 220.0, rhw + 650.0, dist_from_river + n_detail * 120.0)) * smoothstep(rhw - 30.0, rhw + 50.0, dist_from_river)
    osg_mask = np.clip(osg_west + osg_east, 0.0, 1.0)
    # Detailed weathered Gondorian flagstones with cracks, moss & scorch soot
    flag_x = np.abs(np.sin((X + n_detail * 14.0) * 0.12))
    flag_y = np.abs(np.sin((Y + n_detail * 14.0) * 0.12))
    mortar = smoothstep(0.0, 0.14, np.minimum(flag_x, flag_y))
    osg_stone = np.array([154.0, 149.0, 136.0], dtype=np.float32) * (0.76 + 0.24 * mortar[:, :, None]) * (0.86 + 0.22 * n_detail[:, :, None])
    # Moss creeping over broken Osgiliath stones
    moss = smoothstep(0.25, 0.95, n_macro + 0.4 * n_detail)
    osg_stone = osg_stone * (1.0 - moss[:, :, None] * 0.34) + c_deep_olive * (moss[:, :, None] * 0.34)
    canvas = canvas * (1.0 - osg_mask[:, :, None] * 0.78) + osg_stone * (osg_mask[:, :, None] * 0.78)

    # 5. CRISP CURVING GREAT OSGILIATH CAUSEWAY & PELENNOR ROADS (gentle organic curves + wagon ruts!)
    road_osg = dist_to_polyline(X, Y, [(2470, 1400), (2690, 1495), (2960, 1590), (3260, 1665), (3560, 1735), (3860, 1815), (3980, 1855)])
    road_south = dist_to_polyline(X, Y, [(2460, 1420), (2610, 1650), (2790, 1920), (3010, 2170), (3260, 2380), (3530, 2530)])
    road_north = dist_to_polyline(X, Y, [(2520, 1340), (2820, 1230), (3180, 1140), (3580, 1085), (3960, 1030), (4190, 960)])
    road_rohan = dist_to_polyline(X, Y, [(1470, 1380), (1240, 1490), (960, 1610), (620, 1730), (280, 1840), (0, 1930)])
    road_east1 = dist_to_polyline(X, Y, [(4550, 1810), (4840, 1785), (5160, 1715), (5420, 1630), (5600, 1580)])
    road_east2 = dist_to_polyline(X, Y, [(4260, 2430), (4620, 2520), (5020, 2630), (5340, 2735), (5600, 2820)])
    road_d = np.minimum.reduce([road_osg, road_south, road_north, road_rohan, road_east1, road_east2])
    road_jitter = road_d + n_detail * 20.0 + n_macro * 12.0
    road_mask = 1.0 - smoothstep(22.0, 62.0, road_jitter)
    ruts = np.exp(-((np.abs(road_jitter - 16.0)) / 5.0) ** 2) * road_mask
    road_col = np.array([128.0, 112.0, 78.0], dtype=np.float32) * (0.87 + 0.20 * n_blades[:, :, None])
    road_col = road_col * (1.0 - ruts[:, :, None] * 0.22)
    causeway_m = (1.0 - smoothstep(20.0, 48.0, road_osg + n_detail * 10.0))
    road_col = road_col * (1.0 - causeway_m[:, :, None] * 0.48) + osg_stone * (causeway_m[:, :, None] * 0.48)
    canvas = canvas * (1.0 - road_mask[:, :, None] * 0.68) + road_col * (road_mask[:, :, None] * 0.68)

    # 6. EASTERN MORDOR / ITHILIEN BANK MOODY TWILIGHT ATMOSPHERE
    east_bank = smoothstep(rhw - 15.0, rhw + 160.0, dist_from_river)
    canvas *= (1.0 - east_bank[:, :, None] * np.array([0.24, 0.26, 0.28], dtype=np.float32))

    # 7. SUBTLE BATTLE SCORCH CRATERS & NATURAL PELENNOR DITCHES (recessed shadow + sunlit berm)
    for sx, sy, sr in [(3360, 1740, 120), (3120, 1980, 100), (3560, 1460, 95)]:
        sd = np.hypot(X - sx, Y - sy) + n_detail * 24.0
        sm = (1.0 - smoothstep(sr * 0.15, sr, sd)) * 0.48
        canvas *= (1.0 - sm[:, :, None] * 0.56)

    ditch_lines = [
        [(3120, 1180), (3320, 1420), (3410, 1650), (3310, 1890), (3170, 2060)],
        [(1720, 2240), (2120, 2360), (2540, 2380), (2940, 2300)],
        [(1080, 1760), (1260, 1980), (1540, 2120)]
    ]
    for pts in ditch_lines:
        dd = dist_to_polyline(X, Y, pts) + n_detail * 7.0
        dm = 1.0 - smoothstep(8.0, 22.0, dd)
        canvas = canvas * (1.0 - dm[:, :, None] * 0.52) + np.array([54.0, 48.0, 32.0], dtype=np.float32) * (dm[:, :, None] * 0.52)
        berm = smoothstep(14.0, 22.0, dd) * (1.0 - smoothstep(22.0, 38.0, dd))
        canvas = canvas * (1.0 - berm[:, :, None] * 0.26) + np.array([154.0, 140.0, 92.0], dtype=np.float32) * (berm[:, :, None] * 0.26)

    # 8. PHOTOREALISTIC GREAT RIVER ANDUIN (organic domain-warped currents, shoals, bank shadows, crisp foam!)
    shore_jitter = n_detail * 36.0 + n_blades * 10.0
    eff_d = abs_river_d + shore_jitter

    # Muddy-sandy shoreline & wet gravel banks along BOTH shores
    bank_mask = 1.0 - smoothstep(rhw + 4.0, rhw + 82.0, eff_d)
    wet_sand = np.array([128.0, 114.0, 86.0], dtype=np.float32) * (0.85 + 0.22 * n_blades[:, :, None])
    canvas = canvas * (1.0 - bank_mask[:, :, None] * 0.82) + wet_sand * (bank_mask[:, :, None] * 0.82)
    # Dark bank drop-shadow along the western sunlit edge
    west_shadow = smoothstep(rhw - 18.0, rhw + 8.0, -dist_from_river + shore_jitter) * (1.0 - smoothstep(rhw + 8.0, rhw + 44.0, -dist_from_river + shore_jitter))
    canvas *= (1.0 - west_shadow[:, :, None] * 0.26)

    # Deep organic river water
    water_mask = 1.0 - smoothstep(rhw - 18.0, rhw + 12.0, eff_d)
    depth_f = 1.0 - smoothstep(0.0, rhw * 0.94, eff_d)

    # Domain-warped organic river turbulence (NO periodic stripes!)
    w_flow = fbm(RW, RH, (140, 62, 24, 9), (0.35, 0.30, 0.22, 0.13))
    w_ripples = fbm(RW, RH, (22, 10, 4), (0.45, 0.35, 0.20))
    # Elongate water ripples slightly along the diagonal NE->SSW flow direction via sheared index lookup
    rx = np.clip((X_idx + n_warp_x * 0.16).astype(np.int32), 0, RW - 1)
    ry = np.clip((Y_idx + n_warp_y * 0.16).astype(np.int32), 0, RH - 1)
    swirl = w_flow[ry, rx] * 0.65 + w_ripples[ry, rx] * 0.35

    col_deep = np.array([16.0, 54.0, 68.0], dtype=np.float32)
    col_mid = np.array([28.0, 84.0, 96.0], dtype=np.float32)
    col_shoal = np.array([62.0, 102.0, 94.0], dtype=np.float32)
    river_col = col_shoal * (1.0 - depth_f[:, :, None]) + col_mid * depth_f[:, :, None]
    river_col = river_col * (1.0 - np.clip(depth_f - 0.3, 0, 1)[:, :, None] * 0.72) + col_deep * (np.clip(depth_f - 0.3, 0, 1)[:, :, None] * 0.72)

    # Organic sunlit skylight glints & flowing current highlights
    glint = smoothstep(0.25, 1.15, swirl)
    river_col += glint[:, :, None] * np.array([34.0, 54.0, 58.0], dtype=np.float32) * (0.45 + 0.55 * depth_f[:, :, None])
    river_col += w_ripples[:, :, None] * np.array([9.0, 14.0, 16.0], dtype=np.float32)

    # Delicate natural shoreline foam line hugging BOTH shores
    foam_edge = np.exp(-((eff_d - (rhw - 5.0)) / 7.5) ** 2) * smoothstep(-0.3, 0.7, n_blades + 0.25)
    river_col = river_col * (1.0 - foam_edge[:, :, None] * 0.52) + np.array([218.0, 236.0, 238.0], dtype=np.float32) * (foam_edge[:, :, None] * 0.52)

    canvas = canvas * (1.0 - water_mask[:, :, None]) + river_col * water_mask[:, :, None]

    # Upscale to full 5600x3200 + crisp tactile ground grain
    im_mid = Image.fromarray(np.uint8(np.clip(canvas, 0, 255)), 'RGB')
    im_hi = im_mid.resize((W, H), Image.Resampling.LANCZOS)
    im_hi = im_hi.filter(ImageFilter.UnsharpMask(radius=1.6, percent=108, threshold=2))
    hi_arr = np.asarray(im_hi, dtype=np.float32)
    micro = rng.normal(0.0, 2.3, size=(H, W)).astype(np.float32)
    hi_arr = np.clip(hi_arr + micro[:, :, None], 0, 255)
    out = Image.fromarray(np.uint8(hi_arr), 'RGB')
    out_path = GAME_DIR / 'world.jpg'
    out.save(out_path, quality=88, subsampling=0, optimize=True)
    print(f'Saved {out_path} ({W}x{H}, {out_path.stat().st_size // 1024} KB)')

    # Export matching pixel-accurate 224x128 terrain grid
    cols, rows = 224, 128
    gy, gx = np.mgrid[:rows, :cols].astype(np.float32)
    wx = (gx + 0.5) * 25.0
    wy = (gy + 0.5) * 25.0
    w_grid = np.asarray(Image.fromarray(np.uint8(water_mask * 255)).resize((cols, rows), Image.Resampling.BILINEAR)) > 115
    m_grid = np.asarray(Image.fromarray(np.uint8(mtn_mask * 255)).resize((cols, rows), Image.Resampling.BILINEAR)) > 115
    river_core = np.abs(wx - river_center_x(wy)) < (river_half_width(wy) - 20.0)
    w_grid = w_grid | river_core

    grid = np.zeros((rows, cols), dtype=np.uint8)
    grid[w_grid] = 1
    grid[m_grid & (~w_grid)] = 2

    flat = grid.flatten()
    packed = bytearray((len(flat) + 3) // 4)
    for i, val in enumerate(flat):
        packed[i >> 2] |= int(val & 3) << ((i & 3) * 2)
    b64 = base64.b64encode(bytes(packed)).decode('ascii')

    nav_js = (
        '// Auto-generated pixel-accurate 224x128 terrain grid (cell=25px, 5600x3200)\n'
        '// 0 = walkable Pelennor/Osgiliath land, 1 = River Anduin water, 2 = Mount Mindolluin cliffs\n'
        f'const TERRAIN_GRID_COLS={cols},TERRAIN_GRID_ROWS={rows},TERRAIN_CELL=25;\n'
        f'const TERRAIN_GRID_B64="{b64}";\n'
    )
    (GAME_DIR / 'terrain_grid.js').write_text(nav_js)
    print(f'Saved terrain_grid.js (land={(grid==0).sum()}, river={(grid==1).sum()}, mtn={(grid==2).sum()})')

    out.resize((1400, 800), Image.Resampling.LANCZOS).save('LOTR/art-raw/river_map_preview.jpg', quality=92)
    print('Saved LOTR/art-raw/river_map_preview.jpg')


if __name__ == '__main__':
    main()
