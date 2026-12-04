// A region's master comes back stronger (progress.js MASTER_TIER / MASTER_VERSION): with the account's kills of him
// 0-3, his version (1, 2, 3, 3), his health, damage, speed, defence and drop; the region's enemies' health, damage and
// speed and what a kill pays; the next region opens on the first kill. Close-ups /tmp/look/master-<boss>-v<n>.png
// node scripts/mastertiers.mjs [url]
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';
mkdirSync('/tmp/look', { recursive: true });
const url = process.argv[2] || 'http://localhost:5180/';
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 900, height: 600 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
await page.goto(url); await page.waitForTimeout(900);
await page.evaluate(() => { const g = game; g.audio.play = () => {}; g.accounts.data = g.accounts.data || { gems: {}, raids: {}, stats: { wins: 0, runs: 0, goldEarned: 0 } }; g.accounts.data.stats.goldEarned ||= 0; });
const rows = [];
for (const [region, final, area] of [['r1', 'r1f', 'r1a1'], ['r2', 'r2f', 'r2a1']]) {
  for (const kills of [0, 1, 2, 3, 5]) {
    const r = await page.evaluate(({ final, area, kills }) => {
      const g = game, d = g.accounts.data; d.raids = { [final]: kills };
      const run = (n) => { for (let i = 0; i < n; i++) g.step(1 / 60, 1 / 60); };
      g.start('knight'); g.buildRun({ raid: final }, 99, 1); // (no mt: this account's own kills)
      const B = g.boss, o = { kills, v: g.masterV, name: B.name.split(',')[0], hp: B.maxHp, dmg: +B.dmgScale.toFixed(3), spd: +B.spdScale.toFixed(3), armor: B.def.armor, shells: B.vGlow?.shells.length || 0 };
      // his drop
      let drop = null; const pay = g.bossPayout.bind(g); g.bossPayout = (enc, net) => { const x = pay(enc, net); drop = x.drop; return x; };
      const p = g.player; p.hp = p.maxHp = 1e9; for (const e of g.enemies) e.die(); run(30);
      const enc = g.encounters.find((e) => e.kind === 'boss'); p.pos.set(enc.arena.x, 0, enc.arena.z + enc.arena.r - 3); p.setState('move'); g.lastGood = null; run(90);
      enc.boss.hp = 1; enc.boss.receive?.({ dmg: 1e9, poise: 999, srcPos: p.pos.clone(), attacker: p }); if (enc.boss.alive) { enc.boss.hp = 0; enc.boss.die?.(); } run(60);
      g.bossPayout = pay; o.drop = drop; o.killsAfter = d.raids[final];
      // a regular enemy of the region's first area
      d.raids = { [final]: kills }; g.start('knight'); g.buildRun({ raid: area, mt: Math.min(3, kills) }, 7, 1);
      const e = [...g.enemies, ...g.reserves].find((x) => x.alive && !x.elite && !x.heavy && !x.effigy && !x.T.noGold && !x.T.still);
      o.foeHp = e.maxHp; o.foeDmg = +e.dmgScale.toFixed(3); o.foeSpd = +e.spdScale.toFixed(3);
      const before = d.gold || 0; d.gold = before; e.die(); o.kill = (d.gold || 0) - before;
      return o;
    }, { final, area, kills });
    rows.push({ region, ...r });
  }
}
// close-ups of each master's versions 2 and 3
for (const [final, boss] of [['r1f', 'varek'], ['r2f', 'kilnfather']]) for (const kills of [0, 1, 2]) {
  await page.evaluate(({ final, kills }) => {
    const g = game; g.accounts.data.raids = { [final]: kills }; g.start('knight'); g.buildRun({ raid: final, mt: kills }, 99, 1);
    const B = g.boss, p = g.player; p.hp = p.maxHp = 1e9; for (const e of g.enemies) e.die();
    p.pos.set(B.pos.x, 0, B.pos.z + 4); B.yaw = B.yawTo(p.pos); p.yaw = p.yawTo(B.pos);
    for (let i = 0; i < 40; i++) g.step(1 / 60, 1 / 60);
  }, { final, kills });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `/tmp/look/master-${boss}-v${kills + 1}.png` });
}
await b.close();
console.table(rows);
const by = (reg, k) => rows.find((r) => r.region === reg && r.kills === k);
const near = (a, b) => Math.abs(a - b) / b < 0.02;
let ok = true;
for (const reg of ['r1', 'r2']) {
  const v1 = by(reg, 0), v2 = by(reg, 1), v3 = by(reg, 2), v3b = by(reg, 3), v3c = by(reg, 5);
  ok &&= v1.v === 1 && v2.v === 2 && v3.v === 3 && v3b.v === 3 && v3c.v === 3;
  ok &&= near(v2.hp, v1.hp * 2) && near(v3.hp, v1.hp * 2.5) && near(v2.dmg, v1.dmg * 1.5) && near(v3.dmg, v1.dmg * 1.7) && near(v2.spd, v1.spd * 1.2) && near(v3.spd, v1.spd * 1.3);
  ok &&= v2.drop === v1.drop * 2 && v3.drop === v1.drop * 3 && / II$/.test(v2.name) && / III$/.test(v3.name) && v2.shells > 0 && v3.shells > v2.shells;
  ok &&= v2.kill === Math.round(v1.kill * 1.2) && v3.kill === Math.round(v1.kill * 1.35) && v3b.kill === Math.round(v1.kill * 1.5);
  ok &&= near(v2.foeHp, v1.foeHp * 1.15) && near(v3b.foeHp, v1.foeHp * 1.5) && v2.foeSpd > v1.foeSpd;
  ok &&= v1.killsAfter === 1;
}
ok &&= by('r1', 0).drop === 800 && by('r2', 0).drop === 15000;
console.log(ok ? 'all passed' : 'FAILED');
console.log(errs.length ? 'ERRORS\n' + [...new Set(errs)].join('\n') : 'OK no errors');
