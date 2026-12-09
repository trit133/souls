// Saint Ferrum fought at range (you kept ~6 m off) through all three phases: the storm's bolts landing, the lava
// channels opening when the forge roars (and burning), the deck lurching in the First Step and throwing you; his bolts
// and channels gone when he dies; no errors.  node scripts/ferrum-range.mjs [url]
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
await page.goto(process.argv[2] || 'http://localhost:5180/'); await page.waitForFunction(() => window.game?.audio && window.game?.world, null, { timeout: 30000 });
const out = await page.evaluate(() => {
  const g = game; g.loop = () => {}; g.audio.play = () => {};
  g.start('knight'); g.buildRun({ raid: 'r3f' }, 777, 1);
  const p = g.player; p.hp = p.maxHp = 1e9;
  const enc = g.encounters.find((e) => e.kind === 'mini' || e.kind === 'boss');
  if (enc.sealed) { enc.sealed = false; g.world.setGate(enc.gateIn, true, false); }
  for (const e of g.enemies) if (!e.T.still && e.alive) e.die(true);
  const B = enc.boss, A = enc.arena;
  const res = { p1: {}, p2: {}, p3: {}, channels: 0, lurches: 0, thrown: 0, hurt: 0 };
  let last = null;
  const run = (secs, bag) => {
    for (let i = 0; i < 60 * secs; i++) {
      // stay ~5 m off her, circling slowly
      const a = i / 300, x = B.pos.x + Math.cos(a) * 6, z = B.pos.z + Math.sin(a) * 6;
      if (i % 240 === 0 && !B.lurch && g.world.walkable(x, z, 0.4)) { p.pos.x = x; p.pos.z = z; p.gy = g.world.floorAt(x, z); }
      if (p.state !== 'move' && p.state !== 'hurt') p.setState('move');
      const hp = p.hp; g.step(1 / 60, 1 / 60); if (p.hp < hp) res.hurt++; p.hp = p.maxHp;
      if (B.state === 'attack' && B.lastMove !== last) { last = B.lastMove; bag[last] = (bag[last] || 0) + 1; }
      if (B.state !== 'attack') last = null;
      res.channels = Math.max(res.channels, (B._channels || []).length);
      if (B.lurch && B.lurch.push > 0 && !B._sawLurch) { res.lurches++; B._sawLurch = true; B._lp = p.pos.clone(); } if (!B.lurch && B._sawLurch) { B._sawLurch = false; res.thrown = Math.max(res.thrown, +Math.hypot(p.pos.x - B._lp.x, p.pos.z - B._lp.z).toFixed(1)); }
    }
  };
  run(30, res.p1);
  B.hp = B.maxHp * 0.55; B.receive({ dmg: 1, poise: 1, srcPos: p.pos.clone(), attacker: p });
  run(30, res.p2);
  B.hp = B.maxHp * 0.25; B.receive({ dmg: 1, poise: 1, srcPos: p.pos.clone(), attacker: p });
  run(40, res.p3);
  res.phase2 = B.phase2; res.phase3 = !!B.phase3;
  B.hp = 1; B.receive({ dmg: 999, srcPos: p.pos.clone(), attacker: p });
  for (let i = 0; i < 120; i++) g.step(1 / 60, 1 / 60);
  res.dead = !B.alive; res.left = { bolts: (B._bolts || []).length, channels: (B._channels || []).length, pools: (g.world.lavaPools || []).length };
  return res;
});
console.log(JSON.stringify(out));
console.log(errs.length ? 'ERRORS\n' + [...new Set(errs)].join('\n') : 'OK no errors');
await b.close();
