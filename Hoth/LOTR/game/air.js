// Aerial Strafing Attacks:
// - Armies of Good: GREAT EAGLES (Gwaihir's Flight) summoned from Eagles' Eyrie!
// - Armies of Sauron: NAZGÛL WINGED TERROR RAID summoned from Nazgûl Aerie!
// Mirrors Hoth's X-wing & TIE Bomber strafing mechanics with rich flapping wings, ground shadows & dive strikes.
const airCost = { gold: 240, iron: 95 }, airAngle = -.28, airLength = 420, airRadius = 86
const airCos = Math.cos(airAngle), airSin = Math.sin(airAngle)
const airRuns = []
let eagleShadow = null, fellShadow = null

function airCooldown(side = activeSide) { return Math.ceil(Math.max(0, (eco[side].airAvailableAt || 0) - t - 1e-8)) }
function airReady(side = activeSide) {
  const dark = side === 'mordor', bldK = dark ? 11 : 7
  if (!units.some(u => u.k === bldK && u.h > 0 && !u.build)) {
    return dark ? 'Build a Nazgûl Aerie to call a Fellbeast Raid' : "Build Eagles' Eyrie in Minas Tirith to call the Great Eagles"
  }
  if (!started || end) return 'Air strikes are available during battle'
  if (airCooldown(side)) return 'Next ' + (dark ? 'Nazgûl Raid' : 'Great Eagles') + ' in ' + airCooldown(side) + 's'
  if (eco[side].cash < airCost.gold || eco[side].metal < airCost.iron) return 'Requires 240 gold and 95 iron'
  return ''
}

function airState(side = activeSide) {
  const run = airRuns.find(r => r.side === side) || null
  return { cooldown: airCooldown(side), available: !airReady(side), cost: airCost, pass: run ? { x: run.x, y: run.y, elapsed: t - run.start, impacts: run.count } : null }
}

function requestStrafe(p, side = activeSide, silent = false) {
  if (paused || end) return false
  const reason = airReady(side)
  if (reason) { if (!silent && side === activeSide) say(reason); return false }
  if (!Number.isFinite(p?.x) || !Number.isFinite(p?.y) || p.x < 0 || p.x > MW || p.y < 0 || p.y > MH) {
    if (!silent && side === activeSide) say('Choose a point on the battlefield'); return false
  }
  eco[side].cash -= airCost.gold; eco[side].metal -= airCost.iron
  eco[side].airAvailableAt = t + 32
  airRuns.push({ side, x: p.x, y: p.y, start: t, count: 0, hit: new Set() })
  if (typeof SFX !== 'undefined') SFX.airStrike(side === 'mordor' ? 'nazgul' : 'eagle', p.x, p.y)
  if (side === activeSide) {
    mode = ''
    if (!silent) say(side === 'mordor' ? 'The Nazgûl descend upon the Pelennor!' : 'The Eagles are coming! Gwaihir\'s Flight swoops in!')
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
  for (let rIdx = airRuns.length - 1; rIdx >= 0; rIdx--) {
    const run = airRuns[rIdx], age = t - run.start, dark = run.side === 'mordor', dir = dark ? -1 : 1
    while (run.count <= 14 && age >= airHitTime(run.count)) {
      const i = run.count++, along = airLength * (i / 14 - .5)
      const b = airHitPoint(run, i)
      if (typeof heroFX !== 'undefined') {
        heroFX.push({ type: 'slash', x: b.x, y: b.y - 10, angle: dark ? airAngle + Math.PI : airAngle, color: dark ? '#b842ff' : '#ffe078', start: t, dur: .36, r: 46 })
      }
      if (i % 3 === 0) spawnExplosion(b.x, b.y, 34, dark)
      for (const u of units) {
        if (u.h <= 0 || u.k === 8 || run.hit.has(u.id)) continue
        if (dark ? u.enemy : !u.enemy) continue
        const dx = (u.x - run.x) * dir, dy = (u.y - run.y) * dir
        const x = dx * airCos + dy * airSin, y = -dx * airSin + dy * airCos
        if (Math.hypot(x - clamp(x, -airLength / 2, along), y) > airRadius) continue
        run.hit.add(u.id)
        const bonus = (!dark && u.k === 30) ? 1.55 : 1 // Great Eagles shred Nazgûl Fellbeasts!
        dealDamage({ enemy: dark }, u, 310 * bonus)
        if (D[u.k][3]) u.stun = Math.max(u.stun || 0, 1.8)
      }
    }
    if (age >= 5.2) airRuns.splice(rIdx, 1)
  }
}

function airMarker(p, opacity, dark = false) {
  c.save(); c.translate(p.x, p.y); c.rotate(dark ? airAngle + Math.PI : airAngle); c.globalAlpha = opacity
  c.beginPath(); c.roundRect(-airLength / 2 - airRadius, -airRadius, airLength + 2 * airRadius, airRadius * 2, airRadius)
  c.fillStyle = dark ? '#9a2be024' : '#f2c14428'; c.fill()
  c.lineWidth = 3.2 / s; c.strokeStyle = dark ? '#321445' : '#4a3614'; c.stroke()
  c.setLineDash([12 / s, 6 / s]); c.lineDashOffset = -t * 24 / s
  c.lineWidth = 2 / s; c.strokeStyle = dark ? '#d478ff' : '#ffe27c'; c.stroke(); c.setLineDash([])
  for (let x = -160; x <= 160; x += 80) {
    c.beginPath(); c.moveTo(x - 10, -12); c.lineTo(x + 4, 0); c.lineTo(x - 10, 12)
    c.strokeStyle = dark ? '#4b1a66' : '#5e4214'; c.lineWidth = 4 / s; c.stroke()
    c.strokeStyle = dark ? '#f0c4ff' : '#fff7cf'; c.lineWidth = 1.8 / s; c.stroke()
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

function drawAir() {
  if (mode === 'strafe') airMarker(mouse, 1, activeSide === 'mordor')
  for (const run of airRuns) {
    const dark = run.side === 'mordor', spriteImg = dark ? art[30] : eagleArt
    if (!spriteImg?.naturalWidth) continue
    const age = t - run.start
    if (age < 2.0) airMarker(run, .82 * clamp((2.0 - age) * 2, 0, 1), dark)
    const p = airPose(run, age), w = p.w, h = w * spriteImg.height / spriteImg.width
    let sil = dark ? fellShadow : eagleShadow
    if (!sil) {
      const b = document.createElement('canvas'); b.width = spriteImg.width; b.height = spriteImg.height
      const g = b.getContext('2d'); g.drawImage(spriteImg, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#121a14'; g.fillRect(0, 0, b.width, b.height)
      if (dark) fellShadow = b; else eagleShadow = b
      sil = b
    }
    // V-formation of THREE Great Eagles or THREE Nazgûl Fellbeasts!
    const formation = [[0, 0, 0], [dark ? 78 : -78, -52, 1.3], [dark ? 82 : -82, 54, 2.5]]
    for (const [ox, oy, ph] of formation) {
      const flap = Math.sin(t * 8.5 + ph)
      // Ground shadow
      c.save(); c.translate(p.x + ox + p.altitude * .42, p.y + oy + p.altitude); c.rotate(p.angle * .4); c.globalAlpha = .24
      paintSprite(c, sil, -w * .45, -h * .32, w * .9, h * .64); c.restore()
      // Soaring wingbeat creature
      c.save(); c.translate(p.x + ox, p.y + oy + flap * 6); c.rotate(p.angle * .4)
      c.scale(1 + flap * .06, 1 - flap * .14)
      paintSprite(c, spriteImg, -w / 2, -h / 2, w, h)
      if (dark) glow(0, 0, 26, '#9c36ff')
      c.restore()
    }
  }
}
