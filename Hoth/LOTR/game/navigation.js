// Pelennor Fields 7200x4000 navigation grid (288x160 @ 25px), Distant River Anduin banks,
// Mount Mindolluin cliffs, Multi-Level Minas Tirith dynamic walls & stair routing, and Pelennor trenches.
const cell = typeof TERRAIN_CELL !== 'undefined' ? TERRAIN_CELL : 25
const cols = typeof TERRAIN_GRID_COLS !== 'undefined' ? TERRAIN_GRID_COLS : 288
const rows = typeof TERRAIN_GRID_ROWS !== 'undefined' ? TERRAIN_GRID_ROWS : 160
const terrainType = new Uint8Array(cols * rows) // 0=land, 1=River Anduin water, 2=Mount Mindolluin, 3=Minas Tirith wall
const openGround = new Uint8Array(cols * rows)
const flows = new Map()

const tile = p => clamp(Math.floor(p.y / cell), 0, rows - 1) * cols + clamp(Math.floor(p.x / cell), 0, cols - 1)
const centre = i => ({ x: (i % cols + .5) * cell, y: (Math.floor(i / cols) + .5) * cell })
const isWaterAt = p => terrainType[tile(p)] === 1
const isMountainAt = p => terrainType[tile(p)] === 2
const isLandAt = p => openGround[tile(p)] === 1

// Decode terrain grid AND carve exact Multi-Level Minas Tirith dynamic walls & traversable stair corridors!
function rebuildNavGrid() {
  flows.clear()
  if (typeof TERRAIN_GRID_B64 !== 'string') { openGround.fill(1); return }
  const bin = atob(TERRAIN_GRID_B64)
  for (let i = 0; i < terrainType.length; i++) {
    let val = (bin.charCodeAt(i >> 2) >> ((i & 3) * 2)) & 3
    const p = centre(i)
    const pol = typeof mtPolar === 'function' ? mtPolar(p) : null
    if (pol && pol.r <= 790) {
      // Inside Minas Tirith's exact footprint, use authoritative multi-level obtuse mountain & wall geometry!
      if (typeof mtIsWallBlocked === 'function' && mtIsWallBlocked(p)) {
        val = (typeof mtIsMountainBack === 'function' && mtIsMountainBack(pol.a, pol.r)) ? 2 : 3
      } else {
        val = 0
      }
    }
    // Keep all Minas Tirith stairways & Jutting Prow Deck cleanly open!
    if (typeof mtStairAt === 'function' && mtStairAt(p)) val = 0
    if (typeof isOnProwDeck === 'function' && isOnProwDeck(p)) val = 0
    terrainType[i] = val
    openGround[i] = val === 0 ? 1 : 0
  }
}
rebuildNavGrid()

// Exact mathematical River Anduin channel matching build_river_map.py (7200x4000)!
function riverCenterXAt(y) {
  const yn = clamp(y / MH, 0, 1)
  return 6480 - 1520 * yn + 175 * Math.sin(yn * Math.PI * 2.10 + 0.30) - 70 * Math.sin(yn * Math.PI * 4.1)
}
function riverHalfWidthAt(y) {
  const yn = clamp(y / MH, 0, 1)
  const narrow = Math.exp(-(((yn - 0.55) / 0.14) ** 2))
  return 310 - 44 * narrow + 28 * Math.sin(yn * Math.PI * 3.0)
}
function riverWestShoreX(y) { return riverCenterXAt(y) - riverHalfWidthAt(y) }
function isWestOfRiver(p) { return p.x < riverCenterXAt(p.y) }

// Snap cleanly to the nearest dry land cell STRICTLY ON THE WEST (Pelennor/Osgiliath) BANK of the River Anduin!
function accessibleWestBank(p) {
  if (openGround[tile(p)] && isWestOfRiver(p)) return { x: clamp(p.x, 30, MW - 30), y: clamp(p.y, 30, MH - 30) }
  const target = { x: Math.min(p.x, riverWestShoreX(p.y) - 38), y: clamp(p.y, 60, MH - 60) }
  let best = Infinity, out = { x: 5120, y: 2250 }
  const cx = clamp(Math.floor(target.x / cell), 0, cols - 1)
  const cy = clamp(Math.floor(target.y / cell), 0, rows - 1)
  for (let rad = 0; rad <= 32; rad++) {
    for (let dy = -rad; dy <= rad; dy++) {
      const ny = cy + dy; if (ny < 0 || ny >= rows) continue
      for (let dx = -rad; dx <= rad; dx++) {
        if (rad > 0 && Math.abs(dx) !== rad && Math.abs(dy) !== rad) continue
        const nx = cx + dx; if (nx < 0 || nx >= cols) continue
        const idx = ny * cols + nx
        if (openGround[idx]) {
          const q = centre(idx)
          if (!isWestOfRiver(q)) continue
          const d = (target.x - q.x) ** 2 + (target.y - q.y) ** 2
          if (d < best) { best = d; out = q }
        }
      }
    }
    if (best < Infinity) return out
  }
  return out
}

// Check if point is a valid Osgiliath / River Anduin west-bank landing shore for Mordor War Barges!
function nearRiverWestBank(p, maxDist = 250) {
  if (!isLandAt(p) || !isWestOfRiver(p)) return false
  const cx = clamp(Math.floor(p.x / cell), 0, cols - 1)
  const cy = clamp(Math.floor(p.y / cell), 0, rows - 1)
  const rad = Math.ceil(maxDist / cell)
  for (let dy = -rad; dy <= rad; dy++) {
    const ny = cy + dy; if (ny < 0 || ny >= rows) continue
    for (let dx = -rad; dx <= rad; dx++) {
      const nx = cx + dx; if (nx < 0 || nx >= cols) continue
      if (dx * dx + dy * dy <= rad * rad && terrainType[ny * cols + nx] === 1) return true
    }
  }
  return false
}

// Eastern River Anduin launch point directly across the river so barge bow & bridge arrive facing the landmass!
function findRiverApproach(beachPt) {
  const dirX = 0.80, dirY = -0.58
  return {
    sx: clamp(beachPt.x + dirX * 610, 200, MW - 40),
    sy: clamp(beachPt.y + dirY * 610, 40, MH - 40),
    dirX, dirY
  }
}

function accessible(p) {
  if (openGround[tile(p)]) return { x: clamp(p.x, 30, MW - 30), y: clamp(p.y, 30, MH - 30) }
  let best = Infinity, out = { x: 2980, y: 1720 }
  const cx = clamp(Math.floor(p.x / cell), 0, cols - 1)
  const cy = clamp(Math.floor(p.y / cell), 0, rows - 1)
  for (let rad = 1; rad <= 46; rad++) {
    for (let dy = -rad; dy <= rad; dy++) {
      const ny = cy + dy; if (ny < 0 || ny >= rows) continue
      for (let dx = -rad; dx <= rad; dx++) {
        if (Math.abs(dx) !== rad && Math.abs(dy) !== rad) continue
        const nx = cx + dx; if (nx < 0 || nx >= cols) continue
        const idx = ny * cols + nx
        if (openGround[idx]) {
          const q = centre(idx), d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2
          if (d < best) { best = d; out = q }
        }
      }
    }
    if (best < Infinity) return out
  }
  return out
}

function clearLine(a, b) {
  let i = tile(a), end = tile(b)
  const dx = b.x - a.x, dy = b.y - a.y, sx = Math.sign(dx), sy = Math.sign(dy)
  const ix = dx ? cell / Math.abs(dx) : Infinity, iy = dy ? cell / Math.abs(dy) : Infinity
  let tx = dx ? ((i % cols + (sx > 0)) * cell - a.x) / dx : Infinity
  let ty = dy ? ((Math.floor(i / cols) + (sy > 0)) * cell - a.y) / dy : Infinity
  for (let n = 0; n <= cols + rows; n++) {
    if (!openGround[i]) return false
    if (i === end) return true
    if (tx < ty) { i += sx; tx += ix } else { i += sy * cols; ty += iy }
  }
  return false
}

function route(u, p) {
  if (isFlying(u) || clearLine(u, p)) return p
  const goal = tile(accessible(p))
  let flow = flows.get(goal)
  if (!flow) {
    flow = new Int32Array(openGround.length).fill(-1)
    const queue = [goal]
    flow[goal] = goal
    for (let n = 0; n < queue.length; n++) {
      const i = queue[n], ic = i % cols
      for (const j of [i - cols, i + cols, i - 1, i + 1, i - cols - 1, i - cols + 1, i + cols - 1, i + cols + 1]) {
        if (j < 0 || j >= openGround.length) continue
        const jc = j % cols
        if (Math.abs(ic - jc) > 1) continue
        const dx = jc - ic, dy = Math.floor(j / cols) - Math.floor(i / cols)
        if (dx && dy && (!openGround[i + dx] || !openGround[i + dy * cols])) continue
        if (openGround[j] && flow[j] < 0) { flow[j] = i; queue.push(j) }
      }
    }
    if (flows.size >= 36) flows.delete(flows.keys().next().value)
    flows.set(goal, flow)
  }
  let i = flow[tile(u)]
  if (i < 0) return accessible(u)
  for (let n = 0; n < 8 && i !== goal && clearLine(u, centre(flow[i])); n++) i = flow[i]
  return centre(i)
}

// Hand-painted Pelennor defensive earthwork ditches traced directly from pelennor_base_v3 on 7200x4000!
const trenchLines = [
  [[4310, 1140], [4560, 1460], [4735, 1860], [4635, 2240], [4430, 2545]],
  [[1960, 3260], [2380, 3440], [2860, 3490], [3340, 3380], [3620, 3220]],
  [[1120, 2320], [1340, 2720], [1760, 2945], [2210, 3045]]
].map((points, id) => {
  let length = 0
  const parts = points.slice(1).map(([x, y], i) => {
    const [ax, ay] = points[i], dx = x - ax, dy = y - ay, len = Math.hypot(dx, dy)
    const part = { ax, ay, tx: dx / len, ty: dy / len, len, start: length }
    length += len
    return part
  })
  const xs = points.map(p => p[0]), ys = points.map(p => p[1])
  return { id, parts, length, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
})

function alongTrench(id, at) {
  const line = trenchLines[id], s = clamp(at, 0, line.length)
  const p = line.parts.find(v => v.start + v.len >= s) || line.parts[line.parts.length - 1]
  return { x: p.ax + (s - p.start) * p.tx, y: p.ay + (s - p.start) * p.ty, tx: p.tx, ty: p.ty, line: id, at: s }
}

function trenchAt(p, r = 36, only = -1) {
  let best = null
  for (const line of trenchLines) {
    if (only >= 0 && line.id !== only || p.x < line.x0 - r || p.x > line.x1 + r || p.y < line.y0 - r || p.y > line.y1 + r) continue
    for (const v of line.parts) {
      const f = clamp((p.x - v.ax) * v.tx + (p.y - v.ay) * v.ty, 0, v.len)
      const x = v.ax + v.tx * f, y = v.ay + v.ty * f, d = Math.hypot(x - p.x, y - p.y)
      if (d <= r) { r = d; best = { x, y, d, line: line.id, at: v.start + f, tx: v.tx, ty: v.ty } }
    }
  }
  return best
}

const onFoot = u => [16, 17, 18, 19, 22, 23, 24, 25, 31, 32, 33, 34, 35, 36].includes(u.k)
const trenchAnchor = u => ({ x: u.x, y: u.y + 8 })
function trenchGoal(id, at) { const p = alongTrench(id, at); return { x: p.x, y: p.y - 8, line: id, at: p.at } }

function terrainOrder(u, p, i = 0, total = 1) {
  const q = onFoot(u) && trenchAt(p, 38)
  if (q) {
    const length = trenchLines[q.line].length
    const start = clamp(q.at - (total - 1) * 16, 0, Math.max(0, length - (total - 1) * 30))
    return trenchGoal(q.line, start + i * 30)
  }
  const colsG = Math.ceil(Math.sqrt(total))
  const spacing = D[u.k][1] > 90 ? 86 : D[u.k][1] > 55 ? 52 : 30
  const gx = (i % colsG - (colsG - 1) / 2) * spacing
  const gy = (Math.floor(i / colsG) - Math.floor((total - 1) / colsG) / 2) * spacing * .82
  const goal = { x: clamp(p.x + gx, 35, MW - 35), y: clamp(p.y + gy, 35, MH - 35) }
  return isFlying(u) ? goal : accessible(goal)
}

function groundHeight(x, y) {
  return typeof mtElevationAt === 'function' ? mtElevationAt({ x, y }) : 0
}

function trenchPath(u, goal) {
  if (goal.line === undefined || !onFoot(u)) return goal
  const here = trenchAt(trenchAnchor(u), 40, goal.line)
  if (!here) {
    const entry = trenchAt(trenchAnchor(u), Infinity, goal.line)
    return trenchGoal(entry.line, entry.at)
  }
  const delta = goal.at - here.at
  if (Math.abs(delta) < 14) return goal
  return trenchGoal(here.line, here.at + Math.sign(delta) * Math.min(16, Math.abs(delta)))
}

function terrainMove(u, dest, speed, dt, tracking) {
  if (u.mountedWallId) return // Mounted archers hold their battlements until dismounted!
  if (dist(u, dest) < 3) { if (dest === u.goal) u.goal = null; return }
  const waypoint = trenchPath(u, dest)
  const p = route(u, waypoint), d = dist(u, p)
  if (d < .0001) return
  const dx = (p.x - u.x) / d, dy = (p.y - u.y) / d
  let factor = 1
  if (!isFlying(u)) {
    const onStair = typeof mtStairAt === 'function' && !!mtStairAt(u)
    if (onStair) factor = .82
  }
  const v = Math.min(d, speed * factor * dt)
  if (!tracking) turn(u, p, dt)
  if ((u.depth || 0) > .35) u.stride += v
  else stepTrail(u, v)
  u.x += dx * v; u.y += dy * v; u.moving = true
  if (dest === u.goal && dist(u, dest) < 4) u.goal = null
}

function terrainUpdate(u, dt) {
  if (isFlying(u)) return
  if (u.mountedWallId) {
    // Keep archer perched cleanly atop their assigned curved wall battlement slot!
    const w = units.find(v => v.id === u.mountedWallId && v.h > 0 && !v.build)
    const sl = w && typeof wallSlotById === 'function' && wallSlotById(w.wallSlotId)
    if (!w || !sl) {
      // Wall destroyed! Drop archer safely onto terrace behind the wall!
      u.mountedWallId = null; u.wallSlotIdx = -1
      const safe = sl ? accessible({ x: sl.approachX, y: sl.approachY }) : accessible(u)
      u.x = safe.x; u.y = safe.y
    } else {
      const slot = sl.archerSlots[clamp(u.wallSlotIdx || 0, 0, sl.archerSlots.length - 1)]
      u.x = slot.x; u.y = slot.y; u.elevation = sl.elevTop; u.depth = 0; u.bank = null
      return
    }
  }
  if (!openGround[tile(u)]) {
    const p = accessible(u); u.x = p.x; u.y = p.y
  }
  u.elevation = groundHeight(u.x, u.y)
  if (!onFoot(u)) return
  const bank = trenchAt(trenchAnchor(u), 34)
  if (bank) u.bank = bank
  const target = bank ? clamp((33 - bank.d) / 22, 0, 1) : 0
  const old = u.depth || 0
  u.depth = clamp(old + clamp(target - old, -dt * 2.9, dt * 2.9), 0, 1)
  if (!u.depth && !bank) u.bank = null
}

function inTrench(u) { return !u.mountedWallId && (u.depth || 0) > .52 }
function trenchDefence(u) { return inTrench(u) ? .65 : 1 }

// Exact isometric vertical lift: smoothly raises units, mounted archers, wall trebuchets & buildings to their Minas Tirith elevation!
function terrainOffset(u) {
  const elev = u?.elevation !== undefined ? u.elevation : (typeof mtElevationAt === 'function' ? mtElevationAt(u) : groundHeight(u.x, u.y))
  return (u?.depth || 0) * 8 - elev
}

const MINAS_TIRITH_CENTER = { x: 2000, y: 1070 }
const MINAS_TIRITH_RADIUS = 790
function inMinasTirithCity(p) {
  return typeof mtLevelAt === 'function' ? mtLevelAt(p) >= 1 : dist(p, MINAS_TIRITH_CENTER) <= MINAS_TIRITH_RADIUS
}
