// Distance-driven sprite poses shared by the battlefield, command cards and portrait.
const motionMem = new WeakMap()
const footStride = new Map([
  [16,33], [17,26], [18,32], [19,31], [22,33], [23,31], [24,32],
  [25,31], [26,30], [31,31], [32,29], [33,31], [34,35], [39,38], [41,44]
])

function movementWeight(u, simT) {
  const target = u.moving ? 1 : 0
  let state = motionMem.get(u)
  if (!state) {
    state = { walk: target, lastT: simT }
    motionMem.set(u, state)
  }
  const dt = Math.max(0, simT - state.lastT)
  state.walk += (target - state.walk) * (1 - Math.exp(-dt * 14))
  state.lastT = simT
  return state.walk
}

// An impulse reaches full extension quickly, then the weight settles back more slowly.
function actionImpulse(age, extension, recovery) {
  if (age < 0 || age >= recovery) return 0
  if (age < extension) return Math.sin(age / extension * Math.PI * .5)
  const q = (age - extension) / (recovery - extension)
  return 1 - q * q * (3 - 2 * q)
}

function drawHitFlashSprite(ctx, a, x, y, w, h, flash) {
  if (flash <= .45) return
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = 0.34 * Math.min(1, flash)
  paintSprite(ctx, a, x, y, w, h)
  ctx.restore()
}

const motionSheets = new Map()
function motionArt(k) {
  if (!motionSheets.has(k)) motionSheets.set(k, img('motion_' + k + '.webp'))
  return motionSheets.get(k)
}

// The first 24 cells form a gait loop. Infantry sheets add 12 tool or combat poses.
function paintMotionFrame(ctx, k, phase, x, y, w, h, action = false, silhouette = false) {
  let sheet = motionArt(k)
  if (!sheet?.naturalWidth) {
    if (!silhouette) paintSprite(ctx, k === 'eagle' ? eagleArt : art[k], x, y, w, h)
    return
  }
  const combat = weaponCycles.has(k)
  const frame = action ? 24 + Math.round(clamp(phase, 0, 1) * (combat ? 23 : 11)) : Math.floor((phase - Math.floor(phase)) * 24)
  if (silhouette) sheet = flightShadowSheet(k, sheet)
  const sw = sheet.width / 6, sh = sheet.height / (combat ? 8 : footStride.has(k) ? 6 : 4)
  const pad = k === 30 || k === 'eagle' || footStride.has(k) ? .30 : .125
  const padX = combat ? .65 : pad
  ctx.drawImage(sheet, frame % 6 * sw, Math.floor(frame / 6) * sh, sw, sh,
    x - w * padX, y - h * pad, w * (1 + 2 * padX), h * (1 + 2 * pad))
}

const flightShadows = new Map()
function flightShadowSheet(k, sheet) {
  if (flightShadows.has(k)) return flightShadows.get(k)
  const shadow = document.createElement('canvas')
  shadow.width = 6 * Math.ceil(sheet.width / 12)
  shadow.height = 4 * Math.ceil(sheet.height / 8)
  const ctx = shadow.getContext('2d')
  ctx.drawImage(sheet, 0, 0, shadow.width, shadow.height)
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = '#151c12'
  ctx.fillRect(0, 0, shadow.width, shadow.height)
  flightShadows.set(k, shadow)
  return shadow
}

function paintGroundGait(ctx, k, source, walk, phase, w, h) {
  if (walk < .001) return paintSprite(ctx, source, -w / 2, -h, w, h)
  if (walk > .999) return paintMotionFrame(ctx, k, phase, -w / 2, -h, w, h)
  const alpha = ctx.globalAlpha
  ctx.globalAlpha = alpha * (1 - walk)
  paintSprite(ctx, source, -w / 2, -h, w, h)
  ctx.globalAlpha = alpha * walk
  paintMotionFrame(ctx, k, phase, -w / 2, -h, w, h)
  ctx.globalAlpha = alpha
}

const sauronPoses = [art[39], img('sauron_lift.webp'), img('sauron_strike.webp'), img('sauron_follow.webp')]
const sauronStartSheet = img('sauron_start.webp'), sauronStopSheet = img('sauron_stop.webp')
const balrogWhipSheet = img('balrog_whip.webp')
const catapultFireSheet = img('catapult_fire.webp')

function paintSauronTransition(ctx, sheet, u, x, y, w, h) {
  if (!sheet?.naturalWidth) return false
  const frame = Math.round(clamp(u, 0, 1) * 11)
  const sw = sheet.width / 6, sh = sheet.height / 2
  const padX = .65, pad = .30
  ctx.drawImage(sheet, (frame % 6) * sw, Math.floor(frame / 6) * sh, sw, sh,
    x - w * padX, y - h * pad, w * (1 + 2 * padX), h * (1 + 2 * pad))
  return true
}

// Crisp, weighty heavy-armored locomotion state machine for Sauron:
//   idle -> start (0.28s) -> walk (ground-locked 24f) -> brief step-plant -> stop (0.24s) -> idle
function stepSauronLocomotion(u, simT, swinging) {
  let st = motionMem.get(u)
  if (!st || !st.sauronLoco) {
    st = {
      sauronLoco: true,
      mode: u.moving ? 'walk' : 'idle',
      p: 0,
      phase: 0,
      gaitOff: 0,
      settleDir: 1,
      lastT: simT
    }
    motionMem.set(u, st)
  }
  if (simT < st.lastT) st.lastT = simT
  const dt = clamp(simT - st.lastT, 0, .10)
  st.lastT = simT
  if (swinging) {
    st.mode = 'idle'; st.p = 0; st.phase = 0
    return st
  }
  const stridePh = (u.stride || 0) / 38
  if (st.mode === 'idle') {
    if (u.moving) { st.mode = 'start'; st.p = 0 }
  } else if (st.mode === 'start') {
    if (u.moving) {
      st.p += dt / .28
      if (st.p >= 1) {
        st.mode = 'walk'
        st.gaitOff = .50 - stridePh
        st.phase = .50
        st.p = 0
      }
    } else if (st.p < .38) {
      // Barely leaned forward before stopping: briskly rock back to upright idle
      st.p -= dt / .18
      if (st.p <= 0) { st.mode = 'idle'; st.p = 0 }
    } else {
      // Already mid-first-stride: briskly finish placing foot and settle cleanly
      st.p += dt / .22
      if (st.p >= 1) { st.mode = 'settle'; st.phase = .50; st.settleDir = 1; st.p = 0 }
    }
  } else if (st.mode === 'walk') {
    st.phase = ((stridePh + st.gaitOff) % 1 + 1) % 1
    if (!u.moving) {
      if (st.phase <= .18) {
        // Front/far foot is already planted forward & back foot behind -> enter stop directly at matching pose!
        st.mode = 'stop'
        st.p = clamp(st.phase * 1.35, 0, .24)
      } else if (st.phase <= .36) {
        // Back foot just started peeling off -> cancel lift briskly back into planted stance!
        st.mode = 'settle'
        st.settleDir = -1
      } else {
        // Committed mid-step -> briskly finish bringing front foot down into stop!
        st.mode = 'settle'
        st.settleDir = 1
      }
    }
  } else if (st.mode === 'settle') {
    if (u.moving) {
      st.gaitOff = st.phase - stridePh
      st.mode = 'walk'
    } else if (st.settleDir < 0) {
      st.phase -= dt * 2.5
      if (st.phase <= .14) { st.mode = 'stop'; st.phase = 0; st.p = .18 }
    } else {
      st.phase += dt * 2.85
      if (st.phase >= 1) { st.mode = 'stop'; st.phase = 0; st.p = 0 }
    }
  } else if (st.mode === 'stop') {
    if (u.moving) {
      if (st.p < .45) {
        st.gaitOff = 0 - stridePh
        st.phase = 0
        st.mode = 'walk'
      } else {
        st.mode = 'start'
        st.p = clamp((1 - st.p) * .35, 0, .20)
      }
    } else {
      st.p += dt / .24
      if (st.p >= 1) { st.mode = 'idle'; st.p = 0 }
    }
  }
  return st
}

function drawMobile(ctx, u, x, y, w, h, simT) {
  const k = u.k, a = art[k]
  if (!a?.naturalWidth) return
  const cx = x + w / 2, baseY = y + h
  const flip = u.enemy ? Math.cos(u.facing) > 0 : Math.cos(u.facing) < 0
  const moving = !!u.moving
  const phase = (u.stride || 0) * .16 + u.id * 1.13
  const swingAge = simT - (u.swingTime ?? -10)
  const swingF = (swingAge >= 0 && swingAge < .42) ? Math.sin((swingAge / .42) * Math.PI) : 0

  ctx.save()
  ctx.translate(cx, baseY)
  if (flip) ctx.scale(-1, 1)

  if (k === 39) {
    const pose = u.weaponPose
    const beat = pose ? (simT - pose.start) / pose.duration : -1
    const swinging = beat >= 0 && beat < 1
    const loco = stepSauronLocomotion(u, simT, swinging)
    const hasMotion = !!motionArt(39)?.naturalWidth
    // Keep Sauron completely rigid (zero vertical scale squishing!)
    const drawSauron = () => {
      if (hasMotion) {
        if (swinging) paintMotionFrame(ctx, 39, beat, -w / 2, -h, w, h, true)
        else if (loco.mode === 'start' && paintSauronTransition(ctx, sauronStartSheet, loco.p, -w / 2, -h, w, h)) return
        else if (loco.mode === 'stop' && paintSauronTransition(ctx, sauronStopSheet, loco.p, -w / 2, -h, w, h)) return
        else if (loco.mode === 'walk' || loco.mode === 'settle') paintMotionFrame(ctx, 39, loco.phase, -w / 2, -h, w, h)
        else paintSprite(ctx, a, -w / 2, -h, w, h)
      } else {
        const frame = beat < .12 || beat >= 1 ? 0 : beat < .56 ? 1 : beat < .72 ? 2 : 3
        const armor = sauronPoses[frame].naturalWidth ? sauronPoses[frame] : a
        paintSprite(ctx, armor, -w / 2, -h, w, h)
      }
    }
    drawSauron()
    if (u.flash > .45) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= .34 * Math.min(1, u.flash)
      drawSauron(); ctx.restore()
    }
    // Subtle blazing golden glint on the One Ring worn on Sauron's clawed left gauntlet!
    if (typeof drawCachedGlow === 'function') {
      const rp = .72 + .28 * Math.sin(simT * 5.2 + u.id)
      let ringOffX = 0
      if (swinging) ringOffX = -w * .02 * Math.sin(beat * Math.PI)
      else if (loco.mode === 'walk' || loco.mode === 'settle') ringOffX = -w * .022 * Math.cos(loco.phase * Math.PI * 2 - .25)
      else if (loco.mode === 'start') ringOffX = w * .021 * Math.sin(loco.p * Math.PI * .5)
      else if (loco.mode === 'stop') ringOffX = -w * .021 * (1 - loco.p) * (1 - loco.p)
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = .78 * rp
      drawCachedGlow(ctx, w * .33 + ringOffX, -h * .43, (5.8 + 1.5 * rp) * (w / 92), '#ff9c28', '#fff4b8')
      ctx.restore()
    }
    ctx.restore(); return
  }
  if (k === 41) {
    // BALROG (Flame of Udûn): rigid articulated digitigrade stride + beating shadow wings + Flame Broadsword cleave + Fire Whip cast!
    const pose = u.weaponPose
    const beat = pose ? (simT - pose.start) / pose.duration : -1
    const swinging = beat >= 0 && beat < 1
    const whipAge = simT - (u.whipCastStart ?? -10)
    const whipping = whipAge >= 0 && whipAge < 1.05
    const walk = movementWeight(u, simT)
    const gait = (u.stride || 0) / 44 + u.id * .137
    const drawBalrog = () => {
      if (whipping && balrogWhipSheet.naturalWidth) {
        const wf = Math.round(clamp(whipAge / 1.05, 0, 1) * 11)
        const sw = balrogWhipSheet.width / 6, sh = balrogWhipSheet.height / 2
        ctx.drawImage(balrogWhipSheet, (wf % 6) * sw, Math.floor(wf / 6) * sh, sw, sh,
          -w * 1.15, -h * 1.30, w * 2.30, h * 1.60)
      } else if (u.emerge && u.emerge.prog < 0.72 && balrogWhipSheet.naturalWidth) {
        // Dramatic wings-flared volcanic roar pose while rising vertically out of the Fiery Chasm!
        const ef = Math.round(2 + 2.4 * Math.sin(clamp(u.emerge.prog / 0.72, 0, 1) * Math.PI))
        const sw = balrogWhipSheet.width / 6, sh = balrogWhipSheet.height / 2
        ctx.drawImage(balrogWhipSheet, (ef % 6) * sw, Math.floor(ef / 6) * sh, sw, sh,
          -w * 1.15, -h * 1.30, w * 2.30, h * 1.60)
      } else if (swinging) {
        paintMotionFrame(ctx, 41, beat, -w / 2, -h, w, h, true)
      } else {
        paintGroundGait(ctx, 41, a, walk, gait, w, h)
      }
    }
    drawBalrog()
    if (u.flash > .45) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= .34 * Math.min(1, u.flash)
      drawBalrog(); ctx.restore()
    }
    // Live flickering volcanic crown-mane fire, molten furnace chest heart & blazing broadsword ember pulse!
    if (typeof drawCachedGlow === 'function') {
      const flk = .80 + .20 * Math.sin(simT * 13 + u.id) + .10 * Math.cos(simT * 21 + u.id * 1.7)
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      // Crown mane roar
      ctx.globalAlpha = .42 * flk
      drawCachedGlow(ctx, w * .01, -h * .76, w * .26 * flk, '#ff5c10', '#fff4ba')
      // Molten chest furnace fissures
      ctx.globalAlpha = .30 * flk
      drawCachedGlow(ctx, w * .02, -h * .50, w * .18 * flk, '#ff480c', '#ffe290')
      // Blazing broadsword tip aura (when not overhead mid-cleave)
      if (!swinging && !whipping) {
        ctx.globalAlpha = .36 * flk
        drawCachedGlow(ctx, -w * .36, -h * .56, w * .22 * flk, '#ff6814', '#fff6c4')
      }
      // Blazing Fire Whip hand plasma flare during whip cast!
      if (whipping) {
        const wf = Math.sin(clamp(whipAge / 1.05, 0, 1) * Math.PI)
        ctx.globalAlpha = .82 * wf
        drawCachedGlow(ctx, w * .26, -h * .44, w * .34 * wf, '#ff5210', '#fff9d6')
      }
      ctx.restore()
    }
    ctx.restore(); return
  }
  if (footStride.has(k)) {
    const walk = movementWeight(u, simT)
    const gait = (u.stride || 0) / footStride.get(k) + u.id * .137
    const working = isEngineer(u) && !moving && (u.workSite || collecting(u))
    const hammer = (simT * 1.25 + u.id * .137) % 1
    const duration = k === 26 ? .65 : .42
    const weapon = weaponCycles.get(k)
    const normalPhase = weapon && u.weaponPose ? (simT - u.weaponPose.start) / u.weaponPose.duration : -1
    const swordsman = k === 17 || k === 23
    const clipPhase = swordsman ? swordDisplayPhase(u, simT, normalPhase) : normalPhase
    const action = working || (weapon ? clipPhase >= 0 && clipPhase < 1 : swingAge >= 0 && swingAge < duration)
    const lift = swordsman ? shieldLift(u, simT) : 0
    const guarding = swordsman && (lift > 0 || shieldIsBraced(u, simT))
    if (swordsman) ctx.translate((u.enemy ? -1 : 1) * w * swordReactionOffset(u, simT), 0)
    let step = null
    if (k === 17 && !guarding && !action) {
      const motion = motionMem.get(u)
      if (moving || motion.lastStride !== u.stride || motion.lastStepAt == null) {
        motion.lastStride = u.stride; motion.lastStepAt = simT
      }
      step = moving ? gait : Math.min(Math.ceil(gait * 2) / 2, gait + (simT - motion.lastStepAt) * 2)
    }
    // Keep idle soldiers strictly rigid (zero vertical scale squishing!)
    const drawPose = () => {
      if (guarding) paintGuardFrame(ctx, k, lift, w, h)
      else if (action) paintMotionFrame(ctx, k, working ? hammer : weapon ? clipPhase : swingAge / duration, -w/2, -h, w, h, true)
      else if (step != null) paintMotionFrame(ctx, k, step, -w / 2, -h, w, h)
      else paintGroundGait(ctx, k, a, walk, gait, w, h)
    }
    drawPose()
    if (u.flash > .45) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= .34 * u.flash
      drawPose(); ctx.restore()
    }
    if (u.shieldArrows?.length) {
      const shieldGait = k === 23 && !guarding && !action ? gait : step
      drawEmbeddedArrows(ctx, u, w, h, lift, simT, shieldGait, walk, action && !guarding ? clipPhase : -1)
    }
    if (k === 33 && !action) drawCachedGlow(ctx, w * .36, -h * .72, 13 + 2 * Math.sin(simT * 5 + u.id), '#8ee8ff', '#ffffff')
    if (working && Math.abs(hammer - .77) < .032) {
      drawCachedGlow(ctx, w * .42, -h * .62, 12, '#ffaa38', '#fff6cc')
    }
    ctx.restore(); return
  }

  // 2. Specialized Beast, Siege, Cavalry, Flying & Ringwraith Animations
  if (k === 30) {
    const flight = simT * .91 + u.id * .173
    const lift = Math.cos(flight * Math.PI * 2 - .35)
    ctx.translate(0, -h * .5 + lift * h * .022 + swingF * 6)
    ctx.rotate(Math.sin(simT * 1.75 + u.id) * .032 - swingF * .10)
    paintMotionFrame(ctx, k, flight, -w / 2, -h / 2, w, h)
    if (u.flash > .45) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= .34 * u.flash
      paintMotionFrame(ctx, k, flight, -w / 2, -h / 2, w, h)
      ctx.restore()
    }
    ctx.globalAlpha = .34 + .18 * Math.sin(simT * 9 + u.id)
    drawCachedGlow(ctx, 0, -h * .1, w * .34, '#9b4aff', '#d8a6ff')
    ctx.restore(); return
  }

  if (k === 45) {
    // MORDOR SIEGE TOWER PUSHED BY ARMORED OLOG-HAI TROLLS + ANIMATED HINGED WALL-TOP DRAWBRIDGE!
    const openFrac = clamp(u.bridgeOpen || 0, 0, 1)
    const bobY = moving && openFrac < 0.05 ? Math.sin(phase * 1.8) * 1.6 : 0
    ctx.translate(0, bobY)
    if (ctx === c && openFrac >= 0.08 && typeof siegeTowerOpenArt !== 'undefined' && siegeTowerOpenArt?.naturalWidth) {
      paintSprite(ctx, siegeTowerOpenArt, -w / 2, -h, w, h)
      drawHitFlashSprite(ctx, siegeTowerOpenArt, -w / 2, -h, w, h, u.flash)
    } else {
      paintMotionFrame(ctx, 45, (u.stride || 0) / (w * .52), -w / 2, -h, w, h)
      drawHitFlashSprite(ctx, a, -w / 2, -h, w, h, u.flash)
    }
    ctx.restore()
    // Render hinged iron-bound spiked timber drawbridge strictly on main battlefield canvas (never in HUD portrait!)
    if (ctx === c && openFrac >= 0.06 && u.dockWallTopPt) {
      drawSiegeTowerDrawbridge(ctx, u, cx, baseY + bobY, w, h, flip, openFrac)
    }
    return
  }

  if (k === 29) {
    const ramAge = simT - (u.ramAnim ?? -10)
    const ramCycle = ramAge >= 0 && ramAge < .72 ? ramAge / .72 : -1
    let ramX = 0, ramTilt = 0
    if (ramCycle >= 0) {
      ramX = 4 * actionImpulse(ramCycle, .24, .48) - 6 * actionImpulse(ramCycle - .24, .14, .76)
      ramTilt = ramX * .002
    }
    ctx.translate(ramX, moving ? Math.sin(phase * 1.9) * 1.8 : 0)
    ctx.rotate(ramTilt)
    paintMotionFrame(ctx, k, (u.stride || 0) / (w * .56), -w / 2, -h, w, h)
    drawHitFlashSprite(ctx, a, -w / 2, -h, w, h, u.flash)
    const firePulse = .78 + .22 * Math.sin(simT * 14 + u.id) + (ramCycle >= 0 ? .5 : 0)
    drawCachedGlow(ctx, -w * .34, -h * .47, w * .26 * firePulse, '#ff7b1a', '#fff7cc')
    ctx.restore(); return
  }

  if (k === 44) {
    // ARMY OF THE DEAD: 5-warrior ghostly spectral cluster — always hovering/surging with eerie emerald luminescence!
    const rate = moving ? (u.stride || 0) / 56 + simT * .35 : simT * .42
    const phaseG = rate + u.id * .193
    const hoverY = Math.sin(simT * 3.6 + u.id * 1.7) * h * .028
    const lungeX = swingF * w * .065
    ctx.translate(lungeX, hoverY)
    // Soft spectral ground mist & emerald glow beneath & behind the ghostly warband
    if (typeof drawCachedGlow === 'function') {
      const flk = .82 + .18 * Math.sin(simT * 5.2 + u.id)
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .34 * flk
      drawCachedGlow(ctx, 0, -h * .42, w * .58 * flk, '#1de888', '#c8ffea')
      ctx.restore()
    }
    ctx.globalAlpha *= .92
    paintMotionFrame(ctx, 44, phaseG, -w / 2, -h, w, h)
    if (u.flash > .35) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= .38 * u.flash
      paintMotionFrame(ctx, 44, phaseG, -w / 2, -h, w, h); ctx.restore()
    }
    ctx.restore(); return
  }

  if (k === 20 || k === 42 || k === 43 || k === 28 || k === 35 || k === 36) {
    const horse = k === 20 || k === 42 || k === 43, elephant = k === 28
    const strideLength = horse ? 54 : elephant ? 76 : 34
    const gait = (u.stride || 0) / strideLength + u.id * .137
    const walk = movementWeight(u, simT)
    const radians = gait * Math.PI * 2
    const lift = horse ? (1 - Math.cos(radians)) * .022 : (1 - Math.cos(2 * radians)) * .006
    const dir = u.enemy ? -1 : 1
    ctx.translate(dir * swingF * w * .035, -walk * h * lift)
    ctx.rotate(walk * Math.sin(radians) * (horse ? .024 : .009) - dir * swingF * .035)
    const paintPose = () => paintGroundGait(ctx, k, a, walk, gait, w, h)
    paintPose()
    if (u.flash > .45) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= .34 * u.flash
      paintPose(); ctx.restore()
    }
    if (horse && u.chargeReady && moving) {
      const gx = k === 42 ? w * .12 : k === 43 ? w * .34 : w * .36
      const gy = k === 42 ? -h * .88 : k === 43 ? -h * .68 : -h * .42
      drawCachedGlow(ctx, gx, gy, 11, k === 43 ? '#d8f4ff' : '#ffce52', '#fff7cc')
    }
    if (k === 36) drawCachedGlow(ctx, -w * .082, -h * .909, 17 + 3 * Math.sin(simT * 4 + u.id), '#fff0b2', '#ffffff')
    if (k === 35) drawCachedGlow(ctx, -w * .36, -h * .68, 17 + 3 * Math.sin(simT * 7 + u.id), '#ff731e', '#fff9d6')
    ctx.restore(); return
  }

  if (k === 46) {
    // MORDOR SIEGE CATAPULT: spinning iron-rimmed wheels + pushing Orc crew + violent throwing-arm launch & winch reload!
    const fireAge = simT - (u.catapultFireStart ?? -10)
    const fireDur = 1.15
    const firing = fireAge >= 0 && fireAge < fireDur && catapultFireSheet?.naturalWidth
    const bobY = !firing && moving ? Math.sin(phase * 1.9) * 1.1 : 0
    ctx.translate(0, bobY)
    const drawCat = () => {
      if (firing) {
        const cf = Math.round(clamp(fireAge / fireDur, 0, 1) * 11)
        const sw = catapultFireSheet.width / 6, sh = catapultFireSheet.height / 2
        const pad = 0.28
        ctx.drawImage(catapultFireSheet, (cf % 6) * sw, Math.floor(cf / 6) * sh, sw, sh,
          -w * (0.5 + pad), -h * (1 + pad), w * (1 + 2 * pad), h * (1 + 2 * pad))
      } else {
        paintMotionFrame(ctx, 46, (u.stride || 0) / (w * .54), -w / 2, -h, w, h)
      }
    }
    drawCat()
    if (u.flash > .45) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= .34 * Math.min(1, u.flash)
      drawCat(); ctx.restore()
    }
    if (typeof drawCachedGlow === 'function') {
      const flk = .80 + .20 * Math.sin(simT * 14 + u.id)
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      if (firing && fireAge >= 0.14 && fireAge <= 0.42) {
        // Dramatic flaming boulder release burst right over the padded front crossbeam!
        const bf = Math.sin(clamp((fireAge - 0.14) / 0.28, 0, 1) * Math.PI)
        ctx.globalAlpha = .72 * bf
        drawCachedGlow(ctx, -w * .14, -h * .92, w * .28 * bf, '#ff6a14', '#fff6c4')
      } else if (!firing || fireAge > 0.82) {
        // Glowing molten pitch boulder simmering inside the cocked iron cage cup at upper-right!
        ctx.globalAlpha = .48 * flk
        drawCachedGlow(ctx, w * .28, -h * .88, w * .20 * flk, '#ff5e12', '#ffe8a4')
      }
      ctx.restore()
    }
    ctx.restore(); return
  }

  if (k === 21 || k === 27) {
    ctx.translate(actionImpulse(swingAge, .035, .42) * (u.enemy ? 4 : -4), moving ? Math.sin(phase * 2.1) * .65 : 0)
    paintMotionFrame(ctx, k, (u.stride || 0) / (w * .56), -w / 2, -h, w, h)
    drawHitFlashSprite(ctx, a, -w / 2, -h, w, h, u.flash)
    ctx.restore(); return
  }

  paintSprite(ctx, a, -w / 2, -h, w, h)
  ctx.restore()
}

const portraitCanvas = $('portrait')
const reducedIconMotion = matchMedia('(prefers-reduced-motion: reduce)')
let previewCard = null
let portraitSource = null

function renderUnitIcon(canvas, u, source) {
  if (!source?.naturalWidth) return
  const ctx = canvas.getContext('2d')
  const k = u?.k
  const extent = k === 30 || k === 'eagle' ? .73 : .90
  const fit = extent * Math.min(canvas.width / source.naturalWidth, canvas.height / source.naturalHeight)
  const w = fit * source.naturalWidth, h = fit * source.naturalHeight
  const x = (canvas.width - w) / 2, y = (canvas.height - h) / 2
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  if (!u || reducedIconMotion.matches) {
    ctx.drawImage(source, x, y, w, h)
  } else if (k === 'eagle') {
    paintMotionFrame(ctx, k, t * .82, x, y, w, h)
  } else {
    // Draw in world units so glows and tool movement keep their in-game proportions.
    const scale = w / D[k][1], previousScale = _paintScale
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale)
    _paintScale = scale
    drawMobile(ctx, u, 0, 0, w / scale, h / scale, t)
    _paintScale = previousScale
    ctx.restore()
  }
}

function drawUnitIcons() {
  if (typeof drawTradePreviews === 'function') drawTradePreviews()
  const unit = sel[0]
  if (unit && portraitCanvas.offsetWidth) {
    const source = art[unit.k]
    const animate = D[unit.k][3] && !reducedIconMotion.matches
    if (source.naturalWidth && (animate || portraitSource !== source)) {
      renderUnitIcon(portraitCanvas, animate ? unit : null, source)
      portraitSource = animate ? null : source
    }
  }
  if (!previewCard) return
  if (!previewCard.canvas.isConnected) { previewCard = null; return }
  const {canvas, sample, source} = previewCard
  const weapon = weaponCycles.get(sample.k)
  if (weapon) {
    const elapsed = (t - previewCard.start) % 2.8
    sample.moving = elapsed < 1.3
    sample.stride = Math.min(elapsed, 1.3) * D[sample.k][3]
    sample.weaponPose = elapsed >= 1.3 ? { start: t - elapsed + 1.3, duration: weapon.duration } : null
  } else sample.stride = t * (D[sample.k]?.[3] || 60)
  renderUnitIcon(canvas, sample, source)
}

// Only the card under the pointer or keyboard focus runs a preview.
function bindUnitPreview(button) {
  const icon = button.querySelector('img[data-unit]')
  if (!icon) return
  const k = icon.dataset.unit === 'eagle' ? 'eagle' : Number(icon.dataset.unit)
  if (k !== 'eagle' && !D[k]?.[3]) return
  const source = k === 'eagle' ? eagleArt : art[k]
  function show() {
    if (reducedIconMotion.matches || !source.naturalWidth || previewCard?.button === button) return
    previewCard?.hide()
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, icon.clientWidth) * 2
    canvas.height = Math.max(1, icon.clientHeight) * 2
    canvas.setAttribute('aria-hidden', 'true')
    icon.replaceWith(canvas)
    const enemy = MORDOR_TYPES.has(k)
    const sample = { k, id: 1, enemy, facing: enemy ? Math.PI : 0, moving: true, stride: 0, flash: 0 }
    previewCard = { button, canvas, source, sample, start: t, hide() { canvas.replaceWith(icon); previewCard = null } }
    drawUnitIcons()
  }
  function leave() {
    if (previewCard?.button === button && !button.matches(':hover, :focus-visible')) previewCard.hide()
  }
  button.addEventListener('pointerenter', show)
  button.addEventListener('focus', show)
  button.addEventListener('pointerleave', leave)
  button.addEventListener('blur', leave)
}

// World-space hinged spiked charred-oak drawbridge & pulley ropes lowering onto Minas Tirith outer walls!
function drawSiegeTowerDrawbridge(ctx, u, cx, baseY, w, h, flip, openFrac) {
  const sgn = flip ? -1 : 1
  const hx = cx + sgn * (-0.285 * w)
  const hy = baseY - 0.645 * h
  const g1x = cx + sgn * (-0.435 * w), g1y = baseY - 0.922 * h
  const g2x = cx + sgn * (-0.258 * w), g2y = baseY - 0.868 * h

  const lx = u.dockWallTopPt.x
  const ly = u.dockWallTopPt.y - 110
  // Smooth gravity-weighted hinge swing (0 = upright against tower front, 1 = slammed flat onto outer wall deck!)
  const e = clamp(openFrac * openFrac * (2.2 - 1.2 * openFrac), 0, 1)
  const liftZ = Math.sin(e * Math.PI * 0.5)
  const upZ = Math.cos(e * Math.PI * 0.5)
  const tx = hx + (lx - hx) * liftZ
  const ty = hy + (ly - hy) * liftZ - upZ * 56

  const dx = tx - hx, dy = ty - hy
  const len = Math.max(12, Math.hypot(dx, dy))
  const ux = dx / len, uy = dy / len
  // Bridge half-width perpendicular to drawbridge direction (matches wide tower doorway & 2-abreast Orc rush!)
  const px = -uy * 19.5, py = ux * 19.5
  const hL = [hx - px, hy - py], hR = [hx + px, hy + py]
  const tL = [tx - px, ty - py], tR = [tx + px, ty + py]

  ctx.save()
  // 1. Soft dark shadow thrown onto the white marble wall & flagstones underneath the lowered drawbridge!
  if (e > 0.35) {
    ctx.fillStyle = `rgba(18, 20, 22, ${0.34 * ((e - 0.35) / 0.65)})`
    ctx.beginPath()
    ctx.moveTo(hL[0] + 4, hL[1] + 9)
    ctx.lineTo(hR[0] + 4, hR[1] + 9)
    ctx.lineTo(tR[0] + 5, tR[1] + 10)
    ctx.lineTo(tL[0] + 5, tL[1] + 10)
    ctx.closePath(); ctx.fill()
  }

  // 2. Heavy dark-charred oak drawbridge deck (5 weathered timber planks with bevel edges!)
  const grad = ctx.createLinearGradient(hx, hy, tx, ty)
  grad.addColorStop(0, '#3a2d24')
  grad.addColorStop(0.55, '#4b3b2f')
  grad.addColorStop(1, '#31261e')
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.moveTo(hL[0], hL[1]); ctx.lineTo(hR[0], hR[1]); ctx.lineTo(tR[0], tR[1]); ctx.lineTo(tL[0], tL[1])
  ctx.closePath(); ctx.fill()

  // Dark underside thickness lip for crisp 3D slab volume
  ctx.fillStyle = '#1e1713'
  ctx.beginPath()
  ctx.moveTo(hL[0], hL[1]); ctx.lineTo(tL[0], tL[1]); ctx.lineTo(tL[0], tL[1] + 4.5); ctx.lineTo(hL[0], hL[1] + 4.5)
  ctx.closePath(); ctx.fill()
  ctx.beginPath()
  ctx.moveTo(hR[0], hR[1]); ctx.lineTo(tR[0], tR[1]); ctx.lineTo(tR[0], tR[1] + 4.5); ctx.lineTo(hR[0], hR[1] + 4.5)
  ctx.closePath(); ctx.fill()

  // Longitudinal charred timber plank seams
  ctx.strokeStyle = '#1c1511'; ctx.lineWidth = 1.2
  for (let p = 1; p < 5; p++) {
    const f = p / 5
    ctx.beginPath()
    ctx.moveTo(hL[0] + (hR[0] - hL[0]) * f, hL[1] + (hR[1] - hL[1]) * f)
    ctx.lineTo(tL[0] + (tR[0] - tL[0]) * f, tL[1] + (tR[1] - tL[1]) * f)
    ctx.stroke()
  }

  // 3. Heavy forged black-iron cross-straps + steel stud rivets + iron perimeter framing!
  ctx.strokeStyle = '#252930'; ctx.lineWidth = 3.2
  for (const sf of [0.16, 0.52, 0.86]) {
    const ax = hL[0] + (tL[0] - hL[0]) * sf, ay = hL[1] + (tL[1] - hL[1]) * sf
    const bx = hR[0] + (tR[0] - hR[0]) * sf, by = hR[1] + (tR[1] - hR[1]) * sf
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke()
    ctx.fillStyle = '#9aa3ad'
    for (let r = 0.14; r <= 0.88; r += 0.24) {
      ctx.beginPath(); ctx.arc(ax + (bx - ax) * r, ay + (by - ay) * r, 1.35, 0, Math.PI * 2); ctx.fill()
    }
  }
  ctx.strokeStyle = '#1c2026'; ctx.lineWidth = 2.0
  ctx.beginPath()
  ctx.moveTo(hL[0], hL[1]); ctx.lineTo(hR[0], hR[1]); ctx.lineTo(tR[0], tR[1]); ctx.lineTo(tL[0], tL[1])
  ctx.closePath(); ctx.stroke()

  // 4. Wicked forged black-iron grappling spikes biting into the Minas Tirith battlements at the tip!
  ctx.fillStyle = '#2c3138'; ctx.strokeStyle = '#8b949e'; ctx.lineWidth = 0.7
  for (let s = 0; s < 5; s++) {
    const f = 0.10 + 0.80 * (s / 4)
    const sx = tL[0] + (tR[0] - tL[0]) * f, sy = tL[1] + (tR[1] - tL[1]) * f
    ctx.beginPath()
    ctx.moveTo(sx - px * 0.10, sy - py * 0.10)
    ctx.lineTo(sx + px * 0.10, sy + py * 0.10)
    ctx.lineTo(sx + ux * 8.5, sy + uy * 8.5 + (e > 0.7 ? 2.5 : 0))
    ctx.closePath(); ctx.fill(); ctx.stroke()
  }

  // 5. Twin taut weathered hemp pulley haul-ropes running from the Siege Tower crane gallows to the drawbridge!
  const aL = [hL[0] + (tL[0] - hL[0]) * 0.78, hL[1] + (tL[1] - hL[1]) * 0.78]
  const aR = [hR[0] + (tR[0] - hR[0]) * 0.78, hR[1] + (tR[1] - hR[1]) * 0.78]
  // Pair left/right gallows cleanly without crossing
  const dDirect = Math.hypot(g1x - aL[0], g1y - aL[1]) + Math.hypot(g2x - aR[0], g2y - aR[1])
  const dCross  = Math.hypot(g1x - aR[0], g1y - aR[1]) + Math.hypot(g2x - aL[0], g2y - aL[1])
  const pairs = dDirect <= dCross ? [[g1x, g1y, aL[0], aL[1]], [g2x, g2y, aR[0], aR[1]]] : [[g1x, g1y, aR[0], aR[1]], [g2x, g2y, aL[0], aL[1]]]
  ctx.strokeStyle = '#9c8664'; ctx.lineWidth = 1.6
  for (const [x0, y0, x1, y1] of pairs) {
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke()
  }
  ctx.restore()
}
