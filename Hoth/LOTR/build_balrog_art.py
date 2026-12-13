"""Build photorealistic Fiery Chasm (40.png + chasm_front_rim.png) and fully articulated
Balrog of Morgoth assets (41.png, motion_41.webp [48f walk+cleave], balrog_whip.webp [12f whip cast])
from the chroma-keyed 3D master renders (LOTR/art-raw/ai_balrog_raw.jpg & ai_chasm_raw.jpg).

Strictly rigid-body orthonormal 2x2 articulation (det == +1.000, ZERO TPS squishing/stretching):
  - far_wing & near_wing: colossal beating shadow-flame demon wings hinged at back shoulders
  - right_upper_arm + right_forearm_sword: articulated blazing Flame Broadsword cleave
  - left_upper_arm + left_forearm_whip: articulated Fire Whip lash & recoil arm
  - far_leg & near_leg: analytical 2-link rigid IK digitigrade stride with intact cloven obsidian hooves
"""
from math import atan2, cos, pi, sin, sqrt
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
RAW = ROOT / 'art-raw'
GAME = ROOT / 'game'
TAU = 2.0 * pi


def rot2(angle: float) -> np.ndarray:
    c, s = cos(angle), sin(angle)
    return np.array([[c, -s], [s, c]], dtype=float)


def smooth_keys(phase: float, times, values) -> float:
    for i in range(len(times) - 1):
        if times[i] <= phase <= times[i + 1]:
            u = (phase - times[i]) / max(1e-6, times[i + 1] - times[i])
            s = u * u * (3.0 - 2.0 * u)
            return values[i] + (values[i + 1] - values[i]) * s
    return values[-1]


def solve_2link_ik(root: np.ndarray, target: np.ndarray, l1: float, l2: float, bend_sign: float):
    v = target - root
    d = float(np.linalg.norm(v))
    max_r = (l1 + l2) * 0.992
    min_r = abs(l1 - l2) + 2.0
    if d < 1e-5:
        u = np.array([0.0, 1.0])
        d_cl = min_r
    else:
        u = v / d
        d_cl = float(np.clip(d, min_r, max_r))
    end = root + u * d_cl
    cos_a = float(np.clip((l1 * l1 + d_cl * d_cl - l2 * l2) / max(1e-6, 2.0 * l1 * d_cl), -1.0, 1.0))
    sin_a = sqrt(max(0.0, 1.0 - cos_a * cos_a))
    perp = np.array([-u[1], u[0]]) * bend_sign
    mid = root + u * (l1 * cos_a) + perp * (l1 * sin_a)
    return mid, end


def segment_angle(p0: np.ndarray, p1: np.ndarray, q0: np.ndarray, q1: np.ndarray) -> float:
    return atan2(q1[1] - q0[1], q1[0] - q0[0]) - atan2(p1[1] - p0[1], p1[0] - p0[0])


def chroma_key_volcanic(im_rgb: Image.Image) -> Image.Image:
    """Fire-safe studio Vlahos chroma-key: preserves all orange-gold flames & incandescent magma (r > g)
    while cleanly removing #00FF00 chroma green and despilling dark charcoal/obsidian edges."""
    arr = np.asarray(im_rgb.convert('RGB'), dtype=np.float32) / 255.0
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    rb_max = np.maximum(r, b)
    g_ex = g - rb_max

    t = np.clip((g_ex - 0.055) / (0.28 - 0.055), 0.0, 1.0)
    alpha = 1.0 - (t * t * (3.0 - 2.0 * t))
    alpha = np.where((g > 0.62) & (g_ex > 0.24), 0.0, alpha)

    spill = np.maximum(0.0, g - rb_max * 0.98)
    g_clean = np.clip(g - spill * 1.15, 0.0, 1.0)
    edge = (alpha > 0.02) & (alpha < 0.98)
    g_unmix = np.where(edge, np.clip((g - (1.0 - alpha) * 0.95) / np.maximum(alpha, 0.14), 0.0, 1.0), g_clean)
    g_final = np.where(g_ex > 0.01, np.minimum(g_clean, np.where(edge, np.minimum(g_unmix, rb_max * 0.97), g_clean)), g)
    fire_edge = edge & (r > 0.35) & (r > b * 1.35)
    r_final = np.where(fire_edge, np.clip(r / np.maximum(alpha, 0.28), 0.0, 1.0), r)
    g_final = np.where(fire_edge, np.minimum(g_final, r_final * 0.78), g_final)
    alpha = np.where(alpha < 0.04, 0.0, alpha)

    rgba = np.zeros((arr.shape[0], arr.shape[1], 4), dtype=np.uint8)
    rgba[:, :, 0] = np.uint8(np.clip(r_final * 255.0, 0, 255))
    rgba[:, :, 1] = np.uint8(np.clip(g_final * 255.0, 0, 255))
    rgba[:, :, 2] = np.uint8(np.clip(b * 255.0, 0, 255))
    rgba[:, :, 3] = np.uint8(np.clip(alpha * 255.0, 0, 255))
    return Image.fromarray(rgba, 'RGBA')


def tight_crop(im: Image.Image, target_max: int, pad: int = 6) -> Image.Image:
    a = np.asarray(im)[:, :, 3]
    ys, xs = np.where(a > 14)
    x0, y0 = max(0, int(xs.min()) - pad), max(0, int(ys.min()) - pad)
    x1, y1 = min(im.width, int(xs.max()) + pad + 1), min(im.height, int(ys.max()) + pad + 1)
    cropped = im.crop((x0, y0, x1, y1))
    sc = target_max / max(cropped.size)
    return cropped.resize((int(round(cropped.width * sc)), int(round(cropped.height * sc))), Image.Resampling.LANCZOS)


def poly_mask_arr(size, pts_pct, blur: float = 1.0) -> np.ndarray:
    w, h = size
    m = Image.new('L', (w, h), 0)
    ImageDraw.Draw(m).polygon([(x * w / 100.0, y * h / 100.0) for x, y in pts_pct], fill=255)
    if blur > 0:
        m = m.filter(ImageFilter.GaussianBlur(radius=blur))
    return np.asarray(m, dtype=np.float32) / 255.0


def capsule_mask(size, p0, p1, r0: float, r1: float, blur: float = 1.0) -> np.ndarray:
    w, h = size
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    ax, ay = float(p0[0]), float(p0[1])
    bx, by = float(p1[0]), float(p1[1])
    vx, vy = bx - ax, by - ay
    v2 = max(1e-6, vx * vx + vy * vy)
    t = np.clip(((xx - ax) * vx + (yy - ay) * vy) / v2, 0.0, 1.0)
    dist = np.hypot(xx - (ax + vx * t), yy - (ay + vy * t))
    r = r0 + (r1 - r0) * t
    edge = max(0.8, blur)
    return np.clip((r + edge * 0.5 - dist) / edge, 0.0, 1.0)


def apply_mask(src: Image.Image, m: np.ndarray) -> Image.Image:
    arr = np.asarray(src, dtype=np.float32).copy()
    arr[:, :, 3] *= np.clip(m, 0.0, 1.0)
    return Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')


def erase_mask(src: Image.Image, m: np.ndarray) -> Image.Image:
    arr = np.asarray(src, dtype=np.float32).copy()
    arr[:, :, 3] *= (1.0 - np.clip(m, 0.0, 1.0))
    return Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')


def filter_components(src: Image.Image, keep_largest_only: bool = False, min_pixels: int = 180) -> Image.Image:
    """Remove stray floating fragments from a cut limb/wing layer using 8-connected alpha components."""
    arr = np.asarray(src, dtype=np.uint8).copy()
    mask = arr[:, :, 3] > 28
    h, w = mask.shape
    labels = np.zeros((h, w), dtype=np.int32)
    sizes = [0]
    cur = 0
    for y in range(h):
        row = mask[y]
        lrow = labels[y]
        for x in range(w):
            if row[x] and lrow[x] == 0:
                cur += 1
                stack = [(x, y)]
                labels[y, x] = cur
                cnt = 0
                while stack:
                    cx, cy = stack.pop()
                    cnt += 1
                    for ny in (cy - 1, cy, cy + 1):
                        if 0 <= ny < h:
                            for nx in (cx - 1, cx, cx + 1):
                                if 0 <= nx < w and mask[ny, nx] and labels[ny, nx] == 0:
                                    labels[ny, nx] = cur
                                    stack.append((nx, ny))
                sizes.append(cnt)
    if cur <= 1:
        return src
    if keep_largest_only:
        best = int(np.argmax(sizes[1:]) + 1)
        keep = labels == best
    else:
        keep_ids = {i for i in range(1, cur + 1) if sizes[i] >= min_pixels}
        keep = np.isin(labels, list(keep_ids))
    # Dilate keep by 2px so soft anti-aliased fringes stay intact
    keep_im = Image.fromarray(np.uint8(keep) * 255, 'L').filter(ImageFilter.MaxFilter(5))
    keep_f = np.asarray(keep_im, dtype=np.float32) / 255.0
    arr[:, :, 3] = np.uint8(np.clip(arr[:, :, 3].astype(np.float32) * keep_f, 0, 255))
    return Image.fromarray(arr, 'RGBA')


def build_chasm():
    """Build LOTR/game/40.png (Fiery Chasm) and LOTR/game/chasm_front_rim.png (exact front basalt lip
    overlay so the Balrog physically rises UP out of the open lava pit behind the front rim!)."""
    raw = Image.open(RAW / 'ai_chasm_raw.jpg')
    keyed = chroma_key_volcanic(raw)
    chasm = tight_crop(keyed, target_max=400, pad=6)
    chasm.save(GAME / '40.png', optimize=True)
    print(f'Saved LOTR/game/40.png ({chasm.width}x{chasm.height})')

    # Exact foreground basalt rim & front stairs polygon verified against qc_chasm_grid.jpg!
    # Leaves the entire glowing molten pit (y < 64..72%) open so Balrog climbs behind this front rim!
    rim_poly = [
        (0, 56), (17, 58), (27, 66.5), (34, 64.5), (41.5, 65.5),
        (45.5, 69.5), (48.8, 72.5), (51.0, 69.5), (56.5, 67.5),
        (64.5, 64.5), (73.5, 60.5), (84.5, 57.5), (100, 56),
        (100, 100), (0, 100),
    ]
    rim_m = poly_mask_arr(chasm.size, rim_poly, blur=1.2)
    front_rim = apply_mask(chasm, rim_m)
    front_rim.save(GAME / 'chasm_front_rim.png', optimize=True)
    print(f'Saved LOTR/game/chasm_front_rim.png ({front_rim.width}x{front_rim.height})')

    # Quick QC preview of chasm + front rim isolation
    qc = Image.new('RGBA', (chasm.width * 2, chasm.height), (82, 90, 56, 255))
    qc.alpha_composite(chasm, (0, 0))
    qc.alpha_composite(front_rim, (chasm.width, 0))
    qc.convert('RGB').save(RAW / 'qc_chasm_rim.jpg', quality=93)


def build_balrog():
    """Build LOTR/game/41.png, motion_41.webp (48f: 24 walk + 24 flame-sword cleave), and balrog_whip.webp (12f whip cast)."""
    raw = Image.open(RAW / 'ai_balrog_raw.jpg')
    keyed = chroma_key_volcanic(raw)
    base = tight_crop(keyed, target_max=440, pad=6)
    base = filter_components(base, keep_largest_only=True)
    base.save(GAME / '41.png', optimize=True)
    w, h = base.size
    print(f'Saved LOTR/game/41.png ({w}x{h})')

    unit = np.array([w / 100.0, h / 100.0], dtype=float)
    pt = lambda p: np.array(p, dtype=float) * unit
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)

    # =========================================================================
    # 1. CLEAN RIGID ANATOMICAL SEGMENTATION (verified on qc_balrog_grid.jpg!)
    # =========================================================================
    # A. Colossal shadow-flame demon wings (drawn behind torso & blaze mane)
    far_wing_m = poly_mask_arr((w, h), [
        (19, 0), (44, 0), (46.5, 25), (42.0, 31.5), (34.0, 34.5), (27.5, 36.5), (19, 32)
    ], blur=1.2)
    near_wing_m = poly_mask_arr((w, h), [
        (59, 0), (100, 0), (100, 62), (79.5, 52.0), (70.0, 42.5), (61.5, 36.5), (58.0, 27.0)
    ], blur=1.2)
    far_wing = filter_components(apply_mask(base, far_wing_m), keep_largest_only=True)
    near_wing = filter_components(apply_mask(base, near_wing_m), keep_largest_only=True)
    far_wing_piv = pt((42.5, 29.0))
    near_wing_piv = pt((61.5, 34.0))

    # B. Right arm + blazing Flame Broadsword (viewer-left, cleanly outside torso & horn!)
    r_sh = pt((39.5, 45.5))
    r_el = pt((34.0, 52.5))
    r_arm_full_m = poly_mask_arr((w, h), [
        (0, 27), (25, 32), (35.5, 41.5), (41.2, 43.0), (40.5, 54.0),
        (35.5, 67.0), (19, 68), (0, 57)
    ], blur=1.0)
    r_arm_clean = filter_components(apply_mask(base, r_arm_full_m), keep_largest_only=True)
    r_el_ball = np.clip((w * 0.042 - np.hypot(xx - r_el[0], yy - r_el[1])) / 2.2 + 0.5, 0.0, 1.0)
    r_upper_m = np.maximum(
        capsule_mask((w, h), r_sh, r_el, w * 0.056, w * 0.046, blur=1.0),
        r_el_ball * 0.85
    )
    r_fore_m = np.maximum(
        poly_mask_arr((w, h), [(0, 27), (26, 33), (35.5, 48.0), (35.5, 67.5), (19, 68), (0, 57)], blur=1.0),
        r_el_ball * 0.95
    )
    r_upper = apply_mask(r_arm_clean, r_upper_m)
    r_fore_sword = filter_components(apply_mask(r_arm_clean, r_fore_m), keep_largest_only=True)

    # C. Left muscular clawed arm + fiery whip coils (viewer-right, cleanly outside torso & wing!)
    l_sh = pt((61.5, 43.5))
    l_el = pt((69.5, 53.0))
    l_arm_full_m = poly_mask_arr((w, h), [
        (56.0, 36.5), (68.0, 36.5), (75.5, 47.0), (83.0, 48.0), (83.0, 81.0),
        (67.0, 81.0), (66.0, 64.0), (62.5, 57.0), (59.5, 52.0), (55.5, 44.0)
    ], blur=1.0)
    l_arm_clean = filter_components(apply_mask(base, l_arm_full_m), keep_largest_only=True)
    l_el_ball = np.clip((w * 0.048 - np.hypot(xx - l_el[0], yy - l_el[1])) / 2.2 + 0.5, 0.0, 1.0)
    l_upper_m = np.maximum(
        capsule_mask((w, h), l_sh, l_el, w * 0.068, w * 0.056, blur=1.0),
        l_el_ball * 0.85
    )
    l_fore_m = np.maximum(
        poly_mask_arr((w, h), [(62.5, 47.0), (83.0, 47.0), (83.0, 81.0), (66.5, 81.0)], blur=1.0),
        l_el_ball * 0.95
    )
    l_upper = apply_mask(l_arm_clean, l_upper_m)
    l_fore_whip = filter_components(apply_mask(l_arm_clean, l_fore_m), keep_largest_only=True)

    # D. Far leg (viewer-left, bent digitigrade demon leg + cloven obsidian hoof)
    far_hip = pt((44.5, 62.5))
    far_knee = pt((38.0, 73.0))
    far_ank = pt((40.2, 87.5))
    far_leg_reg = poly_mask_arr((w, h), [
        (28, 58), (48.5, 59.5), (49.5, 72), (48, 99), (28, 99)
    ], blur=1.0)
    far_leg_clean = apply_mask(base, far_leg_reg)
    far_knee_ball = np.clip((w * 0.054 - np.hypot(xx - far_knee[0], yy - far_knee[1])) / 2.2 + 0.5, 0.0, 1.0)
    far_ank_ball = np.clip((w * 0.042 - np.hypot(xx - far_ank[0], yy - far_ank[1])) / 2.2 + 0.5, 0.0, 1.0)
    far_thigh_m = capsule_mask((w, h), far_hip, far_knee, w * 0.072, w * 0.058, blur=1.0)
    far_thigh_m *= (1.0 - np.clip((yy - (far_knee[1] + w * 0.036)) / 3.0, 0.0, 1.0))
    far_thigh = apply_mask(far_leg_clean, far_thigh_m)
    # Far shin covers knee -> backward spur hock -> ankle, stopping cleanly above hoof
    far_shin_m = np.maximum(
        poly_mask_arr((w, h), [(33, 69), (47.5, 71), (47.5, 89.5), (33, 89.5)], blur=1.0),
        far_knee_ball * 0.92
    ) * (1.0 - np.clip((yy - (far_ank[1] + h * 0.015)) / 2.8, 0.0, 1.0))
    far_shin = apply_mask(far_leg_clean, far_shin_m)
    far_hoof_m = np.maximum(
        np.clip((yy - (far_ank[1] - h * 0.014)) / 2.8, 0.0, 1.0),
        far_ank_ball * 0.92
    )
    far_hoof = apply_mask(far_leg_clean, far_hoof_m)

    # E. Near leg (viewer-right, muscular demon leg + cloven obsidian hoof)
    near_hip = pt((56.0, 62.5))
    near_knee = pt((61.0, 76.5))
    near_ank = pt((66.8, 88.5))
    near_leg_reg = poly_mask_arr((w, h), [
        (50.5, 59.5), (65, 59.5), (76, 82), (76, 100), (53, 100)
    ], blur=1.0)
    near_leg_clean = apply_mask(base, near_leg_reg)
    near_knee_ball = np.clip((w * 0.056 - np.hypot(xx - near_knee[0], yy - near_knee[1])) / 2.2 + 0.5, 0.0, 1.0)
    near_ank_ball = np.clip((w * 0.044 - np.hypot(xx - near_ank[0], yy - near_ank[1])) / 2.2 + 0.5, 0.0, 1.0)
    near_thigh_m = capsule_mask((w, h), near_hip, near_knee, w * 0.074, w * 0.058, blur=1.0)
    near_thigh_m *= (1.0 - np.clip((yy - (near_knee[1] + w * 0.036)) / 3.0, 0.0, 1.0))
    near_thigh = apply_mask(near_leg_clean, near_thigh_m)
    near_shin_m = np.maximum(
        capsule_mask((w, h), near_knee, near_ank, w * 0.062, w * 0.050, blur=1.0),
        near_knee_ball * 0.92
    ) * (1.0 - np.clip((yy - (near_ank[1] + h * 0.015)) / 2.8, 0.0, 1.0))
    near_shin = apply_mask(near_leg_clean, near_shin_m)
    near_hoof_m = np.maximum(
        np.clip((yy - (near_ank[1] - h * 0.014)) / 2.8, 0.0, 1.0),
        near_ank_ball * 0.92
    )
    near_hoof = apply_mask(near_leg_clean, near_hoof_m)

    # F. Intact Torso + Horned Skull + Blazing Mane + Pelvis (keep shoulder/hip sockets intact underneath limbs!)
    pelvis_keep = poly_mask_arr((w, h), [
        (43, 56), (57, 56), (59, 68), (50, 70), (42, 67)
    ], blur=1.4)
    legs_cut = np.clip(far_leg_reg + near_leg_reg, 0.0, 1.0) * (1.0 - pelvis_keep)
    torso_cut = np.clip(np.maximum.reduce([far_wing_m, near_wing_m, r_arm_full_m, l_arm_full_m, legs_cut]), 0.0, 1.0)
    torso = filter_components(erase_mask(base, torso_cut), keep_largest_only=True)
    pelvis = 0.5 * (far_hip + near_hip)

    # Export separated layer check sheet!
    lpanel = Image.new('RGBA', (w * 4, h * 2), (82, 90, 56, 255))
    ldr = ImageDraw.Draw(lpanel)
    for idx, (lbl, lyr) in enumerate([
        ('torso', torso), ('far_wing', far_wing), ('near_wing', near_wing), ('r_sword', r_fore_sword),
        ('l_whip_arm', l_fore_whip), ('far_thigh+shin', far_thigh), ('near_thigh+shin', near_thigh), ('hooves', far_hoof),
    ]):
        cx, cy = (idx % 4) * w, (idx // 4) * h
        lpanel.alpha_composite(lyr, (cx, cy))
        if lbl == 'far_thigh+shin':
            lpanel.alpha_composite(far_shin, (cx, cy))
        elif lbl == 'near_thigh+shin':
            lpanel.alpha_composite(near_shin, (cx, cy))
        elif lbl == 'hooves':
            lpanel.alpha_composite(near_hoof, (cx, cy))
        ldr.text((cx + 8, cy + 8), lbl, fill=(255, 255, 0))
    lpanel.convert('RGB').save(RAW / 'qc_balrog_layers.jpg', quality=93)

    # =========================================================================
    # 2. SHEET GEOMETRY (exact match to mobile.js COMBAT sheet: padX=0.65, padY=0.30)
    # =========================================================================
    # Keep high crisp resolution (240px base width -> 552x336 frames, sharp even zoomed in!)
    out_w = round(w * (240.0 / max(w, h)) / 8.0) * 8
    out_h = round(h * (240.0 / max(w, h)) / 8.0) * 8
    px = round(out_w * 0.65)
    py = round(out_h * 0.30)
    fw, fh = out_w + 2 * px, out_h + 2 * py
    scale = np.array([out_w / w, out_h / h], dtype=float)
    origin = np.array([px, py], dtype=float)

    def place_rigid(layer: Image.Image, pivot, dest, angle: float) -> Image.Image:
        piv = np.asarray(pivot, dtype=float)
        dst = np.asarray(dest, dtype=float)
        R = rot2(angle)
        inv = R.T @ np.diag(1.0 / scale)
        off = piv - inv @ (origin + dst * scale)
        mat = np.column_stack((inv, off)).ravel()
        return layer.convert('RGBa').transform(
            (fw, fh), Image.Transform.AFFINE, mat, Image.Resampling.BICUBIC
        ).convert('RGBA')

    legs = [
        {
            'thigh': far_thigh, 'shin': far_shin, 'hoof': far_hoof,
            'hip': far_hip, 'knee': far_knee, 'ank': far_ank,
            'l1': float(np.linalg.norm(far_knee - far_hip)),
            'l2': float(np.linalg.norm(far_ank - far_knee)),
            'offset': 0.5, 'bend': 1.0,  # Far leg bends forward-left
        },
        {
            'thigh': near_thigh, 'shin': near_shin, 'hoof': near_hoof,
            'hip': near_hip, 'knee': near_knee, 'ank': near_ank,
            'l1': float(np.linalg.norm(near_knee - near_hip)),
            'l2': float(np.linalg.norm(near_ank - near_knee)),
            'offset': 0.0, 'bend': 1.0,  # Near leg also bends forward-left naturally in stride!
        },
    ]

    def compose_pose(body_shift, tilt_rad, far_w_ang, near_w_ang, r_up_ang, r_fo_ang, l_up_ang, l_fo_ang, leg_targets=None, sword_trail=0.0):
        out = Image.new('RGBA', (fw, fh), (0, 0, 0, 0))
        R_t = rot2(tilt_rad)
        pel_now = pelvis + body_shift

        def t_pt(p):
            return pel_now + R_t @ (p - pelvis)

        # 1. Colossal Shadow-Flame Wings BEHIND torso
        out.alpha_composite(place_rigid(far_wing, far_wing_piv, t_pt(far_wing_piv), tilt_rad + far_w_ang))
        out.alpha_composite(place_rigid(near_wing, near_wing_piv, t_pt(near_wing_piv), tilt_rad + near_w_ang))

        # 2. Articulated rigid 2-link IK legs (far leg first, near leg second)
        for idx, leg in enumerate(legs):
            hip_now = t_pt(leg['hip'])
            if leg_targets is None:
                # Planted sturdy combat stance anchored cleanly at rest hooves
                ank_tgt = leg['ank']
                hoof_pitch = 0.0
            else:
                ank_tgt, hoof_pitch = leg_targets[idx]
            knee_now, ank_now = solve_2link_ik(hip_now, ank_tgt, leg['l1'], leg['l2'], leg['bend'])
            a_th = segment_angle(leg['hip'], leg['knee'], hip_now, knee_now)
            a_sh = segment_angle(leg['knee'], leg['ank'], knee_now, ank_now)
            out.alpha_composite(place_rigid(leg['thigh'], leg['hip'], hip_now, a_th))
            out.alpha_composite(place_rigid(leg['shin'], leg['knee'], knee_now, a_sh))
            out.alpha_composite(place_rigid(leg['hoof'], leg['ank'], ank_now, hoof_pitch))

        # 3. Right Sword Arm (behind/beside far shoulder edge, drawn before torso or right over shoulder)
        r_sh_now = t_pt(r_sh)
        r_el_now = r_sh_now + rot2(tilt_rad + r_up_ang) @ (r_el - r_sh)
        out.alpha_composite(place_rigid(r_upper, r_sh, r_sh_now, tilt_rad + r_up_ang))
        out.alpha_composite(place_rigid(r_fore_sword, r_el, r_el_now, tilt_rad + r_up_ang + r_fo_ang))

        # Optional fiery cleave trail arc on peak Flame Broadsword slash!
        if sword_trail > 0.05:
            tr_im = Image.new('RGBA', (fw, fh), (0, 0, 0, 0))
            tdr = ImageDraw.Draw(tr_im)
            # Blade tip in source coords is ~(7.5, 38.5)
            tip_loc = pt((7.5, 38.5)) - r_el
            arc_pts = []
            for k in range(11):
                ang_k = tilt_rad + r_up_ang + r_fo_ang + np.deg2rad(k * 6.4)
                p_src = r_el_now + rot2(ang_k) @ tip_loc
                p_out = origin + p_src * scale
                arc_pts.append((float(p_out[0]), float(p_out[1])))
            tdr.line(arc_pts, fill=(255, 110, 20, int(175 * sword_trail)), width=max(4, int(15 * sword_trail)))
            tdr.line(arc_pts[:7], fill=(255, 232, 148, int(225 * sword_trail)), width=max(2, int(7 * sword_trail)))
            tr_im = tr_im.filter(ImageFilter.GaussianBlur(radius=2.2))
            out.alpha_composite(tr_im)

        # 4. Molten-veined Torso, Horned Skull & Blazing Mane
        out.alpha_composite(place_rigid(torso, pelvis, pel_now, tilt_rad))

        # 5. Left Muscular Fiery-Whip Arm (foreground viewer-right!)
        l_sh_now = t_pt(l_sh)
        l_el_now = l_sh_now + rot2(tilt_rad + l_up_ang) @ (l_el - l_sh)
        out.alpha_composite(place_rigid(l_upper, l_sh, l_sh_now, tilt_rad + l_up_ang))
        out.alpha_composite(place_rigid(l_fore_whip, l_el, l_el_now, tilt_rad + l_up_ang + l_fo_ang))

        return out

    # =========================================================================
    # 3. RENDER 48-FRAME motion_41.webp (24f WALK + 24f FLAME SWORD CLEAVE!)
    # =========================================================================
    sheet = Image.new('RGBA', (6 * fw, 8 * fh), (0, 0, 0, 0))

    # --- A. Frames 0..23: Heavy Demonic Stride + Beating Shadow Wings ---
    for f in range(24):
        phase = f / 24.0
        a = TAU * phase
        # Heavy demonic stomp bob: drops lowest right after hoof plant, rises powerfully during passing
        bob_px = (2.1 + 1.35 * cos(2.0 * a - 0.45)) * (h / 100.0)
        sway_px = 1.8 * (w / 100.0) * sin(a + 0.30)
        tilt_rad = np.deg2rad(-1.4 + 2.6 * sin(a + 0.30))
        body_shift = np.array([sway_px, bob_px])

        # Powerful rhythmic wing beats synced to heavy strides (wings lift as chest heaves, sweep down on stomp!)
        wing_wave = sin(2.0 * a - 0.85)
        far_w_ang = np.deg2rad(10.5 * wing_wave - 3.0)
        near_w_ang = np.deg2rad(-11.5 * wing_wave + 3.0)

        # Heavy menacing weapon counter-sway
        r_up_ang = np.deg2rad(-6.0 * sin(a + 0.25))
        r_fo_ang = np.deg2rad(-4.5 * sin(a - 0.30))
        l_up_ang = np.deg2rad(7.5 * sin(a + 0.25))
        l_fo_ang = np.deg2rad(6.0 * sin(a - 0.20))

        leg_targets = []
        for idx, leg in enumerate(legs):
            hip_rest, ank_rest = leg['hip'], leg['ank']
            l1, l2 = leg['l1'], leg['l2']
            min_hip_y = hip_rest[1] + 0.7 * (h / 100.0)
            dy_max = max(2.0, ank_rest[1] - min_hip_y)
            max_rx = sqrt(max(16.0, ((l1 + l2) * 0.985) ** 2 - dy_max * dy_max))
            # Keep far & near legs cleanly in their own wide powerful 3/4 stance lanes (zero crossing!)
            step_cx = 0.45 * hip_rest[0] + 0.55 * ank_rest[0]
            fwd_req = 7.4 * (w / 100.0)
            back_req = 7.4 * (w / 100.0)
            fwd_x = float(np.clip(step_cx - fwd_req, hip_rest[0] - max_rx, hip_rest[0] + max_rx))
            back_x = float(np.clip(step_cx + back_req, hip_rest[0] - max_rx, hip_rest[0] + max_rx))

            p = (phase + leg['offset']) % 1.0
            if p < 0.62:
                u = p / 0.62
                fx = fwd_x + (back_x - fwd_x) * u
                fy = ank_rest[1]
                hpitch = -smooth_keys(u, [0.0, 0.14, 0.78, 1.0], [-0.10, 0.0, 0.0, 0.16])
            else:
                q = (p - 0.62) / 0.38
                u_sw = 0.5 - 0.5 * cos(pi * q)
                fx = back_x + (fwd_x - back_x) * u_sw
                fy = ank_rest[1] - (4.6 * h / 100.0) * (sin(pi * q) ** 1.45)
                hpitch = -smooth_keys(q, [0.0, 0.35, 0.80, 1.0], [0.16, 0.10, -0.10, -0.10])
            leg_targets.append((np.array([fx, fy]), hpitch))

        pose = compose_pose(body_shift, tilt_rad, far_w_ang, near_w_ang, r_up_ang, r_fo_ang, l_up_ang, l_fo_ang, leg_targets)
        sheet.paste(pose, ((f % 6) * fw, (f // 6) * fh))

    # --- B. Frames 24..47: Blazing Flame Broadsword Overhead Cleave (contact = 0.54!) ---
    ts_c = [0.0, 0.22, 0.38, 0.54, 0.66, 0.84, 1.0]
    for k in range(24):
        ph = k / 23.0
        bx = smooth_keys(ph, ts_c, [0.0, 3.0, 4.2, -5.2, -3.5, -1.0, 0.0]) * (w / 100.0)
        by = smooth_keys(ph, ts_c, [1.2, -0.8, -1.2, 3.8, 3.0, 1.8, 1.2]) * (h / 100.0)
        tilt = np.deg2rad(smooth_keys(ph, ts_c, [0.0, 6.5, 9.0, -9.5, -6.0, -1.5, 0.0]))
        # Colossal wings flare wide up during wind-up, slam down through the cleave!
        fw_a = np.deg2rad(smooth_keys(ph, ts_c, [0.0, 18.0, 24.0, -14.0, -8.0, -2.0, 0.0]))
        nw_a = np.deg2rad(smooth_keys(ph, ts_c, [0.0, -20.0, -26.0, 15.0, 9.0, 2.0, 0.0]))
        # Right sword arm raises blazing broadsword high overhead (+72 deg CW) then slashes violently down (-46 deg CCW)!
        ru_a = np.deg2rad(smooth_keys(ph, ts_c, [0.0, 36.0, 52.0, -24.0, -18.0, -4.0, 0.0]))
        rf_a = np.deg2rad(smooth_keys(ph, ts_c, [0.0, 26.0, 34.0, -34.0, -24.0, -6.0, 0.0]))
        # Left whip arm counter-balances powerfully
        lu_a = np.deg2rad(smooth_keys(ph, ts_c, [0.0, -16.0, -22.0, 22.0, 14.0, 4.0, 0.0]))
        lf_a = np.deg2rad(smooth_keys(ph, ts_c, [0.0, -14.0, -18.0, 16.0, 10.0, 2.0, 0.0]))
        trail = smooth_keys(ph, [0.0, 0.39, 0.48, 0.56, 0.68, 1.0], [0.0, 0.0, 1.0, 0.85, 0.0, 0.0])

        # Planted bracing hooves during sword cleave
        stance = [(leg['ank'], 0.0) for leg in legs]
        pose = compose_pose(np.array([bx, by]), tilt, fw_a, nw_a, ru_a, rf_a, lu_a, lf_a, stance, sword_trail=trail)
        fi = 24 + k
        sheet.paste(pose, ((fi % 6) * fw, (fi // 6) * fh))

    sheet.save(GAME / 'motion_41.webp', quality=88, method=6)
    print(f'Saved LOTR/game/motion_41.webp ({sheet.width}x{sheet.height}, 48 frames)')

    # =========================================================================
    # 4. RENDER 12-FRAME balrog_whip.webp (DRAMATIC FIRE WHIP CAST ANIMATION!)
    # =========================================================================
    whip_sheet = Image.new('RGBA', (6 * fw, 2 * fh), (0, 0, 0, 0))
    ts_w = [0.0, 0.26, 0.42, 0.56, 0.72, 1.0]
    for k in range(12):
        ph = k / 11.0
        bx = smooth_keys(ph, ts_w, [0.0, 4.5, 5.2, -5.8, -3.2, 0.0]) * (w / 100.0)
        by = smooth_keys(ph, ts_w, [1.2, -1.0, -1.2, 3.2, 2.2, 1.2]) * (h / 100.0)
        tilt = np.deg2rad(smooth_keys(ph, ts_w, [0.0, 8.5, 10.5, -10.5, -5.5, 0.0]))
        # Wings explode wide open in demonic dominance!
        fw_a = np.deg2rad(smooth_keys(ph, ts_w, [0.0, 22.0, 28.0, 16.0, 8.0, 0.0]))
        nw_a = np.deg2rad(smooth_keys(ph, ts_w, [0.0, -24.0, -30.0, -14.0, -6.0, 0.0]))
        # Right sword arm pulls wide out of the way
        ru_a = np.deg2rad(smooth_keys(ph, ts_w, [0.0, 22.0, 28.0, 12.0, 6.0, 0.0]))
        rf_a = np.deg2rad(smooth_keys(ph, ts_w, [0.0, 14.0, 18.0, 8.0, 4.0, 0.0]))
        # Left FIRE WHIP arm winds far back behind shoulder (-42 deg), then snaps fiercely forward (+58 deg)!
        lu_a = np.deg2rad(smooth_keys(ph, ts_w, [0.0, -34.0, -44.0, 46.0, 34.0, 0.0]))
        lf_a = np.deg2rad(smooth_keys(ph, ts_w, [0.0, -26.0, -34.0, 42.0, 28.0, 0.0]))
        stance = [(leg['ank'], 0.0) for leg in legs]
        pose = compose_pose(np.array([bx, by]), tilt, fw_a, nw_a, ru_a, rf_a, lu_a, lf_a, stance)
        whip_sheet.paste(pose, ((k % 6) * fw, (k // 6) * fh))

    whip_sheet.save(GAME / 'balrog_whip.webp', quality=88, method=6)
    print(f'Saved LOTR/game/balrog_whip.webp ({whip_sheet.width}x{whip_sheet.height}, 12 frames)')

    # Save crisp QC contact sheets for Walk, Cleave, and Fire Whip cast!
    def save_strip(src_sheet, indices, out_name, cols=4):
        rows = (len(indices) + cols - 1) // cols
        bg = Image.new('RGBA', (cols * fw, rows * fh), (82, 90, 56, 255))
        dr = ImageDraw.Draw(bg)
        for i, fi in enumerate(indices):
            fr = src_sheet.crop(((fi % 6) * fw, (fi // 6) * fh, (fi % 6 + 1) * fw, (fi // 6 + 1) * fh))
            cx, cy = (i % cols) * fw, (i // cols) * fh
            bg.alpha_composite(fr, (cx, cy))
            dr.text((cx + 8, cy + 8), f'F{fi}', fill=(255, 255, 0))
        bg.convert('RGB').save(RAW / out_name, quality=92)

    save_strip(sheet, [0, 3, 6, 9, 12, 15, 18, 21], 'qc_balrog_walk.jpg')
    save_strip(sheet, [24, 28, 32, 36, 37, 39, 42, 46], 'qc_balrog_cleave.jpg')
    save_strip(whip_sheet, [0, 2, 4, 5, 6, 7, 9, 11], 'qc_balrog_whip.jpg')
    print('Saved qc_balrog_layers.jpg, qc_balrog_walk.jpg, qc_balrog_cleave.jpg & qc_balrog_whip.jpg!')


if __name__ == '__main__':
    build_chasm()
    build_balrog()
