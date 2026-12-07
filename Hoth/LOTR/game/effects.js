// Battle of Minas Tirith Visual Effects (Zero-Allocation Cached Glows & Frustum-Culled FX):
// Arced arrows & flaming shafts, siege ballista bolts, footprints/hoofprints/elephant tracks,
// volumetric fire explosions, scorched blast craters, death falls, and drifting Pelennor embers.
function yieldRate(u, side = activeSide) {
  const hq = (typeof factionBase === 'function' && factionBase(side)) || base
  return 3 + Math.floor((hq ? dist(hq, u) : 0) / 1300) * 2
}

function turn(u, p, dt) {
  const angle = Math.atan2(p.y - u.y, p.x - u.x) - u.facing
  const limit = dt * (u.k === 28 || u.k === 29 ? 2.2 : u.k === 30 ? 5.5 : 8.5)
  u.facing += clamp(Math.atan2(Math.sin(angle), Math.cos(angle)), -limit, limit)
}

// Pre-baked 64x64 radial glow sprites cached by color — eliminates per-frame createRadialGradient() overhead!
const _glowCache = new Map()
function getGlowSprite(color, core = '#fffbe4') {
  const key = color + '|' + core
  let cv = _glowCache.get(key)
  if (!cv) {
    cv = document.createElement('canvas')
    cv.width = 64; cv.height = 64
    const g = cv.getContext('2d')
    const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    rg.addColorStop(0, core)
    rg.addColorStop(0.24, color)
    rg.addColorStop(1, color.length === 7 ? color + '00' : 'rgba(0,0,0,0)')
    g.fillStyle = rg
    g.fillRect(0, 0, 64, 64)
    _glowCache.set(key, cv)
  }
  return cv
}
function drawCachedGlow(ctx, x, y, r, color, core = '#fffbe4') {
  if (r <= 0.5) return
  ctx.drawImage(getGlowSprite(color, core), x - r, y - r, r * 2, r * 2)
}
function glow(x, y, r, color) {
  drawCachedGlow(c, x, y, r, color)
}

function smoke(x, y, seed) {
  c.save()
  for (let i = 0; i < 6; i++) {
    const q = (t * .38 + seed * .19 + i * .166) % 1
    const r = 10 + q * 24
    c.globalAlpha = Math.sin(q * Math.PI) * .36
    ellipse(x + q * 22 + Math.sin(t * 2 + i) * 5, y - q * 54, r, r * .72, '#1f1c1a')
  }
  c.restore()
}

// Dust puffs, hoofprints, Mûmakil tracks & Grond wheel ruts on the Pelennor turf!
function stepTrail(u, v) {
  if (isFlying(u)) return
  const huge = u.k === 28 || u.k === 29, horse = u.k === 20, troll = u.k === 26
  const period = huge ? 26 : horse ? 16 : troll ? 22 : 28
  const before = Math.floor(u.stride / period)
  u.stride += v
  const after = Math.floor(u.stride / period)
  if (after <= before) return
  const dx = Math.cos(u.facing), dy = Math.sin(u.facing)
  const side = after % 2 ? 1 : -1
  const lat = side * (huge ? 24 : horse ? 7 : troll ? 11 : 4)
  const x = u.x - dy * lat, y = u.y + 16 + dx * lat * .55
  if (tracks.length > 260) tracks.shift()
  tracks.push({ x, y, r: huge ? 15 : horse ? 6.5 : troll ? 9 : 3.2, time: t, life: huge ? 45 : horse ? 22 : 16, huge, horse })
  if (typeof SFX !== 'undefined' && (huge || horse || troll)) SFX.footstep(u, x, y)
}

function drawTracks() {
  if (!tracks.length) return
  const rx = W / (2 * s) + 60, ry = (H - T - B) / (2 * s) + 60
  c.save()
  for (let i = 0; i < tracks.length; i++) {
    const q = tracks[i]
    if (Math.abs(q.x - cam.x) > rx || Math.abs(q.y - cam.y) > ry) continue
    const age = t - q.time, f = clamp(age / q.life, 0, 1)
    c.globalAlpha = .34 * (1 - f)
    ellipse(q.x, q.y, q.r, q.r * .56, '#362d1e')
    if (age < .65 && (q.huge || q.horse)) {
      const puff = age / .65
      c.globalAlpha = .28 * (1 - puff)
      const pr = q.r * (.7 + puff * 1.35)
      ellipse(q.x + age * 8, q.y - puff * 12, pr, pr * .65, '#c4b18a')
    }
  }
  c.restore()
}

// ---- PARABOLIC ARROWS, FLAMING SHAFTS & BALLISTA SIEGE BOLTS ----
let projectiles = []
function spawnProjectile(p) {
  projectiles.push({ ...p, start: t, dur: p.dur || .42 })
}
function tickProjectiles() {
  let w = 0
  for (let i = 0; i < projectiles.length; i++) {
    const p = projectiles[i]
    if (t - p.start < p.dur + .12) projectiles[w++] = p
  }
  projectiles.length = w
}
function drawProjectiles() {
  if (!projectiles.length) return
  const vr = typeof viewRect !== 'undefined' ? viewRect : null
  c.save()
  for (let idx = 0; idx < projectiles.length; idx++) {
    const p = projectiles[idx]
    const f = clamp((t - p.start) / p.dur, 0, 1)
    const arcH = p.kind === 'boulder' ? clamp(Math.hypot(p.to.x - p.from.x, p.to.y - p.from.y) * .42, 110, 290)
      : p.kind === 'bolt' ? 38 : clamp(Math.hypot(p.to.x - p.from.x, p.to.y - p.from.y) * .24, 24, 98)
    const x = mix(p.from.x, p.to.x, f)
    const y = mix(p.from.y, p.to.y, f) - Math.sin(f * Math.PI) * arcH
    if (vr && (x < vr.x0 - 120 || x > vr.x1 + 120 || y < vr.y0 - 120 || y > vr.y1 + 120)) continue
    const nf = Math.min(1, f + .04)
    const nx = mix(p.from.x, p.to.x, nf)
    const ny = mix(p.from.y, p.to.y, nf) - Math.sin(nf * Math.PI) * arcH
    const ang = Math.atan2(ny - y, nx - x)
    const len = p.kind === 'bolt' ? 28 : 14

    if (f < 1) {
      if (p.kind === 'boulder') {
        for (let i = 1; i <= 5; i++) {
          const tf = Math.max(0, f - i * .045)
          const tx = mix(p.from.x, p.to.x, tf)
          const ty = mix(p.from.y, p.to.y, tf) - Math.sin(tf * Math.PI) * arcH
          c.globalAlpha = (1 - i / 6) * .48
          ellipse(tx, ty, 7 + i * 2.2, 5.5 + i * 1.6, i < 3 ? '#ff8a28' : '#3a3530')
        }
        c.save(); c.translate(x, y); c.rotate(f * 11); c.globalAlpha = 1
        glow(0, 0, 22, '#ff781c')
        c.fillStyle = '#ddd7c8'; c.strokeStyle = '#38342e'; c.lineWidth = 2.4
        c.beginPath(); c.arc(0, 0, 9.5, 0, Math.PI * 2); c.fill(); c.stroke()
        c.fillStyle = '#a8a190'; c.beginPath(); c.arc(2.5, 2.5, 5.2, 0, Math.PI * 2); c.fill()
        c.restore()
        continue
      }
      const tf = Math.max(0, f - .16)
      const tx = mix(p.from.x, p.to.x, tf)
      const ty = mix(p.from.y, p.to.y, tf) - Math.sin(tf * Math.PI) * arcH
      c.globalAlpha = p.flaming ? .55 : .28
      c.strokeStyle = p.flaming ? '#ff8528' : p.color || '#f4ead2'
      c.lineWidth = p.kind === 'bolt' ? 3.5 : 1.6
      c.beginPath(); c.moveTo(tx, ty); c.lineTo(x, y); c.stroke()

      c.save(); c.translate(x, y); c.rotate(ang); c.globalAlpha = 1
      c.strokeStyle = p.kind === 'bolt' ? '#2c221d' : '#f2e6ca'
      c.lineWidth = p.kind === 'bolt' ? 3.2 : 1.7
      c.beginPath(); c.moveTo(-len, 0); c.lineTo(4, 0); c.stroke()
      c.fillStyle = p.color || '#ffe8a8'
      c.beginPath(); c.moveTo(7, 0); c.lineTo(0, -3.2); c.lineTo(0, 3.2); c.closePath(); c.fill()
      if (p.flaming) glow(3, 0, p.kind === 'bolt' ? 14 : 9, '#ff7218')
      c.restore()
    } else {
      const impAge = (t - p.start - p.dur) / .12
      c.globalAlpha = (1 - impAge) * .82
      if (p.kind === 'boulder') {
        glow(p.to.x, p.to.y, 42 * (1 - impAge * .4), '#ff8424')
        ellipse(p.to.x, p.to.y, 26 + impAge * 34, 14 + impAge * 18, 'transparent', '#efe4c4')
      } else if (p.kind === 'bolt') glow(p.to.x, p.to.y, 20 * (1 - impAge * .5), '#ff7822')
      else ellipse(p.to.x, p.to.y, 5 * (1 - impAge), 3 * (1 - impAge), p.flaming ? '#ff9432' : '#fff2c2')
    }
  }
  c.restore()
}

// ---- VOLUMETRIC FIRE EXPLOSIONS & SCORCHED CRATERS ----
let explosions = [], craters = [], deathFalls = []
function spawnExplosion(x, y, size = 60, fiery = true) {
  explosions.push({ x, y, size, fiery, start: t, dur: 1.25 })
  if (size >= 50) {
    craters.push({ x, y, r: size * .7, time: t, life: 55 })
    if (craters.length > 40) craters.shift()
  }
  if (typeof SFX !== 'undefined') SFX.explosion(x, y, size)
}
function spawnDeathFall(u, srcX, srcY) {
  if (!D[u.k][3] || !art[u.k]?.naturalWidth) return
  const ang = Math.atan2(u.y - srcY, u.x - srcX) + (Math.random() - .5) * .6
  const push = D[u.k][1] > 90 ? 18 : 34
  deathFalls.push({
    k: u.k, enemy: u.enemy, x: u.x, y: u.y,
    vx: Math.cos(ang) * push, vy: Math.sin(ang) * push * .6,
    dir: Math.cos(ang) >= 0 ? 1 : -1, start: t, dur: 3.4
  })
  if (deathFalls.length > 35) deathFalls.shift()
}
function tickExplosions() {
  let w = 0
  for (let i = 0; i < explosions.length; i++) if (t - explosions[i].start < explosions[i].dur) explosions[w++] = explosions[i]
  explosions.length = w
  w = 0
  for (let i = 0; i < craters.length; i++) if (t - craters[i].time < craters[i].life) craters[w++] = craters[i]
  craters.length = w
  w = 0
  for (let i = 0; i < deathFalls.length; i++) if (t - deathFalls[i].start < deathFalls[i].dur) deathFalls[w++] = deathFalls[i]
  deathFalls.length = w
}

let _craterSprite = null
function getCraterSprite() {
  if (!_craterSprite) {
    _craterSprite = document.createElement('canvas')
    _craterSprite.width = 128; _craterSprite.height = 76
    const g = _craterSprite.getContext('2d')
    g.save(); g.translate(64, 38); g.scale(1, 0.58)
    const rg = g.createRadialGradient(0, 0, 2, 0, 0, 62)
    rg.addColorStop(0, '#14100d'); rg.addColorStop(.55, '#2b201688'); rg.addColorStop(1, '#2b201600')
    g.fillStyle = rg; g.beginPath(); g.arc(0, 0, 62, 0, Math.PI * 2); g.fill()
    g.restore()
  }
  return _craterSprite
}
function drawCraters() {
  if (!craters.length) return
  const vr = typeof viewRect !== 'undefined' ? viewRect : null
  const sp = getCraterSprite()
  c.save()
  for (let i = 0; i < craters.length; i++) {
    const cr = craters[i]
    if (vr && (cr.x + cr.r < vr.x0 || cr.x - cr.r > vr.x1 || cr.y + cr.r < vr.y0 || cr.y - cr.r > vr.y1)) continue
    const f = clamp((t - cr.time) / cr.life, 0, 1)
    c.globalAlpha = .58 * (1 - f * f)
    c.drawImage(sp, cr.x - cr.r, cr.y - cr.r * .59, cr.r * 2, cr.r * 1.18)
  }
  c.restore()
}
function drawDeathFalls() {
  if (!deathFalls.length) return
  const vr = typeof viewRect !== 'undefined' ? viewRect : null
  c.save()
  for (let i = 0; i < deathFalls.length; i++) {
    const d = deathFalls[i]
    if (vr && (d.x < vr.x0 - 140 || d.x > vr.x1 + 140 || d.y < vr.y0 - 140 || d.y > vr.y1 + 140)) continue
    const age = t - d.start, fall = clamp(age / .45, 0, 1)
    const fade = age > 2.2 ? clamp(1 - (age - 2.2) / 1.2, 0, 1) : 1
    const a = art[d.k], w = D[d.k][1], h = w * a.height / a.width
    const px = d.x + d.vx * ease(fall), py = d.y + d.vy * ease(fall)
    c.save()
    c.translate(px, py + h * .18)
    c.rotate(d.dir * ease(fall) * 1.48)
    c.globalAlpha = fade * .82
    paintSprite(c, a, -w / 2, -h * .85, w, h)
    c.restore()
  }
  c.restore()
}
function drawExplosions() {
  if (!explosions.length) return
  const vr = typeof viewRect !== 'undefined' ? viewRect : null
  c.save()
  for (let idx = 0; idx < explosions.length; idx++) {
    const e = explosions[idx]
    if (vr && (e.x < vr.x0 - 180 || e.x > vr.x1 + 180 || e.y < vr.y0 - 180 || e.y > vr.y1 + 180)) continue
    const f = clamp((t - e.start) / e.dur, 0, 1), fade = 1 - f
    const r = e.size * (.3 + .85 * Math.sqrt(f))
    c.globalAlpha = fade * .52
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + e.x
      const sx = e.x + Math.cos(a) * r * .45, sy = e.y + Math.sin(a) * r * .28 - f * 38
      ellipse(sx, sy, r * .48, r * .36, '#1e1917')
    }
    if (f < .62) {
      c.globalAlpha = (1 - f / .62) * .9
      glow(e.x, e.y - f * 18, r * .95, e.fiery ? '#ff6418' : '#ffae38')
    }
    c.globalAlpha = fade
    c.fillStyle = '#ffd876'
    c.beginPath()
    const er = 2.8 * fade
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4 + e.y, dR = r * (.25 + .95 * f)
      const ex = e.x + Math.cos(a) * dR, ey = e.y + Math.sin(a) * dR * .55 - f * 48 + f * f * 34
      c.moveTo(ex + er, ey); c.arc(ex, ey, er, 0, Math.PI * 2)
    }
    c.fill()
  }
  c.restore()
}

// Atmospheric drifting Pelennor sunlight dust & Mordor volcanic embers (batched into 2 draw calls!)
const EMBERS = Array.from({ length: 60 }, (_, i) => {
  const s1 = Math.sin(i * 127.1 + 1.7) * 43758.5453
  const s2 = Math.sin(i * 269.5 + 3.1) * 28471.3719
  return { x: s1 - Math.floor(s1), y: s2 - Math.floor(s2), sp: 14 + (i % 7) * 4.5, sz: 1.1 + (i % 4) * .48, warm: i % 3 !== 0 }
})
function drawEmbers(d) {
  c.save()
  c.setTransform(d, 0, 0, d, 0, 0)
  // Batch warm embers (1 fill call) + cool dust motes (1 fill call) instead of 60 individual paths!
  for (let pass = 0; pass < 2; pass++) {
    const isWarm = pass === 0
    c.globalAlpha = isWarm ? .42 : .24
    c.fillStyle = isWarm ? '#ffae52' : '#d8d4c8'
    c.beginPath()
    for (let i = 0; i < EMBERS.length; i++) {
      const e = EMBERS[i]
      if (e.warm !== isWarm) continue
      const px = ((e.x * W - t * e.sp * 1.2) % W + W) % W
      const py = ((e.y * H + t * e.sp * .55 + Math.sin(t * 1.5 + e.x * 20) * 14) % H + H) % H
      c.moveTo(px + e.sz, py)
      c.arc(px, py, e.sz, 0, Math.PI * 2)
    }
    c.fill()
  }
  c.restore()
}
