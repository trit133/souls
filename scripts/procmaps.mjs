// The generated raid maps (procgen.js, procmaps.js): many seeds of each, built for real. Every building's doorways
// (both sides), every shrine, every basement stair and every chest must be reachable on foot from the start; no
// errors. Then each from above for a few seeds: /tmp/look/proc-<area>-<seed>.png
// node scripts/procmaps.mjs [areas] [seeds] [url]   areas: r1a1,r1a2   seeds: how many (default 16)
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';
mkdirSync('/tmp/look', { recursive: true });
const areas = (process.argv[2] || 'r1a1,r1a2').split(','), N = +(process.argv[3] || 16), url = process.argv[4] || 'http://localhost:5180/';
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 900, height: 900 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
await page.goto(url); await page.waitForTimeout(900);
let bad = 0;
for (const area of areas) for (let s = 1; s <= N; s++) {
  const seed = s * 7717 + 13;
  const res = await page.evaluate(([area, seed]) => {
    const g = game; g.loop = () => {}; g.audio.play = () => {};
    if (!g.player) g.start('knight');
    g.buildRun({ raid: area }, seed, 1);
    const D = g.world.dungeon, W = g.world;
    // reachable: here, or a little way round it (a door's mouth, a chest beside a wall)
    const near = (x, z, r = 1.2) => { for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, -r], [r, -r], [-r, r]]) if (D.reach(x + dx, z + dz)) return true; return false; };
    const fails = [];
    for (const bd of D.buildings) for (const d of bd.doors) { const [a, c] = D.doorPos(bd, d); if (!near(a.x, a.z) && !near(c.x, c.z)) fails.push(`door ${bd.block.key}:${d.s}`); }
    for (const q of W.seals) if (!near(q.x, q.z, 2)) fails.push(`shrine ${q.kind}`);
    for (const q of D.stairs) if (!near(q.x, q.z, 1.6)) fails.push(`stair ${q.x.toFixed(0)},${q.z.toFixed(0)}`);
    for (const q of W.chests) if (!near(q.x, q.z, 1.4)) fails.push(`chest ${q.x.toFixed(0)},${q.z.toFixed(0)}`);
    const B = D.buildings.filter((x) => x.kind !== 'tunnel');
    return { fails, houses: B.filter((x) => !x.yard).length, ruins: B.filter((x) => x.ruin).length, seals: W.seals.map((q) => q.kind).join('/'), enemies: g.enemies.length, chests: W.chests.length, boss: D.bossSite };
  }, [area, seed]);
  if (res.fails.length) bad++;
  console.log(area, seed, res.fails.length ? 'FAIL ' + res.fails.join(', ') : 'ok', `· ${res.houses} buildings (${res.ruins} ruined) · shrines ${res.seals} · ${res.enemies} enemies · ${res.chests} chests · boss at ${res.boss}`);
  if (s <= 3) {
    await page.evaluate(() => { const g = game, c = g.camera; g.camLock = true; g.darkK = 0; for (const el of document.body.children) if (el.tagName !== 'CANVAS') el.style.display = 'none'; g.hemi.intensity = 2; g.sun.intensity = 2; c.position.set(0, 125, 30); c.lookAt(0, 0, 0); g.pixel.render(g.scene, c); g.camLock = false; });
    await page.screenshot({ path: `/tmp/look/proc-${area}-${seed}.png` });
  }
}
console.log(bad ? `${bad} maps with unreachable places` : 'every map: everything reachable');
console.log(errs.length ? 'ERRORS\n' + [...new Set(errs)].join('\n') : 'OK no errors');
await b.close();
