// High-Resolution Multi-Level Playable Minas Tirith (4 Concentric Elevated Levels +
// Iconic Black Outer Wall + Carved Traversable Grand Stairways + Towering Jutting Prow Pier
// & Tower of Ecthelion + Osgiliath Ruin Landmarks along the River Anduin!).
const MT = { x: 2050, y: 1050, ry: 0.72, prowAng: 0.56 }

// Normalized elliptical polar coordinates around Minas Tirith
function mtPolar(p) {
  const dx = p.x - MT.x
  const dy = (p.y - MT.y) / MT.ry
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

// Playable concentric tier geometry (in normalized MT radius units):
// Level 0 (Pelennor ground): r > 620
// Outer Black Wall:          r in [580, 620]  (open at Great Gate around a = +0.56)
// Level 1 (Lower Ward):      r in [442, 580]  elev = 30
// Wall 1->2:                 r in [414, 442]  (open at West & East Grand Stairs)
// Level 2 (Garrison Ward):   r in [296, 414]  elev = 74
// Wall 2->3:                 r in [268, 296]  (open at SW & NE Grand Stairs)
// Level 3 (High Ward):       r in [162, 268]  elev = 118
// Wall 3->4:                 r in [136, 162]  (open at Grand Citadel Stairway)
// Level 4 (Citadel Summit):  r in [0, 136] + Jutting Prow Pier! elev = 164
const MT_WALLS = [
  { rIn: 580, rOut: 620, h: 48, dark: true,  fromLvl: 0, toLvl: 1 },
  { rIn: 414, rOut: 442, h: 46, dark: false, fromLvl: 1, toLvl: 2 },
  { rIn: 268, rOut: 296, h: 44, dark: false, fromLvl: 2, toLvl: 3 },
  { rIn: 136, rOut: 162, h: 44, dark: false, fromLvl: 3, toLvl: 4 }
]

// Wide traversable openings: Great Gate (0->1) + Carved Marble Grand Stairways (1->2, 2->3, 3->4)
const MT_STAIRS = [
  { id: 'gate',    wallIdx: 0, aCenter: 0.56,  halfSpan: 0.145, rStart: 632, rEnd: 568, fromElev: 0,   toElev: 30,  isGate: true,  label: 'Great Gate' },
  { id: 's12_w',   wallIdx: 1, aCenter: 2.38,  halfSpan: 0.165, rStart: 454, rEnd: 402, fromElev: 30,  toElev: 74,  isGate: false, label: 'West Stairway' },
  { id: 's12_e',   wallIdx: 1, aCenter: -0.08, halfSpan: 0.165, rStart: 454, rEnd: 402, fromElev: 30,  toElev: 74,  isGate: false, label: 'East Stairway' },
  { id: 's23_sw',  wallIdx: 2, aCenter: 1.72,  halfSpan: 0.195, rStart: 308, rEnd: 256, fromElev: 74,  toElev: 118, isGate: false, label: 'South-West Stairway' },
  { id: 's23_ne',  wallIdx: 2, aCenter: -0.52, halfSpan: 0.195, rStart: 308, rEnd: 256, fromElev: 74,  toElev: 118, isGate: false, label: 'North-East Stairway' },
  { id: 's34_cit', wallIdx: 3, aCenter: 2.28,  halfSpan: 0.255, rStart: 174, rEnd: 124, fromElev: 118, toElev: 164, isGate: false, label: 'Citadel Stairway' }
]

// Back of Minas Tirith merges directly into Mount Mindolluin cliffs (north-northwest arc)
function mtIsMountainBack(a, r) {
  return r > 155 && r < 635 && angDiff(a, -1.62) > -0.78 && angDiff(a, -1.62) < 0.72
}

// Iconic Jutting Ship-Prow Cliff Pier slicing southeast out from the Citadel Summit over Levels 3 & 2!
// Local coordinates along prow axis (along in [95..455], across = perpendicular distance)
function mtProwCoords(p) {
  const dx = p.x - MT.x, dy = p.y - MT.y
  const ca = Math.cos(MT.prowAng), sa = Math.sin(MT.prowAng)
  // Visual screen axis of prow: projects down-right toward Great Gate
  const ax = ca, ay = sa * MT.ry
  const alen = Math.hypot(ax, ay)
  const ux = ax / alen, uy = ay / alen
  const along = dx * ux + dy * uy
  const across = -dx * uy + dy * ux
  return { along, across, ux, uy }
}

// Width of the Jutting Prow tapers gracefully to a dramatic ship-prow point!
function mtProwHalfW(along) {
  const f = clamp((along - 110) / 335, 0, 1)
  return 44 * (1 - f * 0.78)
}

// Is point on the elevated walkable deck of the Jutting Prow (Level 4 summit extension)?
function isOnProwDeck(p) {
  const { along, across } = mtProwCoords(p)
  return along >= 95 && along <= 425 && Math.abs(across) <= mtProwHalfW(along) - 6
}

// Lower-level sheer rock cliff footprint of the Jutting Prow (splits Levels 2 & 3 on front-SE face,
// just like in the movies & reference images! Level 1 has an open plaza right in front of its tip.)
function isInProwCliffWall(p) {
  const { r } = mtPolar(p)
  if (r < 142 || r > 416) return false
  const { along, across } = mtProwCoords(p)
  if (along < 128 || along > 425) return false
  const hw = mtProwHalfW(along)
  // Outer sheer cliff rims block lower-tier units from clipping through the cliff sides,
  // while leaving the narrow Level-4 prow promenade walkable from the Citadel Summit!
  return Math.abs(across) >= hw - 9 && Math.abs(across) <= hw + 20
}

function mtStairAt(p) {
  const { r, a } = mtPolar(p)
  for (const st of MT_STAIRS) {
    if (r >= st.rEnd && r <= st.rStart && Math.abs(angDiff(a, st.aCenter)) <= st.halfSpan) return st
  }
  return null
}

// Return Minas Tirith city level (0 = Pelennor Fields, 1..4 = City Tiers)
function mtLevelAt(p) {
  if (isOnProwDeck(p)) return 4
  const { r } = mtPolar(p)
  if (r <= 148) return 4
  if (r <= 282) return 3
  if (r <= 428) return 2
  if (r <= 600) return 1
  return 0
}

// Smoothly interpolated elevation height in world pixels for seamless stair climbing!
function mtElevationAt(p) {
  if (isOnProwDeck(p)) return 164
  const st = mtStairAt(p)
  const { r } = mtPolar(p)
  if (st) {
    const f = clamp((st.rStart - r) / (st.rStart - st.rEnd), 0, 1)
    return st.fromElev + (st.toElev - st.fromElev) * f
  }
  if (r <= 136) return 164
  if (r <= 162) return 118 + (162 - r) / 26 * 46
  if (r <= 268) return 118
  if (r <= 296) return 74 + (296 - r) / 28 * 44
  if (r <= 414) return 74
  if (r <= 442) return 30 + (442 - r) / 28 * 44
  if (r <= 580) return 30
  if (r <= 620) return (620 - r) / 40 * 30
  return 0
}

// High-ground bonus range for archers, heroes & towers perched on upper Minas Tirith levels!
function mtRangeBonus(u) {
  if (!u || !D[u.k][4] || D[u.k][4] < 120) return 0
  const lvl = mtLevelAt(u)
  return lvl === 4 ? 120 : lvl === 3 ? 95 : lvl === 2 ? 55 : lvl === 1 ? 20 : 0
}

// Navigation wall test: returns true if Minas Tirith curtain wall or prow cliff blocks this cell
function mtIsWallBlocked(p) {
  const { r, a } = mtPolar(p)
  if (r > 635) return false
  if (mtIsMountainBack(a, r)) return true
  if (isOnProwDeck(p)) return false
  if (isInProwCliffWall(p)) return true
  const st = mtStairAt(p)
  if (st) return false
  for (const w of MT_WALLS) {
    if (r >= w.rIn && r <= w.rOut) return true
  }
  return false
}

// Validate building site inside Minas Tirith (buildings can be built on Levels 1, 2, AND 3!)
function mtValidBuildSpot(p, k) {
  const { r, a } = mtPolar(p)
  // Great Gate (k=1) can be rebuilt at the front gate opening or outer Pelennor rim
  if (k === 1) return r >= 540 && r <= 720
  // Inside Minas Tirith terraces: must sit cleanly on a flat terrace (Level 1, 2, or 3),
  // NOT on top of a tier wall, NOT blocking a stairway, NOT on the narrow Prow or Mount Mindolluin back!
  if (r <= 635) {
    if (mtIsMountainBack(a, r) || isOnProwDeck(p) || isInProwCliffWall(p)) return false
    // Keep stair entrances clear so troops never get blocked!
    for (const st of MT_STAIRS) {
      if (r >= st.rEnd - 34 && r <= st.rStart + 34 && Math.abs(angDiff(a, st.aCenter)) <= st.halfSpan + 0.12) return false
    }
    const { along, across } = mtProwCoords(p)
    if (along >= 80 && along <= 450 && Math.abs(across) <= mtProwHalfW(along) + 46) return false
    const pad = D[k][1] > 140 ? 22 : 12
    const onL1 = r >= 448 + pad && r <= 576 - pad
    const onL2 = r >= 304 + pad && r <= 410 - pad
    const onL3 = r >= 172 + pad && r <= 264 - pad
    return onL1 || onL2 || onL3
  }
  // Good city production buildings can ONLY be built inside Minas Tirith levels 1–3!
  if (GOOD_CITY_BUILDINGS.has(k)) return false
  return true
}

// Curated high-visibility build slots across Levels 1, 2 & 3 for Gondor AI & starting city layout
const MT_CITY_SLOTS = [
  // Level 1 (Lower Ward — broad terraces ideal for Barracks, Stables of Rohan, Siege Workshop, Watchtowers)
  { lvl: 1, r: 514, a: 1.48 },
  { lvl: 1, r: 514, a: 1.98 },
  { lvl: 1, r: 516, a: 2.86 },
  { lvl: 1, r: 516, a: -0.50 },
  { lvl: 1, r: 516, a: 0.16 },
  { lvl: 1, r: 516, a: 0.98 },
  // Level 2 (Garrison Ward — elevated +55 range!)
  { lvl: 2, r: 358, a: 1.24 },
  { lvl: 2, r: 358, a: 2.82 },
  { lvl: 2, r: 358, a: -0.58 },
  { lvl: 2, r: 358, a: 0.12 },
  // Level 3 (High Ward — commanding +95 range, ideal for Eagles' Eyrie & Archery Range!)
  { lvl: 3, r: 218, a: 1.20 },
  { lvl: 3, r: 218, a: 2.86 },
  { lvl: 3, r: 218, a: -0.08 }
].map(s => ({ ...s, ...mtPt(s.r, s.a) }))

// ---- OSGILIATH RUINS LANDMARKS ALONG BOTH BANKS OF THE RIVER ANDUIN ----
const osgArt = {
  dome: img('osg_dome.png'),
  bridge: img('osg_bridge.png'),
  tower: img('osg_tower.png'),
  arch: img('osg_arch.png')
}
// Placed crisply along the River Anduin west & east banks right where Sauron's War Barges make land!
const OSGILIATH_RUINS = [
  // West Bank (Pelennor side — framing Sauron's barge landing slips!)
  { kind: 'dome',   x: 3760, y: 1560, w: 220, flip: false },
  { kind: 'arch',   x: 3940, y: 1845, w: 185, flip: false },
  { kind: 'tower',  x: 3630, y: 2145, w: 175, flip: false },
  { kind: 'bridge', x: 4050, y: 1620, w: 245, flip: false }, // Broken river bridge jutting into River Anduin!
  { kind: 'arch',   x: 3560, y: 2490, w: 170, flip: true  },
  // East Bank (Mordor staging shore across the River Anduin!)
  { kind: 'bridge', x: 4540, y: 1680, w: 235, flip: true  },
  { kind: 'tower',  x: 4680, y: 1960, w: 185, flip: true  },
  { kind: 'dome',   x: 4440, y: 2350, w: 210, flip: true  },
  { kind: 'tower',  x: 4860, y: 1210, w: 170, flip: false }
]

// ---- HIGH-RESOLUTION OFFSCREEN ARCHITECTURAL RENDERER FOR MULTI-LEVEL MINAS TIRITH ----
let mtLayers = null

function buildMinasTirithLayers() {
  if (mtLayers) return mtLayers
  const BW = 1600, BH = 1360
  const ox = BW / 2, oy = BH / 2 + 120 // Local origin corresponding to MT (2050, 1050)

  function makeLayer() {
    const cv = document.createElement('canvas')
    cv.width = BW; cv.height = BH
    return { cv, g: cv.getContext('2d') }
  }

  // Layer 0: Base Multi-Level Terraces, Walls, Carved Battlements, Spire Turrets, and Traversable Marble Stairs!
  const baseL = makeLayer(), g = baseL.g
  // Layer 1: Towering Jutting Prow Cliff Pier (drawn over Levels 1-3 so it juts boldly out over the city!)
  const prowL = makeLayer(), pg = prowL.g

  function lp(r, a, elev = 0) {
    return { x: ox + Math.cos(a) * r, y: oy + Math.sin(a) * r * MT.ry - elev }
  }

  // Helper: draw a rich textured concentric Gondorian terrace + vertical curved masonry cliff-wall + crenellations
  function drawTier(rOuter, rInner, elevTop, elevBot, isBlackWall, wallIdx) {
    const steps = 160
    const aStart = -0.92, aEnd = Math.PI + 0.78 // Wraps front-east-south-west, anchoring back into Mount Mindolluin

    // 1. Cast drop shadow on the ground/terrace below
    g.save()
    g.beginPath()
    for (let i = 0; i <= steps; i++) {
      const a = aStart + (aEnd - aStart) * (i / steps)
      const p = lp(rOuter + 24, a, elevBot)
      if (i === 0) g.moveTo(p.x + 14, p.y + 12); else g.lineTo(p.x + 14, p.y + 12)
    }
    for (let i = steps; i >= 0; i--) {
      const a = aStart + (aEnd - aStart) * (i / steps)
      const p = lp(Math.max(20, rInner), a, elevBot)
      g.lineTo(p.x, p.y)
    }
    g.closePath()
    g.fillStyle = 'rgba(18, 22, 16, 0.36)'
    g.fill()
    g.restore()

    // 2. Curved vertical masonry cliff wall face (extruded down from elevTop to elevBot)
    g.save()
    for (let i = 0; i < steps; i++) {
      const a0 = aStart + (aEnd - aStart) * (i / steps)
      const a1 = aStart + (aEnd - aStart) * ((i + 1) / steps)
      const aMid = (a0 + a1) * .5
      // Leave clean open breach at the Great Gate on the outer black wall!
      if (wallIdx === 0 && Math.abs(angDiff(aMid, 0.56)) < 0.135) continue
      const t0 = lp(rOuter, a0, elevTop), t1 = lp(rOuter, a1, elevTop)
      const b0 = lp(rOuter, a0, elevBot), b1 = lp(rOuter, a1, elevBot)
      // Directional sunlight from upper-left (-2.3 rad)
      const sun = 0.5 + 0.5 * Math.cos(aMid - 2.35)
      let col
      if (isBlackWall) {
        // Iconic Orthanc-like dark basalt outer wall of Minas Tirith (Picture 2!)
        const v = Math.round(32 + sun * 34)
        col = `rgb(${v},${v + 4},${v + 12})`
      } else {
        // Carved weathered ivory-white Gondorian marble!
        const rC = Math.round(168 + sun * 66)
        const gC = Math.round(166 + sun * 64)
        const bC = Math.round(158 + sun * 58)
        col = `rgb(${rC},${gC},${bC})`
      }
      g.fillStyle = col
      g.beginPath()
      g.moveTo(t0.x, t0.y); g.lineTo(t1.x, t1.y); g.lineTo(b1.x, b1.y); g.lineTo(b0.x, b0.y)
      g.closePath(); g.fill()

      // Carved stone buttress ribs & vertical ashlar courses every few segments
      if (i % 4 === 0) {
        g.strokeStyle = isBlackWall ? 'rgba(15,18,24,0.65)' : 'rgba(90,94,88,0.34)'
        g.lineWidth = 2
        g.beginPath(); g.moveTo(t0.x, t0.y); g.lineTo(b0.x, b0.y); g.stroke()
      }
      // Subtle horizontal stone course line
      g.strokeStyle = isBlackWall ? 'rgba(95,105,120,0.22)' : 'rgba(110,108,98,0.22)'
      g.lineWidth = 1
      g.beginPath()
      g.moveTo((t0.x + b0.x) * .5, (t0.y + b0.y) * .5)
      g.lineTo((t1.x + b1.x) * .5, (t1.y + b1.y) * .5)
      g.stroke()
    }
    g.restore()

    // 3. Elevated white marble cobble terrace deck floor!
    g.save()
    g.beginPath()
    for (let i = 0; i <= steps; i++) {
      const a = aStart + (aEnd - aStart) * (i / steps)
      const p = lp(rOuter - 4, a, elevTop)
      if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y)
    }
    for (let i = steps; i >= 0; i--) {
      const a = aStart + (aEnd - aStart) * (i / steps)
      const p = lp(Math.max(0, rInner), a, elevTop)
      g.lineTo(p.x, p.y)
    }
    g.closePath()
    const grad = g.createLinearGradient(ox - rOuter, oy - rOuter * .7 - elevTop, ox + rOuter, oy + rOuter * .7 - elevTop)
    grad.addColorStop(0, '#ebe6d8')
    grad.addColorStop(0.55, '#d8d2c2')
    grad.addColorStop(1, '#bdb6a4')
    g.fillStyle = grad
    g.fill()

    // Radial & concentric marble paving slab grooves on every terrace
    g.clip()
    g.strokeStyle = 'rgba(110, 105, 92, 0.24)'
    g.lineWidth = 1.2
    for (let rr = rInner + 22; rr < rOuter - 8; rr += 26) {
      g.beginPath()
      g.ellipse(ox, oy - elevTop, rr, rr * MT.ry, 0, aStart, aEnd)
      g.stroke()
    }
    for (let a = aStart; a <= aEnd; a += 0.14) {
      const p0 = lp(rInner, a, elevTop), p1 = lp(rOuter, a, elevTop)
      g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke()
    }
    g.restore()

    // 4. Crisp white stone crenellated parapet rim & merlons along the outer edge of the wall!
    g.save()
    for (let i = 0; i < steps; i++) {
      const a0 = aStart + (aEnd - aStart) * (i / steps)
      const a1 = aStart + (aEnd - aStart) * ((i + 1) / steps)
      const aMid = (a0 + a1) * .5
      if (wallIdx === 0 && Math.abs(angDiff(aMid, 0.56)) < 0.135) continue
      // Keep stair tops cleanly open!
      if (MT_STAIRS.some(st => st.wallIdx === wallIdx && Math.abs(angDiff(aMid, st.aCenter)) < st.halfSpan * .92)) continue
      const p0 = lp(rOuter, a0, elevTop), p1 = lp(rOuter, a1, elevTop)
      g.strokeStyle = isBlackWall ? '#c8c4b8' : '#f4f0e4'
      g.lineWidth = 6.5
      g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke()
      if (i % 2 === 0) {
        // Individual carved stone crenellation merlon!
        g.fillStyle = '#faf7ee'
        g.strokeStyle = '#6c685c'
        g.lineWidth = 1
        g.fillRect(p0.x - 3.5, p0.y - 7.5, 7, 7)
        g.strokeRect(p0.x - 3.5, p0.y - 7.5, 7, 7)
      }
    }
    g.restore()

    // 5. Iconic Blue-Spired Gondorian Wall Turrets ringing each level (straight from Picture 2!)
    const turretCount = wallIdx === 0 ? 11 : wallIdx === 1 ? 9 : wallIdx === 2 ? 7 : 5
    for (let i = 0; i < turretCount; i++) {
      const a = aStart + 0.18 + (aEnd - aStart - 0.36) * (i / Math.max(1, turretCount - 1))
      if (wallIdx === 0 && Math.abs(angDiff(a, 0.56)) < 0.2) continue
      if (Math.abs(angDiff(a, MT.prowAng)) < 0.15 && wallIdx > 0) continue
      if (MT_STAIRS.some(st => st.wallIdx === wallIdx && Math.abs(angDiff(a, st.aCenter)) < st.halfSpan + 0.08)) continue
      const p = lp(rOuter - 2, a, elevTop)
      // Cylindrical white stone turret drum
      const tw = 16, th = 28
      g.fillStyle = '#d4cfc0'; g.strokeStyle = '#58564e'; g.lineWidth = 1.2
      g.fillRect(p.x - tw / 2, p.y - th, tw, th + 6)
      g.strokeRect(p.x - tw / 2, p.y - th, tw, th + 6)
      // Lit left highlight on cylinder
      g.fillStyle = '#f5f2e8'
      g.fillRect(p.x - tw / 2 + 1, p.y - th, tw * .42, th + 5)
      // Steep slate-blue conical roof spire (Picture 2!)
      g.fillStyle = '#2d435a'; g.strokeStyle = '#192634'
      g.beginPath(); g.moveTo(p.x - tw * .68, p.y - th + 1); g.lineTo(p.x, p.y - th - 26); g.lineTo(p.x + tw * .68, p.y - th + 1); g.closePath()
      g.fill(); g.stroke()
      g.fillStyle = '#4d6f90'
      g.beginPath(); g.moveTo(p.x - tw * .62, p.y - th + 1); g.lineTo(p.x, p.y - th - 25); g.lineTo(p.x - tw * .08, p.y - th + 1); g.closePath()
      g.fill()
    }
  }

  // Paint all 4 concentric levels from bottom (Level 1) to top (Level 4 Citadel Summit)!
  drawTier(605, 425, 30,  0,   true,  0) // Level 1 + Iconic Black Outer Wall
  drawTier(432, 278, 74,  30,  false, 1) // Level 2
  drawTier(286, 146, 118, 74,  false, 2) // Level 3
  drawTier(152, 0,   164, 118, false, 3) // Level 4 Citadel Summit Plateau

  // Paint the green & white Court of the Fountain right on Level 4 Summit (Picture 4!)
  g.save()
  const cf = lp(36, 0.56, 164)
  g.fillStyle = '#5c8442'; g.strokeStyle = '#ece8dc'; g.lineWidth = 4
  g.beginPath(); g.ellipse(cf.x, cf.y, 64, 44, 0, 0, Math.PI * 2); g.fill(); g.stroke()
  // Crisp white marble cross-walks across the Court of the Fountain
  g.strokeStyle = '#f2efe4'; g.lineWidth = 7
  g.beginPath(); g.moveTo(cf.x - 62, cf.y); g.lineTo(cf.x + 62, cf.y); g.moveTo(cf.x, cf.y - 42); g.lineTo(cf.x, cf.y + 42); g.stroke()
  g.restore()

  // Paint ALL Traversable Carved Marble Grand Stairways with individual steps, balustrades & torch pillars!
  for (const st of MT_STAIRS) {
    if (st.isGate) continue // Great Gate has its own sprite (k=1) & stone causeway approach
    const numSteps = 12
    const span = st.halfSpan * 0.92
    for (let i = 0; i < numSteps; i++) {
      const f0 = i / numSteps, f1 = (i + 1) / numSteps
      const r0 = st.rStart + (st.rEnd - st.rStart) * f0
      const r1 = st.rStart + (st.rEnd - st.rStart) * f1
      const e0 = st.fromElev + (st.toElev - st.fromElev) * f0
      const e1 = st.fromElev + (st.toElev - st.fromElev) * f1
      const p00 = lp(r0, st.aCenter - span, e0), p01 = lp(r0, st.aCenter + span, e0)
      const p11 = lp(r1, st.aCenter + span, e1), p10 = lp(r1, st.aCenter - span, e1)

      // Sunlit carved marble step tread
      g.fillStyle = i % 2 === 0 ? '#f0ece0' : '#e0dacb'
      g.strokeStyle = '#7c7668'; g.lineWidth = 1.2
      g.beginPath(); g.moveTo(p00.x, p00.y); g.lineTo(p01.x, p01.y); g.lineTo(p11.x, p11.y); g.lineTo(p10.x, p10.y); g.closePath()
      g.fill(); g.stroke()
    }
    // Thick white marble side balustrades framing each stairway
    for (const sgn of [-1, 1]) {
      const aSide = st.aCenter + sgn * span
      const bBot = lp(st.rStart + 6, aSide, st.fromElev)
      const bTop = lp(st.rEnd - 4, aSide, st.toElev)
      g.strokeStyle = '#5c584e'; g.lineWidth = 9
      g.beginPath(); g.moveTo(bBot.x, bBot.y); g.lineTo(bTop.x, bTop.y); g.stroke()
      g.strokeStyle = '#faf7ee'; g.lineWidth = 5.5
      g.beginPath(); g.moveTo(bBot.x, bBot.y - 3); g.lineTo(bTop.x, bTop.y - 3); g.stroke()
    }
  }

  // Subtle carved gold-inlaid Gondor plaza inlays at buildable terrace spots on Levels 1, 2 & 3!
  for (const slot of MT_CITY_SLOTS) {
    const e = slot.lvl === 3 ? 118 : slot.lvl === 2 ? 74 : 30
    const p = lp(slot.r, slot.a, e)
    g.save()
    g.strokeStyle = 'rgba(182, 152, 86, 0.34)'; g.lineWidth = 1.6
    g.beginPath(); g.ellipse(p.x, p.y, 44, 30, 0, 0, Math.PI * 2); g.stroke()
    g.restore()
  }

  // ---- LAYER 1: THE ICONIC JUTTING SHIP-PROW CLIFF PIER OF MINAS TIRITH (Pictures 2, 3 & 4!) ----
  // Projects boldly southeast from the Citadel Summit (elev 164) all the way out over Levels 3 & 2!
  const ca = Math.cos(MT.prowAng), sa = Math.sin(MT.prowAng)
  const ax = ca, ay = sa * MT.ry, alen = Math.hypot(ax, ay)
  const ux = ax / alen, uy = ay / alen // unit prow forward vector
  const px = -uy, py = ux             // unit perpendicular vector

  function prowPt(along, across, elev) {
    return { x: ox + ux * along + px * across, y: oy + uy * along + py * across - elev }
  }

  const prowBase = 95, prowTip = 445
  const topLeft0 = prowPt(prowBase, -44, 164), topRight0 = prowPt(prowBase, 44, 164)
  const topLeft1 = prowPt(prowTip,  -9,  168), topRight1 = prowPt(prowTip,  9,  168)
  const tipPoint = prowPt(prowTip + 14, 0, 170)

  const botLeft0 = prowPt(prowBase, -52, 32),  botRight0 = prowPt(prowBase, 52, 32)
  const botLeft1 = prowPt(prowTip,  -12, 30),  botRight1 = prowPt(prowTip,  12, 30)
  const botTip   = prowPt(prowTip + 12, 0, 30)

  // Deep cliff shadow cast onto the lower terraces beneath the jutting prow!
  pg.save()
  pg.fillStyle = 'rgba(16, 20, 18, 0.42)'
  pg.beginPath()
  pg.moveTo(botLeft0.x + 12, botLeft0.y + 8)
  pg.lineTo(botTip.x + 36, botTip.y + 18)
  pg.lineTo(botRight0.x + 42, botRight0.y + 24)
  pg.closePath(); pg.fill()

  // Sheer shadowed southwest/south vertical rock cliff face of the Jutting Prow!
  const cliffS = pg.createLinearGradient(topRight0.x, topRight0.y, botRight1.x, botRight1.y)
  cliffS.addColorStop(0, '#9fa2a6'); cliffS.addColorStop(0.45, '#686b70'); cliffS.addColorStop(1, '#3b3e42')
  pg.fillStyle = cliffS; pg.strokeStyle = '#2d3034'; pg.lineWidth = 2
  pg.beginPath()
  pg.moveTo(topRight0.x, topRight0.y); pg.lineTo(topRight1.x, topRight1.y); pg.lineTo(tipPoint.x, tipPoint.y)
  pg.lineTo(botTip.x, botTip.y); pg.lineTo(botRight1.x, botRight1.y); pg.lineTo(botRight0.x, botRight0.y)
  pg.closePath(); pg.fill(); pg.stroke()

  // Craggy sheer cliff facets & rocky strata ribs along the prow cliff wall (Picture 3 & 4!)
  for (let i = 1; i <= 14; i++) {
    const f = i / 15, along = prowBase + (prowTip - prowBase) * f
    const hw = mtProwHalfW(along)
    const pT = prowPt(along, hw, 164 + f * 4), pB = prowPt(along, hw + 5, 30)
    pg.strokeStyle = i % 2 ? 'rgba(30,32,36,0.48)' : 'rgba(210,214,220,0.28)'
    pg.lineWidth = 2.4
    pg.beginPath(); pg.moveTo(pT.x, pT.y); pg.lineTo(pB.x + (i % 3 - 1) * 5, pB.y); pg.stroke()
  }

  // Sunlit northeast/left visible cliff flank
  const cliffN = pg.createLinearGradient(topLeft0.x, topLeft0.y, botLeft1.x, botLeft1.y)
  cliffN.addColorStop(0, '#d2d4d6'); cliffN.addColorStop(1, '#7c8086')
  pg.fillStyle = cliffN
  pg.beginPath()
  pg.moveTo(topLeft0.x, topLeft0.y); pg.lineTo(topLeft1.x, topLeft1.y); pg.lineTo(tipPoint.x, tipPoint.y)
  pg.lineTo(botTip.x, botTip.y); pg.lineTo(botLeft1.x, botLeft1.y); pg.lineTo(botLeft0.x, botLeft0.y)
  pg.closePath(); pg.fill()

  // Gleaming white marble top promenade deck of the Jutting Prow! (Walkable by Aragorn, Legolas & Gondor troops!)
  const deckG = pg.createLinearGradient(topLeft0.x, topLeft0.y, tipPoint.x, tipPoint.y)
  deckG.addColorStop(0, '#f5f2e6'); deckG.addColorStop(0.65, '#eae5d8'); deckG.addColorStop(1, '#ffffff')
  pg.fillStyle = deckG; pg.strokeStyle = '#6c685c'; pg.lineWidth = 2.2
  pg.beginPath()
  pg.moveTo(topLeft0.x, topLeft0.y); pg.lineTo(topLeft1.x, topLeft1.y); pg.lineTo(tipPoint.x, tipPoint.y)
  pg.lineTo(topRight1.x, topRight1.y); pg.lineTo(topRight0.x, topRight0.y)
  pg.closePath(); pg.fill(); pg.stroke()

  // Crisp carved white stone parapets & golden Gondor banner finial at the dramatic prow tip!
  pg.strokeStyle = '#fffdf6'; pg.lineWidth = 4.2
  pg.beginPath()
  pg.moveTo(topLeft0.x, topLeft0.y - 3); pg.lineTo(topLeft1.x, topLeft1.y - 3); pg.lineTo(tipPoint.x, tipPoint.y - 4)
  pg.lineTo(topRight1.x, topRight1.y - 3); pg.lineTo(topRight0.x, topRight0.y - 3)
  pg.stroke()

  // Paving lines along the prow promenade
  pg.strokeStyle = 'rgba(130, 124, 108, 0.28)'; pg.lineWidth = 1.2
  for (let along = prowBase + 24; along < prowTip; along += 26) {
    const hw = mtProwHalfW(along) - 2
    const aL = prowPt(along, -hw, 165), aR = prowPt(along, hw, 165)
    pg.beginPath(); pg.moveTo(aL.x, aL.y); pg.lineTo(aR.x, aR.y); pg.stroke()
  }
  pg.restore()

  mtLayers = { base: baseL.cv, prow: prowL.cv, ox, oy, BW, BH }
  return mtLayers
}

function drawMinasTirithBase() {
  const L = buildMinasTirithLayers()
  c.drawImage(L.base, MT.x - L.ox, MT.y - L.oy, L.BW, L.BH)
}

function drawMinasTirithProw() {
  const L = buildMinasTirithLayers()
  c.drawImage(L.prow, MT.x - L.ox, MT.y - L.oy, L.BW, L.BH)
}

// Render the 4 photorealistic 3D Osgiliath Ruin landmarks along both banks of the River Anduin!
function drawOsgiliathRuin(r) {
  const im = osgArt[r.kind]
  if (!im?.naturalWidth) return
  const w = r.w, h = w * im.height / im.width
  c.save()
  ellipse(r.x + 8, r.y + h * .18, w * .44, h * .16, 'rgba(14,18,14,0.34)')
  c.translate(r.x, r.y + h * .24)
  if (r.flip) c.scale(-1, 1)
  paintSprite(c, im, -w / 2, -h, w, h)
  c.restore()
}
