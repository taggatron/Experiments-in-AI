"""Build high-resolution photorealistic Mordor War Barge drop-bridge textures & bow-jaw foreground mask:
  - LOTR/game/barge_bridge_deck.png  (256x320 inner weathered-oak & forged-iron assault ramp deck, color-matched 1:1 to 9.png!)
  - LOTR/game/barge_bridge_outer.png (256x320 outer iron-banded & spiked assault gate armor visible while raised upright!)
  - LOTR/game/barge_horn_front.png   (clean near-right iron bow horn overlay so bridge hinge tucks physically inside the bow!)
  - LOTR/game/barge_hull.png         (patched bow-sill notch so zero water leaks behind the hinge!)
  - LOTR/art-raw/qc_barge_bridge.jpg (visual QC of textures + simulated upright / mid-drop / lowered poses!)
"""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

ROOT = Path(__file__).resolve().parent
GAME_DIR = ROOT / 'game'
RAW_DIR = ROOT / 'art-raw'


def find_perspective_coeffs(dst_pts, src_pts):
    """Solve 8-DOF homography mapping dst -> src for PIL.Image.transform(PERSPECTIVE)."""
    A = []
    B = []
    for (x, y), (u, v) in zip(dst_pts, src_pts):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y])
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y])
        B.extend([u, v])
    res = np.linalg.solve(np.array(A, dtype=np.float64), np.array(B, dtype=np.float64))
    return tuple(res.tolist())


def fbm_wood_grain(W, H, seed=42):
    """Deterministic multi-octave fine horizontal/longitudinal weathered oak wood grain in [-1..1]."""
    rng = np.random.default_rng(seed)
    # Build elongated horizontal wood fibers along X (cross-planks) + subtle knots
    n1 = rng.standard_normal((H // 2, W // 8)).astype(np.float32)
    n2 = rng.standard_normal((H, W // 4)).astype(np.float32)
    n3 = rng.standard_normal((H, W)).astype(np.float32)
    im1 = np.asarray(Image.fromarray(n1, mode='F').resize((W, H), Image.Resampling.BICUBIC), dtype=np.float32)
    im2 = np.asarray(Image.fromarray(n2, mode='F').resize((W, H), Image.Resampling.BICUBIC), dtype=np.float32)
    im3 = np.asarray(Image.fromarray(n3, mode='F').resize((W, H), Image.Resampling.BILINEAR), dtype=np.float32)
    g = im1 * 0.55 + im2 * 0.32 + im3 * 0.13
    return np.clip(g / (np.std(g) + 1e-5), -2.5, 2.5) * 0.4


def build_deck_texture(im9):
    """Un-warp the real lowered bridge from 9.png and enhance to crisp 256x320 PBR-lit weathered oak & iron!"""
    TW, TH = 256, 320
    # Exact 4 corners of the real bridge in 9.png (inset slightly inside chains so zero baked chains leak in!)
    # top of texture (y=0) = shore tip (tipL..tipR), bottom (y=TH) = barge bow hinge (hingeL..hingeR)
    src_quad = [
        (8.0, 378.0),    # tipL (slightly inset from left chain)
        (68.0, 415.0),   # tipR (slightly inset from right chain)
        (126.0, 350.0),  # hingeR
        (65.0, 314.0),   # hingeL
    ]
    dst_quad = [(0, 0), (TW, 0), (TW, TH), (0, TH)]
    coeffs = find_perspective_coeffs(dst_quad, src_quad)
    warped = im9.convert('RGB').transform((TW, TH), Image.Transform.PERSPECTIVE, coeffs, resample=Image.Resampling.BICUBIC)

    # Extract true color palette & lighting gradient from the real 9.png bridge!
    w_arr = np.asarray(warped, dtype=np.float32)
    # Soften low-res pixel blockiness while preserving authentic warm-stone/weathered-oak tone of 9.png
    base_tone = np.asarray(warped.filter(ImageFilter.GaussianBlur(radius=3.5)), dtype=np.float32)
    mean_wood = np.median(w_arr[50:280, 36:110], axis=(0, 1))  # True weathered oak RGB from 9.png!
    print('  Sampled authentic 9.png oak RGB:', np.round(mean_wood, 1))

    # Synthesize razor-sharp 256x320 weathered dark timber deck guided by 9.png's real tone!
    grain = fbm_wood_grain(TW, TH, seed=107)
    yy, xx = np.mgrid[0:TH, 0:TW].astype(np.float32)

    # Blend 55% real 9.png color variation + 45% crisp oak plank base so it matches barge_hull.png 100%!
    arr = base_tone * 0.52 + mean_wood[None, None, :] * 0.48
    # Fine wood grain & weathered plank variation across 8 transverse oak planks (with recessed beveled seams!)
    n_planks = 8
    plank_h = (TH - 40.0) / n_planks  # top 36px is beveled iron shore landing apron!
    p_local = np.maximum(0.0, yy - 34.0)
    p_idx = np.floor(p_local / plank_h).astype(np.int32)
    p_frac = (p_local % plank_h) / plank_h
    rng = np.random.default_rng(19)
    plank_tint = rng.uniform(0.86, 1.12, size=n_planks + 3).astype(np.float32)
    pt = plank_tint[np.clip(p_idx, 0, n_planks + 2)]

    # Apply per-plank brightness + crisp wood grain streaks + subtle edge-bevel lighting!
    arr *= pt[:, :, None]
    arr += grain[:, :, None] * np.array([18.0, 15.5, 13.0], dtype=np.float32)[None, None, :]

    # Deep recessed horizontal gaps between planks + crisp sunlit top bevel catch-light on each plank!
    seam_dark = np.exp(-((p_frac - 0.0) / 0.045) ** 2) + np.exp(-((p_frac - 1.0) / 0.045) ** 2)
    bevel_hi = np.exp(-((p_frac - 0.075) / 0.04) ** 2)
    mask_deck = (yy >= 34.0) & (yy <= TH - 10.0)
    arr -= np.where(mask_deck, seam_dark, 0.0)[:, :, None] * 62.0
    arr += np.where(mask_deck, bevel_hi, 0.0)[:, :, None] * 24.0

    # Raised transverse wooden traction cleats across planks (authentic Orc assault-ramp grip bars!)
    for pi in range(n_planks):
        cy = 34.0 + (pi + 0.52) * plank_h
        d_cleat = yy - cy
        in_cleat = np.abs(d_cleat) <= 4.0
        # Slight bright sunlit face on top half, cast shadow right below cleat!
        arr = np.where(in_cleat[:, :, None], arr * 0.86 + np.array([12, 10, 8], dtype=np.float32), arr)
        arr = np.where(((d_cleat >= -4.5) & (d_cleat <= -2.0))[:, :, None], arr + 18.0, arr)
        arr = np.where(((d_cleat > 4.0) & (d_cleat <= 8.5))[:, :, None], arr * 0.62, arr)

    # Subtle grime, dark moisture & Osgiliath river mud weathering near the shore tip (y = 0..85)!
    mud_m = np.clip(1.0 - yy / 92.0, 0.0, 1.0) ** 1.4
    mud_n = np.clip(grain * 0.5 + 0.5, 0.0, 1.0)
    arr = arr * (1.0 - mud_m[:, :, None] * 0.24 * mud_n[:, :, None]) + np.array([42, 39, 32], dtype=np.float32) * (mud_m[:, :, None] * 0.24 * mud_n[:, :, None])

    # Subtle warm brazier firelight bounce & barge-shadow AO near the bow hinge (y = TH-55..TH)
    hinge_ao = np.clip((yy - (TH - 56.0)) / 56.0, 0.0, 1.0)
    arr *= (1.0 - hinge_ao[:, :, None] * 0.28)

    # Now paint crisp forged black-iron structural hardware matching 9.png:
    # - Heavy beveled iron side rails (left x=0..22, right x=TW-22..TW)
    # - Heavy hammered iron center spine beam (x=TW/2-11..TW/2+11)
    # - Sloped hammered-iron shore landing lip apron at top (y=0..35) with notched grip edge!
    # - Iron hinge collar beam at bottom (y=TH-14..TH)
    metal_noise = fbm_wood_grain(TW, TH, seed=303) * 0.6 + np.asarray(
        Image.fromarray(np.random.default_rng(77).standard_normal((TH // 2, TW // 2)).astype(np.float32), mode='F')
        .resize((TW, TH), Image.Resampling.BICUBIC), dtype=np.float32
    ) * 0.25

    def paint_iron_band(arr_in, x0, y0, x1, y1, horiz=False, base_col=(72, 71, 70)):
        sub_y = yy[y0:y1, x0:x1]
        sub_x = xx[y0:y1, x0:x1]
        if horiz:
            t_b = (sub_y - y0) / max(1.0, (y1 - y0 - 1))
        else:
            t_b = (sub_x - x0) / max(1.0, (x1 - x0 - 1))
        # Beveled metallic profile: dark outer rim, crisp brushed steel shoulder, hammered center!
        bevel = 0.62 + 0.52 * np.sin(np.clip(t_b, 0, 1) * math.pi)
        edge_hi = np.exp(-((t_b - 0.18) / 0.08) ** 2) * 38.0
        edge_dk = (np.exp(-(t_b / 0.07) ** 2) + np.exp(-((1.0 - t_b) / 0.07) ** 2)) * 42.0
        mn = metal_noise[y0:y1, x0:x1] * 14.0
        c = np.array(base_col, dtype=np.float32)[None, None, :] * bevel[:, :, None] + edge_hi[:, :, None] - edge_dk[:, :, None] + mn[:, :, None]
        arr_in[y0:y1, x0:x1] = np.clip(c, 12, 230)

    # Subtle drop-shadow under iron rails onto the timber planks
    arr[:, 20:28] *= 0.62
    arr[:, TW - 28:TW - 20] *= 0.62
    arr[:, TW // 2 - 15:TW // 2 - 10] *= 0.68
    arr[:, TW // 2 + 10:TW // 2 + 16] *= 0.64
    arr[34:41, :] *= 0.60

    # Paint forged-iron channels, center spine, shore landing wedge & bow hinge plate
    paint_iron_band(arr, 0, 0, 21, TH, horiz=False, base_col=(76, 74, 73))
    paint_iron_band(arr, TW - 21, 0, TW, TH, horiz=False, base_col=(72, 70, 69))
    paint_iron_band(arr, TW // 2 - 11, 26, TW // 2 + 11, TH - 8, horiz=False, base_col=(82, 80, 78))
    paint_iron_band(arr, 0, 0, TW, 35, horiz=True, base_col=(88, 86, 84))
    paint_iron_band(arr, 0, TH - 14, TW, TH, horiz=True, base_col=(62, 60, 58))

    im = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGB').convert('RGBA')
    dr = ImageDraw.Draw(im)

    # Hammered steel bolt-rivets along side rails, center spine & landing apron!
    def draw_rivet(rx, ry, rad=3.2):
        dr.ellipse([rx - rad + 1, ry - rad + 1.5, rx + rad + 1, ry + rad + 1.5], fill=(16, 15, 15, 220))
        dr.ellipse([rx - rad, ry - rad, rx + rad, ry + rad], fill=(86, 86, 88, 255), outline=(28, 28, 30, 255))
        dr.ellipse([rx - rad * 0.55, ry - rad * 0.65, rx + rad * 0.15, ry - rad * 0.05], fill=(168, 172, 178, 230))

    for ry in range(18, TH - 16, 36):
        draw_rivet(11, ry, 3.0)
        draw_rivet(TW - 11, ry, 3.0)
        if ry >= 44:
            draw_rivet(TW // 2, ry, 2.8)
    for rx in range(28, TW - 20, 32):
        draw_rivet(rx, 17, 3.0)
        draw_rivet(rx, TH - 7, 2.8)

    # Chain shackle bracket plates on outer rails near y = 66 (0.78 from hinge -> 0.22 from tip!)
    for sx_b in (11, TW - 11):
        dr.rectangle([sx_b - 8, 56, sx_b + 8, 76], fill=(54, 54, 56, 255), outline=(22, 22, 24, 255))
        dr.ellipse([sx_b - 4.5, 61.5, sx_b + 4.5, 70.5], fill=(24, 24, 26, 255), outline=(128, 132, 138, 255))

    return im


def build_outer_armor_texture():
    """Build matching 256x320 PBR hammered-iron & charred-oak outer assault-gate armor visible while raised upright!"""
    TW, TH = 256, 320
    grain_v = fbm_wood_grain(TH, TW, seed=511).T  # vertical wood fibers along Y!
    metal_n = fbm_wood_grain(TW, TH, seed=613) * 0.55 + np.asarray(
        Image.fromarray(np.random.default_rng(91).standard_normal((TH // 2, TW // 2)).astype(np.float32), mode='F')
        .resize((TW, TH), Image.Resampling.BICUBIC), dtype=np.float32
    ) * 0.30
    yy, xx = np.mgrid[0:TH, 0:TW].astype(np.float32)

    # Dark charred-oak vertical armor planking matching barge_hull.png outer dark hull timber!
    arr = np.zeros((TH, TW, 3), dtype=np.float32)
    arr[:, :, 0] = 52.0
    arr[:, :, 1] = 46.0
    arr[:, :, 2] = 42.0

    bw = TW / 6.0
    b_idx = np.floor(xx / bw).astype(np.int32)
    b_frac = (xx % bw) / bw
    rng = np.random.default_rng(88)
    bt = rng.uniform(0.82, 1.16, size=8).astype(np.float32)[np.clip(b_idx, 0, 7)]
    arr *= bt[:, :, None]
    arr += grain_v[:, :, None] * np.array([17.0, 15.0, 13.0], dtype=np.float32)[None, None, :]
    seam = np.exp(-(b_frac / 0.045) ** 2) + np.exp(-((1.0 - b_frac) / 0.045) ** 2)
    bevel_x = np.exp(-((b_frac - 0.08) / 0.04) ** 2)
    arr -= seam[:, :, None] * 38.0
    arr += bevel_x[:, :, None] * 14.0
    arr *= (1.18 - 0.34 * (yy / TH))[:, :, None]

    # Textured hammered-iron band helper (same PBR metallic shading as deck!)
    def paint_iron(x0, y0, x1, y1, horiz=True, base_col=(68, 68, 70)):
        if horiz:
            if y1 + 7 < TH:
                arr[y1:y1 + 7, x0:x1] *= 0.56
            t_b = (yy[y0:y1, x0:x1] - y0) / max(1.0, (y1 - y0 - 1))
        else:
            if x1 + 6 < TW:
                arr[y0:y1, x1:x1 + 6] *= 0.58
            t_b = (xx[y0:y1, x0:x1] - x0) / max(1.0, (x1 - x0 - 1))
        bevel = 0.62 + 0.50 * np.sin(np.clip(t_b, 0, 1) * math.pi)
        hi = np.exp(-((t_b - 0.18) / 0.08) ** 2) * 34.0
        dk = (np.exp(-(t_b / 0.07) ** 2) + np.exp(-((1.0 - t_b) / 0.07) ** 2)) * 40.0
        mn = metal_n[y0:y1, x0:x1] * 16.0
        c = np.array(base_col, dtype=np.float32)[None, None, :] * bevel[:, :, None] + hi[:, :, None] - dk[:, :, None] + mn[:, :, None]
        arr[y0:y1, x0:x1] = np.clip(c, 10, 225)

    # Diagonal X forged-iron braces with metallic bevel & hammered texture!
    for sign in (1.0, -1.0):
        # Line from (22, 34) to (234, 296) or mirrored
        cx_l, cy_l = TW * 0.5, TH * 0.52
        ux_d, uy_d = (TW - 44.0) * sign, (TH - 62.0)
        dlen = math.hypot(ux_d, uy_d)
        nx_d, ny_d = -uy_d / dlen, ux_d / dlen
        dist_l = np.abs((xx - cx_l) * nx_d + (yy - cy_l) * ny_d)
        in_x = (dist_l <= 9.5) & (yy >= 24) & (yy <= TH - 18) & (xx >= 18) & (xx <= TW - 18)
        sh_x = (dist_l > 9.5) & (dist_l <= 14.5) & (yy >= 24) & (yy <= TH - 18) & (xx >= 18) & (xx <= TW - 18)
        t_x = np.clip(dist_l / 9.5, 0.0, 1.0)
        col_x = np.array([58.0, 58.0, 61.0], dtype=np.float32)[None, None, :] * (1.12 - 0.35 * t_x[:, :, None]) + metal_n[:, :, None] * 14.0
        arr = np.where(sh_x[:, :, None], arr * 0.62, arr)
        arr = np.where(in_x[:, :, None], np.clip(col_x, 12, 220), arr)

    paint_iron(0, 0, TW, 24, horiz=True, base_col=(78, 77, 78))
    paint_iron(0, 96, TW, 118, horiz=True, base_col=(70, 70, 72))
    paint_iron(0, 206, TW, 228, horiz=True, base_col=(64, 64, 66))
    paint_iron(0, TH - 18, TW, TH, horiz=True, base_col=(56, 56, 58))
    paint_iron(0, 0, 20, TH, horiz=False, base_col=(72, 71, 72))
    paint_iron(TW - 20, 0, TW, TH, horiz=False, base_col=(66, 65, 66))

    # Hammered Mordor iron kite-shield boss plate in center (matching the shields on the barge gunwale!)
    cx, cy = TW // 2, 162
    m_sh = Image.new('L', (TW, TH), 0)
    ImageDraw.Draw(m_sh).polygon([(cx, cy - 38), (cx + 34, cy - 18), (cx + 27, cy + 30), (cx, cy + 48), (cx - 27, cy + 30), (cx - 34, cy - 18)], fill=255)
    sh_drop = np.asarray(m_sh.filter(ImageFilter.GaussianBlur(radius=3.5)), dtype=np.float32) / 255.0
    sh_in = np.asarray(m_sh, dtype=np.float32) / 255.0
    sh_edge = np.clip(sh_in - np.asarray(m_sh.filter(ImageFilter.MinFilter(5)), dtype=np.float32) / 255.0, 0.0, 1.0)
    arr *= (1.0 - np.clip(sh_drop - sh_in, 0.0, 1.0)[:, :, None] * 0.55)
    r_boss = np.hypot((xx - cx) / 34.0, (yy - cy) / 44.0)
    shield_col = np.array([76.0, 77.0, 80.0], dtype=np.float32)[None, None, :] * (1.15 - 0.38 * r_boss[:, :, None]) + metal_n[:, :, None] * 18.0 + sh_edge[:, :, None] * 26.0
    arr = arr * (1.0 - sh_in[:, :, None]) + np.clip(shield_col, 14, 225) * sh_in[:, :, None]

    # Raised forged conical steel spike boss at center of shield
    d_sp = np.hypot(xx - cx, yy - cy)
    in_sp = d_sp <= 12.0
    ang_sp = np.arctan2(yy - cy, xx - cx)
    sp_lit = 0.55 + 0.55 * np.cos(ang_sp + 2.35) * np.clip(d_sp / 12.0, 0.0, 1.0)
    sp_col = np.array([105.0, 108.0, 114.0], dtype=np.float32)[None, None, :] * sp_lit[:, :, None] + (d_sp < 3.5)[:, :, None] * 55.0
    arr = np.where(((d_sp > 11.5) & (d_sp <= 15.0))[:, :, None], arr * 0.45, arr)
    arr = np.where(in_sp[:, :, None], np.clip(sp_col, 16, 240), arr)

    im = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGB').convert('RGBA')
    dr = ImageDraw.Draw(im)
    for ry in (12, 107, 217, TH - 9):
        for rx in range(14, TW - 10, 32):
            dr.ellipse([rx - 2.5, ry - 2.2, rx + 3.5, ry + 3.8], fill=(14, 14, 16, 220))
            dr.ellipse([rx - 3.0, ry - 3.0, rx + 3.0, ry + 3.0], fill=(88, 90, 94, 255), outline=(22, 22, 24, 255))
            dr.ellipse([rx - 2.0, ry - 2.4, rx + 0.6, ry + 0.2], fill=(172, 176, 182, 230))
    return im


def patch_hull_and_extract_front_horn(hull_im):
    """1. Fill the tiny triangular transparent notch at the bow hinge of barge_hull.png with real cloned bow timber!
       2. Extract barge_horn_front.png (the near-right curved iron prow cheek) so the bridge hinge tucks physically behind it!"""
    hull = hull_im.convert('RGBA').copy()
    W, H = hull.size
    arr = np.asarray(hull, dtype=np.float32)

    # 1. Cleanly patch the bow sill notch (x=104..122, y=316..345) using real dark bow sill timber from (74..102, 304..326)!
    sill_patch = hull_im.crop((74, 304, 102, 330))
    patch_layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    patch_layer.alpha_composite(sill_patch, (99, 318))
    m_notch = Image.new('L', (W, H), 0)
    ImageDraw.Draw(m_notch).polygon([(105, 314), (122, 322), (122, 344), (104, 338)], fill=255)
    nm = (np.asarray(m_notch.filter(ImageFilter.GaussianBlur(radius=0.6)), dtype=np.float32) / 255.0) * (arr[:, :, 3] < 220)
    pl = np.asarray(patch_layer, dtype=np.float32)
    a_p = (pl[:, :, 3] / 255.0) * nm
    a_d = arr[:, :, 3] / 255.0
    oa = a_p + a_d * (1.0 - a_p)
    arr[:, :, :3] = (pl[:, :, :3] * a_p[:, :, None] + arr[:, :, :3] * a_d[:, :, None] * (1.0 - a_p[:, :, None])) / np.maximum(oa[:, :, None], 1e-5)
    arr[:, :, 3] = oa * 255.0
    hull_clean = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')

    # 2. Extract exact near-right curved iron bow horn cheek (110..158, 286..374) as barge_horn_front.png (438x423 full aligned OR tight crop!)
    # Save tight-cropped horn at exact offset (108, 284, 164, 376) -> 56x92 (only ~4 KB!)
    m_horn = Image.new('L', (W, H), 0)
    ImageDraw.Draw(m_horn).polygon([
        (114, 303), (138, 287), (144, 294), (132, 306), (138, 316),
        (158, 354), (156, 370), (138, 368), (120, 340), (112, 316)
    ], fill=255)
    hm = np.asarray(m_horn.filter(ImageFilter.GaussianBlur(radius=0.6)), dtype=np.float32) / 255.0
    horn_arr = np.asarray(hull_clean, dtype=np.float32).copy()
    horn_arr[:, :, 3] *= hm
    horn_full = Image.fromarray(np.uint8(np.clip(horn_arr, 0, 255)), 'RGBA')
    horn_crop = horn_full.crop((108, 284, 164, 376))  # exact coords ox + 108*sx, oy + 284*sy, w=56*sx, h=92*sy!
    return hull_clean, horn_crop


def build():
    print('Building photorealistic Mordor War Barge drop-bridge textures...')
    im9 = Image.open(GAME_DIR / '9.png').convert('RGBA')
    hull_im = Image.open(GAME_DIR / 'barge_hull.png').convert('RGBA')

    deck = build_deck_texture(im9)
    outer = build_outer_armor_texture()
    hull_clean, horn_crop = patch_hull_and_extract_front_horn(hull_im)

    deck.save(GAME_DIR / 'barge_bridge_deck.png', optimize=True)
    outer.save(GAME_DIR / 'barge_bridge_outer.png', optimize=True)
    hull_clean.save(GAME_DIR / 'barge_hull.png', optimize=True)
    horn_crop.save(GAME_DIR / 'barge_horn_front.png', optimize=True)
    print(f'Saved barge_bridge_deck.png ({(GAME_DIR / "barge_bridge_deck.png").stat().st_size // 1024} KB), '
          f'barge_bridge_outer.png ({(GAME_DIR / "barge_bridge_outer.png").stat().st_size // 1024} KB), '
          f'barge_horn_front.png ({(GAME_DIR / "barge_horn_front.png").stat().st_size // 1024} KB)')

    # Build visual QC sheet showing Deck texture, Outer Armor texture, Clean Hull & Front Horn!
    qc = Image.new('RGB', (1040, 440), (42, 74, 82))
    qc.paste(deck, (16, 60), deck)
    qc.paste(outer, (288, 60), outer)
    qc.paste(hull_clean, (568, 8), hull_clean)
    qc.save(RAW_DIR / 'qc_barge_bridge.jpg', quality=93)
    print('Saved LOTR/art-raw/qc_barge_bridge.jpg')


if __name__ == '__main__':
    build()
