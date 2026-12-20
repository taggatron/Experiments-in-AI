const fs = require('fs');
const path = require('path');
const http = require('http');
const { pathToFileURL } = require('url');
const assert = require('node:assert/strict');

function loadPlaywright() {
  try {
    return require('playwright');
  } catch {
    const codexPath = path.join(
      process.env.HOME || '',
      '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'
    );
    return require(codexPath);
  }
}

const { chromium } = loadPlaywright();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

function startGameServer(gameDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
      const fullPath = path.resolve(gameDir, rel);
      if (!fullPath.startsWith(path.resolve(gameDir))) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      fs.readFile(fullPath, (err, data) => {
        if (err) {
          res.writeHead(404);
          res.end('Not Found');
          return;
        }
        const ext = path.extname(fullPath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/` });
    });
  });
}

function attachErrorWatchers(page) {
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', err => pageErrors.push(err.message));
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  return {
    assertClean(label) {
      assert.deepEqual(pageErrors, [], `${label}: unexpected pageerrors`);
      assert.deepEqual(consoleErrors, [], `${label}: unexpected console errors`);
    }
  };
}

async function worldToScreen(page, wx, wy) {
  return page.evaluate(({ wx, wy }) => ({
    x: W / 2 + (wx - cam.x) * s,
    y: (H + T - B) / 2 + (wy - cam.y) * s
  }), { wx, wy });
}

async function centerOnWorld(page, wx, wy) {
  await page.evaluate(({ wx, wy }) => {
    const candidates = [
      { z: zoom, dx: 0, dy: 0 },
      { z: zoom, dx: 0, dy: -90 },
      { z: zoom, dx: 0, dy: 90 },
      { z: Math.max(zoom, 1.6), dx: 0, dy: 0 },
      { z: Math.max(zoom, 1.6), dx: 0, dy: -90 },
      { z: Math.max(zoom, 2.0), dx: 0, dy: 0 }
    ];
    for (const cnd of candidates) {
      zoom = cnd.z;
      cam = { x: wx + cnd.dx, y: wy + cnd.dy };
      view();
      const sx = W / 2 + (wx - cam.x) * s;
      const sy = (H + T - B) / 2 + (wy - cam.y) * s;
      const el = document.elementFromPoint(sx, sy);
      if (el && el.id === 'field' && sx > 16 && sx < W - 16 && sy > T + 16 && sy < H - B - 16) {
        draw();
        return;
      }
    }
    draw();
  }, { wx, wy });
}

async function dispatchTouch(cdp, type, touchPoints) {
  await cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
}

async function swipeTouch(cdp, x1, y1, x2, y2, steps = 8) {
  await dispatchTouch(cdp, 'touchStart', [{ x: x1, y: y1, id: 0 }]);
  for (let i = 1; i <= steps; i++) {
    const f = i / steps;
    await dispatchTouch(cdp, 'touchMove', [{
      x: Math.round(x1 + (x2 - x1) * f),
      y: Math.round(y1 + (y2 - y1) * f),
      id: 0
    }]);
  }
  await dispatchTouch(cdp, 'touchEnd', []);
}

async function pinchTouch(cdp, cx, cy, startDist, endDist, steps = 8) {
  const half0 = startDist / 2;
  const p1Start = { x: Math.round(cx - half0), y: Math.round(cy), id: 0 };
  const p2Start = { x: Math.round(cx + half0), y: Math.round(cy), id: 1 };
  await dispatchTouch(cdp, 'touchStart', [p1Start]);
  await dispatchTouch(cdp, 'touchStart', [p1Start, p2Start]);
  for (let i = 1; i <= steps; i++) {
    const f = i / steps;
    const half = (startDist + (endDist - startDist) * f) / 2;
    await dispatchTouch(cdp, 'touchMove', [
      { x: Math.round(cx - half), y: Math.round(cy), id: 0 },
      { x: Math.round(cx + half), y: Math.round(cy), id: 1 }
    ]);
  }
  const halfEnd = endDist / 2;
  await dispatchTouch(cdp, 'touchEnd', [{ x: Math.round(cx - halfEnd), y: Math.round(cy), id: 0 }]);
  await dispatchTouch(cdp, 'touchEnd', []);
}

async function longPressTouch(cdp, page, x, y, holdMs = 430) {
  await dispatchTouch(cdp, 'touchStart', [{ x: Math.round(x), y: Math.round(y), id: 0 }]);
  await page.waitForTimeout(holdMs);
  await dispatchTouch(cdp, 'touchEnd', []);
}

async function assertHudLayout(page, label, { checkVersus = false } = {}) {
  const result = await page.evaluate(({ checkVersus }) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const tol = 1.5;

    function box(el) {
      if (!el) return null;
      const st = getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden') return null;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return null;
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    }

    function overlaps(a, b) {
      if (!a || !b) return false;
      return a.left < b.right - tol && a.right > b.left + tol && a.top < b.bottom - tol && a.bottom > b.top + tol;
    }

    function inBounds(name, r) {
      if (!r) return null;
      if (r.left < -tol || r.top < -tol || r.right > vw + tol || r.bottom > vh + tol) {
        return `${name} out of viewport (${JSON.stringify(r)} vs ${vw}x${vh})`;
      }
      return null;
    }

    const footerEl = document.querySelector('footer');
    const mapEl = document.getElementById('map');
    const mapInsideFooter = !!(footerEl && mapEl && footerEl.contains(mapEl) && getComputedStyle(mapEl).position !== 'fixed');

    const els = {
      header: box(document.querySelector('header')),
      versusBar: box(document.getElementById('versusBar')),
      aside: box(document.querySelector('aside')),
      map: box(mapEl),
      zoom: box(document.getElementById('zoom')),
      cancelMode: box(document.getElementById('cancelMode')),
      notice: box(document.getElementById('notice')),
      footer: box(footerEl)
    };

    const issues = [];
    for (const [k, r] of Object.entries(els)) {
      const err = inBounds(k, r);
      if (err) issues.push(err);
    }

    const pairs = [
      ['header', 'aside'],
      ['header', 'map'],
      ['header', 'versusBar'],
      ['header', 'footer'],
      ['versusBar', 'aside'],
      ['versusBar', 'map'],
      ['versusBar', 'zoom'],
      ['versusBar', 'footer'],
      ['aside', 'map'],
      ['aside', 'zoom'],
      ['aside', 'footer'],
      ['aside', 'cancelMode'],
      ['map', 'zoom'],
      ...(mapInsideFooter ? [] : [['map', 'footer']]),
      ['map', 'cancelMode'],
      ['zoom', 'footer'],
      ['zoom', 'cancelMode'],
      ['cancelMode', 'footer'],
      ['notice', 'header'],
      ['notice', 'versusBar'],
      ['notice', 'aside'],
      ['notice', 'map'],
      ['notice', 'zoom'],
      ['notice', 'cancelMode'],
      ['notice', 'footer']
    ];
    for (const [a, b] of pairs) {
      if (overlaps(els[a], els[b])) {
        issues.push(`overlap between ${a} (${JSON.stringify(els[a])}) and ${b} (${JSON.stringify(els[b])})`);
      }
    }

    if (checkVersus) {
      if (!els.versusBar) {
        issues.push('versusBar expected visible in 2P mode');
      } else {
        const btns = ['v-rebel', 'swapTab', 'v-empire', 'swapPause'].map(id => ({
          id,
          r: box(document.getElementById(id))
        }));
        for (const b of btns) {
          if (!b.r) issues.push(`versus button ${b.id} missing/hidden`);
          else {
            const err = inBounds(`versus.${b.id}`, b.r);
            if (err) issues.push(err);
          }
        }
        const ys = btns.filter(b => b.r).map(b => b.r.top + b.r.height / 2);
        if (ys.length === 4 && Math.max(...ys) - Math.min(...ys) > 10) {
          issues.push(`versusBar wrapped onto multiple rows: centers=${ys.join(',')}`);
        }
        for (let i = 0; i < btns.length; i++) {
          for (let j = i + 1; j < btns.length; j++) {
            if (overlaps(btns[i].r, btns[j].r)) {
              issues.push(`versus buttons overlap: ${btns[i].id} & ${btns[j].id}`);
            }
          }
        }
      }
    }

    return {
      overflow: document.documentElement.scrollWidth > vw,
      scrollWidth: document.documentElement.scrollWidth,
      vw,
      issues
    };
  }, { checkVersus });

  assert.equal(result.overflow, false, `${label}: horizontal overflow ${result.scrollWidth} > ${result.vw}`);
  assert.deepEqual(result.issues, [], `${label}: HUD layout issues`);
}

async function verifyViewportContract(browser, url, spec) {
  const { name, width, height, hasTouch, isMobile, touchTargets, ratioCheck } = spec;
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch,
    isMobile: !!isMobile
  });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const watcher = attachErrorWatchers(page);

  try {
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForTimeout(250);

    // 1. Assets + viewport/CSS guardrails + battlefield height ratio
    const info = await page.evaluate(() => {
      const meta = document.querySelector('meta[name="viewport"]')?.getAttribute('content') || '';
      const htmlStyle = getComputedStyle(document.documentElement);
      const bodyStyle = getComputedStyle(document.body);
      const fieldStyle = getComputedStyle(document.getElementById('field'));
      const mapStyle = getComputedStyle(document.getElementById('map'));
      const overscroll = htmlStyle.overscrollBehavior === 'none' || bodyStyle.overscrollBehavior === 'none';
      const assetsOk = art.every(a => a.naturalWidth > 0) && land.naturalWidth > 0
        && courierArt.naturalWidth > 0 && xwingArt.naturalWidth > 0 && tieArt.naturalWidth > 0;
      const vh = window.innerHeight - T - B;
      return {
        meta,
        overscroll,
        fieldTouchAction: fieldStyle.touchAction,
        mapTouchAction: mapStyle.touchAction,
        assetsOk,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        T,
        B,
        vh,
        cam: { ...cam }
      };
    });

    assert.equal(info.assetsOk, true, `${name}: all art assets should load`);
    assert.ok(info.meta.includes('viewport-fit=cover'), `${name}: viewport meta missing viewport-fit=cover (${info.meta})`);
    assert.equal(info.overscroll, true, `${name}: overscroll-behavior: none missing`);
    assert.equal(info.fieldTouchAction, 'none', `${name}: #field touch-action must be none`);
    assert.equal(info.mapTouchAction, 'none', `${name}: #map touch-action must be none`);
    assert.ok(info.scrollWidth <= info.innerWidth, `${name}: horizontal overflow ${info.scrollWidth} > ${info.innerWidth}`);

    if (ratioCheck === 'desktop') {
      assert.equal(info.T, 62, `${name}: desktop header T must be 62`);
      assert.equal(info.B, 156, `${name}: desktop footer B must be 156`);
      assert.equal(info.cam.x, 800, `${name}: desktop initial Rebel cam.x must be 800`);
      assert.equal(info.cam.y, 500, `${name}: desktop initial Rebel cam.y must be 500`);
    } else if (ratioCheck === 'landscape') {
      assert.ok(info.vh >= info.innerHeight * 0.60, `${name}: landscape vh (${info.vh}) < 60% of ${info.innerHeight}`);
    } else if (ratioCheck === 'portrait') {
      assert.ok(info.vh >= info.innerHeight * 0.68, `${name}: portrait vh (${info.vh}) < 68% of ${info.innerHeight}`);
    }

    // 2. HUD overlap checks in 1P mode (initial, objPowers, and simultaneous worst-case)
    await assertHudLayout(page, `${name} 1P initial`);
    await page.evaluate(() => {
      add(13, 600, 420);
      add(26, 540, 460);
      started = true;
      wave = 1;
      next = 900;
      if (typeof spawnCarrierLanding === 'function') {
        spawnCarrierLanding(4020, 840, [4, 7, 7], { watch: false, autoTransform: false });
      }
      if (typeof routes !== 'undefined' && routes[0]) {
        hireRoute(routes[0], true);
        tracking = routes[0];
      }
      setBox(true);
      say('Worst-case 1P HUD layout check');
      draw();
    });
    assert.equal(await page.evaluate(() => !$('following').hidden), true, `${name} 1P worst-case: #following should be visible`);
    await assertHudLayout(page, `${name} 1P worst-case`);

    // On mobile, also verify toggled aside state in worst-case 1P layout
    if (touchTargets) {
      await page.locator('#objToggle').tap();
      await page.waitForTimeout(50);
      await assertHudLayout(page, `${name} 1P worst-case toggled aside`);
      await page.locator('#objToggle').tap();
      await page.waitForTimeout(50);
    }

    // Clear temporary mode/notice/tracking before modal checks
    await page.evaluate(() => {
      setBox(false);
      $('notice').hidden = true;
      if (typeof resetTrade === 'function') resetTrade();
      else tracking = null;
      draw();
    });

    // 3. Touch target floor on mobile (header, zoom, toggles, #r0, and #objPowers)
    if (touchTargets) {
      const targetErrors = await page.evaluate(() => {
        const ids = ['mute', 'pause', 'menu', 'orderMode', 'boxSelect', 'home', 'out', 'in', 'objToggle', 'mapToggle', 'r0', 'support', 'ionControl'];
        const errs = [];
        for (const id of ids) {
          const el = document.getElementById(id);
          if (!el) {
            errs.push(`missing #${id}`);
            continue;
          }
          const tapEl = id === 'r0' ? (el.closest('[role="button"]') || el) : el;
          const st = getComputedStyle(tapEl);
          const r = tapEl.getBoundingClientRect();
          if (st.display === 'none' || st.visibility === 'hidden' || r.width <= 0 || r.height <= 0) {
            errs.push(`#${id} not visible on mobile`);
            continue;
          }
          if (r.height < 43.5 || (id !== 'r0' && r.width < 43.5)) {
            errs.push(`#${id} touch target too small: ${r.width.toFixed(1)}x${r.height.toFixed(1)}`);
          }
          if (id === 'r0' && r.width < 43.5) {
            errs.push(`#r0 wrapper too narrow: ${r.width.toFixed(1)}x${r.height.toFixed(1)}`);
          }
        }
        return errs;
      });
      assert.deepEqual(targetErrors, [], `${name}: touch target floor failures`);
    }

    // 4. Trade modal (#trade via #r0) fits viewport & no horizontal overflow
    if (hasTouch) await page.locator('#r0').tap();
    else await page.click('#r0');
    const tradeCheck = await page.evaluate((checkTouchSize) => {
      const d = document.getElementById('trade');
      const r = d.getBoundingClientRect();
      const errs = [];
      if (!d.open) errs.push('#trade did not open');
      if (d.scrollWidth > d.clientWidth + 1) errs.push(`#trade horizontal overflow ${d.scrollWidth} > ${d.clientWidth}`);
      if (r.left < -1 || r.top < -1 || r.right > window.innerWidth + 1 || r.bottom > window.innerHeight + 1) {
        errs.push(`#trade exceeds viewport: ${JSON.stringify(r)}`);
      }
      if (checkTouchSize) {
        for (const btn of d.querySelectorAll('button')) {
          const br = btn.getBoundingClientRect();
          if (br.height < 43.5 || br.width < 43.5) errs.push(`#trade button ${btn.id} too small: ${br.width}x${br.height}`);
        }
      }
      return errs;
    }, !!touchTargets);
    assert.deepEqual(tradeCheck, [], `${name}: #trade modal issues`);
    if (hasTouch) await page.locator('#closeTrade').tap();
    else await page.click('#closeTrade');

    // 5. Panel modal (#menu) fits viewport & 2P Versus bar layout check
    if (hasTouch) await page.locator('#menu').tap();
    else await page.click('#menu');
    const panelCheck = await page.evaluate((checkTouchSize) => {
      const d = document.getElementById('panel');
      const r = d.getBoundingClientRect();
      const errs = [];
      if (!d.open) errs.push('#panel did not open');
      if (d.scrollWidth > d.clientWidth + 1) errs.push(`#panel horizontal overflow ${d.scrollWidth} > ${d.clientWidth}`);
      if (r.left < -1 || r.top < -1 || r.right > window.innerWidth + 1 || r.bottom > window.innerHeight + 1) {
        errs.push(`#panel exceeds viewport: ${JSON.stringify(r)}`);
      }
      if (checkTouchSize) {
        for (const btn of d.querySelectorAll('button')) {
          const br = btn.getBoundingClientRect();
          if (br.height < 43.5) errs.push(`#panel button too short: ${br.height}`);
        }
      }
      return errs;
    }, !!touchTargets);
    assert.deepEqual(panelCheck, [], `${name}: #panel modal issues`);

    if (hasTouch) await page.locator('#panel [data-mode="versus"]').tap();
    else await page.click('#panel [data-mode="versus"]');
    await page.waitForTimeout(80);
    await page.evaluate(() => {
      add(13, 600, 420);
      add(26, 540, 460);
      if (typeof routes !== 'undefined' && routes[0]) {
        hireRoute(routes[0], true);
        tracking = routes[0];
      }
      setBox(true);
      say('Worst-case 2P HUD layout check');
      draw();
    });
    assert.equal(await page.evaluate(() => !$('following').hidden), true, `${name} 2P worst-case: #following should be visible`);
    await assertHudLayout(page, `${name} 2P versus worst-case`, { checkVersus: true });

    if (touchTargets) {
      const versusTargetErrors = await page.evaluate(() => {
        const errs = [];
        for (const id of ['v-rebel', 'swapTab', 'v-empire', 'swapPause']) {
          const el = document.getElementById(id);
          if (!el) { errs.push(`missing #${id}`); continue; }
          const r = el.getBoundingClientRect();
          if (r.width < 43.5 || r.height < 43.5) {
            errs.push(`#${id} touch target too small: ${r.width.toFixed(1)}x${r.height.toFixed(1)}`);
          }
        }
        return errs;
      });
      assert.deepEqual(versusTargetErrors, [], `${name}: #versusBar touch target floor failures`);
    }

    watcher.assertClean(name);
  } finally {
    await context.close();
  }
}

async function runMobileTouchGameplay(browser, url, viewport) {
  const label = `TouchGameplay ${viewport.width}x${viewport.height}`;
  const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const watcher = attachErrorWatchers(page);
  const cdp = await context.newCDPSession(page);

  try {
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForTimeout(250);

    // 0. HUD-initiated targeting preview before first #field touch
    await page.evaluate(() => {
      add(13, 600, 420);
      started = true;
      wave = 1;
      next = 900;
      draw();
    });
    await page.locator('#support').tap();
    const previewInit = await page.evaluate(() => ({
      mode,
      dx: Math.abs(mouse.x - cam.x),
      dy: Math.abs(mouse.y - cam.y)
    }));
    assert.equal(previewInit.mode, 'strafe', `${label}: #support tap enables strafe mode`);
    assert.ok(previewInit.dx < 1 && previewInit.dy < 1, `${label}: mouse initialized to cam before #field touch (${JSON.stringify(previewInit)})`);
    await page.locator('#cancelMode').tap();
    await page.evaluate(() => { setupBattlefield('rebel'); draw(); });

    // Trigger first touch gesture and verify Web Audio unlock
    await page.locator('#pause').tap();
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => paused), true, `${label}: #pause tap pauses`);
    await page.locator('#pause').tap();
    await page.waitForTimeout(120);
    assert.equal(await page.evaluate(() => paused), false, `${label}: #pause tap resumes`);
    assert.equal(await page.evaluate(() => SFX.stats.ready), true, `${label}: Web Audio SFX.stats.ready after touch`);

    // 1. Single-finger drag pan updates cam without clearing sel
    await page.evaluate(() => { sel = [base]; draw(); });
    const cam0 = await page.evaluate(() => ({ x: cam.x, y: cam.y, selId: sel[0]?.id }));
    const panY = Math.round(viewport.height * 0.45);
    await swipeTouch(cdp, Math.round(viewport.width * 0.72), panY, Math.round(viewport.width * 0.32), panY, 10);
    const cam1 = await page.evaluate(() => ({ x: cam.x, y: cam.y, selId: sel[0]?.id }));
    assert.ok(cam1.x > cam0.x + 25, `${label}: single-finger drag pan updated cam.x (${cam0.x} -> ${cam1.x})`);
    assert.equal(cam1.selId, cam0.selId, `${label}: pan preserved selection`);

    // 2. Two-finger pinch-to-zoom (in and out) without altering sel
    const cx = Math.round(viewport.width * 0.5);
    const cy = Math.round(viewport.height * 0.46);
    const z0 = await page.evaluate(() => zoom);
    await pinchTouch(cdp, cx, cy, 56, 176, 10);
    const zIn = await page.evaluate(() => ({ zoom, selId: sel[0]?.id }));
    assert.ok(zIn.zoom > z0 * 1.15, `${label}: pinch-out zoomed in (${z0} -> ${zIn.zoom})`);
    assert.equal(zIn.selId, cam0.selId, `${label}: pinch-in preserved selection`);
    await pinchTouch(cdp, cx, cy, 176, 56, 10);
    const zOut = await page.evaluate(() => ({ zoom, selId: sel[0]?.id }));
    assert.ok(zOut.zoom < zIn.zoom * 0.85, `${label}: pinch-in zoomed out (${zIn.zoom} -> ${zOut.zoom})`);
    assert.equal(zOut.selId, cam0.selId, `${label}: pinch-out preserved selection`);

    // 2b. 3-finger pinch lift test: lifting 1 of 3 fingers + 2px move must not jump cam or zoom
    const p3cx = Math.round(viewport.width * 0.5);
    const p3cy = Math.round(viewport.height * 0.46);
    await dispatchTouch(cdp, 'touchStart', [{ x: p3cx - 45, y: p3cy, id: 0 }]);
    await dispatchTouch(cdp, 'touchStart', [{ x: p3cx - 45, y: p3cy, id: 0 }, { x: p3cx + 45, y: p3cy, id: 1 }]);
    await dispatchTouch(cdp, 'touchStart', [{ x: p3cx - 45, y: p3cy, id: 0 }, { x: p3cx + 45, y: p3cy, id: 1 }, { x: p3cx, y: p3cy - 45, id: 2 }]);
    const before3Lift = await page.evaluate(() => ({ x: cam.x, y: cam.y, zoom }));
    await dispatchTouch(cdp, 'touchEnd', [{ x: p3cx + 45, y: p3cy, id: 1 }, { x: p3cx, y: p3cy - 45, id: 2 }]);
    await dispatchTouch(cdp, 'touchMove', [{ x: p3cx + 47, y: p3cy + 2, id: 1 }, { x: p3cx, y: p3cy - 45, id: 2 }]);
    await dispatchTouch(cdp, 'touchEnd', [{ x: p3cx, y: p3cy - 45, id: 2 }]);
    await dispatchTouch(cdp, 'touchMove', [{ x: p3cx + 2, y: p3cy - 43, id: 2 }]);
    await dispatchTouch(cdp, 'touchEnd', []);
    const after3Lift = await page.evaluate(() => ({ x: cam.x, y: cam.y, zoom }));
    assert.ok(Math.hypot(after3Lift.x - before3Lift.x, after3Lift.y - before3Lift.y) < 20, `${label}: 3-finger lift caused cam jump`);
    assert.ok(Math.abs(after3Lift.zoom - before3Lift.zoom) < 0.05, `${label}: 3-finger lift caused zoom jump`);

    // Reset camera home
    await page.locator('#home').tap();
    await page.waitForTimeout(80);

    // 3. Tap unit -> selects unit
    const engPos = await page.evaluate(() => {
      const e = units.find(u => u.k === 8);
      return { x: e.x, y: e.y };
    });
    await centerOnWorld(page, engPos.x, engPos.y);
    const engScr = await worldToScreen(page, engPos.x, engPos.y);
    await page.touchscreen.tap(engScr.x, engScr.y);
    assert.equal(await page.evaluate(() => sel.length === 1 && sel[0].k === 8), true, `${label}: tap selects Engineer`);

    // 4. Double-tap trooper -> selects nearby squad
    const trPos = await page.evaluate(() => {
      const u = units.find(v => v.k === 6);
      return { x: u.x, y: u.y };
    });
    await centerOnWorld(page, trPos.x, trPos.y);
    const trScr = await worldToScreen(page, trPos.x, trPos.y);
    await page.touchscreen.tap(trScr.x, trScr.y);
    await page.waitForTimeout(90);
    await page.touchscreen.tap(trScr.x, trScr.y);
    const squadCount = await page.evaluate(() => sel.length > 1 && sel.every(u => u.k === 6) ? sel.length : 0);
    assert.ok(squadCount >= 2, `${label}: double-tap selected trooper squad (got ${squadCount})`);

    // 5. #boxSelect + touch drag -> box selects units and clears boxMode
    await page.locator('#boxSelect').tap();
    assert.equal(await page.evaluate(() => boxMode), true, `${label}: #boxSelect enables boxMode`);
    assert.equal(await page.locator('#cancelMode').isVisible(), true, `${label}: #cancelMode shown during boxMode`);
    const boxCorners = await page.evaluate(() => {
      const xs = units.filter(u => u.k === 6).map(u => u.x);
      const ys = units.filter(u => u.k === 6).map(u => u.y);
      return {
        minX: Math.min(...xs) - 35,
        minY: Math.min(...ys) - 35,
        maxX: Math.max(...xs) + 35,
        maxY: Math.max(...ys) + 35
      };
    });
    await centerOnWorld(page, (boxCorners.minX + boxCorners.maxX) / 2, (boxCorners.minY + boxCorners.maxY) / 2);
    const b1 = await worldToScreen(page, boxCorners.minX, boxCorners.minY);
    const b2 = await worldToScreen(page, boxCorners.maxX, boxCorners.maxY);
    await swipeTouch(cdp, b1.x, b1.y, b2.x, b2.y, 8);
    assert.equal(await page.evaluate(() => !boxMode && sel.length >= 2), true, `${label}: boxSelect + drag selects units`);
    assert.equal(await page.locator('#cancelMode').isHidden(), true, `${label}: #cancelMode hidden after boxSelect completes`);

    // 5b. Smart contextual touch tap (without orderMode or long-press)
    await centerOnWorld(page, engPos.x, engPos.y);
    const engSmartScr = await worldToScreen(page, engPos.x, engPos.y);
    await page.touchscreen.tap(engSmartScr.x, engSmartScr.y);
    assert.equal(await page.evaluate(() => sel.length === 1 && sel[0].k === 8 && !mode && !boxMode), true, `${label}: Engineer selected for smart tap`);
    await centerOnWorld(page, 337, 712);
    const cacheSmartScr = await worldToScreen(page, 337, 712);
    await page.touchscreen.tap(cacheSmartScr.x, cacheSmartScr.y);
    assert.equal(await page.evaluate(() => sel[0]?.k === 8 && sel[0]?.target?.k === 9), true, `${label}: smart contextual tap orders Engineer to salvage cache`);

    // Smart contextual tap on hostile unit
    const foeInfo = await page.evaluate(() => {
      const f = add(7, 1200, 560);
      draw();
      return { id: f.id, x: f.x, y: f.y };
    });
    await centerOnWorld(page, trPos.x, trPos.y);
    const trSmartScr = await worldToScreen(page, trPos.x, trPos.y);
    await page.touchscreen.tap(trSmartScr.x, trSmartScr.y);
    assert.equal(await page.evaluate(() => sel.length === 1 && sel[0].k === 6), true, `${label}: Trooper selected for hostile smart tap`);
    await centerOnWorld(page, foeInfo.x, foeInfo.y);
    const foeScr = await worldToScreen(page, foeInfo.x, foeInfo.y);
    await page.touchscreen.tap(foeScr.x, foeScr.y);
    assert.equal(await page.evaluate(fid => sel[0]?.k === 6 && sel[0]?.target?.id === fid, foeInfo.id), true, `${label}: smart contextual tap orders Trooper to attack hostile`);
    await page.evaluate(fid => { units = units.filter(u => u.id !== fid); sel.forEach(u => { u.target = null; u.goal = null; }); draw(); }, foeInfo.id);

    // 6. Long-press (~420ms) on salvage cache issues order() to Engineer
    // Reset Engineer target first so long-press test verifies fresh order assignment
    await page.evaluate(() => { units.filter(u => u.k === 8).forEach(u => { u.target = null; u.goal = null; }); });
    await centerOnWorld(page, engPos.x, engPos.y);
    const engScr2 = await worldToScreen(page, engPos.x, engPos.y);
    await page.touchscreen.tap(engScr2.x, engScr2.y);
    assert.equal(await page.evaluate(() => sel.length === 1 && sel[0].k === 8), true, `${label}: reselected Engineer`);
    await centerOnWorld(page, 337, 712);
    const cacheScr = await worldToScreen(page, 337, 712);
    await longPressTouch(cdp, page, cacheScr.x, cacheScr.y, 440);
    assert.equal(await page.evaluate(() => sel[0]?.target?.k === 9), true, `${label}: long-press on cache issues harvest order`);

    // 7. #orderMode consecutive taps & #cancelMode
    await centerOnWorld(page, trPos.x, trPos.y);
    const trScr2 = await worldToScreen(page, trPos.x, trPos.y);
    await page.touchscreen.tap(trScr2.x, trScr2.y);
    await page.locator('#orderMode').tap();
    assert.equal(await page.locator('#orderMode').getAttribute('aria-pressed'), 'true', `${label}: #orderMode active`);
    assert.equal(await page.locator('#cancelMode').isVisible(), true, `${label}: #cancelMode visible in orderMode`);

    await centerOnWorld(page, trPos.x + 80, trPos.y - 40);
    const g1 = await worldToScreen(page, trPos.x + 80, trPos.y - 40);
    await page.touchscreen.tap(g1.x, g1.y);
    const goal1 = await page.evaluate(() => sel[0]?.goal ? { ...sel[0].goal } : null);
    assert.ok(goal1, `${label}: first #orderMode tap set unit goal`);
    assert.equal(await page.locator('#orderMode').getAttribute('aria-pressed'), 'true', `${label}: #orderMode stays sticky after 1st order`);

    await centerOnWorld(page, trPos.x + 120, trPos.y + 40);
    const g2 = await worldToScreen(page, trPos.x + 120, trPos.y + 40);
    await page.touchscreen.tap(g2.x, g2.y);
    const goal2 = await page.evaluate(() => sel[0]?.goal ? { ...sel[0].goal } : null);
    assert.ok(goal2 && Math.hypot(goal2.x - goal1.x, goal2.y - goal1.y) > 20, `${label}: second #orderMode tap updated goal`);
    assert.equal(await page.locator('#orderMode').getAttribute('aria-pressed'), 'true', `${label}: #orderMode stays sticky after 2nd order`);

    await page.locator('#cancelMode').tap();
    assert.equal(await page.locator('#orderMode').getAttribute('aria-pressed'), 'false', `${label}: #cancelMode clears orderMode`);
    assert.equal(await page.locator('#cancelMode').isHidden(), true, `${label}: #cancelMode hides after cancel`);

    // Also verify #cancelMode cancels boxMode & build mode
    await page.locator('#boxSelect').tap();
    assert.equal(await page.evaluate(() => boxMode), true);
    await page.locator('#cancelMode').tap();
    assert.equal(await page.evaluate(() => !boxMode), true, `${label}: #cancelMode clears boxMode`);

    // 8. Full gameplay loop: train unit, build turret with Engineer, trade route via #r0, #objToggle, #mapToggle, 2P swap, #launch
    // Select Echo Base and train Trooper
    await centerOnWorld(page, 392, 545);
    const baseScr = await worldToScreen(page, 392, 545);
    await page.touchscreen.tap(baseScr.x, baseScr.y);
    assert.equal(await page.evaluate(() => sel[0]?.k === 0), true, `${label}: tapped Echo Base`);
    const beforeTroops = await page.evaluate(() => units.filter(u => u.k === 6).length);
    await page.locator('#actions .card').filter({ hasText: 'Trooper' }).first().tap();
    assert.equal(await page.evaluate(() => queue.length >= 1), true, `${label}: unit queued from #actions`);
    await page.evaluate(() => advanceTime(4600));
    const afterTroops = await page.evaluate(() => units.filter(u => u.k === 6).length);
    assert.ok(afterTroops > beforeTroops, `${label}: queued Trooper spawned`);

    // Select Engineer, activate Laser Turret build card, check #cancelMode, then place turret
    const eng2 = await page.evaluate(() => {
      const e = units.find(u => u.k === 8);
      return { x: e.x, y: e.y };
    });
    await centerOnWorld(page, eng2.x, eng2.y);
    const e2Scr = await worldToScreen(page, eng2.x, eng2.y);
    await page.touchscreen.tap(e2Scr.x, e2Scr.y);
    await page.locator('#actions .card').filter({ hasText: 'Laser turret' }).first().tap();
    assert.equal(await page.evaluate(() => mode === '2'), true, `${label}: Laser turret build mode active`);
    assert.equal(await page.locator('#cancelMode').isVisible(), true, `${label}: #cancelMode visible in build mode`);
    // Find valid open site near Echo Base and tap it
    const sitePt = await page.evaluate(() => {
      const candidates = [[750, 640], [500, 740], [650, 420], [520, 440], [740, 740]];
      for (const [x, y] of candidates) {
        if (validSite({ x, y }, 2)) return { x, y };
      }
      return { x: 750, y: 640 };
    });
    await centerOnWorld(page, sitePt.x, sitePt.y);
    const siteScr = await worldToScreen(page, sitePt.x, sitePt.y);
    await page.touchscreen.tap(siteScr.x, siteScr.y);
    assert.equal(await page.evaluate(() => units.some(u => u.k === 2 && u.build > 0) && mode === ''), true, `${label}: Laser turret placed via touch`);

    // Open #trade via #r0 and hire West Pass route
    await page.locator('#r0').tap();
    assert.equal(await page.evaluate(() => board.open), true, `${label}: #trade opened via #r0`);
    assert.equal(await page.evaluate(() => board.scrollWidth <= board.clientWidth + 1), true, `${label}: #trade fits width`);
    await page.locator('#hire-west').tap();
    assert.equal(await page.evaluate(() => routes[0].hired === true), true, `${label}: hired West Pass smuggler route`);
    await page.locator('#closeTrade').tap();
    assert.equal(await page.evaluate(() => !board.open), true, `${label}: #trade closed`);

    // Toggle #objToggle and #mapToggle
    const colBefore = await page.evaluate(() => document.body.classList.contains('aside-collapsed'));
    await page.locator('#objToggle').tap();
    const colAfter = await page.evaluate(() => document.body.classList.contains('aside-collapsed'));
    assert.notEqual(colAfter, colBefore, `${label}: #objToggle toggled aside-collapsed`);
    await page.locator('#objToggle').tap();

    await page.locator('#mapToggle').tap();
    assert.equal(await page.evaluate(() => document.body.classList.contains('mobile-map-hidden')), true, `${label}: #mapToggle hides map`);
    await page.locator('#mapToggle').tap();
    assert.equal(await page.evaluate(() => document.body.classList.contains('mobile-map-hidden')), false, `${label}: #mapToggle restores map`);

    // 8b. #actions cooldown tick tap preservation (powerCd crossing 5.0s integer boundary mid-tap)
    await page.evaluate(() => {
      window.__cdTestHero = add(22, 600, 520);
      window.__cdTestHero.powerCd = 5.1;
      sel = [window.__cdTestHero];
      draw();
    });
    const echoBtn = page.locator('#actions button').filter({ hasText: 'Echo Base' }).first();
    await echoBtn.scrollIntoViewIfNeeded();
    const echoBtnBox = await echoBtn.boundingBox();
    assert.ok(echoBtnBox, `${label}: Echo Base button visible in #actions`);
    const bx = Math.round(echoBtnBox.x + echoBtnBox.width / 2);
    const by = Math.round(echoBtnBox.y + echoBtnBox.height / 2);
    await dispatchTouch(cdp, 'touchStart', [{ x: bx, y: by, id: 0 }]);
    await page.evaluate(() => advanceTime(250));
    await dispatchTouch(cdp, 'touchEnd', []);
    await page.waitForTimeout(50);
    assert.equal(await page.evaluate(() => sel.length === 1 && sel[0].k === 0), true, `${label}: #actions tap preserved across cooldown integer boundary`);
    await page.evaluate(() => {
      if (window.__cdTestHero) {
        units = units.filter(u => u !== window.__cdTestHero);
        delete window.__cdTestHero;
      }
      draw();
    });

    // Switch to 2P Versus via #menu & switch commanders via #swapTab without overlap
    await page.locator('#menu').tap();
    await page.locator('#panel [data-mode="versus"]').tap();
    await page.waitForTimeout(80);
    await assertHudLayout(page, `${label} 2P before swap`, { checkVersus: true });
    await page.locator('#swapTab').tap();
    await page.waitForTimeout(80);
    assert.equal(await page.evaluate(() => activeSide), 'empire', `${label}: #swapTab switched to empire`);
    await assertHudLayout(page, `${label} 2P after swap`, { checkVersus: true });

    // Switch back to 1P Rebels and tap #launch ("Begin battle")
    await page.locator('#menu').tap();
    await page.locator('#panel [data-mode="rebel"]').tap();
    await page.waitForTimeout(80);
    if (await page.evaluate(() => document.body.classList.contains('aside-collapsed'))) {
      // Even when collapsed, #launch MUST remain accessible and tappable!
      assert.equal(await page.locator('#launch').isVisible(), true, `${label}: #launch visible even when aside collapsed`);
    }
    await page.locator('#launch').tap();
    assert.equal(await page.evaluate(() => started === true && wave === 1), true, `${label}: #launch started battle`);

    watcher.assertClean(label);
  } finally {
    await context.close();
  }
}

async function runDesktopRegression(browser, url) {
  const label = 'DesktopRegression 1440x900';
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, hasTouch: false });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const watcher = attachErrorWatchers(page);

  try {
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForTimeout(250);

    const screenOf = (wx, wy) => [720 + (wx - 800) * 0.9, 403 + (wy - 500) * 0.9];

    // Left-click select Engineer
    const [ex, ey] = screenOf(431, 639);
    await page.mouse.click(ex, ey, { button: 'left' });
    assert.equal(await page.evaluate(() => sel.length === 1 && sel[0].k === 8), true, `${label}: left-click selects Engineer`);

    // Right-click order salvage cache
    const [cx, cy] = screenOf(337, 712);
    await page.mouse.click(cx, cy, { button: 'right' });
    await page.evaluate(() => advanceTime(400));
    assert.equal(await page.evaluate(() => sel[0]?.target?.k === 9), true, `${label}: right-click orders harvest`);

    // Shift-drag box select Rebel Troopers
    await page.click('#home');
    await page.keyboard.down('Shift');
    await page.mouse.move(520, 365);
    await page.mouse.down();
    await page.mouse.move(680, 463, { steps: 5 });
    await page.mouse.up();
    await page.keyboard.up('Shift');
    assert.equal(await page.evaluate(() => sel.length === 10 && cam.x === 800), true, `${label}: Shift-drag box select`);

    // Wheel zoom
    await page.mouse.move(720, 420);
    await page.mouse.wheel(0, -180);
    await page.waitForTimeout(80);
    assert.ok(await page.evaluate(() => zoom > 1.05), `${label}: mouse wheel zooms in`);
    await page.click('#home');

    // [Space] pause & unpause
    await page.keyboard.press('Space');
    assert.equal(await page.evaluate(() => paused), true, `${label}: Space pauses`);
    await page.keyboard.press('Space');
    assert.equal(await page.evaluate(() => paused), false, `${label}: Space unpauses`);

    // [Q] ability on Laser Turret during battle
    await page.click('#launch');
    await page.click('#home');
    const [tx, ty] = screenOf(797, 535);
    await page.mouse.click(tx, ty, { button: 'left' });
    assert.equal(await page.evaluate(() => sel[0]?.k === 2), true, `${label}: selected Laser Turret`);
    await page.keyboard.press('KeyQ');
    assert.equal(await page.evaluate(() => (sel[0]?.rapidUntil || 0) > t), true, `${label}: [Q] activated Turret Rapid Fire`);

    // [Tab] 2P switch
    await page.click('#m-versus');
    await page.waitForTimeout(80);
    assert.equal(await page.evaluate(() => matchMode === 'versus' && activeSide === 'rebel'), true);
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => activeSide), 'empire', `${label}: [Tab] switched to empire`);
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => activeSide), 'rebel', `${label}: [Tab] switched back to rebel`);

    watcher.assertClean(label);
  } finally {
    await context.close();
  }
}

(async () => {
  const rootDir = __dirname;
  const gameDir = path.join(rootDir, 'game');
  const bundlePath = path.join(rootDir, 'Battle of Hoth.html');
  const bundleUrl = pathToFileURL(bundlePath).href;

  const { server, url: httpUrl } = await startGameServer(gameDir);
  const browser = await chromium.launch();

  try {
    const viewports = [
      { name: 'Mobile SE Portrait (375x667)', width: 375, height: 667, hasTouch: true, isMobile: true, touchTargets: true, ratioCheck: 'portrait' },
      { name: 'Mobile 14 Portrait (390x844)', width: 390, height: 844, hasTouch: true, isMobile: true, touchTargets: true, ratioCheck: 'portrait' },
      { name: 'Mobile Narrow Portrait (360x640)', width: 360, height: 640, hasTouch: true, isMobile: true, touchTargets: true, ratioCheck: 'portrait' },
      { name: 'Mobile Landscape (844x390)', width: 844, height: 390, hasTouch: true, isMobile: true, touchTargets: true, ratioCheck: 'landscape' },
      { name: 'Mobile Compact Landscape (667x375)', width: 667, height: 375, hasTouch: true, isMobile: true, touchTargets: true, ratioCheck: 'landscape' },
      { name: 'Desktop (1440x900)', width: 1440, height: 900, hasTouch: false, isMobile: false, touchTargets: false, ratioCheck: 'desktop' },
      { name: 'Desktop with Touch (1440x900)', width: 1440, height: 900, hasTouch: true, isMobile: false, touchTargets: false, ratioCheck: 'desktop' }
    ];

    // 1. Verify all viewports on HTTP game/ (Vercel outputDirectory: "game")
    for (const vp of viewports) {
      await verifyViewportContract(browser, httpUrl, { ...vp, name: `[HTTP] ${vp.name}` });
    }

    // 2. Verify representative mobile & desktop viewports on bundled Battle of Hoth.html
    for (const vp of [viewports[0], viewports[3], viewports[5]]) {
      await verifyViewportContract(browser, bundleUrl, { ...vp, name: `[Bundle] ${vp.name}` });
    }

    // 3. Full touch gameplay on portrait & landscape (HTTP game/ + Bundle)
    await runMobileTouchGameplay(browser, httpUrl, { width: 390, height: 844 });
    await runMobileTouchGameplay(browser, httpUrl, { width: 844, height: 390 });
    await runMobileTouchGameplay(browser, bundleUrl, { width: 375, height: 667 });

    // 4. Desktop regression check on both HTTP game/ and Battle of Hoth.html
    await runDesktopRegression(browser, httpUrl);
    await runDesktopRegression(browser, bundleUrl);

    console.log('Mobile & Desktop playability suite passed (HTTP game/ + Battle of Hoth.html)');
  } finally {
    await browser.close();
    server.close();
  }
})();
