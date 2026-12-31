// End-to-end Playwright verification of the production web app (dist/) across
// iPhone SE (320x568), iPhone Portrait (390x844), iPhone Landscape (844x390),
// and Desktop (1280x720):
// - Zero console/page errors
// - Zero external HTTP(S) network calls (100% offline/self-contained)
// - Valid PWA manifest, service worker, and icon HTTP 200 responses
// - Zero horizontal clipping of top/bottom HUD controls
// - Full playable Barrel & Standard wave rides (paddle -> catch -> glide -> pop -> surf -> carve -> wipeout -> retry -> exit)
import http from 'node:http';
import fs from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const DIST = path.resolve(process.cwd(), 'dist');
const SHOTS = path.resolve(process.cwd(), 'output/playwright/e2e');
fs.mkdirSync(SHOTS, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

function startStaticServer() {
  return new Promise(resolve => {
    const server = http.createServer(async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const rel = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
        const filePath = path.resolve(DIST, '.' + rel);
        if (!filePath.startsWith(DIST)) throw new Error('forbidden');
        const data = await readFile(filePath);
        res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
        res.end(data);
      } catch {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function assertInViewport(page, selector, label, inset = { top: 0, right: 0, bottom: 0, left: 0 }) {
  const box = await page.locator(selector).boundingBox();
  const vp = page.viewportSize();
  assert.ok(box, `${label} (${selector}) must be visible with a bounding box`);
  assert.ok(box.x >= inset.left - 1, `${label} clipped/invades left safe area (x=${box.x} < ${inset.left})`);
  assert.ok(box.x + box.width <= vp.width - inset.right + 1, `${label} clipped/invades right safe area (${box.x + box.width} > ${vp.width - inset.right})`);
  assert.ok(box.y >= inset.top - 1, `${label} clipped/invades top safe area (y=${box.y} < ${inset.top})`);
  assert.ok(box.y + box.height <= vp.height - inset.bottom + 1, `${label} clipped/invades bottom safe area (${box.y + box.height} > ${vp.height - inset.bottom})`);
  return box;
}

function assertNoOverlap(a, b, labelA, labelB) {
  const sep =
    a.x + a.width <= b.x + 1 ||
    b.x + b.width <= a.x + 1 ||
    a.y + a.height <= b.y + 1 ||
    b.y + b.height <= a.y + 1;
  assert.ok(
    sep,
    `${labelA} (${JSON.stringify(a)}) overlaps ${labelB} (${JSON.stringify(b)})`,
  );
}

const { server, baseUrl } = await startStaticServer();
const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
});

const errors = [];
const externalRequests = [];

try {
  // 1. Verify PWA manifest, service worker, and icon endpoints return 200
  const manifestRes = await fetch(`${baseUrl}/manifest.webmanifest`);
  assert.equal(manifestRes.status, 200, 'manifest.webmanifest must return 200');
  const manifest = await manifestRes.json();
  assert.equal(manifest.name, 'Breakwater');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2);
  for (const icon of manifest.icons) {
    const iconUrl = new URL(icon.src, `${baseUrl}/`).href;
    const r = await fetch(iconUrl);
    assert.equal(r.status, 200, `PWA icon ${icon.src} must return 200`);
  }
  const swRes = await fetch(`${baseUrl}/sw.js`);
  assert.equal(swRes.status, 200, 'sw.js must return 200');
  const swText = await swRes.text();
  assert.match(swText, /chunks\/index-[\w-]+\.js/, 'built dist/sw.js must precache Vite JS chunks');
  console.log('[e2e] PWA manifest, service worker precache manifest, and icons verified');

  // 1b. Verify REAL offline PWA reload (index + query navigation) after first visit
  {
    const offCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const offPage = await offCtx.newPage();
    offPage.on('console', m => { if (m.type() === 'error') errors.push(`offline console.error: ${m.text()}`); });
    offPage.on('pageerror', e => errors.push(`offline pageerror: ${e.message}`));
    await offPage.goto(`${baseUrl}/`);
    await offPage.waitForSelector('#loading', { state: 'hidden', timeout: 10000 });
    const swState = await offPage.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      return { active: !!reg.active, controller: !!navigator.serviceWorker.controller };
    });
    assert.equal(swState.active, true, 'SW must become active');

    await offCtx.setOffline(true);
    await offPage.reload({ waitUntil: 'domcontentloaded', timeout: 10000 });
    await offPage.waitForSelector('#loading', { state: 'hidden', timeout: 10000 });
    assert.equal(await offPage.evaluate(() => Boolean(window.model?.game)), true, 'Offline reload must boot full game');

    // Also verify query-string navigation works offline (e.g., /?standard&pause)
    await offPage.goto(`${baseUrl}/?standard&pause`, { waitUntil: 'domcontentloaded', timeout: 10000 });
    await offPage.waitForSelector('#loading', { state: 'hidden', timeout: 10000 });
    assert.equal(await offPage.evaluate(() => window.model?.state?.standard), true, 'Offline /?standard navigation must work');
    await offCtx.close();
    console.log('[e2e] Real offline PWA reload & query navigation verified');
  }

  // 2. Mobile iPhone Portrait (390x844) full gameplay flow
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  page.on('console', m => {
    if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
  });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('request', req => {
    const u = req.url();
    if (/^https?:\/\//i.test(u) && !u.startsWith(baseUrl)) {
      externalRequests.push(u);
    }
  });

  await page.goto(`${baseUrl}/?pause`);
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 10000 });
  const getState = () => page.evaluate(() => JSON.parse(window.render_game_to_text()));

  // Verify WebGL2 context does NOT force preserveDrawingBuffer on normal mobile/web gameplay
  const normalPreserve = await page.evaluate(() =>
    document.querySelector('canvas').getContext('webgl2')?.getContextAttributes()?.preserveDrawingBuffer
  );
  assert.equal(normalPreserve, false, 'Normal gameplay must not force preserveDrawingBuffer: true');

  // Verify ?record enables preserveDrawingBuffer and native platform hides #full
  {
    const natCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await natCtx.addInitScript(() => {
      window.Capacitor = { isNativePlatform: () => true };
    });
    const natPage = await natCtx.newPage();
    await natPage.goto(`${baseUrl}/?pause&record`);
    await natPage.waitForSelector('#loading', { state: 'hidden', timeout: 10000 });
    const check = await natPage.evaluate(() => {
      window.preview(3.48, 0);
      const c = document.querySelector('canvas');
      const dataUrl = c.toDataURL('image/jpeg', 0.956);
      return {
        preserve: c.getContext('webgl2')?.getContextAttributes()?.preserveDrawingBuffer,
        fullHidden: document.getElementById('full').hidden,
        jpegLen: dataUrl.startsWith('data:image/jpeg;base64,') ? dataUrl.length : 0,
      };
    });
    assert.equal(check.preserve, true, '?record must enable preserveDrawingBuffer: true');
    assert.equal(check.fullHidden, true, '#full must be hidden in native Capacitor apps');
    assert.ok(check.jpegLen > 8000, `?record canvas.toDataURL must yield a real rendered JPEG frame (got ${check.jpegLen} bytes)`);
    await natCtx.close();
  }

  // Check zero HUD clipping on iPhone portrait (390x844)
  await assertInViewport(page, '#barrel', 'Barrel button (390)');
  await assertInViewport(page, '#standard', 'Standard button (390)');
  await assertInViewport(page, '#ride', 'Ride wave button (390)');
  await assertInViewport(page, '#soundToggle', 'Sound button (390)');
  await assertInViewport(page, '#aboutBtn', 'About button (390)');
  await assertInViewport(page, '#ui nav', 'Viewer dock (390)');
  await page.screenshot({ path: path.join(SHOTS, '01-watch-iphone-portrait.png') });

  // Verify About / Guide modal opens and closes cleanly
  await page.click('#aboutBtn');
  await page.waitForSelector('#aboutBackdrop:not([hidden])');
  await assertInViewport(page, '#aboutCard', 'About modal (390)');
  await page.screenshot({ path: path.join(SHOTS, '02-about-modal.png') });
  await page.click('#closeAbout');
  await page.waitForSelector('#aboutBackdrop[hidden]', { state: 'attached' });

  // Check Watch #settings closes on Ride wave and preserves #visible checkbox on Exit
  await page.click('#tune');
  await page.click('#visible');
  assert.equal(await page.evaluate(() => document.getElementById('visible').checked), false);
  await page.click('#ride');
  await page.evaluate(() => { window.model.state.paused = true; });
  await page.click('#exitRide');
  const afterSettingsRoundTrip = await page.evaluate(() => ({
    settingsHidden: document.getElementById('settings').hidden,
    visibleChecked: document.getElementById('visible').checked,
    stateSurfer: window.model.state.surfer,
  }));
  assert.equal(afterSettingsRoundTrip.settingsHidden, true, 'Settings menu must close when entering ride');
  assert.equal(afterSettingsRoundTrip.visibleChecked, false, '#visible checkbox must stay synced');
  assert.equal(afterSettingsRoundTrip.stateSurfer, false, 'state.surfer must stay preserved on Exit');
  // Re-enable surfer for watch visual tests
  await page.click('#tune');
  await page.click('#visible');
  await page.click('#tune');

  // Check ultra-narrow iPhone SE (320x568) zero clipping in Watch & Play modes
  await page.setViewportSize({ width: 320, height: 568 });
  await page.waitForTimeout(120);
  await assertInViewport(page, '#barrel', 'Barrel button (320)');
  await assertInViewport(page, '#ride', 'Ride wave button (320)');
  await assertInViewport(page, '#soundToggle', 'Sound button (320)');
  await assertInViewport(page, '#aboutBtn', 'About button (320)');
  await page.click('#ride');
  await page.evaluate(() => { window.model.state.paused = true; });
  await assertInViewport(page, '#exitRide', 'Exit button (320)');
  await assertInViewport(page, '#rideSound', 'Ride sound button (320)');
  await assertInViewport(page, '#rideCam', 'Ride cam button (320)');
  await assertInViewport(page, '#restart', 'Restart button (320)');
  await assertInViewport(page, '.telemetry', 'Telemetry pill (320)');
  await assertInViewport(page, '#action', 'Paddle action button (320)');
  await page.click('#exitRide');

  // Verify Watch pointer tracking clears cleanly across Ride->Exit, lostpointercapture,
  // window blur, About modal open, and right-click (never sticks in 2-finger pinch)
  async function assertSingleFingerOrbitNotPinch(label) {
    const before = await getState();
    await page.mouse.move(220, 320);
    await page.mouse.down();
    await page.mouse.move(160, 320);
    await page.mouse.up();
    const after = await getState();
    assert.equal(after.zoom, before.zoom, `${label}: stale watch pointer must not trigger pinch zoom`);
    assert.notEqual(after.orbit, before.orbit, `${label}: single-finger drag must still orbit`);
    await page.keyboard.press('KeyR');
  }
  await page.evaluate(() => {
    const c = document.querySelector('canvas');
    c.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 91, clientX: 120, clientY: 300, bubbles: true }));
  });
  await page.click('#ride');
  await page.evaluate(() => { window.model.state.paused = true; });
  await page.click('#exitRide');
  await assertSingleFingerOrbitNotPinch('Ride->Exit');

  await page.evaluate(() => {
    const c = document.querySelector('canvas');
    c.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 92, clientX: 120, clientY: 300, bubbles: true }));
    c.dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: 92, bubbles: true }));
  });
  await assertSingleFingerOrbitNotPinch('lostpointercapture');

  await page.evaluate(() => {
    const c = document.querySelector('canvas');
    c.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 93, clientX: 120, clientY: 300, bubbles: true }));
    window.dispatchEvent(new Event('blur'));
  });
  await assertSingleFingerOrbitNotPinch('window blur');

  await page.evaluate(() => {
    const c = document.querySelector('canvas');
    c.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 94, pointerType: 'mouse', button: 2, clientX: 120, clientY: 300, bubbles: true }));
  });
  await assertSingleFingerOrbitNotPinch('right-click');

  await page.evaluate(() => {
    const c = document.querySelector('canvas');
    c.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 95, clientX: 120, clientY: 300, bubbles: true }));
  });
  await page.click('#aboutBtn');
  await page.click('#closeAbout');
  await assertSingleFingerOrbitNotPinch('About modal');

  // Restore iPhone Portrait (390x844) and play a full Barrel wave using pointer interactions!
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('#ride');
  // Pause rAF loop so advanceTime drives deterministic simulation steps cleanly
  await page.evaluate(() => { window.model.state.paused = true; });
  assert.equal((await getState()).game.phase, 'paddle');
  await assertInViewport(page, '#exitRide', 'Exit button (390)');
  await assertInViewport(page, '.telemetry', 'Telemetry pill (390)');
  await assertInViewport(page, '#rideSound', 'Ride sound button (390)');
  await assertInViewport(page, '#rideCam', 'Camera button (390)');
  await assertInViewport(page, '#restart', 'Restart button (390)');
  await assertInViewport(page, '#action', 'Paddle action button (390)');

  // Hold pointer on #action (Paddle) and advance time -> reaches 'catch' without auto-catching
  const actBox = await page.locator('#action').boundingBox();
  const actX = actBox.x + actBox.width / 2;
  const actY = actBox.y + actBox.height / 2;
  await page.mouse.move(actX, actY);
  await page.mouse.down();
  await page.evaluate(() => window.advanceTime(1750));
  await page.screenshot({ path: path.join(SHOTS, '03-paddle-catch-portrait.png') });
  const afterPaddle = await getState();
  assert.equal(afterPaddle.game.phase, 'catch', `Expected catch phase, got ${afterPaddle.game.phase}`);
  assert.match(await page.locator('#rideHint').textContent(), /Release/i);

  // Release pointer, then tap #action to catch -> 'glide'
  await page.mouse.up();
  await page.evaluate(() => window.advanceTime(80));
  await page.mouse.down();
  await page.mouse.up();
  assert.equal((await getState()).game.phase, 'glide');

  // Glide down face, then tap #action to pop up -> 'pop' -> 'surf'
  await page.evaluate(() => window.advanceTime(320));
  await page.mouse.down();
  await page.mouse.up();
  assert.equal((await getState()).game.phase, 'pop');

  await page.evaluate(() => window.advanceTime(700));
  const surfStart = await getState();
  assert.equal(surfStart.game.phase, 'surf');
  await assertInViewport(page, '#left', 'Left steer pad (390)');
  await assertInViewport(page, '#right', 'Right steer pad (390)');
  await page.screenshot({ path: path.join(SHOTS, '04-surf-barrel-portrait.png') });

  // Canvas drag-steering onto #left button and releasing must NOT leave steering stuck!
  const leftBox = await page.locator('#left').boundingBox();
  await page.mouse.move(100, 400);
  await page.mouse.down();
  await page.evaluate(() => window.advanceTime(250));
  await page.mouse.move(leftBox.x + leftBox.width / 2, leftBox.y + leftBox.height / 2);
  await page.mouse.up();
  assert.equal(await page.locator('#left').getAttribute('aria-pressed'), 'false', 'Releasing canvas drag over #left must release steering');

  // Carve left & right and verify board movement, score, sound toggle, and camera cycle
  const sBefore = (await getState()).game.s;
  await page.keyboard.down('ArrowLeft');
  await page.evaluate(() => window.advanceTime(500));
  await page.keyboard.up('ArrowLeft');
  const afterLeft = await getState();
  assert.ok(afterLeft.game.s < sBefore, 'Carving left must move down the wave face');
  assert.ok(afterLeft.game.distance > surfStart.game.distance, 'Distance must increase while surfing');
  assert.ok(afterLeft.game.score > surfStart.game.score, 'Score must increase while surfing');

  await page.click('#rideSound');
  assert.equal(await page.evaluate(() => window.model.audio.muted), true, 'In-ride sound button must mute audio');
  await page.click('#rideSound');
  assert.equal(await page.evaluate(() => window.model.audio.muted), false, 'In-ride sound button must unmute audio');

  await page.click('#rideCam');
  assert.equal((await getState()).game.camMode, 1, 'Camera mode should cycle to Tube Cam');

  // Check narrow landscape (568x320) steerHint vs left/right and tubeBadge vs telemetry non-overlap!
  await page.setViewportSize({ width: 568, height: 320 });
  await page.waitForTimeout(80);
  const narrowTel = await assertInViewport(page, '.telemetry', 'Telemetry pill (568x320)');
  const narrowExit = await assertInViewport(page, '#exitRide', 'Exit button (568x320)');
  const narrowLeft = await assertInViewport(page, '#left', 'Left steer pad (568x320)');
  const narrowRight = await assertInViewport(page, '#right', 'Right steer pad (568x320)');
  assertNoOverlap(narrowExit, narrowTel, '#exitRide (568x320)', '.telemetry (568x320)');
  if (await page.locator('#steerHint').evaluate(el => getComputedStyle(el).opacity !== '0')) {
    const narrowHint = await assertInViewport(page, '#steerHint', 'Steer hint (568x320)');
    assertNoOverlap(narrowLeft, narrowHint, '#left (568x320)', '#steerHint (568x320)');
    assertNoOverlap(narrowHint, narrowRight, '#steerHint (568x320)', '#right (568x320)');
  }

  // Guide rider cleanly into the barrel tube to verify #tubeBadge vs .telemetry non-overlap
  const enteredTube = await page.evaluate(() => {
    const g = window.model.game;
    for (let i = 0; i < 48; i++) {
      if (g.phase !== 'surf') break;
      if (g.inTube) return true;
      const targetS = g.x > 1.6 ? 0.74 : 0.54;
      if (g.s < targetS - 0.04) g.steer(1);
      else if (g.s > targetS + 0.04) g.steer(-1);
      else g.steer(0);
      window.advanceTime(150);
    }
    g.steer(0);
    return g.inTube;
  });
  assert.equal(enteredTube, true, 'Rider must be able to enter barrel tube during surf E2E');
  const narrowTube = await assertInViewport(page, '#tubeBadge', 'Tube badge (568x320)');
  assertNoOverlap(narrowTel, narrowTube, '.telemetry (568x320)', '#tubeBadge (568x320)');
  await page.screenshot({ path: path.join(SHOTS, '05b-tube-narrow-landscape.png') });

  // Verify medium-width boundary viewports (601px-701px) with 5-digit scores & cutouts
  // and ultra-narrow 320x568 active surf never collide (#exitRide vs .telemetry vs #rideSound vs #tubeBadge)
  await page.evaluate(() => {
    document.getElementById('rideSpeed').textContent = '28.4';
    document.getElementById('rideDistance').textContent = '1,242';
    document.getElementById('rideScore').textContent = '23,450';
  });
  for (const vpCase of [
    { label: '320x568 surf', w: 320, h: 568, inset: { top: 0, right: 0, bottom: 0, left: 0 } },
    { label: '601x320 cutout', w: 601, h: 320, inset: { top: 24, right: 44, bottom: 16, left: 44 } },
    { label: '601x700 split', w: 601, h: 700, inset: { top: 0, right: 0, bottom: 0, left: 0 } },
    { label: '701x360 DI', w: 701, h: 360, inset: { top: 0, right: 59, bottom: 21, left: 59 } },
  ]) {
    await page.setViewportSize({ width: vpCase.w, height: vpCase.h });
    await page.evaluate(({ top, right, bottom, left }) => {
      const s = document.documentElement.style;
      s.setProperty('--safe-top', `${top}px`);
      s.setProperty('--safe-right', `${right}px`);
      s.setProperty('--safe-bottom', `${bottom}px`);
      s.setProperty('--safe-left', `${left}px`);
    }, vpCase.inset);
    await page.waitForTimeout(40);
    const bExit = await assertInViewport(page, '#exitRide', `#exitRide (${vpCase.label})`, vpCase.inset);
    const bTel = await assertInViewport(page, '.telemetry', `.telemetry (${vpCase.label})`, vpCase.inset);
    const bSnd = await assertInViewport(page, '#rideSound', `#rideSound (${vpCase.label})`, vpCase.inset);
    const bTube = await assertInViewport(page, '#tubeBadge', `#tubeBadge (${vpCase.label})`, vpCase.inset);
    const bLeft = await assertInViewport(page, '#left', `#left (${vpCase.label})`, vpCase.inset);
    const bRight = await assertInViewport(page, '#right', `#right (${vpCase.label})`, vpCase.inset);
    assertNoOverlap(bExit, bTel, `#exitRide (${vpCase.label})`, `.telemetry (${vpCase.label})`);
    assertNoOverlap(bTel, bSnd, `.telemetry (${vpCase.label})`, `#rideSound (${vpCase.label})`);
    assertNoOverlap(bTel, bTube, `.telemetry (${vpCase.label})`, `#tubeBadge (${vpCase.label})`);
    if (await page.locator('#steerHint').evaluate(el => getComputedStyle(el).opacity !== '0')) {
      const bHint = await assertInViewport(page, '#steerHint', `#steerHint (${vpCase.label})`, vpCase.inset);
      assertNoOverlap(bLeft, bHint, `#left (${vpCase.label})`, `#steerHint (${vpCase.label})`);
      assertNoOverlap(bHint, bRight, `#steerHint (${vpCase.label})`, `#right (${vpCase.label})`);
    }
  }
  await page.evaluate(() => {
    for (const p of ['--safe-top', '--safe-right', '--safe-bottom', '--safe-left']) {
      document.documentElement.style.removeProperty(p);
    }
  });

  // Switch to iPhone Landscape (844x390) with simulated Dynamic Island / Home Indicator safe areas
  await page.setViewportSize({ width: 844, height: 390 });
  const diInsets = { top: 0, right: 59, bottom: 21, left: 59 };
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--safe-left', '59px');
    document.documentElement.style.setProperty('--safe-right', '59px');
    document.documentElement.style.setProperty('--safe-bottom', '21px');
    window.model.game.steer(0);
    window.advanceTime(20);
  });
  const landTel = await assertInViewport(page, '.telemetry', 'Telemetry pill (landscape)', diInsets);
  const landLeft = await assertInViewport(page, '#left', 'Left steer pad (landscape)', diInsets);
  const landRight = await assertInViewport(page, '#right', 'Right steer pad (landscape)', diInsets);
  if (await page.locator('#tubeBadge').isVisible()) {
    const landTube = await assertInViewport(page, '#tubeBadge', 'Tube badge (landscape)', diInsets);
    assertNoOverlap(landTel, landTube, '.telemetry (landscape)', '#tubeBadge (landscape)');
  }
  if (await page.locator('#steerHint').evaluate(el => getComputedStyle(el).opacity !== '0')) {
    const landHint = await assertInViewport(page, '#steerHint', 'Steer hint (landscape)', diInsets);
    assertNoOverlap(landLeft, landHint, '#left (landscape)', '#steerHint (landscape)');
    assertNoOverlap(landHint, landRight, '#steerHint (landscape)', '#right (landscape)');
  }
  await page.screenshot({ path: path.join(SHOTS, '05-surf-barrel-landscape.png') });

  // Push over the top of the barrel while in landscape (844x390 + Dynamic Island insets)
  // to verify landscape miss wipeout summary (#newBestTag + #rideSummary + #action)
  await page.keyboard.down('ArrowRight');
  await page.evaluate(() => window.advanceTime(3200));
  await page.keyboard.up('ArrowRight');
  const afterMiss = await getState();
  assert.equal(afterMiss.game.phase, 'miss', 'Climbing over top must trigger wipeout');
  assert.ok(afterMiss.game.score > 0);
  assert.equal(await page.locator('#newBestTag').isVisible(), true, '#newBestTag must be visible on first personal best wipeout');
  assert.equal(await page.locator('#rideSummary').isVisible(), true, '#rideSummary must be visible after surfing > 3m');
  const landPrompt = await assertInViewport(page, '#ridePrompt', 'Wipeout summary card (landscape DI)', diInsets);
  await assertInViewport(page, '#newBestTag', 'New best badge (landscape DI)', diInsets);
  await assertInViewport(page, '#rideSummary', 'Ride summary grid (landscape DI)', diInsets);
  await assertInViewport(page, '#action', 'Try again button (landscape DI)', diInsets);
  assertNoOverlap(landTel, landPrompt, '.telemetry (landscape DI)', '#ridePrompt (landscape DI)');
  await page.screenshot({ path: path.join(SHOTS, '06b-wipeout-summary-landscape.png') });

  // Also verify wipeout summary card on narrow landscape (568x320) with side cutouts
  await page.setViewportSize({ width: 568, height: 320 });
  const narrowDi = { top: 0, right: 44, bottom: 16, left: 44 };
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--safe-left', '44px');
    document.documentElement.style.setProperty('--safe-right', '44px');
    document.documentElement.style.setProperty('--safe-bottom', '16px');
  });
  const narrowTelMiss = await assertInViewport(page, '.telemetry', 'Telemetry (568x320 miss)', narrowDi);
  const narrowPromptMiss = await assertInViewport(page, '#ridePrompt', 'Wipeout summary (568x320)', narrowDi);
  assertNoOverlap(narrowTelMiss, narrowPromptMiss, '.telemetry (568x320 miss)', '#ridePrompt (568x320)');

  await page.evaluate(() => {
    document.documentElement.style.removeProperty('--safe-left');
    document.documentElement.style.removeProperty('--safe-right');
    document.documentElement.style.removeProperty('--safe-bottom');
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(100);
  await assertInViewport(page, '#ridePrompt', 'Wipeout summary card (390)');
  await page.screenshot({ path: path.join(SHOTS, '06-wipeout-summary-portrait.png') });

  // Hold Try again (#action) -> seamlessly restarts AND builds paddle power!
  const retryBox = await page.locator('#action').boundingBox();
  await page.mouse.move(retryBox.x + retryBox.width / 2, retryBox.y + retryBox.height / 2);
  await page.mouse.down();
  await page.evaluate(() => { window.model.state.paused = true; window.advanceTime(900); });
  const whileHoldingRetry = await getState();
  assert.equal(whileHoldingRetry.game.phase, 'paddle');
  assert.ok(whileHoldingRetry.game.power > 0.3, `Holding Try again must build paddle power (got ${whileHoldingRetry.game.power})`);
  await page.mouse.up();

  await page.click('#exitRide');
  assert.equal((await getState()).game.phase, 'watch');
  assert.equal(await page.locator('#bestPill').isVisible(), true, 'Personal best badge should appear after a ride');

  // 3. Test Standard wave mode on Desktop (1280x720)
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.click('#standard');
  assert.equal((await getState()).standard, true);
  await page.click('#ride');
  await page.evaluate(() => { window.model.state.paused = true; });
  await page.keyboard.down('Space');
  await page.evaluate(() => window.advanceTime(1700));
  await page.keyboard.up('Space');
  await page.keyboard.down('Space');
  await page.keyboard.up('Space');
  await page.evaluate(() => window.advanceTime(300));
  await page.keyboard.down('Space');
  await page.keyboard.up('Space');
  await page.evaluate(() => window.advanceTime(700));
  const stdSurf = await getState();
  assert.equal(stdSurf.game.phase, 'surf', 'Standard wave ride must enter surf phase');
  await page.screenshot({ path: path.join(SHOTS, '07-surf-standard-desktop.png') });

  // Assert zero errors and zero external network requests
  assert.deepEqual(externalRequests, [], `External network requests forbidden: ${externalRequests.join(', ')}`);
  assert.deepEqual(errors, [], `Runtime console/page errors: ${errors.join(' | ')}`);
  console.log('[e2e] ALL web, PWA, mobile responsive, and full Barrel+Standard gameplay E2E checks PASSED!');
} finally {
  await browser.close();
  server.close();
}
