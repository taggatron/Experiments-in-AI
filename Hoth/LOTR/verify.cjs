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

    // 1. Capture War Barge crossing the River Anduin with landing bridge UPRIGHT and facing Osgiliath landmass!
    const step1 = await page.evaluate(() => {
      startMatch('mordor')
      advanceTime(2300) // exact t = 2.3s -> crossing mid-river, bridge 100% upright!
      const L = landings[0]
      cam = { x: L.x + 120, y: L.y - 70 }; zoom = 1.75; view(); draw()
      return {
        matchMode, activeSide, t: +t.toFixed(2),
        phase: landingPhase(),
        bargeCount: landings.length,
        landingX: L?.x, landingY: L?.y,
        westOfRiver: isWestOfRiver(L)
      }
    })
    console.log('1. Barge Crossing Upright:', JSON.stringify(step1))
    if (step1.phase !== 'Crossing River Anduin' || !step1.westOfRiver) throw new Error('Expected west-bank River Anduin crossing: ' + JSON.stringify(step1))
    await page.screenshot({ path: path.join(outDir, 'v2_1_barge_upright.png') })

    // 2. Capture Landing Bridge MID-LOWERING onto dry Osgiliath west bank!
    const step2 = await page.evaluate(() => {
      const needMs = Math.max(0, (4.18 - t) * 1000)
      advanceTime(needMs) // exact t = 4.18s -> bridge halfway swinging from upright to flat!
      const L = landings[0]
      cam = { x: L.x - 10, y: L.y + 10 }; zoom = 2.05; view(); draw()
      return { t: +t.toFixed(2), phase: landingPhase() }
    })
    console.log('2. Barge Lowering Bridge:', JSON.stringify(step2))
    if (step2.phase !== 'Lowering Bridge') throw new Error('Expected Lowering Bridge phase, got ' + step2.phase)
    await page.screenshot({ path: path.join(outDir, 'v2_2_barge_lowering.png') })

    // 3. Advance until bridge is fully lowered & articulated Orcs charge onto Osgiliath!
    const step3 = await page.evaluate(() => {
      advanceTime(2100) // t ~ 6.3s -> bridge fully lowered onto dry Osgiliath shore, Orcs pouring down!
      const L = landings[0]
      cam = { x: (L?.x || 3775) - 40, y: (L?.y || 1790) + 30 }; zoom = 1.9; view(); draw()
      return { t: +t.toFixed(2), phase: landingPhase(), orcsOnLand: units.filter(u => u.enemy && D[u.k][3]).length }
    })
    console.log('3. Bridge Lowered + Orcs Disembarking:', JSON.stringify(step3))
    await page.screenshot({ path: path.join(outDir, 'v2_3_barge_landed_orcs.png') })

    // 4. Close-up of Articulated Walking Orcs (Pioneer, Warrior, Pikeman, Archer, Troll, Gothmog) marching!
    const step4 = await page.evaluate(() => {
      advanceTime(4500) // finish mooring
      const squad = [
        add(22, 3440, 1780), add(23, 3500, 1770), add(23, 3550, 1820),
        add(24, 3480, 1850), add(24, 3540, 1880),
        add(25, 3600, 1790), add(25, 3630, 1860),
        add(26, 3660, 1810), add(34, 3580, 1730)
      ]
      for (const u of squad) u.goal = { x: 2700, y: 1520 }
      advanceTime(1400)
      cam = { x: 3490, y: 1790 }; zoom = 2.6; view(); draw()
      return { movingCount: squad.filter(u => u.moving).length, strideSample: Math.round(squad[1].stride) }
    })
    console.log('4. Articulated Orc March Close-up:', JSON.stringify(step4))
    if (step4.movingCount < 8 || step4.strideSample < 20) throw new Error('Expected Orcs marching smoothly')
    await page.screenshot({ path: path.join(outDir, 'v2_4_orc_march_closeup.png') })

    // 5. Verify Multi-Level Minas Tirith:
    //    - Buildings buildable cleanly on Levels 1, 2, AND 3
    //    - Units actually traverse the carved marble stairways from Level 0 -> Level 1 -> Level 2 -> Level 3 -> Level 4 Summit & Jutting Prow!
    const step5 = await page.evaluate(() => {
      startMatch('gondor')
      eco.gondor.cash = 4000; eco.gondor.metal = 2000; eco.gondor.baseLevel = 3
      const mason = units.find(u => u.k === 16)
      sel = [mason]

      // Validate build spots on ALL THREE levels (Level 1, Level 2, Level 3)!
      const s1a = MT_CITY_SLOTS.find(sl => sl.lvl === 1 && sl.a > 1.3)
      const s1b = MT_CITY_SLOTS.find(sl => sl.lvl === 1 && sl.a > 1.8)
      const s2a = MT_CITY_SLOTS.find(sl => sl.lvl === 2 && sl.a > 1.0 && sl.a < 2.0)
      const s2b = MT_CITY_SLOTS.find(sl => sl.lvl === 2 && sl.a > 2.5)
      const s3a = MT_CITY_SLOTS.find(sl => sl.lvl === 3 && sl.a > 2.4)
      const s3b = MT_CITY_SLOTS.find(sl => sl.lvl === 3 && sl.a > 1.0 && sl.a < 2.0)

      const vL1 = validSite(s1a, 3)
      const vL2 = validSite(s2a, 4)
      const vL3 = validSite(s3a, 7)
      const wallBlocked = validSite(mtPt(428, 1.2), 3) // sitting right on a curtain wall must be rejected!

      // Place buildings across ALL THREE levels of Minas Tirith!
      add(3, s1a.x, s1a.y) // Gondor Barracks on Level 1
      add(5, s1b.x, s1b.y) // Stables of Rohan on Level 1
      add(4, s2a.x, s2a.y) // Archery Range on Level 2
      add(6, s2b.x, s2b.y) // Siege Workshop on Level 2
      add(7, s3a.x, s3a.y) // Eagles' Eyrie on Level 3
      add(2, s3b.x, s3b.y) // Elevated Watchtower on Level 3

      // Test STAIR TRAVERSAL: Order Aragorn & Gondor Soldiers from Pelennor Fields (Level 0) up ALL stairs to Level 4 Summit & Jutting Prow!
      const climber = add(33, 2670, 1380) // Outside Great Gate (Level 0, elev=0)
      const elevStart = Math.round(groundHeight(climber.x, climber.y))
      const lvlStart = mtLevelAt(climber)
      const prowTipPt = { x: MT.x + Math.cos(MT.prowAng) * 340, y: MT.y + Math.sin(MT.prowAng) * 340 * MT.ry }
      climber.goal = { x: 2050, y: 1090 } // Level 4 Summit Court of the Fountain!
      const visitedLevels = new Set([lvlStart])
      for (let i = 0; i < 42; i++) {
        advanceTime(1000)
        visitedLevels.add(mtLevelAt(climber))
      }
      const elevSummit = Math.round(groundHeight(climber.x, climber.y))
      const lvlSummit = mtLevelAt(climber)

      // Now march Aragorn right out onto the JUTTING PROW DECK!
      climber.goal = prowTipPt
      advanceTime(7000)
      const onProw = isOnProwDeck(climber)

      // Stage Legolas on the Prow, Gimli & soldiers climbing the stairs for visual inspection!
      const leg = add(32, MT.x + Math.cos(MT.prowAng) * 260, MT.y + Math.sin(MT.prowAng) * 260 * MT.ry)
      const gim = add(31, mtPt(426, 2.38).x, mtPt(426, 2.38).y) // climbing West Grand Stairway!
      for (let i = 0; i < 3; i++) {
        const sp = mtPt(430 - i * 18, -0.08) // climbing East Grand Stairway!
        add(17, sp.x, sp.y)
      }
      for (let i = 0; i < 3; i++) {
        const rp = mtPt(690, 0.72 + i * 0.14) // Riders of Rohan outside Great Gate!
        add(20, rp.x, rp.y)
      }

      cam = { x: 2080, y: 1030 }; zoom = 1.12; sel = [climber]; view(); draw()
      return {
        vL1, vL2, vL3, wallBlocked,
        elevStart, elevSummit, lvlStart, lvlSummit,
        visitedLevels: [...visitedLevels].sort(),
        onProw,
        prowRangeBonus: mtRangeBonus(leg)
      }
    })
    console.log('5. Multi-Level Minas Tirith + Stairs + Prow:', JSON.stringify(step5))
    if (!step5.vL1 || !step5.vL2 || !step5.vL3 || step5.wallBlocked) throw new Error('Multi-level build validation failed: ' + JSON.stringify(step5))
    if (step5.lvlSummit !== 4 || !step5.visitedLevels.includes(1) || !step5.visitedLevels.includes(2) || !step5.visitedLevels.includes(3)) {
      throw new Error('Stair traversal failed to climb levels 0->1->2->3->4: ' + JSON.stringify(step5))
    }
    if (!step5.onProw) throw new Error('Hero could not walk out onto the Jutting Prow deck!')
    await page.screenshot({ path: path.join(outDir, 'v2_5_minas_tirith_multilevel.png') })

    // 6. Verify Gandalf the White (Level 3 Hero) & his 2.5x/2.0x Anti-Nazgûl Damage + Light of Valinor [Q]!
    const step6 = await page.evaluate(() => {
      startMatch('gondor')
      eco.gondor.cash = 3000; eco.gondor.metal = 1500
      const lockedLv1 = canTrainHero('gondor', 36)
      eco.gondor.baseLevel = 2
      const lockedLv2 = canTrainHero('gondor', 36)
      eco.gondor.baseLevel = 3
      const unlockedLv3 = canTrainHero('gondor', 36)
      const queued = train(36, base, 'gondor', true)
      advanceTime(13000)
      const gandalf = units.find(u => u.k === 36 && u.h > 0)
      if (!gandalf) return { ok: false, reason: 'Gandalf failed to train' }

      // Compare Gandalf's damage vs regular Orc vs Nazgûl Fellbeast (2.5x) & Witch-king (2.0x)!
      const orc = add(23, gandalf.x + 140, gandalf.y)
      const naz = add(30, gandalf.x + 180, gandalf.y - 30)
      const wk = add(35, gandalf.x + 210, gandalf.y + 30)
      const dOrc = dealDamage(gandalf, orc, 52)
      const dNaz = dealDamage(gandalf, naz, 52)
      const dWk = dealDamage(gandalf, wk, 52)

      // Cast Light of Valinor [Q] directly onto the Nazgûl & Witch-king!
      const nazHpBefore = naz.h, wkHpBefore = wk.h
      const castOk = castHeroPower(gandalf, naz)
      const nazHpAfter = naz.h, wkHpAfter = wk.h

      // Stage dramatic close-up of Gandalf driving back Nazgûl & Witch-king on the Jutting Prow / Great Gate!
      gandalf.x = MT.x + Math.cos(MT.prowAng) * 320; gandalf.y = MT.y + Math.sin(MT.prowAng) * 320 * MT.ry
      const nazShow = add(30, gandalf.x + 210, gandalf.y + 60)
      const wkShow = add(35, gandalf.x + 260, gandalf.y + 110)
      gandalf.powerCd = 0
      castHeroPower(gandalf, nazShow)
      cam = { x: gandalf.x + 90, y: gandalf.y - 40 }; zoom = 1.45; sel = [gandalf]
      advanceTime(350)
      return {
        ok: true,
        lockedLv1: !!lockedLv1, lockedLv2: !!lockedLv2, unlockedLv3: unlockedLv3 === '',
        queued, dOrc: Math.round(dOrc), dNaz: Math.round(dNaz), dWk: Math.round(dWk),
        castOk, nazKilledByValinor: nazHpAfter <= 0, wkSmoteDmg: Math.round(wkHpBefore - wkHpAfter)
      }
    })
    console.log('6. Gandalf the White (Lv3 + Anti-Nazgûl):', JSON.stringify(step6))
    if (!step6.ok || !step6.lockedLv1 || !step6.lockedLv2 || !step6.unlockedLv3 || step6.dNaz < step6.dOrc * 2.2 || step6.dWk < step6.dOrc * 1.8 || !step6.castOk) {
      throw new Error('Gandalf verification failed: ' + JSON.stringify(step6))
    }
    await page.screenshot({ path: path.join(outDir, 'v3_gandalf_nazgul.png') })

    // 7. Full battlefield overview showing Multi-Level Minas Tirith, River Anduin & Osgiliath Ruins!
    await page.evaluate(() => {
      zoom = .1; cam = { x: MW / 2, y: MH / 2 }; view(); draw()
    })
    await page.screenshot({ path: path.join(outDir, 'v2_6_overview_river_anduin.png') })

    if (errors.length) {
      console.error('BROWSER ERRORS:', errors)
      process.exit(1)
    }
    console.log('ALL V2 UPGRADE CHECKS PASSED WITH ZERO ERRORS!')
  } finally {
    await browser.close()
  }
})()
