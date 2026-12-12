"""Build photorealistic Dark Lord Sauron assets (39.png, sauron_lift/strike/follow.webp & motion_39.webp)
from the high-resolution chroma-keyed master 3D render (LOTR/art-raw/ai_sauron_raw.jpg).

Pipeline:
1. Studio Vlahos green-screen chroma-key + selective green-spill suppression (zero halo).
2. Full rigid armor segmentation (zero rubber-taffy TPS warping!):
   - cloak_back (tattered dark wool cape behind both legs, seamlessly filled behind leg footprints)
   - far_leg (rigid right thigh, fluted shin+knee-cop, armored sabaton)
   - near_leg (rigid left thigh, fluted shin+knee-cop, armored sabaton)
   - upper_body (crown helm, fluted cuirass, overlapping steel tassets, hanging chainmail hauberk, One-Ring off-hand)
   - pauldron_cap (sweeping spiked right pauldron anchored directly to right shoulder socket)
   - upper_arm, forearm_gauntlet, and the colossal 6-flanged Great Mace of Sauron
3. Renders:
   - 24-frame TRUE RIGID 2-LINK IK BIPEDAL ARMORED MARCHING GAIT (frames 0..23 of motion_39.webp):
     * Ground-speed-locked stance phase (0.00 -> 0.60, zero foot-skating!)
     * Analytical 2-link forward-bending knee IK with natural heel-strike, flat planted foot, heel-lift push-off & swing clearance
     * Heavy passing-high / contact-low bipedal torso weight transfer, lateral hip shift & gentle cape sway
     * Rigid Great Mace counter-swing & subtle One-Ring arm counter-sway
   - 24-frame ARTICULATED CRUSHING GREAT MACE STRIKE CYCLE (frames 24..47 of motion_39.webp, synced to contact=0.56)
   - Aligned master sprite 39.png & keyframes sauron_lift.webp, sauron_strike.webp, sauron_follow.webp
"""
import math
from math import atan2, cos, pi, sin, sqrt
from pathlib import Path
import shutil
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
RAW = ROOT / 'art-raw'
GAME = ROOT / 'game'
SRC_ARTIFACT = Path('/Users/danieltagg/.gemini/antigravity/brain/63560ea6-0ce2-4e23-beaa-698e96892a06/sauron_isometric_rts_green_1797003621581.jpg')
TAU = 2.0 * pi


def chroma_key_sauron(im_rgb: Image.Image) -> Image.Image:
    """Studio-grade Vlahos chroma-key + aggressive green-despill for blackened steel & charcoal cloak."""
    arr = np.asarray(im_rgb.convert('RGB'), dtype=np.float32) / 255.0
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    rb_max = np.maximum(r, b)
    g_ex = g - rb_max

    t = np.clip((g_ex - 0.065) / (0.28 - 0.065), 0.0, 1.0)
    alpha = 1.0 - (t * t * (3.0 - 2.0 * t))
    alpha = np.where((g > 0.68) & (g_ex > 0.26), 0.0, alpha)

    spill = np.maximum(0.0, g - np.maximum(r * 0.99, b * 0.99))
    g_clean = g - spill * 1.12
    edge = (alpha > 0.02) & (alpha < 0.98)
    g_unmix = np.where(edge, np.clip((g - (1.0 - alpha) * 0.94) / np.maximum(alpha, 0.14), 0.0, 1.0), g_clean)
    g_final = np.clip(np.minimum(g_clean, np.where(edge, np.minimum(g_unmix, rb_max * 0.99), g_clean)), 0.0, 1.0)
    sp_amt = np.clip(g - g_final, 0.0, 1.0)
    r_final = np.clip(r + sp_amt * 0.04, 0.0, 1.0)
    b_final = np.clip(b + sp_amt * 0.03, 0.0, 1.0)
    alpha = np.where(alpha < 0.04, 0.0, alpha)

    rgb = np.stack([r_final, g_final, b_final], axis=-1)
    rgb = np.clip((rgb - 0.5) * 1.06 + 0.5, 0.0, 1.0)

    rgba = np.zeros((arr.shape[0], arr.shape[1], 4), dtype=np.uint8)
    rgba[:, :, :3] = np.uint8(rgb * 255.0)
    rgba[:, :, 3] = np.uint8(alpha * 255.0)
    return Image.fromarray(rgba, 'RGBA')


def poly_mask(size, pts_pct, blur=0.8):
    w, h = size
    m = Image.new('L', (w, h), 0)
    ImageDraw.Draw(m).polygon([(x * w / 100.0, y * h / 100.0) for x, y in pts_pct], fill=255)
    if blur > 0:
        m = m.filter(ImageFilter.GaussianBlur(radius=blur))
    return m


def cut_layer(src: Image.Image, mask: Image.Image) -> Image.Image:
    s_arr = np.asarray(src, dtype=np.float32)
    m_arr = np.asarray(mask, dtype=np.float32) / 255.0
    out = s_arr.copy()
    out[:, :, 3] *= m_arr
    return Image.fromarray(np.uint8(np.clip(out, 0, 255)), 'RGBA')


def erase_from(src: Image.Image, mask: Image.Image) -> Image.Image:
    s_arr = np.asarray(src, dtype=np.float32)
    m_arr = np.asarray(mask, dtype=np.float32) / 255.0
    out = s_arr.copy()
    out[:, :, 3] *= (1.0 - m_arr)
    return Image.fromarray(np.uint8(np.clip(out, 0, 255)), 'RGBA')


def smooth_keys(phase, ts, vals):
    for i in range(len(ts) - 1):
        if ts[i] <= phase <= ts[i + 1]:
            u = (phase - ts[i]) / max(1e-6, ts[i + 1] - ts[i])
            s = u * u * (3.0 - 2.0 * u)
            return vals[i] + (vals[i + 1] - vals[i]) * s
    return vals[-1]


def build_sauron_segments(base: Image.Image):
    """Segment master Sauron painting cleanly into rigid armor layers for BOTH strike AND walk cycles!"""
    w, h = base.size

    # ---- A. ARM & GREAT MACE LAYERS (verified against sauron_grid_preview.jpg) ----
    mace_poly = [(0, 13), (24, 15), (37, 38), (47, 52), (43, 59), (33, 49), (16, 37), (0, 28)]
    fore_poly = [(31, 41), (42, 34), (49, 41), (40, 50), (31, 51), (28, 46)]
    upper_poly = [(41, 31), (53, 27), (56, 38), (46, 44), (39, 39)]
    pauldron_poly = [(43, 18), (57, 21), (58, 35), (49, 37), (43, 33), (42, 26)]
    arm_mace_cut = [
        (0, 13), (26, 15), (38, 36), (44, 33), (50, 35), (49, 42),
        (45, 48), (47, 54), (42, 58), (33, 50), (15, 37), (0, 28)
    ]

    mace = cut_layer(base, poly_mask((w, h), mace_poly, blur=0.9))
    forearm = cut_layer(base, poly_mask((w, h), fore_poly, blur=0.9))
    upper_arm = cut_layer(base, poly_mask((w, h), upper_poly, blur=1.0))
    pauldron = cut_layer(base, poly_mask((w, h), pauldron_poly, blur=0.8))
    body_strike = erase_from(base, poly_mask((w, h), arm_mace_cut, blur=0.8))

    # Fill ONLY the narrow interior cloak sliver right under the right armpit (for strike poses!)
    b_arr = np.asarray(body_strike, dtype=np.float32)
    cloak_armpit = poly_mask((w, h), [(48, 35), (54, 35), (52, 47), (47, 47), (46, 41)], blur=1.4)
    cp = np.asarray(cloak_armpit, dtype=np.float32) / 255.0
    sample_zone = b_arr[int(h * 0.53):int(h * 0.62), int(w * 0.43):int(w * 0.49)]
    opaque = sample_zone[sample_zone[:, :, 3] > 180]
    cloak_rgb = np.median(opaque[:, :3], axis=0) if len(opaque) else np.array([22.0, 23.0, 26.0], dtype=np.float32)
    fill_a = cp * np.clip(1.0 - b_arr[:, :, 3] / 255.0, 0.0, 1.0)
    for ch in range(3):
        b_arr[:, :, ch] = b_arr[:, :, ch] * (1.0 - fill_a) + cloak_rgb[ch] * fill_a
    b_arr[:, :, 3] = np.clip(b_arr[:, :, 3] + fill_a * 255.0, 0, 255)
    body_strike = Image.fromarray(np.uint8(b_arr), 'RGBA')

    # ---- B. RIGID ARTICULATED ARMORED LEG & BACK CLOAK LAYERS (verified against sauron_legs_grid.jpg!) ----
    # Far/Right Leg (viewer's left — cleanly separated into thigh, shin+knee-cop, sabaton boot!)
    # Thigh polygons extend up to y=52% behind the overlapping steel tassets so hip sockets NEVER open!
    far_thigh_poly = [(47, 52.0), (56.0, 52.0), (55.5, 67.5), (52.5, 72.5), (44.0, 71.0), (45.0, 64.5), (47.0, 58.0)]
    far_shin_poly  = [(41.8, 71.0), (45.8, 65.5), (54.8, 66.0), (55.6, 75.5), (54.2, 84.5), (45.8, 84.5), (47.0, 76.0), (44.5, 72.2)]
    far_boot_poly  = [(36.2, 89.6), (40.8, 84.0), (47.0, 81.2), (55.0, 81.2), (55.2, 86.8), (46.0, 89.2), (38.0, 90.2)]

    # Near/Left Leg (viewer's right — closer to camera in isometric 3/4 view!)
    near_thigh_poly = [(63.5, 52.0), (76.5, 52.5), (80.2, 67.5), (79.0, 75.5), (69.5, 74.0), (65.0, 65.0)]
    near_shin_poly  = [(69.2, 70.5), (77.5, 68.5), (82.5, 72.5), (83.2, 78.5), (85.2, 89.2), (77.2, 89.6), (74.8, 81.0), (70.0, 75.2)]
    near_boot_poly  = [(76.8, 84.8), (85.6, 84.5), (87.2, 94.6), (82.4, 99.4), (78.2, 95.6), (76.8, 89.2)]

    # Left/Off-hand Armored Forearm & Clawed One-Ring Gauntlet (clean contralateral arm swing during march!)
    left_arm_poly = [(78.0, 41.0), (90.5, 40.5), (92.0, 57.5), (85.5, 63.8), (76.2, 61.8), (75.8, 51.0)]
    left_arm_cut  = [(78.2, 43.2), (90.5, 42.8), (92.0, 57.5), (85.5, 63.8), (76.2, 61.8), (76.0, 51.5)]

    far_thigh = cut_layer(base, poly_mask((w, h), far_thigh_poly, blur=0.8))
    far_shin  = cut_layer(base, poly_mask((w, h), far_shin_poly, blur=0.8))
    far_boot  = cut_layer(base, poly_mask((w, h), far_boot_poly, blur=0.7))

    near_thigh = cut_layer(base, poly_mask((w, h), near_thigh_poly, blur=0.8))
    near_shin  = cut_layer(base, poly_mask((w, h), near_shin_poly, blur=0.8))
    near_boot  = cut_layer(base, poly_mask((w, h), near_boot_poly, blur=0.7))
    left_arm   = cut_layer(base, poly_mask((w, h), left_arm_poly, blur=0.9))

    # Upper armored torso + layered tassets + ragged chainmail hauberk (sits OVER both swinging thighs!)
    # Strictly cuts out ONLY both legs, lower hanging cloak below tassets, and swinging left forearm!
    lower_cut_poly = [
        (34, 59), (47.5, 58.5), (54.5, 59.0), (55.5, 68.5), (60.0, 71.5), (65.5, 67.5),
        (67.5, 58.5), (79.5, 61.5), (88.0, 59.0), (100, 58.0), (100, 100), (34, 100)
    ]
    torso_walk = erase_from(body_strike, poly_mask((w, h), lower_cut_poly, blur=0.9))
    torso_walk = erase_from(torso_walk, poly_mask((w, h), left_arm_cut, blur=0.9))

    # Back tattered dark wool cloak hanging cleanly BEHIND both legs & behind left forearm!
    cloak_outer_poly = [
        (46, 46), (91.5, 44), (97.5, 84.5), (92.0, 86.5), (86.5, 80.5),
        (78.0, 82.0), (70.0, 78.5), (64.5, 80.0), (57.5, 76.5),
        (48.5, 77.5), (42.5, 75.0), (38.0, 79.5), (37.0, 74.0)
    ]
    legs_all_mask = np.maximum.reduce([
        np.asarray(poly_mask((w, h), p, blur=0.7), dtype=np.float32) / 255.0
        for p in (far_thigh_poly, far_shin_poly, far_boot_poly, near_thigh_poly, near_shin_poly, near_boot_poly, left_arm_cut)
    ])
    cloak_raw = cut_layer(body_strike, poly_mask((w, h), cloak_outer_poly, blur=1.0))
    cl_arr = np.asarray(cloak_raw, dtype=np.float32)
    # Remove any bright metallic leg/gauntlet armor pixels from cloak_back, replacing with realistic dark draped wool!
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    fold = 0.72 + 0.28 * np.sin(xx * 0.14 + 0.8) * (0.65 + 0.35 * np.cos(yy * 0.05))
    wool_r = np.clip(cloak_rgb[0] * fold * 0.92, 10, 42)
    wool_g = np.clip(cloak_rgb[1] * fold * 0.92, 11, 43)
    wool_b = np.clip(cloak_rgb[2] * fold * 0.96, 13, 47)
    # Interior fill mask (strictly inside cloak silhouette where legs & left gauntlet overlapped)
    cl_sil = np.asarray(poly_mask((w, h), [
        (47, 50), (88, 45), (91, 79), (82, 80), (72, 77), (61, 77), (50, 75), (42, 74)
    ], blur=1.8), dtype=np.float32) / 255.0
    replace_m = np.clip(legs_all_mask * cl_sil, 0.0, 1.0)
    cl_arr[:, :, 0] = cl_arr[:, :, 0] * (1.0 - replace_m) + wool_r * replace_m
    cl_arr[:, :, 1] = cl_arr[:, :, 1] * (1.0 - replace_m) + wool_g * replace_m
    cl_arr[:, :, 2] = cl_arr[:, :, 2] * (1.0 - replace_m) + wool_b * replace_m
    cl_arr[:, :, 3] = np.clip(np.maximum(cl_arr[:, :, 3] * (1.0 - legs_all_mask * (1.0 - cl_sil)), replace_m * 248.0), 0, 255)
    cloak_back = Image.fromarray(np.uint8(cl_arr), 'RGBA')

    joints = {
        'shoulder':   np.array([w * 0.495, h * 0.335], dtype=np.float64),
        'elbow':      np.array([w * 0.435, h * 0.405], dtype=np.float64),
        'hand':       np.array([w * 0.342, h * 0.465], dtype=np.float64),
        'left_elbow': np.array([w * 0.845, h * 0.420], dtype=np.float64),
        'mace_tip':   np.array([w * 0.095, h * 0.220], dtype=np.float64),
        'pivot':      np.array([w * 0.600, h * 0.720], dtype=np.float64),
        'hip_mid':    np.array([w * 0.610, h * 0.565], dtype=np.float64),
        'far_hip':    np.array([w * 0.535, h * 0.575], dtype=np.float64),
        'far_knee':   np.array([w * 0.495, h * 0.695], dtype=np.float64),
        'far_ankle':  np.array([w * 0.500, h * 0.835], dtype=np.float64),
        'near_hip':   np.array([w * 0.680, h * 0.580], dtype=np.float64),
        'near_knee':  np.array([w * 0.740, h * 0.725], dtype=np.float64),
        'near_ankle': np.array([w * 0.815, h * 0.875], dtype=np.float64),
    }
    return {
        'master': base,
        'body': body_strike,
        'torso_walk': torso_walk,
        'cloak_back': cloak_back,
        'pauldron': pauldron,
        'upper': upper_arm,
        'fore': forearm,
        'left_arm': left_arm,
        'mace': mace,
        'far_thigh': far_thigh,
        'far_shin': far_shin,
        'far_boot': far_boot,
        'near_thigh': near_thigh,
        'near_shin': near_shin,
        'near_boot': near_boot,
        'joints': joints,
        'size': (w, h)
    }


def affine_place(layer: Image.Image, src_pivot, dst_pivot, angle_deg, canvas_size, scale_xy=(1.0, 1.0)):
    rad = math.radians(angle_deg)
    ca, sa = cos(rad), sin(rad)
    sx, sy = scale_xy
    a = ca / sx
    b = sa / sx
    d = -sa / sy
    e = ca / sy
    dx, dy = dst_pivot
    px, py = src_pivot
    c = px - (a * dx + b * dy)
    f = py - (d * dx + e * dy)
    return layer.convert('RGBa').transform(
        canvas_size, Image.Transform.AFFINE, (a, b, c, d, e, f), Image.Resampling.BICUBIC
    ).convert('RGBA')


def bone_place(layer: Image.Image, p0_src, p1_src, p0_dst, p1_dst, canvas_size, allow_stretch=False):
    """Place a RIGID armor plate aligned exactly from bone vector (p0_src -> p1_src) to (p0_dst -> p1_dst)."""
    v_src = p1_src - p0_src
    v_dst = p1_dst - p0_dst
    l_src = float(np.linalg.norm(v_src)) + 1e-6
    l_dst = float(np.linalg.norm(v_dst)) + 1e-6
    ang = math.degrees(atan2(v_dst[1], v_dst[0]) - atan2(v_src[1], v_src[0]))
    sc = (l_dst / l_src) if allow_stretch else 1.0
    return affine_place(layer, p0_src, p0_dst, ang, canvas_size, (sc, sc))


def solve_2link_knee_ik(hip, ankle, l_thigh, l_shin, bend_dir=-1.0):
    """Exact 2-link analytical knee IK! For a character walking LEFT (-X), knee bends FORWARD-LEFT (bend_dir = -1)."""
    vec = ankle - hip
    d = float(np.linalg.norm(vec))
    max_d = (l_thigh + l_shin) * 0.992
    min_d = abs(l_thigh - l_shin) + 4.0
    d_clamped = max(min_d, min(max_d, d))
    if d < 1e-4:
        return hip + np.array([0.0, l_thigh])
    ax = vec / d
    # Perpendicular pointing toward -X (forward-left when vector points mostly downward +Y!)
    # If ax = (0, 1), perp = (-1, 0) = (-ax[1], ax[0]) * (+1) -> bend_dir=-1 uses (-ax[1], ax[0])!
    perp = np.array([-ax[1], ax[0]], dtype=np.float64) * (-bend_dir)
    # Cosine law for hip-to-knee projection along hip-to-ankle axis
    along = (d_clamped * d_clamped + l_thigh * l_thigh - l_shin * l_shin) / (2.0 * d_clamped)
    h_sq = max(0.0, l_thigh * l_thigh - along * along)
    return hip + ax * along + perp * sqrt(h_sq)


def walk_pose_params(segs, phase: float):
    """Exact biomechanical joint targets for Sauron's looping 2-link IK armored march at phase in [0, 1)."""
    w, h = segs['size']
    a = TAU * phase
    bob_y = +0.010 * h * cos(2.0 * a)
    sway_x = -0.012 * w * sin(a)
    torso_lean = -1.8 - 0.7 * cos(2.0 * a)

    def foot_target(leg_phase, x_center_pct, ground_y_pct):
        p = leg_phase % 1.0
        stride_half = 0.125 * w
        if p < 0.60:
            u = p / 0.60
            foot_x = x_center_pct * w + (-1.0 + 2.0 * u) * stride_half
            foot_y = ground_y_pct * h + (1.0 - 2.0 * u) * 0.005 * h
            boot_pitch = smooth_keys(p, [0.0, 0.12, 0.48, 0.60], [8.0, 0.0, 0.0, -13.0])
        else:
            q = (p - 0.60) / 0.40
            foot_x = x_center_pct * w + cos(pi * q) * stride_half
            iso_slope = -cos(pi * q) * 0.005 * h
            lift = 0.044 * h * (sin(pi * (q ** 0.88)) ** 1.65)
            foot_y = ground_y_pct * h + iso_slope - lift
            boot_pitch = smooth_keys(q, [0.0, 0.30, 0.72, 1.0], [-13.0, -9.0, 4.5, 8.0])
        return np.array([foot_x, foot_y], dtype=np.float64), boot_pitch

    f_ankle_local, f_pitch = foot_target(phase, 0.565, 0.838)
    n_ankle_local, _ = foot_target(phase + 0.5, 0.645, 0.878)
    np_cyc = (phase + 0.5) % 1.0
    near_boot_yaw = smooth_keys(
        np_cyc,
        [0.00, 0.14, 0.44, 0.60, 0.78, 0.94, 1.00],
        [34.0, 29.0, 26.0, 17.0, 25.0, 33.0, 34.0],
    )
    arm_swing = -5.5 * cos(a - 0.25)
    fore_swing = arm_swing - 2.6 * cos(a - 0.55)
    mace_swing = fore_swing - 1.8 * cos(a - 0.75)
    left_arm_swing = +5.5 * cos(a - 0.25)
    cloak_sway = torso_lean * 0.65 + 2.4 * sin(a - 0.65)
    cloak_off = np.array([0.010 * w * sin(a - 0.8), 0.004 * h * cos(2.0 * a)], dtype=np.float64)
    return {
        'bob_y': bob_y,
        'sway_x': sway_x,
        'torso_lean': torso_lean,
        'f_ankle': f_ankle_local,
        'f_pitch': f_pitch,
        'n_ankle': n_ankle_local,
        'n_yaw': near_boot_yaw,
        'n_scale': (1.04, 0.94),
        'arm_swing': arm_swing,
        'fore_swing': fore_swing,
        'mace_swing': mace_swing,
        'left_arm_swing': left_arm_swing,
        'cloak_sway': cloak_sway,
        'cloak_off': cloak_off,
    }


def compose_rig_pose(segs, p, pad_xy=(0, 0)):
    """Composite Sauron's rigid 2-link IK skeleton & articulated armor layers from pose parameters p."""
    w, h = segs['size']
    px, py = pad_xy
    cw, ch = w + 2 * px, h + 2 * py
    j = segs['joints']
    origin = np.array([px, py], dtype=np.float64)

    hip_mid_src = j['hip_mid']
    hip_mid_dst = origin + hip_mid_src + np.array([p['sway_x'], p['bob_y']], dtype=np.float64)
    torso_lean = p['torso_lean']
    lean_rad = math.radians(torso_lean)
    R_body = np.array([[cos(lean_rad), -sin(lean_rad)], [sin(lean_rad), cos(lean_rad)]])

    def body_pt(src_pt):
        return hip_mid_dst + R_body @ (src_pt - hip_mid_src)

    def solve_leg(hip_src, knee_src, ankle_src, ankle_local):
        hip_dst = body_pt(hip_src)
        ankle_dst = origin + ankle_local
        l_thigh = float(np.linalg.norm(knee_src - hip_src))
        l_shin = float(np.linalg.norm(ankle_src - knee_src))
        vec = ankle_dst - hip_dst
        dist_ha = float(np.linalg.norm(vec))
        max_reach = (l_thigh + l_shin) * 0.985
        if dist_ha > max_reach:
            ankle_dst = hip_dst + vec * (max_reach / dist_ha)
        knee_dst = solve_2link_knee_ik(hip_dst, ankle_dst, l_thigh, l_shin, bend_dir=-1.0)
        return hip_dst, knee_dst, ankle_dst

    f_hip, f_knee, f_ankle = solve_leg(j['far_hip'], j['far_knee'], j['far_ankle'], p['f_ankle'])
    n_hip, n_knee, n_ankle = solve_leg(j['near_hip'], j['near_knee'], j['near_ankle'], p['n_ankle'])

    canvas = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
    # 1. Heavy tattered charcoal battle cloak billowing smoothly BEHIND both legs!
    cloak_dst = hip_mid_dst + p['cloak_off']
    canvas.alpha_composite(affine_place(segs['cloak_back'], hip_mid_src, cloak_dst, p['cloak_sway'], (cw, ch)))

    # 2. Far/Right Armored Leg (rigid thigh -> rigid fluted greave+knee-cop -> rigid sabaton!)
    canvas.alpha_composite(bone_place(segs['far_thigh'], j['far_hip'], j['far_knee'], f_hip, f_knee, (cw, ch)))
    canvas.alpha_composite(bone_place(segs['far_shin'], j['far_knee'], j['far_ankle'], f_knee, f_ankle, (cw, ch)))
    canvas.alpha_composite(affine_place(segs['far_boot'], j['far_ankle'], f_ankle, p['f_pitch'], (cw, ch)))

    # 3. Near/Left Armored Leg (sabaton UNDER overlapping fluted greave cuff so ankle pivot is 100% seamless!)
    canvas.alpha_composite(bone_place(segs['near_thigh'], j['near_hip'], j['near_knee'], n_hip, n_knee, (cw, ch)))
    canvas.alpha_composite(affine_place(segs['near_boot'], j['near_ankle'], n_ankle, p['n_yaw'], (cw, ch), p['n_scale']))
    canvas.alpha_composite(bone_place(segs['near_shin'], j['near_knee'], j['near_ankle'], n_knee, n_ankle, (cw, ch)))

    # 4. Upper Armored Body (crown helm, cuirass, overlapping steel tassets & chainmail skirt over hip sockets!)
    canvas.alpha_composite(affine_place(segs['torso_walk'], hip_mid_src, hip_mid_dst, torso_lean, (cw, ch)))

    # 5. TRUE CONTRALATERAL ARM SWING (right mace arm + left One-Ring gauntlet!)
    le_dst = body_pt(j['left_elbow'])
    canvas.alpha_composite(affine_place(segs['left_arm'], j['left_elbow'], le_dst, torso_lean + p['left_arm_swing'], (cw, ch)))

    sh_dst = body_pt(j['shoulder'])
    u_tot = torso_lean + p['arm_swing']
    ru = math.radians(u_tot)
    el_dst = sh_dst + np.array([[cos(ru), -sin(ru)], [sin(ru), cos(ru)]]) @ (j['elbow'] - j['shoulder'])
    f_tot = torso_lean + p['fore_swing']
    rf = math.radians(f_tot)
    ha_dst = el_dst + np.array([[cos(rf), -sin(rf)], [sin(rf), cos(rf)]]) @ (j['hand'] - j['elbow'])
    m_tot = torso_lean + p['mace_swing']

    canvas.alpha_composite(affine_place(segs['upper'], j['shoulder'], sh_dst, u_tot, (cw, ch)))
    canvas.alpha_composite(affine_place(segs['pauldron'], j['shoulder'], sh_dst, torso_lean + p['arm_swing'] * 0.15, (cw, ch)))
    canvas.alpha_composite(affine_place(segs['mace'], j['hand'], ha_dst, m_tot, (cw, ch)))
    canvas.alpha_composite(affine_place(segs['fore'], j['elbow'], el_dst, f_tot, (cw, ch)))
    return canvas


def render_walk_pose(segs, phase: float, pad_xy=(0, 0)):
    """Render one frame of Sauron's heavy, grounded 2-link IK armored bipedal march!"""
    return compose_rig_pose(segs, walk_pose_params(segs, phase), pad_xy)


def render_start_pose(segs, u: float, pad_xy=(0, 0)):
    """Render Sauron's smooth START-MOVING transition (u in [0, 1]):
    - u = 0.0: 100% exact Idle 39.png stance (feet planted wide, upright poised Dark Lord!)
    - u = 0.0..0.36: heavy forward lean, weight transfer onto planted front/far sabaton, near heel peels up
    - u = 0.36..1.00: commanding first armored stride sweeping near/back leg forward (toe turning 0 -> +34 deg!)
    - u = 1.0: 100% EXACT mathematical match to render_walk_pose(segs, phase=0.50) for zero-seam handoff!"""
    w, h = segs['size']
    j = segs['joints']
    px, py = pad_xy
    cw, ch = w + 2 * px, h + 2 * py
    if u <= 0.001:
        c = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
        c.alpha_composite(segs['master'], (px, py))
        return c

    tgt = walk_pose_params(segs, 0.50)
    s_all = u * u * (3.0 - 2.0 * u)
    # Weight drop -> rise over front leg -> heavy landing drop at u=1.0 (matches tgt['bob_y'] = +0.010*h!)
    bob_y = smooth_keys(u, [0.0, 0.22, 0.58, 0.86, 1.0], [0.0, 0.007 * h, -0.008 * h, 0.006 * h, tgt['bob_y']])
    # Shift center-of-mass smoothly LEFT over planted front/far foot during first lift, then center into stride!
    sway_x = smooth_keys(u, [0.0, 0.35, 0.68, 1.0], [0.0, -0.014 * w, -0.008 * w, tgt['sway_x']])
    torso_lean = smooth_keys(u, [0.0, 0.30, 0.72, 1.0], [0.0, -1.6, -2.4, tgt['torso_lean']])

    # Planted far/right foot stays locked to ground as accelerating pelvis glides past it (50.0% -> 69.0%)!
    f_x = smooth_keys(u, [0.0, 0.28, 0.65, 1.0], [j['far_ankle'][0], 0.545 * w, 0.625 * w, tgt['f_ankle'][0]])
    f_y = smooth_keys(u, [0.0, 0.50, 1.0], [j['far_ankle'][1], 0.838 * h, tgt['f_ankle'][1]])
    f_pitch = smooth_keys(u, [0.0, 0.55, 0.82, 1.0], [0.0, 0.0, -6.5, tgt['f_pitch']])

    # Near/left (back) foot peels off idle anchor (81.5% -> 52.0%) with low heavy swing clearance & inward toe turn!
    n_x = smooth_keys(u, [0.0, 0.26, 0.64, 1.0], [j['near_ankle'][0], 0.790 * w, 0.645 * w, tgt['n_ankle'][0]])
    lift_q = max(0.0, min(1.0, (u - 0.22) / 0.78))
    n_lift = 0.044 * h * (sin(pi * (lift_q ** 0.90)) ** 1.65)
    n_y = smooth_keys(u, [0.0, 0.50, 1.0], [j['near_ankle'][1], 0.878 * h, tgt['n_ankle'][1]]) - n_lift
    n_yaw = smooth_keys(u, [0.0, 0.25, 0.62, 0.88, 1.0], [0.0, 10.0, 24.0, 32.5, tgt['n_yaw']])
    n_sx = 1.0 + (tgt['n_scale'][0] - 1.0) * s_all
    n_sy = 1.0 + (tgt['n_scale'][1] - 1.0) * s_all

    # Subtle anticipation draw-back on Great Mace before swinging forward with first step into walk(0.50)!
    arm_sw = smooth_keys(u, [0.0, 0.25, 0.65, 1.0], [0.0, -1.4, 2.8, tgt['arm_swing']])
    fore_sw = smooth_keys(u, [0.0, 0.28, 0.68, 1.0], [0.0, -1.8, 4.0, tgt['fore_swing']])
    mace_sw = smooth_keys(u, [0.0, 0.30, 0.72, 1.0], [0.0, -2.1, 4.8, tgt['mace_swing']])
    left_sw = smooth_keys(u, [0.0, 0.25, 0.65, 1.0], [0.0, 1.5, -2.6, tgt['left_arm_swing']])
    cloak_sw = smooth_keys(u, [0.0, 0.45, 1.0], [0.0, -1.2, tgt['cloak_sway']])
    cloak_off = tgt['cloak_off'] * s_all

    pose = compose_rig_pose(segs, {
        'bob_y': bob_y, 'sway_x': sway_x, 'torso_lean': torso_lean,
        'f_ankle': np.array([f_x, f_y], dtype=np.float64), 'f_pitch': f_pitch,
        'n_ankle': np.array([n_x, n_y], dtype=np.float64), 'n_yaw': n_yaw, 'n_scale': (n_sx, n_sy),
        'arm_swing': arm_sw, 'fore_swing': fore_sw, 'mace_swing': mace_sw,
        'left_arm_swing': left_sw, 'cloak_sway': cloak_sw, 'cloak_off': cloak_off,
    }, pad_xy)
    return pose


def render_stop_pose(segs, u: float, pad_xy=(0, 0)):
    """Render Sauron's smooth STOP-MOVING braking & regal settle transition (u in [0, 1]):
    - u = 0.0: 100% EXACT mathematical match to render_walk_pose(segs, phase=0.00) (far heel strike!)
    - u = 0.0..0.48: heavy armored braking plant (far boot flattens + knee absorbs mass), back foot steps wide into anchor
    - u = 0.48..1.00: authoritative upright straighten with tiny damped poise overshoot & cloak inertia settle!
    - u = 1.0: 100% exact Idle 39.png stance (ZERO visual pop into idle breathing!)"""
    w, h = segs['size']
    j = segs['joints']
    px, py = pad_xy
    cw, ch = w + 2 * px, h + 2 * py
    if u >= 0.999:
        c = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
        c.alpha_composite(segs['master'], (px, py))
        return c

    src = walk_pose_params(segs, 0.00)
    s_settle = smooth_keys(u, [0.0, 0.60, 1.0], [0.0, 0.92, 1.0])

    # Heavy momentum absorption dip on braking plant (+0.015*h at u=0.24), then stately rise back to 0.0!
    bob_y = smooth_keys(u, [0.0, 0.24, 0.56, 0.84, 1.0], [src['bob_y'], 0.015 * h, 0.004 * h, -0.001 * h, 0.0])
    # Subtle forward braking weight shift onto front leg then settling centered between both planted sabatons!
    sway_x = smooth_keys(u, [0.0, 0.26, 0.64, 1.0], [src['sway_x'], -0.013 * w, -0.003 * w, 0.0])
    # Straighten from forward march lean (-2.5 deg) with subtle authoritative settle overshoot (+0.7 deg -> 0 deg)!
    torso_lean = smooth_keys(u, [0.0, 0.28, 0.66, 0.88, 1.0], [src['torso_lean'], -2.1, +0.65, +0.15, 0.0])

    # Forward far/right sabaton slaps flat (+8 -> 0 deg) and anchors firmly as pelvis decelerates into wide stance (44% -> 50%)!
    f_x = smooth_keys(u, [0.0, 0.44, 0.72, 1.0], [src['f_ankle'][0], 0.492 * w, j['far_ankle'][0], j['far_ankle'][0]])
    f_y = smooth_keys(u, [0.0, 0.50, 1.0], [src['f_ankle'][1], j['far_ankle'][1], j['far_ankle'][1]])
    f_pitch = smooth_keys(u, [0.0, 0.22, 0.50, 1.0], [src['f_pitch'], 0.0, 0.0, 0.0])

    # Trailing near/left foot lifts slightly (0.015*h low armored step) to anchor wide at 81.5%, toe turning back +21.5 -> 0 deg!
    n_x = smooth_keys(u, [0.0, 0.16, 0.54, 0.78, 1.0], [src['n_ankle'][0], 0.776 * w, 0.812 * w, j['near_ankle'][0], j['near_ankle'][0]])
    step_q = max(0.0, min(1.0, (u - 0.08) / 0.46))
    n_lift = 0.015 * h * (sin(pi * step_q) ** 1.5)
    n_y = smooth_keys(u, [0.0, 0.55, 1.0], [src['n_ankle'][1], j['near_ankle'][1], j['near_ankle'][1]]) - n_lift
    n_yaw = smooth_keys(u, [0.0, 0.22, 0.58, 0.82, 1.0], [src['n_yaw'], 16.0, 2.5, 0.0, 0.0])
    n_sx = src['n_scale'][0] + (1.0 - src['n_scale'][0]) * s_settle
    n_sy = src['n_scale'][1] + (1.0 - src['n_scale'][1]) * s_settle

    # Heavy Great Mace & One-Ring arms swing smoothly to idle poise with slight heavy weapon follow-through!
    arm_sw = smooth_keys(u, [0.0, 0.42, 0.74, 1.0], [src['arm_swing'], +0.9, +0.25, 0.0])
    fore_sw = smooth_keys(u, [0.0, 0.46, 0.78, 1.0], [src['fore_swing'], +1.3, +0.35, 0.0])
    mace_sw = smooth_keys(u, [0.0, 0.50, 0.82, 1.0], [src['mace_swing'], +1.8, +0.45, 0.0])
    left_sw = smooth_keys(u, [0.0, 0.44, 0.76, 1.0], [src['left_arm_swing'], -0.8, -0.2, 0.0])
    # Tattered battle cloak swings slightly forward with braking inertia before settling softly down!
    cloak_sw = smooth_keys(u, [0.0, 0.38, 0.72, 1.0], [src['cloak_sway'], +3.4, +0.9, 0.0])
    cloak_off = src['cloak_off'] * (1.0 - s_settle) + np.array([0.008 * w * sin(pi * min(1.0, u / 0.75)), 0.0]) * (1.0 - u)

    pose = compose_rig_pose(segs, {
        'bob_y': bob_y, 'sway_x': sway_x, 'torso_lean': torso_lean,
        'f_ankle': np.array([f_x, f_y], dtype=np.float64), 'f_pitch': f_pitch,
        'n_ankle': np.array([n_x, n_y], dtype=np.float64), 'n_yaw': n_yaw, 'n_scale': (n_sx, n_sy),
        'arm_swing': arm_sw, 'fore_swing': fore_sw, 'mace_swing': mace_sw,
        'left_arm_swing': left_sw, 'cloak_sway': cloak_sw, 'cloak_off': cloak_off,
    }, pad_xy)
    return pose


def draw_mace_swing_arc(canvas: Image.Image, center_xy, r_inner, r_outer, a0_deg, a1_deg, intensity):
    if intensity <= 0.02:
        return
    w, h = canvas.size
    overlay = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    dr = ImageDraw.Draw(overlay)
    cx, cy = center_xy
    steps = 18
    for i in range(steps):
        f0 = i / steps
        f1 = (i + 1) / steps
        ang0 = math.radians(a0_deg + (a1_deg - a0_deg) * f0)
        ang1 = math.radians(a0_deg + (a1_deg - a0_deg) * f1)
        fade = (f1 ** 1.6) * intensity
        pts = [
            (cx + cos(ang0) * r_inner, cy + sin(ang0) * r_inner),
            (cx + cos(ang0) * r_outer, cy + sin(ang0) * r_outer),
            (cx + cos(ang1) * r_outer, cy + sin(ang1) * r_outer),
            (cx + cos(ang1) * r_inner, cy + sin(ang1) * r_inner),
        ]
        dr.polygon(pts, fill=(132, 128, 126, int(74 * fade)))
        r_mid = r_inner + (r_outer - r_inner) * 0.70
        pts_hot = [
            (cx + cos(ang0) * r_mid, cy + sin(ang0) * r_mid),
            (cx + cos(ang0) * r_outer, cy + sin(ang0) * r_outer),
            (cx + cos(ang1) * r_outer, cy + sin(ang1) * r_outer),
            (cx + cos(ang1) * r_mid, cy + sin(ang1) * r_mid),
        ]
        dr.polygon(pts_hot, fill=(245, 138, 42, int(86 * fade)))
    overlay = overlay.filter(ImageFilter.GaussianBlur(radius=2.8))
    canvas.alpha_composite(overlay)


STRIKE_KEYS = [
    (0,    0.0,   0.0,   0.0,  0.0,  0.0,  0.0, 0.0),
    (3,   22.0,  30.0,  36.0,  2.0,  1.0, -0.3, 0.0),
    (7,   48.0,  62.0,  76.0,  4.4,  2.8, -0.9, 0.0),
    (9,   54.0,  68.0,  84.0,  5.0,  3.2, -1.0, 0.0),
    (11,  18.0,  16.0,  10.0,  0.2, -1.8, -0.1, 0.50),
    (13, -16.0, -32.0, -54.0, -4.4, -7.8,  0.6, 1.00),
    (15, -34.0, -52.0, -82.0, -5.4, -8.6,  1.0, 0.60),
    (18, -28.0, -42.0, -64.0, -3.8, -5.2,  0.7, 0.10),
    (21, -10.0, -14.0, -18.0, -1.2, -1.6,  0.2, 0.0),
    (23,   0.0,   0.0,   0.0,  0.0,  0.0,  0.0, 0.0),
]


def interp_strike(frame_f: float):
    ks = STRIKE_KEYS
    for i in range(len(ks) - 1):
        f0, f1 = ks[i][0], ks[i + 1][0]
        if f0 <= frame_f <= f1:
            t = (frame_f - f0) / max(1e-6, f1 - f0)
            s = t * t * (3.0 - 2.0 * t)
            return [ks[i][j] + (ks[i + 1][j] - ks[i][j]) * s for j in range(1, len(ks[i]))]
    return list(ks[-1][1:])


def render_strike_pose(segs, frame_f: float, pad_xy=(0, 0)):
    w, h = segs['size']
    px, py = pad_xy
    cw, ch = w + 2 * px, h + 2 * py
    j = segs['joints']

    u_ang, f_ang, m_ang, lean, lx_pct, ly_pct, blur_str = interp_strike(frame_f)
    origin = np.array([px, py], dtype=np.float64)
    lunge = np.array([lx_pct * w / 100.0, ly_pct * h / 100.0], dtype=np.float64)

    pivot_src = j['pivot']
    pivot_dst = origin + pivot_src + lunge
    lean_rad = math.radians(lean)
    R_body = np.array([[cos(lean_rad), -sin(lean_rad)], [sin(lean_rad), cos(lean_rad)]])

    def body_pt(src_pt):
        return pivot_dst + R_body @ (src_pt - pivot_src)

    sh_dst = body_pt(j['shoulder'])
    u_tot = lean + u_ang
    ru = math.radians(u_tot)
    el_dst = sh_dst + np.array([[cos(ru), -sin(ru)], [sin(ru), cos(ru)]]) @ (j['elbow'] - j['shoulder'])
    f_tot = lean + f_ang
    rf = math.radians(f_tot)
    ha_dst = el_dst + np.array([[cos(rf), -sin(rf)], [sin(rf), cos(rf)]]) @ (j['hand'] - j['elbow'])
    m_tot = lean + m_ang
    rm = math.radians(m_tot)
    tip_dst = ha_dst + np.array([[cos(rm), -sin(rm)], [sin(rm), cos(rm)]]) @ (j['mace_tip'] - j['hand'])

    canvas = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
    canvas.alpha_composite(affine_place(segs['body'], pivot_src, pivot_dst, lean, (cw, ch)))
    if blur_str > 0.02:
        r_tip = float(np.linalg.norm(tip_dst - sh_dst))
        cur_ang = math.degrees(atan2(tip_dst[1] - sh_dst[1], tip_dst[0] - sh_dst[0]))
        draw_mace_swing_arc(canvas, sh_dst, r_tip * 0.72, r_tip * 1.03, cur_ang + 44.0, cur_ang + 4.0, blur_str)
    canvas.alpha_composite(affine_place(segs['upper'], j['shoulder'], sh_dst, u_tot, (cw, ch)))
    canvas.alpha_composite(affine_place(segs['pauldron'], j['shoulder'], sh_dst, lean + u_ang * 0.16, (cw, ch)))
    canvas.alpha_composite(affine_place(segs['mace'], j['hand'], ha_dst, m_tot, (cw, ch)))
    canvas.alpha_composite(affine_place(segs['fore'], j['elbow'], el_dst, f_tot, (cw, ch)))
    return canvas


def main():
    raw_path = RAW / 'ai_sauron_raw.jpg'
    if SRC_ARTIFACT.exists():
        shutil.copy2(SRC_ARTIFACT, raw_path)
    im_raw = Image.open(raw_path).convert('RGB')
    keyed = chroma_key_sauron(im_raw)

    a = np.asarray(keyed)[:, :, 3]
    ys, xs = np.where(a > 12)
    pad = 10
    x0, y0 = max(0, int(xs.min()) - pad), max(0, int(ys.min()) - pad)
    x1, y1 = min(keyed.width, int(xs.max()) + pad + 1), min(keyed.height, int(ys.max()) + pad + 1)
    crop = keyed.crop((x0, y0, x1, y1))

    master_h = 420
    master_w = int(round(crop.width * master_h / crop.height))
    master = crop.resize((master_w, master_h), Image.Resampling.LANCZOS)
    master.save(GAME / '39.png', optimize=True)
    print(f'Saved LOTR/game/39.png ({master.width}x{master.height})')

    segs = build_sauron_segments(master)

    for fname, kf in [('sauron_lift.webp', 7.0), ('sauron_strike.webp', 13.0), ('sauron_follow.webp', 15.5)]:
        render_strike_pose(segs, kf, pad_xy=(0, 0)).save(GAME / fname, quality=92, method=5)

    res = 240
    w_cell = round(master_w * res / max(master_w, master_h) / 8) * 8
    h_cell = round(master_h * res / max(master_w, master_h) / 8) * 8
    px = round(w_cell * 0.65)
    py = round(h_cell * 0.30)
    fw, fh = w_cell + 2 * px, h_cell + 2 * py

    hi_px = int(round(master_w * 0.65))
    hi_py = int(round(master_h * 0.30))

    sheet = Image.new('RGBA', (6 * fw, 8 * fh), (0, 0, 0, 0))
    for frame in range(48):
        if frame < 24:
            phase = frame / 24.0
            pose_hi = render_walk_pose(segs, phase, pad_xy=(hi_px, hi_py))
        else:
            kf = float(frame - 24)
            pose_hi = render_strike_pose(segs, kf, pad_xy=(hi_px, hi_py))
        pose = pose_hi.resize((fw, fh), Image.Resampling.LANCZOS)
        sheet.paste(pose, ((frame % 6) * fw, (frame // 6) * fh))

    out_sheet = GAME / 'motion_39.webp'
    sheet.save(out_sheet, quality=90, method=5)
    print(f'Saved {out_sheet} ({sheet.width}x{sheet.height}, cell={fw}x{fh}, {out_sheet.stat().st_size // 1024} KB)')

    # Dedicated 12-frame (6x2) START-MOVING & STOP-MOVING smooth locomotion transition sheets (exact same cell size!)
    for tag, render_fn in [('start', render_start_pose), ('stop', render_stop_pose)]:
        tsheet = Image.new('RGBA', (6 * fw, 2 * fh), (0, 0, 0, 0))
        qc_grid = Image.new('RGBA', (260 * 6, 290 * 2), (98, 108, 66, 255))
        for frame in range(12):
            u_f = frame / 11.0
            pose_hi = render_fn(segs, u_f, pad_xy=(hi_px, hi_py))
            pose = pose_hi.resize((fw, fh), Image.Resampling.LANCZOS)
            tsheet.paste(pose, ((frame % 6) * fw, (frame // 6) * fh))
            crop = pose.crop((82, 48, 342, 338))
            qc_grid.alpha_composite(crop, ((frame % 6) * 260, (frame // 6) * 290))
        out_t = GAME / f'sauron_{tag}.webp'
        tsheet.save(out_t, quality=90, method=5)
        qc_grid.convert('RGB').save(RAW / f'sauron_{tag}_qc.jpg', quality=92)
        print(f'Saved {out_t} ({tsheet.width}x{tsheet.height}, {out_t.stat().st_size // 1024} KB) & sauron_{tag}_qc.jpg')

    # High-res 12-frame walk cycle contact sheet (every 2nd frame of the 24-frame cycle!) for thorough visual QC!
    walk_strip = Image.new('RGBA', (fw * 6, fh * 2), (108, 110, 66, 255))
    for idx in range(12):
        fidx = idx * 2
        cell = sheet.crop(((fidx % 6) * fw, (fidx // 6) * fh, ((fidx % 6) + 1) * fw, ((fidx // 6) + 1) * fh))
        walk_strip.alpha_composite(cell, ((idx % 6) * fw, (idx // 6) * fh))
    walk_strip.convert('RGB').save(RAW / 'sauron_walk_strip.jpg', quality=94)
    print('Saved LOTR/art-raw/sauron_walk_strip.jpg')


if __name__ == '__main__':
    main()
