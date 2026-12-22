// Procedural Web Audio Sound Engine for Battle of Minas Tirith (100% self-contained, zero external files).
// Synthesizes formant-filtered vocalisations (Trolls, Orcs, Men of Gondor & Rohan, Dwarf, Elf, Wizard,
// Witch-king, Sauron, Balrog, Nazgûl Fellbeasts, Oathbreakers, Mûmakil), weapon-specific steel/cleaver/club
// combat foley, Haradrim war-drums, galloping hooves, siege engines, stereo panning, and spatial ambience
// (Pelennor wind, River Anduin surf, burning homestead crackle, and distant clash murmur).
(function () {
  const AC = window.AudioContext || window.webkitAudioContext
  const S = {
    ctx: null, master: null, sfx: null, voice: null, amb: null, ui: null,
    white: null, pink: null, brown: null, gritCurve: null, warmCurve: null,
    muted: false, vol: .78, cd: new Map(), unlocked: false,
    voices: 0, maxVoices: 30,
    ambNodes: null, ambTick: 0, drumTick: 0, snapTick: 0,
    samples: {}, sampleLoading: {}
  }

  function decodeSample(ctx, fileName) {
    if (!ctx || S.samples[fileName] || S.sampleLoading[fileName]) return
    S.sampleLoading[fileName] = true
    const dataUri = (typeof embeddedAudio !== 'undefined' && embeddedAudio[fileName]) ? embeddedAudio[fileName] : null
    const getBuf = () => {
      if (dataUri) {
        const b64 = dataUri.slice(dataUri.indexOf(',') + 1)
        const bin = atob(b64)
        const bytes = new Uint8Array(bin.length)
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
        return Promise.resolve(bytes.buffer)
      }
      return fetch(fileName).then(r => r.arrayBuffer())
    }
    getBuf()
      .then(buf => ctx.decodeAudioData(buf))
      .then(audioBuf => { S.samples[fileName] = audioBuf; delete S.sampleLoading[fileName] })
      .catch(() => { delete S.sampleLoading[fileName] })
  }

  function playSample(fileName, vol = 0.85, pan = 0, rate = 1.0, dest = null) {
    if (!ready()) return false
    const buf = S.samples[fileName]
    if (!buf) { decodeSample(S.ctx, fileName); return false }
    const ctx = S.ctx
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.playbackRate.value = clamp(rate, 0.72, 1.35)
    const g = ctx.createGain()
    g.gain.value = clamp(vol, 0, 1.5)
    src.connect(g)
    g.connect(outNode(dest || S.voice, pan))
    src.start(ctx.currentTime)
    return true
  }

  function makeCurve(amount, samples = 256) {
    const c = new Float32Array(samples)
    const k = amount * 14 + 1
    const norm = Math.tanh(k)
    for (let i = 0; i < samples; i++) {
      const x = (i / (samples - 1)) * 2 - 1
      c[i] = Math.tanh(x * k) / norm
    }
    return c
  }

  function buildNoiseBuffers(ctx) {
    const len = ctx.sampleRate * 2
    // White noise: metal transients, screams, arrow hiss, sparks, breath
    const wb = ctx.createBuffer(1, len, ctx.sampleRate), wd = wb.getChannelData(0)
    for (let i = 0; i < len; i++) wd[i] = Math.random() * 2 - 1
    // Pink noise (-3 dB/oct): crowd roar, fire, river surf, leather/earth foley
    const pb = ctx.createBuffer(1, len, ctx.sampleRate), pd = pb.getChannelData(0)
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1
      b0 = 0.99886 * b0 + w * 0.0555179
      b1 = 0.99332 * b1 + w * 0.0750759
      b2 = 0.96900 * b2 + w * 0.1538520
      b3 = 0.86650 * b3 + w * 0.3104856
      b4 = 0.55000 * b4 + w * 0.5329522
      b5 = -0.7616 * b5 - w * 0.0168980
      pd[i] = clamp((b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.14, -1, 1)
      b6 = w * 0.115926
    }
    // Brown noise (-6 dB/oct): seismic stomps, thunder, magma, wooden hull groans
    const bb = ctx.createBuffer(1, len, ctx.sampleRate), bd = bb.getChannelData(0)
    let last = 0
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1
      last = (last + 0.04 * w) / 1.04
      bd[i] = clamp(last * 3.1, -1, 1)
    }
    S.white = wb; S.pink = pb; S.brown = bb
  }

  function init() {
    if (S.ctx) return S.ctx
    if (!AC) return null
    try {
      const ctx = new AC()
      S.ctx = ctx
      const comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -16
      comp.knee.value = 18
      comp.ratio.value = 6
      comp.attack.value = 0.004
      comp.release.value = 0.14

      S.warmCurve = makeCurve(0.22)
      S.gritCurve = makeCurve(1.4)
      const sat = ctx.createWaveShaper()
      sat.curve = S.warmCurve

      const master = ctx.createGain(); master.gain.value = S.muted ? 0 : S.vol
      const sfx = ctx.createGain(); sfx.gain.value = .88
      const voice = ctx.createGain(); voice.gain.value = 1.08
      const amb = ctx.createGain(); amb.gain.value = .36
      const ui = ctx.createGain(); ui.gain.value = .48

      sfx.connect(sat); voice.connect(sat); amb.connect(comp); ui.connect(comp)
      sat.connect(comp); comp.connect(master); master.connect(ctx.destination)
      S.master = master; S.sfx = sfx; S.voice = voice; S.amb = amb; S.ui = ui

      buildNoiseBuffers(ctx)

      // Continuous spatialized atmospheric beds modulated gently inside SFX.tick(dt)
      const windSrc = ctx.createBufferSource(); windSrc.buffer = S.pink; windSrc.loop = true
      const windFlt = ctx.createBiquadFilter(); windFlt.type = 'bandpass'; windFlt.frequency.value = 240; windFlt.Q.value = 1.15
      const windGain = ctx.createGain(); windGain.gain.value = .10
      windSrc.connect(windFlt); windFlt.connect(windGain); windGain.connect(amb); windSrc.start()

      const riverSrc = ctx.createBufferSource(); riverSrc.buffer = S.pink; riverSrc.loop = true
      const riverFlt = ctx.createBiquadFilter(); riverFlt.type = 'lowpass'; riverFlt.frequency.value = 520; riverFlt.Q.value = 0.7
      const riverGain = ctx.createGain(); riverGain.gain.value = 0.001
      riverSrc.connect(riverFlt); riverFlt.connect(riverGain); riverGain.connect(amb); riverSrc.start()

      const fireSrc = ctx.createBufferSource(); fireSrc.buffer = S.brown; fireSrc.loop = true
      const fireFlt = ctx.createBiquadFilter(); fireFlt.type = 'bandpass'; fireFlt.frequency.value = 380; fireFlt.Q.value = 0.85
      const fireGain = ctx.createGain(); fireGain.gain.value = 0.001
      fireSrc.connect(fireFlt); fireFlt.connect(fireGain); fireGain.connect(amb); fireSrc.start()

      const battleSrc = ctx.createBufferSource(); battleSrc.buffer = S.pink; battleSrc.loop = true
      const battleFlt = ctx.createBiquadFilter(); battleFlt.type = 'bandpass'; battleFlt.frequency.value = 460; battleFlt.Q.value = 0.9
      const battleGain = ctx.createGain(); battleGain.gain.value = 0.001
      battleSrc.connect(battleFlt); battleFlt.connect(battleGain); battleGain.connect(amb); battleSrc.start()

      S.ambNodes = { windFlt, windGain, riverFlt, riverGain, fireFlt, fireGain, battleFlt, battleGain }
      decodeSample(ctx, 'troll_select.mp3')
      decodeSample(ctx, 'troll_wide.mp3')
      return ctx
    } catch { return null }
  }

  function unlock() {
    const ctx = init()
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {})
    if (ctx && !S.unlocked && ctx.createBufferSource) {
      try {
        const silent = ctx.createBuffer(1, 1, 22050)
        const src = ctx.createBufferSource()
        src.buffer = silent; src.connect(ctx.destination); src.start(0)
      } catch (_) {}
    }
    S.unlocked = true
  }
  for (const ev of ['pointerdown', 'keydown', 'touchstart', 'touchend', 'click']) {
    window.addEventListener(ev, unlock, { passive: true, capture: true })
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && S.ctx && S.ctx.state === 'suspended' && !S.muted) {
      S.ctx.resume().catch(() => {})
    }
  })

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v }
  function rnd(a, b) { return a + Math.random() * (b - a) }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)] }

  function gate(key, ms) {
    const now = performance.now()
    if ((S.cd.get(key) || 0) > now) return false
    S.cd.set(key, now + ms)
    return true
  }

  function spatial(x, y, maxDist = 2600, minGain = 0.04) {
    if (typeof cam === 'undefined' || !Number.isFinite(x)) return { a: 0.85, pan: 0 }
    const dx = x - cam.x
    const dy = Number.isFinite(y) ? (y - cam.y) : 0
    const d = Math.hypot(dx, dy)
    const zoomBoost = (typeof zoom === 'number' && zoom > 0) ? clamp(0.76 + zoom * 0.22, 0.52, 1.05) : 1
    const a = Math.max(minGain, (1 - d / maxDist)) * zoomBoost
    const halfW = Math.max(420, (typeof W === 'number' ? W : 1280) / (2 * Math.max(0.25, typeof s === 'number' ? s : 1)))
    const pan = clamp(dx / halfW, -0.82, 0.82)
    return { a, pan }
  }
  function atten(x, y) { return spatial(x, y).a }

  function reserveVoice(durSec) {
    if (S.voices >= S.maxVoices) return false
    S.voices++
    setTimeout(() => { S.voices = Math.max(0, S.voices - 1) }, Math.max(40, Math.ceil((durSec + 0.06) * 1000)))
    return true
  }

  function outNode(dest, pan) {
    const ctx = S.ctx
    const target = dest || S.sfx
    if (!ctx || !target || !pan || !ctx.createStereoPanner) return target
    const pn = ctx.createStereoPanner()
    pn.pan.value = clamp(pan, -0.85, 0.85)
    pn.connect(target)
    return pn
  }

  function ready() {
    const ctx = S.ctx
    return !!(ctx && !S.muted && ctx.state === 'running')
  }

  function tone(freq, dur, type = 'sine', vol = .2, endFreq = null, dest = null, delay = 0, pan = 0) {
    if (!ready() || vol < 0.002) return
    const ctx = S.ctx
    const now = ctx.currentTime + delay
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(Math.max(20, freq), now)
    if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur)
    g.gain.setValueAtTime(.0001, now)
    g.gain.linearRampToValueAtTime(vol, now + Math.min(.018, dur * .22))
    g.gain.exponentialRampToValueAtTime(.0001, now + dur)
    o.connect(g); g.connect(outNode(dest, pan))
    o.start(now); o.stop(now + dur + .025)
  }

  function noiseBurst(dur, filterFreq, Q, vol = .2, filterType = 'bandpass', delay = 0, pan = 0, bufKind = 'white', endFreq = null, dest = null) {
    if (!ready() || vol < 0.002) return
    const ctx = S.ctx
    const nb = bufKind === 'pink' ? S.pink : bufKind === 'brown' ? S.brown : S.white
    if (!nb) return
    const now = ctx.currentTime + delay
    const src = ctx.createBufferSource(); src.buffer = nb
    // Random offset so rapid bursts never phase-lock or sound identical!
    const offset = Math.random() * Math.max(0.1, nb.duration - dur - 0.1)
    const flt = ctx.createBiquadFilter(); flt.type = filterType
    flt.frequency.setValueAtTime(Math.max(40, filterFreq), now)
    if (endFreq) flt.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur)
    flt.Q.value = Q
    const g = ctx.createGain()
    g.gain.setValueAtTime(.0001, now)
    g.gain.linearRampToValueAtTime(vol, now + Math.min(.014, dur * .25))
    g.gain.exponentialRampToValueAtTime(.0001, now + dur)
    src.connect(flt); flt.connect(g); g.connect(outNode(dest, pan))
    src.start(now, offset, dur + .04)
  }

  // ---- VOCAL TRACT FORMANT SYNTHESIZER ----
  // Generates realistic biological creature & human vocalisations via:
  // detuned glottal oscillators + pitch contour + AM throat rattle/growl + aspiration breath
  // routed through 3 parallel vocal-tract bandpass filters (F1, F2, F3) with vowel sweeps!
  function formantVoice(opts) {
    if (!ready()) return
    const dur = opts.dur || 0.35
    const delay = opts.delay || 0
    const vol = opts.vol ?? 0.22
    if (vol < 0.008 || !reserveVoice(dur + delay)) return

    const ctx = S.ctx
    const now = ctx.currentTime + delay
    const pan = opts.pan || 0
    const dest = outNode(opts.dest || S.voice, pan)

    const env = ctx.createGain()
    const atk = Math.min(opts.atk ?? 0.025, dur * 0.32)
    env.gain.setValueAtTime(0.0001, now)
    env.gain.linearRampToValueAtTime(vol, now + atk)
    if (opts.hold) env.gain.setValueAtTime(vol * 0.92, now + Math.min(dur * 0.65, atk + opts.hold))
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur)

    // Optional soft throat saturation for snarling Orcs, booming Trolls, Balrog & Sauron
    let preBus = env
    if (opts.drive && opts.drive > 0.05) {
      const shaper = ctx.createWaveShaper()
      shaper.curve = opts.drive > 0.7 ? S.gritCurve : S.warmCurve
      const shGain = ctx.createGain()
      shGain.gain.value = 1 + opts.drive * 0.9
      shaper.connect(env)
      shGain.connect(shaper)
      preBus = shGain
    }
    env.connect(dest)

    // Parallel 3-band formant filter bank (F1 chest/vowel, F2 mouth/articulation, F3 presence/grit)
    const f1 = opts.f1 || [500, 420]
    const f2 = opts.f2 || [1250, 980]
    const f3 = opts.f3 || [2550, 2200]
    const qs = opts.q || [4.8, 5.8, 6.2]
    const fg = opts.fg || [1.0, 0.72, 0.34]
    const fMix = ctx.createGain()
    fMix.gain.value = 1

    const bands = [[f1, qs[0], fg[0]], [f2, qs[1], fg[1]], [f3, qs[2], fg[2]]]
    for (let i = 0; i < bands.length; i++) {
      const [[fa, fb], q, gVal] = bands[i]
      if (gVal <= 0.01) continue
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.Q.value = q
      bp.frequency.setValueAtTime(Math.max(70, fa), now)
      bp.frequency.exponentialRampToValueAtTime(Math.max(70, fb || fa), now + dur)
      const bg = ctx.createGain()
      bg.gain.value = gVal
      fMix.connect(bp); bp.connect(bg); bg.connect(preBus)
    }

    // Optional glottal excitation AM throat-growl modulator (gives Trolls & Orcs guttural vocal fry!)
    let exciterDest = fMix
    if (opts.growlFreq && opts.growlDepth > 0) {
      const growlNode = ctx.createGain()
      growlNode.gain.value = 1 - opts.growlDepth * 0.45
      const lfo = ctx.createOscillator()
      const lfoG = ctx.createGain()
      lfo.type = opts.growlType || 'triangle'
      lfo.frequency.setValueAtTime(opts.growlFreq, now)
      lfo.frequency.linearRampToValueAtTime(opts.growlFreq * (opts.growlEndMul || 0.85), now + dur)
      lfoG.gain.value = opts.growlDepth * 0.48
      lfo.connect(lfoG); lfoG.connect(growlNode.gain)
      growlNode.connect(fMix)
      lfo.start(now); lfo.stop(now + dur + 0.04)
      exciterDest = growlNode
    }

    // Dual slightly detuned glottal oscillators (+ optional sub-octave chest oscillator for giants)
    const p0 = Math.max(28, opts.f0 || 120)
    const pMid = opts.fMid ? Math.max(28, opts.fMid) : null
    const pEnd = Math.max(24, opts.fEnd || p0 * 0.82)
    const oscDefs = opts.voices || [{ mul: 1, type: 'sawtooth', gain: 0.58, detune: -6 }, { mul: 1.006, type: 'sawtooth', gain: 0.42, detune: 8 }]
    for (let i = 0; i < oscDefs.length; i++) {
      const od = oscDefs[i]
      const osc = ctx.createOscillator()
      const og = ctx.createGain()
      osc.type = od.type || 'sawtooth'
      osc.detune.value = od.detune || 0
      osc.frequency.setValueAtTime(p0 * od.mul, now)
      if (pMid) osc.frequency.exponentialRampToValueAtTime(pMid * od.mul, now + dur * (opts.midAt || 0.34))
      osc.frequency.exponentialRampToValueAtTime(pEnd * od.mul, now + dur)
      og.gain.value = od.gain
      if (opts.vibFreq && opts.vibCents) {
        const vl = ctx.createOscillator(), vg = ctx.createGain()
        vl.frequency.value = opts.vibFreq
        vg.gain.value = opts.vibCents
        vl.connect(vg); vg.connect(osc.detune)
        vl.start(now); vl.stop(now + dur + 0.04)
      }
      osc.connect(og); og.connect(exciterDest)
      osc.start(now); osc.stop(now + dur + 0.04)
    }

    // Breath/aspiration & throat-rasp noise through the same vocal tract
    const breathAmt = opts.breath ?? 0.32
    if (breathAmt > 0.02) {
      const nb = opts.breathKind === 'white' ? S.white : S.pink
      if (nb) {
        const nSrc = ctx.createBufferSource(); nSrc.buffer = nb
        const nOff = Math.random() * Math.max(0.1, nb.duration - dur - 0.1)
        const ng = ctx.createGain(); ng.gain.value = breathAmt
        nSrc.connect(ng); ng.connect(exciterDest)
        nSrc.start(now, nOff, dur + 0.04)
      }
    }

    // Optional direct sub-chest rumble bypassing formant high-cut (makes Trolls, Balrog & Sauron shake the floor!)
    if (opts.sub && opts.sub > 0.02) {
      const subO = ctx.createOscillator(), subG = ctx.createGain()
      subO.type = 'sine'
      subO.frequency.setValueAtTime(Math.max(24, p0 * 0.5), now)
      subO.frequency.exponentialRampToValueAtTime(Math.max(22, pEnd * 0.45), now + dur)
      subG.gain.value = opts.sub
      subO.connect(subG); subG.connect(env)
      subO.start(now); subO.stop(now + dur + 0.04)
    }
  }

  // Classify unit kind into voice archetype
  function voiceClass(u) {
    const k = typeof u === 'number' ? u : (u?.k ?? -1)
    if (k === 26) return 'troll'
    if (k === 22 || k === 23 || k === 24 || k === 25) return 'orc'
    if (k === 34) return 'gothmog'
    if (k === 16 || k === 17 || k === 18 || k === 19 || k === 20 || k === 33 || k === 42) return 'man'
    if (k === 43) return 'woman'
    if (k === 31) return 'dwarf'
    if (k === 32) return 'elf'
    if (k === 36) return 'wizard'
    if (k === 35) return 'witchking'
    if (k === 39) return 'sauron'
    if (k === 41) return 'balrog'
    if (k === 30) return 'nazgul'
    if (k === 44) return 'dead'
    if (k === 28) return 'mumakil'
    if (k === 21 || k === 27 || k === 29 || k === 38 || k === 45 || k === 46) return 'siege'
    return null
  }

  function speak(cls, kind, a, pan, delay = 0) {
    const j = rnd(0.91, 1.11)
    if (cls === 'troll') {
      if (kind === 'wide') {
        formantVoice({ f0: 66 * j, fMid: 82 * j, fEnd: 38 * j, dur: 0.96, atk: 0.055, hold: 0.42, vol: 0.46 * a, pan, delay,
          f1: [240, 390], f2: [590, 420], f3: [1380, 1080], q: [4.2, 4.8, 5.5], fg: [1.15, 0.82, 0.42],
          growlFreq: 26, growlDepth: 0.88, growlEndMul: 0.72, drive: 0.95, breath: 0.62, sub: 0.65,
          voices: [{ mul: 1, type: 'sawtooth', gain: 0.58 }, { mul: 1.04, type: 'sawtooth', gain: 0.35, detune: 12 }, { mul: 0.5, type: 'triangle', gain: 0.45 }] })
        noiseBurst(0.58, 320, 1.1, 0.28 * a, 'lowpass', delay + 0.04, pan, 'brown', 140)
      } else if (kind === 'death') {
        formantVoice({ f0: 76 * j, fMid: 62 * j, fEnd: 31 * j, dur: 1.18, atk: 0.03, hold: 0.38, vol: 0.42 * a, pan, delay,
          f1: [330, 190], f2: [680, 380], f3: [1420, 820], q: [4.0, 5.0, 5.5], fg: [1.1, 0.7, 0.3],
          growlFreq: 24, growlDepth: 0.9, growlEndMul: 0.55, drive: 0.85, breath: 0.68, sub: 0.58,
          voices: [{ mul: 1, type: 'sawtooth', gain: 0.6 }, { mul: 0.5, type: 'triangle', gain: 0.45 }] })
        noiseBurst(0.42, 160, 0.9, 0.34 * a, 'lowpass', delay + 0.78, pan, 'brown', 70)
      } else if (kind === 'attack' || kind === 'charge') {
        formantVoice({ f0: 62 * j, fMid: 78 * j, fEnd: 48 * j, dur: 0.58, atk: 0.032, vol: 0.38 * a, pan, delay,
          f1: [270, 360], f2: [640, 490], f3: [1480, 1210], q: [4.2, 5.0, 5.8], fg: [1.1, 0.78, 0.38],
          growlFreq: 29, growlDepth: 0.85, drive: 0.88, breath: 0.56, sub: 0.52 })
      } else if (kind === 'hurt') {
        formantVoice({ f0: 74 * j, fMid: 84 * j, fEnd: 52 * j, dur: 0.36, atk: 0.015, vol: 0.32 * a, pan, delay,
          f1: [310, 215], f2: [620, 430], f3: [1320, 1020], q: [4.2, 5.2, 5.5],
          growlFreq: 31, growlDepth: 0.78, drive: 0.75, breath: 0.48, sub: 0.38 })
      } else { // select / order / spawn — low suspicious/lumbering troll rumble
        formantVoice({ f0: (kind === 'spawn' ? 58 : 54) * j, fMid: 68 * j, fEnd: 45 * j, dur: kind === 'spawn' ? 0.72 : 0.46, atk: 0.05, vol: 0.34 * a, pan, delay,
          f1: [220, 290], f2: [520, 410], f3: [1220, 1060], q: [4.5, 5.2, 5.8], fg: [1.15, 0.65, 0.3],
          growlFreq: 22, growlDepth: 0.86, drive: 0.72, breath: 0.44, sub: 0.46 })
      }
      return
    }

    if (cls === 'orc' || cls === 'gothmog') {
      const deeper = cls === 'gothmog' ? 0.72 : 1
      const vGain = (cls === 'gothmog' ? 0.40 : 0.33) * a
      if (kind === 'death') {
        formantVoice({ f0: 215 * j * deeper, fMid: 255 * j * deeper, fEnd: 92 * j * deeper, dur: 0.52, atk: 0.012, vol: vGain * 1.15, pan, delay,
          f1: [760, 390], f2: [2080, 1020], f3: [3150, 1850], q: [5.5, 6.2, 6.0], fg: [0.85, 1.0, 0.58],
          growlFreq: 48, growlDepth: 0.84, growlEndMul: 0.55, drive: 1.15, breath: 0.72, breathKind: 'white',
          voices: [{ mul: 1, type: 'sawtooth', gain: 0.6 }, { mul: 1.09, type: 'square', gain: 0.28 }] })
      } else if (kind === 'attack' || kind === 'charge') {
        // Savage snarling Orcish battle bark / shriek ("SKRAAAH!" / "GASH!")
        const high = Math.random() < 0.45 && cls !== 'gothmog'
        formantVoice({ f0: (high ? 210 : 148) * j * deeper, fMid: (high ? 268 : 185) * j * deeper, fEnd: (high ? 132 : 108) * j * deeper, dur: high ? 0.36 : 0.28, atk: 0.014, vol: vGain * 1.05, pan, delay,
          f1: [740, 520], f2: [1880, 1340], f3: [3050, 2380], q: [5.2, 6.0, 6.4], fg: [0.92, 0.96, 0.55],
          growlFreq: 52, growlDepth: 0.88, drive: 1.25, breath: 0.65, breathKind: 'white',
          voices: [{ mul: 1, type: 'sawtooth', gain: 0.6 }, { mul: 1.07, type: 'sawtooth', gain: 0.35 }] })
      } else if (kind === 'hurt') {
        formantVoice({ f0: 195 * j * deeper, fMid: 225 * j * deeper, fEnd: 112 * j * deeper, dur: 0.19, atk: 0.008, vol: vGain * 0.9, pan, delay,
          f1: [690, 440], f2: [1760, 1180], f3: [2900, 2200], q: [5.5, 6.0, 6.0],
          growlFreq: 56, growlDepth: 0.82, drive: 1.1, breath: 0.62, breathKind: 'white' })
      } else { // select / order / spawn — gritty barking grunt
        formantVoice({ f0: (kind === 'order' ? 162 : 142) * j * deeper, fMid: 188 * j * deeper, fEnd: 108 * j * deeper, dur: kind === 'order' ? 0.24 : 0.19, atk: 0.014, vol: vGain * 0.95, pan, delay,
          f1: [580, 440], f2: [1480, 1080], f3: [2720, 2150], q: [5.0, 5.8, 6.2],
          growlFreq: 44, growlDepth: 0.85, drive: 1.05, breath: 0.58 })
      }
      return
    }

    if (cls === 'man' || cls === 'woman') {
      const fMul = cls === 'woman' ? 1.82 : 1.0
      const fScale = cls === 'woman' ? 1.24 : 1.0
      const vGain = 0.27 * a
      if (kind === 'death') {
        formantVoice({ f0: 158 * j * fMul, fMid: 132 * j * fMul, fEnd: 78 * j * fMul, dur: 0.54, atk: 0.018, vol: vGain, pan, delay,
          f1: [560 * fScale, 340 * fScale], f2: [1280 * fScale, 860 * fScale], f3: [2550, 2150], q: [4.8, 5.5, 6.0],
          growlFreq: 20, growlDepth: 0.34, drive: 0.24, breath: 0.52 })
      } else if (kind === 'charge' || kind === 'attack') {
        // Bold heroic human war-cry ("RAH!" / "FORTH!" vowel glide!)
        const style = Math.floor(Math.random() * 2)
        formantVoice({ f0: (style ? 152 : 138) * j * fMul, fMid: (style ? 215 : 192) * j * fMul, fEnd: (style ? 136 : 124) * j * fMul,
          dur: kind === 'charge' ? 0.58 : 0.32, atk: 0.022, hold: kind === 'charge' ? 0.24 : 0.08, vol: vGain * (kind === 'charge' ? 1.15 : 0.95), pan, delay,
          f1: style ? [740 * fScale, 520 * fScale] : [680 * fScale, 460 * fScale],
          f2: style ? [1260 * fScale, 920 * fScale] : [1620 * fScale, 1080 * fScale],
          f3: [2750, 2480], q: [4.6, 5.2, 6.0], fg: [1.05, 0.85, 0.48],
          vibFreq: 5.8, vibCents: 18, drive: 0.32, breath: 0.36 })
      } else if (kind === 'hurt') {
        formantVoice({ f0: 162 * j * fMul, fMid: 145 * j * fMul, fEnd: 94 * j * fMul, dur: 0.19, atk: 0.01, vol: vGain * 0.82, pan, delay,
          f1: [540 * fScale, 360 * fScale], f2: [1150 * fScale, 820 * fScale], f3: [2480, 2120], q: [4.8, 5.6, 6.0],
          growlFreq: 26, growlDepth: 0.28, drive: 0.25, breath: 0.42 })
      } else if (kind === 'order') {
        // Two-beat crisp human acknowledgement ("Forth!" / "Aye, sir!")
        formantVoice({ f0: 136 * j * fMul, fMid: 172 * j * fMul, fEnd: 122 * j * fMul, dur: 0.24, atk: 0.018, vol: vGain * 0.92, pan, delay,
          f1: [480 * fScale, 660 * fScale], f2: [980 * fScale, 1460 * fScale], f3: [2620, 2480], q: [4.6, 5.4, 6.0],
          drive: 0.22, breath: 0.28 })
      } else { // select / spawn — crisp steadfast grunt/call
        formantVoice({ f0: 128 * j * fMul, fMid: 158 * j * fMul, fEnd: 126 * j * fMul, dur: 0.18, atk: 0.015, vol: vGain * 0.78, pan, delay,
          f1: [620 * fScale, 460 * fScale], f2: [1180 * fScale, 1520 * fScale], f3: [2600, 2450], q: [4.6, 5.4, 6.0],
          drive: 0.18, breath: 0.26 })
      }
      return
    }

    if (cls === 'dwarf') {
      formantVoice({ f0: (kind === 'death' ? 98 : kind === 'attack' || kind === 'charge' ? 112 : 88) * j,
        fMid: (kind === 'death' ? 78 : 136) * j, fEnd: (kind === 'death' ? 48 : 74) * j,
        dur: kind === 'death' ? 0.65 : kind === 'charge' ? 0.56 : 0.34, atk: 0.02, vol: 0.34 * a, pan, delay,
        f1: [420, 320], f2: [920, 740], f3: [2150, 1850], q: [4.4, 5.2, 5.6],
        growlFreq: 28, growlDepth: 0.66, drive: 0.62, breath: 0.42, sub: 0.32 })
      return
    }

    if (cls === 'elf') {
      formantVoice({ f0: 215 * j, fMid: 268 * j, fEnd: kind === 'death' ? 132 * j : 228 * j,
        dur: kind === 'death' ? 0.48 : 0.28, atk: 0.025, vol: 0.36 * a, pan, delay,
        f1: [440, 620], f2: [1780, 1340], f3: [2950, 2650], q: [5.2, 6.0, 6.4],
        vibFreq: 6.2, vibCents: 14, drive: 0.05, breath: 0.38 })
      return
    }

    if (cls === 'wizard') {
      formantVoice({ f0: 108 * j, fMid: 138 * j, fEnd: kind === 'death' ? 68 * j : 98 * j,
        dur: kind === 'charge' ? 0.72 : 0.42, atk: 0.035, vol: 0.30 * a, pan, delay,
        f1: [460, 360], f2: [1040, 880], f3: [2480, 2240], q: [4.5, 5.2, 6.0],
        vibFreq: 5.0, vibCents: 16, drive: 0.14, breath: 0.34, sub: 0.26 })
      if (kind === 'charge' || kind === 'order' || kind === 'spawn') {
        tone(587.3, 0.55, 'sine', 0.10 * a, 880, S.voice, delay + 0.04, pan)
      }
      return
    }

    if (cls === 'witchking') {
      formantVoice({ f0: 96 * j, fMid: 118 * j, fEnd: 58 * j, dur: kind === 'death' ? 1.05 : 0.58, atk: 0.03, vol: 0.34 * a, pan, delay,
        f1: [340, 240], f2: [980, 660], f3: [2450, 1980], q: [6.0, 6.8, 7.0],
        growlFreq: 36, growlDepth: 0.72, drive: 1.05, breath: 0.72, breathKind: 'white', sub: 0.48,
        voices: [{ mul: 1, type: 'sawtooth', gain: 0.52 }, { mul: 1.059, type: 'sawtooth', gain: 0.36 }] })
      return
    }

    if (cls === 'sauron') {
      formantVoice({ f0: 52 * j, fMid: 64 * j, fEnd: 34 * j, dur: kind === 'death' ? 1.55 : 0.85, atk: 0.05, hold: 0.32, vol: 0.44 * a, pan, delay,
        f1: [260, 190], f2: [680, 440], f3: [1780, 1280], q: [5.0, 6.0, 6.4],
        growlFreq: 19, growlDepth: 0.82, drive: 1.25, breath: 0.58, sub: 0.78,
        voices: [{ mul: 1, type: 'sawtooth', gain: 0.52 }, { mul: 1.5, type: 'sawtooth', gain: 0.28 }, { mul: 0.5, type: 'triangle', gain: 0.48 }] })
      return
    }

    if (cls === 'balrog') {
      formantVoice({ f0: 48 * j, fMid: 72 * j, fEnd: 29 * j, dur: kind === 'death' ? 1.45 : 0.88, atk: 0.04, hold: 0.34, vol: 0.48 * a, pan, delay,
        f1: [230, 380], f2: [590, 360], f3: [1480, 960], q: [4.2, 4.8, 5.2],
        growlFreq: 21, growlDepth: 0.94, drive: 1.4, breath: 0.78, sub: 0.82,
        voices: [{ mul: 1, type: 'sawtooth', gain: 0.58 }, { mul: 1.06, type: 'square', gain: 0.26 }, { mul: 0.5, type: 'sine', gain: 0.52 }] })
      noiseBurst(0.65, 920, 1.0, 0.26 * a, 'lowpass', delay + 0.05, pan, 'brown', 220, S.voice)
      return
    }

    if (cls === 'dead') {
      // Eerie breathy spectral Oathbreaker whisper/choir
      noiseBurst(kind === 'death' ? 0.65 : 0.55, 1650, 3.6, 0.22 * a, 'bandpass', delay, pan, 'pink', 920, S.voice)
      tone(220 * j, 0.58, 'sine', 0.11 * a, 164 * j, S.voice, delay, pan)
      tone(261.6 * j, 0.52, 'sine', 0.08 * a, 196 * j, S.voice, delay + 0.06, pan)
      return
    }

    if (cls === 'nazgul') {
      SFX.nazgul(kind === 'death' ? 'death' : 'screech', undefined, undefined, a, pan)
      return
    }

    if (cls === 'mumakil') {
      SFX.mumakil('trumpet', undefined, undefined, a, pan)
    }
  }

  window.SFX = {
    // Low-cost periodic environmental ambience & live Mûmakil war-drum heartbeat
    tick(dt) {
      if (!ready() || !S.ambNodes || typeof cam === 'undefined') return
      S.ambTick += dt || 0.016
      S.drumTick += dt || 0.016
      S.snapTick += dt || 0.016

      if (S.ambTick >= 0.18) {
        S.ambTick = 0
        const now = S.ctx.currentTime
        const tSec = now
        const { windFlt, windGain, riverGain, fireGain, battleGain } = S.ambNodes

        // Gentle sweeping Pelennor breeze
        const wFreq = 210 + Math.sin(tSec * 0.27) * 55 + Math.cos(tSec * 0.13) * 30
        windFlt.frequency.setTargetAtTime(wFreq, now, 0.25)
        windGain.gain.setTargetAtTime(0.085 + 0.025 * Math.sin(tSec * 0.19), now, 0.35)

        // River Anduin surf & burning east-bank homestead crackle anchored to exact riverCenterXAt(cam.y)!
        const rcx = typeof riverCenterXAt === 'function' ? riverCenterXAt(cam.y) : 5620
        const riverProx = clamp(1 - Math.abs(cam.x - rcx) / 1150, 0, 1)
        riverGain.gain.setTargetAtTime(0.002 + riverProx * riverProx * 0.22, now, 0.28)

        let fireProx = cam.x > rcx - 320 ? clamp(1 - Math.abs(cam.x - (rcx + 560)) / 980, 0, 1) * 0.72 : 0
        let nearbyFighters = 0
        if (typeof units !== 'undefined' && Array.isArray(units)) {
          for (let i = 0; i < units.length; i++) {
            const u = units[i]
            if (!u || u.h <= 0) continue
            const dx = u.x - cam.x, dy = u.y - cam.y
            const d2 = dx * dx + dy * dy
            if (d2 > 1400 * 1400) continue
            if (u.fireBurn) fireProx = Math.max(fireProx, clamp(1 - Math.sqrt(d2) / 900, 0, 1) * 0.85)
            if (u.target && u.target.h > 0 && d2 < 950 * 950) nearbyFighters++
          }
        }
        fireGain.gain.setTargetAtTime(0.001 + fireProx * 0.26, now, 0.25)
        const battleLevel = clamp(nearbyFighters / 26, 0, 1)
        battleGain.gain.setTargetAtTime(0.001 + battleLevel * 0.19, now, 0.30)
      }

      // Soft random wood/ember crackle pops near burning east-bank homesteads
      if (S.snapTick >= 0.28) {
        S.snapTick = 0
        const rcx = typeof riverCenterXAt === 'function' ? riverCenterXAt(cam.y) : 5620
        const fireNear = cam.x > rcx - 240 ? clamp(1 - Math.abs(cam.x - (rcx + 560)) / 960, 0, 1) : 0
        if (fireNear > 0.15 && Math.random() < fireNear * 0.55) {
          noiseBurst(0.025, rnd(1800, 4200), 3.2, 0.08 * fireNear, 'bandpass', 0, rnd(-0.6, 0.6), 'white', null, S.amb)
        }
      }

      // Live Haradrim war-drum rhythm while a Mûmakil with an ALIVE neck drummer marches near camera!
      if (S.drumTick >= 0.52 && typeof units !== 'undefined' && Array.isArray(units)) {
        S.drumTick = 0
        let best = null, bestD = 1700
        for (let i = 0; i < units.length; i++) {
          const u = units[i]
          if (u && u.k === 28 && u.h > 0 && u.drummerAlive !== false) {
            const d = Math.hypot(u.x - cam.x, u.y - cam.y)
            if (d < bestD) { bestD = d; best = u }
          }
        }
        if (best) {
          SFX.drum(best.x, best.y, !!best.mumakCharge)
          if (best.mumakCharge) S.drumTick = 0.22 // Double-tempo war-drum during charge!
        }
      }
    },

    toggleMute() {
      S.muted = !S.muted
      if (S.master) S.master.gain.value = S.muted ? 0 : S.vol
      const btn = $('mute')
      if (btn) { btn.setAttribute('aria-pressed', String(S.muted)); btn.textContent = S.muted ? '🔇' : '🔊' }
    },

    // Primary character voice API: select | order | attack | charge | hurt | death | wide | spawn
    voice(u, kind = 'select', groupSize = 1) {
      if (!u) return
      const cls = voiceClass(u)
      if (!cls || cls === 'siege') return
      const isTrollSelSample = cls === 'troll' && kind === 'select'
      const isTrollWideSample = cls === 'troll' && kind === 'wide'
      const cdMs = isTrollSelSample ? 420 : isTrollWideSample ? 350 : kind === 'hurt' ? 320 : kind === 'attack' ? 280 : kind === 'death' ? 140 : kind === 'select' ? 120 : kind === 'order' ? 150 : 220
      if (!gate('v_' + cls + '_' + kind, cdMs)) return
      const sp = spatial(u.x, u.y)
      if (sp.a < 0.08 && kind !== 'select' && kind !== 'order') return
      const boost = (kind === 'select' || kind === 'order' || isTrollWideSample) ? Math.max(0.68, sp.a) : sp.a
      if (isTrollSelSample && playSample('troll_select.mp3', 0.92 * boost, sp.pan, rnd(0.95, 1.05), S.voice)) {
        return
      }
      if (isTrollWideSample && playSample('troll_wide.mp3', 0.98 * boost, sp.pan, rnd(0.96, 1.04), S.voice)) {
        return
      }
      speak(cls, kind, boost, sp.pan, 0)
      // For squads of Men/Orcs on group order or charge, add staggered chorus voices!
      if (groupSize >= 3 && (kind === 'order' || kind === 'charge' || kind === 'attack') && (cls === 'man' || cls === 'orc')) {
        const extra = groupSize >= 8 ? 2 : 1
        for (let i = 0; i < extra; i++) {
          speak(cls, kind, boost * rnd(0.55, 0.78), clamp(sp.pan + rnd(-0.28, 0.28), -0.8, 0.8), 0.055 + i * 0.068 + rnd(0, 0.03))
        }
      }
      if (cls === 'man' && groupSize >= 4 && kind === 'charge' && u.k === 20) {
        SFX.cavalry(u.x, u.y)
      }
    },

    // Species/type-aware death audio (troll collapse bellow, orc shriek, man groan, wooden siege shatter, ghost wail)
    death(u, x, y) {
      if (!u) return
      const px = x ?? u.x, py = y ?? u.y
      const cls = voiceClass(u)
      const sp = spatial(px, py)
      if (sp.a < 0.07) return
      if (cls === 'siege') {
        if (!gate('die_siege', 160)) return
        // Splintering timber frame + heavy iron buckle collapse
        noiseBurst(0.42, 620, 1.3, 0.34 * sp.a, 'bandpass', 0, sp.pan, 'pink', 210)
        tone(118, 0.28, 'sawtooth', 0.22 * sp.a, 42, S.sfx, 0.02, sp.pan)
        noiseBurst(0.28, 1900, 2.2, 0.20 * sp.a, 'bandpass', 0.08, sp.pan, 'white', 820)
        return
      }
      if (!cls) return
      if (!gate('die_' + cls, cls === 'troll' || cls === 'balrog' || cls === 'sauron' ? 120 : 190)) return
      speak(cls, 'death', sp.a, sp.pan, 0)
      if (cls === 'troll' || cls === 'man' || cls === 'orc' || cls === 'dwarf') {
        // Subtle body/armour thud onto Pelennor soil
        tone(cls === 'troll' ? 68 : 112, 0.16, 'triangle', (cls === 'troll' ? 0.30 : 0.12) * sp.a, 28, S.sfx, 0.22, sp.pan)
      }
    },

    // Haradrim stretched-hide war-drum beat synced with live Mûmakil drummers
    drum(x, y, fast = false) {
      if (!gate('harad_drum', fast ? 220 : 420)) return
      const sp = spatial(x, y, 2200, 0.02)
      if (sp.a < 0.07) return
      // Double war-drum boom (lub-DUB!)
      tone(92, 0.28, 'triangle', 0.26 * sp.a, 42, S.sfx, 0, sp.pan)
      noiseBurst(0.06, 480, 1.4, 0.14 * sp.a, 'bandpass', 0, sp.pan, 'pink')
      tone(74, 0.34, 'sine', 0.30 * sp.a, 34, S.sfx, fast ? 0.14 : 0.18, sp.pan)
      noiseBurst(0.07, 360, 1.2, 0.16 * sp.a, 'bandpass', fast ? 0.14 : 0.18, sp.pan, 'pink')
    },

    // Galloping cavalry hoofbeats (Riders of Rohan, Éomer, Éowyn)
    cavalry(x, y) {
      if (!gate('hoof', 145)) return
      const sp = spatial(x, y, 2000)
      if (sp.a < 0.08) return
      // Classic 3-beat gallop clatter (da-da-DUM) on earth
      const times = [0, 0.065, 0.14]
      for (let i = 0; i < 3; i++) {
        const dt = times[i]
        tone(rnd(145, 205), 0.055, 'triangle', (0.11 + i * 0.025) * sp.a, 62, S.sfx, dt, sp.pan)
        noiseBurst(0.045, rnd(620, 980), 1.8, (0.10 + i * 0.02) * sp.a, 'bandpass', dt, sp.pan, 'pink')
      }
    },

    bow(x, y, flaming) {
      if (!gate('bow', 70)) return
      const sp = spatial(x, y)
      // Gutstring snap + feathered arrow whoosh (+ sizzling flame roar if lit!)
      tone(340 + Math.random() * 90, .085, 'triangle', .12 * sp.a, 118, S.sfx, 0, sp.pan)
      noiseBurst(flaming ? .24 : .11, flaming ? 1650 : 2850, flaming ? 1.8 : 2.8, (flaming ? .16 : .11) * sp.a, 'bandpass', 0, sp.pan, 'pink', flaming ? 920 : 1850)
    },

    shieldHit(x, y) {
      if (!gate('shieldHit', 65)) return
      const sp = spatial(x, y)
      // Heavy wood/iron boss buckler impact
      tone(220, .085, 'triangle', .19 * sp.a, 74, S.sfx, 0, sp.pan)
      noiseBurst(.06, 1180, 1.5, .17 * sp.a, 'bandpass', 0, sp.pan, 'pink')
    },

    ballista(x, y) {
      if (!gate('bal', 120)) return
      const sp = spatial(x, y)
      // Heavy torsion rope twang + wooden frame kick + whistling iron siege bolt!
      tone(148, .26, 'sawtooth', .22 * sp.a, 54, S.sfx, 0, sp.pan)
      tone(290, .14, 'triangle', .14 * sp.a, 102, S.sfx, 0.01, sp.pan)
      noiseBurst(.30, 880, 1.5, .24 * sp.a, 'bandpass', 0, sp.pan, 'pink', 1950)
    },

    melee(kind, x, y, attacker) {
      const ak = attacker?.k ?? -1
      let style = kind
      if (ak === 26) style = 'troll'
      else if (ak === 22 || ak === 23 || ak === 24 || ak === 25 || ak === 34) style = ak === 24 ? 'pike' : 'cleaver'
      else if (ak === 18) style = 'pike'
      else if (ak === 20 || ak === 42 || ak === 43) style = 'lance'
      else if (ak === 31) style = 'axe'
      if (!gate('melee_' + style, style === 'troll' || style === 'heavy' ? 95 : 75)) return
      const sp = spatial(x, y)
      if (sp.a < 0.06) return

      if (style === 'troll') {
        // Colossal spiked club/warhammer bone-crushing smash + earth crunch!
        tone(84, .34, 'triangle', .40 * sp.a, 28, S.sfx, 0, sp.pan)
        tone(175, .14, 'sawtooth', .16 * sp.a, 46, S.sfx, 0, sp.pan)
        noiseBurst(.26, 360, 0.95, .34 * sp.a, 'lowpass', 0, sp.pan, 'brown', 110)
        noiseBurst(.09, 1450, 1.6, .20 * sp.a, 'bandpass', 0.01, sp.pan, 'pink')
      } else if (style === 'heavy' || style === 'axe') {
        tone(style === 'axe' ? 112 : 94, .28, 'triangle', .34 * sp.a, 34, S.sfx, 0, sp.pan)
        noiseBurst(.22, style === 'axe' ? 760 : 420, 1.2, .28 * sp.a, 'lowpass', 0, sp.pan, 'brown')
        if (style === 'axe') tone(740 + rnd(-60, 80), .12, 'triangle', .11 * sp.a, 380, S.sfx, 0, sp.pan)
      } else if (style === 'cleaver') {
        // Brutal serrated Orc iron-cleaver hack (harsher mid rasp + meaty thud)
        tone(220 + rnd(-25, 30), .09, 'sawtooth', .11 * sp.a, 92, S.sfx, 0, sp.pan)
        noiseBurst(.11, rnd(1550, 2150), 2.1, .18 * sp.a, 'bandpass', 0, sp.pan, 'pink', 640)
        tone(98, .08, 'triangle', .15 * sp.a, 48, S.sfx, 0.01, sp.pan)
      } else if (style === 'pike') {
        // Crisp spear thrust whoosh + sharp iron tip click
        noiseBurst(.085, 2900, 2.4, .14 * sp.a, 'bandpass', 0, sp.pan, 'white', 1200)
        tone(1120 + rnd(-110, 140), .07, 'sine', .08 * sp.a, 620, S.sfx, 0.01, sp.pan)
      } else if (style === 'lance') {
        // Thundering cavalry lance strike + wood splinter + steel ring
        tone(118, .18, 'triangle', .24 * sp.a, 44, S.sfx, 0, sp.pan)
        noiseBurst(.14, 1650, 1.6, .20 * sp.a, 'bandpass', 0, sp.pan, 'pink', 680)
        tone(1620, .12, 'sine', .09 * sp.a, 1180, S.sfx, 0.01, sp.pan)
      } else if (style === 'parry') {
        // Crossed Gondorian broadsword metallic clash ring!
        noiseBurst(.045, 3900, 2.2, .14 * sp.a, 'bandpass', 0, sp.pan)
        tone(1840 + rnd(-80, 90), .17, 'sine', .12 * sp.a, 1740, S.sfx, 0, sp.pan)
        tone(2820 + rnd(-90, 90), .12, 'sine', .07 * sp.a, 2610, S.sfx, 0, sp.pan)
        tone(4150, .06, 'sine', .04 * sp.a, 3890, S.sfx, 0, sp.pan)
      } else {
        // Crisp ringing steel broadsword slash
        tone(1480 + Math.random() * 480, .10, 'sine', .09 * sp.a, 920, S.sfx, 0, sp.pan)
        tone(2350 + Math.random() * 360, .06, 'triangle', .05 * sp.a, 1450, S.sfx, 0.005, sp.pan)
        noiseBurst(.095, 3300, 2.6, .15 * sp.a, 'bandpass', 0, sp.pan, 'white', 1750)
      }
      // Subtle occasional attacker combat grunt (~28% chance, heavily gated by SFX.voice!)
      if (attacker && Math.random() < (ak === 26 ? 0.55 : 0.28)) {
        SFX.voice(attacker, 'attack')
      }
    },

    grond(kind, x, y) {
      if (!gate('grond' + kind, 180)) return
      const sp = spatial(x, y)
      if (kind === 'horn') {
        // Deep ominous Mordor brass warhorn + rattling iron chains!
        tone(65.4, 1.48, 'sawtooth', .25 * sp.a, 60, S.sfx, 0, sp.pan)
        tone(98.0, 1.45, 'sawtooth', .17 * sp.a, 92, S.sfx, 0.02, sp.pan)
        tone(130.8, 1.25, 'triangle', .11 * sp.a, 124, S.sfx, 0.04, sp.pan)
        noiseBurst(0.28, 3200, 3.4, .11 * sp.a, 'bandpass', 0.08, sp.pan, 'white', 1800)
      } else {
        // Seismic iron wolf-head battering slam + chain rattle!
        tone(72, .56, 'triangle', .46 * sp.a, 24, S.sfx, 0, sp.pan)
        tone(205, .36, 'square', .16 * sp.a, 54, S.sfx, 0, sp.pan)
        noiseBurst(.52, 460, .85, .42 * sp.a, 'lowpass', 0, sp.pan, 'brown', 110)
        noiseBurst(.22, 2650, 2.6, .16 * sp.a, 'bandpass', 0.06, sp.pan, 'white', 1100)
      }
    },

    mumakil(kind, x, y, forcedA, forcedPan) {
      if (!gate('mum' + kind, kind === 'sweep' ? 120 : 160)) return
      const sp = forcedA !== undefined ? { a: forcedA, pan: forcedPan || 0 } : spatial(x, y)
      if (kind === 'charge') {
        // Colossal Haradrim war-horn + roaring Oliphaunt battle trumpet + seismic bass rumble!
        tone(155, .92, 'sawtooth', .26 * sp.a, 460, S.sfx, 0, sp.pan)
        tone(310, .78, 'sawtooth', .18 * sp.a, 225, S.sfx, .10, sp.pan)
        tone(54, .74, 'triangle', .38 * sp.a, 24, S.sfx, 0, sp.pan)
        noiseBurst(.46, 420, 1.0, .30 * sp.a, 'lowpass', 0, sp.pan, 'brown')
        SFX.drum(x, y, true)
      } else if (kind === 'sweep') {
        // Heavy barbed wooden tusk-beam sweeping whoosh + bone-crunching spiked slam!
        noiseBurst(.28, 660, 1.3, .30 * sp.a, 'bandpass', 0, sp.pan, 'pink')
        tone(72, .30, 'triangle', .38 * sp.a, 28, S.sfx, 0, sp.pan)
        tone(215, .14, 'square', .11 * sp.a, 92, S.sfx, .06, sp.pan)
      } else if (kind === 'trumpet') {
        formantVoice({ f0: 210, fMid: 430, fEnd: 260, dur: 0.72, atk: 0.04, vol: 0.34 * sp.a, pan: sp.pan,
          f1: [420, 760], f2: [1080, 1650], f3: [2350, 1950], q: [4.8, 5.2, 5.6],
          growlFreq: 34, growlDepth: 0.45, drive: 0.78, breath: 0.48, sub: 0.28 })
      } else {
        tone(60, .34, 'sine', .36 * sp.a, 26, S.sfx, 0, sp.pan)
        noiseBurst(.24, 240, 1.1, .26 * sp.a, 'lowpass', 0, sp.pan, 'brown')
      }
    },

    nazgul(kind, x, y, forcedA, forcedPan) {
      if (!gate('naz' + kind, 220)) return
      const sp = forcedA !== undefined ? { a: forcedA, pan: forcedPan || 0 } : spatial(x, y)
      const d = kind === 'death' ? 1.15 : 0.85
      // Layered eerie piercing Ringwraith screech with vibrato & tight breathy hiss!
      formantVoice({ f0: kind === 'death' ? 1480 : 1290, fMid: 1520, fEnd: kind === 'death' ? 390 : 540,
        dur: d, atk: 0.03, vol: 0.26 * sp.a, pan: sp.pan,
        f1: [980, 620], f2: [2240, 1480], f3: [3600, 2400], q: [7.0, 7.6, 7.2],
        vibFreq: 18, vibCents: 42, drive: 0.95, breath: 0.85, breathKind: 'white',
        voices: [{ mul: 1, type: 'sawtooth', gain: 0.5 }, { mul: 1.045, type: 'square', gain: 0.28 }] })
      noiseBurst(d * 0.88, 2400, 4.2, .16 * sp.a, 'bandpass', 0, sp.pan, 'white', 980)
    },

    rohan(kind, x, y) {
      if (!gate('roh', 300)) return
      const sp = spatial(x, y)
      tone(293.7, .48, 'sawtooth', .15 * sp.a, 293.7, S.sfx, 0, sp.pan)
      tone(146.8, .48, 'triangle', .12 * sp.a, 146.8, S.sfx, 0, sp.pan)
      tone(440, .58, 'sawtooth', .17 * sp.a, 440, S.sfx, .24, sp.pan)
      tone(587.3, .78, 'sawtooth', .16 * sp.a, 587.3, S.sfx, .50, sp.pan)
    },

    airStrike(kind, x, y) {
      const sp = spatial(x, y)
      if (kind === 'nazgul' || kind === 'crows') {
        this.crows(x, y)
      } else {
        // Great Eagles piercing royal falcon cry + rushing wings!
        tone(1780, .50, 'triangle', .18 * sp.a, 1140, S.sfx, 0, sp.pan)
        tone(1520, .40, 'triangle', .14 * sp.a, 980, S.sfx, .28, sp.pan)
        noiseBurst(1.05, 880, 1.3, .22 * sp.a, 'bandpass', 0, sp.pan, 'pink', 420)
      }
    },

    // Swirling Crebain of Dunland flock: layered hoarse cawing chorus + rapid beating black wings!
    crows(x, y) {
      const sp = spatial(x, y)
      const a = Math.max(0.45, sp.a)
      // Wing-flutter flurry swoosh across the stereo field
      noiseBurst(1.35, 760, 1.1, .20 * a, 'bandpass', 0, clamp(sp.pan + 0.25, -0.8, 0.8), 'pink', 380)
      for (let i = 0; i < 6; i++) {
        const dt = i * 0.14 + rnd(0, 0.08)
        const p = clamp(sp.pan + rnd(-0.38, 0.38), -0.82, 0.82)
        // Harsh nasal raven/crow "KAAAW!" via tight upper-mid formant + rapid throat flutter
        formantVoice({ f0: rnd(490, 620), fMid: rnd(560, 680), fEnd: rnd(380, 460),
          dur: rnd(0.18, 0.28), atk: 0.015, vol: rnd(0.14, 0.22) * a, pan: p, delay: dt,
          f1: [1150, 920], f2: [2280, 1850], f3: [3400, 2900], q: [6.4, 7.0, 6.2],
          growlFreq: rnd(58, 76), growlDepth: 0.88, drive: 0.95, breath: 0.58, breathKind: 'white',
          voices: [{ mul: 1, type: 'sawtooth', gain: 0.55 }, { mul: 1.12, type: 'square', gain: 0.24 }] })
      }
    },

    // Cold teal-grey Morgul ground-flame eruption: hissing spectral draft + deep cursed rumble!
    morgulFlame(x, y) {
      const sp = spatial(x, y)
      const a = Math.max(0.35, sp.a)
      tone(58, 1.15, 'sawtooth', .26 * a, 28, S.sfx, 0, sp.pan)
      noiseBurst(1.25, 340, 1.1, .30 * a, 'lowpass', 0, sp.pan, 'brown', 150)
      noiseBurst(0.95, 1950, 1.8, .22 * a, 'bandpass', 0.04, sp.pan, 'pink', 780)
      tone(311.1, 0.72, 'sine', .10 * a, 196, S.sfx, 0.05, sp.pan)
    },

    // Witch-king Calls the Nine: terrifying unison chorus of 3 staggered Nazgûl screeches + black horn!
    callTheNine(x, y) {
      const sp = spatial(x, y)
      const a = Math.max(0.65, sp.a)
      tone(65.4, 1.9, 'sawtooth', .24 * a, 58, S.sfx, 0, sp.pan)
      tone(98.0, 1.75, 'triangle', .18 * a, 88, S.sfx, 0.08, sp.pan)
      this.nazgul('screech', x, y, a, clamp(sp.pan - 0.35, -0.82, 0.82))
      setTimeout(() => this.nazgul('nine1', x, y, a * 0.88, clamp(sp.pan + 0.32, -0.82, 0.82)), 190)
      setTimeout(() => this.nazgul('nine2', x, y, a * 0.82, 0), 390)
    },

    // Éowyn Decapitates the Fellbeast: razor silver slash + wet crunch + dying beast shriek!
    decapitate(x, y) {
      const sp = spatial(x, y)
      const a = Math.max(0.60, sp.a)
      noiseBurst(0.18, 3600, 2.2, .32 * a, 'bandpass', 0, sp.pan, 'white', 1100)
      tone(1980, 0.24, 'sine', .20 * a, 1420, S.sfx, 0, sp.pan)
      tone(120, 0.34, 'triangle', .34 * a, 38, S.sfx, 0.05, sp.pan)
      noiseBurst(0.28, 420, 1.0, .30 * a, 'lowpass', 0.06, sp.pan, 'brown', 140)
      this.nazgul('death', x, y, a * 0.9, sp.pan)
    },

    // Éowyn drives her sword into the Witch-king's crown-helm mouth -> blinding crack -> IMPLOSION!
    wkImplosion(x, y) {
      const sp = spatial(x, y)
      const a = Math.max(0.68, sp.a)
      // 1. Sharp metallic thrust into iron visor
      noiseBurst(0.14, 4200, 2.0, .28 * a, 'bandpass', 0.62, sp.pan, 'white', 1650)
      tone(1680, 0.36, 'sine', .22 * a, 880, S.sfx, 0.62, sp.pan)
      // 2. Rising trembling crown-crack light shriek + inward suction
      tone(220, 1.05, 'sawtooth', .24 * a, 980, S.sfx, 0.72, sp.pan)
      noiseBurst(1.0, 2600, 3.0, .24 * a, 'bandpass', 0.72, sp.pan, 'pink', 480)
      // 3. Cataclysmic hollow IMPLOSION boom + shattering crown iron!
      tone(98, 1.25, 'triangle', .52 * a, 22, S.sfx, 1.82, sp.pan)
      noiseBurst(1.35, 320, 0.8, .48 * a, 'lowpass', 1.82, sp.pan, 'brown', 80)
      noiseBurst(0.55, 3800, 2.8, .22 * a, 'bandpass', 1.88, sp.pan, 'white', 1200)
      this.nazgul('death', x, y, a, sp.pan)
    },

    barge(kind, x, y) {
      const sp = spatial(x, y)
      if (kind === 'approach') {
        tone(76, 1.15, 'sawtooth', .18 * sp.a, 68, S.sfx, 0, sp.pan)
        noiseBurst(.95, 380, 1.0, .20 * sp.a, 'lowpass', 0, sp.pan, 'brown')
      } else {
        tone(90, .38, 'triangle', .30 * sp.a, 36, S.sfx, 0, sp.pan)
        noiseBurst(.48, 740, 1.2, .26 * sp.a, 'bandpass', 0, sp.pan, 'pink')
      }
    },

    gandalf(kind, x, y) {
      if (!gate('gand' + kind, 140)) return
      const sp = spatial(x, y)
      tone(587.3, .38, 'sine', .16 * sp.a, 880, S.sfx, 0, sp.pan)
      tone(880, .40, 'triangle', .12 * sp.a, 1174.7, S.sfx, .04, sp.pan)
      noiseBurst(.28, 2800, 2.2, .12 * sp.a, 'bandpass', 0, sp.pan, 'pink')
    },

    aerieBeam(x, y) {
      if (!gate('aerieBeam', 240)) return
      const sp = spatial(x, y)
      tone(72, .62, 'sawtooth', .22 * sp.a, 48, S.sfx, 0, sp.pan)
      tone(540, .48, 'triangle', .13 * sp.a, 270, S.sfx, .02, sp.pan)
      tone(810, .34, 'sine', .08 * sp.a, 420, S.sfx, .04, sp.pan)
      noiseBurst(.50, 1650, 1.8, .19 * sp.a, 'bandpass', 0, sp.pan, 'pink')
    },

    trebuchet(x, y) {
      if (!gate('treb', 180)) return
      const sp = spatial(x, y)
      // Heavy timber counterweight creak + leather sling whip + deep boulder rumble
      tone(102, .30, 'sawtooth', .22 * sp.a, 44, S.sfx, 0, sp.pan)
      noiseBurst(.18, 420, 2.4, .18 * sp.a, 'bandpass', 0, sp.pan, 'pink', 210)
      noiseBurst(.38, 980, 1.4, .28 * sp.a, 'bandpass', 0.08, sp.pan, 'pink')
      tone(60, .48, 'triangle', .26 * sp.a, 26, S.sfx, .16, sp.pan)
    },

    balrog(kind, x, y) {
      if (!gate('balrog' + kind, 240)) return
      const sp = spatial(x, y)
      if (kind === 'emerge') {
        speak('balrog', 'charge', sp.a, sp.pan, 0)
        tone(46, 1.6, 'sawtooth', .36 * sp.a, 24, S.sfx, 0, sp.pan)
        noiseBurst(1.5, 320, .85, .38 * sp.a, 'lowpass', 0, sp.pan, 'brown', 120)
      } else {
        speak('balrog', 'attack', sp.a * 0.9, sp.pan, 0)
      }
    },

    rohirrimHorn(x, y) {
      const sp = spatial(x, y)
      const a = Math.max(.56, sp.a)
      // Glorious brass Horns of Rohan fanfare + roaring charge of Men + galloping hooves!
      tone(220, .55, 'sawtooth', .16 * a, 224, S.sfx, 0, sp.pan)
      tone(110, 1.85, 'triangle', .14 * a, 110, S.sfx, 0, sp.pan)
      tone(293.7, .65, 'sawtooth', .18 * a, 296, S.sfx, .24, sp.pan)
      tone(329.6, .85, 'sawtooth', .17 * a, 332, S.sfx, .50, sp.pan)
      tone(440, 1.45, 'sawtooth', .20 * a, 438, S.sfx, .72, sp.pan)
      tone(220, 1.45, 'triangle', .18 * a, 220, S.sfx, .72, sp.pan)
      speak('man', 'charge', a * 0.85, clamp(sp.pan - 0.16, -0.8, 0.8), 0.78)
      speak('man', 'charge', a * 0.72, clamp(sp.pan + 0.18, -0.8, 0.8), 0.90)
      noiseBurst(.95, 420, 1.1, .20 * a, 'lowpass', .35, sp.pan, 'brown')
    },

    blackShipsReveal(x, y) {
      const sp = spatial(x, y)
      const a = Math.max(.60, sp.a)
      tone(146.8, 1.45, 'sawtooth', .19 * a, 145, S.sfx, 0, sp.pan)
      tone(220, 1.45, 'triangle', .20 * a, 221, S.sfx, .10, sp.pan)
      tone(293.7, 1.55, 'sine', .18 * a, 440, S.sfx, .18, sp.pan)
      tone(587.3, 1.35, 'sine', .12 * a, 659.2, S.sfx, .26, sp.pan)
      speak('dead', 'charge', a * 0.95, sp.pan, 0.22)
    },

    heroPower(k, x, y) {
      const sp = spatial(x, y)
      const a = sp.a
      const cls = voiceClass(k)
      if (cls && cls !== 'siege') speak(cls, 'charge', Math.max(0.55, a), sp.pan, 0.02)
      if (k === 42) { // Éomer: Forth Eorlingas!
        tone(293.7, .55, 'sawtooth', .18 * a, 440, S.sfx, 0, sp.pan)
        tone(440, .85, 'triangle', .18 * a, 442, S.sfx, .20, sp.pan)
        noiseBurst(.55, 520, 1.0, .24 * a, 'lowpass', .12, sp.pan, 'brown')
      } else if (k === 43) { // Éowyn: I Am No Man!
        tone(523.3, .55, 'triangle', .18 * a, 784, S.sfx, 0, sp.pan)
        tone(784, .65, 'sine', .16 * a, 1046.5, S.sfx, .08, sp.pan)
        noiseBurst(.35, 2400, 2.0, .20 * a, 'bandpass', 0, sp.pan, 'white')
      } else if (k === 41) { // Balrog: Fire Whip crack + inferno roar!
        tone(96, .78, 'sawtooth', .34 * a, 30, S.sfx, 0, sp.pan)
        noiseBurst(.24, 2850, 1.9, .36 * a, 'bandpass', .08, sp.pan, 'white', 920)
        noiseBurst(1.2, 660, .9, .34 * a, 'lowpass', .14, sp.pan, 'brown', 220)
      } else if (k === 36) { // Gandalf: Blinding Light of Valinor
        tone(440, 1.25, 'sine', .22 * a, 659.2, S.sfx, 0, sp.pan)
        tone(659.2, 1.25, 'triangle', .18 * a, 880, S.sfx, .06, sp.pan)
        tone(880, 1.2, 'sine', .16 * a, 1318.5, S.sfx, .12, sp.pan)
        noiseBurst(1.1, 2200, 1.8, .22 * a, 'bandpass', 0, sp.pan, 'pink')
      } else if (k === 33) { // Aragorn: Army of the Dead
        speak('dead', 'charge', Math.max(0.55, a), sp.pan, 0.14)
        tone(220, 1.1, 'sine', .2 * a, 330, S.sfx, 0, sp.pan)
        tone(330, 1.1, 'triangle', .18 * a, 494, S.sfx, 0, sp.pan)
      } else if (k === 35) { // Witch-king: Morgul Doom
        this.nazgul('screech', x, y)
        tone(58, 1.0, 'sawtooth', .32 * a, 28, S.sfx, 0, sp.pan)
      } else if (k === 32) { // Legolas: Elven Silver Volley
        for (let i = 0; i < 4; i++) tone(960 + i * 180, .22, 'triangle', .12 * a, 620, S.sfx, i * .07, sp.pan)
      } else if (k === 31) { // Gimli: Dwarven Earthshatter
        tone(82, .48, 'triangle', .38 * a, 32, S.sfx, 0, sp.pan)
        noiseBurst(.42, 460, 1.1, .32 * a, 'lowpass', 0, sp.pan, 'brown')
      } else { // Gothmog: Warhorn Barrage
        tone(86, .95, 'sawtooth', .24 * a, 74, S.sfx, 0, sp.pan)
        noiseBurst(.55, 650, 1.1, .24 * a, 'bandpass', 0, sp.pan, 'pink')
      }
    },

    explosion(x, y, size) {
      if (!gate('exp', 95)) return
      const sp = spatial(x, y)
      const a = sp.a * clamp(size / 70, .5, 1.3)
      tone(86, .46, 'triangle', .34 * a, 24, S.sfx, 0, sp.pan)
      noiseBurst(.56, 460, .85, .32 * a, 'lowpass', 0, sp.pan, 'brown', 110)
      noiseBurst(.26, 1550, 1.2, .16 * a, 'bandpass', 0.02, sp.pan, 'pink', 480)
    },

    ragdollHit(x, y, intensity = 1) {
      if (!gate('rag', 75)) return
      const sp = spatial(x, y)
      const a = sp.a * clamp(intensity * .28, .08, .38)
      tone(74 + Math.random() * 26, .11, 'triangle', a, 32, S.sfx, 0, sp.pan)
      noiseBurst(.12, 540, 1.2, a * .78, 'lowpass', 0, sp.pan, 'brown')
    },

    footstep(u, x, y) {
      const k = u?.k ?? -1
      if (k === 20 || k === 42 || k === 43) { SFX.cavalry(x, y); return }
      if (!gate('step' + k, k === 26 ? 240 : 175)) return
      const sp = spatial(x, y, 2200)
      if (sp.a < 0.08) return
      const huge = k === 28 || k === 29 || k === 41
      const troll = k === 26
      if (huge) {
        tone(48, .19, 'sine', .28 * sp.a, 24, S.sfx, 0, sp.pan)
        noiseBurst(.16, 240, 1.1, .18 * sp.a, 'lowpass', 0, sp.pan, 'brown')
      } else if (troll) {
        tone(64, .16, 'triangle', .24 * sp.a, 28, S.sfx, 0, sp.pan)
        noiseBurst(.11, 340, 1.2, .16 * sp.a, 'lowpass', 0, sp.pan, 'pink')
      } else if (k === 39) {
        tone(56, .20, 'triangle', .28 * sp.a, 26, S.sfx, 0, sp.pan)
        noiseBurst(.08, 1650, 2.2, .10 * sp.a, 'bandpass', 0, sp.pan, 'white')
      } else {
        tone(110, .12, 'sine', .10 * sp.a, 34, S.sfx, 0, sp.pan)
      }
    },

    gate(opening, x, y) {
      if (!gate('greatgate', 480)) return
      const sp = spatial(x, y)
      const a = sp.a * .65
      if (a <= .02) return
      tone(opening ? 76 : 92, .44, 'sawtooth', .16 * a, opening ? 108 : 54, S.sfx, 0, sp.pan)
      noiseBurst(.40, opening ? 320 : 240, 2.2, .15 * a, 'bandpass', 0, sp.pan, 'pink')
      if (!opening) tone(52, .20, 'triangle', .24 * a, 28, S.sfx, .34, sp.pan)
    },

    economy(kind) {
      if (kind === 'gold') { tone(660, .14, 'triangle', .16, 880, S.ui); tone(880, .18, 'triangle', .15, 1175, S.ui, .08) }
      else if (kind === 'iron') tone(520, .12, 'triangle', .12, 660, S.ui)
      else tone(440, .18, 'triangle', .16, 587, S.ui)
    },

    ui(kind, opts = {}) {
      const dark = opts.side === 'mordor'
      if (kind === 'select') tone(dark ? 280 : 420, .06, 'triangle', .08, dark ? 240 : 480, S.ui)
      else if (kind === 'select_group') tone(dark ? 320 : 520, .09, 'triangle', .10, dark ? 390 : 640, S.ui)
      else if (kind === 'order') tone(dark ? 240 : 380, .07, 'sine', .08, dark ? 310 : 460, S.ui)
      else if (kind === 'attack') tone(dark ? 190 : 310, .10, 'sawtooth', .09, dark ? 140 : 220, S.ui)
      else if (kind === 'queue' || kind === 'place') tone(dark ? 330 : 494, .12, 'triangle', .14, dark ? 440 : 587, S.ui)
      else if (kind === 'board') tone(260, .15, 'triangle', .14, 390, S.ui)
      else if (kind === 'complete' || kind === 'upgrade') {
        tone(dark ? 262 : 392, .22, 'triangle', .16, null, S.ui)
        tone(dark ? 392 : 523, .32, 'triangle', .16, null, S.ui, .12)
      } else if (kind === 'hero_spawn') {
        const baseF = dark ? 146.8 : 293.7
        tone(baseF, .45, 'sawtooth', .16, null, S.ui)
        tone(baseF * 1.5, .62, 'sawtooth', .18, null, S.ui, .22)
      } else if (kind === 'error') tone(165, .14, 'square', .11, 120, S.ui)
      else if (kind === 'victory') {
        [392, 494, 587, 784].forEach((f, i) => tone(f, .45, 'triangle', .18, null, S.ui, i * .16))
      } else if (kind === 'defeat') {
        [294, 262, 220, 175].forEach((f, i) => tone(f, .52, 'sawtooth', .14, null, S.ui, i * .18))
      } else if (kind === 'pause' || kind === 'switch') tone(360, .08, 'sine', .11, 440, S.ui)
    }
  }
})()
