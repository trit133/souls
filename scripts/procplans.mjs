// Plan views of the carved raid maps (mapgraph.js, carvedmaps.js), drawn straight from the layout: walkable ground
// light, the outside dark (blue-green where it's water), squares tan, the boss's buildings red, houses brown (ruins
// hatched), doors yellow. /tmp/look/plans-<area>.png   node scripts/procplans.mjs [url]
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';
mkdirSync('/tmp/look', { recursive: true });
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome' });
const page = await (await b.newContext({ viewport: { width: 1250, height: 850 } })).newPage();
await page.goto(process.argv[2] && process.argv[2] !== '-' ? process.argv[2] : 'http://localhost:5180/'); await page.waitForTimeout(800);
const AREAS = (process.argv[3] || 'ward,sump,spire,lantern,worm,glass').split(','), SALT = { ward: 0xa5f4, sump: 0x50b1, spire: 0x5711a, lantern: 0x1a7e4, worm: 0x3077a, glass: 0x61a55 };
for (const area of AREAS) {
  await page.evaluate(async ([area, salt]) => {
    const { carve } = await import('/src/mapgraph.js'), { RECIPE } = await import('/src/carvedmaps.js');
    document.body.innerHTML = ''; document.body.style.background = '#111';
    for (const seed of [11, 22, 33, 44, 55, 66]) {
      const L = carve(seed * 7 + salt, RECIPE[area]), S = 4, cv = document.createElement('canvas'); cv.width = cv.height = 96 * S; cv.style.margin = '6px';
      const c = cv.getContext('2d'), X = (v) => (v + 48) * S;
      for (let j = 0; j < 96; j++) for (let i = 0; i < 96; i++) {
        const k = j * 96 + i, x = i - 47.5, z = j - 47.5, d = L.dist[k];
        const core = L.core && ((x - L.core.x) / L.core.rx) ** 2 + ((z - L.core.z) / L.core.rz) ** 2 < 1.2, wet = !L.walk[k] && ((area === 'sump' || area === 'glass') && (L.shape === 'islands' ? d <= 10 : (L.shape === 'ring' || L.shape === 'lakering') && core) || area === 'lantern' && L.shape === 'descent' && core);
        c.fillStyle = L.walk[k] ? `hsl(40,8%,${Math.max(20, Math.min(85, 52 + (L.hgt ? L.hgt[k] : 0) * 3))}%)` : wet ? '#1e4a2a' : `hsl(25,15%,${Math.max(8, 22 - d)}%)`; c.fillRect(i * S, j * S, S, S);
      }
      for (const q of Object.values(L.squares)) { c.fillStyle = '#b09a6a'; c.fillRect(X(q.x0), X(q.z0), (q.x1 - q.x0) * S, (q.z1 - q.z0) * S); }
      for (const bd of L.buildings) {
        c.fillStyle = bd.house ? '#6a4a3a' : '#9a3a2a'; c.fillRect(X(bd.x0), X(bd.z0), (bd.x1 - bd.x0) * S, (bd.z1 - bd.z0) * S);
        if (bd.ruin) { c.save(); c.beginPath(); c.rect(X(bd.x0), X(bd.z0), (bd.x1 - bd.x0) * S, (bd.z1 - bd.z0) * S); c.clip(); c.strokeStyle = '#2a1a14'; for (let a = -60; a < 60; a += 2.2) { c.beginPath(); c.moveTo(X(bd.x0 + a), X(bd.z0)); c.lineTo(X(bd.x0 + a + 20), X(bd.z0 + 20)); c.stroke(); } c.restore(); }
        c.strokeStyle = '#000'; c.strokeRect(X(bd.x0), X(bd.z0), (bd.x1 - bd.x0) * S, (bd.z1 - bd.z0) * S);
        c.fillStyle = '#ffe080'; for (const d of bd.doors) { const al = d[0] === 'n' || d[0] === 's', a = al ? bd.x0 + (bd.x1 - bd.x0) * d[1] : bd.z0 + (bd.z1 - bd.z0) * d[1], ln = d[0] === 'n' ? bd.z0 : d[0] === 's' ? bd.z1 : d[0] === 'w' ? bd.x0 : bd.x1; if (al) c.fillRect(X(a) - 5, X(ln) - 2, 10, 4); else c.fillRect(X(ln) - 2, X(a) - 5, 4, 10); }
      }
      c.fillStyle = '#fff'; c.font = '15px monospace'; c.fillText(`${area} · ${L.shape} · ${L.buildings.filter((q) => q.house).length} houses`, 6, 18);
      document.body.append(cv);
    }
  }, [area, SALT[area]]);
  await page.screenshot({ path: `/tmp/look/plans-${area}.png` });
}
await b.close(); console.log('ok');
