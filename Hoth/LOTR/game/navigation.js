// Pelennor Fields 5600x3200 navigation grid, surrounding lakes, Mount Mindolluin cliffs,
// earthwork cover ditches, and Minas Tirith city precinct geometry.
const cell = typeof TERRAIN_CELL !== 'undefined' ? TERRAIN_CELL : 25
const cols = typeof TERRAIN_GRID_COLS !== 'undefined' ? TERRAIN_GRID_COLS : 224
const rows = typeof TERRAIN_GRID_ROWS !== 'undefined' ? TERRAIN_GRID_ROWS : 128
const terrainType = new Uint8Array(cols * rows) // 0=land, 1=water, 2=mountain
const openGround = new Uint8Array(cols * rows)
const flows = new Map()

// Decode packed 2-bit terrain map generated directly from painted world.jpg
;(function initTerrainGrid(){
  if (typeof TERRAIN_GRID_B64 !== 'string') { openGround.fill(1); return }
  const bin = atob(TERRAIN_GRID_B64)
  for (let i = 0; i < terrainType.length; i++) {
    const val = (bin.charCodeAt(i >> 2) >> ((i & 3) * 2)) & 3
    terrainType[i] = val
    openGround[i] = val === 0 ? 1 : 0
  }
})()

const tile = p => clamp(Math.floor(p.y / cell), 0, rows - 1) * cols + clamp(Math.floor(p.x / cell), 0, cols - 1)
const centre = i => ({ x: (i % cols + .5) * cell, y: (Math.floor(i / cols) + .5) * cell })
const isWaterAt = p => terrainType[tile(p)] === 1
const isMountainAt = p => terrainType[tile(p)] === 2
const isLandAt = p => openGround[tile(p)] === 1

// Check if point is within coastal landing strip (walkable land within ~185px of lake water)
function nearLakeShore(p, maxDist = 200) {
  if (!isLandAt(p)) return false
  const cx = clamp(Math.floor(p.x / cell), 0, cols - 1)
  const cy = clamp(Math.floor(p.y / cell), 0, rows - 1)
  const rad = Math.ceil(maxDist / cell)
  for (let dy = -rad; dy <= rad; dy++) {
    const ny = cy + dy
    if (ny < 0 || ny >= rows) continue
    for (let dx = -rad; dx <= rad; dx++) {
      const nx = cx + dx
      if (nx < 0 || nx >= cols) continue
      if (dx * dx + dy * dy <= rad * rad && terrainType[ny * cols + nx] === 1) return true
    }
  }
  return false
}

// Find the closest deep-water approach vector across the surrounding lake toward beach point p
function findLakeSpawn(p) {
  let vx = 0, vy = 0, count = 0
  const cx = clamp(Math.floor(p.x / cell), 0, cols - 1)
  const cy = clamp(Math.floor(p.y / cell), 0, rows - 1)
  const rad = 16
  for (let dy = -rad; dy <= rad; dy++) {
    const ny = cy + dy
    if (ny < 0 || ny >= rows) continue
    for (let dx = -rad; dx <= rad; dx++) {
      const nx = cx + dx
      if (nx < 0 || nx >= cols) continue
      if (terrainType[ny * cols + nx] === 1) {
        vx += dx; vy += dy; count++
      }
    }
  }
  if (!count) {
    // Fallback outward from map center
    vx = p.x - MW * .42; vy = p.y - MH * .34
  }
  const len = Math.hypot(vx, vy) || 1
  const dirX = vx / len, dirY = vy / len
  // Start 760px out in the lake along that outward water normal
  return {
    sx: clamp(p.x + dirX * 780, -180, MW + 180),
    sy: clamp(p.y + dirY * 780, -140, MH + 140),
    dirX, dirY
  }
}

function accessible(p) {
  if (openGround[tile(p)]) return { x: clamp(p.x, 30, MW - 30), y: clamp(p.y, 30, MH - 30) }
  let best = Infinity, out = { x: 2480, y: 1480 }
  const cx = clamp(Math.floor(p.x / cell), 0, cols - 1)
  const cy = clamp(Math.floor(p.y / cell), 0, rows - 1)
  // Fast expanding ring search before full fallback
  for (let rad = 1; rad <= 36; rad++) {
    for (let dy = -rad; dy <= rad; dy++) {
      const ny = cy + dy
      if (ny < 0 || ny >= rows) continue
      for (let dx = -rad; dx <= rad; dx++) {
        if (Math.abs(dx) !== rad && Math.abs(dy) !== rad) continue
        const nx = cx + dx
        if (nx < 0 || nx >= cols) continue
        const idx = ny * cols + nx
        if (openGround[idx]) {
          const q = centre(idx)
          const d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2
          if (d < best) { best = d; out = q }
        }
      }
    }
    if (best < Infinity) return out
  }
  for (let i = 0; i < openGround.length; i++) if (openGround[i]) {
    const q = centre(i), d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2
    if (d < best) { best = d; out = q }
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
    if (flows.size >= 28) flows.delete(flows.keys().next().value)
    flows.set(goal, flow)
  }
  let i = flow[tile(u)]
  if (i < 0) return accessible(u)
  for (let n = 0; n < 10 && i !== goal && clearLine(u, centre(flow[i])); n++) i = flow[i]
  return centre(i)
}

// Traced Pelennor defensive earthwork ditches visible on world.jpg (infantry & archer cover!)
const trenchLines = [
  // Eastern Rammas ditch arc
  [[4010, 740], [4180, 960], [4310, 1180], [4260, 1440], [4090, 1690], [3920, 1820]],
  // Southern Pelennor defensive ditch
  [[1820, 2360], [2160, 2490], [2540, 2515], [2920, 2440], [3220, 2310]],
  // Southwestern ridge ditch
  [[1040, 1540], [1160, 1790], [1340, 1990], [1640, 2110], [2020, 2120]]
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

function trenchAt(p, r = 38, only = -1) {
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

const onFoot = u => [16, 17, 18, 19, 22, 23, 24, 25, 31, 32, 33, 34, 35].includes(u.k)
const trenchAnchor = u => ({ x: u.x, y: u.y + 8 })
function trenchGoal(id, at) {
  const p = alongTrench(id, at)
  return { x: p.x, y: p.y - 8, line: id, at: p.at }
}

function terrainOrder(u, p, i = 0, total = 1) {
  const q = onFoot(u) && trenchAt(p, 40)
  if (q) {
    const length = trenchLines[q.line].length
    const start = clamp(q.at - (total - 1) * 16, 0, Math.max(0, length - (total - 1) * 30))
    return trenchGoal(q.line, start + i * 30)
  }
  const colsG = Math.ceil(Math.sqrt(total))
  const spacing = D[u.k][1] > 90 ? 92 : D[u.k][1] > 55 ? 56 : 34
  const gx = (i % colsG - (colsG - 1) / 2) * spacing
  const gy = (Math.floor(i / colsG) - Math.floor((total - 1) / colsG) / 2) * spacing * .82
  const goal = { x: clamp(p.x + gx, 35, MW - 35), y: clamp(p.y + gy, 35, MH - 35) }
  return isFlying(u) ? goal : accessible(goal)
}

// Gentle Pelennor hillside elevation (Minas Tirith terrace rises cleanly above the fields)
const hillFields = [
  [2180, 960, 620, 390, 58],
  [1680, 940, 340, 240, 44],
  [2800, 950, 280, 210, 24],
  [2480, 1340, 360, 220, 26],
  [1450, 1520, 280, 190, 20],
  [3650, 1480, 340, 240, 18]
]
function groundHeight(x, y) {
  let h = 0
  for (const [cx, cy, rx, ry, z] of hillFields) {
    const dx = (x - cx) / rx
    if (Math.abs(dx) >= 1) continue
    const dy = (y - cy) / ry, r = 1 - dx * dx - dy * dy
    if (r > 0) h += z * r * r
  }
  return h
}

function trenchPath(u, goal) {
  if (goal.line === undefined || !onFoot(u)) return goal
  const here = trenchAt(trenchAnchor(u), 42, goal.line)
  if (!here) {
    const entry = trenchAt(trenchAnchor(u), Infinity, goal.line)
    return trenchGoal(entry.line, entry.at)
  }
  const delta = goal.at - here.at
  if (Math.abs(delta) < 14) return goal
  return trenchGoal(here.line, here.at + Math.sign(delta) * Math.min(16, Math.abs(delta)))
}

function terrainMove(u, dest, speed, dt, tracking) {
  if (dist(u, dest) < 3) { if (dest === u.goal) u.goal = null; return }
  const waypoint = trenchPath(u, dest)
  const p = route(u, waypoint), d = dist(u, p)
  if (d < .0001) return
  const dx = (p.x - u.x) / d, dy = (p.y - u.y) / d
  let factor = 1
  if (!isFlying(u)) {
    const h = groundHeight(u.x, u.y)
    const grade = (groundHeight(u.x + dx * 18, u.y + dy * 18) - h) / 18
    factor = clamp(1 - grade * .55, .62, 1.15)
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
  if (!openGround[tile(u)]) {
    const p = accessible(u); u.x = p.x; u.y = p.y
  }
  u.elevation = groundHeight(u.x, u.y)
  if (!onFoot(u)) return
  const bank = trenchAt(trenchAnchor(u), 36)
  if (bank) u.bank = bank
  const target = bank ? clamp((35 - bank.d) / 22, 0, 1) : 0
  const old = u.depth || 0
  u.depth = clamp(old + clamp(target - old, -dt * 2.9, dt * 2.9), 0, 1)
  if (!u.depth && !bank) u.bank = null
}

function inTrench(u) { return (u.depth || 0) > .52 }
function trenchDefence(u) { return inTrench(u) ? .65 : 1 }
function terrainOffset(u) { return (u.depth || 0) * 8 - (u.elevation || 0) * .09 }

// Minas Tirith City Precinct radius: Good production buildings must be built inside Minas Tirith!
const MINAS_TIRITH_CENTER = { x: 2180, y: 980 }
const MINAS_TIRITH_RADIUS = 880
function inMinasTirithCity(p) {
  const ct = citadel() || MINAS_TIRITH_CENTER
  return dist(p, ct) <= MINAS_TIRITH_RADIUS
}
