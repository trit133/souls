// The Forge Reaches' runes (runes.js, region 3) in the training ring: Snow-Step's frost underfoot slowing, Anvil-Roll's
// shockwave at the roll's end, Ferrum's Step burning; the furnace, blizzard and Anvil's auras with their supports
// (Brazier Coals' metre, Bitter Wind); the Conscripts, the Acolyte and Ferrum's echo fighting the dummy (Muster Roll,
// Drill Sergeant); Rally Cry, Forge Surge and Ferrum's Blessing with their uses; the utilities. node scripts/forge-runes.mjs [url]
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
await page.goto(process.argv[2] || 'http://localhost:5180/'); await page.waitForFunction(() => window.game?.audio && window.game?.world, null, { timeout: 30000 });
const out = await page.evaluate(async () => {
  const url = (f) => performance.getEntriesByType('resource').map((e) => e.name).find((n) => n.includes('/src/' + f)) || '/src/' + f;
  const g = game, R = await import(url('runes.js')), o = {};
  g.loop = () => {}; g.audio.play = () => {}; g.training = true;
  const run = (ids, fn, frames = 360) => {
    g.start('knight'); g.buildRun(['training'], 1, 1);
    const p = g.player, d = g.enemiesAll().find((e) => e.type === 'dummy'); p.hp = p.maxHp;
    p.pos.set(d.pos.x + 1.5, 0, d.pos.z + 1.5); p.gy = g.world.floorAt(p.pos.x, p.pos.z); p.setState('move');
    const L = R.loadoutOf(ids); g.runes.attach(p, L);
    const res = fn?.(g, p, d, L) || {};
    for (let i = 0; i < frames; i++) { g.step(1 / 60, 1 / 60); res.tick?.(i); }
    delete res.tick;
    return { ...res, pets: g.runes.pets.map((P) => P.pet).join(',') };
  };
  const worst = (d, key) => { let w = d.hp; return () => { w = Math.min(w, d.hp); o[key] = Math.round(d.maxHp - w); }; };
  // the rolls
  o.snow = run(['snow_step'], (g, p, d) => { p.pos.set(d.pos.x, 0, d.pos.z + 0.3); p.setState('roll'); g.runes.onRoll(p, 0.1); return { slowOnIt: +g.runes.slowAt(d.pos.x, d.pos.z).toFixed(2), trailT: g.runes.L.roll.trailT }; }, 10);
  o.anvil = run(['anvil_roll', 'hobnails'], (g, p, d) => { p.pos.set(d.pos.x + 0.6, 0, d.pos.z); p.setState('roll'); g.runes.onRoll(p, 0.05); const t = worst(d, 'anvilHit'); return { r: +g.runes.L.roll.quake.r.toFixed(2), tick: (i) => { if (i === 1) p.setState('move'); t(); } }; }, 30);
  o.step = run(['ferrum_step'], (g, p, d) => { const t = worst(d, 'stepHit'); return { tick: (i) => { if (i % 40 === 0) { p.pos.set(d.pos.x, 0, d.pos.z + 0.3); p.setState('roll'); g.runes.onRoll(p, 0.1); } t(); } }; });
  // the auras
  for (const [k, ids] of [['furnace', ['furnace_aura', 'brazier_coals']], ['blizzard', ['blizzard_aura', 'bitter_wind']], ['presence', ['anvil_presence']]]) o[k] = run(ids, (g, p, d, L) => { p.pos.set(d.pos.x + 1, 0, d.pos.z); const t = worst(d, k + 'Hit'); return { r: L.aura.r, slow: +L.aura.slow.toFixed(2), burn: L.aura.burn, tick: t }; });
  // the summons
  for (const [k, ids] of [['conscripts', ['conscript_wave', 'muster_roll']], ['acolyte', ['choir_summon', 'drill_sergeant']], ['champion', ['saints_champion']]]) o[k] = run(ids, (g, p, d, L) => { g.runes.use('summon'); const t = worst(d, k + 'Hit'); return { dur: L.summon.dur, cd: L.summon.cd, n: L.summon.n, tick: t }; }, 420);
  // the buffs
  for (const [k, ids] of [['rally', ['rally_cry', 'spare_rations']], ['surge', ['forge_surge', 'long_watch']], ['blessing', ['ferrum_blessing']]]) o[k] = run(ids, (g, p, L) => { const a = [p.dmgMul, p.aspdMul]; g.runes.use('runebuff'); const on = [p.dmgMul / a[0], p.aspdMul / a[1]].map((x) => +x.toFixed(2)); return { on, uses: p.buffUses, dur: g.runes.L.buff.dur }; }, 60 * 13);
  o.buffsAfter = [g.player.dmgMul, g.player.aspdMul].map((x) => +x.toFixed(2));
  o.util = R.loadoutOf(['vigil_endurance', 'greatcoat', 'hot_tea', 'siege_stamina', 'anvil_revive']).util;
  g.start('mage'); o.mageMana0 = g.player.maxMana;
  o.count = Object.values(R.RUNES).filter((x) => x.region === 'r3').length;
  o.ferrum = R.FERRUM_RUNES.every((id) => R.RUNES[id]?.kind === 'unique');
  return o;
});
console.log(JSON.stringify(out));
console.log(errs.length ? 'ERRORS\n' + [...new Set(errs)].join('\n') : 'OK no errors');
await b.close();
