// Articulated Multi-Part Skeletal Cutout Animation Engine for ALL Orc Troops, Battle Trolls,
// Gondor Soldiers, Cavalry, Siege Engines, Beasts, and Heroes!
// Cuts each humanoid sprite cleanly into upper torso + swinging weapon/shield arms + independent
// articulated left/right thighs & knee-bent shins (calibrated to exact 0..400 normalized sprite coordinates).
const rigCache = new Map()
const motionMem = new WeakMap()

// Exact pixel-verified skeletal cutout definitions in a 400-wide reference coordinate frame!
// Legs: [outlinePolygon, hipX, hipY, kneeX, kneeY, cyclePhase, isFront, neutralAngle]
// Arms: [outlinePolygon, shoulderX, shoulderY, swingDir, isWeapon]
const SKELETAL_RIGS = {
  // ---- ARMIES OF SAURON: ORC TROOPS, BATTLE TROLL & GOTHMOG ----
  // 22: Orc Pioneer (400 x 489) — striding boots + swinging sledgehammer & grappling chain!
  22: {
    period: 30, arc: .46, bend: .48, socket: 28, kneeR: 26, legsBehind: true,
    legs: [
      [[42, 355, 146, 355, 138, 489, 24, 489], 102, 366, 92, 422, .5, false, -.18],
      [[206, 342, 316, 342, 326, 466, 232, 466], 246, 352, 268, 405, 0, true, .20]
    ],
    arms: [
      [[0, 165, 92, 165, 96, 408, 0, 408], 72, 180, -1, false],
      [[206, 150, 400, 150, 400, 305, 195, 305], 242, 178, 1, true]
    ]
  },
  // 23: Orc Warrior (400 x 438) — aggressive striding legs + slashing curved scimitar + spiked iron shield!
  23: {
    period: 28, arc: .54, bend: .56, socket: 28, kneeR: 26, legsBehind: true,
    legs: [
      [[46, 262, 146, 262, 138, 438, 38, 438], 112, 276, 98, 354, .5, false, -.26],
      [[192, 266, 312, 266, 314, 438, 194, 438], 216, 278, 250, 348, 0, true, .24]
    ],
    arms: [
      [[6, 138, 114, 138, 114, 302, 6, 302], 96, 168, -1, false],
      [[242, 108, 400, 108, 400, 268, 242, 268], 256, 166, 1, true]
    ]
  },
  // 24: Mordor Pikeman (400 x 339) — armored marching legs striding beneath iron tassets + lunging barbed pike!
  24: {
    period: 29, arc: .48, bend: .50, socket: 24, kneeR: 22, legsBehind: true,
    legs: [
      [[124, 206, 212, 206, 204, 339, 118, 339], 178, 216, 168, 276, .5, false, -.24],
      [[234, 206, 332, 206, 332, 339, 232, 339], 256, 216, 280, 270, 0, true, .24]
    ],
    pikeLunging: true
  },
  // 25: Orc Archer (400 x 491) — agile crouched striding legs + bow tension recoil!
  25: {
    period: 28, arc: .52, bend: .54, socket: 28, kneeR: 26, legsBehind: true,
    legs: [
      [[108, 316, 212, 316, 206, 491, 104, 491], 176, 328, 164, 408, .5, false, -.24],
      [[276, 316, 400, 316, 400, 488, 276, 488], 304, 328, 344, 402, 0, true, .26]
    ],
    bowRecoil: true
  },
  // 26: Armored Battle Troll (Olog-hai) (400 x 420) — seismic stomping legs + massive warhammer overhead smash!
  26: {
    period: 42, arc: .40, bend: .38, socket: 34, kneeR: 32, legsBehind: true,
    legs: [
      [[150, 262, 264, 262, 264, 412, 150, 412], 212, 274, 202, 342, .5, false, -.18],
      [[264, 262, 376, 262, 376, 420, 264, 420], 304, 274, 314, 344, 0, true, .16]
    ],
    heavySmash: true
  },
  // 34: Gothmog (400 x 431) — heavy armored stride + sweeping iron battle-axe arm!
  34: {
    period: 32, arc: .42, bend: .42, socket: 28, kneeR: 26, legsBehind: true,
    legs: [
      [[112, 318, 212, 318, 208, 431, 112, 431], 174, 328, 166, 376, .5, false, -.16],
      [[232, 318, 336, 318, 336, 431, 232, 431], 274, 328, 282, 376, 0, true, .16]
    ],
    arms: [
      [[0, 112, 160, 112, 160, 294, 0, 294], 148, 168, 1, true]
    ]
  },

  // ---- ARMIES OF GOOD: GONDOR TROOPS & FELLOWSHIP HEROES ----
  // 16: Gondor Mason (400 x 533)
  16: {
    period: 30, arc: .44, bend: .44, socket: 28, kneeR: 26, legsBehind: true,
    legs: [
      [[10, 396, 140, 396, 134, 510, 8, 510], 106, 405, 76, 456, .5, false, -.24],
      [[192, 396, 294, 396, 296, 533, 188, 533], 228, 405, 240, 466, 0, true, .18]
    ],
    arms: [
      [[260, 146, 400, 146, 400, 294, 260, 294], 274, 195, 1, true]
    ]
  },
  // 17: Gondor Soldier (Citadel Guard) (400 x 766)
  17: {
    period: 30, arc: .48, bend: .48, socket: 30, kneeR: 28, legsBehind: true,
    legs: [
      [[16, 540, 140, 540, 132, 725, 14, 725], 96, 556, 76, 634, .5, false, -.20],
      [[240, 540, 390, 540, 392, 766, 240, 766], 284, 556, 304, 650, 0, true, .20]
    ]
  },
  // 18: Gondor Pikeman (400 x 398)
  18: {
    period: 29, arc: .48, bend: .48, socket: 26, kneeR: 24, legsBehind: true,
    legs: [
      [[48, 266, 140, 266, 134, 398, 44, 398], 108, 276, 86, 336, .5, false, -.24],
      [[196, 266, 286, 266, 288, 398, 196, 398], 226, 276, 238, 338, 0, true, .22]
    ],
    pikeLunging: true
  },
  // 19: Gondor Archer (400 x 569)
  19: {
    period: 28, arc: .48, bend: .50, socket: 28, kneeR: 26, legsBehind: true,
    legs: [
      [[4, 390, 118, 390, 114, 540, 4, 540], 84, 404, 64, 474, .5, false, -.22],
      [[196, 390, 308, 390, 308, 569, 196, 569], 226, 404, 248, 480, 0, true, .24]
    ],
    bowRecoil: true
  },
  // 31: Gimli (400 x 352)
  31: {
    period: 28, arc: .44, bend: .44, socket: 26, kneeR: 24, legsBehind: true,
    legs: [
      [[60, 246, 162, 246, 160, 344, 58, 344], 122, 256, 108, 300, .5, false, -.20],
      [[192, 246, 286, 246, 286, 352, 192, 352], 228, 256, 236, 302, 0, true, .20]
    ]
  },
  // 32: Legolas (400 x 468)
  32: {
    period: 26, arc: .54, bend: .56, socket: 26, kneeR: 24, legsBehind: true,
    legs: [
      [[60, 310, 156, 310, 154, 434, 58, 434], 124, 322, 108, 378, .5, false, -.24],
      [[224, 310, 314, 310, 314, 468, 224, 468], 254, 322, 266, 392, 0, true, .22]
    ],
    bowRecoil: true
  },
  // 33: Aragorn (400 x 461)
  33: {
    period: 28, arc: .52, bend: .54, socket: 26, kneeR: 24, legsBehind: true,
    legs: [
      [[86, 326, 168, 326, 164, 438, 86, 438], 136, 336, 122, 386, .5, false, -.22],
      [[232, 326, 334, 326, 334, 461, 232, 461], 266, 336, 284, 396, 0, true, .22]
    ]
  }
}

function buildSkeletalRig(k, a) {
  const spec = SKELETAL_RIGS[k]
  if (!spec || !a?.naturalWidth) return null
  const W = a.naturalWidth, H = a.naturalHeight, S = W / 400
  const layer = () => { const b = document.createElement('canvas'); b.width = W; b.height = H; return b }
  const body = layer(), g = body.getContext('2d')
  g.drawImage(a, 0, 0)

  function cut(outline) {
    const b = layer(), f = b.getContext('2d'), path = new Path2D()
    for (let j = 0; j < outline.length; j += 2) path.lineTo(outline[j] * S, outline[j + 1] * S)
    path.closePath(); f.clip(path); f.drawImage(body, 0, 0)
    g.globalCompositeOperation = 'destination-out'; g.fill(path)
    return b
  }

  const legs = (spec.legs || []).map(([outline, hx, hy, kx, ky, phase, front, neutral = 0]) => {
    const whole = cut(outline), top = layer(), bottom = layer()
    const aCtx = top.getContext('2d'), bCtx = bottom.getContext('2d')
    const kr = (spec.kneeR || 24) * S
    aCtx.save(); aCtx.beginPath(); aCtx.rect(0, 0, W, (ky + 10) * S); aCtx.arc(kx * S, ky * S, kr, 0, Math.PI * 2); aCtx.clip(); aCtx.drawImage(whole, 0, 0); aCtx.restore()
    bCtx.save(); bCtx.beginPath(); bCtx.rect(0, (ky - 10) * S, W, H); bCtx.arc(kx * S, ky * S, kr, 0, Math.PI * 2); bCtx.clip(); bCtx.drawImage(whole, 0, 0); bCtx.restore()
    return { top, bottom, hx, hy, kx, ky, phase, front, neutral }
  })

  const arms = (spec.arms || []).map(([outline, hx, hy, dir, isWeapon]) => ({
    part: cut(outline), hx, hy, dir, isWeapon
  }))

  // Seal hip & shoulder sockets cleanly so rotating limbs NEVER leave hairline cracks!
  g.globalCompositeOperation = 'source-over'
  const sockR = (spec.socket || 24) * S
  for (const p of [...legs, ...arms]) {
    g.save(); g.beginPath(); g.arc(p.hx * S, p.hy * S, sockR, 0, Math.PI * 2); g.clip(); g.drawImage(a, 0, 0); g.restore()
  }
  return { spec, body, legs, arms, refH: H / S }
}

function getRig(k, a) {
  if (!SKELETAL_RIGS[k] || !a?.naturalWidth) return null
  if (!rigCache.has(k)) rigCache.set(k, buildSkeletalRig(k, a))
  return rigCache.get(k)
}

function drawArticulatedRig(ctx, u, rig, w, h, simT) {
  const spec = rig.spec, refH = rig.refH
  let st = motionMem.get(u)
  if (!st) { st = { walk: 0, lastT: simT }; motionMem.set(u, st) }
  const dt = clamp(simT - st.lastT, 0, .1); st.lastT = simT
  const targetWalk = u.moving ? 1 : 0
  st.walk += (targetWalk - st.walk) * (1 - Math.exp(-dt * 12))
  const walk = st.walk

  const cyc = ((u.stride || 0) / spec.period + u.id * .137) * Math.PI * 2
  const swingAge = simT - (u.swingTime ?? -10)
  const swingF = (swingAge >= 0 && swingAge < .44) ? Math.sin((swingAge / .44) * Math.PI) : 0
  const working = isEngineer(u) && (u.workSite || collecting(u))
  const hammerF = working ? Math.sin(simT * 9.5 + u.id) : 0

  // Torso stride bounce & forward march lean
  const bob = walk * (-Math.abs(Math.sin(cyc)) * 16 + 4) + (1 - walk) * Math.sin(simT * 2.8 + u.id) * 3.5
  const lean = walk * (u.enemy ? -.085 : .085) + (spec.pikeLunging ? (u.enemy ? -swingF * .14 : swingF * .14) : 0) + (spec.heavySmash ? -swingF * .22 : 0)
  const lungeX = spec.pikeLunging ? (u.enemy ? -swingF * 48 : swingF * 48) : (spec.bowRecoil ? (u.enemy ? swingF * 18 : -swingF * 18) : 0)

  ctx.save()
  // Map 400 x refH reference coordinates cleanly into draw box (-w/2, -h, w, h)
  ctx.scale(w / 400, h / refH)
  ctx.translate(-200 + lungeX, -refH + bob)

  function drawLeg(leg) {
    const ph = cyc + leg.phase * Math.PI * 2
    const hipAng = walk * (Math.sin(ph) * spec.arc - leg.neutral * .85)
    const kneeLift = walk * Math.max(0, -Math.cos(ph)) * spec.bend
    const kneeAng = (u.enemy ? 1 : -1) * kneeLift
    ctx.save()
    ctx.translate(leg.hx, leg.hy)
    ctx.rotate(hipAng)
    paintSprite(ctx, leg.top, -leg.hx, -leg.hy, 400, refH)
    ctx.translate(leg.kx - leg.hx, leg.ky - leg.hy)
    ctx.rotate(kneeAng)
    paintSprite(ctx, leg.bottom, -leg.kx, -leg.ky, 400, refH)
    ctx.restore()
  }

  function drawArm(arm) {
    let ang = walk * Math.sin(cyc) * .28 * arm.dir
    if (arm.isWeapon && swingF > 0) ang += (u.enemy ? -1 : 1) * swingF * .85 * arm.dir
    if (arm.isWeapon && working) ang += (u.enemy ? -1 : 1) * hammerF * .72
    ctx.save()
    ctx.translate(arm.hx, arm.hy)
    ctx.rotate(ang)
    paintSprite(ctx, arm.part, -arm.hx, -arm.hy, 400, refH)
    ctx.restore()
  }

  // 1. Far/back leg behind torso
  for (const leg of rig.legs) if (!leg.front) drawLeg(leg)
  // 2. Near/front leg (also behind armor skirt/tunic cleanly!)
  if (spec.legsBehind) for (const leg of rig.legs) if (leg.front) drawLeg(leg)

  // 3. Torso + Head with dynamic march lean & combat twist
  ctx.save()
  ctx.translate(200, refH * .58)
  ctx.rotate(lean)
  ctx.translate(-200, -refH * .58)
  // Non-weapon far arm
  for (const arm of rig.arms) if (!arm.isWeapon) drawArm(arm)
  paintSprite(ctx, rig.body, 0, 0, 400, refH)
  // Primary weapon arm swinging in foreground!
  for (const arm of rig.arms) if (arm.isWeapon) drawArm(arm)
  ctx.restore()

  if (!spec.legsBehind) for (const leg of rig.legs) if (leg.front) drawLeg(leg)
  ctx.restore()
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
  if (u.flash > .45) ctx.filter = 'brightness(1.36)'

  // 1. Full Articulated Skeletal Cutout Rig for ALL Orc Troops, Battle Trolls, Gondor Soldiers & Heroes!
  const rig = getRig(k, a)
  if (rig) {
    drawArticulatedRig(ctx, u, rig, w, h, simT)
    if (k === 33) {
      // Aragorn gleaming Andúril glow!
      const ap = .75 + .25 * Math.sin(simT * 8 + u.id)
      const g = ctx.createRadialGradient(w * .36, -h * .72, 1, w * .36, -h * .72, 20 * ap)
      g.addColorStop(0, '#ffffff'); g.addColorStop(.35, '#8ee8ff99'); g.addColorStop(1, '#44b8ff00')
      ctx.fillStyle = g; ctx.fillRect(w * .36 - 20, -h * .72 - 20, 40, 40)
    }
    const working = isEngineer(u) && (u.workSite || collecting(u))
    if (working && Math.sin(simT * 10 + u.id) > .62) {
      const sx = u.enemy ? -w * .34 : w * .34, sy = -h * .52
      const sg = ctx.createRadialGradient(sx, sy, 1, sx, sy, 15)
      sg.addColorStop(0, '#fff6cc'); sg.addColorStop(.4, '#ffaa38aa'); sg.addColorStop(1, '#ff6a0000')
      ctx.fillStyle = sg; ctx.fillRect(sx - 15, sy - 15, 30, 30)
    }
    ctx.restore()
    return
  }

  // 2. Specialized Beast, Siege, Cavalry, Flying & Ringwraith Animations
  if (k === 30) {
    const beat = Math.sin(simT * 7.2 + u.id * 1.7)
    const bank = moving ? Math.sin(simT * 2.8 + u.id) * .09 : .03 * Math.sin(simT * 2.1 + u.id)
    ctx.translate(0, -h * .5 + beat * 5.5 + swingF * 14)
    ctx.rotate(bank - swingF * .24)
    ctx.scale(1 + beat * .055, 1 - beat * .11)
    paintSprite(ctx, a, -w / 2, -h / 2, w, h)
    ctx.globalAlpha = .34 + .18 * Math.sin(simT * 9 + u.id)
    const g = ctx.createRadialGradient(0, -h * .1, 2, 0, -h * .1, w * .34)
    g.addColorStop(0, '#9b4aff88'); g.addColorStop(1, '#320d5200')
    ctx.fillStyle = g; ctx.fillRect(-w * .34, -h * .44, w * .68, w * .68)
    ctx.restore(); return
  }

  if (k === 29) {
    // GROND: rocking iron wolf's-head ram slam + blazing molten jaws!
    const ramAge = simT - (u.ramAnim ?? -10)
    const ramCycle = ramAge >= 0 && ramAge < .72 ? ramAge / .72 : -1
    let ramX = 0, ramTilt = 0
    if (ramCycle >= 0) {
      ramX = ramCycle < .35 ? (ramCycle / .35) * 14 : (1 - (ramCycle - .35) / .65) * -22
      ramTilt = ramCycle < .35 ? .04 : -.06 * (1 - ramCycle)
    }
    ctx.translate(ramX, moving ? Math.sin(phase * 1.9) * 1.8 : 0)
    ctx.rotate(ramTilt)
    paintSprite(ctx, a, -w / 2, -h, w, h)
    const firePulse = .78 + .22 * Math.sin(simT * 14 + u.id) + (ramCycle >= 0 ? .5 : 0)
    const jawX = -w * .34, jawY = -h * .47
    const fg = ctx.createRadialGradient(jawX, jawY, 2, jawX, jawY, w * .26 * firePulse)
    fg.addColorStop(0, '#fff7cc'); fg.addColorStop(.28, '#ff7b1acc'); fg.addColorStop(1, '#ff2a0000')
    ctx.fillStyle = fg; ctx.fillRect(jawX - w * .3, jawY - w * .3, w * .6, w * .6)
    ctx.restore(); return
  }

  if (k === 28) {
    // MÛMAKIL: seismic rolling gait + tusk sweep!
    const sway = moving ? Math.sin(phase * .62) * .055 : Math.sin(simT * 1.4 + u.id) * .014
    const bob = moving ? Math.abs(Math.sin(phase * .62)) * -4.2 : Math.sin(simT * 1.4 + u.id) * 1.1
    ctx.translate(swingF * -10, bob); ctx.rotate(sway - swingF * .07)
    paintSprite(ctx, a, -w / 2, -h, w, h)
    ctx.restore(); return
  }

  if (k === 20) {
    // RIDER OF ROHAN: galloping horse stride + lance charge!
    const gallop = moving ? Math.sin(phase * 1.55) : Math.sin(simT * 2.6 + u.id) * .15
    ctx.translate(swingF * 11, moving ? -Math.abs(gallop) * 6.0 : Math.sin(simT * 2.6 + u.id))
    ctx.rotate((moving ? gallop * .09 + .05 : 0) + swingF * .12)
    paintSprite(ctx, a, -w / 2, -h, w, h)
    if (u.chargeReady && moving) {
      ctx.globalAlpha = .45
      const cg = ctx.createRadialGradient(w * .36, -h * .42, 2, w * .36, -h * .42, 18)
      cg.addColorStop(0, '#fff7cc'); cg.addColorStop(.4, '#ffce5288'); cg.addColorStop(1, '#ffae2200')
      ctx.fillStyle = cg; ctx.fillRect(w * .36 - 18, -h * .42 - 18, 36, 36)
    }
    ctx.restore(); return
  }

  if (k === 21 || k === 27) {
    ctx.translate(swingF * (u.enemy ? 8 : -8), moving ? Math.sin(phase * 2.1) * 1.4 : 0)
    paintSprite(ctx, a, -w / 2, -h, w, h)
    ctx.restore(); return
  }

  // Witch-king of Angmar (35) & Gandalf the White (36) custom heroic stride & weapon aura FX!
  if (k === 36) {
    const walkBob = moving ? -Math.abs(Math.sin(phase * 1.2)) * 4.0 : Math.sin(simT * 2.5 + u.id) * 1.0
    const lean = moving ? .06 : 0
    ctx.translate(swingF * 7, walkBob)
    ctx.rotate(lean + swingF * .10)
    paintSprite(ctx, a, -w / 2, -h, w, h)
    // Radiant blazing white-gold Wizard Staff crown aura!
    const lp = .78 + .22 * Math.sin(simT * 11 + u.id) + swingF * .45
    const gx = -w * .082, gy = -h * .909
    const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, 24 * lp)
    g.addColorStop(0, '#ffffff'); g.addColorStop(.34, '#fff0b2cc'); g.addColorStop(1, '#ffe47a00')
    ctx.fillStyle = g; ctx.fillRect(gx - 28, gy - 28, 56, 56)
    ctx.restore(); return
  }

  const hover = Math.sin(simT * 3.2 + u.id) * 2.6 - (moving ? 3.5 : 0)
  ctx.translate(-swingF * 8, hover)
  ctx.rotate((moving ? -.06 : 0) - swingF * .16)
  paintSprite(ctx, a, -w / 2, -h, w, h)
  if (k === 35) {
    const fp = .75 + .25 * Math.sin(simT * 17 + u.id)
    const g = ctx.createRadialGradient(-w * .36, -h * .68, 2, -w * .36, -h * .68, 26 * fp)
    g.addColorStop(0, '#fff9d6'); g.addColorStop(.32, '#ff731ecc'); g.addColorStop(1, '#ff2e0000')
    ctx.fillStyle = g; ctx.fillRect(-w * .36 - 26, -h * .68 - 26, 52, 52)
  }
  ctx.restore()
}
