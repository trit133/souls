// Test wind gusts on Gantries (r3a2): gusts push the player; no wind on r1a3.
// node scripts/r3-wind.mjs [url]
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
await page.goto(process.argv[2] || 'http://localhost:5180/'); await page.waitForFunction(() => window.game?.audio && window.game?.world, null, { timeout: 30000 });

// --- Test 1: r3a2 (Gantries) — expect ≥2 gusts, push 2-7 m ---
const r3 = await page.evaluate(() => {
  const g = game; g.loop = () => {}; g.audio.play = () => {};
  try { g.start('knight'); g.buildRun({ raid: 'r3a2' }, 4242, 1); } catch (err) { return { err: 'build failed: ' + err.message }; }
  const p = g.player; p.hp = p.maxHp = 1e9;
  // find an open spot
  const w = g.world;
  let px = 0, pz = 0;
  for (let attempt = 0; attempt < 200; attempt++) {
    const x = (Math.random() - 0.5) * 40, z = (Math.random() - 0.5) * 40;
    if (w.floorAt(x, z) > 0) { px = x; pz = z; break; }
  }
  p.pos.set(px, w.floorAt(px, pz), pz); p.gy = w.floorAt(px, pz); p.setState('move'); g.lastGood = null;

  const positions = [];
  let prevGusts = 0, maxPush = 0, gustStart = null;
  for (let i = 0; i < 60 * 45; i++) { // 45 seconds
    // kill nearby enemies
    for (const e of g.enemies) if (e.alive && !e.T.still && e.distTo(p) < 12) e.die(true);
    g.step(1 / 60, 1 / 60);
    p.hp = p.maxHp;
    const gusts = g.world.dungeon?.gusts || 0;
    const pos = { x: p.pos.x, z: p.pos.z };
    positions.push(pos);
    if (gusts > prevGusts) {
      // new gust started
      if (gustStart) {
        const dist = Math.hypot(pos.x - gustStart.x, pos.z - gustStart.z);
        if (dist > maxPush) maxPush = dist;
      }
      gustStart = pos;
      prevGusts = gusts;
    }
  }
  // final gust measurement
  if (gustStart && positions.length > 0) {
    const last = positions[positions.length - 1];
    const dist = Math.hypot(last.x - gustStart.x, last.z - gustStart.z);
    if (dist > maxPush) maxPush = dist;
  }
  const totalGusts = g.world.dungeon?.gusts || 0;
  return { totalGusts, maxPush: +maxPush.toFixed(2), seed: 4242 };
});

if (r3.err) { console.log('ERROR:', JSON.stringify(r3)); process.exit(1); }
console.log('r3a2:', JSON.stringify(r3));
if (r3.totalGusts < 2) { console.log('FAIL: expected ≥2 gusts, got', r3.totalGusts); process.exit(1); }
if (r3.maxPush < 2 || r3.maxPush > 7) { console.log('FAIL: push', r3.maxPush, 'm not in 2-7 range'); process.exit(1); }
console.log('OK: r3a2 wind gusts work');

// --- Test 2: r1a3 — no wind, player must not move ---
const r1 = await page.evaluate(() => {
  const g = game; g.loop = () => {}; g.audio.play = () => {};
  try { g.start('knight'); g.buildRun({ raid: 'r1a3' }, 4242, 1); } catch (err) { return { err: 'build failed: ' + err.message }; }
  const p = g.player; p.hp = p.maxHp = 1e9;
  const w = g.world;
  let px = 0, pz = 0;
  for (let attempt = 0; attempt < 200; attempt++) {
    const x = (Math.random() - 0.5) * 40, z = (Math.random() - 0.5) * 40;
    if (w.floorAt(x, z) > 0) { px = x; pz = z; break; }
  }
  p.pos.set(px, w.floorAt(px, pz), pz); p.gy = w.floorAt(px, pz); p.setState('move'); g.lastGood = null;
  const startX = p.pos.x, startZ = p.pos.z;
  for (let i = 0; i < 60 * 10; i++) { // 10 seconds
    for (const e of g.enemies) if (e.alive && !e.T.still && e.distTo(p) < 12) e.die(true);
    g.step(1 / 60, 1 / 60);
    p.hp = p.maxHp;
  }
  const dx = Math.abs(p.pos.x - startX), dz = Math.abs(p.pos.z - startZ);
  return { movedX: +dx.toFixed(4), movedZ: +dz.toFixed(4) };
});

if (r1.err) { console.log('ERROR:', JSON.stringify(r1)); process.exit(1); }
console.log('r1a3:', JSON.stringify(r1));
if (r1.movedX > 0.01 || r1.movedZ > 0.01) { console.log('FAIL: player moved on r1a3 (no wind there)'); process.exit(1); }
console.log('OK: no wind on r1a3');

if (errs.length) { console.log('ERRORS\n' + [...new Set(errs)].join('\n')); process.exit(1); }
console.log('OK no page errors');
await b.close();