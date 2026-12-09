// The Chain-Abbess fought at range (you kept ~5 m off): her whip, lift drop and anchors in phase 1, then the
// two-chain whip and shaft pull after she breaks her bindings; the pillars rise and sink; no errors.
// node scripts/abbess-range.mjs [url]
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
await page.goto(process.argv[2] || 'http://localhost:5180/'); await page.waitForFunction(() => window.game?.audio && window.game?.world, null, { timeout: 30000 });
const out = await page.evaluate(() => {
  const g = game; g.loop = () => {}; g.audio.play = () => {};
  g.start('knight'); g.buildRun({ raid: 'r3a2' }, 777, 1);
  const p = g.player; p.hp = p.maxHp = 1e9;
  const enc = g.encounters.find((e) => e.kind === 'mini' || e.kind === 'boss');
  if (enc.sealed) { enc.sealed = false; g.world.setGate(enc.gateIn, true, false); }
  for (const e of g.enemies) if (!e.T.still && e.alive) e.die(true);
  const B = enc.boss, A = enc.arena;
  const res = { p1: {}, p2: {}, maxPillars: 0, pillarTop: null, hurt: 0 };
  let last = null;
  const run = (secs, bag) => {
    for (let i = 0; i < 60 * secs; i++) {
      // stay ~5 m off her, circling slowly
      const a = i / 300, x = B.pos.x + Math.cos(a) * 5, z = B.pos.z + Math.sin(a) * 5;
      if (g.world.walkable(x, z, 0.4)) { p.pos.x = x; p.pos.z = z; p.gy = g.world.floorAt(x, z); }
      if (p.state !== 'move' && p.state !== 'hurt') p.setState('move');
      const hp = p.hp; g.step(1 / 60, 1 / 60); if (p.hp < hp) res.hurt++; p.hp = p.maxHp;
      if (B.state === 'attack' && B.lastMove !== last) { last = B.lastMove; bag[last] = (bag[last] || 0) + 1; }
      if (B.state !== 'attack') last = null;
      const n = B._pillars?.length || 0; if (n > res.maxPillars) { res.maxPillars = n; }
      if (n) res.pillarTop = +(B._pillars[0].m.position.y - B._pillars[0].y0).toFixed(2);
    }
  };
  run(40, res.p1);
  B.hp = B.maxHp * 0.45; B.receive({ dmg: 1, poise: 1, srcPos: p.pos.clone(), attacker: p });
  run(45, res.p2);
  res.phase2 = B.phase2; res.bindingsShown = B.rig.bindings ? [...B.rig.root.children].length > 0 : null;
  B.hp = 1; B.receive({ dmg: 999, srcPos: p.pos.clone(), attacker: p });
  for (let i = 0; i < 120; i++) g.step(1 / 60, 1 / 60);
  res.dead = !B.alive; res.pillarsLeft = B._pillars?.length || 0;
  return res;
});
console.log(JSON.stringify(out));
console.log(errs.length ? 'ERRORS\n' + [...new Set(errs)].join('\n') : 'OK no errors');
await b.close();
