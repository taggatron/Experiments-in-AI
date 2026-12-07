// Sauron's River Anduin Crossings at the Ruins of Osgiliath!
// Mordor War Barges launch from the Eastern Mordor Bank across the River Anduin,
// arrive squarely onto the Osgiliath west bank with their landing bridge facing DIRECTLY
// toward the landmass, and smoothly lower their iron-bound wooden landing bridge from
// 90° upright (locked shut with chains during crossing) down to 0° flat onto the Osgiliath shore!
const bargeHullArt = img('barge_hull.png')
const bargeArt = img('9.png')

// Prime landing slips squarely on the WEST (Pelennor/Osgiliath) shore of the distant River Anduin (7200x4000)!
const RIVER_SITES = [
  { x: 5115, y: 2250, name: 'Osgiliath Central Quay' },
  { x: 4865, y: 2780, name: 'Osgiliath South Landing' },
  { x: 5580, y: 1580, name: 'North Osgiliath Ford' },
  { x: 4720, y: 3380, name: 'Harlond River Slip' },
  { x: 5865, y: 840,  name: 'Cair Andros Crossing' }
]
const BARGE_CHAIN = [10, 11, 12, 13]
let landings = [], tour = null

Object.defineProperty(window, 'landing', {
  get() { return landings[0] || null },
  set(v) { landings = v ? [v] : [] },
  configurable: true
})

const mix = (a, b, f) => a + (b - a) * f
function ease(v) { v = clamp(v, 0, 1); return v * v * (3 - 2 * v) }
function bargeCooldown() { return Math.ceil(Math.max(0, (eco.mordor.bargeCooldownAt || 0) - t - 1e-8)) }

function bargeTransformOptions() {
  const hasDone = k => units.some(u => u.k === k && !u.build && u.h > 0)
  const hasAny = k => units.some(u => u.h > 0 && (u.k === k || (u.k === 9 && u.transform?.targetK === k)))
  const campDone = hasDone(10), pitsDone = hasDone(12)
  const raw = [
    { step: 1, k: 10, gold: hasAny(10) ? 200 : 0, iron: hasAny(10) ? 90 : 0, unlocked: !hasAny(10) || hasDone(13), lockReason: hasAny(10) ? 'Extra HQ after chain' : '' },
    { step: 2, k: 11, gold: 130, iron: 65, unlocked: campDone, lockReason: 'Needs War Camp' },
    { step: 3, k: 12, gold: 110, iron: 50, unlocked: campDone, lockReason: 'Needs War Camp' },
    { step: 4, k: 13, gold: 165, iron: 90, unlocked: campDone && pitsDone, lockReason: campDone ? 'Needs Orc War Pits' : 'Needs War Camp' }
  ]
  let recSet = false
  for (const opt of raw) {
    opt.recommended = false
    if (!recSet && opt.unlocked && !hasAny(opt.k)) { opt.recommended = true; recSet = true }
  }
  if (!recSet) {
    const fb = raw.find(o => o.k === 13 && o.unlocked) || raw.find(o => o.unlocked)
    if (fb) fb.recommended = true
  }
  return raw
}

function nextBargeTarget() {
  const opts = bargeTransformOptions()
  const rec = opts.find(o => o.recommended && o.unlocked) || opts.find(o => o.unlocked)
  return rec ? rec.k : null
}
function nextBargeLabel() { const k = nextBargeTarget(); return k ? 'Next: ' + D[k][0] : '' }

function startTransform(barge, targetK, preferredWorker = null, silent = false) {
  if (!barge || barge.k !== 9 || barge.h <= 0 || barge.transform) return false
  const opt = bargeTransformOptions().find(o => o.k === targetK)
  if (!opt || !opt.unlocked) { if (!silent && activeSide === 'mordor') say(opt?.lockReason || 'Construction locked'); return false }
  if (!paySide('mordor', opt.gold, opt.iron, silent)) return false
  barge.transform = { targetK, total: D[targetK][8], left: D[targetK][8] }
  if (typeof SFX !== 'undefined') SFX.ui('place', { side: 'mordor' })
  const dispatched = []
  if (preferredWorker && preferredWorker.k === 22 && preferredWorker.h > 0) {
    assignBuild(preferredWorker, barge, false); dispatched.push(preferredWorker)
  }
  if (activeSide === 'mordor') {
    for (const w of sel) {
      if (w.k === 22 && w.h > 0 && !dispatched.includes(w)) { assignBuild(w, barge, false); dispatched.push(w) }
    }
  }
  if (!dispatched.length) {
    const idle = units.filter(v => v.k === 22 && v.h > 0 && !v.workSite && !v.jobs?.length && v.target?.k !== 8)
      .sort((a, b) => dist(a, barge) - dist(b, barge)).slice(0, 2)
    const pool = idle.length ? idle : units.filter(v => v.k === 22 && v.h > 0).sort((a, b) => dist(a, barge) - dist(b, barge)).slice(0, 1)
    for (const w of pool) { assignBuild(w, barge, false); dispatched.push(w) }
  }
  if (!silent && activeSide === 'mordor') {
    say(dispatched.length ? 'Orc Pioneers fortifying Osgiliath Barge into ' + D[targetK][0] : 'Send an Orc Pioneer to fortify Barge into ' + D[targetK][0])
  }
  return true
}

// ---- ARTICULATED 3D UPRIGHT-TO-LOWERED IRON LANDING BRIDGE FOR MORDOR WAR BARGE ----
// drop = 0.0 -> Upright vertical assault gate locked shut between the iron bow horn-posts!
// drop = 1.0 -> Fully lowered flat timber-and-iron bridge resting squarely onto the Osgiliath shore!
function drawBargeWithBridge(ctx, w, h, drop, simT, seed = 0) {
  const hull = bargeHullArt.naturalWidth ? bargeHullArt : bargeArt
  if (!hull.naturalWidth) return
  const sx = w / 438, sy = h / 423
  const ox = -w / 2, oy = -h * .72

  // Exact bow sill hinge coordinates in barge_hull.png (438x423)
  const hingeL = { x: ox + 55 * sx, y: oy + 308 * sy }
  const hingeR = { x: ox + 114 * sx, y: oy + 344 * sy }
  // Spiked curved iron horn-post tips where the iron draw-chains anchor!
  const postL = { x: ox + 39 * sx, y: oy + 266 * sy }
  const postR = { x: ox + 116 * sx, y: oy + 302 * sy }

  // 3D Isometric hinge projection:
  // theta goes from ~92° (upright) down to 0° (lowered flat onto the shore toward lower-left landmass!)
  const d = clamp(drop, 0, 1)
  const theta = (1 - d) * (Math.PI * 0.50)
  const fwd = Math.cos(theta) // forward along bow landing vector (-62, +56)
  const up = Math.sin(theta)  // vertical height straight up (0, -78)
  const vx = (-66 * fwd) * sx
  const vy = (58 * fwd - 82 * up) * sy

  const tipL = { x: hingeL.x + vx, y: hingeL.y + vy }
  const tipR = { x: hingeR.x + vx, y: hingeR.y + vy }

  // If bridge is lowered (>0.45), draw ground contact shadow under bridge first, then hull, then bridge!
  if (d > .35) {
    ctx.save()
    ctx.fillStyle = `rgba(10,16,14,${0.32 * clamp((d - .35) / .65, 0, 1)})`
    ctx.beginPath()
    ctx.moveTo(hingeL.x + 2, hingeL.y + 8)
    ctx.lineTo(hingeR.x + 2, hingeR.y + 8)
    ctx.lineTo(tipR.x + 5, tipR.y + 10)
    ctx.lineTo(tipL.x + 5, tipL.y + 10)
    ctx.closePath(); ctx.fill()
    ctx.restore()
  }

  // Paint the clean ramp-less Mordor War Barge hull!
  paintSprite(ctx, hull, ox, oy, w, h)

  // Flickering deck fire braziers
  const flk = .82 + .18 * Math.sin(simT * 17 + seed)
  glow(ox + 108 * sx, oy + 245 * sy, 20 * flk, '#ff6d1f')
  glow(ox + 372 * sx, oy + 165 * sy, 18 * flk, '#ff7d26')

  // Paint the 3D articulated iron-bound wooden landing bridge!
  ctx.save()
  // Heavy iron frame backing
  const woodG = ctx.createLinearGradient(hingeL.x, hingeL.y, tipR.x, tipR.y)
  if (d < .35) {
    // Upright inner/outer dark iron-shod armor face catching warm brazier & skylight glint
    woodG.addColorStop(0, '#5a5048'); woodG.addColorStop(.5, '#3a3430'); woodG.addColorStop(1, '#262220')
  } else {
    // Lowered weathered dark oak planking
    woodG.addColorStop(0, '#6a5d52'); woodG.addColorStop(.55, '#86786b'); woodG.addColorStop(1, '#584e46')
  }
  ctx.fillStyle = woodG
  ctx.strokeStyle = '#1c1816'; ctx.lineWidth = Math.max(1.5, 2.8 * sx)
  ctx.beginPath()
  ctx.moveTo(hingeL.x, hingeL.y); ctx.lineTo(hingeR.x, hingeR.y)
  ctx.lineTo(tipR.x, tipR.y); ctx.lineTo(tipL.x, tipL.y)
  ctx.closePath(); ctx.fill(); ctx.stroke()

  // Longitudinal oak plank seams & spiked iron cross-straps along the bridge!
  ctx.strokeStyle = 'rgba(26,22,20,0.72)'; ctx.lineWidth = Math.max(1, 1.8 * sx)
  for (let i = 1; i <= 5; i++) {
    const f = i / 6
    const aX = mix(hingeL.x, tipL.x, f), aY = mix(hingeL.y, tipL.y, f)
    const bX = mix(hingeR.x, tipR.x, f), bY = mix(hingeR.y, tipR.y, f)
    ctx.beginPath(); ctx.moveTo(aX, aY); ctx.lineTo(bX, bY); ctx.stroke()
  }
  // Center heavy iron spine rib
  const midH = { x: (hingeL.x + hingeR.x) * .5, y: (hingeL.y + hingeR.y) * .5 }
  const midT = { x: (tipL.x + tipR.x) * .5, y: (tipL.y + tipR.y) * .5 }
  ctx.strokeStyle = '#9aa0a6'; ctx.lineWidth = Math.max(1, 2.2 * sx)
  ctx.beginPath(); ctx.moveTo(midH.x, midH.y); ctx.lineTo(midT.x, midT.y); ctx.stroke()

  // Bright forged-iron side rails & notched landing lip
  ctx.strokeStyle = '#aeb4ba'; ctx.lineWidth = Math.max(1.2, 2.6 * sx)
  ctx.beginPath()
  ctx.moveTo(hingeL.x, hingeL.y); ctx.lineTo(tipL.x, tipL.y); ctx.lineTo(tipR.x, tipR.y); ctx.lineTo(hingeR.x, hingeR.y)
  ctx.stroke()

  // Twin heavy forged-iron suspension chains running from bow horn-posts to bridge edges!
  const attachL = { x: mix(hingeL.x, tipL.x, .78), y: mix(hingeL.y, tipL.y, .78) }
  const attachR = { x: mix(hingeR.x, tipR.x, .78), y: mix(hingeR.y, tipR.y, .78) }
  ctx.strokeStyle = '#2c2d30'; ctx.lineWidth = Math.max(1.4, 2.8 * sx)
  ctx.setLineDash([4 * sx, 2.2 * sx])
  ctx.beginPath()
  ctx.moveTo(postL.x, postL.y); ctx.lineTo(attachL.x, attachL.y)
  ctx.moveTo(postR.x, postR.y); ctx.lineTo(attachR.x, attachR.y)
  ctx.stroke()
  ctx.setLineDash([])
  // Steel link highlights on chains
  ctx.strokeStyle = '#8b929a'; ctx.lineWidth = Math.max(.8, 1.1 * sx)
  ctx.setLineDash([2.5 * sx, 3.7 * sx])
  ctx.beginPath()
  ctx.moveTo(postL.x, postL.y); ctx.lineTo(attachL.x, attachL.y)
  ctx.moveTo(postR.x, postR.y); ctx.lineTo(attachR.x, attachR.y)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.restore()
}

function drawTransformingBarge(c, u, x, y, w, h, t) {
  const tr = u.transform, tgt = art[tr.targetK]
  const p = clamp(1 - tr.left / tr.total, 0, 1)
  c.save(); c.globalAlpha = clamp(1 - p * .72, .22, 1)
  c.translate(u.x, u.y + h * .26)
  drawBargeWithBridge(c, w, h, 1, t, u.id)
  c.restore()
  if (tgt?.naturalWidth) {
    const tw = D[tr.targetK][1], th = tw * tgt.height / tgt.width
    const tx = u.x - tw / 2, ty = u.y + th * .28 - th
    c.save()
    c.beginPath(); c.rect(tx - 10, ty + th * (1 - p), tw + 20, th * p + 10); c.clip()
    paintSprite(c, tgt, tx, ty, tw, th)
    c.restore()
    const seamY = ty + th * (1 - p)
    c.save()
    const beam = c.createLinearGradient(tx, seamY - 12, tx, seamY + 12)
    beam.addColorStop(0, '#ff551100'); beam.addColorStop(.5, '#ff8833cc'); beam.addColorStop(1, '#ffaa4400')
    c.fillStyle = beam; c.fillRect(tx - 8, seamY - 10, tw + 16, 20)
    for (let i = 0; i < 5; i++) {
      const fx = tx + tw * (.15 + ((i * .21 + t * .42) % .7))
      glow(fx, seamY, 10 + 4 * Math.sin(t * 16 + i), '#ff7828')
    }
    c.restore()
  }
}

function spawnBargeLanding(x, y, unitKs, opts = {}) {
  // Always beach cleanly on the WEST (Pelennor/Osgiliath) riverbank so the barge's prow & bridge land ON DRY LAND!
  const beach = typeof accessibleWestBank === 'function' ? accessibleWestBank({ x, y }) : accessible({ x, y })
  const approach = findRiverApproach(beach)
  const cargo = []
  // Crossing takes 3.7s, bridge lowers from 3.7s to 4.7s -> troops march straight down lowered bridge at 4.85s!
  let at = 4.85
  unitKs.forEach((k, idx) => {
    const huge = k === 28 || k === 29, heavy = k === 26 || k === 27
    const dur = huge ? 2.6 : heavy ? 2.0 : 1.5
    const lane = ((idx % 3) - 1) * (huge ? 42 : 30)
    cargo.push({
      k, at, duration: dur, lane,
      id: 9200 + uid * 24 + idx, enemy: true,
      facing: Math.atan2(MINAS_TIRITH_CENTER.y - beach.y, MINAS_TIRITH_CENTER.x - beach.x),
      moving: true, stride: 0, flash: 0
    })
    at += huge ? 1.7 : heavy ? 1.05 : idx % 3 === 2 ? .48 : .18
  })
  const close = cargo.length ? Math.max(...cargo.map(q => q.at + q.duration)) + .3 : 5.0
  const L = {
    x: beach.x, y: beach.y, sx: approach.sx, sy: approach.sy, dirX: approach.dirX, dirY: approach.dirY,
    since: t, cargo, close, finish: close + .75,
    autoTransform: !!opts.autoTransform, targetK: opts.targetK || 0,
    firstMordor: !!opts.firstMordor, releasedUnits: [], beached: false, bridgeSlammed: false
  }
  landings.push(L)
  if (typeof SFX !== 'undefined') SFX.barge('approach', beach.x, beach.y)
  if (opts.watch) watchLanding(L)
  return L
}

function dispatch(n) {
  wave = n; next = t + 58
  const site = RIVER_SITES[(n - 1) % RIVER_SITES.length]
  const rosters = [
    [22, 22, 23, 23, 23, 24, 24, 25, 25, 26],
    [22, 23, 23, 24, 24, 25, 25, 26, 27, 28],
    [22, 23, 23, 24, 24, 25, 25, 26, 28, 29],
    [22, 24, 24, 25, 25, 26, 26, 27, 28, 29]
  ]
  const targetK = BARGE_CHAIN[Math.min(n - 1, 3)]
  const L = spawnBargeLanding(site.x, site.y, rosters[Math.min(n - 1, 3)], {
    watch: n === 1 && matchMode === 'gondor',
    autoTransform: isAISide('mordor'),
    targetK
  })
  if (matchMode === 'gondor') say('Mordor War Barge Wave ' + n + ' crossing River Anduin at ' + site.name + '!')
  return L
}

function validBargeSite(p) {
  if (p.x < 3400 || p.x > MW - 220 || p.y < 140 || p.y > MH - 140) return false
  if (!openGround[tile(p)] || trenchAt(p, 35)) return false
  if (!nearRiverWestBank(p, 260)) return false
  if (units.some(v => !D[v.k][3] && dist(p, v) < (240 + D[v.k][1]) * .44)) return false
  if (landings.some(L => dist(p, L) < 250)) return false
  return true
}

function callBarge(side, p, silent = false) {
  if (side !== 'mordor') return false
  if (bargeCooldown()) { if (!silent && side === activeSide) say('Next War Barge ready in ' + bargeCooldown() + 's'); return false }
  if (!validBargeSite(p)) { if (!silent && side === activeSide) say('Choose a clear landing bank along the Osgiliath / River Anduin west shore'); return false }
  if (!paySide('mordor', 140, 65, silent)) return false
  eco.mordor.bargeCooldownAt = t + 12
  spawnBargeLanding(p.x, p.y, [22, 23, 23, 25], { watch: false, autoTransform: isAISide('mordor') })
  if (!silent && side === activeSide) say('Mordor War Barge crossing the River Anduin toward Osgiliath!')
  return true
}

function watchLanding(L = landings[0]) {
  if (!L) return
  mode = ''; tour = { x: cam.x, y: cam.y, z: zoom, from: t, target: L }
}

function landingCamera() {
  if (!tour) return
  const L = tour.target && landings.includes(tour.target) ? tour.target : landings[0]
  if (!L) { tour = null; return }
  const age = t - L.since
  const f = ease((t - tour.from) / 1.0) * (1 - ease((age - L.finish + 1.0) / 1.0))
  const fit = Math.min(W / 1200, (H - T - B) / 720) / Math.max(W / 1800, (H - T - B) / 1100)
  cam.x = mix(tour.x, L.x + 80, f); cam.y = mix(tour.y, L.y - 30, f)
  zoom = mix(tour.z, fit, f)
}

// Troops march straight off the lowered bow bridge (toward lower-left landmass: -0.78, +0.62)!
function exitPosition(L, q, f) {
  const bx = L.x - 58, by = L.y + 40
  const inX = -0.80, inY = 0.58
  const perpX = -inY, perpY = inX
  const distOut = 14 + 130 * f
  const lane = q.lane * ease(f)
  return { x: bx + inX * distOut + perpX * lane, y: by + inY * distOut + perpY * lane }
}

function updateLanding() {
  if (!landings.length) return
  const done = []
  for (const L of landings) {
    const age = t - L.since
    if (!L.beached && age >= 3.7) {
      L.beached = true
      if (typeof SFX !== 'undefined') SFX.barge('beach', L.x, L.y)
    }
    if (!L.bridgeSlammed && age >= 4.65) {
      L.bridgeSlammed = true
      // Thud & dust burst as the heavy iron landing bridge slams flat onto the Osgiliath riverbank!
      if (typeof SFX !== 'undefined') SFX.melee('heavy', L.x - 65, L.y + 45)
      if (typeof heroFX !== 'undefined') heroFX.push({ type: 'ring', x: L.x - 74, y: L.y + 52, r: 42, color: '#d8c49a', start: t, dur: .42 })
    }
    for (const q of L.cargo) {
      if (q.released || age < q.at + q.duration) continue
      const foot = exitPosition(L, q, 1)
      const p = accessible(foot)
      const u = add(q.k, p.x, p.y)
      u.stride = 160; u.facing = q.facing; q.released = true
      L.releasedUnits.push(u)
    }
    if (age >= L.finish) {
      const barge = add(9, L.x, L.y)
      barge.bridgeDrop = 1
      if (L.firstMordor && activeSide === 'mordor') {
        sel = [barge]
        say('War Barge landed at Osgiliath! Select Mordor War Camp to fortify Sauron\'s HQ!')
      }
      if (L.autoTransform) {
        const tk = L.targetK && bargeTransformOptions().find(o => o.k === L.targetK && o.unlocked) ? L.targetK : nextBargeTarget()
        if (tk) {
          const engs = L.releasedUnits.filter(u => u.k === 22 && u.h > 0)
          startTransform(barge, tk, engs[0] || null, true)
          for (const e of engs.slice(1)) if (barge.transform) assignBuild(e, barge, false)
        }
      }
      if (tour && tour.target === L) { cam = { x: tour.x, y: tour.y }; zoom = tour.z; tour = null }
      done.push(L)
    }
  }
  if (done.length) landings = landings.filter(L => !done.includes(L))
}

function landingPhase(L = landings[0]) {
  if (!L) return ''
  const a = t - L.since
  return a < 3.7 ? 'Crossing River Anduin' : a < 4.75 ? 'Lowering Bridge' : a < L.close ? 'Storming Osgiliath' : 'Mooring'
}

function landingUI() {
  const L = landings[0], el = $('landing')
  el.hidden = !L
  if (!L) return
  put('phase', landingPhase(L))
  put('watch', tour ? 'Return to base' : 'View War Barge')
}
$('watch').onclick = () => tour ? home() : watchLanding(landings[0])

function beacon() {
  if (!landings.length) return
  for (const L of landings) {
    const f = ease(clamp((t - L.since) / 3.7, 0, 1))
    const bx = mix(L.sx, L.x, f) * mx, by = mix(L.sy, L.y, f) * my
    m.save(); m.strokeStyle = '#ff6828'; m.lineWidth = 2.6
    m.beginPath(); m.arc(bx, by, 9 + 3.5 * Math.sin(t * 4.5), 0, Math.PI * 2); m.stroke()
    m.fillStyle = '#ff4418'; m.fillRect(bx - 3.5, by - 3.5, 7, 7); m.restore()
  }
}

function drawWaterWake(x, y, dirX, dirY, speedFactor) {
  if (speedFactor < .02) return
  c.save()
  const ang = Math.atan2(dirY, dirX)
  c.translate(x, y); c.rotate(ang)
  for (let i = 0; i < 7; i++) {
    const phase = (t * 1.25 + i * .142) % 1
    const distBack = 56 + phase * 195 * speedFactor
    const spread = 18 + phase * 70
    c.globalAlpha = (1 - phase) * (1 - phase) * .44 * speedFactor
    c.strokeStyle = '#d4f1f5'; c.lineWidth = Math.max(1, 3.6 - phase * 2.6)
    c.beginPath(); c.moveTo(distBack - 14, -spread * .36); c.quadraticCurveTo(distBack + 6, 0, distBack - 14, spread * .36); c.stroke()
    c.globalAlpha = (1 - phase) * .24 * speedFactor
    ellipse(distBack + 8, -spread * .52, 12 + phase * 12, 3, '#b8e6ee')
    ellipse(distBack + 8, spread * .52, 12 + phase * 12, 3, '#b8e6ee')
  }
  c.restore()
}

function drawLandingOne(L) {
  if (!L) return
  const age = t - L.since
  const fSail = ease(clamp(age / 3.7, 0, 1))
  // Barge sails from East Bank across River Anduin directly bow-first onto the Osgiliath West Bank!
  const bx = mix(L.sx, L.x, fSail), by = mix(L.sy, L.y, fSail)
  // Animated landing bridge: upright (0.0) while crossing -> hinges smoothly down (0->1) on shore!
  const bridgeDrop = ease(clamp((age - 3.7) / 0.95, 0, 1))
  const speedFactor = age < 3.7 ? Math.sin(clamp(age / 3.7, 0, 1) * Math.PI) * .85 + .22 : Math.max(0, 1 - (age - 3.7) * 1.6) * .30
  const bob = Math.sin(t * 3.8 + L.x * .01) * (age < 3.7 ? 3.8 : .8)
  const w = D[9][1], h = w * 423 / 438

  c.save()
  drawWaterWake(bx, by + 16, L.dirX, L.dirY, speedFactor)
  if (age >= 3.4) {
    const rf = (t * .7 + L.x * .01) % 1
    c.globalAlpha = (1 - rf) * .34
    c.strokeStyle = '#cceff5'; c.lineWidth = 2.2
    c.beginPath(); c.ellipse(bx, by + 18, w * (.36 + rf * .15), h * (.18 + rf * .08), 0, 0, Math.PI * 2); c.stroke()
  }
  c.globalAlpha = 1
  ellipse(bx + 8, by + h * .18, w * .34, h * .14, 'rgba(6,16,24,.24)')
  c.translate(bx, by + bob)
  drawBargeWithBridge(c, w, h, bridgeDrop, t, L.x)
  c.restore()

  // Render disembarking Orcs marching straight down the lowered landing bridge onto Osgiliath!
  for (const q of L.cargo) {
    if (q.released || age < q.at) continue
    const f = clamp((age - q.at) / q.duration, 0, 1)
    const p = exitPosition(L, q, f)
    const uw = D[q.k][1] * (.78 + .22 * ease(f))
    const ua = art[q.k], uh = uw * (ua?.naturalHeight || 1) / (ua?.naturalWidth || 1)
    q.stride = f * 180
    c.save(); c.globalAlpha = ease(f * 5)
    ellipse(p.x, p.y + uh * .22, uw * .4, uw * .12, 'rgba(18,22,16,.38)')
    drawMobile(c, q, p.x - uw / 2, p.y + uh * .26 - uh, uw, uh, t)
    c.restore()
  }
}

// Animated sunlit current glints drifting downstream along the River Anduin!
const RIVER_SPARKLES = Array.from({ length: 85 }, (_, i) => {
  const s1 = Math.sin(i * 91.7) * 43758.5453, rx = s1 - Math.floor(s1)
  const s2 = Math.sin(i * 157.3) * 28471.1371, ry = s2 - Math.floor(s2)
  return { u: rx, v: ry, phase: i * 1.43 }
})
function drawLakeSparkles() {
  const rx = W / (2 * s) + 120, ry = (H - T - B) / (2 * s) + 120
  c.save()
  for (const sp of RIVER_SPARKLES) {
    // Drift steadily downstream (NE -> SSW) following River Anduin current!
    const y = ((sp.v * MH + t * 28) % MH + MH) % MH
    const x = riverCenterXAt(y) + (sp.u - .5) * 440
    if (Math.abs(x - cam.x) > rx || Math.abs(y - cam.y) > ry) continue
    if (!isWaterAt({ x, y })) continue
    const p = .5 + .5 * Math.sin(t * 2.4 + sp.phase)
    if (p < .32) continue
    c.globalAlpha = (p - .32) * .42
    c.fillStyle = '#d4f2f8'
    c.save(); c.translate(x, y); c.rotate(1.98) // aligned diagonally with River Anduin flow!
    c.beginPath(); c.ellipse(0, 0, 15 * p, 2.0, 0, 0, Math.PI * 2); c.fill()
    c.restore()
  }
  c.restore()
}
