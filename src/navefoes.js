// The Foundry Nave's enemies (region 3 area 3: docs/region3-design.md). Each joins the enemy types (enemies.js TYPES)
// and model kits (kits.js KITS) when this module loads (regions.js imports it).
//
// Forge-Choir Acolyte (fodder, in choirs): a hammer-pike; near its brothers it leads a chant that swells, then they all
//   swing; kill one mid-chant and the others near it break and scatter a moment
// Molten Cast (ranged): an iron cast still cooling; glows brighter, then lobs molten iron that leaves a burning pool
// Choir Cantor (assassin): swings its censer wide, then bursts into steam and comes out behind you; fragile while it
//   takes shape again
// Press-Guard (heavy): welded into a press-frame; raises the press (hiss) and drives it down in a column before it,
//   the frame's vents blast steam that throws you back; a stomp behind
//
// Hooks a type can carry (enemies.js): think(e, dt, p, dist) -> true when it acted, frame(e, dt) every frame (looks),
// onDie(e), onReceive(e, info) -> info, rate(e), noGold.
import * as THREE from 'three';
import { NUM } from './scale.js';
import { TYPES } from './enemies.js';
import { angDiff } from './actor.js';
import { KITS, strip, basic } from './kits.js';
import { box, cyl, cone, rbox } from './mesh.js';

// ---------- shared bits ----------
const V = new THREE.Vector3();
const tipPos = (e) => (e.rig.tip ? e.rig.tip.getWorldPosition(new THREE.Vector3()) : e.pos.clone().setY(1.2 + (e.pos.y || 0)));
const glint = (rgb, sound) => (e, g) => { g.fx.burst(tipPos(e), 12, rgb, 2.5, 0.4, 0.45); e.rig.flash(rgb[0], rgb[1], rgb[2]); if (sound) g.audio.play(sound, 0.3); };
const S = (e) => e.rig.root.scale.y || 1;
const Y = (e) => e.pos.y || 0;
// a strike on every player near (x, z) the way a shot lands (blockable, never parried; rolls dodge it)
const areaHit = (e, g, x, z, test, q) => {
  for (const t of g.allPlayers()) if (t.alive && test(t, Math.hypot(t.pos.x - x, t.pos.z - z))) g.projectileHit(t, { dmg: q.dmg * NUM * (e.dmgScale || 1), knock: q.knock, src: [x, z], elems: q.elems || e.elems, buildMul: e.elemBuild });
};

const every = (t0, t1, step, fn) => { const out = []; for (let t = t0; t <= t1 + 1e-6; t += step) { const k = (t - t0) / (t1 - t0 || 1); out.push({ t: +t.toFixed(3), fn: (e, g) => fn(e, g, k) }); } return out; };

// poses (copied from vigilfoes.js / deepfoes.js)
const P_WIND_R = { torso: [0.1, -0.9, 0], armR: [-2.2, 0, -0.6], foreR: [-0.6, 0, 0], handR: [0.5, 0, 0], armL: [-0.6, 0, 0.5], foreL: [-0.9, 0, 0], legL: [-0.35, 0, 0], legR: [0.3, 0, 0], by: -0.1 };
const P_CUT_R = { torso: [0.5, 0.7, 0], armR: [-0.7, 0, 0.6], foreR: [-0.2, 0, 0], handR: [1.0, 0, 0], armL: [-0.4, 0, 0.4], foreL: [-1.0, 0, 0], legL: [-0.6, 0, 0], legR: [0.45, 0, 0], shinR: [0.4, 0, 0], by: -0.2 };
const P_WIND_L = { torso: [0.3, 0.8, 0], armL: [-2.0, 0, 0.7], foreL: [-0.5, 0, 0], armR: [-0.8, 0, -0.4], foreR: [-0.5, 0, 0], legL: [-0.5, 0, 0], legR: [0.4, 0, 0], by: -0.14 };
const P_CUT_L = { torso: [0.5, -0.6, 0], armL: [-0.8, 0, -0.6], foreL: [-0.2, 0, 0], armR: [-0.5, 0, 0.3], foreR: [-0.9, 0, 0], legL: [0.4, 0, 0], legR: [-0.6, 0, 0], shinL: [0.4, 0, 0], by: -0.2 };
const P_RAISE = { torso: [-0.35, 0, 0], armR: [-3.0, 0, -0.2], foreR: [-0.5, 0, 0], handR: [0.8, 0, 0], armL: [-2.8, 0, 0.3], foreL: [-0.5, 0, 0], legL: [-0.3, 0, 0], legR: [0.3, 0, 0], by: 0.02 };
const P_SLAM = { torso: [0.8, 0, 0], armR: [-0.7, 0, 0.05], foreR: [0, 0, 0], handR: [1.4, 0, 0], armL: [-0.8, 0, 0.1], legL: [-0.85, 0, 0], legR: [0.6, 0, 0], shinL: [0.5, 0, 0], shinR: [0.6, 0, 0], by: -0.35 };

// a heavy's stomp behind it (copied from vigilfoes.js)
const STOMP = {
  dur: 1.25, range: 3.0, track: [0.1, 1], sfx: [0.6, 'slam'], recover: 0.35, armor: true, unparryable: true, rear: true,
  keys: [
    [0.5, { legL: [-1.3, 0, 0.1], shinL: [1.2, 0, 0], torso: [-0.25, 0, 0], armL: [-0.5, 0, 0.8], armR: [-0.3, 0, -0.8], by: 0.12 }],
    [0.62, { legL: [-0.3, 0, 0.1], shinL: [0.2, 0, 0], torso: [0.3, 0, 0], armL: [-0.2, 0, 0.5], armR: [-0.2, 0, -0.5], by: -0.25 }],
  ],
  hits: [{ t0: 0.6, t1: 0.68, shape: 'circle', offset: 0, radius: 2.8, dmg: 26, poise: 45, knock: 'heavy' }],
  onTime: [{ t: 0.1, fn: (e, g) => { e.tele = g.fx.telegraph(e.pos.x, e.pos.z, 2.8, 0.55); } }, { t: 0.62, fn: (e, g) => g.impact(e.pos.x, e.pos.z, 3.0, 0.45) }],
};

// a burning pool of molten iron left on the floor: glows, hurts whoever stands in it (every 0.5 s), cools and goes
const POOL_LIFE = 4.5, POOL_R = 1.5;
export function moltenPool(e, g, x, z) {
  const w = g.world, y = w.floorAt(x, z) + 0.05;
  const mat = new THREE.MeshBasicMaterial({ color: 0xff6a18, transparent: true, opacity: 0.85, depthWrite: false });
  const m = new THREE.Mesh(new THREE.CircleGeometry(POOL_R, 14), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); g.scene.add(m);
  const dmg = 9 * NUM * (e.dmgScale || 1);
  let t = 0, tick = 0;
  const A = { x, z, update: (dt, time, fx) => {
    t += dt; tick -= dt;
    mat.opacity = 0.85 * Math.min(1, (POOL_LIFE - t) / 1.2); mat.color.setRGB(1, 0.36 + Math.sin(time * 6) * 0.05, 0.08);
    if (Math.random() < dt * 6) fx.add.spawn({ x: x + (Math.random() - 0.5) * 2, y: y + 0.1, z: z + (Math.random() - 0.5) * 2, vy: 1.2, life: 0.8, size: 0.1, size1: 0.02, r: 1, g: 0.55, b: 0.2 });
    if (tick <= 0) { tick = 0.5; for (const p of g.allPlayers()) if (p.alive && Math.hypot(p.pos.x - x, p.pos.z - z) < POOL_R && (p.pos.y || 0) < y + 0.6) g.projectileHit(p, { dmg, knock: 'none', src: [x, z] }); }
    if (t >= POOL_LIFE) { g.scene.remove(m); m.geometry.dispose(); mat.dispose(); const i = w.ambient.indexOf(A); if (i >= 0) w.ambient.splice(i, 1); }
  } };
  w.ambient.push(A);
}
const P_SWEEP_WIND = { torso: [0.2, 1.2, 0], armR: [-1.45, 0, -1.45], foreR: [0, 0, 0], handR: [1.5, 0, 0], armL: [-0.6, 0, 0.5], legL: [-0.4, 0, 0], legR: [0.35, 0, 0], shinR: [0.4, 0, 0], by: -0.12 };
const P_SWEEP_HIT = { torso: [0.3, -1.0, 0], armR: [-1.45, 0, 1.3], foreR: [0, 0, 0], handR: [1.5, 0, 0], armL: [-0.4, 0, 0.9], legL: [-0.6, 0, 0], legR: [0.5, 0, 0], shinR: [0.5, 0, 0], by: -0.2 };
const P_CHANT = { torso: [-0.2, 0, 0], head: [-0.3, 0, 0], armR: [-2.6, 0, -0.3], foreR: [-0.4, 0, 0], handR: [0.6, 0, 0], armL: [-2.4, 0, 0.3], foreL: [-0.4, 0, 0], legL: [-0.2, 0, 0], legR: [0.2, 0, 0], by: 0 };
const P_LOB = { torso: [-0.4, 0, 0], armR: [-2.8, 0, -0.4], foreR: [-0.9, 0, 0], armL: [-0.6, 0, 0.6], foreL: [-0.6, 0, 0], legL: [-0.3, 0, 0], legR: [0.3, 0, 0], by: 0 };
const P_THROW = { torso: [0.5, 0, 0], armR: [-1.0, 0, 0.1], foreR: [-0.1, 0, 0], armL: [-0.4, 0, 0.4], legL: [-0.6, 0, 0], legR: [0.45, 0, 0], by: -0.15 };
const P_THRUST = { torso: [0.35, 0.3, 0], armR: [-1.5, 0, 0.1], foreR: [-0.1, 0, 0], handR: [1.5, 0, 0], armL: [-1.4, 0, 0.5], foreL: [-0.6, 0, 0], legL: [-0.8, 0, 0], legR: [0.5, 0, 0], shinR: [0.4, 0, 0], by: -0.2 };

// =====================================================================================================
// MOVES
// =====================================================================================================

// ---------- Forge-Choir Acolyte: hammer-pike, fodder in choirs ----------
const ACOLYTE_MOVES = {
  thrust: {
    parry: true, dur: 1.0, range: 2.4, track: [0.3, 7], sfx: [0.32, 'swing'], trail: [0.3, 0.6], recover: 0.25,
    keys: [[0.3, P_WIND_R], [0.42, P_THRUST], [0.75, P_THRUST]],
    hits: [{ t0: 0.38, t1: 0.5, range: 2.6, arc: 1.0, dmg: 24, poise: 16 }],
    move: [[0.3, 0.46, 0.7]], stopAt: 0.85,
  },
  // the chant: it swells (all the Choir near it sing too), then one great swing
  chant: {
    parry: true, dur: 2.0, range: 2.4, track: [0.3, 5], sfx: [1.25, 'swing'], trail: [1.2, 1.5], recover: 0.35,
    keys: [[0.3, P_CHANT], [1.0, P_CHANT], [1.2, P_WIND_R], [1.38, P_CUT_R], [1.8, P_CUT_R]],
    hits: [{ t0: 1.3, t1: 1.45, range: 2.6, arc: 2.6, dmg: 34, poise: 30, knock: 'heavy' }],
    onTime: [
      { t: 0.1, fn: (e, g) => { e.chanting = true; g.audio.play('fog', 0.35); } },
      ...every(0.2, 1.0, 0.2, (e, g, k) => { g.fx.burst(new THREE.Vector3(e.pos.x, 1.9 * S(e) + Y(e), e.pos.z), 3 + Math.round(k * 5), [1, 0.6, 0.25], 1.2, 0.5, 0.3); }),
      { t: 1.4, fn: (e) => { e.chanting = false; } },
    ],
  },
};
// near two or more of its brothers it leads the chant (and they take it up); kill a chanter and those near scatter
const acolyteThink = (e, dt, p, dist) => {
  const g = e.game;
  if ((e.scatterT = (e.scatterT || 0) - dt) > 0) { const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1, sp = 3.4 * dt; e.move(dx / d * sp, dz / d * sp); e.yaw = Math.atan2(dx, dz); return true; }
  if (e.state !== 'chase' || dist > 3 || (e.chantCd = (e.chantCd ?? 3 + Math.random() * 3) - dt) > 0) return false;
  const choir = g.enemies.filter((o) => o !== e && o.alive && o.type === 'choir' && o.state !== 'attack' && Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < 7);
  if (choir.length < 1) return false;
  e.chantCd = 7 + Math.random() * 3;
  const sing = (o) => { o.lastMove = 'chant'; (o.usedAt ||= {}).chant = g.time; o.startAttack(o.moves.chant); };
  sing(e);
  for (const o of choir.slice(0, 3)) { o.chantCd = 7 + Math.random() * 3; if (o.target && Math.hypot(o.pos.x - o.target.pos.x, o.pos.z - o.target.pos.z) < 3.5) sing(o); }
  return true;
};
const acolyteDie = (e) => {
  if (!e.chanting) return;
  for (const o of e.game.enemies) if (o.alive && o.type === 'choir' && Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < 8) { o.scatterT = 1.8; if (o.state === 'attack' && o.lastMove === 'chant') o.setState('chase'); }
};

// ---------- Molten Cast: ranged, lobs molten iron ----------
const CAST_MOVES = {
  lob: {
    dur: 2.4, ranged: true, range: 13, minRange: 3, track: [0.3, 3], recover: 0.5,
    keys: [[0.4, P_LOB], [1.2, P_LOB], [1.45, P_THROW], [2.2, P_THROW]],
    onTime: [
      { t: 0.1, fn: (e, g) => { e.glowT = 1.3; g.audio.play('fire', 0.25); } },
      { t: 0.5, fn: (e, g) => { const p = e.target; if (!p) return; e._lobAt = { x: p.pos.x, z: p.pos.z }; e._lobTele = g.fx.telegraph(p.pos.x, p.pos.z, POOL_R + 0.3, 1.4, 0xff6a18); } },
      { t: 1.45, fn: (e, g) => {
        const s = e._lobAt; if (!s) return;
        // the glob: an arc of embers from its hand to where you stood
        const from = tipPos(e);
        for (let k = 0; k < 10; k++) { const f = k / 9, x = from.x + (s.x - from.x) * f, z = from.z + (s.z - from.z) * f, y = from.y + (g.world.floorAt(s.x, s.z) - from.y) * f + Math.sin(f * Math.PI) * 3; g.fx.burst(new THREE.Vector3(x, y, z), 2, [1, 0.5, 0.15], 0.6, 0.4, 0.25); }
      } },
      { t: 1.85, fn: (e, g) => {
        const s = e._lobAt; if (!s) return;
        g.audio.play('fire', 0.5); g.fx.burst(new THREE.Vector3(s.x, g.world.floorAt(s.x, s.z) + 0.3, s.z), 16, [1, 0.5, 0.15], 3, 0.6, 0.35);
        areaHit(e, g, s.x, s.z, (t, d) => d < POOL_R + t.radius * 0.5, { dmg: 26, knock: 'light' });
        moltenPool(e, g, s.x, s.z);
        if (e._lobTele) { e._lobTele.dead = true; e._lobTele = null; }
        e._lobAt = null;
      } },
    ],
  },
  sear: {
    parry: true, dur: 1.1, range: 1.8, maxRange: 2.6, track: [0.35, 6], sfx: [0.36, 'swing'], recover: 0.3,
    keys: [[0.32, P_WIND_L], [0.48, P_CUT_L], [0.8, P_CUT_L]],
    hits: [{ t0: 0.4, t1: 0.5, range: 1.9, arc: 2.0, dmg: 24, poise: 16, knockback: 7 }],
  },
};
// it glows brighter before it lobs (its seams: the kit's emissive)
const castFrame = (e, dt) => {
  const S2 = e.rig.seams; if (!S2) return;
  e.glowT = Math.max(0, (e.glowT || 0) - dt);
  const k = 0.45 + 0.55 * Math.min(1, e.glowT / 0.6) + Math.sin(e.game.time * 3 + e.pos.x) * 0.06;
  S2.emissive.setRGB(1 * k, 0.38 * k, 0.08 * k);
};

// ---------- Choir Cantor: assassin with a censer on a chain ----------
const CANTOR_MOVES = {
  censer: {
    parry: true, dur: 1.4, range: 3.0, track: [0.35, 5], sfx: [0.6, 'swing'], trail: [0.55, 0.95], recover: 0.3,
    keys: [[0.5, P_SWEEP_WIND], [0.75, P_SWEEP_HIT], [1.2, P_SWEEP_HIT]],
    hits: [{ t0: 0.62, t1: 0.85, range: 3.2, arc: 3.2, dmg: 26, poise: 20 }],
    onTime: [{ t: 0.15, fn: glint([0.85, 0.8, 0.7], 'clang') }],
  },
  stab: {
    parry: true, dur: 0.9, range: 1.9, track: [0.25, 8], sfx: [0.26, 'swing'], recover: 0.2,
    keys: [[0.22, P_WIND_R], [0.34, P_THRUST], [0.7, P_THRUST]],
    hits: [{ t0: 0.3, t1: 0.42, range: 2.0, arc: 1.2, dmg: 30, poise: 18 }],
    move: [[0.22, 0.38, 0.9]], stopAt: 0.75,
  },
};
// after a censer swing it bursts into steam and comes out behind you (a steam-burst where it went in and where it
// comes out); fragile while it takes shape (double damage for 0.7 s)
const cantorThink = (e, dt, p, dist) => {
  const g = e.game;
  if (e.steamT > 0) {
    e.steamT -= dt;
    if (e.steamT <= 0) {
      const a = p.yaw + Math.PI, x = p.pos.x + Math.sin(a) * 1.8, z = p.pos.z + Math.cos(a) * 1.8;
      if (g.world.walkable(x, z, 0.4)) { e.pos.x = x; e.pos.z = z; }
      e.yaw = Math.atan2(p.pos.x - e.pos.x, p.pos.z - e.pos.z);
      e.rig.body.visible = true; if (e.rig.shadow) e.rig.shadow.visible = true;
      g.fx.burst(new THREE.Vector3(e.pos.x, 1 + Y(e), e.pos.z), 22, [0.85, 0.85, 0.9], 2.5, 0.8, 0.5); g.audio.play('fog', 0.5);
      e.formT = 0.7; e.cd = 0.25;
    }
    return true;
  }
  e.formT = Math.max(0, (e.formT || 0) - dt);
  if (e.steamNext && dist < 7) {
    e.steamNext = false;
    g.fx.burst(new THREE.Vector3(e.pos.x, 1 + Y(e), e.pos.z), 26, [0.85, 0.85, 0.9], 3, 0.9, 0.55); g.audio.play('fog', 0.6);
    e.rig.body.visible = false; if (e.rig.shadow) e.rig.shadow.visible = false;
    e.steamT = 0.8;
    return true;
  }
  return false;
};
// (a censer swing just finished: it goes to steam the next moment it can)
const cantorFrame = (e) => { if (e.state === 'attack') e.inCenser = e.lastMove === 'censer'; else if (e.inCenser) { e.inCenser = false; e.steamNext = true; } };
const cantorGuard = (e, info) => (e.steamT > 0 ? { ...info, dmg: 0, poise: 0, noKnock: true } : e.formT > 0 ? { ...info, dmg: info.dmg * 2 } : info);

// ---------- Press-Guard: heavy, welded into a press-frame ----------
const PRESS_MOVES = {
  // the press raised (a hiss), then driven down in a column before it
  press: {
    dur: 2.0, range: 3.2, track: [0.4, 3], sfx: [1.05, 'slam'], recover: 0.6, armor: true, unparryable: true,
    keys: [[0.6, P_RAISE], [0.95, P_RAISE], [1.08, P_SLAM], [1.7, P_SLAM]],
    hits: [{ t0: 1.05, t1: 1.15, shape: 'circle', offset: 2.2, radius: 1.5, dmg: 46, poise: 60, knock: 'heavy' }],
    onTime: [
      { t: 0.2, fn: (e, g) => { g.audio.play('fog', 0.5); const f = e.fwd(); e.tele = g.fx.telegraph(e.pos.x + f.x * 2.2 * S(e) / 1.6, e.pos.z + f.z * 2.2 * S(e) / 1.6, 1.5, 0.85, 0xffa060); } },
      { t: 1.08, fn: (e, g) => { const f = e.fwd(); g.impact(e.pos.x + f.x * 2.2, e.pos.z + f.z * 2.2, 2, 0.6); g.fx.addShake(0.35); } },
    ],
  },
  // the frame's vents: steam all round that throws you back (a cue to step off and come again)
  vent: {
    dur: 1.3, range: 2.6, track: [0.1, 1], sfx: [0.55, 'fog'], recover: 0.4, armor: true, unparryable: true,
    keys: [[0.4, { torso: [0.3, 0, 0], armR: [-0.5, 0, -0.4], armL: [-0.5, 0, 0.4], legL: [-0.4, 0, 0], legR: [0.3, 0, 0], by: -0.15 }], [1.1, { torso: [0, 0, 0], by: 0 }]],
    hits: [{ t0: 0.55, t1: 0.7, shape: 'circle', offset: 0, radius: 3.0, dmg: 14, poise: 40, knockback: 14 }],
    onTime: [
      { t: 0.15, fn: (e, g) => { g.audio.play('fog', 0.4); g.fx.burst(new THREE.Vector3(e.pos.x, 1.2 * S(e) + Y(e), e.pos.z), 8, [0.85, 0.85, 0.9], 1, 0.5, 0.3); } },
      { t: 0.55, fn: (e, g) => { for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; g.fx.burst(new THREE.Vector3(e.pos.x + Math.cos(a) * 1.2, 0.8 + Y(e), e.pos.z + Math.sin(a) * 1.2), 6, [0.9, 0.9, 0.95], 4, 0.7, 0.45); } } },
    ],
  },
  stomp: STOMP,
};

// =====================================================================================================
// the types (health as designed; NUM applied below)
// =====================================================================================================
const NEW_TYPES = {
  choir: {
    name: 'Forge-Choir Acolyte', hp: 300, poise: 18, scale: 1.0, radius: 0.42, run: 4.0, walk: 2.0, aggro: 13, prefer: 2.0, style: 'spear', turn: 7,
    cd: [0.5, 1.3], moves: ACOLYTE_MOVES, weights: { thrust: 3 }, think: acolyteThink, onDie: acolyteDie,
    model: { cloth: 0x3a2a26, armor: 0x4a4440, skin: 0x8a7a6e, head: 'hood', weapon: 'spear', eyes: 0xffa040, kit: 'choir' },
  },
  cast: {
    name: 'Molten Cast', hp: 380, poise: 30, scale: 1.08, radius: 0.5, run: 2.6, walk: 1.5, aggro: 14, prefer: 8, style: 'club', turn: 4,
    cd: [1.0, 1.9], moves: CAST_MOVES, weights: { lob: 3, sear: 1 }, ranged: true, backoff: 4, frame: castFrame,
    model: { cloth: 0x2a2624, armor: 0x2e2a28, skin: 0x3a3430, head: 'bare', weapon: 'club', eyes: 0xffc060, bulk: 1.15, kit: 'cast' },
  },
  cantor: {
    name: 'Choir Cantor', hp: 280, poise: 12, scale: 1.0, radius: 0.42, run: 4.6, walk: 2.2, aggro: 14, prefer: 2.6, style: 'club', turn: 8,
    cd: [0.4, 1.0], moves: CANTOR_MOVES, weights: { censer: 3, stab: 2 }, think: cantorThink, frame: cantorFrame, onReceive: cantorGuard,
    model: { cloth: 0x2a2228, armor: 0x5a4a2a, skin: 0x9a8a7e, head: 'hood', weapon: 'club', eyes: 0xd8d0c0, kit: 'cantor' },
  },
  pressguard: {
    name: 'Press-Guard', heavy: true, hp: 950, poise: 140, scale: 1.6, radius: 0.9, run: 2.4, walk: 1.2, aggro: 12, prefer: 2.6, style: 'club', turn: 2.0,
    cd: [1.0, 1.9], moves: PRESS_MOVES, weights: { press: 3, vent: 1.5, stomp: 1 }, superArmor: true,
    model: { cloth: 0x2e2a28, armor: 0x3a3a40, skin: 0x7a6e66, head: 'bare', weapon: 'club', eyes: 0xffa060, bulk: 1.5, kit: 'pressguard' },
  },
};
for (const [k, T] of Object.entries(NEW_TYPES)) { T.hp *= NUM; TYPES[k] = T; }

// =====================================================================================================
// MODEL KITS (the low-poly rig's dressing: kits.js)
// =====================================================================================================
const setWeapon = (r, g, base, tip) => { r.wpnR = g; r.base.position.set(0, 0, base); g.add(r.base); r.tip.position.set(0, 0, tip); g.add(r.tip); };

Object.assign(KITS, {
  // Forge-Choir Acolyte: a smith-priest in a soot-black cassock and leather apron, hood up, a hammer-pike (a long haft
  // with a hammerhead and a spike)
  choir: { weapon: true, build(r) {
    const { bulk: b } = r.dims;
    const cassock = r.m(0x2e2422), leather = r.m(0x4a3424), iron = r.m(0x4a4a52), haft = r.m(0x3a2a1e), brass = r.m(0x7a5a2a);
    const H = r.j.head, T = r.j.torso;
    H.add(box(0.3, 0.3, 0.3, cassock, 0, 0.17, -0.02)); H.add(box(0.2, 0.06, 0.04, brass, 0, 0.06, 0.15)); // (the hood; a brass band over the mouth)
    T.add(box(0.36 * b, 0.6, 0.04, leather, 0, 0.32, 0.15 * b));
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.6, 8, 1, true), cassock); skirt.material.side = THREE.DoubleSide; skirt.position.y = -0.3; r.j.hips.add(skirt);
    const g = new THREE.Group(); r.j.handR.add(g);
    g.add(box(0.05, 0.05, 1.9, haft, 0, 0, 0.45));
    g.add(box(0.2, 0.16, 0.16, iron, 0, 0, 1.3)); g.add(rbox(0.05, 0.05, 0.22, iron, 0, 0, 1.5, 0, 0, 0)); g.add(box(0.07, 0.07, 0.1, brass, 0, 0, 1.18));
    setWeapon(r, g, 0.1, 1.55);
  } },
  // Molten Cast: a hulking iron figure still cooling from the mould, rough-cast and lumpy, glowing seams down its body
  // and arms (brighter before it lobs: castFrame), a ladle-scoop for a right hand
  cast: { weapon: true, build(r) {
    const { bulk: b } = r.dims;
    const iron = r.m(0x2e2a28), crust = r.m(0x3e3430);
    const seam = new THREE.MeshLambertMaterial({ color: 0x1a0a04, emissive: 0xff6a18, flatShading: true }); r.seams = seam;
    const H = r.j.head, T = r.j.torso;
    H.add(box(0.3, 0.26, 0.28, crust, 0, 0.15, 0)); H.add(box(0.2, 0.04, 0.02, seam, 0, 0.16, 0.145));
    T.add(box(0.46 * b, 0.6, 0.32 * b, iron, 0, 0.38, 0)); T.add(box(0.48 * b, 0.12, 0.34 * b, crust, 0, 0.7, 0));
    for (const [x, y] of [[-0.1, 0.5], [0.08, 0.32], [-0.04, 0.18], [0.12, 0.6]]) T.add(box(0.03, 0.16, 0.02, seam, x * b, y, 0.17 * b));
    for (const A of [r.j.foreL, r.j.foreR, r.j.armL, r.j.armR]) { A.add(box(0.15, 0.22, 0.15, crust, 0, -0.12, 0)); A.add(box(0.02, 0.14, 0.02, seam, 0.075, -0.12, 0.03)); }
    const g = new THREE.Group(); r.j.handR.add(g);
    g.add(box(0.06, 0.06, 0.5, iron, 0, 0, 0.2)); g.add(cyl(0.16, 0.12, 0.14, iron, 8).translateZ(0.5)); g.add(cyl(0.12, 0.12, 0.02, seam, 8).translateZ(0.5).translateY(0.07));
    setWeapon(r, g, 0.05, 0.5);
  } },
  // Choir Cantor: a gaunt smith-priest in a long dark robe with a brass collar, hood deep, swinging a brass censer on
  // a chain (smoke trails from it)
  cantor: { weapon: true, build(r) {
    const { bulk: b } = r.dims;
    const robe = r.m(0x2a2228), brass = r.m(0x8a6a2e), chain = r.m(0x2a2a2e), ember = basic(0xffa040);
    const H = r.j.head, T = r.j.torso;
    H.add(box(0.3, 0.32, 0.32, robe, 0, 0.18, -0.03)); const c = cone(0.17, 0.26, robe, 4); c.position.set(0, 0.42, -0.06); c.rotation.y = Math.PI / 4; H.add(c);
    T.add(cyl(0.2 * b, 0.22 * b, 0.1, brass, 8).translateY(0.68));
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, 0.9, 8, 1, true), robe); skirt.material.side = THREE.DoubleSide; skirt.position.y = -0.42; r.j.hips.add(skirt);
    const g = new THREE.Group(); r.j.handR.add(g);
    for (let k = 0; k < 5; k++) g.add(box(0.03, 0.03, 0.12, chain, 0, 0, 0.08 + k * 0.13));
    g.add(cyl(0.13, 0.1, 0.22, brass, 8).translateZ(0.8)); g.add(box(0.12, 0.05, 0.12, ember, 0, 0.1, 0.8));
    setWeapon(r, g, 0.05, 0.8);
  } },
  // Press-Guard: a hulking servitor welded into an iron press-frame: two uprights rising off its shoulders, the
  // crosshead over its head, vents on the frame; its right arm the press-ram (a heavy iron block on a shaft)
  pressguard: { weapon: true, build(r) {
    const { bulk: b } = r.dims;
    const iron = r.m(0x3a3a40), dark = r.m(0x26262a), rust = r.m(0x5a3020), brass = r.m(0x7a5a2a), eyeM = basic(0xffa060);
    const H = r.j.head, T = r.j.torso;
    H.add(box(0.3, 0.26, 0.3, dark, 0, 0.15, 0)); H.add(box(0.2, 0.04, 0.02, eyeM, 0, 0.16, 0.155));
    T.add(box(0.5 * b, 0.56, 0.34 * b, iron, 0, 0.4, 0));
    for (let k = 0; k < 4; k++) T.add(box(0.03, 0.03, 0.03, brass, (k % 2 ? 0.14 : -0.14) * b, 0.3 + Math.floor(k / 2) * 0.2, 0.18 * b));
    // the frame: uprights off the shoulders, the crosshead above, vents
    for (const s of [-1, 1]) { T.add(box(0.1, 0.95, 0.1, dark, s * 0.3 * b, 1.0, -0.05)); T.add(cyl(0.05, 0.06, 0.18, rust, 6).translateX(s * 0.3 * b).translateY(0.55).translateZ(-0.16)); }
    T.add(box(0.76 * b, 0.14, 0.18, iron, 0, 1.5, -0.05));
    const g = new THREE.Group(); r.j.handR.add(g);
    g.add(box(0.08, 0.08, 0.5, dark, 0, 0, 0.2)); g.add(box(0.36, 0.3, 0.36, iron, 0, 0, 0.6)); g.add(box(0.38, 0.06, 0.38, rust, 0, 0, 0.78));
    setWeapon(r, g, 0.1, 0.75);
  } },
});
