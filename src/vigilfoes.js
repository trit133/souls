// The Vigil Line's enemies (region 3 area 1: docs/region3-design.md). Each joins the enemy types (enemies.js TYPES) and
// model kits (kits.js KITS) when this module loads (regions.js imports it).
//
// Frostbitten Conscript (fodder, comes in numbers): bayonet rifle, stab and charge
// Mortar Crew (ranged, keeps distance ~10 m): lobs shells with a warning circle, bashes when close
// Wire-Crawler (assassin, travels under the snow): erupts beneath you with a hook pull, then slashes
// Sapper Brute (heavy): stomp, charge, vent gas cloud; tank bursts on death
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
const turnTo = (k) => (e) => { if (e.target) e.yaw += angDiff(e.yaw, e.yawTo(e.target.pos)) * k; };
const glint = (rgb, sound) => (e, g) => { g.fx.burst(tipPos(e), 12, rgb, 2.5, 0.4, 0.45); e.rig.flash(rgb[0], rgb[1], rgb[2]); if (sound) g.audio.play(sound, 0.3); };
const every = (t0, t1, step, fn) => { const out = []; for (let t = t0; t <= t1 + 1e-6; t += step) { const k = (t - t0) / (t1 - t0 || 1); out.push({ t: +t.toFixed(3), fn: (e, g) => fn(e, g, k) }); } return out; };
const S = (e) => e.rig.root.scale.y || 1;
const Y = (e) => e.pos.y || 0;
// a strike on every player near (x, z) the way a shot lands (blockable, never parried; rolls dodge it)
const areaHit = (e, g, x, z, test, q) => {
  for (const t of g.allPlayers()) if (t.alive && test(t, Math.hypot(t.pos.x - x, t.pos.z - z))) g.projectileHit(t, { dmg: q.dmg * NUM * (e.dmgScale || 1), knock: q.knock, src: [x, z], elems: q.elems || e.elems, buildMul: e.elemBuild });
};
// a lingering patch on the ground (gas cloud): hurts anyone standing in it every half second, fades out
const hazard = (g, x, z, r, dur, color, q) => {
  const w = g.world, y = w.floorAt(x, z) + 0.05;
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 18), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false }));
  disc.rotation.x = -Math.PI / 2; disc.position.set(x, y, z); g.scene.add(disc);
  let t = 0, tick = 0.25;
  const H = { x, z, update: (dt) => {
    t += dt; tick -= dt;
    disc.material.opacity = 0.5 * Math.min(1, (dur - t) / 0.6);
    if (Math.random() < dt * (q.cloud ? 26 : 10)) g.fx.norm.spawn({ x: x + (Math.random() - 0.5) * r * 1.6, y: y + (q.cloud ? 0.4 + Math.random() * 1.2 : 0.05), z: z + (Math.random() - 0.5) * r * 1.6, vy: q.cloud ? 0.3 : 0.6, life: q.cloud ? 1.4 : 0.6, size: q.cloud ? 0.6 : 0.15, size1: q.cloud ? 1.2 : 0.05, r: q.rgb[0], g: q.rgb[1], b: q.rgb[2], alpha: q.cloud ? 0.35 : 0.7, drag: 1 });
    if (tick <= 0) {
      tick = 0.5;
      for (const p of g.allPlayers()) if (p.alive && Math.hypot(p.pos.x - x, p.pos.z - z) < r + p.radius * 0.5 && Math.abs((p.pos.y || 0) - y) < 1.5) g.projectileHit(p, { dmg: q.dmg * NUM, knock: 'none', src: [x, z], elems: q.elems });
    }
    if (t >= dur) { g.scene.remove(disc); disc.geometry.dispose(); const i = w.ambient.indexOf(H); if (i >= 0) w.ambient.splice(i, 1); }
  } };
  w.ambient.push(H);
};
// a heavy's stomp behind it
const STOMP = {
  dur: 1.25, range: 3.0, track: [0.1, 1], sfx: [0.6, 'slam'], recover: 0.35, armor: true, unparryable: true, rear: true,
  keys: [
    [0.5, { legL: [-1.3, 0, 0.1], shinL: [1.2, 0, 0], torso: [-0.25, 0, 0], armL: [-0.5, 0, 0.8], armR: [-0.3, 0, -0.8], by: 0.12 }],
    [0.62, { legL: [-0.3, 0, 0.1], shinL: [0.2, 0, 0], torso: [0.3, 0, 0], armL: [-0.2, 0, 0.5], armR: [-0.2, 0, -0.5], by: -0.25 }],
  ],
  hits: [{ t0: 0.6, t1: 0.68, shape: 'circle', offset: 0, radius: 2.8, dmg: 26, poise: 45, knock: 'heavy' }],
  onTime: [{ t: 0.1, fn: (e, g) => { e.tele = g.fx.telegraph(e.pos.x, e.pos.z, 2.8, 0.55); } }, { t: 0.62, fn: (e, g) => g.impact(e.pos.x, e.pos.z, 3.0, 0.45) }],
};

// poses (copied from deepfoes.js)
const P_WIND_R = { torso: [0.1, -0.9, 0], armR: [-2.2, 0, -0.6], foreR: [-0.6, 0, 0], handR: [0.5, 0, 0], armL: [-0.6, 0, 0.5], foreL: [-0.9, 0, 0], legL: [-0.35, 0, 0], legR: [0.3, 0, 0], by: -0.1 };
const P_CUT_R = { torso: [0.5, 0.7, 0], armR: [-0.7, 0, 0.6], foreR: [-0.2, 0, 0], handR: [1.0, 0, 0], armL: [-0.4, 0, 0.4], foreL: [-1.0, 0, 0], legL: [-0.6, 0, 0], legR: [0.45, 0, 0], shinR: [0.4, 0, 0], by: -0.2 };
const P_WIND_L = { torso: [0.3, 0.8, 0], armL: [-2.0, 0, 0.7], foreL: [-0.5, 0, 0], armR: [-0.8, 0, -0.4], foreR: [-0.5, 0, 0], legL: [-0.5, 0, 0], legR: [0.4, 0, 0], by: -0.14 };
const P_CUT_L = { torso: [0.5, -0.6, 0], armL: [-0.8, 0, -0.6], foreL: [-0.2, 0, 0], armR: [-0.5, 0, 0.3], foreR: [-0.9, 0, 0], legL: [0.4, 0, 0], legR: [-0.6, 0, 0], shinL: [0.4, 0, 0], by: -0.2 };
const P_THRUST_W = { torso: [0.15, -0.55, 0], armR: [0.45, 0, -0.25], foreR: [-1.6, 0, 0], handR: [1.2, 0, 0], armL: [-1.0, 0, 0.3], legL: [-0.5, 0, 0], legR: [0.45, 0, 0], shinL: [0.4, 0, 0], shinR: [0.7, 0, 0], by: -0.3 };
const P_THRUST = { torso: [0.45, 0.3, 0], armR: [-1.5, 0, 0], foreR: [0, 0, 0], handR: [1.5, 0, 0], armL: [-0.4, 0, 0.8], legL: [-0.9, 0, 0], legR: [0.7, 0, 0], shinR: [0.5, 0, 0], by: -0.25 };
const P_CROUCH = { torso: [0.75, 0, 0], head: [-0.6, 0, 0], armR: [-0.4, 0, -0.5], foreR: [-1.0, 0, 0], armL: [-0.4, 0, 0.5], foreL: [-1.0, 0, 0], legL: [-1.2, 0, 0], legR: [-1.2, 0, 0], shinL: [1.6, 0, 0], shinR: [1.6, 0, 0], by: -0.42 };
const P_AIM = { torso: [0.1, 0.35, 0], armR: [-1.55, 0, 0], foreR: [0, 0, 0], handR: [1.5, 0, 0], armL: [-1.3, 0, 0.6], foreL: [-0.6, 0, 0], legL: [-0.4, 0, 0], legR: [0.3, 0, 0], by: -0.06 };
const P_KNEEL = { torso: [0.5, 0, 0], head: [-0.3, 0, 0], armR: [-1.0, 0, -0.3], foreR: [-0.8, 0, 0], armL: [-1.0, 0, 0.3], foreL: [-0.8, 0, 0], legL: [-1.0, 0, 0], legR: [0.3, 0, 0], shinL: [1.2, 0, 0], shinR: [0.5, 0, 0], by: -0.35 };
const P_FIRE = { torso: [0.3, 0, 0], armR: [-1.8, 0, -0.2], foreR: [-0.3, 0, 0], armL: [-1.5, 0, 0.3], foreL: [-0.5, 0, 0], legL: [-0.6, 0, 0], legR: [0.2, 0, 0], by: -0.1 };
const P_RAISE = { torso: [-0.35, 0, 0], armR: [-3.0, 0, -0.2], foreR: [-0.5, 0, 0], handR: [0.8, 0, 0], armL: [-2.8, 0, 0.3], foreL: [-0.5, 0, 0], legL: [-0.3, 0, 0], legR: [0.3, 0, 0], by: 0.02 };
const P_SLAM = { torso: [0.8, 0, 0], armR: [-0.7, 0, 0.05], foreR: [0, 0, 0], handR: [1.4, 0, 0], armL: [-0.8, 0, 0.1], legL: [-0.85, 0, 0], legR: [0.6, 0, 0], shinL: [0.5, 0, 0], shinR: [0.6, 0, 0], by: -0.35 };

// =====================================================================================================
// MOVES
// =====================================================================================================

// ---------- Frostbitten Conscript: bayonet rifle, fodder ----------
const CONSCRIPT_MOVES = {
  stab: {
    parry: true, dur: 0.9, range: 2.0, track: [0.3, 7], sfx: [0.3, 'swing'], trail: [0.3, 0.5], recover: 0.25,
    keys: [[0.28, P_THRUST_W], [0.42, P_THRUST], [0.7, P_THRUST]],
    hits: [{ t0: 0.35, t1: 0.46, range: 2.1, arc: 1.4, dmg: 28, poise: 14 }],
    move: [[0.28, 0.44, 1.4]], stopAt: 0.8,
  },
  charge: {
    parry: true, dur: 1.6, range: 6, track: [0.6, 4], recover: 0.5,
    keys: [[0.55, P_CROUCH], [0.75, P_THRUST], [1.3, P_THRUST]],
    hits: [{ t0: 0.75, t1: 1.2, range: 2.0, arc: 1.2, dmg: 32, poise: 20 }],
    move: [[0.72, 1.2, 3.5]], stopAt: 0.9,
    onTime: [{ t: 0.1, fn: glint([0.7, 0.85, 1]) }, ...Array.from({ length: 5 }, (_, i) => ({ t: 0.75 + i * 0.1, fn: (e, g) => g.fx.dust(e.pos, 2, 0.6) }))],
  },
};

// ---------- Mortar Crew: ranged, lobs shells with a warning circle ----------
const MORTAR_MOVES = {
  shell: {
    dur: 3.2, ranged: true, range: 14, minRange: 3, track: [0.3, 3], recover: 0.4,
    keys: [[0.5, P_KNEEL], [1.0, P_KNEEL], [2.0, P_FIRE], [3.0, P_KNEEL]],
    onTime: [
      { t: 0.2, fn: glint([1, 0.3, 0.15], 'clang') },
      { t: 0.6, fn: (e, g) => {
        const p = e.target; if (!p) return;
        const x = p.pos.x, z = p.pos.z;
        e._shellAt = { x, z };
        e._shellTele = g.fx.telegraph(x, z, 2.5, 1.5, 0xff3020);
        g.audio.play('bow', 0.3);
      } },
      { t: 2.1, fn: (e, g) => {
        const s = e._shellAt; if (!s) return;
        g.impact(s.x, s.z, 2.5, 0.6);
        areaHit(e, g, s.x, s.z, (t, d) => d < 2.5 + t.radius * 0.5, { dmg: 40, knock: 'heavy' });
        g.fx.dust({ x: s.x, z: s.z }, 12, 1.2);
        if (e._shellTele) { e._shellTele.dead = true; e._shellTele = null; }
        e._shellAt = null;
      } },
    ],
  },
  bash: {
    parry: true, dur: 1.1, range: 1.8, maxRange: 2.4, track: [0.35, 6], sfx: [0.36, 'swing'], recover: 0.3,
    keys: [[0.32, P_WIND_L], [0.48, P_CUT_L], [0.8, P_CUT_L]],
    hits: [{ t0: 0.4, t1: 0.5, range: 1.9, arc: 2.0, dmg: 26, poise: 18, knockback: 9 }],
  },
};

// ---------- Wire-Crawler: assassin, travels under the snow ----------
const CRAWLER_MOVES = {
  hook: {
    parry: true, dur: 1.0, range: 2.0, track: [0.3, 7], sfx: [0.3, 'swing'], trail: [0.3, 0.6], recover: 0.2,
    keys: [[0.28, P_WIND_R], [0.4, P_CUT_R], [0.7, P_CUT_R]],
    hits: [{ t0: 0.34, t1: 0.46, range: 2.2, arc: 1.8, dmg: 26, poise: 20, knockback: -6 }],
    move: [[0.28, 0.44, 0.6]], stopAt: 0.8,
  },
  slash: {
    parry: true, dur: 1.1, range: 1.9, track: [0.3, 7], sfx: [0.3, 'swing'], trail: [0.3, 0.8], recover: 0.25,
    keys: [[0.28, P_WIND_R], [0.4, P_CUT_R], [0.56, P_WIND_L], [0.68, P_CUT_L], [0.95, P_CUT_L]],
    hits: [{ t0: 0.34, t1: 0.44, range: 2.0, arc: 2.2, dmg: 18, poise: 14 }, { t0: 0.62, t1: 0.72, range: 2.0, arc: 2.2, dmg: 18, poise: 14 }],
    move: [[0.26, 0.44, 0.8], [0.54, 0.7, 0.7]], stopAt: 0.9,
  },
};
// under the snow: travels hidden, cracks warn, then erupts
const crawlerThink = (e, dt, p, dist) => {
  const g = e.game;
  e.surfT = (e.surfT ?? 4) - dt;
  if (!e.under) {
    if (e.surfT > 0 || dist < 3 || e.state !== 'chase') return false;
    e.under = true; e.cracks = 0; e.rig.body.visible = false; if (e.rig.shadow) e.rig.shadow.visible = false;
    g.fx.dust(e.pos, 14, 1.2, [0.7, 0.75, 0.8]); g.audio.play('roll', 0.6);
    return true;
  }
  // tunnelling toward you
  if (e.cracks <= 0) {
    const sp = 6.2 * e.status.slow();
    if (dist > 0.8) { const dx = (p.pos.x - e.pos.x) / dist, dz = (p.pos.z - e.pos.z) / dist; e.move(dx * sp * dt, dz * sp * dt); }
    if (Math.random() < dt * 20) g.fx.dust(e.pos, 2, 0.5, [0.7, 0.75, 0.8]);
    if (dist < 1.2 || (e.underT = (e.underT || 0) + dt) > 4) { e.cracks = 0.8; e.crackAt = { x: p.pos.x, z: p.pos.z }; e.tele = g.fx.telegraph(p.pos.x, p.pos.z, 1.6, 0.8, 0xc8d8e8); g.audio.play('slam', 0.25); }
    return true;
  }
  // cracks spread, then erupts
  e.cracks -= dt;
  if (Math.random() < dt * 30) g.fx.dust({ x: e.crackAt.x + (Math.random() - 0.5) * 2, z: e.crackAt.z + (Math.random() - 0.5) * 2 }, 1, 0.3, [0.7, 0.75, 0.8]);
  if (e.cracks <= 0) {
    e.under = false; e.underT = 0; e.surfT = 5 + Math.random() * 2;
    e.pos.x = e.crackAt.x; e.pos.z = e.crackAt.z; e.rig.body.visible = true; if (e.rig.shadow) e.rig.shadow.visible = true;
    if (e.tele) { e.tele.dead = true; e.tele = null; }
    g.impact(e.pos.x, e.pos.z, 2, 0.4);
    areaHit(e, g, e.pos.x, e.pos.z, (t, d) => d < 1.6 + t.radius * 0.5, { dmg: 26, knock: 'heavy' });
    e.cd = 0.4;
  }
  return true;
};
const crawlerGuard = (e, info) => (e.under ? { ...info, dmg: 0, poise: 0, noKnock: true } : info);

// ---------- Sapper Brute: heavy, stomp/charge/vent gas; tank bursts on death ----------
const SAPPER_MOVES = {
  stomp: STOMP,
  charge: {
    dur: 1.9, range: 7, minRange: 3.2, track: [0.6, 3], recover: 0.6, armor: true, unparryable: true, cool: 7,
    keys: [[0.55, P_THRUST_W], [0.75, { ...P_THRUST, torso: [0.7, 0, 0] }], [1.3, { ...P_THRUST, torso: [0.7, 0, 0] }]],
    hits: [{ t0: 0.75, t1: 1.25, shape: 'circle', offset: 0.9, radius: 1.4, dmg: 38, poise: 60, knockback: 14 }],
    move: [[0.72, 1.25, 7]], stopAt: 0.9,
    onTime: [{ t: 0.1, fn: glint([0.55, 0.6, 0.45]) }, ...every(0.75, 1.25, 0.08, (e, g) => g.fx.dust(e.pos, 3, 0.8))],
  },
  vent: {
    dur: 2.0, range: 3.5, maxRange: 3.5, track: [0.5, 3], recover: 0.5, armor: true,
    keys: [[0.5, P_CROUCH], [1.0, P_CROUCH], [1.6, P_CROUCH]],
    onTime: [
      { t: 0.2, fn: glint([0.55, 0.6, 0.45], 'clang') },
      { t: 1.0, fn: (e, g) => {
        hazard(g, e.pos.x, e.pos.z, 3.2, 4, 0x8a9a6a, { dmg: 9, cloud: true, rgb: [0.55, 0.6, 0.45] });
        g.audio.play('fire', 0.3);
      } },
    ],
  },
};
const sapperDie = (e) => {
  const g = e.game, x = e.pos.x, z = e.pos.z;
  g.fx.burst({ x, y: 0.5 + Y(e), z }, 26, [0.55, 0.6, 0.45], 4, 0.6, 0.3);
  g.audio.play('hurt', 0.4);
  hazard(g, x, z, 4, 5, 0x8a9a6a, { dmg: 9, cloud: true, rgb: [0.55, 0.6, 0.45] });
};

// =====================================================================================================
// the types (health as designed; NUM applied below)
// =====================================================================================================
const NEW_TYPES = {
  conscript: {
    name: 'Frostbitten Conscript', hp: 360, poise: 12, scale: 1.0, radius: 0.44, run: 4.6, walk: 2.2, aggro: 13, prefer: 1.6, style: 'spear', turn: 8,
    cd: [0.4, 1.1], moves: CONSCRIPT_MOVES, weights: { stab: 3, charge: 1.5 },
    model: { cloth: 0x8a8a8a, armor: 0x6a6a6a, skin: 0x9a8a7a, head: 'bare', weapon: 'spear', eyes: 0xc0d8ff, kit: 'conscript' },
  },
  mortar: {
    name: 'Mortar Crew', hp: 380, poise: 14, scale: 1.02, radius: 0.46, run: 3.2, walk: 1.8, aggro: 14, prefer: 10, style: 'spear', turn: 5,
    cd: [0.9, 1.8], moves: MORTAR_MOVES, weights: { shell: 3, bash: 1 }, ranged: true, backoff: 5,
    model: { cloth: 0x5a5a5a, armor: 0x4a4a4a, skin: 0x7a6e66, head: 'bare', weapon: 'spear', eyes: 0xffa060, kit: 'mortar' },
  },
  crawler: {
    name: 'Wire-Crawler', hp: 340, poise: 14, scale: 1.0, radius: 0.44, run: 4.8, walk: 2.3, aggro: 13, prefer: 1.6, style: 'daggers', turn: 9,
    cd: [0.3, 0.9], moves: CRAWLER_MOVES, weights: { hook: 2, slash: 3 }, think: crawlerThink, onReceive: crawlerGuard,
    model: { cloth: 0xd0d0d0, armor: 0x8a8a8a, skin: 0x9a9080, head: 'bare', weapon: 'daggers', eyes: 0xc0e0ff, bulk: 0.9, kit: 'crawler' },
  },
  sapper: {
    name: 'Sapper Brute', heavy: true, hp: 900, poise: 130, scale: 1.6, radius: 0.88, run: 2.7, walk: 1.3, aggro: 12, prefer: 2.4, style: 'club', turn: 2.3,
    cd: [0.9, 1.8], moves: SAPPER_MOVES, weights: { stomp: 3, charge: 2, vent: 1 }, superArmor: true, onDie: sapperDie,
    model: { cloth: 0x4a4a40, armor: 0x5a5a50, skin: 0x8a7a6a, head: 'bare', weapon: 'club', bulk: 1.5, eyes: 0xa0c080, kit: 'sapper' },
  },
};
for (const [k, T] of Object.entries(NEW_TYPES)) { T.hp *= NUM; TYPES[k] = T; }

// =====================================================================================================
// the models (kits.js): what each wears and carries. Purely visual.
// =====================================================================================================
const setWeapon = (r, g, base, tip) => { r.wpnR = g; r.base.position.set(0, 0, base); g.add(r.base); r.tip.position.set(0, 0, tip); g.add(r.tip); };

Object.assign(KITS, {
  // Frostbitten Conscript: grey-white greatcoat, round helmet with scarf, frost on shoulders, bayonet rifle
  conscript: { weapon: true, build(r) {
    const coat = r.m(0x9a9a9a), helmet = r.m(0x6a6a70), scarf = r.m(0x4a4a5a), frost = basic(0xd0e8ff), H = r.j.head, T = r.j.torso;
    // round helmet
    H.add(cyl(0.16, 0.16, 0.12, helmet, 8).translateY(0.26));
    // scarf
    H.add(box(0.22, 0.08, 0.18, scarf, 0, 0.08, 0.06));
    // frost on shoulders (pale boxes)
    for (const s of [-1, 1]) T.add(box(0.1, 0.06, 0.12, frost, s * 0.2, 0.62, 0));
    // greatcoat skirt on hips
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 0.7, 8, 1, true), coat);
    skirt.material.side = THREE.DoubleSide; skirt.position.y = -0.3; r.j.hips.add(skirt);
    // ammo pouches on belt
    T.add(box(0.08, 0.06, 0.06, r.m(0x5a4a3a), 0.18, -0.1, 0.14));
    T.add(box(0.08, 0.06, 0.06, r.m(0x5a4a3a), -0.18, -0.1, 0.14));
    // bayonet rifle in hand
    const g = new THREE.Group(); r.j.handR.add(g);
    g.add(box(0.05, 0.05, 0.9, r.m(0x3a2a1e), 0, 0, 0.35)); // stock
    g.add(cyl(0.025, 0.025, 0.5, r.m(0x5a5a62), 6).rotateX(Math.PI / 2).translateY(0.7)); // barrel
    g.add(box(0.03, 0.03, 0.3, r.m(0x8a8a94), 0, -0.04, 1.0)); // bayonet
    setWeapon(r, g, 0.1, 1.0);
  } },
  // Mortar Crew: greatcoat, gas mask, squat mortar tube carried in hands
  mortar: { weapon: true, build(r) {
    const coat = r.m(0x5a5a5a), mask = r.m(0x2a2a2a), tube = r.m(0x4a4a50), H = r.j.head, T = r.j.torso;
    // gas mask
    H.add(box(0.24, 0.22, 0.2, mask, 0, 0.14, 0.08));
    H.add(cyl(0.04, 0.04, 0.06, r.m(0x3a3a3a), 6).translateX(0.08).translateY(0.1).translateZ(0.18));
    // backpack of 3 shells (small cylinders on torso back)
    for (let i = 0; i < 3; i++) {
      const s = cyl(0.03, 0.03, 0.18, r.m(0x6a6a50), 6);
      s.position.set((i - 1) * 0.07, 0.35, -0.18);
      T.add(s);
    }
    // mortar tube in hands (squat cylinder angled up)
    const g = new THREE.Group(); r.j.handR.add(g);
    const t = cyl(0.08, 0.06, 0.7, tube, 8); t.rotation.x = -0.4; t.position.set(0, 0.1, 0.3); g.add(t);
    g.add(cyl(0.09, 0.09, 0.04, r.m(0x3a3a40), 8).rotateX(-0.4).translateY(0.45).translateZ(0.15)); // base plate
    setWeapon(r, g, 0.1, 0.5);
  } },
  // Wire-Crawler: thin hunched figure in white rags, wire wrapped round arms, two hooked blades
  crawler: { weapon: true, build(r) {
    const rag = r.m(0xd0d0d0), wire = r.m(0x2a2a2a), iron = r.m(0x6a6a72), H = r.j.head, T = r.j.torso;
    // white rags hanging off torso
    strip(r, r.j.hips, 0, 0, 0.08, 0.36, [0.35, 0.22], rag, { lx: [-0.4, 0.15], taper: 0.85 });
    // wire wrapped round arms (thin dark boxes)
    for (const A of [r.j.armL, r.j.armR]) {
      for (let i = 0; i < 3; i++) A.add(box(0.09, 0.02, 0.09, wire, 0, -0.05 - i * 0.08, 0));
    }
    // hunched: narrow head wrap
    H.add(box(0.24, 0.26, 0.24, rag, 0, 0.16, 0));
    // two hooked blades
    const hook = (hand) => { const g = new THREE.Group(); hand.add(g); g.add(box(0.03, 0.03, 0.35, iron, 0, 0, 0.16)); g.add(rbox(0.03, 0.03, 0.2, iron, 0, -0.08, 0.34, 0.9, 0, 0)); return g; };
    setWeapon(r, hook(r.j.handR), 0.05, 0.4); r.wpnL = hook(r.j.handL);
  } },
  // Sapper Brute: big man in padded coat and gas mask, rounded tank on back with two hoses, trench shovel/club
  sapper: { weapon: true, build(r) {
    const { bulk: b } = r.dims;
    const pad = r.m(0x4a4a40), mask = r.m(0x2a2a2a), tank = r.m(0x5a5a50), hose = r.m(0x1a1a1a), iron = r.m(0x5a5a62);
    const H = r.j.head, T = r.j.torso;
    // padded coat bulk
    T.add(box(0.4 * b, 0.55, 0.28, pad, 0, 0.4, 0.14 * b));
    // gas mask
    H.add(box(0.26, 0.24, 0.22, mask, 0, 0.14, 0.08));
    H.add(cyl(0.04, 0.04, 0.06, r.m(0x3a3a3a), 6).translateX(0.08).translateY(0.1).translateZ(0.18));
    // rounded tank on back
    const tk = cyl(0.14, 0.14, 0.55, tank, 8); tk.position.set(0, 0.45, -0.22 * b); T.add(tk);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), tank); cap.position.set(0, 0.72, -0.22 * b); T.add(cap);
    const cap2 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), tank); cap2.position.set(0, 0.18, -0.22 * b); T.add(cap2);
    // two hoses from tank to mask area
    T.add(box(0.03, 0.4, 0.03, hose, 0.1, 0.65, -0.06 * b));
    T.add(box(0.03, 0.4, 0.03, hose, -0.1, 0.65, -0.06 * b));
    // short trench shovel in hand
    const g = new THREE.Group(); r.j.handR.add(g);
    g.add(box(0.05, 0.05, 0.6, r.m(0x3a2a1e), 0, 0, 0.25)); // handle
    g.add(rbox(0.14, 0.02, 0.2, iron, 0, 0.06, 0.55, 0.3, 0, 0)); // blade
    setWeapon(r, g, 0.1, 0.6);
  } },
});