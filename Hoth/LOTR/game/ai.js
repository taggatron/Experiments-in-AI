// Autonomous AI Commanders for 1P Armies of Sauron (Gondor AI) and 1P Gondor & Rohan (Mordor AI).
// Features:
//  - 4-tier selectable AI Difficulty: Easy, Normal (default), Hard (full-strength siege AI), Legendary
//  - Explicit resource budget reservation so AI factions reliably progress HQ upgrades without stalling at Lv 2
//  - Active trade route / war tribute commissioning & dedicated Iron harvesting for late-game tech
//  - Combined-arms staging rally & synchronized assault waves (zero single-troop suicide trickling!)
//  - Smart target priority (Pikemen vs cavalry, Gandalf vs Balrog/Nazgûl, Éowyn vs Witch-king, siege escort cohesion)

const AI_DIFF_ORDER = ['easy', 'normal', 'hard', 'legendary']
const AI_DIFFICULTIES = {
  easy: {
    id: 'easy',
    label: 'Easy',
    short: 'Skirmish',
    desc: 'Relaxed pace · Lower enemy tribute, smaller waves & gentler raids (caps at Lv 3).',
    tickInterval: 2.75,
    incomeMul: 0.74,
    bargeWaveDelayMul: 1.45,
    maxRoutes: 1,
    maxWorkers: 2,
    maxBaseLvlGondor: 3,
    maxBaseLvlMordor: 3,
    techDelayMul: 2.05,
    waveSizeMul: 0.65,
    waveCooldown: 34,
    heroPowerMinScore: 4,
    heroPowerExtraDelay: 16,
    airExtraCooldown: 32,
    smartTarget: false,
    maxTowers: 3,
    maxTrebs: 2,
    maxWalls: 10,
    maxSiegeEngines: 1,
    trainThrottle: 0.58
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    short: 'Recommended',
    desc: 'Balanced battle · Full HQ upgrades & grouped waves, with fairer economy & breathing room.',
    tickInterval: 1.85,
    incomeMul: 0.86,
    bargeWaveDelayMul: 1.24,
    maxRoutes: 2,
    maxWorkers: 3,
    maxBaseLvlGondor: 5,
    maxBaseLvlMordor: 4,
    techDelayMul: 1.48,
    waveSizeMul: 0.82,
    waveCooldown: 18,
    heroPowerMinScore: 3,
    heroPowerExtraDelay: 7,
    airExtraCooldown: 14,
    smartTarget: true,
    maxTowers: 4,
    maxTrebs: 3,
    maxWalls: 11,
    maxSiegeEngines: 1,
    trainThrottle: 0.82
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    short: 'Siege Master',
    desc: 'Full-strength AI · Brisk tech upgrades, strong trade economy & relentless combined-arms waves.',
    tickInterval: 1.15,
    incomeMul: 1.00,
    bargeWaveDelayMul: 1.00,
    maxRoutes: 3,
    maxWorkers: 4,
    maxBaseLvlGondor: 5,
    maxBaseLvlMordor: 5,
    techDelayMul: 1.00,
    waveSizeMul: 1.00,
    waveCooldown: 0,
    heroPowerMinScore: 2,
    heroPowerExtraDelay: 0,
    airExtraCooldown: 0,
    smartTarget: true,
    maxTowers: 5,
    maxTrebs: 4,
    maxWalls: 13,
    maxSiegeEngines: 2,
    trainThrottle: 1.00
  },
  legendary: {
    id: 'legendary',
    label: 'Legendary',
    short: 'War of the Ring',
    desc: 'Overwhelming war machine · Bonus enemy income, rapid tech, all trade routes & massive siege hosts.',
    tickInterval: 0.85,
    incomeMul: 1.18,
    bargeWaveDelayMul: 0.85,
    maxRoutes: 4,
    maxWorkers: 4,
    maxBaseLvlGondor: 5,
    maxBaseLvlMordor: 5,
    techDelayMul: 0.72,
    waveSizeMul: 1.20,
    waveCooldown: 0,
    heroPowerMinScore: 2,
    heroPowerExtraDelay: 0,
    airExtraCooldown: 0,
    smartTarget: true,
    maxTowers: 6,
    maxTrebs: 5,
    maxWalls: 14,
    maxSiegeEngines: 2,
    trainThrottle: 1.00
  }
}

let aiDifficulty = 'normal'
let aiTimer = 0
let aiState = null

function aiDiffCfg() {
  return AI_DIFFICULTIES[aiDifficulty] || AI_DIFFICULTIES.normal
}

function setAIDifficulty(id, silent = false) {
  if (!AI_DIFFICULTIES[id]) return false
  aiDifficulty = id
  aiTimer = Math.min(aiTimer, aiDiffCfg().tickInterval)
  if (typeof syncDifficultyUI === 'function') syncDifficultyUI()
  if (!silent && typeof view === 'function' && typeof W !== 'undefined' && W) view()
  return true
}

function makeAISideState() {
  return {
    savingFor: null,        // { kind, gold, iron, since }
    wavePhase: 'gathering', // 'gathering' | 'marching' | 'assaulting'
    waveNum: 0,
    gatherStart: 0,
    marchStart: 0,
    assaultStart: 0,
    lastWaveEnd: -999,
    nextAirAllowed: 0,
    waveUnits: new Set(),   // unit IDs committed to the active wave
    waveMidPt: null,
    waveTargetPt: null,
    waveWallId: null
  }
}

function resetAI() {
  aiTimer = 0
  aiState = { gondor: makeAISideState(), mordor: makeAISideState() }
}
resetAI()

function ensureAIState() {
  if (!aiState) resetAI()
  return aiState
}

function findClearBuildSpot(anchor, k, minR = 160, maxR = 520, mustBeInCity = false) {
  if (mustBeInCity && typeof MT_CITY_SLOTS !== 'undefined') {
    const prefLvl = k === 7 ? [3, 2, 1] : k === 4 || k === 2 ? [2, 3, 1] : [1, 2, 3]
    for (const lvl of prefLvl) {
      for (const sl of MT_CITY_SLOTS) {
        if (sl.lvl !== lvl) continue
        if (!mtValidBuildSpot(sl, k)) continue
        if (units.some(v => !D[v.k][3] && dist(sl, v) < (D[k][1] + D[v.k][1]) * .45)) continue
        return { x: sl.x, y: sl.y }
      }
    }
  }
  for (let step = 0; step < 36; step++) {
    const ang = step * 1.13 + anchor.id * .7, r = minR + (step / 36) * (maxR - minR)
    const p = { x: clamp(anchor.x + Math.cos(ang) * r, 120, MW - 120), y: clamp(anchor.y + Math.sin(ang) * r, 120, MH - 120) }
    if (!openGround[tile(p)] || trenchAt(p, 28)) continue
    if (mustBeInCity && !mtValidBuildSpot(p, k)) continue
    if (units.some(v => !isFlying(v) && dist(p, v) < (D[k][1] + D[v.k][1]) * .46)) continue
    return p
  }
  return null
}

// Budget-reservation guard: protects gold & iron whenever the AI is saving for an HQ upgrade, Fiery Chasm, or Rohirrim!
function aiCanSpend(side, costG, costI, armyCount, underSiege, isCritical = false) {
  const e = eco[side]
  if (e.cash < costG || e.metal < costI) return false
  if (isCritical) return true
  const st = ensureAIState()[side]
  if (!st.savingFor) return true
  // Under active siege with almost no defenders: permit cheap emergency troops so base isn't overrun while saving
  if (underSiege && armyCount < 5 && costG <= 75 && costI <= 15) return true
  // Otherwise strictly keep the reserved upgrade pool untouched (only spend genuine surplus above reserve!)
  return (e.cash - costG) >= st.savingFor.gold && (e.metal - costI) >= st.savingFor.iron
}

// Commission lucrative recurring supply caravans / Corsair & Barad-dûr tribute routes so AI keeps up economically!
function tickAITrade(side, underSiege) {
  if (typeof factionRoutes !== 'function' || typeof hireRoute !== 'function') return
  const cfg = aiDiffCfg()
  const st = ensureAIState()[side]
  if (underSiege && st.savingFor) return
  const routes = factionRoutes(side)
  const hiredCount = routes.filter(r => r.hired).length
  if (hiredCount >= cfg.maxRoutes) return
  // Hire early road/river routes aggressively (huge ROI!), then air/heavy routes as economy scales
  for (const r of routes) {
    if (r.hired || !canRun(r)) continue
    const fastROI = (r.iron === 0 && r.cost <= 150 && hiredCount < Math.min(2, cfg.maxRoutes)) || (r.reqAir && hiredCount < cfg.maxRoutes && eco[side].metal >= r.iron + 80)
    const nearUpgrade = st.savingFor && eco[side].cash >= st.savingFor.gold - 90
    if (fastROI && !nearUpgrade && eco[side].cash >= r.cost + 35) {
      hireRoute(r, true); return
    }
    if (aiCanSpend(side, r.cost + 40, r.iron + 20, 10, underSiege)) {
      hireRoute(r, true); return
    }
  }
}

// Formation slot around a rally anchor: heavy/melee forward, archers & artillery behind, heroes centrally!
function formationSlot(center, dirX, dirY, u, idx) {
  const len = Math.hypot(dirX, dirY) || 1
  const fx = dirX / len, fy = dirY / len
  const rx = -fy, ry = fx
  const k = u.k
  const isArtillery = k === 21 || k === 27 || k === 46
  const isRanged = k === 19 || k === 25 || k === 32 || k === 36
  const isHeavy = k === 26 || k === 28 || k === 29 || k === 45 || isHero(u)
  const rankOff = isArtillery ? -105 : isRanged ? -52 : isHeavy ? 28 : 58
  const col = ((idx % 7) - 3) * 44
  const rowJitter = (Math.floor(idx / 7) % 3) * -32
  const raw = {
    x: clamp(center.x + fx * (rankOff + rowJitter) + rx * col, 90, MW - 90),
    y: clamp(center.y + fy * (rankOff + rowJitter) + ry * col, 90, MH - 90)
  }
  return isFlying(u) ? raw : accessible(raw)
}

function tickHeroAI(side) {
  const cfg = aiDiffCfg()
  const heroes = units.filter(u => isHero(u) && unitSide(u) === side && u.h > 0 && !u.stun && !u.emerge)
  const foes = units.filter(u => u.h > 0 && u.k !== 8 && unitSide(u) !== side)
  if (!heroes.length || !foes.length) return
  for (const h of heroes) {
    if (heroReady(h) > 0) { h._aiPowerHoldUntil = 0; continue }
    if (cfg.heroPowerExtraDelay > 0) {
      if (!h._aiPowerHoldUntil) h._aiPowerHoldUntil = t + cfg.heroPowerExtraDelay * (0.65 + Math.random() * 0.65)
      if (t < h._aiPowerHoldUntil) continue
    }
    const info = HERO_INFO[h.k]
    let best = null, bestScore = 0
    for (const f of foes) {
      if (dist(h, f) > info.range) continue
      let score = 0
      for (const e of foes) if (dist(e, f) <= info.radius) {
        score += (h.k === 36 && e.k === 41) ? 7
          : (h.k === 43 && e.k === 35) ? 8
          : (h.k === 43 && e.k === 30) ? 5
          : (h.k === 36 && e.k === 30) ? 5
          : (h.k === 41 && !D[e.k][3]) ? 4
          : isHero(e) ? 3 : (e.k === 28 || e.k === 29 || e.k === 45 || e.k === 46) ? 3 : 1
      }
      if (score > bestScore) { bestScore = score; best = f }
    }
    if (best && bestScore >= cfg.heroPowerMinScore) {
      castHeroPower(h, best)
      h._aiPowerHoldUntil = 0
    }
  }
}

// Pick smart counter-target for a unit inside an active engagement (Pikemen -> cav/beasts, Gandalf -> Balrog/Nazgûl, etc.)
function pickSmartCombatTarget(u, foes, maxRange) {
  const smart = aiDiffCfg().smartTarget
  let best = null, bestScore = -1e9
  const k = u.k
  const isPike = k === 18 || k === 24
  const isSiege = k === 29 || k === 46 || k === 21 || k === 27
  for (let i = 0; i < foes.length; i++) {
    const f = foes[i]
    if (f.h <= 0 || f.k === 8) continue
    if (!RANGED_TYPES.has(k) && !isFlying(u) && (isFlying(f) || f.mountedWallId)) continue
    const d = dist(u, f)
    if (d > maxRange) continue
    let score = 1000 - d
    if (smart) {
      if (k === 36 && (f.k === 41 || f.k === 30)) score += 650
      if (k === 36 && f.k === 35) score -= 900 // Witch-king is impervious to Gandalf!
      if (k === 43 && (f.k === 35 || f.k === 30)) score += 650
      if (k === 31 && (f.k === 26 || f.k === 28 || f.k === 29)) score += 350
      if (k === 32 && (f.k === 28 || f.k === 30 || f.k === 26)) score += 350
      if (isPike && (CAVALRY_TYPES.has(f.k) || f.k === 28 || f.k === 26)) score += 320
      if (CAVALRY_TYPES.has(k) && (f.k === 46 || f.k === 27 || f.k === 25 || f.k === 19)) score += 280
      if (isSiege && !D[f.k][3]) score += 420
      if (k === 46 && CAVALRY_TYPES.has(f.k)) score -= 500 // Catapults avoid wasting shots on fast horsemen!
      if (f.k === 29 || f.k === 45 || f.k === 46) score += 220 // Prioritize dangerous enemy siege engines!
    }
    if (score > bestScore) { bestScore = score; best = f }
  }
  return best
}

// ============================================================================
// GONDOR & ROHAN AI (Opponent in default 1P Sauron mode!)
// ============================================================================
function tickGondorAI() {
  const ct = citadel(); if (!ct) return
  const dcfg = aiDiffCfg()
  const st = ensureAIState().gondor
  const gUnits = units.filter(u => !u.enemy && u.k !== 8 && u.h > 0)
  const foes = units.filter(u => u.enemy && u.k !== 8 && u.h > 0)
  const masons = gUnits.filter(u => u.k === 16)
  const caches = units.filter(u => u.k === 8)
  const barracks = gUnits.find(u => u.k === 3 && !u.build)
  const archery = gUnits.find(u => u.k === 4 && !u.build)
  const stables = gUnits.find(u => u.k === 5 && !u.build)
  const workshop = gUnits.find(u => u.k === 6 && !u.build)
  const eyrie = gUnits.find(u => u.k === 7 && !u.build)
  const towers = gUnits.filter(u => u.k === 2)
  const combatField = gUnits.filter(u => D[u.k][3] && u.k !== 16 && !u.mountedWallId && !u.mountTarget)
  const closeThreat = foes.length ? nearest(ct, foes, 1480) : null
  const underSiege = !!closeThreat

  // 0. Strategic Upgrade Budget Reservation (Guarantees smooth HQ Lv 1 -> 2 -> 3 -> 4 -> 5 progression!)
  st.savingFor = null
  const lvl = eco.gondor.baseLevel
  if (!eco.gondor.upgrade && lvl < dcfg.maxBaseLvlGondor) {
    const nxt = lvl + 1
    const cfg = baseUpgradeConfig('gondor', nxt)
    const tm = dcfg.techDelayMul
    const wantUpgrade =
      (nxt === 2 && ((dcfg.id === 'legendary' && barracks && archery) || (t >= 32 * tm && ((barracks && archery) || t >= 58 * tm)))) ||
      (nxt === 3 && (t >= 105 * tm || (stables && combatField.length >= 5 && t >= 82 * tm))) ||
      (nxt === 4 && (t >= 185 * tm || (workshop && combatField.length >= 7 && t >= 150 * tm))) ||
      (nxt === 5 && (t >= 285 * tm || (eco.gondor.rohirrimSummoned && combatField.length >= 7 && t >= 245 * tm)))
    if (cfg && wantUpgrade) {
      if (eco.gondor.cash >= cfg.gold && eco.gondor.metal >= cfg.iron) {
        startBaseUpgrade('gondor', true)
      } else {
        st.savingFor = { kind: 'upgrade', targetLvl: nxt, gold: cfg.gold, iron: cfg.iron }
      }
    }
  }
  // Once Citadel hits Level 4, immediately prioritize summoning Éomer, Éowyn & Riders of Rohan!
  if (!st.savingFor && lvl >= 4 && typeof canSummonRohirrim === 'function' && !canSummonRohirrim('gondor')) {
    if (eco.gondor.cash >= ROHIRRIM_COST.gold && eco.gondor.metal >= ROHIRRIM_COST.iron) {
      summonRohirrim(true)
    } else {
      st.savingFor = { kind: 'rohirrim', gold: ROHIRRIM_COST.gold, iron: ROHIRRIM_COST.iron }
    }
  }

  // Commission Supply Caravans & Great Eagle Couriers to sustain high-tier gold flow!
  tickAITrade('gondor', underSiege)

  // 1. Gondor Masons: finish sites, repair damaged Gate/Citadel/walls, or gather nearest Iron Stockpiles!
  for (const e of masons) {
    if (e.workSite || e.jobs?.length) continue
    const site = gUnits.find(v => v.build > 0)
    if (site) { assignBuild(e, site, false); continue }
    const dmg = gUnits.find(v => !D[v.k][3] && v.h < maxHp(v) * .8)
    if (dmg && eco.gondor.metal > 25 && !st.savingFor) { e.target = dmg; e.goal = null; continue }
    if (!e.target || e.target.h <= 0) {
      const nearC = nearest(e, caches, 1700)
      if (nearC) { e.target = nearC; e.goal = null }
    }
  }

  // 2. Construct Minas Tirith City Buildings, Wall Trebuchets & Fortifications (respecting upgrade budget reservation!)
  if (masons.length) {
    const coreNeeded = !gUnits.some(u => u.k === 3) ? 3
      : !gUnits.some(u => u.k === 4) ? 4
      : !gUnits.some(u => u.k === 5) ? 5
      : !gUnits.some(u => u.k === 6) ? 6
      : !gUnits.some(u => u.k === 7) ? 7 : 0
    // Barracks & Archery Range are mandatory early; Stables/Workshop/Eyrie respect upgrade reservation so Lv3/Lv4 never stall!
    const isEarlyCore = coreNeeded === 3 || coreNeeded === 4
    if (coreNeeded && aiCanSpend('gondor', D[coreNeeded][6], D[coreNeeded][7], combatField.length, underSiege, isEarlyCore)) {
      const spot = findClearBuildSpot(ct, coreNeeded, 220, 740, GOOD_CITY_BUILDINGS.has(coreNeeded))
      if (spot && pay(coreNeeded, 'gondor', true)) {
        const b = add(coreNeeded, spot.x, spot.y); b.build = D[coreNeeded][8]
        const w = masons.find(e => !e.workSite && !e.jobs?.length) || masons[0]
        if (w) assignBuild(w, b, false)
      }
    } else if (!st.savingFor) {
      if (towers.length < dcfg.maxTowers && typeof MT_TOWER_SLOTS !== 'undefined' && aiCanSpend('gondor', D[2][6] + 40, D[2][7] + 20, combatField.length, underSiege)) {
        const openWt = MT_TOWER_SLOTS.find(ts => !towerUnitOnSlot(ts.id) && ts.wallIds.some(isWallSlotBuilt)) || MT_TOWER_SLOTS.find(ts => !towerUnitOnSlot(ts.id))
        if (openWt && pay(2, 'gondor', true)) {
          const b = placeWallTowerOnSlot(openWt, true)
          const w = masons.find(e => !e.workSite && !e.jobs?.length) || masons[0]
          if (w && b) assignBuild(w, b, false)
        }
      } else if (workshop && typeof MT_TREB_SLOTS !== 'undefined' && gUnits.filter(u => u.k === 38).length < dcfg.maxTrebs && aiCanSpend('gondor', D[38][6] + 40, D[38][7] + 20, combatField.length, underSiege)) {
        const openTs = MT_TREB_SLOTS.find(ts => isWallSlotBuilt(ts.wallSlotId) && !trebUnitOnSlot(ts.id))
        if (openTs && pay(38, 'gondor', true)) {
          const tr = placeTrebuchetOnSlot(openTs, true)
          const w = masons.find(e => !e.workSite && !e.jobs?.length) || masons[0]
          if (w && tr) assignBuild(w, tr, false)
        }
      } else if (typeof MT_WALL_SLOTS !== 'undefined' && gUnits.filter(u => u.k === 37).length < dcfg.maxWalls && aiCanSpend('gondor', D[37][6] + 60, D[37][7] + 30, combatField.length, underSiege)) {
        const openWs = MT_WALL_SLOTS.find(sl => !wallUnitOnSlot(sl.id))
        if (openWs && pay(37, 'gondor', true)) {
          const wl = placeWallOnSlot(openWs, true)
          const w = masons.find(e => !e.workSite && !e.jobs?.length) || masons[0]
          if (w && wl) assignBuild(w, wl, false)
        }
      } else if (t > 90 && lvl >= 2 && typeof MT_ARCH_SLOTS !== 'undefined' && aiCanSpend('gondor', D[1][6] + 70, D[1][7] + 35, combatField.length, underSiege)) {
        const openArch = MT_ARCH_SLOTS.find(sl => isArchActive(sl) && !archGateUnitOnSlot(sl.id))
        if (openArch && pay(1, 'gondor', true)) {
          const g = placeArchGateOnSlot(openArch, true)
          const w = masons.find(e => !e.workSite && !e.jobs?.length) || masons[0]
          if (w && g) assignBuild(w, g, false)
        }
      }
    }
  }

  // 3. Train Masons (scaled by difficulty!) & Iconic Heroes (Gimli, Legolas, Gandalf)
  if (ct.queue.length < 1 && pop('gondor') + queuedCount('gondor') < cap('gondor')) {
    if (masons.length < dcfg.maxWorkers && eco.gondor.cash >= D[16][6] && (!st.savingFor || masons.length < 2)) {
      train(16, ct, 'gondor', true)
    } else if (lvl >= 3 && !canTrainHero('gondor', 36) && aiCanSpend('gondor', D[36][6], D[36][7], combatField.length, underSiege, true)) {
      train(36, ct, 'gondor', true)
    } else if (lvl >= 2 && !canTrainHero('gondor', 32) && aiCanSpend('gondor', D[32][6], D[32][7], combatField.length, underSiege)) {
      train(32, ct, 'gondor', true)
    } else if (lvl >= 1 && !canTrainHero('gondor', 31) && aiCanSpend('gondor', D[31][6], D[31][7], combatField.length, underSiege)) {
      train(31, ct, 'gondor', true)
    }
  }

  // 4. Train Balanced Combined-Arms Garrison & Strike Force (respecting upgrade savings & difficulty pacing!)
  if (pop('gondor') + queuedCount('gondor') < cap('gondor')) {
    const nArch = gUnits.filter(u => u.k === 19).length
    const nCav  = gUnits.filter(u => u.k === 20).length
    const nBal  = gUnits.filter(u => u.k === 21).length
    const nInf  = gUnits.filter(u => u.k === 17 || u.k === 18).length
    const maxQ  = dcfg.id === 'legendary' ? 2 : 1
    if (barracks && barracks.queue.length < maxQ && (nInf < 8 || !st.savingFor) && (dcfg.trainThrottle >= 1 || Math.random() < dcfg.trainThrottle) && aiCanSpend('gondor', D[18][6], D[18][7], combatField.length, underSiege)) {
      train(Math.random() < .52 ? 18 : 17, barracks, 'gondor', true)
    }
    if (archery && archery.queue.length < maxQ && nArch < 10 && (dcfg.trainThrottle >= 1 || Math.random() < dcfg.trainThrottle) && aiCanSpend('gondor', D[19][6], D[19][7], combatField.length, underSiege)) {
      train(19, archery, 'gondor', true)
    }
    if (stables && stables.queue.length < 1 && nCav < 6 && (dcfg.trainThrottle >= 1 || Math.random() < dcfg.trainThrottle) && aiCanSpend('gondor', D[20][6], D[20][7], combatField.length, underSiege)) {
      train(20, stables, 'gondor', true)
    }
    if (workshop && workshop.queue.length < 1 && nBal < dcfg.maxSiegeEngines && (dcfg.trainThrottle >= 1 || Math.random() < dcfg.trainThrottle) && aiCanSpend('gondor', D[21][6], D[21][7], combatField.length, underSiege)) {
      train(21, workshop, 'gondor', true)
    }
  }

  // 4b. Mount Gondor Archers atop standing Level 1, 2 & 3 Minas Tirith walls (prioritize outer ring!)
  if (typeof orderMountWall === 'function') {
    const builtWalls = gUnits.filter(u => u.k === 37 && !u.build).sort((a, b) => (a.wallLvl || 1) - (b.wallLvl || 1))
    const freeArchers = gUnits.filter(u => u.k === 19 && !u.mountedWallId && !u.mountTarget)
    for (const a of freeArchers) {
      const wall = builtWalls.find(w => {
        const sl = wallSlotById(w.wallSlotId)
        return sl && (wallArchersOn(w).length + units.filter(v => v.mountTarget?.wallId === w.id).length) < Math.min(sl.maxArchers, 6)
      })
      if (wall) orderMountWall([a], wall, true)
    }
  }

  // 5. COORDINATED FORTRESS DEFENSE & UNIFIED COUNTER-SORTIE WAVES (Never trickle solo Heroes/Riders to die!)
  // Clean dead IDs out of active sortie group
  for (const id of Array.from(st.waveUnits)) {
    const u = getUnitById(id)
    if (!u || u.h <= 0 || u.enemy) st.waveUnits.delete(id)
  }

  const gate = greatGates()[0]
  const rallyAnchor = gate ? mtPt(645, 0.56) : mtPt(580, 0.56)
  const dirToFoe = foes.length ? { x: foes[0].x - rallyAnchor.x, y: foes[0].y - rallyAnchor.y } : { x: 1, y: 0.4 }

  if (underSiege) {
    // Active siege at Minas Tirith: recall/commit ALL field defenders together to crush the besiegers!
    st.wavePhase = 'gathering'
    st.waveUnits.clear()
    for (let i = 0; i < combatField.length; i++) {
      const u = combatField[i]
      u.aiOrder = 'defend'
      const smartTgt = pickSmartCombatTarget(u, foes, 1550) || closeThreat
      if (smartTgt) { u.target = smartTgt; u.goal = null }
    }
  } else if (foes.length) {
    // No immediate threat at the walls -> stage a COHESIVE combined-arms counter-sortie before riding out!
    const staged = combatField.filter(u => !st.waveUnits.has(u.id))
    const sortieMin = Math.max(5, Math.round((st.waveNum === 0 ? 8 : 10) * dcfg.waveSizeMul))
    const waveCooldownOk = st.waveNum === 0 || (t - st.lastWaveEnd) >= dcfg.waveCooldown
    const hasDeadOrRohirrim = staged.some(u => u.k === 42 || u.k === 43 || u.k === 44)
    if (st.wavePhase === 'gathering') {
      if (waveCooldownOk && t >= Math.round(85 * dcfg.techDelayMul) && (staged.length >= sortieMin || (hasDeadOrRohirrim && staged.length >= 6) || (pop('gondor') >= cap('gondor') - 2 && staged.length >= 6))) {
        // Launch unified Gondor & Rohan sortie TOGETHER!
        st.wavePhase = 'assaulting'
        st.waveNum++
        st.assaultStart = t
        st.waveUnits.clear()
        const mCamp = mordorCamp()
        const waveObj = mCamp || nearest(ct, foes, 6000)
        st.waveTargetPt = waveObj ? { x: waveObj.x, y: waveObj.y } : { x: 5000, y: 2250 }
        // Keep 2 infantry behind as Citadel guards; commit the rest as one cohesive strike force!
        let guards = 0
        for (const u of staged) {
          if ((u.k === 17 || u.k === 18) && guards < 2 && staged.length >= 8) { guards++; continue }
          st.waveUnits.add(u.id)
        }
      }
    } else if (st.wavePhase === 'assaulting') {
      if (st.waveUnits.size < 3 || (t - st.assaultStart > 85 && st.waveUnits.size < 5)) {
        // Surviving remnants pull back cleanly to rally with fresh reinforcements instead of dying 1-by-1!
        st.wavePhase = 'gathering'
        st.lastWaveEnd = t
        st.waveUnits.clear()
      }
    }

    // Apply disciplined orders to EVERY Gondor field unit
    let rallyIdx = 0
    for (let i = 0; i < combatField.length; i++) {
      const u = combatField[i]
      if (st.wavePhase === 'assaulting' && st.waveUnits.has(u.id)) {
        u.aiOrder = 'assault'
        const localFoe = pickSmartCombatTarget(u, foes, 620)
        if (localFoe) {
          u.target = localFoe; u.goal = null
        } else if (st.waveTargetPt) {
          u.target = null
          if (!u.goal || dist(u.goal, st.waveTargetPt) > 220) {
            u.goal = formationSlot(st.waveTargetPt, dirToFoe.x, dirToFoe.y, u, i)
          }
        }
      } else {
        // Hold disciplined rally formation right behind the Great Gate (do NOT charge solo across Pelennor!)
        u.aiOrder = 'rally'
        const nearIntruder = pickSmartCombatTarget(u, foes, 520)
        if (nearIntruder) {
          u.target = nearIntruder; u.goal = null
        } else {
          u.target = null
          const slot = formationSlot(rallyAnchor, dirToFoe.x, dirToFoe.y, u, rallyIdx++)
          if (dist(u, slot) > 55) u.goal = slot
        }
      }
    }
  }

  // 6. Call Great Eagles Strafing Attack onto high-value Mordor siege & hero clusters!
  if (eyrie && !airReady('gondor') && t >= st.nextAirAllowed && foes.length) {
    const big = foes.find(u => u.k === 29 || u.k === 45 || u.k === 46 || u.k === 28 || u.k === 41 || u.k === 35 || u.k === 10) || nearest(ct, foes, 2400)
    if (big) {
      requestStrafe({ x: big.x, y: big.y }, 'gondor', true)
      st.nextAirAllowed = t + dcfg.airExtraCooldown
    }
  }
  tickHeroAI('gondor')
}

// ============================================================================
// MORDOR / SAURON AI (Opponent in 1P Gondor mode!)
// ============================================================================
function tickMordorAI() {
  if (!started) return
  const dcfg = aiDiffCfg()
  const st = ensureAIState().mordor
  const mUnits = units.filter(u => u.enemy && u.h > 0)
  const foes = units.filter(u => !u.enemy && u.k !== 8 && u.h > 0)
  const pioneers = mUnits.filter(u => u.k === 22)
  const barges = mUnits.filter(u => u.k === 9)
  const camp = mordorCamp()
  const aerie = mUnits.find(u => u.k === 11 && !u.build)
  const pits = mUnits.find(u => u.k === 12 && !u.build)
  const foundry = mUnits.find(u => u.k === 13 && !u.build)
  const chasm = typeof mordorChasm === 'function' ? mordorChasm() : null
  const combatUnits = mUnits.filter(u => D[u.k][3] && u.k !== 22 && !u.mountedWallId && !u.dockedWallId)
  const campThreat = camp && foes.length ? nearest(camp, foes, 1180) : null
  const underSiege = !!campThreat

  // 0. Strategic Upgrade Budget Reservation (Guarantees smooth War Camp Lv 1 -> 2 -> 3 -> Fiery Chasm -> Lv 4 -> Balrog!)
  st.savingFor = null
  const lvl = eco.mordor.baseLevel
  if (camp && !eco.mordor.upgrade && lvl < dcfg.maxBaseLvlMordor) {
    const nxt = lvl + 1
    const cfg = baseUpgradeConfig('mordor', nxt)
    const tm = dcfg.techDelayMul
    if (nxt === 4 && !chasm && !mUnits.some(u => u.k === 40)) {
      // Must construct Fiery Chasm first to unlock Level 4 & the Balrog!
      if (t >= 175 * tm || (combatUnits.length >= 7 && t >= 150 * tm)) {
        st.savingFor = { kind: 'chasm', gold: D[40][6], iron: D[40][7] }
      }
    } else if (cfg) {
      const reqOk = !cfg.reqBuilding || !!chasm
      const wantUpgrade =
        (nxt === 2 && ((dcfg.id === 'legendary' && pits && foundry) || (t >= 38 * tm && ((pits && foundry) || t >= 58 * tm)))) ||
        (nxt === 3 && (t >= 115 * tm || (aerie && combatUnits.length >= 5 && t >= 92 * tm))) ||
        (nxt === 4 && reqOk && (t >= 200 * tm || (combatUnits.length >= 7 && t >= 175 * tm))) ||
        (nxt === 5 && (t >= 295 * tm || (combatUnits.length >= 10 && t >= 255 * tm)))
      if (reqOk && wantUpgrade) {
        if (eco.mordor.cash >= cfg.gold && eco.mordor.metal >= cfg.iron) {
          startBaseUpgrade('mordor', true)
        } else {
          st.savingFor = { kind: 'upgrade', targetLvl: nxt, gold: cfg.gold, iron: cfg.iron }
        }
      }
    }
  }
  const noBalrog = typeof balrogDisabled !== 'undefined' && balrogDisabled
  // Once Level 4 + Fiery Chasm complete, prioritize awakening the Balrog (unless disabled by One Ring scenario)!
  if (!noBalrog && !st.savingFor && chasm && lvl >= 4 && !canTrainHero('mordor', 41)) {
    if (eco.mordor.cash >= D[41][6] && eco.mordor.metal >= D[41][7]) {
      train(41, chasm, 'mordor', true)
    } else {
      st.savingFor = { kind: 'balrog', gold: D[41][6], iron: D[41][7] }
    }
  }

  // Commission Osgiliath Road Supply Trains, Corsair Galleys & Barad-dûr Tribute to fund Tier 3/4 armies!
  tickAITrade('mordor', underSiege)

  // 1. Fortify landed War Barges along Sauron's War Camp chain (War Camp -> War Pits -> Foundry -> Aerie)
  for (const b of barges) {
    if (!b.transform) {
      const tk = nextBargeTarget()
      if (tk && startTransform(b, tk, null, true)) break
    } else {
      const assigned = pioneers.filter(e => e.jobs?.some(j => j.site === b))
      if (!assigned.length && pioneers.length) assignBuild(pioneers[0], b, false)
    }
  }

  // 2. Idle Pioneers finish construction, repair key buildings, or harvest nearest Iron Stockpiles!
  const caches = units.filter(u => u.k === 8)
  for (const e of pioneers) {
    if (e.workSite || e.jobs?.length) continue
    const site = mUnits.find(v => v.build > 0 || (v.k === 9 && v.transform))
    if (site) { assignBuild(e, site, false); continue }
    const dmg = mUnits.find(v => !D[v.k][3] && v.h < maxHp(v) * .78)
    if (dmg && eco.mordor.metal > 25 && !st.savingFor) { e.target = dmg; e.goal = null; continue }
    if (camp && (!e.target || e.target.h <= 0)) {
      const nearC = nearest(e, caches, 1750)
      if (nearC) { e.target = nearC; e.goal = null }
    }
  }

  // Build Dark Forges (up to 2 for Iron & Pop Cap!) and Fiery Chasm (at Lv 3 for Lv 4 & Balrog!)
  if (camp && pioneers.length) {
    const nForges = darkForges().length + mUnits.filter(u => u.k === 15 && u.build > 0).length
    const maxForges = dcfg.id === 'easy' ? 1 : 2
    if (!noBalrog && lvl >= 3 && dcfg.maxBaseLvlMordor >= 4 && !mUnits.some(u => u.k === 40) && eco.mordor.cash >= D[40][6] && eco.mordor.metal >= D[40][7]) {
      const spot = findClearBuildSpot(camp, 40, 210, 440)
      if (spot && pay(40, 'mordor', true)) {
        const b = add(40, spot.x, spot.y); b.build = D[40][8]
        const w = pioneers.find(e => !e.workSite && !e.jobs?.length) || pioneers[0]
        assignBuild(w, b, false)
      }
    } else if (nForges < maxForges && aiCanSpend('mordor', D[15][6], D[15][7], combatUnits.length, underSiege, nForges === 0 && lvl >= 1)) {
      const spot = findClearBuildSpot(camp, 15, 160, 380)
      if (spot && pay(15, 'mordor', true)) {
        const b = add(15, spot.x, spot.y); b.build = D[15][8]
        const w = pioneers.find(e => !e.workSite && !e.jobs?.length) || pioneers[0]
        assignBuild(w, b, false)
      }
    }
  }

  // 3. Train Pioneers (scaled by difficulty!) & Mordor Heroes (Gothmog, Witch-king)
  if (camp && !camp.queue.length && pop('mordor') + queuedCount('mordor') < cap('mordor')) {
    if (pioneers.length < Math.min(3, dcfg.maxWorkers) && eco.mordor.cash >= D[22][6] && (!st.savingFor || pioneers.length < 2)) {
      train(22, camp, 'mordor', true)
    } else if (lvl >= 3 && !canTrainHero('mordor', 35) && aiCanSpend('mordor', D[35][6], D[35][7], combatUnits.length, underSiege, true)) {
      train(35, camp, 'mordor', true)
    } else if (lvl >= 2 && !canTrainHero('mordor', 34) && aiCanSpend('mordor', D[34][6], D[34][7], combatUnits.length, underSiege)) {
      train(34, camp, 'mordor', true)
    }
  }

  // 4. Train Balanced Combined-Arms Siege Army (respecting HQ upgrade & Balrog budget reservations!)
  if (pop('mordor') + queuedCount('mordor') < cap('mordor')) {
    const pitMaxQ = dcfg.id === 'easy' || dcfg.id === 'normal' ? 1 : 2
    if (pits && pits.queue.length < pitMaxQ && (dcfg.trainThrottle >= 1 || Math.random() < dcfg.trainThrottle)) {
      const nWar = mUnits.filter(u => u.k === 23).length
      const nPik = mUnits.filter(u => u.k === 24).length
      const nArc = mUnits.filter(u => u.k === 25).length
      const pick = nWar <= nPik && nWar <= nArc ? 23 : nPik <= nArc ? 24 : 25
      if (aiCanSpend('mordor', D[pick][6], D[pick][7], combatUnits.length, underSiege)) {
        train(pick, pits, 'mordor', true)
      }
    }
    if (foundry && foundry.queue.length < 1 && (dcfg.trainThrottle >= 1 || Math.random() < dcfg.trainThrottle)) {
      const needGrond = greatGates().length > 0 && !mUnits.some(u => u.k === 29)
      const hasOuterWalls = units.some(u => u.k === 37 && u.wallLvl === 1 && !u.build && u.h > 0)
      const nTowers = mUnits.filter(u => u.k === 45).length
      const nCats = mUnits.filter(u => u.k === 46).length
      const nTrolls = mUnits.filter(u => u.k === 26).length
      const maxSE = dcfg.maxSiegeEngines
      const pick = (hasOuterWalls && nTowers < 1 && st.waveNum >= 1) ? 45
        : (nCats < 1 && lvl >= 2) ? 46
        : (needGrond && lvl >= 2) ? 29
        : (nCats < maxSE && lvl >= 2 && Math.random() < .42) ? 46
        : (hasOuterWalls && nTowers < maxSE && Math.random() < .45) ? 45
        : (nTrolls < (dcfg.id === 'easy' ? 2 : 3) && Math.random() < .55) ? 26
        : (lvl >= 3 && Math.random() < .48) ? 28 : 27
      if (aiCanSpend('mordor', D[pick][6], D[pick][7], combatUnits.length, underSiege)) {
        train(pick, foundry, 'mordor', true)
      }
    }
    if (aerie && aerie.queue.length < 1 && mUnits.filter(u => u.k === 30).length < (dcfg.id === 'easy' ? 1 : 2) && (dcfg.trainThrottle >= 1 || Math.random() < dcfg.trainThrottle)) {
      if (aiCanSpend('mordor', D[30][6], D[30][7], combatUnits.length, underSiege)) {
        train(30, aerie, 'mordor', true)
      }
    }
  }

  // 5. Load nearby Orc Archers onto Mordor AI Mûmakil & trigger Barbed Tusk-Beam Charge into enemy formations!
  for (const mm of mUnits.filter(u => u.k === 28 && u.h > 0)) {
    if ((mm.cargo?.length || 0) < 3) {
      const nearArch = mUnits.filter(u => u.k === 25 && !u.boardTarget && !u.mountedWallId && dist(u, mm) < 300).slice(0, 2)
      if (nearArch.length) orderBoardMumakil(nearArch, mm)
    }
    if (!mm.mumakCharge && typeof mumakChargeReady === 'function' && mumakChargeReady(mm) === 0 && typeof castMumakilCharge === 'function') {
      const groundFoes = foes.filter(f => f.h > 0 && !isFlying(f) && !f.mountedWallId && dist(mm, f) <= 320 && dist(mm, f) >= 55)
      if (groundFoes.length >= 3 || groundFoes.some(f => CAVALRY_TYPES.has(f.k) || isHero(f))) {
        let best = null, bestScore = 0
        for (const cand of groundFoes) {
          let sc = 0
          for (const other of groundFoes) if (dist(cand, other) <= 135) sc += CAVALRY_TYPES.has(other.k) ? 2.5 : isHero(other) ? 3 : 1
          if (sc > bestScore) { bestScore = sc; best = cand }
        }
        if (best && bestScore >= 2.5) castMumakilCharge(mm, best)
      }
    }
  }

  // 6. COORDINATED COMBINED-ARMS STAGING & SYNCHRONIZED ASSAULT WAVES (No single-troop suicide trickling!)
  for (const id of Array.from(st.waveUnits)) {
    const u = getUnitById(id)
    if (!u || u.h <= 0 || !u.enemy || u.mountedWallId || u.dockedWallId) st.waveUnits.delete(id)
  }

  const ct = citadel()
  const gate = greatGates()[0]
  const primaryObj = gate || ct || foes[0]
  const rallyPt = camp
    ? accessible({ x: clamp(camp.x - 420, 3200, MW - 400), y: clamp(camp.y - 120, 450, MH - 450) })
    : { x: 4550, y: 2100 }
  const dirToMT = primaryObj ? { x: primaryObj.x - rallyPt.x, y: primaryObj.y - rallyPt.y } : { x: -1, y: -0.35 }

  if (!st.gatherStart) st.gatherStart = t
  // Only count units NOT already committed deep inside a prior siege as fresh rally reinforcements!
  const staged = combatUnits.filter(u => !st.waveUnits.has(u.id) && !(u.aiOrder === 'assault' && primaryObj && dist(u, primaryObj) < 1350))
  const rawWaveGoal = Math.min(16, 8 + Math.min(3, st.waveNum) * 2 + (lvl >= 3 ? 2 : 0))
  const waveSizeGoal = Math.max(5, Math.round(rawWaveGoal * dcfg.waveSizeMul))
  const waveCooldownOk = st.waveNum === 0 || (t - st.lastWaveEnd) >= dcfg.waveCooldown
  const hasHeavyCore = staged.some(u => u.k === 26 || u.k === 28 || u.k === 29 || u.k === 45 || u.k === 46 || isHero(u))

  if (st.wavePhase === 'gathering') {
    const timeoutSec = Math.round(48 * Math.max(0.85, dcfg.techDelayMul * 0.85))
    const readyByCount = staged.length >= waveSizeGoal && (!foundry || hasHeavyCore || (t - st.gatherStart) > 28)
    const readyByCap = pop('mordor') >= cap('mordor') - 2 && staged.length >= 6
    const readyByTimeout = (t - st.gatherStart) >= timeoutSec && staged.length >= Math.max(5, Math.min(6, waveSizeGoal))
    if (camp && primaryObj && !underSiege && waveCooldownOk && (readyByCount || readyByCap || readyByTimeout)) {
      // LAUNCH COORDINATED MORDOR SIEGE WAVE!
      st.wavePhase = 'marching'
      st.waveNum++
      st.marchStart = t
      st.waveUnits.clear()
      for (const u of staged) st.waveUnits.add(u.id)
      // Mid-Pelennor cohesion regroup point so fast Orcs & Nazgûl arrive TOGETHER with Trolls, Catapults, Grond & Siege Towers!
      const midRaw = { x: mix(rallyPt.x, primaryObj.x, 0.56), y: mix(rallyPt.y, primaryObj.y, 0.56) }
      st.waveMidPt = accessible(midRaw)
      st.waveTargetPt = { x: primaryObj.x, y: primaryObj.y }
      // Pick one coherent outer wall segment for Siege Towers accompanying this wave
      const outerWalls = units.filter(w => w.k === 37 && w.wallLvl === 1 && !w.build && w.h > 0)
      if (outerWalls.length) {
        outerWalls.sort((a, b) => dist(rallyPt, a) - dist(rallyPt, b))
        st.waveWallId = outerWalls[0].id
      } else {
        st.waveWallId = null
      }
    }
  } else if (st.wavePhase === 'marching') {
    const waveList = combatUnits.filter(u => st.waveUnits.has(u.id))
    if (waveList.length < 3) {
      st.wavePhase = 'gathering'; st.gatherStart = t; st.lastWaveEnd = t; st.waveUnits.clear()
    } else {
      let arrivedCount = 0
      for (const u of waveList) if (dist(u, st.waveMidPt) < 340) arrivedCount++
      // Commit entire grouped army to the final siege assault once >= 72% of the wave reached mid-field (or after 20s)!
      if (arrivedCount >= Math.ceil(waveList.length * 0.72) || (t - st.marchStart) >= 20) {
        st.wavePhase = 'assaulting'
        st.assaultStart = t
      }
    }
  } else if (st.wavePhase === 'assaulting') {
    if (st.waveUnits.size < 3 || (t - st.assaultStart > 95 && st.waveUnits.size < 4)) {
      st.wavePhase = 'gathering'
      st.gatherStart = t
      st.lastWaveEnd = t
      st.waveUnits.clear()
    }
  }

  // Dispatch cohesive role-based orders to every Mordor combat unit!
  let rallyIdx = 0
  for (let i = 0; i < combatUnits.length; i++) {
    const u = combatUnits[i]
    const inWave = st.waveUnits.has(u.id)

    if (inWave && st.wavePhase === 'marching') {
      u.aiOrder = 'march'
      const localFoe = pickSmartCombatTarget(u, foes, 340)
      if (localFoe && u.k !== 45) {
        u.target = localFoe; u.goal = null
      } else {
        u.target = null
        const slot = formationSlot(st.waveMidPt, dirToMT.x, dirToMT.y, u, i)
        if (dist(u, slot) > 55) u.goal = slot
      }
    } else if (inWave && st.wavePhase === 'assaulting') {
      u.aiOrder = 'assault'
      if (u.k === 45) {
        // Coordinated Siege Tower push — spread across nearest intact outer walls so multiple towers storm simultaneously!
        if (!u.dockedWallId && !u.siegeTargetWallId) {
          if (typeof orderSiegeTowerNearestWall === 'function') orderSiegeTowerNearestWall(u, true)
          else {
            const wTgt = (st.waveWallId && getUnitById(st.waveWallId)) || null
            if (wTgt && wTgt.h > 0 && !wTgt.build) orderSiegeTowerAssault(u, wTgt, null, true)
          }
        }
      } else if (u.k === 46 || u.k === 27) {
        // Siege artillery stays back at bombardment range firing on Minas Tirith structures/walls/towers!
        const bldTgt = pickSmartCombatTarget(u, foes.filter(f => !D[f.k][3]), 1400) || primaryObj
        if (bldTgt) { u.target = bldTgt; u.goal = null }
      } else if (u.k === 29 && gate) {
        // Grond charges straight for the Great Gate while escorted by the wave & chained Battle Trolls!
        u.target = gate; u.goal = null
        if (typeof grondAttachedCount === 'function' && grondAttachedCount(u) < 2 && typeof attachTrollsToGrond === 'function') {
          const freeTrolls = mUnits.filter(tr => tr.k === 26 && !tr.grondId && !tr.grondApproachId && dist(tr, u) < 340).slice(0, 2 - grondAttachedCount(u))
          if (freeTrolls.length) attachTrollsToGrond(freeTrolls, u)
        }
      } else if (u.k === 26 && (u.grondId || u.grondApproachId)) {
        // Keep chained Battle Trolls focused on hauling GROND!
      } else {
        const smartTgt = pickSmartCombatTarget(u, foes, 620) || primaryObj
        if (smartTgt) { u.target = smartTgt; u.goal = null }
      }
    } else if (u.aiOrder === 'assault' && primaryObj && dist(u, primaryObj) < 1350) {
      // Last 1-2 wounded survivors already fighting at Minas Tirith walls finish their fight instead of walking solo back across Pelennor!
      const localFoe = pickSmartCombatTarget(u, foes, 620) || primaryObj
      if (localFoe && u.k !== 45) { u.target = localFoe; u.goal = null }
    } else {
      // Staged reserve / newly trained reinforcements: HOLD at rallyPt (or defend War Camp together if raided!)
      if (underSiege && campThreat) {
        u.aiOrder = 'defend'
        const defTgt = pickSmartCombatTarget(u, foes, 1180) || campThreat
        if (defTgt && u.k !== 45) { u.target = defTgt; u.goal = null }
      } else {
        u.aiOrder = 'rally'
        const selfDef = pickSmartCombatTarget(u, foes, 360)
        if (selfDef && u.k !== 45) {
          u.target = selfDef; u.goal = null
        } else {
          u.target = null
          const slot = formationSlot(rallyPt, dirToMT.x, dirToMT.y, u, rallyIdx++)
          if (dist(u, slot) > 55) u.goal = slot
        }
      }
    }
  }

  // 7. Synchronize Nazgûl Winged Terror Raid with assaulting waves (or enemy siege threats)!
  if (aerie && !airReady('mordor') && t >= st.nextAirAllowed && foes.length && (st.wavePhase === 'assaulting' || underSiege)) {
    const hitT = campThreat || foes.find(u => u.k === 38 || u.k === 2 || u.k === 1 || u.k === 5) || foes[0]
    if (hitT) {
      requestStrafe({ x: hitT.x, y: hitT.y }, 'mordor', true)
      st.nextAirAllowed = t + dcfg.airExtraCooldown
    }
  }
  tickHeroAI('mordor')
}

function tickAI(dt) {
  aiTimer -= dt
  if (aiTimer > 0) return
  aiTimer = aiDiffCfg().tickInterval
  if (isAISide('gondor')) tickGondorAI()
  if (isAISide('mordor')) tickMordorAI()
}
