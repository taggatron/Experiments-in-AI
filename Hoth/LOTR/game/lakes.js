// Sauron's River Anduin Crossings at the Ruins of Osgiliath!
// Mordor War Barges launch from the Eastern Mordor Bank across the River Anduin,
// arrive squarely onto the Osgiliath west bank with their landing bridge facing DIRECTLY
// toward the landmass, and smoothly lower their iron-bound wooden landing bridge from
// 90° upright (locked shut with chains during crossing) down to 0° flat onto the Osgiliath shore!
const bargeHullArt = img('barge_hull.png')
const bargeArt = img('9.png')
const bargeBridgeDeckArt = img('barge_bridge_deck.png')
const bargeBridgeOuterArt = img('barge_bridge_outer.png')
const bargeHornFrontArt = img('barge_horn_front.png')

// Prime landing slips squarely on the WEST (Pelennor/Osgiliath) shore of the distant River Anduin (7200x4000)!
const RIVER_SITES = [
  { x: 5115, y: 2250, name: 'Osgiliath Central Quay' },
  { x: 4865, y: 2780, name: 'Osgiliath South Landing' },
  { x: 5580, y: 1580, name: 'North Osgiliath Ford' },
  { x: 4720, y: 3380, name: 'Harlond River Slip' },
  { x: 5865, y: 840,  name: 'Cair Andros Crossing' }
]
const BARGE_CHAIN = [10, 11, 12, 13]
let landings = [], tour = null, blackShip = null
const BLACK_SHIPS_MIN_TIME = 720 // 12 minutes of match play time (+ Gondor Citadel Level 5!)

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
  if (typeof MP !== 'undefined' && MP.isGuest()) {
    MP.sendCommand({ type: 'transformBarge', bargeId: barge.id, targetK, workerId: preferredWorker?.id || 0 })
    return true
  }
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

// Helper: draw articulated forged-iron chain with individual alternating links & catenary gravity sag!
function drawIronChain(ctx, p0, p1, sx, slack) {
  const dx = p1.x - p0.x, dy = p1.y - p0.y
  const chord = Math.hypot(dx, dy)
  if (chord < 3) return
  const mx = (p0.x + p1.x) * 0.5, my = (p0.y + p1.y) * 0.5 + slack * sx
  const step = Math.max(3.6, 5.4 * sx)
  const nLinks = Math.max(4, Math.round(chord / step))

  ctx.save()
  // Soft dark chain silhouette core for crisp readability at any zoom
  ctx.strokeStyle = 'rgba(18, 18, 20, 0.85)'
  ctx.lineWidth = Math.max(1.2, 2.2 * sx)
  ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.quadraticCurveTo(mx, my, p1.x, p1.y); ctx.stroke()

  // Alternating oval forged-iron links (wide face vs edge-on) along exact catenary curve!
  const linkRx = Math.max(1.8, 3.1 * sx)
  const linkRyWide = Math.max(1.1, 1.9 * sx)
  const linkRyEdge = Math.max(0.65, 1.0 * sx)
  for (let i = 0; i < nLinks; i++) {
    const u0 = (i + 0.5) / nLinks
    const inv = 1 - u0
    const px = inv * inv * p0.x + 2 * inv * u0 * mx + u0 * u0 * p1.x
    const py = inv * inv * p0.y + 2 * inv * u0 * my + u0 * u0 * p1.y
    const tx = 2 * inv * (mx - p0.x) + 2 * u0 * (p1.x - mx)
    const ty = 2 * inv * (my - p0.y) + 2 * u0 * (p1.y - my)
    const ang = Math.atan2(ty, tx)
    const ry = (i % 2 === 0) ? linkRyWide : linkRyEdge
    ctx.save()
    ctx.translate(px, py)
    ctx.rotate(ang)
    ctx.strokeStyle = '#18181b'; ctx.lineWidth = Math.max(1.1, 1.9 * sx)
    ctx.beginPath(); ctx.ellipse(0, 0, linkRx, ry, 0, 0, Math.PI * 2); ctx.stroke()
    ctx.strokeStyle = (i % 2 === 0) ? '#8e959e' : '#6a7078'
    ctx.lineWidth = Math.max(0.65, 0.95 * sx)
    ctx.beginPath(); ctx.ellipse(-0.3 * sx, -0.35 * sx, linkRx * 0.86, ry * 0.78, 0, Math.PI * 1.05, Math.PI * 1.92); ctx.stroke()
    ctx.restore()
  }
  // Forged iron shackle anchor rings at bow horn post & bridge bracket!
  for (const pt of [p0, p1]) {
    ctx.fillStyle = '#2a2c30'; ctx.strokeStyle = '#9aa2ab'; ctx.lineWidth = Math.max(0.7, 1.0 * sx)
    ctx.beginPath(); ctx.arc(pt.x, pt.y, Math.max(1.6, 2.5 * sx), 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  }
  ctx.restore()
}

// ---- PHOTOREALISTIC 2-SIDED 3D ARTICULATED IRON-AND-OAK LANDING BRIDGE FOR MORDOR WAR BARGE ----
// drop = 0.0 -> Upright armored Mordor kite-shield assault gate locked shut between twin iron bow horns!
// drop = 1.0 -> Fully lowered weathered oak & hammered-iron ramp resting solidly onto the Osgiliath shore!
function drawBargeWithBridge(ctx, w, h, drop, simT, seed = 0) {
  const hull = bargeHullArt.naturalWidth ? bargeHullArt : bargeArt
  if (!hull.naturalWidth) return
  const sx = w / 438, sy = h / 423
  const ox = -w / 2, oy = -h * .72

  // Exact bow sill hinge & horn-post chain anchor coordinates matching 9.png / barge_hull.png (438x423)
  const hingeL = { x: ox + 63 * sx, y: oy + 312 * sy }
  const hingeR = { x: ox + 131 * sx, y: oy + 351 * sy }
  const postL  = { x: ox + 43 * sx, y: oy + 275 * sy }
  const postR  = { x: ox + 118 * sx, y: oy + 308 * sy }

  // Weighted gravity-accelerated drop (0 -> 0.85) + authentic heavy timber shore-impact bounce (0.85 -> 1.0)!
  const rawD = clamp(drop, 0, 1)
  let theta
  if (rawD <= 0.001) {
    theta = Math.PI * 0.50
  } else if (rawD < 0.85) {
    const q = rawD / 0.85
    const fall = q * q * (1.72 - 0.72 * q)
    theta = (1 - fall) * (Math.PI * 0.50)
  } else if (rawD < 0.999) {
    const b = (rawD - 0.85) / 0.15
    theta = Math.sin(b * Math.PI) * 0.085 * (1 - b)
  } else {
    theta = 0
  }

  const fwd = Math.cos(theta) // forward along exact bow landing axis (-61, +70)
  const up  = Math.sin(theta) // vertical height straight up (0, -84)
  const vx = (-61 * fwd) * sx
  const vy = (70 * fwd - 84 * up) * sy

  const tipL = { x: hingeL.x + vx, y: hingeL.y + vy }
  const tipR = { x: hingeR.x + vx, y: hingeR.y + vy }

  // 1. Soft grounded contact shadow thrown onto the Osgiliath mud & river shallows beneath the lowering bridge!
  if (fwd > 0.25) {
    const shA = 0.36 * clamp((fwd - 0.25) / 0.75, 0, 1)
    const shDrop = (5 + 16 * up) * sy
    ctx.save()
    ctx.fillStyle = `rgba(10, 15, 14, ${shA})`
    ctx.beginPath()
    ctx.moveTo(hingeL.x + 2 * sx, hingeL.y + 6 * sy)
    ctx.lineTo(hingeR.x + 2 * sx, hingeR.y + 6 * sy)
    ctx.lineTo(hingeR.x - 61 * fwd * sx + 4 * sx, hingeR.y + 70 * fwd * sy + shDrop)
    ctx.lineTo(hingeL.x - 61 * fwd * sx + 4 * sx, hingeL.y + 70 * fwd * sy + shDrop)
    ctx.closePath(); ctx.fill()
    ctx.restore()
  }

  // 2. Paint the clean ramp-less Mordor War Barge hull!
  paintSprite(ctx, hull, ox, oy, w, h)

  // Flickering deck fire braziers
  const flk = .82 + .18 * Math.sin(simT * 17 + seed)
  glow(ox + 108 * sx, oy + 245 * sy, 20 * flk, '#ff6d1f')
  glow(ox + 372 * sx, oy + 165 * sy, 18 * flk, '#ff7d26')

  // 3. Paint the 2-sided photorealistic 3D textured bridge slab!
  // Determine visible face via exact 2D cross product of hinge width vector x hinge-to-tip vector:
  //   cross < 0 -> camera sees OUTER armored iron kite-shield gate face (upright -> tipping past ~38.5°)
  //   cross >= 0 -> camera sees INNER weathered oak & hammered iron assault deck (lowering -> flat on shore!)
  const hwX = hingeR.x - hingeL.x, hwY = hingeR.y - hingeL.y
  const cross = hwX * vy - hwY * vx
  const showingDeck = cross >= 0
  const tex = showingDeck ? bargeBridgeDeckArt : bargeBridgeOuterArt

  // 3D rigid slab thickness vector (exposes heavy forged-iron & charred-oak rim edge at every hinge angle!)
  const thX = (1.8 * up) * sx
  const thY = (6.2 * fwd + 4.4 * up) * sy

  ctx.save()
  // Heavy dark forged-iron & timber 3D slab side/leading edge walls
  const drawRimQuad = (p0, p1, col) => {
    ctx.fillStyle = col
    ctx.beginPath()
    ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y)
    ctx.lineTo(p1.x + thX, p1.y + thY); ctx.lineTo(p0.x + thX, p0.y + thY)
    ctx.closePath(); ctx.fill()
  }
  drawRimQuad(hingeL, tipL, '#23201e')
  drawRimQuad(hingeR, tipR, '#1b1918')
  drawRimQuad(tipL, tipR, showingDeck ? '#2d2b2b' : '#3a3b3e')

  // Exact orthographic 2D affine mapping of our 256x320 PBR texture onto the live hinged parallelogram!
  if (Math.abs(cross) > 4 * sx * sy && tex?.naturalWidth) {
    ctx.save()
    const tw = tex.naturalWidth, th = tex.naturalHeight
    const mA = (tipR.x - tipL.x) / tw, mB = (tipR.y - tipL.y) / tw
    const mC = (hingeL.x - tipL.x) / th, mD = (hingeL.y - tipL.y) / th
    ctx.transform(mA, mB, mC, mD, tipL.x, tipL.y)
    ctx.drawImage(tex, 0, 0, tw, th)
    // Dynamic angle-dependent ambient shading (darker when steep/edge-on, bright sunlit when flat!)
    const lightAmt = showingDeck ? clamp(0.42 + 0.58 * fwd, 0.35, 1) : clamp(0.45 + 0.48 * up, 0.35, 0.95)
    if (lightAmt < 0.96) {
      ctx.fillStyle = `rgba(12, 10, 12, ${(1 - lightAmt) * 0.52})`
      ctx.fillRect(0, 0, tw, th)
    }
    // Flickering warm orange firelight spill from the two bow deck braziers across the upper oak planks!
    if (showingDeck && fwd > 0.3) {
      const bg = ctx.createLinearGradient(0, th, 0, th * 0.32)
      bg.addColorStop(0, `rgba(255, 118, 36, ${0.22 * flk * fwd})`)
      bg.addColorStop(1, 'rgba(255, 118, 36, 0)')
      ctx.globalCompositeOperation = 'lighter'
      ctx.fillStyle = bg
      ctx.fillRect(0, th * 0.32, tw, th * 0.68)
    }
    ctx.restore()
  } else {
    // Near edge-on cross-over (~38.5°): draw solid beveled iron & charred-oak thickness cap cleanly!
    ctx.fillStyle = '#3b3c40'
    ctx.beginPath()
    ctx.moveTo(hingeL.x, hingeL.y); ctx.lineTo(hingeR.x, hingeR.y)
    ctx.lineTo(tipR.x, tipR.y); ctx.lineTo(tipL.x, tipL.y)
    ctx.closePath(); ctx.fill()
  }

  // Crisp subtle outer silhouette bevel & metallic lip highlight on leading shore wedge
  ctx.strokeStyle = 'rgba(18, 17, 17, 0.85)'; ctx.lineWidth = Math.max(1.0, 1.6 * sx)
  ctx.beginPath()
  ctx.moveTo(hingeL.x, hingeL.y); ctx.lineTo(tipL.x, tipL.y); ctx.lineTo(tipR.x, tipR.y); ctx.lineTo(hingeR.x, hingeR.y)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(186, 192, 198, 0.45)'; ctx.lineWidth = Math.max(0.8, 1.2 * sx)
  ctx.beginPath(); ctx.moveTo(tipL.x, tipL.y); ctx.lineTo(tipR.x, tipR.y); ctx.stroke()

  // Heavy forged-iron hinge barrels seating the bridge seamlessly into the barge bow deck!
  for (const hf of [0.16, 0.50, 0.84]) {
    const bx = mix(hingeL.x, hingeR.x, hf), by = mix(hingeL.y, hingeR.y, hf)
    ctx.fillStyle = '#252629'; ctx.strokeStyle = '#7e848c'; ctx.lineWidth = Math.max(0.6, 0.9 * sx)
    ctx.beginPath(); ctx.ellipse(bx, by, 3.8 * sx, 2.3 * sy, 0.52, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  }
  ctx.restore()

  // 4. Composite near-right curved iron prow cheek OVER the right hinge corner so bridge tucks physically inside the bow jaws!
  if (bargeHornFrontArt.naturalWidth) {
    paintSprite(ctx, bargeHornFrontArt, ox + 108 * sx, oy + 284 * sy, 56 * sx, 92 * sy)
  }

  // 5. Twin articulated forged-iron catenary link chains from bow horn-posts to bridge side shackles!
  const attachL = { x: mix(hingeL.x, tipL.x, 0.78), y: mix(hingeL.y, tipL.y, 0.78) }
  const attachR = { x: mix(hingeR.x, tipR.x, 0.78), y: mix(hingeR.y, tipR.y, 0.78) }
  const chainSlack = rawD >= 0.88 ? 5.5 : (rawD < 0.05 ? 2.5 : 3.2)
  drawIronChain(ctx, postL, attachL, sx, chainSlack)
  drawIronChain(ctx, postR, attachR, sx, chainSlack)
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
  // Crossing takes 3.7s, bridge lowers from 3.7s to 4.7s -> troops swarm down lowered bridge at 4.85s!
  let at = 4.85
  unitKs.forEach((k, idx) => {
    const huge = k === 28 || k === 29, heavy = k === 26 || k === 27 || k === 46
    const dur = huge ? 2.2 : heavy ? 1.7 : 1.32
    const lane = huge ? ((idx % 2) - 0.5) * 44 : ((idx % 4) - 1.5) * 22
    cargo.push({
      k, at, duration: dur, lane,
      id: 9200 + uid * 32 + idx, enemy: true,
      facing: Math.atan2(MINAS_TIRITH_CENTER.y - beach.y, MINAS_TIRITH_CENTER.x - beach.x),
      moving: true, stride: 0, flash: 0
    })
    at += huge ? 1.35 : heavy ? 0.78 : idx % 3 === 2 ? .30 : .11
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
  const waveMul = isAISide('mordor') && typeof aiDiffCfg === 'function' ? aiDiffCfg().bargeWaveDelayMul : 1
  wave = n; next = t + Math.round(58 * waveMul)
  const site = RIVER_SITES[(n - 1) % RIVER_SITES.length]
  const rosters = [
    [22, 22, 23, 23, 23, 23, 23, 23, 23, 23, 24, 24, 24, 24, 25, 25, 25, 25, 26, 26, 26],
    [22, 23, 23, 23, 23, 23, 23, 23, 24, 24, 24, 24, 25, 25, 25, 25, 26, 26, 26, 27, 46, 28],
    [22, 23, 23, 23, 23, 23, 23, 23, 24, 24, 24, 24, 24, 25, 25, 25, 25, 26, 26, 26, 46, 28, 29],
    [22, 23, 23, 23, 23, 23, 24, 24, 24, 24, 24, 25, 25, 25, 25, 26, 26, 26, 26, 27, 46, 28, 28, 29]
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
  if (typeof MP !== 'undefined' && MP.isGuest()) {
    MP.sendCommand({ type: 'callBarge', x: Math.round(p?.x || 0), y: Math.round(p?.y || 0) })
    return true
  }
  if (bargeCooldown()) { if (!silent && side === activeSide) say('Next War Barge ready in ' + bargeCooldown() + 's'); return false }
  if (!validBargeSite(p)) { if (!silent && side === activeSide) say('Choose a clear landing bank along the Osgiliath / River Anduin west shore'); return false }
  if (!paySide('mordor', 140, 65, silent)) return false
  eco.mordor.bargeCooldownAt = t + 12
  spawnBargeLanding(p.x, p.y, [22, 23, 23, 23, 23, 24, 24, 25, 25], { watch: false, autoTransform: isAISide('mordor') })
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
  const L = landings[0], bsActive = blackShip && !blackShip.moored, el = $('landing')
  el.hidden = !L && !bsActive
  if (L) {
    put('phase', landingPhase(L))
    put('watch', tour ? 'Return to base' : 'View War Barge')
  } else if (bsActive) {
    put('phase', blackShip.revealed ? 'Aragorn & Dead Storm Harlond' : 'Black Sails on River Anduin')
    put('watch', 'View Black Ship')
  }
}
$('watch').onclick = () => {
  if (landings[0]) return tour ? home() : watchLanding(landings[0])
  if (blackShip) {
    const age = t - blackShip.since, f = ease(clamp(age / 5.2, 0, 1))
    tour = null; cam = { x: mix(blackShip.sx, blackShip.x, f), y: mix(blackShip.sy, blackShip.y, f) }; zoom = 1.25; view()
  }
}

function beacon() {
  for (const L of landings) {
    const f = ease(clamp((t - L.since) / 3.7, 0, 1))
    const bx = mix(L.sx, L.x, f) * mx, by = mix(L.sy, L.y, f) * my
    m.save(); m.strokeStyle = '#ff6828'; m.lineWidth = 2.6
    m.beginPath(); m.arc(bx, by, 9 + 3.5 * Math.sin(t * 4.5), 0, Math.PI * 2); m.stroke()
    m.fillStyle = '#ff4418'; m.fillRect(bx - 3.5, by - 3.5, 7, 7); m.restore()
  }
  if (blackShip && !blackShip.moored) {
    const age = t - blackShip.since
    const f = ease(clamp(age / 5.2, 0, 1))
    const bx = mix(blackShip.sx, blackShip.x, f) * mx, by = mix(blackShip.sy, blackShip.y, f) * my
    const rev = blackShip.revealed
    // Disguised as an enemy Mordor Corsair warship on minimap until it beaches and reveals Aragorn & the Dead!
    m.save()
    m.strokeStyle = rev ? '#42ff9e' : '#ff5824'; m.lineWidth = 2.8
    m.beginPath(); m.arc(bx, by, 10 + 4 * Math.sin(t * 5.2), 0, Math.PI * 2); m.stroke()
    m.fillStyle = rev ? '#7effbe' : '#ff3a14'; m.fillRect(bx - 4, by - 4, 8, 8)
    m.restore()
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
    c.globalAlpha = (1 - phase) * (1 - phase) * .42 * speedFactor
    c.strokeStyle = '#d4f1f5'; c.lineWidth = Math.max(.8, 3.2 - phase * 2.3)
    c.lineCap = 'round'
    c.beginPath(); c.moveTo(distBack - 14, -spread * .36); c.quadraticCurveTo(distBack + 6, 0, distBack - 14, spread * .36); c.stroke()
    // Delicate feathered Kelvin-wave side foam ribbons (replacing crude solid ovals)
    c.globalAlpha = (1 - phase) * (1 - phase) * .28 * speedFactor
    c.strokeStyle = '#bce8f0'; c.lineWidth = Math.max(.7, 2.2 - phase * 1.4)
    const wLen = 14 + phase * 16
    c.beginPath()
    c.moveTo(distBack - wLen * .4, -spread * .44); c.quadraticCurveTo(distBack + 4, -spread * .56, distBack + wLen, -spread * .62)
    c.moveTo(distBack - wLen * .4,  spread * .44); c.quadraticCurveTo(distBack + 4,  spread * .56, distBack + wLen,  spread * .62)
    c.stroke()
  }
  c.restore()
}

function drawLandingOne(L) {
  if (!L) return
  const age = t - L.since
  const fSail = ease(clamp(age / 3.7, 0, 1))
  // Barge sails from East Bank across River Anduin directly bow-first onto the Osgiliath West Bank!
  const bx = mix(L.sx, L.x, fSail), by = mix(L.sy, L.y, fSail)
  // Animated landing bridge: upright armored gate (0.0) while crossing -> weighted gravity drop & shore slam (0->1)!
  const bridgeDrop = clamp((age - 3.7) / 0.95, 0, 1)
  if (bridgeDrop >= 0.85 && !L._bridgeSlammed) {
    L._bridgeSlammed = true
    if (typeof SFX !== 'undefined') SFX.grond('impact', bx - 95, by + 62)
    if (typeof spawnSmokePuff === 'function') {
      for (let p = 0; p < 6; p++) {
        spawnSmokePuff(bx - 102 + (Math.random() - .5) * 44, by + 58 + (Math.random() - .5) * 20,
          -24 + (Math.random() - .5) * 30, -14 - Math.random() * 20, 8, 24, 0.78, 'light', 0.42)
      }
    }
  }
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

// ============================================================================
// DISGUISED ENEMY CORSAIR WARSHIP — LEVEL 5 + 12:00 ARAGORN & ARMY OF THE DEAD
// ============================================================================
function launchDisguisedCorsairShip() {
  if (blackShip || eco.gondor.blackShipsTriggered) return null
  eco.gondor.blackShipsTriggered = true
  const rawBeach = { x: 4720, y: 3380 } // Harlond River Slip on the west bank of River Anduin!
  const beach = typeof accessibleWestBank === 'function' ? accessibleWestBank(rawBeach) : accessible(rawBeach)
  // Sail northward up the southern River Anduin channel disguised as an enemy Umbar Corsair warship!
  const sx = 4980, sy = 4140
  const dx = beach.x - sx, dy = beach.y - sy, len = Math.max(1, Math.hypot(dx, dy))
  const cargo = [
    { k: 33, at: 5.55, duration: 1.55, lane:   0, id: 9801, enemy: false, facing: 2.55, moving: true, stride: 0, flash: 0 }, // Aragorn leaps ashore first!
    { k: 44, at: 6.05, duration: 1.75, lane: -68, id: 9802, enemy: false, facing: 2.55, moving: true, stride: 0, flash: 0 }, // Dead Army Cluster 1
    { k: 44, at: 6.65, duration: 1.75, lane:  68, id: 9803, enemy: false, facing: 2.55, moving: true, stride: 0, flash: 0 }, // Dead Army Cluster 2
    { k: 44, at: 7.25, duration: 1.80, lane:   0, id: 9804, enemy: false, facing: 2.55, moving: true, stride: 0, flash: 0 }  // Dead Army Cluster 3
  ]
  blackShip = {
    x: beach.x + 56, y: beach.y + 18, beachX: beach.x, beachY: beach.y,
    sx, sy, dirX: dx / len, dirY: dy / len,
    since: t, cargo, revealed: false, moored: false, releasedUnits: []
  }
  if (typeof SFX !== 'undefined') SFX.barge('approach', beach.x, beach.y)
  say('Black sails on the River Anduin! A disguised Corsair warship approaches Harlond...')
  cache = ''
  return blackShip
}

function tickBlackShips() {
  if (!eco.gondor.blackShipsTriggered && citadel() && (eco.gondor.baseLevel || 1) >= 5 && t >= BLACK_SHIPS_MIN_TIME) {
    launchDisguisedCorsairShip()
  }
  if (!blackShip || blackShip.moored) return
  const age = t - blackShip.since
  if (!blackShip.revealed && age >= 5.2) {
    blackShip.revealed = true
    if (typeof SFX !== 'undefined') SFX.blackShipsReveal(blackShip.x, blackShip.y)
    if (typeof heroFX !== 'undefined') {
      heroFX.push({ type: 'ring', x: blackShip.x, y: blackShip.y, r: 265, color: '#42ff9e', start: t, dur: 1.75 })
      heroFX.push({ type: 'oathbreakers', ax: blackShip.x, ay: blackShip.y, x: blackShip.beachX - 90, y: blackShip.beachY - 30, r: 210, color: '#42ff9e', start: t, dur: 1.85 })
    }
    say("The Black Ships are Aragorn's! Heir of Isildur & the Army of the Dead storm Harlond!")
    cache = ''
  }
  for (const q of blackShip.cargo) {
    if (q.released || age < q.at + q.duration) continue
    const foot = blackShipExitPos(blackShip, q, 1)
    const p = accessible(foot)
    const u = add(q.k, p.x, p.y)
    u.stride = 160; u.facing = q.facing; q.released = true
    const foe = nearest(u, units.filter(v => v.enemy && v.h > 0), 5000)
    if (foe) u.goal = { x: foe.x, y: foe.y }
    else u.goal = { x: 3560, y: 2160 }
    blackShip.releasedUnits.push(u)
  }
  if (age >= 9.35) {
    blackShip.moored = true
    if (activeSide === 'gondor' && blackShip.releasedUnits.length) {
      sel = blackShip.releasedUnits.filter(u => u.h > 0)
    }
    cache = ''
  }
}

function blackShipExitPos(S, q, f) {
  const bx = S.x - 52, by = S.y + 18
  const inX = -0.88, inY = -0.34
  const perpX = -inY, perpY = inX
  const distOut = 20 + 165 * f
  const lane = q.lane * ease(f)
  return { x: bx + inX * distOut + perpX * lane, y: by + inY * distOut + perpY * lane }
}

function drawBlackShip() {
  if (!blackShip || typeof corsairArt === 'undefined' || !corsairArt?.naturalWidth) return
  const S = blackShip
  const age = t - S.since
  const fSail = ease(clamp(age / 5.2, 0, 1))
  const bx = mix(S.sx, S.x, fSail), by = mix(S.sy, S.y, fSail)
  const speedFactor = age < 5.2 ? Math.sin(clamp(age / 5.2, 0, 1) * Math.PI) * .92 + .24 : Math.max(0, 1 - (age - 5.2) * 1.4) * .28
  const bob = Math.sin(t * 3.4 + 1.2) * (age < 5.2 ? 3.6 : 1.1)
  const w = 228, h = w * corsairArt.height / corsairArt.width

  c.save()
  drawWaterWake(bx, by + 22, -S.dirX, -S.dirY, speedFactor)
  if (age >= 4.9) {
    const rf = (t * .65) % 1
    c.globalAlpha = (1 - rf) * .36
    c.strokeStyle = S.revealed ? '#6effc2' : '#cceff5'; c.lineWidth = 2.4
    c.beginPath(); c.ellipse(bx, by + 22, w * (.38 + rf * .18), h * (.17 + rf * .08), 0, 0, Math.PI * 2); c.stroke()
  }
  c.globalAlpha = 1
  ellipse(bx + 6, by + h * .19, w * .38, h * .14, 'rgba(6,16,24,.30)')
  c.translate(bx, by + bob)
  // Corsair hull naturally faces viewer-left (northwest toward Harlond west bank!)
  paintSprite(c, corsairArt, -w / 2, -h * .72, w, h)

  const flk = .82 + .18 * Math.sin(t * 15)
  const mastX = w * .08, mastY = -h * .60
  const waveP = Math.sin(t * 7.5) * 3.0
  if (!S.revealed) {
    // DISGUISED ENEMY CORSAIR STATE: Mordor crimson-orange deck braziers & tapered enemy crimson swallowtail pennant!
    if (typeof drawCachedGlow === 'function') {
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .58 * flk
      drawCachedGlow(c, -w * .14, -h * .24, 22 * flk, '#ff5c18', '#ffe494')
      drawCachedGlow(c, w * .18, -h * .18, 18 * flk, '#ff4810', '#ffd078')
      c.restore()
    }
    // Tapered swallowtail enemy Mordor crimson pennant pinned cleanly to the mainmast peak
    c.fillStyle = '#9c1410'; c.strokeStyle = '#ff7232'; c.lineWidth = 1.1
    c.beginPath()
    c.moveTo(mastX, mastY - 4)
    c.quadraticCurveTo(mastX + 18, mastY - 5 + waveP, mastX + 36, mastY - 1 + waveP * .6)
    c.lineTo(mastX + 27, mastY + 2 + waveP * .5)
    c.lineTo(mastX + 35, mastY + 6 + waveP * .4)
    c.quadraticCurveTo(mastX + 16, mastY + 4 + waveP * .7, mastX, mastY + 4)
    c.closePath(); c.fill(); c.stroke()
  } else {
    // REVEALED! Swirling soft radial emerald Oathbreaker mist + tapered royal Gondor standard!
    if (typeof drawCachedGlow === 'function') {
      c.save(); c.globalCompositeOperation = 'lighter'
      c.globalAlpha = .52 * flk
      drawCachedGlow(c, -w * .10, -h * .20, 44 * flk, '#1de888', '#b8ffe0')
      c.globalAlpha = .40 * flk
      drawCachedGlow(c, -w * .26, -h * .08, 34 * flk, '#38ffa0', '#d8fff0')
      for (let i = 0; i < 3; i++) {
        const ph = (t * .50 + i * .33) % 1
        c.globalAlpha = Math.sin(ph * Math.PI) * .32
        drawCachedGlow(c, -w * (.14 + ph * .26), -h * (.08 + ph * .22) + Math.sin(t * 4 + i * 2) * 4, 22 + ph * 14, '#38ffa0', '#c8ffea')
      }
      c.restore()
    }
    // Tapered royal King Elessar black-and-silver swallowtail banner pinned cleanly to mainmast peak!
    c.fillStyle = '#0f1c2e'; c.strokeStyle = '#e4f2ff'; c.lineWidth = 1.15
    c.beginPath()
    c.moveTo(mastX, mastY - 4)
    c.quadraticCurveTo(mastX + 18, mastY - 5 + waveP, mastX + 38, mastY - 1 + waveP * .6)
    c.lineTo(mastX + 28, mastY + 2 + waveP * .5)
    c.lineTo(mastX + 36, mastY + 6 + waveP * .4)
    c.quadraticCurveTo(mastX + 16, mastY + 4 + waveP * .7, mastX, mastY + 4)
    c.closePath(); c.fill(); c.stroke()
  }
  c.restore()

  // Disembarking Aragorn + 3 clusters of Army of the Dead surging off the prow onto Harlond!
  for (const q of S.cargo) {
    if (q.released || age < q.at) continue
    const f = clamp((age - q.at) / q.duration, 0, 1)
    const p = blackShipExitPos(S, q, f)
    const uw = D[q.k][1] * (.78 + .22 * ease(f))
    const ua = art[q.k], uh = uw * (ua?.naturalHeight || 1) / (ua?.naturalWidth || 1)
    q.stride = f * 200
    c.save(); c.globalAlpha = ease(f * 4.5)
    ellipse(p.x, p.y + uh * .22, uw * .44, uw * .14, q.k === 44 ? 'rgba(42,255,158,.28)' : 'rgba(18,22,16,.38)')
    drawMobile(c, q, p.x - uw / 2, p.y + uh * .26 - uh, uw, uh, t)
    c.restore()
  }
}

// Live multi-layer photorealistic flowing River Anduin water engine!
// Replaces static crude sparkle ovals with dual counter-phased scrolling real water textures,
// slower lapping shallow shoals, macro depth lighting, and real wave-crest specular glints,
// strictly masked to the pixel-accurate ragged River Anduin shoreline from ground_coverage.png.
const _waterState = {
  ready: false,
  deepMips: [],       // 4 contrast-compensated mip canvases (768 -> 384 -> 192 -> 96) of river_deep
  shoalMips: [],      // 4 contrast-compensated mip canvases of river_shoals
  specMips: [],       // 4 organic wave-crest specular highlight mip canvases extracted from river_deep
  deepPats: [],       // CanvasPatterns bound to _waterBufCtx
  shoalPats: [],      // CanvasPatterns bound to _shoalBufCtx
  specPats: [],       // CanvasPatterns bound to _waterBufCtx
  totalMask: null,    // 900x500 exact ragged river total alpha mask (shoals + deep)
  shoalMask: null,    // 900x500 exact shallow fraction mask (shoals / (shoals + deep))
  buf: null,          // reusable offscreen water composite buffer
  ctx: null,
  sbuf: null,         // reusable offscreen shallow-shoals buffer
  sctx: null,
}
const _WATER_MIP_SCALES = [1, 2, 4, 8]
// River Anduin NE -> SSW unit flow vector (matches riverCenterXAt: dx=-1520, dy=+4000)
const _FLOW_X = -0.3552, _FLOW_Y = 0.9348
const _PERP_X = 0.9348, _PERP_Y = 0.3552

function _buildWaterMipsFromAtlas(idx, contrastBoost, skipFull = false) {
  const cols = typeof GROUND_ATLAS_COLS !== 'undefined' ? GROUND_ATLAS_COLS : 5
  const rows = typeof GROUND_ATLAS_ROWS !== 'undefined' ? GROUND_ATLAS_ROWS : 2
  const w0 = (groundMaterials.naturalWidth / cols) | 0
  const h0 = (groundMaterials.naturalHeight / rows) | 0
  const col = idx % cols, row = (idx / cols) | 0
  const w = skipFull ? Math.max(64, w0 >> 1) : w0
  const h = skipFull ? Math.max(64, h0 >> 1) : h0

  const base = document.createElement('canvas')
  base.width = w; base.height = h
  const bg = base.getContext('2d', { willReadFrequently: true })
  bg.imageSmoothingEnabled = true; bg.imageSmoothingQuality = skipFull ? 'medium' : 'high'
  bg.drawImage(groundMaterials, col * w0, row * h0, w0, h0, 0, 0, w, h)

  // Contrast-compensate around exact tile mean so dual counter-phased blending preserves
  // 100% of the lush crinkled 3D ripple relief while keeping exact mean RGB for groundMacro!
  const img = bg.getImageData(0, 0, w, h)
  const d = img.data, n = w * h
  let mr = 0, mg = 0, mb = 0
  for (let p = 0; p < d.length; p += 4) { mr += d[p]; mg += d[p + 1]; mb += d[p + 2] }
  mr /= n; mg /= n; mb /= n
  for (let p = 0; p < d.length; p += 4) {
    d[p]     = clamp(Math.round(mr + (d[p]     - mr) * contrastBoost), 0, 255)
    d[p + 1] = clamp(Math.round(mg + (d[p + 1] - mg) * contrastBoost), 0, 255)
    d[p + 2] = clamp(Math.round(mb + (d[p + 2] - mb) * contrastBoost), 0, 255)
  }
  bg.putImageData(img, 0, 0)

  const mips = skipFull ? [base, base] : [base]
  let prev = base
  const startM = skipFull ? 2 : 1
  for (let m = startM; m < _WATER_MIP_SCALES.length; m++) {
    const next = document.createElement('canvas')
    next.width = Math.max(32, prev.width >> 1)
    next.height = Math.max(32, prev.height >> 1)
    const ng = next.getContext('2d')
    ng.imageSmoothingEnabled = true; ng.imageSmoothingQuality = 'high'
    ng.drawImage(prev, 0, 0, prev.width, prev.height, 0, 0, next.width, next.height)
    mips.push(next)
    prev = next
  }
  return mips
}

function _buildWaterSpecularMips(deepBaseCanvas, skipFull = false) {
  // Extract ONLY true organic 3D wave-ridge crests from the photorealistic river_deep tile (zero ovals!)
  const w = deepBaseCanvas.width, h = deepBaseCanvas.height
  const src = deepBaseCanvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data
  const n = w * h
  const lums = new Float32Array(n)
  let sum = 0
  for (let i = 0; i < n; i++) {
    const p = i * 4
    const L = 0.299 * src[p] + 0.587 * src[p + 1] + 0.114 * src[p + 2]
    lums[i] = L; sum += L
  }
  const mean = sum / n
  let vsum = 0
  for (let i = 0; i < n; i++) { const dl = lums[i] - mean; vsum += dl * dl }
  const std = Math.max(4, Math.sqrt(vsum / n))
  const lo = mean + std * 0.55, span = std * 2.15

  const base = document.createElement('canvas')
  base.width = w; base.height = h
  const sg = base.getContext('2d')
  const out = sg.createImageData(w, h)
  const od = out.data
  for (let i = 0; i < n; i++) {
    const k = clamp((lums[i] - lo) / span, 0, 1)
    const a = k > 0 ? Math.round(Math.pow(k, 1.65) * 255) : 0
    const p = i * 4
    od[p] = 198; od[p + 1] = 240; od[p + 2] = 244; od[p + 3] = a
  }
  sg.putImageData(out, 0, 0)

  const mips = skipFull ? [base, base] : [base]
  let prev = base
  const startM = skipFull ? 2 : 1
  for (let m = startM; m < _WATER_MIP_SCALES.length; m++) {
    const next = document.createElement('canvas')
    next.width = Math.max(32, prev.width >> 1)
    next.height = Math.max(32, prev.height >> 1)
    const ng = next.getContext('2d')
    ng.imageSmoothingEnabled = true; ng.imageSmoothingQuality = 'high'
    ng.drawImage(prev, 0, 0, prev.width, prev.height, 0, 0, next.width, next.height)
    mips.push(next)
    prev = next
  }
  return mips
}

function _prepareAnimatedWater() {
  if (_waterState.ready) return true
  if (typeof groundAssetsReady !== 'function' || !groundAssetsReady()) return false
  const mob = typeof isMobilePerf === 'function' && isMobilePerf()
  _waterState.mobile = mob

  _waterState.buf = document.createElement('canvas')
  _waterState.buf.width = mob ? 384 : 512; _waterState.buf.height = mob ? 384 : 512
  _waterState.ctx = _waterState.buf.getContext('2d')
  if (!mob) {
    _waterState.sbuf = document.createElement('canvas')
    _waterState.sbuf.width = 512; _waterState.sbuf.height = 512
    _waterState.sctx = _waterState.sbuf.getContext('2d')
  }

  // Build contrast-compensated mip pyramids (on mobile, skip full 768px tier & separate shoal buffer to save RAM & GPU!)
  _waterState.deepMips  = _buildWaterMipsFromAtlas(9, 1.48, mob)
  _waterState.specMips  = _buildWaterSpecularMips(_waterState.deepMips[mob ? 1 : 0], mob)
  _waterState.deepPats  = _waterState.deepMips.map(cv => _waterState.ctx.createPattern(cv, 'repeat'))
  _waterState.specPats  = _waterState.specMips.map(cv => _waterState.ctx.createPattern(cv, 'repeat'))
  if (!mob) {
    _waterState.shoalMips = _buildWaterMipsFromAtlas(8, 1.36, false)
    _waterState.shoalPats = _waterState.shoalMips.map(cv => _waterState.sctx.createPattern(cv, 'repeat'))
  }

  // Extract pixel-exact 900x500 ragged River Anduin masks ONCE from ground_coverage.png (biomes 8 & 9)
  const cols = typeof GROUND_ATLAS_COLS !== 'undefined' ? GROUND_ATLAS_COLS : 5
  const rows = typeof GROUND_ATLAS_ROWS !== 'undefined' ? GROUND_ATLAS_ROWS : 2
  const mw = (groundCoverage.naturalWidth / cols) | 0
  const mh = (groundCoverage.naturalHeight / rows) | 0

  const tmp = document.createElement('canvas'); tmp.width = mw; tmp.height = mh
  const tg = tmp.getContext('2d', { willReadFrequently: true })
  tg.clearRect(0, 0, mw, mh)
  tg.drawImage(groundCoverage, 3 * mw, 1 * mh, mw, mh, 0, 0, mw, mh)
  const a8 = tg.getImageData(0, 0, mw, mh).data
  tg.clearRect(0, 0, mw, mh)
  tg.drawImage(groundCoverage, 4 * mw, 1 * mh, mw, mh, 0, 0, mw, mh)
  const a9 = tg.getImageData(0, 0, mw, mh).data

  const totCv = document.createElement('canvas'); totCv.width = mw; totCv.height = mh
  const totG = totCv.getContext('2d')
  const totImg = totG.createImageData(mw, mh), td = totImg.data

  let shCv = null, shG = null, shImg = null, sd = null
  if (!mob) {
    shCv = document.createElement('canvas'); shCv.width = mw; shCv.height = mh
    shG = shCv.getContext('2d')
    shImg = shG.createImageData(mw, mh); sd = shImg.data
  }

  for (let p = 0; p < td.length; p += 4) {
    const sA = a8[p + 3], dA = a9[p + 3]
    const tot = Math.min(255, sA + dA)
    td[p] = td[p + 1] = td[p + 2] = 255
    td[p + 3] = tot
    if (sd) {
      sd[p] = sd[p + 1] = sd[p + 2] = 255
      sd[p + 3] = tot > 2 ? Math.round((sA / tot) * 255) : 0
    }
  }
  totG.putImageData(totImg, 0, 0)
  if (shG && shImg) shG.putImageData(shImg, 0, 0)
  tmp.width = 0
  _waterState.totalMask = totCv
  _waterState.shoalMask = shCv
  _waterState.ready = true
  return true
}

const _waterMat = typeof DOMMatrix !== 'undefined' ? new DOMMatrix() : null
const _COS_135 = Math.cos(13.5 * Math.PI / 180), _SIN_135 = Math.sin(13.5 * Math.PI / 180)
const _COS_N115 = Math.cos(-11.5 * Math.PI / 180), _SIN_N115 = Math.sin(-11.5 * Math.PI / 180)
const _COS_N165 = Math.cos(-16.5 * Math.PI / 180), _SIN_N165 = Math.sin(-16.5 * Math.PI / 180)
function _setWaterPatMat(pat, tx, ty, sx, sy, rotC = 1, rotS = 0) {
  if (!_waterMat) return
  _waterMat.a = rotC * sx
  _waterMat.b = rotS * sx
  _waterMat.c = -rotS * sy
  _waterMat.d = rotC * sy
  _waterMat.e = tx
  _waterMat.f = ty
  pat.setTransform(_waterMat)
}

function drawLakeSparkles() {
  if (!_prepareAnimatedWater()) return
  if (typeof viewRect === 'undefined') return

  // Instant 0.00ms early-out whenever River Anduin is off-screen (e.g. Minas Tirith defence!)
  const vy0 = clamp(viewRect.y0, 0, MH), vy1 = clamp(viewRect.y1, 0, MH)
  if (vy1 <= vy0) return
  let rMinX = MW, rMaxX = 0
  for (let k = 0; k <= 4; k++) {
    const sy = vy0 + (vy1 - vy0) * (k * 0.25)
    const cx = riverCenterXAt(sy), hw = riverHalfWidthAt(sy) + 185
    if (cx - hw < rMinX) rMinX = cx - hw
    if (cx + hw > rMaxX) rMaxX = cx + hw
  }
  const vx0 = clamp(Math.max(viewRect.x0, rMinX), 0, MW)
  const vx1 = clamp(Math.min(viewRect.x1, rMaxX), 0, MW)
  if (vx1 <= vx0 + 1) return

  const mob = !!_waterState.mobile || (typeof isMobilePerf === 'function' && isMobilePerf())
  const pScale = typeof _paintScale !== 'undefined' && _paintScale > 0 ? _paintScale : s
  const nowMs = performance.now()
  // Only drop to lighter pan buffer during continuous multi-frame panning (never on single zoom/click!)
  const camJustMoved = typeof _lastCamMoveMs !== 'undefined' && (nowMs - _lastCamMoveMs) < 75
  const panning = camJustMoved && (_waterState.prevCamMoved && (nowMs - (_waterState.lastPanStart || 0)) > 60)
  if (camJustMoved && !_waterState.prevCamMoved) _waterState.lastPanStart = nowMs
  _waterState.prevCamMoved = camJustMoved
  const targetScale = Math.min(pScale, s * (mob ? 1.0 : 1.35))

  // Check whether our cached world-space river buffer already covers the visible river band at matching scale!
  // On mobile, 85-120ms cadence + compact buffer keeps water flowing smoothly at <1ms amortized frame cost!
  const cached = _waterState.cacheRect
  const simDelta = Math.abs(t - (_waterState.lastSimT ?? -99))
  const scaleRatio = cached && cached.wScale ? targetScale / cached.wScale : 99
  const fitsCache = cached &&
    vx0 >= cached.rx0 - 0.5 && vx1 <= cached.rx1 + 0.5 &&
    vy0 >= cached.ry0 - 0.5 && vy1 <= cached.ry1 + 0.5 &&
    scaleRatio >= 0.80 && scaleRatio <= 1.25
  const minCadenceMs = mob ? (panning ? 120 : 85) : 33
  const maxSimStep = mob ? 0.45 : 0.22

  if (fitsCache && simDelta < maxSimStep && (nowMs - (_waterState.lastMs || 0)) < minCadenceMs && (!cached.lowRes || panning)) {
    const sx = (vx0 - cached.rx0) * cached.pxX
    const sy = (vy0 - cached.ry0) * cached.pxY
    const sw = (vx1 - vx0) * cached.pxX
    const sh = (vy1 - vy0) * cached.pxY
    c.save()
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = mob ? 0.90 : 1
    c.drawImage(_waterState.buf, sx, sy, sw, sh, vx0, vy0, vx1 - vx0, vy1 - vy0)
    c.restore()
    return
  }

  // Pad cached world rectangle slightly during panning so subsequent pan frames hit the cache cleanly!
  const pad = mob ? (panning ? 180 : 60) : (panning ? 140 : 24)
  const ry0 = clamp(vy0 - pad, 0, MH), ry1 = clamp(vy1 + pad, 0, MH)
  let cMinX = MW, cMaxX = 0
  for (let k = 0; k <= 4; k++) {
    const sy = ry0 + (ry1 - ry0) * (k * 0.25)
    const cx = riverCenterXAt(sy), hw = riverHalfWidthAt(sy) + 185
    if (cx - hw < cMinX) cMinX = cx - hw
    if (cx + hw > cMaxX) cMaxX = cx + hw
  }
  const rx0 = clamp(Math.max(viewRect.x0 - pad, cMinX), 0, MW)
  const rx1 = clamp(Math.min(viewRect.x1 + pad, cMaxX), 0, MW)
  const rw = rx1 - rx0, rh = ry1 - ry0
  if (rw <= 1 || rh <= 1) return

  // Full lush high-res water on desktop (~0.68 MP); compact native-res river buffer on mobile (~0.09 MP = 7x faster!)
  const wScale = mob ? Math.min(targetScale * (panning ? 0.65 : 0.80), 0.72) : (panning ? Math.min(targetScale * 0.86, 1.0) : targetScale)
  let bw = Math.max(8, Math.ceil(rw * wScale))
  let bh = Math.max(8, Math.ceil(rh * wScale))
  const maxDim = mob ? (panning ? 300 : 380) : (panning ? 920 : 1120)
  const maxPix = mob ? (panning ? 55000 : 95000) : (panning ? 420000 : 680000)
  if (bw > maxDim || bh > maxDim) {
    const k = maxDim / Math.max(bw, bh)
    bw = Math.max(8, Math.round(bw * k))
    bh = Math.max(8, Math.round(bh * k))
  }
  if (bw * bh > maxPix) {
    const k = Math.sqrt(maxPix / (bw * bh))
    bw = Math.max(8, Math.round(bw * k))
    bh = Math.max(8, Math.round(bh * k))
  }

  const useShoals = !mob && !!_waterState.sbuf && !!_waterState.shoalMask
  const sbw = Math.max(8, Math.round(bw * 0.75))
  const sbh = Math.max(8, Math.round(bh * 0.75))
  if (_waterState.buf.width < bw || _waterState.buf.height < bh) {
    _waterState.buf.width = Math.max(_waterState.buf.width, bw)
    _waterState.buf.height = Math.max(_waterState.buf.height, bh)
  }
  if (useShoals && (_waterState.sbuf.width < sbw || _waterState.sbuf.height < sbh)) {
    _waterState.sbuf.width = Math.max(_waterState.sbuf.width, sbw)
    _waterState.sbuf.height = Math.max(_waterState.sbuf.height, sbh)
  }

  const effScale = bw / rw
  // Keep crisp 512px (mIdx=1) & 1024px (mIdx=0) wave textures active on desktop; cap mobile at mIdx>=1!
  let mIdx = effScale < 0.34 ? 3 : effScale < 0.62 ? 2 : effScale < 1.25 ? 1 : 0
  if (_waterState.mobile && mIdx < 1) mIdx = 1
  const mul = _WATER_MIP_SCALES[mIdx]
  const [dsx, dsy] = GROUND_BIOME_SCALES[9]
  const [ssx, ssy] = GROUND_BIOME_SCALES[8]
  const pxX = bw / rw, pxY = bh / rh
  const spxX = sbw / rw, spxY = sbh / rh

  const wg = _waterState.ctx
  const sg = _waterState.sctx
  const wt = t

  // Build tight diagonal River Anduin clip polygon (~35-50% fewer wasted land pixels across every pass!)
  function clipRiverCorridor(ctx, cpxX, cpxY) {
    ctx.beginPath()
    const steps = 6
    for (let i = 0; i <= steps; i++) {
      const sy = ry0 + rh * (i / steps)
      const cx = riverCenterXAt(sy), hw = riverHalfWidthAt(sy) + 150
      const x = (cx - hw - rx0) * cpxX, y = (sy - ry0) * cpxY
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
    }
    for (let i = steps; i >= 0; i--) {
      const sy = ry0 + rh * (i / steps)
      const cx = riverCenterXAt(sy), hw = riverHalfWidthAt(sy) + 150
      ctx.lineTo((cx + hw - rx0) * cpxX, (sy - ry0) * cpxY)
    }
    ctx.closePath()
    ctx.clip()
  }

  // ---- 1. DUAL COUNTER-PHASED FLOWING DEEP RIVER WATER (organic 3D wave interference!) ----
  wg.save()
  wg.setTransform(1, 0, 0, 1, 0, 0)
  wg.globalCompositeOperation = 'source-over'
  wg.globalAlpha = 1
  wg.clearRect(0, 0, bw, bh)
  wg.beginPath(); wg.rect(0, 0, bw, bh); wg.clip()
  clipRiverCorridor(wg, pxX, pxY)
  wg.imageSmoothingEnabled = true; wg.imageSmoothingQuality = 'low'
  wg.setTransform(pxX, 0, 0, pxY, -rx0 * pxX, -ry0 * pxY)

  // Primary downstream current (~14.5 world px/s along River Anduin NE->SSW) + subtle lateral breath
  const swayA = Math.sin(wt * 0.44) * 3.5
  const dOxA = _FLOW_X * wt * 14.5 + _PERP_X * swayA
  const dOyA = _FLOW_Y * wt * 14.5 + _PERP_Y * swayA
  const deepPat = _waterState.deepPats[mIdx]
  _setWaterPatMat(deepPat, dOxA, dOyA, dsx * mul, dsy * mul)
  wg.fillStyle = deepPat
  wg.fillRect(rx0, ry0, rw, rh)

  // Secondary cross-current wave interference (+13.5 deg, non-harmonic scale 0.84x0.92, slower 8.2 px/s)
  const swayB = Math.sin(wt * 0.63 + 1.35) * -5.2
  const dOxB = _FLOW_X * wt * 8.2 + _PERP_X * swayB
  const dOyB = _FLOW_Y * wt * 8.2 + _PERP_Y * swayB
  _setWaterPatMat(deepPat, dOxB, dOyB, dsx * mul * 0.84, dsy * mul * 0.92, _COS_135, _SIN_135)
  wg.globalAlpha = 0.45
  wg.fillRect(rx0, ry0, rw, rh)

  // ---- 2. DUAL LAPPING SHALLOW SHOALS ALONG THE RAGGED BANKS (desktop full fidelity; mobile blends over baked shoals!) ----
  if (useShoals) {
    sg.save()
    sg.setTransform(1, 0, 0, 1, 0, 0)
    sg.globalCompositeOperation = 'source-over'
    sg.globalAlpha = 1
    sg.clearRect(0, 0, sbw, sbh)
    sg.beginPath(); sg.rect(0, 0, sbw, sbh); sg.clip()
    clipRiverCorridor(sg, spxX, spxY)
    sg.imageSmoothingEnabled = true; sg.imageSmoothingQuality = 'low'
    sg.setTransform(spxX, 0, 0, spxY, -rx0 * spxX, -ry0 * spxY)

    const lapA = Math.sin(wt * 1.35) * 4.2
    const sOxA = _FLOW_X * wt * 8.0 + _PERP_X * lapA
    const sOyA = _FLOW_Y * wt * 8.0 + _PERP_Y * lapA
    const shoalPat = _waterState.shoalPats[mIdx]
    _setWaterPatMat(shoalPat, sOxA, sOyA, ssx * mul, ssy * mul)
    sg.fillStyle = shoalPat
    sg.fillRect(rx0, ry0, rw, rh)

    const lapB = Math.cos(wt * 1.05 + 0.8) * 3.6
    const sOxB = _FLOW_X * wt * 4.8 + _PERP_X * lapB
    const sOyB = _FLOW_Y * wt * 4.8 + _PERP_Y * lapB
    _setWaterPatMat(shoalPat, sOxB, sOyB, ssx * mul * 0.87, ssy * mul * 0.93, _COS_N115, _SIN_N115)
    sg.globalAlpha = 0.44
    sg.fillRect(rx0, ry0, rw, rh)

    // Mask shallow shoals cleanly by exact shallow-fraction mask
    sg.setTransform(1, 0, 0, 1, 0, 0)
    sg.globalAlpha = 1
    sg.globalCompositeOperation = 'destination-in'
    const smw = _waterState.shoalMask.width, smh = _waterState.shoalMask.height
    sg.drawImage(_waterState.shoalMask, (rx0 / MW) * smw, (ry0 / MH) * smh, (rw / MW) * smw, (rh / MH) * smh, 0, 0, sbw, sbh)
    sg.restore()

    // Composite animated shallow shoals onto flowing deep channel
    wg.setTransform(1, 0, 0, 1, 0, 0)
    wg.globalAlpha = 1
    wg.globalCompositeOperation = 'source-over'
    wg.drawImage(_waterState.sbuf, 0, 0, sbw, sbh, 0, 0, bw, bh)
  }

  // ---- 3. FLOWING WAVE-CREST SUNLIGHT SHIMMER (pure texture wave ridges, zero ovals!) ----
  const specBoost = clamp((effScale - 0.15) / 0.75, 0.35, 1.0)
  wg.setTransform(pxX, 0, 0, pxY, -rx0 * pxX, -ry0 * pxY)
  wg.globalCompositeOperation = mob ? 'source-over' : 'screen'
  const specPat = _waterState.specPats[mIdx]
  _setWaterPatMat(specPat, _FLOW_X * wt * 21.5 + _PERP_X * Math.sin(wt * 0.9) * 3, _FLOW_Y * wt * 21.5 + _PERP_Y * Math.sin(wt * 0.9) * 3, dsx * mul, dsy * mul)
  wg.fillStyle = specPat
  wg.globalAlpha = (mob ? 0.24 : 0.28) * specBoost
  wg.fillRect(rx0, ry0, rw, rh)

  if (!mob) {
    _setWaterPatMat(specPat, _FLOW_X * wt * 13.0 - _PERP_X * Math.cos(wt * 0.72) * 4, _FLOW_Y * wt * 13.0 - _PERP_Y * Math.cos(wt * 0.72) * 4, dsx * mul * 0.79, dsy * mul * 0.88, _COS_N165, _SIN_N165)
    wg.globalAlpha = (0.16 + 0.06 * Math.sin(wt * 1.8)) * specBoost
    wg.fillRect(rx0, ry0, rw, rh)
  }

  // ---- 4. MULTIPLY BY MACRO DEPTH, BRIDGE SHADOWS & SUNLIT BANK LIGHTING ----
  wg.setTransform(1, 0, 0, 1, 0, 0)
  wg.globalAlpha = 1
  const macW = groundMacro.naturalWidth, macH = groundMacro.naturalHeight
  wg.globalCompositeOperation = 'multiply'
  wg.drawImage(groundMacro, (rx0 / MW) * macW, (ry0 / MH) * macH, (rw / MW) * macW, (rh / MH) * macH, 0, 0, bw, bh)

  // ---- 5. MASK STRICTLY TO PIXEL-ACCURATE RAGGED RIVER ANDUIN SHORELINE ----
  wg.setTransform(1, 0, 0, 1, 0, 0)
  wg.globalAlpha = 1
  wg.globalCompositeOperation = 'destination-in'
  const tmw = _waterState.totalMask.width, tmh = _waterState.totalMask.height
  wg.drawImage(_waterState.totalMask, (rx0 / MW) * tmw, (ry0 / MH) * tmh, (rw / MW) * tmw, (rh / MH) * tmh, 0, 0, bw, bh)
  wg.restore()

  _waterState.cacheRect = { rx0, ry0, rx1, ry1, bw, bh, pxX, pxY, wScale: targetScale, lowRes: panning }
  _waterState.lastMs = nowMs
  _waterState.lastSimT = t

  // ---- 6. BLIT WORLD-LOCKED ANIMATED RIVER ONTO MAIN CANVAS (under bridges, barges & wakes!) ----
  const sx = (vx0 - rx0) * pxX
  const sy = (vy0 - ry0) * pxY
  const sw = (vx1 - vx0) * pxX
  const sh = (vy1 - vy0) * pxY
  c.save()
  c.globalCompositeOperation = 'source-over'
  c.globalAlpha = mob ? 0.90 : 1
  c.drawImage(_waterState.buf, sx, sy, sw, sh, vx0, vy0, vx1 - vx0, vy1 - vy0)
  c.restore()
}
