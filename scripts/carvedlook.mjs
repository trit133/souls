// Ground-level shots of the carved raid maps (carvedmaps.js): the middle of a road, the ground at the outside's edge,
// a free clearing (its set piece), the summit or lowest stop. /tmp/look/carved-<area>-<shape>-<name>.png
// node scripts/carvedlook.mjs [areas] [seed] [url]
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';
mkdirSync('/tmp/look', { recursive: true });
const areas = (process.argv[2] || 'r1a3,r2a1,r2a2,r2a3').split(','), seed = +(process.argv[3] || 23164), url = process.argv[4] || 'http://localhost:5180/';
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto(url); await page.waitForTimeout(900);
for (const area of areas) {
  const spots = await page.evaluate(([area, seed]) => { const g = game; g.loop = () => {}; g.audio.play = () => {}; if (!g.player) g.start('knight'); g.buildRun({ raid: area }, seed, 1);
    for (const el of document.body.children) if (el.tagName !== 'CANVAS') el.style.display = 'none'; for (const e of [...g.enemies, ...g.reserves]) e.update = () => {};
    const D = g.world.dungeon, Cv = D.Cv, out = [];
    const road = Cv.paths.find((p) => p.kind === 'road') || Cv.paths[0]; const m = road.pts[Math.floor(road.pts.length / 2)]; out.push(['road', m.x, m.z]);
    for (let k = 0; k < 96 * 96; k += 41) if (Cv.walk[k] && !Cv.bld[k]) { const i = k % 96, j = (k - i) / 96; if ([[1, 0], [0, 1], [-1, 0], [0, -1]].some(([a, c]) => !Cv.walk[(j + c) * 96 + i + a])) { out.push(['edge', i - 47.5, j - 47.5]); break; } }
    const free = D.freeStops(); if (free[0]) out.push(['piece', free[0].x, free[0].z + 3]);
    const hi = [...Cv.stops].sort((a, b) => (Cv.hgt ? Math.abs(b.h || 0) - Math.abs(a.h || 0) : 0))[0]; out.push(['far', hi.x, hi.z + 4]);
    return { shape: Cv.shape, out }; }, [area, seed]);
  for (const [name, x, z] of spots.out) {
    await page.evaluate(([x, z]) => { const g = game, p = g.player; p.pos.set(x, 0, z); p.gy = g.world.floorAt(x, z); p.setState('move'); p.yaw = Math.PI; g.lastGood = null; for (let i = 0; i < 50; i++) g.step(1 / 60, 1 / 60); g.pixel.render(g.scene, g.camera); }, [x, z]);
    await page.screenshot({ path: `/tmp/look/carved-${area}-${spots.shape}-${name}.png` });
  }
  console.log(area, spots.shape, spots.out.map((s) => s[0]).join(' '));
}
console.log(errs.length ? errs : 'no errors'); await b.close();
