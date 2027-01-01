import * as THREE from '../vendor/three.module.js';
import { createLineup } from './lineup.js';
import { controls } from './controls.js';
import { reflectionPass } from './reflection.js';
import { createSpray } from './spray.js';
import { makeWave, ride } from './wave.js';
import { createRider } from './rider.js';
import { createCoast } from './coast.js';
import { skyDome } from './sky.js';
import { seaMaterial } from './shaders.js';
import { createGame } from './game.js';
import { mountHUD } from './hud.js';
import { createAudio } from './audio.js';
import { initNative, hideSplash, haptic, isNativeApp } from './native.js';
import { breaks, createTour } from './tour.js';
import { createWorldMap } from './map.js';

const canvas = document.querySelector('canvas');

function boot() {
const params = new URLSearchParams(location.search);
let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: params.has('record'),
    powerPreference: 'high-performance',
  });
} catch {
  const loadingEl = document.getElementById('loading');
  if (loadingEl) loadingEl.textContent = 'Open Breakwater in a browser or device with WebGL 2 enabled.';
  hideSplash();
  return;
}
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(43, 1, 0.045, 790);
scene.fog = new THREE.FogExp2(0xb9ddec, 0.0048);

const sun = new THREE.DirectionalLight(0xffedc8, 3.05);
sun.position.set(0.08, 0.55, -0.83);
const fill = new THREE.DirectionalLight(0xfff0dc,.75);
fill.position.set(1.05,1.05,.78);
fill.layers.set(1);
const hemi = new THREE.HemisphereLight(0xeaf6ff, 0x76afd0, 1.52);
scene.add(hemi, sun, fill);
camera.layers.enable(1);

const coast = createCoast();
const rider = createRider();
let t = Number(params.get('time')) || 0;
let lastDt = 1 / 60;
let missElapsed = 0;

const tour = createTour();
const state = {
  riderId: 0, boardId: 0, selecting: false, mapping: false,
  breakId: tour.home,
  standard: params.has('standard'),
  paused: params.has('pause'),
  view: Math.min(4, Math.max(0, parseInt(params.get('view'), 10) || 0)),
  size: 1,
  speed: 1,
  orbit: 0,
  pitch: 0,
  zoom: 1,
  spray: 1,
  surfer: true,
};

const texloader = new THREE.TextureLoader();
let texturesLoaded = 0;
let readyToFinish = false;
let loaded = false;
const TOTAL_TEXTURES = 4;
let finishLoading = () => {};

function loadTexture(url) {
  const onDone = () => {
    texturesLoaded++;
    if (readyToFinish && texturesLoaded >= TOTAL_TEXTURES) {
      finishLoading();
    } else if (loaded) {
      requestAnimationFrame(render);
    }
  };
  const tex = texloader.load(url, onDone, undefined, onDone);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

const uniforms = {
  airborne: { value: 0 },
  paddle: { value: 0 },
  capillary: { value: loadTexture('./assets/capillary.png') },
  standard: { value: 0 },
  tradewind: { value: loadTexture('./assets/tradewind.png') },
  sprayAmount: { value: 1 },
  pixels: { value: 540 },
  map: { value: loadTexture('./assets/surface.png') },
  weather: { value: loadTexture('./assets/cloud.png') },
  uLagoon: { value: 0 },
  uWarmth: { value: 0 },
  time: { value: 0 },
  rider: { value: new THREE.Vector3() },
  boardYaw: { value: 0 },
};

const baseFog = new THREE.Color(0xb9ddec);
const goldFog = new THREE.Color(0xfcc390);
const cloudyFog = new THREE.Color(0xb1c3d0);
const baseSunCol = new THREE.Color(0xffedc8);
const goldSunCol = new THREE.Color(0xffb574);
const cloudySunCol = new THREE.Color(0xdbe5ec);
const sunVec = new THREE.Vector3();

function applyBreak(spot, { keepStandard = false } = {}) {
  if (!spot) return;
  state.breakId = spot.id;
  if (!keepStandard) state.standard = !!spot.standard;
  state.size = spot.height / 3.9;
  const sizeInput = document.getElementById('size');
  const metresEl = document.getElementById('metres');
  if (sizeInput) sizeInput.value = spot.height.toFixed(1);
  if (metresEl) metresEl.textContent = spot.height.toFixed(1) + ' m';
  uniforms.uLagoon.value = spot.lagoon;
  uniforms.uWarmth.value = spot.warmth;
  const gold = Math.max(0, spot.warmth);
  const cloudy = Math.max(0, -spot.warmth);
  sunVec.set(0.08, 0.55 - 0.34 * gold, -0.83).normalize();
  if (gold === 0) sun.position.set(0.08, 0.55, -0.83);
  else sun.position.copy(sunVec);
  sun.color.copy(baseSunCol).lerp(goldSunCol, gold).lerp(cloudySunCol, cloudy);
  sun.intensity = 3.05 * (1 - 0.42 * cloudy) + 0.35 * gold;
  hemi.intensity = 1.52 * (1 - 0.14 * cloudy);
  scene.fog.color.copy(baseFog).lerp(goldFog, gold).lerp(cloudyFog, cloudy);
}

const reflect = reflectionPass(renderer, rider.root, uniforms);
const lowDetail = Math.min(window.innerWidth, window.innerHeight) < 640 || isNativeApp();
const wave = makeWave(seaMaterial(uniforms), lowDetail);
const spray = createSpray(uniforms, lowDetail);
scene.add(spray.system, coast, wave.surface, skyDome(uniforms), rider.root);

let hud, lineup, worldMap;
const audio = createAudio();
function syncTourScore(flush = false) {
  const unlocked = tour.earn(game.score);
  if (flush) tour.save();
  if (unlocked) {
    audio.cue('best');
    haptic('success');
    hud?.showUnlock?.(unlocked);
  }
}

const game = createGame(state, {
  onEvent(evt) {
    if (evt === 'catchReady') { audio.cue('catchReady'); haptic('light'); }
    else if (evt === 'catch') { audio.cue('catch'); haptic('medium'); }
    else if (evt === 'pop') { audio.cue('pop'); haptic('medium'); }
    else if (evt === 'tubeEnter') { audio.cue('tubeEnter'); haptic('light'); }
    else if (evt === 'wipeout') { syncTourScore(true); audio.cue('wipeout'); haptic('heavy'); }
    else if (evt === 'best') { audio.cue('best'); haptic('success'); }
    else if (evt === 'land') haptic('medium');
    else if (evt === 'launch') haptic('light');
    else if (evt === 'start') { tour.save(); tour.resetRide(); haptic('light'); }
    else if (evt === 'exit') { syncTourScore(true); }
  },
});

const views = [
  [6.35, 1.18, 3.27, 0, 1.75, 0.64, 43],
  [4.15, 1.11, 1.36, 0, 1.05, 0.16, 50],
  [3.8, 1.48, 6.7, 0, 1.64, 0.67, 44],
  [15.6, 7.9, 0.24, -2, 1.4, 5.85, 45],
  [2.4, 1.18, 4.3, 0, 0.84, 0.12, 32],
];
let custom = null;
const aimVec = new THREE.Vector3();

function render() {
  if (state.mapping && worldMap) {
    worldMap.draw(0);
    audio.update({ size: state.size, standard: state.standard, phase: 'watch', paused: true });
    return;
  }
  const { size, view, standard } = state;
  const playing = game.phase !== 'watch';
  uniforms.standard.value = Number(standard);
  rider.root.visible = playing || state.selecting ? true : state.surfer;
  uniforms.sprayAmount.value = state.spray;
  spray.system.visible = state.spray > 0;

  const p = playing ? game.getPose() : ride(t, size, standard);
  const yaw = p.yaw;
  const paddleFactor = playing ? 1 - THREE.MathUtils.smoothstep(p.pop, 0.15, 0.58) : 0;

  uniforms.airborne.value = p.airHeight || 0;
  uniforms.paddle.value = paddleFactor;
  uniforms.time.value = t;
  uniforms.rider.value.set(p.x, p.y, p.z);
  uniforms.boardYaw.value = yaw;
  wave.update(t, size, standard);
  uniforms.pixels.value = canvas.height * 0.5;

  if (spray.system.visible) {
    spray.update(t, size, rider.root.visible, standard, playing ? game : null);
  }

  rider.root.position.set(p.x, p.y - 0.016, p.z);
  rider.root.rotation.set(p.roll, yaw + (p.rotation || 0), p.pitch + 0.035 + 0.009 * Math.sin(t * 8.2), 'YZX');
  if (playing && p.pop < 1) {
    rider.takeoff(t, p.stroke, p.pop, p.effort);
  } else {
    const wipeout = playing && game.phase === 'miss' ? Math.min(1, missElapsed * 1.6) : 0;
    rider.update(t, p.compression, p.turn, p.roll, wipeout);
  }

  if(camera.view?.enabled)camera.clearViewOffset();
  if(state.selecting){
    const vertical=camera.aspect<=1;
    const w=innerWidth,h=innerHeight;
    const compact=!vertical&&h<=500;
    const width=vertical?1:Math.min(1,w/1100);
    const distance=vertical?1.19:compact?1.19:1.04;
    camera.position.set(p.x+(2.32+.19*Math.cos(.42*t))*distance,1.07+p.y*.63,p.z+3.82*distance);
    aimVec.set(p.x+.025,p.y+.62,p.z);
    camera.lookAt(aimVec);
    camera.fov=vertical?Math.min(70,Math.max(41,29/camera.aspect)):compact?38:32;
    const rise=vertical?Math.min(.29,.242*844/h):0;
    camera.setViewOffset(w,h,vertical?0:-w*(.187+.05*(1-width)),rise*h,w,h);
  }else if (playing) {
    const cam = game.cameraTarget(t, lastDt, camera.aspect);
    camera.position.set(cam.pos.x, cam.pos.y, cam.pos.z);
    aimVec.set(cam.aim.x, cam.aim.y, cam.aim.z);
    camera.lookAt(aimVec);
    camera.fov = cam.fov;
  } else {
    const [x, y, z, tx, ty, tz, fov] = custom || views[view];
    const portrait = THREE.MathUtils.smoothstep(1 - camera.aspect, 0, 0.58);
    const follow = view === 4 ? 0.91 : 0.49 + 0.31 * portrait;
    aimVec.set(
      tx + follow * p.x,
      ty + 0.23 * p.y + (size - 1) * (view === 0 ? 1.33 : 0.27),
      tz + (0.15 + 0.42 * portrait) * p.z,
    );
    const az = THREE.MathUtils.clamp(Math.atan2(z - tz, x - tx) + state.orbit, 0.018, 2.85);
    const dist = Math.hypot(x - tx, z - tz);
    const elevation = THREE.MathUtils.clamp(Math.atan2(y - ty, dist) + state.pitch, -0.52, 1.26);
    const reach = Math.hypot(dist, y - ty);
    const d = reach * Math.cos(elevation);
    camera.position.set(
      tx + Math.cos(az) * d + 0.23 * p.x,
      Math.max(0.53, ty + reach * Math.sin(elevation) + 0.044 * Math.sin(t * 2)),
      tz + Math.sin(az) * d + 0.12 * p.z,
    );
    if (camera.position.x < 3.5 && camera.position.y < 5) {
      camera.position.z = Math.max(camera.position.z, 1.09);
    }
    camera.lookAt(aimVec);
    camera.fov = Math.min(95, (fov + portrait * (view === 3 ? 11 : 24) + (size - 1) * 13) * state.zoom);
  }

  camera.updateProjectionMatrix();
  reflect(camera, p);
  renderer.render(scene, camera);

  audio.update({
    size,
    standard,
    phase: game.phase,
    speed: playing ? game.speed : 5.5,
    turn: p.turn || 0,
    inTube: playing ? game.inTube : false,
    paddling: playing ? game.paddling : false,
    effort: playing ? game.effort : 0,
    stroke: playing ? game.stroke : 0,
    paused: state.paused,
  });
}

function resize(shouldRender = true) {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  const pixelBudget = isNativeApp() ? 2000000 : 2600000;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, Math.sqrt(pixelBudget / (w * h))));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  if (shouldRender) render();
}
addEventListener('resize', () => resize(true));
addEventListener('orientationchange', () => setTimeout(() => resize(true), 80));

canvas.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  state.paused = true;
}, false);
canvas.addEventListener('webglcontextrestored', () => {
  state.paused = false;
  resize();
}, false);

let rideFromLineup = false;
let mapFromLineup = false;
let mapWasPaused = false;
applyBreak(breaks[tour.home], { keepStandard: params.has('standard') });

const ui = controls(canvas, state, render, () => game.phase === 'watch' && !state.selecting && !state.mapping && !(hud?.hasOpenModal?.()));

worldMap = createWorldMap(renderer, uniforms.weather.value, tour, {
  onOpen() {
    state.mapping = true;
    mapWasPaused = state.paused;
    hud?.closeModals?.();
    ui.clearPointers();
    ui.menu();
    audio.update({ size: state.size, standard: state.standard, phase: 'watch', paused: true });
  },
  onClose() {
    state.mapping = false;
    state.paused = mapWasPaused;
    if (mapFromLineup) {
      mapFromLineup = false;
      lineup.open();
    }
    hud.refresh();
    ui.refresh();
    render();
  },
  onDepart() {
    audio.cue('depart');
    haptic('light');
  },
  onArrive(spot) {
    state.mapping = false;
    state.paused = false;
    mapFromLineup = false;
    applyBreak(spot);
    audio.cue('arrive');
    haptic('medium');
    hud.refresh();
    lineup.refresh();
    ui.refresh();
    render();
  },
});

function openWorldMap(fromLineup = false) {
  mapFromLineup = fromLineup;
  worldMap.open();
  // Keep globe animation smooth on user interaction even if watch wave was paused.
  state.paused = false;
}

hud = mountHUD(state, game, render, {
  audio,
  canvas,
  getTime: () => t,
  getSpot: () => breaks[tour.home],
  onStartControl: () => {
    ui.clearPointers();
    ui.menu();
  },
  onExitControl: () => {
    ui.refresh();
    if (rideFromLineup) lineup.open();
    rideFromLineup = false;
  },
  onOpenModal: () => ui.clearPointers(),
  onChoose: () => {ui.menu();ui.clearPointers();lineup.open();},
  onMap: () => openWorldMap(false),
});

lineup = createLineup(state,game,{
  render,
  apply:(r,b)=>rider.setStyle(r,b),
  getSpot: () => breaks[tour.home],
  openWatch:()=>{hud.refresh();ui.refresh()},
  openMap:()=>openWorldMap(true),
  start:()=>{
    rideFromLineup = true;
    document.getElementById('ride').click();
  },
});

// Gently unlock procedural surf audio on first user gesture (respects mute setting).
const unlockOnce = () => audio.unlock();
addEventListener('pointerdown', unlockOnce, { passive: true });
addEventListener('keydown', unlockOnce, { passive: true });

// Pause/resume cleanly when the tab or native app moves to background.
document.addEventListener('visibilitychange', () => {
  audio.setBackgrounded(document.hidden);
  if (document.hidden) {
    hud.releaseAll();
    ui.clearPointers();
    worldMap.clearPointers();
  }
});
addEventListener('focus', () => {
  if (!document.hidden) audio.setBackgrounded(false);
});
addEventListener('pageshow', () => {
  if (!document.hidden) audio.setBackgrounded(false);
});

initNative({
  onPause() {
    audio.setBackgrounded(true);
    hud.releaseAll();
    ui.clearPointers();
    worldMap.clearPointers();
  },
  onResume() {
    audio.setBackgrounded(false);
    last = undefined;
    resize();
  },
  onBack() {
    if (state.mapping) return worldMap.handleBack();
    if (state.selecting) {document.getElementById('watchOnly').click();return true;}
    if (hud.hasOpenModal()) {
      hud.closeModals();
      return true;
    }
    if (ui.hasOpenMenu()) {
      ui.menu();
      return true;
    }
    if (game.phase !== 'watch') {
      document.getElementById('exitRide').click();
      return true;
    }
    return false;
  },
});

let last;
function stepSimulation(dt) {
  const playing = game.phase !== 'watch';
  const rate = playing ? 1 : state.selecting ? .42 : state.speed;
  const delta = dt * rate;
  t += delta;
  lastDt = delta;
  if (playing) {
    const count=Math.max(1,Math.ceil(delta/.02));
    for(let i=1;i<=count;i++)game.step(t-delta+delta*i/count,delta/count);
    syncTourScore(false);
    missElapsed = game.phase === 'miss' ? Math.min(2, missElapsed + delta) : 0;
    hud.refresh();
  } else {
    missElapsed = 0;
  }
  render();
}

function loop(now) {
  if (loaded && last && !state.paused && !document.hidden) {
    const dt = Math.min(0.075, (now - last) * 0.001);
    if (state.mapping) worldMap.step(dt);
    else stepSimulation(dt);
  }
  last = now;
  requestAnimationFrame(loop);
}

// Deterministic stepping for automated QA & physics verification.
window.advanceTime = ms => {
  const total = Math.max(0, Number(ms) || 0) * 0.001;
  const steps = Math.max(1, Math.ceil(total / 0.02));
  const dt = total / steps;
  if (state.mapping) {
    for (let i = 0; i < steps; i++) {
      if (!state.mapping) break;
      worldMap.step(dt);
    }
    return;
  }
  for (let i = 0; i < steps; i++) {
    t += dt;
    lastDt = dt;
    if (game.phase !== 'watch') {
      game.step(t, dt);
      game.cameraTarget(t,dt,camera.aspect);
      syncTourScore(false);
      missElapsed = game.phase === 'miss' ? Math.min(2, missElapsed + dt) : 0;
    } else {
      missElapsed = 0;
    }
  }
  hud.refresh();
  render();
};

window.render_game_to_text = () => JSON.stringify({
  time: t,
  ...state,
  breakName: breaks[tour.home].name,
  coordinates: 'metres Y up, X along wave, Z towards shore',
  board: game.phase !== 'watch' ? game.getPose() : (state.surfer ? ride(t, state.size, state.standard) : null),
  game: game.snapshot(),
  tour: { home: tour.home, points: tour.points, count: tour.count, nav: tour.nav },
  map: worldMap.snapshot(),
  triangles: renderer.info.render.triangles,
  draws: renderer.info.render.calls,
});

window.preview = (T, V = 0) => {
  rideFromLineup = false;
  mapFromLineup = false;
  worldMap.close(false);
  state.mapping = false;
  lineup.close();
  t = T;
  custom = Array.isArray(V) ? V : null;
  state.view = custom ? 0 : V;
  state.paused = true;
  if (game.phase !== 'watch') {
    game.exit();
    hud.refresh();
  }
  ui.refresh();
  render();
};

window.model = { scene, wave, spray, rider, coast, uniforms, renderer, camera, state, game, audio, tour, worldMap };

finishLoading = () => {
  if (loaded) return;
  loaded = true;
  render();
  const loadingEl = document.getElementById('loading');
  if (loadingEl) loadingEl.hidden = true;
  hideSplash();
};

readyToFinish = true;
THREE.DefaultLoadingManager.onLoad = finishLoading;
// Safety fallback in case a texture load event is missed.
setTimeout(finishLoading, 2400);

// Register offline PWA service worker strictly on HTTP(S) web origins.
if (
  'serviceWorker' in navigator
  && !isNativeApp()
  && (location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost')
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

resize(false);
if (params.has('map')) worldMap.open();
if (texturesLoaded >= TOTAL_TEXTURES) finishLoading();
requestAnimationFrame(loop);
}

boot();
