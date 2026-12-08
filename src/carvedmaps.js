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
import { NUM } from './scale.js';
import { City, GRID } from './city.js';
import { WARD } from './ward.js';
import { CUT } from './cut.js';
import { ProcWard, ProcSump, dressCommon } from './procmaps.js';
import { Hill, HILL } from './hill.js';
import { Lanternhold, LANTERNHOLD } from './lanternhold.js';
import { Wormways, WORMWAYS } from './wormways.js';
import { Glasshallow, GLASSHALLOW } from './glasshallow.js';
import { carve, cellX, GRID_N as N, GRID_O as O } from './mapgraph.js';
import { candles, bones, corpse, crows, cart } from './decor.js';

const { vh } = GRID;
export const RECIPE = {
  ward: { shapes: ['winding', 'ring', 'fork', 'horseshoe'], width: { road: 7.5, lane: 5, causeway: 4 }, amp: 7, houses: [18, 26], houseSize: [7, 11], ruin: 0.5,
    bossKinds: [['works', 'works', 8, 18, 13], ['barracks', 'barracks', 5, 15, 12], ['chapel', 'chapel', 9, 18, 12]], squares: ['market', 'plaza', 'cemetery', 'garden'], houseKind: () => undefined },
  sump: { shapes: ['islands', 'ring', 'twin'], width: { road: 6.5, lane: 5, causeway: 4.5 }, amp: 5, houses: [10, 15], houseSize: [6, 10], ruin: 1,
    bossKinds: [['station', 'station', 7, 22, 11], ['cathedral', 'pumphall', 9, 17, 15], ['sluice', 'sluice', 7, 20, 12]], squares: ['allot', 'turntable', 'cutmid', 'basin'], houseKind: (G) => (G.chance(0.35) ? 'shed' : 'shanty'),
    sink: { shapes: ['ring', 'twin'], kinds: ['road'], depth: 2.4 } }, // (the ring's road and the twin lanes sunk 2.4 m into trenches: mapgraph.js)
  // Saint Orsk's Spire: a pilgrim road climbing the hill, in switchbacks or by two roads from a fork; only the church's
  // buildings, chapels and cells and charnel houses on the bends
  spire: { shapes: ['switchback', 'pilgrim'], width: { road: 6.5, lane: 4.5, ramp: 6 }, amp: 5, houses: [9, 14], houseSize: [7, 10], ruin: 0.25,
    bossKinds: [['augury', 'augury', 7, 12, 11], ['nave', 'nave', 12, 18, 13], ['foundry', 'foundry', 8, 17, 12]], squares: ['pilgrim', 'garth', 'well', 'heights'],
    houseKind: (G) => G.pick(['chapelet', 'chapelet', 'cells', 'reliquary', 'ossuary', 'hostel', 'scriptorium']) },
  // Lanternhold: ledges stepping down the main shaft, or a road round and down the shaft's wall about its black pit
  lantern: { shapes: ['ledges', 'descent'], width: { road: 6.5, lane: 4.5, ramp: 6 }, amp: 4, houses: [13, 19], houseSize: [6, 10], ruin: 0.2,
    bossKinds: [['winding', 'winding', 8, 17, 12], ['chapel', 'lampchapel', 8, 15, 13], ['hall', 'hall', 7, 17, 12]], squares: ['landing', 'market', 'workings', 'pit'],
    houseKind: (G) => (G.chance(0.3) ? 'shed' : undefined) },
  // the Wormways: caverns joined by narrow bored tunnels that rise and fall, or one long gallery and its branches;
  // hardly a building: the tunnel-folk's shacks and the borers' cast shells
  worm: { shapes: ['warren', 'warren', 'winding'], width: { road: 5, lane: 4.2, tunnel: 4.4 }, amp: 8, houses: [4, 7], houseSize: [6, 9], ruin: 0.3,
    bossKinds: [['spiral', 'spiral', 7, 14, 12], ['grind', 'grind', 6, 12, 12], ['nest', 'nest', 6, 15, 13]], squares: ['farm', 'graveyard', 'junction', 'deep'],
    houseKind: (G) => (G.chance(0.5) ? 'shack' : 'shell') },
  // Glasshallow: terraces round the black lake, or islands of glass in it; the Glass-Wrights' few houses
  glass: { shapes: ['lakering', 'lakering', 'islands'], width: { road: 6.5, lane: 5, ramp: 6, causeway: 4.5 }, amp: 5, houses: [4, 7], houseSize: [7, 10], ruin: 0.15,
    bossKinds: [['hallm', 'hallm', 8, 15, 13], ['lens', 'lens', 11, 18, 13], ['veinaltar', 'veinaltar', 7, 15, 12]], squares: ['lakeside', 'gardens', 'terrace', 'vein'],
    houseKind: () => 'house' },
};

RECIPE.vigil = { ...RECIPE.sump, shapes: ['zigzag', 'zigzag', 'crater', 'fork', 'horseshoe'], width: { road: 5, lane: 4, causeway: 4 }, houses: [5, 8], houseSize: [5, 8], ruin: 0.6, sink: { shapes: ['zigzag', 'fork', 'horseshoe'], kinds: ['road'], depth: 2.4 } };
// the Foundry Nave: inside the colossus, a cathedral-forge: the long aisle and its chapels, the ring round the great
// furnace at the crossing, or the transepts forking to rejoin at the apse
RECIPE.nave = { ...RECIPE.worm, shapes: ['aisle', 'aisle', 'ring', 'fork'], width: { road: 6.5, lane: 4.5, tunnel: 4.4 }, amp: 3, houses: [4, 7], houseSize: [6, 9], ruin: 0.15 };
RECIPE.gantry = { ...RECIPE.spire, shapes: ['switchback', 'switchback', 'pilgrim'], width: { road: 5.5, lane: 4, ramp: 5 }, houses: [5, 8], houseSize: [5, 8], ruin: 0.2 };

// the carved layout as the city's plan (ward.js plan reads it): a big building's dividing wall well off its middle,
// its doors kept clear of it
function toPlan(Cv, base, seed) {
  const buildings = Cv.buildings.map((b) => {
    let part;
    if (!b.house && b.kind !== 'chapel' && b.kind !== 'pumphall') {
      const along = b.x1 - b.x0 >= b.z1 - b.z0;
      part = along ? { axis: 'z', at: Math.round(b.x0 + (b.x1 - b.x0) * 0.75), t: 0.3, w: 3 } : { axis: 'x', at: Math.round(b.z0 + (b.z1 - b.z0) * 0.75), t: 0.3, w: 3 };
      for (const d of b.doors) { const across = part.axis === 'z' ? d[0] === 'n' || d[0] === 's' : d[0] === 'w' || d[0] === 'e'; if (across) d[1] = Math.min(d[1], 0.5); }
    }
    return { key: b.key, kind: b.kind, x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, doors: b.doors, h: b.h, ruin: b.ruin || undefined, part };
  });
  return { ...base, seed, buildings, vaults: Cv.vaults, squares: Object.keys(Cv.squares), squareAt: Object.fromEntries(Object.entries(Cv.squares).map(([k, q]) => [k, [q.x0, q.x1, q.z0, q.z1]])) };
}

// ---------- what both build: the outside's heights, its paint and dressing, props on the ground ----------
const Carved = (Base, key, basePlan, salt) => class extends Base {
  plan() {
    this.Cv = carve((this.seed * 7 + salt) >>> 0, RECIPE[key]);
    this.L = toPlan(this.Cv, basePlan, (this.seed * 13 + 0x5eed) >>> 0);
    Base.prototype.__proto__.plan.call(this); // (ward.js: the free plan, from L)
  }
  streets() { return this.Cv.streets; }

  // each cell's height: the ground (sunk where a trench runs), or the outside
  // (outside that's water, or a sheer drop, lies below the ground beside it: this.wet, with a solid over each run of it
  // so nobody walks or falls in: water())
  heights() {
    const Cv = this.Cv, h = new Array(N * N); this.wet = new Uint8Array(N * N);
    for (let k = 0; k < N * N; k++) {
      const i = k % N, j = (k - i) / N, x = cellX(i), z = cellX(j);
      if (Cv.walk[k]) h[k] = this.groundH(k, i, j);
      else if (this.isWet?.(k, x, z)) { this.wet[k] = 1; h[k] = +(Cv.near[k] - this.wetDepth).toFixed(2); }
      else h[k] = this.outsideH(k, x, z);
    }
    return h;
  }
  groundH(k) { return this.Cv.hgt ? +this.Cv.hgt[k].toFixed(2) : 0; }
  get wetDepth() { return 0.9; }
  // the wet: a solid over each run of it along a row; on top, the water's surface 0.3 m under the bank (none over a
  // sheer drop: wetMat null)
  water(w) {
    const Cv = this.Cv, mat = this.wetMat;
    for (let j = 0; j < N; j++) {
      let a = -1;
      for (let i = 0; i <= N; i++) {
        const k = j * N + i, wet = i < N && this.wet[k];
        if (wet && a < 0) a = i;
        if (!wet && a >= 0) {
          const x0 = O + a, x1 = O + i, z0 = O + j;
          w.solids.push({ x0, x1, z0, z1: z0 + 1 });
          if (mat) { this.at(w, (x0 + x1) / 2, z0 + 0.5); w.box(x1 - x0 + 0.02, 0.04, 1.02, mat, (x0 + x1) / 2, this.wetDepth - 0.3, z0 + 0.5); }
          a = -1;
        }
      }
    }
  }
  // small things about the open ground, and anything the area's dressing doesn't know (procmaps.js)
  dressProp(w, p) { if (dressCommon(this, w, p)) return; this.dressSquare?.(w, p); }

  laneWalls(w) {
    const T = w.terrain, Cv = this.Cv;
    this.at(w, 0, 0);
    this.H = this.heights();
    T.field(O, O, 1, N, N, this.H, { look: this.edgeLook, ivy: this.edgeIvy ?? 0.4, cap: false });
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
    for (const [key, q] of Object.entries(Cv.squares)) this.dressProp(w, { kind: this.squareKind ? this.squareKind(key) : key, x0: q.x0, x1: q.x1, z0: q.z0, z1: q.z1 });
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
export class CarvedWard extends Carved(ProcWard, 'ward', WARD, 0xa5f4) {
  dressProp(w, p) { ProcWard.prototype.dressProp.call(this, w, p); }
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
export class CarvedSump extends Carved(ProcSump, 'sump', CUT, 0x50b1) {
  dressProp(w, p) { ProcSump.prototype.dressProp.call(this, w, p); }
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
    for (const p of Cv.paths) for (let k = 0; k < p.pts.length; k += 2) { const q = p.pts[k]; Cc(this.Cv.hgt && p.kind === 'road' ? 'cobble' : 'dirt', q.x, q.z, q.w / 2, { edge: 0.8, amount: 0.8 }); }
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

// ======================= THE VIGIL LINE =======================
export class CarvedVigil extends CarvedSump {
  plan() {
    this.Cv = carve((this.seed * 7 + 0x71611) >>> 0, RECIPE.vigil);
    this.L = toPlan(this.Cv, CUT, (this.seed * 13 + 0x5eed) >>> 0);
    this.L.shrines = { must: 'barrage', pool: ['elite', 'circle'] };
    for (const b of this.L.buildings) if (b.kind === 'shed' || b.kind === 'shanty') b.h = 2.7; // (dugouts: one low storey, half sunk in the snow)
    ProcSump.prototype.__proto__.plan.call(this);
  }
  get ground() { return 'vigil'; }
  isWater() { return false; }
  get edgeLook() { return 'earth'; }
  get edgeIvy() { return 0; }
  // its own cold daylight (the Sump's base lights it sickly green): used where the enhanced lighting's sky (lighting.js SKIES.r3a1) is off
  get sky() { return { hemi: 2.1, sun: 1.5, hemiColor: 0xb4c0cc, sunColor: 0xdfe8f4, fog: 0xa8b2bc }; }
  get scatter() { return [['corpse', 6], ['bones', 6], ['crate', 6], ['rock', 8], ['sacks', 5], ['stake', 4], ['crows', 3]]; }
  outsideH(k, x, z) { return +(1.2 + 1.2 * (this.Cv.noise(x * 2, z * 2) * 0.5 + 0.5)).toFixed(2); }
  paintGround(w) {
    const Cv = this.Cv, P = (s, x0, x1, z0, z1, o) => w.paint({ x0, x1, z0, z1 }, s, o), Cc = (s, cx, cz, r, o) => w.paint({ cx, cz, r }, s, o);
    P('snow', -50, 50, -50, 50, { amount: 0.9, edge: 3 });
    for (const p of Cv.paths) {
      if (p.kind === 'road') {
        for (let k = 0; k < p.pts.length; k += 2) { const q = p.pts[k]; Cc('packed', q.x, q.z, q.w / 2, { edge: 0.8, amount: 0.8 }); }
        for (let k = 1; k < p.pts.length; k += 2) { const q = p.pts[k]; Cc('boards', q.x, q.z, q.w / 4, { edge: 0.4, amount: 0.6 }); }
      } else {
        for (let k = 0; k < p.pts.length; k += 2) { const q = p.pts[k]; Cc('packed', q.x, q.z, q.w / 2, { edge: 0.8, amount: 0.7 }); }
      }
    }
    for (const s of Cv.stops) Cc('packed', s.x, s.z, s.r * 0.7, { edge: 2, amount: 0.6 });
    const sq = this.L.squareAt;
    for (const k of Object.keys(sq)) P('packed', ...sq[k], { edge: 0.8 });
    for (const b of this.buildings) P('boards', b.x0 + 0.2, b.x1 - 0.2, b.z0 + 0.2, b.z1 - 0.2, { edge: 0.05 });
    for (let k = 0; k < N * N; k += 14) if (!Cv.walk[k] && Cv.dist[k] > 2 && vh(k, 17) < 0.12) { const i = k % N, j = (k - i) / N; Cc('ice', cellX(i), cellX(j), 0.6, { edge: 1.5, amount: 0.5 }); }
  }
  // ---------- the buildings, re-dressed as a frozen siege line's dugouts and bunkers ----------
  // (the Sump's brick sheds, tin shanties, station, pump hall and sluice become timber dugouts with sandbag courses,
  //  a command post, a gun emplacement and a supply depot; every roof wears snow, this.V)
  get V2() { return (this.V ||= { snow: new THREE.MeshLambertMaterial({ color: 0xdfe4ea, flatShading: true }), bag: new THREE.MeshLambertMaterial({ color: 0xb8aa88, flatShading: true }), wire: new THREE.MeshLambertMaterial({ color: 0x2a2826, flatShading: true }) }); }
  get flagMat() { return (this.flagM ||= new THREE.MeshLambertMaterial({ color: 0x8a1a14, flatShading: true })); }
  buildingMats(w, b) {
    const K = this.K;
    return {
      station: { wall: K.concreteDk, trim: K.concreteDk }, pumphall: { wall: K.concrete, trim: K.concreteDk }, sluice: { wall: w.mats.logDark, trim: K.tinDk },
      shed: { wall: w.mats.logDark, trim: this.V2.bag }, shanty: { wall: w.mats.logDark, trim: this.V2.bag }, signal: { wall: K.tile, trim: K.iron },
      tunnel: { wall: K.rock, trim: K.rockDk },
    }[b.kind] || { wall: K.concrete, trim: K.iron };
  }
  windowMat(w, b, lit) { return b.kind === 'tunnel' ? this.K.rock : lit ? this.K.lamp : w.mats.logDark; }
  // sandbag courses on each outer wall: a course at the bottom and one at mid-height (the dugout's revetment)
  decorateBuilding(w, b, segs, wall, trim) {
    const V = this.V2;
    for (const s of segs) {
      if (!s.outer || s.door) continue;
      const out = s.outer === 's' || s.outer === 'e' ? 1 : -1, face = s.line + out * 0.29;
      const put = (a0, a1, y0, y1, mat, d = 0.08) => { const len = a1 - a0, hh = y1 - y0, mid = (a0 + a1) / 2; if (len <= 0.02 || hh <= 0.02) return; this.into(w, b.tall, () => (s.alongX ? w.box(len, hh, d, mat, mid, y0 + hh / 2, face) : w.box(d, hh, len, mat, face, y0 + hh / 2, mid))); };
      put(s.a0, s.a1, 0, 0.35, V.bag, 0.16);
      const mid = b.h * 0.5;
      if (mid > 0.7) put(s.a0, s.a1, mid - 0.175, mid + 0.175, V.bag, 0.16);
    }
  }
  // what stands on a roof (into the building's tall group): dugouts get a flat timber roof under snow, sandbags on
  // top and a stovepipe; the three boss buildings get their own dressings (below)
  roofDetail(w, b, W, D) {
    const K = this.K, M = w.mats, V = this.V2, y = b.h + 0.3, cx = b.cx, cz = b.cz;
    if (b.kind === 'tunnel') { w.box(W + 0.6, 0.6, D + 0.4, K.rockDk, cx, y, cz); return; }
    if (b.kind === 'shed' || b.kind === 'shanty') {
      // a flat roof of timber beams across the top, snow over the whole of it, a few sandbags and a stovepipe
      for (let x = b.x0 + 0.4; x < b.x1 - 0.2; x += 0.9) this.into(w, b.tall, () => w.box(0.24, 0.14, D + 0.2, M.logDark, x, y + 0.07, cz));
      w.box(W + 0.3, 0.15, D + 0.3, V.snow, cx, y + 0.22, cz);
      for (let k = 0; k < 3; k++) { const px = b.x0 + (0.25 + vh(cx + k, cz, 3) * 0.5) * W, pz = b.z0 + (0.25 + vh(cx, cz + k, 4) * 0.5) * D; this.into(w, b.tall, () => { w.box(0.7, 0.22, 0.35, V.bag, px, y + 0.4, pz, vh(px, pz, 5) * 1.2); w.box(0.7, 0.22, 0.35, V.bag, px + 0.1, y + 0.62, pz, vh(px, pz, 6) * 1.2); }); }
      const sx = b.x1 - 1, sz = b.z0 + 1;
      this.into(w, b.tall, () => { w.cyl(0.12, 0.12, 1.1, K.iron, sx, y + 0.85, sz, 6); w.cyl(0.15, 0.15, 0.1, M.glowAmber, sx, y + 1.42, sz, 6); });
      return;
    }
    if (b.kind === 'station') { // the command post: a signal mast and a red flag
      w.box(W + 0.3, 0.15, D + 0.3, V.snow, cx, y + 0.22, cz);
      const mx = b.x1 - 2, mz = b.z0 + 2;
      this.into(w, b.tall, () => { w.cyl(0.07, 0.09, 5, K.iron, mx, y + 2.5, mz, 6); w.box(0.9, 0.55, 0.05, this.flagMat, mx + 0.5, y + 4.6, mz); });
      return;
    }
    if (b.kind === 'pumphall') { // a gun emplacement: a low round turret with a long barrel pointing out, snow on top
      w.box(W + 0.3, 0.15, D + 0.3, V.snow, cx, y + 0.22, cz);
      const r = Math.min(W, D) * 0.28;
      this.into(w, b.tall, () => {
        w.cyl(r, r * 1.1, 1.1, K.concreteDk, cx, y + 0.85, cz, 12);
        w.cyl(r * 0.95, r * 0.95, 0.15, V.snow, cx, y + 1.47, cz, 12);
        w.box(0.3, 0.3, r * 2 + 3.2, K.iron, cx, y + 0.95, cz + r * 0.6);
      });
      return;
    }
    if (b.kind === 'sluice') { // a supply depot: a pitched tin roof under snow, crates by the walls
      for (let x = b.x0; x < b.x1 - 0.5; x += 3.2) { const m = w.box(3.3, 0.15, D + 0.3, K.tinDk, x + 1.6, y + 0.8, cz); m.rotation.z = 0.5; const s = w.box(3.3, 0.12, D + 0.2, V.snow, x + 1.6, y + 0.95, cz); s.rotation.z = 0.5; }
      for (const [px, pz] of [[b.x0 + 1, b.z0 + 1], [b.x1 - 1, b.z0 + 1.4], [b.x0 + 1.4, b.z1 - 1]]) this.into(w, b.tall, () => w.box(0.8, 0.8, 0.8, M.logDark, px, y + 0.7, pz, vh(px, pz, 7)));
      return;
    }
    if (b.kind === 'signal') { const m = w.box(W + 0.8, 0.2, D + 0.8, K.tileDk, cx, y + 0.5, cz); m.rotation.z = 0.25; w.box(0.3, 2.2, 0.3, K.iron, b.x1 + 0.4, y + 0.8, cz); }
  }
  get setPieces() { return ['fieldkitchen', 'riflechapel', 'gun', 'deadline']; }
  setPiece(w, kind, x, z, R) {
    const K = this.K, M = w.mats;
    this.at(w, x, z);
    if (kind === 'fieldkitchen') {
      w.box(2.4, 1.8, 1.2, K.rust, x, 0.9, z);
      w.box(1.2, 1.2, 1.2, K.iron, x, 1.8, z);
      w.cyl(0.6, 0.6, 0.8, K.iron, x, 2.4, z, 8);
      w.lights.push({ x, y: 2.4, z, color: 0xff6a2a, power: 2, range: 5, src: {} });
      w.crate(x + 1.5, z + 1.5, 0.8); w.crate(x - 1.5, z - 1.5, 0.7);
      w.solids.push({ x0: x - 1.2, x1: x + 1.2, z0: z - 0.6, z1: z + 0.6 });
    } else if (kind === 'riflechapel') {
      for (let k = 0; k < 8; k++) { const a = k / 8 * 6.28; w.box(0.1, 1.2, 0.1, M.logDark, x + Math.cos(a) * 1.5, 0.6, z + Math.sin(a) * 1.5); }
      w.box(0.8, 1.2, 0.8, K.concrete, x, 0.6, z);
      candles(w, x, z, 5);
      w.box(0.1, 1.5, 0.1, M.logDark, x + 2, 0.75, z);
      w.box(0.4, 0.2, 0.4, K.iron, x + 2, 1.5, z);
      w.ob(x, z, 2);
    } else if (kind === 'gun') {
      w.box(0.4, 0.4, 4, K.iron, x, 1.5, z);
      w.cyl(0.2, 0.2, 3, K.iron, x, 1.5, z + 3, 8).rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) w.cyl(0.6, 0.6, 0.2, M.logDark, x + s * 1.5, 0.6, z, 12).rotation.z = Math.PI / 2;
      w.box(1.5, 1.5, 1.5, M.logDark, x, 0.75, z);
      w.crate(x + 2, z + 2, 0.6); w.crate(x - 2, z - 2, 0.6);
      w.cyl(0.4, 0.4, 1.2, K.iron, x - 2.5, 0.6, z + 2.5, 8);
      w.lights.push({ x: x - 2.5, y: 1.2, z: z + 2.5, color: 0xff6a2a, power: 3, range: 6, src: {} });
      w.ob(x, z, 2.5);
    } else { // deadline
      for (let k = 0; k < 5; k++) {
        const px = x + (k - 2) * 1.5, pz = z;
        corpse(w, px, pz, R() * 6);
        crows(w, px, pz, 1);
      }
      w.solids.push({ x0: x - 3, x1: x + 3, z0: z - 1, z1: z + 1 });
    }
  }
  dressOutside(w) {
    const Cv = this.Cv, K = this.K;
    const V = (this.V ||= {
      snow: new THREE.MeshLambertMaterial({ color: 0xdfe4ea, flatShading: true }),
      bag: new THREE.MeshLambertMaterial({ color: 0xb8aa88, flatShading: true }),
      wire: new THREE.MeshLambertMaterial({ color: 0x2a2826, flatShading: true })
    });
    for (let k = 0; k < N * N; k++) {
      const d = Cv.dist[k]; if (d < 1 || d > 8) continue;
      const i = k % N, j = (k - i) / N, x = cellX(i), z = cellX(j), q = vh(x, z, 31);
      this.at(w, x, z);
      if (d <= 2 && q < 0.12) {
        const rot = vh(x, z, 5) * 0.4;
        w.box(0.7, 0.22, 0.35, V.bag, x, 0.11, z, rot);
        w.box(0.7, 0.22, 0.35, V.bag, x, 0.33, z, rot);
      } else if (d >= 2 && d <= 5 && q < 0.08) {
        w.box(0.1, 1, 0.1, V.wire, x, 0.5, z);
        w.box(0.1, 1, 0.1, V.wire, x + 3, 0.5, z);
        w.box(3, 0.05, 0.05, V.wire, x + 1.5, 0.8, z);
        w.box(3, 0.05, 0.05, V.wire, x + 1.5, 0.5, z);
      } else if (d >= 3 && d <= 7 && q > 0.985) {
        for (let a = 0; a < 6; a++) { const ang = a / 6 * 6.28; w.rock(x + Math.cos(ang) * 1.2, z + Math.sin(ang) * 1.2, 0.4, true); }
        w.box(1.5, 0.1, 1.5, V.wire, x, 0.05, z);
      } else if (q >= 0.3 && q < 0.33) {
        w.rock(x, z, 0.6, false);
        w.box(0.8, 0.1, 0.8, V.snow, x, 0.6, z);
      }
    }
  }
}

// ---------- shared dressing for the new four ----------
// a market stall under its awning (fallen: half down)
function stall(map, w, x, z, wood, cloth, fallen) {
  map.at(w, x, z);
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const part = (W, H, D, m, px, py, pz, rz = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), m); o.position.set(px, py, pz); o.rotation.z = rz; g.add(o); };
  for (const [px, pz] of [[-1.2, -0.7], [1.2, -0.7], [-1.2, 0.7], [1.2, 0.7]]) part(0.12, 2.2, 0.12, wood, px, 1.1, pz, fallen && px > 0 ? 0.5 : 0);
  part(2.8, 0.1, 1.9, cloth, fallen ? 0.4 : 0, fallen ? 1.6 : 2.25, 0, fallen ? -0.45 : 0); part(2.4, 0.8, 0.6, wood, 0, 0.4, 0.4);
  w.add(g); w.solids.push({ x0: x - 1.3, x1: x + 1.3, z0: z - 0.9, z1: z + 0.9 });
}
function wellAt(map, w, x, z, stone, wood) {
  map.at(w, x, z);
  for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; w.box(0.7, 0.8, 0.35, stone, x + Math.cos(a) * 1.1, 0.4, z + Math.sin(a) * 1.1, -a); }
  for (const s of [-1, 1]) w.box(0.14, 2.0, 0.14, wood, x + s * 1.2, 1.0, z); w.box(2.6, 0.14, 0.14, wood, x, 2.0, z); w.ob(x, z, 1.5);
}
// lamps along the roads, at their edges (for the Deep: they're the light)
function roadLamps(map, w, every, put) {
  const Cv = map.Cv;
  for (const p of Cv.paths) for (let k = 4; k < p.pts.length - 4; k += every) {
    const a = p.pts[k], b = p.pts[k + 1], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1, side = k % (every * 2) < every ? 1 : -1;
    const x = a.x - (dz / L) * side * (a.w / 2 - 0.7), z = a.z + (dx / L) * side * (a.w / 2 - 0.7);
    if (map.openAt(x, z, 0.6)) put(x, z);
  }
}

// ======================= SAINT ORSK'S SPIRE =======================
// the pilgrim road up the hill: pale crags either side, cut back in terraces; graves on every slope, pines and
// briars, a saint in a niche here and there; at the top the nave
export class CarvedSpire extends Carved(Hill, 'spire', HILL, 0x5711a) {
  get edgeLook() { return 'pale'; }
  get setPieces() { return ['graveyard', 'bellframe', 'pilgrims', 'saint']; }
  get scatter() { return [['bones', 4], ['crows', 4], ['blood', 3], ['bush', 8], ['puddle', 3]]; }
  outsideH(k, x, z) { const Cv = this.Cv; return +(Cv.near[k] + 2.6 + 1.8 * (Cv.noise(x * 3, z * 3) * 0.5 + 0.5) + Math.min(Cv.dist[k] - 1, 6) * 0.4).toFixed(2); }
  // (no augurs on bell towers: the towers are gone; they're in the squares and the clearings like everyone else)
  populate(w) { Object.getPrototypeOf(Hill.prototype).populate.call(this, w); }
  paintGround(w) {
    const Cv = this.Cv, P = (s, x0, x1, z0, z1, o) => w.paint({ x0, x1, z0, z1 }, s, o), Cc = (s, cx, cz, r, o) => w.paint({ cx, cz, r }, s, o);
    P('grass', -50, 50, -50, 50, { amount: 0.7, edge: 3 });
    for (const p of Cv.paths) for (let k = 0; k < p.pts.length; k += 2) { const q = p.pts[k]; Cc(p.kind === 'road' ? 'cobble' : 'dirt', q.x, q.z, q.w / 2 - 0.4, { edge: 0.8, amount: 0.8 }); }
    for (const s2 of Cv.stops) Cc('cobble', s2.x, s2.z, s2.r * 0.75, { edge: 1.5, amount: 0.55 });
    for (const [k, q] of Object.entries(this.L.squareAt)) P(k === 'garth' ? 'grass' : k === 'well' ? 'dirt' : 'flag', ...q, { edge: 0.8 });
    for (const b of this.buildings) P('flag', b.x0 + 0.2, b.x1 - 0.2, b.z0 + 0.2, b.z1 - 0.2, { edge: 0.05 });
  }
  dressOutside(w) {
    const Cv = this.Cv, K = this.K, F = (o) => w.flora.push(o);
    for (let k = 0; k < N * N; k++) {
      const d = Cv.dist[k]; if (d < 1 || d > 8) continue;
      const i = k % N, j = (k - i) / N, x = cellX(i), z = cellX(j), q = vh(x, z, 41);
      this.at(w, x, z);
      if (q < 0.05 && d >= 2) { F({ kind: 'tree', x, z, s: 0.8 + vh(x, z, 2) * 0.5, dead: vh(z, x, 3) < 0.35 }); F({ kind: 'leaves', x, z, r: 2, n: 30 }); }
      else if (q < 0.1) F({ kind: 'bush', x, z, n: 3 + Math.floor(vh(x, z, 4) * 3) });
      else if (q < 0.17 && d <= 3) { const tall = vh(x, z, 5) < 0.3, m = w.box(tall ? 0.5 : 0.7, tall ? 1.4 : 0.85, 0.18, K.paleDk, x, tall ? 0.7 : 0.42, z); m.rotation.z = (vh(x, z, 6) - 0.5) * 0.5; m.rotation.y = vh(z, x, 7) * 3; } // (graves down every slope)
      else if (q < 0.22) w.rock(x, z, 0.4 + vh(x, z, 8) * 0.6, vh(x, z, 9) < 0.5);
      else if (q > 0.992 && d >= 2) { w.box(1.2, 0.4, 1.2, K.paleDk, x, 0.2, z); w.box(0.6, 2.2, 0.5, K.pale, x, 1.5, z); w.box(1.0, 0.25, 0.35, K.pale, x, 2.4, z); } // a weathered saint
    }
  }
  dressGround(w) {
    super.dressGround(w);
    // braziers and candles along the pilgrim road
    roadLamps(this, w, 14, (x, z) => { this.at(w, x, z); if (vh(x, z) < 0.5) w.brazier(x, z, { light: true }); else candles(w, x, z, 4); });
  }
  dressSquare(w, p) {
    const K = this.K, S = this.S, cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2, F = (o) => w.flora.push(o);
    if (p.kind === 'pilgrim') { for (const [x, s2] of [[p.x0 + 2, 1], [p.x1 - 2, -1]]) { this.at(w, x, p.z0 + 2); w.tent(x, p.z0 + 2, s2, 0.8); } this.at(w, cx, p.z1 - 1.5); w.brazier(cx + 3, p.z1 - 1.5, { light: true }); candles(w, cx - 3, p.z1 - 1.5, 4); }
    else if (p.kind === 'garth') { for (const [x, z] of [[p.x0 + 1.5, p.z0 + 1.5], [p.x1 - 1.5, p.z1 - 1.5]]) { F({ kind: 'tree', x, z, s: 1 }); F({ kind: 'leaves', x, z, r: 3, n: 60 }); } for (const [x, z] of [[p.x1 - 1, p.z0 + 1], [p.x0 + 1, p.z1 - 1]]) F({ kind: 'bush', x, z, n: 4 }); }
    else if (p.kind === 'well') wellAt(this, w, p.x0 + 2.5, cz, K.pale, K.timber);
    else if (p.kind === 'heights') { this.at(w, p.x0 + 2.4, cz); w.box(2.4, 0.6, 2.4, K.paleDk, p.x0 + 2.4, 0.3, cz); w.box(0.9, 2.6, 0.7, K.pale, p.x0 + 2.4, 1.9, cz); w.ob(p.x0 + 2.4, cz, 1.5); candles(w, p.x0 + 3.8, cz + 1, 5); }
    void S;
  }
  setPiece(w, kind, x, z, R) {
    const K = this.K, M = w.mats;
    this.at(w, x, z);
    if (kind === 'graveyard') { // rows of graves round a mausoleum
      w.box(3.6, 3.2, 3, K.pale, x, 1.6, z); w.box(4, 0.4, 3.4, K.paleDk, x, 3.4, z); w.box(1.2, 2, 0.2, M.logDark, x, 1, z + 1.55); w.solids.push({ x0: x - 1.8, x1: x + 1.8, z0: z - 1.5, z1: z + 1.5 });
      for (let k = 0; k < 14; k++) { const a = k / 14 * 6.28, d = 4 + (k % 2) * 1.6, gx = x + Math.cos(a) * d, gz = z + Math.sin(a) * d; if (!this.openAt(gx, gz, 0.6)) continue; this.at(w, gx, gz); const m = w.box(0.6, 0.9, 0.16, K.paleDk, gx, 0.45, gz); m.rotation.y = -a + Math.PI / 2; m.rotation.z = (R() - 0.5) * 0.3; w.ob(gx, gz, 0.35); }
      crows(w, x, z + 3, 4);
    } else if (kind === 'bellframe') { // a fallen bell in its broken frame
      for (const s2 of [-1, 1]) w.box(0.35, 4, 0.35, K.timber, x + s2 * 1.8, 2, z); w.box(4, 0.35, 0.35, K.timber, x, 4, z);
      const b = w.cyl(0.9, 1.2, 1.6, K.bronze, x + 0.6, 0.6, z + 1.2, 10); b.rotation.z = 1.2; w.solids.push({ x0: x - 2, x1: x + 2, z0: z - 0.4, z1: z + 2.2 });
    } else if (kind === 'pilgrims') { // the dead of a pilgrim band where they fell, a cart, a burnt-out fire
      cart(w, x - 2, z, R() * 6); for (let k = 0; k < 3; k++) corpse(w, x + (R() - 0.5) * 5, z + (R() - 0.5) * 5, R() * 6);
      w.box(1.4, 0.06, 1.4, M.ash, x + 2, 0.03, z + 1); bones(w, x + 1, z - 2);
    } else { // a saint on a plinth, candles in rows before him
      w.box(2.6, 0.7, 2.6, K.paleDk, x, 0.35, z); w.box(1.0, 3, 0.8, K.pale, x, 2.2, z); w.box(1.6, 0.3, 0.5, K.gold, x, 3.2, z); w.ob(x, z, 1.6);
      candles(w, x - 1.5, z + 2, 6); candles(w, x + 1.5, z + 2, 6); w.lights.push({ x, y: 1.2, z: z + 2, color: 0xffb060, power: 3, range: 6, src: {} });
    }
  }
}

// ======================= THE GANTRIES =======================
// the climb up the frozen colossus's leg and hull: iron plate, grating, scaffolds, snow
export class CarvedGantry extends CarvedSpire {
  plan() {
    this.Cv = carve((this.seed * 7 + 0x6a771) >>> 0, RECIPE.gantry);
    this.L = toPlan(this.Cv, HILL, (this.seed * 13 + 0x5eed) >>> 0);
    this.L.shrines = { must: 'crane', pool: ['valve', 'bells'] };
    Hill.prototype.__proto__.plan.call(this);
  }
  get ground() { return 'gantry'; }
  get sky() { return { hemi: 2.3, sun: 1.8, hemiColor: 0xbcc4cc, sunColor: 0xe8ecf0, fog: 0xb0b8c0 }; }
  get edgeLook() { return 'iron'; }
  get edgeIvy() { return 0; }
  get scatter() { return [['crate', 6], ['rock', 4], ['bones', 3], ['crows', 2]]; }
  // cached materials for gantry dressing (iron, rust, chain, snow)
  get G() {
    return (this.Gm ||= {
      snow: new THREE.MeshLambertMaterial({ color: 0xdfe4ea, flatShading: true }),
      iron: new THREE.MeshLambertMaterial({ color: 0x4a4e56, flatShading: true }),
      rust: new THREE.MeshLambertMaterial({ color: 0x6a4028, flatShading: true }),
      chain: new THREE.MeshLambertMaterial({ color: 0x2a2a2e, flatShading: true }),
    });
  }
  paintGround(w) {
    const Cv = this.Cv, P = (s, x0, x1, z0, z1, o) => w.paint({ x0, x1, z0, z1 }, s, o), Cc = (s, cx, cz, r, o) => w.paint({ cx, cz, r }, s, o);
    // everything plate
    P('plate', -50, 50, -50, 50, { amount: 0.9, edge: 3 });
    // walkways: grating along the middle
    for (const p of Cv.paths) {
      for (let k = 0; k < p.pts.length; k += 2) { const q = p.pts[k]; Cc('grating', q.x, q.z, q.w / 2 - 0.5, { edge: 0.8, amount: 0.8 }); }
    }
    // clearings: plate
    for (const s of Cv.stops) Cc('plate', s.x, s.z, s.r * 0.7, { edge: 1.5, amount: 0.6 });
    // snow drifts at path edges
    for (const p of Cv.paths) {
      for (let k = 1; k < p.pts.length; k += 2) { const q = p.pts[k]; Cc('snow', q.x, q.z, q.w / 2 + 0.5, { edge: 1.2, amount: 0.5 }); }
    }
    // ice patches
    for (let k = 0; k < N * N; k += 14) if (!Cv.walk[k] && Cv.dist[k] > 2 && vh(k, 17) < 0.1) { const i = k % N, j = (k - i) / N; Cc('ice', cellX(i), cellX(j), 0.6, { edge: 1.5, amount: 0.5 }); }
  }
  // ---------- gantry dressing: no flora, iron and scaffold instead ----------
  dressOutside(w) {
    const Cv = this.Cv, K = this.K, G = this.G, M = w.mats;
    for (let k = 0; k < N * N; k++) {
      const d = Cv.dist[k]; if (d < 1 || d > 8) continue;
      const i = k % N, j = (k - i) / N, x = cellX(i), z = cellX(j), q = vh(x, z, 61);
      this.at(w, x, z);
      // dist 1-2: railing posts with rail between pairs
      if (d <= 2 && q < 0.12) {
        w.box(0.08, 1, 0.08, G.iron, x - 0.8, 0.5, z);
        w.box(0.08, 1, 0.08, G.iron, x + 0.8, 0.5, z);
        w.box(1.6, 0.06, 0.06, G.iron, x, 0.85, z);
        w.box(1.6, 0.06, 0.06, G.iron, x, 0.5, z);
      // dist 2-6: scaffold tower (4 timber poles + 2 cross planks)
      } else if (d >= 2 && d <= 6 && q < 0.06) {
        const h = 3 + vh(x, z, 62) * 2;
        for (const [dx, dz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) w.box(0.12, h, 0.12, M.logDark, x + dx, h / 2, z + dz);
        w.box(1.2, 0.1, 1.2, M.logDark, x, h * 0.4, z);
        w.box(1.2, 0.1, 1.2, M.logDark, x, h * 0.75, z);
      // dist 3-8: big riveted iron girder lying across
      } else if (d >= 3 && d <= 8 && q > 0.985) {
        const len = 6 + vh(x, z, 63) * 2, rot = vh(x, z, 64) * Math.PI;
        const m = w.box(len, 0.5, 0.4, G.iron, x, 0.25, z, rot);
        for (let r = -2; r <= 2; r++) { const rx = x + Math.cos(rot) * r * 1.4, rz = z + Math.sin(rot) * r * 1.4; w.box(0.12, 0.12, 0.12, G.rust, rx, 0.55, rz); }
      // q 0.30-0.33: snow-capped iron block
      } else if (q >= 0.30 && q < 0.33) {
        w.box(0.8, 0.6, 0.8, G.iron, x, 0.3, z);
        w.box(0.85, 0.08, 0.85, G.snow, x, 0.64, z);
      }
    }
  }
  get setPieces() { return ['crane', 'chainlift', 'girders', 'haulers']; }
  setPiece(w, kind, x, z, R) {
    const K = this.K, M = w.mats, G = this.G;
    this.at(w, x, z);
    if (kind === 'crane') {
      // tall mast, long jib, hanging hook with crate on chain, light at top
      w.box(0.3, 8, 0.3, G.iron, x, 4, z);
      w.box(6, 0.25, 0.25, G.iron, x + 3, 7.8, z);
      // chain hanging from jib end
      w.box(0.06, 3, 0.06, G.chain, x + 5.5, 6.3, z);
      // crate on hook
      w.box(0.8, 0.8, 0.8, M.logDark, x + 5.5, 4.4, z);
      // light at top of mast
      w.lights.push({ x, y: 8.2, z, color: 0xffb060, power: 3, range: 8, src: {} });
      w.ob(x, z, 1.2);
    } else if (kind === 'chainlift') {
      // lift cage (iron frame box) on a platform with chains rising to pulley frame above
      w.box(3, 0.2, 3, G.iron, x, 0.1, z);
      // cage frame: 4 corner posts + top/bottom rails
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) w.box(0.1, 2.5, 0.1, G.iron, x + dx, 1.35, z + dz);
      w.box(2.2, 0.08, 0.08, G.iron, x, 2.6, z - 1);
      w.box(2.2, 0.08, 0.08, G.iron, x, 2.6, z + 1);
      w.box(0.08, 0.08, 2.2, G.iron, x - 1, 2.6, z);
      w.box(0.08, 0.08, 2.2, G.iron, x + 1, 2.6, z);
      // chains rising to pulley frame
      w.box(0.06, 4, 0.06, G.chain, x - 0.8, 4.6, z);
      w.box(0.06, 4, 0.06, G.chain, x + 0.8, 4.6, z);
      // pulley frame above
      w.box(2, 0.15, 0.15, G.iron, x, 6.6, z);
      w.box(0.15, 0.6, 0.15, G.iron, x - 0.9, 6.3, z);
      w.box(0.15, 0.6, 0.15, G.iron, x + 0.9, 6.3, z);
      w.ob(x, z, 2);
    } else if (kind === 'girders') {
      // stack of girders and a brazier with orange light
      for (let k = 0; k < 4; k++) {
        const gy = 0.3 + k * 0.35, rot = (R() - 0.5) * 0.3;
        w.box(4, 0.3, 0.35, G.iron, x + (R() - 0.5) * 0.5, gy, z + (R() - 0.5) * 0.5, rot);
      }
      // brazier
      w.cyl(0.5, 0.6, 0.8, G.rust, x + 2.5, 0.4, z + 1, 8);
      w.box(0.4, 0.15, 0.4, M.glowAmber, x + 2.5, 0.85, z + 1);
      w.lights.push({ x: x + 2.5, y: 1, z: z + 1, color: 0xff6a2a, power: 3, range: 6, src: {} });
      w.solids.push({ x0: x - 2.2, x1: x + 2.2, z0: z - 0.5, z1: z + 0.5 });
    } else { // haulers: frozen chained penitents round a capstan
      // capstan: cylinder with spokes
      w.cyl(0.4, 0.5, 1.2, G.iron, x, 0.6, z, 10);
      for (let k = 0; k < 6; k++) {
        const a = k / 6 * 6.28;
        w.box(0.08, 0.08, 1, G.chain, x + Math.cos(a) * 0.5, 1.2, z + Math.sin(a) * 0.5, a);
      }
      // 2-3 corpses (chained penitents)
      const n = 2 + Math.floor(R() * 2);
      for (let k = 0; k < n; k++) {
        const a = k / n * 6.28 + R() * 0.5, d = 2 + R() * 1.5;
        corpse(w, x + Math.cos(a) * d, z + Math.sin(a) * d, R() * 6);
        // chain link from capstan to penitent
        w.box(0.04, 0.04, d - 0.5, G.chain, x + Math.cos(a) * (d * 0.5), 0.3, z + Math.sin(a) * (d * 0.5), a);
      }
      w.ob(x, z, 1.5);
    }
  }
  // ---------- building overrides: iron hull-houses, no church glass ----------
  buildingMats(w, b) {
    const K = this.K, G = this.G;
    return {
      nave: { wall: G.iron, trim: G.rust },
      foundry: { wall: K.lead, trim: G.rust },
      augury: { wall: G.iron, trim: G.rust },
      chapelet: { wall: G.iron, trim: K.lead },
      cells: { wall: G.iron, trim: K.lead },
      reliquary: { wall: G.iron, trim: K.lead },
      ossuary: { wall: G.iron, trim: K.lead },
      hostel: { wall: G.iron, trim: K.lead },
      scriptorium: { wall: G.iron, trim: K.lead },
      tunnel: { wall: K.basalt, trim: K.basalt },
    }[b.kind] || { wall: G.iron, trim: K.lead };
  }
  windowMat(w, b, lit) {
    const K = this.K, M = w.mats;
    if (b.kind === 'tunnel') return K.basalt;
    return lit ? K.fire : M.logDark;
  }
  decorateBuilding(w, b, segs, wall, trim) {
    const G = this.G;
    for (const s of segs) {
      if (!s.outer || s.door) continue;
      const out = s.outer === 's' || s.outer === 'e' ? 1 : -1, face = s.line + out * 0.29;
      const put = (a0, a1, y0, y1, mat, depth = 0.08) => { const len = a1 - a0, hh = y1 - y0, mid = (a0 + a1) / 2; if (len <= 0.02 || hh <= 0.02) return; this.into(w, b.tall, () => (s.alongX ? w.box(len, hh, depth, mat, mid, y0 + hh / 2, face) : w.box(depth, hh, len, mat, face, y0 + hh / 2, mid))); };
      // rivet strips along the bottom and top of each wall
      put(s.a0, s.a1, 0, 0.2, G.rust, 0.12);
      put(s.a0, s.a1, b.h - 0.2, b.h, G.rust, 0.12);
    }
  }
  roofDetail(w, b, W, D) {
    const K = this.K, G = this.G, y = b.h + 0.3, cx = b.cx, cz = b.cz;
    if (b.kind === 'tunnel') { w.box(W + 0.6, 0.6, D + 0.4, K.basalt, cx, y, cz); return; }
    if (b.kind === 'nave') {
      // Lift House: flat iron roof with snow, tall pulley frame with chains
      w.box(W + 0.2, 0.15, D + 0.2, G.iron, cx, y + 0.07, cz);
      w.box(W + 0.3, 0.15, D + 0.3, G.snow, cx, y + 0.22, cz);
      // two iron uprights + beam
      const ux = cx - 1.2, uz = cz, uy = y + 0.3;
      this.into(w, b.tall, () => {
        w.box(0.2, 4, 0.2, G.iron, ux, uy + 2, uz);
        w.box(0.2, 4, 0.2, G.iron, ux + 2.4, uy + 2, uz);
        w.box(2.8, 0.2, 0.2, G.iron, ux + 1.2, uy + 4.1, uz);
        // chains hanging from beam
        w.box(0.06, 2.5, 0.06, G.chain, ux + 0.6, uy + 2.8, uz);
        w.box(0.06, 2.5, 0.06, G.chain, ux + 1.8, uy + 2.8, uz);
      });
      return;
    }
    if (b.kind === 'foundry') {
      // Rivet Works: flat lead roof with snow, two short smokestacks with fire tops
      w.box(W + 0.2, 0.15, D + 0.2, K.lead, cx, y + 0.07, cz);
      w.box(W + 0.3, 0.15, D + 0.3, G.snow, cx, y + 0.22, cz);
      for (const t of [0.3, 0.7]) {
        this.into(w, b.tall, () => {
          w.cyl(0.4, 0.5, 2.5, K.lead, b.x0 + W * t, y + 1.5, b.z0 + D * 0.4, 8);
          w.cyl(0.45, 0.45, 0.2, K.fire, b.x0 + W * t, y + 2.8, b.z0 + D * 0.4, 8);
        });
      }
      return;
    }
    if (b.kind === 'augury') {
      // Signal House: flat iron roof with snow, tall iron mast with red lamp at top
      w.box(W + 0.2, 0.15, D + 0.2, G.iron, cx, y + 0.07, cz);
      w.box(W + 0.3, 0.15, D + 0.3, G.snow, cx, y + 0.22, cz);
      this.into(w, b.tall, () => {
        w.cyl(0.08, 0.1, 5, G.iron, cx, y + 2.7, cz, 6);
        w.cyl(0.25, 0.25, 0.3, K.glassRed, cx, y + 5.3, cz, 8);
      });
      return;
    }
    // houses (chapelet, cells, reliquary, ossuary, hostel, scriptorium): flat iron roof with snow + vent stack
    w.box(W + 0.2, 0.15, D + 0.2, G.iron, cx, y + 0.07, cz);
    w.box(W + 0.3, 0.15, D + 0.3, G.snow, cx, y + 0.22, cz);
    // small vent stack with faint orange top
    const vx = b.x1 - 1, vz = b.z0 + 1;
    this.into(w, b.tall, () => {
      w.cyl(0.1, 0.1, 0.8, G.iron, vx, y + 0.7, vz, 6);
      w.cyl(0.12, 0.12, 0.08, K.fire, vx, y + 1.14, vz, 6);
    });
  }
  wind(dt, g) {
    if (!g.player?.alive || g.mode === 'title') return;
    if (!this._wind) this._wind = { t: 9 + Math.random() * 5, phase: 'idle', angle: 0, gusts: 0 };
    const w = this._wind;
    w.t -= dt;
    if (w.phase === 'idle' && w.t <= 0) {
      w.phase = 'warn'; w.t = 1.2; w.angle = Math.random() * Math.PI * 2;
      g.ui.toastSmall?.('WIND'); g.audio.play('fog', 0.6);
    } else if (w.phase === 'warn') {
      const dirX = Math.cos(w.angle), dirZ = Math.sin(w.angle);
      for (let i = 0; i < 3; i++) {
        const ox = (Math.random() - 0.5) * 8, oz = (Math.random() - 0.5) * 8;
        g.fx.norm.spawn({ x: g.player.pos.x + ox, y: g.player.pos.y + 0.5 + Math.random() * 2, z: g.player.pos.z + oz, vx: dirX * 6, vy: 0, vz: dirZ * 6, life: 0.6, size: 0.15, size1: 0.05, r: 0.9, g: 0.92, b: 0.95, alpha: 0.7, drag: 0.5 });
      }
      if (w.t <= 0) { w.phase = 'gust'; w.t = 1.6; w.gusts++; g.fx.addShake(0.3); }
    } else if (w.phase === 'gust') {
      const dirX = Math.cos(w.angle), dirZ = Math.sin(w.angle);
      const mult = g.player.state === 'roll' ? 0.5 : 1;
      g.player.move(dirX * 3.2 * dt * mult, dirZ * 3.2 * dt * mult);
      for (let i = 0; i < 5; i++) {
        const ox = (Math.random() - 0.5) * 10, oz = (Math.random() - 0.5) * 10;
        g.fx.norm.spawn({ x: g.player.pos.x + ox, y: g.player.pos.y + 0.3 + Math.random() * 2.5, z: g.player.pos.z + oz, vx: dirX * 10, vy: 0, vz: dirZ * 10, life: 0.8, size: 0.2, size1: 0.08, r: 0.95, g: 0.97, b: 1, alpha: 0.85, drag: 0.3 });
      }
      if (w.t <= 0) { w.phase = 'idle'; w.t = 9 + Math.random() * 5; }
    }
    g.world.dungeon.gusts = w.gusts;
  }
}

// ======================= LANTERNHOLD =======================
// ledges down the shaft, the rock wall black above each one; timber shacks along them, lamps on every road, the
// glowing caps on the rock; down the descent, the pit's black drop in the middle (railed off: you can't fall)
export class CarvedLantern extends Carved(Lanternhold, 'lantern', LANTERNHOLD, 0x1a7e4) {
  get edgeLook() { return 'basalt'; }
  get setPieces() { return ['orepile', 'scaffold', 'lanterntree', 'rails']; }
  get scatter() { return [['crate', 6], ['sacks', 5], ['bones', 3], ['rock', 6], ['puddle', 4]]; }
  isWet(k, x, z) { const c = this.Cv.core; return this.Cv.shape === 'descent' && c && ((x - c.x) / c.rx) ** 2 + ((z - c.z) / c.rz) ** 2 < 1.25; }
  get wetDepth() { return 9; }
  get wetMat() { return null; } // (the pit: a black drop, no bottom to see)
  outsideH(k, x, z) { const Cv = this.Cv; return +(Cv.near[k] + 3.4 + 2 * (Cv.noise(x * 3, z * 3) * 0.5 + 0.5) + Math.min(Cv.dist[k] - 1, 6) * 0.45).toFixed(2); }
  paintGround(w) {
    const Cv = this.Cv, P = (s, x0, x1, z0, z1, o) => w.paint({ x0, x1, z0, z1 }, s, o), Cc = (s, cx, cz, r, o) => w.paint({ cx, cz, r }, s, o);
    P('gravel', -50, 50, -50, 50, { amount: 0.8, edge: 3 });
    for (const p of Cv.paths) for (let k = 0; k < p.pts.length; k += 2) { const q = p.pts[k]; Cc(p.kind === 'ramp' ? 'boards' : 'rock', q.x, q.z, q.w / 2 - 0.4, { edge: 0.8, amount: 0.7 }); }
    for (const s2 of Cv.stops) Cc('boards', s2.x, s2.z, s2.r * 0.55, { edge: 1.5, amount: 0.5 });
    for (const q of Object.values(this.L.squareAt)) P('boards', ...q, { edge: 0.6, amount: 0.8 });
    for (const b of this.buildings) P('boards', b.x0 + 0.2, b.x1 - 0.2, b.z0 + 0.2, b.z1 - 0.2, { edge: 0.05 });
  }
  dressOutside(w) {
    const Cv = this.Cv, F = (o) => w.flora.push(o);
    for (let k = 0; k < N * N; k++) {
      const d = Cv.dist[k]; if (d < 1 || d > 5 || this.wet[k]) continue;
      const i = k % N, j = (k - i) / N, x = cellX(i), z = cellX(j), q = vh(x, z, 51);
      this.at(w, x, z);
      if (q < 0.035 && d <= 2) F({ kind: 'shroom', x, z, color: vh(x, z, 2) < 0.6 ? 'teal' : 'amber', n: 5 + Math.floor(vh(x, z, 3) * 4), r: 0.7, light: vh(x, z, 4) < 0.2 });
      else if (q < 0.045) F({ kind: 'crystal', x, z, color: vh(x, z, 5) < 0.5 ? 'cyan' : 'violet', n: 4, r: 0.5 });
      else if (q < 0.1) w.rock(x, z, 0.4 + vh(x, z, 6) * 0.6, true);
    }
    // the pit's lip: a timber rail round it, now and then a winch post
    for (let k = 0; k < N * N; k++) { if (!this.wet[k] || Cv.dist[k] !== 1 || vh(k, 7) > 0.35) continue; const i = k % N, j = (k - i) / N, x = cellX(i), z = cellX(j); this.at(w, x, z); w.box(0.16, 1.1, 0.16, this.K.timber, x, 0.55, z); }
  }
  dressGround(w) {
    super.dressGround(w);
    roadLamps(this, w, 10, (x, z) => { this.at(w, x, z); this.lampPost(w, x, z); });
  }
  dressSquare(w, p) {
    const K = this.K, S = this.S, cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2;
    if (p.kind === 'landing') { this.at(w, cx, p.z0 + 2); for (const s2 of [-1, 1]) w.box(0.4, 6, 0.4, K.timberDk, cx + s2 * 2, 3, p.z0 + 2); w.box(4.6, 0.4, 0.4, K.timberDk, cx, 6, p.z0 + 2); w.box(2.6, 2.4, 2.6, K.iron, cx, 1.2, p.z0 + 2); w.solids.push({ x0: cx - 2.3, x1: cx + 2.3, z0: p.z0 + 0.6, z1: p.z0 + 3.4 }); }
    else if (p.kind === 'market') { for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) stall(this, w, sx < 0 ? p.x0 + 2.6 : p.x1 - 2.6, sz < 0 ? p.z0 + 2 : p.z1 - 2, K.plank, sx * sz < 0 ? K.awning : K.awning2, vh(sx, sz) < 0.3); }
    else if (p.kind === 'workings') { for (let k = 0; k < 3; k++) { const x = p.x0 + 2 + k * 3, z = p.z1 - 2; this.at(w, x, z); w.rock(x, z, 1.1, true); w.rock(x + 0.6, z - 0.5, 0.7, false); } this.at(w, p.x1 - 2, p.z0 + 2); w.crate(p.x1 - 2, p.z0 + 2, 0.8); }
    else if (p.kind === 'pit') wellAt(this, w, p.x0 + 2.5, cz, K.stone, K.timber);
    void S;
  }
  setPiece(w, kind, x, z, R) {
    const K = this.K, M = w.mats, F = (o) => w.flora.push(o);
    this.at(w, x, z);
    if (kind === 'orepile') { for (let k = 0; k < 6; k++) w.rock(x + (R() - 0.5) * 3, z + (R() - 0.5) * 3, 0.7 + R() * 0.6, R() < 0.5); F({ kind: 'crystal', x: x + 1.5, z: z - 1, color: 'cyan', n: 3, r: 0.4 }); w.ob(x, z, 2); }
    else if (kind === 'scaffold') { // a timber scaffold up the rock, a hoist on top
      for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) w.box(0.2, 5, 0.2, K.timber, x + dx, 2.5, z + dz);
      for (const y of [1.6, 3.2, 4.8]) w.box(3.4, 0.15, 3.4, K.plankDk, x, y, z);
      w.box(0.15, 2, 0.15, K.rope, x, 4, z + 1); w.box(0.6, 0.5, 0.6, K.rust, x, 2.8, z + 1); w.solids.push({ x0: x - 1.7, x1: x + 1.7, z0: z - 1.7, z1: z + 1.7 });
    } else if (kind === 'lanterntree') { // a dead tree hung with lanterns
      F({ kind: 'tree', x, z, s: 1.2, dead: true });
      for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28, lx = x + Math.cos(a) * 1.4, lz = z + Math.sin(a) * 1.4; w.box(0.2, 0.28, 0.2, K.lamp, lx, 2.6 + (k % 2) * 0.6, lz); }
      w.lights.push({ x, y: 3, z, color: 0xffc060, power: 6, range: 9, src: {} }); w.ob(x, z, 0.8);
    } else { // a run of cart rails and a tipped cart
      const a = R() * 3.1; for (let k = -3; k <= 3; k++) { const px = x + Math.sin(a) * k * 0.9, pz = z + Math.cos(a) * k * 0.9; this.at(w, px, pz); w.box(1.5, 0.08, 0.22, M.logDark, px, 0.04, pz, a + Math.PI / 2); }
      this.at(w, x, z); const m = w.box(1.2, 0.7, 1.6, K.rust, x + 1.2, 0.35, z, a); m.rotation.z = 1.2; for (let k = 0; k < 4; k++) w.rock(x + 2 + R(), z + R() - 0.5, 0.3, true);
    }
  }
}

// ======================= THE WORMWAYS =======================
// narrow bored tunnels between caverns, the rock close over you, the floor rising and falling; glowing caps along the
// walls, the borers' bones, egg-sacs in the dark
export class CarvedWorm extends Carved(Wormways, 'worm', WORMWAYS, 0x3077a) {
  get edgeLook() { return 'earth'; }
  get setPieces() { return ['carcass', 'fungusbed', 'eggs', 'bonepile']; }
  get scatter() { return [['bones', 8], ['crows', 2], ['rock', 8], ['puddle', 6], ['corpse', 3]]; }
  outsideH(k, x, z) { const Cv = this.Cv; return +(Cv.near[k] + 4.2 + 2.4 * (Cv.noise(x * 3, z * 3) * 0.5 + 0.5) + Math.min(Cv.dist[k] - 1, 6) * 0.5).toFixed(2); }
  paintGround(w) {
    const Cv = this.Cv, P = (s, x0, x1, z0, z1, o) => w.paint({ x0, x1, z0, z1 }, s, o), Cc = (s, cx, cz, r, o) => w.paint({ cx, cz, r }, s, o);
    P('rock', -50, 50, -50, 50, { amount: 0.8, edge: 3 });
    for (const p of Cv.paths) for (let k = 0; k < p.pts.length; k += 2) { const q = p.pts[k]; Cc('gravel', q.x, q.z, q.w / 2 - 0.3, { edge: 0.8, amount: 0.75 }); }
    for (const s2 of Cv.stops) Cc('moss', s2.x, s2.z, s2.r * 0.6, { edge: 2, amount: 0.6 });
    for (const q of Object.values(this.L.squareAt)) P('moss', ...q, { edge: 1, amount: 0.7 });
  }
  dressOutside(w) {
    const Cv = this.Cv, K = this.K, F = (o) => w.flora.push(o);
    for (let k = 0; k < N * N; k++) {
      const d = Cv.dist[k]; if (d < 1 || d > 4) continue;
      const i = k % N, j = (k - i) / N, x = cellX(i), z = cellX(j), q = vh(x, z, 61);
      this.at(w, x, z);
      if (q < 0.06 && d <= 2) F({ kind: 'shroom', x, z, color: vh(x, z, 2) < 0.75 ? 'teal' : 'amber', n: 4 + Math.floor(vh(x, z, 3) * 5), r: 0.6 + vh(x, z, 4) * 0.5, light: vh(x, z, 5) < 0.12, power: 2 });
      else if (q < 0.1) w.rock(x, z, 0.4 + vh(x, z, 6) * 0.5, true);
      else if (q < 0.115 && d <= 2) { const m = w.box(0.25, 0.25, 2.4, K.flesh, x, 0.3, z, vh(x, z, 7) * 3); m.rotation.x = 0.4; } // (a root, or something like one)
    }
  }
  dressGround(w) {
    super.dressGround(w);
    roadLamps(this, w, 16, (x, z) => { this.at(w, x, z); w.torch(x, z, 0x6ae0c8, false); });
  }
  dressSquare(w, p) {
    const K = this.K, cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2, F = (o) => w.flora.push(o);
    if (p.kind === 'farm') { for (let x = p.x0 + 1.5; x < p.x1 - 1; x += 3) for (const z of [p.z0 + 1.5, p.z1 - 1.5]) F({ kind: 'shroom', x, z, color: vh(x, z) < 0.3 ? 'amber' : 'teal', n: 7, r: 0.8, s: 1.2, light: vh(x, z, 2) < 0.3 }); }
    else if (p.kind === 'graveyard') { for (let k = 0; k < 5; k++) { const x = p.x0 + 1.5 + k * ((p.x1 - p.x0 - 3) / 4); this.at(w, x, p.z0 + 1.5); const m = w.box(0.3, 2.2, 0.3, K.bone || K.stone, x, 1.0, p.z0 + 1.5); m.rotation.x = 0.5; } }
    else if (p.kind === 'junction') { this.at(w, cx, p.z0 + 1.2); w.box(0.2, 2.6, 0.2, K.timber, cx, 1.3, p.z0 + 1.2); for (const [y, a] of [[2.2, 0.4], [1.8, -0.6]]) w.box(1.4, 0.3, 0.06, K.timber, cx + 0.5, y, p.z0 + 1.2, a); }
    else if (p.kind === 'deep') { this.at(w, cx, cz); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.28; w.rock(cx + Math.cos(a) * (p.x1 - p.x0) * 0.42, cz + Math.sin(a) * (p.z1 - p.z0) * 0.42, 0.6, true); } }
  }
  setPiece(w, kind, x, z, R) {
    const K = this.K, F = (o) => w.flora.push(o);
    this.at(w, x, z);
    if (kind === 'carcass') { // a borer's carcass: a ribcage of great arcs, the drill-head fallen beside it
      const a = R() * 3.1, bone = K.bone || K.stone;
      for (let k = -3; k <= 3; k++) { const px = x + Math.sin(a) * k * 1.1, pz = z + Math.cos(a) * k * 1.1; const r = new THREE.Mesh(new THREE.TorusGeometry(1.8 - Math.abs(k) * 0.15, 0.14, 4, 10, Math.PI), bone); r.position.set(px, 0, pz); r.rotation.y = a + Math.PI / 2; w.add(r); }
      const h = w.cyl(0.2, 1.1, 2, K.iron, x + Math.cos(a) * 5, 0.9, z - Math.sin(a) * 5, 8); h.rotation.z = Math.PI / 2; w.solids.push({ x0: x - 2, x1: x + 2, z0: z - 2, z1: z + 2 });
    } else if (kind === 'fungusbed') { for (let k = 0; k < 6; k++) F({ kind: 'shroom', x: x + (R() - 0.5) * 6, z: z + (R() - 0.5) * 6, color: R() < 0.7 ? 'teal' : 'amber', n: 8, r: 1, s: 1.4, light: k < 2, power: 3 }); }
    else if (kind === 'eggs') { // a clutch of pale egg-sacs, glistening
      const egg = new THREE.MeshLambertMaterial({ color: 0xc8c0a0, emissive: 0x1a1a10, flatShading: true });
      for (let k = 0; k < 9; k++) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.4 + R() * 0.3, 6, 5), egg); e.position.set(x + (R() - 0.5) * 3, 0.4, z + (R() - 0.5) * 3); e.scale.y = 1.4; w.add(e); }
      w.ob(x, z, 1.8); w.lights.push({ x, y: 1, z, color: 0x9ae0a0, power: 2, range: 5, src: {} });
    } else { for (let k = 0; k < 8; k++) bones(w, x + (R() - 0.5) * 4, z + (R() - 0.5) * 4); w.rock(x, z, 0.9, true); }
  }
}

// ======================= THE FOUNDRY NAVE =======================
// inside the colossus: a cathedral-forge laid each raid as the long aisle and its chapels, the ring round the great
// furnace, or the transepts forking to the apse. Black iron vaults on every side, molten channels running beside the
// walkways (a glowing trough: you can't step in), stamping presses that crush on a timer, conveyors that carry you,
// moulds and furnaces in the clearings;
// the darkest area, lit orange by the pour
export const NAVE = { ...WORMWAYS, seed: 0x7a4e5, arena: { name: 'The Apse' }, under: { vault: 'The Reliquary Vault', boss: 'The Undercroft Forge', cache: 'The Choir\'s Hoard' } };
export class CarvedNave extends CarvedWorm {
  plan() {
    this.Cv = carve((this.seed * 7 + 0x7a4e5) >>> 0, RECIPE.nave);
    this.L = toPlan(this.Cv, NAVE, (this.seed * 13 + 0x5eed) >>> 0);
    this.L.shrines = { must: 'bellows', pool: ['altar', 'elite'] };
    Wormways.prototype.__proto__.plan.call(this);
  }
  get ground() { return 'nave'; }
  get dim() { return 0.24; }
  get sky() { return { hemi: 1.6, sun: 1.5, hemiColor: 0x8a6a54, sunColor: 0xff9a5a, fog: 0x1a0e08 }; }
  get edgeLook() { return 'iron'; }
  get edgeIvy() { return 0; }
  get scatter() { return [['crate', 5], ['bones', 3], ['rock', 3], ['corpse', 2]]; }
  get Fm() {
    const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });
    return (this.Nm ||= { iron: lam(0x3a3c42), ironDk: lam(0x222328), rust: lam(0x5a3020), soot: lam(0x1a1614), chain: lam(0x2a2a2e), brass: lam(0x7a5a2a),
      fire: lam(0x000000, { emissive: 0xff7a2a }), glow: lam(0x000000, { emissive: 0xffb050 }), molten: lam(0x3a1000, { emissive: 0xe0501a }) });
  }
  // the molten channels: a trough beside the walkways (the cells just off the edge, here and there), and the great
  // furnace's pit in the ring's middle
  isWet(k, x, z) { const Cv = this.Cv; if (Cv.shape === 'ring' && Cv.core) { const c = Cv.core; if (((x - c.x) / c.rx) ** 2 + ((z - c.z) / c.rz) ** 2 < 1.1) return true; } return Cv.dist[k] === 2 && vh(Math.floor(x / 6), Math.floor(z / 6), 91) < 0.55; }
  get wetDepth() { return 0.7; }
  get wetMat() { return this.Fm.molten; }
  water(w) {
    super.water(w);
    // the pour's light, a few along the channels (not every cell: the lights are counted)
    let n = 0;
    for (let k = 0; k < N * N && n < 14; k += 37) { if (!this.wet[k]) continue; const i = k % N, j = (k - i) / N; w.lights.push({ x: cellX(i), y: 0.8, z: cellX(j), color: 0xff6a20, power: 2.4, range: 7, src: {} }); n++; }
  }
  outsideH(k, x, z) { const Cv = this.Cv; return +(Cv.near[k] + 5 + 2 * (Cv.noise(x * 3, z * 3) * 0.5 + 0.5) + Math.min(Cv.dist[k] - 1, 6) * 0.4).toFixed(2); }
  paintGround(w) {
    const Cv = this.Cv, P = (s, x0, x1, z0, z1, o) => w.paint({ x0, x1, z0, z1 }, s, o), Cc = (s, cx, cz, r, o) => w.paint({ cx, cz, r }, s, o);
    P('soot', -50, 50, -50, 50, { amount: 0.85, edge: 3 });
    for (const p of Cv.paths) for (let k = 0; k < p.pts.length; k += 2) { const q = p.pts[k]; Cc('grating', q.x, q.z, q.w / 2 - 0.6, { edge: 0.6, amount: 0.8 }); }
    for (const s2 of Cv.stops) Cc('plate', s2.x, s2.z, s2.r * 0.75, { edge: 1.5, amount: 0.7 });
    for (const q of Object.values(this.L.squareAt)) P('slag', ...q, { edge: 1, amount: 0.5 });
    for (const b of this.buildings) P('plate', b.x0 + 0.2, b.x1 - 0.2, b.z0 + 0.2, b.z1 - 0.2, { edge: 0.05 });
  }
  // the vaults: black iron piers rising into the dark, ribs between some; chains hanging; moulds and scrap below
  dressOutside(w) {
    const Cv = this.Cv, Nm = this.Fm;
    for (let k = 0; k < N * N; k++) {
      const d = Cv.dist[k]; if (d < 2 || d > 9 || this.wet[k]) continue;
      const i = k % N, j = (k - i) / N, x = cellX(i), z = cellX(j), q = vh(x, z, 61);
      this.at(w, x, z);
      if (d >= 3 && d <= 6 && q < 0.035) { const h = 9 + vh(x, z, 2) * 5; w.box(1.2, h, 1.2, Nm.ironDk, x, h / 2, z); w.box(1.5, 0.4, 1.5, Nm.iron, x, 0.2, z); w.box(1.5, 0.3, 1.5, Nm.rust, x, h * 0.55, z); }
      else if (d <= 4 && q > 0.97) { const h = 4 + vh(x, z, 3) * 4; w.box(0.07, h, 0.07, Nm.chain, x, 6 - h / 2 + 2, z); }
      else if (q >= 0.4 && q < 0.425) { w.box(1.1, 0.7, 0.7, Nm.iron, x, 0.35, z); w.box(0.9, 0.08, 0.5, Nm.soot, x, 0.72, z); }
    }
  }
  dressGround(w) {
    Object.getPrototypeOf(CarvedWorm.prototype).dressGround.call(this, w); // (the carved map's own: squares, set pieces, scatter)
    roadLamps(this, w, 18, (x, z) => { this.at(w, x, z); w.box(0.5, 0.9, 0.5, this.Fm.iron, x, 0.45, z); w.box(0.4, 0.15, 0.4, this.Fm.fire, x, 0.95, z); w.lights.push({ x, y: 1.3, z, color: 0xff7a30, power: 2.2, range: 6, src: {} }); w.ob(x, z, 0.4); });
  }
  dressSquare(w, p) {
    const Nm = this.Fm, cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2;
    this.at(w, cx, cz);
    if (p.kind === 'farm') { // the mould floor: rows of iron moulds, a few still glowing with the pour
      for (let x = p.x0 + 1.5; x < p.x1 - 1; x += 2.6) for (const z of [p.z0 + 1.6, p.z1 - 1.6]) { this.at(w, x, z); w.box(1.6, 0.5, 1.0, Nm.iron, x, 0.25, z); w.box(1.2, 0.06, 0.6, vh(x, z) < 0.4 ? Nm.molten : Nm.soot, x, 0.52, z); }
    } else if (p.kind === 'graveyard') { // the Choir's stalls: two rows of iron pews before a lectern
      for (let k = 0; k < 4; k++) for (const s2 of [-1, 1]) { const x = cx + s2 * 2.2, z = p.z0 + 1.5 + k * 1.6; this.at(w, x, z); w.box(2.4, 0.5, 0.4, Nm.iron, x, 0.25, z); w.box(2.4, 0.6, 0.1, Nm.ironDk, x, 0.8, z + 0.2); }
      this.at(w, cx, p.z1 - 1.2); w.box(0.6, 1.2, 0.5, Nm.brass, cx, 0.6, p.z1 - 1.2);
    } else if (p.kind === 'junction') { this.press(w, cx, cz); }
    else if (p.kind === 'deep') { this.furnace(w, cx, cz, 1); }
  }
  // a stamping press: two iron columns, the crosshead on them, and the ram that comes down on its die-plate on a
  // timer: it hangs raised, hisses (and its die glows) a second before, then slams; whoever's under it is crushed
  press(w, x, z) {
    const Nm = this.Fm; this.at(w, x, z);
    for (const s2 of [-1, 1]) { w.box(0.6, 5, 0.6, Nm.ironDk, x + s2 * 1.6, 2.5, z); w.solids.push({ x0: x + s2 * 1.6 - 0.35, x1: x + s2 * 1.6 + 0.35, z0: z - 0.35, z1: z + 0.35 }); }
    w.box(4, 0.7, 1.2, Nm.iron, x, 5.1, z); w.box(2.4, 0.08, 1.6, Nm.rust, x, 0.04, z);
    const ram = new THREE.Group(); ram.position.set(x, 3.6, z); ram.userData.noMerge = true; w.add(ram);
    const block = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 1.4), Nm.iron); ram.add(block);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.4, 0.5), Nm.ironDk); shaft.position.y = 1.1; ram.add(shaft);
    const die = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.03, 1.5), new THREE.MeshBasicMaterial({ color: 0xff6a20, transparent: true, opacity: 0, depthWrite: false })); die.position.set(x, 0.1, z); die.userData.noMerge = true; w.add(die);
    const CYCLE = 5.5, WARN = 1.1, phase = vh(x, z, 33) * CYCLE;
    let base = null, struck = false;
    w.ambient.push({ x, z, update: (dt, t, fx) => {
      if (base == null) { base = ram.position.y; die.position.y = base - 3.5 + 0.1; }
      const c = (t + phase) % CYCLE, slam = CYCLE - 1.4, g = w.game;
      let drop = 0;
      if (c < slam - WARN) { drop = 0; struck = false; die.material.opacity = 0; }
      else if (c < slam) { drop = -0.15 * ((c - (slam - WARN)) / WARN); die.material.opacity = 0.35 + 0.3 * Math.sin(t * 20); if (!struck && c > slam - WARN && c - dt <= slam - WARN && g?.player && Math.hypot(g.player.pos.x - x, g.player.pos.z - z) < 14) g.audio.play('fog', 0.35); }
      else if (c < slam + 0.12) { drop = 3.0 * ((c - slam) / 0.12); }
      else if (c < slam + 0.5) { drop = 3.0; die.material.opacity = 0; if (!struck) { struck = true; fx.dust({ x, z }, 10, 1.2); g?.audio.play('slam', 0.5); if (g) for (const p of g.allPlayers()) if (p.alive && Math.abs(p.pos.x - x) < 1.25 && Math.abs(p.pos.z - z) < 0.85) g.projectileHit(p, { dmg: 40 * NUM, knock: 'heavy', src: [x, z - 2] }); } }
      else drop = 3.0 * (1 - (c - slam - 0.5) / 0.9);
      ram.position.y = base - Math.max(0, Math.min(3.0, drop));
    } });
  }
  // a furnace: a squat iron drum with a glowing mouth and a stack going up into the dark
  furnace(w, x, z, s2 = 1) {
    const Nm = this.Fm; this.at(w, x, z);
    w.cyl(1.4 * s2, 1.7 * s2, 2.6 * s2, Nm.ironDk, x, 1.3 * s2, z, 10);
    w.box(1.2 * s2, 0.9 * s2, 0.3, Nm.fire, x, 0.9 * s2, z + 1.55 * s2);
    w.cyl(0.6 * s2, 0.7 * s2, 6 * s2, Nm.iron, x, 5.5 * s2, z, 8);
    w.lights.push({ x, y: 1.5, z: z + 2 * s2, color: 0xff6a20, power: 4.5 * s2, range: 10, src: {} });
    w.ob(x, z, 1.8 * s2);
  }
  get setPieces() { return ['press', 'furnace', 'conveyor', 'moulds']; }
  setPiece(w, kind, x, z, R) {
    const Nm = this.Fm;
    this.at(w, x, z);
    if (kind === 'press') this.press(w, x, z);
    else if (kind === 'furnace') this.furnace(w, x, z, 1.2);
    else if (kind === 'conveyor') { // a belt in the floor carrying plates (and you) one way; its rails either side
      const a = R() * Math.PI, L = 10, ca = Math.cos(a), sa = Math.sin(a), dir = R() < 0.5 ? 1 : -1;
      w.box(L, 0.06, 1.6, Nm.soot, x, 0.03, z, -a);
      for (const s2 of [-1, 1]) w.box(L, 0.22, 0.14, Nm.iron, x + sa * 0.88 * s2, 0.11, z + ca * 0.88 * s2, -a);
      for (const e of [-1, 1]) { w.box(0.5, 0.5, 1.9, Nm.ironDk, x + ca * (L / 2 + 0.3) * e, 0.25, z - sa * (L / 2 + 0.3) * e, -a); }
      // the plates riding it (moved by the belt: below)
      const plates = []; for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 1.1), Nm.iron); m.rotation.y = -a; m.userData.noMerge = true; w.add(m); plates.push({ m, u: k / 4 }); }
      let y0 = null;
      w.ambient.push({ x, z, update: (dt) => {
        if (y0 == null) y0 = (w.floorAt?.(x, z) || 0) + 0.1;
        for (const P of plates) { P.u = (P.u + dt * 0.2 * dir + 1) % 1; const along = (P.u - 0.5) * L; P.m.position.set(x + ca * along, y0, z - sa * along); }
        // whoever stands on it is carried along (walk against it and you go slowly); each screen moves its own
        const p = w.game?.player; if (!p?.alive) return;
        const dx = p.pos.x - x, dz = p.pos.z - z, u = dx * ca - dz * sa, v = dx * sa + dz * ca;
        if (Math.abs(u) < L / 2 && Math.abs(v) < 0.8 && (p.pos.y || 0) < y0 + 0.6) p.move?.(ca * 2.2 * dir * dt, -sa * 2.2 * dir * dt);
      } });
    } else { // moulds: a ring of iron moulds round a pouring ladle on its chains
      for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28, px = x + Math.cos(a) * 3, pz = z + Math.sin(a) * 3; this.at(w, px, pz); w.box(1.3, 0.6, 1.3, Nm.iron, px, 0.3, pz); w.box(1, 0.06, 1, k % 2 ? Nm.molten : Nm.soot, px, 0.62, pz); w.ob(px, pz, 0.7); }
      this.at(w, x, z); w.cyl(0.8, 0.6, 1, Nm.ironDk, x, 3.2, z, 8); w.box(0.9, 0.08, 0.9, Nm.molten, x, 3.72, z);
      for (const s2 of [-1, 1]) w.box(0.06, 4, 0.06, Nm.chain, x + s2 * 0.7, 5.6, z);
      w.lights.push({ x, y: 3.8, z, color: 0xff7a30, power: 3, range: 8, src: {} });
    }
  }
  // ---------- the buildings: black iron chapels of the Choir, riveted, their windows lit by the forge ----------
  buildingMats(w, b) { const Nm = this.Fm; return { wall: b.kind === 'shell' ? Nm.iron : Nm.ironDk, trim: Nm.rust }; }
  windowMat(w, b, lit) { return lit ? this.Fm.fire : this.Fm.soot; }
  decorateBuilding(w, b, segs) {
    const Nm = this.Fm;
    for (const s of segs) {
      if (!s.outer || s.door) continue;
      const out = s.outer === 's' || s.outer === 'e' ? 1 : -1, face = s.line + out * 0.29;
      const put = (a0, a1, y0, y1, mat, d = 0.1) => { const len = a1 - a0, hh = y1 - y0, mid = (a0 + a1) / 2; if (len <= 0.02 || hh <= 0.02) return; this.into(w, b.tall, () => (s.alongX ? w.box(len, hh, d, mat, mid, y0 + hh / 2, face) : w.box(d, hh, len, mat, face, y0 + hh / 2, mid))); };
      put(s.a0, s.a1, 0, 0.25, Nm.rust, 0.14); put(s.a0, s.a1, b.h - 0.25, b.h, Nm.rust, 0.14);
      for (let a = s.a0 + 1.2; a < s.a1 - 0.6; a += 2.4) put(a - 0.12, a + 0.12, 0, b.h, Nm.iron, 0.2); // (its ribs)
    }
  }
  roofDetail(w, b, W, D) {
    const Nm = this.Fm, y = b.h + 0.3, cx = b.cx, cz = b.cz;
    w.box(W + 0.3, 0.3, D + 0.3, Nm.ironDk, cx, y, cz);
    // a peaked iron roof-ridge and a stack with the forge's glow at its mouth
    w.box(W * 0.2, 0.9, D + 0.3, Nm.iron, cx, y + 0.5, cz);
    this.into(w, b.tall, () => { w.cyl(0.35, 0.45, 2.8, Nm.iron, b.x1 - 1.2, y + 1.5, b.z0 + 1.2, 8); w.cyl(0.38, 0.38, 0.2, Nm.fire, b.x1 - 1.2, y + 2.95, b.z0 + 1.2, 8); });
  }
  furnish(w, b) { Wormways.prototype.__proto__.furnish.call(this, w, b); }
}

// ======================= GLASSHALLOW =======================
// terraces of black glass round the still black lake, or islands of it out in the water; crystal everywhere, pillars
// of it standing in the clearings (the Prism Lancers bank their beams off them: world.prisms)
export class CarvedGlass extends Carved(Glasshallow, 'glass', GLASSHALLOW, 0x61a55) {
  get edgeLook() { return 'basalt'; }
  get setPieces() { return ['grove', 'mirrors', 'cairn']; }
  get scatter() { return [['bones', 3], ['rock', 5], ['puddle', 2]]; }
  isWet(k, x, z) { const Cv = this.Cv; if (Cv.shape === 'islands') return Cv.dist[k] <= 10; const c = Cv.core; return !!c && ((x - c.x) / c.rx) ** 2 + ((z - c.z) / c.rz) ** 2 < 1.3; }
  // the lake: black, a deep violet in it, still as glass; shards of crystal floating here and there catch the light
  get wetMat() { return (this.lakeMat ||= new THREE.MeshPhongMaterial({ color: 0x0e0a1c, emissive: 0x120a2a, specular: 0xb090ff, shininess: 120, flatShading: true })); }
  water(w) {
    super.water(w);
    const glint = (this.glintMat ||= new THREE.MeshBasicMaterial({ color: 0xc8b0ff }));
    for (let k = 0; k < N * N; k += 13) {
      if (!this.wet[k] || vh(k, 81) > 0.06) continue;
      const i = k % N, j = (k - i) / N, x = cellX(i), z = cellX(j);
      this.at(w, x, z); const m = w.box(0.25 + vh(x, z) * 0.3, 0.05, 0.12, glint, x, this.wetDepth - 0.26, z, vh(z, x) * 3); void m;
    }
  }
  outsideH(k, x, z) { const Cv = this.Cv; return +(Cv.near[k] + 3 + 2 * (Cv.noise(x * 3, z * 3) * 0.5 + 0.5) + Math.min(Cv.dist[k] - 1, 6) * 0.35).toFixed(2); }
  paintGround(w) {
    const Cv = this.Cv, P = (s, x0, x1, z0, z1, o) => w.paint({ x0, x1, z0, z1 }, s, o), Cc = (s, cx, cz, r, o) => w.paint({ cx, cz, r }, s, o);
    P('gravel', -50, 50, -50, 50, { amount: 0.8, edge: 3 });
    for (const p of Cv.paths) for (let k = 0; k < p.pts.length; k += 2) { const q = p.pts[k]; Cc('crystal', q.x, q.z, q.w / 2 - 0.5, { edge: 0.8, amount: 0.5 }); }
    for (const q of Object.values(this.L.squareAt)) P('crystal', ...q, { edge: 0.8, amount: 0.7 });
    for (const b of this.buildings) P('crystal', b.x0 + 0.2, b.x1 - 0.2, b.z0 + 0.2, b.z1 - 0.2, { edge: 0.05 });
  }
  dressOutside(w) {
    const Cv = this.Cv, F = (o) => w.flora.push(o);
    for (let k = 0; k < N * N; k++) {
      const d = Cv.dist[k]; if (d < 1 || d > 6 || this.wet[k]) continue;
      const i = k % N, j = (k - i) / N, x = cellX(i), z = cellX(j), q = vh(x, z, 71);
      this.at(w, x, z);
      if (q < 0.07) F({ kind: 'crystal', x, z, color: vh(x, z, 2) < 0.5 ? 'violet' : 'cyan', n: 4 + Math.floor(vh(x, z, 3) * 5), r: 0.6 + vh(x, z, 4) * 0.6, s: 1 + vh(x, z, 5) * 1.6, light: vh(x, z, 6) < 0.08 });
      else if (q < 0.12) w.rock(x, z, 0.5 + vh(x, z, 7) * 0.5, true);
    }
  }
  dressGround(w) {
    super.dressGround(w);
    // the pillars: tall crystal standing free in the clearings
    const Cv = this.Cv, R = Cv.rand, F = (o) => w.flora.push(o);
    for (const p of Cv.stops) for (let k = 0, t = 0; k < 2 && t < 20; t++) {
      const a = R() * 6.28, d = p.r * (0.45 + R() * 0.35), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
      if (!this.openAt(x, z, 2.2)) continue;
      F({ kind: 'crystal', x, z, color: R() < 0.5 ? 'violet' : 'cyan', n: 6, r: 0.5, s: 1.8, block: true, power: 4 }); w.prisms.push({ x, z }); k++;
    }
  }
  dressSquare(w, p) {
    const K = this.K, cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2, F = (o) => w.flora.push(o);
    if (p.kind === 'lakeside') { for (const x of [p.x0 + 1, p.x1 - 1]) { this.at(w, x, p.z0 + 1); w.box(0.2, 2.4, 0.2, K.silver, x, 1.2, p.z0 + 1); w.box(0.3, 0.3, 0.3, K.glowViolet, x, 2.5, p.z0 + 1); w.lights.push({ x, y: 2.4, z: p.z0 + 1, color: 0xb090ff, power: 3, range: 7, src: {} }); } }
    else if (p.kind === 'gardens') { for (const [x, z] of [[p.x0 + 1.5, p.z0 + 1.5], [p.x1 - 1.5, p.z0 + 1.5], [p.x0 + 1.5, p.z1 - 1.5], [p.x1 - 1.5, p.z1 - 1.5]]) F({ kind: 'crystal', x, z, color: 'cyan', n: 5, r: 0.6, s: 1.2 }); }
    else if (p.kind === 'terrace') { for (let x = p.x0 + 0.5; x <= p.x1 - 0.5; x += 2) { this.at(w, x, p.z0 + 0.4); w.box(0.3, 1, 0.3, K.pale, x, 0.5, p.z0 + 0.4); } }
    else if (p.kind === 'vein') { for (let k = 0; k < 6; k++) F({ kind: 'crystal', x: p.x0 + 1 + k * ((p.x1 - p.x0 - 2) / 5), z: p.z1 - 1, color: 'violet', n: 4, r: 0.5, light: k % 3 === 0 }); }
    void cx; void cz;
  }
  setPiece(w, kind, x, z, R) {
    const K = this.K, F = (o) => w.flora.push(o);
    this.at(w, x, z);
    if (kind === 'grove') { for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28, px = x + Math.cos(a) * 2.6, pz = z + Math.sin(a) * 2.6; F({ kind: 'crystal', x: px, z: pz, color: k % 2 ? 'violet' : 'cyan', n: 6, r: 0.5, s: 2.2, block: true, light: k === 0 }); w.prisms.push({ x: px, z: pz }); } }
    else if (kind === 'mirrors') { // standing slabs of mirror-glass in a ring, each turned a little off the next
      for (let k = 0; k < 4; k++) { const a = k / 4 * 6.28 + 0.4, px = x + Math.cos(a) * 3, pz = z + Math.sin(a) * 3; this.at(w, px, pz); w.box(1.6, 2.6, 0.2, K.silver, px, 1.3, pz, a + 0.3); w.box(1.3, 2.2, 0.22, K.crystalCy, px, 1.3, pz, a + 0.3); w.ob(px, pz, 0.9); }
    } else { for (let k = 0; k < 5; k++) w.rock(x + (R() - 0.5) * 2.4, z + (R() - 0.5) * 2.4, 0.6 + R() * 0.4, true); F({ kind: 'crystal', x, z, color: 'violet', n: 3, r: 0.4, s: 1.6, light: true }); w.ob(x, z, 1.6); }
  }
}

City.MAPS.spire = CarvedSpire;
City.MAPS.gantry = CarvedGantry;
City.MAPS.lanternhold = CarvedLantern;
City.MAPS.wormways = CarvedWorm;
City.MAPS.glasshallow = CarvedGlass;

City.MAPS.ward = CarvedWard;
City.MAPS.sump = CarvedSump;
City.MAPS.vigil = CarvedVigil;
City.MAPS.nave = CarvedNave;
