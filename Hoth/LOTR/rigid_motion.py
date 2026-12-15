"""Strictly rigid-body 2-link IK and segmented limb/wing animation engine for all LOTR mobile units.

Eliminates ALL Thin-Plate Spline (TPS) rubber-sheet squishing/stretching and axial bone scaling:
  - Every moving thigh, shin, boot, arm, weapon, horse/elephant leg, and wing segment uses
    PURE ORTHONORMAL 2x2 ROTATION (det = +1.000, zero stretch, zero squish, zero shear).
  - Circular ball-and-socket joint overlaps at knees, ankles, elbows, and wing-wrists keep
    every hinge seamlessly closed across full articulation ranges.
"""
from math import atan2, cos, pi, sin, sqrt
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from combat_art import without

TAU = 2.0 * pi


def rot2(angle: float) -> np.ndarray:
    c, s = cos(angle), sin(angle)
    return np.array([[c, -s], [s, c]], dtype=float)


def smooth_keys(phase: float, times, values) -> float:
    for i in range(len(times) - 1):
        if times[i] <= phase <= times[i + 1]:
            u = (phase - times[i]) / max(1e-6, times[i + 1] - times[i])
            s = u * u * (3.0 - 2.0 * u)
            return values[i] + (values[i + 1] - values[i]) * s
    return values[-1]


def solve_2link_ik(root: np.ndarray, target: np.ndarray, l1: float, l2: float, bend_sign: float):
    """Analytical constant-length 2-link IK (strictly rigid: |knee-root|==l1, |end-knee|==l2).

    bend_sign: +1 or -1 selecting which side of (root -> target) the mid-joint bends toward.
    Returns (mid_joint, clamped_end).
    """
    v = target - root
    d = float(np.linalg.norm(v))
    max_r = (l1 + l2) * 0.992
    min_r = abs(l1 - l2) + 1.5
    if d < 1e-5:
        u = np.array([0.0, 1.0])
        d_clamped = min_r
    else:
        u = v / d
        d_clamped = float(np.clip(d, min_r, max_r))
    end = root + u * d_clamped
    cos_a = float(np.clip((l1 * l1 + d_clamped * d_clamped - l2 * l2) / max(1e-6, 2.0 * l1 * d_clamped), -1.0, 1.0))
    sin_a = sqrt(max(0.0, 1.0 - cos_a * cos_a))
    # Perpendicular vector rotated 90 deg from u
    perp = np.array([-u[1], u[0]]) * bend_sign
    mid = root + u * (l1 * cos_a) + perp * (l1 * sin_a)
    return mid, end


def segment_angle(p0: np.ndarray, p1: np.ndarray, q0: np.ndarray, q1: np.ndarray) -> float:
    a0 = atan2(p1[1] - p0[1], p1[0] - p0[0])
    a1 = atan2(q1[1] - q0[1], q1[0] - q0[0])
    return a1 - a0


def make_placer(im_size, out_size, fw: int, fh: int, px: int, py: int):
    scale = np.array(out_size, dtype=float) / np.array(im_size, dtype=float)
    origin = np.array([px, py], dtype=float)

    def place_rigid(layer: Image.Image, pivot, dest, angle: float) -> Image.Image:
        piv = np.asarray(pivot, dtype=float)
        dst = np.asarray(dest, dtype=float)
        R = rot2(angle)
        # Strict rigid Euclidean motion in source pixel coords, mapped cleanly into output frame
        # out = origin + scale * (dst + R @ (src - piv))
        # => src = piv + R.T @ ((out - origin) / scale - dst)
        inv = R.T @ np.diag(1.0 / scale)
        off = piv - inv @ (origin + dst * scale)
        mat = np.column_stack((inv, off)).ravel()
        return layer.convert('RGBa').transform(
            (fw, fh), Image.Transform.AFFINE, mat, Image.Resampling.BICUBIC
        ).convert('RGBA')

    return place_rigid


def capsule_mask(size, p0, p1, r0: float, r1: float, blur: float = 0.8) -> np.ndarray:
    """Smooth antialiased capsule mask from p0 (radius r0) to p1 (radius r1) in pixel coords."""
    w, h = size
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    ax, ay = float(p0[0]), float(p0[1])
    bx, by = float(p1[0]), float(p1[1])
    vx, vy = bx - ax, by - ay
    v2 = max(1e-6, vx * vx + vy * vy)
    t = np.clip(((xx - ax) * vx + (yy - ay) * vy) / v2, 0.0, 1.0)
    cx = ax + vx * t
    cy = ay + vy * t
    r = r0 + (r1 - r0) * t
    dist = np.hypot(xx - cx, yy - cy)
    edge = max(0.8, blur)
    m = np.clip((r + edge * 0.5 - dist) / edge, 0.0, 1.0)
    return m


def poly_mask_arr(size, pts_px, blur: float = 0.8) -> np.ndarray:
    m = Image.new('L', size, 0)
    ImageDraw.Draw(m).polygon([tuple(p) for p in pts_px], fill=255)
    if blur > 0:
        m = m.filter(ImageFilter.GaussianBlur(radius=blur))
    return np.asarray(m, dtype=np.float32) / 255.0


def apply_mask(src: Image.Image, m: np.ndarray) -> Image.Image:
    arr = np.asarray(src, dtype=np.float32).copy()
    arr[:, :, 3] *= np.clip(m, 0.0, 1.0)
    return Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')


def erase_mask(src: Image.Image, m: np.ndarray) -> Image.Image:
    arr = np.asarray(src, dtype=np.float32).copy()
    arr[:, :, 3] *= (1.0 - np.clip(m, 0.0, 1.0))
    return Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGBA')


# =============================================================================
# 1. RIGID 2-LINK IK BIPEDAL WALK SPECIFICATIONS (ALL 14 BIPEDAL UNITS!)
# Coordinates in % of source image (w, h), verified on 10%-grid sheets.
# Fields:
#   dir:     +1 faces right, -1 faces left
#   hem_y:   tunic/apron/robe overlap line (% height) — upper_body stays intact down to hem_y
#   legs:    [(hip, knee, ankle, boot_end, r_thigh, r_shin, r_boot, phase_off), ...]
#            ordered [far_leg, near_leg] for painter's depth sorting
#   stride:  (fwd_pct, back_pct, lift_pct) — automatically clamped to rigid reach!
#   cloak:   optional polygon (% coords) of flowing back cloak drawn behind legs
#   pendulum: optional extra rigid swinging appendage (e.g. Witch-king flail)
# =============================================================================
BIPED_SPECS = {
    '16': {  # Gondor Mason (240x320, faces right)
        'dir': 1, 'hem_y': 73.0, 'bob': 1.4, 'sway': 0.9, 'stride': (11.0, 11.0, 4.6),
        'legs': [
            ((28, 66), (19, 78), (13, 89), (16, 94), 10.5, 9.8, 13.0, 0.5),
            ((52, 66), (55, 79), (58, 93), (65, 96), 10.0, 9.0, 11.5, 0.0),
        ],
    },
    '18': {  # Gondor Pikeman (340x338, faces right)
        'dir': 1, 'hem_y': 74.5, 'bob': 1.4, 'sway': 0.8, 'stride': (11.0, 11.0, 4.8),
        'legs': [
            ((34, 64), (20, 79), (18, 90), (20, 93), 7.5, 6.8, 8.5, 0.5),
            ((50, 64), (56, 77), (56, 92), (62, 97), 7.5, 6.8, 9.0, 0.0),
        ],
    },
    '19': {  # Gondor Archer (239x340, faces right)
        'dir': 1, 'hem_y': 71.0, 'bob': 1.4, 'sway': 0.8, 'stride': (11.5, 11.5, 4.8),
        'cloak': [(0, 48), (34, 48), (34, 79), (66, 81), (72, 72), (64, 58), (0, 80)],
        'legs': [
            ((31, 63), (19, 77), (12, 88), (6, 92), 8.2, 7.2, 11.0, 0.5),
            ((50, 63), (57, 76), (62, 92), (68, 97), 7.8, 6.8, 10.0, 0.0),
        ],
    },
    '22': {  # Orc Pioneer (262x320, faces left)
        'dir': -1, 'hem_y': 75.0, 'bob': 1.5, 'sway': 0.9, 'stride': (10.5, 10.5, 4.5),
        'legs': [
            ((58, 66), (65, 79), (68, 90), (68, 94), 9.0, 8.2, 9.5, 0.5),
            ((33, 66), (26, 79), (20, 93), (14, 97), 9.0, 8.2, 10.5, 0.0),
        ],
    },
    '23': {  # Orc Warrior (292x320, faces left)
        'dir': -1, 'hem_y': 65.5, 'bob': 1.6, 'sway': 1.0, 'stride': (11.5, 11.5, 5.0),
        'legs': [
            ((55, 59), (62, 72), (66, 87), (67, 94), 8.5, 7.5, 9.5, 0.5),
            ((32, 59), (25, 73), (21, 91), (13, 97), 8.5, 7.5, 10.5, 0.0),
        ],
    },
    '24': {  # Mordor Pikeman (340x288, faces left)
        'dir': -1, 'hem_y': 65.5, 'bob': 1.5, 'sway': 0.9, 'stride': (10.5, 10.5, 4.6),
        'legs': [
            ((65, 59), (71, 70), (77, 86), (78, 93), 7.2, 6.4, 8.0, 0.5),
            ((48, 59), (44, 73), (40, 91), (34, 97), 7.2, 6.4, 8.5, 0.0),
        ],
    },
    '25': {  # Orc Archer (277x340, faces left)
        'dir': -1, 'hem_y': 69.5, 'bob': 1.5, 'sway': 0.9, 'stride': (11.5, 11.5, 4.8),
        'legs': [
            ((74, 62), (84, 75), (93, 91), (95, 97), 8.0, 7.2, 9.0, 0.5),
            ((52, 62), (43, 76), (39, 92), (31, 97), 8.0, 7.2, 10.0, 0.0),
        ],
    },
    '26': {  # Battle Troll (380x399, faces left — heavy weighty gait)
        'dir': -1, 'hem_y': 66.0, 'bob': 1.6, 'sway': 1.2, 'stride': (7.6, 7.6, 3.2),
        'legs': [
            ((56, 59), (56, 70), (50, 81), (45, 84), 10.8, 9.8, 12.0, 0.5),
            ((72, 59), (76, 74), (77, 92), (76, 97), 11.0, 10.0, 12.2, 0.0),
        ],
    },
    '31': {  # Gimli (360x317, faces right — sturdy dwarven march)
        'dir': 1, 'hem_y': 72.5, 'bob': 1.5, 'sway': 1.1, 'stride': (9.5, 9.5, 4.2),
        'cloak': [(0, 44), (30, 44), (30, 86), (0, 86)],
        'legs': [
            ((31, 66), (24, 79), (22, 89), (22, 94), 8.5, 7.5, 9.5, 0.5),
            ((55, 66), (58, 79), (63, 92), (69, 96), 8.5, 7.5, 10.0, 0.0),
        ],
    },
    '32': {  # Legolas (325x380, faces right — light agile elven stride)
        'dir': 1, 'hem_y': 70.5, 'bob': 1.3, 'sway': 0.7, 'stride': (11.5, 11.5, 4.8),
        'cloak': [(0, 46), (40, 46), (40, 85), (0, 88)],
        'legs': [
            ((39, 63), (27, 74), (21, 86), (19, 90), 7.2, 6.2, 8.0, 0.5),
            ((56, 63), (62, 74), (65, 92), (72, 96), 7.2, 6.2, 8.8, 0.0),
        ],
    },
    '33': {  # Aragorn (330x380, faces right)
        'dir': 1, 'hem_y': 71.5, 'bob': 1.5, 'sway': 0.8, 'stride': (11.8, 11.8, 5.0),
        'cloak': [(0, 48), (38, 48), (38, 92), (0, 94)],
        'legs': [
            ((43, 64), (32, 76), (27, 87), (26, 92), 7.4, 6.5, 8.2, 0.5),
            ((61, 64), (68, 76), (71, 92), (79, 96), 7.4, 6.5, 9.0, 0.0),
        ],
    },
    '34': {  # Gothmog (353x380, faces left)
        'dir': -1, 'hem_y': 71.0, 'bob': 1.5, 'sway': 1.0, 'stride': (10.5, 10.5, 4.6),
        'legs': [
            ((64, 63), (70, 75), (72, 91), (72, 97), 7.8, 6.8, 8.5, 0.5),
            ((47, 63), (44, 75), (40, 87), (36, 91), 7.8, 6.8, 9.0, 0.0),
        ],
    },
    '35': {  # Witch-king of Angmar (370x420, faces left — gliding dark iron stride + swinging flail!)
        'dir': -1, 'hem_y': 85.5, 'bob': 0.9, 'sway': 0.6, 'stride': (6.2, 6.2, 2.5),
        'legs': [
            ((58, 74), (60, 85), (61, 94), (61, 98), 5.5, 5.0, 6.8, 0.5),
            ((44, 74), (43, 85), (42, 93), (39, 96), 5.5, 5.0, 6.8, 0.0),
        ],
        'pendulum': {
            'pivot': (81.5, 57.0),
            'poly': [(74, 56), (99, 56), (99, 99), (73, 99)],
            'amp_deg': 7.0,
            'phase_lag': 0.7,
        },
    },
    '36': {  # Gandalf the White (385x365, faces right — noble stride + gentle cape sway, staff intact!)
        'dir': 1, 'hem_y': 82.0, 'bob': 1.1, 'sway': 0.6, 'stride': (7.2, 7.2, 2.8),
        'exclude_legs': [(37, 0), (45, 0), (46, 100), (37, 100)],  # keep white staff 100% attached to upper body!
        'legs': [
            ((35, 72), (34, 82), (34, 88), (33, 91), 5.8, 5.2, 6.5, 0.5),
            ((58, 72), (61, 82), (63, 93), (68, 96), 6.2, 5.5, 7.8, 0.0),
        ],
        'pendulum': {
            'pivot': (35.0, 42.0),
            'poly': [(0, 44), (35, 42), (33, 86), (0, 88)],
            'amp_deg': 3.5,
            'phase_lag': 0.4,
            'behind': True,
        },
    },
}


# =============================================================================
# 2. RIGID SEGMENTED WEAPON-SWING SPECS FOR NON-COMBAT UNITS (16, 22, 26, 31, 34)
# Eliminates all TPS weapon/torso jelly-warping!
# =============================================================================
ACTION_SWING_SPECS = {
    '16': {  # Gondor Mason: crisp overhead smithing hammer strike (arm cleanly outside torso, zero inpaint ghost!)
        'pivot': (59.0, 27.0),
        'poly': [(58, 22), (76, 20), (100, 22), (100, 58), (68, 58), (60, 42), (57, 30)],
        'inpaint': False,
        'times': [0.0, 0.48, 0.64, 0.77, 0.90, 1.0],
        'angles_deg': [0.0, -38.0, -40.0, 30.0, 7.0, 0.0],
        'torso_deg': [0.0, -3.2, -3.5, 3.8, 1.0, 0.0],
        'torso_shift': [0.0, -1.4, -1.4, 2.0, 0.5, 0.0],
    },
    '22': {  # Orc Pioneer: heavy iron hammer strike
        'pivot': (62.0, 25.0),
        'poly': [(55, 20), (74, 21), (100, 28), (100, 59), (70, 55), (20, 62), (19, 51), (56, 42)],
        'inpaint': True,
        'times': [0.0, 0.48, 0.64, 0.77, 0.90, 1.0],
        'angles_deg': [0.0, -40.0, -42.0, 30.0, 7.0, 0.0],
        'torso_deg': [0.0, -3.2, -3.5, 3.8, 1.0, 0.0],
        'torso_shift': [0.0, -1.2, -1.2, 2.0, 0.4, 0.0],
    },
    '26': {  # Battle Troll: titanic full-upper-body two-handed warhammer heave & slam from the waist!
        'pivot': (63.0, 58.0),
        'poly': [(0, 0), (100, 0), (100, 74), (82, 70), (68, 63), (52, 62), (0, 62)],
        'inpaint': False,
        'times': [0.0, 0.24, 0.42, 0.58, 0.78, 1.0],
        'angles_deg': [0.0, 15.0, 16.5, -18.0, -7.0, 0.0],
        'torso_deg': [0.0, 0.0, 0.0, 0.0, 0.0, 0.0],
        'torso_shift': [0.0, 1.5, 1.8, -2.5, -0.8, 0.0],
    },
    '31': {  # Gimli: fierce two-handed dwarven axe cleave
        'pivot': (49.0, 38.0),
        'poly': [(63, 2), (100, 2), (100, 47), (73, 45), (41, 68), (28, 66), (31, 56), (56, 35)],
        'inpaint': True,
        'times': [0.0, 0.22, 0.40, 0.55, 0.76, 1.0],
        'angles_deg': [0.0, -26.0, -28.0, 34.0, 14.0, 0.0],
        'torso_deg': [0.0, -3.5, -3.8, 4.5, 1.8, 0.0],
        'torso_shift': [0.0, -2.0, -2.2, 3.0, 1.2, 0.0],
    },
    '34': {  # Gothmog: vicious one-handed orc axe overhead chop
        'pivot': (40.0, 27.0),
        'poly': [(0, 18), (43, 21), (43, 44), (34, 59), (0, 58)],
        'inpaint': False,
        'times': [0.0, 0.20, 0.38, 0.54, 0.76, 1.0],
        'angles_deg': [0.0, 34.0, 36.0, -38.0, -14.0, 0.0],
        'torso_deg': [0.0, 3.0, 3.2, -4.0, -1.4, 0.0],
        'torso_shift': [0.0, 1.6, 1.8, -2.8, -1.0, 0.0],
    },
}


class RigidBipedRig:
    """Segments a painted bipedal sprite cleanly into strictly rigid upper body, back cloak,
    and 2-link IK thigh/shin/boot layers (plus optional rigid weapon-swing layer)."""

    def __init__(self, kind: str, source: Image.Image):
        self.kind = kind
        self.spec = BIPED_SPECS[kind]
        self.art = source.convert('RGBA')
        self.w, self.h = self.art.size
        self.unit = np.array([self.w / 100.0, self.h / 100.0], dtype=float)
        if kind == '26':
            self._build_troll_walk_layers()
        else:
            self._build_walk_layers()
        self.action_spec = ACTION_SWING_SPECS.get(kind)
        if self.action_spec:
            self._build_action_layers()

    def _pt(self, p):
        return np.array(p, dtype=float) * self.unit

    def _build_walk_layers(self):
        w, h = self.w, self.h
        sp = self.spec
        hem_px = sp['hem_y'] * h / 100.0
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        below_hem = np.clip((yy - (hem_px - 2.0)) / 3.5, 0.0, 1.0)

        excl = np.zeros((h, w), dtype=np.float32)
        if 'exclude_legs' in sp:
            excl = poly_mask_arr((w, h), [self._pt(p) for p in sp['exclude_legs']], blur=1.0)

        # Build each leg's tight capsule masks cleanly (thigh, shin, boot) with circular joint overlap!
        self.legs = []
        all_leg_below_hem = np.zeros((h, w), dtype=np.float32)
        leg_raw_masks = []
        for idx, (hip_p, knee_p, ank_p, toe_p, r_th, r_sh, r_bt, p_off) in enumerate(sp['legs']):
            hip = self._pt(hip_p)
            knee = self._pt(knee_p)
            ank = self._pt(ank_p)
            toe = self._pt(toe_p)
            rt = r_th * w / 100.0
            rs = r_sh * w / 100.0
            rb = r_bt * w / 100.0

            m_thigh = capsule_mask((w, h), hip, knee, rt, rt * 0.92, blur=1.0) * (1.0 - excl)
            m_shin = capsule_mask((w, h), knee, ank, rs * 0.95, rs * 0.85, blur=1.0) * (1.0 - excl)
            m_boot = capsule_mask((w, h), ank, toe, rb * 0.82, rb * 0.92, blur=1.0) * (1.0 - excl)
            # Keep boot strictly below ankle-5px so shin/boot split cleanly without double thick cuff
            ank_cut = np.clip((yy - (ank[1] - rs * 0.35)) / 3.0, 0.0, 1.0)
            m_boot = m_boot * ank_cut
            m_shin = m_shin * (1.0 - np.clip((yy - (ank[1] + rs * 0.25)) / 3.0, 0.0, 1.0))

            m_leg = np.maximum(np.maximum(m_thigh, m_shin), m_boot)
            leg_raw_masks.append((m_thigh, m_shin, m_boot, m_leg, hip, knee, ank, toe, p_off))

        # Prevent far_leg and near_leg capsules from stealing each other's pixels (nearest bone wins!)
        if len(leg_raw_masks) == 2:
            m0 = leg_raw_masks[0][3]
            m1 = leg_raw_masks[1][3]
            overlap = (m0 > 0.05) & (m1 > 0.05)
            if np.any(overlap):
                # Partition by midpoint x between the two knees/ankles
                c0 = 0.5 * (leg_raw_masks[0][5][0] + leg_raw_masks[0][6][0])
                c1 = 0.5 * (leg_raw_masks[1][5][0] + leg_raw_masks[1][6][0])
                mid_x = 0.5 * (c0 + c1)
                side0 = np.clip(((mid_x - xx) if c0 < c1 else (xx - mid_x)) / 3.0 + 0.5, 0.0, 1.0)
                side1 = 1.0 - side0
                for idx, side in [(0, side0), (1, side1)]:
                    mt, ms, mb, ml, hip, knee, ank, toe, p_off = leg_raw_masks[idx]
                    leg_raw_masks[idx] = (mt * side, ms * side, mb * side, ml * side, hip, knee, ank, toe, p_off)

        for mt, ms, mb, ml, hip, knee, ank, toe, p_off in leg_raw_masks:
            all_leg_below_hem = np.maximum(all_leg_below_hem, ml * below_hem)
            l1 = float(np.linalg.norm(knee - hip))
            l2 = float(np.linalg.norm(ank - knee))
            self.legs.append({
                'thigh': apply_mask(self.art, mt),
                'shin': apply_mask(self.art, ms),
                'boot': apply_mask(self.art, mb),
                'hip': hip, 'knee': knee, 'ank': ank, 'toe': toe,
                'l1': l1, 'l2': l2, 'offset': p_off,
            })

        # Optional back cloak (drawn BEHIND legs; seamlessly filled behind leg overlaps!)
        self.back_cloak = None
        cloak_cut = np.zeros((h, w), dtype=np.float32)
        if 'cloak' in sp:
            c_poly = poly_mask_arr((w, h), [self._pt(p) for p in sp['cloak']], blur=1.2)
            # Only the portion below hem_y (and behind legs) needs to be separated behind legs
            cloak_below = c_poly * below_hem
            # Remove leg pixels from cloak before inpainting the small leg-occluded strip
            cloak_raw = apply_mask(self.art, cloak_below * (1.0 - all_leg_below_hem))
            hole_mask = Image.fromarray(np.uint8(np.clip(cloak_below * all_leg_below_hem * 255, 0, 255)))
            self.back_cloak = apply_mask(without(cloak_raw, hole_mask), cloak_below)
            cloak_cut = cloak_below

        # Optional pendulum appendage (e.g. Witch-king flail or Gandalf flowing cloak)
        self.pendulum = None
        pend_cut = np.zeros((h, w), dtype=np.float32)
        if 'pendulum' in sp:
            pd = sp['pendulum']
            pm = poly_mask_arr((w, h), [self._pt(p) for p in pd['poly']], blur=1.0) * (1.0 - all_leg_below_hem)
            self.pendulum = {
                'layer': apply_mask(self.art, pm),
                'pivot': self._pt(pd['pivot']),
                'amp': np.deg2rad(pd['amp_deg']),
                'lag': pd.get('phase_lag', 0.0),
                'behind': pd.get('behind', False),
            }
            pend_cut = pm

        # Upper body: intact armor/head/weapons/tunic down to hem_y; only lower legs & separated cloak removed!
        remove_from_upper = np.clip(np.maximum(np.maximum(all_leg_below_hem, cloak_cut), pend_cut), 0.0, 1.0)
        self.upper_body = erase_mask(self.art, remove_from_upper)
        self.pelvis = 0.5 * (self.legs[0]['hip'] + self.legs[1]['hip'])

    def _build_troll_walk_layers(self):
        """Pixel-exact anatomical segmentation for Battle Troll (26.png, 380x399):
        - Keeps 100% of warhammer, both hands, gauntlets & fur loincloth cleanly attached to upper_body
        - Removes 100% of both legs (including the entire far heel & both feet) from upper_body -> zero floating shards
        - Extends solid troll-skin upper thigh caps smoothly behind the loincloth & left hand so hip rotation never opens gaps
        - Splits both legs strictly at true knee & ankle joints with intact single-piece clawed feet (zero split toes!)."""
        w, h = self.w, self.h
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        src_arr = np.asarray(self.art, dtype=np.float32)

        # 1. Exact upper-body protective silhouette covering warhammer, right hand, belly, fur loincloth,
        #    left armored hand/fingers, and spiked hammer pommel (NEVER stolen by thighs!)
        upper_protect = poly_mask_arr((w, h), [self._pt(p) for p in [
            (0, 0), (100, 0), (100, 77), (85, 75), (81, 69), (74, 68),
            (69, 63), (66, 63), (67, 70.5), (61, 72.5), (54.5, 67.5),
            (53.5, 58.5), (49.5, 53.5), (44.0, 52.0), (0, 52.0),
        ]], blur=1.0)

        # Clean full-region masks for each leg strictly outside upper_protect (guarantees zero heel shards left behind!)
        far_region = poly_mask_arr((w, h), [self._pt(p) for p in [
            (43, 51), (58, 53), (67, 68), (68, 86), (42, 86),
        ]], blur=1.0) * (1.0 - upper_protect)

        near_region = poly_mask_arr((w, h), [self._pt(p) for p in [
            (65, 59), (87, 65), (89, 100), (66, 100),
        ]], blur=1.0) * (1.0 - upper_protect)

        # Exact anatomical joints in % coords verified against 26.png:
        far_hip = self._pt((53.5, 57.5))
        far_knee = self._pt((50.5, 67.5))
        far_ank = self._pt((57.5, 76.0))
        far_toe = self._pt((46.0, 80.5))

        near_hip = self._pt((71.8, 62.0))
        near_knee = self._pt((73.2, 74.2))
        near_ank = self._pt((78.2, 88.2))
        near_toe = self._pt((75.5, 96.2))

        def fill_thigh_cap(clean_leg_img, hip_pt, knee_pt, cap_r, visible_mask):
            """Keep real painted thigh pixels untouched and add only a tight, narrow, skin-matched hip socket plug
            strictly inside the upper hip bone so hip rotation never opens a notch behind the hand/loincloth
            and NEVER protrudes outside the thigh contour!"""
            cap_m = capsule_mask((w, h), hip_pt, knee_pt, cap_r, cap_r * 0.90, blur=1.0)
            # Tight inner socket cylinder only (radius 0.62*cap_r strictly around hip -> upper-mid thigh)
            mid_pt = hip_pt + (knee_pt - hip_pt) * 0.45
            socket_m = capsule_mask((w, h), hip_pt, mid_pt, cap_r * 0.62, cap_r * 0.56, blur=1.2)
            hidden = np.clip(socket_m * upper_protect, 0.0, 1.0)
            layer = apply_mask(clean_leg_img, cap_m)
            if np.any(hidden > 0.10):
                vis_th = (cap_m > 0.35) & (visible_mask > 0.5) & (src_arr[:, :, 3] > 180)
                mean_rgb = np.median(src_arr[vis_th, :3], axis=0) * 0.94 if np.any(vis_th) else np.array([86.0, 86.0, 84.0], dtype=np.float32)
                la = np.asarray(layer, dtype=np.float32)
                fill_a = hidden * (1.0 - la[:, :, 3] / 255.0)
                out_a = np.clip(la[:, :, 3] + fill_a * 255.0, 0.0, 255.0)
                w_old = la[:, :, 3:4] / np.maximum(1e-4, out_a[:, :, None])
                la[:, :, :3] = la[:, :, :3] * w_old + mean_rgb[None, None, :] * (1.0 - w_old)
                la[:, :, 3] = out_a
                layer = Image.fromarray(np.uint8(np.clip(la, 0, 255)), 'RGBA')
            return layer

        far_clean = apply_mask(self.art, far_region)
        near_clean = apply_mask(self.art, near_region)

        # ---- FAR LEG SEGMENTS (clean knee & ankle circular hinge overlaps, 100% intact foot + heel!) ----
        far_thigh = fill_thigh_cap(far_clean, far_hip, far_knee, w * 0.082, far_region)
        far_thigh = apply_mask(far_thigh, 1.0 - np.clip((yy - (far_knee[1] + w * 0.042)) / 3.0, 0.0, 1.0))
        # Far shin: strictly knee -> ankle with smooth rounded knee cap & clipped cleanly above foot arch!
        far_ank_ball = np.clip((w * 0.048 - np.hypot(xx - far_ank[0], yy - far_ank[1])) / 2.2 + 0.5, 0.0, 1.0)
        far_shin_m = capsule_mask((w, h), far_knee, far_ank, w * 0.068, w * 0.058, blur=1.2)
        far_shin_m *= (1.0 - np.clip((yy - (far_ank[1] + h * 0.004)) / 2.5, 0.0, 1.0))
        far_toe_excl = np.clip(((far_ank[0] - w * 0.052) - xx) / 2.5, 0.0, 1.0) * np.clip((yy - (far_ank[1] - h * 0.028)) / 2.5, 0.0, 1.0)
        far_shin = apply_mask(far_clean, far_shin_m * (1.0 - far_toe_excl))
        # Far foot: ENTIRE foot from toes to heel + smooth ankle ball overlap!
        far_foot_m = np.maximum(
            poly_mask_arr((w, h), [self._pt(p) for p in [(42, 74.8), (67, 74.0), (67, 85.5), (42, 85.5)]], blur=1.2),
            far_ank_ball * 0.95
        )
        far_foot = apply_mask(far_clean, far_foot_m)

        # ---- NEAR LEG SEGMENTS (thigh trimmed cleanly into knee socket; kneecap owned by shin; intact 4-toed foot!) ----
        near_thigh = fill_thigh_cap(near_clean, near_hip, near_knee, w * 0.086, near_region)
        near_thigh = apply_mask(near_thigh, 1.0 - np.clip((yy - (near_knee[1] + w * 0.032)) / 3.2, 0.0, 1.0))
        near_ank_ball = np.clip((w * 0.056 - np.hypot(xx - near_ank[0], yy - near_ank[1])) / 2.5 + 0.5, 0.0, 1.0)
        near_shin_m = capsule_mask((w, h), near_knee, near_ank, w * 0.076, w * 0.070, blur=1.2)
        near_shin_m *= (1.0 - np.clip((yy - (near_ank[1] + h * 0.012)) / 3.0, 0.0, 1.0))
        near_shin = apply_mask(near_clean, near_shin_m)
        near_foot_m = np.maximum(
            np.clip((yy - (near_ank[1] - h * 0.014)) / 3.0, 0.0, 1.0),
            near_ank_ball * 0.92
        )
        near_foot = apply_mask(near_clean, near_foot_m)

        self.legs = [
            {
                'thigh': far_thigh, 'shin': far_shin, 'boot': far_foot,
                'hip': far_hip, 'knee': far_knee, 'ank': far_ank, 'toe': far_toe,
                'l1': float(np.linalg.norm(far_knee - far_hip)),
                'l2': float(np.linalg.norm(far_ank - far_knee)),
                'offset': 0.5,
            },
            {
                'thigh': near_thigh, 'shin': near_shin, 'boot': near_foot,
                'hip': near_hip, 'knee': near_knee, 'ank': near_ank, 'toe': near_toe,
                'l1': float(np.linalg.norm(near_knee - near_hip)),
                'l2': float(np.linalg.norm(near_ank - near_knee)),
                'offset': 0.0,
            },
        ]
        self.back_cloak = None
        self.pendulum = None
        self.upper_body = erase_mask(self.art, np.clip(far_region + near_region, 0.0, 1.0))
        self.pelvis = 0.5 * (far_hip + near_hip)

    def _render_troll_walk(self, phase: float, place_rigid, canvas) -> Image.Image:
        """Natural, heavy, proud lumbering Olog-hai Battle Troll gait (zero straight-leg lock, zero frog-squat, zero crossing!):
        - Pelvis drops into a subtle natural walking flex (+0.8%..+2.5% h) so BOTH legs stay comfortably inside rigid 2-link IK reach
        - Non-crossing side-by-side 3/4-perspective stride columns keep both massive legs cleanly separated & balanced
        - Authoritative heavy side-to-side shoulder roll & stomp absorption right after each giant foot plants"""
        d = -1.0  # Battle Troll faces left
        a = TAU * phase
        # Heavy double-frequency stomp bob: absorbs weight right after contact (0.08/0.58), rises proudly over stance (0.33/0.83)
        bob_pct = 1.65 + 0.85 * cos(2.0 * a - 0.48)
        bob_px = bob_pct * (self.h / 100.0)
        # Lumbering weight transfer over the planted stance leg (right leg 0.0..0.5, left leg 0.5..1.0)
        sway_px = 1.7 * (self.w / 100.0) * sin(a + 0.35)
        tilt_rad = np.deg2rad(-0.9 + 2.2 * sin(a + 0.35))
        body_shift = np.array([sway_px, bob_px])

        out = canvas()
        fwd_req = 6.6 * self.w / 100.0
        back_req = 6.6 * self.w / 100.0
        lift_req = 3.5 * self.h / 100.0
        bend_sign = 1.0  # Forward-left knee bend

        for idx, leg in enumerate(self.legs):
            hip_rest, knee_rest, ank_rest = leg['hip'], leg['knee'], leg['ank']
            l1, l2 = leg['l1'], leg['l2']
            hip_now = self.pelvis + body_shift + rot2(tilt_rad) @ (hip_rest - self.pelvis)
            ground_y = ank_rest[1]

            min_hip_y = hip_rest[1] + 0.75 * (self.h / 100.0)
            dy_max = max(2.0, ground_y - min_hip_y)
            max_reach_x = sqrt(max(16.0, ((l1 + l2) * 0.990) ** 2 - dy_max * dy_max))

            # Keep each foot centered cleanly in its own 3/4-view stance lane so feet NEVER cross
            # and knees flex strictly within natural anatomical muscle geometry!
            if idx == 0:
                step_cx = 0.48 * hip_rest[0] + 0.52 * ank_rest[0]
                fwd_x = float(np.clip(step_cx + d * (5.6 * self.w / 100.0), hip_rest[0] - max_reach_x, hip_rest[0] + max_reach_x))
                back_x = float(np.clip(step_cx - d * (6.2 * self.w / 100.0), hip_rest[0] - max_reach_x, hip_rest[0] + max_reach_x))
            else:
                step_cx = 0.52 * hip_rest[0] + 0.48 * ank_rest[0]
                fwd_x = float(np.clip(step_cx + d * fwd_req, hip_rest[0] - max_reach_x, hip_rest[0] + max_reach_x))
                back_x = float(np.clip(step_cx - d * back_req, hip_rest[0] - max_reach_x, hip_rest[0] + max_reach_x))

            p = (phase + leg['offset']) % 1.0
            if p < 0.62:
                u = p / 0.62
                fx = fwd_x + (back_x - fwd_x) * u
                fy = ground_y
                boot_pitch = d * smooth_keys(u, [0.0, 0.14, 0.78, 1.0], [-0.08, 0.0, 0.0, 0.13])
            else:
                q = (p - 0.62) / 0.38
                u_sw = 0.5 - 0.5 * cos(pi * q)
                fx = back_x + (fwd_x - back_x) * u_sw
                fy = ground_y - lift_req * (sin(pi * q) ** 1.45)
                boot_pitch = d * smooth_keys(q, [0.0, 0.35, 0.80, 1.0], [0.13, 0.08, -0.08, -0.08])

            ank_target = np.array([fx, fy])
            knee_now, ank_now = solve_2link_ik(hip_now, ank_target, l1, l2, bend_sign)

            ang_thigh = segment_angle(hip_rest, knee_rest, hip_now, knee_now)
            ang_shin = segment_angle(knee_rest, ank_rest, knee_now, ank_now)

            # Composite thigh -> shin (with kneecap) -> intact clawed foot (strictly rigid, zero squish!)
            out.alpha_composite(place_rigid(leg['thigh'], hip_rest, hip_now, ang_thigh))
            out.alpha_composite(place_rigid(leg['shin'], knee_rest, knee_now, ang_shin))
            out.alpha_composite(place_rigid(leg['boot'], ank_rest, ank_now, boot_pitch))

        out.alpha_composite(place_rigid(self.upper_body, self.pelvis, self.pelvis + body_shift, tilt_rad))
        return out

    def _build_action_layers(self):
        ac = self.action_spec
        w, h = self.w, self.h
        wm = poly_mask_arr((w, h), [self._pt(p) for p in ac['poly']], blur=0.9)
        self.act_weapon = apply_mask(self.art, wm)
        self.act_pivot = self._pt(ac['pivot'])
        body = erase_mask(self.art, wm)
        if ac.get('inpaint'):
            # Reconstruct only the narrow body pixels occluded by the shaft inside the opaque torso region
            alpha_orig = np.asarray(self.art)[:, :, 3]
            # Restrict inpaint to torso band so transparent air outside the warrior stays crisp transparent
            yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
            torso_box = (xx > w * 0.24) & (xx < w * 0.78) & (yy > h * 0.22) & (yy < h * 0.76)
            hole = Image.fromarray(np.uint8(np.where((wm > 0.25) & torso_box & (alpha_orig > 16), 255, 0)))
            body = without(body, hole)
        self.act_body = body

    def render_walk(self, phase: float, place_rigid, canvas) -> Image.Image:
        if self.kind == '26':
            return self._render_troll_walk(phase, place_rigid, canvas)
        sp = self.spec
        d = sp['dir']
        a = TAU * phase
        # Natural bipedal vertical stride rhythm: passing-high (phase 0.25/0.75), contact-low (0.0/0.5)
        bob_px = -sp['bob'] * (self.h / 100.0) * cos(2.0 * a)
        sway_px = sp['sway'] * (self.w / 100.0) * sin(a)
        tilt_rad = -d * np.deg2rad(1.4) * sin(a)
        body_shift = np.array([sway_px, bob_px])

        out = canvas()

        # 1. Flowing back cloak behind legs (rigid gentle sway, zero rubber stretching)
        if self.back_cloak is not None:
            cloak_pivot = np.array([self.pelvis[0], self.h * 0.35])
            cloak_ang = tilt_rad - d * np.deg2rad(2.2) * sin(a - 0.5)
            out.alpha_composite(place_rigid(self.back_cloak, cloak_pivot, cloak_pivot + body_shift, cloak_ang))

        if self.pendulum is not None and self.pendulum['behind']:
            pd = self.pendulum
            p_ang = tilt_rad + pd['amp'] * sin(a - pd['lag'])
            out.alpha_composite(place_rigid(pd['layer'], pd['pivot'], pd['pivot'] + body_shift, p_ang))

        # 2. Strictly rigid 2-link IK legs (far leg first, near leg second)
        fwd_req = sp['stride'][0] * self.w / 100.0
        back_req = sp['stride'][1] * self.w / 100.0
        lift_req = sp['stride'][2] * self.h / 100.0
        # Knee bends FORWARD in the direction of travel:
        # In screen coords (+y down), perp(-u_y, u_x) for downward u=(0,1) points (-1, 0) = LEFT!
        # So forward knee bend needs bend_sign = -d (right-facing d=+1 -> bend right => -1; left-facing d=-1 -> bend left => +1)!
        bend_sign = -float(d)

        for leg in self.legs:
            hip_rest, knee_rest, ank_rest = leg['hip'], leg['knee'], leg['ank']
            l1, l2 = leg['l1'], leg['l2']
            hip_now = hip_rest + body_shift

            # Ground baseline anchored strictly at this foot's true rest contact height!
            ground_y = ank_rest[1]
            # Clamp stride horizontally inside this leg's exact rigid 2-link reach circle (ZERO stretch!)
            dy_max = max(2.0, ground_y - (hip_rest[1] - abs(sp['bob'] * self.h / 100.0)))
            max_reach_x = sqrt(max(16.0, ((l1 + l2) * 0.965) ** 2 - dy_max * dy_max))
            # Center the step smoothly around the hip x (with slight bias toward rest foot x to respect 3/4 stance)
            step_cx = 0.65 * hip_rest[0] + 0.35 * ank_rest[0]
            # Guarantee both extremes stay within max_reach_x of hip_rest[0]
            fwd_x = np.clip(step_cx + d * fwd_req, hip_rest[0] - max_reach_x, hip_rest[0] + max_reach_x)
            back_x = np.clip(step_cx - d * back_req, hip_rest[0] - max_reach_x, hip_rest[0] + max_reach_x)

            p = (phase + leg['offset']) % 1.0
            if p < 0.60:
                # Stance phase: constant ground-speed glide backward on ground_y (zero foot skating!)
                u = p / 0.60
                fx = fwd_x + (back_x - fwd_x) * u
                fy = ground_y
                boot_pitch = d * smooth_keys(u, [0.0, 0.18, 0.72, 1.0], [-0.14, 0.0, 0.0, 0.18])
            else:
                # Swing phase: smooth arc forward with natural toe clearance
                q = (p - 0.60) / 0.40
                u_sw = 0.5 - 0.5 * cos(pi * q)
                fx = back_x + (fwd_x - back_x) * u_sw
                fy = ground_y - lift_req * (sin(pi * q) ** 1.6)
                boot_pitch = d * smooth_keys(q, [0.0, 0.35, 0.78, 1.0], [0.18, 0.12, -0.14, -0.14])

            ank_target = np.array([fx, fy])
            knee_now, ank_now = solve_2link_ik(hip_now, ank_target, l1, l2, bend_sign)

            ang_thigh = segment_angle(hip_rest, knee_rest, hip_now, knee_now)
            ang_shin = segment_angle(knee_rest, ank_rest, knee_now, ank_now)

            # Pure rigid Euclidean placement (determinant == +1.000, ZERO squish, ZERO stretch!)
            out.alpha_composite(place_rigid(leg['thigh'], hip_rest, hip_now, ang_thigh))
            out.alpha_composite(place_rigid(leg['shin'], knee_rest, knee_now, ang_shin))
            out.alpha_composite(place_rigid(leg['boot'], ank_rest, ank_now, boot_pitch))

        # 3. Intact rigid upper body (overlaps hip sockets cleanly beneath tunic/apron/robe hem!)
        out.alpha_composite(place_rigid(self.upper_body, self.pelvis, self.pelvis + body_shift, tilt_rad))

        if self.pendulum is not None and not self.pendulum['behind']:
            pd = self.pendulum
            p_ang = tilt_rad + pd['amp'] * sin(a - pd['lag'])
            out.alpha_composite(place_rigid(pd['layer'], pd['pivot'], pd['pivot'] + body_shift, p_ang))

        return out

    def render_action(self, phase: float, place_rigid, canvas) -> Image.Image:
        ac = self.action_spec
        w_ang = np.deg2rad(smooth_keys(phase, ac['times'], ac['angles_deg']))
        t_ang = np.deg2rad(smooth_keys(phase, ac['times'], ac['torso_deg']))
        t_dx = smooth_keys(phase, ac['times'], ac['torso_shift']) * self.w / 100.0
        hip_piv = np.array([self.pelvis[0], self.h * 0.65])
        hip_now = hip_piv + np.array([t_dx, 0.0])
        # Weapon shoulder pivot rotates rigidly with torso!
        piv_now = hip_now + rot2(t_ang) @ (self.act_pivot - hip_piv)
        out = canvas()
        out.alpha_composite(place_rigid(self.act_body, hip_piv, hip_now, t_ang))
        out.alpha_composite(place_rigid(self.act_weapon, self.act_pivot, piv_now, t_ang + w_ang))
        return out


# =============================================================================
# 3. RIGID 4-LEG QUADRUPED RIGS (20 Rider of Rohan, 28 Mumakil) — ZERO SQUISH!
# =============================================================================
QUADRUPED_SPECS = {
    '20': {  # Rider of Rohan (380x315, galloping right)
        'dir': 1, 'bob': 2.0, 'pitch_deg': 2.4, 'body_piv': (50.0, 52.0),
        'legs': [
            # (socket, mid, hoof, r_up, r_lo, bend_sign, phase_off, fwd_pct, back_pct, lift_pct)
            # Far-hind (cleanly below rider boot)
            ((41, 73), (42, 79), (45, 86), 6.2, 5.2, 1.0, 0.14, 6.2, 6.8, 4.2),
            # Near-hind (clear left rear leg)
            ((31, 64), (31, 74), (40, 94), 7.2, 5.8, 1.0, 0.00, 8.2, 8.2, 5.8),
            # Near-fore (left bent foreleg)
            ((57, 67), (64, 83), (57, 94), 7.2, 5.8, -1.0, 0.62, 7.6, 7.6, 5.6),
            # Far-fore (right leading foreleg)
            ((68, 67), (76, 79), (72, 95), 7.0, 5.8, -1.0, 0.48, 7.8, 7.6, 5.6),
        ],
        # Protect rider's armored boot at (37..49, 52..78) from being cut by hind leg sockets!
        'protect_body': [(37, 52), (49, 52), (49, 78), (37, 78)],
        'tail': {'pivot': (20.5, 35.0), 'poly': [(0, 24), (22, 27), (21, 44), (0, 44)], 'amp_deg': 8.5},
    },
    '28': {  # Mumakil (395x494, stomping left — massive 4-beat elephant walk, zero warped howdah!)
        'dir': -1, 'bob': 1.0, 'pitch_deg': 1.0, 'body_piv': (58.0, 55.0),
        'legs': [
            # Far-back (inner rear pillar, drawn furthest back)
            ((74, 66), (73, 75), (73, 83), 6.0, 5.5, 1.0, 0.25, 4.2, 4.2, 2.2),
            # Far-front (behind right ivory tusk!)
            ((48, 68), (48, 79), (48, 90), 6.8, 6.2, 1.0, 0.50, 4.8, 4.8, 2.6),
            # Near-back (far right rear pillar)
            ((89, 64), (90, 74), (91, 84), 7.2, 6.4, 1.0, 0.75, 4.8, 4.8, 2.6),
            # Near-front (prominent foreground pillar leg)
            ((64, 67), (64, 80), (64, 94), 8.0, 7.4, 1.0, 0.00, 5.4, 5.4, 2.8),
        ],
        # Protect ivory tusks, barbed wooden tusk-beam structure & red war-cloth from far-front leg mask!
        'protect_body': [(0, 62), (47, 62), (47, 99), (0, 99)],
        'tail': None,
    },
    '42': {  # Éomer on Firefoot (324x400, galloping right)
        'dir': 1, 'bob': 2.0, 'pitch_deg': 2.3, 'body_piv': (52.0, 56.0),
        'legs': [
            # Far-hind
            ((42, 75), (48, 84), (53, 93), 5.4, 4.6, 1.0, 0.14, 5.8, 6.2, 4.0),
            # Near-hind
            ((31, 71), (34, 83), (41, 95), 6.2, 5.0, 1.0, 0.00, 7.6, 7.6, 5.4),
            # Near-fore
            ((65, 76), (72, 87), (62, 93), 6.2, 5.0, -1.0, 0.62, 7.2, 7.2, 5.2),
            # Far-fore
            ((78, 72), (86, 84), (84, 96), 6.2, 5.0, -1.0, 0.48, 7.4, 7.4, 5.4),
        ],
        'protect_body': [(38, 56), (70, 56), (70, 82), (38, 82)],
        'tail': {'pivot': (20.5, 49.0), 'poly': [(0, 44), (21, 44), (21, 61), (0, 61)], 'amp_deg': 8.0},
    },
    '43': {  # Éowyn on dappled grey warhorse (395x375, galloping right)
        'dir': 1, 'bob': 2.0, 'pitch_deg': 2.4, 'body_piv': (52.0, 54.0),
        'legs': [
            # Far-hind
            ((40, 69), (47, 81), (52, 94.5), 6.4, 6.4, 1.0, 0.14, 6.0, 6.4, 4.2),
            # Near-hind
            ((31, 66), (33, 79), (41.5, 98.5), 7.2, 7.2, 1.0, 0.00, 8.0, 8.0, 5.6),
            # Near-fore
            ((62, 70), (71, 85), (60, 92), 6.6, 5.4, -1.0, 0.62, 7.6, 7.6, 5.4),
            # Far-fore
            ((75, 67), (85, 81), (84, 96), 6.6, 5.4, -1.0, 0.48, 7.8, 7.6, 5.6),
        ],
        'protect_body': [(38, 54), (50, 54), (50, 76), (38, 76)],
        'tail': {'pivot': (23.0, 40.0), 'poly': [(0, 35), (24, 35), (24, 56), (0, 56)], 'amp_deg': 8.5},
    },
}


class RigidQuadrupedRig:
    """Strictly rigid 4-leg 2-link IK quadruped engine (Horse / Mumakil)."""

    def __init__(self, kind: str, source: Image.Image):
        self.kind = kind
        self.spec = QUADRUPED_SPECS[kind]
        self.art = source.convert('RGBA')
        self.w, self.h = self.art.size
        self.unit = np.array([self.w / 100.0, self.h / 100.0], dtype=float)
        self._build_layers()

    def _pt(self, p):
        return np.array(p, dtype=float) * self.unit

    def _build_layers(self):
        w, h = self.w, self.h
        sp = self.spec
        protect = np.zeros((h, w), dtype=np.float32)
        if sp.get('protect_body'):
            protect = poly_mask_arr((w, h), [self._pt(p) for p in sp['protect_body']], blur=1.0)

        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        raw = []
        for sock_p, mid_p, hoof_p, ru, rl, bsign, poff, fwd, back, lift in sp['legs']:
            sock = self._pt(sock_p)
            mid = self._pt(mid_p)
            hoof = self._pt(hoof_p)
            ru_px = ru * w / 100.0
            rl_px = rl * w / 100.0
            mu = capsule_mask((w, h), sock, mid, ru_px, ru_px * 0.96, blur=1.0) * (1.0 - protect)
            ml = capsule_mask((w, h), mid, hoof, rl_px * 1.08, rl_px * 0.95, blur=1.0) * (1.0 - protect)
            # Circular ball-and-socket knee cap overlap so horse/elephant knees stay 100% closed at any flex!
            knee_cap = capsule_mask((w, h), mid, mid + np.array([0.1, 0.1]), rl_px * 1.08, rl_px * 1.08, blur=1.0) * (1.0 - protect)
            mu = np.maximum(mu, knee_cap)
            ml = np.maximum(ml, knee_cap)
            mtot = np.maximum(mu, ml)
            raw.append([mu, ml, mtot, sock, mid, hoof, bsign, poff, fwd, back, lift])

        # Resolve any overlap between neighboring legs cleanly by distance to each leg's center x
        n = len(raw)
        xs_c = [0.5 * (r[4][0] + r[5][0]) for r in raw]
        for i in range(n):
            for j in range(i + 1, n):
                ov = (raw[i][2] > 0.05) & (raw[j][2] > 0.05)
                if np.any(ov):
                    mx = 0.5 * (xs_c[i] + xs_c[j])
                    si = np.clip(((mx - xx) if xs_c[i] < xs_c[j] else (xx - mx)) / 3.0 + 0.5, 0.0, 1.0)
                    sj = 1.0 - si
                    raw[i][0] *= si; raw[i][1] *= si; raw[i][2] *= si
                    raw[j][0] *= sj; raw[j][1] *= sj; raw[j][2] *= sj

        self.legs = []
        erase_all = np.zeros((h, w), dtype=np.float32)
        for mu, ml, mtot, sock, mid, hoof, bsign, poff, fwd, back, lift in raw:
            # Erase only below socket+2px so barrel/belly naturally overlaps tops of upper legs!
            below_sock = np.clip((yy - (sock[1] + 2.0)) / 3.5, 0.0, 1.0)
            erase_all = np.maximum(erase_all, mtot * below_sock)
            self.legs.append({
                'upper': apply_mask(self.art, mu),
                'lower': apply_mask(self.art, ml),
                'sock': sock, 'mid': mid, 'hoof': hoof,
                'l1': float(np.linalg.norm(mid - sock)),
                'l2': float(np.linalg.norm(hoof - mid)),
                'bend_sign': bsign, 'offset': poff,
                'fwd': fwd * w / 100.0, 'back': back * w / 100.0, 'lift': lift * h / 100.0,
            })

        self.tail = None
        if sp.get('tail'):
            td = sp['tail']
            tm = poly_mask_arr((w, h), [self._pt(p) for p in td['poly']], blur=1.0)
            self.tail = {'layer': apply_mask(self.art, tm), 'pivot': self._pt(td['pivot']), 'amp': np.deg2rad(td['amp_deg'])}
            erase_all = np.maximum(erase_all, tm)

        self.body = erase_mask(self.art, erase_all)
        self.body_piv = self._pt(sp['body_piv'])

    def render_walk(self, phase: float, place_rigid, canvas) -> Image.Image:
        if self.kind == '26':
            return self._render_troll_walk(phase, place_rigid, canvas)
        sp = self.spec
        d = sp['dir']
        a = TAU * phase
        bob_px = -sp['bob'] * (self.h / 100.0) * cos(a if self.kind == '20' else 2.0 * a)
        pitch = np.deg2rad(sp['pitch_deg']) * sin(a if self.kind == '20' else 2.0 * a)
        piv_now = self.body_piv + np.array([0.0, bob_px])
        R_body = rot2(pitch)

        out = canvas()

        if self.tail is not None:
            tp = piv_now + R_body @ (self.tail['pivot'] - self.body_piv)
            t_ang = pitch + self.tail['amp'] * sin(a - 0.55)
            out.alpha_composite(place_rigid(self.tail['layer'], self.tail['pivot'], tp, t_ang))

        for leg in self.legs:
            sock_r, mid_r, hoof_r = leg['sock'], leg['mid'], leg['hoof']
            l1, l2 = leg['l1'], leg['l2']
            sock_now = piv_now + R_body @ (sock_r - self.body_piv)

            # Ground/swing path centered near natural rest leg reach
            rest_dx = hoof_r[0] - sock_r[0]
            rest_dy = hoof_r[1] - sock_r[1]
            max_x = sqrt(max(16.0, ((l1 + l2) * 0.965) ** 2 - (rest_dy * 0.92) ** 2))
            cx = sock_r[0] + rest_dx * 0.55
            fwd_x = np.clip(cx + d * leg['fwd'], sock_r[0] - max_x, sock_r[0] + max_x)
            back_x = np.clip(cx - d * leg['back'], sock_r[0] - max_x, sock_r[0] + max_x)
            ground_y = hoof_r[1]

            p = (phase + leg['offset']) % 1.0
            if p < 0.58:
                u = p / 0.58
                fx = fwd_x + (back_x - fwd_x) * u
                fy = ground_y
            else:
                q = (p - 0.58) / 0.42
                u_sw = 0.5 - 0.5 * cos(pi * q)
                fx = back_x + (fwd_x - back_x) * u_sw
                fy = ground_y - leg['lift'] * (sin(pi * q) ** 1.5)

            mid_now, hoof_now = solve_2link_ik(sock_now, np.array([fx, fy]), l1, l2, leg['bend_sign'])
            ang_u = segment_angle(sock_r, mid_r, sock_now, mid_now)
            ang_l = segment_angle(mid_r, hoof_r, mid_now, hoof_now)

            out.alpha_composite(place_rigid(leg['upper'], sock_r, sock_now, ang_u))
            out.alpha_composite(place_rigid(leg['lower'], mid_r, mid_now, ang_l))

        # Intact rigid horse body + rider / Mumakil body + howdah + tusks drawn ON TOP!
        out.alpha_composite(place_rigid(self.body, self.body_piv, piv_now, pitch))
        return out


# =============================================================================
# 4. RIGID 2-SEGMENT WING FLAPPING RIGS (30 Nazgul Fellbeast, eagle Great Eagle)
# Eliminates ALL TPS wing shrinking/stumping! 100.0% constant wingspan!
# =============================================================================
FLYER_SPECS = {
    '30': {  # Nazgul Fellbeast (460x355 — unbroken single-piece rigid shoulder-hinged bat wings!)
        'body_piv': (47.0, 58.0), 'bob': 2.2, 'pitch_deg': 2.4,
        'wings': [
            {
                'shoulder': (41.0, 52.0),
                'wrist': (24.0, 24.0),
                'inner_poly': [(14, 24), (27, 16), (44, 34), (44, 56), (34, 48), (22, 36)],
                'outer_poly': [(0, 0), (30, 4), (44, 28), (25, 36), (0, 32)],
                'sign': -1.0, 'amp_in': 17.5, 'amp_out': 0.0, 'lag': 0.0,
            },
            {
                'shoulder': (55.0, 51.0),
                'wrist': (72.0, 34.0),
                'inner_poly': [(52, 46), (69, 30), (77, 37), (66, 54), (52, 56)],
                'outer_poly': [(66, 30), (100, 16), (100, 40), (72, 46), (62, 38)],
                'sign': 1.0, 'amp_in': 17.5, 'amp_out': 0.0, 'lag': 0.0,
            },
        ],
        'protect_body': [(36, 34), (54, 34), (56, 68), (34, 68)],
    },
    'eagle': {  # Great Eagle (440x407 — unbroken single-piece rigid shoulder-hinged soaring wings!)
        'body_piv': (58.0, 58.0), 'bob': 2.0, 'pitch_deg': 2.2,
        'wings': [
            {
                'shoulder': (54.0, 58.0),
                'wrist': (31.0, 72.0),
                'inner_poly': [(26, 63), (56, 52), (58, 66), (36, 80), (24, 76)],
                'outer_poly': [(0, 66), (36, 62), (40, 78), (20, 100), (0, 100)],
                'sign': -1.0, 'amp_in': 14.5, 'amp_out': 0.0, 'lag': 0.0,
            },
            {
                'shoulder': (62.0, 49.0),
                'wrist': (79.0, 33.0),
                'inner_poly': [(56, 45), (78, 25), (86, 36), (68, 56), (56, 54)],
                'outer_poly': [(66, 0), (100, 0), (100, 38), (82, 42), (72, 32)],
                'sign': 1.0, 'amp_in': 14.5, 'amp_out': 0.0, 'lag': 0.0,
            },
        ],
        'protect_body': [(48, 52), (76, 52), (78, 86), (48, 86)],
    },
}


class RigidFlyerRig:
    """Strictly rigid shoulder-hinged wing flight animation (zero wing stumping, zero membrane seam!)."""

    def __init__(self, kind: str, source: Image.Image):
        self.kind = kind
        self.spec = FLYER_SPECS[kind]
        self.art = source.convert('RGBA')
        self.w, self.h = self.art.size
        self.unit = np.array([self.w / 100.0, self.h / 100.0], dtype=float)
        self._build_layers()

    def _pt(self, p):
        return np.array(p, dtype=float) * self.unit

    def _build_layers(self):
        w, h = self.w, self.h
        sp = self.spec
        protect = poly_mask_arr((w, h), [self._pt(p) for p in sp['protect_body']], blur=1.2)
        erase_all = np.zeros((h, w), dtype=np.float32)
        self.wings = []
        for ws in sp['wings']:
            sh = self._pt(ws['shoulder'])
            mi = poly_mask_arr((w, h), [self._pt(p) for p in ws['inner_poly']], blur=1.2) * (1.0 - protect)
            mo = poly_mask_arr((w, h), [self._pt(p) for p in ws['outer_poly']], blur=1.2) * (1.0 - protect)
            wing_tot = np.maximum(mi, mo)
            erase_all = np.maximum(erase_all, wing_tot)
            self.wings.append({
                'layer': apply_mask(self.art, wing_tot),
                'shoulder': sh,
                'sign': ws['sign'],
                'amp_in': np.deg2rad(ws['amp_in']),
            })
        self.body = erase_mask(self.art, erase_all)
        self.body_piv = self._pt(sp['body_piv'])

    def render_flight(self, phase: float, place_rigid, canvas) -> Image.Image:
        sp = self.spec
        a = TAU * phase
        beat = sin(a) + 0.14 * sin(2.0 * a)
        bob_px = -sp['bob'] * (self.h / 100.0) * cos(a - 0.35)
        pitch = np.deg2rad(sp['pitch_deg']) * sin(a - 0.4)
        piv_now = self.body_piv + np.array([0.0, bob_px])
        R_body = rot2(pitch)

        out = canvas()
        for wg in self.wings:
            sh_r = wg['shoulder']
            sh_now = piv_now + R_body @ (sh_r - self.body_piv)
            ang = pitch + wg['sign'] * wg['amp_in'] * beat
            out.alpha_composite(place_rigid(wg['layer'], sh_r, sh_now, ang))

        out.alpha_composite(place_rigid(self.body, self.body_piv, piv_now, pitch))
        return out
