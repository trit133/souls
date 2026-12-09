// The Foundry Nave's machines (carvedmaps.js CarvedNave): stand under a stamping press for a whole cycle (it comes
// down on you: hurt), stand on a conveyor (it carries you along); over several seeds until each is found. No errors.
// node scripts/nave-machines.mjs [url]
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
await page.goto(process.argv[2] || 'http://localhost:5180/'); await page.waitForFunction(() => window.game?.audio && window.game?.world, null, { timeout: 30000 });
const out = await page.evaluate(() => {
  const g = game; g.loop = () => {}; g.audio.play = () => {};
  g.start('knight');
  const res = { press: null, conveyor: null };
  for (const seed of [4242, 5151, 7730, 9001, 1234, 2468, 1357, 8642]) {
    if (res.press && res.conveyor) break;
    g.buildRun({ raid: 'r3a3' }, seed, 1);
    const p = g.player; p.hp = p.maxHp = 1e9;
    for (const e of g.enemies) if (!e.T.still) e.die(true);
    const amb = g.world.ambient;
    const press = amb.find((a) => String(a.update).includes('CYCLE')), belt = amb.find((a) => String(a.update).includes('carried along') || String(a.update).includes('dir * dt'));
    if (press && !res.press) {
      p.pos.set(press.x, 0, press.z); p.gy = g.world.floorAt(press.x, press.z); p.setState('move'); g.lastGood = null;
      let hits = 0;
      for (let i = 0; i < 60 * 7; i++) { p.pos.x = press.x; p.pos.z = press.z; const hp = p.hp; g.step(1 / 60, 1 / 60); if (p.hp < hp) hits++; p.hp = p.maxHp; if (p.state !== 'move' && p.state !== 'hurt' && p.state !== 'down') p.setState('move'); }
      res.press = { seed, hits };
    }
    if (belt && !res.conveyor) {
      p.pos.set(belt.x, 0, belt.z); p.gy = g.world.floorAt(belt.x, belt.z); p.setState('move'); g.lastGood = null;
      const x0 = p.pos.x, z0 = p.pos.z;
      for (let i = 0; i < 60; i++) { g.input.move = () => ({ x: 0, y: 0 }); g.step(1 / 60, 1 / 60); }
      res.conveyor = { seed, moved: +Math.hypot(p.pos.x - x0, p.pos.z - z0).toFixed(2) };
    }
  }
  return res;
});
console.log(JSON.stringify(out));
console.log(errs.length ? 'ERRORS\n' + [...new Set(errs)].join('\n') : 'OK no errors');
await b.close();
