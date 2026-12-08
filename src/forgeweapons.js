// The Forge Reaches' weapons at work (weapons.js, weaponmoves.js; 2026-12-07): what their moves set going in the
// world, and how they look in the hand. Everything that burns, sparks or glows is the wielder's chest glow's colour
// (rig.chestGlow).
//   Siege-Lance   - Brace (planted, braced: blows from the front half get through, the one who struck it thrown back);
//                   Ferrum's Siege-Lance: each thrust leaves a short line of fire ahead, Brace 4 s
//   Siege-Hooks   - Hook Pull (a hook on its line: a light enemy dragged to you, or you to anything heavy); Cross
//                   Hook tears weapons loose (their blows weakened 3 s); the Abbess's: heavies dragged too
//   Signal-Staff  - signal rounds that burn (the third of a burst marks: +20% damage taken, 3 s), a heavy round that
//                   bursts, Ground Flare (a lobbed flare that burns the floor), Flare Wall (a wall of light that burns
//                   and slows whatever crosses it), Storm Call (lightning on the marked); Ferrum's: the storm strikes
//                   two, the wall stands 4 s
// The one who made the move does the damage (game.forgew on their screen).
import * as THREE from 'three';
import { NUM } from './scale.js';
import { basic } from './kits.js';
import { box, cyl, rbox } from './mesh.js';
import { BRACE, HOOKPULL, SIGNAL } from './weaponmoves.js';

const glowOf = (p) => p?.rig?.chestGlow ?? 0xff8a3a;
const rgbOf = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const chestOf = (e) => new THREE.Vector3(e.pos.x, 1.1 * (e.rig?.root.scale.y || 1) + (e.pos.y || 0), e.pos.z);
const levelOk = (p, e) => Math.abs((e.gy || 0) - (p.gy || 0)) <= 1.6;
const ahead = (p, d) => new THREE.Vector3(p.pos.x + p.fwd().x * d, p.pos.y || 0, p.pos.z + p.fwd().z * d);

export class ForgeWeapons {
  constructor(game) { this.g = game; this.clear(true); }
  clear(first = false) {
    if (!first) { for (const R of this.rounds) this.g.scene.remove(R.mesh); for (const L of this.lines) this.g.scene.remove(L.mesh); for (const W of this.walls) for (const m of W.meshes) this.g.scene.remove(m); }
    for (const M of this.marks || []) this.unmark(M.e);
    for (const D of this.disarms || []) if (D.e.alive) D.e.dmgScale = D.prev;
    this.rounds = []; this.pulls = []; this.lines = []; this.walls = []; this.marks = []; this.disarms = []; this.lobs = [];
  }

  // ---------- the Siege-Lance ----------
  brace(p, short = 0) {
    p.braceT = short || (p.evo === 'ferrumLance' ? BRACE.evoDur : BRACE.dur);
    const at = p.rig.tip.getWorldPosition(new THREE.Vector3());
    this.g.fx.burst(at, 14, rgbOf(glowOf(p)), 2.4, 0.4, 0.3); this.g.fx.dust({ x: p.pos.x, z: p.pos.z }, 6, 0.6);
    this.g.audio.play('clang', 0.6);
  }
  // a blow taken on the brace: the one who struck it thrown back off the point
  braceHit(p, A) {
    if (!A?.kb || A.puppet) return;
    const dx = A.pos.x - p.pos.x, dz = A.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1, k = (A.isBoss ? 0.15 : A.heavy ? 0.5 : 1) * BRACE.push;
    A.kb.set(dx / d * k, 0, dz / d * k);
    if (!A.isBoss && A.onParried) A.onParried(0.5);
    const at = p.rig.tip.getWorldPosition(new THREE.Vector3());
    this.g.fx.sparks(at, null, 18, rgbOf(glowOf(p))); this.g.audio.play('clang', 0.8); this.g.fx.addShake(0.25);
  }
  // Ferrum's Siege-Lance: a short line of fire on the floor ahead of a thrust
  burnLine(p) {
    const B = BRACE.burn;
    for (const d of [1.6, 1.6 + B.len * 0.5, 1.6 + B.len]) this.g.deepw?.fireFloor(p, ahead(p, d), B.r, B.dur);
  }

  // ---------- the Siege-Hooks ----------
  // Hook Pull: the nearest enemy on the line ahead (the locked one first): a light one dragged to you, or you pulled
  // to anything heavy (the Abbess's: heavies dragged too; never a boss)
  hookPull(p) {
    const g = this.g, f = p.fwd();
    let tgt = p.lock?.alive && p.distTo(p.lock) <= HOOKPULL.reach ? p.lock : null;
    if (!tgt) {
      let best = HOOKPULL.reach + 0.01;
      for (const e of g.enemiesAll()) {
        if (!e.alive || e.puppet || !levelOk(p, e)) continue;
        const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d = Math.hypot(dx, dz);
        if (d > best || d < 0.5 || (dx * f.x + dz * f.z) / d < Math.cos(0.6) || !g.world.lineClear(p.pos.x, p.pos.z, e.pos.x, e.pos.z)) continue;
        best = d; tgt = e;
      }
    }
    const from = p.rig.tip.getWorldPosition(new THREE.Vector3());
    g.audio.play('bow', 0.5);
    if (!tgt) { this.chainLine(p, from, ahead(p, HOOKPULL.reach).setY(from.y), 0.18); return false; }
    this.chainLine(p, from, chestOf(tgt), 0.3);
    const drag = !tgt.isBoss && !tgt.mini && (!tgt.heavy || p.evo === 'chainBlades');
    const dx = tgt.pos.x - p.pos.x, dz = tgt.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1;
    if (drag) this.pulls.push({ who: tgt, x: p.pos.x + dx / d * 1.3, z: p.pos.z + dz / d * 1.3, t: 0.25 });
    else this.pulls.push({ who: p, x: tgt.pos.x - dx / d * (tgt.radius + 0.7), z: tgt.pos.z - dz / d * (tgt.radius + 0.7), t: HOOKPULL.pullSelf, iframe: true });
    g.fx.sparks(chestOf(tgt), null, 10, rgbOf(glowOf(p)));
    return true;
  }
  // Cross Hook: the weapons of those it tore at torn loose a while (their blows weakened)
  disarm(p, range, arc, dur) {
    const f = p.fwd();
    for (const e of this.g.enemiesAll()) {
      if (!e.alive || e.puppet || e.isBoss) continue;
      const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d = Math.hypot(dx, dz);
      if (d > range + e.radius || d < 0.05 || Math.acos(Math.max(-1, Math.min(1, (dx * f.x + dz * f.z) / d))) > arc / 2) continue;
      const D = this.disarms.find((q) => q.e === e);
      if (D) { D.t = dur; continue; }
      this.disarms.push({ e, t: dur, prev: e.dmgScale || 1 }); e.dmgScale = (e.dmgScale || 1) * 0.4;
      this.g.statusPopup?.(e, 'DISARMED', '#e0d0b0');
    }
  }
  chainLine(p, a, b, life) {
    const geo = new THREE.BufferGeometry().setFromPoints([a, b]), mesh = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x9a9aa4 }));
    this.g.scene.add(mesh); this.lines.push({ mesh, t: life });
  }

  // ---------- the Signal-Staff ----------
  // a signal round off the staff's muzzle along your facing (at the locked one): burns what it hits; big: brighter;
  // mark: marks it; burst: bursts where it lands
  flareShot(p, o = {}) {
    const g = this.g, from = p.rig.tip.getWorldPosition(new THREE.Vector3());
    let dir = p.fwd().clone();
    if (p.lock?.alive) dir = new THREE.Vector3(p.lock.pos.x - p.pos.x, 0, p.lock.pos.z - p.pos.z).normalize();
    const hex = glowOf(p), mesh = new THREE.Mesh(new THREE.BoxGeometry(o.big ? 0.22 : 0.14, o.big ? 0.22 : 0.14, 0.4), basic(hex));
    mesh.position.copy(from); mesh.lookAt(from.clone().add(dir)); g.scene.add(mesh);
    this.rounds.push({ p, mesh, pos: from.clone(), vel: dir.multiplyScalar(SIGNAL.speed), t: SIGNAL.life, o, hex });
    g.fx.burst(from, 6, rgbOf(hex), 2, 0.25, 0.2);
  }
  roundHit(R, e) {
    const g = this.g, dmg = SIGNAL.dmg * (R.o.big ? 1.4 : 1) * NUM;
    if (R.o.burst) {
      g.fx.shockwave(R.pos.x, R.pos.z, R.o.burst, R.hex, 0.35); g.fx.burst(R.pos, 22, rgbOf(R.hex), 4, 0.5, 0.3); g.audio.play('fire', 0.6);
      for (const q of g.enemiesAll()) if (q.alive && levelOk(R.p, q) && Math.hypot(q.pos.x - R.pos.x, q.pos.z - R.pos.z) < R.o.burst + q.radius) g.spellDamage({ dmg: dmg * 1.2, poise: 24, pos: R.pos.clone(), kind: 'fire' }, q);
    } else if (e) {
      g.spellDamage({ dmg, poise: R.o.big ? 14 : 8, pos: R.pos.clone(), kind: 'fire' }, e);
      g.fx.burst(R.pos, 10, rgbOf(R.hex), 2.5, 0.35, 0.22);
    }
    if (R.o.mark && e?.alive) this.mark(e);
  }
  // marked: +20% damage from everything for a while (its damage-taken scale, put back after)
  mark(e) {
    const M = this.marks.find((q) => q.e === e);
    if (M) { M.t = SIGNAL.mark.dur; return; }
    this.marks.push({ e, t: SIGNAL.mark.dur, prev: e.dmgTaken });
    e.dmgTaken = (e.dmgTaken || 1) * SIGNAL.mark.mul; e.signalMarked = true;
    this.g.statusPopup?.(e, 'MARKED', '#ffd060');
  }
  unmark(e) { const M = this.marks?.find((q) => q.e === e); if (!M) return; e.dmgTaken = M.prev; e.signalMarked = false; }
  // Ground Flare: lobbed high, it lands ahead (at the locked one) and the floor burns a while
  groundFlare(p) {
    const to = p.lock?.alive && p.distTo(p.lock) < 14 ? new THREE.Vector3(p.lock.pos.x, p.lock.pos.y || 0, p.lock.pos.z) : ahead(p, 7);
    this.lobs.push({ p, from: p.rig.tip.getWorldPosition(new THREE.Vector3()), to, t: 0, dur: 0.6, hex: glowOf(p) });
    this.g.audio.play('bow', 0.4);
  }
  // Flare Wall: three flares in an arc ahead, a wall of light between them
  flareWall(p) {
    const g = this.g, W = SIGNAL.wall, f = p.fwd(), side = new THREE.Vector3(f.z, 0, -f.x), c = ahead(p, W.at), hex = glowOf(p), col = rgbOf(hex);
    const pts = [-1, 0, 1].map((k) => c.clone().addScaledVector(side, k * W.w / 2).addScaledVector(f, -Math.abs(k) * 0.8));
    const meshes = pts.map((q) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.4, 6), basic(hex)); m.position.set(q.x, (g.world.floorAt(q.x, q.z) || 0) + 0.7, q.z); g.scene.add(m); return m; });
    this.walls.push({ p, pts, meshes, t: p.evo === 'lightningRod' ? W.evoDur : W.dur, col, hit: new Map() });
    g.fx.shockwave(c.x, c.z, W.w / 2, hex, 0.35); g.audio.play('fire', 0.8);
  }
  stormCharge(p) { const at = p.rig.tip.getWorldPosition(new THREE.Vector3()); this.g.fx.burst(at, 20, rgbOf(glowOf(p)), 3, 0.6, 0.3); this.g.audio.play('fog', 0.5); }
  // Storm Call: lightning on the marked one (the locked one if it's marked); Ferrum's: and the nearest to it
  stormCall(p) {
    const g = this.g, S = SIGNAL.storm;
    const marked = g.enemiesAll().filter((e) => e.alive && e.signalMarked && p.distTo(e) <= S.reach);
    if (!marked.length) { g.ui.toastSmall?.('NOTHING MARKED'); return; }
    const first = marked.includes(p.lock) ? p.lock : marked.reduce((a, b) => (p.distTo(a) < p.distTo(b) ? a : b));
    const hits = [first];
    if (p.evo === 'lightningRod') { let near = null, bd = 12; for (const e of g.enemiesAll()) if (e.alive && e !== first && first.distTo(e) < bd) { bd = first.distTo(e); near = e; } if (near) hits.push(near); }
    for (const e of hits) {
      g.spellDamage({ dmg: S.dmg * NUM, poise: S.poise, pos: e.pos.clone(), kind: 'fire' }, e);
      this.bolt(e.pos, glowOf(p));
    }
  }
  bolt(at, hex) {
    const g = this.g, col = rgbOf(hex), y0 = g.world.floorAt(at.x, at.z) || 0;
    for (let k = 0; k < 26; k++) g.fx.add.spawn({ x: at.x + (Math.random() - 0.5) * 0.5, y: y0 + k * 0.6, z: at.z + (Math.random() - 0.5) * 0.5, vy: -1, life: 0.25, size: 0.35, size1: 0.05, r: Math.min(1, col[0] + 0.4), g: Math.min(1, col[1] + 0.4), b: Math.min(1, col[2] + 0.4) });
    g.fx.shockwave(at.x, at.z, SIGNAL.storm.r * 1.6, hex, 0.3); g.fx3d?.flash?.(new THREE.Vector3(at.x, y0 + 2, at.z), 4, new THREE.Color(1, 0.97, 0.9), 0.2);
    g.fx.addShake(0.4); g.audio.play('slam', 0.7);
  }

  update(dt) {
    const g = this.g;
    // signal rounds in flight
    for (const R of this.rounds) {
      R.t -= dt; const px = R.pos.x, pz = R.pos.z; R.pos.addScaledVector(R.vel, dt); R.mesh.position.copy(R.pos);
      if (Math.random() < dt * 40) g.fx.add.spawn({ x: R.pos.x, y: R.pos.y, z: R.pos.z, life: 0.25, size: 0.16, size1: 0.02, r: 1, g: 0.7, b: 0.3 });
      let hit = null;
      if (R.p === g.player) for (const e of g.enemiesAll()) { if (!e.alive || !levelOk(R.p, e)) continue; if (Math.hypot(e.pos.x - R.pos.x, e.pos.z - R.pos.z) < e.radius + 0.4) { hit = e; break; } }
      const wall = !g.world.lineClear(px, pz, R.pos.x, R.pos.z); // (walls stop it; props on the floor don't)
      if (hit || wall || R.t <= 0) { if (R.p === g.player && (hit || R.o.burst)) this.roundHit(R, hit); R.done = true; g.scene.remove(R.mesh); }
    }
    this.rounds = this.rounds.filter((R) => !R.done);
    // the hooks' pulls (whoever's being pulled moves there fast)
    for (const P of this.pulls) {
      const w = P.who, dx = P.x - w.pos.x, dz = P.z - w.pos.z, d = Math.hypot(dx, dz), step = Math.min(d, (d / Math.max(dt, P.t)) * dt * 1.0 + 14 * dt);
      if (d > 0.05) {
        if (w.isPlayer) w.move(dx / d * step, dz / d * step);
        else { const nx = w.pos.x + dx / d * step, nz = w.pos.z + dz / d * step; if (g.world.walkable(nx, nz, w.radius * 0.8)) { w.pos.x = nx; w.pos.z = nz; w.gy = g.world.floorAt(nx, nz); } } // (dragged on the chain: not held to its own room as its walking is)
      }
      if (P.iframe && w.isPlayer) w.iframeT = Math.max(w.iframeT || 0, 0.1);
      P.t -= dt;
    }
    this.pulls = this.pulls.filter((P) => P.t > 0);
    for (const L of this.lines) { L.t -= dt; if (L.t <= 0) { g.scene.remove(L.mesh); L.done = true; } }
    this.lines = this.lines.filter((L) => !L.done);
    // the lobbed flares (an arc, then the floor burns)
    for (const L of this.lobs) {
      L.t += dt; const k = Math.min(1, L.t / L.dur), P = L.from.clone().lerp(L.to, k); P.y += Math.sin(k * Math.PI) * 3;
      g.fx.add.spawn({ x: P.x, y: P.y, z: P.z, life: 0.3, size: 0.25, size1: 0.03, r: 1, g: 0.7, b: 0.3 });
      if (k >= 1) { L.done = true; g.deepw?.fireFloor(L.p, L.to.clone(), SIGNAL.ground.r, SIGNAL.ground.dur); }
    }
    this.lobs = this.lobs.filter((L) => !L.done);
    // the flare walls: whatever crosses one burns and is slowed (each at most every half second)
    for (const W of this.walls) {
      W.t -= dt;
      for (let k = 0; k < 2; k++) { const a = W.pts[0], b = W.pts[2], u = Math.random(), q = a.clone().lerp(b, u); g.fx.add.spawn({ x: q.x, y: (g.world.floorAt(q.x, q.z) || 0) + 0.2, z: q.z, vy: 1.5 + Math.random(), life: 0.5, size: 0.22, size1: 0.03, r: W.col[0], g: W.col[1], b: W.col[2] }); }
      if (W.p === g.player) for (const e of g.enemiesAll()) {
        if (!e.alive) continue;
        let near = false;
        for (let s = 0; s < 2 && !near; s++) { const a = W.pts[s], b = W.pts[s + 1], abx = b.x - a.x, abz = b.z - a.z, L2 = abx * abx + abz * abz, u = Math.max(0, Math.min(1, ((e.pos.x - a.x) * abx + (e.pos.z - a.z) * abz) / L2)); near = Math.hypot(e.pos.x - (a.x + abx * u), e.pos.z - (a.z + abz * u)) < e.radius + 0.6; }
        if (!near || (W.hit.get(e) || 0) > g.time) continue;
        W.hit.set(e, g.time + 0.5);
        g.spellDamage({ dmg: SIGNAL.wall.dmg * NUM, poise: 0, pos: e.pos.clone(), kind: 'fire' }, e);
        e.chillFor?.(SIGNAL.wall.slow);
      }
      if (W.t <= 0) { for (const m of W.meshes) g.scene.remove(m); W.done = true; }
    }
    this.walls = this.walls.filter((W) => !W.done);
    for (const M of this.marks) { M.t -= dt; if (M.e.alive && Math.random() < dt * 6) { const at = chestOf(M.e); at.y += 0.9; g.fx.add.spawn({ x: at.x, y: at.y, z: at.z, life: 0.4, size: 0.2, size1: 0.05, r: 1, g: 0.85, b: 0.3 }); } if (M.t <= 0 || !M.e.alive) { this.unmark(M.e); M.done = true; } }
    this.marks = this.marks.filter((M) => !M.done);
    for (const D of this.disarms) { D.t -= dt; if (D.t <= 0 || !D.e.alive) { if (D.e.alive) D.e.dmgScale = D.prev; D.done = true; } }
    this.disarms = this.disarms.filter((D) => !D.done);
  }
}

// ---------- in the hand (playerkits.js): each returns [tip, base] along the weapon group's z ----------
const PI = Math.PI;
const B = (p, w, h, d, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const k = rbox(w, h, d, m, x, y, z, rx, ry, rz); p.add(k); return k; };
const C = (p, rt, rb, h, m, x, y, z, rx = 0, ry = 0, rz = 0, seg = 8) => { const k = cyl(rt, rb, h, m, seg); k.position.set(x, y, z); k.rotation.set(rx, ry, rz); p.add(k); return k; };
const glowMat = (r, M) => (M.glowId && M.glowId !== 'default' ? M.glow : basic(r.chestGlow ?? M.glowHex ?? 0xff8a3a));
export const FORGE_WEAPONS = {
  // Siege-Lance: an iron-shod ash haft, a bayonet blade on a socket at its head, a short cross-guard below it, wire
  // bound round the grip, an iron butt-spike for bracing; its edge takes your glow when the furnace is in it
  siegelance(r, M, g) {
    C(g, 0.035, 0.04, 2.1, M.detail, 0, 0, 0.55, PI / 2);
    C(g, 0.05, 0.05, 0.12, M.trim, 0, 0, 1.6, PI / 2);
    B(g, 0.26, 0.04, 0.05, M.trim, 0, 0, 1.64);
    B(g, 0.07, 0.03, 0.62, M.main, 0, 0, 1.97); B(g, 0.03, 0.035, 0.6, glowMat(r, M), 0, 0.012, 1.99);
    for (const z of [-0.05, 0.1, 0.25]) C(g, 0.045, 0.045, 0.05, M.trim, 0, 0, z, PI / 2);
    B(g, 0.05, 0.05, 0.25, M.main, 0, 0, -0.55);
    return [2.25, -0.4];
  },
  // Siege-Hooks: a short iron-bound grip and a curved climbing hook, a spike off its back, a glow along the inner edge
  siegehooks(r, M, g) {
    C(g, 0.03, 0.035, 0.32, M.detail, 0, 0, 0.05, PI / 2);
    B(g, 0.05, 0.05, 0.06, M.trim, 0, 0, 0.22);
    B(g, 0.03, 0.04, 0.34, M.main, 0, 0, 0.4); B(g, 0.03, 0.04, 0.2, M.main, 0, -0.08, 0.6, -0.8, 0, 0); B(g, 0.025, 0.035, 0.12, M.main, 0, -0.17, 0.56, -2.2, 0, 0);
    B(g, 0.012, 0.012, 0.3, glowMat(r, M), 0, -0.024, 0.42);
    B(g, 0.025, 0.025, 0.12, M.trim, 0, 0.05, 0.34, 0.7, 0, 0);
    return [0.6, 0.1];
  },
  // Signal-Staff: a long staff with a flare-pistol bolted at its head: the barrel and its drum, a brass sight, the
  // muzzle glowing with your glow
  signalstaff(r, M, g) {
    C(g, 0.035, 0.04, 1.9, M.detail, 0, 0, 0.45, PI / 2);
    for (const z of [-0.2, 0.6, 1.2]) C(g, 0.048, 0.048, 0.05, M.trim, 0, 0, z, PI / 2);
    B(g, 0.16, 0.18, 0.28, M.main, 0, 0, 1.45); C(g, 0.09, 0.09, 0.12, M.trim, 0, -0.08, 1.42, 0, 0, PI / 2);
    C(g, 0.055, 0.06, 0.42, M.main, 0, 0.04, 1.75, PI / 2); C(g, 0.045, 0.045, 0.03, glowMat(r, M), 0, 0.04, 1.97, PI / 2);
    B(g, 0.03, 0.06, 0.05, M.trim, 0, 0.12, 1.6);
    return [1.98, -0.45];
  },
};
