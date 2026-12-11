// Mûmakil War Oliphaunt Troop Transport System!
// Up to 6 Mordor infantry (Orc Warriors, Mordor Pikemen, Orc Archers, Orc Pioneers) can climb
// aboard a Mûmakil's wooden Haradrim war howdah! Garrisoned Orc Archers fire arrow volleys from
// atop the towering howdah while the Mûmakil marches and tramples enemies, and troops can be
// deployed onto the battlefield at any time with [E] or the HUD Deploy button!
const MUMAKIL_CAP = 6
const BOARDABLE_TYPES = new Set([22, 23, 24, 25]) // Orc Pioneer, Orc Warrior, Mordor Pikeman, Orc Archer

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
  if (typeof SFX !== 'undefined') SFX.mumakil('trumpet', mumak.x, mumak.y)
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
}

function howdahSeat(u, i, cx, topY, w, h) {
  return {
    x: cx + ((i % 3) - 1) * w * .085,
    y: topY + h * (.18 + Math.floor(i / 3) * .09) + Math.sin(t * 4.5 + i * 1.7 + u.id) * 1.4
  }
}

function drawMumakilCargoVisuals(u, cx, topY, w, h) {
  if (!isMumakil(u) || !u.cargo?.length) return
  c.save()
  const count = u.cargo.length
  // Draw tiny Orc helmet silhouettes & glowing ember arrow tips along the howdah parapet!
  for (let i = 0; i < count; i++) {
    const { x: px, y: py } = howdahSeat(u, i, cx, topY, w, h)
    c.fillStyle = '#1d1614'
    c.beginPath(); c.arc(px, py, 3.6, 0, Math.PI * 2); c.fill()
    c.strokeStyle = u.cargo[i].k === 25 ? '#ff9c38' : '#b8bec4'
    c.lineWidth = 1.4
    c.beginPath(); c.moveTo(px - 3, py + 2); c.lineTo(px + 3, py - 4); c.stroke()
  }
  c.restore()
}

function cargoSummary(m) {
  if (!m?.cargo?.length) return 'Empty (0/' + MUMAKIL_CAP + ') · Right-click troops onto Mûmakil to board'
  const arch = m.cargo.filter(p => p.k === 25).length
  const melee = m.cargo.length - arch
  return 'Cargo ' + m.cargo.length + '/' + MUMAKIL_CAP + (arch ? ' · ' + arch + ' firing Archer' + (arch > 1 ? 's' : '') : '') + (melee ? ' · ' + melee + ' melee' : '') + ' · [E] Deploy'
}
