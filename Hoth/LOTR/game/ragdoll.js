// 2.5D Articulated Multi-Segment Ragdoll Physics Engine
// Handles airborne tumbling, spring-damped neck & hip joints, multi-bounce turf collisions,
// wall rebounds, dust plumes, skidding settles, and live hero/troop get-up recovery
// for Sauron's Great Mace sweeps and Trebuchet / Catapult boulder impacts.

const RAGDOLL_GRAVITY = 860
const RAGDOLL_MAX_DEAD = 64
let ragdolls = []

// Per-unit physical mass & articulation segment profile (zero extra image assets required!)
// Returns null for colossal/anchored/flying entities immune to ragdoll launching.
function ragdollProfile(k) {
  if (!D[k] || !D[k][3]) return null
  // Immune: Siege engines (21, 27, 45 Siege Tower, 46 Catapult), Mûmakil (28), Grond (29), Flying Nazgûl (30), Sauron (39), Balrog (41), Spectral Army of the Dead (44)
  if (k === 21 || k === 27 || k === 28 || k === 29 || k === 30 || k === 39 || k === 41 || k === 44 || k === 45 || k === 46) return null
  if (k === 26) {
    // Battle Troll: massive weight — heavy low arc, brutal ground slam & rolling tumble
    return { mass: 3.05, bounce: 0.21, spinMul: 0.48, style: 'humanoid', headCut: 0.34, waistCut: 0.60 }
  }
  if (k === 20 || k === 42 || k === 43) {
    // Riders of Rohan & Mounted Heroes (Éomer, Éowyn): warhorse + armored rider — heavy 2-body buckle & launch
    return { mass: 1.95, bounce: 0.26, spinMul: 0.62, style: 'cavalry', headCut: 0.0, waistCut: 0.54 }
  }
  if (HERO_TYPES.has(k)) {
    // Named Heroes (Gimli slightly denser!)
    return { mass: k === 31 ? 1.38 : 1.24, bounce: 0.32, spinMul: 0.88, style: 'humanoid', headCut: 0.33, waistCut: 0.58 }
  }
  // All Gondor & Mordor infantry, archers, pikemen, pioneers, masons
  return { mass: 1.0, bounce: 0.36, spinMul: 1.08, style: 'humanoid', headCut: 0.33, waistCut: 0.58 }
}

function resetRagdolls() {
  ragdolls.length = 0
}

// Compute realistic 3D launch velocity, spin & joint whip from a mace sweep, boulder blast, or siege bolt
function computeRagdollImpulse(u, cfg, prof, lethal) {
  const mass = prof.mass
  const invMass = 1 / mass
  const jitter = (Math.random() - 0.5)
  const rnd = Math.random()

  let vx = 0, vy = 0, vz = 0, omega = 0
  if (cfg.kind === 'mace') {
    // Sauron's Last Alliance Great Mace cleave: sweeping horizontal fan + towering parabolic launch!
    const dx = u.x - cfg.srcX, dy = u.y - cfg.srcY
    const d = Math.hypot(dx, dy) || 1
    const radAng = Math.atan2(dy, dx)
    // Blend 66% radial away from Sauron + 34% sweeping arc tangent across the mace swing!
    const sweepSign = cfg.sweepDir ?? (Math.cos(radAng) >= 0 ? 1 : -1)
    const tangAng = radAng + sweepSign * 0.58
    const launchAng = radAng + (tangAng - radAng) * 0.34 + jitter * 0.42
    const falloff = 1 - clamp((cfg.dist || 0) / 160, 0, 0.45)
    const directBoost = cfg.direct ? 1.28 : 1.0
    const lethalBoost = lethal ? 1.34 : 0.84
    const speedH = (275 + rnd * 165) * falloff * directBoost * lethalBoost * Math.pow(invMass, 0.76)
    vx = Math.cos(launchAng) * speedH
    vy = Math.sin(launchAng) * speedH * 0.72
    vz = (235 + rnd * 145) * falloff * directBoost * (lethal ? 1.22 : 0.86) * Math.pow(invMass, 0.72)
    const spinDir = Math.cos(launchAng) >= 0 ? 1 : -1
    omega = spinDir * (7.0 + rnd * 6.5) * prof.spinMul * (lethal ? 1.15 : 0.78)
  } else if (cfg.kind === 'tusk') {
    // Mûmakil barbed wooden tusk-beam charge sweep: ferocious upward scoop & sweeping lateral-forward fling!
    const dx = u.x - cfg.srcX, dy = u.y - cfg.srcY
    const radAng = Math.atan2(dy, dx)
    const sweepSign = cfg.sweepDir ?? 1
    const baseAng = cfg.chargeAng !== undefined ? cfg.chargeAng : radAng
    const sweepAng = baseAng + sweepSign * (0.68 + rnd * 0.34) + jitter * 0.28
    const falloff = 1 - clamp((cfg.dist || 0) / 145, 0, 0.38)
    const directBoost = cfg.direct ? 1.24 : 1.0
    const lethalBoost = lethal ? 1.32 : 0.92
    const speedH = (285 + rnd * 175) * falloff * directBoost * lethalBoost * Math.pow(invMass, 0.74)
    vx = Math.cos(sweepAng) * speedH
    vy = Math.sin(sweepAng) * speedH * 0.72
    vz = (260 + rnd * 165) * falloff * directBoost * (lethal ? 1.22 : 0.94) * Math.pow(invMass, 0.70)
    const spinDir = Math.cos(sweepAng) >= 0 ? 1 : -1
    omega = spinDir * (7.6 + rnd * 6.8) * prof.spinMul * (lethal ? 1.18 : 0.85)
  } else if (cfg.kind === 'boulder') {
    // Trebuchet / Catapult boulder crater blast: center pops HIGH skyward, rim throws outward in flat dives!
    const dx = u.x - cfg.srcX, dy = u.y - cfg.srcY
    const d = Math.hypot(dx, dy)
    const ang = d > 4 ? Math.atan2(dy, dx) + jitter * 0.38 : Math.random() * 6.283
    const radius = cfg.radius || 115
    const prox = 1 - clamp(d / radius, 0, 0.92) // 1.0 at crater center, 0.08 at blast edge
    const lethalBoost = lethal ? 1.28 : 0.88
    // Center victims pop violently skyward with chaotic tumble; outer-ring troops dive outward!
    const speedH = (185 + (1 - prox * 0.35) * 160 + rnd * 95) * (0.58 + prox * 0.65) * lethalBoost * Math.pow(invMass, 0.78)
    vx = Math.cos(ang) * speedH
    vy = Math.sin(ang) * speedH * 0.74
    vz = (170 + prox * 235 + rnd * 105) * (lethal ? 1.18 : 0.88) * Math.pow(invMass, 0.74)
    const spinDir = Math.cos(ang) >= 0 ? 1 : -1
    omega = spinDir * (7.2 + prox * 6.5 + rnd * 4.5) * prof.spinMul * (lethal ? 1.15 : 0.75)
  } else {
    // Heavy Siege Ballista bolt knockback: sharp linear punch along projectile travel vector
    const dx = u.x - cfg.srcX, dy = u.y - cfg.srcY
    const ang = Math.atan2(dy, dx) + jitter * 0.25
    const speedH = (165 + rnd * 75) * (lethal ? 1.15 : 0.72) * Math.pow(invMass, 0.8)
    vx = Math.cos(ang) * speedH
    vy = Math.sin(ang) * speedH * 0.7
    vz = (105 + rnd * 65) * Math.pow(invMass, 0.78)
    omega = (Math.cos(ang) >= 0 ? 1 : -1) * (5.2 + rnd * 3.8) * prof.spinMul
  }
  return { vx, vy, vz, omega }
}

// Launch a troop (either lethal death ragdoll OR surviving live airborne knockback with get-up recovery!)
function launchUnitRagdoll(u, cfg) {
  if (!u || (typeof isFlying === 'function' && isFlying(u))) return false
  // Heroes stand firm against trebuchet & catapult boulder blasts (never flung across the field!)
  if (cfg?.kind === 'boulder' && typeof HERO_TYPES !== 'undefined' && HERO_TYPES.has(u.k)) return false
  const prof = ragdollProfile(u.k)
  if (!prof) return false
  const lethal = u.h <= 0
  // Keep surviving archers anchored to their wall socket, while slain wall archers tumble dramatically off the battlements!
  if (u.mountedWallId && !lethal) return false
  const imp = computeRagdollImpulse(u, cfg, prof, lethal)

  if (lethal) {
    spawnRagdollFromUnit(u, imp, prof)
    return true
  }

  // Surviving unit: enter live physics knockback flight (no instant teleport!)
  const flip = u.enemy ? Math.cos(u.facing) > 0 : Math.cos(u.facing) < 0
  const prev = u.ragdoll
  const dir = imp.vx >= 0 ? 1 : -1
  if (prev) {
    // Already airborne/skidding — stack momentum cleanly!
    prev.vx = prev.vx * 0.35 + imp.vx
    prev.vy = prev.vy * 0.35 + imp.vy
    prev.vz = Math.max(prev.vz, 0) * 0.35 + imp.vz
    prev.omega = prev.omega * 0.3 + imp.omega
    prev.headVel += -dir * (8 + Math.random() * 6)
    prev.legVel += dir * (11 + Math.random() * 8)
    prev.phase = 'air'
    prev.bounces = 0
    prev.downTimer = 0
    prev.getUp = 0
  } else {
    u.ragdoll = {
      k: u.k, enemy: u.enemy, flip, prof,
      x: u.x, y: u.y, z: 3,
      vx: imp.vx, vy: imp.vy, vz: imp.vz,
      angle: 0, omega: imp.omega,
      headAng: 0, headVel: -dir * (9 + Math.random() * 6),
      legAng: 0, legVel: dir * (12 + Math.random() * 9),
      limbFlare: 1.0,
      bounces: 0,
      phase: 'air',     // 'air' -> 'skid' -> 'down' -> 'getup'
      downTimer: 0,
      getUp: 0,
      settleAngle: dir * (Math.PI * 0.48),
      start: t
    }
  }
  u.weaponPose = null
  u.shieldGuard = null
  u.moving = false
  // Stun lasts at least through the flight; tickLiveRagdoll keeps it synced until unit stands up
  u.stun = Math.max(u.stun || 0, 0.72)
  return true
}

// Convert a dying troop into a persistent tumbling dead ragdoll (seamlessly inherits mid-air live ragdoll state!)
function spawnRagdollFromUnit(u, imp, prof) {
  if (!u || !art[u.k]?.naturalWidth) return
  prof = prof || ragdollProfile(u.k)
  if (!prof) return
  u._ragdolled = true
  const prev = u.ragdoll
  const flip = prev ? prev.flip : (u.enemy ? Math.cos(u.facing) > 0 : Math.cos(u.facing) < 0)
  const dir = (imp?.vx ?? prev?.vx ?? 1) >= 0 ? 1 : -1
  const r = {
    k: u.k,
    enemy: u.enemy,
    flip,
    prof,
    x: prev ? prev.x : u.x,
    y: prev ? prev.y : u.y,
    z: prev ? prev.z : 3,
    vx: prev ? (prev.vx * 0.4 + (imp?.vx ?? 0)) : (imp?.vx ?? 0),
    vy: prev ? (prev.vy * 0.4 + (imp?.vy ?? 0)) : (imp?.vy ?? 0),
    vz: prev ? (Math.max(prev.vz, 0) * 0.35 + (imp?.vz ?? 80)) : (imp?.vz ?? 180),
    angle: prev ? prev.angle : 0,
    omega: prev ? (prev.omega * 0.4 + (imp?.omega ?? 0)) : (imp?.omega ?? dir * 8),
    headAng: prev ? prev.headAng : 0,
    headVel: prev ? prev.headVel : -dir * (10 + Math.random() * 8),
    legAng: prev ? prev.legAng : 0,
    legVel: prev ? prev.legVel : dir * (14 + Math.random() * 10),
    limbFlare: 1.0,
    bounces: 0,
    phase: 'air',
    settleAngle: dir * (Math.PI * (0.47 + (Math.random() - 0.5) * 0.08)),
    start: t,
    settledAt: -1,
    life: 5.2,
    shieldArrows: u.shieldArrows || null,
    terrainOff: typeof terrainOffset === 'function' ? terrainOffset(u) : 0
  }
  u.ragdoll = null
  ragdolls.push(r)
  if (ragdolls.length > RAGDOLL_MAX_DEAD) ragdolls.shift()
}

// Spawn dirt/turf bounce plume at a ragdoll ground slam
function spawnRagdollDust(x, y, intensity, isHeavy) {
  if (typeof spawnSmokePuff !== 'function') return
  const count = isHeavy ? 5 : clamp(Math.round(intensity * 3.5), 1, 4)
  for (let i = 0; i < count; i++) {
    const a = Math.random() * 6.283
    const spd = (14 + Math.random() * 36) * intensity
    spawnSmokePuff(
      x + (Math.random() - 0.5) * 10,
      y + (Math.random() - 0.5) * 5,
      Math.cos(a) * spd,
      Math.sin(a) * spd * 0.45 - (10 + Math.random() * 18) * intensity,
      isHeavy ? 9 : 5 + intensity * 3,
      isHeavy ? 28 : 14 + intensity * 12,
      0.42 + Math.random() * 0.38,
      'dust',
      clamp(0.32 + intensity * 0.24, 0.25, 0.62)
    )
  }
}

// Core physics step shared by both live knockback ragdolls and dead tumbling ragdolls!
function stepRagdollPhysics(r, dt, isLive) {
  const prof = r.prof
  const prevOmega = r.omega

  if (r.phase === 'air' || r.phase === 'skid') {
    // 1. Horizontal travel with wall/cliff/water collision rebound!
    const nx = clamp(r.x + r.vx * dt, 24, MW - 24)
    const ny = clamp(r.y + r.vy * dt, 24, MH - 24)
    const canFlyOver = !isLive && r.z > 42
    const blocked = !canFlyOver && typeof openGround !== 'undefined' && typeof tileXY === 'function' && !openGround[tileXY(nx, ny)]
    if (blocked) {
      // Try sliding along X or Y axis independently; rebound cleanly off walls/barriers!
      const okX = openGround[tileXY(nx, r.y)]
      const okY = openGround[tileXY(r.x, ny)]
      if (okX) {
        r.x = nx; r.vy *= -0.42
      } else if (okY) {
        r.y = ny; r.vx *= -0.42
      } else {
        r.vx *= -0.44; r.vy *= -0.44
      }
      r.omega = r.omega * 0.55 + (Math.random() - 0.5) * 8
      r.headVel += (Math.random() - 0.5) * 12
      r.legVel += (Math.random() - 0.5) * 14
      if (r.z < 18) spawnRagdollDust(r.x, r.y + (r.terrainOff || 0), 0.55, false)
    } else {
      r.x = nx; r.y = ny
      // Preserve smooth 3D world altitude when flying off a Minas Tirith terrace or hillside!
      if (typeof terrainOffset === 'function') {
        const newOff = terrainOffset(r)
        const oldOff = r.terrainOff ?? newOff
        const dOff = newOff - oldOff
        if (Math.abs(dOff) > 0.1 && Math.abs(dOff) < 160) {
          // terrainOffset is (-elevation), so flying onto LOWER ground means dOff > 0 -> add +dOff to z!
          r.z = Math.max(0, r.z + dOff)
        }
        r.terrainOff = newOff
      }
    }

    // 2. Vertical gravity & multi-bounce ground impacts!
    if (r.phase === 'air') {
      const drag = Math.exp(-dt * 0.42)
      r.vx *= drag; r.vy *= drag
      r.vz -= RAGDOLL_GRAVITY * dt
      r.z += r.vz * dt
      r.angle += r.omega * dt
      r.limbFlare = clamp(Math.abs(r.omega) / 7.5, 0.25, 1.15)

      if (r.z <= 0) {
        r.z = 0
        const impSpd = -r.vz
        const isHeavy = prof.mass >= 2.2
        if (impSpd > 62 && r.bounces < (isLive ? 1 : 2)) {
          // Ground slam + energetic bounce + rolling tumble conversion!
          const e = r.bounces === 0 ? prof.bounce : prof.bounce * 0.58
          r.vz = impSpd * e
          r.vx *= 0.64
          r.vy *= 0.64
          // Couple horizontal slide into tumbling roll
          const rollOmega = clamp(r.vx / 28, -9, 9)
          r.omega = r.omega * 0.42 + rollOmega * 0.58
          // Joint slam whip on turf impact!
          const whip = clamp(impSpd / 160, 0.5, 2.2) * (r.vx >= 0 ? 1 : -1)
          r.headVel += -whip * (9 + Math.random() * 5)
          r.legVel += whip * (13 + Math.random() * 6)
          r.bounces++
          const dustI = clamp(impSpd / 250, 0.42, 1.25)
          spawnRagdollDust(r.x, r.y + (r.terrainOff || 0), dustI, isHeavy)
          if (typeof SFX !== 'undefined' && typeof SFX.ragdollHit === 'function') {
            SFX.ragdollHit(r.x, r.y, dustI * (isHeavy ? 1.35 : 0.85))
          }
        } else {
          // Final touchdown into high-friction turf skid & sprawl!
          r.vz = 0
          r.phase = 'skid'
          r.vx *= 0.58; r.vy *= 0.58
          r.omega *= 0.35
          // Pick closest flat-on-ground angle (+PI/2 or -PI/2 modulo 2PI) so body never snaps awkwardly!
          const kPi = Math.round((r.angle - Math.PI * 0.5) / Math.PI)
          r.settleAngle = Math.PI * 0.5 + kPi * Math.PI
          const impI = clamp(impSpd / 260, 0.28, 0.9)
          if (impSpd > 38) spawnRagdollDust(r.x, r.y + (r.terrainOff || 0), impI, isHeavy)
          r.headVel += (Math.random() - 0.5) * 9
          r.legVel += (Math.random() - 0.5) * 11
        }
      }
    } else {
      // SKIDDING ON PELENNOR TURF: heavy grass drag + rolling smoothly into sprawled rest!
      const fric = Math.exp(-dt * 7.6)
      r.vx *= fric; r.vy *= fric
      const spd = Math.hypot(r.vx, r.vy)
      // Smoothly pull torso angle to nearest flat ground rest angle (±90°)
      const angErr = r.settleAngle - r.angle
      r.omega = r.omega * Math.exp(-dt * 9.5) + angErr * dt * 28
      r.angle += r.omega * dt
      r.limbFlare *= Math.exp(-dt * 6)
      // Subtle scuff dust while sliding fast
      if (spd > 78 && Math.random() < dt * 11) {
        spawnRagdollDust(r.x, r.y + (r.terrainOff || 0), 0.32, false)
      }
      if (spd < 18 && Math.abs(angErr) < 0.14 && Math.abs(r.omega) < 0.9) {
        r.vx = 0; r.vy = 0; r.omega = 0
        r.angle = r.settleAngle
        r.phase = isLive ? 'down' : 'rest'
        r.settledAt = t
      }
    }
  } else if (r.phase === 'down') {
    // Live survivor catches breath sprawled on the grass for a brief beat before springing back up
    r.downTimer += dt
    if (r.downTimer >= 0.20) r.phase = 'getup'
  } else if (r.phase === 'getup') {
    // Smooth athletic push-up & stand-up recovery back to 0°!
    r.getUp = Math.min(1, r.getUp + dt / 0.32)
    const e = 1 - Math.pow(1 - r.getUp, 3)
    // Normalize settleAngle into [-PI, PI] so hero stands up along shortest rotation arc
    let a0 = ((r.settleAngle + Math.PI) % 6.2831853 + 6.2831853) % 6.2831853 - Math.PI
    r.angle = a0 * (1 - e)
    r.headAng *= (1 - dt * 12)
    r.legAng *= (1 - dt * 12)
    r.limbFlare = 0
    return r.getUp >= 1
  }

  // 3. Articulated Spring-Damper Neck & Hip/Leg Joint Physics!
  // Angular acceleration + air/ground forces whip limbs realistically, then settle into natural sprawl!
  const angAcc = clamp((r.omega - prevOmega) / Math.max(dt, 0.008), -90, 90)
  const restHead = r.phase === 'rest' || r.phase === 'down' ? (r.settleAngle >= 0 ? 0.16 : -0.16) : 0
  const restLeg = r.phase === 'rest' || r.phase === 'down' ? (r.settleAngle >= 0 ? -0.24 : 0.24) : 0
  // Air drag pulls trailing legs slightly behind rotational motion for lively cartwheel flail!
  const airDragTorq = r.phase === 'air' ? -r.omega * 2.8 : 0

  const headAcc = (restHead - r.headAng) * 58 - r.headVel * 8.2 - angAcc * 0.11 + airDragTorq * 0.32
  r.headVel += headAcc * dt
  r.headAng += r.headVel * dt
  if (r.headAng > 0.42) { r.headAng = 0.42; r.headVel *= -0.35 }
  else if (r.headAng < -0.42) { r.headAng = -0.42; r.headVel *= -0.35 }

  const legAcc = (restLeg - r.legAng) * 44 - r.legVel * 6.8 - angAcc * 0.18 + airDragTorq * 0.65
  r.legVel += legAcc * dt
  r.legAng += r.legVel * dt
  if (r.legAng > 0.56) { r.legAng = 0.56; r.legVel *= -0.35 }
  else if (r.legAng < -0.56) { r.legAng = -0.56; r.legVel *= -0.35 }

  return false
}

// Advance all live ragdolling units & dead ragdoll bodies once per simulation tick
function tickRagdolls(dt) {
  // 1. Live surviving units currently launched airborne / skidding / getting back up
  for (let i = 0; i < units.length; i++) {
    const u = units[i]
    if (!u.ragdoll || u.h <= 0) continue
    const r = u.ragdoll
    r.terrainOff = typeof terrainOffset === 'function' ? terrainOffset(u) : 0
    const done = stepRagdollPhysics(r, dt, true)
    u.x = r.x; u.y = r.y
    u.moving = false
    if (done) {
      u.ragdoll = null
      u.stun = Math.min(u.stun || 0, 0.08)
    } else {
      // Keep AI/combat suspended until cleanly back on feet
      u.stun = Math.max(u.stun || 0, 0.12)
    }
  }

  // 2. Dead ragdoll bodies tumbling, bouncing, skidding & resting on the field
  let w = 0
  for (let i = 0; i < ragdolls.length; i++) {
    const r = ragdolls[i]
    const age = t - r.start
    if (age >= r.life) continue
    if (r.phase !== 'rest') {
      stepRagdollPhysics(r, dt, false)
    } else {
      // Gently relax remaining joint spring oscillation once resting
      r.headAng += ((r.settleAngle >= 0 ? 0.16 : -0.16) - r.headAng) * Math.min(1, dt * 8)
      r.legAng += ((r.settleAngle >= 0 ? -0.24 : 0.24) - r.legAng) * Math.min(1, dt * 8)
    }
    ragdolls[w++] = r
  }
  ragdolls.length = w
}

// Draw grounded altitude-responsive shadow directly beneath a ragdoll at z=0!
function drawRagdollShadow(ctx, r, alphaMul = 1) {
  const w = D[r.k][1]
  const groundY = r.y + (r.terrainOff || 0) + w * 0.14
  const hScale = 1 / (1 + Math.max(0, r.z) * 0.009)
  const shAlpha = (0.32 * hScale) * alphaMul
  if (shAlpha <= 0.01) return
  ctx.save()
  ctx.translate(r.x + Math.max(0, r.z) * 0.18, groundY)
  // Stretch shadow wider when body lies horizontally on the turf!
  const flatFactor = 0.65 + 0.52 * Math.abs(Math.sin(r.angle))
  ctx.fillStyle = 'rgba(14, 18, 10, ' + shAlpha.toFixed(3) + ')'
  ctx.beginPath()
  ctx.ellipse(0, 0, Math.max(4, w * 0.44 * flatFactor * hScale), Math.max(2.5, w * 0.16 * hScale), 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

// Render an articulated 3-segment (or 2-segment cavalry) ragdoll sprite cleanly with zero tears!
function drawArticulatedRagdoll(ctx, r, alpha = 1) {
  const a = art[r.k]
  if (!a?.naturalWidth) return
  const sw = a.naturalWidth, sh = a.naturalHeight
  const w = D[r.k][1], h = w * sh / sw
  const prof = r.prof

  // Center-of-mass pivot at 48% down from head; lifts vertically by r.z!
  const cx = r.x
  const baseGroundY = r.y + h * 0.24 + (r.terrainOff || 0)
  // Subtle lift when flat so sprawled body rests neatly on turf instead of sinking below baseline
  const flatLift = Math.abs(Math.sin(r.angle)) * h * 0.26
  const cy = baseGroundY - h * 0.48 + flatLift - Math.max(0, r.z)

  // Fast airborne velocity smear ghost for visceral *LotR* mace/boulder punch!
  const spd = r.phase === 'air' ? Math.hypot(r.vx, r.vy - r.vz) : 0
  if (spd > 250 && alpha > 0.4) {
    const ghostAlpha = clamp((spd - 250) / 380, 0, 0.24) * alpha
    ctx.save()
    ctx.globalAlpha = ghostAlpha
    ctx.translate(cx - r.vx * 0.022, cy - (r.vy - r.vz) * 0.022)
    ctx.rotate(r.angle - r.omega * 0.022)
    if (r.flip) ctx.scale(-1, 1)
    ctx.drawImage(a, -w * 0.5, -h * 0.48, w, h)
    ctx.restore()
  }

  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(cx, cy)
  ctx.rotate(r.angle)
  if (r.flip) ctx.scale(-1, 1)

  // Subtle stretch along tumble flare during fast airborne cartwheels
  const flare = 1 + (r.limbFlare || 0) * 0.045
  ctx.scale(flare, 1 / Math.sqrt(flare))

  if (prof.style === 'cavalry') {
    // 2-segment heavy Warhorse + Rider buckle at saddle line (54%)
    const cut = prof.waistCut
    const ov = 0.055
    // Lower horse body hinged at saddle
    ctx.save()
    ctx.translate(0, (cut - 0.48) * h)
    ctx.rotate(r.legAng * 0.55)
    const sy1 = Math.floor((cut - ov) * sh), sh1 = sh - sy1
    ctx.drawImage(a, 0, sy1, sw, sh1, -w * 0.5, -ov * h, w, (1 - cut + ov) * h)
    ctx.restore()
    // Upper armored Rider whipping slightly forward/back in saddle!
    ctx.save()
    ctx.translate(0, (cut - 0.48) * h)
    ctx.rotate(r.headAng * 0.65)
    const sh0 = Math.ceil((cut + ov) * sh)
    ctx.drawImage(a, 0, 0, sw, sh0, -w * 0.5, -cut * h, w, (cut + ov) * h)
    ctx.restore()
  } else {
    // 3-segment Humanoid Articulated Ragdoll: Legs -> Torso -> Head/Helm (crisp natural overlap with ZERO seam!)
    const hc = prof.headCut     // ~0.33
    const wc = prof.waistCut    // ~0.58
    const ov = 0.036

    // 1. Lower Body / Legs + Boots hinged at waist (wc) — flails dramatically in mid-air!
    ctx.save()
    ctx.translate(0, (wc - 0.48) * h)
    ctx.rotate(r.legAng)
    const legSy = Math.floor((wc - ov) * sh)
    const legSh = sh - legSy
    ctx.drawImage(a, 0, legSy, sw, legSh, -w * 0.5, -ov * h, w, (1 - wc + ov) * h)
    ctx.restore()

    // 2. Central Armored Torso & Shoulders (primary rigid core)
    const torSy = Math.floor((hc - ov) * sh)
    const torEy = Math.ceil((wc + ov) * sh)
    const torSh = Math.max(1, torEy - torSy)
    ctx.drawImage(a, 0, torSy, sw, torSh, -w * 0.5, (hc - ov - 0.48) * h, w, (wc - hc + 2 * ov) * h)

    // 3. Head / Helmet + Upper Crest hinged at neck (hc) — snaps back on impact & flops on bounce!
    ctx.save()
    ctx.translate(0, (hc - 0.48) * h)
    ctx.rotate(r.headAng)
    const headSh = Math.ceil((hc + ov) * sh)
    ctx.drawImage(a, 0, 0, sw, headSh, -w * 0.5, -hc * h, w, (hc + ov) * h)
    ctx.restore()
  }
  ctx.restore()
}

// Render ALL dead ragdoll ground shadows + grounded/skidding/resting bodies (UNDER standing troops!)
function drawRagdollsGround() {
  if (!ragdolls.length) return
  const vr = typeof viewRect !== 'undefined' ? viewRect : null
  c.save()
  for (let i = 0; i < ragdolls.length; i++) {
    const r = ragdolls[i]
    if (vr && (r.x < vr.x0 - 180 || r.x > vr.x1 + 180 || r.y < vr.y0 - 220 || r.y > vr.y1 + 180)) continue
    const age = t - r.start
    const fade = age > r.life - 1.2 ? clamp((r.life - age) / 1.2, 0, 1) : 1
    // Always paint ground shadow on the turf layer UNDER standing troops (even when flying high overhead!)
    drawRagdollShadow(c, r, fade * (r.z < 10 ? 0.85 : 1.0))
    if (r.z < 10) drawArticulatedRagdoll(c, r, fade * 0.90)
  }
  c.restore()
}

// Render high-flying airborne dead ragdolls (drawn ABOVE ground squads so flying soldiers soar over heads!)
function drawRagdollsAir() {
  if (!ragdolls.length) return
  const vr = typeof viewRect !== 'undefined' ? viewRect : null
  c.save()
  for (let i = 0; i < ragdolls.length; i++) {
    const r = ragdolls[i]
    if (r.z < 10) continue
    if (vr && (r.x < vr.x0 - 180 || r.x > vr.x1 + 180 || r.y < vr.y0 - 220 || r.y > vr.y1 + 180)) continue
    const age = t - r.start
    const fade = age > r.life - 1.2 ? clamp((r.life - age) / 1.2, 0, 1) : 1
    drawArticulatedRagdoll(c, r, fade)
  }
  c.restore()
}
