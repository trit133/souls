// The Vigil Line's boss: Lord-Marshal Oskarr (region 3 area 1). Modelled on deepbosses.js.
// Phase 1 only; phase 2 (his iron walking-frame) is the next task.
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

// =====================================================================================================
// MOVES (phase 1)
// =====================================================================================================
const OSKARR_MOVES = {
  // 1. volley: raises baton; 4 warning circles in a line toward the player, 2.5 m apart, radius 2.2, 1.6 s
  volley: {
    dur: 2.8, ranged: true, range: 16, minRange: 2, track: [0.3, 3], recover: 0.5,
    keys: [[0.5, P_RAISE], [1.0, P_RAISE], [1.8, P_SLAM], [2.6, P_IDLE]],
    onTime: [
      { t: 0.2, fn: glint([1, 0.6, 0.2], 'clang') },
      { t: 0.6, fn: (b, g) => {
        const p = b.target; if (!p) return;
        const dx = p.pos.x - b.pos.x, dz = p.pos.z - b.pos.z;
        const dist = Math.hypot(dx, dz) || 1;
        const nx = dx / dist, nz = dz / dist;
        b._volleyShots = [];
        for (let i = 0; i < 4; i++) {
          const sx = b.pos.x + nx * (3 + i * 2.5), sz = b.pos.z + nz * (3 + i * 2.5);
          const tele = g.fx.telegraph(sx, sz, 2.2, 1.6, 0xff3020);
          b._volleyShots.push({ x: sx, z: sz, tele });
        }
        g.audio.play('bow', 0.3);
      } },
      { t: 2.2, fn: (b, g) => {
        if (!b._volleyShots) return;
        for (const s of b._volleyShots) {
          g.impact(s.x, s.z, 2.2, 0.5);
          areaHit(b, g, s.x, s.z, (t, d) => d < 2.2 + t.radius * 0.5, { dmg: 38, knock: 'heavy' });
          g.fx.dust({ x: s.x, z: s.z }, 8, 1.0);
          if (s.tele) { s.tele.dead = true; s.tele = null; }
        }
        b._volleyShots = null;
      } },
    ],
  },
  // 2. whistle: blows a whistle, spawns 2 Frostbitten Conscripts at the arena's edge
  whistle: {
    dur: 1.6, unparryable: true, track: [0.3, 2],
    keys: [[0.4, P_WHISTLE], [1.0, P_WHISTLE], [1.4, P_IDLE]],
    onTime: [
      { t: 0.2, fn: glint([0.8, 0.9, 1.0], 'bow') },
      { t: 0.5, fn: (b, g) => {
        // set cooldown so it's at most every ~12 s
        b.whistleCd = 12;
        // spawn 2 conscripts at the arena's edge
        const w = g.world;
        if (!w.bounds) return;
        for (let k = 0; k < 2; k++) {
          const a = Math.random() * Math.PI * 2;
          const edge = Math.min(w.bounds.x1 - w.bounds.x0, w.bounds.z1 - w.bounds.z0) * 0.4;
          const x = b.pos.x + Math.cos(a) * edge, z = b.pos.z + Math.sin(a) * edge;
          const e = new Enemy(g, 'conscript', x, z, 0, { tier: 0, players: 1 });
          e.gy = e.pos.y = g.world.floorAt(x, z);
          e.rig.root.position.y = e.gy;
          g.enemies.push(e);
        }
        g.audio.play('hurt', 0.4);
      } },
    ],
  },
  // 3. sidearm: slow aim (0.9 s, glint), then one fast shot along facing, 30 damage
  sidearm: {
    ranged: true, dur: 1.8, range: 14, minRange: 1.5, track: [0.2, 5], recover: 0.3,
    keys: [[0.5, P_AIM], [1.0, P_AIM], [1.3, { ...P_AIM, armR: [-0.6, 0, -0.2], torso: [0.3, 0, 0] }], [1.7, P_IDLE]],
    onTime: [
      { t: 0.15, fn: glint([1, 0.85, 0.4]) },
      { t: 0.9, fn: (b, g) => {
        const p = b.target; if (!p) return;
        const from = new THREE.Vector3(b.pos.x, 1.5 * S(b) + Y(b), b.pos.z).addScaledVector(b.fwd(), 0.8);
        const to = new THREE.Vector3(p.pos.x + (Math.random() - 0.5) * 0.4, 1.0 + (p.pos.y || 0), p.pos.z + (Math.random() - 0.5) * 0.4);
        const dir = to.sub(from).normalize();
        if (Math.abs(angDiff(Math.atan2(dir.x, dir.z), b.yaw)) > 0.4) { const f = b.fwd(); dir.set(f.x, dir.y, f.z).normalize(); }
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.5), new THREE.MeshBasicMaterial({ color: 0xffd890 }));
        mesh.position.copy(from); mesh.lookAt(from.clone().add(dir)); g.scene.add(mesh);
        g.addProj(g.foeCrit(b, { kind: 'arrow', pos: from, vel: dir.multiplyScalar(28), life: 1.0, mesh, r: 0.25, dmg: 30 * NUM * (b.dmgScale || 1), elems: b.elems }));
        g.fx.sparks(from, null, 6, [1, 0.85, 0.5]); g.audio.play('bow', 0.6); g.audio.play('clang', 0.15);
      } },
    ],
  },
  // 4. sabre: two-cut combo up close, parryable, ~32 per cut
  sabre: {
    parry: true, dur: 1.2, range: 2.2, track: [0.3, 7], sfx: [0.3, 'swing'], trail: [0.3, 0.8], recover: 0.3,
    keys: [[0.28, P_WIND_R], [0.4, P_CUT_R], [0.56, P_WIND_L], [0.68, P_CUT_L], [0.95, P_CUT_L]],
    hits: [{ t0: 0.34, t1: 0.46, range: 2.2, arc: 2.2, dmg: 32, poise: 18 }, { t0: 0.62, t1: 0.74, range: 2.2, arc: 2.2, dmg: 32, poise: 18 }],
    move: [[0.28, 0.44, 0.8], [0.56, 0.72, 0.7]], stopAt: 0.9,
  },
};

// =====================================================================================================
// BOSS DEF
// =====================================================================================================
const weights = (fn) => (b, d, behind) => fn(b, d, behind).filter(Boolean).map(([n, x]) => [n, n === b.lastMove ? x * 0.3 : x]);

const oskarrTick = (b, dt) => {
  if (b.whistleCd > 0) b.whistleCd -= dt;
};

const oskarrReset = (b) => {
  b.whistleCd = 0;
  b._volleyShots = null;
};

const OSKARR = {
  id: 'oskarr',
  name: 'Lord-Marshal Oskarr, Master of the Vigil',
  hp: 1250,
  poise: 160,
  radius: 0.9,
  walk: 2.4,
  gap: [0.4, 1.0],
  music: 'hask',
  phase2: false,
  phase2At: 0.5,
  kneels: false,
  moves: OSKARR_MOVES,
  weights: weights((b, d, behind) => {
    const w = [];
    // sabre when close
    if (d < 3.5) w.push(['sabre', 2]);
    // sidearm at most ranges
    w.push(['sidearm', 2]);
    // volley at range (lower threshold)
    if (d >= 2) w.push(['volley', 2]);
    // whistle when cooldown ready
    if ((b.whistleCd || 0) <= 0) w.push(['whistle', 2]);
    return w;
  }),
  punish: (b, dist) => (dist > 4 ? 'sidearm' : 'sabre'),
  tick: oskarrTick,
  reset: oskarrReset,
  model: { cloth: 0x3a3a42, armor: 0x4a4a52, skin: 0x9a8a7a, head: 'bare', weapon: 'sword', eyes: 0xff2020, kit: 'oskarr', scale: 1.6, bulk: 1.3 },
};

for (const B of [OSKARR]) { B.hp *= NUM; BOSSES[B.id] = B; }

// =====================================================================================================
// MODEL KIT
// =====================================================================================================
Object.assign(KITS, {
  // Lord-Marshal Oskarr: tall officer in a long dark-grey greatcoat with fur collar, spiked officer's helm with
  // red lens over one eye, gold epaulettes, rows of medals, baton in hand, pistol at belt.
  oskarr: { weapon: true, build(r) {
    const coat = r.m(0x3a3a42), fur = r.m(0x5a4a3a), gold = r.m(0xc8a030), helm = r.m(0x4a4a52), leather = r.m(0x2a1e14);
    const H = r.j.head, T = r.j.torso;
    // spiked officer's helm
    H.add(cyl(0.17, 0.17, 0.14, helm, 8).translateY(0.28));
    H.add(cone(0.06, 0.18, helm, 6).translateY(0.42)); // spike on top
    // red lens over one eye (the gem's look)
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), basic(0xff2020));
    lens.position.set(0.08, 0.22, 0.14); H.add(lens);
    // fur collar
    T.add(box(0.38, 0.1, 0.2, fur, 0, 0.68, 0.04));
    // gold epaulettes (both shoulders)
    for (const s of [-1, 1]) {
      T.add(box(0.12, 0.04, 0.1, gold, s * 0.22, 0.65, 0));
      T.add(cyl(0.03, 0.03, 0.08, gold, 6).translateX(s * 0.22).translateY(0.6).translateZ(0));
    }
    // rows of medals (small colored boxes on chest)
    const medalColors = [0xc8a030, 0x40a0c0, 0xc04040];
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 3; col++) {
        const mc = r.m(medalColors[(row + col) % 3]);
        T.add(box(0.04, 0.04, 0.02, mc, -0.06 + col * 0.06, 0.45 - row * 0.08, 0.16));
      }
    }
    // greatcoat skirt (long, flared)
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 0.9, 8, 1, true), coat);
    skirt.material.side = THREE.DoubleSide; skirt.position.y = -0.4; r.j.hips.add(skirt);
    // pistol at belt (left hip)
    const pistol = new THREE.Group();
    pistol.position.set(-0.2, -0.12, 0.1);
    pistol.add(box(0.04, 0.04, 0.18, leather, 0, 0, 0.06));
    pistol.add(box(0.03, 0.08, 0.04, leather, 0, -0.04, -0.02));
    r.j.hips.add(pistol);
    // baton in right hand (short thick cylinder with gold tip)
    const g = new THREE.Group(); r.j.handR.add(g);
    g.add(cyl(0.03, 0.025, 0.5, leather, 6).translateY(0.2));
    g.add(cyl(0.04, 0.04, 0.06, gold, 6).translateY(0.46));
    g.add(cyl(0.04, 0.04, 0.04, gold, 6).translateY(0));
    setWeapon(r, g, 0.05, 0.5);
  } },
});

// helper (same as in vigilfoes.js)
function setWeapon(r, g, base, tip) { r.wpnR = g; r.base.position.set(0, 0, base); g.add(r.base); r.tip.position.set(0, 0, tip); g.add(r.tip); }