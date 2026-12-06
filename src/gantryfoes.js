// The Gantries' enemies (region 3 area 2: docs/region3-design.md). Each joins the enemy types (enemies.js TYPES) and
// model kits (kits.js KITS) when this module loads (regions.js imports it).
//
// Hull-Wright (fodder, comes in numbers): rivet hooks on both arms, hook pull and two-hit swipe
// Penitent Hauler (ranged, keeps distance ~9 m): hurls chunks of his load with a warning circle, chain swing when close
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

// poses (copied from vigilfoes.js / deepfoes.js)
const P_WIND_R = { torso: [0.1, -0.9, 0], armR: [-2.2, 0, -0.6], foreR: [-0.6, 0, 0], handR: [0.5, 0, 0], armL: [-0.6, 0, 0.5], foreL: [-0.9, 0, 0], legL: [-0.35, 0, 0], legR: [0.3, 0, 0], by: -0.1 };
const P_CUT_R = { torso: [0.5, 0.7, 0], armR: [-0.7, 0, 0.6], foreR: [-0.2, 0, 0], handR: [1.0, 0, 0], armL: [-0.4, 0, 0.4], foreL: [-1.0, 0, 0], legL: [-0.6, 0, 0], legR: [0.45, 0, 0], shinR: [0.4, 0, 0], by: -0.2 };
const P_WIND_L = { torso: [0.3, 0.8, 0], armL: [-2.0, 0, 0.7], foreL: [-0.5, 0, 0], armR: [-0.8, 0, -0.4], foreR: [-0.5, 0, 0], legL: [-0.5, 0, 0], legR: [0.4, 0, 0], by: -0.14 };
const P_CUT_L = { torso: [0.5, -0.6, 0], armL: [-0.8, 0, -0.6], foreL: [-0.2, 0, 0], armR: [-0.5, 0, 0.3], foreR: [-0.9, 0, 0], legL: [0.4, 0, 0], legR: [-0.6, 0, 0], shinL: [0.4, 0, 0], by: -0.2 };
const P_RAISE = { torso: [-0.35, 0, 0], armR: [-3.0, 0, -0.2], foreR: [-0.5, 0, 0], handR: [0.8, 0, 0], armL: [-2.8, 0, 0.3], foreL: [-0.5, 0, 0], legL: [-0.3, 0, 0], legR: [0.3, 0, 0], by: 0.02 };
const P_SLAM = { torso: [0.8, 0, 0], armR: [-0.7, 0, 0.05], foreR: [0, 0, 0], handR: [1.4, 0, 0], armL: [-0.8, 0, 0.1], legL: [-0.85, 0, 0], legR: [0.6, 0, 0], shinL: [0.5, 0, 0], shinR: [0.6, 0, 0], by: -0.35 };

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
});