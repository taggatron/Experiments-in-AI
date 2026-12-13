// Mûmakil War Oliphaunt Troop Transport System!
// Up to 6 Mordor infantry (Orc Warriors, Mordor Pikemen, Orc Archers, Orc Pioneers) can climb
// aboard a Mûmakil's wooden Haradrim war howdah! Garrisoned Orc Archers fire arrow volleys from
// atop the towering howdah while the Mûmakil marches and tramples enemies, and troops can be
// deployed onto the battlefield at any time with [E] or the HUD Deploy button!
const MUMAKIL_CAP = 6
const BOARDABLE_TYPES = new Set([22, 23, 24, 25]) // Orc Pioneer, Orc Warrior, Mordor Pikeman, Orc Archer

function isMumakil(u) { return !!u && u.k === 28 }
function canBoardMumakil(u, mumak) {
  return !!u && !!mumak && u.h > 0 && mumak.h > 0 && isMumakil(mumak)
    && u.enemy && mumak.enemy && BOARDABLE_TYPES.has(u.k)
    && (mumak.cargo?.length || 0) < MUMAKIL_CAP
}

function boardUnitOntoMumakil(u, mumak) {
  if (!canBoardMumakil(u, mumak)) return false
  mumak.cargo = mumak.cargo || []
  // Save full troop record inside the Mûmakil's howdah
  mumak.cargo.push({ k: u.k, h: u.h, id: u.id, fireCd: Math.random() * .6 })
  // Remove passenger from active ground units without counting as a casualty!
  u._boarded = true
  u.h = 0
  sel = sel.filter(v => v !== u)
  if (typeof SFX !== 'undefined') SFX.ui('board', { side: 'mordor' })
  if (activeSide === 'mordor') {
    say(D[u.k][0] + ' boarded Mûmakil (' + mumak.cargo.length + '/' + MUMAKIL_CAP + ')')
  }
  cache = ''
  return true
}

function orderBoardMumakil(troops, mumak) {
  let sent = 0
  const freeSlots = MUMAKIL_CAP - (mumak.cargo?.length || 0)
  if (freeSlots <= 0) {
    if (activeSide === 'mordor') say('Mûmakil howdah is full (' + MUMAKIL_CAP + '/' + MUMAKIL_CAP + ')')
    return 0
  }
  for (const u of troops) {
    if (!BOARDABLE_TYPES.has(u.k) || !u.enemy || u.h <= 0) continue
    if (sent >= freeSlots) break
    u.boardTarget = mumak
    u.target = null
    u.goal = null
    if (isEngineer(u)) clearWork(u)
    sent++
  }
  if (sent && activeSide === 'mordor') {
    say(sent + ' Mordor troop' + (sent > 1 ? 's' : '') + ' boarding Mûmakil howdah!')
  }
  return sent
}

function rallyNearbyIntoMumakil(mumak) {
  if (!isMumakil(mumak) || mumak.h <= 0) return 0
  const slots = MUMAKIL_CAP - (mumak.cargo?.length || 0)
  if (slots <= 0) {
    if (activeSide === 'mordor') say('Mûmakil howdah is full (' + MUMAKIL_CAP + '/' + MUMAKIL_CAP + ')')
    return 0
  }
  // Prefer Orc Archers first (they shoot from the howdah!), then Pikemen & Warriors
  const nearby = units
    .filter(u => u.h > 0 && u.enemy && BOARDABLE_TYPES.has(u.k) && dist(u, mumak) <= 440)
    .sort((a, b) => (a.k === 25 ? -180 : 0) - (b.k === 25 ? -180 : 0) + dist(a, mumak) - dist(b, mumak))
    .slice(0, slots)
  if (!nearby.length) {
    if (activeSide === 'mordor') say('Move Orc Archers, Warriors, or Pikemen near the Mûmakil to board')
    return 0
  }
  return orderBoardMumakil(nearby, mumak)
}

function deployMumakilCargo(mumak, emergency = false) {
  if (!isMumakil(mumak) || !mumak.cargo?.length) {
    if (!emergency && activeSide === 'mordor') say('No troops aboard this Mûmakil')
    return 0
  }
  const list = mumak.cargo.splice(0)
  const spawned = []
  list.forEach((p, i) => {
    const ang = (i / Math.max(1, list.length)) * Math.PI * 2 + .4
    const pos = accessible({ x: mumak.x + Math.cos(ang) * 74, y: mumak.y + Math.sin(ang) * 52 + 12 })
    const u = add(p.k, pos.x, pos.y)
    u.h = emergency ? Math.max(15, Math.round(p.h * .55)) : Math.min(D[p.k][2], p.h)
    u.facing = mumak.facing
    spawned.push(u)
  })
  if (typeof SFX !== 'undefined') SFX.mumakil('trumpet', mumak.x, mumak.y)
  if (!emergency && activeSide === 'mordor') {
    say('Mûmakil deployed ' + spawned.length + ' Mordor warriors!')
  }
  cache = ''
  return spawned.length
}

function tickTransports(dt, allies) {
  // Handle troops running toward a Mûmakil to board
  for (const u of units) {
    if (!u.boardTarget || u.h <= 0) continue
    const m = u.boardTarget
    if (!m || m.h <= 0 || (m.cargo?.length || 0) >= MUMAKIL_CAP) {
      u.boardTarget = null; continue
    }
    if (dist(u, m) <= 84) {
      boardUnitOntoMumakil(u, m)
      u.boardTarget = null
    } else {
      terrainMove(u, m, D[u.k][3] * 1.15, dt, false)
    }
  }
  // Embarked Orc Archers shoot arrows from the towering Mûmakil howdah while marching!
  for (const m of units) {
    if (!isMumakil(m) || m.h <= 0 || !m.cargo?.length) continue
    for (let idx = 0; idx < m.cargo.length; idx++) {
      const p = m.cargo[idx]
      if (p.k !== 25) continue // Orc Archers fire from the howdah!
      p.fireCd = (p.fireCd || 0) - dt
      if (p.fireCd > 0) continue
      const foe = nearest(m, allies, 310)
      if (!foe) continue
      p.fireCd = 1.05 + (idx % 3) * .12
      const w = D[m.k][1], h = w * (art[m.k].naturalHeight || 1) / (art[m.k].naturalWidth || 1)
      const seat = howdahSeat(m, idx, m.x, m.y + terrainOffset(m) - .74 * h, w, h)
      const ox = seat.x + 3, oy = seat.y - 4
      const damage = D[25][5] * 1.15
      const shot = {
        kind: 'arrow', from: { x: ox, y: oy },
        to: { x: foe.x, y: foe.y + terrainOffset(foe) - (isFlying(foe) ? 74 : 12) },
        color: '#ff9640', flaming: true, dur: clamp(dist(m, foe) / 480, .25, .62)
      }
      if (foe.k === 17 && isHostile(m, foe)) shootGuardableArrow(m, foe, damage, shot)
      else {
        dealDamage(m, foe, damage)
        spawnProjectile(shot)
      }
      if (typeof SFX !== 'undefined') SFX.bow(ox, oy, true)
      if (foe.h <= 0 && typeof spawnDeathFall === 'function') spawnDeathFall(foe, m.x, m.y)
    }
  }
  tickSiegeTowers(dt)
}

function howdahSeat(u, i, cx, topY, w, h) {
  return {
    x: cx + ((i % 3) - 1) * w * .085,
    y: topY + h * (.18 + Math.floor(i / 3) * .09) + Math.sin(t * 4.5 + i * 1.7 + u.id) * 1.4
  }
}

function drawMumakilCargoVisuals(u, cx, topY, w, h) {
  if (!isMumakil(u) || !u.cargo?.length) return
  c.save()
  const count = u.cargo.length
  // Draw tiny Orc helmet silhouettes & glowing ember arrow tips along the howdah parapet!
  for (let i = 0; i < count; i++) {
    const { x: px, y: py } = howdahSeat(u, i, cx, topY, w, h)
    c.fillStyle = '#1d1614'
    c.beginPath(); c.arc(px, py, 3.6, 0, Math.PI * 2); c.fill()
    c.strokeStyle = u.cargo[i].k === 25 ? '#ff9c38' : '#b8bec4'
    c.lineWidth = 1.4
    c.beginPath(); c.moveTo(px - 3, py + 2); c.lineTo(px + 3, py - 4); c.stroke()
  }
  c.restore()
}

function cargoSummary(m) {
  if (!m?.cargo?.length) return 'Empty (0/' + MUMAKIL_CAP + ') · Right-click troops onto Mûmakil to board'
  const arch = m.cargo.filter(p => p.k === 25).length
  const melee = m.cargo.length - arch
  return 'Cargo ' + m.cargo.length + '/' + MUMAKIL_CAP + (arch ? ' · ' + arch + ' firing Archer' + (arch > 1 ? 's' : '') : '') + (melee ? ' · ' + melee + ' melee' : '') + ' · [E] Deploy'
}

// ---- MORDOR SIEGE TOWER (k=45): TROLL-PUSHED, 15 AUTO-LOADED ORCS, ANIMATED WALL-TOP DRAWBRIDGE! ----
const SIEGE_TOWER_CREW_TEMPLATE = [23, 23, 23, 23, 23, 23, 23, 23, 24, 24, 24, 24, 25, 25, 25] // 15 assault troops!
function isSiegeTower(u) { return !!u && u.k === 45 }

function findSiegeTowerDockSpot(wallUnit, fromPt, prefAngle = null) {
  if (!wallUnit || wallUnit.k !== 37 || wallUnit.wallLvl !== 1 || wallUnit.build || wallUnit.h <= 0) return null
  const sl = typeof wallSlotById === 'function' ? wallSlotById(wallUnit.wallSlotId) : null
  if (!sl) return null
  const polFrom = fromPt ? mtPolar(fromPt) : { a: sl.aMid }
  const targetA = prefAngle != null ? clamp(prefAngle, sl.a0 + 0.08, sl.a1 - 0.08) : clamp(polFrom.a, sl.a0 + 0.08, sl.a1 - 0.08)
  // Sample candidate angles along this outer wall, keeping clear of trebuchet bastion turrets & already-docked towers!
  const dockedAs = units.filter(v => isSiegeTower(v) && v.h > 0 && v.dockedWallId === wallUnit.id && v.dockAngle != null).map(v => v.dockAngle)
  let bestA = targetA, bestScore = Infinity
  for (let i = 0; i <= 14; i++) {
    const a = (sl.a0 + 0.07) + (sl.a1 - sl.a0 - 0.14) * (i / 14)
    if (sl.trebA !== null && Math.abs(angDiff(a, sl.trebA)) < 0.105) continue
    let penalty = Math.abs(a - targetA)
    for (const da of dockedAs) if (Math.abs(a - da) < 0.12) penalty += 1.5
    if (penalty < bestScore) { bestScore = penalty; bestA = a }
  }
  // Pick closest open ground spot right flush against the outer wall foot (zero grass gap!)
  let dockPt = null
  for (const dr of [12, 18, 24, 32, 42]) {
    const cand = mtPt(sl.rOut + dr, bestA)
    if (openGround[tile(cand)]) { dockPt = cand; break }
  }
  if (!dockPt) dockPt = accessible(mtPt(sl.rOut + 24, bestA))
  const wallTopPt = mtPt(sl.rOut - 22, bestA)
  return { wallUnit, sl, aDock: bestA, dockPt, wallTopPt }
}

function orderSiegeTowerAssault(tower, wallUnit, prefAngle = null, silent = false) {
  if (!isSiegeTower(tower) || tower.h <= 0) return false
  const spot = findSiegeTowerDockSpot(wallUnit, tower, prefAngle)
  if (!spot) {
    if (!silent && activeSide === 'mordor') say('Target an intact Level 1 Minas Tirith outer wall!')
    return false
  }
  tower.dockedWallId = null
  tower.bridgeOpen = 0
  tower.bridgeSlammed = false
  tower.siegeTargetWallId = wallUnit.id
  tower.siegeTargetSpot = spot
  tower.target = null
  tower.goal = { x: spot.dockPt.x, y: spot.dockPt.y }
  if (!silent && activeSide === 'mordor') {
    say('Trolls pushing Siege Tower toward ' + spot.sl.label + ' (' + (tower.siegeCrew?.length || 0) + ' Orcs aboard)!')
    if (typeof SFX !== 'undefined') SFX.grond('horn', tower.x, tower.y)
  }
  cache = ''
  return true
}

function orderSiegeTowerNearestWall(tower, silent = false) {
  if (!isSiegeTower(tower) || tower.h <= 0) return false
  const outerWalls = units.filter(w => w.k === 37 && w.wallLvl === 1 && !w.build && w.h > 0)
  if (!outerWalls.length) {
    if (!silent && activeSide === 'mordor') say('All outer walls have fallen — march straight into Minas Tirith!')
    return false
  }
  outerWalls.sort((a, b) => dist(tower, a) - dist(tower, b))
  return orderSiegeTowerAssault(tower, outerWalls[0], null, silent)
}

function orderBoardDockedSiegeTower(group, tower) {
  if (!isSiegeTower(tower) || !tower.dockedWallId || (tower.bridgeOpen || 0) < 0.9) return 0
  let sent = 0
  for (const u of group) {
    if (!u.enemy || u.h <= 0 || u.mountedWallId || !WALL_WALKABLE.has(u.k)) continue
    u.siegeBoardTarget = tower
    u.target = null
    u.goal = accessible({ x: tower.x + (Math.cos(tower.facing || Math.PI) < 0 ? 48 : -48), y: tower.y + 12 })
    sent++
  }
  if (sent && activeSide === 'mordor') say(sent + ' Mordor troop' + (sent > 1 ? 's' : '') + ' climbing Siege Tower onto Minas Tirith wall!')
  return sent
}

function deploySiegeTowerWreck(tower) {
  if (!isSiegeTower(tower)) return
  const crew = tower.siegeCrew ? tower.siegeCrew.splice(0) : []
  const survivors = Math.min(4, Math.ceil(crew.length * 0.28))
  for (let i = 0; i < survivors; i++) {
    const k = crew[i]
    const ang = (i / Math.max(1, survivors)) * Math.PI * 2 + 0.5
    const pos = accessible({ x: tower.x + Math.cos(ang) * 58, y: tower.y + Math.sin(ang) * 40 })
    const orc = add(k, pos.x, pos.y)
    orc.h = Math.max(20, Math.round(D[k][2] * 0.55))
    orc.stun = 0.8
  }
  if (typeof spawnExplosion === 'function') spawnExplosion(tower.x, tower.y - 42, 74, '#ff7a28')
  if (typeof spawnSmokePuff === 'function') {
    for (let i = 0; i < 6; i++) spawnSmokePuff(tower.x + (Math.random() - .5) * 60, tower.y - 35 - Math.random() * 60, (Math.random() - .5) * 28, -28 - Math.random() * 34, 16, 44, 1.4, 'dark', 0.65)
  }
  cache = ''
}

function siegeTowerSummary(u) {
  const n = u?.siegeCrew?.length || 0
  if (u?.dockedWallId) {
    return (u.bridgeOpen >= 0.95 ? 'Drawbridge lowered onto outer wall · ' : 'Lowering drawbridge... · ') +
      (n ? n + ' Orcs storming battlements' : 'Assault bridge open (right-click Orcs here to climb wall!)')
  }
  return 'Pushed by Olog-hai Trolls · ' + n + '/15 Orcs aboard · Push against Minas Tirith outer wall to open drawbridge'
}

function spawnOrcOntoWallFromTower(tower, wallUnit, sl, k, idx) {
  const spread = ((idx % 7) - 3) * 0.028
  const aSpawn = clamp(tower.dockAngle + spread, sl.a0 + 0.02, sl.a1 - 0.02)
  const lane = 12 - (idx % 4) * 9
  const info = mtWallWalkInfoAt(0, aSpawn, lane)
  const pos = mtPt(info.ok ? info.rWalk : sl.rWall, aSpawn)
  const orc = add(k, pos.x, pos.y)
  orc.mountedWallId = wallUnit.id
  orc.wallSlotIdx = idx % sl.archerSlots.length
  orc.wallRing = 0
  orc.wallAngle = aSpawn
  orc.wallLane = lane
  orc.wallGoalLane = lane
  orc.elevation = sl.elevTop
  orc.facing = Math.atan2(MT.y - pos.y, MT.x - pos.x)
  // Spread assault wave cleanly along the wide battlements right away!
  const fanA = clamp(tower.dockAngle + ((idx % 2 === 0 ? 1 : -1) * (0.04 + (idx % 5) * 0.026)), sl.a0 + 0.03, sl.a1 - 0.03)
  if (mtCanWalkParapet(0, aSpawn, fanA)) orc.wallGoalAngle = fanA
  return orc
}

function tickSiegeTowers(dt) {
  if (typeof MT_WALL_SLOTS === 'undefined') return
  for (let i = 0; i < units.length; i++) {
    const u = units[i]
    if (u.h <= 0) continue

    // Ground Mordor foot troops climbing up a docked Siege Tower's rear ladder onto the outer wall!
    if (u.siegeBoardTarget && !u.mountedWallId) {
      const tw = u.siegeBoardTarget
      if (!tw || tw.h <= 0 || !tw.dockedWallId || (tw.bridgeOpen || 0) < 0.9) {
        u.siegeBoardTarget = null
      } else if (dist(u, tw) <= 84) {
        const w = _unitMap.get(tw.dockedWallId)
        const sl = w && w.h > 0 && !w.build ? wallSlotById(w.wallSlotId) : null
        if (w && sl) {
          const lane = ((u.id % 4) - 1.5) * 8
          const info = mtWallWalkInfoAt(0, tw.dockAngle, lane)
          const pos = mtPt(info.ok ? info.rWalk : sl.rWall, tw.dockAngle)
          u.mountedWallId = w.id; u.wallSlotIdx = 0; u.wallRing = 0; u.wallAngle = tw.dockAngle; u.wallLane = lane
          u.x = pos.x; u.y = pos.y; u.elevation = sl.elevTop; u.goal = null; u.target = null
        }
        u.siegeBoardTarget = null
      }
    }

    if (!isSiegeTower(u)) continue
    if (u.bridgeOpen == null) u.bridgeOpen = 0

    // 1. Check if already docked against a Minas Tirith outer wall
    if (u.dockedWallId) {
      const w = _unitMap.get(u.dockedWallId)
      const sl = w && w.h > 0 && !w.build ? wallSlotById(w.wallSlotId) : null
      if (!w || !sl) {
        // Wall crumbled beneath drawbridge — retract bridge cleanly!
        u.dockedWallId = null
        u.bridgeOpen = Math.max(0, u.bridgeOpen - dt * 1.4)
        u.bridgeSlammed = false
        continue
      }
      // Lock facing squarely toward the outer wall battlement & lower hinged drawbridge smoothly!
      u.goal = null
      u.moving = false
      const wp = u.dockWallTopPt || mtPt(sl.rOut - 18, u.dockAngle)
      u.facing = Math.atan2(wp.y - u.y, wp.x - u.x)
      if (u.bridgeOpen < 1) {
        u.bridgeOpen = Math.min(1, u.bridgeOpen + dt / 0.85)
        if (u.bridgeOpen >= 1 && !u.bridgeSlammed) {
          u.bridgeSlammed = true
          if (typeof SFX !== 'undefined') SFX.grond('impact', wp.x, wp.y)
          if (typeof spawnSmokePuff === 'function') {
            for (let p = 0; p < 5; p++) spawnSmokePuff(wp.x + (Math.random() - .5) * 32, wp.y - sl.elevTop + (Math.random() - .5) * 14, (Math.random() - .5) * 26, -18 - Math.random() * 22, 10, 28, 0.9, 'light', 0.45)
          }
          if (activeSide === 'mordor' || activeSide === 'gondor') {
            say('Mordor Siege Tower drawbridge slammed onto ' + sl.label + '! Orcs storming the walls!')
          }
          cache = ''
        }
      } else if (u.siegeCrew && u.siegeCrew.length > 0) {
        // Pour the 15 auto-loaded Orc assault troops out across the drawbridge onto the wide outer wall!
        u.deployCd = (u.deployCd || 0) - dt
        if (u.deployCd <= 0) {
          u.deployCd = 0.24
          const nextK = u.siegeCrew.shift()
          const spawnedIdx = 15 - u.siegeCrew.length
          spawnOrcOntoWallFromTower(u, w, sl, nextK, spawnedIdx)
          if (u.siegeCrew.length === 0) cache = ''
        }
      }
      continue
    }

    // 2. Retract bridge if moving away
    if (u.bridgeOpen > 0) u.bridgeOpen = Math.max(0, u.bridgeOpen - dt * 1.6)

    // 3. Auto-dock onto target outer wall (or ANY built Level 1 outer wall when pushed right up against it!)
    if (!started && u.enemy) continue
    let dockSpot = null
    if (u.siegeTargetWallId) {
      const tw = _unitMap.get(u.siegeTargetWallId)
      if (tw && tw.h > 0 && !tw.build && u.siegeTargetSpot) {
        if (dist(u, u.siegeTargetSpot.dockPt) <= 52) dockSpot = u.siegeTargetSpot
      } else {
        u.siegeTargetWallId = null; u.siegeTargetSpot = null
      }
    }
    if (!dockSpot) {
      const pol = mtPolar(u)
      if (pol.r >= 760 && pol.r <= 858) {
        for (let wi = 0; wi < MT_WALL_SLOTS.length; wi++) {
          const sl = MT_WALL_SLOTS[wi]
          if (sl.wallIdx !== 0 || pol.a < sl.a0 + 0.03 || pol.a > sl.a1 - 0.03) continue
          const wu = wallUnitOnSlot(sl.id)
          if (wu && !wu.build && wu.h > 0) {
            dockSpot = findSiegeTowerDockSpot(wu, u, pol.a)
            break
          }
        }
      }
    }
    if (dockSpot) {
      u.dockedWallId = dockSpot.wallUnit.id
      u.dockAngle = dockSpot.aDock
      u.dockWallTopPt = dockSpot.wallTopPt
      // Snug Siege Tower wheels flush against the outer stone wall foot (compensating sprite ground draw offset!)
      const snR = dockSpot.sl.rOut + 10
      const snP = mtPt(snR, dockSpot.aDock)
      const southComp = Math.max(0, Math.sin(dockSpot.aDock)) * 22
      u.x = snP.x; u.y = snP.y - southComp
      u.siegeTargetWallId = null
      u.siegeTargetSpot = null
      u.goal = null
      u.bridgeSlammed = false
      cache = ''
    }
  }
}
