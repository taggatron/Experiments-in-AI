// Interactive wave-riding simulation coupled to the parametric wave surface.
// Phases: watch -> paddle -> catch -> glide -> pop -> surf -> miss.
import { ratings } from './gear.js';
import { section, at, impactX, smooth } from './wave.js';

const { sin, cos, sqrt, max, min, abs, exp, atan2, tanh } = Math;
const PEEL_SPEED = 5.5;
const STORAGE_KEY = 'breakwater.records.v1';
const TRAIL_MAX = 96;

function emptyRecords() {
  return {
    barrel: { score: 0, distance: 0, tubeTime: 0, topSpeed: 0 },
    standard: { score: 0, distance: 0, tubeTime: 0, topSpeed: 0 },
  };
}

function loadRecords() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyRecords();
    const parsed = JSON.parse(raw);
    const base = emptyRecords();
    for (const mode of ['barrel', 'standard']) {
      if (parsed?.[mode]) {
        base[mode].score = Number(parsed[mode].score) || 0;
        base[mode].distance = Number(parsed[mode].distance) || 0;
        base[mode].tubeTime = Number(parsed[mode].tubeTime) || 0;
        base[mode].topSpeed = Number(parsed[mode].topSpeed) || 0;
      }
    }
    return base;
  } catch {
    return emptyRecords();
  }
}

function saveRecords(records) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

export function createGame(state, { onEvent } = {}) {
  const records = loadRecords();
  const pt = {};
  const ptA = {};
  const ptB = {};

  // Pre-allocated ring buffer for trailing spray & rail wake reconstruction.
  const trail = Array.from({ length: TRAIL_MAX }, () => ({
    t: 0, x: 0, y: 0, z: 0, roll: 0, pitch: 0, yaw: 0,
    turn: 0, compression: 0.5, pop: 1, effort: 0, stroke: 0,
  }));
  let trailHead = 0;
  let trailLen = 0;
  const sampleOut = {
    x: 0, y: 0, z: 0, roll: 0, pitch: 0, yaw: 0,
    turn: 0, compression: 0.5, pop: 1, effort: 0, stroke: 0,
  };

  let simT = 0;
  let phase = 'watch';
  let reason = '';
  let x = 4.2;
  let s = 0.72;
  let y = 0.6;
  let z = 0;
  let vs = 0;
  let speed = 0;
  let roll = 0.25;
  let pitch = 0;
  let yaw = 0;
  let turn = 0;
  let compression = 0.5;
  let power = 0;
  let windowFrac = 1;
  let windowDuration = 1.9;
  let paddleTimer = 0;
  let pop = 0;
  let effort = 0;
  let stroke = 0;
  let steerInput = 0;
  let actionHeld = false;

  // Ride telemetry & scoring
  let distance = 0;
  let topSpeed = 0;
  let tubeTime = 0;
  let currentTubeStreak = 0;
  let inTube = false;
  let score = 0;
  let combo = 1;
  let isNewBest = false;
  let stallTimer = 0;
  let flatsTimer = 0;
  let wipeoutProgress = 0;
  let lastCarveSign = 0;
  let lastCarveTime = -10;
  let pumpBoost = 0;
  let camMode = 0; // 0: Pocket, 1: Tube, 2: Line
  let camInit = false;
  const camPos = { x: 6.35, y: 1.18, z: 3.27 };
  const camAim = { x: 0, y: 1.5, z: 0.5 };
  let camFov = 46;

  let gear = ratings(state.riderId, state.boardId);
  let move = '', moveAge = 0, duration = 0, entryS = 0, entryYaw = 0, entryBank = 0;
  let airHeight = 0, launchHeight = 0, apex = 0, landing = 0, cutback = 0;
  let rotation = 0, spinFrom = -1, trickLabel = '', labelUntil = 0;
  let landed = 0, cutbacks = 0, cooldown = 0;
  const tau = 2 * Math.PI;
  const blend = (a,b,u) => a+(b-a)*u;

  function clearTricks(){
    move = trickLabel = '';
    moveAge = duration = airHeight = apex = landing = cutback = rotation = landed = cutbacks = 0;
    cooldown = labelUntil = launchHeight = 0;
    spinFrom = -1;
    gear = ratings(state.riderId, state.boardId);
  }
  function beginMove(name, seconds) {
    move = name;
    entryS = s;
    entryYaw = yaw;
    entryBank = roll;
    duration = seconds;
    moveAge = 0;
    inTube = false;
    currentTubeStreak = 0;
    vs = 0;
  }
  function trick(kind = 'air') {
    if (phase !== 'surf') return false;
    if (move === 'approach' && kind === 'air' && spinFrom < 0) {
      spinFrom = 0;
      return true;
    }
    if (move === 'air' && kind === 'air' && moveAge < duration * .57 && spinFrom < 0) {
      spinFrom = moveAge / duration;
      return true;
    }
    if (move || cooldown > 0 || (kind !== 'air' && kind !== 'cutback')) return false;
    if (s < (state.standard ? .25 : .05) || speed < 3.45) {
      trickLabel = 'Climb the face first';
      labelUntil = simT + 1.1;
      return false;
    }
    const high = state.standard ? 1.97 : .88;
    const approach = min(1.18, max(.32,(high-s)/(state.standard?1.57:.81)));
    if (kind === 'air') {
      beginMove('approach', approach);
      spinFrom = -1;
      apex = 0;
    } else {
      beginMove('cutback', gear.cutTime);
    }
    return true;
  }
  function reward(name,points){
    const bonus = Math.round(points * min(3,combo));
    score += bonus;
    trickLabel = name + '  +' + bonus;
    labelUntil = simT + 1.45;
    cooldown = simT + .28;
    move = '';
    moveAge = 0;
    vs = 0;
    cutback = rotation = airHeight = 0;
    onEvent?.('land');
  }
  // Trace a loaded turn on the mesh, then integrate a ballistic flight.
  // The flight meets the lower face at the end of its arc. Spin is applied
  // separately so the bank, rail wake and camera never inherit a full turn.
  function stepMove(t,h,std){
    moveAge = min(duration,moveAge+h);
    const u = moveAge/duration, f = smooth(0,1,u);
    const high = std ? 1.97 : .88;
    const low = std ? .76 : .395;
    if(move==='approach'){
      s = blend(entryS,high,u*(1.33-.33*u));
      yaw = blend(entryYaw,.45,smooth(0,.58,u));
      speed = max(4,speed-h*.38);
      x += (std?.37:2.2)*h;
      turn = blend(turn,.77,1-exp(-8*h));
      compression = .62+.33*sin(Math.PI*u)-.27*f;
      pitch = blend(pitch,.39,1-exp(-9*h));
      roll = blend(roll,.49,1-exp(-8*h));
      if(u>=1){
        launchHeight=sampleSurface(t).y;
        const drive=min(1.18,max(.79,speed/5.5));
        apex=gear.lift*drive*sqrt(state.size);
        const drop=max(0,launchHeight-at(section(x,t,state.size,std),low).y);
        const up=sqrt(2*9.81*apex);
        beginMove('air',(up+sqrt(up*up+2*9.81*drop))/9.81);
        onEvent?.('launch');
      }
    }else if(move==='air'){
      const across=sin(Math.PI*u);
      s=blend(entryS,low,f);
      x+=(speed-PEEL_SPEED+.62)*h;
      const surface=sampleSurface(t);
      const takeoff=sqrt(2*9.81*apex);
      const ballistic=launchHeight+takeoff*moveAge-4.905*moveAge*moveAge;
      const landBlend=smooth(.72,1,u);
      airHeight=max(0,ballistic-surface.y)*(1-landBlend)+landBlend*(1-u)*duration*3.7;
      yaw=blend(entryYaw,-.18,f)+steerInput*.19*across;
      pitch=.39*(1-f)-.22*f-.18*across;
      roll=blend(entryBank,.27,f)-(.44+.27*steerInput)*across;
      compression=.37+.57*across+.42*smooth(.74,1,u);
      turn=.55*cos(Math.PI*u);
      if(spinFrom>=0)rotation=tau*smooth(spinFrom,1,u);
      if(u>=1){
        landing=1;
        landed++;
        reward(spinFrom>=0?'Air 360':'Straight air', (spinFrom>=0?440:185)+apex*78);
      }
    }else if(move==='cutback'){
      // Tight roundhouse. At peak yaw the board heads back towards
      // white water. Roll through the opposite rail for re-entry.
      const arc=sin(Math.PI*u),load=arc*arc;
      cutback=load;
      const top=std?1.46:.70;
      s=blend(entryS,low,f)+(top-(entryS+low)*.5)*load;
      yaw=entryYaw*(1-f)+2.47*load-.43*sin(tau*u);
      const drive=speed*cos(yaw);
      x+=(drive-PEEL_SPEED)*.44*h;
      const contact=sampleSurface(t);
      roll=blend(entryBank,contact.bank*cos(yaw),smooth(0,.26,u))+.32*load;
      pitch=.15*sin(tau*u)+.06*load;
      turn=-.92*sin(tau*u);
      compression=.47+.45*arc;
      speed+=(5.38+1.36*f-.67*load-speed)*(1-exp(-3*h));
      if(u>=1){
        cutbacks++;
        pumpBoost=.85;
        reward('Roundhouse cutback',215+gear.handling*11);
      }
    }
    distance+=speed*h;
    topSpeed=max(topSpeed,speed);
  }

  function modeKey() {
    return state.standard ? 'standard' : 'barrel';
  }

  function recordSample(t) {
    trailHead = (trailHead + 1) % TRAIL_MAX;
    if (trailLen < TRAIL_MAX) trailLen++;
    const slot = trail[trailHead];
    slot.t = t;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.roll = roll;
    slot.pitch = pitch;
    slot.yaw = yaw;
    slot.turn = turn;
    slot.compression = compression;
    slot.pop = pop;
    slot.effort = effort;
    slot.stroke = stroke;
    slot.airHeight = airHeight;
    slot.landing = landing;
    slot.cutback = cutback;
  }

  function resetTrail(t) {
    trailHead = 0;
    trailLen = 0;
    for (let i = 30; i >= 0; i--) {
      recordSample(t - i * 0.028);
    }
  }

  function sampleSurface(t) {
    const std = !!state.standard;
    const S = section(x, t, state.size, std);
    at(S, s, pt);
    at(S, s - 0.02, ptA);
    at(S, s + 0.02, ptB);
    const bank = atan2(ptB.y - ptA.y, ptA.z - ptB.z);
    return { S, y: pt.y, z: pt.z, bank };
  }

  function commitRecord() {
    const key = modeKey();
    const rec = records[key];
    const finalScore = Math.round(score);
    let improved = false;
    if (finalScore > rec.score && distance >= 5) {
      rec.score = finalScore;
      improved = true;
    }
    if (distance > rec.distance) rec.distance = Math.floor(distance);
    if (tubeTime > rec.tubeTime) rec.tubeTime = Number(tubeTime.toFixed(1));
    if (topSpeed > rec.topSpeed) rec.topSpeed = Number(topSpeed.toFixed(2));
    isNewBest = improved;
    saveRecords(records);
    if (improved) onEvent?.('best');
  }

  function fail(msg) {
    if (phase === 'miss') return;
    phase = 'miss';
    reason = msg;
    inTube = false;
    currentTubeStreak = 0;
    wipeoutProgress = 0;
    steerInput = 0;
    commitRecord();
    onEvent?.('wipeout');
  }

  function start(t = simT, { holdAction = false } = {}) {
    const std = !!state.standard;
    simT = t;
    state.paused = false;
    state.orbit = 0;
    state.pitch = 0;
    state.zoom = 1;

    clearTricks();
    phase = 'paddle';
    reason = '';
    x = std ? 3.8 : 4.2;
    s = .075;
    vs = 0;
    speed = std ? 2.2 : 2.35;
    power = 0;
    windowFrac = 1;
    windowDuration = std ? 2.4 : 1.95;
    paddleTimer = 0;
    pop = 0;
    effort = 0;
    stroke = 0;
    steerInput = 0;
    actionHeld = !!holdAction;

    distance = 0;
    topSpeed = 0;
    tubeTime = 0;
    currentTubeStreak = 0;
    inTube = false;
    score = 0;
    combo = 1;
    isNewBest = false;
    stallTimer = 0;
    flatsTimer = 0;
    wipeoutProgress = 0;
    lastCarveSign = 0;
    lastCarveTime = -Infinity;
    pumpBoost = 0;
    camInit = false;

    const surf = sampleSurface(t);
    y = surf.y + 0.014;
    z = surf.z;
    roll = min(0.75, max(-0.15, surf.bank * 0.75));
    pitch = -.025;
    yaw = -1.21;
    turn = 0;
    compression = 0.75;
    resetTrail(t);
    onEvent?.('start');
  }

  function exit() {
    clearTricks();
    phase = 'watch';
    reason = '';
    inTube = false;
    actionHeld = false;
    steerInput = 0;
    camInit = false;
    onEvent?.('exit');
  }

  function setWave(isStandard, t = simT) {
    state.standard = !!isStandard;
    if (phase !== 'watch') start(t);
  }

  function cycleCamera() {
    camMode = (camMode + 1) % 3;
    return camMode;
  }

  function action(held) {
    const wasHeld = actionHeld;
    actionHeld = !!held;
    if (!actionHeld || wasHeld) return;

    // Fresh rising edge only — prevents a held paddle from firing catch/pop.
    if (phase === 'catch') {
      const bonus = 0.4 + 0.6 * windowFrac;
      score += Math.round(120 * bonus);
      speed = max(speed, (state.standard ? 5.1 : 5.45) + 0.85 * bonus);
      phase = 'glide';
      windowDuration = state.standard ? 2.2 : 1.8;
      windowFrac = 1;
      onEvent?.('catch');
    } else if (phase === 'glide') {
      const bonus = 0.4 + 0.6 * windowFrac;
      score += Math.round(180 * bonus);
      speed += 0.75 * bonus;
      phase = 'pop';
      pop = 0;
      onEvent?.('pop');
    } else if (phase === 'miss') {
      start(simT, { holdAction: true });
    }
  }

  function steer(d) {
    steerInput = max(-1, min(1, Number(d) || 0));
  }

  function step(t, dt) {
    simT = t;
    if (phase === 'watch') return null;

    const h = min(0.05, max(0.0001, dt));
    const std = !!state.standard;
    const waveScale = state.size;
    const powerScale = sqrt(waveScale);
    const imp = impactX(t, waveScale);
    if(cooldown && cooldown <= t) cooldown=0;
    landing=max(0,landing-h/.42);
    const inMove=phase==='surf' && !!move;

    if (phase === 'paddle') {
      paddleTimer += h;
      const targetEffort = actionHeld ? 1 : 0;
      effort += (targetEffort - effort) * (1 - exp(-8.5 * h));
      stroke += (1.1 + 5.1 * effort) * h;

      if (actionHeld) {
        power = min(1, power + (std ? 0.46 : 0.45) * h);
        speed += ((std ? 4.9 : 5.25) - speed) * (1 - exp(-2.4 * h));
      } else {
        power = max(0, power - 0.14 * h);
        speed += (1.9 - speed) * (1 - exp(-1.6 * h));
      }

      // Wave draws closer while paddling into the takeoff zone.
      const targetX = std ? 2.1 : 2.35;
      x += (targetX - x) * (0.42 + 0.48 * power) * h + (actionHeld ? -0.15 : 0.45) * h;
      const targetS = .12+(std ? 1.38 : .87) * power;
      s += (targetS - s) * (1 - exp(-2.6 * h));
      vs = 0;
      pop = 0;
      turn *= exp(-5 * h);
      yaw = -1.21+.65*power;
      pitch = -0.04 - 0.08 * power;

      const paddleLimit = std ? 5.6 : 4.9;
      if (power >= 0.65) {
        phase = 'catch';
        windowDuration = std ? 2.4 : 1.95;
        windowFrac = 1;
        onEvent?.('catchReady');
      } else if (paddleTimer >= paddleLimit) {
        fail('The wave rolled under you — hold Paddle earlier');
      }
    } else if (phase === 'catch') {
      windowFrac = max(0, windowFrac - h / windowDuration);
      effort += (0.35 - effort) * (1 - exp(-6 * h));
      stroke += 3.2 * h;
      speed += ((std ? 5.1 : 5.4) - speed) * (1 - exp(-2.2 * h));
      const targetX = std ? 1.65 : 1.85;
      x += (targetX - x) * (1 - exp(-2.1 * h));
      const targetS = std ? 1.27 : 0.69;
      s += (targetS - s) * (1 - exp(-2.4 * h));
      yaw += (-.45-yaw) * (1 - exp(-4*h));
      pitch = -0.14;
      pop = 0;

      if (windowFrac <= 0) {
        fail('Missed the catch — release and tap in time');
      }
    } else if (phase === 'glide') {
      windowFrac = max(0, windowFrac - h / windowDuration);
      effort *= exp(-8 * h);
      stroke += 0.9 * h;
      // Dropping down the face builds crisp acceleration.
      const dropSpeed = (std ? 6.15 : 6.45) * powerScale;
      speed += (dropSpeed - speed) * (1 - exp(-2.3 * h));
      const targetS = std ? 0.92 : 0.46;
      const prevS = s;
      s += (targetS - s) * (1 - exp(-2.1 * h));
      vs = (s - prevS) / h;
      const targetX = std ? 1.15 : 1.15;
      x += (targetX - x) * (1 - exp(-2.2 * h));
      distance += speed * h;
      topSpeed = max(topSpeed, speed);
      score += speed * 4.5 * h;
      yaw += (-.25-yaw) * (1 - exp(-4*h));
      pitch = -0.22;
      pop = 0;

      if (windowFrac <= 0) {
        fail('Too late to pop up — nose dived into the trough');
      }
    } else if (phase === 'pop') {
      effort *= exp(-12 * h);
      pop = min(1, pop + h / 0.63);
      const cruise = (std ? 5.75 : 5.65) * powerScale;
      speed += (cruise - speed) * (1 - exp(-2.4 * h));
      const targetS = std ? 0.94 : 0.50;
      const prevS = s;
      s += (targetS - s) * (1 - exp(-3.0 * h));
      vs = (s - prevS) / h;
      x += ((speed - PEEL_SPEED) * 0.35) * h;
      distance += speed * h;
      topSpeed = max(topSpeed, speed);
      score += speed * 5.5 * h;
      yaw *= exp(-5 * h);
      pitch = -0.11 * (1 - pop);
      compression = 0.84 - 0.16 * pop;

      if (pop >= 1) {
        pop = 1;
        phase = 'surf';
      }
    } else if (inMove) {
      stepMove(t,h,std);
    } else if (phase === 'surf') {
      pop = 1;
      effort = 0;

      // Detect rail-to-rail pumping rhythm (carving down then snapping up).
      if (steerInput !== 0 && steerInput !== lastCarveSign) {
        if (lastCarveSign !== 0 && (t - lastCarveTime) < 1.35 && (t - lastCarveTime) > 0.18) {
          pumpBoost = min(1.5, pumpBoost + 0.65);
          score += 35;
        }
        lastCarveSign = steerInput;
        lastCarveTime = t;
      }
      pumpBoost *= exp(-1.7 * h);

      // Steering rate along the cross-section profile coordinate s.
      // Left (-1) = down the face (smaller s, larger z, speed gain to outrun closing lip).
      // Right (+1) = up the face (larger s, smaller z, high-line stall into the barrel).
      const steerGain = (std ? 0.96 : 0.58) * gear.rail;
      const gravityPull = std
        ? (s > 0.78 ? -(s - 0.78) * 0.18 : 0)
        : (s > 0.52 ? -(s - 0.52) * 0.28 : 0);
      const targetVs = steerInput * steerGain + gravityPull;
      vs += (targetVs - vs) * (1 - exp(-gear.response * h));
      s += vs * h;

      // Wave energy varies across the face & along the shoulder.
      // Neutral pocket trim hovers near PEEL_SPEED (5.5 m/s) so you thread the barrel;
      // dropping down the face accelerates past PEEL_SPEED to shoot out the tube;
      // climbing high stalls slightly to tuck deeper into the barrel.
      const faceEnergy = std
        ? smooth(-0.15, 0.55, s) * (1 - 0.35 * smooth(1.65, 2.25, s))
        : smooth(-0.12, 0.30, s) * (1 - 0.25 * smooth(0.85, 1.08, s));
      const shoulderFade = 1 - 0.34 * smooth(2.6, 10.5, x);
      const highLineDrag = std ? 0.45 * smooth(1.2, 2.0, s) : 0.55 * smooth(0.55, 0.95, s);
      const pocketDrive = (std ? 5.65 : 5.68) * powerScale * (0.68 + 0.34 * faceEnergy) * shoulderFade - highLineDrag;

      // Dropping down the face converts potential energy into speed; climbing costs speed.
      const dropAccel = vs < 0 ? (-vs) * (std ? 2.8 : 4.8) * (0.45 + 0.55 * faceEnergy) : (-vs) * (std ? 1.35 : 2.1);
      const targetSpeed = max(1.6, min(10.8, pocketDrive + dropAccel + pumpBoost));
      speed += (targetSpeed - speed) * (1 - exp(-2.6 * h));

      // Board yaw aligns with travel direction across the moving peel frame.
      const slopeScale = std ? 1.55 : 2.35;
      const targetYaw = max(-0.72, min(0.72, atan2(vs * slopeScale, max(2.2, speed))));
      yaw += (targetYaw - yaw) * (1 - exp(-1.25 * gear.response * h));
      turn += (tanh(2.45 * yaw) - turn) * (1 - exp(-9.5 * h));

      // Longitudinal motion relative to the 5.5 m/s peel speed.
      const alongV = speed * cos(yaw * 0.85) - PEEL_SPEED;
      x += alongV * 0.72 * h;

      // Sample current wave geometry for contact, tube detection, and wipeouts.
      const surf = sampleSurface(t);
      const S = surf.S;
      const clearanceFromImpact = x - imp;
      const nowInTube = !std
        && S.roll > 0.55
        && S.lipZ > surf.z + 0.14
        && S.lipY > surf.y + 0.45
        && clearanceFromImpact > 0.35
        && s > 0.16 && s < 0.92;

      if (nowInTube && !inTube) {
        onEvent?.('tubeEnter');
      }
      inTube = nowInTube;
      if (inTube) {
        tubeTime += h;
        currentTubeStreak += h;
        combo = currentTubeStreak > 3.0 ? 4 : 3;
      } else {
        currentTubeStreak = 0;
        combo = abs(turn) > 0.35 ? 2 : 1;
      }

      // Dynamic surfer crouch: tucked low inside the barrel or during loaded carves.
      const targetComp = inTube
        ? 0.86 + 0.08 * sin(t * 2.1)
        : min(0.95, max(0.18, 0.44 + 0.32 * abs(turn) + 0.16 * max(0, -vs) + 0.06 * sin(t * 1.9)));
      compression += (targetComp - compression) * (1 - exp(-6.5 * h));

      distance += speed * h;
      topSpeed = max(topSpeed, speed);
      score += speed * (6.0 * combo) * h + (inTube ? 55 * h : 0);

      // Fair, readable wipeout / end-of-ride checks.
      const maxS = std ? 2.24 : 1.04;
      if (s > maxS) {
        fail(std ? 'Slipped over the back of the wave' : 'Pitched over the falls!');
      } else if (!std && (clearanceFromImpact < 0.22 || (S.impact > 0.58 && surf.z < S.lipZ + 0.25))) {
        fail('Caught by the crashing lip!');
      } else if (std && clearanceFromImpact < -1.45 && S.impact > 0.84) {
        fail('Caught in the whitewater!');
      } else {
        if (s < -0.44 || x > (std ? 14.5 : 13.5)) {
          flatsTimer += h;
          if (flatsTimer > 1.05) {
            fail(x > 12 ? 'Outran the shoulder into flat water' : 'Lost the wave in the flats');
          }
        } else {
          flatsTimer = max(0, flatsTimer - h * 2);
        }

        if (speed < 2.25) {
          stallTimer += h;
          if (stallTimer > 1.15) fail('Lost speed and stalled out');
        } else {
          stallTimer = max(0, stallTimer - h * 2);
        }
      }
    } else if (phase === 'miss') {
      wipeoutProgress = min(1, wipeoutProgress + h * 1.5);
      speed *= exp(-2.6 * h);
      effort *= exp(-8 * h);
      x -= 1.6 * (1 - wipeoutProgress) * h;
      s = max(-0.5, s - 0.35 * (1 - wipeoutProgress) * h);
      yaw *= exp(-3 * h);
      turn *= exp(-4 * h);
    }

    // Recompute final surface contact & orientation after state update.
    const finalSurf = sampleSurface(t);
    const submerge = phase === 'miss' ? 0.14 * wipeoutProgress : 0;
    y = finalSurf.y + 0.012 - submerge + airHeight;
    z = finalSurf.z;

    if(pop<1 && phase!=='miss'){
      const slope = atan2(sin(yaw)*sin(finalSurf.bank),cos(finalSurf.bank));
      pitch = slope*(1-.56*pop) - .014+.019*sin(stroke*2)*effort;
    }
    const heel = (phase === 'surf' ? 0.055 * turn + 0.025 * sin(3 * t) : 0.03 * sin(stroke) * effort);
    const targetRoll = phase === 'miss'
      ? finalSurf.bank + 0.55 * wipeoutProgress
      : min(0.76, max(-0.22, finalSurf.bank * (phase === 'surf' ? 1.0 : .94*cos(yaw)) + heel));
    if(!inMove)roll += (targetRoll - roll) * (1 - exp(-10 * h));

    if (!inMove && phase === 'surf') {
      const targetPitch = max(-.42, min(.40,atan2(sin(yaw)*sin(finalSurf.bank),cos(finalSurf.bank))+.025));
      pitch += (targetPitch - pitch) * (1 - exp(-8.5 * h));
    } else if (phase === 'miss') {
      pitch += (-0.34 - pitch) * (1 - exp(-5 * h));
    }

    recordSample(t);
    return getPose();
  }

  function getPose() {
    return {
      x, y, z, s, roll, pitch, yaw, turn, compression,
      pop, effort, stroke, airHeight, rotation, cutback, landing,
      paddling: phase === 'paddle' || phase === 'catch' || phase === 'glide',
    };
  }

  function sample(ageSeconds) {
    if (trailLen === 0) return getPose();
    const targetT = simT - max(0, ageSeconds);
    // Walk backwards from trailHead to locate bracketing entries.
    let newer = trail[trailHead];
    let older = newer;
    for (let i = 1; i < trailLen; i++) {
      const idx = (trailHead - i + TRAIL_MAX) % TRAIL_MAX;
      const entry = trail[idx];
      if (entry.t <= targetT) {
        older = entry;
        break;
      }
      newer = entry;
      older = entry;
    }
    const span = newer.t - older.t;
    const f = span > 1e-5 ? max(0, min(1, (targetT - older.t) / span)) : 1;
    sampleOut.x = older.x + (newer.x - older.x) * f;
    sampleOut.y = older.y + (newer.y - older.y) * f;
    sampleOut.z = older.z + (newer.z - older.z) * f;
    sampleOut.roll = older.roll + (newer.roll - older.roll) * f;
    sampleOut.pitch = older.pitch + (newer.pitch - older.pitch) * f;
    sampleOut.yaw = older.yaw + (newer.yaw - older.yaw) * f;
    sampleOut.turn = older.turn + (newer.turn - older.turn) * f;
    sampleOut.compression = older.compression + (newer.compression - older.compression) * f;
    sampleOut.pop = older.pop + (newer.pop - older.pop) * f;
    sampleOut.effort = older.effort + (newer.effort - older.effort) * f;
    sampleOut.stroke = older.stroke + (newer.stroke - older.stroke) * f;
    sampleOut.airHeight = older.airHeight + (newer.airHeight - older.airHeight) * f;
    sampleOut.landing = older.landing + (newer.landing - older.landing) * f;
    sampleOut.cutback = older.cutback + (newer.cutback - older.cutback) * f;
    return sampleOut;
  }

  function cameraTarget(t, dt, aspect) {
    const portrait = max(0, min(1, (1 - aspect) / 0.58));
    const std = !!state.standard;
    const scale = state.size;
    let dx, dy, dz, ax, ay, az, fov;

    if (phase === 'paddle' || phase === 'catch') {
      dx = 3.58 + .47 * portrait;
      dy = 1.47 + .31 * portrait;
      dz = 1.44 + .32 * portrait;
      ax = -.15;
      ay = .235;
      az = -.09;
      fov = 43 + 21 * portrait;
    } else if (camMode === 1) {
      // Tube Cam — intimate, low water-level perspective inside the barrel.
      dx = 3.75 + 0.65 * portrait;
      dy = 0.82 + 0.18 * portrait;
      dz = 1.55 + 0.55 * portrait;
      ax = -0.9;
      ay = 0.62;
      az = -0.22;
      fov = 52 + 17 * portrait;
    } else if (camMode === 2) {
      // Line / Aerial view — wider perspective to read oncoming sections.
      dx = 7.4 + 1.1 * portrait;
      dy = 3.55 + 0.65 * portrait;
      dz = 5.2 + 0.8 * portrait;
      ax = -0.6;
      ay = .235;
      az = 0.1;
      fov = 45 + 12 * portrait;
    } else {
      // Pocket (default) — iconic front-3/4 surf framing showing lip + face + surfer.
      dx = (inTube ? 3.98 : 4.46) + .21 * portrait;
      dy = (inTube ? 0.96 : 1.14) + 0.25 * portrait + (scale - 1) * 0.45;
      dz = (inTube ? 2.47 : 3.04) + .27 * portrait;
      ax = -.42;
      ay = (std ? 0.61 : 0.72) + (scale - 1) * 0.35;
      az = -.19;
      fov = (inTube ? 44 : 41) + 16 * portrait + (scale - 1) * 9;
    }

    const anticipate=move==='approach'?sin(moveAge/duration*1.57):move==='air'?1-smooth(.30,.94,moveAge/duration):0;
    const carve=move==='cutback'?Math.sin(Math.PI*moveAge/duration):0;
    dx+=.6*anticipate-.57*carve;
    dz+=.53*anticipate+.47*carve;
    dy+=.48*anticipate+.14*carve;
    fov+=7*anticipate+3*carve;
    ay+=.42*anticipate;
    const tx = x + dx;
    const ty = max(0.62, y + dy + 0.035 * sin(t * 2.1));
    const tz = max(1.12, z + dz);
    const lx = x + ax*(1-.44*portrait);
    const ly = max(0.35, y + ay);
    const lz = z + az;

    if (!camInit) {
      camPos.x = tx; camPos.y = ty; camPos.z = tz;
      camAim.x = lx; camAim.y = ly; camAim.z = lz;
      camFov = fov;
      camInit = true;
    } else {
      const k = 1 - exp(-min(.08,max(0,dt)) * (move?8.6:6.8));
      camPos.x += (tx - camPos.x) * k;
      camPos.y += (ty - camPos.y) * k;
      camPos.z += (tz - camPos.z) * k;
      camAim.x += (lx - camAim.x) * k;
      camAim.y += (ly - camAim.y) * k;
      camAim.z += (lz - camAim.z) * k;
      camFov += (fov - camFov) * k;
    }

    return {
      pos: camPos,
      aim: camAim,
      fov: min(92, camFov * state.zoom),
    };
  }

  return {
    get move(){return move},
    get airHeight(){return airHeight},
    get recovering(){return cooldown > simT},
    get canSpin(){return (move==='approach'||(move==='air' && moveAge<duration*.57)) && spinFrom<0},
    get trickLabel(){
      if(move==='approach') return spinFrom>=0?'360 queued':'Driving up the face';
      if(move==='air') return (spinFrom>=0?'Air 360':'Air')+' · '+airHeight.toFixed(1)+' m';
      if(move==='cutback') return 'Roundhouse cutback';
      return simT<labelUntil?trickLabel:'';
    },
    trick,
    get phase() { return phase; },
    get reason() { return reason; },
    get speed() { return speed; },
    get distance() { return distance; },
    get topSpeed() { return topSpeed; },
    get tubeTime() { return tubeTime; },
    get currentTubeStreak() { return currentTubeStreak; },
    get inTube() { return inTube; },
    get score() { return Math.round(score); },
    get combo() { return combo; },
    get isNewBest() { return isNewBest; },
    get best() { return records[modeKey()]; },
    get allBest() { return records; },
    get power() { return power; },
    get window() { return windowFrac; },
    get pop() { return pop; },
    get effort() { return effort; },
    get stroke() { return stroke; },
    get paddling() { return phase === 'paddle' || phase === 'catch' || phase === 'glide'; },
    get camMode() { return camMode; },
    get x() { return x; },
    get s() { return s; },
    start,
    exit,
    setWave,
    cycleCamera,
    action,
    steer,
    step,
    getPose,
    sample,
    cameraTarget,
    snapshot() {
      return {
        phase,
        reason,
        move, airHeight, apex, landed, cutbacks, rotation, trickLabel:this.trickLabel,
        stats:ratings(state.riderId,state.boardId),
        speed: Number(speed.toFixed(2)),
        distance: Number(distance.toFixed(1)),
        topSpeed: Number(topSpeed.toFixed(2)),
        tubeTime: Number(tubeTime.toFixed(2)),
        inTube,
        score: Math.round(score),
        combo,
        isNewBest,
        power: Number(power.toFixed(3)),
        window: Number(windowFrac.toFixed(3)),
        x: Number(x.toFixed(2)),
        s: Number(s.toFixed(3)),
        pop: Number(pop.toFixed(3)),
        camMode,
        best: records[modeKey()],
      };
    },
  };
}
