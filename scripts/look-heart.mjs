// The Heart (regions.js r3f, heart.js): up the Anvil's spine (the landing, between the vertebrae, the Gem Door), then
// the engine-heart's deck with Saint Ferrum, and Ferrum close up with his iron hammer and with his hammer of light.
// .herbie/shots/heart-*.png   node scripts/look-heart.mjs [url]
import { chromium } from 'playwright';
const OUT = new URL('../.herbie/shots/', import.meta.url).pathname;
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto(process.argv[2] || 'http://localhost:5180/'); await page.waitForFunction(() => window.game?.audio && window.game?.world, null, { timeout: 30000 });
await page.evaluate(() => {
  const g = game; g.loop = () => {}; g.audio.play = () => {};
  g.start('knight'); g.buildRun({ raid: 'r3f' }, 777, 1);
  for (const el of document.body.children) if (el.tagName !== 'CANVAS') el.style.display = 'none';
  g.player.hp = g.player.maxHp = 1e9;
  for (const e of g.enemies) if (!e.T.still) e.update = () => {};
});
const shot = async (name, fn, arg) => { await page.evaluate(fn, arg); await page.screenshot({ path: `${OUT}heart-${name}.png` }); };
// walking up the spine (the camera behind you as in play)
for (const [name, d] of [['landing', 8], ['vertebrae', 28], ['door', 64]]) await shot(name, (d) => {
  const g = game, p = g.player; p.pos.set(0, 0, -d); p.gy = g.world.floorAt(0, -d); p.yaw = Math.PI; g.lastGood = null; p.setState('move');
  g.camLock = false; for (let i = 0; i < 60; i++) g.step(1 / 60, 1 / 60); g.pixel.render(g.scene, g.camera);
}, d);
// the deck and Ferrum from its edge, high
await shot('deck', () => {
  const g = game, enc = g.encounters.find((e) => e.kind === 'boss'), A = enc.arena, B = enc.boss, c = g.camera;
  B.update = () => {}; B.rig.root.visible = true;
  for (let i = 0; i < 10; i++) g.step(1 / 60, 1 / 60);
  g.camLock = true; c.position.set(A.x + 4, 13, A.z - A.r - 2 + 30); c.lookAt(A.x, 1, A.z);
  g.pixel.render(g.scene, c);
});
for (const pose of ['iron', 'light']) await shot('ferrum-' + pose, (pose) => {
  const g = game, enc = g.encounters.find((e) => e.kind === 'boss'), B = enc.boss, c = g.camera, Y = g.world.floorAt(B.pos.x, B.pos.z);
  B.update = () => {}; B.yaw = 0; B.rig.root.rotation.y = 0;
  B.rig.lightHammer.visible = pose === 'light'; B.rig.ironHammer.visible = pose !== 'light';
  for (let i = 0; i < 30; i++) B.rig.apply({ armR: [-0.3, 0, -0.15], foreR: [-0.5, 0, 0], armL: [0.1, 0, 0.15], legL: [-0.1, 0, 0], legR: [0.1, 0, 0] }, 1 / 60, 30);
  const s = B.rig.root.scale.y || 1; g.camLock = true;
  c.position.set(B.pos.x + 1.9 * s, Y + 1.6 * s, B.pos.z + 3.0 * s); c.lookAt(B.pos.x, Y + 0.95 * s, B.pos.z);
  g.pixel.render(g.scene, c);
}, pose);
// mid-lurch in the First Step: the view leaning the way the deck throws you
await shot('lurch', () => {
  const g = game, enc = g.encounters.find((e) => e.kind === 'boss'), B = enc.boss, p = g.player, A = enc.arena;
  for (const el of document.body.children) if (el.tagName !== 'CANVAS') el.style.display = 'none';
  p.pos.set(A.x - 4, 0, A.z + 8); p.gy = g.world.floorAt(p.pos.x, p.pos.z); p.yaw = Math.PI; p.setState('move'); g.camLock = false;
  B.phase2 = B.phase3 = true; B.lurch = { t: 0.2, dx: 1, dz: 0, push: 0 }; B.lurchT = 99;
  for (let i = 0; i < 40; i++) { B.cfg.tick(B, 1 / 60); g.step(1 / 60, 1 / 60); }
  g.pixel.render(g.scene, g.camera);
});
await b.close();
console.log(errs.length ? 'ERRORS\n' + [...new Set(errs)].join('\n') : 'OK no errors');
