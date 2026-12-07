const path = require('path')
const url = require('url')
const fs = require('fs')

function loadPlaywright() {
  const candidates = [
    path.join(process.env.HOME, '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'),
    'playwright'
  ]
  for (const c of candidates) {
    try { return require(c) } catch {}
  }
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

    // 1. Verify default mode is Armies of Sauron + War Barges crossing the lakes
    const init = await page.evaluate(() => {
      advanceTime(2200)
      return {
        matchMode, activeSide, MW, MH,
        citadel: { x: base.x, y: base.y, pctX: +(base.x / MW * 100).toFixed(1), pctY: +(base.y / MH * 100).toFixed(1) },
        landings: landings.length,
        landingPhase: landingPhase(),
        unitCount: units.length
      }
    })
    console.log('1. Init State:', JSON.stringify(init))
    if (init.matchMode !== 'mordor' || init.activeSide !== 'mordor') throw new Error('Expected default mode mordor')
    if (init.landings < 1) throw new Error('Expected Sauron War Barges crossing lakes on start')
    await page.screenshot({ path: path.join(outDir, 'lotr_1_start_barges.png') })

    // 2. Advance until War Barges beach & deploy troops; fortify War Barge into Mordor War Camp!
    const beach = await page.evaluate(() => {
      advanceTime(9500)
      const barge = units.find(u => u.k === 9 && u.h > 0)
      if (!barge) return { ok: false, reason: 'no moored barge' }
      sel = [barge]
      const startedTr = startTransform(barge, 10)
      advanceTime(12500)
      const camp = units.find(u => u.k === 10 && !u.build && u.h > 0)
      return { ok: !!camp, startedTr, campId: camp?.id, mordorUnits: units.filter(u => u.enemy).length }
    })
    console.log('2. Beach & Fortify Camp:', JSON.stringify(beach))
    if (!beach.ok) throw new Error('Failed to transform moored War Barge into Mordor War Camp')

    // 3. Test Mûmakil Troop Transport (Board Archers + Warriors -> Fire from Howdah -> Deploy [E]!)
    const transportRes = await page.evaluate(() => {
      const m = add(28, 3550, 1850)
      const a1 = add(25, 3600, 1870), a2 = add(25, 3610, 1890), w1 = add(23, 3580, 1890)
      orderBoardMumakil([a1, a2, w1], m)
      advanceTime(3500)
      const boarded = m.cargo.length
      // Place a Gondor soldier nearby so embarked Orc Archers shoot from the howdah!
      const foe = add(17, 3360, 1850)
      const foeHpBefore = foe.h
      advanceTime(1600)
      const foeHpAfter = foe.h
      const deployed = deployMumakilCargo(m)
      return { boarded, foeDamagedByHowdah: foeHpAfter < foeHpBefore, foeHpBefore, foeHpAfter, deployed, cargoAfterDeploy: m.cargo.length }
    })
    console.log('3. Mûmakil Transport:', JSON.stringify(transportRes))
    if (transportRes.boarded !== 3 || !transportRes.foeDamagedByHowdah || transportRes.deployed !== 3) {
      throw new Error('Mûmakil transport test failed: ' + JSON.stringify(transportRes))
    }

    // 4. Test Gondor City Building Prerequisites in 1P Gondor mode!
    const gondorPrereq = await page.evaluate(() => {
      startMatch('gondor')
      advanceTime(500)
      eco.gondor.cash = 3000; eco.gondor.metal = 1500
      const noBarracksSoldier = train(17, null, 'gondor', true)
      const noBarracksPike = train(18, null, 'gondor', true)
      const noArchery = train(19, null, 'gondor', true)
      const noStables = train(20, null, 'gondor', true)
      const noWorkshop = train(21, null, 'gondor', true)
      const noEyrie = !airReady('gondor')
      // Verify city building placement outside Minas Tirith is rejected!
      const mason = units.find(u => u.k === 16)
      sel = [mason]
      const outsideValid = validSite({ x: 3900, y: 2000 }, 3)
      // Now construct all 5 city buildings inside Minas Tirith!
      const bar = add(3, 1870, 1080)
      const arc = add(4, 2480, 960)
      const stb = add(5, 1980, 1340)
      const wrk = add(6, 2660, 960)
      const eyr = add(7, 2180, 740)
      const withBarracksPike = train(18, bar, 'gondor', true)
      const withArchery = train(19, arc, 'gondor', true)
      const withStables = train(20, stb, 'gondor', true)
      const withWorkshop = train(21, wrk, 'gondor', true)
      // Place Aragorn, Legolas, Gimli and view Minas Tirith!
      add(33, 2320, 1140); add(32, 2400, 1120); add(31, 2260, 1160)
      add(20, 2620, 1410); add(20, 2680, 1450); add(21, 2550, 1130)
      cam = { x: 2280, y: 1120 }; zoom = 1.05; sel = [base]
      advanceTime(600)
      return {
        blockedBeforeBuild: !noBarracksSoldier && !noBarracksPike && !noArchery && !noStables && !noWorkshop && !noEyrie,
        outsideCityRejected: !outsideValid,
        unlockedAfterBuild: withBarracksPike && withArchery && withStables && withWorkshop
      }
    })
    console.log('4. Gondor City Prereqs:', JSON.stringify(gondorPrereq))
    if (!gondorPrereq.blockedBeforeBuild || !gondorPrereq.outsideCityRejected || !gondorPrereq.unlockedAfterBuild) {
      throw new Error('Gondor city prerequisite check failed!')
    }
    await page.screenshot({ path: path.join(outDir, 'lotr_2_minas_tirith_city.png') })

    // 5. Stage an EPIC Battle outside Minas Tirith Great Gate with EVERY requested unit, Hero [Q] Powers, GROND, Mûmakil, Nazgûl & Great Eagles!
    const battleRes = await page.evaluate(() => {
      startMatch('mordor')
      eco.mordor.cash = 3500; eco.mordor.metal = 1800
      eco.gondor.cash = 3500; eco.gondor.metal = 1800
      eco.mordor.baseLevel = 3; eco.gondor.baseLevel = 3
      // Build full Minas Tirith city skyline
      add(5, 1980, 1340); add(6, 2660, 960); add(7, 2180, 740)
      // Build Mordor forward siege camp & Aerie
      add(10, 3980, 2300); add(11, 4280, 1940); add(12, 3680, 2180); add(13, 3840, 1920); add(15, 4120, 2120)

      // Clash at the Great Gate (2470, 1290)!
      const grond = add(29, 2630, 1390); grond.target = greatGates()[0]
      const mumak = add(28, 2860, 1520)
      for (let i = 0; i < 4; i++) mumak.cargo.push({ k: 25, h: 75, id: 8000 + i, fireCd: .1 })
      const troll1 = add(26, 2720, 1470), troll2 = add(26, 2560, 1540)
      const mBal = add(27, 2990, 1410)
      const naz1 = add(30, 2780, 1280), naz2 = add(30, 2940, 1350)
      const wk = add(35, 2740, 1380)
      const gothmog = add(34, 2850, 1620)
      for (let i = 0; i < 6; i++) add(23, 2680 + i * 28, 1560 + (i % 2) * 32)
      for (let i = 0; i < 4; i++) add(24, 2760 + i * 32, 1610)
      for (let i = 0; i < 4; i++) add(25, 2910 + i * 32, 1580)

      // Armies of Good defenders: Aragorn, Legolas, Gimli, Riders of Rohan, Gondor Ballista, Pikemen, Archers!
      const aragorn = add(33, 2530, 1400)
      const legolas = add(32, 2410, 1330)
      const gimli = add(31, 2510, 1480)
      for (let i = 0; i < 5; i++) add(20, 2240 + i * 54, 1570 + (i % 2) * 44)
      add(21, 2320, 1220)
      for (let i = 0; i < 5; i++) add(18, 2430 + i * 34, 1470)

      // Cast iconic Hero Powers + Great Eagles Strafing Attack!
      const gateBefore = greatGates()[0].h
      const aragornCast = castHeroPower(aragorn, { x: 2740, y: 1480 })
      const legolasCast = castHeroPower(legolas, { x: 2860, y: 1520 })
      const gimliCast = castHeroPower(gimli, { x: 2720, y: 1470 })
      const wkCast = castHeroPower(wk, { x: 2510, y: 1420 })
      const gothCast = castHeroPower(gothmog, { x: 2450, y: 1460 })
      const eaglesCalled = requestStrafe({ x: 2780, y: 1480 }, 'gondor', true)

      cam = { x: 2580, y: 1360 }; zoom = 1.02; sel = [mumak]
      advanceTime(2400)
      const gateAfter = greatGates()[0]?.h ?? 0
      return {
        aragornCast, legolasCast, gimliCast, wkCast, gothCast, eaglesCalled,
        gateBefore, gateAfter, grondDamagedGate: gateAfter < gateBefore,
        activeAirRuns: airRuns.length
      }
    })
    console.log('5. Epic Battle + Hero Powers + Eagles + Grond:', JSON.stringify(battleRes))
    if (!battleRes.aragornCast || !battleRes.legolasCast || !battleRes.gimliCast || !battleRes.wkCast || !battleRes.eaglesCalled || !battleRes.grondDamagedGate) {
      throw new Error('Battle feature assertion failed: ' + JSON.stringify(battleRes))
    }
    await page.screenshot({ path: path.join(outDir, 'lotr_3_epic_battle.png') })

    // 6. Full zoomed-out battlefield overview showing Pelennor size, Minas Tirith placement & surrounding lakes
    await page.evaluate(() => {
      zoom = .1
      cam = { x: MW / 2, y: MH / 2 }
      view(); draw()
    })
    await page.screenshot({ path: path.join(outDir, 'lotr_4_overview.png') })

    // 7. Test 2P Battle commander switch
    const vsRes = await page.evaluate(() => {
      startMatch('versus')
      const s1 = activeSide
      switchCommander('gondor')
      const s2 = activeSide
      switchCommander('mordor')
      return { s1, s2, s3: activeSide }
    })
    console.log('6. 2P Battle Switch:', JSON.stringify(vsRes))
    if (vsRes.s1 !== 'mordor' || vsRes.s2 !== 'gondor' || vsRes.s3 !== 'mordor') throw new Error('2P switch failed')

    if (errors.length) {
      console.error('BROWSER ERRORS:', errors)
      process.exit(1)
    }
    console.log('ALL LOTR BATTLE OF MINAS TIRITH CHECKS PASSED WITH ZERO ERRORS!')
  } finally {
    await browser.close()
  }
})()
