// The Gantries' enemies (region 3 area 2: docs/region3-design.md). Each joins the enemy types (enemies.js TYPES) and
// model kits (kits.js KITS) when this module loads (regions.js imports it).
//
// Hull-Wright (fodder, comes in numbers): rivet hooks on both arms, hook pull and two-hit swipe
// Penitent Hauler (ranged, keeps distance ~9 m): hurls chunks of his load with a warning circle, chain swing when close
// Gargoyle Servitor (assassin): leaps to a perch, drops onto the player with a shadow tell, then scuttles
// Crane-Arm Heavy (heavy): crane arm boom weapon, wide sweep arc and overhead slam with stuck recovery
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

// =====================================================================================================
// MOVES
// =====================================================================================================

// ---------- Hull-Wright: rivet hooks on both arms, fodder ----------
const HULLWRIGHT_MOVES = {
  hook: {
    parry: true, dur: 1.0, range: 2.0, track: [0.3, 7], sfx: [0.3, 'swing'], trail: [0.3, 0.6], recover: 0.2,
    keys: [[0.28, P_WIND_R], [0.4, P_CUT_R], [0.7, P_CUT_R]],
    hits: [{ t0: 0.34, t1: 0.46, range: 2.2, arc: 1.8, dmg: 26, poise: 20, knockback: -6 }],
    move: [[0.28, 0.44, 0.6]], stopAt: 0.8,
    onTime: [{ t: 0.1, fn: glint([0.9, 0.9, 1], 'clang') }],
  },
  swipe: {
    parry: true, dur: 1.1, range: 1.9, track: [0.3, 7], sfx: [0.3, 'swing'], trail: [0.3, 0.8], recover: 0.25,
    keys: [[0.28, P_WIND_R], [0.4, P_CUT_R], [0.56, P_WIND_L], [0.68, P_CUT_L], [0.95, P_CUT_L]],
    hits: [{ t0: 0.34, t1: 0.44, range: 2.0, arc: 2.2, dmg: 20, poise: 14 }, { t0: 0.62, t1: 0.72, range: 2.0, arc: 2.2, dmg: 20, poise: 14 }],
    move: [[0.26, 0.44, 0.8], [0.54, 0.7, 0.7]], stopAt: 0.9,
  },
};

// ---------- Penitent Hauler: ranged, hurls chunks of his load ----------
const PENITENT_MOVES = {
  hurl: {
    dur: 2.6, ranged: true, range: 13, minRange: 3, track: [0.3, 3], recover: 0.4,
    keys: [[0.15, P_RAISE], [0.6, P_RAISE], [1.0, P_SLAM], [2.0, P_SLAM]],
    onTime: [
      { t: 0.15, fn: glint([0.75, 0.75, 0.85], 'clang') },
      { t: 0.6, fn: (e, g) => {
        const p = e.target; if (!p) return;
        const x = p.pos.x, z = p.pos.z;
        e._hurlAt = { x, z };
        e._hurlTele = g.fx.telegraph(x, z, 2.0, 1.2, 0xff8030);
      } },
      { t: 1.8, fn: (e, g) => {
        const s = e._hurlAt; if (!s) return;
        g.impact(s.x, s.z, 2.0, 0.5);
        areaHit(e, g, s.x, s.z, (t, d) => d < 2.0 + t.radius * 0.5, { dmg: 36, knock: 'heavy' });
        g.fx.dust({ x: s.x, z: s.z }, 10, 1.0, [0.5, 0.5, 0.55]);
        if (e._hurlTele) { e._hurlTele.dead = true; e._hurlTele = null; }
        e._hurlAt = null;
      } },
    ],
  },
  swing: {
    parry: true, dur: 1.1, range: 1.8, maxRange: 2.6, track: [0.35, 6], sfx: [0.36, 'swing'], recover: 0.3,
    keys: [[0.32, P_WIND_L], [0.48, P_CUT_L], [0.8, P_CUT_L]],
    hits: [{ t0: 0.4, t1: 0.5, range: 1.9, arc: 2.0, dmg: 28, poise: 18, knockback: 9 }],
  },
};

// ---------- Gargoyle Servitor: assassin, leaps up and drops ----------
const GARGOYLE_MOVES = {
  scuttle: {
    parry: true, dur: 1.1, range: 1.9, track: [0.3, 7], sfx: [0.3, 'swing'], trail: [0.3, 0.8], recover: 0.25,
    keys: [[0.28, P_WIND_R], [0.4, P_CUT_R], [0.56, P_WIND_L], [0.68, P_CUT_L], [0.95, P_CUT_L]],
    hits: [{ t0: 0.34, t1: 0.44, range: 2.0, arc: 2.2, dmg: 18, poise: 14 }, { t0: 0.62, t1: 0.72, range: 2.0, arc: 2.2, dmg: 18, poise: 14 }],
    move: [[0.26, 0.44, 0.8], [0.54, 0.7, 0.7]], stopAt: 0.9,
  },
};

// Gargoyle think: hides, telegraphs drop on player, then lands and scuttles
const gargoyleThink = (e, dt, p, dist) => {
  const g = e.game;
  e.dropT = (e.dropT ?? 5) - dt;
  if (!e.perched) {
    // on the ground scuttling; wait for cooldown then leap up
    if (e.dropT > 0 || dist < 3 || e.state !== 'chase') return false;
    e.perched = true; e.rig.body.visible = false; if (e.rig.shadow) e.rig.shadow.visible = false;
    g.audio.play('roll', 0.5);
    return true;
  }
  // perched (hidden): move toward player, then telegraph and drop
  if (!e.dropping) {
    const sp = 5.5 * (e.status ? e.status.slow() : 1);
    if (dist > 1.5) { const dx = (p.pos.x - e.pos.x) / dist, dz = (p.pos.z - e.pos.z) / dist; e.move(dx * sp * dt, dz * sp * dt); }
    if (dist < 3 || (e.perchT = (e.perchT || 0) + dt) > 3) {
      e.dropping = true;
      e.dropAt = { x: p.pos.x, z: p.pos.z };
      e.dropTele = g.fx.telegraph(p.pos.x, p.pos.z, 1.6, 0.9, 0x404848);
      g.audio.play('clang', 0.4);
    }
    return true;
  }
  // dropping: wait for telegraph to finish then land
  e.dropWait = (e.dropWait || 0) + dt;
  if (e.dropWait >= 0.9) {
    e.perched = false; e.dropping = false; e.dropWait = 0; e.perchT = 0;
    e.dropT = 5 + Math.random() * 2;
    e.pos.x = e.dropAt.x; e.pos.z = e.dropAt.z;
    e.rig.body.visible = true; if (e.rig.shadow) e.rig.shadow.visible = true;
    if (e.dropTele) { e.dropTele.dead = true; e.dropTele = null; }
    g.impact(e.pos.x, e.pos.z, 2, 0.4);
    areaHit(e, g, e.pos.x, e.pos.z, (t, d) => d < 1.6 + t.radius * 0.5, { dmg: 34, knock: 'heavy' });
    e.cd = 0.4;
  }
  return true;
};
const gargoyleGuard = (e, info) => (e.perched ? { ...info, dmg: 0, poise: 0, noKnock: true } : info);

// ---------- Crane-Arm Heavy: heavy, sweep/slam/stomp ----------
const CRANEARM_MOVES = {
  sweep: {
    dur: 1.6, range: 3.6, track: [0.4, 6], sfx: [0.5, 'swing'], trail: [0.4, 1.0], recover: 0.4, armor: true,
    keys: [[0.4, P_RAISE], [0.9, P_CUT_R], [1.3, P_CUT_R]],
    hits: [{ t0: 0.8, t1: 1.1, range: 3.6, arc: 3.6, dmg: 30, poise: 35, knock: 'heavy' }],
    onTime: [{ t: 0.1, fn: glint([0.7, 0.7, 0.8], 'clang') }],
  },
  slam: {
    dur: 2.0, range: 3.2, track: [0.5, 5], sfx: [0.7, 'slam'], recover: 1.2, armor: true, unparryable: true,
    keys: [[0.5, P_RAISE], [1.0, P_SLAM], [1.6, P_SLAM]],
    hits: [{ t0: 0.9, t1: 1.2, range: 3.2, arc: 1.2, dmg: 42, poise: 50, knock: 'heavy' }],
    onTime: [
      { t: 0.1, fn: glint([0.7, 0.7, 0.8], 'clang') },
      { t: 1.0, fn: (e, g) => g.impact(e.pos.x, e.pos.z, 2.5, 0.4) },
    ],
  },
  stomp: STOMP,
};

// =====================================================================================================
// the types (health as designed; NUM applied below)
// =====================================================================================================
const NEW_TYPES = {
  hullwright: {
    name: 'Hull-Wright', hp: 360, poise: 12, scale: 1.0, radius: 0.44, run: 4.5, walk: 2.2, aggro: 13, prefer: 1.7, style: 'daggers', turn: 8,
    cd: [0.4, 1.1], moves: HULLWRIGHT_MOVES, weights: { hook: 2, swipe: 3 },
    model: { cloth: 0x6a6a6a, armor: 0x5a5a62, skin: 0x8a7e72, head: 'bare', weapon: 'daggers', eyes: 0xffa060, kit: 'hullwright' },
  },
  penitent: {
    name: 'Penitent Hauler', hp: 400, poise: 16, scale: 1.05, radius: 0.48, run: 3.0, walk: 1.6, aggro: 14, prefer: 9, style: 'club', turn: 4,
    cd: [1.0, 1.9], moves: PENITENT_MOVES, weights: { hurl: 3, swing: 1 }, ranged: true, backoff: 4,
    model: { cloth: 0x6a5e4e, armor: 0x4a4a50, skin: 0x8a7e72, head: 'hood', weapon: 'club', eyes: 0xc0d8ff, kit: 'penitent' },
  },
  gargoyle: {
    name: 'Gargoyle Servitor', hp: 300, poise: 10, scale: 1.0, radius: 0.44, run: 4.8, walk: 2.3, aggro: 13, prefer: 1.6, style: 'daggers', turn: 9,
    cd: [0.3, 0.9], moves: GARGOYLE_MOVES, weights: { scuttle: 3 }, think: gargoyleThink, onReceive: gargoyleGuard,
    model: { cloth: 0x8a8a92, armor: 0x7a7a82, skin: 0x9a9aa2, head: 'bare', weapon: 'daggers', eyes: 0xd0e0ff, bulk: 0.9, kit: 'gargoyle' },
  },
  cranearm: {
    name: 'Crane-Arm Heavy', heavy: true, hp: 900, poise: 130, scale: 1.6, radius: 0.88, run: 2.7, walk: 1.3, aggro: 12, prefer: 2.4, style: 'club', turn: 2.3,
    cd: [0.9, 1.8], moves: CRANEARM_MOVES, weights: { sweep: 3, slam: 2, stomp: 1 }, superArmor: true,
    model: { cloth: 0x4a4a44, armor: 0x5a5a5a, skin: 0x7a6e66, head: 'bare', weapon: 'club', bulk: 1.5, eyes: 0xffa060, kit: 'cranearm' },
  },
};
for (const [k, T] of Object.entries(NEW_TYPES)) { T.hp *= NUM; TYPES[k] = T; }

// =====================================================================================================
// the models (kits.js): what each wears and carries. Purely visual.
// =====================================================================================================
const setWeapon = (r, g, base, tip) => { r.wpnR = g; r.base.position.set(0, 0, base); g.add(r.base); r.tip.position.set(0, 0, tip); g.add(r.tip); };

Object.assign(KITS, {
  // Hull-Wright: riveter in heavy leather apron over grey work clothes, riveted iron skullcap, iron rivet hooks in both hands
  hullwright: { weapon: true, build(r) {
    const { bulk: b } = r.dims;
    const leather = r.m(0x4a3a2a), iron = r.m(0x5a5a62), cloth = r.m(0x6a6a6a), eyeM = basic(0xffa060);
    const H = r.j.head, T = r.j.torso;
    // riveted iron skullcap
    H.add(cyl(0.17, 0.17, 0.1, iron, 8).translateY(0.28));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; H.add(box(0.025, 0.025, 0.025, iron, Math.cos(a) * 0.14, 0.26, Math.sin(a) * 0.14)); }
    // heavy leather apron over grey work clothes
    T.add(box(0.34 * b, 0.5, 0.04, leather, 0, 0.4, 0.14 * b));
    // rivets down the apron (small dark cylinders)
    for (let i = 0; i < 4; i++) T.add(cyl(0.015, 0.015, 0.02, iron, 6).translateX(0).translateY(0.55 - i * 0.1).translateZ(0.17 * b));
    // coil of chain on one shoulder
    const chain = r.m(0x3a3a3a);
    for (let i = 0; i < 5; i++) T.add(cyl(0.02, 0.02, 0.03, chain, 6).translateX(0.18 * b).translateY(0.65 - i * 0.04).translateZ(0.02));
    // iron rivet hooks in BOTH hands (short shaft + curved hook)
    const hook = (hand) => { const g = new THREE.Group(); hand.add(g); g.add(box(0.03, 0.03, 0.3, iron, 0, 0, 0.14)); g.add(rbox(0.03, 0.03, 0.18, iron, 0, -0.07, 0.3, 0.8, 0, 0)); return g; };
    setWeapon(r, hook(r.j.handR), 0.05, 0.35); r.wpnL = hook(r.j.handL);
  } },
  // Penitent Hauler: bent man in torn sackcloth, bare grey arms, hood, iron collar with chains to a big riveted iron crate on his back
  penitent: { weapon: true, build(r) {
    const { bulk: b } = r.dims;
    const sack = r.m(0x6a5e4e), skin = r.m(0x8a7e72), iron = r.m(0x4a4a50), strap = r.m(0x2a2a2e), eyeM = basic(0xc0d8ff);
    const H = r.j.head, T = r.j.torso;
    // hood
    H.add(box(0.28, 0.28, 0.28, sack, 0, 0.18, -0.01));
    const c = cone(0.16, 0.28, sack, 4); c.position.set(0, 0.44, -0.02); c.rotation.y = Math.PI / 4; H.add(c);
    // torn sackcloth on torso
    T.add(box(0.32 * b, 0.45, 0.03, sack, 0, 0.42, 0.14 * b));
    // bare grey arms (skin visible on forearms)
    for (const A of [r.j.armL, r.j.armR]) {
      A.add(box(0.08, 0.15, 0.08, skin, 0, -0.2, 0));
    }
    // iron collar
    T.add(box(0.3, 0.06, 0.22, iron, 0, 0.72, 0));
    // chains running back to the crate
    for (let i = 0; i < 3; i++) T.add(box(0.02, 0.02, 0.3, strap, -0.08 + i * 0.08, 0.7, -0.12));
    // big riveted iron crate strapped to his back (~0.5 x 0.6 x 0.4)
    const crate = box(0.5, 0.6, 0.4, iron, 0, 0.45, -0.22 * b); T.add(crate);
    // darker straps on crate
    T.add(box(0.52, 0.04, 0.04, strap, 0, 0.6, -0.22 * b));
    T.add(box(0.52, 0.04, 0.04, strap, 0, 0.3, -0.22 * b));
    // rivets on crate
    for (let i = 0; i < 4; i++) T.add(cyl(0.015, 0.015, 0.02, iron, 6).translateX(-0.15 + i * 0.1).translateY(0.5).translateZ(-0.02));
    // short loop of chain in his right hand as the weapon
    const g = new THREE.Group(); r.j.handR.add(g);
    g.add(box(0.04, 0.04, 0.2, strap, 0, 0, 0.08));
    g.add(cyl(0.03, 0.03, 0.04, iron, 6).translateY(0).translateZ(0.2));
    setWeapon(r, g, 0.05, 0.2);
  } },
  // Gargoyle Servitor: grey stone, hunched, chunky, wings, horns, claws, glowing pale eyes
  gargoyle: { weapon: true, build(r) {
    const { bulk: b } = r.dims;
    const stone = r.m(0x8a8a94), darkStone = r.m(0x5c5c64), eyeM = basic(0xd0e0ff), snow = r.m(0xe8e8ec);
    const H = r.j.head, T = r.j.torso;
    // (the hunch itself is its carriage: clips.js CARRIAGE.gargoyle)
    // push head forward and down
    H.position.z = 0.12; H.position.y -= 0.06;
    // chunky stone chest (wide thick box covering the base torso)
    T.add(box(0.52 * b, 0.5, 0.3, stone, 0, 0.4, 0.04 * b));
    // chunky stone back
    T.add(box(0.5 * b, 0.5, 0.16, darkStone, 0, 0.4, -0.16 * b));
    // stone hips (cover the base hips)
    r.j.hips.add(box(0.4 * b, 0.22, 0.26 * b, stone, 0, 0.02, 0));
    // stone legs (cover the base cloth legs)
    for (const side of [1, -1]) {
      const leg = side > 0 ? r.j.legL : r.j.legR;
      const shin = side > 0 ? r.j.shinL : r.j.shinR;
      leg.add(box(0.17 * b, 0.48, 0.19 * b, stone, 0, -0.24, 0));
      shin.add(box(0.15 * b, 0.47, 0.17 * b, darkStone, 0, -0.235, 0));
    }
    // head: angular stone block (bigger, covers base head)
    H.add(box(0.28, 0.26, 0.28, stone, 0, 0.14, 0.02));
    // heavy brow over eyes
    H.add(box(0.26, 0.05, 0.12, darkStone, 0, 0.22, 0.1));
    // glowing pale eyes
    H.add(box(0.05, 0.035, 0.02, eyeM, -0.07, 0.17, 0.16));
    H.add(box(0.05, 0.035, 0.02, eyeM, 0.07, 0.17, 0.16));
    // two small horns on head
    H.add(rbox(0.05, 0.14, 0.05, darkStone, -0.1, 0.3, 0.0, -0.3, 0, -0.2));
    H.add(rbox(0.05, 0.14, 0.05, darkStone, 0.1, 0.3, 0.0, -0.3, 0, 0.2));
    // wings: two flat boxes ~0.5 tall, 0.4 wide, angled up and out from shoulder blades
    const wing = (side) => {
      const wg = new THREE.Group();
      wg.position.set(side * 0.22, 0.55, -0.1 * b);
      wg.rotation.z = side * 0.8; // angle outward more
      wg.rotation.x = -0.5; // angle up more
      wg.rotation.y = side * 0.3; // angle forward so visible from front
      wg.add(box(0.5, 0.6, 0.05, stone, 0, 0, 0));
      // darker underside
      wg.add(box(0.48, 0.58, 0.025, darkStone, 0, 0, -0.03));
      // snow on wing top
      wg.add(box(0.44, 0.04, 0.06, snow, 0, 0.28, 0.01));
      T.add(wg);
    };
    wing(-1); wing(1);
    // snow on shoulders
    T.add(box(0.14, 0.04, 0.12, snow, -0.2 * b, 0.74, 0));
    T.add(box(0.14, 0.04, 0.12, snow, 0.2 * b, 0.74, 0));
    // stone-skin arms (thicker, cover the base arms)
    for (const A of [r.j.armL, r.j.armR]) {
      A.add(box(0.1, 0.18, 0.1, stone, 0, -0.18, 0));
    }
    // stone forearms
    for (const F of [r.j.foreL, r.j.foreR]) {
      F.add(box(0.09, 0.16, 0.09, stone, 0, -0.08, 0));
    }
    // clawed hands: three short talon boxes per hand sticking forward
    const talon = (hand) => {
      const g = new THREE.Group(); hand.add(g);
      // palm
      g.add(box(0.08, 0.05, 0.07, darkStone, 0, 0, 0.02));
      // three talons
      g.add(box(0.025, 0.025, 0.16, darkStone, -0.025, 0, 0.11));
      g.add(box(0.025, 0.025, 0.18, darkStone, 0, -0.01, 0.12));
      g.add(box(0.025, 0.025, 0.16, darkStone, 0.025, 0, 0.11));
      return g;
    };
    setWeapon(r, talon(r.j.handR), 0.05, 0.22); r.wpnL = talon(r.j.handL);
    // short stone tail
    T.add(rbox(0.05, 0.05, 0.22, stone, 0, 0.15, -0.22 * b, 0.4, 0, 0));
  } },
  // Crane-Arm Heavy: iron plates, rivets, snow on shoulders, soot on lower body, lattice girder boom with pulley/chain/hook
  cranearm: { weapon: true, build(r) {
    const { bulk: b } = r.dims;
    const iron = r.m(0x4c5058), ironDk = r.m(0x3a3d44), eyeM = basic(0xff5a2a), snow = r.m(0xe8e8ec), soot = r.m(0x1a1a1c), rivet = r.m(0x5a5e66);
    const H = r.j.head, T = r.j.torso;
    // iron chest plate
    T.add(box(0.42 * b, 0.5, 0.24, iron, 0, 0.45, 0.1 * b));
    // rivets on chest plate
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) T.add(box(0.03, 0.03, 0.03, rivet, s * 0.12 * b, 0.3 + i * 0.12, 0.22 * b));
    // iron shoulder plates
    T.add(box(0.14, 0.08, 0.16, ironDk, -0.2 * b, 0.72, 0));
    T.add(box(0.14, 0.08, 0.16, ironDk, 0.2 * b, 0.72, 0));
    // snow on shoulders
    T.add(box(0.12, 0.03, 0.14, snow, -0.2 * b, 0.76, 0));
    T.add(box(0.12, 0.03, 0.14, snow, 0.2 * b, 0.76, 0));
    // soot on lower body (dark box around hips area)
    T.add(box(0.36 * b, 0.2, 0.2, soot, 0, 0.15, 0));
    // angular iron helm
    H.add(box(0.26, 0.24, 0.26, ironDk, 0, 0.16, 0.02));
    // glowing eyes
    H.add(box(0.04, 0.03, 0.02, eyeM, -0.07, 0.18, 0.14));
    H.add(box(0.04, 0.03, 0.02, eyeM, 0.07, 0.18, 0.14));
    // counterweight/winch drum on right shoulder to show arm is mounted
    T.add(box(0.1, 0.1, 0.12, ironDk, 0.22 * b, 0.68, -0.08));
    const drum = cyl(0.05, 0.05, 0.08, iron, 6);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(0.22 * b, 0.68, -0.14);
    T.add(drum);
    // crane arm: lattice girder boom (two parallel beams with cross-braces)
    const boom = new THREE.Group(); r.j.handR.add(boom);
    // two parallel beams (0.06 cross-section, ~1.4m long)
    boom.add(box(0.06, 0.06, 1.4, iron, -0.05, 0, 0.7));
    boom.add(box(0.06, 0.06, 1.4, iron, 0.05, 0, 0.7));
    // cross-braces (lattice pattern)
    for (let i = 0; i < 5; i++) {
      const z = 0.2 + i * 0.25;
      boom.add(box(0.14, 0.03, 0.03, ironDk, 0, 0, z));
      boom.add(rbox(0.03, 0.03, 0.12, ironDk, 0, 0.04, z + 0.12, 0, 0, 0.4));
    }
    // pulley wheel at end (cylinder)
    const pulley = cyl(0.06, 0.06, 0.04, iron, 8);
    pulley.rotation.x = Math.PI / 2;
    pulley.position.set(0, 0, 1.4);
    boom.add(pulley);
    // chain: 5 links hanging down from pulley
    for (let i = 0; i < 5; i++) {
      boom.add(box(0.025, 0.06, 0.025, ironDk, 0, -0.08 - i * 0.08, 1.4));
    }
    // big hook: J-shape from 3 rbox pieces (~0.25 size)
    boom.add(box(0.04, 0.12, 0.04, iron, 0, -0.52, 1.4)); // vertical part
    boom.add(rbox(0.04, 0.04, 0.1, iron, 0, -0.6, 1.42, 0, 0, 0)); // horizontal bottom
    boom.add(rbox(0.04, 0.08, 0.04, iron, 0.03, -0.58, 1.44, 0, 0, 0.5)); // curved tip
    setWeapon(r, boom, 0.1, 1.5);
  } },
});