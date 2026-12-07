"""Extract all transparent RGBA sprites from #FF00FF chroma-key 2x2 sheets, build 5600x3200 Pelennor terrain,
generate pixel-accurate 224x128 lake/mountain navigation mask, and render a verification contact sheet."""
import sys, json, base64
from pathlib import Path
from collections import deque
import numpy as np
from PIL import Image, ImageFilter, ImageDraw

ART_DIR = Path('/Users/danieltagg/.gemini/antigravity/brain/01f6c092-367e-4cff-a7a0-195987b3413a')
GAME_DIR = Path('LOTR/game')
GAME_DIR.mkdir(parents=True, exist_ok=True)


def remove_magenta(im: Image.Image) -> Image.Image:
    """High-precision magenta (#FF00FF) chroma-key with edge anti-aliasing and thorough despill."""
    rgba = np.array(im.convert('RGBA'), dtype=np.float32)
    r, g, b = rgba[:, :, 0], rgba[:, :, 1], rgba[:, :, 2]

    # Magenta excess: pure #FF00FF has min(R,B) - G = 255
    key = np.minimum(r, b) - g
    alpha = np.clip((118.0 - key) / 76.0, 0.0, 1.0)
    alpha[alpha < 0.06] = 0.0

    # Thorough magenta despill on edges and fringe pixels
    spill = np.maximum(0.0, key - 8.0)
    edge_mask = (alpha < 0.995) | (key > 34.0)
    despill_amt = np.where(alpha < 0.99, spill * 1.04, np.where(edge_mask, spill * 0.88, 0.0))
    r_new = np.clip(r - despill_amt, 0, 255)
    b_new = np.clip(b - despill_amt, 0, 255)

    out = np.stack([r_new, g, b_new, alpha * 255.0], axis=-1)
    res = Image.fromarray(np.uint8(np.clip(out, 0, 255)), mode='RGBA')

    # Remove tiny stray fragments from neighboring quadrants (e.g. a pike tip crossing the 50% boundary)
    mask = out[:, :, 3] > 28
    h_im, w_im = mask.shape
    visited = np.zeros_like(mask, dtype=bool)
    comps = []
    for y in range(h_im):
        for x in range(w_im):
            if mask[y, x] and not visited[y, x]:
                pts = []
                q = deque([(y, x)])
                visited[y, x] = True
                while q:
                    cy, cx = q.popleft()
                    pts.append((cy, cx))
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < h_im and 0 <= nx < w_im and mask[ny, nx] and not visited[ny, nx]:
                            visited[ny, nx] = True
                            q.append((ny, nx))
                comps.append(pts)
    if len(comps) > 1:
        # Keep the largest component plus any secondary component >= 3% of largest OR not touching an image border
        largest = max(len(c) for c in comps)
        for c in comps:
            touches_edge = any(y <= 3 or y >= h_im - 4 or x <= 3 or x >= w_im - 4 for y, x in c)
            if len(c) < largest * 0.04 and touches_edge:
                for y, x in c:
                    out[y, x, 3] = 0.0
                    mask[y, x] = False

    res = Image.fromarray(np.uint8(np.clip(out, 0, 255)), mode='RGBA')
    ys, xs = np.where(mask)
    if len(xs) == 0:
        return res
    pad = 2
    x0 = max(0, int(xs.min()) - pad)
    y0 = max(0, int(ys.min()) - pad)
    x1 = min(res.width, int(xs.max()) + 1 + pad)
    y1 = min(res.height, int(ys.max()) + 1 + pad)
    return res.crop((x0, y0, x1, y1))


def split_2x2(src_path: Path, specs: list[tuple[str, int, bool]]):
    """specs: list of 4 tuples (out_name, max_dim, flip_horizontal)."""
    im = Image.open(src_path).convert('RGB')
    w, h = im.size
    mx, my = w // 2, h // 2
    boxes = [
        (0, 0, mx, my),
        (mx, 0, w, my),
        (0, my, mx, h),
        (mx, my, w, h),
    ]
    for box, (name, max_dim, flip_h) in zip(boxes, specs):
        if not name:
            continue
        crop = im.crop(box)
        cleaned = remove_magenta(crop)
        if flip_h:
            cleaned = cleaned.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        if max(cleaned.width, cleaned.height) > max_dim:
            scale = max_dim / max(cleaned.width, cleaned.height)
            cleaned = cleaned.resize(
                (max(1, round(cleaned.width * scale)), max(1, round(cleaned.height * scale))),
                Image.Resampling.LANCZOS,
            )
        out_path = GAME_DIR / name
        cleaned.save(out_path, optimize=True)
        print(f'Saved {out_path} ({cleaned.width}x{cleaned.height}{", flipped" if flip_h else ""})')


def build_terrain_and_nav(src_path: Path):
    W, H = 5600, 3200
    rng = np.random.default_rng(42)
    base = Image.open(src_path).convert('RGB').resize((W, H), Image.Resampling.LANCZOS)
    base = base.filter(ImageFilter.UnsharpMask(radius=2.0, percent=115, threshold=2))

    arr = np.asarray(base, dtype=np.float32)
    g1 = np.asarray(
        Image.fromarray(rng.normal(0, 1, size=(H // 3, W // 3)).astype(np.float32)).resize((W, H), Image.Resampling.BICUBIC),
        dtype=np.float32,
    )
    g2 = rng.normal(0, 1, size=(H, W)).astype(np.float32)
    grain = g1 * 2.2 + g2 * 1.1
    is_water_hi = (arr[:, :, 2] > arr[:, :, 0] + 10) & (arr[:, :, 1] > arr[:, :, 0] + 4)
    grain = np.where(is_water_hi, grain * 0.35, grain)
    arr = np.clip(arr + grain[:, :, None], 0, 255)
    out = Image.fromarray(np.uint8(arr))
    out_path = GAME_DIR / 'world.jpg'
    out.save(out_path, quality=86, subsampling=0, optimize=True)
    print(f'Saved {out_path} ({W}x{H}, {out_path.stat().st_size // 1024} KB)')

    # Build exact 224x128 terrain classification grid (cell = 25px)
    # 0 = walkable Pelennor land, 1 = lake water, 2 = Mount Mindolluin mountain cliff
    cols, rows = 224, 128
    small = np.asarray(out.resize((cols, rows), Image.Resampling.BILINEAR), dtype=np.float32)
    r, g, b = small[:, :, 0], small[:, :, 1], small[:, :, 2]

    # Broad water candidate: teal/blue/dark-navy ocean/lake hues
    water_cand = ((b - r > 8) & (g - r > 3)) | ((b > r + 2) & (r < 62) & (g < 82)) | ((r < 38) & (g < 52) & (b < 62))

    # Keep ONLY water connected to the outer borders (left, right, bottom, top-right) so inland craters stay land!
    water = np.zeros((rows, cols), dtype=bool)
    q = deque()
    for x in range(cols):
        for y in (0, rows - 1):
            if water_cand[y, x] and not water[y, x]:
                water[y, x] = True
                q.append((y, x))
    for y in range(rows):
        for x in (0, cols - 1):
            if water_cand[y, x] and not water[y, x]:
                water[y, x] = True
                q.append((y, x))
    while q:
        cy, cx = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < rows and 0 <= nx < cols and not water[ny, nx] and water_cand[ny, nx]:
                water[ny, nx] = True
                q.append((ny, nx))

    # Fill tiny 1-cell inland holes completely surrounded by water (e.g. dark water ripples at edges)
    for _ in range(2):
        nbrs = (
            np.roll(water, 1, 0).astype(int) + np.roll(water, -1, 0).astype(int)
            + np.roll(water, 1, 1).astype(int) + np.roll(water, -1, 1).astype(int)
        )
        water = water | (nbrs >= 3)

    # Mount Mindolluin rocky cliff barrier in upper-left-center, cleanly above Minas Tirith plaza (x=2240, y=1020)
    # In grid coords (cell=25): Minas Tirith plaza center is x=89, y=40.8.
    # Mountains sit in y=0..28, x=24..118, plus western crag shoulder at x=28..56, y=22..44
    yy, xx = np.mgrid[:rows, :cols]
    sat = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    # Generous clean walkable city circle around Minas Tirith (centered at x=87, y=38 -> 2180, 960)
    city_clear = ((xx - 87) / 26.0) ** 2 + ((yy - 39) / 14.0) ** 2 < 1.0
    mtn_poly = (
        ((yy < 25) & (xx >= 22) & (xx <= 116) & (sat < 42))
        | ((yy < 36) & (xx >= 24) & (xx <= 58) & (sat < 40))
        | ((yy < 45) & (xx >= 28) & (xx <= 55) & (sat < 34))
    )
    rock = mtn_poly & (~city_clear) & (~water)
    # Smooth rock slightly
    for _ in range(2):
        rn = (
            np.roll(rock, 1, 0).astype(int) + np.roll(rock, -1, 0).astype(int)
            + np.roll(rock, 1, 1).astype(int) + np.roll(rock, -1, 1).astype(int)
        )
        rock = (rock | (rn >= 3)) & (~city_clear) & (~water)

    # Classify grid: 0=land, 1=water, 2=mountain
    grid = np.zeros((rows, cols), dtype=np.uint8)
    grid[water] = 1
    grid[rock] = 2

    # Pack 2 bits per cell (4 cells per byte) -> 7168 bytes -> ~9.5 KB base64!
    flat = grid.flatten()
    packed = bytearray((len(flat) + 3) // 4)
    for i, val in enumerate(flat):
        packed[i >> 2] |= int(val & 3) << ((i & 3) * 2)
    b64 = base64.b64encode(bytes(packed)).decode('ascii')

    nav_js = (
        '// Auto-generated pixel-accurate 224x128 terrain classification grid (cell=25px, 5600x3200)\n'
        '// 0 = walkable Pelennor land, 1 = surrounding lake water, 2 = Mount Mindolluin cliffs\n'
        f'const TERRAIN_GRID_COLS={cols},TERRAIN_GRID_ROWS={rows},TERRAIN_CELL=25;\n'
        f'const TERRAIN_GRID_B64="{b64}";\n'
    )
    (GAME_DIR / 'terrain_grid.js').write_text(nav_js)
    print(f'Saved LOTR/game/terrain_grid.js (land={(grid==0).sum()}, water={(grid==1).sum()}, mtn={(grid==2).sum()})')

    # Save clean diagnostic overlay with Minas Tirith + Great Gate + Lake Landing markers
    diag = np.asarray(out.resize((cols * 4, rows * 4), Image.Resampling.BILINEAR)).copy()
    w4 = np.repeat(np.repeat(grid == 1, 4, axis=0), 4, axis=1)
    r4 = np.repeat(np.repeat(grid == 2, 4, axis=0), 4, axis=1)
    diag[w4] = (diag[w4] * 0.48 + np.array([20, 150, 255]) * 0.52).astype(np.uint8)
    diag[r4] = (diag[r4] * 0.48 + np.array([255, 65, 65]) * 0.52).astype(np.uint8)
    im_diag = Image.fromarray(diag)
    dr = ImageDraw.Draw(im_diag)
    sx, sy = (cols * 4) / W, (rows * 4) / H
    # Mark Minas Tirith Citadel (2240, 1020) and Great Gate (2480, 1300)
    for (mx, my, col, lbl) in [
        (2240, 1020, (255, 255, 255), 'CITADEL'),
        (2480, 1300, (255, 220, 90), 'GATE'),
        (4380, 1980, (255, 90, 40), 'E-LAND'),
        (3980, 2400, (255, 90, 40), 'SE-LAND'),
        (2560, 2660, (255, 90, 40), 'S-LAND'),
        (1140, 2420, (255, 90, 40), 'SW-LAND'),
        (980, 1660, (255, 90, 40), 'W-LAND'),
        (4380, 660, (255, 90, 40), 'NE-LAND'),
    ]:
        px, py = mx * sx, my * sy
        dr.ellipse((px - 7, py - 7, px + 7, py + 7), fill=col, outline=(0, 0, 0))
        dr.text((px + 9, py - 6), lbl, fill=col)
    im_diag.save('LOTR/art-raw/terrain_mask_final.jpg', quality=90)
    print('Saved LOTR/art-raw/terrain_mask_final.jpg')


def build_contact_sheet():
    names = [f'{i}.png' for i in range(36)] + ['eagle.png', 'wagon.png', 'corsair.png', 'iron-ingot.png']
    cols, rows = 8, 5
    cell = 180
    sheet = Image.new('RGB', (cols * cell, rows * cell), (68, 86, 54))
    dr = ImageDraw.Draw(sheet)
    for idx, name in enumerate(names):
        p = GAME_DIR / name
        if not p.exists():
            continue
        im = Image.open(p).convert('RGBA')
        scale = min((cell - 24) / im.width, (cell - 34) / im.height)
        nw, nh = max(1, round(im.width * scale)), max(1, round(im.height * scale))
        im = im.resize((nw, nh), Image.Resampling.LANCZOS)
        gx, gy = (idx % cols) * cell, (idx // cols) * cell
        sheet.paste(im, (gx + (cell - nw) // 2, gy + (cell - 18 - nh) // 2), im)
        dr.rectangle((gx, gy, gx + cell - 1, gy + cell - 1), outline=(42, 54, 34))
        dr.text((gx + 6, gy + cell - 16), name, fill=(245, 240, 215))
    sheet.save('LOTR/art-raw/sprite_contact_sheet.jpg', quality=92)
    print('Saved LOTR/art-raw/sprite_contact_sheet.jpg')


if __name__ == '__main__':
    build_terrain_and_nav(ART_DIR / 'pelennor_base_v3_1796606447261.jpg')

    # Buildings (0..15)
    split_2x2(ART_DIR / 'good_buildings_1_1796606405271.jpg', [
        ('0.png', 520, False), ('1.png', 480, False), ('2.png', 420, False), ('3.png', 460, False),
    ])
    split_2x2(ART_DIR / 'good_buildings_2_clean_1796606421139.jpg', [
        ('4.png', 460, False), ('5.png', 460, False), ('6.png', 460, False), ('7.png', 460, False),
    ])
    split_2x2(ART_DIR / 'mordor_buildings_1_clean_1796606420568.jpg', [
        ('10.png', 500, False), ('11.png', 480, False), ('12.png', 480, False), ('13.png', 480, False),
    ])
    split_2x2(ART_DIR / 'mordor_buildings_2_1796606406675.jpg', [
        ('9.png', 520, False), ('14.png', 420, False), ('15.png', 450, False), ('8.png', 360, False),
    ])

    # Good Units (16..21) + Eagle + Wagon -> all face RIGHT
    split_2x2(ART_DIR / 'good_units_1_1796606492621.jpg', [
        ('16.png', 320, False), ('17.png', 320, False), ('18.png', 340, False), ('19.png', 340, False),
    ])
    split_2x2(ART_DIR / 'good_units_2_v3_1796606494517.jpg', [
        ('20.png', 380, False), ('21.png', 400, True), ('eagle.png', 440, False), ('wagon.png', 360, False),
    ])

    # Mordor Units (22..30) -> all face LEFT
    split_2x2(ART_DIR / 'mordor_units_1_v3_1796606498596.jpg', [
        ('22.png', 320, True), ('23.png', 320, True), ('24.png', 340, True), ('25.png', 340, True),
    ])
    split_2x2(ART_DIR / 'mordor_heavy_v2_1796606474548.jpg', [
        ('28.png', 500, False), ('26.png', 400, False), ('29.png', 480, False), ('27.png', 400, False),
    ])

    # Nazgûl Fellbeast (30), Witch-king (35), Gothmog (34), Corsair Ship -> face LEFT
    split_2x2(ART_DIR / 'heroes_evil_air_v2_1796606480946.jpg', [
        ('30.png', 460, False), ('35.png', 420, False), ('34.png', 380, False), ('corsair.png', 420, False),
    ])

    # Good Heroes: Aragorn (33), Legolas (32), Gimli (31), Iron Ingot Icon -> face RIGHT
    split_2x2(ART_DIR / 'heroes_good_1796606457918.jpg', [
        ('33.png', 380, False), ('32.png', 380, False), ('31.png', 360, False), ('iron-ingot.png', 200, False),
    ])

    build_contact_sheet()
