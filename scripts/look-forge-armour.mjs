// The Forge Reaches' armour (forgearmory.js): each class in each of its two new sets, front and back, a close-up in the
// training ring. .herbie/shots/fa-<class>-<set>.png   node scripts/look-forge-armour.mjs [url]
import { chromium } from 'playwright';
const OUT = new URL('../.herbie/shots/', import.meta.url).pathname;
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 520, height: 600 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
await page.goto(process.argv[2] || 'http://localhost:5180/'); await page.waitForFunction(() => window.game?.audio && window.game?.world, null, { timeout: 30000 });
const SETS = {
  knight: { a: { helmet: 'anvilward', pauldronL: 'anvilward', pauldronR: 'anvilward', chest: 'anvilward', legs: 'anvilward' }, b: { helmet: 'marshal', pauldronL: 'marshal', pauldronR: 'marshal', chest: 'marshal', legs: 'marshal' } },
  rogue: { a: { cloak: 'smock', mask: 'gashood', shirt: 'trench', bandL: 'wire', bandR: 'wire' }, b: { cloak: 'gargoyle', mask: 'gargoyle', shirt: 'gargoyle', bandL: 'talons', bandR: 'talons' } },
  mage: { a: { shoulder: 'choir', shirt: 'choir', pants: 'choir' }, b: { shoulder: 'stormrod', shirt: 'storm', pants: 'storm' } },
};
for (const [kind, sets] of Object.entries(SETS)) for (const [set, fit] of Object.entries(sets)) for (const side of ['front', 'back']) {
  await page.evaluate(([kind, fit, side]) => {
    const g = game; g.loop = () => {}; g.audio.play = () => {}; g.training = true;
    g.equippedOutfit = () => Object.fromEntries(Object.entries(fit).map(([s, piece]) => [s, { piece }]));
    g.start(kind); g.buildRun(['training'], 1, 1);
    for (const el of document.body.children) if (el.tagName !== 'CANVAS') el.style.display = 'none';
    for (const e of g.enemiesAll()) e.rig.root.visible = false;
    const p = g.player; p.yaw = 0;
    for (let i = 0; i < 30; i++) g.step(1 / 60, 1 / 60);
    const X = p.pos.x, Z = p.pos.z, Y = p.gy || 0, c = g.camera, s = side === 'front' ? 1 : -1; g.camLock = true;
    c.position.set(X + 1.0 * s, Y + 1.7, Z + 2.6 * s); c.lookAt(X, Y + 1.05, Z);
    g.pixel.render(g.scene, c);
    delete g.equippedOutfit;
  }, [kind, fit, side]);
  await page.screenshot({ path: `${OUT}fa-${kind}-${set}-${side}.png` });
}
await b.close();
console.log(errs.length ? 'ERRORS\n' + [...new Set(errs)].join('\n') : 'OK no errors');
