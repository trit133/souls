// Brother Armourer (the Foundry Nave's boss) close up in the Apse: bare at idle, raising his forge-hammer, and in all
// four of his forged plates. .herbie/shots/armourer-idle.png, armourer-attack.png, armourer-plated.png
// node scripts/look-armourer.mjs [url]
import { chromium } from 'playwright';
const OUT = new URL('../.herbie/shots/', import.meta.url).pathname;
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 900, height: 600 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto(process.argv[2] || 'http://localhost:5180/'); await page.waitForFunction(() => window.game?.audio && window.game?.world, null, { timeout: 30000 });
await page.evaluate(() => { document.getElementById('hud').style.display = 'none'; });
for (const pose of ['idle', 'attack', 'plated']) {
  const info = await page.evaluate((pose) => {
    const g = game; g.loop = () => {}; g.audio.play = () => {};
    g.start('knight'); g.buildRun({ raid: 'r3a3' }, 777, 1);
    const p = g.player; p.hp = p.maxHp = 1e9;
    const enc = g.encounters.find((e) => e.kind === 'mini' || e.kind === 'boss');
    const B = enc.boss; if (!B) return 'no boss';
    for (const e of g.enemies) if (!e.T.still && e.alive) e.die(true);
    p.pos.set(B.pos.x, 0, B.pos.z + 9); p.rig.root.visible = false;
    B.update = () => {}; B.yaw = 0;
    const Yb = g.world.floorAt(B.pos.x, B.pos.z);
    B.rig.root.position.set(B.pos.x, Yb, B.pos.z); B.rig.root.rotation.y = 0;
    if (pose === 'attack') { const mv = B.moves.hammer || Object.values(B.moves).find((m) => m.hits?.length); B.startAttack?.(mv); for (let i = 0; i < 40; i++) { B.atk && (B.atk.t += 1 / 60); B.rig.update?.(1 / 60); } }
    for (let i = 0; i < 20; i++) g.step(1 / 60, 1 / 60);
    // (after the steps: a boss with nobody in her arena resets, which would clear these)
    if (pose === 'plated') { B.plates = 4; B.rig.plateGroups.forEach((P) => { P.visible = true; }); }
    if (pose !== 'attack') for (let i = 0; i < 30; i++) B.rig.apply({ armR: [-0.3, 0, -0.15], foreR: [-0.5, 0, 0], armL: [0.1, 0, 0.15], legL: [-0.1, 0, 0], legR: [0.1, 0, 0] }, 1 / 60, 30);
    B.rig.root.position.set(B.pos.x, Yb, B.pos.z); B.rig.root.rotation.y = 0;
    const s = B.rig.root.scale.y || 1, c = g.camera; g.camLock = true;
    const far = 1; c.position.set(B.pos.x + 1.9 * s * far, Yb + 1.6 * s * far, B.pos.z + 3.0 * s * far); c.lookAt(B.pos.x, Yb + 0.95 * s, B.pos.z);
    // (a work-lamp for the close-up only)
    let PL = null; g.scene.traverse((o) => { if (!PL && o.isPointLight) PL = o.constructor; });
    const L = new PL(0xfff0e0, 7, 16, 1); L.position.set(B.pos.x + 3, Yb + 4, B.pos.z + 4); g.scene.add(L);
    g.pixel.render(g.scene, c); g.scene.remove(L);
    return B.cfg?.id || B.type;
  }, pose);
  await page.screenshot({ path: `${OUT}armourer-${pose}.png` });
  console.log(pose, info);
}
await b.close();
console.log(errs.length ? 'ERRORS\n' + [...new Set(errs)].join('\n') : 'OK no errors');
