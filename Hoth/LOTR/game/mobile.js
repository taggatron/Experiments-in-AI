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
    if (!silhouette) paintSprite(ctx, k === 'eagle' ? eagleArt : k === 'crow' ? crowArt : k === 'orc_fellbeast' ? orcFellbeastArt : art[k], x, y, w, h)
    return
  }
  const combat = weaponCycles.has(k) && k !== 26 && k !== 29
  const frame = action ? 24 + Math.round(clamp(phase, 0, 1) * (combat ? 23 : 11)) : Math.floor((phase - Math.floor(phase)) * 24)
  if (silhouette) sheet = flightShadowSheet(k, sheet)
  const sw = sheet.width / 6, sh = sheet.height / (combat ? 8 : footStride.has(k) ? 6 : 4)
  const pad = k === 30 || k === 'orc_fellbeast' || k === 'crow' || k === '35_fly' || k === 'eagle' || footStride.has(k) ? .30 : (k === '35_grounded' || k === '35_grounded_headless' || k === 36) ? .14 : .125
  const padX = combat ? .65 : pad
  ctx.drawImage(sheet, frame % 6 * sw, Math.floor(frame / 6) * sh, sw, sh,
    x - w * padX, y - h * pad, w * (1 + 2 * padX), h * (1 + 2 * pad))
}

const flightShadows = new Map()
function flightShadowSheet(k, sheet) {
  if (flightShadows.has(k)) return flightShadows.get(k)
  const mob = typeof isMobilePerf === 'function' && isMobilePerf()
  const shadow = document.createElement('canvas')
  shadow.width = 6 * Math.ceil(sheet.width / (mob ? 24 : 12))
  shadow.height = 4 * Math.ceil(sheet.height / (mob ? 16 : 8))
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
  if (walk > .999 || (typeof isMobilePerf === 'function' && isMobilePerf() && typeof units !== 'undefined' && units.length > 90)) {
    return walk >= .35 ? paintMotionFrame(ctx, k, phase, -w / 2, -h, w, h) : paintSprite(ctx, source, -w / 2, -h, w, h)
  }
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
const mumakChargeSheet = img('mumakil_charge.webp')
const trollVarArt = [null, img('26_v1.webp'), img('26_v2.webp')]
const trollWalkSheets = [null, img('troll_walk_1.webp'), img('troll_walk_2.webp')]
const trollSwingSheets = [img('troll_swing_0.webp'), img('troll_swing_1.webp'), img('troll_swing_2.webp')]
const grondRamSW = img('grond_ram.webp')
const grondRamW  = img('grond_ram_w.webp')
const grondAssets = {
  w:  { img: img('29_w.webp'),  aspect: 440 / 330, wMul: 1.24, glow: [-0.36, -0.56, 0.20] },
  sw: { img: null,              aspect: 439 / 451, wMul: 1.00, glow: [-0.34, -0.47, 0.22] },
  s:  { img: img('29_s.webp'),  aspect: 366 / 440, wMul: 0.90, glow: [ 0.00, -0.40, 0.22] },
  nw: { img: img('29_nw.webp'), aspect: 429 / 440, wMul: 0.96, glow: [-0.38, -0.68, 0.16] },
  n:  { img: img('29_n.webp'),  aspect: 357 / 440, wMul: 0.92, glow: [ 0.00, -0.58, 0.00] }
}
function grondView(ang) {
  let a = Number.isFinite(ang) ? ang : 2.75
  const idx = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8
  const oct = BALLISTA_OCTANTS[idx]
  if (oct === 'e')  return { oct, flip: true,  useBase: false, ...grondAssets.w }
  if (oct === 'ne') return { oct, flip: true,  useBase: false, ...grondAssets.nw }
  if (oct === 'se') return { oct, flip: true,  useBase: true,  ...grondAssets.sw, img: art[29] }
  if (oct === 'sw') return { oct, flip: false, useBase: true,  ...grondAssets.sw, img: art[29] }
  return { oct, flip: false, useBase: false, ...grondAssets[oct] }
}

// Multi-angle Mordor Siege Tower directional sprite bank (SW/W/NW/N + horizontal mirror = full 8-way 90° wall assault!)
const ballistaAssets = {
  21: {
    e:  { img: img('21_e.webp'),  aspect: 400 / 316, wMul: 1.08 },
    se: { img: null,              aspect: 400 / 380, wMul: 1.00 },
    s:  { img: img('21_s.webp'),  aspect: 400 / 354, wMul: 1.03 },
    ne: { img: img('21_ne.webp'), aspect: 400 / 350, wMul: 1.04 },
    n:  { img: img('21_n.webp'),  aspect: 400 / 367, wMul: 1.02 }
  },
  27: {
    w:  { img: img('27_w.webp'),  aspect: 400 / 278, wMul: 1.12 },
    sw: { img: null,              aspect: 400 / 345, wMul: 1.00 },
    s:  { img: img('27_s.webp'),  aspect: 400 / 286, wMul: 1.08 },
    nw: { img: img('27_nw.webp'), aspect: 400 / 364, wMul: 1.02 },
    n:  { img: img('27_n.webp'),  aspect: 400 / 373, wMul: 0.98 }
  }
}

const BALLISTA_OCTANTS = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne']
function ballistaView(k, ang) {
  const defAng = k === 21 ? 0.42 : 2.75
  let a = Number.isFinite(ang) ? ang : defAng
  const idx = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8
  const oct = BALLISTA_OCTANTS[idx]
  if (k === 21) {
    if (oct === 'w')  return { oct, flip: true,  useBase: false, ...ballistaAssets[21].e }
    if (oct === 'nw') return { oct, flip: true,  useBase: false, ...ballistaAssets[21].ne }
    if (oct === 'sw') return { oct, flip: true,  useBase: true,  ...ballistaAssets[21].se, img: art[21] }
    if (oct === 'se') return { oct, flip: false, useBase: true,  ...ballistaAssets[21].se, img: art[21] }
    return { oct, flip: false, useBase: false, ...ballistaAssets[21][oct] }
  }
  if (oct === 'e')  return { oct, flip: true,  useBase: false, ...ballistaAssets[27].w }
  if (oct === 'ne') return { oct, flip: true,  useBase: false, ...ballistaAssets[27].nw }
  if (oct === 'se') return { oct, flip: true,  useBase: true,  ...ballistaAssets[27].sw, img: art[27] }
  if (oct === 'sw') return { oct, flip: false, useBase: true,  ...ballistaAssets[27].sw, img: art[27] }
  return { oct, flip: false, useBase: false, ...ballistaAssets[27][oct] }
}

const siegeTowerAssets = {
  sw: { closed: null, open: img('45_open.png'),    motionKey: '45',    aspect: 436 / 512, hMul: 1.00, yShift:  0, hingeFx: -0.312, hingeFy: 0.680, g1: [-0.440, 0.927], g2: [-0.262, 0.870] },
  w:  { closed: img('45_w.png'),  open: img('45_w_open.png'),  motionKey: '45_w',  aspect: 438 / 512, hMul: 1.00, yShift:  0, hingeFx: -0.361, hingeFy: 0.627, g1: [-0.422, 0.946], g2: [-0.420, 0.850] },
  nw: { closed: img('45_nw.png'), open: img('45_nw_open.png'), motionKey: '45_nw', aspect: 372 / 512, hMul: 1.08, yShift: 26, hingeFx: -0.270, hingeFy: 0.749, g1: [-0.438, 0.894], g2: [-0.258, 0.961] },
  n:  { closed: img('45_n.png'),  open: img('45_n_open.png'),  motionKey: '45_n',  aspect: 212 / 560, hMul: 1.24, yShift: 66, hingeFx: -0.048, hingeFy: 0.839, g1: [-0.308, 0.965], g2: [ 0.197, 0.965] }
}

function siegeTowerView(ang) {
  let a = ang || Math.PI
  while (a > Math.PI) a -= Math.PI * 2
  while (a <= -Math.PI) a += Math.PI * 2
  let dir = 'w', flip = false
  if (a > 2.85 || a < -2.72)      { dir = 'w';  flip = false }  // West (straight left, w1_e)
  else if (a >= -2.72 && a < -1.86) { dir = 'nw'; flip = false }  // North-West (up-left, w1_se)
  else if (a >= -1.86 && a <= -1.28) { dir = 'n';  flip = false }  // North (straight up, w1_s)
  else if (a > -1.28 && a < -0.42)  { dir = 'nw'; flip = true  }  // North-East (up-right, w1_sw)
  else if (a >= -0.42 && a <= 0.29) { dir = 'w';  flip = true  }  // East (straight right)
  else if (a > 0.29 && a <= 1.05)   { dir = 'sw'; flip = true  }  // South-East (down-right)
  else if (a > 2.08 && a <= 2.85)   { dir = 'sw'; flip = false }  // South-West / WSW (down-left, w1_ne)
  else                              { dir = 'sw'; flip = Math.cos(a) > 0 }
  const spec = siegeTowerAssets[dir]
  return { dir, flip, ...spec, imgClosed: dir === 'sw' ? art[45] : spec.closed }
}

// Compute exact world offset from (u.x, u.y) to the Siege Tower's upper assault doorway hinge (for flush 90° wall docking!)
function siegeTowerHingeOffset(ang) {
  const v = siegeTowerView(ang)
  const hRef = D[45][1] * (512 / 436)
  const dh = hRef * v.hMul
  const dw = dh * v.aspect
  const sgn = v.flip ? -1 : 1
  return {
    offX: sgn * (v.hingeFx * dw),
    offY: (hRef * 0.26 + v.yShift) - v.hingeFy * dh,
    v, dw, dh
  }
}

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
  const k = u.k, a = typeof unitDrawArt === 'function' ? unitDrawArt(u) : art[k]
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
    const whipping = whipAge >= 0 && whipAge < 1.38
    const walk = movementWeight(u, simT)
    const gait = (u.stride || 0) / 44 + u.id * .137
    const drawBalrog = () => {
      if (whipping && balrogWhipSheet.naturalWidth) {
        const wf = Math.round(clamp(whipAge / 1.38, 0, 1) * 11)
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
  if (k === 26) {
    // BATTLE TROLL (3 Variants: Olog-hai Hammer, Black Gate Iron Club, Hill-Troll Timber Club)
    // Dramatic 12-frame overhead club swing + [Q] Wide Swing cleave + natural weighty walk + GROND tow lean!
    const tv = u.trollVar || 0
    const walk = movementWeight(u, simT)
    const gait = (u.stride || 0) / footStride.get(26) + u.id * .137
    const widePose = u.wideSwingPose
    const widePh = widePose ? (simT - widePose.start) / widePose.dur : -1
    const wideActive = widePh >= 0 && widePh < 1
    const wPose = u.weaponPose
    const atkPh = wPose ? (simT - wPose.start) / wPose.duration : -1
    const atkActive = !wideActive && atkPh >= 0 && atkPh < 1
    const swingPh = wideActive ? widePh : atkActive ? atkPh : (swingAge >= 0 && swingAge < .78 ? swingAge / .78 : -1)
    const varArt = tv > 0 && trollVarArt[tv]?.naturalWidth ? trollVarArt[tv] : a
    const swingSheet = trollSwingSheets[tv]
    const walkSheet = tv > 0 && trollWalkSheets[tv]?.naturalWidth ? trollWalkSheets[tv] : motionArt(26)
    const towing = !!u.grondId
    if (towing) {
      // Gritty forward straining lean while hauling GROND's iron chains!
      ctx.rotate(u.enemy ? -0.085 : 0.085)
    }
    if (wideActive) {
      // Dramatic sweeping twist & slight power-cleave expansion on [Q] Wide Swing!
      const swEnv = Math.sin(widePh * Math.PI)
      ctx.translate((u.enemy ? -1 : 1) * swEnv * 8, Math.sin(widePh * Math.PI * 2) * 1.5)
      ctx.rotate((u.enemy ? -1 : 1) * Math.sin((widePh - .38) * Math.PI * 1.4) * .09 * swEnv)
    }
    const drawTroll = () => {
      if (swingPh >= 0 && swingPh < 1 && swingSheet?.naturalWidth) {
        const fi = Math.min(11, Math.round(clamp(swingPh, 0, 1) * 11))
        const sw = swingSheet.width / 6, sh = swingSheet.height / 2
        const padX = .50, padY = .42
        ctx.drawImage(swingSheet, (fi % 6) * sw, Math.floor(fi / 6) * sh, sw, sh,
          -w * (.5 + padX), -h * (1 + padY), w * (1 + 2 * padX), h * (1 + 2 * padY))
      } else if (walk > .08 && walkSheet?.naturalWidth) {
        const fi = Math.floor(((gait % 1) + 1) % 1 * 24)
        const sw = walkSheet.width / 6
        const sh = walkSheet.height / (tv === 0 ? 6 : 4)
        const pad = .30
        ctx.drawImage(walkSheet, (fi % 6) * sw, Math.floor(fi / 6) * sh, sw, sh,
          -w * (.5 + pad), -h * (1 + pad), w * (1 + 2 * pad), h * (1 + 2 * pad))
      } else {
        paintSprite(ctx, varArt, -w / 2, -h, w, h)
      }
    }
    drawTroll()
    if (wideActive && widePh > .36 && widePh < .68 && typeof drawCachedGlow === 'function') {
      const gf = Math.sin(clamp((widePh - .36) / .32, 0, 1) * Math.PI)
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .42 * gf
      drawCachedGlow(ctx, (u.enemy ? -1 : 1) * w * .38, -h * .42, w * .52 * gf, '#ff7820', '#fff4ba')
      ctx.restore()
    }
    drawHitFlashSprite(ctx, varArt, -w / 2, -h, w, h, u.flash)
    ctx.restore(); return
  }
  if (footStride.has(k)) {
    const walk = movementWeight(u, simT)
    const gait = (u.stride || 0) / footStride.get(k) + u.id * .137
    const working = isEngineer(u) && !moving && (u.workSite || collecting(u) || !!u.repairing)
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
    if (working && Math.abs(hammer - .77) < .032) {
      drawCachedGlow(ctx, w * .42, -h * .62, 12, '#ffaa38', '#fff6cc')
    }
    ctx.restore(); return
  }

  // 2. Specialized Beast, Siege, Cavalry, Flying & Ringwraith Animations
  if (typeof isMountedWitchKing === 'function' && isMountedWitchKing(u) && u.fellbeastGrounded) {
    // GROUNDED WITCH-KING ATOP HIS PERCHED FELLBEAST (full 24-frame articulated quadruped walk + idle menace!)
    const headless = !!(u.decapitating && typeof witchKingHeadlessArt !== 'undefined' && witchKingHeadlessArt.naturalWidth)
    const gArt = headless ? witchKingHeadlessArt : (typeof witchKingGroundArt !== 'undefined' && witchKingGroundArt.naturalWidth) ? witchKingGroundArt : witchKingFlyArt
    const mkG = headless ? '35_grounded_headless' : '35_grounded'
    const walk = movementWeight(u, simT)
    const gait = (u.stride || 0) / 56 + u.id * .137
    const idleCycle = (simT * 0.24 + u.id * .137) % 1
    const breath = 1 + 0.012 * (1 - walk) * Math.sin(simT * 2.6 + u.id)
    const rock = walk * Math.sin(gait * Math.PI * 2) * 0.018
    ctx.translate(0, -h * .12)
    ctx.rotate(rock)
    ctx.scale(1, breath)
    if (motionArt(mkG)?.naturalWidth) {
      if (walk > .999) {
        paintMotionFrame(ctx, mkG, gait, -w / 2, -h * .88, w, h)
      } else if (walk < .001) {
        // Gentle idle breathing / tail / cloak sway directly from the articulated rig!
        paintMotionFrame(ctx, mkG, idleCycle, -w / 2, -h * .88, w, h)
      } else {
        const a0 = ctx.globalAlpha
        ctx.globalAlpha = a0 * (1 - walk)
        paintMotionFrame(ctx, mkG, idleCycle, -w / 2, -h * .88, w, h)
        ctx.globalAlpha = a0 * walk
        paintMotionFrame(ctx, mkG, gait, -w / 2, -h * .88, w, h)
        ctx.globalAlpha = a0
      }
      if (u.flash > .45) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= .34 * u.flash
        paintMotionFrame(ctx, mkG, walk > .15 ? gait : idleCycle, -w / 2, -h * .88, w, h)
        ctx.restore()
      }
    } else {
      paintSprite(ctx, gArt, -w / 2, -h * .88, w, h)
      if (u.flash > .45) drawHitFlashSprite(ctx, gArt, -w / 2, -h * .88, w, h, u.flash)
    }
    // Eerie Minas Morgul green halo around the grounded mount + live flaming sword tip!
    const fp = .82 + .18 * Math.sin(simT * 10 + u.id)
    ctx.globalAlpha = .40 * fp
    drawCachedGlow(ctx, 0, -h * .28, w * .38, '#3de282', '#d2ffe4')
    ctx.globalAlpha = .62 * fp
    drawCachedGlow(ctx, -w * .27, -h * .46 + Math.sin(gait * Math.PI * 2) * 1.4 * walk, 17 * fp, '#ff6818', '#fff6cc')
    ctx.restore(); return
  }
  if (k === 30 || (typeof isMountedWitchKing === 'function' && isMountedWitchKing(u))) {
    const isNine = k === 30 && !!u.isNineNazgul
    const mk = k === 30 ? (isNine ? 30 : 'orc_fellbeast') : '35_fly'
    const flight = simT * (isNine ? 1.04 : .91) + u.id * .173
    const lift = Math.cos(flight * Math.PI * 2 - .35)
    ctx.translate(0, -h * .5 + lift * h * .022 + swingF * 6)
    ctx.rotate(Math.sin(simT * 1.75 + u.id) * .032 - swingF * .10)
    paintMotionFrame(ctx, mk, flight, -w / 2, -h / 2, w, h)
    if (u.flash > .45) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= .34 * u.flash
      paintMotionFrame(ctx, mk, flight, -w / 2, -h / 2, w, h)
      ctx.restore()
    }
    ctx.globalAlpha = (isNine ? .46 : .28) + .16 * Math.sin(simT * 9 + u.id)
    drawCachedGlow(ctx, 0, -h * .1, w * .34,
      mk === '35_fly' ? '#5ed4c6' : isNine ? '#48c8ba' : '#8a5a32',
      mk === '35_fly' || isNine ? '#c8fff5' : '#ffb878')
    if (mk === '35_fly') {
      // Live flickering fiery ember glow on the mounted Witch-king's raised flaming Morgul sword!
      const fp = .82 + .18 * Math.sin(simT * 11 + u.id)
      ctx.globalAlpha = .58 * fp
      drawCachedGlow(ctx, -w * .23, -h * .16, 17 * fp, '#ff6818', '#fff6cc')
    }
    ctx.restore(); return
  }

  if (k === 45) {
    // MORDOR SIEGE TOWER PUSHED BY ARMORED OLOG-HAI TROLLS: 8-WAY 90° WALL ALIGNMENT + TRUE 3D HINGED DRAWBRIDGE!
    const v = siegeTowerView(u.facing)
    const openFrac = clamp(u.bridgeOpen || 0, 0, 1)
    const bobY = moving && openFrac < 0.02 ? Math.sin(phase * 1.8) * 1.4 : 0
    const dh = h * v.hMul
    const dw = dh * v.aspect
    // Undo drawMobile's default binary horizontal flip & apply exact 8-way directional view orientation!
    if (flip) ctx.scale(-1, 1)
    ctx.translate(0, v.yShift + bobY)
    if (v.flip) ctx.scale(-1, 1)
    const closedSrc = v.imgClosed?.naturalWidth ? v.imgClosed : a
    const openSrc = v.open?.naturalWidth ? v.open : closedSrc
    const useOpen = ctx === c && openFrac >= 0.01 && v.open?.naturalWidth
    if (useOpen) {
      paintSprite(ctx, openSrc, -dw / 2, -dh, dw, dh)
      drawHitFlashSprite(ctx, openSrc, -dw / 2, -dh, dw, dh, u.flash)
    } else {
      const mSheet = motionArt(v.motionKey)
      if (mSheet?.naturalWidth) {
        paintMotionFrame(ctx, v.motionKey, (u.stride || 0) / (w * .52), -dw / 2, -dh, dw, dh)
      } else {
        paintSprite(ctx, closedSrc, -dw / 2, -dh, dw, dh)
      }
      drawHitFlashSprite(ctx, closedSrc, -dw / 2, -dh, dw, dh, u.flash)
    }
    ctx.restore()
    // Render true 3D circular-arc hinged iron-spiked timber drawbridge landing at EXACT 90.0° perpendicular to the wall!
    if (ctx === c && openFrac >= 0.01 && u.dockAngle != null) {
      drawSiegeTowerDrawbridge(ctx, u, cx, baseY + v.yShift + bobY, dw, dh, v, openFrac)
    }
    return
  }

  if (k === 29) {
    // GROND: Full 8-way 3D directional rotation + articulated sliding wolf-head ram-bash animation!
    const v = grondView(u.facing)
    const fAng = Number.isFinite(u.facing) ? u.facing : 2.75
    const wPose = u.weaponPose
    const wpPh = wPose ? (simT - wPose.start) / wPose.duration : -1
    const ramAge = simT - (u.ramAnim ?? -10)
    const ramCycle = wpPh >= 0 && wpPh < 1 ? wpPh : (ramAge >= 0 && ramAge < 1.05 ? ramAge / 1.05 : -1)
    const bashing = ramCycle >= 0 && ramCycle < 1
    const dw = w * v.wMul
    const dh = dw / v.aspect
    const src = (v.img && v.img.naturalWidth) ? v.img : a
    const ramSheet = v.useBase ? grondRamSW : (v.oct === 'w' || v.oct === 'e') ? grondRamW : null
    if (flip) ctx.scale(-1, 1)
    // World-space thrust/drawback for angles without a side-cutout sheet (NW/NE/N/S)
    let thrustX = 0, thrustY = 0
    if (bashing && (!ramSheet || !ramSheet.naturalWidth)) {
      const th = ramCycle < .38 ? -Math.sin((ramCycle / .38) * Math.PI * .5) * 9 : Math.sin(clamp((ramCycle - .38) / .24, 0, 1) * Math.PI) * 14
      thrustX = Math.cos(fAng) * th
      thrustY = Math.sin(fAng) * th * .62
    }
    ctx.translate(thrustX, thrustY + (moving && !bashing ? Math.sin(phase * 1.9) * 1.6 : 0))
    if (v.flip) ctx.scale(-1, 1)
    if (bashing && ramSheet?.naturalWidth) {
      const fi = Math.min(11, Math.round(clamp(ramCycle, 0, 1) * 11))
      const sw = ramSheet.width / 6, sh = ramSheet.height / 2
      const padX = .34, padY = .14
      ctx.drawImage(ramSheet, (fi % 6) * sw, Math.floor(fi / 6) * sh, sw, sh,
        -dw * (.5 + padX), -dh * (1 + padY), dw * (1 + 2 * padX), dh * (1 + 2 * padY))
    } else if (v.useBase && moving && !bashing) {
      paintMotionFrame(ctx, 29, (u.stride || 0) / (dw * .56), -dw / 2, -dh, dw, dh)
    } else {
      paintSprite(ctx, src, -dw / 2, -dh, dw, dh)
    }
    drawHitFlashSprite(ctx, src, -dw / 2, -dh, dw, dh, u.flash)
    // Roaring furnace jaw fire glow positioned cleanly inside GROND's wolf mouth for all 8 angles!
    const [gx, gy, gr] = v.glow
    if (gr > 0) {
      const slideShift = bashing && ramSheet ? (ramCycle < .38 ? (ramCycle / .38) * .08 : ramCycle < .62 ? -.09 : 0) : 0
      const firePulse = .78 + .22 * Math.sin(simT * 14 + u.id) + (bashing && ramCycle > .38 && ramCycle < .68 ? .75 : 0)
      drawCachedGlow(ctx, (gx + slideShift) * dw, gy * dh, dw * gr * firePulse, '#ff7b1a', '#fff7cc')
    }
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
    if (elephant && mumakChargeSheet?.naturalWidth) {
      const charging = !!u.mumakCharge
      const meleeSwingAge = simT - (u.tuskSwingStart ?? -10)
      const meleeSwinging = !charging && meleeSwingAge >= 0 && meleeSwingAge < 0.76
      if (charging || meleeSwinging) {
        const cyc = charging ? (((simT - u.mumakCharge.start) * 1.18) % 1) : clamp(meleeSwingAge / 0.76, 0, 0.999)
        const cf = Math.floor(cyc * 12) % 12
        const sw = mumakChargeSheet.width / 6, sh = mumakChargeSheet.height / 2
        const pad = 0.22
        const heave = charging ? Math.sin((simT - u.mumakCharge.start) * 14.5) * 2.2 : 0
        ctx.translate(charging ? -w * 0.04 : 0, heave)
        ctx.rotate(charging ? Math.sin((simT - u.mumakCharge.start) * 7.4) * 0.045 : 0)
        const paintCharge = () => ctx.drawImage(mumakChargeSheet, (cf % 6) * sw, Math.floor(cf / 6) * sh, sw, sh,
          -w * (0.5 + pad), -h * (1 + pad), w * (1 + 2 * pad), h * (1 + 2 * pad))
        paintCharge()
        if (u.flash > .35) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter'
          ctx.globalAlpha *= .34 * u.flash
          paintCharge(); ctx.restore()
        }
        ctx.restore(); return
      }
    }
    const strideLength = horse ? 54 : elephant ? 76 : k === 36 ? 44 : 34
    const gait = (u.stride || 0) / strideLength + u.id * .137
    const walk = movementWeight(u, simT)
    const radians = gait * Math.PI * 2
    const hasBakedGait = k === 36
    const lift = hasBakedGait ? 0 : horse ? (1 - Math.cos(radians)) * .022 : (1 - Math.cos(2 * radians)) * .006
    const dir = u.enemy ? -1 : 1
    ctx.translate(dir * swingF * w * .035, -walk * h * lift)
    ctx.rotate((hasBakedGait ? 0 : walk * Math.sin(radians) * (horse ? .024 : .009)) - dir * swingF * .035)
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
    if (k === 36) {
      // Crisp, subtle white-gold crystal shimmer pinned cleanly to Gandalf's carved white-ash staff crown (face unobstructed!)
      const gp = .84 + .16 * Math.sin(simT * 3.8 + u.id)
      const sgX = -w * .270 - walk * Math.sin(radians) * w * .022
      const sgY = -h * .898 + walk * Math.cos(2 * radians) * h * .008
      ctx.save(); ctx.globalAlpha *= .72 * gp
      drawCachedGlow(ctx, sgX, sgY, 9.5 + 1.8 * gp, '#fff2c2', '#ffffff')
      ctx.restore()
    }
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
    // True 8-way 3D rotating Siege Ballista: undo binary flip, apply exact directional octant, recoil & wheel bob!
    const v = ballistaView(k, u.facing)
    const kick = actionImpulse(swingAge, .035, .42) * 6.5
    const fAng = Number.isFinite(u.facing) ? u.facing : (u.enemy ? 2.75 : .42)
    const bobY = moving ? Math.sin(phase * 2.4) * 1.0 : 0
    if (flip) ctx.scale(-1, 1)
    ctx.translate(-Math.cos(fAng) * kick, -Math.sin(fAng) * kick * .55 + bobY)
    if (v.flip) ctx.scale(-1, 1)
    const dw = w * v.wMul
    const dh = dw / v.aspect
    const src = (v.img && v.img.naturalWidth) ? v.img : a
    if (v.useBase && moving) {
      paintMotionFrame(ctx, k, (u.stride || 0) / (dw * .56), -dw / 2, -dh, dw, dh)
    } else {
      paintSprite(ctx, src, -dw / 2, -dh, dw, dh)
    }
    drawHitFlashSprite(ctx, src, -dw / 2, -dh, dw, dh, u.flash)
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
  const mountedWK = typeof isMountedWitchKing === 'function' && isMountedWitchKing(u)
  const extent = k === 30 || k === 'eagle' || k === 'crow' || mountedWK || k === 29 ? .70 : .90
  const fit = extent * Math.min(canvas.width / source.naturalWidth, canvas.height / source.naturalHeight)
  const w = fit * source.naturalWidth, h = fit * source.naturalHeight
  const x = (canvas.width - w) / 2, y = (canvas.height - h) / 2 + (k === 29 ? canvas.height * .06 : 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  if (!u || reducedIconMotion.matches) {
    ctx.drawImage(source, x, y, w, h)
  } else if (k === 'eagle' || k === 'crow') {
    paintMotionFrame(ctx, k, t * (k === 'crow' ? 1.85 : .82), x, y, w, h)
  } else {
    // Draw in world units so glows and tool movement keep their in-game proportions.
    const refW = (typeof unitDrawW === 'function' ? unitDrawW(u) : D[k]?.[1]) || w || 1
    const scale = w / refW, previousScale = _paintScale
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
    const source = typeof unitDrawArt === 'function' ? unitDrawArt(unit) : art[unit.k]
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
  const k = icon.dataset.unit === 'eagle' ? 'eagle' : icon.dataset.unit === 'crow' ? 'crow' : Number(icon.dataset.unit)
  if (k !== 'eagle' && k !== 'crow' && !D[k]?.[3]) return
  const wkAlive = k === 35 ? units.find(v => v.k === 35 && v.h > 0) : null
  const wkFly = k === 35 && typeof witchKingFlyArt !== 'undefined' && witchKingFlyArt.naturalWidth && (!wkAlive || (!!wkAlive.mountedFellbeast && !wkAlive.fellbeastGrounded))
  const wkGround = k === 35 && typeof witchKingGroundArt !== 'undefined' && witchKingGroundArt.naturalWidth && !!wkAlive?.mountedFellbeast && !!wkAlive?.fellbeastGrounded
  const source = k === 'eagle' ? eagleArt : k === 'crow' ? (typeof crowArt !== 'undefined' ? crowArt : art[30]) : wkGround ? witchKingGroundArt : wkFly ? witchKingFlyArt : (k === 30 && typeof orcFellbeastArt !== 'undefined' && orcFellbeastArt.naturalWidth) ? orcFellbeastArt : art[k]
  function show() {
    if (reducedIconMotion.matches || !source.naturalWidth || previewCard?.button === button) return
    previewCard?.hide()
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, icon.clientWidth) * 2
    canvas.height = Math.max(1, icon.clientHeight) * 2
    canvas.setAttribute('aria-hidden', 'true')
    icon.replaceWith(canvas)
    const enemy = MORDOR_TYPES.has(k)
    const sample = { k, id: 1, enemy, facing: enemy ? Math.PI : 0, moving: true, stride: 0, flash: 0, mountedFellbeast: wkFly }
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

// True 3D isometric circular-arc hinged iron-spiked oak drawbridge dropping at EXACT 90.0° perpendicular to the curved wall!
function drawSiegeTowerDrawbridge(ctx, u, cx, baseY, dw, dh, v, openFrac) {
  const sgn = v.flip ? -1 : 1
  const hx = cx + sgn * (v.hingeFx * dw)
  const hy = baseY - v.hingeFy * dh
  const g1x = cx + sgn * (v.g1[0] * dw), g1y = baseY - v.g1[1] * dh
  const g2x = cx + sgn * (v.g2[0] * dw), g2y = baseY - v.g2[1] * dh

  // Exact 3D curved-wall normal (90° inward into Minas Tirith!) & exact 3D wall tangent (parallel to battlements!)
  const a = u.dockAngle
  const ry = typeof MT !== 'undefined' ? MT.ry : 0.72
  const snx = -Math.cos(a), sny = -Math.sin(a) * ry   // 90° inward perpendicular normal in isometric screen space
  const stx = -Math.sin(a), sty =  Math.cos(a) * ry   // Wall tangent (exact 90° orthogonal to normal in 3D!)

  // Weighted rigid-body gravity drop (0 -> 0.86) + authentic heavy 2-ton timber impact bounce (0.86 -> 1.00)!
  let theta
  if (openFrac < 0.86) {
    const q = clamp(openFrac / 0.86, 0, 1)
    // Slow latch release followed by gravity acceleration slamming onto the white limestone parapet!
    const fall = q * q * (1.75 - 0.75 * q)
    theta = 0.06 + (Math.PI * 0.5 - 0.06) * fall
  } else {
    const b = clamp((openFrac - 0.86) / 0.14, 0, 1)
    theta = Math.PI * 0.5 - Math.sin(b * Math.PI) * 0.085 * (1 - b)
  }

  // Rigid 3D drawbridge dimensions: spans cleanly from doorway lip across the outer battlements at 90°, 40 units wide!
  const L = u.dockBridgeLen || 54
  const halfW = 20
  const reach = L * Math.sin(theta)
  const liftZ = L * Math.cos(theta)
  const flatFrac = Math.sin(theta)

  const tx = hx + snx * reach
  const ty = hy + sny * reach - liftZ

  const px = stx * halfW, py = sty * halfW
  const hL = [hx - px, hy - py], hR = [hx + px, hy + py]
  const tL = [tx - px, ty - py], tR = [tx + px, ty + py]

  // 3D slab thickness vector (points downward when flat, slightly outward when vertical!)
  const thX = -snx * (4.5 * Math.cos(theta))
  const thY = -sny * (4.5 * Math.cos(theta)) + 4.8 * Math.sin(theta)

  ctx.save()
  // 1. Cast shadow falling straight along the 90° wall normal onto the white marble wall deck beneath the lowering drawbridge!
  if (flatFrac > 0.22) {
    const shA = 0.36 * clamp((flatFrac - 0.22) / 0.78, 0, 1)
    const dropOff = 4 + (1 - flatFrac) * 14
    const shTx = hx + snx * reach, shTy = hy + sny * reach + dropOff
    ctx.fillStyle = `rgba(18, 20, 22, ${shA})`
    ctx.beginPath()
    ctx.moveTo(hL[0] + 3, hL[1] + 7)
    ctx.lineTo(hR[0] + 3, hR[1] + 7)
    ctx.lineTo(shTx + px + 5, shTy + py + 5)
    ctx.lineTo(shTx - px + 5, shTy - py + 5)
    ctx.closePath(); ctx.fill()
  }

  // 2. Dark 3D slab side & underside thickness beams (gives authentic heavy timber volume at every hinge angle!)
  ctx.fillStyle = '#1d1612'
  for (const [p0, p1] of [[hL, tL], [hR, tR], [tL, tR], [hL, hR]]) {
    ctx.beginPath()
    ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1])
    ctx.lineTo(p1[0] + thX, p1[1] + thY); ctx.lineTo(p0[0] + thX, p0[1] + thY)
    ctx.closePath(); ctx.fill()
  }

  // 3. Heavy dark-charred oak drawbridge face (5 weathered timber planks oriented strictly along the 90° wall normal!)
  const lit = 0.72 + 0.28 * flatFrac
  const grad = ctx.createLinearGradient(hx, hy, tx, ty)
  grad.addColorStop(0, `rgb(${Math.round(56 * lit)}, ${Math.round(44 * lit)}, ${Math.round(35 * lit)})`)
  grad.addColorStop(0.55, `rgb(${Math.round(78 * lit)}, ${Math.round(62 * lit)}, ${Math.round(49 * lit)})`)
  grad.addColorStop(1, `rgb(${Math.round(50 * lit)}, ${Math.round(39 * lit)}, ${Math.round(31 * lit)})`)
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.moveTo(hL[0], hL[1]); ctx.lineTo(hR[0], hR[1]); ctx.lineTo(tR[0], tR[1]); ctx.lineTo(tL[0], tL[1])
  ctx.closePath(); ctx.fill()

  // Longitudinal charred timber plank seams running strictly perpendicular (90°) to the wall!
  ctx.strokeStyle = '#1b1410'; ctx.lineWidth = 1.25
  for (let p = 1; p < 5; p++) {
    const f = p / 5
    ctx.beginPath()
    ctx.moveTo(hL[0] + (hR[0] - hL[0]) * f, hL[1] + (hR[1] - hL[1]) * f)
    ctx.lineTo(tL[0] + (tR[0] - tL[0]) * f, tL[1] + (tR[1] - tL[1]) * f)
    ctx.stroke()
  }

  // 4. Forged black-iron cross-straps parallel to the wall + steel stud rivets + perimeter iron framing!
  ctx.strokeStyle = '#24282f'; ctx.lineWidth = 3.0
  for (const sf of [0.16, 0.52, 0.86]) {
    const ax = hL[0] + (tL[0] - hL[0]) * sf, ay = hL[1] + (tL[1] - hL[1]) * sf
    const bx = hR[0] + (tR[0] - hR[0]) * sf, by = hR[1] + (tR[1] - hR[1]) * sf
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke()
    ctx.fillStyle = '#a2abb5'
    for (let r = 0.14; r <= 0.88; r += 0.24) {
      ctx.beginPath(); ctx.arc(ax + (bx - ax) * r, ay + (by - ay) * r, 1.3, 0, Math.PI * 2); ctx.fill()
    }
  }
  ctx.strokeStyle = '#1b1f25'; ctx.lineWidth = 1.9
  ctx.beginPath()
  ctx.moveTo(hL[0], hL[1]); ctx.lineTo(hR[0], hR[1]); ctx.lineTo(tR[0], tR[1]); ctx.lineTo(tL[0], tL[1])
  ctx.closePath(); ctx.stroke()

  // Heavy iron doorway hinge brackets anchoring the drawbridge cleanly to the Siege Tower deck sill!
  ctx.fillStyle = '#3a4048'; ctx.strokeStyle = '#17191d'; ctx.lineWidth = 0.9
  for (const hf of [0.18, 0.82]) {
    const bx = hL[0] + (hR[0] - hL[0]) * hf, by = hL[1] + (hR[1] - hL[1]) * hf
    ctx.beginPath(); ctx.arc(bx, by, 3.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  }

  // 5. Wicked forged black-iron grappling spikes projecting along the exact 3D plank direction, biting into wall stone at 90°!
  const spDirX = snx * Math.sin(theta), spDirY = sny * Math.sin(theta) - Math.cos(theta)
  ctx.fillStyle = '#2c3138'; ctx.strokeStyle = '#8b949e'; ctx.lineWidth = 0.75
  for (let s = 0; s < 5; s++) {
    const f = 0.10 + 0.80 * (s / 4)
    const sx = tL[0] + (tR[0] - tL[0]) * f, sy = tL[1] + (tR[1] - tL[1]) * f
    ctx.beginPath()
    ctx.moveTo(sx - px * 0.10, sy - py * 0.10)
    ctx.lineTo(sx + px * 0.10, sy + py * 0.10)
    ctx.lineTo(sx + spDirX * 9.5, sy + spDirY * 9.5 + (flatFrac > 0.85 ? 2.2 : 0))
    ctx.closePath(); ctx.fill(); ctx.stroke()
  }

  // 6. Twin taut weathered hemp haul-ropes running cleanly from the crane gallows pulleys down to the drawbridge rings!
  const aL = [hL[0] + (tL[0] - hL[0]) * 0.78, hL[1] + (tL[1] - hL[1]) * 0.78]
  const aR = [hR[0] + (tR[0] - hR[0]) * 0.78, hR[1] + (tR[1] - hR[1]) * 0.78]
  const dDirect = Math.hypot(g1x - aL[0], g1y - aL[1]) + Math.hypot(g2x - aR[0], g2y - aR[1])
  const dCross  = Math.hypot(g1x - aR[0], g1y - aR[1]) + Math.hypot(g2x - aL[0], g2y - aL[1])
  const pairs = dDirect <= dCross ? [[g1x, g1y, aL[0], aL[1]], [g2x, g2y, aR[0], aR[1]]] : [[g1x, g1y, aR[0], aR[1]], [g2x, g2y, aL[0], aL[1]]]
  ctx.strokeStyle = '#a48d68'; ctx.lineWidth = 1.65
  for (const [x0, y0, x1, y1] of pairs) {
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke()
  }
  ctx.restore()
}
