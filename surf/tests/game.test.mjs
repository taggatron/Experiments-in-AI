import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/game.js';

function makeState(overrides = {}) {
  return {
    standard: false,
    paused: false,
    view: 0,
    size: 1,
    speed: 1,
    orbit: 0,
    pitch: 0,
    zoom: 1,
    spray: 1,
    surfer: true,
    ...overrides,
  };
}

function advance(game, startT, seconds, dt = 1 / 60) {
  let t = startT;
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) {
    t += dt;
    game.step(t, dt);
  }
  return t;
}

test('full barrel ride lifecycle: watch -> paddle -> catch -> glide -> pop -> surf -> tube/carve -> miss', () => {
  const events = [];
  const state = makeState({ standard: false });
  const game = createGame(state, { onEvent: e => events.push(e) });

  assert.equal(game.phase, 'watch');

  // Start paddling
  let t = 1.0;
  game.start(t);
  assert.equal(game.phase, 'paddle');
  assert.equal(game.paddling, true);

  // Hold paddle until catch cue fires. Holding must NOT auto-catch!
  game.action(true);
  t = advance(game, t, 2.0);
  assert.equal(game.phase, 'catch', 'should enter catch once power >= 0.65');
  assert.ok(events.includes('catchReady'));

  // Release paddle, then tap catch -> glide
  game.action(false);
  t = advance(game, t, 0.1);
  assert.equal(game.phase, 'catch', 'releasing should stay in catch');
  game.action(true);
  assert.equal(game.phase, 'glide', 'fresh press should catch wave');
  game.action(false);

  // Glide down face, then tap pop up -> pop -> surf
  t = advance(game, t, 0.35);
  assert.equal(game.phase, 'glide');
  assert.ok(game.distance > 0, 'distance should increase during glide');
  game.action(true);
  assert.equal(game.phase, 'pop');
  game.action(false);

  t = advance(game, t, 0.7);
  assert.equal(game.phase, 'surf', 'should finish pop-up and enter surf phase');
  assert.equal(game.pop, 1);
  assert.equal(game.paddling, false);

  // Carve left (down the face -> s decreases)
  const sBeforeLeft = game.s;
  game.steer(-1);
  t = advance(game, t, 0.55);
  assert.ok(game.s < sBeforeLeft, `steer(-1) should move down face: ${game.s} < ${sBeforeLeft}`);

  // Carve right (up the face -> s increases)
  const sBeforeRight = game.s;
  game.steer(1);
  t = advance(game, t, 0.65);
  assert.ok(game.s > sBeforeRight, `steer(1) should move up face: ${game.s} > ${sBeforeRight}`);

  // Verify trail sampler produces finite poses across 0..0.75s history
  for (const age of [0, 0.1, 0.35, 0.7]) {
    const sample = game.sample(age);
    for (const k of ['x', 'y', 'z', 'roll', 'pitch', 'yaw', 'turn', 'compression', 'pop']) {
      assert.ok(Number.isFinite(sample[k]), `sample(${age}).${k} must be finite`);
    }
  }

  // Camera target produces finite coordinates in both portrait and landscape
  for (const aspect of [390 / 844, 844 / 390, 1280 / 720]) {
    const cam = game.cameraTarget(t, 1 / 60, aspect);
    assert.ok(Number.isFinite(cam.pos.x) && Number.isFinite(cam.pos.y) && Number.isFinite(cam.pos.z));
    assert.ok(Number.isFinite(cam.aim.x) && Number.isFinite(cam.aim.y) && Number.isFinite(cam.aim.z));
    assert.ok(cam.fov > 20 && cam.fov <= 95);
  }

  // Pushing way over the top of the wave triggers a fair wipeout
  game.steer(1);
  t = advance(game, t, 3.0);
  assert.equal(game.phase, 'miss');
  assert.ok(game.reason.length > 0);
  assert.ok(game.score > 0);
  assert.ok(game.distance > 5);

  // Fresh action press on miss restarts immediately
  game.action(true);
  game.action(false);
  assert.equal(game.phase, 'paddle');
  assert.equal(game.distance, 0);

  // Exit returns to watch
  game.exit();
  assert.equal(game.phase, 'watch');
});

test('standard beach break ride lifecycle and miss edge cases', () => {
  const state = makeState({ standard: true });
  const game = createGame(state);

  // Timeout during paddle if player never holds action
  let t = 0;
  game.start(t);
  t = advance(game, t, 6.2);
  assert.equal(game.phase, 'miss');
  assert.match(game.reason, /rolled under/i);

  // Timeout during catch window
  game.start(t);
  game.action(true);
  t = advance(game, t, 1.8);
  assert.equal(game.phase, 'catch');
  game.action(false);
  t = advance(game, t, 2.8);
  assert.equal(game.phase, 'miss');
  assert.match(game.reason, /catch/i);

  // Timeout during glide window (nose dive)
  game.start(t);
  game.action(true);
  t = advance(game, t, 1.8);
  game.action(false);
  game.action(true);
  game.action(false);
  assert.equal(game.phase, 'glide');
  t = advance(game, t, 2.6);
  assert.equal(game.phase, 'miss');
  assert.match(game.reason, /pop up/i);

  // Successful pop-up & steady carving ride on Standard wave
  game.start(t);
  game.action(true);
  t = advance(game, t, 1.8);
  game.action(false);
  game.action(true);
  game.action(false);
  t = advance(game, t, 0.3);
  game.action(true);
  game.action(false);
  t = advance(game, t, 0.7);
  assert.equal(game.phase, 'surf');

  // Alternate carving left & right stays riding smoothly for several seconds
  for (let i = 0; i < 4; i++) {
    game.steer(i % 2 === 0 ? -1 : 1);
    t = advance(game, t, 0.55);
  }
  assert.equal(game.phase, 'surf', `expected still surfing on Standard wave, got ${game.phase} (${game.reason})`);
  assert.ok(game.distance > 15);
  assert.ok(game.score > 200);
});

test('barrel wave tube riding is achievable and awards tube time + multiplier', () => {
  const state = makeState({ standard: false, size: 1.05 });
  const game = createGame(state);

  let t = 2.0;
  game.start(t);
  game.action(true);
  t = advance(game, t, 1.8);
  game.action(false);
  game.action(true);
  game.action(false);
  t = advance(game, t, 0.25);
  game.action(true);
  game.action(false);
  t = advance(game, t, 0.65);
  assert.equal(game.phase, 'surf');

  // Maintain mid-high line in the pocket (~s = 0.50) to thread the barrel
  let sawTube = false;
  for (let i = 0; i < 360; i++) {
    if (game.phase !== 'surf') break;
    if (game.s < 0.48) game.steer(1);
    else if (game.s > 0.60) game.steer(-1);
    else game.steer(0);
    t += 1 / 60;
    game.step(t, 1 / 60);
    if (game.inTube) sawTube = true;
  }
  assert.ok(sawTube || game.tubeTime > 0, `expected barrel pocket tube detection (x=${game.x}, s=${game.s}, phase=${game.phase}, reason=${game.reason})`);
  assert.ok(game.tubeTime > 0, `tubeTime should be > 0, got ${game.tubeTime}`);
});

test('zero-dt and negative-dt boundary safety', () => {
  const state = makeState();
  const game = createGame(state);
  game.start(0);
  const p = game.step(0, 0);
  assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z));
  const p2 = game.step(0, -1);
  assert.ok(Number.isFinite(p2.x) && Number.isFinite(p2.y) && Number.isFinite(p2.z));
  game.steer(NaN);
  const p3 = game.step(0.016, 0.016);
  assert.ok(Number.isFinite(p3.x) && Number.isFinite(p3.y) && Number.isFinite(p3.z));
});

test('holding Try again on miss ramps paddle power without auto-catching, and preserves state.surfer', () => {
  const state = makeState({ surfer: false });
  const game = createGame(state);

  let t = 12.0;
  game.start(t);
  assert.equal(state.surfer, false, 'start() must not overwrite watch-mode state.surfer');

  // Timeout to enter miss
  t = advance(game, t, 5.2);
  assert.equal(game.phase, 'miss');

  // Hold action on miss -> restarts AND immediately begins paddling
  game.action(true);
  assert.equal(game.phase, 'paddle');
  t = advance(game, t, 1.8);
  assert.ok(game.power >= 0.65, `holding Try again must ramp paddle power (got ${game.power})`);
  assert.equal(game.phase, 'catch', 'holding from Try again must stop at catch without auto-catching');

  // Releasing and pressing fresh triggers catch -> glide
  game.action(false);
  game.action(true);
  assert.equal(game.phase, 'glide');
  game.action(false);

  // Switching wave with explicit live time keeps surface contact synchronized
  game.setWave(true, t);
  assert.equal(state.standard, true);
  assert.equal(game.phase, 'paddle');
  assert.ok(Number.isFinite(game.getPose().y));
});
