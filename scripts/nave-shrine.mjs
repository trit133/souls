// The Foundry Nave's shrine, the Bellows (r3a3): over-pump on purpose until the furnace surges, then work one bellows
// by the gauge (on it below the band's middle, off above) until 20 s in the green breaks the shrine; then a shot of it.
// .herbie/shots/nave-bellows.png   node scripts/nave-shrine.mjs [url]
import { chromium } from 'playwright';
const OUT = new URL('../.herbie/shots/', import.meta.url).pathname;
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
await page.goto(process.argv[2] || 'http://localhost:5180/'); await page.waitForFunction(() => window.game?.audio && window.game?.world, null, { timeout: 30000 });
const out = await page.evaluate(() => {
  const g = game; g.loop = () => {}; g.audio.play = () => {};
  g.start('knight');
  let s = null, seed;
  for (seed of [4242, 5151, 7730, 9001, 1234]) { g.buildRun({ raid: 'r3a3' }, seed, 1); s = g.seals.list.find((x) => x.def.kind === 'bellows'); if (s) break; }
  if (!s) return { err: 'no bellows' };
  const p = g.player, d = s.def, B = d.bellows, res = { seed, at: [Math.round(d.x), Math.round(d.z)] };
  p.hp = p.maxHp = 1e9;
  const go = (x, z) => { p.pos.set(x, 0, z); p.gy = g.world.floorAt(x, z); if (p.state !== 'move') p.setState('move'); g.lastGood = null; };
  const clear = () => { for (const e of g.enemies) if (e.alive && !e.T.still && e.distTo(p) < 8) e.die(true); };
  const b0 = B.list[0], away = { x: d.x + (d.x - b0.x) * 0.5 + 3, z: d.z + (d.z - b0.z) * 0.5 };
  // stand at the bellows and never step off: up into the band, through it, and out the top: it surges
  let surged = false; const pBefore = []; let hurt = 0;
  for (let i = 0; i < 60 * 25 && !surged; i++) { go(b0.x + 0.6, b0.z); clear(); const ring = g.rings.length; g.step(1 / 60, 1 / 60); if (g.rings.length > ring) surged = true; p.hp = p.maxHp; if (i % 60 === 0) pBefore.push(Math.round(B.p)); }
  res.overpump = { surged, pressureEachSecond: pBefore };
  // now by the gauge: work it below 55, step off above 60
  let pumping = true, frames = 0;
  for (; frames < 60 * 70 && s.state !== 'broken'; frames++) {
    if (B.p < 52) pumping = true; else if (B.p > 62) pumping = false;
    if (pumping) go(b0.x + 0.6, b0.z); else go(away.x, away.z);
    clear(); g.step(1 / 60, 1 / 60); p.hp = p.maxHp;
  }
  res.byGauge = { secs: +(frames / 60).toFixed(1), held: +B.held.toFixed(1), broken: s.state === 'broken', state: s.state, p: Math.round(B.p), on: B.list.map((q) => q.on), dist: Math.round(Math.hypot(p.pos.x - b0.x, p.pos.z - b0.z) * 10) / 10 };
  window.__bel = { x: d.x, z: d.z, b: B.list.map((q) => [q.x, q.z]) };
  return res;
});
console.log(JSON.stringify(out));
// a look at it (a fresh draw, before it's worked)
await page.evaluate((seed) => {
  const g = game; g.buildRun({ raid: 'r3a3' }, seed, 1);
  for (const el of document.body.children) if (el.tagName !== 'CANVAS') el.style.display = 'none';
  const s = g.seals.list.find((x) => x.def.kind === 'bellows'), d = s.def, b0 = d.bellows.list[0], p = g.player;
  for (const e of g.enemies) if (!e.T.still) e.die(true);
  p.pos.set(b0.x, 0, b0.z); p.gy = g.world.floorAt(b0.x, b0.z); p.setState('move'); p.rig.root.visible = false;
  for (let i = 0; i < 30; i++) g.step(1 / 60, 1 / 60);
  const c = g.camera, y = g.world.floorAt(d.x, d.z); g.camLock = true;
  c.position.set(d.x + 2, y + 11, d.z + 7); c.lookAt(d.x, y + 0.5, d.z);
  // (a work-lamp over it for the shot only: the Nave is the darkest area)
  let PL = null; g.scene.traverse((o) => { if (!PL && o.isPointLight) PL = o.constructor; });
  const L = new PL(0xfff0e0, 8, 20, 1); L.position.set(d.x, y + 7, d.z + 2); g.scene.add(L);
  g.pixel.render(g.scene, c); g.scene.remove(L);
}, out.seed);
await page.screenshot({ path: `${OUT}nave-bellows.png` });
console.log(errs.length ? 'ERRORS\n' + [...new Set(errs)].join('\n') : 'OK no errors');
await b.close();
