// Raid maps laid out the way Path of Exile lays out its outdoor areas (2026-12-05; procmaps.js builds them): a
// layout shape is picked for the raid (a ring, a winding road, a fork that rejoins, a horseshoe, twin lanes, islands
// on causeways), its stops placed as a graph from the gate, and the walkable ground carved along it out of solid
// "outside" (rubble, embankments, water): winding paths of changing width, clearings with ragged edges. The boss's
// buildings and the shrines' squares take the biggest clearings; houses line the paths and clearings wherever they
// fit without cutting anything off (a flood from the gate checks every one). The size stays 96 m across.
//
// A layout is data only: the walk mask (1 m cells), the outside's heights, the buildings, squares, paths and props.

const N = 96, O = -48; // cells: 1 m, from -48
const C = (x) => Math.floor(x - O); // world -> cell
const W = (i) => O + i + 0.5;       // cell -> world (its middle)
const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

class Grid {
  constructor(seed) {
    this.r = rng(seed); this.walk = new Uint8Array(N * N); this.owner = new Int16Array(N * N).fill(-1); this.res = new Uint8Array(N * N); this.bld = new Uint8Array(N * N);
    this.ph = [this.rand(0, 6.28), this.rand(0, 6.28), this.rand(0, 6.28), this.rand(0, 6.28)];
  }
  rand(a, b) { return a + this.r() * (b - a); }
  int(a, b) { return Math.floor(this.rand(a, b + 1)); }
  chance(p) { return this.r() < p; }
  pick(a) { return a[Math.floor(this.r() * a.length)]; }
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  // smooth noise, -1..1, for meanders and ragged edges
  noise(x, z) { const p = this.ph; return (Math.sin(x * 0.11 + p[0]) * Math.cos(z * 0.09 + p[1]) + Math.sin(x * 0.23 + z * 0.19 + p[2]) * 0.5 + Math.sin(z * 0.31 - x * 0.17 + p[3]) * 0.3) / 1.8; }
  idx(i, j) { return j * N + i; }
  ok(i, j) { return i >= 0 && j >= 0 && i < N && j < N; }
  isWalk(x, z) { const i = C(x), j = C(z); return this.ok(i, j) && !!this.walk[this.idx(i, j)]; }
  disc(x, z, r, v = 1) {
    for (let j = C(z - r); j <= C(z + r); j++) for (let i = C(x - r); i <= C(x + r); i++) if (this.ok(i, j) && Math.hypot(W(i) - x, W(j) - z) <= r) this.walk[this.idx(i, j)] = v;
  }
  // a clearing: a blob whose edge wanders in and out round its centre
  blob(x, z, r, id = -1) {
    const a1 = this.rand(0, 6.28), a2 = this.rand(0, 6.28), k1 = this.rand(0.14, 0.26), k2 = this.rand(0.06, 0.14);
    for (let j = C(z - r * 1.5); j <= C(z + r * 1.5); j++) for (let i = C(x - r * 1.5); i <= C(x + r * 1.5); i++) {
      if (!this.ok(i, j)) continue;
      const dx = W(i) - x, dz = W(j) - z, th = Math.atan2(dz, dx), R = r * (1 + k1 * Math.sin(3 * th + a1) + k2 * Math.sin(5 * th + a2));
      if (Math.hypot(dx, dz) <= R) { this.walk[this.idx(i, j)] = 1; this.owner[this.idx(i, j)] = id; }
    }
  }
  // a path from a to b: wandering sideways (amp m) and swelling and narrowing (w m on average)
  path(a, b, w, amp) {
    const len = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(2, Math.ceil(len)), nx = -(b.z - a.z) / len, nz = (b.x - a.x) / len;
    const f1 = this.rand(0.8, 1.6), f2 = this.rand(2, 3.5), p1 = this.rand(0, 6.28), p2 = this.rand(0, 6.28), pts = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n, env = Math.sin(Math.PI * t), off = amp * env * (Math.sin(t * Math.PI * f1 + p1) * 0.75 + Math.sin(t * Math.PI * f2 + p2) * 0.25);
      const x = a.x + (b.x - a.x) * t + nx * off, z = a.z + (b.z - a.z) * t + nz * off, ww = w * (0.85 + 0.3 * (this.noise(x * 2, z * 2) * 0.5 + 0.5));
      this.disc(x, z, ww / 2); pts.push({ x, z, w: ww });
    }
    return pts;
  }
  // the gate's and everything's reach: a flood over walkable cells not under a building
  // (with heights: only between cells no more than a step apart, either way: a ledge's foot doesn't reach its top)
  flood(blocked = this.bld) {
    const seen = new Uint8Array(N * N), q = [this.idx(C(0), C(46))], H = this.hgt;
    seen[q[0]] = 1;
    while (q.length) {
      const k = q.pop(), i = k % N, j = (k - i) / N;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj; if (!this.ok(a, b)) continue;
        const m = this.idx(a, b); if (seen[m] || !this.walk[m] || blocked[m] || (H && Math.abs(H[m] - H[k]) > 0.42)) continue;
        seen[m] = 1; q.push(m);
      }
    }
    return seen;
  }
  rectCells(q, fn) { for (let j = C(q.z0 + 0.01); j <= C(q.z1 - 0.01); j++) for (let i = C(q.x0 + 0.01); i <= C(q.x1 - 0.01); i++) { if (!this.ok(i, j) || fn(this.idx(i, j), i, j) === false) return false; } return true; }
  allWalk(q, pad = 0) { const p = { x0: q.x0 - pad, x1: q.x1 + pad, z0: q.z0 - pad, z1: q.z1 + pad }; let lo = 1e9, hi = -1e9; const ok = this.rectCells(p, (k) => { if (!(this.walk[k] && !this.res[k] && !this.bld[k])) return false; if (this.hgt) { lo = Math.min(lo, this.hgt[k]); hi = Math.max(hi, this.hgt[k]); } return true; }); return ok && (!this.hgt || hi - lo <= 0.45); }
  // the ground's height under a rect (its walkable cells' mean), and whether it's flat enough to build on
  baseH(q) { if (!this.hgt) return 0; let s = 0, n = 0, lo = 1e9, hi = -1e9; this.rectCells(q, (k) => { if (this.walk[k]) { s += this.hgt[k]; n++; lo = Math.min(lo, this.hgt[k]); hi = Math.max(hi, this.hgt[k]); } }); return n && hi - lo <= 0.5 ? s / n : null; }
}

// ---------- the layout shapes: their stops (x, z, r: a clearing's size) and what joins them ----------
// every shape starts from the gate (0, 46) and keeps its stops 6 m inside the edge
const GATE = { x: 0, z: 44, r: 6, gate: true };
const SHAPES = {
  // a ring road round a core that stays outside (rubble, a drowned basin), spurs off it out to dead ends
  ring(G) {
    const cx = G.rand(-6, 6), cz = G.rand(-10, -2), rx = G.rand(24, 30), rz = G.rand(22, 28), n = G.int(6, 7), a0 = G.rand(0, 6.28), nodes = [GATE], edges = [];
    const ring = [];
    for (let k = 0; k < n; k++) { const a = a0 + (k / n) * Math.PI * 2 + G.rand(-0.2, 0.2); ring.push({ x: cx + Math.cos(a) * rx, z: cz + Math.sin(a) * rz, r: G.rand(8, 13) }); }
    nodes.push(...ring);
    ring.forEach((p, k) => edges.push([p, ring[(k + 1) % n], 'road']));
    edges.push([GATE, ring.reduce((b, p) => (p.z > b.z ? p : b)), 'road']);
    for (const p of G.shuffle([...ring]).slice(0, G.int(2, 3))) { const d = Math.hypot(p.x - cx, p.z - cz), s = { x: cx + (p.x - cx) / d * (d + 14), z: cz + (p.z - cz) / d * (d + 14), r: G.rand(6, 9), spur: true }; nodes.push(s); edges.push([p, s, 'lane']); }
    return { nodes, edges, core: { x: cx, z: cz, rx: rx - 9, rz: rz - 9 } };
  },
  // one long road winding up from the gate to the far side, clearings along it, short lanes off to dead ends
  winding(G) {
    const n = G.int(5, 6), nodes = [GATE], edges = [];
    let side = G.chance(0.5) ? 1 : -1, prev = GATE;
    for (let k = 1; k <= n; k++) { const p = { x: side * G.rand(14, 32), z: 44 - (k / n) * 86 + G.rand(-3, 3), r: G.rand(8, 13) }; side = -side; nodes.push(p); edges.push([prev, p, 'road']); prev = p; }
    for (const p of G.shuffle(nodes.slice(2)).slice(0, G.int(2, 3))) { const s = { x: Math.max(-40, Math.min(40, -p.x * 0.4 + G.rand(-8, 8))), z: p.z + G.rand(-10, 10), r: G.rand(6, 9), spur: true }; if (Math.hypot(s.x - p.x, s.z - p.z) < 14) continue; nodes.push(s); edges.push([p, s, 'lane']); }
    return { nodes, edges };
  },
  // a road that forks into two or three and joins again before the far end
  fork(G) {
    const split = { x: G.rand(-8, 8), z: G.rand(22, 28), r: G.rand(9, 12) }, join = { x: G.rand(-10, 10), z: G.rand(-26, -20), r: G.rand(10, 13) }, end = { x: G.rand(-20, 20), z: -40, r: G.rand(8, 11) };
    const nodes = [GATE, split, join, end], edges = [[GATE, split, 'road'], [join, end, 'road']], b = G.int(2, 3);
    for (let k = 0; k < b; k++) { const x = b === 2 ? (k ? 1 : -1) * G.rand(22, 32) : (k - 1) * G.rand(26, 32), m = { x, z: G.rand(-4, 6), r: G.rand(8, 12) }; nodes.push(m); edges.push([split, m, 'road'], [m, join, 'road']); }
    for (const p of [split, join]) { const s = { x: p.x > 0 ? G.rand(-40, -28) : G.rand(28, 40), z: p.z + G.rand(-6, 6), r: G.rand(6, 8), spur: true }; if (G.chance(0.7)) { nodes.push(s); edges.push([p, s, 'lane']); } }
    return { nodes, edges };
  },
  // up one side, across the top and down the other: the far end comes back near the start, a wall between
  horseshoe(G) {
    const s = G.chance(0.5) ? 1 : -1, x = G.rand(26, 33), nodes = [GATE], edges = [];
    const pts = [{ x: -s * x, z: 30 }, { x: -s * x, z: 2 }, { x: -s * x * 0.7, z: -34 }, { x: s * x * 0.7, z: -34 }, { x: s * x, z: 2 }, { x: s * x, z: 30 }].map((p) => ({ ...p, z: p.z + G.rand(-3, 3), r: G.rand(8, 12) }));
    nodes.push(...pts); edges.push([GATE, pts[0], 'road']); for (let k = 0; k < pts.length - 1; k++) edges.push([pts[k], pts[k + 1], 'road']);
    const mid = { x: G.rand(-6, 6), z: G.rand(-8, 4), r: G.rand(7, 9), spur: true }; nodes.push(mid); edges.push([G.chance(0.5) ? pts[2] : pts[3], mid, 'lane']);
    return { nodes, edges };
  },
  // two lanes up the map side by side, crossings between them
  twin(G) {
    const xl = -G.rand(18, 26), xr = G.rand(18, 26), nodes = [GATE], edges = [], L = [], R = [];
    for (let k = 0; k < 4; k++) { const z = 30 - k * 22 + G.rand(-3, 3); L.push({ x: xl + G.rand(-4, 4), z, r: G.rand(7, 11) }); R.push({ x: xr + G.rand(-4, 4), z: z + G.rand(-5, 5), r: G.rand(7, 11) }); }
    nodes.push(...L, ...R);
    for (const lane of [L, R]) for (let k = 0; k < 3; k++) edges.push([lane[k], lane[k + 1], 'road']);
    edges.push([GATE, L[0], 'road'], [GATE, R[0], 'road']);
    for (const k of G.shuffle([1, 2, 3]).slice(0, G.int(1, 2))) edges.push([L[k], R[k], 'lane']);
    return { nodes, edges };
  },
  // ---- with heights (h: each stop's, m) ----
  // a pilgrim road climbing the hill in switchbacks, side to side, the summit at the top; chapels off the bends
  switchback(G) {
    const n = G.int(5, 6), nodes = [GATE], edges = [], climb = G.rand(1.9, 2.4);
    let side = G.chance(0.5) ? 1 : -1, prev = GATE;
    for (let k = 1; k <= n; k++) { const last = k === n, p = { x: last ? G.rand(-8, 8) : side * G.rand(18, 30), z: 38 - (k / n) * 76, r: G.rand(8, 11), h: +(k * climb).toFixed(2) }; side = -side; nodes.push(p); edges.push([prev, p, 'road']); prev = p; }
    for (const p of G.shuffle(nodes.slice(1, -1)).slice(0, G.int(2, 3))) { const s = { x: Math.max(-40, Math.min(40, p.x + (p.x > 0 ? 14 : -14))), z: p.z + G.rand(-6, 6), r: G.rand(6, 8), h: p.h, spur: true }; nodes.push(s); edges.push([p, s, 'lane']); }
    return { nodes, edges };
  },
  // two pilgrim roads up the hill from a fork near the gate, rejoining at the summit; chapels off them
  pilgrim(G) {
    const split = { x: G.rand(-6, 6), z: G.rand(26, 30), r: G.rand(8, 10), h: 1.4 }, top = { x: G.rand(-8, 8), z: G.rand(-38, -32), r: G.rand(9, 11), h: +G.rand(8.5, 10).toFixed(2) };
    const nodes = [GATE, split, top], edges = [[GATE, split, 'road']];
    for (const s of [-1, 1]) { const a = { x: s * G.rand(24, 32), z: G.rand(6, 14), r: G.rand(8, 10), h: +G.rand(3.4, 4.2).toFixed(2) }, b = { x: s * G.rand(20, 30), z: G.rand(-18, -10), r: G.rand(8, 10), h: +G.rand(6, 7).toFixed(2) }; nodes.push(a, b); edges.push([split, a, 'road'], [a, b, 'road'], [b, top, 'road']);
      const sp = { x: s * G.rand(36, 40), z: a.z + G.rand(-12, -6), r: G.rand(6, 8), h: a.h, spur: true }; nodes.push(sp); edges.push([a, sp, 'lane']); }
    return { nodes, edges };
  },
  // ledges stepping down the shaft, each lower than the last, ramps down between them at alternate ends
  ledges(G) {
    const rows = 5, nodes = [GATE], edges = [], drop = G.rand(2.2, 2.7), R = [];
    for (let k = 0; k < rows; k++) {
      const z = 34 - k * 18.5, n = k === 0 ? 2 : G.int(2, 3), row = [];
      for (let m = 0; m < n; m++) row.push({ x: -32 + (m + 0.5) * (64 / n) + G.rand(-5, 5), z: z + G.rand(-3, 3), r: G.rand(7.5, 10.5), h: +(-k * drop).toFixed(2) });
      for (let m = 0; m + 1 < n; m++) edges.push([row[m], row[m + 1], 'road']);
      nodes.push(...row); R.push(row);
    }
    edges.push([GATE, R[0][0], 'road']);
    for (let k = 0; k + 1 < rows; k++) { const end = k % 2 ? 0 : 1, a = end ? R[k][R[k].length - 1] : R[k][0], b = end ? R[k + 1][R[k + 1].length - 1] : R[k + 1][0]; edges.push([a, b, 'ramp']); if (G.chance(0.35)) edges.push([R[k][Math.floor(R[k].length / 2)], R[k + 1][Math.floor(R[k + 1].length / 2)], 'ramp']); }
    return { nodes, edges };
  },
  // a road going round and down the shaft's wall, the pit black in the middle
  descent(G) {
    const cx = G.rand(-3, 3), cz = G.rand(-6, 0), n = 6, nodes = [GATE], edges = [], a0 = Math.PI / 2, dir = G.chance(0.5) ? 1 : -1;
    let prev = GATE;
    const ring = [];
    for (let k = 0; k < n; k++) { const a = a0 + dir * (k + 0.6) * 0.9, R = 33 - k * 1.4, p = { x: cx + Math.cos(a) * R, z: cz + Math.sin(a) * R * 0.95, r: G.rand(7.5, 10), h: +(-(k + 1) * 1.45).toFixed(2) }; nodes.push(p); ring.push(p); edges.push([prev, p, 'road']); prev = p; }
    // two dead-end galleries driven in toward the pit's lip, level with where they leave the road
    for (const p of G.shuffle(ring.slice(1)).slice(0, 2)) { const d = Math.hypot(p.x - cx, p.z - cz), s2 = { x: cx + (p.x - cx) / d * (d - 13), z: cz + (p.z - cz) / d * (d - 13), r: G.rand(6, 7.5), h: p.h, spur: true }; nodes.push(s2); edges.push([p, s2, 'lane']); }
    return { nodes, edges, core: { x: cx, z: cz, rx: 14, rz: 13 } };
  },
  // a warren: caverns everywhere joined by narrow bored tunnels, rising and falling, a few loops
  warren(G) {
    const nodes = [GATE];
    for (let t = 0; t < 600 && nodes.length < 13; t++) { const p = { x: G.rand(-38, 38), z: G.rand(-38, 32), r: G.rand(5.5, 8.5), h: +G.rand(-1.6, 1.6).toFixed(2) }; if (nodes.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > q.r + p.r + 7)) nodes.push(p); }
    const edges = [], inT = new Set([nodes[0]]);
    while (inT.size < nodes.length) { let best = null; for (const a of inT) for (const b of nodes) if (!inT.has(b)) { const d = Math.hypot(a.x - b.x, a.z - b.z); if (!best || d < best[2]) best = [a, b, d]; } edges.push([best[0], best[1], 'tunnel']); inT.add(best[1]); }
    for (let k = 0; k < 3; k++) { const a = G.pick(nodes.slice(1)), b = nodes.filter((q) => q !== a && !edges.some((e) => (e[0] === a && e[1] === q) || (e[1] === a && e[0] === q))).sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z))[0]; if (b) edges.push([a, b, 'tunnel']); }
    for (const [a, b] of edges) { const d = Math.hypot(a.x - b.x, a.z - b.z), lim = 0.2 * Math.max(0, d - a.r - b.r); if (Math.abs((a.h || 0) - (b.h || 0)) > lim) b.h = +((a.h || 0) + Math.sign((b.h || 0) - (a.h || 0)) * lim).toFixed(2); } // (never too steep to walk)
    return { nodes, edges };
  },
  // terraces round a black lake: a ring at the water, a higher ring above it, stairs of ramps between
  lakering(G) {
    const cx = G.rand(-4, 4), cz = G.rand(-10, -4), nodes = [GATE], edges = [], n = 6, a0 = Math.PI / 2, up = G.rand(2.3, 2.8);
    const inner = [], outer = [];
    for (let k = 0; k < n; k++) { const a = a0 + (k / n) * Math.PI * 2; inner.push({ x: cx + Math.cos(a) * 24, z: cz + Math.sin(a) * 22, r: G.rand(7, 9.5), h: 0 }); }
    for (let k = 0; k < n; k++) { const a = a0 + ((k + 0.5) / n) * Math.PI * 2; outer.push({ x: cx + Math.cos(a) * 36, z: cz + Math.sin(a) * 34, r: G.rand(7, 10), h: +up.toFixed(2) }); }
    nodes.push(...inner, ...outer);
    inner.forEach((p, k) => edges.push([p, inner[(k + 1) % n], 'road']));
    outer.forEach((p, k) => { if (G.chance(0.75)) edges.push([p, outer[(k + 1) % n], 'lane']); });
    for (const k of G.shuffle([0, 1, 2, 3, 4, 5]).slice(0, 3)) edges.push([inner[k], outer[k], 'ramp']);
    edges.push([GATE, inner[0], 'road']);
    return { nodes, edges, core: { x: cx, z: cz, rx: 13, rz: 11.5 } };
  },
  // islands in the water, joined by narrow causeways: every island reached, a couple of loops
  islands(G) {
    const nodes = [GATE];
    for (let t = 0; t < 400 && nodes.length < 11; t++) {
      const p = { x: G.rand(-38, 38), z: G.rand(-38, 30), r: G.rand(7, 12) };
      if (nodes.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > q.r + p.r + 5)) nodes.push(p);
    }
    const edges = [], inT = new Set([nodes[0]]);
    while (inT.size < nodes.length) { // (the shortest causeway out from what's joined, each time)
      let best = null;
      for (const a of inT) for (const b of nodes) if (!inT.has(b)) { const d = Math.hypot(a.x - b.x, a.z - b.z); if (!best || d < best[2]) best = [a, b, d]; }
      edges.push([best[0], best[1], 'causeway']); inT.add(best[1]);
    }
    for (let k = 0; k < 2; k++) { const a = G.pick(nodes.slice(1)), b = nodes.filter((q) => q !== a && !edges.some((e) => (e[0] === a && e[1] === q) || (e[1] === a && e[0] === q))).sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z))[0]; if (b) edges.push([a, b, 'causeway']); }
    return { nodes, edges };
  },
  // a WW1 trench line: a road zig-zags across the map with sharp turns, short saps off to dead ends
  zigzag(G) {
    const n = G.int(5, 7), nodes = [GATE], edges = [];
    let side = G.chance(0.5) ? 1 : -1, prev = GATE;
    for (let k = 1; k <= n; k++) {
      const last = k === n;
      const p = {
        x: last ? G.rand(-8, 8) : side * G.rand(16, 28),
        z: 44 - (k / n) * 84 + G.rand(-2, 2),
        r: last ? G.rand(8, 11) : G.rand(7, 10)
      };
      side = -side;
      nodes.push(p);
      edges.push([prev, p, 'road']);
      prev = p;
    }
    for (const p of G.shuffle(nodes.slice(1, -1)).slice(0, G.int(2, 3))) {
      const s = {
        x: Math.max(-40, Math.min(40, p.x + (p.x > 0 ? 12 : -12))),
        z: p.z + G.rand(-6, 6),
        r: G.rand(6, 8),
        spur: true
      };
      nodes.push(s);
      edges.push([p, s, 'lane']);
    }
    return { nodes, edges };
  },
  // a cathedral-forge's nave: one long aisle (the conveyor) from the doors to the apse, a wide crossing part way, side
  // chapels (the moulds, the presses) off it to either side
  aisle(G) {
    const x0 = G.rand(-4, 4), nodes = [GATE], edges = [], A = [];
    for (const [z, r] of [[30, 8], [12, 9], [-6, 13], [-24, 9], [-38, 10]]) A.push({ x: x0 + G.rand(-3, 3), z: z + G.rand(-2, 2), r: r + G.rand(-1, 1) });
    nodes.push(...A); edges.push([GATE, A[0], 'road']); for (let k = 0; k < A.length - 1; k++) edges.push([A[k], A[k + 1], 'road']);
    // the chapels: off most of the aisle's stops, to one side or both; the crossing's two arms (the transepts) always
    for (const [k, p] of A.entries()) for (const s of [-1, 1]) {
      if (k !== 2 && !G.chance(0.45)) continue;
      const c = { x: Math.max(-40, Math.min(40, p.x + s * G.rand(24, 32))), z: p.z + G.rand(-4, 4), r: G.rand(6, 9), spur: true };
      nodes.push(c); edges.push([p, c, k === 2 ? 'road' : 'lane']);
    }
    return { nodes, edges };
  },
  // a crater field in no-man's-land: 7-9 stops scattered like shell craters, joined by short lanes into a loose net,
  // plus one road from the gate to the far stop through 2-3 of them
  crater(G) {
    const nodes = [GATE];
    for (let t = 0; t < 400 && nodes.length < 10; t++) {
      const p = { x: G.rand(-38, 38), z: G.rand(-38, 32), r: G.rand(7, 12) };
      if (nodes.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > q.r + p.r + 4)) nodes.push(p);
    }
    const edges = [];
    // join each stop to its 1-2 nearest neighbours
    for (let i = 1; i < nodes.length; i++) {
      const a = nodes[i];
      const near = nodes.filter((q) => q !== a).sort((p, r) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(r.x - a.x, r.z - a.z)).slice(0, G.int(1, 2));
      for (const b of near) {
        if (!edges.some((e) => (e[0] === a && e[1] === b) || (e[0] === b && e[1] === a))) edges.push([a, b, 'lane']);
      }
    }
    // ensure all connected to the gate via a spanning tree
    const inT = new Set([nodes[0]]);
    while (inT.size < nodes.length) {
      let best = null;
      for (const a of inT) for (const b of nodes) if (!inT.has(b)) {
        const d = Math.hypot(a.x - b.x, a.z - b.z);
        if (!best || d < best[2]) best = [a, b, d];
      }
      edges.push([best[0], best[1], 'lane']);
      inT.add(best[1]);
    }
    // one road from gate to the far stop through 2-3 of them
    const far = nodes.reduce((b, p) => (p.z < b.z ? p : b), nodes[0]);
    const mid = nodes.filter((p) => p !== nodes[0] && p !== far).sort((a, b) => Math.hypot(a.x - GATE.x, a.z - GATE.z) + Math.hypot(b.x - far.x, b.z - far.z) - (Math.hypot(a.x - far.x, a.z - far.z) + Math.hypot(b.x - GATE.x, b.z - GATE.z))).slice(0, G.int(2, 3));
    const route = [GATE, ...mid, far];
    for (let k = 0; k < route.length - 1; k++) {
      const [a, b] = [route[k], route[k + 1]];
      const existing = edges.findIndex((e) => (e[0] === a && e[1] === b) || (e[0] === b && e[1] === a));
      if (existing >= 0) edges[existing][2] = 'road';
      else edges.push([a, b, 'road']);
    }
    return { nodes, edges };
  },
};

// ---------- carving a layout ----------
// o: { shapes: [...], width: { road, lane, causeway }, amp, houses: [min, max], ruin: share of houses broken,
//      bossKinds: [[key, kind, h, w, d]], squares: [keys], houseKinds: fn(G) -> kind }
export function carve(seed, o) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const L = carveOnce((seed + attempt * 7919) >>> 0, o);
    if (L.ok) return L;
  }
  return carveOnce(seed, o);
}
function carveOnce(seed, o) {
  const G = new Grid(seed), shape = G.pick(o.shapes), S = SHAPES[shape](G);
  // the stops kept 6 m in from the edge
  for (const p of S.nodes) if (!p.gate) { p.x = Math.max(-40, Math.min(40, p.x)); p.z = Math.max(-40, Math.min(38, p.z)); }
  // three stops opened out for the boss's buildings, four more for the squares (spurs last: they're dead ends)
  // (where the stops have heights, the ones with the most room clear of any stop at another height first: a big
  // level clearing can't run into a slope)
  { const room = (p) => Math.min(99, ...S.nodes.filter((q) => q !== p && Math.abs((q.h || 0) - (p.h || 0)) > 0.3).map((q) => Math.hypot(q.x - p.x, q.z - p.z) - q.r - 5));
    const st = G.shuffle(S.nodes.filter((p) => !p.gate)).sort((a, b) => (a.spur ? 1 : 0) - (b.spur ? 1 : 0) || (room(b) > 30 && room(a) > 30 ? 0 : room(b) - room(a)));
    st.slice(0, 3).forEach((p) => { p.r = G.rand(14.5, 16.5); p.big = true; p.x = Math.max(-33, Math.min(33, p.x)); p.z = Math.max(-33, Math.min(32, p.z)); });
    st.slice(3, 7).forEach((p) => { p.r = Math.max(p.r, G.rand(10, 11.5)); }); }
  const paths = [];
  for (const [a, b, kind] of S.edges) paths.push({ kind, pts: G.path(a, b, o.width[kind] * G.rand(0.9, 1.15), o.amp * (kind === 'causeway' ? 0.6 : 1) * G.rand(0.6, 1.2)) });
  S.nodes.forEach((p, n) => G.blob(p.x, p.z, p.r, n)); // (each clearing's cells know it: level ground at its height)
  // a shape's middle (the ring's heap, the lake, the pit) stays outside whatever ran into it
  if (S.core) { const c = S.core; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (((W(i) - c.x) / c.rx) ** 2 + ((W(j) - c.z) / c.rz) ** 2 < 1) G.walk[G.idx(i, j)] = 0; }
  G.disc(0, 46, 5); for (let z = 40; z <= 48; z++) G.disc(0, z, 4.5); // (the gate's mouth)
  // nothing walkable within 2.5 m of the edge (but the gate)
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = W(i), z = W(j); if ((Math.abs(x) > 45.5 || Math.abs(z) > 45.5) && !(Math.abs(x) < 5 && z > 38)) G.walk[G.idx(i, j)] = 0; }
  // only what the gate reaches is ground
  { const f = G.flood(new Uint8Array(N * N)); for (let k = 0; k < N * N; k++) if (!f[k]) G.walk[k] = 0; }
  // the ground's heights, where the shape gives its stops heights: flat across each clearing, sloping along the paths
  // between (each cell between its two nearest stops, by the walking distance); where ground of two heights meets
  // with no slope between, a ledge. Then only what the gate still reaches up and down the slopes is ground
  if (S.nodes.some((p) => p.h)) {
    const hn = S.nodes, dn = hn.map((p, n) => { // (the walking distance from the clearing's own edge: no step where it ends)
      const d = new Float32Array(N * N).fill(1e9), q = [];
      for (let k = 0; k < N * N; k++) if (G.owner[k] === n && G.walk[k]) { d[k] = 0; q.push(k); }
      if (!q.length) { q.push(G.idx(C(p.x), C(p.z))); d[q[0]] = 0; }
      for (let h = 0; h < q.length; h++) { const k = q[h], i = k % N, j = (k - i) / N; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (!G.ok(a, b)) continue; const m = G.idx(a, b); if (G.walk[m] && d[m] > d[k] + 1) { d[m] = d[k] + 1; q.push(m); } } }
      return d;
    });
    // a clearing's edge within 4 m of a clearing at another height isn't held level: it slopes, so the two meet in a
    // ramp, never a sheer step
    { const free = [];
      for (let k = 0; k < N * N; k++) { const o = G.owner[k]; if (o < 0 || !G.walk[k]) continue; const i = k % N, j = (k - i) / N; let near = false;
        for (let b = j - 4; b <= j + 4 && !near; b++) for (let a = i - 4; a <= i + 4; a++) { if (!G.ok(a, b)) continue; const m = G.idx(a, b), q = G.owner[m]; if (q >= 0 && q !== o && Math.abs((hn[q].h || 0) - (hn[o].h || 0)) > 0.3) { near = true; break; } }
        if (near) free.push(k); }
      for (const k of free) G.owner[k] = -1; }
    G.hgt = new Float32Array(N * N);
    for (let k = 0; k < N * N; k++) {
      if (!G.walk[k]) continue;
      const i = k % N, j = (k - i) / N, x = W(i), z = W(j);
      if (G.owner[k] >= 0) { G.hgt[k] = hn[G.owner[k]].h || 0; continue; }
      const ord = hn.map((p, n) => [dn[n][k], p]).sort((a, b) => a[0] - b[0]), [d1, p1] = ord[0], [d2, p2] = ord[1];
      G.hgt[k] = d1 + d2 > 0 ? ((p1.h || 0) * d2 + (p2.h || 0) * d1) / (d1 + d2) : p1.h || 0;
    }
    // then settled smooth, each clearing held at its height (a stretched sheet: over-relaxed averaging of each free
    // cell's walkable neighbours), so the slopes spread evenly along the paths with no steps
    const nb = [];
    for (let k = 0; k < N * N; k++) { if (!G.walk[k] || G.owner[k] >= 0) continue; const i = k % N, j = (k - i) / N, list = []; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (G.ok(a, b) && G.walk[G.idx(a, b)]) list.push(G.idx(a, b)); } if (list.length) nb.push([k, list]); }
    for (let it = 0; it < 500; it++) for (const [k, list] of nb) { let sum = 0; for (const m of list) sum += G.hgt[m]; G.hgt[k] += 1.85 * (sum / list.length - G.hgt[k]); }
    const f = G.flood(new Uint8Array(N * N)); for (let k = 0; k < N * N; k++) if (!f[k]) G.walk[k] = 0;
  }

  // sunk roads (o.sink: { shapes, kinds, depth }): the roads of those shapes cut down into trenches, sloping up into each
  // clearing over 6 m (the flood above, and every check after, sees them)
  if (o.sink && o.sink.shapes.includes(shape) && !G.hgt) {
    const sunk = new Uint8Array(N * N);
    for (const p of paths) if (o.sink.kinds.includes(p.kind)) for (const q of p.pts) for (let j = C(q.z - q.w / 2); j <= C(q.z + q.w / 2); j++) for (let i = C(q.x - q.w / 2); i <= C(q.x + q.w / 2); i++) if (G.ok(i, j) && Math.hypot(W(i) - q.x, W(j) - q.z) <= q.w / 2) sunk[G.idx(i, j)] = 1;
    for (let k = 0; k < N * N; k++) if (G.owner[k] >= 0) sunk[k] = 0;
    const d = new Float32Array(N * N).fill(99), q = [];
    for (let k = 0; k < N * N; k++) if (G.walk[k] && !sunk[k]) { d[k] = 0; q.push(k); }
    for (let h = 0; h < q.length; h++) { const k = q[h], i = k % N, j = (k - i) / N; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (!G.ok(a, b)) continue; const m = G.idx(a, b); if (G.walk[m] && d[m] > d[k] + 1) { d[m] = d[k] + 1; q.push(m); } } }
    G.hgt = new Float32Array(N * N);
    for (let k = 0; k < N * N; k++) if (G.walk[k]) G.hgt[k] = -o.sink.depth * Math.min(1, d[k] / 6);
    const f = G.flood(new Uint8Array(N * N)); for (let k = 0; k < N * N; k++) if (!f[k]) G.walk[k] = 0;
  }
  // the clearings big enough for a boss's building or a square, biggest first
  const stops = S.nodes.filter((p) => !p.gate).sort((a, b) => b.r - a.r);
  const buildings = [], squares = {}, used = new Set();
  const rectAt = (cx, cz, w, d) => ({ x0: Math.round(cx - w / 2), x1: Math.round(cx - w / 2) + w, z0: Math.round(cz - d / 2), z1: Math.round(cz - d / 2) + d });
  const mark = (q, arr, v = 1) => G.rectCells(q, (k) => { arr[k] = v; });
  // doors: the sides whose ground just outside (2 m) is walkable and free, a door's width of it
  const doorSides = (q) => ['n', 's', 'e', 'w'].filter((s) => {
    const strip = s === 'n' ? { x0: q.x0 + 1, x1: q.x1 - 1, z0: q.z0 - 2.5, z1: q.z0 } : s === 's' ? { x0: q.x0 + 1, x1: q.x1 - 1, z0: q.z1, z1: q.z1 + 2.5 } : s === 'w' ? { x0: q.x0 - 2.5, x1: q.x0, z0: q.z0 + 1, z1: q.z1 - 1 } : { x0: q.x1, x1: q.x1 + 2.5, z0: q.z0 + 1, z1: q.z1 - 1 };
    const y = G.baseH(q) ?? 0;
    let free = 0, all = 0; G.rectCells(strip, (k) => { all++; if (G.walk[k] && !G.bld[k] && (!G.hgt || Math.abs(G.hgt[k] - y) < 0.4)) free++; });
    return all > 0 && free / all > 0.6;
  });
  // the boss's three buildings, each in a big clearing (shuffled about its middle until it fits)
  for (const [key, kind, h, w, d] of o.bossKinds) {
    let put = null;
    for (const p of stops) {
      if (used.has(p)) continue;
      for (let t = 0; t < 60 && !put; t++) {
        const q = rectAt(p.x + G.rand(-6, 6), p.z + G.rand(-6, 6), w, d);
        if (!G.allWalk(q, 0)) continue;
        const sides = doorSides(q); if (sides.length < 2) continue;
        put = { key, kind, h, ...q, sides, y: G.baseH(q) ?? 0 };
      }
      if (put) { used.add(p); break; }
    }
    if (!put) return { ok: false };
    mark(put, G.bld); if (G.hgt) G.rectCells(put, (k) => { G.hgt[k] = put.y; }); buildings.push(put);
  }
  // the squares: open ground at the middle of the next clearings
  for (const key of o.squares) {
    let q = null;
    for (const p of stops) {
      if (used.has(p)) continue;
      for (let t = 0; t < 30 && !q; t++) { const c = rectAt(p.x + G.rand(-3, 3), p.z + G.rand(-3, 3), G.int(10, 12), G.int(10, 11)); if (G.allWalk(c, 0)) q = c; }
      if (q) { used.add(p); break; }
    }
    if (!q) return { ok: false };
    squares[key] = q; mark(q, G.res);
  }
  // keep the gate's mouth and a ring round each square clear, and check what must stay reachable
  mark({ x0: -5, x1: 5, z0: 36, z1: 48 }, G.res);
  for (const q of Object.values(squares)) mark({ x0: q.x0 - 1.5, x1: q.x1 + 1.5, z0: q.z0 - 1.5, z1: q.z1 + 1.5 }, G.res);
  const targets = [...stops.map((p) => [p.x, p.z]), ...Object.values(squares).map((q) => [(q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2])];
  const reachAll = (extra = []) => {
    const grow = new Uint8Array(G.bld); // (a building's footprint and a cell round it: room to pass)
    for (let k = 0; k < N * N; k++) if (G.bld[k]) { const i = k % N, j = (k - i) / N; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (G.ok(i + di, j + dj)) grow[G.idx(i + di, j + dj)] = 1; }
    const f = G.flood(grow);
    // (a clearing taken by a building is reached by its doors instead)
    return [...targets.filter(([x, z]) => !G.bld[G.idx(C(x), C(z))]), ...extra].every(([x, z]) => { for (const [dx, dz] of [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) { const i = C(x + dx), j = C(z + dz); if (G.ok(i, j) && f[G.idx(i, j)]) return true; } return false; });
  };
  const doorFront = (b, s, t) => { const al = s === 'n' || s === 's', a = al ? b.x0 + (b.x1 - b.x0) * t : b.z0 + (b.z1 - b.z0) * t, line = s === 'n' ? b.z0 - 2 : s === 's' ? b.z1 + 2 : s === 'w' ? b.x0 - 2 : b.x1 + 2; return al ? [a, line] : [line, a]; };
  for (const b of buildings) b.doors = G.shuffle([...b.sides]).slice(0, b.kind === 'chapel' || b.kind === 'pumphall' ? 2 : 3).map((s) => [s, +G.rand(0.3, 0.7).toFixed(2), b.kind === 'works' || b.kind === 'station' || b.kind === 'sluice' || b.kind === 'pumphall' ? 3.2 : 2.6]);
  const fronts = () => buildings.flatMap((b) => b.doors.map((d) => doorFront(b, d[0], d[1])));
  if (!reachAll(fronts())) return { ok: false };

  // the houses: wherever one fits on free ground, backed against the outside if it can be, its doors onto the open;
  // kept only if everything stays reachable
  const want = G.int(o.houses[0], o.houses[1]);
  let hn = 0;
  for (let t = 0; t < 1400 && hn < want; t++) {
    const w = G.int(o.houseSize[0], o.houseSize[1]), d = G.int(o.houseSize[0], o.houseSize[1] - 1);
    let best = null;
    for (let k = 0; k < 8; k++) { // (the best of a few spots: the one set deepest into the outside, its front on the open)
      const i = G.int(4, N - 4 - w), j = G.int(4, N - 4 - d), q = { x0: O + i, x1: O + i + w, z0: O + j, z1: O + j + d };
      let open = 0, all = 0, bad = false;
      G.rectCells(q, (m) => { all++; if (G.res[m] || G.bld[m]) bad = true; if (G.walk[m]) open++; });
      if (bad || open < all * 0.3) continue; // (at least a third of it on the ground: a house cut into the street's edge)
      if (G.baseH(q) == null) continue; // (never across a slope or a ledge)
      const sides = doorSides(q); if (!sides.length) continue;
      const back = all - open + (open === all ? -99 : 0) + G.r(); // (deepest in first; one standing free in a clearing last)
      if (!best || back > best.back) best = { q, back, sides };
    }
    if (!best) continue;
    const q = best.q, sides = best.sides;
    const ruin = G.chance(o.ruin), b = { key: 'h' + hn, house: true, kind: o.houseKind(G), ...q, sides, ruin };
    b.doors = G.shuffle([...sides]).slice(0, G.chance(0.45) && sides.length > 1 ? 2 : 1).map((s) => (ruin ? [s, +G.rand(0.3, 0.7).toFixed(2), 3] : [s, +G.rand(0.3, 0.7).toFixed(2)]));
    if (!ruin) b.h = G.chance(0.5) ? +G.rand(6.4, 7.6).toFixed(1) : +G.rand(4, 4.6).toFixed(1);
    b.y = G.baseH(q);
    const was = [], wasH = []; G.rectCells(q, (m) => { was.push(G.walk[m]); wasH.push(G.hgt ? G.hgt[m] : 0); G.walk[m] = 1; if (G.hgt) G.hgt[m] = b.y; }); // (the ground under it, now its floor)
    mark(q, G.bld);
    if (!reachAll(fronts().concat(b.doors.map((dd) => doorFront(b, dd[0], dd[1]))))) { mark(q, G.bld, 0); let n = 0; G.rectCells(q, (m) => { G.walk[m] = was[n]; if (G.hgt) G.hgt[m] = wasH[n]; n++; }); continue; }
    buildings.push(b); hn++;
  }
  // the vaults: houses with a way down, a second door where there's another open side
  const vb = G.shuffle(buildings.filter((b) => b.house && b.sides.length > 1)).slice(0, 3);
  const vNeed = o.vaults ?? 3;
  for (const b of vb) if (b.doors.length < 2) { const s2 = b.sides.find((s) => !b.doors.some((d) => d[0] === s)); b.doors.push(b.ruin ? [s2, 0.5, 3] : [s2, 0.5]); }
  if (vb.length < vNeed || !reachAll(fronts())) return { ok: false };

  // the streets the gangs loiter in: stretches of the paths
  const streets = [];
  for (const p of G.shuffle([...paths])) for (let k = 4; k < p.pts.length - 4 && streets.length < 12; k += 12) {
    const a = p.pts[k], c = p.pts[Math.min(p.pts.length - 1, k + 6)], q = { x0: Math.min(a.x, c.x) - 1.5, x1: Math.max(a.x, c.x) + 1.5, z0: Math.min(a.z, c.z) - 1.5, z1: Math.max(a.z, c.z) + 1.5 };
    if (G.allWalk(q, 0)) streets.push({ ...q, alongX: q.x1 - q.x0 > q.z1 - q.z0 });
  }
  // the walk mask and how far each outside cell is from the ground (for the outside's heights and dressing)
  const dist = new Float32Array(N * N).fill(99), near = new Float32Array(N * N), q = [];
  for (let k = 0; k < N * N; k++) if (G.walk[k]) { dist[k] = 0; near[k] = G.hgt ? G.hgt[k] : 0; q.push(k); }
  for (let h = 0; h < q.length; h++) { const k = q[h], i = k % N, j = (k - i) / N; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (!G.ok(a, b)) continue; const m = G.idx(a, b); if (dist[m] > dist[k] + 1) { dist[m] = dist[k] + 1; near[m] = near[k]; q.push(m); } else if (dist[m] === dist[k] + 1 && near[k] > near[m]) near[m] = near[k]; } }
  return { ok: true, shape, G, nodes: S.nodes, stops, core: S.core, paths, walk: G.walk, bld: G.bld, dist, near, hgt: G.hgt || null, buildings, squares, streets, N, O,
    vaults: vb.map((b) => b.key), noise: (x, z) => G.noise(x, z), rand: () => G.r() };
}

// a cell's middle, and which cell a point's in (procmaps.js)
export const cellX = W, cellOf = C, GRID_N = N, GRID_O = O;
