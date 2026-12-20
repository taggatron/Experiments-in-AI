// Procedural Web Audio Sound Engine for Battle of Minas Tirith (100% self-contained, zero external files).
// Synthesizes Mordor & Rohan warhorns, bow twangs, sword/axe steel, Ballista bolts, GROND iron slams,
// Mûmakil war trumpets, Nazgûl Fellbeast shrieks, Great Eagle cries, lake surf, and Pelennor wind ambience.
(function () {
  const AC = window.AudioContext || window.webkitAudioContext
  const S = { ctx: null, master: null, sfx: null, amb: null, ui: null, noise: null, muted: false, vol: .75, cd: new Map(), unlocked: false }

  function init() {
    if (S.ctx) return S.ctx
    if (!AC) return null
    try {
      const ctx = new AC()
      S.ctx = ctx
      const comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -14; comp.ratio.value = 5
      const master = ctx.createGain(); master.gain.value = S.muted ? 0 : S.vol
      const sfx = ctx.createGain(); sfx.gain.value = .88
      const amb = ctx.createGain(); amb.gain.value = .32
      const ui = ctx.createGain(); ui.gain.value = .62
      sfx.connect(comp); amb.connect(comp); ui.connect(comp)
      comp.connect(master); master.connect(ctx.destination)
      S.master = master; S.sfx = sfx; S.amb = amb; S.ui = ui

      const len = ctx.sampleRate * 2
      const nb = ctx.createBuffer(1, len, ctx.sampleRate), d = nb.getChannelData(0)
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
      S.noise = nb

      // Subtle windswept Pelennor plains ambient bed
      const src = ctx.createBufferSource(); src.buffer = nb; src.loop = true
      const lp = ctx.createBiquadFilter(); lp.type = 'bandpass'; lp.frequency.value = 260; lp.Q.value = 1.4
      const ag = ctx.createGain(); ag.gain.value = .09
      src.connect(lp); lp.connect(ag); ag.connect(amb); src.start()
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

  function gate(key, ms) {
    const now = performance.now()
    if ((S.cd.get(key) || 0) > now) return false
    S.cd.set(key, now + ms); return true
  }

  function atten(x, y) {
    if (typeof cam === 'undefined' || !Number.isFinite(x)) return .85
    const d = Math.hypot(x - cam.x, y - cam.y)
    return Math.max(.06, 1 - d / 2600)
  }

  function tone(freq, dur, type = 'sine', vol = .2, endFreq = null, dest = null, delay = 0) {
    const ctx = S.ctx; if (!ctx || S.muted || ctx.state !== 'running') return
    const now = ctx.currentTime + delay
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.type = type; o.frequency.setValueAtTime(freq, now)
    if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur)
    g.gain.setValueAtTime(.0001, now)
    g.gain.linearRampToValueAtTime(vol, now + Math.min(.02, dur * .2))
    g.gain.exponentialRampToValueAtTime(.0001, now + dur)
    o.connect(g); g.connect(dest || S.sfx)
    o.start(now); o.stop(now + dur + .02)
  }

  function noiseBurst(dur, filterFreq, Q, vol = .2, filterType = 'bandpass', delay = 0) {
    const ctx = S.ctx; if (!ctx || S.muted || !S.noise || ctx.state !== 'running') return
    const now = ctx.currentTime + delay
    const src = ctx.createBufferSource(); src.buffer = S.noise
    const flt = ctx.createBiquadFilter(); flt.type = filterType; flt.frequency.setValueAtTime(filterFreq, now); flt.Q.value = Q
    const g = ctx.createGain()
    g.gain.setValueAtTime(.0001, now)
    g.gain.linearRampToValueAtTime(vol, now + .012)
    g.gain.exponentialRampToValueAtTime(.0001, now + dur)
    src.connect(flt); flt.connect(g); g.connect(S.sfx)
    src.start(now); src.stop(now + dur + .03)
  }

  window.SFX = {
    tick() {},
    toggleMute() {
      S.muted = !S.muted
      if (S.master) S.master.gain.value = S.muted ? 0 : S.vol
      const btn = $('mute')
      if (btn) { btn.setAttribute('aria-pressed', String(S.muted)); btn.textContent = S.muted ? '🔇' : '🔊' }
    },
    bow(x, y, flaming) {
      if (!gate('bow', 75)) return
      const a = atten(x, y)
      tone(320 + Math.random() * 80, .09, 'triangle', .11 * a, 120)
      noiseBurst(flaming ? .22 : .12, flaming ? 1800 : 2600, 2.2, .12 * a)
    },
    shieldHit(x, y) {
      if (!gate('shieldHit', 65)) return
      const a = atten(x, y)
      tone(210, .09, 'triangle', .17 * a, 78)
      noiseBurst(.055, 1300, 1.5, .14 * a)
    },
    ballista(x, y) {
      if (!gate('bal', 120)) return
      const a = atten(x, y)
      tone(145, .24, 'sawtooth', .22 * a, 58)
      noiseBurst(.26, 900, 1.5, .22 * a)
    },
    melee(kind, x, y) {
      if (!gate('melee' + kind, 85)) return
      const a = atten(x, y)
      if (kind === 'heavy') {
        tone(95, .28, 'triangle', .32 * a, 38)
        noiseBurst(.22, 420, 1.1, .28 * a, 'lowpass')
      } else if (kind === 'parry') {
        noiseBurst(.045, 3700, 2.0, .12 * a)
        tone(1860, .14, 'sine', .11 * a, 1770)
        tone(2740, .09, 'sine', .05 * a, 2590)
      } else {
        tone(1400 + Math.random() * 500, .08, 'triangle', .09 * a, 700)
        noiseBurst(.09, 3200, 3.0, .14 * a)
      }
    },
    grond(kind, x, y) {
      if (!gate('grond' + kind, 180)) return
      const a = atten(x, y)
      if (kind === 'horn') {
        // Deep ominous Mordor brass warhorn!
        tone(68, 1.35, 'sawtooth', .26 * a, 62)
        tone(102, 1.35, 'sawtooth', .16 * a, 94)
      } else {
        // Seismic iron wolf-head battering slam!
        tone(76, .52, 'triangle', .44 * a, 28)
        tone(220, .35, 'square', .15 * a, 60)
        noiseBurst(.48, 520, .9, .38 * a, 'lowpass')
      }
    },
    mumakil(kind, x, y) {
      if (!gate('mum' + kind, kind === 'sweep' ? 120 : 160)) return
      const a = atten(x, y)
      if (kind === 'charge') {
        // Colossal Haradrim war-horn + roaring Oliphaunt battle trumpet + seismic bass rumble!
        tone(165, .85, 'sawtooth', .26 * a, 460)
        tone(330, .72, 'sawtooth', .18 * a, 240, null, .10)
        tone(56, .68, 'triangle', .38 * a, 26)
        noiseBurst(.42, 420, 1.0, .28 * a, 'lowpass')
      } else if (kind === 'sweep') {
        // Heavy barbed wooden tusk-beam sweeping whoosh + bone-crunching spiked slam!
        noiseBurst(.26, 680, 1.3, .30 * a, 'bandpass')
        tone(74, .28, 'triangle', .36 * a, 30)
        tone(220, .14, 'square', .10 * a, 95, null, .06)
      } else if (kind === 'trumpet') {
        tone(210, .65, 'sawtooth', .22 * a, 490)
        tone(420, .55, 'sawtooth', .14 * a, 260, null, .12)
      } else {
        tone(64, .32, 'sine', .35 * a, 28)
        noiseBurst(.22, 260, 1.2, .25 * a, 'lowpass')
      }
    },
    nazgul(kind, x, y) {
      if (!gate('naz' + kind, 220)) return
      const a = atten(x, y)
      // Piercing Ringwraith screech!
      tone(1280, .75, 'sawtooth', .14 * a, 580)
      tone(1340, .72, 'square', .08 * a, 620)
      noiseBurst(.68, 2200, 4.5, .18 * a)
    },
    rohan(kind, x, y) {
      if (!gate('roh', 300)) return
      const a = atten(x, y)
      tone(293.7, .45, 'sawtooth', .16 * a, 293.7)
      tone(440, .55, 'sawtooth', .18 * a, 440, null, .24)
      tone(587.3, .75, 'sawtooth', .16 * a, 587.3, null, .50)
    },
    airStrike(kind, x, y) {
      const a = atten(x, y)
      if (kind === 'nazgul') {
        this.nazgul('screech', x, y)
        noiseBurst(1.1, 800, 1.2, .22 * a)
      } else {
        // Great Eagles piercing royal falcon cry + rushing wind!
        tone(1750, .48, 'triangle', .18 * a, 1120)
        tone(1520, .38, 'triangle', .14 * a, 980, null, .28)
        noiseBurst(1.0, 950, 1.4, .2 * a)
      }
    },
    barge(kind, x, y) {
      const a = atten(x, y)
      if (kind === 'approach') {
        tone(78, 1.1, 'sawtooth', .18 * a, 70)
        noiseBurst(.9, 420, 1.0, .18 * a, 'lowpass')
      } else {
        tone(92, .35, 'triangle', .28 * a, 38)
        noiseBurst(.45, 760, 1.2, .24 * a)
      }
    },
    gandalf(kind, x, y) {
      if (!gate('gand' + kind, 140)) return
      const a = atten(x, y)
      // Shimmering white-light staff harmonic chord!
      tone(587.3, .36, 'sine', .16 * a, 880)
      tone(880, .38, 'triangle', .12 * a, 1174.7, null, .04)
      noiseBurst(.26, 2800, 2.2, .12 * a)
    },
    aerieBeam(x, y) {
      if (!gate('aerieBeam', 240)) return
      const a = atten(x, y)
      // Searing Barad-dûr Eye-Fire Beam: sub-bass dread hum + scorching sorcery resonance + crackle!
      tone(74, .58, 'sawtooth', .22 * a, 52)
      tone(540, .46, 'triangle', .13 * a, 270, null, .02)
      tone(810, .32, 'sine', .08 * a, 420, null, .04)
      noiseBurst(.48, 1650, 1.8, .18 * a, 'bandpass')
    },
    trebuchet(x, y) {
      if (!gate('treb', 180)) return
      const a = atten(x, y)
      // Heavy timber counterweight drop + sling whip + distant rumble!
      tone(98, .28, 'sawtooth', .22 * a, 46)
      noiseBurst(.36, 980, 1.4, .28 * a)
      tone(62, .45, 'triangle', .24 * a, 28, null, .16)
    },
    balrog(kind, x, y) {
      if (!gate('balrog' + kind, 240)) return
      const a = atten(x, y)
      if (kind === 'emerge') {
        // Seismic subterranean magma rumble + demonic Balrog roar!
        tone(52, 1.55, 'sawtooth', .36 * a, 24)
        tone(78, 1.35, 'sawtooth', .24 * a, 42, null, .10)
        noiseBurst(1.45, 340, .85, .36 * a, 'lowpass')
        noiseBurst(.85, 1150, 1.4, .22 * a, 'bandpass', .18)
      } else {
        tone(68, .65, 'sawtooth', .28 * a, 34)
        noiseBurst(.55, 580, 1.0, .24 * a)
      }
    },
    rohirrimHorn(x, y) {
      const a = Math.max(.55, atten(x, y))
      // Glorious brass Horns of Rohan fanfare (rising heroic fifths + galloping hoof swell)!
      tone(220, .55, 'sawtooth', .16 * a, 224)
      tone(293.7, .65, 'sawtooth', .18 * a, 296, null, .24)
      tone(329.6, .85, 'sawtooth', .17 * a, 332, null, .50)
      tone(440, 1.35, 'sawtooth', .20 * a, 438, null, .72)
      tone(220, 1.35, 'triangle', .18 * a, 220, null, .72)
      noiseBurst(.85, 420, 1.1, .20 * a, 'lowpass', .35)
    },
    blackShipsReveal(x, y) {
      const a = Math.max(.60, atten(x, y))
      // Haunting spectral Oathbreaker horn & shimmering emerald ghostly chord!
      tone(146.8, 1.45, 'sawtooth', .19 * a, 145)
      tone(220, 1.45, 'triangle', .20 * a, 221, null, .10)
      tone(293.7, 1.55, 'sine', .18 * a, 440, null, .18)
      tone(587.3, 1.35, 'sine', .12 * a, 659.2, null, .26)
      noiseBurst(1.3, 1500, 2.4, .22 * a, 'bandpass', .12)
    },
    heroPower(k, x, y) {
      const a = atten(x, y)
      if (k === 42) { // Éomer: Forth Eorlingas brass horn + charge thunder!
        tone(293.7, .55, 'sawtooth', .18 * a, 440)
        tone(440, .85, 'triangle', .18 * a, 442, null, .20)
        noiseBurst(.55, 520, 1.0, .24 * a, 'lowpass', .12)
      } else if (k === 43) { // Éowyn: I Am No Man radiant silver blade-ring!
        tone(523.3, .55, 'triangle', .18 * a, 784)
        tone(784, .65, 'sine', .16 * a, 1046.5, null, .08)
        noiseBurst(.35, 2400, 2.0, .20 * a)
      } else if (k === 41) { // Balrog: Blazing Fire Whip crack + roaring inferno lash!
        tone(96, .78, 'sawtooth', .34 * a, 30)
        noiseBurst(.26, 2600, 1.8, .34 * a, 'bandpass', .08) // Sonic whip crack!
        noiseBurst(1.15, 680, .9, .32 * a, 'lowpass', .14)   // Roaring fire surge!
        tone(140, .42, 'triangle', .22 * a, 48, null, .10)
      } else if (k === 36) { // Gandalf: Radiant Blinding Light of Valinor choir & thunder!
        tone(440, 1.25, 'sine', .22 * a, 659.2); tone(659.2, 1.25, 'triangle', .18 * a, 880, null, .06)
        tone(880, 1.2, 'sine', .16 * a, 1318.5, null, .12); noiseBurst(1.1, 2200, 1.8, .22 * a)
      } else if (k === 33) { // Aragorn: ghostly Army of the Dead chord
        tone(220, 1.1, 'sine', .2 * a, 330); tone(330, 1.1, 'triangle', .18 * a, 494)
        noiseBurst(1.0, 1400, 2.5, .24 * a)
      } else if (k === 35) { // Witch-king: Morgul Doom terror thunder
        this.nazgul('screech', x, y); tone(58, 1.0, 'sawtooth', .32 * a, 28)
      } else if (k === 32) { // Legolas: Elven silver volley shimmer
        for (let i = 0; i < 4; i++) tone(960 + i * 180, .22, 'triangle', .12 * a, 620, null, i * .07)
      } else if (k === 31) { // Gimli: Dwarven Earthshatter slam
        tone(82, .48, 'triangle', .38 * a, 32); noiseBurst(.4, 480, 1.1, .3 * a, 'lowpass')
      } else { // Gothmog: Warhorn Barrage
        tone(86, .95, 'sawtooth', .24 * a, 74); noiseBurst(.55, 650, 1.1, .24 * a)
      }
    },
    explosion(x, y, size) {
      if (!gate('exp', 95)) return
      const a = atten(x, y) * clamp(size / 70, .5, 1.3)
      tone(88, .44, 'triangle', .32 * a, 26)
      noiseBurst(.52, 480, .9, .3 * a, 'lowpass')
    },
    ragdollHit(x, y, intensity = 1) {
      if (!gate('rag', 75)) return
      const a = atten(x, y) * clamp(intensity * .28, .08, .38)
      tone(74 + Math.random() * 26, .11, 'triangle', a, 32)
      noiseBurst(.12, 540, 1.2, a * .75, 'lowpass')
    },
    footstep(u, x, y) {
      if (!gate('step' + u.k, 160)) return
      const heavy = u.k === 28 || u.k === 29 || u.k === 41
      const a = atten(x, y) * (heavy ? .9 : .38)
      tone(heavy ? 54 : 110, .14, 'sine', .22 * a, 28)
    },
    gate(opening, x, y) {
      if (!gate('greatgate', 480)) return
      const a = atten(x, y) * .65
      if (a <= .02) return
      // Deep heavy iron-bound oak timber creak + stone bolt thud
      tone(opening ? 76 : 92, .42, 'sawtooth', .16 * a, opening ? 108 : 54)
      noiseBurst(.38, opening ? 320 : 240, 2.2, .14 * a, 'bandpass')
      if (!opening) tone(52, .18, 'triangle', .22 * a, 28, null, .34)
    },
    economy(kind) {
      if (kind === 'gold') { tone(660, .14, 'triangle', .16, 880, S.ui); tone(880, .18, 'triangle', .15, 1175, S.ui, .08) }
      else if (kind === 'iron') tone(520, .12, 'triangle', .12, 660, S.ui)
      else tone(440, .18, 'triangle', .16, 587, S.ui)
    },
    ui(kind, opts = {}) {
      const dark = opts.side === 'mordor'
      if (kind === 'select') tone(dark ? 280 : 420, .07, 'triangle', .11, dark ? 240 : 480, S.ui)
      else if (kind === 'select_group') tone(dark ? 320 : 520, .11, 'triangle', .13, dark ? 390 : 640, S.ui)
      else if (kind === 'order') tone(dark ? 240 : 380, .09, 'sine', .11, dark ? 310 : 460, S.ui)
      else if (kind === 'attack') tone(dark ? 190 : 310, .13, 'sawtooth', .12, dark ? 140 : 220, S.ui)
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
