"""Prepare repeatable ground materials and map their coverage onto the painted Pelennor."""
import base64
import re
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent
GAME = ROOT / "game"


def smooth(low, high, values):
    t = np.clip((values - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def periodic_crop(pixels, height, width, border):
    """Crossfade a small overlapping strip at each edge. Interior blades remain sharp."""
    def wrap_axis(a, span):
        result = a[:span].copy()
        weight = smooth(0, 1, np.arange(border) / border).reshape(-1, 1, 1)
        result[:border] = a[span:span + border] * (1 - weight) + a[:border] * weight
        return result

    cropped = wrap_axis(pixels, height)
    return wrap_axis(cropped.swapaxes(0, 1), width).swapaxes(0, 1)


def make_materials():
    original = Image.open(ROOT / "art-raw/pelennor-ground-materials.jpg").convert("RGB")
    half = original.width // 2
    side, patch_size, overlap = 1280, 436, 56
    result = Image.new("RGB", (side * 2, side))
    rng = np.random.default_rng(1632)
    for i in range(2):
        patch = original.crop((i * half + 4, 4, (i + 1) * half - 4, original.height - 4))
        source = np.asarray(patch, dtype=np.float32)
        blur = np.asarray(patch.filter(ImageFilter.GaussianBlur(14)), dtype=np.float32)
        mean = np.mean(blur, axis=(0, 1))
        # Neutral grey leaves the map colour intact in the canvas overlay blend.
        relief = 128 + (source - blur) * 1.42 + (blur - mean) * .40
        # Quilt irregular samples so a close view spans many different tufts.
        # Original source pixels stay sharp away from the feathered overlaps.
        span = side + overlap
        quilt = np.zeros((span, span, 3), np.float32)
        for y in range(0, span, patch_size - overlap):
            for x in range(0, span, patch_size - overlap):
                px = rng.integers(0, relief.shape[1] - patch_size)
                py = rng.integers(0, relief.shape[0] - patch_size)
                piece = relief[py:py + patch_size, px:px + patch_size]
                if rng.integers(2):
                    piece = piece[:, ::-1]
                target = quilt[y:y + patch_size, x:x + patch_size]
                h, w = target.shape[:2]
                wx = smooth(0, overlap, np.arange(w)) if x else np.ones(w)
                wy = smooth(0, overlap, np.arange(h)) if y else np.ones(h)
                weight = np.minimum(wy[:, None], wx)[..., None]
                target[:] = target * (1 - weight) + piece[:h, :w] * weight
        wrapped = periodic_crop(quilt, side, side, overlap)
        out = Image.fromarray(wrapped.clip(0, 255).astype(np.uint8))
        result.paste(out, (i * side, 0))
    result.save(GAME / "ground_materials.webp", quality=90, method=6)


def make_coverage():
    painted = Image.open(GAME / "world.jpg").convert("RGB")
    width, height = painted.width // 4, painted.height // 4
    sample = painted.resize((width, height), Image.Resampling.LANCZOS)
    red, green, blue = np.asarray(sample, dtype=np.float32).transpose(2, 0, 1)
    warmth = green - blue
    clay = (red - green) / np.maximum(6, warmth + 4)
    # Depressed, warm grooves painted into the meadow are compacted cart ruts.
    nearby_green = np.asarray(sample.getchannel("G").filter(ImageFilter.GaussianBlur(6)), dtype=np.float32)
    ruts = smooth(5, 20, nearby_green - green) * smooth(.20, .33, clay)
    earth = np.maximum(smooth(.26, .45, clay), ruts)
    coverage = smooth(7, 29, warmth) * smooth(0, 9, red - green)
    # Protect cliff faces, including sunlit limestone that shares the dirt palette.
    grid_js = (GAME / "terrain_grid.js").read_text()
    cols, rows = map(int, re.search(r"COLS=(\d+),TERRAIN_GRID_ROWS=(\d+)", grid_js).groups())
    encoded = re.search(r'TERRAIN_GRID_B64="([^"]+)"', grid_js).group(1)
    packed = np.frombuffer(base64.b64decode(encoded), dtype=np.uint8)
    cells = ((packed[:, None] >> (2 * np.arange(4))) & 3).ravel()[:rows * cols].reshape(rows, cols)
    dry = Image.fromarray(np.uint8(cells == 0) * 255).resize((width, height), Image.Resampling.BILINEAR)
    coverage *= np.asarray(dry.filter(ImageFilter.GaussianBlur(2))) / 255
    # The built-up banks carry their own flagstones and ruins.
    y, x = np.mgrid[0:height, 0:width] * 4
    yn = y / painted.height
    river = 6480 - 1520 * yn + 175 * np.sin(yn * np.pi * 2.1 + .3) - 70 * np.sin(yn * np.pi * 4.1)
    bank = np.abs(x - river)
    quays = smooth(1260, 1650, y) * (1 - smooth(2920, 3340, y)) * (1 - smooth(530, 830, bank))
    coverage *= 1 - quays
    mask = Image.new("LA", (2 * width, height))
    for i, material in enumerate((1 - earth, earth)):
        alpha = Image.fromarray(np.uint8(np.clip(coverage * material * 255, 0, 255)))
        section = Image.new("LA", alpha.size, (255, 0))
        section.putalpha(alpha)
        mask.paste(section, (width * i, 0))
    mask.save(GAME / "ground_coverage.png", optimize=True)


if __name__ == "__main__":
    make_materials()
    make_coverage()
