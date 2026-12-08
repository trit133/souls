// The Foundry Nave's four enemies close up at idle and mid-attack. .herbie/shots/nave-<name>-<pose>.png
// node scripts/look-nave-foes.mjs
import { chromium } from 'playwright';
const OUT = '/home/h-e-r-b-i-e/hermes-claude-projects/souls/.herbie/shots/';
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 900, height: 600 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto('http://localhost:5180/'); await page.waitForFunction(() => window.game?.audio && window.game?.world, null, { timeout: 30000 });
await page.evaluate(() => { document.getElementById('hud').style.display = 'none'; });
for (const name of ['choir', 'cast', 'cantor', 'pressguard']) for (const pose of ['idle', 'attack']) {
  await page.evaluate(({ name, pose }) => {
    const g = game; g.loop = () => {}; g.audio.play = () => {}; if (!g.player) g.start('knight'); g.buildRun({ raid: 'r3a3' }, 5151, 1); const spot = { x: 0, z: 34 }; // (by the gate: open floor)
    const p = g.player; p.hp = p.maxHp = 1e9;
    const who = g.enemies.find((x) => x.type === name && x.pos.x < 300);
    for (const e of [...g.enemies, ...g.bosses]) if (e !== who) { e.rig.root.visible = false; e.update = () => {}; }
    const X = spot.x, Z = spot.z, Y = g.world.floorAt(X, Z);
    who.yaw = 0; p.pos.set(X, 0, Z + 8); p.rig.root.visible = false; who.update = () => {};
    who.pos.set(X, Y, Z); who.rig.root.position.set(X, Y, Z);
    who.sitting = false; who.setState('chase'); who.target = p;
    if (pose === 'attack') { const mv = { choir: 'thrust', cast: 'lob', cantor: 'censer', pressguard: 'press' }[name]; who.startAttack(who.moves[mv]); for (let i = 0; i < 40; i++) { who.atk && (who.atk.t += 1 / 60); who.rig.update?.(1 / 60); } }
    for (let i = 0; i < 20; i++) g.step(1 / 60, 1 / 60);
    if (pose === 'idle') for (let i = 0; i < 30; i++) who.rig.apply({ armR: [-0.3, 0, -0.15], foreR: [-0.5, 0, 0], armL: [0.1, 0, 0.15], legL: [-0.1, 0, 0], legR: [0.1, 0, 0] }, 1 / 60, 30);
    who.rig.root.position.set(X, Y, Z); who.rig.root.rotation.y = 0;
    const s = who.rig.root.scale.y || 1, c = g.camera; g.camLock = true;
    c.position.set(X + 1.9 * s, Y + 1.6 * s, Z + 3.0 * s); c.lookAt(X, Y + 0.95 * s, Z);
    // (a work-lamp for the close-up only: the Nave is the darkest area)
    let PL = null; g.scene.traverse((o) => { if (!PL && o.isPointLight) PL = o.constructor; });
    const L = new PL(0xfff0e0, 6, 14, 1); L.position.set(X + 2, Y + 3, Z + 3); g.scene.add(L);
    g.pixel.render(g.scene, c); g.scene.remove(L);
  }, { name, pose });
  await page.screenshot({ path: `${OUT}nave-${name}-${pose}.png` });
}
await b.close();
console.log(errs.length ? 'ERRORS\n' + [...new Set(errs)].join('\n') : 'OK no errors');
