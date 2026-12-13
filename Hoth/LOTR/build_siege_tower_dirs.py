"""Process the W (West), NW (North-West), and N (North) Mordor Siege Tower sprites into:
  - LOTR/game/45_w.png,  45_w_open.png,  motion_45_w.webp
  - LOTR/game/45_nw.png, 45_nw_open.png, motion_45_nw.webp
  - LOTR/game/45_n.png,  45_n_open.png,  motion_45_n.webp
  - LOTR/art-raw/qc_siege_tower_dirs.jpg (visual QC of closed, open doorway & motion frames for all 3 angles!)
"""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
GAME_DIR = ROOT / 'game'
RAW_DIR = ROOT / 'art-raw'

SOURCES = {
    'w':  Path('/Users/danieltagg/.gemini/antigravity/brain/63560ea6-0ce2-4e23-beaa-698e96892a06/siege_tower_west_profile_v2_1797198578096.jpg'),
    'nw': Path('/Users/danieltagg/.gemini/antigravity/brain/63560ea6-0ce2-4e23-beaa-698e96892a06/siege_tower_nw_1797198554494.jpg'),
    'n':  Path('/Users/danieltagg/.gemini/antigravity/brain/63560ea6-0ce2-4e23-beaa-698e96892a06/mordor_siege_tower_north_v3_1797198608684.jpg'),
}


def chroma_key_magenta(im_rgb):
    arr = np.asarray(im_rgb.convert('RGB'), dtype=np.float32)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    rb_min = np.minimum(r, b)
    mag_excess = rb_min - g
    rb_diff = np.abs(r - b)
    key = np.clip((mag_excess - 38.0) / 72.0, 0.0, 1.0) * np.clip((110.0 - rb_diff) / 65.0, 0.0, 1.0)
    alpha = np.clip(1.0 - key, 0.0, 1.0)
    alpha = np.where(alpha < 0.06, 0.0, np.where(alpha > 0.92, 1.0, alpha))

    edge = (alpha > 0.01) & (alpha < 0.99)
    spill = np.maximum(0.0, np.minimum(r, b) - g - 12.0) * np.clip((120.0 - rb_diff) / 65.0, 0.0, 1.0)
    decont = np.where(edge | (mag_excess > 18.0), spill, 0.0)
    r2 = np.clip(r - decont * 0.92, 0, 255)
    b2 = np.clip(b - decont * 0.95, 0, 255)
    g2 = np.clip(g + decont * 0.08, 0, 255)
    out = np.stack([r2, g2, b2, alpha * 255.0], axis=-1)
    return Image.fromarray(np.uint8(np.clip(out, 0, 255)), 'RGBA')


def rotate_elliptical_wheel(arr, cx, cy, rx, ry, angle_rad):
    H, W = arr.shape[:2]
    x0 = max(0, int(cx - rx - 3))
    y0 = max(0, int(cy - ry - 3))
    x1 = min(W, int(cx + rx + 4))
    y1 = min(H, int(cy + ry + 4))
    if x1 <= x0 or y1 <= y0:
        return arr
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    ux = (xx - cx) / rx
    uy = (yy - cy) / ry
    r2 = ux * ux + uy * uy
    if not np.any(r2 <= 0.94):
        return arr
    w_m = np.clip((0.94 - r2) / 0.14, 0.0, 1.0)
    c, s = math.cos(-angle_rad), math.sin(-angle_rad)
    sx = cx + (ux * c - uy * s) * rx
    sy = cy + (ux * s + uy * c) * ry
    ix0 = np.clip(np.floor(sx).astype(np.int32), 0, W - 2)
    iy0 = np.clip(np.floor(sy).astype(np.int32), 0, H - 2)
    fx = (sx - ix0).astype(np.float32)
    fy = (sy - iy0).astype(np.float32)
    sampled = (
        arr[iy0, ix0] * ((1 - fx) * (1 - fy))[:, :, None] +
        arr[iy0, ix0 + 1] * (fx * (1 - fy))[:, :, None] +
        arr[iy0 + 1, ix0] * ((1 - fx) * fy)[:, :, None] +
        arr[iy0 + 1, ix0 + 1] * (fx * fy)[:, :, None]
    )
    out = arr.copy()
    sub = out[y0:y1, x0:x1]
    wm3 = (w_m * (sub[:, :, 3] > 200))[:, :, None]
    out[y0:y1, x0:x1] = sampled * wm3 + sub * (1.0 - wm3)
    return out


def make_open_w(rgba):
    """Remove the raised spiked drawbridge & loose front pulley ropes on the LEFT edge of the West-facing tower."""
    arr = np.asarray(rgba, dtype=np.float32).copy()
    H, W = arr.shape[:2]
    m = Image.new('L', (W, H), 0)
    dr = ImageDraw.Draw(m)
    # Raised spiked drawbridge slab sticking out on the left (x=150..260, y=155..545)
    dr.polygon([(148, 152), (202, 152), (266, 412), (262, 545), (232, 545), (148, 325)], fill=255)
    # Hanging vertical drop-ropes & curved slack ropes tied to the raised drawbridge
    dr.polygon([(188, 92), (218, 92), (218, 285), (188, 285)], fill=255)
    dr.polygon([(192, 248), (274, 248), (274, 368), (192, 368)], fill=255)
    # Protect crane gallows arm & pulleys (y <= 198, x >= 198) and main left vertical post (x >= 260)!
    dr.polygon([(194, 34), (320, 34), (320, 196), (258, 196), (258, 560), (320, 560), (320, 990), (262, 990), (262, 196), (194, 196)], fill=0)
    # Also keep pulley wheel right at (216, 178) & (216, 86) intact!
    dr.ellipse([198, 68, 234, 108], fill=0)
    dr.ellipse([200, 160, 236, 200], fill=0)
    km = np.asarray(m.filter(ImageFilter.GaussianBlur(radius=0.8)), dtype=np.float32) / 255.0
    arr[:, :, 3] *= (1.0 - km)
    return Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')


def make_open_nw(rgba):
    """Remove the raised spiked drawbridge on the FAR UP-LEFT front edge of the North-West tower, cleanly revealing
    the open assault deck doorway between the twin crane gallows!"""
    orig = np.asarray(rgba, dtype=np.float32)
    arr = orig.copy()
    H, W = arr.shape[:2]
    m = Image.new('L', (W, H), 0)
    dr = ImageDraw.Draw(m)
    # Left overhanging part of raised drawbridge (left of near-left crane post)
    dr.polygon([(192, 170), (282, 170), (282, 460), (242, 460), (192, 260)], fill=255)
    # Middle raised spiked drawbridge section between the two crane gallows posts
    dr.polygon([(298, 130), (390, 130), (412, 255), (308, 285)], fill=255)
    # Hanging vertical drop ropes from the two crane pulleys down to the raised drawbridge
    dr.polygon([(226, 145), (270, 145), (270, 260), (226, 260)], fill=255)
    dr.polygon([(344, 78), (382, 78), (382, 235), (344, 235)], fill=255)
    # Protect near-left crane gallows post (x=276..316, y=106..475) and far-right crane gallows post (x=408..452, y=34..252)
    dr.polygon([(274, 104), (314, 104), (314, 480), (274, 480)], fill=0)
    dr.polygon([(350, 32), (456, 32), (456, 254), (404, 254), (404, 102), (350, 102)], fill=0)
    # Protect top walkway floor deck & near parapet rail below (y >= 265, x >= 310)
    dr.polygon([(310, 272), (590, 225), (590, 420), (310, 420)], fill=0)
    km = np.asarray(m.filter(ImageFilter.GaussianBlur(radius=0.8)), dtype=np.float32) / 255.0
    arr[:, :, 3] *= (1.0 - km)
    return Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')


def make_open_n(rgba):
    """Remove the raised spiked drawbridge across the FAR TOP (north) edge of the North-facing tower."""
    arr = np.asarray(rgba, dtype=np.float32).copy()
    H, W = arr.shape[:2]
    m = Image.new('L', (W, H), 0)
    dr = ImageDraw.Draw(m)
    # Raised spiked top wall panel between the two symmetric crane gallows posts (x=318..524, y=98..198)
    dr.polygon([(320, 98), (522, 98), (522, 198), (320, 198)], fill=255)
    # Keep left and right vertical crane posts completely intact!
    dr.rectangle([280, 34, 324, 260], fill=0)
    dr.rectangle([518, 34, 565, 260], fill=0)
    km = np.asarray(m.filter(ImageFilter.GaussianBlur(radius=0.8)), dtype=np.float32) / 255.0
    arr[:, :, 3] *= (1.0 - km)
    return Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')


def build_motion_frame(base_rgba, phase, cfg):
    """Rigid-body wheel rotation + alternating Troll leg stride + subtle chassis rumble (zero squishing!)."""
    W, H = base_rgba.size
    rad = phase * 2.0 * math.pi
    arr = np.asarray(base_rgba, dtype=np.float32)
    x0, y0, x1, y1 = cfg['box']
    sx = W / float(x1 - x0)
    sy = H / float(y1 - y0)

    def cxy(ox, oy):
        return (ox - x0) * sx, (oy - y0) * sy

    for wx, wy, wrx, wry, sign in cfg['wheels']:
        cx, cy = cxy(wx, wy)
        arr = rotate_elliptical_wheel(arr, cx, cy, wrx * sx, wry * sy, sign * rad)

    def articulate_leg(src_arr, poly_orig, hip_orig, ang_deg, dx_orig=0.0, dy_orig=0.0):
        m_leg = Image.new('L', (W, H), 0)
        ImageDraw.Draw(m_leg).polygon([cxy(px, py) for px, py in poly_orig], fill=255)
        lm = np.asarray(m_leg.filter(ImageFilter.GaussianBlur(radius=0.9)), dtype=np.float32) / 255.0
        leg_rgba = src_arr.copy()
        leg_rgba[:, :, 3] *= lm
        leg_im = Image.fromarray(np.uint8(np.clip(leg_rgba, 0, 255)), 'RGBA')
        hx, hy = cxy(*hip_orig)
        rot = leg_im.rotate(ang_deg, resample=Image.Resampling.BICUBIC, center=(hx, hy))
        if abs(dx_orig) > 0.01 or abs(dy_orig) > 0.01:
            tmp = Image.new('RGBA', (W, H), (0, 0, 0, 0))
            tmp.alpha_composite(rot, (int(round(dx_orig * sx)), int(round(dy_orig * sy))))
            rot = tmp
        return rot, lm

    legs_out = []
    erase_m = np.zeros((H, W), dtype=np.float32)
    for leg in cfg['legs']:
        s_val = math.sin(rad + leg['ph'])
        ang = s_val * leg['amp']
        dy = max(0.0, -s_val) * leg.get('lift', -4.5)
        rot_l, lm = articulate_leg(arr, leg['poly'], leg['hip'], ang, dy_orig=dy)
        legs_out.append((rot_l, leg.get('heave', 0.3)))
        erase_m = np.clip(erase_m + lm, 0.0, 1.0)

    body_arr = arr.copy()
    body_arr[:, :, 3] *= (1.0 - erase_m)
    body_im = Image.fromarray(np.uint8(np.clip(body_arr, 0, 255)), 'RGBA')

    bob_y = int(round(math.sin(rad * 2.0) * (1.5 * sy)))
    heave_x = int(round(math.sin(rad) * (cfg.get('heave_x', 2.0) * sx)))
    heave_y = int(round(math.sin(rad) * (cfg.get('heave_y', 0.0) * sy)))

    canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for rot_l, hf in legs_out:
        canvas.alpha_composite(rot_l, (int(round(heave_x * hf)), bob_y + int(round(heave_y * hf))))
    canvas.alpha_composite(body_im, (0, bob_y))
    return canvas


CONFIGS = {
    'w': {
        'box': (152, 34, 974, 994),     # 822 x 960 -> aspect 0.856 -> 438 x 512
        'size': (438, 512),
        'cell': (224, 262),
        'open_fn': make_open_w,
        'wheels': [
            (279, 901, 56, 56, -1.0),
            (545, 899, 56, 56, -1.0),
        ],
        'legs': [
            {'poly': [(780, 830), (860, 830), (860, 940), (780, 940)], 'hip': (822, 834), 'ph': 0.0, 'amp': 11.5, 'lift': -4.5},
            {'poly': [(854, 840), (966, 840), (966, 988), (854, 988)], 'hip': (878, 846), 'ph': math.pi, 'amp': 11.5, 'lift': -4.5},
        ],
        'heave_x': 2.4, 'heave_y': 0.0,
    },
    'nw': {
        'box': (198, 30, 910, 1008),    # 712 x 978 -> aspect 0.728 -> 372 x 512
        'size': (372, 512),
        'cell': (192, 264),
        'open_fn': make_open_nw,
        'wheels': [
            (252, 774, 39, 48, -1.0),
            (446, 848, 40, 49, -1.0),
        ],
        'legs': [
            {'poly': [(738, 790), (812, 790), (812, 906), (738, 906)], 'hip': (780, 794), 'ph': 1.2, 'amp': 10.5, 'lift': -4.0},
            {'poly': [(812, 790), (898, 790), (898, 898), (812, 898)], 'hip': (834, 794), 'ph': 1.2 + math.pi, 'amp': 10.5, 'lift': -4.0},
            {'poly': [(646, 870), (748, 870), (748, 998), (646, 998)], 'hip': (700, 872), 'ph': 0.0, 'amp': 11.5, 'lift': -5.0},
        ],
        'heave_x': 1.8, 'heave_y': 1.0,
    },
    'n': {
        'box': (234, 36, 650, 1132),    # 416 x 1096 -> aspect 0.380 -> 212 x 560
        'size': (212, 560),
        'cell': (112, 296),
        'open_fn': make_open_n,
        'wheels': [],
        'legs': [
            {'poly': [(280, 982), (344, 982), (344, 1110), (280, 1110)], 'hip': (314, 986), 'ph': 0.0, 'amp': 7.5, 'lift': -9.0},
            {'poly': [(346, 982), (414, 982), (414, 1128), (346, 1128)], 'hip': (374, 986), 'ph': math.pi, 'amp': 7.5, 'lift': -9.0},
            {'poly': [(484, 972), (546, 972), (546, 1102), (484, 1102)], 'hip': (516, 976), 'ph': math.pi * 0.7, 'amp': 7.5, 'lift': -9.0},
            {'poly': [(548, 972), (620, 972), (620, 1120), (548, 1120)], 'hip': (580, 976), 'ph': math.pi * 1.7, 'amp': 7.5, 'lift': -9.0},
        ],
        'heave_x': 0.0, 'heave_y': 2.2,
    },
}


def build():
    qc_rows = []
    for key, cfg in CONFIGS.items():
        print(f'Processing Siege Tower direction "{key}"...')
        raw = Image.open(SOURCES[key]).convert('RGB')
        rgba = chroma_key_magenta(raw)
        rgba_open = cfg['open_fn'](rgba)

        box = cfg['box']
        closed_crop = rgba.crop(box)
        open_crop = rgba_open.crop(box)

        tw, th = cfg['size']
        closed_out = closed_crop.resize((tw, th), Image.Resampling.LANCZOS)
        open_out = open_crop.resize((tw, th), Image.Resampling.LANCZOS)
        closed_out.save(GAME_DIR / f'45_{key}.png', optimize=True)
        open_out.save(GAME_DIR / f'45_{key}_open.png', optimize=True)
        print(f'  Saved LOTR/game/45_{key}.png & 45_{key}_open.png ({tw}x{th})')

        cw, ch = cfg['cell']
        pad_x = int(round(cw * 0.125))
        pad_y = int(round(ch * 0.125))
        cell_w, cell_h = cw + 2 * pad_x, ch + 2 * pad_y
        sheet = Image.new('RGBA', (cell_w * 6, cell_h * 4), (0, 0, 0, 0))
        base_mid = closed_crop.resize((cw, ch), Image.Resampling.LANCZOS)

        qc_m = []
        for f in range(24):
            fr = build_motion_frame(base_mid, f / 24.0, cfg)
            gx, gy = (f % 6) * cell_w + pad_x, (f // 6) * cell_h + pad_y
            sheet.alpha_composite(fr, (gx, gy))
            if f in (0, 12):
                qc_m.append(fr)

        sheet.save(GAME_DIR / f'motion_45_{key}.webp', quality=86, method=5)
        print(f'  Saved LOTR/game/motion_45_{key}.webp ({sheet.width}x{sheet.height}, {(GAME_DIR / f"motion_45_{key}.webp").stat().st_size // 1024} KB)')
        qc_rows.append((closed_out, open_out, qc_m))

    # Build combined visual QC strip on Pelennor grass green showing Closed, Open Doorway & 2 stride poses for W, NW, N!
    row_h = 560
    qc_w = 1220
    qc = Image.new('RGB', (qc_w, row_h * 3), (74, 82, 52))
    for r, (cl, op, ms) in enumerate(qc_rows):
        y0 = r * row_h
        qc.paste(cl, (12, y0 + 10), cl)
        qc.paste(op, (12 + cl.width + 16, y0 + 10), op)
        mx = 12 + cl.width * 2 + 36
        for idx, mf in enumerate(ms):
            qc.paste(mf, (mx + idx * (mf.width + 12), y0 + 120), mf)
    qc.save(RAW_DIR / 'qc_siege_tower_dirs.jpg', quality=92)
    print('Saved LOTR/art-raw/qc_siege_tower_dirs.jpg')


if __name__ == '__main__':
    build()
