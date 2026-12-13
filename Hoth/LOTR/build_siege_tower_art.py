"""Process the photorealistic Mordor Siege Tower pushed by two armored Olog-hai War Trolls into:
  - LOTR/game/45.png          (cleanly chroma-keyed, halo-decontaminated idle/closed sprite)
  - LOTR/game/45_open.png     (matching sprite with upper drawbridge opened, exposing dark assault doorway!)
  - LOTR/game/motion_45.webp  (24-frame 6x4 rigid-body locomotion sheet: spinning wheels + pushing Trolls!)
  - LOTR/art-raw/qc_siege_tower.jpg (visual QC of closed, open doorway, wheel rotation & Troll stride!)
"""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
GAME_DIR = ROOT / 'game'
RAW_DIR = ROOT / 'art-raw'

SRC_PATH = Path('/Users/danieltagg/.gemini/antigravity/brain/63560ea6-0ce2-4e23-beaa-698e96892a06/mordor_siege_tower_trolls_sprite_v3_1797173198838.jpg')


def chroma_key_magenta(im_rgb):
    """Exact magenta (#FF00FF) chroma-key removal + edge spill decontamination (preserves dark oak/iron/hides)."""
    arr = np.asarray(im_rgb.convert('RGB'), dtype=np.float32)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    # Magenta dominance metric: high R & B compared to G, and R ≈ B
    rb_min = np.minimum(r, b)
    mag_excess = rb_min - g
    rb_diff = np.abs(r - b)
    # Soft matte around magenta edges (smooth transition for anti-aliased ropes, spikes & troll armor!)
    key = np.clip((mag_excess - 38.0) / 72.0, 0.0, 1.0) * np.clip((110.0 - rb_diff) / 65.0, 0.0, 1.0)
    alpha = np.clip(1.0 - key, 0.0, 1.0)
    # Clean pure background speckles & strengthen solid interior
    alpha = np.where(alpha < 0.06, 0.0, np.where(alpha > 0.92, 1.0, alpha))

    # Decontaminate magenta fringe on semi-transparent boundary pixels (clamp R & B down toward G + warm neutral)
    edge = (alpha > 0.01) & (alpha < 0.99)
    spill = np.maximum(0.0, np.minimum(r, b) - g - 12.0)
    decont = np.where(edge | (mag_excess > 18.0), spill, 0.0)
    r2 = np.clip(r - decont * 0.92, 0, 255)
    b2 = np.clip(b - decont * 0.95, 0, 255)
    # Slight neutral balance on decontaminated fringe pixels
    g2 = np.clip(g + decont * 0.08, 0, 255)

    out = np.stack([r2, g2, b2, alpha * 255.0], axis=-1)
    return Image.fromarray(np.uint8(np.clip(out, 0, 255)), 'RGBA')


def make_open_doorway_variant(rgba_1024):
    """Create 45_open.png by removing the raised front drawbridge slab & cloning REAL textured charred timber
    floorboards + structural corner post from the tower itself so the lowered drawbridge opens out of an
    authentic, crisp open timber assault deck!"""
    im = rgba_1024.copy()
    orig = np.asarray(rgba_1024, dtype=np.float32)
    arr = orig.copy()
    H, W = arr.shape[:2]

    # 1. Remove ONLY the raised spiked drawbridge board & its two front hanging drop-ropes
    m_slab = Image.new('L', (W, H), 0)
    dr = ImageDraw.Draw(m_slab)
    dr.polygon([
        (138, 224), (195, 238), (318, 298), (344, 344),
        (350, 502), (206, 456), (178, 398), (138, 265)
    ], fill=255)
    dr.line([(194, 152), (182, 268)], fill=255, width=9)
    dr.line([(322, 200), (298, 326)], fill=255, width=9)
    slab_m = np.asarray(m_slab.filter(ImageFilter.GaussianBlur(radius=1.1)), dtype=np.float32) / 255.0
    arr[:, :, 3] *= (1.0 - slab_m)

    # 2. Clone real textured wood/iron samples directly from the tower's own open deck & main vertical post!
    # A) Restore the open wooden middle-deck interior shadow bay (y=340..470, x=224..352) using real dark interior timber!
    # Sample real shadowed deck/beam region from (355..495, 345..475) and darken slightly for realistic interior depth
    patch_mid = Image.fromarray(np.uint8(np.clip(orig[342:478, 355:485], 0, 255)), 'RGBA')
    pm_arr = np.asarray(patch_mid, dtype=np.float32)
    pm_arr[:, :, :3] *= 0.68
    patch_mid = Image.fromarray(np.uint8(np.clip(pm_arr, 0, 255)), 'RGBA')

    # B) Clone real weathered horizontal deck planks from top deck (285..405, 225..345) shifted slightly down-left
    # to complete the open assault platform threshold right up to the doorway lip!
    deck_patch = rgba_1024.crop((292, 238, 412, 338))

    # C) Clone real charred timber vertical post from the front-right corner post (358..392, 200..470) for the left post!
    post_patch = rgba_1024.crop((364, 210, 394, 465))

    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    # Paste shadowed interior timber bay cleanly masked to the open lower doorway frame
    m_bay = Image.new('L', (W, H), 0)
    ImageDraw.Draw(m_bay).polygon([(224, 340), (350, 392), (350, 496), (220, 448)], fill=255)
    bay_full = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    # Solid shadowed dark oak backstop inside bay + cloned interior timber cross-bracing
    ImageDraw.Draw(bay_full).polygon([(224, 340), (350, 392), (350, 496), (220, 448)], fill=(30, 25, 21, 245))
    bay_full.alpha_composite(patch_mid, (224, 352))
    bf_arr = np.asarray(bay_full, dtype=np.float32)
    bf_arr[:, :, 3] *= (np.asarray(m_bay.filter(ImageFilter.GaussianBlur(radius=0.8)), dtype=np.float32) / 255.0)
    layer.alpha_composite(Image.fromarray(np.uint8(np.clip(bf_arr, 0, 255)), 'RGBA'))

    # Paste open top wooden assault platform threshold cleanly extending to front doorway lip
    m_deck = Image.new('L', (W, H), 0)
    ImageDraw.Draw(m_deck).polygon([(226, 298), (308, 272), (366, 314), (350, 386), (222, 338)], fill=255)
    deck_full = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    deck_full.alpha_composite(deck_patch, (226, 276))
    df_arr = np.asarray(deck_full, dtype=np.float32)
    df_arr[:, :, 3] *= (np.asarray(m_deck.filter(ImageFilter.GaussianBlur(radius=0.8)), dtype=np.float32) / 255.0)
    layer.alpha_composite(Image.fromarray(np.uint8(np.clip(df_arr, 0, 255)), 'RGBA'))

    # Paste textured front-left vertical corner timber post seamlessly meeting the left crane gallows!
    layer.alpha_composite(post_patch, (214, 198))

    # Crisp dark-iron hinged doorway threshold sill beam at the top assault deck lip (where the drawbridge pivots!)
    drl = ImageDraw.Draw(layer)
    drl.polygon([(218, 332), (354, 384), (354, 398), (218, 346)], fill=(44, 38, 32, 255), outline=(22, 19, 16, 255))
    # Iron hinge brackets on doorway lip
    for hx, hy in [(242, 344), (332, 378)]:
        drl.rectangle([hx - 6, hy - 5, hx + 6, hy + 5], fill=(64, 68, 74, 255), outline=(26, 28, 32, 255))

    # Composite open-doorway layer onto cleared tower, then restore intact front-right post, gallows & lower hides on top!
    l_arr = np.asarray(layer, dtype=np.float32)
    a_l = l_arr[:, :, 3:4] / 255.0
    a_d = arr[:, :, 3:4] / 255.0
    oa = a_l + a_d * (1.0 - a_l)
    arr[:, :, :3] = (l_arr[:, :, :3] * a_l + arr[:, :, :3] * a_d * (1.0 - a_l)) / np.maximum(oa, 1e-5)
    arr[:, :, 3:4] = oa * 255.0

    m_keep = Image.new('L', (W, H), 0)
    drk = ImageDraw.Draw(m_keep)
    # Keep intact right-front vertical post, upper crane gallows & intact lower hide cladding!
    drk.polygon([(346, 120), (425, 120), (425, 620), (346, 620)], fill=255)
    drk.polygon([(195, 454), (360, 502), (360, 720), (195, 720)], fill=255)
    drk.polygon([(170, 90), (295, 90), (295, 250), (170, 250)], fill=255)
    km = np.asarray(m_keep.filter(ImageFilter.GaussianBlur(radius=1.0)), dtype=np.float32) / 255.0
    km_a = km[:, :, None] * (orig[:, :, 3:4] / 255.0)
    a_cur = arr[:, :, 3:4] / 255.0
    oa2 = km_a + a_cur * (1.0 - km_a)
    arr[:, :, :3] = (orig[:, :, :3] * km_a + arr[:, :, :3] * a_cur * (1.0 - km_a)) / np.maximum(oa2, 1e-5)
    arr[:, :, 3:4] = oa2 * 255.0

    return Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')


def rotate_elliptical_wheel(arr, cx, cy, rx, ry, angle_rad):
    """Rigidly rotate an isometric elliptical spoked wheel disc around (cx, cy) without squishing!"""
    H, W = arr.shape[:2]
    x0 = max(0, int(cx - rx - 3))
    y0 = max(0, int(cy - ry - 3))
    x1 = min(W, int(cx + rx + 4))
    y1 = min(H, int(cy + ry + 4))
    if x1 <= x0 or y1 <= y0:
        return arr

    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    # Normalize ellipse into unit circle, rotate rigidly by angle_rad, map back to ellipse!
    ux = (xx - cx) / rx
    uy = (yy - cy) / ry
    r2 = ux * ux + uy * uy
    mask = r2 <= 0.94
    if not np.any(mask):
        return arr

    # Smooth feather right at outer tire rim (0.82..0.94) so iron tire stays crisp while spokes & hub spin!
    w_m = np.clip((0.94 - r2) / 0.14, 0.0, 1.0)
    c, s = math.cos(-angle_rad), math.sin(-angle_rad)
    sx = cx + (ux * c - uy * s) * rx
    sy = cy + (ux * s + uy * c) * ry

    # Bilinear sample from original wheel interior
    ix0 = np.clip(np.floor(sx).astype(np.int32), 0, W - 2)
    iy0 = np.clip(np.floor(sy).astype(np.int32), 0, H - 2)
    fx = (sx - ix0).astype(np.float32)
    fy = (sy - iy0).astype(np.float32)
    sampled = (
        arr[iy0, ix0] * ((1 - fx) * (1 - fy))[:, :, None] +
        arr[iy0, ix0 + 1] * (fx * (1 - fy))[:, :, None] +
        arr[iy0 + 1, ix0] * ((1 - fx) * fy)[:, :, None] +
        arr[iy0 + 1, ix0 + 1] * (fx * fy)[:, :, None]
    )
    out = arr.copy()
    sub = out[y0:y1, x0:x1]
    wm3 = (w_m * (sub[:, :, 3] > 200))[:, :, None]
    out[y0:y1, x0:x1] = sampled * wm3 + sub * (1.0 - wm3)
    return out


def build_pushing_frame(base_rgba, phase):
    """Synthesize one rigid-body pushing & rolling frame (phase in [0..1]):
    - All 3 iron-rimmed siege wheels spin smoothly 0..2*pi!
    - Twin armored Olog-hai War Trolls at rear heave forward & swing rigid legs in alternating pushing gait!
    - Subtle heavy timber tower rumble (1.4px vertical jolt) synced to wheel spokes!"""
    W, H = base_rgba.size
    rad = phase * 2.0 * math.pi
    arr = np.asarray(base_rgba, dtype=np.float32)

    # 1. Spin all 3 iron-rimmed wooden siege wheels (counter-clockwise as tower moves LEFT!)
    # Measure wheels relative to 1024x1024 crop coordinates -> pass scaled coords!
    sc = W / 720.0
    # Wait: pass coordinates directly in cropped sprite frame (base_rgba is already cropped!)
    # Let's compute exact cropped coords from original 1024 bbox (151, 90, 871, 934)!
    def cxy(ox, oy):
        return (ox - 151.0) * (W / 720.0), (oy - 90.0) * (H / 844.0)

    wheels = [
        (421, 871, 37, 47),   # Prominent front-near wheel
        (598, 796, 36, 46),   # Prominent rear-near wheel
        (194, 774, 24, 38),   # Far-left front wheel
    ]
    for wx, wy, wrx, wry in wheels:
        cx, cy = cxy(wx, wy)
        arr = rotate_elliptical_wheel(arr, cx, cy, wrx * (W / 720.0), wry * (H / 844.0), -rad)

    # 2. Separate Tower Chassis vs Twin Pushing Trolls (cleanly behind push-bar joint x_orig >= 578)
    # Keep tower chassis & push-beams intact while giving the rear pushing Trolls rigid stride & heave!
    im_wheel = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')

    # Subtle rhythmic timber creak / rolling bounce on the whole tower
    bob_y = math.sin(rad * 2.0) * (1.6 * H / 844.0)
    heave_x = math.sin(rad) * (2.6 * W / 720.0)

    # Extract front Troll's front & back legs for rigid alternating pushing stride (ZERO rubber squash!)
    tx_cut, ty_cut = cxy(660, 650)
    # Build clean frame canvas
    canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))

    # Draw tower body (everything left of rear Troll lower legs, plus slight rolling bob!)
    # Even cleaner: keep upper Troll torsos heaving subtly with the push-beams while legs stride rigidly!
    arr_t = np.asarray(im_wheel, dtype=np.float32).copy()

    # Rigid-body leg articulation helper (pure rigid rotation around hip pivot — zero stretching!)
    def articulate_leg(src_arr, poly_orig, hip_orig, ang_deg, dx_orig=0.0, dy_orig=0.0):
        m_leg = Image.new('L', (W, H), 0)
        ImageDraw.Draw(m_leg).polygon([cxy(px, py) for px, py in poly_orig], fill=255)
        lm = np.asarray(m_leg.filter(ImageFilter.GaussianBlur(radius=1.0)), dtype=np.float32) / 255.0
        leg_rgba = src_arr.copy()
        leg_rgba[:, :, 3] *= lm
        leg_im = Image.fromarray(np.uint8(np.clip(leg_rgba, 0, 255)), 'RGBA')
        hx, hy = cxy(*hip_orig)
        rot = leg_im.rotate(ang_deg, resample=Image.Resampling.BICUBIC, center=(hx, hy))
        if abs(dx_orig) > 0.01 or abs(dy_orig) > 0.01:
            tmp = Image.new('RGBA', (W, H), (0, 0, 0, 0))
            tmp.alpha_composite(rot, (int(round(dx_orig * W / 720.0)), int(round(dy_orig * H / 844.0))))
            rot = tmp
        return rot, lm

    # Front Troll front leg & back leg (exact polygons around Troll #2 lower legs in 1024 coords!)
    f_leg_front = [(688, 668), (760, 668), (766, 768), (682, 768)]
    f_leg_back  = [(774, 652), (874, 652), (874, 768), (770, 768)]
    b_leg_back  = [(650, 636), (715, 636), (715, 706), (648, 706)]

    a_ff = math.sin(rad) * 11.5
    a_fb = -math.sin(rad) * 11.5
    a_bb = math.sin(rad + 1.4) * 10.0

    rot_ff, m_ff = articulate_leg(arr_t, f_leg_front, (728, 666), a_ff, dy_orig=max(0.0, -math.sin(rad)) * -4.0)
    rot_fb, m_fb = articulate_leg(arr_t, f_leg_back,  (804, 658), a_fb, dy_orig=max(0.0,  math.sin(rad)) * -4.0)
    rot_bb, m_bb = articulate_leg(arr_t, b_leg_back,  (676, 638), a_bb)

    # Erase original static legs from base chassis before compositing articulated rigid legs underneath torso!
    erase_m = np.clip(m_ff + m_fb + m_bb, 0.0, 1.0)
    body_arr = arr_t.copy()
    body_arr[:, :, 3] *= (1.0 - erase_m)
    body_im = Image.fromarray(np.uint8(np.clip(body_arr, 0, 255)), 'RGBA')

    # Composite back-to-front: far leg -> articulated front legs -> tower + heaving Trolls upper body!
    canvas.alpha_composite(rot_bb, (int(round(heave_x * 0.4)), int(round(bob_y))))
    canvas.alpha_composite(rot_fb, (int(round(heave_x * 0.3)), int(round(bob_y))))
    canvas.alpha_composite(rot_ff, (int(round(heave_x * 0.3)), int(round(bob_y))))
    canvas.alpha_composite(body_im, (0, int(round(bob_y))))
    return canvas


def build():
    print('Loading photorealistic Mordor Siege Tower + Pushing Trolls sprite...')
    raw = Image.open(SRC_PATH).convert('RGB')
    rgba = chroma_key_magenta(raw)
    rgba_open = make_open_doorway_variant(rgba)

    # Exact shared tight crop across BOTH closed & open variants so 45.png and 45_open.png align pixel-for-pixel!
    box = (151, 90, 871, 934)
    closed_crop = rgba.crop(box)
    open_crop = rgba_open.crop(box)

    # Resize to crisp 512px max dimension (preserving exact aspect ratio 720:844 => 436x512!)
    tw, th = 436, 512
    closed_512 = closed_crop.resize((tw, th), Image.Resampling.LANCZOS)
    open_512 = open_crop.resize((tw, th), Image.Resampling.LANCZOS)
    closed_512.save(GAME_DIR / '45.png', optimize=True)
    open_512.save(GAME_DIR / '45_open.png', optimize=True)
    print(f'Saved LOTR/game/45.png & 45_open.png ({tw}x{th})')

    # Build 24-frame 6x4 locomotion WebP sheet (pad = 0.125 matching mobile.js paintMotionFrame!)
    # Cell content size: 224x264, padded by 0.125 on each side => cell size 280x330 -> atlas 1680x1320!
    cw, ch = 224, 264
    pad_x = int(round(cw * 0.125))  # 28
    pad_y = int(round(ch * 0.125))  # 33
    cell_w, cell_h = cw + 2 * pad_x, ch + 2 * pad_y
    sheet = Image.new('RGBA', (cell_w * 6, cell_h * 4), (0, 0, 0, 0))
    base_mid = closed_crop.resize((cw, ch), Image.Resampling.LANCZOS)

    qc_frames = []
    for f in range(24):
        fr = build_pushing_frame(base_mid, f / 24.0)
        gx, gy = (f % 6) * cell_w + pad_x, (f // 6) * cell_h + pad_y
        sheet.alpha_composite(fr, (gx, gy))
        if f in (0, 6, 12, 18):
            qc_frames.append(fr)

    sheet.save(GAME_DIR / 'motion_45.webp', quality=88, method=5)
    print(f'Saved LOTR/game/motion_45.webp ({sheet.width}x{sheet.height}, {(GAME_DIR / "motion_45.webp").stat().st_size // 1024} KB)')

    # Build visual QC sheet on Pelennor grass green background showing: Closed, Open Doorway, + 4 motion poses!
    qc = Image.new('RGB', (tw * 2 + cw * 2, th), (74, 82, 52))
    qc.paste(closed_512, (0, 0), closed_512)
    qc.paste(open_512, (tw, 0), open_512)
    for idx, fr in enumerate(qc_frames):
        qx = tw * 2 + (idx % 2) * cw
        qy = (idx // 2) * ch
        if qy + ch <= th:
            qc.paste(fr, (qx, qy), fr)
    qc.save(RAW_DIR / 'qc_siege_tower.jpg', quality=93)
    print('Saved LOTR/art-raw/qc_siege_tower.jpg')


if __name__ == '__main__':
    build()
