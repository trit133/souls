// Plan views of the two new region 3 layout shapes: zigzag trench and crater field.
// Draws 6 seeds of each shape, checks they carve ok, and saves to /tmp/look/.
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';

mkdirSync('/tmp/look', { recursive: true });

const b = await chromium.launch({
  executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome'
});
const page = await (await b.newContext({ viewport: { width: 1250, height: 850 } })).newPage();
await page.goto('http://localhost:5180/');
await page.waitForTimeout(800);

// the ward recipe, but with one shape at a time and sink for zigzag
const BASE_RECIPE = {
  width: { road: 7.5, lane: 5, causeway: 4 },
  amp: 7,
  houses: [18, 26],
  houseSize: [7, 11],
  ruin: 0.5,
  bossKinds: [['works', 'works', 8, 18, 13], ['barracks', 'barracks', 5, 15, 12], ['chapel', 'chapel', 9, 18, 12]],
  squares: ['market', 'plaza', 'cemetery', 'garden'],
  houseKind: null
};

const SHAPES = ['zigzag', 'crater'];
const SEEDS = [11, 22, 33, 44, 55, 66];
let allOk = true;

for (const shape of SHAPES) {
  const recipe = {
    ...BASE_RECIPE,
    shapes: [shape],
    sink: shape === 'zigzag' ? { shapes: ['zigzag'], kinds: ['road'], depth: 2.4 } : undefined
  };

  await page.evaluate(async ([shape, recipe, seeds]) => {
    const { carve } = await import('/src/mapgraph.js');
    // set houseKind as a function inside the browser context
    recipe.houseKind = () => undefined;
    document.body.innerHTML = '';
    document.body.style.background = '#111';

    for (const seed of seeds) {
      const L = carve(seed * 7 + 0xa5f4, recipe);
      const S = 4, cv = document.createElement('canvas');
      cv.width = cv.height = 96 * S;
      cv.style.margin = '6px';

      const c = cv.getContext('2d'), X = (v) => (v + 48) * S;

      // draw the ground
      for (let j = 0; j < 96; j++) {
        for (let i = 0; i < 96; i++) {
          const k = j * 96 + i, x = i - 47.5, z = j - 47.5, d = L.dist[k];
          const core = L.core && ((x - L.core.x) / L.core.rx) ** 2 + ((z - L.core.z) / L.core.rz) ** 2 < 1.2;
          const wet = false; // no water for these shapes
          c.fillStyle = L.walk[k]
            ? `hsl(40,8%,${Math.max(20, Math.min(85, 52 + (L.hgt ? L.hgt[k] : 0) * 3))}%)`
            : wet
            ? '#1e4a2a'
            : `hsl(25,15%,${Math.max(8, 22 - d)}%)`;
          c.fillRect(i * S, j * S, S, S);
        }
      }

      // squares
      for (const q of Object.values(L.squares)) {
        c.fillStyle = '#b09a6a';
        c.fillRect(X(q.x0), X(q.z0), (q.x1 - q.x0) * S, (q.z1 - q.z0) * S);
      }

      // buildings
      for (const bd of L.buildings) {
        c.fillStyle = bd.house ? '#6a4a3a' : '#9a3a2a';
        c.fillRect(X(bd.x0), X(bd.z0), (bd.x1 - bd.x0) * S, (bd.z1 - bd.z0) * S);
        if (bd.ruin) {
          c.save();
          c.beginPath();
          c.rect(X(bd.x0), X(bd.z0), (bd.x1 - bd.x0) * S, (bd.z1 - bd.z0) * S);
          c.clip();
          c.strokeStyle = '#2a1a14';
          for (let a = -60; a < 60; a += 2.2) {
            c.beginPath();
            c.moveTo(X(bd.x0 + a), X(bd.z0));
            c.lineTo(X(bd.x0 + a + 20), X(bd.z0 + 20));
            c.stroke();
          }
          c.restore();
        }
        c.strokeStyle = '#000';
        c.strokeRect(X(bd.x0), X(bd.z0), (bd.x1 - bd.x0) * S, (bd.z1 - bd.z0) * S);
        c.fillStyle = '#ffe080';
        for (const d of bd.doors) {
          const al = d[0] === 'n' || d[0] === 's',
            a = al ? bd.x0 + (bd.x1 - bd.x0) * d[1] : bd.z0 + (bd.z1 - bd.z0) * d[1],
            ln = d[0] === 'n' ? bd.z0 : d[0] === 's' ? bd.z1 : d[0] === 'w' ? bd.x0 : bd.x1;
          if (al) c.fillRect(X(a) - 5, X(ln) - 2, 10, 4);
          else c.fillRect(X(ln) - 2, X(a) - 5, 4, 10);
        }
      }

      // label
      c.fillStyle = '#fff';
      c.font = '15px monospace';
      const houseCount = L.buildings.filter((q) => q.house).length;
      c.fillText(`${shape} · seed ${seed} · ${houseCount} houses`, 6, 18);

      document.body.append(cv);

      // check if all nodes are reachable
      const reachable = L.nodes.every((p) => {
        const i = Math.floor(p.x + 48), j = Math.floor(p.z + 48);
        return i >= 0 && i < 96 && j >= 0 && j < 96 && L.walk[j * 96 + i];
      });

      console.log(`${shape} seed ${seed}: ok=${L.ok}, shape=${L.shape}, houses=${houseCount}, all_reachable=${reachable}`);

      if (!L.ok || !reachable) {
        allOk = false;
      }
    }
  }, [shape, recipe, SEEDS]);

  await page.screenshot({ path: `/home/h-e-r-b-i-e/hermes-claude-projects/souls/r3-${shape}.png` });
}

await b.close();

if (!allOk) {
  console.error('FAIL: some seeds did not carve ok or had unreachable nodes');
  process.exit(1);
}

console.log('ok');