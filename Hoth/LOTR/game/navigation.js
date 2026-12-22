// Pelennor Fields 7200x4000 navigation grid (288x160 @ 25px), Distant River Anduin banks,
// Mount Mindolluin cliffs, Multi-Level Minas Tirith dynamic walls & stair routing, and Pelennor trenches.
// Pro RTS Optimisations:
// - Pre-allocated zero-GC Int32Array BFS queue & unrolled 8-way integer traversal (~10x faster BFS)
// - Shared coarse-snapped squad flow fields (20 units share 1 BFS instead of 20!) + 96-entry LRU cache
// - Per-unit staggered waypoint caching (u._nav) + per-tick BFS frame budget (zero movement order hitches!)
const cell = typeof TERRAIN_CELL !== 'undefined' ? TERRAIN_CELL : 25
const cols = typeof TERRAIN_GRID_COLS !== 'undefined' ? TERRAIN_GRID_COLS : 288
const rows = typeof TERRAIN_GRID_ROWS !== 'undefined' ? TERRAIN_GRID_ROWS : 160
const totalCells = cols * rows
const terrainType = new Uint8Array(totalCells) // 0=land, 1=River Anduin water, 2=Mount Mindolluin, 3=Minas Tirith wall
const openGround = new Uint8Array(totalCells)
const flows = new Map()
const _bfsQ = new Int32Array(totalCells)
let navGen = 0
let _bfsBuiltThisTick = 0
const _BFS_TICK_BUDGET = 2
function resetNavTickBudget() { _bfsBuiltThisTick = 0 }
let osgBridgeRebuilt = false

// Exact walkable corridor over the rebuilt Mordor Bridge of Osgiliath (connects East Bank -> West Bank!)
const OSG_BRIDGE = { x0: 5190, y0: 1945, x1: 6040, y1: 2102, halfW: 36 }
function isOnRebuiltOsgBridge(x, y) {
  if (!osgBridgeRebuilt) return false
  if (x < OSG_BRIDGE.x0 || x > OSG_BRIDGE.x1) return false
  const f = (x - OSG_BRIDGE.x0) / (OSG_BRIDGE.x1 - OSG_BRIDGE.x0)
  const cy = OSG_BRIDGE.y0 + (OSG_BRIDGE.y1 - OSG_BRIDGE.y0) * f
  return Math.abs(y - cy) <= OSG_BRIDGE.halfW
}

// Visual elevation (px upward) so troops march squarely ON TOP of the stone bridgeheads & plank deck!
function osgBridgeLift(u) {
  if (!osgBridgeRebuilt || !u || !D[u.k]?.[3] || (typeof isFlying === 'function' && isFlying(u))) return 0
  if (u.x < 5160 || u.x > 6070) return 0
  const f = clamp((u.x - OSG_BRIDGE.x0) / (OSG_BRIDGE.x1 - OSG_BRIDGE.x0), 0, 1)
  const cy = OSG_BRIDGE.y0 + (OSG_BRIDGE.y1 - OSG_BRIDGE.y0) * f
  const dy = Math.abs(u.y - cy)
  if (dy > 62) return 0
  // Smooth trapezoidal ramp up west stone arch (5160..5320), flat across deck (5320..5910), ramp down east bank (5910..6070)
  const rampW = clamp((u.x - 5160) / 160, 0, 1)
  const rampE = clamp((6070 - u.x) / 160, 0, 1)
  const lat = dy <= 42 ? 1 : clamp((62 - dy) / 20, 0, 1)
  return 108 * Math.min(rampW, rampE) * lat
}

const tileXY = (x, y) => {
  let c0 = (x / cell) | 0; if (c0 < 0) c0 = 0; else if (c0 >= cols) c0 = cols - 1
  let r0 = (y / cell) | 0; if (r0 < 0) r0 = 0; else if (r0 >= rows) r0 = rows - 1
  return r0 * cols + c0
}
const tile = p => tileXY(p.x, p.y)
const centre = i => ({ x: (i % cols + .5) * cell, y: (((i / cols) | 0) + .5) * cell })
const isWaterAt = p => terrainType[tile(p)] === 1
const isMountainAt = p => terrainType[tile(p)] === 2
const isLandAt = p => openGround[tile(p)] === 1

// Decode terrain grid AND carve exact Multi-Level Minas Tirith dynamic walls & traversable stair corridors!
function rebuildNavGrid() {
  flows.clear()
  navGen++
  if (typeof TERRAIN_GRID_B64 !== 'string') { openGround.fill(1); return }
  const bin = atob(TERRAIN_GRID_B64)
  const hasMt = typeof mtPolar === 'function'
  const tmp = { x: 0, y: 0 }
  for (let r = 0; r < rows; r++) {
    tmp.y = (r + .5) * cell
    const rowOff = r * cols
    for (let cx = 0; cx < cols; cx++) {
      const i = rowOff + cx
      tmp.x = (cx + .5) * cell
      let val = (bin.charCodeAt(i >> 2) >> ((i & 3) * 2)) & 3
      if (hasMt && Math.abs(tmp.x - MT.x) <= 840 && Math.abs(tmp.y - MT.y) <= 620) {
        const pol = mtPolar(tmp)
        if (pol.r <= 820) {
          if (mtIsWallBlocked(tmp)) {
            val = mtIsMountainBack(pol.a, pol.r) ? 2 : 3
          } else {
            val = 0
          }
          if (mtStairAt(tmp) || isOnProwDeck(tmp)) val = 0
          if (typeof mtInGateFlankSolid === 'function' && mtInGateFlankSolid(tmp.x, tmp.y)) val = 3
        }
      }
      if (typeof isOnRebuiltOsgBridge === 'function' && isOnRebuiltOsgBridge(tmp.x, tmp.y)) {
        val = 0
      }
      terrainType[i] = val
      openGround[i] = val === 0 ? 1 : 0
    }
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

function accessibleWestBank(p) {
  if (openGround[tile(p)] && isWestOfRiver(p)) return { x: clamp(p.x, 30, MW - 30), y: clamp(p.y, 30, MH - 30) }
  const target = { x: Math.min(p.x, riverWestShoreX(p.y) - 38), y: clamp(p.y, 60, MH - 60) }
  let best = Infinity, out = { x: 5120, y: 2250 }
  const cx = clamp((target.x / cell) | 0, 0, cols - 1)
  const cy = clamp((target.y / cell) | 0, 0, rows - 1)
  for (let rad = 0; rad <= 32; rad++) {
    for (let dy = -rad; dy <= rad; dy++) {
      const ny = cy + dy; if (ny < 0 || ny >= rows) continue
      for (let dx = -rad; dx <= rad; dx++) {
        if (rad > 0 && Math.abs(dx) !== rad && Math.abs(dy) !== rad) continue
        const nx = cx + dx; if (nx < 0 || nx >= cols) continue
        const idx = ny * cols + nx
        if (openGround[idx]) {
          const qx = (nx + .5) * cell, qy = (ny + .5) * cell
          if (qx >= riverCenterXAt(qy)) continue
          const d = (target.x - qx) * (target.x - qx) + (target.y - qy) * (target.y - qy)
          if (d < best) { best = d; out = { x: qx, y: qy } }
        }
      }
    }
    if (best < Infinity) return out
  }
  return out
}

function nearRiverWestBank(p, maxDist = 250) {
  if (!isLandAt(p) || !isWestOfRiver(p)) return false
  const cx = clamp((p.x / cell) | 0, 0, cols - 1)
  const cy = clamp((p.y / cell) | 0, 0, rows - 1)
  const rad = Math.ceil(maxDist / cell), rad2 = rad * rad
  for (let dy = -rad; dy <= rad; dy++) {
    const ny = cy + dy; if (ny < 0 || ny >= rows) continue
    for (let dx = -rad; dx <= rad; dx++) {
      const nx = cx + dx; if (nx < 0 || nx >= cols) continue
      if (dx * dx + dy * dy <= rad2 && terrainType[ny * cols + nx] === 1) return true
    }
  }
  return false
}

function findRiverApproach(beachPt) {
  const dirX = 0.80, dirY = -0.58
  return {
    sx: clamp(beachPt.x + dirX * 610, 200, MW - 40),
    sy: clamp(beachPt.y + dirY * 610, 40, MH - 40),
    dirX, dirY
  }
}

function accessibleTile(px, py) {
  const t0 = tileXY(px, py)
  if (openGround[t0]) return t0
  let best = Infinity, bestIdx = tileXY(2980, 1720)
  const cx = clamp((px / cell) | 0, 0, cols - 1)
  const cy = clamp((py / cell) | 0, 0, rows - 1)
  for (let rad = 1; rad <= 46; rad++) {
    for (let dy = -rad; dy <= rad; dy++) {
      const ny = cy + dy; if (ny < 0 || ny >= rows) continue
      const rowOff = ny * cols
      for (let dx = -rad; dx <= rad; dx++) {
        if (Math.abs(dx) !== rad && Math.abs(dy) !== rad) continue
        const nx = cx + dx; if (nx < 0 || nx >= cols) continue
        const idx = rowOff + nx
        if (openGround[idx]) {
          const qx = (nx + .5) * cell - px, qy = (ny + .5) * cell - py
          const d = qx * qx + qy * qy
          if (d < best) { best = d; bestIdx = idx }
        }
      }
    }
    if (best < Infinity) return bestIdx
  }
  return bestIdx
}

function accessible(p) {
  if (openGround[tile(p)]) return { x: clamp(p.x, 30, MW - 30), y: clamp(p.y, 30, MH - 30) }
  return centre(accessibleTile(p.x, p.y))
}

function clearLineXY(ax, ay, bx, by) {
  let i = tileXY(ax, ay), end = tileXY(bx, by)
  const dx = bx - ax, dy = by - ay
  const sx = dx > 0 ? 1 : dx < 0 ? -1 : 0
  const sy = dy > 0 ? 1 : dy < 0 ? -1 : 0
  const ix = dx ? cell / Math.abs(dx) : Infinity
  const iy = dy ? cell / Math.abs(dy) : Infinity
  let tx = dx ? (((i % cols) + (sx > 0 ? 1 : 0)) * cell - ax) / dx : Infinity
  let ty = dy ? ((((i / cols) | 0) + (sy > 0 ? 1 : 0)) * cell - ay) / dy : Infinity
  const maxSteps = cols + rows
  for (let n = 0; n <= maxSteps; n++) {
    if (!openGround[i]) return false
    if (i === end) return true
    if (tx < ty) { i += sx; tx += ix } else { i += sy * cols; ty += iy }
  }
  return false
}
function clearLine(a, b) { return clearLineXY(a.x, a.y, b.x, b.y) }

// Zero-allocation typed-array BFS flow field builder (~10x faster than JS Array push + spread!)
function buildFlowField(goal) {
  const flow = new Int32Array(totalCells)
  flow.fill(-1)
  flow[goal] = goal
  let head = 0, tail = 0
  _bfsQ[tail++] = goal
  const og = openGround, C = cols, R1 = rows - 1, C1 = cols - 1
  while (head < tail) {
    const i = _bfsQ[head++]
    const ir = (i / C) | 0
    const ic = i - ir * C
    const up = ir > 0, dn = ir < R1, lt = ic > 0, rt = ic < C1
    const oU = up && og[i - C]
    const oD = dn && og[i + C]
    const oL = lt && og[i - 1]
    const oR = rt && og[i + 1]
    if (oU && flow[i - C] < 0) { flow[i - C] = i; _bfsQ[tail++] = i - C }
    if (oD && flow[i + C] < 0) { flow[i + C] = i; _bfsQ[tail++] = i + C }
    if (oL && flow[i - 1] < 0) { flow[i - 1] = i; _bfsQ[tail++] = i - 1 }
    if (oR && flow[i + 1] < 0) { flow[i + 1] = i; _bfsQ[tail++] = i + 1 }
    if (oU && oL && og[i - C - 1] && flow[i - C - 1] < 0) { flow[i - C - 1] = i; _bfsQ[tail++] = i - C - 1 }
    if (oU && oR && og[i - C + 1] && flow[i - C + 1] < 0) { flow[i - C + 1] = i; _bfsQ[tail++] = i - C + 1 }
    if (oD && oL && og[i + C - 1] && flow[i + C - 1] < 0) { flow[i + C - 1] = i; _bfsQ[tail++] = i + C - 1 }
    if (oD && oR && og[i + C + 1] && flow[i + C + 1] < 0) { flow[i + C + 1] = i; _bfsQ[tail++] = i + C + 1 }
  }
  if (flows.size >= 96) flows.delete(flows.keys().next().value)
  flows.set(goal, flow)
  return flow
}

// Coarse-snap distant goals onto a 3x3 cluster grid so moving squads share ONE flow field!
function flowKeyFor(goal, u, p) {
  const dx = p.x - u.x, dy = p.y - u.y
  if (dx * dx + dy * dy < 9025) return goal // within 95px: exact goal tile!
  const gr = (goal / cols) | 0
  const gc = goal - gr * cols
  const sr = Math.min(rows - 1, ((gr / 3) | 0) * 3 + 1)
  const sc = Math.min(cols - 1, ((gc / 3) | 0) * 3 + 1)
  const snapped = sr * cols + sc
  return openGround[snapped] ? snapped : goal
}

function route(u, p) {
  if (isFlying(u)) return p
  const nowT = typeof t === 'number' ? t : 0
  let nav = u._nav
  // Reuse cached steering waypoint if still valid & not yet reached!
  if (nav && nav.gen === navGen && Math.abs(nav.gx - p.x) < 28 && Math.abs(nav.gy - p.y) < 28 && nowT < nav.expT) {
    const ddx = nav.wp.x - u.x, ddy = nav.wp.y - u.y
    if (ddx * ddx + ddy * ddy > 484) return nav.wp
  }

  // Fast direct sightline check
  if (clearLineXY(u.x, u.y, p.x, p.y)) {
    if (!nav) nav = u._nav = { gen: navGen, gx: p.x, gy: p.y, expT: nowT + .14 + (u.id % 5) * .018, wp: { x: p.x, y: p.y } }
    else { nav.gen = navGen; nav.gx = p.x; nav.gy = p.y; nav.expT = nowT + .14 + (u.id % 5) * .018; nav.wp.x = p.x; nav.wp.y = p.y }
    return nav.wp
  }

  const goal = accessibleTile(p.x, p.y)
  const key = flowKeyFor(goal, u, p)
  let flow = flows.get(key)
  if (flow) {
    // LRU touch
    flows.delete(key); flows.set(key, flow)
  } else if (_bfsBuiltThisTick < _BFS_TICK_BUDGET) {
    _bfsBuiltThisTick++
    flow = buildFlowField(key)
  } else {
    // Amortized frame budget reached: wait 1 tick (16ms) using previous waypoint or hold (NEVER walk straight through walls!)
    if (nav && nav.gen === navGen) return nav.wp
    return u
  }

  const ui = tileXY(u.x, u.y)
  let i = flow[ui]
  if (i < 0) return accessible(u)
  // Smooth string-pull up to 8 flow steps ahead with ZERO object allocations!
  for (let n = 0; n < 8 && i !== key; n++) {
    const nxt = flow[i]
    if (nxt < 0) break
    const nx = (nxt % cols + .5) * cell
    const ny = (((nxt / cols) | 0) + .5) * cell
    if (!clearLineXY(u.x, u.y, nx, ny)) break
    i = nxt
  }
  const wx = (i % cols + .5) * cell
  const wy = (((i / cols) | 0) + .5) * cell
  const ttl = .16 + (u.id % 5) * .022
  if (!nav) nav = u._nav = { gen: navGen, gx: p.x, gy: p.y, expT: nowT + ttl, wp: { x: wx, y: wy } }
  else { nav.gen = navGen; nav.gx = p.x; nav.gy = p.y; nav.expT = nowT + ttl; nav.wp.x = wx; nav.wp.y = wy }
  return nav.wp
}

// Hand-painted Pelennor defensive earthwork ditches traced accurately to ground_macro_bak.webp on 7200x4000!
// Kept cleanly split where Pelennor roads cross so no trench cuts across a roadbed.
const trenchLines = [
  // East Pelennor upper curve (left of Osgiliath)
  [[4375, 1020], [4565, 1260], [4725, 1480], [4765, 1745], [4715, 2005]],
  // East Pelennor lower spur
  [[4585, 2245], [4495, 2415], [4355, 2555]],
  // South Pelennor sweeping curve
  [[1960, 3260], [2160, 3400], [2440, 3505], [2740, 3545], [3040, 3475], [3320, 3380], [3595, 3225]],
  // West Pelennor NW arc (stops cleanly at the diagonal road)
  [[1055, 2130], [1195, 2360], [1345, 2610], [1500, 2765]],
  // West Pelennor SE arc (continues cleanly east of the diagonal road)
  [[1755, 2910], [1985, 2975], [2200, 3005]]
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
  for (let li = 0; li < trenchLines.length; li++) {
    const line = trenchLines[li]
    if (only >= 0 && line.id !== only || p.x < line.x0 - r || p.x > line.x1 + r || p.y < line.y0 - r || p.y > line.y1 + r) continue
    for (let pi = 0; pi < line.parts.length; pi++) {
      const v = line.parts[pi]
      const f = clamp((p.x - v.ax) * v.tx + (p.y - v.ay) * v.ty, 0, v.len)
      const x = v.ax + v.tx * f, y = v.ay + v.ty * f, d = Math.hypot(x - p.x, y - p.y)
      if (d <= r) { r = d; best = { x, y, d, line: line.id, at: v.start + f, tx: v.tx, ty: v.ty } }
    }
  }
  return best
}

const ON_FOOT_SET = new Set([16, 17, 18, 19, 22, 23, 24, 25, 31, 32, 33, 34, 35, 36])
const onFoot = u => ON_FOOT_SET.has(u.k)
const _trenchPt = { x: 0, y: 0 }
const trenchAnchor = u => { _trenchPt.x = u.x; _trenchPt.y = u.y + 8; return _trenchPt }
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
  if (u.mountedWallId) return
  if (dist(u, dest) < 3) { if (dest === u.goal) u.goal = null; return }
  const waypoint = trenchPath(u, dest)
  const p = route(u, waypoint), d = dist(u, p)
  if (d < .0001) return
  const dx = (p.x - u.x) / d, dy = (p.y - u.y) / d
  let factor = 1
  if (!isFlying(u) && Math.abs(u.x - MT.x) <= 800 && Math.abs(u.y - MT.y) <= 580) {
    if (typeof mtStairAt === 'function' && mtStairAt(u)) factor = .82
  }
  // Crisp heavy-armored start-up ramp for Sauron (no slow-motion crawl when approaching destination!)
  if (u.k === 39) {
    u._moveRamp = Math.min(1, (u._moveRamp || 0) + dt / .26)
    const easeIn = .42 + .58 * (u._moveRamp * u._moveRamp * (3 - 2 * u._moveRamp))
    const goalDist = dest === u.goal ? dist(u, dest) : 999
    const brake = goalDist < 10 ? Math.max(.78, goalDist / 10) : 1
    factor *= easeIn * brake
  }
  const v = Math.min(d, speed * factor * dt)
  let nx = u.x + dx * v, ny = u.y + dy * v
  if (!isFlying(u)) {
    const canStep = (px, py) => openGround[tileXY(px, py)] && !(typeof mtInGateFlankSolid === 'function' && mtInGateFlankSolid(px, py))
    if (!canStep(nx, ny)) {
      if (canStep(u.x, u.y)) {
        // Hard wall collision with smooth axis wall-slide toward the open archway (NEVER clip through walls or flanking towers!)
        u._nav = null
        if (canStep(nx, u.y)) { ny = u.y }
        else if (canStep(u.x, ny)) { nx = u.x }
        else return
      } else if (typeof mtInGateFlankSolid === 'function' && mtInGateFlankSolid(nx, ny) && !mtInGateFlankSolid(u.x, u.y)) {
        u._nav = null
        return
      }
    }
  }
  if (typeof mtEnemyBlockedByGate === 'function') {
    const blkGate = mtEnemyBlockedByGate(u, { x: nx, y: ny })
    if (blkGate) {
      if (!u.target || u.target.h <= 0 || u.target.enemy === u.enemy || dist(u, u.target) > (D[u.k][4] || 42) + D[u.target.k][1] * .42) {
        u.target = blkGate
      }
      turn(u, blkGate, dt)
      return
    }
  }
  if (!tracking && !(u.k === 45 && u.siegePhase === 'push')) turn(u, p, dt)
  if ((u.depth || 0) > .35) u.stride += v
  else stepTrail(u, v)
  u.x = nx; u.y = ny; u.moving = true
  if (dest === u.goal && dist(u, dest) < 4) u.goal = null
}

function terrainUpdate(u, dt) {
  if (isFlying(u) || (u.k === 45 && u.dockedWallId)) return
  if (u.mountedWallId) {
    const w = typeof getUnitById === 'function' ? getUnitById(u.mountedWallId) : units.find(v => v.id === u.mountedWallId && v.h > 0 && !v.build)
    const sl = (w && w.h > 0 && !w.build && typeof wallSlotById === 'function') ? wallSlotById(w.wallSlotId) : null
    if (u.wallRing == null && sl) u.wallRing = sl.wallIdx
    if (u.wallAngle == null && sl) u.wallAngle = sl.archerSlots[clamp(u.wallSlotIdx || 0, 0, sl.archerSlots.length - 1)].a
    if (u.wallLane == null) u.wallLane = u.wallRing === 0 ? ((u.id % 5) - 2) * 7 : 0
    // Smooth visible descent down an interior stone wall-access staircase onto the city streets!
    if (u.wallDescent && u.wallDescent.phase === 'downStairs') {
      const ds = u.wallDescent
      const stepSpeed = Math.max(0.95, ((D[u.k][3] || 65) / 56))
      ds.prog = Math.min(1, ds.prog + dt * stepSpeed)
      const rCur = ds.rTop + (ds.rStreet - ds.rTop) * ds.prog
      const pos = mtPt(rCur, ds.aStair)
      const prevX = u.x, prevY = u.y
      u.x = pos.x; u.y = pos.y
      u.elevation = ds.elevTop + (ds.elevDeck - ds.elevTop) * ds.prog
      u.moving = true
      u.stride = (u.stride || 0) + Math.hypot(u.x - prevX, u.y - prevY) + dt * 28
      u.facing = Math.atan2(ds.streetPt.y - ds.topPt.y, ds.streetPt.x - ds.topPt.x)
      u.depth = 0; u.bank = null
      if (ds.prog >= 1) {
        const land = accessible(ds.streetPt)
        u.mountedWallId = null; u.wallSlotIdx = -1; u.wallRing = null; u.wallAngle = null; u.wallGoalAngle = null; u.mountedArchId = null
        u.x = land.x; u.y = land.y; u.elevation = groundHeight(u.x, u.y)
        if (ds.finalTarget && ds.finalTarget.h > 0) u.target = ds.finalTarget
        if (ds.finalGoal) u.goal = ds.finalGoal
        u.wallDescent = null
      }
      return
    }
    let info = (u.wallRing != null && u.wallAngle != null && typeof mtWallWalkInfoAt === 'function')
      ? mtWallWalkInfoAt(u.wallRing, u.wallAngle, u.wallLane) : { ok: false }
    if (!info.ok) {
      u.mountedWallId = null; u.wallSlotIdx = -1; u.wallRing = null; u.wallAngle = null; u.wallGoalAngle = null; u.mountedArchId = null; u.wallDescent = null
      const safe = sl ? accessible({ x: sl.approachX, y: sl.approachY }) : accessible(u)
      u.x = safe.x; u.y = safe.y
    } else {
      // Smooth continuous multi-lane parapet & gently-arched bridge walking for Gondor & Mordor troops!
      if (u.wallGoalLane != null && Math.abs(u.wallGoalLane - u.wallLane) > 0.4) {
        const dl = u.wallGoalLane - u.wallLane
        u.wallLane += Math.sign(dl) * Math.min(Math.abs(dl), 36 * dt)
      }
      if (u.wallGoalAngle != null) {
        const da = u.wallGoalAngle - u.wallAngle
        const spd = (D[u.k][3] || 70) * (u.frenzyUntil > t ? 1.25 : 1) * .96
        const maxStepA = (spd * dt) / Math.max(180, info.rWalk)
        if (Math.abs(da) <= maxStepA + 0.005) {
          const finInfo = mtWallWalkInfoAt(u.wallRing, u.wallGoalAngle, u.wallLane)
          if (finInfo.ok) { u.wallAngle = u.wallGoalAngle; info = finInfo }
          u.wallGoalAngle = null
          // Reached the head of an interior wall access staircase to descend onto the streets!
          if (u.wallDescent && u.wallDescent.phase === 'walkToStair') {
            u.wallDescent.phase = 'downStairs'
            u.wallDescent.prog = 0
          }
        } else {
          const nextA = u.wallAngle + Math.sign(da) * maxStepA
          const nextInfo = mtWallWalkInfoAt(u.wallRing, nextA, u.wallLane)
          if (nextInfo.ok) {
            const prevP = mtPt(info.rWalk, u.wallAngle)
            const nextP = mtPt(nextInfo.rWalk, nextA)
            u.wallAngle = nextA
            info = nextInfo
            u.facing = Math.atan2(nextP.y - prevP.y, nextP.x - prevP.x)
            u.moving = true
            u.stride = (u.stride || 0) + Math.hypot(nextP.x - prevP.x, nextP.y - prevP.y)
          } else {
            u.wallGoalAngle = null
            if (u.wallDescent) { u.wallDescent.phase = 'downStairs'; u.wallDescent.prog = 0 }
          }
        }
      }
      if (info.wallUnit && info.wallUnit.id !== u.mountedWallId) {
        u.mountedWallId = info.wallUnit.id
        const nsl = wallSlotById(info.wallUnit.wallSlotId)
        if (nsl) {
          let bi = 0, bd = 99
          nsl.archerSlots.forEach((as, idx) => { const dd = Math.abs(as.a - u.wallAngle); if (dd < bd) { bd = dd; bi = idx } })
          u.wallSlotIdx = bi
        }
      }
      const pos = mtPt(info.rWalk, u.wallAngle)
      u.x = pos.x; u.y = pos.y
      u.elevation = info.elev
      u.mountedArchId = info.archSlot ? info.archSlot.id : null
      u.depth = 0; u.bank = null
      return
    }
  }
  if (!openGround[tileXY(u.x, u.y)]) {
    const p = accessible(u); u.x = p.x; u.y = p.y
  }
  // Fast skip outside Minas Tirith bounding box (elevation is 0 on Pelennor!)
  u.elevation = (Math.abs(u.x - MT.x) <= 800 && Math.abs(u.y - MT.y) <= 580) ? groundHeight(u.x, u.y) : 0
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

function terrainOffset(u) {
  const elev = u?.elevation !== undefined ? u.elevation : (typeof mtElevationAt === 'function' ? mtElevationAt(u) : groundHeight(u.x, u.y))
  const bridge = typeof osgBridgeLift === 'function' ? osgBridgeLift(u) : 0
  return (u?.depth || 0) * 8 - elev - bridge
}

const MINAS_TIRITH_CENTER = { x: 2000, y: 1070 }
const MINAS_TIRITH_RADIUS = 790
function inMinasTirithCity(p) {
  return typeof mtLevelAt === 'function' ? mtLevelAt(p) >= 1 : dist(p, MINAS_TIRITH_CENTER) <= MINAS_TIRITH_RADIUS
}
