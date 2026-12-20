const http = require('http');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { chromium } = require(path.join(process.env.HOME, '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));

const GAME_DIR = path.resolve(__dirname, 'game');
const SHOT_DIR = '/Users/danieltagg/.gemini/antigravity/brain/63560ea6-0ce2-4e23-beaa-698e96892a06/scratch';
fs.mkdirSync(SHOT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml'
};

function startServer() {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let filePath = path.join(GAME_DIR, urlPath === '/' ? 'index.html' : urlPath);
      if (!filePath.startsWith(GAME_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404); res.end('Not found'); return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, url: 'http://127.0.0.1:' + srv.address().port }));
  });
}

function overlaps(a, b) {
  return !(a.right <= b.left + 1 || a.left >= b.right - 1 || a.bottom <= b.top + 1 || a.top >= b.bottom - 1);
}

async function checkViewportLayout(page, label, vp) {
  await page.setViewportSize(vp);
  await page.waitForTimeout(180);
  const res = await page.evaluate(() => {
    if (typeof resize === 'function') resize();
    if (typeof draw === 'function') draw(true);
    const rect = id => {
      const el = document.getElementById(id);
      if (!el || el.hidden) return null;
      const st = getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden') return null;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 ? { left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, h: r.height } : null;
    };
    const asideEl = document.querySelector('aside');
    const ar = asideEl ? asideEl.getBoundingClientRect() : null;
    const hdr = document.querySelector('header')?.getBoundingClientRect();
    const ftr = document.querySelector('footer')?.getBoundingClientRect();
    const map = rect('map'), zoom = rect('zoom');
    const aside = ar && ar.width > 0 ? { left: ar.left, right: ar.right, top: ar.top, bottom: ar.bottom, w: ar.width, h: ar.height } : null;
    const isSmall = innerWidth <= 720 || innerHeight <= 520;
    const smallTargets = [];
    if (isSmall) {
      for (const sel of ['header button', '#zoom button', '#objToggle']) {
        for (const el of document.querySelectorAll(sel)) {
          const st = getComputedStyle(el);
          if (el.hidden || st.display === 'none' || st.visibility === 'hidden') continue;
          const r = el.getBoundingClientRect();
          if (r.width > 0 && (r.width < 43 || r.height < 43)) smallTargets.push({ id: el.id || el.textContent, w: Math.round(r.width), h: Math.round(r.height) });
        }
      }
    }
    const headerOverflow = hdr ? [...document.querySelectorAll('header > *')].filter(el => getComputedStyle(el).display !== 'none').some(el => el.getBoundingClientRect().right > innerWidth + 2) : false;
    return {
      vw: innerWidth, vh: innerHeight, isSmall, hdr, ftr, map, zoom, aside,
      headerOverflow, smallTargets,
      scrollOverflowX: document.documentElement.scrollWidth > innerWidth + 2
    };
  });
  const issues = [];
  if (res.scrollOverflowX) issues.push('horizontal page overflow');
  if (res.headerOverflow) issues.push('header item overflows right edge');
  if (res.smallTargets.length) issues.push('small touch targets: ' + JSON.stringify(res.smallTargets));
  if (res.isSmall && res.aside && res.map && overlaps(res.aside, res.map)) issues.push('aside overlaps map');
  if (res.isSmall && res.aside && res.zoom && overlaps(res.aside, res.zoom)) issues.push('aside overlaps zoom');
  if (res.isSmall && res.map && res.zoom && overlaps(res.map, res.zoom)) issues.push('map overlaps zoom');
  if (res.isSmall && res.zoom && res.ftr && overlaps(res.zoom, res.ftr)) issues.push('zoom overlaps footer');
  if (res.isSmall && res.aside && res.ftr && overlaps(res.aside, res.ftr)) issues.push('aside overlaps footer');
  console.log(`LAYOUT [${label}] ${vp.width}x${vp.height}:`, issues.length ? 'ISSUES -> ' + issues.join('; ') : 'OK');
  if (issues.length) console.log('  rects:', JSON.stringify({ hdr: res.hdr && [res.hdr.bottom], ftr: res.ftr && [res.ftr.top], aside: res.aside, map: res.map, zoom: res.zoom }));
  return issues;
}

(async () => {
  const { srv, url } = await startServer();
  const browser = await chromium.launch({ headless: true });
  const errors = [];
  let createdRoomCode = '';

  try {
    // ---- PART 1: MOBILE RESPONSIVE + TOUCH GESTURE SUITE ----
    const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const mob = await mobCtx.newPage();
    mob.on('pageerror', e => errors.push('MOB PAGEERROR: ' + e.message));
    mob.on('console', m => { if (m.type() === 'error') errors.push('MOB CONSOLE: ' + m.text()); });

    await mob.goto(url, { waitUntil: 'load', timeout: 60000 });
    await mob.waitForFunction(() => typeof groundPrebakeDone !== 'undefined' && groundPrebakeDone === true, { timeout: 45000 });
    await mob.screenshot({ path: path.join(SHOT_DIR, 'lotr_mobile_start.png') });

    // Tap Online 2P button to screenshot mobile lobby cleanly
    await mob.click('#openOnlineBtn');
    await mob.waitForSelector('#mpDialog[open]');
    await mob.waitForTimeout(120);
    await mob.screenshot({ path: path.join(SHOT_DIR, 'lotr_mobile_lobby.png') });
    await mob.click('#mpCloseBtn');

    // Start 1P Gondor on phone
    await mob.click('[data-start-mode="gondor"]');
    await mob.click('#startBattleBtn');
    await mob.waitForTimeout(450);

    const allIssues = [];
    for (const [lbl, vp] of [
      ['Portrait 390x844', { width: 390, height: 844 }],
      ['Small Portrait 360x640', { width: 360, height: 640 }],
      ['Portrait 375x667', { width: 375, height: 667 }],
      ['Landscape 844x390', { width: 844, height: 390 }],
      ['Landscape 667x375', { width: 667, height: 375 }],
      ['Desktop 1440x900', { width: 1440, height: 900 }]
    ]) {
      if (lbl === 'Portrait 390x844') {
        allIssues.push(...(await checkViewportLayout(mob, lbl, vp)));
        await mob.screenshot({ path: path.join(SHOT_DIR, 'lotr_mobile_portrait.png') });
      } else if (lbl === 'Landscape 844x390') {
        allIssues.push(...(await checkViewportLayout(mob, lbl, vp)));
        await mob.screenshot({ path: path.join(SHOT_DIR, 'lotr_mobile_landscape.png') });
      } else {
        allIssues.push(...(await checkViewportLayout(mob, lbl, vp)));
      }
    }

    // Touch controls check on portrait phone: pinch-zoom, orderMode toggle, cancelMode, objToggle, mapToggle, long-press
    await mob.setViewportSize({ width: 390, height: 844 });
    const touchRes = await mob.evaluate(() => {
      resize(); draw(true);
      const colBtn = document.getElementById('objToggle');
      const asideWas = document.body.classList.contains('aside-collapsed');
      colBtn.click();
      const asideCollapsed = document.body.classList.contains('aside-collapsed') !== asideWas;
      colBtn.click();

      const mapBtn = document.getElementById('mapToggle');
      mapBtn.click();
      const mapHidden = document.body.classList.contains('mobile-map-hidden');
      mapBtn.click();

      const ordBtn = document.getElementById('orderMode');
      ordBtn.click();
      const orderOn = orderMode === true && !document.getElementById('cancelMode').hidden;
      document.getElementById('cancelMode').click();
      const cancelWorked = orderMode === false && document.getElementById('cancelMode').hidden;

      // Test touch pan & 2-finger pinch zoom via synthetic PointerEvents on #field
      const f = document.getElementById('field');
      const z0 = zoom, cx0 = cam.x;
      const fire = (type, id, x, y) => f.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, button: 0, bubbles: true, cancelable: true, isPrimary: id === 1 }));
      fire('pointerdown', 1, 180, 420);
      fire('pointermove', 1, 120, 420);
      fire('pointerup', 1, 120, 420);
      const panned = Math.abs(cam.x - cx0) > 20;

      fire('pointerdown', 1, 150, 420);
      fire('pointerdown', 2, 230, 420);
      fire('pointermove', 1, 100, 420);
      fire('pointermove', 2, 280, 420);
      fire('pointerup', 1, 100, 420);
      fire('pointerup', 2, 280, 420);
      const pinched = zoom > z0 * 1.1;

      // Test smart contextual tap & sticky orderMode issuing a real move order to a Gondor Soldier
      const soldier = units.find(u => u.k === 17 && !u.enemy && u.h > 0);
      sel = [soldier];
      cam.x = soldier.x; cam.y = soldier.y; view();
      setOrderMode(true);
      const sx = 195 + 50, sy = 422;
      fire('pointerdown', 3, sx, sy);
      fire('pointerup', 3, sx, sy);
      const orderedGoal = !!soldier.goal;

      // Confirm 2P desktop mode not broken
      return { asideCollapsed, mapHidden, orderOn, cancelWorked, panned, pinched, orderedGoal, z0: +z0.toFixed(2), zAfter: +zoom.toFixed(2) };
    });
    console.log('TOUCH CONTROLS CHECK:', JSON.stringify(touchRes));
    if (!touchRes.asideCollapsed || !touchRes.mapHidden || !touchRes.orderOn || !touchRes.cancelWorked || !touchRes.panned || !touchRes.pinched || !touchRes.orderedGoal) {
      throw new Error('Touch control check failed: ' + JSON.stringify(touchRes));
    }
    if (allIssues.length) throw new Error('Layout issues: ' + allIssues.join(' | '));
    await mobCtx.close();

    // ---- PART 2: LIVE REAL-TIME TWO-BROWSER MULTIPLAYER TEST (PC HOST <-> PHONE GUEST) ----
    const hostCtx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
    const host = await hostCtx.newPage();
    host.on('pageerror', e => errors.push('HOST PAGEERROR: ' + e.message));
    host.on('console', m => { if (m.type() === 'error') errors.push('HOST CONSOLE: ' + m.text()); });

    await host.goto(url, { waitUntil: 'load', timeout: 60000 });
    await host.waitForFunction(() => typeof groundPrebakeDone !== 'undefined' && groundPrebakeDone === true && typeof MP !== 'undefined', { timeout: 45000 });

    // Host opens Online Lobby and creates room as Sauron (Full Siege)
    await host.click('#openOnlineBtn');
    await host.waitForSelector('#mpCreateBtn');
    await host.click('#mpCreateBtn');
    await host.waitForFunction(() => MP.status === 'waiting' && MP.roomCode.length === 5, { timeout: 25000 });
    createdRoomCode = await host.evaluate(() => MP.roomCode);
    console.log('LIVE MP ROOM CREATED:', createdRoomCode);

    // Guest joins from mobile phone viewport via ?room=CODE invite URL!
    const guestCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const guest = await guestCtx.newPage();
    guest.on('pageerror', e => errors.push('GUEST PAGEERROR: ' + e.message));
    guest.on('console', m => { if (m.type() === 'error') errors.push('GUEST CONSOLE: ' + m.text()); });

    await guest.goto(url + '/?room=' + createdRoomCode, { waitUntil: 'load', timeout: 60000 });
    await guest.waitForFunction(() => typeof groundPrebakeDone !== 'undefined' && groundPrebakeDone === true && typeof MP !== 'undefined', { timeout: 45000 });
    await guest.waitForSelector('#mpJoinBtn', { timeout: 10000 });
    await guest.click('#mpJoinBtn');
    await guest.waitForFunction(() => MP.status === 'ready' && MP.mySide === 'gondor', { timeout: 25000 });
    await host.waitForFunction(() => MP.status === 'ready' || MP.opponentOnline, { timeout: 15000 });
    console.log('GUEST MOBILE JOINED & HOST SAW OPPONENT!');

    // Host starts online battle!
    await host.click('#mpStartBtn');
    await host.waitForFunction(() => MP.status === 'playing' && activeSide === 'mordor', { timeout: 15000 });
    await guest.waitForFunction(() => MP.status === 'playing' && activeSide === 'gondor' && units.length > 15, { timeout: 20000 });
    await host.waitForTimeout(700);
    await guest.waitForTimeout(700);

    const syncBefore = await Promise.all([
      host.evaluate(() => ({ units: units.length, gGold: Math.floor(eco.gondor.cash), mGold: Math.floor(eco.mordor.cash), activeSide, role: MP.role, oppOnline: MP.opponentOnline })),
      guest.evaluate(() => ({ units: units.length, gGold: Math.floor(eco.gondor.cash), mGold: Math.floor(eco.mordor.cash), activeSide, role: MP.role, oppOnline: MP.opponentOnline }))
    ]);
    console.log('SYNC INITIAL (Host vs Guest):', JSON.stringify(syncBefore));
    if (syncBefore[0].units !== syncBefore[1].units) throw new Error('Unit count mismatch initial: ' + JSON.stringify(syncBefore));

    // Guest issues REAL remote commands: Train Mason at Citadel + Order a Gondor Soldier to move inside Lower Ward!
    const guestCmdInfo = await guest.evaluate(() => {
      const ct = citadel();
      const s = units.find(u => u.k === 17 && !u.enemy && u.h > 0);
      train(16, ct, 'gondor');
      sel = [s];
      order({ x: s.x - 95, y: s.y + 55 }, null);
      return { soldierId: s.id, startX: Math.round(s.x), startY: Math.round(s.y), gGoldBefore: Math.floor(eco.gondor.cash) };
    });
    // Drive Host sim ticks explicitly (headless Chromium throttles background rAF) so physics advance naturally
    await host.bringToFront();
    for (let i = 0; i < 6; i++) {
      await host.evaluate(() => advance(220, false));
      await host.waitForTimeout(160);
    }
    await guest.waitForTimeout(800);

    const afterCmd = await Promise.all([
      host.evaluate(id => {
        const s = getUnitById(id), ct = citadel();
        return { gGold: Math.floor(eco.gondor.cash), qLen: ct?.queue?.length || 0, soldierX: s ? Math.round(s.x) : 0, soldierHasGoal: !!(s?.goal) };
      }, guestCmdInfo.soldierId),
      guest.evaluate(id => {
        const s = getUnitById(id), ct = citadel();
        return { gGold: Math.floor(eco.gondor.cash), qLen: ct?.queue?.length || 0, soldierX: s ? Math.round(s.x) : 0 };
      }, guestCmdInfo.soldierId)
    ]);
    console.log('AFTER GUEST REMOTE CMDS (Host vs Guest):', JSON.stringify({ guestCmdInfo, host: afterCmd[0], guest: afterCmd[1] }));
    if (afterCmd[0].gGold >= guestCmdInfo.gGoldBefore) throw new Error('Host did not execute Guest train command!');
    if (afterCmd[0].qLen < 1) throw new Error('Host Citadel queue did not receive Guest Mason!');
    if (Math.abs(afterCmd[0].soldierX - guestCmdInfo.startX) < 10) throw new Error('Host soldier did not move from Guest order!');
    if (afterCmd[1].qLen < 1) throw new Error('Guest did not receive synced Citadel queue update!');
    if (Math.abs(afterCmd[1].soldierX - guestCmdInfo.startX) < 5) throw new Error('Guest did not receive synced soldier movement!');

    await host.screenshot({ path: path.join(SHOT_DIR, 'lotr_mp_host_pc.png') });
    await guest.screenshot({ path: path.join(SHOT_DIR, 'lotr_mp_guest_phone.png') });

    // Clean leave
    await guest.evaluate(() => MP.leaveRoom());
    await host.evaluate(() => MP.leaveRoom());
    await hostCtx.close();
    await guestCtx.close();

    if (errors.length) throw new Error('Console/Page errors: ' + errors.join(' | '));
    console.log('ALL MOBILE + LIVE FIREBASE MULTIPLAYER TESTS PASSED!');
  } finally {
    await browser.close();
    srv.close();
    if (createdRoomCode) {
      try {
        execSync(`firebase database:remove /rooms/${createdRoomCode} --project minas-tirith-rts-mp --force --non-interactive`, { stdio: 'ignore' });
        console.log('CLEANED TEST ROOM:', createdRoomCode);
      } catch (_) {}
    }
  }
})().catch(e => { console.error('FAIL:', e.message); process.exit(1); });
