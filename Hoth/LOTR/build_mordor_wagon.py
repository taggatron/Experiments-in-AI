"""Build Mordor War Supply Wagon (mordor_wagon.png) and 24-frame articulated animation sheet
(motion_mordor_wagon.webp, 6x4 grid):
  - True 3/4 isometric elliptical rotation on all 3 iron-spoked war-wagon wheels (ZERO wobble!)
  - Articulated 2-segment rigid striding legs on BOTH armored Ringwraith Black Destriers (staggered gait!)
  - Proud nodding armored horse heads, swishing black tails, heavy wagon suspension bounce & swinging ember lantern!
"""
from math import cos, pi, sin, atan2, hypot
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
RAW = ROOT / 'art-raw'
GAME = ROOT / 'game'
TAU = 2.0 * pi


def rot2(a: float) -> np.ndarray:
    c, s = cos(a), sin(a)
    return np.array([[c, -s], [s, c]], dtype=float)


def poly_mask_arr(size, pts_pct, blur: float = 1.0) -> np.ndarray:
    w, h = size
    m = Image.new('L', (w, h), 0)
    ImageDraw.Draw(m).polygon([(x * w / 100.0, y * h / 100.0) for x, y in pts_pct], fill=255)
    if blur > 0:
        m = m.filter(ImageFilter.GaussianBlur(radius=blur))
    return np.asarray(m, dtype=np.float32) / 255.0


def ellipse_mask_arr(size, cx_pct, cy_pct, rx_pct, ry_pct, tilt_deg=0.0, blur: float = 1.0) -> np.ndarray:
    w, h = size
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    cx, cy = cx_pct * w / 100.0, cy_pct * h / 100.0
    rx, ry = rx_pct * w / 100.0, ry_pct * h / 100.0
    a = np.deg2rad(tilt_deg)
    ca, sa = cos(a), sin(a)
    dx, dy = xx - cx, yy - cy
    ux = (dx * ca + dy * sa) / max(1e-4, rx)
    uy = (-dx * sa + dy * ca) / max(1e-4, ry)
    r = np.hypot(ux, uy)
    edge = max(0.012, blur / max(rx, ry))
    return np.clip((1.0 + edge * 0.5 - r) / edge, 0.0, 1.0)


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


def chroma_key_wagon(im: Image.Image) -> Image.Image:
    arr = np.asarray(im.convert('RGB'), dtype=np.float32) / 255.0
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    rb = np.maximum(r, b)
    g_ex = g - rb
    t = np.clip((g_ex - 0.11) / (0.34 - 0.11), 0.0, 1.0)
    alpha = 1.0 - (t * t * (3.0 - 2.0 * t))
    alpha = np.where((g > 0.62) & (g_ex > 0.30), 0.0, alpha)
    spill = np.maximum(0.0, g - rb - 0.015)
    g_clean = g - spill * np.where(alpha < 0.98, 0.98, 0.86)
    alpha = np.where(alpha < 0.06, 0.0, alpha)
    rgba = np.zeros((arr.shape[0], arr.shape[1], 4), dtype=np.uint8)
    rgba[:, :, 0] = np.uint8(np.clip(r * 255.0, 0, 255))
    rgba[:, :, 1] = np.uint8(np.clip(g_clean * 255.0, 0, 255))
    rgba[:, :, 2] = np.uint8(np.clip(b * 255.0, 0, 255))
    rgba[:, :, 3] = np.uint8(np.clip(alpha * 255.0, 0, 255))
    keyed = Image.fromarray(rgba, 'RGBA')
    ys, xs = np.where(rgba[:, :, 3] > 20)
    x0, y0 = max(0, int(xs.min()) - 6), max(0, int(ys.min()) - 6)
    x1, y1 = min(keyed.width, int(xs.max()) + 7), min(keyed.height, int(ys.max()) + 7)
    crop = keyed.crop((x0, y0, x1, y1))
    sc = 520.0 / max(crop.width, crop.height)
    return crop.resize((int(round(crop.width * sc)), int(round(crop.height * sc))), Image.Resampling.LANCZOS)


def build_mordor_wagon():
    base = chroma_key_wagon(Image.open(RAW / 'ai_mordor_wagon_raw.jpg'))
    base.save(GAME / 'mordor_wagon.png', optimize=True)
    w, h = base.size
    print(f'Saved LOTR/game/mordor_wagon.png ({w}x{h})')

    unit = np.array([w / 100.0, h / 100.0], dtype=float)
    pt = lambda p: np.array(p, dtype=float) * unit
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)

    # =========================================================================
    # 1. SURGICAL SEGMENTATION (verified on qc_mordor_wagon_grid.jpg!)
    # =========================================================================
    # A. Three 3/4 isometric spoked wheels (cx%, cy%, rx%, ry%, tilt_deg)
    # Note: rx% is fraction of w, ry% is fraction of h!
    rear_w_spec = (90.0, 58.6, 8.0, 13.7, 15.0)
    front_w_spec = (66.0, 72.1, 7.1, 11.4, 15.0)
    far_w_spec = (46.8, 57.5, 6.2, 10.2, 15.0)

    rear_w_m = ellipse_mask_arr((w, h), *rear_w_spec, blur=1.2)
    front_w_m = ellipse_mask_arr((w, h), *front_w_spec, blur=1.2)
    # Far wheel only visible under the front wooden dashboard lip
    far_w_m = ellipse_mask_arr((w, h), *far_w_spec, blur=1.2) * poly_mask_arr((w, h), [
        (40, 46), (52, 46), (52, 70), (40, 70)
    ], blur=1.0)
    rear_wheel = apply_mask(base, rear_w_m)
    front_wheel = apply_mask(base, front_w_m)
    far_wheel = apply_mask(base, far_w_m)

    # B. Swinging ember brazier lantern
    lantern_piv = pt((45.9, 24.4))
    lantern_m = poly_mask_arr((w, h), [
        (42.5, 24.0), (48.8, 24.0), (49.2, 37.8), (42.5, 37.8)
    ], blur=0.9)
    lantern_lyr = apply_mask(base, lantern_m)

    # C. Split Wagon + Shafts vs Twin Ringwraith Destriers!
    # Wagon region sits cleanly to the right of x ~ 41% (with far shaft going to ~38%, chains to ~33%)
    # Keep chains attached cleanly to the horses' flanks & drawbar tip!
    wagon_reg = poly_mask_arr((w, h), [
        (37.5, 53.0), (41.0, 44.0), (43.0, 0.0), (100.0, 0.0), (100.0, 100.0),
        (56.0, 100.0), (54.0, 74.0), (44.0, 66.0), (37.0, 58.0)
    ], blur=1.2)
    wagon_raw = apply_mask(base, wagon_reg)
    # Erase wheels & lantern from wagon body (leave slight dark hub recess behind spokes, zero green gap!)
    wheel_erase = np.clip(
        ellipse_mask_arr((w, h), rear_w_spec[0], rear_w_spec[1], rear_w_spec[2] * 0.94, rear_w_spec[3] * 0.94, rear_w_spec[4], blur=1.4) +
        ellipse_mask_arr((w, h), front_w_spec[0], front_w_spec[1], front_w_spec[2] * 0.94, front_w_spec[3] * 0.94, front_w_spec[4], blur=1.4) +
        far_w_m * 0.95 + lantern_m,
        0.0, 1.0
    )
    wagon_body = erase_mask(wagon_raw, wheel_erase)

    # D. Twin Ringwraith Black Destriers region (complement of wagon)
    horses_full = erase_mask(base, wagon_reg)

    # Separate Near Foreground Destrier vs Far Background Destrier cleanly along their diagonal overlap!
    near_horse_reg = poly_mask_arr((w, h), [
        (11.5, 62.0), (19.0, 59.0), (32.0, 60.5), (43.0, 58.5), (57.5, 69.0),
        (57.5, 80.0), (51.0, 96.0), (15.0, 100.0), (11.5, 76.0)
    ], blur=1.1)
    near_horse_all = apply_mask(horses_full, near_horse_reg)
    far_horse_all = erase_mask(horses_full, near_horse_reg)

    # Helper to split a 2-segment horse leg cleanly into upper + lower with rounded knee overlap
    def cut_horse_leg(src_im, reg_poly, top_p, mid_p, bot_p, r_up, r_lo):
        reg_m = poly_mask_arr((w, h), reg_poly, blur=0.9)
        leg_im = apply_mask(src_im, reg_m)
        knee_ball = np.clip((r_lo * 1.12 - np.hypot(xx - mid_p[0], yy - mid_p[1])) / 2.2 + 0.5, 0.0, 1.0)
        up_m = np.maximum(capsule_mask((w, h), top_p, mid_p, r_up, r_lo, blur=1.0), knee_ball * 0.88)
        # Taper upper mask cleanly below knee so lower cannon owns below knee
        v_dir = bot_p - mid_p
        v_len = max(1e-4, float(np.linalg.norm(v_dir)))
        ux, uy = v_dir[0] / v_len, v_dir[1] / v_len
        along = (xx - mid_p[0]) * ux + (yy - mid_p[1]) * uy
        up_m *= (1.0 - np.clip((along - r_lo * 0.45) / 2.5, 0.0, 1.0))
        lo_m = np.maximum(
            capsule_mask((w, h), mid_p, bot_p, r_lo * 1.06, r_lo * 1.35, blur=1.0),
            knee_ball * 0.94
        )
        # Keep hoof intact cleanly below bot_p
        hoof_m = np.clip((r_lo * 1.65 - np.hypot(xx - bot_p[0], yy - bot_p[1])) / 2.2 + 0.5, 0.0, 1.0)
        lo_m = np.maximum(lo_m, hoof_m)
        return apply_mask(leg_im, up_m), apply_mask(leg_im, lo_m), reg_m

    # --- Near Destrier Articulated Parts (Head, Tail, 4 Legs) ---
    n_head_piv = pt((22.2, 67.5))
    n_head_m = poly_mask_arr((w, h), [
        (11.0, 58.0), (23.0, 58.0), (24.5, 69.0), (20.5, 76.0), (11.0, 76.0)
    ], blur=1.1)
    n_head = apply_mask(near_horse_all, n_head_m)

    n_tail_piv = pt((42.8, 61.8))
    n_tail_m = poly_mask_arr((w, h), [
        (41.5, 58.5), (49.5, 61.5), (49.5, 74.8), (44.0, 74.8), (42.0, 64.5)
    ], blur=1.0)
    n_tail = apply_mask(near_horse_all, n_tail_m)

    # 4 legs of Near Foreground Destrier!
    n_fl_top, n_fl_mid, n_fl_bot = pt((22.0, 81.5)), pt((20.4, 89.2)), pt((18.5, 96.5))
    n_fl_up, n_fl_lo, n_fl_reg = cut_horse_leg(
        near_horse_all, [(15.5, 81.0), (23.5, 81.0), (22.5, 99.5), (15.5, 99.5)],
        n_fl_top, n_fl_mid, n_fl_bot, w * 0.032, w * 0.022
    )
    n_fr_top, n_fr_mid, n_fr_bot = pt((26.2, 81.5)), pt((24.2, 89.2)), pt((28.6, 93.0))
    n_fr_up, n_fr_lo, n_fr_reg = cut_horse_leg(
        near_horse_all, [(22.5, 81.0), (30.5, 81.0), (31.5, 96.0), (22.2, 95.0)],
        n_fr_top, n_fr_mid, n_fr_bot, w * 0.032, w * 0.022
    )
    n_hl_top, n_hl_mid, n_hl_bot = pt((36.8, 77.5)), pt((35.0, 84.5)), pt((32.8, 89.8))
    n_hl_up, n_hl_lo, n_hl_reg = cut_horse_leg(
        near_horse_all, [(30.2, 77.0), (39.5, 77.0), (37.0, 92.5), (30.2, 92.5)],
        n_hl_top, n_hl_mid, n_hl_bot, w * 0.034, w * 0.023
    )
    n_hr_top, n_hr_mid, n_hr_bot = pt((41.4, 75.5)), pt((44.6, 80.8)), pt((47.2, 86.8))
    n_hr_up, n_hr_lo, n_hr_reg = cut_horse_leg(
        near_horse_all, [(39.5, 75.0), (49.5, 75.0), (49.5, 90.0), (39.5, 88.0)],
        n_hr_top, n_hr_mid, n_hr_bot, w * 0.036, w * 0.024
    )

    n_body_cut = np.clip(np.maximum.reduce([
        n_head_m, n_tail_m, n_fl_reg, n_fr_reg, n_hl_reg, n_hr_reg
    ]), 0.0, 1.0)
    # Keep upper shoulders/hips slightly intact under leg roots so joints never show hairline cracks!
    n_keep = poly_mask_arr((w, h), [
        (19.0, 62.0), (44.0, 61.5), (44.5, 79.5), (36.0, 81.5), (20.5, 83.5)
    ], blur=1.5)
    n_body = erase_mask(near_horse_all, n_body_cut * (1.0 - n_keep * 0.72))
    n_pelvis = pt((31.0, 72.0))

    # --- Far Background Destrier Articulated Parts (Head, Tail, 2 Visible Forelegs) ---
    f_head_piv = pt((11.5, 58.5))
    f_head_m = poly_mask_arr((w, h), [
        (0.0, 48.0), (12.8, 49.0), (14.2, 60.0), (10.0, 68.5), (0.0, 68.5)
    ], blur=1.1)
    f_head = apply_mask(far_horse_all, f_head_m)

    f_tail_piv = pt((31.5, 52.5))
    f_tail_m = poly_mask_arr((w, h), [
        (30.2, 50.0), (36.8, 50.0), (36.8, 63.0), (31.5, 63.0)
    ], blur=1.0)
    f_tail = apply_mask(far_horse_all, f_tail_m)

    f_fl_top, f_fl_mid, f_fl_bot = pt((11.8, 73.5)), pt((10.0, 81.5)), pt((8.2, 89.2))
    f_fl_up, f_fl_lo, f_fl_reg = cut_horse_leg(
        far_horse_all, [(5.5, 73.0), (13.0, 73.0), (11.5, 92.5), (5.5, 92.5)],
        f_fl_top, f_fl_mid, f_fl_bot, w * 0.032, w * 0.022
    )
    f_fr_top, f_fr_mid, f_fr_bot = pt((13.6, 74.5)), pt((12.4, 80.0)), pt((15.8, 83.8))
    f_fr_up, f_fr_lo, f_fr_reg = cut_horse_leg(
        far_horse_all, [(11.5, 74.0), (18.0, 74.0), (18.0, 87.0), (11.2, 85.0)],
        f_fr_top, f_fr_mid, f_fr_bot, w * 0.030, w * 0.021
    )

    f_body_cut = np.clip(np.maximum.reduce([
        f_head_m, f_tail_m, f_fl_reg, f_fr_reg
    ]), 0.0, 1.0)
    f_keep = poly_mask_arr((w, h), [
        (8.0, 52.0), (33.0, 52.0), (33.0, 73.0), (9.5, 75.0)
    ], blur=1.5)
    f_body = erase_mask(far_horse_all, f_body_cut * (1.0 - f_keep * 0.72))
    f_pelvis = pt((21.0, 63.0))

    # Export separated layer check sheet!
    lpanel = Image.new('RGBA', (w * 3, h * 2), (82, 90, 56, 255))
    ldr = ImageDraw.Draw(lpanel)
    for idx, (lbl, lyr) in enumerate([
        ('wagon_body', wagon_body), ('wheels+lantern', rear_wheel), ('far_horse_body', f_body),
        ('near_horse_body', n_body), ('near_legs', n_fl_up), ('far_legs+heads', f_head),
    ]):
        cx, cy = (idx % 3) * w, (idx // 3) * h
        lpanel.alpha_composite(lyr, (cx, cy))
        if lbl == 'wheels+lantern':
            lpanel.alpha_composite(front_wheel, (cx, cy))
            lpanel.alpha_composite(far_wheel, (cx, cy))
            lpanel.alpha_composite(lantern_lyr, (cx, cy))
        elif lbl == 'near_legs':
            for sub in (n_fl_lo, n_fr_up, n_fr_lo, n_hl_up, n_hl_lo, n_hr_up, n_hr_lo):
                lpanel.alpha_composite(sub, (cx, cy))
        elif lbl == 'far_legs+heads':
            for sub in (n_head, f_fl_up, f_fl_lo, f_fr_up, f_fr_lo, n_tail, f_tail):
                lpanel.alpha_composite(sub, (cx, cy))
        ldr.text((cx + 8, cy + 8), lbl, fill=(255, 255, 0))
    lpanel.convert('RGB').save(RAW / 'qc_mwagon_layers.jpg', quality=92)

    # =========================================================================
    # 2. SHEET GEOMETRY (exact match to mobile.js 6x4 motion sheet: pad=0.125!)
    # =========================================================================
    out_w = 272
    out_h = round(h * (out_w / w) / 4.0) * 4
    px = round(out_w * 0.125)
    py = round(out_h * 0.125)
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

    def place_iso_wheel(layer: Image.Image, spec, dest_shift, theta: float) -> Image.Image:
        """Rotate a 3/4 isometric elliptical wheel cleanly in its exact perspective plane:
        dest_src = c_dst + M * R(theta) * M^-1 * (src - c_src), so spokes NEVER wobble!"""
        cx_p, cy_p, rx_p, ry_p, tilt_deg = spec
        c_src = np.array([cx_p * w / 100.0, cy_p * h / 100.0], dtype=float)
        c_dst = c_src + np.asarray(dest_shift, dtype=float)
        rx = rx_p * w / 100.0
        ry = ry_p * h / 100.0
        Rt = rot2(np.deg2rad(tilt_deg))
        M = Rt @ np.diag([rx, ry])
        Minv = np.diag([1.0 / rx, 1.0 / ry]) @ Rt.T
        # Forward in src coords is F = M @ R(theta) @ Minv; inverse is M @ R(-theta) @ Minv!
        F_inv = M @ rot2(-theta) @ Minv
        inv = F_inv @ np.diag(1.0 / scale)
        off = c_src - inv @ (origin + c_dst * scale)
        mat = np.column_stack((inv, off)).ravel()
        return layer.convert('RGBa').transform(
            (fw, fh), Image.Transform.AFFINE, mat, Image.Resampling.BICUBIC
        ).convert('RGBA')

    def place_horse_leg(out, up_im, lo_im, top_p, mid_p, body_shift, body_tilt, pelvis, swing_up, swing_lo):
        Rt = rot2(body_tilt)
        top_now = (pelvis + body_shift) + Rt @ (top_p - pelvis)
        a_up = body_tilt + swing_up
        mid_now = top_now + rot2(a_up) @ (mid_p - top_p)
        a_lo = a_up + swing_lo
        out.alpha_composite(place_rigid(up_im, top_p, top_now, a_up))
        out.alpha_composite(place_rigid(lo_im, mid_p, mid_now, a_lo))

    # =========================================================================
    # 3. RENDER 24-FRAME SEAMLESS GALLOPING DESTRIERS + ROLLING WAR-WAGON SHEET!
    # =========================================================================
    sheet = Image.new('RGBA', (6 * fw, 4 * fh), (0, 0, 0, 0))
    wagon_piv = pt((74.0, 56.0))

    for f in range(24):
        ph = f / 24.0
        a = TAU * ph
        # Staggered independent horse canter/trot phase (+0.38 for background Ringwraith destrier!)
        a_far = TAU * ((ph + 0.38) % 1.0)

        out = Image.new('RGBA', (fw, fh), (0, 0, 0, 0))

        # --- 1. Far Background Wheel (spinning CCW = rolling LEFT!) ---
        w_bob = np.array([0.0, 1.35 * sin(2.0 * a + 0.4)]) * (h / 100.0)
        w_pitch = np.deg2rad(0.55 * cos(2.0 * a + 0.4))
        theta_rear = -TAU * (ph * 0.25)   # 90 deg = exact 2-spoke pitch seamless loop!
        theta_front = -TAU * (ph * 0.375) # 135 deg = exact 3-spoke pitch seamless loop (smaller wheel spins faster!)
        out.alpha_composite(place_iso_wheel(far_wheel, far_w_spec, w_bob * 0.4, theta_front))

        # --- 2. Far Background Ringwraith Black Destrier ---
        f_bob = np.array([0.4 * sin(a_far), -1.75 * cos(a_far) + 0.8]) * (h / 100.0)
        f_tilt = np.deg2rad(2.2 * sin(a_far))
        f_Rt = rot2(f_tilt)
        # Far destrier tail & legs
        f_tail_now = (f_pelvis + f_bob) + f_Rt @ (f_tail_piv - f_pelvis)
        out.alpha_composite(place_rigid(f_tail, f_tail_piv, f_tail_now, f_tilt + np.deg2rad(10.0 * sin(a_far - 0.8))))
        # Far-foreleg (extended stride) & Near-foreleg (counter-phase bent lift)
        place_horse_leg(
            out, f_fl_up, f_fl_lo, f_fl_top, f_fl_mid, f_bob, f_tilt, f_pelvis,
            np.deg2rad(18.0 * sin(a_far)),
            np.deg2rad(-16.0 * max(0.0, cos(a_far)) + 6.0 * sin(a_far))
        )
        place_horse_leg(
            out, f_fr_up, f_fr_lo, f_fr_top, f_fr_mid, f_bob, f_tilt, f_pelvis,
            np.deg2rad(-18.0 * sin(a_far + 0.45)),
            np.deg2rad(18.0 * max(0.0, -cos(a_far + 0.45)) - 8.0 * sin(a_far + 0.45))
        )
        out.alpha_composite(place_rigid(f_body, f_pelvis, f_pelvis + f_bob, f_tilt))
        f_hd_now = (f_pelvis + f_bob) + f_Rt @ (f_head_piv - f_pelvis)
        out.alpha_composite(place_rigid(f_head, f_head_piv, f_hd_now, f_tilt + np.deg2rad(-5.5 * cos(a_far - 0.4))))

        # --- 3. Near Foreground Ringwraith Black Destrier ---
        n_bob = np.array([0.4 * sin(a), -1.85 * cos(a) + 0.8]) * (h / 100.0)
        n_tilt = np.deg2rad(2.4 * sin(a))
        n_Rt = rot2(n_tilt)
        # Far-side legs drawn BEHIND barrel
        place_horse_leg(
            out, n_fl_up, n_fl_lo, n_fl_top, n_fl_mid, n_bob, n_tilt, n_pelvis,
            np.deg2rad(19.0 * sin(a)),
            np.deg2rad(-18.0 * max(0.0, cos(a)) + 5.0 * sin(a))
        )
        place_horse_leg(
            out, n_hl_up, n_hl_lo, n_hl_top, n_hl_mid, n_bob, n_tilt, n_pelvis,
            np.deg2rad(-17.0 * sin(a + 0.7)),
            np.deg2rad(16.0 * max(0.0, cos(a + 0.7)) - 6.0 * sin(a + 0.7))
        )
        n_tail_now = (n_pelvis + n_bob) + n_Rt @ (n_tail_piv - n_pelvis)
        out.alpha_composite(place_rigid(n_tail, n_tail_piv, n_tail_now, n_tilt + np.deg2rad(11.0 * sin(a - 0.9))))
        out.alpha_composite(place_rigid(n_body, n_pelvis, n_pelvis + n_bob, n_tilt))
        # Near-side legs drawn IN FRONT of barrel
        place_horse_leg(
            out, n_fr_up, n_fr_lo, n_fr_top, n_fr_mid, n_bob, n_tilt, n_pelvis,
            np.deg2rad(-19.0 * sin(a + 0.50)),
            np.deg2rad(19.0 * max(0.0, -cos(a + 0.50)) - 7.0 * sin(a + 0.50))
        )
        place_horse_leg(
            out, n_hr_up, n_hr_lo, n_hr_top, n_hr_mid, n_bob, n_tilt, n_pelvis,
            np.deg2rad(18.0 * sin(a + 0.25)),
            np.deg2rad(-15.0 * max(0.0, -cos(a + 0.25)) + 6.0 * sin(a + 0.25))
        )
        n_hd_now = (n_pelvis + n_bob) + n_Rt @ (n_head_piv - n_pelvis)
        out.alpha_composite(place_rigid(n_head, n_head_piv, n_hd_now, n_tilt + np.deg2rad(-6.0 * cos(a - 0.35))))

        # --- 4. Spiked Mordor War Supply Wagon Chassis + Swinging Brazier Lantern ---
        out.alpha_composite(place_rigid(wagon_body, wagon_piv, wagon_piv + w_bob, w_pitch))
        lan_now = (wagon_piv + w_bob) + rot2(w_pitch) @ (lantern_piv - wagon_piv)
        lan_swing = np.deg2rad(8.5 * sin(a - 0.7) + 2.5 * sin(2.0 * a))
        out.alpha_composite(place_rigid(lantern_lyr, lantern_piv, lan_now, w_pitch + lan_swing))

        # --- 5. Two Large Near-Side Elliptical Rolling Spoked Wheels (rock-solid on ground!) ---
        out.alpha_composite(place_iso_wheel(front_wheel, front_w_spec, w_bob * 0.25, theta_front))
        out.alpha_composite(place_iso_wheel(rear_wheel, rear_w_spec, w_bob * 0.25, theta_rear))

        sheet.paste(out, ((f % 6) * fw, (f // 6) * fh))

    sheet_path = GAME / 'motion_mordor_wagon.webp'
    sheet.save(sheet_path, quality=88, method=6)
    print(f'Saved {sheet_path} ({sheet.width}x{sheet.height}, 24 frames, {sheet_path.stat().st_size // 1024} KB)')

    # Save crisp 8-frame QC contact strip
    indices = [0, 3, 6, 9, 12, 15, 18, 21]
    bg = Image.new('RGBA', (4 * fw, 2 * fh), (82, 90, 56, 255))
    dr = ImageDraw.Draw(bg)
    for i, fi in enumerate(indices):
        fr = sheet.crop(((fi % 6) * fw, (fi // 6) * fh, (fi % 6 + 1) * fw, (fi // 6 + 1) * fh))
        cx, cy = (i % 4) * fw, (i // 4) * fh
        bg.alpha_composite(fr, (cx, cy))
        dr.text((cx + 8, cy + 8), f'F{fi}', fill=(255, 255, 0))
    bg.convert('RGB').save(RAW / 'qc_mwagon_anim.jpg', quality=93)
    print('Saved qc_mwagon_layers.jpg & qc_mwagon_anim.jpg!')


if __name__ == '__main__':
    build_mordor_wagon()
