import test from 'node:test';
import assert from 'node:assert/strict';
import {
  breaks, zones, navTypes, getNavType, tourStep,
  createTour, onSphere, route, climateLabel, formatCoords,
} from '../src/tour.js';
import { earthTextureTarget, roundedRectPath } from '../src/globe.js';

function withMemoryStorage(initial = null) {
  const store = new Map();
  if (initial !== null) store.set('breakwater.tour.v1', initial);
  const prev = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k),
  };
  return {
    store,
    restore() {
      if (prev === undefined) delete globalThis.localStorage;
      else globalThis.localStorage = prev;
    },
  };
}

test('catalogue has 42 valid surf breaks with regions, coordinates, wave types, and monotonic requirements', () => {
  assert.equal(breaks.length, 42);
  const zoneIds = new Set(zones.filter(z => z.id !== 'all').map(z => z.id));
  let barrelCount = 0;
  let standardCount = 0;

  for (let i = 0; i < breaks.length; i++) {
    const b = breaks[i];
    assert.equal(b.id, i);
    assert.ok(b.name.length > 0);
    assert.ok(b.region.length > 0);
    assert.ok(zoneIds.has(b.zone), `break ${b.name} has valid zone ${b.zone}`);
    assert.ok(b.lat >= -90 && b.lat <= 90, `valid lat for ${b.name}`);
    assert.ok(b.lon >= -180 && b.lon <= 180, `valid lon for ${b.name}`);
    assert.ok(b.height >= 3.0 && b.height <= 4.8, `valid height for ${b.name}`);
    assert.equal(typeof b.standard, 'boolean');
    if (b.standard) standardCount++;
    else barrelCount++;
    assert.ok(b.lagoon >= -1 && b.lagoon <= 1);
    assert.ok(b.warmth >= -1 && b.warmth <= 1);
    assert.equal(b.requires, Math.max(0, i - 1) * tourStep);
    assert.ok(climateLabel(b).length > 0);
    assert.match(formatCoords(b.lat, b.lon), /\d+\.\d° [NS], \d+\.\d° [EW]/);
  }
  assert.ok(barrelCount >= 15 && standardCount >= 15, 'mix of Barrel and Standard breaks');
  assert.equal(breaks[0].requires, 0, 'Pipeline unlocked at start');
  assert.equal(breaks[1].requires, 0, 'Malibu unlocked at start');

  // Verify geographically accurate cold-water climate labels
  const byName = name => breaks.find(b => b.name === name);
  assert.equal(climateLabel(byName('Mavericks')), 'Cold Pacific');
  assert.equal(climateLabel(byName('Shipstern Bluff')), 'Southern Ocean');
  assert.equal(climateLabel(byName('Thurso East')), 'Cold Atlantic');
});

test('Surf Boat maritime sea-lane routing navigates around continents for all 42 breaks', () => {
  const byName = name => breaks.find(b => b.name === name);

  // Verify cross-continental & coastal-cape voyages take realistic sea lanes
  const malibuPortAir = route(byName('Malibu'), byName('Supertubos'), 'plane');
  const malibuPortSea = route(byName('Malibu'), byName('Supertubos'), 'boat');
  assert.equal(malibuPortSea.sea, true);
  assert.ok(malibuPortSea.km > malibuPortAir.km + 3000, `Malibu->Supertubos boat (${malibuPortSea.km} km) must sail around Panama, not fly (${malibuPortAir.km} km)`);
  // Must NOT cut across Canada/US interior (lat > 42°N, lon between -115°W and -60°W)
  for (let i = 0; i <= 40; i++) {
    const p = malibuPortSea.point(i / 40);
    const lat = Math.asin(Math.max(-1, Math.min(1, p[1]))) * 180 / Math.PI;
    const lon = Math.atan2(p[0], p[2]) * 180 / Math.PI;
    assert.ok(!(lat > 36 && lon > -115 && lon < -60), `Malibu->Supertubos boat crossed North America at (${lat.toFixed(1)}, ${lon.toFixed(1)})`);
  }

  const ausAir = route(byName('Snapper Rocks'), byName('Margaret River'), 'plane');
  const ausSea = route(byName('Snapper Rocks'), byName('Margaret River'), 'boat');
  assert.ok(ausSea.km > ausAir.km + 900, `Snapper->Margaret River boat (${ausSea.km} km) must round southern Australia vs air (${ausAir.km} km)`);

  const iberiaAir = route(byName('Supertubos'), byName('Hossegor'), 'plane');
  const iberiaSea = route(byName('Supertubos'), byName('Hossegor'), 'boat');
  assert.ok(iberiaSea.km > iberiaAir.km + 250, `Supertubos->Hossegor boat (${iberiaSea.km} km) must round Cape Finisterre vs air (${iberiaAir.km} km)`);

  // Verify every pair of all 42 breaks produces finite unit-length endpoints & interior points
  for (let i = 0; i < breaks.length; i++) {
    for (let j = 0; j < breaks.length; j++) {
      const sea = route(breaks[i], breaks[j], 'boat');
      assert.equal(sea.sea, true);
      assert.ok(Number.isFinite(sea.arc) && Number.isFinite(sea.km));
      if (i === j) {
        assert.equal(sea.km, 0);
        continue;
      }
      const air = route(breaks[i], breaks[j], 'plane');
      assert.ok(sea.km >= air.km - 10, `Sea route ${breaks[i].name}->${breaks[j].name} (${sea.km}) cannot be shorter than great circle (${air.km})`);
      for (const t of [-0.01, 0, 0.25, 0.5, 0.75, 1, 1.01]) {
        const p = sea.point(t);
        assert.ok(p.every(Number.isFinite));
        const len = Math.hypot(p[0], p[1], p[2]);
        assert.ok(Math.abs(len - 1) < 1e-5, `unit vector failed at t=${t}`);
      }
    }
  }
});

test('navTypes define plane, boat, and jet with distinct arc lifts and valid durations', () => {
  assert.deepEqual(navTypes.map(n => n.id), ['plane', 'boat', 'jet']);
  for (const n of navTypes) {
    assert.equal(getNavType(n.id).id, n.id);
    assert.ok(n.minSec > 0 && n.maxSec >= n.minSec);
    assert.ok(n.arcLift >= 0);
  }
  assert.equal(getNavType('boat').arcLift, 0, 'Surf Boat stays on the ocean surface');
  assert.ok(getNavType('jet').arcLift > getNavType('plane').arcLift, 'Surf Jet cruises higher than Floatplane');
  assert.equal(getNavType('unknown-mode').id, 'plane', 'Unknown nav type falls back safely to plane');
});

test('onSphere and route produce unit vectors and finite geodesic paths including date line, zero-length, and exact antipodes', () => {
  // Check Pipeline -> Malibu (~4,110 km)
  const hawaiiToCa = route(breaks[0], breaks[1]);
  assert.ok(hawaiiToCa.km > 3900 && hawaiiToCa.km < 4300, `Expected ~4110 km, got ${hawaiiToCa.km}`);

  // Check date-line crossing: Cloudbreak Fiji (177.18°E) -> Teahupo'o Tahiti (-149.26°W)
  const fiji = breaks.find(b => b.name === 'Cloudbreak');
  const tahiti = breaks.find(b => b.name === 'Teahupoʻo');
  const crossing = route(fiji, tahiti);
  assert.ok(crossing.km > 3300 && crossing.km < 3700, `Date-line route should take shortest Pacific arc (~3500 km), got ${crossing.km}`);
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const p = crossing.point(t);
    const len = Math.hypot(p[0], p[1], p[2]);
    assert.ok(Math.abs(len - 1) < 1e-6, `unit sphere at t=${t}: len=${len}`);
  }

  // Zero-distance route
  const same = route(breaks[0], breaks[0]);
  assert.equal(same.km, 0);
  assert.deepEqual(same.point(0.5), onSphere(breaks[0]));

  // Exact antipodal points (0, 0) -> (0, 180) and poles (90, 0) -> (-90, 0)
  for (const [a, b] of [
    [{ lat: 0, lon: 0 }, { lat: 0, lon: 180 }],
    [{ lat: 90, lon: 0 }, { lat: -90, lon: 0 }],
    [{ lat: 37.82, lon: -5.19 }, { lat: -37.82, lon: 174.81 }],
  ]) {
    const anti = route(a, b);
    assert.ok(Math.abs(anti.arc - Math.PI) < 1e-5);
    for (const t of [-0.001, 0, 0.25, 0.5, 0.75, 1, 1.001]) {
      const p = anti.point(t);
      assert.ok(p.every(Number.isFinite), `antipodal point finite at t=${t}`);
      const len = Math.hypot(p[0], p[1], p[2]);
      assert.ok(Math.abs(len - 1) < 1e-5, `antipodal point unit-length at t=${t}`);
    }
  }
});

test('createTour manages unlocks, nav persistence, arrival gating, and corrupted storage resilience', () => {
  // 1. Fresh tour with no storage
  let mem = withMemoryStorage();
  try {
    const tour = createTour();
    assert.equal(tour.home, 0);
    assert.equal(tour.points, 0);
    assert.equal(tour.count, 2);
    assert.equal(tour.nav, 'plane');
    assert.equal(tour.accessible(0), true);
    assert.equal(tour.accessible(1), true);
    assert.equal(tour.accessible(2), false);
    assert.equal(tour.remaining(2), tourStep);

    // Locked destination cannot be arrived at
    assert.equal(tour.arrive(2), false);
    assert.equal(tour.home, 0);

    // Unlocked destination succeeds & persists
    assert.equal(tour.arrive(1), true);
    assert.equal(tour.home, 1);

    // Nav type selection validates & persists
    assert.equal(tour.setNav('boat'), true);
    assert.equal(tour.nav, 'boat');
    assert.equal(tour.setNav('rocket'), false);
    assert.equal(tour.nav, 'boat');

    // Earning points within one ride is incremental and unlocks at tourStep
    tour.resetRide();
    assert.equal(tour.earn(NaN), null);
    assert.equal(tour.earn(-50), null);
    assert.equal(tour.earn(250), null);
    assert.equal(tour.points, 250);
    assert.equal(tour.earn(250), null); // idempotent for same score
    assert.equal(tour.points, 250);
    const unlocked = tour.earn(620);
    assert.equal(unlocked?.id, 2);
    assert.equal(tour.count, 3);
    assert.equal(tour.accessible(2), true);
    assert.equal(tour.remaining(2), 0);

    // Second ride accumulates on top after resetRide
    tour.resetRide();
    const unlocked2 = tour.earn(600);
    assert.equal(unlocked2?.id, 3);
    assert.equal(tour.points, 1220);

    // Reload from persisted storage
    const reloaded = createTour();
    assert.equal(reloaded.home, 1);
    assert.equal(reloaded.points, 1220);
    assert.equal(reloaded.nav, 'boat');
    assert.equal(reloaded.count, 4);
  } finally {
    mem.restore();
  }

  // 2. Corrupted or out-of-range storage falls back cleanly
  mem = withMemoryStorage('{not-json');
  try {
    const t = createTour();
    assert.equal(t.home, 0);
    assert.equal(t.points, 0);
    assert.equal(t.nav, 'plane');
  } finally {
    mem.restore();
  }

  mem = withMemoryStorage(JSON.stringify({ home: 40, points: -10, nav: 'bad' }));
  try {
    const t = createTour();
    assert.equal(t.home, 0, 'cannot load locked home break with 0 points');
    assert.equal(t.points, 0);
    assert.equal(t.nav, 'plane');
  } finally {
    mem.restore();
  }
});

test('earthTextureTarget caps 5400x2700 earth.jpg safely for mobile native GPUs and small MAX_TEXTURE_SIZE', () => {
  // Desktop web GPU with 16384 or 8192 keeps full 5400x2700 untouched
  assert.deepEqual(earthTextureTarget(5400, 2700, 16384, false), {
    width: 5400, height: 2700, resized: false, limit: 8192,
  });
  assert.deepEqual(earthTextureTarget(5400, 2700, 8192, false), {
    width: 5400, height: 2700, resized: false, limit: 8192,
  });
  // Native Capacitor mobile app caps at 4096 even when GPU reports 16384 -> exact 4096x2048
  assert.deepEqual(earthTextureTarget(5400, 2700, 16384, true), {
    width: 4096, height: 2048, resized: true, limit: 4096,
  });
  // GPU with MAX_TEXTURE_SIZE = 4096 caps on both web & native -> 4096x2048
  assert.deepEqual(earthTextureTarget(5400, 2700, 4096, false), {
    width: 4096, height: 2048, resized: true, limit: 4096,
  });
  // Older GPU with MAX_TEXTURE_SIZE = 2048 -> 2048x1024
  assert.deepEqual(earthTextureTarget(5400, 2700, 2048, true), {
    width: 2048, height: 1024, resized: true, limit: 2048,
  });
  // Missing/invalid/fractional/sub-1 maxTextureSize handled safely as integer limit
  assert.deepEqual(earthTextureTarget(5400, 2700, undefined, false), {
    width: 4096, height: 2048, resized: true, limit: 4096,
  });
  assert.deepEqual(earthTextureTarget(5400, 2700, 4096.8, false), {
    width: 4096, height: 2048, resized: true, limit: 4096,
  });
  assert.deepEqual(earthTextureTarget(5400, 2700, 0.5, false), {
    width: 4096, height: 2048, resized: true, limit: 4096,
  });
  // Non-finite or non-positive input dimensions never yield NaN
  assert.deepEqual(earthTextureTarget(Infinity, 2700, 4096, true), {
    width: 0, height: 2700, resized: false, limit: 4096,
  });
  assert.deepEqual(earthTextureTarget(-100, NaN, 4096, true), {
    width: 0, height: 0, resized: false, limit: 4096,
  });
  // Smaller texture never upscaled
  assert.deepEqual(earthTextureTarget(1024, 512, 4096, true), {
    width: 1024, height: 512, resized: false, limit: 4096,
  });
});

test('roundedRectPath uses native ctx.roundRect when present and falls back cleanly on older WebViews', () => {
  const nativeCalls = [];
  const nativeCtx = {
    beginPath: () => nativeCalls.push('beginPath'),
    roundRect: (...a) => nativeCalls.push(['roundRect', ...a]),
  };
  roundedRectPath(nativeCtx, 10, 20, 100, 24, 9);
  assert.deepEqual(nativeCalls, ['beginPath', ['roundRect', 10, 20, 100, 24, 9]]);

  // Oversized radius clamps to min(w/2, h/2)
  nativeCalls.length = 0;
  roundedRectPath(nativeCtx, 0, 0, 20, 10, 99);
  assert.deepEqual(nativeCalls, ['beginPath', ['roundRect', 0, 0, 20, 10, 5]]);

  // Non-finite or non-positive bounds safely no-op after beginPath
  nativeCalls.length = 0;
  roundedRectPath(nativeCtx, 10, 20, NaN, 30, 9);
  roundedRectPath(nativeCtx, 10, 20, -5, 30, 9);
  assert.deepEqual(nativeCalls, ['beginPath', 'beginPath']);

  // Fallback path when ctx.roundRect is unavailable
  const ops = [];
  const legacyCtx = {
    beginPath: () => ops.push('beginPath'),
    moveTo: (x, y) => ops.push(['M', x, y]),
    lineTo: (x, y) => ops.push(['L', x, y]),
    quadraticCurveTo: (cx, cy, x, y) => ops.push(['Q', cx, cy, x, y]),
    closePath: () => ops.push('closePath'),
  };
  roundedRectPath(legacyCtx, 10, 20, 80, 30, 9);
  assert.equal(ops[0], 'beginPath');
  assert.deepEqual(ops[1], ['M', 19, 20]);
  assert.equal(ops.filter(o => Array.isArray(o) && o[0] === 'Q').length, 4);
  assert.equal(ops[ops.length - 1], 'closePath');

  // Non-finite radius on legacy path falls back to 0 without emitting NaN
  ops.length = 0;
  roundedRectPath(legacyCtx, 10, 20, 80, 30, NaN);
  assert.deepEqual(ops[1], ['M', 10, 20]);
  assert.ok(ops.every(o => !Array.isArray(o) || o.slice(1).every(Number.isFinite)));
});
