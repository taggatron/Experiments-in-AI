import * as THREE from '../vendor/three.module.js';

const { sin, cos, exp, PI, pow, max, min, abs } = Math;
const TAU = 2 * PI;
const smooth = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const tint = c => new THREE.Color(c);

export function shoreZ(x) {
  return 39 + 1.35 * sin(x * .063 + .8) + .62 * sin(x * .167)
    - 36 * smooth(92, 166, -x) - 25 * smooth(197, 244, -x) - 13 * smooth(275, 327, -x);
}

// One indexed mesh per layer keeps the whole beach to a handful of draw calls.
function batch(parent, name, twoSided = false, map = null, scaleUV = 0) {
  const points = [], colors = [], indices = [], uv = [];
  function vertex(p, c, scale = 1, u, v) {
    points.push(p.x, p.y, p.z);
    colors.push(c.r * scale, c.g * scale, c.b * scale);
    if (map) uv.push(u ?? (p.x + .41*p.y - .47*p.z) * scaleUV,
      v ?? (.47*p.x + .77*p.y + p.z) * scaleUV);
    return points.length / 3 - 1;
  }
  function finish() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    if (map) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const Material = twoSided && map ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial;
    const material = new Material({
      vertexColors: true, side: twoSided ? THREE.DoubleSide : THREE.FrontSide,
      map, alphaTest: twoSided && map ? .46 : 0
    });
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = name;
    parent.add(mesh);
  }
  return { vertex, indices, finish };
}

// A repeatable leaf mask and mineral-grain tile. These are ordinary material
// maps so they can be packed into a glTF without a custom shader.
function groundMaps() {
  const size = 256, count = size * size;
  const lattice = new Float32Array(count);
  const foliage = new Uint8Array(count * 4), surface = new Uint8Array(count * 4);
  for (let i = 0; i < count; i++) {
    const r = 47011 * sin(i * 509.25);
    lattice[i] = r - Math.floor(r);
  }
  function field(u,v,n) {
    const x = u * n, y = v * n;
    const i = Math.floor(x), j = Math.floor(y);
    const i1 = (i + 1) % n, j1 = (j + 1) % n;
    const p = x - i, q = y - j;
    return (1-q) * ((1-p)*lattice[i+j*size] + p*lattice[i1+j*size])
      + q * ((1-p)*lattice[i+j1*size] + p*lattice[i1+j1*size]) - .5;
  }
  for (let i = 0; i < count; i++) {
    const u = (i % size) / size, v = Math.floor(i / size) / size;
    const ng = field(u,v,4), b = field(u,v,8), c = field(u,v,16), d = field(u,v,32);
    const e = field(u,v,64), f = field(u,v,128), g = lattice[i] - .5;
    const depth = .41 * ng + .54 * b + .42 * c + .37 * d + .31 * e + .32 * f + .24 * g;
    const r = Math.hypot(u * 2 - 1, v * 2 - 1);
    const h = .815 - r + .66*depth + .089*f + .13*g;
    const leaf = min(1, max(.028, .28 + .43*v + .81*depth - .22*r + .36*f + .21*g));
    const glint = max(0,.63*e+.63*g+.27*f-.18);
    const rock = min(1, max(.18, .76 + .28 * depth + .18 * g - .09 * abs(b)));
    const p = 4 * i;
    foliage[p] = min(255,231 * leaf+144*glint); foliage[p+1] = min(255,245*leaf+92*glint); foliage[p+2] = min(255,202*leaf+76*glint+12);
    foliage[p+3] = h > 0 && depth > -.39 && r < .997 ? 255 : 0;
    surface[p] = surface[p+1] = surface[p+2] = 255 * rock;
    surface[p+3] = 255;
  }
  function tile(data) {
    const map = new THREE.DataTexture(data, size, size);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.generateMipmaps = true;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.magFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    return map;
  }
  return { leaves:tile(foliage), grain:tile(surface) };
}

function noise(x, y) {
  const a = Math.floor(x), b = Math.floor(y);
  const u = smooth(0, 1, x - a), v = smooth(0, 1, y - b);
  const hash = (x, y) => {
    const z = sin(x * 127.1 + y * 311.7) * 43758.5453;
    return z - Math.floor(z);
  };
  return THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(hash(a, b), hash(a + 1, b), u),
    THREE.MathUtils.lerp(hash(a, b + 1), hash(a + 1, b + 1), u), v);
}

// Cross-shore distance d is measured from still water. Successive spurs
// project farther out to sea so that each ridge catches a little more haze.
function elevation(x, d) {
  const cape = smooth(107, 162, -x);
  const hills = smooth(9, 43, d + 7 * cape);
  const dune = sin(x * .13 + d * .12) * .3 + noise(x * .08, d * .11) - .4;
  const beach = .115 * min(13, d) + smooth(2, 10, d) * dune;
  const spur = (cx, cd, sx, sd, h) =>
    h * exp(-pow(Math.hypot((x - cx) / sx, (d - cd) / sd), 1.48));
  const peaks = max(
    spur(-157, 35, 26, 24, 30), spur(-190, 71, 47, 27, 42),
    spur(-243, 31, 39, 18, 52), spur(-280, 58, 52, 40, 65),
    spur(-321, 28, 37, 23, 58), spur(-395, 92, 82, 53, 100),
    spur(-17, 91, 85, 60, 25), spur(101, 65, 31, 37, 19)
  );
  const gullies = abs(sin(.43 * d - .09 * x + noise(x * .034, d * .064) * 4));
  const detail = noise(x * .24, d * .24) - .5;
  const flanks = noise(x * .056, d * .06);
  const boulder = smooth(1, 10, d) * cape * (2 + 3 * flanks + .9 * detail);
  return beach + boulder + hills * (2 + 6 * flanks + detail) +
    peaks * smooth(6 - 5 * cape, 28 - 10 * cape, d) *
    (.79 + .21 * gullies + .19 * (flanks - .4) + .08 * detail);
}

export function createCoast() {
  const group = new THREE.Group();
  group.name = 'Windward shore';
  let seed = 34091;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const range = (a,b) => a + (b - a) * random();
  const { leaves: foliage, grain } = groundMaps();
  const terrain = batch(group, 'Reef sand and ridgelines', false, grain, .096);
  const grove = batch(group, 'Coastal rainforest', true, foliage);
  const stone = batch(group, 'Lava outcrop', false, grain, .49);
  const stems = batch(group, 'Palm trunks');
  const leaves = batch(group, 'Coconut fronds', true);

  const wet = tint(0xba9169), sand = tint(0xfdeac6), dune = tint(0xc6ac81);
  const slope = tint(0x316545), crag = tint(0x625b51), gully = tint(0x162f2c);
  const xs = [], ds = [-9, -5, -2, -.7, 0, .55, 1.3, 2.4, 3.6, 5.2, 7, 9];
  for (let x = -490; x < 150; x += x < -344 ? 3 : x < -112 ? 1.6 : 2.5) xs.push(x);
  for (let d = 11; d < 220; d += d < 48 ? 1.66 : d < 95 ? 2.45 : 14) ds.push(d);
  const cols = ds.length;
  for (let i = 0; i < xs.length; i++) {
    for (let j = 0; j < cols; j++) {
      const x = xs[i], d = ds[j];
      const y = elevation(x, d);
      const steep = Math.hypot(elevation(x, d + .8) - elevation(x, d - .8),
        elevation(x + .8, d) - elevation(x - .8, d)) / 1.6;
      const patch = noise(x * .21, d * .24);
      const forest = slope.clone().lerp(gully, .25 + .56 * patch)
        .lerp(crag, .78 * smooth(.8, 2.9, steep));
      const line = 10 + noise(x * .095, 0) * 5 - 9 * smooth(109, 156, -x);
      const c = wet.clone().lerp(sand, smooth(-.5, 2 + patch, d))
        .lerp(dune, smooth(4, 12, d)).lerp(forest, smooth(line - 3, line + 2, d));
      const light = .25+.75*smooth(.8,5.,7.-d+noise(x*.17,d*.15)*6.);
      terrain.vertex(vec(x, y, shoreZ(x) + d), c, range(1.18,1.32)*(.52+.48*light));
      if (j && i) {
        const a = i * cols + j, b = a - cols;
        terrain.indices.push(b - 1, b, a, a, a - 1, b - 1);
      }
    }
  }
  terrain.finish();

  // Scatter interlocking leaf clusters at varying angles and elevations.
  // Crossed, cutout planes retain a silhouette when viewed from overhead.
  function bush(x, y, z, width, height, colour) {
    const angle = random() * TAU;
    for (let i = 0; i < 3; i++) {
      const a = angle + i * PI / 3;
      const right = vec(cos(a), .23 * sin(3*a + i), sin(a)).multiplyScalar(width);
      const up = vec(-sin(a), 0, cos(a)).multiplyScalar(i === 2 ? width : .26 * width);
      up.y = i === 2 ? height * .38 : height;
      const p = vec(x, y + (i === 2 ? .31 * height : 0), z);
      const v = (dx, dy) => grove.vertex(p.clone().addScaledVector(right, dx)
        .addScaledVector(up, dy), colour, dy < 0 ? .18 : 1.56, (dx+1) / 2, (dy+1) / 2);
      const l = v(-1,-1), r = v(1,-1), t = v(-1,1), s = v(1,1);
      grove.indices.push(l,r,s,s,t,l);
    }
  }
  // Irregular cross-sections for surf rocks and the bases of palm crowns.
  const ico = new THREE.IcosahedronGeometry(1, 0);
  const unit = ico.getAttribute('position');
  function crown(target, origin, rx, ry, rz, c, dark, ragged) {
    const phase = random() * TAU;
    const a = cos(phase), b = sin(phase);
    for (let i = 0; i < unit.count; i++) {
      const x = unit.getX(i), y = unit.getY(i), z = unit.getZ(i);
      const r = 1 + ragged * sin(phase + 4 * x - 3 * y + 7 * z);
      const p = vec((a * x + b * z) * rx, y * ry, (a * z - b * x) * rz)
        .multiplyScalar(r).add(origin);
      const shade = THREE.MathUtils.lerp(dark, 1.25, .5 + .5 * y);
      target.indices.push(target.vertex(p, c, shade));
    }
  }
  const shade = tint(0x244936), light = tint(0x718839);
  for (let i = 0; i < 4380; i++) {
    const x = range(-292, 124);
    const d = 11 + noise(x * .095, 0) * 5 - 6 * smooth(109, 156, -x) +
      pow(random(), 1.6) * 51;
    const h = elevation(x, d);
    const shelter = smooth(-2,4,elevation(x,d-3.5)-h);
    const r = (range(1.4, 3.48) + smooth(10, 26, d) * .97) * (1 - .39 * smooth(109, 152, -x));
    bush(x, h + .45 * r, shoreZ(x) + d, r * 1.19, r * range(.91, 1.63),
      shade.clone().lerp(light, pow(random(), 2.2)).multiplyScalar(range(.88, 1.48)*(1.-.49*shelter)));
  }
  for (let i = 0; i < 510; i++) {
    const x = range(-163, 103), d = 8.1 + noise(x * .09, .6) * 4 + range(0, 2.8);
    const r = range(.68, 1.71);
    bush(x, elevation(x, d) + .29*r, shoreZ(x) + d, 1.5 * r, r, shade.clone().lerp(light, random()));
  }
  grove.finish();

  const lava = tint(0x39343a), sunlit = tint(0x917663);
  for (const [centre, width, size] of [[67,7,1.1],[33,3,.53],[-16,5,.61],[-54,9,1.5],
    [-87,6,.75],[-128,13,1.7],[-156,13,2.5],[-184,15,2.2],[-224,22,3.2]]) {
    for (let i = 0; i < 30; i++) {
      const f = range(-1, 1), x = centre + f * width;
      const d = range(-3.8, 5.9);
      const r = size * (.32 + pow(random(), 2.1) * 1.4) * (1 - .6 * abs(f));
      crown(stone, vec(x, .95*elevation(x, d)-.11*r, shoreZ(x) + d), r * 1.47, r * range(.51, 1.2), r,
        lava.clone().lerp(sunlit, random() * smooth(-1, 4, d)), .34, .31);
    }
  }
  stone.finish();

  const bark = tint(0x806247), base = tint(0x4d4033);
  function palm(x, d, height, lean, skew, detail) {
    const foot = vec(x, elevation(x, d) - .32, shoreZ(x) + d);
    const radial = detail ? 7 : 5, rings = detail ? 11 : 7;
    const thick = range(.108, .164);
    let last, bud;
    for (let j = 0; j <= rings; j++) {
      const t = j / rings, k = t * (1.7 - .7 * t);
      bud = foot.clone().add(vec(skew * k, height * t, -lean * k + .39 * sin(4 * t)));
      const radius = thick * (1 + .96 * exp(-13 * t) - .31 * t + .27 * pow(t, 10));
      const c = base.clone().lerp(bark, smooth(0, .25, t) * (1 - smooth(.74, 1, t)));
      const start = last === undefined ? 0 : last + radial;
      let first;
      for (let i = 0; i < radial; i++) {
        const a = i * TAU / radial;
        const p = bud.clone().add(vec(radius * cos(a), 0, radius * sin(a)));
        const id = stems.vertex(p, c, (j % 2 ? .84 : 1.18) * range(.91, 1.12));
        if (!i) first = id;
        if (j) {
          const b = (i + 1) % radial;
          stems.indices.push(last + i, start + i, start + b, start + b, last + b, last + i);
        }
      }
      last = first;
    }
    crown(stems, bud, .33, .37, .33, base, .27, .1);

    // Pinnate leaflets share a curved midrib. Each has a separate hanging
    // tip so sky can show between leaves, even without an opacity texture.
    const angle = random() * TAU;
    const count = detail ? 15 : 11;
    const divisions = detail ? 9 : 6;
    for (let j = 0; j < count; j++) {
      const a = angle + j * 2.4 + range(-.23, .23);
      const forward = vec(cos(a), 0, sin(a)), side = vec(-sin(a), 0, cos(a));
      const tier = j / (count - 1);
      const length = range(3.35, 4.45) * (.82 + .18 * smooth(5, 12, height));
      const reach = length * (.67 + .31 * sin(tier * PI));
      const lift = length * (1.66 - 1.43 * tier);
      const curl = length * range(.82, 1.06);
      const twist = range(-.52, .52);
      const green = tint(0x19472c).lerp(tint(0x7b963a), pow(1 - tier, 2) * .81 + random() * .15);
      if (tier > .9) green.lerp(bark, range(.22, .84));
      const point = t => bud.clone().addScaledVector(forward, reach * t)
        .addScaledVector(side, twist * t * t).add(vec(0, lift * t - curl * t * t, 0));
      let left, right;
      for (let k = 0; k <= divisions; k++) {
        const t = k / divisions;
        const p = point(t);
        const r = .053 * (1.15 - t);
        const l2 = leaves.vertex(p.clone().addScaledVector(side, -r), green, .77 + t);
        const r2 = leaves.vertex(p.clone().addScaledVector(side, r), green, .77 + t);
        if (k) {
          leaves.indices.push(left, l2, r2, r2, right, left);
          for (const s of [-1, 1]) {
            const width = length * range(.103, .164) * pow(sin(PI * (k - .5) / divisions), .67);
            const pos = point(min(1, t + .066)).addScaledVector(side, s * width);
            pos.y -= width * range(.46, 1.1);
            const tip = leaves.vertex(pos, green, range(.72, 1.43));
            const trail = pos.clone().addScaledVector(forward, -reach / divisions * range(.47, .91));
            trail.y += (2 * curl * t - lift) / divisions * .72;
            const back = leaves.vertex(trail, green, range(.72, 1.15));
            if (s > 0) leaves.indices.push(right, r2, tip, tip, back, right);
            else leaves.indices.push(left, back, tip, tip, l2, left);
          }
        }
        left = l2;
        right = r2;
      }
    }
  }
  for (const [x, n] of [[76,2],[48,3],[24,2],[7,2],[-14,3],[-28,2],[-49,3],
    [-70,2],[-85,2],[-99,3],[-117,2],[-136,3],[-150,2],[-163,3],[-179,2]]) {
    for (let i = 0; i < n; i++) {
      const height = range(7.2, 15.4);
      palm(x + 4.3 * i + range(-1.75, 1.75), range(6.5, 10.2), height,
        range(.08, .43) * height, range(-.27, .27) * height, x > -98 && x < 50);
    }
  }
  stems.finish();
  leaves.finish();
  ico.dispose();
  return group;
}
