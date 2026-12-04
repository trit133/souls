// Gold: Archon Varek (the Shattered March's master) drops 800, the Kilnfather (the Sunless Deep's) 15,000; a regular kill pays 15 in the Shattered March and, rising
// through the Sunless Deep, 60 / 75 / 90 / 110 (Lanternhold, the Wormways, Glasshallow, the Crucible).
// node scripts/goldrates.mjs [url]
import { chromium } from 'playwright';
const url = process.argv[2] || 'http://localhost:5180/';
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 900, height: 560 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto(url); await page.waitForTimeout(900);
const out = await page.evaluate(() => {
  const g = game, o = {}; g.audio.play = () => {};
  g.accounts.data = g.accounts.data || { gems: {}, raids: {}, stats: { wins: 0, runs: 0, goldEarned: 0 } };
  const run = (n) => { for (let i = 0; i < n; i++) g.step(1 / 60, 1 / 60); };
  const drops = []; const pay = g.bossPayout.bind(g); g.bossPayout = (enc, net) => { const r = pay(enc, net); drops.push(r.drop); return r; };
  // each region's final boss, walked up to and killed
  const master = (area) => {
    drops.length = 0; g.accounts.data.raids = {}; // (never beaten: his first version)
    g.start('knight'); g.buildRun({ raid: area }, 99, 1); const p = g.player; p.hp = p.maxHp = 1e9;
    for (const e of g.enemies) e.die(); run(30);
    const enc = g.encounters.find((e) => e.kind === 'boss'); p.pos.set(enc.arena.x, 0, enc.arena.z + enc.arena.r - 3); p.setState('move'); g.lastGood = null; run(120);
    enc.boss.hp = 1; enc.boss.receive?.({ dmg: 1e6, poise: 999, srcPos: p.pos.clone(), attacker: p }); if (enc.boss.alive) { enc.boss.hp = 0; enc.boss.die?.(); } run(240);
    return drops[0];
  };
  o.varek = master('r1f'); o.kilnfather = master('r2f');
  return o;
});
// a real kill in each area: the account's gold before and after (solo, by day)
const kills = await page.evaluate(() => {
  const g = game, o = {};
  for (const area of ['r1a1', 'r1a2', 'r2a1', 'r2a2', 'r2a3']) {
    g.accounts.data.raids = {}; g.start('knight'); g.buildRun({ raid: area }, 7, 1); // (no master beaten yet: the base rate)
    const e = [...g.enemies, ...g.reserves].find((x) => x.alive && !x.elite && !x.heavy && !x.effigy && !x.T.noGold && !x.T.still);
    const d = g.accounts.data, before = d.gold || 0; d.gold = before;
    e.die(); o[area] = (d.gold || 0) - before;
  }
  return o;
});
await b.close();
console.log('varek drop', out.varek, '| kilnfather drop', out.kilnfather, '| a regular kill:', JSON.stringify(kills));
const ok = out.varek === 800 && out.kilnfather === 15000 && kills.r1a1 === 15 && kills.r1a2 === 15 && kills.r2a1 === 60 && kills.r2a2 === 75 && kills.r2a3 === 90;
console.log(ok ? 'all passed' : 'FAILED');
console.log(errs.length ? 'ERRORS ' + errs.join('\n') : 'OK no errors');
