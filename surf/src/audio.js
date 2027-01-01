// Procedural Web Audio soundscape: ocean surf, hollow barrel resonance,
// board rail spray, paddle splashes, and tactile phase cues.
// Uses a single lazy AudioContext unlocked on first user gesture and
// suspended automatically when the app moves to the background.
const STORAGE_KEY = 'breakwater.muted.v1';

function readMuted() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeMuted(muted) {
  try {
    localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // Storage unavailable in restricted private browsing modes.
  }
}

export function createAudio() {
  let ctx = null;
  let master = null;
  let oceanGain = null;
  let oceanFilter = null;
  let sprayGain = null;
  let sprayFilter = null;
  let tubeGain = null;
  let noiseBuffer = null;
  let muted = readMuted();
  let lastStrokeHalf = -1;
  let backgrounded = false;
  let hasStarted = false;
  let lastResumeTry = 0;

  function ensureContext() {
    if (ctx) return ctx;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
    ctx.addEventListener?.('statechange', () => {
      if (!ctx) return;
      if (ctx.state === 'running') {
        hasStarted = true;
      } else if (hasStarted && !muted && !backgrounded && (ctx.state === 'suspended' || ctx.state === 'interrupted')) {
        ctx.resume().catch(() => {});
      }
    });
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.72;
    master.connect(ctx.destination);

    // 3-second seamless pink-ish noise loop for ocean rumble and water spray.
    const length = Math.floor(ctx.sampleRate * 3);
    noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.08) * 1.45));
    }

    // Continuous breaking surf bed.
    const oceanSrc = ctx.createBufferSource();
    oceanSrc.buffer = noiseBuffer;
    oceanSrc.loop = true;
    oceanFilter = ctx.createBiquadFilter();
    oceanFilter.type = 'lowpass';
    oceanFilter.frequency.value = 340;
    oceanFilter.Q.value = 0.7;
    oceanGain = ctx.createGain();
    oceanGain.gain.value = 0.16;
    oceanSrc.connect(oceanFilter);
    oceanFilter.connect(oceanGain);
    oceanGain.connect(master);
    oceanSrc.start();

    // High-frequency carving rail spray bed.
    const spraySrc = ctx.createBufferSource();
    spraySrc.buffer = noiseBuffer;
    spraySrc.loop = true;
    sprayFilter = ctx.createBiquadFilter();
    sprayFilter.type = 'bandpass';
    sprayFilter.frequency.value = 1850;
    sprayFilter.Q.value = 0.9;
    sprayGain = ctx.createGain();
    sprayGain.gain.value = 0.0;
    spraySrc.connect(sprayFilter);
    sprayFilter.connect(sprayGain);
    sprayGain.connect(master);
    spraySrc.start();

    // Resonant hollow tube roar layer.
    const tubeSrc = ctx.createBufferSource();
    tubeSrc.buffer = noiseBuffer;
    tubeSrc.loop = true;
    const tubeFilter = ctx.createBiquadFilter();
    tubeFilter.type = 'bandpass';
    tubeFilter.frequency.value = 195;
    tubeFilter.Q.value = 2.8;
    tubeGain = ctx.createGain();
    tubeGain.gain.value = 0.0;
    tubeSrc.connect(tubeFilter);
    tubeFilter.connect(tubeGain);
    tubeGain.connect(master);
    tubeSrc.start();

    return ctx;
  }

  function unlock() {
    if (backgrounded || muted) return;
    const c = ensureContext();
    if (!c) return;
    if (c.state === 'suspended' || c.state === 'interrupted') {
      c.resume().catch(() => {});
    }
  }

  function setMuted(next) {
    muted = !!next;
    writeMuted(muted);
    if (muted) {
      if (master && ctx) {
        master.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      }
      if (ctx && ctx.state === 'running') {
        ctx.suspend().catch(() => {});
      }
    } else {
      unlock();
      if (master && ctx) {
        master.gain.setTargetAtTime(0.72, ctx.currentTime, 0.04);
      }
    }
    return muted;
  }

  function toggleMute() {
    return setMuted(!muted);
  }

  function setBackgrounded(hidden) {
    backgrounded = !!hidden;
    if (!ctx) return;
    if (backgrounded) {
      if (ctx.state === 'running') ctx.suspend().catch(() => {});
    } else if (!muted && (ctx.state === 'suspended' || ctx.state === 'interrupted')) {
      ctx.resume().catch(() => {});
    }
  }

  function burst(freq, q, peakGain, duration) {
    if (muted || backgrounded || !ctx || ctx.state !== 'running' || !noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 0.45), now + duration);
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(now, Math.random() * 1.5, duration + 0.05);
  }

  function chime(freqs, duration = 0.16, peak = 0.09) {
    if (muted || backgrounded || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.055);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.055);
      gain.gain.linearRampToValueAtTime(peak, now + idx * 0.055 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.055 + duration);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + duration + 0.02);
    });
  }

  function cue(name) {
    unlock();
    switch (name) {
      case 'catchReady':
        chime([523.25, 659.25], 0.16, 0.07);
        break;
      case 'catch':
        chime([659.25, 880], 0.18, 0.08);
        burst(950, 1.1, 0.18, 0.28);
        break;
      case 'pop':
        chime([587.33, 880, 1174.66], 0.19, 0.07);
        burst(1400, 1.0, 0.2, 0.24);
        break;
      case 'tubeEnter':
        chime([392, 587.33], 0.22, 0.055);
        break;
      case 'wipeout':
        burst(380, 0.7, 0.42, 0.75);
        burst(1250, 0.9, 0.22, 0.55);
        break;
      case 'best':
        chime([523.25, 659.25, 783.99, 1046.5], 0.22, 0.075);
        break;
      case 'depart':
        chime([440, 554.37, 659.25], 0.2, 0.065);
        burst(760, 0.9, 0.14, 0.34);
        break;
      case 'arrive':
        chime([523.25, 659.25, 783.99], 0.22, 0.07);
        burst(1150, 1.1, 0.15, 0.26);
        break;
      default:
        break;
    }
  }

  function update({ size = 1, standard = false, phase = 'watch', speed = 0, turn = 0, inTube = false, paddling = false, effort = 0, stroke = 0, paused = false }) {
    if (!ctx || muted || backgrounded) return;
    if (ctx.state !== 'running') {
      if (hasStarted && ctx.state === 'interrupted') {
        const ts = performance.now();
        if (ts - lastResumeTry > 500) {
          lastResumeTry = ts;
          ctx.resume().catch(() => {});
        }
      }
      return;
    }
    hasStarted = true;
    const now = ctx.currentTime;
    const active = !paused;
    const baseWave = active ? (standard ? 0.12 : 0.18) * (0.75 + 0.35 * size) : 0.03;
    const targetOcean = phase === 'watch' ? baseWave * 0.75 : baseWave * (inTube ? 1.32 : 1.0);
    const targetFreq = inTube ? 235 : standard ? 320 : 410 + 95 * size;
    oceanGain.gain.setTargetAtTime(targetOcean, now, 0.12);
    oceanFilter.frequency.setTargetAtTime(targetFreq, now, 0.12);

    const carving = active && (phase === 'surf' || phase === 'glide' || phase === 'pop');
    const speedNorm = Math.min(1, Math.max(0, (speed - 2.2) / 6.5));
    const sprayLevel = carving ? (0.04 + 0.16 * speedNorm + 0.14 * Math.abs(turn) * speedNorm) : 0;
    sprayGain.gain.setTargetAtTime(sprayLevel, now, 0.08);
    sprayFilter.frequency.setTargetAtTime(1400 + 1300 * Math.abs(turn) + 500 * speedNorm, now, 0.08);

    tubeGain.gain.setTargetAtTime(active && inTube ? 0.28 : 0, now, 0.14);

    if (active && paddling && effort > 0.25) {
      const half = Math.floor(stroke / Math.PI);
      if (half !== lastStrokeHalf) {
        lastStrokeHalf = half;
        burst(980 + Math.random() * 240, 1.3, 0.11 * effort, 0.19);
      }
    } else {
      lastStrokeHalf = -1;
    }
  }

  return {
    get muted() { return muted; },
    unlock,
    setMuted,
    toggleMute,
    setBackgrounded,
    cue,
    update,
  };
}
