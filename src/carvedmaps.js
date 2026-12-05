// Ashfall Ward and the Sump Lines carved along a layout graph every raid (mapgraph.js; 2026-12-05): the ground you
// can walk is the shape the raid's layout drew (a ring, a winding road, a fork, a horseshoe, twin lanes, islands),
// everything else the area's own outside, raised round it on a height map (terrain.js field) and dressed:
//   Ashfall Ward  - heaps of collapsed rubble and burned-out blocks: broken walls, charred beams, the odd facade
//                   still standing; houses (half of them broken) lining the streets, backed against the rubble.
//   The Sump Lines - grassy embankments and drowned ground: green toxic water all round the islands, or a drowned
//                   basin in the ring's middle; the twin lanes and the ring's road sunk 2.4 m into trenches; dead
//                   trees and reeds; every house a roofless ruin.
// Their squares, buildings, chests, shrines and basements are the area's own (ward.js, cut.js, procmaps.js).
import * as THREE from 'three';
import { City, GRID } from './city.js';
import { WARD } from './ward.js';
import { CUT } from './cut.js';
import { ProcWard, ProcSump } from './procmaps.js';
import { carve, cellX, GRID_N as N, GRID_O as O } from './mapgraph.js';
import { candles, bones, corpse, crows, cart } from './decor.js';

const { vh } = GRID;
export const RECIPE = {
  ward: { shapes: ['winding', 'ring', 'fork', 'horseshoe'], width: { road: 7.5, lane: 5, causeway: 4 }, amp: 7, houses: [18, 26], houseSize: [7, 11], ruin: 0.5,
    bossKinds: [['works', 'works', 8, 18, 13], ['barracks', 'barracks', 5, 15, 12], ['chapel', 'chapel', 9, 18, 12]], squares: ['market', 'plaza', 'cemetery', 'garden'], houseKind: () => undefined },
  sump: { shapes: ['islands', 'ring', 'twin'], width: { road: 6.5, lane: 5, causeway: 4.5 }, amp: 5, houses: [10, 15], houseSize: [6, 10], ruin: 1,
    bossKinds: [['station', 'station', 7, 22, 11], ['cathedral', 'pumphall', 9, 17, 15], ['sluice', 'sluice', 7, 20, 12]], squares: ['allot', 'turntable', 'cutmid', 'basin'], houseKind: (G) => (G.chance(0.35) ? 'shed' : 'shanty') },
};

// the carved layout as the city's plan (ward.js plan reads it): a big building's dividing wall well off its middle,
// its doors kept clear of it
function toPlan(Cv, base, seed) {
  const buildings = Cv.buildings.map((b) => {
    let part;
    if (b.key[0] !== 'h' && b.kind !== 'chapel' && b.kind !== 'pumphall') {
      const along = b.x1 - b.x0 >= b.z1 - b.z0;
      part = along ? { axis: 'z', at: Math.round(b.x0 + (b.x1 - b.x0) * 0.75), t: 0.3, w: 3 } : { axis: 'x', at: Math.round(b.z0 + (b.z1 - b.z0) * 0.75), t: 0.3, w: 3 };
      for (const d of b.doors) { const across = part.axis === 'z' ? d[0] === 'n' || d[0] === 's' : d[0] === 'w' || d[0] === 'e'; if (across) d[1] = Math.min(d[1], 0.5); }
    }
    return { key: b.key, kind: b.kind, x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, doors: b.doors, h: b.h, ruin: b.ruin || undefined, part };
  });
  return { ...base, seed, buildings, vaults: Cv.vaults, squares: Object.keys(Cv.squares), squareAt: Object.fromEntries(Object.entries(Cv.squares).map(([k, q]) => [k, [q.x0, q.x1, q.z0, q.z1]])) };
}

// ---------- what both build: the outside's heights, its paint and dressing, props on the ground ----------
const Carved = (Base, key) => class extends Base {
  plan() {
    this.Cv = carve((this.seed * 7 + (key === 'ward' ? 0xa5f4 : 0x50b1)) >>> 0, RECIPE[key]);
    this.L = toPlan(this.Cv, key === 'ward' ? WARD : CUT, (this.seed * 13 + 0x5eed) >>> 0);
    Base.prototype.__proto__.plan.call(this); // (ward.js: the free plan, from L)
  }
  streets() { return this.Cv.streets; }

  // each cell's height: the ground (sunk where a trench runs), or the outside
  heights() {
    const Cv = this.Cv, h = new Array(N * N);
    for (let k = 0; k < N * N; k++) { const i = k % N, j = (k - i) / N; h[k] = Cv.walk[k] ? this.groundH(k, i, j) : this.outsideH(k, cellX(i), cellX(j)); }
    return h;
  }
  groundH() { return 0; }

  laneWalls(w) {
    const T = w.terrain, Cv = this.Cv;
    this.at(w, 0, 0);
    this.H = this.heights();
    T.field(O, O, 1, N, N, this.H, { look: this.edgeLook, ivy: 0.4, cap: false });
    this.terrainGroup(w);
    this.water?.(w);
    this.paintGround(w);
    this.dressOutside(w);
    this.dressGround(w);
  }
  // a spot on the open ground: walkable, not under a building, clear of doorways and squares and the gate's mouth
  openAt(x, z, gap = 1.5) {
    const Cv = this.Cv, ci = (v) => Math.floor(v - O);
    for (const [dx, dz] of [[0, 0], [gap, 0], [-gap, 0], [0, gap], [0, -gap]]) { const i = ci(x + dx), j = ci(z + dz); if (i < 0 || j < 0 || i >= N || j >= N) return false; const k = j * N + i; if (!Cv.walk[k] || Cv.bld[k]) return false; }
    if (Object.values(Cv.squares).some((q) => x > q.x0 - 1.5 && x < q.x1 + 1.5 && z > q.z0 - 1.5 && z < q.z1 + 1.5)) return false;
    if (Math.abs(x) < 6 && z > 34) return false;
    for (const b of Cv.buildings) for (const d of b.doors) { const al = d[0] === 'n' || d[0] === 's', a = al ? b.x0 + (b.x1 - b.x0) * d[1] : b.z0 + (b.z1 - b.z0) * d[1], line = d[0] === 'n' ? b.z0 : d[0] === 's' ? b.z1 : d[0] === 'w' ? b.x0 : b.x1; const px = al ? a : line, pz = al ? line : a; if (Math.hypot(px - x, pz - z) < 3.4) return false; }
    return true;
  }
  // the stops no building or square took: room for a set piece
  freeStops() { const Cv = this.Cv; return Cv.stops.filter((p) => this.openAt(p.x, p.z, 3.5)); }
  dressGround(w) {
    const Cv = this.Cv, R = Cv.rand;
    // the squares' own (procmaps.js), then the set pieces in the free clearings
    for (const [key, q] of Object.entries(Cv.squares)) this.dressProp(w, { kind: this.squareKind(key), x0: q.x0, x1: q.x1, z0: q.z0, z1: q.z1 });
    const pieces = this.setPieces, free = this.freeStops();
    free.forEach((p, n) => this.setPiece(w, pieces[n % pieces.length], p.x, p.z, R));
    // small things about the open ground
    for (const [kind, n] of this.scatter) for (let k = 0, t = 0; k < n && t < n * 12; t++) {
      const x = -44 + R() * 88, z = -44 + R() * 88;
      if (!this.openAt(x, z)) continue;
      this.dressProp(w, { kind, x: +x.toFixed(2), z: +z.toFixed(2), ry: R() * 6.28, s: 0.7 + R() * 0.5 }); k++;
    }
  }
};

// ======================= ASHFALL WARD =======================
export class CarvedWard extends Carved(ProcWard, 'ward') {
  get edgeLook() { return 'brick'; }
  get setPieces() { return ['gallows', 'pyre', 'well', 'wreck']; }
  get scatter() { return [['corpse', 4], ['crows', 5], ['bones', 6], ['sacks', 5], ['blood', 6], ['stake', 3], ['puddle', 8], ['bush', 6]]; }
  squareKind(k) { return { market: 'market', plaza: 'saint', cemetery: 'graves', garden: 'garden' }[k]; }
  // rubble heaped 2.4 m and more over the streets, higher the further in
  outsideH(k, x, z) { return +(2.4 + 1.2 * (this.Cv.noise(x * 3, z * 3) * 0.5 + 0.5) + Math.min(this.Cv.dist[k] - 1, 5) * 0.28).toFixed(2); }

  paintGround(w) {
    const Cv = this.Cv, P = (s, x0, x1, z0, z1, o) => w.paint({ x0, x1, z0, z1 }, s, o), Cc = (s, cx, cz, r, o) => w.paint({ cx, cz, r }, s, o);
    P('dirt', -50, 50, -50, 50, { amount: 0.8, edge: 2 });
    for (const p of Cv.paths) for (let k = 0; k < p.pts.length; k += 2) { const q = p.pts[k]; Cc(p.kind === 'road' ? 'cobble' : 'dirt', q.x, q.z, q.w / 2, { edge: 0.8, amount: 0.85 }); }
    for (const s of Cv.stops) Cc('cobble', s.x, s.z, s.r * 0.8, { edge: 1.5, amount: 0.75 });
    const sq = this.L.squareAt;
    if (sq.market) P('flag', ...sq.market, { edge: 0.7 }); if (sq.plaza) P('flag', ...sq.plaza, { edge: 0.6 });
    if (sq.cemetery) P('grass', ...sq.cemetery, { edge: 2 }); if (sq.garden) P('grass', ...sq.garden, { edge: 1.6 });
    for (const b of this.buildings) if (!b.yard) P('flag', b.x0 + 0.2, b.x1 - 0.2, b.z0 + 0.2, b.z1 - 0.2, { edge: 0.05 });
    for (let k = 0; k < N * N; k += 7) if (Cv.dist[k] === 1 && vh(k, 3) < 0.25) { const i = k % N, j = (k - i) / N; Cc('grass', cellX(i), cellX(j), 1.6, { edge: 1.2, amount: 0.7 }); } // (weeds along the rubble's foot)
  }
  // on the rubble: broken walls and stubs of brick, charred beams, stones; deeper in, a facade still standing
  dressOutside(w) {
    const Cv = this.Cv, S = this.S, M = w.mats;
    for (let k = 0; k < N * N; k++) {
      const d = Cv.dist[k]; if (d < 1 || d > 7) continue;
      const i = k % N, j = (k - i) / N, x = cellX(i), z = cellX(j), q = vh(x, z, 21);
      this.at(w, x, z);
      if (d <= 2 && q < 0.09) { const len = 1.2 + vh(x, z, 2) * 1.6, hh = 0.8 + vh(z, x, 3) * 1.8; w.box(len, hh, 0.45, vh(x, z, 4) < 0.5 ? S.brick : S.stone, x, hh / 2 - 0.2, z, vh(x, z, 5) * 3.1); }
      else if (d <= 3 && q < 0.15) { const m = w.box(3 + vh(x, z, 6) * 2, 0.24, 0.24, M.logDark, x, 0.3, z, vh(x, z, 7) * 3.1); m.rotation.z = (vh(z, x, 8) - 0.5) * 0.6; }
      else if (q < 0.24) w.rock(x, z, 0.35 + vh(x, z, 9) * 0.5, vh(x, z, 10) < 0.6);
      else if (d >= 4 && q > 0.985) { // a facade still standing in the ruin
        const wd = 3.5 + vh(x, z, 11) * 3, hh = 4 + vh(z, x, 12) * 4, ry = vh(x, z, 13) < 0.5 ? 0 : Math.PI / 2, mat = this.facade[Math.floor(vh(x, z, 14) * 4)];
        const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
        const box = (W, H, D, m, px, py, pz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), m); o.position.set(px, py, pz); g.add(o); };
        box(wd, hh, 0.5, mat, 0, hh / 2 - 0.3, 0);
        for (let y = 1.6; y < hh - 1; y += 2.6) for (let a = -wd / 2 + 1; a < wd / 2 - 0.6; a += 1.8) box(0.8, 1.1, 0.56, M.logDark, a + 0.4, y, 0);
        w.add(g);
      }
    }
  }
  setPiece(w, kind, x, z, R) {
    const S = this.S, M = w.mats;
    this.at(w, x, z);
    if (kind === 'gallows') { // a gallows with its dead, crows on the beam
      for (const s of [-1, 1]) w.box(0.3, 4.2, 0.3, S.timber, x + s * 2, 2.1, z); w.box(4.6, 0.3, 0.3, S.timber, x, 4.2, z);
      for (const s of [-1, 0.6]) { w.box(0.04, 1.2, 0.04, M.rope || S.timber, x + s, 3.5, z); w.box(0.5, 1.4, 0.35, M.cloth, x + s, 2.3, z); }
      w.box(5.2, 0.5, 2.4, S.timber, x, 0.25, z); w.solids.push({ x0: x - 2.6, x1: x + 2.6, z0: z - 1.2, z1: z + 1.2 }); crows(w, x, z - 1.5, 4);
    } else if (kind === 'pyre') { // a burned-out pyre, a stake in it, still smouldering
      for (let k = 0; k < 9; k++) { const a = k / 9 * 6.28; const m = w.box(2.4, 0.22, 0.22, M.logDark, x + Math.cos(a) * 0.6, 0.25 + (k % 3) * 0.2, z + Math.sin(a) * 0.6, a); void m; }
      w.box(0.25, 3.2, 0.25, M.logDark, x, 1.6, z); w.box(1.6, 0.06, 1.6, M.ash, x, 0.05, z); w.box(0.5, 0.12, 0.1, M.glowAmber, x + 0.3, 0.3, z + 0.2);
      w.lights.push({ x, y: 0.8, z, color: 0xff6a2a, power: 3, range: 6, src: {} }); w.ob(x, z, 1.4); bones(w, x + 1.5, z + 1);
    } else if (kind === 'well') { // a dry well and its winch, a cart left by it
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; w.box(0.7, 0.8, 0.35, S.stone, x + Math.cos(a) * 1.1, 0.4, z + Math.sin(a) * 1.1, -a); }
      for (const s of [-1, 1]) w.box(0.14, 2.0, 0.14, S.timber, x + s * 1.2, 1.0, z); w.box(2.6, 0.14, 0.14, S.timber, x, 2.0, z); w.ob(x, z, 1.5);
      cart(w, x + 3.2, z + 0.5, R() * 6); candles(w, x - 1.5, z + 1.6, 3);
    } else { // a wreck of carts and crates across half the clearing, the dead behind it
      for (let k = 0; k < 3; k++) { const a = R() * 6.28, d = 1.5 + k; cart(w, x + Math.cos(a) * d, z + Math.sin(a) * d, a); }
      for (let k = 0; k < 4; k++) w.crate(x + (R() - 0.5) * 4, z + (R() - 0.5) * 4, 0.7);
      corpse(w, x + 1, z - 2, R() * 6); crows(w, x, z, 3);
    }
  }
}

// ======================= THE SUMP LINES =======================
export class CarvedSump extends Carved(ProcSump, 'sump') {
  get edgeLook() { return 'earth'; }
  get setPieces() { return ['pumpwreck', 'carriage', 'pipestack']; }
  get scatter() { return [['corpse', 4], ['crows', 5], ['bones', 6], ['crate', 6], ['rock', 8], ['bush', 10], ['deadtree', 4]]; }
  squareKind(k) { return { allot: 'allotment', turntable: 'turntable', cutmid: 'yardjunk', basin: 'yardjunk' }[k]; }
  // what's water: all round the islands near the ground, the ring's drowned middle
  isWater(k, x, z) {
    const Cv = this.Cv;
    if (Cv.shape === 'islands') return Cv.dist[k] <= 10;
    if (Cv.shape === 'ring' && Cv.core) return ((x - Cv.core.x) / Cv.core.rx) ** 2 + ((z - Cv.core.z) / Cv.core.rz) ** 2 < 1.15;
    return false;
  }
  outsideH(k, x, z) { if (this.isWater(k, x, z)) return -0.8; return +(1.3 + 1.2 * (this.Cv.noise(x * 2, z * 2) * 0.5 + 0.5) + Math.min(this.Cv.dist[k], 6) * 0.2).toFixed(2); }
  // the ring's road and the twin lanes sunk into trenches 2.4 m down, sloping up into each clearing and away from
  // every building (6 m ramps)
  heights() {
    const Cv = this.Cv, sunkShape = Cv.shape === 'ring' || Cv.shape === 'twin';
    if (sunkShape) {
      const sunk = new Uint8Array(N * N), ci = (v) => Math.floor(v - O);
      for (const p of Cv.paths) if (p.kind === 'road') for (const q of p.pts) for (let j = ci(q.z - q.w / 2); j <= ci(q.z + q.w / 2); j++) for (let i = ci(q.x - q.w / 2); i <= ci(q.x + q.w / 2); i++) if (i >= 0 && j >= 0 && i < N && j < N && Math.hypot(cellX(i) - q.x, cellX(j) - q.z) <= q.w / 2) sunk[j * N + i] = 1;
      for (const s of [...Cv.stops, ...Cv.nodes]) for (let j = ci(s.z - s.r); j <= ci(s.z + s.r); j++) for (let i = ci(s.x - s.r); i <= ci(s.x + s.r); i++) if (i >= 0 && j >= 0 && i < N && j < N && Math.hypot(cellX(i) - s.x, cellX(j) - s.z) <= s.r * 0.95) sunk[j * N + i] = 0;
      for (let k = 0; k < N * N; k++) if (Cv.bld[k]) { const i = k % N, j = (k - i) / N; for (let b = j - 3; b <= j + 3; b++) for (let a = i - 3; a <= i + 3; a++) if (a >= 0 && b >= 0 && a < N && b < N) sunk[b * N + a] = 0; }
      // how far each sunk cell is (over the ground) from ground that isn't
      const d = new Float32Array(N * N).fill(99), q = [];
      for (let k = 0; k < N * N; k++) if (Cv.walk[k] && !sunk[k]) { d[k] = 0; q.push(k); }
      for (let h = 0; h < q.length; h++) { const k = q[h], i = k % N, j = (k - i) / N; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= N || b >= N) continue; const m = b * N + a; if (Cv.walk[m] && d[m] > d[k] + 1) { d[m] = d[k] + 1; q.push(m); } } }
      this.sunkD = d;
    } else this.sunkD = null;
    return super.heights();
  }
  groundH(k) { return this.sunkD ? -2.4 * Math.min(1, this.sunkD[k] / 6) : 0; }
  // the water: still green, a cell of it you can't walk into (a solid), lying in its hollow
  water(w) {
    const Cv = this.Cv, mat = (this.toxic ||= new THREE.MeshLambertMaterial({ color: 0x16301a, emissive: 0x0e3a18, transparent: true, opacity: 0.9, flatShading: true }));
    for (let j = 0; j < N; j++) {
      let a = -1;
      for (let i = 0; i <= N; i++) {
        const k = j * N + i, wet = i < N && !Cv.walk[k] && this.H[k] < -0.5;
        if (wet && a < 0) a = i;
        if (!wet && a >= 0) {
          const x0 = O + a, x1 = O + i, z0 = O + j, z1 = z0 + 1;
          w.solids.push({ x0, x1, z0, z1 });
          this.at(w, (x0 + x1) / 2, z0 + 0.5);
          const m = w.box(x1 - x0 + 0.02, 0.04, 1.02, mat, (x0 + x1) / 2, 0.5, z0 + 0.5); void m; // (lifted onto its floor, -0.8: the surface 0.3 m under the bank)
          a = -1;
        }
      }
    }
  }
  paintGround(w) {
    const Cv = this.Cv, P = (s, x0, x1, z0, z1, o) => w.paint({ x0, x1, z0, z1 }, s, o), Cc = (s, cx, cz, r, o) => w.paint({ cx, cz, r }, s, o);
    P('grass', -50, 50, -50, 50, { amount: 0.7, edge: 3 });
    for (const p of Cv.paths) for (let k = 0; k < p.pts.length; k += 2) { const q = p.pts[k]; Cc(this.sunkD && p.kind === 'road' ? 'cobble' : 'dirt', q.x, q.z, q.w / 2, { edge: 0.8, amount: 0.8 }); }
    for (const s of Cv.stops) Cc('dirt', s.x, s.z, s.r * 0.7, { edge: 2, amount: 0.6 });
    const sq = this.L.squareAt;
    for (const k of Object.keys(sq)) P(k === 'allot' ? 'dirt' : 'flag', ...sq[k], { edge: 0.8 });
    for (const b of this.buildings) P('flag', b.x0 + 0.2, b.x1 - 0.2, b.z0 + 0.2, b.z1 - 0.2, { edge: 0.05 });
    for (let k = 0; k < N * N; k += 5) if (this.H[k] < -0.5 && Cv.dist[k] === 1) { const i = k % N, j = (k - i) / N; Cc('grime', cellX(i), cellX(j), 1.4, { edge: 1 }); }
  }
  // on the embankments: dead trees, briars, stones, rusting pipe; reeds along every shore
  dressOutside(w) {
    const Cv = this.Cv, K = this.K, F = (o) => w.flora.push(o);
    for (let k = 0; k < N * N; k++) {
      const d = Cv.dist[k]; if (d < 1 || d > 8) continue;
      const i = k % N, j = (k - i) / N, x = cellX(i), z = cellX(j), q = vh(x, z, 31), wet = this.H[k] < -0.5;
      if (wet) { if (d <= 2 && q < 0.12) F({ kind: 'bush', x, z, n: 2 + Math.floor(vh(x, z, 2) * 3) }); continue; }
      this.at(w, x, z);
      if (q < 0.035 && d >= 2) F({ kind: 'tree', x, z, s: 0.8 + vh(x, z, 3) * 0.5, dead: vh(z, x, 4) < 0.7 });
      else if (q < 0.1) F({ kind: 'bush', x, z, n: 3 + Math.floor(vh(x, z, 5) * 3) });
      else if (q < 0.15) w.rock(x, z, 0.4 + vh(x, z, 6) * 0.6, vh(x, z, 7) < 0.5);
      else if (q > 0.993) { const m = w.cyl(0.5, 0.5, 4, K.rust, x, 0.3, z, 8); m.rotation.z = Math.PI / 2; m.rotation.y = vh(x, z, 8) * 3; }
    }
  }
  setPiece(w, kind, x, z, R) {
    const K = this.K, M = w.mats;
    this.at(w, x, z);
    if (kind === 'pumpwreck') { // a drowned pump's housing, its wheel and pipes
      w.box(3.2, 2.2, 2.4, K.rust, x, 1.1, z); w.cyl(1.0, 1.0, 0.3, K.iron, x + 2, 1.2, z, 10).rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) w.box(0.4, 0.4, 3, K.rustDk, x + s * 0.8, 0.3, z + 2.5);
      w.solids.push({ x0: x - 1.7, x1: x + 1.7, z0: z - 1.3, z1: z + 1.3 }); bones(w, x - 2, z + 1);
    } else if (kind === 'carriage') { // a derailed carriage on its side, windows black
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = R() * 3;
      const b = (W, H, D, m, px, py, pz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), m); o.position.set(px, py, pz); g.add(o); };
      b(2.2, 2.6, 8, K.rust, 0, 1.1, 0); for (let a = -3; a <= 3; a += 1.6) b(2.24, 0.7, 1.0, M.logDark, 0, 1.6, a); b(2.4, 0.15, 8.2, K.tinDk, 0, 2.45, 0);
      w.add(g); w.ob(x, z, 3.2); crows(w, x, z, 3);
    } else { // a stack of great pipes, one fallen off
      for (let k = 0; k < 3; k++) { const m = w.cyl(0.6, 0.6, 5, K.rust, x + (k - 1) * 1.25, 0.6, z, 8); m.rotation.z = Math.PI / 2; m.rotation.y = 0.2; }
      const m = w.cyl(0.6, 0.6, 5, K.rustDk, x, 1.6, z, 8); m.rotation.z = Math.PI / 2; m.rotation.y = 0.2;
      w.solids.push({ x0: x - 2.6, x1: x + 2.6, z0: z - 1.2, z1: z + 1.2 }); corpse(w, x + 2, z + 2, R() * 6);
    }
  }
}

City.MAPS.ward = CarvedWard;
City.MAPS.sump = CarvedSump;
