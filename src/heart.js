// The Forge Reaches' master (regions.js r3f): up the Anvil's spine to the Heart. Two final modules (modules.js
// FINAL_MODULES, as the Crucible and the Kiln are region 2's):
//   the Spine - out of the hull onto the colossus's back in the storm: a walk up its spine between the vertebrae (their
//               processes standing either side, open overhead), the
//               sinew-cables slack along it, snow on every plate; the region's hardest stand along the way (two of
//               them elites: a Press-Guard Elder and a Choir Cantor Master) and the Gem Door at the top, set with
//               Oskarr's, the Abbess's and the Armourer's gems. The door fogs until they're dead.
//   the Heart - the engine-heart, open to the storm on the Anvil's back: a round deck of riveted plate, the great
//               furnace-anvil glowing at its far side wired with cables, four cable-hubs on the deck (cover), the
//               flank falling away into the snow-dark all round; lightning in the clouds. Saint Ferrum is wired into
//               it (ferrumboss.js); his lava channels open in the deck as the forge roars.
import * as THREE from 'three';
import { NUM } from './scale.js';
import { FINAL_MODULES } from './modules.js';

// (as modules.js ends(): the way in, and the way on fogged until every enemy here is dead)
function ends(w, mod, len, half = 2.5) {
  w.rect(-half, half, 0, 5.5);
  w.rect(-half, half, len - 5.5, len + 1.5, { gate: 'exit' + mod.i });
  w.gate('exit' + mod.i, len - 0.5, 5, false);
}
const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });

// whoever stands in one of the world's lava pools burns (every 0.4 s): the host's or solo player's world sees to its own
function burning(w, z) {
  let burnT = 0;
  w.ambient.push({ x: 0, z, update: (dt) => {
    if ((burnT -= dt) > 0) return; burnT = 0.4;
    const g = w.game; if (!g || !w.lavaPools?.length) return;
    for (const p of g.allPlayers()) for (const L of w.lavaPools) if (p.alive && p.pos.x > L.x0 && p.pos.x < L.x1 && p.pos.z > L.z0 && p.pos.z < L.z1 && (p.pos.y || 0) < L.y + 0.6) { g.projectileHit(p, { dmg: 10 * NUM, knock: 'none', src: [p.pos.x, p.pos.z + 1] }); break; }
  } });
}
// the storm: lightning in the clouds now and then (a flash and a far crack)
function storm(w, z, every = 5) {
  let t = 2;
  const flash = { x: 0, y: 30, z, color: 0xc8d4ff, power: 0, range: 90, src: {} }; w.lights.push(flash);
  w.ambient.push({ x: 0, z, update: (dt) => {
    flash.power = Math.max(0, flash.power - dt * 60);
    if ((t -= dt) > 0) return; t = every * (0.5 + Math.random());
    flash.power = 26; flash.x = (Math.random() - 0.5) * 60;
    w.game?.audio.play('slam', 0.15);
  } });
}

Object.assign(FINAL_MODULES, {
  spine: {
    name: 'The Anvil\'s Spine', len: 76, ground: 'spine',
    build(w, Z, mod) {
      const T = w.terrain, L = 76, iron = lam(0x3a3c44), dark = lam(0x24252a), rust = lam(0x5a3020), snow = lam(0xdfe4ea), cable = lam(0x2a2226);
      const band = (x0, x1, d0, d1, h, o) => T.flat(x0, x1, Z(d1), Z(d0), h, o);
      const up = (x0, x1, d0, d1, h0, h1, o) => T.stairs(x0, x1, Z(d1), Z(d0), h1, h0, 'z', o);
      // the spine climbs in three lifts of plate, the flanks falling away either side
      band(-40, 40, -2, 14, 0, { look: 'iron' });
      up(-5, 5, 14, 18, 0, 2, { look: 'iron' });
      band(-40, 40, 18, 40, 2, { look: 'iron' });
      up(-5, 5, 40, 44, 2, 4, { look: 'iron' });
      band(-40, 40, 44, L, 4, { look: 'iron' });
      ends(w, mod, L);
      w.rect(-9, 9, 0, 15); w.rect(-5.5, 5.5, 13, 19); w.rect(-12, 12, 17, 41); w.rect(-5.5, 5.5, 39, 45); w.rect(-12, 12, 43, 62); w.rect(-4.5, 4.5, 58, L);
      const P = (sf, x0, x1, d0, d1, o) => w.paint({ x0, x1, z0: Z(d1), z1: Z(d0) }, sf, o);
      P('plate', -40, 40, -2, L, { amount: 0.9, edge: 3 });
      P('grating', -2.5, 2.5, 0, L, { edge: 0.6 });
      P('snow', -12, -9, 17, 62, { amount: 0.6, edge: 1.5 }); P('snow', 9, 12, 17, 62, { amount: 0.6, edge: 1.5 });
      P('ice', -5, 5, 26, 32, { amount: 0.35, edge: 2 });
      // the landing out of the hull: the beacon, the hatch behind
      const fire = w.bonfire(0, Z(5)); fire.lit = true;
      w.box(10, 4, 1.2, dark, 0, 2, Z(-0.5));
      for (const s2 of [-1, 1]) w.torch(s2 * 4.5, Z(9), 0xff8a3a);
      // the vertebrae: great iron arches over the spine, snow on their backs; the slack cables between
      for (const d of [22, 32, 50]) {
        const y = d < 44 ? 2 : 4;
        for (const s2 of [-1, 1]) { w.box(1.4, 6, 1.6, iron, s2 * 11, y + 3, Z(d)); w.box(1.6, 0.25, 1.8, snow, s2 * 11, y + 6.1, Z(d)); w.solid(s2 * 11 - 0.7, s2 * 11 + 0.7, d - 0.8, d + 0.8); }
        for (const s2 of [-1, 1]) { w.box(3.2, 1, 1.4, iron, s2 * 9.4, y + 5.6, Z(d), 0); w.box(0.14, 0.14, 0.14, rust, s2 * 10.2, y + 4, Z(d) + 0.82); } // (each process leaning in over the spine, open above it: the camera sees you)
      }
      for (const s2 of [-1, 1]) for (const [d0, d1, y] of [[22, 32, 2], [50, 60, 4]]) { const m = w.box(0.22, 0.22, d1 - d0, cable, s2 * 8.5, y + 0.4, Z((d0 + d1) / 2)); void m; }
      // the plates' seams glowing here and there (the forge under them)
      for (const [x, d] of [[-6, 24], [7, 36], [-7, 52], [6, 56]]) { w.box(1.4, 0.06, 0.12, lam(0, { emissive: 0xff6a20 }), x, (d < 44 ? 2 : 4) + 0.04, Z(d)); w.lights.push({ x, y: (d < 44 ? 2 : 4) + 0.8, z: Z(d), color: 0xff6a20, power: 2.5, range: 6, src: {} }); }
      // the Gem Door: an iron gate in a riveted frame at the top, the three gems burning over it
      const G = L - 2;
      for (const s2 of [-1, 1]) { w.box(1.4, 7, 1.4, dark, s2 * 3.5, 4 + 3.5, Z(G)); w.box(0.7, 4, 14, iron, s2 * 4.85, 4 + 2, Z(G - 8)); w.torch(s2 * 3.8, Z(G - 6), 0xff8a3a); }
      w.box(8.4, 1.6, 1.4, dark, 0, 4 + 7.6, Z(G)); w.box(8.6, 0.25, 1.6, snow, 0, 4 + 8.5, Z(G));
      [0xff4a2a, 0xb8c8ff, 0xffa040].forEach((col, k) => {
        const x = (k - 1) * 2.2, z = Z(G) + 0.75;
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), new THREE.MeshBasicMaterial({ color: col })); gem.position.set(x, 4 + 7.6, z + 0.1); gem.userData.noMerge = true; w.add(gem);
        w.ambient.push({ x, z, update: (dt, t) => { gem.rotation.y = t * 1.5 + k; } });
        w.lights.push({ x, y: 4 + 6.8, z: z + 1.2, color: col, power: 5, range: 8, src: {} });
      });
      storm(w, Z(40), 6);
      // the Reaches' hardest, from all three areas; the two elites near the door
      w.spawn('conscript', -5, 21, 0);
      w.spawn('mortar', 7, 34, 0);
      w.spawn('hullwright', 5, 24, 0);
      w.spawn('gargoyle', -7, 30, 0);
      w.spawn('choir', -4, 47, 0);
      w.spawn('choir', 4, 48, 0);
      w.spawn('cast', 8, 54, 0);
      w.spawn('cantor', -6, 55, 0, { elite: 'frenzied' });   // (the Choir Cantor Master)
      w.spawn('pressguard', 0, 62, 0, { elite: 'armoured' }); // (the Press-Guard Elder)
    },
  },
  heart: {
    name: 'The Heart', len: 60, ground: 'heartArena',
    build(w, Z, mod) {
      const R = 17, CD = 30, iron = lam(0x3a3c44), dark = lam(0x222328), rust = lam(0x5a3020), snow = lam(0xdfe4ea), cable = lam(0x2a2226);
      w.rect(-3, 3, 0, 8);
      w.rect(-3, 3, 5, 14, { gate: 'boss_in' });
      w.circle(0, CD, R);
      w.gate('boss_in', 8.5, 6, true);
      const enc = { id: 'boss', kind: 'boss', bossId: 'ferrum', arena: { x: 0, z: Z(CD), r: R }, gateIn: 'boss_in', gateOut: null, mod: mod.i, active: false, defeated: false };
      w.encounters.push(enc);
      w.lights.push({ x: 0, y: 8, z: Z(CD), color: 0xffa060, power: 16, range: 30, src: {} });
      // the deck: riveted plate, grating round the heart, snow blown against the rim
      w.paint({ cx: 0, cz: Z(CD), r: R + 0.5 }, 'snow', { edge: 1.2, amount: 0.6 });
      w.paint({ cx: 0, cz: Z(CD), r: R - 1.5 }, 'plate', { edge: 1.4 });
      w.paint({ cx: 0, cz: Z(CD + 10), r: 5 }, 'grating', { edge: 1 });
      // the flank falling away all round into the snow-dark far below
      const below = new THREE.Mesh(new THREE.PlaneGeometry(90, 70), lam(0x3a3e48)); below.rotation.x = -Math.PI / 2; below.position.set(0, -14, Z(30)); below.userData.noMerge = true; w.add(below);
      // a rail of iron posts round the rim
      for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2; if (Math.abs(Math.sin(a)) < 0.2 && Math.cos(a) < 0) continue; w.box(0.16, 1.1, 0.16, iron, Math.cos(a) * (R - 0.3), 0.55, Z(CD) + Math.sin(a) * (R - 0.3)); }
      // the engine-heart: the great furnace-anvil at the deck's far side, glowing, cables running from it over the deck
      const HZ = Z(CD + R - 4);
      w.box(9, 3.4, 5, dark, 0, 1.7, HZ); w.box(10.4, 1.2, 6.2, iron, 0, 3.9, HZ); w.box(7, 0.9, 3, dark, 0, 4.95, HZ);
      w.box(5, 1.6, 0.3, lam(0, { emissive: 0xff7a20 }), 0, 1.6, HZ - 2.55);
      w.box(1.2, 0.2, 1.2, snow, -3.6, 5.5, HZ); w.box(1.6, 0.2, 1.4, snow, 3.2, 5.5, HZ);
      w.lights.push({ x: 0, y: 2, z: HZ - 3.5, color: 0xff7a20, power: 14, range: 16, src: {} });
      w.solid(-5, 5, CD + R - 6.6, CD + R - 1.4);
      // the cable-hubs (cover from the anvil's ring): four iron drums wound with cable, the cables to the heart
      for (const [x, d] of [[-8, CD - 4], [8, CD - 4], [-6, CD + 6], [6, CD + 6]]) {
        w.cyl(1.1, 1.2, 1.6, iron, x, 0.8, Z(d), 10); w.cyl(1.25, 1.25, 0.5, cable, x, 0.9, Z(d), 10); w.box(1.2, 0.15, 1.2, snow, x, 1.65, Z(d));
        w.ob(x, Z(d), 1.3);
        const dx = 0 - x, dz = HZ - Z(d), len = Math.hypot(dx, dz); w.box(0.18, 0.18, len, cable, x + dx / 2, 0.15, Z(d) + dz / 2, Math.atan2(dx, dz));
      }
      // the rivets' glow under the snow, the furnace's sparks blown on the wind
      w.ambient.push({ x: 0, z: Z(CD), update: (dt, t, fx) => { if (Math.random() < dt * 10) fx.add.spawn({ x: (Math.random() - 0.5) * 8, y: 5.2, z: HZ, vx: 2 + Math.random() * 2, vy: 1.5, life: 1.6, size: 0.1, size1: 0.02, r: 1, g: 0.6, b: 0.2 }); } });
      void rust;
      burning(w, Z(CD));
      storm(w, Z(CD), 4);
    },
  },
});
