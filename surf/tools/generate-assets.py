#!/usr/bin/env python3
"""
Generate strictly compliant Apple App Store, Google Play Store, and PWA icons,
adaptive launcher assets, splash screens, and store graphics from live engine renders.

Enforces:
- Full-bleed opaque RGB (colorType=2, zero alpha, zero tRNS) for:
  * ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png (1024x1024)
  * ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732*.png (2732x2732)
  * store/play-store/icon-512.png (512x512)
  * store/play-store/feature-graphic-1024x500.png (1024x500)
- Feathered 61.1% safe-circle RGBA adaptive foregrounds for Android mdpi..xxxhdpi
- Matching Android legacy launcher icons & splash drawables
- PWA icons in public/icons/
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
BRAND = ROOT / "output" / "branding"


def save_opaque_rgb(img: Image.Image, dest: Path):
    dest.parent.mkdir(parents=True, exist_ok=True)
    rgb = img.convert("RGB")
    # Save explicitly without transparency / tRNS chunk.
    rgb.save(dest, format="PNG", optimize=True)


def save_rgba(img: Image.Image, dest: Path):
    dest.parent.mkdir(parents=True, exist_ok=True)
    img.convert("RGBA").save(dest, format="PNG", optimize=True)


def polish_icon(raw: Image.Image) -> Image.Image:
    # Subtle contrast & vibrance lift for crisp small-size home screen readability,
    # keeping full-bleed square edges with zero baked borders or rounded corners.
    img = raw.convert("RGB").resize((1024, 1024), Image.Resampling.LANCZOS)
    img = ImageEnhance.Contrast(img).enhance(1.08)
    img = ImageEnhance.Color(img).enhance(1.12)
    img = ImageEnhance.Sharpness(img).enhance(1.10)
    return img


def make_adaptive_foreground(adaptive_rgb: Image.Image, size: int) -> Image.Image:
    """Fill the 108dp adaptive canvas with full-bleed ocean art centered for the 66dp safe circle.

    Feathers alpha strictly inside the outer bleed margin (86% -> 99.5% radius), outside
    both the 66.7% visible circle and squircle launcher masks, so launchers never clip
    the surfer/board and never show a dark halo inside the visible mask while preserving
    a true RGBA foreground layer.
    """
    art = adaptive_rgb.resize((size, size), Image.Resampling.LANCZOS).convert("RGBA")

    y, x = np.ogrid[:size, :size]
    cx = (size - 1) / 2.0
    cy = (size - 1) / 2.0
    r = np.sqrt((x - cx) ** 2 + (y - cy) ** 2) / (size / 2.0)
    inner, outer = 0.86, 0.995
    t = np.clip((r - inner) / (outer - inner), 0.0, 1.0)
    alpha = (1.0 - (t * t * (3.0 - 2.0 * t))) * 255.0
    mask = Image.fromarray(alpha.astype(np.uint8), mode="L")
    art.putalpha(mask)
    return art


def make_round_icon(icon_rgb: Image.Image, size: int) -> Image.Image:
    art = icon_rgb.resize((size, size), Image.Resampling.LANCZOS).convert("RGBA")
    mask = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse((0, 0, size - 1, size - 1), fill=255)
    art.putalpha(mask)
    return art


def load_font(size: int, bold: bool = True):
    candidates = [
        "/System/Library/Fonts/Supplemental/Avenir Next.ttc",
        "/System/Library/Fonts/SFNS.ttf",
        "/System/Library/Fonts/Helvetica.ttc",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf" if bold else "/System/Library/Fonts/Supplemental/Arial.ttf",
    ]
    for path in candidates:
        p = Path(path)
        if p.exists():
            try:
                return ImageFont.truetype(str(p), size=size, index=0)
            except Exception:
                continue
    return ImageFont.load_default()


def make_splash(icon_rgb: Image.Image, size: int) -> Image.Image:
    """Create a deep-ocean gradient opaque splash screen with centered Breakwater emblem."""
    arr_y = np.linspace(0.0, 1.0, size, dtype=np.float32)[:, None]
    arr_x = np.linspace(0.0, 1.0, size, dtype=np.float32)[None, :]
    # Subtle radial turquoise glow behind center over deep ocean teal-navy
    dist = np.sqrt((arr_x - 0.5) ** 2 + (arr_y - 0.46) ** 2)
    glow = np.exp(-((dist / 0.42) ** 2))
    r = np.clip(7 + 16 * (1 - arr_y) + 18 * glow, 0, 255)
    g = np.clip(38 + 44 * (1 - arr_y) + 78 * glow, 0, 255)
    b = np.clip(56 + 48 * (1 - arr_y) + 84 * glow, 0, 255)
    bg = Image.fromarray(np.stack([r, g, b], axis=-1).astype(np.uint8), mode="RGB").convert("RGBA")

    # Centered softly masked circular barrel vignette
    emblem_size = int(round(size * 0.28))
    emblem = icon_rgb.resize((emblem_size, emblem_size), Image.Resampling.LANCZOS).convert("RGBA")
    mask = Image.new("L", (emblem_size, emblem_size), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        (0, 0, emblem_size - 1, emblem_size - 1),
        radius=int(emblem_size * 0.22),
        fill=255,
    )
    emblem.putalpha(mask)

    # Subtle luminous ring behind emblem
    ring_pad = int(emblem_size * 0.04)
    ring_size = emblem_size + ring_pad * 2
    ring = Image.new("RGBA", (ring_size, ring_size), (0, 0, 0, 0))
    ImageDraw.Draw(ring).rounded_rectangle(
        (0, 0, ring_size - 1, ring_size - 1),
        radius=int(ring_size * 0.225),
        outline=(162, 248, 228, 120),
        width=max(4, size // 340),
    )

    ex = (size - emblem_size) // 2
    ey = int(size * 0.44) - emblem_size // 2
    bg.alpha_composite(ring, (ex - ring_pad, ey - ring_pad))
    bg.alpha_composite(emblem, (ex, ey))

    draw = ImageDraw.Draw(bg)
    title_font = load_font(max(36, size // 24), bold=True)
    sub_font = load_font(max(18, size // 56), bold=False)

    title = "BREAKWATER"
    tb = draw.textbbox((0, 0), title, font=title_font)
    tw = tb[2] - tb[0]
    ty = ey + emblem_size + int(size * 0.045)
    draw.text(((size - tw) // 2, ty), title, font=title_font, fill=(242, 253, 251, 255))

    sub = "REAL-TIME 3D SURF"
    sb = draw.textbbox((0, 0), sub, font=sub_font)
    sw = sb[2] - sb[0]
    draw.text(((size - sw) // 2, ty + (tb[3] - tb[1]) + int(size * 0.018)), sub, font=sub_font, fill=(162, 248, 228, 220))
    return bg.convert("RGB")


def make_feature_graphic(raw_wide: Image.Image) -> Image.Image:
    """Create opaque 1024x500 Google Play feature graphic with crisp typography & zero platform copy."""
    w, h = 1024, 500
    base = raw_wide.convert("RGB").resize((w, h), Image.Resampling.LANCZOS)
    base = ImageEnhance.Contrast(base).enhance(1.07)
    base = ImageEnhance.Color(base).enhance(1.10)
    canvas = base.convert("RGBA")

    # Smooth left-side ocean gradient scrim so typography has high contrast while preserving barrel on right.
    x = np.linspace(0.0, 1.0, w, dtype=np.float32)[None, :]
    scrim_a = np.clip((0.56 - x) / 0.52, 0.0, 1.0) ** 1.45 * 215.0
    scrim = np.zeros((h, w, 4), dtype=np.uint8)
    scrim[..., 0] = 4
    scrim[..., 1] = 28
    scrim[..., 2] = 40
    scrim[..., 3] = scrim_a.astype(np.uint8)
    canvas.alpha_composite(Image.fromarray(scrim, mode="RGBA"))

    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    title_font = load_font(66, bold=True)
    sub_font = load_font(24, bold=False)
    pill_font = load_font(18, bold=True)

    # Frosted dark-glass pill badge with luminous mint text
    badge_text = "BARREL & BEACH BREAK"
    bb = draw.textbbox((0, 0), badge_text, font=pill_font)
    bw, bh = bb[2] - bb[0], bb[3] - bb[1]
    bx, by = 52, 134
    draw.rounded_rectangle(
        (bx, by, bx + bw + 32, by + bh + 18),
        radius=20,
        fill=(4, 29, 39, 196),
        outline=(162, 248, 228, 185),
        width=2,
    )
    draw.text((bx + 16, by + 7), badge_text, font=pill_font, fill=(162, 248, 228, 255))

    draw.text((48, 188), "BREAKWATER", font=title_font, fill=(255, 255, 255, 255))
    draw.text((52, 272), "Paddle in. Pop up. Thread the tube.", font=sub_font, fill=(214, 242, 244, 245))
    canvas.alpha_composite(overlay)
    return canvas.convert("RGB")


def make_mask_previews(icon_rgb: Image.Image, adaptive_rgb: Image.Image):
    """Save iOS squircle, Android 72dp circle, and Android 72dp squircle mask previews."""
    preview = Image.new("RGB", (980, 340), (14, 22, 28))
    sq = icon_rgb.resize((256, 256), Image.Resampling.LANCZOS).convert("RGBA")
    sq_mask = Image.new("L", (256, 256), 0)
    ImageDraw.Draw(sq_mask).rounded_rectangle((0, 0, 255, 255), radius=58, fill=255)
    preview.paste(sq, (42, 42), sq_mask)

    # Render full 108dp adaptive icon (384px) then crop center 72dp (256px) as Android launchers do.
    fg = make_adaptive_foreground(adaptive_rgb, 384)
    bg = Image.new("RGBA", (384, 384), (8, 67, 85, 255))
    bg.alpha_composite(fg)
    visible = bg.crop((64, 64, 320, 320)).convert("RGB")

    # Android circle mask (with thin dashed-like safe-zone reference on 3rd tile)
    circ_mask = Image.new("L", (256, 256), 0)
    ImageDraw.Draw(circ_mask).ellipse((0, 0, 255, 255), fill=255)
    preview.paste(visible, (362, 42), circ_mask)

    # Android rounded-square / squircle mask (72dp) + 66dp safe circle guide
    sq_and_mask = Image.new("L", (256, 256), 0)
    ImageDraw.Draw(sq_and_mask).rounded_rectangle((0, 0, 255, 255), radius=64, fill=255)
    preview.paste(visible, (682, 42), sq_and_mask)
    draw = ImageDraw.Draw(preview)
    # 66dp inside 72dp is 66/72 = 91.67% diameter -> inset ~11px on 256px tile
    draw.ellipse((682 + 11, 42 + 11, 682 + 245, 42 + 245), outline=(162, 248, 228), width=2)
    preview.save(BRAND / "mask-preview.png", format="PNG")


def main():
    icon_raw_path = BRAND / "icon-raw-1024.png"
    adaptive_raw_path = BRAND / "icon-adaptive-raw-1024.png"
    feat_raw_path = BRAND / "feature-raw-1440x700.png"
    icon_raw = Image.open(icon_raw_path) if icon_raw_path.exists() else Image.open(ROOT / "Breakwater.jpg")
    adaptive_raw = Image.open(adaptive_raw_path) if adaptive_raw_path.exists() else icon_raw
    feat_raw = Image.open(feat_raw_path) if feat_raw_path.exists() else Image.open(ROOT / "Breakwater.jpg")

    icon_1024 = polish_icon(icon_raw)
    adaptive_1024 = polish_icon(adaptive_raw)

    # 1. iOS App Icon (strictly opaque 1024x1024 RGB)
    save_opaque_rgb(icon_1024, ROOT / "ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png")

    # 2. iOS Splash Screens (strictly opaque 2732x2732 RGB)
    splash_2732 = make_splash(icon_1024, 2732)
    for name in ("splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"):
        save_opaque_rgb(splash_2732, ROOT / "ios/App/App/Assets.xcassets/Splash.imageset" / name)

    # 3. Google Play Store Graphics (strictly opaque RGB)
    save_opaque_rgb(icon_1024.resize((512, 512), Image.Resampling.LANCZOS), ROOT / "store/play-store/icon-512.png")
    feature = make_feature_graphic(feat_raw)
    save_opaque_rgb(feature, ROOT / "store/play-store/feature-graphic-1024x500.png")

    # 4. Android Adaptive & Legacy Launcher Icons (all densities)
    res_dir = ROOT / "android/app/src/main/res"
    fg_sizes = {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}
    legacy_sizes = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
    for density, px in fg_sizes.items():
        mip = res_dir / f"mipmap-{density}"
        save_rgba(make_adaptive_foreground(adaptive_1024, px), mip / "ic_launcher_foreground.png")
        lpx = legacy_sizes[density]
        save_opaque_rgb(icon_1024.resize((lpx, lpx), Image.Resampling.LANCZOS), mip / "ic_launcher.png")
        save_rgba(make_round_icon(adaptive_1024, lpx), mip / "ic_launcher_round.png")

    # 5. Android Splash Drawables (replace default Capacitor splash PNGs)
    splash_port = make_splash(icon_1024, 1280)
    for folder in res_dir.glob("drawable*"):
        target = folder / "splash.png"
        if target.exists():
            if "land" in folder.name:
                land = splash_port.resize((1280, 1280), Image.Resampling.LANCZOS).crop((0, 280, 1280, 1000))
                save_opaque_rgb(land, target)
            else:
                save_opaque_rgb(splash_port, target)

    # 6. PWA Icons in public/icons/
    pub_icons = ROOT / "public/icons"
    save_opaque_rgb(icon_1024.resize((180, 180), Image.Resampling.LANCZOS), pub_icons / "apple-touch-icon.png")
    save_opaque_rgb(icon_1024.resize((192, 192), Image.Resampling.LANCZOS), pub_icons / "icon-192.png")
    save_opaque_rgb(icon_1024.resize((512, 512), Image.Resampling.LANCZOS), pub_icons / "icon-512.png")
    # Maskable PWA icon: full-bleed ocean with surfer & board well inside 66% / 80% safe circle
    save_opaque_rgb(adaptive_1024.resize((512, 512), Image.Resampling.LANCZOS), pub_icons / "icon-maskable-512.png")

    # 7. Mask previews for visual QA
    make_mask_previews(icon_1024, adaptive_1024)
    print("Generated all iOS, Android, Google Play, and PWA icons and splash assets.")


if __name__ == "__main__":
    main()
