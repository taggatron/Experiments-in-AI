// War Supply Stockpile harvesting for Gondor Masons & Orc Pioneers.
const haulSeconds = 2.0

function collecting(u) {
  return u.h > 0 && u.salvage && u.target === u.salvage.site && !u.workSite && !u.moving
}

function collectIron(u, site, dt) {
  const side = unitSide(u)
  if (u.salvage?.site !== site) {
    u.salvage = { site, elapsed: 0, total: 0, receipt: null }
  }
  const rate = yieldRate(site, side)
  const job = u.salvage, amount = dt * rate
  eco[side].metal += amount
  if (eco[side]?.stats) eco[side].stats.ironEarned += amount
  job.total += amount; job.elapsed += dt; job.tick = t
  if (job.elapsed + 1e-9 >= haulSeconds) {
    job.elapsed = Math.max(0, job.elapsed - haulSeconds)
    const delivered = haulSeconds * rate
    job.total -= delivered
    job.receipt = { time: t, amount: delivered }
    if (side === activeSide && typeof SFX !== 'undefined') SFX.economy('iron', u.x, u.y)
  }
}

function drawSalvage() {
  for (const u of units) {
    if (!collecting(u) || Math.abs(u.x - cam.x) > W / (2 * s) + 140 || Math.abs(u.y - cam.y) > H / (2 * s) + 140) continue
    const { receipt } = u.salvage
    if (receipt && t - receipt.time < 1.1 && unitSide(u) === activeSide) {
      const age = t - receipt.time
      c.save()
      c.translate(u.x, u.y + terrainOffset(u) - 48 - age * 18)
      c.scale(1 / s, 1 / s)
      c.globalAlpha = Math.min(1, (1.1 - age) * 3)
      c.font = 'bold 13px Arial'; c.textBaseline = 'middle'
      const label = '+' + receipt.amount + ' iron', width = c.measureText(label).width + 32
      c.fillStyle = u.enemy ? '#241212ee' : '#122130ee'
      c.beginPath(); c.roundRect(-width / 2, -12, width, 24, 5); c.fill()
      if (ironIconArt.naturalWidth) c.drawImage(ironIconArt, -width / 2 + 6, -8, 16, 16)
      c.fillStyle = u.enemy ? '#ffd8a8' : '#d2f0ff'
      c.fillText(label, -width / 2 + 26, 1)
      c.restore()
    }
  }
}
