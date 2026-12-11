const path = require('path')
const url = require('url')

function loadPlaywright() {
  const candidates = [
    path.join(process.env.HOME, '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'),
    'playwright'
  ]
  for (const c of candidates) { try { return require(c) } catch {} }
  throw new Error('Playwright not found')
}

const { chromium } = loadPlaywright()
const htmlPath = path.resolve(__dirname, 'Battle of Minas Tirith.html')
const outDir = path.resolve(__dirname, 'art-raw')

;(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push('CONSOLE: ' + msg.text()) })

  try {
    await page.goto(url.pathToFileURL(htmlPath).href)
    await page.waitForTimeout(700)

    // 1. Verify Expanded 7200x4000 Map + Distant River Anduin + War Barge Crossing Upright
    const step1 = await page.evaluate(() => {
      startMatch('mordor')
      advanceTime(2300)
      const L = landings[0]
      cam = { x: L.x + 120, y: L.y - 70 }; zoom = 1.75; view(); draw()
      return {
        MW, MH,
        mtToRiverDist: Math.round(dist(MT, L)),
        phase: landingPhase(),
        bargeCount: landings.length,
        landingX: Math.round(L.x), landingY: Math.round(L.y),
        westOfRiver: isWestOfRiver(L),
        startWalls: units.filter(u => u.k === 37).length,
        startMountedArchers: units.filter(u => u.mountedWallId).length
      }
    })
    console.log('1. Larger Map + Distant River Barge:', JSON.stringify(step1))
    if (step1.MW !== 7200 || step1.MH !== 4000 || step1.mtToRiverDist < 2800 || step1.phase !== 'Crossing River Anduin' || !step1.westOfRiver) {
      throw new Error('Larger map / distant river check failed: ' + JSON.stringify(step1))
    }
    await page.screenshot({ path: path.join(outDir, 'v2_1_barge_upright.png') })

    // 2. Verify Bridge Lowering + Disembarking Orcs
    const step2 = await page.evaluate(() => {
      advanceTime(Math.max(0, (4.18 - t) * 1000))
      const phaseMid = landingPhase()
      advanceTime(2300)
      const orcsOnLand = units.filter(u => u.enemy && D[u.k][3]).length
      return { phaseMid, orcsOnLand }
    })
    console.log('2. Bridge Lowering + Disembark:', JSON.stringify(step2))
    if (step2.phaseMid !== 'Lowering Bridge' || step2.orcsOnLand < 2) throw new Error('Barge bridge/disembark failed: ' + JSON.stringify(step2))

    // 3. Verify Larger Multi-Level Minas Tirith + Stairs Traversal + Jutting Prow
    const step3 = await page.evaluate(() => {
      startMatch('gondor')
      eco.gondor.cash = 5000; eco.gondor.metal = 3000; eco.gondor.baseLevel = 3
      const mason = units.find(u => u.k === 16)
      sel = [mason]

      const s1a = MT_CITY_SLOTS.find(sl => sl.lvl === 1 && sl.a > 1.3)
      const s2a = MT_CITY_SLOTS.find(sl => sl.lvl === 2 && sl.a > 1.0 && sl.a < 2.0)
      const s3a = MT_CITY_SLOTS.find(sl => sl.lvl === 3 && sl.a > 2.4)
      const vL1 = validSite(s1a, 3), vL2 = validSite(s2a, 4), vL3 = validSite(s3a, 7)

      const climber = add(33, MT.x + 800, MT.y + 420) // Level 0 Pelennor outside Great Gate!
      const visited = new Set([mtLevelAt(climber)])
      climber.goal = { x: MT.x, y: MT.y + 30 } // Level 4 Summit
      for (let i = 0; i < 52; i++) {
        advanceTime(1000)
        visited.add(mtLevelAt(climber))
      }
      const lvlSummit = mtLevelAt(climber)
      const prowPt = { x: MT.x + Math.cos(MT.prowAng) * 420, y: MT.y + Math.sin(MT.prowAng) * 420 * MT.ry }
      climber.goal = prowPt
      advanceTime(9000)
      return { vL1, vL2, vL3, lvlSummit, visited: [...visited].sort(), onProw: isOnProwDeck(climber) }
    })
    console.log('3. Bigger Minas Tirith + Stairs + Prow:', JSON.stringify(step3))
    if (!step3.vL1 || !step3.vL2 || !step3.vL3 || step3.lvlSummit !== 4 || !step3.onProw || step3.visited.length < 5) {
      throw new Error('Minas Tirith multi-level traversal failed: ' + JSON.stringify(step3))
    }

    // 4. Verify Full Gondor Outer Black Wall + Multi-Level Wall Building & Breach Sealing!
    const step4 = await page.evaluate(() => {
      startMatch('gondor')
      eco.gondor.cash = 6000; eco.gondor.metal = 4000; eco.gondor.baseLevel = 3

      // All 5 Level 1 outer Black Wall segments MUST start built around the base of Minas Tirith when playing as Gondor!
      const l1Ids = ['w1_ne', 'w1_e', 'w1_se', 'w1_s', 'w1_sw']
      const allOuterWallsStartBuilt = l1Ids.every(isWallSlotBuilt)
      const prowTowerRemoved = !towerSlotById('wt2_e') && !units.some(u => u.wallTowerSlotId === 'wt2_e')

      // Capture fresh 1P Gondor start overview showing the unbroken outer Black Wall & clean Prow!
      tour = null; mode = ''; sel = []
      cam = { x: MT.x + 80, y: MT.y + 80 }; zoom = 0.78; view(); draw(true)
      return { allOuterWallsStartBuilt, prowTowerRemoved, startOuterWalls: l1Ids.filter(isWallSlotBuilt).length }
    })
    await page.screenshot({ path: path.join(outDir, 'v8_gondor_start_full_outer_wall.png') })

    const step4b = await page.evaluate(() => {
      const mason = units.find(u => u.k === 16)
      sel = [mason]

      // Simulate Sauron breaching w1_ne so we test dynamic breach opening AND mason breach rebuilding!
      const w1ne = wallUnitOnSlot('w1_ne')
      if (w1ne) { w1ne.h = 0; advanceTime(100) }

      const sl1 = wallSlotById('w1_ne') // breached L1 outer black wall
      const sl2 = wallSlotById('w2_se') // unbuilt L2 middle white wall
      const sl3 = wallSlotById('w3_e')  // unbuilt L3 upper citadel wall

      // Breached L1 outer wall slot should be passable until refortified!
      const openBeforeBuild = openGround[tile({ x: sl1.x, y: sl1.y })] === 1
      const canPlaceL1 = validSite(sl1, 37)
      const canPlaceL2 = validSite(sl2, 37)
      const canPlaceL3 = validSite(sl3, 37)

      // Rebuild breached L1 wall + build L2 & L3 walls in parallel via order()!
      const masons = units.filter(u => u.k === 16)
      const targets = [sl1, sl2, sl3, wallSlotById('w2_ne'), wallSlotById('w3_se')]
      targets.forEach((sl, idx) => {
        sel = [masons[idx % masons.length]]
        mode = '37'
        order({ x: sl.x, y: sl.y }, null)
      })
      // Advance simulation so Masons climb stairs & finish building Level 1, 2 & 3 walls!
      for (let i = 0; i < 65; i++) advanceTime(1000)

      const builtL1 = isWallSlotBuilt('w1_ne')
      const builtL2 = isWallSlotBuilt('w2_se')
      const builtL3 = isWallSlotBuilt('w3_e')
      const blockedAfterBuild = openGround[tile({ x: sl1.x, y: sl1.y })] === 0

      return {
        openBeforeBuild, canPlaceL1, canPlaceL2, canPlaceL3,
        builtL1, builtL2, builtL3, blockedAfterBuild,
        totalWallsBuilt: units.filter(u => u.k === 37 && !u.build).length
      }
    })
    console.log('4. Full Gondor Outer Wall + Breach Sealing:', JSON.stringify({ ...step4, ...step4b }))
    if (!step4.allOuterWallsStartBuilt || !step4.prowTowerRemoved || !step4b.openBeforeBuild || !step4b.canPlaceL1 || !step4b.canPlaceL2 || !step4b.canPlaceL3 || !step4b.builtL1 || !step4b.builtL2 || !step4b.builtL3 || !step4b.blockedAfterBuild) {
      throw new Error('Wall building verification failed: ' + JSON.stringify({ ...step4, ...step4b }))
    }

    // 5. Verify Archers Mounting Walls (Elevation, Range Bonus, 45% Cover, Melee Immunity) + Wall Trebuchet Spaces (Locked until Siege Workshop!)
    const step5 = await page.evaluate(() => {
      // Continuing from the richly walled Minas Tirith built in step 4!
      const wL1E = wallUnitOnSlot('w1_e')
      const wL1SE = wallUnitOnSlot('w1_se')
      const wL2E = wallUnitOnSlot('w2_e')
      const wL2SE = wallUnitOnSlot('w2_se')
      const wL3E = wallUnitOnSlot('w3_e')

      // Check Wall Trebuchet placement BEFORE Siege Workshop -> MUST BE LOCKED!
      const ts1 = trebSlotById('treb_w1_e')
      const ts2 = trebSlotById('treb_w2_e')
      const ts3 = trebSlotById('treb_w3_e')
      const lockedBeforeWorkshop = !validSite(ts1, 38) && !validSite(ts2, 38)

      // Build Minas Tirith City Buildings across Levels 1, 2 & 3 including Siege Workshop (6)!
      const s1a = MT_CITY_SLOTS.find(sl => sl.lvl === 1 && sl.a > 1.3)
      const s1b = MT_CITY_SLOTS.find(sl => sl.lvl === 1 && sl.a > 1.8)
      const s2a = MT_CITY_SLOTS.find(sl => sl.lvl === 2 && sl.a > 1.0 && sl.a < 1.6)
      const s2b = MT_CITY_SLOTS.find(sl => sl.lvl === 2 && sl.a > 2.5)
      const s3a = MT_CITY_SLOTS.find(sl => sl.lvl === 3 && sl.a > 2.4)
      add(3, s1a.x, s1a.y) // Barracks L1
      add(5, s1b.x, s1b.y) // Rohan Stables L1
      add(4, s2a.x, s2a.y) // Archery Range L2
      const ws = add(6, s2b.x, s2b.y) // Siege Workshop L2!
      add(7, s3a.x, s3a.y) // Eagles' Eyrie L3

      // Check Wall Trebuchet placement AFTER Siege Workshop -> MUST UNLOCK on built walls & remain locked on unbuilt wall!
      const unlockedAfterWorkshop = validSite(ts1, 38) && validSite(ts2, 38) && validSite(ts3, 38)
      const unbuiltWallTs = MT_TREB_SLOTS.find(ts => !isWallSlotBuilt(ts.wallSlotId))
      const lockedOnUnbuiltWall = unbuiltWallTs ? !validSite(unbuiltWallTs, 38) : true

      // Capture screenshot of Wall Trebuchet placement mode showing glowing Wall Trebuchet Bastion Pads!
      sel = [ws]; mode = '38'; mouse = { x: ts2.x, y: ts2.y }
      cam = { x: MT.x + 250, y: MT.y + 80 }; zoom = 1.0; view(); draw()
      return { lockedBeforeWorkshop, unlockedAfterWorkshop, lockedOnUnbuiltWall }
    })
    console.log('5. Wall Trebuchet Unlock (Siege Workshop Prereq):', JSON.stringify(step5))
    if (!step5.lockedBeforeWorkshop || !step5.unlockedAfterWorkshop || !step5.lockedOnUnbuiltWall) {
      throw new Error('Wall Trebuchet Siege Workshop prerequisite failed: ' + JSON.stringify(step5))
    }
    await page.screenshot({ path: path.join(outDir, 'v4_3_treb_placement_hud.png') })

    // 6. Place Wall Trebuchets on Levels 1, 2 & 3 Walls + Mount Archers & Legolas on Walls + Live Siege Battle!
    const step6 = await page.evaluate(() => {
      mode = ''
      // Place & finish Wall Trebuchets on Level 1, Level 2 & Level 3 walls via order()!
      const ws = units.find(u => u.k === 6)
      for (const id of ['treb_w1_e', 'treb_w1_se', 'treb_w2_e', 'treb_w3_e']) {
        const ts = trebSlotById(id)
        sel = [ws]; mode = '38'
        order({ x: ts.x, y: ts.y }, null)
      }
      // Complete construction
      for (let i = 0; i < 30; i++) advanceTime(1000)
      const trebsBuilt = units.filter(u => u.k === 38 && !u.build)

      // Spawn Gondor Archers + Legolas and order them onto the Level 1, Level 2 & Level 3 walls!
      const archers = []
      for (let i = 0; i < 8; i++) archers.push(add(19, mtPt(640, 0.25 + i * 0.14).x, mtPt(640, 0.25 + i * 0.14).y))
      const leg = add(32, mtPt(455, 0.24).x, mtPt(455, 0.24).y)

      orderMountWall(archers.slice(0, 3), wallUnitOnSlot('w1_e'))
      orderMountWall(archers.slice(3, 6), wallUnitOnSlot('w1_se'))
      orderMountWall([archers[6], archers[7], leg], wallUnitOnSlot('w2_e'))

      // Advance so archers walk to the stone parapet steps and climb ONTO the walls!
      for (let i = 0; i < 14; i++) advanceTime(1000)

      const mountedCount = units.filter(u => u.mountedWallId && u.h > 0).length
      const sampleArch = archers.find(a => a.mountedWallId)
      const legMounted = !!leg.mountedWallId

      // Verify Wall Parapet Cover (45% damage reduction vs Orc Archer arrow)!
      const orcArch = add(25, MT.x + 940, MT.y + 260)
      const groundArch = add(19, MT.x + 820, MT.y + 260)
      const dmgGround = dealDamage(orcArch, groundArch, 20)
      const dmgMounted = sampleArch ? dealDamage(orcArch, sampleArch, 20) : 20
      const mountedRangeBonus = sampleArch ? mtRangeBonus(sampleArch) : 0

      // Now stage an epic Mordor Siege Assault outside the Great Gate & Causeway so Mounted Archers rain arrows
      // AND Wall Trebuchets hurl flaming stone boulders across the Pelennor Fields!
      started = true
      const assaultPts = [
        [29, MT.x + 920, MT.y + 430], [28, MT.x + 1020, MT.y + 320], [26, MT.x + 870, MT.y + 340], [26, MT.x + 930, MT.y + 520],
        [23, MT.x + 830, MT.y + 390], [23, MT.x + 860, MT.y + 470], [24, MT.x + 900, MT.y + 280], [25, MT.x + 980, MT.y + 400],
        [30, MT.x + 860, MT.y + 200], [35, MT.x + 970, MT.y + 460]
      ]
      for (const [k, x, y] of assaultPts) add(k, x, y)
      // Also put Gandalf the White on the Jutting Prow!
      const gand = add(36, MT.x + Math.cos(MT.prowAng) * 410, MT.y + Math.sin(MT.prowAng) * 410 * MT.ry)

      // Advance combat 2.4s so Trebuchet boulders & mounted wall archer arrows are visibly mid-flight!
      let bouldersFired = 0
      for (let i = 0; i < 24; i++) {
        advanceTime(100)
        bouldersFired = Math.max(bouldersFired, projectiles.filter(p => p.kind === 'boulder').length)
      }

      tour = null
      cam = { x: MT.x + 510, y: MT.y + 220 }; zoom = 0.94; sel = [sampleArch || trebsBuilt[0]]; view(); draw()
      return {
        trebsBuilt: trebsBuilt.length,
        mountedCount, legMounted,
        mountedElev: sampleArch?.elevation || 0,
        mountedRangeBonus,
        dmgGround: +dmgGround.toFixed(1),
        dmgMounted: +dmgMounted.toFixed(1),
        bouldersFired,
        gandalfOnProw: isOnProwDeck(gand)
      }
    })
    console.log('6. Wall Archers + Wall Trebuchets Live Siege:', JSON.stringify(step6))
    if (step6.trebsBuilt < 4 || step6.mountedCount < 8 || !step6.legMounted || step6.mountedRangeBonus < 110 || step6.dmgMounted >= step6.dmgGround * 0.65 || step6.bouldersFired < 1) {
      throw new Error('Wall archer / Trebuchet live siege check failed: ' + JSON.stringify(step6))
    }
    await page.screenshot({ path: path.join(outDir, 'v4_1_minas_tirith_walls_archers_trebuchets.png') })

    // 7. Verify Gandalf the White Lv3 + Anti-Nazgûl still works cleanly!
    const step7 = await page.evaluate(() => {
      const g = units.find(u => u.k === 36)
      const naz = add(30, g.x + 150, g.y)
      const orc = add(23, g.x + 150, g.y + 40)
      const dOrc = Math.round(dealDamage(g, orc, 52))
      const dNaz = Math.round(dealDamage(g, naz, 52))
      // Temporarily mark Gandalf dead so canTrainHero checks Citadel Level 1 vs Level 3 unlock!
      const savedH = g.h; g.h = 0
      eco.gondor.baseLevel = 1
      const l1 = !!canTrainHero('gondor', 36)
      eco.gondor.baseLevel = 3
      const l3 = canTrainHero('gondor', 36) === ''
      g.h = savedH
      return { l1, l3, dOrc, dNaz }
    })
    console.log('7. Gandalf Lv3 + Anti-Nazgûl Regression:', JSON.stringify(step7))
    if (!step7.l1 || !step7.l3 || step7.dNaz !== 130) throw new Error('Gandalf regression: ' + JSON.stringify(step7))

    // 8. Verify Wall-Embedded Watchtowers (starting + building MORE Watchtowers into Levels 1, 2 & 3 walls!)
    const step8 = await page.evaluate(() => {
      // The socket construction check starts before the siege, with its supporting walls in place.
      startMatch('gondor')
      for (const id of ['w2_se', 'w3_e']) placeWallOnSlot(wallSlotById(id))
      rebuildNavGrid()
      // Check starting embedded wall towers and build 3 MORE right into open Level 1, 2 & 3 wall sockets!
      const startWallTowers = units.filter(u => u.k === 2 && u.wallTowerSlotId && !u.build)
      const masons = units.filter(u => u.k === 16)
      const wt1 = towerSlotById('wt1_gate_n')
      const wt2 = towerSlotById('wt2_se')
      const wt3 = towerSlotById('wt3_e')
      sel = [masons[0]]
      const canSnapL1 = validSite(wt1, 2)
      const canSnapL2 = validSite(wt2, 2)
      const canSnapL3 = validSite(wt3, 2)

      // Capture Watchtower wall-socket placement preview screenshot!
      mode = '2'; mouse = { x: wt2.x, y: wt2.y }
      tour = null; cam = { x: MT.x + 360, y: MT.y + 120 }; zoom = 1.08; view(); draw()
      return {
        startWallTowers: startWallTowers.length,
        startTowerHp: startWallTowers[0] ? maxHp(startWallTowers[0]) : 0,
        startTowerBonus: startWallTowers[0] ? mtRangeBonus(startWallTowers[0]) : 0,
        canSnapL1, canSnapL2, canSnapL3
      }
    })
    console.log('8. Wall-Embedded Watchtower Sockets:', JSON.stringify(step8))
    if (step8.startWallTowers < 1 || step8.startTowerHp !== 700 || !step8.canSnapL1 || !step8.canSnapL2 || !step8.canSnapL3) {
      throw new Error('Wall-embedded watchtower check failed: ' + JSON.stringify(step8))
    }
    await page.screenshot({ path: path.join(outDir, 'v5_wall_tower_placement_hud.png') })

    // 9. Build those extra Watchtowers directly into the walls & capture close-up matching user's screenshot framing!
    const step9 = await page.evaluate(() => {
      const masons = units.filter(u => u.k === 16)
      for (const m of masons) clearWork(m)
      const toBuild = [towerSlotById('wt1_gate_n'), towerSlotById('wt2_se'), towerSlotById('wt3_e')]
      toBuild.forEach((wt, i) => {
        sel = [masons[i % masons.length]]
        mode = '2'
        order({ x: wt.x, y: wt.y }, null)
      })
      for (let i = 0; i < 65; i++) {
        advanceTime(1000)
        if (toBuild.every(slot => towerUnitOnSlot(slot.id)?.build === 0)) break
      }
      const builtWallTowers = units.filter(u => u.k === 2 && u.wallTowerSlotId && !u.build)
      const gateWall = wallUnitOnSlot('w1_se')
      tour = null; mode = ''; sel = gateWall ? [gateWall] : []
      // Exact high-res close-up framing of Gatehouse, Wall Watchtowers, Double-Height Walls & Stepped Jutting Prow!
      cam = { x: MT.x + 360, y: MT.y + 115 }; zoom = 1.16; view(); draw()
      return {
        builtWallTowers: builtWallTowers.length,
        lvls: [...new Set(builtWallTowers.map(w => w.wallTowerLvl))].sort(),
        wallAtlasLoaded: !!(mtArt.walls && mtArt.walls.naturalWidth > 1000 && typeof MT_WALL_ATLAS !== 'undefined' && Object.keys(MT_WALL_ATLAS).length === 13),
        wallHeights: [MT_WALLS[0].wallTop - MT_WALLS[0].elevTop, MT_WALLS[1].wallTop - MT_WALLS[1].elevTop, MT_WALLS[2].wallTop - MT_WALLS[2].elevTop],
        obtuseMountainCheck: mtIsMountainBack(-2.2, 500) && mtIsMountainBack(3.0, 500) && mtIsMountainBack(-1.1, 500) && !mtIsMountainBack(0.56, 500) && !mtIsMountainBack(2.4, 500)
      }
    })
    console.log('9. Wall Watchtowers + Double-Height Wall Atlas + Obtuse Mountain Wedge:', JSON.stringify(step9))
    if (step9.builtWallTowers < 4 || step9.lvls.length < 3 || !step9.wallAtlasLoaded || step9.wallHeights[0] < 60 || !step9.obtuseMountainCheck) {
      throw new Error('Expected >=4 wall towers + loaded double-height wall atlas + obtuse mountain check: ' + JSON.stringify(step9))
    }
    await page.screenshot({ path: path.join(outDir, 'v5_photoreal_minas_tirith_closeup.png') })

    // 9b. Capture full Minas Tirith nestled inside the original Mount Mindolluin mountain range!
    await page.evaluate(() => {
      tour = null; mode = ''; sel = []
      cam = { x: MT.x + 40, y: MT.y + 40 }; zoom = 0.72; view(); draw()
    })
    await page.screenshot({ path: path.join(outDir, 'v6_obtuse_mountain_fit.png') })

    // 10. Verify Great Gate Animated Opening & Closing When Units Enter/Leave + Integrated Wall Watchtowers!
    const step10a = await page.evaluate(() => {
      let gate = units.find(u => u.k === 1 && u.h > 0)
      if (!gate) { const gp = mtPt(746, 0.56); gate = add(1, gp.x, gp.y) }
      // Move any nearby friendly ground units well away from gate first so we confirm gate closes cleanly!
      for (const v of units) {
        if (!v.enemy && D[v.k][3] && !v.mountedWallId && dist(v, gate) < 220) {
          v.x = mtPt(620, 1.35).x; v.y = mtPt(620, 1.35).y; v.goal = null; v.target = null
        }
      }
      for (let i = 0; i < 20; i++) advanceTime(150)
      const closedVal = +(gate.gateOpen || 0).toFixed(3)
      cam = { x: gate.x - 45, y: gate.y - 30 }; zoom = 1.48; sel = []; mode = ''; view(); draw()
      return {
        closedVal,
        gateAssetsLoaded: !!(mtArt.gateOpen.naturalWidth && mtArt.gateDoorL.naturalWidth && mtArt.gateDoorR.naturalWidth && mtArt.wtBlack.naturalWidth && mtArt.wtWhite.naturalWidth)
      }
    })
    await page.screenshot({ path: path.join(outDir, 'v7_gate_closed_closeup.png') })

    const step10b = await page.evaluate(() => {
      const gate = units.find(u => u.k === 1 && u.h > 0)
      // March a Gondor Rider of Rohan & Gondor Soldiers straight out through the Great Gate!
      const rider = add(20, mtPt(665, 0.56).x, mtPt(665, 0.56).y)
      const guard = add(17, mtPt(695, 0.56).x, mtPt(695, 0.56).y)
      rider.goal = mtPt(855, 0.56); guard.goal = mtPt(830, 0.56)
      let maxOpen = 0
      for (let i = 0; i < 12; i++) {
        advanceTime(120)
        maxOpen = Math.max(maxOpen, gate.gateOpen || 0)
      }
      const openNow = +(gate.gateOpen || 0).toFixed(3)
      cam = { x: gate.x - 45, y: gate.y - 30 }; zoom = 1.48; sel = []; mode = ''; view(); draw()
      return { openNow, maxOpen: +maxOpen.toFixed(3) }
    })
    await page.screenshot({ path: path.join(outDir, 'v7_gate_open_units_passing.png') })

    const step10c = await page.evaluate(() => {
      const gate = units.find(u => u.k === 1 && u.h > 0)
      // Once units leave the threshold, advance so the Great Gate swings smoothly shut behind them!
      for (const v of units) {
        if (!v.enemy && D[v.k][3] && !v.mountedWallId && dist(v, gate) < 220) {
          v.x = mtPt(980, 0.56).x; v.y = mtPt(980, 0.56).y; v.goal = null
        }
      }
      for (let i = 0; i < 20; i++) advanceTime(150)
      return { reclosedVal: +(gate.gateOpen || 0).toFixed(3) }
    })
    const step10 = { ...step10a, ...step10b, ...step10c }
    console.log('10. Animated Great Gate + Wall-Integrated Watchtowers:', JSON.stringify(step10))
    if (!step10.gateAssetsLoaded || step10.closedVal > 0.05 || step10.maxOpen < 0.85 || step10.reclosedVal > 0.05) {
      throw new Error('Great Gate open/close animation or integrated tower check failed: ' + JSON.stringify(step10))
    }

    // 11. Full 7200x4000 Battlefield Overview
    await page.evaluate(() => {
      if (!OSGILIATH_RUINS.length && typeof buildOsgiliathRuins === 'function') OSGILIATH_RUINS = buildOsgiliathRuins()
      tour = null; zoom = .08; cam = { x: MW / 2, y: MH / 2 }; sel = []; mode = ''; view(); draw()
    })
    await page.screenshot({ path: path.join(outDir, 'v4_2_overview_larger_pelennor.png') })

    // Exercise both sides of the shield roll, keeping flight and death handling on the game clock.
    await page.evaluate(() => {
      for (const [archer, warrior] of [[19, 23], [25, 17]]) {
        for (const fatal of [true, false]) {
          startMatch('versus')
          const soldier = add(warrior, 3400, 2300)
          const direction = soldier.enemy ? -1 : 1
          const shooter = add(archer, soldier.x + direction * 200, soldier.y)
          soldier.facing = direction > 0 ? 0 : Math.PI
          shooter.facing = soldier.facing + Math.PI
          shooter.cd = 10
          const hp = soldier.h, random = Math.random
          try {
            Math.random = () => fatal ? shieldMissChance - .0001 : shieldMissChance
            looseArrow(shooter, soldier, D[archer][5], '#ffe39a', false, .3)
          } finally { Math.random = random }
          for (let i = 0; i < 15; i++) tick(1 / 60)
          if (shieldLift(soldier, t) < .9 || soldier.h !== hp || soldier.shieldArrows?.length)
            throw Error('Expected a raised shield and a live soldier before impact')
          for (let i = 0; i < 5; i++) tick(1 / 60)
          const caught = soldier.h === hp && soldier.shieldArrows?.length === 1
          const killed = soldier.h === 0 && !units.includes(soldier) && !soldier.shieldArrows?.length
          if (!(fatal ? killed : caught)) throw Error('Incorrect shield outcome for ' + D[warrior][0])
        }
      }
    })
    console.log('Shield catches and fatal misses passed for both factions.')

    if (errors.length) {
      console.error('BROWSER ERRORS:', errors)
      process.exit(1)
    }
    console.log('ALL V4 EXPANSION CHECKS PASSED WITH ZERO ERRORS!')
  } finally {
    await browser.close()
  }
})()
