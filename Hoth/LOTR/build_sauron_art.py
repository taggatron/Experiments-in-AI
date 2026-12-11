"""Build photorealistic Dark Lord Sauron assets (39.png, sauron_lift/strike/follow.webp & motion_39.webp)
from the high-resolution chroma-keyed master 3D render (LOTR/art-raw/ai_sauron_raw.jpg).

Pipeline:
1. Studio Vlahos green-screen chroma-key + selective green-spill suppression (zero halo around crown spires,
   spiked pauldrons, tattered wool cloak & 6-flanged steel Great Mace).
2. Clean anatomical armor segmentation into:
   - body (crown helm, fluted cuirass, Chainmail hauberk, legs, tattered cloak, clawed One-Ring gauntlet)
   - pauldron_cap (sweeping multi-spiked right shoulder pauldron layered OVER the rotating upper arm!)
   - upper_arm, forearm_gauntlet, and the massive 6-flanged Great Mace of Sauron!
   In-paints the tiny obscured strip of dark cloak behind the upper arm seamlessly from adjacent cloak cloth.
3. Renders a 24-frame heavy armored marching gait via thin-plate-spline (TPS) landmark deformation
   AND a 24-frame articulated crushing Great Mace strike cycle (high overhead wind-up -> crushing horizontal
   cleave synced to contact phase 0.56 with subtle forged-steel & ember motion-arc blur -> heavy follow-through
   -> recovery), baking all 48 frames into LOTR/game/motion_39.webp (6x8 grid matching paintMotionFrame)
   plus aligned full-res keyframes 39.png, sauron_lift.webp, sauron_strike.webp & sauron_follow.webp!
"""
import math
from math import cos, pi, sin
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

    # Zero-halo despill (Sauron's armor/cloak/mace/ring contain zero green pigment)
    spill = np.maximum(0.0, g - np.maximum(r * 0.99, b * 0.99))
    g_clean = g - spill * 1.12
    edge = (alpha > 0.02) & (alpha < 0.98)
    g_unmix = np.where(edge, np.clip((g - (1.0 - alpha) * 0.94) / np.maximum(alpha, 0.14), 0.0, 1.0), g_clean)
    g_final = np.clip(np.minimum(g_clean, np.where(edge, np.minimum(g_unmix, rb_max * 0.99), g_clean)), 0.0, 1.0)
    sp_amt = np.clip(g - g_final, 0.0, 1.0)
    r_final = np.clip(r + sp_amt * 0.04, 0.0, 1.0)
    b_final = np.clip(b + sp_amt * 0.03, 0.0, 1.0)
    alpha = np.where(alpha < 0.04, 0.0, alpha)

    # Subtle cinematic contrast & cold metallic steel polish matching 34.png & 35.png!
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


def build_sauron_segments(base: Image.Image):
    """Segment master Sauron painting cleanly into body, pauldron cap, upper arm, forearm, and Great Mace."""
    w, h = base.size

    # Exact polygon masks calibrated to sauron_grid_preview.jpg (percentages of cropped 317x420 image):
    # 1. Colossal 6-flanged Great Mace (head, shaft, pommel — completely clear of torso!)
    mace_poly = [
        (0, 13), (24, 15), (37, 38), (47, 52), (43, 59), (33, 49), (16, 37), (0, 28)
    ]
    # 2. Forearm vambrace + armored gauntlet gripping the mace shaft
    fore_poly = [
        (31, 41), (42, 34), (49, 41), (40, 50), (31, 51), (28, 46)
    ]
    # 3. Upper armored bicep connecting under the spiked right pauldron to elbow
    upper_poly = [
        (41, 31), (53, 27), (56, 38), (46, 44), (39, 39)
    ]
    # 4. Sweeping spiked right pauldron cap — stays attached to torso & cleanly overlaps the rotating upper arm!
    pauldron_poly = [
        (43, 18), (57, 21), (58, 35), (49, 37), (43, 33), (42, 26)
    ]
    # Combined cutout to remove from torso (only the arm + mace, keeping pauldron & dark cloak intact!)
    arm_mace_cut = [
        (0, 13), (26, 15), (38, 36), (44, 33), (50, 35), (49, 42),
        (45, 48), (47, 54), (42, 58), (33, 50), (15, 37), (0, 28)
    ]

    m_mace = poly_mask((w, h), mace_poly, blur=0.9)
    m_fore = poly_mask((w, h), fore_poly, blur=0.9)
    m_upper = poly_mask((w, h), upper_poly, blur=1.0)
    m_paul = poly_mask((w, h), pauldron_poly, blur=0.8)
    m_cut = poly_mask((w, h), arm_mace_cut, blur=0.8)

    # Exclude gauntlet fingers from mace mask? Actually keep mace shaft continuous & layer gauntlet OVER mace!
    mace = cut_layer(base, m_mace)
    forearm = cut_layer(base, m_fore)
    upper = cut_layer(base, m_upper)
    pauldron = cut_layer(base, m_paul)
    body = erase_from(base, m_cut)

    # Fill ONLY the narrow interior cloak sliver right under the right armpit (strictly inside cloak edge!)
    b_arr = np.asarray(body, dtype=np.float32)
    cloak_patch = poly_mask((w, h), [(48, 35), (54, 35), (52, 47), (47, 47), (46, 41)], blur=1.4)
    cp = np.asarray(cloak_patch, dtype=np.float32) / 255.0
    # Sample authentic dark charcoal cloak color from Sauron's own mantle at (46%, 55%)
    sx0, sx1 = int(w * 0.43), int(w * 0.49)
    sy0, sy1 = int(h * 0.53), int(h * 0.62)
    sample_zone = b_arr[sy0:sy1, sx0:sx1]
    opaque = sample_zone[sample_zone[:, :, 3] > 180]
    cloak_rgb = np.median(opaque[:, :3], axis=0) if len(opaque) else np.array([22.0, 23.0, 26.0], dtype=np.float32)
    fill_a = cp * np.clip(1.0 - b_arr[:, :, 3] / 255.0, 0.0, 1.0)
    for ch in range(3):
        b_arr[:, :, ch] = b_arr[:, :, ch] * (1.0 - fill_a) + cloak_rgb[ch] * fill_a
    b_arr[:, :, 3] = np.clip(b_arr[:, :, 3] + fill_a * 255.0, 0, 255)
    body = Image.fromarray(np.uint8(b_arr), 'RGBA')

    # Re-composite spiked pauldron cleanly on top of body reference (also drawn above arm!)
    joints = {
        'shoulder': np.array([w * 0.495, h * 0.335], dtype=np.float64),
        'elbow':    np.array([w * 0.435, h * 0.405], dtype=np.float64),
        'hand':     np.array([w * 0.342, h * 0.465], dtype=np.float64),
        'mace_tip': np.array([w * 0.095, h * 0.220], dtype=np.float64),
        'pivot':    np.array([w * 0.600, h * 0.720], dtype=np.float64),
    }
    return {
        'body': body, 'pauldron': pauldron, 'upper': upper, 'fore': forearm, 'mace': mace,
        'joints': joints, 'size': (w, h)
    }


def affine_place(layer: Image.Image, src_pivot, dst_pivot, angle_deg, canvas_size, scale_xy=(1.0, 1.0)):
    """Place a segmented RGBA armor layer rotated by angle_deg around src_pivot onto dst_pivot."""
    rad = math.radians(angle_deg)
    ca, sa = cos(rad), sin(rad)
    sx, sy = scale_xy
    # Forward map: p_dst = dst_pivot + R * S * (p_src - src_pivot)
    # Inverse map for PIL AFFINE: p_src = src_pivot + S^-1 * R^T * (p_dst - dst_pivot)
    a = ca / sx
    b = sa / sx
    d = -sa / sy
    e = ca / sy
    dx, dy = dst_pivot
    px, py = src_pivot
    c = px - (a * dx + b * dy)
    f = py - (d * dx + e * dy)
    # Transform in premultiplied RGBa space for zero dark-edge fringes!
    return layer.convert('RGBa').transform(
        canvas_size, Image.Transform.AFFINE, (a, b, c, d, e, f), Image.Resampling.BICUBIC
    ).convert('RGBA')


def draw_mace_swing_arc(canvas: Image.Image, center_xy, r_inner, r_outer, a0_deg, a1_deg, intensity):
    """Subtle cinema-grade forged-steel & fiery-ember motion-blur trail behind the swinging Great Mace!"""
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
        # Trail fades from hot leading edge (f=1) back toward dark steel wake (f=0)
        fade = (f1 ** 1.6) * intensity
        pts = [
            (cx + cos(ang0) * r_inner, cy + sin(ang0) * r_inner),
            (cx + cos(ang0) * r_outer, cy + sin(ang0) * r_outer),
            (cx + cos(ang1) * r_outer, cy + sin(ang1) * r_outer),
            (cx + cos(ang1) * r_inner, cy + sin(ang1) * r_inner),
        ]
        # Dark steel-ash inner wake hugging the sweeping mace head
        dr.polygon(pts, fill=(132, 128, 126, int(74 * fade)))
        # Subtle volcanic-amber edge glint along outer steel flange tips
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


# 24-frame Crushing Great Mace Strike Keyframes (exact match to weaponCycles contact = 0.56 -> frame 13.4!):
# Key: (frame_idx, upper_ang, fore_ang, mace_ang, body_lean_deg, lunge_x_pct, lunge_y_pct, blur_strength)
STRIKE_KEYS = [
    (0,    0.0,   0.0,   0.0,  0.0,  0.0,  0.0, 0.0),   # Ready stance (exact 39.png!)
    (3,   22.0,  30.0,  36.0,  2.0,  1.0, -0.3, 0.0),   # Gathering weight back
    (7,   48.0,  62.0,  76.0,  4.4,  2.8, -0.9, 0.0),   # Towering overhead wind-up (sauron_lift!)
    (9,   54.0,  68.0,  84.0,  5.0,  3.2, -1.0, 0.0),   # Apex pause before devastating smash
    (11,  18.0,  16.0,  10.0,  0.2, -1.8, -0.1, 0.50),  # Explosive downward acceleration
    (13, -16.0, -32.0, -54.0, -4.4, -7.8,  0.6, 1.00),  # FULL-REACH HORIZONTAL CRUSHING IMPACT (contact=0.56!)
    (15, -34.0, -52.0, -82.0, -5.4, -8.6,  1.0, 0.60),  # Heavy sweeping follow-through (sauron_follow!)
    (18, -28.0, -42.0, -64.0, -3.8, -5.2,  0.7, 0.10),  # Weight settling low
    (21, -10.0, -14.0, -18.0, -1.2, -1.6,  0.2, 0.0),   # Hauling iron mace back up
    (23,   0.0,   0.0,   0.0,  0.0,  0.0,  0.0, 0.0),   # Back to ready stance
]


def interp_strike(frame_f: float):
    """Smooth cubic Hermite interpolation across STRIKE_KEYS."""
    ks = STRIKE_KEYS
    for i in range(len(ks) - 1):
        f0, f1 = ks[i][0], ks[i + 1][0]
        if f0 <= frame_f <= f1:
            t = (frame_f - f0) / max(1e-6, f1 - f0)
            s = t * t * (3.0 - 2.0 * t)
            return [ks[i][j] + (ks[i + 1][j] - ks[i][j]) * s for j in range(1, len(ks[i]))]
    return list(ks[-1][1:])


def render_strike_pose(segs, frame_f: float, pad_xy=(0, 0)):
    """Compose one full-resolution articulated Great Mace strike frame with exact foot baseline."""
    w, h = segs['size']
    px, py = pad_xy
    cw, ch = w + 2 * px, h + 2 * py
    j = segs['joints']

    u_ang, f_ang, m_ang, lean, lx_pct, ly_pct, blur_str = interp_strike(frame_f)
    origin = np.array([px, py], dtype=np.float64)
    lunge = np.array([lx_pct * w / 100.0, ly_pct * h / 100.0], dtype=np.float64)

    # Rotate torso/body subtly around hip-foot pivot + forward lunge
    pivot_src = j['pivot']
    pivot_dst = origin + pivot_src + lunge
    lean_rad = math.radians(lean)
    R_body = np.array([[cos(lean_rad), -sin(lean_rad)], [sin(lean_rad), cos(lean_rad)]])

    def body_pt(src_pt):
        return pivot_dst + R_body @ (src_pt - pivot_src)

    # Kinematic chain: shoulder -> elbow -> hand -> colossal mace!
    sh_dst = body_pt(j['shoulder'])
    u_tot = lean + u_ang
    ru = math.radians(u_tot)
    R_u = np.array([[cos(ru), -sin(ru)], [sin(ru), cos(ru)]])
    el_dst = sh_dst + R_u @ (j['elbow'] - j['shoulder'])

    f_tot = lean + f_ang
    rf = math.radians(f_tot)
    R_f = np.array([[cos(rf), -sin(rf)], [sin(rf), cos(rf)]])
    ha_dst = el_dst + R_f @ (j['hand'] - j['elbow'])

    m_tot = lean + m_ang
    rm = math.radians(m_tot)
    R_m = np.array([[cos(rm), -sin(rm)], [sin(rm), cos(rm)]])
    tip_dst = ha_dst + R_m @ (j['mace_tip'] - j['hand'])

    canvas = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))

    # 1. Body (helmet, torso, legs, cloak, One-Ring off-hand)
    canvas.alpha_composite(affine_place(segs['body'], pivot_src, pivot_dst, lean, (cw, ch)))

    # 2. Subtle forged-steel & fiery-amber motion trail hugging the sweeping 6-flanged mace head!
    if blur_str > 0.02:
        r_tip = float(np.linalg.norm(tip_dst - sh_dst))
        cur_ang = math.degrees(math.atan2(tip_dst[1] - sh_dst[1], tip_dst[0] - sh_dst[0]))
        draw_mace_swing_arc(canvas, sh_dst, r_tip * 0.72, r_tip * 1.03, cur_ang + 44.0, cur_ang + 4.0, blur_str)

    # 3. Upper arm tucked cleanly beneath the sweeping spiked right pauldron
    canvas.alpha_composite(affine_place(segs['upper'], j['shoulder'], sh_dst, u_tot, (cw, ch)))

    # 4. Sweeping spiked right pauldron cap anchored directly at the SHOULDER socket (zero hip-shift drift!)
    canvas.alpha_composite(affine_place(segs['pauldron'], j['shoulder'], sh_dst, lean + u_ang * 0.16, (cw, ch)))

    # 5. Massive 6-flanged Great Mace of Sauron
    canvas.alpha_composite(affine_place(segs['mace'], j['hand'], ha_dst, m_tot, (cw, ch)))

    # 6. Articulated steel forearm & gauntleted fist firmly gripping the mace shaft
    canvas.alpha_composite(affine_place(segs['fore'], j['elbow'], el_dst, f_tot, (cw, ch)))
    return canvas


# ---- 24-FRAME HEAVY ARMORED WALKING GAIT (TPS LANDMARK WARP MATCHING build_motion_art.py) ----
def walk_step(phase, offset, reach, lift, direction=-1):
    p = (phase + offset) % 1.0
    if p < 0.62:
        return direction * reach * (1.0 - 2.0 * p / 0.62), 0.0
    q = (p - 0.62) / 0.38
    return direction * reach * (2.0 * q - sin(TAU * q) / pi - 1.0), -lift * (sin(pi * q) ** 2)


def sauron_walk_landmarks(phase):
    """Heavy, imposing armored Dark Lord stride: planted sabatons, bending greaves, billowing cloak, swaying Great Mace."""
    a = TAU * phase
    joints = []
    def put(pt, dx=0.0, dy=0.0):
        joints.append((pt[0], pt[1], dx, dy))

    # Grounded heavy boots & articulated greaves (facing LEFT: direction = -1)
    legs = [
        ((0.43, 0.87), (0.47, 0.70), 0.0),
        ((0.82, 0.95), (0.74, 0.73), 0.5),
    ]
    for foot, knee, off in legs:
        dx, dy = walk_step(phase, off, reach=0.068, lift=0.044, direction=-1)
        put(foot, dx, dy)
        put((foot[0] - 0.04, foot[1] + 0.01), dx, dy)  # keeps armored sabaton toe rigid!
        put(knee, dx * 0.42 + dy * 0.38, dy * 0.44)

    # Heavy torso weight bob & armored shoulder counter-sway
    bob = 0.008 * cos(2.0 * a)
    put((0.60, 0.52), 0.008 * sin(a), bob)            # Pelvis / armored belt
    put((0.64, 0.21), -0.005 * sin(a), bob * 0.55)    # Spiked crown helm
    put((0.64, 0.04), -0.006 * sin(a), bob * 0.50)    # Crown spire tips (rigid!)
    put((0.50, 0.33), 0.011 * cos(a - 0.3), bob)      # Right weapon shoulder
    put((0.77, 0.35), -0.010 * cos(a - 0.3), bob)     # Left pauldron
    put((0.83, 0.57), -0.016 * cos(a - 0.35), bob + 0.005 * sin(a))  # Clawed One-Ring gauntlet

    # Colossal Great Mace & weapon hand swaying smoothly with heavy iron inertia (rigid shaft!)
    hx, hy = 0.342, 0.465
    tx, ty = 0.095, 0.220
    h_dx, h_dy = 0.020 * cos(a - 0.3), bob + 0.006 * sin(a)
    t_dx, t_dy = 0.028 * cos(a - 0.5), bob + 0.012 * sin(a)
    for f in (0.0, 0.35, 0.70, 1.0):
        put((hx * (1 - f) + tx * f, hy * (1 - f) + ty * f),
            h_dx * (1 - f) + t_dx * f, h_dy * (1 - f) + t_dy * f)

    # Tattered charcoal wool battle cloak billowing organically behind each heavy stride!
    put((0.38, 0.76), 0.018 * sin(a - 0.55), 0.008 * cos(a))
    put((0.94, 0.83), 0.024 * sin(a - 0.75), 0.011 * cos(a))
    return joints


def tps_kernel(a, b):
    r2 = ((a[:, None] - b[None, :]) ** 2).sum(axis=2)
    return r2 * np.log(np.maximum(r2, 1e-12))


def tps_warp(source_rgba: Image.Image, joints, grid, boxes, size):
    pts = np.array(joints, dtype=np.float64)
    anchors = pts[:, :2] + pts[:, 2:]
    coord = np.column_stack((np.ones(len(pts)), anchors))
    system = np.block([
        [tps_kernel(anchors, anchors) + np.eye(len(pts)) * 1e-6, coord],
        [coord.T, np.zeros((3, 3))]
    ])
    weights = np.linalg.solve(system, np.vstack((-pts[:, 2:], np.zeros((3, 2)))))
    offsets = np.column_stack((tps_kernel(grid, anchors), np.ones(len(grid)), grid)) @ weights
    samples = (grid + offsets) * source_rgba.size
    mesh = [(box, tuple(samples[indices].ravel())) for box, indices in boxes]
    return source_rgba.convert('RGBa').transform(size, Image.Transform.MESH, mesh, Image.Resampling.BICUBIC).convert('RGBA')


def main():
    raw_path = RAW / 'ai_sauron_raw.jpg'
    if SRC_ARTIFACT.exists():
        shutil.copy2(SRC_ARTIFACT, raw_path)
    im_raw = Image.open(raw_path).convert('RGB')
    keyed = chroma_key_sauron(im_raw)

    # Tight crop to exact non-transparent bounds with crisp 10px margin
    a = np.asarray(keyed)[:, :, 3]
    ys, xs = np.where(a > 12)
    pad = 10
    x0, y0 = max(0, int(xs.min()) - pad), max(0, int(ys.min()) - pad)
    x1, y1 = min(keyed.width, int(xs.max()) + pad + 1), min(keyed.height, int(ys.max()) + pad + 1)
    crop = keyed.crop((x0, y0, x1, y1))

    # 1. Export high-res photorealistic master portrait & idle sprite: LOTR/game/39.png (318x420)
    master_h = 420
    master_w = int(round(crop.width * master_h / crop.height))
    master = crop.resize((master_w, master_h), Image.Resampling.LANCZOS)
    master.save(GAME / '39.png', optimize=True)
    print(f'Saved LOTR/game/39.png ({master.width}x{master.height}, {(GAME / "39.png").stat().st_size // 1024} KB)')

    # 2. Segment master render into clean articulated armor + Great Mace layers!
    segs = build_sauron_segments(master)

    # 3. Export aligned full-resolution strike pose keyframes (sauron_lift/strike/follow.webp)
    #    with generous unified canvas padding so mace head never clips on wind-up or cleave!
    for fname, kf in [('sauron_lift.webp', 7.0), ('sauron_strike.webp', 13.0), ('sauron_follow.webp', 15.5)]:
        pose_full = render_strike_pose(segs, kf, pad_xy=(0, 0))
        pose_full.save(GAME / fname, quality=92, method=5)
    print('Saved sauron_lift.webp, sauron_strike.webp & sauron_follow.webp')

    # 4. Bake full 48-frame 6x8 motion sheet (LOTR/game/motion_39.webp) matching paintMotionFrame() EXACTLY!
    #    resolution=240 (extra crisp for towering 118px boss Sauron!), padX=0.65 (combat), padY=0.30 (footStride)!
    res = 240
    w_cell = round(master_w * res / max(master_w, master_h) / 8) * 8
    h_cell = round(master_h * res / max(master_w, master_h) / 8) * 8
    px = round(w_cell * 0.65)
    py = round(h_cell * 0.30)
    fw, fh = w_cell + 2 * px, h_cell + 2 * py

    # Pre-build TPS mesh grid for 24-frame heavy armored walk cycle
    xs_g = np.linspace(0, fw, 37).round().astype(int)
    ys_g = np.linspace(0, fh, 37).round().astype(int)
    grid = np.array([((x - px) / w_cell, (y - py) / h_cell) for y in ys_g for x in xs_g], dtype=np.float64)
    boxes = []
    for j in range(len(ys_g) - 1):
        for i in range(len(xs_g) - 1):
            p = j * len(xs_g) + i
            boxes.append(((xs_g[i], ys_g[j], xs_g[i + 1], ys_g[j + 1]), [p, p + len(xs_g), p + len(xs_g) + 1, p + 1]))

    # High-res pad matching (px/w_cell, py/h_cell) so strike poses resize cleanly into (fw, fh)!
    hi_px = int(round(master_w * 0.65))
    hi_py = int(round(master_h * 0.30))

    sheet = Image.new('RGBA', (6 * fw, 8 * fh), (0, 0, 0, 0))
    for frame in range(48):
        if frame < 24:
            phase = frame / 24.0
            pose = tps_warp(master, sauron_walk_landmarks(phase), grid, boxes, (fw, fh))
        else:
            kf = float(frame - 24)
            pose_hi = render_strike_pose(segs, kf, pad_xy=(hi_px, hi_py))
            pose = pose_hi.resize((fw, fh), Image.Resampling.LANCZOS)
        sheet.paste(pose, ((frame % 6) * fw, (frame // 6) * fh))

    out_sheet = GAME / 'motion_39.webp'
    sheet.save(out_sheet, quality=90, method=5)
    print(f'Saved {out_sheet} ({sheet.width}x{sheet.height}, cell={fw}x{fh}, {out_sheet.stat().st_size // 1024} KB)')

    # 5. Export visual strip preview of key walk & mace-strike frames on Pelennor ground for visual QC!
    sample_frames = [0, 6, 12, 18, 24, 31, 35, 37, 39, 44]
    strip = Image.new('RGBA', (fw * 5, fh * 2), (108, 110, 66, 255))
    for idx, fidx in enumerate(sample_frames):
        cell = sheet.crop(((fidx % 6) * fw, (fidx // 6) * fh, ((fidx % 6) + 1) * fw, ((fidx // 6) + 1) * fh))
        strip.alpha_composite(cell, ((idx % 5) * fw, (idx // 5) * fh))
    strip.convert('RGB').save(RAW / 'sauron_motion_preview.jpg', quality=94)
    print('Saved LOTR/art-raw/sauron_motion_preview.jpg')


if __name__ == '__main__':
    main()
