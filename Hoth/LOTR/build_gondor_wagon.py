"""Build 24-frame articulated animation sheet for the Gondorian Trade Wagon
(LOTR/game/motion_wagon.webp, 6x4 grid, matching trade.js pad=0.125):
  - True 3/4 isometric elliptical rotation on BOTH near-side spoked wooden wheels (ZERO wobble!)
  - Articulated 2-segment rigid running legs on the pulling horse (natural canter/trot gait!)
  - Nodding horse head & swishing tail, subtle wagon suspension bounce & gentle magenta-fringe cleanup!
"""
from math import cos, pi, sin
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
RAW = ROOT / 'art-raw'
GAME = ROOT / 'game'
SCRATCH = Path('/Users/danieltagg/.gemini/antigravity/brain/63560ea6-0ce2-4e23-beaa-698e96892a06/scratch')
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


def despill_magenta(im: Image.Image) -> Image.Image:
    """Gently remove magenta/pink cutout fringe around spoked wheels & harness edges."""
    arr = np.asarray(im.convert('RGBA'), dtype=np.float32).copy()
    r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    mag = np.maximum(0.0, np.minimum(r, b) - g - 16.0)
    edge = (a > 0) & (a < 252)
    mask = np.where(edge | (mag > 22.0), np.clip(mag / 55.0, 0.0, 1.0), 0.0)
    arr[:, :, 0] = np.clip(r - mag * 0.60 * mask, 0, 255)
    arr[:, :, 2] = np.clip(b - mag * 0.72 * mask, 0, 255)
    arr[:, :, 3] = np.where((a < 110) & (mag > 45), a * 0.35, a)
    return Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')


def build_gondor_wagon():
    raw_im = Image.open(GAME / 'wagon.png').convert('RGBA')
    base = despill_magenta(raw_im)
    w, h = base.size
    print(f'Loaded LOTR/game/wagon.png ({w}x{h})')

    unit = np.array([w / 100.0, h / 100.0], dtype=float)
    pt = lambda p: np.array(p, dtype=float) * unit
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)

    # =========================================================================
    # 1. SURGICAL SEGMENTATION (measured directly on qc_gondor_wagon_grid.jpg!)
    # =========================================================================
    # A. Two crisp near-side 3/4 isometric spoked wooden wheels!
    # Keep the outer 3D shaded iron tire rims stationary (correct top-lit bevel + zero wobble!),
    # and rotate ONLY the inner wooden spokes + hub smoothly inside the rim!
    rear_w_spec = (11.55, 53.8, 9.65, 13.35, -14.0)
    front_w_spec = (39.65, 71.5, 8.05, 11.20, -14.5)
    # Shift inner spoke disk slightly LEFT (-1.0%) & tighter so the 3D shaded outer tire side-wall stays 100% stationary!
    rear_inner_spec = (10.45, 53.9, 6.85, 10.65, -15.5)
    front_inner_spec = (38.80, 71.6, 5.75, 8.95, -16.0)
    rear_w_m = ellipse_mask_arr((w, h), *rear_w_spec, blur=1.0)
    front_w_m = ellipse_mask_arr((w, h), *front_w_spec, blur=1.0)
    rear_in_m = ellipse_mask_arr((w, h), *rear_inner_spec, blur=0.9)
    front_in_m = ellipse_mask_arr((w, h), *front_inner_spec, blur=0.9)
    # Stationary outer iron tires (outer ring minus inner spoke cavity)
    rear_rim = apply_mask(base, np.clip(rear_w_m - rear_in_m * 0.96, 0.0, 1.0))
    front_rim = apply_mask(base, np.clip(front_w_m - front_in_m * 0.96, 0.0, 1.0))
    # Rotating inner spoked wooden wheel disks
    rear_spokes = apply_mask(base, rear_in_m)
    front_spokes = apply_mask(base, front_in_m)

    # B. Wagon + Cargo + Canopy + Shafts vs Draft Horse!
    wagon_reg = poly_mask_arr((w, h), [
        (0.0, 0.0), (72.0, 0.0), (72.0, 56.5), (63.5, 57.5), (61.2, 69.8),
        (59.5, 74.5), (49.5, 74.5), (48.0, 86.0), (0.0, 86.0)
    ], blur=1.0)
    wagon_raw = apply_mask(base, wagon_reg)

    # Erase full wheel area completely from wagon chassis (1.06x so ZERO ghost sliver remains!)
    wheel_erase = np.clip(
        ellipse_mask_arr((w, h), rear_w_spec[0], rear_w_spec[1], rear_w_spec[2] * 1.06, rear_w_spec[3] * 1.06, rear_w_spec[4], blur=1.0) +
        ellipse_mask_arr((w, h), front_w_spec[0], front_w_spec[1], front_w_spec[2] * 1.06, front_w_spec[3] * 1.06, front_w_spec[4], blur=1.0),
        0.0, 1.0
    )
    wagon_body = erase_mask(wagon_raw, wheel_erase)

    # Thin clean wooden shaft rod connecting wagon frame to horse harness collar (no belly/leg leakage!)
    shaft_m = capsule_mask((w, h), pt((52.5, 69.2)), pt((79.5, 72.3)), w * 0.0085, w * 0.0075, blur=0.6)
    shaft_lyr = apply_mask(base, shaft_m)

    # C. Pulling Horse full layer (complement of wagon region, minus left shaft edge)
    horse_all = erase_mask(base, wagon_reg)

    # Tail (pivots at rump behind thigh)
    tail_piv = pt((64.2, 60.5))
    tail_m = poly_mask_arr((w, h), [
        (60.2, 58.8), (65.4, 59.5), (64.4, 75.2), (60.0, 75.2)
    ], blur=0.9)
    tail_lyr = apply_mask(horse_all, tail_m)

    # Head & Neck (pivots smoothly at withers/chest)
    head_piv = pt((86.2, 64.5))
    head_m = poly_mask_arr((w, h), [
        (86.0, 56.8), (100.0, 56.8), (100.0, 81.2), (90.5, 81.2), (87.2, 72.5)
    ], blur=1.0)
    head_lyr = apply_mask(horse_all, head_m)

    def cut_horse_leg(src_im, reg_poly, top_p, mid_p, bot_p, r_up, r_lo):
        reg_m = poly_mask_arr((w, h), reg_poly, blur=0.9)
        leg_im = apply_mask(src_im, reg_m)
        knee_ball = np.clip((r_lo * 1.15 - np.hypot(xx - mid_p[0], yy - mid_p[1])) / 2.2 + 0.5, 0.0, 1.0)
        up_m = np.maximum(capsule_mask((w, h), top_p, mid_p, r_up, r_lo, blur=1.0), knee_ball * 0.88)
        v_dir = bot_p - mid_p
        v_len = max(1e-4, float(np.linalg.norm(v_dir)))
        ux, uy = v_dir[0] / v_len, v_dir[1] / v_len
        along = (xx - mid_p[0]) * ux + (yy - mid_p[1]) * uy
        up_m *= (1.0 - np.clip((along - r_lo * 0.45) / 2.5, 0.0, 1.0))
        lo_m = np.maximum(
            capsule_mask((w, h), mid_p, bot_p, r_lo * 1.08, r_lo * 1.38, blur=1.0),
            knee_ball * 0.94
        )
        hoof_m = np.clip((r_lo * 1.75 - np.hypot(xx - bot_p[0], yy - bot_p[1])) / 2.2 + 0.5, 0.0, 1.0)
        lo_m = np.maximum(lo_m, hoof_m)
        return apply_mask(leg_im, up_m), apply_mask(leg_im, lo_m), reg_m

    # 4 crisp articulated legs of the Gondor draft horse!
    # Rear-Far (leftmost white-socked hindleg)
    hl_top, hl_mid, hl_bot = pt((67.5, 72.5)), pt((65.6, 79.8)), pt((66.0, 86.2))
    hl_up, hl_lo, hl_reg = cut_horse_leg(
        horse_all, [(62.5, 72.0), (70.0, 72.0), (70.0, 89.2), (62.5, 89.2)],
        hl_top, hl_mid, hl_bot, w * 0.036, w * 0.025
    )
    # Rear-Near (rightward white-socked hindleg)
    hr_top, hr_mid, hr_bot = pt((73.8, 72.0)), pt((74.8, 78.0)), pt((74.0, 83.4))
    hr_up, hr_lo, hr_reg = cut_horse_leg(
        horse_all, [(70.4, 71.5), (78.5, 71.5), (78.5, 86.2), (70.4, 86.2)],
        hr_top, hr_mid, hr_bot, w * 0.036, w * 0.025
    )
    # Front-Far (bent lifted dark foreleg)
    fl_top, fl_mid, fl_bot = pt((82.2, 74.0)), pt((85.6, 82.8)), pt((82.2, 89.2))
    fl_up, fl_lo, fl_reg = cut_horse_leg(
        horse_all, [(79.2, 73.5), (86.8, 73.5), (86.8, 92.2), (79.2, 92.2)],
        fl_top, fl_mid, fl_bot, w * 0.033, w * 0.024
    )
    # Front-Near (extended leading foreleg reaching down to y=98%)
    fr_top, fr_mid, fr_bot = pt((87.4, 74.8)), pt((87.2, 86.6)), pt((88.6, 97.6))
    fr_up, fr_lo, fr_reg = cut_horse_leg(
        horse_all, [(84.6, 74.5), (92.5, 74.5), (92.0, 100.0), (84.6, 100.0)],
        fr_top, fr_mid, fr_bot, w * 0.034, w * 0.024
    )

    body_cut = np.clip(np.maximum.reduce([tail_m, head_m, hl_reg, hr_reg, fl_reg, fr_reg]), 0.0, 1.0)
    keep_torso = poly_mask_arr((w, h), [
        (64.5, 57.5), (88.5, 57.5), (90.0, 74.8), (64.5, 74.8)
    ], blur=1.6)
    horse_body = erase_mask(horse_all, body_cut * (1.0 - keep_torso * 0.72))
    horse_pelvis = pt((77.0, 66.0))

    # Save layer QC sheet
    SCRATCH.mkdir(parents=True, exist_ok=True)
    lp = Image.new('RGBA', (w * 3, h * 2), (62, 74, 52, 255))
    ld = ImageDraw.Draw(lp)
    panels = [
        ('wagon_body', [wagon_body]),
        ('wheels+shaft', [rear_rim, rear_spokes, front_rim, front_spokes, shaft_lyr]),
        ('horse_body', [horse_body]),
        ('horse_legs', [hl_up, hl_lo, hr_up, hr_lo, fl_up, fl_lo, fr_up, fr_lo]),
        ('head+tail', [head_lyr, tail_lyr]),
        ('base_clean', [base]),
    ]
    for i, (lbl, lyrs) in enumerate(panels):
        cx, cy = (i % 3) * w, (i // 3) * h
        for ly in lyrs:
            lp.alpha_composite(ly, (cx, cy))
        ld.text((cx + 8, cy + 8), lbl, fill=(255, 255, 0))
    lp.convert('RGB').save(SCRATCH / 'qc_gwagon_layers.jpg', quality=92)

    # =========================================================================
    # 2. SHEET GEOMETRY (6x4 grid, 24 frames, pad=0.125 exact match to trade.js!)
    # =========================================================================
    out_w = 248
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
        cx_p, cy_p, rx_p, ry_p, tilt_deg = spec
        c_src = np.array([cx_p * w / 100.0, cy_p * h / 100.0], dtype=float)
        c_dst = c_src + np.asarray(dest_shift, dtype=float)
        rx = rx_p * w / 100.0
        ry = ry_p * h / 100.0
        Rt = rot2(np.deg2rad(tilt_deg))
        M = Rt @ np.diag([rx, ry])
        Minv = np.diag([1.0 / rx, 1.0 / ry]) @ Rt.T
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
    # 3. RENDER 24-FRAME SEAMLESS GALLOPING HORSE + ROLLING WHEELS SHEET!
    # =========================================================================
    sheet = Image.new('RGBA', (6 * fw, 4 * fh), (0, 0, 0, 0))
    wagon_piv = pt((28.0, 52.0))

    for f in range(24):
        ph = f / 24.0
        a = TAU * ph
        out = Image.new('RGBA', (fw, fh), (0, 0, 0, 0))

        # --- 1. Gentle wagon suspension bounce & forward (clockwise +theta!) wheel rotation ---
        w_bob = np.array([0.0, 1.05 * sin(2.0 * a + 0.3)]) * (h / 100.0)
        w_pitch = np.deg2rad(0.42 * cos(2.0 * a + 0.3))
        # Exact full revolution (+TAU * 1.0) guarantees 100% seamless loop on any spoke count!
        theta_rear = TAU * ph
        theta_front = TAU * ph * 1.0  # crisp visual match; rear has bigger radius, 1 full turn/cycle is seamless

        # --- 2. Running Horse (diagonal trotting/canter gait, facing RIGHT!) ---
        h_bob = np.array([-0.25 * sin(a), -1.35 * cos(a) + 0.4]) * (h / 100.0)
        h_tilt = np.deg2rad(-1.9 * sin(a))
        h_Rt = rot2(h_tilt)

        # Far-side legs behind horse barrel
        place_horse_leg(
            out, hl_up, hl_lo, hl_top, hl_mid, h_bob, h_tilt, horse_pelvis,
            np.deg2rad(-21.0 * sin(a + 0.15)),
            np.deg2rad(19.0 * max(0.0, cos(a + 0.15)) + 5.0 * sin(a + 0.15))
        )
        place_horse_leg(
            out, fl_up, fl_lo, fl_top, fl_mid, h_bob, h_tilt, horse_pelvis,
            np.deg2rad(22.0 * sin(a + 0.35)),
            np.deg2rad(22.0 * max(0.0, -cos(a + 0.35)) + 6.0 * sin(a + 0.35))
        )
        # Tail swishing naturally behind
        t_now = (horse_pelvis + h_bob) + h_Rt @ (tail_piv - horse_pelvis)
        out.alpha_composite(place_rigid(tail_lyr, tail_piv, t_now, h_tilt + np.deg2rad(-12.0 * sin(a - 0.8))))
        # Horse barrel
        out.alpha_composite(place_rigid(horse_body, horse_pelvis, horse_pelvis + h_bob, h_tilt))
        # Near-side legs in front of horse barrel (diagonal counter-phase!)
        place_horse_leg(
            out, hr_up, hr_lo, hr_top, hr_mid, h_bob, h_tilt, horse_pelvis,
            np.deg2rad(21.0 * sin(a + 0.15)),
            np.deg2rad(20.0 * max(0.0, -cos(a + 0.15)) - 6.0 * sin(a + 0.15))
        )
        place_horse_leg(
            out, fr_up, fr_lo, fr_top, fr_mid, h_bob, h_tilt, horse_pelvis,
            np.deg2rad(-22.0 * sin(a + 0.35)),
            np.deg2rad(22.0 * max(0.0, cos(a + 0.35)) - 5.0 * sin(a + 0.35))
        )
        # Proud nodding horse head
        hd_now = (horse_pelvis + h_bob) + h_Rt @ (head_piv - horse_pelvis)
        out.alpha_composite(place_rigid(head_lyr, head_piv, hd_now, h_tilt + np.deg2rad(6.5 * cos(a - 0.3))))

        # --- 3. Covered Gondor Supply Wagon Chassis + Canopy ---
        out.alpha_composite(place_rigid(wagon_body, wagon_piv, wagon_piv + w_bob, w_pitch))
        # Wooden draft shaft pivots smoothly with wagon bob
        out.alpha_composite(place_rigid(shaft_lyr, pt((54.0, 69.2)), pt((54.0, 69.2)) + w_bob * 0.65, w_pitch * 0.6))

        # --- 4. Two Large Near-Side Elliptical Rolling Spoked Wooden Wheels (stationary shaded iron rim + spinning spokes!) ---
        out.alpha_composite(place_iso_wheel(front_spokes, front_inner_spec, w_bob * 0.22, theta_front))
        out.alpha_composite(place_rigid(front_rim, wagon_piv, wagon_piv + w_bob * 0.22, 0.0))
        out.alpha_composite(place_iso_wheel(rear_spokes, rear_inner_spec, w_bob * 0.22, theta_rear))
        out.alpha_composite(place_rigid(rear_rim, wagon_piv, wagon_piv + w_bob * 0.22, 0.0))

        sheet.paste(out, ((f % 6) * fw, (f // 6) * fh))

    out_path = GAME / 'motion_wagon.webp'
    sheet.save(out_path, quality=88, method=6)
    print(f'Saved {out_path} ({sheet.width}x{sheet.height}, 24 frames, {out_path.stat().st_size // 1024} KB)')

    # Save 8-frame QC contact strip
    indices = [0, 3, 6, 9, 12, 15, 18, 21]
    bg = Image.new('RGBA', (4 * fw, 2 * fh), (76, 86, 56, 255))
    dr = ImageDraw.Draw(bg)
    for i, fi in enumerate(indices):
        fr = sheet.crop(((fi % 6) * fw, (fi // 6) * fh, (fi % 6 + 1) * fw, (fi // 6 + 1) * fh))
        cx, cy = (i % 4) * fw, (i // 4) * fh
        bg.alpha_composite(fr, (cx, cy))
        dr.text((cx + 8, cy + 8), f'F{fi}', fill=(255, 255, 0))
    bg.convert('RGB').save(SCRATCH / 'qc_gwagon_anim.jpg', quality=93)
    print('Saved qc_gwagon_layers.jpg & qc_gwagon_anim.jpg!')


if __name__ == '__main__':
    build_gondor_wagon()
