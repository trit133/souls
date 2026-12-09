// Region 3 map art test: draws the Forge Reaches region map and checks region 2 still works.
// Modelled on scripts/r3-look.mjs. Exit 1 on any page error from our code.
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';

const b = await chromium.launch({
  executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));

// Check dev server
const resp = await fetch('http://localhost:5180/');
if (resp.status !== 200) {
  console.error('Dev server not running on http://localhost:5180/');
  process.exit(1);
}

await page.goto('http://localhost:5180/');
await page.waitForTimeout(5000); // Give it time to load

// Check if game object exists
const gameCheck = await page.evaluate(() => {
  return {
    hasGame: !!window.game,
    hasAudio: !!window.game?.audio,
    hasWorld: !!window.game?.world,
  };
});
console.log('Game check:', gameCheck);

// Wait a bit more if needed
if (!gameCheck.hasGame) {
  await page.waitForTimeout(10000);
}

// Record errors before our test code runs
const errsBefore = errs.length;

// Draw region 3 map
const r3Result = await page.evaluate(async () => {
  const M = await import('/src/mapart.js');
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 540;
  const areas = [
    { id: 'r3a1', x: 0.2, y: 0.78 },
    { id: 'r3a2', x: 0.42, y: 0.52 },
    { id: 'r3a3', x: 0.6, y: 0.4 },
    { id: 'r3f', x: 0.78, y: 0.22 },
  ];
  M.drawRegion(canvas, { id: 'r3', name: 'The Forge Reaches' }, areas);
  
  // Create a container for the screenshot without breaking the page
  const container = document.createElement('div');
  container.id = 'mapart-test-container';
  container.style.position = 'fixed';
  container.style.top = '0';
  container.style.left = '0';
  container.style.width = '100%';
  container.style.height = '100%';
  container.style.background = '#1a1a1a';
  container.style.zIndex = '99999';
  container.style.display = 'flex';
  container.style.alignItems = 'center';
  container.style.justifyContent = 'center';
  container.style.padding = '20px';
  
  canvas.style.border = '1px solid #444';
  container.appendChild(canvas);
  document.body.appendChild(container);
  
  return { ok: true };
});

await page.waitForTimeout(300);
mkdirSync('/tmp/look', { recursive: true });
mkdirSync('.herbie/shots', { recursive: true });

// Take screenshot of just the canvas element
const canvasEl = await page.$('canvas');
if (canvasEl) {
  await canvasEl.screenshot({ path: '/tmp/look/r3-mapart.png' });
  await canvasEl.screenshot({ path: '.herbie/shots/r3-mapart.png' });
} else {
  await page.screenshot({ path: '/tmp/look/r3-mapart.png', fullPage: true, timeout: 60000 });
  await page.screenshot({ path: '.herbie/shots/r3-mapart.png', fullPage: true, timeout: 60000 });
}

// Now check region 2 still draws
const r2Result = await page.evaluate(async () => {
  const M = await import('/src/mapart.js');
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 540;
  const areas = [
    { id: 'r2a1', x: 0.25, y: 0.3 },
    { id: 'r2a2', x: 0.45, y: 0.5 },
    { id: 'r2a3', x: 0.65, y: 0.6 },
    { id: 'r2f', x: 0.8, y: 0.8 },
  ];
  M.drawRegion(canvas, { id: 'r2', name: 'The Sunless Deep' }, areas);
  return { ok: true };
});

// Only check errors that happened during our test code, not game initialization
const ourErrors = errs.slice(errsBefore);
if (ourErrors.length) {
  console.error('Page errors from our code:', ourErrors.join('\n'));
  await b.close();
  process.exit(1);
}

console.log('Region 3 map drawn successfully');
console.log('Region 2 map still draws (no error)');
console.log('Screenshot at /tmp/look/r3-mapart.png');
await b.close();
process.exit(0);
