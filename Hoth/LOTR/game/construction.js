// Construction & War Barge Fortification crew management for Gondor Masons and Orc Pioneers.
function siteActive(site) {
  return !!site && site.h > 0 && (site.build > 0 || (site.k === 9 && !!site.transform))
}

function workPoint(site, worker) {
  // Curved Minas Tirith City Walls (37) & Wall Trebuchet Bastions (38) are constructed cleanly from the interior city terrace!
  if (site.k === 37 && site.wallSlotId && typeof wallSlotById === 'function') {
    const sl = wallSlotById(site.wallSlotId)
    if (sl) return accessible({ x: sl.approachX, y: sl.approachY })
  }
  if (site.k === 38 && site.trebSlotId && typeof trebSlotById === 'function') {
    const ts = trebSlotById(site.trebSlotId)
    if (ts) return accessible({ x: ts.workX, y: ts.workY })
  }
  if (site.k === 2 && site.wallTowerSlotId && typeof towerSlotById === 'function') {
    const wt = towerSlotById(site.wallTowerSlotId)
    if (wt) return accessible({ x: wt.workX, y: wt.workY })
  }
  if (site.k === 1 && site.archSlotId && typeof archSlotById === 'function') {
    const sl = archSlotById(site.archSlotId)
    if (sl) return accessible({ x: sl.workX, y: sl.workY })
  }
  if (site.k === 0) {
    // Minas Tirith Citadel HQ sits on Level 4 Summit — always anchor Masons cleanly onto the Summit Court!
    const spots = [
      { x: site.x + 58, y: site.y + 44 },
      { x: site.x + 86, y: site.y + 18 },
      { x: site.x + 28, y: site.y + 72 },
      { x: site.x - 42, y: site.y + 56 },
      typeof mtPt === 'function' ? mtPt(132, 2.18) : { x: site.x - 74, y: site.y + 94 }
    ]
    let best = null, bd = Infinity
    for (const sp of spots) {
      const p = accessible(sp)
      const d = dist(worker, p)
      if (d < bd) { bd = d; best = p }
    }
    return best || accessible({ x: site.x + 58, y: site.y + 44 })
  }
  if (site.k === 1 && !site.archSlotId) {
    // The Great Gate: allow Masons to safely repair & extinguish from the inner gate apron (or outer road if outside)!
    const inner = accessible(mtPt(666, 0.56))
    const outer = accessible(mtPt(830, 0.56))
    return (dist(worker, inner) <= dist(worker, outer) + 80) ? inner : outer
  }
  const w = D[site.k][1], h = w * (art[site.k]?.naturalHeight || 1) / (art[site.k]?.naturalWidth || 1)
  const occupied = units.flatMap(v => v !== worker && v.h > 0 ? (v.jobs || []).filter(j => j.site === site).map(j => j.point) : [])
  let best = null, score = Infinity
  for (let row = 0; row < 3; row++) for (let i = -6; i <= 6; i++) {
    const a = i * Math.PI / 12
    const p = { x: site.x + Math.sin(a) * (w * .48 + 18 + row * 28), y: site.y + Math.cos(a) * (h * .26 + 16 + row * 26) + 6 }
    if (p.x < 20 || p.x > MW - 20 || p.y < 20 || p.y > MH - 20 || !openGround[tile(p)] || trenchAt(p, 24)) continue
    const crowded = occupied.some(q => dist(p, q) < 26)
    const cost = dist(worker, p) * .2 + row * 42 + (crowded ? 220 : 0)
    if (cost < score) { score = cost; best = p }
  }
  return best || accessible({ x: site.x, y: site.y + 42 })
}

function clearWork(u) { u.jobs = []; u.workSite = null; u.salvage = null; u._repairPt = null; u.repairing = null }

function isRepairableStructure(site, worker) {
  return !!site && site.h > 0 && !site.build && !D[site.k][3] && site.k !== 8
    && site.enemy === worker.enemy && (site.h < maxHp(site) || !!site.fireBurn)
}

function repairWorkPoint(site, worker) {
  if (worker._repairPt && worker._repairPt.id === site.id) return worker._repairPt.pt
  const pt = workPoint(site, worker)
  worker._repairPt = { id: site.id, pt }
  return pt
}

function canEngineerReachSite(worker, site, wp) {
  if (site.k === 0 && typeof mtLevelAt === 'function' && mtLevelAt(worker) < 4) return false
  if (wp && dist(worker, wp) <= 36) return true
  const reach = (site.k === 0 || site.k === 10 || site.k === 1 || site.k === 37 || site.k === 38 || site.k === 40 || site.wallTowerSlotId)
    ? 178
    : 70 + D[site.k][1] * .36
  return dist(worker, site) <= reach
}

function findNearestRepairTarget(worker, maxDist = 480) {
  let best = null, bestScore = Infinity
  for (let i = 0; i < units.length; i++) {
    const v = units[i]
    if (!isRepairableStructure(v, worker)) continue
    const d = dist(worker, v)
    if (d > maxDist) continue
    // Strongly prioritize burning structures & HQs/Gates first!
    const prio = (v.fireBurn ? -1200 : 0) + ((v.k === 0 || v.k === 10 || v.k === 1) ? -220 : 0)
    const sc = d + prio
    if (sc < bestScore) { bestScore = sc; best = v }
  }
  return best
}

function dispatchEngineersToRepair(workers, site = null) {
  const engs = workers.filter(u => isEngineer(u) && u.h > 0)
  if (!engs.length) return false
  if (typeof MP !== 'undefined' && MP.isGuest()) {
    MP.sendCommand({ type: 'repairDouse', ids: engs.map(u => u.id), siteId: site?.id || 0 })
    return true
  }
  let sent = 0, lastTgt = null
  for (const w of engs) {
    const tgt = (site && isRepairableStructure(site, w)) ? site : findNearestRepairTarget(w, 2600)
    if (!tgt) continue
    clearWork(w)
    w.target = tgt
    w.goal = null
    w._repairPt = { id: tgt.id, pt: workPoint(tgt, w) }
    sent++
    lastTgt = tgt
  }
  if (sent && lastTgt && unitSide(engs[0]) === activeSide) {
    const nm = lastTgt.k === 1 && lastTgt.archSlotId ? 'Level ' + (lastTgt.archLvl || 2) + ' Archway Gate' : D[lastTgt.k][0]
    say((engs[0].k === 16 ? 'Mason' : 'Pioneer') + (sent > 1 ? 's' : '') + ' dispatched to ' + (lastTgt.fireBurn ? 'extinguish fire & repair ' : 'repair ') + nm + '!')
  }
  return sent > 0
}

function performEngineerRepair(u, target, side, dt) {
  const mh = maxHp(target)
  const hadFire = !!target.fireBurn
  const damaged = target.h < mh - 0.1
  if (!hadFire && !damaged) {
    u.repairing = null; u._repairPt = null; u.target = null
    return false
  }
  const ty = target.y + (typeof terrainOffset === 'function' ? terrainOffset(target) : 0)
  u._repFxAcc = (u._repFxAcc || 0) + dt
  if (hadFire) {
    // 1. Extinguish fire immediately suppresses 85% of burn DPS and puts flames out in ~2.0s per Mason (free, no iron)!
    target._dousingUntil = t + 0.35
    target.fireBurn.douse = (target.fireBurn.douse || 0) + dt / 2.0
    u.repairing = 'douse'
    if (u._repFxAcc >= 0.18) {
      u._repFxAcc = 0
      if (typeof spawnSmokePuff === 'function') {
        for (let i = 0; i < 2; i++) {
          spawnSmokePuff(
            target.x + (Math.random() - .5) * D[target.k][1] * .45,
            ty - 14 - Math.random() * 26,
            (Math.random() - .5) * 26, -32 - Math.random() * 28,
            9, 28, 0.72, 'grey', 0.54
          )
        }
      }
      if (typeof heroFX !== 'undefined') {
        heroFX.push({ type: 'ring', x: target.x, y: ty - 8, r: Math.min(72, D[target.k][1] * .42), color: '#8ee8ff', start: t, dur: .34 })
      }
    }
    if (target.fireBurn.douse >= 1) {
      target.fireBurn = null
      target.catapultFireHits = 0
      if (typeof spawnSmokePuff === 'function') {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * 6.283
          spawnSmokePuff(
            target.x + Math.cos(a) * 18, ty - 16,
            Math.cos(a) * 34, -36 - Math.random() * 30,
            12, 36, 0.95, 'grey', 0.62
          )
        }
      }
      if (unitSide(u) === activeSide) {
        const nm = target.k === 1 && target.archSlotId ? 'Level ' + (target.archLvl || 2) + ' Archway Gate' : D[target.k][0]
        say(nm + ' fire extinguished!')
      }
    }
  }
  if (damaged) {
    // 2. Brisk, scaling structural & HQ repair (68+ HP/s; 3.4% maxHp/s for huge HQs/fortified gates; 55% fallback if out of Iron!)
    const baseRate = Math.max(68, mh * 0.034)
    const ironNeed = dt * 0.65
    let effRate = baseRate
    if (eco[side].metal >= ironNeed) {
      eco[side].metal -= ironNeed
    } else {
      effRate *= 0.55
    }
    target.h = Math.min(mh, target.h + effRate * dt)
    if (!hadFire) {
      u.repairing = 'repair'
      if (u._repFxAcc >= 0.34) {
        u._repFxAcc = 0
        if (typeof spawnSpark === 'function') {
          for (let i = 0; i < 3; i++) {
            spawnSpark(
              u.x + Math.cos(u.facing) * 14 + (Math.random() - .5) * 10,
              u.y + (typeof terrainOffset === 'function' ? terrainOffset(u) : 0) - 16,
              (Math.random() - .5) * 44, -34 - Math.random() * 44, 0.28, 1.5
            )
          }
        }
      }
    }
  }
  if (!target.fireBurn && target.h >= mh - 0.1) {
    target.h = mh
    u.repairing = null; u._repairPt = null; u.target = null
    if (typeof SFX !== 'undefined' && unitSide(u) === activeSide) SFX.ui('complete', { side })
  }
  return true
}
function assignBuild(u, site, append) {
  if (!append) clearWork(u)
  u.goal = null; u.target = null; u.boardTarget = null
  u.jobs ??= []
  if (!u.jobs.some(j => j.site === site)) u.jobs.push({ site, point: workPoint(site, u) })
}

function validJobs(u) {
  if (u.jobs) u.jobs = u.jobs.filter(j => siteActive(j.site) && j.site.enemy === u.enemy)
  return u.jobs?.[0]
}

function approachSite(u, dt) {
  const job = validJobs(u)
  if (!job) return false
  if (dist(u, job.point) > 10) terrainMove(u, job.point, D[u.k][3], dt, false)
  else turn(u, job.site, dt)
  return true
}

function buildRate(n) { return n ? 1 + .55 * (n - 1) : 0 }

function completeTransform(site, crew) {
  const targetK = site.transform.targetK
  const prevRatio = clamp(site.h / D[9][2], .78, 1)
  site.k = targetK
  site.transform = null
  site.h = Math.round(maxHp(site) * prevRatio)
  site.queue = [10, 11, 12, 13].includes(targetK) ? [] : undefined
  if (eco.mordor?.stats) eco.mordor.stats.built++
  for (const u of crew) { u.workSite = null; validJobs(u) }
  if (typeof heroFX !== 'undefined') heroFX.push({ type: 'ring', x: site.x, y: site.y, r: D[targetK][1] * .62, color: '#ff8a34', start: t, dur: .9 })
  if (typeof SFX !== 'undefined') SFX.ui('complete', { side: 'mordor' })
  cache = ''
  if (activeSide === 'mordor' || matchMode === 'versus') {
    const extra = targetK === 10 ? ' — Call more Lake Barges or build Orc War Pits & Foundry!' : targetK === 11 ? ' — Eye-Fire Beam defense, Nazgûl Fellbeasts & Winged Terror Raid unlocked!' : targetK === 12 ? ' — Orc Warriors, Pikemen & Archers ready!' : targetK === 13 ? ' — Trolls, Ballistas, Mûmakil & GROND online!' : ''
    say(D[targetK][0] + ' fortified' + extra)
  }
}

function updateConstruction(dt) {
  const crews = new Map()
  for (const u of units) {
    if (!isEngineer(u)) continue
    u.workSite = null
    const job = validJobs(u)
    if (!job || u.h <= 0 || dist(u, job.point) > 20) continue
    u.workSite = job.site
    if (!crews.has(job.site)) crews.set(job.site, [])
    crews.get(job.site).push(u)
  }
  for (const [site, crew] of crews) {
    const step = dt * buildRate(crew.length)
    if (site.k === 9 && site.transform) {
      site.transform.left = Math.max(0, site.transform.left - step)
      if (!site.transform.left) completeTransform(site, crew)
    } else if (site.build > 0) {
      site.build = Math.max(0, site.build - step)
      if (!site.build) finishConstruction(site, crew)
    }
  }
  // Wall Trebuchets (38) placed from a completed Siege Workshop slowly assemble via Siege Crew even if Masons are busy!
  for (const site of units) {
    if (site.k !== 38 || site.h <= 0 || !site.build || crews.has(site)) continue
    if (typeof hasGoodBuilding === 'function' && hasGoodBuilding(6)) {
      site.build = Math.max(0, site.build - dt * .48)
      if (!site.build) finishConstruction(site, [])
    }
  }
}

function finishConstruction(site, crew) {
  const bSide = unitSide(site)
  if (eco[bSide]?.stats) eco[bSide].stats.built++
  for (const u of crew) { u.workSite = null; validJobs(u) }
  if ((site.k === 37 || (site.k === 1 && !site.archSlotId)) && typeof rebuildNavGrid === 'function') rebuildNavGrid()
  if (typeof heroFX !== 'undefined') heroFX.push({ type: 'ring', x: site.x, y: site.y + (typeof terrainOffset === 'function' ? terrainOffset(site) : 0), r: D[site.k][1] * .58, color: bSide === 'mordor' ? '#ff8432' : '#ffe38a', start: t, dur: .75 })
  if (bSide === activeSide) {
    const extra = site.k === 37 ? ' — Archers can now mount this wall!' : site.k === 38 ? ' — Ready to rain boulders across Pelennor Fields!' : (site.k === 1 && site.archSlotId) ? ' — Seals stairway against Mordor!' : ' complete!'
    say((site.k === 1 && site.archSlotId ? 'Level ' + (site.archLvl || 2) + ' Archway Gate' : D[site.k][0]) + (extra.startsWith(' —') ? ' complete' + extra : extra))
    if (typeof SFX !== 'undefined') SFX.ui('complete', { side: bSide })
  }
  cache = ''
}

function siteStatus(site) {
  const staff = units.filter(u => u.h > 0 && isEngineer(u) && u.enemy === site.enemy)
  const n = staff.filter(u => u.workSite === site).length
  const pct = Math.floor(100 * (1 - site.build / D[site.k][8])) + '% · '
  if (n) return pct + n + (n === 1 ? ' builder' : ' builders') + ' · ' + Math.ceil(site.build / buildRate(n)) + 's'
  if (staff.some(u => u.jobs?.[0]?.site === site)) return pct + 'Builders en route'
  return pct + 'Paused · Assign a builder'
}

function transformStatus(site) {
  const tr = site.transform; if (!tr) return ''
  const staff = units.filter(u => u.h > 0 && u.k === 22)
  const n = staff.filter(u => u.workSite === site).length
  const pct = Math.floor(100 * (1 - tr.left / tr.total)) + '%'
  const lbl = 'Fortifying → ' + D[tr.targetK][0] + ' · ' + pct + ' · '
  if (n) return lbl + n + (n === 1 ? ' pioneer' : ' pioneers') + ' · ' + Math.ceil(tr.left / buildRate(n)) + 's'
  if (staff.some(u => u.jobs?.[0]?.site === site)) return lbl + 'Orc Pioneers en route'
  return lbl + 'Paused · Assign an Orc Pioneer'
}

function engineerStatus(u) {
  const site = u.jobs[0].site
  if (site.k === 9 && site.transform) return (u.workSite ? 'Fortifying into ' : 'Marching to fortify ') + D[site.transform.targetK][0]
  return (u.workSite ? 'Building ' : 'Marching to build ') + D[site.k][0] + (u.jobs.length > 1 ? ' · ' + (u.jobs.length - 1) + ' queued' : '')
}

function drawWorkOrders() {
  for (const u of units) {
    const j = u.jobs?.[0]
    if (!j || u.workSite || (!sel.includes(j.site) && !sel.includes(u))) continue
    const dark = u.enemy
    c.save(); c.setLineDash([5 / s, 5 / s]); c.lineDashOffset = -t * 10 / s
    c.strokeStyle = dark ? '#b84828' : '#58a8c8'; c.lineWidth = 1.6 / s
    c.beginPath(); c.moveTo(u.x, u.y + 10); c.lineTo(j.point.x, j.point.y + 10); c.stroke()
    c.setLineDash([]); ellipse(j.point.x, j.point.y + 10, 6, 3, dark ? '#ff9858' : '#9ce8ff', dark ? '#8c321c' : '#2c6882')
    c.restore()
  }
}
