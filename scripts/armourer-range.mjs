// Brother Armourer fought at range (you kept ~6 m off): his pour, anvil and plate forging in phase 1; his plates
// soak hits and break off (staggering him) when struck hard; at half health he sheds them and calls the Choir, who
// hand him plates until they're killed; no errors.  node scripts/armourer-range.mjs [url]
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
await page.goto(process.argv[2] || 'http://localhost:5180/'); await page.waitForFunction(() => window.game?.audio && window.game?.world, null, { timeout: 30000 });
const out = await page.evaluate(() => {
  const g = game; g.loop = () => {}; g.audio.play = () => {};
  g.start('knight'); g.buildRun({ raid: 'r3a3' }, 777, 1);
  const p = g.player; p.hp = p.maxHp = 1e9;
  const enc = g.encounters.find((e) => e.kind === 'mini' || e.kind === 'boss');
  if (enc.sealed) { enc.sealed = false; g.world.setGate(enc.gateIn, true, false); }
  for (const e of g.enemies) if (!e.T.still && e.alive) e.die(true);
  const B = enc.boss, A = enc.arena;
  const res = { p1: {}, p2: {}, maxPlates: 0, breaks: 0, handed: 0, hurt: 0 };
  let last = null;
  const run = (secs, bag) => {
    for (let i = 0; i < 60 * secs; i++) {
      // stay ~5 m off her, circling slowly
      const a = i / 300, x = B.pos.x + Math.cos(a) * 6, z = B.pos.z + Math.sin(a) * 6;
      if (g.world.walkable(x, z, 0.4)) { p.pos.x = x; p.pos.z = z; p.gy = g.world.floorAt(x, z); }
      if (p.state !== 'move' && p.state !== 'hurt') p.setState('move');
      const hp = p.hp; g.step(1 / 60, 1 / 60); if (p.hp < hp) res.hurt++; p.hp = p.maxHp;
      if (B.state === 'attack' && B.lastMove !== last) { last = B.lastMove; bag[last] = (bag[last] || 0) + 1; }
      if (B.state !== 'attack') last = null;
      const n = B.plates || 0; if (n > res.maxPlates) res.maxPlates = n;
      if (n < (B._lastPlates || 0) && B.state === 'broken') res.breaks++;
      if (bag === res.p2 && n > (B._lastPlates || 0) && B.state !== 'attack') res.handed++;
      B._lastPlates = n;
      // now and then a heavy blow on him (to break the plates off)
      if (i % 150 === 75 && B.plates > 0) B.receive({ dmg: B.maxHp * 0.03, poise: 40, srcPos: p.pos.clone(), attacker: p });
    }
  };
  run(40, res.p1);
  B.hp = B.maxHp * 0.45; B.receive({ dmg: 1, poise: 1, srcPos: p.pos.clone(), attacker: p });
  run(45, res.p2);
  res.phase2 = B.phase2; res.choirCalled = (B._choir || []).length;
  B.hp = 1; B.receive({ dmg: 999, srcPos: p.pos.clone(), attacker: p });
  for (let i = 0; i < 120; i++) g.step(1 / 60, 1 / 60);
  res.dead = !B.alive; res.choirLeft = g.enemies.filter((e) => e.alive && e.type === 'choir' && e.handsPlates).length;
  return res;
});
console.log(JSON.stringify(out));
console.log(errs.length ? 'ERRORS\n' + [...new Set(errs)].join('\n') : 'OK no errors');
await b.close();
