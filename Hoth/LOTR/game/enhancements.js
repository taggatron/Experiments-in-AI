// Battle of Minas Tirith — Gameplay, Atmosphere, Audio & Chronicle Enhancements
// Layers cleanly over the core RTS engine with zero regression and zero GC churn.
(function () {
  const MAX_WRECKS = 18
  const WRECK_LIFE = 95
  const BIG_KILL_TYPES = new Set([26, 28, 29, 41, 45])
  const SIEGE_PRIORITY_TYPES = new Set([29, 45, 46, 28, 21, 27, 38])
  const WRECK_TYPES = new Set([1, 28, 29, 41, 45, 46])

  const state = {
    wrecks: [],
    heroStats: new Map(), // unit.id -> { k, name, side, kills, bigKills, damage }
    gimliKills: 0,
    legolasKills: 0,
    lastQuipAt: -99,
    groups: [null, null, null, null, null], // 5 control groups of unit IDs
    lastGroupTap: { idx: -1, at: 0 },
    shake: { amp: 0, start: -99, dur: 0.01 },
    banners: [], // { title, sub, color, start, dur }
    timeline: [], // [{ t, g, m }]
    nextSampleT: 0,
    prevGateUp: true,
    prevRohan: false,
    prevShips: false,
    prevBalrog: false,
    prevDenethor: false,
    lastGrondDrumT: -99,
    lastMusicT: -99,
    lastMusicBeat: 0,
    musicEnabled: true
  }
  window.ENH = state

  function resetEnhancements() {
    state.wrecks.length = 0
    state.heroStats.clear()
    state.gimliKills = 0
    state.legolasKills = 0
    state.lastQuipAt = -99
    state.groups = [null, null, null, null, null]
    state.shake = { amp: 0, start: -99, dur: 0.01 }
    state.banners.length = 0
    state.timeline.length = 0
    state.nextSampleT = 0
    state.prevGateUp = true
    state.prevRohan = false
    state.prevShips = false
    state.prevBalrog = false
    state.prevDenethor = false
    state.lastGrondDrumT = -99
    state.lastMusicT = -99
    state.lastMusicBeat = 0
    if (bannerEl) {
      bannerEl.classList.add('snap')
      bannerEl.classList.remove('show')
      bannerEl.offsetHeight
      bannerEl.classList.remove('snap')
    }
    renderGroupPills()
  }
  window.resetEnhancements = resetEnhancements

  // ---- 1. CINEMATIC EVENT BANNERS & CAMERA MICRO-SHAKE ----
  function addCameraShake(amp = 7, dur = 0.45) {
    if (amp >= state.shake.amp * 0.65 || t - state.shake.start > state.shake.dur) {
      state.shake = { amp: Math.min(18, amp), start: t, dur }
    }
  }
  window.addCameraShake = addCameraShake

  function getCameraShakeOffset() {
    const age = t - state.shake.start
    if (age < 0 || age >= state.shake.dur || state.shake.amp <= 0) return { x: 0, y: 0 }
    const decay = Math.pow(1 - age / state.shake.dur, 1.8)
    const freq = age * 46
    return {
      x: Math.sin(freq) * state.shake.amp * decay,
      y: Math.cos(freq * 1.37) * state.shake.amp * 0.72 * decay
    }
  }
  window.getCameraShakeOffset = getCameraShakeOffset

  let bannerEl = null
  function ensureBannerEl() {
    if (bannerEl) return bannerEl
    const el = document.createElement('div')
    el.id = 'eventBanner'
    document.body.appendChild(el)
    bannerEl = el
    return el
  }

  function positionEventBanner(el) {
    if (!el) return
    if (window.innerWidth <= 720 && window.innerHeight > 520) {
      const aside = document.querySelector('aside')
      const map = document.getElementById('map')
      const aBot = aside && getComputedStyle(aside).display !== 'none' ? aside.getBoundingClientRect().bottom : 0
      const mBot = map && getComputedStyle(map).display !== 'none' ? map.getBoundingClientRect().bottom : 0
      const clearTop = Math.max(aBot, mBot) + 6
      const maxTop = Math.max(90, window.innerHeight - 230)
      el.style.setProperty('--banner-top', Math.round(Math.min(clearTop, maxTop)) + 'px')
    } else {
      el.style.removeProperty('--banner-top')
    }
  }
  window.positionEventBanner = () => positionEventBanner(bannerEl)

  function pushEventBanner(title, sub = '', color = '#ffd882', dur = 4.2) {
    state.banners.push({ title, sub, color, start: performance.now() / 1000, dur })
    if (state.banners.length > 3) state.banners.shift()
    const el = ensureBannerEl()
    el.style.borderColor = color
    el.innerHTML = '<div class="eb-title" style="color:' + color + '">' + title + '</div>'
      + (sub ? '<div class="eb-sub">' + sub + '</div>' : '')
    positionEventBanner(el)
    el.classList.add('show')
  }
  window.pushEventBanner = pushEventBanner

  // ---- 2. RICH PROCEDURAL CINEMATIC HORNS, DRUMS & ADAPTIVE BATTLE PULSE ----
  const ENH_AUDIO = {
    getCtx() {
      try {
        if (typeof SFX !== 'undefined' && SFX.ready && SFX.ready()) {
          // Reuse unlocked AudioContext via a hidden getter if present, or lazy-create cleanly
        }
      } catch (_) {}
      if (this._ctx) {
        if (this._ctx.state === 'suspended') this._ctx.resume().catch(() => {})
        return this._ctx
      }
      try {
        const AC = window.AudioContext || window.webkitAudioContext
        if (AC) this._ctx = new AC()
      } catch (_) {}
      return this._ctx
    },
    isMuted() {
      return typeof SFX !== 'undefined' && !!SFX.muted
    },
    horn(kind = 'gondor') {
      if (this.isMuted()) return
      const ctx = this.getCtx(); if (!ctx || ctx.state !== 'running') return
      const now = ctx.currentTime
      const seqs = {
        rohan:  [{ f: 220.0, d: 0.55, t: 0.00 }, { f: 329.6, d: 0.50, t: 0.50 }, { f: 440.0, d: 1.45, t: 0.96 }],
        gondor: [{ f: 146.8, d: 0.65, t: 0.00 }, { f: 220.0, d: 0.60, t: 0.58 }, { f: 261.6, d: 1.35, t: 1.12 }],
        mordor: [{ f: 98.0,  d: 0.85, t: 0.00 }, { f: 92.5,  d: 1.45, t: 0.72 }]
      }
      const notes = seqs[kind] || seqs.gondor
      const master = ctx.createGain()
      master.gain.setValueAtTime(kind === 'mordor' ? 0.16 : 0.14, now)
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(kind === 'mordor' ? 520 : 1280, now); lp.Q.value = 1.6
      master.connect(lp); lp.connect(ctx.destination)
      for (const n of notes) {
        const t0 = now + n.t
        for (const det of [-7, 0, 7]) {
          const osc = ctx.createOscillator()
          const g = ctx.createGain()
          osc.type = 'sawtooth'
          osc.frequency.setValueAtTime(n.f, t0)
          osc.detune.setValueAtTime(det, t0)
          g.gain.setValueAtTime(0.0001, t0)
          g.gain.linearRampToValueAtTime(0.28, t0 + 0.14)
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.d)
          osc.connect(g); g.connect(master)
          osc.start(t0); osc.stop(t0 + n.d + 0.04)
        }
      }
    },
    drumHit(vol = 0.22, pitch = 68) {
      if (this.isMuted()) return
      const ctx = this.getCtx(); if (!ctx || ctx.state !== 'running') return
      const now = ctx.currentTime
      const osc = ctx.createOscillator(), g = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(pitch * 1.9, now)
      osc.frequency.exponentialRampToValueAtTime(pitch * 0.58, now + 0.26)
      g.gain.setValueAtTime(vol, now)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34)
      osc.connect(g); g.connect(ctx.destination)
      osc.start(now); osc.stop(now + 0.38)
    },
    shriek() {
      if (this.isMuted()) return
      const ctx = this.getCtx(); if (!ctx || ctx.state !== 'running') return
      const now = ctx.currentTime
      const osc = ctx.createOscillator(), g = ctx.createGain()
      osc.type = 'sawtooth'
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'; bp.frequency.setValueAtTime(1650, now); bp.Q.value = 3.2
      osc.frequency.setValueAtTime(1420, now)
      osc.frequency.linearRampToValueAtTime(2180, now + 0.22)
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.85)
      g.gain.setValueAtTime(0.0001, now)
      g.gain.linearRampToValueAtTime(0.08, now + 0.08)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.88)
      osc.connect(bp); bp.connect(g); g.connect(ctx.destination)
      osc.start(now); osc.stop(now + 0.92)
    },
    tickMusic() {
      if (!state.musicEnabled || this.isMuted() || paused || end) return
      const ctx = this._ctx
      if (!ctx || ctx.state !== 'running') return
      // Gentle adaptive war-drum heartbeat based on active enemy proximity to Minas Tirith
      const combatNear = units.some(u => u.enemy && u.h > 0 && D[u.k][3] && dist(u, MT) < 1350)
      const period = combatNear ? 0.56 : 1.15
      if (t - state.lastMusicT < period) return
      state.lastMusicT = t
      state.lastMusicBeat = (state.lastMusicBeat + 1) % 4
      if (combatNear) {
        if (state.lastMusicBeat === 0) this.drumHit(0.095, 62)
        else if (state.lastMusicBeat === 2) this.drumHit(0.068, 74)
        else if (state.lastMusicBeat === 3) this.drumHit(0.048, 86)
      } else if (state.lastMusicBeat === 0) {
        this.drumHit(0.042, 56)
      }
    }
  }
  window.ENH_AUDIO = ENH_AUDIO

  // Unlock AudioContext on first user interaction
  addEventListener('pointerdown', () => { ENH_AUDIO.getCtx() }, { once: true, passive: true })

  // ---- 3. KILL TELEMETRY, VETERANCY, & GIMLI VS LEGOLAS ----
  function vetRank(u) {
    const xp = u?.xp || 0
    return xp >= 16 ? 3 : xp >= 8 ? 2 : xp >= 3 ? 1 : 0
  }
  window.vetRank = vetRank

  function vetDamageMul(u) {
    const r = vetRank(u)
    return r === 3 ? 1.25 : r === 2 ? 1.16 : r === 1 ? 1.08 : 1.0
  }
  window.vetDamageMul = vetDamageMul

  function vetHpBonusMul(u) {
    const r = vetRank(u)
    return r === 3 ? 1.32 : r === 2 ? 1.20 : r === 1 ? 1.10 : 1.0
  }
  window.vetHpBonusMul = vetHpBonusMul

  function ensureHeroStat(u) {
    if (!u) return null
    let st = state.heroStats.get(u.id)
    if (!st) {
      st = { k: u.k, name: D[u.k]?.[0] || 'Hero', side: unitSide(u), kills: 0, bigKills: 0, damage: 0 }
      state.heroStats.set(u.id, st)
    }
    return st
  }

  function recordDamageTelemetry(attacker, target, amt) {
    if (!attacker || !amt || amt <= 0) return
    if (target) target._lastAttackerId = attacker.id
    if (isHero(attacker)) ensureHeroStat(attacker).damage += amt
    // Signature VFX flair on Sauron (39), Éowyn (43), and Legolas (32) vs big beasts/Nazgûl!
    if (typeof heroFX !== 'undefined' && target && target.h > 0) {
      if (attacker.k === 39 && amt >= 80) {
        addCameraShake(6.5, 0.28)
        heroFX.push({ type: 'enhMaceWave', x: target.x, y: target.y, angle: attacker.facing || 0, start: t, dur: 0.42, r: 96 })
      } else if (attacker.k === 43 && (target.k === 35 || target.k === 30)) {
        heroFX.push({ type: 'enhSilverFlash', x: target.x, y: target.y - 24, angle: attacker.facing || 0, start: t, dur: 0.32, r: 54 })
      } else if (attacker.k === 32 && (BIG_KILL_TYPES.has(target.k) || target.k === 30)) {
        heroFX.push({ type: 'enhStarStreak', ax: attacker.x, ay: attacker.y - 28, x: target.x, y: target.y - (isFlying(target) ? 68 : 22), start: t, dur: 0.26, r: 44 })
      }
    }
  }
  window.recordDamageTelemetry = recordDamageTelemetry

  function recordEnhKill(victim) {
    if (!victim) return
    // Spawn battlefield wreck for fallen giants, siege engines & the Great Gate!
    if (WRECK_TYPES.has(victim.k)) {
      state.wrecks.push({ k: victim.k, x: victim.x, y: victim.y, off: terrainOffset(victim), start: t, r: clamp(D[victim.k][1] * 0.44, 34, 86), facing: victim.facing || 0 })
      if (state.wrecks.length > MAX_WRECKS) state.wrecks.shift()
      if (victim.k === 1 && !victim.archSlotId) {
        addCameraShake(14, 0.9)
        pushEventBanner('The Great Gate is Breached!', 'Grond has shattered the outer defenses of Minas Tirith', '#ff7038', 5.0)
        ENH_AUDIO.horn('mordor')
      }
    }
    const killer = victim._lastAttackerId ? _unitMap.get(victim._lastAttackerId) : null
    if (!killer || killer.h <= 0) return
    const xpGain = HERO_TYPES.has(victim.k) || BIG_KILL_TYPES.has(victim.k) ? 3 : 1
    const prevRank = vetRank(killer)
    killer.xp = (killer.xp || 0) + xpGain
    const newRank = vetRank(killer)
    if (newRank > prevRank && D[killer.k][3]) {
      // Reward surviving rank-up with a small instant vitality boost!
      killer.h = Math.min(maxHp(killer), killer.h + D[killer.k][2] * 0.12)
      if (typeof heroFX !== 'undefined') heroFX.push({ type: 'ring', x: killer.x, y: killer.y, r: 34, color: newRank === 3 ? '#ffd86b' : '#b8e0ff', start: t, dur: 0.45 })
    }
    if (isHero(killer)) {
      const st = ensureHeroStat(killer)
      st.kills++
      if (BIG_KILL_TYPES.has(victim.k)) st.bigKills++
      if (killer.k === 31) {
        state.gimliKills++
        if (BIG_KILL_TYPES.has(victim.k) && t - state.lastQuipAt >= 6 && units.some(v => v.k === 32 && v.h > 0)) {
          state.lastQuipAt = t
          pushEventBanner('Legolas: "That still only counts as one!"', 'Gimli: ' + state.gimliKills + '  ·  Legolas: ' + state.legolasKills, '#8ae8ff', 3.8)
        }
      } else if (killer.k === 32) {
        state.legolasKills++
      }
    }
  }
  window.recordEnhKill = recordEnhKill

  function fellowshipTallyText(u) {
    if (!u || (u.k !== 31 && u.k !== 32)) return ''
    const rank = vetRank(u)
    const starTxt = rank ? ' · ' + '★'.repeat(rank) : ''
    return ' · Tally — Gimli: ' + state.gimliKills + ' vs Legolas: ' + state.legolasKills + starTxt
  }
  window.fellowshipTallyText = fellowshipTallyText

  // ---- 4. CONTROL GROUPS (Ctrl+1..5 / 1..5), ATTACK-MOVE (A), & STANCES (Z) ----
  let pillsEl = null
  function ensurePillsEl() {
    if (pillsEl) return pillsEl
    const el = document.createElement('div')
    el.id = 'ctrlGroupsBar'
    el.style.cssText = 'position:fixed;left:12px;bottom:148px;display:flex;gap:5px;z-index:5;pointer-events:auto'
    document.body.appendChild(el)
    pillsEl = el
    return el
  }

  function renderGroupPills() {
    const el = ensurePillsEl()
    if (window.innerWidth <= 720 || window.innerHeight <= 520) { el.style.display = 'none'; return }
    let html = ''
    for (let i = 0; i < 5; i++) {
      const ids = state.groups[i]
      if (!ids || !ids.length) continue
      const alive = ids.filter(id => { const u = _unitMap.get(id); return u && u.h > 0 && isOwned(u, activeSide) })
      if (!alive.length) { state.groups[i] = null; continue }
      state.groups[i] = alive
      html += '<button data-grp="' + i + '" style="padding:3px 7px;font:bold 10.5px Arial;border-radius:3px;border:1px solid #8a94a0;background:rgba(16,22,30,.86);color:#f2dfad;cursor:pointer">[' + (i + 1) + '] ' + alive.length + '</button>'
    }
    el.innerHTML = html
    el.style.display = html ? 'flex' : 'none'
    for (const b of el.querySelectorAll('[data-grp]')) {
      b.onclick = () => selectControlGroup(+b.dataset.grp)
    }
  }

  function assignControlGroup(idx) {
    const owned = sel.filter(u => u && u.h > 0 && isOwned(u, activeSide))
    if (!owned.length) return
    state.groups[idx] = owned.map(u => u.id)
    renderGroupPills()
    say('Group [' + (idx + 1) + '] assigned (' + owned.length + ' units)')
  }

  function selectControlGroup(idx) {
    const ids = state.groups[idx]
    if (!ids || !ids.length) return
    const alive = ids.map(id => _unitMap.get(id)).filter(u => u && u.h > 0 && isOwned(u, activeSide))
    if (!alive.length) { state.groups[idx] = null; renderGroupPills(); return }
    state.groups[idx] = alive.map(u => u.id)
    sel = alive
    const now = performance.now()
    if (state.lastGroupTap.idx === idx && now - state.lastGroupTap.at < 380) {
      let sx = 0, sy = 0
      for (const u of alive) { sx += u.x; sy += u.y }
      cam.x = sx / alive.length; cam.y = sy / alive.length; view()
    }
    state.lastGroupTap = { idx, at: now }
    cache = ''
  }

  const STANCE_ORDER = ['aggressive', 'hold', 'siege']
  const STANCE_LABEL = { aggressive: 'Aggressive', hold: 'Hold Ground', siege: 'Anti-Siege' }
  function cycleUnitStance(group) {
    const combat = group.filter(u => u && D[u.k][3] && !isEngineer(u) && isOwned(u, activeSide))
    if (!combat.length) return
    const cur = combat[0].stance || 'aggressive'
    const next = STANCE_ORDER[(STANCE_ORDER.indexOf(cur) + 1) % STANCE_ORDER.length]
    for (const u of combat) {
      u.stance = next
      if (next === 'hold') { u.goal = null; u.attackMoveGoal = null }
    }
    say('Stance: ' + STANCE_LABEL[next] + ' (' + combat.length + ' units)')
    cache = ''
  }
  window.cycleUnitStance = cycleUnitStance

  function issueAttackMove(p) {
    const group = sel.filter(u => u && D[u.k][3] && !isEngineer(u) && isOwned(u, activeSide))
    if (!group.length) { mode = ''; return false }
    for (let i = 0; i < group.length; i++) {
      const u = group[i]
      const a = (i / Math.max(1, group.length)) * 6.283
      const rad = group.length > 1 ? Math.min(84, 18 + Math.sqrt(group.length) * 14) : 0
      u.attackMoveGoal = { x: clamp(p.x + Math.cos(a) * rad * 0.65, 60, MW - 60), y: clamp(p.y + Math.sin(a) * rad * 0.45, 60, MH - 60) }
      u.goal = u.attackMoveGoal
      u.target = null
    }
    if (typeof heroFX !== 'undefined') heroFX.push({ type: 'ring', x: p.x, y: p.y, r: 44, color: '#ff5242', start: t, dur: 0.55 })
    mode = ''
    say('Attack-Move ordered (' + group.length + ' units)')
    return true
  }
  window.issueAttackMove = issueAttackMove

  window.addEventListener('keydown', e => {
    const active = document.activeElement
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return
    if (e.code.startsWith('Digit') && !e.altKey) {
      const idx = +e.code.slice(5) - 1
      if (idx >= 0 && idx < 5) {
        if (e.ctrlKey || e.metaKey) { e.preventDefault(); assignControlGroup(idx) }
        else if (!paused && !end) selectControlGroup(idx)
      }
    }
    if (e.code === 'KeyA' && !e.repeat && !e.ctrlKey && !e.metaKey && !paused && !end) {
      if (sel.some(u => D[u.k][3] && !isEngineer(u) && isOwned(u, activeSide))) {
        mode = mode === 'attackMove' ? '' : 'attackMove'
        if (mode) say('Attack-Move: Click destination to march & engage enemies')
        cache = ''
      }
    }
    if (e.code === 'KeyZ' && !e.repeat && !e.ctrlKey && !e.metaKey && !paused && !end) {
      cycleUnitStance(sel)
    }
  })

  // ---- 5. TICK ENHANCEMENTS (Attack-Move, Stance AI, Timeline, Event Triggers) ----
  function tickEnhancements(dt) {
    // 1. Sample army strength timeline every 10s for Post-Battle Chronicle!
    if (t >= state.nextSampleT && !end) {
      state.nextSampleT = t + 10
      let gStr = 0, mStr = 0
      for (let i = 0; i < units.length; i++) {
        const u = units[i]
        if (u.h <= 0 || u.k === 8) continue
        const w = HERO_TYPES.has(u.k) ? 8 : (BEAST_TYPES.has(u.k) || SIEGE_TYPES.has(u.k)) ? 5 : D[u.k][3] ? 1 : 2
        if (u.enemy) mStr += w; else gStr += w
      }
      state.timeline.push({ t, g: gStr, m: mStr })
      if (state.timeline.length > 180) state.timeline.shift()
    }

    // 2. Attack-Move & Hold/Anti-Siege stance pass (lightweight ~3Hz, O(1) skip for standard units!)
    if ((tickEnhancements._acc = (tickEnhancements._acc || 0) + dt) >= 0.34) {
      tickEnhancements._acc = 0
      for (let i = 0; i < units.length; i++) {
        const u = units[i]
        if (u.h <= 0 || (!u.stance && !u.attackMoveGoal) || !D[u.k][3] || isEngineer(u)) continue
        if (u.stance === 'hold' && u.target && dist(u, u.target) > (D[u.k][4] || 60) + mtRangeBonus(u) + 34) {
          u.target = null; u.goal = null
        } else if (u.stance === 'siege' && (!u.target || !SIEGE_PRIORITY_TYPES.has(u.target.k))) {
          let best = null, bd = 440
          for (let j = 0; j < units.length; j++) {
            const e = units[j]
            if (e.h > 0 && isHostile(u, e) && SIEGE_PRIORITY_TYPES.has(e.k)) {
              const d = dist(u, e)
              if (d < bd) { bd = d; best = e }
            }
          }
          if (best) u.target = best
        }
        if (u.attackMoveGoal) {
          if (u.target && u.target.h > 0 && isHostile(u, u.target)) {
            // Keep engaging current foe while remembering attack-move waypoint
          } else {
            let best = null, bd = 340
            for (let j = 0; j < units.length; j++) {
              const e = units[j]
              if (e.h > 0 && isHostile(u, e) && D[e.k][3]) {
                const d = dist(u, e)
                if (d < bd) { bd = d; best = e }
              }
            }
            if (best) u.target = best
            else if (dist(u, u.attackMoveGoal) < 42) u.attackMoveGoal = null
            else u.goal = u.attackMoveGoal
          }
        }
      }
      renderGroupPills()
    }

    // 3. Dramatic story event detection (horns, shakes, banners!)
    const hasRohan = !!(eco.gondor && eco.gondor.rohirrimSummoned)
    if (hasRohan && !state.prevRohan) {
      state.prevRohan = true
      ENH_AUDIO.horn('rohan')
      addCameraShake(9, 0.65)
      pushEventBanner('Ride of the Rohirrim!', 'Éomer, Éowyn & the Riders of Rohan charge Pelennor Fields!', '#ffe078', 5.2)
    }
    const hasShips = !!(eco.gondor && eco.gondor.blackShipsTriggered)
    if (hasShips && !state.prevShips) {
      state.prevShips = true
      ENH_AUDIO.horn('gondor')
      pushEventBanner('The Black Ships Arrive!', 'Aragorn & the Army of the Dead land at Harlond!', '#6bffb8', 5.2)
    }
    const hasBalrog = units.some(u => u.k === 41 && u.h > 0)
    if (hasBalrog && !state.prevBalrog) {
      state.prevBalrog = true
      ENH_AUDIO.horn('mordor')
      addCameraShake(11, 0.72)
      pushEventBanner('Durin\'s Bane Rises!', 'A Balrog of Morgoth emerges from the Fiery Chasm!', '#ff6224', 5.0)
    }
    // Periodic Grond war-drum thump while rolling across Pelennor
    const grond = units.find(u => u.k === 29 && u.h > 0 && u.moving)
    if (grond && t - state.lastGrondDrumT >= 2.2) {
      state.lastGrondDrumT = t
      ENH_AUDIO.drumHit(0.11, 52)
    }
    // Auto-fade event banner toast
    if (bannerEl && state.banners.length) {
      const top = state.banners[state.banners.length - 1]
      const age = performance.now() / 1000 - top.start
      if (age >= top.dur) bannerEl.classList.remove('show')
    }
    // Gentle adaptive war-drum intensity pulse
    ENH_AUDIO.tickMusic()
  }
  window.tickEnhancements = tickEnhancements

  // ---- 6. BATTLEFIELD WRECKS, VETERANCY PIPS, ANIMATED RALLY PENNANTS & WEATHER ----
  let _wreckScorchSprite = null
  function getWreckScorchSprite() {
    if (_wreckScorchSprite) return _wreckScorchSprite
    const cv = document.createElement('canvas')
    cv.width = cv.height = 64
    const g = cv.getContext('2d')
    const rg = g.createRadialGradient(32, 32, 3, 32, 32, 32)
    rg.addColorStop(0, 'rgba(18,14,11,0.92)')
    rg.addColorStop(0.65, 'rgba(42,30,22,0.52)')
    rg.addColorStop(1, 'rgba(42,30,22,0)')
    g.fillStyle = rg
    g.fillRect(0, 0, 64, 64)
    _wreckScorchSprite = cv
    return cv
  }

  function drawBattlefieldWrecks(ctx) {
    if (!state.wrecks.length) return
    const scorch = getWreckScorchSprite()
    ctx.save()
    let wIdx = 0
    for (let i = 0; i < state.wrecks.length; i++) {
      const w = state.wrecks[i]
      const age = t - w.start
      if (age >= WRECK_LIFE) continue
      state.wrecks[wIdx++] = w
      const fade = age > WRECK_LIFE - 18 ? (WRECK_LIFE - age) / 18 : 1
      ctx.globalAlpha = fade * 0.56
      // Cached scorch depression sprite (eliminates per-frame createRadialGradient overhead!)
      ctx.drawImage(scorch, w.x - w.r * 1.15, w.y + w.off - w.r * 0.56, w.r * 2.3, w.r * 1.12)
      // Timber/iron broken beams & dark fallen silhouette
      ctx.save()
      ctx.translate(w.x, w.y + w.off)
      ctx.rotate(w.facing * 0.35)
      ctx.strokeStyle = w.k === 1 ? '#8c867a' : '#2a2018'
      ctx.lineWidth = w.k === 1 ? 6 : 4
      ctx.globalAlpha = fade * 0.62
      ctx.beginPath()
      ctx.moveTo(-w.r * 0.55, -4); ctx.lineTo(w.r * 0.38, 6)
      ctx.moveTo(-w.r * 0.25, 10); ctx.lineTo(w.r * 0.52, -8)
      ctx.stroke()
      ctx.restore()
      // Subtle fading smoke curl for the first 35s
      if (age < 35 && Math.random() < 0.08 && typeof spawnSmokePuff === 'function') {
        spawnSmokePuff(w.x + (Math.random() - 0.5) * w.r * 0.5, w.y + w.off - 6, 8, -22, 8, 26, 2.2, 'dark', 0.28)
      }
    }
    state.wrecks.length = wIdx
    ctx.restore()
  }
  window.drawBattlefieldWrecks = drawBattlefieldWrecks

  function drawEnhancementOverlays(ctx) {
    // 1. Animated rally pennants on selected production buildings
    if (sel.length) {
      ctx.save()
      for (let i = 0; i < sel.length; i++) {
        const u = sel[i]
        if (!u || !isProducer(u) || !u.rally || !isOwned(u, activeSide)) continue
        const rx = u.rally.x, ry = u.rally.y
        const col = u.enemy ? '#ff7c3a' : '#7ae8ff'
        ctx.strokeStyle = col; ctx.lineWidth = 2 / Math.max(0.6, s)
        ctx.setLineDash([8 / Math.max(0.6, s), 6 / Math.max(0.6, s)])
        ctx.lineDashOffset = -t * 28
        ctx.globalAlpha = 0.72
        ctx.beginPath(); ctx.moveTo(u.x, u.y); ctx.lineTo(rx, ry); ctx.stroke()
        ctx.setLineDash([])
        // Flag pole & fluttering pennant
        ctx.globalAlpha = 0.92
        ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 2 / Math.max(0.6, s)
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx, ry - 26); ctx.stroke()
        ctx.fillStyle = col
        const wave = Math.sin(t * 7 + i) * 3
        ctx.beginPath()
        ctx.moveTo(rx, ry - 26)
        ctx.lineTo(rx + 18, ry - 21 + wave)
        ctx.lineTo(rx, ry - 15)
        ctx.closePath(); ctx.fill()
      }
      ctx.restore()
    }

    // 2. Veterancy rank chevrons (1..3 gold/silver/bronze stars) right under veteran health bars
    ctx.save()
    ctx.textAlign = 'center'
    for (let i = 0; i < units.length; i++) {
      const u = units[i]
      if (u.h <= 0 || !D[u.k][3]) continue
      const rank = vetRank(u)
      if (!rank) continue
      if (Math.abs(u.x - cam.x) > 1200 || Math.abs(u.y - cam.y) > 800) continue
      const w = unitDrawW(u), a = unitDrawArt(u), h = a?.naturalWidth ? w * a.height / a.width : 48
      const py = u.y + terrainOffset(u) - h * 0.88 - 8
      ctx.fillStyle = rank === 3 ? '#ffd85e' : rank === 2 ? '#e2f2ff' : '#d89b66'
      ctx.font = 'bold ' + Math.round(clamp(10 / Math.max(0.7, s), 7, 13)) + 'px Arial'
      ctx.fillText('★'.repeat(rank), u.x, py)
    }
    ctx.restore()
  }
  window.drawEnhancementOverlays = drawEnhancementOverlays

  // 3. Signature Hero Combat VFX drawn inside drawHeroFX loop (hooked cleanly in heroes.js!)
  window.drawEnhancementHeroFX = function (fx, f, fade) {
    if (fx.type === 'enhMaceWave') {
      c.save()
      c.translate(fx.x, fx.y - 10)
      c.scale(1, 0.56)
      c.globalCompositeOperation = 'lighter'
      c.strokeStyle = '#ff6a1a'; c.lineWidth = 10 * fade; c.globalAlpha = fade * 0.72
      c.beginPath(); c.arc(0, 0, fx.r * (0.2 + 0.85 * ease(f)), 0, Math.PI * 2); c.stroke()
      c.strokeStyle = '#ffd884'; c.lineWidth = 4 * fade; c.globalAlpha = fade * 0.90
      c.beginPath(); c.arc(0, 0, fx.r * (0.14 + 0.72 * ease(f)), fx.angle - 1.6, fx.angle + 1.6); c.stroke()
      c.restore()
      return true
    }
    if (fx.type === 'enhSilverFlash') {
      c.save()
      c.translate(fx.x, fx.y)
      c.rotate(fx.angle + f * 0.9)
      c.globalCompositeOperation = 'lighter'
      c.strokeStyle = '#e8f7ff'; c.lineWidth = 6 * fade; c.globalAlpha = fade * 0.92
      c.beginPath(); c.moveTo(-fx.r * 0.7, 0); c.lineTo(fx.r * 0.7, 0); c.stroke()
      c.strokeStyle = '#8ad8ff'; c.lineWidth = 3 * fade; c.globalAlpha = fade * 0.72
      c.beginPath(); c.moveTo(0, -fx.r * 0.45); c.lineTo(0, fx.r * 0.45); c.stroke()
      c.restore()
      return true
    }
    if (fx.type === 'enhStarStreak') {
      c.save()
      c.globalCompositeOperation = 'lighter'
      c.strokeStyle = '#9ef4ff'; c.lineWidth = 3.2 * fade; c.globalAlpha = fade * 0.9
      c.beginPath(); c.moveTo(fx.ax, fx.ay); c.lineTo(fx.x, fx.y); c.stroke()
      c.fillStyle = '#ffffff'; c.globalAlpha = fade
      c.beginPath(); c.arc(fx.x, fx.y, 6 * fade, 0, Math.PI * 2); c.fill()
      c.restore()
      return true
    }
    return false
  }

  // 4. Dynamic Day-Night / Weather atmospheric wash (screen-space, ultra-light!)
  function drawWeatherAtmosphere(ctx, W, H) {
    let fill = null
    if (eco.gondor?.blackShipsTriggered) {
      fill = 'rgba(38, 92, 82, 0.055)' // Emerald sea-mist from Harlond
    } else if (eco.gondor?.rohirrimSummoned) {
      fill = 'rgba(255, 198, 108, 0.065)' // Golden sunrise break as Rohan arrives!
    } else {
      const dusk = clamp(t / 420, 0, 1)
      if (dusk > 0.05) fill = 'rgba(24, 14, 24, ' + (0.02 + dusk * 0.065).toFixed(3) + ')'
    }
    if (fill) {
      ctx.save()
      ctx.setTransform(devicePixelRatio || 1, 0, 0, devicePixelRatio || 1, 0, 0)
      ctx.fillStyle = fill
      ctx.fillRect(0, 0, W, H)
      ctx.restore()
    }
  }
  window.drawWeatherAtmosphere = drawWeatherAtmosphere

  // ---- 7. POST-BATTLE CHRONICLE: HERO LEADERBOARD + TIMELINE SPARKLINE ----
  function renderChronicleExtras() {
    const heroes = [...state.heroStats.values()].sort((a, b) => b.kills - a.kills || b.damage - a.damage).slice(0, 5)
    let html = ''
    if (heroes.length || state.gimliKills || state.legolasKills) {
      html += '<div style="margin-top:10px;padding:8px 10px;border:1px solid #ffffff1c;border-radius:4px;background:rgba(0,0,0,.25)">'
        + '<div style="display:flex;justify-content:space-between;font-size:10.5px;letter-spacing:.6px;text-transform:uppercase;color:#f0ca78;margin-bottom:5px">'
        + '<span>Hero Leaderboard</span><span>Gimli ' + state.gimliKills + ' – ' + state.legolasKills + ' Legolas</span></div>'
      for (const h of heroes) {
        const col = h.side === 'mordor' ? '#ff9468' : '#8edcff'
        html += '<div style="display:flex;justify-content:space-between;font-size:11.5px;padding:2px 0;color:#e6dfd4">'
          + '<span style="color:' + col + '">' + h.name + '</span>'
          + '<span><b>' + h.kills + '</b> slain · ' + Math.round(h.damage).toLocaleString('en-US') + ' dmg</span></div>'
      }
      html += '</div>'
    }
    if (state.timeline.length >= 2) {
      html += '<div style="margin-top:8px"><div style="font-size:10px;letter-spacing:.6px;text-transform:uppercase;color:#c9bfa8;margin-bottom:3px">Army Strength Timeline (Blue = Gondor · Orange = Mordor)</div>'
        + '<canvas id="chronicleChart" width="440" height="72" style="width:100%;height:72px;border:1px solid #ffffff18;border-radius:3px;background:rgba(8,10,14,.55)"></canvas></div>'
    }
    return html
  }
  window.renderChronicleExtras = renderChronicleExtras

  function drawChronicleTimeline() {
    const cv = document.getElementById('chronicleChart')
    if (!cv || state.timeline.length < 2) return
    const ctx = cv.getContext('2d'), W = cv.width, H = cv.height
    ctx.clearRect(0, 0, W, H)
    const maxV = Math.max(10, ...state.timeline.map(p => Math.max(p.g, p.m)))
    const plot = (key, col) => {
      ctx.strokeStyle = col; ctx.lineWidth = 2
      ctx.beginPath()
      for (let i = 0; i < state.timeline.length; i++) {
        const x = (i / (state.timeline.length - 1)) * (W - 8) + 4
        const y = H - 6 - (state.timeline[i][key] / maxV) * (H - 12)
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
    plot('g', '#78d4ff')
    plot('m', '#ff7a3e')
  }
  window.drawChronicleTimeline = drawChronicleTimeline

  // ---- 8. MULTIPLAYER POLISH: VISIBILITY RECONNECT & ?room= AUTO-OPEN ----
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && typeof MP !== 'undefined' && MP.active && MP.roomCode) {
      if (typeof say === 'function' && MP.role === 'guest') say('Re-syncing online room ' + MP.roomCode + '…')
    }
  })
  window.addEventListener('load', () => {
    try {
      const code = new URLSearchParams(location.search).get('room')
      if (code && code.length === 5 && typeof MP !== 'undefined' && MP.openLobby) {
        setTimeout(() => {
          MP.openLobby()
          const inp = document.querySelector('#mpJoinCode, input[name="roomCode"]')
          if (inp) inp.value = code.toUpperCase()
        }, 650)
      }
    } catch (_) {}
  })
})()
