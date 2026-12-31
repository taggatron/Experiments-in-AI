// Render clean high-resolution source frames from the live WebGL 2 engine
// for app icons, splash screens, and store graphics.
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';

fs.mkdirSync('output/branding', { recursive: true });
const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
});

try {
  // 1. 1024x1024 square icon hero frame: athletic deep-barrel crouch framed tightly
  //    inside the glowing turquoise curl with trailing hand skimming the wave face.
  const iconPage = await browser.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1 });
  await iconPage.goto(pathToFileURL('Breakwater.html').href + '?pause&clean');
  await iconPage.waitForSelector('#loading', { state: 'hidden', timeout: 10000 });
  await iconPage.evaluate(() => {
    window.model.state.standard = false;
    window.model.state.size = 1.06;
    window.preview(6.15, [3.65, 1.15, 2.25, -0.82, 1.25, 0.10, 42]);
  });
  await iconPage.waitForTimeout(150);
  await iconPage.screenshot({ path: 'output/branding/icon-raw-1024.png' });

  // 1b. 1024x1024 adaptive / maskable hero frame: slightly wider framing so surfer
  //     + entire shortboard sit comfortably inside the center 66dp/108dp safe circle
  //     while full-bleed glowing ocean fills the 108dp bleed margin with zero edge clipping.
  await iconPage.evaluate(() => {
    window.model.state.standard = false;
    window.model.state.size = 1.06;
    window.preview(6.15, [4.60, 1.06, 2.65, -0.25, 0.96, -0.10, 56]);
  });
  await iconPage.waitForTimeout(150);
  await iconPage.screenshot({ path: 'output/branding/icon-adaptive-raw-1024.png' });
  await iconPage.close();

  // 2. 1440x700 wide cinematic barrel frame for Play Store 1024x500 feature graphic.
  const featPage = await browser.newPage({ viewport: { width: 1440, height: 700 }, deviceScaleFactor: 1 });
  await featPage.goto(pathToFileURL('Breakwater.html').href + '?pause&clean');
  await featPage.waitForSelector('#loading', { state: 'hidden', timeout: 10000 });
  await featPage.evaluate(() => {
    window.model.state.standard = false;
    window.model.state.size = 1.05;
    window.preview(6.15, [4.55, 1.16, 2.95, -1.55, 1.40, 0.30, 44]);
  });
  await featPage.waitForTimeout(150);
  await featPage.screenshot({ path: 'output/branding/feature-raw-1440x700.png' });
  await featPage.close();

  console.log('Rendered branding source frames to output/branding/');
} finally {
  await browser.close();
}
