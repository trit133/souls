// Plan views of the generated raid maps (procgen.js), drawn straight from the layout: ground height in grey (lighter
// is higher), lakes green, trench floors dark, squares tan, buildings red-brown (ruins hatched), tunnels black, the
// ways up yellow. /tmp/look/plans-<area>.png   node scripts/procplans.mjs [url]
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';
mkdirSync('/tmp/look', { recursive: true });
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome' });
const page = await (await b.newContext({ viewport: { width: 1240, height: 420 } })).newPage();
await page.goto(process.argv[2] || 'http://localhost:5180/'); await page.waitForTimeout(600);
for (const area of ['ashfall', 'sump']) {
  await page.evaluate(async (area) => {
    const G = await import('/src/procgen.js');
    document.body.innerHTML = ''; document.body.style.background = '#111';
    for (const seed of [101, 202, 303]) {
      const g = area === 'ashfall' ? G.genAshfall(seed) : G.genSump(seed), S = 4, cv = document.createElement('canvas'); cv.width = cv.height = 405; cv.style.margin = '4px';
      const c = cv.getContext('2d'), X = (x) => (x + 50) * S, rect = (q, col) => { c.fillStyle = col; c.fillRect(X(q.x0), X(q.z0), (q.x1 - q.x0) * S, (q.z1 - q.z0) * S); };
      c.fillStyle = '#555'; c.fillRect(0, 0, 400, 400);
      if (g.tiers) for (const t of g.tiers) rect({ x0: -47, x1: 47, z0: Math.max(-47, t.z0), z1: Math.min(47, t.z1) }, `hsl(30,6%,${30 + t.h * 6}%)`);
      if (g.hills) for (let i = 0; i < 100; i++) for (let j = 0; j < 100; j++) { let h = 0; const x = i - 50, z = j - 50; for (const p of [...g.hills, ...g.lakes]) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r) h += p.h * 0.5 * (1 + Math.cos(Math.PI * d / p.r)); } c.fillStyle = `hsl(90,10%,${32 + h * 7}%)`; c.fillRect(i * S, j * S, S, S); }
      if (g.lakes) for (const l of g.lakes) { c.fillStyle = '#3a9a3a'; c.beginPath(); c.arc(X(l.x), X(l.z), l.r * 0.6 * S, 0, 7); c.fill(); }
      if (g.trenches) for (const t of g.trenches) { for (const q of t.runs) rect(q, '#222'); for (const q of t.ramps) rect(q, '#3a3a3a'); }
      for (const q of Object.values(g.plan.squareAt)) rect({ x0: q[0], x1: q[1], z0: q[2], z1: q[3] }, '#9a8a6a');
      if (g.links) for (const l of g.links) rect(l, '#e8c040');
      for (const bd of g.plan.buildings) {
        rect(bd, bd.kind === 'tunnel' ? '#000' : bd.kind === 'yard' ? '#5a6a4a' : ['works', 'barracks', 'chapel', 'station', 'pumphall', 'sluice'].includes(bd.kind) ? '#8a3a2a' : '#6a4a3a');
        if (bd.ruin) { c.strokeStyle = '#222'; for (let k = -40; k < 40; k += 2) { c.beginPath(); c.moveTo(X(bd.x0 + k), X(bd.z0)); c.lineTo(X(bd.x0 + k + (bd.z1 - bd.z0)), X(bd.z1)); c.save(); c.rect(X(bd.x0), X(bd.z0), (bd.x1 - bd.x0) * S, (bd.z1 - bd.z0) * S); c.clip(); c.stroke(); c.restore(); } }
        c.strokeStyle = '#000'; c.strokeRect(X(bd.x0), X(bd.z0), (bd.x1 - bd.x0) * S, (bd.z1 - bd.z0) * S);
        c.fillStyle = '#ffe080'; for (const d of bd.doors) { const al = d[0] === 'n' || d[0] === 's', a = al ? bd.x0 + (bd.x1 - bd.x0) * d[1] : bd.z0 + (bd.z1 - bd.z0) * d[1], ln = d[0] === 'n' ? bd.z0 : d[0] === 's' ? bd.z1 : d[0] === 'w' ? bd.x0 : bd.x1; if (al) c.fillRect(X(a) - 4, X(ln) - 2, 8, 4); else c.fillRect(X(ln) - 2, X(a) - 4, 4, 8); }
      }
      c.fillStyle = '#fff'; c.font = '14px monospace'; c.fillText(`${area} seed ${seed}`, 6, 16);
      document.body.append(cv);
    }
  }, area);
  await page.screenshot({ path: `/tmp/look/plans-${area}.png` });
}
await b.close(); console.log('ok');
