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
    """Remove subtle 1px magenta/pink chroma-key fringe around edges of 1.png & 2.png cleanly."""
    arr = np.asarray(im.convert('RGBA'), dtype=np.float32).copy()
    r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    # Edge pixels where R and B exceed G significantly (magenta halo from extraction)
    mag = np.maximum(0.0, np.minimum(r, b) - g)
    # Dilate transparency boundary by 3px so we only touch silhouette fringe (never blue banners!)
    a_bin = (a < 230).astype(np.uint8) * 255
    near_edge = np.asarray(Image.fromarray(a_bin).filter(ImageFilter.MaxFilter(7)), dtype=np.float32) > 10
    fringe = near_edge & (mag > 16.0) & (a > 0)
    # Desaturate & soften pink halo pixels cleanly
    lum = 0.30 * r + 0.59 * g + 0.11 * b
    arr[fringe, 0] = lum[fringe] * 0.92
    arr[fringe, 1] = lum[fringe] * 0.91
    arr[fringe, 2] = lum[fringe] * 0.88
    hard_mag = near_edge & (mag > 42.0) & (a < 210)
    arr[hard_mag, 3] *= 0.25
    return Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')


def arch_top_y(x):
    """Exact inner stone archivolt ceiling contour of 1.png's Great Gate doorway (x in [248, 319])."""
    # Calibrated directly from gate_arch_grid.png!
    # Left jamb (248, 268) -> crown (290, 217) -> right jamb (319, 240)
    # Tilted elliptical arch following the -0.48 gateway slope:
    xc = 283.5
    u = np.clip((x - xc) / 35.5, -1.0, 1.0)
    base_y = 266.0 - (x - 248.0) * 0.44
    arch_lift = 41.0 * np.sqrt(np.maximum(0.0, 1.0 - u * u))
    return base_y - arch_lift


def arch_bot_y(x):
    """Exact stone threshold floor line of 1.png's Great Gate doorway."""
    return 374.5 - (x - 248.0) * (34.5 / 71.0)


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
    # Plus protect any stone pixels outside the wooden doors using exact arch contour!
    y_top = arch_top_y(xx)
    y_bot = arch_bot_y(xx)
    in_arch = (xx >= 248.5) & (xx <= 319.5) & (yy >= y_top) & (yy <= y_bot + 1.5)

    # Anti-aliased soft archway mask (1px feathered boundary)
    arch_m_im = Image.fromarray(np.uint8(in_arch * 255), 'L').filter(ImageFilter.GaussianBlur(radius=0.6))
    arch_m = np.asarray(arch_m_im, dtype=np.float32) / 255.0

    # Split cleanly along exact center door meeting seam x = 281.5!
    seam_x = 281.5
    left_mask = np.clip(arch_m * smoothstep(seam_x + 0.8, seam_x - 0.8, xx), 0.0, 1.0)
    right_mask = np.clip(arch_m * smoothstep(seam_x - 0.8, seam_x + 0.8, xx), 0.0, 1.0)

    # Extract pixel-exact LEFT & RIGHT iron-bound oak doors straight from 1.png!
    door_l_raw = arr.copy()
    door_l_raw[:, :, 3] = np.minimum(arr[:, :, 3], left_mask * 255.0)
    door_r_raw = arr.copy()
    door_r_raw[:, :, 3] = np.minimum(arr[:, :, 3], right_mask * 255.0)

    # 2. Paint deep photorealistic vaulted Gondorian stone passageway behind the open archway!
    pave_tex = np.asarray(Image.open(GAME_DIR / 'mt_pave.jpg').convert('RGB'), dtype=np.float32)
    stone_tex = np.asarray(Image.open(GAME_DIR / 'mt_stone_white.jpg').convert('RGB'), dtype=np.float32)
    ph, pw = pave_tex.shape[:2]
    sh, sw = stone_tex.shape[:2]

    # Normalized position inside arch: u in [0..1] (left jamb -> right jamb), v in [0..1] (crown -> threshold)
    u_a = np.clip((xx - 248.5) / 71.0, 0.0, 1.0)
    v_a = np.clip((yy - y_top) / np.maximum(1.0, y_bot - y_top), 0.0, 1.0)

    # Interior perspective: lower ~36% shows sunlit flagstone causeway receding UP-LEFT into Level 1 plaza;
    # upper ~64% shows deep shadowed vaulted stone tunnel ceiling & ribbed arches + warm torch sconce glow!
    floor_f = smoothstep(0.60, 0.72, v_a)
    floor_col = pave_tex[np.mod((yy * 2.4).astype(np.int32), ph), np.mod((xx * 2.4).astype(np.int32), pw)].copy()
    road_sun = 0.46 + 0.50 * smoothstep(0.62, 0.96, v_a) * (0.68 + 0.32 * np.sin(u_a * math.pi))
    floor_col *= road_sun[:, :, None]
    floor_col[:, :, 0] *= 1.06
    floor_col[:, :, 2] *= 0.92

    # Deep dark vaulted stone tunnel walls & arched stone vault ribs overhead
    vault_col = stone_tex[np.mod((yy * 2.6).astype(np.int32), sh), np.mod((xx * 2.6).astype(np.int32), sw)].copy()
    # Deep ambient tunnel shadow (darkest right under the front arch rim, soft light deeper inside courtyard)
    depth_sh = 0.16 + 0.24 * smoothstep(0.18, 0.68, v_a) * np.sin(u_a * math.pi)
    # Ribbed Gothic vault arches stepping deeper into the gatehouse tunnel
    rib = 0.72 + 0.28 * np.abs(np.sin(v_a * math.pi * 4.5))
    vault_col *= (depth_sh * rib)[:, :, None]
    # Subtle warm amber wall-sconce torch glow on left & right interior tunnel walls!
    t_l = np.exp(-(((u_a - 0.16) / 0.14) ** 2 + ((v_a - 0.56) / 0.16) ** 2))
    t_r = np.exp(-(((u_a - 0.84) / 0.14) ** 2 + ((v_a - 0.54) / 0.16) ** 2))
    torch = np.clip(t_l + t_r, 0.0, 1.0)
    vault_col[:, :, 0] += torch * 110.0
    vault_col[:, :, 1] += torch * 64.0
    vault_col[:, :, 2] += torch * 18.0

    # Deep contact shadow directly beneath the front outer stone arch ring & jambs
    rim_ao = 1.0 - 0.65 * (1.0 - smoothstep(0.0, 0.14, v_a))
    jamb_ao = 0.55 + 0.45 * smoothstep(0.0, 0.16, np.minimum(u_a, 1.0 - u_a))
    interior = (vault_col * (1.0 - floor_f[:, :, None]) + floor_col * floor_f[:, :, None]) * (rim_ao * jamb_ao)[:, :, None]

    # Blend open vaulted interior cleanly into the Gatehouse!
    gate_open_raw = arr.copy()
    am = arch_m[:, :, None]
    gate_open_raw[:, :, :3] = arr[:, :, :3] * (1.0 - am) + np.clip(interior, 0, 255) * am
    # Ensure full opacity inside the carved doorway threshold (no see-through holes!)
    gate_open_raw[:, :, 3] = np.maximum(arr[:, :, 3], arch_m * 255.0)

    # Subtle weathered black-basalt basal harmonizing along the very bottom 18% of the left flanking wing
    # so the Gatehouse's ground foot marries naturally into the dark Pelennor Black Wall!
    left_wing = (xx < 200.0) & (gate_open_raw[:, :, 3] > 20)
    bot_blend = smoothstep(320.0, 415.0, yy) * 0.28 * left_wing.astype(np.float32)
    gate_open_raw[:, :, :3] = gate_open_raw[:, :, :3] * (1.0 - bot_blend[:, :, None]) + np.array([44.0, 46.0, 50.0]) * bot_blend[:, :, None]

    # 3. Apply EXACT isometric vertical shear (sx=0.88, k_shear=-0.42) so the Great Gatehouse
    # rotates cleanly into alignment with the Level 1 curved wall tangent while keeping EVERY tower 100% VERTICAL!
    SX, K_SHEAR = 0.88, -0.42
    gate_open_im, params, fwd = iso_shear_image(Image.fromarray(np.uint8(np.clip(gate_open_raw, 0, 255)), 'RGBA'), sx=SX, k_shear=K_SHEAR)
    out_w, out_h, cx, cy, ox, oy = params
    door_l_full, _, _ = iso_shear_image(Image.fromarray(np.uint8(np.clip(door_l_raw, 0, 255)), 'RGBA'), sx=SX, k_shear=K_SHEAR,
                                        out_w=out_w, out_h=out_h, cx=cx, cy=cy, ox=ox, oy=oy)
    door_r_full, _, _ = iso_shear_image(Image.fromarray(np.uint8(np.clip(door_r_raw, 0, 255)), 'RGBA'), sx=SX, k_shear=K_SHEAR,
                                        out_w=out_w, out_h=out_h, cx=cx, cy=cy, ox=ox, oy=oy)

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
