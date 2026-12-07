// The Gantries' boss: The Chain-Abbess (region 3 area 2). Modelled on vigilboss.js.
// Phase 1: bound in her chains: chain-whip, hook-anchors, bound swing, lift drop. Phase 2 (at half health): she breaks
// her bindings; the whip becomes two chains and she hauls lift-pillars up through the floor (shaft pull).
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
const P_ROAR = { torso: [-0.4, 0, 0], head: [-0.5, 0, 0], armR: [-0.3, 0, -1.2], foreR: [-0.3, 0, 0], armL: [-0.3, 0, 1.2], foreL: [-0.3, 0, 0], legL: [-0.3, 0, 0.15], legR: [0.3, 0, -0.15], by: -0.12 };
const P_CROUCH = { torso: [0.5, 0, 0], armR: [-0.3, 0, -0.6], foreR: [-0.9, 0, 0], handR: [1.0, 0, 0], armL: [-0.2, 0, 0.6], legL: [-1.1, 0, 0], legR: [-1.0, 0, 0], shinL: [1.6, 0, 0], shinR: [1.5, 0, 0], by: -0.45 };
const P_SWEEP_HIT = { torso: [0.3, -1.0, 0], armR: [-1.45, 0, 1.3], foreR: [0, 0, 0], handR: [1.5, 0, 0], armL: [-0.4, 0, 0.9], legL: [-0.6, 0, 0], legR: [0.5, 0, 0], shinR: [0.5, 0, 0], by: -0.2 };

// =====================================================================================================
// MOVES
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
  // 5. liftdrop: she slams the chain and the section of platform you stand on drops a terrace. Tell: the chain goes
  //    slack (she lowers it, a dull clank) and the section's edge is marked; get off it (towards her or round)
  liftdrop: {
    dur: 2.6, ranged: true, range: 14, track: [0.3, 3], recover: 0.5, unparryable: true,
    keys: [[0.4, P_IDLE], [0.9, P_RAISE], [1.55, P_SLAM], [2.4, P_IDLE]],
    onTime: [
      { t: 0.2, fn: (b, g) => { g.audio.play('clang', 0.25); g.ui.toastSmall?.('THE CHAIN GOES SLACK'); } },
      { t: 0.5, fn: (b, g) => {
        const p = b.target; if (!p) return;
        const dx = p.pos.x - b.pos.x, dz = p.pos.z - b.pos.z, d = Math.hypot(dx, dz) || 1;
        // (the section beyond her reach: centred a little past you, so the safe way is in towards her)
        const x = p.pos.x + dx / d * 1.5, z = p.pos.z + dz / d * 1.5;
        b._drop = { x, z, tele: g.fx.telegraph(x, z, 4, 1.05, 0x8a8478) };
      } },
      { t: 1.55, fn: (b, g) => {
        const D = b._drop; if (!D) return;
        g.audio.play('slam', 1.0); g.fx.addShake(0.9);
        g.impact(D.x, D.z, 4, 0.8);
        for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; g.fx.dust({ x: D.x + Math.cos(a) * 3.6, z: D.z + Math.sin(a) * 3.6 }, 4, 1.2); }
        areaHit(b, g, D.x, D.z, (t, dd) => dd < 4 + t.radius * 0.3, { dmg: 30, knock: 'heavy' });
        if (D.tele) D.tele.dead = true;
        b._drop = null;
      } },
    ],
  },
  // --- TRANSITION ---
  // roar: at half health she breaks her bindings (the chains round her body snap and fall)
  roar: {
    dur: 2.6, unparryable: true, unblockable: true,
    keys: [[0.5, P_CROUCH], [0.9, P_ROAR], [2.1, P_ROAR]],
    hits: [{ t0: 0.92, t1: 1.0, shape: 'circle', offset: 0, radius: 6, dmg: 12, poise: 50, knock: 'heavy' }],
    onTime: [{ t: 0.9, fn: (b, g) => {
      g.audio.play('roar', 1.2); g.audio.play('clang', 0.8);
      g.fx.shockwave(b.pos.x, b.pos.z, 9, 0xb8b0a0, 0.6);
      g.fx.addShake(1.0);
      g.fx.burst(new THREE.Vector3(b.pos.x, 1.6 * S(b) + Y(b), b.pos.z), 30, [0.55, 0.55, 0.6], 5, 0.8, 0.5);
      if (b.rig?.bindings) b.rig.bindings.visible = false;
      g.ui.toastSmall?.('THE ABBESS BREAKS HER BINDINGS');
    } }],
  },
  // --- PHASE 2 ---
  // whip2: two chains now: a wider lash out and a second back across
  whip2: {
    dur: 2.0, sfx: [0.7, 'heavySwing'], trail: [0.7, 1.6], track: [0.3, 4],
    keys: [[0.55, P_SWEEP_WIND], [0.75, P_SWEEP_HIT], [1.15, P_SWEEP_WIND], [1.4, P_SWEEP_HIT], [1.8, P_SWEEP_HIT]],
    hits: [{ t0: 0.68, t1: 0.9, range: 6.5, arc: 3.4, dmg: 32, knock: 'heavy' }, { t0: 1.3, t1: 1.5, range: 6.5, arc: 3.4, dmg: 32, knock: 'heavy' }],
    onTime: [{ t: 0.15, fn: glint([0.8, 0.75, 0.7], 'clang') }, { t: 1.0, fn: glint([0.8, 0.75, 0.7], 'clang') }],
  },
  // shaftpull: she hauls a lift up through the floor: the shaft's grate lifts under you, then an iron pillar rises
  shaftpull: {
    dur: 2.2, ranged: true, range: 16, track: [0.3, 3], recover: 0.4, unparryable: true,
    keys: [[0.5, P_RAISE], [1.2, P_RAISE], [1.5, P_SLAM], [2.1, P_IDLE]],
    onTime: [
      { t: 0.3, fn: (b, g) => {
        const p = b.target; if (!p) return;
        b._pull = { x: p.pos.x, z: p.pos.z, tele: g.fx.telegraph(p.pos.x, p.pos.z, 1.7, 1.2, 0x6a6e78) };
        g.audio.play('clang', 0.5);
      } },
      { t: 1.5, fn: (b, g) => {
        const P = b._pull; if (!P) return; b._pull = null;
        if (P.tele) P.tele.dead = true;
        g.audio.play('slam', 0.9); g.fx.addShake(0.6); g.fx.dust({ x: P.x, z: P.z }, 14, 1.4);
        areaHit(b, g, P.x, P.z, (t, d) => d < 1.7 + t.radius * 0.5, { dmg: 40, knock: 'heavy' });
        // the lift-pillar: a riveted iron column on its chains, up for a few seconds, then back down the shaft
        const m = new THREE.Group(), iron = new THREE.MeshLambertMaterial({ color: 0x4c5058, flatShading: true }), dark = new THREE.MeshLambertMaterial({ color: 0x2e3036, flatShading: true });
        const col = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.2, 1.5), iron); col.position.y = 1.6; m.add(col);
        for (const y of [0.4, 1.6, 2.8]) { const band = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.12, 1.62), dark); band.position.y = y; m.add(band); }
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.16, 1.7), dark); cap.position.y = 3.25; m.add(cap);
        const y0 = b.game.world.floorAt(P.x, P.z) || 0;
        m.position.set(P.x, y0 - 3.4, P.z); g.scene.add(m);
        (b._pillars ||= []).push({ m, y0, t: 0 });
      } },
    ],
  },

};

// =====================================================================================================
// BOSS DEF
// =====================================================================================================
const weights = (fn) => (b, d, behind) => fn(b, d, behind).filter(Boolean).map(([n, x]) => [n, n === b.lastMove ? x * 0.3 : x]);

const PILLAR_UP = 0.25, PILLAR_STAY = 4, PILLAR_DOWN = 0.8;
const clearPillars = (b) => { for (const P of b._pillars || []) P.m.parent?.remove(P.m); b._pillars = []; };
const abbessTick = (b, dt) => {
  // the lift-pillars: up fast, stand a while, sink back down the shaft
  if (b._pillars?.length) {
    for (const P of b._pillars) {
      P.t += dt;
      const k = P.t < PILLAR_UP ? P.t / PILLAR_UP : P.t < PILLAR_UP + PILLAR_STAY ? 1 : Math.max(0, 1 - (P.t - PILLAR_UP - PILLAR_STAY) / PILLAR_DOWN);
      P.m.position.y = P.y0 - 3.4 * (1 - k);
    }
    b._pillars = b._pillars.filter((P) => { const done = P.t > PILLAR_UP + PILLAR_STAY + PILLAR_DOWN; if (done) P.m.parent?.remove(P.m); return !done; });
  }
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
  clearPillars(b); b._drop = null; b._pull = null;
  if (b.rig?.bindings) b.rig.bindings.visible = true;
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
  phase2: true,
  phase2At: 0.5,
  onDie: clearPillars,
  kneels: false,
  moves: ABBESS_MOVES,
  weights: weights((b, d, behind) => {
    const w = [];
    // up close: the bound swing (every third leaves her open)
    if (d < 3) w.push([(b._swings || 0) % 3 === 2 ? 'swing3' : 'swing', 3]);
    // the whip at any range past arm's length (two chains once she's broken free)
    if (d >= 2.5) w.push([b.phase2 ? 'whip2' : 'whip', 3]);
    w.push(['anchors', b.phase2 ? 1.5 : 2]);
    if (d >= 3) w.push(['liftdrop', 1.5]);
    if (b.phase2) w.push(['shaftpull', 2.5]);
    return w;
  }),
  punish: (b, dist) => (dist > 3 ? (b.phase2 ? 'whip2' : 'whip') : 'swing'),
  tick: abbessTick,
  reset: abbessReset,
  model: { cloth: 0x4a4448, armor: 0x4a4a52, skin: 0x9a8a80, head: 'bare', weapon: 'club', eyes: 0xd0d8ff, kit: 'abbess', scale: 1.6, bulk: 1.1 },
};

for (const B of [ABBESS]) { B.hp *= NUM; BOSSES[B.id] = B; }

// =====================================================================================================
// MODEL KIT
// =====================================================================================================
Object.assign(KITS, {
  // The Chain-Abbess: tall gaunt abbess in a dark grey-black habit, wrapped in iron chains,
  // tonsured head bent under a crown of hooks, pale eyes. Weapon: heavy chain with hook-anchor.
  abbess: { weapon: true, build(r) {
    const habit = r.m(0x4a4448), scap = r.m(0x2e2a2e), skin = r.m(0x9a8a80), hair = r.m(0x3a3430), iron = r.m(0x6e7078), dark = r.m(0x3e4046);
    const H = r.j.head, T = r.j.torso;
    // tonsure: a bare crown ringed with cropped grey hair
    const crown = cyl(0.115, 0.115, 0.03, skin, 8); crown.position.y = 0.29; H.add(crown);
    const ring = cyl(0.16, 0.16, 0.07, hair, 8); ring.position.y = 0.245; H.add(ring);
    // crown of hooks: 7 iron hooks in a ring, each a shank and a curled tip
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2, x = Math.cos(a) * 0.15, z = Math.sin(a) * 0.15;
      H.add(box(0.03, 0.14, 0.03, iron, x, 0.36, z));
      H.add(rbox(0.03, 0.03, 0.08, iron, x * 1.15, 0.43, z * 1.15, 0, -a + Math.PI / 2, 0));
    }
    // pale eyes
    H.add(box(0.05, 0.03, 0.02, basic(0xd0d8ff), -0.065, 0.17, 0.15)); H.add(box(0.05, 0.03, 0.02, basic(0xd0d8ff), 0.065, 0.17, 0.15));
    // the habit: a long skirt to the ankles, a dark scapular down the front and back, a hood fallen on the shoulders
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.46, 0.95, 8, 1, true), habit);
    skirt.material.side = THREE.DoubleSide; skirt.position.y = -0.42; r.j.hips.add(skirt);
    T.add(box(0.2, 0.62, 0.03, scap, 0, 0.36, 0.16)); T.add(box(0.2, 0.62, 0.03, scap, 0, 0.36, -0.16));
    T.add(box(0.44, 0.1, 0.3, habit, 0, 0.66, -0.02));
    // her bindings: iron chains crossed over the habit and wound round both arms (they snap off in her second phase)
    // (each joint's links in a group of their own, so the rig's merge keeps them apart and they can be hidden)
    const bind = new Map();
    const link = (parent, x, y, z, rx, ry, rz, w = 0.07) => { if (!bind.has(parent)) { const G = new THREE.Group(); parent.add(G); bind.set(parent, G); } bind.get(parent).add(rbox(w, 0.035, 0.035, iron, x, y, z, rx, ry, rz)); };
    for (let k = 0; k < 7; k++) { const t = k / 6; link(T, -0.18 + t * 0.36, 0.62 - t * 0.5, 0.19, 0, 0, -0.95); link(T, 0.18 - t * 0.36, 0.62 - t * 0.5, 0.19, 0, 0, 0.95); }
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; link(T, Math.sin(a) * 0.24, 0.3, Math.cos(a) * 0.19, 0, a, 0); }
    for (const F of [r.j.foreL, r.j.foreR, r.j.armL, r.j.armR]) for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; link(F, Math.sin(a) * 0.08, -0.12, Math.cos(a) * 0.08, 0, a, 0, 0.05); }
    r.bindings = { set visible(v) { for (const G of bind.values()) G.visible = v; } };
    // her weapon: a heavy chain hanging from the right hand to a hook-anchor
    const g = new THREE.Group(); r.j.handR.add(g);
    for (let i = 0; i < 9; i++) g.add(box(i % 2 ? 0.03 : 0.06, 0.13, i % 2 ? 0.06 : 0.03, dark, 0, -0.08 - i * 0.15, 0));
    g.add(box(0.06, 0.2, 0.06, iron, 0, -1.48, 0)); // the anchor's shank
    g.add(rbox(0.05, 0.05, 0.24, iron, 0, -1.6, 0.08, 0.5, 0, 0)); // and its fluke
    g.add(rbox(0.05, 0.05, 0.24, iron, 0, -1.6, -0.08, -0.5, 0, 0));
    r.wpnR = g; g.add(r.base); g.add(r.tip); r.base.position.set(0, -0.08, 0); r.tip.position.set(0, -1.55, 0);
  } },
});

// helper (same as in vigilboss.js)
function setWeapon(r, g, base, tip) { r.wpnR = g; r.base.position.set(0, 0, base); g.add(r.base); r.tip.position.set(0, 0, tip); g.add(r.tip); }