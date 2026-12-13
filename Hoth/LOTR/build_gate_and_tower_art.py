"""Build:
1. Isometrically aligned Great Gatehouse with vaulted open stone passageway + separate pixel-exact
   left & right iron-bound oak doors for smooth animated opening/closing:
     - LOTR/game/gate_open.png
     - LOTR/game/gate_door_l.png
     - LOTR/game/gate_door_r.png
     - LOTR/game/mt_gate_meta.js
2. Seamlessly wall-integrated Gondor Watchtower sprites matching Level 1 Black Walls & Level 2/3 White Walls:
     - LOTR/game/wt_wall_black.png  (Black Pelennor Basalt lower wall bastion + ivory upper tower & hoarding)
     - LOTR/game/wt_wall_white.png  (Weathered Gondor Limestone lower bastion + ivory upper tower & hoarding)
3. Diagnostic visual preview: LOTR/art-raw/gate_and_towers_preview.jpg
"""
import json
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

GAME_DIR = Path('LOTR/game')


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0 + 1e-6), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def defringe_magenta(im):
    """Aggressively strip ALL magenta/pink chroma-key fringe around silhouette & threshold edges of 1.png & 2.png."""
    arr = np.asarray(im.convert('RGBA'), dtype=np.float32).copy()
    r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    # Chroma excess where both R and B exceed G (classic pink/magenta key spill)
    mag = np.maximum(0.0, np.minimum(r, b) - g)
    # Dilate transparency boundary by 6px so we clean both outer 1px fringe and wider pink bounce without touching blue banners
    a_bin = (a < 245).astype(np.uint8) * 255
    near_edge = np.asarray(Image.fromarray(a_bin).filter(ImageFilter.MaxFilter(13)), dtype=np.float32) > 10
    # Also detect strong pink/magenta anywhere near low-saturation stone (R > G + 10 and B > G + 8)
    fringe = near_edge & (mag > 6.5) & (a > 0)
    lum = 0.28 * r + 0.60 * g + 0.12 * b
    # Replace magenta hue cleanly with cool weathered limestone grey matching surrounding stone
    strength = np.clip((mag - 5.0) / 18.0, 0.0, 1.0)
    arr[fringe, 0] = arr[fringe, 0] * (1.0 - strength[fringe]) + lum[fringe] * 0.96 * strength[fringe]
    arr[fringe, 1] = arr[fringe, 1] * (1.0 - strength[fringe]) + lum[fringe] * 0.95 * strength[fringe]
    arr[fringe, 2] = arr[fringe, 2] * (1.0 - strength[fringe]) + lum[fringe] * 0.91 * strength[fringe]
    # Trim semi-transparent outer pink haze pixels completely
    hard_mag = near_edge & (mag > 22.0) & (a < 225)
    arr[hard_mag, 3] *= 0.08
    very_soft = (a < 28) & (mag > 8.0)
    arr[very_soft, 3] = 0.0
    return Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')


# Calibrated pixel-for-pixel from qc_1png_arch_grid.png (hugs strictly inside the carved white stone archivolt!)
_ARCH_TOP_XS = np.array([
    248.5, 250.0, 255.0, 260.0, 265.0, 270.0, 275.0, 280.0,
    285.0, 290.0, 295.0, 300.0, 305.0, 310.0, 315.0, 319.5
], dtype=np.float32)
_ARCH_TOP_YS = np.array([
    280.0, 269.0, 254.0, 243.0, 234.5, 227.5, 222.5, 219.0,
    216.5, 215.0, 214.5, 215.5, 218.5, 223.0, 231.0, 245.5
], dtype=np.float32)


def arch_top_y(x):
    """Exact inner dark-door ceiling contour of 1.png's Great Gate doorway (zero white stone molding leak!)."""
    return np.interp(x, _ARCH_TOP_XS, _ARCH_TOP_YS).astype(np.float32)


def arch_bot_y(x):
    """Exact stone threshold floor line of 1.png's Great Gate doorway (cleanly above bottom chroma fringe)."""
    return (371.2 - (x - 248.5) * (32.7 / 71.0)).astype(np.float32) if isinstance(x, np.ndarray) else (371.2 - (x - 248.5) * (32.7 / 71.0))


def iso_shear_image(im, sx=0.88, k_shear=-0.40, out_w=None, out_h=None, cx=None, cy=None, ox=None, oy=None):
    """Apply an isometric vertical-shear + horizontal foreshortening transform while keeping ALL vertical
    columns 100% strictly plumb vertical (ZERO leaning towers!):
        x_out = ox + sx * (x_in - cx)
        y_out = oy + (y_in - cy) + k_shear * (x_in - cx)
    """
    w, h = im.size
    if cx is None:
        cx, cy = w * 0.5, h * 0.5
    if out_w is None:
        corners = [(0, 0), (w, 0), (w, h), (0, h)]
        txs = [sx * (x - cx) for x, y in corners]
        tys = [(y - cy) + k_shear * (x - cx) for x, y in corners]
        pad = 6
        out_w = int(math.ceil(max(txs) - min(txs))) + pad * 2
        out_h = int(math.ceil(max(tys) - min(tys))) + pad * 2
        ox = -min(txs) + pad
        oy = -min(tys) + pad

    # Inverse affine matrix for PIL Image.transform (maps output pixel -> input pixel):
    # x_in = (x_out - ox) / sx + cx
    # y_in = (y_out - oy) - k_shear * (x_in - cx) + cy
    #      = (-k_shear / sx) * x_out + 1.0 * y_out + (k_shear * ox / sx - oy + cy)
    a = 1.0 / sx
    b = 0.0
    c = cx - ox / sx
    d = -k_shear / sx
    e = 1.0
    f = cy - oy + (k_shear * ox) / sx

    warped = im.transform((out_w, out_h), Image.Transform.AFFINE, (a, b, c, d, e, f), resample=Image.Resampling.BICUBIC)

    def fwd_pt(x, y):
        return (ox + sx * (x - cx), oy + (y - cy) + k_shear * (x - cx))

    return warped, (out_w, out_h, cx, cy, ox, oy), fwd_pt


def build_great_gate():
    """Carve pixel-exact twin oak doors from 1.png, paint a deep vaulted torchlit stone passageway inside,
    align the Gatehouse isometrically with the Level 1 curved wall tangent, and export sprites + hinge metadata!"""
    raw = defringe_magenta(Image.open(GAME_DIR / '1.png'))
    arr = np.asarray(raw, dtype=np.float32).copy()
    H, W = arr.shape[:2]
    yy, xx = np.mgrid[:H, :W].astype(np.float32)

    # 1. Exact inner archway mask (x in [248.5 .. 319.5], arch_top_y(x) .. arch_bot_y(x))
    # Calibrated pixel-for-pixel from qc_1png_arch_grid.png so ZERO white stone molding bleeds onto doors!
    y_top = arch_top_y(xx)
    y_bot = arch_bot_y(xx)
    in_arch = (xx >= 248.5) & (xx <= 319.5) & (yy >= y_top) & (yy <= y_bot)

    # Trim any residual magenta pixels along the bottom doorway threshold of raw 1.png
    below_thresh = (xx >= 247.0) & (xx <= 321.0) & (yy > y_bot + 0.5) & (yy < y_bot + 5.5)
    arr[below_thresh, 3] = 0.0

    # Anti-aliased soft archway mask (0.5px feathered boundary)
    arch_m_im = Image.fromarray(np.uint8(in_arch * 255), 'L').filter(ImageFilter.GaussianBlur(radius=0.5))
    arch_m = np.asarray(arch_m_im, dtype=np.float32) / 255.0

    # Split cleanly along exact center door meeting seam x = 281.5!
    seam_x = 281.5
    left_mask = np.clip(arch_m * smoothstep(seam_x + 0.7, seam_x - 0.7, xx), 0.0, 1.0)
    right_mask = np.clip(arch_m * smoothstep(seam_x - 0.7, seam_x + 0.7, xx), 0.0, 1.0)

    # Extract pixel-exact LEFT & RIGHT iron-bound oak doors straight from 1.png (zero white stone rim!)
    door_l_raw = arr.copy()
    door_l_raw[:, :, 3] = np.minimum(arr[:, :, 3], left_mask * 255.0)
    door_r_raw = arr.copy()
    door_r_raw[:, :, 3] = np.minimum(arr[:, :, 3], right_mask * 255.0)

    # 2. TRUE 3D RAY-CAST VAULTED GONDORIAN GATEHOUSE TUNNEL INTERIOR!
    # In 1.png space (before SX=0.88, K_SHEAR=-0.42), moving inward depth d along (-cos 0.56, -sin 0.56 * 0.72)
    # corresponds to screen displacement (in_vx, in_vy) = (-0.963, -0.786) per unit tunnel depth d!
    pave_tex = np.asarray(Image.open(GAME_DIR / 'mt_pave.jpg').convert('RGB'), dtype=np.float32)
    stone_tex = np.asarray(Image.open(GAME_DIR / 'mt_stone_white.jpg').convert('RGB'), dtype=np.float32)
    ph, pw = pave_tex.shape[:2]
    sh, sw = stone_tex.shape[:2]

    IN_VX, IN_VY = -0.963, -0.786
    D_TUN = 52.0       # Full massive thickness of Minas Tirith's outer curtain wall & gatehouse vault!
    D_REVEAL = 7.5     # Thick carved outer white-stone archivolt reveal before dark barrel vault begins!
    X_L, X_R = 248.5, 319.5
    W_ARCH = X_R - X_L

    interior = np.zeros((H, W, 3), dtype=np.float32)
    ys_a, xs_a = np.where(arch_m > 0.01)
    xf = xs_a.astype(np.float32)
    yf = ys_a.astype(np.float32)

    # Analytic 3D ray intersection through the arched gatehouse barrel vault!
    # At depth d >= 0, ray point back-projected onto front cross-section plane is:
    #   xc(d) = xf - IN_VX * d = xf + 0.963 * d
    #   yc(d) = yf - IN_VY * d = yf + 0.786 * d
    # Floor equation: yc(d) = arch_bot_y(xc(d)) = 371.2 - 0.46056 * (xc(d) - 248.5)
    #   => (0.786 + 0.46056 * 0.963) * d = arch_bot_y(xf) - yf
    d_floor = np.maximum(0.0, (arch_bot_y(xf) - yf) / (0.786 + (32.7 / 71.0) * 0.963))
    d_rwall = np.maximum(0.0, (X_R - xf) / 0.963)

    # March 64 steps along d in [0, min(d_floor, d_rwall, D_TUN)] to detect vaulted stone ceiling hits accurately!
    d_max_ray = np.minimum(np.minimum(d_floor, d_rwall), D_TUN)
    hit_ceil = np.zeros_like(xf, dtype=bool)
    d_ceil = np.full_like(xf, 1e6)
    xc_ceil = np.zeros_like(xf)
    yc_ceil = np.zeros_like(xf)
    N_STEPS = 64
    for s_i in range(1, N_STEPS + 1):
        d_s = (s_i / float(N_STEPS)) * d_max_ray
        xc_s = xf - IN_VX * d_s
        yc_s = yf - IN_VY * d_s
        yt_s = arch_top_y(xc_s)
        newly_hit = (~hit_ceil) & (d_s > 0.4) & (yc_s <= yt_s + 0.35)
        if np.any(newly_hit):
            hit_ceil[newly_hit] = True
            d_ceil[newly_hit] = d_s[newly_hit]
            xc_ceil[newly_hit] = xc_s[newly_hit]
            yc_ceil[newly_hit] = yc_s[newly_hit]

    # Classify exact first hit surface per pixel:
    #   0 = vaulted stone ceiling / arch soffit
    #   1 = right inner ashlar tunnel wall (facing inward-left toward camera!)
    #   2 = receding flagstone tunnel floor (inside tunnel d <= D_TUN)
    #   3 = sunlit Level 1 Minas Tirith courtyard seen straight through the rear archway (d > D_TUN)!
    is_ceil = hit_ceil
    is_rwall = (~is_ceil) & (d_rwall <= d_floor) & (d_rwall <= D_TUN)
    is_floor = (~is_ceil) & (~is_rwall) & (d_floor <= D_TUN)
    is_court = (~is_ceil) & (~is_rwall) & (~is_floor)

    rgb = np.zeros((len(xf), 3), dtype=np.float32)

    # --- SURFACE 2: RECEDING 3D FLAGSTONE TUNNEL FLOOR (seamless continuation of causeway!) ---
    if np.any(is_floor):
        df = d_floor[is_floor]
        xc_f = xf[is_floor] - IN_VX * df
        u_f = np.clip((xc_f - X_L) / W_ARCH, 0.0, 1.0)
        tu = np.mod((u_f * 260.0).astype(np.int32), pw)
        tv = np.mod((df * 5.2).astype(np.int32), ph)
        fcol = pave_tex[tv, tu].copy()
        # Raised ashlar wheel-guard curb stone along the right inner jamb foot (u_f > 0.88)
        curb = smoothstep(0.86, 0.93, u_f)
        fcol = fcol * (1.0 - curb[:, None] * 0.25) + np.array([150.0, 146.0, 138.0]) * (curb[:, None] * 0.25)
        # Physically accurate tunnel illumination on the floor:
        # Bright sunlit threshold shaft entering front opening (d=0..11) -> deep cool vaulted shade -> warm courtyard daylight spilling in at rear (d -> D_TUN)!
        sun_front = 1.0 - smoothstep(2.5, 13.5, df + (1.0 - u_f) * 5.5)
        court_spill = smoothstep(D_TUN * 0.52, D_TUN, df) * (0.55 + 0.45 * np.sin(u_f * math.pi))
        tunnel_amb = 0.20 + 0.14 * np.sin(u_f * math.pi)
        # Contact AO directly against front threshold rim & right inner wall corner
        jamb_ao = 0.62 + 0.38 * smoothstep(0.0, 0.14, np.minimum(u_f, 1.0 - u_f))
        lit = (tunnel_amb + sun_front * 0.68 + court_spill * 0.42) * jamb_ao
        # Cool shadowed tint inside tunnel, warm sunlit limestone at threshold & rear courtyard spill
        cool_tint = np.stack([
            0.88 + 0.18 * np.clip(sun_front + court_spill, 0.0, 1.0),
            0.91 + 0.11 * np.clip(sun_front + court_spill, 0.0, 1.0),
            1.02 - 0.08 * np.clip(sun_front + court_spill, 0.0, 1.0),
        ], axis=1)
        rgb[is_floor] = fcol * lit[:, None] * cool_tint

    # --- SURFACE 3: SUNLIT LEVEL 1 MINAS TIRITH COURTYARD BEYOND THE REAR ARCHWAY! ---
    if np.any(is_court):
        df = d_floor[is_court]
        xc_c = xf[is_court] - IN_VX * df
        u_c = (xc_c - X_L) / W_ARCH
        tu = np.mod((u_c * 240.0 + 40.0).astype(np.int32), pw)
        tv = np.mod((df * 4.8).astype(np.int32), ph)
        ccol = pave_tex[tv, tu].copy()
        # Bright sunlit Level 1 flagstones framed cleanly by the dark inner back arch silhouette!
        d_past = np.maximum(0.0, df - D_TUN)
        xc_back = xf[is_court] - IN_VX * D_TUN
        yc_back = yf[is_court] - IN_VY * D_TUN
        back_clearance = np.minimum(
            np.minimum(xc_back - X_L, X_R - xc_back),
            yc_back - arch_top_y(np.clip(xc_back, X_L, X_R))
        )
        arch_frame = smoothstep(0.0, 4.5, back_clearance)
        sun_c = (0.58 + 0.36 * smoothstep(0.0, 16.0, d_past)) * (0.35 + 0.65 * arch_frame)
        ccol[:, 0] *= sun_c * 1.04
        ccol[:, 1] *= sun_c * 1.01
        ccol[:, 2] *= sun_c * 0.94
        rgb[is_court] = ccol

    # --- SURFACE 1: RIGHT INNER ASHLAR STONE TUNNEL WALL WITH GOTHIC VAULT RIBS ---
    if np.any(is_rwall):
        dw = d_rwall[is_rwall]
        yc_w = yf[is_rwall] - IN_VY * dw
        z_w = np.maximum(0.0, arch_bot_y(X_R) - yc_w)
        tu = np.mod((dw * 6.5).astype(np.int32), sw)
        tv = np.mod((z_w * 4.8).astype(np.int32), sh)
        wcol = stone_tex[tv, tu].copy()
        # Outer white-stone jamb reveal (d < D_REVEAL) catches grazing daylight; deeper wall sits in cool Gothic shade!
        in_reveal = 1.0 - smoothstep(D_REVEAL - 1.5, D_REVEAL + 1.5, dw)
        # Sculpted transverse stone pilasters / Gothic vault ribs at d = 14, 28, 42!
        rib = np.zeros_like(dw)
        for rd in (14.0, 28.0, 42.0):
            rib = np.maximum(rib, np.exp(-(((dw - rd) / 2.2) ** 2)))
        rib_sh = 1.0 + 0.36 * rib - 0.24 * np.exp(-(((dw - 17.0) / 2.4) ** 2)) - 0.24 * np.exp(-(((dw - 31.0) / 2.4) ** 2))
        # Subtle recessed blind wall bays between ribs
        bay_ao = 1.0 - 0.22 * (1.0 - rib) * (1.0 - in_reveal)
        floor_ao = 0.62 + 0.38 * smoothstep(0.0, 16.0, z_w)
        top_ao = 0.65 + 0.35 * smoothstep(0.0, 18.0, np.maximum(0.0, (arch_bot_y(X_R) - arch_top_y(X_R)) - z_w))
        court_b = smoothstep(D_TUN * 0.62, D_TUN, dw) * 0.26
        lit_w = (0.19 + 0.34 * in_reveal + court_b) * rib_sh * bay_ao * floor_ao * top_ao
        # Crisp cool masonry shade (cool shadow blue-grey + warm outer reveal)
        tint_w = np.stack([
            0.85 + 0.16 * in_reveal,
            0.90 + 0.10 * in_reveal,
            1.02 - 0.06 * in_reveal,
        ], axis=1)
        wrgb = wcol * lit_w[:, None] * tint_w
        # One crisp localized iron sconce torch flame deep on the inner wall (d=21, z=48) — tiny jewel glow, NO huge orange smudge!
        sconce_d = np.hypot((dw - 21.0) / 4.2, (z_w - 48.0) / 7.5)
        sconce_bounce = np.exp(-(sconce_d ** 2) * 0.9) * 0.42
        flame_core = np.exp(-(((dw - 21.0) / 1.1) ** 2 + ((z_w - 50.0) / 2.2) ** 2))
        wrgb[:, 0] += sconce_bounce * 95.0 + flame_core * 185.0
        wrgb[:, 1] += sconce_bounce * 56.0 + flame_core * 145.0
        wrgb[:, 2] += sconce_bounce * 18.0 + flame_core * 55.0
        rgb[is_rwall] = wrgb

    # --- SURFACE 0: VAULTED STONE BARREL CEILING & CARVED ARCHIVOLT SOFFIT ---
    if np.any(is_ceil):
        dc = d_ceil[is_ceil]
        xc_k = xc_ceil[is_ceil]
        u_c = np.clip((xc_k - X_L) / W_ARCH, 0.0, 1.0)
        tu = np.mod((dc * 6.5).astype(np.int32), sw)
        tv = np.mod((u_c * 240.0).astype(np.int32), sh)
        vcol = stone_tex[tv, tu].copy()
        in_reveal = 1.0 - smoothstep(D_REVEAL - 1.2, D_REVEAL + 1.4, dc)
        # Carved transverse stone vault ribs stepping deeper along barrel ceiling!
        rib = np.zeros_like(dc)
        for rd in (14.0, 28.0, 42.0):
            rib = np.maximum(rib, np.exp(-(((dc - rd) / 2.2) ** 2)))
        lit_v = (0.12 + 0.24 * in_reveal + 0.10 * rib) * (0.65 + 0.35 * smoothstep(0.0, 0.25, u_c))
        tint_v = np.stack([
            0.84 + 0.14 * in_reveal,
            0.89 + 0.10 * in_reveal,
            1.02 - 0.06 * in_reveal,
        ], axis=1)
        rgb[is_ceil] = vcol * lit_v[:, None] * tint_v

    # --- ICONIC MINAS TIRITH RAISED BLACK-IRON PORTCULLIS GRILLE TUCKED UNDER THE ARCH CROWN! ---
    # Sits cleanly at the top ~18% of the arch opening right behind the outer stone reveal
    yt_f = arch_top_y(xf)
    yb_f = arch_bot_y(xf)
    # Portcullis bottom rail follows the gateway slope parallel to threshold, hanging ~20px below arch crown
    port_rail_y = 240.0 - (xf - 248.5) * (32.7 / 71.0) + 12.0
    in_port_zone = (yf >= yt_f + 1.0) & (yf <= port_rail_y + 4.5)
    if np.any(in_port_zone):
        # 7 forged square iron vertical bars + pointed iron spear tips + heavy horizontal riveted cross-bar
        bar_sp = 9.4
        bar_dist = np.abs(((xf - 252.5 + bar_sp * 0.5) % bar_sp) - bar_sp * 0.5)
        on_vbar = in_port_zone & (yf <= port_rail_y) & (bar_dist <= 1.25)
        # Tapered iron spear spike hanging 4.5px below bottom cross-rail
        spike_t = np.clip((yf - port_rail_y) / 4.5, 0.0, 1.0)
        on_spike = in_port_zone & (yf > port_rail_y) & (yf <= port_rail_y + 4.5) & (bar_dist <= 1.35 * (1.0 - spike_t))
        on_hbar = in_port_zone & (np.abs(yf - (port_rail_y - 2.5)) <= 1.8)
        on_hbar2 = in_port_zone & (np.abs(yf - (port_rail_y - 12.5)) <= 1.5)
        on_iron = on_vbar | on_spike | on_hbar | on_hbar2
        if np.any(on_iron):
            # Forged charcoal-iron with subtle cool metallic bevel highlight along sunlit edge
            hl = ((bar_dist < 0.6) & (on_vbar | on_spike)) | (np.abs(yf - (port_rail_y - 3.6)) < 0.8)
            iron_col = np.where(hl[on_iron, None], np.array([76.0, 82.0, 92.0]), np.array([28.0, 31.0, 37.0]))
            rgb[on_iron] = rgb[on_iron] * 0.15 + iron_col * 0.85

    # Crisp dark recessed contact ambient occlusion right along the outer stone arch rim & left vertical jamb
    left_ao = 0.42 + 0.58 * smoothstep(0.0, 4.5, xf - X_L)
    top_ao_rim = 0.36 + 0.64 * smoothstep(0.0, 5.5, yf - yt_f)
    rgb *= (left_ao * top_ao_rim)[:, None]

    interior[ys_a, xs_a] = np.clip(rgb, 0.0, 255.0)

    # Blend open vaulted interior cleanly into the Gatehouse!
    gate_open_raw = arr.copy()
    am = arch_m[:, :, None]
    gate_open_raw[:, :, :3] = arr[:, :, :3] * (1.0 - am) + interior * am
    # Ensure full opacity inside the carved doorway threshold (no see-through holes!)
    gate_open_raw[:, :, 3] = np.maximum(arr[:, :, 3], arch_m * 255.0)

    # Harmonize dark weathered lower plinths of 1.png cleanly toward Minas Tirith's bright white limestone outer walls!
    # (Replaces old black-basalt lower tint now that Level 1 outer walls are white Gondorian stone!)
    is_stone_body = (gate_open_raw[:, :, 3] > 20) & (arch_m < 0.05)
    # Exclude blue banners (B significantly higher than R)
    is_banner = (gate_open_raw[:, :, 2] > gate_open_raw[:, :, 0] + 18.0)
    stone_mask = is_stone_body & (~is_banner)
    # Gently lift dark brownish-grey shadow soot near the bottom 30% of towers & left curtain wing
    lum_g = 0.30 * gate_open_raw[:, :, 0] + 0.59 * gate_open_raw[:, :, 1] + 0.11 * gate_open_raw[:, :, 2]
    low_zone = smoothstep(265.0, 395.0, yy) * stone_mask.astype(np.float32)
    dark_soot = smoothstep(145.0, 55.0, lum_g) * low_zone
    # Lift sooty base shadow slightly & neutralize warm brown toward crisp ivory-white limestone
    gate_open_raw[:, :, 0] = gate_open_raw[:, :, 0] + dark_soot * 26.0
    gate_open_raw[:, :, 1] = gate_open_raw[:, :, 1] + dark_soot * 27.0
    gate_open_raw[:, :, 2] = gate_open_raw[:, :, 2] + dark_soot * 28.0
    # Slight overall cool-ivory stone harmonization across gatehouse masonry so it marries the white outer wall seamlessly
    sm3 = stone_mask.astype(np.float32)[:, :, None]
    gate_open_raw[:, :, :3] = gate_open_raw[:, :, :3] * (1.0 - sm3 * 0.06) + np.clip(gate_open_raw[:, :, :3] * np.array([1.02, 1.03, 1.05]), 0, 255) * (sm3 * 0.06)

    # 3. Apply EXACT isometric vertical shear (sx=0.88, k_shear=-0.42) using 2x supersampling for razor-sharp stonework!
    SX, K_SHEAR = 0.88, -0.42
    gate_open_im, params, fwd = iso_shear_image(Image.fromarray(np.uint8(np.clip(gate_open_raw, 0, 255)), 'RGBA'), sx=SX, k_shear=K_SHEAR)
    out_w, out_h, cx, cy, ox, oy = params
    door_l_full, _, _ = iso_shear_image(Image.fromarray(np.uint8(np.clip(door_l_raw, 0, 255)), 'RGBA'), sx=SX, k_shear=K_SHEAR,
                                        out_w=out_w, out_h=out_h, cx=cx, cy=cy, ox=ox, oy=oy)
    door_r_full, _, _ = iso_shear_image(Image.fromarray(np.uint8(np.clip(door_r_raw, 0, 255)), 'RGBA'), sx=SX, k_shear=K_SHEAR,
                                        out_w=out_w, out_h=out_h, cx=cx, cy=cy, ox=ox, oy=oy)
    # Final outer-edge magenta sweep after bicubic resampling so zero pink pixels survive!
    gate_open_im = defringe_magenta(gate_open_im)
    door_l_full = defringe_magenta(door_l_full)
    door_r_full = defringe_magenta(door_r_full)

    # Trim tight bounding box of gate_open_im and shift ALL door/hinge/arch coordinates identically!
    gb = gate_open_im.getbbox()
    gx0, gy0, gx1, gy1 = gb
    gate_open_im = gate_open_im.crop(gb)
    gw, gh = gate_open_im.size

    def norm_pt(x_in, y_in):
        px, py = fwd(x_in, y_in)
        return [round((px - gx0) / gw, 5), round((py - gy0) / gh, 5)]

    # Crop tight sub-sprites for Left & Right doors (aligned to gate_open_im pixel space!)
    dl_box = door_l_full.crop(gb).getbbox()
    dr_box = door_r_full.crop(gb).getbbox()
    door_l_crop = door_l_full.crop(gb).crop(dl_box)
    door_r_crop = door_r_full.crop(gb).crop(dr_box)

    # Build normalized archway clip polygon (24 points around exact inner arch!)
    arch_poly = []
    for i in range(17):
        x_s = 248.5 + 71.0 * (i / 16.0)
        arch_poly.append(norm_pt(x_s, float(arch_top_y(x_s))))
    arch_poly.append(norm_pt(319.5, float(arch_bot_y(319.5))))
    arch_poly.append(norm_pt(248.5, float(arch_bot_y(248.5))))

    meta = {
        'w': gw, 'h': gh,
        'hingeL': norm_pt(248.5, 315.0),
        'hingeR': norm_pt(319.5, 286.0),
        'doorL': [round(dl_box[0] / gw, 5), round(dl_box[1] / gh, 5), round((dl_box[2] - dl_box[0]) / gw, 5), round((dl_box[3] - dl_box[1]) / gh, 5)],
        'doorR': [round(dr_box[0] / gw, 5), round(dr_box[1] / gh, 5), round((dr_box[2] - dr_box[0]) / gw, 5), round((dr_box[3] - dr_box[1]) / gh, 5)],
        'archPoly': arch_poly,
        'archBottomL': norm_pt(248.5, float(arch_bot_y(248.5))),
        'archBottomR': norm_pt(319.5, float(arch_bot_y(319.5))),
    }

    gate_open_im.save(GAME_DIR / 'gate_open.png', optimize=True)
    door_l_crop.save(GAME_DIR / 'gate_door_l.png', optimize=True)
    door_r_crop.save(GAME_DIR / 'gate_door_r.png', optimize=True)
    js = '/* Auto-generated by LOTR/build_gate_and_tower_art.py — aligned animated Great Gate geometry */\n'
    js += 'const MT_GATE_META = ' + json.dumps(meta, separators=(',', ':')) + ';\n'
    (GAME_DIR / 'mt_gate_meta.js').write_text(js, encoding='utf-8')
    print(f'Saved gate_open.png ({gw}x{gh}), gate_door_l.png ({door_l_crop.size}), gate_door_r.png ({door_r_crop.size}) & mt_gate_meta.js')
    return gate_open_im, door_l_crop, door_r_crop, meta


def build_integrated_watchtower(dark=True):
    """Create a seamlessly wall-integrated Gondor Watchtower sprite (wt_wall_black.png or wt_wall_white.png):
    - Keeps 100% of 2.png's crisp upper turret, slate spire, crenellations, machicolations & timber hoarding (y < 244)
    - Re-clads the lower wall-height bastion base (y = 244..420 -> exact wall height!) in weathered Black Pelennor Basalt
      (for Level 1 Black Walls) or matching cool-ivory Gondor Limestone (for Level 2/3 White Walls), removing the awkward
      ground-level doorway on the sheer exterior cliff face and adding:
        * Exact wall-matched twin beveled horizontal stone belt moldings (matching w1/w2/w3 belt courses!)
        * Cantilevered transition stone cornice ledge right at wall parapet height (y = 244)
        * Slender recessed Gothic arrow slits & heavy battered mossy foundation plinth
        * Integrated subtle stone bastion side-fillets & ambient wall-junction shadows so it fuses cleanly into the wall!"""
    raw = defringe_magenta(Image.open(GAME_DIR / '2.png'))
    rw, rh = raw.size  # 148 x 420
    # Slight extra horizontal padding (+18px left/right) for integrated battered stone foundation & wall-seam shadow!
    pad_x, pad_b = 18, 12
    W, H = rw + pad_x * 2, rh + pad_b
    canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    canvas.paste(raw, (pad_x, 0))
    arr = np.asarray(canvas, dtype=np.float32)

    tex_path = GAME_DIR / ('mt_stone_black.jpg' if dark else 'mt_stone_white.jpg')
    stone_tex = np.asarray(Image.open(tex_path).convert('RGB'), dtype=np.float32)
    th, tw = stone_tex.shape[:2]

    # Exact geometry of 2.png inside padded canvas:
    # Center corner spine x_c = pad_x + 73.5
    # Left wall edge x_l = pad_x + 11.5 (flares out slightly to +6.5 at battered foot)
    # Right wall edge x_r = pad_x + 136.5 (flares out slightly to +141.5 at battered foot)
    # Parapet wall-junction cornice y_join = 244.0 (matches exact 110px Level 1 wall top!)
    # Base corner V-foot: left=(x_l, 394), center=(x_c, 424), right=(x_r, 394)
    x_c = pad_x + 73.5
    y_join = 244.0
    y_foot_c = 423.0
    y_foot_s = 392.0

    # 1. Soft grounded contact shadow wrapping left & right onto the wall & ground
    sh_im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(sh_im).polygon([
        (pad_x - 2, y_foot_s - 4), (x_c, y_foot_c + 6), (pad_x + rw + 4, y_foot_s - 2),
        (pad_x + rw + 8, y_foot_s + 8), (x_c, y_foot_c + 11), (pad_x - 8, y_foot_s + 8)
    ], fill=(16, 18, 14, 118))
    sh_a = np.asarray(sh_im.filter(ImageFilter.GaussianBlur(radius=5)), dtype=np.float32)
    # Composite shadow BEHIND tower
    da = arr[:, :, 3:4] / 255.0
    sa = sh_a[:, :, 3:4] / 255.0 * (1.0 - da)
    oa = da + sa
    arr[:, :, :3] = (arr[:, :, :3] * da + sh_a[:, :, :3] * sa) / np.maximum(oa, 1e-5)
    arr[:, :, 3:4] = oa * 255.0

    # 2. Build battered solid lower wall-bastion foundation mask (y_join .. y_foot, widening cleanly toward the foot!)
    # Left face polygon (shaded side) & Right face polygon (sunlit side)
    left_poly = [
        (pad_x + 11.5, y_join - 2), (x_c, y_join + 24),
        (x_c, y_foot_c), (pad_x + 5.5, y_foot_s)
    ]
    right_poly = [
        (x_c, y_join + 24), (pad_x + 136.5, y_join - 2),
        (pad_x + 142.5, y_foot_s), (x_c, y_foot_c)
    ]

    # Also build short integrated flared stone wall-buttress fillets at the left & right seams
    # so the Watchtower locks directly into the adjacent curved wall instead of looking pasted!
    fillet_l = [
        (pad_x + 1.0, y_join + 14), (pad_x + 12.0, y_join + 4),
        (pad_x + 7.5, y_foot_s - 2), (pad_x - 2.0, y_foot_s - 10)
    ]
    fillet_r = [
        (pad_x + 136.0, y_join + 4), (pad_x + 147.0, y_join + 14),
        (pad_x + 150.0, y_foot_s - 10), (pad_x + 140.5, y_foot_s - 2)
    ]

    # Render each bastion face with exact PBR wall-matched bilinear ashlar, Sobel normal-mapped lighting,
    # twin profiled string-course moldings, splayed arched Gothic arrow slits & mossy basal patina!
    lum_t = (0.299 * stone_tex[:, :, 0] + 0.587 * stone_tex[:, :, 1] + 0.114 * stone_tex[:, :, 2]) / 255.0
    gx_t = -(np.roll(lum_t, -1, axis=1) - np.roll(lum_t, 1, axis=1)) * 2.8
    gy_t = -(np.roll(lum_t, -1, axis=0) - np.roll(lum_t, 1, axis=0)) * 2.8

    def sample_bilin(arr_t, u_f, v_f):
        uf = np.mod(u_f, tw)
        vf = np.mod(v_f, th)
        u0 = np.floor(uf).astype(np.int32)
        v0 = np.floor(vf).astype(np.int32)
        u1 = (u0 + 1) % tw
        v1 = (v0 + 1) % th
        fu = uf - u0
        fv = vf - v0
        if arr_t.ndim == 3:
            fu = fu[:, None]
            fv = fv[:, None]
        return (arr_t[v0, u0] * (1.0 - fu) + arr_t[v0, u1] * fu) * (1.0 - fv) + (arr_t[v1, u0] * (1.0 - fu) + arr_t[v1, u1] * fu) * fv

    def paint_face(poly, is_right, is_fillet=False):
        mask_im = Image.new('L', (W, H), 0)
        ImageDraw.Draw(mask_im).polygon(poly, fill=255)
        mask_im = mask_im.filter(ImageFilter.GaussianBlur(radius=0.50))
        m = np.asarray(mask_im, dtype=np.float32) / 255.0
        ys, xs = np.where(m > 0.01)
        if not len(ys):
            return
        dx_c = np.abs(xs - x_c)
        face_w = 64.0
        u_f = np.clip(dx_c / face_w, 0.0, 1.0)
        y_top_col = (y_join + 24.0) - dx_c * (26.0 / 62.0)
        y_bot_col = y_foot_c - dx_c * ((y_foot_c - y_foot_s) / 68.0)
        vf = np.clip((ys - y_top_col) / np.maximum(1.0, y_bot_col - y_top_col), 0.0, 1.0)

        # Bilinear photographic 512x512 wall stone + normal-map micro-relief!
        su = dx_c * 3.1 + (180.0 if is_right else 0.0)
        sv = vf * 485.0
        col = sample_bilin(stone_tex, su, sv)
        tnx = sample_bilin(gx_t, su, sv)
        tny = sample_bilin(gy_t, su, sv)

        # Match 2.png & upgraded walls exact cinematic warm-right vs cool-left two-plane PBR lighting!
        bump_lit = (tnx * (0.34 if is_right else -0.18) - tny * 0.24)
        if is_right:
            col[:, 0] *= (1.08 if not dark else 1.24) + bump_lit * 0.42
            col[:, 1] *= (1.04 if not dark else 1.22) + bump_lit * 0.38
            col[:, 2] *= (0.96 if not dark else 1.18) + bump_lit * 0.34
            if dark:
                # Subtle volcanic basalt mineral specular glint on sunlit face!
                col += np.clip(bump_lit, 0.0, 1.0)[:, None] * np.array([28.0, 32.0, 38.0], dtype=np.float32)
        else:
            col[:, 0] *= (0.64 if not dark else 0.66) + bump_lit * 0.28
            col[:, 1] *= (0.66 if not dark else 0.69) + bump_lit * 0.28
            col[:, 2] *= (0.71 if not dark else 0.76) + bump_lit * 0.30

        # Cantilevered overhanging cornice shadow + sculpted dentil corbel shadows directly under y_join!
        col *= (1.0 - 0.46 * np.exp(-((vf - 0.038) / 0.042) ** 2))[:, None]
        dent = np.sin(u_f * math.pi * 10.0)
        in_dent = (vf >= 0.025) & (vf <= 0.095) & (dent < -0.15)
        col = np.where(in_dent[:, None], col * 0.68, col)

        # Twin beveled horizontal stone string-course belt moldings aligned with our curved walls!
        for bm_v, bw_v in [(0.48, 0.030), (0.78, 0.036)]:
            hi = np.exp(-((vf - bm_v) / (bw_v * 0.40)) ** 2)
            sh = np.exp(-((vf - (bm_v + bw_v * 0.92)) / (bw_v * 0.46)) ** 2)
            col = col * (1.0 + hi[:, None] * 0.30) * (1.0 - sh[:, None] * 0.48)

        # Corner quoin relief right along center vertical ridge + heavier battered plinth lower 22%!
        in_plinth = smoothstep(0.77, 0.82, vf)
        col *= (1.0 - in_plinth[:, None] * 0.11)
        if not is_fillet:
            quoin_step = np.where(np.mod(vf * 16.0, 2.0) < 1.0, 0.14, 0.09)
            quoin = (1.0 - smoothstep(0.0, quoin_step, u_f)) * (0.12 if is_right else -0.05)
            col *= (1.0 + quoin)[:, None]
            # Splayed arched Gothic arrow slit (matching 2.png upper tower & upgraded curved walls!)
            du_s = (u_f - 0.48)
            dv_s = (vf - 0.30)
            is_arch_cap = (dv_s < -0.085) & (dv_s >= -0.115) & (np.hypot(du_s / 0.044, (dv_s + 0.085) / 0.028) <= 1.0)
            is_slit = ((dv_s >= -0.085) & (dv_s <= 0.10) & (np.abs(du_s) <= 0.044)) | is_arch_cap
            is_jamb = (dv_s >= -0.118) & (dv_s <= 0.105) & (np.abs(du_s) > 0.044) & (np.abs(du_s) <= 0.095) & (~is_slit)
            jamb_lit = np.where((du_s < 0) if is_right else (du_s > 0), 1.18, 0.62)
            col = np.where(is_jamb[:, None], col * jamb_lit[:, None], col)
            col = np.where(is_slit[:, None], np.array([15.0, 17.0, 21.0], dtype=np.float32), col)
            is_sill = (dv_s > 0.10) & (dv_s <= 0.128) & (np.abs(du_s) <= 0.098)
            col = np.where(is_sill[:, None], col * 1.24, col)
            is_sill_sh = (dv_s > 0.128) & (dv_s <= 0.155) & (np.abs(du_s) <= 0.092)
            col = np.where(is_sill_sh[:, None], col * 0.68, col)

        # Mossy weathered basal patina pooling along wall foot (EXACT match to upgraded curved walls!)
        grime = smoothstep(0.64, 1.0, vf) * (0.38 if dark else 0.44)
        g_col = np.array([22.0, 25.0, 30.0], dtype=np.float32) if dark else np.array([54.0, 58.0, 44.0], dtype=np.float32)
        col = col * (1.0 - grime[:, None]) + g_col[None, :] * grime[:, None]

        am = m[ys, xs]
        if is_fillet:
            edge_dist = np.abs(xs - (pad_x + 12.0 if not is_right else pad_x + 136.0))
            am *= (1.0 - smoothstep(2.0, 12.0, edge_dist)) * 0.85

        dst = arr[ys, xs]
        ad = dst[:, 3:4] / 255.0
        sa_v = am[:, None]
        oa_v = sa_v + ad * (1.0 - sa_v)
        arr[ys, xs, :3] = (np.clip(col, 0, 255) * sa_v + dst[:, :3] * ad * (1.0 - sa_v)) / np.maximum(oa_v, 1e-5)
        arr[ys, xs, 3:4] = oa_v * 255.0

    # Paint crisp battered left & right bastion faces (ZERO blurry side halos — razor-clean silhouette!)
    paint_face(left_poly, is_right=False, is_fillet=False)
    paint_face(right_poly, is_right=True, is_fillet=False)

    # 3. Sculpted beveled stone transition cornice molding at exact parapet height y_join!
    im_t = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    dr = ImageDraw.Draw(im_t)
    c_p0 = (pad_x + 9.5, y_join - 2)
    c_pm = (x_c, y_join + 24)
    c_p1 = (pad_x + 138.5, y_join - 2)
    dr.line([(c_p0[0], c_p0[1] + 4), (c_pm[0], c_pm[1] + 4), (c_p1[0], c_p1[1] + 4)], fill=(30, 32, 34, 165), width=3)
    dr.line([c_p0, c_pm, c_p1], fill=(134, 136, 138, 250) if dark else (188, 184, 174, 245), width=5)
    dr.line([(c_p0[0], c_p0[1] - 2), (c_pm[0], c_pm[1] - 2)], fill=(186, 186, 182, 220), width=2)
    dr.line([(c_pm[0], c_pm[1] - 2), (c_p1[0], c_p1[1] - 2)], fill=(242, 238, 226, 235), width=2)

    # Subtle weathered stone patina transition on the lower 24px of the ivory turret directly above y_join
    arr2 = np.asarray(im_t, dtype=np.float32)
    if dark:
        yy2, xx2 = np.mgrid[:H, :W].astype(np.float32)
        y_corn = (y_join + 24.0) - np.abs(xx2 - x_c) * (26.0 / 62.0)
        above_m = (yy2 < y_corn - 2.0) & (yy2 > y_corn - 32.0) & (arr2[:, :, 3] > 20)
        f_pat = (1.0 - smoothstep(2.0, 32.0, y_corn - yy2)) * 0.24 * above_m.astype(np.float32)
        arr2[:, :, :3] = arr2[:, :, :3] * (1.0 - f_pat[:, :, None]) + np.array([72.0, 74.0, 76.0]) * f_pat[:, :, None]

    out_im = Image.fromarray(np.uint8(np.clip(arr2, 0, 255)), 'RGBA')
    out_name = 'wt_wall_black.png' if dark else 'wt_wall_white.png'
    out_im.save(GAME_DIR / out_name, optimize=True)
    print(f'Saved LOTR/game/{out_name} ({out_im.size}, {(GAME_DIR / out_name).stat().st_size // 1024} KB)')
    return out_im


def build_preview(gate_open, door_l, door_r, gate_meta, wt_black, wt_white):
    """Side-by-side visual verification of:
    1) Aligned Great Gatehouse: Closed (0.0) -> Half-Open (0.5) -> Wide Open (1.0)
    2) Live wall-integrated Level 1 Black & Level 2 White Watchtowers + aligned Gatehouse on Minas Tirith walls!"""
    # Panel A: Gate door states (closed / half / open)
    gw, gh = gate_open.size
    strip = Image.new('RGBA', (gw * 3 + 40, gh + 30), (96, 104, 68, 255))
    for idx, op in enumerate([0.0, 0.55, 1.0]):
        frame = gate_open.copy()
        if op < 0.99:
            # Preview perspective swing of left & right doors!
            sc_x = max(0.08, math.cos(op * 1.18))
            dl_x, dl_y, dl_w, dl_h = [int(round(v * (gw if i % 2 == 0 else gh))) for i, v in enumerate(gate_meta['doorL'])]
            dr_x, dr_y, dr_w, dr_h = [int(round(v * (gw if i % 2 == 0 else gh))) for i, v in enumerate(gate_meta['doorR'])]
            # Shrink & darken door leaves toward hinges
            nl_w = max(2, int(round(dl_w * sc_x)))
            nr_w = max(2, int(round(dr_w * sc_x)))
            dl_s = door_l.resize((nl_w, dl_h), Image.Resampling.LANCZOS)
            dr_s = door_r.resize((nr_w, dr_h), Image.Resampling.LANCZOS)
            dark_f = 1.0 - 0.55 * op
            for d_im, px, py in [(dl_s, dl_x, dl_y - int(op * 8)), (dr_s, dr_x + dr_w - nr_w, dr_y - int(op * 8))]:
                da = np.asarray(d_im, dtype=np.float32).copy()
                da[:, :, :3] *= dark_f
                frame.alpha_composite(Image.fromarray(np.uint8(np.clip(da, 0, 255)), 'RGBA'), (px, py))
        strip.alpha_composite(frame, (10 + idx * (gw + 10), 15))

    # Panel B: Compare raw 2.png vs wt_wall_black.png vs wt_wall_white.png
    raw2 = defringe_magenta(Image.open(GAME_DIR / '2.png'))
    tw_p = Image.new('RGBA', (620, 460), (74, 80, 76, 255))
    tw_p.alpha_composite(raw2, (25, 20))
    tw_p.alpha_composite(wt_black, (215, 15))
    tw_p.alpha_composite(wt_white, (420, 15))

    # Combine both panels vertically
    pw = max(strip.width, tw_p.width)
    out = Image.new('RGB', (pw, strip.height + tw_p.height), (40, 44, 42))
    out.paste(strip.convert('RGB'), (0, 0))
    out.paste(tw_p.convert('RGB'), ((pw - tw_p.width) // 2, strip.height))
    out.save('LOTR/art-raw/gate_and_towers_preview.jpg', quality=93)
    print('Saved LOTR/art-raw/gate_and_towers_preview.jpg')


def main():
    gate_open, door_l, door_r, meta = build_great_gate()
    wt_black = build_integrated_watchtower(dark=True)
    wt_white = build_integrated_watchtower(dark=False)
    build_preview(gate_open, door_l, door_r, meta, wt_black, wt_white)


if __name__ == '__main__':
    main()
