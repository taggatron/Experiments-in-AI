// High-Resolution Expanded Multi-Level Playable Minas Tirith (7200x4000 Pelennor Fields):
// - Bigger 4-tier Minas Tirith (Outer Black Wall r=760, Level 2 r=550, Level 3 r=365, Summit r=192)
// - 15 Buildable & Destructible Curved Rampart Wall Segments surrounding Levels 1, 2 & 3!
// - Archer Wall-Mounting Battlement Slots (3-4 archers per wall segment with elevation range & parapet cover!)
// - 8 Dedicated Stone Wall Trebuchet Bastion Pads across Levels 1, 2 & 3 (unlocked by Siege Workshop!)
// - Carved Traversable Grand Stairways, Jutting Craggy Rock Prow Pier & Osgiliath Ruins on Distant River Anduin!
const MT = { x: 2220, y: 1260, ry: 0.72, prowAng: 0.56 }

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
// Each segment curves cleanly along its tier rim between the Mountain flanks, Great Gate, Stairways & Jutting Prow.
// Level 1 Outer Black Wall segments physically seal breaches against Mordor ground forces;
// ALL Level 1, 2 & 3 wall segments provide elevated Archer Battlement Walkways & Wall Trebuchet Bastion Pads!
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
    // Nudge archer slot cleanly clear if this wall segment carries a Trebuchet bastion right on top!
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

function wallSlotById(id) { return MT_WALL_SLOTS.find(s => s.id === id) || null }
function trebSlotById(id) { return MT_TREB_SLOTS.find(s => s.id === id) || null }

// Live lookup: active standing wall unit (k=37) occupying a wall slot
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
function wallArchersOn(wallUnit) {
  if (!wallUnit || typeof units === 'undefined') return []
  return units.filter(u => u.h > 0 && u.mountedWallId === wallUnit.id)
}

// Find nearest open wall slot for building a City Wall (k=37)
function nearestWallSlot(p, maxDist = 210, onlyFree = true) {
  let best = null, bd = maxDist
  for (const sl of MT_WALL_SLOTS) {
    if (onlyFree && wallUnitOnSlot(sl.id)) continue
    // Compare distance against closest point along the curved wall arc (not just midpoint!)
    const pol = mtPolar(p)
    const ca = clamp(pol.a, sl.a0, sl.a1)
    const cp = mtPt(sl.rWall, ca)
    const d = Math.hypot(p.x - cp.x, p.y - cp.y)
    if (d < bd) { bd = d; best = sl }
  }
  return best
}

// Find nearest Wall Trebuchet Bastion Space (for placing Wall Trebuchet k=38)
function nearestTrebSlot(p, maxDist = 175) {
  let best = null, bd = maxDist
  for (const ts of MT_TREB_SLOTS) {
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
  // Block BOTH sheer rock cliff sides AND the sheer vertical front cliff nose of the Jutting Prow!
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
  if (isOnProwDeck(p)) return 4
  const { r } = mtPolar(p)
  if (r <= 188) return 4
  if (r <= 358) return 3
  if (r <= 542) return 2
  if (r <= 748) return 1
  return 0
}
function mtElevationAt(p) {
  // Mounted archers & wall trebuchets sit visibly elevated ON TOP OF the stone wall battlements!
  if (p?.mountedWallId) {
    const w = typeof units !== 'undefined' && units.find(v => v.id === p.mountedWallId && v.h > 0)
    const sl = w && wallSlotById(w.wallSlotId)
    if (sl) return sl.elevTop
  }
  if (p?.k === 38 && p.trebSlotId) {
    const ts = trebSlotById(p.trebSlotId)
    if (ts) return ts.elev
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
  // Mounted archers on Minas Tirith walls get massive parapet height range bonus!
  if (u.mountedWallId) {
    const lv = mtLevelAt(u)
    return lv === 3 ? 210 : lv === 2 ? 165 : 120
  }
  // Wall Trebuchets gain dramatic artillery altitude range per wall level!
  if (u.k === 38) {
    const lv = u.trebLvl || mtLevelAt(u)
    return lv === 3 ? 185 : lv === 2 ? 120 : 60
  }
  const lvl = mtLevelAt(u)
  return lvl === 4 ? 135 : lvl === 3 ? 105 : lvl === 2 ? 60 : lvl === 1 ? 22 : 0
}

// Level 1 Outer Black Wall segments physically block ground movement ONLY while standing;
// unbuilt or breached Level 1 wall arcs become passable rubble slopes until Gondor builds/repairs the wall!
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
        // Check if this outer-ring point lies inside one of the 6 buildable Level 1 wall slots:
        const sl = MT_WALL_SLOTS.find(s => s.wallIdx === 0 && a >= s.a0 - 0.03 && a <= s.a1 + 0.03)
        if (sl) return isWallSlotBuilt(sl.id) // Standing wall blocks Mordor; unbuilt/destroyed = passable breach!
      }
      return true
    }
  }
  return false
}

function mtValidBuildSpot(p, k) {
  // Buildable City Wall (37) snaps exclusively to an open Level 1 / 2 / 3 wall segment arc!
  if (k === 37) return !!nearestWallSlot(p, 190, true)
  // Wall Trebuchet (38) requires Siege Workshop (6) AND snaps exclusively to an empty bastion on a BUILT wall!
  if (k === 38) {
    if (typeof hasGoodBuilding === 'function' && !hasGoodBuilding(6)) return false
    const ts = nearestTrebSlot(p, 175)
    return !!(ts && isWallSlotBuilt(ts.wallSlotId) && !trebUnitOnSlot(ts.id))
  }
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

// Curated unobstructed build plazas across the expanded Levels 1, 2 & 3 of Minas Tirith!
const MT_CITY_SLOTS = [
  // Level 1 (Lower Ward — spacious r=640 ring!)
  { lvl: 1, r: 642, a: 1.48 },
  { lvl: 1, r: 642, a: 1.98 },
  { lvl: 1, r: 644, a: 2.84 },
  { lvl: 1, r: 644, a: -0.50 },
  { lvl: 1, r: 644, a: 0.14 },
  { lvl: 1, r: 644, a: 0.98 },
  { lvl: 1, r: 644, a: 3.42 },
  // Level 2 (Garrison Ward — spacious r=452 ring!)
  { lvl: 2, r: 452, a: 1.24 },
  { lvl: 2, r: 452, a: 1.82 },
  { lvl: 2, r: 452, a: 2.86 },
  { lvl: 2, r: 452, a: -0.56 },
  { lvl: 2, r: 452, a: 0.12 },
  // Level 3 (High Ward — spacious r=274 ring!)
  { lvl: 3, r: 274, a: 2.74 },
  { lvl: 3, r: 274, a: 1.42 },
  { lvl: 3, r: 274, a: -0.10 },
  { lvl: 3, r: 274, a: 3.36 }
].map(s => ({ ...s, ...mtPt(s.r, s.a) }))

// ---- OSGILIATH RUINS LANDMARKS ON EXACT WEST & EAST BANKS OF THE DISTANT RIVER ANDUIN (7200x4000) ----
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
    // WEST BANK (Pelennor side — framing Sauron's distant Osgiliath barge landings!)
    { kind: 'dome',   x: rx(1790) - rw(1790) - 245, y: 1790, w: 225, flip: false },
    { kind: 'bridge', x: rx(1985) - rw(1985) + 15,  y: 1985, w: 245, flip: false },
    { kind: 'arch',   x: rx(2515) - rw(2515) - 185, y: 2515, w: 195, flip: false },
    { kind: 'tower',  x: rx(3045) - rw(3045) - 215, y: 3045, w: 185, flip: false },
    { kind: 'arch',   x: rx(1365) - rw(1365) - 190, y: 1365, w: 180, flip: true  },
    // EAST BANK (Mordor staging shore across the River Anduin!)
    { kind: 'bridge', x: rx(2060) + rw(2060) - 10,  y: 2060, w: 245, flip: true  },
    { kind: 'tower',  x: rx(2445) + rw(2445) + 185, y: 2445, w: 195, flip: true  },
    { kind: 'dome',   x: rx(2925) + rw(2925) + 210, y: 2925, w: 225, flip: true  },
    { kind: 'tower',  x: rx(1445) + rw(1445) + 190, y: 1445, w: 185, flip: false }
  ]
}
let OSGILIATH_RUINS = []
window.addEventListener('DOMContentLoaded', () => { OSGILIATH_RUINS = buildOsgiliathRuins() })

// ---- HIGH-RESOLUTION PHOTOREALISTIC STONE-TEXTURED MINAS TIRITH RENDERER ----
let mtLayers = null
let mtMarblePat = null

function makeMarblePattern(baseR, baseG, baseB, variance) {
  const p = document.createElement('canvas'); p.width = p.height = 128
  const pg = p.getContext('2d')
  const imgD = pg.createImageData(128, 128), d = imgD.data
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const n1 = Math.sin(x * .14 + Math.cos(y * .11) * 2.1) * .5 + Math.cos(y * .17 + Math.sin(x * .13) * 1.8) * .5
      const n2 = Math.sin(x * .52 + y * .47) * .35 + Math.sin((x * 13 + y * 29) * .73) * .25
      const delta = (n1 * .65 + n2 * .35) * variance
      const i = (y * 128 + x) * 4
      d[i] = clamp(baseR + delta, 0, 255)
      d[i + 1] = clamp(baseG + delta * .96, 0, 255)
      d[i + 2] = clamp(baseB + delta * .88, 0, 255)
      d[i + 3] = 255
    }
  }
  pg.putImageData(imgD, 0, 0)
  return p
}

function buildMinasTirithLayers() {
  if (mtLayers) return mtLayers
  const BW = 2100, BH = 1780
  const ox = BW / 2, oy = BH / 2 + 165

  function makeLayer() {
    const cv = document.createElement('canvas'); cv.width = BW; cv.height = BH
    return { cv, g: cv.getContext('2d') }
  }
  const baseL = makeLayer(), g = baseL.g
  const prowL = makeLayer(), pg = prowL.g
  const marbleTex = g.createPattern(makeMarblePattern(222, 217, 204, 18), 'repeat')
  mtMarblePat = marbleTex
  const rockTex = pg.createPattern(makeMarblePattern(122, 124, 126, 30), 'repeat')

  function lp(r, a, elev = 0) {
    return { x: ox + Math.cos(a) * r, y: oy + Math.sin(a) * r * MT.ry - elev }
  }

  // 0. Soft sculpted Mount Mindolluin rear rock buttress seamlessly anchoring the larger Minas Tirith!
  g.save()
  const mtnG = g.createRadialGradient(ox, oy - 445, 50, ox, oy - 380, 580)
  mtnG.addColorStop(0, 'rgba(92,94,96,0.90)')
  mtnG.addColorStop(0.55, 'rgba(72,74,72,0.62)')
  mtnG.addColorStop(1, 'rgba(68,72,56,0.0)')
  g.fillStyle = mtnG
  g.beginPath(); g.ellipse(ox, oy - 415, 700, 330, 0, Math.PI, Math.PI * 2); g.lineTo(ox + 700, oy - 195); g.lineTo(ox - 700, oy - 195); g.closePath(); g.fill()
  for (let i = 0; i < 16; i++) {
    const a = -2.32 + i * 0.095
    const topP = lp(310 + (i % 3) * 52, a, 175 + Math.sin(i * 1.4) * 38)
    const midP = lp(580 + (i % 2) * 42, a + .04, 62 + (i % 3) * 18)
    const botP = lp(750, a - .02, 14)
    g.fillStyle = i % 2 ? 'rgba(186,188,190,0.34)' : 'rgba(54,58,64,0.38)'
    g.beginPath(); g.moveTo(topP.x, topP.y); g.lineTo(midP.x, midP.y); g.lineTo(botP.x, botP.y); g.closePath(); g.fill()
  }
  g.restore()

  function drawTierFoundation(rOuter, rInner, elevTop, elevBot, isBlackBase, wallIdx) {
    const steps = 200
    const aStart = -0.88, aEnd = Math.PI + 0.74

    // 1. Soft ambient drop shadow cast below tier
    g.save()
    g.beginPath()
    for (let i = 0; i <= steps; i++) {
      const a = aStart + (aEnd - aStart) * (i / steps), p = lp(rOuter + 28, a, elevBot)
      if (i === 0) g.moveTo(p.x + 16, p.y + 14); else g.lineTo(p.x + 16, p.y + 14)
    }
    for (let i = steps; i >= 0; i--) {
      const a = aStart + (aEnd - aStart) * (i / steps), p = lp(Math.max(20, rInner), a, elevBot)
      g.lineTo(p.x, p.y)
    }
    g.closePath(); g.fillStyle = 'rgba(16, 20, 15, 0.36)'; g.fill(); g.restore()

    // 2. Curved vertical ashlar retaining cliff wall face (extruded down from elevTop to elevBot)
    g.save()
    for (let i = 0; i < steps; i++) {
      const a0 = aStart + (aEnd - aStart) * (i / steps), a1 = aStart + (aEnd - aStart) * ((i + 1) / steps)
      const aMid = (a0 + a1) * .5
      if (wallIdx === 0 && Math.abs(angDiff(aMid, 0.56)) < 0.12) continue
      const t0 = lp(rOuter, a0, elevTop), t1 = lp(rOuter, a1, elevTop)
      const b0 = lp(rOuter, a0, elevBot), b1 = lp(rOuter, a1, elevBot)
      const sun = 0.5 + 0.5 * Math.cos(aMid - 2.35)
      const wobble = Math.sin(i * 4.7) * 5
      let col
      if (isBlackBase) {
        const v = Math.round(32 + sun * 34 + wobble * .4)
        col = `rgb(${v},${v + 4},${v + 12})`
      } else {
        const rC = Math.round(162 + sun * 70 + wobble)
        const gC = Math.round(158 + sun * 68 + wobble)
        const bC = Math.round(148 + sun * 62 + wobble)
        col = `rgb(${rC},${gC},${bC})`
      }
      g.fillStyle = col
      g.beginPath(); g.moveTo(t0.x, t0.y); g.lineTo(t1.x, t1.y); g.lineTo(b1.x, b1.y); g.lineTo(b0.x, b0.y); g.closePath(); g.fill()

      if (i % 4 === 0) {
        g.strokeStyle = isBlackBase ? 'rgba(12,14,20,0.65)' : 'rgba(84,82,74,0.36)'
        g.lineWidth = 2.2
        g.beginPath(); g.moveTo(t0.x, t0.y); g.lineTo(b0.x, b0.y); g.stroke()
      }
      for (const frac of [.33, .67]) {
        g.strokeStyle = isBlackBase ? 'rgba(85,95,112,0.22)' : 'rgba(98,94,84,0.22)'
        g.lineWidth = 1
        g.beginPath()
        g.moveTo(t0.x + (b0.x - t0.x) * frac, t0.y + (b0.y - t0.y) * frac)
        g.lineTo(t1.x + (b1.x - t1.x) * frac, t1.y + (b1.y - t1.y) * frac)
        g.stroke()
      }
    }
    g.restore()

    // 3. Textured weathered ivory-marble paved terrace deck!
    g.save()
    g.beginPath()
    for (let i = 0; i <= steps; i++) {
      const a = aStart + (aEnd - aStart) * (i / steps), p = lp(rOuter - 3, a, elevTop)
      if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y)
    }
    for (let i = steps; i >= 0; i--) {
      const a = aStart + (aEnd - aStart) * (i / steps), p = lp(Math.max(0, rInner), a, elevTop)
      g.lineTo(p.x, p.y)
    }
    g.closePath()
    g.fillStyle = marbleTex; g.fill()
    const shadeG = g.createLinearGradient(ox - rOuter, oy - rOuter * .7 - elevTop, ox + rOuter, oy + rOuter * .7 - elevTop)
    shadeG.addColorStop(0, 'rgba(255,250,234,0.28)')
    shadeG.addColorStop(0.55, 'rgba(218,210,192,0.08)')
    shadeG.addColorStop(1, 'rgba(94,88,76,0.26)')
    g.fillStyle = shadeG; g.fill()

    g.clip()
    if (rInner > 0) {
      g.strokeStyle = 'rgba(42, 40, 34, 0.28)'; g.lineWidth = 18
      g.beginPath(); g.ellipse(ox, oy - elevTop, rInner + 9, (rInner + 9) * MT.ry, 0, aStart, aEnd); g.stroke()
    }
    g.strokeStyle = 'rgba(96, 90, 78, 0.22)'; g.lineWidth = 1.1
    for (let rr = rInner + 24; rr < rOuter - 8; rr += 28) {
      g.beginPath(); g.ellipse(ox, oy - elevTop, rr, rr * MT.ry, 0, aStart, aEnd); g.stroke()
    }
    for (let a = aStart; a <= aEnd; a += 0.115) {
      const p0 = lp(rInner, a, elevTop), p1 = lp(rOuter, a, elevTop)
      g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke()
    }
    g.restore()

    // 4. Low stone terrace curb edge (built City Wall segments rise +30px above this rim with full battlements!)
    g.save()
    for (let i = 0; i < steps; i++) {
      const a0 = aStart + (aEnd - aStart) * (i / steps), a1 = aStart + (aEnd - aStart) * ((i + 1) / steps), aMid = (a0 + a1) * .5
      if (wallIdx === 0 && Math.abs(angDiff(aMid, 0.56)) < 0.12) continue
      if (MT_STAIRS.some(st => st.wallIdx === wallIdx && Math.abs(angDiff(aMid, st.aCenter)) < st.halfSpan * .92)) continue
      const p0 = lp(rOuter, a0, elevTop), p1 = lp(rOuter, a1, elevTop)
      g.strokeStyle = wallIdx === 3 ? '#f4f0e4' : isBlackBase ? '#8c887e' : '#c8c2b2'
      g.lineWidth = wallIdx === 3 ? 6.5 : 4.2
      g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke()
      if (wallIdx === 3 && i % 2 === 0) {
        g.fillStyle = '#faf6ec'; g.strokeStyle = '#625d52'; g.lineWidth = 1
        g.fillRect(p0.x - 3.5, p0.y - 7.5, 7, 7); g.strokeRect(p0.x - 3.5, p0.y - 7.5, 7, 7)
      }
    }
    g.restore()

    // 5. Shaded 3D cylindrical Gondorian marble corner spires at stairways & summit!
    const spireAngles = wallIdx === 3
      ? [-0.55, 0.05, 1.05, 1.85, 2.85, 3.45]
      : MT_STAIRS.filter(st => st.wallIdx === wallIdx).flatMap(st => [st.aCenter - st.halfSpan - 0.02, st.aCenter + st.halfSpan + 0.02])
    for (const a of spireAngles) {
      if (wallIdx === 0 && Math.abs(angDiff(a, 0.56)) < 0.18) continue
      if (Math.abs(angDiff(a, MT.prowAng)) < 0.14 && wallIdx > 0) continue
      const p = lp(rOuter - 2, a, elevTop), tw = 20, th = 34
      const drumG = g.createLinearGradient(p.x - tw / 2, 0, p.x + tw / 2, 0)
      drumG.addColorStop(0, '#f8f5ec'); drumG.addColorStop(.45, '#dfd9ca'); drumG.addColorStop(1, '#8c887d')
      g.fillStyle = drumG; g.strokeStyle = '#4f4c44'; g.lineWidth = 1.2
      g.fillRect(p.x - tw / 2, p.y - th, tw, th + 6); g.strokeRect(p.x - tw / 2, p.y - th, tw, th + 6)
      g.fillStyle = '#252628'; g.fillRect(p.x - 1.5, p.y - th + 10, 3, 9)
      g.fillStyle = '#ede8da'; g.fillRect(p.x - tw * .58, p.y - th - 2, tw * 1.16, 4)
      const roofG = g.createLinearGradient(p.x - tw * .7, 0, p.x + tw * .7, 0)
      roofG.addColorStop(0, '#5a7ea0'); roofG.addColorStop(.5, '#344e68'); roofG.addColorStop(1, '#1a2736')
      g.fillStyle = roofG; g.strokeStyle = '#182430'
      g.beginPath(); g.moveTo(p.x - tw * .72, p.y - th - 1); g.lineTo(p.x, p.y - th - 32); g.lineTo(p.x + tw * .72, p.y - th - 1); g.closePath()
      g.fill(); g.stroke()
    }
  }

  drawTierFoundation(756, 536, 36,  0,   true,  0)
  drawTierFoundation(548, 354, 88,  36,  false, 1)
  drawTierFoundation(362, 184, 140, 88,  false, 2)
  drawTierFoundation(192, 0,   196, 140, false, 3)

  // Court of the Fountain & White Tree Courtyard on Level 4 Summit!
  g.save()
  const cf = lp(42, 0.56, 196)
  g.fillStyle = '#52783a'; g.strokeStyle = '#ece8dc'; g.lineWidth = 4.5
  g.beginPath(); g.ellipse(cf.x, cf.y, 76, 52, 0, 0, Math.PI * 2); g.fill(); g.stroke()
  g.strokeStyle = '#f2efe4'; g.lineWidth = 8
  g.beginPath(); g.moveTo(cf.x - 74, cf.y); g.lineTo(cf.x + 74, cf.y); g.moveTo(cf.x, cf.y - 50); g.lineTo(cf.x, cf.y + 50); g.stroke()
  g.restore()

  // Carved Marble Grand Stairways connecting every level!
  for (const st of MT_STAIRS) {
    if (st.isGate) continue
    const numSteps = 14, span = st.halfSpan * 0.92
    for (let i = 0; i < numSteps; i++) {
      const f0 = i / numSteps, f1 = (i + 1) / numSteps
      const r0 = st.rStart + (st.rEnd - st.rStart) * f0, r1 = st.rStart + (st.rEnd - st.rStart) * f1
      const e0 = st.fromElev + (st.toElev - st.fromElev) * f0, e1 = st.fromElev + (st.toElev - st.fromElev) * f1
      const p00 = lp(r0, st.aCenter - span, e0), p01 = lp(r0, st.aCenter + span, e0)
      const p11 = lp(r1, st.aCenter + span, e1), p10 = lp(r1, st.aCenter - span, e1)
      g.fillStyle = i % 2 === 0 ? '#f0ece0' : '#dbd5c5'
      g.strokeStyle = '#736d5e'; g.lineWidth = 1.1
      g.beginPath(); g.moveTo(p00.x, p00.y); g.lineTo(p01.x, p01.y); g.lineTo(p11.x, p11.y); g.lineTo(p10.x, p10.y); g.closePath()
      g.fill(); g.stroke()
    }
    for (const sgn of [-1, 1]) {
      const aSide = st.aCenter + sgn * span
      const bBot = lp(st.rStart + 6, aSide, st.fromElev), bTop = lp(st.rEnd - 4, aSide, st.toElev)
      g.strokeStyle = '#585348'; g.lineWidth = 10; g.beginPath(); g.moveTo(bBot.x, bBot.y); g.lineTo(bTop.x, bTop.y); g.stroke()
      g.strokeStyle = '#faf6eb'; g.lineWidth = 5.5; g.beginPath(); g.moveTo(bBot.x, bBot.y - 3); g.lineTo(bTop.x, bTop.y - 3); g.stroke()
    }
  }

  // ---- LAYER 1: PHOTOREALISTIC CRAGGY ROCK & WHITE MARBLE JUTTING PROW PIER ----
  const ax = Math.cos(MT.prowAng), ay = Math.sin(MT.prowAng) * MT.ry, alen = Math.hypot(ax, ay)
  const ux = ax / alen, uy = ay / alen, px = -uy, py = ux
  function prowPt(along, across, elev) {
    return { x: ox + ux * along + px * across, y: oy + uy * along + py * across - elev }
  }

  const prowBase = 120, prowTip = 565
  const topLeft0 = prowPt(prowBase, -54, 196), topRight0 = prowPt(prowBase, 54, 196)
  const topLeft1 = prowPt(prowTip,  -12, 200), topRight1 = prowPt(prowTip,  12, 200)
  const tipPoint = prowPt(prowTip + 20, 0, 203)

  const botLeft0 = prowPt(prowBase, -68, 36),  botRight0 = prowPt(prowBase, 68, 36)
  const botLeft1 = prowPt(prowTip,  -20, 36),  botRight1 = prowPt(prowTip,  20, 36)
  const botTip   = prowPt(prowTip + 18, 0, 36)

  pg.save()
  pg.fillStyle = 'rgba(14, 18, 16, 0.44)'
  pg.beginPath(); pg.moveTo(botLeft0.x + 18, botLeft0.y + 10); pg.lineTo(botTip.x + 48, botTip.y + 24); pg.lineTo(botRight0.x + 56, botRight0.y + 30); pg.closePath(); pg.fill()

  pg.save()
  pg.beginPath()
  pg.moveTo(topRight0.x, topRight0.y); pg.lineTo(topRight1.x, topRight1.y); pg.lineTo(tipPoint.x, tipPoint.y)
  pg.lineTo(botTip.x, botTip.y); pg.lineTo(botRight1.x, botRight1.y); pg.lineTo(botRight0.x, botRight0.y)
  pg.closePath()
  pg.fillStyle = rockTex; pg.fill()
  pg.clip()
  const cliffGrad = pg.createLinearGradient(topRight0.x, topRight0.y, botRight1.x, botRight1.y)
  cliffGrad.addColorStop(0, 'rgba(180,178,172,0.45)'); cliffGrad.addColorStop(.55, 'rgba(92,94,96,0.52)'); cliffGrad.addColorStop(1, 'rgba(42,45,48,0.72)')
  pg.fillStyle = cliffGrad; pg.fillRect(0, 0, BW, BH)
  for (let i = 0; i < 20; i++) {
    const f0 = i / 20, f1 = (i + 1) / 20
    const a0 = prowBase + (prowTip - prowBase) * f0, a1 = prowBase + (prowTip - prowBase) * f1
    const hw0 = mtProwHalfW(a0), hw1 = mtProwHalfW(a1)
    const pT0 = prowPt(a0, hw0, 196 + f0 * 6), pT1 = prowPt(a1, hw1, 196 + f1 * 6)
    const midOff = Math.sin(i * 3.7) * 11
    const pM = prowPt((a0 + a1) * .5, (hw0 + hw1) * .5 + 6, 114 + midOff)
    const pB0 = prowPt(a0, hw0 + 12, 36), pB1 = prowPt(a1, hw1 + 12, 36)
    pg.fillStyle = i % 2 ? 'rgba(205,202,194,0.28)' : 'rgba(58,60,64,0.34)'
    pg.beginPath(); pg.moveTo(pT0.x, pT0.y); pg.lineTo(pT1.x, pT1.y); pg.lineTo(pM.x, pM.y); pg.closePath(); pg.fill()
    pg.fillStyle = i % 2 ? 'rgba(44,46,50,0.42)' : 'rgba(138,136,130,0.22)'
    pg.beginPath(); pg.moveTo(pM.x, pM.y); pg.lineTo(pB1.x, pB1.y); pg.lineTo(pB0.x, pB0.y); pg.closePath(); pg.fill()
    pg.strokeStyle = 'rgba(26,28,32,0.48)'; pg.lineWidth = 1.6
    pg.beginPath(); pg.moveTo(pT0.x, pT0.y); pg.lineTo(pM.x, pM.y); pg.lineTo(pB0.x, pB0.y); pg.stroke()
  }
  pg.strokeStyle = '#ddd7c8'; pg.lineWidth = 9
  pg.beginPath(); pg.moveTo(topRight0.x, topRight0.y + 4); pg.lineTo(topRight1.x, topRight1.y + 4); pg.lineTo(tipPoint.x, tipPoint.y + 4); pg.stroke()
  pg.restore()

  pg.strokeStyle = '#383a3c'; pg.lineWidth = 2.2
  pg.beginPath(); pg.moveTo(topRight0.x, topRight0.y); pg.lineTo(topRight1.x, topRight1.y); pg.lineTo(tipPoint.x, tipPoint.y)
  pg.lineTo(botTip.x, botTip.y); pg.lineTo(botRight1.x, botRight1.y); pg.lineTo(botRight0.x, botRight0.y); pg.stroke()

  pg.save()
  pg.beginPath()
  pg.moveTo(topLeft0.x, topLeft0.y); pg.lineTo(topLeft1.x, topLeft1.y); pg.lineTo(tipPoint.x, tipPoint.y)
  pg.lineTo(topRight1.x, topRight1.y); pg.lineTo(topRight0.x, topRight0.y); pg.closePath()
  pg.fillStyle = marbleTex; pg.fill()
  const deckLight = pg.createLinearGradient(topLeft0.x, topLeft0.y, tipPoint.x, tipPoint.y)
  deckLight.addColorStop(0, 'rgba(255,252,242,0.42)'); deckLight.addColorStop(1, 'rgba(255,255,250,0.68)')
  pg.fillStyle = deckLight; pg.fill()
  pg.strokeStyle = '#6c6658'; pg.lineWidth = 2.2; pg.stroke()

  pg.strokeStyle = 'rgba(116,110,96,0.28)'; pg.lineWidth = 1.2
  for (let along = prowBase + 24; along < prowTip; along += 26) {
    const hw = mtProwHalfW(along) - 2
    const aL = prowPt(along, -hw, 197), aR = prowPt(along, hw, 197)
    pg.beginPath(); pg.moveTo(aL.x, aL.y); pg.lineTo(aR.x, aR.y); pg.stroke()
    pg.fillStyle = '#fcf9f0'; pg.strokeStyle = '#666054'; pg.lineWidth = 1
    pg.fillRect(aR.x - 3.5, aR.y - 7.5, 7, 6.5); pg.strokeRect(aR.x - 3.5, aR.y - 7.5, 7, 6.5)
    pg.fillRect(aL.x - 3.5, aL.y - 7.5, 7, 6.5); pg.strokeRect(aL.x - 3.5, aL.y - 7.5, 7, 6.5)
  }
  pg.strokeStyle = '#fffcf2'; pg.lineWidth = 3.8
  pg.beginPath(); pg.moveTo(topLeft0.x, topLeft0.y - 3); pg.lineTo(topLeft1.x, topLeft1.y - 3); pg.lineTo(tipPoint.x, tipPoint.y - 4)
  pg.lineTo(topRight1.x, topRight1.y - 3); pg.lineTo(topRight0.x, topRight0.y - 3); pg.stroke()
  pg.fillStyle = '#e8c458'; pg.beginPath(); pg.arc(tipPoint.x, tipPoint.y - 6, 5.2, 0, Math.PI * 2); pg.fill()
  pg.restore()
  pg.restore()

  mtLayers = { base: baseL.cv, prow: prowL.cv, ox, oy, BW, BH }
  return mtLayers
}

// ---- DYNAMIC CURVED 3D ISOMETRIC MINAS TIRITH WALL BATTLEMENT & TREBUCHET BASTION RENDERER ----
function drawCurvedWallArc(ctx, sl, opts = {}) {
  const { progress = 1, hpFrac = 1, selected = false, ghost = false, ghostOk = true, archers = 0 } = opts
  const steps = Math.max(14, Math.round((sl.a1 - sl.a0) * 32))
  const eBot = sl.elevBase
  const fullH = sl.elevTop - sl.elevBase
  const eTop = eBot + fullH * clamp(progress, 0.12, 1)
  const rOut = sl.rOut + 4, rIn = sl.rIn + 4
  const pt = (r, a, el) => ({ x: MT.x + Math.cos(a) * r, y: MT.y + Math.sin(a) * r * MT.ry - el })

  ctx.save()
  if (ghost) ctx.globalAlpha = 0.65

  // 1. Exterior 3D vertical curved stone wall face (black Pelennor stone on Level 1, white Gondor marble on L2 & L3!)
  for (let i = 0; i < steps; i++) {
    const a0 = sl.a0 + (sl.a1 - sl.a0) * (i / steps)
    const a1 = sl.a0 + (sl.a1 - sl.a0) * ((i + 1) / steps)
    const aMid = (a0 + a1) * 0.5
    const t0 = pt(rOut, a0, eTop), t1 = pt(rOut, a1, eTop)
    const b0 = pt(rOut, a0, eBot), b1 = pt(rOut, a1, eBot)
    const sun = 0.5 + 0.5 * Math.cos(aMid - 2.35)
    let col
    if (ghost) {
      col = ghostOk ? 'rgba(92, 232, 168, 0.65)' : 'rgba(235, 76, 62, 0.62)'
    } else if (sl.dark) {
      const v = Math.round(28 + sun * 38)
      col = `rgb(${v},${v + 5},${v + 13})`
    } else {
      const rC = Math.round(176 + sun * 68), gC = Math.round(172 + sun * 66), bC = Math.round(160 + sun * 62)
      col = `rgb(${rC},${gC},${bC})`
    }
    ctx.fillStyle = col
    ctx.beginPath(); ctx.moveTo(t0.x, t0.y); ctx.lineTo(t1.x, t1.y); ctx.lineTo(b1.x, b1.y); ctx.lineTo(b0.x, b0.y); ctx.closePath(); ctx.fill()

    if (!ghost && i % 3 === 0) {
      ctx.strokeStyle = sl.dark ? 'rgba(10,12,18,0.72)' : 'rgba(84,80,72,0.42)'
      ctx.lineWidth = 2.0
      ctx.beginPath(); ctx.moveTo(t0.x, t0.y); ctx.lineTo(b0.x, b0.y); ctx.stroke()
    }
    if (!ghost && i % 4 === 2 && progress >= 0.95) {
      // Arrow slit embrasure in exterior wall face
      const sx = (t0.x + t1.x + b0.x + b1.x) * 0.25, sy = (t0.y + t1.y + b0.y + b1.y) * 0.25
      ctx.fillStyle = '#181a1e'
      ctx.fillRect(sx - 1.5, sy - 5, 3, 10)
    }
  }

  // 2. Wide paved stone battlement parapet walkway (where Gondor Archers mount & stand!)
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
  ctx.fillStyle = ghost ? (ghostOk ? 'rgba(134,248,192,0.55)' : 'rgba(245,98,84,0.55)') : (sl.dark ? '#b6b0a2' : '#ebe6d8')
  ctx.fill()
  ctx.strokeStyle = selected ? '#7ae2ff' : sl.dark ? '#5a564e' : '#7a7468'
  ctx.lineWidth = selected ? 3.2 : 1.6
  ctx.stroke()

  // Interior stone access steps so players clearly see where archers climb onto the wall parapet!
  if (!ghost && progress >= 0.9) {
    const sA = sl.aMid
    const stTop = pt(rIn, sA, eTop), stBot = pt(rIn - 20, sA, eBot)
    ctx.strokeStyle = '#625d52'; ctx.lineWidth = 14
    ctx.beginPath(); ctx.moveTo(stTop.x, stTop.y); ctx.lineTo(stBot.x, stBot.y); ctx.stroke()
    ctx.strokeStyle = '#e8e2d2'; ctx.lineWidth = 10
    ctx.beginPath(); ctx.moveTo(stTop.x, stTop.y); ctx.lineTo(stBot.x, stBot.y); ctx.stroke()
  }

  // 3. Crenelated stone merlons along the outer fighting parapet!
  if (progress >= 0.85) {
    for (let i = 0; i <= steps; i++) {
      const a = sl.a0 + (sl.a1 - sl.a0) * (i / steps)
      const p = pt(rOut - 1, a, eTop)
      if (i % 2 === 0) {
        ctx.fillStyle = ghost ? (ghostOk ? '#9cf8cc' : '#ff988a') : (sl.dark ? '#d6d0c2' : '#fcf8ee')
        ctx.strokeStyle = sl.dark ? '#383632' : '#5e594e'; ctx.lineWidth = 1.1
        ctx.fillRect(p.x - 4.5, p.y - 9.5, 9, 8.5); ctx.strokeRect(p.x - 4.5, p.y - 9.5, 9, 8.5)
      }
    }
  } else if (!ghost) {
    // Timber construction scaffolding poles while Masons are raising the wall!
    ctx.strokeStyle = '#9c6e3b'; ctx.lineWidth = 2.6
    for (let i = 1; i < steps; i += 3) {
      const a = sl.a0 + (sl.a1 - sl.a0) * (i / steps)
      const bP = pt(rOut + 4, a, eBot), tP = pt(rOut + 4, a, sl.elevTop + 8)
      ctx.beginPath(); ctx.moveTo(bP.x, bP.y); ctx.lineTo(tP.x, tP.y); ctx.stroke()
    }
  }

  // 4. Dedicated Protruding Stone Wall Trebuchet Bastion Pad (if this wall segment hosts a Trebuchet space!)
  if (sl.trebA !== null && progress >= 0.88 && !ghost) {
    const ts = MT_TREB_SLOTS.find(v => v.wallSlotId === sl.id)
    if (ts) {
      const bx = ts.x, by = ts.y - eTop
      const padH = eTop - eBot + 16
      // Vertical masonry bastion drum beneath the octagonal Trebuchet pad
      const drumG = ctx.createLinearGradient(bx - 34, by, bx + 34, by)
      drumG.addColorStop(0, sl.dark ? '#484d58' : '#efeae0')
      drumG.addColorStop(0.5, sl.dark ? '#323640' : '#cfc9ba')
      drumG.addColorStop(1, sl.dark ? '#1c1f26' : '#8a8478')
      ctx.fillStyle = drumG; ctx.strokeStyle = '#383630'; ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(bx - 34, by); ctx.lineTo(bx + 34, by); ctx.lineTo(bx + 36, by + padH); ctx.lineTo(bx - 36, by + padH)
      ctx.closePath(); ctx.fill(); ctx.stroke()

      // Flat circular/octagonal ashlar stone Trebuchet platform atop the bastion!
      ctx.fillStyle = sl.dark ? '#c8c2b4' : '#f2eee2'
      ctx.strokeStyle = '#5a554a'; ctx.lineWidth = 2
      ctx.beginPath(); ctx.ellipse(bx, by, 38, 25, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke()

      // Carved inner turntable ring & subtle crosshair marking the dedicated Trebuchet space!
      const occupied = !!trebUnitOnSlot(ts.id)
      ctx.strokeStyle = occupied ? 'rgba(92,84,70,0.45)' : 'rgba(130,104,64,0.68)'
      ctx.lineWidth = 2
      ctx.beginPath(); ctx.ellipse(bx, by, 24, 15, 0, 0, Math.PI * 2); ctx.stroke()
      if (!occupied) {
        ctx.strokeStyle = 'rgba(116,90,52,0.55)'; ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.moveTo(bx - 13, by); ctx.lineTo(bx + 13, by)
        ctx.moveTo(bx, by - 8); ctx.lineTo(bx, by + 8)
        ctx.stroke()
      }
    }
  }

  // 5. Flanking blue-roofed cylindrical Gondor watch turrets at wall ends when completed!
  if (!ghost && progress >= 0.95) {
    for (const aEndPt of [sl.a0, sl.a1]) {
      const p = pt(rOut - 2, aEndPt, eTop), tw = 16, th = 26
      const drumG = ctx.createLinearGradient(p.x - tw / 2, 0, p.x + tw / 2, 0)
      drumG.addColorStop(0, '#f8f5ec'); drumG.addColorStop(.5, '#dcd6c6'); drumG.addColorStop(1, '#8c887d')
      ctx.fillStyle = drumG; ctx.strokeStyle = '#4a4740'; ctx.lineWidth = 1.1
      ctx.fillRect(p.x - tw / 2, p.y - th, tw, th + 5); ctx.strokeRect(p.x - tw / 2, p.y - th, tw, th + 5)
      const roofG = ctx.createLinearGradient(p.x - tw * .7, 0, p.x + tw * .7, 0)
      roofG.addColorStop(0, '#5a7ea0'); roofG.addColorStop(.5, '#344e68'); roofG.addColorStop(1, '#1a2736')
      ctx.fillStyle = roofG; ctx.strokeStyle = '#182430'
      ctx.beginPath(); ctx.moveTo(p.x - tw * .72, p.y - th); ctx.lineTo(p.x, p.y - th - 24); ctx.lineTo(p.x + tw * .72, p.y - th); ctx.closePath()
      ctx.fill(); ctx.stroke()
    }
  }

  // 6. Cracks & battle damage scorch marks when below 60% HP
  if (!ghost && hpFrac < 0.65) {
    const mp = pt(rOut, sl.aMid, eBot + fullH * 0.5)
    ctx.strokeStyle = '#1a1612'; ctx.lineWidth = 2.4
    ctx.beginPath(); ctx.moveTo(mp.x - 10, mp.y - 12); ctx.lineTo(mp.x - 2, mp.y); ctx.lineTo(mp.x + 8, mp.y + 11); ctx.stroke()
  }

  // 7. Archer garrison badge when archers are mounted or wall is selected
  if (!ghost && (selected || archers > 0)) {
    const bp = pt(rOut, sl.aMid, eTop + 18)
    ctx.fillStyle = 'rgba(14, 24, 36, 0.85)'
    ctx.strokeStyle = selected ? '#7ae2ff' : '#d8c27a'; ctx.lineWidth = 1.3
    ctx.beginPath(); ctx.roundRect(bp.x - 26, bp.y - 10, 52, 18, 4); ctx.fill(); ctx.stroke()
    ctx.fillStyle = archers > 0 ? '#9cf5c8' : '#dbe8f5'
    ctx.font = 'bold 10px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('🏹 ' + archers + '/' + sl.maxArchers, bp.x, bp.y - 1)
  }

  ctx.restore()
}

// Draw helpful glowing wall socket guides when placing City Wall (37), Wall Trebuchet (38), or hovering with Archers!
function drawWallAndTrebGuides() {
  if (typeof mode === 'undefined') return
  const pulse = 0.62 + 0.38 * Math.sin(t * 5)

  // A) Placing a City Wall (mode === '37'): glow ALL open wall foundation arcs across Levels 1, 2 & 3!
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

  // B) Placing a Wall Trebuchet (mode === '38'): pulse ALL 8 Wall Trebuchet Bastion Pads!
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

  // C) Selected Archers / Legolas (k=19, 32) on Gondor side: subtly shimmer open mounted wall walkways so players know they can right-click walls!
  if (activeSide === 'gondor' && !mode && sel.some(u => (u.k === 19 || u.k === 32) && !u.mountedWallId)) {
    for (const u of units) {
      if (u.k !== 37 || u.build || u.h <= 0) continue
      const sl = wallSlotById(u.wallSlotId); if (!sl) continue
      if (wallArchersOn(u).length >= sl.maxArchers) continue
      c.save()
      c.strokeStyle = `rgba(128, 228, 255, ${0.22 + 0.18 * pulse})`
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

// Accurate pointer hit test for curved City Wall segments (37) so clicking ANY point along a curved wall selects or mounts it!
function hitWallSegment(rawPt) {
  if (!rawPt || typeof units === 'undefined') return null
  let best = null, bestD = 34
  for (const u of units) {
    if (u.k !== 37 || u.h <= 0) continue
    const sl = wallSlotById(u.wallSlotId); if (!sl) continue
    // Test raw screen-world point against the elevated curved wall strip (elevBase..elevTop)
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
  const L = buildMinasTirithLayers()
  c.drawImage(L.base, MT.x - L.ox, MT.y - L.oy, L.BW, L.BH)
}
function drawMinasTirithProw() {
  const L = buildMinasTirithLayers()
  c.drawImage(L.prow, MT.x - L.ox, MT.y - L.oy, L.BW, L.BH)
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
