// Sauron's Amphibious Lake Crossings: Mordor War Barges sail across the surrounding lakes
// of the Anduin / Harlond / Westmere onto Pelennor beaches, drop armored boarding ramps,
// unload Orcs, Trolls, Archers, Pioneers & Siege units, and moor at shore ready to transform
// into Sauron's War Camp chain: Mordor War Camp -> Nazgûl Aerie -> Orc War Pits -> Siege Foundry.
const bargeArt = img('9.png')
const LAKE_SITES = [
  { x: 4000, y: 2340, name: 'Harlond East Shore' },
  { x: 4410, y: 1900, name: 'Osgiliath Shore' },
  { x: 2580, y: 2640, name: 'South Harlond Cove' },
  { x: 4380, y: 720,  name: 'Cair Andros Inlet' },
  { x: 1180, y: 2380, name: 'Westmere Cape' },
  { x: 1000, y: 1660, name: 'Erech Bay' }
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
  const campDone = hasDone(10), aerieDone = hasDone(11), pitsDone = hasDone(12)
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
function nextBargeLabel() {
  const k = nextBargeTarget()
  return k ? 'Next: ' + D[k][0] : ''
}

function startTransform(barge, targetK, preferredWorker = null, silent = false) {
  if (!barge || barge.k !== 9 || barge.h <= 0 || barge.transform) return false
  const opt = bargeTransformOptions().find(o => o.k === targetK)
  if (!opt || !opt.unlocked) {
    if (!silent && activeSide === 'mordor') say(opt?.lockReason || 'Construction locked')
    return false
  }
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
    say(dispatched.length ? 'Orc Pioneers fortifying Barge into ' + D[targetK][0] : 'Send an Orc Pioneer to fortify Barge into ' + D[targetK][0])
  }
  return true
}

function drawTransformingBarge(c, u, x, y, w, h, t) {
  const tr = u.transform, tgt = art[tr.targetK]
  const p = clamp(1 - tr.left / tr.total, 0, 1)
  c.save(); c.globalAlpha = clamp(1 - p * .72, .22, 1)
  paintSprite(c, art[9], x, y, w, h)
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
  const beach = accessible({ x, y })
  const lake = findLakeSpawn(beach)
  const cargo = []
  let at = 4.4
  unitKs.forEach((k, idx) => {
    const huge = k === 28 || k === 29, heavy = k === 26 || k === 27
    const dur = huge ? 2.8 : heavy ? 2.1 : 1.6
    const lane = ((idx % 3) - 1) * (huge ? 44 : 34)
    cargo.push({ k, at, duration: dur, lane, id: 9200 + uid * 24 + idx, enemy: true, facing: Math.atan2(MINAS_TIRITH_CENTER.y - beach.y, MINAS_TIRITH_CENTER.x - beach.x), moving: true, stride: 0, flash: 0 })
    at += huge ? 1.8 : heavy ? 1.1 : idx % 3 === 2 ? .52 : .18
  })
  const close = cargo.length ? Math.max(...cargo.map(q => q.at + q.duration)) + .3 : 4.6
  const L = {
    x: beach.x, y: beach.y, sx: lake.sx, sy: lake.sy, dirX: lake.dirX, dirY: lake.dirY,
    since: t, cargo, close, finish: close + .8,
    autoTransform: !!opts.autoTransform, targetK: opts.targetK || 0,
    firstMordor: !!opts.firstMordor, releasedUnits: [], beached: false
  }
  landings.push(L)
  if (typeof SFX !== 'undefined') SFX.barge('approach', beach.x, beach.y)
  if (opts.watch) watchLanding(L)
  return L
}

// Scripted Sauron lake assault waves when playing 1P Gondor
function dispatch(n) {
  wave = n; next = t + 58
  const site = LAKE_SITES[(n - 1) % LAKE_SITES.length]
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
  if (matchMode === 'gondor') say('Mordor War Barge Wave ' + n + ' crossing ' + site.name + '!')
  return L
}

function validBargeSite(p) {
  if (p.x < 120 || p.x > MW - 120 || p.y < 120 || p.y > MH - 120) return false
  if (!openGround[tile(p)] || trenchAt(p, 35)) return false
  if (!nearLakeShore(p, 260)) return false
  if (units.some(v => !D[v.k][3] && dist(p, v) < (240 + D[v.k][1]) * .44)) return false
  if (landings.some(L => dist(p, L) < 250)) return false
  return true
}

function callBarge(side, p, silent = false) {
  if (side !== 'mordor') return false
  if (bargeCooldown()) { if (!silent && side === activeSide) say('Next War Barge ready in ' + bargeCooldown() + 's'); return false }
  if (!validBargeSite(p)) { if (!silent && side === activeSide) say('Choose a clear beach along one of the surrounding lakes'); return false }
  if (!paySide('mordor', 140, 65, silent)) return false
  eco.mordor.bargeCooldownAt = t + 12
  spawnBargeLanding(p.x, p.y, [22, 23, 23, 25], { watch: false, autoTransform: isAISide('mordor') })
  if (!silent && side === activeSide) say('Mordor War Barge crossing the lake! Fortify with Orc Pioneers on shore')
  return true
}

function watchLanding(L = landings[0]) {
  if (!L) return
  mode = ''
  tour = { x: cam.x, y: cam.y, z: zoom, from: t, target: L }
}

function landingCamera() {
  if (!tour) return
  const L = tour.target && landings.includes(tour.target) ? tour.target : landings[0]
  if (!L) { tour = null; return }
  const age = t - L.since
  const f = ease((t - tour.from) / 1.0) * (1 - ease((age - L.finish + 1.0) / 1.0))
  const fit = Math.min(W / 1200, (H - T - B) / 720) / Math.max(W / 1800, (H - T - B) / 1100)
  cam.x = mix(tour.x, L.x - L.dirX * 80, f); cam.y = mix(tour.y, L.y - L.dirY * 60, f)
  zoom = mix(tour.z, fit, f)
}

function exitPosition(L, q, f) {
  // Move inland away from lake water normal (dirX, dirY points OUT into water, so -dirX, -dirY points INLAND!)
  const inX = -L.dirX, inY = -L.dirY
  const perpX = -inY, perpY = inX
  const distOut = 48 + 135 * f
  const lane = q.lane * ease(f)
  return { x: L.x + inX * distOut + perpX * lane, y: L.y + inY * distOut + perpY * lane }
}

function updateLanding() {
  if (!landings.length) return
  const done = []
  for (const L of landings) {
    const age = t - L.since
    if (!L.beached && age >= 4.0) {
      L.beached = true
      if (typeof SFX !== 'undefined') SFX.barge('beach', L.x, L.y)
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
      barge.dirX = L.dirX; barge.dirY = L.dirY
      if (L.firstMordor && activeSide === 'mordor') {
        sel = [barge]
        say('War Barge beached! Select Mordor War Camp to establish Sauron\'s HQ!')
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
  return a < 4.0 ? 'Crossing Lake' : a < L.close ? 'Disembarking' : 'Mooring'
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
    const f = ease(clamp((t - L.since) / 4.0, 0, 1))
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
  c.translate(x, y)
  c.rotate(ang)
  // Soft feathered V-wake foaming behind the War Barge stern across the lake
  for (let i = 0; i < 7; i++) {
    const phase = (t * 1.25 + i * .142) % 1
    const distBack = 58 + phase * 205 * speedFactor
    const spread = 20 + phase * 76
    c.globalAlpha = (1 - phase) * (1 - phase) * .42 * speedFactor
    c.strokeStyle = '#d4f1f5'
    c.lineWidth = Math.max(1, 3.8 - phase * 2.8)
    c.beginPath()
    c.moveTo(distBack - 14, -spread * .36)
    c.quadraticCurveTo(distBack + 6, 0, distBack - 14, spread * .36)
    c.stroke()
    c.globalAlpha = (1 - phase) * .24 * speedFactor
    ellipse(distBack + 8, -spread * .52, 12 + phase * 14, 3.2, '#b8e6ee')
    ellipse(distBack + 8, spread * .52, 12 + phase * 14, 3.2, '#b8e6ee')
  }
  c.restore()
}

function drawLandingOne(L) {
  if (!L || !bargeArt.naturalWidth) return
  const age = t - L.since
  const fSail = ease(clamp(age / 4.0, 0, 1))
  const bx = mix(L.sx, L.x, fSail), by = mix(L.sy, L.y, fSail)
  const speedFactor = age < 4.0 ? Math.sin(clamp(age / 4.0, 0, 1) * Math.PI) * .85 + .25 : Math.max(0, 1 - (age - 4.0) * 1.6) * .35
  const bob = Math.sin(t * 3.8 + L.x * .01) * (age < 4.0 ? 4.2 : 1.0)
  const w = D[9][1], h = w * bargeArt.height / bargeArt.width

  c.save()
  drawWaterWake(bx, by + 18, L.dirX, L.dirY, speedFactor)
  // Gentle shoreline surf ripple once moored
  if (age >= 3.6) {
    const rf = (t * .7 + L.x * .01) % 1
    c.globalAlpha = (1 - rf) * .35
    c.strokeStyle = '#cceff5'; c.lineWidth = 2.4
    c.beginPath(); c.ellipse(bx, by + 22, w * (.38 + rf * .16), h * (.22 + rf * .10), 0, 0, Math.PI * 2); c.stroke()
  }
  c.globalAlpha = 1
  // Soft hull shadow in the dark lake water
  ellipse(bx + 8, by + h * .18, w * .34, h * .14, 'rgba(6,16,24,.24)')
  c.translate(bx, by + bob)
  // Flip barge horizontally if approaching from western lakes so prow faces inland!
  if (L.dirX < -.2) c.scale(-1, 1)
  paintSprite(c, bargeArt, -w / 2, -h * .72, w, h)
  // Flickering fire braziers aboard barge
  const flk = .8 + .2 * Math.sin(t * 18 + L.x)
  glow(-w * .24, -h * .16, 22 * flk, '#ff6d1f')
  glow(w * .26, -h * .36, 18 * flk, '#ff7d26')
  c.restore()

  // Render disembarking Orcs / Trolls / Mûmakil marching onto shore
  for (const q of L.cargo) {
    if (q.released || age < q.at) continue
    const f = clamp((age - q.at) / q.duration, 0, 1)
    const p = exitPosition(L, q, f)
    const uw = D[q.k][1] * (.72 + .28 * ease(f))
    const ua = art[q.k], uh = uw * (ua?.naturalHeight || 1) / (ua?.naturalWidth || 1)
    q.stride = f * 170
    c.save(); c.globalAlpha = ease(f * 5)
    ellipse(p.x, p.y + uh * .22, uw * .4, uw * .12, 'rgba(18,22,16,.38)')
    drawMobile(c, q, p.x - uw / 2, p.y + uh * .26 - uh, uw, uh, t)
    c.restore()
  }
}

// Subtle shimmering water glints across the surrounding lakes
const LAKE_SPARKLES = Array.from({ length: 75 }, (_, i) => {
  const s1 = Math.sin(i * 91.7) * 43758.5453, rx = s1 - Math.floor(s1)
  const s2 = Math.sin(i * 157.3) * 28471.1371, ry = s2 - Math.floor(s2)
  return { x: rx * 5600, y: ry * 3200, phase: i * 1.37 }
})
function drawLakeSparkles() {
  const rx = W / (2 * s) + 120, ry = (H - T - B) / (2 * s) + 120
  c.save()
  for (const sp of LAKE_SPARKLES) {
    if (Math.abs(sp.x - cam.x) > rx || Math.abs(sp.y - cam.y) > ry) continue
    if (!isWaterAt(sp)) continue
    const p = .5 + .5 * Math.sin(t * 2.1 + sp.phase)
    if (p < .35) continue
    c.globalAlpha = (p - .35) * .38
    c.fillStyle = '#c8ecf5'
    c.beginPath()
    c.ellipse(sp.x + Math.sin(t * .8 + sp.phase) * 8, sp.y, 14 * p, 2.2, 0, 0, Math.PI * 2)
    c.fill()
  }
  c.restore()
}
