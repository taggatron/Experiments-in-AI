"""Extract & animate Éomer (42), Éowyn (43), and Army of the Dead Cluster (44):
  - 42.png + motion_42.webp (Éomer on Firefoot — 24f rigid 4-leg IK gallop + cape/tail/plume flow)
  - 43.png + motion_43.webp (Éowyn on dappled grey — 24f rigid 4-leg IK gallop + cape/hair/tail flow)
  - 44.png + motion_44.webp (Army of the Dead 5-warrior spectral cluster — 24f eerie surging/hovering ghost horde!)
"""
from collections import deque
from math import cos, pi, sin
from pathlib import Path
import shutil
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
GAME = ROOT / 'game'
RAW = ROOT / 'art-raw'
ARTIFACT_DIR = Path('/Users/danieltagg/.gemini/antigravity/brain/63560ea6-0ce2-4e23-beaa-698e96892a06')

SRC_FILES = {
    '42': ARTIFACT_DIR / 'eomer_firefoot_final_1797170807529.jpg',
    '43': ARTIFACT_DIR / 'eowyn_rohan_cavalry_sprite_v3_1797170825170.jpg',
    '44': ARTIFACT_DIR / 'army_of_the_dead_rts_cluster_v3_1797170801976.jpg',
}


def extract_magenta_studio(src_path: Path, max_dim: int = 420) -> Image.Image:
    """Clean border-flood studio magenta (#FF00FF) chroma-key + full despill (ZERO pink halo!)."""
    im = Image.open(src_path).convert('RGBA')
    arr = np.asarray(im, dtype=np.float32)
    h, w = arr.shape[:2]
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    # Magenta score: how close pixel is to studio #FF00FF (high R & B, low G)
    mag_excess = np.minimum(r, b) - g
    is_bg_cand = (mag_excess > 55.0) & (r > 135.0) & (b > 135.0)

    # Flood fill strictly from image borders so interior specular/brown/gold pixels are 100% protected!
    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if is_bg_cand[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if is_bg_cand[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    # Also capture enclosed magenta holes (e.g. between horse legs / tail hair / reins / sword & shield!)
    inner_holes = (mag_excess > 48.0) & (r > 105.0) & (b > 105.0) & (g < 85.0)
    bg_mask = visited | inner_holes

    # Soft anti-aliased alpha matte along boundary + complete magenta spill removal
    bg_dil = np.asarray(Image.fromarray(bg_mask.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(7)), dtype=np.float32) > 10
    alpha = np.where(bg_mask, 0.0, 255.0).astype(np.float32)

    # Soft edge transition for semi-magenta AA border pixels
    edge_zone = bg_dil & (~bg_mask)
    edge_mag = np.clip((mag_excess - 18.0) / 95.0, 0.0, 1.0)
    alpha = np.where(edge_zone, np.clip((1.0 - edge_mag * 1.15) * 255.0, 0.0, 255.0), alpha)

    # Despill ALL magenta spill in 5px border zone
    despill_zone = np.asarray(Image.fromarray(bg_mask.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(11)), dtype=np.float32) > 10
    spill = np.maximum(0.0, np.minimum(r, b) - g)
    fix = despill_zone & (spill > 6.0)
    # Clamp R and B down cleanly to neutral/green-matched luminance on edge pixels
    cap = np.maximum(g, 0.30 * r + 0.58 * g + 0.12 * b)
    arr[fix, 0] = np.minimum(arr[fix, 0], cap[fix])
    arr[fix, 2] = np.minimum(arr[fix, 2], cap[fix])
    arr[:, :, 3] = alpha

    # Clean tiny stray specks & tight crop
    out = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    bbox = out.getbbox()
    if bbox:
        out = out.crop(bbox)
    # Scale crisply to match Rider of Rohan (20.png: ~380x315)
    ow, oh = out.size
    sc = max_dim / max(ow, oh)
    out = out.resize((round(ow * sc), round(oh * sc)), Image.Resampling.LANCZOS)
    return out


def extract_spectral_void(src_path: Path, max_dim: int = 440) -> Image.Image:
    """Extract glowing emerald Army of the Dead cluster cleanly from pitch-black (#000000) void!
    Solid ghostly armor stays 95-100% opaque while outer ectoplasmic smoke wisps stay smoothly translucent!"""
    im = Image.open(src_path).convert('RGB')
    arr = np.asarray(im, dtype=np.float32)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    # Max channel & spectral emerald luminance
    mx = np.maximum(np.maximum(r, g), b)
    lum = 0.20 * r + 0.62 * g + 0.18 * b

    # Solid core of warriors (opaque armor/cloaks/shields/blades) + smooth translucent ectoplasm wisp falloff!
    # Background void is < 10; wisps are 12..55; solid ghostly armor is > 55!
    alpha_f = np.clip((mx - 10.0) / 52.0, 0.0, 1.0)
    # Power curve gives solid figures crisp presence while keeping outer ghostly tendrils gossamer translucent
    alpha_f = np.where(mx > 46.0, np.clip(0.84 + 0.16 * (mx - 46.0) / 80.0, 0.0, 1.0), np.power(alpha_f, 1.15) * 0.84)

    # Un-premultiply dark background out of semi-transparent emerald wisps so they glow bright jade over Pelennor grass!
    safe_a = np.maximum(alpha_f, 0.18)
    rgb = np.stack([r, g, b], axis=-1)
    # Gentle un-premultiplication only in the misty alpha band (0.04..0.88)
    wisp_boost = np.where(alpha_f > 0.03, np.minimum(1.85, 1.0 / safe_a), 1.0)
    rgb_clean = np.clip(rgb * (0.55 + 0.45 * wisp_boost[:, :, None]), 0.0, 255.0)
    # Boost ghostly emerald/cyan saturation slightly on wisps so they read unmistakably undead over bright Pelennor turf
    rgb_clean[:, :, 1] = np.clip(rgb_clean[:, :, 1] * 1.08, 0.0, 255.0)
    rgb_clean[:, :, 2] = np.clip(rgb_clean[:, :, 2] * 1.05, 0.0, 255.0)

    rgba = np.dstack([rgb_clean, alpha_f * 255.0])
    rgba[mx < 11.0, 3] = 0.0
    out = Image.fromarray(np.uint8(np.clip(rgba, 0, 255)), 'RGBA')
    bbox = out.getbbox()
    if bbox:
        out = out.crop(bbox)
    ow, oh = out.size
    sc = max_dim / max(ow, oh)
    out = out.resize((round(ow * sc), round(oh * sc)), Image.Resampling.LANCZOS)
    return out


def save_grid(im: Image.Image, out_path: Path):
    w, h = im.size
    bg = Image.new('RGB', (w, h), (34, 42, 38))
    bg.paste(im, (0, 0), im)
    dr = ImageDraw.Draw(bg)
    for p in range(10, 100, 10):
        x = int(w * p / 100)
        y = int(h * p / 100)
        dr.line([(x, 0), (x, h)], fill=(255, 220, 60), width=1)
        dr.line([(0, y), (w, y)], fill=(255, 220, 60), width=1)
        dr.text((x + 2, 2), str(p), fill=(255, 255, 80))
        dr.text((2, y + 2), str(p), fill=(255, 255, 80))
    bg.save(out_path, quality=92)


def extract_all():
    RAW.mkdir(exist_ok=True)
    for k, src in SRC_FILES.items():
        shutil.copy2(src, RAW / f'ai_unit_{k}_raw.jpg')
    im42 = extract_magenta_studio(SRC_FILES['42'], max_dim=400)
    im43 = extract_magenta_studio(SRC_FILES['43'], max_dim=395)
    im44 = extract_spectral_void(SRC_FILES['44'], max_dim=430)
    im42.save(GAME / '42.png', optimize=True)
    im43.save(GAME / '43.png', optimize=True)
    im44.save(GAME / '44.png', optimize=True)
    print('Saved 42.png:', im42.size, '43.png:', im43.size, '44.png:', im44.size)
    save_grid(im42, RAW / 'qc_42_grid.jpg')
    save_grid(im43, RAW / 'qc_43_grid.jpg')
    save_grid(im44, RAW / 'qc_44_grid.jpg')


def bake_dead_cluster_motion(im44: Image.Image) -> Image.Image:
    """Build 24-frame spectral surging motion_44.webp for the 5-warrior Army of the Dead cluster!
    Uses Voronoi/soft-anchor assignment to the 5 individual Oathbreaker warriors so each ghost glides,
    hovers, and surges forward with independent phase — strictly rigid Euclidean motion (ZERO squishing!)."""
    import sys
    sys.path.insert(0, str(ROOT))
    from rigid_motion import make_placer

    FRAMES = 24
    TAU = 2.0 * pi
    resolution = 256
    w, h = [round(d * resolution / max(im44.size) / 8) * 8 for d in im44.size]
    pad = 0.125
    px, py = round(w * pad), round(h * pad)
    fw, fh = w + 2 * px, h + 2 * py
    sheet = Image.new('RGBA', (6 * fw, 4 * fh))

    iw, ih = im44.size
    arr = np.asarray(im44.convert('RGBA'), dtype=np.float32)
    yy, xx = np.mgrid[:ih, :iw].astype(np.float32)
    u = xx / iw * 100.0
    v = yy / ih * 100.0

    # 5 ghostly warriors ordered back-to-front (anchor_u, anchor_v, weight_scale_u, weight_scale_v, phase_off, bob_px, lean_deg, sway_px)
    warriors = [
        (45.0, 32.0, 16.0, 22.0, 0.15, 4.8, 2.2, 3.4),  # Back-center sword+shield
        (20.0, 48.0, 14.0, 22.0, 0.55, 5.2, 2.5, 3.8),  # Back-left swordsman
        (76.0, 47.0, 15.0, 20.0, 0.80, 4.6, 2.1, 3.2),  # Back-right spearman
        (36.0, 72.0, 18.0, 20.0, 0.35, 5.6, 2.8, 4.2),  # Front-left spearman
        (64.0, 62.0, 15.0, 24.0, 0.00, 5.8, 2.6, 4.0),  # Front-right Crowned King of the Dead
    ]

    # Soft partition of alpha across the 5 spectral warriors (sum of weights = 1.0 everywhere -> seamless!)
    scores = []
    for wu, wv, su, sv, *_ in warriors:
        d2 = ((u - wu) / su) ** 2 + ((v - wv) / sv) ** 2
        scores.append(np.exp(-d2 * 2.2))
    w_sum = np.maximum(1e-6, sum(scores))
    layers = []
    for idx, sc_m in enumerate(scores):
        frac = sc_m / w_sum
        la = arr.copy()
        la[:, :, 3] *= frac
        layers.append(Image.fromarray(np.uint8(np.clip(la, 0, 255)), 'RGBA'))

    place_rigid = make_placer(im44.size, (w, h), fw, fh, px, py)

    for frame in range(FRAMES):
        ph = frame / FRAMES
        pose = Image.new('RGBA', (fw, fh), (0, 0, 0, 0))
        for idx, (wu, wv, su, sv, ph_off, bob, lean_deg, sway) in enumerate(warriors):
            ang_ph = TAU * (ph + ph_off)
            piv = (wu * iw / 100.0, wv * ih / 100.0)
            dx = sin(ang_ph) * sway
            dy = -cos(ang_ph) * bob - 1.5
            rot_rad = sin(ang_ph + 0.4) * (lean_deg * pi / 180.0)
            dst = (piv[0] + dx, piv[1] + dy)
            piece = place_rigid(layers[idx], piv, dst, rot_rad)
            pose.alpha_composite(piece)
        sheet.paste(pose, (frame % 6 * fw, frame // 6 * fh))

    out_p = GAME / 'motion_44.webp'
    sheet.save(out_p, quality=89, method=5)
    print(f'Baked spectral motion_44.webp ({sheet.width}x{sheet.height}, 24 frames)')
    return sheet


def bake_all():
    import sys
    sys.path.insert(0, str(ROOT))
    import build_motion_art as bma

    extract_all()
    bma.bake('42')
    bma.bake('43')
    im44 = Image.open(GAME / '44.png').convert('RGBA')
    bake_dead_cluster_motion(im44)

    # Build 3x6 contact QC strip of motion_42, motion_43, motion_44!
    rows = []
    for k in ('42', '43', '44'):
        sh = Image.open(GAME / f'motion_{k}.webp').convert('RGBA')
        fw, fh = sh.width // 6, sh.height // 4
        row = Image.new('RGB', (6 * 150, 150), (42, 52, 44))
        for idx, f in enumerate([0, 4, 8, 12, 16, 20]):
            cell = sh.crop((f % 6 * fw, f // 6 * fh, (f % 6 + 1) * fw, (f // 6 + 1) * fh))
            cell.thumbnail((144, 144), Image.Resampling.LANCZOS)
            row.paste(cell, (idx * 150 + (150 - cell.width) // 2, (150 - cell.height) // 2), cell)
        rows.append(row)
    qc = Image.new('RGB', (6 * 150, 3 * 150))
    for i, r in enumerate(rows):
        qc.paste(r, (0, i * 150))
    qc.save(RAW / 'qc_rohan_dead_motion.jpg', quality=92)
    print('Saved LOTR/art-raw/qc_rohan_dead_motion.jpg')


if __name__ == '__main__':
    bake_all()
