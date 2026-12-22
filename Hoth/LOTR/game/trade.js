// War Tribute & Supply Logistics:
// - Armies of Sauron: Mordor War Wagons & Black-Sailed Corsair Lake Convoys (across surrounding lakes!)
// - Gondor & Rohan: Pelennor Supply Caravans & Great Eagle Sky-Couriers!
const mordorRoutes = [
  { id: 'harad-road', side: 'mordor', name: 'Osgiliath Road', craft: 'Mordor Supply Train', cost: 90, iron: 0, pay: 80, period: 28, leg: 8,
    path: [[5080, 2260], [4860, 2620], [4350, 2880], [4290, 3240], [4180, 3620], [4040, 3960]] },
  { id: 'corsair-east', side: 'mordor', name: 'Upper Anduin Run', craft: 'Corsair Warship', cost: 145, iron: 0, pay: 170, period: 50, leg: 14, water: true,
    path: [[5460, 2240], [5740, 1740], [6080, 1180], [6310, 560], [6480, -80]] },
  { id: 'corsair-south', side: 'mordor', name: 'Harlond Black Sails', craft: 'Umbar Fleet Galley', cost: 220, iron: 45, pay: 265, period: 44, leg: 12, water: true, reqAir: true,
    path: [[5420, 2320], [5260, 2760], [5160, 3260], [5040, 3680], [4920, 4120]] },
  { id: 'barad-tribute', side: 'mordor', name: 'Barad-dûr Tribute', craft: 'Nazgûl Sky-Courier', cost: 380, iron: 95, pay: 520, period: 58, leg: 8, air: true, reqAir: true }
]

const gondorRoutes = [
  { id: 'anorien-road', side: 'gondor', name: 'North Road', craft: 'Gondor Supply Wagon', cost: 90, iron: 0, pay: 80, period: 28, leg: 8,
    path: [[1540, 1620], [1180, 1380], [820, 1080], [420, 740], [-80, 420]] },
  { id: 'rohan-train', side: 'gondor', name: 'Rohan Provision Train', craft: 'Edoras Wagon Train', cost: 145, iron: 0, pay: 175, period: 54, leg: 15,
    path: [[1560, 1820], [1220, 2460], [860, 2940], [420, 3180], [-80, 3320]] },
  { id: 'dol-amroth', side: 'gondor', name: 'Dol Amroth Relief', craft: 'Swan-Knight Convoy', cost: 220, iron: 45, pay: 265, period: 44, leg: 11, reqAir: true,
    path: [[2860, 1680], [2540, 2340], [2180, 2980], [1760, 3540], [1340, 4080]] },
  { id: 'eagle-tribute', side: 'gondor', name: 'Misty Mountains Aid', craft: 'Great Eagle Courier', cost: 380, iron: 95, pay: 520, period: 58, leg: 8, air: true, reqAir: true }
]

let tracking = null, boardSide = ''
const activeRoutesAll = () => [...mordorRoutes, ...gondorRoutes]
const factionRoutes = (side = activeSide) => side === 'mordor' ? mordorRoutes : gondorRoutes
const tradeDock = (side = 'mordor') => units.find(u => u.k === (side === 'mordor' ? 11 : 7) && u.h > 0 && !u.build)
const canRun = r => !!(!r.reqAir || tradeDock(r.side))
const due = r => Math.ceil(r.period - r.elapsed - 1e-8)

function resetTrade() {
  tracking = null
  for (const r of activeRoutesAll()) { r.hired = false; r.elapsed = 0; r.trips = 0; r._dustAt = 0; r._wheelDustAt = 0; r._hoofDustAt = 0 }
}

function hireRoute(r, silent = false) {
  const side = r.side || 'mordor'
  if (typeof MP !== 'undefined' && MP.isGuest()) {
    MP.sendCommand({ type: 'hireRoute', routeId: r.id })
    return
  }
  if (paused || end || r.hired || !canRun(r) || eco[side].cash < r.cost || eco[side].metal < r.iron) return
  eco[side].cash -= r.cost; eco[side].metal -= r.iron
  Object.assign(r, { hired: true, elapsed: 0, trips: 0 })
  if (!silent && typeof SFX !== 'undefined') SFX.economy('hire')
  if (!silent) tradeHUD()
}

function tickTrade(dt) {
  for (const side of ['mordor', 'gondor']) {
    let deposit = 0
    for (const r of factionRoutes(side)) {
      if (!r.hired || !canRun(r)) continue
      r.elapsed += dt
      while (r.elapsed + 1e-8 >= r.period) {
        r.elapsed = Math.max(0, r.elapsed - r.period)
        r.trips++; deposit += r.pay
      }
    }
    if (deposit) {
      eco[side].cash += deposit
      if (eco[side]?.stats) eco[side].stats.goldEarned += deposit
      if (side === activeSide) {
        say((side === 'mordor' ? 'War tribute arrived  ·  +' : 'Supply caravan arrived  ·  +') + deposit + ' gold')
        if (typeof SFX !== 'undefined') SFX.economy('gold')
        creditButton.animate([{ color: '#fff', textShadow: '0 0 12px #ffbc45' }, { color: '#ffda96' }], 1100)
      }
    }
  }
}

function routePhase(r) {
  if (!canRun(r)) return r.side === 'mordor' ? 'Needs Nazgûl Aerie' : "Needs Eagles' Eyrie"
  if (r.elapsed < 1.6) return r.trips ? 'Delivered +' + r.pay : 'Loading'
  if (r.elapsed < 1.6 + r.leg) return 'Outbound'
  if (r.elapsed < r.period - r.leg) return r.water ? 'Across the Lakes' : r.air ? 'High Skies' : 'Beyond Pelennor'
  return 'Returning'
}

function pathPoint(path, f) {
  const lens = path.slice(1).map(([x, y], i) => Math.hypot(x - path[i][0], y - path[i][1]))
  let d = clamp(f, 0, 1) * lens.reduce((a, b) => a + b, 0)
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) return path[i].map((v, j) => mix(v, path[i + 1][j], d / (lens[i] || 1)))
    d -= lens[i]
  }
  return path[0]
}

function pathLength(path) {
  let sum = 0
  for (let i = 1; i < path.length; i++) sum += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])
  return sum
}

function tradePosition(r) {
  if (!r.hired || !canRun(r)) return null
  const back = r.elapsed >= r.period - r.leg
  const inbound = back || (r.trips > 0 && r.elapsed < .85)
  const f = Math.max(0, back ? r.period - r.elapsed : r.elapsed - 1.6) / r.leg
  if (f > 1) return null
  if (r.path) {
    const q = f * (.25 + 1.5 * f - .75 * f * f), [x, y] = pathPoint(r.path, q)
    const [a, b] = pathPoint(r.path, q - .015), [d, e] = pathPoint(r.path, q + .015)
    const totalLen = pathLength(r.path)
    const distTraveled = (back ? (2 - q) : q) * totalLen
    const moving = r.elapsed >= 1.6 && f < .995
    return { x, y, heading: Math.atan2(e - b, d - a) + (inbound ? Math.PI : 0), water: !!r.water, air: false, moving, dist: distTraveled }
  }
  const dock = tradeDock(r.side); if (!dock) return null
  const dir = r.side === 'mordor' ? 1 : -1
  const travel = ease(f) * 1400
  return { x: dock.x + dir * travel, y: dock.y - 110 - travel * .38, heading: dir > 0 ? -.35 : Math.PI + .35, air: true, moving: true, dist: travel }
}

function paintMordorWagonFrame(ctx, phase, x, y, w, h, moving = true) {
  if (moving && typeof mordorWagonMotion !== 'undefined' && mordorWagonMotion?.naturalWidth) {
    const frame = Math.floor(((phase % 1) + 1) % 1 * 24)
    const sw = mordorWagonMotion.width / 6, sh = mordorWagonMotion.height / 4
    const pad = .125
    ctx.drawImage(mordorWagonMotion, (frame % 6) * sw, Math.floor(frame / 6) * sh, sw, sh,
      x - w * pad, y - h * pad, w * (1 + 2 * pad), h * (1 + 2 * pad))
  } else if (typeof mordorWagonArt !== 'undefined' && mordorWagonArt?.naturalWidth) {
    paintSprite(ctx, mordorWagonArt, x, y, w, h)
  }
}

function paintGondorWagonFrame(ctx, phase, x, y, w, h, moving = true) {
  if (moving && typeof gondorWagonMotion !== 'undefined' && gondorWagonMotion?.naturalWidth) {
    const frame = Math.floor(((phase % 1) + 1) % 1 * 24)
    const sw = gondorWagonMotion.width / 6, sh = gondorWagonMotion.height / 4
    const pad = .125
    ctx.drawImage(gondorWagonMotion, (frame % 6) * sw, Math.floor(frame / 6) * sh, sw, sh,
      x - w * pad, y - h * pad, w * (1 + 2 * pad), h * (1 + 2 * pad))
  } else if (typeof wagonArt !== 'undefined' && wagonArt?.naturalWidth) {
    paintSprite(ctx, wagonArt, x, y, w, h)
  }
}

function drawTrader(r, p) {
  const isMordorWagon = !r.air && !r.water && r.side === 'mordor'
  const isGondorWagon = !r.air && !r.water && r.side === 'gondor'
  const spriteImg = r.air ? (r.side === 'mordor' ? art[30] : eagleArt) : r.water ? corsairArt : isMordorWagon ? mordorWagonArt : wagonArt
  if (!spriteImg?.naturalWidth) return
  const w = r.air ? 120 : r.water ? 145 : isMordorWagon ? 138 : 104
  const h = w * spriteImg.height / spriteImg.width
  c.save()
  if (r.water) drawWaterWake(p.x, p.y + 18, -Math.cos(p.heading), -Math.sin(p.heading), .72)
  const flip = r.side === 'mordor' ? Math.cos(p.heading) > 0 : Math.cos(p.heading) < 0
  const flyer = r.side === 'mordor' ? 30 : 'eagle', beat = t * .78 + r.pay * .017
  if (r.air) {
    c.save(); c.translate(p.x + 34, p.y + 86); c.scale(flip ? -.84 : .84, .39); c.globalAlpha = .25
    paintMotionFrame(c, flyer, beat, -w / 2, -h * .72, w, h, false, true)
    c.restore()
  } else if (isMordorWagon) {
    ellipse(p.x + (flip ? -4 : 4), p.y + h * .20, w * .45, h * .16, 'rgba(10,14,12,.34)')
  } else if (isGondorWagon) {
    ellipse(p.x + (flip ? -6 : 6), p.y + h * .13, w * .43, h * .14, 'rgba(10,16,12,.30)')
  } else ellipse(p.x + 6, p.y + h * .22, w * .4, h * .18, 'rgba(10,18,22,.32)')
  c.translate(p.x, p.y + (r.water ? Math.sin(t * 3.5) * 3 : r.air ? Math.cos(beat * Math.PI * 2 - .35) * 2.5 : 0))
  if (flip) c.scale(-1, 1)
  if (r.air) {
    paintMotionFrame(c, flyer, beat, -w / 2, -h * .72, w, h)
  } else if (isMordorWagon) {
    const phase = (p.dist || 0) / 108
    paintMordorWagonFrame(c, phase, -w / 2, -h * .72, w, h, !!p.moving)
    // Live flickering glowing ember brazier lantern & fiery Ringwraith black destrier eye glints!
    if (typeof drawCachedGlow === 'function') {
      const flk = .82 + .18 * Math.sin(t * 14 + r.pay)
      const lanSwingX = p.moving ? Math.sin(phase * Math.PI * 2 - .7) * w * .009 : 0
      c.save()
      c.globalCompositeOperation = 'lighter'
      c.globalAlpha = .56 * flk
      drawCachedGlow(c, -w * .042 + lanSwingX, -h * .40, w * .12 * flk, '#ff6e1a', '#fff4ba')
      c.globalAlpha = .45 * flk
      drawCachedGlow(c, -w * .452, -h * .128, w * .028, '#ff4810', '#ffe494')
      drawCachedGlow(c, -w * .340, -h * .036, w * .028, '#ff4810', '#ffe494')
      c.restore()
    }
    // Subtle Pelennor road dust puffs kicked up behind the twin destriers & iron war-wagon wheels!
    if (p.moving && typeof spawnSmokePuff === 'function' && (!r._dustAt || t < r._dustAt || t - r._dustAt > 0.16)) {
      r._dustAt = t
      const backDir = Math.cos(p.heading) >= 0 ? -1 : 1
      spawnSmokePuff(p.x + backDir * w * .22 + (Math.random() - .5) * 14, p.y + h * .14, backDir * 14, -8 - Math.random() * 8, 5, 16, 0.72, 'dust', 0.34)
    }
  } else if (isGondorWagon) {
    const phase = (p.dist || 0) / 86
    paintGondorWagonFrame(c, phase, -w / 2, -h * .72, w, h, !!p.moving)
    // Dynamic warm Pelennor road dust kicked up by BOTH wagon wheels & the running horse hooves!
    if (p.moving && typeof spawnSmokePuff === 'function') {
      const fDir = flip ? -1 : 1
      const backX = -fDir
      const cosH = Math.cos(p.heading), sinH = Math.sin(p.heading)
      if (!r._wheelDustAt || t < r._wheelDustAt || t - r._wheelDustAt > 0.048) {
        r._wheelDustAt = t
        // Rear spoked wooden wheel dust plume (continuous billowing trail along wheel rut)
        const rearWX = p.x + fDir * (-w * .36)
        const rearWY = p.y - h * .05
        spawnSmokePuff(
          rearWX + (Math.random() - .5) * 6, rearWY + (Math.random() - .5) * 3,
          -cosH * (10 + Math.random() * 14) + (Math.random() - .5) * 8,
          -sinH * 8 - (6 + Math.random() * 8),
          5.0, 17 + Math.random() * 6, 0.78 + Math.random() * .24, 'road', 0.84
        )
        // Front near spoked wheel dust puff
        const frontWX = p.x + fDir * (-w * .08)
        const frontWY = p.y + h * .09
        spawnSmokePuff(
          frontWX + (Math.random() - .5) * 5, frontWY + (Math.random() - .5) * 3,
          -cosH * (8 + Math.random() * 10) + (Math.random() - .5) * 6,
          -sinH * 6 - (5 + Math.random() * 6),
          4.0, 13 + Math.random() * 4.5, 0.60 + Math.random() * .20, 'road', 0.74
        )
      }
      if (!r._hoofDustAt || t < r._hoofDustAt || t - r._hoofDustAt > 0.06) {
        r._hoofDustAt = t
        // Running horse hooves alternating kick-up bursts (hind & fore hoof contact soles)
        const strideIdx = Math.floor(((phase % 1) + 1) % 1 * 4)
        const hoofOff = strideIdx === 0 ? [.16, .15] : strideIdx === 1 ? [.33, .17] : strideIdx === 2 ? [.25, .13] : [.38, .26]
        const hx = p.x + fDir * (w * hoofOff[0])
        const hy = p.y + h * hoofOff[1]
        spawnSmokePuff(
          hx + (Math.random() - .5) * 5, hy + (Math.random() - .5) * 3,
          backX * (10 + Math.random() * 14), -(6 + Math.random() * 9),
          3.4, 11.0 + Math.random() * 4.0, 0.50 + Math.random() * .16, 'road', 0.80
        )
        if (typeof spawnSpark === 'function' && Math.random() < 0.5) {
          spawnSpark(hx, hy - 1, backX * (18 + Math.random() * 24), -(14 + Math.random() * 18), 0.24, 1.2)
        }
      }
    }
  } else paintSprite(c, spriteImg, -w / 2, -h * .72, w, h)
  c.restore()
  if (r.trips && r.elapsed < 1.6) {
    c.save(); c.translate(p.x, p.y - 68 - 18 * r.elapsed); c.scale(1 / s, 1 / s)
    c.globalAlpha = clamp((1.6 - r.elapsed) * 2, 0, 1)
    c.font = 'bold 17px Georgia'; c.textAlign = 'center'; c.lineWidth = 4
    c.strokeStyle = '#181110'; c.fillStyle = '#ffe19a'
    c.strokeText('+' + r.pay, 0, 0); c.fillText('+' + r.pay, 0, 0); c.restore()
  }
}

function tradeMarkers() {
  m.save()
  for (const r of activeRoutesAll()) {
    const p = tradePosition(r); if (!p) continue
    m.save(); m.translate(p.x * mx, p.y * my); m.rotate(Math.PI / 4)
    m.fillStyle = r.side === 'mordor' ? '#ff9648' : '#ffe070'; m.strokeStyle = '#2e1d10'; m.lineWidth = 2
    m.fillRect(-4, -4, 8, 8); m.strokeRect(-4, -4, 8, 8); m.restore()
  }
  m.restore()
}

function followTrade() {
  if (tour) tracking = null
  if (!tracking) return
  const p = tradePosition(tracking)
  const focus = p || (tracking.path ? factionBase(tracking.side) : tradeDock(tracking.side))
  if (focus) cam = { x: focus.x, y: focus.y }
}

const board = $('trade'), creditButton = $('stock').firstElementChild
function buildTradeDOM(side) {
  boardSide = side
  const dark = side === 'mordor'
  put('tradeSub', dark ? 'Mordor Logistics  /  Black Sails' : 'Minas Tirith  /  Supply Trains')
  put('tradeTitle', dark ? 'Mordor Tribute & Corsair Routes' : 'Gondor & Rohan Supply Routes')
  put('tradeDesc', dark ? 'Commission Mordor Ringwraith-destrier supply trains, Black-Sailed Corsair lake ships, and Nazgûl tribute couriers for recurring gold. Advanced routes require a Nazgûl Aerie.' : "Commission Gondor & Rohan supply wagons and Great Eagle couriers for recurring gold. Advanced routes require an Eagles' Eyrie.")
  $('routes').replaceChildren()
  for (const r of factionRoutes(side)) {
    const row = document.createElement('article')
    const isMordorWagon = dark && !r.air && !r.water
    const isGondorWagon = !dark && !r.air && !r.water
    const useCanvas = isMordorWagon || isGondorWagon
    row.innerHTML = (useCanvas ? '<canvas class="' + (isMordorWagon ? 'mwagonPreview' : 'gwagonPreview') + '" width="216" height="152" aria-hidden="true"></canvas>' : '<img alt="">') + '<div><small>' + r.name + '</small><h3>' + r.craft + '</h3><strong>+' + r.pay + ' gold every ' + r.period + 's</strong><div id="status-' + r.id + '"></div></div><button id="hire-' + r.id + '"></button>'
    if (!useCanvas) row.querySelector('img').src = (r.air ? (dark ? art[30] : eagleArt) : r.water ? corsairArt : wagonArt).src
    row.querySelector('button').onclick = () => {
      if (!r.hired) return hireRoute(r)
      board.close(); tour = null; tracking = r; zoom = 1.5; followTrade(); view()
    }
    $('routes').append(row)
  }
  drawTradePreviews()
}

function drawTradePreviews() {
  if (!board.open) return
  const anim = !(typeof reducedIconMotion !== 'undefined' && reducedIconMotion.matches)
  const nowS = performance.now() * .001
  if (boardSide === 'gondor') {
    const cvs = board.querySelectorAll('canvas.gwagonPreview')
    if (!cvs.length || !wagonArt?.naturalWidth) return
    const fit = .84 * Math.min(216 / wagonArt.naturalWidth, 152 / wagonArt.naturalHeight)
    const w = fit * wagonArt.naturalWidth, h = fit * wagonArt.naturalHeight
    const x = (216 - w) / 2, y = (152 - h) / 2
    cvs.forEach((cv, idx) => {
      const ctx = cv.getContext('2d')
      ctx.clearRect(0, 0, cv.width, cv.height)
      paintGondorWagonFrame(ctx, nowS * .9 + idx * .31, x, y, w, h, anim)
    })
    return
  }
  if (boardSide !== 'mordor') return
  const cv = board.querySelector('canvas.mwagonPreview')
  if (!cv || !mordorWagonArt?.naturalWidth) return
  const ctx = cv.getContext('2d')
  ctx.clearRect(0, 0, cv.width, cv.height)
  const fit = .84 * Math.min(cv.width / mordorWagonArt.naturalWidth, cv.height / mordorWagonArt.naturalHeight)
  const w = fit * mordorWagonArt.naturalWidth, h = fit * mordorWagonArt.naturalHeight
  const x = (cv.width - w) / 2, y = (cv.height - h) / 2
  const phase = nowS * .85
  paintMordorWagonFrame(ctx, phase, x, y, w, h, anim)
  if (typeof drawCachedGlow === 'function') {
    const flk = .82 + .18 * Math.sin(nowS * 14)
    const lanSwingX = anim ? Math.sin(phase * Math.PI * 2 - .7) * w * .009 : 0
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = .56 * flk
    drawCachedGlow(ctx, x + w * .459 + lanSwingX, y + h * .320, w * .12 * flk, '#ff6e1a', '#fff4ba')
    ctx.globalAlpha = .46 * flk
    drawCachedGlow(ctx, x + w * .052, y + h * .582, w * .030, '#ff4810', '#ffe494')
    drawCachedGlow(ctx, x + w * .165, y + h * .676, w * .030, '#ff4810', '#ffe494')
    ctx.restore()
  }
}

function openTrade() {
  if (end) return
  keys = {}; cancelDrag(); setBox(false); mode = ''
  if (boardSide !== activeSide) buildTradeDOM(activeSide)
  tradeHUD(true); board.showModal()
  drawTradePreviews()
}
creditButton.setAttribute('role', 'button'); creditButton.tabIndex = 0
creditButton.title = 'Gold · open Supply & Tribute routes'
creditButton.onclick = openTrade
creditButton.onkeydown = e => { if (['Enter', ' '].includes(e.key)) { e.preventDefault(); e.stopPropagation(); openTrade() } }
$('closeTrade').onclick = () => board.close()
$('following').onclick = () => { tracking = null }

function tradeHUD(force = false) {
  $('following').hidden = !tracking
  if (tracking) put('following', tracking.name + ' · ' + routePhase(tracking) + (canRun(tracking) ? ' · ' + due(tracking) + 's' : '') + '   ×')
  if (!board.open && !force) return
  if (boardSide !== activeSide) buildTradeDOM(activeSide)
  const side = activeSide, list = factionRoutes(side), rateBase = incomeRates(side).cash
  let earned = 0, rate = 0
  for (const r of list) {
    const b = $('hire-' + r.id), ready = canRun(r); if (!b) continue
    if (r.hired && ready) rate += r.pay / r.period
    earned += (r.trips || 0) * r.pay
    const cost = r.cost + ' gold' + (r.iron ? ' + ' + r.iron + ' iron' : '')
    put('status-' + r.id, r.hired ? routePhase(r) + (ready ? ' · payment in ' + due(r) + 's' : '') : cost)
    put(b.id, r.hired ? 'Follow' : !ready ? 'Locked' : 'Hire')
    b.disabled = r.hired ? !ready : paused || !ready || eco[side].cash < r.cost || eco[side].metal < r.iron
  }
  put('tradeBalance', Math.floor(eco[side].cash) + ' gold  ·  ' + Math.floor(eco[side].metal) + ' iron' + (paused ? '  ·  Paused' : ''))
  put('tradeTotal', 'Base +' + rateBase + '/s  ·  Routes avg +' + Number(rate.toFixed(2)) + '/s  ·  Delivered ' + earned + ' gold')
}
