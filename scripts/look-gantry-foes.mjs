// The Gantries' Gargoyle Servitor and Crane-Arm Heavy: a drop test (does the gargoyle leap up, land, hit, and take no damage
// while up) and close-ups at idle and mid-attack. .herbie/shots/gantry-<name>-<pose>.png
// node scripts/look-gantry-foes.mjs
import { chromium } from 'playwright';
const OUT = '/home/h-e-r-b-i-e/hermes-claude-projects/souls/.herbie/shots/';
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 900, height: 600 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto('http://localhost:5180/'); await page.waitForFunction(() => window.game?.audio && window.game?.world, null, { timeout: 30000 });
await page.evaluate(() => { document.getElementById('hud').style.display = 'none'; });
// drop test: player kept 7 m away, does the gargoyle hide, telegraph and land?
const drop = await page.evaluate(() => {
  const g = game; g.loop = () => {}; g.audio.play = () => {}; g.start('knight');
  for (const seed of [4242, 5151, 7730]) {
    g.buildRun({ raid: 'r3a2' }, seed, 1);
    const e = g.enemies.find((x) => x.type === 'gargoyle' && x.pos.x < 300); if (!e) continue;
    const p = g.player; p.hp = p.maxHp = 1e9;
    for (const o of g.enemies) if (o !== e && !o.T.still) o.die(true);
    p.pos.set(e.pos.x + 7, 0, e.pos.z); p.gy = g.world.floorAt(p.pos.x, p.pos.z); p.setState('move');
    const r = { seed, hidden: 0, landed: 0, hpLoss: 0, hitWhileUp: null };
    let was = false;
    for (let i = 0; i < 60 * 20; i++) {
      g.input.move = () => ({ x: 0, y: 0 });
      // keep the player away so it wants to leap
      if (e.alive && !e.perched && Math.hypot(p.pos.x - e.pos.x, p.pos.z - e.pos.z) < 5) { p.pos.x = e.pos.x + 7; p.pos.z = e.pos.z; p.gy = g.world.floorAt(p.pos.x, p.pos.z); }
      const hp = p.hp; g.step(1 / 60, 1 / 60);
      if (p.hp < hp) r.hpLoss += hp - p.hp; p.hp = p.maxHp;
      if (e.perched && !was) { r.hidden++; if (r.hitWhileUp === null) { const h0 = e.hp; e.receive({ dmg: 500, poise: 5, srcPos: p.pos.clone(), attacker: p }); r.hitWhileUp = Math.round(h0 - e.hp); } }
      if (!e.perched && was) r.landed++;
      was = !!e.perched;
    }
    return r;
  }
  return 'no gargoyle';
});
console.log('drop', JSON.stringify(drop));
for (const name of ['gargoyle', 'cranearm']) for (const pose of ['idle', 'attack']) {
  await page.evaluate(({ name, pose }) => {
    const g = game; g.loop = () => {}; g.audio.play = () => {}; if (!g.player) g.start('knight'); g.buildRun({ raid: 'r3a2' }, 5151, 1); const spot = g.enemies.find((x) => x.type === 'cranearm' && x.pos.x < 300).pos.clone();
    const p = g.player; p.hp = p.maxHp = 1e9;
    const who = g.enemies.find((x) => x.type === name && x.pos.x < 300);
    for (const e of [...g.enemies, ...g.bosses]) if (e !== who) { e.rig.root.visible = false; e.update = () => {}; }
    const X = spot.x, Z = spot.z, Y = g.world.floorAt(X, Z);
    who.yaw = 0; p.pos.set(X, 0, Z + 8); p.rig.root.visible = false; who.update = () => {};
    who.rig.root.position.set(X, Y, Z);
    who.sitting = false; who.setState('chase'); who.target = p;
    if (pose === 'attack') { const mv = name === 'cranearm' ? 'sweep' : 'scuttle'; who.startAttack(who.moves[mv]); for (let i = 0; i < 40; i++) { who.atk && (who.atk.t += 1 / 60); who.rig.update?.(1 / 60); } }
    for (let i = 0; i < 20; i++) g.step(1 / 60, 1 / 60);
    if (pose === 'idle') for (let i = 0; i < 30; i++) who.rig.apply({ armR: [-0.3, 0, -0.15], foreR: [-0.5, 0, 0], armL: [0.1, 0, 0.15], legL: [-0.1, 0, 0], legR: [0.1, 0, 0] }, 1 / 60, 30);
    who.rig.root.position.set(X, Y, Z); who.rig.root.rotation.y = 0;
    const s = who.rig.root.scale.y || 1, c = g.camera; g.camLock = true;
    c.position.set(X + 1.9 * s, Y + 1.6 * s, Z + 3.0 * s); c.lookAt(X, Y + 0.95 * s, Z);
    g.pixel.render(g.scene, c);
  }, { name, pose });
  await page.screenshot({ path: `${OUT}gantry-${name}-${pose}.png` });
}
await b.close();
console.log(errs.length ? 'ERRORS\n' + [...new Set(errs)].join('\n') : 'OK no errors');
