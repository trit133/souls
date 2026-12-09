// The Chain-Abbess (the Gantries' boss) close up in her arena: at idle, winding up her chain-whip, and broken free
// with a lift-pillar hauled up beside her. .herbie/shots/abbess-idle.png, abbess-attack.png, abbess-phase2.png   node scripts/look-abbess.mjs [url]
import { chromium } from 'playwright';
const OUT = new URL('../.herbie/shots/', import.meta.url).pathname;
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 900, height: 600 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto(process.argv[2] || 'http://localhost:5180/'); await page.waitForFunction(() => window.game?.audio && window.game?.world, null, { timeout: 30000 });
await page.evaluate(() => { document.getElementById('hud').style.display = 'none'; });
for (const pose of ['idle', 'attack', 'phase2']) {
  const info = await page.evaluate((pose) => {
    const g = game; g.loop = () => {}; g.audio.play = () => {};
    g.start('knight'); g.buildRun({ raid: 'r3a2' }, 777, 1);
    const p = g.player; p.hp = p.maxHp = 1e9;
    const enc = g.encounters.find((e) => e.kind === 'mini' || e.kind === 'boss');
    const B = enc.boss; if (!B) return 'no boss';
    for (const e of g.enemies) if (!e.T.still && e.alive) e.die(true);
    p.pos.set(B.pos.x, 0, B.pos.z + 9); p.rig.root.visible = false;
    B.update = () => {}; B.yaw = 0;
    const Yb = g.world.floorAt(B.pos.x, B.pos.z);
    B.rig.root.position.set(B.pos.x, Yb, B.pos.z); B.rig.root.rotation.y = 0;
    if (pose === 'attack') { const mv = B.moves.whip || Object.values(B.moves).find((m) => m.hits?.length); B.startAttack?.(mv); for (let i = 0; i < 40; i++) { B.atk && (B.atk.t += 1 / 60); B.rig.update?.(1 / 60); } }
    for (let i = 0; i < 20; i++) g.step(1 / 60, 1 / 60);
    // (after the steps: a boss with nobody in her arena resets, which would clear these)
    if (pose === 'phase2') {
      B.rig.bindings.visible = false;
      // (she always aims at you: stand where the pillar should come up, then step out of the shot)
      p.pos.set(B.pos.x - 2.2, 0, B.pos.z + 1.0); B.target = p;
      B.moves.shaftpull.onTime[0].fn(B, g); B.moves.shaftpull.onTime[1].fn(B, g);
      p.pos.set(B.pos.x, 0, B.pos.z + 9);
      for (let i = 0; i < 30; i++) B.cfg.tick(B, 1 / 60);
    }
    if (pose === 'idle') for (let i = 0; i < 30; i++) B.rig.apply({ armR: [-0.3, 0, -0.15], foreR: [-0.5, 0, 0], armL: [0.1, 0, 0.15], legL: [-0.1, 0, 0], legR: [0.1, 0, 0] }, 1 / 60, 30);
    B.rig.root.position.set(B.pos.x, Yb, B.pos.z); B.rig.root.rotation.y = 0;
    const s = B.rig.root.scale.y || 1, c = g.camera; g.camLock = true;
    const far = pose === 'phase2' ? 1.7 : 1; c.position.set(B.pos.x + 1.9 * s * far, Yb + 1.6 * s * far, B.pos.z + 3.0 * s * far); c.lookAt(B.pos.x, Yb + 0.95 * s, B.pos.z);
    g.pixel.render(g.scene, c);
    return B.cfg?.id || B.type;
  }, pose);
  await page.screenshot({ path: `${OUT}abbess-${pose}.png` });
  console.log(pose, info);
}
await b.close();
console.log(errs.length ? 'ERRORS\n' + [...new Set(errs)].join('\n') : 'OK no errors');
