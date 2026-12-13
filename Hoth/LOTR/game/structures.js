// Ambient torchlight, White Tower Beacon flames, Mordor furnace embers, Nazgûl Eye spire fire,
// damage smoke plumes, and HQ Level II / III tier badges.
function structureFX(c, u, x, y, w, h, t) {
  if (!u.id || u.build) return
  const phase = t + u.id * .237, alpha = c.globalAlpha
  c.save()
  c.translate(x, y)

  function flame(px, py, r, col = '#ff7b24', a = .72) {
    const flick = .84 + .16 * Math.sin(phase * 15 + px * 19) + .09 * Math.cos(phase * 23 + py * 11)
    const X = px * w, Y = py * h, R = r * w * flick
    c.globalAlpha = alpha * Math.min(1, a * flick)
    if (typeof drawCachedGlow === 'function') {
      drawCachedGlow(c, X, Y, R, col, '#fff9d6')
    } else {
      const g = c.createRadialGradient(X, Y, 0, X, Y, R)
      g.addColorStop(0, '#fff9d6'); g.addColorStop(.26, col); g.addColorStop(1, col + '00')
      c.fillStyle = g; c.fillRect(X - R, Y - R, 2 * R, 2 * R)
    }
  }

  function plume(px, py, dark) {
    const col = dark ? '#1c1816' : '#8a8278'
    const hasCache = typeof drawCachedGlow === 'function'
    for (let i = 0; i < 6; i++) {
      const q = (phase * (dark ? .34 : .46) + i * (1 / 6)) % 1
      const dx = q * (.16 + .04 * Math.sin(i * 11 + phase * 2))
      const X = (px + dx) * w, Y = (py - q * .36) * h, R = (.022 + q * .085) * w
      c.globalAlpha = alpha * Math.sin(q * Math.PI) * (dark ? .44 : .24)
      if (hasCache) {
        drawCachedGlow(c, X, Y, R, col, col)
      } else {
        const g = c.createRadialGradient(X, Y, 0, X, Y, R)
        g.addColorStop(0, col); g.addColorStop(1, col + '00')
        c.fillStyle = g; c.fillRect(X - R, Y - R, 2 * R, 2 * R)
      }
    }
  }

  function tierBadge(lvl, dark) {
    if (lvl < 2) return
    const isMax = lvl >= (dark ? 4 : 3)
    c.save(); c.globalAlpha = alpha * .95
    const bx = w * .5, by = h * .05
    c.fillStyle = lvl === 4 ? '#380e08f0' : dark ? '#2a1210ee' : '#122234ee'
    c.strokeStyle = lvl === 4 ? '#ff6420' : isMax ? '#ffd866' : dark ? '#ff7c3a' : '#82dcff'
    c.lineWidth = lvl === 4 ? 2.1 : 1.6
    c.beginPath(); c.roundRect(bx - 28, by - 10, 56, 18, 4); c.fill(); c.stroke()
    c.fillStyle = isMax ? '#ffe88a' : '#fff'
    c.font = 'bold 10px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.fillText('LV ' + lvl + (isMax ? ' ★' : ''), bx, by - 1)
    c.restore()
  }

  const k = u.k
  if (k === 0) {
    // Minas Tirith Citadel: burning Beacon of Gondor atop the White Tower of Ecthelion!
    flame(.495, .04, .10, '#ffaa32', .92)
    flame(.79, .78, .055, '#ffbb52', .55)
    const lvl = eco.gondor.baseLevel
    if (lvl >= 2) flame(.50, .42, .26, '#84dcff', .14)
    if (lvl >= 3) flame(.50, .30, .24, '#ffe282', .18)
    tierBadge(lvl, false)
  } else if (k === 1) {
    // The Great Gate torches
    flame(.52, .45, .06, '#ffaa38', .6)
    flame(.84, .34, .06, '#ffaa38', .6)
  } else if (k === 7) {
    // Eagles' Eyrie: roaring Gondor mountain fire beacon!
    flame(.56, .16, .16, '#ff8624', .95)
    plume(.56, .10, false)
  } else if (k === 9) {
    // Moored Mordor War Barge braziers
    flame(.36, .62, .08, '#ff6818', .85)
    flame(.78, .35, .08, '#ff6818', .85)
  } else if (k === 10) {
    // Mordor War Camp HQ: glowing molten furnace gate & Eye banners!
    flame(.31, .76, .16, '#ff5c18', .88)
    plume(.52, .24, true)
    const lvl = eco.mordor.baseLevel
    if (lvl >= 2) flame(.50, .48, .28, '#ff4818', .15)
    if (lvl >= 3) flame(.50, .35, .24, '#ffaa34', .20)
    if (lvl >= 4) flame(.50, .30, .34, '#ff4e14', .28)
    tierBadge(lvl, true)
  } else if (k === 11) {
    // Nazgûl Aerie (Dark Spire): blazing lidless Eye-fire crown (flares fiercely when channeling Eye-Fire Beam!)
    const beaming = (u.beamUntil || 0) > t
    flame(.496, .154, beaming ? .34 : .22, beaming ? '#ff3a0c' : '#ff5210', beaming ? 1.0 : .98)
    if (beaming) flame(.496, .154, .18, '#ffd24c', .95)
    plume(.50, .10, true)
  } else if (k === 12) {
    // Orc War Pits: smoldering subterranean pit glow & smoke
    flame(.52, .56, .24, '#ff3a10', .52)
    plume(.52, .42, true)
  } else if (k === 13) {
    // Siege & Harad Foundry: roaring molten hearth & smokestack!
    flame(.42, .72, .18, '#ff6c1a', .92)
    plume(.82, .12, true)
  } else if (k === 14) {
    // Mordor Watchtower fire brazier
    flame(.72, .52, .11, '#ff6c1a', .9)
  } else if (k === 15) {
    // Dark Forge molten brazier
    flame(.50, .46, .28, '#ff5514', .88)
    plume(.50, .34, true)
  } else if (k === 40) {
    // Fiery Chasm of Udûn: crisp molten abyss glow preserving pit chains/cracks, blazing braziers & volcanic smoke!
    const erupting = (u.emergeUntil || 0) > t
    const boost = erupting ? 1.32 : 1.0
    flame(.50, .60, .24 * boost, '#ff5410', erupting ? .56 : .38)
    flame(.49, .64, .14 * boost, '#ffaa28', erupting ? .60 : .42)
    // Iron gate braziers & lava falls along upper rim
    flame(.28, .26, .065, '#ff7218', .66)
    flame(.70, .25, .075, '#ff7218', .70)
    flame(.87, .32, .055, '#ff6818', .58)
    plume(.50, .46, true)
    if (erupting) plume(.46, .52, true)
  }

  // Watchtower Flaming Volley active halo!
  if ((k === 2 || k === 14) && u.rapidUntil > t) {
    flame(.50, .28, .26, '#ff9828', .95)
  }

  // Heavy dark smoke when damaged below 45% HP
  if (u.h < maxHp(u) * .45 && k !== 8) plume(.48, .42, true)
  c.restore()
}
