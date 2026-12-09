// Test the Crane shrine on the Gantries (r3a2): haul all 3 loads to the drop-zone, confirm the shrine breaks.
// Also takes a screenshot of the crane shrine. node scripts/gantry-shrine.mjs [url]
import { chromium } from 'playwright';
const OUT = new URL('../.herbie/shots/', import.meta.url).pathname;
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
await page.goto(process.argv[2] || 'http://localhost:5180/'); await page.waitForFunction(() => window.game?.audio && window.game?.world, null, { timeout: 30000 });

// Try seeds until we find a crane shrine
let found = false, result = null;
for (const seed of [4242, 5151, 7730, 9001]) {
  result = await page.evaluate((seed) => {
    const g = game; g.loop = () => {}; g.audio.play = () => {};
    try { g.start('knight'); g.buildRun({ raid: 'r3a2' }, seed, 1); } catch (err) { return { err: 'build failed: ' + err.message }; }
    const p = g.player; p.hp = p.maxHp = 1e9;
    const s = g.seals.list.find((x) => x.def.kind === 'crane'); if (!s) return { noCrane: true };
    const d = s.def, CR = d.crane;
    const out = { seed, at: [Math.round(d.x), Math.round(d.z)], loads: [] };
    const go = (x, z) => { p.pos.set(x, 0, z); p.gy = g.world.floorAt(x, z); p.setState('move'); g.lastGood = null; };
    const run = (n, fn) => { for (let i = 0; i < n; i++) { fn?.(i); g.step(1 / 60, 1 / 60); p.hp = p.maxHp; if (s.state === 'broken') return i; } return -1; };

    // Haul each load to completion
    for (let li = 0; li < CR.loads.length; li++) {
      const L = CR.loads[li];
      // teleport player next to load's current position every frame until this load is done
      let frames = 0;
      for (; frames < 60 * 40; frames++) {
        const lx = L.from.x + Math.sin(L.ang) * L.prog;
        const lz = L.from.z + Math.cos(L.ang) * L.prog;
        go(lx + 1.0, lz + 0.5);
        for (const e of g.enemies) if (e.alive && !e.T.still && e.distTo(p) < 6) e.die(true);
        g.step(1 / 60, 1 / 60); p.hp = p.maxHp;
        if (L.done) break;
      }
      out.loads.push({ len: +L.len.toFixed(1), done: L.done, frames });
      if (!L.done) return { ...out, err: 'load ' + li + ' not delivered in 40s' };
    }
    // step a few more frames for the shrine to break
    const bf = run(60 * 5, () => { for (const e of g.enemies) if (e.alive && !e.T.still && e.distTo(p) < 6) e.die(true); });
    out.broken = s.state === 'broken';
    out.frames = out.loads.reduce((a, l) => a + l.frames, 0) + (bf >= 0 ? bf : 0);
    return out;
  }, seed);
  if (result?.noCrane) continue;
  if (result?.err) { console.log('ERROR:', JSON.stringify(result)); process.exit(1); }
  found = true;
  break;
}

if (!found) { console.log('No crane shrine found in tested seeds'); process.exit(1); }
console.log(JSON.stringify(result, null, 1));
if (!result.broken) { console.log('FAIL: shrine not broken'); process.exit(1); }
console.log('OK: crane shrine works');

// Take a screenshot of the crane shrine (before breaking it, from a good angle)
await page.evaluate((seed) => {
  const g = game; g.loop = () => {}; g.audio.play = () => {};
  document.getElementById('hud').style.display = 'none';
  g.start('knight'); g.buildRun({ raid: 'r3a2' }, seed, 1);
  const s = g.seals.list.find((x) => x.def.kind === 'crane'); if (!s) return;
  const d = s.def;
  const p = g.player; p.hp = p.maxHp = 1e9;
  // camera above and to the side, looking down at the shrine and crane structures
  for (let i = 0; i < 10; i++) g.step(1 / 60, 1 / 60); p.rig.root.visible = false;
  const c = g.camera; g.camLock = true;
  // find the center of all crane loads for a good viewpoint
  const CR = d.crane;
  const cx = CR.loads.reduce((a, L) => a + L.from.x, 0) / 3;
  const cz = CR.loads.reduce((a, L) => a + L.from.z, 0) / 3;
  // (from behind the first load, along its rail and a little to the side, looking at the shrine)
  const L0 = CR.loads[0], y0 = g.world.floorAt(L0.from.x, L0.from.z);
  c.position.set(L0.from.x - Math.sin(L0.ang) * 4 + Math.cos(L0.ang) * 2.5, y0 + 3.6, L0.from.z - Math.cos(L0.ang) * 4 - Math.sin(L0.ang) * 2.5);
  c.lookAt(d.x, y0 + 1.2, d.z);
  g.pixel.render(g.scene, c);
}, result.seed);
await page.screenshot({ path: `${OUT}gantry-crane.png` });
console.log('Screenshot saved to .herbie/shots/gantry-crane.png');

if (errs.length) { console.log('ERRORS\n' + [...new Set(errs)].join('\n')); process.exit(1); }
console.log('OK no errors');
await b.close();