// The sword clips face right for Gondor and left for Mordor. These points are
// measured on the painted hilts and tips, relative to the original sprite.
const swordGuardPhase = 9 / 23
const swordBlades = {
  17: {
    13: [.555, .378, 1.094, .086],
    14: [.695, .428, 1.471, .407],
    15: [.714, .465, 1.458, .581],
    16: [.726, .498, 1.388, .711]
  },
  23: {
    12: [.613, .244, .412, -.038],
    13: [.474, .314, .173, .120],
    14: [.356, .394, -.006, .330]
  }
}

function isSwordDuel(a, b) {
  return a.enemy !== b.enemy && ((a.k === 17 && b.k === 23) || (a.k === 23 && b.k === 17))
}

function withinSwordReach(a, b) {
  const dx = Math.abs(b.x - a.x)
  return dx >= 18 && dx <= 27 && Math.abs(b.y - a.y) <= 4.5
}

function swordApproach(u, target) {
  const dx = u.x - target.x
  const side = Math.abs(dx) > 2 ? Math.sign(dx) : u.k === 17 ? -1 : 1
  const p = { x: target.x + side * 24, y: target.y }
  if (p.x < 16 || p.x > MW - 16 || !openGround[tileXY(p.x, p.y)]) p.x = target.x - side * 24
  return p
}

function facesSwordsman(u, opponent) {
  const dx = opponent.x - u.x, dy = opponent.y - u.y
  return Math.cos(u.facing) * dx + Math.sin(u.facing) * dy >= .5 * Math.hypot(dx, dy)
}

function swordSegment(u, frame) {
  const [x1, y1, x2, y2] = swordBlades[u.k][frame]
  const w = D[u.k][1], h = w * art[u.k].height / (art[u.k].width || 1)
  const flip = u.enemy ? Math.cos(u.facing) > 0 : Math.cos(u.facing) < 0
  const signedW = flip ? -w : w
  const y = u.y + terrainOffset(u)
  return { x: u.x + (x1 - .5) * signedW, y: y + (y1 - .74) * h, dx: (x2 - x1) * signedW, dy: (y2 - y1) * h }
}

function bladeContact(a, b) {
  const det = a.dx * b.dy - a.dy * b.dx
  const dx = b.x - a.x, dy = b.y - a.y
  if (Math.abs(det) > .001) {
    const alongA = (dx * b.dy - dy * b.dx) / det, alongB = (dx * a.dy - dy * a.dx) / det
    if (alongA >= 0 && alongA <= 1 && alongB >= 0 && alongB <= 1) {
      return { x: a.x + alongA * a.dx, y: a.y + alongA * a.dy, gap: 0 }
    }
  }
  // For blades a pixel apart use the midpoint between their closest edges.
  let best = { gap: Infinity }
  function project(x, y, segment) {
    const q = clamp(((x - segment.x) * segment.dx + (y - segment.y) * segment.dy) /
      (segment.dx * segment.dx + segment.dy * segment.dy || 1), 0, 1)
    const cx = segment.x + q * segment.dx, cy = segment.y + q * segment.dy
    const gap = Math.hypot(cx - x, cy - y)
    if (gap < best.gap) best = { x: (cx + x) * .5, y: (cy + y) * .5, gap }
  }
  project(a.x, a.y, b)
  project(a.x + a.dx, a.y + a.dy, b)
  project(b.x, b.y, a)
  project(b.x + b.dx, b.y + b.dy, a)
  return best
}

function swordDefending(u, now) {
  const r = u.duelReaction
  if (!r || now >= r.start + r.duration) return false
  if (r.kind !== 'guard') return r.kind === 'parry' || r.kind === 'recoil'
  const attacker = getUnitById(r.against)
  if (attacker?.h > 0 && attacker.weaponPose?.target === u && !attacker.weaponPose.released &&
      u.goal === r.orderGoal && u.target?.id === r.orderTarget) return true
  u.duelReaction = null
  return false
}

function availableToParry(u, attacker) {
  return u.h > 0 && !(u.stun > 0 || u.fear > 0 || u.boardTarget || u.parryReadyAt > t) &&
    !shieldIsBraced(u, t) && facesSwordsman(u, attacker)
}

function prepareSwordParry(attacker, defender, swing) {
  const r = defender.duelReaction
  if ((r && t < r.start + r.duration) || defender.cd > .08 || !availableToParry(defender, attacker)) return
  const opposingSwing = defender.weaponPose
  if (opposingSwing?.target !== attacker && (defender.goal || (defender.target && defender.target !== attacker))) return
  if (opposingSwing && !opposingSwing.released) {
    if (opposingSwing.target !== attacker || opposingSwing.counter || opposingSwing.start < swing.start) return
    // Simultaneous draws alternate initiative between pairs, independently of side update order.
    if (opposingSwing.start === swing.start) {
      const first = (attacker.id + defender.id) % 2 ? Math.min(attacker.id, defender.id) : Math.max(attacker.id, defender.id)
      if (attacker.id !== first) return
    }
  }
  const blade = swordSegment(attacker, 14)
  let bestGap = Infinity, frame = 13
  for (const candidate of (defender.k === 17 ? [13, 15, 16] : [13, 12, 14])) {
    const { gap } = bladeContact(blade, swordSegment(defender, candidate))
    if (gap < bestGap) { bestGap = gap; frame = candidate }
    if (gap === 0) break
  }
  if (bestGap > 2.75) return
  const remaining = swing.start + swing.duration * swordCycle.contact - t
  const from = opposingSwing && !opposingSwing.released ? clamp((t - opposingSwing.start) / opposingSwing.duration, 0, 1) : 0
  defender.weaponPose = null
  defender.duelReaction = { kind: 'guard', against: attacker.id, start: t, duration: remaining + .065, liftTime: remaining, from, frame,
    orderGoal: defender.goal, orderTarget: defender.target?.id }
}

function resolveSwordParry(attacker, defender) {
  const guard = defender.duelReaction
  if (guard?.kind !== 'guard' || guard.against !== attacker.id || t > guard.start + guard.duration ||
      guard.orderGoal !== defender.goal || guard.orderTarget !== defender.target?.id ||
      !availableToParry(defender, attacker)) return false
  const contact = bladeContact(swordSegment(attacker, 14), swordSegment(defender, guard.frame))
  if (contact.gap > 2.75) return false
  attacker.duelReaction = { kind: 'recoil', start: t, duration: .28, against: defender.id }
  defender.duelReaction = { kind: 'parry', start: t, duration: .17, against: attacker.id, frame: guard.frame }
  defender.parryReadyAt = t + 1.65
  defender.cd = 0
  for (let i = 0; i < 5; i++) {
    const angle = -Math.PI * (.08 + .84 * i / 4), speed = 20 + Math.random() * 16
    spawnSpark(contact.x, contact.y, Math.cos(angle) * speed, Math.sin(angle) * speed, .10 + .08 * Math.random(), 1.3)
  }
  SFX.melee('parry', contact.x, contact.y)
  return true
}

function swordDisplayPhase(u, now, normalPhase) {
  const r = u.duelReaction
  if (!r || now < r.start || now >= r.start + r.duration) return normalPhase
  const q = (now - r.start) / r.duration
  if (r.kind === 'guard') {
    const p = clamp((now - r.start) / Math.max(.001, r.liftTime), 0, 1)
    return r.from + (r.frame / 23 - r.from) * p * (2 - p)
  }
  if (r.kind === 'parry') {
    const settle = clamp((q - .25) / .75, 0, 1)
    return r.frame / 23 + (swordGuardPhase - r.frame / 23) * settle * settle
  }
  if (r.kind === 'recoil') {
    const p = clamp((q - .12) / .88, 0, 1)
    return swordCycle.contact * (1 - p * p * (3 - 2 * p))
  }
  return normalPhase
}

function swordReactionOffset(u, now) {
  const r = u.duelReaction
  if (!r || (r.kind !== 'hit' && r.kind !== 'recoil') || now < r.start || now >= r.start + r.duration) return 0
  const q = (now - r.start) / r.duration
  return -(r.kind === 'hit' ? .085 : .052) * Math.sin(Math.PI * q)
}
