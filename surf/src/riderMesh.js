// Anatomical 29-bone skinned 3D human surfer with unified bifurcated raglan
// rash guard, watertight continuous leg-ankle-foot topology, forearm twist bones,
// high-density facial sculpting with organic almond eyelids & swept wet hair,
// watertight boardshorts, thruster shortboard, and curved ankle leash.
// Coordinate system in bind pose (metres): +Y up, +Z front, +X anatomical left.
// On the shortboard: +X is nose, +Z is toe-side (shore) rail.
import * as THREE from '../vendor/three.module.js';
import { garmentMaps, getRiderNormalMaps, applyWetFinish } from './riderTextures.js';

const { PI, sin, cos, sqrt, abs, max, min, exp, atan2 } = Math;
const TAU = PI * 2;
const sat = x => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a, b, x) => {
  const u = sat((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const signed = (p, power) => Math.sign(p) * abs(p) ** power;
const gauss = x => exp(-x * x);
const powPos = (x, p) => (x > 0 ? x ** p : 0);
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------------------
// 29-bone human + board + leash skeleton specification (bind pose in metres)
// Includes dedicated L_Forearm / R_Forearm twist bones so both elbows remain
// pure 1-DOF anatomical hinges with zero candy-wrapper pinch in any pose.
// ---------------------------------------------------------------------------
export const BONES = {
  Board: 0,
  Hips: 1,
  Spine: 2,
  Chest: 3,
  Neck: 4,
  Head: 5,
  L_Clavicle: 6,
  L_Shoulder: 7,
  L_Elbow: 8,
  L_Forearm: 9,
  L_Wrist: 10,
  L_Fingers: 11,
  L_Thumb: 12,
  R_Clavicle: 13,
  R_Shoulder: 14,
  R_Elbow: 15,
  R_Forearm: 16,
  R_Wrist: 17,
  R_Fingers: 18,
  R_Thumb: 19,
  L_Hip: 20,
  L_Knee: 21,
  L_Ankle: 22,
  L_Toe: 23,
  R_Hip: 24,
  R_Knee: 25,
  R_Ankle: 26,
  R_Toe: 27,
  Leash_End: 28,
};

export function armFrame(side) {
  const T = v3(side * 0.80, -0.59, 0.08).normalize();
  const F = v3(0, 0, 1).addScaledVector(T, -T.z).normalize();
  const U = (side > 0 ? v3().crossVectors(F, T) : v3().crossVectors(T, F)).normalize();
  return { T, F, U };
}

function makeArmJoints(side) {
  const { T, F, U } = armFrame(side);
  const sh = v3(side * 0.178, 1.406, -0.012);
  const el = sh.clone().addScaledVector(T, 0.292);
  const fo = el.clone().addScaledVector(T, 0.130);
  const wr = el.clone().addScaledVector(T, 0.258);
  const fi = wr.clone().addScaledVector(T, 0.084);
  const th = wr.clone().addScaledVector(T, 0.024).addScaledVector(F, 0.028).addScaledVector(U, -0.008);
  return { sh, el, fo, wr, fi, th };
}

const LA = makeArmJoints(1);
const RA = makeArmJoints(-1);
const AF_L = armFrame(1);
const AF_R = armFrame(-1);

export const BONE_SPECS = [
  { name: 'Board', parent: -1, pos: [0, 0, 0] },
  { name: 'Hips', parent: 0, pos: [0, 0.960, 0] },
  { name: 'Spine', parent: 1, pos: [0, 1.078, -0.008] },
  { name: 'Chest', parent: 2, pos: [0, 1.242, -0.014] },
  { name: 'Neck', parent: 3, pos: [0, 1.454, -0.012] },
  { name: 'Head', parent: 4, pos: [0, 1.520, -0.005] },
  { name: 'L_Clavicle', parent: 3, pos: [0.040, 1.422, 0.012] },
  { name: 'L_Shoulder', parent: 6, pos: LA.sh.toArray() },
  { name: 'L_Elbow', parent: 7, pos: LA.el.toArray() },
  { name: 'L_Forearm', parent: 8, pos: LA.fo.toArray() },
  { name: 'L_Wrist', parent: 9, pos: LA.wr.toArray() },
  { name: 'L_Fingers', parent: 10, pos: LA.fi.toArray() },
  { name: 'L_Thumb', parent: 10, pos: LA.th.toArray() },
  { name: 'R_Clavicle', parent: 3, pos: [-0.040, 1.422, 0.012] },
  { name: 'R_Shoulder', parent: 13, pos: RA.sh.toArray() },
  { name: 'R_Elbow', parent: 14, pos: RA.el.toArray() },
  { name: 'R_Forearm', parent: 15, pos: RA.fo.toArray() },
  { name: 'R_Wrist', parent: 16, pos: RA.wr.toArray() },
  { name: 'R_Fingers', parent: 17, pos: RA.fi.toArray() },
  { name: 'R_Thumb', parent: 17, pos: RA.th.toArray() },
  { name: 'L_Hip', parent: 1, pos: [0.092, 0.942, 0.000] },
  { name: 'L_Knee', parent: 20, pos: [0.092, 0.506, 0.000] },
  { name: 'L_Ankle', parent: 21, pos: [0.092, 0.082, 0.000] },
  { name: 'L_Toe', parent: 22, pos: [0.092, 0.018, 0.144] },
  { name: 'R_Hip', parent: 1, pos: [-0.092, 0.942, 0.000] },
  { name: 'R_Knee', parent: 24, pos: [-0.092, 0.506, 0.000] },
  { name: 'R_Ankle', parent: 25, pos: [-0.092, 0.082, 0.000] },
  { name: 'R_Toe', parent: 26, pos: [-0.092, 0.018, 0.144] },
  { name: 'Leash_End', parent: 0, pos: [-0.132, 0.122, -0.012] },
];

export function buildSkeleton() {
  const bones = BONE_SPECS.map(spec => {
    const b = new THREE.Bone();
    b.name = spec.name;
    return b;
  });
  for (let i = 0; i < BONE_SPECS.length; i++) {
    const spec = BONE_SPECS[i];
    if (spec.parent < 0) {
      bones[i].position.set(...spec.pos);
    } else {
      const p = BONE_SPECS[spec.parent].pos;
      bones[i].position.set(spec.pos[0] - p[0], spec.pos[1] - p[1], spec.pos[2] - p[2]);
      bones[spec.parent].add(bones[i]);
    }
  }
  return { bones, rootBone: bones[0], skeleton: new THREE.Skeleton(bones) };
}

// ---------------------------------------------------------------------------
// Shortboard foil & deck profile (unchanged outer dimensions for wave contact)
// ---------------------------------------------------------------------------
export const rocker = x => 0.004 + 0.048 * x * x + 0.083 * max(0, x) ** 4;
const thick = x => 0.068 - 0.026 * x * x - 0.018 * x ** 4;
const outline = [
  [-0.975, 0.001], [-0.970, 0.096], [-0.953, 0.123], [-0.91, 0.139], [-0.82, 0.161],
  [-0.70, 0.187], [-0.57, 0.209], [-0.40, 0.231], [-0.23, 0.242], [-0.10, 0.245],
  [0.06, 0.243], [0.20, 0.235], [0.34, 0.219], [0.48, 0.194], [0.60, 0.165],
  [0.71, 0.128], [0.81, 0.087], [0.90, 0.043], [0.95, 0.016], [0.975, 0.001],
];

export function deckHeight(x, z) {
  let i = 1;
  while (i < outline.length - 1 && x > outline[i][0]) ++i;
  const [a, b] = outline[i - 1];
  const [c, d] = outline[i];
  const w = max(0.005, b + (d - b) * (x - a) / (c - a));
  return rocker(x) + thick(x) * (0.48 + 0.52 * max(0, 1 - (z / w) ** 2) ** 0.33);
}

// ---------------------------------------------------------------------------
// Colour palette (natural sun-kissed tones, linear RGB cached via THREE.Color)
// ---------------------------------------------------------------------------
const PAL = {
  skin: 0xc5744f,
  skinSun: 0xd3845d,
  skinWarm: 0xb66242,
  skinDeep: 0x89462f,
  palm: 0xdf9570,
  lipUpper: 0x994e3f,
  lipLine: 0x5c2920,
  lipLower: 0xb86853,
  lash: 0x2c1b15,
  nail: 0xdda58a,
  hairDark: 0x241912,
  hairMid: 0x3f2a1c,
  hairTip: 0x67472c,
  brow: 0x2d1e15,
  rashRed: 0xe83b1d,
  rashSun: 0xf9552d,
  rashDeep: 0xb12214,
  rashSeam: 0x6c140e,
  rashPanel: 0x1a2533,
  shortsNavy: 0x182638,
  shortsDeep: 0x101a28,
  shortsSlate: 0x314459,
  ivory: 0xfaf5e7,
  wood: 0xdba573,
  ink: 0x101720,
  coral: 0xff6231,
  sclera: 0xe0dad2,
  scleraShade: 0xa19085,
  iris: 0x4f351e,
  irisHighlight: 0x765432,
  irisRing: 0x1e130c,
  pupil: 0x090605,
};

const colourCache = new Map();
const tmpCol = new THREE.Color();
function hexToLinear(hex) {
  let rgb = colourCache.get(hex);
  if (!rgb) {
    tmpCol.setHex(hex);
    rgb = [tmpCol.r, tmpCol.g, tmpCol.b];
    colourCache.set(hex, rgb);
  }
  return rgb;
}

function mixRgb(hexA, hexB, f, mult = 1) {
  const a = hexToLinear(hexA);
  const b = hexToLinear(hexB);
  const t = sat(f);
  return [
    sat((a[0] + (b[0] - a[0]) * t) * mult),
    sat((a[1] + (b[1] - a[1]) * t) * mult),
    sat((a[2] + (b[2] - a[2]) * t) * mult),
  ];
}

// ---------------------------------------------------------------------------
// Indexed skinned mesh builder with seam-safe UVs, welded normals, and pole caps
// ---------------------------------------------------------------------------
function normalizeWeights(pairs) {
  const list = [];
  for (const [b, w] of pairs) {
    if (w <= 1e-5) continue;
    const hit = list.find(e => e[0] === b);
    if (hit) hit[1] += w;
    else list.push([b, w]);
  }
  list.sort((a, b) => b[1] - a[1]);
  const top = list.slice(0, 4);
  let sum = 0;
  for (const e of top) sum += e[1];
  const idx = [0, 0, 0, 0];
  const wts = [0, 0, 0, 0];
  if (sum <= 1e-6) {
    idx[0] = BONES.Hips;
    wts[0] = 1;
  } else {
    for (let i = 0; i < top.length; i++) {
      idx[i] = top[i][0];
      wts[i] = top[i][1] / sum;
    }
  }
  return [idx, wts];
}

class SkinnedShape {
  p = [];
  c = [];
  uv = [];
  si = [];
  sw = [];
  faces = [];
  seamPairs = [];

  add(point, rgb, uv, weightPairs) {
    const i = this.p.length / 3;
    this.p.push(point[0], point[1], point[2]);
    if (typeof rgb === 'number') {
      const col = hexToLinear(rgb);
      this.c.push(col[0], col[1], col[2]);
    } else {
      this.c.push(rgb[0], rgb[1], rgb[2]);
    }
    this.uv.push(uv[0], uv[1]);
    if (weightPairs) {
      const [idx, wts] = normalizeWeights(weightPairs);
      this.si.push(idx[0], idx[1], idx[2], idx[3]);
      this.sw.push(wts[0], wts[1], wts[2], wts[3]);
    }
    return i;
  }

  // Cap an open wrapped ring at rowStart (stride = cols + 1) to a center pole vertex.
  // flip=false caps the start row (normal pointing -dP/dj); flip=true caps the end row (+dP/dj).
  capRing(rowStart, cols, centerPt, rgb, uv, weightPairs, flip = false) {
    const pole = this.add(centerPt, rgb, uv, weightPairs);
    for (let i = 0; i < cols; i++) {
      const a = rowStart + i;
      const b = rowStart + i + 1;
      if (flip) this.faces.push(a, b, pole);
      else this.faces.push(b, a, pole);
    }
    return pole;
  }

  surface(rows, cols, sample, wrap = true, uvScale = [1, 1]) {
    const stride = wrap ? cols + 1 : cols;
    const base = this.p.length / 3;
    for (let j = 0; j < rows; j++) {
      const vCoord = rows > 1 ? (j / (rows - 1)) * uvScale[1] : 0;
      for (let i = 0; i < stride; i++) {
        const ii = wrap && i === cols ? 0 : i;
        const angle = (ii * TAU) / cols;
        const uCoord = (i / (wrap ? cols : max(1, cols - 1))) * uvScale[0];
        const res = sample(j, angle, ii, uCoord, vCoord);
        this.add(res.p, res.c, res.uv || [uCoord, vCoord], res.w);
        if (j > 0 && i < stride - 1) {
          const a = base + (j - 1) * stride + i;
          const b = a + 1;
          const c = a + stride;
          const d = b + stride;
          this.faces.push(a, b, c, b, d, c);
        }
      }
      if (wrap) {
        this.seamPairs.push([base + j * stride, base + j * stride + cols]);
      }
    }
    return base;
  }

  stroke(points, colour, sides = 8, weightFn = null, uvScale = [1, 1], capEnds = true) {
    const path = points.map(p => v3(p[0], p[1], p[2]));
    let ref = v3(0, 0, 1);
    const frames = path.map((pt, i) => {
      const tangent = path[min(i + 1, path.length - 1)]
        .clone()
        .sub(path[max(i - 1, 0)]);
      if (tangent.lengthSq() < 1e-10) tangent.set(0, 1, 0);
      else tangent.normalize();
      if (abs(tangent.dot(ref)) > 0.96) ref = v3(1, 0, 0);
      const right = v3().crossVectors(tangent, ref).normalize();
      ref = v3().crossVectors(right, tangent).normalize();
      return [right, ref];
    });
    const base = this.surface(
      points.length,
      sides,
      (j, a, _ii, u, v) => {
        const [right, front] = frames[j];
        const [, , , rx, ry = rx, col = colour, wOverride = null] = points[j];
        const px = path[j].x + right.x * rx * sin(a) + front.x * ry * cos(a);
        const py = path[j].y + right.y * rx * sin(a) + front.y * ry * cos(a);
        const pz = path[j].z + right.z * rx * sin(a) + front.z * ry * cos(a);
        const w = wOverride || (weightFn ? weightFn(px, py, pz, j / max(1, points.length - 1)) : null);
        return { p: [px, py, pz], c: col, uv: [u, v], w };
      },
      true,
      uvScale,
    );
    if (capEnds && points.length >= 2) {
      const stride = sides + 1;
      const p0 = points[0];
      const pEnd = points[points.length - 1];
      const w0 = p0[6] || (weightFn ? weightFn(p0[0], p0[1], p0[2], 0) : null);
      const wE = pEnd[6] || (weightFn ? weightFn(pEnd[0], pEnd[1], pEnd[2], 1) : null);
      this.capRing(base, sides, [p0[0], p0[1], p0[2]], p0[5] ?? colour, [0.5, 0], w0, false);
      this.capRing(
        base + (points.length - 1) * stride,
        sides,
        [pEnd[0], pEnd[1], pEnd[2]],
        pEnd[5] ?? colour,
        [0.5, uvScale[1]],
        wE,
        true,
      );
    }
    return base;
  }

  oval(cx, cy, cz, rx, ry, rz, colorFn, weightFn, steps = 8, sides = 14) {
    return this.surface(
      steps + 1,
      sides,
      (j, a, _ii, u, v) => {
        const b = (j / steps - 0.5) * PI;
        const cb = cos(b);
        const px = cx + rx * cb * sin(a);
        const py = cy + ry * sin(b);
        const pz = cz + rz * cb * cos(a);
        const c = typeof colorFn === 'function' ? colorFn(px, py, pz, a, b) : colorFn;
        const w = typeof weightFn === 'function' ? weightFn(px, py, pz) : weightFn;
        return { p: [px, py, pz], c, uv: [u, v], w };
      },
      true,
    );
  }

  buildGeometry(skinned = true) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (skinned) {
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
      geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    }
    geo.setIndex(this.faces);
    geo.computeVertexNormals();

    const nAttr = geo.attributes.normal;
    for (const [a, b] of this.seamPairs) {
      const nx = nAttr.getX(a) + nAttr.getX(b);
      const ny = nAttr.getY(a) + nAttr.getY(b);
      const nz = nAttr.getZ(a) + nAttr.getZ(b);
      const len = sqrt(nx * nx + ny * ny + nz * nz);
      if (len > 1e-6) {
        const inv = 1 / len;
        nAttr.setXYZ(a, nx * inv, ny * inv, nz * inv);
        nAttr.setXYZ(b, nx * inv, ny * inv, nz * inv);
      }
    }
    nAttr.needsUpdate = true;
    return geo;
  }

  toSkinnedMesh(name, material, skeleton, parent) {
    const mesh = new THREE.SkinnedMesh(this.buildGeometry(true), material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    parent.add(mesh);
    mesh.bind(skeleton);
    return mesh;
  }

  toStaticMesh(name, material, parent) {
    const mesh = new THREE.Mesh(this.buildGeometry(false), material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
}

// ---------------------------------------------------------------------------
// Unified 3D Analytical Skin Weight Fields (100% seamless across every seam!)
// ---------------------------------------------------------------------------

// Single unified upper-body weight field shared across torso, raglan seam, AND sleeves!
// Strictly gates shoulder influence past the lateral ribcage wall so armpit rib rings
// never tear upward into spikes when arms raise overhead (wipeout / paddle / pop-up).
function upperBodyWeights(x, y, z) {
  const side = x >= 0 ? 1 : -1;
  const ax = abs(x);
  const sh = side > 0 ? LA.sh : RA.sh;
  const af = side > 0 ? AF_L : AF_R;
  const clavBone = side > 0 ? BONES.L_Clavicle : BONES.R_Clavicle;
  const shBone = side > 0 ? BONES.L_Shoulder : BONES.R_Shoulder;

  const dx = x - sh.x;
  const dy = y - sh.y;
  const dz = z - sh.z;
  const projT = dx * af.T.x + dy * af.T.y + dz * af.T.z;
  const px = dx - projT * af.T.x;
  const py = dy - projT * af.T.y;
  const pz = dz - projT * af.T.z;
  const perpDist = sqrt(px * px + py * py + pz * pz);

  // Smooth anatomical sleeve takeover strictly outside lateral ribcage wall:
  // keeps ribcage at y<=1.304 anchored gently to Chest/Spine (ZERO armpit/chest spike!),
  // while outer deltoid & sleeve smoothly reach 100% Shoulder!
  const armProx = 1 - smooth(0.064, 0.145, perpDist);
  const latOut = smooth(0.162, 0.228, ax);
  const ribGuard = smooth(1.275, 1.355, y) * (1 - smooth(0.184, 0.222, ax)) + smooth(0.184, 0.222, ax);
  const wShAxial = smooth(-0.028, 0.105, projT) * armProx * (0.14 + 0.86 * latOut) * ribGuard;
  const wShCap = smooth(0.132, 0.214, ax) * smooth(1.335, 1.428, y) * (1 - smooth(1.450, 1.474, y)) * armProx * 0.48;
  const wSh = max(wShAxial, wShCap);

  // Broad clavicle / trapezius bridge sharing shoulder lift smoothly across collar -> deltoid
  const clavZone = smooth(0.052, 0.168, ax) * smooth(1.315, 1.405, y) * (1 - smooth(1.454, 1.478, y));
  const wClav = clavZone * (1 - wSh) * 0.62;

  const trunkRem = max(0, 1 - wSh - wClav);
  const wHips = (1 - smooth(0.975, 1.110, y)) * trunkRem;
  const wSpine = smooth(0.975, 1.110, y) * (1 - smooth(1.175, 1.325, y)) * trunkRem;
  const wNeck = smooth(1.442, 1.482, y) * (1 - smooth(0.066, 0.118, ax)) * trunkRem;
  const wChest = max(0, trunkRem - wHips - wSpine - wNeck);

  return [
    [BONES.Hips, wHips],
    [BONES.Spine, wSpine],
    [BONES.Chest, wChest],
    [clavBone, wClav],
    [shBone, wSh],
    [BONES.Neck, wNeck],
  ];
}

// Unified boardshorts weight field shared by pelvis AND both leg loops -> zero gap!
function unifiedShortsWeights(x, y, z) {
  const wSpine = smooth(0.950, 1.005, y) * 0.24;
  const legFlex = 1 - smooth(0.745, 0.925, y);
  const splitL = smooth(-0.036, 0.036, x);
  const splitR = 1 - splitL;
  const wKnee = (1 - smooth(0.520, 0.595, y)) * 0.10;
  const wL = legFlex * splitL * (1 - wKnee);
  const wR = legFlex * splitR * (1 - wKnee);
  const wLKnee = wKnee * splitL;
  const wRKnee = wKnee * splitR;
  const wHips = max(0, 1 - wSpine - wL - wR - wLKnee - wRKnee);
  return [
    [BONES.Hips, wHips],
    [BONES.Spine, wSpine],
    [BONES.L_Hip, wL],
    [BONES.R_Hip, wR],
    [BONES.L_Knee, wLKnee],
    [BONES.R_Knee, wRKnee],
  ];
}

function lowerLegAnkleWeight(y, side) {
  const kneeBone = side > 0 ? BONES.L_Knee : BONES.R_Knee;
  const ankleBone = side > 0 ? BONES.L_Ankle : BONES.R_Ankle;
  const wAnkle = smooth(0.116, 0.066, y);
  return [
    [kneeBone, 1 - wAnkle],
    [ankleBone, wAnkle],
  ];
}

// ---------------------------------------------------------------------------
// 1. Sculpted Head, Neck, Organic Almond Eyelids, Ears, Arms+Hands, Continuous
//    Legs+Feet -> Surfer_Skin
// ---------------------------------------------------------------------------

// Non-uniform angle warp around head: puts wrap seam cleanly at the BACK (-PI/+PI)
// instead of down the middle of the nose, with ~2x finer angular resolution across
// the front face (-60..+60 deg) for crisp sculpted eyes, nose, cheekbones & lips!
function warpHeadAngle(t) {
  // t in [0, 1] -> angle in [-PI, +PI], where t=0.5 is exact front center (a=0, +Z)
  const aRaw = (t - 0.5) * TAU;
  return aRaw - 0.48 * sin(aRaw);
}

// Convert head-space (angle in [-PI, PI], y in [1.402, 1.753]) -> exact Skin_albedo UV
function headFaceUV(aWrap, y) {
  const u = clamp(0.5 + aWrap / TAU, 0.002, 0.998);
  const v = 0.02 + 0.62 * sat((y - 1.402) / (1.753 - 1.402));
  return [u, v];
}

// Shared cranium/head rings used by both addHeadAndNeck and buildHairMesh so hair
// hugs the exact skull profile with zero bald poke-through and natural adult proportions!
const HEAD_RINGS = [
  [1.402, 0.092, 0.068, -0.015, 1.00], // clavicular neck root tucked inside collar
  [1.428, 0.074, 0.062, -0.013, 1.00], // lower neck / trapezius slope
  [1.454, 0.062, 0.058, -0.012, 1.00], // collar rim transition
  [1.474, 0.057, 0.055, -0.011, 1.00], // lower exposed neck / SCM
  [1.492, 0.054, 0.054, -0.010, 1.00], // mid athletic neck
  [1.506, 0.053, 0.055, -0.009, 0.99], // upper throat (lean!)
  [1.515, 0.051, 0.058, -0.006, 0.97], // clean lean submental curve 1
  [1.523, 0.050, 0.063, -0.001, 0.94], // clean lean submental curve 2
  [1.530, 0.051, 0.071, 0.004, 0.91],  // crisp athletic chin underside (zero puffiness!)
  [1.538, 0.053, 0.078, 0.006, 0.90],  // sculpted masculine chin tip
  [1.547, 0.058, 0.081, 0.005, 0.91],  // defined athletic lower jaw
  [1.556, 0.063, 0.083, 0.004, 0.92],  // mandibular angle / below lower lip
  [1.563, 0.066, 0.084, 0.004, 0.92],  // lower lip fullness
  [1.5665, 0.067, 0.084, 0.004, 0.92], // mouth parting crease
  [1.5715, 0.069, 0.085, 0.003, 0.93], // upper lip / Cupid's bow
  [1.578, 0.071, 0.086, 0.002, 0.94],  // philtrum
  [1.585, 0.073, 0.087, 0.001, 0.95],  // subnasale / nostril base
  [1.593, 0.075, 0.088, 0.000, 0.95],  // nasal tip & alar wings
  [1.603, 0.077, 0.089, -0.001, 0.96], // lower bridge & mid cheeks
  [1.615, 0.079, 0.090, -0.002, 0.97], // broad athletic zygomatic cheekbones
  [1.624, 0.080, 0.091, -0.002, 0.97], // lower orbital rim
  [1.630, 0.080, 0.091, -0.002, 0.98], // lower lid plane
  [1.6355, 0.080, 0.091, -0.002, 0.98], // eye center line
  [1.641, 0.080, 0.092, -0.003, 0.98], // upper eye crease
  [1.647, 0.080, 0.093, -0.003, 0.98], // lower brow edge
  [1.6515, 0.080, 0.094, -0.004, 0.98], // mid supraorbital brow ridge
  [1.6565, 0.080, 0.094, -0.004, 0.98], // upper brow edge
  [1.663, 0.080, 0.094, -0.005, 0.98], // lower forehead / broad temples
  [1.676, 0.080, 0.093, -0.007, 0.98], // mid forehead
  [1.692, 0.079, 0.092, -0.009, 0.99], // upper forehead / hairline
  [1.710, 0.074, 0.088, -0.011, 0.99], // fuller natural parietal cranium
  [1.727, 0.064, 0.078, -0.013, 1.00], // upper dome
  [1.741, 0.046, 0.057, -0.014, 1.00], // crown dome
  [1.750, 0.021, 0.028, -0.015, 1.00], // near apex
  [1.754, 0.004, 0.006, -0.015, 1.00], // exact skull apex
];

function sampleHeadRing(y) {
  if (y <= HEAD_RINGS[0][0]) return HEAD_RINGS[0];
  const last = HEAD_RINGS.length - 1;
  if (y >= HEAD_RINGS[last][0]) return HEAD_RINGS[last];
  let i = 1;
  while (i < last && HEAD_RINGS[i][0] < y) i++;
  const a = HEAD_RINGS[i - 1];
  const b = HEAD_RINGS[i];
  const t = (y - a[0]) / max(1e-6, b[0] - a[0]);
  return [
    y,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
    a[3] + (b[3] - a[3]) * t,
    a[4] + (b[4] - a[4]) * t,
  ];
}

// Evaluate exact smooth orbital skin Z at (x, y) on front face so thin flush eyelids
// meld invisibly into surrounding cheek/brow skin with zero sausage-rim or dark shelf!
function evalOrbitalSkinZ(x, y) {
  const [, rx, rz, cz, round] = sampleHeadRing(y);
  const sn = clamp(x / max(0.01, rx), -0.98, 0.98);
  const ca = sqrt(max(0, 1 - sn * sn));
  const ax = abs(x);
  let z = cz + rz * signed(ca, round);
  const front = sat((ca - 0.15) / 0.85);
  const orbDx = (ax - 0.0305) / 0.022;
  const orbDy = (y - 1.6355) / 0.015;
  const broadOrbit = exp(-(orbDx * orbDx + orbDy * orbDy)) * front;
  z -= 0.0052 * broadOrbit;
  const brow = gauss((y - 1.652) / 0.0090) * gauss((ax - 0.029) / 0.031) * front;
  z += 0.0046 * brow;
  const cheek = gauss((y - 1.615) / 0.016) * gauss((ax - 0.049) / 0.019) * smooth(0.12, 0.72, ca);
  z += 0.0044 * cheek;
  return z;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function addHeadAndNeck(s) {
  const rings = HEAD_RINGS.slice(0, HEAD_RINGS.length - 1);

  const headCols = 64;
  const headBase = s.surface(rings.length, headCols, (j, _a, ii, _u, _v) => {
    // Wrap seam safely at back of head (i=0 -> -PI, i=headCols/2 -> 0 front center, i=headCols -> +PI)
    const tCol = ii === 0 && _u > 0.5 ? 1.0 : _u;
    const a = warpHeadAngle(tCol);
    const [y0, rx, rz, cz, round] = rings[j];
    const ca = cos(a);
    const sa = sin(a);
    let x = rx * signed(sa, round);
    let y = y0;
    let z = cz + rz * signed(ca, round);
    const ax = abs(x);
    const front = sat((ca - 0.15) / 0.85);

    // 1. Clean lean masculine jawline taper (broad cheekbones -> defined jaw -> leaner chin)
    if (y >= 1.520 && y <= 1.604 && ca > -0.15) {
      const chinTaper = smooth(1.592, 1.528, y) * smooth(0.12, 0.85, ca);
      x *= 1 - 0.13 * chinTaper * (1 - 0.58 * gauss((ax - 0.058) / 0.018));
    }

    // 2. Smooth athletic neck (SCM, subtle larynx, clean lean submental sweep -> ZERO double chin!)
    if (y < 1.536) {
      const neckT = smooth(1.425, 1.512, y);
      const scmAngle = abs(abs(a) - (0.46 + 0.44 * neckT));
      const scm = exp(-(scmAngle * scmAngle) / 0.065) * 0.0028 * smooth(1.425, 1.464, y) * (1 - smooth(1.500, 1.524, y));
      x += Math.sign(sa) * scm * 0.48;
      z += ca * scm * 0.52;
      z += 0.0018 * gauss((y - 1.488) / 0.012) * gauss(a / 0.25);

      const jawSweep = smooth(1.498, 1.524, y) * (1 - smooth(1.524, 1.538, y));
      if (ca < 0.25) {
        const rearFac = smooth(0.25, -0.75, ca);
        y += 0.008 * jawSweep * rearFac;
        z -= 0.005 * jawSweep * rearFac;
      } else {
        // Pull submental throat cleanly inward & taut beneath chin (zero puffy sag!)
        z -= 0.0042 * gauss((y - 1.519) / 0.010) * smooth(0.25, 0.92, ca);
      }
    }

    // 3. Sculpted lean masculine chin, crisp mandibular angle & soft mentolabial contour
    if (y >= 1.522 && y <= 1.576) {
      const chinF = gauss((y - 1.538) / 0.0105) * gauss(x / 0.0165) * front;
      z += 0.0054 * chinF;
      const jawAng = gauss((y - 1.556) / 0.015) * gauss((ax - 0.059) / 0.014) * smooth(-0.22, 0.45, ca);
      x += Math.sign(x || 1) * 0.0038 * jawAng;
      const dip = gauss((y - 1.551) / 0.0068) * gauss(x / 0.018) * front;
      z -= 0.0030 * dip;
    }

    // 4. Natural relaxed athletic lips (soft gentle projection matching Skin_albedo lips!)
    if (y >= 1.552 && y <= 1.584 && ca > 0.46) {
      const mouthW = gauss(x / 0.0245);
      const cupid = 1 - 0.16 * gauss(x / 0.0050) + 0.10 * gauss((ax - 0.0072) / 0.0046);
      const upperLip = gauss((y - 1.5708) / 0.0042) * mouthW * cupid;
      const lowerLip = gauss((y - 1.5620) / 0.0048) * gauss(x / 0.0220);
      const lipPart = gauss((y - 1.5664) / 0.0018) * gauss(x / 0.0248);
      const cornerDip = gauss((y - 1.5662) / 0.0042) * gauss((ax - 0.0255) / 0.0052);
      z += (0.0046 * upperLip + 0.0052 * lowerLip - 0.0034 * lipPart - 0.0018 * cornerDip) * front;
      const philtrum = gauss((y - 1.5784) / 0.0050) * gauss(x / 0.0042);
      z -= 0.0012 * philtrum * front;
    }

    // 5. Refined athletic nose: straight smooth bridge, naturally rounded tip, soft alar wings
    if (y >= 1.576 && y <= 1.652 && ca > 0.50) {
      const bridgeProfile = smooth(1.648, 1.630, y) * smooth(1.582, 1.594, y);
      const nasionDip = gauss((y - 1.640) / 0.0075) * gauss(x / 0.011) * 0.0020;
      const nasalRamp = 0.0036 + 0.0098 * smooth(1.642, 1.593, y);
      const noseW = 0.0086 + 0.0038 * smooth(1.642, 1.593, y);
      const nx = x / noseW;
      const bridge = exp(-(nx * nx) / (1 + 0.42 * nx * nx)) * bridgeProfile;
      const tip = gauss((y - 1.5935) / 0.0082) * gauss(x / 0.0102);
      const alar = gauss((y - 1.5885) / 0.0054) * gauss((ax - 0.0132) / 0.0058);
      const alarCrease = gauss((y - 1.5905) / 0.0056) * gauss((ax - 0.0182) / 0.0036);
      z += (nasalRamp * bridge + 0.0038 * tip + 0.0040 * alar - 0.0012 * alarCrease - nasionDip) * front;
      y -= 0.0010 * tip * front;
      const nostril = gauss((y - 1.5848) / 0.0022) * gauss((ax - 0.0072) / 0.0030);
      z -= 0.0022 * nostril * front;
    }

    // 6. Broad athletic cheekbones (zygoma) & subtle lean buccal contour
    if (y >= 1.564 && y <= 1.640 && ca > 0.10) {
      const zygoma = gauss((y - 1.615) / 0.015) * gauss((ax - 0.049) / 0.019) * smooth(0.12, 0.72, ca);
      z += 0.0044 * zygoma;
      x += Math.sign(x || 1) * 0.0030 * zygoma;
      const buccal = gauss((y - 1.576) / 0.018) * gauss((ax - 0.046) / 0.015) * smooth(0.16, 0.80, ca);
      z -= 0.0028 * buccal;
    }

    // 7. Smooth broad orbital contour + sculpted brow ridge (ZERO boxy socket cutout!)
    if (y >= 1.610 && y <= 1.676 && ca > 0.38) {
      const orbDx = (ax - 0.0305) / 0.022;
      const orbDy = (y - 1.6355) / 0.015;
      const broadOrbit = exp(-(orbDx * orbDx + orbDy * orbDy)) * front;
      // Compact recess strictly behind the eyeball core (enclosed cleanly inside the almond lids)
      const coreDx = (ax - 0.0305) / 0.0108;
      const coreDy = (y - 1.6355) / 0.0056;
      const coreRecess = exp(-(coreDx * coreDx + coreDy * coreDy)) * front;
      z -= 0.0052 * broadOrbit + 0.0066 * coreRecess;

      // Subtle supraorbital brow ridge & slight physical brow lift
      const brow = gauss((y - 1.652) / 0.0090) * gauss((ax - 0.029) / 0.031) * front;
      z += 0.0046 * brow;
      const glabella = gauss((y - 1.648) / 0.0080) * gauss(x / 0.010) * front;
      z += 0.0016 * glabella;
    }

    // 8. Natural occipital skull rounding
    if (ca < -0.20 && y > 1.56 && y < 1.72) {
      z -= 0.0080 * gauss((y - 1.642) / 0.046) * smooth(-0.20, -0.85, ca);
    }

    // Head vertex color carries clean gentle geometric AO only — Skin_albedo drives razor-sharp
    // 512x512 sun-kissed complexion, directional hair-stroke eyebrows, natural lips & stubble!
    let ao = 1.0;
    ao -= 0.08 * gauss((y - 1.458) / 0.016);
    ao -= 0.07 * gauss((y - 1.517) / 0.014) * smooth(-0.10, 0.85, ca);
    ao -= 0.06 * gauss((y - 1.636) / 0.008) * gauss((ax - 0.0305) / 0.013) * front;
    ao = sat(ao);
    const rgb = [ao, ao, ao];

    const wHead = smooth(1.500, 1.538, y);
    const wChest = 1 - smooth(1.422, 1.466, y);
    const wNeck = max(0, 1 - wHead - wChest);

    return {
      p: [x, y, z],
      c: rgb,
      uv: headFaceUV(a, y),
      w: [
        [BONES.Chest, wChest],
        [BONES.Neck, wNeck],
        [BONES.Head, wHead],
      ],
    };
  }, true);

  s.capRing(
    headBase + (rings.length - 1) * (headCols + 1),
    headCols,
    [0, 1.754, -0.015],
    [0.98, 0.98, 0.98],
    [0.5, 0.64],
    [[BONES.Head, 1]],
    true,
  );
  s.capRing(
    headBase,
    headCols,
    [0, 1.402, -0.015],
    [0.75, 0.75, 0.75],
    [0.5, 0.02],
    [[BONES.Chest, 1]],
    false,
  );

  // Seamless Natural Thin Almond Eyelids mapped to EXACT head-space Skin_albedo UVs!
  // Hugs the eyeball curvature cleanly without thick sausage-tubes or dark lower shelves!
  const headW = [[BONES.Head, 1]];
  const uvForHeadPt = (px, py, pz) => {
    const [, rx, rz, cz] = sampleHeadRing(py);
    const aWrap = atan2(px / max(0.01, rx), (pz - cz) / max(0.01, rz));
    return headFaceUV(aWrap, py);
  };

  for (const side of [-1, 1]) {
    const ex = side * 0.0305;
    const ey = 1.6355;
    const ez = 0.0695;
    const rEye = 0.0112;

    const lidSteps = 24;
    const lidRows = 6;
    // Upper eyelid: sleek almond palpebral margin tapering cleanly to medial & lateral canthi
    s.surface(lidRows, lidSteps, (j, _a, i) => {
      const u = i / (lidSteps - 1);
      const v = j / (lidRows - 1);
      const ang = (u - 0.5) * 2.18;
      const uFromInner = side > 0 ? u : 1 - u;
      const arch = sin(PI * u);
      const archSoft = powPos(arch, 0.76);
      // Slight gentle athletic upward tilt toward outer canthus
      const cornerTilt = (uFromInner - 0.5) * 0.0012;
      const marginY = ey + 0.0005 + 0.0044 * archSoft + cornerTilt;
      const topY = ey + 0.0108 + 0.0032 * arch + cornerTilt * 0.30;
      const py = marginY + (topY - marginY) * v;
      const px = ex + sin(ang) * (rEye + 0.0016 + 0.0052 * v);

      const skinZ = evalOrbitalSkinZ(px, py);
      // Thin natural tarsal margin resting just 0.5mm off cornea -> blends straight onto skinZ!
      const eyeZ = ez + cos(ang) * (rEye + 0.0005);
      const skinBlend = smooth(0.08, 0.72, v);
      const foldBulge = 0.00045 * sin(PI * v) * arch;
      const edgeTuck = -0.0005 * powPos(v, 2.5) - 0.0010 * (1 - arch) * v;
      const pz = eyeZ + (skinZ - eyeZ) * skinBlend + foldBulge + edgeTuck;

      const isLash = j === 0 && u > 0.06 && u < 0.94;
      const creaseAO = 0.95 + 0.05 * v - 0.05 * gauss((v - 0.36) / 0.14) * arch;
      const rgb = isLash ? [0.22, 0.18, 0.16] : [creaseAO, creaseAO, creaseAO];
      return { p: [px, py, pz], c: rgb, uv: uvForHeadPt(px, py, pz), w: headW };
    }, false);

    // Lower eyelid: ultra-sleek flush lower rim melting seamlessly into malar cheek plane
    s.surface(6, lidSteps, (j, _a, i) => {
      const u = i / (lidSteps - 1);
      const v = j / 5; // v=0 outer cheek blend, v=1 upper rim hugging lower cornea
      const ang = (u - 0.5) * 2.14;
      const uFromInner = side > 0 ? u : 1 - u;
      const arch = sin(PI * u);
      const cornerTilt = (uFromInner - 0.5) * 0.0012;
      const rimY = ey + 0.0004 - 0.0034 * powPos(arch, 0.82) + cornerTilt;
      const botY = ey - 0.0096 - 0.0018 * arch + cornerTilt * 0.30;
      const py = botY + (rimY - botY) * v;
      const px = ex + sin(ang) * (rEye + 0.0015 + 0.0052 * (1 - v));

      const skinZ = evalOrbitalSkinZ(px, py);
      const eyeZ = ez + cos(ang) * (rEye + 0.0004);
      const skinBlend = smooth(0.06, 0.68, 1 - v);
      const edgeTuck = -0.0005 * powPos(1 - v, 2.5) - 0.0009 * (1 - arch) * (1 - v);
      const pz = eyeZ + (skinZ - eyeZ) * skinBlend + edgeTuck;

      const shade = 0.98 + 0.02 * (1 - v);
      return { p: [px, py, pz], c: [shade, shade, shade], uv: uvForHeadPt(px, py, pz), w: headW };
    }, false);

    // Sculpted anatomical ear (smooth curved helix rim, recessed concha, rounded earlobe)
    const earPath = [
      [side * 0.075, 1.594, -0.001, 0.0048, 0.0054, [0.94, 0.94, 0.94]], // soft earlobe
      [side * 0.081, 1.602, -0.009, 0.0044, 0.0058, [0.97, 0.97, 0.97]], // lower helix
      [side * 0.084, 1.617, -0.015, 0.0042, 0.0062, [0.99, 0.99, 0.99]], // mid outer helix
      [side * 0.084, 1.631, -0.014, 0.0042, 0.0060, [0.99, 0.99, 0.99]], // upper helix curve
      [side * 0.081, 1.640, -0.006, 0.0038, 0.0050, [0.96, 0.96, 0.96]], // superior crus
      [side * 0.076, 1.637, 0.003, 0.0032, 0.0040, [0.89, 0.89, 0.89]],  // anterior helix root
    ];
    const earStrokeBase = s.stroke(earPath, [0.96, 0.96, 0.96], 10, () => headW, [0.4, 0.4], true);
    // Remap ear stroke UVs cleanly into head-space Skin_albedo
    for (let vi = earStrokeBase; vi < s.p.length / 3; vi++) {
      const [eu, ev] = uvForHeadPt(s.p[vi * 3], s.p[vi * 3 + 1], s.p[vi * 3 + 2]);
      s.uv[vi * 2] = eu;
      s.uv[vi * 2 + 1] = ev;
    }
    const conchaBase = s.oval(
      side * 0.078, 1.617, -0.006, 0.0058, 0.0185, 0.0115,
      (_px, _py, pz) => {
        const sh = 0.80 + 0.14 * smooth(0.004, -0.014, pz);
        return [sh, sh, sh];
      },
      headW, 8, 12,
    );
    for (let vi = conchaBase; vi < s.p.length / 3; vi++) {
      const [eu, ev] = uvForHeadPt(s.p[vi * 3], s.p[vi * 3 + 1], s.p[vi * 3 + 2]);
      s.uv[vi * 2] = eu;
      s.uv[vi * 2 + 1] = ev;
    }
  }
}

// Map limb/finger/toe UVs cleanly into the neutral limb zone (v in [0.70, 0.97]) of Skin_albedo
function remapLimbUVs(s, startVert) {
  const endVert = s.p.length / 3;
  for (let vi = startVert; vi < endVert; vi++) {
    s.uv[vi * 2] = 0.05 + 0.90 * sat(s.uv[vi * 2]);
    s.uv[vi * 2 + 1] = 0.72 + 0.24 * sat(s.uv[vi * 2 + 1]);
  }
}

function addArmAndHand(s, side) {
  const { T, F, U } = armFrame(side);
  const sh = v3(...BONE_SPECS[side > 0 ? BONES.L_Shoulder : BONES.R_Shoulder].pos);
  const shBone = side > 0 ? BONES.L_Shoulder : BONES.R_Shoulder;
  const elBone = side > 0 ? BONES.L_Elbow : BONES.R_Elbow;
  const foBone = side > 0 ? BONES.L_Forearm : BONES.R_Forearm;
  const wrBone = side > 0 ? BONES.L_Wrist : BONES.R_Wrist;
  const fiBone = side > 0 ? BONES.L_Fingers : BONES.R_Fingers;
  const thBone = side > 0 ? BONES.L_Thumb : BONES.R_Thumb;

  // Athletic sculpted upper arm, smooth full elbow & muscular forearm taper (clears sleeve cuff 100%!)
  const stations = [
    [0.140, 0.039, 0.040, 0.000, 0.000, 1.00], // tucked cleanly inside sleeve
    [0.178, 0.043, 0.043, 0.001, 0.000, 0.98],
    [0.205, 0.044, 0.044, 0.001, 0.000, 0.97], // inside sleeve cuff (outer cuff 0.0515 -> zero poke-through!)
    [0.224, 0.045, 0.045, 0.002, -0.001, 0.96], // smooth emergence past sleeve hem
    [0.248, 0.045, 0.045, 0.002, -0.001, 0.96],
    [0.266, 0.044, 0.044, 0.001, 0.000, 0.95], // dense smooth elbow ring 1
    [0.279, 0.044, 0.044, 0.000, 0.001, 0.95], // dense smooth elbow ring 2
    [0.292, 0.044, 0.044, -0.001, 0.002, 0.95], // exact elbow joint (fuller volume -> zero pinch!)
    [0.305, 0.045, 0.045, 0.001, 0.002, 0.94], // dense smooth elbow ring 4
    [0.320, 0.046, 0.045, 0.002, 0.001, 0.94], // brachioradialis rise
    [0.344, 0.046, 0.044, 0.002, 0.000, 0.94], // muscular athletic upper forearm
    [0.372, 0.044, 0.041, 0.002, -0.001, 0.94], // forearm twist ring 1
    [0.402, 0.040, 0.038, 0.002, -0.001, 0.94], // forearm twist ring 2
    [0.434, 0.037, 0.034, 0.001, -0.001, 0.93], // forearm twist ring 3
    [0.466, 0.034, 0.030, 0.001, 0.000, 0.92],  // forearm twist ring 4
    [0.498, 0.031, 0.026, 0.000, 0.000, 0.90],  // forearm twist ring 5
    [0.528, 0.029, 0.023, 0.000, 0.000, 0.88],  // wrist neck
    [0.550, 0.030, 0.020, 0.000, 0.000, 0.85],  // exact wrist joint
    [0.574, 0.036, 0.019, 0.004, -0.002, 0.78], // proximal palm / thenar
    [0.604, 0.040, 0.017, 0.004, -0.002, 0.73], // mid palm
    [0.628, 0.039, 0.014, 0.001, -0.001, 0.72], // knuckle line
    [0.640, 0.033, 0.010, 0.000, 0.000, 0.76],
  ];

  const armCols = 18;
  const pt = v3();
  const armBase = s.surface(stations.length, armCols, (j, a, _ii, u, _v) => {
    const [t, rF, rU, offF, offU, round] = stations[j];
    const sa = sin(a);
    const ca = cos(a);
    let localF = offF + rF * signed(side * sa, round);
    let localU = offU + rU * signed(ca, round);

    // Sculpted bicep & tricep fullness (smoothly below sleeve cuff)
    if (t > 0.16 && t < 0.27 && localF > 0) {
      localF += 0.0038 * gauss((t - 0.228) / 0.038) * smooth(0, 1, side * sa);
    }
    if (t > 0.16 && t < 0.27 && localF < 0) {
      localF -= 0.0036 * gauss((t - 0.210) / 0.040) * smooth(0, -1, side * sa);
    }
    // Smooth olecranon elbow contour
    if (t > 0.272 && t < 0.314 && side * sa < -0.3) {
      localF -= 0.0040 * gauss((t - 0.292) / 0.016) * smooth(-0.3, -1, side * sa);
    }
    // Thenar (thumb-base) palm muscle cushion
    if (t > 0.558 && t < 0.622 && ca < -0.15 && side * sa > 0.0) {
      localU -= 0.0050 * gauss((t - 0.586) / 0.022) * smooth(-0.15, -0.85, ca) * smooth(0, 0.85, side * sa);
    }

    pt.copy(sh).addScaledVector(T, t).addScaledVector(F, localF).addScaledVector(U, localU);

    const palmar = smooth(0.15, -0.85, ca);
    const isPalm = smooth(0.550, 0.592, t) * palmar;
    const isInner = smooth(0.24, 0.52, t) * palmar * 0.35;
    const dorsalSun = smooth(0.05, 0.88, ca) * 0.30;
    const elbowWarm = gauss((t - 0.292) / 0.032) * smooth(-0.1, -0.9, side * sa) * 0.22;
    let rgb = mixRgb(PAL.skin, PAL.skinSun, dorsalSun);
    if (elbowWarm > 0.02) {
      const wCol = hexToLinear(PAL.skinWarm);
      for (let k = 0; k < 3; k++) rgb[k] += (wCol[k] - rgb[k]) * elbowWarm;
    }
    if (isPalm + isInner > 0.02) {
      const pCol = hexToLinear(PAL.palm);
      const blend = min(1, isPalm * 0.82 + isInner * 0.32);
      for (let k = 0; k < 3; k++) rgb[k] += (pCol[k] - rgb[k]) * blend;
    }
    let ao = 1 - 0.14 * gauss((t - 0.214) / 0.020) - 0.08 * gauss((t - 0.292) / 0.028) * smooth(0.2, 0.9, side * sa);
    ao = sat(ao);
    rgb = [rgb[0] * ao, rgb[1] * ao, rgb[2] * ao];

    // Smooth 4-stage skinning: Shoulder -> Elbow (pure 1-DOF hinge) -> Forearm (wide smooth twist) -> Wrist -> Fingers
    const uEl = smooth(0.248, 0.336, t);
    const uFo = smooth(0.325, 0.522, t);
    const uWr = smooth(0.518, 0.578, t);
    const uFi = smooth(0.618, 0.648, t);

    const wSh = 1 - uEl;
    const wEl = uEl * (1 - uFo);
    const wFo = uFo * (1 - uWr);
    const wWr = uWr * (1 - uFi);
    const wFi = uFi;

    return {
      p: [pt.x, pt.y, pt.z],
      c: rgb,
      uv: [0.05 + 0.90 * sat(u), 0.70 + 0.26 * sat((t - 0.14) / 0.50)],
      w: [
        [shBone, wSh],
        [elBone, wEl],
        [foBone, wFo],
        [wrBone, wWr],
        [fiBone, wFi],
      ],
    };
  }, true);

  // Cap upper bicep hidden in sleeve & distal knuckle ridge cleanly (UVs strictly in limb zone!)
  const pCap0 = sh.clone().addScaledVector(T, 0.138);
  const pCap1 = sh.clone().addScaledVector(T, 0.644);
  s.capRing(armBase, armCols, pCap0.toArray(), PAL.skinDeep, [0.5, 0.72], [[shBone, 1]], false);
  s.capRing(
    armBase + (stations.length - 1) * (armCols + 1),
    armCols,
    pCap1.toArray(),
    PAL.skin,
    [0.5, 0.94],
    [[wrBone, 0.35], [fiBone, 0.65]],
    true,
  );

  // 4 sculpted fingers with natural relaxed grouped spacing & progressive surfer curl (NO stiff rake/fork!)
  const wrPos = sh.clone().addScaledVector(T, 0.550);
  const fingerSpecs = [
    { fOff: 0.025, len: 0.072, r: 0.0085, splay: 0.008, drop: 0.017 },
    { fOff: 0.009, len: 0.079, r: 0.0088, splay: 0.001, drop: 0.022 },
    { fOff: -0.007, len: 0.073, r: 0.0083, splay: -0.006, drop: 0.027 },
    { fOff: -0.022, len: 0.058, r: 0.0073, splay: -0.014, drop: 0.030 },
  ];
  for (const f of fingerSpecs) {
    const baseT = 0.076;
    const pts = [];
    const fracs = [0.0, 0.24, 0.50, 0.76, 0.94, 1.0];
    const radii = [1.08, 0.96, 0.87, 0.75, 0.54, 0.24];
    for (let k = 0; k < fracs.length; k++) {
      const u = fracs[k];
      const p = wrPos
        .clone()
        .addScaledVector(T, baseT + u * f.len * (1 - 0.09 * u * u))
        .addScaledVector(F, f.fOff + u * f.len * f.splay)
        .addScaledVector(U, -f.drop * (0.28 * u + 0.72 * u * u));
      const r = f.r * radii[k];
      const col = k >= 4 ? mixRgb(PAL.skin, PAL.nail, 0.32) : mixRgb(PAL.skin, PAL.skinWarm, 0.14 * u, 0.94 + 0.06 * u);
      const wFi = smooth(0.05, 0.32, u);
      pts.push([p.x, p.y, p.z, r, r * 0.88, col, [[wrBone, 1 - wFi], [fiBone, wFi]]]);
    }
    const fStart = s.p.length / 3;
    s.stroke(pts, PAL.skin, 7, null, [0.5, 0.5], true);
    remapLimbUVs(s, fStart);
  }

  // Relaxed naturally opposed thumb
  const thumbPts = [];
  const tFracs = [0.0, 0.28, 0.58, 0.86, 1.0];
  const tRad = [1.14, 0.98, 0.86, 0.66, 0.24];
  for (let k = 0; k < tFracs.length; k++) {
    const u = tFracs[k];
    const p = wrPos
      .clone()
      .addScaledVector(T, 0.022 + u * 0.063)
      .addScaledVector(F, 0.021 + u * 0.035)
      .addScaledVector(U, -0.008 - u * 0.017);
    const r = 0.0106 * tRad[k];
    const col = k >= 3 ? mixRgb(PAL.skin, PAL.nail, 0.30) : mixRgb(PAL.skin, PAL.palm, 0.16);
    const wTh = smooth(0.04, 0.30, u);
    thumbPts.push([p.x, p.y, p.z, r, r * 0.9, col, [[wrBone, 1 - wTh], [thBone, wTh]]]);
  }
  const tStart = s.p.length / 3;
  s.stroke(thumbPts, PAL.skin, 8, null, [0.5, 0.5], true);
  remapLimbUVs(s, tStart);
}

// ONE CONTINUOUS WATERTIGHT LEG + ANKLE + HEEL + ARCHED BAREFOOT LOFT!
function addLegAndFoot(s, side) {
  const hipBone = side > 0 ? BONES.L_Hip : BONES.R_Hip;
  const kneeBone = side > 0 ? BONES.L_Knee : BONES.R_Knee;
  const ankleBone = side > 0 ? BONES.L_Ankle : BONES.R_Ankle;
  const toeBone = side > 0 ? BONES.L_Toe : BONES.R_Toe;
  const cx = side * 0.092;

  // Smooth continuous ankle instep & knee stations (eliminates sharp ankle step & bent-knee medial pinch!)
  const stations = [
    [0.015, 0.162, 0.00, 0.040, 0.010, 0.011, -0.001 * side, 0.78, 0.000], // 0: distal forefoot cap base
    [0.016, 0.145, 0.00, 0.046, 0.016, 0.016, 0.000, 0.76, 0.000],         // 1: metatarsal ball (sole at y=0.000!)
    [0.019, 0.115, 0.02, 0.043, 0.020, 0.019, -0.001 * side, 0.80, 0.004], // 2: forefoot arch
    [0.024, 0.080, 0.08, 0.039, 0.026, 0.024, -0.002 * side, 0.84, 0.013], // 3: medial arch apex
    [0.032, 0.048, 0.22, 0.036, 0.033, 0.031, -0.002 * side, 0.86, 0.011], // 4: dorsal instep / talus
    [0.042, 0.022, 0.46, 0.035, 0.038, 0.041, -0.001 * side, 0.88, 0.003], // 5: smooth instep-ankle curve 1
    [0.054, 0.002, 0.78, 0.034, 0.041, 0.046, 0.000, 0.90, 0.000],         // 6: calcaneus heel curve
    [0.068, -0.007, 1.12, 0.034, 0.041, 0.043, 0.000, 0.92, 0.000],        // 7: lower talocrural ankle
    [0.082, -0.009, 1.38, 0.033, 0.040, 0.040, 0.000, 0.93, 0.000],        // 8: mid ankle (silky dorsiflexion!)
    [0.098, -0.009, 1.52, 0.032, 0.039, 0.039, 0.000, 0.94, 0.000],        // 9: upper ankle transition
    [0.120, -0.010, PI * 0.5, 0.031, 0.038, 0.039, 0.000, 0.94, 0.000],    // 10: slender Achilles
    [0.165, -0.012, PI * 0.5, 0.034, 0.041, 0.044, 0.000, 0.96, 0.000],    // 11: lower calf
    [0.232, -0.015, PI * 0.5, 0.044, 0.048, 0.058, -0.002 * side, 0.96, 0.000], // 12: soleus
    [0.314, -0.018, PI * 0.5, 0.057, 0.055, 0.074, -0.004 * side, 0.95, 0.000], // 13: medial gastrocnemius
    [0.376, -0.015, PI * 0.5, 0.059, 0.057, 0.074, -0.002 * side, 0.95, 0.000], // 14: lateral gastrocnemius
    [0.422, -0.008, PI * 0.5, 0.054, 0.056, 0.062, 0.000, 0.95, 0.000],    // 15: below knee
    [0.460, -0.001, PI * 0.5, 0.054, 0.058, 0.059, 0.000, 0.95, 0.000],    // 16: dense knee ring 1
    [0.484, 0.004, PI * 0.5, 0.056, 0.060, 0.059, 0.000, 0.94, 0.000],     // 17: dense knee ring 2
    [0.506, 0.007, PI * 0.5, 0.058, 0.063, 0.061, 0.000, 0.94, 0.000],     // 18: patella center (smooth!)
    [0.528, 0.007, PI * 0.5, 0.060, 0.065, 0.063, 0.000, 0.94, 0.000],     // 19: dense knee ring 4 (no xShift kink!)
    [0.552, 0.006, PI * 0.5, 0.062, 0.067, 0.065, 0.000, 0.95, 0.000],     // 20: vastus medialis
    [0.588, 0.005, PI * 0.5, 0.065, 0.069, 0.068, 0.000, 0.95, 0.000],     // 21: exits boardshorts hem
    [0.628, 0.004, PI * 0.5, 0.066, 0.069, 0.067, 0.000, 0.96, 0.000],     // 22: tucked inside shorts
    [0.660, 0.002, PI * 0.5, 0.050, 0.052, 0.052, 0.000, 0.98, 0.000],     // 23: closed thigh top
  ];

  const legCols = 22;
  const legBase = s.surface(stations.length, legCols, (j, a, _ii, u, _v) => {
    const [cy, cz, theta, rx, rFront, rBack, xShift, round, archLift] = stations[j];
    const sa = sin(a);
    const ca = cos(a);
    const nx = signed(sa, round);
    const nf = signed(ca, round);
    const rF = nf >= 0 ? rFront : rBack;

    const fy = cos(theta);
    const fz = sin(theta);
    let x = cx + xShift + rx * nx;
    let y = cy + rF * nf * fy;
    let z = cz + rF * nf * fz;

    if (j <= 7) {
      if (j <= 1) {
        const lateralSweep = smooth(-0.2, 0.9, side * nx);
        z -= (j === 0 ? 0.015 : 0.008) * lateralSweep;
      }
      if (j >= 5 && j <= 6 && nf < -0.15) {
        const heelBulge = powPos(-nf, 1.4);
        z -= 0.006 * heelBulge * (j === 6 ? 1.0 : 0.6);
      }
      if (y < 0.0) y = 0.0;
      if (archLift > 0 && nf < 0) {
        const medial = smooth(-0.10, 0.85, -side * nx);
        y += archLift * medial * (-nf);
      }
      if (j >= 2 && j <= 5 && nf > 0.2) {
        y += 0.004 * (-side * nx) * nf * smooth(1.5, 4.0, j);
      }
    }

    if (j >= 9) {
      if (y > 0.13 && y < 0.44 && ca > 0.55) {
        z += 0.0048 * powPos(ca, 5) * smooth(0.13, 0.22, y) * (1 - smooth(0.38, 0.44, y));
      }
      if (y > 0.465 && y < 0.548) {
        const pat = gauss((y - 0.508) / 0.025) * powPos(ca, 2.6);
        z += 0.0046 * pat;
        const pop = gauss((y - 0.504) / 0.028) * powPos(-ca, 2);
        z += 0.0034 * pop;
      }
      if (y > 0.070 && y < 0.112) {
        const med = gauss((y - 0.092) / 0.012) * powPos(-side * sa, 3);
        const lat = gauss((y - 0.084) / 0.012) * powPos(side * sa, 3);
        x += -side * 0.0040 * med + side * 0.0036 * lat;
      }
      if (y > 0.085 && y < 0.24 && ca < -0.5) {
        const ach = gauss((y - 0.145) / 0.052) * powPos(-ca, 4);
        z -= 0.0032 * ach;
      }
    }

    // Subtle organic skin shading (warm kneecap tone dampens specular hotspot, natural calf/shin contour)
    const isSole = j <= 6 ? smooth(-0.15, -0.75, nf) : 0;
    const kneeBlush = gauss((y - 0.508) / 0.042) * smooth(0.10, 0.92, ca) * 0.34;
    const shinWarm = gauss((y - 0.310) / 0.105) * smooth(-0.15, 0.75, ca) * 0.12;
    let rgb = mixRgb(PAL.skin, PAL.skinSun, smooth(0.15, 0.85, ca) * 0.20 + shinWarm);
    if (kneeBlush > 0.02) {
      const kCol = hexToLinear(PAL.skinWarm);
      for (let k = 0; k < 3; k++) rgb[k] += (kCol[k] - rgb[k]) * kneeBlush;
    }
    if (isSole > 0.02) {
      const pCol = hexToLinear(PAL.palm);
      for (let k = 0; k < 3; k++) rgb[k] += (pCol[k] - rgb[k]) * isSole * 0.62;
    }
    let ao = 1.0;
    ao -= 0.20 * gauss((y - 0.580) / 0.024);
    ao -= 0.12 * gauss((y - 0.502) / 0.036) * smooth(-0.2, -0.9, ca);
    ao -= 0.07 * gauss((y - 0.452) / 0.026) * smooth(0.25, 0.85, ca);
    if (side < 0) ao -= 0.18 * gauss((y - 0.126) / 0.022);
    if (j <= 6) ao *= 0.89 + 0.11 * smooth(-0.4, 0.6, nf);
    ao = sat(ao);
    rgb = [rgb[0] * ao, rgb[1] * ao, rgb[2] * ao];

    // Smooth monotonic skinning: Toe -> Ankle -> Knee -> Hip (eliminates ankle & medial knee creases!)
    const wToe = j <= 4 ? smooth(0.114, 0.150, z) : 0;
    const wAnkleRaw = smooth(0.136, 0.056, y);
    const wAnkle = max(0, (1 - wToe) * wAnkleRaw);
    const wKnee = smooth(0.568, 0.444, y) * max(0, 1 - wAnkleRaw);
    const wHip = max(0, 1 - wToe - wAnkle - wKnee);

    return {
      p: [x, y, z],
      c: rgb,
      uv: [0.05 + 0.90 * sat(u), 0.70 + 0.26 * (j / (stations.length - 1))],
      w: [
        [hipBone, wHip],
        [kneeBone, wKnee],
        [ankleBone, wAnkle],
        [toeBone, wToe],
      ],
    };
  }, true);

  s.capRing(legBase, legCols, [cx, 0.015, 0.166], PAL.skin, [0.5, 0.72], [[toeBone, 1]], false);
  s.capRing(
    legBase + (stations.length - 1) * (legCols + 1),
    legCols,
    [cx, 0.662, 0.002],
    PAL.skinDeep,
    [0.5, 0.95],
    [[hipBone, 1]],
    true,
  );

  // 5 organically blended bare toes tucked seamlessly into forefoot metatarsal pad (tight natural spacing!)
  const toeSpecs = [
    { off: -0.024, len: 0.057, rx: 0.0130, ry: 0.0102, z0: 0.132 },
    { off: -0.009, len: 0.054, rx: 0.0092, ry: 0.0085, z0: 0.133 },
    { off: 0.004, len: 0.048, rx: 0.0084, ry: 0.0079, z0: 0.131 },
    { off: 0.015, len: 0.041, rx: 0.0078, ry: 0.0073, z0: 0.128 },
    { off: 0.025, len: 0.034, rx: 0.0072, ry: 0.0067, z0: 0.124 },
  ];
  const toeW = [[toeBone, 1]];
  for (const t of toeSpecs) {
    const tx = cx + side * t.off;
    const z0 = t.z0;
    const pts = [
      [tx, t.ry * 1.18, z0, t.rx * 1.30, t.ry * 1.14, mixRgb(PAL.skin, PAL.skinWarm, 0.05, 0.97), toeW],
      [tx, t.ry * 1.05, z0 + t.len * 0.36, t.rx * 1.05, t.ry * 0.99, mixRgb(PAL.skin, PAL.skinSun, 0.10), toeW],
      [tx, t.ry * 0.93, z0 + t.len * 0.72, t.rx * 0.95, t.ry * 0.87, mixRgb(PAL.skin, PAL.nail, 0.38), toeW],
      [tx, t.ry * 0.78, z0 + t.len * 0.94, t.rx * 0.64, t.ry * 0.56, mixRgb(PAL.skin, PAL.nail, 0.48), toeW],
      [tx, t.ry * 0.64, z0 + t.len, t.rx * 0.25, t.ry * 0.22, mixRgb(PAL.skin, PAL.nail, 0.46), toeW],
    ];
    const toeStart = s.p.length / 3;
    s.stroke(pts, PAL.skin, 8, null, [0.4, 0.4], true);
    remapLimbUVs(s, toeStart);
  }
}

function buildSkinMesh(skeleton, parent, material) {
  const s = new SkinnedShape();
  addHeadAndNeck(s);
  addArmAndHand(s, 1);
  addArmAndHand(s, -1);
  addLegAndFoot(s, 1);
  addLegAndFoot(s, -1);
  return s.toSkinnedMesh('Surfer_Skin', material, skeleton, parent);
}

// ---------------------------------------------------------------------------
// 2. High-Resolution Glossy 3D Eyes with 256x256 Procedural Iris/Sclera Map
// ---------------------------------------------------------------------------
function buildEyesMesh(skeleton, parent, material) {
  const s = new SkinnedShape();
  const wHead = [[BONES.Head, 1]];
  for (const side of [-1, 1]) {
    const ex = side * 0.0305;
    const ey = 1.6355;
    const ez = 0.0695;
    const r = 0.0112;
    const base = s.oval(
      ex, ey, ez, r, r, r * 1.02,
      () => [1, 1, 1],
      wHead, 16, 28,
    );
    // Remap front-hemisphere spherical coords cleanly onto Eye_albedo (with subtle natural convergence!)
    for (let vi = base; vi < s.p.length / 3; vi++) {
      const dx = (s.p[vi * 3] - ex) / r + side * 0.032; // slight focused inward gaze convergence
      const dy = (s.p[vi * 3 + 1] - ey) / r;
      const dz = (s.p[vi * 3 + 2] - ez) / (r * 1.02);
      if (dz >= 0) {
        s.uv[vi * 2] = clamp(0.5 + dx * 0.48, 0.02, 0.98);
        s.uv[vi * 2 + 1] = clamp(0.5 + dy * 0.48, 0.02, 0.98);
      } else {
        s.uv[vi * 2] = 0.03;
        s.uv[vi * 2 + 1] = 0.95;
      }
    }
  }
  return s.toSkinnedMesh('Eyes', material, skeleton, parent);
}

// ---------------------------------------------------------------------------
// 3. Natural Layered Swept-Back Wet Surfer Hair
//    Feathered matte-wet wavy base shell + sleek razor-tapered 3D swept surfer
//    locks (ZERO blunt tube ends, ZERO plastic dome glare, ZERO jagged fins!).
// ---------------------------------------------------------------------------
function buildHairMesh(skeleton, parent, material, style = 0) {
  const s = new SkinnedShape();
  const hairWeight = (_x, y, z) => {
    const wNeck = smooth(1.575, 1.518, y) * smooth(-0.04, -0.095, z) * 0.30;
    return [
      [BONES.Head, 1 - wNeck],
      [BONES.Neck, wNeck],
    ];
  };

  // A. Sculpted wavy matte-wet hair base with recessed athletic temples, tapered sideburns & soft nape
  const hairRows = 18;
  const hairCols = 72;
  const hairBase = s.surface(hairRows, hairCols, (j, a, _ii, u, v) => {
    const f = j / (hairRows - 1);
    const sa = sin(a);
    const ca = cos(a);
    const asa = abs(sa);

    // Organic, slightly irregular athletic surfer hairline (breaks up rigid helmet edge naturally!)
    const frontFactor = smooth(-0.65, 0.55, ca);
    const earArch = 0.013 * gauss((ca + 0.04) / 0.28);
    const sideburnDip = -0.017 * gauss((ca - 0.32) / 0.21) * smooth(0.65, 0.94, asa);
    const templeRecess = 0.0115 * gauss((ca - 0.65) / 0.26) * gauss((asa - 0.64) / 0.26);
    const partSweep = 0.0055 * sin(sa * 2.3 - 0.65) * powPos(max(0, ca), 1.25);
    const softScallop = (0.0022 * sin(a * 9 + 0.4) + 0.0014 * cos(a * 15 - 0.8)) * smooth(0.0, 0.75, ca);
    const yBottom =
      1.536 +
      0.136 * frontFactor +
      earArch +
      sideburnDip +
      templeRecess +
      partSweep +
      softScallop;

    const yTop = 1.753;
    const yFrac = 1 - (1 - f) ** 1.72;
    let y = yBottom + (yTop - yBottom) * yFrac;

    const [, sRx, sRz, sCz, sRound] = sampleHeadRing(y);
    const occip = ca < -0.20 && y > 1.56 && y < 1.72
      ? 0.0080 * gauss((y - 1.642) / 0.046) * smooth(-0.20, -0.85, ca)
      : 0;

    // Feathered hairline -> lush swept-back surfer crown fullness -> soft tapered sides/nape
    const edgeFeather = smooth(0.0, 0.26, f);
    const crownFull = smooth(0.16, 0.86, f);
    const sideTaper = 0.72 + 0.28 * (1 - gauss((ca - 0.22) / 0.42));
    const thick = (0.0052 + 0.0098 * crownFull) * edgeFeather * sideTaper;
    const rimTuck = -0.0022 * (1 - smooth(0.0, 0.14, f));

    // Organic sculpted swept-back wave relief across crown & sides (replaces detached forehead petals!)
    const wave =
      (0.0032 * sin(a * 7 + f * 3.8 + 0.55 * ca) +
       0.0018 * cos(a * 13 - f * 4.4) +
       0.0010 * sin(a * 19 + f * 5.2)) *
      smooth(0.12, 0.42, f);
    const frontLift = 0.0135 * smooth(0.14, 0.76, f) * smooth(0.08, 0.95, ca) * (0.68 + 0.32 * gauss((sa + 0.24) / 0.56));
    const backFlow = 0.0085 * smooth(0.22, 0.88, f) * smooth(0.35, -0.85, ca);

    let x = (sRx + thick + rimTuck + wave * 0.78) * signed(sa, sRound);
    let z = sCz + (sRz + thick + rimTuck + wave * 0.88) * signed(ca, sRound) - occip;
    x -= 0.0050 * smooth(0.24, 0.90, f) * smooth(-0.1, 0.85, ca);
    z -= (0.0055 * frontLift / 0.0135 + backFlow);
    y += 0.0068 * smooth(0.30, 1.0, f) + frontLift * 0.85;

    const rootAO = 0.72 + 0.28 * smooth(0.0, 0.68, f);
    return { p: [x, y, z], c: [rootAO, rootAO * 0.97, rootAO * 0.94], uv: [u * 2.4, v * 1.5], w: hairWeight(x, y, z) };
  }, true);

  s.capRing(
    hairBase + (hairRows - 1) * (hairCols + 1),
    hairCols,
    [-0.004, 1.769, -0.020],
    [0.95, 0.92, 0.88],
    [0.5, 1.5],
    [[BONES.Head, 1]],
    true,
  );

  // Helper: evaluate smooth skull surface + outward lift for sleek integrated swept hair ribbons
  function skullSurf(a, y, lift, backShift = 0) {
    const [, sRx, sRz, sCz, sRound] = sampleHeadRing(clamp(y, 1.52, 1.753));
    const sa = sin(a);
    const ca = cos(a);
    const occip = ca < -0.20 && y > 1.56 && y < 1.72
      ? 0.0080 * gauss((y - 1.642) / 0.046) * smooth(-0.20, -0.85, ca)
      : 0;
    return [
      (sRx + lift) * signed(sa, sRound),
      y,
      sCz + (sRz + lift) * signed(ca, sRound) - occip - backShift,
    ];
  }

  // B. Integrated Swept-Back Wet Surfer Crown & Occipital Wave Ribbons
  //    Nestled seamlessly INTO the hair volume (strictly behind the hairline, NEVER floating
  //    dark leaves over bare forehead/temple skin!) for natural tousled surfer flow & silhouette!
  function addLock(pts, wBase, hBase, tipWarm = 0.35) {
    const strokePts = pts.map((pt, idx) => {
      const f = idx / max(1, pts.length - 1);
      const bell = powPos(sin(PI * f), 0.85);
      const rw = 0.0010 + wBase * bell;
      const rh = 0.0007 + hBase * bell;
      const lum = 0.78 + 0.28 * smooth(0.15, 0.85, f) * (0.75 + 0.25 * tipWarm);
      const col = [sat(lum * (1 + 0.08 * tipWarm)), sat(lum * (1 + 0.03 * tipWarm)), sat(lum * 0.94)];
      return [pt[0], pt[1], pt[2], rw, rh, col];
    });
    s.stroke(strokePts, [0.88, 0.85, 0.82], 7, (px, py, pz) => hairWeight(px, py, pz), [0.35, 1.0], true);
  }

  // Both alternatives use the same skull surface, neck blend and skeleton.
  // Shapes are generated at selection time and reused on subsequent rides.
  if (style === 2) {
    // Close curls follow the silhouette of the actual hair cap. Vary the
    // vertical offset and twist in successive rows to break up the grid.
    for (let ring = 0; ring < 7; ring++) {
      const count = [18, 17, 15, 13, 10, 6, 3][ring];
      for (let lock = 0; lock < count; lock++) {
        const u = (lock + 0.43 * ring) / count;
        const col = Math.round(u * hairCols) % hairCols;
        const row = 3 + 2 * ring;
        const seed = 9.52 * lock + 3.41 * ring;
        const k = 3 * (hairBase + row * (hairCols + 1) + col);
        const radius = 0.012 + 0.003 * sin(seed) + 0.004 * sin(ring * 0.55);
        const lum = 0.77 + 0.15 * sin(seed * 5.27);
        s.oval(s.p[k], s.p[k + 1] + 0.004 * cos(seed), s.p[k + 2],
          radius, radius * 1.10, radius * 1.05,
          [lum, lum, lum], [[BONES.Head, 1]], 4, 6);
      }
    }
    return s.buildGeometry(true);
  }

  if (style === 1) {
    const knotWeight = [[BONES.Head, 1]];
    s.oval(0, 1.748, -0.087, 0.047, 0.036, 0.041,
      [0.76, 0.72, 0.68], knotWeight, 6, 14);
    s.oval(-0.002, 1.783, -0.110, 0.059, 0.049, 0.055,
      [1.0, 0.94, 0.88], knotWeight, 9, 20);
    // The swept sides converge on the tie, with tapered spirals around it.
    for (let j = 0; j < 14; j++) {
      const a = j * TAU / 14;
      const path = [];
      for (let k = 0; k <= 8; k++) {
        const f = k / 8, theta = a + 1.12 * f;
        const r = (0.052 + 0.003 * sin(5 * a)) * sin(f * PI);
        path.push([-0.002 + 1.08 * r * sin(theta), 1.727 + 0.099 * f,
          -0.088 - 0.042 * f + r * cos(theta)]);
      }
      addLock(path, 0.012, 0.008, 0.80);
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const a = side * (1.31 + 0.29 * i);
        const y = 1.679 - i * 0.021;
        addLock([skullSurf(a, y, 0.002), skullSurf(a, y + 0.020, 0.011),
          skullSurf(a + side * 0.17, y + 0.046, 0.014),
          skullSurf(a + side * 0.49, 1.705, 0.015),
          [side * 0.042, 1.73, -0.084], [side * 0.026, 1.757, -0.090]],
          0.0074, 0.004, 0.78);
      }
    }
    return s.buildGeometry(true);
  }

  // 1) Swept-back wavy crown ridges flowing smoothly from behind the forehead hairline over the crown to nape
  const crownSpecs = [
    { x0: -0.048, sweep: -0.007, y0: 1.690, lift: 0.008, w: 0.013, h: 0.0032, warm: 0.42 },
    { x0: -0.032, sweep: -0.012, y0: 1.686, lift: 0.010, w: 0.015, h: 0.0038, warm: 0.58 },
    { x0: -0.014, sweep: -0.015, y0: 1.684, lift: 0.012, w: 0.016, h: 0.0040, warm: 0.68 },
    { x0: 0.004, sweep: -0.015, y0: 1.684, lift: 0.012, w: 0.016, h: 0.0040, warm: 0.72 },
    { x0: 0.022, sweep: -0.011, y0: 1.686, lift: 0.011, w: 0.015, h: 0.0038, warm: 0.62 },
    { x0: 0.038, sweep: -0.006, y0: 1.690, lift: 0.009, w: 0.014, h: 0.0034, warm: 0.48 },
    { x0: 0.052, sweep: -0.002, y0: 1.694, lift: 0.007, w: 0.012, h: 0.0030, warm: 0.36 },
  ];
  for (const lk of crownSpecs) {
    const h = sqrt(max(0.36, 1 - (lk.x0 / 0.080) ** 2));
    const pts = [
      // Root buried cleanly inside hair cap behind hairline (zero protruding petal!)
      [lk.x0, lk.y0, 0.076 * h - 0.006],
      [lk.x0 + lk.sweep * 0.25, lk.y0 + 0.028, 0.060 * h + 0.004],
      [lk.x0 + lk.sweep * 0.55, 1.748 + lk.lift * 0.65 * h, 0.018 * h + 0.001],
      [lk.x0 + lk.sweep * 0.80, 1.742 + lk.lift * 0.55 * h, -0.038 * h - 0.006],
      [lk.x0 + lk.sweep * 0.84, 1.704 + lk.lift * 0.30 * h, -0.084 * h - 0.010],
      [lk.x0 + lk.sweep * 0.70, 1.640, -0.092 * h - 0.008],
      [lk.x0 + lk.sweep * 0.50, 1.568, -0.070 * h - 0.006],
    ];
    addLock(pts, lk.w, lk.h, lk.warm);
  }

  // 2) Sleek swept parietal & behind-ear waves hugging closely to the sides (zero protruding ear-tufts!)
  for (const side of [-1, 1]) {
    const sideSpecs = [
      { a0: side * 1.38, a1: side * 2.35, y0: 1.678, y1: 1.618, lift: 0.0034, w: 0.011, h: 0.0024, warm: 0.38 },
      { a0: side * 1.72, a1: side * 2.60, y0: 1.660, y1: 1.576, lift: 0.0036, w: 0.011, h: 0.0024, warm: 0.30 },
      { a0: side * 2.15, a1: side * 2.84, y0: 1.628, y1: 1.546, lift: 0.0034, w: 0.010, h: 0.0022, warm: 0.22 },
    ];
    for (const sp of sideSpecs) {
      const pts = [];
      for (let k = 0; k <= 6; k++) {
        const f = k / 6;
        const a = sp.a0 + (sp.a1 - sp.a0) * f;
        const archY = 0.010 * sin(PI * f);
        const y = sp.y0 + (sp.y1 - sp.y0) * f + archY;
        const l = 0.001 + sp.lift * sin(PI * f);
        pts.push(skullSurf(a, y, l, 0.003 * sin(PI * f)));
      }
      addLock(pts, sp.w, sp.h, sp.warm);
    }
  }

  // 3) Soft tapered occipital back-of-head wet layers (organic rounded rear silhouette in 02 & 03!)
  for (const [i, aMid] of [-2.85, -2.48, 2.48, 2.85].entries()) {
    const swirl = i % 2 === 0 ? 0.12 : -0.12;
    const pts = [];
    for (let k = 0; k <= 6; k++) {
      const f = k / 6;
      const a = aMid + swirl * sin(PI * f);
      const y = 1.718 - 0.175 * f;
      const l = 0.001 + 0.0072 * sin(PI * f);
      pts.push(skullSurf(a, y, l, 0.004 * sin(PI * f)));
    }
    addLock(pts, 0.013, 0.0032, 0.28 + 0.12 * (i % 2));
  }

  return s.toSkinnedMesh('Hair', material, skeleton, parent);
}

// ---------------------------------------------------------------------------
// 4. TRUE BIFURCATED WATERTIGHT ATHLETIC RAGLAN RASH GUARD
//    Torso + sleeves form ONE continuous welded surface paired with a 512x512
//    UV-mapped full-albedo texture (crisp bright ivory left-chest wave emblem,
//    razor-sharp collar & side panels, zero vertex color bleed, snug cuffs!).
// ---------------------------------------------------------------------------
function buildRashGuardMesh(skeleton, parent, material) {
  const s = new SkinnedShape();
  const cols = 32;
  const stride = cols + 1;
  const halfCols = cols / 2; // 16 = exact back center (-PI / +PI)

  function torsoPt(ring, a) {
    const [y0, rx, rz, cz, round] = ring;
    const sa = sin(a);
    const ca = cos(a);
    let x = rx * signed(sa, round);
    let y = y0;
    let z = cz + rz * signed(ca, round);
    const ax = abs(x);

    if (y > 1.21 && y < 1.38 && ca > 0.25) {
      const pec = gauss((y - 1.295) / 0.048) * gauss((ax - 0.078) / 0.052) * smooth(0.25, 0.88, ca);
      const sternum = gauss((y - 1.295) / 0.055) * gauss(x / 0.018) * smooth(0.6, 1.0, ca);
      z += 0.011 * pec - 0.0055 * sternum;
    }
    if (y > 1.18 && y < 1.40 && ca < -0.25) {
      const spineDip = gauss(x / 0.024) * smooth(-0.35, -0.95, ca) * smooth(1.18, 1.26, y);
      const scap = gauss((y - 1.31) / 0.055) * gauss((ax - 0.072) / 0.046) * smooth(-0.25, -0.85, ca);
      z += 0.0085 * spineDip - 0.0055 * scap;
    }
    return [x, y, z];
  }

  // Neutral soft-white geometric AO so 512x512 Rash_guard_insignia drives all crisp colors & white emblem!
  function torsoAO(y, a, isInner = false) {
    if (isInner) return [0.18, 0.18, 0.18];
    const ca = cos(a);
    let ao = 1.0;
    ao -= 0.10 * gauss((y - 0.992) / 0.020);
    ao -= 0.07 * gauss((y - 1.215) / 0.032) * smooth(0.2, 0.9, ca);
    ao -= 0.09 * gauss((y - 1.458) / 0.016);
    ao = sat(ao);
    return [ao, ao, ao];
  }

  function torsoUV(aWrap, y) {
    const u = clamp(0.5 + aWrap / TAU, 0.002, 0.998);
    const v = 0.34 + 0.64 * sat((y - 0.984) / 0.489);
    return [u, v];
  }

  // A. Lower closed torso cylinder from hem (0.984) -> armpit (1.304) with dense rib ring (1.272)
  //    Wrap seam cleanly at BACK center (k=0 -> a=-PI, k=16 -> a=0 front center, k=32 -> a=+PI)!
  const lowerRings = [
    [0.988, 0.148, 0.104, -0.010, 0.91], // inner hem return
    [0.984, 0.156, 0.111, -0.010, 0.91], // hem rim
    [1.008, 0.152, 0.108, -0.010, 0.91],
    [1.040, 0.146, 0.102, -0.009, 0.92],
    [1.078, 0.142, 0.099, -0.008, 0.92], // athletic tapered waist
    [1.124, 0.149, 0.104, -0.008, 0.91],
    [1.178, 0.162, 0.112, -0.009, 0.90],
    [1.236, 0.175, 0.119, -0.009, 0.89],
    [1.272, 0.179, 0.120, -0.009, 0.895], // smooth sub-armpit rib ring (prevents stretch!)
    [1.304, 0.181, 0.121, -0.009, 0.90],  // armpit bifurcation ring
  ];

  const lowerBase = s.surface(lowerRings.length, cols, (j, _a, ii, u) => {
    const tCol = ii === 0 && u > 0.5 ? 1.0 : u;
    const aWrap = (tCol - 0.5) * TAU; // [-PI, +PI], 0 at front center
    const p = torsoPt(lowerRings[j], aWrap);
    if (j >= 2 && j <= 6) {
      const crease = 0.0022 * sin(j * 2.8 + 0.8 * cos(aWrap)) * (0.55 + 0.45 * sin(4 * aWrap));
      p[0] += crease * sin(aWrap);
      p[2] += crease * cos(aWrap);
    }
    return {
      p,
      c: torsoAO(p[1], aWrap, j === 0),
      uv: torsoUV(aWrap, p[1]),
      w: upperBodyWeights(p[0], p[1], p[2]),
    };
  }, true);

  const armpitRowStart = lowerBase + (lowerRings.length - 1) * stride;
  // Convert standard col (0=front, 8=left, 16=back, 24=right) -> shifted index k in lowerBase/collarBase
  const colToK = col => (col + halfCols) % cols;

  // B. Upper torso front panel (cols -5..+5) & back panel (cols 11..16 | 16..21 split cleanly at back UV seam)
  const upperSteps = [
    [1.304, 0.181, 0.121, -0.009, 0.90],
    [1.338, 0.168, 0.116, -0.009, 0.91],
    [1.370, 0.151, 0.107, -0.010, 0.92],
    [1.400, 0.132, 0.095, -0.011, 0.94],
    [1.428, 0.108, 0.081, -0.012, 0.96],
    [1.454, 0.075, 0.065, -0.012, 0.98],
  ];
  const nUp = upperSteps.length;

  const frontCols = [];
  for (let c = -5; c <= 5; c++) frontCols.push((c + cols) % cols);
  const frontGrid = Array.from({ length: nUp }, () => new Array(frontCols.length));
  for (let m = 0; m < nUp; m++) {
    for (let k = 0; k < frontCols.length; k++) {
      const col = frontCols[k];
      const cOff = k - 5; // -5..+5
      const aWrap = (cOff * TAU) / cols;
      const p = torsoPt(upperSteps[m], aWrap);
      const vid = s.add(
        p,
        torsoAO(p[1], aWrap, false),
        torsoUV(aWrap, p[1]),
        upperBodyWeights(p[0], p[1], p[2]),
      );
      frontGrid[m][k] = { id: vid, p };
      if (m === 0) {
        s.seamPairs.push([armpitRowStart + colToK(col), vid]);
      }
      if (m > 0 && k > 0) {
        const a0 = frontGrid[m - 1][k - 1].id;
        const b0 = frontGrid[m - 1][k].id;
        const c0 = frontGrid[m][k - 1].id;
        const d0 = frontGrid[m][k].id;
        s.faces.push(a0, b0, c0, b0, d0, c0);
      }
    }
  }

  // Back upper panel split cleanly at col 16 (+PI vs -PI) so UV never stretches across the front chest!
  const backSpecs = [
    [11, 11], [12, 12], [13, 13], [14, 14], [15, 15], [16, 16], // left-back (+PI side)
    [16, -16], [17, -15], [18, -14], [19, -13], [20, -12], [21, -11], // right-back (-PI side)
  ];
  const backGrid = Array.from({ length: nUp }, () => new Array(backSpecs.length));
  for (let m = 0; m < nUp; m++) {
    for (let k = 0; k < backSpecs.length; k++) {
      const [col, signedCol] = backSpecs[k];
      const aWrap = (signedCol * TAU) / cols;
      const p = torsoPt(upperSteps[m], aWrap);
      const vid = s.add(
        p,
        torsoAO(p[1], aWrap, false),
        torsoUV(aWrap, p[1]),
        upperBodyWeights(p[0], p[1], p[2]),
      );
      backGrid[m][k] = { id: vid, p };
      if (m === 0) {
        const kShift = signedCol === 16 ? cols : colToK(col);
        s.seamPairs.push([armpitRowStart + kShift, vid]);
      }
      if (k === 6) {
        // Weld normals across exact back center UV split
        s.seamPairs.push([backGrid[m][5].id, vid]);
      } else if (m > 0 && k > 0) {
        const a0 = backGrid[m - 1][k - 1].id;
        const b0 = backGrid[m - 1][k].id;
        const c0 = backGrid[m][k - 1].id;
        const d0 = backGrid[m][k].id;
        s.faces.push(a0, b0, c0, b0, d0, c0);
      }
    }
  }

  // C. Closed mock-neck collar ring rising from m=5 (1.454) -> 1.473 -> tucked inner collar
  const collarRings = [
    [1.454, 0.075, 0.065, -0.012, 0.98],
    [1.464, 0.069, 0.061, -0.011, 0.99],
    [1.473, 0.064, 0.058, -0.011, 0.99],
    [1.468, 0.055, 0.051, -0.011, 0.99], // inner return tucked cleanly inside neck
  ];
  const collarBase = s.surface(collarRings.length, cols, (j, _a, ii, u) => {
    const tCol = ii === 0 && u > 0.5 ? 1.0 : u;
    const aWrap = (tCol - 0.5) * TAU;
    const p = torsoPt(collarRings[j], aWrap);
    return {
      p,
      c: torsoAO(p[1], aWrap, j === 3),
      uv: torsoUV(aWrap, j === 3 ? 1.473 : p[1]),
      w: upperBodyWeights(p[0], p[1], p[2]),
    };
  }, true);

  for (let k = 0; k < frontCols.length; k++) {
    s.seamPairs.push([collarBase + colToK(frontCols[k]), frontGrid[nUp - 1][k].id]);
  }
  for (let k = 0; k < backSpecs.length; k++) {
    const [col, signedCol] = backSpecs[k];
    const kShift = signedCol === 16 ? cols : colToK(col);
    s.seamPairs.push([collarBase + kShift, backGrid[nUp - 1][k].id]);
  }

  // D. TRUE CONTINUOUS RAGLAN SLEEVES lofting directly out from the exact 22-vertex raglan openings!
  for (const side of [1, -1]) {
    const { T, F, U } = side > 0 ? AF_L : AF_R;
    const sh = side > 0 ? LA.sh : RA.sh;

    const loop = [];
    const addCollarPt = col => {
      const p = torsoPt(collarRings[0], (col * TAU) / cols);
      loop.push({ id: collarBase + colToK(col), p, isCollar: true });
    };
    const addArmpitPt = col => {
      const p = torsoPt(lowerRings[lowerRings.length - 1], (col * TAU) / cols);
      loop.push({ id: armpitRowStart + colToK(col), p, isCollar: false });
    };

    if (side > 0) {
      for (const col of [8, 7, 6, 5]) addCollarPt(col);
      for (let m = nUp - 2; m >= 0; m--) loop.push({ id: frontGrid[m][frontCols.length - 1].id, p: frontGrid[m][frontCols.length - 1].p, isCollar: false });
      for (const col of [6, 7, 8, 9, 10, 11]) addArmpitPt(col);
      for (let m = 1; m <= nUp - 1; m++) loop.push({ id: backGrid[m][0].id, p: backGrid[m][0].p, isCollar: m === nUp - 1 });
      for (const col of [10, 9]) addCollarPt(col);
    } else {
      for (const col of [24, 23, 22, 21]) addCollarPt(col);
      for (let m = nUp - 2; m >= 0; m--) loop.push({ id: backGrid[m][backSpecs.length - 1].id, p: backGrid[m][backSpecs.length - 1].p, isCollar: false });
      for (const col of [22, 23, 24, 25, 26, 27]) addArmpitPt(col);
      for (let m = 1; m <= nUp - 1; m++) loop.push({ id: frontGrid[m][0].id, p: frontGrid[m][0].p, isCollar: m === nUp - 1 });
      for (const col of [26, 25]) addCollarPt(col);
    }

    const nLoop = loop.length; // 22 vertices

    // Sleek athletic sleeve profile with snug wet cuff (outer 0.049x0.050, inner tucked cleanly INSIDE bicep!)
    const sleeveRings = [
      [0.00, -0.058, 0.058, 0.056, -0.010, 0], // exact raglan seam
      [0.20, -0.036, 0.057, 0.055, -0.009, 0], // trapezius slope
      [0.44, -0.012, 0.056, 0.054, -0.007, 0], // acromion
      [0.68, 0.014, 0.055, 0.054, -0.004, 0],  // upper deltoid cap
      [0.88, 0.044, 0.054, 0.054, -0.002, 0],  // mid deltoid
      [0.98, 0.076, 0.053, 0.053, -0.001, 0],  // lower deltoid
      [1.00, 0.112, 0.053, 0.053, -0.001, 0],  // upper bicep
      [1.00, 0.156, 0.052, 0.052, -0.001, 0],  // mid bicep
      [1.00, 0.192, 0.052, 0.052, -0.001, 0],  // lower bicep
      [1.00, 0.209, 0.052, 0.052, -0.001, 1],  // outer sleeve cuff band
      [1.00, 0.215, 0.0512, 0.0512, -0.001, 1], // crisp snug cuff edge (100% clears bicep!)
      [1.00, 0.206, 0.0405, 0.0405, -0.001, 2], // inner dark hem tucked INSIDE bicep -> ZERO white gap!
    ];

    const pt = v3();
    const slBase = s.surface(sleeveRings.length, nLoop, (j, _a, ii, u) => {
      const [blend, t, rF, rU, offU, cuff] = sleeveRings[j];
      const item = loop[ii];
      const ang = (ii * TAU) / nLoop;
      const sa = sin(ang);
      const ca = cos(ang);

      pt.copy(sh)
        .addScaledVector(T, t)
        .addScaledVector(F, rF * (side * sa))
        .addScaledVector(U, offU + rU * ca);

      const px = item.p[0] + (pt.x - item.p[0]) * blend;
      const py = item.p[1] + (pt.y - item.p[1]) * blend;
      const pz = item.p[2] + (pt.z - item.p[2]) * blend;

      const ao = cuff === 2 ? 0.16 : sat(1 - 0.13 * smooth(-0.2, -0.95, ca) - (cuff === 1 ? 0.08 : 0));
      const vUV = cuff === 2 ? 0.296 : 0.02 + 0.26 * sat((t + 0.058) / 0.273);

      return {
        p: [px, py, pz],
        c: [ao, ao, ao],
        uv: [clamp(u, 0.002, 0.998), vUV],
        w: upperBodyWeights(px, py, pz),
      };
    }, true);

    for (let ii = 0; ii < nLoop; ii++) {
      s.seamPairs.push([loop[ii].id, slBase + ii]);
    }
    s.seamPairs.push([loop[0].id, slBase + nLoop]);
  }

  return s.toSkinnedMesh('Rash_Guard', material, skeleton, parent);
}

// ---------------------------------------------------------------------------
// 5. Watertight Tailored Wet Surf Boardshorts + Drawstring Bow
//    Paired with 256x256 Boardshorts_albedo (razor-sharp right-thigh stripe,
//    snug wet thigh hems tucked cleanly inside skin, smooth contoured seat!)
// ---------------------------------------------------------------------------
function buildBoardshortsMesh(skeleton, parent, material) {
  const s = new SkinnedShape();

  // Denser pelvic/gluteal rings eliminate angular flat facets on the seat (03-rear-3quarter)
  const pelvRings = [
    [0.835, 0.178, 0.122, -0.012, 0.89],
    [0.854, 0.178, 0.125, -0.013, 0.89],
    [0.876, 0.176, 0.127, -0.014, 0.89],
    [0.900, 0.172, 0.124, -0.013, 0.90],
    [0.924, 0.165, 0.118, -0.012, 0.90],
    [0.948, 0.156, 0.111, -0.010, 0.91],
    [0.972, 0.150, 0.106, -0.010, 0.91],
    [0.992, 0.148, 0.104, -0.010, 0.91],
    [0.985, 0.139, 0.097, -0.010, 0.91],
  ];

  const pelvPoint = (ring, a) => {
    const [y, rx, rz, cz, round] = ring;
    const sa = sin(a);
    const ca = cos(a);
    const x = rx * signed(sa, round);
    let z = cz + rz * signed(ca, round);
    if (ca < -0.15 && y < 0.95) {
      z -= 0.012 * gauss((y - 0.878) / 0.048) * powPos(-ca, 1.4) * (0.45 + 0.55 * sin(2 * a) ** 2);
    }
    return [x, y, z];
  };

  const pelvBase = s.p.length / 3;
  const pelvCols = 24;
  const pelvHalf = 12;
  const pelvStride = pelvCols + 1;
  // Wrap seam safely at BACK center (k=0 -> a=-PI, k=12 -> a=0 front fly, k=24 -> a=+PI)
  const pelvColToK = col => (col + pelvHalf) % pelvCols;
  for (let j = 0; j < pelvRings.length; j++) {
    const ring = pelvRings[j];
    const y = ring[0];
    const v = 0.67 + 0.28 * sat((y - 0.835) / (0.992 - 0.835));
    for (let i = 0; i < pelvStride; i++) {
      const aWrap = ((i / pelvCols) - 0.5) * TAU;
      const p = pelvPoint(ring, aWrap);
      const isInner = j === pelvRings.length - 1;
      const ao = isInner ? 0.20 : sat(1 - 0.12 * gauss((y - 0.960) / 0.018));
      s.add(p, [ao, ao, ao], [clamp(i / pelvCols, 0.002, 0.998), v], unifiedShortsWeights(p[0], p[1], p[2]));
      if (j > 0 && i < pelvCols) {
        const a0 = pelvBase + (j - 1) * pelvStride + i;
        const b0 = a0 + 1;
        const c0 = a0 + pelvStride;
        const d0 = b0 + pelvStride;
        s.faces.push(a0, b0, c0, b0, d0, c0);
      }
    }
    s.seamPairs.push([pelvBase + j * pelvStride, pelvBase + j * pelvStride + pelvCols]);
  }

  const front0 = pelvPoint(pelvRings[0], 0);
  const back0 = pelvPoint(pelvRings[0], PI);
  const crotchBridge = [];
  for (let m = 0; m <= 6; m++) {
    const f = m / 6;
    const z = back0[2] + (front0[2] - back0[2]) * f;
    const dip = sin(PI * f);
    crotchBridge.push([0, 0.835 - 0.034 * dip, z]);
  }

  // Sleek tailored wet boardshorts legs (~5-6mm close drape over thigh, ZERO wide hollow flare,
  // inner hem return tucked cleanly INSIDE thigh skin so inner lining NEVER peeks out!)
  const legLevels = [
    [0.835, 0.092, 0.104, 0.091, -0.008, 0.000, 0],
    [0.802, 0.089, 0.099, 0.092, -0.004, 0.000, 0],
    [0.766, 0.085, 0.093, 0.092, 0.000, 0.000, 0],
    [0.728, 0.081, 0.088, 0.092, 0.003, 0.001, 0],
    [0.690, 0.077, 0.083, 0.092, 0.005, 0.002, 0],
    [0.654, 0.074, 0.079, 0.092, 0.005, 0.004, 0],
    [0.620, 0.071, 0.075, 0.092, 0.005, 0.006, 0],
    [0.588, 0.070, 0.073, 0.092, 0.005, 0.007, 0],
    [0.578, 0.069, 0.072, 0.092, 0.005, 0.007, 1], // sleek wet hem ~4-5mm off thigh!
    [0.606, 0.056, 0.058, 0.092, 0.004, 0.003, 2], // tucked INSIDE thigh skin -> ZERO gap!
  ];

  const legCols = 18;
  const legStride = legCols + 1;
  for (const side of [1, -1]) {
    const topLoop = [];
    const pelvIdxForLeg = [];
    if (side > 0) {
      for (let k = 0; k <= 12; k++) {
        topLoop.push(pelvPoint(pelvRings[0], (k * TAU) / pelvCols));
        pelvIdxForLeg.push(pelvBase + (k === 12 ? pelvCols : pelvColToK(k)));
      }
      for (let m = 1; m <= 5; m++) {
        topLoop.push(crotchBridge[m]);
        pelvIdxForLeg.push(-1);
      }
    } else {
      topLoop.push(pelvPoint(pelvRings[0], 0));
      pelvIdxForLeg.push(pelvBase + pelvColToK(0));
      for (let m = 5; m >= 1; m--) {
        topLoop.push(crotchBridge[m]);
        pelvIdxForLeg.push(-1);
      }
      for (let k = 12; k < 24; k++) {
        topLoop.push(pelvPoint(pelvRings[0], (k * TAU) / pelvCols));
        pelvIdxForLeg.push(pelvBase + pelvColToK(k));
      }
    }

    const vBaseLeg = side > 0 ? 0.35 : 0.02;
    const rows = legLevels.length;
    const legBase = s.surface(rows, legCols, (j, _a, ii, u) => {
      const lv = legLevels[rows - 1 - j];
      const [y0, rx, rz, cxOff, czOff, scallop, cuff] = lv;
      const topPt = topLoop[ii];

      const ang = (ii * TAU) / legCols;
      const sa = sin(ang);
      const ca = cos(ang);
      // Soft wet-fabric drape: natural quad curve & organic diagonal tension folds
      const quadCurve = cuff === 0 ? 0.0046 * sin(PI * sat((0.835 - y0) / 0.255)) * smooth(0.10, 0.90, ca) : 0;
      const fabricFold =
        cuff === 0
          ? (0.0020 * sin(ang * 3 + y0 * 24.0 * side) + 0.0012 * cos(ang * 5 - y0 * 18.0)) *
            smooth(0.830, 0.720, y0)
          : 0;
      const tubeX = side * cxOff + (rx + fabricFold) * sa;
      const tubeZ = czOff + (rz + quadCurve + fabricFold) * ca;
      const outerSide = powPos(side * sa, 2);
      const tubeY = y0 + scallop * outerSide;

      const blendTop = j === rows - 1 ? 1.0 : j === rows - 2 ? 0.35 : 0.0;
      const px = tubeX + (topPt[0] - tubeX) * blendTop;
      const py = tubeY + (topPt[1] - tubeY) * blendTop;
      const pz = tubeZ + (topPt[2] - tubeZ) * blendTop;

      const ao = cuff === 2 ? 0.14 : sat(1 - 0.18 * smooth(0.76, 0.835, py) * powPos(-side * sa, 1.5) - (cuff === 1 ? 0.10 : 0));
      const vUV = cuff === 2
        ? vBaseLeg + 0.004
        : vBaseLeg + 0.022 + 0.258 * sat((py - 0.578) / 0.257);

      return {
        p: [px, py, pz],
        c: [ao, ao, ao],
        uv: [clamp(u, 0.002, 0.998), vUV],
        w: unifiedShortsWeights(px, py, pz),
      };
    }, true);

    const topRowOffset = legBase + (rows - 1) * legStride;
    for (let ii = 0; ii < legCols; ii++) {
      if (pelvIdxForLeg[ii] >= 0) {
        s.seamPairs.push([pelvIdxForLeg[ii], topRowOffset + ii]);
      }
    }
  }

  // Tied ivory surf drawstring bow & hanging lace tips mapped to white swatch (v=0.985)
  const laceStart = s.p.length / 3;
  const laceW = () => [[BONES.Hips, 0.82], [BONES.Spine, 0.18]];
  s.oval(0, 0.968, 0.100, 0.009, 0.0065, 0.0065, PAL.ivory, laceW(), 5, 8);
  for (const side of [-1, 1]) {
    s.stroke([
      [0, 0.968, 0.101, 0.0026, 0.0022, PAL.ivory],
      [side * 0.017, 0.974, 0.105, 0.0024, 0.0020, PAL.ivory],
      [side * 0.025, 0.965, 0.105, 0.0023, 0.0019, PAL.ivory],
      [side * 0.012, 0.961, 0.102, 0.0023, 0.0019, PAL.ivory],
      [0, 0.966, 0.101, 0.0023, 0.0019, PAL.ivory],
    ], PAL.ivory, 5, laceW, [1, 1], true);
    s.stroke([
      [side * 0.004, 0.964, 0.102, 0.0024, 0.0020, PAL.ivory],
      [side * 0.010, 0.936, 0.108, 0.0023, 0.0019, PAL.ivory],
      [side * 0.014, 0.910, 0.112, 0.0022, 0.0018, PAL.rashRed],
    ], PAL.ivory, 5, laceW, [1, 1], true);
  }
  for (let vi = laceStart; vi < s.p.length / 3; vi++) {
    s.uv[vi * 2] = 0.5;
    s.uv[vi * 2 + 1] = 0.985;
  }

  return s.toSkinnedMesh('Boardshorts', material, skeleton, parent);
}

// ---------------------------------------------------------------------------
// 6. Refined Thruster Shortboard (with UVs for deck wax normal map)
// ---------------------------------------------------------------------------
function buildShortboardMesh(parent, material, style = 0) {
  const fish = style === 1, aerial = style === 2;
  const railColour = fish ? 0x05716f : aerial ? 0xff9e17 : PAL.rashRed;
  const pinColour = fish ? 0xfff4ca : aerial ? 0xffe99f : PAL.ink;
  const deckColour = fish ? 0x6ee4cb : aerial ? 0x1a2230 : PAL.ivory;
  const stringer = fish ? 0xf8d58b : aerial ? 0xffb128 : PAL.wood;
  const foil = fish
    ? [[-0.975, 0.131], [-0.95, 0.142], [-0.90, 0.157], [-0.82, 0.176],
       [-0.70, 0.198], [-0.57, 0.215], [-0.40, 0.233], [-0.23, 0.242],
       [-0.10, 0.245], [0.06, 0.243], [0.20, 0.235], [0.34, 0.223],
       [0.48, 0.209], [0.6, 0.184], [0.71, 0.15], [0.82, 0.103],
       [0.89, 0.056], [0.936, 0.001]]
    : aerial ? outline.map(([x, w]) => [x - 0.074 * smooth(0.49, 0.975, x),
        w * (1 - 0.14 * smooth(0.42, 0.91, x))]) : outline;
  const s = new SkinnedShape();
  const section = [
    [0, 1, stringer], [0.012, 1, deckColour], [0.30, 0.972, deckColour], [0.62, 0.86, deckColour],
    [0.81, 0.71, deckColour], [0.858, 0.64, deckColour], [0.87, 0.62, pinColour], [0.892, 0.56, pinColour],
    [0.90, 0.54, style ? pinColour : PAL.coral], [0.965, 0.36, railColour], [1.0, 0.05, railColour], [0.988, -0.32, railColour],
    [0.962, -0.57, railColour], [0.952, -0.61, deckColour], [0.85, -0.80, deckColour], [0.67, -0.91, deckColour],
    [0.42, -0.96, deckColour], [0, -1, deckColour],
  ];
  const rails = [
    ...section,
    ...section.slice(1, -1).reverse().map(([z, y, c]) => [-z, y, c]),
  ];
  const stations = [];
  for (let i = 1; i < foil.length; i++) {
    const [x0, w0] = foil[i - 1];
    const [x1, w1] = foil[i];
    const steps = Math.ceil((x1 - x0) / 0.036);
    for (let j = 0; j < steps; j++) {
      stations.push([x0 + (x1 - x0) * j / steps, w0 + (w1 - w0) * j / steps]);
    }
  }
  stations.push(foil[foil.length - 1]);

  // Pairs of close stations keep the coloured resin inlays sharp at any zoom.
  if (style) {
    for (const x of [0.378, 0.382, 0.400, 0.404, 0.442, 0.446, 0.513, 0.517, 0.696, 0.700]) {
      const j = stations.findIndex(([xx]) => xx >= x);
      if (stations[j][0] - x < 1e-6) continue;
      const [l, a] = stations[j - 1], [r, b] = stations[j];
      stations.splice(j, 0, [x, a + (b - a) * (x - l) / (r - l)]);
    }
  }
  const shell = s.surface(stations.length, rails.length, (i, _a, k) => {
    const [station, w] = stations[i];
    const [zFrac, h, col] = rails[k];
    const notch = fish ? 0.046 * (1 - abs(zFrac)) * (1 - smooth(-0.975, -0.868, station)) : 0;
    const sweep = style ? (fish ? 0.071 * zFrac : -0.055 * abs(zFrac)) *
      smooth(0.22, 0.378, station) * (1 - smooth(0.70, 0.89, station)) : 0;
    const x = station + notch + sweep;
    const y = rocker(x) + thick(x) * (0.48 + h * (h > 0 ? 0.52 : 0.48));
    const z = zFrac * w;
    let resin = col;
    if (style && col === deckColour) {
      if (station >= 0.382 && station <= 0.400) resin = pinColour;
      if (station >= 0.446 && station <= 0.513) resin = railColour;
      if (station >= 0.70) resin = fish ? 0xfbf4d9 : 0xf48c0a;
      if (aerial && zFrac > 0.61 && zFrac < 0.859) resin = 0x3f5369;
    }
    let rgb = hexToLinear(resin);
    if (h > 0.55 && col === deckColour) {
      const waxTone = 1 - 0.08 * gauss((x + 0.14) / 0.52) * gauss(z / 0.18);
      rgb = [rgb[0] * waxTone, rgb[1] * waxTone, rgb[2] * waxTone];
    }
    return { p: [x, y, z], c: rgb, uv: [(x + 1) * 0.5, z * 2.0 + 0.5] };
  }, true);

  if (fish) {
    s.capRing(shell, rails.length, [-0.929, rocker(-0.929) + 0.48 * thick(-0.929), 0],
      railColour, [0, 0.5], null);
  }
  for (const [x, w] of fish ? [foil.at(-1)] : [foil[0], foil.at(-1)]) {
    s.oval(x, rocker(x) + thick(x) * 0.48, 0, 0.002, thick(x) * 0.50, w * 1.15, style ? railColour : PAL.ivory, null, 5, 10);
  }

  for (const sign of [-1, 1]) {
    const strips = [
      [-0.89, 0.100, 0.013], [-0.87, 0.115, 0.038], [-0.85, 0.120, 0.039],
      [-0.79, 0.133, 0.009], [-0.68, 0.147, 0.007], [-0.58, 0.159, 0.007],
      [-0.535, 0.142, 0.006], [-0.52, 0.115, 0.001],
    ];
    s.surface(strips.length, 9, (i, _a, k) => {
      const [x, w, h] = strips[i];
      const z = sign * (0.009 + (w - 0.009) * (sign > 0 ? k : 8 - k) / 8);
      return {
        p: [x, deckHeight(x, z) + (k === 0 || k === 8 ? 0.001 : h + 0.002), z],
        c: i === 1 ? PAL.shortsSlate : PAL.ink,
        uv: [x * 3, z * 3],
      };
    }, false);
    for (let i = 0; i < 8; i++) {
      const x = -0.756 + i * 0.027;
      s.stroke(
        [0.026, 0.065, 0.10, 0.13].map(z => [x - 0.25 * z, deckHeight(x - 0.25 * z, z) + 0.0105, sign * z, 0.0018]),
        PAL.shortsSlate, 4, null, [1, 1], false,
      );
    }
  }

  for (const [x, c] of style ? [] : [[0.575, PAL.ink], [0.646, PAL.rashRed]]) {
    for (const sign of [-1, 1]) {
      s.surface(2, 6, (i, _a, k) => {
        const z = sign * (sign > 0 ? k : 5 - k) * 0.018;
        const dx = x + i * 0.052 - abs(z) * 0.81;
        return { p: [dx, deckHeight(dx, z) + 0.002, z], c, uv: [dx, z] };
      }, false);
    }
  }

  const finRings = [
    [-0.111, 0.001, 0.001, 0.014, -0.096, PAL.rashRed],
    [-0.106, 0.017, 0.003, 0.013, -0.086, PAL.rashRed],
    [-0.084, 0.032, 0.004, 0.010, -0.062, PAL.rashRed],
    [-0.078, 0.035, 0.0045, 0.009, -0.057, PAL.ink],
    [-0.053, 0.045, 0.005, 0.006, -0.035, PAL.ink],
    [-0.021, 0.056, 0.006, 0.003, -0.009, PAL.ink],
    [0.022, 0.065, 0.007, 0.000, 0.000, PAL.ink],
  ];
  const fins = fish ? [[-0.73, -1], [-0.73, 1]]
    : aerial ? [[-0.62, -1], [-0.62, 1], [-0.79, -0.65], [-0.79, 0.65]]
    : [[-0.675, -1], [-0.845, 0], [-0.675, 1]];
  for (const [fx, side] of fins) {
    s.surface(finRings.length, 10, (j, a, _ii, u, v) => {
      const [y0, rx, rz, zCant, dx, col] = finRings[j];
      const px = fx + (dx + rx * sin(a)) * (fish ? 1.29 : aerial ? 0.87 : 1);
      const pz = side * 0.117 + side * zCant + rz * cos(a);
      const py = y0 * (fish ? 1.16 : aerial ? 0.9 : 1) + rocker(px);
      return { p: [px, py, pz], c: col === PAL.rashRed ? railColour : col, uv: [u, v] };
    }, true);
  }

  s.oval(-0.928, 0.095, 0.03, 0.016, 0.005, 0.012, PAL.ink, null, 5, 10);
  s.stroke([
    [-0.928, 0.095, 0.030, 0.005], [-0.954, 0.108, 0.019, 0.006], [-1.002, 0.091, 0.020, 0.004],
    [-1.074, 0.041, 0.040, 0.004], [-1.126, 0.009, 0.070, 0.004], [-1.158, -0.010, 0.125, 0.004],
    [-1.125, -0.008, 0.188, 0.004], [-1.010, 0.006, 0.228, 0.004], [-0.895, 0.038, 0.214, 0.004],
  ], PAL.ink, 7, null, [1, 1], true);

  return s.toStaticMesh('Shortboard', material, parent);
}

// ---------------------------------------------------------------------------
// 7. Closed Snug Neoprene Ankle Cuff + Dynamic Curved Leash Cord
// ---------------------------------------------------------------------------
function buildAnkleLeashMesh(skeleton, parent, material) {
  const s = new SkinnedShape();
  const rAnkle = BONE_SPECS[BONES.R_Ankle].pos;
  const cx = rAnkle[0];

  const cuffRings = [
    [0.104, 0.024, 0.032, -0.009, PAL.ink],
    [0.104, 0.036, 0.044, -0.009, PAL.ink],
    [0.112, 0.038, 0.046, -0.010, PAL.ink],
    [0.130, 0.038, 0.046, -0.010, PAL.ink],
    [0.146, 0.037, 0.045, -0.011, PAL.shortsSlate],
    [0.150, 0.035, 0.043, -0.011, PAL.shortsSlate],
    [0.148, 0.025, 0.033, -0.011, PAL.ink],
  ];
  s.surface(cuffRings.length, 16, (j, a, _ii, u, v) => {
    const [y, rx, rz, cz, col] = cuffRings[j];
    return {
      p: [cx + rx * sin(a), y, cz + rz * cos(a)],
      c: col,
      uv: [u, v],
      w: lowerLegAnkleWeight(y, -1),
    };
  }, true);

  const swivelX = cx - 0.040;
  const swivelY = 0.122;
  const swivelZ = -0.012;
  s.oval(swivelX, swivelY, swivelZ, 0.007, 0.007, 0.007, PAL.shortsSlate, lowerLegAnkleWeight(swivelY, -1), 5, 8);

  const tailPt = v3(-0.895, 0.038, 0.214);
  const cuffPt = v3(swivelX, swivelY, swivelZ);
  const cordPts = [];
  const N = 12;
  for (let i = 0; i <= N; i++) {
    const f = i / N;
    const wEnd = f * f * (3 - 2 * f);
    const wBoard = 1 - wEnd;
    const p = tailPt.clone().lerp(cuffPt, f);
    p.y -= 0.026 * sin(PI * f);
    cordPts.push([p.x, p.y, p.z, 0.0042, 0.0042, PAL.ink, [[BONES.Board, wBoard], [BONES.Leash_End, wEnd]]]);
  }
  s.stroke(cordPts, PAL.ink, 6, null, [1, 1], true);

  return s.toSkinnedMesh('Ankle_Leash', material, skeleton, parent);
}

// ---------------------------------------------------------------------------
// Complete Rider Rig Factory + Skeleton-Aware Clone Helper
// ---------------------------------------------------------------------------
export function buildRiderRig() {
  const root = new THREE.Group();
  root.name = 'Surfer';

  const maps = getRiderNormalMaps();
  const contact = { value: 1 };
  const footUniforms = {
    lead: { value: new THREE.Vector2(0.115, 0.035) },
    rear: { value: new THREE.Vector2(-0.500, 0.032) },
  };

  // Physically differentiated PBR finishes:
  // soft satin damp skin w/ dermal scatter (no plastic kneecap glare!), crisp UV-mapped
  // lycra & boardshorts, matte-wet textured hair (zero plastic dome shine!), and glossy eyes/resin
  const skinMat = applyWetFinish(
    new THREE.MeshStandardMaterial({
      name: 'Wet_skin',
      vertexColors: true,
      map: maps.skinAlbedo,
      roughness: 0.65,
      metalness: 0.0,
      normalMap: maps.skinNormal,
      normalScale: new THREE.Vector2(0.08, 0.08),
    }),
    { subsurface: 1.15, wetness: 0.22, sparkle: 0.18 },
  );

  const rashMat = applyWetFinish(
    new THREE.MeshStandardMaterial({
      name: 'Rash_guard_lycra',
      vertexColors: true,
      map: maps.rashMap,
      roughness: 0.68,
      metalness: 0.0,
      normalMap: maps.lycraNormal,
      normalScale: new THREE.Vector2(0.16, 0.16),
    }),
    { subsurface: 0.0, wetness: 0.20, sparkle: 0.16 },
  );

  const shortsMat = applyWetFinish(
    new THREE.MeshStandardMaterial({
      name: 'Boardshorts_fabric',
      vertexColors: true,
      map: maps.shortsAlbedo,
      roughness: 0.82,
      metalness: 0.0,
      normalMap: maps.shortsNormal,
      normalScale: new THREE.Vector2(0.18, 0.18),
    }),
    { subsurface: 0.0, wetness: 0.14, sparkle: 0.12 },
  );

  const leashMat = applyWetFinish(
    new THREE.MeshStandardMaterial({
      name: 'Leash_neoprene',
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.0,
      normalMap: maps.shortsNormal,
      normalScale: new THREE.Vector2(0.14, 0.14),
    }),
    { subsurface: 0.0, wetness: 0.22, sparkle: 0.14 },
  );

  const hairMat = applyWetFinish(
    new THREE.MeshStandardMaterial({
      name: 'Wet_hair',
      vertexColors: true,
      map: maps.hairAlbedo,
      roughness: 0.80,
      metalness: 0.0,
      normalMap: maps.hairNormal,
      normalScale: new THREE.Vector2(0.22, 0.22),
    }),
    { subsurface: 0.0, wetness: 0.08, sparkle: 0.06 },
  );

  const eyeMat = new THREE.MeshStandardMaterial({
    name: 'Glossy_eyes',
    vertexColors: true,
    map: maps.eyeAlbedo,
    roughness: 0.05,
    metalness: 0.0,
  });

  const boardMat = applyWetFinish(
    new THREE.MeshStandardMaterial({
      name: 'Tinted_resin',
      vertexColors: true,
      roughness: 0.18,
      metalness: 0.02,
      normalMap: maps.waxNormal,
      normalScale: new THREE.Vector2(0.15, 0.15),
    }),
    { subsurface: 0.0, wetness: 1.05, sparkle: 0.80, contact, footUniforms },
  );

  const { bones, rootBone, skeleton } = buildSkeleton();
  root.add(rootBone);
  root.updateMatrixWorld(true);

  const shortboard = buildShortboardMesh(root, boardMat);
  const skinMesh = buildSkinMesh(skeleton, root, skinMat);
  const eyesMesh = buildEyesMesh(skeleton, root, eyeMat);
  const hairMesh = buildHairMesh(skeleton, root, hairMat);
  const rashMesh = buildRashGuardMesh(skeleton, root, rashMat);
  const shortsMesh = buildBoardshortsMesh(skeleton, root, shortsMat);
  const leashMesh = buildAnkleLeashMesh(skeleton, root, leashMat);

  // Switch geometry on the existing rig. The stance, bone references, IK
  // targets, selection preview and water contact stay in the same space.
  const hairStyles = [hairMesh.geometry];
  const faces = [skinMesh.geometry];
  const boards = [shortboard.geometry];
  let activeRider = 0, activeBoard = 0;
  function setStyle(riderIndex = 0, boardIndex = 0) {
    const person = riderIndex === 1 || riderIndex === 2 ? riderIndex : 0;
    const board = boardIndex === 1 || boardIndex === 2 ? boardIndex : 0;
    if (person !== activeRider) {
      if (!hairStyles[person]) {
        hairStyles[person] = buildHairMesh(null, null, null, person);
        // Only shift the cheek, jaw and nose, keeping the shared eye sockets
        // and their eyelids registered to the same neutral head.
        const geo = faces[0].clone();
        const positions = geo.attributes.position;
        const scale = person === 1 ? -1 : 1;
        for (let i = 0; i < positions.count; i++) {
          const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
          if (y < 1.472 || y > 1.628) continue;
          const jaw = gauss((y - 1.556) / 0.028);
          const nose = gauss((y - 1.590) / 0.014) * gauss(x / 0.021) * smooth(0.050, 0.081, z);
          const cheek = gauss((y - 1.606) / 0.010) * gauss((abs(x) - 0.046) / 0.018);
          positions.setXYZ(i, x * (1 + scale * (0.092 * jaw + 0.135 * nose)), y,
            z + (person === 1 ? 0.0024 * cheek - 0.0042 * nose : 0.0022 * jaw - 0.0024 * nose));
        }
        geo.computeVertexNormals();
        faces[person] = geo;
      }
      const kit = garmentMaps(person);
      rashMat.map = kit.rashMap;
      shortsMat.map = kit.shortsAlbedo;
      skinMesh.geometry = faces[person];
      hairMesh.geometry = hairStyles[person];
      skinMat.color.setRGB(...[[1, 1, 1], [1.18, 1.29, 1.36], [0.359, 0.31, 0.328]][person]);
      hairMat.color.setRGB(...[[1, 1, 1], [4.1, 1.98, 1.48], [0.42, 0.47, 0.54]][person]);
      activeRider = person;
    }
    if (board !== activeBoard) {
      boards[board] ??= buildShortboardMesh(new THREE.Group(), boardMat, board).geometry;
      shortboard.geometry = boards[board];
      activeBoard = board;
    }
  }

  return {
    root,
    bones,
    skeleton,
    contact,
    footUniforms,
    setStyle,
    meshes: {
      shortboard,
      skin: skinMesh,
      eyes: eyesMesh,
      hair: hairMesh,
      rashGuard: rashMesh,
      boardshorts: shortsMesh,
      leash: leashMesh,
    },
  };
}

export function cloneRiderRoot(sourceRoot) {
  const clone = sourceRoot.clone(true);
  const boneMap = new Map();
  clone.traverse(node => {
    if (node.isBone) boneMap.set(node.name, node);
  });
  clone.traverse(node => {
    if (node.isSkinnedMesh && node.skeleton) {
      const clonedBones = node.skeleton.bones.map(b => boneMap.get(b.name) || b);
      const inverses = node.skeleton.boneInverses.map(m => m.clone());
      const skel = new THREE.Skeleton(clonedBones, inverses);
      node.bind(skel, node.bindMatrix.clone());
    }
  });
  return clone;
}
