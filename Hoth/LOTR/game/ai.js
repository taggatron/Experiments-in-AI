// Autonomous AI Commanders for 1P Armies of Sauron (Gondor AI) and 1P Gondor & Rohan (Mordor AI).
// Gondor AI strictly obeys the Minas Tirith city building prerequisites:
// Builds Barracks -> Archery Range -> Stables of Rohan -> Siege Workshop -> Eagles' Eyrie inside Minas Tirith!
let aiTimer = 0
function resetAI() { aiTimer = 0 }

function findClearBuildSpot(anchor, k, minR = 160, maxR = 520, mustBeInCity = false) {
  if (mustBeInCity && typeof MT_CITY_SLOTS !== 'undefined') {
    // Pick preferred Minas Tirith terrace level: Level 3 for Eagles' Eyrie & Watchtowers,
    // Level 2 for Archery Range, Level 1 for Barracks / Stables / Siege Workshop!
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

function tickHeroAI(side) {
  const heroes = units.filter(u => isHero(u) && unitSide(u) === side && u.h > 0 && !u.stun && !u.emerge)
  const foes = units.filter(u => u.h > 0 && u.k !== 8 && unitSide(u) !== side)
  if (!heroes.length || !foes.length) return
  for (const h of heroes) {
    if (heroReady(h) > 0) continue
    const info = HERO_INFO[h.k]
    let best = null, bestScore = 0
    for (const f of foes) {
      if (dist(h, f) > info.range) continue
      let score = 0
      for (const e of foes) if (dist(e, f) <= info.radius) {
        score += (h.k === 36 && e.k === 41) ? 6
          : (h.k === 43 && e.k === 35) ? 7
          : (h.k === 43 && e.k === 30) ? 5
          : (h.k === 36 && (e.k === 30 || e.k === 35)) ? 5
          : (h.k === 41 && !D[e.k][3]) ? 3
          : isHero(e) ? 3 : (e.k === 28 || e.k === 29) ? 3 : 1
      }
      if (score > bestScore) { bestScore = score; best = f }
    }
    if (best && bestScore >= 2) castHeroPower(h, best)
  }
}

// ---- GONDOR & ROHAN AI (Opponent in default 1P Sauron mode!) ----
function tickGondorAI() {
  const ct = citadel(); if (!ct) return
  const gUnits = units.filter(u => !u.enemy && u.k !== 8 && u.h > 0)
  const masons = gUnits.filter(u => u.k === 16)
  const caches = units.filter(u => u.k === 8)
  const barracks = gUnits.find(u => u.k === 3 && !u.build)
  const archery = gUnits.find(u => u.k === 4 && !u.build)
  const stables = gUnits.find(u => u.k === 5 && !u.build)
  const workshop = gUnits.find(u => u.k === 6 && !u.build)
  const eyrie = gUnits.find(u => u.k === 7 && !u.build)
  const towers = gUnits.filter(u => u.k === 2)

  // 1. Gondor Masons resume unfinished Minas Tirith buildings, repair Great Gate/Citadel, or gather Iron
  for (const e of masons) {
    if (e.workSite || e.jobs?.length) continue
    const site = gUnits.find(v => v.build > 0)
    if (site) { assignBuild(e, site, false); continue }
    const dmg = gUnits.find(v => !D[v.k][3] && v.h < maxHp(v) * .8)
    if (dmg && eco.gondor.metal > 20) { e.target = dmg; e.goal = null; continue }
    if (!e.target) {
      const nearC = nearest(e, caches, 1300)
      if (nearC) e.target = nearC
    }
  }

  // 2. Construct Minas Tirith City Buildings, Ring Walls & Wall Trebuchets!
  if (masons.length) {
    const wantK = !gUnits.some(u => u.k === 3) && eco.gondor.cash >= 130 && eco.gondor.metal >= 60 ? 3
      : !gUnits.some(u => u.k === 4) && eco.gondor.cash >= 130 && eco.gondor.metal >= 60 ? 4
      : !gUnits.some(u => u.k === 5) && eco.gondor.cash >= 175 && eco.gondor.metal >= 85 ? 5
      : !gUnits.some(u => u.k === 6) && eco.gondor.cash >= 195 && eco.gondor.metal >= 100 ? 6
      : !gUnits.some(u => u.k === 7) && eco.gondor.cash >= 215 && eco.gondor.metal >= 115 ? 7
      : towers.length < 6 && eco.gondor.cash >= 135 && eco.gondor.metal >= 75 ? 2 : 0
    if (wantK === 2 && typeof MT_TOWER_SLOTS !== 'undefined') {
      const openWt = MT_TOWER_SLOTS.find(ts => !towerUnitOnSlot(ts.id) && ts.wallIds.some(isWallSlotBuilt)) || MT_TOWER_SLOTS.find(ts => !towerUnitOnSlot(ts.id))
      if (openWt && pay(2, 'gondor', true)) {
        const b = placeWallTowerOnSlot(openWt, true)
        const w = masons.find(e => !e.workSite && !e.jobs?.length) || masons[0]
        if (w && b) assignBuild(w, b, false)
      }
    } else if (wantK) {
      const spot = findClearBuildSpot(ct, wantK, 220, 740, GOOD_CITY_BUILDINGS.has(wantK))
      if (spot && pay(wantK, 'gondor', true)) {
        const b = add(wantK, spot.x, spot.y); b.build = D[wantK][8]
        const w = masons.find(e => !e.workSite && !e.jobs?.length) || masons[0]
        if (w) assignBuild(w, b, false)
      }
    } else if (workshop && typeof MT_TREB_SLOTS !== 'undefined' && gUnits.filter(u => u.k === 38).length < 4 && eco.gondor.cash >= D[38][6] + 45 && eco.gondor.metal >= D[38][7] + 20) {
      // Once Siege Workshop is built, Gondor AI places Wall Trebuchets onto open wall bastion pads!
      const openTs = MT_TREB_SLOTS.find(ts => isWallSlotBuilt(ts.wallSlotId) && !trebUnitOnSlot(ts.id))
      if (openTs && pay(38, 'gondor', true)) {
        const tr = placeTrebuchetOnSlot(openTs, true)
        const w = masons.find(e => !e.workSite && !e.jobs?.length) || masons[0]
        if (w && tr) assignBuild(w, tr, false)
      }
    } else if (typeof MT_WALL_SLOTS !== 'undefined' && gUnits.filter(u => u.k === 37).length < 13 && eco.gondor.cash >= D[37][6] + 75 && eco.gondor.metal >= D[37][7] + 35) {
      // Fortify unbuilt Level 1, 2 & 3 Minas Tirith walls!
      const openWs = MT_WALL_SLOTS.find(sl => !wallUnitOnSlot(sl.id))
      if (openWs && pay(37, 'gondor', true)) {
        const wl = placeWallOnSlot(openWs, true)
        const w = masons.find(e => !e.workSite && !e.jobs?.length) || masons[0]
        if (w && wl) assignBuild(w, wl, false)
      }
    } else if (t > 90 && eco.gondor.baseLevel >= 2 && typeof MT_ARCH_SLOTS !== 'undefined' && eco.gondor.cash >= D[1][6] + 90 && eco.gondor.metal >= D[1][7] + 45) {
      // Seal active Level 2 & Level 3 stairway archways with fortified oak double gates!
      const openArch = MT_ARCH_SLOTS.find(sl => isArchActive(sl) && !archGateUnitOnSlot(sl.id))
      if (openArch && pay(1, 'gondor', true)) {
        const g = placeArchGateOnSlot(openArch, true)
        const w = masons.find(e => !e.workSite && !e.jobs?.length) || masons[0]
        if (w && g) assignBuild(w, g, false)
      }
    }
  }

  // 3. Upgrade Minas Tirith Citadel Lv2 -> Lv5 (unlocks Legolas, Gandalf, Rohirrim at Lv4 & Black Ships at Lv5 + 12:00)!
  if (!eco.gondor.upgrade && eco.gondor.baseLevel < 5) {
    const nxt = eco.gondor.baseLevel + 1, cfg = baseUpgradeConfig('gondor', nxt)
    if (cfg && eco.gondor.cash >= cfg.gold + 70 && eco.gondor.metal >= cfg.iron + 40) startBaseUpgrade('gondor', true)
  }
  if (eco.gondor.baseLevel >= 4 && typeof canSummonRohirrim === 'function' && !canSummonRohirrim('gondor') && eco.gondor.cash >= ROHIRRIM_COST.gold + 40 && eco.gondor.metal >= ROHIRRIM_COST.iron + 20) {
    summonRohirrim(true)
  }
  if (ct.queue.length < 1 && pop('gondor') + queuedCount('gondor') < cap('gondor')) {
    if (eco.gondor.baseLevel >= 3 && !canTrainHero('gondor', 36) && eco.gondor.cash >= D[36][6] && eco.gondor.metal >= D[36][7]) train(36, ct, 'gondor', true)
    else if (eco.gondor.baseLevel >= 2 && !canTrainHero('gondor', 32) && eco.gondor.cash >= D[32][6] && eco.gondor.metal >= D[32][7]) train(32, ct, 'gondor', true)
    else if (eco.gondor.baseLevel >= 1 && !canTrainHero('gondor', 31) && eco.gondor.cash >= D[31][6] && eco.gondor.metal >= D[31][7]) train(31, ct, 'gondor', true)
    else if (masons.length < 3 && eco.gondor.cash >= D[16][6]) train(16, ct, 'gondor', true)
  }

  // 4. Train troops strictly from their unlocked Minas Tirith buildings!
  if (pop('gondor') + queuedCount('gondor') < cap('gondor')) {
    if (stables && stables.queue.length < 1 && eco.gondor.cash >= D[20][6] + 40 && eco.gondor.metal >= D[20][7]) train(20, stables, 'gondor', true)
    if (workshop && workshop.queue.length < 1 && gUnits.filter(u => u.k === 21).length < 2 && eco.gondor.cash >= D[21][6] + 40 && eco.gondor.metal >= D[21][7]) train(21, workshop, 'gondor', true)
    if (archery && archery.queue.length < 1 && eco.gondor.cash >= D[19][6] + 35 && eco.gondor.metal >= D[19][7]) train(19, archery, 'gondor', true)
    if (barracks && barracks.queue.length < 1 && eco.gondor.cash >= D[18][6] + 30) {
      train(Math.random() < .52 ? 18 : 17, barracks, 'gondor', true)
    }
  }

  // 4b. Mount Gondor Archers atop standing Level 1, 2 & 3 Minas Tirith walls!
  if (typeof orderMountWall === 'function') {
    const builtWalls = gUnits.filter(u => u.k === 37 && !u.build)
    const freeArchers = gUnits.filter(u => u.k === 19 && !u.mountedWallId && !u.mountTarget)
    for (const a of freeArchers) {
      const wall = builtWalls.find(w => {
        const sl = wallSlotById(w.wallSlotId)
        return sl && (wallArchersOn(w).length + units.filter(v => v.mountTarget?.wallId === w.id).length) < sl.maxArchers
      })
      if (wall) orderMountWall([a], wall, true)
    }
  }

  // 5. Defend Minas Tirith & counter-charge Sauron forces with Riders of Rohan & Heroes (keep wall archers perched!)
  const foes = units.filter(u => u.enemy && u.h > 0)
  if (foes.length) {
    const closeThreat = nearest(ct, foes, 1750)
    for (const u of gUnits) {
      if (!D[u.k][3] || u.k === 16 || u.target || u.mountedWallId || u.mountTarget) continue
      if (closeThreat) { u.target = closeThreat; u.goal = null }
      else if (t > 85 && (CAVALRY_TYPES.has(u.k) || u.k === 44 || isHero(u)) && gUnits.filter(v => D[v.k][3] && v.k !== 16).length >= 8) {
        const tgt = nearest(u, foes, 4800)
        if (tgt) { u.target = tgt; u.goal = null }
      }
    }
  }

  // 6. Call Great Eagles Strafing Attack from Eagles' Eyrie onto Grond / Mûmakil / Mordor clusters!
  if (eyrie && !airReady('gondor') && foes.length) {
    const big = foes.find(u => u.k === 29 || u.k === 28 || u.k === 35 || u.k === 10) || nearest(ct, foes, 2200)
    if (big) requestStrafe({ x: big.x, y: big.y }, 'gondor', true)
  }
  tickHeroAI('gondor')
}

// ---- MORDOR / SAURON AI (Opponent in 1P Gondor mode!) ----
function tickMordorAI() {
  if (!started) return
  const mUnits = units.filter(u => u.enemy && u.h > 0)
  const pioneers = mUnits.filter(u => u.k === 22)
  const barges = mUnits.filter(u => u.k === 9)
  const camp = mordorCamp()
  const aerie = mUnits.find(u => u.k === 11 && !u.build)
  const pits = mUnits.find(u => u.k === 12 && !u.build)
  const foundry = mUnits.find(u => u.k === 13 && !u.build)

  // 1. Fortify landed War Barges along Sauron's War Camp chain
  for (const b of barges) {
    if (!b.transform) {
      const tk = nextBargeTarget()
      if (tk && startTransform(b, tk, null, true)) break
    } else {
      const assigned = pioneers.filter(e => e.jobs?.some(j => j.site === b))
      if (!assigned.length && pioneers.length) assignBuild(pioneers[0], b, false)
    }
  }

  // 2. Idle Pioneers gather Iron, build Dark Forge / Watchtowers, or repair
  const caches = units.filter(u => u.k === 8)
  for (const e of pioneers) {
    if (e.workSite || e.jobs?.length) continue
    const site = mUnits.find(v => v.build > 0 || (v.k === 9 && v.transform))
    if (site) { assignBuild(e, site, false); continue }
    const dmg = mUnits.find(v => !D[v.k][3] && v.h < maxHp(v) * .8)
    if (dmg && eco.mordor.metal > 20) { e.target = dmg; e.goal = null; continue }
    if (camp && !e.target) {
      const nearC = nearest(e, caches, 1300)
      if (nearC) e.target = nearC
    }
  }

  if (camp && pioneers.length) {
    if (darkForges().length < 1 && eco.mordor.cash >= 210 && eco.mordor.metal >= 110) {
      const spot = findClearBuildSpot(camp, 15, 160, 360)
      if (spot && pay(15, 'mordor', true)) {
        const b = add(15, spot.x, spot.y); b.build = D[15][8]; assignBuild(pioneers[0], b, false)
      }
    } else if (eco.mordor.baseLevel >= 3 && !mUnits.some(u => u.k === 40) && eco.mordor.cash >= D[40][6] + 60 && eco.mordor.metal >= D[40][7] + 30) {
      // Once Mordor reaches Lv 3, construct the Fiery Chasm to unlock Level 4 & the Balrog!
      const spot = findClearBuildSpot(camp, 40, 210, 440)
      if (spot && pay(40, 'mordor', true)) {
        const b = add(40, spot.x, spot.y); b.build = D[40][8]; assignBuild(pioneers[0], b, false)
      }
    }
  }

  // 3. Upgrade Mordor War Camp Lv2/Lv3/Lv4 (requires Fiery Chasm for Lv4!) & summon Gothmog, Witch-king & Balrog!
  const chasm = typeof mordorChasm === 'function' ? mordorChasm() : null
  if (camp && !eco.mordor.upgrade && eco.mordor.baseLevel < 4) {
    const nxt = eco.mordor.baseLevel + 1, cfg = baseUpgradeConfig('mordor', nxt)
    const reqOk = !cfg.reqBuilding || !!chasm
    if (reqOk && eco.mordor.cash >= cfg.gold + 80 && eco.mordor.metal >= cfg.iron + 40) startBaseUpgrade('mordor', true)
  }
  if (chasm && !chasm.queue.length && eco.mordor.baseLevel >= 4 && !canTrainHero('mordor', 41) && eco.mordor.cash >= D[41][6] && eco.mordor.metal >= D[41][7]) {
    train(41, chasm, 'mordor', true)
  }
  if (camp && !camp.queue.length) {
    if (pioneers.length < 2) train(22, camp, 'mordor', true)
    else if (eco.mordor.baseLevel >= 3 && !canTrainHero('mordor', 35) && eco.mordor.cash >= D[35][6] && eco.mordor.metal >= D[35][7]) train(35, camp, 'mordor', true)
    else if (eco.mordor.baseLevel >= 2 && !canTrainHero('mordor', 34) && eco.mordor.cash >= D[34][6] && eco.mordor.metal >= D[34][7]) train(34, camp, 'mordor', true)
  }

  // 4. Train Orc Warriors/Pikemen/Archers, Trolls, Ballistas, Mûmakil, GROND & Nazgûl Fellbeasts!
  if (pop('mordor') + queuedCount('mordor') < cap('mordor')) {
    if (pits && pits.queue.length < 2 && eco.mordor.cash >= 90) {
      const pick = Math.random() < .38 ? 23 : Math.random() < .52 ? 24 : 25
      train(pick, pits, 'mordor', true)
    }
    if (foundry && foundry.queue.length < 1) {
      const needGrond = greatGates().length > 0 && !mUnits.some(u => u.k === 29)
      const hasOuterWalls = units.some(u => u.k === 37 && u.wallLvl === 1 && !u.build && u.h > 0)
      const wantTower = hasOuterWalls && mUnits.filter(u => u.k === 45).length < 2 && eco.mordor.cash >= D[45][6] + 30 && eco.mordor.metal >= D[45][7] + 15
      const wantCatapult = mUnits.filter(u => u.k === 46).length < 2 && eco.mordor.cash >= D[46][6] + 25 && eco.mordor.metal >= D[46][7] + 15
      const pick = needGrond && eco.mordor.cash >= D[29][6] && eco.mordor.metal >= D[29][7] ? 29
        : wantCatapult && Math.random() < .42 ? 46
        : wantTower && Math.random() < .52 ? 45
        : eco.mordor.cash >= D[28][6] + 40 && eco.mordor.metal >= D[28][7] + 20 ? 28
        : Math.random() < .55 ? 26 : 27
      if (eco.mordor.cash >= D[pick][6] && eco.mordor.metal >= D[pick][7]) train(pick, foundry, 'mordor', true)
    }
    if (aerie && aerie.queue.length < 1 && mUnits.filter(u => u.k === 30).length < 2 && eco.mordor.cash >= D[30][6] + 40 && eco.mordor.metal >= D[30][7]) {
      train(30, aerie, 'mordor', true)
    }
  }

  // 5. Load nearby Orc Archers onto Mordor AI Mûmakil!
  for (const mm of mUnits.filter(u => u.k === 28 && (u.cargo?.length || 0) < 3)) {
    const nearArch = mUnits.filter(u => u.k === 25 && !u.boardTarget && dist(u, mm) < 280).slice(0, 2)
    if (nearArch.length) orderBoardMumakil(nearArch, mm)
  }

  // 6. Call Nazgûl Winged Terror Raid from Nazgûl Aerie
  if (aerie && !airReady('mordor')) {
    const targets = units.filter(u => !u.enemy && u.k !== 8 && u.k !== 0 && u.h > 0)
    const hitT = targets.find(u => u.k === 1 || u.k === 2 || u.k === 5) || targets[0]
    if (hitT) requestStrafe({ x: hitT.x, y: hitT.y }, 'mordor', true)
  }
  tickHeroAI('mordor')
}

function tickAI(dt) {
  aiTimer -= dt
  if (aiTimer > 0) return
  aiTimer = 1.25
  if (isAISide('gondor')) tickGondorAI()
  if (isAISide('mordor')) tickMordorAI()
}
