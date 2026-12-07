"""Render a high-detail 4x supersampled isometric RTS character sprite of Gandalf the White (36.png)
matching the exact 35-degree overhead three-quarter right-facing style, lighting, shading,
and crispness of Aragorn (33.png), Legolas (32.png), and Gimli (31.png)."""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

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


def shaded_poly(canvas, pts, col_lit, col_mid, col_dark, light_vec=(-0.7, -0.7), outline=(42, 40, 36, 235), width=6):
    """Fill a polygon with smooth directional studio shading + crisp painted rim line."""
    W, H = canvas.size
    mask = Image.new('L', (W, H), 0)
    md = ImageDraw.Draw(mask)
    md.polygon(pts, fill=255)
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    x0, x1 = max(0, int(min(xs)) - 2), min(W, int(max(xs)) + 3)
    y0, y1 = max(0, int(min(ys)) - 2), min(H, int(max(ys)) + 3)
    if x1 <= x0 or y1 <= y0:
        return
    m_crop = np.array(mask.crop((x0, y0, x1, y1)), dtype=np.float32) / 255.0
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    nx = (xx - x0) / max(1.0, x1 - x0)
    ny = (yy - y0) / max(1.0, y1 - y0)
    # Directional lighting from upper-left
    lv = np.clip(0.5 + (nx - 0.5) * light_vec[0] + (ny - 0.5) * light_vec[1], 0.0, 1.0)
    c0, c1, c2 = np.array(col_dark, np.float32), np.array(col_mid, np.float32), np.array(col_lit, np.float32)
    rgb = np.where(
        lv[:, :, None] < 0.5,
        c0 + (c1 - c0) * (lv[:, :, None] * 2.0),
        c1 + (c2 - c1) * ((lv[:, :, None] - 0.5) * 2.0),
    )
    # Subtle woven cloth / metallic grain
    grain = (np.sin(xx * 0.22 + np.cos(yy * 0.19)) * 4.5 + np.cos(yy * 0.35) * 2.5)[:, :, None]
    rgb = np.clip(rgb + grain, 0, 255)
    layer = np.zeros((y1 - y0, x1 - x0, 4), dtype=np.uint8)
    layer[:, :, :3] = rgb.astype(np.uint8)
    layer[:, :, 3] = (m_crop * 255.0).astype(np.uint8)
    patch = Image.fromarray(layer, 'RGBA')
    canvas.alpha_composite(patch, (x0, y0))
    if outline and width > 0:
        od = ImageDraw.Draw(canvas)
        od.line(pts + [pts[0]], fill=outline, width=width, joint='curve')


def main():
    # Paint at 4x supersampled studio resolution (1100 x 1300) then Lanczos-downsample cleanly!
    W, H = 1100, 1300
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)

    # 1. BILLOWING WHITE CLOAK (sweeping back left in dynamic heroic stride!)
    cloak_back = [
        (430, 315), (305, 420), (185, 610), (95, 815), (42, 950),
        (115, 985), (175, 910), (240, 975), (335, 915), (415, 945),
        (510, 820), (565, 515)
    ]
    shaded_poly(im, cloak_back, (242, 240, 232), (196, 198, 204), (124, 132, 146), (-0.75, -0.55), (56, 60, 70, 235), 6)
    # Deep drapery folds across the billowing cloak
    for fold in [
        [(395, 365), (275, 585), (145, 865), (185, 890), (315, 615)],
        [(445, 415), (360, 665), (260, 915), (305, 900), (410, 645)],
    ]:
        shaded_poly(im, fold, (186, 190, 200), (148, 154, 168), (112, 120, 136), (-0.5, -0.5), None, 0)

    # 2. STRIDING BOOTS & LEGS (separate left & right grey-silver leather boots in mid-stride!)
    # Back/left boot & lower leg
    boot_l = [
        (335, 945), (435, 945), (418, 1085), (382, 1140), (332, 1165),
        (262, 1172), (242, 1142), (268, 1098), (318, 1055)
    ]
    shaded_poly(im, boot_l, (152, 148, 140), (98, 95, 90), (54, 52, 50), (-0.7, -0.5), (34, 32, 30, 240), 6)

    # Front/right boot & lower leg striding forward
    boot_r = [
        (545, 945), (660, 945), (695, 1085), (722, 1165), (788, 1192),
        (802, 1228), (748, 1252), (656, 1244), (622, 1198), (582, 1095)
    ]
    shaded_poly(im, boot_r, (168, 164, 156), (112, 108, 102), (62, 60, 58), (-0.7, -0.5), (34, 32, 30, 240), 6)

    # 3. GLEAMING SILVER ELVEN SWORD GLAMDRING (held in left/back hand extending diagonally forward-down!)
    # Blade
    blade = [(675, 575), (968, 378), (1018, 355), (982, 405), (695, 602)]
    shaded_poly(im, blade, (250, 253, 255), (195, 212, 228), (118, 136, 158), (-0.8, -0.8), (44, 54, 68, 235), 5)
    # Bright center fuller ridge along Glamdring
    dr.line([(700, 582), (998, 368)], fill=(255, 255, 255, 220), width=5)
    # Crossguard & pommel
    guard = [(638, 535), (662, 524), (724, 624), (702, 636)]
    shaded_poly(im, guard, (238, 224, 184), (176, 168, 148), (104, 100, 92), (-0.6, -0.6), (40, 38, 35, 235), 4)
    hilt = [(588, 622), (668, 570), (682, 592), (602, 644)]
    shaded_poly(im, hilt, (112, 134, 168), (68, 86, 118), (38, 48, 72), (-0.6, -0.6), (30, 35, 45, 235), 4)

    # 4. LOWER IVORY-WHITE ROBES (layered flowing Gondorian/Valinor ceremonial skirts with silver hem!)
    robe_skirt = [
        (378, 635), (632, 630), (708, 875), (748, 1025), (642, 1055),
        (560, 1015), (488, 1068), (368, 1042), (295, 1005), (332, 845)
    ]
    shaded_poly(im, robe_skirt, (254, 252, 246), (226, 224, 216), (154, 158, 168), (-0.75, -0.45), (54, 56, 64, 235), 6)
    # Vertical draped pleats & gold-silver hem trim
    for p_fold in [
        [(465, 655), (432, 1040), (474, 1052), (506, 655)],
        [(562, 655), (582, 1018), (620, 1034), (595, 655)],
    ]:
        shaded_poly(im, p_fold, (220, 220, 214), (186, 188, 194), (144, 150, 162), (-0.5, -0.5), None, 0)
    # Silver & pale-gold embroidered lower hem border
    dr.line([(304, 988), (374, 1024), (488, 1048), (560, 998), (642, 1036), (736, 1008)], fill=(214, 198, 154, 235), width=14)
    dr.line([(304, 988), (374, 1024), (488, 1048), (560, 998), (642, 1036), (736, 1008)], fill=(248, 242, 218, 230), width=5)

    # 5. UPPER TUNIC, BROCADE VEST & LAYERED WHITE SHOULDERS
    torso = [
        (382, 342), (502, 295), (622, 342), (656, 488), (632, 648),
        (386, 652), (358, 495)
    ]
    shaded_poly(im, torso, (255, 254, 248), (232, 230, 222), (168, 170, 178), (-0.75, -0.6), (54, 56, 64, 235), 6)
    # Ornate white-and-silver embroidered Valinor sash & waist belt!
    belt = [(376, 608), (636, 604), (640, 656), (374, 660)]
    shaded_poly(im, belt, (244, 236, 206), (194, 184, 152), (124, 118, 98), (-0.6, -0.6), (52, 48, 40, 240), 5)
    # Silver buckle clasp
    shaded_poly(im, [(492, 602), (548, 602), (552, 660), (488, 660)], (250, 252, 255), (194, 202, 212), (118, 126, 138), (-0.7, -0.7), (42, 46, 54, 240), 4)

    # White shoulder mantle & silver collar clasp
    mantle = [(348, 365), (438, 300), (578, 300), (656, 368), (636, 452), (512, 486), (372, 455)]
    shaded_poly(im, mantle, (255, 255, 250), (235, 234, 228), (174, 178, 188), (-0.8, -0.7), (56, 58, 66, 235), 6)

    # 6. FAR ARM HOLDING GLAMDRING (right side of torso)
    arm_far = [(595, 378), (675, 465), (710, 562), (656, 590), (618, 502), (568, 438)]
    shaded_poly(im, arm_far, (250, 248, 242), (218, 218, 214), (156, 160, 170), (-0.7, -0.6), (52, 54, 62, 235), 5)
    # Hand gripping Glamdring hilt
    dr.ellipse((642, 548, 704, 606), fill=(228, 190, 162, 255), outline=(66, 48, 38, 235), width=5)

    # 7. HEAD, NOBLE FACE, FLOWING SILVER-WHITE HAIR & LONG WHITE BEARD!
    # Flowing silver-white back hair
    hair_back = [(392, 162), (465, 108), (558, 118), (595, 185), (568, 338), (442, 355), (368, 285)]
    shaded_poly(im, hair_back, (255, 255, 255), (222, 226, 234), (156, 164, 178), (-0.8, -0.7), (64, 68, 78, 235), 5)
    # Face profile facing right-front
    face = [(466, 152), (558, 152), (582, 212), (574, 268), (512, 294), (462, 258)]
    shaded_poly(im, face, (244, 206, 176), (214, 170, 140), (158, 116, 94), (-0.7, -0.5), (74, 52, 42, 235), 5)
    # Bushy white eyebrows, piercing wise eyes, nose ridge
    dr.line([(516, 202), (546, 198)], fill=(252, 252, 255, 255), width=9)
    dr.line([(554, 198), (576, 202)], fill=(252, 252, 255, 255), width=8)
    dr.ellipse((526, 208, 542, 222), fill=(36, 42, 54, 255))
    dr.ellipse((558, 208, 572, 222), fill=(36, 42, 54, 255))
    # Flowing long silver-white beard cascading over chest!
    beard = [
        (468, 248), (528, 242), (576, 248), (588, 315), (570, 412),
        (536, 488), (496, 464), (470, 392), (456, 310)
    ]
    shaded_poly(im, beard, (255, 255, 255), (232, 234, 240), (170, 176, 188), (-0.75, -0.6), (72, 76, 86, 230), 5)
    # Moustache & beard hair strands
    dr.line([(492, 262), (532, 252), (576, 264)], fill=(255, 255, 255, 255), width=11)
    for sx, ex in [(488, 496), (516, 522), (544, 540), (562, 552)]:
        dr.line([(sx, 285), (ex, 445)], fill=(176, 182, 194, 155), width=4)
    # Top sunlit white hair crown locks
    hair_top = [(412, 162), (464, 106), (542, 108), (582, 156), (544, 164), (482, 168), (444, 212)]
    shaded_poly(im, hair_top, (255, 255, 255), (234, 236, 242), (178, 184, 196), (-0.8, -0.8), (74, 78, 88, 220), 4)

    # 8. NEAR ARM & ICONIC CARVED WHITE WIZARD'S STAFF OF GANDALF THE WHITE!
    # Carved ivory-white staff shaft rising diagonally forward-up into a radiant ornate crown!
    staff_bot = (288, 1110)
    staff_top = (836, 185)
    # Staff wood shaft
    dx, dy = staff_top[0] - staff_bot[0], staff_top[1] - staff_bot[1]
    ln = math.hypot(dx, dy)
    px, py = -dy / ln * 13, dx / ln * 13
    shaft = [
        (staff_bot[0] - px * .75, staff_bot[1] - py * .75),
        (staff_bot[0] + px * .75, staff_bot[1] + py * .75),
        (staff_top[0] + px, staff_top[1] + py),
        (staff_top[0] - px, staff_top[1] - py),
    ]
    shaded_poly(im, shaft, (252, 248, 236), (218, 212, 194), (144, 138, 122), (-0.8, -0.6), (58, 54, 46, 240), 5)

    # Ornate branching white wood lattice crown at top of Gandalf the White's staff!
    cx, cy = staff_top[0] + dx / ln * 58, staff_top[1] + dy / ln * 58
    crown_pts = [
        (staff_top[0] - px * 1.1, staff_top[1] - py * 1.1),
        (cx - px * 2.7, cy - py * 2.7),
        (cx + dx / ln * 42, cy + dy / ln * 42),
        (cx + px * 2.7, cy + py * 2.7),
        (staff_top[0] + px * 1.1, staff_top[1] + py * 1.1),
    ]
    shaded_poly(im, crown_pts, (255, 253, 245), (224, 218, 200), (156, 148, 132), (-0.8, -0.7), (64, 60, 50, 240), 5)

    # Blinding radiant white-gold light orb blazing inside Gandalf's staff crown!
    im.alpha_composite(radial_glow(W, H, cx, cy, 175, (255, 232, 140), 0.72))
    im.alpha_composite(radial_glow(W, H, cx, cy, 88, (255, 252, 224), 0.96))
    dr = ImageDraw.Draw(im)
    dr.ellipse((cx - 26, cy - 26, cx + 26, cy + 26), fill=(255, 255, 255, 255))

    # Near/left billowing sleeve arm reaching across to grip Gandalf's Staff firmly!
    arm_near = [
        (366, 372), (434, 378), (476, 515), (578, 598), (546, 668),
        (416, 616), (344, 492)
    ]
    shaded_poly(im, arm_near, (255, 255, 250), (232, 232, 226), (170, 174, 184), (-0.8, -0.6), (54, 56, 64, 235), 6)
    # Near hand firmly grasping the white wizard staff
    dr = ImageDraw.Draw(im)
    dr.ellipse((538, 592, 602, 654), fill=(238, 200, 170, 255), outline=(72, 52, 42, 240), width=5)

    # Crop tightly and Lanczos-downsample to crisp studio sprite size (380px tall)!
    bbox = im.getbbox()
    cropped = im.crop(bbox)
    scale = 380.0 / max(cropped.width, cropped.height)
    final = cropped.resize((round(cropped.width * scale), round(cropped.height * scale)), Image.Resampling.LANCZOS)
    out_path = GAME_DIR / '36.png'
    final.save(out_path, optimize=True)
    print(f'Saved {out_path} ({final.width}x{final.height})')

    # Render side-by-side comparison next to Aragorn (33.png) & Legolas (32.png) on Pelennor grass!
    comp = Image.new('RGB', (780, 320), (88, 102, 58))
    for i, fn in enumerate(['33.png', '32.png', '36.png']):
        sp = Image.open(GAME_DIR / fn).convert('RGBA')
        sc = 240.0 / max(sp.width, sp.height)
        sp = sp.resize((round(sp.width * sc), round(sp.height * sc)), Image.Resampling.LANCZOS)
        comp.paste(sp, (40 + i * 250 + (220 - sp.width) // 2, 280 - sp.height), sp)
    comp.save('LOTR/art-raw/gandalf_compare.jpg', quality=92)
    print('Saved LOTR/art-raw/gandalf_compare.jpg')


if __name__ == '__main__':
    main()
