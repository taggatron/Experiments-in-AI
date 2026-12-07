// Battle of Minas Tirith Visual Effects:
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

function glow(x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, Math.max(1, r))
  g.addColorStop(0, '#fffbe4'); g.addColorStop(.18, color); g.addColorStop(1, color + '00')
  c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r)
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
  tracks.push({ x, y, r: huge ? 15 : horse ? 6.5 : troll ? 9 : 3.2, time: t, life: huge ? 45 : horse ? 22 : 16, huge, horse })
  if (typeof SFX !== 'undefined' && (huge || horse || troll)) SFX.footstep(u, x, y)
}

function drawTracks() {
  const rx = W / (2 * s) + 60, ry = (H - T - B) / (2 * s) + 60
  c.save()
  for (const q of tracks) {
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
  projectiles = projectiles.filter(p => t - p.start < p.dur + .12)
}
function drawProjectiles() {
  c.save()
  for (const p of projectiles) {
    const f = clamp((t - p.start) / p.dur, 0, 1)
    const arcH = p.kind === 'boulder' ? clamp(Math.hypot(p.to.x - p.from.x, p.to.y - p.from.y) * .42, 110, 290)
      : p.kind === 'bolt' ? 38 : clamp(Math.hypot(p.to.x - p.from.x, p.to.y - p.from.y) * .24, 24, 98)
    const x = mix(p.from.x, p.to.x, f)
    const y = mix(p.from.y, p.to.y, f) - Math.sin(f * Math.PI) * arcH
    const nf = Math.min(1, f + .04)
    const nx = mix(p.from.x, p.to.x, nf)
    const ny = mix(p.from.y, p.to.y, nf) - Math.sin(nf * Math.PI) * arcH
    const ang = Math.atan2(ny - y, nx - x)
    const len = p.kind === 'bolt' ? 28 : 14

    if (f < 1) {
      if (p.kind === 'boulder') {
        // Towering Minas Tirith Trebuchet flaming stone boulder with billowing smoke trail!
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
      // Trail
      const tf = Math.max(0, f - .16)
      const tx = mix(p.from.x, p.to.x, tf)
      const ty = mix(p.from.y, p.to.y, tf) - Math.sin(tf * Math.PI) * arcH
      c.globalAlpha = p.flaming ? .55 : .28
      c.strokeStyle = p.flaming ? '#ff8528' : p.color || '#f4ead2'
      c.lineWidth = p.kind === 'bolt' ? 3.5 : 1.6
      c.beginPath(); c.moveTo(tx, ty); c.lineTo(x, y); c.stroke()

      // Shaft & arrowhead
      c.save(); c.translate(x, y); c.rotate(ang); c.globalAlpha = 1
      c.strokeStyle = p.kind === 'bolt' ? '#2c221d' : '#f2e6ca'
      c.lineWidth = p.kind === 'bolt' ? 3.2 : 1.7
      c.beginPath(); c.moveTo(-len, 0); c.lineTo(4, 0); c.stroke()
      c.fillStyle = p.color || '#ffe8a8'
      c.beginPath(); c.moveTo(7, 0); c.lineTo(0, -3.2); c.lineTo(0, 3.2); c.closePath(); c.fill()
      if (p.flaming) glow(3, 0, p.kind === 'bolt' ? 14 : 9, '#ff7218')
      c.restore()
    } else {
      // Brief impact flash/spark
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
  explosions = explosions.filter(e => t - e.start < e.dur)
  craters = craters.filter(cr => t - cr.time < cr.life)
  deathFalls = deathFalls.filter(d => t - d.start < d.dur)
}
function drawCraters() {
  c.save()
  for (const cr of craters) {
    const f = clamp((t - cr.time) / cr.life, 0, 1)
    c.globalAlpha = .58 * (1 - f * f)
    const g = c.createRadialGradient(cr.x, cr.y, 2, cr.x, cr.y, cr.r)
    g.addColorStop(0, '#14100d'); g.addColorStop(.55, '#2b201688'); g.addColorStop(1, '#2b201600')
    c.fillStyle = g
    c.beginPath(); c.ellipse(cr.x, cr.y, cr.r, cr.r * .58, 0, 0, Math.PI * 2); c.fill()
  }
  c.restore()
}
function drawDeathFalls() {
  c.save()
  for (const d of deathFalls) {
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
  c.save()
  for (const e of explosions) {
    const f = clamp((t - e.start) / e.dur, 0, 1), fade = 1 - f
    const r = e.size * (.3 + .85 * Math.sqrt(f))
    // Dark billowing smoke ring
    c.globalAlpha = fade * .52
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + e.x
      const sx = e.x + Math.cos(a) * r * .45, sy = e.y + Math.sin(a) * r * .28 - f * 38
      ellipse(sx, sy, r * .48, r * .36, '#1e1917')
    }
    // Fiery core flash
    if (f < .62) {
      c.globalAlpha = (1 - f / .62) * .9
      glow(e.x, e.y - f * 18, r * .95, e.fiery ? '#ff6418' : '#ffae38')
    }
    // Flying glowing embers
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4 + e.y, dR = r * (.25 + .95 * f)
      c.globalAlpha = fade
      ellipse(e.x + Math.cos(a) * dR, e.y + Math.sin(a) * dR * .55 - f * 48 + f * f * 34, 2.8 * fade, 2.8 * fade, '#ffd876')
    }
  }
  c.restore()
}

// Atmospheric drifting Pelennor sunlight dust & Mordor volcanic embers (true pseudo-random scatter)
const EMBERS = Array.from({ length: 60 }, (_, i) => {
  const s1 = Math.sin(i * 127.1 + 1.7) * 43758.5453
  const s2 = Math.sin(i * 269.5 + 3.1) * 28471.3719
  return { x: s1 - Math.floor(s1), y: s2 - Math.floor(s2), sp: 14 + (i % 7) * 4.5, sz: 1.1 + (i % 4) * .48, warm: i % 3 !== 0 }
})
function drawEmbers(d) {
  c.save()
  c.setTransform(d, 0, 0, d, 0, 0)
  for (const e of EMBERS) {
    const px = ((e.x * W - t * e.sp * 1.2) % W + W) % W
    const py = ((e.y * H + t * e.sp * .55 + Math.sin(t * 1.5 + e.x * 20) * 14) % H + H) % H
    c.globalAlpha = e.warm ? .42 : .24
    c.fillStyle = e.warm ? '#ffae52' : '#d8d4c8'
    c.beginPath(); c.arc(px, py, e.sz, 0, Math.PI * 2); c.fill()
  }
  c.restore()
}
