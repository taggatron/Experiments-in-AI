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
MT_X, MT_Y = 2000.0, 1070.0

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


def organic_patch_fill(patch_arr, out_h, out_w, warp_x, warp_y, shift_y=0, shift_x=0):
    """Non-periodic domain-warped grass synthesis from a pure road-free painted swatch (ZERO diamond seams!)."""
    # Build seamless periodic wrap via cosine-blended half-shift overlap (Wang-style overlap blend, no hard mirror axes!)
    ph, pw = patch_arr.shape[:2]
    # Softly remove any macro brightness gradient across the swatch so it tiles invisibly
    mean_rgb = patch_arr.mean(axis=(0, 1), keepdims=True)
    # 2D blurred low-freq component
    blur = np.asarray(
        Image.fromarray(np.uint8(np.clip(patch_arr, 0, 255))).filter(ImageFilter.GaussianBlur(radius=max(12, min(ph, pw) // 5))),
        dtype=np.float32
    )
    high_detail = patch_arr - blur + mean_rgb

    # Two independent overlapping grids shifted by half-tile + organic domain warp -> zero visible repetition!
    yy, xx = np.mgrid[:out_h, :out_w].astype(np.float32)
    wx = xx + warp_x * 0.08 + shift_x
    wy = yy + warp_y * 0.08 + shift_y

    ix0 = np.mod(wx.astype(np.int32), pw)
    iy0 = np.mod(wy.astype(np.int32), ph)
    ix1 = np.mod((wx + pw * 0.5).astype(np.int32), pw)
    iy1 = np.mod((wy + ph * 0.5).astype(np.int32), ph)

    # Smooth periodic weight peaking away from tile seams
    u0 = np.mod(wx, pw) / float(pw)
    v0 = np.mod(wy, ph) / float(ph)
    w0 = (np.sin(u0 * np.pi) * np.sin(v0 * np.pi)) ** 1.4
    u1 = np.mod(wx + pw * 0.5, pw) / float(pw)
    v1 = np.mod(wy + ph * 0.5, ph) / float(ph)
    w1 = (np.sin(u1 * np.pi) * np.sin(v1 * np.pi)) ** 1.4
    denom = np.maximum(1e-4, w0 + w1)

    c0 = high_detail[iy0, ix0]
    c1 = high_detail[iy1, ix1]
    return np.clip((c0 * w0[:, :, None] + c1 * w1[:, :, None]) / denom[:, :, None], 0.0, 255.0)


def main():
    src = Image.open(ART_DIR / 'pelennor_base_v3_1796606447261.jpg').convert('RGB')
    sw, sh = src.size  # 1376 x 768

    RW, RH = W // 2, H // 2  # 3600 x 2000
    s_scale = RW / float(W)
    Y_idx, X_idx = np.mgrid[:RH, :RW].astype(np.float32)
    X = X_idx / s_scale
    Y = Y_idx / s_scale

    n_macro = fbm(RW, RH, (380, 180, 84), (0.52, 0.31, 0.17))
    n_detail = fbm(RW, RH, (44, 20, 8, 3), (0.36, 0.30, 0.22, 0.12))
    n_blades = fbm(RW, RH, (12, 5, 2), (0.40, 0.38, 0.22))
    n_warp_x = make_noise(RW, RH, 160) * 180.0 + make_noise(RW, RH, 56) * 48.0
    n_warp_y = make_noise(RW, RH, 160) * 180.0 + make_noise(RW, RH, 56) * 48.0

    # ---- 1. PURE, ROAD-FREE, CRATER-FREE HAND-PAINTED MEADOW & WATER SWATCHES FROM pelennor_base_v3 ----
    # Verified visually on pelennor_base_v3 (1376x768):
    # Swatch A (sunlit golden-olive meadow, left of SW road): u=0.22..0.34, v=0.35..0.52 (100% pure meadow!)
    sw_a = np.asarray(
        src.crop((int(sw * 0.22), int(sh * 0.35), int(sw * 0.34), int(sh * 0.52))).resize((380, 340), Image.Resampling.LANCZOS),
        dtype=np.float32
    )
    # Swatch B (rich olive meadow, between south & SE roads): u=0.45..0.54, v=0.48..0.67 (100% pure meadow!)
    sw_b = np.asarray(
        src.crop((int(sw * 0.45), int(sh * 0.48), int(sw * 0.54), int(sh * 0.67))).resize((360, 380), Image.Resampling.LANCZOS),
        dtype=np.float32
    )
    # Swatch C (lush upper-east meadow, above NE road): u=0.52..0.63, v=0.04..0.22 (100% pure meadow!)
    sw_c = np.asarray(
        src.crop((int(sw * 0.52), int(sh * 0.04), int(sw * 0.63), int(sh * 0.22))).resize((380, 340), Image.Resampling.LANCZOS),
        dtype=np.float32
    )
    # Pure open dark-teal water swatch from pelennor_base_v3's far-right sea: u=0.88..0.99, v=0.25..0.75 (100% pure water!)
    sw_water = np.asarray(
        src.crop((int(sw * 0.88), int(sh * 0.25), int(sw * 0.99), int(sh * 0.75))).resize((340, 620), Image.Resampling.LANCZOS),
        dtype=np.float32
    )

    q_a = organic_patch_fill(sw_a, RH, RW, n_warp_x, n_warp_y, shift_y=90, shift_x=170)
    q_b = organic_patch_fill(sw_b, RH, RW, -n_warp_y * 0.8, n_warp_x * 0.8, shift_y=310, shift_x=240)
    q_c = organic_patch_fill(sw_c, RH, RW, n_warp_x * 0.7, -n_warp_y * 0.9, shift_y=180, shift_x=50)

    east_f = smoothstep(700.0, 5800.0, X + n_macro * 540.0)
    w_b = np.clip(0.20 + 0.65 * east_f + 0.34 * n_macro, 0.0, 1.0)
    w_c = np.clip(0.32 * (1.0 - smoothstep(0.0, 2400.0, Y + n_macro * 320.0)) + 0.24 * make_noise(RW, RH, 190), 0.0, 0.65)
    base_grass = q_a * (1.0 - w_b[:, :, None]) + q_b * w_b[:, :, None]
    base_grass = base_grass * (1.0 - w_c[:, :, None]) + q_c * w_c[:, :, None]

    # Natural sunlit cloud-dappled Pelennor pasture variation
    sun_wash = 1.05 - 0.14 * smoothstep(2200.0, 6400.0, X + n_macro * 420.0) + 0.07 * np.sin((X * 0.36 + Y * 0.64) / 760.0 + n_macro * 1.6)
    base_grass = np.clip(base_grass * sun_wash[:, :, None], 0.0, 255.0)

    # ---- 2. EMBED THE FULL HAND-PAINTED PELENNOR HEARTLAND & MOUNT MINDOLLUIN FROM pelennor_base_v3! ----
    # Anchored cleanly at y0_world = 0.0 so top mountain ridges reach y = 0 with zero clamping blur!
    map_w_world, map_h_world = 6260.0, 4480.0
    x0_world, y0_world = -65.0, 0.0
    u_src = (X - x0_world) / map_w_world
    v_src = (Y - y0_world) / map_h_world
    in_src = (u_src >= 0.0) & (u_src <= 1.0) & (v_src >= 0.0) & (v_src <= 1.0)

    tw_px = round(map_w_world * s_scale)
    th_px = round(map_h_world * s_scale)
    src_scaled = np.asarray(src.resize((tw_px, th_px), Image.Resampling.LANCZOS), dtype=np.float32)

    ox_px = round(x0_world * s_scale)
    oy_px = round(y0_world * s_scale)
    sx_i = np.clip(X_idx.astype(np.int32) - ox_px, 0, tw_px - 1)
    sy_i = np.clip(Y_idx.astype(np.int32) - oy_px, 0, th_px - 1)
    sampled = src_scaled[sy_i, sx_i]

    # Detect old sea water + surrounding beaches of pelennor_base_v3 cleanly (including far-left bay!)
    sr, sg, sb = sampled[:, :, 0], sampled[:, :, 1], sampled[:, :, 2]
    is_mtn_region = (u_src >= 0.04) & (u_src <= 0.60) & (v_src <= 0.37)
    raw_old_water = (
        ((sb > sr - 10.0) & (sg > sr - 6.0) & (~is_mtn_region))
        | ((u_src < 0.13) & (v_src > 0.18))   # cleanly remove left-side bay & pale beach strip!
        | (~in_src)
    )
    old_water_img = Image.fromarray(np.uint8(raw_old_water * 255))
    dilated_beach = old_water_img.filter(ImageFilter.MaxFilter(55)).filter(ImageFilter.MaxFilter(55))
    soft_sea = np.asarray(dilated_beach.filter(ImageFilter.GaussianBlur(radius=42)), dtype=np.float32) / 255.0
    keep_heartland = np.clip(1.0 - smoothstep(0.16, 0.72, soft_sea + n_detail * 0.14), 0.0, 1.0)
    # Preserve 100% of Mount Mindolluin & sunlit NW slope!
    keep_mtn_top = (1.0 - smoothstep(980.0, 1500.0, Y + n_detail * 90.0)) * (1.0 - smoothstep(3650.0, 4350.0, X + n_detail * 120.0)) * smoothstep(100.0, 520.0, X)
    keep_heartland = np.maximum(keep_heartland, keep_mtn_top * smoothstep(0.0, 0.05, u_src))

    canvas = base_grass * (1.0 - keep_heartland[:, :, None]) + sampled * keep_heartland[:, :, None]

    # ---- 3. MOUNT MINDOLLUIN CLIFF MASK & HIGHLAND LIMESTONE APRON ----
    # Match the real sweeping NE + central + SW Mount Mindolluin mountain ridges on pelennor_base_v3!
    mtn_y_cut = 940.0 + 480.0 * np.exp(-((X - 1220.0) / 520.0) ** 2) - 210.0 * smoothstep(2540.0, 3360.0, X)
    mtn_x_mask = smoothstep(520.0, 1040.0, X + n_detail * 120.0) * (1.0 - smoothstep(2760.0, 3480.0, X + n_detail * 120.0))
    mtn_y_mask = 1.0 - smoothstep(mtn_y_cut - 165.0, mtn_y_cut + 175.0, Y + n_detail * 110.0)
    city_dx = X - MT_X
    city_dy = (Y - MT_Y) / 0.72
    city_r = np.hypot(city_dx, city_dy)
    city_a = np.arctan2(city_dy, city_dx)
    # Keep the entire obtuse Minas Tirith city amphitheatre (-0.82 .. +2.58, r <= 795) 100% walkable!
    in_city_fan = (city_r <= 805.0) & (city_a >= -0.82) & (city_a <= 2.58)
    in_summit = city_r <= 210.0
    mtn_block_mask = np.clip(mtn_x_mask * mtn_y_mask * (~(in_city_fan | in_summit)).astype(np.float32), 0.0, 1.0)

    city_d = np.hypot((X - MT_X) / 1.12, (Y - MT_Y) / 0.84)
    apron_mask = (1.0 - smoothstep(680.0, 940.0, city_d + n_detail * 65.0)) * (1.0 - mtn_block_mask * 0.85)
    limestone = np.array([186.0, 174.0, 142.0], dtype=np.float32) * (0.90 + 0.14 * n_detail[:, :, None] + 0.06 * n_blades[:, :, None])
    canvas = canvas * (1.0 - apron_mask[:, :, None] * 0.28) + limestone * (apron_mask[:, :, None] * 0.28)

    # ---- 4. EXTEND PELENNOR MUDDY BATTLE ROADS SMOOTHLY TO DISTANT OSGILIATH QUAYS ----
    rcx = river_center_x(Y)
    rhw = river_half_width(Y)
    dist_from_river = X - rcx
    abs_river_d = np.abs(dist_from_river)

    road_causeway_ext = dist_to_polyline(X, Y, [(3940, 2240), (4340, 2310), (4740, 2315), (5080, 2285), (5380, 2255)])
    road_north_ext = dist_to_polyline(X, Y, [(4260, 1180), (4640, 1290), (5040, 1420), (5460, 1520), (5660, 1545)])
    road_south_ext = dist_to_polyline(X, Y, [(3620, 2860), (4040, 2940), (4460, 2925), (4840, 2845), (5120, 2765)])
    road_west_rohan = dist_to_polyline(X, Y, [(1440, 2840), (980, 3050), (520, 3190), (0, 3300)])
    road_east_mordor1 = dist_to_polyline(X, Y, [(5980, 2190), (6360, 2125), (6760, 2020), (7200, 1920)])
    road_east_mordor2 = dist_to_polyline(X, Y, [(5700, 2890), (6180, 2980), (6680, 3090), (7200, 3190)])

    road_ext_d = np.minimum.reduce([road_causeway_ext, road_north_ext, road_south_ext, road_west_rohan, road_east_mordor1, road_east_mordor2])
    road_jitter = road_ext_d + n_detail * 24.0 + n_macro * 14.0
    road_mask = 1.0 - smoothstep(20.0, 68.0, road_jitter)
    ruts = np.exp(-((np.abs(road_jitter - 15.0)) / 5.5) ** 2) * road_mask
    road_col = np.array([116.0, 96.0, 62.0], dtype=np.float32) * (0.86 + 0.22 * n_detail[:, :, None] + 0.08 * n_blades[:, :, None])
    road_col = road_col * (1.0 - ruts[:, :, None] * 0.26)
    ext_fade = np.clip(smoothstep(3820.0, 4280.0, X) + (1.0 - smoothstep(1050.0, 1540.0, X)) + smoothstep(2760.0, 3160.0, Y), 0.0, 1.0)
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

    cw_pave = (1.0 - smoothstep(18.0, 46.0, road_causeway_ext + n_detail * 10.0)) * smoothstep(4300.0, 4950.0, X)
    canvas = canvas * (1.0 - cw_pave[:, :, None] * 0.45) + osg_stone * (cw_pave[:, :, None] * 0.45)

    # ---- 6. MOODY MORDOR / ITHILIEN EASTERN BANK ATMOSPHERE ----
    east_bank = smoothstep(rhw - 15.0, rhw + 180.0, dist_from_river)
    canvas *= (1.0 - east_bank[:, :, None] * np.array([0.23, 0.25, 0.27], dtype=np.float32))

    # ---- 7. GREAT RIVER ANDUIN IN pelennor_base_v3'S EXACT PAINTERLY WATER & SANDY BEACH STYLE! ----
    shore_jitter = n_detail * 40.0 + n_blades * 10.0
    eff_d = abs_river_d + shore_jitter

    bank_mask = 1.0 - smoothstep(rhw + 4.0, rhw + 96.0, eff_d)
    beach_sand = np.array([154.0, 138.0, 108.0], dtype=np.float32) * (0.86 + 0.18 * n_detail[:, :, None] + 0.08 * n_blades[:, :, None])
    wet_edge = 1.0 - smoothstep(rhw - 6.0, rhw + 36.0, eff_d)
    beach_sand = beach_sand * (1.0 - wet_edge[:, :, None] * 0.26)
    canvas = canvas * (1.0 - bank_mask[:, :, None] * 0.86) + beach_sand * (bank_mask[:, :, None] * 0.86)

    west_shadow = smoothstep(rhw - 16.0, rhw + 10.0, -dist_from_river + shore_jitter) * (1.0 - smoothstep(rhw + 10.0, rhw + 48.0, -dist_from_river + shore_jitter))
    canvas *= (1.0 - west_shadow[:, :, None] * 0.24)

    water_mask = 1.0 - smoothstep(rhw - 18.0, rhw + 12.0, eff_d)
    depth_f = 1.0 - smoothstep(0.0, rhw * 0.94, eff_d)

    # Clean pure open teal water from pelennor_base_v3 domain-warped organically (ZERO rocks/land streaks!)
    river_tex = organic_patch_fill(sw_water, RH, RW, n_warp_x * 0.55, n_warp_y * 0.55, shift_y=70, shift_x=110)
    col_shoal = np.array([62.0, 102.0, 96.0], dtype=np.float32)
    col_deep_tint = np.array([16.0, 52.0, 66.0], dtype=np.float32)
    river_col = col_shoal * (1.0 - depth_f[:, :, None]) + river_tex * depth_f[:, :, None]
    river_col = river_col * (1.0 - np.clip(depth_f - 0.40, 0, 1)[:, :, None] * 0.42) + col_deep_tint * (np.clip(depth_f - 0.40, 0, 1)[:, :, None] * 0.42)

    # Subtle sunlit current ripples
    w_glint = smoothstep(0.18, 1.05, n_detail * 0.65 + n_blades * 0.35)
    river_col += w_glint[:, :, None] * np.array([22.0, 38.0, 42.0], dtype=np.float32) * (0.4 + 0.6 * depth_f[:, :, None])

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
    micro = rng.normal(0.0, 1.9, size=(H, W)).astype(np.float32)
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
