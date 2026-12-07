// High-Resolution Multi-Level Playable Minas Tirith (4 Concentric Elevated Levels +
// Iconic Black Outer Wall + Carved Traversable Grand Stairways + Photorealistic Craggy
// Jutting Prow Cliff Pier & Tower of Ecthelion + Osgiliath Ruins along the River Anduin!).
const MT = { x: 2050, y: 1060, ry: 0.72, prowAng: 0.56 }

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

const MT_WALLS = [
  { rIn: 580, rOut: 620, h: 48, dark: true,  fromLvl: 0, toLvl: 1 },
  { rIn: 414, rOut: 442, h: 46, dark: false, fromLvl: 1, toLvl: 2 },
  { rIn: 268, rOut: 296, h: 44, dark: false, fromLvl: 2, toLvl: 3 },
  { rIn: 136, rOut: 162, h: 44, dark: false, fromLvl: 3, toLvl: 4 }
]

const MT_STAIRS = [
  { id: 'gate',    wallIdx: 0, aCenter: 0.56,  halfSpan: 0.145, rStart: 632, rEnd: 568, fromElev: 0,   toElev: 30,  isGate: true,  label: 'Great Gate' },
  { id: 's12_w',   wallIdx: 1, aCenter: 2.38,  halfSpan: 0.165, rStart: 454, rEnd: 402, fromElev: 30,  toElev: 74,  isGate: false, label: 'West Stairway' },
  { id: 's12_e',   wallIdx: 1, aCenter: -0.08, halfSpan: 0.165, rStart: 454, rEnd: 402, fromElev: 30,  toElev: 74,  isGate: false, label: 'East Stairway' },
  { id: 's23_sw',  wallIdx: 2, aCenter: 1.72,  halfSpan: 0.195, rStart: 308, rEnd: 256, fromElev: 74,  toElev: 118, isGate: false, label: 'South-West Stairway' },
  { id: 's23_ne',  wallIdx: 2, aCenter: -0.52, halfSpan: 0.195, rStart: 308, rEnd: 256, fromElev: 74,  toElev: 118, isGate: false, label: 'North-East Stairway' },
  { id: 's34_cit', wallIdx: 3, aCenter: 2.28,  halfSpan: 0.255, rStart: 174, rEnd: 124, fromElev: 118, toElev: 164, isGate: false, label: 'Citadel Stairway' }
]

function mtIsMountainBack(a, r) {
  return r > 155 && r < 635 && angDiff(a, -1.60) > -0.82 && angDiff(a, -1.60) < 0.74
}

function mtProwCoords(p) {
  const dx = p.x - MT.x, dy = p.y - MT.y
  const ax = Math.cos(MT.prowAng), ay = Math.sin(MT.prowAng) * MT.ry
  const alen = Math.hypot(ax, ay), ux = ax / alen, uy = ay / alen
  return { along: dx * ux + dy * uy, across: -dx * uy + dy * ux, ux, uy }
}
function mtProwHalfW(along) {
  const f = clamp((along - 110) / 335, 0, 1)
  return 44 * (1 - f * 0.78)
}
function isOnProwDeck(p) {
  const { along, across } = mtProwCoords(p)
  return along >= 95 && along <= 425 && Math.abs(across) <= mtProwHalfW(along) - 6
}
function isInProwCliffWall(p) {
  const { r } = mtPolar(p)
  if (r < 142 || r > 416) return false
  const { along, across } = mtProwCoords(p)
  if (along < 128 || along > 425) return false
  const hw = mtProwHalfW(along)
  return Math.abs(across) >= hw - 9 && Math.abs(across) <= hw + 20
}
function mtStairAt(p) {
  const { r, a } = mtPolar(p)
  for (const st of MT_STAIRS) {
    if (r >= st.rEnd && r <= st.rStart && Math.abs(angDiff(a, st.aCenter)) <= st.halfSpan) return st
  }
  return null
}
function mtLevelAt(p) {
  if (isOnProwDeck(p)) return 4
  const { r } = mtPolar(p)
  if (r <= 148) return 4
  if (r <= 282) return 3
  if (r <= 428) return 2
  if (r <= 600) return 1
  return 0
}
function mtElevationAt(p) {
  if (isOnProwDeck(p)) return 164
  const st = mtStairAt(p), { r } = mtPolar(p)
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
function mtRangeBonus(u) {
  if (!u || !D[u.k][4] || D[u.k][4] < 120) return 0
  const lvl = mtLevelAt(u)
  return lvl === 4 ? 120 : lvl === 3 ? 95 : lvl === 2 ? 55 : lvl === 1 ? 20 : 0
}
function mtIsWallBlocked(p) {
  const { r, a } = mtPolar(p)
  if (r > 635) return false
  if (mtIsMountainBack(a, r)) return true
  if (isOnProwDeck(p)) return false
  if (isInProwCliffWall(p)) return true
  if (mtStairAt(p)) return false
  for (const w of MT_WALLS) if (r >= w.rIn && r <= w.rOut) return true
  return false
}
function mtValidBuildSpot(p, k) {
  const { r, a } = mtPolar(p)
  if (k === 1) return r >= 540 && r <= 720
  if (r <= 635) {
    if (mtIsMountainBack(a, r) || isOnProwDeck(p) || isInProwCliffWall(p)) return false
    for (const st of MT_STAIRS) {
      if (r >= st.rEnd - 34 && r <= st.rStart + 34 && Math.abs(angDiff(a, st.aCenter)) <= st.halfSpan + 0.12) return false
    }
    const { along, across } = mtProwCoords(p)
    if (along >= 80 && along <= 450 && Math.abs(across) <= mtProwHalfW(along) + 46) return false
    const pad = D[k][1] > 140 ? 20 : 12
    const onL1 = r >= 448 + pad && r <= 576 - pad
    const onL2 = r >= 304 + pad && r <= 410 - pad
    const onL3 = r >= 172 + pad && r <= 264 - pad
    return onL1 || onL2 || onL3
  }
  if (GOOD_CITY_BUILDINGS.has(k)) return false
  return true
}

// Curated unobstructed build plazas on Levels 1, 2 & 3 (all cleanly clear of the Jutting Prow & stairs!)
const MT_CITY_SLOTS = [
  // Level 1 (Lower Ward)
  { lvl: 1, r: 514, a: 1.48 },
  { lvl: 1, r: 514, a: 1.98 },
  { lvl: 1, r: 516, a: 2.86 },
  { lvl: 1, r: 516, a: -0.50 },
  { lvl: 1, r: 516, a: 0.16 },
  { lvl: 1, r: 516, a: 0.98 },
  // Level 2 (Garrison Ward)
  { lvl: 2, r: 358, a: 1.24 },
  { lvl: 2, r: 358, a: 2.84 },
  { lvl: 2, r: 358, a: -0.58 },
  { lvl: 2, r: 358, a: 0.10 },
  // Level 3 (High Ward — crystal clear unobstructed spots!)
  { lvl: 3, r: 218, a: 2.74 },
  { lvl: 3, r: 218, a: 1.45 },
  { lvl: 3, r: 218, a: -0.14 }
].map(s => ({ ...s, ...mtPt(s.r, s.a) }))

// ---- OSGILIATH RUINS LANDMARKS ON EXACT WEST & EAST BANKS OF THE RIVER ANDUIN ----
// River Anduin center: y=1500 -> x=4220 (w=3955, e=4485); y=1800 -> x=4085 (w=3835, e=4335);
// y=2150 -> x=3920 (w=3650, e=4190); y=2450 -> x=3775 (w=3495, e=4055).
const osgArt = {
  dome: img('osg_dome.png'),
  bridge: img('osg_bridge.png'),
  tower: img('osg_tower.png'),
  arch: img('osg_arch.png')
}
const OSGILIATH_RUINS = [
  // WEST BANK (Pelennor side — framing Sauron's two Osgiliath barge landing slips cleanly without overlapping!)
  { kind: 'dome',   x: 3670, y: 1475, w: 215, flip: false },
  { kind: 'bridge', x: 3930, y: 1585, w: 235, flip: false }, // Shattered west bridge pier jutting into the river!
  { kind: 'arch',   x: 3485, y: 2030, w: 185, flip: false }, // Dry west-bank Osgiliath archway between landings!
  { kind: 'tower',  x: 3255, y: 2465, w: 175, flip: false },
  { kind: 'arch',   x: 3960, y: 1120, w: 170, flip: true  },
  // EAST BANK (Mordor staging shore across the River Anduin!)
  { kind: 'bridge', x: 4480, y: 1645, w: 235, flip: true  }, // Shattered east bridge pier facing west pier!
  { kind: 'tower',  x: 4580, y: 1965, w: 185, flip: true  },
  { kind: 'dome',   x: 4380, y: 2330, w: 215, flip: true  },
  { kind: 'tower',  x: 4840, y: 1180, w: 175, flip: false }
]

// ---- HIGH-RESOLUTION PHOTOREALISTIC STONE-TEXTURED MINAS TIRITH RENDERER ----
let mtLayers = null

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
  const BW = 1660, BH = 1420
  const ox = BW / 2, oy = BH / 2 + 130

  function makeLayer() {
    const cv = document.createElement('canvas'); cv.width = BW; cv.height = BH
    return { cv, g: cv.getContext('2d') }
  }
  const baseL = makeLayer(), g = baseL.g
  const prowL = makeLayer(), pg = prowL.g
  const marbleTex = g.createPattern(makeMarblePattern(222, 217, 204, 18), 'repeat')
  const rockTex = pg.createPattern(makeMarblePattern(122, 124, 126, 30), 'repeat')
  const darkRockTex = g.createPattern(makeMarblePattern(84, 86, 90, 26), 'repeat')

  function lp(r, a, elev = 0) {
    return { x: ox + Math.cos(a) * r, y: oy + Math.sin(a) * r * MT.ry - elev }
  }

  // 0. Soft sculpted Mount Mindolluin rear rock buttress seamlessly anchoring Minas Tirith into the mountainside
  g.save()
  const mtnG = g.createRadialGradient(ox, oy - 360, 40, ox, oy - 310, 460)
  mtnG.addColorStop(0, 'rgba(92,94,96,0.92)')
  mtnG.addColorStop(0.55, 'rgba(72,74,72,0.68)')
  mtnG.addColorStop(1, 'rgba(68,72,56,0.0)')
  g.fillStyle = mtnG
  g.beginPath(); g.ellipse(ox, oy - 330, 560, 270, 0, Math.PI, Math.PI * 2); g.lineTo(ox + 560, oy - 160); g.lineTo(ox - 560, oy - 160); g.closePath(); g.fill()
  for (let i = 0; i < 14; i++) {
    const a = -2.30 + i * 0.108
    const topP = lp(250 + (i % 3) * 45, a, 145 + Math.sin(i * 1.4) * 32)
    const midP = lp(460 + (i % 2) * 35, a + .04, 52 + (i % 3) * 16)
    const botP = lp(595, a - .02, 12)
    g.fillStyle = i % 2 ? 'rgba(186,188,190,0.34)' : 'rgba(54,58,64,0.38)'
    g.beginPath(); g.moveTo(topP.x, topP.y); g.lineTo(midP.x, midP.y); g.lineTo(botP.x, botP.y); g.closePath(); g.fill()
  }
  g.restore()

  function drawTier(rOuter, rInner, elevTop, elevBot, isBlackWall, wallIdx) {
    const steps = 180
    const aStart = -0.88, aEnd = Math.PI + 0.74

    // 1. Soft ambient drop shadow cast below wall
    g.save()
    g.beginPath()
    for (let i = 0; i <= steps; i++) {
      const a = aStart + (aEnd - aStart) * (i / steps), p = lp(rOuter + 24, a, elevBot)
      if (i === 0) g.moveTo(p.x + 14, p.y + 12); else g.lineTo(p.x + 14, p.y + 12)
    }
    for (let i = steps; i >= 0; i--) {
      const a = aStart + (aEnd - aStart) * (i / steps), p = lp(Math.max(20, rInner), a, elevBot)
      g.lineTo(p.x, p.y)
    }
    g.closePath(); g.fillStyle = 'rgba(16, 20, 15, 0.38)'; g.fill(); g.restore()

    // 2. Curved vertical ashlar masonry cliff wall face (extruded down from elevTop to elevBot)
    g.save()
    for (let i = 0; i < steps; i++) {
      const a0 = aStart + (aEnd - aStart) * (i / steps), a1 = aStart + (aEnd - aStart) * ((i + 1) / steps)
      const aMid = (a0 + a1) * .5
      if (wallIdx === 0 && Math.abs(angDiff(aMid, 0.56)) < 0.135) continue
      const t0 = lp(rOuter, a0, elevTop), t1 = lp(rOuter, a1, elevTop)
      const b0 = lp(rOuter, a0, elevBot), b1 = lp(rOuter, a1, elevBot)
      const sun = 0.5 + 0.5 * Math.cos(aMid - 2.35)
      const wobble = Math.sin(i * 4.7) * 5
      let col
      if (isBlackWall) {
        const v = Math.round(28 + sun * 34 + wobble * .4)
        col = `rgb(${v},${v + 4},${v + 12})`
      } else {
        const rC = Math.round(162 + sun * 72 + wobble)
        const gC = Math.round(158 + sun * 70 + wobble)
        const bC = Math.round(148 + sun * 64 + wobble)
        col = `rgb(${rC},${gC},${bC})`
      }
      g.fillStyle = col
      g.beginPath(); g.moveTo(t0.x, t0.y); g.lineTo(t1.x, t1.y); g.lineTo(b1.x, b1.y); g.lineTo(b0.x, b0.y); g.closePath(); g.fill()

      // Carved stone buttresses & masonry courses
      if (i % 4 === 0) {
        g.strokeStyle = isBlackWall ? 'rgba(12,14,20,0.68)' : 'rgba(84,82,74,0.38)'
        g.lineWidth = 2.2
        g.beginPath(); g.moveTo(t0.x, t0.y); g.lineTo(b0.x, b0.y); g.stroke()
      }
      for (const frac of [.33, .67]) {
        g.strokeStyle = isBlackWall ? 'rgba(85,95,112,0.22)' : 'rgba(98,94,84,0.22)'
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
    // Warm sunlight to cool shadow directional shading across the terrace
    const shadeG = g.createLinearGradient(ox - rOuter, oy - rOuter * .7 - elevTop, ox + rOuter, oy + rOuter * .7 - elevTop)
    shadeG.addColorStop(0, 'rgba(255,250,234,0.28)')
    shadeG.addColorStop(0.55, 'rgba(218,210,192,0.08)')
    shadeG.addColorStop(1, 'rgba(94,88,76,0.26)')
    g.fillStyle = shadeG; g.fill()

    g.clip()
    // Ambient occlusion shadow band along the base of the next inner wall!
    if (rInner > 0) {
      g.strokeStyle = 'rgba(42, 40, 34, 0.28)'; g.lineWidth = 16
      g.beginPath(); g.ellipse(ox, oy - elevTop, rInner + 8, (rInner + 8) * MT.ry, 0, aStart, aEnd); g.stroke()
    }
    // Weathered ashlar stone paving joints
    g.strokeStyle = 'rgba(96, 90, 78, 0.22)'; g.lineWidth = 1.1
    for (let rr = rInner + 20; rr < rOuter - 6; rr += 24) {
      g.beginPath(); g.ellipse(ox, oy - elevTop, rr, rr * MT.ry, 0, aStart, aEnd); g.stroke()
    }
    for (let a = aStart; a <= aEnd; a += 0.13) {
      const p0 = lp(rInner, a, elevTop), p1 = lp(rOuter, a, elevTop)
      g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke()
    }
    g.restore()

    // 4. Carved crenellated stone parapet & merlons
    g.save()
    for (let i = 0; i < steps; i++) {
      const a0 = aStart + (aEnd - aStart) * (i / steps), a1 = aStart + (aEnd - aStart) * ((i + 1) / steps), aMid = (a0 + a1) * .5
      if (wallIdx === 0 && Math.abs(angDiff(aMid, 0.56)) < 0.135) continue
      if (MT_STAIRS.some(st => st.wallIdx === wallIdx && Math.abs(angDiff(aMid, st.aCenter)) < st.halfSpan * .92)) continue
      const p0 = lp(rOuter, a0, elevTop), p1 = lp(rOuter, a1, elevTop)
      g.strokeStyle = isBlackWall ? '#cbc6ba' : '#f4f0e4'; g.lineWidth = 6.5
      g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke()
      if (i % 2 === 0) {
        g.fillStyle = '#faf6ec'; g.strokeStyle = '#625d52'; g.lineWidth = 1
        g.fillRect(p0.x - 3.5, p0.y - 7.5, 7, 7); g.strokeRect(p0.x - 3.5, p0.y - 7.5, 7, 7)
      }
    }
    g.restore()

    // 5. Shaded 3D cylindrical Gondorian marble bastion turrets with slate-blue spire roofs (Picture 2!)
    const turretCount = wallIdx === 0 ? 11 : wallIdx === 1 ? 9 : wallIdx === 2 ? 7 : 5
    for (let i = 0; i < turretCount; i++) {
      const a = aStart + 0.18 + (aEnd - aStart - 0.36) * (i / Math.max(1, turretCount - 1))
      if (wallIdx === 0 && Math.abs(angDiff(a, 0.56)) < 0.2) continue
      if (Math.abs(angDiff(a, MT.prowAng)) < 0.16 && wallIdx > 0) continue
      if (MT_STAIRS.some(st => st.wallIdx === wallIdx && Math.abs(angDiff(a, st.aCenter)) < st.halfSpan + 0.08)) continue
      const p = lp(rOuter - 2, a, elevTop), tw = 18, th = 30
      // Cylindrical 3D lit marble tower drum
      const drumG = g.createLinearGradient(p.x - tw / 2, 0, p.x + tw / 2, 0)
      drumG.addColorStop(0, '#f8f5ec'); drumG.addColorStop(.45, '#dfd9ca'); drumG.addColorStop(1, '#8c887d')
      g.fillStyle = drumG; g.strokeStyle = '#4f4c44'; g.lineWidth = 1.2
      g.fillRect(p.x - tw / 2, p.y - th, tw, th + 6); g.strokeRect(p.x - tw / 2, p.y - th, tw, th + 6)
      // Arrow slit & machicolation rim
      g.fillStyle = '#252628'; g.fillRect(p.x - 1.5, p.y - th + 10, 3, 8)
      g.fillStyle = '#ede8da'; g.fillRect(p.x - tw * .58, p.y - th - 2, tw * 1.16, 4)
      // Shaded slate-blue conical spire roof
      const roofG = g.createLinearGradient(p.x - tw * .7, 0, p.x + tw * .7, 0)
      roofG.addColorStop(0, '#5a7ea0'); roofG.addColorStop(.5, '#344e68'); roofG.addColorStop(1, '#1a2736')
      g.fillStyle = roofG; g.strokeStyle = '#182430'
      g.beginPath(); g.moveTo(p.x - tw * .72, p.y - th - 1); g.lineTo(p.x, p.y - th - 29); g.lineTo(p.x + tw * .72, p.y - th - 1); g.closePath()
      g.fill(); g.stroke()
    }
  }

  drawTier(605, 425, 30,  0,   true,  0)
  drawTier(432, 278, 74,  30,  false, 1)
  drawTier(286, 146, 118, 74,  false, 2)
  drawTier(152, 0,   164, 118, false, 3)

  // Court of the Fountain & White Tree Courtyard on Level 4 Summit (Picture 4!)
  g.save()
  const cf = lp(34, 0.56, 164)
  g.fillStyle = '#52783a'; g.strokeStyle = '#ece8dc'; g.lineWidth = 4
  g.beginPath(); g.ellipse(cf.x, cf.y, 64, 44, 0, 0, Math.PI * 2); g.fill(); g.stroke()
  g.strokeStyle = '#f2efe4'; g.lineWidth = 7
  g.beginPath(); g.moveTo(cf.x - 62, cf.y); g.lineTo(cf.x + 62, cf.y); g.moveTo(cf.x, cf.y - 42); g.lineTo(cf.x, cf.y + 42); g.stroke()
  g.restore()

  // Carved Marble Grand Stairways connecting every level!
  for (const st of MT_STAIRS) {
    if (st.isGate) continue
    const numSteps = 12, span = st.halfSpan * 0.92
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
      g.strokeStyle = '#585348'; g.lineWidth = 9.5; g.beginPath(); g.moveTo(bBot.x, bBot.y); g.lineTo(bTop.x, bTop.y); g.stroke()
      g.strokeStyle = '#faf6eb'; g.lineWidth = 5.5; g.beginPath(); g.moveTo(bBot.x, bBot.y - 3); g.lineTo(bTop.x, bTop.y - 3); g.stroke()
    }
  }

  // ---- LAYER 1: PHOTOREALISTIC CRAGGY ROCK & WHITE MARBLE JUTTING PROW PIER (Pictures 2, 3 & 4!) ----
  const ax = Math.cos(MT.prowAng), ay = Math.sin(MT.prowAng) * MT.ry, alen = Math.hypot(ax, ay)
  const ux = ax / alen, uy = ay / alen, px = -uy, py = ux
  function prowPt(along, across, elev) {
    return { x: ox + ux * along + px * across, y: oy + uy * along + py * across - elev }
  }

  const prowBase = 95, prowTip = 445
  const topLeft0 = prowPt(prowBase, -44, 164), topRight0 = prowPt(prowBase, 44, 164)
  const topLeft1 = prowPt(prowTip,  -9,  168), topRight1 = prowPt(prowTip,  9,  168)
  const tipPoint = prowPt(prowTip + 16, 0, 170)

  const botLeft0 = prowPt(prowBase, -56, 30),  botRight0 = prowPt(prowBase, 56, 30)
  const botLeft1 = prowPt(prowTip,  -16, 30),  botRight1 = prowPt(prowTip,  16, 30)
  const botTip   = prowPt(prowTip + 14, 0, 30)

  // Deep grounded shadow cast by the colossal rock prow onto the lower wards!
  pg.save()
  pg.fillStyle = 'rgba(14, 18, 16, 0.44)'
  pg.beginPath(); pg.moveTo(botLeft0.x + 14, botLeft0.y + 8); pg.lineTo(botTip.x + 38, botTip.y + 20); pg.lineTo(botRight0.x + 48, botRight0.y + 26); pg.closePath(); pg.fill()

  // Craggy sheer natural mountain limestone cliff face on the south-facing side of the Jutting Prow!
  pg.save()
  pg.beginPath()
  pg.moveTo(topRight0.x, topRight0.y); pg.lineTo(topRight1.x, topRight1.y); pg.lineTo(tipPoint.x, tipPoint.y)
  pg.lineTo(botTip.x, botTip.y); pg.lineTo(botRight1.x, botRight1.y); pg.lineTo(botRight0.x, botRight0.y)
  pg.closePath()
  pg.fillStyle = rockTex; pg.fill()
  pg.clip()
  // Sculpted angular rocky mountain crag facets & deep vertical strata crevices (Picture 3 & 4!)
  const cliffGrad = pg.createLinearGradient(topRight0.x, topRight0.y, botRight1.x, botRight1.y)
  cliffGrad.addColorStop(0, 'rgba(180,178,172,0.45)'); cliffGrad.addColorStop(.55, 'rgba(92,94,96,0.52)'); cliffGrad.addColorStop(1, 'rgba(42,45,48,0.72)')
  pg.fillStyle = cliffGrad; pg.fillRect(0, 0, BW, BH)
  for (let i = 0; i < 18; i++) {
    const f0 = i / 18, f1 = (i + 1) / 18
    const a0 = prowBase + (prowTip - prowBase) * f0, a1 = prowBase + (prowTip - prowBase) * f1
    const hw0 = mtProwHalfW(a0), hw1 = mtProwHalfW(a1)
    const pT0 = prowPt(a0, hw0, 164 + f0 * 5), pT1 = prowPt(a1, hw1, 164 + f1 * 5)
    const midOff = Math.sin(i * 3.7) * 9
    const pM = prowPt((a0 + a1) * .5, (hw0 + hw1) * .5 + 5, 96 + midOff)
    const pB0 = prowPt(a0, hw0 + 10, 30), pB1 = prowPt(a1, hw1 + 10, 30)
    // Upper lit rocky facet
    pg.fillStyle = i % 2 ? 'rgba(205,202,194,0.28)' : 'rgba(58,60,64,0.34)'
    pg.beginPath(); pg.moveTo(pT0.x, pT0.y); pg.lineTo(pT1.x, pT1.y); pg.lineTo(pM.x, pM.y); pg.closePath(); pg.fill()
    // Lower shadowed cliff buttress
    pg.fillStyle = i % 2 ? 'rgba(44,46,50,0.42)' : 'rgba(138,136,130,0.22)'
    pg.beginPath(); pg.moveTo(pM.x, pM.y); pg.lineTo(pB1.x, pB1.y); pg.lineTo(pB0.x, pB0.y); pg.closePath(); pg.fill()
    // Jagged vertical fissure line
    pg.strokeStyle = 'rgba(26,28,32,0.48)'; pg.lineWidth = 1.6
    pg.beginPath(); pg.moveTo(pT0.x, pT0.y); pg.lineTo(pM.x, pM.y); pg.lineTo(pB0.x, pB0.y); pg.stroke()
  }
  // Carved white marble masonry cornice supporting the top promenade edge (Picture 4!)
  pg.strokeStyle = '#ddd7c8'; pg.lineWidth = 8
  pg.beginPath(); pg.moveTo(topRight0.x, topRight0.y + 4); pg.lineTo(topRight1.x, topRight1.y + 4); pg.lineTo(tipPoint.x, tipPoint.y + 4); pg.stroke()
  pg.restore()

  // Outline crisp rocky prow silhouette
  pg.strokeStyle = '#383a3c'; pg.lineWidth = 2
  pg.beginPath(); pg.moveTo(topRight0.x, topRight0.y); pg.lineTo(topRight1.x, topRight1.y); pg.lineTo(tipPoint.x, tipPoint.y)
  pg.lineTo(botTip.x, botTip.y); pg.lineTo(botRight1.x, botRight1.y); pg.lineTo(botRight0.x, botRight0.y); pg.stroke()

  // Gleaming textured white marble promenade deck atop the Jutting Prow (walkable!)
  pg.save()
  pg.beginPath()
  pg.moveTo(topLeft0.x, topLeft0.y); pg.lineTo(topLeft1.x, topLeft1.y); pg.lineTo(tipPoint.x, tipPoint.y)
  pg.lineTo(topRight1.x, topRight1.y); pg.lineTo(topRight0.x, topRight0.y); pg.closePath()
  pg.fillStyle = marbleTex; pg.fill()
  const deckLight = pg.createLinearGradient(topLeft0.x, topLeft0.y, tipPoint.x, tipPoint.y)
  deckLight.addColorStop(0, 'rgba(255,252,242,0.42)'); deckLight.addColorStop(1, 'rgba(255,255,250,0.68)')
  pg.fillStyle = deckLight; pg.fill()
  pg.strokeStyle = '#6c6658'; pg.lineWidth = 2; pg.stroke()

  // Stone paving joints & white carved battlements along BOTH edges of the Jutting Prow promenade!
  pg.strokeStyle = 'rgba(116,110,96,0.28)'; pg.lineWidth = 1.2
  for (let along = prowBase + 22; along < prowTip; along += 24) {
    const hw = mtProwHalfW(along) - 2
    const aL = prowPt(along, -hw, 165), aR = prowPt(along, hw, 165)
    pg.beginPath(); pg.moveTo(aL.x, aL.y); pg.lineTo(aR.x, aR.y); pg.stroke()
    // Crenellation merlon piers along prow railing!
    pg.fillStyle = '#fcf9f0'; pg.strokeStyle = '#666054'; pg.lineWidth = 1
    pg.fillRect(aR.x - 3, aR.y - 7, 6, 6); pg.strokeRect(aR.x - 3, aR.y - 7, 6, 6)
    pg.fillRect(aL.x - 3, aL.y - 7, 6, 6); pg.strokeRect(aL.x - 3, aL.y - 7, 6, 6)
  }
  // Golden White-Tree finial spire at the dramatic ship-prow tip!
  pg.strokeStyle = '#fffcf2'; pg.lineWidth = 3.5
  pg.beginPath(); pg.moveTo(topLeft0.x, topLeft0.y - 3); pg.lineTo(topLeft1.x, topLeft1.y - 3); pg.lineTo(tipPoint.x, tipPoint.y - 4)
  pg.lineTo(topRight1.x, topRight1.y - 3); pg.lineTo(topRight0.x, topRight0.y - 3); pg.stroke()
  pg.fillStyle = '#e8c458'; pg.beginPath(); pg.arc(tipPoint.x, tipPoint.y - 6, 4.5, 0, Math.PI * 2); pg.fill()
  pg.restore()
  pg.restore()

  mtLayers = { base: baseL.cv, prow: prowL.cv, ox, oy, BW, BH }
  return mtLayers
}

function pickCityPoint(raw) {
  if (!raw || Math.abs(raw.x - MT.x) > 760 || Math.abs(raw.y - MT.y) > 740) return raw
  const p4 = { x: raw.x, y: raw.y + 164 }
  if (mtLevelAt(p4) === 4 && (isOnProwDeck(p4) || mtPolar(p4).r <= 142)) return p4
  const p3 = { x: raw.x, y: raw.y + 118 }, pol3 = mtPolar(p3)
  if (pol3.r >= 156 && pol3.r <= 278 && !mtIsMountainBack(pol3.a, pol3.r) && !isInProwCliffWall(p3)) return p3
  const p2 = { x: raw.x, y: raw.y + 74 }, pol2 = mtPolar(p2)
  if (pol2.r >= 292 && pol2.r <= 424 && !mtIsMountainBack(pol2.a, pol2.r) && !isInProwCliffWall(p2)) return p2
  const p1 = { x: raw.x, y: raw.y + 30 }, pol1 = mtPolar(p1)
  if (pol1.r >= 436 && pol1.r <= 596 && !mtIsMountainBack(pol1.a, pol1.r)) return p1
  return raw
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
