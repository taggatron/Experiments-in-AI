"""Craft studio-grade painted sprites matching LOTR/game/1.png, 6.png, and 21.png:
- LOTR/game/37.png: Minas Tirith Rampart Wall Battlement (cleanly extracted from 1.png's real curved white-stone curtain wall & turret with blue-white Gondor banner masked cleanly!)
- LOTR/game/38.png: Gondor Counterweight Wall Trebuchet (2x supersampled painted oak beams, forged iron bands, properly circular-masked Gondor stone boulders & White Tree heraldic shield!)"""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

GAME_DIR = Path('LOTR/game')


def make_37_wall():
    """Create 37.png: crisp painted curved Minas Tirith battlement wall section + intact bastion turret."""
    gate = Image.open(GAME_DIR / '1.png').convert('RGBA')
    gw, gh = gate.size

    # Keep FULL top of turret + full curved white-stone rampart wing (from y=0.22 down to bottom)
    wall_crop = gate.crop((0, int(gh * 0.22), int(gw * 0.62), gh))
    arr = np.array(wall_crop, dtype=np.float32)
    ch, cw = arr.shape[:2]
    yy, xx = np.mgrid[:ch, :cw].astype(np.float32)
    r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    is_wood_gate = (xx > cw * 0.87) & (r > b + 20) & (r < 155)
    cut_x = cw * 0.945 + (yy / ch - 0.5) * 14.0
    right_mask = np.clip((cut_x - xx) / 4.0, 0.0, 1.0)
    arr[:, :, 3] = np.where(is_wood_gate, 0.0, a * right_mask)

    out = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')

    # Cleanly paint a crisp Gondor blue-and-white heraldic pennant draped naturally on the curved wall!
    dr = ImageDraw.Draw(out)
    bx, by = int(cw * 0.34), int(ch * 0.42)
    bw, bh = 22, 46
    # Crossbar & soft wall shadow
    dr.polygon([(bx + 3, by + 4), (bx + bw + 4, by + 4), (bx + bw + 4, by + bh - 6), (bx + bw // 2 + 3, by + bh + 4), (bx + 3, by + bh - 6)],
               fill=(40, 44, 48, 95))
    dr.line([(bx - 4, by), (bx + bw + 4, by)], fill=(60, 54, 46, 255), width=3)
    # Left royal Gondor blue half, right ivory-white half
    dr.polygon([(bx, by + 2), (bx + bw // 2, by + 2), (bx + bw // 2, by + bh), (bx, by + bh - 10)],
               fill=(44, 86, 138, 255), outline=(28, 42, 62, 255))
    dr.polygon([(bx + bw // 2, by + 2), (bx + bw, by + 2), (bx + bw, by + bh - 10), (bx + bw // 2, by + bh)],
               fill=(238, 240, 244, 255), outline=(72, 76, 82, 255))
    # Subtle White Tree emblem on pennant
    dr.line([(bx + bw // 2, by + 11), (bx + bw // 2, by + 31)], fill=(214, 224, 236, 220), width=2)
    dr.line([(bx + bw // 2, by + 18), (bx + bw // 2 - 5, by + 14)], fill=(214, 224, 236, 210), width=1)
    dr.line([(bx + bw // 2, by + 18), (bx + bw // 2 + 5, by + 14)], fill=(66, 102, 146, 210), width=1)

    bbox = out.getbbox()
    out = out.crop(bbox)
    sc = 360.0 / max(out.width, out.height)
    out = out.resize((round(out.width * sc), round(out.height * sc)), Image.Resampling.LANCZOS)
    out.save(GAME_DIR / '37.png', optimize=True)
    print(f'Saved LOTR/game/37.png ({out.width}x{out.height})')
    return out


def make_pure_oak_texture(w=256, h=128):
    """Synthesize rich warm honey-oak wood grain matching 6.png & 21.png (ZERO stray metal patches!)."""
    yy, xx = np.mgrid[:h, :w].astype(np.float32)
    # Long fibrous timber streaks + subtle knot ripples matching 21.png's golden-brown oak
    wave = np.sin(xx * 0.045) * 3.8 + np.sin(xx * 0.13 + 1.1) * 1.4
    fibers = np.sin((yy + wave) * 0.72) * 0.55 + np.sin((yy + wave * 1.4) * 1.85) * 0.30 + np.sin((yy * 3.6 + xx * 0.09)) * 0.15
    var = 1.0 + fibers * 0.16 + np.sin(xx * 0.025 + yy * 0.08) * 0.06
    base = np.array([182.0, 126.0, 68.0], dtype=np.float32)
    tex = np.clip(base[None, None, :] * var[:, :, None], 0.0, 255.0)
    # Warm darker crevices inside deep grain fibers
    dark_groove = np.clip(-fibers - 0.35, 0.0, 1.0)
    tex = tex * (1.0 - dark_groove[:, :, None] * 0.38)
    return tex


def extract_clean_boulder(ws_img):
    """Extract a single circularly-masked painted Gondor limestone boulder from 6.png."""
    ww, wh = ws_img.size
    crop = ws_img.crop((int(ww * 0.150), int(wh * 0.512), int(ww * 0.252), int(wh * 0.635))).convert('RGBA')
    arr = np.array(crop, dtype=np.float32)
    bh, bw = arr.shape[:2]
    yy, xx = np.mgrid[:bh, :bw].astype(np.float32)
    d = np.hypot((xx - bw * 0.50) / (bw * 0.45), (yy - bh * 0.50) / (bh * 0.45))
    # Smooth circular stone silhouette + subtle painted outline rim!
    mask = np.clip((1.02 - d) / 0.10, 0.0, 1.0)
    rim = np.exp(-((d - 0.94) / 0.06) ** 2)
    arr[:, :, :3] = arr[:, :, :3] * (1.0 - rim[:, :, None] * 0.52)
    arr[:, :, 3] = np.minimum(arr[:, :, 3], mask * 255.0)
    return Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')


def extract_clean_shield(bal_img):
    """Extract Gondor's blue White Tree heraldic shield from 21.png with clean tapered shield mask."""
    bw, bh = bal_img.size
    crop = bal_img.crop((int(bw * 0.415), int(bh * 0.525), int(bw * 0.495), int(bh * 0.658))).convert('RGBA')
    arr = np.array(crop, dtype=np.float32)
    sh, sw = arr.shape[:2]
    yy, xx = np.mgrid[:sh, :sw].astype(np.float32)
    # Keep only the blue/silver shield pixels (filter out surrounding brown oak timber!)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    is_shield = (b >= r - 12.0) | ((np.abs(r - b) < 28) & (r > 125))
    # Tapered shield interior bounds
    ny = yy / max(1.0, sh - 1)
    nx = (xx / max(1.0, sw - 1) - 0.5) * 2.0
    max_w = np.where(ny < 0.52, 0.92, 0.92 * np.clip(1.0 - ((ny - 0.52) / 0.48) ** 1.4, 0.0, 1.0))
    inside = (np.abs(nx) <= max_w) & (ny >= 0.04) & (ny <= 0.96) & is_shield
    arr[:, :, 3] = np.where(inside, 255.0, 0.0)
    return Image.fromarray(np.uint8(arr), 'RGBA')


def textured_beam(canvas, p0, p1, width, wood_tex, outline=(46, 31, 18, 255), shade=1.0):
    x0, y0 = p0
    x1, y1 = p1
    dx, dy = x1 - x0, y1 - y0
    ln = math.hypot(dx, dy)
    if ln < 1:
        return
    ux, uy = dx / ln, dy / ln
    px, py = -uy, ux
    hw = width * 0.5

    pts = [
        (x0 - px * hw, y0 - py * hw),
        (x1 - px * hw, y1 - py * hw),
        (x1 + px * hw, y1 + py * hw),
        (x0 + px * hw, y0 + py * hw),
    ]
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    bx0, by0 = max(0, int(min(xs)) - 6), max(0, int(min(ys)) - 6)
    bx1, by1 = min(canvas.width, int(max(xs)) + 7), min(canvas.height, int(max(ys)) + 7)
    bw, bh = bx1 - bx0, by1 - by0
    if bw <= 1 or bh <= 1:
        return

    mask = Image.new('L', (bw, bh), 0)
    md = ImageDraw.Draw(mask)
    lpts = [(p[0] - bx0, p[1] - by0) for p in pts]
    md.polygon(lpts, fill=255)

    yy, xx = np.mgrid[:bh, :bw].astype(np.float32)
    rx = xx + bx0 - x0
    ry = yy + by0 - y0
    along = rx * ux + ry * uy
    across = rx * px + ry * py

    th, tw = wood_tex.shape[:2]
    tx = (np.abs(along * 0.85).astype(np.int32)) % tw
    ty = (np.abs((across + hw) * 1.45).astype(np.int32)) % th
    col = wood_tex[ty, tx].copy()

    # Smooth painterly 3D bevel across timber thickness (sunlight top-left, warm shadow bottom-right)
    frac = np.clip((across + hw) / max(1.0, width), 0.0, 1.0)
    bevel = np.where(frac < 0.25, 1.24 - frac * 0.35, 1.15 - (frac - 0.25) * 0.62)
    col = np.clip(col * (bevel * shade)[:, :, None], 0, 255)

    m_arr = np.asarray(mask, dtype=np.float32)
    patch = np.zeros((bh, bw, 4), dtype=np.uint8)
    patch[:, :, :3] = np.uint8(col)
    patch[:, :, 3] = np.uint8(m_arr)

    layer = Image.fromarray(patch, 'RGBA')
    od = ImageDraw.Draw(layer)
    od.line(lpts + [lpts[0]], fill=outline, width=4)
    # Subtle sunlit top chamfer line
    od.line([lpts[0], lpts[1]], fill=(232, 188, 122, 130), width=2)
    canvas.alpha_composite(layer, (bx0, by0))


def steel_band(canvas, p0, p1, t_frac, width, band_len=20):
    x0, y0 = p0
    x1, y1 = p1
    dx, dy = x1 - x0, y1 - y0
    ln = math.hypot(dx, dy)
    ux, uy = dx / ln, dy / ln
    px, py = -uy, ux
    cx = x0 + dx * t_frac
    cy = y0 + dy * t_frac
    hl = band_len * 0.5
    hw = width * 0.54
    pts = [
        (cx - ux * hl - px * hw, cy - uy * hl - py * hw),
        (cx + ux * hl - px * hw, cy + uy * hl - py * hw),
        (cx + ux * hl + px * hw, cy + uy * hl + py * hw),
        (cx - ux * hl + px * hw, cy - uy * hl + py * hw),
    ]
    dr = ImageDraw.Draw(canvas)
    dr.polygon(pts, fill=(138, 146, 158, 255), outline=(42, 44, 48, 255))
    dr.line([pts[0], pts[1]], fill=(224, 232, 240, 255), width=3)
    dr.line([pts[2], pts[3]], fill=(74, 80, 88, 255), width=3)
    dr.ellipse((cx - 4, cy - 4, cx + 4, cy + 4), fill=(212, 220, 230, 255), outline=(42, 44, 48, 255), width=2)


def make_38_trebuchet():
    """2x supersampled painterly Gondor Counterweight Wall Trebuchet matching 6.png & 21.png!"""
    ws = Image.open(GAME_DIR / '6.png').convert('RGBA')
    bal = Image.open(GAME_DIR / '21.png').convert('RGBA')

    wood_tex = make_pure_oak_texture()
    boulder = extract_clean_boulder(ws)
    shield = extract_clean_shield(bal)

    # Render at 2x resolution (920 x 920) then downsample with LANCZOS for buttery smooth anti-aliased linework!
    S = 2
    CW, CH = 460 * S, 460 * S
    cv = Image.new('RGBA', (CW, CH), (0, 0, 0, 0))

    P = lambda x, y: (x * S, y * S)

    fl = P(112, 344)
    fr = P(296, 408)
    bl = P(184, 276)
    br = P(368, 336)

    # 1. Back base sill frame & boulder trough
    textured_beam(cv, bl, br, 22 * S, wood_tex, shade=0.78)
    textured_beam(cv, fl, bl, 20 * S, wood_tex, shade=0.82)
    mid_l = ((fl[0] + bl[0]) * 0.5, (fl[1] + bl[1]) * 0.5)
    mid_r = ((fr[0] + br[0]) * 0.5, (fr[1] + br[1]) * 0.5)
    textured_beam(cv, mid_l, mid_r, 17 * S, wood_tex, shade=0.86)
    textured_beam(cv, (mid_l[0] + 24 * S, mid_l[1] + 10 * S), (mid_r[0] + 16 * S, mid_r[1] + 6 * S), 14 * S, wood_tex, shade=0.90)

    # 2. Back A-frame upright trestle
    pivot_back = P(274, 152)
    textured_beam(cv, (bl[0] + 38 * S, bl[1] + 8 * S), pivot_back, 21 * S, wood_tex, shade=0.76)
    textured_beam(cv, (br[0] - 26 * S, br[1] - 4 * S), pivot_back, 21 * S, wood_tex, shade=0.74)
    textured_beam(cv, P(218, 228), P(326, 256), 14 * S, wood_tex, shade=0.78)

    # 3. Heavy Stone-Filled Counterweight Hopper hanging from front-right arm
    arm_pivot = P(254, 162)
    arm_short = P(346, 204)
    arm_long = P(56, 72)

    cw_top = (arm_short[0], arm_short[1] + 8 * S)
    box_l = cw_top[0] - 40 * S
    box_r = cw_top[0] + 44 * S
    box_t = cw_top[1] + 28 * S
    box_b = cw_top[1] + 108 * S
    textured_beam(cv, cw_top, (box_l + 12 * S, box_t + 6 * S), 10 * S, wood_tex, shade=0.85)
    textured_beam(cv, cw_top, (box_r - 12 * S, box_t + 6 * S), 10 * S, wood_tex, shade=0.80)

    # Heap real circular-masked Gondor limestone boulders inside the counterweight hopper!
    b_cw = boulder.resize((34 * S, 34 * S), Image.Resampling.LANCZOS)
    for ox, oy in [(-20, -6), (2, -10), (22, -4), (-10, 4), (12, 4)]:
        cv.alpha_composite(b_cw, (int(cw_top[0] + ox * S - 17 * S), int(box_t + oy * S - 17 * S)))

    # Shaded wooden plank counterweight hopper with textured timber walls & steel bands!
    dr = ImageDraw.Draw(cv)
    dr.polygon([(box_l - 8 * S, box_t + 8 * S), (box_l + 14 * S, box_t + 16 * S), (box_l + 20 * S, box_b), (box_l - 2 * S, box_b - 10 * S)],
               fill=(108, 74, 40, 255), outline=(42, 28, 16, 255), width=4)
    dr.polygon([(box_l + 14 * S, box_t + 16 * S), (box_r + 4 * S, box_t + 6 * S), (box_r - 4 * S, box_b - 6 * S), (box_l + 20 * S, box_b)],
               fill=(172, 122, 66, 255), outline=(42, 28, 16, 255), width=4)
    # Individual wood plank bevel highlights & seams
    for frac in (0.25, 0.50, 0.75):
        yL = box_t + 16 * S + (box_b - box_t - 16 * S) * frac
        yR = box_t + 6 * S + (box_b - box_t - 12 * S) * frac
        dr.line([(box_l + 16 * S, yL), (box_r - 2 * S, yR)], fill=(76, 50, 24, 255), width=4)
        dr.line([(box_l + 16 * S, yL + 4), (box_r - 2 * S, yR + 4)], fill=(214, 166, 102, 150), width=3)
    # Riveted forged steel bands binding the counterweight box
    for frac in (0.16, 0.84):
        yL = box_t + 16 * S + (box_b - box_t - 16 * S) * frac
        yR = box_t + 6 * S + (box_b - box_t - 12 * S) * frac
        dr.line([(box_l + 14 * S, yL), (box_r + 2 * S, yR)], fill=(138, 148, 160, 255), width=12)
        dr.line([(box_l + 14 * S, yL - 4), (box_r + 2 * S, yR - 4)], fill=(224, 232, 240, 255), width=3)
        dr.line([(box_l + 14 * S, yL + 5), (box_r + 2 * S, yR + 5)], fill=(54, 58, 64, 255), width=3)

    # 4. Massive Long Throwing Arm & Braided Rope Sling holding Carved Gondor Boulder
    textured_beam(cv, arm_long, arm_short, 20 * S, wood_tex, shade=1.06)
    for f in (0.12, 0.36, 0.62, 0.86):
        steel_band(cv, arm_long, arm_short, f, 21 * S, 18)
    dr = ImageDraw.Draw(cv)
    dr.ellipse((arm_pivot[0] - 13 * S, arm_pivot[1] - 13 * S, arm_pivot[0] + 13 * S, arm_pivot[1] + 13 * S),
               fill=(136, 146, 158, 255), outline=(36, 38, 42, 255), width=4)
    dr.ellipse((arm_pivot[0] - 5 * S, arm_pivot[1] - 5 * S, arm_pivot[0] + 5 * S, arm_pivot[1] + 5 * S),
               fill=(232, 238, 244, 255))

    boulder_pos = P(108, 258)
    dr.line([arm_long, (boulder_pos[0] - 15 * S, boulder_pos[1] - 4 * S)], fill=(56, 42, 26, 255), width=9)
    dr.line([arm_long, (boulder_pos[0] - 15 * S, boulder_pos[1] - 4 * S)], fill=(214, 190, 142, 255), width=4)
    dr.line([(arm_long[0] + 10 * S, arm_long[1] + 6 * S), (boulder_pos[0] + 15 * S, boulder_pos[1] - 4 * S)], fill=(56, 42, 26, 255), width=9)
    dr.line([(arm_long[0] + 10 * S, arm_long[1] + 6 * S), (boulder_pos[0] + 15 * S, boulder_pos[1] - 4 * S)], fill=(214, 190, 142, 255), width=4)

    b_sling = boulder.resize((52 * S, 52 * S), Image.Resampling.LANCZOS)
    cv.alpha_composite(b_sling, (boulder_pos[0] - 26 * S, boulder_pos[1] - 26 * S))
    dr = ImageDraw.Draw(cv)
    dr.arc((boulder_pos[0] - 26 * S, boulder_pos[1] - 20 * S, boulder_pos[0] + 26 * S, boulder_pos[1] + 28 * S),
           start=12, end=168, fill=(84, 52, 28, 255), width=12)

    # 5. Front-Left A-Frame Upright Trestle + Base Sill + Steel Brackets
    pivot_front = P(234, 174)
    textured_beam(cv, (fl[0] + 44 * S, fl[1] + 10 * S), pivot_front, 24 * S, wood_tex, shade=1.06)
    textured_beam(cv, (fr[0] - 22 * S, fr[1] - 6 * S), pivot_front, 24 * S, wood_tex, shade=1.00)
    textured_beam(cv, P(226, 366), pivot_front, 19 * S, wood_tex, shade=0.98)
    textured_beam(cv, P(178, 276), P(274, 304), 16 * S, wood_tex, shade=1.02)
    textured_beam(cv, fl, fr, 24 * S, wood_tex, shade=1.05)
    textured_beam(cv, fr, br, 22 * S, wood_tex, shade=0.90)
    steel_band(cv, fl, fr, 0.16, 26 * S, 24)
    steel_band(cv, fl, fr, 0.86, 26 * S, 24)
    steel_band(cv, (fl[0] + 44 * S, fl[1] + 10 * S), pivot_front, 0.86, 25 * S, 24)
    steel_band(cv, (fr[0] - 22 * S, fr[1] - 6 * S), pivot_front, 0.86, 25 * S, 24)

    # Cleanly masked Gondor White Tree heraldic shield mounted on front A-frame!
    sh_im = shield.resize((40 * S, 52 * S), Image.Resampling.LANCZOS)
    cv.alpha_composite(sh_im, (206 * S, 258 * S))

    # Spoked wooden winch wheel
    wx, wy, wr = 148 * S, 344 * S, 30 * S
    dr = ImageDraw.Draw(cv)
    dr.ellipse((wx - wr, wy - wr, wx + wr, wy + wr), fill=(116, 78, 42, 255), outline=(42, 28, 16, 255), width=7)
    dr.ellipse((wx - wr + 14, wy - wr + 14, wx + wr - 14, wy + wr - 14), fill=(54, 36, 20, 255), outline=(196, 146, 84, 255), width=4)
    for i in range(8):
        a = i * math.pi / 4
        dr.line([(wx, wy), (wx + math.cos(a) * (wr - 10), wy + math.sin(a) * (wr - 10))], fill=(186, 136, 74, 255), width=7)
    dr.ellipse((wx - 15, wy - 15, wx + 15, wy + 15), fill=(166, 174, 184, 255), outline=(40, 42, 46, 255), width=4)

    # Clean circular-masked reserve boulders tucked by base
    b_res = boulder.resize((34 * S, 34 * S), Image.Resampling.LANCZOS)
    cv.alpha_composite(b_res, (184 * S, 348 * S))
    cv.alpha_composite(b_res, (212 * S, 356 * S))

    bbox = cv.getbbox()
    final = cv.crop(bbox)
    sc = 390.0 / max(final.width, final.height)
    final = final.resize((round(final.width * sc), round(final.height * sc)), Image.Resampling.LANCZOS)
    final.save(GAME_DIR / '38.png', optimize=True)
    print(f'Saved LOTR/game/38.png ({final.width}x{final.height})')
    return final


def main():
    w_im = make_37_wall()
    t_im = make_38_trebuchet()
    comp = Image.new('RGB', (720, 340), (88, 102, 58))
    for i, sp in enumerate([w_im, t_im]):
        s = 280.0 / max(sp.width, sp.height)
        r = sp.resize((round(sp.width * s), round(sp.height * s)), Image.Resampling.LANCZOS)
        comp.paste(r, (40 + i * 340 + (280 - r.width) // 2, 310 - r.height), r)
    comp.save('LOTR/art-raw/wall_treb_compare.jpg', quality=92)
    print('Saved LOTR/art-raw/wall_treb_compare.jpg')


if __name__ == '__main__':
    main()
