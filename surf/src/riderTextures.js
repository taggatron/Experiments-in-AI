// Procedural PBR albedo & normal maps and calibrated wet-ocean material finishes
// for the skinned surfer and shortboard. Uses pure DataTextures (RGBA) so it runs
// identically in WebGL2, offline single-file HTML, Node tests, and GLB export.
import * as THREE from '../vendor/three.module.js';

const { PI, sin, cos, sqrt, floor, abs, exp, max, min } = Math;
const TAU = PI * 2;
const sat = x => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a, b, x) => {
  const u = sat((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const gauss = x => exp(-x * x);

function hash2(ix, iy, seed) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

// Seamless periodic value noise on [0, period) x [0, period)
function tileNoise(u, v, periodU, periodV, seed) {
  const fx = u * periodU;
  const fy = v * periodV;
  const x0 = floor(fx);
  const y0 = floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const ix0 = ((x0 % periodU) + periodU) % periodU;
  const iy0 = ((y0 % periodV) + periodV) % periodV;
  const ix1 = (ix0 + 1) % periodU;
  const iy1 = (iy0 + 1) % periodV;
  const a = hash2(ix0, iy0, seed);
  const b = hash2(ix1, iy0, seed);
  const c = hash2(ix0, iy1, seed);
  const d = hash2(ix1, iy1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function makeNormalTexture(size, heightFn, strength, repeatX, repeatY, name, forceRepeat = false) {
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      h[y * size + x] = heightFn(x / size, v);
    }
  }
  const data = new Uint8Array(size * size * 4);
  const mask = size - 1;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1) & mask;
    const yp = (y + 1) & mask;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1) & mask;
      const xp = (x + 1) & mask;
      const dx = (h[y * size + xp] - h[y * size + xm]) * strength;
      const dy = (h[yp * size + x] - h[ym * size + x]) * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1;
      const inv = 1 / sqrt(nx * nx + ny * ny + nz * nz);
      nx *= inv;
      ny *= inv;
      nz *= inv;
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.name = name;
  const useRepeat = forceRepeat || repeatX !== 1 || repeatY !== 1;
  tex.wrapS = useRepeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = useRepeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function makeColorTexture(size, colorFn, name, repeat = false) {
  const data = new Uint8Array(size * size * 4);
  const inv = 1 / (size - 1);
  for (let y = 0; y < size; y++) {
    const v = y * inv;
    for (let x = 0; x < size; x++) {
      const u = x * inv;
      const [r, g, b] = colorFn(u, v);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round(sat(r) * 255);
      data[idx + 1] = Math.round(sat(g) * 255);
      data[idx + 2] = Math.round(sat(b) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.name = name;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function mix3(a, b, t) {
  const f = sat(t);
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

// Approximate head half-width rx(y) matching HEAD_RINGS in riderMesh.js for exact UV -> mm mapping
function approxHeadRx(y) {
  if (y < 1.50) return 0.055;
  if (y < 1.54) return 0.055 + (y - 1.50) * 0.12;
  if (y < 1.615) return 0.060 + ((y - 1.54) / 0.075) * 0.020;
  if (y < 1.695) return 0.080;
  return max(0.015, 0.080 * (1 - ((y - 1.695) / 0.060) ** 2));
}

// Shared brow arch curve in head space (metres) used by both Skin_albedo and Skin_normal
function evalBrowMask(ax, y, front) {
  if (front <= 0.15 || y < 1.640 || y > 1.666 || ax < 0.008 || ax > 0.056) return 0;
  const t = sat((ax - 0.010) / 0.041);
  // Natural masculine athletic arch: slight gentle lift toward lateral third, soft downward tail
  const archY = 1.6512 + 0.0030 * sin(t * PI * 0.92) - 0.0020 * smooth(0.68, 1.0, t);
  const halfH = 0.0031 * (1 - 0.45 * smooth(0.58, 1.0, t)) * (0.72 + 0.28 * smooth(0.0, 0.22, t));
  const dy = (y - archY) / max(0.0011, halfH);
  const endFade = smooth(0.009, 0.015, ax) * (1 - smooth(0.043, 0.052, ax));
  return exp(-dy * dy * 1.45) * endFade * front;
}

let cachedMaps = null;

export function getRiderNormalMaps() {
  if (cachedMaps) return cachedMaps;

  // 1a. High-resolution 512x512 procedural Skin + Facial Albedo (sRGB)
  //     v in [0.02, 0.64]: head/neck UV (u=0.5 front center, wrap seam safely at back of skull!)
  //     v in [0.68, 1.00]: neutral white with ultra-subtle organic skin variation for limbs/hands/feet
  const skinAlbedo = makeColorTexture(
    512,
    (u, v) => {
      // Limb/hand/foot neutral multiplier zone (keeps vertex shading on arms/legs/feet intact + organic)
      if (v > 0.665) {
        const grain = (tileNoise(u, v, 32, 32, 17) - 0.5) * 0.030 + (tileNoise(u, v, 14, 14, 29) - 0.5) * 0.022;
        return [0.985 + grain, 0.982 + grain * 0.9, 0.978 + grain * 0.8];
      }

      // Head & neck UV space: u in [0,1] -> a in [-PI, +PI], v in [0.02,0.64] -> y in [1.402,1.753]
      const a = (u - 0.5) * TAU;
      const ca = cos(a);
      const sa = sin(a);
      const y = 1.402 + ((v - 0.02) / 0.62) * 0.351;
      const rx = approxHeadRx(y);
      const x = rx * sa;
      const ax = abs(x);
      const front = smooth(0.18, 0.82, ca);

      // Warm sun-kissed surfer complexion (sRGB values)
      const skinBase = [0.765, 0.525, 0.405];
      const skinSun = [0.825, 0.580, 0.445];
      const skinWarm = [0.720, 0.450, 0.345];
      const skinShade = [0.605, 0.388, 0.295];

      const micro =
        (tileNoise(u, v, 64, 64, 13) - 0.5) * 0.028 +
        (tileNoise(u, v, 24, 24, 31) - 0.5) * 0.022;

      let col = mix3(skinBase, skinSun, smooth(1.585, 1.685, y) * 0.38 + front * 0.14);

      // Subtle warm sun-flush across nose bridge, cheekbones & upper ears
      const cheekFlush = gauss((y - 1.612) / 0.020) * gauss((ax - 0.044) / 0.020) * front * 0.32;
      const noseFlush = gauss((y - 1.598) / 0.018) * gauss(x / 0.013) * front * 0.26;
      const earFlush = gauss((y - 1.618) / 0.020) * smooth(0.84, 0.99, abs(sa)) * 0.22;
      col = mix3(col, skinWarm, sat(cheekFlush + noseFlush + earFlush));

      // Subtle lighter tear-trough / cheekbones highlight (keeps eyes looking bright & youthful)
      const malarHi = gauss((y - 1.619) / 0.011) * gauss((ax - 0.036) / 0.016) * front * 0.16;
      col = mix3(col, skinSun, malarHi);

      // Subtle masculine 2-day athletic surfer stubble along lower jaw, chin & upper lip
      const stubbleZone =
        smooth(1.580, 1.564, y) *
        smooth(1.515, 1.530, y) *
        (1 - gauss((y - 1.566) / 0.0085) * gauss(x / 0.028)) *
        smooth(0.18, 0.80, ca);
      if (stubbleZone > 0.02) {
        const stipple = tileNoise(u, v, 140, 140, 41) * 0.55 + tileNoise(u, v, 70, 70, 43) * 0.45;
        const stubAmt = stubbleZone * (0.065 + 0.055 * stipple);
        col = mix3(col, [0.36, 0.25, 0.20], stubAmt);
      }

      // Crisp natural sculpted eyebrows with organic layered hair strands (no regular comb hatching!)
      const browEnv = evalBrowMask(ax, y, front);
      if (browEnv > 0.015) {
        const tBrow = sat((ax - 0.010) / 0.041);
        const jitter = tileNoise(u, v, 90, 90, 79) * 0.65;
        const hairPhase = ax * 280 - (y - 1.651) * (120 + 180 * tBrow) + jitter;
        const fineHairs = 0.5 + 0.5 * sin(hairPhase * TAU);
        const hairNoise = tileNoise(u, v, 150, 120, 67) * 0.60 + tileNoise(u, v, 72, 64, 73) * 0.40;
        const strandMask = browEnv * (0.74 + 0.26 * fineHairs) * (0.78 + 0.22 * hairNoise);
        const browColor = mix3([0.17, 0.115, 0.082], [0.29, 0.20, 0.142], 0.24 + 0.36 * (1 - browEnv));
        col = mix3(col, browColor, sat(strandMask * 0.90));
      }

      // Natural upper eyelid crease fold & delicate dark upper lashline framing each eye
      if (front > 0.25 && y > 1.622 && y < 1.649 && ax > 0.012 && ax < 0.050) {
        const eyeU = (ax - 0.0305) / 0.0135;
        const eyeArch = max(0, 1 - eyeU * eyeU);
        // Soft natural supratarsal eyelid crease above eye
        const creaseY = 1.6355 + 0.0050 + 0.0036 * sqrt(eyeArch);
        const creaseM = gauss((y - creaseY) / 0.0014) * eyeArch * front;
        col = mix3(col, skinShade, creaseM * 0.42);
        // Crisp dark upper lashline hugging palpebral margin
        const lashY = 1.6355 + 0.0010 + 0.0039 * (eyeArch ** 0.72);
        const lashM = gauss((y - lashY) / 0.0009) * smooth(0.05, 0.30, eyeArch) * front;
        col = mix3(col, [0.15, 0.095, 0.075], lashM * 0.72);
        // Very subtle soft lower lash tint (no dark under-eye shelf!)
        const loLashY = 1.6355 - 0.0002 - 0.0030 * (eyeArch ** 0.80);
        const loLashM = gauss((y - loLashY) / 0.0008) * smooth(0.15, 0.55, eyeArch) * front;
        col = mix3(col, skinShade, loLashM * 0.22);
      }

      // Refined warm natural lips with Cupid's bow, crisp vermilion border & subtle moisture highlight
      if (front > 0.40 && y > 1.552 && y < 1.580 && ax < 0.034) {
        const xNorm = x / 0.0245;
        const xFall = max(0, 1 - xNorm * xNorm);
        const cupid = 0.0010 * (gauss((ax - 0.0062) / 0.0042) - 0.9 * gauss(x / 0.0034));
        const lipTopY = 1.5710 + cupid + 0.0012 * xFall - 0.0032 * (1 - xFall);
        const lipMidY = 1.5664 - 0.0006 * (1 - xFall);
        const lipBotY = 1.5600 + 0.0036 * (1 - xFall);

        const inUpper = smooth(lipMidY - 0.0008, lipMidY + 0.0006, y) * (1 - smooth(lipTopY - 0.0012, lipTopY + 0.0008, y)) * smooth(0.0, 0.22, xFall);
        const inLower = smooth(lipBotY - 0.0010, lipBotY + 0.0012, y) * (1 - smooth(lipMidY - 0.0006, lipMidY + 0.0008, y)) * smooth(0.0, 0.22, xFall);
        const partLine = gauss((y - lipMidY) / 0.0010) * smooth(0.02, 0.25, xFall);
        const cornerDot = gauss((y - (lipMidY - 0.0005)) / 0.0016) * gauss((ax - 0.0245) / 0.0028);

        if (inUpper > 0.01) col = mix3(col, [0.64, 0.35, 0.29], inUpper * 0.72);
        if (inLower > 0.01) {
          const loCol = mix3([0.72, 0.43, 0.36], [0.80, 0.54, 0.46], gauss((y - 1.5632) / 0.0018) * gauss(x / 0.013) * 0.55);
          col = mix3(col, loCol, inLower * 0.70);
        }
        if (partLine > 0.01) col = mix3(col, [0.35, 0.16, 0.13], partLine * 0.74);
        if (cornerDot > 0.01) col = mix3(col, skinShade, cornerDot * 0.42);
      }

      // Soft clean nostril aperture & subtle alar crease shadow (no muddy smears)
      if (front > 0.45 && y > 1.578 && y < 1.595 && ax < 0.024) {
        const nostril = gauss((y - 1.5848) / 0.0017) * gauss((ax - 0.0072) / 0.0026);
        const alarShade = gauss((y - 1.5885) / 0.0040) * gauss((ax - 0.0155) / 0.0032);
        col = mix3(col, [0.30, 0.16, 0.12], nostril * 0.65);
        col = mix3(col, skinShade, alarShade * 0.22);
      }

      // Soft collar rim shadow & subtle under-chin occlusion (gentle, never a harsh shelf!)
      const collarAO = gauss((y - 1.464) / 0.014) * 0.17;
      const chinAO = gauss((y - 1.515) / 0.015) * smooth(0.05, 0.85, ca) * 0.08;
      const ao = 1 - collarAO - chinAO;

      return [
        sat(col[0] * ao + micro),
        sat(col[1] * ao + micro * 0.88),
        sat(col[2] * ao + micro * 0.78),
      ];
    },
    'Skin_albedo',
    false,
  );

  // 1b. Matching 512x512 Skin normal map (repeat=1x1 so it pairs cleanly with Skin_albedo!)
  const skinNormal = makeNormalTexture(
    512,
    (u, v) => {
      const fine = tileNoise(u, v, 96, 96, 11) * 0.44 + tileNoise(u, v, 44, 44, 23) * 0.34;
      const grain = tileNoise(u, v, 18, 18, 37) * 0.16;
      const drop = tileNoise(u, v, 36, 36, 71);
      const bead = drop > 0.84 ? (drop - 0.84) * 1.1 : 0;
      let h = fine + grain + bead;
      if (v <= 0.65) {
        const a = (u - 0.5) * TAU;
        const y = 1.402 + ((v - 0.02) / 0.62) * 0.351;
        const ax = abs(approxHeadRx(y) * sin(a));
        const front = smooth(0.25, 0.82, cos(a));
        const brow = evalBrowMask(ax, y, front);
        if (brow > 0.02) {
          h += brow * 0.55 * (0.5 + 0.5 * sin(ax * 420 * TAU));
        }
      }
      return h;
    },
    0.62,
    1,
    1,
    'Skin_normal',
  );

  // 1c. High-resolution 256x256 lifelike Eye Albedo (iris fibers, limbal ring, clean sclera, catchlight)
  const eyeAlbedo = makeColorTexture(
    256,
    (u, v) => {
      const dx = (u - 0.5) / 0.48;
      const dy = (v - 0.5) / 0.48;
      const r = sqrt(dx * dx + dy * dy);
      const ang = Math.atan2(dy, dx);

      // Soft off-white sclera with delicate natural upper-lid shadow & subtle warm vascular corners
      let col = [0.92, 0.90, 0.87];
      const topShadow = smooth(0.18, 0.72, dy) * 0.34;
      const cornerWarm = smooth(0.56, 0.98, abs(dx)) * 0.24;
      col = mix3(col, [0.76, 0.65, 0.61], cornerWarm);
      col = [col[0] * (1 - topShadow), col[1] * (1 - topShadow), col[2] * (1 - topShadow)];

      // Crisp warm hazel-chestnut iris with radial stroma fibers & dark limbal ring
      if (r < 0.49) {
        const fiber =
          0.5 +
          0.26 * sin(ang * 26 + r * 9) +
          0.16 * sin(ang * 47 - r * 14) +
          0.10 * sin(ang * 13 + 0.7);
        const innerAmber = [0.56, 0.37, 0.19];
        const midChestnut = [0.34, 0.21, 0.11];
        const limbalDark = [0.11, 0.075, 0.055];
        const collarette = gauss((r - 0.27) / 0.055) * 0.36;
        let irisCol = mix3(midChestnut, innerAmber, sat(0.28 + 0.48 * fiber + collarette - 0.55 * smooth(0.30, 0.44, r)));
        // Subtle upper-lid shadow across top of iris
        irisCol = mix3(irisCol, limbalDark, smooth(0.12, 0.42, dy) * 0.42);
        // Dark limbal outer ring
        const limbus = smooth(0.37, 0.45, r);
        irisCol = mix3(irisCol, limbalDark, limbus * 0.88);
        // Crisp anti-aliased edge between iris and sclera
        const edge = 1 - smooth(0.455, 0.485, r);
        col = mix3(col, irisCol, edge);
      }

      // Deep crisp jet-black pupil
      if (r < 0.21) {
        const pMask = 1 - smooth(0.175, 0.205, r);
        col = mix3(col, [0.04, 0.03, 0.03], pMask);
      }

      // Lifelike crisp upper-right corneal sun catchlight + subtle secondary lower-left ocean bounce
      const c1 = sqrt((dx - 0.14) ** 2 + (dy - 0.16) ** 2);
      const spec1 = 1 - smooth(0.045, 0.090, c1);
      const c2 = sqrt((dx + 0.13) ** 2 + (dy + 0.13) ** 2);
      const spec2 = (1 - smooth(0.025, 0.065, c2)) * 0.32;
      col = mix3(col, [1.0, 0.99, 0.96], sat(spec1 * 0.92 + spec2));
      return col;
    },
    'Eye_albedo',
    false,
  );

  // 2a. Smooth athletic neoprene/lycra rash-guard micro-knit weave (256x256, repeat=1x1)
  const lycraNormal = makeNormalTexture(
    256,
    (u, v) => {
      const knitU = sin(u * TAU * 48) * 0.22;
      const knitV = sin(v * TAU * 42 + sin(u * TAU * 24) * 0.25) * 0.16;
      const warp = tileNoise(u, v, 36, 36, 53) * 0.36 + tileNoise(u, v, 18, 18, 61) * 0.22;
      return 0.5 + knitU * 0.5 + knitV * 0.5 + warp;
    },
    0.72,
    1,
    1,
    'Lycra_normal',
  );

  // 2b. Full-color 512x512 Rash Guard Albedo + Crisp Bright Ivory-White Left-Pectoral Surf Emblem!
  //     Layout:
  //       v in [0.00, 0.30]: Sleeves (u=0/1 top deltoid +U, u=0.5 underarm -U; v=0.02 raglan -> v=0.28 cuff)
  //       v in [0.33, 1.00]: Torso (u=0.5 exact front center, u=0.25 right side, u=0.75 left side, u=0/1 back)
  //     Vertex colors on Rash_Guard carry neutral light AO only -> ZERO collar bleed & BRIGHT WHITE logo!
  const rashMap = makeColorTexture(
    512,
    (u, v) => {
      const redBase = [0.89, 0.23, 0.12];
      const redSun = [0.96, 0.33, 0.18];
      const redDeep = [0.72, 0.15, 0.09];
      const charcoal = [0.115, 0.165, 0.225];
      const charcoalHi = [0.18, 0.24, 0.31];
      const seamDark = [0.075, 0.105, 0.145];
      const ivory = [0.98, 0.965, 0.92];

      const micro = (tileNoise(u, v, 64, 64, 59) - 0.5) * 0.018;

      // SLEEVE ZONE (v < 0.315)
      if (v < 0.315) {
        const ang = u * TAU;
        const ca = cos(ang); // +1 top of arm, -1 underarm
        const tNorm = sat((v - 0.02) / 0.26); // 0 raglan seam -> 1 sleeve cuff
        const sunTop = smooth(-0.15, 0.88, ca);
        let col = mix3(redBase, redSun, sunTop * 0.38);

        // Crisp charcoal-navy ergonomic underarm compression gusset (smooth continuous taper at raglan root!)
        const underPanel = smooth(-0.56, -0.66, ca) * smooth(0.04, 0.14, tNorm) * (1 - smooth(0.84, 0.88, tNorm));
        col = mix3(col, mix3(charcoal, charcoalHi, 0.16), underPanel);

        // Crisp dark cuff trim band near sleeve hem (tNorm > 0.90)
        const cuffBand = smooth(0.89, 0.92, tNorm);
        col = mix3(col, mix3(charcoal, seamDark, 0.45), cuffBand);

        // Inner dark sleeve return (v > 0.288)
        if (v > 0.286) col = [0.04, 0.05, 0.07];

        // Subtle raglan contrast stitch line along sleeve root
        const stitch = gauss((tNorm - 0.018) / 0.012);
        col = mix3(col, seamDark, stitch * 0.36);
        return [sat(col[0] + micro), sat(col[1] + micro), sat(col[2] + micro)];
      }

      // TORSO ZONE (v >= 0.315)
      const yNorm = sat((v - 0.34) / 0.64); // 0 bottom hem (0.984) -> 1 top collar (1.473)
      const y = 0.984 + yNorm * 0.489;
      const a = (u - 0.5) * TAU; // 0 front center, +/-PI/2 sides, +/-PI back
      const sa = sin(a);
      const ca = cos(a);
      const asa = abs(sa);

      // Rich vibrant coral-red rash guard body with subtle natural vertical lighting gradient
      let col = mix3(redDeep, redBase, smooth(0.0, 0.32, yNorm));
      col = mix3(col, redSun, smooth(0.30, 0.88, yNorm) * (0.45 + 0.55 * smooth(-0.2, 0.8, ca)) * 0.35);

      // Clean smooth ergonomic charcoal-navy side rib panels (tapers smoothly under armpit, ZERO sawtooth!)
      const sideEdge = 0.78 + 0.10 * smooth(1.20, 1.305, y);
      const sideMask = smooth(sideEdge - 0.025, sideEdge + 0.025, asa) * (1 - smooth(1.302, 1.318, y)) * smooth(0.992, 1.006, y);
      const sideBorder = gauss((asa - sideEdge) / 0.014) * (1 - smooth(1.300, 1.320, y));
      col = mix3(col, mix3(charcoal, charcoalHi, smooth(0.2, 0.9, yNorm) * 0.22), sideMask);
      col = mix3(col, seamDark, sideBorder * 0.38);

      // Crisp mock-neck charcoal collar band (ZERO grey bleed onto red chest!)
      const collarMask = smooth(1.448, 1.454, y);
      const collarStitch = gauss((y - 1.446) / 0.003);
      col = mix3(col, mix3(charcoal, seamDark, smooth(1.454, 1.473, y) * 0.42), collarMask);
      col = mix3(col, seamDark, collarStitch * 0.50);

      // Subtle hem border at bottom waist
      const hemMask = 1 - smooth(0.986, 0.994, y);
      col = mix3(col, redDeep, hemMask * 0.65);

      // CRISP BRIGHT IVORY-WHITE LEFT-PECTORAL TWIN-WAVE SURF INSIGNIA!
      // Exclusively on front-left chest: u in [0.534, 0.618], v in [0.745, 0.865] (y ~ 1.294..1.386)
      if (u > 0.530 && u < 0.625 && v > 0.740 && v < 0.870) {
        const lx = (u - 0.574) / 0.036; // [-1.2, +1.2] across left chest
        const ly = (v - 0.802) / 0.044; // [-1.4, +1.4] vertically
        let emblem = 0;

        // Primary stylized curling ocean wave crest arc (sweeping left -> right curling over top)
        if (lx > -0.95 && lx < 0.95) {
          const s = (lx + 0.90) / 1.80; // 0..1 along wave arc
          const waveY = -0.22 + 0.72 * sin(sat(s) * PI * 0.86) + 0.14 * sin(sat(s) * TAU);
          const thick = 0.115 * (0.35 + 0.65 * sin(sat(s) * PI)) * (1 - 0.25 * smooth(0.75, 1.0, s));
          const d = abs(ly - waveY) / max(0.03, thick);
          const aa = 1 - smooth(0.75, 1.25, d);
          const ends = smooth(-0.02, 0.08, s) * (1 - smooth(0.92, 1.02, s));
          emblem = max(emblem, aa * ends);
        }
        // Secondary crisp inner barrel curl sweep beneath primary crest
        if (lx > -0.68 && lx < 0.78) {
          const s2 = (lx + 0.62) / 1.34;
          const waveY2 = -0.46 + 0.42 * sin(sat(s2) * PI * 0.92);
          const thick2 = 0.082 * (0.35 + 0.65 * sin(sat(s2) * PI));
          const d2 = abs(ly - waveY2) / max(0.025, thick2);
          const aa2 = 1 - smooth(0.75, 1.25, d2);
          const ends2 = smooth(-0.02, 0.10, s2) * (1 - smooth(0.90, 1.02, s2));
          emblem = max(emblem, aa2 * ends2);
        }
        // Small crisp curling lip droplet accent
        const lipD = sqrt(((lx - 0.16) / 0.22) ** 2 + ((ly - 0.48) / 0.16) ** 2);
        emblem = max(emblem, (1 - smooth(0.65, 1.05, lipD)) * 0.90);

        col = mix3(col, ivory, sat(emblem));
      }

      return [sat(col[0] + micro), sat(col[1] + micro), sat(col[2] + micro)];
    },
    'Rash_guard_insignia',
    false,
  );

  // 3a. Crisp 256x256 Boardshorts Albedo (zero polygon color bleed, crisp surf stripe, matte inner cuff)
  //     Layout:
  //       v in [0.00, 0.32]: Right leg (coral-red + ivory surf band!)
  //       v in [0.34, 0.65]: Left leg (clean slate-teal accent band!)
  //       v in [0.67, 0.95]: Pelvis + dark waistband
  //       v in [0.96, 1.00]: Pure neutral white swatch for drawstring bow & red aglets (driven by vertex color!)
  const shortsAlbedo = makeColorTexture(
    256,
    (u, v) => {
      if (v > 0.958) return [1.0, 1.0, 1.0]; // drawstring swatch

      const navy = [0.105, 0.160, 0.235];
      const navyDeep = [0.068, 0.108, 0.165];
      const slate = [0.215, 0.295, 0.380];
      const red = [0.89, 0.23, 0.12];
      const ivory = [0.95, 0.93, 0.87];
      const grain = (tileNoise(u, v, 48, 48, 83) - 0.5) * 0.016;

      // PELVIS ZONE (v in [0.67, 0.958])
      if (v >= 0.665) {
        const yNorm = sat((v - 0.67) / 0.28); // 0.835 -> 0.992
        const a = (u - 0.5) * TAU;
        const isBand = smooth(0.74, 0.78, yNorm);
        let col = mix3(navy, slate, smooth(-0.2, 0.85, cos(a)) * 0.14);
        col = mix3(col, [0.055, 0.085, 0.130], isBand);
        // Subtle front fly vertical seam
        const fly = gauss((u - 0.5) / 0.012) * (1 - isBand) * smooth(0.1, 0.9, yNorm);
        col = mix3(col, navyDeep, fly * 0.45);
        return [sat(col[0] + grain), sat(col[1] + grain), sat(col[2] + grain)];
      }

      // LEG ZONES: Right leg v in [0.02, 0.30], Left leg v in [0.35, 0.63]
      const isLeft = v >= 0.33;
      const v0 = isLeft ? 0.35 : 0.02;
      const tLeg = sat((v - v0) / 0.28); // 0 inner dark return -> 0.10 outer hem (y=0.58) -> 1.0 top (y=0.835)
      if (tLeg < 0.06) return [0.025, 0.035, 0.050]; // matte dark inner hem return

      const py = 0.578 + ((tLeg - 0.08) / 0.92) * 0.257;
      let col = mix3(navyDeep, navy, 0.32 + 0.68 * smooth(0.578, 0.78, py));

      // Crisp horizontal surf stripe on legs (zero blurry vertex bleed!)
      const mainStripe = smooth(0.604, 0.608, py) * (1 - smooth(0.635, 0.639, py));
      const pinStripe = smooth(0.639, 0.642, py) * (1 - smooth(0.648, 0.651, py));
      col = mix3(col, isLeft ? slate : red, mainStripe);
      col = mix3(col, isLeft ? mix3(ivory, slate, 0.52) : ivory, pinStripe);

      // Subtle outer side seam piping (u ~ 0.25 on left, 0.75 on right)
      const sideU = isLeft ? 0.25 : 0.75;
      const seam = gauss((u - sideU) / 0.014) * smooth(0.582, 0.595, py);
      col = mix3(col, slate, seam * 0.42);

      return [sat(col[0] + grain), sat(col[1] + grain), sat(col[2] + grain)];
    },
    'Boardshorts_albedo',
    false,
  );

  // 3b. Soft matte woven boardshort microsuede normal map (256x256, repeat=1x1, ZERO moire!)
  const shortsNormal = makeNormalTexture(
    256,
    (u, v) => {
      const weave =
        tileNoise(u, v, 56, 56, 89) * 0.44 +
        tileNoise(u, v, 28, 28, 97) * 0.34 +
        tileNoise(u, v, 14, 14, 103) * 0.22;
      return weave;
    },
    0.70,
    1,
    1,
    'Boardshorts_normal',
  );

  // 4a. Rich wet surfer hair strand Albedo (256x256, dark wet roots -> sun-warmed chestnut tips)
  const hairAlbedo = makeColorTexture(
    256,
    (u, v) => {
      const wave = sin(v * TAU * 1.5 + u * TAU * 2.0) * 0.025;
      const strand =
        0.5 +
        0.26 * sin((u + wave) * TAU * 26) +
        0.16 * sin((u - wave * 0.7) * TAU * 54) +
        0.12 * (tileNoise(u, v, 48, 12, 109) - 0.5);
      const clump = tileNoise(u, v, 14, 5, 117);
      const rootDark = [0.11, 0.075, 0.052];
      const midChestnut = [0.24, 0.165, 0.110];
      const sunTip = [0.40, 0.285, 0.185];
      let col = mix3(rootDark, midChestnut, sat(0.20 + 0.52 * strand + 0.28 * clump));
      const tipMask = smooth(0.35, 0.96, v) * smooth(0.40, 0.85, strand);
      col = mix3(col, sunTip, tipMask * 0.58);
      return col;
    },
    'Hair_albedo',
    true,
  );

  // 4b. Soft directional matte-wet surfer hair strand normal map (ZERO vertical glare stripes!)
  const hairNormal = makeNormalTexture(
    256,
    (u, v) => {
      const wave = sin(v * TAU * 1.5 + u * TAU * 2.0) * 0.025;
      const strands =
        sin((u + wave) * TAU * 24) * 0.28 +
        sin((u - wave * 0.7) * TAU * 46) * 0.16 +
        tileNoise(u, v, 36, 10, 101) * 0.36 +
        tileNoise(u, v, 14, 5, 113) * 0.20;
      return strands;
    },
    0.58,
    1,
    1,
    'Hair_normal',
    true,
  );

  // 5. Hand-rubbed surf wax texture bumps for the shortboard deck
  const waxNormal = makeNormalTexture(
    128,
    (u, v) => {
      const bumps = tileNoise(u, v, 16, 16, 131) * 0.62 + tileNoise(u, v, 32, 32, 157) * 0.38;
      return bumps * bumps;
    },
    0.85,
    6,
    3,
    'Wax_normal',
  );

  cachedMaps = {
    skinAlbedo,
    skinNormal,
    eyeAlbedo,
    lycraNormal,
    rashMap,
    shortsAlbedo,
    shortsNormal,
    hairAlbedo,
    hairNormal,
    waxNormal,
  };
  return cachedMaps;
}

// Shared garment variants retain the underlying stitches, worn fibres,
// insignia and AO. Only create these maps the first time a kit is shown.
const garments = [];
export function garmentMaps(style) {
  const base = getRiderNormalMaps();
  if (!style) return base;
  if (garments[style]) return garments[style];

  const teal = style === 1;
  function dye(source, shirt) {
    const { data, width, height } = source.image;
    const out = new Uint8Array(data);
    const body = teal ? [13, 121, 128] : [251, 182, 35];
    const sleeves = teal ? [248, 238, 219] : [28, 36, 53];
    const accent = teal ? [125, 231, 206] : [253, 240, 197];
    const stripe = teal ? [230, 196, 116] : [252, 174, 35];
    for (let y = 0; y < height; y++) {
      const v = y / (height - 1);
      for (let x = 0; x < width; x++) {
        const k = 4 * (y * width + x);
        const red = data[k], green = data[k + 1], blue = data[k + 2];
        const tint = smooth(0, 70, red - blue);
        if (tint > 0.01) {
          const u = x / (width - 1);
          const seam = v - 0.661 + 0.052 * sin(TAU * u);
          let paint = body;
          if (!shirt) paint = stripe;
          else if (v < 0.315) paint = v > 0.219 && v < 0.241 ? stripe : sleeves;
          else if (teal && seam < 0) paint = seam > -0.021 ? accent : [7, 67, 80];
          else if (!teal && seam < 0.022) paint = seam > 0 ? accent : [209, 81, 23];
          for (let c = 0; c < 3; c++) {
            const shade = paint[c] * (red / 227);
            out[k + c] = Math.round(min(255, data[k + c] * (1 - tint) + shade * tint));
          }
        } else if (!shirt && v < 0.954 && blue > red) {
          out[k + 0] = red * (teal ? 0.61 : 0.86);
          out[k + 1] = green * (teal ? 1.32 : 0.79);
          out[k + 2] = blue * (teal ? 1.13 : 0.67);
        }
      }
    }
    const tex = new THREE.DataTexture(out, width, height, THREE.RGBAFormat);
    tex.name = source.name + (teal ? '_lagoon' : '_sunset');
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }
  return garments[style] = {
    rashMap: dye(base.rashMap, true),
    shortsAlbedo: dye(base.shortsAlbedo, false),
  };
}

// Enhance standard PBR materials with physically calibrated ocean-wet Fresnel
// grazing reflections, subtle saltwater droplet glints, warm dermal subsurface
// scatter on skin, and dynamic surfboard foot/prone contact shadows.
export function applyWetFinish(material, {
  subsurface = 0,
  wetness = 0.5,
  sparkle = 0.5,
  contact = null,
  footUniforms = null,
} = {}) {
  const sss = subsurface.toFixed(3);
  const wet = wetness.toFixed(3);
  const spk = sparkle.toFixed(3);

  const sssBlock = subsurface > 0.001
    ? `
        // Warm dermal subsurface wrap & sunlit rim scatter (reduces plastic look)
        float warm = smoothstep(0.16, 0.58, diffuseColor.r) * smoothstep(0.03, 0.14, diffuseColor.g);
        vec3 sssTint = vec3(0.95, 0.38, 0.19);
        float termWrap = smoothstep(-0.35, 0.45, dot(Nworld, sunDir)) * (1.0 - smoothstep(0.15, 0.85, dot(Nworld, sunDir)));
        outgoingLight += sssTint * warm * ${sss} * (0.052 * wrapLight + 0.062 * termWrap + fres * (0.10 + 0.18 * backGlow));`
    : '';

  material.onBeforeCompile = shader => {
    shader.vertexShader =
      'varying vec3 partPosition;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\npartPosition = position;',
      );

    shader.fragmentShader =
      'varying vec3 partPosition;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec3 Nworld = inverseTransformDirection(normal, viewMatrix);
        vec3 Vview = normalize(vViewPosition);
        vec3 eye = inverseTransformDirection(Vview, viewMatrix);
        vec3 ray = reflect(-eye, Nworld);
        vec3 sunDir = normalize(vec3(0.08, 0.55, -0.83));
        float ndotv = clamp(dot(normal, Vview), 0.0, 1.0);
        float fres = pow(1.0 - ndotv, 4.2);
        float skyFraction = smoothstep(-0.18, 0.64, ray.y);
        float flecks = fract(sin(dot(floor(partPosition.xyz * 290.0), vec3(47.28, 73.16, 33.45))) * 1211.74);
        // Gate grazing Fresnel on dark interior cuffs/hems so recessed linings never glow white!
        float albedoLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        float rimGate = smoothstep(0.010, 0.065, albedoLum);
        float sunSpec = pow(max(dot(ray, sunDir), 0.0), 18.0) * 0.085 * ${wet} * rimGate;
        float backGlow = pow(max(dot(eye, -sunDir), 0.0), 2.8) * 0.40;
        float wrapLight = max(0.0, (dot(Nworld, sunDir) + 0.48) / 1.48);
        ${sssBlock}
        // Subtle ocean water film reflecting turquoise trough & sky at grazing angles
        outgoingLight += mix(vec3(0.04, 0.15, 0.19), vec3(0.68, 0.84, 0.96), skyFraction)
                       * (0.004 + 0.14 * fres * rimGate + sunSpec) * ${wet} * (0.90 + 0.16 * flecks);
        // Delicate sunlit saltwater micro-droplet glint
        outgoingLight += vec3(0.99, 0.93, 0.81) * pow(max(dot(Nworld, sunDir), 0.0), 10.0)
                       * (0.035 + 0.18 * backGlow) * smoothstep(0.968, 1.0, flecks) * ${spk} * rimGate;
        outgoingLight *= 0.985 + 0.030 * flecks;
        #include <opaque_fragment>
        `,
      );

    if (contact && footUniforms) {
      shader.uniforms.footLoad = contact;
      shader.uniforms.leadFootXZ = footUniforms.lead;
      shader.uniforms.rearFootXZ = footUniforms.rear;
      shader.fragmentShader =
        'uniform float footLoad;\nuniform vec2 leadFootXZ;\nuniform vec2 rearFootXZ;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
          vec2 p = partPosition.xz;
          // Rotated ellipses aligned with lead (~36 deg) and rear (~12 deg) bare feet
          vec2 left = mat2(0.81, 0.58, -0.58, 0.81) * (p - leadFootXZ) / vec2(0.062, 0.145);
          vec2 right = mat2(0.98, 0.20, -0.20, 0.98) * (p - rearFootXZ) / vec2(0.064, 0.135);
          vec2 prone = (p - vec2(-0.14, 0.0)) / vec2(0.54, 0.16);
          float shade = (0.76 * exp(-dot(left, left)) + 0.72 * exp(-dot(right, right))) * footLoad;
          shade += 0.58 * exp(-dot(prone, prone)) * (1.0 - footLoad);
          outgoingLight *= 1.0 - shade * smoothstep(0.020, 0.048, partPosition.y);
          #include <opaque_fragment>
          `,
        );
    }
  };
  return material;
}
