// Dynamic procedural animation engine for all LOTR units, beasts, siege engines, riders, and heroes.
// Every cycle follows simulation clock `t` so pausing freezes motion cleanly.
function drawMobile(ctx, u, x, y, w, h, simT) {
  const k = u.k, a = art[k]
  if (!a?.naturalWidth) return
  const cx = x + w / 2, baseY = y + h
  const flip = u.enemy ? Math.cos(u.facing) > 0 : Math.cos(u.facing) < 0
  const moving = !!u.moving
  const phase = (u.stride || 0) * .16 + u.id * 1.13
  const swingAge = simT - (u.swingTime ?? -10)
  const swinging = swingAge >= 0 && swingAge < .42
  const swingF = swinging ? Math.sin((swingAge / .42) * Math.PI) : 0

  ctx.save()
  ctx.translate(cx, baseY)
  if (flip) ctx.scale(-1, 1)

  if (k === 30) {
    // NAZGÛL ON WINGED FELLBEAST: dramatic wingbeat flex, swoop tilt, and dark shadow smoke trail!
    const beat = Math.sin(simT * 7.2 + u.id * 1.7)
    const bank = moving ? Math.sin(simT * 2.8 + u.id) * .09 : .03 * Math.sin(simT * 2.1 + u.id)
    const swoop = swingF * .24
    ctx.translate(0, -h * .5 + beat * 5.5 + swingF * 14)
    ctx.rotate(bank - swoop)
    ctx.scale(1 + beat * .055, 1 - beat * .11)
    paintSprite(ctx, a, -w / 2, -h / 2, w, h)
    // Eerie fell-purple shadow embers trailing off the Ringwraith
    ctx.globalAlpha = .34 + .18 * Math.sin(simT * 9 + u.id)
    const g = ctx.createRadialGradient(0, -h * .1, 2, 0, -h * .1, w * .34)
    g.addColorStop(0, '#9b4aff88'); g.addColorStop(1, '#320d5200')
    ctx.fillStyle = g; ctx.fillRect(-w * .34, -h * .44, w * .68, w * .68)
    ctx.restore()
    return
  }

  if (k === 29) {
    // GROND (Return of the King Wolf's-Head Battering Ram):
    // Heavy rocking ram-thrust animation, wheel rumble, blazing molten wolf jaws & chimney smoke!
    const ramAge = simT - (u.ramAnim ?? -10)
    const ramCycle = ramAge >= 0 && ramAge < .72 ? ramAge / .72 : -1
    let ramX = 0, ramTilt = 0
    if (ramCycle >= 0) {
      // Wind back then slam forward hard!
      ramX = ramCycle < .35 ? (ramCycle / .35) * 14 : (1 - (ramCycle - .35) / .65) * -22
      ramTilt = ramCycle < .35 ? .04 : -.06 * (1 - ramCycle)
    }
    const rumble = moving ? Math.sin(phase * 1.9) * 1.8 : 0
    ctx.translate(ramX, rumble)
    ctx.rotate(ramTilt)
    paintSprite(ctx, a, -w / 2, -h, w, h)
    // Blazing molten furnace light pulsing inside Grond's snarling iron wolf mouth & eye!
    const firePulse = .78 + .22 * Math.sin(simT * 14 + u.id) + (ramCycle >= 0 ? .5 : 0)
    const jawX = -w * .34, jawY = -h * .47
    const fg = ctx.createRadialGradient(jawX, jawY, 2, jawX, jawY, w * .26 * firePulse)
    fg.addColorStop(0, '#fff7cc'); fg.addColorStop(.28, '#ff7b1acc'); fg.addColorStop(1, '#ff2a0000')
    ctx.fillStyle = fg; ctx.fillRect(jawX - w * .3, jawY - w * .3, w * .6, w * .6)
    ctx.restore()
    return
  }

  if (k === 28) {
    // MÛMAKIL (War Oliphaunt Transport):
    // Heavy seismic lumbering gait, side-to-side rolling sway, tusk thrust on attack!
    const sway = moving ? Math.sin(phase * .62) * .055 : Math.sin(simT * 1.4 + u.id) * .014
    const bob = moving ? Math.abs(Math.sin(phase * .62)) * -4.2 : Math.sin(simT * 1.4 + u.id) * 1.1
    const tuskThrust = swingF * -10
    ctx.translate(tuskThrust, bob)
    ctx.rotate(sway - swingF * .07)
    ctx.scale(1 + (moving ? Math.sin(phase * 1.24) * .02 : 0), 1 - (moving ? Math.sin(phase * 1.24) * .02 : 0))
    paintSprite(ctx, a, -w / 2, -h, w, h)
    ctx.restore()
    return
  }

  if (k === 20) {
    // RIDER OF ROHAN: energetic galloping horse bounce, forward charge lean, lance lunge!
    const gallop = moving ? Math.sin(phase * 1.55) : Math.sin(simT * 2.6 + u.id) * .15
    const bob = moving ? -Math.abs(gallop) * 5.8 : Math.sin(simT * 2.6 + u.id) * 1.0
    const pitch = moving ? gallop * .085 + .05 : 0
    ctx.translate(swingF * 11, bob)
    ctx.rotate(pitch + swingF * .12)
    paintSprite(ctx, a, -w / 2, -h, w, h)
    // Golden glimmer when Lance Charge is primed!
    if (u.chargeReady && moving) {
      ctx.globalAlpha = .45
      const cg = ctx.createRadialGradient(w * .36, -h * .42, 2, w * .36, -h * .42, 18)
      cg.addColorStop(0, '#fff7cc'); cg.addColorStop(.4, '#ffce5288'); cg.addColorStop(1, '#ffae2200')
      ctx.fillStyle = cg; ctx.fillRect(w * .36 - 18, -h * .42 - 18, 36, 36)
    }
    ctx.restore()
    return
  }

  if (k === 21 || k === 27) {
    // BALLISTAS (Gondor & Mordor): wheel rumble + recoil kickback when firing giant siege bolt!
    const recoil = swingF * (u.enemy ? 8 : -8)
    const rumble = moving ? Math.sin(phase * 2.1) * 1.4 : 0
    ctx.translate(recoil, rumble)
    paintSprite(ctx, a, -w / 2, -h, w, h)
    ctx.restore()
    return
  }

  if (k === 26) {
    // ARMORED BATTLE TROLL: heavy stomping stride + huge warhammer overhead slam!
    const stomp = moving ? Math.sin(phase * .85) : 0
    const bob = moving ? -Math.abs(stomp) * 4.5 : Math.sin(simT * 2 + u.id) * 1.4
    ctx.translate(swingF * -10, bob)
    ctx.rotate(stomp * .065 - swingF * .22)
    paintSprite(ctx, a, -w / 2, -h, w, h)
    ctx.restore()
    return
  }

  // INFANTRY, WORKERS & HEROES (stride bob, rock, weapon swing/bow draw, worker hammering!)
  const working = isEngineer(u) && (u.workSite || collecting(u))
  const walkBob = moving ? -Math.abs(Math.sin(phase * 1.25)) * 3.8 : Math.sin(simT * 2.6 + u.id) * .9
  const walkTilt = moving ? Math.sin(phase * 1.25) * .07 : 0
  const hammerTilt = working ? Math.sin(simT * 9.5 + u.id) * .16 : 0
  const atkLean = swinging ? (u.enemy ? -swingF * .16 : swingF * .16) : 0
  const atkShift = swinging ? (u.enemy ? -swingF * 6 : swingF * 6) : 0

  ctx.translate(atkShift, walkBob)
  ctx.rotate(walkTilt + hammerTilt + atkLean)
  // Subtle squash-stretch breath / impact hit flash
  if (u.flash > .45) ctx.filter = 'brightness(1.38)'
  paintSprite(ctx, a, -w / 2, -h, w, h)

  // Signature hero weapon & mantle glow FX!
  if (k === 35) {
    // Witch-king of Angmar: blazing fiery Morgul sword ember flame!
    const fp = .75 + .25 * Math.sin(simT * 17 + u.id)
    const g = ctx.createRadialGradient(-w * .36, -h * .68, 2, -w * .36, -h * .68, 24 * fp)
    g.addColorStop(0, '#fff9d6'); g.addColorStop(.32, '#ff731ecc'); g.addColorStop(1, '#ff2e0000')
    ctx.fillStyle = g; ctx.fillRect(-w * .36 - 24, -h * .68 - 24, 48, 48)
  } else if (k === 33) {
    // Aragorn: gleaming silver-cyan Andúril, Flame of the West!
    const ap = .75 + .25 * Math.sin(simT * 8 + u.id)
    const g = ctx.createRadialGradient(w * .36, -h * .72, 1, w * .36, -h * .72, 20 * ap)
    g.addColorStop(0, '#ffffff'); g.addColorStop(.35, '#8ee8ff99'); g.addColorStop(1, '#44b8ff00')
    ctx.fillStyle = g; ctx.fillRect(w * .36 - 20, -h * .72 - 20, 40, 40)
  }

  // Worker construction / salvage spark flashes
  if (working && Math.sin(simT * 10 + u.id) > .65) {
    const sx = u.enemy ? -w * .32 : w * .32, sy = -h * .55
    const sg = ctx.createRadialGradient(sx, sy, 1, sx, sy, 14)
    sg.addColorStop(0, '#fff6cc'); sg.addColorStop(.4, '#ffaa38aa'); sg.addColorStop(1, '#ff6a0000')
    ctx.fillStyle = sg; ctx.fillRect(sx - 14, sy - 14, 28, 28)
  }
  ctx.restore()
}
