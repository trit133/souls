// Raid maps laid out fresh every raid from the raid's seed (2026-12-05: the areas used to be one hand-laid plan
// each, the same every time). Each area has its own recipe (procmaps.js builds what these lay out):
//   Ashfall Ward  - a dense burned town on two or three tiers climbing north: packed houses, nearly half of them
//                   broken (roofless, walls caved in), narrow streets between, a market, a chapel plaza, a cemetery
//                   and an overgrown garden as its squares; the Manufactorum, the Barracks and the Chapel somewhere
//                   different each time; stairs, ramps and pulled-up ladders between the tiers.
//   The Sump Lines - rolling hills and mounds, green toxic lakes in the hollows (harmless: no damage, no slow),
//                   clusters of roofless ruined houses, and drainage trenches cut below ground, a stretch of each
//                   roofed over into a tunnel; the station, the pump hall and the sluice as its boss sites.
// A layout is data only (rects, heights, props), connected by construction: every building keeps a street's width
// (4 m) from every other and from a tier's edge, the tiers are joined by stairs and ramps, a trench never reaches
// the map's edge and has a ramp at each end, hills and lakes keep off everything else. scripts/procmaps.mjs builds
// many seeds and checks every door, square and shrine can be walked to.
// (its own stream, mulberry32: the world's LCG is too regular in its low bits for this many draws)
const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

const M0 = -46, M1 = 46; // what can be built on (the rim stands beyond)
const ov = (a, b, m = 0) => a.x0 - m < b.x1 && b.x0 - m < a.x1 && a.z0 - m < b.z1 && b.z0 - m < a.z1;
const R = (x0, x1, z0, z1, o = {}) => ({ x0, x1, z0, z1, ...o });
const inMap = (q, m = 0) => q.x0 >= M0 + m && q.x1 <= M1 - m && q.z0 >= M0 + m && q.z1 <= M1 - m;
const cen = (q) => ({ x: (q.x0 + q.x1) / 2, z: (q.z0 + q.z1) / 2 });

// a doorway never opens onto a building's dividing wall (the room behind it would be shut off): any door on a side
// the wall meets is moved at least 2.4 m along from it; where there's no room for that, the dividing wall goes
function clearDoors(b) {
  const P = b.part; if (!P) return b;
  for (const d of b.doors) {
    const across = P.axis === 'z' ? d[0] === 'n' || d[0] === 's' : d[0] === 'w' || d[0] === 'e';
    if (!across) continue;
    const a0 = P.axis === 'z' ? b.x0 : b.z0, a1 = P.axis === 'z' ? b.x1 : b.z1, len = a1 - a0, at = a0 + len * d[1];
    if (Math.abs(at - P.at) >= 2.4) continue;
    const left = P.at - 2.4 - a0, right = a1 - (P.at + 2.4);
    if (Math.max(left, right) < 1.6) { delete b.part; return b; }
    const x = left > right ? P.at - 2.4 - Math.min(1.5, (left - 1.6) / 2) : P.at + 2.4 + Math.min(1.5, (right - 1.6) / 2);
    d[1] = +((x - a0) / len).toFixed(3);
  }
  return b;
}

class Lay {
  constructor(seed) { this.r = rng(seed >>> 0); this.res = []; }
  rand(a, b) { return a + this.r() * (b - a); }
  int(a, b) { return Math.floor(this.rand(a, b + 1)); }
  pick(list) { return list[Math.floor(this.r() * list.length)]; }
  chance(p) { return this.r() < p; }
  free(q, m = 0, also = [], soft = false) { return inMap(q) && !this.res.some((p) => !(soft && p.soft) && ov(q, p, m)) && !also.some((p) => ov(q, p, m)); }
  take(q) { this.res.push(q); return q; }
  // a rect w x d whose centre falls inside `area` and that's free with margin m (tries n times)
  place(w, d, area, m, n = 60, also = []) {
    for (let t = 0; t < n; t++) {
      const cx = this.rand(area.x0 + w / 2, area.x1 - w / 2), cz = this.rand(area.z0 + d / 2, area.z1 - d / 2);
      const q = R(Math.round(cx - w / 2), Math.round(cx - w / 2) + Math.round(w), Math.round(cz - d / 2), Math.round(cz - d / 2) + Math.round(d));
      if (this.free(q, m, also)) return q;
    }
    return null;
  }
  // doorways: on sides whose ground outside stays in the map; n of them, each a little off the middle
  doors(q, n, wd) {
    const sides = ['n', 's', 'e', 'w'].filter((s) => (s === 'n' ? q.z0 - 3 > M0 : s === 's' ? q.z1 + 3 < M1 : s === 'w' ? q.x0 - 3 > M0 : q.x1 + 3 < M1));
    const out = [];
    for (const s of this.shuffle(sides).slice(0, Math.max(1, n))) out.push(wd ? [s, +this.rand(0.3, 0.7).toFixed(2), wd] : [s, +this.rand(0.3, 0.7).toFixed(2)]);
    return out;
  }
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  // a spot in the open (not on anything reserved, not on `also`), at least m from all of it
  spot(area, m = 1.5, also = []) {
    for (let t = 0; t < 30; t++) {
      const x = this.rand(area.x0, area.x1), z = this.rand(area.z0, area.z1), q = R(x - 0.5, x + 0.5, z - 0.5, z + 0.5);
      if (this.free(q, m, also, true)) return { x: +x.toFixed(2), z: +z.toFixed(2) };
    }
    return null;
  }
}

// ======================= ASHFALL WARD =======================
// A town of blocks: each tier its own street grid (streets 4.4 m, some 6.6 m to carry a stair or ramp up to the
// tier above, with a walk either side of it), every block a square, a boss's building, or a row of houses back to back, each house's door on a
// street. A strip along each tier's lip is kept open (the parapet's walk), and the lower tier has a street along it.
const SW = 4.4, SWW = 7.4, LIP = 2.6; // (a stair down a wide street leaves a walk 1.1 m wide either side of it)
function ashfallOnce(seed) {
  const L = new Lay(seed), r = () => L.r();
  const three = L.chance(0.6);
  const bounds = three ? [Math.round(L.rand(-22, -14)), Math.round(L.rand(6, 14))] : [Math.round(L.rand(-10, 4))];
  const hs = three ? [+(L.rand(4, 5)).toFixed(1), +(L.rand(2, 2.6)).toFixed(1), 0] : [+(L.rand(2.4, 3.6)).toFixed(1), 0];
  const zs = [-53, ...bounds, 53];
  const tiers = hs.map((h, i) => ({ z0: zs[i], z1: zs[i + 1], h, look: i === 0 ? 'brick' : 'stone', ivy: 0.3 + r() * 0.2 }));
  const last = tiers.length - 1;
  const streets = [], blocks = [], links = [], ladders = [];
  const street = (q, alongX) => { streets.push({ ...q, alongX }); L.take({ ...q, street: true }); };
  tiers.forEach((t, i) => {
    const zA = i === 0 ? M0 : bounds[i - 1] + SW, zB = i === last ? M1 : bounds[i] - LIP;
    if (i > 0) street(R(-53, 53, bounds[i - 1], bounds[i - 1] + SW), true); // (along the tier's back, under the lip above)
    // its rows: split by streets across it into rows 10-20 m deep
    const rows = [];
    let z = zA;
    while (zB - z > 0.5) {
      const left = zB - z;
      if (left < 26) { rows.push([z, zB]); break; }
      const d = Math.round(L.rand(11, Math.min(20, left - 14)));
      rows.push([z, z + d]); street(R(M0, M1, z + d, z + d + SW), true); z = z + d + SW;
    }
    // its columns: blocks 13-24 m wide between streets; the bottom tier keeps a street up the middle from the gate;
    // the streets that carry the way up to the tier above are wide
    const wideWant = i < last ? L.int(2, 3) : 0, cols = [];
    const lay = (x0, x1) => {
      let x = x0;
      while (x1 - x > 0.5) {
        const left = x1 - x;
        if (left < 30) { cols.push([x, x1]); break; }
        const wdt = Math.round(L.rand(13, Math.min(24, left - 17)));
        cols.push([x, x + wdt]); x += wdt;
        const s = L.chance(0.55) ? SWW : SW; cols.push({ st: [x, x + s] }); x += s;
      }
    };
    if (i === last) { lay(M0, -3.3); cols.push({ st: [-3.3, 3.3], gate: true }); lay(3.3, M1); } else lay(M0, M1);
    for (const c of cols) if (c.st) street(R(c.st[0], c.st[1], zA, zB + (i < last ? LIP : 0)), false);
    // the ways down from this tier to the next: stairs or ramps down the wide streets, a ladder down a narrow one
    if (i < last) {
      const hHi = hs[i], hLo = hs[i + 1], wide = L.shuffle(cols.filter((c) => c.st && c.st[1] - c.st[0] > 6)), narrow = L.shuffle(cols.filter((c) => c.st && c.st[1] - c.st[0] < 6));
      for (const c of wide.slice(0, Math.max(1, wideWant))) {
        const ramp = L.chance(0.35), len = ramp ? Math.round((hHi - hLo) * 3.4) : Math.max(4, Math.round((hHi - hLo) * 2.2));
        links.push({ t: ramp ? 'slope' : 'stairs', x0: +(c.st[0] + 1.1).toFixed(1), x1: +(c.st[1] - 1.1).toFixed(1), z0: bounds[i] - len, z1: bounds[i], hHi, hLo });
      }
      if (!wide.length) { // (no wide street: a narrower stair down the narrow one nearest the middle)
        const c = narrow.sort((a, b) => Math.abs(a.st[0]) - Math.abs(b.st[0]))[0];
        if (c) { const len = Math.max(4, Math.round((hHi - hLo) * 2.2)); links.push({ t: 'stairs', x0: c.st[0] + 1.1, x1: c.st[1] - 1.1, z0: bounds[i] - len, z1: bounds[i], hHi, hLo }); narrow.splice(narrow.indexOf(c), 1); }
      }
      for (const c of narrow.slice(0, L.int(1, 2))) ladders.push({ x: +((c.st[0] + c.st[1]) / 2).toFixed(2), z: +(bounds[i] + 0.45).toFixed(2), h0: hLo, h1: hHi });
    }
    for (const [z0, z1] of rows) for (const c of cols) if (!c.st) blocks.push({ ...R(c[0], c[1], z0, z1), tier: i, rimN: z0 <= M0 + 0.5, rimS: z1 >= M1 - 0.5, rimW: c[0] <= M0 + 0.5, rimE: c[1] >= M1 - 0.5 });
  });
  // a stair or ramp can't climb into the rows (they end at the lip): the links stay in their streets' lower ends
  for (const l of links) { const top = l.z0; for (const b of blocks) if (ov(R(l.x0, l.x1, top, l.z1), b)) l.z0 = Math.max(l.z0, b.z1 + 0.5); }

  // what each block is: the squares, the boss's buildings, then houses
  const free = L.shuffle([...blocks]), take = (pred, score) => { const c = free.filter(pred).sort((a, b) => score(a) - score(b))[0]; if (c) free.splice(free.indexOf(c), 1); return c; };
  const size = (b) => Math.min(b.x1 - b.x0, b.z1 - b.z0);
  const squares = {};
  const sqBlock = (key, pred, score) => { const b = take((x) => size(x) >= 10 && pred(x), score); if (b) squares[key] = b; };
  sqBlock('market', (b) => b.tier === last, (b) => Math.abs((b.x0 + b.x1) / 2) - b.z1 * 0.5);
  sqBlock('plaza', (b) => b.tier === 0, () => r());
  sqBlock('cemetery', (b) => b.rimN || b.rimW || b.rimE, () => r());
  sqBlock('garden', () => true, () => r());
  const buildings = [];
  const boss = (key, kind, h, pred) => {
    const b = take((x) => x.x1 - x.x0 >= 14 && x.z1 - x.z0 >= 11 && pred(x), () => r()) || take((x) => x.x1 - x.x0 >= 13 && x.z1 - x.z0 >= 10, () => r());
    if (!b) return;
    const q = R(b.x0 + 0.6, b.x1 - 0.6, b.z0 + (b.rimN ? 0 : 0.6), b.z1 - (b.rimS ? 0 : 0.6));
    const B = { key, kind, h, ...q, doors: [] };
    const sides = ['n', 's', 'e', 'w'].filter((s) => !(s === 'n' && b.rimN) && !(s === 's' && b.rimS) && !(s === 'w' && b.rimW) && !(s === 'e' && b.rimE));
    for (const s of L.shuffle(sides).slice(0, kind === 'chapel' ? 2 : 3)) B.doors.push(kind === 'works' ? [s, +L.rand(0.3, 0.7).toFixed(2), 3.2] : [s, +L.rand(0.3, 0.7).toFixed(2)]);
    if (kind !== 'chapel') { const along = q.x1 - q.x0 >= q.z1 - q.z0; B.part = along ? { axis: 'z', at: Math.round(q.x0 + (q.x1 - q.x0) * 0.75), t: 0.3, w: 3 } : { axis: 'x', at: Math.round(q.z0 + (q.z1 - q.z0) * 0.75), t: 0.3, w: 3 }; } // (well off the middle, where the machinery stands)
    buildings.push(B); L.take(q);
  };
  boss('chapel', 'chapel', 9, (b) => b.tier === 0);
  boss('works', 'works', 8, () => true);
  boss('barracks', 'barracks', 5, () => true);
  // the houses: each block a row of lots (two rows back to back when it's deep and not against the edge), each lot a
  // house (nearly half of them broken), now and then a yard or an empty lot of rubble
  let hn = 0;
  const empties = [];
  for (const b of free) {
    const deep = b.z1 - b.z0 >= 17 && !b.rimN && !b.rimS, rowsZ = deep ? [[b.z0, Math.round((b.z0 + b.z1) / 2)], [Math.round((b.z0 + b.z1) / 2), b.z1]] : [[b.z0, b.z1]];
    rowsZ.forEach(([z0, z1], ri) => {
      let x = b.x0;
      while (b.x1 - x > 0.5) {
        const left = b.x1 - x, w = left < 17 ? left : Math.round(L.rand(7, Math.min(12, left - 7)));
        const q = R(x, x + w, z0, z1); x += w;
        const n = !(ri === 1) && !b.rimN, s = !(deep && ri === 0) && !b.rimS, wSide = q.x0 <= b.x0 + 0.1 && !b.rimW, eSide = q.x1 >= b.x1 - 0.1 && !b.rimE;
        const sides = [n && 'n', s && 's', wSide && 'w', eSide && 'e'].filter(Boolean);
        const roll = r();
        if (!sides.length || roll < 0.1) { empties.push(q); continue; }
        const yard = roll < 0.16, ruin = !yard && L.chance(0.45);
        // (set back from its street now and then, by a different amount each: a ragged frontage, never a grid)
        const back = q.z1 - q.z0 > 9 ? L.rand(0, Math.min(2.6, q.z1 - q.z0 - 8)) : 0, sn = n && L.chance(0.5) ? back : 0, ss = s && !sn ? back : 0;
        const B = { sides, key: (yard ? 'y' : 'h') + hn++, kind: yard ? 'yard' : undefined, ...R(q.x0 + 0.15, q.x1 - 0.15, q.z0 + (q.z0 <= M0 + 0.5 ? 0 : 0.15) + sn, q.z1 - (q.z1 >= M1 - 0.5 ? 0 : 0.15) - ss), doors: [] };
        if (ruin) B.ruin = true; else if (!yard) B.h = L.chance(0.5) ? +L.rand(6.6, 7.6).toFixed(1) : +L.rand(4, 4.6).toFixed(1);
        for (const sd of L.shuffle(sides).slice(0, L.chance(0.4) ? 2 : 1)) B.doors.push(ruin ? [sd, +L.rand(0.3, 0.7).toFixed(2), 3] : yard ? [sd, +L.rand(0.3, 0.7).toFixed(2), 2.6] : [sd, +L.rand(0.3, 0.7).toFixed(2)]);
        if (!yard && !ruin && w >= 9 && L.chance(0.5)) B.part = { axis: 'z', at: Math.round(q.x0 + w * L.rand(0.4, 0.6)), t: +L.rand(0.3, 0.7).toFixed(2) };
        buildings.push(B); L.take(q);
      }
    });
  }
  for (const q of Object.values(squares)) L.take(q);
  for (const l of links) L.take(R(l.x0 - 0.3, l.x1 + 0.3, l.z0 - 1.5, l.z1 + 1.5));
  // the vaults: houses with a way down; each gets a second doorway on another street if it has one, so a way in is sure
  const vaultB = L.shuffle(buildings.filter((b) => !b.kind && !b.ruin && b.sides.length > 1)).slice(0, 3);
  for (const b of vaultB) if (b.doors.length < 2) { const s2 = b.sides.find((sd) => !b.doors.some((d) => d[0] === sd)); if (s2) b.doors.push([s2, +L.rand(0.3, 0.7).toFixed(2)]); }
  const vaults = vaultB.map((b) => b.key);

  // the dressing: the squares' own, rubble and the dead in the empty lots, small things along the streets
  const props = [];
  const S = (key, kind) => { const q = squares[key]; if (q) props.push({ kind, ...R(q.x0, q.x1, q.z0, q.z1) }); };
  S('market', 'market'); S('plaza', 'saint'); S('cemetery', 'graves'); S('garden', 'garden');
  for (const q of empties) {
    props.push({ kind: 'rubble', x: (q.x0 + q.x1) / 2, z: (q.z0 + q.z1) / 2, ry: +L.rand(0, 6.28).toFixed(2), s: 1 });
    const c = cen(q); props.push({ kind: L.pick(['deadtree', 'bush', 'corpse', 'cart', 'crows']), x: +(c.x + L.rand(-2, 2)).toFixed(2), z: +(c.z + L.rand(-2, 2)).toFixed(2), ry: +L.rand(0, 6.28).toFixed(2), s: +L.rand(0.7, 1.2).toFixed(2) });
  }
  const tidy = (q) => R(q.x0 + 1.6, q.x1 - 1.6, q.z0 + 1.6, q.z1 - 1.6);
  for (const [kind, n] of [['lamp', 18], ['bones', 6], ['sacks', 5], ['blood', 6], ['stake', 3], ['crows', 4], ['puddle', 10], ['bush', 10]]) {
    for (let k = 0; k < n; k++) {
      const st = L.pick(streets), q = tidy(st); if (q.x1 <= q.x0 || q.z1 <= q.z0) continue;
      const x = +L.rand(q.x0, q.x1).toFixed(2), z = +L.rand(q.z0, q.z1).toFixed(2);
      if (links.some((l) => x > l.x0 - 1 && x < l.x1 + 1 && z > l.z0 - 2 && z < l.z1 + 2) || ladders.some((l) => Math.hypot(l.x - x, l.z - z) < 3) || Math.abs(x) < 4 && z > 30) continue;
      if (props.some((p) => p.x !== undefined && Math.hypot(p.x - x, p.z - z) < 2.5)) continue;
      props.push({ kind, x, z, ry: +L.rand(0, 6.28).toFixed(2), s: +L.rand(0.7, 1.2).toFixed(2) });
    }
  }
  const grass = []; for (let k = 0; k < 18; k++) grass.push({ x: +L.rand(M0, M1).toFixed(1), z: +L.rand(M0, M1).toFixed(1), r: +L.rand(2.5, 6).toFixed(1) });
  // the parapets along each higher tier's lip, broken where the ways down meet it, at the ladders, here and there
  const parapets = [];
  bounds.forEach((zb) => {
    const gaps = [...links.filter((l) => Math.abs(l.z1 - zb) < 1).map((l) => [l.x0 - 0.6, l.x1 + 0.6]), ...ladders.filter((l) => Math.abs(l.z - 0.45 - zb) < 1).map((l) => [l.x - 1.4, l.x + 1.4])];
    for (let k = 0; k < 3; k++) { const x = L.rand(-44, 40); gaps.push([x, x + L.rand(3, 6)]); }
    gaps.sort((a, b) => a[0] - b[0]);
    let x = -47;
    for (const [g0, g1] of gaps) { if (g0 - x > 1.5) parapets.push({ x0: +x.toFixed(2), x1: +g0.toFixed(2), z0: +(zb - 0.85).toFixed(2), z1: +(zb - 0.45).toFixed(2) }); x = Math.max(x, g1); }
    if (47 - x > 1.5) parapets.push({ x0: +x.toFixed(2), x1: 47, z0: +(zb - 0.85).toFixed(2), z1: +(zb - 0.45).toFixed(2) });
  });
  const keys = new Set(buildings.map((b) => b.key));
  return {
    ok: ['works', 'barracks', 'chapel'].every((k) => keys.has(k)) && Object.keys(squares).length === 4 && vaults.length === 3 && links.length >= bounds.length,
    seed: (seed * 13 + 0x5eed) >>> 0,
    plan: { boss: ['works', 'barracks', 'chapel'], vaults, squares: Object.keys(squares),
      buildings: buildings.map(clearDoors).map(({ key, kind, x0, x1, z0, z1, doors, h, ruin, part }) => ({ key, kind, x0, x1, z0, z1, doors, h, ruin, part })),
      squareAt: Object.fromEntries(Object.entries(squares).map(([k, q]) => [k, [q.x0, q.x1, q.z0, q.z1]])) },
    tiers, links, ladders, parapets, streets: streets.filter((s) => (s.x1 - s.x0) * (s.z1 - s.z0) > 30).slice(0, 12), props, grass,
  };
}
// (a draw that couldn't fit everything is drawn again: the raid's seed picks which good one)
export function genAshfall(seed) { let g; for (let k = 0; k < 40; k++) { g = ashfallOnce((seed * 7 + 0xa5f4 + k * 7919) >>> 0); if (g.ok) return g; } return g; }

// ======================= THE SUMP LINES =======================
function sumpOnce(seed) {
  const L = new Lay(seed);
  L.take(R(-6, 6, 32, 53)); // the gate road
  // the boss's three sites, and clusters of roofless ruined houses
  const buildings = [];
  const put = (o, w, d, area, m = 4) => { const q = L.place(w, d, area, m, 200); if (!q) return null; L.take(q); const b = { ...o, ...q }; buildings.push(b); return b; };
  const anywhere = R(M0, M1, M0, 40);
  put({ key: 'station', kind: 'station', h: 7 }, L.int(22, 28), L.int(11, 13), R(M0, M1, 4, 44)) || put({ key: 'station', kind: 'station', h: 7 }, L.int(18, 22), 11, anywhere);
  put({ key: 'cathedral', kind: 'pumphall', h: 9 }, L.int(17, 20), L.int(15, 18), anywhere);
  put({ key: 'sluice', kind: 'sluice', h: 7 }, L.int(20, 24), L.int(12, 13), anywhere);
  for (const b of buildings) {
    b.doors = L.doors(b, b.kind === 'pumphall' ? 2 : 3, 3.2);
    if (b.kind !== 'pumphall') { const along = b.x1 - b.x0 >= b.z1 - b.z0; b.part = along ? { axis: 'z', at: Math.round(b.x0 + (b.x1 - b.x0) * 0.75), t: 0.3, w: 3 } : { axis: 'x', at: Math.round(b.z0 + (b.z1 - b.z0) * 0.75), t: 0.3, w: 3 }; }
  }
  // the trenches: drainage cuts 2.6 m down, two or three, each a dogleg of straight runs (never to the edge: a
  // ramp at each end), a stretch of one or two roofed over into a tunnel
  const D = -2.6, trenches = [], tunnels = [];
  for (let t = 0, made = 0, want = L.int(2, 3); t < 120 && made < want; t++) {
    const wd = L.int(6, 7), runs = [], x = Math.round(L.rand(-34, 34)), z = Math.round(L.rand(-34, 26));
    const first = L.chance(0.5) ? 'x' : 'z', len1 = L.int(16, 26), len2 = L.int(12, 22), s1 = L.chance(0.5) ? 1 : -1, s2 = L.chance(0.5) ? 1 : -1;
    const seg = (ax, x0, z0, len, s) => (ax === 'x' ? R(Math.min(x0, x0 + s * len), Math.max(x0, x0 + s * len), z0 - wd / 2, z0 + wd / 2) : R(x0 - wd / 2, x0 + wd / 2, Math.min(z0, z0 + s * len), Math.max(z0, z0 + s * len)));
    const a = seg(first, x, z, len1, s1), endX = first === 'x' ? x + s1 * len1 : x, endZ = first === 'z' ? z + s1 * len1 : z;
    const b = seg(first === 'x' ? 'z' : 'x', endX, endZ, len2, s2);
    const box = R(Math.min(a.x0, b.x0), Math.max(a.x1, b.x1), Math.min(a.z0, b.z0), Math.max(a.z1, b.z1));
    if (!inMap(box, 5) || !L.free(box, 6)) continue;
    runs.push({ ...a, ax: first }, { ...b, ax: first === 'x' ? 'z' : 'x' });
    // the ramps at the two far ends, up to the ground (8 m long, out beyond the run)
    const ramps = [];
    const rampOff = (q, ax, atLow) => (ax === 'x' ? (atLow ? R(q.x0 - 8, q.x0, q.z0, q.z1, { ax: 'x', up: -1 }) : R(q.x1, q.x1 + 8, q.z0, q.z1, { ax: 'x', up: 1 })) : (atLow ? R(q.x0, q.x1, q.z0 - 8, q.z0, { ax: 'z', up: -1 }) : R(q.x0, q.x1, q.z1, q.z1 + 8, { ax: 'z', up: 1 })));
    ramps.push(rampOff(a, first, s1 > 0), rampOff(b, first === 'x' ? 'z' : 'x', s2 < 0));
    if (!ramps.every((q) => inMap(q, 3) && L.free(q, 4))) continue;
    // the corner where the runs meet is part of both: fill it
    const corner = first === 'x' ? R(endX - wd / 2, endX + wd / 2, endZ - wd / 2, endZ + wd / 2) : R(endX - wd / 2, endX + wd / 2, endZ - wd / 2, endZ + wd / 2);
    trenches.push({ runs: [...runs, corner], ramps, h: D });
    for (const q of [...runs, corner, ...ramps]) L.take(R(q.x0 - 1.2, q.x1 + 1.2, q.z0 - 1.2, q.z1 + 1.2, { trench: true }));
    // a tunnel: a 9-12 m stretch of the longer run, roofed (its doorways at the two ends)
    const long = runs[0], ax = long.ax, tl = L.int(9, 12), span = ax === 'x' ? long.x1 - long.x0 : long.z1 - long.z0;
    if (span > tl + 6 && (made === 0 || L.chance(0.6))) {
      const o = Math.round(L.rand(3, span - tl - 3)), q = ax === 'x' ? R(long.x0 + o, long.x0 + o + tl, long.z0, long.z1) : R(long.x0, long.x1, long.z0 + o, long.z0 + o + tl);
      tunnels.push({ key: 't' + tunnels.length, kind: 'tunnel', ...q, doors: ax === 'x' ? [['w', 0.5, wd - 1.4], ['e', 0.5, wd - 1.4]] : [['n', 0.5, wd - 1.4], ['s', 0.5, wd - 1.4]], h: 3.8 });
    }
    made++;
  }

  // the squares (the shrines' open ground): flat ground kept clear of hills
  const squares = {};
  for (const [key, w, d] of [['allot', L.int(11, 13), L.int(10, 11)], ['turntable', 13, 13], ['cutmid', L.int(10, 12), L.int(10, 11)], ['basin', L.int(12, 15), L.int(10, 12)]]) {
    const q = L.place(w, d, R(M0 + 2, M1 - 2, M0 + 2, 38), 2.5, 300);
    if (q) { squares[key] = q; L.take(q); }
  }
  // the lakes, in hollows (green, harmless), before the houses take the room
  const hills = [], lakes = [];
  for (let t = 0, want = 3; t < 400 && lakes.length < want; t++) {
    const rr = L.rand(6.5, 9.5), p = L.spot(R(M0 + rr, M1 - rr, M0 + rr, 36 - rr), rr * 0.8 - 0.5);
    if (!p) continue;
    lakes.push({ x: p.x, z: p.z, r: +rr.toFixed(1), h: -+(L.rand(1.3, 1.9)).toFixed(2) }); const k = rr * 0.8; L.take(R(p.x - k, p.x + k, p.z - k, p.z + k, { lake: true })); // (the rim of the hollow is gentle: a house can stand on it)
  }
  // clusters of roofless ruined houses
  let hn = 0;
  for (let c = 0, clusters = L.int(9, 11); c < clusters && hn < 14; c++) {
    const at = L.spot(R(M0 + 8, M1 - 8, M0 + 8, M1 - 8), 3);
    if (!at) continue;
    for (let k = 0, n = L.int(3, 5); k < n; k++) {
      const shed = L.chance(0.35), w = shed ? L.int(9, 11) : L.int(6, 9), d = shed ? L.int(8, 10) : L.int(6, 8);
      const b = put({ key: 'h' + hn, kind: shed ? 'shed' : 'shanty', ruin: true }, w, d, R(at.x - 13, at.x + 13, at.z - 13, at.z + 13), 3);
      if (!b) continue;
      hn++; b.doors = L.doors(b, L.chance(0.5) ? 2 : 1, 3);
    }
  }
  const vaults = L.shuffle(buildings.filter((b) => b.ruin)).slice(0, 3).map((b) => b.key);

  // the land: hills and mounds wherever's left
  for (let t = 0; t < 900 && hills.length < 26; t++) {
    const rr = L.rand(4, 11), h = rr * L.rand(0.18, 0.3), p = L.spot(R(M0 + 2, M1 - 2, M0 + 2, M1 - 2), rr * 0.85);
    if (!p) continue;
    hills.push({ x: p.x, z: p.z, r: +rr.toFixed(1), h: +h.toFixed(2) }); L.take(R(p.x - rr * 0.6, p.x + rr * 0.6, p.z - rr * 0.6, p.z + rr * 0.6, { hill: true, soft: true }));
  }
  const streets = [];
  for (let t = 0; t < 200 && streets.length < 8; t++) {
    const alongX = L.chance(0.5), w = alongX ? L.int(10, 16) : 3, d = alongX ? 3 : L.int(10, 16);
    const q = L.place(w, d, R(M0, M1, M0, M1), 0.4, 1, streets);
    if (q) streets.push({ ...q, alongX });
  }
  const props = [];
  for (const k of Object.keys(squares)) props.push({ kind: k === 'turntable' ? 'turntable' : k === 'allot' ? 'allotment' : 'yardjunk', ...squares[k] });
  const all = R(M0 + 1, M1 - 1, M0 + 1, M1 - 1);
  for (const [kind, n, m] of [['lamp', 10, 1.4], ['corpse', 4, 1.6], ['crows', 5, 1.5], ['bones', 6, 1.2], ['sacks', 4, 1.2], ['crate', 8, 1.2], ['pipe', 7, 2.4], ['buffer', 3, 2], ['rock', 16, 1.2], ['deadtree', 9, 2.4], ['tree', 4, 2.4], ['bush', 14, 1.2]]) {
    for (let k = 0; k < n; k++) { const p = L.spot(all, m); if (p) { props.push({ kind, ...p, ry: +L.rand(0, 6.28).toFixed(2), s: +L.rand(0.7, 1.2).toFixed(2) }); L.take(R(p.x - 0.6, p.x + 0.6, p.z - 0.6, p.z + 0.6, { prop: true })); } }
  }
  const keys = new Set(buildings.map((b) => b.key));
  return {
    ok: ['station', 'cathedral', 'sluice'].every((k) => keys.has(k)) && Object.keys(squares).length === 4 && vaults.length === 3 && trenches.length >= 2,
    seed: (seed * 17 + 0xc071) >>> 0,
    plan: { boss: ['station', 'cathedral', 'sluice'], vaults, squares: Object.keys(squares),
      buildings: [...buildings.map(clearDoors), ...tunnels].map(({ key, kind, x0, x1, z0, z1, doors, h, ruin, part }) => ({ key, kind, x0, x1, z0, z1, doors, h, ruin, part })),
      squareAt: Object.fromEntries(Object.entries(squares).map(([k, q]) => [k, [q.x0, q.x1, q.z0, q.z1]])) },
    trenches, hills, lakes, streets, props,
  };
}
// (of the first four good draws, the one with the most ruins standing)
export function genSump(seed) {
  let best = null, g, good = 0;
  for (let k = 0; k < 40 && good < 4; k++) {
    g = sumpOnce((seed * 11 + 0x50b1 + k * 7919) >>> 0);
    if (!g.ok) continue;
    good++;
    const n = (x) => x.plan.buildings.filter((b) => b.ruin).length;
    if (!best || n(g) > n(best)) best = g;
  }
  return best || g;
}
