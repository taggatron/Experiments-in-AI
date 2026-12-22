// Aerial Strafing Attacks:
// - Armies of Good: GREAT EAGLES (Gwaihir's Flight) summoned from Eagles' Eyrie!
// - Armies of Sauron: FLOCK OF CROWS (Crebain of Dunland) summoned from Nazgûl Aerie!
const airCost = { gold: 240, iron: 95 }, airAngle = -.28, airLength = 420, airRadius = 86
const airCos = Math.cos(airAngle), airSin = Math.sin(airAngle)
const airRuns = []
const crowFeathers = []

function airCooldown(side = activeSide) { return Math.ceil(Math.max(0, (eco[side].airAvailableAt || 0) - t - 1e-8)) }
function airReady(side = activeSide) {
  const dark = side === 'mordor', bldK = dark ? 11 : 7
  if (!units.some(u => u.k === bldK && u.h > 0 && !u.build)) {
    return dark ? 'Build a Nazgûl Aerie to unleash a Flock of Crows' : "Build Eagles' Eyrie in Minas Tirith to call the Great Eagles"
  }
  if (!started || end) return 'Air strikes are available during battle'
  if (airCooldown(side)) return 'Next ' + (dark ? 'Flock of Crows' : 'Great Eagles') + ' in ' + airCooldown(side) + 's'
  if (eco[side].cash < airCost.gold || eco[side].metal < airCost.iron) return 'Requires 240 gold and 95 iron'
  return ''
}

function airState(side = activeSide) {
  const run = airRuns.find(r => r.side === side) || null
  return { cooldown: airCooldown(side), available: !airReady(side), cost: airCost, pass: run ? { x: run.x, y: run.y, elapsed: t - run.start, impacts: run.count } : null }
}

function requestStrafe(p, side = activeSide, silent = false) {
  if (paused || end) return false
  if (typeof MP !== 'undefined' && MP.isGuest()) {
    if (!Number.isFinite(p?.x) || !Number.isFinite(p?.y)) return false
    MP.sendCommand({ type: 'strafe', x: Math.round(p.x), y: Math.round(p.y) })
    mode = ''
    return true
  }
  const reason = airReady(side)
  if (reason) { if (!silent && side === activeSide) say(reason); return false }
  if (!Number.isFinite(p?.x) || !Number.isFinite(p?.y) || p.x < 0 || p.x > MW || p.y < 0 || p.y > MH) {
    if (!silent && side === activeSide) say('Choose a point on the battlefield'); return false
  }
  eco[side].cash -= airCost.gold; eco[side].metal -= airCost.iron
  eco[side].airAvailableAt = t + 32
  airRuns.push({ side, x: p.x, y: p.y, start: t, count: 0, hit: new Set() })
  if (typeof SFX !== 'undefined') SFX.airStrike(side === 'mordor' ? 'crows' : 'eagle', p.x, p.y)
  if (side === activeSide) {
    mode = ''
    if (!silent) say(side === 'mordor' ? 'A black storm of Crebain crows descends upon the battlefield!' : "The Eagles are coming! Gwaihir's Flight swoops in!")
  }
  return true
}

function airPoint(run, along, across = 0) {
  const dir = run.side === 'mordor' ? -1 : 1
  return { x: run.x + dir * (along * airCos - across * airSin), y: run.y + dir * (along * airSin + across * airCos) }
}
function airHitTime(i) { return 1.85 + i * .095 }
function airHitPoint(run, i) { return airPoint(run, airLength * (i / 14 - .5), Math.sin(i * 2.3) * 28) }

function tickAir() {
  if (paused || end) return
  for (let i = crowFeathers.length - 1; i >= 0; i--) {
    const f = crowFeathers[i]
    f.life -= 0.016
    if (f.life <= 0) { crowFeathers.splice(i, 1); continue }
    f.x += f.vx * 0.016 + Math.sin(t * 7 + f.seed) * 0.45
    f.y += f.vy * 0.016
    f.rot += f.vr * 0.016
  }
  for (let rIdx = airRuns.length - 1; rIdx >= 0; rIdx--) {
    const run = airRuns[rIdx], age = t - run.start, dark = run.side === 'mordor', dir = dark ? -1 : 1
    // Scatter black feathers fluttering from the Crebain flock!
    if (dark && age > 0.9 && age < 4.2 && crowFeathers.length < 90 && Math.random() < 0.72) {
      const p = airPose(run, age)
      crowFeathers.push({
        x: p.x + (Math.random() - .5) * 190,
        y: p.y + (Math.random() - .5) * 115,
        vx: -dir * (18 + Math.random() * 28),
        vy: 16 + Math.random() * 32,
        rot: Math.random() * 6.283,
        vr: (Math.random() - .5) * 6,
        seed: Math.random() * 20,
        size: 3.5 + Math.random() * 4.2,
        life: 1.1 + Math.random() * 1.1
      })
    }
    while (run.count <= 14 && age >= airHitTime(run.count)) {
      const i = run.count++, along = airLength * (i / 14 - .5)
      const b = airHitPoint(run, i)
      if (typeof heroFX !== 'undefined') {
        heroFX.push({ type: 'slash', x: b.x, y: b.y - 10, angle: dark ? airAngle + Math.PI : airAngle, color: dark ? '#2d3a3e' : '#ffe078', start: t, dur: .30, r: dark ? 34 : 46 })
      }
      if (!dark && i % 3 === 0) spawnExplosion(b.x, b.y, 34, false)
      for (const u of units) {
        if (u.h <= 0 || u.k === 8 || run.hit.has(u.id)) continue
        if (dark ? u.enemy : !u.enemy) continue
        const dx = (u.x - run.x) * dir, dy = (u.y - run.y) * dir
        const x = dx * airCos + dy * airSin, y = -dx * airSin + dy * airCos
        if (Math.hypot(x - clamp(x, -airLength / 2, along), y) > airRadius + (dark && u.k === 38 ? 22 : 0)) continue
        run.hit.add(u.id)
        const bonus = (!dark && u.k === 30) ? 1.55 : (dark && (u.k === 19 || u.k === 38)) ? 1.25 : 1
        dealDamage({ enemy: dark }, u, (dark ? 210 : 310) * bonus)
        if (D[u.k][3]) u.stun = Math.max(u.stun || 0, dark ? 2.2 : 1.8)
      }
    }
    if (age >= 5.2) airRuns.splice(rIdx, 1)
  }
}

function airMarker(p, opacity, dark = false) {
  c.save(); c.translate(p.x, p.y); c.rotate(dark ? airAngle + Math.PI : airAngle); c.globalAlpha = opacity
  c.beginPath(); c.roundRect(-airLength / 2 - airRadius, -airRadius, airLength + 2 * airRadius, airRadius * 2, airRadius)
  c.fillStyle = dark ? '#18242830' : '#f2c14428'; c.fill()
  c.lineWidth = 3.2 / s; c.strokeStyle = dark ? '#161c1e' : '#4a3614'; c.stroke()
  c.setLineDash([12 / s, 6 / s]); c.lineDashOffset = -t * 24 / s
  c.lineWidth = 2 / s; c.strokeStyle = dark ? '#8ba8ae' : '#ffe27c'; c.stroke(); c.setLineDash([])
  for (let x = -160; x <= 160; x += 80) {
    c.beginPath(); c.moveTo(x - 10, -12); c.lineTo(x + 4, 0); c.lineTo(x - 10, 12)
    c.strokeStyle = dark ? '#1b2224' : '#5e4214'; c.lineWidth = 4 / s; c.stroke()
    c.strokeStyle = dark ? '#c2d8dc' : '#fff7cf'; c.lineWidth = 1.8 / s; c.stroke()
  }
  c.restore()
}

function airPose(run, age) {
  const a = age - 2.55
  const exit = Math.max(0, a - .7), enter = Math.max(0, -a - .7)
  const along = a * 310 - 165 + exit * exit * 340 - enter * enter * 240
  const altitude = 110 + exit * exit * 115 + enter * enter * 75
  const p = airPoint(run, along)
  return { x: p.x, y: p.y - altitude, altitude, angle: (run.side === 'mordor' ? 0 : airAngle) - .22 * exit + .18 * enter, w: 158 + altitude * .18 }
}

// 18 deterministic Crebain flock offsets (natural swirling cloud of black crows!)
const CROW_FLOCK = Array.from({ length: 18 }, (_, i) => {
  const a = i * 2.39996
  const rad = 18 + Math.sqrt(i / 17) * 118
  return {
    ox: Math.cos(a) * rad * 1.15,
    oy: Math.sin(a) * rad * 0.72,
    ph: (i * 0.37) % 1,
    spd: 2.3 + (i % 5) * 0.28,
    sz: 42 + (i % 4) * 9,
    altOff: ((i * 19) % 36) - 18
  }
})

function drawAir() {
  if (mode === 'strafe') airMarker(mouse, 1, activeSide === 'mordor')
  for (const run of airRuns) {
    const dark = run.side === 'mordor'
    const age = t - run.start
    if (age < 2.0) airMarker(run, .82 * clamp((2.0 - age) * 2, 0, 1), dark)
    const p = airPose(run, age)
    if (dark) {
      // Swirling Crebain of Dunland FLOCK OF CROWS!
      const cImg = (typeof crowArt !== 'undefined' && crowArt.naturalWidth) ? crowArt : null
      if (!cImg) continue
      const asp = cImg.height / cImg.width
      for (let i = 0; i < CROW_FLOCK.length; i++) {
        const b = CROW_FLOCK[i]
        const swirl = age * 1.9 + i * 0.45
        const ox = b.ox + Math.cos(swirl) * 22
        const oy = b.oy + Math.sin(swirl * 1.2) * 14 + b.altOff
        const w = b.sz + p.altitude * 0.08, h = w * asp
        const phase = age * b.spd + b.ph
        const flap = Math.cos(phase * Math.PI * 2)
        // Ground shadow flock
        c.save(); c.translate(p.x + ox + p.altitude * .40, p.y + oy + p.altitude + b.altOff * .3); c.rotate(p.angle * .25); c.globalAlpha = .20
        paintMotionFrame(c, 'crow', phase, -w * .45, -h * .32, w * .9, h * .64, false, true); c.restore()
        // Diving flapping crow
        c.save(); c.translate(p.x + ox, p.y + oy + flap * h * .09); c.rotate(p.angle * .35 + Math.sin(swirl) * 0.14)
        paintMotionFrame(c, 'crow', phase, -w / 2, -h / 2, w, h)
        c.restore()
      }
      continue
    }
    const spriteImg = eagleArt
    if (!spriteImg?.naturalWidth) continue
    const w = p.w, h = w * spriteImg.height / spriteImg.width
    const formation = [[0, 0, 0], [-78, -52, 1.3], [-82, 54, 2.5]]
    for (const [ox, oy, ph] of formation) {
      const phase = age * .89 - .53 * Math.tanh((age - 2.4) / .8) + ph
      const flap = Math.cos(phase * Math.PI * 2 - .35)
      c.save(); c.translate(p.x + ox + p.altitude * .42, p.y + oy + p.altitude); c.rotate(p.angle * .4); c.globalAlpha = .24
      paintMotionFrame(c, 'eagle', phase, -w * .45, -h * .32, w * .9, h * .64, false, true); c.restore()
      c.save(); c.translate(p.x + ox, p.y + oy + flap * h * .024); c.rotate(p.angle * .4)
      paintMotionFrame(c, 'eagle', phase, -w / 2, -h / 2, w, h)
      c.restore()
    }
  }
  // Draw drifting black crow feathers!
  if (crowFeathers.length) {
    c.save()
    for (let i = 0; i < crowFeathers.length; i++) {
      const f = crowFeathers[i]
      c.save(); c.translate(f.x, f.y); c.rotate(f.rot); c.globalAlpha = clamp(f.life, 0, 1) * 0.85
      c.fillStyle = '#15191d'
      c.beginPath(); c.ellipse(0, 0, f.size, f.size * 0.34, 0, 0, Math.PI * 2); c.fill()
      c.restore()
    }
    c.restore()
  }
}
