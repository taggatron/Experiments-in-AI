// Multi-angle studio & live-engine visual inspection suite for the skinned surfer
// (per creature-studio visual verification protocol).
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve(process.cwd(), 'output/playwright/surfer-qa');
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
});

const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', e => errors.push(e.message));

  await page.goto(pathToFileURL('Breakwater.html').href + '?pause&clean');
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 10000 });

  // First capture the live barrel pocket shot (exact icon framing)
  await page.setViewportSize({ width: 1024, height: 1024 });
  await page.evaluate(() => {
    window.model.state.standard = false;
    window.model.state.size = 1.06;
    window.preview(6.15, [3.65, 1.15, 2.25, -0.82, 1.25, 0.10, 42]);
  });
  await page.waitForTimeout(100);
  await page.screenshot({ path: path.join(OUT, '10-live-barrel.png') });

  // Capture live close-up in barrel
  await page.evaluate(() => {
    window.preview(6.15, [2.35, 1.12, 1.50, -0.78, 0.98, -0.10, 34]);
  });
  await page.waitForTimeout(100);
  await page.screenshot({ path: path.join(OUT, '11-live-barrel-closeup.png') });

  // Now render clean studio turntable & pose shots directly using the live renderer
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.waitForTimeout(120);
  const shots = [
    {
      file: '01-hero-3quarter.png',
      pose: ['surf', 1.38, 0.48, 0.18, 0.34, 0],
      cam: [1.55, 1.05, 1.95],
      aim: [-0.12, 0.68, 0.0],
      fov: 36,
    },
    {
      file: '02-side-profile.png',
      pose: ['surf', 1.38, 0.52, 0.12, 0.32, 0],
      cam: [-0.12, 0.78, 2.55],
      aim: [-0.12, 0.66, 0.0],
      fov: 34,
    },
    {
      file: '03-rear-3quarter.png',
      pose: ['surf', 1.38, 0.52, 0.12, 0.32, 0],
      cam: [-1.75, 1.18, -1.65],
      aim: [-0.15, 0.68, 0.0],
      fov: 36,
    },
    {
      file: '04-head-closeup.png',
      pose: ['surf', 0.2, 0.30, 0.0, 0.15, 0],
      cam: [0.68, 1.38, 0.42],
      aim: [-0.04, 1.24, 0.02],
      fov: 28,
    },
    {
      file: '04b-face-front.png',
      pose: ['surf', 0.2, 0.30, 0.0, 0.15, 0],
      cam: [0.68, 1.38, 0.42],
      aim: [-0.04, 1.24, 0.02],
      fov: 26,
    },
    {
      file: '05-tube-crouch-wallskim.png',
      pose: ['surf', 2.8, 0.92, 0.10, 0.62, 0],
      cam: [1.55, 0.92, 1.85],
      aim: [-0.18, 0.58, -0.05],
      fov: 36,
    },
    {
      file: '06-bottom-turn.png',
      pose: ['surf', 2.1, 0.78, -0.78, 0.24, 0],
      cam: [1.65, 1.02, 1.95],
      aim: [-0.20, 0.62, 0.0],
      fov: 36,
    },
    {
      file: '07-paddle.png',
      pose: ['takeoff', 1.2, 1.25, 0.0, 1.0],
      cam: [1.45, 1.05, 1.75],
      aim: [-0.10, 0.22, 0.0],
      fov: 35,
    },
    {
      file: '08-popup-mid.png',
      pose: ['takeoff', 1.6, 2.2, 0.48, 0.0],
      cam: [1.45, 0.95, 1.85],
      aim: [-0.12, 0.44, 0.0],
      fov: 36,
    },
    {
      file: '08b-popup-early.png',
      pose: ['takeoff', 1.5, 2.0, 0.32, 0.2],
      cam: [1.45, 0.90, 1.80],
      aim: [-0.10, 0.36, 0.0],
      fov: 36,
    },
    {
      file: '08c-popup-tuck.png',
      pose: ['takeoff', 1.8, 2.5, 0.64, 0.0],
      cam: [1.45, 0.95, 1.85],
      aim: [-0.12, 0.48, 0.0],
      fov: 36,
    },
    {
      file: '09-feet-closeup.png',
      pose: ['surf', 2.8, 0.88, 0.15, 0.55, 0],
      cam: [0.35, 0.34, 1.08],
      aim: [-0.22, 0.15, 0.0],
      fov: 32,
    },
    {
      file: '12-wipeout.png',
      pose: ['surf', 2.0, 0.60, 0.30, 0.50, 0.95],
      cam: [1.55, 1.05, 1.95],
      aim: [-0.18, 0.62, 0.0],
      fov: 36,
    },
  ];

  // Put surfer in a dedicated clean studio backdrop on the live renderer
  const stats = await page.evaluate(() => {
    const m = window.model;
    m.state.paused = true;
    m.state.spray = 0;
    m.scene.background = null;
    m.scene.children.forEach(c => {
      if (c !== m.rider.root && !c.isLight) c.visible = false;
    });
    m.scene.fog = null;
    m.renderer.setClearColor(0x9ec4d8, 1);
    m.rider.root.visible = true;
    m.rider.root.position.set(0, 0, 0);
    m.rider.root.rotation.set(0, 0, 0);
    let tris = 0;
    let meshes = 0;
    m.rider.root.traverse(n => {
      if (n.isMesh) {
        meshes++;
        tris += (n.geometry.index ? n.geometry.index.count : n.geometry.attributes.position.count) / 3;
      }
    });
    return { tris, meshes, bones: m.rider.bones.length };
  });
  console.log('Studio rider stats:', stats);

  for (const s of shots) {
    await page.evaluate(shot => {
      const m = window.model;
      m.scene.children.forEach(c => {
        if (c !== m.rider.root && !c.isLight) c.visible = false;
      });
      m.rider.root.position.set(0, 0, 0);
      m.rider.root.rotation.set(0, 0, 0);
      const [mode, ...args] = shot.pose;
      if (mode === 'surf') m.rider.update(...args);
      else m.rider.takeoff(...args);

      // For head closeup, aim directly at posed Head bone!
      let aim = shot.aim;
      let cam = shot.cam;
      if (shot.file === '04-head-closeup.png') {
        const headBone = m.rider.bones.find(b => b.name === 'Head');
        const hp = headBone.getWorldPosition(m.camera.position.clone());
        aim = [hp.x, hp.y + 0.08, hp.z];
        cam = [hp.x + 0.44, hp.y + 0.11, hp.z + 0.34];
      } else if (shot.file === '04b-face-front.png') {
        const headBone = m.rider.bones.find(b => b.name === 'Head');
        const hp = headBone.getWorldPosition(m.camera.position.clone());
        aim = [hp.x, hp.y + 0.08, hp.z];
        cam = [hp.x + 0.52, hp.y + 0.09, hp.z + 0.08];
      }
      m.camera.fov = shot.fov;
      m.camera.aspect = window.innerWidth / window.innerHeight;
      m.camera.position.set(cam[0], cam[1], cam[2]);
      m.camera.lookAt(aim[0], aim[1], aim[2]);
      m.camera.updateProjectionMatrix();
      m.renderer.render(m.scene, m.camera);
    }, s);
    await page.screenshot({ path: path.join(OUT, s.file) });
  }

  console.log('Rendered surfer QA suite to', OUT, 'errors:', errors);
  if (errors.length) process.exitCode = 1;
} finally {
  await browser.close();
}
