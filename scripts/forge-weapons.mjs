// The Forge Reaches' weapons (weapons.js, weaponmoves.js, forgeweapons.js): each fights with its own light chain, heavy
// and combos (their finishers land); the specials (Brace, Hook Pull, Flare Wall) and evolutions (Ferrum's Siege-Lance,
// the Abbess's Siege-Hooks, Ferrum's Signal-Staff) work; signal rounds burn, mark and bring the storm down; the models
// build. Screenshots of each in hand and mid-move: .herbie/shots/fw-<weapon>-*.png   node scripts/forge-weapons.mjs [url]
import { chromium } from 'playwright';
const OUT = new URL('../.herbie/shots/', import.meta.url).pathname;
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 1000, height: 600 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message + '\n' + (e.stack || '').split('\n').slice(0, 3).join('\n')));
await page.goto(process.argv[2] || 'http://localhost:5180/'); await page.waitForTimeout(800);
const mech = await page.evaluate(() => {
  const g = game, res = {}; g.loop = () => {}; g.audio.play = () => {};
  const run = (n, fn) => { for (let i = 0; i < n; i++) { fn && fn(); g.step(1 / 60, 1 / 60); } };
  const begin = (kind, weapon, evo) => { g.loadoutFor = () => ({ weapon, evo }); g.start(kind); const p = g.player; p.hp = p.maxHp = 1e7; p.st = p.maxSt = 500; p.mana = p.maxMana = 500; for (const e of g.enemies) e.update = () => {}; return p; };
  const place = (p) => { const s = g.world.dungeon.startAt; p.pos.set(s.x, 0, s.z - 6); g.lastGood = null; p.yaw = 0; p.lock = null; };
  const used = new Set();
  const foe = (p, dx, dz, heavy = false) => { const e = g.enemies.find((x) => x.alive && !used.has(x) && !x.elite && !!x.heavy === heavy) || g.enemies.find((x) => x.alive && !used.has(x)); used.add(e); e.update = () => {}; e.pos.set(p.pos.x + dx, 0, p.pos.z + dz); e.gy = p.gy || 0; e.hp = e.maxHp = 1e6; e.kb.set(0, 0, 0); e.yaw = Math.PI; return e; };
  const hurt = (e) => Math.round(1e6 - e.hp);
  for (const [kind, w] of [['knight', 'siegelance'], ['rogue', 'siegehooks'], ['mage', 'signalstaff']]) {
    used.clear(); const p = begin(kind, w, null); place(p);
    const seen = new Set();
    for (let i = 0; i < 3; i++) { g.input.pressed.add('attack'); run(i ? 40 : 30, () => { p.st = 500; if (p.atkKey) seen.add(p.atkKey); }); }
    run(60); g.input.pressed.add('heavy'); run(20, () => { if (p.atkKey) seen.add(p.atkKey); }); run(60);
    const fins = {};
    for (const c of p.c.comboList) {
      const last = c.steps[c.steps.length - 1][1], e = foe(p, 0, 2.2);
      if (last === 'sStorm') g.forgew.mark(e);
      p.mana = 500; p.doAttack(last, p.fwd(), 0); run(160); fins[c.name] = hurt(e); e.hp = e.maxHp; run(40);
      used.delete(e); e.pos.set(p.pos.x + 30, 0, p.pos.z);
    }
    res[w] = { style: p.c.style, special: p.c.special, moves: [...seen], combos: fins, model: !!p.rig.wpnR, offhand: !!p.rig.wpnL, chestGlow: p.rig.chestGlow?.toString(16) };
  }
  // Brace: braced, a blow from the front half gets through and its striker is thrown back; Ferrum's: 4 s and fire lines
  { used.clear(); const p = begin('knight', 'siegelance', null); place(p);
    const e = foe(p, 0, 1.6); g.input.pressed.add('special'); run(30);
    const braced = +p.braceT.toFixed(1), hp0 = p.hp; const r = p.receive({ dmg: 1000, poise: 30, knock: 'heavy', srcPos: e.pos.clone(), attacker: e, hit: {} });
    res.brace = { braced, took: Math.round(hp0 - p.hp), thrown: +e.kb.length().toFixed(1), r, cd: +p.braceCd.toFixed(1) };
  }
  { used.clear(); const p = begin('knight', 'siegelance', 'ferrumLance'); place(p);
    g.input.pressed.add('special'); run(30); const braced = +p.braceT.toFixed(1); run(260);
    const f0 = g.deepw.floors.length; p.doAttack('l1', p.fwd(), 0); run(20); res.ferrumLance = { braced, fires: g.deepw.floors.length - f0 };
  }
  // Hook Pull: a light enemy dragged in; a heavy one: you pulled to it; the Abbess's: the heavy dragged in
  for (const [evo, heavy, key] of [[null, false, 'hookLight'], [null, true, 'hookHeavy'], ['chainBlades', true, 'hookAbbess']]) {
    used.clear(); const p = begin('rogue', 'siegehooks', evo); place(p);
    const e = foe(p, 0, 7, heavy), d0 = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z), pz = p.pos.z;
    g.input.pressed.add('special'); run(40);
    res[key] = { isHeavy: !!e.heavy, before: +d0.toFixed(1), after: +Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z).toFixed(1), youMoved: +Math.abs(p.pos.z - pz).toFixed(1), cd: +p.hookCd.toFixed(1) };
  }
  { used.clear(); const p = begin('rogue', 'siegehooks', null); place(p); const e = foe(p, 0, 1.8); const s0 = e.dmgScale || 1;
    p.doAttack('hCross', p.fwd(), 0); run(40); res.disarm = { scale: +((e.dmgScale || 1) / s0).toFixed(2), bleed: Math.round(e.status.meter.bleed) }; run(200); res.disarm.back = +((e.dmgScale || 1) / s0).toFixed(2); }
  // the Signal-Staff: rounds burn, the third of a burst marks (+20%), Storm Call on the marked (Ferrum's: two),
  // Ground Flare's floor, the Flare Wall burns and slows what crosses it
  { used.clear(); const p = begin('mage', 'signalstaff', null); place(p); const e = foe(p, 0, 8);
    p.doAttack('s1', p.fwd(), 0); run(40); const one = hurt(e);
    p.doAttack('sBurst', p.fwd(), 0); run(60); const marked = !!e.signalMarked, dt = e.dmgTaken;
    const h1 = hurt(e); p.doAttack('sStorm', p.fwd(), 0); run(160); res.signal = { round: one, marked, dmgTaken: dt, storm: hurt(e) - h1 };
    run(240); res.signal.unmarked = !e.signalMarked;
  }
  { used.clear(); const p = begin('mage', 'signalstaff', 'lightningRod'); place(p); const a = foe(p, 0, 8), c = foe(p, 2, 9);
    g.forgew.mark(a); p.doAttack('sStorm', p.fwd(), 0); run(160); res.lightningRod = { first: hurt(a), second: hurt(c) }; }
  { used.clear(); const p = begin('mage', 'signalstaff', null); place(p); const f0 = g.deepw.floors.length;
    p.doAttack('sGround', p.fwd(), 0); run(70); res.groundFlare = g.deepw.floors.length - f0;
    const e = foe(p, 0, 4); g.input.pressed.add('special'); run(50); const walls = g.forgew.walls.length; run(30);
    res.wall = { walls, burnt: hurt(e), slowed: e.chillUntil > g.time, cd: +p.wallCd.toFixed(1) }; }
  return res;
});
console.log(JSON.stringify(mech, null, 1));
// close-ups: each in hand standing, and mid-move (the camera before him, front-left, as look-models.mjs)
for (const [kind, w, mv, t] of [['knight', 'siegelance', 'heavy', 0.5], ['rogue', 'siegehooks', 'heavy', 0.36], ['mage', 'signalstaff', 's1', 0.16]]) for (const pose of ['stand', 'swing']) {
  await page.evaluate(([kind, w, mv, t, pose]) => {
    const g = game; g.loadoutFor = () => ({ weapon: w, evo: null }); g.start(kind);
    for (const el of document.body.children) if (el.tagName !== 'CANVAS') el.style.display = 'none';
    for (const e of g.enemies) { e.update = () => {}; e.rig.root.visible = false; }
    const p = g.player, s = g.world.dungeon.startAt; p.pos.set(s.x, 0, s.z - 6); p.gy = g.world.floorAt(p.pos.x, p.pos.z); p.yaw = 0; g.lastGood = null;
    for (let i = 0; i < 30; i++) g.step(1 / 60, 1 / 60);
    if (pose === 'swing') { p.doAttack(mv, p.fwd(), 0); for (let i = 0; i < Math.round(t * 60); i++) g.step(1 / 60, 1 / 60); }
    const X = p.pos.x, Z = p.pos.z, Y = p.gy || 0, c = g.camera; g.camLock = true;
    c.position.set(X + 1.9, Y + 1.6, Z + 3.0); c.lookAt(X, Y + 0.95, Z);
    g.pixel.render(g.scene, c);
  }, [kind, w, mv, t, pose]);
  await page.screenshot({ path: `${OUT}fw-${w}-${pose}.png` });
}
console.log('errors:', errs.length ? errs : 'none');
await b.close();
