// Base Upgrade Tiers (Lv 1 -> 2 -> 3) and Iconic Lord of the Rings Heroes:
// Good: Gimli (Lv2 + Barracks), Legolas (Lv2 + Archery Range), Aragorn (Lv3 Citadel)
// Sauron: Gothmog (Lv2 War Camp), Witch-king of Angmar (Lv3 War Camp)
const BASE_UPGRADES = {
  2: { gold: 220, iron: 110, time: 10, hpBonus: 550, label: 'Tier II Stronghold' },
  3: { gold: 340, iron: 170, time: 14, hpBonus: 800, label: 'Tier III Sovereign' }
}

const HERO_INFO = {
  31: {
    side: 'gondor', reqLevel: 2, reqBuilding: 3,
    powerName: 'Axe Leap & Earthshatter',
    powerDesc: 'Leaps into foes with thunderous Dwarven slam · 195 AoE dmg (290 vs Trolls/Mûmakil/Grond) & 3.5s stun',
    cooldown: 16, range: 260, radius: 135, color: '#ffad42',
    passive: 'Dwarven Mail (-40% dmg taken) & +50% dmg vs Trolls & Mûmakil'
  },
  32: {
    side: 'gondor', reqLevel: 2, reqBuilding: 4,
    powerName: 'Starlight Arrow Volley',
    powerDesc: 'Triple-wave silver Elven arrow storm · 215 AoE dmg (310 vs Mûmakil & Nazgûl) & slow/stun',
    cooldown: 15, range: 430, radius: 135, color: '#78e8ff',
    passive: 'Elven Keen Eye (extreme range) & +65% dmg vs Mûmakil, Trolls & Nazgûl'
  },
  33: {
    side: 'gondor', reqLevel: 3, reqBuilding: 0,
    powerName: 'Army of the Dead',
    powerDesc: 'Summons spectral emerald Oathbreakers surging through target · 255 AoE dmg, 4s terror stun & King\'s Valor',
    cooldown: 18, range: 340, radius: 185, color: '#42ff9e',
    passive: 'Flame of the West (+22% nearby Good attack rate, -18% dmg taken, gentle heal)'
  },
  34: {
    side: 'mordor', reqLevel: 2, reqBuilding: 0,
    powerName: 'Warhorn Barrage',
    powerDesc: 'Flaming Mordor siege bombardment (185 AoE dmg) + Battle Frenzy (+35% attack/speed) for nearby Orcs',
    cooldown: 16, range: 370, radius: 145, color: '#ff8a30',
    passive: 'Siege Master (+20% nearby Mordor attack rate & repairs nearby Grond/Ballistas)'
  },
  35: {
    side: 'mordor', reqLevel: 3, reqBuilding: 0,
    powerName: 'Morgul Doom',
    powerDesc: 'Shrieking Black Breath vortex + Flail shatter · 240 AoE dmg, 4s terror stun & cursed burning ground',
    cooldown: 17, range: 310, radius: 170, color: '#ff3842',
    passive: 'Lord of the Nazgûl (+22% Mordor dmg aura, arrow resistance & life-drain on kill)'
  },
  36: {
    side: 'gondor', reqLevel: 3, reqBuilding: 0,
    powerName: 'Light of Valinor',
    powerDesc: 'Blinding sun-white staff beam · 235 AoE dmg (520 vs Nazgûl Fellbeasts, 420 vs Witch-king!) & 4.5s blind stun',
    cooldown: 16, range: 400, radius: 175, color: '#fff4c2',
    passive: 'Bane of the Nazgûl (2.5x vs Nazgûl, 2.0x vs Witch-king) · negates Black Breath dread & +15% ally rate'
  }
}

const heroFX = []

function startBaseUpgrade(side, silent = false) {
  const st = eco[side]
  if (st.baseLevel >= 3 || st.upgrade) return false
  const hq = side === 'gondor' ? citadel() : mordorCamp()
  if (!hq) { if (!silent && side === activeSide) say('Completed HQ required to upgrade'); return false }
  const nextLvl = st.baseLevel + 1, cfg = BASE_UPGRADES[nextLvl]
  if (!paySide(side, cfg.gold, cfg.iron, silent)) return false
  st.upgrade = { target: nextLvl, left: cfg.time, total: cfg.time }
  if (!silent && side === activeSide) say(D[hq.k][0] + ' upgrading to Level ' + nextLvl + '...')
  if (typeof SFX !== 'undefined' && side === activeSide) SFX.ui('queue', { side })
  cache = ''
  return true
}

function tickBaseUpgrades(dt) {
  for (const side of ['mordor', 'gondor']) {
    const st = eco[side], upg = st.upgrade
    if (!upg) continue
    const hq = side === 'gondor' ? citadel() : mordorCamp()
    if (!hq) { st.upgrade = null; continue }
    upg.left -= dt
    if (upg.left <= 0) {
      st.baseLevel = upg.target
      st.upgrade = null
      const cfg = BASE_UPGRADES[st.baseLevel]
      hq.h = Math.min(maxHp(hq), hq.h + cfg.hpBonus)
      heroFX.push({ type: 'ring', x: hq.x, y: hq.y, r: 225, color: side === 'gondor' ? '#7ce8ff' : '#ff6828', start: t, dur: 1.3 })
      const unlocked = side === 'gondor' ? (st.baseLevel === 2 ? 'Gimli & Legolas' : 'Aragorn & Gandalf the White') : (st.baseLevel === 2 ? 'Gothmog' : 'Witch-king of Angmar')
      if (side === activeSide) say(D[hq.k][0] + ' Level ' + st.baseLevel + ' complete · ' + unlocked + ' unlocked!')
      if (typeof SFX !== 'undefined' && side === activeSide) SFX.ui('upgrade', { side })
      cache = ''
    }
  }
}

function canTrainHero(side, k) {
  const info = HERO_INFO[k]
  if (!info || info.side !== side) return 'Unavailable for this faction'
  if (eco[side].baseLevel < info.reqLevel) return 'Upgrade HQ to Level ' + info.reqLevel
  if (info.reqBuilding && !units.some(u => u.k === info.reqBuilding && !u.build && u.h > 0)) {
    return 'Build ' + D[info.reqBuilding][0] + ' in Minas Tirith first'
  }
  if (units.some(u => u.k === k && u.h > 0)) return D[k][0] + ' is already on the battlefield'
  if (units.some(u => unitSide(u) === side && u.queue?.some(q => q.k === k))) return D[k][0] + ' is already summoning'
  return ''
}

function heroReady(u) { return Math.ceil(Math.max(0, (u?.powerCd || 0) - 1e-8)) }
function triggerHeroPowerMode(u) {
  if (!u || !isHero(u) || u.h <= 0) return
  const cd = heroReady(u)
  if (cd > 0) return say(HERO_INFO[u.k].powerName + ' ready in ' + cd + 's')
  tour = null; setBox(false)
  mode = mode === 'power' ? '' : 'power'
  if (mode) say(HERO_INFO[u.k].powerName + ': click target area (or press Q again to quick-cast)')
}

function heroAuraRate(u, friends) {
  let mult = 1
  if (typeof _tickHeroes !== 'undefined' && _tickHeroes) {
    if (!u.enemy) {
      const ar = _tickHeroes.aragorn
      if (ar && ar !== u) { const dx = u.x - ar.x, dy = u.y - ar.y; if (dx * dx + dy * dy <= 44100) mult *= 1.22 }
      const ga = _tickHeroes.gandalf
      if (ga && ga !== u) { const dx = u.x - ga.x, dy = u.y - ga.y; if (dx * dx + dy * dy <= 62500) mult *= 1.15 }
    } else {
      const go = _tickHeroes.gothmog
      if (go && go !== u) { const dx = u.x - go.x, dy = u.y - go.y; if (dx * dx + dy * dy <= 44100) mult *= 1.20 }
    }
    return mult
  }
  if (!u.enemy && u.k !== 33 && friends.some(f => f.k === 33 && f.h > 0 && dist(u, f) <= 210)) mult *= 1.22
  if (!u.enemy && u.k !== 36 && friends.some(f => f.k === 36 && f.h > 0 && dist(u, f) <= 250)) mult *= 1.15
  if (u.enemy && u.k !== 34 && friends.some(f => f.k === 34 && f.h > 0 && dist(u, f) <= 210)) mult *= 1.20
  return mult
}
function heroAuraDamage(u, friends) {
  if (typeof _tickHeroes !== 'undefined' && _tickHeroes) {
    const wk = _tickHeroes.witchKing
    if (u.enemy && wk && wk !== u) { const dx = u.x - wk.x, dy = u.y - wk.y; if (dx * dx + dy * dy <= 48400) return 1.22 }
    return 1
  }
  if (u.enemy && u.k !== 35 && friends.some(f => f.k === 35 && f.h > 0 && dist(u, f) <= 220)) return 1.22
  return 1
}

function tickHeroPassive(u, dt, friends) {
  // Gothmog gently repairs nearby Mordor siege weapons (Grond & Ballistas)
  if (u.k === 34 && !u.moving) {
    for (const f of friends) {
      if ((f.k === 27 || f.k === 29) && f.h < maxHp(f) && dist(u, f) <= 160) {
        f.h = Math.min(maxHp(f), f.h + dt * 10); break
      }
    }
  }
  // Aragorn & Gandalf gently heal nearby wounded Gondor troops
  if ((u.k === 33 || u.k === 36) && u.cd <= 0) {
    for (const f of friends) {
      if (f !== u && D[f.k][3] && f.h < maxHp(f) && dist(u, f) <= 185) {
        f.h = Math.min(maxHp(f), f.h + dt * (u.k === 36 ? 5.5 : 4.5))
      }
    }
  }
  // Gentle heroic regeneration when idle
  if (u.h < D[u.k][2] && u.cd <= 0 && !u.target) {
    u.h = Math.min(D[u.k][2], u.h + dt * 3.2)
  }
}

function heroAttack(u, target, friends, enemies) {
  u.flash = 1; u.swingTime = t
  const k = u.k, dmg = D[k][5]
  if (k === 36) {
    // GANDALF THE WHITE: blinding radiant staff beam of white-gold light (2.5x vs Nazgûl Fellbeasts, 2.0x vs Witch-king!)
    u.cd = .88
    const isNaz = target.k === 30 || target.k === 35
    dealDamage(u, target, dmg)
    const sy = u.y + terrainOffset(u) - 44, ty = target.y + terrainOffset(target) - (isFlying(target) ? 76 : 18)
    heroFX.push({ type: 'whiteBeam', ax: u.x - (Math.cos(u.facing) < 0 ? -4 : 4), ay: sy, bx: target.x, by: ty, r: isNaz ? 68 : 38, color: '#fff8d6', start: t, dur: .42 })
    // Radiant light splash hits nearby Orcs & Nazgûl
    for (const e of enemies) {
      if (e !== target && e.h > 0 && dist(e, target) <= (isNaz ? 82 : 52)) dealDamage(u, e, dmg * .45)
    }
    if (typeof SFX !== 'undefined') SFX.gandalf('beam', u.x, u.y)
  } else if (k === 32) {
    // Legolas: blazing rapid twin Galadhrim Elven arrows!
    u.cd = .68
    dealDamage(u, target, dmg)
    const fy = u.y + terrainOffset(u) - 28, ty = target.y + terrainOffset(target) - (isFlying(target) ? 74 : 14)
    spawnProjectile({ kind: 'arrow', from: { x: u.x, y: fy }, to: { x: target.x, y: ty }, color: '#8ef5ff', flaming: false, dur: .26 })
    const second = nearest(target, enemies.filter(e => e !== target && dist(u, e) <= D[32][4] + mtRangeBonus(u)), 140)
    if (second) {
      dealDamage(u, second, dmg * .65)
      const ty2 = second.y + terrainOffset(second) - (isFlying(second) ? 74 : 14)
      spawnProjectile({ kind: 'arrow', from: { x: u.x, y: fy + 2 }, to: { x: second.x, y: ty2 }, color: '#b4f9ff', flaming: false, dur: .30 })
    }
    if (typeof SFX !== 'undefined') SFX.bow(u.x, u.y, false)
  } else {
    // Melee Heroes: Gimli (31), Aragorn (33), Gothmog (34), Witch-king (35) — heavy heroic cleave!
    u.cd = k === 33 ? .74 : k === 35 ? .82 : .88
    const col = HERO_INFO[k].color
    dealDamage(u, target, dmg)
    heroFX.push({ type: 'slash', x: target.x, y: target.y - 14, angle: u.facing, color: col, start: t, dur: .34, r: k === 35 ? 52 : 42 })
    for (const e of enemies) {
      if (e !== target && e.h > 0 && dist(e, target) <= (k === 35 ? 72 : 58)) dealDamage(u, e, dmg * .55)
    }
    if (typeof SFX !== 'undefined') SFX.melee(k === 31 || k === 35 ? 'heavy' : 'sword', u.x, u.y)
  }
}

function castHeroPower(u, rawTarget) {
  if (!u || !isHero(u) || u.h <= 0) return false
  const info = HERO_INFO[u.k]
  if ((u.powerCd || 0) > 0) { if (unitSide(u) === activeSide) say(info.powerName + ' ready in ' + heroReady(u) + 's'); return false }
  let tx = rawTarget?.x ?? u.x, ty = rawTarget?.y ?? u.y
  const d = Math.hypot(tx - u.x, ty - u.y)
  if (d > info.range && d > 1) { tx = u.x + (tx - u.x) * info.range / d; ty = u.y + (ty - u.y) * info.range / d }
  tx = clamp(tx, 50, MW - 50); ty = clamp(ty, 50, MH - 50)
  u.powerCd = info.cooldown; u.powerTime = t; u.flash = 1
  turn(u, { x: tx, y: ty }, 1)
  if (typeof SFX !== 'undefined') SFX.heroPower(u.k, u.x, u.y, tx, ty)
  const foes = units.filter(v => isHostile(u, v) && v.h > 0)

  if (u.k === 31) {
    // GIMLI: Axe Leap & Earthshatter!
    const dest = openGround[tile({ x: tx, y: ty })] ? { x: tx, y: ty } : accessible({ x: tx, y: ty })
    heroFX.push({ type: 'dash', ax: u.x, ay: u.y, bx: dest.x, by: dest.y, color: '#ffad42', start: t, dur: .42 })
    u.x = dest.x; u.y = dest.y; u.goal = null
    heroFX.push({ type: 'forceWave', x: u.x, y: u.y, r: info.radius, color: '#ffad42', start: t, dur: .88 })
    for (const e of foes) {
      const ed = dist(u, e)
      if (ed > info.radius) continue
      const amt = (BEAST_TYPES.has(e.k) || e.k === 29) ? 290 : 195
      dealDamage(u, e, amt)
      if (D[e.k][3]) {
        e.stun = Math.max(e.stun || 0, 3.5)
        if (e.k !== 28 && e.k !== 29) {
          const push = 82 * (1 - ed / (info.radius * 1.3)), ang = Math.atan2(e.y - u.y, e.x - u.x)
          const q = { x: clamp(e.x + Math.cos(ang) * push, 30, MW - 30), y: clamp(e.y + Math.sin(ang) * push, 30, MH - 30) }
          if (isFlying(e) || openGround[tile(q)]) { e.x = q.x; e.y = q.y }
        }
      }
    }
    if (unitSide(u) === activeSide) say('Gimli: Axe Leap & Earthshatter!')
  } else if (u.k === 32) {
    // LEGOLAS: Starlight Arrow Volley!
    const syL = u.y + terrainOffset(u) - 32
    const tyL = ty + terrainOffset({ x: tx, y: ty })
    for (let i = 0; i < 14; i++) {
      const a = i * 2.39, r = (i / 14) * info.radius * .9
      spawnProjectile({
        kind: 'arrow', from: { x: u.x, y: syL },
        to: { x: tx + Math.cos(a) * r, y: tyL + Math.sin(a) * r * .72 },
        color: '#88f4ff', flaming: false, dur: .28 + (i % 4) * .07
      })
    }
    heroFX.push({ type: 'blast', x: tx, y: ty, r: info.radius, color: '#78e8ff', start: t, dur: .95 })
    for (const e of foes) {
      if (dist(e, { x: tx, y: ty }) > info.radius) continue
      const amt = (BEAST_TYPES.has(e.k) || e.k === 30) ? 310 : 215
      dealDamage(u, e, amt)
      if (D[e.k][3]) e.stun = Math.max(e.stun || 0, 2.2)
    }
    if (unitSide(u) === activeSide) say('Legolas: Starlight Arrow Volley!')
  } else if (u.k === 33) {
    // ARAGORN: Army of the Dead (Oathbreakers' Spectral Charge)!
    u.surge = 4.5
    heroFX.push({ type: 'oathbreakers', ax: u.x, ay: u.y, x: tx, y: ty, r: info.radius, color: '#3eff9a', start: t, dur: 1.7 })
    for (const e of foes) {
      if (dist(e, { x: tx, y: ty }) > info.radius) continue
      dealDamage(u, e, 255)
      if (D[e.k][3]) e.stun = Math.max(e.stun || 0, 4.0)
    }
    if (unitSide(u) === activeSide) say('Aragorn: Army of the Dead — Oathbreakers Charge!')
  } else if (u.k === 34) {
    // GOTHMOG: Age of the Orc (Warhorn Siege Barrage + Battle Frenzy)!
    heroFX.push({ type: 'ring', x: u.x, y: u.y, r: 220, color: '#ff8a30', start: t, dur: .75 })
    for (const f of units) {
      if (f.enemy && f.h > 0 && D[f.k][3] && dist(f, u) <= 260) f.frenzyUntil = Math.max(f.frenzyUntil || 0, t + 6.0)
    }
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05, r = (i % 3) * 42
      spawnProjectile({ kind: 'bolt', from: { x: tx + 160, y: ty - 240 }, to: { x: tx + Math.cos(a) * r, y: ty + Math.sin(a) * r * .7 }, color: '#ff6418', flaming: true, dur: .38 + i * .06 })
    }
    heroFX.push({ type: 'blast', x: tx, y: ty, r: info.radius, color: '#ff7020', start: t, dur: 1.05 })
    for (const e of foes) {
      if (dist(e, { x: tx, y: ty }) > info.radius) continue
      dealDamage(u, e, 185)
    }
    if (unitSide(u) === activeSide) say('Gothmog: Age of the Orc — Warhorn Barrage!')
  } else if (u.k === 35) {
    // WITCH-KING OF ANGMAR: Morgul Doom & Black Breath!
    heroFX.push({ type: 'morgulVortex', x: tx, y: ty, r: info.radius, ax: u.x, ay: u.y - 26, color: '#ff2b38', start: t, dur: 1.7 })
    heroFX.push({ type: 'burnZone', x: tx, y: ty, r: info.radius * .84, caster: u, color: '#80ff42', start: t, dur: 4.0, tickAt: t + .5 })
    for (const e of foes) {
      if (dist(e, { x: tx, y: ty }) > info.radius) continue
      dealDamage(u, e, 240)
      if (D[e.k][3]) e.stun = Math.max(e.stun || 0, 4.0)
    }
    if (unitSide(u) === activeSide) say('Witch-king of Angmar: Morgul Doom & Black Breath!')
  } else if (u.k === 36) {
    // GANDALF THE WHITE: Word of Power — Blinding Light of Valinor!
    // Massive smiting beam that banishes & shreds Nazgûl Fellbeasts (520 dmg) & Witch-king (420 dmg)!
    const sy = u.y + terrainOffset(u) - 44, tyOff = ty + terrainOffset({ x: tx, y: ty })
    heroFX.push({ type: 'valinorBurst', ax: u.x - (Math.cos(u.facing) < 0 ? -4 : 4), ay: sy, x: tx, y: tyOff, r: info.radius, color: '#fff8d4', start: t, dur: 1.55 })
    for (const e of foes) {
      const ed = dist(e, { x: tx, y: ty })
      if (ed > info.radius) continue
      // Apply flat devastating anti-Nazgûl smite directly (bypassing double-multiplying base dealDamage's 2.5x)
      const isFell = e.k === 30, isWK = e.k === 35
      const raw = isFell ? 208 : isWK ? 210 : 235 // dealDamage multiplies 208*2.5 = 520 vs Fellbeast & 210*2.0 = 420 vs Witch-king!
      dealDamage(u, e, raw)
      if (D[e.k][3]) {
        e.stun = Math.max(e.stun || 0, isFell || isWK ? 4.5 : 3.2)
        if (e.k !== 28 && e.k !== 29) {
          const push = (isFell ? 135 : 85) * (1 - ed / (info.radius * 1.3)), ang = Math.atan2(e.y - ty, e.x - tx)
          const q = { x: clamp(e.x + Math.cos(ang) * push, 30, MW - 30), y: clamp(e.y + Math.sin(ang) * push, 30, MH - 30) }
          if (isFlying(e) || openGround[tile(q)]) { e.x = q.x; e.y = q.y }
        }
      }
    }
    if (unitSide(u) === activeSide) say('Gandalf the White: Light of Valinor — Go back to the Shadow!')
  }
  cache = ''
  return true
}

function tickHeroFX() {
  for (let i = heroFX.length - 1; i >= 0; i--) {
    const fx = heroFX[i]
    if (fx.type === 'burnZone' && t >= fx.tickAt) {
      fx.tickAt += .5
      for (const e of units) {
        if (e.h > 0 && !e.enemy && e.k !== 8 && dist(e, fx) <= fx.r) dealDamage(fx.caster || { enemy: true }, e, 16)
      }
    }
    if (t - fx.start >= fx.dur) heroFX.splice(i, 1)
  }
}

function drawHeroUnderlay(u, w, h) {
  const info = HERO_INFO[u.k]; if (!info) return
  const pulse = .72 + .28 * Math.sin(t * 4 + u.id)
  c.save()
  ellipse(u.x, u.y + h * .20 + terrainOffset(u), w * .72, w * .31, info.color + '20', info.color)
  c.strokeStyle = '#ffe27a'; c.lineWidth = 1.6 / Math.max(1, s); c.globalAlpha = .72 * pulse
  c.beginPath(); c.ellipse(u.x, u.y + h * .20 + terrainOffset(u), w * .86, w * .38, 0, 0, Math.PI * 2); c.stroke()
  c.restore()
}

function drawHeroOverlay(u, cx, cy, w) {
  if (u.surge > 0) {
    c.save(); c.strokeStyle = '#7affb8'; c.lineWidth = 2.2 / Math.max(1, s); c.globalAlpha = .68
    c.beginPath(); c.arc(cx, cy, w * .78 + 4 * Math.sin(t * 14), 0, Math.PI * 2); c.stroke(); c.restore()
  }
}

function drawStunOverlay(u, cx, cy, w) {
  c.save()
  for (let i = 0; i < 3; i++) {
    const a = t * 6 + i * 2.094
    ellipse(cx + Math.cos(a) * w * .38, cy + Math.sin(a) * w * .15, 2.4, 2.4, '#fff29c', '#ff9933')
  }
  c.restore()
}

function drawPowerPreview() {
  const hero = sel.find(u => isHero(u) && isOwned(u, activeSide)); if (!hero) return
  const info = HERO_INFO[hero.k]
  let tx = mouse.x, ty = mouse.y, d = Math.hypot(tx - hero.x, ty - hero.y)
  if (d > info.range && d > 1) { tx = hero.x + (tx - hero.x) * info.range / d; ty = hero.y + (ty - hero.y) * info.range / d }
  c.save()
  c.setLineDash([7 / s, 6 / s]); c.strokeStyle = info.color + '88'; c.lineWidth = 1.8 / s
  c.beginPath(); c.arc(hero.x, hero.y, info.range, 0, Math.PI * 2); c.stroke()
  c.setLineDash([]); c.fillStyle = info.color + '26'; c.strokeStyle = info.color; c.lineWidth = 2.5 / s
  c.beginPath(); c.arc(tx, ty, info.radius, 0, Math.PI * 2); c.fill(); c.stroke()
  c.restore()
}

function drawHeroFX() {
  if (!heroFX.length) return
  const vr = typeof viewRect !== 'undefined' ? viewRect : null
  c.save()
  for (const fx of heroFX) {
    if (vr && fx.x !== undefined && fx.y !== undefined) {
      const pad = (fx.r || 120) + 120
      if (fx.x + pad < vr.x0 || fx.x - pad > vr.x1 || fx.y + pad < vr.y0 || fx.y - pad > vr.y1) continue
    }
    const f = clamp((t - fx.start) / fx.dur, 0, 1), fade = 1 - f
    if (fx.type === 'ring' || fx.type === 'forceWave') {
      const r = fx.r * (.15 + .85 * ease(f))
      c.globalAlpha = fade * .86; c.strokeStyle = fx.color; c.lineWidth = (fx.type === 'forceWave' ? 7 : 4) * (1 - f * .45)
      c.beginPath(); c.ellipse(fx.x, fx.y, r, r * .56, 0, 0, Math.PI * 2); c.stroke()
      if (fx.type === 'forceWave') {
        c.globalAlpha = fade * .22; c.fillStyle = fx.color
        c.beginPath(); c.ellipse(fx.x, fx.y, r, r * .56, 0, 0, Math.PI * 2); c.fill()
      }
    } else if (fx.type === 'blast') {
      const r = fx.r * (.25 + .75 * Math.sqrt(f))
      c.globalAlpha = fade * .42; glow(fx.x, fx.y, r * 1.15, fx.color)
      c.globalAlpha = fade * .88; c.strokeStyle = fx.color; c.lineWidth = 4 * fade
      c.beginPath(); c.ellipse(fx.x, fx.y, r, r * .56, 0, 0, Math.PI * 2); c.stroke()
    } else if (fx.type === 'burnZone') {
      const pulse = .65 + .35 * Math.sin(t * 11)
      c.globalAlpha = clamp(fade * 2.2, 0, 1) * .30; glow(fx.x, fx.y, fx.r, fx.color)
      for (let i = 0; i < 10; i++) {
        const a = i * 1.9 + t * 1.3, d = fx.r * (.22 + .65 * ((i * .31) % 1))
        c.globalAlpha = clamp(fade * 2.2, 0, 1) * .68
        glow(fx.x + Math.cos(a) * d, fx.y + Math.sin(a) * d * .55 - 4 * pulse, 13 + 5 * pulse, i % 2 ? '#6aff52' : '#ff5824')
      }
    } else if (fx.type === 'oathbreakers') {
      // Spectral emerald ghostly Army of the Dead surging across the target circle!
      const r = fx.r * (.25 + .75 * Math.sqrt(f))
      c.globalAlpha = fade * .32; glow(fx.x, fx.y, r * 1.2, '#34ff96')
      for (let i = 0; i < 14; i++) {
        const lane = ((i - 6.5) / 6.5) * fx.r * .75
        const prog = clamp(f * 1.5 - (i % 4) * .12, 0, 1)
        const ang = Math.atan2(fx.y - fx.ay, fx.x - fx.ax)
        const gx = fx.x + Math.cos(ang) * ((prog - .5) * fx.r * 1.5) - Math.sin(ang) * lane
        const gy = fx.y + Math.sin(ang) * ((prog - .5) * fx.r * 1.5) + Math.cos(ang) * lane * .65
        c.globalAlpha = Math.sin(prog * Math.PI) * .82
        // Spectral ghostly warrior silhouette + glowing mist trail
        glow(gx, gy - 16, 22, '#3cff9b')
        c.fillStyle = '#c8ffe4'
        c.beginPath(); c.ellipse(gx, gy - 26, 5, 7, 0, 0, Math.PI * 2); c.fill()
        c.beginPath(); c.moveTo(gx - 8, gy - 18); c.lineTo(gx + 8, gy - 18); c.lineTo(gx + 11, gy + 2); c.lineTo(gx - 11, gy + 2); c.closePath(); c.fill()
      }
    } else if (fx.type === 'morgulVortex') {
      // Witch-king crimson & toxic-Morgul green Black Breath storm!
      c.globalAlpha = fade * .6; c.strokeStyle = '#ff3630'; c.lineWidth = 3.6
      c.beginPath(); c.moveTo(fx.ax, fx.ay); c.lineTo(fx.x, fx.y - 12); c.stroke()
      for (let ring = 0; ring < 3; ring++) {
        const rf = (f * 2 + ring * .33) % 1, r = fx.r * (1 - rf * .62)
        c.globalAlpha = fade * (1 - rf) * .88
        c.strokeStyle = ring % 2 ? '#78ff3c' : '#ff2e2e'; c.lineWidth = 4
        c.beginPath(); c.ellipse(fx.x, fx.y - rf * 20, r, r * .52, 0, 0, Math.PI * 2); c.stroke()
      }
      c.globalAlpha = fade * .36; glow(fx.x, fx.y, fx.r, '#ff2626')
    } else if (fx.type === 'dash') {
      c.globalAlpha = fade * .8; c.strokeStyle = fx.color; c.lineWidth = 14 * fade; c.lineCap = 'round'
      c.beginPath(); c.moveTo(fx.ax, fx.ay - 16); c.lineTo(fx.bx, fx.by - 16); c.stroke()
    } else if (fx.type === 'whiteBeam') {
      // Gandalf's radiant blinding staff beam of white light!
      c.save()
      c.globalAlpha = fade * .48; c.strokeStyle = '#ffe89a'; c.lineWidth = 14 * fade; c.lineCap = 'round'
      c.beginPath(); c.moveTo(fx.ax, fx.ay); c.lineTo(fx.bx, fx.by); c.stroke()
      c.globalAlpha = fade * .95; c.strokeStyle = '#ffffff'; c.lineWidth = 4.2 * fade
      c.beginPath(); c.moveTo(fx.ax, fx.ay); c.lineTo(fx.bx, fx.by); c.stroke()
      glow(fx.ax, fx.ay, 26 * fade, '#fff5c4')
      glow(fx.bx, fx.by, fx.r * (.55 + .55 * f), '#fff3b8')
      c.restore()
    } else if (fx.type === 'valinorBurst') {
      // Gandalf's iconic Return of the King soaring shaft of blinding white-gold light!
      c.save()
      const r = fx.r * (.2 + .85 * ease(f))
      // Blinding shaft from Gandalf's staff into target
      if (f < .62) {
        const bf = 1 - f / .62
        c.globalAlpha = bf * .55; c.strokeStyle = '#ffea98'; c.lineWidth = 28 * bf; c.lineCap = 'round'
        c.beginPath(); c.moveTo(fx.ax, fx.ay); c.lineTo(fx.x, fx.y - 16); c.stroke()
        c.globalAlpha = bf; c.strokeStyle = '#ffffff'; c.lineWidth = 10 * bf
        c.beginPath(); c.moveTo(fx.ax, fx.ay); c.lineTo(fx.x, fx.y - 16); c.stroke()
      }
      // Ascending column of pure white light & expanding sun-rings!
      c.globalAlpha = fade * .46; glow(fx.x, fx.y - 24, r * 1.25, '#fff6cc')
      for (let ring = 0; ring < 3; ring++) {
        const rf = clamp(f * 1.35 - ring * .14, 0, 1), rr = fx.r * (.15 + .9 * ease(rf))
        c.globalAlpha = (1 - rf) * .9
        c.strokeStyle = ring === 0 ? '#ffffff' : '#ffe892'; c.lineWidth = (5.5 - ring) * (1 - rf * .4)
        c.beginPath(); c.ellipse(fx.x, fx.y, rr, rr * .56, 0, 0, Math.PI * 2); c.stroke()
      }
      // Sunbeam rays radiating upward like the dawn over Pelennor!
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2 + f * .4
        const rx = fx.x + Math.cos(ang) * r * .75, ry = fx.y + Math.sin(ang) * r * .42
        c.globalAlpha = fade * .65; c.strokeStyle = '#fffbe0'; c.lineWidth = 2.4 * fade
        c.beginPath(); c.moveTo(fx.x, fx.y - 12); c.lineTo(rx, ry - 45 * f); c.stroke()
      }
      c.restore()
    } else if (fx.type === 'slash') {
      c.save(); c.translate(fx.x, fx.y); c.rotate(fx.angle); c.globalAlpha = fade
      c.strokeStyle = fx.color; c.lineWidth = 5 * fade
      c.beginPath(); c.arc(0, 0, fx.r * (.7 + .4 * f), -1.1, .9); c.stroke(); c.restore()
    }
  }
  c.restore()
}
