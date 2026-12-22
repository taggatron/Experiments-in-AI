// Mûmakil War Oliphaunt Troop Transport System!
// Up to 6 Mordor infantry (Orc Warriors, Mordor Pikemen, Orc Archers, Orc Pioneers) can climb
// aboard a Mûmakil's wooden Haradrim war howdah! Garrisoned Orc Archers fire arrow volleys from
// atop the towering howdah while the Mûmakil marches and tramples enemies, and troops can be
// deployed onto the battlefield at any time with [E] or the HUD Deploy button!
const MUMAKIL_CAP = 6
const BOARDABLE_TYPES = new Set([22, 23, 24, 25]) // Orc Pioneer, Orc Warrior, Mordor Pikeman, Orc Archer
const haradDrummerArt = img('harad_drummer.webp')
let drummerFalls = []
let mumakMissTexts = []

function isMumakil(u) { return !!u && u.k === 28 }
function canBoardMumakil(u, mumak) {
  return !!u && !!mumak && u.h > 0 && mumak.h > 0 && isMumakil(mumak)
    && u.enemy && mumak.enemy && BOARDABLE_TYPES.has(u.k)
    && (mumak.cargo?.length || 0) < MUMAKIL_CAP
}

function boardUnitOntoMumakil(u, mumak) {
  if (!canBoardMumakil(u, mumak)) return false
  mumak.cargo = mumak.cargo || []
  // Save full troop record inside the Mûmakil's howdah
  mumak.cargo.push({ k: u.k, h: u.h, id: u.id, fireCd: Math.random() * .6 })
  // Remove passenger from active ground units without counting as a casualty!
  u._boarded = true
  u.h = 0
  sel = sel.filter(v => v !== u)
  if (typeof SFX !== 'undefined') SFX.ui('board', { side: 'mordor' })
  if (activeSide === 'mordor') {
    say(D[u.k][0] + ' boarded Mûmakil (' + mumak.cargo.length + '/' + MUMAKIL_CAP + ')')
  }
  cache = ''
  return true
}

function orderBoardMumakil(troops, mumak) {
  let sent = 0
  const freeSlots = MUMAKIL_CAP - (mumak.cargo?.length || 0)
  if (freeSlots <= 0) {
    if (activeSide === 'mordor') say('Mûmakil howdah is full (' + MUMAKIL_CAP + '/' + MUMAKIL_CAP + ')')
    return 0
  }
  for (const u of troops) {
    if (!BOARDABLE_TYPES.has(u.k) || !u.enemy || u.h <= 0) continue
    if (sent >= freeSlots) break
    u.boardTarget = mumak
    u.target = null
    u.goal = null
    if (isEngineer(u)) clearWork(u)
    sent++
  }
  if (sent && activeSide === 'mordor') {
    say(sent + ' Mordor troop' + (sent > 1 ? 's' : '') + ' boarding Mûmakil howdah!')
  }
  return sent
}

function rallyNearbyIntoMumakil(mumak) {
  if (!isMumakil(mumak) || mumak.h <= 0) return 0
  if (typeof MP !== 'undefined' && MP.isGuest()) { MP.sendCommand({ type: 'mumakRally', id: mumak.id }); return 1 }
  const slots = MUMAKIL_CAP - (mumak.cargo?.length || 0)
  if (slots <= 0) {
    if (activeSide === 'mordor') say('Mûmakil howdah is full (' + MUMAKIL_CAP + '/' + MUMAKIL_CAP + ')')
    return 0
  }
  // Prefer Orc Archers first (they shoot from the howdah!), then Pikemen & Warriors
  const nearby = units
    .filter(u => u.h > 0 && u.enemy && BOARDABLE_TYPES.has(u.k) && dist(u, mumak) <= 440)
    .sort((a, b) => (a.k === 25 ? -180 : 0) - (b.k === 25 ? -180 : 0) + dist(a, mumak) - dist(b, mumak))
    .slice(0, slots)
  if (!nearby.length) {
    if (activeSide === 'mordor') say('Move Orc Archers, Warriors, or Pikemen near the Mûmakil to board')
    return 0
  }
  return orderBoardMumakil(nearby, mumak)
}

function deployMumakilCargo(mumak, emergency = false) {
  if (!isMumakil(mumak) || !mumak.cargo?.length) {
    if (!emergency && activeSide === 'mordor') say('No troops aboard this Mûmakil')
    return 0
  }
  if (!emergency && typeof MP !== 'undefined' && MP.isGuest()) { MP.sendCommand({ type: 'mumakDeploy', id: mumak.id }); return 1 }
  const list = mumak.cargo.splice(0)
  const spawned = []
  list.forEach((p, i) => {
    const ang = (i / Math.max(1, list.length)) * Math.PI * 2 + .4
    const pos = accessible({ x: mumak.x + Math.cos(ang) * 74, y: mumak.y + Math.sin(ang) * 52 + 12 })
    const u = add(p.k, pos.x, pos.y)
    u.h = emergency ? Math.max(15, Math.round(p.h * .55)) : Math.min(D[p.k][2], p.h)
    u.facing = mumak.facing
    spawned.push(u)
  })
  if (typeof SFX !== 'undefined') {
    SFX.mumakil('trumpet', mumak.x, mumak.y)
    if (SFX.voice && spawned.length) SFX.voice(spawned[0], 'charge', spawned.length)
  }
  if (!emergency && activeSide === 'mordor') {
    say('Mûmakil deployed ' + spawned.length + ' Mordor warriors!')
  }
  cache = ''
  return spawned.length
}

function tickTransports(dt, allies) {
  // Handle troops running toward a Mûmakil to board
  for (const u of units) {
    if (!u.boardTarget || u.h <= 0) continue
    const m = u.boardTarget
    if (!m || m.h <= 0 || (m.cargo?.length || 0) >= MUMAKIL_CAP) {
      u.boardTarget = null; continue
    }
    if (dist(u, m) <= 84) {
      boardUnitOntoMumakil(u, m)
      u.boardTarget = null
    } else {
      terrainMove(u, m, D[u.k][3] * 1.15, dt, false)
    }
  }
  // Embarked Orc Archers shoot arrows from the towering Mûmakil howdah while marching!
  for (const m of units) {
    if (!isMumakil(m) || m.h <= 0 || !m.cargo?.length) continue
    for (let idx = 0; idx < m.cargo.length; idx++) {
      const p = m.cargo[idx]
      if (p.k !== 25) continue // Orc Archers fire from the howdah!
      p.fireCd = (p.fireCd || 0) - dt
      if (p.fireCd > 0) continue
      const foe = nearest(m, allies, 310)
      if (!foe) continue
      p.fireCd = 1.05 + (idx % 3) * .12
      const w = D[m.k][1], h = w * (art[m.k].naturalHeight || 1) / (art[m.k].naturalWidth || 1)
      const seat = howdahSeat(m, idx, m.x, m.y + terrainOffset(m) - .74 * h, w, h)
      const ox = seat.x + 3, oy = seat.y - 4
      const damage = D[25][5] * 1.15
      const shot = {
        kind: 'arrow', from: { x: ox, y: oy },
        to: { x: foe.x, y: foe.y + terrainOffset(foe) - (isFlying(foe) ? 74 : 12) },
        color: '#ff9640', flaming: true, dur: clamp(dist(m, foe) / 480, .25, .62)
      }
      if (foe.k === 17 && isHostile(m, foe)) shootGuardableArrow(m, foe, damage, shot)
      else {
        dealDamage(m, foe, damage)
        spawnProjectile(shot)
      }
      if (typeof SFX !== 'undefined') SFX.bow(ox, oy, true)
      if (foe.h <= 0 && typeof spawnDeathFall === 'function') spawnDeathFall(foe, m.x, m.y)
    }
  }
  tickSiegeTowers(dt)
}

function howdahSeat(u, i, cx, topY, w, h) {
  return {
    x: cx + ((i % 3) - 1) * w * .085,
    y: topY + h * (.18 + Math.floor(i / 3) * .09) + Math.sin(t * 4.5 + i * 1.7 + u.id) * 1.4
  }
}

function mumakDrummerAnchor(u) {
  const w = D[28][1], h = w * ((art[28]?.naturalHeight || 494) / (art[28]?.naturalWidth || 395))
  const flip = Math.cos(u.facing ?? Math.PI) > 0
  const fDir = flip ? -1 : 1
  const topY = u.y + h * .26 + terrainOffset(u) - h
  // Top side of the Mûmakil's neck saddle right behind the painted brow & in front of the howdah!
  return { x: u.x - fDir * w * .085, y: topY + h * .365, topY, w, h, flip, fDir }
}

function drawMumakilCargoVisuals(u, cx, topY, w, h) {
  if (!isMumakil(u)) return
  c.save()
  const flip = Math.cos(u.facing ?? Math.PI) > 0
  const fDir = flip ? -1 : 1

  // 1. Haradrim War-Drummer / Oliphaunt Mahout riding atop the Mûmakil's neck saddle!
  if (u.drummerAlive !== false && haradDrummerArt?.naturalWidth) {
    const dw = w * .21
    const dh = dw * haradDrummerArt.height / haradDrummerArt.width
    const beat = Math.sin(t * (u.mumakCharge ? 13.5 : 7.8) + u.id)
    const beatPop = Math.max(0, beat)
    const dx = cx - fDir * w * .085
    const dy = topY + h * .435
    // Subtle golden war-drum soundwave pulse radiating on each drum downbeat!
    if (beatPop > .68) {
      const rp = (beatPop - .68) / .32
      c.save()
      c.globalAlpha = (1 - rp) * .38
      c.strokeStyle = '#ffcf6a'
      c.lineWidth = 1.8
      c.beginPath(); c.ellipse(dx, dy - dh * .42, dw * (.52 + rp * .55), dh * (.22 + rp * .24), 0, 0, Math.PI * 2); c.stroke()
      c.restore()
    }
    c.save()
    // Subtle grounded neck-saddle shadow beneath the drummer
    c.fillStyle = 'rgba(18, 10, 6, 0.34)'
    c.beginPath(); c.ellipse(dx, dy - 1, dw * .42, dh * .11, 0, 0, Math.PI * 2); c.fill()
    // Clip cleanly above the neck harness so he sits tucked into the crimson saddle cloth!
    c.beginPath()
    c.rect(dx - dw * .85, topY - dh * .9, dw * 1.7, (dy - (topY - dh * .9)) - 1)
    c.clip()
    c.translate(dx, dy + Math.abs(beat) * 1.2 - dh * .06)
    if (flip) c.scale(-1, 1)
    c.rotate(beat * .05)
    paintSprite(c, haradDrummerArt, -dw * .5, -dh * .86, dw, dh)
    c.restore()
  }

  // 2. Furious crimson rampage aura when the drummer has been shot and the Mûmakil veers blindly!
  if (u.mumakRampage) {
    const rp = .75 + .25 * Math.sin(t * 16 + u.id)
    c.save()
    c.globalCompositeOperation = 'lighter'
    c.globalAlpha = .45 * rp
    if (typeof drawCachedGlow === 'function') {
      drawCachedGlow(c, cx - fDir * w * .12, topY + h * .56, w * .38 * rp, '#ff2a10', '#ffd066')
    }
    c.restore()
    c.save()
    c.font = 'bold 12px Georgia'; c.textAlign = 'center'
    c.lineWidth = 3; c.strokeStyle = '#1a0a06'; c.fillStyle = '#ff6a32'
    c.strokeText('RAMPAGING!', cx, topY - 36); c.fillText('RAMPAGING!', cx, topY - 36)
    c.restore()
  }

  // 3. Garrisoned Orc helmets & ember arrow tips along the lower howdah parapet
  if (u.cargo?.length) {
    const count = u.cargo.length
    for (let i = 0; i < count; i++) {
      const { x: px, y: py } = howdahSeat(u, i, cx, topY, w, h)
      c.fillStyle = '#1d1614'
      c.beginPath(); c.arc(px, py, 3.6, 0, Math.PI * 2); c.fill()
      c.strokeStyle = u.cargo[i].k === 25 ? '#ff9c38' : '#b8bec4'
      c.lineWidth = 1.4
      c.beginPath(); c.moveTo(px - 3, py + 2); c.lineTo(px + 3, py - 4); c.stroke()
    }
  }
  c.restore()
}

function drawDrummerFalls(ctx) {
  let w = 0
  for (let i = 0; i < drummerFalls.length; i++) {
    const d = drummerFalls[i]
    const age = t - d.start
    if (age >= d.dur) continue
    drummerFalls[w++] = d
    const g = 520
    const px = d.x + d.vx * age
    const py = d.y + d.vy * age + 0.5 * g * age * age
    const groundY = d.groundY
    const hit = py >= groundY
    const drawY = hit ? groundY : py
    const rot = hit ? d.landRot : d.rot + age * d.spin
    const fade = clamp((d.dur - age) / 1.1, 0, 1)
    if (haradDrummerArt?.naturalWidth) {
      const dw = 42, dh = dw * haradDrummerArt.height / haradDrummerArt.width
      ctx.save()
      ctx.globalAlpha = fade
      ctx.translate(px, drawY)
      ctx.rotate(rot)
      paintSprite(ctx, haradDrummerArt, -dw * .5, -dh * .5, dw, dh)
      ctx.restore()
    }
  }
  drummerFalls.length = w
  let mw = 0
  for (let i = 0; i < mumakMissTexts.length; i++) {
    const mt = mumakMissTexts[i]
    const age = t - mt.start
    if (age >= 1.15) continue
    mumakMissTexts[mw++] = mt
    ctx.save()
    ctx.globalAlpha = clamp(1 - age / 1.15, 0, 1)
    ctx.font = 'bold 13px Georgia'; ctx.textAlign = 'center'
    ctx.lineWidth = 3; ctx.strokeStyle = '#18100c'; ctx.fillStyle = mt.color || '#f4ead2'
    ctx.strokeText(mt.txt, mt.x, mt.y - age * 28)
    ctx.fillText(mt.txt, mt.x, mt.y - age * 28)
    ctx.restore()
  }
  mumakMissTexts.length = mw
}

function snipeDrummerReady(u) {
  return u ? Math.ceil(Math.max(0, (u.snipeCd || 0) - t)) : 0
}
function snipeDrummerChance(u) {
  return u?.k === 32 ? 0.65 : 0.28
}

function killMumakilDrummer(mumak, shooter) {
  if (!isMumakil(mumak) || mumak.h <= 0 || mumak.drummerAlive === false) return false
  mumak.drummerAlive = false
  const anc = mumakDrummerAnchor(mumak)
  const sideDir = Math.cos(mumak.facing ?? Math.PI) >= 0 ? -1 : 1
  drummerFalls.push({
    x: anc.x, y: anc.y,
    groundY: mumak.y + terrainOffset(mumak) + 10,
    vx: sideDir * (42 + Math.random() * 28), vy: -125 - Math.random() * 45,
    rot: 0, spin: sideDir * 7.2, landRot: sideDir * 1.48,
    start: t, dur: 4.0
  })
  const bonusDmg = shooter?.k === 32 ? 180 : 95
  dealDamage(shooter || mumak, mumak, bonusDmg)
  mumakMissTexts.push({ x: anc.x, y: anc.y - 18, txt: 'DRUMMER DOWN!', color: '#ff7038', start: t })
  if (typeof heroFX !== 'undefined') heroFX.push({ type: 'ring', x: anc.x, y: anc.y, r: 85, color: '#ff4218', start: t, dur: .65 })
  if (typeof spawnSpark === 'function') {
    for (let i = 0; i < 12; i++) spawnSpark(anc.x, anc.y, (Math.random() - .5) * 90, -25 - Math.random() * 65, .42, 1.8)
  }
  triggerMumakilRampage(mumak)
  if (typeof SFX !== 'undefined') {
    if (SFX.death) SFX.death({ k: 17, x: anc.x, y: anc.y }, anc.x, anc.y)
    SFX.mumakil('trumpet', mumak.x, mumak.y)
  }
  say('DRUMMER SHOT! The blinded Mûmakil veers blindly and tramples nearby troops!')
  cache = ''
  return true
}

function triggerMumakilRampage(u) {
  if (!isMumakil(u) || u.h <= 0) return
  const turnSign = Math.random() < 0.5 ? 1 : -1
  // Sharp veer off course (often swinging wildly into Mordor's own battle line!)
  const veerAng = (u.facing ?? Math.PI) + turnSign * (1.15 + Math.random() * 0.95)
  u.mumakCharge = null
  u.target = null; u.goal = null
  u.mumakRampage = {
    start: t, end: t + 9.5,
    ang: veerAng,
    veerPhase: Math.random() * 6.28,
    veerFreq: 1.8 + Math.random() * 1.0,
    trampleAt: t, dustAt: t,
    hitCd: new Map()
  }
  cache = ''
}

function tickMumakilRampage(u, dt) {
  const r = u.mumakRampage
  if (!r) return false
  if (t >= r.end || u.h <= 0) {
    u.mumakRampage = null
    cache = ''
    return false
  }
  // Wild erratic sinusoidal steering!
  r.ang += Math.sin(t * r.veerFreq + r.veerPhase) * dt * 1.35
  const spd = D[28][3] * 2.35
  let nx = clamp(u.x + Math.cos(r.ang) * spd * dt, 60, MW - 60)
  let ny = clamp(u.y + Math.sin(r.ang) * spd * dt, 60, MH - 60)
  const canStep = (px, py) => openGround[tileXY(px, py)] && !(typeof mtInGateFlankSolid === 'function' && mtInGateFlankSolid(px, py))
  if (!canStep(nx, ny)) {
    // Bounce/veer wildly away from walls, cliffs, or River Anduin!
    r.ang += (Math.random() < 0.5 ? 1 : -1) * (1.8 + Math.random() * 0.9)
    nx = clamp(u.x + Math.cos(r.ang) * spd * dt, 60, MW - 60)
    ny = clamp(u.y + Math.sin(r.ang) * spd * dt, 60, MH - 60)
    if (!canStep(nx, ny)) { nx = u.x; ny = u.y }
  }
  const moved = Math.hypot(nx - u.x, ny - u.y)
  u.x = nx; u.y = ny
  u.facing = r.ang
  u.moving = true
  u.stride = (u.stride || 0) + moved * 1.55

  if (t >= r.dustAt) {
    r.dustAt = t + 0.085
    if (typeof spawnSmokePuff === 'function') {
      spawnSmokePuff(u.x - Math.cos(r.ang) * 26 + (Math.random() - .5) * 32, u.y + terrainOffset(u) + 12,
        -Math.cos(r.ang) * 24, -14 - Math.random() * 14, 11, 34, 0.72, 'road', 0.68)
    }
  }
  if (t >= r.trampleAt) {
    r.trampleAt = t + 0.20
    const rad = 88
    for (let i = 0; i < units.length; i++) {
      const e = units[i]
      if (e === u || e.h <= 0 || e.k === 8 || isFlying(e) || e.mountedWallId) continue
      if (dist(u, e) > rad + D[e.k][1] * .24) continue
      const lastHit = r.hitCd.get(e.id) || -9
      if (t - lastHit < 0.85) continue
      r.hitCd.set(e.id, t)
      const isCav = typeof CAVALRY_TYPES !== 'undefined' && CAVALRY_TYPES.has(e.k)
      const dmg = !D[e.k][3] ? 135 : isCav ? 130 : 95
      // Direct friendly-or-foe blind stampede damage!
      e.h -= dmg
      e.flash = 1
      e._lastHit = { x: u.x, y: u.y, power: 1.6 }
      if (e.h > 0 && D[e.k][3] && e.k !== 28 && e.k !== 29) e.stun = Math.max(e.stun || 0, 1.8)
      if (e.h <= 0 && typeof launchUnitRagdoll === 'function') {
        launchUnitRagdoll(e, { kind: 'tusk', srcX: u.x, srcY: u.y, direct: true })
      }
      if (typeof spawnSmokePuff === 'function') {
        spawnSmokePuff(e.x, e.y + 6, (Math.random() - .5) * 32, -16, 7, 22, .52, 'road', .56)
      }
    }
    if (typeof SFX !== 'undefined' && Math.random() < 0.35) SFX.mumakil('stomp', u.x, u.y)
  }
  return true
}

function shootMumakilDrummer(archers, explicitTarget = null) {
  const list = (Array.isArray(archers) ? archers : [archers]).filter(a => a && a.h > 0 && (a.k === 19 || a.k === 32))
  if (!list.length) return false
  let fired = 0
  for (const a of list) {
    if (snipeDrummerReady(a) > 0) continue
    const rangeBonus = a.k === 32 ? 495 : 420
    const mList = units.filter(m => m.k === 28 && m.h > 0 && m.enemy !== a.enemy && m.drummerAlive !== false)
    const target = (explicitTarget && explicitTarget.k === 28 && explicitTarget.h > 0 && explicitTarget.drummerAlive !== false && dist(a, explicitTarget) <= rangeBonus)
      ? explicitTarget
      : nearest(a, mList, rangeBonus)
    if (!target) continue
    const chance = snipeDrummerChance(a)
    a.snipeCd = t + (a.k === 32 ? 10.0 : 14.0)
    a.facing = Math.atan2(target.y - a.y, target.x - a.x)
    a.swingTime = t
    const anc = mumakDrummerAnchor(target)
    const ox = a.x + (Math.cos(a.facing) < 0 ? -10 : 10)
    const oy = a.y + terrainOffset(a) - 24
    const shot = {
      kind: 'arrow',
      from: { x: ox, y: oy },
      to: { x: anc.x, y: anc.y - 12 },
      color: a.k === 32 ? '#98f2ff' : '#fff2a0',
      flaming: true,
      dur: clamp(dist(a, target) / 520, .30, .72),
      onImpact: () => {
        if (target.h <= 0 || !units.includes(target)) return
        if (target.drummerAlive !== false && Math.random() < chance) {
          killMumakilDrummer(target, a)
        } else {
          dealDamage(a, target, a.k === 32 ? 45 : 20)
          const a2 = mumakDrummerAnchor(target)
          mumakMissTexts.push({ x: a2.x, y: a2.y - 14, txt: target.drummerAlive === false ? 'HIT!' : 'MISS', color: '#f0e2b6', start: t })
          if (typeof spawnSpark === 'function') spawnSpark(a2.x, a2.y, (Math.random() - .5) * 45, -24, .28, 1.4)
        }
      }
    }
    spawnProjectile(shot)
    if (typeof SFX !== 'undefined') SFX.bow(ox, oy, true)
    fired++
  }
  if (fired) {
    if (typeof SFX !== 'undefined' && SFX.voice && list[0]) SFX.voice(list[0], 'order', fired)
    say(fired + ' archer' + (fired > 1 ? 's' : '') + ' aim high for the Mûmakil drummer!')
    cache = ''
    return true
  }
  say('Move closer to an enemy Mûmakil with a live drummer!')
  return false
}

// ---- MÛMAKIL BARBED TUSK-BEAM CHARGE & SWING SPECIAL ABILITY [Q] ----
const MUMAK_CHARGE = {
  cooldown: 16,
  dur: 3.1,
  speedMul: 2.65,
  maxDist: 340,
  sweepInterval: 0.44,
  sweepRadius: 118,
  dmgInfantry: 115,
  dmgCavalry: 155,
  dmgStructure: 175
}

function mumakChargeReady(u) { return Math.ceil(Math.max(0, (u?.chargeCd || 0) - 1e-8)) }

function triggerMumakilChargeMode(u) {
  if (!u || !isMumakil(u) || u.h <= 0) return
  const cd = mumakChargeReady(u)
  if (cd > 0) return say('Tusk-Beam Charge ready in ' + cd + 's')
  tour = null; setBox(false)
  mode = mode === 'mumakCharge' ? '' : 'mumakCharge'
  if (mode) say('Tusk-Beam Charge: click charge direction or enemy line (or press Q again to quick-charge)')
}

function castMumakilCharge(u, rawTarget) {
  if (!u || !isMumakil(u) || u.h <= 0) return false
  if (typeof MP !== 'undefined' && MP.isGuest()) {
    MP.sendCommand({ type: 'mumakCharge', ids: [u.id], x: Math.round(rawTarget?.x ?? u.x), y: Math.round(rawTarget?.y ?? u.y) })
    return true
  }
  if ((u.chargeCd || 0) > 0) {
    if (unitSide(u) === activeSide) say('Tusk-Beam Charge ready in ' + mumakChargeReady(u) + 's')
    return false
  }
  let tx = rawTarget?.x ?? (u.x + Math.cos(u.facing || Math.PI) * MUMAK_CHARGE.maxDist)
  let ty = rawTarget?.y ?? (u.y + Math.sin(u.facing || Math.PI) * MUMAK_CHARGE.maxDist)
  let dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy)
  if (d < 8) {
    const a0 = u.facing ?? Math.PI
    dx = Math.cos(a0); dy = Math.sin(a0); d = 1
  }
  const dirX = dx / d, dirY = dy / d
  const ang = Math.atan2(dirY, dirX)
  const distGoal = clamp(d < 60 ? MUMAK_CHARGE.maxDist : d + 55, 160, MUMAK_CHARGE.maxDist)
  u.chargeCd = MUMAK_CHARGE.cooldown
  u.goal = null; u.target = null
  u.facing = ang
  u.flash = 1
  u.mumakCharge = {
    start: t,
    end: t + MUMAK_CHARGE.dur,
    ang, dirX, dirY,
    traveled: 0,
    maxDist: distGoal,
    nextSwingAt: t + 0.14,
    dustAt: t,
    swingDir: 1,
    hitAt: new Map()
  }
  if (typeof heroFX !== 'undefined') {
    heroFX.push({ type: 'forceWave', x: u.x, y: u.y + terrainOffset(u), r: 108, color: '#ff9638', start: t, dur: 0.65 })
  }
  if (typeof SFX !== 'undefined') SFX.mumakil('charge', u.x, u.y)
  if (unitSide(u) === activeSide) say('Mûmakil: Barbed Tusk-Beam Charge!')
  cache = ''
  return true
}

function performMumakilTuskSweep(u, enemies, ang, swingDir, isCharge) {
  const dirX = Math.cos(ang), dirY = Math.sin(ang)
  const sx = u.x + dirX * 58, sy = u.y + dirY * 42
  const impOff = typeof terrainOffset === 'function' ? terrainOffset({ x: sx, y: sy }) : 0
  if (typeof heroFX !== 'undefined') {
    heroFX.push({ type: 'tuskSweep', x: sx, y: sy + impOff, ang, swingDir, r: isCharge ? 114 : 92, start: t, dur: 0.42 })
    heroFX.push({ type: 'ring', x: sx, y: sy + impOff, r: isCharge ? 96 : 76, color: '#e69b42', start: t, dur: 0.36 })
  }
  if (typeof SFX !== 'undefined') SFX.mumakil('sweep', sx, sy)
  const hitAt = u.mumakCharge?.hitAt
  let slammedStructure = null
  const sweepR = isCharge ? MUMAK_CHARGE.sweepRadius : 92
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i]
    if (!e || e.h <= 0 || isFlying(e) || e.mountedWallId) continue
    const isBld = !D[e.k][3]
    const extraR = isBld ? D[e.k][1] * .34 : 0
    const dSweep = dist(e, { x: sx, y: sy })
    const dBody = dist(e, u)
    if (dSweep > sweepR + extraR && dBody > 74 + extraR) continue
    if (hitAt) {
      const prev = hitAt.get(e.id)
      if (prev !== undefined && t - prev < 0.36) continue
      hitAt.set(e.id, t)
    }
    const baseDmg = isBld
      ? (isCharge ? MUMAK_CHARGE.dmgStructure : D[28][5] * 1.1)
      : CAVALRY_TYPES.has(e.k)
        ? (isCharge ? MUMAK_CHARGE.dmgCavalry : D[28][5] * 1.25)
        : (isCharge ? MUMAK_CHARGE.dmgInfantry : D[28][5])
    dealDamage(u, e, baseDmg)
    if (isBld) {
      if (dBody < 94 + extraR) slammedStructure = e
    } else {
      if (e.h > 0) e.stun = Math.max(e.stun || 0, isCharge ? 1.55 : 0.75)
      if (typeof launchUnitRagdoll === 'function') {
        launchUnitRagdoll(e, {
          kind: 'tusk',
          srcX: u.x, srcY: u.y,
          impX: sx, impY: sy,
          chargeAng: ang,
          sweepDir: swingDir,
          direct: dSweep <= 74 || dBody <= 68,
          dist: Math.min(dSweep, dBody)
        })
      }
    }
    if (typeof spawnSpark === 'function') {
      const ey = e.y + (typeof terrainOffset === 'function' ? terrainOffset(e) : 0) - 10
      for (let sp = 0; sp < 5; sp++) {
        const sa = ang + swingDir * (0.4 + Math.random() * 1.1)
        const spd = 75 + Math.random() * 135
        spawnSpark(e.x, ey, Math.cos(sa) * spd, Math.sin(sa) * spd * .55 - (45 + Math.random() * 65), 0.30 + Math.random() * .26, 1.5)
      }
    }
  }
  if (typeof spawnSmokePuff === 'function') {
    for (let pi = 0; pi < 5; pi++) {
      const pa = ang + (pi - 2) * 0.42 * swingDir
      const spd = 24 + Math.random() * 48
      spawnSmokePuff(sx + Math.cos(pa) * 26, sy + impOff + 4, Math.cos(pa) * spd, Math.sin(pa) * spd * .5 - 16, 10, 28, 0.62 + Math.random() * .25, 'dust', 0.48)
    }
  }
  return slammedStructure
}

function tickMumakilCharge(u, dt, enemies) {
  const ch = u.mumakCharge
  if (!ch || u.h <= 0) { u.mumakCharge = null; return false }
  if (t >= ch.end || ch.traveled >= ch.maxDist) {
    u.mumakCharge = null
    return false
  }
  const spd = D[28][3] * MUMAK_CHARGE.speedMul
  const step = spd * dt
  let nx = clamp(u.x + ch.dirX * step, 45, MW - 45)
  let ny = clamp(u.y + ch.dirY * step, 45, MH - 45)

  // Check enemy Great Gate or Archway Gate collision first — colossal ram impact!
  if (typeof mtEnemyBlockedByGate === 'function') {
    const blkGate = mtEnemyBlockedByGate(u, { x: nx, y: ny })
    if (blkGate) {
      performMumakilTuskSweep(u, enemies, ch.ang, ch.swingDir, true)
      dealDamage(u, blkGate, MUMAK_CHARGE.dmgStructure)
      if (typeof spawnExplosion === 'function') spawnExplosion(blkGate.x, blkGate.y + terrainOffset(blkGate), 74, true)
      if (typeof SFX !== 'undefined') SFX.mumakil('stomp', u.x, u.y)
      u.mumakCharge = null
      u.target = blkGate
      return true
    }
  }

  // Respect solid Minas Tirith walls, flanking gatehouse towers, River Anduin & cliffs (zero wall clipping!)
  const canStep = (px, py) => openGround[tileXY(px, py)] && !(typeof mtInGateFlankSolid === 'function' && mtInGateFlankSolid(px, py))
  if (!canStep(nx, ny)) {
    if (canStep(nx, u.y)) ny = u.y
    else if (canStep(u.x, ny)) nx = u.x
    else {
      performMumakilTuskSweep(u, enemies, ch.ang, ch.swingDir, true)
      u.mumakCharge = null
      return true
    }
  }

  const moved = Math.hypot(nx - u.x, ny - u.y)
  u.x = nx; u.y = ny
  u.facing = ch.ang
  u.moving = true
  u.stride = (u.stride || 0) + moved * 1.45
  ch.traveled += moved

  // Billowing Pelennor turf dust clouds beneath thundering hooves
  if (t >= ch.dustAt) {
    ch.dustAt = t + 0.095
    if (typeof spawnSmokePuff === 'function') {
      const uy = u.y + (typeof terrainOffset === 'function' ? terrainOffset(u) : 0) + 12
      spawnSmokePuff(u.x - ch.dirX * 24 + (Math.random() - .5) * 28, uy, -ch.dirX * 26 + (Math.random() - .5) * 20, -14 - Math.random() * 14, 11, 32, 0.70, 'dust', 0.52)
    }
  }

  // Alternating colossal left/right barbed wooden tusk-beam swings!
  if (t >= ch.nextSwingAt) {
    ch.nextSwingAt += MUMAK_CHARGE.sweepInterval
    const slammed = performMumakilTuskSweep(u, enemies, ch.ang, ch.swingDir, true)
    ch.swingDir = -ch.swingDir
    if (slammed) {
      if (typeof spawnExplosion === 'function') spawnExplosion(slammed.x, slammed.y + terrainOffset(slammed), 68, true)
      u.mumakCharge = null
      u.target = slammed
      return true
    }
  }
  return true
}

function cargoSummary(m) {
  const cCd = mumakChargeReady(m)
  const drumTxt = m?.mumakRampage ? ' · RAMPAGING!' : m?.drummerAlive === false ? ' · Drummer DOWN' : ' · Drummer active'
  const chargeTxt = m?.mumakCharge ? ' · CHARGING!' : cCd > 0 ? ' · Charge ' + cCd + 's' : ' · Tusk-Beam Charge [Q] READY'
  if (!m?.cargo?.length) return 'Empty (0/' + MUMAKIL_CAP + ')' + drumTxt + chargeTxt + ' · [R] Board'
  const arch = m.cargo.filter(p => p.k === 25).length
  const melee = m.cargo.length - arch
  return 'Cargo ' + m.cargo.length + '/' + MUMAKIL_CAP + (arch ? ' · ' + arch + ' Archer' + (arch > 1 ? 's' : '') : '') + (melee ? ' · ' + melee + ' melee' : '') + drumTxt + chargeTxt + ' · [E] Deploy'
}

// ---- MORDOR SIEGE TOWER (k=45): TROLL-PUSHED, 15 AUTO-LOADED ORCS, ANIMATED WALL-TOP DRAWBRIDGE! ----
const SIEGE_TOWER_CREW_TEMPLATE = [23, 23, 23, 23, 23, 23, 23, 23, 24, 24, 24, 24, 25, 25, 25] // 15 assault troops!
function isSiegeTower(u) { return !!u && u.k === 45 }

function siegeTowerDockAnchor(sl, aDock) {
  const wallNormalAng = Math.atan2(-Math.sin(aDock) * MT.ry, -Math.cos(aDock))
  // On north-east curving walls (sin < -0.15), step the hinge further radially NE so front wheels rest cleanly on Pelennor grass outside the white wall!
  const northPush = Math.max(0, -Math.sin(aDock) - 0.15) * 135
  const hingeWorld = mtPt(sl.rOut + 14 + northPush, aDock)
  if (typeof siegeTowerHingeOffset === 'function') {
    const { offX, offY } = siegeTowerHingeOffset(wallNormalAng)
    return { x: hingeWorld.x - offX, y: (hingeWorld.y - sl.elevTop) - offY, wallNormalAng, bridgeLen: 54 + northPush * 0.92 }
  }
  const p = mtPt(sl.rOut + 16 + northPush, aDock)
  return { x: p.x, y: p.y, wallNormalAng, bridgeLen: 54 + northPush * 0.92 }
}

function findSiegeTowerDockSpot(wallUnit, fromPt, prefAngle = null, selfId = null) {
  if (!wallUnit || wallUnit.k !== 37 || wallUnit.wallLvl !== 1 || wallUnit.build || wallUnit.h <= 0) return null
  const sl = typeof wallSlotById === 'function' ? wallSlotById(wallUnit.wallSlotId) : null
  if (!sl) return null
  const polFrom = fromPt ? mtPolar(fromPt) : { a: sl.aMid }
  const margin = 0.075
  const targetA = prefAngle != null ? clamp(prefAngle, sl.a0 + margin, sl.a1 - margin) : clamp(polFrom.a, sl.a0 + margin, sl.a1 - margin)
  // Avoid already docked OR approaching Siege Towers so multiple towers line up side-by-side at 90° without colliding!
  const reservedAs = units
    .filter(v => isSiegeTower(v) && v.h > 0 && v.id !== selfId && (v.dockedWallId === wallUnit.id || v.siegeTargetWallId === wallUnit.id))
    .map(v => v.dockAngle != null ? v.dockAngle : v.siegeTargetSpot?.aDock)
    .filter(a => a != null)
  // Avoid wall-integrated Watchtower sockets on Level 1 outer ring so towers never clip into round bastions!
  const towerAs = typeof MT_TOWER_SLOTS !== 'undefined'
    ? MT_TOWER_SLOTS.filter(ts => ts.wallIdx === 0).map(ts => ts.a)
    : []
  let bestA = targetA, bestScore = Infinity
  for (let i = 0; i <= 22; i++) {
    const a = (sl.a0 + margin) + (sl.a1 - sl.a0 - margin * 2) * (i / 22)
    if (sl.trebA !== null && Math.abs(angDiff(a, sl.trebA)) < 0.095) continue
    let badTower = false
    for (let ti = 0; ti < towerAs.length; ti++) {
      if (Math.abs(angDiff(a, towerAs[ti])) < 0.095) { badTower = true; break }
    }
    if (badTower) continue
    let penalty = Math.abs(angDiff(a, targetA))
    for (const da of reservedAs) if (Math.abs(angDiff(a, da)) < 0.16) penalty += 2.2
    if (penalty < bestScore) { bestScore = penalty; bestA = a }
  }
  const anchor = siegeTowerDockAnchor(sl, bestA)
  // Pick walkable nav point closest to anchor for final push, plus 90° radial staging point 145px directly outside!
  let dockNav = null
  for (const dr of [18, 26, 34, 44]) {
    const cand = mtPt(sl.rOut + dr, bestA)
    if (openGround[tile(cand)]) { dockNav = cand; break }
  }
  if (!dockNav) dockNav = accessible(mtPt(sl.rOut + 26, bestA))
  const alignPt = accessible(mtPt(sl.rOut + 148, bestA))
  const wallTopPt = mtPt(sl.rOut - 26, bestA)
  return {
    wallUnit, sl, aDock: bestA,
    wallNormalAng: anchor.wallNormalAng,
    bridgeLen: anchor.bridgeLen,
    alignPt,
    dockPt: dockNav,
    anchorPt: { x: anchor.x, y: anchor.y },
    wallTopPt
  }
}

function orderSiegeTowerAssault(tower, wallUnit, prefAngle = null, silent = false) {
  if (!isSiegeTower(tower) || tower.h <= 0) return false
  const spot = findSiegeTowerDockSpot(wallUnit, tower, prefAngle, tower.id)
  if (!spot) {
    if (!silent && activeSide === 'mordor') say('Target an intact Level 1 Minas Tirith outer wall!')
    return false
  }
  tower.dockedWallId = null
  tower.dockAngle = null
  tower.bridgeOpen = 0
  tower.bridgeSlammed = false
  tower.siegeTargetWallId = wallUnit.id
  tower.siegeTargetSpot = spot
  tower.target = null
  // Two-stage 90° perpendicular approach: line up radially outside at alignPt, then push straight into the wall at 90°!
  const pol = mtPolar(tower)
  const alreadyAligned = Math.abs(angDiff(pol.a, spot.aDock)) < 0.11 && pol.r > spot.sl.rOut + 8 && pol.r < spot.sl.rOut + 190
  tower.siegePhase = alreadyAligned ? 'push' : 'align'
  tower.goal = alreadyAligned
    ? { x: spot.dockPt.x, y: spot.dockPt.y }
    : { x: spot.alignPt.x, y: spot.alignPt.y }
  if (!silent && activeSide === 'mordor') {
    say('Trolls pushing Siege Tower squarely toward ' + spot.sl.label + ' (' + (tower.siegeCrew?.length || 0) + ' Orcs aboard)!')
    if (typeof SFX !== 'undefined') SFX.grond('horn', tower.x, tower.y)
  }
  cache = ''
  return true
}

function orderSiegeTowerNearestWall(tower, silent = false) {
  if (!isSiegeTower(tower) || tower.h <= 0) return false
  if (typeof MP !== 'undefined' && MP.isGuest()) { MP.sendCommand({ type: 'siegeTowerNearest', id: tower.id }); return true }
  const outerWalls = units.filter(w => w.k === 37 && w.wallLvl === 1 && !w.build && w.h > 0)
  if (!outerWalls.length) {
    if (!silent && activeSide === 'mordor') say('All outer walls have fallen — march straight into Minas Tirith!')
    return false
  }
  outerWalls.sort((a, b) => dist(tower, a) - dist(tower, b))
  return orderSiegeTowerAssault(tower, outerWalls[0], null, silent)
}

function orderBoardDockedSiegeTower(group, tower) {
  if (!isSiegeTower(tower) || !tower.dockedWallId || (tower.bridgeOpen || 0) < 0.9) return 0
  let sent = 0
  for (const u of group) {
    if (!u.enemy || u.h <= 0 || u.mountedWallId || !WALL_WALKABLE.has(u.k)) continue
    u.siegeBoardTarget = tower
    u.target = null
    const rearAng = (tower.facing || Math.PI) + Math.PI
    u.goal = accessible({ x: tower.x + Math.cos(rearAng) * 56, y: tower.y + Math.sin(rearAng) * 44 })
    sent++
  }
  if (sent && activeSide === 'mordor') say(sent + ' Mordor troop' + (sent > 1 ? 's' : '') + ' climbing Siege Tower onto Minas Tirith wall!')
  return sent
}

function deploySiegeTowerWreck(tower) {
  if (!isSiegeTower(tower)) return
  const crew = tower.siegeCrew ? tower.siegeCrew.splice(0) : []
  const survivors = Math.min(4, Math.ceil(crew.length * 0.28))
  for (let i = 0; i < survivors; i++) {
    const k = crew[i]
    const ang = (i / Math.max(1, survivors)) * Math.PI * 2 + 0.5
    const pos = accessible({ x: tower.x + Math.cos(ang) * 58, y: tower.y + Math.sin(ang) * 40 })
    const orc = add(k, pos.x, pos.y)
    orc.h = Math.max(20, Math.round(D[k][2] * 0.55))
    orc.stun = 0.8
  }
  if (typeof spawnExplosion === 'function') spawnExplosion(tower.x, tower.y - 42, 74, '#ff7a28')
  if (typeof spawnSmokePuff === 'function') {
    for (let i = 0; i < 6; i++) spawnSmokePuff(tower.x + (Math.random() - .5) * 60, tower.y - 35 - Math.random() * 60, (Math.random() - .5) * 28, -28 - Math.random() * 34, 16, 44, 1.4, 'dark', 0.65)
  }
  cache = ''
}

function siegeTowerSummary(u) {
  const n = u?.siegeCrew?.length || 0
  if (u?.dockedWallId) {
    return (u.bridgeOpen >= 0.95 ? 'Drawbridge lowered onto outer wall · ' : 'Lowering drawbridge... · ') +
      (n ? n + ' Orcs storming battlements' : 'Assault bridge open (right-click Orcs here to climb wall!)')
  }
  return 'Pushed by Olog-hai Trolls · ' + n + '/15 Orcs aboard · Push against Minas Tirith outer wall to open drawbridge'
}

function spawnOrcOntoWallFromTower(tower, wallUnit, sl, k, idx) {
  const spread = ((idx % 7) - 3) * 0.028
  const aSpawn = clamp(tower.dockAngle + spread, sl.a0 + 0.02, sl.a1 - 0.02)
  const lane = 12 - (idx % 4) * 9
  const info = mtWallWalkInfoAt(0, aSpawn, lane)
  const pos = mtPt(info.ok ? info.rWalk : sl.rWall, aSpawn)
  const orc = add(k, pos.x, pos.y)
  orc.mountedWallId = wallUnit.id
  orc.wallSlotIdx = idx % sl.archerSlots.length
  orc.wallRing = 0
  orc.wallAngle = aSpawn
  orc.wallLane = lane
  orc.wallGoalLane = lane
  orc.elevation = sl.elevTop
  orc.facing = Math.atan2(MT.y - pos.y, MT.x - pos.x)
  // Spread assault wave cleanly along the wide battlements right away!
  const fanA = clamp(tower.dockAngle + ((idx % 2 === 0 ? 1 : -1) * (0.04 + (idx % 5) * 0.026)), sl.a0 + 0.03, sl.a1 - 0.03)
  if (mtCanWalkParapet(0, aSpawn, fanA)) orc.wallGoalAngle = fanA
  return orc
}

function tickSiegeTowers(dt) {
  if (typeof MT_WALL_SLOTS === 'undefined') return
  for (let i = 0; i < units.length; i++) {
    const u = units[i]
    if (u.h <= 0) continue

    // Ground Mordor foot troops climbing up a docked Siege Tower's rear ladder onto the outer wall!
    if (u.siegeBoardTarget && !u.mountedWallId) {
      const tw = u.siegeBoardTarget
      if (!tw || tw.h <= 0 || !tw.dockedWallId || (tw.bridgeOpen || 0) < 0.9) {
        u.siegeBoardTarget = null
      } else if (dist(u, tw) <= 84) {
        const w = _unitMap.get(tw.dockedWallId)
        const sl = w && w.h > 0 && !w.build ? wallSlotById(w.wallSlotId) : null
        if (w && sl) {
          const lane = ((u.id % 4) - 1.5) * 8
          const info = mtWallWalkInfoAt(0, tw.dockAngle, lane)
          const pos = mtPt(info.ok ? info.rWalk : sl.rWall, tw.dockAngle)
          u.mountedWallId = w.id; u.wallSlotIdx = 0; u.wallRing = 0; u.wallAngle = tw.dockAngle; u.wallLane = lane
          u.x = pos.x; u.y = pos.y; u.elevation = sl.elevTop; u.goal = null; u.target = null
        }
        u.siegeBoardTarget = null
      }
    }

    if (!isSiegeTower(u)) continue
    if (u.bridgeOpen == null) u.bridgeOpen = 0

    // 1. Check if already docked against a Minas Tirith outer wall
    if (u.dockedWallId) {
      const w = _unitMap.get(u.dockedWallId)
      const sl = w && w.h > 0 && !w.build ? wallSlotById(w.wallSlotId) : null
      if (!w || !sl) {
        // Wall crumbled beneath drawbridge — retract bridge cleanly!
        u.dockedWallId = null
        u.bridgeOpen = Math.max(0, u.bridgeOpen - dt * 1.4)
        u.bridgeSlammed = false
        continue
      }
      // Lock facing strictly at 90° perpendicular to the outer wall & lower hinged drawbridge with realistic impact bounce!
      u.goal = null
      u.moving = false
      const wp = u.dockWallTopPt || mtPt(sl.rOut - 26, u.dockAngle)
      u.facing = Math.atan2(-Math.sin(u.dockAngle) * MT.ry, -Math.cos(u.dockAngle))
      if (u.bridgeOpen < 1) {
        u.bridgeOpen = Math.min(1, u.bridgeOpen + dt / 0.95)
        if (u.bridgeOpen >= 0.86 && !u.bridgeSlammed) {
          u.bridgeSlammed = true
          if (typeof SFX !== 'undefined') SFX.grond('impact', wp.x, wp.y)
          if (typeof spawnSmokePuff === 'function') {
            for (let p = 0; p < 6; p++) spawnSmokePuff(wp.x + (Math.random() - .5) * 34, wp.y - sl.elevTop + (Math.random() - .5) * 14, (Math.random() - .5) * 28, -18 - Math.random() * 24, 10, 28, 0.95, 'light', 0.48)
          }
          if (activeSide === 'mordor' || activeSide === 'gondor') {
            say('Mordor Siege Tower drawbridge slammed onto ' + sl.label + '! Orcs storming the walls!')
          }
          cache = ''
        }
      } else if (u.siegeCrew && u.siegeCrew.length > 0) {
        // Pour the 15 auto-loaded Orc assault troops out across the drawbridge onto the wide outer wall!
        u.deployCd = (u.deployCd || 0) - dt
        if (u.deployCd <= 0) {
          u.deployCd = 0.24
          const nextK = u.siegeCrew.shift()
          const spawnedIdx = 15 - u.siegeCrew.length
          spawnOrcOntoWallFromTower(u, w, sl, nextK, spawnedIdx)
          if (u.siegeCrew.length === 0) cache = ''
        }
      }
      continue
    }

    // 2. Retract bridge if moving away
    if (u.bridgeOpen > 0) u.bridgeOpen = Math.max(0, u.bridgeOpen - dt * 1.6)

    // 3. Two-stage 90° perpendicular approach & auto-dock onto Level 1 outer wall!
    if (!started && u.enemy) continue
    let dockSpot = null
    if (u.siegeTargetWallId) {
      const tw = _unitMap.get(u.siegeTargetWallId)
      if (tw && tw.h > 0 && !tw.build && u.siegeTargetSpot) {
        const sp = u.siegeTargetSpot
        if (u.siegePhase === 'align') {
          if (dist(u, sp.alignPt) <= 58) {
            u.siegePhase = 'push'
            u.goal = { x: sp.dockPt.x, y: sp.dockPt.y }
          }
        }
        if (u.siegePhase === 'push') {
          // Smoothly rotate Siege Tower squarely to 90° perpendicular wall normal during the final push!
          const da = angDiff(sp.wallNormalAng, u.facing)
          u.facing += clamp(da, -dt * 3.8, dt * 3.8)
          if (dist(u, sp.dockPt) <= 50 || dist(u, sp.anchorPt) <= 60) dockSpot = sp
        }
      } else {
        u.siegeTargetWallId = null; u.siegeTargetSpot = null; u.siegePhase = null
      }
    }
    if (!dockSpot && !u.siegeTargetWallId) {
      const pol = mtPolar(u)
      // If pushed near Minas Tirith outer perimeter or Great Gate without an explicit wall target, automatically align & storm nearest outer wall!
      if (pol.r >= 740 && pol.r <= 920) {
        let bestWall = null, bestD = Infinity
        for (let wi = 0; wi < MT_WALL_SLOTS.length; wi++) {
          const sl = MT_WALL_SLOTS[wi]
          if (sl.wallIdx !== 0) continue
          const wu = wallUnitOnSlot(sl.id)
          if (!wu || wu.build || wu.h <= 0) continue
          const dA = Math.abs(angDiff(pol.a, clamp(pol.a, sl.a0 + 0.09, sl.a1 - 0.09)))
          if (dA < bestD) { bestD = dA; bestWall = wu }
        }
        if (bestWall) {
          if (pol.r <= 845 && bestD < 0.08) {
            dockSpot = findSiegeTowerDockSpot(bestWall, u, pol.a, u.id)
          } else {
            orderSiegeTowerAssault(u, bestWall, pol.a, true)
          }
        }
      }
    }
    if (dockSpot) {
      u.dockedWallId = dockSpot.wallUnit.id
      u.dockAngle = dockSpot.aDock
      u.dockWallTopPt = dockSpot.wallTopPt
      u.dockBridgeLen = dockSpot.bridgeLen || 54
      u.facing = dockSpot.wallNormalAng
      // Park Siege Tower at exact 90° hinge-matched anchor so front wheels kiss stone wall foot & doorway aligns flush at z = 110!
      u.x = dockSpot.anchorPt.x
      u.y = dockSpot.anchorPt.y
      u.siegeTargetWallId = null
      u.siegeTargetSpot = null
      u.siegePhase = null
      u.goal = null
      u.bridgeSlammed = false
      cache = ''
    }
  }
}
