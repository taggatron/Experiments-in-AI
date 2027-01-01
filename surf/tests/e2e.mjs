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
  '.jpg': 'image/jpeg',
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
  assert.match(swText, /assets\/earth\.jpg/, 'built dist/sw.js must precache NASA Blue Marble earth.jpg');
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
      window.CapacitorCustomPlatform = { name: 'ios' };
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios' };
      // Also exercise older-WebView compatibility path when CanvasRenderingContext2D.roundRect is absent
      delete CanvasRenderingContext2D.prototype.roundRect;
    });
    const natPage = await natCtx.newPage();
    natPage.on('console', m => { if (m.type() === 'error') errors.push(`native console.error: ${m.text()}`); });
    natPage.on('pageerror', e => errors.push(`native pageerror: ${e.message}`));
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
    // Verify native app caps Earth texture to <= 4096 (4096x2048) and renders globe without ctx.roundRect
    await natPage.click('#worldBtn');
    await natPage.waitForSelector('#worldMap:not([hidden])');
    await natPage.waitForFunction(() => window.model.worldMap.snapshot().earthReady === true, { timeout: 10000 });
    const natSnap = await natPage.evaluate(() => ({
      snap: window.model.worldMap.snapshot(),
      glErr: document.querySelector('canvas').getContext('webgl2')?.getError?.() ?? -1,
    }));
    assert.equal(natSnap.glErr, 0, `Expected zero WebGL errors on native globe (got ${natSnap.glErr})`);
    assert.ok(Array.isArray(natSnap.snap.earthSize) && natSnap.snap.earthSize[0] <= 4096 && natSnap.snap.earthSize[1] <= 2048,
      `Native app must cap Earth texture within 4096x2048 (got ${JSON.stringify(natSnap.snap.earthSize)})`);
    assert.equal(natSnap.snap.earthSize[0], 4096, `Expected 4096px wide Earth texture on native (got ${natSnap.snap.earthSize[0]})`);
    assert.equal(natSnap.snap.earthSize[1], 2048, `Expected 2048px tall Earth texture on native (got ${natSnap.snap.earthSize[1]})`);
    await natCtx.close();

    // Also verify non-native GPUs with MAX_TEXTURE_SIZE = 4096 resize 5400x2700 cleanly with zero GL errors
    const capCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await capCtx.addInitScript(() => {
      const orig = WebGL2RenderingContext.prototype.getParameter;
      WebGL2RenderingContext.prototype.getParameter = function(p) {
        if (p === this.MAX_TEXTURE_SIZE) return 4096;
        return orig.call(this, p);
      };
    });
    const capPage = await capCtx.newPage();
    capPage.on('console', m => { if (m.type() === 'error') errors.push(`cap4096 console.error: ${m.text()}`); });
    capPage.on('pageerror', e => errors.push(`cap4096 pageerror: ${e.message}`));
    await capPage.goto(`${baseUrl}/?pause`);
    await capPage.waitForSelector('#loading', { state: 'hidden', timeout: 10000 });
    await capPage.click('#worldBtn');
    await capPage.waitForFunction(() => window.model.worldMap.snapshot().earthReady === true, { timeout: 10000 });
    const capCheck = await capPage.evaluate(() => ({
      earthSize: window.model.worldMap.snapshot().earthSize,
      glErr: document.querySelector('canvas').getContext('webgl2')?.getError?.() ?? -1,
    }));
    assert.equal(capCheck.glErr, 0, `Expected zero WebGL errors on MAX_TEXTURE_SIZE=4096 GPU (got ${capCheck.glErr})`);
    assert.deepEqual(capCheck.earthSize, [4096, 2048], `Expected 4096x2048 Earth texture on 4096-capped GPU (got ${JSON.stringify(capCheck.earthSize)})`);
    await capCtx.close();
  }

  // Check zero HUD clipping on iPhone portrait (390x844)
  await assertInViewport(page, '#barrel', 'Barrel button (390)');
  await assertInViewport(page, '#standard', 'Standard button (390)');
  await assertInViewport(page, '#ride', 'Ride wave button (390)');
  await assertInViewport(page, '#worldBtn', 'World map button (390)');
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
  await assertInViewport(page, '#worldBtn', 'World map button (320)');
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

  // 4. Test World Map, Rotating 3D Globe, Filters, and All 3 Nav Types (Plane, Boat, Jet)
  await page.click('#exitRide');
  await page.click('#worldBtn');
  await page.waitForSelector('#worldMap:not([hidden])');
  // Pause rAF loop for deterministic globe stepping and wait for NASA earth.jpg texture load
  await page.evaluate(() => { window.model.state.paused = true; });
  await page.waitForFunction(() => window.model.worldMap.snapshot().earthReady === true, { timeout: 10000 });
  await page.evaluate(() => window.advanceTime(50));

  const mapOpen = await getState();
  assert.equal(mapOpen.mapping, true, 'World map must be active');
  assert.equal(mapOpen.map.home, 0, 'Tour starts at Pipeline (0)');
  assert.equal(mapOpen.map.earthReady, true, 'NASA earth.jpg texture must be loaded');

  // Verify desktop layout bounds & zero clipping (including ALL 6 region filter chips)
  const dockBox = await assertInViewport(page, '#mapDock', 'World map dock (1280)');
  await assertInViewport(page, '#mapCard', 'World map card (1280)');
  await assertInViewport(page, '#mapGo', 'World map CTA (1280)');
  await assertInViewport(page, '#mapZoomIn', 'Globe zoom in (1280)');
  const zoneButtons = await page.locator('#zoneFilter button').all();
  assert.equal(zoneButtons.length, 6, 'All 6 region filter chips must exist');
  for (const btn of zoneButtons) {
    const bb = await btn.boundingBox();
    assert.ok(bb && bb.x >= dockBox.x - 1 && bb.x + bb.width <= dockBox.x + dockBox.width + 1,
      `Region chip "${await btn.textContent()}" must fit inside #mapDock without clipping`);
  }
  await page.screenshot({ path: path.join(SHOTS, '08-world-map-desktop.png') });

  // Drag globe manually -> verify 3D globe rotates, and pausing before release kills ghost inertia
  const camBeforeDrag = (await getState()).map.camera;
  await page.mouse.move(820, 360);
  await page.mouse.down();
  await page.mouse.move(680, 320, { steps: 6 });
  await page.waitForTimeout(140);
  const lonAtPauseRelease = (await getState()).map.camera.lon;
  await page.mouse.up();
  await page.evaluate(() => window.advanceTime(400));
  const camAfterDrag = (await getState()).map.camera;
  assert.notEqual(camAfterDrag.lon, camBeforeDrag.lon, 'Dragging the globe must rotate longitude');
  assert.ok(Math.abs(camAfterDrag.lon - lonAtPauseRelease) < 0.5,
    `Holding finger stationary before release must not fling globe (drift=${Math.abs(camAfterDrag.lon - lonAtPauseRelease)})`);

  // Verify 2-finger pinch-zoom works and 3-finger touch does NOT wildly spin the globe
  const camBeforeMulti = (await getState()).map.camera;
  await page.evaluate(() => {
    const ov = document.getElementById('mapOverlay');
    ov.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 21, clientX: 760, clientY: 360, bubbles: true }));
    ov.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 22, clientX: 840, clientY: 360, bubbles: true }));
    ov.dispatchEvent(new PointerEvent('pointermove', { pointerId: 22, clientX: 920, clientY: 360, bubbles: true }));
    ov.dispatchEvent(new PointerEvent('pointerup', { pointerId: 21, clientX: 760, clientY: 360, bubbles: true }));
    ov.dispatchEvent(new PointerEvent('pointerup', { pointerId: 22, clientX: 920, clientY: 360, bubbles: true }));
  });
  const camAfterPinch = (await getState()).map.camera;
  assert.ok(camAfterPinch.zoom > camBeforeMulti.zoom * 1.3, '2-finger pinch out must zoom globe in');
  await page.evaluate(() => {
    const ov = document.getElementById('mapOverlay');
    ov.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 31, clientX: 740, clientY: 360, bubbles: true }));
    ov.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 32, clientX: 820, clientY: 360, bubbles: true }));
    ov.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 33, clientX: 900, clientY: 360, bubbles: true }));
    ov.dispatchEvent(new PointerEvent('pointermove', { pointerId: 31, clientX: 620, clientY: 360, bubbles: true }));
    ov.dispatchEvent(new PointerEvent('pointerup', { pointerId: 31, clientX: 620, clientY: 360, bubbles: true }));
    ov.dispatchEvent(new PointerEvent('pointerup', { pointerId: 32, clientX: 820, clientY: 360, bubbles: true }));
    ov.dispatchEvent(new PointerEvent('pointerup', { pointerId: 33, clientX: 900, clientY: 360, bubbles: true }));
  });
  const camAfter3Finger = (await getState()).map.camera;
  assert.equal(camAfter3Finger.lon, camAfterPinch.lon, '3-finger touch must not spin the globe');
  await page.click('#mapHome');
  await page.evaluate(() => window.advanceTime(800));

  // Test direct globe pin tap hit-testing on #mapOverlay (center on Pipeline, tap Malibu directly on the 3D globe)
  await page.click('#breakList [data-spot="0"]');
  await page.evaluate(() => window.advanceTime(800));
  const malibuPt = await page.evaluate(() => {
    const cam = window.model.worldMap.snapshot().camera;
    const dock = document.getElementById('mapDock').getBoundingClientRect();
    const tools = document.getElementById('mapZoomIn').getBoundingClientRect();
    const left = dock.right + 8, rightLimit = tools.left - 8;
    const vw = rightLimit - left, vh = window.innerHeight - 22;
    const cx = left + vw * 0.5, cy = 8 + vh * 0.5;
    const r = Math.max(40, Math.min(vw * 0.464, vh * 0.47)) * cam.zoom;
    const rad = Math.PI / 180;
    const lon = cam.lon * rad, lat = cam.lat * rad;
    const east = [Math.cos(lon), 0, -Math.sin(lon)];
    const north = [-Math.sin(lon) * Math.sin(lat), Math.cos(lat), -Math.cos(lon) * Math.sin(lat)];
    const mLat = 34.034 * rad, mLon = -118.68 * rad;
    const v = [Math.cos(mLat) * Math.sin(mLon), Math.sin(mLat), Math.cos(mLat) * Math.cos(mLon)];
    return {
      x: cx + r * (east[0] * v[0] + east[1] * v[1] + east[2] * v[2]),
      y: cy - r * (north[0] * v[0] + north[1] * v[1] + north[2] * v[2]),
    };
  });
  await page.mouse.click(malibuPt.x, malibuPt.y);
  await page.evaluate(() => window.advanceTime(60));
  assert.equal((await getState()).map.dest, 1, 'Tapping Malibu pin directly on the 3D globe must select Malibu');
  await page.click('#breakList [data-spot="0"]');
  await page.evaluate(() => window.advanceTime(800));

  // Test zoom controls (+) and (-)
  const zoomBefore = (await getState()).map.camera.zoom;
  await page.click('#mapZoomIn');
  const zoomAfterIn = (await getState()).map.camera.zoom;
  assert.ok(zoomAfterIn > zoomBefore, 'Zoom in must increase globe zoom');
  await page.click('#mapZoomOut');

  // Test wave-type filter (Standard) & region filter (Americas)
  await page.click('#waveFilter [data-wave="standard"]');
  await page.click('#zoneFilter [data-zone="americas"]');
  const filteredRows = await page.locator('#breakList .spotRow').count();
  assert.ok(filteredRows >= 4 && filteredRows < 42, `Filtered Americas Standard breaks should narrow list (got ${filteredRows})`);
  await page.click('#waveFilter [data-wave="all"]');
  await page.click('#zoneFilter [data-zone="all"]');

  // Select a locked break (Supertubos, id=5) -> globe rotates smoothly, Plane vs Boat switches route to sea lane, CTA stays locked
  const lonBeforeAim = (await getState()).map.camera.lon;
  await page.click('#breakList [data-spot="5"]');
  await page.evaluate(() => window.advanceTime(900));
  await page.click('#navModes [data-nav="plane"]');
  const lockedPlane = await getState();
  await page.click('#navModes [data-nav="boat"]');
  const lockedBoat = await getState();
  assert.equal(lockedPlane.map.dest, 5, 'Locked break can be inspected on the globe');
  assert.notEqual(lockedPlane.map.camera.lon, lonBeforeAim, 'Selecting a break rotates the globe toward it');
  assert.equal(lockedBoat.map.seaRoute, true, 'Boat mode switches preview route to maritime sea lane');
  assert.ok(lockedBoat.map.distanceKm > lockedPlane.map.distanceKm + 2000,
    `Pipeline->Supertubos sea route (${lockedBoat.map.distanceKm} km) must route around continents vs air (${lockedPlane.map.distanceKm} km)`);
  if (lockedPlane.tour.points < 2400) {
    assert.equal(await page.locator('#mapGo').isDisabled(), true, 'Locked break CTA must be disabled');
  }

  // Test Nav Type 1: Floatplane (Pipeline -> Malibu) with continuous globe rotation!
  await page.click('#breakList [data-spot="1"]');
  await page.click('#navModes [data-nav="plane"]');
  assert.equal((await getState()).map.nav, 'plane');
  await page.click('#mapGo');
  assert.equal((await getState()).map.flying, true, 'Plane travel must start animation');
  const lonStart = (await getState()).map.camera.lon;
  await page.evaluate(() => window.advanceTime(1200));
  const midPlane = await getState();
  assert.equal(midPlane.map.flying, true, 'Plane should still be in mid-flight at 1.2s');
  assert.ok(midPlane.map.flight > 0.2 && midPlane.map.flight < 0.85, `Mid-flight progress expected, got ${midPlane.map.flight}`);
  assert.notEqual(midPlane.map.camera.lon, lonStart, 'Globe must rotate continuously during Plane animation');
  await page.screenshot({ path: path.join(SHOTS, '09-globe-flight-plane.png') });
  // Complete arrival at Malibu
  await page.evaluate(() => window.advanceTime(4500));
  const afterMalibu = await getState();
  assert.equal(afterMalibu.mapping, false, 'Completing flight closes map onto destination wave');
  assert.equal(afterMalibu.breakId, 1, 'Arrived at Malibu (id=1)');
  assert.equal(afterMalibu.standard, true, 'Malibu preset sets Standard wave type');
  assert.ok(Math.abs(afterMalibu.size - 3.1 / 3.9) < 0.02, 'Malibu preset sets 3.1m face height');
  await page.screenshot({ path: path.join(SHOTS, '10-arrived-malibu.png') });

  // Test Nav Type 2: Surf Boat (Malibu -> Pipeline) on iPhone Portrait (390x844)!
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('#worldBtn');
  await page.evaluate(() => { window.model.state.paused = true; });
  await assertInViewport(page, '#mapDockHead', 'Map header (390)');
  await assertInViewport(page, '#mapCard', 'Map card (390)');
  await assertInViewport(page, '#mapGo', 'Map CTA (390)');
  await assertInViewport(page, '#mapZoomIn', 'Globe zoom in (390)');
  await page.screenshot({ path: path.join(SHOTS, '11-world-map-portrait.png') });

  // Open mobile Spots drawer, pick Pipeline (0), switch to Boat, sail back!
  await page.click('#mapToggleList');
  await page.waitForSelector('#worldMap.drawer-open');
  assert.equal(await page.locator('#earthCredit').isVisible(), false, '#earthCredit must stay hidden while portrait Spots drawer is open');
  await page.click('#breakList [data-spot="0"]');
  await page.click('#navModes [data-nav="boat"]');
  assert.equal((await getState()).map.nav, 'boat');
  await page.click('#mapGo');
  const boatLon0 = (await getState()).map.camera.lon;
  await page.evaluate(() => window.advanceTime(1400));
  const midBoat = await getState();
  assert.equal(midBoat.map.flying, true, 'Boat voyage active at 1.4s');
  assert.notEqual(midBoat.map.camera.lon, boatLon0, 'Globe rotates continuously during Surf Boat voyage');
  // Verify #earthCredit stays cleanly on a single line during portrait mid-flight (and clears safe-top & #transitBar)
  const creditBox = await assertInViewport(page, '#earthCredit', 'Earth credit mid-flight (390)');
  const transitPortBox = await assertInViewport(page, '#transitBar', 'Transit bar mid-flight (390)');
  assert.ok(creditBox.height <= 22, `Mid-flight portrait #earthCredit must stay on 1 line (got height=${creditBox.height})`);
  assertNoOverlap(creditBox, transitPortBox, '#earthCredit (390)', '#transitBar (390)');
  await page.evaluate(() => { document.documentElement.style.setProperty('--safe-top', '59px'); });
  const creditSafeBox = await assertInViewport(page, '#earthCredit', 'Earth credit mid-flight with top safe area', { top: 59, right: 0, bottom: 0, left: 0 });
  assert.ok(creditSafeBox.height <= 22, `Mid-flight #earthCredit with safe-top must stay on 1 line (got height=${creditSafeBox.height})`);
  await page.evaluate(() => { document.documentElement.style.removeProperty('--safe-top'); });
  await page.screenshot({ path: path.join(SHOTS, '12-globe-voyage-boat.png') });
  await page.evaluate(() => window.advanceTime(5000));
  assert.equal((await getState()).breakId, 0, 'Surf Boat arrived back at Pipeline (id=0)');

  // Test Nav Type 3: Surf Jet + Skip button + Narrow Landscape (568x320) + Mobile Landscape (844x390 with DI insets) + iPhone SE (320x568)!
  await page.setViewportSize({ width: 320, height: 568 });
  await page.click('#worldBtn');
  await page.evaluate(() => { window.model.state.paused = true; });
  await assertInViewport(page, '#mapDockHead', 'Map header (320)');
  await assertInViewport(page, '#mapCard', 'Map card (320)');
  await assertInViewport(page, '#mapGo', 'Map CTA (320)');

  // Verify ultra-narrow landscape (568x320) never clips #mapNext or Jet nav mode button!
  await page.setViewportSize({ width: 568, height: 320 });
  await page.waitForTimeout(50);
  const narrowDock = await assertInViewport(page, '#mapDock', 'Map dock (568x320)');
  for (const [sel, lbl] of [
    ['#mapPrev', 'Prev btn (568x320)'],
    ['#mapNext', 'Next btn (568x320)'],
    ['#navModes [data-nav="plane"]', 'Plane btn (568x320)'],
    ['#navModes [data-nav="boat"]', 'Boat btn (568x320)'],
    ['#navModes [data-nav="jet"]', 'Jet btn (568x320)'],
    ['#mapGo', 'Map CTA (568x320)'],
  ]) {
    const b = await assertInViewport(page, sel, lbl);
    assert.ok(b.x >= narrowDock.x - 1 && b.x + b.width <= narrowDock.x + narrowDock.width + 1,
      `${lbl} must stay strictly inside #mapDock (box=${JSON.stringify(b)}, dock=${JSON.stringify(narrowDock)})`);
  }

  await page.setViewportSize({ width: 844, height: 390 });
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--safe-left', '59px');
    document.documentElement.style.setProperty('--safe-right', '59px');
    document.documentElement.style.setProperty('--safe-bottom', '21px');
  });
  await page.waitForTimeout(60);
  await assertInViewport(page, '#mapDock', 'Map dock (844x390 DI)', diInsets);
  await assertInViewport(page, '#mapGo', 'Map CTA (844x390 DI)', diInsets);
  await assertInViewport(page, '#mapZoomIn', 'Globe zoom in (844x390 DI)', diInsets);
  await page.screenshot({ path: path.join(SHOTS, '13-world-map-landscape.png') });

  await page.click('#mapNext');
  assert.equal((await getState()).map.dest, 1, 'Next stepper selects Malibu');
  await page.click('#navModes [data-nav="jet"]');
  assert.equal((await getState()).map.nav, 'jet');
  await page.click('#mapGo');
  const jetLon0 = (await getState()).map.camera.lon;
  await page.evaluate(() => window.advanceTime(800));
  const midJet = await getState();
  assert.equal(midJet.map.flying, true, 'Jet flight active at 0.8s');
  assert.notEqual(midJet.map.camera.lon, jetLon0, 'Globe rotates continuously during Surf Jet flight');
  // Verify landscape mid-flight #earthCredit never collides with #transitBar (including Dynamic Island insets)
  const creditLandBox = await assertInViewport(page, '#earthCredit', 'Earth credit mid-flight (844x390 DI)', diInsets);
  const transitLandBox = await assertInViewport(page, '#transitBar', 'Transit bar mid-flight (844x390 DI)', diInsets);
  assert.ok(creditLandBox.height <= 22, `Mid-flight landscape #earthCredit must stay on 1 line (got height=${creditLandBox.height})`);
  assertNoOverlap(creditLandBox, transitLandBox, '#earthCredit (844x390 DI)', '#transitBar (844x390 DI)');
  await page.screenshot({ path: path.join(SHOTS, '14-globe-flight-jet.png') });
  await page.click('#mapSkip');
  assert.equal((await getState()).mapping, false, 'Skip completes arrival immediately');
  assert.equal((await getState()).breakId, 1, 'Skipped jet flight arrives at Malibu');

  // Verify #unlockToast never overlaps .telemetry or #tubeBadge across portrait, narrow landscape, and desktop!
  await page.evaluate(() => {
    for (const p of ['--safe-left', '--safe-right', '--safe-bottom']) {
      document.documentElement.style.removeProperty(p);
    }
  });
  await page.click('#ride');
  await page.evaluate(() => {
    window.model.state.paused = true;
    const toast = document.getElementById('unlockToast');
    toast.textContent = 'Unlocked Snapper Rocks · Queensland, Australia';
    toast.hidden = false;
    const tb = document.getElementById('tubeBadge');
    tb.textContent = 'IN THE TUBE · 2.4s · ×3';
    tb.hidden = false;
  });
  for (const [label, w, h] of [['390x844', 390, 844], ['320x568', 320, 568], ['568x320', 568, 320], ['844x390', 844, 390], ['1280x720', 1280, 720]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(30);
    const bToast = await assertInViewport(page, '#unlockToast', `Unlock toast (${label})`);
    const bTel = await assertInViewport(page, '.telemetry', `Telemetry (${label})`);
    const bTube = await assertInViewport(page, '#tubeBadge', `Tube badge (${label})`);
    assertNoOverlap(bToast, bTel, `#unlockToast (${label})`, `.telemetry (${label})`);
    assertNoOverlap(bToast, bTube, `#unlockToast (${label})`, `#tubeBadge (${label})`);
  }
  await page.evaluate(() => {
    document.getElementById('unlockToast').hidden = true;
    document.getElementById('tubeBadge').hidden = true;
  });
  await page.click('#exitRide');

  // Verify Lineup <-> World Map round-trip and zero clipping of #lineupMap
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('#reselect');
  await page.waitForSelector('#lineup:not([hidden])');
  await assertInViewport(page, '#lineupMap', 'Lineup World Map button (390)');
  await assertInViewport(page, '#watchOnly', 'Lineup Watch button (390)');
  await page.screenshot({ path: path.join(SHOTS, '15-lineup-with-world-btn.png') });
  await page.click('#lineupMap');
  await page.waitForSelector('#worldMap:not([hidden])');
  await page.click('#mapClose');
  await page.waitForSelector('#lineup:not([hidden])');
  await page.click('#watchOnly');

  // Assert zero errors and zero external network requests
  assert.deepEqual(externalRequests, [], `External network requests forbidden: ${externalRequests.join(', ')}`);
  assert.deepEqual(errors, [], `Runtime console/page errors: ${errors.join(' | ')}`);
  console.log('[e2e] ALL web, PWA, mobile responsive, full Barrel+Standard gameplay, and Rotating Globe World Map E2E checks PASSED!');
} finally {
  await browser.close();
  server.close();
}
