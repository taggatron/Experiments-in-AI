// The shield painting and the arrows use the same twelve poses and local coordinates.
const guardArt = {17: img('guard_17.webp'), 23: img('guard_23.webp')}
const shieldMissChance = .08
const guardRaiseTime = .15, guardLowerTime = .22
const guardCone = Math.cos(85 * Math.PI / 180)

function shieldLift(u, now) {
  const g = u.shieldGuard
  if (!g || u.stun > 0) return 0
  if (now > g.holdUntil) return 1 - ease(clamp((now - g.holdUntil) / guardLowerTime, 0, 1))
  return g.fromLift + (1 - g.fromLift) * ease(clamp((now - g.start) / guardRaiseTime, 0, 1))
}

function shieldIsBraced(u, now) {
  return !!u.shieldGuard && !u.stun && now < u.shieldGuard.holdUntil
}

function prepareArrowGuard(u, bearing, duration) {
  if (Math.cos(bearing - u.facing) < guardCone || u.stun > 0 || u.boardTarget || u.h <= 0) return false
  const sword = u.weaponPose, reaction = u.duelReaction
  if (sword && t - sword.start < sword.duration * .74) return false
  if (reaction && t < reaction.start + reaction.duration) return false
  const holdUntil = t + duration + .14
  if (shieldIsBraced(u, t)) {
    if (Math.cos(bearing - u.shieldGuard.bearing) < guardCone) return false
    u.shieldGuard.holdUntil = Math.max(holdUntil, u.shieldGuard.holdUntil)
  } else {
    u.shieldGuard = { start: t, fromLift: shieldLift(u, t), holdUntil, bearing }
    u.weaponPose = null
  }
  return true
}

// Local coordinates are relative to the feet in each warrior's native painted pose.
function shieldAnchor(k, w, h, slot, lift) {
  if (k === 23) return {
    x: w * (-.390 + .175 * lift + slot.dx * (1 + .75 * lift)),
    y: h * (-.530 - .180 * lift + slot.dy * (1 - .05 * lift))
  }
  return {
    x: w * (.41 - .06 * lift + slot.dx * (1 + 1.12 * lift)),
    y: h * (-.50 - .16 * lift + slot.dy * (1 - .045 * lift))
  }
}

function shieldMirror(u) {
  const flip = u.enemy ? Math.cos(u.facing) > 0 : Math.cos(u.facing) < 0
  return flip ? -1 : 1
}

function arrowShieldEndpoint(u, slot) {
  const w = D[u.k][1], h = w * art[u.k].height / (art[u.k].width || 1)
  // A missed catch passes the shield rim and ends on the exposed soldier.
  const a = slot ? shieldAnchor(u.k, w, h, slot, 1)
    : u.k === 23 ? {x: -.14 * w, y: -.84 * h} : {x: .075 * w, y: -.81 * h}
  const breath = 1 + .006 * Math.sin(t * 2.2 + u.id)
  return { x: u.x + shieldMirror(u) * a.x, y: u.y + terrainOffset(u) + h * .26 + a.y * breath }
}

function shootGuardableArrow(attacker, target, damage, shot) {
  const bearing = Math.atan2(attacker.y - target.y, attacker.x - target.x)
  if (prepareArrowGuard(target, bearing, shot.dur)) {
    // Pick one trajectory at release. Pausing or drawing extra frames cannot reroll it.
    if (Math.random() >= shieldMissChance) {
      const index = target.nextShieldSlot || 0
      target.nextShieldSlot = (index + 1) % 12
      const angle = index * 2.39996 + target.id, radius = .35 + .65 * ((index * .618 + .39) % 1)
      const rx = target.k === 23 ? .020 : .032, ry = target.k === 23 ? .075 : .09
      shot.shieldSlot = { index, dx: rx * radius * Math.cos(angle), dy: ry * radius * Math.sin(angle) }
    }
    shot.shieldTarget = target
    shot.fletching = attacker.enemy ? '#5a5044' : attacker.k === 32 ? '#abdcd5' : '#d0c2a1'
    shot.to = arrowShieldEndpoint(target, shot.shieldSlot)
  }
  shot.onImpact = p => {
    if (target.h <= 0 || !units.includes(target)) return
    if (!p.shieldTarget || shieldLift(target, t) < .9 || Math.cos(bearing - target.facing) < guardCone)
      return dealDamage(attacker, target, damage)
    if (!p.shieldSlot) return dealDamage(attacker, target, damage, {fatal: true})

    const arrows = target.shieldArrows || (target.shieldArrows = [])
    // Reverse the tangent of the descending flight arc for the protruding shaft.
    const angle = Math.atan2(p.from.y - p.to.y - Math.PI * p.arcH, (p.from.x - p.to.x) * shieldMirror(target))
    const lodged = arrows.find(arrow => arrow.index === p.shieldSlot.index)
    // Hitting an occupied spot shakes its shaft. Earlier arrows stay on the shield.
    if (lodged) lodged.stuckAt = t
    else arrows.push({ ...p.shieldSlot, angle, stuckAt: t, fletching: p.fletching })
    p.caught = true
    SFX.shieldHit(target.x, target.y)
  }
  spawnProjectile(shot)
}

function paintGuardFrame(ctx, k, lift, w, h) {
  const sheet = guardArt[k]
  if (!sheet.naturalWidth) {
    paintSprite(ctx, art[k], -w / 2, -h, w, h)
    return
  }
  const cell = Math.round(lift * 11), sw = sheet.width / 6, sh = sheet.height / 2
  ctx.drawImage(sheet, cell % 6 * sw, Math.floor(cell / 6) * sh, sw, sh,
    -1.15 * w, -1.30 * h, 2.30 * w, 1.60 * h)
}

// The origin is the tip and positive X points toward the nock.
function paintGuardArrow(ctx, embedded, fletching) {
  const end = embedded ? 13.5 : 15
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#332718'; ctx.lineWidth = 1.6
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(end, 0); ctx.stroke()
  ctx.strokeStyle = '#b18e58'; ctx.lineWidth = .65
  ctx.beginPath(); ctx.moveTo(.6, -.32); ctx.lineTo(end, -.32); ctx.stroke()
  ctx.fillStyle = fletching
  ctx.beginPath(); ctx.moveTo(end - 4.7, 0); ctx.lineTo(end - 2, -1.7); ctx.lineTo(end + .4, -1.7)
  ctx.lineTo(end - .5, 0); ctx.lineTo(end + .4, 1.6); ctx.lineTo(end - 2, 1.5); ctx.closePath(); ctx.fill()
  if (!embedded) {
    ctx.fillStyle = '#a49b89'; ctx.beginPath()
    ctx.moveTo(0, 0); ctx.lineTo(3.2, -1.3); ctx.lineTo(3.2, 1.3); ctx.closePath(); ctx.fill()
  }
}

// The Orc Warrior's existing 24-frame walk moves the spiked shield with his left arm.
// Gait offsets are thousandths of the original painting. Sword shear is in source pixels.
const orcShieldWalkX = [-38,-37,-35,-32,-26,-17,-6,6,16,24,28,31,33,33,33,31,22,9,-8,-23,-33,-37,-37,-37]
const orcShieldWalkY = [3,2,1,0,1,3,5,7,8,7,5,4,4,3,2,0,-5,-11,-15,-17,-16,-12,-5,0]
const orcSwordShift = [0,.21,.73,1.38,2,2.66,3.45,4.21,4.78,5,4.27,2.43,0,-5.84,-11,-12.05,-12.75,-13,-11.08,-7.15,-4,-2.14,-.63,0]

function drawEmbeddedArrows(ctx, u, w, h, lift, now, gait = null, walk = 1, action = -1) {
  if (!u.shieldArrows?.length) return
  const frameLift = Math.round(lift * 11) / 11
  ctx.save()
  if (gait != null) {
    const frame = Math.floor((gait - Math.floor(gait)) * 24)
    if (u.k === 23) {
      ctx.translate(w * walk * orcShieldWalkX[frame] / 1000, h * walk * orcShieldWalkY[frame] / 1000)
    } else {
      const phase = frame * Math.PI / 12, sway = Math.sin(phase)
      ctx.translate(w * .011 * sway, h * (.011 * Math.cos(2 * phase) - .28))
      ctx.rotate(-.012 * sway); ctx.translate(0, h * .28)
    }
  }
  for (const arrow of u.shieldArrows) {
    const tip = shieldAnchor(u.k, w, h, arrow, frameLift)
    if (u.k === 23 && action >= 0 && action < 1) {
      const shift = orcSwordShift[Math.round(action * 23)]
      tip.x += w * shift / 292 * (-.31 - tip.y / h) / (.69 - 82 / 320)
    }
    const age = Math.max(0, now - arrow.stuckAt)
    const quiver = age < .30 ? .10 * Math.sin(age * 79) * Math.exp(-age * 15) : 0
    ctx.save()
    ctx.translate(tip.x, tip.y)
    const lowerAngle = u.k === 23 ? -.23 : .23
    ctx.rotate(arrow.angle + (1 - frameLift) * lowerAngle + quiver)
    paintGuardArrow(ctx, true, arrow.fletching)
    ctx.restore()
  }
  ctx.restore()
}
