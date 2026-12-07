"""Synthesize an expanded 7200x4000 Pelennor Fields + Mount Mindolluin + Distant River Anduin +
Ruins of Osgiliath terrain map that PRESERVES the authentic hand-painted ground stylings,
brushwork, muddy battle roads, boulders, scorch craters, earthen ditches, and alpine peaks
from pelennor_base_v3, while expanding the battlefield so the River Anduin sits far east
of a larger Minas Tirith. Exports pixel-accurate 288x160 navigation grid (cell=25px)."""
import base64
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ART_DIR = Path('/Users/danieltagg/.gemini/antigravity/brain/01f6c092-367e-4cff-a7a0-195987b3413a')
GAME_DIR = Path('LOTR/game')

W, H = 7200, 4000
CELL = 25
COLS, ROWS = W // CELL, H // CELL  # 288 x 160
MT_X, MT_Y = 2220.0, 1260.0

rng = np.random.default_rng(2027)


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
    """River Anduin sweeping diagonally NE -> SSW FAR EAST of Minas Tirith (~2350px across Pelennor)."""
    yn = Y / float(H)
    return (
        6480.0
        - 1520.0 * yn
        + 175.0 * np.sin(yn * np.pi * 2.10 + 0.30)
        - 70.0 * np.sin(yn * np.pi * 4.1)
    )


def river_half_width(Y):
    yn = Y / float(H)
    narrow = np.exp(-((yn - 0.55) / 0.14) ** 2)
    return 310.0 - 44.0 * narrow + 28.0 * np.sin(yn * np.pi * 3.0)


def tile_patch_quilt(patch_arr, out_h, out_w, blend_noise, shift_y=0, shift_x=0):
    """Seamlessly fill (out_h, out_w, 3) using mirror-tiled real painted ground patch from pelennor_base_v3."""
    ph, pw = patch_arr.shape[:2]
    # Build 2x2 mirrored tile so edges are C0 continuous with zero hard borders
    m_h = np.concatenate([patch_arr, patch_arr[:, ::-1, :]], axis=1)
    m_full = np.concatenate([m_h, m_h[::-1, :, :]], axis=0)
    th, tw = m_full.shape[:2]
    yy = (np.arange(out_h) + shift_y) % th
    xx = (np.arange(out_w) + shift_x) % tw
    return m_full[np.ix_(yy, xx)]


def main():
    src = Image.open(ART_DIR / 'pelennor_base_v3_1796606447261.jpg').convert('RGB')
    sw, sh = src.size  # 1376 x 768

    # Working resolution: 3600 x 2000 (exact 0.5x of 7200 x 4000) -> upscaled cleanly to 7200 x 4000
    RW, RH = W // 2, H // 2  # 3600 x 2000
    s_scale = RW / float(W)
    Y_idx, X_idx = np.mgrid[:RH, :RW].astype(np.float32)
    X = X_idx / s_scale
    Y = Y_idx / s_scale

    # Multi-scale organic noise fields for seamless blending (NOT replacing painted grass!)
    n_macro = fbm(RW, RH, (380, 180, 84), (0.52, 0.31, 0.17))
    n_detail = fbm(RW, RH, (44, 20, 8, 3), (0.36, 0.30, 0.22, 0.12))
    n_blades = fbm(RW, RH, (12, 5, 2), (0.40, 0.38, 0.22))
    n_warp_x = make_noise(RW, RH, 150) * 145.0 + make_noise(RW, RH, 52) * 42.0
    n_warp_y = make_noise(RW, RH, 150) * 145.0 + make_noise(RW, RH, 52) * 42.0

    # ---- 1. EXTRACT AUTHENTIC HAND-PAINTED GRASS & WATER PATCHES FROM pelennor_base_v3 ----
    # Sample rich clean Pelennor meadow swatches straight from pelennor_base_v3 (no roads/water/mountains):
    # Swatch A: sunlit warm golden-olive western Pelennor meadow
    sw_a = np.asarray(
        src.crop((int(sw * 0.20), int(sh * 0.36), int(sw * 0.38), int(sh * 0.57))).resize((520, 440), Image.Resampling.LANCZOS),
        dtype=np.float32
    )
    # Swatch B: rich olive-green central/east Pelennor plains with subtle dark turf variation
    sw_b = np.asarray(
        src.crop((int(sw * 0.49), int(sh * 0.44), int(sw * 0.65), int(sh * 0.67))).resize((520, 460), Image.Resampling.LANCZOS),
        dtype=np.float32
    )
    # Swatch C: dappled northeast highland grass
    sw_c = np.asarray(
        src.crop((int(sw * 0.55), int(sh * 0.11), int(sw * 0.70), int(sh * 0.32))).resize((480, 420), Image.Resampling.LANCZOS),
        dtype=np.float32
    )
    # Real hand-painted deep teal ocean/river water swatch from pelennor_base_v3's own water!
    sw_water = np.asarray(
        src.crop((int(sw * 0.00), int(sh * 0.45), int(sw * 0.13), int(sh * 0.88))).resize((440, 760), Image.Resampling.LANCZOS),
        dtype=np.float32
    )

    q_a = tile_patch_quilt(sw_a, RH, RW, n_macro, shift_y=120, shift_x=210)
    q_b = tile_patch_quilt(sw_b, RH, RW, n_macro, shift_y=390, shift_x=470)
    q_c = tile_patch_quilt(sw_c, RH, RW, n_macro, shift_y=260, shift_x=90)

    # Organic sunlit-west to deeper-olive-east blend of REAL pelennor_base_v3 grass brushwork!
    east_f = smoothstep(800.0, 5600.0, X + n_macro * 520.0)
    w_b = np.clip(0.25 + 0.58 * east_f + 0.32 * n_macro, 0.0, 1.0)
    w_c = np.clip(0.35 * (1.0 - smoothstep(0.0, 2600.0, Y + n_macro * 320.0)) + 0.25 * make_noise(RW, RH, 190), 0.0, 0.7)
    base_grass = q_a * (1.0 - w_b[:, :, None]) + q_b * w_b[:, :, None]
    base_grass = base_grass * (1.0 - w_c[:, :, None]) + q_c * w_c[:, :, None]

    # Subtle large-scale lighting variation matching pelennor_base_v3's upper-left sunlight!
    sun_wash = 1.06 - 0.14 * smoothstep(2200.0, 6200.0, X + n_macro * 400.0) + 0.06 * np.sin((X * 0.35 + Y * 0.65) / 760.0 + n_macro * 1.4)
    base_grass = np.clip(base_grass * sun_wash[:, :, None], 0.0, 255.0)

    # ---- 2. EMBED THE FULL HAND-PAINTED PELENNOR HEARTLAND & MOUNT MINDOLLUIN FROM pelennor_base_v3! ----
    # Place pelennor_base_v3 scaled cleanly so its:
    # - Mount Mindolluin jagged alpine peaks sit RIGHT behind our larger Minas Tirith (2220, 1260)!
    # - Original painted Minas Tirith limestone plaza aligns directly beneath (2220, 1260)!
    # - Original painted muddy battle roads, boulders, scorch craters, and Pelennor defensive trenches
    #   span broadly across the massive Pelennor battlefield (x = 900..5200, y = 0..3400)!
    # In pelennor_base_v3 (1376x768):
    #   Minas Tirith plaza center is around u = 0.365, v = 0.275
    #   If we map pelennor_base_v3 at world size (6160 x 4380) anchored at (x0 = -30, y0 = 60):
    #   plaza maps to x = -30 + 0.365 * 6160 = 2218, y = 60 + 0.275 * 4380 = 1264 -> EXACT HIT ON (2220, 1260)!!
    map_w_world, map_h_world = 6260.0, 4440.0
    x0_world, y0_world = -65.0, 40.0
    u_src = (X - x0_world) / map_w_world
    v_src = (Y - y0_world) / map_h_world
    in_src = (u_src >= 0.0) & (u_src <= 1.0) & (v_src >= 0.0) & (v_src <= 1.0)

    # Bilinear/bicubic-clean sampling of pelennor_base_v3 into working (RW, RH) canvas
    # Resize src once to exact target pixel dimensions for crisp Lanczos quality
    tw_px = round(map_w_world * s_scale)
    th_px = round(map_h_world * s_scale)
    src_scaled = np.asarray(src.resize((tw_px, th_px), Image.Resampling.LANCZOS), dtype=np.float32)

    ox_px = round(x0_world * s_scale)
    oy_px = round(y0_world * s_scale)
    sx_i = np.clip(X_idx.astype(np.int32) - ox_px, 0, tw_px - 1)
    sy_i = np.clip(Y_idx.astype(np.int32) - oy_px, 0, th_px - 1)
    sampled = src_scaled[sy_i, sx_i]  # (RH, RW, 3)

    # Detect pelennor_base_v3's old surrounding SEA WATER and SANDY SHORELINES so we cleanly keep
    # 100% of the painted land/mountains/roads/craters/ditches while smoothly dissolving ONLY its old sea/beaches
    # into our matching pelennor_base_v3 grass quilt!
    sr, sg, sb = sampled[:, :, 0], sampled[:, :, 1], sampled[:, :, 2]
    # In pelennor_base_v3, water is teal/cyan-blue (b >= r - 2 and g >= r - 2), whereas grass/roads/earth have r > b + 15.
    # Mountains are bright grey/white (r~g~b > 110) and sit exclusively in v_src < 0.36, u_src in [0.06, 0.62].
    is_mtn_region = (u_src >= 0.04) & (u_src <= 0.62) & (v_src <= 0.37)
    raw_old_water = ((sb > sr - 8.0) & (sg > sr - 4.0) & (~is_mtn_region)) | (~in_src)
    # Expand water mask slightly so the old bright pale sandy coastline beaches of the island dissolve smoothly into meadow!
    # Also include the old bottom/left/right pale sand ring near the old water edges.
    old_water_img = Image.fromarray(np.uint8(raw_old_water * 255))
    # Dilate by ~58 working px (=116 world px) to swallow the old lake beach band cleanly, then softly blur!
    dilated_beach = old_water_img.filter(ImageFilter.MaxFilter(51)).filter(ImageFilter.MaxFilter(51))
    soft_sea = np.asarray(dilated_beach.filter(ImageFilter.GaussianBlur(radius=38)), dtype=np.float32) / 255.0
    # Add organic noise edge so the transition from original painted landmass to matching grass quilt is 100% invisible!
    keep_heartland = np.clip(1.0 - smoothstep(0.18, 0.72, soft_sea + n_detail * 0.14), 0.0, 1.0)
    # Keep 100% of Mount Mindolluin & upper sunlit northwest slope!
    keep_mtn_top = (1.0 - smoothstep(1050.0, 1550.0, Y + n_detail * 90.0)) * (1.0 - smoothstep(3700.0, 4400.0, X + n_detail * 120.0)) * smoothstep(200.0, 700.0, X)
    keep_heartland = np.maximum(keep_heartland, keep_mtn_top * smoothstep(0.0, 0.06, u_src) * smoothstep(0.0, 0.04, v_src + 0.02))

    # Composite: 100% authentic pelennor_base_v3 painted ground everywhere inside the heartland,
    # seamlessly expanding outward with pelennor_base_v3's own real painted grass quilt!
    canvas = base_grass * (1.0 - keep_heartland[:, :, None]) + sampled * keep_heartland[:, :, None]

    # ---- 3. EXPAND MOUNT MINDOLLUIN SLIGHTLY BEHIND LARGER MINAS TIRITH ----
    # Ensure a crisp alpine mountain backdrop hugs the top-left of Minas Tirith without blocking playable south/east/west plains
    mtn_y_cut = 860.0 + 185.0 * np.exp(-((X - 1540.0) / 560.0) ** 2) - 210.0 * smoothstep(2620.0, 3450.0, X)
    mtn_x_mask = smoothstep(560.0, 1120.0, X + n_detail * 140.0) * (1.0 - smoothstep(2920.0, 3680.0, X + n_detail * 140.0))
    mtn_y_mask = 1.0 - smoothstep(mtn_y_cut - 175.0, mtn_y_cut + 190.0, Y + n_detail * 120.0)
    city_d = np.hypot((X - MT_X) / 1.12, (Y - MT_Y) / 0.84)
    mtn_block_mask = np.clip(mtn_x_mask * mtn_y_mask * smoothstep(610.0, 815.0, city_d + n_detail * 45.0), 0.0, 1.0)

    # Gentle weathered limestone apron immediately beneath the larger Minas Tirith outer wall (r ~ 760)
    apron_mask = (1.0 - smoothstep(680.0, 960.0, city_d + n_detail * 65.0)) * (1.0 - mtn_block_mask * 0.78)
    limestone = np.array([186.0, 174.0, 142.0], dtype=np.float32) * (0.90 + 0.14 * n_detail[:, :, None] + 0.06 * n_blades[:, :, None])
    canvas = canvas * (1.0 - apron_mask[:, :, None] * 0.34) + limestone * (apron_mask[:, :, None] * 0.34)

    # ---- 4. EXTEND PELENNOR MUDDY BATTLE ROADS CLEANLY TO THE DISTANT OSGILIATH QUAYS ----
    # Connect pelennor_base_v3's existing painted roads smoothly onward to Osgiliath & the west Rohan road!
    rcx = river_center_x(Y)
    rhw = river_half_width(Y)
    dist_from_river = X - rcx
    abs_river_d = np.abs(dist_from_river)

    # Extension segments pick up right where pelennor_base_v3's painted roads taper off near x~4150..4600
    road_causeway_ext = dist_to_polyline(X, Y, [(3960, 2240), (4340, 2315), (4740, 2320), (5080, 2285), (5380, 2255)])
    road_north_ext = dist_to_polyline(X, Y, [(4260, 1180), (4640, 1290), (5040, 1420), (5460, 1520), (5660, 1545)])
    road_south_ext = dist_to_polyline(X, Y, [(3620, 2860), (4040, 2940), (4460, 2925), (4840, 2845), (5120, 2765)])
    road_west_rohan = dist_to_polyline(X, Y, [(1360, 2880), (960, 3060), (520, 3190), (0, 3300)])
    road_east_mordor1 = dist_to_polyline(X, Y, [(5980, 2190), (6360, 2125), (6760, 2020), (7200, 1920)])
    road_east_mordor2 = dist_to_polyline(X, Y, [(5700, 2890), (6180, 2980), (6680, 3090), (7200, 3190)])

    road_ext_d = np.minimum.reduce([road_causeway_ext, road_north_ext, road_south_ext, road_west_rohan, road_east_mordor1, road_east_mordor2])
    road_jitter = road_ext_d + n_detail * 24.0 + n_macro * 14.0
    road_mask = 1.0 - smoothstep(20.0, 68.0, road_jitter)
    # Match pelennor_base_v3's warm muddy brown road tone with subtle dark wheel ruts!
    ruts = np.exp(-((np.abs(road_jitter - 15.0)) / 5.5) ** 2) * road_mask
    road_col = np.array([116.0, 96.0, 62.0], dtype=np.float32) * (0.86 + 0.22 * n_detail[:, :, None] + 0.08 * n_blades[:, :, None])
    road_col = road_col * (1.0 - ruts[:, :, None] * 0.26)
    # Only fade in strongly outside pelennor_base_v3's already-painted inner roads
    ext_fade = np.clip(smoothstep(3820.0, 4280.0, X) + (1.0 - smoothstep(950.0, 1480.0, X)) + smoothstep(2720.0, 3100.0, Y), 0.0, 1.0)
    canvas = canvas * (1.0 - road_mask[:, :, None] * ext_fade[:, :, None] * 0.66) + road_col * (road_mask[:, :, None] * ext_fade[:, :, None] * 0.66)

    # ---- 5. RUINS OF OSGILIATH WEATHERED COBBLESTONE PLAZAS (BOTH BANKS OF DISTANT RIVER ANDUIN) ----
    osg_y = smoothstep(1260.0, 1650.0, Y) * (1.0 - smoothstep(2920.0, 3340.0, Y))
    osg_west = osg_y * (1.0 - smoothstep(rhw + 260.0, rhw + 740.0, -dist_from_river + n_detail * 135.0)) * smoothstep(rhw - 30.0, rhw + 55.0, -dist_from_river)
    osg_east = osg_y * (1.0 - smoothstep(rhw + 220.0, rhw + 680.0, dist_from_river + n_detail * 125.0)) * smoothstep(rhw - 30.0, rhw + 55.0, dist_from_river)
    osg_mask = np.clip(osg_west + osg_east, 0.0, 1.0)
    flag_x = np.abs(np.sin((X + n_detail * 14.0) * 0.11))
    flag_y = np.abs(np.sin((Y + n_detail * 14.0) * 0.11))
    mortar = smoothstep(0.0, 0.14, np.minimum(flag_x, flag_y))
    osg_stone = np.array([154.0, 146.0, 128.0], dtype=np.float32) * (0.76 + 0.24 * mortar[:, :, None]) * (0.86 + 0.22 * n_detail[:, :, None])
    moss = smoothstep(0.18, 0.90, n_macro + 0.45 * n_detail)
    osg_stone = osg_stone * (1.0 - moss[:, :, None] * 0.36) + np.array([86.0, 96.0, 44.0], dtype=np.float32) * (moss[:, :, None] * 0.36)
    canvas = canvas * (1.0 - osg_mask[:, :, None] * 0.72) + osg_stone * (osg_mask[:, :, None] * 0.72)

    # Subtle weathered stone causeway paving entering Osgiliath from the west
    cw_pave = (1.0 - smoothstep(18.0, 46.0, road_causeway_ext + n_detail * 10.0)) * smoothstep(4300.0, 4950.0, X)
    canvas = canvas * (1.0 - cw_pave[:, :, None] * 0.45) + osg_stone * (cw_pave[:, :, None] * 0.45)

    # ---- 6. MOODY MORDOR / ITHILIEN EASTERN BANK ATMOSPHERE ----
    east_bank = smoothstep(rhw - 15.0, rhw + 180.0, dist_from_river)
    canvas *= (1.0 - east_bank[:, :, None] * np.array([0.23, 0.25, 0.27], dtype=np.float32))

    # ---- 7. GREAT RIVER ANDUIN IN pelennor_base_v3'S EXACT PAINTERLY WATER & SANDY BEACH STYLE! ----
    shore_jitter = n_detail * 40.0 + n_blades * 10.0
    eff_d = abs_river_d + shore_jitter

    # Warm sunlit sandy shoreline & wet mud bank matching pelennor_base_v3's exact beach palette!
    bank_mask = 1.0 - smoothstep(rhw + 4.0, rhw + 96.0, eff_d)
    beach_sand = np.array([154.0, 138.0, 108.0], dtype=np.float32) * (0.86 + 0.18 * n_detail[:, :, None] + 0.08 * n_blades[:, :, None])
    wet_edge = 1.0 - smoothstep(rhw - 6.0, rhw + 36.0, eff_d)
    beach_sand = beach_sand * (1.0 - wet_edge[:, :, None] * 0.26)
    canvas = canvas * (1.0 - bank_mask[:, :, None] * 0.86) + beach_sand * (bank_mask[:, :, None] * 0.86)

    # Crisp bank drop-shadow along sunlit western bluff
    west_shadow = smoothstep(rhw - 16.0, rhw + 10.0, -dist_from_river + shore_jitter) * (1.0 - smoothstep(rhw + 10.0, rhw + 48.0, -dist_from_river + shore_jitter))
    canvas *= (1.0 - west_shadow[:, :, None] * 0.24)

    # Real painted dark-teal water texture from pelennor_base_v3 domain-warped along River Anduin!
    water_mask = 1.0 - smoothstep(rhw - 18.0, rhw + 12.0, eff_d)
    depth_f = 1.0 - smoothstep(0.0, rhw * 0.94, eff_d)

    q_water = tile_patch_quilt(sw_water, RH, RW, n_macro, shift_y=70, shift_x=130)
    rx = np.clip((X_idx + n_warp_x * 0.22).astype(np.int32), 0, RW - 1)
    ry = np.clip((Y_idx + n_warp_y * 0.22).astype(np.int32), 0, RH - 1)
    river_tex = q_water[ry, rx]

    col_shoal = np.array([68.0, 104.0, 96.0], dtype=np.float32)
    col_deep_tint = np.array([14.0, 48.0, 62.0], dtype=np.float32)
    river_col = col_shoal * (1.0 - depth_f[:, :, None]) + river_tex * depth_f[:, :, None]
    river_col = river_col * (1.0 - np.clip(depth_f - 0.45, 0, 1)[:, :, None] * 0.38) + col_deep_tint * (np.clip(depth_f - 0.45, 0, 1)[:, :, None] * 0.38)

    # Delicate coastal surf/foam line hugging both shores (just like pelennor_base_v3!)
    foam_1 = np.exp(-((eff_d - (rhw - 5.0)) / 7.5) ** 2) * smoothstep(-0.25, 0.72, n_blades + 0.28)
    foam_2 = np.exp(-((eff_d - (rhw - 28.0)) / 6.0) ** 2) * smoothstep(0.10, 0.85, n_detail + 0.15) * 0.52
    foam = np.clip(foam_1 + foam_2, 0.0, 1.0)
    river_col = river_col * (1.0 - foam[:, :, None] * 0.56) + np.array([224.0, 238.0, 236.0], dtype=np.float32) * (foam[:, :, None] * 0.56)

    canvas = canvas * (1.0 - water_mask[:, :, None]) + river_col * water_mask[:, :, None]

    # ---- 8. UPSCALE TO FULL 7200x4000 WITH CRISP PAINTERLY GRAIN ----
    im_mid = Image.fromarray(np.uint8(np.clip(canvas, 0, 255)), 'RGB')
    im_hi = im_mid.resize((W, H), Image.Resampling.LANCZOS)
    im_hi = im_hi.filter(ImageFilter.UnsharpMask(radius=1.5, percent=106, threshold=2))
    hi_arr = np.asarray(im_hi, dtype=np.float32)
    micro = rng.normal(0.0, 2.0, size=(H, W)).astype(np.float32)
    hi_arr = np.clip(hi_arr + micro[:, :, None], 0, 255)
    out = Image.fromarray(np.uint8(hi_arr), 'RGB')
    out_path = GAME_DIR / 'world.jpg'
    out.save(out_path, quality=86, subsampling=0, optimize=True)
    print(f'Saved {out_path} ({W}x{H}, {out_path.stat().st_size // 1024} KB)')

    # ---- 9. EXPORT PIXEL-ACCURATE 288x160 NAVIGATION GRID (cell=25px) ----
    gy, gx = np.mgrid[:ROWS, :COLS].astype(np.float32)
    wx = (gx + 0.5) * float(CELL)
    wy = (gy + 0.5) * float(CELL)
    w_grid = np.asarray(Image.fromarray(np.uint8(water_mask * 255)).resize((COLS, ROWS), Image.Resampling.BILINEAR)) > 115
    m_grid = np.asarray(Image.fromarray(np.uint8(mtn_block_mask * 255)).resize((COLS, ROWS), Image.Resampling.BILINEAR)) > 115
    river_core = np.abs(wx - river_center_x(wy)) < (river_half_width(wy) - 18.0)
    w_grid = w_grid | river_core

    grid = np.zeros((ROWS, COLS), dtype=np.uint8)
    grid[w_grid] = 1
    grid[m_grid & (~w_grid)] = 2

    flat = grid.flatten()
    packed = bytearray((len(flat) + 3) // 4)
    for i, val in enumerate(flat):
        packed[i >> 2] |= int(val & 3) << ((i & 3) * 2)
    b64 = base64.b64encode(bytes(packed)).decode('ascii')

    nav_js = (
        f'// Auto-generated pixel-accurate {COLS}x{ROWS} terrain grid (cell={CELL}px, {W}x{H})\n'
        '// 0 = walkable Pelennor/Osgiliath land, 1 = River Anduin water, 2 = Mount Mindolluin cliffs\n'
        f'const TERRAIN_GRID_COLS={COLS},TERRAIN_GRID_ROWS={ROWS},TERRAIN_CELL={CELL};\n'
        f'const TERRAIN_GRID_B64="{b64}";\n'
    )
    (GAME_DIR / 'terrain_grid.js').write_text(nav_js)
    print(f'Saved terrain_grid.js ({COLS}x{ROWS}: land={(grid==0).sum()}, river={(grid==1).sum()}, mtn={(grid==2).sum()})')

    out.resize((1620, 900), Image.Resampling.LANCZOS).save('LOTR/art-raw/river_map_preview.jpg', quality=92)
    print('Saved LOTR/art-raw/river_map_preview.jpg')


if __name__ == '__main__':
    main()
