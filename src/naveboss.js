// The Foundry Nave's boss: THE ARMOURER (region 3 area 3), Brother Armourer of the Forge-Choir, at the apse before the
// great furnace. He forges new plates onto himself mid-fight and you break them off.
// Phase 1: Forge-Hammer (a high overhead arc, a long wind-up and a long recovery), Anvil Slam (a ring of fire rolling
// out: roll through it), Plate Forge (2 s hammering a plate on: harmless, punish it; each plate soaks most of a hit
// until it's broken off, and a broken plate staggers him and flies off as a shard), Molten Pour (a line of molten
// iron run along the floor at you).
// Phase 2 (half health): he sheds what plates he has left, forges in 1 s, and calls two Forge-Choir Acolytes in to
// hand him plates (while they live, a plate every 6 s); kill them first.
import * as THREE from 'three';
import { NUM } from './scale.js';
import { BOSSES } from './boss.js';
import { KITS, basic } from './kits.js';
import { box, cyl, cone, rbox } from './mesh.js';
import { angDiff } from './actor.js';
import { Enemy } from './enemies.js';
import { moltenPool } from './navefoes.js';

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

const P_FORGE = { torso: [0.55, 0, 0], armR: [-2.4, 0, -0.2], foreR: [-0.6, 0, 0], handR: [0.6, 0, 0], armL: [-0.9, 0, 0.3], foreL: [-1.2, 0, 0], legL: [-0.4, 0, 0], legR: [0.3, 0, 0], by: -0.2 };
const P_FORGE_HIT = { torso: [0.8, 0, 0], armR: [-0.9, 0, 0], foreR: [-0.2, 0, 0], handR: [1.2, 0, 0], armL: [-0.9, 0, 0.3], foreL: [-1.2, 0, 0], legL: [-0.5, 0, 0], legR: [0.35, 0, 0], by: -0.3 };
const PLATES = 4, PLATE_HP = 0.05, PLATE_SOAK = 0.65, CALL_EVERY = 6;

// =====================================================================================================
// MOVES
// =====================================================================================================
const forgePlate = (b, g) => {
  if ((b.plates || 0) >= PLATES) return;
  b.plates = (b.plates || 0) + 1; b.plateHp = b.maxHp * PLATE_HP;
  showPlates(b);
  g.fx.burst(new THREE.Vector3(b.pos.x, 1.6 * S(b) + Y(b), b.pos.z), 18, [1, 0.6, 0.2], 3, 0.5, 0.4); g.audio.play('clang', 0.7);
};
const showPlates = (b) => { (b.rig.plateGroups || []).forEach((P, k) => { P.visible = k < (b.plates || 0); }); };
const ARMOURER_MOVES = {
  // the Forge-Hammer: raised high (the anvil on his back flares), brought down in a wide arc; a long recovery
  hammer: {
    dur: 2.3, range: 3.8, track: [0.5, 4], sfx: [1.05, 'heavySwing'], trail: [0.95, 1.3], recover: 1.3, unparryable: true,
    keys: [[0.7, P_RAISE], [0.95, P_RAISE], [1.15, P_SLAM], [2.0, P_SLAM]],
    hits: [{ t0: 1.08, t1: 1.25, range: 3.9, arc: 2.4, dmg: 46, poise: 50, knock: 'heavy' }],
    onTime: [{ t: 0.2, fn: glint([1, 0.6, 0.2], 'clang') }, { t: 1.18, fn: (b, g) => { const f = b.fwd(); g.impact(b.pos.x + f.x * 2.4, b.pos.z + f.z * 2.4, 2.4, 0.6); } }],
  },
  // the Anvil Slam: the anvil brought down; a ring of fire rolls out (roll through it)
  anvil: {
    dur: 2.0, range: 6, track: [0.3, 2], sfx: [1.0, 'slam'], recover: 0.6, unparryable: true,
    keys: [[0.6, P_RAISE], [0.95, P_SLAM], [1.7, P_SLAM]],
    onTime: [{ t: 0.15, fn: glint([1, 0.5, 0.15], 'clang') }, { t: 1.0, fn: (b, g) => { g.fx.shockwave(b.pos.x, b.pos.z, 9, 0xff7a2a, 0.6); g.fx.addShake(0.6); g.spawnFireRing(b.pos.x, b.pos.z, 9, 1.1, 28); } }],
  },
  // the Plate Forge: a plate hammered on (harmless: punish it)
  forge: {
    dur: 2.0, range: 30, track: [0, 0], recover: 0.2, unparryable: true,
    keys: [[0.3, P_FORGE], [0.5, P_FORGE_HIT], [0.75, P_FORGE], [0.95, P_FORGE_HIT], [1.2, P_FORGE], [1.4, P_FORGE_HIT], [1.9, P_IDLE]],
    onTime: [...[0.5, 0.95, 1.4].map((t) => ({ t, fn: (b, g) => { g.audio.play('clang', 0.5); g.fx.burst(tipPos(b), 8, [1, 0.6, 0.2], 2, 0.4, 0.3); } })), { t: 1.5, fn: forgePlate }],
  },
  forge2: {
    dur: 1.0, range: 30, track: [0, 0], recover: 0.15, unparryable: true,
    keys: [[0.25, P_FORGE], [0.45, P_FORGE_HIT], [0.9, P_IDLE]],
    onTime: [{ t: 0.45, fn: (b, g) => { g.audio.play('clang', 0.5); g.fx.burst(tipPos(b), 8, [1, 0.6, 0.2], 2, 0.4, 0.3); } }, { t: 0.6, fn: forgePlate }],
  },
  // the Molten Pour: a mould tipped; molten iron runs along the floor at you (a line of marked spots, then pools)
  pour: {
    dur: 2.6, ranged: true, range: 15, minRange: 2, track: [0.3, 3], recover: 0.5,
    keys: [[0.5, P_RAISE], [1.0, P_RAISE], [1.5, P_SLAM], [2.4, P_IDLE]],
    onTime: [
      { t: 0.2, fn: glint([1, 0.5, 0.15], 'fire') },
      { t: 0.6, fn: (b, g) => {
        const p = b.target; if (!p) return;
        const dx = p.pos.x - b.pos.x, dz = p.pos.z - b.pos.z, d = Math.hypot(dx, dz) || 1;
        b._pour = [];
        for (let k = 0; k < 5; k++) { const x = b.pos.x + dx / d * (2.5 + k * 2.6), z = b.pos.z + dz / d * (2.5 + k * 2.6); if (!g.world.walkable(x, z, 0.3)) break; b._pour.push({ x, z, tele: g.fx.telegraph(x, z, 1.6, 1.0 + k * 0.15, 0xff6a18) }); }
      } },
      ...[0, 1, 2, 3, 4].map((k) => ({ t: 1.6 + k * 0.15, fn: (b, g) => {
        const s = b._pour?.[k]; if (!s) return;
        if (s.tele) s.tele.dead = true;
        g.audio.play('fire', 0.4);
        areaHit(b, g, s.x, s.z, (t, d) => d < 1.6 + t.radius * 0.5, { dmg: 24, knock: 'light' });
        moltenPool(b, g, s.x, s.z);
      } })),
    ],
  },
  // --- TRANSITION: he tears off what plates he has left and calls the Choir in ---
  roar: {
    dur: 2.6, unparryable: true, unblockable: true,
    keys: [[0.5, P_CROUCH], [0.9, P_ROAR], [2.1, P_ROAR]],
    hits: [{ t0: 0.92, t1: 1.0, shape: 'circle', offset: 0, radius: 6, dmg: 12, poise: 50, knock: 'heavy' }],
    onTime: [{ t: 0.9, fn: (b, g) => {
      g.audio.play('roar', 1.2); g.fx.shockwave(b.pos.x, b.pos.z, 9, 0xff7a2a, 0.6); g.fx.addShake(1.0);
      if (b.plates) { g.fx.burst(new THREE.Vector3(b.pos.x, 1.4 * S(b) + Y(b), b.pos.z), 30, [0.55, 0.55, 0.6], 6, 0.8, 0.5); b.plates = 0; showPlates(b); }
      g.ui.toastSmall?.('THE ARMOURER CALLS THE CHOIR');
    } }],
  },
  // Choir Call: two Forge-Choir Acolytes chant in from the side aisles to hand him plates
  call: {
    dur: 1.6, unparryable: true, track: [0.3, 2],
    keys: [[0.4, P_ROAR], [1.0, P_ROAR], [1.4, P_IDLE]],
    onTime: [{ t: 0.5, fn: (b, g) => {
      b.callCd = 18;
      const A = b.arena || { r: 12 };
      for (let k = 0; k < 2; k++) {
        const a = (b.yaw + Math.PI / 2) + k * Math.PI, d = Math.min(9, (A.r || 12) * 0.75);
        let x = b.pos.x + Math.sin(a) * d, z = b.pos.z + Math.cos(a) * d;
        if (!g.world.walkable(x, z, 0.4)) { x = b.pos.x + Math.sin(a) * 4; z = b.pos.z + Math.cos(a) * 4; }
        const e = new Enemy(g, 'choir', x, z, 0, { tier: 0, players: 1 });
        e.gy = e.pos.y = g.world.floorAt(x, z); e.rig.root.position.y = e.gy; e.handsPlates = true;
        g.enemies.push(e); (b._choir ||= []).push(e);
      }
      g.audio.play('fog', 0.6);
    } }],
  },
};

// =====================================================================================================
// BOSS DEF
// =====================================================================================================
const weights = (fn) => (b, d, behind) => fn(b, d, behind).filter(Boolean).map(([n, x]) => [n, n === b.lastMove ? x * 0.3 : x]);

const armourerTick = (b, dt) => {
  if (b.callCd > 0) b.callCd -= dt;
  // the called Choir hand him a plate every so often while any of them lives
  b._choir = (b._choir || []).filter((e) => e.alive);
  if (b.phase2 && b._choir.length && (b.handT = (b.handT ?? CALL_EVERY) - dt) <= 0) { b.handT = CALL_EVERY; forgePlate(b, b.game); b.game.ui.toastSmall?.('THE CHOIR HANDS HIM A PLATE'); }
};
// a plate soaks most of a hit (a heavy one tells most on it); broken off, it flies as a shard and staggers him
const armourerReceive = (b, info) => {
  if (!(b.plates > 0) || !(info.dmg > 0)) return info;
  const g = b.game, heavy = (info.poise || 0) >= 30;
  b.plateHp -= info.dmg * (heavy ? 1.6 : 1);
  if (b.plateHp > 0) return { ...info, dmg: info.dmg * (1 - PLATE_SOAK), poise: (info.poise || 0) * 0.4 };
  b.plates--; b.plateHp = b.maxHp * PLATE_HP; showPlates(b);
  g.audio.play('clang', 1); g.fx.burst(new THREE.Vector3(b.pos.x, 1.5 * S(b) + Y(b), b.pos.z), 24, [0.6, 0.6, 0.65], 6, 0.7, 0.45);
  areaHit(b, g, b.pos.x, b.pos.z, (t, d) => d < 3.2 + t.radius * 0.5, { dmg: 12, knock: 'light' }); // (the shard)
  g.ui.toastSmall?.('A PLATE BREAKS OFF');
  return { ...info, poise: 9999 }; // (staggered: a free hit window)
};
const armourerReset = (b) => { b.plates = 0; b.plateHp = 0; b.callCd = 0; b.handT = CALL_EVERY; b._pour = null; showPlates(b); };
const armourerDie = (b) => { for (const e of b._choir || []) if (e.alive) e.die(true); };

const ARMOURER = {
  id: 'armourer',
  name: 'Brother Armourer of the Forge-Choir',
  hp: 1400,
  poise: 180,
  radius: 1.0,
  walk: 1.9,
  gap: [0.6, 1.2],
  music: 'hask',
  phase2: true,
  phase2At: 0.5,
  kneels: false,
  moves: ARMOURER_MOVES,
  weights: weights((b, d) => {
    const w = [];
    if (d < 4) w.push(['hammer', 3]);
    w.push(['anvil', d < 6 ? 2 : 1]);
    if ((b.plates || 0) < PLATES) w.push([b.phase2 ? 'forge2' : 'forge', (b.plates || 0) === 0 ? 2.5 : 1.2]);
    if (d >= 4) w.push(['pour', 2.5]);
    if (b.phase2 && (b.callCd || 0) <= 0 && !(b._choir || []).some((e) => e.alive)) w.push(['call', 3]);
    return w;
  }),
  punish: (b, dist) => (dist > 4 ? 'pour' : 'hammer'),
  tick: armourerTick,
  reset: armourerReset,
  onReceive: armourerReceive,
  onDie: armourerDie,
  model: { cloth: 0x3a2a22, armor: 0x3e3e44, skin: 0x8a7464, head: 'bare', weapon: 'club', eyes: 0xffa040, kit: 'armourer', scale: 1.7, bulk: 1.35 },
};

for (const B of [ARMOURER]) { B.hp *= NUM; BOSSES[B.id] = B; }

// =====================================================================================================
// MODEL KIT
// =====================================================================================================
Object.assign(KITS, {
  // Brother Armourer: a huge smith-priest in a scorched leather apron over a black cassock, bare scarred arms, a
  // visored iron helm with a slit glowing from inside, a small anvil strapped to his back and a great forge-hammer;
  // the plates he forges on are bolted over his shoulders, chest and back (shown as he has them)
  armourer: { weapon: true, build(r) {
    const { bulk: b } = r.dims;
    const apron = r.m(0x4a3222), cassock = r.m(0x221c1a), skin = r.m(0x8a7464), iron = r.m(0x3e3e44), dark = r.m(0x26262a), plate = r.m(0x8a8c96), hot = basic(0xff8a3a), rust = r.m(0x5a3020), glow = basic(0xffa040);
    const H = r.j.head, T = r.j.torso;
    H.add(box(0.34, 0.34, 0.34, iron, 0, 0.17, 0)); H.add(box(0.26, 0.04, 0.02, glow, 0, 0.18, 0.175)); H.add(box(0.36, 0.06, 0.36, dark, 0, 0.36, 0));
    T.add(box(0.44 * b, 0.62, 0.05, apron, 0, 0.32, 0.17 * b));
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 0.6, 8, 1, true), cassock); skirt.material.side = THREE.DoubleSide; skirt.position.y = -0.3; r.j.hips.add(skirt);
    // the anvil on his back
    T.add(box(0.5, 0.22, 0.24, dark, 0, 0.62, -0.3 * b)); T.add(box(0.3, 0.18, 0.2, dark, 0, 0.44, -0.3 * b)); T.add(box(0.12, 0.06, 0.05, glow, 0.1, 0.74, -0.3 * b));
    // the plates (each in a group of its own so it can be shown or hidden: the rig merges loose boxes)
    const plates = [];
    const P = (parent, list) => { const G = new THREE.Group(); parent.add(G); for (const [W, Hh, D, x, y, z] of list) { G.add(box(W, Hh, D, plate, x, y, z)); G.add(box(W + 0.02, 0.025, D + 0.02, hot, x, y - Hh / 2, z)); G.add(box(0.04, 0.04, 0.04, rust, x + W * 0.35, y + Hh * 0.3, z + (z >= 0 ? D / 2 : -D / 2))); } G.visible = false; plates.push(G); }; // (bright new steel, its edge still glowing from the forge: easy to see on him)
    P(T, [[0.24, 0.12, 0.3, 0.25 * b, 0.74, 0]]); P(T, [[0.24, 0.12, 0.3, -0.25 * b, 0.74, 0]]);
    P(T, [[0.4 * b, 0.32, 0.06, 0, 0.5, 0.21 * b]]); P(T, [[0.4 * b, 0.32, 0.06, 0, 0.42, -0.21 * b]]);
    r.plateGroups = plates;
    // the forge-hammer
    const g = new THREE.Group(); r.j.handR.add(g);
    g.add(box(0.07, 0.07, 1.3, dark, 0, 0, 0.45)); g.add(box(0.42, 0.28, 0.28, iron, 0, 0, 1.1)); g.add(box(0.44, 0.05, 0.3, glow, 0, -0.15, 1.1));
    r.wpnR = g; g.add(r.base); g.add(r.tip); r.base.position.set(0, 0, 0.1); r.tip.position.set(0, 0, 1.15);
  } },
});
