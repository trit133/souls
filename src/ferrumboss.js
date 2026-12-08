// The Forge Reaches' master: SAINT FERRUM, the Smith, wired into the Anvil's engine-heart on its back in the storm
// (heart.js). Three phases:
//   1 the Smith at Work (100-60%): deliberate blows: Anvil Strike (a ring of fire rolling out across the deck: roll
//     through it or keep a cable-hub between you), Quench (a hot plate into the trough: steam that throws you back),
//     Cable Lash (his cables scrape the deck, then lash in a wide arc: roll in under it), Call the Storm (lightning on
//     marked circles, a 1 s fuse).
//   2 the Forge Roars (60-30%): he forges a hammer of pure furnace-light; the deck's channels open into lava (they
//     burn, for good); Overhead Slam (a column before him, a clear wind-up lit by the storm) and Molten Spray (globs
//     arcing out of the channels, leaving burning pools).
//   3 the First Step (below 30%): the Anvil takes its first step in three hundred years: the deck lurches (it leans,
//     the view tilting, then everyone thrown a few metres one way; a roll halves it) and the lava channels shift; lightning in waves of
//     three; he casts off his cables, faster.
// No loot (the region's master): his runes, the region's buff and the trophy (main.js).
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
const P_DIP = { torso: [0.7, -0.4, 0], armR: [-1.2, 0, 0.3], foreR: [-0.3, 0, 0], armL: [-1.2, 0, -0.2], foreL: [-0.4, 0, 0], legL: [-0.6, 0, 0], legR: [0.4, 0, 0], by: -0.25 };
const P_HAMMER_UP = { torso: [-0.4, 0, 0], armR: [-3.1, 0, -0.1], foreR: [-0.3, 0, 0], handR: [0.4, 0, 0], armL: [-3.0, 0, 0.1], foreL: [-0.3, 0, 0], legL: [-0.35, 0, 0], legR: [0.35, 0, 0], by: 0.04 };
const P3_AT = 0.3, LURCH_EVERY = [6, 8], LURCH_WARN = 1.3, LURCH_PUSH = 1.4;

// lightning on marked circles (a 1 s fuse): one at each player, and more about them
const strike = (b, g, spots, fuse = 1.0, r = 2.2) => {
  for (const s of spots) {
    const t = g.fx.telegraph(s.x, s.z, r, fuse, 0xb8c8ff);
    b._bolts.push({ ...s, r, t: fuse, tele: t });
  }
  g.audio.play('bow', 0.25);
};
const aroundPlayers = (b, g, extra) => {
  const out = [];
  for (const p of g.allPlayers()) if (p.alive) { out.push({ x: p.pos.x, z: p.pos.z }); for (let k = 0; k < extra; k++) { const a = Math.random() * Math.PI * 2, d = 3 + Math.random() * 4; out.push({ x: p.pos.x + Math.cos(a) * d, z: p.pos.z + Math.sin(a) * d }); } }
  return out;
};
// the deck's lava channels (phase 2 on): strips across the deck between the plates; they burn (heart.js burning)
const openChannels = (b, g) => {
  const w = g.world, A = b.arena; if (!A) return;
  closeChannels(b, g);
  const mat = (b._lavaMat ||= new THREE.MeshBasicMaterial({ color: 0xff5a10 })), y = w.floorAt(A.x, A.z) + 0.04;
  b._channels = [];
  const n = 3, off = Math.random() * 6 - 3, along = Math.random() < 0.5;
  for (let k = 0; k < n; k++) {
    const c = (k - 1) * 7.5 + off, half = Math.sqrt(Math.max(0, A.r * A.r - c * c)) - 1.5, wdt = 1.3;
    if (half < 3) continue;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(along ? half * 2 : wdt, along ? wdt : half * 2), mat); m.rotation.x = -Math.PI / 2;
    m.position.set(A.x + (along ? 0 : c), y, A.z + (along ? c : 0)); g.scene.add(m);
    const pool = along ? { x0: A.x - half, x1: A.x + half, z0: A.z + c - wdt / 2, z1: A.z + c + wdt / 2, y } : { x0: A.x + c - wdt / 2, x1: A.x + c + wdt / 2, z0: A.z - half, z1: A.z + half, y };
    (w.lavaPools ||= []).push(pool); b._channels.push({ m, pool });
  }
  g.fx.addShake(0.4); g.audio.play('fire', 0.7);
};
const closeChannels = (b, g) => { const w = g.world; for (const C of b._channels || []) { g.scene.remove(C.m); C.m.geometry.dispose(); const i = w.lavaPools?.indexOf(C.pool); if (i >= 0) w.lavaPools.splice(i, 1); } b._channels = []; };

// =====================================================================================================
// MOVES
// =====================================================================================================
const FERRUM_MOVES = {
  // --- the Smith at Work ---
  anvilstrike: {
    dur: 2.1, range: 7, track: [0.3, 2], sfx: [1.05, 'slam'], recover: 0.6, unparryable: true,
    keys: [[0.6, P_HAMMER_UP], [1.0, P_HAMMER_UP], [1.12, P_SLAM], [1.8, P_SLAM]],
    onTime: [{ t: 0.2, fn: glint([1, 0.6, 0.25], 'clang') }, { t: 1.1, fn: (b, g) => { g.fx.shockwave(b.pos.x, b.pos.z, 10, 0xffa040, 0.6); g.fx.addShake(0.7); g.spawnFireRing(b.pos.x, b.pos.z, 13, 1.3, 30); } }],
  },
  quench: {
    dur: 1.8, range: 4, track: [0.3, 3], sfx: [0.8, 'fog'], recover: 0.5, unparryable: true,
    keys: [[0.5, P_DIP], [1.2, P_DIP], [1.6, P_IDLE]],
    hits: [{ t0: 0.85, t1: 1.0, shape: 'circle', offset: 1.6, radius: 4.2, dmg: 18, poise: 50, knockback: 16 }],
    onTime: [{ t: 0.3, fn: (b, g) => g.audio.play('fire', 0.4) }, { t: 0.85, fn: (b, g) => { const f = b.fwd(); for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; g.fx.burst(new THREE.Vector3(b.pos.x + f.x * 1.6 + Math.cos(a) * 1.5, 1 + Y(b), b.pos.z + f.z * 1.6 + Math.sin(a) * 1.5), 6, [0.92, 0.92, 0.96], 5, 0.9, 0.6); } g.fx.addShake(0.3); } }],
  },
  cablelash: {
    dur: 1.9, range: 6, track: [0.4, 4], sfx: [1.0, 'heavySwing'], trail: [0.9, 1.3], recover: 0.5, unparryable: true,
    keys: [[0.6, P_SWEEP_WIND], [1.0, P_SWEEP_WIND], [1.15, P_SWEEP_HIT], [1.7, P_SWEEP_HIT]],
    hits: [{ t0: 1.05, t1: 1.3, range: 6.5, arc: 3.6, dmg: 34, poise: 30, knock: 'heavy' }],
    onTime: [...[0.25, 0.45, 0.65, 0.85].map((t) => ({ t, fn: (b, g) => { const f = b.fwd(); for (const s2 of [-1, 1]) g.fx.dust({ x: b.pos.x + f.x * 2 + f.z * s2 * 2.5, z: b.pos.z + f.z * 2 - f.x * s2 * 2.5 }, 3, 0.6, [0.4, 0.38, 0.4]); g.audio.play('clang', 0.15); } }))],
  },
  storm: {
    dur: 2.0, range: 30, track: [0.2, 2], recover: 0.4, unparryable: true,
    keys: [[0.5, P_HAMMER_UP], [1.6, P_HAMMER_UP], [1.9, P_IDLE]],
    onTime: [{ t: 0.4, fn: (b, g) => { glint([0.75, 0.8, 1], 'roar')(b, g); strike(b, g, aroundPlayers(b, g, 2)); } }],
  },
  // --- the Forge Roars ---
  roar: {
    dur: 2.8, unparryable: true, unblockable: true,
    keys: [[0.5, P_CROUCH], [0.9, P_ROAR], [2.4, P_ROAR]],
    hits: [{ t0: 0.92, t1: 1.0, shape: 'circle', offset: 0, radius: 6, dmg: 12, poise: 50, knock: 'heavy' }],
    onTime: [{ t: 0.9, fn: (b, g) => {
      g.audio.play('roar', 1.2); g.fx.shockwave(b.pos.x, b.pos.z, 12, 0xff7a2a, 0.7); g.fx.addShake(1.0);
      if (b.rig.lightHammer) { b.rig.lightHammer.visible = true; b.rig.ironHammer.visible = false; }
      openChannels(b, g);
      g.ui.toastSmall?.('THE FORGE ROARS');
    } }],
  },
  slam: {
    dur: 2.0, range: 4, track: [0.5, 3], sfx: [1.15, 'slam'], recover: 0.8, unparryable: true,
    keys: [[0.8, P_HAMMER_UP], [1.05, P_HAMMER_UP], [1.18, P_SLAM], [1.8, P_SLAM]],
    hits: [{ t0: 1.15, t1: 1.28, shape: 'circle', offset: 2.6, radius: 1.9, dmg: 52, poise: 70, knock: 'heavy' }],
    onTime: [{ t: 0.3, fn: (b, g) => { glint([1, 0.75, 0.35], 'clang')(b, g); const f = b.fwd(); b.tele = g.fx.telegraph(b.pos.x + f.x * 2.6, b.pos.z + f.z * 2.6, 1.9, 0.85, 0xffc060); } },
      { t: 1.2, fn: (b, g) => { const f = b.fwd(); g.impact(b.pos.x + f.x * 2.6, b.pos.z + f.z * 2.6, 2.4, 0.8); g.fx.addShake(0.5); } }],
  },
  spray: {
    dur: 2.4, ranged: true, range: 20, track: [0.3, 3], recover: 0.5,
    keys: [[0.5, P_RAISE], [1.2, P_RAISE], [1.5, P_SLAM], [2.2, P_IDLE]],
    onTime: [
      { t: 0.3, fn: (b, g) => { g.audio.play('fire', 0.6); b._spray = aroundPlayers(b, g, 2).slice(0, 6).map((s) => ({ ...s, tele: g.fx.telegraph(s.x, s.z, 1.8, 1.4, 0xff6a18) })); } },
      { t: 1.7, fn: (b, g) => { for (const s of b._spray || []) { if (s.tele) s.tele.dead = true; g.fx.burst(new THREE.Vector3(s.x, g.world.floorAt(s.x, s.z) + 0.4, s.z), 14, [1, 0.5, 0.15], 3, 0.6, 0.35); areaHit(b, g, s.x, s.z, (t, d) => d < 1.8 + t.radius * 0.5, { dmg: 26, knock: 'light' }); moltenPool(b, g, s.x, s.z); } b._spray = null; g.audio.play('fire', 0.6); } },
    ],
  },
  // --- the First Step ---
  step: {
    dur: 3.2, unparryable: true, unblockable: true,
    keys: [[0.6, P_CROUCH], [1.2, P_ROAR], [2.8, P_ROAR]],
    onTime: [{ t: 1.2, fn: (b, g) => {
      g.audio.play('roar', 1.4); g.audio.play('slam', 1.2); g.fx.addShake(1.2);
      g.fx.shockwave(b.pos.x, b.pos.z, 16, 0xb8c8ff, 0.9);
      if (b.rig.cables) b.rig.cables.visible = false;
      g.ui.toast?.('THE ANVIL TAKES ITS FIRST STEP', 2.5);
      b.lurchT = 3; b.atkSpeed = (b.atkSpeed || 1) * 1.12; b.trackMul = (b.trackMul || 1) * 1.1;
    } }],
  },
};

// =====================================================================================================
// BOSS DEF
// =====================================================================================================
const weights = (fn) => (b, d, behind) => fn(b, d, behind).filter(Boolean).map(([n, x]) => [n, n === b.lastMove ? x * 0.3 : x]);

const ferrumTick = (b, dt) => {
  const g = b.game;
  // the storm's bolts: the fuse burns, then the strike
  for (const s of b._bolts) {
    s.t -= dt;
    if (s.t > 0 || s.done) continue;
    s.done = true; if (s.tele) s.tele.dead = true;
    g.impact(s.x, s.z, s.r, 0.5); g.fx.burst(new THREE.Vector3(s.x, g.world.floorAt(s.x, s.z) + 0.5, s.z), 22, [0.8, 0.85, 1], 6, 0.5, 0.35);
    g.fx.flash?.(0.25); g.audio.play('slam', 0.6);
    areaHit(b, g, s.x, s.z, (t, d) => d < s.r + t.radius * 0.5, { dmg: 38, knock: 'heavy' });
  }
  b._bolts = b._bolts.filter((s) => !s.done);
  if (!b.alive || b.state === 'dormant') return;
  // the First Step: below 30% (once he's roared), straight into it
  if (b.phase2 && !b.phase3 && b.hp <= b.maxHp * P3_AT && b.state !== 'attack') { b.phase3 = true; b.lastMove = 'step'; b.startAttack(b.moves.step); return; }
  // the deck leans the way it's about to throw you (the view tilts), and rights itself after
  const lean = b.lurch ? -Math.sign(b.lurch.dx || 1) * (b.lurch.t > 0 ? 0.13 * (1 - b.lurch.t / LURCH_WARN) : 0.13) : 0;
  g.camTilt = (g.camTilt || 0) + (lean - (g.camTilt || 0)) * Math.min(1, dt * 4);
  if (!b.phase3 || b.lurchT == null) return;
  // the deck lurches: a warning (the deck groans, it leans), then everyone thrown one way; the channels shift
  b.lurchT -= dt;
  if (!b.lurch && b.lurchT <= 0) { const a = Math.random() * Math.PI * 2; b.lurch = { t: LURCH_WARN, dx: Math.cos(a), dz: Math.sin(a), push: 0 }; g.ui.toastSmall?.('THE DECK LURCHES'); g.audio.play('slam', 0.35); g.fx.addShake(0.35); }
  if (b.lurch) {
    const L = b.lurch;
    if (L.t > 0) { L.t -= dt; if (L.t <= 0) { L.push = LURCH_PUSH; g.fx.addShake(0.9); g.audio.play('slam', 1); strike(b, g, aroundPlayers(b, g, 2).slice(0, 3), 1.1); } }
    else {
      L.push -= dt;
      for (const p of g.allPlayers()) if (p.alive) { const k = (p.state === 'roll' ? 0.5 : 1) * 3.2 * dt; p.move?.(L.dx * k, L.dz * k); }
      if (L.push <= 0) { b.lurch = null; b.lurchT = LURCH_EVERY[0] + Math.random() * (LURCH_EVERY[1] - LURCH_EVERY[0]); openChannels(b, g); }
    }
  }
};
const ferrumReset = (b) => {
  const g = b.game;
  for (const s of b._bolts || []) if (s.tele) s.tele.dead = true;
  b._bolts = []; b._spray = null; b.phase3 = false; b.lurch = null; b.lurchT = null;
  if (g) { closeChannels(b, g); g.camTilt = 0; }
  if (b.rig?.lightHammer) { b.rig.lightHammer.visible = false; b.rig.ironHammer.visible = true; }
  if (b.rig?.cables) b.rig.cables.visible = true;
};
const ferrumDie = (b) => { const g = b.game; g.camTilt = 0; for (const s of b._bolts || []) if (s.tele) s.tele.dead = true; b._bolts = []; b.lurch = null; closeChannels(b, g); };

const FERRUM = {
  id: 'ferrum',
  name: 'Saint Ferrum, the Smith of the Anvil',
  hp: 2200,
  poise: 260,
  radius: 1.25,
  walk: 2.2,
  gap: [0.5, 1.1],
  music: 'varek1',
  phase2: true,
  phase2At: 0.6,
  kneels: false,
  moves: FERRUM_MOVES,
  weights: weights((b, d) => {
    const w = [];
    if (!b.phase2) {
      w.push(['anvilstrike', d < 7 ? 2.5 : 1.2]);
      if (d < 4.5) w.push(['quench', 2]);
      if (d < 6.5) w.push(['cablelash', 2.5]);
      w.push(['storm', d > 5 ? 2.5 : 1.2]);
    } else {
      if (d < 4.5) w.push(['slam', 3]);
      if (d < 6.5 && !b.phase3) w.push(['cablelash', 1.5]);
      w.push(['spray', d > 4 ? 2.5 : 1]);
      w.push(['anvilstrike', 1.2]);
      w.push(['storm', b.phase3 ? 2 : 1.2]);
      if (d < 4) w.push(['quench', 1]);
    }
    return w;
  }),
  punish: (b, dist) => (dist > 4.5 ? 'storm' : b.phase2 ? 'slam' : 'cablelash'),
  tick: ferrumTick,
  reset: ferrumReset,
  onDie: ferrumDie,
  model: { cloth: 0x2a1e18, armor: 0x3a3a42, skin: 0x8a6e5a, head: 'bare', weapon: 'club', eyes: 0xffc060, kit: 'ferrum', scale: 2.2, bulk: 1.45 },
};
// (his bolts list is there before his first tick)
const make = FERRUM.reset; FERRUM.reset = (b) => { b._bolts = []; make(b); };

for (const B of [FERRUM]) { B.hp *= NUM; BOSSES[B.id] = B; }

// =====================================================================================================
// MODEL KIT
// =====================================================================================================
Object.assign(KITS, {
  // Saint Ferrum: a giant smith-saint, his skin dark and seamed like cooling iron, a leather apron scorched black over
  // a bare chest crossed with straps, an iron halo of hammered nails behind his head, his beard bound in iron rings;
  // thick sinew-cables from his back and arms down to the deck (wired to the engine: cast off in the First Step); an
  // iron forge-hammer, and in the Forge Roars a hammer of pure furnace-light
  ferrum: { weapon: true, build(r) {
    const { bulk: b } = r.dims;
    const apron = r.m(0x3a2618), iron = r.m(0x3a3a42), dark = r.m(0x24242a), skin = r.m(0x8a6e5a), strap = r.m(0x2a1e16), cable = r.m(0x2a2226), glow = basic(0xffa040), seam = basic(0xff7a2a), light = basic(0xffe0a0);
    const H = r.j.head, T = r.j.torso;
    // the head: a heavy brow, a beard bound in iron rings, eyes of the forge; the halo of nails behind
    H.add(box(0.3, 0.06, 0.1, skin, 0, 0.26, 0.13)); H.add(box(0.06, 0.03, 0.02, glow, -0.07, 0.19, 0.16)); H.add(box(0.06, 0.03, 0.02, glow, 0.07, 0.19, 0.16));
    H.add(box(0.22, 0.22, 0.12, dark, 0, -0.02, 0.13)); for (const y of [0.0, -0.08]) H.add(box(0.24, 0.035, 0.14, iron, 0, y, 0.13));
    const halo = new THREE.Group(); halo.position.set(0, 0.25, -0.2); H.add(halo);
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; halo.add(rbox(0.03, 0.18, 0.03, iron, Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0, 0, 0, a - Math.PI / 2)); }
    halo.add(new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.03, 4, 16), iron));
    // the apron and straps; the seams of the forge glowing on his chest
    T.add(box(0.46 * b, 0.62, 0.05, apron, 0, 0.32, 0.18 * b));
    T.add(rbox(0.06, 0.8, 0.03, strap, 0, 0.45, 0.2 * b, 0, 0, 0.7)); T.add(rbox(0.06, 0.8, 0.03, strap, 0, 0.45, 0.2 * b, 0, 0, -0.7));
    for (const [x, y] of [[-0.12, 0.62], [0.1, 0.55], [0.14, 0.7]]) T.add(box(0.03, 0.1, 0.02, seam, x * b, y, 0.205 * b));
    // the cables: from his back and forearms down to the deck behind him (a group: hidden when he casts them off)
    const cables = new THREE.Group(); T.add(cables); r.cables = cables;
    for (const [x, y, ry] of [[-0.18, 0.55, 0.4], [0, 0.45, 0], [0.18, 0.6, -0.4]]) { const c = rbox(0.07, 0.07, 1.6, cable, x * b, y - 0.45, -0.25 * b - 0.7, 0.6, ry, 0); cables.add(c); }
    for (const F of [r.j.foreL, r.j.foreR]) { const G = new THREE.Group(); F.add(G); G.add(rbox(0.05, 0.05, 0.9, cable, 0, -0.15, -0.4, 0.3, 0, 0)); }
    // the iron hammer, and the hammer of light (shown in the Forge Roars)
    const g = new THREE.Group(); r.j.handR.add(g);
    const ironH = new THREE.Group(); g.add(ironH); ironH.add(box(0.08, 0.08, 1.4, dark, 0, 0, 0.5)); ironH.add(box(0.46, 0.32, 0.32, iron, 0, 0, 1.2)); ironH.add(box(0.48, 0.05, 0.34, glow, 0, -0.17, 1.2));
    const lightH = new THREE.Group(); g.add(lightH); lightH.add(box(0.09, 0.09, 1.4, light, 0, 0, 0.5)); lightH.add(box(0.5, 0.36, 0.36, light, 0, 0, 1.2)); lightH.add(box(0.6, 0.12, 0.46, glow, 0, 0, 1.2)); lightH.visible = false;
    r.ironHammer = ironH; r.lightHammer = lightH;
    r.wpnR = g; g.add(r.base); g.add(r.tip); r.base.position.set(0, 0, 0.1); r.tip.position.set(0, 0, 1.25);
  } },
});
