"""Synthesize the mounted Witch-king of Angmar atop his great Fellbeast (35_fly.png)
and its 24-frame rigid shoulder-hinged wing-flapping animation sheet (motion_35_fly.webp).

Composites the Witch-king's unmistakable jagged Morgul Crown-Helm, armored steel pauldrons,
and raised blazing Morgul sword from 35.png directly onto the Fellbeast rider from 30.png,
keeping the flapping bat wings cleanly behind him with zero clipping!
"""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

import rigid_motion as rm

ROOT = Path(__file__).resolve().parent
GAME_DIR = ROOT / 'game'
RAW_DIR = ROOT / 'art-raw'
RAW_DIR.mkdir(parents=True, exist_ok=True)


def extract_poly(src: Image.Image, poly_pct, blur=0.8):
    w, h = src.size
    mask = Image.new('L', (w, h), 0)
    pts = [(w * x / 100.0, h * y / 100.0) for x, y in poly_pct]
    ImageDraw.Draw(mask).polygon(pts, fill=255)
    if blur > 0:
        mask = mask.filter(ImageFilter.GaussianBlur(radius=blur))
    arr = np.asarray(src.convert('RGBA'), dtype=np.float32)
    m = np.asarray(mask, dtype=np.float32) / 255.0
    arr[:, :, 3] *= m
    out = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    bbox = out.getbbox()
    return out.crop(bbox) if bbox else out


def add_witchking_regalia(base_body: Image.Image, wk_im: Image.Image) -> Image.Image:
    """Upgrade the hooded Ringwraith rider on base_body (460x355) into the Crowned Witch-king of Angmar!"""
    out = base_body.convert('RGBA').copy()
    W, H = out.size

    # 1. Extract the Witch-king's iconic spiked iron Morgul Crown-Helm from 35.png
    #    In 35.png (370x420): crown spikes span x=42..65%, y=0..29%
    helm = extract_poly(wk_im, [
        (40, 0), (66, 0), (66, 22), (59, 31), (46, 31), (40, 22)
    ], blur=0.6)
    # Slightly darken/cool iron to match the stormy Pelennor Fellbeast lighting & sharpen spikes!
    helm = ImageEnhance.Contrast(helm).enhance(1.12)
    helm_w = int(round(W * 0.090))
    helm_h = int(round(helm_w * helm.height / max(1, helm.width)))
    helm_r = helm.resize((helm_w, helm_h), Image.Resampling.LANCZOS)
    # Subtle tilt slightly forward-left matching the crouched rider on the Fellbeast!
    helm_r = helm_r.rotate(6.5, resample=Image.Resampling.BICUBIC, expand=True)

    # 2. Extract the Witch-king's dark fluted steel near-shoulder pauldron (35.png: x=61..76%, y=23..42%)
    pauldron = extract_poly(wk_im, [
        (61, 23), (75, 23), (76, 42), (62, 42)
    ], blur=1.0)
    paul_w = int(round(W * 0.068))
    paul_h = int(round(paul_w * pauldron.height / max(1, pauldron.width)))
    paul_r = pauldron.resize((paul_w, paul_h), Image.Resampling.LANCZOS)

    # 3. Extract the Witch-king's blazing flaming Morgul broadsword + armored hilt gauntlet!
    #    In 35.png: blazing blade & hilt span x=0..38%, y=18..57%
    sword = extract_poly(wk_im, [
        (0, 17), (14, 17), (35, 42), (38, 56), (26, 56), (17, 46), (0, 27)
    ], blur=0.5)
    # Boost fiery ember radiance slightly so it reads unmistakably from high in the air!
    sword = ImageEnhance.Color(sword).enhance(1.22)
    sword = ImageEnhance.Brightness(sword).enhance(1.08)
    sw_w = int(round(W * 0.195))
    sw_h = int(round(sw_w * sword.height / max(1, sword.width)))
    sw_r = sword.resize((sw_w, sw_h), Image.Resampling.LANCZOS)
    # Angle blade boldly forward-and-up-left across the Fellbeast's shoulder!
    sw_r = sw_r.rotate(-14.0, resample=Image.Resampling.BICUBIC, expand=True)

    # 4. Subtle burning ember rim on the Lord's great Fellbeast eye!
    acc = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    dr = ImageDraw.Draw(acc)
    dr.ellipse((W * 0.184, H * 0.858, W * 0.199, H * 0.876), fill=(255, 92, 34, 210))
    dr.ellipse((W * 0.188, H * 0.862, W * 0.195, H * 0.871), fill=(255, 224, 150, 235))
    acc = acc.filter(ImageFilter.GaussianBlur(radius=0.8))
    out.alpha_composite(acc)

    # Soft warm firelight bounce onto the rider's cloak/front from the flaming sword!
    glow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    gdr = ImageDraw.Draw(glow)
    # Along the sword blade line from gauntlet (37%, 50%) up-left toward blade tip (23%, 27%)
    for i in range(6):
        f = i / 5.0
        gx = W * (0.35 - 0.12 * f)
        gy = H * (0.47 - 0.19 * f)
        gr = 18 - 4 * f
        gdr.ellipse((gx - gr, gy - gr, gx + gr, gy + gr), fill=(255, 110, 24, 34))
    glow = glow.filter(ImageFilter.GaussianBlur(radius=9.0))
    out.alpha_composite(glow)

    # Composite raised flaming sword right in the Witch-king's forward gauntlet!
    sw_x = int(round(W * 0.205))
    sw_y = int(round(H * 0.255))
    out.alpha_composite(sw_r, (sw_x, sw_y))

    # Composite dark fluted steel pauldron over rider's near shoulder!
    out.alpha_composite(paul_r, (int(round(W * 0.422)), int(round(H * 0.418))))

    # Composite iconic spiked iron Morgul Crown-Helm right over the hooded Ringwraith head!
    # Rider head sits around x=41.5%, y=35..45%, so tall crown spire rises cleanly to y~25%!
    hx = int(round(W * 0.413 - helm_r.width * 0.50))
    hy = int(round(H * 0.440 - helm_r.height * 0.85))
    out.alpha_composite(helm_r, (hx, hy))

    return out


def main():
    orig_30 = Image.open(GAME_DIR / '30.png').convert('RGBA')
    wk_35 = Image.open(GAME_DIR / '35.png').convert('RGBA')

    # 1. Split 30.png into intact flapping wings + body BEFORE adding the Witch-king's tall crown & sword,
    #    so the left wing flaps smoothly BEHIND the crown & blazing blade with zero clipping!
    rig = rm.RigidFlyerRig('30', orig_30)
    rig.body = add_witchking_regalia(rig.body, wk_35)

    # 2. Save full-resolution static mounted Witch-king sprite (35_fly.png) with wings behind regalia!
    static_im = Image.new('RGBA', orig_30.size, (0, 0, 0, 0))
    for wg in rig.wings:
        static_im.alpha_composite(wg['layer'])
    static_im.alpha_composite(rig.body)
    out_png = GAME_DIR / '35_fly.png'
    static_im.save(out_png, optimize=True)
    print(f'Saved {out_png} ({static_im.size}, {out_png.stat().st_size // 1024} KB)')

    # 3. Bake 24-frame rigid flapping flight sheet (motion_35_fly.webp) matching exact motion_30.webp layout!
    w_s, h_s = orig_30.size
    resolution = 256
    w, h = [round(d * resolution / max(w_s, h_s) / 8) * 8 for d in (w_s, h_s)]
    pad = 0.30
    px, py = round(w * pad), round(h * pad)
    fw, fh = w + 2 * px, h + 2 * py
    frames = 24
    sheet = Image.new('RGBA', (6 * fw, 4 * fh), (0, 0, 0, 0))
    place_rigid = rm.make_placer((w_s, h_s), (w, h), fw, fh, px, py)

    def canvas():
        return Image.new('RGBA', (fw, fh), (0, 0, 0, 0))

    for f in range(frames):
        im_f = rig.render_flight(f / frames, place_rigid, canvas)
        sheet.paste(im_f, ((f % 6) * fw, (f // 6) * fh))

    out_webp = GAME_DIR / 'motion_35_fly.webp'
    sheet.save(out_webp, 'WEBP', quality=89, method=5)
    print(f'Saved {out_webp} ({sheet.size}, {out_webp.stat().st_size // 1024} KB, {frames} frames)')

    # 4. Build visual QC sheet (full 35_fly.png + 2x rider zoom + 4 flight wing-beat frames)
    crop = static_im.crop((int(w_s * 0.14), int(h_s * 0.18), int(w_s * 0.62), int(h_s * 0.72)))
    zoom = crop.resize((crop.width * 2, crop.height * 2), Image.Resampling.LANCZOS)
    qc_w = max(static_im.width + zoom.width + 60, fw * 4 + 50)
    qc_h = max(static_im.height, zoom.height) + fh + 60
    qc = Image.new('RGBA', (qc_w, qc_h), (78, 86, 58, 255))
    qc.alpha_composite(static_im, (20, 20))
    qc.alpha_composite(zoom, (static_im.width + 40, 20))
    y2 = max(static_im.height, zoom.height) + 40
    for idx, fi in enumerate([0, 6, 12, 18]):
        fr = sheet.crop(((fi % 6) * fw, (fi // 6) * fh, (fi % 6 + 1) * fw, (fi // 6 + 1) * fh))
        qc.alpha_composite(fr, (15 + idx * (fw + 10), y2))
    qc_path = RAW_DIR / 'qc_witchking_mounted.jpg'
    qc.convert('RGB').save(qc_path, quality=92)
    print(f'Saved {qc_path}')


if __name__ == '__main__':
    main()
