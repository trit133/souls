// The Gantries' boss: The Chain-Abbess (region 3 area 2). Modelled on vigilboss.js.
// Phase 1: bound abbess with chain-whip, hook-anchors, and bound swing. Phase 2 and Lift Drop come later.
import * as THREE from 'three';
import { NUM } from './scale.js';
import { BOSSES } from './boss.js';
import { KITS, basic } from './kits.js';
import { box, cyl, cone, rbox } from './mesh.js';
import { angDiff } from './actor.js';
import { Enemy } from './enemies.js';

// ---------- shared bits (same pattern as deepbosses.js) ----------
const V = new THREE.Vector3();
const tipPos = (b) => (b.rig.tip ? b.rig.tip.getWorldPosition(new THREE.Vector3()) : b.pos.clone().setY(1.2 + (b.pos.y || 0)));
const turnTo = (k) => (b) => { if (b.target) b.yaw += angDiff(b.yaw, b.yawTo(b.target.pos)) * k; };
const glint = (rgb, sound) => (b, g) => { g.fx.burst(tipPos(b), 12, rgb, 2.5, 0.4, 0.45); b.rig.flash(rgb[0], rgb[1], rgb[2]); if (sound) g.audio.play(sound, 0.3); };
const S = (b) => b.rig.root.scale.y || 1;
const Y = (b) => b.pos.y || 0;
const areaHit = (b, g, x, z, test, q) => {
  for (const t of g.allPlayers()) if (t.alive && test(t, Math.hypot(t.pos.x - x, t.pos.z - z))) g.projectileHit(t, { dmg: q.dmg * NUM * (b.dmgScale || 1), knock: q.knock, src: [x, z], elems: q.elems || b.elems, buildMul: b.elemBuild });
};

// poses
const P_RAISE = { torso: [-0.35, 0, 0], armR: [-3.0, 0, -0.2], foreR: [-0.5, 0, 0], handR: [0.8, 0, 0], armL: [-2.8, 0, 0.3], foreL: [-0.5, 0, 0], legL: [-0.3, 0, 0], legR: [0.3, 0, 0], by: 0.02 };
const P_SLAM = { torso: [0.8, 0, 0], armR: [-0.7, 0, 0.05], foreR: [0, 0, 0], handR: [1.4, 0, 0], armL: [-0.8, 0, 0.1], legL: [-0.85, 0, 0], legR: [0.6, 0, 0], shinL: [0.5, 0, 0], shinR: [0.6, 0, 0], by: -0.35 };
const P_AIM = { torso: [0.1, 0.35, 0], armR: [-1.55, 0, 0], foreR: [0, 0, 0], handR: [1.5, 0, 0], armL: [-1.3, 0, 0.6], foreL: [-0.6, 0, 0], legL: [-0.4, 0, 0], legR: [0.3, 0, 0], by: -0.06 };
const P_WIND_R = { torso: [0.1, -0.9, 0], armR: [-2.2, 0, -0.6], foreR: [-0.6, 0, 0], handR: [0.5, 0, 0], armL: [-0.6, 0, 0.5], foreL: [-0.9, 0, 0], legL: [-0.35, 0, 0], legR: [0.3, 0, 0], by: -0.1 };
const P_CUT_R = { torso: [0.5, 0.7, 0], armR: [-0.7, 0, 0.6], foreR: [-0.2, 0, 0], handR: [1.0, 0, 0], armL: [-0.4, 0, 0.4], foreL: [-1.0, 0, 0], legL: [-0.6, 0, 0], legR: [0.45, 0, 0], shinR: [0.4, 0, 0], by: -0.2 };
const P_WIND_L = { torso: [0.3, 0.8, 0], armL: [-2.0, 0, 0.7], foreL: [-0.5, 0, 0], armR: [-0.8, 0, -0.4], foreR: [-0.5, 0, 0], legL: [-0.5, 0, 0], legR: [0.4, 0, 0], by: -0.14 };
const P_CUT_L = { torso: [0.5, -0.6, 0], armL: [-0.8, 0, -0.6], foreL: [-0.2, 0, 0], armR: [-0.5, 0, 0.3], foreR: [-0.9, 0, 0], legL: [0.4, 0, 0], legR: [-0.6, 0, 0], shinL: [0.4, 0, 0], by: -0.2 };
const P_WHISTLE = { torso: [0.05, 0, 0], armL: [-2.8, 0, 1.2], foreL: [-0.4, 0, 0], armR: [-0.3, 0, -0.3], foreR: [-0.6, 0, 0], legL: [-0.2, 0, 0], legR: [0.2, 0, 0], by: 0 };
const P_IDLE = { torso: [0.05, 0, 0], armR: [-0.3, 0, -0.2], foreR: [-0.4, 0, 0], armL: [-0.3, 0, 0.2], foreL: [-0.4, 0, 0], legL: [0, 0, 0], legR: [0, 0, 0], by: 0 };
const P_SWEEP_WIND = { torso: [0.2, 1.2, 0], armR: [-1.45, 0, -1.45], foreR: [0, 0, 0], handR: [1.5, 0, 0], armL: [-0.6, 0, 0.5], legL: [-0.4, 0, 0], legR: [0.35, 0, 0], shinR: [0.4, 0, 0], by: -0.12 };
const P_SWEEP_HIT = { torso: [0.3, -1.0, 0], armR: [-1.45, 0, 1.3], foreR: [0, 0, 0], handR: [1.5, 0, 0], armL: [-0.4, 0, 0.9], legL: [-0.6, 0, 0], legR: [0.5, 0, 0], shinR: [0.5, 0, 0], by: -0.2 };

// =====================================================================================================
// MOVES (phase 1 only — phase 2 and Lift Drop come in a later task)
// =====================================================================================================
const ABBESS_MOVES = {
  // 1. whip: long arcing chain-lash. Range 6, arc 2.6, dmg 34, knock heavy.
  whip: {
    dur: 1.6, sfx: [0.7, 'heavySwing'], trail: [0.7, 1.1],
    keys: [[0.55, P_SWEEP_WIND], [0.7, P_SWEEP_HIT], [1.1, P_SWEEP_HIT]],
    hits: [{ t0: 0.65, t1: 0.9, range: 6, arc: 2.6, dmg: 34, knock: 'heavy' }],
    onTime: [
      { t: 0.15, fn: glint([0.8, 0.75, 0.7], 'clang') },
    ],
  },
  // 2. anchors: hurl 3 hook-anchors. Telegraph circles radius 1.8 for 1.2 s at player + 3 m either side,
  //    then impact + areaHit dmg 28 knock heavy. After landing, anchors drag players for 2.5 s.
  anchors: {
    dur: 2.8, ranged: true, range: 16, minRange: 2, track: [0.3, 3], recover: 0.5,
    keys: [[0.5, P_RAISE], [1.0, P_RAISE], [1.8, P_SLAM], [2.6, P_IDLE]],
    onTime: [
      { t: 0.2, fn: glint([0.8, 0.75, 0.7], 'clang') },
      { t: 0.6, fn: (b, g) => {
        const p = b.target; if (!p) return;
        const dx = p.pos.x - b.pos.x, dz = p.pos.z - b.pos.z;
        const dist = Math.hypot(dx, dz) || 1;
        const nx = dx / dist, nz = dz / dist;
        // perpendicular for side anchors
        const px = -nz, pz = nx;
        b._volleyShots = [];
        for (const offset of [-3, 0, 3]) {
          const sx = p.pos.x + px * offset, sz = p.pos.z + pz * offset;
          const tele = g.fx.telegraph(sx, sz, 1.8, 1.2, 0x9aa0a8);
          b._volleyShots.push({ x: sx, z: sz, tele });
        }
        g.audio.play('bow', 0.3);
      } },
      { t: 1.8, fn: (b, g) => {
        if (!b._volleyShots) return;
        for (const s of b._volleyShots) {
          g.impact(s.x, s.z, 1.8, 0.5);
          areaHit(b, g, s.x, s.z, (t, d) => d < 1.8 + t.radius * 0.5, { dmg: 28, knock: 'heavy' });
          g.fx.dust({ x: s.x, z: s.z }, 8, 1.0);
          if (s.tele) { s.tele.dead = true; s.tele = null; }
        }
        // Store anchors for the drag effect
        b._anchors = b._volleyShots.map(s => ({ x: s.x, z: s.z }));
        b._anchorT = 2.5;
        b._volleyShots = null;
      } },
    ],
  },
  // 3. swing: short fast flail arc up close. Range 2.6, arc 2.4, dmg 24, poise 20, two hits, parryable.
  swing: {
    parry: true, dur: 1.2, range: 2.6, track: [0.3, 7], sfx: [0.3, 'swing'], trail: [0.3, 0.8], recover: 0.3,
    keys: [[0.28, P_WIND_R], [0.4, P_CUT_R], [0.56, P_WIND_L], [0.68, P_CUT_L], [0.95, P_CUT_L]],
    hits: [{ t0: 0.34, t1: 0.46, range: 2.6, arc: 2.4, dmg: 24, poise: 20 }, { t0: 0.62, t1: 0.74, range: 2.6, arc: 2.4, dmg: 24, poise: 20 }],
    move: [[0.28, 0.44, 0.8], [0.56, 0.72, 0.7]], stopAt: 0.9,
    onTime: [
      { t: 0.1, fn: (b) => { b._swings = (b._swings || 0) + 1; } },
    ],
  },
  // 4. swing3: same as swing but with recover 1.4 (her bindings open: free hit window).
  swing3: {
    parry: true, dur: 1.2, range: 2.6, track: [0.3, 7], sfx: [0.3, 'swing'], trail: [0.3, 0.8], recover: 1.4,
    keys: [[0.28, P_WIND_R], [0.4, P_CUT_R], [0.56, P_WIND_L], [0.68, P_CUT_L], [0.95, P_CUT_L]],
    hits: [{ t0: 0.34, t1: 0.46, range: 2.6, arc: 2.4, dmg: 24, poise: 20 }, { t0: 0.62, t1: 0.74, range: 2.6, arc: 2.4, dmg: 24, poise: 20 }],
    move: [[0.28, 0.44, 0.8], [0.56, 0.72, 0.7]], stopAt: 0.9,
    onTime: [
      { t: 0.1, fn: (b) => { b._swings = (b._swings || 0) + 1; } },
    ],
  },
};

// =====================================================================================================
// BOSS DEF
// =====================================================================================================
const weights = (fn) => (b, d, behind) => fn(b, d, behind).filter(Boolean).map(([n, x]) => [n, n === b.lastMove ? x * 0.3 : x]);

const abbessTick = (b, dt) => {
  // Anchor drag: pull players toward nearest anchor while active
  if (b._anchorT > 0) {
    b._anchorT -= dt;
    for (const p of b.game.allPlayers()) {
      if (!p.alive) continue;
      // Find nearest anchor
      let nearest = null, nearDist = Infinity;
      for (const a of b._anchors || []) {
        const d = Math.hypot(p.pos.x - a.x, p.pos.z - a.z);
        if (d < nearDist) { nearDist = d; nearest = a; }
      }
      if (nearest && nearDist < 5) {
        const dx = nearest.x - p.pos.x, dz = nearest.z - p.pos.z;
        const len = Math.hypot(dx, dz) || 1;
        const nx = p.pos.x + (dx / len) * 1.2 * dt, nz = p.pos.z + (dz / len) * 1.2 * dt;
        if (b.game.world.walkable(nx, nz, 0.3)) { p.pos.x = nx; p.pos.z = nz; } // (never through a wall or off the platform)
      }
    }
  } else {
    b._anchors = null;
  }
};

const abbessReset = (b) => {
  b._anchors = null;
  b._anchorT = 0;
  b._swings = 0;
};

const ABBESS = {
  id: 'abbess',
  name: 'The Chain-Abbess',
  hp: 1300,
  poise: 170,
  radius: 0.9,
  walk: 2.0,
  gap: [0.5, 1.1],
  music: 'hask',
  phase2: false,
  kneels: false,
  moves: ABBESS_MOVES,
  weights: weights((b, d, behind) => {
    const w = [];
    // Close range: swing or swing3 (every 3rd swing is swing3)
    if (d < 3) {
      const swingName = ((b._swings || 0) % 3 === 2) ? 'swing3' : 'swing';
      w.push([swingName, 3]);
    }
    // Whip: available at most ranges (her primary attack)
    w.push(['whip', 3]);
    // Any range: anchors (weights helper lowers repeats)
    w.push(['anchors', 2]);
    return w;
  }),
  punish: (b, dist) => (dist > 3 ? 'whip' : 'swing'),
  tick: abbessTick,
  reset: abbessReset,
  model: { cloth: 0x3a3438, armor: 0x4a4a52, skin: 0x9a8a80, head: 'bare', weapon: 'club', eyes: 0xd0d8ff, kit: 'abbess', scale: 1.6, bulk: 1.1 },
};

for (const B of [ABBESS]) { B.hp *= NUM; BOSSES[B.id] = B; }

// =====================================================================================================
// MODEL KIT
// =====================================================================================================
Object.assign(KITS, {
  // The Chain-Abbess: tall gaunt abbess in a dark grey-black habit, wrapped in iron chains,
  // tonsured head bent under a crown of hooks, pale eyes. Weapon: heavy chain with hook-anchor.
  abbess: { weapon: true, build(r) {
    const cloth = r.m(0x3a3438), armor = r.m(0x4a4a52), skin = r.m(0x9a8a80), iron = r.m(0x4a4a52), darkIron = r.m(0x3a3a3e);
    const H = r.j.head, T = r.j.torso;
    // Tonsured head (bald top, hair ring) — head is bare by default, add a thin hair ring
    const hairRing = cyl(0.16, 0.16, 0.04, darkIron, 8);
    hairRing.translateY(0.22);
    H.add(hairRing);
    // Crown of hooks: 7 small curved rbox hooks in a ring on top of the head
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const hook = rbox(0.03, 0.12, 0.03, iron);
      hook.translateX(Math.cos(a) * 0.12);
      hook.translateY(0.32);
      hook.translateZ(Math.sin(a) * 0.12);
      hook.rotateY(a);
      hook.rotateZ(0.3); // slight curve outward
      H.add(hook);
    }
    // Pale eyes (basic material, always visible)
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), basic(0xd0d8ff));
    eyeL.position.set(-0.06, 0.22, 0.12); H.add(eyeL);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), basic(0xd0d8ff));
    eyeR.position.set(0.06, 0.22, 0.12); H.add(eyeR);
    // Habit: long skirt boxes down to the ankles
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.9, 8, 1, true), cloth);
    skirt.material.side = THREE.DoubleSide;
    skirt.position.y = -0.4;
    r.j.hips.add(skirt);
    // Iron chains wrapped round the torso: rings of thin dark boxes
    for (let ring = 0; ring < 3; ring++) {
      const y = 0.2 + ring * 0.15;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const link = box(0.04, 0.02, 0.02, darkIron, Math.cos(a) * 0.18, y, Math.sin(a) * 0.18);
        link.rotateY(a);
        T.add(link);
      }
    }
    // Iron chains on arms: a few rings on each forearm
    for (const side of ['L', 'R']) {
      const fore = r.j['fore' + side];
      for (let ring = 0; ring < 2; ring++) {
        const y = -0.1 + ring * 0.1;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const link = box(0.03, 0.015, 0.015, darkIron, Math.cos(a) * 0.06, y, Math.sin(a) * 0.06);
          link.rotateY(a);
          fore.add(link);
        }
      }
    }
    // Weapon in right hand: heavy chain ~1.6 m of links ending in a hook-anchor
    const g = new THREE.Group(); r.j.handR.add(g);
    // Chain links: 8 small boxes going down
    for (let i = 0; i < 8; i++) {
      const y = -0.1 - i * 0.2;
      const link = box(0.04, 0.08, 0.04, darkIron, 0, y, 0);
      g.add(link);
    }
    // Hook-anchor at the end: a curved rbox hook
    const hook = rbox(0.06, 0.15, 0.06, iron);
    hook.translateY(-1.7);
    hook.rotateZ(0.4); // curve
    g.add(hook);
    setWeapon(r, g, 0.05, -1.7);
  } },
});

// helper (same as in vigilboss.js)
function setWeapon(r, g, base, tip) { r.wpnR = g; r.base.position.set(0, 0, base); g.add(r.base); r.tip.position.set(0, 0, tip); g.add(r.tip); }