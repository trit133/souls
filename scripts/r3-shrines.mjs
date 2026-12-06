// Test the barrage shrine on the Vigil Line (r3a1): find a seed with one, light all 3 flare posts, fire the volley,
// and confirm the shrine breaks. node scripts/r3-shrines.mjs [url]
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
await page.goto(process.argv[2] || 'http://localhost:5180/'); await page.waitForFunction(() => window.game?.audio && window.game?.world, null, { timeout: 30000 });

let found = false, result = null;
for (let seed = 1; seed <= 20 && !found; seed++) {
  result = await page.evaluate((seed) => {
    const g = game; g.loop = () => {}; g.audio.play = () => {};
    try { g.start('knight'); g.buildRun({ raid: 'r3a1' }, seed, 1); } catch (err) { return { err: 'build failed: ' + err.message }; }
    const p = g.player; p.hp = p.maxHp = 1e9;
    const s = g.seals.list.find((x) => x.def.kind === 'barrage'); if (!s) return { noBarrage: true };
    const d = s.def, out = { seed, at: [Math.round(d.x), Math.round(d.z)], postFrames: [] };
    const go = (x, z) => { p.pos.set(x, 0, z); p.gy = g.world.floorAt(x, z); p.setState('move'); g.lastGood = null; };
    const run = (n, fn, until = () => s.state === 'broken') => { for (let i = 0; i < n; i++) { fn?.(i); g.step(1 / 60, 1 / 60); p.hp = p.maxHp; if (until()) return i; } return -1; };
    // light each post in turn
    for (const post of d.posts) {
      go(post.x, post.z);
      const f = run(60 * 10, () => { for (const e of g.enemies) if (e.alive && !e.T.still && e.distTo(p) < 8) e.die(true); }, () => post.done); // (until this post is lit)
      out.postFrames.push(f);
      if (f < 0) return { ...out, err: 'post not lit in 10s' };
    }
    // step until broken (volley fires after 2.5s)
    const bf = run(60 * 30, () => { for (const e of g.enemies) if (e.alive && !e.T.still && e.distTo(p) < 8) e.die(true); });
    out.volleyFrames = bf;
    out.broken = s.state === 'broken';
    out.targets = (s.targets || []).length;
    return out;
  }, seed);
  if (result?.noBarrage) continue;
  if (result?.err) { console.log('ERROR:', JSON.stringify(result)); process.exit(1); }
  found = true;
}

if (!found) { console.log('No barrage shrine found in 20 seeds'); process.exit(1); }
console.log(JSON.stringify(result, null, 1));
if (!result.broken) { console.log('FAIL: shrine not broken'); process.exit(1); }
if (result.volleyFrames < 0) { console.log('FAIL: volley did not fire'); process.exit(1); }
console.log('OK: barrage shrine works');
if (errs.length) { console.log('ERRORS\n' + [...new Set(errs)].join('\n')); process.exit(1); }
console.log('OK no errors');
await b.close();