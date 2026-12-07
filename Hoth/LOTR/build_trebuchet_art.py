"""Professional Hollywood chroma-key matting & spill-suppression pipeline for the photorealistic
Gondorian Counterweight Trebuchet (LOTR/game/38.png).

Uses true color-difference chroma-keying (Vlahos-style green-screen matte) + selective green-spill
suppression on semi-transparent boundary pixels + gentle contrast/warmth calibration matching
Minas Tirith's 0.png, 1.png, 2.png, and 21.png — preserving every thin braided hemp rope and
forged iron chain link with ZERO green halo!
"""
from pathlib import Path
import shutil
import numpy as np
from PIL import Image

RAW_DIR = Path('LOTR/art-raw')
GAME_DIR = Path('LOTR/game')
SRC_ARTIFACT = Path('/Users/danieltagg/.gemini/antigravity/brain/63560ea6-0ce2-4e23-beaa-698e96892a06/gondorian_trebuchet_iso_1796681415322.jpg')


def chroma_key_green(im_rgb: Image.Image) -> Image.Image:
    """Studio-grade green-screen alpha matte + despill preserving razor-thin ropes & chains."""
    arr = np.asarray(im_rgb.convert('RGB'), dtype=np.float32) / 255.0
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    # Green excess over max(R, B) — pure #00FF00 has g_excess = 1.0, oak/iron/stone/navy have <= 0.04!
    rb_max = np.maximum(r, b)
    rb_avg = 0.5 * (r + b)
    g_excess = g - rb_max

    # Smooth Vlahos alpha matte:
    # g_excess <= 0.08 -> fully opaque (alpha = 1.0)
    # g_excess >= 0.34 -> fully transparent background (alpha = 0.0)
    # Between 0.08 and 0.34 -> smooth anti-aliased edge transparency for thin ropes & chains!
    t = np.clip((g_excess - 0.075) / (0.31 - 0.075), 0.0, 1.0)
    alpha = 1.0 - (t * t * (3.0 - 2.0 * t))

    # Also ensure bright neon green pixels with tiny RGB bleed are cleanly zeroed
    neon_bg = (g > 0.72) & (g_excess > 0.30)
    alpha = np.where(neon_bg, 0.0, alpha)

    # Hollywood Green-Spill Suppression (removes green bounce light on rope/timber/iron silhouettes!):
    # On wood/stone/iron/navy, G never legitimately exceeds max(R, B) by much; cap G gracefully
    # toward a warm-neutral weighted blend of R & B wherever green spill is detected.
    spill = np.maximum(0.0, g - np.maximum(r * 0.98 + 0.01, b * 0.95 + 0.01))
    # Preserve natural warm oak/stone tint (G sits nicely between R and B, roughly 0.62*R + 0.38*B for oak/stone)
    g_clean = g - spill * 1.08
    # Un-premultiply edge background green contribution on partially transparent boundary pixels!
    # Observed pixel C = a * F + (1 - a) * (0, 1, 0) -> subtract (1 - a) green bias!
    edge_mask = (alpha > 0.02) & (alpha < 0.98)
    g_unmix = np.where(edge_mask, np.clip((g - (1.0 - alpha) * 0.92) / np.maximum(alpha, 0.15), 0.0, 1.0), g_clean)
    # Use the stricter (less-green) of despill & unmix so ZERO green halo survives!
    g_final = np.minimum(g_clean, np.where(edge_mask, np.minimum(g_unmix, rb_max * 0.98), g_clean))

    # Slight warm restoration on heavily despilled edge pixels so thin hemp ropes stay golden-brown, not magenta
    spill_amt = np.clip(g - g_final, 0.0, 1.0)
    r_final = np.clip(r + spill_amt * 0.14, 0.0, 1.0)
    b_final = np.clip(b - spill_amt * 0.06, 0.0, 1.0)
    g_final = np.clip(g_final, 0.0, 1.0)

    # Subtle Pelennor daylight calibration (match 21.png / 0.png crisp sunlit warmth)
    rgb_out = np.stack([r_final, g_final, b_final], axis=-1)
    rgb_out = np.clip((rgb_out - 0.5) * 1.05 + 0.5, 0.0, 1.0)

    # Clean tiny stray alpha dust (< 0.04)
    alpha = np.where(alpha < 0.04, 0.0, alpha)

    rgba = np.zeros((arr.shape[0], arr.shape[1], 4), dtype=np.uint8)
    rgba[:, :, :3] = np.uint8(np.clip(rgb_out * 255.0, 0, 255))
    rgba[:, :, 3] = np.uint8(np.clip(alpha * 255.0, 0, 255))
    return Image.fromarray(rgba, 'RGBA')


def main():
    raw_dst = RAW_DIR / 'ai_trebuchet_raw.jpg'
    if SRC_ARTIFACT.exists():
        shutil.copy2(SRC_ARTIFACT, raw_dst)
    im_raw = Image.open(raw_dst).convert('RGB')
    keyed = chroma_key_green(im_raw)

    # Tight-crop to exact non-transparent bounding box with 6px breathing margin
    a = np.asarray(keyed)[:, :, 3]
    ys, xs = np.where(a > 12)
    pad = 8
    x0 = max(0, int(xs.min()) - pad)
    y0 = max(0, int(ys.min()) - pad)
    x1 = min(keyed.width, int(xs.max()) + pad + 1)
    y1 = min(keyed.height, int(ys.max()) + pad + 1)
    crop = keyed.crop((x0, y0, x1, y1))

    # Resize crisply to 360px wide (matching 21.png/0.png/1.png crisp high-res game sprites!)
    target_w = 360
    target_h = int(round(crop.height * target_w / crop.width))
    final_im = crop.resize((target_w, target_h), Image.Resampling.LANCZOS)
    out_path = GAME_DIR / '38.png'
    final_im.save(out_path, optimize=True)

    # Generate side-by-side composite inspection preview over Minas Tirith pale stone & dark Pelennor turf!
    prev = Image.new('RGBA', (target_w * 2 + 48, target_h + 48), (0, 0, 0, 255))
    # Left half: Minas Tirith pale limestone pavement backdrop
    stone = Image.open(GAME_DIR / 'mt_pave.jpg').convert('RGBA').resize((target_w + 24, target_h + 48))
    prev.paste(stone, (0, 0))
    # Right half: dark olive Pelennor / shadow backdrop (ruthlessly exposes any green halo!)
    dark_bg = Image.new('RGBA', (target_w + 24, target_h + 48), (44, 48, 34, 255))
    prev.paste(dark_bg, (target_w + 24, 0))
    prev.alpha_composite(final_im, (12, 24))
    prev.alpha_composite(final_im, (target_w + 36, 24))
    prev.convert('RGB').save(RAW_DIR / 'trebuchet_keyed_preview.jpg', quality=95)
    print(f'Saved {out_path} ({final_im.width}x{final_im.height}, {out_path.stat().st_size // 1024} KB) & trebuchet_keyed_preview.jpg')


if __name__ == '__main__':
    main()
