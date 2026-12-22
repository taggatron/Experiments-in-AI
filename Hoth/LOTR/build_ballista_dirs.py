"""Cut out, defringe, normalize, and visually QC 8-way directional sprites for:
  - Gondor Ballista (k=21): 21_e.webp, 21_ne.webp, 21_n.webp, 21_s.webp  (paired with existing 21.png SE)
  - Mordor Ballista (k=27): 27_w.webp, 27_nw.webp, 27_n.webp, 27_s.webp  (paired with existing 27.png SW)

Produces a full 8-point compass QC sheet on Pelennor grass/slate so we verify cutout quality,
zero white halo, zero holes in metal/shield highlights, consistent scale, and natural 360° rotation.
"""
from pathlib import Path
from collections import deque
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
GAME_DIR = ROOT / 'game'
SCRATCH = Path('/Users/danieltagg/.gemini/antigravity/brain/63560ea6-0ce2-4e23-beaa-698e96892a06/scratch')
ART_DIR = Path('/Users/danieltagg/.gemini/antigravity/brain/63560ea6-0ce2-4e23-beaa-698e96892a06')

SOURCES = {
    '21_e':  ART_DIR / 'gondor_ballista_east_side_profile_v3_1797961112374.jpg',
    '21_ne': ART_DIR / 'gondor_ballista_ne_1797961128514.jpg',
    '21_n':  ART_DIR / 'gondor_ballista_rear_north_v2_1797961068662.jpg',
    '21_s':  ART_DIR / 'gondor_ballista_front_south_v3_1797961146312.jpg',
    '27_w':  ART_DIR / 'mordor_ballista_west_profile_v2_1797961061333.jpg',
    '27_nw': ART_DIR / 'mordor_ballista_nw_1797961043764.jpg',
    '27_n':  ART_DIR / 'mordor_ballista_rear_north_v2_1797961112589.png',
    '27_s':  ART_DIR / 'mordor_ballista_south_front_v2_1797961072521.jpg',
}


def dilate_mask(mask: np.ndarray, iters: int = 1) -> np.ndarray:
    im = Image.fromarray((mask * 255).astype(np.uint8), 'L')
    for _ in range(iters):
        im = im.filter(ImageFilter.MaxFilter(3))
    return np.asarray(im) > 127


def label_components(mask: np.ndarray):
    """Fast pure-Python 4-connected labeling using PIL mask + C-speed bbox scan isn't needed; deque BFS on 1024^2 white regions is ~0.3s."""
    h, w = mask.shape
    lbl = np.zeros((h, w), dtype=np.int32)
    sizes = [0]
    m_list = mask.tolist()
    l_list = [[0] * w for _ in range(h)]
    cid = 0
    for y in range(h):
        row_m = m_list[y]
        row_l = l_list[y]
        for x in range(w):
            if row_m[x] and not row_l[x]:
                cid += 1
                row_l[x] = cid
                q = deque([(y, x)])
                cnt = 0
                while q:
                    cy, cx = q.popleft()
                    cnt += 1
                    if cy > 0 and m_list[cy - 1][cx] and not l_list[cy - 1][cx]:
                        l_list[cy - 1][cx] = cid; q.append((cy - 1, cx))
                    if cy + 1 < h and m_list[cy + 1][cx] and not l_list[cy + 1][cx]:
                        l_list[cy + 1][cx] = cid; q.append((cy + 1, cx))
                    if cx > 0 and m_list[cy][cx - 1] and not l_list[cy][cx - 1]:
                        l_list[cy][cx - 1] = cid; q.append((cy, cx - 1))
                    if cx + 1 < w and m_list[cy][cx + 1] and not l_list[cy][cx + 1]:
                        l_list[cy][cx + 1] = cid; q.append((cy, cx + 1))
                sizes.append(cnt)
    return np.asarray(l_list, dtype=np.int32), np.asarray(sizes, dtype=np.int32), cid


def cutout_white_bg(path: Path, is_mordor: bool) -> Image.Image:
    im = Image.open(path).convert('RGB')
    # Process at max 640px for instant BFS + crisp 1.6x supersampled alpha downscale to 400px!
    if max(im.size) > 640:
        sc = 640.0 / max(im.size)
        im = im.resize((round(im.width * sc), round(im.height * sc)), Image.Resampling.LANCZOS)
    arr = np.asarray(im, dtype=np.float32)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    mn = np.minimum(np.minimum(r, g), b)
    mx = np.maximum(np.maximum(r, g), b)
    sat = mx - mn

    # Candidate pure-white / near-white background pixels
    cand = (mn >= 232.0) & (sat <= 18.0)
    lbl, sizes, num = label_components(cand)

    # Border-connected labels are definitely exterior background
    border_labels = set(np.unique(lbl[0, :])) | set(np.unique(lbl[-1, :])) | \
                    set(np.unique(lbl[:, 0])) | set(np.unique(lbl[:, -1]))
    border_labels.discard(0)

    bg_mask = np.isin(lbl, list(border_labels))

    # Also remove pure-white enclosed openings (between wheel spokes, timber frame, chains, ropes)
    # Keep tiny rivets / steel glints / White Tree strokes completely solid!
    min_area = 16 if is_mordor else 22
    flat_lbl = lbl.ravel()
    sum_mn = np.bincount(flat_lbl, weights=mn.ravel(), minlength=num + 1)
    sum_br = np.bincount(flat_lbl, weights=(b - r).ravel(), minlength=num + 1)
    interior_ids = []
    for i in range(1, num + 1):
        if i in border_labels or sizes[i] < min_area:
            continue
        if (sum_mn[i] / sizes[i]) >= 243.0 and abs(sum_br[i] / sizes[i]) <= 8.0:
            interior_ids.append(i)
    if interior_ids:
        bg_mask |= np.isin(lbl, interior_ids)

    # Anti-aliased soft alpha transition right around the background boundary (1-2 px ring)
    alpha = np.where(bg_mask, 0.0, 1.0).astype(np.float32)
    dilated = dilate_mask(bg_mask, 2)
    ring = dilated & (~bg_mask)
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    soft_a = np.clip((252.0 - lum) / 48.0, 0.0, 1.0)
    fringe = ring & (sat <= 26.0) & (lum >= 204.0)
    alpha = np.where(fringe, soft_a, alpha)

    # Suppress tiny isolated dust/JPEG pixels in empty space
    alpha_bin = alpha > 0.15
    albl, asizes, anum = label_components(alpha_bin)
    if anum > 1:
        keep_ids = np.where(asizes >= 30)[0]
        keep_ids = keep_ids[keep_ids != 0]
        keep_mask = np.isin(albl, keep_ids)
        alpha = np.where(dilate_mask(keep_mask, 1), alpha, 0.0)

    # White-matte decontamination on semi-transparent fringe pixels so no white halo appears on grass
    edge = (alpha > 0.02) & (alpha < 0.96)
    safe_a = np.maximum(alpha, 0.18)
    r2 = np.where(edge, np.clip((r - 255.0 * (1.0 - alpha)) / safe_a, 0.0, 255.0), r)
    g2 = np.where(edge, np.clip((g - 255.0 * (1.0 - alpha)) / safe_a, 0.0, 255.0), g)
    b2 = np.where(edge, np.clip((b - 255.0 * (1.0 - alpha)) / safe_a, 0.0, 255.0), b)

    # Slightly darken very bright 1px neutral halo right along exterior silhouette for Mordor dark iron
    if is_mordor:
        outer_1px = dilate_mask(bg_mask, 1) & (~bg_mask) & (lum > 185.0) & (sat < 20.0)
        r2 = np.where(outer_1px, r2 * 0.65, r2)
        g2 = np.where(outer_1px, g2 * 0.65, g2)
        b2 = np.where(outer_1px, b2 * 0.65, b2)

    rgba = np.stack([r2, g2, b2, alpha * 255.0], axis=-1).astype(np.uint8)
    out = Image.fromarray(rgba, 'RGBA')

    # Tight crop with 2px transparent pad, resize so max dimension = 400px (matches 21.png/27.png)
    bbox = out.getbbox()
    assert bbox, f'Empty alpha cutout for {path}'
    x0, y0, x1, y1 = bbox
    pad = 2
    crop = out.crop((max(0, x0 - pad), max(0, y0 - pad), min(w, x1 + pad), min(h, y1 + pad)))
    cw, ch = crop.size
    scale = 400.0 / max(cw, ch)
    nw, nh = max(1, round(cw * scale)), max(1, round(ch * scale))
    return crop.resize((nw, nh), Image.Resampling.LANCZOS)


def make_qc_sheet(saved: dict[str, Image.Image]):
    """Render an 8-direction compass strip for both Gondor (top row) and Mordor (bottom row)."""
    g_se = Image.open(GAME_DIR / '21.png').convert('RGBA')
    m_sw = Image.open(GAME_DIR / '27.png').convert('RGBA')

    g_dirs = [
        ('E (0°)',    saved['21_e']),
        ('SE (+45°)', g_se),
        ('S (+90°)',  saved['21_s']),
        ('SW (+135°)', g_se.transpose(Image.Transpose.FLIP_LEFT_RIGHT)),
        ('W (180°)',  saved['21_e'].transpose(Image.Transpose.FLIP_LEFT_RIGHT)),
        ('NW (-135°)', saved['21_ne'].transpose(Image.Transpose.FLIP_LEFT_RIGHT)),
        ('N (-90°)',  saved['21_n']),
        ('NE (-45°)', saved['21_ne']),
    ]
    m_dirs = [
        ('E (0°)',    saved['27_w'].transpose(Image.Transpose.FLIP_LEFT_RIGHT)),
        ('SE (+45°)', m_sw.transpose(Image.Transpose.FLIP_LEFT_RIGHT)),
        ('S (+90°)',  saved['27_s']),
        ('SW (+135°)', m_sw),
        ('W (180°)',  saved['27_w']),
        ('NW (-135°)', saved['27_nw']),
        ('N (-90°)',  saved['27_n']),
        ('NE (-45°)', saved['27_nw'].transpose(Image.Transpose.FLIP_LEFT_RIGHT)),
    ]

    cell = 220
    sheet = Image.new('RGBA', (cell * 8, cell * 2 + 40), (74, 82, 48, 255))
    dr = ImageDraw.Draw(sheet)
    # Checker Pelennor grass + dark slate alternating behind cells to expose any halo/holes
    for row_i, (label_row, items) in enumerate([('GONDOR', g_dirs), ('MORDOR', m_dirs)]):
        for col_i, (lbl, im) in enumerate(items):
            bg_col = (74, 84, 46, 255) if (col_i + row_i) % 2 == 0 else (40, 44, 52, 255)
            x0, y0 = col_i * cell, 20 + row_i * (cell + 10)
            dr.rectangle([x0, y0, x0 + cell, y0 + cell], fill=bg_col)
            tw, th = im.size
            sc = min((cell - 28) / tw, (cell - 40) / th)
            rs = im.resize((round(tw * sc), round(th * sc)), Image.Resampling.LANCZOS)
            px = x0 + (cell - rs.width) // 2
            py = y0 + cell - 16 - rs.height
            sheet.alpha_composite(rs, (px, py))
            dr.text((x0 + 8, y0 + 6), f'{label_row} {lbl}', fill=(255, 244, 196, 255))

    out_path = SCRATCH / 'qc_ballista_compass_8way.jpg'
    sheet.convert('RGB').save(out_path, quality=92)
    print('Saved QC compass:', out_path)


def main():
    saved = {}
    print('Exact dimensions & aspect ratios for mobile.js:')
    for name, src in SOURCES.items():
        assert src.exists(), f'Missing source {src}'
        im = cutout_white_bg(src, is_mordor=name.startswith('27_'))
        out = GAME_DIR / f'{name}.webp'
        im.save(out, 'WEBP', quality=90, method=6)
        saved[name] = im
        kb = out.stat().st_size / 1024
        print(f"  {name}.webp: {im.width}x{im.height} (aspect={im.width / im.height:.4f}), {kb:.1f} KB")
    make_qc_sheet(saved)


if __name__ == '__main__':
    main()
