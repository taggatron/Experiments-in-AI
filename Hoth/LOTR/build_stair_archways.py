"""Synthesize 2x-supersampled AAA PBR 3D Curved Stone Stairway Archways & Perspective-Matched Oak Double Doors
using TRUE 3D ORTHOGRAPHIC RAY-CASTING (exact analytic depth occlusion — zero soffit bleed, zero 1px seams!)
for all 3 Minas Tirith inner-ring stairways flanked by buildable walls on either side:
  - arch_s12_e  : Level 2 East Stairway   (a = -0.08, bridging w2_ne [-0.79..-0.25] <-> w2_e  [+0.09..+0.42])
  - arch_s12_w  : Level 2 West Stairway   (a =  2.26, bridging w2_s  [ 1.46.. 2.09] <-> w2_sw [ 2.43.. 2.69])
  - arch_s23_sw : Level 3 SW Stairway     (a =  1.76, bridging w3_se [ 0.78.. 1.56] <-> w3_sw [ 1.96.. 2.69])

Outputs:
  - LOTR/game/mt_archways.webp  (atlas containing each archway bridge + pixel-matched Left & Right oak doors)
  - LOTR/game/mt_arch_meta.js   (exact world offsets, atlas rects, hinge points & clip polygons)
  - LOTR/art-raw/qc_stair_archways.jpg (true painter-ordered live composite QC showing open & gated!)
"""
import json
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import build_minas_tirith_art as city

ROOT = Path(__file__).resolve().parent
GAME_DIR = ROOT / 'game'
RAW_DIR = ROOT / 'art-raw'
city.RAW_DIR = RAW_DIR

SC = city.SC
RY = city.RY
OX, OY = city.OX, city.OY
SUN_DIR = city.SUN_DIR

ARCH_SPECS = [
    {
        'id': 'arch_s12_e', 'stairId': 's12_e', 'lvl': 2, 'wallIdx': 1,
        'leftWall': 'w2_ne', 'rightWall': 'w2_e',
        'rIn': 522.0, 'rOut': 562.0, 'a0': -0.264, 'a1': 0.104,
        'aCenter': -0.08, 'archHalfA': 0.116,
        'eBot': 46.0, 'eDeck': city.E_L2, 'eTop': city.E_L2_WALL,
        'eGateBot': city.E_L2 - 18.0, 'eSpring': city.E_L2 + 24.0, 'eCrown': city.E_L2_WALL - 13.0,
        'rDoorFrac': -0.16,  # flush inside the visible West Gatehouse Portal Surround (r = 515.6) so BOTH oak doors show crisply!
        'westPortal': True,
        'label': 'Level 2 East Stairway Archway',
    },
    {
        'id': 'arch_s12_w', 'stairId': 's12_w', 'lvl': 2, 'wallIdx': 1,
        'leftWall': 'w2_s', 'rightWall': 'w2_sw',
        'rIn': 522.0, 'rOut': 562.0, 'a0': 2.078, 'a1': 2.446,
        'aCenter': 2.26, 'archHalfA': 0.106,
        'eBot': 46.0, 'eDeck': city.E_L2, 'eTop': city.E_L2_WALL,
        'eGateBot': city.E_L1, 'eSpring': city.E_L2 + 12.0, 'eCrown': city.E_L2_WALL - 17.0,
        'rDoorFrac': 0.54,
        'label': 'Level 2 West Stairway Archway',
    },
    {
        'id': 'arch_s23_sw', 'stairId': 's23_sw', 'lvl': 3, 'wallIdx': 2,
        'leftWall': 'w3_se', 'rightWall': 'w3_sw',
        'rIn': 340.0, 'rOut': 376.0, 'a0': 1.548, 'a1': 1.976,
        'aCenter': 1.76, 'archHalfA': 0.134,
        'eBot': 126.0, 'eDeck': city.E_L3, 'eTop': city.E_L3_WALL,
        'eGateBot': city.E_L2 - 4.0, 'eSpring': city.E_L3 + 12.0, 'eCrown': city.E_L3_WALL - 17.0,
        'rDoorFrac': 0.54,
        'label': 'Level 3 Citadel Stairway Archway',
    },
]


def arch_ceiling_scalar(a, sp):
    """Clamped Gothic pointed/parabolic stone arch ceiling elevation for scalar angle a."""
    da = abs(city.ang_diff(a, sp['aCenter']))
    hw = sp['archHalfA']
    if da >= hw:
        return sp['eSpring']
    u = da / hw
    lift = math.pow(max(0.0, 1.0 - math.pow(u, 1.85)), 0.66)
    return sp['eSpring'] + (sp['eCrown'] - sp['eSpring']) * lift


def arch_ceiling_vec(a, sp):
    """Vectorized Gothic pointed/parabolic arch ceiling height + boolean mask inside opening."""
    da = np.abs(a - sp['aCenter'])
    hw = sp['archHalfA']
    in_arch = da < hw
    u = np.clip(da / hw, 0.0, 1.0)
    lift = np.power(np.maximum(0.0, 1.0 - np.power(u, 1.85)), 0.66)
    z_ceil = sp['eSpring'] + (sp['eCrown'] - sp['eSpring']) * lift
    return z_ceil, in_arch, u, da


def raycast_archway_3d(sp, mat_white, mat_pave, mat_marble):
    """TRUE 3D ORTHOGRAPHIC RAY-CASTING of the curved Gondorian stone archway + perspective-matched
    iron-bound oak double doors!

    Projection:
      sx = x
      sy = y * RY - z   =>   along every pixel ray, x = sx (const) and z(y) = y * RY - sy.
    Since larger y implies BOTH closer to camera in +Y AND higher in +Z, stepping y from y_max -> y_min
    gives 100% mathematically exact 3D depth occlusion (zero soffit bleed, zero clipping, exact door masking)!
    """
    r_in, r_out = sp['rIn'], sp['rOut']
    a0, a1 = sp['a0'], sp['a1']
    a_c, hw = sp['aCenter'], sp['archHalfA']
    e_bot, e_deck, e_top = sp['eBot'], sp['eDeck'], sp['eTop']
    e_spring, e_crown = sp['eSpring'], sp['eCrown']
    e_gate_bot = sp['eGateBot']
    r_door = r_in + (r_out - r_in) * sp['rDoorFrac']

    # Compute tight world bounding box
    pts = []
    for rr in (r_in - 10, r_out + 12):
        for i in range(19):
            aa = a0 + (a1 - a0) * (i / 18.0)
            for ee in (e_bot - 6, e_top + 28):
                pts.append((math.cos(aa) * rr, math.sin(aa) * rr * RY - ee))
    wx0 = math.floor(min(p[0] for p in pts)) - 12
    wy0 = math.floor(min(p[1] for p in pts)) - 14
    wx1 = math.ceil(max(p[0] for p in pts)) + 12
    wy1 = math.ceil(max(p[1] for p in pts)) + 12
    cw_lo = int(math.ceil((wx1 - wx0) * SC))
    ch_lo = int(math.ceil((wy1 - wy0) * SC))
    SS = 2
    sc_hi = SC * SS
    cw_hi, ch_hi = cw_lo * SS, ch_lo * SS
    ox_hi = -wx0 * sc_hi
    oy_hi = -wy0 * sc_hi

    # Screen-space world grids at 2x supersampling
    xs = (np.arange(cw_hi, dtype=np.float32) + 0.5 - ox_hi) / sc_hi
    ys = (np.arange(ch_hi, dtype=np.float32) + 0.5 - oy_hi) / sc_hi
    SX, SY = np.meshgrid(xs, ys)

    # Bounding range of world y spanned by the curved archway
    y_samples = [rr * math.sin(a0 + (a1 - a0) * (i / 16.0)) for rr in (r_in - 6, r_out + 6) for i in range(17)]
    y_min = min(y_samples) - 6.0
    y_max = max(y_samples) + 6.0

    # Analytic 3D solid SDF/occupancy for the curved stone archway (with sculpted archivolt, jamb pilasters & inner curb!)
    # Note: bottom of wall slopes cleanly from e_deck on the inner side (r_in) to e_bot on the outer side (r_out),
    # matching the tier retaining cliff of Minas Tirith!
    def inside_arch_solid(x, y, z):
        r = np.hypot(x, y)
        a = np.arctan2(y, x)
        # Unwrap angle close to a_c
        da_signed = a - a_c
        da_signed = np.where(da_signed > math.pi, da_signed - 2.0 * math.pi, da_signed)
        da_signed = np.where(da_signed < -math.pi, da_signed + 2.0 * math.pi, da_signed)
        a_u = a_c + da_signed
        da = np.abs(da_signed)

        # Base cylindrical shell bounds
        in_a = (a_u >= a0) & (a_u <= a1)

        # Projecting architectural trim reliefs (real 3D stone depth!)
        z_ceil, in_arch_a, u_a, _ = arch_ceiling_vec(a_u, sp)
        dz_arch = z - z_ceil
        # Subtle chiseled stone archivolt voussoir rim (avoids harsh white top-shelf crescent!)
        on_vous = in_arch_a & (dz_arch >= 0.0) & (dz_arch <= 5.6)
        # Central keystone protruding gently
        on_key = in_arch_a & (u_a < 0.14) & (dz_arch >= 0.0) & (dz_arch <= 8.2)
        # Flanking jamb pilasters protruding +1.6 units on either side of opening
        on_jamb = (da >= hw) & (da <= hw + 0.024) & (z <= e_top - 12.0)
        # Cornice lip near top
        on_cornice = (z >= e_top - 2.4) & (z <= e_top)
        protrude = np.where(on_key, 1.4, np.where(on_vous, 0.85, np.where(on_jamb, 1.6, np.where(on_cornice, 1.2, 0.0))))

        # Inner raised marble curb lip along r_in (z in e_top .. e_top + 4.5, r in r_in .. r_in + 5.2)
        in_curb = in_a & (r >= r_in) & (r <= r_in + 5.2) & (z >= e_top) & (z <= e_top + 4.5)

        # Raised twin stone gatehouse buttress piers on top of the arch jambs (classic Minas Tirith arch crown!)
        in_crown_pier = (
            in_a & (da >= hw - 0.006) & (da <= hw + 0.032) &
            (r >= r_in) & (r <= r_in + 10.5) &
            (z >= e_top) & (z <= e_top + 9.5)
        )

        # Main cylindrical wall body (r in [r_in - protrude, r_out + protrude])
        # Bottom elevation: outer half reaches e_bot (grounded on lower terrace); inner terrace side rests on e_deck
        r_frac = np.clip((r - r_in) / max(1.0, r_out - r_in), 0.0, 1.0)
        # Outer facade drops to e_bot; inner wall sits on e_deck (matching build_minas_tirith_art.py!)
        z_bot = np.where(r_frac > 0.35, e_bot, e_deck)
        in_wall = in_a & (r >= r_in - protrude) & (r <= r_out + protrude) & (z >= z_bot) & (z <= e_top)

        # For edge-on arch_s12_e: sculpted Gondorian West Gatehouse Portal Surround projecting slightly toward L2 terrace
        # (r in r_in - 8.5 .. r_in, da <= hw + 0.030) so the carved arch hood & oak double doors read unmistakably!
        if sp.get('westPortal'):
            in_west_portal = (
                (da <= hw + 0.030) &
                (r >= r_in - 8.5) & (r <= r_in + 1.0) &
                (z >= e_deck - 6.0) & (z <= e_top - 4.0)
            )
            in_wall = in_wall | in_west_portal

        # Carve out the Gothic archway tunnel! (remove ALL stone inside |a - a_c| < hw and z < z_ceil)
        in_tunnel = in_arch_a & (z < z_ceil)
        in_wall = in_wall & (~in_tunnel)

        return in_wall | in_curb | in_crown_pier

    # Step 1: Ray-march front-to-back along each pixel ray (coarse 1.25-unit steps + 5-step binary refinement!)
    # Total y span per archway is ~160..240 world units => ~160 steps, super fast in vectorized NumPy!
    dy_step = 1.25
    n_steps = int(math.ceil((y_max - y_min) / dy_step)) + 2
    hit_mask = np.zeros((ch_hi, cw_hi), dtype=bool)
    hit_y = np.full((ch_hi, cw_hi), -1e9, dtype=np.float32)

    # Pre-filter active pixels whose ray can possibly intersect the bounding cylinder + z range
    # Ray intersects z in [e_bot - 2, e_top + 12] when y in [(SY + e_bot - 2)/RY, (SY + e_top + 12)/RY]
    y_ray_lo = np.maximum(y_min, (SY + e_bot - 2.0) / RY)
    y_ray_hi = np.minimum(y_max, (SY + e_top + 12.0) / RY)
    active = y_ray_hi >= y_ray_lo

    # March front-to-back (from y_max down to y_min)
    for k in range(n_steps):
        yk = np.float32(y_max - k * dy_step)
        cand = active & (~hit_mask) & (yk <= y_ray_hi + dy_step) & (yk >= y_ray_lo - dy_step)
        if not np.any(cand):
            continue
        xc = SX[cand]
        zc = yk * RY - SY[cand]
        yc = np.full_like(xc, yk)
        ins = inside_arch_solid(xc, yc, zc)
        if np.any(ins):
            cy_i, cx_i = np.where(cand)
            hy_i, hx_i = cy_i[ins], cx_i[ins]
            hit_mask[hy_i, hx_i] = True
            hit_y[hy_i, hx_i] = yk

    # Binary search refinement (6 iterations => sub-0.02 world-unit surface precision!)
    hy_idx, hx_idx = np.where(hit_mask)
    if len(hy_idx):
        hx_w = SX[hy_idx, hx_idx]
        hsy = SY[hy_idx, hx_idx]
        y_hi = hit_y[hy_idx, hx_idx] + dy_step  # strictly outside (front)
        y_lo = hit_y[hy_idx, hx_idx]            # strictly inside
        for _ in range(6):
            ym = 0.5 * (y_hi + y_lo)
            zm = ym * RY - hsy
            ins = inside_arch_solid(hx_w, ym, zm)
            y_lo = np.where(ins, ym, y_lo)
            y_hi = np.where(ins, y_hi, ym)
        hit_y[hy_idx, hx_idx] = y_lo

    # Step 2: Compute exact 3D geometric surface normals & PBR material shading at every hit point!
    arr = np.zeros((ch_hi, cw_hi, 4), dtype=np.float32)
    if len(hy_idx):
        px = SX[hy_idx, hx_idx]
        py = hit_y[hy_idx, hx_idx]
        pz = py * RY - SY[hy_idx, hx_idx]
        pr = np.hypot(px, py)
        pa = np.arctan2(py, px)
        da_s = pa - a_c
        da_s = np.where(da_s > math.pi, da_s - 2.0 * math.pi, da_s)
        da_s = np.where(da_s < -math.pi, da_s + 2.0 * math.pi, da_s)
        pa_u = a_c + da_s
        da = np.abs(da_s)
        ca = np.cos(pa_u)
        sa = np.sin(pa_u)
        z_ceil, in_arch_a, u_a, _ = arch_ceiling_vec(pa_u, sp)

        # Estimate exact local 3D surface normal via 6-point central finite difference of solid occupancy
        eps = 0.65
        gx = inside_arch_solid(px - eps, py, pz).astype(np.float32) - inside_arch_solid(px + eps, py, pz).astype(np.float32)
        gy = inside_arch_solid(px, py - eps, pz).astype(np.float32) - inside_arch_solid(px, py + eps, pz).astype(np.float32)
        gz = inside_arch_solid(px, py, pz - eps).astype(np.float32) - inside_arch_solid(px, py, pz + eps).astype(np.float32)
        # Fallback analytical normal where finite diff is flat
        gn = np.sqrt(gx * gx + gy * gy + gz * gz)
        nx0 = np.where(gn > 0.1, gx / np.maximum(gn, 1e-4), ca)
        ny0 = np.where(gn > 0.1, gy / np.maximum(gn, 1e-4), sa)
        nz0 = np.where(gn > 0.1, gz / np.maximum(gn, 1e-4), 0.1)

        # Classify architectural zones for true Minas Tirith PBR materials & detailing!
        is_top_walk = (nz0 > 0.65) & (pz >= e_top - 0.9) & (pz <= e_top + 0.9)
        is_curb_or_pier = (pz > e_top + 0.6)
        is_soffit = (nz0 < -0.25) & in_arch_a & (np.abs(pz - z_ceil) < 4.5)
        is_jamb_reveal = (~is_top_walk) & (~is_curb_or_pier) & (~is_soffit) & (np.abs(da - hw) < 0.015) & (pr > r_in + 1.5) & (pr < r_out - 1.5) & (pz < e_spring + 4.0)
        is_outer_face = (~is_top_walk) & (~is_curb_or_pier) & (~is_soffit) & (~is_jamb_reveal) & (pr >= 0.5 * (r_in + r_out))

        # Sample white ashlar stone everywhere as base, plus flagstone walkway & marble curb!
        arc_u = pa_u * pr
        u_wall = np.where(is_jamb_reveal, (pr - r_in) * 4.5, arc_u * 4.2)
        v_wall = (e_top - pz) * 5.0
        alb_w, tnx_w, tny_w, tao_w = mat_white.sample(u_wall, v_wall)
        alb_p, tnx_p, tny_p, tao_p = mat_pave.sample(px * 4.4, py * 4.4)
        alb_m, tnx_m, tny_m, tao_m = mat_marble.sample(px * 4.0, py * 4.0)

        alb = np.where(is_top_walk[:, None], alb_p, np.where(is_curb_or_pier[:, None], alb_m, alb_w))
        tnx = np.where(is_top_walk, tnx_p, np.where(is_curb_or_pier, tnx_m, tnx_w))
        tny = np.where(is_top_walk, tny_p, np.where(is_curb_or_pier, tny_m, tny_w))
        ao = np.where(is_top_walk, tao_p * 1.02, np.where(is_curb_or_pier, tao_m * 1.05, tao_w))
        sh = np.ones_like(pz)

        # Tangent frame normal bump
        tx = -sa
        ty = ca
        nx = np.where(is_top_walk, nx0 + tnx * 0.45, nx0 + tnx * tx * 0.65)
        ny = np.where(is_top_walk, ny0 + tny * 0.45, ny0 + tnx * ty * 0.65)
        nz = np.where(is_top_walk, nz0, nz0 - tny * 0.55)

        # 1. Arched machicolation gallery on outer curved facade (top 14 world units!)
        z_from_top = e_top - pz
        in_mach = is_outer_face & (z_from_top >= 2.2) & (z_from_top <= 13.8)
        if np.any(in_mach):
            bay_w = 11.6
            bay_ph = np.mod(arc_u / bay_w, 1.0)
            v_loc = (z_from_top - 2.2) / 11.6
            ax_a = (bay_ph - 0.5) / 0.33
            ay_a = np.maximum(0.0, (0.44 - v_loc) / 0.44)
            ar = np.hypot(ax_a, ay_a)
            in_a = in_mach & (ar < 0.94) & (v_loc < 0.90)
            sh = np.where(in_a, sh * 0.22, sh)
            ao = np.where(in_a, ao * 0.45, ao)
            sh = np.where(is_outer_face, sh * (1.0 - 0.40 * np.exp(-((z_from_top - 2.0) / 1.4) ** 2)), sh)

        # 2. Carved radiating marble voussoir blocks & central keystone along the Gothic arch ring!
        dz_arch = pz - z_ceil
        on_vous = (~is_top_walk) & (~is_soffit) & (~is_jamb_reveal) & in_arch_a & (dz_arch >= 0.0) & (dz_arch <= 5.8)
        on_bevel = (~is_top_walk) & (~is_soffit) & (~is_jamb_reveal) & in_arch_a & (dz_arch >= 4.4) & (dz_arch <= 7.0)
        vous_joint = np.mod(u_a * 9.0, 1.0)
        v_seam = city.smoothstep(0.0, 0.08, vous_joint) * city.smoothstep(0.0, 0.08, 1.0 - vous_joint)
        alb = np.where(on_vous[:, None], alb * (1.07 + 0.05 * v_seam)[:, None], alb)
        sh = np.where(on_bevel, sh * 0.72, sh)
        ao = np.where(on_vous, ao * (0.86 + 0.14 * v_seam), ao)
        on_key = (~is_top_walk) & (~is_soffit) & in_arch_a & (u_a < 0.14) & (dz_arch >= 0.0) & (dz_arch <= 8.4)
        alb = np.where(on_key[:, None], alb * 1.08, alb)

        # 3. Recessed barrel-vault ceiling soffit & transverse Gothic vault ribs!
        rib_ph = np.mod(u_a * 6.0, 1.0)
        on_rib = is_soffit & ((rib_ph < 0.18) | (rib_ph > 0.82))
        sh = np.where(is_soffit, np.where(on_rib, 0.22, 0.34), sh)
        ao = np.where(is_soffit, 0.52, ao)
        # Inner stone jamb reveals recessed shadow
        sh = np.where(is_jamb_reveal, sh * 0.48, sh)
        ao = np.where(is_jamb_reveal, ao * 0.68, ao)

        # 4. Crisp jamb pilaster shadow & string-course belt molding on solid flanking piers
        on_jamb = (~is_top_walk) & (~is_curb_or_pier) & (~is_soffit) & (~is_jamb_reveal) & (da >= hw) & (da <= hw + 0.024)
        alb = np.where(on_jamb[:, None], alb * 1.05, alb)
        j_edge = on_jamb & (np.abs(da - (hw + 0.024)) < 0.004)
        sh = np.where(j_edge, sh * 0.72, sh)

        on_pier_body = (~is_top_walk) & (~is_curb_or_pier) & (~is_soffit) & (~is_jamb_reveal) & (~in_arch_a)
        d_belt = pz - e_spring
        sh = np.where(on_pier_body, sh * (1.0 - 0.38 * np.exp(-((d_belt + 1.8) / 1.8) ** 2)), sh)
        # Subtle mossy patina near lower foot of outer piers
        vf = np.clip((e_top - pz) / max(12.0, e_top - e_bot), 0.0, 1.0)
        grime = np.where(is_outer_face & (~in_arch_a), city.smoothstep(0.78, 1.0, vf) * 0.32, 0.0)
        alb = alb * (1.0 - grime[:, None]) + np.array([64.0, 68.0, 56.0], dtype=np.float32) * grime[:, None]

        # 5. Subtle contact AO where inner curb meets flagstone walkway
        curb_ao = is_top_walk & (pr < r_in + 8.5)
        sh = np.where(curb_ao, sh * 0.84, sh)

        col = city.shade_pbr(alb, nx, ny, nz, ao=ao, shadow=sh,
                             spec_str=mat_white.spec, shininess=mat_white.shininess, is_dark=False)
        arr[hy_idx, hx_idx, :3] = np.clip(col, 0, 255)
        arr[hy_idx, hx_idx, 3] = 255.0

    # Step 3: Add forged black-iron raised portcullis teeth peeking down just inside the arch crown!
    # Rendered strictly where NOT occluded by the archway's own 3D stone depth buffer!
    r_port = (r_in - 5.5) if sp.get('westPortal') else (r_in + (r_out - r_in) * 0.72)
    z_rail = e_crown - 7.5
    port_im = Image.new('RGBA', (cw_hi, ch_hi), (0, 0, 0, 0))
    dr_p = ImageDraw.Draw(port_im)
    pts_rail = []
    for k_i in range(9):
        af = a_c - hw * 0.74 + (2.0 * hw * 0.74) * (k_i / 8.0)
        za = arch_ceiling_scalar(af, sp)
        if za > z_rail + 1.0:
            p_top = city.lp(r_port, af, za - 0.5, ox_hi, oy_hi, sc_hi)
            p_tip = city.lp(r_port, af, z_rail - 3.6, ox_hi, oy_hi, sc_hi)
            dr_p.line([p_top, p_tip], fill=(28, 32, 38, 240), width=max(1, int(round(1.4 * sc_hi))))
            dr_p.line([(p_top[0] + 0.6 * sc_hi, p_top[1]), (p_tip[0] + 0.6 * sc_hi, p_tip[1])],
                      fill=(92, 98, 108, 175), width=max(1, int(round(0.6 * sc_hi))))
            pts_rail.append(city.lp(r_port, af, z_rail, ox_hi, oy_hi, sc_hi))
    if len(pts_rail) >= 2:
        dr_p.line(pts_rail, fill=(24, 28, 34, 245), width=max(2, int(round(1.8 * sc_hi))))
    p_arr = np.asarray(port_im, dtype=np.float32)
    # Depth-test portcullis pixels against archway stone depth buffer!
    py_port = np.sqrt(np.maximum(0.0, r_port * r_port - SX * SX)) * (1.0 if math.sin(a_c) >= 0 else -1.0)
    # For arch_s12_e (straddles sin=0), compute exact y on cylinder near a_c:
    if sp['id'] == 'arch_s12_e':
        # Approximate y from SY + z_rail
        py_port = (SY + z_rail) / RY
    vis_port = (p_arr[:, :, 3] > 5) & ((~hit_mask) | (py_port > hit_y - 0.8))
    if np.any(vis_port):
        pa_m = p_arr[vis_port, 3:4] / 255.0
        dst = arr[vis_port]
        ad = dst[:, 3:4] / 255.0
        oa = pa_m + ad * (1.0 - pa_m)
        arr[vis_port, :3] = (p_arr[vis_port, :3] * pa_m + dst[:, :3] * ad * (1.0 - pa_m)) / np.maximum(oa, 1e-5)
        arr[vis_port, 3:4] = oa * 255.0

    # Step 4: Add EXACT continuous Minas Tirith fine scalloped crenellations along outer rim (matching mt_walls.png 1:1!)
    if math.sin(a_c) >= 0.0:
        city.render_crenellated_parapet_arc(
            arr, r_out - 0.5, a0, a1, e_top, mat_white, mat_marble, is_black=False,
            ox=ox_hi, oy=oy_hi, sc=sc_hi, back_side=False, skip_angles=(),
            par_thick=6.8, sill_h=5.2, merlon_h=6.2, merlon_arc_w=9.0, crenel_arc_w=2.6,
            cast_walkway_shadow=True
        )
    else:
        # arch_s12_e straddles sin(a)=0: north portion [a0..0] uses back_side=True drawn BEHIND top walkway,
        # while south portion [0..a1] uses back_side=False in front!
        # Render back_side merlons onto separate layer and composite strictly UNDER existing solid pixels (or above walkway crest)!
        back_m = np.zeros_like(arr)
        city.render_crenellated_parapet_arc(
            back_m, r_out - 0.5, a0, min(0.0, a1), e_top, mat_white, mat_marble, is_black=False,
            ox=ox_hi, oy=oy_hi, sc=sc_hi, back_side=True, skip_angles=(),
            par_thick=6.6, sill_h=5.0, merlon_h=6.0, merlon_arc_w=9.0, crenel_arc_w=2.6,
            cast_walkway_shadow=False
        )
        # Composite back merlons BEHIND arr (destination-over!) so walkway & inner face cleanly stay in front!
        am = back_m[:, :, 3:4] / 255.0
        ad = arr[:, :, 3:4] / 255.0
        oa = ad + am * (1.0 - ad)
        arr[:, :, :3] = (arr[:, :, :3] * ad + back_m[:, :, :3] * am * (1.0 - ad)) / np.maximum(oa, 1e-5)
        arr[:, :, 3:4] = oa * 255.0
        # And front-side merlons for a > 0.0 (joining cleanly into w2_e!)
        if a1 > 0.0:
            city.render_crenellated_parapet_arc(
                arr, r_out - 0.5, 0.0, a1, e_top, mat_white, mat_marble, is_black=False,
                ox=ox_hi, oy=oy_hi, sc=sc_hi, back_side=False, skip_angles=(),
                par_thick=6.8, sill_h=5.2, merlon_h=6.2, merlon_arc_w=9.0, crenel_arc_w=2.6,
                cast_walkway_shadow=True
            )

    # Step 5: Subtle Gondorian blue-and-silver arched gatehouse pennants flanking the arch crown!
    # Adds instant medieval landmark readability on ALL 3 archways (especially edge-on arch_s12_e!)
    ban_im = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    dr_b = ImageDraw.Draw(ban_im)
    r_ban = (r_in - 9.0) if sp.get('westPortal') else (r_out + 2.5)
    for b_side in (-1.0, 1.0):
        ba = a_c + b_side * (hw + 0.016)
        p_top = city.lp(r_ban, ba, e_top - 4.0, ox_hi, oy_hi, sc_hi)
        p_bot = city.lp(r_ban, ba, e_top - 22.0, ox_hi, oy_hi, sc_hi)
        bw = 3.2 * sc_hi
        # Dark wrought-iron banner rod
        dr_b.line([(p_top[0] - bw * 1.15, p_top[1]), (p_top[0] + bw * 1.15, p_top[1])],
                  fill=(42, 46, 54, 240), width=max(1, int(round(1.3 * sc_hi))))
        # Pennant cloth (deep Gondor midnight-navy with crisp silver-white vertical border & swallowtail!)
        poly_b = [
            (p_top[0] - bw, p_top[1] + 0.5 * sc_hi),
            (p_top[0] + bw, p_top[1] + 0.5 * sc_hi),
            (p_bot[0] + bw, p_bot[1]),
            (p_bot[0], p_bot[1] - 3.0 * sc_hi),
            (p_bot[0] - bw, p_bot[1]),
        ]
        dr_b.polygon(poly_b, fill=(28, 56, 102, 238), outline=(196, 206, 220, 225))
        # Tiny silver White-Tree emblem center dot + branches
        mx, my = 0.5 * (p_top[0] + p_bot[0]), 0.48 * p_top[1] + 0.52 * p_bot[1]
        dr_b.line([(mx, my - 2.8 * sc_hi), (mx, my + 2.6 * sc_hi)], fill=(235, 240, 248, 225), width=max(1, int(round(0.9 * sc_hi))))
        dr_b.ellipse([mx - 1.8 * sc_hi, my - 3.6 * sc_hi, mx + 1.8 * sc_hi, my - 0.6 * sc_hi], fill=(232, 238, 246, 215))
    arr = np.asarray(ban_im, dtype=np.float32)

    # Step 6: TRUE 3D RAY-INTERSECTED PERSPECTIVE-EXACT OAK DOUBLE DOORS (Left & Right leaves)!
    # Intersect every pixel ray directly with cylinder r = r_door AND test against hit_y so doors NEVER bleed over stone!
    def render_door_3d(is_right):
        d_arr = np.zeros((ch_hi, cw_hi, 4), dtype=np.float32)
        sa0 = a_c if is_right else (a_c - hw)
        sa1 = (a_c + hw) if is_right else a_c
        # Solve x^2 + y^2 = r_door^2 => y = +/- sqrt(r_door^2 - SX^2)
        rad2 = r_door * r_door - SX * SX
        valid_x = rad2 >= 0.0
        y_abs = np.sqrt(np.maximum(0.0, rad2))

        # Test both +y and -y branches of the cylinder (arch_s12_e crosses y=0!)
        # Sort front-to-back: +y first (closer to camera), then -y!
        best_y = np.full((ch_hi, cw_hi), -1e9, dtype=np.float32)
        best_ok = np.zeros((ch_hi, cw_hi), dtype=bool)
        for sgn in (1.0, -1.0):
            yc = sgn * y_abs
            zc = yc * RY - SY
            ac = np.arctan2(yc, SX)
            da_s = ac - a_c
            da_s = np.where(da_s > math.pi, da_s - 2.0 * math.pi, da_s)
            da_s = np.where(da_s < -math.pi, da_s + 2.0 * math.pi, da_s)
            ac_u = a_c + da_s
            z_ceil, _, _, _ = arch_ceiling_vec(ac_u, sp)
            ok = (
                valid_x & (ac_u >= sa0 - 0.002) & (ac_u <= sa1 + 0.002) &
                (zc >= e_gate_bot) & (zc <= z_ceil + 1.5)
            )
            # Only update if strictly closer than any earlier hit AND NOT occluded by archway stone in front!
            closer = ok & (yc > best_y) & ((~hit_mask) | (yc >= hit_y - 1.0))
            best_y = np.where(closer, yc, best_y)
            best_ok = best_ok | closer

        dy_i, dx_i = np.where(best_ok)
        if not len(dy_i):
            return d_arr
        px = SX[dy_i, dx_i]
        py = best_y[dy_i, dx_i]
        pz = py * RY - SY[dy_i, dx_i]
        pa = np.arctan2(py, px)
        da_s = pa - a_c
        da_s = np.where(da_s > math.pi, da_s - 2.0 * math.pi, da_s)
        da_s = np.where(da_s < -math.pi, da_s + 2.0 * math.pi, da_s)
        pa_u = a_c + da_s
        z_ceil, _, _, _ = arch_ceiling_vec(pa_u, sp)

        u_d = np.clip((pa_u - sa0) / max(1e-5, sa1 - sa0), 0.0, 1.0)
        v_d = np.clip((pz - e_gate_bot) / max(1.0, e_crown - e_gate_bot), 0.0, 1.0)

        # Heavy weathered dark Gondorian oak vertical planks with deep seams & timber grain
        plank = np.mod(u_d * 5.0, 1.0)
        p_seam = city.smoothstep(0.0, 0.09, plank) * city.smoothstep(0.0, 0.09, 1.0 - plank)
        grain = 0.88 + 0.12 * np.sin(u_d * 95.0 + np.sin(v_d * 18.0) * 1.4)
        wood = np.stack([
            (104.0 + 22.0 * p_seam) * grain,
            (74.0 + 16.0 * p_seam) * grain,
            (48.0 + 11.0 * p_seam) * grain,
        ], axis=-1)

        # 4 heavy forged black-iron horizontal hinge straps + perimeter frame & steel stud rivets!
        on_strap = np.zeros_like(v_d, dtype=bool)
        for sv in (0.12, 0.36, 0.60, 0.82):
            on_strap |= (np.abs(v_d - sv) < 0.042)
        on_edge = (u_d < 0.085) | (u_d > 0.915) | (v_d < 0.045) | ((z_ceil - pz) < 3.0)
        is_iron = on_strap | on_edge

        iron_col = np.array([48.0, 52.0, 62.0], dtype=np.float32)[None, :] * (0.90 + 0.16 * np.sin(u_d * 24.0)[:, None])
        riv_u = np.mod(u_d * 4.5 + 0.25, 1.0) - 0.5
        riv = np.zeros_like(v_d, dtype=bool)
        for sv in (0.12, 0.36, 0.60, 0.82):
            riv |= (np.hypot(riv_u * 2.2, (v_d - sv) * 28.0) < 0.34)
        # Decorative brass ring-handle near center meeting stile
        ring_u = (0.18 if is_right else 0.82)
        on_ring = np.abs(np.hypot((u_d - ring_u) * 6.5, (v_d - 0.48) * 14.0) - 0.42) < 0.14
        col = np.where(is_iron[:, None], iron_col, wood)
        col = np.where(riv[:, None], np.array([164.0, 170.0, 178.0], dtype=np.float32), col)
        col = np.where(on_ring[:, None], np.array([196.0, 168.0, 98.0], dtype=np.float32), col)

        # Sun lighting + deep recessed arch vault shadow under crown
        sgn_n = -1.0 if sp['id'] == 'arch_s12_e' else 1.0
        ndotl = np.maximum(0.32, sgn_n * (np.cos(pa_u) * SUN_DIR[0] + np.sin(pa_u) * SUN_DIR[1]))
        arch_sh = 0.52 + 0.48 * city.smoothstep(0.0, 12.0, z_ceil - pz)
        lit = (0.58 + 0.52 * ndotl) * arch_sh
        d_arr[dy_i, dx_i, :3] = np.clip(col * lit[:, None], 0, 255)
        d_arr[dy_i, dx_i, 3] = 255.0
        return d_arr

    door_l_hi = render_door_3d(is_right=False)
    door_r_hi = render_door_3d(is_right=True)

    # Soft 2x -> 1x LANCZOS downsample for butter-smooth anti-aliased silhouettes!
    arch_im = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA').resize((cw_lo, ch_lo), Image.Resampling.LANCZOS)
    dl_im = Image.fromarray(np.uint8(np.clip(door_l_hi, 0, 255)), 'RGBA').resize((cw_lo, ch_lo), Image.Resampling.LANCZOS)
    dr_im = Image.fromarray(np.uint8(np.clip(door_r_hi, 0, 255)), 'RGBA').resize((cw_lo, ch_lo), Image.Resampling.LANCZOS)

    dl_box = dl_im.getbbox() or (0, 0, 2, 2)
    dr_box = dr_im.getbbox() or (0, 0, 2, 2)
    dl_crop = dl_im.crop(dl_box)
    dr_crop = dr_im.crop(dr_box)

    z_mid = 0.5 * (e_gate_bot + e_spring)
    def to_rel(r_v, a_v, z_v):
        px, py = city.lp(r_v, a_v, z_v, -wx0 * SC, -wy0 * SC, SC)
        return [round(px / cw_lo, 5), round(py / ch_lo, 5)]

    # Exact clamped Gothic arch portal clip polygon (ZERO -999 outliers!)
    arch_poly = []
    for k_i in range(15):
        af = (a_c - hw) + (2.0 * hw) * (k_i / 14.0)
        arch_poly.append(to_rel(r_door, af, arch_ceiling_scalar(af, sp)))
    arch_poly.append(to_rel(r_door, a_c + hw, e_gate_bot))
    arch_poly.append(to_rel(r_door, a_c - hw, e_gate_bot))

    info = {
        'id': sp['id'],
        'stairId': sp['stairId'],
        'lvl': sp['lvl'],
        'wallIdx': sp['wallIdx'],
        'leftWall': sp['leftWall'],
        'rightWall': sp['rightWall'],
        'aCenter': sp['aCenter'],
        'a0': sp['a0'],
        'a1': sp['a1'],
        'rIn': sp['rIn'],
        'rOut': sp['rOut'],
        'eDeck': sp['eDeck'],
        'eTop': sp['eTop'],
        'label': sp['label'],
        'wx': wx0, 'wy': wy0,
        'ww': round(cw_lo / SC, 2), 'wh': round(ch_lo / SC, 2),
        'hingeL': to_rel(r_door, a_c - hw, z_mid),
        'hingeR': to_rel(r_door, a_c + hw, z_mid),
        'doorLBox': [round(dl_box[0] / cw_lo, 5), round(dl_box[1] / ch_lo, 5),
                     round((dl_box[2] - dl_box[0]) / cw_lo, 5), round((dl_box[3] - dl_box[1]) / ch_lo, 5)],
        'doorRBox': [round(dr_box[0] / cw_lo, 5), round(dr_box[1] / ch_lo, 5),
                     round((dr_box[2] - dr_box[0]) / cw_lo, 5), round((dr_box[3] - dr_box[1]) / ch_lo, 5)],
        'archPoly': arch_poly,
    }
    return arch_im, dl_crop, dr_crop, info


def build():
    print('Loading calibrated Minas Tirith PBR materials for 3D Ray-Cast Stairway Archways...')
    mat_white = city.load_pbr_material('ai_tex_white_ashlar.jpg', coursed=True, target_rgb=[216, 211, 200],
                                       normal_strength=2.5, spec=0.09, shininess=16.0, is_dark=False, tame_orange=True)
    mat_pave = city.load_pbr_material('ai_tex_pave_flagstone.jpg', coursed=True, target_rgb=[210, 204, 192],
                                      normal_strength=2.3, spec=0.08, shininess=14.0, is_dark=False, soften_outliers=0.26)
    mat_marble = city.load_pbr_material('ai_tex_carved_marble.jpg', coursed=False, target_rgb=[226, 220, 208],
                                        normal_strength=1.5, spec=0.14, shininess=20.0, is_dark=False)

    pieces = {}
    meta = {}
    for sp in ARCH_SPECS:
        arch_im, dl_im, dr_im, info = raycast_archway_3d(sp, mat_white, mat_pave, mat_marble)
        pieces[sp['id']] = (arch_im, dl_im, dr_im, info)
        print(f"Rendered 3D {sp['id']}: arch={arch_im.size}, doorL={dl_im.size}, doorR={dr_im.size}")

    # Pack cleanly into 3 columns
    pad = 10
    ordered = [pieces[sp['id']] for sp in ARCH_SPECS]
    col_w = [max(a.width, dl.width + dr.width + pad) for a, dl, dr, _ in ordered]
    col_h = [a.height + pad + max(dl.height, dr.height) for a, dl, dr, _ in ordered]
    aw = sum(col_w) + pad * (len(ordered) + 1)
    ah = max(col_h) + pad * 2
    atlas = Image.new('RGBA', (aw, ah), (0, 0, 0, 0))

    cx = pad
    for (a_im, dl_im, dr_im, info), cw in zip(ordered, col_w):
        atlas.alpha_composite(a_im, (cx, pad))
        info['archRect'] = [cx, pad, a_im.width, a_im.height]
        dy = pad + a_im.height + pad
        atlas.alpha_composite(dl_im, (cx, dy))
        info['doorLRect'] = [cx, dy, dl_im.width, dl_im.height]
        rx = cx + dl_im.width + pad
        atlas.alpha_composite(dr_im, (rx, dy))
        info['doorRRect'] = [rx, dy, dr_im.width, dr_im.height]
        meta[info['id']] = info
        cx += cw + pad

    atlas.save(GAME_DIR / 'mt_archways.webp', quality=91, method=5)
    js = '/* Auto-generated by LOTR/build_stair_archways.py — 3D ray-cast curved stair archways & doors */\n'
    js += 'const MT_ARCH_META = ' + json.dumps(meta, separators=(',', ':')) + ';\n'
    (GAME_DIR / 'mt_arch_meta.js').write_text(js, encoding='utf-8')
    print(f'Saved LOTR/game/mt_archways.webp ({aw}x{ah}, {(GAME_DIR / "mt_archways.webp").stat().st_size // 1024} KB) & mt_arch_meta.js')

    # Live composite QC in TRUE back-to-front painter's order (matching game.js exactly!)
    base_im = Image.open(GAME_DIR / 'mt_base.png').convert('RGBA')
    walls_im = Image.open(GAME_DIR / 'mt_walls.png').convert('RGBA')
    wmeta = json.loads((GAME_DIR / 'mt_wall_atlas.js').read_text(encoding='utf-8').split('const MT_WALL_ATLAS = ')[1].split(';\n')[0])

    # Sort all walls + archways by world Y (rMid * sin(aMid)) matching game.js _sortY!
    def wall_item(wid, r_mid, a_mid):
        r = wmeta[wid]
        tile = walls_im.crop((r['sx'], r['sy'], r['sx'] + r['sw'], r['sy'] + r['sh']))
        return (r_mid * math.sin(a_mid) * RY, 'wall', wid, tile, int(round(OX + r['wx'] * SC)), int(round(OY + r['wy'] * SC)))

    items = [
        wall_item('w2_ne', 542, -0.52),
        wall_item('w2_e',  542,  0.255),
        wall_item('w2_s',  542,  1.775),
        wall_item('w2_sw', 542,  2.56),
        wall_item('w3_se', 358,  1.17),
        wall_item('w3_sw', 358,  2.325),
    ]
    for sp in ARCH_SPECS:
        a_im, dl_im, dr_im, info = pieces[sp['id']]
        r_mid = 0.5 * (sp['rIn'] + sp['rOut'])
        sy_w = r_mid * math.sin(sp['aCenter']) * RY
        items.append((sy_w, 'arch', sp['id'], (a_im, dl_im, dr_im, info),
                      int(round(OX + info['wx'] * SC)), int(round(OY + info['wy'] * SC))))
    items.sort(key=lambda it: it[0])

    comp_open = base_im.copy()
    comp_gated = base_im.copy()
    for _, kind, obj_id, payload, px, py in items:
        if kind == 'wall':
            comp_open.alpha_composite(payload, (px, py))
            comp_gated.alpha_composite(payload, (px, py))
        else:
            a_im, dl_im, dr_im, info = payload
            comp_open.alpha_composite(a_im, (px, py))
            # Gated: doors rendered directly inside archway opening (already 3D-occluded against stone!)
            dlb, drb = info['doorLBox'], info['doorRBox']
            comp_gated.alpha_composite(a_im, (px, py))
            comp_gated.alpha_composite(dl_im, (px + int(round(dlb[0] * a_im.width)), py + int(round(dlb[1] * a_im.height))))
            comp_gated.alpha_composite(dr_im, (px + int(round(drb[0] * a_im.width)), py + int(round(drb[1] * a_im.height))))

    qc = Image.new('RGB', (3 * 360, 2 * 320), (24, 28, 32))
    for col_i, sp in enumerate(ARCH_SPECS):
        cx_p, cy_p = city.lp(0.5 * (sp['rIn'] + sp['rOut']), sp['aCenter'], 0.5 * (sp['eDeck'] + sp['eTop']))
        box = (int(cx_p - 180), int(cy_p - 160), int(cx_p + 180), int(cy_p + 160))
        qc.paste(comp_open.crop(box).convert('RGB'), (col_i * 360, 0))
        qc.paste(comp_gated.crop(box).convert('RGB'), (col_i * 360, 320))
    qc.save(RAW_DIR / 'qc_stair_archways.jpg', quality=93)
    print('Saved LOTR/art-raw/qc_stair_archways.jpg')


if __name__ == '__main__':
    build()
