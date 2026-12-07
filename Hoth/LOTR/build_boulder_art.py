"""Synthesize photorealistic 3D ray-marched PBR Minas Tirith Trebuchet Boulders & Shattered Masonry Shards
(LOTR/game/boulder_sheet.png, 512x128: 8x2 grid of 64x64 sprites, 3x supersampled from 192x192!).

Row 0 (8 frames): 3D tumbling rough-hewn weathered Minas Tirith limestone siege boulder with realistic
  chipped quarry facets, true 3D multi-octave fBM rock micro-relief (zero sine grid artifacts!),
  tri-planar photographic limestone + granite PBR texture, subtle soot-charred pitch patch on one side
  catching warm firelight, and consistent upper-right-SE world sunlight across all 8 tumble angles.
Row 1 (8 frames): 8 distinct jagged shattered pale Gondor limestone & soot-singed masonry fragments
  for visceral ballistic impact bursts!
"""
import math
from pathlib import Path
import numpy as np
from PIL import Image

RAW_DIR = Path('LOTR/art-raw')
GAME_DIR = Path('LOTR/game')

# Consistent world sun & camera vectors matching LOTR/build_minas_tirith_art.py
_sun = np.array([0.74, -0.52, 0.42], dtype=np.float32)  # +X right, -Y up, +Z toward viewer
SUN_DIR = _sun / np.linalg.norm(_sun)
VIEW_DIR = np.array([0.0, 0.0, 1.0], dtype=np.float32)
HALF_VEC = (SUN_DIR + VIEW_DIR) / np.linalg.norm(SUN_DIR + VIEW_DIR)


def make_noise_volume(seed=42, n=32):
    rng = np.random.default_rng(seed)
    return rng.uniform(-1.0, 1.0, size=(n, n, n)).astype(np.float32)


NOISE_VOL = make_noise_volume(31415, 32)


def sample_noise3d(p, scale=1.0):
    """True 3D trilinear-interpolated isotropic value noise (zero Cartesian sine-grid artifacts!)."""
    N = NOISE_VOL.shape[0]
    q = p * scale
    i0 = np.floor(q).astype(np.int32)
    f = q - i0
    # Quintic smoothstep
    u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0)
    x0 = i0[..., 0] % N; x1 = (x0 + 1) % N
    y0 = i0[..., 1] % N; y1 = (y0 + 1) % N
    z0 = i0[..., 2] % N; z1 = (z0 + 1) % N
    ux, uy, uz = u[..., 0], u[..., 1], u[..., 2]
    c000 = NOISE_VOL[x0, y0, z0]; c100 = NOISE_VOL[x1, y0, z0]
    c010 = NOISE_VOL[x0, y1, z0]; c110 = NOISE_VOL[x1, y1, z0]
    c001 = NOISE_VOL[x0, y0, z1]; c101 = NOISE_VOL[x1, y0, z1]
    c011 = NOISE_VOL[x0, y1, z1]; c111 = NOISE_VOL[x1, y1, z1]
    c00 = c000 * (1.0 - ux) + c100 * ux
    c10 = c010 * (1.0 - ux) + c110 * ux
    c01 = c001 * (1.0 - ux) + c101 * ux
    c11 = c011 * (1.0 - ux) + c111 * ux
    c0 = c00 * (1.0 - uy) + c10 * uy
    c1 = c01 * (1.0 - uy) + c11 * uy
    return c0 * (1.0 - uz) + c1 * uz


def fbm3d(p):
    return (
        0.55 * sample_noise3d(p, 2.1)
        + 0.28 * sample_noise3d(p + 7.3, 4.4)
        + 0.17 * sample_noise3d(p + 13.7, 9.1)
    )


def load_tile_tex(path: Path, size: int = 256):
    im = Image.open(path).convert('RGB').resize((size, size), Image.Resampling.LANCZOS)
    arr = np.asarray(im, dtype=np.float32) / 255.0
    lum = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
    return arr, lum


def sample_triplanar(tex_rgb, tex_lum, px, py, pz, nx, ny, nz, scale=0.45):
    S = tex_rgb.shape[0]
    wx = np.abs(nx) ** 4 + 1e-4
    wy = np.abs(ny) ** 4 + 1e-4
    wz = np.abs(nz) ** 4 + 1e-4
    wsum = wx + wy + wz
    wx /= wsum; wy /= wsum; wz /= wsum

    def samp(u, v):
        ui = np.floor((u * scale) * S).astype(np.int32) % S
        vi = np.floor((v * scale) * S).astype(np.int32) % S
        return tex_rgb[vi, ui], tex_lum[vi, ui]

    cx, lx = samp(py, pz)
    cy, ly = samp(px, pz)
    cz, lz = samp(px, py)
    rgb = cx * wx[:, :, None] + cy * wy[:, :, None] + cz * wz[:, :, None]
    lum = lx * wx + ly * wy + lz * wz
    return rgb, lum


def make_rock_planes(seed: int, n_planes: int = 14, elong=(1.10, 0.94, 0.96)):
    """Crisp rough-hewn quarry rock cleavage planes (authentic broken Minas Tirith stone block/boulder)."""
    rng = np.random.default_rng(seed)
    dirs, dists = [], []
    golden = math.pi * (3.0 - math.sqrt(5.0))
    for i in range(n_planes):
        y = 1.0 - (i / max(1, n_planes - 1)) * 2.0
        r = math.sqrt(max(0.0, 1.0 - y * y))
        th = golden * i + rng.uniform(-0.36, 0.36)
        d = np.array([math.cos(th) * r, y, math.sin(th) * r], dtype=np.float32)
        d += rng.uniform(-0.24, 0.24, size=3).astype(np.float32)
        d /= np.linalg.norm(d)
        rad = rng.uniform(0.68, 0.88) * (
            abs(d[0]) * elong[0] + abs(d[1]) * elong[1] + abs(d[2]) * elong[2]
        ) / (abs(d[0]) + abs(d[1]) + abs(d[2]) + 1e-5)
        dirs.append(d)
        dists.append(rad)
    return np.stack(dirs, axis=0), np.array(dists, dtype=np.float32)


def rock_sdf(p, planes_n, planes_d, offset_v):
    """Crisp plane-cleaved limestone boulder SDF with organic isotropic fBM rock chips & bevels."""
    dots = np.einsum('...i,ji->...j', p, planes_n) - planes_d
    # Sharp quarry edges (k=26 -> crisp chiseled limestone facets!)
    k = 26.0
    m = np.max(dots, axis=-1)
    smax = m + np.log(np.sum(np.exp(np.clip((dots - m[..., None]) * k, -30.0, 0.0)), axis=-1)) / k
    # Measure edge proximity (ridge highlight on chipped stone corners!)
    # Second-largest plane proximity
    part = np.partition(dots, -2, axis=-1)
    edge_ridge = np.exp(-((part[..., -1] - part[..., -2]) / 0.075) ** 2)
    # Organic isotropic 3D rock surface roughness (zero grid pattern!)
    q = p + offset_v
    n_rock = fbm3d(q)
    # Subtle chipped stone cavities
    chip = np.maximum(0.0, sample_noise3d(q + 4.1, 3.6) - 0.35) * 0.14
    return smax + 0.075 * n_rock - chip, edge_ridge, n_rock


def rot_matrix(axis, angle):
    ax = np.asarray(axis, dtype=np.float32)
    ax /= np.linalg.norm(ax)
    c, s = math.cos(angle), math.sin(angle)
    t = 1.0 - c
    x, y, z = ax
    return np.array([
        [t * x * x + c,     t * x * y - s * z, t * x * z + s * y],
        [t * x * y + s * z, t * y * y + c,     t * y * z - s * x],
        [t * x * z - s * y, t * y * z + s * x, t * z * z + c    ]
    ], dtype=np.float32)


def render_rock_cell(
    tex_lime, lum_lime, tex_gran, lum_gran,
    planes_n, planes_d, offset_v, rot_m,
    size_hi=192, size_lo=64, burning=True, scale_fit=1.18,
    char_seed=0.0, soot_strength=0.65
):
    coords = np.linspace(-scale_fit, scale_fit, size_hi, dtype=np.float32)
    gx, gy = np.meshgrid(coords, coords)
    z = np.full_like(gx, 1.45)
    hit = np.zeros(gx.shape, dtype=bool)
    active = (gx * gx + gy * gy) < (1.16 * 1.16)
    rot_t = rot_m.T

    def eval_world(wx, wy, wz):
        p_w = np.stack([wx, wy, wz], axis=-1)
        p_l = p_w @ rot_t
        return rock_sdf(p_l, planes_n, planes_d, offset_v)

    for _ in range(44):
        if not np.any(active):
            break
        d, _, _ = eval_world(gx, gy, z)
        newly_hit = active & (d < 0.0022)
        hit |= newly_hit
        active &= ~newly_hit
        z = np.where(active, z - np.maximum(d * 0.72, 0.011), z)
        active &= (z > -1.35)

    for _ in range(3):
        d, _, _ = eval_world(gx, gy, z)
        z = np.where(hit, z - d * 0.65, z)

    out = np.zeros((size_hi, size_hi, 4), dtype=np.float32)
    if not np.any(hit):
        return Image.new('RGBA', (size_lo, size_lo), (0, 0, 0, 0))

    eps = 0.009
    d_xp, _, _ = eval_world(gx + eps, gy, z)
    d_xm, _, _ = eval_world(gx - eps, gy, z)
    d_yp, _, _ = eval_world(gx, gy + eps, z)
    d_ym, _, _ = eval_world(gx, gy - eps, z)
    d_zp, _, _ = eval_world(gx, gy, z + eps)
    d_zm, _, _ = eval_world(gx, gy, z - eps)
    nx = d_xp - d_xm; ny = d_yp - d_ym; nz = d_zp - d_zm
    nlen = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    nx /= nlen; ny /= nlen; nz /= nlen

    p_w = np.stack([gx, gy, z], axis=-1)
    p_l = p_w @ rot_t
    n_l = np.stack([nx, ny, nz], axis=-1) @ rot_t
    _, edge_ridge, n_rock = rock_sdf(p_l, planes_n, planes_d, offset_v)

    # Photographic Gondor pale weathered limestone + fractured granite grain!
    rgb_lime, lum_l = sample_triplanar(tex_lime, lum_lime, p_l[..., 0], p_l[..., 1], p_l[..., 2],
                                       n_l[..., 0], n_l[..., 1], n_l[..., 2], scale=0.42)
    rgb_gran, lum_g = sample_triplanar(tex_gran, lum_gran, p_l[..., 0], p_l[..., 1], p_l[..., 2],
                                       n_l[..., 0], n_l[..., 1], n_l[..., 2], scale=0.52)

    # Authentic pale Gondor weathered limestone-grey (like Minas Tirith blocks & trebuchet ammo!)
    raw_stone = rgb_lime * 0.65 + rgb_gran * 0.35
    stone_lum = lum_l * 0.65 + lum_g * 0.35
    # Normalize slight warm limestone palette + subtle natural mineral mottling
    mean_l = np.mean(raw_stone[hit]) + 1e-4
    stone_rgb = raw_stone * (0.76 / mean_l) * np.array([1.03, 1.00, 0.94], dtype=np.float32)
    # Brighter freshly-chipped limestone along fractured facet corners!
    stone_rgb = np.clip(stone_rgb * (1.0 + edge_ridge[..., None] * 0.18 + n_rock[..., None] * 0.08), 0.0, 1.0)

    # Crisp micro-bump from real rock grain
    gy_t, gx_t = np.gradient(stone_lum)
    nx_b = nx - gx_t * 1.15
    ny_b = ny - gy_t * 1.15
    nz_b = nz
    nb_len = np.sqrt(nx_b * nx_b + ny_b * ny_b + nz_b * nz_b) + 1e-6
    nx_b /= nb_len; ny_b /= nb_len; nz_b /= nb_len

    # Localized burning pitch / tar-soaked scorch patch on ONE side of the boulder (NO wireframe lines!)
    lx, ly, lz = p_l[..., 0], p_l[..., 1], p_l[..., 2]
    pitch_noise = fbm3d(p_l + np.array([char_seed, 2.7, -1.9], dtype=np.float32))
    # Focused pitch-dip patch on the -X/+Y flank of the stone
    pitch_field = (-0.65 * lx + 0.38 * ly + 0.15 * lz) + 0.55 * pitch_noise - 0.18
    soot = np.clip((pitch_field + 0.24) * 1.85, 0.0, 1.0) * soot_strength
    soot = soot * soot * (3.0 - 2.0 * soot)

    # Charred black-brown soot & tar crust on the pitch side, crisp pale limestone on the rest!
    albedo = stone_rgb * (1.0 - soot[..., None] * 0.78) + np.array([0.075, 0.062, 0.055], dtype=np.float32) * (soot[..., None] * 0.78)

    # True 3D directional sunlight + cool Pelennor sky ambient + warm olive-earth bounce + cavity AO
    ndotl = np.clip(nx_b * SUN_DIR[0] + ny_b * SUN_DIR[1] + nz_b * SUN_DIR[2], 0.0, 1.0)
    ndoth = np.clip(nx_b * HALF_VEC[0] + ny_b * HALF_VEC[1] + nz_b * HALF_VEC[2], 0.0, 1.0)
    sky_fill = np.clip(0.5 - 0.5 * ny_b, 0.0, 1.0)
    gnd_bounce = np.clip(0.5 + 0.5 * ny_b, 0.0, 1.0)
    cavity_ao = np.clip(0.84 + 0.24 * n_rock, 0.55, 1.05) * np.clip(0.58 + 0.45 * nz, 0.45, 1.04)

    sun_col = np.array([1.26, 1.17, 1.00], dtype=np.float32)
    sky_col = np.array([0.42, 0.48, 0.58], dtype=np.float32)
    gnd_col = np.array([0.38, 0.35, 0.24], dtype=np.float32)

    lit = albedo * (
        ndotl[..., None] * sun_col
        + (0.44 * sky_fill[..., None] * sky_col + 0.28 * gnd_bounce[..., None] * gnd_col + 0.18) * cavity_ao[..., None]
    )
    # Matte mineral highlight on sunlit stone faces (tarred patches have slightly glossier pitch sheen)
    spec = (ndoth ** 20) * (0.12 + 0.10 * soot)
    lit += spec[..., None] * sun_col

    if burning:
        # Realistic burning pitch ember glow ONLY deep inside the scorched pitch patch (subtle, organic, NOT magma veins!)
        hot_core = np.clip((pitch_field - 0.12) * 2.4 + 0.35 * sample_noise3d(p_l + 5.1, 6.2), 0.0, 1.0)
        hot_core = np.power(hot_core, 2.2)
        # Warm orange firelight bouncing subtly onto adjacent limestone facets near the burning pitch!
        fire_bounce = np.clip((pitch_field + 0.45) * 1.15, 0.0, 1.0) * (0.55 - 0.35 * ndotl)
        lit += albedo * fire_bounce[..., None] * np.array([0.75, 0.28, 0.05], dtype=np.float32)
        # Glowing coal-orange to bright amber burning pitch pocket
        em_r = np.clip(hot_core * 2.1, 0.0, 1.0)
        em_g = np.clip((hot_core - 0.22) * 1.35, 0.0, 1.0)
        em_b = np.clip((hot_core - 0.62) * 1.6, 0.0, 0.7)
        lit += np.stack([em_r, em_g, em_b], axis=-1) * 1.05 * hot_core[..., None]

    out[hit, :3] = np.clip(lit[hit], 0.0, 1.0) * 255.0
    out[hit, 3] = 255.0
    im_hi = Image.fromarray(np.uint8(np.clip(out, 0, 255)), 'RGBA')
    return im_hi.resize((size_lo, size_lo), Image.Resampling.LANCZOS)


def main():
    tex_lime, lum_lime = load_tile_tex(RAW_DIR / 'ai_tex_white_ashlar.jpg', 256)
    tex_gran, lum_gran = load_tile_tex(RAW_DIR / 'ai_tex_granite_crag.jpg', 256)

    sheet = Image.new('RGBA', (64 * 8, 64 * 2), (0, 0, 0, 0))

    # Row 0: 8 seamless 3D-lit tumble angles of an authentic rough-hewn Gondor limestone siege boulder!
    planes_n, planes_d = make_rock_planes(seed=2026, n_planes=15, elong=(1.14, 0.90, 0.96))
    tumble_axis = np.array([0.38, 0.86, 0.34], dtype=np.float32)
    base_tilt = rot_matrix([1.0, 0.18, 0.0], 0.42)
    offset_main = np.array([1.3, 2.7, 0.9], dtype=np.float32)
    for i in range(8):
        ang = (i / 8.0) * math.pi * 2.0
        rm = rot_matrix(tumble_axis, ang) @ base_tilt
        cell_im = render_rock_cell(
            tex_lime, lum_lime, tex_gran, lum_gran,
            planes_n, planes_d, offset_main, rm,
            size_hi=192, size_lo=64, burning=True, scale_fit=1.14, char_seed=1.8, soot_strength=0.72
        )
        sheet.paste(cell_im, (i * 64, 0))

    # Row 1: 8 distinct shattered pale Gondor limestone & soot-singed masonry debris chunks!
    for i in range(8):
        rng_i = np.random.default_rng(9100 + i * 41)
        elong = (rng_i.uniform(1.18, 1.52), rng_i.uniform(0.52, 0.84), rng_i.uniform(0.62, 0.92))
        pn, pd = make_rock_planes(seed=3400 + i * 59, n_planes=10, elong=elong)
        ax = rng_i.normal(size=3).astype(np.float32)
        rm = rot_matrix(ax, rng_i.uniform(0, math.pi * 2))
        off_v = rng_i.uniform(-4.0, 4.0, size=3).astype(np.float32)
        cell_im = render_rock_cell(
            tex_lime, lum_lime, tex_gran, lum_gran,
            pn, pd, off_v, rm,
            size_hi=144, size_lo=64, burning=(i < 2), scale_fit=1.36,
            char_seed=float(i) * 1.3, soot_strength=(0.55 if i < 3 else 0.18)
        )
        sheet.paste(cell_im, (i * 64, 64))

    out_path = GAME_DIR / 'boulder_sheet.png'
    sheet.save(out_path, optimize=True)
    bg = Image.new('RGBA', (sheet.width * 3, sheet.height * 3), (112, 114, 64, 255))
    bg.alpha_composite(sheet.resize((sheet.width * 3, sheet.height * 3), Image.Resampling.NEAREST))
    bg.convert('RGB').save(RAW_DIR / 'boulder_sheet_preview.jpg', quality=94)
    print(f'Saved {out_path} ({sheet.width}x{sheet.height}, {out_path.stat().st_size // 1024} KB) & boulder_sheet_preview.jpg')


if __name__ == '__main__':
    main()
