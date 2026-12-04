// Skill tree prices (skilltree.js nodeCost, 2026-12-04): buying into the centre makes the outer rings dearer too, so
// an outer node always costs more than the next centre node; owning more outer nodes raises them; a refund gives
// back exactly what was paid. node scripts/treeprice.mjs
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext()).newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto('http://localhost:5180/'); await page.waitForTimeout(800);
const out = await page.evaluate(async () => {
  const S = await import('/src/skilltree.js'), g = game, U = g.treeUI;
  g.accounts.user = 'tester'; g.accounts.save = () => {}; g.accounts.data = { gold: 1e7, tree: {}, upgrades: {}, items: {} };
  U.open('knight'); const T = U.tree, d = g.accounts.data, gold0 = d.gold;
  const buyable = (f) => [...T.nodes.values()].filter((n) => f(n) && S.canTake(T, S.owned(d, 'knight'), n.id) && !n.soon && n.role !== 'evo');
  const res = { steps: [] };
  // into the centre, node by node; each time the cheapest outer node on offer anywhere must cost more than the next centre one
  for (let i = 0; i < 24; i++) {
    const c = buyable(S.inCentre)[0]; if (!c) break;
    U.buy(c.id); if (U.picking) { U.picking = null; }
    const have = S.owned(d, 'knight'), nextC = buyable(S.inCentre)[0], outs = [...T.nodes.values()].filter((n) => !S.inCentre(n) && n.role !== 'start' && n.role !== 'evo');
    const cheapestOuter = Math.min(...outs.map((n) => S.nodeCost(n, have, T)));
    if (nextC) res.steps.push([i + 1, S.nodeCost(nextC, have, T), cheapestOuter]);
  }
  res.outerAlwaysDearer = res.steps.every(([, c, o]) => o > c);
  // outer nodes get dearer as you own more of them
  const o1 = buyable((n) => !S.inCentre(n) && !n.notable && !n.keystone)[0], before = S.nodeCost(o1, S.owned(d, 'knight'), T);
  U.buy(o1.id); U.picking = null;
  const o2 = buyable((n) => !S.inCentre(n) && n.ring === o1.ring && !n.notable && !n.keystone)[0] || buyable((n) => !S.inCentre(n))[0];
  res.outerGrows = { first: before, next: o2 ? S.nodeCost(o2, S.owned(d, 'knight'), T) : null };
  // reset the lot: all the gold comes back
  U.resetting = true; for (const id of S.owned(d, 'knight')) if (id !== 'start') U.marked.add(id); U.confirmReset();
  res.refundExact = d.gold === gold0; res.goldDiff = d.gold - gold0; res.left = d.tree.knight.length;
  return res;
});
console.log(JSON.stringify(out)); console.log(errs.length ? errs : 'no errors'); await b.close();
