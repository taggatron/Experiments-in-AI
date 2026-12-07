// High-Resolution Photorealistic Multi-Level Playable Minas Tirith (7200x4000 Pelennor Fields):
// - Pre-rendered weathered limestone tiers, staircases & craggy rock prow (mt_base.png, mt_prow.png)
//   matching 0.png (Citadel), 1.png (Gatehouse) & 2.png (Watchtower) pixel-for-pixel!
// - 15 Buildable & Destructible Curved Ashlar Wall Segments with arched machicolations & 3D merlons!
// - 12 Wall-Embedded Watchtower Bastion Sockets across Levels 1, 2 & 3!
// - Archer Wall-Mounting Battlement Slots (3-4 archers per wall with +range & 45% cover!)
// - 8 Dedicated Stone Wall Trebuchet Bastion Pads (unlocked by Siege Workshop!)
const MT = { x: 2220, y: 1260, ry: 0.72, prowAng: 0.56 }
const MT_BW = 2100, MT_BH = 1780, MT_OX = MT_BW / 2, MT_OY = MT_BH / 2 + 165

// Photorealistic pre-rendered architectural layers & seamless tileable stone textures!
const mtArt = {
  base: img('mt_base.png'),
  prow: img('mt_prow.png'),
  white: img('mt_stone_white.jpg'),
  black: img('mt_stone_black.jpg'),
  pave: img('mt_pave.jpg')
}
let mtPats = null
function getMtPatterns(ctx) {
  if (mtPats && mtPats.white && mtPats.black && mtPats.pave) return mtPats
  if (!mtArt.white.naturalWidth || !mtArt.black.naturalWidth || !mtArt.pave.naturalWidth) return null
  mtPats = {
    white: ctx.createPattern(mtArt.white, 'repeat'),
    black: ctx.createPattern(mtArt.black, 'repeat'),
    pave: ctx.createPattern(mtArt.pave, 'repeat')
  }
  return mtPats
}

function mtPolar(p) {
  const dx = p.x - MT.x, dy = (p.y - MT.y) / MT.ry
  return { r: Math.hypot(dx, dy), a: Math.atan2(dy, dx), dx, dy }
}
function mtPt(r, a) {
  return { x: MT.x + Math.cos(a) * r, y: MT.y + Math.sin(a) * r * MT.ry }
}
function angDiff(a, b) {
  let d = a - b
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return d
}

// Expanded Minas Tirith Tier Retaining Rings (+26% larger diameter, +58% city buildable area!)
const MT_WALLS = [
  { rIn: 718, rOut: 774, h: 52, dark: true,  fromLvl: 0, toLvl: 1, elevTop: 36,  wallTop: 66  },
  { rIn: 522, rOut: 562, h: 52, dark: false, fromLvl: 1, toLvl: 2, elevTop: 88,  wallTop: 118 },
  { rIn: 340, rOut: 376, h: 52, dark: false, fromLvl: 2, toLvl: 3, elevTop: 140, wallTop: 170 },
  { rIn: 172, rOut: 204, h: 56, dark: false, fromLvl: 3, toLvl: 4, elevTop: 196, wallTop: 196 }
]

const MT_STAIRS = [
  { id: 'gate',    wallIdx: 0, aCenter: 0.56,  halfSpan: 0.125, rStart: 788, rEnd: 706, fromElev: 0,   toElev: 36,  isGate: true,  label: 'Great Gate' },
  { id: 's12_w',   wallIdx: 1, aCenter: 2.38,  halfSpan: 0.145, rStart: 576, rEnd: 508, fromElev: 36,  toElev: 88,  isGate: false, label: 'West Stairway' },
  { id: 's12_e',   wallIdx: 1, aCenter: -0.08, halfSpan: 0.145, rStart: 576, rEnd: 508, fromElev: 36,  toElev: 88,  isGate: false, label: 'East Stairway' },
  { id: 's23_sw',  wallIdx: 2, aCenter: 1.76,  halfSpan: 0.175, rStart: 390, rEnd: 326, fromElev: 88,  toElev: 140, isGate: false, label: 'South-West Stairway' },
  { id: 's23_ne',  wallIdx: 2, aCenter: -0.52, halfSpan: 0.175, rStart: 390, rEnd: 326, fromElev: 88,  toElev: 140, isGate: false, label: 'North-East Stairway' },
  { id: 's34_cit', wallIdx: 3, aCenter: 2.28,  halfSpan: 0.235, rStart: 218, rEnd: 158, fromElev: 140, toElev: 196, isGate: false, label: 'Citadel Stairway' }
]

// ---- 15 BUILDABLE CURVED WALL SEGMENTS SURROUNDING LEVELS 1, 2 & 3 OF MINAS TIRITH! ----
const MT_WALL_SLOTS = [
  // LEVEL 1: Outer Pelennor Black Wall (6 surrounding segments framing Great Gate at a=0.56)
  { id: 'w1_ne', lvl: 1, wallIdx: 0, a0: -0.82, a1: -0.14, dark: true,  maxArchers: 4, trebA: -0.44, startSauron: true,  startGondor: false, label: 'Level 1 North-East Black Wall' },
  { id: 'w1_e',  lvl: 1, wallIdx: 0, a0: -0.10, a1:  0.41, dark: true,  maxArchers: 4, trebA:  0.18, startSauron: true,  startGondor: true,  label: 'Level 1 Causeway Black Wall' },
  { id: 'w1_se', lvl: 1, wallIdx: 0, a0:  0.71, a1:  1.26, dark: true,  maxArchers: 4, trebA:  0.96, startSauron: true,  startGondor: true,  label: 'Level 1 South-East Black Wall' },
  { id: 'w1_s',  lvl: 1, wallIdx: 0, a0:  1.30, a1:  1.96, dark: true,  maxArchers: 4, trebA:  1.62, startSauron: true,  startGondor: false, label: 'Level 1 South Black Wall' },
  { id: 'w1_sw', lvl: 1, wallIdx: 0, a0:  2.00, a1:  2.82, dark: true,  maxArchers: 4, trebA:  null, startSauron: true,  startGondor: false, label: 'Level 1 South-West Black Wall' },
  { id: 'w1_w',  lvl: 1, wallIdx: 0, a0:  2.86, a1:  3.78, dark: true,  maxArchers: 4, trebA:  null, startSauron: true,  startGondor: false, label: 'Level 1 West Black Wall' },

  // LEVEL 2: Middle Garrison White Wall (5 surrounding segments clear of East/West Stairways & Prow!)
  { id: 'w2_ne', lvl: 2, wallIdx: 1, a0: -0.82, a1: -0.25, dark: false, maxArchers: 4, trebA:  null, startSauron: true,  startGondor: false, label: 'Level 2 North-East White Wall' },
  { id: 'w2_e',  lvl: 2, wallIdx: 1, a0:  0.09, a1:  0.42, dark: false, maxArchers: 3, trebA:  0.24, startSauron: true,  startGondor: true,  label: 'Level 2 East White Wall' },
  { id: 'w2_se', lvl: 2, wallIdx: 1, a0:  0.72, a1:  1.42, dark: false, maxArchers: 4, trebA:  1.06, startSauron: true,  startGondor: false, label: 'Level 2 South-East White Wall' },
  { id: 'w2_s',  lvl: 2, wallIdx: 1, a0:  1.46, a1:  2.21, dark: false, maxArchers: 4, trebA:  null, startSauron: false, startGondor: false, label: 'Level 2 South-West White Wall' },
  { id: 'w2_w',  lvl: 2, wallIdx: 1, a0:  2.55, a1:  3.76, dark: false, maxArchers: 4, trebA:  null, startSauron: false, startGondor: false, label: 'Level 2 West White Wall' },

  // LEVEL 3: Upper Citadel White Wall (4 surrounding segments clear of NE/SW Stairways & Prow!)
  { id: 'w3_e',  lvl: 3, wallIdx: 2, a0: -0.32, a1:  0.34, dark: false, maxArchers: 3, trebA: -0.14, startSauron: true,  startGondor: false, label: 'Level 3 East Citadel Wall' },
  { id: 'w3_se', lvl: 3, wallIdx: 2, a0:  0.78, a1:  1.56, dark: false, maxArchers: 3, trebA:  1.16, startSauron: false, startGondor: false, label: 'Level 3 South-East Citadel Wall' },
  { id: 'w3_sw', lvl: 3, wallIdx: 2, a0:  1.96, a1:  2.82, dark: false, maxArchers: 3, trebA:  null, startSauron: false, startGondor: false, label: 'Level 3 South-West Citadel Wall' },
  { id: 'w3_w',  lvl: 3, wallIdx: 2, a0:  2.88, a1:  3.74, dark: false, maxArchers: 3, trebA:  null, startSauron: false, startGondor: false, label: 'Level 3 West Citadel Wall' }
].map(sl => {
  const tier = MT_WALLS[sl.wallIdx]
  const rWall = (tier.rIn + tier.rOut) * 0.5
  const aMid = (sl.a0 + sl.a1) * 0.5
  const mid = mtPt(rWall, aMid)
  const innerApproach = mtPt(tier.rIn - 24, aMid)
  const archerSlots = []
  for (let i = 0; i < sl.maxArchers; i++) {
    const f = (i + 0.5) / sl.maxArchers
    let a = sl.a0 + (sl.a1 - sl.a0) * f
    if (sl.trebA !== null && Math.abs(angDiff(a, sl.trebA)) < 0.085) {
      a += (a >= sl.trebA ? 0.09 : -0.09)
    }
    const p = mtPt(rWall - 6, a)
    archerSlots.push({ x: p.x, y: p.y, a, elev: tier.wallTop })
  }
  return {
    ...sl,
    rIn: tier.rIn, rOut: tier.rOut, rWall,
    elevBase: tier.elevTop, elevTop: tier.wallTop,
    aMid, x: mid.x, y: mid.y,
    approachX: innerApproach.x, approachY: innerApproach.y,
    archerSlots
  }
})

// ---- 8 DEDICATED WALL TREBUCHET BASTION SPACES (Unlocked once Siege Workshop is built!) ----
const MT_TREB_SLOTS = MT_WALL_SLOTS.filter(sl => sl.trebA !== null).map((sl, idx) => {
  const p = mtPt(sl.rWall + 14, sl.trebA)
  const workP = mtPt(sl.rIn - 26, sl.trebA)
  return {
    id: 'treb_' + sl.id,
    idx,
    wallSlotId: sl.id,
    lvl: sl.lvl,
    a: sl.trebA,
    r: sl.rWall + 14,
    x: p.x, y: p.y,
    workX: workP.x, workY: workP.y,
    elev: sl.elevTop + 2,
    label: 'Level ' + sl.lvl + ' Wall Trebuchet Bastion'
  }
})

// ---- 12 WALL-EMBEDDED GONDOR WATCHTOWER SOCKETS ACROSS LEVELS 1, 2 & 3! ----
// Watchtowers (k=2) embed seamlessly directly INTO the curved Minas Tirith walls at junctions & flanks,
// gaining +180 fortified wall HP (700 HP) and elevated tier firing range!
const MT_TOWER_SLOTS = [
  // LEVEL 1: Outer Black Wall Bastion Towers (6 sockets flanking Great Gate & outer ring junctions!)
  { id: 'wt1_gate_s', lvl: 1, wallIdx: 0, a:  0.73, wallIds: ['w1_se'],          startSauron: true,  startGondor: true,  label: 'Level 1 Great Gate South Wall Tower' },
  { id: 'wt1_gate_n', lvl: 1, wallIdx: 0, a:  0.39, wallIds: ['w1_e'],           startSauron: true,  startGondor: false, label: 'Level 1 Great Gate North Wall Tower' },
  { id: 'wt1_ne',     lvl: 1, wallIdx: 0, a: -0.12, wallIds: ['w1_ne', 'w1_e'],  startSauron: false, startGondor: false, label: 'Level 1 North-East Wall Tower' },
  { id: 'wt1_n',      lvl: 1, wallIdx: 0, a: -0.78, wallIds: ['w1_ne'],          startSauron: false, startGondor: false, label: 'Level 1 Northern Flank Wall Tower' },
  { id: 'wt1_s',      lvl: 1, wallIdx: 0, a:  1.28, wallIds: ['w1_se', 'w1_s'],  startSauron: false, startGondor: false, label: 'Level 1 South Wall Tower' },
  { id: 'wt1_sw',     lvl: 1, wallIdx: 0, a:  1.98, wallIds: ['w1_s', 'w1_sw'],  startSauron: false, startGondor: false, label: 'Level 1 South-West Wall Tower' },
  // LEVEL 2: Middle White Wall Bastion Towers (4 sockets commanding the Causeway & Pelennor!)
  { id: 'wt2_e',      lvl: 2, wallIdx: 1, a:  0.41, wallIds: ['w2_e'],           startSauron: true,  startGondor: true,  label: 'Level 2 Causeway Wall Tower' },
  { id: 'wt2_ne',     lvl: 2, wallIdx: 1, a: -0.26, wallIds: ['w2_ne'],          startSauron: false, startGondor: false, label: 'Level 2 North-East Wall Tower' },
  { id: 'wt2_se',     lvl: 2, wallIdx: 1, a:  1.24, wallIds: ['w2_se'],          startSauron: false, startGondor: false, label: 'Level 2 South-East Wall Tower' },
  { id: 'wt2_s',      lvl: 2, wallIdx: 1, a:  1.44, wallIds: ['w2_se', 'w2_s'],  startSauron: false, startGondor: false, label: 'Level 2 South Wall Tower' },
  // LEVEL 3: Upper Citadel Wall Bastion Towers (2 high panoramic sockets!)
  { id: 'wt3_e',      lvl: 3, wallIdx: 2, a:  0.16, wallIds: ['w3_e'],           startSauron: false, startGondor: false, label: 'Level 3 Citadel East Wall Tower' },
  { id: 'wt3_se',     lvl: 3, wallIdx: 2, a:  0.94, wallIds: ['w3_se'],          startSauron: false, startGondor: false, label: 'Level 3 Citadel South Wall Tower' }
].map(ts => {
  const tier = MT_WALLS[ts.wallIdx]
  const r = (tier.rIn + tier.rOut) * 0.5 + 2
  const p = mtPt(r, ts.a)
  const workP = mtPt(tier.rIn - 28, ts.a)
  return {
    ...ts,
    r, x: p.x, y: p.y,
    workX: workP.x, workY: workP.y,
    elevBase: tier.elevTop,
    elevTop: tier.wallTop,
    dark: tier.dark
  }
})

function wallSlotById(id) { return MT_WALL_SLOTS.find(s => s.id === id) || null }
function trebSlotById(id) { return MT_TREB_SLOTS.find(s => s.id === id) || null }
function towerSlotById(id) { return MT_TOWER_SLOTS.find(s => s.id === id) || null }

function wallUnitOnSlot(slotId) {
  if (typeof units === 'undefined') return null
  return units.find(u => u.k === 37 && u.h > 0 && u.wallSlotId === slotId) || null
}
function isWallSlotBuilt(slotId) {
  const w = wallUnitOnSlot(slotId)
  return !!(w && !w.build && w.h > 0)
}
function trebUnitOnSlot(trebSlotId) {
  if (typeof units === 'undefined') return null
  return units.find(u => u.k === 38 && u.h > 0 && u.trebSlotId === trebSlotId) || null
}
function towerUnitOnSlot(towerSlotId) {
  if (typeof units === 'undefined') return null
  return units.find(u => u.k === 2 && u.h > 0 && u.wallTowerSlotId === towerSlotId) || null
}
function wallArchersOn(wallUnit) {
  if (!wallUnit || typeof units === 'undefined') return []
  return units.filter(u => u.h > 0 && u.mountedWallId === wallUnit.id)
}
function adjacentOpenTowerSlot(wallSlotId) {
  return MT_TOWER_SLOTS.find(ts => ts.wallIds.includes(wallSlotId) && !towerUnitOnSlot(ts.id)) || null
}

function nearestWallSlot(p, maxDist = 210, onlyFree = true) {
  let best = null, bd = maxDist
  for (const sl of MT_WALL_SLOTS) {
    if (onlyFree && wallUnitOnSlot(sl.id)) continue
    const pol = mtPolar(p)
    const ca = clamp(pol.a, sl.a0, sl.a1)
    const cp = mtPt(sl.rWall, ca)
    const d = Math.hypot(p.x - cp.x, p.y - cp.y)
    if (d < bd) { bd = d; best = sl }
  }
  return best
}

function nearestTrebSlot(p, maxDist = 175) {
  let best = null, bd = maxDist
  for (const ts of MT_TREB_SLOTS) {
    const d = Math.hypot(p.x - ts.x, p.y - ts.y)
    if (d < bd) { bd = d; best = ts }
  }
  return best
}

function nearestTowerSlot(p, maxDist = 128, onlyFree = true) {
  let best = null, bd = maxDist
  for (const ts of MT_TOWER_SLOTS) {
    if (onlyFree && towerUnitOnSlot(ts.id)) continue
    const d = Math.hypot(p.x - ts.x, p.y - ts.y)
    if (d < bd) { bd = d; best = ts }
  }
  return best
}

function mtIsMountainBack(a, r) {
  return r > 195 && r < 790 && angDiff(a, -1.60) > -0.82 && angDiff(a, -1.60) < 0.74
}

function mtProwCoords(p) {
  const dx = p.x - MT.x, dy = p.y - MT.y
  const ax = Math.cos(MT.prowAng), ay = Math.sin(MT.prowAng) * MT.ry
  const alen = Math.hypot(ax, ay), ux = ax / alen, uy = ay / alen
  return { along: dx * ux + dy * uy, across: -dx * uy + dy * ux, ux, uy }
}
function mtProwHalfW(along) {
  const f = clamp((along - 125) / 440, 0, 1)
  return 54 * (1 - f * 0.78)
}
function isOnProwDeck(p) {
  const { along, across } = mtProwCoords(p)
  return along >= 115 && along <= 525 && Math.abs(across) <= mtProwHalfW(along) - 8
}
function isInProwCliffWall(p) {
  const { r } = mtPolar(p)
  if (r < 178 || r > 620) return false
  const { along, across } = mtProwCoords(p)
  if (along < 158 || along > 580) return false
  const hw = mtProwHalfW(along)
  if (along >= 522 && Math.abs(across) <= hw + 28) return true
  return Math.abs(across) >= hw - 10 && Math.abs(across) <= hw + 28
}
function mtStairAt(p) {
  const { r, a } = mtPolar(p)
  for (const st of MT_STAIRS) {
    if (r >= st.rEnd && r <= st.rStart && Math.abs(angDiff(a, st.aCenter)) <= st.halfSpan) return st
  }
  return null
}
function mtLevelAt(p) {
  if (p?.mountedWallId) {
    const w = typeof units !== 'undefined' && units.find(v => v.id === p.mountedWallId)
    if (w?.wallLvl) return w.wallLvl
  }
  if (p?.k === 37 && p.wallLvl) return p.wallLvl
  if (p?.k === 38 && p.trebLvl) return p.trebLvl
  if (p?.k === 2 && p.wallTowerLvl) return p.wallTowerLvl
  if (isOnProwDeck(p)) return 4
  const { r } = mtPolar(p)
  if (r <= 188) return 4
  if (r <= 358) return 3
  if (r <= 542) return 2
  if (r <= 748) return 1
  return 0
}
function mtElevationAt(p) {
  if (p?.mountedWallId) {
    const w = typeof units !== 'undefined' && units.find(v => v.id === p.mountedWallId && v.h > 0)
    const sl = w && wallSlotById(w.wallSlotId)
    if (sl) return sl.elevTop
  }
  if (p?.k === 38 && p.trebSlotId) {
    const ts = trebSlotById(p.trebSlotId)
    if (ts) return ts.elev
  }
  if (p?.k === 2 && p.wallTowerSlotId) {
    const ts = towerSlotById(p.wallTowerSlotId)
    if (ts) return ts.elevBase
  }
  if (p?.k === 37 && p.wallSlotId) {
    const sl = wallSlotById(p.wallSlotId)
    if (sl) return sl.elevBase
  }
  if (isOnProwDeck(p)) return 196
  const st = mtStairAt(p), { r } = mtPolar(p)
  if (st) {
    const f = clamp((st.rStart - r) / (st.rStart - st.rEnd), 0, 1)
    return st.fromElev + (st.toElev - st.fromElev) * f
  }
  if (r <= 172) return 196
  if (r <= 204) return 140 + (204 - r) / 32 * 56
  if (r <= 340) return 140
  if (r <= 376) return 88 + (376 - r) / 36 * 52
  if (r <= 522) return 88
  if (r <= 562) return 36 + (562 - r) / 40 * 52
  if (r <= 718) return 36
  if (r <= 774) return (774 - r) / 56 * 36
  return 0
}

function mtRangeBonus(u) {
  if (!u || !D[u.k][4] || D[u.k][4] < 120) return 0
  if (u.mountedWallId) {
    const lv = mtLevelAt(u)
    return lv === 3 ? 210 : lv === 2 ? 165 : 120
  }
  if (u.k === 38) {
    const lv = u.trebLvl || mtLevelAt(u)
    return lv === 3 ? 185 : lv === 2 ? 120 : 60
  }
  if (u.k === 2 && u.wallTowerSlotId) {
    const lv = u.wallTowerLvl || 1
    return lv === 3 ? 155 : lv === 2 ? 105 : 55
  }
  const lvl = mtLevelAt(u)
  return lvl === 4 ? 135 : lvl === 3 ? 105 : lvl === 2 ? 60 : lvl === 1 ? 22 : 0
}

function mtIsWallBlocked(p) {
  const { r, a } = mtPolar(p)
  if (r > 790) return false
  if (mtIsMountainBack(a, r)) return true
  if (isOnProwDeck(p)) return false
  if (isInProwCliffWall(p)) return true
  if (mtStairAt(p)) return false
  for (let wi = 0; wi < MT_WALLS.length; wi++) {
    const w = MT_WALLS[wi]
    if (r >= w.rIn && r <= w.rOut) {
      if (wi === 0) {
        const sl = MT_WALL_SLOTS.find(s => s.wallIdx === 0 && a >= s.a0 - 0.03 && a <= s.a1 + 0.03)
        if (sl) return isWallSlotBuilt(sl.id)
      }
      return true
    }
  }
  return false
}

function mtValidBuildSpot(p, k) {
  if (k === 37) return !!nearestWallSlot(p, 190, true)
  if (k === 38) {
    if (typeof hasGoodBuilding === 'function' && !hasGoodBuilding(6)) return false
    const ts = nearestTrebSlot(p, 175)
    return !!(ts && isWallSlotBuilt(ts.wallSlotId) && !trebUnitOnSlot(ts.id))
  }
  // Gondor Watchtower (k=2) can snap directly into ANY open Wall Watchtower Socket on Levels 1, 2 & 3!
  if (k === 2 && nearestTowerSlot(p, 128, true)) return true
  const { r, a } = mtPolar(p)
  if (k === 1) return r >= 690 && r <= 880
  if (r <= 795) {
    if (mtIsMountainBack(a, r) || isOnProwDeck(p) || isInProwCliffWall(p)) return false
    for (const st of MT_STAIRS) {
      if (r >= st.rEnd - 36 && r <= st.rStart + 36 && Math.abs(angDiff(a, st.aCenter)) <= st.halfSpan + 0.11) return false
    }
    const { along, across } = mtProwCoords(p)
    if (along >= 95 && along <= 575 && Math.abs(across) <= mtProwHalfW(along) + 52) return false
    const pad = D[k][1] > 140 ? 22 : 14
    const onL1 = r >= 570 + pad && r <= 712 - pad
    const onL2 = r >= 384 + pad && r <= 516 - pad
    const onL3 = r >= 212 + pad && r <= 334 - pad
    return onL1 || onL2 || onL3
  }
  if (GOOD_CITY_BUILDINGS.has(k)) return false
  return true
}

// Curated unobstructed build plazas across Levels 1, 2 & 3 of Minas Tirith!
const MT_CITY_SLOTS = [
  { lvl: 1, r: 642, a: 1.48 },
  { lvl: 1, r: 642, a: 1.98 },
  { lvl: 1, r: 644, a: 2.84 },
  { lvl: 1, r: 644, a: -0.50 },
  { lvl: 1, r: 644, a: 0.14 },
  { lvl: 1, r: 644, a: 0.98 },
  { lvl: 1, r: 644, a: 3.42 },
  { lvl: 2, r: 452, a: 1.24 },
  { lvl: 2, r: 452, a: 1.82 },
  { lvl: 2, r: 452, a: 2.86 },
  { lvl: 2, r: 452, a: -0.56 },
  { lvl: 2, r: 452, a: 0.12 },
  { lvl: 3, r: 274, a: 2.74 },
  { lvl: 3, r: 274, a: 1.42 },
  { lvl: 3, r: 274, a: -0.10 },
  { lvl: 3, r: 274, a: 3.36 }
].map(s => ({ ...s, ...mtPt(s.r, s.a) }))

// ---- OSGILIATH RUINS LANDMARKS ON EXACT WEST & EAST BANKS OF THE DISTANT RIVER ANDUIN ----
const osgArt = {
  dome: img('osg_dome.png'),
  bridge: img('osg_bridge.png'),
  tower: img('osg_tower.png'),
  arch: img('osg_arch.png')
}
function buildOsgiliathRuins() {
  const rx = y => typeof riverCenterXAt === 'function' ? riverCenterXAt(y) : 5620
  const rw = y => typeof riverHalfWidthAt === 'function' ? riverHalfWidthAt(y) : 285
  return [
    { kind: 'dome',   x: rx(1790) - rw(1790) - 245, y: 1790, w: 225, flip: false },
    { kind: 'bridge', x: rx(1985) - rw(1985) + 15,  y: 1985, w: 245, flip: false },
    { kind: 'arch',   x: rx(2515) - rw(2515) - 185, y: 2515, w: 195, flip: false },
    { kind: 'tower',  x: rx(3045) - rw(3045) - 215, y: 3045, w: 185, flip: false },
    { kind: 'arch',   x: rx(1365) - rw(1365) - 190, y: 1365, w: 180, flip: true  },
    { kind: 'bridge', x: rx(2060) + rw(2060) - 10,  y: 2060, w: 245, flip: true  },
    { kind: 'tower',  x: rx(2445) + rw(2445) + 185, y: 2445, w: 195, flip: true  },
    { kind: 'dome',   x: rx(2925) + rw(2925) + 210, y: 2925, w: 225, flip: true  },
    { kind: 'tower',  x: rx(1445) + rw(1445) + 190, y: 1445, w: 185, flip: false }
  ]
}
let OSGILIATH_RUINS = []
window.addEventListener('DOMContentLoaded', () => { OSGILIATH_RUINS = buildOsgiliathRuins() })

// ---- CHUNKY 3D VOLUMETRIC STONE MERLON RENDERER (MATCHING 1.png GATEHOUSE & 2.png WATCHTOWER!) ----
function drawStoneMerlon3D(ctx, x, y, w, h, depth, dark, ghost, ghostOk) {
  const hw = w * 0.5
  if (ghost) {
    ctx.fillStyle = ghostOk ? 'rgba(130, 248, 192, 0.78)' : 'rgba(245, 98, 86, 0.78)'
    ctx.fillRect(x - hw, y - h, w, h)
    return
  }
  // Subtle cast shadow beneath merlon onto battlement rim
  ctx.fillStyle = 'rgba(30, 30, 26, 0.34)'
  ctx.beginPath(); ctx.moveTo(x - hw - 1, y + 1); ctx.lineTo(x + hw + 2, y + 1); ctx.lineTo(x + hw + 3, y + 4); ctx.lineTo(x - hw, y + 4); ctx.closePath(); ctx.fill()

  const cTop = dark ? '#a8aaa6' : '#eeebe0'
  const cLit = dark ? '#787b80' : '#dad5c8'
  const cShd = dark ? '#44484e' : '#94958e'
  const cOut = dark ? '#2a2d32' : '#6a685f'
  // Cool shaded left bevel
  ctx.fillStyle = cShd
  ctx.beginPath(); ctx.moveTo(x - hw, y - h); ctx.lineTo(x - hw * 0.14, y - h + 1.4); ctx.lineTo(x - hw * 0.14, y); ctx.lineTo(x - hw, y - 1.4); ctx.closePath(); ctx.fill()
  // Warm sunlit right/front face (matching 1.png & 2.png sun from right!)
  ctx.fillStyle = cLit
  ctx.beginPath(); ctx.moveTo(x - hw * 0.14, y - h + 1.4); ctx.lineTo(x + hw, y - h); ctx.lineTo(x + hw, y - 1); ctx.lineTo(x - hw * 0.14, y); ctx.closePath(); ctx.fill()
  // Bright weathered coping cap on top
  ctx.fillStyle = cTop; ctx.strokeStyle = cOut; ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(x - hw, y - h); ctx.lineTo(x - hw + depth * 0.35, y - h - depth)
  ctx.lineTo(x + hw + depth * 0.35, y - h - depth); ctx.lineTo(x + hw, y - h); ctx.closePath()
  ctx.fill(); ctx.stroke()
  // Soft weathered edge contour
  ctx.strokeStyle = cOut; ctx.lineWidth = 0.85
  ctx.beginPath(); ctx.moveTo(x - hw, y - h); ctx.lineTo(x - hw, y - 1.4); ctx.lineTo(x - hw * 0.14, y); ctx.lineTo(x + hw, y - 1); ctx.lineTo(x + hw, y - h); ctx.stroke()
}

// ---- PHOTOREALISTIC CURVED 3D ASHLAR WALL BATTLEMENT & TREBUCHET BASTION RENDERER ----
function drawCurvedWallArc(ctx, sl, opts = {}) {
  const { progress = 1, hpFrac = 1, selected = false, ghost = false, ghostOk = true, archers = 0 } = opts
  const steps = Math.max(16, Math.round((sl.a1 - sl.a0) * 36))
  const eBot = sl.elevBase
  const fullH = sl.elevTop - sl.elevBase
  const eTop = eBot + fullH * clamp(progress, 0.14, 1)
  const rOut = sl.rOut + 4, rIn = sl.rIn + 4
  const pt = (r, a, el) => ({ x: MT.x + Math.cos(a) * r, y: MT.y + Math.sin(a) * r * MT.ry - el })
  const pats = getMtPatterns(ctx)

  ctx.save()
  if (ghost) ctx.globalAlpha = 0.65

  // 1. Exterior 3D vertical curved weathered ashlar masonry wall face (matching 1.png & 2.png!)
  ctx.save()
  ctx.beginPath()
  for (let i = 0; i <= steps; i++) {
    const a = sl.a0 + (sl.a1 - sl.a0) * (i / steps), p = pt(rOut, a, eTop)
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y)
  }
  for (let i = steps; i >= 0; i--) {
    const a = sl.a0 + (sl.a1 - sl.a0) * (i / steps), p = pt(rOut, a, eBot)
    ctx.lineTo(p.x, p.y)
  }
  ctx.closePath()
  ctx.fillStyle = ghost
    ? (ghostOk ? 'rgba(92, 232, 168, 0.62)' : 'rgba(235, 76, 62, 0.60)')
    : (pats ? (sl.dark ? pats.black : pats.white) : (sl.dark ? '#484b50' : '#ccc9be'))
  ctx.fill()

  if (!ghost) {
    ctx.clip()
    // Cylindrical 3D warm-right / cool-left lighting + dark mossy basal grime + arched machicolations!
    for (let i = 0; i < steps; i++) {
      const a0 = sl.a0 + (sl.a1 - sl.a0) * (i / steps)
      const a1 = sl.a0 + (sl.a1 - sl.a0) * ((i + 1) / steps)
      const aMid = (a0 + a1) * 0.5
      const t0 = pt(rOut, a0, eTop), t1 = pt(rOut, a1, eTop)
      const b0 = pt(rOut, a0, eBot), b1 = pt(rOut, a1, eBot)
      // Directional limestone sun matching 1.png & 2.png (sunlit right/front, cool stone-grey left!)
      const sun = 0.5 + 0.5 * Math.cos(aMid - 0.35)
      const tintA = sun > 0.5 ? (sun - 0.5) * 0.24 : (0.5 - sun) * 0.42
      ctx.fillStyle = sun > 0.5 ? `rgba(255,248,230,${tintA.toFixed(3)})` : `rgba(28,34,40,${tintA.toFixed(3)})`
      ctx.beginPath(); ctx.moveTo(t0.x, t0.y); ctx.lineTo(t1.x, t1.y); ctx.lineTo(b1.x, b1.y); ctx.lineTo(b0.x, b0.y); ctx.closePath(); ctx.fill()

      // Basal damp moss & ambient grime gradient along foot of wall (matching bottom of 1.png!)
      const gBot = ctx.createLinearGradient(t0.x, t0.y, b0.x, b0.y)
      gBot.addColorStop(0, 'rgba(22,22,18,0.28)')
      gBot.addColorStop(0.24, 'rgba(22,22,18,0.0)')
      gBot.addColorStop(0.64, 'rgba(34,36,28,0.0)')
      gBot.addColorStop(1, sl.dark ? 'rgba(14,16,18,0.48)' : 'rgba(54,56,44,0.46)')
      ctx.fillStyle = gBot
      ctx.beginPath(); ctx.moveTo(t0.x, t0.y); ctx.lineTo(t1.x, t1.y); ctx.lineTo(b1.x, b1.y); ctx.lineTo(b0.x, b0.y); ctx.closePath(); ctx.fill()

      // Arched dark machicolation corbel niches right underneath overhanging wall parapet (just like 1.png & 2.png!)
      if (progress >= 0.85) {
        const mxP = (t0.x + t1.x) * 0.5, myP = (t0.y + t1.y) * 0.5
        ctx.fillStyle = sl.dark ? 'rgba(14,16,20,0.68)' : 'rgba(54,52,46,0.58)'
        ctx.beginPath(); ctx.ellipse(mxP, myP + 6.5, 3.8, 5.2, 0, 0, Math.PI * 2); ctx.fill()
      }

      // Projecting carved vertical stone buttress pilasters & dark shadowed arrow slits!
      if (i % 4 === 0) {
        ctx.fillStyle = sl.dark ? 'rgba(130,136,144,0.22)' : 'rgba(244,240,228,0.26)'
        ctx.beginPath(); ctx.moveTo(t0.x, t0.y + 5); ctx.lineTo(t0.x + 5, t0.y + 5); ctx.lineTo(b0.x + 5, b0.y); ctx.lineTo(b0.x, b0.y); ctx.closePath(); ctx.fill()
        ctx.strokeStyle = sl.dark ? 'rgba(12,14,18,0.52)' : 'rgba(72,70,62,0.42)'; ctx.lineWidth = 1.6
        ctx.beginPath(); ctx.moveTo(t0.x, t0.y + 5); ctx.lineTo(b0.x, b0.y); ctx.stroke()
      }
      if (i % 4 === 2 && progress >= 0.92) {
        const sx = (t0.x + t1.x + b0.x + b1.x) * 0.25, sy = (t0.y + t1.y + b0.y + b1.y) * 0.25 + 2
        ctx.fillStyle = '#181a1d'; ctx.fillRect(sx - 1.6, sy - 5.5, 3.2, 11)
        ctx.strokeStyle = sl.dark ? '#6c7076' : '#c8c4b6'; ctx.lineWidth = 0.8; ctx.strokeRect(sx - 1.8, sy - 5.8, 3.6, 11.6)
      }
    }
  }
  ctx.restore()

  // 2. Wide Weathered Flagstone Battlement Parapet Walkway (matching top parapet deck of 1.png!)
  ctx.save()
  ctx.beginPath()
  for (let i = 0; i <= steps; i++) {
    const a = sl.a0 + (sl.a1 - sl.a0) * (i / steps), p = pt(rOut, a, eTop)
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y)
  }
  for (let i = steps; i >= 0; i--) {
    const a = sl.a0 + (sl.a1 - sl.a0) * (i / steps), p = pt(rIn, a, eTop)
    ctx.lineTo(p.x, p.y)
  }
  ctx.closePath()
  ctx.fillStyle = ghost
    ? (ghostOk ? 'rgba(134,248,192,0.55)' : 'rgba(245,98,84,0.55)')
    : (pats ? pats.pave : (sl.dark ? '#9c9a92' : '#d8d4c6'))
  ctx.fill()
  if (!ghost && sl.dark) {
    // Slightly cool weathered slate-stone tint for Level 1 Black Wall walkway (still crisp & readable!)
    ctx.fillStyle = 'rgba(42, 46, 52, 0.26)'; ctx.fill()
  }
  ctx.strokeStyle = selected ? '#7ae2ff' : sl.dark ? '#484a4e' : '#8a867a'
  ctx.lineWidth = selected ? 3.2 : 1.5
  ctx.stroke()

  // Carved 3D weathered stone interior access staircase (where archers climb onto the wall parapet!)
  if (!ghost && progress >= 0.88) {
    const sA = sl.aMid
    const stTop = pt(rIn, sA, eTop), stBot = pt(rIn - 22, sA, eBot)
    ctx.strokeStyle = '#5c584e'; ctx.lineWidth = 15
    ctx.beginPath(); ctx.moveTo(stTop.x, stTop.y); ctx.lineTo(stBot.x, stBot.y); ctx.stroke()
    ctx.strokeStyle = pats ? pats.pave : '#dad5c8'; ctx.lineWidth = 11
    ctx.beginPath(); ctx.moveTo(stTop.x, stTop.y); ctx.lineTo(stBot.x, stBot.y); ctx.stroke()
    // Individual horizontal stair treads along the wall access steps
    ctx.strokeStyle = 'rgba(72, 68, 60, 0.65)'; ctx.lineWidth = 1.2
    for (let k = 1; k <= 5; k++) {
      const f = k / 6
      const sx = stTop.x + (stBot.x - stTop.x) * f, sy = stTop.y + (stBot.y - stTop.y) * f
      ctx.beginPath(); ctx.moveTo(sx - 5, sy); ctx.lineTo(sx + 5, sy); ctx.stroke()
    }
  }
  ctx.restore()

  // 3. Chunky 3D Volumetric Crenellated Stone Merlons along outer parapet (matching 1.png & 2.png!)
  if (progress >= 0.85) {
    // Continuous carved stone coping ledge under merlons
    ctx.strokeStyle = sl.dark ? '#545860' : '#b2aea0'; ctx.lineWidth = 4.2
    ctx.beginPath()
    for (let i = 0; i <= steps; i++) {
      const a = sl.a0 + (sl.a1 - sl.a0) * (i / steps), p = pt(rOut - 1, a, eTop)
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y)
    }
    ctx.stroke()
    const stepMerlon = Math.max(2, Math.round(steps / Math.max(6, Math.round((sl.a1 - sl.a0) * 16))))
    for (let i = 0; i <= steps; i += stepMerlon) {
      const a = sl.a0 + (sl.a1 - sl.a0) * (i / steps)
      // Leave clean seamless opening wherever a Wall Watchtower or Trebuchet Bastion sits!
      if (sl.trebA !== null && Math.abs(angDiff(a, sl.trebA)) < 0.055) continue
      const p = pt(rOut - 1, a, eTop)
      drawStoneMerlon3D(ctx, p.x, p.y, 11.5, 11.5, 4.2, sl.dark, ghost, ghostOk)
    }
  } else if (!ghost) {
    // Timber construction scaffolding while Masons are building the stone wall!
    ctx.strokeStyle = '#8f6234'; ctx.lineWidth = 2.8
    for (let i = 1; i < steps; i += 3) {
      const a = sl.a0 + (sl.a1 - sl.a0) * (i / steps)
      const bP = pt(rOut + 4, a, eBot), tP = pt(rOut + 4, a, sl.elevTop + 10)
      ctx.beginPath(); ctx.moveTo(bP.x, bP.y); ctx.lineTo(tP.x, tP.y); ctx.stroke()
    }
  }

  // 4. Photorealistic Carved Ashlar Stone Wall Trebuchet Bastion Pad (textured masonry drum + machicolations + timber turntable!)
  if (sl.trebA !== null && progress >= 0.88 && !ghost) {
    const ts = MT_TREB_SLOTS.find(v => v.wallSlotId === sl.id)
    if (ts) {
      const bx = ts.x, by = ts.y - eTop
      const padH = eTop - eBot + 18
      // Textured stone bastion cylindrical drum
      ctx.save()
      ctx.beginPath()
      ctx.ellipse(bx, by + padH, 37, 22, 0, 0, Math.PI)
      ctx.lineTo(bx - 36, by); ctx.lineTo(bx + 36, by); ctx.closePath()
      ctx.fillStyle = pats ? (sl.dark ? pats.black : pats.white) : (sl.dark ? '#383c44' : '#cbc7ba')
      ctx.fill()
      ctx.clip()
      // Cylindrical 3D shading + dark basal moss + arched machicolations matching 1.png!
      const drumShade = ctx.createLinearGradient(bx - 37, by, bx + 37, by)
      drumShade.addColorStop(0, 'rgba(20,24,30,0.48)')
      drumShade.addColorStop(0.55, 'rgba(255,250,236,0.06)')
      drumShade.addColorStop(0.88, 'rgba(255,248,228,0.22)')
      drumShade.addColorStop(1, 'rgba(30,30,26,0.25)')
      ctx.fillStyle = drumShade; ctx.fillRect(bx - 40, by, 80, padH + 26)
      const drumBot = ctx.createLinearGradient(bx, by, bx, by + padH + 20)
      drumBot.addColorStop(0, 'rgba(20,20,18,0.34)'); drumBot.addColorStop(0.28, 'rgba(20,20,18,0)')
      drumBot.addColorStop(0.68, 'rgba(34,36,28,0)'); drumBot.addColorStop(1, 'rgba(22,24,18,0.52)')
      ctx.fillStyle = drumBot; ctx.fillRect(bx - 40, by, 80, padH + 26)
      // Arched machicolation corbels wrapping the bastion collar!
      for (let ci = -3; ci <= 3; ci++) {
        ctx.fillStyle = sl.dark ? 'rgba(14,16,20,0.72)' : 'rgba(54,52,46,0.62)'
        ctx.beginPath(); ctx.ellipse(bx + ci * 10, by + 18, 3.6, 5.2, 0, 0, Math.PI * 2); ctx.fill()
      }
      ctx.restore()
      ctx.strokeStyle = sl.dark ? '#282c32' : '#706d62'; ctx.lineWidth = 1.4
      ctx.beginPath(); ctx.moveTo(bx - 36, by); ctx.lineTo(bx - 37, by + padH)
      ctx.ellipse(bx, by + padH, 37, 22, 0, Math.PI, 0, true); ctx.lineTo(bx + 36, by); ctx.stroke()

      // Carved stone cornice coping collar + weathered flagstone Trebuchet platform deck!
      ctx.fillStyle = pats ? pats.pave : '#dbd7c8'
      ctx.strokeStyle = sl.dark ? '#484c52' : '#7a766a'; ctx.lineWidth = 2.2
      ctx.beginPath(); ctx.ellipse(bx, by, 38, 25, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
      // Subtle recessed rim stone ring
      ctx.strokeStyle = 'rgba(245, 240, 226, 0.72)'; ctx.lineWidth = 1.4
      ctx.beginPath(); ctx.ellipse(bx, by - 1, 35, 22.5, 0, 0, Math.PI * 2); ctx.stroke()

      // Heavy oak-and-iron siege turntable ring embedded flush in the stone bastion deck!
      const occupied = !!trebUnitOnSlot(ts.id)
      ctx.strokeStyle = occupied ? 'rgba(84, 66, 44, 0.45)' : 'rgba(104, 78, 46, 0.78)'
      ctx.lineWidth = 3.2
      ctx.beginPath(); ctx.ellipse(bx, by, 24, 15, 0, 0, Math.PI * 2); ctx.stroke()
      ctx.strokeStyle = occupied ? 'rgba(140, 146, 152, 0.4)' : 'rgba(154, 162, 170, 0.72)'
      ctx.lineWidth = 1.4
      ctx.beginPath(); ctx.ellipse(bx, by, 21.5, 13.2, 0, 0, Math.PI * 2); ctx.stroke()
      if (!occupied) {
        // Crossed oak turntable runner beams awaiting a Wall Trebuchet!
        ctx.strokeStyle = 'rgba(108, 82, 48, 0.65)'; ctx.lineWidth = 2.4
        ctx.beginPath()
        ctx.moveTo(bx - 16, by); ctx.lineTo(bx + 16, by)
        ctx.moveTo(bx, by - 10); ctx.lineTo(bx, by + 10)
        ctx.stroke()
      }
    }
  }

  // 5. Photorealistic Low Ashlar Corner Bastion Piers at wall ends (NO cartoon blue-hat pegs!
  //    Full Gondor Watchtowers (2.png) embed directly onto these exact corner bastions!)
  if (!ghost && progress >= 0.92) {
    for (const aEndPt of [sl.a0, sl.a1]) {
      // Skip corner pier if a full Wall-Embedded Watchtower (k=2) occupies this junction!
      const hasTowerHere = MT_TOWER_SLOTS.some(ts => ts.wallIdx === sl.wallIdx && Math.abs(angDiff(aEndPt, ts.a)) < 0.08 && towerUnitOnSlot(ts.id))
      if (hasTowerHere) continue
      const p = pt(rOut - 2, aEndPt, eTop), pw = 20, ph = 20
      ctx.save()
      ctx.beginPath(); ctx.rect(p.x - pw / 2, p.y - ph, pw, ph + 7); ctx.clip()
      ctx.fillStyle = pats ? (sl.dark ? pats.black : pats.white) : '#ccc8bc'
      ctx.fillRect(p.x - pw / 2, p.y - ph, pw, ph + 7)
      const pg = ctx.createLinearGradient(p.x - pw / 2, 0, p.x + pw / 2, 0)
      pg.addColorStop(0, 'rgba(26,30,36,0.42)'); pg.addColorStop(0.65, 'rgba(255,250,236,0.14)'); pg.addColorStop(1, 'rgba(40,40,36,0.22)')
      ctx.fillStyle = pg; ctx.fillRect(p.x - pw / 2, p.y - ph, pw, ph + 7)
      ctx.restore()
      ctx.strokeStyle = sl.dark ? '#2b2e34' : '#747166'; ctx.lineWidth = 1.1
      ctx.strokeRect(p.x - pw / 2, p.y - ph, pw, ph + 7)
      // Twin chunky 3D merlon crown atop the stone corner bastion pier!
      drawStoneMerlon3D(ctx, p.x - 5.5, p.y - ph + 2, 9, 8, 3.5, sl.dark, false, true)
      drawStoneMerlon3D(ctx, p.x + 5.5, p.y - ph + 2, 9, 8, 3.5, sl.dark, false, true)
    }
  }

  // 6. Cracks & battle damage scorch marks when below 65% HP
  if (!ghost && hpFrac < 0.65) {
    const mp = pt(rOut, sl.aMid, eBot + fullH * 0.5)
    ctx.strokeStyle = '#1a1612'; ctx.lineWidth = 2.4
    ctx.beginPath(); ctx.moveTo(mp.x - 10, mp.y - 12); ctx.lineTo(mp.x - 2, mp.y); ctx.lineTo(mp.x + 8, mp.y + 11); ctx.stroke()
  }

  // 7. Archer garrison badge when archers are mounted or wall is selected
  if (!ghost && (selected || archers > 0)) {
    const bp = pt(rOut, sl.aMid, eTop + 20)
    ctx.fillStyle = 'rgba(14, 24, 36, 0.85)'
    ctx.strokeStyle = selected ? '#7ae2ff' : '#d8c27a'; ctx.lineWidth = 1.3
    ctx.beginPath(); ctx.roundRect(bp.x - 26, bp.y - 10, 52, 18, 4); ctx.fill(); ctx.stroke()
    ctx.fillStyle = archers > 0 ? '#9cf5c8' : '#dbe8f5'
    ctx.font = 'bold 10px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('🏹 ' + archers + '/' + sl.maxArchers, bp.x, bp.y - 1)
  }

  ctx.restore()
}

// Draw stone plinth collar seamlessly anchoring a Wall-Embedded Watchtower (k=2) into the Minas Tirith wall!
function drawWallTowerPlinth(ctx, u) {
  if (!u || !u.wallTowerSlotId) return
  const ts = towerSlotById(u.wallTowerSlotId); if (!ts) return
  const pats = getMtPatterns(ctx)
  const bx = ts.x, by = ts.y - ts.elevBase
  ctx.save()
  ctx.beginPath(); ctx.ellipse(bx, by + 6, 36, 18, 0, 0, Math.PI * 2)
  ctx.fillStyle = pats ? (ts.dark ? pats.black : pats.white) : '#8c8a82'; ctx.fill()
  ctx.strokeStyle = ts.dark ? '#282c32' : '#706c62'; ctx.lineWidth = 1.8; ctx.stroke()
  ctx.restore()
}

// Draw helpful glowing wall / Watchtower / Trebuchet socket guides when placing or mounting!
function drawWallAndTrebGuides() {
  if (typeof mode === 'undefined') return
  const pulse = 0.62 + 0.38 * Math.sin(t * 5)

  // A) Placing a City Wall (mode === '37'): glow ALL open Level 1–3 wall foundation arcs!
  if (mode === '37') {
    for (const sl of MT_WALL_SLOTS) {
      if (wallUnitOnSlot(sl.id)) continue
      const steps = 16
      c.save()
      c.strokeStyle = `rgba(116, 236, 255, ${0.48 + 0.32 * pulse})`
      c.lineWidth = 10 / Math.max(0.7, s)
      c.setLineDash([12 / s, 8 / s])
      c.beginPath()
      for (let i = 0; i <= steps; i++) {
        const a = sl.a0 + (sl.a1 - sl.a0) * (i / steps)
        const p = mtPt(sl.rWall, a)
        const py = p.y - sl.elevBase
        if (i === 0) c.moveTo(p.x, py); else c.lineTo(p.x, py)
      }
      c.stroke(); c.setLineDash([])
      c.restore()
    }
    const hov = nearestWallSlot(mouse, 190, true)
    if (hov) drawCurvedWallArc(c, hov, { progress: 1, ghost: true, ghostOk: true })
  }

  // B) Placing a Gondor Watchtower (mode === '2'): glow ALL 12 open Wall-Embedded Watchtower Sockets!
  if (mode === '2') {
    for (const ts of MT_TOWER_SLOTS) {
      if (towerUnitOnSlot(ts.id)) continue
      const by = ts.y - ts.elevTop
      c.save()
      c.strokeStyle = `rgba(110, 224, 255, ${0.62 + 0.35 * pulse})`
      c.fillStyle = 'rgba(92, 206, 255, 0.22)'
      c.lineWidth = 2.8 / Math.max(0.7, s)
      c.beginPath(); c.ellipse(ts.x, by + 18, 34, 20, 0, 0, Math.PI * 2); c.fill(); c.stroke()
      c.translate(ts.x, by - 14); c.scale(1 / s, 1 / s)
      c.font = 'bold 11px Arial'; c.textAlign = 'center'
      c.fillStyle = '#0d1620dd'; c.fillRect(-66, -10, 132, 19)
      c.fillStyle = '#8ee8ff'; c.fillText('Wall Tower (Lv' + ts.lvl + ')', 0, 3)
      c.restore()
    }
  }

  // C) Placing a Wall Trebuchet (mode === '38'): pulse ALL 8 Wall Trebuchet Bastion Pads!
  if (mode === '38') {
    const hasWs = typeof hasGoodBuilding === 'function' && hasGoodBuilding(6)
    for (const ts of MT_TREB_SLOTS) {
      const built = isWallSlotBuilt(ts.wallSlotId)
      const busy = !!trebUnitOnSlot(ts.id)
      const ok = hasWs && built && !busy
      const by = ts.y - ts.elev
      c.save()
      c.strokeStyle = ok ? `rgba(92, 245, 168, ${0.65 + 0.35 * pulse})` : busy ? 'rgba(120,140,160,0.45)' : 'rgba(255, 178, 76, 0.72)'
      c.fillStyle = ok ? 'rgba(84, 240, 162, 0.22)' : 'rgba(255, 160, 62, 0.12)'
      c.lineWidth = 3 / Math.max(0.7, s)
      c.beginPath(); c.ellipse(ts.x, by, 40, 26, 0, 0, Math.PI * 2); c.fill(); c.stroke()
      if (!busy) {
        c.translate(ts.x, by - 30); c.scale(1 / s, 1 / s)
        c.font = 'bold 11px Arial'; c.textAlign = 'center'
        const lbl = ok ? 'Trebuchet Space (Lv' + ts.lvl + ')' : !hasWs ? 'Needs Siege Workshop' : 'Build Lv' + ts.lvl + ' Wall First'
        c.fillStyle = '#0d1620dd'; c.fillRect(-74, -10, 148, 19)
        c.fillStyle = ok ? '#8ef5be' : '#ffc278'; c.fillText(lbl, 0, 3)
      }
      c.restore()
    }
  }

  // D) Selected Archers / Legolas (k=19, 32): subtly shimmer open wall battlements!
  if (activeSide === 'gondor' && !mode && sel.some(u => (u.k === 19 || u.k === 32) && !u.mountedWallId)) {
    for (const u of units) {
      if (u.k !== 37 || u.build || u.h <= 0) continue
      const sl = wallSlotById(u.wallSlotId); if (!sl) continue
      if (wallArchersOn(u).length >= sl.maxArchers) continue
      c.save()
      c.strokeStyle = `rgba(128, 228, 255, ${0.24 + 0.18 * pulse})`
      c.lineWidth = 4 / Math.max(0.8, s)
      c.setLineDash([7 / s, 7 / s])
      c.beginPath()
      for (let i = 0; i <= 10; i++) {
        const a = sl.a0 + (sl.a1 - sl.a0) * (i / 10), p = mtPt(sl.rWall - 4, a)
        if (i === 0) c.moveTo(p.x, p.y - sl.elevTop); else c.lineTo(p.x, p.y - sl.elevTop)
      }
      c.stroke(); c.setLineDash([]); c.restore()
    }
  }
}

function pickCityPoint(raw) {
  if (!raw || Math.abs(raw.x - MT.x) > 960 || Math.abs(raw.y - MT.y) > 920) return raw
  const p4 = { x: raw.x, y: raw.y + 196 }
  if (mtLevelAt(p4) === 4 && (isOnProwDeck(p4) || mtPolar(p4).r <= 182)) return p4
  const p3 = { x: raw.x, y: raw.y + 140 }, pol3 = mtPolar(p3)
  if (pol3.r >= 198 && pol3.r <= 368 && !mtIsMountainBack(pol3.a, pol3.r) && !isInProwCliffWall(p3)) return p3
  const p2 = { x: raw.x, y: raw.y + 88 }, pol2 = mtPolar(p2)
  if (pol2.r >= 370 && pol2.r <= 556 && !mtIsMountainBack(pol2.a, pol2.r) && !isInProwCliffWall(p2)) return p2
  const p1 = { x: raw.x, y: raw.y + 36 }, pol1 = mtPolar(p1)
  if (pol1.r >= 558 && pol1.r <= 768 && !mtIsMountainBack(pol1.a, pol1.r)) return p1
  return raw
}

function hitWallSegment(rawPt) {
  if (!rawPt || typeof units === 'undefined') return null
  let best = null, bestD = 34
  for (const u of units) {
    if (u.k !== 37 || u.h <= 0) continue
    const sl = wallSlotById(u.wallSlotId); if (!sl) continue
    for (const el of [sl.elevTop, (sl.elevTop + sl.elevBase) * 0.5, sl.elevBase]) {
      const cand = { x: rawPt.x, y: rawPt.y + el }
      const pol = mtPolar(cand)
      if (pol.a < sl.a0 - 0.04 || pol.a > sl.a1 + 0.04) continue
      const dr = Math.abs(pol.r - sl.rWall)
      if (dr < bestD) { bestD = dr; best = u }
    }
  }
  return best
}

function drawMinasTirithBase() {
  if (mtArt.base.naturalWidth) {
    c.drawImage(mtArt.base, MT.x - MT_OX, MT.y - MT_OY, MT_BW, MT_BH)
  }
}
function drawMinasTirithProw() {
  if (mtArt.prow.naturalWidth) {
    c.drawImage(mtArt.prow, MT.x - MT_OX, MT.y - MT_OY, MT_BW, MT_BH)
  }
}
function drawOsgiliathRuin(r) {
  const im = osgArt[r.kind]; if (!im?.naturalWidth) return
  const w = r.w, h = w * im.height / im.width
  c.save()
  ellipse(r.x + 8, r.y + h * .18, w * .42, h * .15, 'rgba(14,18,14,0.32)')
  c.translate(r.x, r.y + h * .24)
  if (r.flip) c.scale(-1, 1)
  paintSprite(c, im, -w / 2, -h, w, h)
  c.restore()
}
