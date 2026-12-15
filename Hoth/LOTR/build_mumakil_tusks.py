"""Add the iconic barbed Haradrim wooden war-beam structure between the Mûmakil's tusks (28.png),
regenerate its rigid 4-leg walk cycle (motion_28.webp), and synthesize a dramatic 12-frame
charging & tusk-swinging animation sheet (mumakil_charge.webp) for the Tusk-Beam Charge ability!

Outputs in LOTR/game/:
  - 28.png              (Upgraded Mûmakil with 2x-supersampled PBR barbed wood structure & chains between tusks)
  - motion_28.webp      (24-frame rigid 4-leg walk cycle preserving the barbed tusk structure with zero squish)
  - mumakil_charge.webp (12-frame 6x2 charging gallop + violent sweeping barbed-tusk swing animation!)
  - LOTR/art-raw/qc_mumakil_tusks.jpg (visual QC sheet)
"""
import math
import shutil
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import rigid_motion as rm
import build_motion_art as bma

ROOT = Path(__file__).resolve().parent
GAME_DIR = ROOT / 'game'
RAW_DIR = ROOT / 'art-raw'
RAW_DIR.mkdir(parents=True, exist_ok=True)


def clamp(v, lo, hi):
    return max(lo, min(hi, v))


def draw_wood_beam(arr, p0, p1, half_t0, half_t1, rng, seed_off=0.0, dark_mul=1.0, shadow_behind=True):
    """Render a 2x-supersampled weathered Haradrim dark ironwood timber beam with grain, knots, bevels & AO."""
    ch, cw = arr.shape[:2]
    x0, y0 = p0
    x1, y1 = p1
    dx, dy = x1 - x0, y1 - y0
    L = max(1.0, math.hypot(dx, dy))
    tx, ty = dx / L, dy / L
    nx, ny = -ty, tx  # unit normal pointing "up-left" perpendicular to beam

    # Build tapered timber polygon with slight organic hand-hewn bark irregularity
    n_seg = 16
    top_pts, bot_pts = [], []
    for i in range(n_seg + 1):
        u = i / float(n_seg)
        ht = half_t0 + (half_t1 - half_t0) * u
        wob_t = math.sin(u * 17.0 + seed_off) * 0.9 + math.cos(u * 31.0 + seed_off * 2.1) * 0.5
        wob_b = math.sin(u * 19.0 + seed_off + 1.3) * 0.9 + math.cos(u * 29.0 + seed_off) * 0.5
        bx = x0 + dx * u
        by = y0 + dy * u
        top_pts.append((bx + nx * (ht + wob_t), by + ny * (ht + wob_t)))
        bot_pts.append((bx - nx * (ht + wob_b), by - ny * (ht + wob_b)))
    poly = top_pts + bot_pts[::-1]

    # 1. Soft grounded contact shadow cast onto tusks & trunk directly behind the beam
    if shadow_behind:
        sh_im = Image.new('L', (cw, ch), 0)
        sh_poly = [(px + 2.5, py + 5.5) for px, py in poly]
        ImageDraw.Draw(sh_im).polygon(sh_poly, fill=145)
        sh_m = np.asarray(sh_im.filter(ImageFilter.GaussianBlur(radius=4.5)), dtype=np.float32) / 255.0
        base_a = arr[:, :, 3:4] / 255.0
        arr[:, :, :3] *= (1.0 - sh_m[:, :, None] * 0.52 * base_a)

    # 2. Anti-aliased timber beam mask
    bm_im = Image.new('L', (cw, ch), 0)
    ImageDraw.Draw(bm_im).polygon(poly, fill=255)
    bm_im = bm_im.filter(ImageFilter.GaussianBlur(radius=0.55))
    bm = np.asarray(bm_im, dtype=np.float32) / 255.0
    ys, xs = np.where(bm > 0.01)
    if not len(ys):
        return

    # Local beam coordinates: u along length [0..1], v across thickness [-1..+1] (+1 = upper/sunlit face)
    rx = xs - x0
    ry = ys - y0
    u_pos = (rx * tx + ry * ty) / L
    v_raw = rx * nx + ry * ny
    ht_loc = half_t0 + (half_t1 - half_t0) * np.clip(u_pos, 0.0, 1.0)
    v_norm = np.clip(v_raw / np.maximum(1.0, ht_loc), -1.0, 1.0)

    # Cylindrical log curvature normal + fibrous dark cedar grain + chipped bark cracks
    grain = (
        0.55 * np.sin(v_norm * 14.0 + np.sin(u_pos * 9.0 + seed_off) * 1.4 + seed_off)
        + 0.30 * np.sin(v_norm * 31.0 + u_pos * 18.0 + seed_off * 1.7)
        + 0.15 * np.cos(u_pos * 46.0 - v_norm * 7.0)
    )
    split = np.exp(-((v_norm - 0.12 * np.sin(u_pos * 7.0 + seed_off)) / 0.09) ** 2) * (0.45 + 0.55 * np.sin(u_pos * 13.0) ** 2)
    # Match Haradrim war-howdah dark weathered timber palette (warm umber-brown, lit from upper-left/top!)
    cyl_lit = 0.52 + 0.48 * np.clip(0.58 + 0.52 * v_norm, 0.0, 1.0)
    # Subtle warm rim highlight on top edge, dark underside occlusion on bottom
    edge_hi = 1.0 + 0.22 * np.exp(-((v_norm - 0.72) / 0.24) ** 2)
    edge_ao = 1.0 - 0.32 * np.clip((-v_norm - 0.45) / 0.55, 0.0, 1.0)
    end_ao = 0.84 + 0.16 * np.clip(np.minimum(u_pos, 1.0 - u_pos) / 0.08, 0.0, 1.0)

    k = cyl_lit * edge_hi * edge_ao * end_ao * dark_mul * (1.0 + 0.14 * grain) * (1.0 - 0.36 * split)
    r_c = np.clip(104.0 * k, 0, 255)
    g_c = np.clip(78.0 * k, 0, 255)
    b_c = np.clip(54.0 * k, 0, 255)
    col = np.stack([r_c, g_c, b_c], axis=-1)

    a = bm[ys, xs, None]
    dst = arr[ys, xs]
    ad = dst[:, 3:4] / 255.0
    oa = a + ad * (1.0 - a)
    arr[ys, xs, :3] = (col * a + dst[:, :3] * ad * (1.0 - a)) / np.maximum(oa, 1e-5)
    arr[ys, xs, 3:4] = oa * 255.0


def draw_iron_barb(arr, base_pt, tip_pt, base_hw, hooked=False, wood_stake=False):
    """Render a jagged forged black-iron war barb or sharpened wooden stake jutting from the beam."""
    ch, cw = arr.shape[:2]
    x0, y0 = base_pt
    x1, y1 = tip_pt
    dx, dy = x1 - x0, y1 - y0
    L = max(1.0, math.hypot(dx, dy))
    tx, ty = dx / L, dy / L
    nx, ny = -ty, tx

    # Slight menacing curve / barb hook near tip
    mid_x = x0 + dx * 0.55 + nx * (base_hw * 0.22 if hooked else 0.0)
    mid_y = y0 + dy * 0.55 + ny * (base_hw * 0.22 if hooked else 0.0)
    p_l = (x0 + nx * base_hw, y0 + ny * base_hw)
    p_r = (x0 - nx * base_hw, y0 - ny * base_hw)
    p_ml = (mid_x + nx * (base_hw * 0.44), mid_y + ny * (base_hw * 0.44))
    p_mr = (mid_x - nx * (base_hw * 0.38), mid_y - ny * (base_hw * 0.38))

    if hooked:
        # Wicked backward-catching iron harpoon barb spur!
        hook_tip = (x0 + dx * 0.58 - nx * (base_hw * 1.15), y0 + dy * 0.58 - ny * (base_hw * 1.15))
        hook_in = (x0 + dx * 0.48 - nx * (base_hw * 0.32), y0 + dy * 0.48 - ny * (base_hw * 0.32))
        poly = [p_l, p_ml, (x1, y1), p_mr, hook_tip, hook_in, p_r]
    else:
        poly = [p_l, p_ml, (x1, y1), p_mr, p_r]

    bm_im = Image.new('L', (cw, ch), 0)
    ImageDraw.Draw(bm_im).polygon(poly, fill=255)
    bm_im = bm_im.filter(ImageFilter.GaussianBlur(radius=0.35))
    bm = np.asarray(bm_im, dtype=np.float32) / 255.0
    ys, xs = np.where(bm > 0.01)
    if not len(ys):
        return

    rx, ry = xs - x0, ys - y0
    u = np.clip((rx * tx + ry * ty) / L, 0.0, 1.0)
    v = (rx * nx + ry * ny) / np.maximum(1.0, base_hw * (1.0 - 0.72 * u))

    if wood_stake:
        # Sharpened pale-tipped timber war stake!
        tip_peel = np.clip((u - 0.42) / 0.48, 0.0, 1.0)
        lit = 0.58 + 0.45 * np.clip(0.55 + 0.45 * v, 0.0, 1.0)
        r_c = (96.0 + 78.0 * tip_peel) * lit
        g_c = (72.0 + 68.0 * tip_peel) * lit
        b_c = (50.0 + 50.0 * tip_peel) * lit
    else:
        # Forged hammered Mordor black-iron barb with gleaming honed steel ridge & specular edge!
        ridge = np.exp(-((v - 0.15) / 0.36) ** 2)
        side_lit = np.where(v >= 0, 1.18, 0.62)
        tip_gleam = 1.0 + 0.55 * np.clip((u - 0.50) / 0.50, 0.0, 1.0)
        val = (44.0 + 54.0 * ridge) * side_lit * tip_gleam
        r_c = val * 1.00
        g_c = val * 1.02
        b_c = val * 1.08

    col = np.clip(np.stack([r_c, g_c, b_c], axis=-1), 0, 255)
    a = bm[ys, xs, None]
    dst = arr[ys, xs]
    ad = dst[:, 3:4] / 255.0
    oa = a + ad * (1.0 - a)
    arr[ys, xs, :3] = (col * a + dst[:, :3] * ad * (1.0 - a)) / np.maximum(oa, 1e-5)
    arr[ys, xs, 3:4] = oa * 255.0


def draw_iron_lashing(arr, center, ang_rad, width_px, height_px, crimson_tie=False):
    """Draw heavy wrought-iron chain coils, iron strapping & optional crimson Haradrim leather wrap."""
    im = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    dr = ImageDraw.Draw(im)
    cx, cy = center
    ca, sa = math.cos(ang_rad), math.sin(ang_rad)
    tx, ty = -sa, ca  # perpendicular axis along wrap width

    # Base dark crimson/brown leather backing wrap
    if crimson_tie:
        for k in (-1.2, 0.0, 1.2):
            bx = cx + ca * k * (width_px * 0.25)
            by = cy + sa * k * (width_px * 0.25)
            p0 = (bx - tx * height_px * 0.56, by - ty * height_px * 0.56)
            p1 = (bx + tx * height_px * 0.56, by + ty * height_px * 0.56)
            dr.line([p0, p1], fill=(108, 28, 24, 245), width=max(3, int(width_px * 0.24)))

    # 3 heavy forged iron chain/strap wraps with metallic edge gleam & rivets
    for idx in range(-1, 2):
        off = idx * (width_px * 0.30)
        bx = cx + ca * off
        by = cy + sa * off
        p0 = (bx - tx * height_px * 0.52, by - ty * height_px * 0.52)
        p1 = (bx + tx * height_px * 0.52, by + ty * height_px * 0.52)
        dr.line([p0, p1], fill=(22, 24, 28, 255), width=max(4, int(width_px * 0.24)))
        dr.line([p0, p1], fill=(58, 62, 68, 255), width=max(2, int(width_px * 0.14)))
        # Metallic chain link highlights along the coil
        for li in range(4):
            f = -0.36 + li * 0.24
            lx = bx + tx * height_px * f
            ly = by + ty * height_px * f
            dr.ellipse((lx - 2.3, ly - 2.3, lx + 2.3, ly + 2.3), fill=(138, 144, 152, 235), outline=(24, 26, 30, 245))
    arr[:] = np.asarray(im, dtype=np.float32)


def add_barbed_tusk_structure(orig_im: Image.Image) -> Image.Image:
    """Composite a 2x-supersampled photorealistic barbed Haradrim wooden structure between the tusks of 28.png."""
    w0, h0 = orig_im.size
    ss = 2
    cw, ch = w0 * ss, h0 * ss
    hi = orig_im.resize((cw, ch), Image.Resampling.LANCZOS)
    arr = np.asarray(hi, dtype=np.float32)
    rng = np.random.default_rng(2801)

    def pt(px, py):
        return (cw * px / 100.0, ch * py / 100.0)

    # Exact tusk anchor points measured directly from mumak_tusk_grid.png:
    # Far (left) ivory tusk runs from (23%, 70%) -> (16.5%, 80.5%) -> tip (3%, 81%)
    # Near (right) ivory tusk runs from (35%, 70%) -> (38.5%, 84%) -> (38%, 90.5%) -> tip (21%, 86%)
    # Near-outer tusk runs from (42%, 70%) -> (42%, 82%)

    # 1. Rear cross-bracing wooden X-struts connecting the upper and lower barbed beams!
    draw_wood_beam(arr, pt(17.5, 76.8), pt(36.5, 84.5), 5.2, 5.4, rng, seed_off=2.1, dark_mul=0.80, shadow_behind=True)
    draw_wood_beam(arr, pt(36.8, 78.6), pt(16.0, 82.4), 5.2, 5.4, rng, seed_off=4.7, dark_mul=0.84, shadow_behind=True)

    # 2. Upper spiked wooden war-spar lashed across upper tusks (16% -> 42%)
    u0, u1 = pt(14.5, 75.8), pt(43.2, 79.6)
    draw_wood_beam(arr, u0, u1, 6.2, 7.0, rng, seed_off=1.2, dark_mul=0.92, shadow_behind=True)

    # 3. Upward-jutting sharpened timber stakes & iron spikes along the upper spar
    ux0, uy0 = u0
    ux1, uy1 = u1
    udx, udy = ux1 - ux0, uy1 - uy0
    for i, frac in enumerate([0.08, 0.22, 0.36, 0.50, 0.64, 0.78, 0.92]):
        bx = ux0 + udx * frac
        by = uy0 + udy * frac - 2.0
        # Fan outward slightly along the spar
        ang = -math.pi * 0.58 + (frac - 0.5) * 0.52
        sp_len = (24.0 if i % 2 == 0 else 19.0) * (1.05 if 0.2 <= frac <= 0.8 else 0.9)
        tip = (bx + math.cos(ang) * sp_len, by + math.sin(ang) * sp_len)
        draw_iron_barb(arr, (bx, by), tip, 3.8 if i % 2 == 0 else 3.2, hooked=(i % 2 == 1), wood_stake=(i % 2 == 0))

    # 4. MAIN COLOSSAL BARBED TIMBER WAR-BEAM spanning boldly across both front tusks!
    m0, m1 = pt(8.8, 80.5), pt(44.8, 85.8)
    mx0, my0 = m0
    mx1, my1 = m1
    mdx, mdy = mx1 - mx0, my1 - my0

    # Forward/downward ferocious iron harpoon barbs & sharpened wooden charging stakes jutting ahead of main beam!
    barb_specs = [
        (0.04, 2.02, 34.0, 5.2, True,  False),
        (0.14, 2.12, 38.0, 5.6, False, True),
        (0.24, 2.02, 40.0, 5.8, True,  False),
        (0.35, 1.95, 36.0, 5.4, False, True),
        (0.46, 1.88, 42.0, 6.0, True,  False),
        (0.57, 1.82, 37.0, 5.4, False, True),
        (0.68, 1.74, 40.0, 5.8, True,  False),
        (0.79, 1.66, 35.0, 5.2, False, True),
        (0.90, 1.56, 36.0, 5.4, True,  False),
        (0.97, 1.40, 29.0, 4.6, True,  False),
    ]
    for frac, ang, length, hw, hooked, is_wood in barb_specs:
        bx = mx0 + mdx * frac
        by = my0 + mdy * frac + 2.5
        tip = (bx + math.cos(ang) * length, by + math.sin(ang) * length)
        draw_iron_barb(arr, (bx, by), tip, hw, hooked=hooked, wood_stake=is_wood)

    # Outer sharpened beam-end war spikes protruding past both tusks!
    draw_iron_barb(arr, pt(10.5, 80.8), pt(4.0, 79.4), 5.2, hooked=False, wood_stake=True)
    draw_iron_barb(arr, pt(43.0, 85.5), pt(48.8, 86.6), 5.0, hooked=True, wood_stake=False)

    # Paint main heavy dark timber log right over the barb sockets so barbs embed solidly into the beam!
    draw_wood_beam(arr, m0, m1, 9.5, 10.6, rng, seed_off=0.4, dark_mul=1.0, shadow_behind=True)

    # 5. Heavy iron spike-plates & bolted studs bolted directly onto the front face of the main beam
    im_s = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    dr_s = ImageDraw.Draw(im_s)
    for frac in (0.18, 0.38, 0.60, 0.80):
        sx = mx0 + mdx * frac
        sy = my0 + mdy * frac
        dr_s.ellipse((sx - 3.6, sy - 3.6, sx + 3.6, sy + 3.6), fill=(36, 38, 44, 255), outline=(18, 20, 24, 255))
        dr_s.ellipse((sx - 1.8, sy - 2.0, sx + 1.4, sy + 1.2), fill=(155, 162, 170, 235))
    arr[:] = np.asarray(im_s, dtype=np.float32)

    # 6. Heavy forged iron chain bindings & crimson Haradrim straps lashing BOTH beams tightly to the tusks!
    draw_iron_lashing(arr, pt(15.2, 81.5), 0.15, 22.0, 25.0, crimson_tie=True)
    draw_iron_lashing(arr, pt(38.4, 84.8), 0.15, 24.0, 27.0, crimson_tie=True)
    draw_iron_lashing(arr, pt(18.0, 76.2), 0.14, 15.0, 17.0, crimson_tie=False)
    draw_iron_lashing(arr, pt(36.8, 78.6), 0.14, 16.0, 18.0, crimson_tie=False)
    # Central iron cross-brace collar where the diagonal timber struts meet
    draw_iron_lashing(arr, pt(26.8, 80.5), 0.15, 15.0, 18.0, crimson_tie=True)

    # Downsample 2x -> native 28.png resolution with razor-sharp Lanczos anti-aliasing!
    out_hi = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    return out_hi.resize((w0, h0), Image.Resampling.LANCZOS)


def build_mumakil_charge_sheet(mumak_im: Image.Image):
    """Synthesize a dramatic 12-frame (6x2) charging gallop + violent sweeping barbed-tusk animation!
    Uses RigidQuadrupedRig('28') & rm.make_placer for thundering 4-leg charge gait + articulated
    rigid head/tusk/barbed-beam swing around the neck pivot with zero squish!
    """
    src = mumak_im.convert('RGBA')
    w, h = src.size
    rig = rm.RigidQuadrupedRig('28', src)

    def pt(px, py):
        return (w * px / 100.0, h * py / 100.0)

    # Soft feathered mask isolating head + trunk + 4 ivory tusks + barbed wooden beam structure
    # while keeping the upper howdah brow-poles & crimson hanging banners (x < 24%, y < 59%) 100% attached to the howdah!
    head_poly = [
        pt(23, 50), pt(38, 47), pt(45, 54), pt(45, 70),
        pt(47, 99), pt(0, 99), pt(0, 62), pt(21, 59)
    ]
    head_mask_im = Image.new('L', (w, h), 0)
    ImageDraw.Draw(head_mask_im).polygon(head_poly, fill=255)
    head_mask_im = head_mask_im.filter(ImageFilter.GaussianBlur(radius=3.0))
    hm = np.asarray(head_mask_im, dtype=np.float32) / 255.0

    body_arr = np.asarray(rig.body, dtype=np.float32)
    head_arr = body_arr.copy()
    head_arr[:, :, 3] = body_arr[:, :, 3] * hm

    torso_arr = body_arr.copy()
    torso_arr[:, :, 3] = body_arr[:, :, 3] * (1.0 - hm * 0.96)
    # Dark elephant-hide neck/brow plug behind neck pivot so aggressive head swings never open a transparent gap!
    plug = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    pdr = ImageDraw.Draw(plug)
    pdr.ellipse((w * 0.28, h * 0.50, w * 0.49, h * 0.72), fill=(78, 70, 64, 240))
    pdr.ellipse((w * 0.32, h * 0.54, w * 0.48, h * 0.70), fill=(94, 84, 76, 248))
    plug = plug.filter(ImageFilter.GaussianBlur(radius=2.2))
    torso_im = Image.fromarray(np.uint8(np.clip(torso_arr, 0, 255)), 'RGBA')
    torso_base = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    torso_base.alpha_composite(plug)
    torso_base.alpha_composite(torso_im)
    head_im = Image.fromarray(np.uint8(np.clip(head_arr, 0, 255)), 'RGBA')

    # Match exact symmetric padding format (pad = 0.22 around sprite so mobile.js aligns identically to other action sheets!)
    pad = 0.22
    out_w = 240
    out_h = int(round(out_w * h / w))
    px = int(round(out_w * pad))
    py = int(round(out_h * pad))
    fw = out_w + 2 * px
    fh = out_h + 2 * py
    place_rigid = rm.make_placer((w, h), (out_w, out_h), fw, fh, px, py)

    neck_piv = np.array([w * 0.43, h * 0.58], dtype=float)
    body_piv = rig.body_piv
    d = rig.spec['dir']

    cols, rows = 6, 2
    n_frames = cols * rows
    sheet = Image.new('RGBA', (fw * cols, fh * rows), (0, 0, 0, 0))

    for fi in range(n_frames):
        phase = fi / float(n_frames)
        rad = phase * 2.0 * math.pi
        gait_phase = (phase * 2.0) % 1.0

        # Violent charging head & barbed-tusk sweep kinematics:
        #   0.00..0.22: drop head low & cock barbed tusk-beam down-left (wind-up)
        #   0.22..0.52: FEROCIOUS upward-outward sweeping gore arc! (peak toss at ~0.37)
        #   0.52..0.75: crashing downward-left counter-sweep!
        #   0.75..1.00: second upward-right barb fling & charge reset
        if phase < 0.22:
            u = phase / 0.22
            s = u * u * (3 - 2 * u)
            head_deg = -17.0 * s
            head_off = np.array([-4.0 * s, 8.0 * s])
            swing_vel = 0.0
        elif phase < 0.52:
            u = (phase - 0.22) / 0.30
            s = u * u * (3 - 2 * u)
            head_deg = -17.0 + 43.0 * s  # -17 -> +26 deg dramatic upward barbed-beam toss!
            head_off = np.array([-4.0 - 11.0 * math.sin(u * math.pi), 8.0 - 19.0 * s])
            swing_vel = math.sin(u * math.pi)
        elif phase < 0.75:
            u = (phase - 0.52) / 0.23
            s = u * u * (3 - 2 * u)
            head_deg = 26.0 - 44.0 * s  # +26 -> -18 deg crashing downward-left sweep!
            head_off = np.array([-7.0 * math.sin(u * math.pi), -11.0 + 20.0 * s])
            swing_vel = -0.90 * math.sin(u * math.pi)
        else:
            u = (phase - 0.75) / 0.25
            s = u * u * (3 - 2 * u)
            head_deg = -18.0 + 18.0 * s
            head_off = np.array([-3.0 * (1.0 - s), 9.0 * (1.0 - s)])
            swing_vel = 0.55 * math.sin(u * math.pi)

        bob_px = -2.0 * (h / 100.0) * math.cos(2.0 * gait_phase * 2.0 * math.pi)
        pitch = math.radians(-3.4 + 2.0 * math.sin(rad))
        piv_now = body_piv + np.array([0.0, bob_px])
        R_body = rm.rot2(pitch)

        frame = Image.new('RGBA', (fw, fh), (0, 0, 0, 0))

        # 1. Thundering 4-leg charging gallop (1.55x stride & 1.65x hoof lift!)
        for leg in rig.legs:
            sock_r, mid_r, hoof_r = leg['sock'], leg['mid'], leg['hoof']
            l1, l2 = leg['l1'], leg['l2']
            sock_now = piv_now + R_body @ (sock_r - body_piv)
            rest_dx = hoof_r[0] - sock_r[0]
            rest_dy = hoof_r[1] - sock_r[1]
            max_x = math.sqrt(max(16.0, ((l1 + l2) * 0.965) ** 2 - (rest_dy * 0.92) ** 2))
            cx = sock_r[0] + rest_dx * 0.55
            fwd_x = np.clip(cx + d * leg['fwd'] * 1.55, sock_r[0] - max_x, sock_r[0] + max_x)
            back_x = np.clip(cx - d * leg['back'] * 1.55, sock_r[0] - max_x, sock_r[0] + max_x)
            ground_y = hoof_r[1]

            p = (gait_phase + leg['offset']) % 1.0
            if p < 0.54:
                u = p / 0.54
                fx = fwd_x + (back_x - fwd_x) * u
                fy = ground_y
            else:
                q = (p - 0.54) / 0.46
                u_sw = 0.5 - 0.5 * math.cos(math.pi * q)
                fx = back_x + (fwd_x - back_x) * u_sw
                fy = ground_y - leg['lift'] * 1.65 * (math.sin(math.pi * q) ** 1.4)

            mid_now, hoof_now = rm.solve_2link_ik(sock_now, np.array([fx, fy]), l1, l2, leg['bend_sign'])
            ang_u = rm.segment_angle(sock_r, mid_r, sock_now, mid_now)
            ang_l = rm.segment_angle(mid_r, hoof_r, mid_now, hoof_now)
            frame.alpha_composite(place_rigid(leg['upper'], sock_r, sock_now, ang_u))
            frame.alpha_composite(place_rigid(leg['lower'], mid_r, mid_now, ang_l))

        # 2. Leaning torso + war howdah
        frame.alpha_composite(place_rigid(torso_base, body_piv, piv_now, pitch))

        # 3. Articulated swinging Head + 4 Tusks + Barbed Timber Structure!
        neck_now = piv_now + R_body @ (neck_piv - body_piv) + head_off
        head_ang = pitch + math.radians(head_deg)
        frame.alpha_composite(place_rigid(head_im, neck_piv, neck_now, head_ang))

        # 4. Crisp sweeping metallic & dust motion arc directly across the barbed tusks at peak swing velocity!
        if abs(swing_vel) > 0.35:
            sx_s = out_w / float(w)
            sy_s = out_h / float(h)
            arc_im = Image.new('RGBA', (fw, fh), (0, 0, 0, 0))
            adr = ImageDraw.Draw(arc_im)
            alpha_s = int(min(185, abs(swing_vel) * 175))
            cx_a = px + (neck_now[0] - w * 0.20) * sx_s
            cy_a = py + (neck_now[1] + h * 0.20) * sy_s
            rx_a, ry_a = out_w * 0.25, out_h * 0.17
            if swing_vel > 0:
                adr.arc((cx_a - rx_a, cy_a - ry_a, cx_a + rx_a, cy_a + ry_a), 115, 232, fill=(255, 206, 122, alpha_s), width=5)
                adr.arc((cx_a - rx_a * 0.87, cy_a - ry_a * 0.87, cx_a + rx_a * 0.87, cy_a + ry_a * 0.87), 125, 222, fill=(255, 244, 212, int(alpha_s * 0.85)), width=2)
            else:
                adr.arc((cx_a - rx_a, cy_a - ry_a, cx_a + rx_a, cy_a + ry_a), 130, 245, fill=(255, 160, 78, alpha_s), width=5)
            arc_im = arc_im.filter(ImageFilter.GaussianBlur(radius=1.2))
            frame.alpha_composite(arc_im)

        sheet.alpha_composite(frame, ((fi % cols) * fw, (fi // cols) * fh))

    return sheet, pad


def main():
    orig_backup = RAW_DIR / '28_orig.png'
    target_28 = GAME_DIR / '28.png'
    if not orig_backup.exists():
        shutil.copy2(target_28, orig_backup)
        print('Backed up original 28.png to', orig_backup)

    orig_im = Image.open(orig_backup).convert('RGBA')
    print('Adding 2x-supersampled PBR barbed wooden war-beam structure between Mûmakil tusks...')
    upgraded_28 = add_barbed_tusk_structure(orig_im)
    upgraded_28.save(target_28, optimize=True)
    print(f'  Saved LOTR/game/28.png ({upgraded_28.size}, {target_28.stat().st_size // 1024} KB)')

    print('Regenerating rigid 4-leg motion_28.webp with barbed tusk structure...')
    bma.bake('28')

    print('Synthesizing 12-frame charging & barbed tusk-swing animation (mumakil_charge.webp)...')
    charge_sheet, pad = build_mumakil_charge_sheet(upgraded_28)
    mc_path = GAME_DIR / 'mumakil_charge.webp'
    charge_sheet.save(mc_path, 'WEBP', quality=86, method=6)
    print(f'  Saved LOTR/game/mumakil_charge.webp ({charge_sheet.size}, {mc_path.stat().st_size // 1024} KB, pad={pad})')

    # Save visual QC sheet (zoomed tusk close-up + full 28.png + 4 charge-swing keyframes!)
    cw_f = charge_sheet.width // 6
    ch_f = charge_sheet.height // 2
    tusk_crop = upgraded_28.crop((0, int(upgraded_28.height * 0.56), int(upgraded_28.width * 0.58), upgraded_28.height))
    tusk_zoom = tusk_crop.resize((tusk_crop.width * 2, tusk_crop.height * 2), Image.Resampling.LANCZOS)
    qc_w = max(tusk_zoom.width + upgraded_28.width + 60, cw_f * 4 + 50)
    qc_h = max(tusk_zoom.height, upgraded_28.height) + ch_f + 60
    qc = Image.new('RGBA', (qc_w, qc_h), (82, 88, 56, 255))
    qc.alpha_composite(upgraded_28, (20, 20))
    qc.alpha_composite(tusk_zoom, (upgraded_28.width + 40, 20))
    y_row2 = max(tusk_zoom.height, upgraded_28.height) + 40
    for idx, fi in enumerate([2, 4, 7, 10]):
        fr = charge_sheet.crop(((fi % 6) * cw_f, (fi // 6) * ch_f, (fi % 6 + 1) * cw_f, (fi // 6 + 1) * ch_f))
        qc.alpha_composite(fr, (15 + idx * (cw_f + 10), y_row2))
    qc.convert('RGB').save(RAW_DIR / 'qc_mumakil_tusks.jpg', quality=93)
    print('Saved LOTR/art-raw/qc_mumakil_tusks.jpg')


if __name__ == '__main__':
    main()
