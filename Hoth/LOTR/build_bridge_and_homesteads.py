"""Cut out, defringe, and visually QC:
  - LOTR/game/osg_bridge_span.webp  (rebuilt Mordor siege bridge span between Osgiliath bridgeheads)
  - LOTR/game/homestead_1.webp .. homestead_4.webp  (burning East Anduin homesteads)
"""
from pathlib import Path
from collections import deque
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
GAME_DIR = ROOT / 'game'
ART_DIR = Path('/Users/danieltagg/.gemini/antigravity/brain/63560ea6-0ce2-4e23-beaa-698e96892a06')
SCRATCH = ART_DIR / 'scratch'

SOURCES = {
    'osg_bridge_span': (ART_DIR / 'osg_mordor_bridge_span_1797961420182.jpg', 520, True),
    'homestead_1':     (ART_DIR / 'gondorian_burning_farmhouse_iso_1797961409371.jpg', 360, False),
    'homestead_2':     (ART_DIR / 'burning_gondorian_barn_sprite_1797961409416.jpg', 360, False),
    'homestead_3':     (ART_DIR / 'osg_scorched_cottages_v2_1797961427344.jpg', 380, False),
    'homestead_4':     (ART_DIR / 'burning_stable_hayrick_clean_1797961435167.jpg', 360, False),
}


def dilate_mask(mask: np.ndarray, iters: int = 1) -> np.ndarray:
    im = Image.fromarray((mask * 255).astype(np.uint8), 'L')
    for _ in range(iters):
        im = im.filter(ImageFilter.MaxFilter(3))
    return np.asarray(im) > 127


def label_components(mask: np.ndarray):
    h, w = mask.shape
    m_list = mask.tolist()
    l_list = [[0] * w for _ in range(h)]
    sizes = [0]
    cid = 0
    for y in range(h):
        rm, rl = m_list[y], l_list[y]
        for x in range(w):
            if rm[x] and not rl[x]:
                cid += 1
                rl[x] = cid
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


def cutout_white_bg(path: Path, max_side: int, is_bridge: bool) -> Image.Image:
    im = Image.open(path).convert('RGB')
    proc_max = 720 if is_bridge else 640
    if max(im.size) > proc_max:
        sc = proc_max / max(im.size)
        im = im.resize((round(im.width * sc), round(im.height * sc)), Image.Resampling.LANCZOS)
    arr = np.asarray(im, dtype=np.float32)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    mn = np.minimum(np.minimum(r, g), b)
    mx = np.maximum(np.maximum(r, g), b)
    sat = mx - mn

    # Aggressive border flood-fill for outer studio white + soft light-grey shadows under fences/rubble
    cand = (mn >= 224.0) & (sat <= 20.0)
    lbl, sizes, num = label_components(cand)

    border_labels = set(np.unique(lbl[0, :])) | set(np.unique(lbl[-1, :])) | \
                    set(np.unique(lbl[:, 0])) | set(np.unique(lbl[:, -1]))
    border_labels.discard(0)
    bg_mask = np.isin(lbl, list(border_labels))

    # Remove enclosed neutral white/off-white gaps trapped between rafters, rubble, wall seams, cart wheels & fences
    # (Preserves warm cream plaster walls & stone masonry which have higher saturation / warmth & lower B-R balance!)
    min_area = 12 if is_bridge else 4
    flat_lbl = lbl.ravel()
    sum_mn = np.bincount(flat_lbl, weights=mn.ravel(), minlength=num + 1)
    sum_br = np.bincount(flat_lbl, weights=(b - r).ravel(), minlength=num + 1)
    sum_sat = np.bincount(flat_lbl, weights=sat.ravel(), minlength=num + 1)
    interior_ids = []
    for i in range(1, num + 1):
        if i in border_labels or sizes[i] < min_area:
            continue
        mean_mn = sum_mn[i] / sizes[i]
        mean_br = sum_br[i] / sizes[i]
        mean_sat = sum_sat[i] / sizes[i]
        if (mean_mn >= 234.0 and mean_sat <= 14.0 and abs(mean_br) <= 10.0) or \
           (mean_mn >= 242.0 and abs(mean_br) <= 14.0):
            interior_ids.append(i)
    if interior_ids:
        bg_mask |= np.isin(lbl, interior_ids)

    # Extra surgical pass for homesteads: catch tiny shadowed neutral-white background pockets (RGB >= 200, sat <= 11)
    # strictly surrounded by very dark charcoal/wood/rubble (e.g. rubble pile gap, cart wheel spokes, between rafters, wall seam!)
    if not is_bridge:
        lum_raw = 0.299 * r + 0.587 * g + 0.114 * b
        # Never touch the bright cream plaster facade zones — only pockets bordered strongly by dark wood/shadow (< 90 lum)
        p_cand = (~bg_mask) & (mn >= 202.0) & (sat <= 12.0) & (np.abs(b - r) <= 9.0)
        plbl, psizes, pnum = label_components(p_cand)
        if pnum > 0:
            dark_px = (lum_raw < 95.0) & (~bg_mask)
            near_dark = dilate_mask(dark_px, 2)
            near_bg = dilate_mask(bg_mask, 2)
            kill_p = []
            for i in range(1, pnum + 1):
                if psizes[i] < 2 or psizes[i] > 1800:
                    continue
                pm = plbl == i
                # Either touches existing background OR >42% of its perimeter pixels sit right beside dark rubble/rafters/shadows
                pm_ring = dilate_mask(pm, 1) & (~pm)
                ring_cnt = max(1, int(pm_ring.sum()))
                dark_frac = float((pm_ring & near_dark).sum()) / ring_cnt
                bg_touch = bool((pm & near_bg).any())
                mean_sat_p = float(sat[pm].mean())
                mean_mn_p = float(mn[pm].mean())
                if (bg_touch and mean_sat_p <= 10.0 and mean_mn_p >= 210.0) or \
                   (dark_frac >= 0.36 and mean_sat_p <= 9.0 and mean_mn_p >= 214.0):
                    kill_p.append(i)
            if kill_p:
                bg_mask |= np.isin(plbl, kill_p)

    alpha = np.where(bg_mask, 0.0, 1.0).astype(np.float32)
    dilated = dilate_mask(bg_mask, 2)
    ring = dilated & (~bg_mask)
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    soft_a = np.clip((250.0 - lum) / 56.0, 0.0, 1.0)
    fringe = ring & (sat <= 24.0) & (lum >= 190.0)
    alpha = np.where(fringe, soft_a, alpha)
    # Second inner tight 1px anti-halo pass for stubborn pure-white rim pixels next to dark timber/rubble
    ring1 = dilate_mask(bg_mask, 1) & (~bg_mask)
    alpha = np.where(ring1 & (sat <= 16.0) & (lum >= 178.0), np.minimum(alpha, np.clip((232.0 - lum) / 58.0, 0.0, 1.0)), alpha)

    alpha_bin = alpha > 0.15
    albl, asizes, anum = label_components(alpha_bin)
    if anum > 1:
        keep_ids = np.where(asizes >= 28)[0]
        keep_ids = keep_ids[keep_ids != 0]
        keep_mask = np.isin(albl, keep_ids)
        alpha = np.where(dilate_mask(keep_mask, 1), alpha, 0.0)

    edge = (alpha > 0.02) & (alpha < 0.96)
    safe_a = np.maximum(alpha, 0.18)
    r2 = np.where(edge, np.clip((r - 255.0 * (1.0 - alpha)) / safe_a, 0.0, 255.0), r)
    g2 = np.where(edge, np.clip((g - 255.0 * (1.0 - alpha)) / safe_a, 0.0, 255.0), g)
    b2 = np.where(edge, np.clip((b - 255.0 * (1.0 - alpha)) / safe_a, 0.0, 255.0), b)

    out = Image.fromarray(np.stack([r2, g2, b2, alpha * 255.0], axis=-1).astype(np.uint8), 'RGBA')
    bbox = out.getbbox()
    assert bbox, f'Empty cutout for {path}'
    x0, y0, x1, y1 = bbox
    pad = 2
    crop = out.crop((max(0, x0 - pad), max(0, y0 - pad), min(w, x1 + pad), min(h, y1 + pad)))
    cw, ch = crop.size
    sc = max_side / max(cw, ch)
    return crop.resize((max(1, round(cw * sc)), max(1, round(ch * sc))), Image.Resampling.LANCZOS)


def make_qc(saved: dict[str, Image.Image]):
    # 1. Homesteads sheet on olive Pelennor grass
    cell = 260
    sheet = Image.new('RGBA', (cell * 4, cell), (72, 80, 48, 255))
    dr = ImageDraw.Draw(sheet)
    for i in range(4):
        im = saved[f'homestead_{i + 1}']
        tw, th = im.size
        sc = min((cell - 24) / tw, (cell - 32) / th)
        rs = im.resize((round(tw * sc), round(th * sc)), Image.Resampling.LANCZOS)
        sheet.alpha_composite(rs, (i * cell + (cell - rs.width) // 2, cell - 14 - rs.height))
        dr.text((i * cell + 10, 8), f'homestead_{i + 1}', fill=(255, 240, 190, 255))
    hp = SCRATCH / 'qc_homesteads.jpg'
    sheet.convert('RGB').save(hp, quality=92)

    # 2. Bridge span preview dropped between the two osg_bridge.png bridgeheads at exact world proportions
    br_im = Image.open(GAME_DIR / 'osg_bridge.png').convert('RGBA')
    bw = 245
    bh = round(bw * br_im.height / br_im.width)
    br_l = br_im.resize((bw, bh), Image.Resampling.LANCZOS)
    br_r = br_l.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    sp = saved['osg_bridge_span']
    sw = 345
    sh = round(sw * sp.height / sp.width)
    sp_r = sp.resize((sw, sh), Image.Resampling.LANCZOS)

    canvas = Image.new('RGBA', (960, 480), (54, 88, 92, 255))
    cx, cy = 480, 280
    # Relative to midpoint (5613.7, 2022.5):
    # west bridgehead center: (-198, -37.5), east bridgehead center: (+198, +37.5)
    wl_x, wl_y = cx - 198, cy - 37
    el_x, el_y = cx + 198, cy + 37
    # Draw span FIRST (behind side tower tops), then bridgeheads
    canvas.alpha_composite(sp_r, (round(cx - sw / 2), round(cy + sh * 0.24 - sh - 6)))
    canvas.alpha_composite(br_l, (round(wl_x - bw / 2), round(wl_y + bh * 0.24 - bh)))
    canvas.alpha_composite(br_r, (round(el_x - bw / 2), round(el_y + bh * 0.24 - bh)))
    bp = SCRATCH / 'qc_bridge_fit.jpg'
    canvas.convert('RGB').save(bp, quality=92)
    print('Saved QC:', hp, bp)


def main():
    saved = {}
    for name, (src, ms, is_br) in SOURCES.items():
        assert src.exists(), f'Missing {src}'
        im = cutout_white_bg(src, ms, is_br)
        out = GAME_DIR / f'{name}.webp'
        im.save(out, 'WEBP', quality=90, method=6)
        saved[name] = im
        print(f'  {name}.webp: {im.width}x{im.height} ({out.stat().st_size / 1024:.1f} KB)')
    make_qc(saved)


if __name__ == '__main__':
    main()
