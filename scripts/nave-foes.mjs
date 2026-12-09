// The Foundry Nave's enemies in their own setting: a choir of three Acolytes round you (the chant starts and they take
// it up; one killed mid-chant and the rest scatter), a Press-Guard right on top of you (press, vent, stomp), a Molten
// Cast's pools burning; no errors. node scripts/nave-foes.mjs [url]
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
await page.goto(process.argv[2] || 'http://localhost:5180/'); await page.waitForFunction(() => window.game?.audio && window.game?.world, null, { timeout: 30000 });
const out = await page.evaluate(() => {
  const g = game; g.loop = () => {}; g.audio.play = () => {};
  g.start('knight'); g.buildRun({ raid: 'r3a3' }, 4242, 1);
  const p = g.player; p.hp = p.maxHp = 1e9;
  const keep = (types) => { const kept = []; for (const e of g.enemies) { if (e.T.still) continue; const i = types.indexOf(e.type); if (i >= 0 && e.alive) { types.splice(i, 1); kept.push(e); } else e.die(true); } return kept; };
  const res = {};
  // the choir: three round you
  const C = keep(['choir', 'choir', 'choir']); const at = { x: C[0].pos.x, z: C[0].pos.z };
  p.pos.set(at.x, 0, at.z + 2.5); p.gy = g.world.floorAt(p.pos.x, p.pos.z); p.setState('move');
  C.forEach((e, k) => { const a = k * 2.1; e.pos.x = p.pos.x + Math.cos(a) * 2.2; e.pos.z = p.pos.z + Math.sin(a) * 2.2; e.chantCd = 0.2; e.sitting = false; e.setState('chase'); e.target = p; });
  let chanting = 0, scattered = 0, killed = false;
  for (let i = 0; i < 60 * 8; i++) {
    g.step(1 / 60, 1 / 60); p.hp = p.maxHp;
    const n = C.filter((e) => e.alive && e.state === 'attack' && e.lastMove === 'chant').length; chanting = Math.max(chanting, n);
    if (!killed && n >= 2) { const lead = C.find((e) => e.chanting); if (lead) { lead.hp = 1; lead.receive({ dmg: 99999, srcPos: p.pos.clone(), attacker: p }); killed = true; } }
    scattered = Math.max(scattered, C.filter((e) => e.alive && e.scatterT > 0).length);
  }
  res.choir = { chantingAtOnce: chanting, killedLeader: killed, scattered };
  // the press-guard on top of you
  g.buildRun({ raid: 'r3a3' }, 5151, 1); p.hp = p.maxHp = 1e9;
  const [P] = keep(['pressguard']); const moves = {}; let last = null;
  for (let i = 0; i < 60 * 20; i++) {
    p.pos.set(P.pos.x + 1.6, 0, P.pos.z); p.gy = g.world.floorAt(p.pos.x, p.pos.z); if (p.state !== 'move') p.setState('move');
    g.step(1 / 60, 1 / 60); p.hp = p.maxHp;
    if (P.state === 'attack' && P.lastMove !== last) { last = P.lastMove; moves[last] = (moves[last] || 0) + 1; } if (P.state !== 'attack') last = null;
  }
  res.pressguard = moves;
  // the cast's pools: does standing in one burn
  g.buildRun({ raid: 'r3a3' }, 4242, 1); p.hp = p.maxHp = 1e9;
  const [M] = keep(['cast']); p.pos.set(M.pos.x + 7, 0, M.pos.z); p.gy = g.world.floorAt(p.pos.x, p.pos.z); p.setState('move');
  let pools = 0, burns = 0;
  for (let i = 0; i < 60 * 12; i++) { const hp = p.hp; g.step(1 / 60, 1 / 60); if (p.hp < hp) burns++; p.hp = p.maxHp; pools = Math.max(pools, g.world.ambient.filter((a) => a.update && a.x !== undefined && String(a.update).includes('POOL_LIFE')).length); }
  res.cast = { hurtTicks: burns, ambient: g.world.ambient.length };
  return res;
});
console.log(JSON.stringify(out));
console.log(errs.length ? 'ERRORS\n' + [...new Set(errs)].join('\n') : 'OK no errors');
await b.close();
