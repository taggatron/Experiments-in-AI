"""Render 2x-supersampled 3D PBR ROUND Gondor Watchtower sprites matching Minas Tirith's white ashlar walls
and cylindrical bastion drums pixel-for-pixel:

Outputs in LOTR/game/:
  - 2.png             (Standalone round Gondor Watchtower with battered plinth & arched oak doorway — city/plains & HUD)
  - wt_wall_white.png (Wall-integrated round Gondor Watchtower fused concentrically onto a circular bastion drum!)
  - wt_wall_black.png (Matches Level 1 outer white stone walls cleanly!)
  - gate_bastion.png  (Clean grounded circular bastion drum without floating mid-wall shadow)
"""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import build_minas_tirith_art as city

ROOT = Path(__file__).resolve().parent
GAME_DIR = ROOT / 'game'
RAW_DIR = ROOT / 'art-raw'
city.RAW_DIR = RAW_DIR

RY = city.RY  # 0.66 isometric vertical foreshortening matching Minas Tirith walls & bastion drums!


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0 + 1e-6), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def make_slate_shingles(side=256):
    """Procedural weathered dark Gondor blue-slate roof shingle albedo + normal map."""
    yy, xx = np.mgrid[0:side, 0:side].astype(np.float32)
    rows = 16.0
    cols = 14.0
    rf = yy / (side / rows)
    ri = np.floor(rf)
    rv = rf - ri
    cf = (xx / (side / cols)) + (ri % 2) * 0.5
    ci = np.floor(cf)
    cv = cf - ci
    rng = np.random.default_rng(701)
    tile_var = rng.uniform(-12.0, 12.0, (int(rows) + 2, int(cols) + 2)).astype(np.float32)
    tv = tile_var[ri.astype(np.int32) % int(rows), ci.astype(np.int32) % int(cols)]

    # Base slate blue-grey with subtle lap shadow at bottom of each course and side gaps
    base_r = 56.0 + tv * 0.85
    base_g = 68.0 + tv * 0.90
    base_b = 84.0 + tv * 1.05
    lap_sh = 1.0 - 0.36 * np.exp(-((rv - 0.94) / 0.08) ** 2)
    side_sh = 1.0 - 0.24 * (np.exp(-((cv) / 0.06) ** 2) + np.exp(-((1.0 - cv) / 0.06) ** 2))
    # Subtle chipped pale highlight along lower edge of each shingle
    edge_hi = 1.0 + 0.14 * np.exp(-((rv - 0.84) / 0.06) ** 2)
    k = lap_sh * side_sh * edge_hi
    alb = np.stack([base_r * k, base_g * k, base_b * k], axis=-1)
    # Tangent normal
    tnx = (np.exp(-((cv) / 0.07) ** 2) - np.exp(-((1.0 - cv) / 0.07) ** 2)) * 0.35
    tny = -np.exp(-((rv - 0.92) / 0.09) ** 2) * 0.55 + 0.12
    return np.clip(alb, 0, 255).astype(np.float32), tnx.astype(np.float32), tny.astype(np.float32)


def sample_tile_bilin(arr_t, u, v):
    th, tw = arr_t.shape[:2]
    uf = np.mod(u, tw)
    vf = np.mod(v, th)
    u0 = np.floor(uf).astype(np.int32)
    v0 = np.floor(vf).astype(np.int32)
    u1 = (u0 + 1) % tw
    v1 = (v0 + 1) % th
    fu = uf - u0
    fv = vf - v0
    if arr_t.ndim == 3:
        fu = fu[:, None]
        fv = fv[:, None]
    return ((arr_t[v0, u0] * (1.0 - fu) + arr_t[v0, u1] * fu) * (1.0 - fv) +
            (arr_t[v1, u0] * (1.0 - fu) + arr_t[v1, u1] * fu) * fv)


def render_cylinder(arr, cx, y_top, y_bot, rx_top, rx_bot, mat, sc,
                    tex_u_scale=4.55, tex_v_scale=5.20,
                    machicolation_h=0.0, mach_count=14,
                    belt_vs=(), slit_specs=(),
                    grime_str=0.35, top_shadow_h=0.0,
                    door_spec=None, cap_mat=None, draw_top_cap=False,
                    draw_swivel=False, is_dark=False):
    """Render a 2x-supersampled 3D PBR stone cylinder with optional batter, machicolations,
    belt moldings, splayed Gothic arrow slits, oak doorway, and carved flagstone cap."""
    ch, cw = arr.shape[:2]
    ry_top = rx_top * RY
    ry_bot = rx_bot * RY
    h_world = max(8.0, (y_bot - y_top) / sc)

    bm_im = Image.new('L', (cw, ch), 0)
    bd = ImageDraw.Draw(bm_im)
    bd.polygon([
        (cx - rx_top, y_top), (cx + rx_top, y_top),
        (cx + rx_bot, y_bot), (cx - rx_bot, y_bot),
    ], fill=255)
    bd.ellipse((cx - rx_bot, y_bot - ry_bot, cx + rx_bot, y_bot + ry_bot), fill=255)
    bm_im = bm_im.filter(ImageFilter.GaussianBlur(radius=0.5))
    bm = np.asarray(bm_im, dtype=np.float32) / 255.0
    ys, xs = np.where(bm > 0.01)

    if len(ys):
        vf_est = np.clip((ys - y_top) / max(1.0, y_bot - y_top), 0.0, 1.0)
        rx_loc = rx_top + (rx_bot - rx_top) * smoothstep(0.55, 1.0, vf_est)
        ry_loc = rx_loc * RY
        nx_c = np.clip((xs - cx) / np.maximum(1.0, rx_loc), -1.0, 1.0)
        ang = np.arcsin(nx_c)  # -pi/2 (west) .. 0 (south/front) .. +pi/2 (east)
        cos_a = np.cos(ang)
        y_top_col = y_top + cos_a * ry_top
        y_bot_col = y_bot + cos_a * ry_bot
        valid = ys >= (y_top_col - 1.5)
        ys, xs, nx_c, ang, cos_a = ys[valid], xs[valid], nx_c[valid], ang[valid], cos_a[valid]
        y_top_col, y_bot_col = y_top_col[valid], y_bot_col[valid]
        vf = np.clip((ys - y_top_col) / np.maximum(1.0, y_bot_col - y_top_col), 0.0, 1.0)

        r_avg_w = 0.5 * (rx_top + rx_bot) / sc
        u_world = (ang + 1.6) * r_avg_w
        alb, tnx, tny, tao = mat.sample(u_world * tex_u_scale, vf * h_world * tex_v_scale)
        nx_w = nx_c + tnx * cos_a
        ny_w = cos_a - tnx * nx_c
        nz_w = -tny
        ao = tao.copy()
        sh = np.ones_like(vf)

        # Optional overhang shadow directly below an upper cornice/parapet
        if top_shadow_h > 0:
            sv_h = top_shadow_h / h_world
            sh *= 1.0 - 0.50 * np.exp(-((vf - sv_h * 0.30) / max(0.01, sv_h * 0.72)) ** 2)

        # Optional sculpted 3D arched machicolation corbel ring around top of cylinder
        if machicolation_h > 0:
            m_bot = min(0.32, machicolation_h / h_world)
            c_ph = np.mod((ang + math.pi * 0.5) / math.pi * (mach_count * 0.5), 1.0)
            in_cb = (vf >= m_bot * 0.16) & (vf <= m_bot * 1.0)
            vl_b = (vf - m_bot * 0.16) / max(1e-4, m_bot * 0.84)
            a_db = np.hypot((c_ph - 0.5) / 0.34, np.maximum(0.0, (0.44 - vl_b) / 0.44))
            in_ba = in_cb & (a_db < 0.94) & (vl_b < 0.90)
            sh *= np.where(in_ba, 0.16 + 0.24 * smoothstep(0.55, 0.86, c_ph), 1.0)
            ao *= np.where(in_ba, 0.42, 1.0)
            nz_w += np.exp(-((vf - m_bot * 0.06) / max(0.005, m_bot * 0.08)) ** 2) * 0.72
            sh *= 1.0 - 0.48 * np.exp(-((vf - m_bot * 1.12) / max(0.010, m_bot * 0.22)) ** 2)

        # Profiled stone string-course belt moldings
        for bmv, bwv in belt_vs:
            nz_w += np.exp(-((vf - bmv) / (bwv * 0.38)) ** 2) * 0.75
            sh *= 1.0 - 0.56 * np.exp(-((vf - (bmv + bwv * 1.05)) / (bwv * 0.52)) ** 2)

        # Subtle outward batter bevel highlight near plinth
        if rx_bot > rx_top + 1.0:
            nz_w += smoothstep(0.75, 0.82, vf) * 0.18

        # Splayed arched Gothic arrow slits / lancet windows
        for s_ang, sv0, sv1, half_w_world in slit_specs:
            da_s = (ang - s_ang) * r_avg_w
            in_sy = (vf >= sv0) & (vf <= sv1)
            # Pointed/rounded arch top
            arch_h = (sv1 - sv0) * 0.18
            in_arch = (vf >= sv0) & (vf < sv0 + arch_h)
            arch_r = np.hypot(da_s / half_w_world, ((sv0 + arch_h) - vf) / max(1e-4, arch_h))
            in_open = (in_sy & (vf >= sv0 + arch_h) & (np.abs(da_s) <= half_w_world)) | (in_arch & (arch_r <= 1.0))
            in_jamb = in_sy & (~in_open) & (np.abs(da_s) <= half_w_world * 2.15)
            # Sunlit right jamb vs shaded left jamb
            jamb_lit = np.where(da_s > 0, 0.62, 1.16)
            alb = np.where(in_open[:, None], np.array([18.0, 20.0, 25.0], dtype=np.float32), alb)
            sh = np.where(in_open, 0.12, np.where(in_jamb, sh * jamb_lit, sh))
            ao = np.where(in_jamb, ao * 0.78, ao)
            in_sill = (vf > sv1) & (vf <= sv1 + 0.025) & (np.abs(da_s) <= half_w_world * 2.2)
            nz_w = np.where(in_sill, nz_w + 0.72, nz_w)

        # Optional arched recessed oak-and-iron doorway on standalone 2.png!
        if door_spec is not None:
            d_ang, dv0, dv1, d_hw = door_spec
            da_d = (ang - d_ang) * r_avg_w
            arch_h = (dv1 - dv0) * 0.30
            in_body = (vf >= dv0 + arch_h) & (vf <= dv1) & (np.abs(da_d) <= d_hw)
            in_top = (vf >= dv0) & (vf < dv0 + arch_h) & (np.hypot(da_d / d_hw, ((dv0 + arch_h) - vf) / arch_h) <= 1.0)
            in_door = in_body | in_top
            in_frame = ((vf >= dv0 - 0.03) & (vf <= dv1) & (np.abs(da_d) <= d_hw + 3.4) & (~in_door) &
                        ((vf >= dv0 + arch_h) | (np.hypot(da_d / (d_hw + 3.4), ((dv0 + arch_h) - vf) / (arch_h + 0.03)) <= 1.0)))
            # Planked dark oak door with iron stud bands
            plank = 0.84 + 0.16 * np.sin(da_d * 2.2)
            iron_bar = (np.abs(vf - (dv0 + (dv1 - dv0) * 0.42)) < 0.016) | (np.abs(vf - (dv0 + (dv1 - dv0) * 0.76)) < 0.016)
            oak_col = np.stack([72.0 * plank, 52.0 * plank, 36.0 * plank], axis=-1)
            oak_col = np.where(iron_bar[:, None], np.array([42.0, 44.0, 48.0], dtype=np.float32), oak_col)
            # Deep arch recess shadow along top & right reveal
            d_sh = 0.56 + 0.38 * smoothstep(dv0, dv0 + arch_h * 1.4, vf)
            alb = np.where(in_door[:, None], oak_col, np.where(in_frame[:, None], alb * 1.08, alb))
            sh = np.where(in_door, d_sh, np.where(in_frame, sh * np.where(da_d < 0, 1.12, 0.76), sh))
            nz_w = np.where(in_frame, nz_w + 0.25, nz_w)

        col = city.shade_pbr(alb, nx_w, ny_w, nz_w, ao=ao, shadow=sh,
                             spec_str=mat.spec, shininess=mat.shininess, is_dark=is_dark)
        if grime_str > 0:
            gm = smoothstep(0.68, 1.0, vf) * grime_str
            gcol = np.array([54.0, 58.0, 44.0], dtype=np.float32)
            col = col * (1.0 - gm[:, None]) + gcol[None, :] * gm[:, None]
        arr[ys, xs] = city.alpha_over_arr(arr[ys, xs], np.clip(col, 0, 255), bm[ys, xs, None])

    # Optional circular flagstone/marble top deck cap
    if draw_top_cap and cap_mat is not None:
        dm_im = Image.new('L', (cw, ch), 0)
        ImageDraw.Draw(dm_im).ellipse((cx - rx_top, y_top - ry_top, cx + rx_top, y_top + ry_top), fill=255)
        dm_im = dm_im.filter(ImageFilter.GaussianBlur(radius=0.45))
        dm = np.asarray(dm_im, dtype=np.float32) / 255.0
        ys_d, xs_d = np.where(dm > 0.01)
        if len(ys_d):
            ex = (xs_d - cx) / rx_top
            ey = (ys_d - y_top) / ry_top
            er = np.hypot(ex, ey)
            ea = np.arctan2(ey, ex)
            alb_d, tnx_d, tny_d, tao_d = cap_mat.sample((ea + math.pi) * 240.0, er * 300.0)
            in_rim = smoothstep(0.80, 0.86, er)
            rim_j = np.mod((ea + math.pi) / (2.0 * math.pi) * 16.0, 1.0)
            rim_seam = smoothstep(0.0, 0.08, rim_j) * smoothstep(0.0, 0.08, 1.0 - rim_j)
            alb_d = alb_d * (0.94 + 0.08 * rim_seam * in_rim)[:, None]
            if draw_swivel:
                in_track = np.exp(-(((er - 0.59) / 0.042) ** 2))
                in_boss = 1.0 - smoothstep(0.09, 0.14, er)
                iron_col = np.array([62.0, 66.0, 72.0], dtype=np.float32)
                alb_d = alb_d * (1.0 - in_track[:, None] * 0.80) + iron_col * (in_track[:, None] * 0.80)
                alb_d = alb_d * (1.0 - in_boss[:, None] * 0.76) + iron_col * 1.15 * (in_boss[:, None] * 0.76)
            rim_sh = smoothstep(0.62, 0.84, er) * smoothstep(-0.2, 0.9, ex * 0.85 + ey * 0.35) * 0.36
            nx_d = tnx_d * (-np.sin(ea)) + tny_d * np.cos(ea) + ex * in_rim * 0.30
            ny_d = tnx_d * np.cos(ea) + tny_d * np.sin(ea) + ey * in_rim * 0.30
            dcol = city.shade_pbr(alb_d, nx_d, ny_d, np.ones_like(nx_d), ao=tao_d, shadow=1.0 - rim_sh,
                                  spec_str=0.14, shininess=20.0, is_dark=False)
            arr[ys_d, xs_d] = city.alpha_over_arr(arr[ys_d, xs_d], np.clip(dcol, 0, 255), dm[ys_d, xs_d, None])
            # Crisp stone rim outline
            im_t = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
            dr = ImageDraw.Draw(im_t)
            dr.ellipse((cx - rx_top, y_top - ry_top, cx + rx_top, y_top + ry_top),
                       outline=(86, 90, 94, 210), width=max(2, int(sc * 0.95)))
            dr.ellipse((cx - rx_top + sc * 1.2, y_top - ry_top + sc * 0.85,
                        cx + rx_top - sc * 1.2, y_top + ry_top - sc * 0.85),
                       outline=(248, 242, 228, 185), width=max(1, int(sc * 0.6)))
            arr[:] = np.asarray(im_t, dtype=np.float32)


def render_circular_merlons(arr, cx, y_sill, rx_out, rx_in, merlon_h, n_merlons, mat_wall, mat_cap, sc, front_only=True):
    """Render 3D-extruded curved white-stone merlons arranged around a circular parapet ring!"""
    ry_out = rx_out * RY
    ry_in = rx_in * RY
    im = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    dr = ImageDraw.Draw(im)

    # Sort merlons back-to-front by sin(angle) (north = -1 behind, south = +1 in front!)
    items = []
    for k in range(n_merlons):
        a_mid = (k + 0.5) / n_merlons * 2.0 * math.pi - math.pi
        if front_only and math.sin(a_mid) < -0.05:
            continue
        if not front_only and math.sin(a_mid) >= -0.05:
            continue
        items.append((math.sin(a_mid), a_mid))
    items.sort(key=lambda t: t[0])

    half_da = (math.pi / n_merlons) * 0.78
    sub_n = 8
    for _, a_mid in items:
        a0, a1 = a_mid - half_da, a_mid + half_da
        def m_h(t_u):
            # Fine Gondorian rounded-ogival scallop tooth matching Minas Tirith film battlements!
            u_c = abs(2.0 * t_u - 1.0)
            arch = math.pow(max(0.0, 1.0 - math.pow(u_c, 1.65)), 0.62)
            return merlon_h * (0.28 + 0.78 * arch)

        pts_o_top = [(cx + math.cos(a0 + (a1 - a0) * (k / sub_n)) * rx_out,
                      y_sill - m_h(k / sub_n) + math.sin(a0 + (a1 - a0) * (k / sub_n)) * ry_out)
                     for k in range(sub_n + 1)]
        pts_o_bot = [(cx + math.cos(a0 + (a1 - a0) * (k / sub_n)) * rx_out,
                      y_sill + math.sin(a0 + (a1 - a0) * (k / sub_n)) * ry_out)
                     for k in range(sub_n, -1, -1)]
        pts_i_top = [(cx + math.cos(a0 + (a1 - a0) * (k / sub_n)) * rx_in,
                      y_sill - m_h(k / sub_n) + math.sin(a0 + (a1 - a0) * (k / sub_n)) * ry_in)
                     for k in range(sub_n, -1, -1)]

        # PBR directional lighting per merlon face angle
        nx = math.cos(a_mid)
        ny = math.sin(a_mid)
        lit = 0.60 + 0.42 * max(0.0, nx * 0.65 + ny * 0.42 + 0.35)
        f_col = (int(min(255, 214 * lit)), int(min(255, 209 * lit)), int(min(255, 198 * lit)), 255)
        side_col = (int(min(255, 162 * lit)), int(min(255, 160 * lit)), int(min(255, 156 * lit)), 255)
        cap_col = (242, 236, 224, 255) if front_only else (218, 214, 204, 255)

        # Draw inner return / side reveal faces up to rounded shoulder
        sh_h = merlon_h * 0.44
        if math.cos(a_mid) > -0.2:
            dr.polygon([pts_o_top[0], pts_i_top[-1], (pts_i_top[-1][0], pts_i_top[-1][1] + sh_h), pts_o_bot[-1]], fill=side_col)
        if math.cos(a_mid) < 0.2:
            dr.polygon([pts_o_top[-1], pts_i_top[0], (pts_i_top[0][0], pts_i_top[0][1] + sh_h), pts_o_bot[0]], fill=(138, 138, 140, 255))

        # Front/outer curved rounded-top face
        dr.polygon(pts_o_top + pts_o_bot, fill=f_col, outline=(112, 108, 100, 165))
        y_j = y_sill - merlon_h * 0.40
        p_j0 = (cx + math.cos(a0) * rx_out, y_j + math.sin(a0) * ry_out)
        p_j1 = (cx + math.cos(a1) * rx_out, y_j + math.sin(a1) * ry_out)
        dr.line([p_j0, p_j1], fill=(116, 112, 104, 95), width=max(1, int(sc * 0.45)))
        if front_only and abs(math.cos(a_mid)) < 0.85:
            mx = cx + math.cos(a_mid) * rx_out
            my = y_sill - merlon_h * 0.55 + math.sin(a_mid) * ry_out
            dr.line([(mx, my - merlon_h * 0.22), (mx, my + merlon_h * 0.28)], fill=(46, 48, 52, 220), width=max(2, int(sc * 0.78)))
        # Rounded curved marble coping cap wrapping over the dome
        dr.polygon(pts_o_top + pts_i_top, fill=cap_col, outline=(136, 132, 124, 175))

    # Overlay subtle stone grain from mat_white onto the merlon band so merlons match photorealistic ashlar!
    m_arr = np.asarray(im, dtype=np.float32)
    diff = np.abs(m_arr - arr).sum(axis=-1) > 8.0
    ys_m, xs_m = np.where(diff)
    if len(ys_m):
        alb_m, _, _, tao_m = mat_wall.sample(xs_m * 1.45, ys_m * 1.65)
        grain = (alb_m / np.maximum(1.0, np.mean(alb_m, axis=0, keepdims=True))) * (0.86 + 0.14 * tao_m[:, None])
        m_arr[ys_m, xs_m, :3] = np.clip(m_arr[ys_m, xs_m, :3] * (0.42 + 0.58 * grain), 0, 255)
    arr[:] = m_arr


def render_curved_hoarding(arr, cx, y_top, y_bot, rx_cyl, rx_hoard, sc, slate_alb, slate_tnx, slate_tny):
    """Render a curved cantilevered medieval Gondor oak timber hoarding balcony with dark slate pent roof
    hugging the sunlit eastern flank of the round watchtower (ang in [0.18 .. 1.38] rad)!"""
    ch, cw = arr.shape[:2]
    ry_cyl = rx_cyl * RY
    ry_h = rx_hoard * RY
    a0, a1 = 0.22, 1.38  # sunlit front-right arc

    # 1. Cast shadow under cantilevered hoarding onto the cylindrical white stone below!
    im = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    sh_im = Image.new('L', (cw, ch), 0)
    sh_pts = []
    for k in range(11):
        a = a0 + (a1 - a0) * (k / 10.0)
        sh_pts.append((cx + math.sin(a) * rx_cyl, y_bot + math.cos(a) * ry_cyl))
    for k in range(10, -1, -1):
        a = a0 + (a1 - a0) * (k / 10.0)
        sh_pts.append((cx + math.sin(a) * rx_cyl, y_bot + 16.0 * sc + math.cos(a) * ry_cyl))
    ImageDraw.Draw(sh_im).polygon(sh_pts, fill=145)
    sh_m = np.asarray(sh_im.filter(ImageFilter.GaussianBlur(radius=3.5 * sc)), dtype=np.float32) / 255.0
    tower_a = arr[:, :, 3:4] / 255.0
    arr[:, :, :3] *= (1.0 - sh_m[:, :, None] * 0.45 * tower_a)
    im = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    dr = ImageDraw.Draw(im)

    # 2. 4 dark-oak angled timber corbel brackets supporting the hoarding underside
    for k in range(4):
        a = a0 + (a1 - a0) * ((k + 0.5) / 4.0)
        x_in, y_in = cx + math.sin(a) * rx_cyl * 0.98, y_bot + 11.0 * sc + math.cos(a) * ry_cyl * 0.98
        x_out, y_out = cx + math.sin(a) * rx_hoard * 0.97, y_bot + math.cos(a) * ry_h * 0.97
        x_up, y_up = cx + math.sin(a) * rx_cyl * 0.98, y_bot - 1.0 * sc + math.cos(a) * ry_cyl * 0.98
        dr.polygon([(x_in, y_in), (x_out, y_out), (x_up, y_up)], fill=(54, 38, 24, 255), outline=(30, 20, 14, 255))

    # 3. Curved timber-framed gallery wall (lower balustrade + dark shuttered embrasure openings + oak posts!)
    y_eave = y_top + (y_bot - y_top) * 0.42
    wall_top = [(cx + math.sin(a0 + (a1 - a0) * k / 12.0) * rx_hoard, y_eave + math.cos(a0 + (a1 - a0) * k / 12.0) * ry_h) for k in range(13)]
    wall_bot = [(cx + math.sin(a0 + (a1 - a0) * k / 12.0) * rx_hoard, y_bot + math.cos(a0 + (a1 - a0) * k / 12.0) * ry_h) for k in range(12, -1, -1)]
    # Dark oak frame backing
    dr.polygon(wall_top + wall_bot, fill=(76, 56, 38, 255), outline=(36, 26, 18, 255))
    # Lower plaster/plank wainscot panels (3 warm sunlit bays!) + dark upper archer openings
    for bay in range(3):
        ba0 = a0 + (a1 - a0) * (bay / 3.0) + 0.04
        ba1 = a0 + (a1 - a0) * ((bay + 1) / 3.0) - 0.04
        lit = 0.85 + 0.25 * math.sin(0.5 * (ba0 + ba1))
        # Dark interior archer firing gallery opening (upper half)
        y_mid = y_eave + (y_bot - y_eave) * 0.52
        op_pts = [
            (cx + math.sin(ba0) * rx_hoard, y_eave + 3 * sc + math.cos(ba0) * ry_h),
            (cx + math.sin(ba1) * rx_hoard, y_eave + 3 * sc + math.cos(ba1) * ry_h),
            (cx + math.sin(ba1) * rx_hoard, y_mid + math.cos(ba1) * ry_h),
            (cx + math.sin(ba0) * rx_hoard, y_mid + math.cos(ba0) * ry_h),
        ]
        dr.polygon(op_pts, fill=(28, 24, 22, 255))
        # Warm weathered oak wainscot panels (lower half)
        pn_pts = [
            (cx + math.sin(ba0) * rx_hoard, y_mid + 2 * sc + math.cos(ba0) * ry_h),
            (cx + math.sin(ba1) * rx_hoard, y_mid + 2 * sc + math.cos(ba1) * ry_h),
            (cx + math.sin(ba1) * rx_hoard, y_bot - 3 * sc + math.cos(ba1) * ry_h),
            (cx + math.sin(ba0) * rx_hoard, y_bot - 3 * sc + math.cos(ba0) * ry_h),
        ]
        pcol = (int(min(255, 136 * lit)), int(min(255, 108 * lit)), int(min(255, 76 * lit)), 255)
        dr.polygon(pn_pts, fill=pcol, outline=(48, 34, 22, 240))
    # Heavy vertical dark-oak structural corner posts + horizontal sill & header beams
    for k in range(4):
        a = a0 + (a1 - a0) * (k / 3.0)
        x_p = cx + math.sin(a) * rx_hoard
        dr.line([(x_p, y_eave + math.cos(a) * ry_h), (x_p, y_bot + math.cos(a) * ry_h)],
                fill=(48, 34, 22, 255), width=max(2, int(2.6 * sc)))
    dr.line(wall_bot[::-1], fill=(42, 30, 20, 255), width=max(2, int(2.4 * sc)))
    # Left end gable return connecting timber balcony cleanly into the stone cylinder
    x_i0, y_i0 = cx + math.sin(a0) * rx_cyl, y_eave + math.cos(a0) * ry_cyl
    x_i1, y_i1 = cx + math.sin(a0) * rx_cyl, y_bot + math.cos(a0) * ry_cyl
    dr.polygon([(x_i0, y_i0), wall_top[0], wall_bot[-1], (x_i1, y_i1)], fill=(52, 38, 26, 255), outline=(28, 20, 14, 255))

    arr[:] = np.asarray(im, dtype=np.float32)

    # 4. Curved pitched dark blue-slate lean-to roof sloping smoothly from stone cylinder out to hoarding eaves!
    rm_im = Image.new('L', (cw, ch), 0)
    r_in = [(cx + math.sin(a0 + (a1 - a0) * k / 14.0) * (rx_cyl * 0.94), y_top + 1.5 * sc + math.cos(a0 + (a1 - a0) * k / 14.0) * (ry_cyl * 0.94)) for k in range(15)]
    r_out = [(cx + math.sin(a0 + (a1 - a0) * k / 14.0) * (rx_hoard * 1.05), y_eave + 1.5 * sc + math.cos(a0 + (a1 - a0) * k / 14.0) * (ry_h * 1.05)) for k in range(14, -1, -1)]
    ImageDraw.Draw(rm_im).polygon(r_in + r_out, fill=255)
    rm_im = rm_im.filter(ImageFilter.GaussianBlur(radius=0.45))
    rm = np.asarray(rm_im, dtype=np.float32) / 255.0
    ys, xs = np.where(rm > 0.01)
    if len(ys):
        # Estimate radial slope t in [0..1] from cylinder wall out to eaves
        dx = xs - cx
        dy = (ys - 0.5 * (y_top + y_eave)) / RY
        ang_r = np.arctan2(dx, np.maximum(1.0, dy))
        r_est = np.hypot(dx, dy)
        t_sl = np.clip((r_est - rx_cyl) / max(1.0, rx_hoard * 1.05 - rx_cyl), 0.0, 1.0)
        u_s = (ang_r - a0) * 180.0
        v_s = t_sl * 95.0
        alb = sample_tile_bilin(slate_alb, u_s, v_s)
        tnx = sample_tile_bilin(slate_tnx, u_s, v_s)
        tny = sample_tile_bilin(slate_tny, u_s, v_s)
        nx_w = np.sin(ang_r) * 0.62 + tnx * 0.4
        ny_w = np.cos(ang_r) * 0.62
        nz_w = np.full_like(nx_w, 0.78) - tny * 0.4
        col = city.shade_pbr(alb, nx_w, ny_w, nz_w, ao=1.0, shadow=1.0, spec_str=0.22, shininess=24.0, is_dark=False)
        arr[ys, xs] = city.alpha_over_arr(arr[ys, xs], np.clip(col, 0, 255), rm[ys, xs, None])


def render_conical_slate_spire(arr, cx, y_apex, y_base, rx_base, sc, slate_alb, slate_tnx, slate_tny):
    """Render a steep 3D PBR conical Gondor blue-slate spire roof with bronze finial & fluttering White Tree pennant!"""
    ch, cw = arr.shape[:2]
    ry_base = rx_base * RY
    cm_im = Image.new('L', (cw, ch), 0)
    cd = ImageDraw.Draw(cm_im)
    cd.polygon([(cx, y_apex), (cx + rx_base, y_base), (cx - rx_base, y_base)], fill=255)
    cd.ellipse((cx - rx_base, y_base - ry_base, cx + rx_base, y_base + ry_base), fill=255)
    cm_im = cm_im.filter(ImageFilter.GaussianBlur(radius=0.45))
    cm = np.asarray(cm_im, dtype=np.float32) / 255.0
    ys, xs = np.where(cm > 0.01)
    if len(ys):
        # Solve exact cone height fraction v in [0=apex .. 1=eaves]
        h_cone = max(1.0, y_base - y_apex)
        # Approximate v iteratively so bottom ellipse curves cleanly!
        v = np.clip((ys - y_apex) / h_cone, 0.0, 1.15)
        for _ in range(3):
            r_v = np.maximum(1.0, rx_base * np.minimum(1.0, v))
            nx_est = np.clip((xs - cx) / r_v, -1.0, 1.0)
            cos_est = np.sqrt(np.maximum(0.0, 1.0 - nx_est * nx_est))
            y_eave_col = y_base + cos_est * ry_base
            v = np.clip((ys - y_apex) / np.maximum(1.0, y_eave_col - y_apex), 0.0, 1.0)
        r_v = np.maximum(1.0, rx_base * v)
        nx_c = np.clip((xs - cx) / r_v, -1.0, 1.0)
        ang = np.arcsin(nx_c)
        cos_a = np.cos(ang)

        # True 3D cone normal: tilted upward by cone half-angle alpha
        cone_slope = rx_base / h_cone
        inv_l = 1.0 / math.sqrt(1.0 + cone_slope * cone_slope)
        u_s = (ang + 1.6) * 85.0 * (0.28 + 0.72 * v)
        v_s = v * 210.0
        alb = sample_tile_bilin(slate_alb, u_s, v_s)
        tnx = sample_tile_bilin(slate_tnx, u_s, v_s)
        tny = sample_tile_bilin(slate_tny, u_s, v_s)

        # Subtle iron standing-seam ribs radiating down the cone
        rib_ph = np.mod((ang + math.pi * 0.5) / math.pi * 4.0, 1.0)
        in_rib = (rib_ph < 0.04) | (rib_ph > 0.96)
        alb = np.where(in_rib[:, None], alb * 0.76, alb)
        # Bronze cap collar right at spire apex (v < 0.14)
        in_cap = v < 0.13
        alb = np.where(in_cap[:, None], np.array([156.0, 130.0, 88.0], dtype=np.float32), alb)

        nx_w = nx_c * inv_l + tnx * cos_a * 0.35
        ny_w = cos_a * inv_l - tnx * nx_c * 0.35
        nz_w = np.full_like(nx_w, cone_slope * inv_l) - tny * 0.35
        col = city.shade_pbr(alb, nx_w, ny_w, nz_w, ao=1.0, shadow=1.0,
                             spec_str=0.26, shininess=28.0, is_dark=False)
        arr[ys, xs] = city.alpha_over_arr(arr[ys, xs], np.clip(col, 0, 255), cm[ys, xs, None])

    # Crisp spire finial pole + fluttering royal blue-and-white Gondor pennant!
    im = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    dr = ImageDraw.Draw(im)
    pole_top = y_apex - 16.5 * sc
    dr.line([(cx, y_apex + 1 * sc), (cx, pole_top)], fill=(122, 114, 96, 255), width=max(2, int(1.6 * sc)))
    dr.ellipse((cx - 2.0 * sc, pole_top - 2.0 * sc, cx + 2.0 * sc, pole_top + 2.0 * sc), fill=(214, 186, 114, 255))
    # Forked royal Gondor blue/silver swallowtail pennant
    fy0 = pole_top + 1.5 * sc
    fl = 24.0 * sc
    fh = 9.5 * sc
    pen_pts = [
        (cx + 0.8 * sc, fy0),
        (cx + fl * 0.45, fy0 + 1.0 * sc),
        (cx + fl, fy0 + 2.6 * sc),
        (cx + fl * 0.72, fy0 + fh * 0.55),
        (cx + fl * 0.96, fy0 + fh + 1.2 * sc),
        (cx + fl * 0.45, fy0 + fh * 0.95),
        (cx + 0.8 * sc, fy0 + fh),
    ]
    dr.polygon(pen_pts, fill=(42, 64, 108, 250), outline=(28, 42, 74, 255))
    # Silver-white tail stripe & tiny White Tree emblem dot
    tail_pts = [
        (cx + fl * 0.42, fy0 + 1.2 * sc),
        (cx + fl * 0.96, fy0 + 2.7 * sc),
        (cx + fl * 0.70, fy0 + fh * 0.55),
        (cx + fl * 0.92, fy0 + fh + 0.9 * sc),
        (cx + fl * 0.42, fy0 + fh * 0.90),
    ]
    dr.polygon(tail_pts, fill=(214, 220, 228, 235))
    # Crisp tiny White Tree of Gondor emblem on the navy hoist!
    tx = cx + 5.6 * sc
    ty_b = fy0 + fh * 0.80
    ty_t = fy0 + fh * 0.24
    dr.line([(tx, ty_b), (tx, ty_t)], fill=(238, 244, 250, 245), width=max(1, int(0.85 * sc)))
    for b_dx, b_dy in [(-2.4, -1.6), (2.4, -1.6), (-1.9, -3.2), (1.9, -3.2)]:
        dr.line([(tx, ty_b - 2.2 * sc), (tx + b_dx * sc, ty_b + b_dy * sc)], fill=(238, 244, 250, 235), width=max(1, int(0.6 * sc)))
    dr.ellipse((tx - 1.2 * sc, ty_t - 1.0 * sc, tx + 1.2 * sc, ty_t + 1.4 * sc), fill=(242, 246, 252, 245))
    arr[:] = np.asarray(im, dtype=np.float32)


def render_round_watchtower(mat_white, mat_pave, mat_marble, slate_pack, wall_integrated=True):
    """Render a 2x-supersampled 3D PBR ROUND Gondor Watchtower!
    - wall_integrated=True  -> wt_wall_white.png / wt_wall_black.png (240x560, 2.0 px/world_px):
        Upper round watchtower seated concentrically onto a full-height circular bastion drum
        (exact rx = 38.5 world px matching mt_walls.png round bastions!).
        Sprite layout (at 2.0 px/world_px, i.e., world width = 120):
          * y = 0..272   : spire + belfry + circular crenellated parapet + upper round shaft & curved hoarding
          * y = 272      : EXACT wall-parapet drum top rim (0.4857 * H)
          * y = 272..516 : circular white-ashlar drum bastion (machicolations + 3 arrow slits + twin belt courses)
          * y = 516..556 : rounded drum foot ellipse (NO floating mid-wall shadow!)
    - wall_integrated=False -> 2.png (184x440, standalone round watchtower with arched oak doorway & plinth!)
    """
    slate_alb, slate_tnx, slate_tny = slate_pack
    ss = 2  # 2x supersampling for razor-crisp stone courses & anti-aliased silhouettes!
    if wall_integrated:
        lo_w, lo_h = 240, 584
        sc = 2.0 * ss  # 2.0 final px per world unit -> 4.0 hi-res px per world unit!
    else:
        lo_w, lo_h = 184, 464
        sc = 1.92 * ss

    cw, ch = lo_w * ss, lo_h * ss
    cx = cw * 0.5
    arr = np.zeros((ch, cw, 4), dtype=np.float32)

    if wall_integrated:
        # ---- A. LOWER CIRCULAR BASTION DRUM (rx = 38.5 world px — EXACT match to mt_walls.png bastions!) ----
        y_drum_top = 272.0 * ss
        y_drum_bot = 508.0 * ss
        rx_drum = 38.5 * sc
        render_cylinder(
            arr, cx, y_drum_top, y_drum_bot, rx_drum, rx_drum * 1.055, mat_white, sc,
            machicolation_h=16.5, mach_count=16,
            belt_vs=[(0.50, 0.024), (0.76, 0.028)],
            slit_specs=[(-0.82, 0.27, 0.44, 1.55), (0.0, 0.27, 0.44, 1.55), (0.82, 0.27, 0.44, 1.55)],
            grime_str=0.40, cap_mat=mat_pave, draw_top_cap=False, draw_swivel=False,
        )
        # Upper round watchtower matches lower bastion drum radius 100% FLUSH (zero inward step!)
        rx_up = rx_drum
        rx_up_bot = rx_drum
        y_shaft_bot = y_drum_top + 0.5 * sc
        y_shaft_top = 160.0 * ss
        hoard_out = 8.4 * sc
        par_mul = 1.115
        n_par_merlons = 24
        shaft_slits = [(-0.84, 0.22, 0.45, 1.55), (-0.22, 0.23, 0.46, 1.55)]
        bel_mul = 0.58
        bel_slits = [(-0.82, 0.24, 0.72, 2.3), (-0.06, 0.24, 0.72, 2.4), (0.68, 0.24, 0.72, 2.3)]
        spire_h = 30.5 * sc
    else:
        # ---- STANDALONE 2.PNG: Full circular Gondor Watchtower with grounded shadow & arched oak doorway ----
        y_foot = 398.0 * ss
        rx_base = 34.5 * sc
        # Grounded soft elliptical contact shadow
        sh_im = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
        ImageDraw.Draw(sh_im).ellipse((cx - rx_base * 1.24 - 5 * sc, y_foot - rx_base * RY * 0.55,
                                       cx + rx_base * 1.12, y_foot + rx_base * RY * 1.18),
                                      fill=(18, 22, 26, 128))
        sh_a = np.asarray(sh_im.filter(ImageFilter.GaussianBlur(radius=5.0 * sc)), dtype=np.float32)
        arr = city.alpha_over_arr(arr, sh_a[:, :, :3], sh_a[:, :, 3:4] / 255.0)

        # Lower battered circular base drum with arched oak doorway
        y_mid_ring = 270.0 * ss
        render_cylinder(
            arr, cx, y_mid_ring, y_foot, 30.5 * sc, rx_base, mat_white, sc,
            belt_vs=[(0.12, 0.032), (0.68, 0.036)],
            slit_specs=[(-0.78, 0.25, 0.47, 1.55), (0.04, 0.25, 0.47, 1.55)],
            door_spec=(0.48, 0.58, 0.98, 7.6),
            grime_str=0.38, top_shadow_h=8.0,
        )
        rx_up = 30.5 * sc
        rx_up_bot = 30.5 * sc
        y_shaft_bot = y_mid_ring + 1.0 * sc
        y_shaft_top = 150.0 * ss
        hoard_out = 8.0 * sc
        par_mul = 1.135
        n_par_merlons = 20
        shaft_slits = [(-0.74, 0.22, 0.45, 1.55), (-0.06, 0.24, 0.46, 1.50)]
        bel_mul = 0.61
        bel_slits = [(-0.62, 0.24, 0.72, 2.3), (0.35, 0.24, 0.72, 2.4)]
        spire_h = 29.0 * sc

    # ---- B. UPPER ROUND WHITE-ASHLAR WATCHTOWER SHAFT (100% FLUSH WITH LOWER DRUM!) ----
    render_cylinder(
        arr, cx, y_shaft_top, y_shaft_bot, rx_up, rx_up_bot, mat_white, sc,
        belt_vs=[(0.50, 0.030), (0.96, 0.036)],
        slit_specs=shaft_slits,
        grime_str=0.12, top_shadow_h=12.0,
    )

    # ---- C. CURVED CANTILEVERED OAK TIMBER HOARDING BALCONY + SLATE PENT ROOF ----
    render_curved_hoarding(
        arr, cx, y_shaft_top + 10.0 * sc, y_shaft_top + 36.0 * sc,
        rx_up * 1.01, rx_up + hoard_out, sc, slate_alb, slate_tnx, slate_tny,
    )

    # ---- D. OVERHANGING CIRCULAR ARCHED MACHICOLATION CORBEL CROWN ----
    rx_par = rx_up * par_mul
    y_par_bot = y_shaft_top + 1.5 * sc
    y_par_top = y_shaft_top - 13.0 * sc
    render_cylinder(
        arr, cx, y_par_top, y_par_bot, rx_par, rx_up * 1.02, mat_white, sc,
        machicolation_h=12.0, mach_count=n_par_merlons,
        grime_str=0.05, cap_mat=mat_pave, draw_top_cap=True,
    )

    # ---- E. BACK CIRCULAR PARAPET MERLONS (behind belfry lantern!) ----
    render_circular_merlons(arr, cx, y_par_top + 1.2 * sc, rx_par, rx_par * 0.82,
                            6.4 * sc, n_par_merlons, mat_white, mat_marble, sc, front_only=False)

    # ---- F. RECESSED CIRCULAR STONE BELFRY LANTERN ----
    rx_bel = rx_up * bel_mul
    y_bel_bot = y_par_top + 2.5 * sc
    y_bel_top = y_par_top - 15.5 * sc
    render_cylinder(
        arr, cx, y_bel_top, y_bel_bot, rx_bel, rx_bel * 1.02, mat_white, sc,
        slit_specs=bel_slits,
        grime_str=0.04, top_shadow_h=5.5,
    )

    # ---- G. STEEP CONICAL BLUE-SLATE SHINGLED SPIRE ROOF + GONDOR PENNANT ----
    render_conical_slate_spire(
        arr, cx, y_bel_top - spire_h, y_bel_top + 1.5 * sc, rx_bel * 1.24,
        sc, slate_alb, slate_tnx, slate_tny,
    )

    # ---- H. FRONT CIRCULAR PARAPET MERLONS (drawn IN FRONT of belfry!) ----
    render_circular_merlons(arr, cx, y_par_top + 1.2 * sc, rx_par, rx_par * 0.82,
                            6.4 * sc, n_par_merlons, mat_white, mat_marble, sc, front_only=True)

    im_hi = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    return im_hi.resize((lo_w, lo_h), Image.Resampling.LANCZOS)


def main():
    print('Loading calibrated Minas Tirith white stone PBR materials...')
    mat_white = city.load_pbr_material('ai_tex_white_ashlar.jpg', coursed=True, target_rgb=[216, 211, 200],
                                       normal_strength=2.5, spec=0.09, shininess=16.0, is_dark=False, tame_orange=True)
    mat_pave = city.load_pbr_material('ai_tex_pave_flagstone.jpg', coursed=True, target_rgb=[210, 204, 192],
                                      normal_strength=2.3, spec=0.08, shininess=14.0, is_dark=False, soften_outliers=0.26)
    mat_marble = city.load_pbr_material('ai_tex_carved_marble.jpg', coursed=False, target_rgb=[226, 220, 208],
                                        normal_strength=1.5, spec=0.14, shininess=20.0, is_dark=False)
    slate_pack = make_slate_shingles(256)

    print('Rendering 2x-supersampled ROUND wall-integrated Gondor Watchtower (wt_wall_white.png & wt_wall_black.png)...')
    wt_wall = render_round_watchtower(mat_white, mat_pave, mat_marble, slate_pack, wall_integrated=True)
    wt_wall.save(GAME_DIR / 'wt_wall_white.png', optimize=True)
    wt_wall.save(GAME_DIR / 'wt_wall_black.png', optimize=True)
    print(f'  Saved wt_wall_white.png & wt_wall_black.png ({wt_wall.size}, {(GAME_DIR / "wt_wall_white.png").stat().st_size // 1024} KB)')

    print('Rendering 2x-supersampled standalone ROUND Gondor Watchtower (2.png)...')
    wt_stand = render_round_watchtower(mat_white, mat_pave, mat_marble, slate_pack, wall_integrated=False)
    wt_stand.save(GAME_DIR / '2.png', optimize=True)
    print(f'  Saved 2.png ({wt_stand.size}, {(GAME_DIR / "2.png").stat().st_size // 1024} KB)')

    # Save side-by-side preview on Pelennor olive backdrop for visual QC!
    prev = Image.new('RGBA', (wt_stand.width + wt_wall.width + 60, max(wt_stand.height, wt_wall.height) + 40), (92, 98, 62, 255))
    prev.alpha_composite(wt_stand, (20, prev.height - wt_stand.height - 20))
    prev.alpha_composite(wt_wall, (wt_stand.width + 40, prev.height - wt_wall.height - 20))
    prev.convert('RGB').save(RAW_DIR / 'round_watchtower_preview.jpg', quality=94)
    print('Saved LOTR/art-raw/round_watchtower_preview.jpg')


if __name__ == '__main__':
    main()
