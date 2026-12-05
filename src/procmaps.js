// The raid maps laid out fresh every raid (procgen.js lays them out from the raid's seed; 2026-12-05): each keeps its
// area's own buildings, shrines, chests, drums and basements (ward.js, cut.js) and builds the generated plan, ground,
// heights and dressing in place of the hand-laid one. In a party everyone builds the host's seed: the same map.
import * as THREE from 'three';
import { City, GRID } from './city.js';
import { Ward, WARD } from './ward.js';
import { Cut, CUT } from './cut.js';
import { candles, bones, corpse, sacks, cart, crows, bloodStain, skullStake } from './decor.js';
import { genAshfall, genSump } from './procgen.js';

const { vh } = GRID;

// ---------- the dressing both share (each prop at ground level: lifted onto the ground after, settle) ----------
export function dressCommon(map, w, p) {
  const M = w.mats, F = (o) => w.flora.push(o);
  map.at(w, p.x, p.z);
  switch (p.kind) {
    case 'lamp': map.lampPost(w, p.x, p.z); break;
    case 'corpse': corpse(w, p.x, p.z, p.ry); break;
    case 'crows': crows(w, p.x, p.z, 3 + Math.floor(p.s * 2)); break;
    case 'bones': bones(w, p.x, p.z); break;
    case 'sacks': sacks(w, p.x, p.z); break;
    case 'cart': cart(w, p.x, p.z, p.ry); break;
    case 'blood': bloodStain(w, p.x, p.z, p.s); break;
    case 'stake': skullStake(w, p.x, p.z); break;
    case 'crate': w.crate(p.x, p.z, 0.6 + p.s * 0.2); break;
    case 'rock': w.rock(p.x, p.z, 0.5 + p.s * 0.5, p.s < 0.95); break;
    case 'rubble': for (let k = 0; k < 3; k++) w.rock(p.x + (vh(p.x, k) - 0.5) * 1.4, p.z + (vh(p.z, k) - 0.5) * 1.4, 0.3 + vh(k, p.x) * 0.35, true); w.box(1.6, 0.18, 0.22, M.logDark, p.x, 0.1, p.z, p.ry); break;
    case 'tree': F({ kind: 'tree', x: p.x, z: p.z, s: p.s }); F({ kind: 'leaves', x: p.x, z: p.z, r: 2.6, n: 50 }); break;
    case 'deadtree': F({ kind: 'tree', x: p.x, z: p.z, s: p.s, dead: true }); break;
    case 'bush': F({ kind: 'bush', x: p.x, z: p.z, n: 3 + Math.floor(p.s * 2) }); break;
    case 'puddle': F({ kind: 'puddle', x: p.x, z: p.z, r: 0.6 + p.s * 0.5 }); break;
    default: return false;
  }
  return true;
}

// ======================= ASHFALL WARD =======================
export class ProcWard extends Ward {
  plan() {
    this.G = genAshfall(this.seed);
    this.L = { ...WARD, ...this.G.plan, seed: this.G.seed };
    super.plan();
  }
  streets() { return this.G.streets; }

  laneWalls(w) {
    const T = w.terrain, G = this.G, S = this.S;
    this.at(w, 0, 0);
    for (const t of G.tiers) T.flat(-53, 53, t.z0, t.z1, t.h, { look: t.look, ivy: t.ivy });
    for (const l of G.links) (l.t === 'stairs' ? T.stairs.bind(T) : T.slope.bind(T))(l.x0, l.x1, l.z0, l.z1, l.hHi, l.hLo, 'z', { look: 'stone' });
    for (const l of G.ladders) T.ladder(l.x, l.z, Math.PI, l.h0, l.h1, { raised: true });
    this.terrainGroup(w);

    // the ground: cobbles over every tier, the gate road, flagstones in the market and the plaza, grass taking over
    const P = (s, x0, x1, z0, z1, o) => w.paint({ x0, x1, z0, z1 }, s, o), C = (s, cx, cz, r, o) => w.paint({ cx, cz, r }, s, o);
    for (const t of G.tiers) P('cobble', -47, 47, Math.max(-47, t.z0), Math.min(47, t.z1), { amount: 0.6, edge: 3 });
    P('cobble', -5, 5, 30, 48, { edge: 0.8 });
    for (const l of G.links) P(l.t === 'stairs' ? 'flag' : 'cobble', l.x0, l.x1, l.z0, l.z1 + 1, { edge: 0.4 });
    for (const g of G.grass) C('grass', g.x, g.z, g.r, { edge: 2.4, amount: 0.8 });
    const sq = this.L.squareAt;
    if (sq.market) P('flag', ...sq.market, { edge: 0.7 });
    if (sq.plaza) P('flag', ...sq.plaza, { edge: 0.6 });
    if (sq.cemetery) P('grass', ...sq.cemetery, { edge: 2.4 });
    if (sq.garden) P('grass', ...sq.garden, { edge: 1.6 });
    for (const b of this.buildings) if (!b.yard) P('flag', b.x0 + 0.2, b.x1 - 0.2, b.z0 + 0.2, b.z1 - 0.2, { edge: 0.05 });
    for (const b of this.buildings) if (b.yard) P('grass', b.x0, b.x1, b.z0, b.z1, { edge: 1, amount: 0.8 });
    // the parapets along the tiers' edges
    for (const q of G.parapets) this.wallRun(w, q.x0, q.x1, q.z0, q.z1, 0.9, S.stoneDk);
    for (const p of G.props) this.dressProp(w, p);
  }

  dressProp(w, p) {
    if (dressCommon(this, w, p)) return;
    const M = w.mats, S = this.S, F = (o) => w.flora.push(o);
    const cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2;
    this.at(w, cx, cz);
    if (p.kind === 'market') {
      // collapsed stalls under rotten awnings round the edge, a dry well, lamps at the corners
      const stall = (x, z, fallen) => {
        const g = new THREE.Group(); g.position.set(x, 0, z);
        const part = (W, H, D, mat, px, py, pz, rz = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), mat); m.position.set(px, py, pz); m.rotation.z = rz; g.add(m); };
        for (const [px, pz] of [[-1.2, -0.7], [1.2, -0.7], [-1.2, 0.7], [1.2, 0.7]]) part(0.12, 2.2, 0.12, S.timber, px, 1.1, pz, fallen && px > 0 ? 0.5 : 0);
        part(2.8, 0.1, 1.9, fallen ? S.awning2 : S.awning, fallen ? 0.4 : 0, fallen ? 1.6 : 2.25, 0, fallen ? -0.45 : 0);
        part(2.4, 0.8, 0.6, S.timber, 0, 0.4, 0.4); part(0.5, 0.3, 0.4, M.cloth, -0.6, 0.95, 0.4);
        w.add(g); w.solids.push({ x0: x - 1.3, x1: x + 1.3, z0: z - 0.9, z1: z + 0.9 });
      };
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = sx < 0 ? p.x0 + 2.6 : p.x1 - 2.6, z = sz < 0 ? p.z0 + 2 : p.z1 - 2; this.at(w, x, z); stall(x, z, vh(x, z) < 0.5); }
      const wx = cx + (vh(cx, 1) < 0.5 ? -4.5 : 4.5), wz = cz;
      this.at(w, wx, wz);
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; w.box(0.7, 0.8, 0.35, S.stone, wx + Math.cos(a) * 1.1, 0.4, wz + Math.sin(a) * 1.1, -a); }
      for (const s of [-1, 1]) w.box(0.14, 2.0, 0.14, S.timber, wx + s * 1.2, 1.0, wz);
      w.box(2.6, 0.14, 0.14, S.timber, wx, 2.0, wz); w.ob(wx, wz, 1.5);
      for (const [x, z] of [[p.x0 + 0.5, p.z0 + 0.5], [p.x1 - 0.5, p.z1 - 0.5]]) { this.at(w, x, z); this.lampPost(w, x, z); }
    } else if (p.kind === 'saint') {
      // the broken saint, his head long gone, at one end of the plaza; candles at his feet
      const x = p.x0 + 2.6, z = cz;
      this.at(w, x, z);
      w.box(2.6, 0.6, 2.6, S.stoneDk, x, 0.3, z); w.box(1.8, 0.8, 1.8, S.stone, x, 1.0, z);
      w.box(0.9, 2.4, 0.7, S.grave, x, 2.6, z); w.box(1.4, 0.4, 0.5, S.grave, x, 3.4, z, 0.3); w.ob(x, z, 1.6); candles(w, x + 1.4, z + 1.2, 5);
      for (const [lx, lz] of [[p.x0 + 0.5, p.z0 + 0.5], [p.x1 - 0.5, p.z0 + 0.5], [p.x0 + 0.5, p.z1 - 0.5], [p.x1 - 0.5, p.z1 - 0.5]]) { this.at(w, lx, lz); this.lampPost(w, lx, lz); }
    } else if (p.kind === 'graves') {
      // rows of leaning graves, kept off the middle (the shrine's ground) and a path through
      for (let gx = p.x0 + 1; gx < p.x1 - 0.5; gx += 2.6) for (let gz = p.z0 + 1; gz < p.z1 - 0.5; gz += 3.2) {
        const x = gx + (vh(gx, gz) - 0.5) * 0.8, z = gz + (vh(gz, gx) - 0.5) * 0.6;
        if (Math.hypot(x - cx, z - cz) < 6 || vh(x, z, 3) < 0.3 || Math.abs(z - cz) < 1.4) continue;
        this.at(w, x, z);
        const tall = vh(x, z, 4) < 0.25, m = w.box(tall ? 0.5 : 0.7, tall ? 1.4 : 0.85, 0.18, S.grave, x, tall ? 0.7 : 0.42, z); m.rotation.z = (vh(x, z, 5) - 0.5) * 0.4;
        if (tall) w.box(0.7, 0.12, 0.2, S.grave, x, 1.15, z);
        w.box(0.8, 0.12, 1.3, M.rockDark, x, 0.06, z + 0.8); w.ob(x, z, 0.35);
      }
      for (const [x, z, dead] of [[p.x0 + 1, p.z0 + 1, false], [p.x1 - 1, p.z1 - 1, true]]) { F({ kind: 'tree', x, z, s: 0.9, dead }); if (!dead) F({ kind: 'leaves', x, z, r: 3, n: 60 }); }
      this.at(w, cx, cz); crows(w, cx + 3, cz - 3, 4); candles(w, cx - 2, cz + 2.5, 3);
    } else if (p.kind === 'garden') {
      // two old trees, briars, leaves everywhere, a broken bench
      for (const [x, z, s] of [[p.x0 + 2, p.z0 + 2, 1.1], [p.x1 - 2, p.z1 - 2, 0.9]]) F({ kind: 'tree', x, z, s });
      F({ kind: 'leaves', x: cx, z: cz, r: 5, n: 150 });
      for (const [x, z] of [[p.x0 + 1, p.z1 - 1], [p.x1 - 1, p.z0 + 1]]) F({ kind: 'bush', x, z, n: 4 });
      this.at(w, p.x0 + 3, cz); w.box(2.2, 0.5, 0.6, S.stone, p.x0 + 3, 0.25, cz + 3.5); w.ob(p.x0 + 3, cz + 3.5, 1.1);
    }
  }
}

// ======================= THE SUMP LINES =======================
export class ProcSump extends Cut {
  plan() {
    this.G = genSump(this.seed);
    this.L = { ...CUT, ...this.G.plan, seed: this.G.seed };
    super.plan();
  }
  streets() { return this.G.streets; }

  laneWalls(w) {
    const T = w.terrain, G = this.G, K = this.K;
    this.at(w, 0, 0);
    // the land: hills and mounds, hollows for the lakes, then the trenches cut down through it all
    for (const h of [...G.lakes, ...G.hills]) T.hill(h.x, h.z, h.r, h.h);
    for (const tr of G.trenches) {
      for (const q of tr.runs) T.flat(q.x0, q.x1, q.z0, q.z1, tr.h, { look: 'stone', ivy: 0.45 });
      for (const q of tr.ramps) T.slope(q.x0, q.x1, q.z0, q.z1, q.up > 0 ? tr.h : 0, q.up > 0 ? 0 : tr.h, q.ax, { look: 'stone' });
    }
    this.terrainGroup(w);

    // the ground: grass over the hills, mud and grime round the lakes, gravel down the trenches, cinders at the gate
    const P = (s, x0, x1, z0, z1, o) => w.paint({ x0, x1, z0, z1 }, s, o), C = (s, cx, cz, r, o) => w.paint({ cx, cz, r }, s, o);
    P('grass', -47, 47, -47, 47, { amount: 0.6, edge: 4 });
    P('cobble', -5, 5, 30, 48, { edge: 0.8 });
    for (const h of G.hills) C('grass', h.x, h.z, h.r * 0.8, { edge: 2, amount: 0.9 });
    for (const l of G.lakes) { C('dirt', l.x, l.z, l.r * 0.75, { edge: 1.4 }); C('grime', l.x, l.z, l.r * 0.5, { edge: 1 }); }
    for (const tr of G.trenches) for (const q of [...tr.runs, ...tr.ramps]) P('cobble', q.x0, q.x1, q.z0, q.z1, { edge: 0.4, amount: 0.8 });
    const sq = this.L.squareAt;
    for (const k of Object.keys(sq)) P(k === 'allot' ? 'dirt' : 'flag', ...sq[k], { edge: 0.8 });
    for (const b of this.buildings) if (b.kind !== 'tunnel') P('flag', b.x0 + 0.2, b.x1 - 0.2, b.z0 + 0.2, b.z1 - 0.2, { edge: 0.05 });

    // the lakes: still green water lying in each hollow, glowing faintly; reeds round the shore
    const water = (this.toxic ||= new THREE.MeshLambertMaterial({ color: 0x16301a, emissive: 0x0e3a18, transparent: true, opacity: 0.88, flatShading: true }));
    const shore = (this.shore ||= new THREE.MeshLambertMaterial({ color: 0x3a5a2a, emissive: 0x1a4a1a, transparent: true, opacity: 0.7, flatShading: true }));
    const scum = (this.scum ||= new THREE.MeshLambertMaterial({ color: 0x6aa84a, emissive: 0x1a4a1a, flatShading: true }));
    for (const l of G.lakes) {
      const y = l.h * 0.38, rr = l.r * Math.acos(2 * 0.38 - 1) / Math.PI; // (the shore, where the hollow's at the water's level)
      this.at(w, l.x, l.z);
      const m = new THREE.Mesh(new THREE.CircleGeometry(rr + 0.15, 20), water); m.rotation.x = -Math.PI / 2; m.position.set(l.x, y + 0.02, l.z); m.userData.noSettle = true; w.add(m);
      const o = new THREE.Mesh(new THREE.RingGeometry(rr - 0.6, rr + 0.2, 20), shore); o.rotation.x = -Math.PI / 2; o.position.set(l.x, y + 0.03, l.z); o.userData.noSettle = true; w.add(o); // (a scum of weed round the edge)
      for (let k = 0; k < 5; k++) { const a = vh(l.x, k) * 6.28, d = vh(l.z, k) * rr * 0.7; const s = new THREE.Mesh(new THREE.CircleGeometry(0.4 + vh(k, l.x) * 0.5, 6), scum); s.rotation.x = -Math.PI / 2; s.position.set(l.x + Math.cos(a) * d, y + 0.04, l.z + Math.sin(a) * d); s.userData.noSettle = true; w.add(s); }
      w.lights.push({ x: l.x, y: y + 0.6 - w.floorAt(l.x, l.z), z: l.z, color: 0x6aff7a, power: 1.6, range: rr * 1.5, src: {} });
      for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28 + vh(l.x, k), d = rr + 0.6 + vh(k, l.z) * 0.8; w.flora.push({ kind: 'bush', x: l.x + Math.cos(a) * d, z: l.z + Math.sin(a) * d, n: 2 + Math.floor(vh(a, d) * 3) }); }
    }
    // railings along the trenches' lips here and there (never across a ramp)
    for (const tr of G.trenches) for (const q of tr.runs.slice(0, 2)) {
      const along = q.x1 - q.x0 > q.z1 - q.z0;
      for (const side of [0, 1]) if (vh(q.x0 + side, q.z0) < 0.6) {
        const a0 = (along ? q.x0 : q.z0) + 2, a1 = (along ? q.x1 : q.z1) - 2;
        if (a1 - a0 < 3) continue;
        if (along) this.wallRun(w, a0, a1, side ? q.z1 + 0.45 : q.z0 - 0.85, side ? q.z1 + 0.85 : q.z0 - 0.45, 1.0, K.iron);
        else this.wallRun(w, side ? q.x1 + 0.45 : q.x0 - 0.85, side ? q.x1 + 0.85 : q.x0 - 0.45, a0, a1, 1.0, K.iron);
      }
    }
    for (const p of G.props) this.dressProp(w, p);
  }

  dressProp(w, p) {
    if (dressCommon(this, w, p)) return;
    const M = w.mats, K = this.K;
    if (p.kind === 'pipe') { this.at(w, p.x, p.z); const m = w.cyl(0.45, 0.45, 4, K.rust, p.x, 0.45, p.z, 8); m.rotation.z = Math.PI / 2; m.rotation.y = p.ry; w.ob(p.x, p.z, 1.6); return; }
    if (p.kind === 'buffer') { this.at(w, p.x, p.z); w.box(1.8, 1.2, 1.0, K.rust, p.x, 0.6, p.z, p.ry); w.box(0.4, 0.4, 0.6, K.paint, p.x, 0.9, p.z, p.ry); w.ob(p.x, p.z, 1.0); return; }
    const cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2;
    this.at(w, cx, cz);
    if (p.kind === 'turntable') {
      for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2; w.box(1.9, 0.25, 0.5, K.concreteDk, cx + Math.cos(a) * 6.0, 0.12, cz + Math.sin(a) * 6.0, -a); }
      this.lampPost(w, p.x0 + 0.5, p.z0 + 0.5);
    } else if (p.kind === 'allotment') {
      for (let x = p.x0 + 1; x < p.x1 - 1; x += 2.6) { if (Math.abs(x - cx) < 2.5) continue; w.box(0.08, 1.0, 0.08, M.log, x, 0.5, p.z0 + 0.8); w.box(0.08, 1.0, 0.08, M.log, x, 0.5, p.z1 - 0.8); }
      const sx = p.x0 + 2, sz = p.z1 - 2.5; w.box(0.1, 2.0, 0.1, M.log, sx, 1.0, sz); w.box(1.4, 0.1, 0.1, M.log, sx, 1.6, sz); w.box(0.6, 0.9, 0.3, M.cloth, sx, 1.3, sz); w.ob(sx, sz, 0.4);
    } else {
      for (const [x, z] of [[p.x0 + 1, p.z0 + 1], [p.x1 - 1.2, p.z0 + 1.4], [p.x0 + 1.4, p.z1 - 1]]) { this.at(w, x, z); w.crate(x, z, 0.8); }
      this.at(w, p.x1 - 0.5, p.z1 - 0.5); this.lampPost(w, p.x1 - 0.5, p.z1 - 0.5);
    }
  }
  // (no Pump Towers: the torchers watch from the boss sites' doors like anyone else)
  populate(w) { Ward.prototype.populate.call(this, w); }
}

City.MAPS.ward = ProcWard;
City.MAPS.sump = ProcSump;
