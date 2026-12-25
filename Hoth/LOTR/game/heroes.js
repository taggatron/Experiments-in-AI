// Base Upgrade Tiers (Gondor Lv 1->5; Mordor Lv 1->5 requiring Fiery Chasm for Lv 4, Lv 5 rebuilds Osgiliath Bridge!)
// Good: Gimli (Lv1), Legolas (Lv2 + Archery Range), Gandalf (Lv3), Éomer + Éowyn + Riders of Rohan (Lv4 button),
//       Aragorn + 3 Army of the Dead clusters (Lv5 + 12:00 disguised enemy Corsair Warship!)
// Sauron: Gothmog (Lv2 War Camp), Witch-king of Angmar (Lv3 War Camp), Balrog (Lv4 + Fiery Chasm),
//         Rebuilt Bridge of Osgiliath & Steady Pelennor Reinforcements (Lv5 War Camp!)
const BASE_UPGRADES = {
  2: { gold: 220, iron: 110, time: 10, hpBonus: 550, capBonus: 22, mordorCapBonus: 32, label: 'Tier II Stronghold' },
  3: { gold: 340, iron: 170, time: 14, hpBonus: 800, capBonus: 28, mordorCapBonus: 42, label: 'Tier III Sovereign' },
  4: { gold: 450, iron: 225, time: 15, hpBonus: 1000, capBonus: 36, mordorGold: 460, mordorIron: 240, mordorTime: 16, mordorHpBonus: 1100, mordorCapBonus: 56, label: 'Tier IV Horns of Rohan', mordorLabel: 'Tier IV Shadow & Flame', reqBuildingMordor: 40 },
  5: { gold: 560, iron: 290, time: 18, hpBonus: 1250, capBonus: 44, mordorGold: 580, mordorIron: 310, mordorTime: 18, mordorHpBonus: 1400, mordorCapBonus: 65, label: 'Tier V Return of the King', mordorLabel: 'Tier V Bridge of Osgiliath' }
}
function maxBaseLevel(side) { return 5 }
function baseUpgradeConfig(side, lvl) {
  const raw = BASE_UPGRADES[lvl]
  if (!raw) return null
  if (side === 'mordor') {
    return {
      gold: raw.mordorGold ?? raw.gold,
      iron: raw.mordorIron ?? raw.iron,
      time: raw.mordorTime ?? raw.time,
      hpBonus: raw.mordorHpBonus ?? raw.hpBonus,
      capBonus: raw.mordorCapBonus ?? 24,
      label: raw.mordorLabel ?? raw.label,
      reqBuilding: raw.reqBuildingMordor || 0
    }
  }
  return { gold: raw.gold, iron: raw.iron, time: raw.time, hpBonus: raw.hpBonus, capBonus: raw.capBonus ?? 22, label: raw.label, reqBuilding: raw.reqBuilding || 0 }
}
function baseLevelCapBonus(side, lvl) {
  let sum = 0
  for (let l = 2; l <= lvl; l++) {
    const cfg = baseUpgradeConfig(side, l)
    if (cfg) sum += cfg.capBonus
  }
  return sum
}

const HERO_INFO = {
  31: {
    side: 'gondor', reqLevel: 1, reqBuilding: 0,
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
    side: 'gondor', reqLevel: 5, reqBuilding: 0, notTrainable: true,
    powerName: 'Army of the Dead',
    powerDesc: 'Summons spectral emerald Oathbreakers surging through target · 255 AoE dmg, 4s terror stun & King\'s Valor',
    cooldown: 18, range: 340, radius: 185, color: '#42ff9e',
    passive: 'Flame of the West (+22% nearby Good attack rate, -18% dmg taken, gentle heal) · arrives aboard Black Ships at Lv 5 & 12:00'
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
    powerDesc: 'Minas Morgul ring of green ground flame · 260 AoE dmg, 4s terror stun & burning emerald ring · [E] Call the Nine summons 8 Nazgûl to destroy Trebuchets & Watchtowers!',
    cooldown: 16, range: 320, radius: 175, color: '#42f08a',
    passive: 'Lord of the Nazgûl · [E] Call the Nine lands his Fellbeast & brings Éowyn forth; if defeated, the Nine scatter!'
  },
  36: {
    side: 'gondor', reqLevel: 3, reqBuilding: 0,
    powerName: 'Light of Valinor',
    powerDesc: 'Blinding sun-white staff beam · 235 AoE dmg (700 vs Balrog, 520 vs Nazgûl Fellbeasts; Witch-king impervious!) & 4.5s blind stun',
    cooldown: 16, range: 400, radius: 175, color: '#fff4c2',
    passive: 'Bane of Shadow & Flame (2.8x vs Balrog, 2.5x vs Nazgûl; Witch-king impervious!) · negates Black Breath dread & +15% ally rate'
  },
  41: {
    side: 'mordor', reqLevel: 4, reqBuilding: 40,
    powerName: 'Fire Whip',
    powerDesc: 'Lashes a blazing whip of flame across the battlefield · engulfs struck units in lethal fire and sets struck buildings ablaze until they burn to ash',
    cooldown: 14, range: 390, radius: 118, corridorR: 56, color: '#ff5210',
    passive: 'Flame of Udûn · emerges from the Fiery Chasm, cleaves foes with a blazing broadsword & takes 2.8x smiting damage from Gandalf the White'
  },
  42: {
    side: 'gondor', reqLevel: 4, reqBuilding: 0, notTrainable: true,
    powerName: 'Forth Eorlingas!',
    powerDesc: 'Golden Rohirrim lance charge · 115 AoE dmg, 1.6s stun & rallies nearby Riders (+35% speed/attack)',
    cooldown: 22, range: 300, radius: 115, color: '#ffd154',
    passive: 'Marshal of the Mark (+12% nearby Rohan attack speed, +38% charge burst & arrives via Lv 4 Ride of the Rohirrim)'
  },
  43: {
    side: 'gondor', reqLevel: 4, reqBuilding: 0, notTrainable: true,
    powerName: 'I Am No Man!',
    powerDesc: 'Heroic helm-splitting strike · executes the unmounted Witch-king by driving her sword into his helm mouth until he implodes! · [E] Decapitate severs his Fellbeast\'s head!',
    cooldown: 18, range: 340, radius: 105, color: '#e8f6ff',
    passive: 'Bane of the Witch-king · Decapitate [E] his grounded Fellbeast, then unleash I Am No Man! [Q] to implode him!'
  }
}

const heroFX = []

function baseUpgradeLockReason(side) {
  const st = eco[side]
  if (st.baseLevel >= maxBaseLevel(side)) return 'Max level reached'
  if (st.upgrade) return 'Already upgrading'
  const hq = side === 'gondor' ? citadel() : mordorCamp()
  if (!hq) return 'Completed HQ required to upgrade'
  const nextLvl = st.baseLevel + 1, cfg = baseUpgradeConfig(side, nextLvl)
  if (cfg?.reqBuilding && !units.some(u => u.k === cfg.reqBuilding && !u.build && u.h > 0)) {
    return 'Build ' + D[cfg.reqBuilding][0] + ' first'
  }
  return ''
}

function startBaseUpgrade(side, silent = false) {
  if (typeof MP !== 'undefined' && MP.isGuest()) {
    MP.sendCommand({ type: 'upgradeBase' }); return true
  }
  const lock = baseUpgradeLockReason(side)
  if (lock) { if (!silent && side === activeSide) say(lock); return false }
  const st = eco[side]
  const hq = side === 'gondor' ? citadel() : mordorCamp()
  const nextLvl = st.baseLevel + 1, cfg = baseUpgradeConfig(side, nextLvl)
  if (!paySide(side, cfg.gold, cfg.iron, silent)) return false
  st.upgrade = { target: nextLvl, left: cfg.time, total: cfg.time }
  if (side === 'gondor' && nextLvl === 4 && typeof triggerDenethorSpireRun === 'function') {
    triggerDenethorSpireRun()
  }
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
      const cfg = baseUpgradeConfig(side, st.baseLevel)
      hq.h = Math.min(maxHp(hq), hq.h + cfg.hpBonus)
      heroFX.push({ type: 'ring', x: hq.x, y: hq.y, r: st.baseLevel >= 4 ? 275 : 225, color: side === 'gondor' ? (st.baseLevel === 5 ? '#42ff9e' : st.baseLevel === 4 ? '#ffd154' : '#7ce8ff') : st.baseLevel >= 4 ? '#ff4410' : '#ff6828', start: t, dur: 1.45 })
      if (side === 'mordor' && st.baseLevel === 5 && typeof rebuildOsgiliathBridge === 'function') {
        rebuildOsgiliathBridge(false)
      }
      const unlocked = side === 'gondor'
        ? (st.baseLevel === 2 ? 'Legolas' : st.baseLevel === 3 ? 'Gandalf the White' : st.baseLevel === 4 ? 'Éomer, Éowyn & Riders of Rohan' : (t >= 720 ? 'Aragorn & the Army of the Dead!' : 'Black Ships ready at 12:00'))
        : (st.baseLevel === 2 ? 'Gothmog' : st.baseLevel === 3 ? 'Witch-king of Angmar' : st.baseLevel === 4 ? 'Balrog (Flame of Udûn)' : 'Bridge of Osgiliath rebuilt — Steady reinforcements!')
      if (side === activeSide) say(D[hq.k][0] + ' Level ' + st.baseLevel + ' complete (+' + cfg.capBonus + ' unit cap) · ' + unlocked + ((side === 'gondor' && st.baseLevel === 5 && t < 720) || (side === 'mordor' && st.baseLevel === 5) ? '' : ' unlocked!'))
      if (typeof SFX !== 'undefined' && side === activeSide) SFX.ui('upgrade', { side })
      cache = ''
    }
  }
}

function canTrainHero(side, k) {
  if (k === 41 && typeof balrogDisabled !== 'undefined' && balrogDisabled) return 'Balrog disabled in One Ring battle'
  const info = HERO_INFO[k]
  if (!info || info.side !== side) return 'Unavailable for this faction'
  if (info.notTrainable) return k === 33 ? 'Arrives aboard Black Ships (Citadel Lv 5 & 12:00)' : 'Summoned via Ride of the Rohirrim (Citadel Lv 4)'
  if (eco[side].baseLevel < info.reqLevel) return 'Upgrade HQ to Level ' + info.reqLevel
  if (info.reqBuilding && !units.some(u => u.k === info.reqBuilding && !u.build && u.h > 0)) {
    return 'Build ' + D[info.reqBuilding][0] + (side === 'gondor' ? ' in Minas Tirith first' : ' first')
  }
  if (units.some(u => u.k === k && u.h > 0)) return D[k][0] + ' is already on the battlefield'
  if (units.some(u => unitSide(u) === side && u.queue?.some(q => q.k === k))) return D[k][0] + ' is already summoning'
  return ''
}

const ROHIRRIM_COST = { gold: 380, iron: 160 }
const ROHIRRIM_SPAWN = { x: 4460, y: 360 }

function rohirrimAlive() {
  return units.find(u => (u.k === 42 || u.k === 43) && u.h > 0) || null
}

function canSummonRohirrim(side = 'gondor') {
  if (side !== 'gondor') return 'Gondor only'
  if ((eco.gondor.baseLevel || 1) < 4) return 'Upgrade Citadel to Level 4'
  if (rohirrimAlive()) return 'Rohirrim leaders are already on the field'
  return ''
}

function summonRohirrim(silent = false, opts = null) {
  if (typeof MP !== 'undefined' && MP.isGuest()) {
    MP.sendCommand({ type: 'summonRohirrim' }); return true
  }
  const lock = canSummonRohirrim('gondor')
  if (lock) { if (!silent && activeSide === 'gondor') say(lock); return false }
  if (!opts?.free && !paySide('gondor', ROHIRRIM_COST.gold, ROHIRRIM_COST.iron, silent)) return false

  // Subsequent respawns after the one-time 200-Rider charge: ONLY Éomer & Éowyn emerge from the Citadel!
  if (eco.gondor.rohirrimSummoned) {
    const ct = typeof citadel === 'function' ? citadel() : base
    const basePt = ct ? { x: ct.x + 56, y: ct.y + 42 } : { x: MT.x + 120, y: MT.y + 60 }
    const pEomer = accessible({ x: basePt.x, y: basePt.y })
    const pEowyn = accessible({ x: basePt.x + 34, y: basePt.y + 22 })
    const eomer = add(42, pEomer.x, pEomer.y)
    const eowyn = add(43, pEowyn.x, pEowyn.y)
    eomer.facing = 0.56; eowyn.facing = 0.56
    eomer.chargeReady = true; eowyn.chargeReady = true
    heroFX.push({ type: 'ring', x: pEomer.x, y: pEomer.y, r: 140, color: '#ffd154', start: t, dur: 1.15 })
    if (typeof SFX !== 'undefined') SFX.ui('hero_spawn', { side: 'gondor' })
    if (!silent && activeSide === 'gondor') {
      say('Éomer & Éowyn ride forth from the Citadel of Minas Tirith!')
      sel = [eomer, eowyn]
    }
    cache = ''
    return true
  }

  eco.gondor.rohirrimSummoned = true
  // ONE-TIME Ride of the Rohirrim sweeping out of the Northern Pelennor Grasslands!
  // Colossal 8-rank golden cavalry host: Éomer, Éowyn & 200 Riders of Rohan (202 mounted warriors)!
  const center = { x: 4280, y: 500 }
  const formation = [
    [42,    0,   42], // Éomer leading the spearhead!
    [43,  -56,   20]  // Éowyn riding right beside him!
  ]
  // Build 8 sweeping cavalry ranks of 25 Riders of Rohan each (8 x 25 = 200!)
  const ranks = [
    { count: 25, yBase:  -10, xStep: 48, curve: 28 },
    { count: 25, yBase:  -54, xStep: 48, curve: 32 },
    { count: 25, yBase:  -98, xStep: 48, curve: 36 },
    { count: 25, yBase: -142, xStep: 48, curve: 40 },
    { count: 25, yBase: -186, xStep: 48, curve: 44 },
    { count: 25, yBase: -230, xStep: 48, curve: 48 },
    { count: 25, yBase: -274, xStep: 48, curve: 52 },
    { count: 25, yBase: -318, xStep: 48, curve: 56 }
  ]
  for (const rk of ranks) {
    const half = (rk.count - 1) * 0.5
    for (let i = 0; i < rk.count; i++) {
      const f = i - half
      const ox = Math.round(f * rk.xStep + ((i % 2) ? 6 : -6))
      const oy = Math.round(rk.yBase - Math.abs(f / Math.max(1, half)) * rk.curve)
      formation.push([20, ox, oy])
    }
  }
  const spawned = []
  const enemyTarget = nearest(center, units.filter(v => v.enemy && v.h > 0), 5000)
  const chargePt = enemyTarget ? { x: enemyTarget.x, y: enemyTarget.y } : { x: 3760, y: 1480 }
  const chargeAng = Math.atan2(chargePt.y - center.y, chargePt.x - center.x)
  for (const [uk, ox, oy] of formation) {
    const p = accessibleWestBank({ x: clamp(center.x + ox, 120, MW - 120), y: clamp(center.y + oy, 90, MH - 120) })
    const u = add(uk, p.x, p.y)
    u.facing = chargeAng
    u.chargeReady = true
    u.frenzyUntil = t + 8.0
    u.goal = accessibleWestBank({ x: clamp(chargePt.x + ox * .32, 80, MW - 80), y: clamp(chargePt.y + oy * .32, 80, MH - 80) })
    spawned.push(u)
  }
  heroFX.push({ type: 'ring', x: center.x, y: center.y, r: 580, color: '#ffd154', start: t, dur: 1.85 })
  heroFX.push({ type: 'forceWave', x: center.x, y: center.y, r: 470, color: '#ffe58c', start: t, dur: 1.45 })
  if (typeof SFX !== 'undefined') SFX.rohirrimHorn(center.x, center.y)
  if (!silent && activeSide === 'gondor') {
    say('The Horns of Rohan! Éomer, Éowyn & 200 Riders of Rohan thunder across the Pelennor!')
    sel = spawned.slice()
    cam = { x: center.x, y: center.y }; view()
  }
  cache = ''
  return true
}

function heroReady(u) { return Math.ceil(Math.max(0, (u?.powerCd || 0) - 1e-8)) }
function triggerHeroPowerMode(u) {
  if (!u || !isHero(u) || u.h <= 0 || u.emerge) return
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
      const eo = _tickHeroes.eomer
      if (eo && eo !== u && CAVALRY_TYPES.has(u.k)) { const dx = u.x - eo.x, dy = u.y - eo.y; if (dx * dx + dy * dy <= 52900) mult *= 1.20 }
    } else {
      const go = _tickHeroes.gothmog
      if (go && go !== u) { const dx = u.x - go.x, dy = u.y - go.y; if (dx * dx + dy * dy <= 44100) mult *= 1.20 }
    }
    return mult
  }
  if (!u.enemy && u.k !== 33 && friends.some(f => f.k === 33 && f.h > 0 && dist(u, f) <= 210)) mult *= 1.22
  if (!u.enemy && u.k !== 36 && friends.some(f => f.k === 36 && f.h > 0 && dist(u, f) <= 250)) mult *= 1.15
  if (!u.enemy && u.k !== 42 && CAVALRY_TYPES.has(u.k) && friends.some(f => f.k === 42 && f.h > 0 && dist(u, f) <= 230)) mult *= 1.12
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

function gandalfStaffTip(u) {
  const w = typeof unitDrawW === 'function' ? unitDrawW(u) : D[36][1]
  const a = typeof unitDrawArt === 'function' ? unitDrawArt(u) : art[36]
  const h = w * ((a?.naturalHeight || 457) / (a?.naturalWidth || 440))
  const flip = Math.cos(u.facing || 0) < 0
  const yBot = u.y + h * .26 + terrainOffset(u)
  return { x: u.x + (flip ? w * .270 : -w * .270), y: yBot - h * .898 }
}

function heroAttack(u, target, friends, enemies) {
  u.flash = 1; u.swingTime = t
  const k = u.k, dmg = D[k][5]
  if (k === 36) {
    // GANDALF THE WHITE: blinding radiant staff beam of white-gold light (2.8x vs Balrog, 2.5x vs Nazgûl Fellbeasts; Witch-king impervious!)
    u.cd = .88
    const isBane = target.k === 30 || target.k === 35 || target.k === 41
    dealDamage(u, target, dmg)
    const tip = gandalfStaffTip(u)
    const ty = target.y + terrainOffset(target) - (isFlying(target) ? 76 : target.k === 41 ? 52 : 18)
    heroFX.push({ type: 'whiteBeam', ax: tip.x, ay: tip.y, bx: target.x, by: ty, r: isBane ? 72 : 38, color: '#fff8d6', start: t, dur: .42 })
    // Radiant light splash hits nearby Orcs, Nazgûl & Balrog
    for (const e of enemies) {
      if (e !== target && e.h > 0 && dist(e, target) <= (isBane ? 84 : 52)) dealDamage(u, e, dmg * .45)
    }
    if (typeof SFX !== 'undefined') SFX.gandalf('beam', u.x, u.y)
  } else if (k === 32) {
    // Legolas: blazing rapid twin Galadhrim Elven arrows!
    u.cd = .68
    looseArrow(u, target, dmg, '#8ef5ff', false, .26)
    const second = nearest(target, enemies.filter(e => e !== target && dist(u, e) <= D[32][4] + mtRangeBonus(u)), 140)
    if (second) looseArrow(u, second, dmg * .65, '#b4f9ff', false, .30)
    if (typeof SFX !== 'undefined') SFX.bow(u.x, u.y, false)
  } else if (k === 41) {
    // BALROG: Colossal blazing Flame Broadsword cleave!
    u.cd = 1.08
    dealDamage(u, target, dmg)
    const ty = target.y + terrainOffset(target)
    heroFX.push({ type: 'slash', x: target.x, y: ty - 22, angle: u.facing, color: '#ff6618', start: t, dur: .42, r: 78 })
    heroFX.push({ type: 'blast', x: target.x, y: ty, r: 72, color: '#ff5210', start: t, dur: .55 })
    for (const e of enemies) {
      if (e !== target && e.h > 0 && dist(e, target) <= 96) dealDamage(u, e, dmg * .65)
    }
    if (typeof spawnSpark === 'function') {
      for (let i = 0; i < 14; i++) {
        const a = u.facing + (Math.random() - .5) * 1.9, spd = 55 + Math.random() * 110
        spawnSpark(target.x, ty - 14, Math.cos(a) * spd, Math.sin(a) * spd * .5 - 55, 0.36 + Math.random() * .3, 1.8)
      }
    }
    if (typeof SFX !== 'undefined') SFX.melee('heavy', u.x, u.y, u)
  } else if (k === 35 && u.mountedFellbeast) {
    // WITCH-KING OF ANGMAR (MOUNTED ON FELLBEAST): soaring shriek-dive & fiery Morgul cleave from above!
    u.cd = .96
    dealDamage(u, target, dmg)
    const ty = target.y + terrainOffset(target) - (isFlying(target) ? 72 : 16)
    heroFX.push({ type: 'slash', x: target.x, y: ty, angle: u.facing, color: '#c848ff', start: t, dur: .36, r: 58 })
    heroFX.push({ type: 'ring', x: target.x, y: target.y, r: 66, color: '#ff3842', start: t, dur: .34 })
    for (const e of enemies) {
      if (e !== target && e.h > 0 && dist(e, target) <= 78) dealDamage(u, e, dmg * .52)
    }
    if (typeof SFX !== 'undefined') SFX.nazgul('strike', u.x, u.y)
  } else if (k === 31) {
    // GIMLI: Elaborate 360-degree Dwarven Axe Dance (overhead cleave -> whirlwind spin -> leaping slam finisher!)
    u.cd = 1.08
    dealDamage(u, target, dmg)
    const cleaveR = 76
    for (const e of enemies) {
      if (e !== target && e.h > 0 && dist(e, u) <= cleaveR) dealDamage(u, e, dmg * .65)
    }
    const startT = u.weaponPose?.start ?? (t - 0.34)
    const durT = u.weaponPose?.duration ?? 1.14
    heroFX.push({ type: 'gimliAxeDance', unit: u, x: u.x, y: u.y, angle: u.facing, start: startT, dur: durT, r: 74, color: '#ffbb52' })
    const ty = target.y + terrainOffset(target)
    if (typeof spawnSpark === 'function') {
      for (let i = 0; i < 10; i++) {
        const a = u.facing + (Math.random() - .5) * 2.2, spd = 55 + Math.random() * 95
        spawnSpark(target.x, ty - 16, Math.cos(a) * spd, Math.sin(a) * spd * .5 - 45, 0.28 + Math.random() * .22, 1.5)
      }
    }
    if (typeof SFX !== 'undefined') SFX.melee('heavy', u.x, u.y, u)
  } else {
    // Melee Heroes: Aragorn (33), Gothmog (34), Witch-king on foot (35), Éomer (42), Éowyn (43) — heavy heroic cleave!
    u.cd = k === 33 ? .74 : k === 42 || k === 43 ? .96 : k === 35 ? .82 : .88
    const col = HERO_INFO[k].color
    dealDamage(u, target, dmg)
    heroFX.push({ type: 'slash', x: target.x, y: target.y - 14, angle: u.facing, color: col, start: t, dur: .34, r: k === 35 ? 54 : k === 42 ? 46 : 42 })
    const cleaveR = k === 35 ? 74 : k === 42 ? 48 : k === 43 ? 42 : 58
    const cleaveMul = (k === 42 || k === 43) ? .35 : .55
    for (const e of enemies) {
      if (e !== target && e.h > 0 && dist(e, target) <= cleaveR) dealDamage(u, e, dmg * cleaveMul)
    }
    if (typeof SFX !== 'undefined') SFX.melee(k === 35 ? 'heavy' : 'sword', u.x, u.y, u)
  }
}

function castHeroPower(u, rawTarget) {
  if (!u || !isHero(u) || u.h <= 0 || u.emerge) return false
  if (typeof MP !== 'undefined' && MP.isGuest()) {
    MP.sendCommand({ type: 'heroPower', heroId: u.id, x: Math.round(rawTarget?.x ?? u.x), y: Math.round(rawTarget?.y ?? u.y), targetId: rawTarget?.id || 0 })
    mode = ''
    return true
  }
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
        if (e.k !== 28 && e.k !== 29 && e.k !== 45 && e.k !== 46) {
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
    heroFX.push({ type: 'oathbreakers', ax: u.x, ay: u.y, x: tx, y: ty, r: info.radius, color: '#3eff9a', start: t, dur: 2.2 })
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
    // WITCH-KING OF ANGMAR: Morgul Doom — dramatic Minas Morgul Green Ring of Ground Flame!
    heroFX.push({ type: 'morgulVortex', x: tx, y: ty, r: info.radius, ax: u.x, ay: u.y - 26, color: '#38f07e', start: t, dur: 1.9 })
    heroFX.push({ type: 'burnZone', x: tx, y: ty, r: info.radius * .92, caster: u, color: '#2ee672', start: t, dur: 4.5, tickAt: t + .45 })
    if (typeof SFX !== 'undefined' && SFX.morgulFlame) SFX.morgulFlame(tx, ty)
    if (typeof spawnSmokePuff === 'function') {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.283 + 0.25
        spawnSmokePuff(tx + Math.cos(a) * info.radius * 0.72, ty + Math.sin(a) * info.radius * 0.38,
          Math.cos(a) * 14, -26 - Math.random() * 22, 10, 26, 0.85 + Math.random() * .4, 'dark', 0.32)
      }
    }
    for (const e of foes) {
      if (dist(e, { x: tx, y: ty }) > info.radius) continue
      dealDamage(u, e, 260)
      if (D[e.k][3]) e.stun = Math.max(e.stun || 0, 4.0)
    }
    if (unitSide(u) === activeSide) say('Witch-king of Angmar: Green Morgul Doom fire erupts across the ground!')
  } else if (u.k === 36) {
    // GANDALF THE WHITE: Word of Power — Blinding Light of Valinor!
    // Massive smiting beam that banishes & shreds Balrog (700 dmg) & Nazgûl Fellbeasts (520 dmg); Witch-king is impervious!
    const tip = gandalfStaffTip(u), tyOff = ty + terrainOffset({ x: tx, y: ty })
    heroFX.push({ type: 'valinorBurst', ax: tip.x, ay: tip.y, x: tx, y: tyOff, r: info.radius, color: '#fff8d4', start: t, dur: 1.55 })
    let smoteBalrog = false
    for (const e of foes) {
      const ed = dist(e, { x: tx, y: ty })
      if (ed > info.radius) continue
      // Witch-king of Angmar is completely impervious to Gandalf's Light of Valinor (no dmg, stun, or knockback)!
      if (e.k === 35) { e.flash = .28; continue }
      // Apply flat devastating anti-Shadow smite directly (accounting for dealDamage's multipliers: 2.8x Balrog, 2.5x Fellbeast)
      const isFell = e.k === 30, isBalrog = e.k === 41
      if (isBalrog) smoteBalrog = true
      const raw = isBalrog ? 250 : isFell ? 208 : 235 // 250*2.8 = 700 vs Balrog, 208*2.5 = 520 vs Fellbeast!
      dealDamage(u, e, raw)
      if (D[e.k][3]) {
        e.stun = Math.max(e.stun || 0, isBalrog || isFell ? 4.5 : 3.2)
        if (e.k !== 28 && e.k !== 29 && e.k !== 45 && e.k !== 46) {
          const push = (isFell ? 135 : isBalrog ? 95 : 85) * (1 - ed / (info.radius * 1.3)), ang = Math.atan2(e.y - ty, e.x - tx)
          const q = { x: clamp(e.x + Math.cos(ang) * push, 30, MW - 30), y: clamp(e.y + Math.sin(ang) * push, 30, MH - 30) }
          if (isFlying(e) || openGround[tile(q)]) { e.x = q.x; e.y = q.y }
        }
      }
    }
    if (unitSide(u) === activeSide) say(smoteBalrog ? 'Gandalf the White: You shall not pass! Flame of Udûn smitten!' : 'Gandalf the White: Light of Valinor — Go back to the Shadow!')
  } else if (u.k === 41) {
    // BALROG: FIRE WHIP! Cinematic multi-thonged whip of Khazad-dûm flame with real volcanic plumes & molten blast crater!
    u.whipCastStart = t
    u.weaponPose = null
    const flipW = Math.cos(u.facing) > 0
    const ax = u.x + (flipW ? 28 : -28)
    const ay = u.y + terrainOffset(u) - 42
    const tyOff = ty + terrainOffset({ x: tx, y: ty })
    heroFX.push({ type: 'fireWhip', unit: u, ax, ay, x: tx, y: tyOff, r: info.radius, color: '#ff5210', start: t, dur: 1.38, seed: u.id + t * 3.1, shook: false })
    if (typeof addCameraShake === 'function') addCameraShake(8.5, 0.45)
    const segDx = tx - u.x, segDy = ty - u.y, segLen2 = Math.max(1, segDx * segDx + segDy * segDy)
    const corrR = info.corridorR || 56
    let hitUnits = 0, hitBuildings = 0
    for (const e of foes) {
      const isBld = !D[e.k][3]
      const extraR = isBld ? D[e.k][1] * .36 : 10
      const proj = clamp(((e.x - u.x) * segDx + (e.y - u.y) * segDy) / segLen2, 0, 1)
      const cx = u.x + segDx * proj, cy = u.y + segDy * proj
      const dSeg = Math.hypot(e.x - cx, e.y - cy)
      const dTip = Math.hypot(e.x - tx, e.y - ty)
      if (dSeg <= corrR + extraR || dTip <= info.radius + extraR) {
        if (typeof igniteByFireWhip === 'function') igniteByFireWhip(u, e)
        else dealDamage(u, e, isBld ? 420 : 9999)
        if (isBld) hitBuildings++; else hitUnits++
      }
    }
    // Streaming volcanic sparks & smoke along the fiery whip corridor!
    if (typeof spawnSpark === 'function') {
      for (let i = 0; i < 28; i++) {
        const q = i / 27
        const px = mix(ax, tx, q) + (Math.random() - .5) * 26
        const py = mix(ay, tyOff - 8, q) + (Math.random() - .5) * 20
        spawnSpark(px, py, (Math.random() - .5) * 90, -50 - Math.random() * 110, 0.42 + Math.random() * .42, 1.7 + Math.random() * 1.4)
      }
    }
    if (typeof spawnSmokePuff === 'function') {
      for (let i = 0; i < 10; i++) {
        const q = 0.25 + (i / 10) * 0.75
        spawnSmokePuff(
          mix(ax, tx, q) + (Math.random() - .5) * 24,
          mix(ay, tyOff, q) + (Math.random() - .5) * 14,
          -14 + (Math.random() - .5) * 24, -26 - Math.random() * 34,
          10, 34, 0.95 + Math.random() * .5, i % 2 ? 'warm' : 'dark', 0.62
        )
      }
    }
    if (unitSide(u) === activeSide) {
      const note = hitUnits + hitBuildings > 0
        ? ' (' + [hitUnits ? hitUnits + ' unit' + (hitUnits > 1 ? 's' : '') + ' engulfed' : '', hitBuildings ? hitBuildings + ' building' + (hitBuildings > 1 ? 's' : '') + ' ablaze' : ''].filter(Boolean).join(', ') + ')'
        : ''
      say('Balrog: Fire Whip unleashed!' + note)
    }
  } else if (u.k === 42) {
    // ÉOMER: FORTH EORLINGAS! Golden Rohirrim charge dash + rally aura for nearby cavalry!
    const dest = openGround[tile({ x: tx, y: ty })] ? { x: tx, y: ty } : accessible({ x: tx, y: ty })
    heroFX.push({ type: 'dash', ax: u.x, ay: u.y, bx: dest.x, by: dest.y, color: '#ffd154', start: t, dur: .42 })
    u.x = dest.x; u.y = dest.y; u.goal = null; u.chargeReady = false; u.frenzyUntil = Math.max(u.frenzyUntil || 0, t + 4.2)
    heroFX.push({ type: 'forceWave', x: u.x, y: u.y, r: info.radius, color: '#ffd154', start: t, dur: .95 })
    for (const f of units) {
      if (!f.enemy && f.h > 0 && CAVALRY_TYPES.has(f.k) && dist(f, u) <= 270) {
        f.frenzyUntil = Math.max(f.frenzyUntil || 0, t + 4.2); f.chargeReady = true
      }
    }
    for (const e of foes) {
      const ed = dist(u, e)
      if (ed > info.radius) continue
      dealDamage(u, e, 115)
      if (D[e.k][3]) {
        e.stun = Math.max(e.stun || 0, 1.6)
        if (e.k !== 28 && e.k !== 29 && e.k !== 45 && e.k !== 46) {
          const push = 56 * (1 - ed / (info.radius * 1.3)), ang = Math.atan2(e.y - u.y, e.x - u.x)
          const q = { x: clamp(e.x + Math.cos(ang) * push, 30, MW - 30), y: clamp(e.y + Math.sin(ang) * push, 30, MH - 30) }
          if (isFlying(e) || openGround[tile(q)]) { e.x = q.x; e.y = q.y }
        }
      }
    }
    u.chargeReady = true
    if (unitSide(u) === activeSide) say('Éomer: Forth Eorlingas! Ride for ruin and the world\'s ending!')
  } else if (u.k === 43) {
    // ÉOWYN: I AM NO MAN! If the unmounted Witch-king is within execution reach (<=520px), launch cinematic helm-mouth sword execution & implosion!
    const wk = units.find(v => v.k === 35 && v.h > 0 && !v.mountedFellbeast && !v._wkExecuting)
    if (wk && dist(u, wk) <= 520) {
      triggerEowynExecution(u, wk)
      cache = ''
      return true
    }
    // Normal Shieldmaiden leap & strike
    const dest = openGround[tile({ x: tx, y: ty })] ? { x: tx, y: ty } : accessible({ x: tx, y: ty })
    heroFX.push({ type: 'dash', ax: u.x, ay: u.y, bx: dest.x, by: dest.y, color: '#e8f6ff', start: t, dur: .38 })
    u.x = dest.x; u.y = dest.y; u.goal = null; u.chargeReady = false
    heroFX.push({ type: 'forceWave', x: u.x, y: u.y, r: info.radius, color: '#dff4ff', start: t, dur: .90 })
    let hitWK = false
    for (const e of foes) {
      if (dist(u, e) > info.radius) continue
      const isWK = e.k === 35, isFell = e.k === 30
      if (isWK) hitWK = true
      const raw = isWK ? 146 : isFell ? 126 : 105
      dealDamage(u, e, raw)
      if (D[e.k][3]) e.stun = Math.max(e.stun || 0, isWK || isFell ? 2.0 : 1.4)
    }
    u.chargeReady = true
    if (unitSide(u) === activeSide) say(hitWK ? 'Éowyn: I am no man! Witch-king struck!' : 'Éowyn: Shieldmaiden Strike!')
  }
  cache = ''
  return true
}

// ---- WITCH-KING [E] CALL THE NINE & ÉOWYN [E] DECAPITATE / [Q] EXECUTION ----
function callNineReady(wk) {
  if (!wk || wk.k !== 35 || wk.h <= 0) return 999
  return Math.ceil(Math.max(0, (wk.callNineCd || 0) - t))
}

function dismissTheNine() {
  let removed = 0
  for (let i = 0; i < units.length; i++) {
    const nz = units[i]
    if (nz.k === 30 && nz.isNineNazgul && nz.h > 0) {
      nz.h = 0; nz._burnedToAsh = true; nz._countedDead = true
      removed++
      heroFX.push({ type: 'wraithFade', x: nz.x, y: nz.y - 38, r: 62, start: t, dur: 0.95 })
      if (typeof spawnSmokePuff === 'function') {
        for (let k = 0; k < 6; k++) spawnSmokePuff(nz.x + (Math.random() - .5) * 30, nz.y - 38, (Math.random() - .5) * 34, -36 - Math.random() * 25, 10, 30, 0.95, 'dark', 0.65)
      }
    }
  }
  if (removed > 0) {
    if (typeof SFX !== 'undefined') SFX.nazgul('death', cam.x, cam.y)
    say('With the Witch-king defeated, the remaining ' + removed + ' Nazgûl scatter into the shadows!')
  }
}

function callTheNine(wk) {
  if (!wk || wk.k !== 35 || wk.h <= 0) return false
  if (typeof MP !== 'undefined' && MP.isGuest()) {
    MP.sendCommand({ type: 'callTheNine', heroId: wk.id }); return true
  }
  if (callNineReady(wk) > 0) {
    if (unitSide(wk) === activeSide) say('Call the Nine ready in ' + callNineReady(wk) + 's')
    return false
  }
  wk.callNineCd = t + 50
  // 1. Ground the Witch-king's own Fellbeast right on accessible Pelennor ground!
  if (wk.mountedFellbeast) {
    wk.fellbeastGrounded = true
    const land = accessibleWestBank({ x: clamp(wk.x, 120, MW - 120), y: clamp(wk.y, 120, MH - 120) })
    wk.x = land.x; wk.y = land.y; wk.goal = null
    wk.dismountAnim = { start: t, dur: 0.65, fromLift: 68 }
  }
  // 2. Dramatic Minas Morgul green summoning ring under the Witch-king
  heroFX.push({ type: 'morgulVortex', x: wk.x, y: wk.y, r: 220, ax: wk.x, ay: wk.y - 80, color: '#38f07e', start: t, dur: 2.2 })
  heroFX.push({ type: 'burnZone', x: wk.x, y: wk.y, r: 175, caster: wk, color: '#2ee672', start: t, dur: 4.5, tickAt: t + .6 })

  // 3. Summon 8 hooded Ringwraith Fellbeasts (together with WK = THE NINE!) in a wide menacing arc hunting Trebuchets & Watchtowers!
  const activeNine = units.filter(v => v.k === 30 && v.isNineNazgul && v.h > 0).length
  const spawnNeed = Math.max(0, 8 - activeNine)
  const siegeTargets = units.filter(v => !v.enemy && v.h > 0 && (v.k === 38 || v.k === 2))
  for (let i = 0; i < spawnNeed; i++) {
    const ang = (i / Math.max(1, spawnNeed)) * Math.PI * 2 + 0.35
    const rDist = 205 + (i % 2) * 42
    const px = clamp(wk.x + Math.cos(ang) * rDist, 90, MW - 90)
    const py = clamp(wk.y + Math.sin(ang) * rDist * 0.68, 90, MH - 90)
    const nz = add(30, px, py)
    nz.isNineNazgul = true
    nz.h = 440
    nz.facing = Math.PI
    nz.target = siegeTargets.length ? siegeTargets[i % siegeTargets.length] : null
    if (nz.target) nz.goal = { x: nz.target.x, y: nz.target.y }
    heroFX.push({ type: 'wraithFade', x: px, y: py - 32, r: 64, start: t, dur: 0.95 })
  }

  // 4. Ensure Éowyn appears on the battlefield to face him!
  let eowyn = units.find(v => v.k === 43 && v.h > 0)
  if (!eowyn) {
    const spawnAng = Math.atan2(MT.y - wk.y, MT.x - wk.x)
    const desired = { x: clamp(wk.x + Math.cos(spawnAng) * 260, 140, MW - 140), y: clamp(wk.y + Math.sin(spawnAng) * 185, 140, MH - 140) }
    const ep = accessibleWestBank(desired)
    eowyn = add(43, ep.x, ep.y)
    eowyn.facing = Math.atan2(wk.y - ep.y, wk.x - ep.x)
    eowyn.chargeReady = true
    heroFX.push({ type: 'ring', x: ep.x, y: ep.y, r: 155, color: '#e8f6ff', start: t, dur: 1.45 })
    heroFX.push({ type: 'forceWave', x: ep.x, y: ep.y, r: 120, color: '#ffd154', start: t, dur: 1.1 })
  }
  if (typeof SFX !== 'undefined') {
    if (SFX.callTheNine) SFX.callTheNine(wk.x, wk.y)
    else SFX.nazgul('screech', wk.x, wk.y)
  }
  say('THE NINE ARE CALLED! 8 Ringwraiths hunt Gondor Trebuchets & Watchtowers — the Witch-king lands, and Éowyn rides forth to face him!')
  cache = ''
  return true
}

function tickNineNazgul() {
  const wkAlive = units.some(v => v.k === 35 && v.h > 0)
  if (!wkAlive) {
    if (units.some(v => v.k === 30 && v.isNineNazgul && v.h > 0)) dismissTheNine()
    return
  }
  let trebs = null, towers = null
  for (let i = 0; i < units.length; i++) {
    const nz = units[i]
    if (nz.k !== 30 || !nz.isNineNazgul || nz.h <= 0) continue
    if (!trebs) trebs = units.filter(v => !v.enemy && v.h > 0 && v.k === 38)
    // Shatter any Wall Trebuchet directly beneath a Ringwraith's flight path in one pass!
    for (let ti = 0; ti < trebs.length; ti++) {
      const tr = trebs[ti]
      if (tr.h > 0 && dist(nz, tr) <= 135) {
        dealDamage(nz, tr, maxHp(tr) + 10)
        if (typeof spawnExplosion === 'function') spawnExplosion(tr.x, tr.y + terrainOffset(tr) - 18, 48, true)
        if (typeof heroFX !== 'undefined') heroFX.push({ type: 'slash', x: tr.x, y: tr.y + terrainOffset(tr) - 24, angle: nz.facing, color: '#42f08a', start: t, dur: 0.36, r: 58 })
      }
    }
    if (nz.target && nz.target.h > 0 && (nz.target.k === 38 || nz.target.k === 2)) continue
    const liveTrebs = trebs.filter(v => v.h > 0)
    if (!towers) towers = units.filter(v => !v.enemy && v.h > 0 && v.k === 2)
    const pool = liveTrebs.length ? liveTrebs : towers
    if (pool.length) {
      const tgt = nearest(nz, pool, 6500)
      if (tgt) { nz.target = tgt; nz.goal = null }
    }
  }
}

function triggerEowynDecapitate(eowyn) {
  if (!eowyn || eowyn.k !== 43 || eowyn.h <= 0) return false
  if (typeof MP !== 'undefined' && MP.isGuest()) {
    MP.sendCommand({ type: 'decapitate', heroId: eowyn.id }); return true
  }
  const wk = units.find(v => v.k === 35 && v.h > 0 && v.mountedFellbeast)
  if (!wk) {
    say('No mounted Witch-king Fellbeast to decapitate!')
    return false
  }
  if (!wk.fellbeastGrounded && dist(eowyn, wk) > 460) {
    say('Wait for the Witch-king to land his Fellbeast (Call the Nine) or move closer!')
    return false
  }
  if (dist(eowyn, wk) <= 460) {
    return performEowynDecapitation(eowyn, wk)
  }
  // Far away on Pelennor? Auto-gallop toward the grounded Witch-king and decapitate on arrival!
  eowyn.decapApproachId = wk.id
  eowyn.target = wk
  eowyn.goal = { x: wk.x, y: wk.y }
  say('Éowyn charges forward to decapitate the Witch-king\'s Fellbeast!')
  return true
}

function performEowynDecapitation(eowyn, wk) {
  if (!eowyn || !wk || !wk.mountedFellbeast) return false
  eowyn.decapApproachId = null
  const ang = Math.atan2(wk.y - eowyn.y, wk.x - eowyn.x)
  const standPt = accessibleWestBank({ x: clamp(wk.x - Math.cos(ang) * 92, 90, MW - 90), y: clamp(wk.y - Math.sin(ang) * 52, 90, MH - 90) })
  heroFX.push({ type: 'dash', ax: eowyn.x, ay: eowyn.y, bx: standPt.x, by: standPt.y, color: '#e8f6ff', start: t, dur: 0.35 })
  eowyn.x = standPt.x; eowyn.y = standPt.y; eowyn.facing = Math.atan2(wk.y - standPt.y, wk.x - standPt.x)
  eowyn.goal = null; eowyn.swingTime = t; eowyn.powerCd = 0 // Immediately unlock I Am No Man! execution!
  wk.decapitating = true; wk.fellbeastGrounded = true; wk.stun = 2.4; wk.goal = null; wk.target = null

  const flipWK = Math.cos(wk.facing ?? Math.PI) > 0
  const headX = wk.x + (flipWK ? 56 : -56)
  const headY = wk.y + terrainOffset(wk) - 24
  heroFX.push({ type: 'decapSeq', wkId: wk.id, x: headX, y: headY, groundY: wk.y + terrainOffset(wk) + 12, dir: flipWK ? 1 : -1, start: t, dur: 1.55 })
  if (typeof spawnSpark === 'function') {
    for (let i = 0; i < 18; i++) spawnSpark(headX, headY, (Math.random() - .5) * 140, -35 - Math.random() * 95, 0.45 + Math.random() * .3, 2.0)
  }
  if (typeof spawnSmokePuff === 'function') {
    for (let i = 0; i < 8; i++) spawnSmokePuff(headX + (Math.random() - .5) * 24, headY, (Math.random() - .5) * 35, -24 - Math.random() * 30, 12, 30, 0.95, 'dark', 0.68)
  }
  if (typeof SFX !== 'undefined') {
    if (SFX.decapitate) SFX.decapitate(wk.x, wk.y)
    else SFX.nazgul('death', wk.x, wk.y)
  }
  say('DECAPITATED! Éowyn severs the Fellbeast\'s head! Unleash [Q] I AM NO MAN! to finish the Witch-king!')
  cache = ''
  return true
}

function triggerEowynExecution(eowyn, wk) {
  if (!eowyn || !wk || wk._wkExecuting || wk.h <= 0) return false
  wk._wkExecuting = true
  wk.mountedFellbeast = false; wk.fellbeastGrounded = false; wk.decapitating = false
  wk.stun = 3.2; wk.goal = null; wk.target = null; wk.flash = 1
  eowyn.stun = 0; eowyn.goal = null; eowyn.target = null; eowyn.powerCd = 20; eowyn.powerTime = t; eowyn.swingTime = t
  const midX = (wk.x + eowyn.x) * 0.5, midY = (wk.y + eowyn.y) * 0.5
  const exPos = accessibleWestBank({ x: clamp(wk.x - 86, 90, MW - 90), y: clamp(wk.y + 8, 90, MH - 90) })
  heroFX.push({ type: 'dash', ax: eowyn.x, ay: eowyn.y, bx: exPos.x, by: exPos.y, color: '#fff8d4', start: t, dur: 0.34 })
  eowyn.x = exPos.x; eowyn.y = exPos.y; eowyn.facing = 0
  wk.facing = Math.PI
  heroFX.push({
    type: 'wkExecution', wkId: wk.id, eowynId: eowyn.id,
    x: wk.x - 32, y: wk.y + terrainOffset(wk) - 42,
    groundY: wk.y + terrainOffset(wk) + 8,
    midX, midY, start: t, dur: 2.85, imploded: false
  })
  if (typeof SFX !== 'undefined') {
    if (SFX.wkImplosion) SFX.wkImplosion(wk.x, wk.y)
    else SFX.nazgul('death', wk.x, wk.y)
  }
  say('"NO LIVING MAN MAY HINDER ME!" Éowyn drives her blade into the Witch-king\'s crown-helm!')
  cache = ''
  return true
}

function tickEowynDuels() {
  for (let i = 0; i < units.length; i++) {
    const eo = units[i]
    if (eo.k !== 43 || eo.h <= 0 || !eo.decapApproachId) continue
    const wk = units.find(v => v.id === eo.decapApproachId && v.h > 0 && v.mountedFellbeast)
    if (!wk) { eo.decapApproachId = null; continue }
    if (dist(eo, wk) <= 210) {
      performEowynDecapitation(eo, wk)
    } else {
      eo.goal = { x: wk.x, y: wk.y }
    }
  }
}

function tickHeroFX() {
  tickNineNazgul()
  tickEowynDuels()
  for (let i = heroFX.length - 1; i >= 0; i--) {
    const fx = heroFX[i]
    const age = t - fx.start
    if (fx.type === 'burnZone' && t >= fx.tickAt) {
      fx.tickAt += .5
      for (const e of units) {
        if (e.h > 0 && !e.enemy && e.k !== 8 && dist(e, fx) <= fx.r) dealDamage(fx.caster || { enemy: true }, e, 19)
      }
    }
    // Complete decapitation transition: drop headless mount, stand WK on foot!
    if (fx.type === 'decapSeq' && !fx.doneDrop && age >= 0.48) {
      fx.doneDrop = true
      const wk = units.find(v => v.id === fx.wkId && v.h > 0)
      if (wk) {
        wk.mountedFellbeast = false; wk.fellbeastGrounded = false; wk.decapitating = false
        wk.decapitatedMount = true
        wk.h = Math.round(maxHp(wk) * 0.85)
        wk.dismountAnim = { start: t, dur: 0.42, fromLift: 18 }
        heroFX.push({ type: 'ring', x: wk.x, y: wk.y, r: 120, color: '#6ee7d8', start: t, dur: 0.85 })
      }
    }
    // Trigger the violent IMPLOSION kill at f=0.66 of wkExecution!
    if (fx.type === 'wkExecution' && !fx.imploded && age >= fx.dur * 0.66) {
      fx.imploded = true
      const wk = units.find(v => v.id === fx.wkId)
      if (wk) {
        wk._burnedToAsh = true; wk._wkExecuting = false
        wk.h = 0
      }
      heroFX.push({ type: 'morgulVortex', x: fx.x + 28, y: fx.groundY, r: 215, ax: fx.x + 28, ay: fx.y - 40, color: '#7ff2e2', start: t, dur: 1.5 })
      if (typeof spawnSmokePuff === 'function') {
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * 6.283, sp = 35 + Math.random() * 80
          spawnSmokePuff(fx.x + 20, fx.y, Math.cos(a) * sp, Math.sin(a) * sp * 0.5 - 40, 14, 42, 1.35, 'dark', 0.72)
        }
      }
      if (typeof spawnSpark === 'function') {
        for (let k = 0; k < 28; k++) {
          const a = Math.random() * 6.283, sp = 70 + Math.random() * 190
          spawnSpark(fx.x + 20, fx.y - 12, Math.cos(a) * sp, Math.sin(a) * sp * 0.6 - 50, 0.55 + Math.random() * 0.4, 2.2)
        }
      }
      dismissTheNine()
      say('THE WITCH-KING OF ANGMAR IS VANQUISHED!')
      cache = ''
    }
    if (age >= fx.dur) heroFX.splice(i, 1)
  }
}

function drawHeroUnderlay(u, w, h) {
  const info = HERO_INFO[u.k]; if (!info) return
  const pulse = .72 + .28 * Math.sin(t * 4 + u.id)
  c.save()
  const ringW = (typeof isMountedWitchKing === 'function' && isMountedWitchKing(u)) ? w * .44 : w
  ellipse(u.x, u.y + h * .20 + terrainOffset(u), ringW * .72, ringW * .31, info.color + '20', info.color)
  c.strokeStyle = '#ffe27a'; c.lineWidth = 1.6 / Math.max(1, s); c.globalAlpha = .72 * pulse
  c.beginPath(); c.ellipse(u.x, u.y + h * .20 + terrainOffset(u), ringW * .86, ringW * .38, 0, 0, Math.PI * 2); c.stroke()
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

function drawMumakChargePreview() {
  const mms = sel.filter(u => u.k === 28 && isOwned(u, activeSide) && u.h > 0)
  if (!mms.length) return
  const maxD = typeof MUMAK_CHARGE !== 'undefined' ? MUMAK_CHARGE.maxDist : 340
  const rad = typeof MUMAK_CHARGE !== 'undefined' ? MUMAK_CHARGE.sweepRadius : 118
  c.save()
  for (const mm of mms) {
    let dx = mouse.x - mm.x, dy = mouse.y - mm.y, d = Math.hypot(dx, dy)
    if (d < 8) { dx = Math.cos(mm.facing || Math.PI); dy = Math.sin(mm.facing || Math.PI); d = 1 }
    const distUse = clamp(d, 160, maxD)
    const tx = mm.x + (dx / d) * distUse, ty = mm.y + (dy / d) * distUse
    const ang = Math.atan2(dy, dx)
    c.lineCap = 'round'
    c.strokeStyle = 'rgba(255, 132, 36, 0.22)'; c.lineWidth = rad * 1.45
    c.beginPath(); c.moveTo(mm.x, mm.y); c.lineTo(tx, ty); c.stroke()
    c.setLineDash([10 / s, 8 / s]); c.strokeStyle = '#ffaa44'; c.lineWidth = 3 / s
    c.beginPath(); c.moveTo(mm.x, mm.y); c.lineTo(tx, ty); c.stroke()
    c.setLineDash([])
    // Bold arrowhead & sweeping tusk-beam arc at target end
    const headL = 22 / Math.min(1.4, Math.max(0.7, s))
    c.fillStyle = '#ffbc52'
    c.beginPath()
    c.moveTo(tx, ty)
    c.lineTo(tx - Math.cos(ang - 0.45) * headL, ty - Math.sin(ang - 0.45) * headL)
    c.lineTo(tx - Math.cos(ang + 0.45) * headL, ty - Math.sin(ang + 0.45) * headL)
    c.closePath(); c.fill()
    c.strokeStyle = 'rgba(255, 206, 112, 0.85)'; c.lineWidth = 2.6 / s
    c.beginPath(); c.arc(tx, ty, rad * 0.72, ang - 1.15, ang + 1.15); c.stroke()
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
  c.setLineDash([])
  if (hero.k === 41) {
    // Draw the Balrog's blazing Fire Whip sweep corridor + impact burst circle!
    c.lineCap = 'round'
    c.strokeStyle = 'rgba(255, 92, 18, 0.24)'; c.lineWidth = (info.corridorR || 56) * 2
    c.beginPath(); c.moveTo(hero.x, hero.y); c.lineTo(tx, ty); c.stroke()
    c.strokeStyle = '#ff9838'; c.lineWidth = 3 / s
    c.beginPath(); c.moveTo(hero.x, hero.y); c.lineTo(tx, ty); c.stroke()
  }
  c.fillStyle = info.color + '26'; c.strokeStyle = info.color; c.lineWidth = 2.5 / s
  c.beginPath(); c.arc(tx, ty, info.radius, 0, Math.PI * 2); c.fill(); c.stroke()
  c.restore()
}

function drawHeroFX() {
  if (!heroFX.length) return
  const vr = typeof viewRect !== 'undefined' ? viewRect : null
  c.save()
  for (const fx of heroFX) {
    if (vr && fx.x !== undefined && fx.y !== undefined && fx.type !== 'wkExecution') {
      const pad = (fx.r || 120) + 180
      if (fx.x + pad < vr.x0 || fx.x - pad > vr.x1 || fx.y + pad < vr.y0 || fx.y - pad > vr.y1) continue
    }
    const f = clamp((t - fx.start) / fx.dur, 0, 1), fade = 1 - f
    if (typeof drawEnhancementHeroFX === 'function' && drawEnhancementHeroFX(fx, f, fade)) continue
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
    } else if (fx.type === 'wraithFade') {
      // Painterly cold teal-grey mist wisp for summoning/scattering Ringwraiths (no harsh white rings!)
      c.save()
      const rNow = fx.r * (0.45 + 0.85 * ease(f))
      const g = c.createRadialGradient(fx.x, fx.y, rNow * 0.12, fx.x, fx.y, rNow)
      g.addColorStop(0, 'rgba(130, 198, 194, 0.36)')
      g.addColorStop(0.55, 'rgba(58, 96, 98, 0.30)')
      g.addColorStop(1, 'rgba(20, 32, 34, 0)')
      c.globalAlpha = fade * 0.9
      c.fillStyle = g
      c.beginPath(); c.ellipse(fx.x, fx.y, rNow * 1.15, rNow * 0.68, 0, 0, Math.PI * 2); c.fill()
      c.globalAlpha = fade * 0.55
      c.strokeStyle = '#6ab8b2'; c.lineWidth = 2.0 * fade
      c.beginPath(); c.ellipse(fx.x, fx.y + 8, rNow * 0.72, rNow * 0.38, 0, 0, Math.PI * 2); c.stroke()
      c.restore()
    } else if (fx.type === 'burnZone') {
      // HIGH-DETAIL PHOTOREALISTIC MINAS MORGUL GREEN RING OF GROUND FLAME!
      c.save()
      const envIn = clamp((t - fx.start) / 0.24, 0, 1)
      const env = clamp(fade * 2.1, 0, 1) * envIn
      const ry = fx.r * 0.56
      const pulse = 1 + 0.032 * Math.sin(t * 5.2 + fx.start)
      const ringImg = typeof morgulRingArt !== 'undefined' && morgulRingArt?.naturalWidth ? morgulRingArt : null
      const plumeImg = typeof morgulPlumesArt !== 'undefined' && morgulPlumesArt?.naturalWidth ? morgulPlumesArt : null

      // 1. Charred mossy-slate scorch floor band + subtle emerald underglow illuminating grass
      c.globalAlpha = env * 0.44
      c.strokeStyle = '#0d1d12'; c.lineWidth = 34
      c.beginPath(); c.ellipse(fx.x, fx.y + 4, fx.r * 0.94, ry * 0.94, 0, 0, Math.PI * 2); c.stroke()
      c.save()
      c.globalCompositeOperation = 'lighter'
      c.globalAlpha = env * (0.20 + 0.06 * Math.sin(t * 6.5))
      const ug = c.createRadialGradient(fx.x, fx.y, fx.r * 0.25, fx.x, fx.y, fx.r * 1.24)
      ug.addColorStop(0, 'rgba(30, 195, 92, 0)')
      ug.addColorStop(0.58, 'rgba(26, 195, 86, 0.28)')
      ug.addColorStop(0.82, 'rgba(92, 255, 134, 0.42)')
      ug.addColorStop(1, 'rgba(20, 120, 56, 0)')
      c.fillStyle = ug
      c.beginPath(); c.ellipse(fx.x, fx.y, fx.r * 1.24, ry * 1.24, 0, 0, Math.PI * 2); c.fill()
      c.restore()

      // 2. Layered counter-pulsing photorealistic Minas Morgul fire ring sprites!
      if (ringImg) {
        const rw = fx.r * 2.52 * pulse
        const rh = rw * (ringImg.height / ringImg.width)
        // Primary boiling ring
        c.globalAlpha = env * 0.95
        c.drawImage(ringImg, fx.x - rw * 0.5, fx.y - rh * 0.54, rw, rh)
        // Secondary horizontally flipped out-of-phase boiling shimmer (gives living non-static motion!)
        const p2 = 1 + 0.045 * Math.cos(t * 4.1 + 1.3)
        c.save()
        c.globalCompositeOperation = 'lighter'
        c.globalAlpha = env * (0.34 + 0.12 * Math.sin(t * 7.8))
        c.translate(fx.x, fx.y - rh * 0.04)
        c.scale(-p2, p2)
        c.drawImage(ringImg, -rw * 0.5, -rh * 0.52, rw, rh)
        c.restore()
      }

      // 3. Depth-sorted animated photorealistic vertical Minas Morgul flame plumes dancing around the rim!
      if (plumeImg) {
        const cw = plumeImg.width / 2, ch = plumeImg.height / 2
        const count = 16
        const items = []
        for (let i = 0; i < count; i++) {
          const a = (i / count) * 6.283 + Math.sin(t * 1.1 + i * 1.7) * 0.05
          const rad = 0.88 + 0.08 * Math.sin(i * 4.3 + t * 1.6)
          const px = fx.x + Math.cos(a) * fx.r * rad
          const py = fx.y + Math.sin(a) * ry * rad
          items.push({ i, a, px, py })
        }
        items.sort((u, v) => u.py - v.py)
        for (let idx = 0; idx < items.length; idx++) {
          const { i, px, py } = items[idx]
          const phaseP = t * 1.4 + i * 0.83
          const flick = 0.80 + 0.24 * Math.sin(t * 8.4 + i * 2.3)
          const surge = 0.88 + 0.16 * Math.sin(phaseP * 2.1)
          const pw = (46 + (i % 3) * 14) * (0.9 + 0.15 * flick) * envIn
          const ph = (68 + (i % 4) * 22) * surge * flick * env
          const qA = (i + Math.floor(t * 4.2 + i * 0.6)) & 3
          const qB = (qA + 1) & 3
          const blend = (t * 4.2 + i * 0.6) % 1
          const lean = Math.sin(t * 3.8 + i * 1.9) * 0.085
          const flipX = ((i * 3) & 1) ? -1 : 1
          c.save()
          c.translate(px, py + 8)
          c.rotate(lean)
          c.scale(flipX, 1)
          c.globalAlpha = env * 0.86 * (1 - blend * 0.55)
          c.drawImage(plumeImg, (qA % 2) * cw, Math.floor(qA / 2) * ch, cw, ch, -pw * 0.5, -ph, pw, ph)
          c.globalAlpha = env * 0.86 * (0.45 + blend * 0.55)
          c.drawImage(plumeImg, (qB % 2) * cw, Math.floor(qB / 2) * ch, cw, ch, -pw * 0.5, -ph, pw, ph)
          // Subtle additive chartreuse-emerald core glow at plume base
          c.globalCompositeOperation = 'lighter'
          c.globalAlpha = env * 0.26 * flick
          c.drawImage(plumeImg, (qB % 2) * cw, Math.floor(qB / 2) * ch, cw, ch, -pw * 0.38, -ph * 0.72, pw * 0.76, ph * 0.72)
          c.restore()
        }
      }

      // 4. Crisp swirling lime-emerald ash embers & glowing sparks lifting from the ring!
      c.save()
      c.globalCompositeOperation = 'lighter'
      for (let ei = 0; ei < 26; ei++) {
        const ep = (t * (0.48 + (ei % 4) * 0.11) + ei * 0.17) % 1
        const ea = ei * 1.618 + Math.sin(t * 2.2 + ei) * 0.20 + ep * 0.35
        const ex = fx.x + Math.cos(ea) * fx.r * (0.86 + (ei % 3) * 0.06)
        const ey = fx.y + Math.sin(ea) * ry * (0.86 + (ei % 3) * 0.06) - ep * (85 + (ei % 3) * 28)
        c.globalAlpha = env * Math.sin(ep * Math.PI) * 0.88
        c.fillStyle = ei % 3 === 0 ? '#dcffe6' : ei % 2 === 0 ? '#74ff9a' : '#26d96c'
        const er = (1.6 + (ei % 3) * 0.9) * (1 - ep * 0.35)
        c.beginPath(); c.arc(ex, ey, er, 0, Math.PI * 2); c.fill()
      }
      c.restore()
      c.restore()
    } else if (fx.type === 'oathbreakers') {
      // Spectral Army of the Dead charge using the exact animated 5-warrior Oathbreaker sprite (k=44, motion_44.webp)!
      c.save()
      const baseElev = typeof terrainOffset === 'function' ? terrainOffset({ x: fx.x, y: fx.y }) : 0
      const r = fx.r * (.25 + .75 * Math.sqrt(f))
      c.globalAlpha = fade * .34
      glow(fx.x, fx.y + baseElev, r * 1.18, '#28f08c')
      if (f < .55) {
        const rf = f / .55
        c.globalAlpha = (1 - rf) * .72
        c.strokeStyle = '#52ffa8'
        c.lineWidth = 3.5 * (1 - rf * .45)
        c.beginPath(); c.ellipse(fx.x, fx.y + baseElev, fx.r * (.25 + .78 * ease(rf)), fx.r * .56 * (.25 + .78 * ease(rf)), 0, 0, Math.PI * 2); c.stroke()
      }
      const dxC = fx.x - (fx.ax ?? fx.x - 100), dyC = fx.y - (fx.ay ?? fx.y)
      const ang = (Math.hypot(dxC, dyC) > 8) ? Math.atan2(dyC, dxC) : 0
      const cosA = Math.cos(ang), sinA = Math.sin(ang), flip = cosA < 0
      const deadArt = typeof art !== 'undefined' ? art[44] : null
      const aspect = deadArt?.naturalWidth ? (deadArt.naturalHeight / deadArt.naturalWidth) : 0.85
      const baseW = typeof D !== 'undefined' && D[44] ? D[44][1] : 94
      // 5 cleanly spaced Oathbreaker clusters in two surging ranks (= 25 distinct spectral warriors!)
      // Spread in both depth & width so every warrior reads just as crisply as the ship-landed k=44 units.
      const lanes = [
        { lat: -0.72, fwdOff: -0.10, lag: 0.06, sc: 0.94, seed: 1.1 },
        { lat:  0.00, fwdOff:  0.14, lag: 0.00, sc: 1.02, seed: 2.7 },
        { lat:  0.72, fwdOff: -0.10, lag: 0.07, sc: 0.94, seed: 4.3 },
        { lat: -0.38, fwdOff: -0.52, lag: 0.20, sc: 0.96, seed: 5.9 },
        { lat:  0.38, fwdOff: -0.52, lag: 0.22, sc: 0.96, seed: 7.5 }
      ]
      const clusters = []
      for (let i = 0; i < lanes.length; i++) {
        const ln = lanes[i]
        const prog = clamp((f - ln.lag) / (1 - ln.lag * 0.72), 0, 1)
        if (prog <= 0.005 || prog >= 0.995) continue
        const fwd = (prog - 0.44 + ln.fwdOff * 0.45) * fx.r * 1.55
        const lat = ln.lat * fx.r * 0.92
        const gx = fx.x + cosA * fwd - sinA * lat
        const gy = fx.y + sinA * fwd + cosA * lat * 0.72
        const gElev = typeof terrainOffset === 'function' ? terrainOffset({ x: gx, y: gy }) : baseElev
        const sy = gy + gElev
        const fadeIn = clamp(prog / 0.16, 0, 1)
        const fadeOut = clamp((1 - prog) / 0.24, 0, 1)
        const alpha = fadeIn * fadeOut * 0.92
        clusters.push({ i, gx, sy, prog, sc: ln.sc, seed: ln.seed, alpha })
      }
      clusters.sort((a, b) => a.sy - b.sy)
      for (const cl of clusters) {
        const w = baseW * cl.sc
        const h = w * aspect
        const hoverY = Math.sin(t * 3.8 + cl.seed) * h * 0.028
        const phaseG = t * 1.35 + cl.prog * 1.4 + cl.i * 0.193
        const flk = 0.84 + 0.16 * Math.sin(t * 5.2 + cl.seed)
        // Soft feathered emerald luminescence behind cluster (exact match to ship-landed k=44 in mobile.js!)
        c.save()
        c.globalCompositeOperation = 'lighter'
        c.globalAlpha = cl.alpha * 0.34 * flk
        if (typeof drawCachedGlow === 'function') {
          drawCachedGlow(c, cl.gx, cl.sy - h * 0.42, w * 0.58 * flk, '#1de888', '#c8ffea')
        } else {
          glow(cl.gx, cl.sy - h * 0.40, w * 0.52, '#24f090')
        }
        c.restore()
        // Actual animated 5-warrior Army of the Dead sprite cluster (motion_44.webp / 44.png)
        c.save()
        c.translate(cl.gx, cl.sy + 6 + hoverY)
        if (flip) c.scale(-1, 1)
        c.globalAlpha = cl.alpha
        if (typeof paintMotionFrame === 'function') {
          paintMotionFrame(c, 44, phaseG, -w / 2, -h, w, h)
        } else if (deadArt?.naturalWidth) {
          paintSprite(c, deadArt, -w / 2, -h, w, h)
        }
        c.restore()
      }
      c.restore()
    } else if (fx.type === 'morgulVortex') {
      // High-detail Minas Morgul Doom eruption wave (respects custom orange color e.g. Balrog/Sauron bursts!)
      c.save()
      const isWarm = fx.color === '#ff5218'
      const spread = ease(Math.min(1, f * 1.6))
      const rNow = fx.r * (0.22 + 0.78 * spread)
      // 1. Deep ground scorch & spectral mist wash
      c.globalAlpha = fade * 0.68
      const rg = c.createRadialGradient(fx.x, fx.y, rNow * 0.10, fx.x, fx.y, rNow * 1.15)
      if (isWarm) {
        rg.addColorStop(0, 'rgba(38, 18, 10, 0.74)')
        rg.addColorStop(0.62, 'rgba(180, 62, 18, 0.42)')
        rg.addColorStop(0.88, 'rgba(255, 132, 42, 0.22)')
        rg.addColorStop(1, 'rgba(28, 12, 8, 0)')
      } else {
        rg.addColorStop(0, 'rgba(10, 26, 15, 0.76)')
        rg.addColorStop(0.55, 'rgba(26, 122, 62, 0.44)')
        rg.addColorStop(0.84, 'rgba(92, 240, 128, 0.28)')
        rg.addColorStop(1, 'rgba(12, 34, 18, 0)')
      }
      c.fillStyle = rg
      c.beginPath(); c.ellipse(fx.x, fx.y, rNow * 1.15, rNow * 0.60, 0, 0, Math.PI * 2); c.fill()

      // 2. Expanding photorealistic green Minas Morgul shockwave ring + opening plume surge
      if (!isWarm && typeof morgulRingArt !== 'undefined' && morgulRingArt?.naturalWidth) {
        const rw = rNow * 2.48, rh = rw * (morgulRingArt.height / morgulRingArt.width)
        c.save()
        c.globalCompositeOperation = 'lighter'
        c.globalAlpha = fade * 0.78
        c.drawImage(morgulRingArt, fx.x - rw * 0.5, fx.y - rh * 0.52, rw, rh)
        c.restore()
      }
      if (!isWarm && f < 0.72 && typeof morgulPlumesArt !== 'undefined' && morgulPlumesArt?.naturalWidth) {
        const pEnv = Math.sin((f / 0.72) * Math.PI)
        const cw = morgulPlumesArt.width / 2, ch = morgulPlumesArt.height / 2
        c.save()
        c.globalCompositeOperation = 'lighter'
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * 6.283 + f * 0.7
          const px = fx.x + Math.cos(a) * rNow * 0.66
          const py = fx.y + Math.sin(a) * rNow * 0.34
          const pw = 66 * (0.7 + 0.5 * pEnv), ph = 135 * pEnv
          c.globalAlpha = pEnv * fade * 0.68
          c.drawImage(morgulPlumesArt, (i % 2) * cw, Math.floor((i % 4) / 2) * ch, cw, ch, px - pw * 0.5, py - ph + 10, pw, ph)
        }
        c.restore()
      }

      // 3. Spectral emerald strike beam from Witch-king (or fiery beam for warm bursts)
      if (f < 0.44 && fx.ax !== undefined) {
        const bf = 1 - f / 0.44
        c.save()
        c.globalCompositeOperation = 'lighter'
        c.globalAlpha = bf * 0.48; c.strokeStyle = isWarm ? '#ff7222' : '#28e672'; c.lineWidth = 14 * bf
        c.beginPath(); c.moveTo(fx.ax, fx.ay); c.lineTo(fx.x, fx.y - 10); c.stroke()
        c.globalAlpha = bf * 0.85; c.strokeStyle = isWarm ? '#ffcf86' : '#80ffab'; c.lineWidth = 5 * bf
        c.beginPath(); c.moveTo(fx.ax, fx.ay); c.lineTo(fx.x, fx.y - 10); c.stroke()
        c.globalAlpha = bf * 0.95; c.strokeStyle = '#eefff2'; c.lineWidth = 2 * bf
        c.beginPath(); c.moveTo(fx.ax, fx.ay); c.lineTo(fx.x, fx.y - 10); c.stroke()
        c.restore()
      }

      // 4. Clean smooth luminous shockwave rings (no crude dashed UI strokes!)
      c.save()
      c.globalCompositeOperation = 'lighter'
      for (let ring = 0; ring < 2; ring++) {
        const rf = clamp(f * 1.32 - ring * 0.18, 0, 1)
        const rr = fx.r * (0.18 + 0.84 * ease(rf))
        c.globalAlpha = (1 - rf) * fade * 0.65
        c.strokeStyle = isWarm ? (ring === 0 ? '#ffbc74' : '#ff5e1c') : (ring === 0 ? '#b2ffc8' : '#32dc74')
        c.lineWidth = (4.2 - ring * 1.4) * (1 - rf * 0.35)
        c.beginPath(); c.ellipse(fx.x, fx.y, rr, rr * 0.56, 0, 0, Math.PI * 2); c.stroke()
      }
      c.restore()
      c.restore()
    } else if (fx.type === 'decapSeq') {
      // ÉOWYN DECAPITATING THE FELLBEAST: razor silver slash + tumbling severed Fellbeast head!
      c.save()
      if (f < 0.32) {
        const sf = f / 0.32
        c.globalAlpha = (1 - sf) * 0.95
        c.strokeStyle = '#ffffff'; c.lineWidth = 10 * (1 - sf * 0.5)
        c.beginPath(); c.arc(fx.x, fx.y, 78 * (0.6 + 0.6 * sf), -2.2, 0.8); c.stroke()
        c.strokeStyle = '#7ef2e4'; c.lineWidth = 4 * (1 - sf * 0.4)
        c.beginPath(); c.arc(fx.x, fx.y, 82 * (0.6 + 0.6 * sf), -2.0, 0.6); c.stroke()
      }
      // Flying spinning severed Fellbeast head bouncing onto Pelennor grass!
      const hImg = typeof fellbeastHeadArt !== 'undefined' && fellbeastHeadArt.naturalWidth ? fellbeastHeadArt : null
      if (hImg) {
        const tf = clamp(f * 1.15, 0, 1)
        const grav = 380
        const hx = fx.x + fx.dir * tf * 138
        const hy0 = fx.y - tf * 165 + 0.5 * grav * tf * tf
        const hy = Math.min(fx.groundY, hy0)
        const landed = hy0 >= fx.groundY
        const rot = landed ? fx.dir * 2.1 : fx.dir * tf * 9.2
        c.save()
        c.globalAlpha = f > 0.78 ? clamp((1 - f) / 0.22, 0, 1) : 1
        c.translate(hx, hy)
        c.rotate(rot)
        const hw = 48, hh = hw * hImg.height / hImg.width
        c.drawImage(hImg, -hw * 0.5, -hh * 0.5, hw, hh)
        c.restore()
      }
      c.restore()
    } else if (fx.type === 'wkExecution') {
      // CINEMATIC "I AM NO MAN!" DUEL: Éowyn drives her gleaming sword into the Witch-king's crown-helm mouth -> IMPLOSION!
      c.save()
      const cx = fx.x, cy = fx.y
      const eImg = (typeof eowynFootArt !== 'undefined' && eowynFootArt.naturalWidth) ? eowynFootArt : art[43]
      const wkImg = art[35]
      // Dramatic dark spotlight vignette around the duelists
      const vigA = f < 0.14 ? f / 0.14 : f > 0.85 ? (1 - f) / 0.15 : 1
      const vg = c.createRadialGradient(cx, cy - 20, 48, cx, cy - 20, 320)
      vg.addColorStop(0, 'rgba(14, 24, 28, 0.22)')
      vg.addColorStop(0.65, 'rgba(10, 14, 18, 0.64)')
      vg.addColorStop(1, 'rgba(10, 14, 18, 0)')
      c.globalAlpha = vigA * 0.92
      c.fillStyle = vg
      c.beginPath(); c.arc(cx, cy - 20, 320, 0, Math.PI * 2); c.fill()

      // Subtle Minas Morgul green burning ground circle beneath the pair
      c.globalAlpha = vigA * 0.62
      c.strokeStyle = '#42f08a'; c.lineWidth = 3.5
      c.beginPath(); c.ellipse(cx, fx.groundY, 155, 76, 0, 0, Math.PI * 2); c.stroke()

      // Phase timing: 0..0.24 standoff, 0.24..0.48 sword thrust into mouth, 0.48..0.66 crown cracking/suction, 0.66..1.0 IMPLOSION!
      const thrustP = clamp((f - 0.20) / 0.26, 0, 1)
      const tremble = f > 0.42 && f < 0.67 ? Math.sin(t * 78) * 6 * (f - 0.42) / 0.25 : 0
      const implodeS = f < 0.66 ? 1 : Math.max(0.01, Math.pow(1 - (f - 0.66) / 0.22, 2))
      const wkAlpha = f < 0.66 ? 1 : clamp(1 - (f - 0.66) / 0.22, 0, 1)
      const eoAlpha = vigA

      // Witch-king (standing tall on the right, crown-helm mouth exposed!)
      if (wkImg?.naturalWidth && wkAlpha > 0.02) {
        c.save()
        c.translate(cx + 58 + tremble, fx.groundY - 4)
        c.scale(implodeS, implodeS)
        c.globalAlpha = wkAlpha
        const ww = 162, wh = ww * wkImg.height / wkImg.width
        c.drawImage(wkImg, -ww * 0.5, -wh, ww, wh)
        // Focused teal-silver radiance bursting OUT of the open dark helmet mouth & eye-slits (keeping sword tip clearly legible!)
        if (f >= 0.36 && f < 0.72) {
          const glowI = clamp((f - 0.36) / 0.22, 0, 1)
          const mx = 0, my = -wh * 0.77
          c.save()
          // Subtle soft halo behind rays so the iron crown & sword stay razor legible
          const mg = c.createRadialGradient(mx, my, 2, mx, my, 36 + glowI * 48)
          mg.addColorStop(0, 'rgba(220, 255, 248, 0.92)')
          mg.addColorStop(0.32, 'rgba(78, 198, 186, 0.68)')
          mg.addColorStop(0.68, 'rgba(62, 102, 104, 0.22)')
          mg.addColorStop(1, 'rgba(20, 32, 34, 0)')
          c.fillStyle = mg; c.globalAlpha = glowI * 0.92
          c.beginPath(); c.arc(mx, my, 36 + glowI * 48, 0, Math.PI * 2); c.fill()
          // Razor-crisp pale teal & silver rays shooting from visor cracks
          for (let ri = 0; ri < 8; ri++) {
            const ra = (ri / 8) * 6.283 + f * 1.4
            const rl = 22 + glowI * 68 * (ri % 2 ? 1.1 : 0.72)
            c.strokeStyle = ri % 2 ? '#e6fff9' : '#64cabf'
            c.lineWidth = 2.4 * glowI
            c.beginPath(); c.moveTo(mx + Math.cos(ra) * 6, my + Math.sin(ra) * 6); c.lineTo(mx + Math.cos(ra) * rl, my + Math.sin(ra) * rl); c.stroke()
          }
          c.restore()
        }
        c.restore()
      }

      // Éowyn on foot lunging forward-right so her silver sword plunges RIGHT INTO the Witch-king's helmet mouth!
      if (eImg?.naturalWidth && eoAlpha > 0.02) {
        c.save()
        const lungeX = cx - 108 + ease(thrustP) * 76
        const lungeY = fx.groundY + 10 - ease(thrustP) * 32
        c.translate(lungeX, lungeY)
        c.globalAlpha = eoAlpha
        const ew = 166, eh = ew * eImg.height / eImg.width
        c.drawImage(eImg, -ew * 0.5, -eh, ew, eh)
        c.restore()
      }

      // Inward-pulling implosion vortex lines (0.48..0.67) + blinding core implosion ring (0.66..1.0)!
      const mxW = cx + 56, myW = fx.groundY - 128
      if (f >= 0.46 && f < 0.68) {
        const sf = (f - 0.46) / 0.22
        c.save(); c.globalCompositeOperation = 'lighter'
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * 6.283 + sf * 3.0
          const r1 = 145 * (1 - sf * 0.85), r2 = r1 * 0.55
          c.globalAlpha = sf * 0.85; c.strokeStyle = i % 2 ? '#d6fff6' : '#58d4c6'; c.lineWidth = 2.6
          c.beginPath(); c.moveTo(mxW + Math.cos(a) * r1, myW + Math.sin(a) * r1 * 0.72)
          c.lineTo(mxW + Math.cos(a) * r2, myW + Math.sin(a) * r2 * 0.72); c.stroke()
        }
        c.restore()
      }
      if (f >= 0.66) {
        const inf = (f - 0.66) / 0.34
        c.save(); c.globalCompositeOperation = 'lighter'
        c.globalAlpha = (1 - inf) * 0.95
        glow(mxW, myW, 48 + (1 - inf) * 145, '#e6fff9')
        c.strokeStyle = '#6ee7d8'; c.lineWidth = 10 * (1 - inf)
        c.beginPath(); c.arc(mxW, myW, 18 + ease(inf) * 175, 0, Math.PI * 2); c.stroke()
        // Flying dark iron crown shards!
        c.globalCompositeOperation = 'source-over'
        c.fillStyle = '#252c30'; c.strokeStyle = '#92b8b8'; c.lineWidth = 1.2
        for (let si = 0; si < 9; si++) {
          const a = (si / 9) * 6.283 + 0.4
          const distS = ease(inf) * (95 + (si % 3) * 45)
          const sx = mxW + Math.cos(a) * distS, sy = myW + Math.sin(a) * distS * 0.75 + inf * inf * 65
          c.save(); c.translate(sx, sy); c.rotate(inf * 9 + si)
          c.beginPath(); c.moveTo(-7, -3); c.lineTo(8, 0); c.lineTo(-4, 5); c.closePath(); c.fill(); c.stroke(); c.restore()
        }
        c.restore()
      }

      // Dramatic golden movie quote caption
      if (f < 0.76) {
        const qa = f < 0.12 ? f / 0.12 : f > 0.62 ? (0.76 - f) / 0.14 : 1
        c.save(); c.globalAlpha = qa
        c.font = 'bold 20px Georgia'; c.textAlign = 'center'
        c.lineWidth = 5; c.strokeStyle = '#10181a'; c.fillStyle = '#fff1be'
        const line = f < 0.36 ? '“NO LIVING MAN MAY HINDER ME!”' : '“I AM NO MAN!”'
        c.strokeText(line, cx, fx.groundY - 238); c.fillText(line, cx, fx.groundY - 238)
        c.restore()
      }
      c.restore()
    } else if (fx.type === 'dash') {
      c.globalAlpha = fade * .8; c.strokeStyle = fx.color; c.lineWidth = 14 * fade; c.lineCap = 'round'
      c.beginPath(); c.moveTo(fx.ax, fx.ay - 16); c.lineTo(fx.bx, fx.by - 16); c.stroke()
    } else if (fx.type === 'tuskSweep') {
      // Mûmakil barbed wooden tusk-beam sweeping cleave arc + metallic barb glints & kicked-up dust!
      c.save()
      const sd = fx.swingDir || 1
      const a0 = fx.ang - sd * 1.25
      const a1 = fx.ang + sd * (1.25 * Math.min(1, f * 1.65) - 0.15)
      const r = fx.r * (0.72 + 0.34 * ease(f))
      const ry = r * 0.62
      // Swept dust & splinter wake
      c.globalAlpha = fade * 0.44
      c.strokeStyle = '#b47438'
      c.lineWidth = 22 * fade
      c.lineCap = 'round'
      c.beginPath()
      c.ellipse(fx.x, fx.y - 6, r * 0.92, ry * 0.92, 0, Math.min(a0, a1), Math.max(a0, a1))
      c.stroke()
      // Dark barbed timber beam arc streak
      c.globalAlpha = fade * 0.82
      c.strokeStyle = '#6e4324'
      c.lineWidth = 9 * fade
      c.beginPath()
      c.ellipse(fx.x, fx.y - 8, r, ry, 0, Math.min(a0, a1), Math.max(a0, a1))
      c.stroke()
      // Gleaming forged-iron barb flash along leading rim!
      c.globalAlpha = fade * 0.95
      c.strokeStyle = '#ffe6a8'
      c.lineWidth = 3.2 * fade
      c.beginPath()
      c.ellipse(fx.x, fx.y - 9, r * 1.04, ry * 1.04, 0, Math.min(a0, a1), Math.max(a0, a1))
      c.stroke()
      // Radial jagged iron barb ticks slicing outward along the crescent
      const loA = Math.min(a0, a1), hiA = Math.max(a0, a1)
      c.strokeStyle = '#fff2cf'; c.lineWidth = 2.0 * fade
      for (let bi = 0; bi < 7; bi++) {
        const ba = loA + (hiA - loA) * (bi / 6)
        const bx = fx.x + Math.cos(ba) * r * 0.96, by = fx.y - 8 + Math.sin(ba) * ry * 0.96
        c.beginPath()
        c.moveTo(bx, by)
        c.lineTo(bx + Math.cos(ba) * 14 * fade, by + Math.sin(ba) * 9 * fade)
        c.stroke()
      }
      c.restore()
    } else if (fx.type === 'aerieBeam') {
      // NAZGÛL AERIE: Searing Eye-of-Sauron crimson-gold beam lancing from the dark obsidian spire crown!
      const tgt = fx.targetId && typeof getUnitById === 'function' ? getUnitById(fx.targetId) : null
      if (tgt && tgt.h > 0) {
        fx.bx = tgt.x
        fx.by = tgt.y + terrainOffset(tgt) - (isFlying(tgt) ? 74 : !D[tgt.k][3] ? 26 : 16)
      }
      const env = f < 0.12 ? ease(f / 0.12) : f < 0.68 ? 1.0 : 1.0 - ease((f - 0.68) / 0.32)
      const pulse = 0.88 + 0.12 * Math.sin(t * 58 + fx.ax * 0.1)
      const dx = fx.bx - fx.ax, dy = fx.by - fx.ay
      const len = Math.max(1, Math.hypot(dx, dy))
      const nx = -dy / len, ny = dx / len
      c.save()
      c.lineCap = 'round'
      // 1. Deep shadow-crimson outer aura (creates razor-sharp Mordor contrast even over sunlit Pelennor!)
      c.globalAlpha = env * 0.44
      c.strokeStyle = '#680806'
      c.lineWidth = 26 * env * pulse
      c.beginPath(); c.moveTo(fx.ax, fx.ay); c.lineTo(fx.bx, fx.by); c.stroke()

      // 2. Additive blazing Eye-fire plasma layers
      c.globalCompositeOperation = 'lighter'
      c.globalAlpha = env * 0.68
      c.strokeStyle = '#ff3608'
      c.lineWidth = 15 * env * pulse
      c.beginPath(); c.moveTo(fx.ax, fx.ay); c.lineTo(fx.bx, fx.by); c.stroke()

      c.globalAlpha = env * 0.90
      c.strokeStyle = '#ff9c22'
      c.lineWidth = 7.2 * env * pulse
      c.beginPath(); c.moveTo(fx.ax, fx.ay); c.lineTo(fx.bx, fx.by); c.stroke()

      c.globalAlpha = env * 0.98
      c.strokeStyle = '#fff5cc'
      c.lineWidth = 2.8 * env
      c.beginPath(); c.moveTo(fx.ax, fx.ay); c.lineTo(fx.bx, fx.by); c.stroke()

      // 3. Two crackling helical dark-fire tendrils spiraling from the Eye crown down to the target!
      const segs = 14
      for (let strand = 0; strand < 2; strand++) {
        c.globalAlpha = env * (strand === 0 ? 0.78 : 0.56)
        c.strokeStyle = strand === 0 ? '#ff6a18' : '#ffd866'
        c.lineWidth = (strand === 0 ? 2.4 : 1.5) * env
        c.beginPath()
        for (let si = 0; si <= segs; si++) {
          const p = si / segs
          const taper = Math.sin(p * Math.PI)
          const wave = Math.sin(p * 18 - t * 34 + strand * Math.PI) * 8.5 * taper * env
          const px = fx.ax + dx * p + nx * wave
          const py = fx.ay + dy * p + ny * wave
          if (si === 0) c.moveTo(px, py); else c.lineTo(px, py)
        }
        c.stroke()
      }

      // 4. Intense blazing Eye-crown origin corona & searing impact inferno rings!
      c.globalAlpha = env * 0.92
      glow(fx.ax, fx.ay, 34 * env * pulse, '#ff5c14')
      glow(fx.ax, fx.ay, 16 * env, '#fff0b8')
      glow(fx.bx, fx.by, fx.r * (0.62 + 0.52 * env) * pulse, '#ff4810')
      glow(fx.bx, fx.by, 20 * env, '#ffe694')

      for (let ring = 0; ring < 2; ring++) {
        const rf = clamp(f * 1.45 - ring * 0.18, 0, 1)
        const rr = fx.r * (0.18 + 0.86 * ease(rf))
        c.globalAlpha = (1 - rf) * 0.85 * env
        c.strokeStyle = ring === 0 ? '#ffcc52' : '#ff4412'
        c.lineWidth = (3.4 - ring * 1.1) * (1 - rf * 0.35)
        c.beginPath(); c.ellipse(fx.bx, fx.by + 8, rr, rr * 0.48, 0, 0, Math.PI * 2); c.stroke()
      }
      c.restore()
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
    } else if (fx.type === 'fireWhip') {
      // CINEMATIC BALROG FIRE WHIP OF UDÛN — Photorealistic roaring flame plumes, dark-braided molten whip cord,
      // splintering cat-o'-nine-tails embers, & cracked molten-magma blast crater (zero cartoonish flat strokes!).
      c.save()
      const bu = fx.unit && fx.unit.h > 0 ? fx.unit : null
      const flipW = bu ? Math.cos(bu.facing) > 0 : (fx.x > fx.ax)
      // Anchor cleanly to Balrog's forward-lashing clawed arm (not his head!)
      const ox = bu ? bu.x + (flipW ? 26 : -26) : fx.ax
      const oy = bu ? bu.y + terrainOffset(bu) - 28 : fx.ay
      const dx = fx.x - ox, dy = fx.y - oy
      const len = Math.max(1, Math.hypot(dx, dy))
      const nx = -dy / len, ny = dx / len
      const angWhip = Math.atan2(dy, dx)

      // Wait until f >= 0.22 (right as balrog_whip.webp transitions off coiled back-pose into forward lash!)
      const lashF = clamp((f - 0.20) / 0.24, 0, 1)
      const reach = f < 0.20 ? 0 : f < 0.44 ? ease(lashF) : f < 0.78 ? 1.0 : 1.0 - ease((f - 0.78) / 0.22) * 0.30
      const whipAlpha = f < 0.20 ? 0 : f < 0.72 ? clamp((f - 0.20) / 0.08, 0, 1) : clamp(1 - (f - 0.72) / 0.28, 0, 1)
      const flameImg = typeof balrogWhipFlamesArt !== 'undefined' && balrogWhipFlamesArt?.naturalWidth ? balrogWhipFlamesArt : null
      const burstImg = typeof balrogWhipBurstArt !== 'undefined' && balrogWhipBurstArt?.naturalWidth ? balrogWhipBurstArt : null

      if (f >= 0.38 && !fx.shook) {
        fx.shook = true
        if (typeof addCameraShake === 'function') addCameraShake(11.5, 0.52)
      }

      // 1. Organic scattered ground-ember & scorch footprints along the whipped corridor (NO straight geometric bar!)
      if (f >= 0.28) {
        const scF = clamp((f - 0.28) / 0.18, 0, 1) * clamp((1 - f) * 2.6, 0, 1)
        c.save()
        for (let gi = 1; gi <= 7; gi++) {
          const gf = gi / 8
          const gx = ox + dx * gf + Math.sin(gi * 2.9 + fx.seed) * 14
          const gy = oy + dy * gf + 22 * (1 - gf) + Math.cos(gi * 2.1 + fx.seed) * 7
          const gr = 18 + (gi % 3) * 8
          c.globalAlpha = scF * 0.28
          const gg = c.createRadialGradient(gx, gy, 2, gx, gy, gr)
          gg.addColorStop(0, 'rgba(26, 8, 3, 0.9)')
          gg.addColorStop(0.6, 'rgba(90, 24, 6, 0.4)')
          gg.addColorStop(1, 'rgba(20, 6, 3, 0)')
          c.fillStyle = gg
          c.beginPath(); c.ellipse(gx, gy, gr * 1.25, gr * 0.58, 0, 0, Math.PI * 2); c.fill()
        }
        c.restore()
      }

      // 2. Photorealistic cracked-magma & fire blast crater expanding on whip crack (f >= 0.38)!
      if (f >= 0.36) {
        const bf = clamp((f - 0.36) / 0.64, 0, 1)
        const bEnvIn = clamp(bf / 0.14, 0, 1)
        const bFade = Math.pow(1 - bf, 0.76)
        const bScale = 0.38 + 0.72 * ease(Math.min(1, bf * 1.45))
        // Dark charred scorch crater underneath the molten fire ring
        c.save()
        c.globalAlpha = bFade * bEnvIn * 0.62
        const sg = c.createRadialGradient(fx.x, fx.y + 4, fx.r * 0.08, fx.x, fx.y + 4, fx.r * 1.18 * bScale)
        sg.addColorStop(0, 'rgba(14, 5, 2, 0.94)')
        sg.addColorStop(0.58, 'rgba(48, 14, 5, 0.54)')
        sg.addColorStop(1, 'rgba(18, 5, 2, 0)')
        c.fillStyle = sg
        c.beginPath(); c.ellipse(fx.x, fx.y + 4, fx.r * 1.18 * bScale, fx.r * 0.62 * bScale, 0, 0, Math.PI * 2); c.fill()
        c.restore()

        if (burstImg) {
          const rw = fx.r * 2.62 * bScale
          const rh = rw * (burstImg.height / burstImg.width)
          c.save()
          c.globalCompositeOperation = 'lighter'
          c.globalAlpha = bFade * bEnvIn * 0.98
          c.drawImage(burstImg, fx.x - rw * 0.5, fx.y - rh * 0.50, rw, rh)
          // Counter-pulsing inner molten flare for living volcanic boil
          c.globalAlpha = bFade * bEnvIn * 0.38
          c.translate(fx.x, fx.y)
          c.scale(-1.03, 0.97)
          c.drawImage(burstImg, -rw * 0.45, -rh * 0.46, rw * 0.90, rh * 0.90)
          c.restore()
        }
      }

      // Helper: draw sleek tapered variable-width braided lash polygon
      const drawTaperedWhip = (pts, wBase, wTip, fillRgba) => {
        const n = pts.length - 1
        if (n < 1) return
        const lx = [], ly = [], rx = [], ry = []
        for (let i = 0; i <= n; i++) {
          const pPrev = pts[Math.max(0, i - 1)], pNext = pts[Math.min(n, i + 1)]
          const tx = pNext[0] - pPrev[0], ty = pNext[1] - pPrev[1]
          const tl = Math.max(0.001, Math.hypot(tx, ty))
          const pnx = -ty / tl, pny = tx / tl
          const frac = i / n
          const halfW = (wBase * (1 - frac) + wTip * frac) * (0.35 + 0.65 * Math.pow(1 - frac, 0.65)) * (i === n ? 0.12 : 1)
          lx.push(pts[i][0] + pnx * halfW); ly.push(pts[i][1] + pny * halfW)
          rx.push(pts[i][0] - pnx * halfW); ry.push(pts[i][1] - pny * halfW)
        }
        c.fillStyle = fillRgba
        c.beginPath()
        c.moveTo(lx[0], ly[0])
        for (let i = 1; i <= n; i++) c.lineTo(lx[i], ly[i])
        for (let i = n; i >= 0; i--) c.lineTo(rx[i], ry[i])
        c.closePath()
        c.fill()
      }

      if (reach > 0.02 && whipAlpha > 0.02) {
        const segs = 34
        const mainPts = []
        const waveAmp = (f < 0.46 ? 42 : 18) * (1 - f * 0.40)
        for (let i = 0; i <= segs; i++) {
          const sFrac = i / segs
          const u = sFrac * reach
          const env = Math.sin(clamp(sFrac, 0, 1) * Math.PI)
          const wave = Math.sin(sFrac * 7.6 - f * 26.0 + fx.seed) * waveAmp * env * (0.50 + 0.68 * sFrac)
          const lift = -Math.sin(sFrac * Math.PI) * (44 * (1 - f * 0.45))
          mainPts.push([ox + dx * u + nx * wave, oy + dy * u + ny * wave + lift])
        }

        // 3. REALISTIC BRAIDED MOLTEN-IRON & CHARRED-MAGMA WHIP CORD (normal-blend dark braided spine + fiery edge!)
        c.save()
        // Dark volcanic braided sinew core (gives true physical movie weight — prevents flat neon-yellow cartoon strip!)
        drawTaperedWhip(mainPts, 7.2 * whipAlpha, 1.6 * whipAlpha, `rgba(48,12,4,${(whipAlpha * 0.88).toFixed(3)})`)
        c.globalCompositeOperation = 'lighter'
        // Warm crimson-orange fiery glow sheath around the cord
        drawTaperedWhip(mainPts, 10.5 * whipAlpha, 2.2 * whipAlpha, `rgba(235,62,12,${(whipAlpha * 0.44).toFixed(3)})`)
        // Two thin molten braided strands twisting tightly around the dark spine
        for (let b = 0; b < 2; b++) {
          const bPts = []
          const signB = b === 0 ? 1 : -1
          for (let i = 0; i <= segs; i++) {
            const sFrac = i / segs
            const twist = Math.sin(sFrac * 20.0 - f * 30.0 + b * 3.14 + fx.seed) * (5.8 * (1 - sFrac * 0.6)) * signB
            bPts.push([mainPts[i][0] + nx * twist, mainPts[i][1] + ny * twist])
          }
          drawTaperedWhip(bPts, 3.6 * whipAlpha, 0.9 * whipAlpha, `rgba(255,118,22,${(whipAlpha * 0.76).toFixed(3)})`)
        }
        // Razor-thin incandescent molten filament right down the center (never blows out into solid yellow!)
        drawTaperedWhip(mainPts, 2.4 * whipAlpha, 0.7 * whipAlpha, `rgba(255,234,174,${(whipAlpha * 0.88).toFixed(3)})`)

        // 4 splintering cat-o'-nine-tails fiery lashes fanning gracefully from the last 32% of the whip!
        const forkBase = mainPts[Math.floor(segs * 0.68)]
        for (let fk = 0; fk < 4; fk++) {
          const fPts = [forkBase]
          const spread = (fk - 1.5) * 0.32
          const fLen = len * reach * (0.26 + (fk % 2) * 0.08)
          const fAng = angWhip + spread + Math.sin(f * 22 + fk * 2.1 + fx.seed) * 0.16
          for (let j = 1; j <= 8; j++) {
            const jf = j / 8
            const curl = Math.sin(jf * 5.0 - f * 28 + fk * 1.7) * 12 * jf
            fPts.push([
              forkBase[0] + Math.cos(fAng) * fLen * jf - Math.sin(fAng) * curl,
              forkBase[1] + Math.sin(fAng) * fLen * jf + Math.cos(fAng) * curl - Math.sin(jf * Math.PI) * 10
            ])
          }
          drawTaperedWhip(fPts, 3.4 * whipAlpha, 0.6 * whipAlpha, `rgba(245,84,14,${(whipAlpha * 0.74).toFixed(3)})`)
          drawTaperedWhip(fPts, 1.3 * whipAlpha, 0.35 * whipAlpha, `rgba(255,238,186,${(whipAlpha * 0.86).toFixed(3)})`)
        }
        c.restore()

        // 4. Dense overlapping REAL photorealistic volcanic flame tongues (balrog_whip_flames.webp) clothing the whip!
        if (flameImg) {
          const fw = flameImg.width / 2, fh = flameImg.height / 2
          c.save()
          c.globalCompositeOperation = 'lighter'
          const spineCount = 18
          for (let si = 1; si <= spineCount; si++) {
            const sFrac = si / (spineCount + 0.5)
            const pIdx = Math.min(segs, Math.floor(sFrac * segs))
            const pt = mainPts[pIdx]
            const quad = (si + Math.floor(t * 15 + fx.seed)) & 3
            const pw = (24 + (si % 3) * 8) * (1.12 - sFrac * 0.42) * (0.80 + 0.25 * Math.sin(f * Math.PI))
            const ph = pw * 1.44
            const lean = (Math.sin(t * 13 + si * 1.7) * 0.24) + (flipW ? -0.22 : 0.22)
            c.save()
            c.translate(pt[0], pt[1] + 5)
            c.rotate(lean)
            c.globalAlpha = whipAlpha * (0.64 + 0.24 * Math.sin(si * 2.3 + t * 18))
            c.drawImage(flameImg, (quad % 2) * fw, Math.floor(quad / 2) * fh, fw, fh, -pw * 0.5, -ph * 0.82, pw, ph)
            c.restore()
          }
          // Roaring 9-plume volcanic fire ring erupting around the blast crater on impact (f >= 0.36)!
          if (f >= 0.36) {
            const bf = clamp((f - 0.36) / 0.64, 0, 1)
            const pEnv = Math.sin(Math.min(1, bf * 1.15) * Math.PI) * Math.pow(1 - bf, 0.45)
            const rRing = fx.r * (0.34 + 0.56 * ease(Math.min(1, bf * 1.6)))
            for (let pi = 0; pi < 9; pi++) {
              const pa = (pi / 9) * 6.283 + fx.seed * 0.5 + bf * 0.45
              const px = fx.x + Math.cos(pa) * rRing
              const py = fx.y + Math.sin(pa) * rRing * 0.52
              const quad = (pi + Math.floor(t * 11)) & 3
              const pw = (44 + (pi % 3) * 14) * (0.72 + 0.44 * pEnv)
              const ph = pw * (1.42 + 0.32 * pEnv)
              c.save()
              c.translate(px, py + 8)
              c.rotate(Math.cos(pa) * 0.16)
              c.globalAlpha = clamp(pEnv * 0.90, 0, 1)
              c.drawImage(flameImg, (quad % 2) * fw, Math.floor(quad / 2) * fh, fw, fh, -pw * 0.5, -ph * 0.90, pw, ph)
              c.restore()
            }
          }
          c.restore()
        }

        // 5. Soft natural incandescent bloom & high-velocity scattering cinders (NO geometric crosshair!)
        const tipPt = mainPts[segs]
        c.save()
        c.globalCompositeOperation = 'lighter'
        const crackPeak = f >= 0.36 && f <= 0.58 ? Math.sin(((f - 0.36) / 0.22) * Math.PI) : 0
        c.globalAlpha = whipAlpha * (0.64 + 0.28 * crackPeak)
        drawCachedGlow(c, tipPt[0], tipPt[1], 28 + 38 * crackPeak, '#ff5410', '#fff4cc')
        for (let ei = 0; ei < 22; ei++) {
          const ep = (f * 1.55 + ei * 0.06) % 1
          const sIdx = Math.min(segs, Math.floor(((ei * 7) % 22) / 22 * segs))
          const sp = mainPts[sIdx]
          const driftA = angWhip + ((ei % 2 ? 1 : -1) * (0.55 + (ei % 4) * 0.24))
          const ex = sp[0] + Math.cos(driftA) * ep * 56
          const ey = sp[1] + Math.sin(driftA) * ep * 30 - ep * 42 + ep * ep * 26
          c.globalAlpha = whipAlpha * Math.sin(ep * Math.PI) * 0.92
          c.fillStyle = ei % 3 === 0 ? '#fff4c4' : '#ff8224'
          c.beginPath(); c.arc(ex, ey, 1.4 + (ei % 3) * 0.65, 0, Math.PI * 2); c.fill()
        }
        c.restore()
      }
      c.restore()
    } else if (fx.type === 'trollWideArc') {
      // Dramatic 220° sweeping horizontal club/warhammer shockwave arc!
      const swFade = Math.pow(1 - f, 0.9)
      const r = fx.r * (0.58 + 0.46 * Math.pow(f, 0.55))
      c.save()
      c.translate(fx.x, fx.y)
      c.scale(1, 0.58)
      c.rotate(fx.angle)
      c.globalCompositeOperation = 'lighter'
      c.globalAlpha = swFade * 0.72
      c.strokeStyle = '#ff6a18'
      c.lineWidth = (28 - 18 * f) * swFade
      c.lineCap = 'round'
      c.beginPath(); c.arc(0, 0, r * 0.90, -1.95, 1.95); c.stroke()
      c.globalAlpha = swFade * 0.92
      c.strokeStyle = '#ffdd88'
      c.lineWidth = (12 - 7 * f) * swFade
      c.beginPath(); c.arc(0, 0, r * 0.95, -1.75 + f * 0.35, 1.75); c.stroke()
      c.globalAlpha = swFade * 0.45
      c.strokeStyle = '#c8a878'
      c.lineWidth = 6 * swFade
      c.beginPath(); c.arc(0, 0, r * 1.05, 0, Math.PI * 2); c.stroke()
      c.restore()
    } else if (fx.type === 'gimliAxeDance') {
      // Gimli's elaborate 3-act tapered forged-steel & warm-bronze 360° Dwarven Axe Dance ribbons!
      const gu = fx.unit && fx.unit.h > 0 ? fx.unit : null
      const cx = gu ? gu.x : fx.x
      const cy = (gu ? gu.y : fx.y) + (gu ? terrainOffset(gu) : 0)
      const face = gu ? gu.facing : fx.angle
      const dir = Math.cos(face) < 0 ? -1 : 1
      const drawTaperedArc = (rad, a0, a1, maxThick, rgb, alpha) => {
        const segs = 22
        const ox = [], oy = [], ix = [], iy = []
        for (let i = 0; i <= segs; i++) {
          const u = i / segs
          const ang = a0 + (a1 - a0) * u
          // Razor-sharp taper at tail (u=0) and tip (u=1), thickest around u=0.72!
          const w = maxThick * Math.sin(u * Math.PI) * (0.45 + 0.78 * u)
          const ca = Math.cos(ang), sa = Math.sin(ang)
          ox.push(ca * (rad + w * 0.35)); oy.push(sa * (rad + w * 0.35))
          ix.push(ca * (rad - w * 0.65)); iy.push(sa * (rad - w * 0.65))
        }
        const g = c.createLinearGradient(
          Math.cos(a0) * rad, Math.sin(a0) * rad,
          Math.cos(a1) * rad, Math.sin(a1) * rad
        )
        g.addColorStop(0, `rgba(${rgb},0)`)
        g.addColorStop(0.55, `rgba(${rgb},${(alpha * 0.52).toFixed(3)})`)
        g.addColorStop(0.88, `rgba(${rgb},${alpha.toFixed(3)})`)
        g.addColorStop(1, `rgba(${rgb},0)`)
        c.fillStyle = g
        c.beginPath()
        c.moveTo(ox[0], oy[0])
        for (let i = 1; i <= segs; i++) c.lineTo(ox[i], oy[i])
        for (let i = segs; i >= 0; i--) c.lineTo(ix[i], iy[i])
        c.closePath()
        c.fill()
      }
      c.save()
      c.translate(cx, cy - 8)
      // Act I (0.16..0.42): Tight, razor-sharp overhead-to-forward steel & amber cleave crescent!
      if (f >= 0.16 && f <= 0.42) {
        const q = (f - 0.16) / 0.26
        const env = Math.sin(q * Math.PI)
        c.save()
        c.translate(dir * 10, -14)
        c.scale(dir, 1)
        c.rotate(-0.45 + q * 0.95)
        c.globalCompositeOperation = 'lighter'
        drawTaperedArc(fx.r * 0.48, -1.65, 0.72, 11.5 * env, '232,162,74', env * 0.66)
        drawTaperedArc(fx.r * 0.50, -1.25 + q * 0.22, 0.78, 4.8 * env, '236,244,255', env * 0.92)
        c.restore()
      }
      // Act II (0.34..0.70): Sleek tapered 360° horizontal whirlwind double-blade cyclone!
      if (f >= 0.34 && f <= 0.70) {
        const q = (f - 0.34) / 0.36
        const env = Math.sin(q * Math.PI)
        const spinA = face + q * Math.PI * 2.15
        const rad = fx.r * (0.62 + 0.12 * Math.sin(q * Math.PI))
        c.save()
        c.translate(0, 2)
        c.scale(1, 0.54)
        c.rotate(spinA)
        c.globalCompositeOperation = 'lighter'
        drawTaperedArc(rad * 0.92, -3.05, 0.35, 13.0 * env, '186,62,38', env * 0.42)
        drawTaperedArc(rad * 0.99, -2.35, 0.55, 8.8 * env, '244,196,104', env * 0.72)
        drawTaperedArc(rad * 1.03, -1.35, 0.62, 3.8 * env, '242,248,255', env * 0.95)
        // Fine tangent spark streaks orbiting the blade wake
        for (let i = 0; i < 5; i++) {
          const sa = spinA * 0 + (i * 0.34 - 1.2)
          const sr = rad * (0.98 + (i % 2) * 0.06)
          c.strokeStyle = i > 2 ? 'rgba(255,248,218,' + (env * 0.85).toFixed(2) + ')' : 'rgba(255,176,72,' + (env * 0.72).toFixed(2) + ')'
          c.lineWidth = 1.6
          c.beginPath()
          c.moveTo(Math.cos(sa - 0.14) * sr, Math.sin(sa - 0.14) * sr)
          c.lineTo(Math.cos(sa) * sr, Math.sin(sa) * sr)
          c.stroke()
        }
        c.restore()
      }
      // Act III (0.72..0.98): Crushing leaping overhead slam finisher & ground shockwave!
      if (f >= 0.72) {
        const q = (f - 0.72) / 0.26
        const env = Math.sin(Math.min(1, q) * Math.PI)
        const fadeOut = 1 - q
        c.save()
        c.translate(dir * 22, 12)
        c.globalAlpha = fadeOut * 0.64
        c.strokeStyle = '#f2bf64'; c.lineWidth = 3.2 * fadeOut
        c.beginPath(); c.ellipse(0, 0, fx.r * (0.24 + 0.62 * ease(q)), fx.r * 0.32 * (0.24 + 0.62 * ease(q)), 0, 0, Math.PI * 2); c.stroke()
        c.globalAlpha = fadeOut * 0.38
        c.strokeStyle = '#dfd0b8'; c.lineWidth = 2.0 * fadeOut
        c.beginPath(); c.ellipse(0, 0, fx.r * (0.14 + 0.46 * ease(q)), fx.r * 0.23 * (0.14 + 0.46 * ease(q)), 0, 0, Math.PI * 2); c.stroke()
        // Tapered gleaming steel slam crescent
        c.translate(dir * -12, -28)
        c.scale(dir, 1)
        c.rotate(0.15 + q * 0.65)
        c.globalCompositeOperation = 'lighter'
        drawTaperedArc(fx.r * 0.46, -1.45, 0.52, 9.5 * env, '246,198,108', env * 0.68)
        drawTaperedArc(fx.r * 0.48, -1.15, 0.60, 4.0 * env, '245,250,255', env * 0.94)
        c.restore()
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
