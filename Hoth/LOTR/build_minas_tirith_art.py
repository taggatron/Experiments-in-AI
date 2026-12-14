"""Synthesize AAA photorealistic Minas Tirith architectural layers & 2x-supersampled curved wall atlas
using 1024x1024 seamlessly-quilted photographic Gondorian PBR materials (Albedo + Normal + Cavity AO)
calibrated pixel-for-pixel against 0.png (Citadel), 1.png (Gatehouse) & 2.png (Watchtower):

1. MONUMENTAL NORMAL-MAPPED CURVED WALLS (mt_walls.png + mt_wall_atlas.js, SC=1.25, 2x SS):
   - True 3D projecting battered stone buttresses with sloped beveled weather-caps & directional cast shadows
   - Continuous thick 3D crenellated parapet breastwork (solid sill, deep embrasures, beveled coping slabs,
     inner parapet curb, & real angled merlon shadows sweeping across curved radial flagstone wall-walks)
   - Sculpted 3D arched machicolation galleries & stepped protruding tapered stone corbel brackets
   - Splayed recessed arched Gothic arrow slits with sunlit/shaded stone jambs, projecting sills & runoff patina
   - Twin profiled beveled string-course belt moldings, heavy battered base plinths, organic moss/rain weathering
   - Sculpted cylindrical Trebuchet Bastion Turrets with arched corbel collars, low crenellated battery rims,
     radial wedge-cut flagstone decks, & chiseled recessed stone/wrought-iron swivel tracks
   - Draped heraldic White-Tree-of-Gondor banners & carved ashlar interior wall access stairs

2. RADIAL CONCENTRIC GONDORIAN CITY PAVEMENTS & COURT OF THE FOUNTAIN (mt_base.png, SC=1.25):
   - Multi-band polar radial fan-laid photographic limestone flagstones (zero Cartesian grid clash, zero stretching!)
   - Architectural ring zoning: outer marble coping curb + recessed stone drainage gutter, grand concentric
     paved avenues framed by paired dark-slate granite & honed ivory-marble border bands, shadowed inner sidewalks
   - Ceremonial fan-paved radial threshold plazas at the Great Gate causeway & every stair top/bottom landing
   - True directional upper-tier wall cast shadows matching the upper-right-SE sun of 0.png/1.png/2.png
   - Palatial concentric marble mosaic Court of the Fountain on Level 4 with beveled stone basin & azure water

3. 2X-SUPERSAMPLED MONUMENTAL 3D GONDORIAN GRAND STAIRWAYS (mt_base.png):
   - Solid battered ashlar masonry carriage side-walls with recessed blind Gothic relieving arches
   - 20 individually sculpted overhanging bullnose stone steps split by a broad mid-flight resting landing,
     with staggered ashlar risers, under-nosing shadow lips, inlaid dark-slate margins, worn sunlit marble treads,
     and directional balustrade shadows falling diagonally across every step
   - Thick stepped Gondorian limestone balustrade cheek walls with beveled coping & wing-wall tier locks
   - 6 sculpted Gothic newel piers per staircase crowned with stone finials & warm glowing wrought-iron braziers
"""
import json
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ART_DIR = Path('/Users/danieltagg/.gemini/antigravity/brain/01f6c092-367e-4cff-a7a0-195987b3413a')
RAW_DIR = Path('LOTR/art-raw')
GAME_DIR = Path('LOTR/game')

# Must match LOTR/game/minastirith.js world geometry EXACTLY!
BW_WORLD, BH_WORLD = 2100.0, 1920.0
OX_WORLD, OY_WORLD = BW_WORLD / 2.0, BH_WORLD / 2.0 + 235.0
RY = 0.72
PROW_ANG = 0.56

# Crisp high-res render scale (1.25 px per world unit -> 2625 x 2400; razor sharp even at 1.48x zoom!)
SC = 1.25
BW, BH = int(round(BW_WORLD * SC)), int(round(BH_WORLD * SC))
OX, OY = OX_WORLD * SC, OY_WORLD * SC

# Synced Multi-Level Elevations (TRUE DOUBLE-HEIGHT WALLS!)
E_L1, E_L1_WALL = 38.0,  110.0
E_L2, E_L2_WALL = 118.0, 186.0
E_L3, E_L3_WALL = 194.0, 258.0
E_L4 = 276.0

CITY_A0, CITY_A1 = -0.80, 2.70

MT_STAIRS = [
    {'id': 'gate',    'wallIdx': 0, 'aCenter': 0.56,  'halfSpan': 0.125, 'rStart': 788, 'rEnd': 706, 'fromElev': 0.0,  'toElev': E_L1, 'isGate': True},
    {'id': 's12_w',   'wallIdx': 1, 'aCenter': 2.26,  'halfSpan': 0.145, 'rStart': 576, 'rEnd': 508, 'fromElev': E_L1, 'toElev': E_L2, 'isGate': False},
    {'id': 's12_e',   'wallIdx': 1, 'aCenter': -0.08, 'halfSpan': 0.145, 'rStart': 576, 'rEnd': 508, 'fromElev': E_L1, 'toElev': E_L2, 'isGate': False},
    {'id': 's23_sw',  'wallIdx': 2, 'aCenter': 1.76,  'halfSpan': 0.175, 'rStart': 390, 'rEnd': 326, 'fromElev': E_L2, 'toElev': E_L3, 'isGate': False},
    {'id': 's23_ne',  'wallIdx': 2, 'aCenter': -0.46, 'halfSpan': 0.175, 'rStart': 390, 'rEnd': 326, 'fromElev': E_L2, 'toElev': E_L3, 'isGate': False},
    {'id': 's34_cit', 'wallIdx': 3, 'aCenter': 2.18,  'halfSpan': 0.235, 'rStart': 218, 'rEnd': 158, 'fromElev': E_L3, 'toElev': E_L4, 'isGate': False},
]

MT_CITY_SLOTS = [
    (1, 642, 1.48), (1, 642, 1.94), (1, 644, 2.48), (1, 644, -0.50), (1, 644, 0.14), (1, 644, 0.98),
    (2, 452, 1.24), (2, 452, 1.78), (2, 452, 2.53), (2, 452, -0.52), (2, 452, 0.12),
    (3, 274, 2.48), (3, 274, 1.38), (3, 274, -0.10),
]

WALL_SLOTS = [
    {'id': 'w1_ne', 'lvl': 1, 'rIn': 696, 'rOut': 774, 'eBot': 0.0,   'eDeck': E_L1, 'eTop': E_L1_WALL, 'a0': -0.79, 'a1': -0.14, 'dark': False, 'trebA': -0.44, 'banner': True,  'join0': False, 'join1': True,  'stairs': [-0.65, -0.25]},
    {'id': 'w1_e',  'lvl': 1, 'rIn': 696, 'rOut': 774, 'eBot': 0.0,   'eDeck': E_L1, 'eTop': E_L1_WALL, 'a0': -0.10, 'a1':  0.41, 'dark': False, 'trebA':  0.18, 'banner': True,  'join0': True,  'join1': True,  'stairs': [-0.01,  0.34]},
    {'id': 'w1_se', 'lvl': 1, 'rIn': 696, 'rOut': 774, 'eBot': 0.0,   'eDeck': E_L1, 'eTop': E_L1_WALL, 'a0':  0.71, 'a1':  1.26, 'dark': False, 'trebA':  0.96, 'banner': True,  'join0': True,  'join1': True,  'stairs': [ 0.81,  1.15]},
    {'id': 'w1_s',  'lvl': 1, 'rIn': 696, 'rOut': 774, 'eBot': 0.0,   'eDeck': E_L1, 'eTop': E_L1_WALL, 'a0':  1.30, 'a1':  1.96, 'dark': False, 'trebA':  1.62, 'banner': False, 'join0': True,  'join1': True,  'stairs': [ 1.43,  1.83]},
    {'id': 'w1_sw', 'lvl': 1, 'rIn': 696, 'rOut': 774, 'eBot': 0.0,   'eDeck': E_L1, 'eTop': E_L1_WALL, 'a0':  2.00, 'a1':  2.69, 'dark': False, 'trebA':  None,  'banner': False, 'join0': True,  'join1': False, 'stairs': [ 2.14,  2.36,  2.58]},

    {'id': 'w2_ne', 'lvl': 2, 'rIn': 522, 'rOut': 562, 'eBot': 46.0,  'eDeck': E_L2, 'eTop': E_L2_WALL, 'a0': -0.79, 'a1': -0.25, 'dark': False, 'trebA':  None,  'banner': False, 'join0': False, 'join1': False, 'stairs': [-0.64, -0.37]},
    {'id': 'w2_e',  'lvl': 2, 'rIn': 522, 'rOut': 562, 'eBot': 46.0,  'eDeck': E_L2, 'eTop': E_L2_WALL, 'a0':  0.09, 'a1':  0.42, 'dark': False, 'trebA':  0.24, 'banner': True,  'join0': False, 'join1': False, 'stairs': [ 0.13,  0.36]},
    {'id': 'w2_se', 'lvl': 2, 'rIn': 522, 'rOut': 562, 'eBot': 46.0,  'eDeck': E_L2, 'eTop': E_L2_WALL, 'a0':  0.72, 'a1':  1.42, 'dark': False, 'trebA':  1.06, 'banner': True,  'join0': False, 'join1': True,  'stairs': [ 0.85,  1.29]},
    {'id': 'w2_s',  'lvl': 2, 'rIn': 522, 'rOut': 562, 'eBot': 46.0,  'eDeck': E_L2, 'eTop': E_L2_WALL, 'a0':  1.46, 'a1':  2.09, 'dark': False, 'trebA':  None,  'banner': False, 'join0': True,  'join1': False, 'stairs': [ 1.62,  1.94]},
    {'id': 'w2_sw', 'lvl': 2, 'rIn': 522, 'rOut': 562, 'eBot': 46.0,  'eDeck': E_L2, 'eTop': E_L2_WALL, 'a0':  2.43, 'a1':  2.69, 'dark': False, 'trebA':  None,  'banner': False, 'join0': False, 'join1': False, 'stairs': [ 2.56]},

    {'id': 'w3_e',  'lvl': 3, 'rIn': 340, 'rOut': 376, 'eBot': 126.0, 'eDeck': E_L3, 'eTop': E_L3_WALL, 'a0': -0.26, 'a1':  0.34, 'dark': False, 'trebA': -0.06, 'banner': True,  'join0': False, 'join1': False, 'stairs': [-0.18,  0.19]},
    {'id': 'w3_se', 'lvl': 3, 'rIn': 340, 'rOut': 376, 'eBot': 126.0, 'eDeck': E_L3, 'eTop': E_L3_WALL, 'a0':  0.78, 'a1':  1.56, 'dark': False, 'trebA':  1.16, 'banner': True,  'join0': False, 'join1': False, 'stairs': [ 0.93,  1.40]},
    {'id': 'w3_sw', 'lvl': 3, 'rIn': 340, 'rOut': 376, 'eBot': 126.0, 'eDeck': E_L3, 'eTop': E_L3_WALL, 'a0':  1.96, 'a1':  2.69, 'dark': False, 'trebA':  None,  'banner': False, 'join0': False, 'join1': False, 'stairs': [ 2.16,  2.51]},
]

# Universal cinematic directional sun matching 0.png, 1.png & 2.png (upper-right-SE, elevation ~34 deg)
_sun = np.array([0.78, 0.28, 0.56], dtype=np.float32)
SUN_DIR = _sun / np.linalg.norm(_sun)
_view = np.array([0.0, 0.62, 0.78], dtype=np.float32)
VIEW_DIR = _view / np.linalg.norm(_view)
_half = SUN_DIR + VIEW_DIR
HALF_VEC = _half / np.linalg.norm(_half)
# World XY shadow offset per unit height dz: shadow falls toward WNW (-X, -Y)
SH_DX_PER_Z = -float(SUN_DIR[0] / SUN_DIR[2]) * 0.78  # ~ -1.08 world X per unit Z
SH_DY_PER_Z = -float(SUN_DIR[1] / SUN_DIR[2]) * 0.78  # ~ -0.39 world Y per unit Z

rng = np.random.default_rng(4242)


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0 + 1e-6), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def ang_diff(a, b):
    return (a - b + math.pi) % (2.0 * math.pi) - math.pi


def lp(r, a, elev=0.0, ox=OX, oy=OY, sc=SC):
    return (ox + math.cos(a) * r * sc, oy + math.sin(a) * r * RY * sc - elev * sc)


def wp(wx, wy, elev=0.0, ox=OX, oy=OY, sc=SC):
    return (ox + wx * sc, oy + wy * RY * sc - elev * sc)


def alpha_over_arr(dst, src_rgb, src_a):
    """Standard Porter-Duff alpha-over in float32 arrays (0..255)."""
    sa = src_a
    da = dst[..., 3:4] / 255.0
    oa = sa + da * (1.0 - sa)
    out = np.empty_like(dst)
    out[..., :3] = (src_rgb * sa + dst[..., :3] * da * (1.0 - sa)) / np.maximum(oa, 1e-5)
    out[..., 3:4] = oa * 255.0
    return out


# ==============================================================================
# 1. SEAMLESS PBR MATERIAL PIPELINE (1024x1024 Photographic Albedo + Normal + AO)
# ==============================================================================

def periodic_blur(arr, sigma):
    H, W = arr.shape
    fy = np.fft.fftfreq(H)[:, None]
    fx = np.fft.rfftfreq(W)[None, :]
    g = np.exp(-2.0 * (np.pi * sigma) ** 2 * (fx * fx + fy * fy)).astype(np.float32)
    return np.fft.irfft2(np.fft.rfft2(arr) * g, s=(H, W)).astype(np.float32)


def dp_min_seam_horiz(tex, overlap=112):
    """Make HxWx3 texture 100% horizontally seamless via Efros-Freeman minimum-error DP seam."""
    H, W, _ = tex.shape
    L = tex[:, :overlap]
    R = tex[:, W - overlap:]
    diff = np.mean((L - R) ** 2, axis=2)
    cost = np.zeros_like(diff)
    back = np.zeros((H, overlap), dtype=np.int32)
    cost[0] = diff[0]
    cols = np.arange(overlap)
    for y in range(1, H):
        prev = cost[y - 1]
        c_left = np.concatenate(([1e12], prev[:-1]))
        c_mid = prev
        c_right = np.concatenate((prev[1:], [1e12]))
        stacked = np.stack([c_left, c_mid, c_right], axis=0)
        idx = np.argmin(stacked, axis=0)
        cost[y] = diff[y] + stacked[idx, cols]
        back[y] = idx - 1
    seam = np.zeros(H, dtype=np.int32)
    seam[H - 1] = int(np.argmin(cost[H - 1]))
    for y in range(H - 2, -1, -1):
        seam[y] = np.clip(seam[y + 1] + back[y + 1, seam[y + 1]], 0, overlap - 1)
    xs = np.arange(overlap, dtype=np.float32)[None, :]
    t = np.clip((xs - seam[:, None] + 3.0) / 6.0, 0.0, 1.0)
    t = t * t * (3.0 - 2.0 * t)
    blended = R * (1.0 - t[:, :, None]) + L * t[:, :, None]
    out = np.concatenate([blended, tex[:, overlap:W - overlap]], axis=1)
    return np.asarray(
        Image.fromarray(np.uint8(np.clip(out, 0, 255))).resize((W, H), Image.Resampling.LANCZOS),
        dtype=np.float32
    )


def mortar_crop_vert(tex, search=96):
    """Crop top & bottom exactly on darkest horizontal mortar courses for invisible vertical tiling."""
    H, W, _ = tex.shape
    lum = 0.299 * tex[:, :, 0] + 0.587 * tex[:, :, 1] + 0.114 * tex[:, :, 2]
    row_m = lum.mean(axis=1)
    y0 = int(np.argmin(row_m[:search]))
    y1 = H - search + int(np.argmin(row_m[H - search:]))
    cropped = tex[y0:y1]
    res = np.asarray(
        Image.fromarray(np.uint8(np.clip(cropped, 0, 255))).resize((W, H), Image.Resampling.LANCZOS),
        dtype=np.float32
    )
    ov = 8
    top = res[:ov].copy()
    bot = res[H - ov:].copy()
    w = np.linspace(0.0, 1.0, ov, dtype=np.float32)[:, None, None]
    w = w * w * (3.0 - 2.0 * w)
    res[:ov] = top * (0.5 + 0.5 * w) + bot[::-1] * (0.5 - 0.5 * w)
    res[H - ov:] = bot * (1.0 - 0.5 * w) + top[::-1] * (0.5 * w)
    return res


class PBRMaterial:
    def __init__(self, albedo, normal_strength=2.2, spec=0.08, shininess=16.0, is_dark=False):
        self.albedo = albedo.astype(np.float32)  # (H, W, 3) 0..255
        self.H, self.W = albedo.shape[:2]
        self.spec = spec
        self.shininess = shininess
        self.is_dark = is_dark

        lum = (0.299 * albedo[:, :, 0] + 0.587 * albedo[:, :, 1] + 0.114 * albedo[:, :, 2]) / 255.0
        h_fine = lum - periodic_blur(lum, 3.0)
        h_med = lum - periodic_blur(lum, 14.0)
        h_map = h_fine * 0.58 + h_med * 0.42

        # Periodic multi-scale Sobel gradient for crisp beveled stone micro-normals
        gx1 = np.roll(h_map, -1, axis=1) - np.roll(h_map, 1, axis=1)
        gy1 = np.roll(h_map, -1, axis=0) - np.roll(h_map, 1, axis=0)
        gx2 = (np.roll(h_map, -2, axis=1) - np.roll(h_map, 2, axis=1)) * 0.5
        gy2 = (np.roll(h_map, -2, axis=0) - np.roll(h_map, 2, axis=0)) * 0.5
        self.nx = (-(gx1 * 0.65 + gx2 * 0.35) * normal_strength).astype(np.float32)
        self.ny = (-(gy1 * 0.65 + gy2 * 0.35) * normal_strength).astype(np.float32)

        # Cavity / mortar micro-AO (darkens recessed cracks and joints realistically!)
        cavity = np.minimum(0.0, h_med * 1.55 + h_fine * 1.10)
        self.ao = np.clip(1.0 + cavity * 1.85, 0.48, 1.0).astype(np.float32)
        self.height = h_map.astype(np.float32)

    def sample(self, u, v):
        """Vectorized bilinear sampling of (albedo, nx, ny, ao) at float UV pixel coordinates."""
        W, H = self.W, self.H
        uf = np.mod(u, W)
        vf = np.mod(v, H)
        x0 = np.floor(uf).astype(np.int32)
        y0 = np.floor(vf).astype(np.int32)
        x1 = (x0 + 1) % W
        y1 = (y0 + 1) % H
        fx = (uf - x0).astype(np.float32)
        fy = (vf - y0).astype(np.float32)

        w00 = (1.0 - fx) * (1.0 - fy)
        w10 = fx * (1.0 - fy)
        w01 = (1.0 - fx) * fy
        w11 = fx * fy

        alb = (self.albedo[y0, x0] * w00[..., None] +
               self.albedo[y0, x1] * w10[..., None] +
               self.albedo[y1, x0] * w01[..., None] +
               self.albedo[y1, x1] * w11[..., None])
        nx = self.nx[y0, x0] * w00 + self.nx[y0, x1] * w10 + self.nx[y1, x0] * w01 + self.nx[y1, x1] * w11
        ny = self.ny[y0, x0] * w00 + self.ny[y0, x1] * w10 + self.ny[y1, x0] * w01 + self.ny[y1, x1] * w11
        ao = self.ao[y0, x0] * w00 + self.ao[y0, x1] * w10 + self.ao[y1, x0] * w01 + self.ao[y1, x1] * w11
        return alb, nx, ny, ao


def load_pbr_material(filename, coursed, target_rgb, normal_strength=2.2, spec=0.08, shininess=16.0,
                      is_dark=False, tame_orange=False, soften_outliers=0.0):
    tex = np.asarray(Image.open(RAW_DIR / filename).convert('RGB'), dtype=np.float32)
    if coursed:
        tex = mortar_crop_vert(tex, search=96)
        tex = dp_min_seam_horiz(tex, overlap=112)
    else:
        tex = dp_min_seam_horiz(tex, overlap=128)
        tex = dp_min_seam_horiz(tex.transpose(1, 0, 2), overlap=128).transpose(1, 0, 2)

    # Periodic illumination flattener (eliminates broad light/dark tiling patches)
    lum = 0.299 * tex[:, :, 0] + 0.587 * tex[:, :, 1] + 0.114 * tex[:, :, 2]
    blur_l = periodic_blur(lum, 68.0)
    mean_l = float(lum.mean())
    gain = np.power(mean_l / np.maximum(blur_l, 15.0), 0.65)
    tex = np.clip(tex * gain[:, :, None], 0, 255)

    if tame_orange:
        rb = tex[:, :, 0] - tex[:, :, 2]
        excess = np.clip((rb - 20.0) / 34.0, 0.0, 1.0)
        gray = (0.299 * tex[:, :, 0] + 0.587 * tex[:, :, 1] + 0.114 * tex[:, :, 2])[:, :, None]
        warm_neutral = gray * np.array([1.022, 1.005, 0.962], dtype=np.float32)[None, None, :]
        tex = tex * (1.0 - excess[:, :, None] * 0.74) + warm_neutral * (excess[:, :, None] * 0.74)

    if soften_outliers > 0.0:
        # Gently pull extreme block-to-block chromatic/luma outliers toward local mean so tiled pavements never repeat visually
        mean_col = tex.mean(axis=(0, 1), keepdims=True)
        tex = mean_col + (tex - mean_col) * (1.0 - soften_outliers)

    # Calibrate mean albedo cleanly to 0.png / 1.png / 2.png neutral limestone/basalt reference!
    cur = tex.mean(axis=(0, 1))
    tex = np.clip(tex * (np.array(target_rgb, dtype=np.float32) / np.maximum(cur, 1.0))[None, None, :], 0, 255)
    return PBRMaterial(tex, normal_strength=normal_strength, spec=spec, shininess=shininess, is_dark=is_dark)


def make_world_noise_field(size=512, freqs=(3, 7, 15, 31), weights=(0.42, 0.28, 0.18, 0.12)):
    """Seamless multi-octave macro weathering noise field for organic non-repeating dust, patina & moss."""
    acc = np.zeros((size, size), dtype=np.float32)
    for f, w in zip(freqs, weights):
        g = rng.normal(0.0, 1.0, size=(f, f)).astype(np.float32)
        wrapped = np.tile(g, (3, 3))
        big = np.asarray(Image.fromarray(wrapped).resize((size * 3, size * 3), Image.Resampling.BICUBIC), dtype=np.float32)
        acc += big[size:size * 2, size:size * 2] * w
    return acc


def sample_noise_bilinear(field, u, v):
    H, W = field.shape
    uf = np.mod(u, W)
    vf = np.mod(v, H)
    x0 = np.floor(uf).astype(np.int32)
    y0 = np.floor(vf).astype(np.int32)
    x1 = (x0 + 1) % W
    y1 = (y0 + 1) % H
    fx = (uf - x0).astype(np.float32)
    fy = (vf - y0).astype(np.float32)
    return (field[y0, x0] * (1 - fx) * (1 - fy) +
            field[y0, x1] * fx * (1 - fy) +
            field[y1, x0] * (1 - fx) * fy +
            field[y1, x1] * fx * fy)


def shade_pbr(alb, nx_w, ny_w, nz_w, ao=1.0, shadow=1.0, spec_str=0.08, shininess=16.0, is_dark=False):
    """Physically-based Gondor sunlight + cool sky hemisphere ambient + Blinn-Phong mineral specular!
    Calibrated so white limestone ranges cleanly from [65,68,74] (shadow) to [242,232,213] (sunlit),
    matching 0.png, 1.png & 2.png pixel-for-pixel."""
    inv_l = 1.0 / np.sqrt(nx_w * nx_w + ny_w * ny_w + nz_w * nz_w + 1e-8)
    nx = nx_w * inv_l
    ny = ny_w * inv_l
    nz = nz_w * inv_l

    ndotl = nx * SUN_DIR[0] + ny * SUN_DIR[1] + nz * SUN_DIR[2]
    diff = np.maximum(0.0, (ndotl + 0.08) / 1.08) * shadow

    ndoth = np.maximum(0.0, nx * HALF_VEC[0] + ny * HALF_VEC[1] + nz * HALF_VEC[2])
    spec = np.power(ndoth, shininess) * spec_str * shadow * (0.35 + 0.65 * ao)

    sky_f = np.clip(0.5 + 0.5 * nz, 0.0, 1.0)
    # Cool blue-slate sky ambient + warm golden direct sunlight (exact 0.png / 1.png color temperature split!)
    if is_dark:
        amb_r = (0.30 + 0.22 * sky_f) * ao
        amb_g = (0.32 + 0.23 * sky_f) * ao
        amb_b = (0.38 + 0.25 * sky_f) * ao
        sun_r, sun_g, sun_b = 0.86 * diff, 0.82 * diff, 0.78 * diff
        sp_rgb = (182.0, 198.0, 218.0)
    else:
        amb_r = (0.33 + 0.21 * sky_f) * ao
        amb_g = (0.35 + 0.22 * sky_f) * ao
        amb_b = (0.40 + 0.23 * sky_f) * ao
        sun_r, sun_g, sun_b = 0.78 * diff, 0.72 * diff, 0.60 * diff
        sp_rgb = (255.0, 246.0, 228.0)

    r = alb[..., 0] * (amb_r + sun_r) + spec * sp_rgb[0]
    g = alb[..., 1] * (amb_g + sun_g) + spec * sp_rgb[1]
    b = alb[..., 2] * (amb_b + sun_b) + spec * sp_rgb[2]
    return np.stack([r, g, b], axis=-1)


def composite_pbr_poly(canvas_arr, poly_pts, mat, N_geom, T_u, T_v, uv_fn=None,
                       shadow_fn=None, ao_mul=1.0, aa_blur=0.0, extra_tint=None):
    """Render any 3D architectural polygon with bilinear PBR normal-mapped lighting & anti-aliased edges."""
    xs = [p[0] for p in poly_pts]
    ys = [p[1] for p in poly_pts]
    H, W = canvas_arr.shape[:2]
    x0 = max(0, int(math.floor(min(xs))) - 2)
    y0 = max(0, int(math.floor(min(ys))) - 2)
    x1 = min(W, int(math.ceil(max(xs))) + 3)
    y1 = min(H, int(math.ceil(max(ys))) + 3)
    if x1 <= x0 or y1 <= y0:
        return
    bw, bh = x1 - x0, y1 - y0
    mask_im = Image.new('L', (bw, bh), 0)
    ImageDraw.Draw(mask_im).polygon([(p[0] - x0, p[1] - y0) for p in poly_pts], fill=255)
    if aa_blur > 0.0:
        mask_im = mask_im.filter(ImageFilter.GaussianBlur(radius=aa_blur))
    m = np.asarray(mask_im, dtype=np.float32) / 255.0
    if m.max() <= 0.01:
        return

    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    if uv_fn is not None:
        u, v = uv_fn(xx, yy)
    else:
        u, v = xx * 2.2, yy * 2.2

    alb, tnx, tny, tao = mat.sample(u, v)
    nx_w = N_geom[0] + tnx * T_u[0] + tny * T_v[0]
    ny_w = N_geom[1] + tnx * T_u[1] + tny * T_v[1]
    nz_w = N_geom[2] + tnx * T_u[2] + tny * T_v[2]
    sh = shadow_fn(xx, yy) if shadow_fn is not None else 1.0
    col = shade_pbr(alb, nx_w, ny_w, nz_w, ao=tao * ao_mul, shadow=sh,
                    spec_str=mat.spec, shininess=mat.shininess, is_dark=mat.is_dark)
    if extra_tint is not None:
        col *= extra_tint
    canvas_arr[y0:y1, x0:x1] = alpha_over_arr(canvas_arr[y0:y1, x0:x1], np.clip(col, 0, 255), m[:, :, None])


def clip_arc_intervals(a0, a1, side):
    out = []
    windows = [(0.0, math.pi), (2 * math.pi, 3 * math.pi), (-2 * math.pi, -math.pi)] if side == 'south' else \
              [(-math.pi, 0.0), (math.pi, 2 * math.pi)]
    for w0, w1 in windows:
        s0 = max(a0, w0)
        s1 = min(a1, w1)
        if s1 - s0 > 1e-4:
            out.append((s0, s1))
    return out


# ==============================================================================
# 2. TRUE 3D CYLINDRICAL ASHLAR WALLS, MACHICOLATIONS, BUTTRESSES & PARAPETS
# ==============================================================================

def render_cylindrical_ashlar_face(arr, r_cyl, a0, a1, elev_top, elev_bot, mat, is_black,
                                   macro_noise, side='south', ox=OX, oy=OY, sc=SC,
                                   skip_gate=False, add_belt_courses=True, add_slits=True,
                                   add_machicolations=True, add_buttresses=True,
                                   skip_buttress_angles=(), aa_blur=0.0,
                                   but_ref_r=None, but_max_proj=None):
    """Exact plumb-vertical cylindrical PBR normal-mapped Gondorian masonry wall with:
    - Sculpted 3D overhanging cornice + arched machicolation vaults + stepped tapered stone corbel brackets
    - Twin profiled beveled string-course belt moldings & heavy battered foundation plinth
    - Recessed splayed arched Gothic arrow slits with sunlit/shaded jamb reveals & projecting sills
    - True 3D geometrically extruded battered stone buttresses with sloped weather-caps & wall cast shadows!"""
    H, W = arr.shape[:2]
    intervals = clip_arc_intervals(a0, a1, side)
    if not intervals:
        return

    wall_h_world = max(1.0, elev_top - elev_bot)
    mach_bot = min(0.24, 17.5 / wall_h_world)

    for s0, s1 in intervals:
        steps = max(28, int(round((s1 - s0) * 84)))
        mask_im = Image.new('L', (W, H), 0)
        wd = ImageDraw.Draw(mask_im)
        for i in range(steps):
            aa0 = s0 + (s1 - s0) * (i / steps)
            aa1 = s0 + (s1 - s0) * ((i + 1) / steps)
            a_mid = (aa0 + aa1) * 0.5
            if skip_gate and abs(ang_diff(a_mid, 0.56)) < 0.12:
                continue
            t0 = lp(r_cyl, aa0, elev_top, ox, oy, sc)
            t1 = lp(r_cyl, aa1, elev_top, ox, oy, sc)
            b0 = lp(r_cyl, aa0, elev_bot, ox, oy, sc)
            b1 = lp(r_cyl, aa1, elev_bot, ox, oy, sc)
            wd.polygon([t0, t1, b1, b0], fill=255)
        if aa_blur > 0.0:
            mask_im = mask_im.filter(ImageFilter.GaussianBlur(radius=aa_blur))
        wm = np.asarray(mask_im, dtype=np.float32) / 255.0
        ys, xs = np.where(wm > 0.01)
        if not len(ys):
            continue

        cos_a = np.clip((xs - ox) / (r_cyl * sc), -1.0, 1.0)
        ang_w = np.arccos(cos_a) if side == 'south' else -np.arccos(cos_a)

        y_top_w = oy + np.sin(ang_w) * r_cyl * RY * sc - elev_top * sc
        y_bot_w = oy + np.sin(ang_w) * r_cyl * RY * sc - elev_bot * sc
        v_frac = np.clip((ys - y_top_w) / np.maximum(1.0, y_bot_w - y_top_w), 0.0, 1.0)

        # World-scale UV mapping into 1024x1024 photographic ashlar (1024px = ~225 world units -> crisp stone scale matching 1.png!)
        arc_len = (ang_w + math.pi) * r_cyl
        tex_u = arc_len * 4.55
        tex_v = v_frac * wall_h_world * 5.20
        alb, tnx, tny, tao = mat.sample(tex_u, tex_v)

        # Non-repeating macro stone weathering (travertine warm/cool clouding & subtle rainwater vertical streaks)
        n_mac = sample_noise_bilinear(macro_noise, arc_len * 0.85, v_frac * wall_h_world * 0.95)
        n_str = sample_noise_bilinear(macro_noise, arc_len * 4.2, v_frac * wall_h_world * 0.25)
        alb *= (1.0 + n_mac * 0.075)[:, None]
        alb[:, 0] += n_mac * 4.0
        alb[:, 2] -= n_mac * 3.5

        # Cylindrical surface basis: outward radial N, tangent T_u (along +a), vertical T_v (along -Z / down)
        sgn = 1.0 if side == 'south' else -1.0
        N_x = np.cos(ang_w) * sgn
        N_y = np.sin(ang_w) * sgn
        N_z = np.zeros_like(N_x)
        Tu_x = -np.sin(ang_w)
        Tu_y = np.cos(ang_w)
        # Tangent-space normal perturbation in 3D world space!
        nx_w = N_x + tnx * Tu_x
        ny_w = N_y + tnx * Tu_y
        nz_w = N_z - tny  # v increases downward (-Z)

        ao = tao.copy()
        shadow = np.ones_like(v_frac)

        # Heavy battered base plinth (lower 22% flares slightly outward -> subtle upward normal + heavier dark stone!)
        if add_belt_courses:
            in_plinth = smoothstep(0.77, 0.81, v_frac)
            nz_w += in_plinth * 0.14
            alb *= (1.0 - in_plinth * 0.10)[:, None]

            # Twin profiled 3D beveled stone string-course belt moldings (bright top chamfer + crisp cast shadow underneath!)
            for bm_v, bw_v in [(0.50, 0.024), (0.78, 0.030)]:
                top_bevel = np.exp(-((v_frac - bm_v) / (bw_v * 0.36)) ** 2)
                bot_lip = np.exp(-((v_frac - (bm_v + bw_v * 0.55)) / (bw_v * 0.30)) ** 2)
                cast_sh = np.exp(-((v_frac - (bm_v + bw_v * 1.15)) / (bw_v * 0.55)) ** 2)
                nz_w += top_bevel * 0.72 - bot_lip * 0.38
                shadow *= (1.0 - cast_sh * 0.62)
                ao *= (1.0 - cast_sh * 0.28)

        # TRUE 3D SCULPTED ARCHED MACHICOLATION GALLERY & STEPPED TAPERED STONE CORBEL BRACKETS!
        if add_machicolations:
            bay_w = 11.6  # world units per corbel arch bay (1:1 synced with fine Minas Tirith scalloped merlons!)
            bay_ph = np.mod(arc_len / bay_w, 1.0)
            in_corb = (v_frac >= mach_bot * 0.18) & (v_frac <= mach_bot * 1.00)
            v_loc = (v_frac - mach_bot * 0.18) / max(1e-4, mach_bot * 0.82)  # 0 at arch crown, 1 at corbel foot

            # Cantilevered upper cornice drip-molding ledge (v_frac in 0 .. mach_bot*0.18)
            corn_top = np.exp(-((v_frac - mach_bot * 0.05) / max(0.004, mach_bot * 0.07)) ** 2)
            corn_lip = np.exp(-((v_frac - mach_bot * 0.16) / max(0.004, mach_bot * 0.06)) ** 2)
            nz_w += corn_top * 0.75 - corn_lip * 0.45
            shadow *= (1.0 - np.exp(-((v_frac - mach_bot * 0.22) / max(0.005, mach_bot * 0.09)) ** 2) * 0.55)

            # Deep semi-circular recessed machicolation arch niche (center of each bay: bay_ph in [0.16, 0.84])
            ax_arch = (bay_ph - 0.5) / 0.33
            ay_arch = np.maximum(0.0, (0.44 - v_loc) / 0.44)
            arch_r = np.hypot(ax_arch, ay_arch)
            in_arch = in_corb & (arch_r < 0.96) & (v_loc < 0.92)
            # Inside the 3D vaulted arch recess: deep shadowed throat on top-left, slight warm grazing catchlight on inner right cheek!
            vault_depth = np.clip((0.96 - arch_r) / 0.35, 0.0, 1.0) * smoothstep(0.95, 0.55, v_loc)
            inner_right_bounce = smoothstep(0.55, 0.86, bay_ph) * smoothstep(0.28, 0.88, v_loc) * 0.32
            arch_sh = np.where(in_arch, np.clip(0.14 + inner_right_bounce - 0.10 * vault_depth, 0.08, 0.55), 1.0)
            shadow *= arch_sh
            ao *= np.where(in_arch, 0.38 + 0.32 * (1.0 - vault_depth), 1.0)
            # Molded stone archivolt rim framing the arch top
            on_rim = in_corb & (arch_r >= 0.86) & (arch_r <= 1.12) & (v_loc < 0.52)
            nz_w += np.where(on_rim, 0.32, 0.0)

            # Stepped tapered 3D projecting stone corbel brackets (between arches: bay_ph < 0.18 or > 0.82)
            # Taper narrower as v_loc approaches 1.0 (bottom of corbel console!)
            corb_half = 0.20 - 0.08 * np.clip(v_loc, 0.0, 1.0)
            d_br = np.minimum(bay_ph, 1.0 - bay_ph)
            on_br = in_corb & (d_br < corb_half)
            # 3 horizontal stepped stone tiers on each corbel bracket catching bright top light!
            br_steps = np.exp(-((np.mod(v_loc * 3.0, 1.0) - 0.12) / 0.14) ** 2)
            nz_w += np.where(on_br, 0.25 + br_steps * 0.52, 0.0)
            # Left/right sunlit & shadowed flanks of each projecting corbel bracket!
            br_right_side = in_corb & (bay_ph > 0.0) & (bay_ph < corb_half) & (bay_ph > corb_half * 0.45)
            br_left_side = in_corb & (bay_ph < 1.0) & (1.0 - bay_ph < corb_half) & (1.0 - bay_ph > corb_half * 0.45)
            nx_w += np.where(br_right_side, -Tu_x * 0.52, np.where(br_left_side, Tu_x * 0.52, 0.0))
            ny_w += np.where(br_right_side, -Tu_y * 0.52, np.where(br_left_side, Tu_y * 0.52, 0.0))
            # Crisp cast overhang shadow directly beneath the machicolation corbel gallery!
            under_gal = np.exp(-((v_frac - mach_bot * 1.10) / max(0.010, mach_bot * 0.24)) ** 2)
            corb_drip_sh = np.where(on_br, 1.0, 1.0 - 0.46 * under_gal)
            shadow *= corb_drip_sh
            ao *= (1.0 - 0.26 * under_gal)

        # TRUE 3D RECESSED SPLAYED ARCHED GOTHIC ARROW SLITS (matching 37.png & 2.png!)
        if add_slits:
            slit_spacing = 74.0  # matches buttress bay spacing cleanly!
            # Offset arrow slits midway between buttresses!
            slit_ph = np.mod((arc_len + slit_spacing * 0.5) / slit_spacing, 1.0)
            dx_s = (slit_ph - 0.5) * slit_spacing  # world units from slit center

            def apply_arched_slit(v_top, v_bot, slit_hw, frame_hw, is_cross=False):
                nonlocal alb, nx_w, ny_w, nz_w, ao, shadow
                h_s = v_bot - v_top
                arch_h = h_s * 0.20
                v_spring = v_top + arch_h
                # Rounded Gothic arch head
                in_rect_y = (v_frac >= v_spring) & (v_frac <= v_bot)
                in_arch_y = (v_frac >= v_top) & (v_frac < v_spring)
                arch_u = np.abs(dx_s) / max(0.1, slit_hw)
                arch_v = (v_spring - v_frac) / max(1e-4, arch_h)
                in_open = (in_rect_y & (np.abs(dx_s) <= slit_hw)) | (in_arch_y & (arch_u * arch_u + arch_v * arch_v <= 1.0))
                if is_cross:
                    in_open = in_open | ((np.abs(v_frac - (v_top + h_s * 0.45)) < h_s * 0.065) & (np.abs(dx_s) <= slit_hw * 2.0))

                # Splayed stone jambs (outer chamfered surround catching real directional sun!)
                j_u = np.abs(dx_s) / max(0.1, frame_hw)
                j_v = (v_spring - v_frac) / max(1e-4, arch_h * 1.45)
                in_jamb = ((in_rect_y & (np.abs(dx_s) <= frame_hw)) | (in_arch_y & (j_u * j_u + j_v * j_v <= 1.0))) & (~in_open)
                # Left jamb reveal (dx_s < 0) tilts toward +Tu; right jamb reveal (dx_s > 0) tilts toward -Tu!
                j_sgn = np.where(dx_s < 0.0, 0.72, -0.72)
                nx_w = np.where(in_jamb, nx_w + Tu_x * j_sgn, nx_w)
                ny_w = np.where(in_jamb, ny_w + Tu_y * j_sgn, ny_w)
                ao = np.where(in_jamb, ao * 0.78, ao)

                # Projecting beveled stone sill below arrow slit + subtle rainwater dark streak
                in_sill = (v_frac > v_bot) & (v_frac <= v_bot + h_s * 0.14) & (np.abs(dx_s) <= frame_hw * 1.15)
                in_sill_sh = (v_frac > v_bot + h_s * 0.14) & (v_frac <= v_bot + h_s * 0.28) & (np.abs(dx_s) <= frame_hw * 1.15)
                nz_w = np.where(in_sill, nz_w + 0.75, nz_w)
                shadow = np.where(in_sill_sh, shadow * 0.56, shadow)

                # Deep pitch-dark interior embrasure opening
                alb = np.where(in_open[:, None], np.array([22.0, 24.0, 28.0], dtype=np.float32), alb)
                ao = np.where(in_open, 0.42, ao)
                shadow = np.where(in_open, 0.12, shadow)

            apply_arched_slit(0.26, 0.43, slit_hw=1.55, frame_hw=3.45, is_cross=True)
            if wall_h_world >= 102.0:
                apply_arched_slit(0.59, 0.71, slit_hw=1.35, frame_hw=3.05, is_cross=False)

        # Inner north-facing vaulted relief arcades (matching classical Gondor inner retaining galleries!)
        if side == 'north' and wall_h_world >= 48.0:
            bay_n = 34.0
            n_ph = np.mod(arc_len / bay_n, 1.0)
            in_ga = (v_frac >= 0.20) & (v_frac <= 0.86)
            ga_d = np.hypot((n_ph - 0.5) * 2.25, np.maximum(0.0, (0.38 - v_frac) / 0.18))
            in_rec = in_ga & (ga_d < 0.68)
            in_pier = in_ga & (~in_rec)
            shadow = np.where(in_rec, shadow * 0.58, shadow)
            ao = np.where(in_rec, ao * 0.72, ao)
            # Sunlit/shaded inner arch reveal
            nx_w = np.where(in_rec & (n_ph > 0.62), nx_w - Tu_x * 0.55, nx_w)
            ny_w = np.where(in_rec & (n_ph > 0.62), ny_w - Tu_y * 0.55, ny_w)
            nz_w = np.where(in_pier & (v_frac < 0.24), nz_w + 0.45, nz_w)

        # Shade with full physically-based directional sun + cool sky ambient + specular!
        wcol = shade_pbr(alb, nx_w, ny_w, nz_w, ao=ao, shadow=shadow,
                         spec_str=mat.spec, shininess=mat.shininess, is_dark=is_black)

        # Organic rainwater vertical streaks dripping from beneath machicolations + mossy damp basal patina!
        rain_m = smoothstep(0.18, 0.92, n_str) * smoothstep(mach_bot, mach_bot + 0.35, v_frac) * (1.0 - smoothstep(0.65, 1.0, v_frac)) * 0.16
        wcol *= (1.0 - rain_m[:, None])

        grime_j = n_str * 0.055 + n_mac * 0.04
        grime = smoothstep(0.66, 1.0, v_frac + grime_j) * (0.48 if not is_black else 0.36)
        grime_col = np.array([58.0, 62.0, 48.0], dtype=np.float32) if not is_black else np.array([22.0, 26.0, 32.0], dtype=np.float32)
        wcol = wcol * (1.0 - grime[:, None]) + grime_col[None, :] * grime[:, None]

        # Subtle crisp grounding contact AO right along the very bottom foot (bottom 5%)
        foot_ao = smoothstep(0.93, 1.0, v_frac) * 0.35
        wcol *= (1.0 - foot_ao[:, None])

        a_w = wm[ys, xs, None]
        dst_px = arr[ys, xs]
        a_d = dst_px[:, 3:4] / 255.0
        oa = a_w + a_d * (1.0 - a_w)
        arr[ys, xs, :3] = (np.clip(wcol, 0, 255) * a_w + dst_px[:, :3] * a_d * (1.0 - a_w)) / np.maximum(oa, 1e-5)
        arr[ys, xs, 3:4] = oa * 255.0

    # TRUE 3D GEOMETRICALLY EXTRUDED BATTERED STONE BUTTRESSES (matching 0.png Citadel!)
    if add_buttresses and side == 'south' and wall_h_world >= 34.0:
        but_spacing = 74.0
        r_but = but_ref_r if but_ref_r is not None else r_cyl
        e_cap = elev_top - (wall_h_world * mach_bot * 1.04 if add_machicolations else 6.0)
        for s0, s1 in intervals:
            # Place buttresses cleanly at exact integer multiples of but_spacing along reference arc_len!
            al0 = (s0 + math.pi) * r_but
            al1 = (s1 + math.pi) * r_but
            k0 = int(math.ceil((al0 + 18.0) / but_spacing))
            k1 = int(math.floor((al1 - 18.0) / but_spacing))
            # Sort back-to-front in screen Y so nearer buttresses always cleanly overlap!
            but_angles = []
            for k in range(k0, k1 + 1):
                a_b = (k * but_spacing) / r_but - math.pi
                if math.sin(a_b) < 0.08:
                    continue
                if skip_gate and abs(ang_diff(a_b, 0.56)) < 0.16:
                    continue
                if any(abs(ang_diff(a_b, sa)) < span for sa, span in skip_buttress_angles):
                    continue
                but_angles.append(a_b)
            but_angles.sort(key=lambda a: math.sin(a))

            for a_b in but_angles:
                render_3d_buttress(arr, r_cyl, a_b, e_cap, elev_bot, mat, is_black,
                                   ox=ox, oy=oy, sc=sc, wall_h_world=wall_h_world, max_proj=but_max_proj)


def render_3d_buttress(arr, r_cyl, a_b, e_cap, e_bot, mat, is_black, ox, oy, sc, wall_h_world, max_proj=None):
    """Render a true 3D projecting battered Gondorian stone buttress with sloped coping cap & cast wall shadow!"""
    ca, sa = math.cos(a_b), math.sin(a_b)
    tx, ty = -sa, ca  # unit tangent along +a (SW/W on south wall)

    hw_top = 6.2
    hw_bot = 8.2
    proj_top = 5.8
    proj_bot = min(13.5, 6.5 + wall_h_world * 0.055)
    if max_proj is not None:
        proj_bot = min(proj_bot, max_proj)
        proj_top = min(proj_top, max_proj * 0.62)
    cap_slope_h = 5.5

    def bpt(dr, dt, elev):
        wx = ca * (r_cyl + dr) + tx * dt
        wy = sa * (r_cyl + dr) + ty * dt
        return (ox + wx * sc, oy + wy * RY * sc - elev * sc)

    # 8 corners of the battered 3D stone buttress prism + sloped top weather-cap back corners
    b_bl = bpt(0.0, -hw_bot, e_bot)
    b_br = bpt(0.0, +hw_bot, e_bot)
    b_fl = bpt(proj_bot, -hw_bot, e_bot)
    b_fr = bpt(proj_bot, +hw_bot, e_bot)

    t_bl = bpt(0.0, -hw_top, e_cap + cap_slope_h)
    t_br = bpt(0.0, +hw_top, e_cap + cap_slope_h)
    t_fl = bpt(proj_top, -hw_top, e_cap)
    t_fr = bpt(proj_top, +hw_top, e_cap)

    # 1. Cast directional shadow from buttress onto the adjacent curtain wall (sweeping toward -X / WNW!)
    sh_dt_sun = (-SUN_DIR[0] * tx - SUN_DIR[1] * ty)  # projection of shadow direction onto +tangent!
    if abs(sh_dt_sun) > 0.12:
        sgn_sh = 1.0 if sh_dt_sun > 0 else -1.0
        sh_w_top = proj_top * abs(sh_dt_sun) * 1.45
        sh_w_bot = proj_bot * abs(sh_dt_sun) * 1.45
        sp0 = bpt(0.0, sgn_sh * hw_top, e_cap + 1.0)
        sp1 = bpt(0.0, sgn_sh * (hw_top + sh_w_top), e_cap - 4.0)
        sp2 = bpt(0.0, sgn_sh * (hw_bot + sh_w_bot), e_bot)
        sp3 = bpt(0.0, sgn_sh * hw_bot, e_bot)
        H, W = arr.shape[:2]
        xs = [p[0] for p in (sp0, sp1, sp2, sp3)]
        ys = [p[1] for p in (sp0, sp1, sp2, sp3)]
        x0, y0 = max(0, int(min(xs)) - 4), max(0, int(min(ys)) - 4)
        x1, y1 = min(W, int(max(xs)) + 5), min(H, int(max(ys)) + 5)
        if x1 > x0 and y1 > y0:
            sm = Image.new('L', (x1 - x0, y1 - y0), 0)
            ImageDraw.Draw(sm).polygon([(p[0] - x0, p[1] - y0) for p in (sp0, sp1, sp2, sp3)], fill=125)
            sm = sm.filter(ImageFilter.GaussianBlur(radius=max(1.0, 1.3 * sc)))
            m_sh = np.asarray(sm, dtype=np.float32) / 255.0
            # Darken only where wall exists (respect dst alpha!)
            sub = arr[y0:y1, x0:x1]
            wall_a = sub[:, :, 3:4] / 255.0
            k_sh = (1.0 - m_sh[:, :, None] * 0.46 * wall_a)
            sub[:, :, 0] *= k_sh[:, :, 0] * 0.98
            sub[:, :, 1] *= k_sh[:, :, 0] * 0.99
            sub[:, :, 2] *= np.minimum(1.0, k_sh[:, :, 0] * 1.04)

    # Helper UV mapping in consistent world stone scale (4.55 u, 5.20 v)
    y_cap_ref = (t_fl[1] + t_fr[1]) * 0.5
    y_bot_ref = (b_fl[1] + b_fr[1]) * 0.5
    x_ref = (t_fl[0] + t_fr[0]) * 0.5

    def face_uv(xx, yy, u_off=0.0):
        return (xx - x_ref) / sc * 4.55 + u_off, (yy - y_cap_ref) / sc * 5.20

    # Basal moss & belt-course shading along the buttress vertical extent!
    def buttress_shadow_fn(xx, yy):
        vf = np.clip((yy - y_cap_ref) / max(1.0, y_bot_ref - y_cap_ref), 0.0, 1.0)
        sh = np.ones_like(vf)
        # Subtle drip-shadow directly under the overhanging weather-cap lip + lower plinth shadow
        sh *= 1.0 - 0.36 * np.exp(-((vf - 0.03) / 0.04) ** 2)
        if wall_h_world >= 60.0:
            sh *= 1.0 - 0.34 * np.exp(-((vf - 0.78) / 0.035) ** 2)
        sh *= 1.0 - 0.34 * smoothstep(0.75, 1.0, vf)
        return sh

    # 2. Visible camera-facing side flank (+tangent flank visible if cos(a) > 0; -tangent flank visible if cos(a) < 0)
    if ca > 0.02:
        # +tangent flank (faces south-westward on east walls -> cool shadowed flank!)
        composite_pbr_poly(
            arr, [t_br, t_fr, b_fr, b_br], mat,
            N_geom=(tx, ty, 0.05), T_u=(ca, sa, 0.0), T_v=(0.0, 0.0, -1.0),
            uv_fn=lambda xx, yy: face_uv(xx, yy, 180.0),
            shadow_fn=buttress_shadow_fn, ao_mul=0.92, aa_blur=0.35
        )
    if ca < -0.02:
        # -tangent flank (faces south-eastward on west walls -> bright sunlit flank matching 0.png!)
        composite_pbr_poly(
            arr, [t_bl, t_fl, b_fl, b_bl], mat,
            N_geom=(-tx, -ty, 0.05), T_u=(-ca, -sa, 0.0), T_v=(0.0, 0.0, -1.0),
            uv_fn=lambda xx, yy: face_uv(xx, yy, 360.0),
            shadow_fn=buttress_shadow_fn, ao_mul=0.95, aa_blur=0.35
        )

    # 3. Front battered face (tilted slightly upward -> catches warm golden sun on SE arcs!)
    n_fr = np.array([ca, sa, 0.14], dtype=np.float32)
    n_fr /= np.linalg.norm(n_fr)
    composite_pbr_poly(
        arr, [t_fl, t_fr, b_fr, b_fl], mat,
        N_geom=tuple(n_fr), T_u=(tx, ty, 0.0), T_v=(0.0, 0.0, -1.0),
        uv_fn=lambda xx, yy: face_uv(xx, yy, 40.0),
        shadow_fn=buttress_shadow_fn, ao_mul=0.96, aa_blur=0.35
    )

    # 4. Sloped beveled weather-cap stone at the top of the buttress (catches crisp sunlit top highlight!)
    n_cap = np.array([ca * 0.45, sa * 0.45, 0.89], dtype=np.float32)
    n_cap /= np.linalg.norm(n_cap)
    composite_pbr_poly(
        arr, [t_bl, t_br, t_fr, t_fl], mat,
        N_geom=tuple(n_cap), T_u=(tx, ty, 0.0), T_v=(ca, sa, 0.0),
        uv_fn=lambda xx, yy: face_uv(xx, yy, 512.0),
        ao_mul=1.04, aa_blur=0.30
    )


def render_crenellated_parapet_arc(arr, r_outer, a0, a1, e_deck, mat_wall, mat_cap, is_black,
                                   ox, oy, sc, back_side=False, skip_angles=(),
                                   par_thick=6.8, sill_h=5.2, merlon_h=6.2, merlon_arc_w=9.0, crenel_arc_w=2.6,
                                   cast_walkway_shadow=True, elev_fn=None):
    """Render a TRUE 3D continuous Minas Tirith Gondorian scalloped parapet frieze:
    - Solid continuous weathered-stone parapet breastwork sill
    - Tightly-pitched rhythmic row of compact softly-ogival scalloped merlon teeth synced 1:1 to corbels
    - Crisp narrow V/U embrasure notches & curved sunlit marble coping caps
    - Real directional cast shadows thrown by the parapet across the flagstone wall-walk!"""
    r_in_par = r_outer - par_thick
    arc_total = (a1 - a0) * r_outer
    pitch = merlon_arc_w + crenel_arc_w
    n_bays = max(2, int(round(arc_total / pitch)))
    da_bay = (a1 - a0) / n_bays
    mer_frac = merlon_arc_w / pitch
    H, W = arr.shape[:2]

    def pt(r, a, el):
        return lp(r, a, el + (elev_fn(a) - e_deck if elev_fn else 0.0), ox, oy, sc)

    def should_skip(a_mid):
        return any(abs(ang_diff(a_mid, sa)) < span for sa, span in skip_angles)

    # 1. REAL DIRECTIONAL CAST SHADOW OF PARAPET & MERLONS ACROSS THE WALKWAY DECK!
    if cast_walkway_shadow:
        sh_im = Image.new('L', (W, H), 0)
        sh_dr = ImageDraw.Draw(sh_im)
        for i in range(n_bays):
            ba0 = a0 + i * da_bay
            ba1 = ba0 + da_bay
            b_mid = (ba0 + ba1) * 0.5
            if should_skip(b_mid):
                continue
            # Continuous sill shadow
            p0 = pt(r_in_par, ba0, e_deck)
            p1 = pt(r_in_par, ba1, e_deck)
            s_dx = SH_DX_PER_Z * sill_h * sc
            s_dy = SH_DY_PER_Z * sill_h * RY * sc
            sh_dr.polygon([p0, p1, (p1[0] + s_dx, p1[1] + s_dy), (p0[0] + s_dx, p0[1] + s_dy)], fill=95)
            # Taller merlon shadow tooth projecting further across the walkway!
            ma0 = ba0 + da_bay * (1.0 - mer_frac) * 0.5
            ma1 = ba1 - da_bay * (1.0 - mer_frac) * 0.5
            mp0 = pt(r_in_par, ma0, e_deck)
            mp1 = pt(r_in_par, ma1, e_deck)
            m_dx = SH_DX_PER_Z * (sill_h + merlon_h) * sc
            m_dy = SH_DY_PER_Z * (sill_h + merlon_h) * RY * sc
            sh_dr.polygon([mp0, mp1, (mp1[0] + m_dx, mp1[1] + m_dy), (mp0[0] + m_dx, mp0[1] + m_dy)], fill=125)
        sh_im = sh_im.filter(ImageFilter.GaussianBlur(radius=max(0.8, 1.0 * sc)))
        sm = np.asarray(sh_im, dtype=np.float32) / 255.0
        # Apply shadow strictly onto existing walkway pixels (where arr alpha > 40)
        ys_s, xs_s = np.where((sm > 0.01) & (arr[:, :, 3] > 40))
        if len(ys_s):
            k = 1.0 - sm[ys_s, xs_s] * 0.42
            arr[ys_s, xs_s, 0] *= k * 0.96
            arr[ys_s, xs_s, 1] *= k * 0.98
            arr[ys_s, xs_s, 2] *= np.minimum(1.0, k * 1.05)

    # 2. CONTINUOUS SOLID PARAPET SILL WALL (base breastwork from e_deck to e_deck + sill_h)
    e_sill = e_deck + sill_h
    e_top = e_sill + merlon_h

    def draw_arc_segment_3d(sa0, sa1, eb, et, r_o, r_i, is_merlon=False):
        a_m = (sa0 + sa1) * 0.5
        ca, sa = math.cos(a_m), math.sin(a_m)
        tx, ty = -sa, ca
        sub_n = 10 if is_merlon else max(2, int(round((sa1 - sa0) * 48)))

        def merlon_el(t_u):
            if not is_merlon:
                return et
            # Compact rhythmic Gondorian rounded-ogival scallop tooth (matching Minas Tirith film battlements!)
            u_c = abs(2.0 * t_u - 1.0)
            arch = math.pow(max(0.0, 1.0 - math.pow(u_c, 1.65)), 0.62)
            e_sh = eb + (et - eb) * 0.20
            e_pk = et + 0.65
            return e_sh + (e_pk - e_sh) * arch

        def arc_pts(r, el, rev=False, curved_top=False):
            rng_i = range(sub_n, -1, -1) if rev else range(sub_n + 1)
            pts = []
            for k in rng_i:
                t_u = k / sub_n
                e_k = merlon_el(t_u) if curved_top else el
                pts.append(pt(r, sa0 + (sa1 - sa0) * t_u, e_k))
            return pts

        # Inner / outer vertical face depending on which side faces the camera!
        if back_side:
            v_face = arc_pts(r_i, et, False, curved_top=is_merlon) + arc_pts(r_i, eb, True, curved_top=False)
            n_v = (-ca, -sa, 0.06)
            u_off = (a_m + math.pi) * r_i * 4.5
        else:
            v_face = arc_pts(r_o, et, False, curved_top=is_merlon) + arc_pts(r_o, eb, True, curved_top=False)
            n_v = (ca, sa, 0.06)
            u_off = (a_m + math.pi) * r_o * 4.5

        # Visible side-jamb reveal inside narrow crenel notches (up to scallop shoulder height)
        if is_merlon:
            e_sh = eb + (et - eb) * 0.20
            p_ti0, p_to0 = pt(r_i, sa0, e_sh), pt(r_o, sa0, e_sh)
            p_bi0, p_bo0 = pt(r_i, sa0, eb), pt(r_o, sa0, eb)
            if -ty > 0.04:
                composite_pbr_poly(
                    arr, [p_ti0, p_to0, p_bo0, p_bi0], mat_wall,
                    N_geom=(-tx, -ty, 0.06), T_u=(ca, sa, 0.0), T_v=(0.0, 0.0, -1.0),
                    uv_fn=lambda xx, yy, u0=u_off: (xx / sc * 4.5 + u0, yy / sc * 5.0),
                    ao_mul=0.88, aa_blur=0.25
                )
            p_ti1, p_to1 = pt(r_i, sa1, e_sh), pt(r_o, sa1, e_sh)
            p_bi1, p_bo1 = pt(r_i, sa1, eb), pt(r_o, sa1, eb)
            if ty > 0.04:
                composite_pbr_poly(
                    arr, [p_ti1, p_to1, p_bo1, p_bi1], mat_wall,
                    N_geom=(tx, ty, 0.06), T_u=(ca, sa, 0.0), T_v=(0.0, 0.0, -1.0),
                    uv_fn=lambda xx, yy, u0=u_off + 90: (xx / sc * 4.5 + u0, yy / sc * 5.0),
                    ao_mul=0.88, aa_blur=0.25
                )

        # Vertical front/inner masonry face of merlon or sill
        y_top_f = min(p[1] for p in v_face)
        composite_pbr_poly(
            arr, v_face, mat_wall,
            N_geom=n_v, T_u=(tx, ty, 0.0), T_v=(0.0, 0.0, -1.0),
            uv_fn=lambda xx, yy, u0=u_off, yt=y_top_f: (xx / sc * 4.5 + u0, (yy - yt) / sc * 5.0 + 40.0),
            shadow_fn=(lambda xx, yy, yt=y_top_f: 1.0 - 0.28 * np.exp(-(((yy - yt) / max(1.0, 3.4 * sc)) ** 2))) if is_merlon else None,
            ao_mul=0.96, aa_blur=0.28
        )

        # Smooth continuous Gondorian parapet frieze (no dark slits breaking the fine scalloped stone teeth)
        # Curved arched stone coping cap wrapping softly over each sculpted merlon scallop!
        ov = 0.65 if is_merlon else 0.35
        if is_merlon:
            # Render the rounded arched coping in smooth curved facets so sunlight rolls over the domed cap!
            for k in range(sub_n):
                t0, t1 = k / sub_n, (k + 1) / sub_n
                tm = 0.5 * (t0 + t1)
                a_k0, a_k1 = sa0 + (sa1 - sa0) * t0, sa0 + (sa1 - sa0) * t1
                e_k0, e_k1 = merlon_el(t0), merlon_el(t1)
                quad = [pt(r_o + ov, a_k0, e_k0), pt(r_o + ov, a_k1, e_k1),
                        pt(r_i - ov, a_k1, e_k1), pt(r_i - ov, a_k0, e_k0)]
                # Curved dome normal tilts gently toward -T on left shoulder and +T on right shoulder
                slope_t = (2.0 * tm - 1.0) * 0.58
                n_cap = (ca * 0.14 + tx * slope_t, sa * 0.14 + ty * slope_t, max(0.55, math.sqrt(max(0.1, 1.0 - slope_t * slope_t))))
                composite_pbr_poly(
                    arr, quad, mat_cap,
                    N_geom=n_cap, T_u=(tx, ty, 0.0), T_v=(ca, sa, 0.0),
                    uv_fn=lambda xx, yy, u0=u_off: (xx / sc * 3.8 + u0, yy / sc * 3.8),
                    ao_mul=1.06 if not is_black else 1.12, aa_blur=0.22
                )
        else:
            top_poly = arc_pts(r_o + ov, et, False, curved_top=False) + arc_pts(r_i - ov, et, True, curved_top=False)
            composite_pbr_poly(
                arr, top_poly, mat_cap,
                N_geom=(ca * 0.14, sa * 0.14, 0.99), T_u=(tx, ty, 0.0), T_v=(ca, sa, 0.0),
                uv_fn=lambda xx, yy, u0=u_off: (xx / sc * 3.8 + u0, yy / sc * 3.8),
                ao_mul=1.06 if not is_black else 1.12, aa_blur=0.22
            )

        # Crisp sunlit bevel highlight rolling along the smooth curved coping ridge!
        im_h = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
        dr_h = ImageDraw.Draw(im_h)
        ridge = arc_pts(r_o + ov * 0.55, et, False, curved_top=is_merlon)
        hi_col = (250, 244, 232, 185) if not is_black else (172, 182, 196, 175)
        dr_h.line(ridge, fill=hi_col, width=max(1, int(round(1.1 * sc))))
        arr[:, :, :] = np.asarray(im_h, dtype=np.float32)

    # Sort bays back-to-front in screen Y so closer merlons always cleanly overlap behind merlons!
    bays = []
    for i in range(n_bays):
        ba0 = a0 + i * da_bay
        ba1 = ba0 + da_bay
        b_mid = (ba0 + ba1) * 0.5
        if should_skip(b_mid):
            continue
        bays.append((math.sin(b_mid), ba0, ba1))
    bays.sort(key=lambda t: t[0])

    # Draw continuous sill segments first (back to front)
    for _, ba0, ba1 in bays:
        draw_arc_segment_3d(ba0, ba1, e_deck, e_sill, r_outer, r_in_par, is_merlon=False)

    # Draw raised 3D merlon piers second (back to front)
    for _, ba0, ba1 in bays:
        ma0 = ba0 + da_bay * (1.0 - mer_frac) * 0.5
        ma1 = ba1 - da_bay * (1.0 - mer_frac) * 0.5
        draw_arc_segment_3d(ma0, ma1, e_sill - 0.5, e_top, r_outer, r_in_par, is_merlon=True)


def draw_gondor_banner(arr, bx, by, bw, bh, sc_factor):
    """Paint a rich, draped Royal Gondor blue-and-silver heraldic pennant with White Tree & Seven Stars."""
    im = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    dr = ImageDraw.Draw(im)
    s = sc_factor

    # Soft cast shadow onto wall behind banner (shifted left/down-left)
    sh_ox, sh_oy = -2.4 * s, 2.2 * s
    dr.polygon([
        (bx - bw * 0.5 + sh_ox, by + sh_oy),
        (bx + bw * 0.5 + sh_ox, by + sh_oy),
        (bx + bw * 0.5 + sh_ox, by + bh - 5.5 * s + sh_oy),
        (bx + sh_ox, by + bh + 1.0 * s + sh_oy),
        (bx - bw * 0.5 + sh_ox, by + bh - 5.5 * s + sh_oy),
    ], fill=(14, 18, 24, 118))

    # Wrought-iron hanging crossbar & finials
    dr.line([(bx - bw * 0.62, by), (bx + bw * 0.62, by)], fill=(38, 36, 34, 255), width=max(2, int(2.2 * s)))
    for ex in (bx - bw * 0.64, bx + bw * 0.64):
        dr.ellipse((ex - 1.8 * s, by - 1.8 * s, ex + 1.8 * s, by + 1.8 * s), fill=(178, 162, 114, 255))

    # Split Gondor royal navy-blue (left) & weathered silver-white (right) cloth pennant
    dr.polygon([
        (bx - bw * 0.5, by + 1 * s),
        (bx + bw * 0.5, by + 1 * s),
        (bx + bw * 0.5, by + bh - 5.5 * s),
        (bx, by + bh),
        (bx - bw * 0.5, by + bh - 5.5 * s),
    ], fill=(32, 62, 116, 252))
    dr.polygon([
        (bx, by + 1.4 * s),
        (bx + bw * 0.5 - 0.8 * s, by + 1.4 * s),
        (bx + bw * 0.5 - 0.8 * s, by + bh - 5.8 * s),
        (bx, by + bh - 1.0 * s),
    ], fill=(224, 226, 228, 250))

    # Subtle vertical cloth fold shading (darker left fold, sunlit right highlight!)
    dr.rectangle((bx - bw * 0.28, by + 1.5 * s, bx - bw * 0.14, by + bh - 6.5 * s), fill=(20, 40, 82, 85))
    dr.rectangle((bx + bw * 0.14, by + 1.5 * s, bx + bw * 0.30, by + bh - 6.5 * s), fill=(252, 248, 238, 70))

    # Silver-gold border trim
    dr.line([
        (bx - bw * 0.5, by + 1 * s),
        (bx - bw * 0.5, by + bh - 5.5 * s),
        (bx, by + bh),
        (bx + bw * 0.5, by + bh - 5.5 * s),
        (bx + bw * 0.5, by + 1 * s),
    ], fill=(198, 204, 212, 230), width=max(1, int(1.0 * s)))

    # Delicate stylized White Tree & Stars motif across center
    ty0 = by + bh * 0.26
    ty1 = by + bh * 0.66
    w_t = max(1, int(round(1.1 * s)))
    dr.line([(bx, ty0 + 2 * s), (bx, ty1)], fill=(238, 242, 248, 230), width=w_t)
    for dy_b, dx_b in [(0.14, 0.24), (0.28, 0.30), (0.42, 0.22)]:
        yb = ty0 + (ty1 - ty0) * dy_b
        dr.line([(bx, yb + 2 * s), (bx - bw * dx_b, yb - 1.2 * s)], fill=(238, 242, 248, 215), width=max(1, int(0.9 * s)))
        dr.line([(bx, yb + 2 * s), (bx + bw * dx_b, yb - 1.2 * s)], fill=(68, 96, 148, 200), width=max(1, int(0.9 * s)))
    # Tiny arc of stars above tree crown
    for k in range(-2, 3):
        sx_p = bx + k * bw * 0.12
        sy_p = ty0 - 2.2 * s + abs(k) * 0.8 * s
        dr.ellipse((sx_p - 0.8 * s, sy_p - 0.8 * s, sx_p + 0.8 * s, sy_p + 0.8 * s), fill=(246, 244, 230, 235))

    arr[:, :, :] = np.asarray(im, dtype=np.float32)


# ==============================================================================
# 3. MONUMENTAL 2X-SUPERSAMPLED 3D GONDORIAN GRAND STAIRWAYS
# ==============================================================================

def render_grand_stairway_2x(base_arr, st, mat_white, mat_pave, mat_marble, mat_black, macro_noise):
    """Render ONE monumental 3D Gondorian multi-level grand stairway at 2x SUPERSAMPLING onto base_arr:
    - Solid battered ashlar stone carriage substructure with recessed blind Gothic relieving arches
    - 20 crisp individually beveled overhanging bullnose steps split by a wide mid-flight resting landing
    - Inlaid dark-slate decorative step margins, warm worn sunlit marble treads & balustrade tread shadows
    - Thick stepped stone balustrade cheek parapet walls with beveled coping & upper-tier wing-wall locks
    - 6 carved Gothic newel piers (bottom, mid, top pairs) topped with stone finials & warm glowing fire braziers!"""
    r0, r1 = float(st['rStart']), float(st['rEnd'])
    e0, e1 = float(st['fromElev']), float(st['toElev'])
    aC = float(st['aCenter'])
    hs_full = float(st['halfSpan'])
    hs_tread = hs_full * 0.69  # generous wide steps leaving room for thick sculpted balustrades inside halfSpan!
    bal_w = min(0.036, hs_full * 0.24)  # angular width of monumental balustrade wall!
    r_mid = (r0 + r1) * 0.5
    e_mid = (e0 + e1) * 0.5

    # Compute tight world bounding box for 2x supersampled sub-canvas
    sample_pts = []
    for rr in (r0 + 36, r1 - 22):
        for da in (-hs_full * 1.45, hs_full * 1.45):
            for ee in (e0 - 10, e1 + 52):
                sample_pts.append((math.cos(aC + da) * rr, math.sin(aC + da) * rr * RY - ee))
    wx_min = math.floor(min(p[0] for p in sample_pts)) - 28
    wy_min = math.floor(min(p[1] for p in sample_pts)) - 28
    wx_max = math.ceil(max(p[0] for p in sample_pts)) + 28
    wy_max = math.ceil(max(p[1] for p in sample_pts)) + 28

    x0_lo = max(0, int(math.floor(OX + wx_min * SC)))
    y0_lo = max(0, int(math.floor(OY + wy_min * SC)))
    x1_lo = min(BW, int(math.ceil(OX + wx_max * SC)))
    y1_lo = min(BH, int(math.ceil(OY + wy_max * SC)))
    cw_lo, ch_lo = x1_lo - x0_lo, y1_lo - y0_lo
    if cw_lo <= 8 or ch_lo <= 8:
        return

    SS = 2
    sc_hi = SC * SS
    cw_hi, ch_hi = cw_lo * SS, ch_lo * SS
    ox_hi = (OX - x0_lo) * SS
    oy_hi = (OY - y0_lo) * SS
    sub = np.zeros((ch_hi, cw_hi, 4), dtype=np.float32)

    def slp(r, a, el):
        return lp(r, a, el, ox_hi, oy_hi, sc_hi)

    # Basis vectors along stair:
    # Outward radial (down the stairs): ur = (cos aC, sin aC)
    # Ascent direction (up the stairs): u_up = (-cos aC, -sin aC)
    # Tangent (+a direction): ut = (-sin aC, cos aC)
    ca, sa = math.cos(aC), math.sin(aC)
    tx, ty = -sa, ca

    # Exact camera depth ordering of the two flanks (-1 vs +1)
    y_neg = math.sin(aC - hs_tread) * r_mid
    y_pos = math.sin(aC + hs_tread) * r_mid
    back_side = -1 if y_neg < y_pos else 1
    front_side = -back_side

    # Tier outer rim radius for this stair's upper level (s12_*: 562, s23_*: 376, s34_*: 204).
    # On north/east-facing stairs (sa < 0.25: s12_e on L2, s23_ne on L3), the upper terrace slab (r <= r_tier_outer,
    # z = e1) sits IN FRONT OF the descending lower stairwell & substructure! Render them as true 3D recessed
    # cut-in stone stairwells with exact upper-terrace 3D occlusion and grounded waist-high parapets on z = e1
    # so ZERO underground carriage walls or arches ever show through the Level 2/3 pavement!
    tier_r_outer_map = {1: 562.0, 2: 376.0, 3: 204.0}
    r_tier_outer = tier_r_outer_map.get(int(st.get('wallIdx', 1)), r0 - 14.0)
    is_north_recessed = (sa < 0.25)

    # 1. DIRECTIONAL CAST SHADOW OF ENTIRE ELEVATED STAIR STRUCTURE ONTO TERRACE!
    sh_im = Image.new('L', (cw_hi, ch_hi), 0)
    sh_dr = ImageDraw.Draw(sh_im)
    bal_h = 20.5
    if is_north_recessed:
        # Grounded shadow cast by the upper-terrace waist-high parapets & newel piers onto the upper terrace (e1)!
        r_par_out = min(r0, r_tier_outer + 2.0)
        for side_s in (-1, 1):
            a_i = aC + side_s * (hs_tread + 0.004)
            a_o = aC + side_s * (hs_tread + bal_w)
            dz = bal_h
            sh_dx = SH_DX_PER_Z * dz * sc_hi
            sh_dy = SH_DY_PER_Z * dz * RY * sc_hi
            p0 = slp(r1 - 4, a_i, e1)
            p1 = slp(r_par_out, a_i, e1)
            p2 = slp(r_par_out, a_o, e1)
            p3 = slp(r1 - 4, a_o, e1)
            sh_dr.polygon([
                (p0[0] + sh_dx, p0[1] + sh_dy),
                (p1[0] + sh_dx, p1[1] + sh_dy),
                (p2[0] + sh_dx, p2[1] + sh_dy),
                (p3[0] + sh_dx, p3[1] + sh_dy),
            ], fill=120)
            sh_dr.polygon([p0, p1, p2, p3], fill=95)
        sh_im = sh_im.filter(ImageFilter.GaussianBlur(radius=6.0 * SS))
        sh_m = np.asarray(sh_im, dtype=np.float32) / 255.0
        # Keep shadow strictly on the solid upper terrace (outside the sunken stairwell opening & inside r_tier_outer)
        yy_g, xx_g = np.mgrid[:ch_hi, :cw_hi].astype(np.float32)
        wx_g = (xx_g - ox_hi) / sc_hi
        wy_g = (yy_g + e1 * sc_hi - oy_hi) / (RY * sc_hi)
        r_g = np.hypot(wx_g, wy_g)
        a_g = np.arctan2(wy_g, wx_g)
        in_slot_g = (r_g >= r1 - 2.0) & (np.abs(ang_diff(a_g, aC)) <= hs_tread)
        on_upper_g = (r_g <= r_tier_outer - 1.0) & (a_g >= CITY_A0) & (a_g <= CITY_A1) & (~in_slot_g)
        sh_m *= on_upper_g.astype(np.float32)
        sub = alpha_over_arr(sub, np.full((ch_hi, cw_hi, 3), [26.0, 30.0, 38.0], dtype=np.float32), sh_m[:, :, None] * 0.56)
    else:
        sh_poly = []
        for f_s in (0.0, 0.5, 1.0):
            rr = r0 + (r1 - r0) * f_s
            ee = e0 + (e1 - e0) * f_s + bal_h
            dz = ee - e0
            px, py = slp(rr, aC - (hs_tread + bal_w), e0)
            sh_poly.append((px + SH_DX_PER_Z * dz * sc_hi, py + SH_DY_PER_Z * dz * RY * sc_hi))
        for f_s in (1.0, 0.5, 0.0):
            rr = r0 + (r1 - r0) * f_s
            ee = e0 + (e1 - e0) * f_s + bal_h
            dz = ee - e0
            px, py = slp(rr, aC + (hs_tread + bal_w), e0)
            sh_poly.append((px + SH_DX_PER_Z * dz * sc_hi, py + SH_DY_PER_Z * dz * RY * sc_hi))
        sh_dr.polygon(sh_poly, fill=135)
        # Soft contact shadow beneath stair base & flared entry apron
        sh_dr.polygon([
            slp(r0 + 14, aC - (hs_tread + bal_w * 1.25), e0),
            slp(r0 + 14, aC + (hs_tread + bal_w * 1.25), e0),
            slp(r1 - 6,  aC + (hs_tread + bal_w * 1.25), e0),
            slp(r1 - 6,  aC - (hs_tread + bal_w * 1.25), e0),
        ], fill=110)
        sh_im = sh_im.filter(ImageFilter.GaussianBlur(radius=9.0 * SS))
        sh_m = np.asarray(sh_im, dtype=np.float32) / 255.0
        sub = alpha_over_arr(sub, np.full((ch_hi, cw_hi, 3), [26.0, 30.0, 38.0], dtype=np.float32), sh_m[:, :, None] * 0.68)

    # Helper to draw a sculpted 3D Gothic Newel Pier + Finial or Glowing Gondorian Fire Brazier!
    def draw_newel_pier(r_p, a_p, e_base, pier_h=27.0, half_r=7.0, half_a_rad=None, has_brazier=True):
        if half_a_rad is None:
            half_a_rad = bal_w * 0.62
        e_top = e_base + pier_h
        e_plinth = e_base + 5.0
        # 4 base & top corners (r-hr .. r+hr, a-ha .. a+ha)
        c_pts_b = [
            slp(r_p + half_r, a_p - half_a_rad, e_base),
            slp(r_p + half_r, a_p + half_a_rad, e_base),
            slp(r_p - half_r, a_p + half_a_rad, e_base),
            slp(r_p - half_r, a_p - half_a_rad, e_base),
        ]
        c_pts_t = [
            slp(r_p + half_r, a_p - half_a_rad, e_top),
            slp(r_p + half_r, a_p + half_a_rad, e_top),
            slp(r_p - half_r, a_p + half_a_rad, e_top),
            slp(r_p - half_r, a_p - half_a_rad, e_top),
        ]
        # 4 vertical faces: outward (+r), +a flank, inward (-r), -a flank
        faces = [
            (0, 1, (ca, sa, 0.04), (tx, ty, 0.0)),
            (1, 2, (tx, ty, 0.04), (-ca, -sa, 0.0)),
            (2, 3, (-ca, -sa, 0.04), (-tx, -ty, 0.0)),
            (3, 0, (-tx, -ty, 0.04), (ca, sa, 0.0)),
        ]
        # Draw ONLY camera-facing vertical faces (normal.y > 0), sorted back-to-front!
        for i0, i1, n_f, tu_f in faces:
            if n_f[1] <= 0.02:
                continue
            poly = [c_pts_t[i0], c_pts_t[i1], c_pts_b[i1], c_pts_b[i0]]
            yt = min(p[1] for p in poly)
            yb = max(p[1] for p in poly)
            composite_pbr_poly(
                sub, poly, mat_white,
                N_geom=n_f, T_u=tu_f, T_v=(0.0, 0.0, -1.0),
                uv_fn=lambda xx, yy, y0=yt: (xx / sc_hi * 4.5, (yy - y0) / sc_hi * 5.0),
                shadow_fn=lambda xx, yy, y0=yt, y1=yb: (
                    (1.0 - 0.36 * np.exp(-(((yy - y0) / max(1.0, (y1 - y0) * 0.14)) ** 2))) *
                    (1.0 - 0.25 * smoothstep(0.75, 1.0, (yy - y0) / max(1.0, y1 - y0)))
                ),
                ao_mul=0.95, aa_blur=0.25
            )
            # Subtle carved Gothic recessed lancet panel on pier shaft!
            px_m = (c_pts_t[i0][0] + c_pts_t[i1][0]) * 0.5
            py_t = (c_pts_t[i0][1] + c_pts_t[i1][1]) * 0.5 + 5.5 * sc_hi
            py_b = (c_pts_b[i0][1] + c_pts_b[i1][1]) * 0.5 - 4.5 * sc_hi
            w_pan = abs(c_pts_t[i1][0] - c_pts_t[i0][0]) * 0.24
            if w_pan >= 2.2 * SS and py_b > py_t + 3 * SS:
                im_p = Image.fromarray(np.uint8(np.clip(sub, 0, 255)), 'RGBA')
                dr_p = ImageDraw.Draw(im_p)
                dr_p.rectangle((px_m - w_pan, py_t, px_m + w_pan, py_b), fill=(42, 46, 52, 65), outline=(235, 228, 214, 95), width=max(1, SS // 2))
                sub[:, :, :] = np.asarray(im_p, dtype=np.float32)

        # Cantilevered overhanging beveled marble cornice cap on top of pier!
        ov_r, ov_a = half_r + 1.8, half_a_rad * 1.24
        cap_b = [
            slp(r_p + ov_r, a_p - ov_a, e_top - 1.5),
            slp(r_p + ov_r, a_p + ov_a, e_top - 1.5),
            slp(r_p - ov_r, a_p + ov_a, e_top - 1.5),
            slp(r_p - ov_r, a_p - ov_a, e_top - 1.5),
        ]
        cap_t = [
            slp(r_p + ov_r, a_p - ov_a, e_top + 2.4),
            slp(r_p + ov_r, a_p + ov_a, e_top + 2.4),
            slp(r_p - ov_r, a_p + ov_a, e_top + 2.4),
            slp(r_p - ov_r, a_p - ov_a, e_top + 2.4),
        ]
        for i0, i1, n_f, tu_f in faces:
            if n_f[1] <= 0.02:
                continue
            composite_pbr_poly(
                sub, [cap_t[i0], cap_t[i1], cap_b[i1], cap_b[i0]], mat_marble,
                N_geom=n_f, T_u=tu_f, T_v=(0.0, 0.0, -1.0),
                uv_fn=lambda xx, yy: (xx / sc_hi * 4.0, yy / sc_hi * 4.0),
                ao_mul=1.02, aa_blur=0.22
            )
        composite_pbr_poly(
            sub, cap_t, mat_marble,
            N_geom=(0.10, 0.04, 0.99), T_u=(1.0, 0.0, 0.0), T_v=(0.0, 1.0, 0.0),
            uv_fn=lambda xx, yy: (xx / sc_hi * 4.0, yy / sc_hi * 4.0),
            ao_mul=1.08, aa_blur=0.22
        )

        # Crown ornament: Sculpted Wrought-Iron Gondorian Fire Brazier OR Carved Stone Pyramid Finial!
        cx_p, cy_p = slp(r_p, a_p, e_top + 2.6)
        im_o = Image.fromarray(np.uint8(np.clip(sub, 0, 255)), 'RGBA')
        dr_o = ImageDraw.Draw(im_o)
        if has_brazier:
            # Subtle warm amber-gold torchlight glow aura on top of pier!
            glow_im = Image.new('RGBA', (cw_hi, ch_hi), (0, 0, 0, 0))
            g_dr = ImageDraw.Draw(glow_im)
            gr = 14.0 * sc_hi
            g_dr.ellipse((cx_p - gr, cy_p - 6 * sc_hi - gr * 0.85, cx_p + gr, cy_p - 6 * sc_hi + gr * 0.85), fill=(255, 174, 62, 62))
            glow_a = np.asarray(glow_im.filter(ImageFilter.GaussianBlur(radius=6.0 * sc_hi)), dtype=np.float32)
            # Dark wrought-iron tripod & bowl
            bw_b = 5.2 * sc_hi
            dr_o.polygon([
                (cx_p - bw_b * 0.6, cy_p), (cx_p + bw_b * 0.6, cy_p),
                (cx_p + bw_b, cy_p - 4.8 * sc_hi), (cx_p - bw_b, cy_p - 4.8 * sc_hi)
            ], fill=(38, 40, 44, 255), outline=(88, 92, 98, 220))
            # Glowing embers & crisp flame tongue
            dr_o.ellipse((cx_p - bw_b * 0.82, cy_p - 6.8 * sc_hi, cx_p + bw_b * 0.82, cy_p - 3.2 * sc_hi), fill=(236, 118, 28, 250))
            dr_o.polygon([
                (cx_p - 3.0 * sc_hi, cy_p - 5.2 * sc_hi),
                (cx_p, cy_p - 12.2 * sc_hi),
                (cx_p + 3.0 * sc_hi, cy_p - 5.2 * sc_hi),
            ], fill=(255, 198, 72, 245))
            dr_o.polygon([
                (cx_p - 1.5 * sc_hi, cy_p - 5.2 * sc_hi),
                (cx_p, cy_p - 9.6 * sc_hi),
                (cx_p + 1.5 * sc_hi, cy_p - 5.2 * sc_hi),
            ], fill=(255, 244, 196, 250))
            sub[:, :, :] = np.asarray(im_o, dtype=np.float32)
            # Additive warm glow blend
            sub[:, :, :3] = np.clip(sub[:, :, :3] + glow_a[:, :, :3] * (glow_a[:, :, 3:4] / 255.0) * 0.55, 0, 255)
        else:
            # Carved Gondorian stone stepped obelisk/pyramid finial
            fw = 4.6 * sc_hi
            fh = 8.5 * sc_hi
            dr_o.polygon([(cx_p - fw, cy_p), (cx_p, cy_p - fh), (cx_p, cy_p + 1.5 * sc_hi)], fill=(124, 128, 132, 255))
            dr_o.polygon([(cx_p, cy_p - fh), (cx_p + fw, cy_p), (cx_p, cy_p + 1.5 * sc_hi)], fill=(238, 230, 214, 255))
            dr_o.ellipse((cx_p - 1.6 * sc_hi, cy_p - fh - 1.6 * sc_hi, cx_p + 1.6 * sc_hi, cy_p - fh + 1.6 * sc_hi), fill=(246, 238, 220, 255))
            sub[:, :, :] = np.asarray(im_o, dtype=np.float32)

    # Helper to draw a monumental balustrade cheek wall + solid arched masonry carriage substructure!
    def draw_balustrade(side_s, is_front_flank):
        a_in = aC + side_s * (hs_tread + 0.004)
        a_out = aC + side_s * (hs_tread + bal_w)
        # Outward side normal (+side_s * tangent) and inward cheek normal (-side_s * tangent)
        n_out = (side_s * tx, side_s * ty, 0.04)
        n_in = (-side_s * tx, -side_s * ty, 0.04)

        # Stepped profile matching lower flight -> mid-landing -> upper flight -> top wing lock!
        r_m0 = r0 + (r1 - r0) * 0.44
        r_m1 = r0 + (r1 - r0) * 0.56
        e_mid_l = e0 + (e1 - e0) * 0.50

        # A) SOLID BATTERED MASONRY CARRIAGE WALL WITH RECESSED BLIND GOTHIC RELIEVING ARCHES (on camera-facing outer flank!)
        if is_front_flank and n_out[1] > 0.02:
            # Full triangular/trapezoidal solid stone rampart descending flush to lower terrace e0!
            car_poly = [
                slp(r0 + 8, a_out, e0),
                slp(r1 - 4, a_out, e0),
                slp(r1 - 4, a_out, e1 + bal_h),
                slp(r_m1,   a_out, e_mid_l + bal_h),
                slp(r_m0,   a_out, e_mid_l + bal_h),
                slp(r0 + 8, a_out, e0 + bal_h),
            ]
            # Render solid carriage with normal-mapped ashlar + recessed Gothic relieving arches!
            xs_c = [p[0] for p in car_poly]
            ys_c = [p[1] for p in car_poly]
            cx0, cy0 = max(0, int(min(xs_c)) - 2), max(0, int(min(ys_c)) - 2)
            cx1, cy1 = min(cw_hi, int(max(xs_c)) + 3), min(ch_hi, int(max(ys_c)) + 3)
            if cx1 > cx0 and cy1 > cy0:
                cm_im = Image.new('L', (cx1 - cx0, cy1 - cy0), 0)
                ImageDraw.Draw(cm_im).polygon([(p[0] - cx0, p[1] - cy0) for p in car_poly], fill=255)
                cm_im = cm_im.filter(ImageFilter.GaussianBlur(radius=0.4))
                cm = np.asarray(cm_im, dtype=np.float32) / 255.0
                ys_p, xs_p = np.where(cm > 0.01)
                if len(ys_p):
                    yy_p = ys_p + cy0
                    xx_p = xs_p + cx0
                    # Project screen pixel back to stair progress f in [0..1] along outer cheek line!
                    p_start = slp(r0 + 8, a_out, e0)
                    p_end = slp(r1 - 4, a_out, e0)
                    dx_l = p_end[0] - p_start[0]
                    dy_l = p_end[1] - p_start[1]
                    len2 = max(1.0, dx_l * dx_l + dy_l * dy_l)
                    # Solve horizontal world position along the cheek wall using x (or projected t)
                    if abs(dx_l) > 8.0:
                        f_along = np.clip((xx_p - p_start[0]) / dx_l, 0.0, 1.0)
                    else:
                        f_along = np.clip(((xx_p - p_start[0]) * dx_l + (yy_p - p_start[1]) * dy_l) / len2, 0.0, 1.0)
                    y_bot_c = p_start[1] + dy_l * f_along
                    e_top_c = e0 + (e1 - e0) * f_along + bal_h
                    y_top_c = y_bot_c - (e_top_c - e0) * sc_hi
                    h_col = np.maximum(1.0, y_bot_c - y_top_c)
                    vf = np.clip((yy_p - y_top_c) / h_col, 0.0, 1.0)
                    z_above_gnd = np.maximum(0.0, (y_bot_c - yy_p) / sc_hi)
                    z_below_top = np.maximum(0.0, (yy_p - y_top_c) / sc_hi)

                    # Bilinear photographic white ashlar masonry
                    u_c = f_along * (r0 - r1 + 12.0) * 4.6
                    v_c = (e1 + bal_h - (e0 + z_above_gnd)) * 5.1
                    alb, tnx, tny, tao = mat_white.sample(u_c, v_c)

                    nx_w = n_out[0] - tnx * ca
                    ny_w = n_out[1] - tnx * sa
                    nz_w = n_out[2] - tny
                    ao = tao.copy()
                    sh = np.ones_like(vf)

                    # Crisp overhanging shadow right below beveled coping cap & raked string-course molding!
                    sh *= 1.0 - 0.48 * np.exp(-((z_below_top - 3.0) / 2.2) ** 2)
                    # Raked horizontal string-course following exact stair tread slope (bal_h below top)!
                    d_str = z_below_top - bal_h
                    nz_w += np.exp(-((d_str + 0.8) / 1.4) ** 2) * 0.65
                    sh *= 1.0 - 0.50 * np.exp(-((d_str - 2.0) / 2.0) ** 2)

                    # 3 RECESSED BLIND GOTHIC RELIEVING ARCHES supporting the rising stone ramp!
                    for a_f0, a_f1 in [(0.18, 0.40), (0.46, 0.69), (0.74, 0.94)]:
                        a_mid_f = (a_f0 + a_f1) * 0.5
                        a_hw_f = (a_f1 - a_f0) * 0.46
                        z_crown = (e1 - e0) * a_mid_f - 3.0
                        if z_crown < 12.0:
                            continue
                        z_spring = z_crown * 0.58
                        du_a = (f_along - a_mid_f) / max(0.01, a_hw_f)
                        dv_a = np.maximum(0.0, (z_above_gnd - z_spring) / max(4.0, z_crown - z_spring))
                        r_arch = np.hypot(du_a, dv_a)
                        in_a = (r_arch < 0.94) & (z_above_gnd > 3.0) & (z_above_gnd < z_crown)
                        on_vous = (r_arch >= 0.94) & (r_arch <= 1.20) & (z_above_gnd >= z_spring)
                        # Deep shadowed Gothic arch recess + carved stone voussoir rim!
                        sh = np.where(in_a, sh * 0.16, sh)
                        ao = np.where(in_a, ao * 0.42, ao)
                        nz_w = np.where(on_vous, nz_w + 0.48, nz_w)

                    col = shade_pbr(alb, nx_w, ny_w, nz_w, ao=ao, shadow=sh,
                                    spec_str=mat_white.spec, shininess=mat_white.shininess, is_dark=False)
                    # Mossy damp basal contact patina at lower terrace foot!
                    grime = smoothstep(0.74, 1.0, vf) * 0.44
                    col = col * (1.0 - grime[:, None]) + np.array([56.0, 60.0, 46.0], dtype=np.float32)[None, :] * grime[:, None]

                    m_v = cm[ys_p, xs_p, None]
                    dst_p = sub[yy_p, xx_p]
                    ad = dst_p[:, 3:4] / 255.0
                    oa = m_v + ad * (1.0 - m_v)
                    sub[yy_p, xx_p, :3] = (np.clip(col, 0, 255) * m_v + dst_p[:, :3] * ad * (1.0 - m_v)) / np.maximum(oa, 1e-5)
                    sub[yy_p, xx_p, 3:4] = oa * 255.0

        # B) INNER BALUSTRADE CHEEK FACE (visible on the back flank facing across the steps!)
        if not is_front_flank and n_in[1] > -0.15:
            cheek_poly = [
                slp(r0 + 8, a_in, e0),
                slp(r_m0,   a_in, e_mid_l),
                slp(r_m1,   a_in, e_mid_l),
                slp(r1 - 4, a_in, e1),
                slp(r1 - 4, a_in, e1 + bal_h),
                slp(r_m1,   a_in, e_mid_l + bal_h),
                slp(r_m0,   a_in, e_mid_l + bal_h),
                slp(r0 + 8, a_in, e0 + bal_h),
            ]
            composite_pbr_poly(
                sub, cheek_poly, mat_white,
                N_geom=n_in, T_u=(-ca, -sa, 0.0), T_v=(0.0, 0.0, -1.0),
                uv_fn=lambda xx, yy: (xx / sc_hi * 4.5, yy / sc_hi * 5.0),
                ao_mul=0.88, aa_blur=0.30
            )

        # C) THICK OVERHANGING BEVELED CARVED-MARBLE BALUSTRADE COPING CAP (3 crisp architectural segments!)
        slope_angle = math.atan2(e1 - e0, r0 - r1)
        nz_slope = math.cos(slope_angle * 0.55)
        nr_slope = math.sin(slope_angle * 0.55)
        cop_segs = [
            (r0 + 8, e0 + bal_h, r_m0, e_mid_l + bal_h, (ca * nr_slope, sa * nr_slope, nz_slope)),
            (r_m0, e_mid_l + bal_h, r_m1, e_mid_l + bal_h, (0.08, 0.04, 0.99)),
            (r_m1, e_mid_l + bal_h, r1 - 4, e1 + bal_h, (ca * nr_slope, sa * nr_slope, nz_slope)),
        ]
        ov_a = 0.004
        a_ci = a_in - side_s * ov_a
        a_co = a_out + side_s * ov_a
        for ra_s, ea_s, rb_s, eb_s, n_top in cop_segs:
            # Coping side fascia lip (2.6 world units thick)
            if is_front_flank and n_out[1] > 0.02:
                lip = [slp(ra_s, a_co, ea_s + 2.2), slp(rb_s, a_co, eb_s + 2.2), slp(rb_s, a_co, eb_s - 0.6), slp(ra_s, a_co, ea_s - 0.6)]
                composite_pbr_poly(
                    sub, lip, mat_marble, N_geom=n_out, T_u=(-ca, -sa, 0.0), T_v=(0.0, 0.0, -1.0),
                    uv_fn=lambda xx, yy: (xx / sc_hi * 4.0, yy / sc_hi * 4.0), ao_mul=1.02, aa_blur=0.22
                )
            top_p = [slp(ra_s, a_ci, ea_s + 2.2), slp(rb_s, a_ci, eb_s + 2.2), slp(rb_s, a_co, eb_s + 2.2), slp(ra_s, a_co, ea_s + 2.2)]
            composite_pbr_poly(
                sub, top_p, mat_marble, N_geom=n_top, T_u=(-ca, -sa, 0.0), T_v=(tx, ty, 0.0),
                uv_fn=lambda xx, yy: (xx / sc_hi * 3.8, yy / sc_hi * 3.8), ao_mul=1.06, aa_blur=0.22
            )
            # Crisp sunlit highlight ridge on coping
            im_c = Image.fromarray(np.uint8(np.clip(sub, 0, 255)), 'RGBA')
            ImageDraw.Draw(im_c).line([slp(ra_s, a_ci, ea_s + 2.2), slp(rb_s, a_ci, eb_s + 2.2)],
                                      fill=(252, 246, 234, 195), width=max(1, int(round(1.1 * sc_hi))))
            sub[:, :, :] = np.asarray(im_c, dtype=np.float32)

        # D) 3 SCULPTED GOTHIC NEWEL PIERS ON THIS FLANK (Bottom brazier, Mid finial, Top brazier!)
        a_pier = (a_in + a_out) * 0.5
        pier_specs = [
            (r1 - 4,  e1,      26.0, True),   # Top landing pier + glowing brazier
            ((r_m0 + r_m1) * 0.5, e_mid_l, 24.5, False),  # Mid-landing pier + carved stone finial
            (r0 + 8,  e0,      26.5, True),   # Bottom landing pier + glowing brazier
        ]
        # Sort piers back-to-front by screen ground Y!
        pier_specs.sort(key=lambda sp: math.sin(a_pier) * sp[0])
        for rp, ep, ph, has_br in pier_specs:
            draw_newel_pier(rp, a_pier, ep, pier_h=ph, has_brazier=has_br)

    # Helper to draw a grounded waist-high Gondorian parapet guarding a recessed north-east stairwell cut into the upper terrace!
    def draw_recessed_parapet(side_s, is_front_flank):
        a_in = aC + side_s * (hs_tread + 0.004)
        a_out = aC + side_s * (hs_tread + bal_w)
        n_out = (side_s * tx, side_s * ty, 0.04)
        n_in = (-side_s * tx, -side_s * ty, 0.04)
        r_in_p = r1 - 4.0
        r_out_p = min(r0, r_tier_outer - 2.0)
        e_par_top = e1 + bal_h * 0.64

        # 1) Recessed inner sunken stairwell retaining wall (on back flank ONLY: shaded deeper as steps descend!)
        if not is_front_flank and n_in[1] > -0.15:
            e_mid_l = e0 + (e1 - e0) * 0.50
            r_m0 = r0 + (r1 - r0) * 0.44
            r_m1 = r0 + (r1 - r0) * 0.56
            cheek_poly = [
                slp(r_out_p, a_in, e0),
                slp(r_m0,    a_in, e_mid_l),
                slp(r_m1,    a_in, e_mid_l),
                slp(r_in_p,  a_in, e1),
                slp(r_in_p,  a_in, e_par_top),
                slp(r_out_p, a_in, e_par_top),
            ]
            yt_ch = min(p[1] for p in cheek_poly)
            yb_ch = max(p[1] for p in cheek_poly)
            composite_pbr_poly(
                sub, cheek_poly, mat_white,
                N_geom=n_in, T_u=(-ca, -sa, 0.0), T_v=(0.0, 0.0, -1.0),
                uv_fn=lambda xx, yy: (xx / sc_hi * 4.5, yy / sc_hi * 5.0),
                # Deep stairwell shadow gradient: sunlit near upper parapet rim, cool recessed shade down inside the shaft!
                shadow_fn=lambda xx, yy, yt=yt_ch, yb=yb_ch: 0.92 - 0.56 * smoothstep(0.18, 0.88, (yy - yt) / max(1.0, yb - yt)),
                ao_mul=0.82, aa_blur=0.30
            )

        # 2) Outer waist-high white ashlar parapet face standing FLUSH on the upper terrace pavement at z = e1!
        #    (ZERO underground carriage wall or black arches poking below z = e1!)
        if is_front_flank and n_out[1] > 0.02:
            par_poly = [
                slp(r_out_p, a_out, e1),
                slp(r_in_p,  a_out, e1),
                slp(r_in_p,  a_out, e_par_top),
                slp(r_out_p, a_out, e_par_top),
            ]
            composite_pbr_poly(
                sub, par_poly, mat_white,
                N_geom=n_out, T_u=(-ca, -sa, 0.0), T_v=(0.0, 0.0, -1.0),
                uv_fn=lambda xx, yy: (xx / sc_hi * 4.5, yy / sc_hi * 5.0),
                shadow_fn=lambda xx, yy: np.full_like(xx, 0.90),
                ao_mul=0.94, aa_blur=0.28
            )
            # Crisp dark ground contact shadow hairline along the base where parapet meets upper terrace flagstones!
            im_b = Image.fromarray(np.uint8(np.clip(sub, 0, 255)), 'RGBA')
            ImageDraw.Draw(im_b).line(
                [slp(r_in_p, a_out, e1), slp(r_out_p, a_out, e1)],
                fill=(38, 42, 46, 175), width=max(1, int(round(1.4 * sc_hi)))
            )
            sub[:, :, :] = np.asarray(im_b, dtype=np.float32)

        # 3) Horizontal beveled carved-marble coping cap running cleanly atop the upper terrace parapet!
        ov_a = 0.004
        a_ci = a_in - side_s * ov_a
        a_co = a_out + side_s * ov_a
        if is_front_flank and n_out[1] > 0.02:
            lip = [
                slp(r_out_p, a_co, e_par_top + 2.2),
                slp(r_in_p,  a_co, e_par_top + 2.2),
                slp(r_in_p,  a_co, e_par_top - 0.6),
                slp(r_out_p, a_co, e_par_top - 0.6),
            ]
            composite_pbr_poly(
                sub, lip, mat_marble, N_geom=n_out, T_u=(-ca, -sa, 0.0), T_v=(0.0, 0.0, -1.0),
                uv_fn=lambda xx, yy: (xx / sc_hi * 4.0, yy / sc_hi * 4.0), ao_mul=1.02, aa_blur=0.22
            )
        top_p = [
            slp(r_out_p, a_ci, e_par_top + 2.2),
            slp(r_in_p,  a_ci, e_par_top + 2.2),
            slp(r_in_p,  a_co, e_par_top + 2.2),
            slp(r_out_p, a_co, e_par_top + 2.2),
        ]
        composite_pbr_poly(
            sub, top_p, mat_marble, N_geom=(0.08, 0.04, 0.99), T_u=(-ca, -sa, 0.0), T_v=(tx, ty, 0.0),
            uv_fn=lambda xx, yy: (xx / sc_hi * 3.8, yy / sc_hi * 3.8), ao_mul=1.06, aa_blur=0.22
        )
        im_c = Image.fromarray(np.uint8(np.clip(sub, 0, 255)), 'RGBA')
        ImageDraw.Draw(im_c).line(
            [slp(r_out_p, a_ci, e_par_top + 2.2), slp(r_in_p, a_ci, e_par_top + 2.2)],
            fill=(252, 246, 234, 195), width=max(1, int(round(1.1 * sc_hi)))
        )
        sub[:, :, :] = np.asarray(im_c, dtype=np.float32)

        # 4) Pair of sculpted Gothic newel piers (entrance + rim) standing cleanly ON THE UPPER TERRACE (e1)
        #    leaving an unobstructed view of the descending Gondorian stone steps between the balustrades!
        a_pier = (a_in + a_out) * 0.5
        pier_specs = [
            (r_in_p,  e1, 21.0, True),   # Top entrance pier + glowing brazier
            (r_out_p, e1, 21.0, True),   # Outer cliff-rim pier + glowing brazier
        ]
        pier_specs.sort(key=lambda sp: math.sin(a_pier) * sp[0])
        for rp, ep, ph, has_br in pier_specs:
            draw_newel_pier(rp, a_pier, ep, pier_h=ph, half_r=5.2, has_brazier=has_br)

    # 2. DRAW BACK FLANK BALUSTRADE & NEWEL PIERS FIRST!
    if is_north_recessed:
        draw_recessed_parapet(back_side, is_front_flank=False)
    else:
        draw_balustrade(back_side, is_front_flank=False)

    # 3. DRAW 20 SCULPTED 3D BEVELED STONE STEPS + GRAND MID-FLIGHT RESTING LANDING!
    # Build exact step schedule: 9 lower steps -> wide mid landing (f=0.44..0.56) -> 10 upper steps!
    step_list = []
    # Lower flight (9 steps: f=0.00..0.44, e=e0..e_mid)
    e_mid_l = e0 + (e1 - e0) * 0.50
    for i in range(9):
        fa, fb = 0.44 * (i / 9.0), 0.44 * ((i + 1) / 9.0)
        ea, eb = e0 + (e_mid_l - e0) * (i / 9.0), e0 + (e_mid_l - e0) * ((i + 1) / 9.0)
        flare = 1.0 + max(0.0, (2 - i) / 3.0) * 0.08  # subtle welcoming flare at bottom 2 steps!
        step_list.append((fa, fb, ea, eb, flare, False))
    # Grand mid-flight stone resting landing!
    step_list.append((0.44, 0.56, e_mid_l - 0.5, e_mid_l, 1.0, True))
    # Upper flight (10 steps: f=0.56..1.00, e=e_mid..e1)
    for i in range(10):
        fa, fb = 0.56 + 0.44 * (i / 10.0), 0.56 + 0.44 * ((i + 1) / 10.0)
        ea, eb = e_mid_l + (e1 - e_mid_l) * (i / 10.0), e_mid_l + (e1 - e_mid_l) * ((i + 1) / 10.0)
        step_list.append((fa, fb, ea, eb, 1.0, False))

    # Exact back-to-front ordering of steps!
    ordered_steps = list(reversed(step_list)) if sa >= 0.0 else step_list

    # Which balustrade casts a shadow onto the steps? Check sun dot with tangent!
    sun_on_t = float(SUN_DIR[0] * tx + SUN_DIR[1] * ty)  # >0 means sun comes from +tangent side (+hs wall casts shadow!)
    sh_side_sign = 1.0 if sun_on_t >= 0.0 else -1.0
    bal_sh_depth = min(0.46, abs(sun_on_t) * 0.52)  # fraction of stair width shadowed by sunlit balustrade!

    for idx_s, (fa, fb, ea, eb, flare, is_landing) in enumerate(ordered_steps):
        ra = r0 + (r1 - r0) * fa
        rb = r0 + (r1 - r0) * fb
        hs_s = hs_tread * flare

        p_b0, p_b1 = slp(ra, aC - hs_s, ea), slp(ra, aC + hs_s, ea)
        p_t0, p_t1 = slp(ra, aC - hs_s, eb), slp(ra, aC + hs_s, eb)
        # Subtle 0.7 world-unit overhanging bullnose tread lip
        p_n0, p_n1 = slp(ra + 0.7, aC - hs_s, eb), slp(ra + 0.7, aC + hs_s, eb)
        p_u0, p_u1 = slp(rb, aC - hs_s, eb), slp(rb, aC + hs_s, eb)

        # A) Sculpted stone riser (visible whenever eb > ea + 0.6 and camera sees riser)
        if not is_landing:
            riser_poly = [p_b0, p_b1, p_t1, p_t0]
            yt_r = min(p[1] for p in riser_poly)
            yb_r = max(p[1] for p in riser_poly)
            composite_pbr_poly(
                sub, riser_poly, mat_white,
                N_geom=(ca, sa, -0.08), T_u=(tx, ty, 0.0), T_v=(0.0, 0.0, -1.0),
                uv_fn=lambda xx, yy, i_s=idx_s: (xx / sc_hi * 4.4 + i_s * 137.0, yy / sc_hi * 5.0 + i_s * 53.0),
                # Deep crisp under-nosing shadow directly beneath the overhanging tread lip!
                shadow_fn=lambda xx, yy, yt=yt_r, yb=yb_r: 0.34 + 0.56 * smoothstep(0.0, 0.52, (yy - yt) / max(1.0, yb - yt)),
                ao_mul=0.72, aa_blur=0.18
            )

        # B) Overhanging beveled honed-marble & limestone tread (with dark-slate side margins & balustrade cast shadow!)
        tread_poly = [p_n0, p_n1, p_u1, p_u0]
        xs_t = [p[0] for p in tread_poly]
        ys_t = [p[1] for p in tread_poly]
        tx0, ty0 = max(0, int(min(xs_t)) - 1), max(0, int(min(ys_t)) - 1)
        tx1, ty1 = min(cw_hi, int(max(xs_t)) + 2), min(ch_hi, int(max(ys_t)) + 2)
        if tx1 > tx0 and ty1 > ty0:
            tm_im = Image.new('L', (tx1 - tx0, ty1 - ty0), 0)
            ImageDraw.Draw(tm_im).polygon([(p[0] - tx0, p[1] - ty0) for p in tread_poly], fill=255)
            tm = np.asarray(tm_im, dtype=np.float32) / 255.0
            ys_p, xs_p = np.where(tm > 0.01)
            if len(ys_p):
                yy_p = ys_p + ty0
                xx_p = xs_p + tx0
                # Exact polar coordinate across the step width (u_across in [-1..+1])
                wx_p = (xx_p - ox_hi) / sc_hi
                wy_p = (yy_p + eb * sc_hi - oy_hi) / (RY * sc_hi)
                r_p = np.hypot(wx_p, wy_p)
                a_p = np.arctan2(wy_p, wx_p)
                u_across = np.clip((a_p - aC) / max(1e-4, hs_s), -1.0, 1.0)
                v_step = np.clip((ra - r_p) / max(0.5, ra - rb), 0.0, 1.0)

                # Blend honed carved marble + fine flagstone joint detail (on landing, show crisp radial stone paving!)
                u_uv = u_across * hs_s * r_mid * 4.4 + idx_s * 193.0
                v_uv = (r0 - r_p) * 4.4
                alb_m, tnx_m, tny_m, tao_m = mat_marble.sample(u_uv, v_uv)
                alb_p, tnx_p, tny_p, tao_p = mat_pave.sample(u_uv * 0.9, v_uv * 0.9)
                mix_p = 0.58 if is_landing else 0.34
                alb = alb_m * (1.0 - mix_p) + alb_p * mix_p
                tnx = tnx_m * (1.0 - mix_p) + tnx_p * mix_p
                tny = tny_m * (1.0 - mix_p) + tny_p * mix_p
                tao = tao_m * (1.0 - mix_p) + tao_p * mix_p

                # Staggered carved stone block seams across each step tread (every ~18 world units)!
                blk_ph = np.mod((u_across * hs_s * r_mid + (idx_s % 2) * 9.0) / 19.0, 1.0)
                joint = smoothstep(0.0, 0.055, blk_ph) * smoothstep(0.0, 0.055, 1.0 - blk_ph)
                tao *= (0.78 + 0.22 * joint)

                # Decorative dark-slate Gondorian runner margins flanking both sides of the staircase (|u_across| in 0.78..0.89)!
                in_trim = (np.abs(u_across) >= 0.78) & (np.abs(u_across) <= 0.89)
                if is_landing:
                    # On the grand mid-landing, frame a carved decorative border square too!
                    in_trim = in_trim | (((v_step < 0.16) | (v_step > 0.84)) & (np.abs(u_across) <= 0.89))
                alb = np.where(in_trim[:, None], alb * np.array([0.48, 0.51, 0.56], dtype=np.float32), alb)

                # Subtle warm foot-traffic polish down the center of the steps + subtle step elevation gradient
                center_wear = np.exp(-((u_across / 0.45) ** 2))
                alb[:, 0] *= 1.0 + 0.045 * center_wear
                alb[:, 1] *= 1.0 + 0.032 * center_wear
                alb[:, 2] *= 1.0 - 0.012 * center_wear

                # Front bullnose bevel catches bright warm sunlight along v_step near 0!
                nosing_hi = np.exp(-((v_step / 0.18) ** 2))
                nx_w = tnx * tx + tny * ca + ca * nosing_hi * 0.28
                ny_w = tnx * ty + tny * sa + sa * nosing_hi * 0.28
                nz_w = 1.0 - nosing_hi * 0.06

                # Directional shadow cast across treads by the sun-facing balustrade wall!
                dist_from_sun_bal = (1.0 - sh_side_sign * u_across) * 0.5  # 0 right next to sunlit balustrade, 1 at far side
                bal_sh = smoothstep(bal_sh_depth * 0.62, bal_sh_depth * 1.12, dist_from_sun_bal)
                # Subtle contact AO right beside both cheek walls + back crease of every step!
                cheek_ao = smoothstep(0.0, 0.14, 1.0 - np.abs(u_across))
                back_ao = 0.76 + 0.24 * smoothstep(0.0, 0.24, 1.0 - v_step)
                sh_tot = (0.34 + 0.66 * bal_sh) * (0.80 + 0.20 * cheek_ao)
                ao_tot = tao * (0.74 + 0.26 * cheek_ao) * back_ao * (1.02 + 0.08 * ((eb - e0) / max(1.0, e1 - e0)))

                col = shade_pbr(alb, nx_w, ny_w, nz_w, ao=ao_tot, shadow=sh_tot,
                                spec_str=mat_marble.spec, shininess=mat_marble.shininess, is_dark=False)

                m_v = tm[ys_p, xs_p, None]
                dst_p = sub[yy_p, xx_p]
                ad = dst_p[:, 3:4] / 255.0
                oa = m_v + ad * (1.0 - m_v)
                sub[yy_p, xx_p, :3] = (np.clip(col, 0, 255) * m_v + dst_p[:, :3] * ad * (1.0 - m_v)) / np.maximum(oa, 1e-5)
                sub[yy_p, xx_p, 3:4] = oa * 255.0

        # Razor-crisp sunlit bullnose highlight hairline + thin riser contact shadow
        im_hl = Image.fromarray(np.uint8(np.clip(sub, 0, 255)), 'RGBA')
        dr_hl = ImageDraw.Draw(im_hl)
        dr_hl.line([p_n0, p_n1], fill=(252, 246, 232, 185), width=max(1, int(round(0.95 * sc_hi))))
        if not is_landing:
            dr_hl.line([(p_n0[0], p_n0[1] + max(1, int(round(1.0 * sc_hi)))),
                        (p_n1[0], p_n1[1] + max(1, int(round(1.0 * sc_hi))))],
                       fill=(34, 38, 44, 145), width=max(1, int(round(0.85 * sc_hi))))
        sub[:, :, :] = np.asarray(im_hl, dtype=np.float32)

    # 4. EXACT 3D UPPER-TERRACE OCCLUSION CLIP FOR NORTH-EAST RECESSED STAIRS (s12_e, s23_ne)!
    # Any step pixel that descends below z = e1 behind the solid upper terrace floor (r <= r_tier_outer, outside
    # the open stairwell channel |a - aC| <= hs_tread) is physically hidden beneath the Level 2/3 ground slab!
    if is_north_recessed:
        yy_c, xx_c = np.mgrid[:ch_hi, :cw_hi].astype(np.float32)
        wx_c = (xx_c - ox_hi) / sc_hi
        wy_c = (yy_c + e1 * sc_hi - oy_hi) / (RY * sc_hi)
        r_c = np.hypot(wx_c, wy_c)
        a_c = np.arctan2(wy_c, wx_c)
        # Keep ONLY pixels inside the open recessed stairwell slot, on/above the back parapet, or emerging past r_tier_outer!
        # Back parapet region (a < aC - hs_tread) stands ABOVE e1 on the upper terrace, so never clip back-side upper parapet!
        in_slot = (r_c >= r1 - 4.0) & (r_c <= r_tier_outer + 2.0) & (np.abs(ang_diff(a_c, aC)) <= hs_tread + 0.004)
        # South-side ground slab occludes everything below e1 for a > aC + hs_tread, AND trim any awkward step tail
        # extending past r_tier_outer outside the curved upper terrace edge so the recessed stairwell terminates cleanly at the rim!
        in_front_slab = (r_c <= r_tier_outer + 0.5) & (a_c >= CITY_A0) & (a_c <= CITY_A1) & (ang_diff(a_c, aC) > hs_tread + 0.002)
        past_rim_tail = (r_c > r_tier_outer + 0.5) & (ang_diff(a_c, aC) > -hs_tread)
        occl_mask = in_front_slab | past_rim_tail
        occl_m = Image.fromarray(np.uint8(occl_mask * 255), 'L').filter(ImageFilter.GaussianBlur(radius=0.6))
        occl_f = np.asarray(occl_m, dtype=np.float32) / 255.0
        sub[:, :, 3] *= (1.0 - occl_f)
        # Now draw the grounded south/front waist-high parapet & brazier piers ON TOP of the solid upper terrace (z = e1)!
        r_par_out = min(r0, r_tier_outer - 2.0)
        a_fi = aC + front_side * (hs_tread + 0.004)
        a_fo = aC + front_side * (hs_tread + bal_w)
        dz_f = bal_h * 0.64
        sh_f = Image.new('L', (cw_hi, ch_hi), 0)
        p0, p1, p2, p3 = slp(r1 - 4, a_fi, e1), slp(r_par_out, a_fi, e1), slp(r_par_out, a_fo, e1), slp(r1 - 4, a_fo, e1)
        sh_dx_f, sh_dy_f = SH_DX_PER_Z * dz_f * sc_hi, SH_DY_PER_Z * dz_f * RY * sc_hi
        ImageDraw.Draw(sh_f).polygon([
            (p0[0] + sh_dx_f, p0[1] + sh_dy_f),
            (p1[0] + sh_dx_f, p1[1] + sh_dy_f),
            (p2[0] + sh_dx_f, p2[1] + sh_dy_f),
            (p3[0] + sh_dx_f, p3[1] + sh_dy_f),
        ], fill=115)
        sh_f = sh_f.filter(ImageFilter.GaussianBlur(radius=5.0 * SS))
        sh_fm = (np.asarray(sh_f, dtype=np.float32) / 255.0) * in_front_slab.astype(np.float32)
        sub = alpha_over_arr(sub, np.full((ch_hi, cw_hi, 3), [26.0, 30.0, 38.0], dtype=np.float32), sh_fm[:, :, None] * 0.48)
        draw_recessed_parapet(front_side, is_front_flank=True)
    else:
        # 4. DRAW FRONT FLANK SOLID ARCHED CARRIAGE WALL + BALUSTRADE + NEWEL PIERS + BRAZIERS LAST!
        draw_balustrade(front_side, is_front_flank=True)

    # Downsample 2x supersampled stairway cleanly onto base_arr with LANCZOS anti-aliasing!
    im_hi = Image.fromarray(np.uint8(np.clip(sub, 0, 255)), 'RGBA')
    im_lo = im_hi.resize((cw_lo, ch_lo), Image.Resampling.LANCZOS)
    lo_arr = np.asarray(im_lo, dtype=np.float32)
    base_arr[y0_lo:y1_lo, x0_lo:x1_lo] = alpha_over_arr(
        base_arr[y0_lo:y1_lo, x0_lo:x1_lo], lo_arr[:, :, :3], lo_arr[:, :, 3:4] / 255.0
    )


# ==============================================================================
# 4. RADIAL CONCENTRIC PAVEMENTS, TIERS, COURT OF THE FOUNTAIN & BASE LAYER
# ==============================================================================

def build_mt_base(mat_white, mat_black, mat_pave, mat_marble, macro_noise):
    """Build ultra-high-resolution photorealistic mt_base.png (SC=1.25 -> 2625x2400):
    - Multi-band polar radial fan-laid limestone pavements with zero Cartesian grid clash
    - Grand ring boulevards with inlaid dark-slate & ivory-marble border bands, outer coping curbs & gutters
    - Ceremonial radial threshold plazas at Great Gate & every stair landing
    - True directional upper-tier wall cast shadows matching 0.png/1.png/2.png sun
    - Battered buttressed retaining walls, sculpted Court of the Fountain, & 2x-supersampled grand stairways!"""
    arr = np.zeros((BH, BW, 4), dtype=np.float32)

    # 0. GRAND PAVED PELENNOR CAUSEWAY THRESHOLD APRON OUTSIDE THE GREAT GATE (a=0.56, r=760..855, elev=0)!
    cw_mask = Image.new('L', (BW, BH), 0)
    ca_g, sa_g = math.cos(0.56), math.sin(0.56)
    tx_g, ty_g = -sa_g, ca_g
    apr_pts = [
        wp(ca_g * 755 - tx_g * 92, sa_g * 755 - ty_g * 92, 0.0),
        wp(ca_g * 755 + tx_g * 92, sa_g * 755 + ty_g * 92, 0.0),
        wp(ca_g * 845 + tx_g * 68, sa_g * 845 + ty_g * 68, 0.0),
        wp(ca_g * 862 + tx_g * 38, sa_g * 862 + ty_g * 38, 0.0),
        wp(ca_g * 862 - tx_g * 38, sa_g * 862 - ty_g * 38, 0.0),
        wp(ca_g * 845 - tx_g * 68, sa_g * 845 - ty_g * 68, 0.0),
    ]
    ImageDraw.Draw(cw_mask).polygon(apr_pts, fill=255)
    cw_mask = cw_mask.filter(ImageFilter.GaussianBlur(radius=4.5 * SC))
    cm_a = np.asarray(cw_mask, dtype=np.float32) / 255.0
    ys_g, xs_g = np.where(cm_a > 0.02)
    if len(ys_g):
        wx_g = (xs_g - OX) / SC
        wy_g = (ys_g - OY) / (RY * SC)
        along_g = wx_g * ca_g + wy_g * sa_g
        across_g = wx_g * tx_g + wy_g * ty_g
        alb, tnx, tny, tao = mat_pave.sample(across_g * 4.5 + 310, along_g * 4.5)
        n_m = sample_noise_bilinear(macro_noise, wx_g * 0.9, wy_g * 0.9)
        # Subtle worn earthen Pelennor dust blending naturally toward outer edge of causeway!
        outer_dust = smoothstep(795.0, 862.0, along_g) * 0.58 + smoothstep(42.0, 76.0, np.abs(across_g)) * 0.32
        outer_dust = np.clip(outer_dust, 0.0, 0.72)
        # Dark-slate causeway curb edging
        is_curb = (np.abs(across_g) >= 34.0) & (np.abs(across_g) <= 43.0) & (along_g < 845.0)
        alb = np.where(is_curb[:, None], alb * np.array([0.62, 0.64, 0.68], dtype=np.float32), alb)
        col = shade_pbr(alb, tnx * tx_g + tny * ca_g, tnx * ty_g + tny * sa_g, np.ones_like(tnx),
                        ao=tao * (0.94 + 0.08 * n_m), shadow=1.0, spec_str=mat_pave.spec, shininess=mat_pave.shininess)
        col = col * (1.0 - outer_dust[:, None]) + np.array([154.0, 146.0, 114.0], dtype=np.float32) * outer_dust[:, None]
        edge_f = smoothstep(862.0, 818.0, along_g) * smoothstep(82.0, 44.0, np.abs(across_g))
        am = (cm_a[ys_g, xs_g] * (0.25 + 0.75 * edge_f))[:, None]
        arr[ys_g, xs_g] = alpha_over_arr(arr[ys_g, xs_g], np.clip(col, 0, 255), am)

    def draw_tier(r_outer, r_inner, elev_top, elev_bot, is_black, wall_idx):
        nonlocal arr
        steps = 260
        a_start, a_end = (-math.pi, math.pi) if wall_idx == 3 else (CITY_A0, CITY_A1)
        mat_wall = mat_black if is_black else mat_white

        # 1. TRUE DIRECTIONAL CAST SHADOW THROWN BY THIS TIER ONTO LOWER LEVEL (matching upper-right sun -> falls WNW!)
        dz_tier = elev_top - elev_bot
        sh_dx = SH_DX_PER_Z * dz_tier * SC
        sh_dy = SH_DY_PER_Z * dz_tier * RY * SC
        sh_im = Image.new('RGBA', (BW, BH), (0, 0, 0, 0))
        outer_sh = [lp(r_outer + 8, a_start + (a_end - a_start) * (i / steps), elev_bot) for i in range(steps + 1)]
        inner_sh = [lp(max(20, r_inner), a_start + (a_end - a_start) * (i / steps), elev_bot) for i in range(steps, -1, -1)]
        # Directional projected shadow polygon shifted along exact sun shadow vector!
        ImageDraw.Draw(sh_im).polygon([(p[0] + sh_dx, p[1] + sh_dy) for p in outer_sh] + inner_sh, fill=(22, 26, 36, 116))
        # Tight dark ambient occlusion band right around the exterior foot of the tier wall
        outer_ao = [lp(r_outer + 14, a_start + (a_end - a_start) * (i / steps), elev_bot) for i in range(steps + 1)]
        ImageDraw.Draw(sh_im).polygon(outer_ao + inner_sh, fill=(20, 24, 30, 82))
        sh_arr = np.asarray(sh_im.filter(ImageFilter.GaussianBlur(radius=9.5 * SC)), dtype=np.float32)
        arr = alpha_over_arr(arr, sh_arr[:, :, :3], sh_arr[:, :, 3:4] / 255.0)

        # 2. SCULPTED 3D CYLINDRICAL RETAINING WALL FACADE (with battered buttresses & arched machicolations!)
        skip_b = []
        for st_i in MT_STAIRS:
            if st_i['wallIdx'] == wall_idx:
                skip_b.append((st_i['aCenter'], st_i['halfSpan'] + 0.06))
        if wall_idx == 3:
            skip_b.append((PROW_ANG, 0.28))
        # Keep retaining-tier pilasters recessed strictly inside r_outer+4 on Levels 1-3 so they NEVER poke out
        # underneath the buildable outer walls (mt_walls.png sits at rOut+4); keep full bold buttresses on Summit L4!
        render_cylindrical_ashlar_face(
            arr, r_outer, a_start, a_end, elev_top, elev_bot, mat_wall, is_black, macro_noise,
            side='south', skip_gate=(wall_idx == 0),
            add_belt_courses=(elev_top - elev_bot >= 62),
            add_slits=(wall_idx == 3), add_machicolations=True,
            add_buttresses=True, skip_buttress_angles=skip_b, aa_blur=0.40,
            but_max_proj=(2.6 if wall_idx < 3 else None)
        )

        # 3. RADIAL CONCENTRIC FAN-LAID GONDORIAN CITY PAVEMENT DECK!
        deck_mask_im = Image.new('L', (BW, BH), 0)
        deck_out = [lp(r_outer - 1.0, a_start + (a_end - a_start) * (i / steps), elev_top) for i in range(steps + 1)]
        if wall_idx == 3:
            ImageDraw.Draw(deck_mask_im).polygon(deck_out, fill=255)
        else:
            n_ab = 22
            sw_abut = [lp(r_outer - (r_outer - r_inner) * (i / n_ab),
                          a_end + 0.020 * math.sin(i * 1.4 + wall_idx), elev_top) for i in range(n_ab + 1)]
            deck_in = [lp(r_inner, a_end - (a_end - a_start) * (i / steps), elev_top) for i in range(steps + 1)]
            ne_abut = [lp(r_inner + (r_outer - r_inner) * (i / n_ab),
                          a_start - 0.020 * math.sin(i * 1.5 + wall_idx * 2), elev_top) for i in range(n_ab + 1)]
            ImageDraw.Draw(deck_mask_im).polygon(deck_out + sw_abut + deck_in + ne_abut, fill=255)
        deck_mask_im = deck_mask_im.filter(ImageFilter.GaussianBlur(radius=0.55))
        dm = np.asarray(deck_mask_im, dtype=np.float32) / 255.0
        ys_d, xs_d = np.where(dm > 0.01)

        if len(ys_d):
            dx_d = (xs_d - OX) / SC
            dy_d = (ys_d + elev_top * SC - OY) / (RY * SC)
            r_d = np.hypot(dx_d, dy_d)
            a_d = np.arctan2(dy_d, dx_d)
            ca_d = np.cos(a_d)
            sa_d = np.sin(a_d)

            # MULTI-BAND POLAR RADIAL FAN-LAID FLAGSTONES (ZERO Cartesian grid clash, ZERO radial stretching!)
            dr_band = 51.2
            band_i = np.floor(r_d / dr_band).astype(np.int32)
            r_band_mid = (band_i.astype(np.float32) + 0.5) * dr_band
            tile_arc_w = 104.0
            n_tiles_ring = np.maximum(3.0, np.round((2.0 * math.pi * r_band_mid) / tile_arc_w))
            a_phase = np.mod(band_i.astype(np.float32) * 0.371, 1.0)
            tex_u = ((a_d + math.pi) / (2.0 * math.pi) * n_tiles_ring + a_phase) * 1024.0
            tex_v = (r_d / dr_band) * 512.0

            alb, tnx, tny, tao = mat_pave.sample(tex_u, tex_v)
            # Sample honed marble texture for curbs, borders, and ceremonial plazas
            alb_m, tnx_m, tny_m, tao_m = mat_marble.sample(dx_d * 3.6 + 120.0, dy_d * 3.6 + 240.0)

            # Non-repeating multi-scale world weathering (warm travertine dust + subtle cool limestone patches)
            n_mac = sample_noise_bilinear(macro_noise, dx_d * 0.42 + 90.0, dy_d * 0.42 + 40.0)
            n_med = sample_noise_bilinear(macro_noise, dx_d * 1.35 + 210.0, dy_d * 1.35 + 170.0)
            n_fine = sample_noise_bilinear(macro_noise, dx_d * 3.8, dy_d * 3.8)
            alb *= (1.0 + n_mac * 0.065 + n_med * 0.04)[:, None]
            alb[:, 0] += n_mac * 5.0
            alb[:, 1] += n_mac * 3.0
            alb[:, 2] -= n_mac * 4.5

            # Architectural world-space tangent normal from polar basis!
            tx_d, ty_d = -sa_d, ca_d
            nx_w = tnx * tx_d + tny * ca_d
            ny_w = tnx * ty_d + tny * sa_d
            nz_w = np.ones_like(nx_w)
            ao = tao.copy()
            shadow = np.ones_like(r_d)

            # === ARCHITECTURAL RING ZONING (BOULEVARD, INLAID BORDERS, CURBS, GUTTERS, PLAZAS!) ===
            if wall_idx < 3:
                span_r = max(40.0, r_outer - r_inner)
                r_mid_t = (r_outer + r_inner) * 0.5
                ave_hw = span_r * 0.22  # Grand concentric paved ring boulevard half-width

                # A) Outer perimeter marble coping curb (r_outer - 14 .. r_outer) & recessed drainage gutter (r_outer - 19 .. -14)
                in_outer_curb = smoothstep(r_outer - 14.5, r_outer - 12.0, r_d)
                in_gutter = np.exp(-(((r_d - (r_outer - 16.2)) / 2.2) ** 2))
                # Radial curb slab joints every ~22 world units along the outer coping rim
                curb_j = np.mod((a_d + math.pi) * r_outer / 22.0, 1.0)
                curb_seam = smoothstep(0.0, 0.06, curb_j) * smoothstep(0.0, 0.06, 1.0 - curb_j)
                curb_col = alb_m * (0.98 + 0.05 * curb_seam)[:, None]
                alb = alb * (1.0 - in_outer_curb[:, None]) + curb_col * in_outer_curb[:, None]
                ao *= (1.0 - in_outer_curb * (1.0 - curb_seam) * 0.35)
                # Recessed rainwater drainage gutter
                ao *= (1.0 - in_gutter * 0.36)
                nx_w -= ca_d * in_gutter * 0.45
                ny_w -= sa_d * in_gutter * 0.45

                # B) Grand Ring Boulevard framed by paired dark-slate granite & honed ivory-marble Gondorian borders!
                d_from_ave = np.abs(r_d - r_mid_t)
                in_slate_band = np.exp(-(((d_from_ave - (ave_hw + 3.2)) / 2.6) ** 2))
                in_marble_band = np.exp(-(((d_from_ave - (ave_hw - 2.4)) / 2.4) ** 2))
                # Fine carved stone joints along the inlaid border bands
                b_j = np.mod((a_d + math.pi) * r_mid_t / 14.0, 1.0)
                b_seam = smoothstep(0.0, 0.07, b_j) * smoothstep(0.0, 0.07, 1.0 - b_j)
                slate_rgb = np.array([104.0, 109.0, 118.0], dtype=np.float32) * (0.86 + 0.14 * b_seam)[:, None] * (0.94 + 0.10 * n_fine)[:, None]
                alb = alb * (1.0 - in_slate_band[:, None] * 0.88) + slate_rgb * (in_slate_band[:, None] * 0.88)
                alb = alb * (1.0 - in_marble_band[:, None] * 0.72) + alb_m * 1.05 * (in_marble_band[:, None] * 0.72)
                ao *= (1.0 - (in_slate_band + in_marble_band) * (1.0 - b_seam) * 0.25)

                # Subtle warm foot/cart-worn travertine path sheen along boulevard center!
                in_ave_center = np.exp(-((d_from_ave / max(12.0, ave_hw * 0.72)) ** 2))
                alb[:, 0] *= 1.0 + 0.038 * in_ave_center
                alb[:, 1] *= 1.0 + 0.025 * in_ave_center
                alb[:, 2] *= 1.0 - 0.015 * in_ave_center

                # C) Inner retaining-wall stone sidewalk apron (r_inner .. r_inner + 26) with raised stone curb!
                in_sidewalk = 1.0 - smoothstep(r_inner + 22.0, r_inner + 26.0, r_d)
                sw_curb_edge = np.exp(-(((r_d - (r_inner + 24.5)) / 1.8) ** 2))
                alb = alb * (1.0 - in_sidewalk[:, None] * 0.35) + alb_m * 0.94 * (in_sidewalk[:, None] * 0.35)
                nx_w += ca_d * sw_curb_edge * 0.50
                ny_w += sa_d * sw_curb_edge * 0.50
                ao *= (1.0 - np.exp(-(((r_d - (r_inner + 26.5)) / 2.0) ** 2)) * 0.28)

                # D) CEREMONIAL FAN-PAVED RADIAL THRESHOLD PLAZAS AT GREAT GATE & ALL STAIR LANDINGS!
                plaza_centers = []
                if wall_idx == 0:
                    plaza_centers.append((704.0, 0.56, 68.0))  # Grand Great Gate interior plaza!
                for st_p in MT_STAIRS:
                    if st_p['isGate']:
                        continue
                    if st_p['wallIdx'] == wall_idx + 1:
                        # Bottom landing plaza of stair ascending from THIS terrace
                        plaza_centers.append((st_p['rStart'] + 8.0, st_p['aCenter'], 56.0))
                    elif st_p['wallIdx'] == wall_idx:
                        # Top landing plaza of stair arriving onto THIS terrace
                        plaza_centers.append((st_p['rEnd'] - 8.0, st_p['aCenter'], 54.0))

                for pr_c, pa_c, pr_rad in plaza_centers:
                    px_c, py_c = math.cos(pa_c) * pr_c, math.sin(pa_c) * pr_c
                    dp_x = dx_d - px_c
                    dp_y = dy_d - py_c
                    dp_r = np.hypot(dp_x, dp_y)
                    in_plz = dp_r < pr_rad * 1.15
                    if np.any(in_plz):
                        f_p = 1.0 - smoothstep(pr_rad * 0.88, pr_rad * 1.04, dp_r)
                        # Concentric Gondorian medallion inlay rings (ivory marble + dark slate trim + radial spokes!)
                        ring_o = np.exp(-(((dp_r - pr_rad * 0.86) / 2.6) ** 2))
                        ring_i = np.exp(-(((dp_r - pr_rad * 0.52) / 2.0) ** 2))
                        ang_p = np.arctan2(dp_y, dp_x)
                        spokes = np.exp(-((np.abs(np.sin(ang_p * 8.0)) / 0.10) ** 2)) * smoothstep(pr_rad * 0.22, pr_rad * 0.50, dp_r) * (1.0 - smoothstep(pr_rad * 0.80, pr_rad * 0.88, dp_r))
                        plz_alb = alb_m * 1.04
                        plz_alb = plz_alb * (1.0 - ring_o[:, None] * 0.52) + np.array([94.0, 100.0, 110.0], dtype=np.float32) * (ring_o[:, None] * 0.52)
                        plz_alb = plz_alb * (1.0 - ring_i[:, None] * 0.42) + np.array([102.0, 108.0, 116.0], dtype=np.float32) * (ring_i[:, None] * 0.42)
                        plz_alb = plz_alb * (1.0 - spokes[:, None] * 0.22)
                        alb = alb * (1.0 - f_p[:, None] * 0.82) + plz_alb * (f_p[:, None] * 0.82)
                        ao *= (1.0 - (ring_o + ring_i) * 0.18)

                # (Keep open terrace plazas pure & architectural — no synthetic build-slot rings!)

            else:
                # LEVEL 4 CITADEL SUMMIT & PALATIAL COURT OF THE FOUNTAIN!
                # Concentric white & blue-slate Gondorian marble paving bands
                c_r1 = np.exp(-(((r_d - 168.0) / 3.0) ** 2))
                c_r2 = np.exp(-(((r_d - 114.0) / 3.4) ** 2))
                c_r3 = np.exp(-(((r_d - 82.0) / 2.6) ** 2))
                alb = alb * 0.42 + alb_m * 0.62
                slate_m = np.clip(c_r1 + c_r2 + c_r3, 0.0, 1.0)
                alb = alb * (1.0 - slate_m[:, None] * 0.56) + np.array([96.0, 104.0, 118.0], dtype=np.float32) * (slate_m[:, None] * 0.56)
                # Radiating compass stone mosaic inlays across Level 4 courtyard
                rad_sp = np.exp(-((np.abs(np.sin(a_d * 8.0)) / 0.06) ** 2)) * smoothstep(78.0, 88.0, r_d) * (1.0 - smoothstep(162.0, 172.0, r_d))
                alb *= (1.0 - rad_sp[:, None] * 0.16)

            # === TRUE 3D AMBIENT OCCLUSION, DIRECTIONAL SHADOWS & MOUNTAIN INTEGRATION ===
            if r_inner > 10:
                # Deep tight ambient occlusion directly along inner tier retaining-wall foot!
                inner_ao = 1.0 - smoothstep(0.0, 44.0, r_d - r_inner)
                ao *= (1.0 - 0.34 * inner_ao)
                # Subtle organic damp moss/lichen tucked into the shaded inner wall crease!
                moss_c = smoothstep(0.15, 0.95, n_med + n_fine * 0.5) * (1.0 - smoothstep(0.0, 26.0, r_d - r_inner)) * 0.38
                alb = alb * (1.0 - moss_c[:, None]) + np.array([84.0, 92.0, 62.0], dtype=np.float32) * moss_c[:, None]

                # Directional upper-tier shadow cast across the pavement toward WNW (-X, -Y)!
                dz_up = 86.0
                sx_src = dx_d - SH_DX_PER_Z * dz_up
                sy_src = dy_d - SH_DY_PER_Z * dz_up
                r_src = np.hypot(sx_src, sy_src)
                in_up_sh = 1.0 - smoothstep(r_inner - 4.0, r_inner + 24.0, r_src)
                shadow *= (1.0 - 0.64 * in_up_sh)

            # Subtle edge rim AO near outer coping lip
            rim_ao = 1.0 - smoothstep(0.0, 14.0, r_outer - r_d)
            ao *= (1.0 - 0.12 * rim_ao)

            # Shade full terrace pavement with PBR directional sun + cool sky hemisphere ambient!
            pcol = shade_pbr(alb, nx_w, ny_w, nz_w, ao=ao, shadow=shadow,
                             spec_str=mat_pave.spec, shininess=mat_pave.shininess, is_dark=False)

            if wall_idx < 3:
                d_ne = np.maximum(0.0, a_d - a_start) * r_d
                d_sw = np.maximum(0.0, a_end - a_d) * r_d
                mtn_edge_d = np.minimum(d_ne, d_sw)
                mtn_ao = 1.0 - smoothstep(0.0, 68.0, mtn_edge_d)
                # Mountain cliff cast shadow & rocky earth transition along NE/SW flanks
                pcol = pcol * (1.0 - 0.44 * mtn_ao[:, None]) + np.array([62.0, 64.0, 56.0], dtype=np.float32) * (0.26 * mtn_ao[:, None])
                edge_fade = smoothstep(0.0, 16.0, mtn_edge_d)
                a_m = (dm[ys_d, xs_d] * (0.26 + 0.74 * edge_fade))[:, None]
            else:
                north_f = smoothstep(0.18, 0.92, -sa_d) * smoothstep(92.0, 192.0, r_d)
                pcol *= (1.0 - 0.30 * north_f)[:, None]
                a_m = dm[ys_d, xs_d, None]

            dst_px = arr[ys_d, xs_d]
            a_dst = dst_px[:, 3:4] / 255.0
            oa = a_m + a_dst * (1.0 - a_m)
            arr[ys_d, xs_d, :3] = (np.clip(pcol, 0, 255) * a_m + dst_px[:, :3] * a_dst * (1.0 - a_m)) / np.maximum(oa, 1e-5)
            arr[ys_d, xs_d, 3:4] = oa * 255.0

        # 4. SCULPTED STEPPED STONE MOUNTAIN-FLANK RETAINING PARAPETS ALONG NE (CITY_A0) & SW (CITY_A1)!
        if wall_idx < 3:
            for a_ab, is_ne in [(a_start, True), (a_end, False)]:
                ca_ab, sa_ab = math.cos(a_ab), math.sin(a_ab)
                n_ab = (-sa_ab, ca_ab, 0.05) if is_ne else (sa_ab, -ca_ab, 0.05)
                t_ab = (ca_ab, sa_ab, 0.0)
                # Main retaining cheek wall + beveled coping cap
                p_b0 = lp(r_inner + 2, a_ab, elev_top)
                p_b1 = lp(r_outer - 2, a_ab, elev_top)
                p_t1 = lp(r_outer - 2, a_ab, elev_top + 15)
                p_t0 = lp(r_inner + 2, a_ab, elev_top + 15)
                composite_pbr_poly(
                    arr, [p_b0, p_b1, p_t1, p_t0], mat_wall,
                    N_geom=n_ab, T_u=t_ab, T_v=(0.0, 0.0, -1.0),
                    uv_fn=lambda xx, yy: (xx / SC * 4.5, yy / SC * 5.0),
                    ao_mul=0.92, aa_blur=0.35
                )
                da_c = -0.012 if is_ne else 0.012
                c0 = lp(r_inner + 2, a_ab + da_c, elev_top + 15)
                c1 = lp(r_outer - 2, a_ab + da_c, elev_top + 15)
                composite_pbr_poly(
                    arr, [p_t0, p_t1, c1, c0], mat_marble if not is_black else mat_black,
                    N_geom=(0.08, 0.04, 0.99), T_u=t_ab, T_v=n_ab,
                    uv_fn=lambda xx, yy: (xx / SC * 4.0, yy / SC * 4.0),
                    ao_mul=1.04, aa_blur=0.25
                )

        # 5. CRISP SCULPTED COPING RIM LIP ALONG OUTER TIER EDGE (for unbuilt wall stretches!)
        im_tmp = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
        dr = ImageDraw.Draw(im_tmp)
        pts_rim = [lp(r_outer - 1, a_start + (a_end - a_start) * (i / 200), elev_top) for i in range(201)]
        dr.line(pts_rim, fill=(92, 94, 92, 215) if not is_black else (46, 50, 58, 225), width=max(2, int(4.0 * SC)))
        dr.line([(p[0], p[1] - 1.5 * SC) for p in pts_rim],
                fill=(244, 238, 224, 230) if not is_black else (148, 156, 168, 220), width=max(1, int(2.0 * SC)))
        arr = np.asarray(im_tmp, dtype=np.float32)

        # 6. LEVEL 4 CITADEL CROWN: TRUE 3D FINE SCALLOPED WHITE MARBLE PARAPET!
        if wall_idx == 3:
            render_crenellated_parapet_arc(
                arr, r_outer - 0.5, CITY_A0, CITY_A1, elev_top, mat_white, mat_marble, is_black=False,
                ox=OX, oy=OY, sc=SC, back_side=False,
                skip_angles=[(PROW_ANG, 0.37), (2.18, 0.24)],
                par_thick=6.2, sill_h=4.6, merlon_h=5.8, merlon_arc_w=8.4, crenel_arc_w=2.5,
                cast_walkway_shadow=True
            )

    draw_tier(774, 548, E_L1, 0.0,  is_black=False, wall_idx=0)
    draw_tier(562, 362, E_L2, E_L1, is_black=False, wall_idx=1)
    draw_tier(376, 188, E_L3, E_L2, is_black=False, wall_idx=2)
    draw_tier(204, 0,   E_L4, E_L3, is_black=False, wall_idx=3)

    # 7. Clean circular marble Citadel plinth ring at Level 4 center (Court of the Fountain now sits
    # prominently right in front of the Citadel gate at the base of the Prow triangle extension!)
    cx_f, cy_f = lp(0, 0, E_L4)
    im_f = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    dr_f = ImageDraw.Draw(im_f)
    rx_p, ry_p = 94.0 * SC, 94.0 * RY * SC
    dr_f.ellipse((cx_f - rx_p, cy_f - ry_p, cx_f + rx_p, cy_f + ry_p),
                 outline=(152, 150, 142, 170), width=max(2, int(2.6 * SC)))
    arr = np.asarray(im_f, dtype=np.float32)

    # 8. MONUMENTAL 2X-SUPERSAMPLED 3D GONDORIAN GRAND STAIRWAYS (sorted back-to-front in world Y!)
    stairs_sorted = sorted(
        [st for st in MT_STAIRS if not st['isGate']],
        key=lambda st: math.sin(st['aCenter']) * (st['rStart'] + st['rEnd']) * 0.5
    )
    for st in stairs_sorted:
        render_grand_stairway_2x(arr, st, mat_white, mat_pave, mat_marble, mat_black, macro_noise)

    im_out = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    im_out.save(GAME_DIR / 'mt_base.png', optimize=True)
    print(f'Saved LOTR/game/mt_base.png ({im_out.width}x{im_out.height}, {(GAME_DIR / "mt_base.png").stat().st_size // 1024} KB)')
    return im_out


# ==============================================================================
# 5. UPGRADED 2X-SUPERSAMPLED PROW OF ECTHELION (matching new walls & pavement!)
# ==============================================================================

def build_mt_prow_stepped(mat_white, mat_pave, mat_marble, mat_granite, macro_noise):
    """Build TRUE 3D RAY-MARCHED VOLUMETRIC 2x-SUPERSAMPLED Jutting Prow of Ecthelion (mt_prow.png)!
    Uses exact orthographic 3D camera ray-marching against an angular faceted granite SDF solid:
    - Soaring forward-raking 3D ship-bow granite keel with BLAZING SUNLIT ESE bow-face & crisp corner spine
    - 7 bold projecting angular crag buttress ribs flaring outward down onto Level 3, Level 2 & Level 1 terraces
    - Stepped tilted geological strata ledges with upward-facing sunlit shelves & dark overhanging undercuts
    - Exact 3D finite-difference surface normals + 3D tri-planar photographic granite PBR micro-normals
    - True 14-step 3D ray-marched self-shadowing across crag ribs, ledges & promenade overhang
    - True 3D ray-marched grounded cast shadows resting flush on Level 3, Level 2 & Level 1 flagstones
    - Stepped Gondorian white-limestone foundation crown, arched corbel frieze & continuous 3D crenellated parapets!"""
    cos_a, sin_a = math.cos(PROW_ANG), math.sin(PROW_ANG)
    nx_v, ny_v = -sin_a, cos_a  # +e_v points SW (toward camera on cliff side)

    cf_al = 194.0
    R_rot = 76.0

    def prow_hw_linear_scalar(al):
        return max(10.0, 56.0 * (1.0 - (al - 120.0) / 565.0))

    def prow_hw_linear_arr(al):
        return np.maximum(10.0, 56.0 * (1.0 - (al - 120.0) / 565.0))

    def prow_hw_scalar(al):
        lin = prow_hw_linear_scalar(al)
        da = al - cf_al
        if abs(da) < R_rot:
            circ = math.sqrt(max(0.0, R_rot * R_rot - da * da))
            k = 10.0
            h = max(0.0, k - abs(circ - lin)) / k
            return max(circ, lin) + h * h * k * 0.25
        return lin

    def prow_hw_arr(al):
        lin = prow_hw_linear_arr(al)
        da = al - cf_al
        in_c = np.abs(da) < R_rot
        circ = np.sqrt(np.maximum(0.0, R_rot * R_rot - da * da))
        k = 10.0
        h = np.maximum(0.0, k - np.abs(circ - lin)) / k
        smax = np.maximum(circ, lin) + h * h * k * 0.25
        return np.where(in_c, smax, lin)

    def terrace_elev_vec(wx, wy):
        r = np.hypot(wx, wy)
        e = np.full_like(r, E_L1, dtype=np.float32)
        e = np.where(r <= 568.0, E_L2 + (E_L1 - E_L2) * smoothstep(552.0, 568.0, r), e)
        e = np.where(r <= 552.0, E_L2, e)
        e = np.where(r <= 382.0, E_L3 + (E_L2 - E_L3) * smoothstep(366.0, 382.0, r), e)
        e = np.where(r <= 366.0, E_L3, e)
        e = np.where(r <= 208.0, E_L4 + (E_L3 - E_L4) * smoothstep(194.0, 208.0, r), e)
        e = np.where(r <= 194.0, E_L4, e)
        return e

    prow_base, prow_tip = 120.0, 598.0
    SS = 2
    sc_hi = SC * SS
    crop_x0 = max(0, int(OX + 5 * SC))
    crop_y0 = max(0, int(OY - 305 * SC))
    crop_x1 = min(BW, int(OX + 675 * SC))
    crop_y1 = min(BH, int(OY + 415 * SC))
    cw_lo, ch_lo = crop_x1 - crop_x0, crop_y1 - crop_y0
    cw_hi, ch_hi = cw_lo * SS, ch_lo * SS
    ox_hi = (OX - crop_x0) * SS
    oy_hi = (OY - crop_y0) * SS

    def prow_pt(al, ac, elev):
        wx = cos_a * al + nx_v * ac
        wy = sin_a * al + ny_v * ac
        return (ox_hi + wx * sc_hi, oy_hi + wy * RY * sc_hi - elev * sc_hi)

    tL0, tR0 = prow_pt(prow_base, -54, E_L4), prow_pt(prow_base, 54, E_L4)
    tL1, tR1 = prow_pt(prow_tip, -11, E_L4 + 5), prow_pt(prow_tip, 11, E_L4 + 5)
    tTip = prow_pt(prow_tip + 20, 0, E_L4 + 8)

    # ==========================================================================
    # ANALYTIC 3D FACETED GRANITE PROW IMPLICIT SOLID F(wx, wy, wz) <= 0
    # ==========================================================================
    def tri_ridge(x):
        """Razor-sharp triangular ridge wave in [0, 1] with crisp crystalline C0 crests (zero blobby sin curves!)."""
        return 1.0 - 2.0 * np.abs(np.mod(x, 1.0) - 0.5)

    def prow_rock_sdf(wx, wy, wz):
        """Signed distance (negative INSIDE solid granite prow, positive OUTSIDE) in world units."""
        u = wx * cos_a + wy * sin_a
        v = wx * nx_v + wy * ny_v

        f_u = np.clip((u - prow_base) / 498.0, 0.0, 1.0)
        z_top = E_L4 + 7.5 * f_u
        d = np.maximum(0.0, z_top - wz)  # depth below promenade deck (0..248)
        d_rock = np.maximum(0.0, d - 13.0)  # rock emerges directly beneath upper masonry cornice!
        rock_grow = smoothstep(0.0, 26.0, d_rock)

        # 1. Forward-raking sculptural 3D Ship-Bow Keel Nose!
        # Rakes boldly outward (+0.135*d) as cliff plunges down to Level 1, broken by 3 dramatic stepped crag ledges!
        keel_steps = (
            tri_ridge(d * 0.0135 + 0.22) * 5.2 +
            tri_ridge(d * 0.032 + 0.65) * 2.6 +
            (np.floor(d / 64.0) + smoothstep(0.0, 0.22, np.mod(d / 64.0, 1.0))) * 2.8
        ) * rock_grow
        # Slight horizontal bevel along bow face so the ESE keel face wraps crisply in 3D!
        u_keel_center = 617.0 + d_rock * 0.125 + keel_steps
        # Bow wedge tapers from sharp ridge at v_ridge toward both flanks -> exposes BOTH sunlit ESE bow facet & SW cliff!
        # Subtle asymmetric ship-keel crease near v = +3..+10 so right-facing ESE prow face is wide, bold & sun-drenched!
        v_keel_spine = 5.0 + d_rock * 0.048
        # Distance past the sculpted faceted front ship-bow plane!
        bow_slant = np.where(v >= v_keel_spine, (v - v_keel_spine) * 0.62, (v_keel_spine - v) * 0.36)
        # Angular fracture facets carved straight into the soaring sunlit ESE bow face (clean bold granite planes!)
        bow_crag = (
            tri_ridge(d * 0.016 - v * 0.022 + 0.14) * 5.8 +
            tri_ridge(d * 0.036 + v * 0.038 + 0.41) * 2.0
        ) * rock_grow
        sdf_front = (u - (u_keel_center - bow_slant + bow_crag)) * 0.86

        # 2. Main SW & NE Flank Buttress Walls (flaring steadily outward like Mount Mindolluin spurs!)
        hw = prow_hw_arr(np.minimum(u, prow_tip))
        tip_taper = np.where(u > prow_tip, np.maximum(2.0, 11.0 * (1.0 - (u - prow_tip) / 22.0)), hw)
        base_flare = 1.5 + d_rock * 0.148 + (d_rock * d_rock) * 0.00018

        # 7 BOLD PROJECTING 3D ANGULAR CRAG BUTTRESS RIBS slanting subtly forward as they descend!
        u_skew = u - d_rock * 0.23
        rib1_ph = np.mod(u_skew / 68.0 + 0.15, 1.0)
        rib1 = np.where(rib1_ph < 0.62, rib1_ph / 0.62, (1.0 - rib1_ph) / 0.38)
        rib2 = tri_ridge((u + d_rock * 0.18) / 38.0 + 0.37)
        rib3 = tri_ridge((u - d_rock * 0.40) / 23.0 + 0.71)
        gully = np.power(1.0 - rib1, 2.2) * 10.5

        # Stepped tilted geological rock strata ledges
        strata_coord = (d_rock - u * 0.13 + rib1 * 9.0) / 38.0
        st_frac = np.mod(strata_coord, 1.0)
        strata_ledge = (smoothstep(0.0, 0.16, st_frac) * (1.0 - smoothstep(0.16, 0.92, st_frac) * 0.65) - 0.35) * 9.2
        strata_fine = (tri_ridge((d_rock + u * 0.09) / 18.0 + 0.25) - 0.5) * 3.0

        amp = rock_grow * (0.55 + 0.45 * smoothstep(25.0, 155.0, d_rock))
        crag_disp = (rib1 * 18.0 + rib2 * 6.8 + rib3 * 2.6 - gully + strata_ledge + strata_fine) * amp

        # Extra dramatic rocky talus flare where each crag rib lands on flat L3 / L2 / L1 terraces!
        # Suppress foot flare right at steep vertical tier-wall steps (r~204, 376, 562) for razor-clean wall joins!
        r_cyl = np.hypot(wx, wy)
        on_flat_terrace = (
            smoothstep(12.0, 24.0, np.abs(r_cyl - 201.0)) *
            smoothstep(12.0, 24.0, np.abs(r_cyl - 374.0)) *
            smoothstep(12.0, 24.0, np.abs(r_cyl - 560.0))
        )
        z_gnd = terrace_elev_vec(wx, wy)
        h_above_gnd = np.maximum(0.0, wz - z_gnd)
        foot_flare = (1.0 - smoothstep(0.0, 24.0, h_above_gnd)) * (5.0 + rib1 * 8.0) * rock_grow * on_flat_terrace

        v_sw_limit = tip_taper + base_flare + crag_disp + foot_flare
        v_ne_limit = -(tip_taper + 2.0 + d_rock * 0.11 + rib2 * 4.5 * rock_grow)

        sdf_sw = (v - v_sw_limit) * 0.85
        sdf_ne = (v_ne_limit - v) * 0.85
        sdf_top = wz - z_top
        # Merge seamlessly flush out of the circular Level 4 Citadel retaining wall (r = 198)!
        sdf_back = 196.0 - r_cyl

        sdf_sides = np.maximum(sdf_sw, sdf_ne)
        sdf_body = np.maximum(sdf_sides, sdf_front)
        return np.maximum(np.maximum(sdf_body, sdf_top), sdf_back)

    def prow_rock_sdf_clipped(wx, wy, wz):
        """Rock SDF cleanly intersected with exact stepped terrace floors (eliminates any tier-step comb artifacts!)."""
        return np.maximum(prow_rock_sdf(wx, wy, wz), terrace_elev_vec(wx, wy) - wz)

    # ==========================================================================
    # 1. TRUE 3D ORTHOGRAPHIC RAY-MARCHING OF THE ROCKY SPUR + REAL 3D SHADOWS!
    # ==========================================================================
    RM_SC = SC * 1.5
    rw = int(round(cw_lo * 1.5))
    rh = int(round(ch_lo * 1.5))
    ox_rm = (OX - crop_x0) * 1.5
    oy_rm = (OY - crop_y0) * 1.5

    yy_r, xx_r = np.mgrid[:rh, :rw].astype(np.float32)
    wx_grid = (xx_r - ox_rm) / RM_SC

    wy_lo_est = ((yy_r - oy_rm) / RM_SC + (E_L1 - 4.0)) / RY
    wy_hi_est = ((yy_r - oy_rm) / RM_SC + (E_L4 + 12.0)) / RY
    u_lo = wx_grid * cos_a + wy_lo_est * sin_a
    u_hi = wx_grid * cos_a + wy_hi_est * sin_a
    v_lo = wx_grid * nx_v + wy_lo_est * ny_v
    v_hi = wx_grid * nx_v + wy_hi_est * ny_v
    cand_mask = (u_hi >= 115.0) & (u_lo <= 675.0) & (v_hi >= -100.0) & (v_lo <= 170.0)
    cy_idx, cx_idx = np.where(cand_mask)

    rm_rgba = np.zeros((rh, rw, 4), dtype=np.float32)
    wx_a = wx_grid[cy_idx, cx_idx]
    y_norm_a = (yy_r[cy_idx, cx_idx] - oy_rm) / RM_SC

    # Fine 76-step coarse march (dz = 3.25u) + 7-step exact bisection on clipped SDF -> ZERO stepping artifacts!
    n_coarse = 76
    z_start = E_L4 + 9.0
    z_end = E_L1 - 1.5
    dz_step = (z_start - z_end) / n_coarse

    hit = np.zeros(len(cx_idx), dtype=bool)
    z_prev = np.full(len(cx_idx), z_start, dtype=np.float32)
    z_hit = np.zeros(len(cx_idx), dtype=np.float32)
    active = np.ones(len(cx_idx), dtype=bool)

    for step_i in range(n_coarse + 1):
        z_cur = z_start - step_i * dz_step
        idx_act = np.where(active)[0]
        if not len(idx_act):
            break
        wx_c = wx_a[idx_act]
        wy_c = (y_norm_a[idx_act] + z_cur) / RY
        sdf_v = prow_rock_sdf_clipped(wx_c, wy_c, np.full_like(wx_c, z_cur))
        is_hit = sdf_v <= 0.0
        if np.any(is_hit):
            h_ids = idx_act[is_hit]
            hit[h_ids] = True
            z_hit[h_ids] = z_cur
            active[h_ids] = False
        still = idx_act[~is_hit]
        z_prev[still] = z_cur

    # 7-step exact binary-search root refinement for sub-pixel razor-sharp 3D rock edges & clean tier steps!
    h_idx = np.where(hit)[0]
    if len(h_idx):
        z_lo_b = z_hit[h_idx].copy()
        z_hi_b = z_prev[h_idx].copy()
        wx_h = wx_a[h_idx]
        yn_h = y_norm_a[h_idx]
        for _ in range(7):
            z_mid = 0.5 * (z_lo_b + z_hi_b)
            wy_m = (yn_h + z_mid) / RY
            s_m = prow_rock_sdf_clipped(wx_h, wy_m, z_mid)
            inside_m = s_m <= 0.0
            z_lo_b = np.where(inside_m, z_mid, z_lo_b)
            z_hi_b = np.where(inside_m, z_hi_b, z_mid)

        zh = z_lo_b
        wy_h = (yn_h + zh) / RY
        zg_h = terrace_elev_vec(wx_h, wy_h)
        # Exclude flat terrace-floor-only hits (keep strictly the 3D rock surface above each terrace!)
        r_sdf_only = prow_rock_sdf(wx_h, wy_h, zh)
        valid_h = (r_sdf_only <= 1.2) & (zh >= zg_h - 0.8)
        h_idx = h_idx[valid_h]
        wx_h, wy_h, zh, zg_h = wx_h[valid_h], wy_h[valid_h], zh[valid_h], zg_h[valid_h]

        # 2. EXACT 3D CENTRAL FINITE-DIFFERENCE GEOMETRIC NORMAL N_geom = normalize(grad F)!
        eps = 1.15
        gx = prow_rock_sdf(wx_h + eps, wy_h, zh) - prow_rock_sdf(wx_h - eps, wy_h, zh)
        gy = prow_rock_sdf(wx_h, wy_h + eps, zh) - prow_rock_sdf(wx_h, wy_h - eps, zh)
        gz = prow_rock_sdf(wx_h, wy_h, zh + eps) - prow_rock_sdf(wx_h, wy_h, zh - eps)
        inv_g = 1.0 / np.sqrt(gx * gx + gy * gy + gz * gz + 1e-8)
        Ng_x, Ng_y, Ng_z = gx * inv_g, gy * inv_g, gz * inv_g

        # 3. TRUE 14-STEP 3D RAY-MARCHED SELF-SHADOWING ALONG SUN_DIR!
        # Every projecting granite buttress rib, overhanging rock shelf & promenade cornice casts a REAL 3D shadow!
        sh_rock = np.ones(len(h_idx), dtype=np.float32)
        u_h = wx_h * cos_a + wy_h * sin_a
        v_h = wx_h * nx_v + wy_h * ny_v
        f_uh = np.clip((u_h - prow_base) / 498.0, 0.0, 1.0)
        z_top_h = E_L4 + 7.5 * f_uh
        d_below_top = np.maximum(0.0, z_top_h - zh)

        # Offset slightly outward along geometric normal to avoid self-intersection acne
        px0 = wx_h + Ng_x * 1.4
        py0 = wy_h + Ng_y * 1.4
        pz0 = zh + Ng_z * 1.4
        for s_k in range(1, 15):
            t_sh = 2.6 * s_k + 0.14 * s_k * s_k  # steps from 2.7u up to ~64u toward sun!
            sx_s = px0 + SUN_DIR[0] * t_sh
            sy_s = py0 + SUN_DIR[1] * t_sh
            sz_s = pz0 + SUN_DIR[2] * t_sh
            d_sdf = prow_rock_sdf(sx_s, sy_s, sz_s)
            # Soft penumbra factor k=4.5 -> razor-crisp mountain crag shadow edges with realistic penumbra!
            pen = np.clip(4.5 * d_sdf / max(1.0, t_sh) + 0.5, 0.0, 1.0)
            sh_rock = np.minimum(sh_rock, pen)

        # Plus real cantilevered overhang shadow cast directly beneath the prow's stone cornice & machicolations!
        cornice_sh = 1.0 - 0.62 * np.exp(-(((d_below_top - 16.0) / 7.5) ** 2))
        sh_rock *= cornice_sh

        # Ambient Occlusion in deep crag gullies & crevices (multi-tap 3D SDF AO!)
        ao_3d = np.ones(len(h_idx), dtype=np.float32)
        for ao_r, ao_w in [(4.5, 0.32), (12.0, 0.28), (24.0, 0.22)]:
            sd_ao = prow_rock_sdf(wx_h + Ng_x * ao_r, wy_h + Ng_y * ao_r, zh + Ng_z * ao_r)
            ao_3d -= np.clip((ao_r - sd_ao) / ao_r, 0.0, 1.0) * ao_w
        ao_3d = np.clip(ao_3d, 0.28, 1.0)

        # 4. 3D TRI-PLANAR PHOTOGRAPHIC GRANITE PBR TEXTURING (ZERO UV STRETCHING ON ANY FACET!)
        # Blend X-projected, Y-projected & Z-projected samples weighted by |Ng|^2!
        w_x = Ng_x * Ng_x
        w_y = Ng_y * Ng_y
        w_z = Ng_z * Ng_z
        w_sum = w_x + w_y + w_z + 1e-6
        w_x, w_y, w_z = w_x / w_sum, w_y / w_sum, w_z / w_sum

        tex_sc = 4.2
        alb_x, tnx_x, tny_x, ao_x = mat_granite.sample(wy_h * tex_sc, -zh * tex_sc)
        alb_y, tnx_y, tny_y, ao_y = mat_granite.sample(wx_h * tex_sc, -zh * tex_sc)
        alb_z, tnx_z, tny_z, ao_z = mat_granite.sample(wx_h * tex_sc, wy_h * tex_sc)

        alb_r = alb_x * w_x[:, None] + alb_y * w_y[:, None] + alb_z * w_z[:, None]
        tao_r = ao_x * w_x + ao_y * w_y + ao_z * w_z

        # Combine tri-planar photographic micro-normals into world 3D normal!
        n_rx = Ng_x + (tnx_y * w_y + tnx_z * w_z) * 0.58
        n_ry = Ng_y + (tnx_x * w_x + tny_z * w_z) * 0.58
        n_rz = Ng_z + (-tny_x * w_x - tny_y * w_y) * 0.58

        # Subtle macro Mount Mindolluin taupe-grey mineral variation & olive lichen tucked onto upward rock shelves!
        n_mac = sample_noise_bilinear(macro_noise, u_h * 0.85, zh * 0.95)
        alb_r *= (1.0 + n_mac * 0.11)[:, None]
        # Warm pale granite crest dust / weathering on upward-facing strata shelves!
        shelf_mask = smoothstep(0.32, 0.72, Ng_z)
        alb_r = alb_r * (1.0 - shelf_mask[:, None] * 0.24) + np.array([186.0, 178.0, 162.0], dtype=np.float32) * (shelf_mask[:, None] * 0.24)
        # Subtle alpine moss/lichen tucked into shadowed upward crevices
        lichen = smoothstep(0.20, 0.85, n_mac) * shelf_mask * (1.0 - smoothstep(0.45, 0.90, ao_3d)) * 0.34
        alb_r = alb_r * (1.0 - lichen[:, None]) + np.array([86.0, 92.0, 66.0], dtype=np.float32) * lichen[:, None]

        # Shade with Mount Mindolluin high-contrast cinematic granite lighting (warm golden sunlit facets vs cool slate clefts!)
        inv_nr = 1.0 / np.sqrt(n_rx * n_rx + n_ry * n_ry + n_rz * n_rz + 1e-8)
        ux, uy, uz = n_rx * inv_nr, n_ry * inv_nr, n_rz * inv_nr
        ndotl = ux * SUN_DIR[0] + uy * SUN_DIR[1] + uz * SUN_DIR[2]
        diff = np.maximum(0.0, (ndotl + 0.05) / 1.05) * sh_rock
        sky_f = np.clip(0.5 + 0.5 * uz, 0.0, 1.0)
        ao_tot = ao_3d * tao_r

        # Calibrated directly to mindolluin_ref_crop.jpg: sunlit warm taupe-ivory [202,192,174], shadowed cool charcoal-slate [52,55,62]!
        amb_r = (0.28 + 0.24 * sky_f) * ao_tot
        amb_g = (0.30 + 0.24 * sky_f) * ao_tot
        amb_b = (0.34 + 0.25 * sky_f) * ao_tot
        sun_r, sun_g, sun_b = 1.12 * diff, 1.04 * diff, 0.90 * diff
        rock_rgb = np.stack([
            alb_r[:, 0] * (amb_r + sun_r),
            alb_r[:, 1] * (amb_g + sun_g),
            alb_r[:, 2] * (amb_b + sun_b),
        ], axis=-1)

        # Crisp mineral ridge highlight along sharp sunlit granite crests (enhances crystalline rock readability!)
        crest_hi = smoothstep(0.65, 0.96, ao_3d) * np.maximum(0.0, ndotl) * sh_rock * 18.0
        rock_rgb[:, 0] += crest_hi * 1.08
        rock_rgb[:, 1] += crest_hi * 1.02
        rock_rgb[:, 2] += crest_hi * 0.90

        # 5. STEPPED DRESSED-LIMESTONE GONDORIAN MASONRY CROWN APRON BUILT DIRECTLY INTO THE LIVING ROCK!
        # Taller regal curved bastion masonry drum beneath the expanded circular Court of the Fountain rotunda!
        in_rot_zone = 1.0 - smoothstep(245.0, 275.0, u_h)
        apron_h = (18.5 + 8.5 * in_rot_zone) + (tri_ridge(u_h / 42.0 + 0.3) - 0.5) * 4.0 - np.clip(v_h - prow_hw_arr(np.minimum(u_h, prow_tip)), 0.0, 12.0) * 0.65
        is_masonry = 1.0 - smoothstep(apron_h - 3.2, apron_h + 2.8, d_below_top)
        if np.any(is_masonry > 0.01):
            alb_w, tnx_w, tny_w, tao_w = mat_white.sample(u_h * 4.5, d_below_top * 5.2)
            m_rgb = shade_pbr(
                alb_w, Ng_x + tnx_w * cos_a * 0.6, Ng_y + tnx_w * sin_a * 0.6, Ng_z - tny_w * 0.6,
                ao=tao_w * (0.75 + 0.25 * ao_3d), shadow=sh_rock * (1.0 - 0.36 * np.exp(-(((d_below_top - 10.5) / 3.2) ** 2))),
                spec_str=mat_white.spec, shininess=mat_white.shininess
            )
            rock_rgb = rock_rgb * (1.0 - is_masonry[:, None]) + m_rgb * is_masonry[:, None]

        # 6. Grounded contact AO + mossy scree patina right where the rock buttresses root into L3 / L2 / L1 terraces!
        h_gnd = np.maximum(0.0, zh - zg_h)
        foot_ao = 1.0 - smoothstep(0.0, 18.0, h_gnd)
        rock_rgb = rock_rgb * (1.0 - foot_ao[:, None] * 0.42) + np.array([48.0, 50.0, 44.0], dtype=np.float32) * (foot_ao[:, None] * 0.18)

        # Clean curved merge at Level 4 Citadel wall (r -> 196) & razor-smooth anti-aliased foot seam!
        r_h = np.hypot(wx_h, wy_h)
        back_fade = smoothstep(196.0, 206.0, r_h)
        foot_fade = smoothstep(-0.6, 1.4, zh - zg_h)
        rm_rgba[cy_idx[h_idx], cx_idx[h_idx], :3] = np.clip(rock_rgb, 0.0, 255.0)
        rm_rgba[cy_idx[h_idx], cx_idx[h_idx], 3] = 255.0 * back_fade * foot_fade

    # ==========================================================================
    # 2. TRUE 3D RAY-MARCHED GROUNDED CAST SHADOWS ONTO LEVEL 3, LEVEL 2 & LEVEL 1 TERRACES!
    # ==========================================================================
    # For candidate pixels that did NOT hit rock, solve exact intersection with local terrace floor z = z_ground(wx, wy)
    # and ray-march toward SUN_DIR into the SAME exact 3D rock solid F(p)!
    miss_idx = np.where(~hit)[0]
    if len(miss_idx):
        wx_m = wx_a[miss_idx]
        yn_m = y_norm_a[miss_idx]
        # Fixed-point iterate 4 times to get exact terrace elevation z_g at camera ray intersection!
        zg_m = np.full(len(miss_idx), E_L2, dtype=np.float32)
        for _ in range(4):
            wy_m = (yn_m + zg_m) / RY
            zg_m = terrace_elev_vec(wx_m, wy_m)
        wy_m = (yn_m + zg_m) / RY
        # Only cast shadows on Levels 1, 2 & 3 (below E_L4) near the prow footprint!
        u_m = wx_m * cos_a + wy_m * sin_a
        v_m = wx_m * nx_v + wy_m * ny_v
        sh_zone = (zg_m < E_L4 - 4.0) & (u_m >= 135.0) & (u_m <= 668.0) & (v_m >= -75.0) & (v_m <= 160.0)
        sz_i = np.where(sh_zone)[0]
        if len(sz_i):
            wxs, wys, zgs = wx_m[sz_i], wy_m[sz_i], zg_m[sz_i]
            # March 12 steps along SUN_DIR toward the prow rock volume!
            min_s = np.ones(len(sz_i), dtype=np.float32)
            for s_k in range(1, 13):
                t_g = 5.5 * s_k + 0.65 * s_k * s_k  # up to ~160u toward sun
                ds = prow_rock_sdf(wxs + SUN_DIR[0] * t_g, wys + SUN_DIR[1] * t_g, zgs + SUN_DIR[2] * t_g)
                pen = np.clip(2.8 * ds / max(4.0, t_g * 0.45) + 0.5, 0.0, 1.0)
                min_s = np.minimum(min_s, pen)
            # Plus soft tight ambient contact shadow right next to the rock base (3D proximity!)
            d_near = prow_rock_sdf(wxs, wys, zgs + 3.0)
            prox_ao = (1.0 - smoothstep(0.0, 16.0, d_near)) * 0.48
            sh_alpha = np.clip((1.0 - min_s) * 0.52 + prox_ao, 0.0, 0.62)
            # Only write shadow where significant
            has_sh = sh_alpha > 0.02
            if np.any(has_sh):
                pi = miss_idx[sz_i[has_sh]]
                rm_rgba[cy_idx[pi], cx_idx[pi], 0] = 20.0
                rm_rgba[cy_idx[pi], cx_idx[pi], 1] = 24.0
                rm_rgba[cy_idx[pi], cx_idx[pi], 2] = 34.0
                rm_rgba[cy_idx[pi], cx_idx[pi], 3] = sh_alpha[has_sh] * 255.0

    # Upsample clean 1.5x ray-marched rock + shadow buffer to 2x canvas for crisp promenade/parapet compositing!
    rm_im = Image.fromarray(np.uint8(np.clip(rm_rgba, 0, 255)), 'RGBA').resize((cw_hi, ch_hi), Image.Resampling.LANCZOS)
    arr = np.asarray(rm_im, dtype=np.float32)

    # ==========================================================================
    # 3. CONTINUOUS RIM GEOMETRY (CIRCULAR ROTUNDA EXPANSION + TAPERING SPINE)
    #    & 1:1 ALIGNED ARCHED MACHICOLATION CORBEL FRIEZE!
    # ==========================================================================
    def prow_elev_at(al):
        # Flat stately elevation across the Court of the Fountain rotunda, then gentle rise out to Prow tip!
        return E_L4 + 1.0 + max(0.0, (al - 256.0) / (prow_tip - 256.0)) * 4.2

    def build_rim_polyline(side_sgn):
        """Return dense (wx, wy, elev, al, ac) polyline along the circular rotunda rim & tapering spine
        starting cleanly at the Level 4 summit wall intersection (r = 202 -> phi = 1.66 rad)."""
        raw = []
        # 1. Circular rotunda expansion arc (from Level 4 wall miter phi=1.78 down to spine tangent phi=0.59)
        phi0, phi1 = 1.78, 0.59
        n_arc = 36
        for k in range(n_arc + 1):
            phi = phi0 + (phi1 - phi0) * (k / n_arc)
            al = cf_al + R_rot * math.cos(phi)
            ac = side_sgn * R_rot * math.sin(phi)
            raw.append((al, ac, prow_elev_at(al)))
        # 2. Smooth tapering spine straight out to prow_tip
        al_j = cf_al + R_rot * math.cos(phi1)
        n_sp = 64
        for k in range(1, n_sp + 1):
            al = al_j + (prow_tip - al_j) * (k / n_sp)
            ac = side_sgn * prow_hw_linear_scalar(al)
            raw.append((al, ac, prow_elev_at(al)))
        # Convert to world (wx, wy, el) + cumulative world arc length
        pts = []
        cum = 0.0
        for i, (al, ac, el) in enumerate(raw):
            wx = cos_a * al + nx_v * ac
            wy = sin_a * al + ny_v * ac
            if i > 0:
                cum += math.hypot(wx - pts[-1][0], wy - pts[-1][1])
            pts.append((wx, wy, el, cum, al, ac))
        return pts

    def sample_rim_at_s(pts, s_target, side_sgn):
        """Interpolate (wx, wy, el, onx, ony, tx, ty) at world arc-length s_target along rim."""
        s_cl = max(0.0, min(pts[-1][3], s_target))
        lo, hi = 0, len(pts) - 1
        while hi - lo > 1:
            mid = (lo + hi) >> 1
            if pts[mid][3] <= s_cl:
                lo = mid
            else:
                hi = mid
        p0, p1 = pts[lo], pts[hi]
        seg = max(1e-6, p1[3] - p0[3])
        f = (s_cl - p0[3]) / seg
        wx = p0[0] + (p1[0] - p0[0]) * f
        wy = p0[1] + (p1[1] - p0[1]) * f
        el = p0[2] + (p1[2] - p0[2]) * f
        # Smooth tangent from neighborhood
        pa = pts[max(0, lo - 1)]
        pb = pts[min(len(pts) - 1, hi + 1)]
        tdx, tdy = pb[0] - pa[0], pb[1] - pa[1]
        tl = max(1e-6, math.hypot(tdx, tdy))
        tx, ty = tdx / tl, tdy / tl
        # Outward normal: side_sgn > 0 (South) points to (-ty, tx); side_sgn < 0 (North) points to (ty, -tx)
        onx, ony = (-ty * side_sgn, tx * side_sgn)
        return wx, wy, el, onx, ony, tx, ty

    def w2p(wx, wy, el):
        return (ox_hi + wx * sc_hi, oy_hi + wy * RY * sc_hi - el * sc_hi)

    rim_south = build_rim_polyline(+1)
    rim_north = build_rim_polyline(-1)
    rim_pitch = 11.4  # Matches wall bay_w = 11.6 & Minas Tirith film battlements!

    # Sculpted 1:1 rhythmic arched machicolation corbel frieze curving around the southern circular
    # rotunda expansion AND all the way down the spine to the tip!
    im_p = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    dr = ImageDraw.Draw(im_p)
    total_s_south = rim_south[-1][3]
    n_corbels = max(6, int(round(total_s_south / rim_pitch)))
    corbel_step = total_s_south / n_corbels
    cor_line_pts = []
    for i in range(n_corbels + 1):
        wx, wy, el, onx, ony, tx, ty = sample_rim_at_s(rim_south, i * corbel_step, +1)
        cor_line_pts.append(w2p(wx, wy, el))
        if i < n_corbels:
            wxm, wym, elm, _, _, _, _ = sample_rim_at_s(rim_south, (i + 0.5) * corbel_step, +1)
            cp = w2p(wxm, wym, elm)
            # Deep arched shadow recess + compact stepped limestone corbel bracket (exact film rhythm!)
            dr.ellipse((cp[0] - 3.1 * sc_hi, cp[1] + 2.2 * sc_hi, cp[0] + 3.1 * sc_hi, cp[1] + 9.4 * sc_hi), fill=(24, 28, 34, 228))
            dr.rectangle((cp[0] - 4.4 * sc_hi, cp[1] + 0.6 * sc_hi, cp[0] - 1.6 * sc_hi, cp[1] + 9.6 * sc_hi), fill=(204, 200, 190, 245))
            dr.line([(cp[0] - 1.6 * sc_hi, cp[1] + 0.6 * sc_hi), (cp[0] - 1.6 * sc_hi, cp[1] + 9.6 * sc_hi)], fill=(246, 240, 226, 215), width=max(1, SS))
    cor_line_pts.append(tTip)
    dr.line(cor_line_pts, fill=(84, 88, 92, 245), width=int(4.4 * sc_hi))
    dr.line([(p[0], p[1] - 1.8 * SS) for p in cor_line_pts], fill=(246, 240, 226, 250), width=int(2.4 * sc_hi))
    arr = np.asarray(im_p, dtype=np.float32)

    # ==========================================================================
    # 4. UNIFIED CIRCULAR ROTUNDA + SPINE FLAGSTONE DECK + REALISTIC COURT OF THE FOUNTAIN!
    # ==========================================================================
    # Build smooth unified deck polygon expanding into the R_rot=76 circular plaza around cf_al=194!
    deck_north = [prow_pt(prow_base, -54.0, E_L4 + 1.0)]
    for al_s in np.linspace(124.0, 272.0, 48):
        deck_north.append(prow_pt(float(al_s), -prow_hw_scalar(float(al_s)), prow_elev_at(float(al_s))))
    deck_north.append(prow_pt(prow_tip, -prow_hw_linear_scalar(prow_tip), prow_elev_at(prow_tip)))

    deck_south = [prow_pt(prow_tip, prow_hw_linear_scalar(prow_tip), prow_elev_at(prow_tip))]
    for al_s in np.linspace(272.0, 124.0, 48):
        deck_south.append(prow_pt(float(al_s), prow_hw_scalar(float(al_s)), prow_elev_at(float(al_s))))
    deck_south.append(prow_pt(prow_base, 54.0, E_L4 + 1.0))

    deck_poly = deck_north + [tTip] + deck_south
    composite_pbr_poly(
        arr, deck_poly, mat_pave, N_geom=(0.04, 0.02, 1.0), T_u=(cos_a, sin_a, 0.0), T_v=(nx_v, ny_v, 0.0),
        uv_fn=lambda xx, yy: (
            ((xx - ox_hi) / sc_hi * cos_a + (yy + (E_L4 + 1.0) * sc_hi - oy_hi) / (RY * sc_hi) * sin_a) * 4.5,
            ((xx - ox_hi) / sc_hi * nx_v + (yy + (E_L4 + 1.0) * sc_hi - oy_hi) / (RY * sc_hi) * ny_v) * 4.5
        ),
        ao_mul=1.04, aa_blur=0.35
    )

    # Central marble ceremonial runner leading from the rotunda out to the Prow tip beacon
    cL0, cR0 = prow_pt(cf_al + 44.0, -14.0, prow_elev_at(cf_al + 44.0)), prow_pt(cf_al + 44.0, 14.0, prow_elev_at(cf_al + 44.0))
    cL1, cR1 = prow_pt(prow_tip - 10.0, -4.0, prow_elev_at(prow_tip - 10.0)), prow_pt(prow_tip - 10.0, 4.0, prow_elev_at(prow_tip - 10.0))
    composite_pbr_poly(
        arr, [cL0, cL1, cR1, cR0], mat_marble, N_geom=(0.04, 0.02, 1.0), T_u=(cos_a, sin_a, 0.0), T_v=(nx_v, ny_v, 0.0),
        uv_fn=lambda xx, yy: (xx / sc_hi * 4.0, yy / sc_hi * 4.0), ao_mul=1.05, aa_blur=0.3
    )

    # ---- PALATIAL EXPANDED CIRCULAR COURT OF THE FOUNTAIN PLAZA (R_rot=76, R_garden=46) ----
    # Radial concentric weathered white-marble courtyard pavement surrounding the realistic garden!
    cf_el = prow_elev_at(cf_al)
    cx_f, cy_f = prow_pt(cf_al, 0.0, cf_el)
    r_plaza_in = R_rot - 4.0
    rx_p, ry_p = r_plaza_in * sc_hi, r_plaza_in * RY * sc_hi
    plaza_m = Image.new('L', (cw_hi, ch_hi), 0)
    ImageDraw.Draw(plaza_m).ellipse((cx_f - rx_p, cy_f - ry_p, cx_f + rx_p, cy_f + ry_p), fill=255)
    plaza_m = plaza_m.filter(ImageFilter.GaussianBlur(radius=0.5))
    pm = np.asarray(plaza_m, dtype=np.float32) / 255.0
    ys_p, xs_p = np.where(pm > 0.01)
    if len(ys_p):
        dx_p = (xs_p - cx_f) / sc_hi
        dy_p = (ys_p - cy_f) / (RY * sc_hi)
        r_p = np.hypot(dx_p, dy_p)
        ang_p = np.arctan2(dy_p, dx_p)
        # Concentric radial stone paving blocks with real mat_pave/mat_marble texture & weathered seams
        alb_m, tnx_m, tny_m, tao_m = mat_pave.sample(dx_p * 4.6 + 240.0, dy_p * 4.6 + 240.0)
        alb_mb, _, _, _ = mat_marble.sample(dx_p * 3.8 + 110.0, dy_p * 3.8 + 110.0)
        alb_pl = alb_m * 0.58 + alb_mb * 0.42
        ring_idx = np.floor(r_p / 8.5)
        ring_f = np.mod(r_p / 8.5, 1.0)
        n_rad_blocks = np.maximum(12.0, np.round((r_p + 6.0) * 0.55))
        rad_f = np.mod((ang_p + math.pi) / (2.0 * math.pi) * n_rad_blocks + ring_idx * 0.5, 1.0)
        seam_r = smoothstep(0.0, 0.08, ring_f) * smoothstep(0.0, 0.08, 1.0 - ring_f)
        seam_a = smoothstep(0.0, 0.06, rad_f) * smoothstep(0.0, 0.06, 1.0 - rad_f)
        seam = np.minimum(seam_r, seam_a)
        # Subtle warm/cool per-stone-block variation so radial paving feels hand-laid!
        blk_hash = np.sin(ring_idx * 17.3 + np.floor((ang_p + math.pi) / (2.0 * math.pi) * n_rad_blocks) * 43.7)
        blk_var = 0.965 + 0.045 * blk_hash
        # Subtle decorative outer inlaid marble band at r=64..68
        inlay = smoothstep(63.0, 64.2, r_p) * (1.0 - smoothstep(67.2, 68.4, r_p))
        alb_pl = alb_pl * blk_var[:, None] * (0.82 + 0.18 * seam)[:, None] * (1.0 - inlay[:, None] * 0.14)
        p_col = shade_pbr(alb_pl, tnx_m * 0.45, tny_m * 0.45, np.ones_like(tnx_m),
                          ao=tao_m * (0.94 + 0.06 * seam), shadow=np.ones_like(tnx_m),
                          spec_str=0.11, shininess=18.0)
        arr[ys_p, xs_p] = alpha_over_arr(arr[ys_p, xs_p], np.clip(p_col, 0, 255), pm[ys_p, xs_p, None])

    # ---- PHOTOREALISTIC COURTYARD GRASS LAWN (sampled from real meadow grass photo!) ----
    r_garden_w = 45.5
    rx_g, ry_g = r_garden_w * sc_hi, r_garden_w * RY * sc_hi
    pel_grass_im = Image.open(RAW_DIR / 'pelennor-ground-materials.jpg').convert('RGB')
    pel_grass_crop = pel_grass_im.crop((8, 8, pel_grass_im.width // 2 - 8, pel_grass_im.height - 8))
    grass_arr = np.asarray(pel_grass_crop, dtype=np.float32)
    gh_tex, gw_tex = grass_arr.shape[:2]

    # Soft cast drop-shadow from the raised marble garden curb onto the outer plaza (shifted ESE!)
    curb_sh_m = Image.new('L', (cw_hi, ch_hi), 0)
    sh_ox_c, sh_oy_c = 3.2 * sc_hi, 2.2 * sc_hi
    ImageDraw.Draw(curb_sh_m).ellipse(
        (cx_f - (r_garden_w + 3.6) * sc_hi + sh_ox_c, cy_f - (r_garden_w + 3.6) * RY * sc_hi + sh_oy_c,
         cx_f + (r_garden_w + 3.6) * sc_hi + sh_ox_c, cy_f + (r_garden_w + 3.6) * RY * sc_hi + sh_oy_c),
        fill=140
    )
    curb_sh_m = curb_sh_m.filter(ImageFilter.GaussianBlur(radius=1.8 * sc_hi))
    csm = np.asarray(curb_sh_m, dtype=np.float32) / 255.0
    ys_cs, xs_cs = np.where((csm > 0.01) & (arr[:, :, 3] > 30))
    if len(ys_cs):
        k_cs = 1.0 - csm[ys_cs, xs_cs] * 0.40
        arr[ys_cs, xs_cs, 0] *= k_cs * 0.96
        arr[ys_cs, xs_cs, 1] *= k_cs * 0.98
        arr[ys_cs, xs_cs, 2] *= np.minimum(1.0, k_cs * 1.04)

    lawn_m = Image.new('L', (cw_hi, ch_hi), 0)
    ImageDraw.Draw(lawn_m).ellipse((cx_f - rx_g, cy_f - ry_g, cx_f + rx_g, cy_f + ry_g), fill=255)
    lawn_m = lawn_m.filter(ImageFilter.GaussianBlur(radius=0.55))
    lm = np.asarray(lawn_m, dtype=np.float32) / 255.0
    ys_l, xs_l = np.where(lm > 0.01)
    if len(ys_l):
        dx_l = (xs_l - cx_f) / sc_hi
        dy_l = (ys_l - cy_f) / (RY * sc_hi)
        r_l = np.hypot(dx_l, dy_l)
        # Sample real photographic grass blades seamlessly at crisp courtyard scale!
        ux_g = np.mod((dx_l * 7.2 + 310.0), gw_tex - 1).astype(np.int32)
        vy_g = np.mod((dy_l * 7.2 + 240.0), gh_tex - 1).astype(np.int32)
        g_raw = grass_arr[vy_g, ux_g]
        # Grade sunlit Pelennor meadow grass gently toward lush watered Gondorian royal courtyard turf
        g_lum = 0.299 * g_raw[:, 0] + 0.587 * g_raw[:, 1] + 0.114 * g_raw[:, 2]
        g_col = np.stack([
            g_raw[:, 0] * 0.64 + g_lum * 0.06,
            g_raw[:, 1] * 0.88 + g_lum * 0.12,
            g_raw[:, 2] * 0.72 + g_lum * 0.06,
        ], axis=-1)
        # Natural macro organic turf variation + WNW sunlight + realistic recessed inner curb AO shadow
        n_l = sample_noise_bilinear(macro_noise, dx_l * 5.2, dy_l * 5.2)
        sun_l = 0.86 + 0.24 * np.clip((-dx_l * 0.72 - dy_l * 0.65) / r_garden_w * 0.5 + 0.5, 0.0, 1.0)
        # Deeper shadow on the NW inner curb edge (cast SE into the grass!) + gentle AO around full rim
        nw_edge = np.clip((-dx_l * 0.75 - dy_l * 0.66) / np.maximum(1.0, r_l), 0.0, 1.0)
        curb_ao = (1.0 - 0.34 * smoothstep(r_garden_w * 0.78, r_garden_w, r_l)) * (1.0 - 0.28 * nw_edge * smoothstep(r_garden_w * 0.68, r_garden_w * 0.96, r_l))
        # Subtle shadow cast across grass around the central fountain rim
        fnt_ao = 1.0 - 0.30 * (1.0 - smoothstep(18.5, 24.5, r_l))
        g_col = g_col * ((1.0 + n_l * 0.14) * sun_l * curb_ao * fnt_ao)[:, None]
        arr[ys_l, xs_l] = alpha_over_arr(arr[ys_l, xs_l], np.clip(g_col, 0, 255), lm[ys_l, xs_l, None] * 0.98)

    # ---- WEATHERED CARVED WHITE-MARBLE CROSS WALKWAYS (+) WITH STONE PAVER JOINTS & GRASS SHADOWS ----
    w_hw = 5.0
    for is_along in (True, False):
        if is_along:
            walk_pts = [
                prow_pt(cf_al - r_garden_w, -w_hw, cf_el),
                prow_pt(cf_al + r_garden_w, -w_hw, cf_el),
                prow_pt(cf_al + r_garden_w,  w_hw, cf_el),
                prow_pt(cf_al - r_garden_w,  w_hw, cf_el),
            ]
        else:
            walk_pts = [
                prow_pt(cf_al - w_hw, -r_garden_w, cf_el),
                prow_pt(cf_al + w_hw, -r_garden_w, cf_el),
                prow_pt(cf_al + w_hw,  r_garden_w, cf_el),
                prow_pt(cf_al - w_hw,  r_garden_w, cf_el),
            ]
        # Subtle raised-stone contact shadow onto adjacent grass
        sh_w_pts = [(p[0] + 1.4 * sc_hi, p[1] + 1.1 * sc_hi) for p in walk_pts]
        sh_wm = Image.new('L', (cw_hi, ch_hi), 0)
        ImageDraw.Draw(sh_wm).polygon(sh_w_pts, fill=95)
        sh_wm = sh_wm.filter(ImageFilter.GaussianBlur(radius=0.8 * sc_hi))
        swm = np.asarray(sh_wm, dtype=np.float32) / 255.0
        ys_ws, xs_ws = np.where(swm > 0.01)
        if len(ys_ws):
            arr[ys_ws, xs_ws, :3] *= (1.0 - swm[ys_ws, xs_ws] * 0.34)[:, None]
        composite_pbr_poly(
            arr, walk_pts, mat_marble, N_geom=(0.06, 0.03, 0.99), T_u=(cos_a, sin_a, 0.0), T_v=(nx_v, ny_v, 0.0),
            uv_fn=lambda xx, yy: (xx / sc_hi * 4.2, yy / sc_hi * 4.2), ao_mul=1.04, aa_blur=0.28
        )
    # Crisp carved mortar block joints & curb edge lines along the marble cross arms
    im_cf = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    dr_cf = ImageDraw.Draw(im_cf)
    for d_arm in np.arange(-r_garden_w + 5.0, r_garden_w, 7.2):
        if abs(d_arm) < 19.5:
            continue
        dr_cf.line([prow_pt(cf_al + d_arm, -w_hw, cf_el), prow_pt(cf_al + d_arm, w_hw, cf_el)],
                   fill=(116, 114, 108, 130), width=max(1, int(0.8 * sc_hi)))
        dr_cf.line([prow_pt(cf_al - w_hw, d_arm, cf_el), prow_pt(cf_al + w_hw, d_arm, cf_el)],
                   fill=(116, 114, 108, 130), width=max(1, int(0.8 * sc_hi)))
    for sgn_e in (-1, 1):
        dr_cf.line([prow_pt(cf_al - r_garden_w, sgn_e * w_hw, cf_el), prow_pt(cf_al + r_garden_w, sgn_e * w_hw, cf_el)],
                   fill=(96, 98, 94, 175), width=max(1, int(1.0 * sc_hi)))
        dr_cf.line([prow_pt(cf_al + sgn_e * w_hw, -r_garden_w, cf_el), prow_pt(cf_al + sgn_e * w_hw, r_garden_w, cf_el)],
                   fill=(96, 98, 94, 175), width=max(1, int(1.0 * sc_hi)))
    arr = np.asarray(im_cf, dtype=np.float32)

    # ---- 3D CARVED SEGMENTED MARBLE GARDEN CURB RING (r = 45.2 .. 49.4) ----
    curb_m = Image.new('L', (cw_hi, ch_hi), 0)
    dr_cm = ImageDraw.Draw(curb_m)
    dr_cm.ellipse((cx_f - (r_garden_w + 3.6) * sc_hi, cy_f - (r_garden_w + 3.6) * RY * sc_hi,
                   cx_f + (r_garden_w + 3.6) * sc_hi, cy_f + (r_garden_w + 3.6) * RY * sc_hi), fill=255)
    dr_cm.ellipse((cx_f - (r_garden_w - 0.4) * sc_hi, cy_f - (r_garden_w - 0.4) * RY * sc_hi,
                   cx_f + (r_garden_w - 0.4) * sc_hi, cy_f + (r_garden_w - 0.4) * RY * sc_hi), fill=0)
    curb_m = curb_m.filter(ImageFilter.GaussianBlur(radius=0.4))
    cm = np.asarray(curb_m, dtype=np.float32) / 255.0
    ys_c, xs_c = np.where(cm > 0.01)
    if len(ys_c):
        dx_c = (xs_c - cx_f) / sc_hi
        dy_c = (ys_c - cy_f) / (RY * sc_hi)
        r_c = np.hypot(dx_c, dy_c)
        a_c = np.arctan2(dy_c, dx_c)
        alb_cb, tnx_cb, tny_cb, tao_cb = mat_marble.sample(dx_c * 4.5 + 80.0, dy_c * 4.5 + 80.0)
        cf_j = np.mod((a_c + math.pi) / (2.0 * math.pi) * 32.0, 1.0)
        cb_seam = smoothstep(0.0, 0.07, cf_j) * smoothstep(0.0, 0.07, 1.0 - cf_j)
        # Beveled coping normal tilts outward at outer edge and inward at inner edge
        t_rad = np.clip((r_c - (r_garden_w - 0.4)) / 4.0, 0.0, 1.0)
        bevel = (t_rad - 0.5) * 0.9
        nx_cb = np.cos(a_c) * bevel + tnx_cb * 0.35
        ny_cb = np.sin(a_c) * bevel + tny_cb * 0.35
        cb_col = shade_pbr(alb_cb * (0.86 + 0.14 * cb_seam)[:, None], nx_cb, ny_cb, np.full_like(nx_cb, 0.92),
                           ao=tao_cb * (0.90 + 0.10 * cb_seam), shadow=np.ones_like(nx_cb),
                           spec_str=0.16, shininess=22.0)
        arr[ys_c, xs_c] = alpha_over_arr(arr[ys_c, xs_c], np.clip(cb_col, 0, 255), cm[ys_c, xs_c, None])

    # ---- SCULPTED MULTI-TIER MARBLE FOUNTAIN POOL & CENTRAL WHITE TREE PLANTER ISLAND ----
    # Outer fountain basin coping (r=14.6..20.4), reflective azure water (r=6.8..14.6), central stone & loam island (r<=6.8)
    fnt_r_out, fnt_r_wat, fnt_r_isl = 20.4, 14.6, 6.8
    fnt_m = Image.new('L', (cw_hi, ch_hi), 0)
    ImageDraw.Draw(fnt_m).ellipse((cx_f - fnt_r_out * sc_hi, cy_f - fnt_r_out * RY * sc_hi,
                                   cx_f + fnt_r_out * sc_hi, cy_f + fnt_r_out * RY * sc_hi), fill=255)
    fnt_m = fnt_m.filter(ImageFilter.GaussianBlur(radius=0.45))
    fm = np.asarray(fnt_m, dtype=np.float32) / 255.0
    ys_f, xs_f = np.where(fm > 0.01)
    if len(ys_f):
        dx_f = (xs_f - cx_f) / sc_hi
        dy_f = (ys_f - cy_f) / (RY * sc_hi)
        r_f = np.hypot(dx_f, dy_f)
        a_f = np.arctan2(dy_f, dx_f)
        alb_fn, tnx_fn, tny_fn, tao_fn = mat_marble.sample(dx_f * 5.0 + 180.0, dy_f * 5.0 + 180.0)
        # 1. Sculpted marble basin coping wall (r = 14.6 .. 20.4)
        fj = np.mod((a_f + math.pi) / (2.0 * math.pi) * 20.0, 1.0)
        f_seam = smoothstep(0.0, 0.08, fj) * smoothstep(0.0, 0.08, 1.0 - fj)
        t_rim = np.clip((r_f - fnt_r_wat) / (fnt_r_out - fnt_r_wat), 0.0, 1.0)
        bev_f = (t_rim - 0.5) * 1.15
        rim_col = shade_pbr(alb_fn * (0.88 + 0.12 * f_seam)[:, None],
                            np.cos(a_f) * bev_f + tnx_fn * 0.3, np.sin(a_f) * bev_f + tny_fn * 0.3,
                            np.full_like(r_f, 0.90), ao=tao_fn * (0.90 + 0.10 * f_seam),
                            shadow=np.ones_like(r_f), spec_str=0.18, shininess=24.0)
        # 2. Reflective slate-turquoise fountain water with subtle concentric ripples & caustic glints!
        rip = np.sin(r_f * 2.1 + a_f * 2.0) * 0.5 + np.cos(r_f * 3.8 - a_f * 3.0) * 0.35
        wat_sh = 0.72 + 0.28 * smoothstep(fnt_r_isl, fnt_r_wat - 1.5, r_f) * (1.0 - 0.45 * smoothstep(fnt_r_wat - 2.6, fnt_r_wat, r_f))
        nw_wsh = 1.0 - 0.36 * np.clip((-dx_f * 0.75 - dy_f * 0.65) / np.maximum(1.0, r_f), 0.0, 1.0) * smoothstep(fnt_r_wat - 4.2, fnt_r_wat, r_f)
        glint = np.clip((dx_f * 0.55 + dy_f * 0.45) / fnt_r_wat + 0.25 + rip * 0.35, 0.0, 1.0) ** 3.2
        wat_col = np.stack([
            (46.0 + 34.0 * rip * 0.22 + 120.0 * glint) * wat_sh * nw_wsh,
            (108.0 + 38.0 * rip * 0.22 + 115.0 * glint) * wat_sh * nw_wsh,
            (126.0 + 32.0 * rip * 0.22 + 105.0 * glint) * wat_sh * nw_wsh,
        ], axis=-1)
        # 3. Central carved marble & dark mossy-loam tree planter island (r <= 6.8) for White Tree roots!
        isl_rim = smoothstep(fnt_r_isl - 2.1, fnt_r_isl - 0.8, r_f)
        n_soil = sample_noise_bilinear(macro_noise, dx_f * 9.0, dy_f * 9.0)
        soil_col = np.stack([
            78.0 + n_soil * 18.0,
            82.0 + n_soil * 16.0,
            58.0 + n_soil * 12.0,
        ], axis=-1) * (0.78 + 0.22 * (1.0 - smoothstep(0.0, fnt_r_isl - 1.5, r_f)))[:, None]
        isl_stone = shade_pbr(alb_fn, np.cos(a_f) * 0.45, np.sin(a_f) * 0.45, np.full_like(r_f, 0.90),
                              ao=tao_fn, shadow=np.ones_like(r_f), spec_str=0.14, shininess=18.0)
        isl_col = soil_col * (1.0 - isl_rim[:, None]) + isl_stone * isl_rim[:, None]

        # Blend cleanly across basin zones
        w_wat = 1.0 - smoothstep(fnt_r_wat - 0.6, fnt_r_wat + 0.4, r_f)
        w_isl = 1.0 - smoothstep(fnt_r_isl - 0.5, fnt_r_isl + 0.5, r_f)
        fnt_rgb = rim_col * (1.0 - w_wat[:, None]) + wat_col * w_wat[:, None]
        fnt_rgb = fnt_rgb * (1.0 - w_isl[:, None]) + isl_col * w_isl[:, None]
        arr[ys_f, xs_f] = alpha_over_arr(arr[ys_f, xs_f], np.clip(fnt_rgb, 0, 255), fm[ys_f, xs_f, None])

    # ==========================================================================
    # 5. UNIFIED FINE MINAS TIRITH SCALLOPED PARAPET WRAPPING AROUND THE CIRCULAR
    #    EXPANSION AND DOWN BOTH SIDES OF THE SPINE!
    # ==========================================================================
    def draw_rim_parapet(rim_pts, side_sgn):
        thick = 6.2
        sill_h, mer_h = 4.6, 5.8
        total_s = rim_pts[-1][3]
        n_bays = max(6, int(round(total_s / rim_pitch)))
        ds_bay = total_s / n_bays
        mer_frac = 0.77  # Tightly pitched Gondorian scalloped frieze matching reference!
        sub_m = 8

        def mer_el_off(t_u):
            u_c = abs(2.0 * t_u - 1.0)
            arch = math.pow(max(0.0, 1.0 - math.pow(u_c, 1.65)), 0.62)
            return mer_h * 0.20 + (mer_h * 0.80 + 0.6) * arch

        # 5A. Continuous solid white-stone parapet sill breastwork along entire curved + straight rim
        sill_steps = max(24, n_bays)
        for i in range(sill_steps):
            s0 = total_s * (i / sill_steps)
            s1 = total_s * ((i + 1) / sill_steps)
            wx0, wy0, el0, onx0, ony0, tx0, ty0 = sample_rim_at_s(rim_pts, s0, side_sgn)
            wx1, wy1, el1, onx1, ony1, tx1, ty1 = sample_rim_at_s(rim_pts, s1, side_sgn)
            onx, ony = 0.5 * (onx0 + onx1), 0.5 * (ony0 + ony1)
            tx, ty = 0.5 * (tx0 + tx1), 0.5 * (ty0 + ty1)
            # Outer or inner vertical face depending on camera facing
            if side_sgn > 0:
                vf = [w2p(wx0, wy0, el0 + sill_h), w2p(wx1, wy1, el1 + sill_h), w2p(wx1, wy1, el1), w2p(wx0, wy0, el0)]
                nv = (onx, ony, 0.05)
            else:
                ix0, iy0 = wx0 - onx0 * thick, wy0 - ony0 * thick
                ix1, iy1 = wx1 - onx1 * thick, wy1 - ony1 * thick
                vf = [w2p(ix0, iy0, el0 + sill_h), w2p(ix1, iy1, el1 + sill_h), w2p(ix1, iy1, el1), w2p(ix0, iy0, el0)]
                nv = (-onx, -ony, 0.06)
            composite_pbr_poly(arr, vf, mat_white, N_geom=nv, T_u=(tx, ty, 0.0), T_v=(0.0, 0.0, -1.0),
                               uv_fn=lambda xx, yy: (xx / sc_hi * 4.5, yy / sc_hi * 5.0), ao_mul=0.96, aa_blur=0.20)
            # Top sill coping cap
            top_q = [w2p(wx0, wy0, el0 + sill_h), w2p(wx1, wy1, el1 + sill_h),
                     w2p(wx1 - onx1 * thick, wy1 - ony1 * thick, el1 + sill_h),
                     w2p(wx0 - onx0 * thick, wy0 - ony0 * thick, el0 + sill_h)]
            composite_pbr_poly(arr, top_q, mat_marble, N_geom=(0.06, 0.03, 0.99), T_u=(tx, ty, 0.0), T_v=(onx, ony, 0.0),
                               uv_fn=lambda xx, yy: (xx / sc_hi * 4.0, yy / sc_hi * 4.0), ao_mul=1.05, aa_blur=0.20)

        # 5B. Fine tightly-spaced Gondorian scalloped merlon teeth sorted back-to-front in screen Y!
        bays = []
        for i in range(n_bays):
            sb0 = i * ds_bay
            sb1 = sb0 + ds_bay
            sm0 = sb0 + ds_bay * (1.0 - mer_frac) * 0.5
            sm1 = sb1 - ds_bay * (1.0 - mer_frac) * 0.5
            _, wym, _, _, _, _, _ = sample_rim_at_s(rim_pts, 0.5 * (sm0 + sm1), side_sgn)
            bays.append((wym, sm0, sm1))
        bays.sort(key=lambda t: t[0])

        for _, sm0, sm1 in bays:
            wxm, wym, elm, onxm, onym, txm, tym = sample_rim_at_s(rim_pts, 0.5 * (sm0 + sm1), side_sgn)

            def m_pt(t_u, is_inner=False, is_base=False):
                sk = sm0 + (sm1 - sm0) * t_u
                wxk, wyk, elk, onxk, onyk, _, _ = sample_rim_at_s(rim_pts, sk, side_sgn)
                if is_inner:
                    wxk -= onxk * thick
                    wyk -= onyk * thick
                eh = elk + sill_h - 0.3 if is_base else elk + sill_h + mer_el_off(t_u)
                return w2p(wxk, wyk, eh)

            # Vertical front/inner scalloped stone face
            is_in_face = (side_sgn < 0)
            top_f = [m_pt(k / sub_m, is_inner=is_in_face, is_base=False) for k in range(sub_m + 1)]
            bot_f = [m_pt(k / sub_m, is_inner=is_in_face, is_base=True) for k in range(sub_m, -1, -1)]
            nv_m = (-onxm, -onym, 0.06) if is_in_face else (onxm, onym, 0.06)
            composite_pbr_poly(arr, top_f + bot_f, mat_white, N_geom=nv_m, T_u=(txm, tym, 0.0), T_v=(0.0, 0.0, -1.0),
                               uv_fn=lambda xx, yy: (xx / sc_hi * 4.5, yy / sc_hi * 5.0), ao_mul=0.96, aa_blur=0.20)

            # Curved sunlit marble coping cap rolling over each scalloped merlon crown!
            for k in range(sub_m):
                t0, t1 = k / sub_m, (k + 1) / sub_m
                tm = 0.5 * (t0 + t1)
                quad = [m_pt(t0, False, False), m_pt(t1, False, False),
                        m_pt(t1, True, False), m_pt(t0, True, False)]
                sl_t = (2.0 * tm - 1.0) * 0.52
                n_cap = (0.06 + txm * sl_t, 0.03 + tym * sl_t, max(0.58, math.sqrt(max(0.1, 1.0 - sl_t * sl_t))))
                composite_pbr_poly(arr, quad, mat_marble, N_geom=n_cap, T_u=(txm, tym, 0.0), T_v=(onxm, onym, 0.0),
                                   uv_fn=lambda xx, yy: (xx / sc_hi * 4.0, yy / sc_hi * 4.0), ao_mul=1.08, aa_blur=0.18)

    draw_rim_parapet(rim_north, -1)
    draw_rim_parapet(rim_south, +1)

    # Sculpted stone prow-tip finial plinth & Gondorian golden beacon brazier!
    p_tip_b = prow_pt(prow_tip + 10, 0, E_L4 + 6)
    p_tip_t = prow_pt(prow_tip + 10, 0, E_L4 + 20)
    tip_w = 8.0 * sc_hi
    composite_pbr_poly(arr, [(p_tip_t[0] - tip_w, p_tip_t[1]), (p_tip_t[0], p_tip_t[1] + 4 * sc_hi),
                             (p_tip_b[0], p_tip_b[1] + 4 * sc_hi), (p_tip_b[0] - tip_w, p_tip_b[1])],
                       mat_white, N_geom=(-0.55, 0.82, 0.05), T_u=(1.0, 0.0, 0.0), T_v=(0.0, 0.0, -1.0),
                       uv_fn=lambda xx, yy: (xx / sc_hi * 4.5, yy / sc_hi * 5.0), ao_mul=0.92, aa_blur=0.2)
    composite_pbr_poly(arr, [(p_tip_t[0], p_tip_t[1] + 4 * sc_hi), (p_tip_t[0] + tip_w, p_tip_t[1]),
                             (p_tip_b[0] + tip_w, p_tip_b[1]), (p_tip_b[0], p_tip_b[1] + 4 * sc_hi)],
                       mat_white, N_geom=(0.82, 0.55, 0.05), T_u=(1.0, 0.0, 0.0), T_v=(0.0, 0.0, -1.0),
                       uv_fn=lambda xx, yy: (xx / sc_hi * 4.5, yy / sc_hi * 5.0), ao_mul=0.98, aa_blur=0.2)
    composite_pbr_poly(arr, [(p_tip_t[0], p_tip_t[1] - 4 * sc_hi), (p_tip_t[0] + tip_w, p_tip_t[1]),
                             (p_tip_t[0], p_tip_t[1] + 4 * sc_hi), (p_tip_t[0] - tip_w, p_tip_t[1])],
                       mat_marble, N_geom=(0.06, 0.03, 0.99), T_u=(1.0, 0.0, 0.0), T_v=(0.0, 1.0, 0.0),
                       uv_fn=lambda xx, yy: (xx / sc_hi * 4.0, yy / sc_hi * 4.0), ao_mul=1.08, aa_blur=0.2)
    im_hi = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    dr_t = ImageDraw.Draw(im_hi)
    dr_t.polygon([(p_tip_t[0] - 4.5 * sc_hi, p_tip_t[1]), (p_tip_t[0] + 4.5 * sc_hi, p_tip_t[1]),
                  (p_tip_t[0] + 6.5 * sc_hi, p_tip_t[1] - 5.5 * sc_hi), (p_tip_t[0] - 6.5 * sc_hi, p_tip_t[1] - 5.5 * sc_hi)],
                 fill=(38, 40, 46, 255), outline=(92, 96, 104, 220))
    dr_t.polygon([(p_tip_t[0] - 3.6 * sc_hi, p_tip_t[1] - 5.2 * sc_hi), (p_tip_t[0], p_tip_t[1] - 13.5 * sc_hi),
                  (p_tip_t[0] + 3.6 * sc_hi, p_tip_t[1] - 5.2 * sc_hi)], fill=(255, 198, 72, 245))
    dr_t.polygon([(p_tip_t[0] - 1.8 * sc_hi, p_tip_t[1] - 5.2 * sc_hi), (p_tip_t[0], p_tip_t[1] - 10.5 * sc_hi),
                  (p_tip_t[0] + 1.8 * sc_hi, p_tip_t[1] - 5.2 * sc_hi)], fill=(255, 246, 202, 250))

    im_lo = im_hi.resize((cw_lo, ch_lo), Image.Resampling.LANCZOS)
    full = Image.new('RGBA', (BW, BH), (0, 0, 0, 0))
    full.paste(im_lo, (crop_x0, crop_y0))
    # Tight-crop mt_prow.png to its non-transparent bbox (eliminates ~93% empty alpha pixels for 15x faster rendering!)
    alpha_p = np.asarray(full)[:, :, 3]
    ys_p, xs_p = np.where(alpha_p > 2)
    tx0, ty0 = max(0, int(xs_p.min()) - 2), max(0, int(ys_p.min()) - 2)
    tx1, ty1 = min(BW, int(xs_p.max()) + 3), min(BH, int(ys_p.max()) + 3)
    prow_crop = full.crop((tx0, ty0, tx1, ty1))
    prow_crop.save(GAME_DIR / 'mt_prow.png', optimize=True)
    prow_meta = {
        'wx': round(tx0 / SC - OX / SC, 2),
        'wy': round(ty0 / SC - OY / SC, 2),
        'ww': round((tx1 - tx0) / SC, 2),
        'wh': round((ty1 - ty0) / SC, 2)
    }
    print(f'Saved tight-cropped LOTR/game/mt_prow.png ({prow_crop.width}x{prow_crop.height}, {(GAME_DIR / "mt_prow.png").stat().st_size // 1024} KB)')
    return full, prow_meta


# ==============================================================================
# 6. 2X-SUPERSAMPLED CURVED WALL SEGMENTS & SCULPTED TREBUCHET BASTION TURRETS
# ==============================================================================

def render_single_wall_segment(sl, mat_white, mat_black, mat_pave, mat_marble, macro_noise):
    """Pre-render ONE DOUBLE-HEIGHT AAA curved Minas Tirith wall segment at 2x SUPERSAMPLING (SC*2 = 2.50 px/u)!"""
    r_in, r_out = sl['rIn'] + 3, sl['rOut'] + 4
    r_wall = (sl['rIn'] + sl['rOut']) * 0.5
    e_bot, e_deck, e_top = sl['eBot'], sl['eDeck'], sl['eTop']
    pad0 = 0.022 if sl.get('join0') else 0.0
    pad1 = 0.022 if sl.get('join1') else 0.0
    a0, a1 = sl['a0'] - pad0, sl['a1'] + pad1
    dark = sl['dark']
    mat_wall = mat_black if dark else mat_white
    mat_cap = mat_black if dark else mat_marble

    sample_pts = []
    for i in range(44):
        a = a0 + (a1 - a0) * (i / 43.0)
        for rr in (r_in - 42, r_out + 52):
            for ee in (e_bot - 18, e_top + 42):
                sample_pts.append((math.cos(a) * rr, math.sin(a) * rr * RY - ee))
    if sl['trebA'] is not None:
        ta = sl['trebA']
        bx_w = math.cos(ta) * (r_wall + 16)
        by_top_w = math.sin(ta) * (r_wall + 16) * RY - e_top
        by_bot_w = math.sin(ta) * (r_out + 16) * RY - e_bot
        sample_pts += [(bx_w - 66, by_top_w - 46), (bx_w + 66, by_bot_w + 85)]

    wx_min = math.floor(min(p[0] for p in sample_pts)) - 14
    wy_min = math.floor(min(p[1] for p in sample_pts)) - 14
    wx_max = math.ceil(max(p[0] for p in sample_pts)) + 14
    wy_max = math.ceil(max(p[1] for p in sample_pts)) + 14

    SS = 2
    sc_lo = SC
    sc_hi = SC * SS
    cw_lo = max(16, int(math.ceil((wx_max - wx_min) * sc_lo)))
    ch_lo = max(16, int(math.ceil((wy_max - wy_min) * sc_lo)))
    cw_hi, ch_hi = cw_lo * SS, ch_lo * SS
    ox_hi = -wx_min * sc_hi
    oy_hi = -wy_min * sc_hi

    def wlp(r, a, elev):
        return lp(r, a, elev, ox_hi, oy_hi, sc_hi)

    arr = np.zeros((ch_hi, cw_hi, 4), dtype=np.float32)
    north_arcs = clip_arc_intervals(a0, a1, 'north')
    south_arcs = clip_arc_intervals(a0, a1, 'south')
    treb_skip = [(sl['trebA'], 0.072)] if sl['trebA'] is not None else []
    but_skip = [(sl['trebA'], 0.115)] if sl['trebA'] is not None else []
    if sl['lvl'] == 1:
        # Keep Level-1 Great Gatehouse flank junctions & short banner bay 100% clean of protruding buttress teeth!
        but_skip.append((0.56, 0.27 if sl['id'] == 'w1_e' else 0.21))

    def draw_radial_walkway_arc(s0, s1, exclude_screen_ellipse=None):
        """Render curved radial flagstone wall-walk (allure) with polar bilinear PBR paving + inner curb!"""
        steps = max(24, int(round((s1 - s0) * 72)))
        walk_out = [wlp(r_out, s0 + (s1 - s0) * (i / steps), e_top) for i in range(steps + 1)]
        walk_in = [wlp(r_in, s0 + (s1 - s0) * (i / steps), e_top) for i in range(steps, -1, -1)]
        wm_im = Image.new('L', (cw_hi, ch_hi), 0)
        ImageDraw.Draw(wm_im).polygon(walk_out + walk_in, fill=255)
        wm_im = wm_im.filter(ImageFilter.GaussianBlur(radius=0.45))
        wm = np.asarray(wm_im, dtype=np.float32) / 255.0
        ys, xs = np.where(wm > 0.01)
        if exclude_screen_ellipse is not None and len(ys):
            ecx, ecy, erx, ery = exclude_screen_ellipse
            keep = (((xs - ecx) / erx) ** 2 + ((ys - ecy) / ery) ** 2) >= 1.0
            ys, xs = ys[keep], xs[keep]
        if not len(ys):
            return
        dx = (xs - ox_hi) / sc_hi
        dy = (ys + e_top * sc_hi - oy_hi) / (RY * sc_hi)
        r_p = np.hypot(dx, dy)
        a_p = np.arctan2(dy, dx)
        ca_p, sa_p = np.cos(a_p), np.sin(a_p)
        tx_p, ty_p = -sa_p, ca_p

        # Radial flagstone courses following exact wall curve!
        arc_u = (a_p + math.pi) * r_wall * 6.0
        rad_v = (r_p - r_in) * 7.2
        alb, tnx, tny, tao = mat_pave.sample(arc_u, rad_v)
        if dark:
            # Dark Pelennor Black Wall has cool basalt-grey stone paving slabs along its fighting allure
            alb = alb * np.array([0.74, 0.76, 0.82], dtype=np.float32)

        # Subtle curbstone brightening near inner & outer edges + subtle contact AO
        w_frac = np.clip((r_p - r_in) / max(1.0, r_out - r_in), 0.0, 1.0)
        edge_ao = smoothstep(0.0, 0.14, w_frac) * smoothstep(0.0, 0.16, 1.0 - w_frac)
        ao = tao * (0.82 + 0.18 * edge_ao)
        col = shade_pbr(alb, tnx * tx_p + tny * ca_p, tnx * ty_p + tny * sa_p, np.ones_like(tnx),
                        ao=ao, shadow=1.0, spec_str=mat_pave.spec, shininess=mat_pave.shininess, is_dark=False)
        a_m = wm[ys, xs, None]
        arr[ys, xs] = alpha_over_arr(arr[ys, xs], np.clip(col, 0, 255), a_m)

    def draw_inner_parapet_curb(s0, s1):
        """Low sculpted Gondorian inner parapet stone curb along r_in (keeps mounted archers clearly visible!)."""
        curb_h = 5.2
        curb_t = 4.6
        steps = max(18, int(round((s1 - s0) * 56)))
        a_m = (s0 + s1) * 0.5
        ca_m, sa_m = math.cos(a_m), math.sin(a_m)
        # Inner lip visible from top/front
        p_t_out = [wlp(r_in + curb_t, s0 + (s1 - s0) * (i / steps), e_top + curb_h) for i in range(steps + 1)]
        p_t_in = [wlp(r_in, s0 + (s1 - s0) * (i / steps), e_top + curb_h) for i in range(steps, -1, -1)]
        p_b_out = [wlp(r_in + curb_t, s0 + (s1 - s0) * (i / steps), e_top) for i in range(steps, -1, -1)]
        composite_pbr_poly(
            arr, p_t_out + p_b_out, mat_wall, N_geom=(ca_m, sa_m, 0.05), T_u=(-sa_m, ca_m, 0.0), T_v=(0.0, 0.0, -1.0),
            uv_fn=lambda xx, yy: (xx / sc_hi * 4.5, yy / sc_hi * 5.0), ao_mul=0.90, aa_blur=0.22
        )
        composite_pbr_poly(
            arr, p_t_out + p_t_in, mat_cap, N_geom=(0.06, 0.03, 0.99), T_u=(-sa_m, ca_m, 0.0), T_v=(ca_m, sa_m, 0.0),
            uv_fn=lambda xx, yy: (xx / sc_hi * 4.0, yy / sc_hi * 4.0), ao_mul=1.05, aa_blur=0.22
        )

    def draw_endcap(a_cap, is_start):
        south_dot = -math.cos(a_cap) if is_start else math.cos(a_cap)
        if south_dot <= 0.05:
            return
        e_low_in = e_deck
        e_low_out = e_bot if math.sin(a_cap) >= -0.05 else e_deck
        p_ti, p_to = wlp(r_in, a_cap, e_top), wlp(r_out, a_cap, e_top)
        p_bi, p_bo = wlp(r_in, a_cap, e_low_in), wlp(r_out, a_cap, e_low_out)
        sgn = -1.0 if is_start else 1.0
        n_cap = (-sgn * math.sin(a_cap), sgn * math.cos(a_cap), 0.03)
        composite_pbr_poly(
            arr, [p_ti, p_to, p_bo, p_bi], mat_wall,
            N_geom=n_cap, T_u=(math.cos(a_cap), math.sin(a_cap), 0.0), T_v=(0.0, 0.0, -1.0),
            uv_fn=lambda xx, yy: (xx / sc_hi * 4.6, yy / sc_hi * 5.1),
            ao_mul=0.92, aa_blur=0.25
        )

    def draw_interior_stair(a_st):
        """Refined medieval stone bastion access staircase with solid ashlar spandrel, stone handrail & 11 crisp steps!"""
        sa_span = 0.017 * (740.0 / r_in)
        ca_s, sa_s = math.cos(a_st), math.sin(a_st)
        tx_s, ty_s = -sa_s, ca_s
        y_n = math.sin(a_st - sa_span) * (r_in - 14)
        y_p = math.sin(a_st + sa_span) * (r_in - 14)
        b_side = -1 if y_n < y_p else 1
        f_side = -b_side

        def draw_cheek(side_c):
            a_c = a_st + side_c * sa_span
            a_co = a_st + side_c * (sa_span + 0.006 * (740.0 / r_in))
            n_c = (side_c * tx_s, side_c * ty_s, 0.04)
            p_b0 = wlp(r_in - 28, a_co, e_deck)
            p_b1 = wlp(r_in + 2,  a_co, e_deck)
            p_t1 = wlp(r_in + 2,  a_co, e_top + 7)
            p_t0 = wlp(r_in - 28, a_co, e_deck + 9)
            composite_pbr_poly(
                arr, [p_b0, p_b1, p_t1, p_t0], mat_wall,
                N_geom=n_c, T_u=(ca_s, sa_s, 0.0), T_v=(0.0, 0.0, -1.0),
                uv_fn=lambda xx, yy: (xx / sc_hi * 4.5, yy / sc_hi * 5.0),
                ao_mul=0.90, aa_blur=0.22
            )
            # Coping rail
            c0 = wlp(r_in - 28, a_c, e_deck + 9)
            c1 = wlp(r_in + 2,  a_c, e_top + 7)
            composite_pbr_poly(
                arr, [p_t0, p_t1, c1, c0], mat_cap,
                N_geom=(0.06, 0.03, 0.99), T_u=(ca_s, sa_s, 0.0), T_v=(tx_s, ty_s, 0.0),
                uv_fn=lambda xx, yy: (xx / sc_hi * 4.0, yy / sc_hi * 4.0),
                ao_mul=1.05, aa_blur=0.20
            )

        draw_cheek(b_side)
        n_st = 11
        indices = range(n_st) if sa_s >= 0 else range(n_st - 1, -1, -1)
        for i in indices:
            f0, f1 = i / float(n_st), (i + 1) / float(n_st)
            sr0, sr1 = (r_in - 28) + 30 * f0, (r_in - 28) + 30 * f1
            se0, se1 = e_deck + (e_top - e_deck) * f0, e_deck + (e_top - e_deck) * f1
            sb0, sb1 = wlp(sr0, a_st - sa_span, se0), wlp(sr0, a_st + sa_span, se0)
            st1, st0 = wlp(sr0, a_st + sa_span, se1), wlp(sr0, a_st - sa_span, se1)
            su1, su0 = wlp(sr1, a_st + sa_span, se1), wlp(sr1, a_st - sa_span, se1)
            composite_pbr_poly(arr, [sb0, sb1, st1, st0], mat_wall, N_geom=(-ca_s, -sa_s, -0.05),
                               T_u=(tx_s, ty_s, 0.0), T_v=(0.0, 0.0, -1.0),
                               uv_fn=lambda xx, yy: (xx / sc_hi * 4.5, yy / sc_hi * 5.0), ao_mul=0.80, aa_blur=0.18)
            composite_pbr_poly(arr, [st0, st1, su1, su0], mat_cap, N_geom=(0.05, 0.02, 0.99),
                               T_u=(tx_s, ty_s, 0.0), T_v=(ca_s, sa_s, 0.0),
                               uv_fn=lambda xx, yy: (xx / sc_hi * 4.0, yy / sc_hi * 4.0), ao_mul=1.04, aa_blur=0.18)
        draw_cheek(f_side)

    # 1. TRUE DIRECTIONAL GROUNDED CAST SHADOW OUTSIDE & INSIDE THE TALL CURVED WALL!
    # Trim shadow arc cleanly to [sl['a0'], sl['a1']] so joined walls never cast a seam shadow onto their neighbor!
    dz_w = e_top - e_bot
    sh_dx_w = SH_DX_PER_Z * dz_w * 0.42 * sc_hi
    sh_dy_w = SH_DY_PER_Z * dz_w * 0.42 * RY * sc_hi
    sh_im = Image.new('RGBA', (cw_hi, ch_hi), (0, 0, 0, 0))
    sa_sh0, sa_sh1 = sl['a0'], sl['a1']
    steps_all = max(28, int(round((sa_sh1 - sa_sh0) * 60)))
    sh_out = [wlp(r_out + 14, sa_sh0 + (sa_sh1 - sa_sh0) * (i / steps_all), e_bot) for i in range(steps_all + 1)]
    sh_in = [wlp(r_in - 8, sa_sh0 + (sa_sh1 - sa_sh0) * (i / steps_all), e_deck) for i in range(steps_all, -1, -1)]
    ImageDraw.Draw(sh_im).polygon([(p[0] + sh_dx_w, p[1] + sh_dy_w) for p in sh_out] + sh_in, fill=(18, 22, 30, 105))
    sh_a = np.asarray(sh_im.filter(ImageFilter.GaussianBlur(radius=9 * SC)), dtype=np.float32)
    arr = alpha_over_arr(arr, sh_a[:, :, :3], sh_a[:, :, 3:4] / 255.0)

    # 2. NORTHERN HALF FIRST (sin(a) < 0: outer parapet behind walkway -> walkway -> inner arcaded wall + beveled inner coping!)
    for s0, s1 in north_arcs:
        render_crenellated_parapet_arc(
            arr, r_out - 0.5, s0, s1, e_top, mat_wall, mat_cap, is_black=dark,
            ox=ox_hi, oy=oy_hi, sc=sc_hi, back_side=True, skip_angles=treb_skip,
            par_thick=6.6, sill_h=5.0, merlon_h=6.0, merlon_arc_w=9.0, crenel_arc_w=2.6,
            cast_walkway_shadow=False
        )
        draw_radial_walkway_arc(s0, s1)
        render_cylindrical_ashlar_face(
            arr, r_in, s0, s1, e_top, e_deck, mat_wall, dark, macro_noise,
            side='north', ox=ox_hi, oy=oy_hi, sc=sc_hi,
            add_belt_courses=True, add_slits=False, add_machicolations=False, add_buttresses=False
        )
        draw_inner_parapet_curb(s0, s1)

    # 3. Frequent interior wall-access staircases on southern walls (drawn behind front outer curtain wall!)
    a_mid = (sl['a0'] + sl['a1']) * 0.5
    stair_list = sl.get('stairs', [a_mid])
    if not sl.get('noStair'):
        for a_st in sorted([a for a in stair_list if math.sin(a) >= -0.05], key=lambda v: math.sin(v)):
            draw_interior_stair(a_st)

    # Detect steep east-flank walls (w1_e, w2_e, w3_e) where the wall south of trebA passes physically IN FRONT OF
    # the round bastion cylinder! Split southern facade back-to-front so the southern wall emerges cleanly from the tower.
    east_front_bastion = (
        (sl['trebA'] is not None)
        and (not sl.get('bastionOnly'))
        and (math.cos(sl['trebA']) > 0.72)
        and (math.sin(sl['trebA']) >= -0.20)
        and bool(south_arcs)
    )
    a_face_front = None
    bast_screen_ellipse = None
    south_back = south_arcs
    south_front = []
    if east_front_bastion:
        ta_eb = sl['trebA']
        r_bast_eb = (r_out - 14.0) if sl['lvl'] == 1 else (r_wall + 14.0)
        bx_eb, by_eb = wlp(r_bast_eb, ta_eb, e_top)
        rx_eb, ry_eb = 38.5 * sc_hi, 25.5 * sc_hi
        bast_screen_ellipse = (bx_eb, by_eb, rx_eb + 0.6, ry_eb + 0.6)
        # Bisect exact angle where outer wall rim r_out exits the southern rim of the round bastion deck!
        lo_a, hi_a = ta_eb, min(a1, ta_eb + 0.25)
        for _ in range(18):
            mid_a = 0.5 * (lo_a + hi_a)
            mx, my = wlp(r_out, mid_a, e_top)
            if ((mx - bx_eb) / rx_eb) ** 2 + ((my - by_eb) / ry_eb) ** 2 < 1.0:
                lo_a = mid_a
            else:
                hi_a = mid_a
        a_face_front = hi_a
        south_back = [(s0, min(s1, a_face_front)) for s0, s1 in south_arcs if s0 < a_face_front - 1e-4]
        south_front = [(max(s0, a_face_front), s1) for s0, s1 in south_arcs if s1 > a_face_front + 1e-4]

    # 4. SOUTHERN HALF SECOND (sin(a) >= 0 — FULL DOUBLE-HEIGHT BUTTRESSED GONDORIAN FORTRESS FACADE!)
    for s0, s1 in south_arcs:
        draw_radial_walkway_arc(s0, s1)
        draw_inner_parapet_curb(s0, s1)
    for s0, s1 in south_back:
        render_cylindrical_ashlar_face(
            arr, r_out, s0, s1, e_top, e_bot, mat_wall, dark, macro_noise,
            side='south', ox=ox_hi, oy=oy_hi, sc=sc_hi,
            add_belt_courses=True, add_slits=True, add_machicolations=True,
            add_buttresses=(not sl.get('noButtress', False)), skip_buttress_angles=but_skip, but_ref_r=sl['rOut']
        )

    # 5. Architectural stone end-caps (suppress internal end-caps where wall locks seamlessly into adjacent wall!)
    if not sl.get('join0'):
        draw_endcap(a0, is_start=True)
    if (not sl.get('join1')) and (not east_front_bastion):
        draw_endcap(a1, is_start=False)

    # Frequent interior wall-access staircases on northern walls (solid stone staircases flush against inner wall!)
    if not sl.get('noStair'):
        for a_st in sorted([a for a in stair_list if math.sin(a) < -0.05], key=lambda v: math.sin(v)):
            draw_interior_stair(a_st)

    # 6. CONTINUOUS 3D FINE SCALLOPED PARAPET FRIEZE ALONG SOUTHERN CREST (+ MERLON SHADOWS ON WALKWAY!)
    for s0, s1 in south_back:
        render_crenellated_parapet_arc(
            arr, r_out - 0.5, s0, s1, e_top, mat_wall, mat_cap, is_black=dark,
            ox=ox_hi, oy=oy_hi, sc=sc_hi, back_side=False, skip_angles=treb_skip,
            par_thick=6.8, sill_h=5.2, merlon_h=6.2, merlon_arc_w=9.0, crenel_arc_w=2.6,
            cast_walkway_shadow=True
        )

    # 7. SCULPTED 2X-SUPERSAMPLED CYLINDRICAL TREBUCHET BASTION TURRET (NO FAKE CARTOON CROSSHAIR!)
    if sl.get('bastionOnly'):
        arr.fill(0)
    if sl['trebA'] is not None:
        ta = sl['trebA']
        r_bast = (r_out - 14.0) if sl['lvl'] == 1 else (r_wall + 14.0)
        bx, by_top = wlp(r_bast, ta, e_top)
        rx_b, ry_b = 38.5 * sc_hi, 25.5 * sc_hi
        # All outward-facing round bastion towers (including w3_e at ta=-0.06!) must extend all the way down
        # to the bottom of the wall (e_bot) — only the inner north-east terrace bastion (w1_ne, sin=-0.43) rests on e_deck!
        is_outer_drum = math.sin(ta) >= -0.20
        e_drum_bot = e_bot if is_outer_drum else e_deck
        _, by_bot_c = wlp(r_out + 8.0 if is_outer_drum else r_bast, ta, e_drum_bot)
        if is_outer_drum:
            # Ground BOTH cylinder flanks flush with the wall's base curve so the round tower NEVER floats above the wall!
            a_lo = min(sl['a1'], ta + 34.0 / r_out)
            a_hi = max(sl['a0'], ta - 34.0 / r_out)
            _, yw_lo = wlp(r_out, a_lo, e_bot)
            _, yw_hi = wlp(r_out, a_hi, e_bot)
            by_bot = max(by_bot_c, max(yw_lo, yw_hi) - ry_b * 0.08)
        else:
            by_bot = by_bot_c
        drum_h_world = max(40.0, (by_bot - by_top) / sc_hi)

        # 1. Vertical directional cylinder shadow thrown leftward onto the adjacent stone curtain wall!
        if is_outer_drum:
            wsh_im = Image.new('L', (cw_hi, ch_hi), 0)
            ImageDraw.Draw(wsh_im).polygon([
                (bx - rx_b * 0.90, by_top + ry_b * 0.15),
                (bx - rx_b * 1.48, by_top + ry_b * 0.45),
                (bx - rx_b * 1.56, by_bot + ry_b * 0.25),
                (bx - rx_b * 0.92, by_bot + ry_b * 0.25),
            ], fill=135)
            wsh_m = np.asarray(wsh_im.filter(ImageFilter.GaussianBlur(radius=4.5 * sc_hi)), dtype=np.float32) / 255.0
            wall_a = arr[:, :, 3:4] / 255.0
            k_wsh = 1.0 - wsh_m[:, :, None] * 0.44 * wall_a
            arr[:, :, 0] *= k_wsh[:, :, 0] * 0.98
            arr[:, :, 1] *= k_wsh[:, :, 0] * 0.99
            arr[:, :, 2] *= np.minimum(1.0, k_wsh[:, :, 0] * 1.03)

        # 2. Tight grounded base contact shadow seated right beneath the tower's foundation (NOT floating mid-wall!)
        bsh_im = Image.new('RGBA', (cw_hi, ch_hi), (0, 0, 0, 0))
        ImageDraw.Draw(bsh_im).ellipse((bx - rx_b * 1.24 - 10 * sc_hi, by_bot - ry_b * 0.15,
                                        bx + rx_b * 1.08, by_bot + ry_b * 0.94 + 4 * sc_hi), fill=(18, 22, 30, 110))
        bsh_a = np.asarray(bsh_im.filter(ImageFilter.GaussianBlur(radius=6.5 * SC)), dtype=np.float32)
        arr = alpha_over_arr(arr, bsh_a[:, :, :3], bsh_a[:, :, 3:4] / 255.0)

        # Cylindrical normal-mapped PBR ashlar drum with slight outward batter at foot!
        bm_im = Image.new('L', (cw_hi, ch_hi), 0)
        bd = ImageDraw.Draw(bm_im)
        bd.polygon([
            (bx - rx_b, by_top), (bx + rx_b, by_top),
            (bx + rx_b * 1.06, by_bot), (bx - rx_b * 1.06, by_bot)
        ], fill=255)
        bd.ellipse((bx - rx_b * 1.06, by_bot - ry_b * 0.78, bx + rx_b * 1.06, by_bot + ry_b * 0.78), fill=255)
        bm_im = bm_im.filter(ImageFilter.GaussianBlur(radius=0.45))
        bm = np.asarray(bm_im, dtype=np.float32) / 255.0
        ys_b, xs_b = np.where(bm > 0.01)
        if len(ys_b):
            vf_est = np.clip((ys_b - by_top) / max(1.0, by_bot - by_top), 0.0, 1.0)
            rx_loc = rx_b * (1.0 + 0.06 * smoothstep(0.68, 1.0, vf_est))
            nx_b = np.clip((xs_b - bx) / rx_loc, -1.0, 1.0)
            b_ang = np.arcsin(nx_b)  # -pi/2 (west) .. 0 (south) .. +pi/2 (east)
            cos_ba = np.cos(b_ang)
            y_btop_col = by_top + cos_ba * ry_b * 0.74
            y_bbot_col = by_bot + cos_ba * ry_b * 0.78
            bvf = np.clip((ys_b - y_btop_col) / np.maximum(1.0, y_bbot_col - y_btop_col), 0.0, 1.0)

            bu_world = (b_ang + 1.6) * 39.0
            alb, tnx, tny, tao = mat_wall.sample(bu_world * 4.55, bvf * drum_h_world * 5.20)
            # World 3D normal on cylinder: (+sin(b_ang), +cos(b_ang), 0)!
            nx_w = nx_b + tnx * cos_ba
            ny_w = cos_ba - tnx * nx_b
            nz_w = np.zeros_like(nx_w) - tny
            ao = tao.copy()
            sh = np.ones_like(bvf)

            # Sculpted 3D arched machicolation corbel collar around top of turret!
            m_bot = min(0.22, 16.5 / drum_h_world)
            c_ph = np.mod(bu_world / 11.2, 1.0)
            in_cb = (bvf >= m_bot * 0.18) & (bvf <= m_bot * 1.0)
            vl_b = (bvf - m_bot * 0.18) / max(1e-4, m_bot * 0.82)
            a_db = np.hypot((c_ph - 0.5) / 0.34, np.maximum(0.0, (0.44 - vl_b) / 0.44))
            in_ba = in_cb & (a_db < 0.94) & (vl_b < 0.90)
            sh *= np.where(in_ba, 0.16 + 0.24 * smoothstep(0.55, 0.86, c_ph), 1.0)
            ao *= np.where(in_ba, 0.42, 1.0)
            # Overhanging cornice & corbel drip-shadow
            nz_w += np.exp(-((bvf - m_bot * 0.06) / max(0.005, m_bot * 0.08)) ** 2) * 0.72
            sh *= 1.0 - 0.46 * np.exp(-((bvf - m_bot * 1.12) / max(0.010, m_bot * 0.22)) ** 2)

            # Twin profiled stone string-course belt moldings + battered plinth
            for bmv, bwv in [(0.50, 0.025), (0.78, 0.032)]:
                nz_w += np.exp(-((bvf - bmv) / (bwv * 0.38)) ** 2) * 0.72
                sh *= 1.0 - 0.58 * np.exp(-((bvf - (bmv + bwv * 1.1)) / (bwv * 0.55)) ** 2)
            nz_w += smoothstep(0.77, 0.82, bvf) * 0.15

            # 3 Recessed splayed arched Gothic arrow slits around front & flanks of bastion turret!
            for s_ang in (-0.82, 0.0, 0.82):
                da_s = (b_ang - s_ang) * 39.0
                in_sy = (bvf >= 0.27) & (bvf <= 0.44)
                in_so = in_sy & (np.abs(da_s) <= 1.55)
                in_sj = in_sy & (np.abs(da_s) > 1.55) & (np.abs(da_s) <= 3.35)
                alb = np.where(in_so[:, None], np.array([20.0, 22.0, 26.0], dtype=np.float32), alb)
                sh = np.where(in_so, 0.12, sh)
                ao = np.where(in_sj, ao * 0.78, ao)
                in_ss = (bvf > 0.44) & (bvf <= 0.468) & (np.abs(da_s) <= 3.5)
                nz_w = np.where(in_ss, nz_w + 0.72, nz_w)

            bcol = shade_pbr(alb, nx_w, ny_w, nz_w, ao=ao, shadow=sh,
                             spec_str=mat_wall.spec, shininess=mat_wall.shininess, is_dark=dark)
            bg_m = smoothstep(0.68, 1.0, bvf) * (0.46 if not dark else 0.36)
            bcol = bcol * (1.0 - bg_m[:, None]) + np.array([54.0, 58.0, 44.0] if not dark else [22.0, 26.0, 32.0], dtype=np.float32) * bg_m[:, None]
            arr[ys_b, xs_b] = alpha_over_arr(arr[ys_b, xs_b], np.clip(bcol, 0, 255), bm[ys_b, xs_b, None])

        # Radial wedge-cut flagstone turret floor + recessed sculpted stone & wrought-iron artillery swivel ring!
        dm_im = Image.new('L', (cw_hi, ch_hi), 0)
        ImageDraw.Draw(dm_im).ellipse((bx - rx_b, by_top - ry_b, bx + rx_b, by_top + ry_b), fill=255)
        dm_im = dm_im.filter(ImageFilter.GaussianBlur(radius=0.4))
        dm_b = np.asarray(dm_im, dtype=np.float32) / 255.0
        ys_d, xs_d = np.where(dm_b > 0.01)
        if len(ys_d):
            ex = (xs_d - bx) / rx_b
            ey = (ys_d - by_top) / ry_b
            er = np.hypot(ex, ey)  # 0 at center, 1 at rim
            ea = np.arctan2(ey, ex)
            # Radial wedge-cut stone courses around the turret platform!
            alb_d, tnx_d, tny_d, tao_d = mat_pave.sample((ea + math.pi) * 260.0, er * 340.0)
            alb_c, _, _, _ = mat_cap.sample((ea + math.pi) * 220.0, er * 260.0)
            if dark:
                alb_d = alb_d * np.array([0.82, 0.84, 0.88], dtype=np.float32)
            # Outer beveled carved stone parapet collar rim (er in 0.84..1.00)
            in_rim = smoothstep(0.82, 0.87, er)
            rim_j = np.mod((ea + math.pi) / (2.0 * math.pi) * 16.0, 1.0)
            rim_seam = smoothstep(0.0, 0.08, rim_j) * smoothstep(0.0, 0.08, 1.0 - rim_j)
            alb_d = alb_d * (1.0 - in_rim[:, None]) + alb_c * (0.94 + 0.08 * rim_seam)[:, None] * in_rim[:, None]
            # Recessed dark wrought-iron circular swivel ring + stone recess (er in 0.55..0.63) & central iron boss (er < 0.14)!
            in_track = np.exp(-(((er - 0.59) / 0.042) ** 2))
            in_recess = np.exp(-(((er - 0.59) / 0.085) ** 2))
            in_boss = 1.0 - smoothstep(0.09, 0.14, er)
            iron_col = np.array([62.0, 66.0, 72.0], dtype=np.float32)
            alb_d = alb_d * (1.0 - in_track[:, None] * 0.82) + iron_col * (in_track[:, None] * 0.82)
            alb_d = alb_d * (1.0 - in_boss[:, None] * 0.78) + iron_col * 1.15 * (in_boss[:, None] * 0.78)

            # Directional shadow thrown inside the turret deck by the eastern raised stone rim!
            rim_inner_sh = smoothstep(0.64, 0.84, er) * smoothstep(-0.2, 0.9, ex * 0.85 + ey * 0.35) * 0.42
            ao_d = tao_d * (1.0 - in_recess * 0.32) * (1.0 - in_rim * (1.0 - rim_seam) * 0.28)
            nx_d = tnx_d * (-np.sin(ea)) + tny_d * np.cos(ea) + ex * in_rim * 0.35
            ny_d = tnx_d * np.cos(ea) + tny_d * np.sin(ea) + ey * in_rim * 0.35
            dcol = shade_pbr(alb_d, nx_d, ny_d, np.ones_like(nx_d), ao=ao_d, shadow=1.0 - rim_inner_sh,
                             spec_str=0.14 + in_track * 0.24, shininess=22.0, is_dark=False)
            arr[ys_d, xs_d] = alpha_over_arr(arr[ys_d, xs_d], np.clip(dcol, 0, 255), dm_b[ys_d, xs_d, None])

        # Low sculpted stone merlon-blocks around outer rim of bastion turret + crisp rim bevel!
        im_b = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
        dr_b = ImageDraw.Draw(im_b)
        dr_b.ellipse((bx - rx_b, by_top - ry_b, bx + rx_b, by_top + ry_b),
                     outline=(82, 86, 90, 220) if not dark else (38, 42, 48, 230), width=max(2, int(2.2 * SS)))
        dr_b.ellipse((bx - rx_b + 2.5 * SS, by_top - ry_b + 1.8 * SS, bx + rx_b - 2.5 * SS, by_top + ry_b - 1.8 * SS),
                     outline=(248, 242, 228, 195) if not dark else (158, 166, 178, 185), width=max(1, int(1.4 * SS)))
        # Tiny wrought-iron anchor bolt rivets around swivel ring (8 subtle metallic dots!)
        for k_riv in range(8):
            ra_r = k_riv * math.pi / 4.0 + 0.35
            rx_p = bx + math.cos(ra_r) * rx_b * 0.59
            ry_p = by_top + math.sin(ra_r) * ry_b * 0.59
            dr_b.ellipse((rx_p - 1.8 * SS, ry_p - 1.3 * SS, rx_p + 1.8 * SS, ry_p + 1.3 * SS),
                         fill=(146, 152, 160, 215), outline=(36, 38, 42, 200))
        arr = np.asarray(im_b, dtype=np.float32)

    # 7B. FOR EAST-FLANK WALLS (w1_e, w2_e, w3_e): DRAW THE SOUTHERN WALL SECTION PHYSICALLY IN FRONT OF THE BASTION!
    if east_front_bastion and south_front:
        ta_eb = sl['trebA']
        for s0, s1 in south_arcs:
            ws0 = max(s0, ta_eb)
            if s1 > ws0 + 1e-4:
                draw_radial_walkway_arc(ws0, s1, exclude_screen_ellipse=bast_screen_ellipse)
                draw_inner_parapet_curb(ws0, s1)
        for s0, s1 in south_front:
            render_cylindrical_ashlar_face(
                arr, r_out, s0, s1, e_top, e_bot, mat_wall, dark, macro_noise,
                side='south', ox=ox_hi, oy=oy_hi, sc=sc_hi,
                add_belt_courses=True, add_slits=True, add_machicolations=True,
                add_buttresses=(not sl.get('noButtress', False)), skip_buttress_angles=but_skip, but_ref_r=sl['rOut']
            )
        if not sl.get('join1'):
            draw_endcap(a1, is_start=False)
        for s0, s1 in south_front:
            render_crenellated_parapet_arc(
                arr, r_out - 0.5, s0, s1, e_top, mat_wall, mat_cap, is_black=dark,
                ox=ox_hi, oy=oy_hi, sc=sc_hi, back_side=False, skip_angles=(),
                par_thick=6.8, sill_h=5.2, merlon_h=6.2, merlon_arc_w=9.0, crenel_arc_w=2.6,
                cast_walkway_shadow=True
            )

    # 8. DRAPED ROYAL GONDOR WHITE-TREE HERALDIC PENNANT ON KEY SOUTH-FACING WALLS!
    if sl.get('banner') and south_arcs:
        if east_front_bastion and south_front:
            fs0, fs1 = south_front[0]
            hi_lim = min(fs1, 0.402) if sl['id'] == 'w1_e' else fs1
            ba = 0.5 * (fs0 + hi_lim)
            if hi_lim - fs0 >= 0.095:
                bx_f, by_f = wlp(r_out + 1.5, ba, e_top - 17)
                draw_gondor_banner(arr, bx_f, by_f, 14.5 * sc_hi, 34.0 * sc_hi, sc_hi)
        else:
            sa0, sa1 = south_arcs[0]
            ba = (sa0 + sa1) * 0.5
            if sl['trebA'] is not None and abs(ba - sl['trebA']) < 0.14:
                ba = min(sa1 - 0.08, sl['trebA'] + 0.18) if sl['trebA'] + 0.18 < sa1 - 0.06 else max(sa0 + 0.08, sl['trebA'] - 0.18)
            clear_of_turret = (sl['trebA'] is None) or (abs(ba - sl['trebA']) >= 0.13)
            if clear_of_turret and sa0 + 0.04 <= ba <= sa1 - 0.04:
                bx_f, by_f = wlp(r_out + 1.5, ba, e_top - 17)
                draw_gondor_banner(arr, bx_f, by_f, 14.5 * sc_hi, 34.0 * sc_hi, sc_hi)

    im_hi = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')
    im_lo = im_hi.resize((cw_lo, ch_lo), Image.Resampling.LANCZOS)

    alpha_lo = np.asarray(im_lo)[:, :, 3]
    ys_a, xs_a = np.where(alpha_lo > 4)
    if not len(ys_a):
        return Image.new('RGBA', (4, 4), (0, 0, 0, 0)), 0, 0, 4, 4
    tx0, ty0 = max(0, int(xs_a.min()) - 2), max(0, int(ys_a.min()) - 2)
    tx1, ty1 = min(cw_lo, int(xs_a.max()) + 3), min(ch_lo, int(ys_a.max()) + 3)
    crop = im_lo.crop((tx0, ty0, tx1, ty1))
    wx = round(wx_min + tx0 / sc_lo, 2)
    wy = round(wy_min + ty0 / sc_lo, 2)
    ww = round((tx1 - tx0) / sc_lo, 2)
    wh = round((ty1 - ty0) / sc_lo, 2)
    return crop, wx, wy, ww, wh


def build_wall_atlas(mat_white, mat_black, mat_pave, mat_marble, macro_noise, prow_meta=None):
    tiles = []
    for sl in WALL_SLOTS:
        im, wx, wy, ww, wh = render_single_wall_segment(sl, mat_white, mat_black, mat_pave, mat_marble, macro_noise)
        tiles.append((sl['id'], im, wx, wy, ww, wh))

    tiles_sorted = sorted(tiles, key=lambda t: t[1].height, reverse=True)
    atlas_w = 2560
    pad = 8
    cx, cy, row_h = pad, pad, 0
    placements = []
    for wid, im, wx, wy, ww, wh in tiles_sorted:
        if cx + im.width + pad > atlas_w:
            cx = pad
            cy += row_h + pad
            row_h = 0
        placements.append((wid, im, cx, cy, wx, wy, ww, wh))
        cx += im.width + pad
        row_h = max(row_h, im.height)

    atlas_h = cy + row_h + pad
    atlas_im = Image.new('RGBA', (atlas_w, atlas_h), (0, 0, 0, 0))
    meta = {}
    for wid, im, sx, sy, wx, wy, ww, wh in placements:
        atlas_im.paste(im, (sx, sy))
        meta[wid] = {'sx': sx, 'sy': sy, 'sw': im.width, 'sh': im.height, 'wx': wx, 'wy': wy, 'ww': ww, 'wh': wh}

    atlas_im.save(GAME_DIR / 'mt_walls.png', optimize=True)
    js = '/* Auto-generated by LOTR/build_minas_tirith_art.py — 2x-supersampled AAA PBR Minas Tirith wall atlas */\n'
    js += 'const MT_WALL_ATLAS = ' + json.dumps(meta, separators=(',', ':')) + ';\n'
    if prow_meta is not None:
        js += 'const MT_PROW_META = ' + json.dumps(prow_meta, separators=(',', ':')) + ';\n'
    (GAME_DIR / 'mt_wall_atlas.js').write_text(js, encoding='utf-8')
    print(f'Saved LOTR/game/mt_walls.png ({atlas_w}x{atlas_h}, {(GAME_DIR / "mt_walls.png").stat().st_size // 1024} KB) & mt_wall_atlas.js ({len(meta)} walls)')
    return atlas_im, meta


def main():
    print('Loading & calibrating 1024x1024 seamless photorealistic Gondor PBR materials...')
    mat_white = load_pbr_material('ai_tex_white_ashlar.jpg', coursed=True, target_rgb=[216, 211, 200],
                                  normal_strength=2.5, spec=0.09, shininess=16.0, is_dark=False, tame_orange=True)
    mat_black = load_pbr_material('ai_tex_black_basalt.jpg', coursed=True, target_rgb=[86, 92, 102],
                                  normal_strength=2.0, spec=0.28, shininess=26.0, is_dark=True)
    mat_pave = load_pbr_material('ai_tex_pave_flagstone.jpg', coursed=True, target_rgb=[210, 204, 192],
                                 normal_strength=2.3, spec=0.08, shininess=14.0, is_dark=False, soften_outliers=0.26)
    mat_marble = load_pbr_material('ai_tex_carved_marble.jpg', coursed=False, target_rgb=[226, 220, 208],
                                   normal_strength=1.5, spec=0.14, shininess=20.0, is_dark=False)
    mat_granite = load_pbr_material('ai_tex_granite_crag.jpg', coursed=False, target_rgb=[152, 146, 138],
                                    normal_strength=3.4, spec=0.06, shininess=12.0, is_dark=False)
    macro_noise = make_world_noise_field(512)

    # Export crisp 512x512 seamless textures for game runtime patterns & build_gate_and_tower_art.py!
    for fname, mat in [('mt_stone_white.jpg', mat_white), ('mt_stone_black.jpg', mat_black), ('mt_pave.jpg', mat_pave)]:
        im_512 = Image.fromarray(np.uint8(np.clip(mat.albedo, 0, 255))).resize((512, 512), Image.Resampling.LANCZOS)
        im_512.save(GAME_DIR / fname, quality=92, optimize=True)
    print('Saved seamless 512x512 mt_stone_white.jpg, mt_stone_black.jpg & mt_pave.jpg')

    print('Rendering SC=1.25 radial concentric pavements, buttressed tiers & 2x-supersampled grand stairways (mt_base.png)...')
    base_im = build_mt_base(mat_white, mat_black, mat_pave, mat_marble, macro_noise)

    print('Rendering 3D ray-marched volumetric Prow of Ecthelion (mt_prow.png)...')
    prow_im, prow_meta = build_mt_prow_stepped(mat_white, mat_pave, mat_marble, mat_granite, macro_noise)

    print('Rendering 2x-supersampled AAA curved wall atlas & Trebuchet bastions (mt_walls.png)...')
    atlas_im, meta = build_wall_atlas(mat_white, mat_black, mat_pave, mat_marble, macro_noise, prow_meta=prow_meta)

    # Composite live preview DIRECTLY onto terrain backdrop at MT=(2000, 1070)!
    world_im = Image.open(RAW_DIR / 'world_painted_backup.jpg' if (RAW_DIR / 'world_painted_backup.jpg').exists() else GAME_DIR / 'world.jpg').convert('RGBA')
    mt_wx, mt_wy = 2000.0, 1070.0
    crop_w0 = (int(mt_wx - 1150), int(mt_wy - 900), int(mt_wx + 1150), int(mt_wy + 820))
    bg_world = world_im.crop(crop_w0)
    pw_lo, ph_lo = int(round((crop_w0[2] - crop_w0[0]) * SC)), int(round((crop_w0[3] - crop_w0[1]) * SC))
    prev = bg_world.resize((pw_lo, ph_lo), Image.Resampling.LANCZOS)
    ox_p = int(round((mt_wx - crop_w0[0]) * SC - OX))
    oy_p = int(round((mt_wy - crop_w0[1]) * SC - OY))

    def paste_mt(im_layer, dx=0, dy=0):
        px, py = ox_p + dx, oy_p + dy
        prev.alpha_composite(im_layer, (px, py))

    paste_mt(base_im)
    preview_order = ['w1_ne', 'w2_ne', 'w3_e', 'w2_e', 'w1_e', 'w3_sw', 'w3_se', 'w2_sw', 'w2_s', 'w2_se', 'w1_sw', 'w1_s', 'w1_se']
    for wid in preview_order:
        r = meta[wid]
        tile = atlas_im.crop((r['sx'], r['sy'], r['sx'] + r['sw'], r['sy'] + r['sh']))
        paste_mt(tile, int(round(OX + r['wx'] * SC)), int(round(OY + r['wy'] * SC)))
    paste_mt(prow_im)
    c_im = Image.open(GAME_DIR / '0.png').convert('RGBA')
    c_w = int(265 * SC); c_h = int(c_w * c_im.height / c_im.width)
    cx, cy = lp(0, 0, E_L4)
    paste_mt(c_im.resize((c_w, c_h), Image.Resampling.LANCZOS), int(cx - c_w * 0.5), int(cy - c_h * 0.78))
    g_im = Image.open(GAME_DIR / '1.png').convert('RGBA')
    g_w = int(218 * SC); g_h = int(g_w * g_im.height / g_im.width)
    gx, gy = lp(752, 0.56, 0)
    paste_mt(g_im.resize((g_w, g_h), Image.Resampling.LANCZOS), int(gx - g_w * 0.5), int(gy - g_h * 0.72))

    prev.resize((1600, 1196), Image.Resampling.LANCZOS).convert('RGB').save(RAW_DIR / 'mt_photoreal_preview.jpg', quality=94)
    # Also save a 1:1 native pixel close-up crop of walls + stairs + pavements!
    crop_cl = prev.crop((int(ox_p + OX - 420 * SC), int(oy_p + OY - 220 * SC), int(ox_p + OX + 840 * SC), int(oy_p + OY + 560 * SC)))
    crop_cl.convert('RGB').save(RAW_DIR / 'mt_photoreal_closeup_crop.jpg', quality=94)
    print('Saved LOTR/art-raw/mt_photoreal_preview.jpg & mt_photoreal_closeup_crop.jpg')


if __name__ == '__main__':
    main()
