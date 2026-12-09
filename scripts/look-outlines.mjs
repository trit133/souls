// The outlines (you white, enemies red: pixel.js outline mask) and the light under you by map (main.js MAP_LIGHT):
// shots of the Proving Ring, Ashfall Ward (dim: ground lit), the Sump Lines (dark: ground lit and the vision cone),
// Saint Orsk's Spire (bright: nothing) and Lanternhold. /tmp/look/ol-<place>.png
// node scripts/look-outlines.mjs [url]
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';
mkdirSync('/tmp/look', { recursive: true });
const url = process.argv[2] || 'http://localhost:5180/';
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 1100, height: 650 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
await page.goto(url, { timeout: 90000 }); await page.waitForTimeout(1200);
await page.evaluate(() => { const g = game; g.audio.play = () => {}; g.accounts.data = { gems: {}, raids: {}, stats: { wins: 0, runs: 0, goldEarned: 0 }, gold: 0 }; });
for (const place of ['training', 'r1a1', 'r1a2', 'r1a3', 'r2a1']) {
  const info = await page.evaluate((place) => {
    const g = game;
    if (place === 'training') { g.training = true; g.start('knight'); g.trainPads.spawn(g.world.trainPads[0]); }
    else { g.training = false; g.start('knight'); g.buildRun({ raid: place }, 7, 1); }
    const p = g.player; p.hp = p.maxHp = 1e9;
    // the nearest enemy brought in front of you
    const e = [...g.enemies].filter((x) => x.alive && !x.effigy).sort((a, b) => a.distTo(p) - b.distTo(p))[0];
    if (e) { e.pos.set(p.pos.x + 1.2, e.pos.y, p.pos.z - 2.6); e.gy = e.pos.y = g.world.floorAt(e.pos.x, e.pos.z); e.setState('idle'); e.ai = false; }
    p.yaw = Math.PI;
    const L = g.nightLights?.[0]; for (let i = 0; i < 90; i++) g.step(1 / 60, 1 / 60);
    return { outline: g.pixel.outline, cone: +(g.nightLights?.[0]?.cone.intensity || 0).toFixed(1), ground: +(g.nightLights?.[0]?.glow.intensity || 0).toFixed(1) };
  }, place);
  await page.waitForTimeout(700); await page.screenshot({ path: `/tmp/look/ol-${place}.png` });
  console.log(place.padEnd(9), JSON.stringify(info));
}
await b.close();
console.log(errs.length ? 'ERRORS\n' + [...new Set(errs)].join('\n') : 'OK no errors');
