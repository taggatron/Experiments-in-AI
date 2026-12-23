// High-Resolution Photorealistic Multi-Level Playable Minas Tirith (7200x4000 Pelennor Fields):
// - Pre-rendered weathered limestone tiers, staircases & craggy rock prow (mt_base.png, mt_prow.png)
//   matching 0.png (Citadel), 1.png (Gatehouse) & 2.png (Watchtower) pixel-for-pixel!
// - 15 Buildable & Destructible Curved Ashlar Wall Segments with arched machicolations & 3D merlons!
// - 11 Wall-Embedded Watchtower Bastion Sockets across Levels 1, 2 & 3!
// - Archer Wall-Mounting Battlement Slots (3-4 archers per wall with +range & 45% cover!)
// - 8 Dedicated Stone Wall Trebuchet Bastion Pads (unlocked by Siege Workshop!)
const MT = { x: 2000, y: 1070, ry: 0.72, prowAng: 0.56 }
const MT_CITY_A0 = -0.80, MT_CITY_A1 = 2.70
const MT_BW = 2100, MT_BH = 1920, MT_OX = MT_BW / 2, MT_OY = MT_BH / 2 + 235

// Photorealistic pre-rendered architectural layers, 2x-supersampled double-height wall atlas,
// aligned animated Great Gatehouse & wall-integrated Gondor Watchtowers!
const mtArt = {
  base: img('mt_base.webp'),
  prow: img('mt_prow.webp'),
  walls: img('mt_walls.webp'),
  white: img('mt_stone_white.jpg'),
  black: img('mt_stone_black.jpg'),
  pave: img('mt_pave.jpg'),
  gateOpen: img('gate_open.png'),
  gateReturns: img('gate_returns.png'),
  gateBastion: img('gate_bastion.png'),
  gateDoorL: img('gate_door_l.png'),
  gateDoorR: img('gate_door_r.png'),
  wtBlack: img('wt_wall_black.png'),
  wtWhite: img('wt_wall_white.png'),
  archways: img('mt_archways.webp'),
  whiteTree: img('white_tree.png')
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

// Expanded Minas Tirith Tier Retaining Rings (WIDE 78px Level 1 Outer Wall + TRUE DOUBLE-HEIGHT WALLS synced to mt_walls!)
const MT_WALLS = [
  { rIn: 696, rOut: 774, h: 72, dark: false, fromLvl: 0, toLvl: 1, elevTop: 38,  wallTop: 110 },
  { rIn: 522, rOut: 562, h: 68, dark: false, fromLvl: 1, toLvl: 2, elevTop: 118, wallTop: 186 },
  { rIn: 340, rOut: 376, h: 64, dark: false, fromLvl: 2, toLvl: 3, elevTop: 194, wallTop: 258 },
  { rIn: 172, rOut: 204, h: 82, dark: false, fromLvl: 3, toLvl: 4, elevTop: 276, wallTop: 276 }
]

const MT_STAIRS = [
  { id: 'gate',    wallIdx: 0, aCenter: 0.56,  halfSpan: 0.044, rStart: 794, rEnd: 684, fromElev: 0,   toElev: 38,  isGate: true,  label: 'Great Gate' },
  { id: 's12_w',   wallIdx: 1, aCenter: 2.26,  halfSpan: 0.145, rStart: 576, rEnd: 508, fromElev: 38,  toElev: 118, isGate: false, label: 'West Stairway' },
  { id: 's12_e',   wallIdx: 1, aCenter: -0.08, halfSpan: 0.145, rStart: 576, rEnd: 508, fromElev: 38,  toElev: 118, isGate: false, label: 'East Stairway' },
  { id: 's23_sw',  wallIdx: 2, aCenter: 1.76,  halfSpan: 0.175, rStart: 390, rEnd: 326, fromElev: 118, toElev: 194, isGate: false, label: 'South-West Stairway' },
  { id: 's23_ne',  wallIdx: 2, aCenter: -0.46, halfSpan: 0.175, rStart: 390, rEnd: 326, fromElev: 118, toElev: 194, isGate: false, label: 'North-East Stairway' },
  { id: 's34_cit', wallIdx: 3, aCenter: 2.18,  halfSpan: 0.235, rStart: 218, rEnd: 158, fromElev: 194, toElev: 276, isGate: false, label: 'Citadel Stairway' }
]

// ---- 13 BUILDABLE CURVED WALL SEGMENTS WITH FREQUENT INTERIOR ACCESS STAIRS & WIDE OUTER BATTLEMENTS! ----
const MT_WALL_SLOTS = [
  // LEVEL 1: Wide 78px Outer Pelennor White Wall (5 segments, 11 frequent interior street staircases!)
  { id: 'w1_ne', lvl: 1, wallIdx: 0, a0: -0.79, a1: -0.14, dark: false, maxArchers: 16, trebA: -0.44, stairs: [-0.65, -0.25],       startSauron: true,  startGondor: true,  label: 'Level 1 North-East White Wall' },
  { id: 'w1_e',  lvl: 1, wallIdx: 0, a0: -0.10, a1:  0.41, dark: false, maxArchers: 16, trebA:  0.18, stairs: [-0.01,  0.34],       startSauron: true,  startGondor: true,  label: 'Level 1 Causeway White Wall' },
  { id: 'w1_se', lvl: 1, wallIdx: 0, a0:  0.71, a1:  1.26, dark: false, maxArchers: 16, trebA:  0.96, stairs: [ 0.81,  1.15],       startSauron: true,  startGondor: true,  label: 'Level 1 South-East White Wall' },
  { id: 'w1_s',  lvl: 1, wallIdx: 0, a0:  1.30, a1:  1.96, dark: false, maxArchers: 16, trebA:  1.62, stairs: [ 1.43,  1.83],       startSauron: true,  startGondor: true,  label: 'Level 1 South White Wall' },
  { id: 'w1_sw', lvl: 1, wallIdx: 0, a0:  2.00, a1:  2.69, dark: false, maxArchers: 16, trebA:  null, stairs: [ 2.14,  2.36, 2.58], startSauron: true,  startGondor: true,  label: 'Level 1 South-West White Wall' },

  // LEVEL 2: Middle Garrison White Wall (5 segments, 9 interior staircases!)
  { id: 'w2_ne', lvl: 2, wallIdx: 1, a0: -0.79, a1: -0.25, dark: false, maxArchers: 10, trebA:  null, stairs: [-0.64, -0.37],       startSauron: true,  startGondor: false, label: 'Level 2 North-East White Wall' },
  { id: 'w2_e',  lvl: 2, wallIdx: 1, a0:  0.09, a1:  0.42, dark: false, maxArchers: 10, trebA:  0.24, stairs: [ 0.13,  0.36],       startSauron: true,  startGondor: true,  label: 'Level 2 East White Wall' },
  { id: 'w2_se', lvl: 2, wallIdx: 1, a0:  0.72, a1:  1.42, dark: false, maxArchers: 10, trebA:  1.06, stairs: [ 0.85,  1.29],       startSauron: true,  startGondor: false, label: 'Level 2 South-East White Wall' },
  { id: 'w2_s',  lvl: 2, wallIdx: 1, a0:  1.46, a1:  2.09, dark: false, maxArchers: 10, trebA:  null, stairs: [ 1.62,  1.94],       startSauron: false, startGondor: false, label: 'Level 2 South-West White Wall' },
  { id: 'w2_sw', lvl: 2, wallIdx: 1, a0:  2.43, a1:  2.69, dark: false, maxArchers: 8,  trebA:  null, stairs: [ 2.56],              startSauron: false, startGondor: false, label: 'Level 2 Mountain Flank White Wall' },

  // LEVEL 3: Upper Citadel White Wall (3 segments, 6 interior staircases!)
  { id: 'w3_e',  lvl: 3, wallIdx: 2, a0: -0.26, a1:  0.34, dark: false, maxArchers: 10, trebA: -0.06, stairs: [-0.18,  0.19],       startSauron: true,  startGondor: false, label: 'Level 3 East Citadel Wall' },
  { id: 'w3_se', lvl: 3, wallIdx: 2, a0:  0.78, a1:  1.56, dark: false, maxArchers: 10, trebA:  1.16, stairs: [ 0.93,  1.40],       startSauron: false, startGondor: false, label: 'Level 3 South-East Citadel Wall' },
  { id: 'w3_sw', lvl: 3, wallIdx: 2, a0:  1.96, a1:  2.69, dark: false, maxArchers: 10, trebA:  null, stairs: [ 2.16,  2.51],       startSauron: false, startGondor: false, label: 'Level 3 South-West Citadel Wall' }
].map(sl => {
  const tier = MT_WALLS[sl.wallIdx]
  const rWall = (tier.rIn + tier.rOut) * 0.5
  const aMid = (sl.a0 + sl.a1) * 0.5
  const mid = mtPt(rWall, aMid)
  const innerApproach = mtPt(tier.rIn - 24, sl.stairs[0] ?? aMid)
  const archerSlots = []
  const nSlots = sl.lvl === 1 ? 8 : Math.min(sl.maxArchers, 6)
  for (let i = 0; i < nSlots; i++) {
    const f = (i + 0.5) / nSlots
    let a = sl.a0 + (sl.a1 - sl.a0) * f
    if (sl.trebA !== null && Math.abs(angDiff(a, sl.trebA)) < 0.085) {
      a += (a >= sl.trebA ? 0.09 : -0.09)
    }
    const lane = sl.lvl === 1 ? ((i % 2 === 0 ? 10 : -12)) : -5
    const p = mtPt(rWall + lane, a)
    archerSlots.push({ x: p.x, y: p.y, a, lane, elev: tier.wallTop })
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
  const rBast = sl.lvl === 1 ? sl.rOut - 14 : sl.rWall + 14
  const p = mtPt(rBast, sl.trebA)
  const workP = mtPt(sl.rIn - 26, sl.trebA)
  return {
    id: 'treb_' + sl.id,
    idx,
    wallSlotId: sl.id,
    lvl: sl.lvl,
    a: sl.trebA,
    r: rBast,
    x: p.x, y: p.y,
    workX: workP.x, workY: workP.y,
    elev: sl.elevTop + 2,
    label: 'Level ' + sl.lvl + ' Wall Trebuchet Bastion'
  }
})

// ---- 11 WALL-EMBEDDED GONDOR WATCHTOWER SOCKETS ACROSS LEVELS 1, 2 & 3! ----
// Watchtowers (k=2) embed seamlessly directly INTO the curved Minas Tirith walls at junctions & flanks,
// gaining +180 fortified wall HP (700 HP) and elevated tier firing range!
const MT_TOWER_SLOTS = [
  // LEVEL 1: Outer Black Wall Bastion Towers (6 sockets cleanly flanking Great Gate & outer ring junctions!)
  { id: 'wt1_gate_s', lvl: 1, wallIdx: 0, a:  0.80, wallIds: ['w1_se'],          startSauron: true,  startGondor: true,  label: 'Level 1 Great Gate South Wall Tower' },
  { id: 'wt1_gate_n', lvl: 1, wallIdx: 0, a:  0.34, wallIds: ['w1_e'],           startSauron: true,  startGondor: false, label: 'Level 1 Great Gate North Wall Tower' },
  { id: 'wt1_ne',     lvl: 1, wallIdx: 0, a: -0.12, wallIds: ['w1_ne', 'w1_e'],  startSauron: false, startGondor: false, label: 'Level 1 North-East Wall Tower' },
  { id: 'wt1_n',      lvl: 1, wallIdx: 0, a: -0.76, wallIds: ['w1_ne'],          startSauron: false, startGondor: false, label: 'Level 1 Northern Flank Wall Tower' },
  { id: 'wt1_s',      lvl: 1, wallIdx: 0, a:  1.28, wallIds: ['w1_se', 'w1_s'],  startSauron: false, startGondor: false, label: 'Level 1 South Wall Tower' },
  { id: 'wt1_sw',     lvl: 1, wallIdx: 0, a:  1.98, wallIds: ['w1_s', 'w1_sw'],  startSauron: false, startGondor: false, label: 'Level 1 South-West Wall Tower' },
  // LEVEL 2: Middle White Wall Bastion Towers (3 sockets clear of the Prow!)
  { id: 'wt2_ne',     lvl: 2, wallIdx: 1, a: -0.26, wallIds: ['w2_ne'],          startSauron: false, startGondor: false, label: 'Level 2 North-East Wall Tower' },
  { id: 'wt2_se',     lvl: 2, wallIdx: 1, a:  1.24, wallIds: ['w2_se'],          startSauron: false, startGondor: false, label: 'Level 2 South-East Wall Tower' },
  { id: 'wt2_s',      lvl: 2, wallIdx: 1, a:  1.44, wallIds: ['w2_se', 'w2_s'],  startSauron: false, startGondor: false, label: 'Level 2 South Wall Tower' },
  // LEVEL 3: Upper Citadel Wall Bastion Towers (2 high panoramic sockets!)
  { id: 'wt3_e',      lvl: 3, wallIdx: 2, a:  0.16, wallIds: ['w3_e'],           startSauron: false, startGondor: false, label: 'Level 3 Citadel East Wall Tower' },
  { id: 'wt3_se',     lvl: 3, wallIdx: 2, a:  1.04, wallIds: ['w3_se'],          startSauron: false, startGondor: false, label: 'Level 3 Citadel South Wall Tower' }
].map(ts => {
  const tier = MT_WALLS[ts.wallIdx]
  // Seat every round watchtower drum flush on the outer bastion line (matching MT_TREB_SLOTS!)
  const gateTurret = ts.id === 'wt1_gate_s' || ts.id === 'wt1_gate_n'
  const r = ts.lvl === 1 ? tier.rOut - 14 : (tier.rIn + tier.rOut) / 2 + 14
  const p = mtPt(r, ts.a)
  const workP = mtPt(tier.rIn - 28, ts.a)
  const eBot = [0, 46, 126][ts.wallIdx] ?? 0
  return {
    ...ts, gateTurret,
    r, x: p.x, y: p.y,
    workX: workP.x, workY: workP.y,
    eBot,
    elevBase: tier.elevTop,
    elevTop: tier.wallTop,
    dark: tier.dark
  }
})

const MT_WALL_MAP = new Map(MT_WALL_SLOTS.map(s => [s.id, s]))
const MT_TREB_MAP = new Map(MT_TREB_SLOTS.map(s => [s.id, s]))
const MT_TOWER_MAP = new Map(MT_TOWER_SLOTS.map(s => [s.id, s]))

// ---- 3 CURVED STONE STAIRWAY ARCHWAYS (AUTO-FORMED WHEN FLANKING WALLS STAND, SUPPORT BUILDABLE GATES!) ----
const MT_ARCH_SLOTS = (typeof MT_ARCH_META !== 'undefined' ? Object.values(MT_ARCH_META) : []).map(m => {
  const tier = MT_WALLS[m.wallIdx]
  const rWall = (tier.rIn + tier.rOut) * 0.5
  const mid = mtPt(rWall, m.aCenter)
  const workP = mtPt(tier.rIn - 32, m.aCenter)
  const stair = MT_STAIRS.find(st => st.id === m.stairId) || null
  return {
    ...m,
    rWall,
    x: mid.x, y: mid.y,
    workX: workP.x, workY: workP.y,
    elevBase: tier.elevTop,
    elevTop: tier.wallTop,
    stair
  }
})
const MT_ARCH_MAP = new Map(MT_ARCH_SLOTS.map(s => [s.id, s]))

function wallSlotById(id) { return MT_WALL_MAP.get(id) || null }
function trebSlotById(id) { return MT_TREB_MAP.get(id) || null }
function towerSlotById(id) { return MT_TOWER_MAP.get(id) || null }
function archSlotById(id) { return MT_ARCH_MAP.get(id) || null }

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
function archGateUnitOnSlot(archId) {
  if (typeof units === 'undefined') return null
  return units.find(u => u.k === 1 && u.h > 0 && u.archSlotId === archId) || null
}
function isArchActive(slot) {
  if (!slot) return false
  return (isWallSlotBuilt(slot.leftWall) && isWallSlotBuilt(slot.rightWall)) || !!archGateUnitOnSlot(slot.id)
}
function wallArchersOn(wallUnit) {
  if (!wallUnit || typeof units === 'undefined') return []
  return units.filter(u => u.h > 0 && u.mountedWallId === wallUnit.id)
}
function adjacentOpenTowerSlot(wallSlotId) {
  return MT_TOWER_SLOTS.find(ts => ts.wallIds.includes(wallSlotId) && !towerUnitOnSlot(ts.id)) || null
}
function adjacentOpenArchSlot(wallSlotId) {
  return MT_ARCH_SLOTS.find(sl => (sl.leftWall === wallSlotId || sl.rightWall === wallSlotId) && isArchActive(sl) && !archGateUnitOnSlot(sl.id)) || null
}
function nearestArchGateSlot(p, maxDist = 155, onlyOpen = true) {
  if (!p) return null
  let best = null, bd = maxDist
  const raw = p._raw || p
  for (const sl of MT_ARCH_SLOTS) {
    if (onlyOpen && (!isArchActive(sl) || archGateUnitOnSlot(sl.id))) continue
    const dWorld = Math.hypot(p.x - sl.x, p.y - sl.y)
    const midY = sl.y - (sl.elevBase + sl.elevTop) * 0.5
    const dVis = raw ? Math.hypot(raw.x - sl.x, raw.y - midY) : dWorld
    const d = Math.min(dWorld, dVis)
    if (d < bd) { bd = d; best = sl }
  }
  return best
}

// Smooth C1 gentle bridge arch elevation rise over [a0..a1] (exact 1:1 mirror of build_stair_archways.py!)
function mtArchBridgeRise(slot, a) {
  if (!slot || !slot.archRise) return 0
  const t = (a - slot.a0) / (slot.a1 - slot.a0)
  if (t <= 0 || t >= 1) return 0
  return slot.archRise * (0.5 - 0.5 * Math.cos(Math.PI * 2 * t))
}

// Query walkable parapet deck info at (wallIdx, angle a, optional radial lane offset):
// spans wide Level 1 outer battlements, Level 2/3 walls, tight joins & active gently-arched stairway bridges!
function mtWallWalkInfoAt(wallIdx, a, lane = 0) {
  const tier = MT_WALLS[wallIdx]
  if (!tier) return { ok: false }
  const maxLane = wallIdx === 0 ? 18 : 6
  const clampedLane = clamp(lane || 0, -maxLane, maxLane - 4)
  const rBase = (tier.rIn + tier.rOut) * 0.5 - (wallIdx === 0 ? 2 : 5)
  const rWalk = rBase + clampedLane
  // 1. Check active gently-arched stairway archways on this ring first (smoothly bridges flanking walls!)
  for (let i = 0; i < MT_ARCH_SLOTS.length; i++) {
    const ar = MT_ARCH_SLOTS[i]
    if (ar.wallIdx !== wallIdx || !isArchActive(ar)) continue
    if (a >= ar.a0 && a <= ar.a1) {
      const wL = wallUnitOnSlot(ar.leftWall), wR = wallUnitOnSlot(ar.rightWall)
      const wUse = (wL && !wL.build && wL.h > 0 && a <= ar.aCenter) ? wL : (wR && !wR.build && wR.h > 0) ? wR : wL
      return { ok: true, elev: ar.elevTop + mtArchBridgeRise(ar, a), wallUnit: wUse || null, archSlot: ar, rWalk: ar.rWall - 5 }
    }
  }
  // 2. Check built curved wall segments on this ring
  for (let i = 0; i < MT_WALL_SLOTS.length; i++) {
    const sl = MT_WALL_SLOTS[i]
    if (sl.wallIdx !== wallIdx) continue
    if (a >= sl.a0 - 0.015 && a <= sl.a1 + 0.015 && isWallSlotBuilt(sl.id)) {
      return { ok: true, elev: sl.elevTop, wallUnit: wallUnitOnSlot(sl.id), archSlot: null, rWalk }
    }
  }
  // 3. Check tight abutting wall junctions (<= 0.065 rad, e.g. w1_ne <-> w1_e, w1_se <-> w1_s <-> w1_sw, w2_se <-> w2_s)
  let leftW = null, rightW = null
  for (let i = 0; i < MT_WALL_SLOTS.length; i++) {
    const sl = MT_WALL_SLOTS[i]
    if (sl.wallIdx !== wallIdx || !isWallSlotBuilt(sl.id)) continue
    if (sl.a1 <= a && a - sl.a1 <= 0.065) leftW = sl
    if (sl.a0 >= a && sl.a0 - a <= 0.065) rightW = sl
  }
  if (leftW && rightW) {
    const nearSl = (a - leftW.a1) <= (rightW.a0 - a) ? leftW : rightW
    return { ok: true, elev: tier.wallTop, wallUnit: wallUnitOnSlot(nearSl.id), archSlot: null, rWalk }
  }
  return { ok: false }
}

// Find the nearest reachable interior wall-access staircase on ring wallIdx from angle a!
function mtNearestWallStair(wallIdx, a) {
  let best = null, bd = Infinity
  for (let i = 0; i < MT_WALL_SLOTS.length; i++) {
    const sl = MT_WALL_SLOTS[i]
    if (sl.wallIdx !== wallIdx || !isWallSlotBuilt(sl.id)) continue
    const wu = wallUnitOnSlot(sl.id)
    const stairs = sl.stairs && sl.stairs.length ? sl.stairs : [sl.aMid]
    for (let si = 0; si < stairs.length; si++) {
      const aSt = stairs[si]
      if (!mtCanWalkParapet(wallIdx, a, aSt)) continue
      const d = Math.abs(aSt - a)
      if (d < bd) {
        bd = d
        best = {
          wallUnit: wu, sl, aStair: aSt,
          rTop: sl.rIn + 6, rStreet: sl.rIn - 28,
          elevTop: sl.elevTop, elevDeck: sl.elevBase,
          topPt: mtPt(sl.rIn + 6, aSt),
          streetPt: mtPt(sl.rIn - 28, aSt)
        }
      }
    }
  }
  return best
}

// Find the closest interior access stair foot on a specific wall segment to a street point p!
function mtClosestStairOnWall(sl, p) {
  if (!sl) return null
  const stairs = sl.stairs && sl.stairs.length ? sl.stairs : [sl.aMid]
  let bestA = stairs[0], bestPt = mtPt(sl.rIn - 28, bestA), bd = Infinity
  for (let i = 0; i < stairs.length; i++) {
    const aSt = stairs[i], sp = mtPt(sl.rIn - 28, aSt)
    const d = Math.hypot(p.x - sp.x, p.y - sp.y)
    if (d < bd) { bd = d; bestA = aSt; bestPt = sp }
  }
  return { aStair: bestA, streetPt: bestPt, topPt: mtPt(sl.rIn + 6, bestA) }
}

// Verify an unbroken walkable parapet path (built walls + tight joins + active arched bridges) from aFrom to aTo!
function mtCanWalkParapet(wallIdx, aFrom, aTo) {
  const span = Math.abs(aTo - aFrom)
  const steps = Math.max(4, Math.ceil(span / 0.022))
  for (let i = 0; i <= steps; i++) {
    const a = aFrom + (aTo - aFrom) * (i / steps)
    if (!mtWallWalkInfoAt(wallIdx, a).ok) return false
  }
  return true
}

// Pick a walkable parapet or gently arched archway point from screen-world raw pointer coordinates!
function hitParapetPoint(rawPt) {
  if (!rawPt || Math.abs(rawPt.x - MT.x) > 880 || Math.abs(rawPt.y - MT.y) > 980) return null
  for (let wi = 2; wi >= 0; wi--) {
    const tier = MT_WALLS[wi]
    const rMid = (tier.rIn + tier.rOut) * 0.5
    const halfW = (tier.rOut - tier.rIn) * 0.5 + 10
    for (const lift of [tier.wallTop + 12, tier.wallTop]) {
      const cand = { x: rawPt.x, y: rawPt.y + lift }
      const pol = mtPolar(cand)
      if (Math.abs(pol.r - rMid) > halfW) continue
      const lane = wi === 0 ? clamp(pol.r - (rMid - 2), -18, 14) : 0
      const info = mtWallWalkInfoAt(wi, pol.a, lane)
      if (info.ok) {
        const pt = mtPt(info.rWalk, pol.a)
        return { wallIdx: wi, a: pol.a, lane, elev: info.elev, rWalk: info.rWalk, wallUnit: info.wallUnit, archSlot: info.archSlot, x: pt.x, y: pt.y }
      }
    }
  }
  return null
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
  // Broad 160-degree OBTUSE mountain cove matching Mount Mindolluin on world.jpg (open city: [-0.80, +2.70])!
  return r > 192 && r < 795 && (a < MT_CITY_A0 || a > MT_CITY_A1)
}

function mtProwCoords(p) {
  const dx = p.x - MT.x, dy = p.y - MT.y
  const ax = Math.cos(MT.prowAng), ay = Math.sin(MT.prowAng) * MT.ry
  const alen = Math.hypot(ax, ay), ux = ax / alen, uy = ay / alen
  return { along: dx * ux + dy * uy, across: -dx * uy + dy * ux, ux, uy }
}
function mtProwHalfW(along) {
  const f = clamp((along - 120) / 485, 0, 1)
  const lin = 56 * (1 - f * 0.80)
  const da = along - 194
  if (Math.abs(da) < 76) {
    const circ = Math.sqrt(Math.max(0, 76 * 76 - da * da))
    return Math.max(lin, circ)
  }
  return lin
}
function isOnProwDeck(p) {
  const { along, across } = mtProwCoords(p)
  return along >= 115 && along <= 558 && Math.abs(across) <= mtProwHalfW(along) - 8
}
function isInProwCliffWall(p) {
  const { r } = mtPolar(p)
  if (r < 178 || r > 635) return false
  const { along, across } = mtProwCoords(p)
  if (along < 158 || along > 616) return false
  const hw = mtProwHalfW(along)
  if (along >= 554 && Math.abs(across) <= hw + 28) return true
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
    const w = typeof getUnitById === 'function' ? getUnitById(p.mountedWallId) : (typeof units !== 'undefined' && units.find(v => v.id === p.mountedWallId))
    if (w?.wallLvl) return w.wallLvl
  }
  if (p?.k === 37 && p.wallLvl) return p.wallLvl
  if (p?.k === 38 && p.trebLvl) return p.trebLvl
  if (p?.k === 2 && p.wallTowerLvl) return p.wallTowerLvl
  if (p?.k === 1 && p.archLvl) return p.archLvl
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
    if (p.wallRing != null && p.wallAngle != null) {
      const info = mtWallWalkInfoAt(p.wallRing, p.wallAngle)
      if (info.ok) return info.elev
    }
    const w = typeof getUnitById === 'function' ? getUnitById(p.mountedWallId) : (typeof units !== 'undefined' && units.find(v => v.id === p.mountedWallId && v.h > 0))
    const sl = (w && w.h > 0) ? wallSlotById(w.wallSlotId) : null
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
  if (p?.k === 1 && p.archSlotId) {
    const sl = archSlotById(p.archSlotId)
    if (sl) return sl.elevBase
  }
  if (isOnProwDeck(p)) return 276
  const st = mtStairAt(p), { r } = mtPolar(p)
  if (st) {
    const f = clamp((st.rStart - r) / (st.rStart - st.rEnd), 0, 1)
    return st.fromElev + (st.toElev - st.fromElev) * f
  }
  if (r <= 172) return 276
  if (r <= 204) return 194 + (204 - r) / 32 * 82
  if (r <= 340) return 194
  if (r <= 376) return 118 + (376 - r) / 36 * 76
  if (r <= 522) return 118
  if (r <= 562) return 38 + (562 - r) / 40 * 80
  if (r <= 696) return 38
  if (r <= 774) return (774 - r) / 78 * 38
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
  if (u.k === 1 && u.archSlotId) {
    const lv = u.archLvl || 2
    return lv === 3 ? 135 : 85
  }
  const lvl = mtLevelAt(u)
  return lvl === 4 ? 135 : lvl === 3 ? 105 : lvl === 2 ? 60 : lvl === 1 ? 22 : 0
}

const MT_GATE_TOWERS = [mtPt(769, 0.482), mtPt(769, 0.638)]
function hasMainGreatGate() {
  if (typeof units === 'undefined' || !units.length) return true
  const gc = mtPt(746, MT_STAIRS[0].aCenter)
  return units.some(u => u.k === 1 && !u.archSlotId && !u.build && u.h > 0 && Math.hypot(u.x - gc.x, u.y - gc.y) < 75)
}
function mtInGateFlankSolid(px, py) {
  if (!hasMainGreatGate()) return false
  if (Math.abs(px - MT.x) > 840 || Math.abs(py - MT.y) > 620) return false
  for (let ti = 0; ti < MT_GATE_TOWERS.length; ti++) {
    const gt = MT_GATE_TOWERS[ti]
    const dtx = (px - gt.x) / 30, dty = (py - gt.y) / (30 * MT.ry)
    if (dtx * dtx + dty * dty <= 1) return true
  }
  const dx = px - MT.x, dy = (py - MT.y) / MT.ry
  const r = Math.hypot(dx, dy)
  if (r >= MT_WALLS[0].rIn - 2 && r <= MT_WALLS[0].rOut + 12) {
    const da = Math.abs(angDiff(Math.atan2(dy, dx), MT_STAIRS[0].aCenter))
    if (da > MT_STAIRS[0].halfSpan && da <= 0.165) return true
  }
  return false
}

function mtIsWallBlocked(p) {
  const { r, a } = mtPolar(p)
  if (r > 815) return false
  if (mtIsMountainBack(a, r)) return true
  if (isOnProwDeck(p)) return false
  if (isInProwCliffWall(p)) return true
  // Keep ONLY the true open arched portal (a = 0.56 +/- 0.044) & inner stairways passable!
  if (mtStairAt(p)) return false
  // Solid cylindrical flanking Great Gatehouse towers & masonry curtain returns whenever the Great Gate stands!
  if (mtInGateFlankSolid(p.x, p.y)) return true
  for (let wi = 0; wi < MT_WALLS.length; wi++) {
    const w = MT_WALLS[wi]
    const rMax = wi === 0 ? w.rOut + 10 : w.rOut
    if (r >= w.rIn && r <= rMax) {
      if (wi === 0) {
        const sl = MT_WALL_SLOTS.find(s => s.wallIdx === 0 && a >= s.a0 - 0.03 && a <= s.a1 + 0.03)
        if (sl) return isWallSlotBuilt(sl.id)
        if (Math.abs(angDiff(a, MT_STAIRS[0].aCenter)) <= 0.165) return false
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
  // Gondor Great Gate (k=1) can snap directly into ANY active open Stairway Archway on Levels 2 & 3!
  if (k === 1 && nearestArchGateSlot(p, 155, true)) return true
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
    const onL1 = r >= 570 + pad && r <= 692 - pad
    const onL2 = r >= 384 + pad && r <= 516 - pad
    const onL3 = r >= 212 + pad && r <= 334 - pad
    return onL1 || onL2 || onL3
  }
  if (GOOD_CITY_BUILDINGS.has(k)) return false
  return true
}

// Curated unobstructed build plazas across Levels 1, 2 & 3 inside Minas Tirith's obtuse mountain cove!
const MT_CITY_SLOTS = [
  { lvl: 1, r: 642, a: 1.48 },
  { lvl: 1, r: 642, a: 1.94 },
  { lvl: 1, r: 644, a: 2.48 },
  { lvl: 1, r: 644, a: -0.50 },
  { lvl: 1, r: 644, a: 0.14 },
  { lvl: 1, r: 644, a: 0.98 },
  { lvl: 2, r: 452, a: 1.24 },
  { lvl: 2, r: 452, a: 1.78 },
  { lvl: 2, r: 452, a: 2.53 },
  { lvl: 2, r: 452, a: -0.52 },
  { lvl: 2, r: 452, a: 0.12 },
  { lvl: 3, r: 274, a: 2.48 },
  { lvl: 3, r: 274, a: 1.38 },
  { lvl: 3, r: 274, a: -0.10 }
].map(s => ({ ...s, ...mtPt(s.r, s.a) }))

// ---- OSGILIATH RUINS LANDMARKS ON EXACT WEST & EAST BANKS OF THE DISTANT RIVER ANDUIN ----
const osgArt = {
  dome: img('osg_dome.png'),
  bridge: img('osg_bridge.png'),
  bridgeSpan: img('osg_bridge_span.webp'),
  tower: img('osg_tower.png'),
  arch: img('osg_arch.png')
}
const homesteadArt = [
  img('homestead_1.webp'),
  img('homestead_2.webp'),
  img('homestead_3.webp'),
  img('homestead_4.webp')
]
let osgBridgeBuildAnim = null
let osgReinforceTimer = 0
let osgReinforceWave = 0
let FLAMING_HOMESTEADS = []

// Exact coordinates of the twin ruined Osgiliath bridgeheads & rebuilt Mordor bridge center span
function osgBridgeGeometry() {
  const rx = y => typeof riverCenterXAt === 'function' ? riverCenterXAt(y) : 5620
  const rw = y => typeof riverHalfWidthAt === 'function' ? riverHalfWidthAt(y) : 242
  const wx = rx(1985) - rw(1985) + 15, wy = 1985
  const ex = rx(2060) + rw(2060) - 10, ey = 2060
  return { wx, wy, ex, ey, cx: (wx + ex) * 0.5, cy: (wy + ey) * 0.5, spanW: 345 }
}

function buildFlamingHomesteads() {
  const rx = y => typeof riverCenterXAt === 'function' ? riverCenterXAt(y) : 5620
  const rw = y => typeof riverHalfWidthAt === 'function' ? riverHalfWidthAt(y) : 242
  const raw = [
    // North-East bank raided farmstead
    { kind: 0, ox: 420, y: 1120, w: 196, flip: false },
    { kind: 3, ox: 665, y: 1265, w: 186, flip: true  },
    // Central East Osgiliath burning hamlet (above the bridge road)
    { kind: 2, ox: 470, y: 1685, w: 226, flip: false },
    { kind: 1, ox: 755, y: 1825, w: 212, flip: true  },
    { kind: 0, ox: 990, y: 1615, w: 190, flip: true  },
    // Mid-South East Anduin burning village (prominent right-hand bank!)
    { kind: 1, ox: 525, y: 2350, w: 216, flip: false },
    { kind: 3, ox: 815, y: 2545, w: 192, flip: false },
    { kind: 2, ox: 485, y: 2820, w: 232, flip: true  },
    { kind: 0, ox: 785, y: 3175, w: 198, flip: false }
  ]
  return raw.map((hs, i) => ({
    ...hs,
    x: Math.min(7010, rx(hs.y) + rw(hs.y) + hs.ox),
    seed: i * 1.73 + 0.41
  }))
}

function resetOsgiliathBridge() {
  if (typeof osgBridgeRebuilt !== 'undefined') osgBridgeRebuilt = false
  osgBridgeBuildAnim = null
  osgReinforceTimer = 0
  osgReinforceWave = 0
  if (!FLAMING_HOMESTEADS.length) FLAMING_HOMESTEADS = buildFlamingHomesteads()
}

function rebuildOsgiliathBridge(silent = false) {
  if (typeof osgBridgeRebuilt === 'undefined') return
  const already = osgBridgeRebuilt
  osgBridgeRebuilt = true
  if (!already) {
    osgBridgeBuildAnim = { start: t, dur: 2.2 }
    osgReinforceTimer = 2.0
    osgReinforceWave = 0
    if (typeof rebuildNavGrid === 'function') rebuildNavGrid()
    const g = osgBridgeGeometry()
    if (typeof heroFX !== 'undefined') {
      heroFX.push({ type: 'ring', x: g.cx, y: g.cy, r: 290, color: '#ff6418', start: t, dur: 1.55 })
    }
    if (typeof spawnExplosion === 'function') {
      spawnExplosion(g.cx - 80, g.cy - 18, 52, true)
      spawnExplosion(g.cx + 80, g.cy + 14, 52, true)
    }
    if (!silent && typeof SFX !== 'undefined') SFX.ui('upgrade', { side: 'mordor' })
  }
}

const OSG_REINFORCE_WAVES = [
  [23, 23, 24, 25],
  [23, 23, 25, 26],
  [24, 24, 23, 23],
  [23, 25, 27, 23],
  [23, 23, 24, 46]
]

function tickOsgiliathBridge(dt) {
  // Reactively sync bridge rebuild for online 2P guests once eco.mordor.baseLevel reaches 5!
  if ((eco?.mordor?.baseLevel || 1) >= 5 && typeof osgBridgeRebuilt !== 'undefined' && !osgBridgeRebuilt) {
    rebuildOsgiliathBridge(true)
  }
  if (typeof osgBridgeRebuilt === 'undefined' || !osgBridgeRebuilt || end || !started) return
  if (osgBridgeBuildAnim && t - osgBridgeBuildAnim.start >= osgBridgeBuildAnim.dur) {
    osgBridgeBuildAnim = null
  }
  osgReinforceTimer -= dt
  if (osgReinforceTimer > 0) return
  osgReinforceTimer = 6.5
  // Keep steady constant stream capped gracefully so battles stay buttery smooth
  if (typeof MP !== 'undefined' && MP.isGuest()) return
  const liveMordor = units.filter(u => u.enemy && D[u.k][3] && u.h > 0).length
  const maxLive = (typeof balrogDisabled !== 'undefined' && balrogDisabled) ? 260 : 145
  if (liveMordor >= maxLive || (typeof pop === 'function' && pop('mordor') >= cap('mordor') + 36)) return
  const squad = OSG_REINFORCE_WAVES[osgReinforceWave++ % OSG_REINFORCE_WAVES.length]
  const g = osgBridgeGeometry()
  const baseEx = g.ex + 175, baseEy = g.ey + 28
  const westGoal = { x: g.wx - 240, y: g.wy - 35 }
  for (let i = 0; i < squad.length; i++) {
    const k = squad[i]
    const sx = baseEx + (i % 2) * 34 + (Math.random() - .5) * 14
    const sy = baseEy + Math.floor(i / 2) * 28 - 14 + (Math.random() - .5) * 10
    const u = add(k, sx, sy)
    u.facing = Math.atan2(westGoal.y - sy, westGoal.x - sx)
    u.goal = { x: westGoal.x + (Math.random() - .5) * 65, y: westGoal.y + (Math.random() - .5) * 44 }
  }
  if (typeof spawnSmokePuff === 'function') {
    spawnSmokePuff(baseEx, baseEy - 12, -18, -14, 9, 26, 0.9, 'road', 0.55)
  }
}

function drawOsgiliathBridgeSpan(ctx) {
  if (typeof osgBridgeRebuilt === 'undefined' || !osgBridgeRebuilt) return
  const im = osgArt.bridgeSpan
  if (!im?.naturalWidth) return
  const g = osgBridgeGeometry()
  const w = g.spanW
  const h = w * im.height / im.width
  const x0 = g.cx - w * 0.5
  const y0 = g.cy + h * 0.24 - h - 6
  const prog = osgBridgeBuildAnim ? clamp((t - osgBridgeBuildAnim.start) / osgBridgeBuildAnim.dur, 0, 1) : 1
  ctx.save()
  if (prog < 1) {
    // Timber siege span builds inward symmetrically from both stone towers!
    const half = w * 0.5 * ease(prog)
    ctx.beginPath()
    ctx.rect(x0, y0 - 20, half, h + 40)
    ctx.rect(x0 + w - half, y0 - 20, half, h + 40)
    ctx.clip()
  }
  // Subtle dark water shadow beneath the rebuilt stone arch
  ctx.fillStyle = 'rgba(8, 16, 18, 0.34)'
  ctx.beginPath()
  ctx.ellipse(g.cx, g.cy + 18, w * 0.44, 34, 0.16, 0, Math.PI * 2)
  ctx.fill()
  paintSprite(ctx, im, x0, y0, w, h)

  // Live flickering orange flames atop the twin forged-iron center parapet braziers!
  if (prog > 0.6 && typeof getVfxSprites === 'function' && typeof drawCachedGlow === 'function') {
    const vfx = getVfxSprites()
    const braziers = [
      [x0 + w * 0.445, y0 + h * 0.285],
      [x0 + w * 0.556, y0 + h * 0.085]
    ]
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < braziers.length; i++) {
      const [bx, by] = braziers[i]
      const flk = 0.80 + 0.20 * Math.sin(t * 15 + i * 2.4)
      ctx.globalAlpha = 0.65 * flk
      drawCachedGlow(ctx, bx, by - 4, 28 * flk, '#ff5a12', '#fff2aa')
      const sway = Math.sin(t * 12 + i * 1.9)
      ctx.save()
      ctx.translate(bx, by + 2)
      ctx.rotate(-Math.PI * 0.5 - 0.12 + sway * 0.18)
      ctx.globalAlpha = 0.88 * flk
      ctx.drawImage(vfx.flame, -4, -9, 28 * flk, 18 * flk)
      ctx.restore()
    }
  }
  ctx.restore()
}

// Fire anchor points per homestead sprite variant (normalized [fx, fy, sizeScale])
const HOMESTEAD_FIRES = [
  [[0.46, 0.34, 0.26], [0.64, 0.40, 0.28], [0.76, 0.46, 0.22], [0.35, 0.68, 0.16], [0.74, 0.60, 0.15]], // 0: farmhouse
  [[0.44, 0.42, 0.30], [0.56, 0.48, 0.28], [0.38, 0.34, 0.22], [0.68, 0.64, 0.16]],                      // 1: stone barn
  [[0.36, 0.32, 0.24], [0.46, 0.38, 0.22], [0.64, 0.30, 0.26], [0.74, 0.38, 0.22], [0.34, 0.54, 0.15]], // 2: twin cottages
  [[0.44, 0.34, 0.26], [0.60, 0.30, 0.24], [0.76, 0.54, 0.28], [0.80, 0.62, 0.22]]                       // 3: stable + blazing hayrick
]

function drawFlamingHomestead(hs) {
  const im = homesteadArt[hs.kind]; if (!im?.naturalWidth) return
  const w = hs.w, h = w * im.height / im.width
  const baseY = hs.y + h * 0.24
  const topY = baseY - h
  const vfx = typeof getVfxSprites === 'function' ? getVfxSprites() : null
  const anchors = HOMESTEAD_FIRES[hs.kind] || HOMESTEAD_FIRES[0]
  const fDir = hs.flip ? -1 : 1
  const pulse = 0.84 + 0.16 * Math.sin(t * 11 + hs.seed)

  c.save()
  // Soft ground soot scar & subtle cast shadow blending naturally into the grass
  ellipse(hs.x + 6, hs.y + h * 0.17, w * 0.44, h * 0.14, 'rgba(16,12,8,0.28)')
  // Soft wide flickering orange firelight pool spilling organically onto surrounding turf
  if (typeof drawCachedGlow === 'function') {
    c.save()
    c.globalCompositeOperation = 'lighter'
    c.globalAlpha = 0.17 * pulse
    drawCachedGlow(c, hs.x, hs.y + h * 0.02, w * 0.85, '#ff5610', '#ffd06a')
    c.restore()
  }

  // Sprite
  c.save()
  c.translate(hs.x, baseY)
  if (hs.flip) c.scale(-1, 1)
  paintSprite(c, im, -w * 0.5, -h, w, h)
  c.restore()

  // Live roaring flames + incandescent ember glow + rich tall drifting smoke column (zero GC!)
  if (vfx) {
    // 1. Thick continuous rising billowing smoke plumes leaning left over River Anduin (zero smokePuffs slots used!)
    const smokeCount = 10
    for (let i = 0; i < smokeCount; i++) {
      const q = (t * 0.19 + hs.seed * 0.37 + i / smokeCount) % 1
      const r = w * (0.11 + q * 0.34)
      const driftX = -q * w * 0.72 + Math.sin(t * 1.3 + hs.seed + i * 1.7) * 12
      const riseY = -q * h * 1.95
      const sx = hs.x + fDir * w * (hs.kind === 3 ? 0.10 : 0.04) + driftX
      const sy = topY + h * 0.32 + riseY
      const env = Math.sin(q * Math.PI)
      c.globalAlpha = env * (q < 0.16 ? 0.72 : q < 0.58 ? 0.90 : 0.68)
      const set = q < 0.14 ? vfx.smokeWarm : q < 0.58 ? vfx.smokeDark : vfx.smokeGrey
      c.drawImage(set[(i + hs.kind) & 3], sx - r, sy - r, r * 2, r * 2)
    }

    // 2. Additive animated multi-tongue flame overlay at collapsed roof rafters, windows & hayrick
    c.save()
    c.globalCompositeOperation = 'lighter'
    for (let i = 0; i < anchors.length; i++) {
      const [afX, afY, scF] = anchors[i]
      const sway = Math.sin(t * (9.5 + (i % 3) * 2.8) + hs.seed + i * 2.1)
      const fx = hs.x + fDir * (afX - 0.5) * w + sway * 3.0
      const fy = topY + afY * h
      const flLen = h * scF * 1.15 * (0.85 + 0.22 * Math.abs(sway))
      const flWid = w * scF * 0.56 * (0.86 + 0.16 * Math.cos(t * 13 + i))
      if (typeof drawCachedGlow === 'function') {
        c.globalAlpha = 0.44 * pulse
        drawCachedGlow(c, fx, fy - flLen * 0.25, flWid * 1.15, '#ff5010', '#fff0a4')
      }
      c.save()
      c.translate(fx, fy + 4)
      c.rotate(-Math.PI * 0.5 - 0.16 + sway * 0.16)
      c.globalAlpha = 0.84 * (0.84 + 0.16 * Math.cos(t * 17 + i))
      c.drawImage(vfx.flame, -flLen * 0.16, -flWid * 0.5, flLen, flWid)
      c.restore()
    }
    // 3. Rising glowing embers drifting upward with the smoke plume
    for (let i = 0; i < 4; i++) {
      const eq = (t * 0.42 + hs.seed + i * 0.25) % 1
      const ex = hs.x - eq * w * 0.34 + Math.sin(t * 5 + i * 3.1 + hs.seed) * 14
      const ey = topY + h * 0.42 - eq * h * 0.92
      c.globalAlpha = (1 - eq) * 0.78
      if (typeof drawCachedGlow === 'function') drawCachedGlow(c, ex, ey, 4.5, '#ff7a18', '#fff4b8')
    }
    c.restore()
  }
  c.restore()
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
window.addEventListener('DOMContentLoaded', () => {
  OSGILIATH_RUINS = buildOsgiliathRuins()
  FLAMING_HOMESTEADS = buildFlamingHomesteads()
})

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

// ---- 2X-SUPERSAMPLED DOUBLE-HEIGHT PHOTOREALISTIC CURVED WALL & TREBUCHET BASTION RENDERER ----
function drawCurvedWallArc(ctx, sl, opts = {}) {
  const { progress = 1, hpFrac = 1, selected = false, ghost = false, ghostOk = true, archers = 0 } = opts
  const steps = Math.max(16, Math.round((sl.a1 - sl.a0) * 36))
  const eBot = sl.elevBase
  const fullH = sl.elevTop - sl.elevBase
  const eTop = eBot + fullH * clamp(progress, 0.14, 1)
  const rOut = sl.rOut + 4, rIn = sl.rIn + 4
  const pt = (r, a, el) => ({ x: MT.x + Math.cos(a) * r, y: MT.y + Math.sin(a) * r * MT.ry - el })

  // Fast-path: AAA 2x-supersampled pre-rendered photorealistic double-height wall atlas (mt_walls.png)!
  if (!ghost && mtArt.walls.naturalWidth && typeof MT_WALL_ATLAS !== 'undefined' && MT_WALL_ATLAS[sl.id]) {
    const r = MT_WALL_ATLAS[sl.id]
    const dx = MT.x + r.wx, dy = MT.y + r.wy
    // Frustum-cull off-screen curved wall tiles cleanly
    if (typeof viewRect === 'object' && viewRect && (dx + r.ww < viewRect.x0 || dx > viewRect.x1 || dy + r.wh < viewRect.y0 || dy > viewRect.y1)) return
    ctx.save()
    if (progress < 0.995) {
      // Translucent architectural blueprint + rising masonry construction reveal + timber scaffolding!
      ctx.globalAlpha = 0.34
      ctx.drawImage(mtArt.walls, r.sx, r.sy, r.sw, r.sh, dx, dy, r.ww, r.wh)
      ctx.globalAlpha = 1
      ctx.save()
      const revTop = dy + r.wh * (1 - clamp(progress, 0.12, 1))
      ctx.beginPath(); ctx.rect(dx - 2, revTop, r.ww + 4, r.wh + 4); ctx.clip()
      ctx.drawImage(mtArt.walls, r.sx, r.sy, r.sw, r.sh, dx, dy, r.ww, r.wh)
      ctx.restore()
      ctx.strokeStyle = '#8f6234'; ctx.lineWidth = 2.8
      for (let i = 1; i < steps; i += 3) {
        const a = sl.a0 + (sl.a1 - sl.a0) * (i / steps)
        const bP = pt(rOut + 4, a, eBot), tP = pt(rOut + 4, a, sl.elevTop + 12)
        ctx.beginPath(); ctx.moveTo(bP.x, bP.y); ctx.lineTo(tP.x, tP.y); ctx.stroke()
      }
    } else {
      ctx.drawImage(mtArt.walls, r.sx, r.sy, r.sw, r.sh, dx, dy, r.ww, r.wh)
    }

    // Crisp sky-blue selection highlight ribbon along the fighting parapet walkway when selected
    if (selected) {
      ctx.strokeStyle = '#7ae2ff'; ctx.lineWidth = 3.2
      ctx.beginPath()
      for (let i = 0; i <= steps; i++) {
        const a = sl.a0 + (sl.a1 - sl.a0) * (i / steps), p = pt(rOut, a, eTop)
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y)
      }
      for (let i = steps; i >= 0; i--) {
        const a = sl.a0 + (sl.a1 - sl.a0) * (i / steps), p = pt(rIn, a, eTop)
        ctx.lineTo(p.x, p.y)
      }
      ctx.closePath(); ctx.stroke()
    }

    // Battle-damage structural cracks & dark scorch marks below 65% HP
    if (hpFrac < 0.65) {
      const mp = pt(rOut, sl.aMid, eBot + fullH * 0.55)
      ctx.strokeStyle = '#181410'; ctx.lineWidth = 2.8
      ctx.beginPath()
      ctx.moveTo(mp.x - 14, mp.y - 22); ctx.lineTo(mp.x - 4, mp.y - 4); ctx.lineTo(mp.x + 10, mp.y + 18)
      ctx.moveTo(mp.x - 4, mp.y - 4); ctx.lineTo(mp.x - 16, mp.y + 12)
      ctx.stroke()
    }

    // Archer garrison badge when archers are mounted or wall is selected
    if (selected || archers > 0) {
      const bp = pt(rOut, sl.aMid, eTop + 24)
      ctx.fillStyle = 'rgba(14, 24, 36, 0.88)'
      ctx.strokeStyle = selected ? '#7ae2ff' : '#d8c27a'; ctx.lineWidth = 1.4
      ctx.beginPath(); ctx.roundRect(bp.x - 27, bp.y - 10, 54, 19, 4); ctx.fill(); ctx.stroke()
      ctx.fillStyle = archers > 0 ? '#9cf5c8' : '#dbe8f5'
      ctx.font = 'bold 10px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText('🏹 ' + archers + '/' + sl.maxArchers, bp.x, bp.y - 0.5)
    }
    ctx.restore()
    return
  }

  // Translucent curved placement preview ghost (mode === '37') or canvas fallback while loading
  const pats = getMtPatterns(ctx)
  ctx.save()
  if (ghost) ctx.globalAlpha = 0.62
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
    ? (ghostOk ? 'rgba(92, 232, 168, 0.56)' : 'rgba(235, 76, 62, 0.56)')
    : (pats ? (sl.dark ? pats.black : pats.white) : (sl.dark ? '#484b50' : '#ccc9be'))
  ctx.fill()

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
    ? (ghostOk ? 'rgba(146, 250, 200, 0.62)' : 'rgba(248, 108, 94, 0.62)')
    : (pats ? pats.pave : '#d8d4c6')
  ctx.fill()
  ctx.strokeStyle = ghost ? (ghostOk ? '#9cf8cc' : '#ff8c7a') : '#7ae2ff'
  ctx.lineWidth = 2.2
  ctx.stroke()

  if (sl.trebA !== null) {
    const ts = MT_TREB_SLOTS.find(v => v.wallSlotId === sl.id)
    if (ts) {
      ctx.beginPath(); ctx.ellipse(ts.x, ts.y - eTop, 38, 25, 0, 0, Math.PI * 2)
      ctx.fill(); ctx.stroke()
    }
  }
  ctx.restore()
}

// ---- ALIGNED GREAT GATEHOUSE WITH ANIMATED INWARD-SWINGING TWIN IRON-BOUND OAK DOORS! ----
function tickGreatGates(dt) {
  if (typeof units === 'undefined') return
  for (const u of units) {
    if (u.k !== 1 || u.h <= 0 || u.build) continue
    if (u.gateOpen == null) u.gateOpen = 0
    if (u.gateHold == null) u.gateHold = 0
    // Detect friendly Gondor ground units entering or leaving through the Great Gate or Inner Archway Gate!
    let traffic = false
    const openR = u.archSlotId ? 138 : 168
    for (const v of units) {
      if (v.h <= 0 || v.enemy || !D[v.k][3] || isFlying(v) || v.mountedWallId) continue
      const d = Math.hypot(v.x - u.x, v.y - u.y)
      if (d < openR) { traffic = true; break }
    }
    if (traffic) u.gateHold = 0.78
    else u.gateHold = Math.max(0, u.gateHold - dt)
    const target = u.gateHold > 0 ? 1 : 0
    if (u._gateTarget !== target) {
      if (typeof SFX !== 'undefined' && typeof SFX.gate === 'function' && t > 0.3) SFX.gate(target === 1, u.x, u.y)
      u._gateTarget = target
    }
    const rate = target > u.gateOpen ? 1.85 : 1.55
    if (u.gateOpen < target) u.gateOpen = Math.min(target, u.gateOpen + rate * dt)
    else if (u.gateOpen > target) u.gateOpen = Math.max(target, u.gateOpen - rate * dt)
  }
}

// Block enemy ground units from advancing inward up any stairway sealed by a standing Gate!
function mtEnemyBlockedByGate(u, nextPt) {
  if (!u || !u.enemy || isFlying(u) || typeof units === 'undefined') return null
  if (Math.abs(nextPt.x - MT.x) > 820 || Math.abs(nextPt.y - MT.y) > 610) return null
  const pCur = mtPolar(u), pNxt = mtPolar(nextPt)
  if (pNxt.r >= pCur.r - 0.05) return null
  for (let i = 0; i < MT_ARCH_SLOTS.length; i++) {
    const sl = MT_ARCH_SLOTS[i]
    const gate = archGateUnitOnSlot(sl.id)
    if (!gate || gate.build || gate.h <= 0) continue
    const st = sl.stair; if (!st) continue
    if (Math.abs(angDiff(pNxt.a, st.aCenter)) > st.halfSpan + 0.06) continue
    const blockR = sl.rOut - 2
    if (pCur.r >= blockR - 16 && pNxt.r < blockR) return gate
  }
  const st0 = MT_STAIRS[0]
  if (Math.abs(angDiff(pNxt.a, st0.aCenter)) <= st0.halfSpan + 0.06) {
    const gc = mtPt(746, st0.aCenter)
    const g0 = units.find(v => v.k === 1 && !v.build && v.h > 0 && !v.archSlotId && Math.hypot(v.x - gc.x, v.y - gc.y) < 65)
    if (g0) {
      const blockR = MT_WALLS[0].rOut - 2
      if (pCur.r >= blockR - 16 && pNxt.r < blockR) return g0
    }
  }
  return null
}

// ---- 3D CURVED STAIRWAY ARCHWAYS & ANIMATED INNER ARCHWAY GATES ----
function drawStairArchway(ctx, slot) {
  const im = mtArt.archways
  if (!im?.naturalWidth || !slot) return false
  const [sx, sy, sw, sh] = slot.archRect
  const dx = MT.x + slot.wx, dy = MT.y + slot.wy
  ctx.drawImage(im, sx, sy, sw, sh, dx, dy, slot.ww, slot.wh)
  return true
}

function drawArchwayGate(ctx, u, ghost = false) {
  const slot = archSlotById(u?.archSlotId)
  const im = mtArt.archways
  if (!slot || !im?.naturalWidth) return false
  const [ax, ay, aw, ah] = slot.archRect
  const dx = MT.x + slot.wx, dy = MT.y + slot.wy, w = slot.ww, h = slot.wh

  ctx.save()
  if (!ghost && sel.includes(u)) {
    ctx.strokeStyle = '#7ae2ff'; ctx.fillStyle = '#70d8ff1c'; ctx.lineWidth = 2.2
    ctx.beginPath(); ctx.ellipse(slot.x, slot.y - slot.elevBase + 10, 56, 28, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  }

  // 1. Always render the solid 3D curved stone archway bridge!
  if (!ghost) ctx.drawImage(im, ax, ay, aw, ah, dx, dy, w, h)

  // 2. Render perspective-matched twin iron-bound oak double doors tucked cleanly inside the Gothic arch!
  const open = ghost ? 0 : clamp(u.gateOpen || 0, 0, 1)
  const e = open * open * (3 - 2 * open)
  const paintDoors = () => {
    ctx.save()
    ctx.beginPath()
    slot.archPoly.forEach((pt, idx) => {
      const px = dx + pt[0] * w, py = dy + pt[1] * h
      if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py)
    })
    ctx.closePath()
    ctx.clip()

    const swingCos = Math.max(0.05, Math.cos(e * 1.44))
    const doorFade = 1 - 0.16 * e
    const isEast = slot.id === 'arch_s12_e'

    // Left oak door leaf
    if (slot.doorLRect[2] > 3) {
      const [sx, sy, sw, sh] = slot.doorLRect
      const [bx, by, bw, bh] = slot.doorLBox
      const hxL = dx + slot.hingeL[0] * w, hyL = dy + slot.hingeL[1] * h
      ctx.save()
      ctx.globalAlpha *= doorFade
      ctx.translate(hxL, hyL)
      if (isEast) {
        ctx.transform(swingCos, 0.24 * e, 0, 1 - 0.04 * e, 4.5 * e, -2.5 * e)
      } else {
        ctx.transform(swingCos, -0.34 * e, 0, 1 - 0.04 * e, -2.2 * e, -6.5 * e)
      }
      ctx.drawImage(im, sx, sy, sw, sh, dx + bx * w - hxL, dy + by * h - hyL, bw * w, bh * h)
      ctx.restore()
    }

    // Right oak door leaf
    if (slot.doorRRect[2] > 3) {
      const [sx, sy, sw, sh] = slot.doorRRect
      const [bx, by, bw, bh] = slot.doorRBox
      const hxR = dx + slot.hingeR[0] * w, hyR = dy + slot.hingeR[1] * h
      ctx.save()
      ctx.globalAlpha *= doorFade
      ctx.translate(hxR, hyR)
      ctx.transform(swingCos, 0.24 * e, 0, 1 - 0.04 * e, 2.2 * e, -6.5 * e)
      ctx.drawImage(im, sx, sy, sw, sh, dx + bx * w - hxR, dy + by * h - hyR, bw * w, bh * h)
      ctx.restore()
    }
    ctx.restore()
  }

  if (ghost) {
    ctx.globalAlpha = 0.78
    paintDoors()
  } else if (u.build) {
    ctx.globalAlpha = 0.34; paintDoors(); ctx.globalAlpha = 1
    ctx.save()
    const prog = 1 - u.build / D[1][8]
    const topY = dy + Math.min(slot.doorLBox[1], slot.doorRBox[1]) * h
    const botY = dy + Math.max(slot.doorLBox[1] + slot.doorLBox[3], slot.doorRBox[1] + slot.doorRBox[3]) * h
    const dh = Math.max(12, botY - topY)
    ctx.beginPath(); ctx.rect(dx - 4, botY - dh * prog, w + 8, dh * prog + 6); ctx.clip()
    paintDoors()
    ctx.restore()
  } else {
    paintDoors()
  }
  ctx.restore()

  if (!ghost) {
    const mh = maxHp(u)
    const barY = slot.y - slot.elevTop - 22
    if (u.h < mh * 0.45 && typeof smoke === 'function') smoke(slot.x, slot.y - slot.elevBase - 18, u.id)
    if (sel.includes(u) || u.h < mh || u.build) {
      const l = 84
      ctx.fillStyle = '#12171e'; ctx.fillRect(slot.x - l / 2 - 1, barY - 1, l + 2, 6)
      ctx.fillStyle = '#59e2a4'
      const ratio = u.build ? 1 - u.build / D[1][8] : u.h / mh
      ctx.fillRect(slot.x - l / 2, barY, l * clamp(ratio, 0, 1), 4)
    }
  }
  return true
}

function drawGreatGate(ctx, u) {
  if (u?.archSlotId) return drawArchwayGate(ctx, u, false)
  const im = mtArt.gateOpen
  if (!im?.naturalWidth || typeof MT_GATE_META === 'undefined') return false
  const stair = MT_STAIRS[0], tier = MT_WALLS[stair.wallIdx]
  const centre = mtPt((tier.rIn + tier.rOut) / 2, stair.aCenter)
  const mainGate = Math.hypot(u.x - centre.x, u.y - centre.y) < 42
  const worldAligned = !!MT_GATE_META.worldAligned
  const archCx = (MT_GATE_META.archBottomL[0] + MT_GATE_META.archBottomR[0]) * 0.5
  const archCy = (MT_GATE_META.archBottomL[1] + MT_GATE_META.archBottomR[1]) * 0.5
  let w, h, dx, dy
  if (worldAligned && mainGate) {
    // True 3D ray-cast Great Gatehouse in exact Minas Tirith world space (ZERO shear, ZERO roof gap!)
    w = MT_GATE_META.worldW
    h = MT_GATE_META.worldH
    dx = MT.x + MT_GATE_META.worldX
    dy = MT.y + MT_GATE_META.worldY
  } else {
    const threshold = mainGate ? mtPt(tier.rOut + 5, stair.aCenter) : u
    w = worldAligned ? MT_GATE_META.worldW : (mainGate ? 168 : 228)
    h = w * im.height / im.width
    dx = threshold.x - archCx * w
    dy = threshold.y - archCy * h + (mainGate ? 0 : 12)
  }

  ctx.save()
  // Soft grounded isometric shadow along the gatehouse causeway footprint
  ctx.fillStyle = 'rgba(18, 22, 14, 0.24)'
  ctx.beginPath()
  ctx.ellipse(u.x - 16, u.y + 18, w * 0.42, 30, -0.62, 0, Math.PI * 2)
  ctx.fill()
  if (sel.includes(u)) {
    ctx.strokeStyle = '#7ae2ff'; ctx.fillStyle = '#70d8ff1a'; ctx.lineWidth = 2.2
    ctx.beginPath(); ctx.ellipse(u.x - 12, u.y + 12, w * 0.48, 40, -0.62, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  }

  const paintGateBody = () => {
    if (!worldAligned && mainGate && mtArt.gateReturns.naturalWidth) {
      ctx.drawImage(mtArt.gateReturns, MT.x + 490, MT.y + 45, 275, 395)
    }
    ctx.save()
    if (!worldAligned && mainGate) {
      const threshold = mtPt(tier.rOut + 5, stair.aCenter)
      const tangent = -MT.ry / Math.tan(stair.aCenter)
      const paintedSlope = (MT_GATE_META.archBottomR[1] - MT_GATE_META.archBottomL[1]) * h /
        ((MT_GATE_META.archBottomR[0] - MT_GATE_META.archBottomL[0]) * w)
      ctx.translate(threshold.x, threshold.y)
      ctx.transform(1, tangent - paintedSlope, 0, 1, 0, 0)
      ctx.translate(-threshold.x, -threshold.y)
    }
    ctx.drawImage(im, dx, dy, w, h)
    // Draw animated twin iron-bound oak doors clipped strictly inside the stone arch!
    const open = clamp(u.gateOpen || 0, 0, 1)
    const e = open * open * (3 - 2 * open)
    if (mtArt.gateDoorL.naturalWidth && mtArt.gateDoorR.naturalWidth) {
      ctx.save()
      ctx.beginPath()
      MT_GATE_META.archPoly.forEach((pt, idx) => {
        const px = dx + pt[0] * w, py = dy + pt[1] * h
        if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py)
      })
      ctx.closePath()
      ctx.clip()

      // Swing LEFT & RIGHT iron-bound oak leaves INWARD into the shadowed vaulted tunnel around their exact stone jamb hinges!
      const swingCos = Math.max(0.05, Math.cos(e * 1.44))
      const [dlx, dly, dlw, dlh] = MT_GATE_META.doorL
      const [drx, dry, drw, drh] = MT_GATE_META.doorR
      const hxL = dx + MT_GATE_META.hingeL[0] * w, hyL = dy + MT_GATE_META.hingeL[1] * h
      const hxR = dx + MT_GATE_META.hingeR[0] * w, hyR = dy + MT_GATE_META.hingeR[1] * h
      const doorFade = 1 - 0.18 * e

      // Left leaf (pivots inward from left jamb toward upper-left tunnel wall!)
      ctx.save()
      ctx.globalAlpha *= doorFade
      ctx.translate(hxL, hyL)
      ctx.transform(swingCos, -0.38 * e, 0, 1 - 0.04 * e, -2.5 * e, -5.5 * e)
      ctx.drawImage(mtArt.gateDoorL, dx + dlx * w - hxL, dy + dly * h - hyL, dlw * w, dlh * h)
      ctx.restore()

      // Right leaf (pivots inward from right jamb toward upper-left tunnel wall!)
      ctx.save()
      ctx.globalAlpha *= doorFade
      ctx.translate(hxR, hyR)
      ctx.transform(swingCos, 0.22 * e, 0, 1 - 0.04 * e, -2.5 * e, -5.5 * e)
      ctx.drawImage(mtArt.gateDoorR, dx + drx * w - hxR, dy + dry * h - hyR, drw * w, drh * h)
      ctx.restore()

      ctx.restore()
    }
    ctx.restore()
  }

  if (u.build) {
    ctx.globalAlpha = 0.36; paintGateBody(); ctx.globalAlpha = 1
    ctx.save()
    const prog = 1 - u.build / D[1][8]
    ctx.beginPath(); ctx.rect(dx - 4, dy + h * (1 - prog), w + 8, h + 8); ctx.clip()
    paintGateBody()
    ctx.restore()
  } else {
    paintGateBody()
  }
  ctx.restore()

  // Smoke when heavily damaged & crisp HP bar above twin gatehouse towers
  const mh = maxHp(u)
  if (u.h < mh * 0.45 && typeof smoke === 'function') smoke(u.x, dy + h * 0.48, u.id)
  if (sel.includes(u) || u.h < mh || u.build) {
    const l = 112, barY = dy + 32
    ctx.fillStyle = '#12171e'; ctx.fillRect(u.x - l / 2 - 1, barY - 1, l + 2, 6)
    ctx.fillStyle = '#59e2a4'
    const ratio = u.build ? 1 - u.build / D[1][8] : u.h / mh
    ctx.fillRect(u.x - l / 2, barY, l * clamp(ratio, 0, 1), 4)
  }
  return true
}

// ---- SEAMLESSLY WALL-INTEGRATED ROUND GONDOR WATCHTOWER RENDERER (ALL 3 TIERS, ZERO FLOATING DRUMS!) ----
function drawWallWatchtower(ctx, u) {
  if (!u || !u.wallTowerSlotId) return false
  const ts = towerSlotById(u.wallTowerSlotId); if (!ts) return false
  const im = ts.dark ? mtArt.wtBlack : mtArt.wtWhite
  if (!im?.naturalWidth) return false
  const tier = MT_WALLS[ts.wallIdx]
  // wt_wall_white.png is 240x584 (2.0 sprite px / world px -> drawn at w=120 world px):
  //   srcY   0..272 (136 world px): round watchtower spire, parapet, hoarding & upper shaft
  //   srcY 272..442 ( 85 world px): circular bastion drum top rim, machicolations & 3 arrow slits
  //   srcY 442..508 ( 33 world px): plain lower ashlar plinth band (9-slice adaptive height!)
  //   srcY 508..584 ( 38 world px): curved elliptical drum foot (ry = 26.8 world px)
  const w = 120
  const sY = im.naturalHeight / 584
  const yTopPx = 272 * sY, yMidPx = 442 * sY, yBotPx = 508 * sY, imH = im.naturalHeight, imW = im.naturalWidth

  // Lock circular bastion drum top rim FLUSH to exact curved wall parapet height (ts.elevTop)!
  const corniceY = ts.y - ts.elevTop
  const dx = ts.x - w * 0.5
  const dy = corniceY - 136

  // Ground the cylindrical drum base ALL THE WAY DOWN to the wall's exact ground/terrace foot curve!
  const isOuter = Math.sin(ts.a) >= -0.20
  let footCenterY
  if (isOuter) {
    const da = 38 / tier.rOut
    const ywLo = mtPt(tier.rOut, ts.a + da).y - ts.eBot
    const ywHi = mtPt(tier.rOut, ts.a - da).y - ts.eBot
    const yFront = mtPt(tier.rOut + 8, ts.a).y - ts.eBot
    footCenterY = Math.max(yFront, Math.max(ywLo, ywHi) - 2)
  } else {
    // Inner north-facing walls rest cleanly on the paved inner city terrace deck (elevBase)
    footCenterY = ts.y - ts.elevBase + 4
  }
  const drumH = Math.max(54, footCenterY - corniceY)
  const totalBottom = footCenterY + 38

  ctx.save()
  if (sel.includes(u)) {
    ctx.strokeStyle = '#7ae2ff'; ctx.fillStyle = '#70d8ff1c'; ctx.lineWidth = 2.0
    ctx.beginPath(); ctx.ellipse(ts.x, footCenterY + 8, 46, 23, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  }

  function paintTower() {
    ctx.save()
    // 1. Grounded elliptical contact shadow seated ONLY on the ground/terrace beneath the drum foot!
    ctx.fillStyle = 'rgba(18, 22, 28, 0.24)'
    ctx.beginPath(); ctx.ellipse(ts.x - 6, footCenterY + 10, 48, 24, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = 'rgba(14, 18, 24, 0.22)'
    ctx.beginPath(); ctx.ellipse(ts.x - 4, footCenterY + 9, 34, 17, 0, 0, Math.PI * 2); ctx.fill()

    // 2. Seamless 9-slice vertical draw of our unified round watchtower + grounded circular bastion drum!
    if (drumH >= 96) {
      const midH = drumH - 85
      // Upper round watchtower + drum rim + machicolations + 3 arrow slits (100% unstretched!)
      ctx.drawImage(im, 0, 0, imW, yMidPx, dx, dy, w, 221)
      // Lower plain ashlar plinth courses cleanly filling to exact wall ground level!
      ctx.drawImage(im, 0, yMidPx, imW, yBotPx - yMidPx, dx, corniceY + 85 - 0.5, w, midH + 1.0)
      // Curved elliptical stone drum foot seated flush at footCenterY!
      ctx.drawImage(im, 0, yBotPx, imW, imH - yBotPx, dx, footCenterY - 0.5, w, 38.5)
    } else {
      // Compact inner north-terrace bastion (rests cleanly on terrace flagstones)
      ctx.drawImage(im, 0, 0, imW, yTopPx, dx, dy, w, 136)
      ctx.drawImage(im, 0, yTopPx, imW, yBotPx - yTopPx, dx, corniceY - 0.5, w, drumH + 1.0)
      ctx.drawImage(im, 0, yBotPx, imW, imH - yBotPx, dx, footCenterY - 0.5, w, 38.5)
    }
    ctx.restore()
  }

  if (u.build) {
    ctx.globalAlpha = .36; paintTower(); ctx.globalAlpha = 1
    const prog = 1 - u.build / D[2][8]
    ctx.beginPath(); ctx.rect(ts.x - 66, totalBottom - (totalBottom - dy) * prog, 132, (totalBottom - dy) * prog + 2); ctx.clip()
  }
  paintTower()
  ctx.restore()

  const mh = maxHp(u)
  if (u.h < mh * 0.45 && typeof smoke === 'function') smoke(ts.x, dy + 110, u.id)
  if (sel.includes(u) || u.h < mh || u.build) {
    const l = 58, barY = dy - 8
    ctx.fillStyle = '#12171e'; ctx.fillRect(ts.x - l / 2 - 1, barY - 1, l + 2, 6)
    ctx.fillStyle = '#59e2a4'
    const ratio = u.build ? 1 - u.build / D[2][8] : u.h / mh
    ctx.fillRect(ts.x - l / 2, barY, l * clamp(ratio, 0, 1), 4)
  }
  return true
}

// Draw stone plinth collar (no longer needed for wall-integrated Watchtowers — kept as no-op for compatibility)
function drawWallTowerPlinth() {}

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

  // B) Placing a Gondor Watchtower (mode === '2'): glow ALL 11 open Wall-Embedded Watchtower Sockets!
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

  // B2) Placing a Great Gate / Archway Gate (mode === '1'): pulse ALL 3 Stairway Archway Gate Sockets!
  if (mode === '1') {
    for (const sl of MT_ARCH_SLOTS) {
      if (archGateUnitOnSlot(sl.id)) continue
      const ok = isArchActive(sl)
      const by = sl.y - sl.elevBase - 12
      c.save()
      c.strokeStyle = ok ? `rgba(92, 245, 168, ${0.65 + 0.35 * pulse})` : 'rgba(255, 178, 76, 0.72)'
      c.fillStyle = ok ? 'rgba(84, 240, 162, 0.24)' : 'rgba(255, 160, 62, 0.14)'
      c.lineWidth = 3 / Math.max(0.7, s)
      c.beginPath(); c.ellipse(sl.x, by, 44, 24, 0, 0, Math.PI * 2); c.fill(); c.stroke()
      c.translate(sl.x, by - 38); c.scale(1 / s, 1 / s)
      c.font = 'bold 11px Arial'; c.textAlign = 'center'
      const lbl = ok ? 'Archway Gate (Lv' + sl.lvl + ')' : 'Build Flanking Lv' + sl.lvl + ' Walls First'
      c.fillStyle = '#0d1620dd'; c.fillRect(-82, -10, 164, 19)
      c.fillStyle = ok ? '#8ef5be' : '#ffc278'; c.fillText(lbl, 0, 3)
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

  // D) Selected wall-capable troops (Gondor Soldiers, Pikemen, Archers & Heroes, or Mordor troops on walls):
  // subtly shimmer walkable wide wall battlements & arched bridges!
  if (!mode && typeof WALL_WALKABLE !== 'undefined' && sel.some(u => WALL_WALKABLE.has(u.k) && isOwned(u, activeSide) && (activeSide === 'gondor' || u.mountedWallId || inMinasTirithCity(u)))) {
    for (const u of units) {
      if (u.k !== 37 || u.build || u.h <= 0) continue
      const sl = wallSlotById(u.wallSlotId); if (!sl) continue
      c.save()
      c.strokeStyle = `rgba(128, 228, 255, ${0.22 + 0.16 * pulse})`
      c.lineWidth = 4 / Math.max(0.8, s)
      c.setLineDash([7 / s, 7 / s])
      c.beginPath()
      for (let i = 0; i <= 10; i++) {
        const a = sl.a0 + (sl.a1 - sl.a0) * (i / 10), p = mtPt(sl.rWall - 5, a)
        if (i === 0) c.moveTo(p.x, p.y - sl.elevTop); else c.lineTo(p.x, p.y - sl.elevTop)
      }
      c.stroke(); c.setLineDash([]); c.restore()
    }
    // Also shimmer active gently-arched stairway bridges so players see Archers & Heroes can march right across!
    for (const ar of MT_ARCH_SLOTS) {
      if (!isArchActive(ar)) continue
      c.save()
      c.strokeStyle = `rgba(154, 248, 210, ${0.28 + 0.22 * pulse})`
      c.lineWidth = 4.2 / Math.max(0.8, s)
      c.setLineDash([7 / s, 6 / s])
      c.beginPath()
      for (let i = 0; i <= 12; i++) {
        const a = ar.a0 + (ar.a1 - ar.a0) * (i / 12), p = mtPt(ar.rWall - 5, a)
        const py = p.y - (ar.elevTop + mtArchBridgeRise(ar, a))
        if (i === 0) c.moveTo(p.x, py); else c.lineTo(p.x, py)
      }
      c.stroke(); c.setLineDash([]); c.restore()
    }
  }
}

function pickCityPoint(raw) {
  if (!raw || Math.abs(raw.x - MT.x) > 960 || Math.abs(raw.y - MT.y) > 980) return raw
  const p4 = { x: raw.x, y: raw.y + 276 }
  if (mtLevelAt(p4) === 4 && (isOnProwDeck(p4) || mtPolar(p4).r <= 182)) return p4
  const p3 = { x: raw.x, y: raw.y + 194 }, pol3 = mtPolar(p3)
  if (pol3.r >= 198 && pol3.r <= 368 && !mtIsMountainBack(pol3.a, pol3.r) && !isInProwCliffWall(p3)) return p3
  const p2 = { x: raw.x, y: raw.y + 118 }, pol2 = mtPolar(p2)
  if (pol2.r >= 370 && pol2.r <= 556 && !mtIsMountainBack(pol2.a, pol2.r) && !isInProwCliffWall(p2)) return p2
  const p1 = { x: raw.x, y: raw.y + 38 }, pol1 = mtPolar(p1)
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

function drawMinasTirithBase(ctx = c, vr = (typeof viewRect !== 'undefined' ? viewRect : null), pxScale = (typeof _paintScale !== 'undefined' ? _paintScale : 1)) {
  if (!mtArt.base.naturalWidth) return
  const wx = MT.x - MT_OX, wy = MT.y - MT_OY
  const src = typeof getMipLevel === 'function' ? getMipLevel(mtArt.base, MT_BW * pxScale, MT_BH * pxScale) : mtArt.base
  if (vr) {
    const ix0 = Math.max(wx, vr.x0), iy0 = Math.max(wy, vr.y0)
    const ix1 = Math.min(wx + MT_BW, vr.x1), iy1 = Math.min(wy + MT_BH, vr.y1)
    if (ix1 <= ix0 || iy1 <= iy0) return
    const sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height
    ctx.drawImage(src, (ix0 - wx) / MT_BW * sw, (iy0 - wy) / MT_BH * sh, (ix1 - ix0) / MT_BW * sw, (iy1 - iy0) / MT_BH * sh, ix0, iy0, ix1 - ix0, iy1 - iy0)
  } else {
    ctx.drawImage(src, wx, wy, MT_BW, MT_BH)
  }
}
function drawMinasTirithProw() {
  if (!mtArt.prow.naturalWidth) return
  const pm = typeof MT_PROW_META !== 'undefined' ? MT_PROW_META : { wx: -MT_OX, wy: -MT_OY, ww: MT_BW, wh: MT_BH }
  const wx = MT.x + pm.wx, wy = MT.y + pm.wy, ww = pm.ww, wh = pm.wh
  const vr = typeof viewRect !== 'undefined' ? viewRect : null
  if (vr && (wx + ww < vr.x0 || wx > vr.x1 || wy + wh < vr.y0 || wy > vr.y1)) return
  const pxScale = typeof _paintScale !== 'undefined' ? _paintScale : 1
  const src = typeof getMipLevel === 'function' ? getMipLevel(mtArt.prow, ww * pxScale, wh * pxScale) : mtArt.prow
  if (vr) {
    const ix0 = Math.max(wx, vr.x0), iy0 = Math.max(wy, vr.y0)
    const ix1 = Math.min(wx + ww, vr.x1), iy1 = Math.min(wy + wh, vr.y1)
    if (ix1 <= ix0 || iy1 <= iy0) return
    const sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height
    c.drawImage(src, (ix0 - wx) / ww * sw, (iy0 - wy) / wh * sh, (ix1 - ix0) / ww * sw, (iy1 - iy0) / wh * sh, ix0, iy0, ix1 - ix0, iy1 - iy0)
  } else {
    c.drawImage(src, wx, wy, ww, wh)
  }
}
function drawWhiteTreeOfGondor() {
  if (!mtArt.whiteTree.naturalWidth) return
  const al = 194, elev = 277.2
  const wx = MT.x + Math.cos(MT.prowAng) * al
  const wy = MT.y + Math.sin(MT.prowAng) * al * MT.ry
  const sy = wy - elev
  const h = 104, w = h * (mtArt.whiteTree.naturalWidth / mtArt.whiteTree.naturalHeight)
  const burning = typeof whiteTreeFire !== 'undefined' && whiteTreeFire?.active && whiteTreeFire.intensity > 0.02
  const inten = burning ? whiteTreeFire.intensity : 0
  c.save()
  // Soft dappled ESE cast shadow across the fountain water, marble cross & courtyard grass
  c.fillStyle = 'rgba(18, 26, 30, 0.30)'
  c.beginPath()
  c.ellipse(wx + 19, sy + 6, 32, 13.5, 0.22, 0, Math.PI * 2)
  c.fill()
  c.fillStyle = 'rgba(14, 20, 22, 0.36)'
  c.beginPath()
  c.ellipse(wx + 3, sy + 2.5, 12.5, 6, 0, 0, Math.PI * 2)
  c.fill()
  // Warm firelight reflection illuminating the Fountain water, grass & white marble circle when burning!
  if (burning && typeof drawCachedGlow === 'function') {
    const gPulse = (0.84 + 0.16 * Math.sin(t * 14 + 0.7)) * inten
    c.save()
    c.globalCompositeOperation = 'lighter'
    c.globalAlpha = 0.42 * gPulse
    drawCachedGlow(c, wx, sy + 2, 74 * (0.7 + 0.3 * gPulse), '#ff5a10', '#ffe694')
    c.restore()
  }
  // Grounded White Tree of Gondor rising cleanly out of the central planter island (roots sit at sy + 8)
  paintSprite(c, mtArt.whiteTree, wx - w * 0.5, sy - h + 9, w, h)
  // Animated roaring flames engulfing the White Tree's white boughs & canopy when Minas Tirith burns!
  if (burning && typeof getVfxSprites === 'function') {
    const vfx = getVfxSprites()
    const pulse = (0.86 + 0.14 * Math.sin(t * 16.5)) * inten
    // Subtle dark-charred ember shading along the burning trunk & lower boughs
    if (typeof drawCachedGlow === 'function') {
      c.save()
      c.globalCompositeOperation = 'source-over'
      c.globalAlpha = 0.32 * inten
      drawCachedGlow(c, wx, sy - h * 0.48, w * 0.50, '#20100a', '#1a0c08')
      c.restore()
    }

    c.save()
    c.globalCompositeOperation = 'lighter'
    // Bright incandescent fiery crown aura
    if (typeof drawCachedGlow === 'function') {
      c.globalAlpha = 0.68 * pulse
      drawCachedGlow(c, wx, sy - h * 0.54, h * 0.72 * (0.75 + 0.25 * pulse), '#ff520e', '#fff4b8')
    }
    // 9 organic animated flames licking up the gnarled trunk, spreading limbs & crowning boughs!
    const tongues = [
      [-0.04, 0.24, 0.44, 0.28],
      [ 0.06, 0.30, 0.48, 0.30],
      [-0.26, 0.46, 0.52, 0.32],
      [ 0.24, 0.44, 0.50, 0.31],
      [-0.14, 0.58, 0.60, 0.36],
      [ 0.14, 0.56, 0.58, 0.35],
      [ 0.00, 0.64, 0.68, 0.38],
      [-0.32, 0.62, 0.46, 0.28],
      [ 0.30, 0.60, 0.45, 0.28]
    ]
    for (let i = 0; i < tongues.length; i++) {
      const [oxf, oyf, lenF, widF] = tongues[i]
      const sway = Math.sin(t * (10.5 + (i % 4) * 2.6) + i * 1.85)
      const fx = wx + oxf * w + sway * 3.2
      const fy = sy - oyf * h
      const flLen = h * lenF * (0.84 + 0.22 * Math.abs(sway)) * (0.55 + 0.45 * inten)
      const flWid = w * widF * (0.82 + 0.18 * Math.cos(t * 13 + i)) * (0.60 + 0.40 * inten)
      c.save()
      c.translate(fx, fy)
      c.rotate(-Math.PI * 0.5 - 0.12 + sway * 0.18)
      c.globalAlpha = (0.78 + 0.14 * Math.cos(t * 19 + i)) * inten
      c.drawImage(vfx.flame, -flLen * 0.16, -flWid * 0.5, flLen, flWid)
      c.restore()
    }
    c.restore()
  }
  c.restore()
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
