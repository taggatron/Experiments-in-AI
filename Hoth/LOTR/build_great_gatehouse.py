"""Synthesize a unified 2x-supersampled AAA PBR 3D Great Gatehouse of Minas Tirith in exact
Minas Tirith orthographic world space (RY = 0.72, SC = 1.25, ZERO affine shear!):
  - 100% continuous radial flagstone bridge roof deck + inner marble curb spanning unbroken
    from w1_e (a = 0.41) right across the archway into w1_se (a = 0.71) — ZERO roof gap!
  - TWO solid, perfectly round 3D cylindrical flanking gatehouse towers (ZERO squish/skew!)
    with flared plinths, torus string-courses, recessed arrow slits, corbelled machicolations,
    paved circular parapet decks & rings of rounded Gondorian white marble crenellations!
  - Monumental Gothic-pointed arched portal with carved marble voussoirs, vaulted stone barrel
    tunnel, warm inner sconce glow, forged black-iron portcullis grille & royal Gondor banners!
  - Pixel-matched animated PBR Gondorian oak & pewter White-Tree double doors!

Outputs:
  - LOTR/game/gate_open.png      (world-aligned unified 3D Great Gatehouse with open vaulted portal)
  - LOTR/game/gate_door_l.png    (left iron-bound oak & White-Tree door leaf)
  - LOTR/game/gate_door_r.png    (right iron-bound oak & White-Tree door leaf)
  - LOTR/game/gate_returns.png   (clean transparent stub; returns & roof are fused into gate_open.png)
  - LOTR/game/1.png              (closed Great Gatehouse HUD portrait matching in-game architecture)
  - LOTR/game/mt_gate_meta.js    (exact world placement, arch clip polygon & door hinge metadata)
  - LOTR/art-raw/qc_great_gatehouse.jpg (standalone open + closed + wall-composite QC)
"""
import json
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import build_minas_tirith_art as city
import build_stair_archways as archmod

ROOT = Path(__file__).resolve().parent
GAME_DIR = ROOT / 'game'
RAW_DIR = ROOT / 'art-raw'
city.RAW_DIR = RAW_DIR

SC = city.SC
RY = city.RY

# Exact Level-1 Outer Wall & Great Gatehouse 3D geometry (relative to Minas Tirith center MT)
R_IN = 699.0        # matches render_single_wall_segment (696 + 3)
R_OUT = 778.0       # matches render_single_wall_segment (774 + 4)
R_GATE_OUT = 782.0  # proud projecting central gatehouse front breastwork
R_DOOR = 768.0      # recessed double door plane inside the stone archivolt
E_BOT = 0.0
E_TOP = float(city.E_L1_WALL)       # 104.0 — exact flush match with w1_e & w1_se!
E_PARAPET_MID = E_TOP + 6.0         # 110.0 — slightly prouder central gatehouse front parapet

A0 = 0.405          # seamlessly locks into w1_e (a1 = 0.41 + 0.022)
A1 = 0.715          # seamlessly locks into w1_se (a0 = 0.71 - 0.022)
A_CENTER = 0.56
ARCH_HALF_A = 0.0445
E_SPRING = 44.0
E_CROWN = 78.0

# Two perfectly round, muscular 3D cylindrical gatehouse flanking towers (ZERO shear!)
TOWER_ANGLES = (0.482, 0.638)       # NE (upper-right) & SW (lower-left) symmetric around 0.56
TOWER_R_POS = 769.0                 # sits flush with curtain outer face & projects ~15.5u proud
TOWER_RAD = 24.8                    # bold 49.6-world-unit diameter true vertical cylinder!
TOWER_RAD_CROWN = 27.2              # corbelled overhanging machicolation crown!
TOWER_E_DECK = E_TOP + 24.0         # 128.0 — circular flagstone fighting platform!
TOWER_E_CREST = TOWER_E_DECK + 10.5 # 138.5 — ring of rounded Gondorian merlons!
TOWER_CENTERS = [(TOWER_R_POS * math.cos(a), TOWER_R_POS * math.sin(a)) for a in TOWER_ANGLES]


def arch_ceiling_vec(a):
    da = np.abs(a - A_CENTER)
    in_arch = da < ARCH_HALF_A
    u = np.clip(da / ARCH_HALF_A, 0.0, 1.0)
    lift = np.power(np.maximum(0.0, 1.0 - np.power(u, 1.85)), 0.66)
    z_ceil = E_SPRING + (E_CROWN - E_SPRING) * lift
    return z_ceil, in_arch, u, da


def arch_ceiling_scalar(a):
    da = abs(a - A_CENTER)
    if da >= ARCH_HALF_A:
        return E_SPRING
    u = da / ARCH_HALF_A
    return E_SPRING + (E_CROWN - E_SPRING) * math.pow(max(0.0, 1.0 - math.pow(u, 1.85)), 0.66)


def tower_radius_profile(z):
    """True circular radius profile R(z) of each flanking cylindrical gatehouse tower."""
    r = np.full_like(z, TOWER_RAD, dtype=np.float32)
    # Flared battered ashlar plinth foot grounded solidly at z = 0
    r += 2.6 * city.smoothstep(22.0, 0.0, z)
    # Molded lower & mid-shaft carved torus string-courses
    r += 1.25 * np.exp(-(((z - 24.0) / 1.8) ** 2))
    r += 1.15 * np.exp(-(((z - 76.0) / 1.8) ** 2))
    # Graceful outward corbelled flare up to overhanging machicolation crown (z = 112..128)
    r += (TOWER_RAD_CROWN - TOWER_RAD) * city.smoothstep(111.0, 121.0, z)
    # Crisp crowning cornice ring right below the crenellations
    r += 0.95 * np.exp(-(((z - 126.5) / 1.5) ** 2))
    return r


def inside_tower_vec(x, y, z, cx, cy):
    """Analytic 3D solid check for ONE perfectly round cylindrical Gondorian gatehouse tower
    with circular flagstone roof deck & 10 sculpted rounded Gondorian crenellations!"""
    dx = x - cx
    dy = y - cy
    d = np.hypot(dx, dy)
    r_prof = tower_radius_profile(z)

    # Solid cylindrical shaft & corbelled crown from ground z = 0 up to roof deck z = TOWER_E_DECK
    in_shaft = (z >= E_BOT) & (z <= TOWER_E_DECK) & (d <= r_prof)

    # Circular crenellated parapet ring above TOWER_E_DECK (z in [128.0 .. 138.5])
    # Solid lower breastwork sill (z = 128..132.5) + 10 rounded Gondorian merlons (z = 132.5..138.5)!
    r_par_in = TOWER_RAD_CROWN - 4.4
    in_par_ring = (z > TOWER_E_DECK) & (z <= TOWER_E_CREST) & (d >= r_par_in) & (d <= TOWER_RAD_CROWN)
    if np.any(in_par_ring):
        ang = np.arctan2(dy, dx)
        # 10 merlons evenly spaced around the circular crown (aligned cleanly with gatehouse axis!)
        ph = np.mod((ang - A_CENTER + math.pi) / (2.0 * math.pi) * 10.0, 1.0)
        # Merlon occupies middle 74% of each bay with rounded semicircular/arched crown profile!
        u_m = np.abs(ph - 0.5) / 0.37
        merlon_cap = np.where(u_m < 1.0, np.sqrt(np.maximum(0.0, 1.0 - u_m * u_m)), 0.0)
        z_cren_top = TOWER_E_DECK + 4.4 + 6.1 * merlon_cap
        in_cren = in_par_ring & (z <= z_cren_top)
    else:
        in_cren = np.zeros_like(in_shaft)

    return in_shaft | in_cren


def build_great_gatehouse():
    mat_white = city.load_pbr_material('ai_tex_white_ashlar.jpg', True, [216, 211, 200],
                                       normal_strength=2.5, spec=0.09, tame_orange=True)
    mat_pave = city.load_pbr_material('ai_tex_pave_flagstone.jpg', True, [210, 204, 192],
                                      normal_strength=2.3, soften_outliers=0.26)
    mat_marble = city.load_pbr_material('ai_tex_carved_marble.jpg', False, [226, 220, 208],
                                        normal_strength=1.5, spec=0.14, shininess=20)
    door_pbr = archmod.GondorDoorPBR(RAW_DIR / 'ai_tex_gondor_gate_door.jpg')

    # Compute exact tight world bounding box relative to Minas Tirith center MT
    pts = []
    for i in range(25):
        aa = A0 + (A1 - A0) * (i / 24.0)
        for rr in (R_IN - 12.0, R_OUT + 40.0):
            for ee in (E_BOT - 14.0, TOWER_E_CREST + 14.0):
                pts.append((math.cos(aa) * rr, math.sin(aa) * rr * RY - ee))
    for cx, cy in TOWER_CENTERS:
        for sx_i in (-1, 1):
            for sy_i in (-1, 1):
                for ee in (E_BOT - 14.0, TOWER_E_CREST + 14.0):
                    pts.append((cx + sx_i * (TOWER_RAD_CROWN + 14.0),
                                (cy + sy_i * (TOWER_RAD_CROWN + 14.0)) * RY - ee))

    wx0 = math.floor(min(p[0] for p in pts)) - 10
    wy0 = math.floor(min(p[1] for p in pts)) - 10
    wx1 = math.ceil(max(p[0] for p in pts)) + 10
    wy1 = math.ceil(max(p[1] for p in pts)) + 10

    SS = 2
    cw_lo = int(math.ceil((wx1 - wx0) * SC))
    ch_lo = int(math.ceil((wy1 - wy0) * SC))
    sc_hi = SC * SS
    cw_hi, ch_hi = cw_lo * SS, ch_lo * SS
    ox_hi = -wx0 * sc_hi
    oy_hi = -wy0 * sc_hi

    xs = (np.arange(cw_hi, dtype=np.float32) + 0.5 - ox_hi) / sc_hi
    ys = (np.arange(ch_hi, dtype=np.float32) + 0.5 - oy_hi) / sc_hi
    SX, SY = np.meshgrid(xs, ys)

    y_vals = [rr * math.sin(A0 + (A1 - A0) * (i / 20.0)) for rr in (R_IN - 8, R_OUT + 35) for i in range(21)]
    for _, cy in TOWER_CENTERS:
        y_vals += [cy - TOWER_RAD_CROWN - 8, cy + TOWER_RAD_CROWN + 8]
    y_min = min(y_vals) - 4.0
    y_max = max(y_vals) + 4.0

    def inside_gatehouse_solid(x, y, z):
        """Unified 3D solid combining:
          1. Continuous unbroken curved outer wall & full flagstone bridge roof (a in [A0..A1], r in [R_IN..R_OUT])
          2. Proud central gatehouse front parapet & carved Gothic archivolt (a in [0.482..0.638])
          3. Monumental Gothic arched tunnel cut cleanly through the wall (with receding stone threshold floor!)
          4. TWO solid, perfectly round cylindrical flanking gatehouse towers (NE & SW)
        """
        r = np.hypot(x, y)
        a = np.arctan2(y, x)
        in_a = (a >= A0) & (a <= A1)
        z_ceil, in_arch_a, u_a, da = arch_ceiling_vec(a)
        dz_arch = z - z_ceil

        # Central gatehouse front bay between the two flanking towers
        in_mid_bay = (a >= TOWER_ANGLES[0]) & (a <= TOWER_ANGLES[1])

        # Carved marble archivolt rings, central keystone, and cornice molding
        on_vous = in_arch_a & (dz_arch >= 0.0) & (dz_arch <= 6.2)
        on_key = in_arch_a & (u_a < 0.14) & (dz_arch >= 0.0) & (dz_arch <= 9.6)
        on_cornice = (z >= E_TOP - 2.6) & (z <= E_TOP)
        r_outer_loc = np.where(in_mid_bay, R_GATE_OUT, R_OUT)
        protrude = np.where(on_key, 2.0, np.where(on_vous, 1.15, np.where(on_cornice, 1.35, 0.0)))

        # 1. Main curved wall + 100% CONTINUOUS ROOF BRIDGE DECK across [A0..A1]
        # Give the tunnel floor solid 4-unit depth (z in [-3.5..0.6]) so the ray-marcher hits smooth flagstones with zero banding!
        z_floor_bot = np.where(in_arch_a, -3.5, E_BOT)
        in_wall = in_a & (r >= R_IN) & (r <= r_outer_loc + protrude) & (z >= z_floor_bot) & (z <= E_TOP)

        # 2. Continuous inner raised marble curb along r = R_IN (exact match with w1_e & w1_se!)
        in_curb = in_a & (r >= R_IN) & (r <= R_IN + 4.8) & (z >= E_TOP) & (z <= E_TOP + 5.2)

        # 3. Proud raised central gatehouse outer breastwork parapet between the two flanking towers
        # (sits strictly on outer front rim r in [R_GATE_OUT-7 .. R_GATE_OUT], leaving full wide walkway behind!)
        in_mid_parapet = in_mid_bay & (r >= R_GATE_OUT - 7.5) & (r <= R_GATE_OUT + 1.0) & (z >= E_TOP) & (z <= E_PARAPET_MID)

        # 4. Carve out the deep Gothic barrel-vault gateway tunnel (leaving solid flagstone floor at z <= 0.6!)
        in_tunnel = in_arch_a & (z > 0.6) & (z < z_ceil)
        in_wall = in_wall & (~in_tunnel)

        # 5. TWO solid, perfectly round 3D cylindrical flanking towers!
        in_t0 = inside_tower_vec(x, y, z, TOWER_CENTERS[0][0], TOWER_CENTERS[0][1])
        in_t1 = inside_tower_vec(x, y, z, TOWER_CENTERS[1][0], TOWER_CENTERS[1][1])

        return in_wall | in_curb | in_mid_parapet | in_t0 | in_t1

    # ---- STEP 1: FRONT-TO-BACK 3D ORTHOGRAPHIC RAY-MARCH + 6-STEP BINARY SURFACE REFINEMENT ----
    dy_step = 1.25
    n_steps = int(math.ceil((y_max - y_min) / dy_step)) + 2
    hit_mask = np.zeros((ch_hi, cw_hi), dtype=bool)
    hit_y = np.full((ch_hi, cw_hi), -1e9, dtype=np.float32)

    y_ray_lo = np.maximum(y_min, (SY + E_BOT - 5.5) / RY)
    y_ray_hi = np.minimum(y_max, (SY + TOWER_E_CREST + 4.0) / RY)
    active = y_ray_hi >= y_ray_lo

    for k in range(n_steps):
        yk = np.float32(y_max - k * dy_step)
        cand = active & (~hit_mask) & (yk <= y_ray_hi + dy_step) & (yk >= y_ray_lo - dy_step)
        if not np.any(cand):
            continue
        xc = SX[cand]
        zc = yk * RY - SY[cand]
        yc = np.full_like(xc, yk)
        ins = inside_gatehouse_solid(xc, yc, zc)
        if np.any(ins):
            cy_i, cx_i = np.where(cand)
            hy_i, hx_i = cy_i[ins], cx_i[ins]
            hit_mask[hy_i, hx_i] = True
            hit_y[hy_i, hx_i] = yk

    hy_idx, hx_idx = np.where(hit_mask)
    if len(hy_idx):
        hx_w = SX[hy_idx, hx_idx]
        hsy = SY[hy_idx, hx_idx]
        y_hi = hit_y[hy_idx, hx_idx] + dy_step
        y_lo = hit_y[hy_idx, hx_idx]
        for _ in range(6):
            ym = 0.5 * (y_hi + y_lo)
            zm = ym * RY - hsy
            ins = inside_gatehouse_solid(hx_w, ym, zm)
            y_lo = np.where(ins, ym, y_lo)
            y_hi = np.where(ins, y_hi, ym)
        hit_y[hy_idx, hx_idx] = y_lo

    # ---- STEP 2: GROUNDED SOFT DIRECTIONAL CAST SHADOWS ON PELENNOR CAUSEWAY ----
    arr = np.zeros((ch_hi, cw_hi, 4), dtype=np.float32)
    sh_im = Image.new('RGBA', (cw_hi, ch_hi), (0, 0, 0, 0))
    dr_sh = ImageDraw.Draw(sh_im)
    for cx_t, cy_t in TOWER_CENTERS:
        bx_t, by_t = cx_t * sc_hi + ox_hi, cy_t * RY * sc_hi + oy_hi
        rx_s = (TOWER_RAD + 6.0) * sc_hi
        ry_s = (TOWER_RAD + 6.0) * RY * sc_hi
        dr_sh.ellipse((bx_t - rx_s * 1.15 - 10 * sc_hi, by_t - ry_s * 0.4,
                       bx_t + rx_s * 1.05, by_t + ry_s * 1.05 + 4 * sc_hi), fill=(18, 22, 28, 108))
    sh_a = np.asarray(sh_im.filter(ImageFilter.GaussianBlur(radius=6.0 * SC)), dtype=np.float32)
    arr = city.alpha_over_arr(arr, sh_a[:, :, :3], sh_a[:, :, 3:4] / 255.0)

    # ---- STEP 3: EXACT 3D NORMALS & CALIBRATED MINAS TIRITH PBR SHADING ----
    if len(hy_idx):
        px = SX[hy_idx, hx_idx]
        py = hit_y[hy_idx, hx_idx]
        pz = py * RY - SY[hy_idx, hx_idx]
        pr = np.hypot(px, py)
        pa = np.arctan2(py, px)
        ca, sa = np.cos(pa), np.sin(pa)
        tx, ty = -sa, ca
        z_ceil, in_arch_a, u_a, da = arch_ceiling_vec(pa)
        in_mid_bay = (pa >= TOWER_ANGLES[0]) & (pa <= TOWER_ANGLES[1])

        # Finite-difference 3D normal from exact solid occupancy
        eps = 0.65
        gx = inside_gatehouse_solid(px - eps, py, pz).astype(np.float32) - inside_gatehouse_solid(px + eps, py, pz).astype(np.float32)
        gy = inside_gatehouse_solid(px, py - eps, pz).astype(np.float32) - inside_gatehouse_solid(px, py + eps, pz).astype(np.float32)
        gz = inside_gatehouse_solid(px, py, pz - eps).astype(np.float32) - inside_gatehouse_solid(px, py, pz + eps).astype(np.float32)
        gn = np.sqrt(gx * gx + gy * gy + gz * gz)
        nx0 = np.where(gn > 0.1, gx / np.maximum(gn, 1e-4), ca)
        ny0 = np.where(gn > 0.1, gy / np.maximum(gn, 1e-4), sa)
        nz0 = np.where(gn > 0.1, gz / np.maximum(gn, 1e-4), 0.1)

        # Detect hits belonging to either cylindrical flanking tower
        d_t0 = np.hypot(px - TOWER_CENTERS[0][0], py - TOWER_CENTERS[0][1])
        d_t1 = np.hypot(px - TOWER_CENTERS[1][0], py - TOWER_CENTERS[1][1])
        r_prof = tower_radius_profile(pz)
        on_t0 = (d_t0 <= r_prof + 1.2) & (pz <= TOWER_E_CREST + 1.0)
        on_t1 = (d_t1 <= r_prof + 1.2) & (pz <= TOWER_E_CREST + 1.0)
        on_tower = on_t0 | on_t1
        t_cx = np.where(on_t0, TOWER_CENTERS[0][0], TOWER_CENTERS[1][0])
        t_cy = np.where(on_t0, TOWER_CENTERS[0][1], TOWER_CENTERS[1][1])
        t_d = np.where(on_t0, d_t0, d_t1)
        t_ang = np.arctan2(py - t_cy, px - t_cx)

        # Exact smooth analytical cylindrical normal on tower drum walls (zero finite-difference faceting!)
        is_tower_top_deck = on_tower & (nz0 > 0.60) & (np.abs(pz - TOWER_E_DECK) < 2.2) & (t_d < TOWER_RAD_CROWN - 4.0)
        is_tower_cren_top = on_tower & (nz0 > 0.55) & (pz > TOWER_E_DECK + 2.0)
        is_tower_wall = on_tower & (~is_tower_top_deck) & (~is_tower_cren_top) & (nz0 < 0.55)
        nx0 = np.where(is_tower_wall, np.cos(t_ang), nx0)
        ny0 = np.where(is_tower_wall, np.sin(t_ang), ny0)
        nz0 = np.where(is_tower_wall, 0.04, nz0)

        # Surface classification across the entire unified 3D Gatehouse
        is_tunnel_floor = (~on_tower) & in_arch_a & (pz <= 1.8) & (nz0 > 0.50)
        is_top_walk = (~on_tower) & (nz0 > 0.55) & (np.abs(pz - E_TOP) <= 1.8) & (pr > R_IN + 4.6)
        is_curb = (~on_tower) & (pz > E_TOP + 0.5) & (pr <= R_IN + 5.6)
        is_mid_par_top = (~on_tower) & in_mid_bay & (nz0 > 0.55) & (pz > E_PARAPET_MID - 1.8)
        is_soffit = (~on_tower) & (nz0 < -0.20) & in_arch_a & (np.abs(pz - z_ceil) < 4.8)
        is_jamb_reveal = (~on_tower) & (~is_top_walk) & (~is_tunnel_floor) & (~is_soffit) & (np.abs(da - ARCH_HALF_A) < 0.015) & (pr < R_GATE_OUT - 1.5) & (pz < E_SPRING + 6.0)
        is_wall_outer = (~on_tower) & (~is_top_walk) & (~is_curb) & (~is_mid_par_top) & (~is_tunnel_floor) & (~is_soffit) & (~is_jamb_reveal) & (pr >= 0.5 * (R_IN + R_OUT))

        # Sample PBR White Ashlar, Radial Flagstone Paving & Carved Marble!
        arc_u = pa * pr
        t_arc_u = t_ang * TOWER_RAD
        u_wall = np.where(on_tower, t_arc_u * 4.8, np.where(is_jamb_reveal, (pr - R_IN) * 4.6, arc_u * 4.6))
        v_wall = (TOWER_E_CREST - pz) * 5.1
        alb_w, tnx_w, tny_w, tao_w = mat_white.sample(u_wall, v_wall)

        # Radial flagstone paving matches build_minas_tirith_art.py EXACTLY (arc_u * 6.0, (pr - r_in) * 7.2)!
        pave_u = np.where(is_tower_top_deck, (px - t_cx) * 5.5, (pa + math.pi) * ((R_IN + R_OUT) * 0.5) * 6.0)
        pave_v = np.where(is_tower_top_deck, (py - t_cy) * 5.5, (pr - R_IN) * 7.2)
        alb_p, tnx_p, tny_p, tao_p = mat_pave.sample(pave_u, pave_v)
        alb_m, tnx_m, tny_m, tao_m = mat_marble.sample(px * 4.2, py * 4.2)

        is_pave = is_top_walk | is_tower_top_deck | is_tunnel_floor
        is_marble = is_curb | is_tower_cren_top | is_mid_par_top
        alb = np.where(is_pave[:, None], alb_p, np.where(is_marble[:, None], alb_m, alb_w))
        tnx = np.where(is_pave, tnx_p, np.where(is_marble, tnx_m, tnx_w))
        tny = np.where(is_pave, tny_p, np.where(is_marble, tny_m, tny_w))
        ao = np.where(is_pave, tao_p * 1.02, np.where(is_marble, tao_m * 1.06, tao_w))
        sh = np.ones_like(pz)

        # Combine base normal with PBR tangent-space relief
        t_tx = np.where(on_tower, -np.sin(t_ang), tx)
        t_ty = np.where(on_tower, np.cos(t_ang), ty)
        nx = np.where(is_pave, tnx * tx * 0.55 + tny * ca * 0.55, nx0 + tnx * t_tx * 0.62)
        ny = np.where(is_pave, tnx * ty * 0.55 + tny * sa * 0.55, ny0 + tnx * t_ty * 0.62)
        nz = np.where(is_pave, np.ones_like(pz), nz0 - tny * 0.52)

        # --- A. CYLINDRICAL FLANKING TOWER ARCHITECTURAL DETAIL ---
        # 1. Corbelled machicolation arcade ring (12 dark recessed arches circling the crown at z = 114..125)
        in_tmach = is_tower_wall & (pz >= 113.5) & (pz <= 125.0)
        if np.any(in_tmach):
            bay_ph = np.mod((t_ang - A_CENTER + math.pi) / (2.0 * math.pi) * 12.0, 1.0)
            v_loc = (125.0 - pz) / 11.5
            ax_a = (bay_ph - 0.5) / 0.34
            ay_a = np.maximum(0.0, (0.42 - v_loc) / 0.42)
            in_a = in_tmach & (np.hypot(ax_a, ay_a) < 0.94) & (v_loc < 0.90)
            sh = np.where(in_a, sh * 0.20, sh)
            ao = np.where(in_a, ao * 0.42, ao)
            # Crisp cornice under-shadow right below crown lip
            sh = np.where(is_tower_wall, sh * (1.0 - 0.42 * np.exp(-((125.5 - pz) / 1.4) ** 2)), sh)

        # 2. Recessed vertical Gondorian arrow slits around the round tower drums (2 tiers!)
        if np.any(is_tower_wall):
            slit_ph = np.mod((t_ang - A_CENTER + math.pi) / (2.0 * math.pi) * 6.0, 1.0)
            on_slit_ang = np.abs(slit_ph - 0.5) < 0.048
            on_slit_lo = is_tower_wall & on_slit_ang & (pz >= 43.0) & (pz <= 62.0)
            on_slit_hi = is_tower_wall & on_slit_ang & (pz >= 84.0) & (pz <= 101.0)
            on_slit = on_slit_lo | on_slit_hi
            alb = np.where(on_slit[:, None], np.array([22.0, 26.0, 32.0], dtype=np.float32), alb)
            sh = np.where(on_slit, 0.25, sh)
            # Crisp horizontal torus band highlights & under-shadows
            sh = np.where(is_tower_wall, sh * (1.0 - 0.34 * np.exp(-((pz - 21.8) / 1.5) ** 2)), sh)
            sh = np.where(is_tower_wall, sh * (1.0 - 0.32 * np.exp(-((pz - 73.8) / 1.5) ** 2)), sh)
            alb = np.where((is_tower_wall & (np.abs(pz - 24.5) < 1.8))[:, None], alb * 1.07, alb)
            alb = np.where((is_tower_wall & (np.abs(pz - 76.5) < 1.8))[:, None], alb * 1.07, alb)

        # 3. Circular parapet deck inner shadow ring & concentric stone border on round tower tops!
        if np.any(is_tower_top_deck):
            t_edge = city.smoothstep(TOWER_RAD_CROWN - 9.0, TOWER_RAD_CROWN - 4.4, t_d)
            sh = np.where(is_tower_top_deck, sh * (1.0 - 0.24 * t_edge), sh)
            # Cast shadow from eastern crenellations onto western half of tower deck
            c_sh = is_tower_top_deck & ((px - t_cx) < 6.0) & (t_d > TOWER_RAD_CROWN - 10.5)
            sh = np.where(c_sh, sh * 0.84, sh)

        # 4. Subtle mossy stone weathering at tower & wall ground bases (z = 0..18)
        base_grime = (is_tower_wall | is_wall_outer) & (pz < 20.0)
        gf = np.where(base_grime, city.smoothstep(20.0, 0.0, pz) * 0.30, 0.0)
        alb = alb * (1.0 - gf[:, None]) + np.array([72.0, 74.0, 62.0], dtype=np.float32) * gf[:, None]

        # --- B. CURTAIN WALL & CENTRAL GATEHOUSE ARCHWAY ARCHITECTURAL DETAIL ---
        # 1. Arched machicolation gallery along outer wall & central gatehouse breastwork!
        z_top_facade = np.where(in_mid_bay, E_PARAPET_MID, E_TOP)
        z_from_top = z_top_facade - pz
        in_wmach = is_wall_outer & (z_from_top >= 2.2) & (z_from_top <= 14.0)
        if np.any(in_wmach):
            bay_w = 11.4
            bay_ph = np.mod(arc_u / bay_w, 1.0)
            v_loc = (z_from_top - 2.2) / 11.8
            ax_a = (bay_ph - 0.5) / 0.33
            ay_a = np.maximum(0.0, (0.44 - v_loc) / 0.44)
            in_a = in_wmach & (np.hypot(ax_a, ay_a) < 0.94) & (v_loc < 0.90)
            sh = np.where(in_a, sh * 0.22, sh)
            ao = np.where(in_a, ao * 0.45, ao)
            sh = np.where(is_wall_outer, sh * (1.0 - 0.38 * np.exp(-((z_from_top - 2.0) / 1.4) ** 2)), sh)

        # 2. Carved radiating marble archivolt voussoirs & sculpted central keystone!
        dz_arch = pz - z_ceil
        on_vous = is_wall_outer & in_arch_a & (dz_arch >= 0.0) & (dz_arch <= 6.2)
        on_bevel = is_wall_outer & in_arch_a & (dz_arch >= 4.6) & (dz_arch <= 7.5)
        vous_j = np.mod(u_a * 11.0, 1.0)
        v_seam = city.smoothstep(0.0, 0.09, vous_j) * city.smoothstep(0.0, 0.09, 1.0 - vous_j)
        alb = np.where(on_vous[:, None], alb * (1.08 + 0.06 * v_seam)[:, None], alb)
        sh = np.where(on_bevel, sh * 0.72, sh)
        ao = np.where(on_vous, ao * (0.86 + 0.14 * v_seam), ao)
        on_key = is_wall_outer & in_arch_a & (u_a < 0.14) & (dz_arch >= 0.0) & (dz_arch <= 9.6)
        alb = np.where(on_key[:, None], alb * 1.10, alb)

        # 3. Recessed dark vaulted stone ceiling soffit, transverse Gothic ribs & inner sconce torchlight!
        if np.any(is_soffit | is_jamb_reveal):
            d_in = np.clip((R_GATE_OUT - pr) / max(1.0, R_GATE_OUT - R_IN), 0.0, 1.0)
            in_rev = 1.0 - city.smoothstep(0.08, 0.18, d_in)
            rib_ph = np.mod(d_in * 4.5, 1.0)
            on_rib = (rib_ph < 0.18) | (rib_ph > 0.82)
            sh = np.where(is_soffit, np.where(on_rib, 0.18, 0.28) + 0.24 * in_rev, sh)
            ao = np.where(is_soffit, 0.50, ao)
            sh = np.where(is_jamb_reveal, (0.24 + 0.34 * in_rev) * np.where(on_rib, 0.82, 1.0), sh)
            ao = np.where(is_jamb_reveal, 0.62, ao)

        # 4. Receding sunlit stone tunnel floor inside the open Great Gate portal!
        if np.any(is_tunnel_floor):
            d_in = np.clip((R_GATE_OUT - pr) / max(1.0, R_GATE_OUT - R_IN), 0.0, 1.0)
            sun_front = 1.0 - city.smoothstep(0.04, 0.26, d_in)
            court_spill = city.smoothstep(0.62, 1.0, d_in)
            jamb_ao = 0.65 + 0.35 * city.smoothstep(0.0, 0.18, 1.0 - u_a)
            sh = np.where(is_tunnel_floor, (0.26 + 0.68 * sun_front + 0.36 * court_spill) * jamb_ao, sh)
            ao = np.where(is_tunnel_floor, ao * 0.86, ao)

        # 5. Contact AO on continuous flagstone roof deck near inner curb & flanking tower drums!
        if np.any(is_top_walk):
            w_frac = np.clip((pr - R_IN) / max(1.0, R_OUT - R_IN), 0.0, 1.0)
            edge_ao = city.smoothstep(0.0, 0.14, w_frac) * city.smoothstep(0.0, 0.16, 1.0 - w_frac)
            ao = np.where(is_top_walk, ao * (0.82 + 0.18 * edge_ao), ao)
            # Soft shadow cast by both tall flanking round towers onto the adjacent wall walkway & facade!
            d_near_tw = np.minimum(d_t0, d_t1)
            tw_ao = city.smoothstep(TOWER_RAD, TOWER_RAD + 18.0, d_near_tw)
            sh = np.where(is_top_walk | is_wall_outer, sh * (0.70 + 0.30 * tw_ao), sh)

        col = city.shade_pbr(alb, nx, ny, nz, ao=ao, shadow=sh,
                             spec_str=mat_white.spec, shininess=mat_white.shininess, is_dark=False)

        # Warm localized iron-sconce torchlight glow deep on the shaded inner stone jamb reveal!
        if np.any(is_jamb_reveal):
            d_in = np.clip((R_GATE_OUT - pr) / max(1.0, R_GATE_OUT - R_IN), 0.0, 1.0)
            sconce_d = np.hypot((d_in - 0.32) / 0.14, (pz - 36.0) / 14.0)
            s_glow = np.where(is_jamb_reveal, np.exp(-(sconce_d ** 2) * 0.9), 0.0)
            col[:, 0] += s_glow * 78.0
            col[:, 1] += s_glow * 46.0
            col[:, 2] += s_glow * 14.0

        arr[hy_idx, hx_idx, :3] = np.clip(col, 0, 255)
        arr[hy_idx, hx_idx, 3] = 255.0

    # ---- STEP 4: FORGED BLACK-IRON RAISED PORTCULLIS GRILLE TUCKED UNDER THE ARCH CROWN ----
    r_port = R_DOOR + 5.0
    z_rail = E_CROWN - 12.5
    port_im = Image.new('RGBA', (cw_hi, ch_hi), (0, 0, 0, 0))
    dr_p = ImageDraw.Draw(port_im)
    pts_rail = []
    for k_i in range(9):
        af = A_CENTER - ARCH_HALF_A * 0.76 + (2.0 * ARCH_HALF_A * 0.76) * (k_i / 8.0)
        za = arch_ceiling_scalar(af)
        if za > z_rail + 1.0:
            p_top = city.lp(r_port, af, za - 0.5, ox_hi, oy_hi, sc_hi)
            p_tip = city.lp(r_port, af, z_rail - 4.2, ox_hi, oy_hi, sc_hi)
            dr_p.line([p_top, p_tip], fill=(24, 28, 34, 244), width=max(1, int(round(1.5 * sc_hi))))
            dr_p.line([(p_top[0] + 0.6 * sc_hi, p_top[1]), (p_tip[0] + 0.6 * sc_hi, p_tip[1])],
                      fill=(96, 102, 114, 180), width=max(1, int(round(0.6 * sc_hi))))
            pts_rail.append(city.lp(r_port, af, z_rail, ox_hi, oy_hi, sc_hi))
    if len(pts_rail) >= 2:
        dr_p.line(pts_rail, fill=(22, 26, 32, 248), width=max(2, int(round(2.0 * sc_hi))))
    p_arr = np.asarray(port_im, dtype=np.float32)
    py_port = np.sqrt(np.maximum(0.0, r_port * r_port - SX * SX))
    vis_port = (p_arr[:, :, 3] > 5) & ((~hit_mask) | (py_port > hit_y - 0.8))
    if np.any(vis_port):
        pa_m = p_arr[vis_port, 3:4] / 255.0
        dst = arr[vis_port]
        ad = dst[:, 3:4] / 255.0
        oa = pa_m + ad * (1.0 - pa_m)
        arr[vis_port, :3] = (p_arr[vis_port, :3] * pa_m + dst[:, :3] * ad * (1.0 - pa_m)) / np.maximum(oa, 1e-5)
        arr[vis_port, 3:4] = oa * 255.0

    # ---- STEP 5: CONTINUOUS SCALLOPED WHITE-MARBLE CRENELLATIONS ON RETURNS & GATEHOUSE BREASTWORK ----
    # 1. Flanking returns joining w1_e & w1_se seamlessly right up to the two round towers!
    for s0, s1 in [(A0, TOWER_ANGLES[0] - 0.036), (TOWER_ANGLES[1] + 0.036, A1)]:
        city.render_crenellated_parapet_arc(
            arr, R_OUT - 0.5, s0, s1, E_TOP, mat_white, mat_marble, is_black=False,
            ox=ox_hi, oy=oy_hi, sc=sc_hi, back_side=False, skip_angles=(),
            par_thick=6.8, sill_h=5.2, merlon_h=6.2, merlon_arc_w=9.0, crenel_arc_w=2.6,
            cast_walkway_shadow=True
        )
    # 2. Raised central gatehouse parapet between the two cylindrical flanking towers!
    city.render_crenellated_parapet_arc(
        arr, R_GATE_OUT - 0.5, TOWER_ANGLES[0] + 0.038, TOWER_ANGLES[1] - 0.038, E_PARAPET_MID,
        mat_white, mat_marble, is_black=False,
        ox=ox_hi, oy=oy_hi, sc=sc_hi, back_side=False, skip_angles=(),
        par_thick=6.8, sill_h=4.6, merlon_h=6.4, merlon_arc_w=9.2, crenel_arc_w=2.6,
        cast_walkway_shadow=True
    )

    # ---- STEP 6: TWO PROUD BLUE-AND-WHITE WHITE-TREE-OF-GONDOR BANNERS FLANKING THE ARCHWAY ----
    for ba in (A_CENTER - 0.036, A_CENTER + 0.036):
        bx_f, by_f = city.lp(R_GATE_OUT + 2.5, ba, E_PARAPET_MID - 12.0, ox_hi, oy_hi, sc_hi)
        city.draw_gondor_banner(arr, bx_f, by_f, 11.5 * sc_hi, 28.0 * sc_hi, sc_hi)

    # ---- STEP 7: PIXEL-MATCHED 3D PBR GONDORIAN OAK & WHITE-TREE DOUBLE DOORS ----
    def render_door_3d(is_right):
        d_arr = np.zeros((ch_hi, cw_hi, 4), dtype=np.float32)
        # Note: at a = 0.56 (sin > 0, cos > 0), INCREASING angle moves DOWN-LEFT on screen!
        # So screen-LEFT leaf is a in [A_CENTER .. A_CENTER + ARCH_HALF_A],
        # and screen-RIGHT leaf is a in [A_CENTER - ARCH_HALF_A .. A_CENTER]!
        sa0 = (A_CENTER - ARCH_HALF_A) if is_right else A_CENTER
        sa1 = A_CENTER if is_right else (A_CENTER + ARCH_HALF_A)
        rad2 = R_DOOR * R_DOOR - SX * SX
        valid_x = rad2 >= 0.0
        yc = np.sqrt(np.maximum(0.0, rad2))
        zc = yc * RY - SY
        ac = np.arctan2(yc, SX)
        z_ceil, _, _, _ = arch_ceiling_vec(ac)
        ok = (
            valid_x & (ac >= sa0 - 0.002) & (ac <= sa1 + 0.002) &
            (zc >= E_BOT) & (zc <= z_ceil + 1.5) &
            ((~hit_mask) | (yc >= hit_y - 1.2))
        )
        dy_i, dx_i = np.where(ok)
        if not len(dy_i):
            return d_arr
        px = SX[dy_i, dx_i]
        py = yc[dy_i, dx_i]
        pz = zc[dy_i, dx_i]
        pa = ac[dy_i, dx_i]
        z_c, _, _, _ = arch_ceiling_vec(pa)

        # Map screen-left -> u = 0, screen-right -> u = 1
        u_tex = np.clip((A_CENTER + ARCH_HALF_A - pa) / max(1e-5, 2.0 * ARCH_HALF_A), 0.0, 1.0)
        v_frac = np.clip((E_CROWN - pz) / max(1.0, E_CROWN - E_BOT), 0.0, 1.0)
        v_tex = 0.04 + 0.94 * v_frac

        alb, tnx, tny, metal, ao_d = door_pbr.sample(u_tex, v_tex)

        # Curved hammered wrought-iron top arch molding rim hugging the Gothic arch curve!
        dz_top = z_c - pz
        on_arch_rim = (dz_top >= 0.0) & (dz_top <= 3.6)
        rim_riv = on_arch_rim & (np.abs(dz_top - 1.8) < 0.72) & (np.abs(np.mod(u_tex * 14.0, 1.0) - 0.5) < 0.16)
        iron_rim = np.array([46.0, 50.0, 56.0], dtype=np.float32)[None, :]
        alb = np.where(on_arch_rim[:, None], alb * 0.25 + iron_rim * 0.75, alb)
        alb = np.where(rim_riv[:, None], np.array([154.0, 160.0, 168.0], dtype=np.float32), alb)
        metal = np.where(on_arch_rim, np.maximum(metal, 0.85), metal)

        ca_d, sa_d = np.cos(pa), np.sin(pa)
        nx = ca_d + tnx * (-sa_d) * 0.55
        ny = sa_d + tnx * ca_d * 0.55
        nz = -tny * 0.55
        nlen = np.sqrt(nx * nx + ny * ny + nz * nz)
        nx /= np.maximum(nlen, 1e-4)
        ny /= np.maximum(nlen, 1e-4)
        nz /= np.maximum(nlen, 1e-4)

        # Recessed vault overhang & jamb ambient occlusion
        arch_sh = 0.62 + 0.38 * city.smoothstep(0.0, 10.0, dz_top)
        seam_ao = 1.0 - 0.28 * np.exp(-(((u_tex - 0.5) / 0.025) ** 2))
        jamb_ao = 0.76 + 0.24 * city.smoothstep(0.0, 0.10, np.minimum(u_tex, 1.0 - u_tex))
        col_d = city.shade_pbr(alb, nx, ny, nz, ao=ao_d * seam_ao * jamb_ao, shadow=arch_sh,
                               spec_str=0.14 + metal * 0.26, shininess=24, is_dark=False)
        d_arr[dy_i, dx_i, :3] = np.clip(col_d, 0, 255)
        d_arr[dy_i, dx_i, 3] = 255.0
        return d_arr

    door_l_hi = render_door_3d(is_right=False)
    door_r_hi = render_door_3d(is_right=True)

    # Downsample 2x supersampled renders cleanly to crisp final game resolution!
    gate_open_im = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA').resize((cw_lo, ch_lo), Image.Resampling.LANCZOS)
    door_l_full = Image.fromarray(np.uint8(np.clip(door_l_hi, 0, 255)), 'RGBA').resize((cw_lo, ch_lo), Image.Resampling.LANCZOS)
    door_r_full = Image.fromarray(np.uint8(np.clip(door_r_hi, 0, 255)), 'RGBA').resize((cw_lo, ch_lo), Image.Resampling.LANCZOS)

    # Crop tight bounding box & record exact world coordinates (relative to MT)!
    gb = gate_open_im.getbbox()
    gx0, gy0, gx1, gy1 = gb
    gate_open_im = gate_open_im.crop(gb)
    gw, gh = gate_open_im.size
    world_x = wx0 + gx0 / SC
    world_y = wy0 + gy0 / SC
    world_w = gw / SC
    world_h = gh / SC

    def world_to_norm(wx, wy):
        px = (wx - world_x) * SC
        py = (wy - world_y) * SC
        return [round(px / gw, 5), round(py / gh, 5)]

    def polar_to_norm(r, a, elev):
        return world_to_norm(r * math.cos(a), r * math.sin(a) * RY - elev)

    # Crop left & right doors tightly and compute normalized rects inside gate_open.png
    dl_box = door_l_full.getbbox()
    dr_box = door_r_full.getbbox()
    door_l_im = door_l_full.crop(dl_box)
    door_r_im = door_r_full.crop(dr_box)

    def box_to_norm(b):
        return [
            round((b[0] - gx0) / gw, 5),
            round((b[1] - gy0) / gh, 5),
            round((b[2] - b[0]) / gw, 5),
            round((b[3] - b[1]) / gh, 5),
        ]

    # Build exact normalized arch clip polygon (screen-LEFT = A_CENTER + ARCH_HALF_A -> screen-RIGHT = A_CENTER - ARCH_HALF_A)
    arch_poly = []
    n_arc = 19
    for i in range(n_arc):
        af = (A_CENTER + ARCH_HALF_A) - (2.0 * ARCH_HALF_A) * (i / float(n_arc - 1))
        arch_poly.append(polar_to_norm(R_DOOR, af, arch_ceiling_scalar(af) + 0.5))
    arch_poly.append(polar_to_norm(R_DOOR, A_CENTER - ARCH_HALF_A, E_BOT - 1.0))
    arch_poly.append(polar_to_norm(R_DOOR, A_CENTER + ARCH_HALF_A, E_BOT - 1.0))

    meta = {
        'w': gw,
        'h': gh,
        'worldAligned': True,
        'worldX': round(world_x, 2),
        'worldY': round(world_y, 2),
        'worldW': round(world_w, 2),
        'worldH': round(world_h, 2),
        'hingeL': polar_to_norm(R_DOOR, A_CENTER + ARCH_HALF_A, E_BOT + 22.0),
        'hingeR': polar_to_norm(R_DOOR, A_CENTER - ARCH_HALF_A, E_BOT + 22.0),
        'doorL': box_to_norm(dl_box),
        'doorR': box_to_norm(dr_box),
        'archPoly': arch_poly,
        'archBottomL': polar_to_norm(R_DOOR, A_CENTER + ARCH_HALF_A, E_BOT),
        'archBottomR': polar_to_norm(R_DOOR, A_CENTER - ARCH_HALF_A, E_BOT),
    }

    # Save game assets!
    gate_open_im.save(GAME_DIR / 'gate_open.png', optimize=True)
    door_l_im.save(GAME_DIR / 'gate_door_l.png', optimize=True)
    door_r_im.save(GAME_DIR / 'gate_door_r.png', optimize=True)
    # Clean transparent stub for legacy gate_returns.png (returns & full continuous roof are fused into gate_open.png!)
    Image.new('RGBA', (2, 2), (0, 0, 0, 0)).save(GAME_DIR / 'gate_returns.png')

    # Save closed Great Gatehouse composite as 1.png (HUD portrait & standalone icon!)
    closed_im = gate_open_im.copy()
    closed_im.alpha_composite(door_l_im, (dl_box[0] - gx0, dl_box[1] - gy0))
    closed_im.alpha_composite(door_r_im, (dr_box[0] - gx0, dr_box[1] - gy0))
    closed_im.save(GAME_DIR / '1.png', optimize=True)

    # Save MT_GATE_META
    meta_js = (
        '/* Auto-generated by LOTR/build_great_gatehouse.py — unified 3D PBR Great Gatehouse (ZERO shear, ZERO roof gap!) */\n'
        'const MT_GATE_META = ' + json.dumps(meta, separators=(',', ':')) + ';\n'
    )
    (GAME_DIR / 'mt_gate_meta.js').write_text(meta_js, encoding='utf-8')

    # Save side-by-side Open vs Closed QC preview in art-raw/
    qc_w = gw * 2 + 48
    qc_h = gh + 40
    qc = Image.new('RGB', (qc_w, qc_h), (78, 86, 54))
    qc.paste(closed_im, (16, 20), closed_im)
    qc.paste(gate_open_im, (gw + 32, 20), gate_open_im)
    qc.save(RAW_DIR / 'qc_great_gatehouse.jpg', quality=92)

    print(f'Built 3D PBR Great Gatehouse: {gw}x{gh} (world {world_x:.1f},{world_y:.1f} {world_w:.1f}x{world_h:.1f})')
    print(f'  doorL={door_l_im.size}, doorR={door_r_im.size}')


if __name__ == '__main__':
    build_great_gatehouse()
