"""Cut out 8-way GROND directional sprites + bake articulated wolf-head ram-bash sheets:
  - LOTR/game/29_w.webp, 29_nw.webp, 29_n.webp, 29_s.webp (paired with existing 29.png SW)
  - LOTR/game/grond_ram.webp   (12-frame 6x2 sliding wolf-head ram bash for SW/SE, padX=0.34, padY=0.14)
  - LOTR/game/grond_ram_w.webp (12-frame 6x2 sliding wolf-head ram bash for W/E,   padX=0.34, padY=0.14)
  - scratch/qc_grond_compass_8way.jpg & scratch/qc_grond_ram_bash.jpg
"""
import math
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
GAME_DIR = ROOT / 'game'
ART_DIR = Path('/Users/danieltagg/.gemini/antigravity/brain/63560ea6-0ce2-4e23-beaa-698e96892a06')
SCRATCH = ART_DIR / 'scratch'

SOURCES = {
    '29_w':  (ART_DIR / 'grond_west_side_profile_v2_1797962426136.jpg', (0.10, 0.38, 0.22, 0.52)),
    '29_nw': (ART_DIR / 'grond_nw_rear_diagonal_v3_1797962465724.jpg',  (0.10, 0.16, 0.22, 0.34)),
    '29_n':  (ART_DIR / 'grond_rear_north_v3_1797962444099.jpg',       None),
    '29_s':  (ART_DIR / 'grond_front_south_1797962392236.jpg',         None),
}


def dilate_mask(mask: np.ndarray, iters: int = 1) -> np.ndarray:
    im = Image.fromarray((mask * 255).astype(np.uint8), 'L')
    for _ in range(iters):
        im = im.filter(ImageFilter.MaxFilter(3))
    return np.asarray(im) > 127


def label_components(mask: np.ndarray):
    h, w = mask.shape
    ml = mask.tolist()
    ll = [[0] * w for _ in range(h)]
    sizes = [0]
    cid = 0
    for y in range(h):
        rm, rl = ml[y], ll[y]
        for x in range(w):
            if rm[x] and not rl[x]:
                cid += 1
                rl[x] = cid
                q = deque([(y, x)])
                cnt = 0
                while q:
                    cy, cx = q.popleft()
                    cnt += 1
                    if cy > 0 and ml[cy - 1][cx] and not ll[cy - 1][cx]:
                        ll[cy - 1][cx] = cid; q.append((cy - 1, cx))
                    if cy + 1 < h and ml[cy + 1][cx] and not ll[cy + 1][cx]:
                        ll[cy + 1][cx] = cid; q.append((cy + 1, cx))
                    if cx > 0 and ml[cy][cx - 1] and not ll[cy][cx - 1]:
                        ll[cy][cx - 1] = cid; q.append((cy, cx - 1))
                    if cx + 1 < w and ml[cy][cx + 1] and not ll[cy][cx + 1]:
                        ll[cy][cx + 1] = cid; q.append((cy, cx + 1))
                sizes.append(cnt)
    return np.asarray(ll, dtype=np.int32), np.asarray(sizes, dtype=np.int32), cid


def cutout_grond(path: Path, mouth_box=None, max_side=440) -> Image.Image:
    im = Image.open(path).convert('RGB')
    if max(im.size) > 640:
        sc = 640.0 / max(im.size)
        im = im.resize((round(im.width * sc), round(im.height * sc)), Image.Resampling.LANCZOS)
    arr = np.asarray(im, dtype=np.float32)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    mn = np.minimum(np.minimum(r, g), b)
    mx = np.maximum(np.maximum(r, g), b)
    sat = mx - mn

    # Protect the blazing white-hot furnace mouth interior from being treated as white background!
    protect = np.zeros((h, w), dtype=bool)
    if mouth_box is not None:
        mx0, my0, mx1, my1 = mouth_box
        x0, y0, x1, y1 = int(mx0 * w), int(my0 * h), int(mx1 * w), int(my1 * h)
        sub_r, sub_g, sub_b = r[y0:y1, x0:x1], g[y0:y1, x0:x1], b[y0:y1, x0:x1]
        # Only protect pixels inside the fiery jaw zone that aren't pure cold white outside the fangs
        warm_or_enclosed = (sub_r - sub_b > 6.0) | ((sub_r > 240) & (sub_g > 215))
        # Erode slightly to avoid grabbing empty exterior white air left of the fangs
        protect[y0:y1, x0:x1] = warm_or_enclosed
        # Restrict strictly to pixels with warm glow nearby (within 5px of r-b > 28)
        fire_seed = np.zeros((h, w), dtype=bool)
        fire_seed[y0:y1, x0:x1] = (sub_r - sub_b) > 28.0
        protect &= dilate_mask(fire_seed, 5)

    cand = (mn >= 232.0) & (sat <= 18.0) & (~protect)
    lbl, sizes, num = label_components(cand)
    border = set(np.unique(lbl[0, :])) | set(np.unique(lbl[-1, :])) | \
             set(np.unique(lbl[:, 0])) | set(np.unique(lbl[:, -1]))
    border.discard(0)
    bg = np.isin(lbl, list(border))

    flat = lbl.ravel()
    sum_mn = np.bincount(flat, weights=mn.ravel(), minlength=num + 1)
    sum_br = np.bincount(flat, weights=(b - r).ravel(), minlength=num + 1)
    int_ids = [i for i in range(1, num + 1) if i not in border and sizes[i] >= 12 and (sum_mn[i] / sizes[i]) >= 244.0 and abs(sum_br[i] / sizes[i]) <= 8.0]
    if int_ids:
        bg |= np.isin(lbl, int_ids)

    alpha = np.where(bg, 0.0, 1.0).astype(np.float32)
    ring = dilate_mask(bg, 2) & (~bg) & (~protect)
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    soft_a = np.clip((252.0 - lum) / 48.0, 0.0, 1.0)
    alpha = np.where(ring & (sat <= 26.0) & (lum >= 204.0), soft_a, alpha)

    # Suppress stray JPEG dust specks
    albl, asizes, anum = label_components(alpha > 0.15)
    if anum > 1:
        keep_ids = np.where(asizes >= 30)[0]
        keep_ids = keep_ids[keep_ids != 0]
        alpha = np.where(dilate_mask(np.isin(albl, keep_ids), 1), alpha, 0.0)

    # Subtle warm-orange tint into pure-white furnace core so open jaws look molten fiery instead of stark white
    if np.any(protect):
        hot = protect & (mn > 215.0)
        g = np.where(hot, np.clip(g * 0.90, 0, 255), g)
        b = np.where(hot, np.clip(b * 0.52, 0, 255), b)

    edge = (alpha > 0.02) & (alpha < 0.96)
    sa = np.maximum(alpha, 0.18)
    r2 = np.where(edge, np.clip((r - 255.0 * (1.0 - alpha)) / sa, 0, 255), r)
    g2 = np.where(edge, np.clip((g - 255.0 * (1.0 - alpha)) / sa, 0, 255), g)
    b2 = np.where(edge, np.clip((b - 255.0 * (1.0 - alpha)) / sa, 0, 255), b)

    # Gentle dark-edge defringe on iron silhouette
    outer_1 = dilate_mask(bg, 1) & (~bg) & (~protect) & (lum > 180.0) & (sat < 20.0)
    r2 = np.where(outer_1, r2 * 0.68, r2)
    g2 = np.where(outer_1, g2 * 0.68, g2)
    b2 = np.where(outer_1, b2 * 0.68, b2)

    out = Image.fromarray(np.stack([r2, g2, b2, alpha * 255.0], axis=-1).astype(np.uint8), 'RGBA')
    bbox = out.getbbox()
    assert bbox, f'Empty cutout for {path}'
    crop = out.crop((max(0, bbox[0] - 2), max(0, bbox[1] - 2), min(w, bbox[2] + 2), min(h, bbox[3] + 2)))
    sc = max_side / max(crop.size)
    return crop.resize((max(1, round(crop.width * sc)), max(1, round(crop.height * sc))), Image.Resampling.LANCZOS)


def poly_mask(size, pts, blur=1.2):
    m = Image.new('L', size, 0)
    ImageDraw.Draw(m).polygon(pts, fill=255)
    if blur > 0:
        m = m.filter(ImageFilter.GaussianBlur(blur))
    return np.asarray(m, dtype=np.float32) / 255.0


def apply_mask(img: Image.Image, m: np.ndarray) -> Image.Image:
    arr = np.asarray(img, dtype=np.float32).copy()
    arr[:, :, 3] *= m
    return Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')


def bake_ram_bash(img: Image.Image, out_path: Path, is_west: bool) -> list[Image.Image]:
    """Articulated 12-frame (6x2) wolf-head ram-bash sheet!
    Separates:
      - Solid spiked gantry frame & wheels (subtle heavy timber recoil!)
      - Colossal black-iron wolf head + log beam sliding smoothly INSIDE the wooden tunnel:
        * Drawback (f0..3): swings deep BACK into the wooden cage (+42px rear)!
        * Coiled hold (f4): tense pause!
        * SLAM (f5..6): blasts violently FORWARD past front posts (-52px thrust!) with roaring ember glow!
        * Recoil settle (f7..11): damped heavy iron shudder back to hang!
      - Foreground near vertical wooden beam/X-brace drawn OVER the log beam so it visibly slides INSIDE the gantry!
    """
    w, h = img.size
    px = lambda p: (p[0] * w / 100.0, p[1] * h / 100.0)

    if is_west:
        # 29_w.webp: wolf head protrudes straight LEFT, gantry x=33..81, tail x=81..100
        ram_pts = [px(p) for p in [(-1, 14), (36, 14), (36, 22), (82, 26), (101, 28), (101, 48), (82, 48), (36, 52), (-1, 56)]]
        fg_pts  = [px(p) for p in [(33, 18), (82, 18), (82, 62), (76, 62), (76, 28), (62, 28), (62, 54), (56, 54), (56, 28), (39, 28), (39, 55), (33, 55)]]
        axis_x, axis_y = -1.0, 0.0
    else:
        # 29.png (SW): wolf head protrudes forward-left, near pillar x=54..61, far pillar x=70..75, tail x=84..99
        ram_pts = [px(p) for p in [(-1, 14), (49, 14), (56, 24), (99, 24), (99, 44), (52, 58), (22, 63), (-1, 61)]]
        fg_pts  = [px(p) for p in [(54, 16), (62, 16), (62, 56), (54, 56)]]
        axis_x, axis_y = -0.96, 0.25

    ram_m = poly_mask((w, h), ram_pts, blur=1.2)
    fg_m  = poly_mask((w, h), fg_pts, blur=0.9)
    # Remove foreground pillar from ram so only the head & log inside the tunnel slide!
    ram_layer = apply_mask(img, np.clip(ram_m * (1.0 - fg_m * 0.96), 0.0, 1.0))
    # Frame layer keeps the entire chassis, roof, wheels, and near posts (softly darkened inside tunnel gap)
    bg_arr = np.asarray(img, dtype=np.float32).copy()
    if is_west:
        tunnel = poly_mask((w, h), [px(p) for p in [(36, 24), (78, 26), (78, 48), (36, 48)]], blur=1.0)
    else:
        tunnel = poly_mask((w, h), [px(p) for p in [(48, 24), (82, 24), (82, 46), (48, 52)]], blur=1.0)
    # Fill cavity where wolf head withdraws with deep charred timber shadow so NO white/transparent hole appears!
    keep_frame = np.clip(1.0 - ram_m * 0.98 + fg_m, 0.0, 1.0)
    bg_arr[:, :, 3] *= keep_frame
    # Subtle dark interior backing strictly inside the gantry cage
    dark_a = tunnel * (1.0 - fg_m) * (1.0 - bg_arr[:, :, 3] / 255.0)
    bg_arr[:, :, 0] = np.where(dark_a > 0.05, 18.0, bg_arr[:, :, 0])
    bg_arr[:, :, 1] = np.where(dark_a > 0.05, 14.0, bg_arr[:, :, 1])
    bg_arr[:, :, 2] = np.where(dark_a > 0.05, 12.0, bg_arr[:, :, 2])
    bg_arr[:, :, 3] = np.clip(bg_arr[:, :, 3] + dark_a * 215.0, 0, 255)
    base_layer = Image.fromarray(np.uint8(bg_arr), 'RGBA')
    fg_layer = apply_mask(img, fg_m)

    pad_x, pad_y = 0.34, 0.14
    cw = round(w * (1.0 + 2.0 * pad_x))
    ch = round(h * (1.0 + 2.0 * pad_y))
    ox, oy = round(w * pad_x), round(h * pad_y)

    # Ram slide offset in px along forward axis: crisp 68px total travel, ZERO neck detachment gap!
    times   = [0.0, 0.16, 0.30, 0.38, 0.48, 0.56, 0.65, 0.78, 0.90, 1.0]
    ram_fwd = [0.0, -22.0, -34.0, -35.0, 22.0, 34.0, 28.0, 12.0, -4.0, 0.0]
    cage_x  = [0.0,   2.0,   3.0,   3.5, -2.5, -6.0, -4.0, -1.0,  0.5, 0.0]

    # Extend a solid dark charred-oak ram log neck segment directly behind the sliding wolf head
    # so even at peak slam (+34px) the ram stays seamlessly attached inside the timber gantry tunnel!
    ram_ext = ram_layer.copy()
    edr = ImageDraw.Draw(ram_ext)
    if is_west:
        edr.rectangle([int(0.32 * w), int(0.29 * h), int(0.84 * w), int(0.47 * h)], fill=(42, 34, 28, 255))
        edr.line([(int(0.32 * w), int(0.34 * h)), (int(0.84 * w), int(0.34 * h))], fill=(72, 58, 46, 255), width=3)
    else:
        edr.polygon([px((0.40 * 100, 0.25 * 100)), px((0.86 * 100, 0.24 * 100)),
                     px((0.86 * 100, 0.44 * 100)), px((0.40 * 100, 0.50 * 100))], fill=(40, 32, 26, 255))
    # Composite original crisp wolf mane & log bark right over the dark backing log!
    ram_ext.alpha_composite(ram_layer)
    ram_layer = ram_ext

    def sample(vals, u):
        for i in range(len(times) - 1):
            if u <= times[i + 1]:
                f = (u - times[i]) / max(1e-5, times[i + 1] - times[i])
                f = f * f * (3.0 - 2.0 * f)
                return vals[i] + (vals[i + 1] - vals[i]) * f
        return vals[-1]

    frames = []
    sheet = Image.new('RGBA', (cw * 6, ch * 2), (0, 0, 0, 0))
    for i in range(12):
        u = i / 11.0
        rf = sample(ram_fwd, u)
        cx = sample(cage_x, u)
        fr = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
        fr.alpha_composite(base_layer, (round(ox - cx * axis_x), round(oy - cx * axis_y)))
        # Subtle speed-blur ghost trail on the violent forward slam frames!
        if 0.40 <= u <= 0.60:
            ghost = np.asarray(ram_layer, dtype=np.float32).copy()
            ghost[:, :, 3] *= 0.34
            g_im = Image.fromarray(np.uint8(ghost), 'RGBA')
            fr.alpha_composite(g_im, (round(ox + (rf - 16) * axis_x), round(oy + (rf - 16) * axis_y)))
        fr.alpha_composite(ram_layer, (round(ox + rf * axis_x), round(oy + rf * axis_y)))
        fr.alpha_composite(fg_layer, (round(ox - cx * axis_x), round(oy - cx * axis_y)))
        frames.append(fr)
        sheet.alpha_composite(fr, ((i % 6) * cw, (i // 6) * ch))

    sw, sh = round(sheet.width * 0.50), round(sheet.height * 0.50)
    sheet_s = sheet.resize((sw, sh), Image.Resampling.LANCZOS)
    sheet_s.save(out_path, 'WEBP', quality=86, method=6)
    print(f'  {out_path.name}: {sw}x{sh} ({out_path.stat().st_size / 1024:.1f} KB)')
    return frames


def main():
    saved = {}
    for name, (src, mbox) in SOURCES.items():
        assert src.exists(), f'Missing {src}'
        im = cutout_grond(src, mouth_box=mbox, max_side=440)
        out = GAME_DIR / f'{name}.webp'
        im.save(out, 'WEBP', quality=90, method=6)
        saved[name] = im
        print(f'  {name}.webp: {im.width}x{im.height} (aspect={im.width / im.height:.4f}), {out.stat().st_size / 1024:.1f} KB')

    base_sw = Image.open(GAME_DIR / '29.png').convert('RGBA')
    f_sw = bake_ram_bash(base_sw, GAME_DIR / 'grond_ram.webp', is_west=False)
    f_w  = bake_ram_bash(saved['29_w'], GAME_DIR / 'grond_ram_w.webp', is_west=True)

    # 8-way compass QC
    dirs = [
        ('E (0°)',     saved['29_w'].transpose(Image.Transpose.FLIP_LEFT_RIGHT)),
        ('SE (+45°)',  base_sw.transpose(Image.Transpose.FLIP_LEFT_RIGHT)),
        ('S (+90°)',   saved['29_s']),
        ('SW (+135°)', base_sw),
        ('W (180°)',   saved['29_w']),
        ('NW (-135°)', saved['29_nw']),
        ('N (-90°)',   saved['29_n']),
        ('NE (-45°)',  saved['29_nw'].transpose(Image.Transpose.FLIP_LEFT_RIGHT)),
    ]
    cell = 220
    qc = Image.new('RGBA', (cell * 8, cell), (72, 82, 46, 255))
    dr = ImageDraw.Draw(qc)
    for ci, (lbl, im) in enumerate(dirs):
        bg = (72, 82, 46, 255) if ci % 2 == 0 else (38, 42, 48, 255)
        dr.rectangle([ci * cell, 0, (ci + 1) * cell, cell], fill=bg)
        tw, th = im.size
        sc = min((cell - 28) / tw, (cell - 38) / th)
        rs = im.resize((round(tw * sc), round(th * sc)), Image.Resampling.LANCZOS)
        qc.alpha_composite(rs, (ci * cell + (cell - rs.width) // 2, cell - 16 - rs.height))
        dr.text((ci * cell + 8, 6), f'GROND {lbl}', fill=(255, 238, 180, 255))
    qc.convert('RGB').save(SCRATCH / 'qc_grond_compass_8way.jpg', quality=92)

    # Ram bash QC
    picks = [0, 2, 3, 5, 6, 9]
    rc = Image.new('RGBA', (210 * 6, 200 * 2), (34, 38, 44, 255))
    rd = ImageDraw.Draw(rc)
    for ri, (tag, flist) in enumerate([('SW', f_sw), ('W', f_w)]):
        for ci, fi in enumerate(picks):
            fr = flist[fi]
            sc = min(198 / fr.width, 186 / fr.height)
            rs = fr.resize((round(fr.width * sc), round(fr.height * sc)), Image.Resampling.LANCZOS)
            rc.alpha_composite(rs, (ci * 210 + (210 - rs.width) // 2, ri * 200 + (200 - rs.height) // 2))
            rd.text((ci * 210 + 8, ri * 200 + 4), f'{tag} f{fi}', fill=(255, 210, 140, 255))
    rc.convert('RGB').save(SCRATCH / 'qc_grond_ram_bash.jpg', quality=92)
    print('Saved QC sheets.')


if __name__ == '__main__':
    main()
