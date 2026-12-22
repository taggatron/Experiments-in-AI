"""Build Battle Troll variants (v1 Black Gate War-Club, v2 Hill-Troll Timber-Club) +
dramatic 12-frame articulated overhead club-swing sheets for ALL 3 variants (v0, v1, v2) +
natural 24-frame walk sheets for v1 & v2 reusing rigid_motion.RigidBipedRig('26', ...)!

Outputs:
  - LOTR/game/26_v1.webp, 26_v2.webp (380x399 transparent RGBA matching 26.png)
  - LOTR/game/troll_walk_1.webp, troll_walk_2.webp (6x4 walk grid, pad=0.30 matching motion_26)
  - LOTR/game/troll_swing_0.webp, troll_swing_1.webp, troll_swing_2.webp (6x2 dramatic club swing, padX=0.50, padY=0.42)
  - scratch/qc_troll_variants_swing.jpg (visual QC of all 3 variants + club-swing arcs + walk frames)
"""
import math
import sys
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
from rigid_motion import RigidBipedRig

GAME_DIR = ROOT / 'game'
ART_DIR = Path('/Users/danieltagg/.gemini/antigravity/brain/63560ea6-0ce2-4e23-beaa-698e96892a06')
SCRATCH = ART_DIR / 'scratch'

SOURCES = {
    1: ART_DIR / 'black_gate_warclub_troll_v1_padded_1797961789271.jpg',
    2: ART_DIR / 'pelennor_hill_troll_club_variant2_1797961758227.jpg',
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


def cutout_troll(path: Path, target_size=(380, 399)) -> Image.Image:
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
    cand = (mn >= 232.0) & (sat <= 18.0)
    lbl, sizes, num = label_components(cand)
    border = set(np.unique(lbl[0, :])) | set(np.unique(lbl[-1, :])) | \
             set(np.unique(lbl[:, 0])) | set(np.unique(lbl[:, -1]))
    border.discard(0)
    bg = np.isin(lbl, list(border))
    flat = lbl.ravel()
    sum_mn = np.bincount(flat, weights=mn.ravel(), minlength=num + 1)
    int_ids = [i for i in range(1, num + 1) if i not in border and sizes[i] >= 18 and (sum_mn[i] / sizes[i]) >= 246.0]
    if int_ids:
        bg |= np.isin(lbl, int_ids)
    alpha = np.where(bg, 0.0, 1.0).astype(np.float32)
    ring = dilate_mask(bg, 2) & (~bg)
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    soft_a = np.clip((252.0 - lum) / 48.0, 0.0, 1.0)
    alpha = np.where(ring & (sat <= 26.0) & (lum >= 204.0), soft_a, alpha)
    edge = (alpha > 0.02) & (alpha < 0.96)
    sa = np.maximum(alpha, 0.18)
    r2 = np.where(edge, np.clip((r - 255.0 * (1.0 - alpha)) / sa, 0, 255), r)
    g2 = np.where(edge, np.clip((g - 255.0 * (1.0 - alpha)) / sa, 0, 255), g)
    b2 = np.where(edge, np.clip((b - 255.0 * (1.0 - alpha)) / sa, 0, 255), b)
    out = Image.fromarray(np.stack([r2, g2, b2, alpha * 255.0], axis=-1).astype(np.uint8), 'RGBA')
    bbox = out.getbbox()
    assert bbox, f'Empty cutout for {path}'
    crop = out.crop((max(0, bbox[0] - 2), max(0, bbox[1] - 2), min(w, bbox[2] + 2), min(h, bbox[3] + 2)))
    tw, th = target_size
    canvas = Image.new('RGBA', (tw, th), (0, 0, 0, 0))
    sc = min(tw / crop.width, th / crop.height)
    rs = crop.resize((round(crop.width * sc), round(crop.height * sc)), Image.Resampling.LANCZOS)
    canvas.alpha_composite(rs, ((tw - rs.width) // 2, th - rs.height))
    return canvas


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


def inpaint_interior_holes(img: Image.Image, hole_mask: np.ndarray, orig_alpha: np.ndarray) -> Image.Image:
    """Cleanly heal the narrow interior chest/belly strip strictly between solid left & right body neighbors
    (ZERO one-sided vertical stripe smearing onto legs, hips, or open background!)."""
    arr = np.asarray(img, dtype=np.float32).copy()
    h, w, _ = arr.shape
    solid = (hole_mask < 0.20) & (orig_alpha > 200) & (arr[:, :, 3] > 200)
    fill_targets = (hole_mask >= 0.16) & (orig_alpha > 190)
    out = arr.copy()
    ys, xs = np.where(fill_targets)
    for y in np.unique(ys):
        row_xs = xs[ys == y]
        valid = np.where(solid[y])[0]
        if valid.size == 0:
            continue
        for x in row_xs:
            # ONLY heal pixels strictly inside the torso between solid left AND right pixels (never stretch into open air!)
            left_idx = valid[valid < x]
            right_idx = valid[valid > x]
            if left_idx.size and right_idx.size:
                lx, rx = left_idx[-1], right_idx[0]
                if rx - lx <= 68:
                    t = (x - lx) / max(1, rx - lx)
                    fill = arr[y, lx, :3] * (1.0 - t) + arr[y, rx, :3] * t
                    w_h = min(1.0, max(0.0, (hole_mask[y, x] - 0.10) * 1.5))
                    out[y, x, :3] = arr[y, x, :3] * (1.0 - w_h) + (fill * 0.92) * w_h
                    out[y, x, 3] = max(out[y, x, 3], float(orig_alpha[y, x]))
    return Image.fromarray(np.uint8(np.clip(out, 0, 255)), 'RGBA')


def rot_paste(dst: Image.Image, src: Image.Image, pivot_xy, dest_xy, deg: float):
    """Rotate `src` around `pivot_xy` by `deg` degrees (CCW positive in math, CW positive in PIL rotate(-deg)) and paste at `dest_xy`."""
    px, py = pivot_xy
    dx, dy = dest_xy
    pad = max(src.width, src.height)
    tmp = Image.new('RGBA', (src.width + 2 * pad, src.height + 2 * pad), (0, 0, 0, 0))
    tmp.alpha_composite(src, (pad, pad))
    rot = tmp.rotate(deg, resample=Image.Resampling.BICUBIC, center=(pad + px, pad + py))
    dst.alpha_composite(rot, (round(dx - (pad + px)), round(dy - (pad + py))))


def count_interior_holes(fr: Image.Image) -> int:
    """Count enclosed transparent pixels strictly inside the troll silhouette (zero means gap-free!)."""
    a = np.asarray(fr)[:, :, 3]
    bg_cand = a < 48
    lbl, sizes, num = label_components(bg_cand)
    border = set(np.unique(lbl[0, :])) | set(np.unique(lbl[-1, :])) | \
             set(np.unique(lbl[:, 0])) | set(np.unique(lbl[:, -1]))
    border.discard(0)
    interior = 0
    for cid in range(1, num + 1):
        if cid not in border and sizes[cid] >= 12:
            interior += int(sizes[cid])
    return interior


def bake_club_swing(img: Image.Image, out_path: Path, variant: int) -> list[Image.Image]:
    """Gap-free articulated 12-frame (6x2) club/hammer swing sheet (padX=0.50, padY=0.42).
    Uses generous vertical waist overlap + full interior silhouette healing so rotating torso & club
    NEVER open a see-through tear through the middle of the troll!
    """
    w, h = img.size
    px = lambda p: (p[0] * w / 100.0, p[1] * h / 100.0)
    orig_alpha = np.asarray(img, dtype=np.float32)[:, :, 3]

    # Club polygon captures the massive hammer/iron club/timber club + shaft + spikes + gripping hands
    if variant == 2:
        club_pts = [px(p) for p in [(-2, 14), (36, 22), (50, 40), (80, 54), (99, 61), (99, 80), (60, 72), (40, 58), (22, 54), (-2, 49)]]
    else:
        club_pts = [px(p) for p in [(-2, 16), (36, 18), (50, 40), (82, 54), (100, 62), (100, 82), (62, 74), (38, 59), (20, 56), (-2, 52)]]

    # Narrow rounded torso bottom tightly along the waist/belt line so twisting NEVER drags hip/thigh flaps sideways,
    # while legs_m stays solid right up behind the belt to guarantee ZERO see-through tear at any angle!
    legs_m = poly_mask((w, h), [px(p) for p in [(32, 52), (88, 52), (96, 102), (30, 102)]], blur=2.2)
    upper_m = poly_mask((w, h), [px(p) for p in [(-2, -2), (102, -2), (102, 52), (80, 62), (58, 64), (38, 60), (-2, 54)]], blur=2.0)
    club_m = poly_mask((w, h), club_pts, blur=1.0)
    # Exclude dilated club border during healing ONLY inside chest/belly (never erase solid outer leg/hip edges!)
    torso_zone = poly_mask((w, h), [px(p) for p in [(35, 36), (78, 36), (76, 62), (38, 62)]], blur=1.6)
    club_heal_m = dilate_mask(club_m >= 0.14, 2).astype(np.float32) * torso_zone

    # Original legs/hips stay 100% intact from `img` (zero vertical stripes, zero missing thigh!).
    # Healed body is used ONLY for the chest/belly core behind the rotating club shaft.
    base_no_club = apply_mask(img, np.clip(1.0 - club_heal_m, 0.0, 1.0))
    healed_body = inpaint_interior_holes(base_no_club, club_heal_m, orig_alpha)

    # Keep BOTH thighs & lower legs 100% solid & untouched from `img` (zero missing thigh, zero stripes!)
    legs_img = apply_mask(img, legs_m)
    torso_img = apply_mask(healed_body, upper_m * np.clip(1.0 - club_m * (1.0 - torso_zone), 0.0, 1.0))
    club_img = apply_mask(img, club_m)

    # Rounded belt core connects legs & upper torso smoothly with zero side overhang
    wb_arr = np.asarray(healed_body, dtype=np.uint8).copy()
    wb_m = poly_mask((w, h), [px(p) for p in [(41, 52), (75, 52), (75, 66), (41, 66)]], blur=2.0)
    wb_arr[:, :, 3] = np.uint8(np.clip(wb_arr[:, :, 3].astype(np.float32) * wb_m, 0, 255))
    waist_bridge = Image.fromarray(wb_arr, 'RGBA')

    waist_p = px((58.0, 59.0))
    grip_p = px((54.0, 50.0))

    pad_x, pad_y = 0.50, 0.42
    cw = round(w * (1.0 + 2.0 * pad_x))
    ch = round(h * (1.0 + 2.0 * pad_y))
    ox, oy = round(w * pad_x), round(h * pad_y)

    # Bold overhead wind-up (-50° overhead) -> thunderous ground smash (+34° down) with natural solid waist twist (-8° -> +11°)
    times = [0.0, 0.14, 0.28, 0.36, 0.46, 0.54, 0.62, 0.72, 0.86, 1.0]
    club_deg_k  = [0.0, -26.0, -48.0, -52.0, -9.0, 30.0, 36.0, 24.0,  7.0, 0.0]
    torso_deg_k = [0.0,  -4.5,  -8.0,  -9.0,  2.5,  9.5, 11.0,  7.5,  2.0, 0.0]
    shift_x_k   = [0.0,   2.5,   4.5,   5.0, -2.0, -5.0, -6.0, -3.5, -1.0, 0.0]
    shift_y_k   = [0.0,   1.0,   1.8,   2.2,  1.2,  3.5,  4.0,  2.2,  0.8, 0.0]

    def sample(vals, u):
        for i in range(len(times) - 1):
            if u <= times[i + 1]:
                f = (u - times[i]) / max(1e-5, times[i + 1] - times[i])
                f = f * f * (3.0 - 2.0 * f)
                return vals[i] + (vals[i + 1] - vals[i]) * f
        return vals[-1]

    frames = []
    sheet = Image.new('RGBA', (cw * 6, ch * 2), (0, 0, 0, 0))
    max_holes = 0
    for i in range(12):
        u = i / 11.0
        cdeg = sample(club_deg_k, u)
        tdeg = sample(torso_deg_k, u)
        sx = sample(shift_x_k, u)
        sy = sample(shift_y_k, u)

        fr = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
        # 1. Grounded legs + thick overlapping lower torso/belly backing
        fr.alpha_composite(legs_img, (round(ox + sx * 0.2), round(oy + sy * 0.15)))
        # 2. Half-rotated waist bridge smoothly connects planted hips to twisting torso
        dest_w = (ox + waist_p[0] + sx * 0.75, oy + waist_p[1] + sy * 0.75)
        rot_paste(fr, waist_bridge, waist_p, dest_w, tdeg * 0.45)
        # 3. Full healed solid upper torso + head + shoulders + arms
        dest_t = (ox + waist_p[0] + sx, oy + waist_p[1] + sy)
        rot_paste(fr, torso_img, waist_p, dest_t, tdeg)

        # Follow club pivot along rotated torso transform around waist
        dx0, dy0 = grip_p[0] - waist_p[0], grip_p[1] - waist_p[1]
        rad = math.radians(-tdeg)
        gpx = dest_t[0] + dx0 * math.cos(rad) - dy0 * math.sin(rad)
        gpy = dest_t[1] + dx0 * math.sin(rad) + dy0 * math.cos(rad)

        # Motion-blur ghost smear trail during fastest downward smash frames
        if 0.39 <= u <= 0.60:
            for trail_off, ta in ((-16.0, 0.20), (-8.0, 0.32)):
                ghost = club_img.copy()
                ga = np.asarray(ghost, dtype=np.float32).copy()
                ga[:, :, 3] *= ta
                rot_paste(fr, Image.fromarray(np.uint8(ga), 'RGBA'), grip_p, (gpx, gpy), cdeg + trail_off)

        rot_paste(fr, club_img, grip_p, (gpx, gpy), cdeg)
        holes = count_interior_holes(fr)
        if holes > max_holes:
            max_holes = holes
        frames.append(fr)
        sheet.alpha_composite(fr, ((i % 6) * cw, (i // 6) * ch))

    sw = round(sheet.width * 0.50)
    sh = round(sheet.height * 0.50)
    sheet_s = sheet.resize((sw, sh), Image.Resampling.LANCZOS)
    sheet_s.save(out_path, 'WEBP', quality=86, method=6)
    print(f'  {out_path.name}: {sw}x{sh} ({out_path.stat().st_size / 1024:.1f} KB, max_interior_hole_px={max_holes})')
    return frames


def bake_walk(img: Image.Image, out_path: Path):
    """Reuse rigid_motion.RigidBipedRig('26', img) to bake 24-frame natural Troll walk sheet (6x4, pad=0.30)."""
    rig = RigidBipedRig('26', img)
    w, h = img.size
    pad = 0.30
    fw = round(w * (1.0 + 2.0 * pad))
    fh = round(h * (1.0 + 2.0 * pad))
    origin = np.array([w * pad, h * pad], dtype=float)
    sheet = Image.new('RGBA', (fw * 6, fh * 4), (0, 0, 0, 0))
    for i in range(24):
        ph = i / 24.0
        def canvas():
            return Image.new('RGBA', (fw, fh), (0, 0, 0, 0))
        def place_rigid(layer, pivot, dest, rotation):
            c, s = math.cos(rotation), math.sin(rotation)
            inv = np.array([[c, s], [-s, c]], dtype=float)
            offset = np.asarray(pivot, dtype=float) - inv @ (origin + np.asarray(dest, dtype=float))
            matrix = np.column_stack((inv, offset)).ravel()
            return layer.convert('RGBa').transform((fw, fh), Image.Transform.AFFINE, matrix, Image.Resampling.BICUBIC).convert('RGBA')
        fr = rig._render_troll_walk(ph, place_rigid, canvas)
        sheet.alpha_composite(fr, ((i % 6) * fw, (i // 6) * fh))
    scale = 1764.0 / sheet.width
    sheet_s = sheet.resize((1764, round(sheet.height * scale)), Image.Resampling.LANCZOS)
    sheet_s.save(out_path, 'WEBP', quality=84, method=6)
    print(f'  {out_path.name}: {sheet_s.width}x{sheet_s.height} ({out_path.stat().st_size / 1024:.1f} KB)')


def main():
    v0 = Image.open(GAME_DIR / '26.png').convert('RGBA')
    trolls = {0: v0}
    for v, src in SOURCES.items():
        im = cutout_troll(src, v0.size)
        out = GAME_DIR / f'26_v{v}.webp'
        im.save(out, 'WEBP', quality=90, method=6)
        trolls[v] = im
        print(f'  26_v{v}.webp: {im.size} ({out.stat().st_size / 1024:.1f} KB)')

    print('Baking articulated 12-frame club-swing sheets for v0, v1, v2...')
    swings = {}
    for v in (0, 1, 2):
        swings[v] = bake_club_swing(trolls[v], GAME_DIR / f'troll_swing_{v}.webp', v)

    print('Baking natural 24-frame walk sheets for v1 & v2 (reusing RigidBipedRig)...')
    try:
        for v in (1, 2):
            bake_walk(trolls[v], GAME_DIR / f'troll_walk_{v}.webp')
    except Exception as e:
        print('Walk bake warning:', e)

    # Visual QC Sheet: Top 3 rows = 6 key swing frames (0, 2, 4, 5, 6, 9) for v0/v1/v2, bottom = 3 idle variants on grass!
    cell = 180
    qc = Image.new('RGBA', (cell * 6, cell * 4 + 24), (36, 40, 46, 255))
    dr = ImageDraw.Draw(qc)
    picks = [0, 2, 3, 5, 6, 9]
    for r, v in enumerate((0, 1, 2)):
        for c_i, fi in enumerate(picks):
            fr = swings[v][fi]
            sc = min((cell - 8) / fr.width, (cell - 8) / fr.height)
            rs = fr.resize((round(fr.width * sc), round(fr.height * sc)), Image.Resampling.LANCZOS)
            qc.alpha_composite(rs, (c_i * cell + (cell - rs.width) // 2, r * cell + (cell - rs.height) // 2))
            dr.text((c_i * cell + 6, r * cell + 4), f'v{v} f{fi}', fill=(255, 232, 160, 255))
    # Bottom row: 3 variants side by side on olive Pelennor grass
    y_bot = cell * 3 + 10
    dr.rectangle([0, y_bot, cell * 6, y_bot + cell + 14], fill=(72, 82, 46, 255))
    for v in (0, 1, 2):
        im = trolls[v]
        sc = (cell - 20) / im.height
        rs = im.resize((round(im.width * sc), round(im.height * sc)), Image.Resampling.LANCZOS)
        qc.alpha_composite(rs, (v * cell * 2 + cell - rs.width // 2, y_bot + 10))
        dr.text((v * cell * 2 + 16, y_bot + 6), f'Troll Variant {v}', fill=(255, 240, 190, 255))
    out_qc = SCRATCH / 'qc_troll_variants_swing.jpg'
    qc.convert('RGB').save(out_qc, quality=92)
    print('Saved QC:', out_qc)


if __name__ == '__main__':
    main()
