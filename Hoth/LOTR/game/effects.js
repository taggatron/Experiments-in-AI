// Battle of Minas Tirith Visual Effects (Zero-Allocation Cached Glows, Volumetric Smoke & 3D PBR Boulders):
// Arced arrows & flaming shafts, siege ballista bolts, 3D tumbling Minas Tirith trebuchet rounds with
// volumetric smoke plumes, directional fire trails, grounded ballistic shadows & shattering masonry debris,
// footprints/hoofprints/elephant tracks, explosions, scorched craters, death falls, and Pelennor embers.
const boulderArt = img('boulder_sheet.png')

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

// Pre-baked organic multi-lobed volumetric smoke, dust & directional flame tongue sprites (ZERO flat ovals!)
let _vfxSprites = null
function getVfxSprites() {
  if (_vfxSprites) return _vfxSprites
  function makeCloudSet(cInner, cMid, cOuter) {
    const out = []
    for (let v = 0; v < 4; v++) {
      const cv = document.createElement('canvas')
      cv.width = 64; cv.height = 64
      const g = cv.getContext('2d')
      // Composite 7 organic overlapping off-center radial lobes for authentic turbulent cloud texture!
      const lobes = [
        [32, 32, 22], [23, 28, 16], [41, 29, 17],
        [28, 39, 16], [38, 38, 15], [31, 22, 15], [26, 34, 14]
      ]
      for (let i = 0; i < lobes.length; i++) {
        const ang = v * 1.57 + i * 0.9
        const jx = Math.cos(ang) * 3.8, jy = Math.sin(ang) * 3.8
        const lx = lobes[i][0] + jx, ly = lobes[i][1] + jy, lr = lobes[i][2] * (0.88 + 0.22 * ((i + v) % 3) / 2)
        const rg = g.createRadialGradient(lx - lr * 0.18, ly - lr * 0.18, lr * 0.08, lx, ly, lr)
        rg.addColorStop(0, cInner)
        rg.addColorStop(0.52, cMid)
        rg.addColorStop(1, cOuter)
        g.fillStyle = rg
        g.beginPath(); g.arc(lx, ly, lr, 0, Math.PI * 2); g.fill()
      }
      out.push(cv)
    }
    return out
  }

  // Tapered directional flame tongue sprite pointing along +X (anchor near left x=16, streaming right to x=64!)
  const flame = document.createElement('canvas')
  flame.width = 72; flame.height = 44
  const fg = flame.getContext('2d')
  const fLobes = [
    [16, 22, 14, 11, 'rgba(255,250,214,0.95)', 'rgba(255,152,36,0.65)', 'rgba(220,52,8,0)'],
    [28, 21, 18, 10, 'rgba(255,196,68,0.82)',  'rgba(245,98,18,0.45)',  'rgba(180,32,6,0)'],
    [42, 22, 20, 8.5,'rgba(255,134,32,0.58)',  'rgba(205,54,12,0.28)',  'rgba(120,18,4,0)'],
    [54, 22, 16, 6.5,'rgba(215,72,18,0.34)',   'rgba(140,34,10,0.14)',  'rgba(80,14,4,0)']
  ]
  for (const [fx, fy, rx, ry, c0, c1, c2] of fLobes) {
    fg.save(); fg.translate(fx, fy); fg.scale(1, ry / rx)
    const rg = fg.createRadialGradient(0, 0, 1, 0, 0, rx)
    rg.addColorStop(0, c0); rg.addColorStop(0.5, c1); rg.addColorStop(1, c2)
    fg.fillStyle = rg; fg.beginPath(); fg.arc(0, 0, rx, 0, Math.PI * 2); fg.fill()
    fg.restore()
  }

  // Soft feathered elliptical ground shadow sprite
  const shadowCv = document.createElement('canvas')
  shadowCv.width = 64; shadowCv.height = 40
  const sg = shadowCv.getContext('2d')
  sg.save(); sg.translate(32, 20); sg.scale(1, 0.56)
  const srg = sg.createRadialGradient(0, 0, 2, 0, 0, 30)
  srg.addColorStop(0, 'rgba(12, 14, 10, 0.92)')
  srg.addColorStop(0.55, 'rgba(14, 16, 11, 0.50)')
  srg.addColorStop(1, 'rgba(14, 16, 11, 0)')
  sg.fillStyle = srg; sg.beginPath(); sg.arc(0, 0, 30, 0, Math.PI * 2); sg.fill()
  sg.restore()

  _vfxSprites = {
    smokeDark: makeCloudSet('rgba(34,30,27,0.52)', 'rgba(48,43,39,0.28)', 'rgba(56,52,48,0)'),
    smokeGrey: makeCloudSet('rgba(136,130,120,0.44)', 'rgba(112,106,96,0.22)', 'rgba(98,92,84,0)'),
    smokeWarm: makeCloudSet('rgba(255,148,48,0.54)', 'rgba(182,78,24,0.26)', 'rgba(64,34,20,0)'),
    smokeDust: makeCloudSet('rgba(156,140,108,0.56)', 'rgba(116,102,76,0.30)', 'rgba(92,80,58,0)'),
    flame,
    shadow: shadowCv
  }
  return _vfxSprites
}

function smoke(x, y, seed) {
  const sp = getVfxSprites().smokeDark
  c.save()
  for (let i = 0; i < 6; i++) {
    const q = (t * .38 + seed * .19 + i * .166) % 1
    const r = 13 + q * 28
    c.globalAlpha = Math.sin(q * Math.PI) * .52
    const sx = x + q * 22 + Math.sin(t * 2 + i) * 5, sy = y - q * 54
    c.drawImage(sp[(i + Math.floor(seed)) & 3], sx - r, sy - r, r * 2, r * 2)
  }
  c.restore()
}

// Dust puffs, hoofprints, Mûmakil tracks & Grond wheel ruts on the Pelennor turf!
function stepTrail(u, v) {
  if (isFlying(u)) return
  const huge = u.k === 28 || u.k === 29, horse = u.k === 20, troll = u.k === 26 || u.k === 39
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

// ---- PARABOLIC ARROWS, FLAMING SHAFTS, BALLISTA BOLTS & 3D PHOTOREALISTIC TREBUCHET BOULDERS ----
let projectiles = []
let smokePuffs = [], sparks = [], debris = []

function spawnProjectile(p) {
  const arcH = p.kind === 'boulder'
    ? clamp(Math.hypot(p.to.x - p.from.x, p.to.y - p.from.y) * .44, 125, 310)
    : p.kind === 'bolt' ? 38 : clamp(Math.hypot(p.to.x - p.from.x, p.to.y - p.from.y) * .24, 24, 98)
  projectiles.push({
    ...p,
    arcH,
    start: t,
    dur: p.dur || .42,
    seed: Math.random() * 100,
    _prevX: p.from.x,
    _prevY: p.from.y,
    _distAcc: 0,
    _sparkAcc: 0,
    _impacted: false
  })
}

function spawnSmokePuff(x, y, vx, vy, r0, r1, life, style = 'dark', alpha = 0.72) {
  if (smokePuffs.length > 520) smokePuffs.shift()
  smokePuffs.push({
    x, y, vx, vy, r0, r1,
    rot: Math.random() * 6.283,
    vrot: (Math.random() - .5) * 1.1,
    variant: (Math.random() * 4) | 0,
    style, alpha, start: t, life
  })
}

function spawnSpark(x, y, vx, vy, life = 0.45, size = 2.0) {
  if (sparks.length > 260) sparks.shift()
  sparks.push({ x, y, vx, vy, life, start: t, size })
}

// Visceral ballistic trebuchet impact: shattering 3D limestone masonry shards, earthen dirt plume & shockwave!
function spawnBoulderImpact(x, y, size = 62) {
  spawnExplosion(x, y, size, true)
  if (typeof heroFX !== 'undefined') {
    heroFX.push({ type: 'ring', x, y, r: 96, color: '#e8d8b0', start: t, dur: .48 })
  }
  // 14 billowing earthen Pelennor dirt/turf & dark scorch smoke clouds rising from impact point!
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 6.283 + (Math.random() - .5) * .35
    const spd = 24 + Math.random() * 62
    const style = i < 6 ? 'dust' : i < 10 ? 'dark' : 'warm'
    spawnSmokePuff(
      x + Math.cos(a) * (4 + Math.random() * 14),
      y + Math.sin(a) * (3 + Math.random() * 8) - 4,
      Math.cos(a) * spd - 6,
      Math.sin(a) * spd * .45 - (22 + Math.random() * 38),
      10 + Math.random() * 7,
      30 + Math.random() * 24,
      0.85 + Math.random() * 0.95,
      style,
      style === 'warm' ? 0.68 : 0.74
    )
  }
  // 12 shattering 3D-lit Minas Tirith limestone shards & charred masonry chunks bursting in parabolic arcs!
  for (let i = 0; i < 12; i++) {
    if (debris.length > 96) debris.shift()
    const a = Math.random() * 6.283
    const spd = 48 + Math.random() * 135
    debris.push({
      x: x + (Math.random() - .5) * 14,
      y: y + (Math.random() - .5) * 8,
      z: 4 + Math.random() * 8,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd * 0.56,
      vz: 115 + Math.random() * 155,
      rot: Math.random() * 6.283,
      vrot: (Math.random() - .5) * 11,
      sz: 8 + Math.random() * 10,
      frame: (Math.random() * 8) | 0,
      bounced: false,
      start: t,
      life: 1.45 + Math.random() * 0.85
    })
  }
  // 22 incandescent burning-pitch sparks & glowing splinters shooting outward!
  for (let i = 0; i < 22; i++) {
    const a = Math.random() * 6.283
    const spd = 55 + Math.random() * 155
    spawnSpark(
      x + (Math.random() - .5) * 10,
      y - 6 + (Math.random() - .5) * 6,
      Math.cos(a) * spd,
      Math.sin(a) * spd * 0.55 - (55 + Math.random() * 95),
      0.38 + Math.random() * 0.45,
      1.6 + Math.random() * 1.4
    )
  }
}

function tickProjectiles(dt = 1 / 30) {
  let w = 0
  for (let i = 0; i < projectiles.length; i++) {
    const p = projectiles[i]
    const age = t - p.start
    if (p.shieldTarget && !p._impacted && shieldIsBraced(p.shieldTarget, t))
      p.to = arrowShieldEndpoint(p.shieldTarget, p.shieldSlot)
    if (p.kind === 'boulder') {
      const f = clamp(age / p.dur, 0, 1)
      if (f < 1) {
        const x = mix(p.from.x, p.to.x, f)
        const y = mix(p.from.y, p.to.y, f) - Math.sin(f * Math.PI) * p.arcH
        const vx = (p.to.x - p.from.x) / p.dur
        const vy = (p.to.y - p.from.y) / p.dur - Math.cos(f * Math.PI) * Math.PI * p.arcH / p.dur
        const vlen = Math.hypot(vx, vy) || 1
        const tx = vx / vlen, ty = vy / vlen

        // Distance-based sub-stepped volumetric smoke emission along (prevX,prevY) -> (x,y)!
        // Guarantees 70%+ cloud overlap with ZERO separated beads/dots at any projectile speed!
        const stepDx = x - p._prevX, stepDy = y - p._prevY
        const segLen = Math.hypot(stepDx, stepDy)
        const spacing = 6.2
        if (segLen > 0.5) {
          let walked = spacing - p._distAcc
          while (walked <= segLen) {
            const frac = walked / segLen
            const ex = p._prevX + stepDx * frac
            const ey = p._prevY + stepDy * frac
            const jitter = 3.2
            const jx = (Math.random() - .5) * jitter, jy = (Math.random() - .5) * jitter
            // Soft overlapping charcoal/grey billowing smoke plume
            spawnSmokePuff(
              ex - tx * 6 + jx, ey - ty * 6 + jy,
              -tx * 10 - 11 + (Math.random() - .5) * 11,
              -ty * 7 - 15 - Math.random() * 11,
              10.5 + Math.random() * 3.5,
              27 + Math.random() * 15,
              0.85 + Math.random() * 0.50,
              Math.random() < 0.42 ? 'grey' : 'dark',
              0.38 + Math.random() * 0.14
            )
            // Warm fire-lit inner smoke directly behind the burning pitch!
            if (Math.random() < 0.55) {
              spawnSmokePuff(
                ex - tx * 4 + jx * .4, ey - ty * 4 + jy * .4,
                -tx * 18 + (Math.random() - .5) * 8,
                -ty * 14 - 8,
                7.5 + Math.random() * 2.5,
                16 + Math.random() * 6,
                0.20 + Math.random() * 0.12,
                'warm',
                0.46
              )
            }
            walked += spacing
          }
          p._distAcc = segLen - (walked - spacing)
          p._prevX = x; p._prevY = y
        }

        // Streaming incandescent sparks peeling off the tumbling boulder!
        p._sparkAcc += dt
        while (p._sparkAcc >= 0.015) {
          p._sparkAcc -= 0.015
          spawnSpark(
            x - tx * 5 + (Math.random() - .5) * 8,
            y - ty * 5 + (Math.random() - .5) * 8,
            -tx * (32 + Math.random() * 52) + (Math.random() - .5) * 34,
            -ty * (22 + Math.random() * 36) - 10 + (Math.random() - .5) * 28,
            0.28 + Math.random() * 0.34,
            1.2 + Math.random() * 1.1
          )
        }
      } else if (!p._impacted) {
        p._impacted = true
        if (typeof p.onImpact === 'function') p.onImpact(p)
        else spawnBoulderImpact(p.to.x, p.to.y, 62)
      }
    }
    if (p.kind === 'arrow' && p.onImpact && age >= p.dur && !p._impacted) {
      p._impacted = true
      p.onImpact(p)
    }
    if (age < p.dur + .14) projectiles[w++] = p
  }
  projectiles.length = w

  // Advance volumetric smoke puffs (buoyancy, gentle Pelennor breeze & air drag)
  let sw = 0
  for (let i = 0; i < smokePuffs.length; i++) {
    const sf = smokePuffs[i]
    if (t - sf.start >= sf.life) continue
    const damp = Math.exp(-dt * 1.7)
    sf.vx *= damp; sf.vy = sf.vy * damp - 8 * dt
    sf.x += sf.vx * dt; sf.y += sf.vy * dt
    sf.rot += sf.vrot * dt
    smokePuffs[sw++] = sf
  }
  smokePuffs.length = sw

  // Advance flying hot sparks (gravity + air drag)
  let kw = 0
  for (let i = 0; i < sparks.length; i++) {
    const sp = sparks[i]
    if (t - sp.start >= sp.life) continue
    sp.vx *= Math.exp(-dt * 2.4)
    sp.vy = sp.vy * Math.exp(-dt * 1.4) + 170 * dt
    sp.x += sp.vx * dt; sp.y += sp.vy * dt
    sparks[kw++] = sp
  }
  sparks.length = kw

  // Advance 3D shattering limestone masonry debris with realistic gravity + ground bounce!
  let dw = 0
  for (let i = 0; i < debris.length; i++) {
    const d = debris[i]
    if (t - d.start >= d.life) continue
    d.vz -= 480 * dt
    d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt
    d.rot += d.vrot * dt
    if (d.z <= 0) {
      d.z = 0
      if (!d.bounced && Math.abs(d.vz) > 45) {
        d.bounced = true
        d.vz = -d.vz * 0.36
        d.vx *= 0.56; d.vy *= 0.56; d.vrot *= 0.55
        spawnSmokePuff(d.x, d.y, (Math.random() - .5) * 12, -10, 4, 13, 0.45, 'dust', 0.44)
      } else {
        d.vz = 0; d.vx *= 0.78; d.vy *= 0.78; d.vrot *= 0.72
      }
    }
    debris[dw++] = d
  }
  debris.length = dw
}

function drawProjectiles() {
  if (!projectiles.length && !smokePuffs.length && !sparks.length && !debris.length) return
  const vr = typeof viewRect !== 'undefined' ? viewRect : null
  const vfx = getVfxSprites()

  // 1. Grounded ballistic shadows for all flying trebuchet boulders & shattering masonry shards!
  c.save()
  for (let idx = 0; idx < projectiles.length; idx++) {
    const p = projectiles[idx]
    if (p.kind !== 'boulder') continue
    const f = clamp((t - p.start) / p.dur, 0, 1)
    if (f >= 1) continue
    const gx = mix(p.from.x, p.to.x, f)
    const gy = mix(p.fromGroundY ?? (p.from.y + 52), p.toGroundY ?? (p.to.y + 6), f)
    if (vr && (gx < vr.x0 - 160 || gx > vr.x1 + 160 || gy < vr.y0 - 160 || gy > vr.y1 + 160)) continue
    const alt = Math.sin(f * Math.PI) * p.arcH
    const altN = clamp(alt / 260, 0, 1)
    const shX = gx - alt * 0.22 // Offset slightly WNW matching Pelennor sun!
    const shY = gy - alt * 0.08
    const shR = 16 + altN * 15
    c.globalAlpha = 0.54 - altN * 0.30
    c.drawImage(vfx.shadow, shX - shR, shY - shR * 0.62, shR * 2, shR * 1.24)
  }
  for (let i = 0; i < debris.length; i++) {
    const d = debris[i]
    if (vr && (d.x < vr.x0 - 80 || d.x > vr.x1 + 80 || d.y < vr.y0 - 80 || d.y > vr.y1 + 80)) continue
    const fade = clamp((d.life - (t - d.start)) / 0.45, 0, 1)
    const sr = d.sz * 0.65
    c.globalAlpha = 0.34 * fade * clamp(1 - d.z / 180, 0.25, 1)
    c.drawImage(vfx.shadow, d.x - sr, d.y - sr * 0.6, sr * 2, sr * 1.2)
  }
  c.restore()

  // 2. Continuous turbulent volumetric smoke & earthen impact dust plumes!
  if (smokePuffs.length) {
    c.save()
    for (let i = 0; i < smokePuffs.length; i++) {
      const sf = smokePuffs[i]
      if (vr && (sf.x < vr.x0 - 80 || sf.x > vr.x1 + 80 || sf.y < vr.y0 - 80 || sf.y > vr.y1 + 80)) continue
      const f = clamp((t - sf.start) / sf.life, 0, 1)
      const r = sf.r0 + (sf.r1 - sf.r0) * Math.sqrt(f)
      const env = f < 0.12 ? f / 0.12 : Math.pow(1 - (f - 0.12) / 0.88, 1.35)
      const set = sf.style === 'warm' ? vfx.smokeWarm : sf.style === 'dust' ? vfx.smokeDust : sf.style === 'grey' ? vfx.smokeGrey : vfx.smokeDark
      c.globalAlpha = sf.alpha * env
      c.save()
      c.translate(sf.x, sf.y); c.rotate(sf.rot)
      c.drawImage(set[sf.variant], -r, -r, r * 2, r * 2)
      c.restore()
    }
    c.restore()
  }

  // 3. Shattering 3D-lit Gondor limestone debris chunks bouncing across the battlefield!
  if (debris.length && boulderArt.naturalWidth) {
    c.save()
    for (let i = 0; i < debris.length; i++) {
      const d = debris[i]
      if (vr && (d.x < vr.x0 - 80 || d.x > vr.x1 + 80 || d.y - d.z < vr.y0 - 80 || d.y - d.z > vr.y1 + 80)) continue
      const fade = clamp((d.life - (t - d.start)) / 0.45, 0, 1)
      c.globalAlpha = fade
      c.save()
      c.translate(d.x, d.y - d.z)
      c.rotate(d.rot)
      c.drawImage(boulderArt, d.frame * 64, 64, 64, 64, -d.sz, -d.sz, d.sz * 2, d.sz * 2)
      c.restore()
    }
    c.restore()
  }

  // 4. Active projectiles (3D tumbling flaming Minas Tirith boulders, arrows & siege bolts)!
  c.save()
  for (let idx = 0; idx < projectiles.length; idx++) {
    const p = projectiles[idx]
    const f = clamp((t - p.start) / p.dur, 0, 1)
    const arcH = p.arcH
    const x = mix(p.from.x, p.to.x, f)
    const y = mix(p.from.y, p.to.y, f) - Math.sin(f * Math.PI) * arcH
    if (vr && (x < vr.x0 - 140 || x > vr.x1 + 140 || y < vr.y0 - 140 || y > vr.y1 + 140)) continue
    const nf = Math.min(1, f + .04)
    const nx = mix(p.from.x, p.to.x, nf)
    const ny = mix(p.from.y, p.to.y, nf) - Math.sin(nf * Math.PI) * arcH
    const ang = Math.atan2(ny - y, nx - x)
    const len = p.kind === 'bolt' ? 28 : 14

    if (f < 1) {
      if (p.kind === 'boulder') {
        const altScale = 1 + Math.sin(f * Math.PI) * 0.24
        const rad = 16.5 * altScale
        const flk = 0.86 + 0.14 * Math.sin(t * 28 + p.seed)

        // A) Organic fluttering fire plume streaming strictly opposite flight velocity!
        c.save()
        c.translate(x, y)
        c.rotate(ang + Math.PI)
        c.globalCompositeOperation = 'lighter'
        c.globalAlpha = 0.64 * flk
        const fw = (44 + 12 * Math.sin(t * 23 + p.seed)) * altScale
        const fh = 22 * altScale
        c.drawImage(vfx.flame, -4 * altScale, -fh * 0.5, fw, fh)
        c.save()
        c.rotate(Math.sin(t * 19 + p.seed) * 0.14)
        c.globalAlpha = 0.36
        c.drawImage(vfx.flame, -2 * altScale, -fh * 0.34, fw * 0.84, fh * 0.64)
        c.restore()
        c.restore()

        // B) True 3D ray-marched tumbling rough-hewn Minas Tirith limestone boulder!
        c.save()
        c.translate(x, y)
        const tumbleFrame = (Math.floor((t - p.start) * 9.5 + p.seed) & 7)
        const subTilt = Math.sin((t - p.start) * 6.5 + p.seed) * 0.16
        c.rotate(subTilt)
        c.globalAlpha = 1
        if (boulderArt.naturalWidth) {
          c.drawImage(boulderArt, tumbleFrame * 64, 0, 64, 64, -rad, -rad, rad * 2, rad * 2)
        } else {
          c.fillStyle = '#c8c2b2'
          c.beginPath(); c.arc(0, 0, rad * 0.72, 0, Math.PI * 2); c.fill()
        }
        // Subtle directional warm firelight hugging the trailing pitch edge (preserves crisp 3D rock detail!)
        c.globalCompositeOperation = 'lighter'
        c.globalAlpha = 0.18 * flk
        drawCachedGlow(c, -Math.cos(ang) * 6, -Math.sin(ang) * 6, rad * 1.10, '#ff7a22', '#ffe8a4')
        c.restore()
        continue
      }
      if (p.shieldTarget) {
        c.save(); c.translate(x, y); c.rotate(ang + Math.PI); c.globalAlpha = 1
        paintGuardArrow(c, false, p.fletching)
        if (p.flaming) glow(0, 0, 8, '#ff7218')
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
      if (p.caught) continue
      const impAge = (t - p.start - p.dur) / .14
      c.globalAlpha = clamp(1 - impAge, 0, 1) * .82
      if (p.kind === 'boulder') {
        c.save(); c.globalCompositeOperation = 'lighter'
        drawCachedGlow(c, p.to.x, p.to.y - 6, 48 * (1 - impAge * .35), '#ff8828', '#fff8d4')
        c.restore()
      } else if (p.kind === 'bolt') glow(p.to.x, p.to.y, 20 * (1 - impAge * .5), '#ff7822')
      else ellipse(p.to.x, p.to.y, 5 * (1 - impAge), 3 * (1 - impAge), p.flaming ? '#ff9432' : '#fff2c2')
    }
  }
  c.restore()

  // 5. Incandescent streaming spark streaks peeling off flying boulders & explosive impacts!
  if (sparks.length) {
    c.save()
    c.globalCompositeOperation = 'lighter'
    c.lineCap = 'round'
    for (let i = 0; i < sparks.length; i++) {
      const sp = sparks[i]
      if (vr && (sp.x < vr.x0 - 60 || sp.x > vr.x1 + 60 || sp.y < vr.y0 - 60 || sp.y > vr.y1 + 60)) continue
      const f = clamp((t - sp.start) / sp.life, 0, 1)
      const fade = 1 - f
      c.globalAlpha = fade * 0.92
      c.strokeStyle = f < 0.35 ? '#fff3c4' : f < 0.72 ? '#ff962c' : '#d63e12'
      c.lineWidth = sp.size * (0.5 + 0.5 * fade)
      c.beginPath()
      c.moveTo(sp.x, sp.y)
      c.lineTo(sp.x - sp.vx * 0.032, sp.y - sp.vy * 0.032)
      c.stroke()
    }
    c.restore()
  }
}

// ---- VOLUMETRIC FIRE EXPLOSIONS & SCORCHED CRATERS ----
let explosions = [], craters = [], deathFalls = []
function spawnExplosion(x, y, size = 60, fiery = true) {
  explosions.push({ x, y, size, fiery, start: t, dur: 1.25 })
  if (size >= 50) {
    craters.push({ x, y, r: size * .72, time: t, life: 55, rot: Math.random() * 6.283 })
    if (craters.length > 40) craters.shift()
  }
  if (typeof SFX !== 'undefined') SFX.explosion(x, y, size)
}
function spawnDeathFall(u, srcX, srcY) {
  if (!D[u.k][3] || !art[u.k]?.naturalWidth) return
  const ang = Math.atan2(u.y - srcY, u.x - srcX) + (Math.random() - .5) * .6
  const push = D[u.k][1] > 90 ? 18 : 34
  const shieldBearer = u.k === 17 || u.k === 23
  deathFalls.push({
    k: u.k, enemy: u.enemy, x: u.x, y: u.y + (shieldBearer ? terrainOffset(u) : 0), facing: u.facing, shieldArrows: u.shieldArrows,
    shieldLift: shieldLift(u, t),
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
    _craterSprite.width = 144; _craterSprite.height = 88
    const g = _craterSprite.getContext('2d')
    g.save(); g.translate(72, 44); g.scale(1, 0.58)
    // Outer disturbed earth & soot blast rays
    for (let i = 0; i < 14; i++) {
      const a = i * 0.45 + (i % 3) * 0.14
      const len = 36 + (i % 4) * 9
      g.strokeStyle = i % 2 ? 'rgba(28, 22, 16, 0.34)' : 'rgba(72, 58, 40, 0.28)'
      g.lineWidth = 4 + (i % 3) * 2.5
      g.lineCap = 'round'
      g.beginPath(); g.moveTo(Math.cos(a) * 14, Math.sin(a) * 14); g.lineTo(Math.cos(a) * len, Math.sin(a) * len); g.stroke()
    }
    // Raised churned turf rim + deep charred pit
    const rim = g.createRadialGradient(0, 0, 14, 0, 0, 62)
    rim.addColorStop(0, 'rgba(18, 14, 11, 0.94)')
    rim.addColorStop(0.38, 'rgba(38, 29, 20, 0.72)')
    rim.addColorStop(0.62, 'rgba(78, 65, 44, 0.40)')
    rim.addColorStop(1, 'rgba(62, 52, 34, 0)')
    g.fillStyle = rim; g.beginPath(); g.arc(0, 0, 62, 0, Math.PI * 2); g.fill()
    // Scattered tiny broken pale limestone chips resting around the impact pit!
    for (let i = 0; i < 11; i++) {
      const a = i * 2.39, d = 18 + (i * 17) % 30
      g.fillStyle = i % 3 === 0 ? '#5c5448' : '#b8b09c'
      g.beginPath(); g.ellipse(Math.cos(a) * d, Math.sin(a) * d, 2.5 + (i % 3), 1.8 + (i % 2), a, 0, Math.PI * 2); g.fill()
    }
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
    c.globalAlpha = .68 * (1 - f * f)
    c.drawImage(sp, cr.x - cr.r, cr.y - cr.r * .61, cr.r * 2, cr.r * 1.22)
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
    const shieldBearer = d.k === 17 || d.k === 23
    c.translate(0, h * (shieldBearer ? .08 : .15))
    if (shieldBearer) c.scale(shieldMirror(d), 1)
    const lift = d.shieldLift * (1 - ease(fall))
    if (lift > 0) paintGuardFrame(c, d.k, lift, w, h)
    else paintSprite(c, a, -w / 2, -h, w, h)
    if (d.shieldArrows) drawEmbeddedArrows(c, d, w, h, lift, t)
    c.restore()
  }
  c.restore()
}
function drawExplosions() {
  if (!explosions.length) return
  const vr = typeof viewRect !== 'undefined' ? viewRect : null
  const vfx = getVfxSprites()
  c.save()
  for (let idx = 0; idx < explosions.length; idx++) {
    const e = explosions[idx]
    if (vr && (e.x < vr.x0 - 180 || e.x > vr.x1 + 180 || e.y < vr.y0 - 180 || e.y > vr.y1 + 180)) continue
    const f = clamp((t - e.start) / e.dur, 0, 1), fade = 1 - f
    const r = e.size * (.3 + .85 * Math.sqrt(f))
    // Billowing volumetric dark smoke clouds (using organic multi-lobed smoke sprites!)
    c.globalAlpha = fade * .64
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + e.x
      const sx = e.x + Math.cos(a) * r * .44, sy = e.y + Math.sin(a) * r * .26 - f * 42
      const pr = r * (.46 + 0.16 * (i % 2))
      c.drawImage(vfx.smokeDark[i & 3], sx - pr, sy - pr, pr * 2, pr * 2)
    }
    // Fiery core flash
    if (f < .55) {
      c.save()
      c.globalCompositeOperation = 'lighter'
      c.globalAlpha = (1 - f / .55) * .88
      drawCachedGlow(c, e.x, e.y - f * 18, r * .92, e.fiery ? '#ff6418' : '#ffae38', '#fff8d4')
      c.restore()
    }
    // Flying glowing embers
    c.globalAlpha = fade
    c.fillStyle = '#ffd876'
    c.beginPath()
    const er = 2.6 * fade
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4 + e.y, dR = r * (.25 + .95 * f)
      const ex = e.x + Math.cos(a) * dR, ey = e.y + Math.sin(a) * dR * .55 - f * 48 + f * f * 34
      c.moveTo(ex + er, ey); c.arc(ex, ey, er, 0, Math.PI * 2)
    }
    c.fill()
  }
  c.restore()
}

// Atmospheric drifting Mordor volcanic ash flakes, smoldering cinders & wind-streaked sparks!
// Precomputes irregular multi-vertex flake polygons, 3D tumble phases & flicker harmonics once (zero GC per frame).
const EMBERS = Array.from({ length: 72 }, (_, i) => {
  const hash = (k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v) }
  const depth = 0.50 + hash(3) * 0.95 // 0.50 distant -> 1.45 foreground
  const roll = hash(4)
  // 0 = irregular tumbling volcanic ash flake, 1 = wind-streaked glowing spark sliver, 2 = smoldering dark cinder with burning edge
  const kind = roll < 0.44 ? 0 : roll < 0.84 ? 1 : 2
  const nVerts = kind === 1 ? 5 : 6 + (i % 2)
  const verts = []
  for (let v = 0; v < nVerts; v++) {
    const ang = (v / nVerts) * Math.PI * 2 + (hash(10 + v) - 0.5) * 0.48
    // Elongated asymmetric cinder/flake silhouette (never circular!)
    const rx = (kind === 1 ? 2.4 + hash(20 + v) * 1.4 : 1.15 + hash(20 + v) * 0.85) * (0.55 + hash(30 + v) * 0.72)
    const ry = (kind === 1 ? 0.34 + hash(40 + v) * 0.28 : 0.42 + hash(40 + v) * 0.52) * (0.55 + hash(50 + v) * 0.65)
    verts.push([Math.cos(ang) * rx, Math.sin(ang) * ry])
  }
  return {
    x: hash(1), y: hash(2), depth, kind, verts,
    vx: (20 + hash(5) * 28) * depth,
    vy: (6 + hash(6) * 11) * depth,
    sz: (kind === 1 ? 1.05 + hash(7) * 1.05 : 1.35 + hash(7) * 1.55) * (0.68 + depth * 0.44),
    ph: hash(8) * Math.PI * 2,
    ph2: hash(9) * Math.PI * 2,
    spinSpd: (hash(11) - 0.5) * (kind === 1 ? 1.4 : 3.4),
    tumbleSpd: 1.4 + hash(12) * 3.1,
    flickSpd: 2.2 + hash(13) * 5.2,
    ashTone: hash(14),
    streak: 2.0 + hash(15) * 2.8,
  }
})

let _emberGlowSprite = null
function getEmberGlowSprite() {
  if (_emberGlowSprite) return _emberGlowSprite
  const cv = document.createElement('canvas')
  cv.width = cv.height = 32
  const g = cv.getContext('2d')
  const rg = g.createRadialGradient(16, 16, 0, 16, 16, 16)
  rg.addColorStop(0, 'rgba(255, 226, 152, 0.92)')
  rg.addColorStop(0.28, 'rgba(255, 136, 46, 0.48)')
  rg.addColorStop(0.65, 'rgba(210, 62, 18, 0.14)')
  rg.addColorStop(1, 'rgba(180, 40, 10, 0)')
  g.fillStyle = rg
  g.fillRect(0, 0, 32, 32)
  _emberGlowSprite = cv
  return cv
}

function drawEmbers(d) {
  const glow = getEmberGlowSprite()
  c.save()
  c.setTransform(d, 0, 0, d, 0, 0)
  for (let i = 0; i < EMBERS.length; i++) {
    const e = EMBERS[i]
    // Multi-octave wind-gust drift coming from Mordor (off right edge of screen)
    const gustX = Math.sin(t * 0.65 + e.ph) * 18 + Math.cos(t * 1.55 + e.ph2) * 6
    const gustY = Math.sin(t * 1.15 + e.ph) * 16 + Math.cos(t * 2.35 + e.ph2) * 5
    const px = ((e.x * W - t * e.vx + gustX) % (W + 32) + (W + 32)) % (W + 32) - 16
    const py = ((e.y * H + t * e.vy + gustY) % (H + 32) + (H + 32)) % (H + 32) - 16

    // Instantaneous wind velocity angle for organic streak alignment
    const ivx = -e.vx + Math.cos(t * 0.65 + e.ph) * 11.7 - Math.sin(t * 1.55 + e.ph2) * 9.3
    const ivy = e.vy + Math.cos(t * 1.15 + e.ph) * 18.4 - Math.sin(t * 2.35 + e.ph2) * 11.8
    const velAng = Math.atan2(ivy, ivx)
    const tumble = 0.26 + 0.74 * Math.abs(Math.cos(t * e.tumbleSpd + e.ph))
    const depthAlpha = 0.55 + 0.45 * Math.min(1, e.depth)

    if (e.kind === 0) {
      // Irregular tumbling volcanic ash flake (asymmetric burnt cinder chip, never circular)
      const rot = e.ph + t * e.spinSpd
      const ca = Math.cos(rot), sa = Math.sin(rot)
      const sx = e.sz, sy = e.sz * tumble
      c.globalCompositeOperation = 'source-over'
      c.globalAlpha = (0.16 + 0.20 * tumble) * depthAlpha
      c.fillStyle = e.ashTone < 0.35 ? '#8e8a80' : e.ashTone < 0.72 ? '#bdb8ab' : '#dad4c6'
      c.beginPath()
      const vs = e.verts
      for (let v = 0; v < vs.length; v++) {
        const lx = vs[v][0] * sx, ly = vs[v][1] * sy
        const wx = px + lx * ca - ly * sa, wy = py + lx * sa + ly * ca
        if (v === 0) c.moveTo(wx, wy); else c.lineTo(wx, wy)
      }
      c.closePath()
      c.fill()
    } else if (e.kind === 1) {
      // Wind-streaked glowing Mordor ember spark: tapered asymmetric sliver + flickering soft ember bloom!
      const fSin = Math.sin(t * e.flickSpd + e.ph)
      const heat = 0.34 + 0.66 * (0.5 + 0.5 * fSin * Math.cos(t * e.flickSpd * 0.47 + e.ph2))
      const ang = velAng + Math.sin(t * e.spinSpd + e.ph) * 0.18
      const ca = Math.cos(ang), sa = Math.sin(ang)

      // 1. Soft directional warm bloom halo (only flares when ember heats up in the wind!)
      const gRad = e.sz * (2.6 + heat * 2.2)
      c.globalCompositeOperation = 'lighter'
      c.globalAlpha = (0.14 + heat * 0.34) * depthAlpha
      c.drawImage(glow, px - gRad, py - gRad, gRad * 2, gRad * 2)

      // 2. Tapered trailing wind-wisp tail behind the spark
      const tailLen = e.sz * e.streak * (0.85 + heat * 0.65)
      const tx = px - ca * tailLen, ty = py - sa * tailLen
      c.globalAlpha = (0.20 + heat * 0.32) * depthAlpha
      c.strokeStyle = heat > 0.65 ? '#ff9d44' : '#d65822'
      c.lineWidth = Math.max(0.65, e.sz * 0.42)
      c.beginPath(); c.moveTo(px + ca * e.sz * 0.7, py + sa * e.sz * 0.7); c.lineTo(tx, ty); c.stroke()

      // 3. Irregular jagged hot cinder splinter core (never a circle!)
      c.globalCompositeOperation = 'source-over'
      c.globalAlpha = (0.48 + heat * 0.44) * depthAlpha
      c.fillStyle = heat > 0.76 ? '#ffe8a8' : heat > 0.48 ? '#ff9c3c' : '#d85620'
      c.beginPath()
      const vs = e.verts, sx = e.sz * 0.85, sy = e.sz * (0.65 + 0.35 * tumble)
      for (let v = 0; v < vs.length; v++) {
        const lx = vs[v][0] * sx, ly = vs[v][1] * sy
        const wx = px + lx * ca - ly * sa, wy = py + lx * sa + ly * ca
        if (v === 0) c.moveTo(wx, wy); else c.lineTo(wx, wy)
      }
      c.closePath()
      c.fill()
    } else {
      // Smoldering dark charred volcanic flake with a tiny flickering glowing-orange burning corner!
      const rot = e.ph + t * e.spinSpd
      const ca = Math.cos(rot), sa = Math.sin(rot)
      const sx = e.sz * 1.1, sy = e.sz * (0.42 + 0.58 * tumble)
      const heat = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * e.flickSpd + e.ph2), 2)

      // Dark charred flake body
      c.globalCompositeOperation = 'source-over'
      c.globalAlpha = (0.28 + 0.22 * tumble) * depthAlpha
      c.fillStyle = '#3a342e'
      c.beginPath()
      const vs = e.verts
      for (let v = 0; v < vs.length; v++) {
        const lx = vs[v][0] * sx, ly = vs[v][1] * sy
        const wx = px + lx * ca - ly * sa, wy = py + lx * sa + ly * ca
        if (v === 0) c.moveTo(wx, wy); else c.lineTo(wx, wy)
      }
      c.closePath()
      c.fill()

      // Glowing smoldering edge along the flake's leading corner
      const ex = px + vs[0][0] * sx * ca - vs[0][1] * sy * sa
      const ey = py + vs[0][0] * sx * sa + vs[0][1] * sy * ca
      const ex2 = px + vs[1][0] * sx * ca - vs[1][1] * sy * sa
      const ey2 = py + vs[1][0] * sx * sa + vs[1][1] * sy * ca
      const gRad = e.sz * (1.8 + heat * 1.6)
      c.globalCompositeOperation = 'lighter'
      c.globalAlpha = 0.28 * heat * depthAlpha
      c.drawImage(glow, ex - gRad, ey - gRad, gRad * 2, gRad * 2)
      c.globalAlpha = (0.45 + 0.45 * heat) * depthAlpha
      c.strokeStyle = heat > 0.65 ? '#ffc462' : '#ff6822'
      c.lineWidth = Math.max(0.8, e.sz * 0.46)
      c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex2, ey2); c.stroke()
    }
  }
  c.restore()
}
