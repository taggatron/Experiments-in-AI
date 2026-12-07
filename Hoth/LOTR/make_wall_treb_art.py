"""Craft studio-grade painted sprites matching LOTR/game/1.png, 6.png, and 21.png:
- LOTR/game/37.png: Minas Tirith Rampart Wall Battlement (extracted/composed directly from 1.png's real curved white-stone curtain wall & turret!)
- LOTR/game/38.png: Gondor Counterweight Wall Trebuchet (textured directly with real weathered oak beams, forged iron bands, Gondor White Tree shield & carved stone boulders sampled from 6.png & 21.png!)"""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

GAME_DIR = Path('LOTR/game')


def make_37_wall():
    """Create 37.png: crisp painted curved Minas Tirith battlement wall section + flanking bastion turret."""
    gate = Image.open(GAME_DIR / '1.png').convert('RGBA')
    gw, gh = gate.size  # ~375 x 385

    # Extract the iconic curved white-stone rampart wall + flanking cylindrical bastion tower from the left/center of 1.png!
    # Left curved wall + front-left turret spans roughly x = 0..61% of 1.png
    wall_crop = gate.crop((0, int(gh * 0.25), int(gw * 0.62), gh))

    # Cleanly fade/sculpt the right cut edge along the tower's natural right stone corner so there's no abrupt gate seam
    arr = np.array(wall_crop, dtype=np.float32)
    ch, cw = arr.shape[:2]
    yy, xx = np.mgrid[:ch, :cw].astype(np.float32)
    # Keep full left curved battlement + left tower; trim any stray brown wooden gate pixels on the far right
    r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    is_wood_gate = (xx > cw * 0.88) & (r > b + 22) & (r < 155)
    # Smooth angled cutoff along the right edge of the turret column
    cut_x = cw * 0.94 + (yy / ch - 0.5) * 14.0
    right_mask = np.clip((cut_x - xx) / 5.0, 0.0, 1.0)
    arr[:, :, 3] = np.where(is_wood_gate, 0.0, a * right_mask)

    # Also grab one crisp blue-and-white Gondor banner from 1.png and hang it proudly on the curved wall!
    banner = gate.crop((int(gw * 0.60), int(gh * 0.37), int(gw * 0.67), int(gh * 0.52)))
    banner = banner.resize((int(banner.width * 1.1), int(banner.height * 1.1)), Image.Resampling.LANCZOS)

    out = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    out.alpha_composite(banner, (int(cw * 0.36), int(ch * 0.36)))

    # Crop tightly and scale to 360px
    bbox = out.getbbox()
    out = out.crop(bbox)
    sc = 360.0 / max(out.width, out.height)
    out = out.resize((round(out.width * sc), round(out.height * sc)), Image.Resampling.LANCZOS)
    out.save(GAME_DIR / '37.png', optimize=True)
    print(f'Saved LOTR/game/37.png ({out.width}x{out.height})')
    return out


def textured_beam(canvas, p0, p1, width, wood_tex, outline=(36, 26, 18, 255), shade=1.0):
    """Draw a painted 3D oak timber beam with wood-grain shading and crisp dark outline."""
    x0, y0 = p0
    x1, y1 = p1
    dx, dy = x1 - x0, y1 - y0
    ln = math.hypot(dx, dy)
    if ln < 1:
        return
    ux, uy = dx / ln, dy / ln
    px, py = -uy, ux
    hw = width * 0.5

    # Compute bounding box
    pts = [
        (x0 - px * hw, y0 - py * hw),
        (x1 - px * hw, y1 - py * hw),
        (x1 + px * hw, y1 + py * hw),
        (x0 + px * hw, y0 + py * hw),
    ]
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    bx0, by0 = max(0, int(min(xs)) - 4), max(0, int(min(ys)) - 4)
    bx1, by1 = min(canvas.width, int(max(xs)) + 5), min(canvas.height, int(max(ys)) + 5)
    bw, bh = bx1 - bx0, by1 - by0
    if bw <= 1 or bh <= 1:
        return

    # Local mask & lit/shadow wood strip
    mask = Image.new('L', (bw, bh), 0)
    md = ImageDraw.Draw(mask)
    lpts = [(p[0] - bx0, p[1] - by0) for p in pts]
    md.polygon(lpts, fill=255)

    yy, xx = np.mgrid[:bh, :bw].astype(np.float32)
    rx = xx + bx0 - x0
    ry = yy + by0 - y0
    along = rx * ux + ry * uy
    across = rx * px + ry * py  # -hw .. +hw

    # Sample oak wood grain along beam length
    th, tw = wood_tex.shape[:2]
    tx = (np.abs(along * 1.4).astype(np.int32)) % tw
    ty = (np.abs((across + hw) * 2.2).astype(np.int32)) % th
    col = wood_tex[ty, tx].copy()

    # Cylindrical top-left sunlight bevel shading across beam width!
    bevel = 1.16 - 0.38 * np.clip((across + hw) / max(1.0, width), 0.0, 1.0)
    grain_rib = 1.0 + 0.07 * np.sin(across * 1.1 + np.sin(along * 0.08) * 1.6)
    col = np.clip(col * (bevel * grain_rib * shade)[:, :, None], 0, 255)

    m_arr = np.asarray(mask, dtype=np.float32)
    patch = np.zeros((bh, bw, 4), dtype=np.uint8)
    patch[:, :, :3] = np.uint8(col)
    patch[:, :, 3] = np.uint8(m_arr)

    # Crisp outline stroke
    layer = Image.fromarray(patch, 'RGBA')
    od = ImageDraw.Draw(layer)
    od.line(lpts + [lpts[0]], fill=outline, width=2)
    canvas.alpha_composite(layer, (bx0, by0))


def steel_band(canvas, p0, p1, t_frac, width, band_len=11):
    """Draw a riveted forged-silver Gondor iron bracket band around a timber beam."""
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
    dr.polygon(pts, fill=(146, 154, 166, 255), outline=(36, 40, 46, 255))
    # Bright sunlit edge highlight
    dr.line([pts[0], pts[1]], fill=(224, 232, 240, 255), width=2)
    # Rivet dot
    dr.ellipse((cx - 2.2, cy - 2.2, cx + 2.2, cy + 2.2), fill=(210, 216, 224, 255), outline=(42, 44, 48, 255))


def make_38_trebuchet():
    """Create 38.png: Gondor Counterweight Wall Trebuchet matching 6.png & 21.png brushwork!"""
    ws = Image.open(GAME_DIR / '6.png').convert('RGBA')
    bal = Image.open(GAME_DIR / '21.png').convert('RGBA')

    # Sample real oak wood grain patch from 6.png's stacked timbers / 21.png's oak frame!
    bw, bh = bal.size
    wood_patch = np.asarray(
        bal.crop((int(bw * 0.44), int(bh * 0.28), int(bw * 0.58), int(bh * 0.46))).convert('RGB'),
        dtype=np.float32
    )
    # Brighten wood slightly to match Gondor warm honey-oak palette
    wood_tex = np.clip(wood_patch * 1.04, 0, 255)

    # Sample a real carved limestone boulder from 6.png's ammunition pyramid!
    ww, wh = ws.size
    boulder_crop = ws.crop((int(ww * 0.145), int(wh * 0.505), int(ww * 0.255), int(wh * 0.645)))
    # Sample Gondor White Tree blue heraldic shield from 21.png!
    shield_crop = bal.crop((int(bw * 0.41), int(bh * 0.52), int(bw * 0.50), int(bh * 0.66)))

    CW, CH = 460, 460
    cv = Image.new('RGBA', (CW, CH), (0, 0, 0, 0))
    dr = ImageDraw.Draw(cv)

    # ---- 1. BASE TURNTABLES & HEAVY OAK SILL FRAME (Isometric 3/4 facing right/down-right) ----
    # Back-right & front-left sill beams + cross ties
    fl = (112, 344)   # front-left corner
    fr = (296, 408)   # front-right corner (facing enemy!)
    bl = (184, 276)   # back-left corner
    br = (368, 336)   # back-right corner

    # Back sill beams (drawn behind counterweight)
    textured_beam(cv, bl, br, 22, wood_tex, shade=0.80)
    textured_beam(cv, fl, bl, 20, wood_tex, shade=0.84)
    # Middle cross deck planks & boulder trough rail
    mid_l = ((fl[0] + bl[0]) * 0.5, (fl[1] + bl[1]) * 0.5)
    mid_r = ((fr[0] + br[0]) * 0.5, (fr[1] + br[1]) * 0.5)
    textured_beam(cv, mid_l, mid_r, 18, wood_tex, shade=0.88)
    textured_beam(cv, (mid_l[0] + 24, mid_l[1] + 10), (mid_r[0] + 16, mid_r[1] + 6), 14, wood_tex, shade=0.92)

    # ---- 2. BACK A-FRAME UPRIGHT TRESTLE (Behind throwing arm) ----
    pivot_back = (274, 152)
    textured_beam(cv, (bl[0] + 38, bl[1] + 8), pivot_back, 21, wood_tex, shade=0.78)
    textured_beam(cv, (br[0] - 26, br[1] - 4), pivot_back, 21, wood_tex, shade=0.75)
    textured_beam(cv, (218, 228), (326, 256), 14, wood_tex, shade=0.80)

    # ---- 3. HEAVY STONE-FILLED COUNTERWEIGHT HOPPER (Hanging front-right under short arm!) ----
    arm_pivot = (254, 162)
    arm_short = (346, 204)   # front-right short lever end carrying massive counterweight!
    arm_long = (56, 72)      # back-left long throwing tip reaching high skyward!

    # Counterweight box suspended from arm_short
    cw_top = (arm_short[0], arm_short[1] + 8)
    # Trapezoid Gondor stone-filled iron-bound hopper
    box_l = cw_top[0] - 40
    box_r = cw_top[0] + 44
    box_t = cw_top[1] + 28
    box_b = cw_top[1] + 106
    # Hanging iron strut bars
    textured_beam(cv, cw_top, (box_l + 12, box_t + 6), 10, wood_tex, shade=0.86)
    textured_beam(cv, cw_top, (box_r - 12, box_t + 6), 10, wood_tex, shade=0.82)
    # Hopper front & side wooden faces with stone ballast visible at top
    dr = ImageDraw.Draw(cv)
    # Stone ballast heaped inside hopper top
    for sx, sy, sr in [(-18, 2, 14), (0, -3, 16), (18, 3, 14), (-8, 8, 13), (12, 9, 13)]:
        dr.ellipse((cw_top[0] + sx - sr, box_t + sy - sr * 0.75, cw_top[0] + sx + sr, box_t + sy + sr * 0.75),
                   fill=(196, 192, 182, 255), outline=(62, 58, 52, 255), width=2)
    # Side shaded wooden plank face
    dr.polygon([(box_l - 8, box_t + 8), (box_l + 14, box_t + 16), (box_l + 20, box_b), (box_l - 2, box_b - 10)],
               fill=(108, 76, 44, 255), outline=(36, 26, 18, 255))
    # Front sunlit wooden hopper face
    dr.polygon([(box_l + 14, box_t + 16), (box_r + 4, box_t + 6), (box_r - 4, box_b - 6), (box_l + 20, box_b)],
               fill=(164, 118, 66, 255), outline=(36, 26, 18, 255))
    # Plank grooves & steel bands across counterweight box
    for frac in (0.28, 0.56, 0.84):
        yL = box_t + 16 + (box_b - box_t - 16) * frac
        yR = box_t + 6 + (box_b - box_t - 12) * frac
        dr.line([(box_l + 15, yL), (box_r, yR)], fill=(64, 44, 24, 255), width=2)
    for frac in (0.18, 0.80):
        yL = box_t + 16 + (box_b - box_t - 16) * frac
        yR = box_t + 6 + (box_b - box_t - 12) * frac
        dr.line([(box_l + 14, yL), (box_r + 2, yR)], fill=(154, 164, 176, 255), width=6)
        dr.line([(box_l + 14, yL - 2), (box_r + 2, yR - 2)], fill=(224, 232, 240, 255), width=2)

    # ---- 4. MASSIVE LONG THROWING ARM & BRAIDED ROPE SLING WITH CARVED BOULDER ----
    textured_beam(cv, arm_long, arm_short, 20, wood_tex, shade=1.08)
    for f in (0.12, 0.36, 0.62, 0.86):
        steel_band(cv, arm_long, arm_short, f, 21, 11)
    # Iron axle pin & pivot collar
    dr = ImageDraw.Draw(cv)
    dr.ellipse((arm_pivot[0] - 12, arm_pivot[1] - 12, arm_pivot[0] + 12, arm_pivot[1] + 12),
               fill=(136, 146, 158, 255), outline=(32, 34, 38, 255), width=2)
    dr.ellipse((arm_pivot[0] - 5, arm_pivot[1] - 5, arm_pivot[0] + 5, arm_pivot[1] + 5),
               fill=(228, 234, 242, 255))

    # Braided rope sling hanging from throwing tip down to gleaming Gondor limestone boulder!
    boulder_pos = (106, 260)
    dr.line([arm_long, (boulder_pos[0] - 14, boulder_pos[1] - 4)], fill=(54, 42, 28, 255), width=5)
    dr.line([arm_long, (boulder_pos[0] - 14, boulder_pos[1] - 4)], fill=(208, 184, 138, 255), width=2)
    dr.line([(arm_long[0] + 10, arm_long[1] + 6), (boulder_pos[0] + 16, boulder_pos[1] - 4)], fill=(54, 42, 28, 255), width=5)
    dr.line([(arm_long[0] + 10, arm_long[1] + 6), (boulder_pos[0] + 16, boulder_pos[1] - 4)], fill=(208, 184, 138, 255), width=2)

    # Paste real painted Gondor carved stone boulder into the sling cradle!
    b_im = boulder_crop.resize((52, 52), Image.Resampling.LANCZOS)
    cv.alpha_composite(b_im, (boulder_pos[0] - 26, boulder_pos[1] - 26))
    # Leather sling cup cradling boulder bottom
    dr = ImageDraw.Draw(cv)
    dr.arc((boulder_pos[0] - 26, boulder_pos[1] - 20, boulder_pos[0] + 26, boulder_pos[1] + 28),
           start=12, end=168, fill=(76, 46, 24, 255), width=7)

    # ---- 5. FRONT-LEFT A-FRAME UPRIGHT TRESTLE (In front of arm, giving true 3D depth!) ----
    pivot_front = (234, 174)
    textured_beam(cv, (fl[0] + 44, fl[1] + 10), pivot_front, 24, wood_tex, shade=1.06)
    textured_beam(cv, (fr[0] - 22, fr[1] - 6), pivot_front, 24, wood_tex, shade=1.00)
    # Central vertical kingpost & horizontal cross-brace
    textured_beam(cv, (226, 366), pivot_front, 20, wood_tex, shade=0.98)
    textured_beam(cv, (178, 276), (274, 304), 16, wood_tex, shade=1.02)
    # Front base sill beams
    textured_beam(cv, fl, fr, 24, wood_tex, shade=1.05)
    textured_beam(cv, fr, br, 22, wood_tex, shade=0.92)
    # Riveted silver-steel Gondor brackets at key joints
    steel_band(cv, fl, fr, 0.16, 26, 14)
    steel_band(cv, fl, fr, 0.86, 26, 14)
    steel_band(cv, (fl[0] + 44, fl[1] + 10), pivot_front, 0.86, 25, 14)
    steel_band(cv, (fr[0] - 22, fr[1] - 6), pivot_front, 0.86, 25, 14)

    # Gondor White Tree heraldic shield proudly mounted on the front A-frame!
    sh_im = shield_crop.resize((42, 54), Image.Resampling.LANCZOS)
    cv.alpha_composite(sh_im, (206, 258))

    # Spoked wooden winch wheel on the lower-left frame!
    wx, wy, wr = 148, 344, 30
    dr = ImageDraw.Draw(cv)
    dr.ellipse((wx - wr, wy - wr, wx + wr, wy + wr), fill=(92, 62, 34, 255), outline=(34, 24, 16, 255), width=4)
    dr.ellipse((wx - wr + 7, wy - wr + 7, wx + wr - 7, wy + wr - 7), fill=(46, 32, 20, 255), outline=(172, 128, 72, 255), width=2)
    for i in range(8):
        a = i * math.pi / 4
        dr.line([(wx, wy), (wx + math.cos(a) * (wr - 5), wy + math.sin(a) * (wr - 5))], fill=(182, 134, 74, 255), width=4)
    dr.ellipse((wx - 8, wy - 8, wx + 8, wy + 8), fill=(166, 174, 184, 255), outline=(36, 38, 42, 255), width=2)

    # Extra stacked limestone boulders tucked by the winch base
    b_small = boulder_crop.resize((34, 34), Image.Resampling.LANCZOS)
    cv.alpha_composite(b_small, (186, 348))
    cv.alpha_composite(b_small, (212, 356))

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
    # Save quick preview sheet
    comp = Image.new('RGB', (720, 340), (88, 102, 58))
    for i, sp in enumerate([w_im, t_im]):
        s = 280.0 / max(sp.width, sp.height)
        r = sp.resize((round(sp.width * s), round(sp.height * s)), Image.Resampling.LANCZOS)
        comp.paste(r, (40 + i * 340 + (280 - r.width) // 2, 310 - r.height), r)
    comp.save('LOTR/art-raw/wall_treb_compare.jpg', quality=92)
    print('Saved LOTR/art-raw/wall_treb_compare.jpg')


if __name__ == '__main__':
    main()
