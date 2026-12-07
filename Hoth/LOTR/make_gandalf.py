"""Extract bespoke painted Gandalf the White sprite from magenta chroma-key render into
LOTR/game/36.png with clean edge despill, halo cleanup around the glowing staff finial,
and a comparison sheet alongside Aragorn (33.png) and Legolas (32.png)."""
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

SRC = Path(
    '/Users/danieltagg/.gemini/antigravity/brain/'
    '01f6c092-367e-4cff-a7a0-195987b3413a/'
    'gandalf_the_white_sprite_v2_1796631876519.jpg'
)
GAME_DIR = Path('LOTR/game')


def radial_glow(W, H, cx, cy, r, color_rgb, strength=1.0):
    yy, xx = np.mgrid[:H, :W].astype(np.float32)
    d = np.hypot(xx - cx, yy - cy) / max(1.0, r)
    a = np.clip(1.0 - d, 0.0, 1.0) ** 2.2 * strength
    out = np.zeros((H, W, 4), dtype=np.float32)
    out[:, :, 0] = color_rgb[0]
    out[:, :, 1] = color_rgb[1]
    out[:, :, 2] = color_rgb[2]
    out[:, :, 3] = a * 255.0
    return Image.fromarray(np.uint8(np.clip(out, 0, 255)), 'RGBA')


def main():
    im = Image.open(SRC).convert('RGBA')
    arr = np.array(im, dtype=np.float32)
    H, W = arr.shape[:2]
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    # Magenta excess metric: high on pure #FF00FF AND on pink-tinted glow halo over magenta
    rb_min = np.minimum(r, b)
    magenta_excess = rb_min - g  # pure magenta = 255; pink glow halo = 20..240; white robes/ivory = <= 12

    # Flood-fill background starting from all 4 borders through any pixel with pinkish/magenta cast
    # Gandalf's robes, skin, hair, brown boots, and silver sword have NO magenta (magenta_excess < 10 everywhere,
    # except warm skin has r > g > b so min(r,b) - g is NEGATIVE!). That means magenta_excess cleanly
    # separates the entire background AND the pinkish staff-glow halo from the painted figure!
    is_bg_cand = (magenta_excess > 16.0) & (b > g + 8.0) & (r > g + 8.0)

    bg = np.zeros((H, W), dtype=bool)
    q = deque()
    for x in range(W):
        if is_bg_cand[0, x]:
            bg[0, x] = True
            q.append((0, x))
        if is_bg_cand[H - 1, x]:
            bg[H - 1, x] = True
            q.append((H - 1, x))
    for y in range(H):
        if is_bg_cand[y, 0]:
            bg[y, 0] = True
            q.append((y, 0))
        if is_bg_cand[y, W - 1]:
            bg[y, W - 1] = True
            q.append((y, W - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < H and 0 <= nx < W and not bg[ny, nx] and is_bg_cand[ny, nx]:
                bg[ny, nx] = True
                q.append((ny, nx))

    # Also catch enclosed magenta holes (e.g. between staff, cloak, arm, robe legs)
    # Any pixel strongly magenta (magenta_excess > 28) is definitely background cutout
    strong_mag = (magenta_excess > 28.0) & (b > g + 16.0) & (r > g + 16.0)
    bg = bg | strong_mag

    # Build soft anti-aliased alpha around the boundary
    alpha = np.where(bg, 0.0, 255.0).astype(np.float32)

    # Dilate bg by 2 px to find fringe pixels and despill/feather them
    bg_img = Image.fromarray(np.uint8(bg * 255))
    dil1 = np.array(bg_img.filter(ImageFilter.MaxFilter(3))) > 0
    dil2 = np.array(bg_img.filter(ImageFilter.MaxFilter(5))) > 0
    fringe1 = dil1 & (~bg)
    fringe2 = dil2 & (~bg)

    # Soften edge alpha where pink bleed exists on 1px fringe
    pink_frac = np.clip((magenta_excess - 4.0) / 36.0, 0.0, 1.0)
    alpha = np.where(fringe1, np.clip(alpha * (1.0 - pink_frac * 0.85), 0.0, 255.0), alpha)

    # Despill any remaining magenta tint on 2px perimeter
    r2 = r.copy()
    g2 = g.copy()
    b2 = b.copy()
    spill = np.maximum(0.0, np.minimum(r2, b2) - g2)
    mask_despill = fringe2 & (spill > 2.0)
    r2 = np.where(mask_despill, np.clip(r2 - spill * 0.72, 0, 255), r2)
    b2 = np.where(mask_despill, np.clip(b2 - spill * 0.82, 0, 255), b2)

    # Also subtly despill near the staff finial tip where JPEG halo slightly warmed the outer outline
    out = np.stack([r2, g2, b2, alpha], axis=-1)
    fg = Image.fromarray(np.uint8(np.clip(out, 0, 255)), 'RGBA')

    # Find staff crystal finial center in original coordinates (bright ivory tip near top-left of staff)
    # In 1024x1024 v2 image, the staff crystal sits around x=410..445, y=105..195
    finial_mask = (~bg) & (r > 220) & (g > 210) & (np.arange(H)[:, None] < int(H * 0.23)) & (np.arange(W)[None, :] < int(W * 0.50))
    fy, fx = np.where(finial_mask)
    orb_x = float(fx.mean()) if len(fx) else W * 0.421
    orb_y = float(fy.mean()) if len(fy) else H * 0.145
    print(f'Detected staff finial center in source: ({orb_x:.1f}, {orb_y:.1f})')

    # Add a clean, subtle warm-white/gold alpha glow behind the staff finial (replacing the removed pink halo)
    glow_layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    glow_layer.alpha_composite(radial_glow(W, H, orb_x, orb_y, 72, (255, 240, 175), 0.55))
    glow_layer.alpha_composite(radial_glow(W, H, orb_x, orb_y, 34, (255, 254, 238), 0.78))
    combined = Image.alpha_composite(glow_layer, fg)

    # Crop tightly to solid foreground (alpha > 18) with small padding for the staff glow
    fg_bbox = Image.fromarray(np.uint8(alpha > 20) * 255).getbbox()
    pad = 22
    x0 = max(0, fg_bbox[0] - pad)
    y0 = max(0, fg_bbox[1] - pad)
    x1 = min(W, fg_bbox[2] + pad)
    y1 = min(H, fg_bbox[3] + pad)
    cropped = combined.crop((x0, y0, x1, y1))

    # Resize to match Aragorn (330x380) & Legolas (332x378) sprite resolution
    target_max = 385.0
    sc = target_max / max(cropped.width, cropped.height)
    final = cropped.resize((round(cropped.width * sc), round(cropped.height * sc)), Image.Resampling.LANCZOS)

    out_path = GAME_DIR / '36.png'
    final.save(out_path, optimize=True)

    # Compute normalized staff crystal position relative to bottom-center draw anchor (like mobile.js: dx = x - w/2, dy = y - h)
    orb_crop_x = (orb_x - x0) / (x1 - x0)
    orb_crop_y = (orb_y - y0) / (y1 - y0)
    gx_ratio = orb_crop_x - 0.5  # relative to sprite center
    gy_ratio = -(1.0 - orb_crop_y)  # relative to sprite bottom (negative upwards)
    print(f'Saved {out_path} ({final.width}x{final.height})')
    print(f'Normalized staff finial for mobile.js: gx = w * {gx_ratio:.3f}, gy = h * {gy_ratio:.3f}')

    # Side-by-side comparison on grass background alongside Aragorn (33.png) & Legolas (32.png)
    comp = Image.new('RGB', (780, 320), (88, 102, 58))
    for i, fn in enumerate(['33.png', '32.png', '36.png']):
        sp = Image.open(GAME_DIR / fn).convert('RGBA')
        s = 248.0 / max(sp.width, sp.height)
        sp = sp.resize((round(sp.width * s), round(sp.height * s)), Image.Resampling.LANCZOS)
        comp.paste(sp, (40 + i * 250 + (220 - sp.width) // 2, 286 - sp.height), sp)
    comp.save('LOTR/art-raw/gandalf_compare.jpg', quality=93)
    print('Saved LOTR/art-raw/gandalf_compare.jpg')


if __name__ == '__main__':
    main()
