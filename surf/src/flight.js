// The aircraft is modelled nose along +X, up +Y, right wing +Z.
// All static parts share one indexed, vertex-coloured mesh.
import * as THREE from '../vendor/three.module.js';

const { PI, sin, cos, abs, max, min } = Math;
const tau = 2 * PI;
const ivory = 0xfff2d4, red = 0xf4492f, teal = 0x00c4bb, deep = 0x07495a;
const rubber = 0x09222e, glass = 0x14384d, steel = 0xb6d0ce, mint = 0x6de4d0;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (l, r, f) => THREE.MathUtils.smoothstep(f, l, r);

function assembly() {
  const xyz = [], rgb = [], normals = [], indices = [];
  const tint = new THREE.Color();
  function join(g, paint) {
    const p = g.attributes.position, n = g.attributes.normal;
    const start = xyz.length / 3;
    if (typeof paint !== 'function') tint.setHex(paint);
    for (let i = 0; i < p.count; ++i) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      xyz.push(x, y, z);
      normals.push(n.getX(i), n.getY(i), n.getZ(i));
      if (typeof paint === 'function') tint.setHex(paint(x, y, z, i));
      rgb.push(tint.r, tint.g, tint.b);
    }
    for (const i of g.index.array) indices.push(start + i);
    g.dispose();
  }
  function strut(a, b, radius, color, endRadius = radius) {
    const dir = b.clone().sub(a);
    const g = new THREE.CylinderGeometry(endRadius, radius, dir.length(), 9);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.normalize()));
    g.translate((a.x + b.x) * .5, (a.y + b.y) * .5, (a.z + b.z) * .5);
    join(g, color);
  }
  function oval(x, y, z, w, h, d, color, tilt = 0) {
    const g = new THREE.SphereGeometry(1, 18, 10);
    g.scale(w, h, d).rotateZ(tilt).translate(x, y, z);
    join(g, color);
  }
  function hull(stations, zCenter, color) {
    const g = new THREE.BufferGeometry(), points = [], faces = [];
    const n = 32;
    for (const [x, y, h, d] of stations) {
      const start = points.length / 3;
      for (let i = 0; i < n; i++) {
        const a = tau * i / n;
        points.push(x, y + h * cos(a), zCenter + d * sin(a));
        if (start) {
          const i0 = start + i, i1 = start + (i + 1) % n;
          faces.push(i0 - n, i1 - n, i0, i0, i1 - n, i1);
        }
      }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    g.setIndex(faces);
    g.computeVertexNormals();
    join(g, color);
  }
  function wing(stations, tail = false, baseY = tail ? .27 : .47) {
    // Airfoil stations are mirrored across the centreline. Closely spaced
    // sections at the paint edges keep the contrasting stripes sharp.
    const rows = [...stations.slice(1).reverse().map(([z, ...r]) => [-z, ...r]), ...stations];
    const g = new THREE.BufferGeometry(), points = [], faces = [];
    const n = 28;
    for (const [z, leading, trailing, thick] of rows) {
      const start = points.length / 3;
      for (let i = 0; i < n; i++) {
        const a = tau * i / n, f = (1 + cos(a)) * .5;
        const camber = .5 + f * .76;
        const y = baseY + .023 * abs(z) + thick * sin(a) * camber;
        points.push(trailing + f * (leading - trailing), y, z);
        if (start) {
          const i0 = start + i, i1 = start + (i + 1) % n;
          faces.push(i0 - n, i1 - n, i0, i0, i1 - n, i1);
        }
      }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    g.setIndex(faces);
    g.computeVertexNormals();
    join(g, (x, y, z, i) => {
      const a = abs(z), paint = rows[Math.floor(i / n)][4];
      if (tail) return paint;
      const chord = cos(i % n * tau / n);
      if (chord < -.82 && a > .41 && a < 2.45) return chord < -.96 ? teal : deep;
      if (chord > .9 && paint === ivory && a < 2.1) return teal;
      return paint;
    });
  }
  function finish(name) {
    const geo = new THREE.BufferGeometry();
    for (const [key, a] of [['position', xyz], ['normal', normals], ['color', rgb]]) {
      geo.setAttribute(key, new THREE.Float32BufferAttribute(a, 3));
    }
    geo.setIndex(indices);
    const mesh = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({
      vertexColors: true, shininess: 36, specular: 0x45616b,
    }));
    mesh.name = name;
    return mesh;
  }
  return { strut, oval, hull, wing, finish };
}

function makePlane() {
  const { strut, oval, hull, wing, finish } = assembly();
  hull([
    [-2.24, .21, .002, .002], [-2.12, .215, .085, .063],
    [-1.72, .18, .112, .11], [-.92, .12, .23, .202],
    [-.36, .063, .335, .30], [.09, .04, .382, .338],
    [.72, .028, .389, .348], [1.13, .012, .335, .318],
    [1.40, .01, .317, .315], [1.78, .01, .295, .30],
  ], 0, (x, y, z, i) => {
    const k = (i + 8) % 32;
    if (k === 16 || k === 0) return red;
    if (k === 15 || k === 1) return deep;
    if (y < -.12 - x * .034) return teal;
    return ivory;
  });
  // Wraparound curved windshield and side windows, separated by sill trim.
  oval(.626, .158, 0, .733, .306, .351, glass);
  oval(.712, .237, 0, .598, .183, .352, 0x397282);
  for (const side of [-1, 1]) {
    const z = side * .346;
    strut(V(.10, .054, z), V(1.08, .054, z), .025, ivory);
    strut(V(.279, .036, z), V(.24, .404, z * .91), .022, ivory);
    strut(V(.755, .036, z), V(.712, .429, z * .91), .025, ivory);
    strut(V(1.224, .026, .213 * side), V(.956, .415, .268 * side), .019, ivory);
    strut(V(.54, -.237, side * .222), V(.561, .493, side * 2.02), .023, deep);
    strut(V(.54, -.237, side * .222), V(-.124, .493, side * 1.68), .016, steel);

    const p = .70 * side;
    hull([
      [-1.54, -.68, .003, .002], [-1.37, -.692, .075, .077],
      [-.64, -.747, .127, .118], [.21, -.776, .148, .131],
      [.24, -.793, .166, .137], [1.31, -.750, .164, .132],
      [1.72, -.689, .113, .115], [1.93, -.625, .052, .070],
      [2.03, -.576, .002, .002],
    ], p, (x, y) => y < -.812 ? deep : x > 1.42 ? red : y < -.729 ? teal : ivory);
    for (const x of [-.45, .96]) {
      strut(V(x, -.644, p), V(x + .086, -.207, .22 * side), .035, rubber);
      strut(V(x, -.659, p), V(.27, -.255, .218 * side), .018, steel);
    }
    strut(V(-.42, -.609, p), V(.98, -.609, p), .012, deep);
  }
  for (const x of [-.44, 1.08]) strut(V(x, -.71, -.63), V(x, -.71, .63), .022, deep);
  wing([
    [0, 1.05, -.359, .111, ivory], [.425, 1.05, -.358, .108, ivory],
    [.45, 1.05, -.358, .107, teal], [.582, 1.044, -.355, .106, teal],
    [.597, 1.044, -.355, .106, ivory], [1.996, .932, -.31, .091, ivory],
    [2.012, .932, -.309, .091, red], [2.156, .92, -.303, .09, red],
    [2.168, .918, -.302, .09, ivory], [2.28, .908, -.297, .09, ivory],
    [2.292, .906, -.296, .09, red], [2.69, .823, -.257, .087, red],
    [2.88, .687, -.193, .068, red], [2.966, .494, -.062, .046, red],
    [3.00, .254, .232, .003, red],
  ]);
  wing([
    [0, -1.459, -2.214, .065, red], [.74, -1.53, -2.22, .053, red],
    [.755, -1.53, -2.22, .052, ivory], [.859, -1.56, -2.20, .05, ivory],
    [.873, -1.58, -2.19, .049, red], [1.09, -1.78, -2.12, .043, red],
    [1.16, -1.96, -2.00, .004, red],
  ], true);
  oval(-1.922, .525, 0, .256, .519, .060, red, .412);
  oval(-1.915, .513, 0, .144, .37, .066, ivory, .412);
  oval(-1.916, .52, 0, .104, .34, .070, teal, .412);
  strut(V(1.41, .01, 0), V(1.48, .01, 0), .342, deep);
  strut(V(1.48, .01, 0), V(1.884, .01, 0), .35, red, .319);
  strut(V(1.884, .01, 0), V(1.928, .01, 0), .32, ivory, .302);
  strut(V(1.929, .01, 0), V(1.955, .01, 0), .264, rubber);
  strut(V(1.955, .01, 0), V(2.10, .01, 0), .057, steel);
  oval(2.115, .01, 0, .18, .143, .143, red);
  return finish('Island floatplane');
}

function makePropeller() {
  const parts = assembly();
  for (let k = 0; k < 3; ++k) {
    const a = tau * k / 3, at = r => V(0, r * cos(a), r * sin(a));
    parts.strut(at(.055), at(.56), .034, rubber, .057);
    parts.strut(at(.56), at(.66), .057, ivory, .048);
    parts.strut(at(.66), at(.744), .048, red, .030);
  }
  const prop = parts.finish('Three-blade propeller');
  prop.position.set(2.04, .01, 0);
  prop.material.transparent = true;
  prop.material.depthWrite = false;
  const blur = new THREE.Mesh(new THREE.CircleGeometry(.746, 44),
    new THREE.MeshBasicMaterial({ color: 0xd4ffff, transparent: true, opacity: .17, depthWrite: false, side: THREE.DoubleSide }));
  blur.rotation.y = PI * .5;
  blur.rotation.x = .03;
  prop.add(blur);
  return prop;
}

function makeBoat() {
  const { strut, oval, hull, finish } = assembly();
  // Twin catamaran hulls with deep keels, teal waterline stripe and red bow tips.
  for (const side of [-1, 1]) {
    const p = .78 * side;
    hull([
      [-1.98, -.16, .003, .003], [-1.92, -.16, .24, .23],
      [-1.25, -.18, .29, .26], [-.20, -.20, .33, .28],
      [.88, -.16, .34, .26], [1.62, -.07, .28, .20],
      [2.05, .06, .16, .11], [2.26, .16, .003, .003],
    ], p, (x, y) => y < -.32 ? deep : x > 1.72 ? red : y < -.18 ? teal : ivory);
    // Twin outboard motors at stern.
    strut(V(-2.06, -.10, p), V(-2.06, .16, p), .11, deep, .10);
    oval(-2.09, .18, p, .16, .12, .11, red);
    // Guardrails & bow cleats.
    strut(V(1.10, .18, p), V(1.78, .22, p), .024, steel);
    strut(V(-1.72, .12, p), V(-.95, .14, p), .024, steel);
  }
  // Cross-deck bridge & streamlined cabin superstructure.
  oval(-.16, .16, 0, 1.56, .21, .92, ivory);
  oval(-.18, .02, 0, 1.52, .12, .90, deep);
  hull([
    [-1.12, .42, .004, .004], [-1.06, .42, .34, .66],
    [-.45, .48, .39, .70], [.25, .46, .37, .67],
    [.76, .37, .28, .56], [1.14, .24, .10, .36],
    [1.22, .20, .004, .004],
  ], 0, (x, y) => y > .66 ? ivory : y > .42 ? (x > .22 ? glass : ivory) : teal);
  // Wraparound marine windshield & side cabin windows.
  oval(.48, .48, 0, .58, .24, .65, glass);
  oval(.54, .54, 0, .44, .14, .66, 0x397282);
  // Radar arch & antenna mast.
  for (const side of [-1, 1]) {
    strut(V(-.92, .56, .58 * side), V(-.72, 1.04, .44 * side), .042, ivory, .036);
  }
  strut(V(-.72, 1.04, -.44), V(-.72, 1.04, .44), .036, ivory);
  oval(-.72, 1.13, 0, .14, .06, .18, red);
  strut(V(-.72, 1.15, 0), V(-.82, 1.46, 0), .016, steel, .008);
  // Two surfboards strapped onto the roof rack.
  oval(-.15, .91, -.24, .92, .048, .15, mint);
  oval(-.15, .91, .24, .92, .048, .15, red);
  strut(V(-.52, .85, -.42), V(-.52, .85, .42), .018, rubber);
  strut(V(.22, .85, -.42), V(.22, .85, .42), .018, rubber);
  return finish('Offshore surf boat');
}

function makeJet() {
  const { strut, oval, hull, wing, finish } = assembly();
  // Sleek tapered business/surf jet fuselage.
  hull([
    [-2.42, .12, .003, .003], [-2.22, .12, .11, .09],
    [-1.65, .09, .22, .19], [-.75, .05, .31, .29],
    [.35, .04, .32, .30], [1.28, .03, .29, .28],
    [1.82, .01, .21, .20], [2.25, -.02, .11, .11],
    [2.48, -.03, .003, .003],
  ], 0, (x, y, z, i) => {
    const k = (i + 8) % 32;
    if (k === 16 || k === 0) return red;
    if (k === 15 || k === 1) return deep;
    if (y < -.08) return teal;
    return ivory;
  });
  // Cockpit visor.
  oval(1.48, .16, 0, .48, .18, .25, glass);
  oval(1.56, .20, 0, .34, .11, .255, 0x397282);
  // Swept low-mounted main wings (reusing airfoil wing generator).
  wing([
    [0, .92, -.55, .10, ivory], [.52, .74, -.52, .092, ivory],
    [.56, .72, -.52, .090, teal], [.76, .63, -.50, .086, teal],
    [.80, .61, -.50, .085, ivory], [1.84, .12, -.52, .064, ivory],
    [1.88, .10, -.52, .062, red], [2.42, -.19, -.56, .046, red],
    [2.64, -.34, -.60, .006, red],
  ], false, -.02);
  // Upturned winglets & rear-mounted turbofan nacelles.
  for (const side of [-1, 1]) {
    strut(V(-.42, .04, 2.58 * side), V(-.66, .46, 2.74 * side), .055, red, .032);
    const ez = .54 * side;
    strut(V(-1.54, .23, ez), V(-.80, .23, ez), .18, ivory, .19);
    strut(V(-.80, .23, ez), V(-.72, .23, ez), .19, steel, .175);
    strut(V(-1.62, .23, ez), V(-1.54, .23, ez), .15, rubber, .18);
    strut(V(-1.18, .18, .24 * side), V(-1.18, .22, ez), .055, deep);
  }
  // Swept-back vertical tailfin & T-tail horizontal stabilizer.
  oval(-1.95, .64, 0, .36, .60, .055, red, .48);
  oval(-1.92, .60, 0, .22, .42, .060, ivory, .48);
  oval(-1.91, .59, 0, .14, .34, .064, teal, .48);
  wing([
    [0, -1.78, -2.42, .052, red], [.58, -2.02, -2.48, .042, red],
    [.62, -2.04, -2.48, .041, ivory], [.78, -2.11, -2.50, .038, ivory],
    [.82, -2.13, -2.51, .037, red], [1.14, -2.28, -2.56, .005, red],
  ], true, .88);
  return finish('Breakwater surf jet');
}

function makeShadowTexture(distFn) {
  const n = 128, data = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; ++i) {
    const x = ((i % n) / n - .5) * 5.4, y = abs((Math.floor(i / n) / n - .5) * 7.05);
    const a = 1 - smooth(.59, 1.39, distFn(x, y));
    data.set([255, 255, 255, 255 * a], 4 * i);
  }
  const map = new THREE.DataTexture(data, n, n);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

// Soft silhouettes of each travel craft on the water/globe below.
const shadowMap = () => makeShadowTexture((x, y) => min(
  Math.hypot((x - .04) / 2.17, y / .48),
  max(abs(x - .32) / .65, y / 3.00),
  Math.hypot((x - .18) / 1.74, (y - .74) / .21),
  Math.hypot((x + 1.83) / .42, y / 1.17),
));
const boatShadowMap = () => makeShadowTexture((x, y) => min(
  Math.hypot((x - .08) / 2.15, (y - .76) / .34),
  Math.hypot((x + .12) / 1.60, y / .96),
));
const jetShadowMap = () => makeShadowTexture((x, y) => min(
  Math.hypot((x - .05) / 2.42, y / .36),
  max(abs(x - (.18 - .36 * y)) / .62, y / 2.68),
  Math.hypot((x + 2.12) / .40, y / 1.15),
));

function wake() {
  const count = 560;
  const geom = new THREE.BufferGeometry();
  const points = new Float32Array(count * 3);
  const appearance = new Float32Array(count * 2);
  geom.setAttribute('position', new THREE.BufferAttribute(points, 3).setUsage(THREE.DynamicDrawUsage));
  geom.setAttribute('foam', new THREE.BufferAttribute(appearance, 2).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    uniforms: { pixels: { value: 1 }, tint: { value: new THREE.Color(0xdbfffe) } },
    transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec2 foam;
      uniform float pixels;
      varying float alpha;
      void main(){
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        gl_PointSize = max(1.,pixels*foam.x);
        alpha = foam.y;
      }
    `,
    fragmentShader: `
      uniform vec3 tint;
      varying float alpha;
      void main(){
        vec2 p = gl_PointCoord * 2. - 1.;
        gl_FragColor = vec4(tint,alpha*(1.-smoothstep(.05,1.,dot(p,p))));
      }
    `
  });
  const mesh = new THREE.Points(geom, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  const noise = Array.from({length: count}, (_, i) => {
    const random = k => { const t = sin(i * 781 + k * 37) * 3431.27; return t - Math.floor(t); };
    return [random(1), random(2), random(3), i % 2 ? 1 : -1];
  });
  function update(f, px, mode) {
    let weight;
    if (mode === 'boat') {
      weight = smooth(0, .035, f) * (1 - smooth(.96, 1, f)) * .95 + .15;
      mat.uniforms.tint.value.setRGB(.84, 1, .99);
    } else if (mode === 'jet') {
      weight = smooth(.09, .26, f) * (1 - smooth(.74, .92, f));
      mat.uniforms.tint.value.setRGB(.96, .98, 1);
    } else {
      weight = max(1 - smooth(.022, .21, f), smooth(.79, .965, f));
      mat.uniforms.tint.value.setRGB(.86, 1, .995);
    }
    mesh.visible = weight > .002;
    if (!mesh.visible) return;
    mat.uniforms.pixels.value = px;
    for (let i = 0; i < count; i++) {
      const [a, b, c, sign] = noise[i];
      if (mode === 'boat') {
        const t = (a + f * (6.2 + b * 2.8)) % 1;
        points[i*3] = -1.65 - t * (3.6 + 2.4 * c);
        points[i*3 + 1] = -.26 + sin(PI * t) * (.10 + b * .22) - .12 * t * t;
        points[i*3 + 2] = sign * (.76 + (.34 + b * 1.15) * t + .10 * (c - .5));
        appearance[i*2] = i % 3 ? .062 + .108 * b : .24 + .38 * c;
        appearance[i*2 + 1] = weight * (.52 + .45 * a) * (1 - t) * (i % 3 ? .95 : .50);
      } else if (mode === 'jet') {
        const t = (a + f * (8.5 + b * 3.0)) % 1;
        points[i*3] = -1.68 - t * (5.2 + 2.6 * c);
        points[i*3 + 1] = .22 + (.05 * (b - .5)) * t;
        points[i*3 + 2] = sign * (.54 + (.08 + .26 * b) * t + .04 * (c - .5));
        appearance[i*2] = .09 + .26 * t * (.5 + .5 * c);
        appearance[i*2 + 1] = weight * (.42 + .35 * a) * (1 - t) * (1 - t * .4);
      } else {
        const t = (a + f * (5.3 + b * 2.4)) % 1;
        points[i*3] = -.63 - t * (2.7 + 2.1 * c);
        points[i*3 + 1] = -.724 + sin(PI*t) * (.16 + b * .44) - .21 * t * t;
        points[i*3 + 2] = sign * (.71 + (.13 + b * .85) * t + .088 * (c - .5));
        appearance[i*2] = i % 3 ? .049 + .094 * b : .22 + .36 * c;
        appearance[i*2 + 1] = weight * (.48 + .49 * a) * (1 - t) * (i % 3 ? 1 : .47);
      }
    }
    geom.attributes.position.needsUpdate = geom.attributes.foam.needsUpdate = true;
  }
  return { mesh, update };
}

export function createFlight() {
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 2000);
  cam.position.z = 900;
  const bearing = new THREE.Group(), tilt = new THREE.Group(), fuselage = new THREE.Group();
  const planeGroup = new THREE.Group();
  const prop = makePropeller();
  planeGroup.add(makePlane(), prop);
  const boatMesh = makeBoat();
  boatMesh.visible = false;
  const jetMesh = makeJet();
  jetMesh.visible = false;
  const foam = wake();
  const shadowMaps = { plane: shadowMap(), boat: boatShadowMap(), jet: jetShadowMap() };
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowMaps.plane, color: 0x042333, transparent: true, depthWrite: false });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 6.1), shadowMat);
  shadow.renderOrder = -1;
  shadow.position.z = -250;
  const sunlight = new THREE.DirectionalLight(0xfff2ce, 2.31);
  sunlight.position.set(-1, 3, 4);
  scene.add(new THREE.HemisphereLight(0xf9ffff, 0xa8d3e4, 1.93), sunlight, shadow, bearing);
  bearing.add(tilt);
  tilt.add(fuselage, foam.mesh);
  fuselage.add(planeGroup, boatMesh, jetMesh);

  // Screen coordinates are CSS pixels. The caller has already painted the
  // globe, so only discard its depth before compositing the craft.
  function render(renderer, x, y, angle, progress, width, height, mode = 'plane') {
    if (!(width > 0 && height > 0)) return;
    const kind = mode === 'boat' || mode === 'jet' ? mode : 'plane';
    planeGroup.visible = kind === 'plane';
    boatMesh.visible = kind === 'boat';
    jetMesh.visible = kind === 'jet';
    if (shadowMat.map !== shadowMaps[kind]) {
      shadowMat.map = shadowMaps[kind];
      shadowMat.needsUpdate = true;
    }

    const p = min(1, max(0, progress));
    const span = min(150, max(96, min(width, height) * .264));
    const sx = x - width / 2, sy = height / 2 - y;
    cam.left = -width / 2; cam.right = width / 2;
    cam.top = height / 2; cam.bottom = -height / 2;
    cam.updateProjectionMatrix();
    bearing.position.set(sx, sy, 0);
    bearing.rotation.z = -angle;

    // Keep the top/deck angled naturally toward screen-up for both eastbound
    // and westbound routes, transitioning smoothly through top-down on N/S legs.
    const facing = cos(angle);
    const uprightTilt = base => PI * .5 - (PI * .5 - base) * facing;
    let scale, lift, bank, nose, yawOff = 0, shOffX, shOffY, shScale, shAlpha;
    if (kind === 'boat') {
      lift = 0;
      const swell = sin(5 * tau * p);
      const roll = .09 * sin(3.5 * tau * p + .7);
      scale = span / 4.85 * (.88 + .04 * sin(PI * p));
      bank = roll;
      nose = .055 * swell + .04 * sin(PI * smooth(0, .25, p));
      tilt.rotation.x = uprightTilt(.86) + bank;
      shOffX = span * .02; shOffY = -span * .065;
      shScale = scale * .96; shAlpha = .46;
    } else if (kind === 'jet') {
      lift = smooth(.02, .22, p) * (1 - smooth(.78, .98, p));
      bank = .31 * sin(tau * p) * lift;
      nose = .30 * sin(PI * smooth(0, .26, p)) - .16 * sin(PI * smooth(.72, .95, p));
      yawOff = -.16 * lift * facing;
      scale = span / 4.65 * (.82 + .24 * lift);
      tilt.rotation.x = uprightTilt(.94) + bank;
      shOffX = span * (.04 + .16 * lift); shOffY = -span * (.12 + .33 * lift);
      shScale = scale * (1 - .24 * lift); shAlpha = .38 - .22 * lift;
    } else {
      lift = smooth(.03, .29, p) * (1 - smooth(.73, .97, p));
      bank = .23 * sin(tau * p) * lift;
      nose = .25 * sin(PI * smooth(0, .33, p)) - .13 * sin(PI * smooth(.66, .93, p))
        + .115 * sin(PI * smooth(.91, 1., p));
      yawOff = -.139 * lift * facing;
      scale = span / 4.54 * (.83 + .17 * lift);
      tilt.rotation.x = uprightTilt(.939) + bank;
      prop.rotation.x = 40 * tau * p;
      prop.material.opacity = .88 - .28 * lift;
      shOffX = span * (.03 + .104 * lift); shOffY = -span * (.114 + .239 * lift);
      shScale = scale * (1 - .18 * lift); shAlpha = .41 - .19 * lift;
    }

    bearing.scale.setScalar(scale);
    fuselage.rotation.set(0, yawOff, nose + (kind === 'boat' ? 0 : .018 * sin(7 * tau * p)));
    shadow.position.set(sx + shOffX, sy + shOffY, -250);
    shadow.rotation.z = -angle;
    shadow.scale.setScalar(shScale);
    shadowMat.opacity = shAlpha;
    foam.update(p, scale * renderer.getPixelRatio(), kind);
    const clear = renderer.autoClear;
    try {
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(scene, cam);
    } finally {
      renderer.autoClear = clear;
    }
  }
  function dispose() {
    for (const tex of Object.values(shadowMaps)) tex.dispose();
    scene.traverse(node => {
      node.geometry?.dispose();
      node.material?.dispose();
    });
  }
  return { render, dispose };
}
