// The Foundry Nave (r3a3, carvedmaps.js CarvedNave) at walking height: the gate, then each clearing along the layout
// (the camera behind you as in play). .herbie/shots/nave-<seed>-<n>.png   node scripts/look-nave.mjs [seed] [url]
import { chromium } from 'playwright';
const OUT = new URL('../.herbie/shots/', import.meta.url).pathname, SEED = +(process.argv[2] || 4242);
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto(process.argv[3] || 'http://localhost:5180/'); await page.waitForFunction(() => window.game?.audio && window.game?.world, null, { timeout: 30000 });
const stops = await page.evaluate((SEED) => {
  const g = game; g.loop = () => {}; g.audio.play = () => {};
  g.start('knight'); g.buildRun({ raid: 'r3a3' }, SEED, 1);
  for (const el of document.body.children) if (el.tagName !== 'CANVAS') el.style.display = 'none';
  g.player.hp = g.player.maxHp = 1e9;
  for (const e of [...g.enemies, ...g.reserves]) if (!e.T.still) e.update = () => {};
  const D = g.world.dungeon; window.__stops = [{ x: 0, z: 40 }, ...D.Cv.stops.filter((p) => !p.gate).slice(0, 5)];
  return { shape: D.Cv.shape, n: window.__stops.length };
}, SEED);
console.log(stops);
for (let n = 0; n < stops.n; n++) {
  await page.evaluate((n) => {
    const g = game, s = window.__stops[n], p = g.player;
    p.pos.set(s.x, 0, s.z + (n ? 4 : 0)); p.gy = g.world.floorAt(p.pos.x, p.pos.z); p.yaw = Math.PI; g.lastGood = null; p.setState('move');
    for (let i = 0; i < 50; i++) g.step(1 / 60, 1 / 60);
    g.pixel.render(g.scene, g.camera);
  }, n);
  await page.screenshot({ path: `${OUT}nave-${SEED}-${n}.png` });
}
await b.close();
console.log(errs.length ? 'ERRORS\n' + [...new Set(errs)].join('\n') : 'OK no errors');
