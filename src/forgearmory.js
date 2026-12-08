// The Forge Reaches' armour (2026-12-07, docs/region3-design.md 11): two new sets per class, a piece for every armour
// slot (22), each built from nothing like the Sunless Deep's (deeparmory.js), nothing in front of any face but its own
// visor or mask. Some give off particles (rig.emitters: deeparmory.js armorFx): anything that burns, glows or sparks
// in the wearer's chest glow's colour ('chest'), snow and steam in their own.
//   Templar  - the Anvil-Warden: a riveted bucket helm with a grate of furnace-glass for a visor, stacked boiler-plate
//              pauldrons venting embers, a soot-black cuirass with a furnace seam down the breastbone, riveted shins and
//              heat-scarred knee cops. The Vigil Marshal: a tall spiked helm under a frozen horsehair crest with a brass
//              breath-mask, iron epaulettes with rotted gold fringe, a frost-rimed greatcoat over a breastplate with rows
//              of medals, iron-splinted knee boots wound with wire
//   Shrike   - the Wire-Runner: a hooded white snow-smock ragged at the hem shedding snow, a canvas gas-hood with goggle
//              lenses and a filter snout, a quilted trench jerkin with wire-cutters at the belt, forearms bound in barbed
//              wire. The Gargoyle: a short cape of stone-grey scales folded like wings, a grinning carved stone face-plate
//              cracked across, a stone-textured vest with iron rings, clawed stone-tipped bracers
//   Adept    - the Forge-Choir: a heavy chasuble collar hung with votive ingots, a scorched cassock stitched with
//              glowing molten channels, leather smith's skirts over iron-shod boots venting steam. The Storm-Caller:
//              an iron lightning-rod spire on one shoulder with sparks crawling up it, a dark oilskin vestment wound with
//              copper wire, wrapped legs banded with copper at knee and ankle
// Each builder takes the same (r, M, ...) as the others of its slot (playerkits.js).
import * as THREE from 'three';
import { cyl, cone, rbox, pivot } from './mesh.js';
import { strip, plate, basic, RIBBON } from './kits.js';
import { colorMat } from './outfits.js';
import { emitter } from './deeparmory.js';

const PI = Math.PI;
const B = (p, w, h, d, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const k = rbox(w, h, d, m, x, y, z, rx, ry, rz); p.add(k); return k; };
const C = (p, rt, rb, h, m, x, y, z, rx = 0, ry = 0, rz = 0, seg = 8) => { const k = cyl(rt, rb, h, m, seg); k.position.set(x, y, z); k.rotation.set(rx, ry, rz); p.add(k); return k; };
const K = (p, r, h, m, x, y, z, rx = 0, ry = 0, rz = 0, seg = 4) => { const k = cone(r, h, m, seg); k.position.set(x, y, z); k.rotation.set(rx, ry, rz); p.add(k); return k; };
const ring = (p, R, t, m, x, y, z, rx = 0, ry = 0, seg = 14) => { const k = new THREE.Mesh(new THREE.TorusGeometry(R, t, 4, seg), m); k.position.set(x, y, z); k.rotation.set(rx, ry, 0); p.add(k); return k; };
const dome = (p, R, m, x, y, z, sx = 1, sy = 1, sz = 1, seg = 9) => { const k = new THREE.Mesh(new THREE.SphereGeometry(R, seg, 4, 0, PI * 2, 0, PI / 2), m); k.position.set(x, y, z); k.scale.set(sx, sy, sz); p.add(k); return k; };
const rivets = (p, x0, x1, y, z, n, m, s = 0.016) => { for (let i = 0; i < n; i++) B(p, s, s, s, m, x0 + ((x1 - x0) * i) / Math.max(1, n - 1), y, z); };
const DARK = basic(0x050405);
const fore = (r, L) => r.j[L ? 'foreL' : 'foreR'], hand = (r, L) => r.j[L ? 'handL' : 'handR'], shin = (r, L) => r.j[L ? 'shinL' : 'shinR'], leg = (r, L) => r.j[L ? 'legL' : 'legR'];
const sideOf = (r, arm) => arm === r.j.armL;
const glowOf = (r, M, dflt) => (M.glowId && M.glowId !== 'default' ? colorMat(r, M.glowId, dflt) : basic(r.chestGlow ?? M.glowHex ?? dflt));
const dark = (hex, f) => { const c = new THREE.Color(hex); c.multiplyScalar(1 - f); return c.getHex(); };
const SNOW = 0xe8eef4, FROST = 0xc8dce8;

// ================= TEMPLAR =================
export const forgeKnight = () => ({
  helmet: {
    // Anvil-Warden's Helm: a riveted bucket helm, flat-topped, banded twice, its visor a grate of furnace-glass glowing
    // at the slits; a riveted neck guard behind
    anvilward(r, M, H) {
      const hot = glowOf(r, M, 0xff7a2a);
      B(H, 0.13, 0.1, 0.13, M.detail, 0, 0.03, 0);
      C(H, 0.18, 0.19, 0.32, M.main, 0, 0.19, 0, 0, 0, 0, 10);
      C(H, 0.185, 0.185, 0.03, M.trim, 0, 0.355, 0, 0, 0, 0, 10);
      for (const y of [0.08, 0.3]) ring(H, 0.19, 0.014, M.trim, 0, y, 0, PI / 2, 0, 16);
      for (let k = 0; k < 10; k++) { const a = (k / 10) * PI * 2; B(H, 0.018, 0.018, 0.018, M.detail, Math.sin(a) * 0.192, 0.3, Math.cos(a) * 0.192); }
      // the visor grate: the furnace-glass behind its bars
      B(H, 0.22, 0.12, 0.02, hot, 0, 0.2, 0.18);
      for (let k = 0; k < 6; k++) B(H, 0.016, 0.13, 0.02, M.trim, -0.09 + k * 0.036, 0.2, 0.19);
      for (const y of [0.14, 0.26]) B(H, 0.23, 0.018, 0.022, M.trim, 0, y, 0.19);
      B(H, 0.34, 0.12, 0.08, M.main, 0, 0.07, -0.16, 0.3); rivets(H, -0.12, 0.12, 0.07, -0.2, 5, M.detail);
      emitter(r, H, 0, 0.2, 0.2, 'ember', 1.2, 'chest');
    },
    // Marshal's Spiked Helm: a tall iron helm with a brim, a spike at its crown, a frozen horsehair crest down the
    // back, a brass breath-mask over mouth and nose (the eyes open above it)
    marshal(r, M, H) {
      const hair = r.m(dark(M.trimHex, 0.2)), frost = r.m(FROST), brass = r.m(0x9a7a3a);
      B(H, 0.13, 0.1, 0.13, M.detail, 0, 0.03, 0);
      C(H, 0.16, 0.175, 0.24, M.main, 0, 0.27, -0.01, 0, 0, 0, 10);
      dome(H, 0.16, M.main, 0, 0.39, -0.01, 1, 0.7, 1, 10);
      C(H, 0.21, 0.21, 0.025, M.main, 0, 0.17, 0, 0, 0, 0, 12); ring(H, 0.21, 0.012, M.trim, 0, 0.17, 0, PI / 2, 0, 16);
      K(H, 0.03, 0.16, M.trim, 0, 0.56, -0.01, 0, 0, 0, 6);
      for (let k = 0; k < 6; k++) { const c = B(H, 0.06, 0.05, 0.05, k % 2 ? hair : frost, 0, 0.44 - k * 0.07, -0.13 - k * 0.025, -0.3 - k * 0.15); void c; }
      // the breath-mask: a brass muzzle with grille slits
      B(H, 0.16, 0.08, 0.06, brass, 0, 0.08, 0.15); for (let k = 0; k < 3; k++) B(H, 0.11, 0.008, 0.01, DARK, 0, 0.06 + k * 0.02, 0.182);
      C(H, 0.025, 0.025, 0.04, brass, -0.08, 0.08, 0.15, 0, 0, PI / 2, 6); C(H, 0.025, 0.025, 0.04, brass, 0.08, 0.08, 0.15, 0, 0, PI / 2, 6);
      emitter(r, H, 0, 0.08, 0.2, 'steam', 1, 0xe0e6ea);
    },
  },
  pauldron: {
    // Anvil-Warden's Pauldrons: three boiler plates stacked over the shoulder, each riveted, a little vent on top
    // breathing embers
    anvilward(r, M, T, s) {
      const { sw, bulk: b } = r.dims, pv = pivot(T, s * sw, 0.68, 0, 0, 0, -s * 0.25);
      for (let k = 0; k < 3; k++) { plate(r, pv, s * (0.02 + k * 0.02), 0.06 - k * 0.07, 0, (0.26 - k * 0.03) * b, 0.07, (0.32 - k * 0.03) * b, k % 2 ? M.trim : M.main, { edge: M.detail, rz: s * (0.15 + k * 0.15) }); }
      rivets(pv, -0.1, 0.1, 0.1, 0.15 * b, 4, M.detail);
      C(pv, 0.03, 0.035, 0.06, M.detail, s * 0.02, 0.13, -0.05, 0, 0, 0, 6); B(pv, 0.04, 0.01, 0.04, glowOf(r, M, 0xff7a2a), s * 0.02, 0.165, -0.05);
      emitter(r, pv, s * 0.02, 0.18, -0.05, 'ember', 1.8, 'chest');
    },
    // Marshal's Epaulettes: a flat iron epaulette with a rolled edge, a fringe of rotted gold cords hanging off it, a
    // campaign plate (a little stamped badge) on top
    marshal(r, M, T, s) {
      const { sw, bulk: b } = r.dims, pv = pivot(T, s * sw, 0.7, 0, 0, 0, -s * 0.2), gold = r.m(0x8a6a2a);
      B(pv, 0.24 * b, 0.05, 0.28 * b, M.main, s * 0.02, 0.03, 0); C(pv, 0.025, 0.025, 0.28 * b, M.trim, s * 0.14 * b, 0.03, 0, PI / 2, 0, 0, 6);
      for (let k = 0; k < 7; k++) B(pv, 0.018, 0.1 + (k % 3) * 0.025, 0.018, gold, s * 0.14 * b, -0.04 - (k % 3) * 0.012, -0.12 + k * 0.04);
      B(pv, 0.07, 0.015, 0.05, gold, s * 0.03, 0.06, 0.03); B(pv, 0.03, 0.016, 0.03, M.trim, s * 0.03, 0.068, 0.03);
    },
  },
  chest: {
    // Anvil-Warden's Cuirass: soot-black plate, a furnace seam glowing down the breastbone behind a riveted strap, a
    // high gorget, heavy riveted vambraces, a skirt of black plates
    anvilward(r, M, T, hips) {
      const { bulk: b } = r.dims, f = 0.15 * b, soot = r.m(dark(M.mainHex, 0.55)), hot = glowOf(r, M, 0xff7a2a);
      B(T, 0.48 * b, 0.5, 0.3 * b, soot, 0, 0.45, 0);
      B(T, 0.4 * b, 0.36, 0.04, M.main, 0, 0.5, f, -0.05); B(T, 0.4 * b, 0.36, 0.04, M.main, 0, 0.5, -f);
      for (let k = 0; k < 7; k++) B(T, 0.035, 0.05, 0.02, hot, (k % 2 ? 0.012 : -0.012), 0.68 - k * 0.06, f + 0.025, 0, 0, k % 2 ? 0.3 : -0.3);
      for (const s of [1, -1]) B(T, 0.03, 0.42, 0.03, M.trim, s * 0.035, 0.48, f + 0.03);
      rivets(T, -0.16 * b, 0.16 * b, 0.68, f + 0.02, 6, M.trim); rivets(T, -0.16 * b, 0.16 * b, 0.3, f + 0.02, 6, M.trim);
      C(T, 0.17, 0.19, 0.1, M.main, 0, 0.76, -0.01, 0, 0, 0, 10); ring(T, 0.18, 0.012, M.trim, 0, 0.72, -0.01, PI / 2, 0, 14);
      emitter(r, T, 0, 0.5, f + 0.05, 'ember', 2.5, 'chest');
      B(T, 0.46 * b, 0.06, 0.32 * b, M.detail, 0, 0.12, 0);
      for (const x of [-0.13, 0, 0.13]) plate(r, hips, x * b, -0.04, 0.14 * b, 0.12 * b, 0.2, 0.03, soot, { edge: M.trim, spring: { lx: [-0.9, 0.1] } });
      plate(r, hips, 0, -0.04, -0.14 * b, 0.36 * b, 0.2, 0.03, soot, { edge: M.trim, spring: { lx: [-0.1, 0.9] } });
      for (const L of [true, false]) {
        const fa = fore(r, L), hd = hand(r, L);
        C(fa, 0.09 * b, 0.082 * b, 0.24, M.main, 0, -0.16, 0, 0, 0, 0, 8); for (const y of [-0.06, -0.26]) C(fa, 0.095 * b, 0.095 * b, 0.03, M.trim, 0, y, 0, 0, 0, 0, 8);
        B(hd, 0.13, 0.1, 0.13, soot, 0, 0.01, 0); rivets(hd, -0.045, 0.045, 0.05, 0.07, 4, M.trim, 0.014);
      }
    },
    // Marshal's Greatcoat: a stiff greatcoat to below the knee, rimed with frost at the shoulders and hem, open over a
    // breastplate with rows of medals, a broad belt, deep cuffs
    marshal(r, M, T, hips) {
      const { bulk: b } = r.dims, f = 0.155 * b, frost = r.m(FROST), gold = r.m(0x9a7a3a), ribbon = r.m(0x6a1412);
      B(T, 0.5 * b, 0.52, 0.32 * b, M.main, 0, 0.45, 0);
      B(T, 0.24 * b, 0.4, 0.04, M.trim, 0, 0.48, f); // the breastplate showing between the lapels
      for (const s of [1, -1]) B(T, 0.08 * b, 0.42, 0.03, M.main, s * 0.15 * b, 0.48, f + 0.01, 0, 0, s * 0.08);
      for (let row = 0; row < 2; row++) for (let k = 0; k < 4; k++) { B(T, 0.03, 0.03, 0.01, ribbon, (-0.06 + k * 0.04) * b, 0.62 - row * 0.07, f + 0.025); B(T, 0.025, 0.03, 0.012, gold, (-0.06 + k * 0.04) * b, 0.59 - row * 0.07, f + 0.026); }
      for (const s of [1, -1]) B(T, 0.12 * b, 0.03, 0.3 * b, frost, s * 0.17 * b, 0.76, 0);
      B(T, 0.48 * b, 0.07, 0.33 * b, M.detail, 0, 0.14, 0); B(T, 0.07, 0.06, 0.02, gold, 0, 0.14, 0.17 * b);
      for (const [x, z, ry] of [[0, 0.15, 0], [0, -0.15, 0], [0.19, 0, 1.4], [-0.19, 0, -1.4]]) strip(r, hips, x * b, -0.02, z * b, 0.3, [0.34, 0.3], M.main, { trim: frost, ry, lx: z > 0 ? [-0.9, 0.1] : [-0.1, 0.9], taper: 1.05, th: 0.03 });
      for (const L of [true, false]) { B(fore(r, L), 0.18 * b, 0.12, 0.19 * b, M.main, 0, -0.24, 0); B(fore(r, L), 0.185 * b, 0.025, 0.195 * b, M.trim, 0, -0.18, 0); B(hand(r, L), 0.12, 0.1, 0.12, M.detail, 0, 0.01, 0); }
      emitter(r, T, 0, 0.78, 0, 'dust', 1, SNOW);
    },
  },
  legs: {
    // Anvil-Warden's Greaves: heavy riveted shins, knee cops scarred with heat (a dull glow in their cracks), thick
    // sabatons, plates over the thighs
    anvilward(r, M, hips) {
      const { bulk: b } = r.dims, scar = glowOf(r, M, 0xff7a2a);
      B(hips, 0.42 * b, 0.06, 0.27 * b, M.detail, 0, 0.04, 0);
      for (const L of [true, false]) {
        const lg = leg(r, L), sh = shin(r, L), ft = -r.dims.shin + 0.05;
        B(lg, 0.17 * b, 0.34, 0.18 * b, M.detail, 0, -0.22, 0); B(lg, 0.15 * b, 0.28, 0.04, M.main, 0, -0.2, 0.09);
        dome(sh, 0.085 * b, M.trim, 0, 0.0, 0.07, 1, 0.9, 0.8, 8); B(sh, 0.06, 0.012, 0.012, scar, 0, 0.02, 0.135, 0, 0, 0.3);
        B(sh, 0.16 * b, 0.36, 0.17 * b, M.main, 0, -0.24, 0.01); rivets(sh, -0.05, 0.05, -0.1, 0.1, 3, M.trim); rivets(sh, -0.05, 0.05, -0.36, 0.1, 3, M.trim);
        B(sh, 0.2 * b, 0.12, 0.3 * b, M.detail, 0, ft + 0.02, 0.05); B(sh, 0.19 * b, 0.06, 0.1, M.main, 0, ft + 0.01, 0.18);
      }
    },
    // Marshal's Boots: tall knee boots splinted with iron down the shins, barbed wire wound round the calves, trousers
    // tucked in
    marshal(r, M, hips) {
      const { bulk: b } = r.dims, boot = r.m(0x2a201a), wire = r.m(0x5a5a62);
      B(hips, 0.42 * b, 0.06, 0.27 * b, M.detail, 0, 0.04, 0);
      for (const L of [true, false]) {
        const lg = leg(r, L), sh = shin(r, L), ft = -r.dims.shin + 0.05;
        B(lg, 0.16 * b, 0.36, 0.17 * b, M.main, 0, -0.22, 0);
        B(sh, 0.15 * b, 0.4, 0.16 * b, boot, 0, -0.22, 0); B(sh, 0.16 * b, 0.05, 0.17 * b, boot, 0, 0.02, 0);
        for (const x of [-0.05, 0.05]) B(sh, 0.025, 0.34, 0.02, M.trim, x * b, -0.22, 0.085);
        for (let k = 0; k < 4; k++) { ring(sh, 0.09 * b, 0.008, wire, 0, -0.1 - k * 0.06, 0, PI / 2 + (k % 2 ? 0.2 : -0.2), 0, 10); for (let j = 0; j < 3; j++) B(sh, 0.012, 0.012, 0.03, wire, Math.cos(j * 2 + k) * 0.09 * b, -0.1 - k * 0.06, Math.sin(j * 2 + k) * 0.09 * b); }
        B(sh, 0.17 * b, 0.1, 0.28 * b, boot, 0, ft + 0.01, 0.05);
      }
    },
  },
});

// ================= SHRIKE =================
export const forgeRogue = () => ({
  cloak: {
    // Snow-Smock: a hooded white smock over the shoulders and down the back, ragged at the hem, snow shedding off it
    smock(r, M, T, H) {
      const { bulk: b } = r.dims, white = r.m(0xd8dee4), grey = r.m(0xb0b8c0);
      B(T, 0.56 * b, 0.1, 0.34 * b, white, 0, 0.7, -0.01); B(T, 0.58 * b, 0.025, 0.36 * b, M.trim, 0, 0.66, -0.01);
      B(T, 0.3, 0.18, 0.2, white, 0, 0.82, -0.2 * b, -0.3); B(T, 0.24, 0.12, 0.14, grey, 0, 0.86, -0.28 * b, -0.55);
      const S = [[-0.18, -0.16, 0.12, 1.0], [-0.06, -0.17, 0.12, 1.15], [0.06, -0.17, 0.12, 1.1], [0.18, -0.16, 0.12, 0.95]];
      S.forEach(([x, z, w, L], i) => strip(r, T, x * b, 0.66, z * b, w, [L * 0.3, L * 0.28, L * 0.18], i % 2 ? white : grey, { lx: [-0.1, 1.2], lx2: [-0.3, 0.6], taper: 0.85, th: 0.018 }));
      emitter(r, T, 0, 0.75, -0.18 * b, 'dust', 4, SNOW); emitter(r, T, 0, -0.2, -0.2 * b, 'dust', 3, SNOW);
    },
    // Gargoyle's Mantle: a short cape of overlapping stone-grey scales folded at the back like closed wings, a stone
    // collar
    gargoyle(r, M, T, H) {
      const { bulk: b } = r.dims, stone = r.m(0x6e6e72), stone2 = r.m(0x58585e);
      B(T, 0.56 * b, 0.09, 0.34 * b, stone, 0, 0.72, -0.01); B(T, 0.58 * b, 0.02, 0.36 * b, M.trim, 0, 0.67, -0.01);
      for (const s of [1, -1]) for (let row = 0; row < 4; row++) for (let k = 0; k < 3; k++) B(T, 0.1, 0.07, 0.02, (row + k) % 2 ? stone : stone2, s * (0.08 + k * 0.06) * b, 0.64 - row * 0.09, -0.17 * b - k * 0.012 - row * 0.006, 0.2, s * 0.25, s * 0.15);
      for (const s of [1, -1]) K(T, 0.03, 0.12, stone2, s * 0.24 * b, 0.74, -0.16 * b, -0.4, 0, -s * 0.5);
    },
  },
  mask: {
    // Gas-Hood: a canvas hood over the whole head, two round goggle lenses in brass rims, a filter snout below them
    gashood(r, M, H, T) {
      const canvas = r.m(dark(M.mainHex, 0.15)), brass = r.m(0x8a6a2a), lens = glowOf(r, M, 0xd8e8d0);
      B(H, 0.29, 0.32, 0.29, canvas, 0, 0.18, 0);
      for (const s of [1, -1]) { C(H, 0.045, 0.045, 0.03, brass, s * 0.065, 0.22, 0.15, PI / 2, 0, 0, 10); C(H, 0.034, 0.034, 0.012, lens, s * 0.065, 0.22, 0.163, PI / 2, 0, 0, 10); }
      C(H, 0.045, 0.06, 0.08, M.trim, 0, 0.1, 0.17, PI / 2, 0, 0, 8); ring(H, 0.05, 0.01, brass, 0, 0.1, 0.21, 0, 0, 10);
      for (let k = 0; k < 3; k++) B(H, 0.06, 0.006, 0.006, DARK, 0, 0.09 + k * 0.012, 0.212);
      B(H, 0.06, 0.03, 0.18, M.trim, 0, 0.1, 0.06, 0.4); // (the hose round to the back)
    },
    // Gargoyle's Face: a grinning carved stone face-plate cracked across, two dark eye holes, stone horns at the brow
    gargoyle(r, M, H, T) {
      const stone = r.m(0x7a7a7e), stone2 = r.m(0x5e5e64);
      B(H, 0.28, 0.3, 0.28, M.main, 0, 0.19, -0.01);
      B(H, 0.24, 0.24, 0.04, stone, 0, 0.18, 0.15);
      for (const s of [1, -1]) B(H, 0.05, 0.035, 0.012, DARK, s * 0.06, 0.22, 0.172);
      B(H, 0.26, 0.04, 0.06, stone2, 0, 0.27, 0.15);
      B(H, 0.14, 0.03, 0.012, DARK, 0, 0.1, 0.172); for (let k = 0; k < 5; k++) B(H, 0.014, 0.025, 0.014, stone, -0.05 + k * 0.025, 0.11, 0.178);
      B(H, 0.2, 0.008, 0.01, DARK, 0, 0.17, 0.172, 0, 0, 0.5); // (the crack)
      for (const s of [1, -1]) K(H, 0.025, 0.1, stone2, s * 0.1, 0.33, 0.12, -0.5, 0, -s * 0.4);
    },
  },
  shirt: {
    // Trench Jerkin: quilted padding under a leather jerkin, the quilting showing at the sleeves, a belt with
    // wire-cutters and a pouch
    trench(r, M, T) {
      const { bulk: b } = r.dims, f = 0.145 * b, pad = r.m(dark(M.mainHex, 0.1)), leather = r.m(0x4a3424), iron = r.m(0x5a5a62);
      B(T, 0.45 * b, 0.62, 0.28 * b, pad, 0, 0.4, 0);
      for (let i = 0; i < 6; i++) B(T, 0.46 * b, 0.012, 0.29 * b, r.m(dark(M.mainHex, 0.35)), 0, 0.16 + i * 0.1, 0);
      B(T, 0.4 * b, 0.48, 0.03, leather, 0, 0.44, f); B(T, 0.4 * b, 0.48, 0.03, leather, 0, 0.44, -f);
      for (const s of [1, -1]) B(T, 0.03, 0.5, 0.032, M.trim, s * 0.08 * b, 0.44, f + 0.005);
      B(T, 0.42 * b, 0.05, 0.3 * b, M.detail, 0, 0.1, 0);
      B(T, 0.015, 0.16, 0.015, iron, 0.14 * b, 0.02, f + 0.01, 0, 0, 0.15); B(T, 0.015, 0.16, 0.015, iron, 0.16 * b, 0.02, f + 0.01, 0, 0, -0.15); // (the wire-cutters)
      B(T, 0.08, 0.07, 0.05, M.trim, -0.15 * b, 0.07, f);
      for (const L of [true, false]) for (let i = 0; i < 3; i++) B(fore(r, L), 0.14 * b, 0.05, 0.15 * b, i % 2 ? pad : r.m(dark(M.mainHex, 0.3)), 0, -0.08 - i * 0.07, 0);
    },
    // Gargoyle's Hide: a close vest of stone-textured plates, iron rings at the seams
    gargoyle(r, M, T) {
      const { bulk: b } = r.dims, f = 0.145 * b, stone = r.m(0x6e6e72), stone2 = r.m(0x5a5a60), iron = r.m(0x4a4a50);
      B(T, 0.44 * b, 0.6, 0.27 * b, M.main, 0, 0.4, 0);
      for (const z of [f, -f]) for (let row = 0; row < 4; row++) for (let k = 0; k < 3; k++) B(T, 0.12 * b, 0.12, 0.02, (row + k) % 2 ? stone : stone2, (-0.13 + k * 0.13) * b, 0.64 - row * 0.13, z + (z > 0 ? 0.008 : -0.008));
      for (const s of [1, -1]) for (let k = 0; k < 4; k++) ring(T, 0.022, 0.006, iron, s * 0.2 * b, 0.62 - k * 0.13, 0, 0, PI / 2, 8);
      B(T, 0.42 * b, 0.05, 0.29 * b, M.detail, 0, 0.1, 0);
    },
  },
  band: {
    // Wire-Wraps: the forearm bound in leather and barbed wire wound over it, its barbs sticking out
    wire(r, M, arm) {
      const L = sideOf(r, arm), leather = r.m(0x3a2a1c), wire = r.m(0x6a6a72), b = r.dims.bulk, fa = fore(r, L);
      B(fa, 0.13 * b, 0.26, 0.14 * b, leather, 0, -0.16, 0);
      for (let k = 0; k < 5; k++) { ring(fa, 0.075 * b, 0.007, wire, 0, -0.05 - k * 0.055, 0, PI / 2 + (k % 2 ? 0.25 : -0.25), 0, 10); for (let j = 0; j < 3; j++) { const a = j * 2.1 + k; B(fa, 0.01, 0.01, 0.035, wire, Math.cos(a) * 0.075 * b, -0.05 - k * 0.055, Math.sin(a) * 0.075 * b, 0, a, 0); } }
      B(arm, 0.14 * b, 0.05, 0.15 * b, leather, 0, -0.22, 0);
    },
    // Gargoyle's Talons: a stone bracer with a ridge of scales, stone claws over the fingers
    talons(r, M, arm) {
      const L = sideOf(r, arm), stone = r.m(0x6e6e72), stone2 = r.m(0x58585e), b = r.dims.bulk, fa = fore(r, L), hd = hand(r, L), s = L ? 1 : -1;
      B(fa, 0.135 * b, 0.24, 0.145 * b, stone, 0, -0.16, 0); for (let k = 0; k < 4; k++) K(fa, 0.022, 0.06, stone2, s * 0.07 * b, -0.06 - k * 0.06, -0.02, 0, 0, -s * 1.2);
      B(hd, 0.115, 0.09, 0.12, stone2, 0, 0.0, 0.005);
      for (const x of [-0.035, 0, 0.035]) K(hd, 0.015, 0.11, stone, x, -0.08, 0.05, PI - 0.3, 0, 0);
    },
  },
});

// ================= ADEPT =================
export const forgeMage = () => ({
  shoulder: {
    // Choir Mantle: a heavy chasuble collar of scorched leather over both shoulders, hung with little votive ingots
    // on chains, one of them still glowing
    choir(r, M, T, rune, H) {
      const { sw, bulk: b } = r.dims, iron = r.m(0x5a5a62), gold = r.m(0x8a6a2a), hot = glowOf(r, M, 0xff7a2a);
      B(T, 0.6 * b, 0.08, 0.38 * b, M.main, 0, 0.74, -0.01); B(T, 0.62 * b, 0.025, 0.4 * b, M.trim, 0, 0.7, -0.01);
      B(T, 0.34, 0.12, 0.32, M.main, 0, 0.8, -0.02);
      for (const s of [1, -1]) { const pv = pivot(T, s * sw, 0.7, 0, 0, 0, -s * 0.25); B(pv, 0.24 * b, 0.06, 0.32 * b, M.main, s * 0.02, 0.02, 0); B(pv, 0.25 * b, 0.02, 0.33 * b, M.trim, s * 0.02, -0.01, 0); }
      for (const [x, z, k] of [[-0.2, 0.15, 0], [-0.08, 0.17, 1], [0.08, 0.17, 2], [0.2, 0.15, 3]]) { B(T, 0.008, 0.08, 0.008, iron, x * b, 0.64, z * b); B(T, 0.05, 0.03, 0.025, k === 1 ? hot : k % 2 ? gold : iron, x * b, 0.59, z * b); }
      emitter(r, T, -0.08 * b, 0.58, 0.17 * b, 'ember', 1, 'chest');
    },
    // Lightning-Rod Pauldron: an iron pauldron on the right shoulder with a tall iron spire rising off it, copper rings
    // up it, sparks crawling up it now and then; a plain copper band on the left
    stormrod(r, M, T, rune, H) {
      const { sw, bulk: b } = r.dims, iron = r.m(0x3a3a42), copper = r.m(0xb06a3a);
      const pv = pivot(T, sw, 0.7, 0, 0, 0, -0.25);
      dome(pv, 0.15 * b, M.main, 0.02, 0.0, 0, 1.1, 0.7, 1.2, 9); ring(pv, 0.15 * b, 0.012, M.trim, 0.02, 0.0, 0, PI / 2, 0, 14);
      C(pv, 0.018, 0.03, 0.62, iron, 0.06, 0.34, -0.06, 0, 0, -0.08, 6); K(pv, 0.025, 0.08, iron, 0.085, 0.69, -0.06, 0, 0, -0.08, 6);
      for (let k = 0; k < 4; k++) ring(pv, 0.035, 0.008, copper, 0.065 + k * 0.005, 0.12 + k * 0.13, -0.06, PI / 2, 0, 8);
      emitter(r, pv, 0.08, 0.6, -0.06, 'sparkle', 3, 'chest');
      const pl = pivot(T, -sw, 0.7, 0, 0, 0, 0.25); B(pl, 0.22 * b, 0.05, 0.28 * b, M.main, -0.02, 0.02, 0); B(pl, 0.23 * b, 0.02, 0.29 * b, copper, -0.02, -0.01, 0);
    },
  },
  shirt: {
    // Choir Robe: a scorched cassock to the ankles, molten channels stitched down it in glowing thread, a rope belt,
    // a smith's leather cuffs
    choir(r, M, T, rune, hips) {
      const { bulk: b } = r.dims, f = 0.15 * b, soot = r.m(dark(M.mainHex, 0.45)), hot = glowOf(r, M, 0xff7a2a), rope = r.m(0x6a5a3a);
      B(T, 0.5 * b, 0.46, 0.3 * b, M.main, 0, 0.46, 0); B(T, 0.34, 0.12, 0.32, M.main, 0, 0.74, -0.02);
      for (const [x, y] of [[-0.12, 0.6], [0.14, 0.32], [-0.06, 0.26]]) B(T, 0.08, 0.06, 0.01, soot, x * b, y, f + 0.008);
      for (const x of [-0.08, 0.08]) for (let k = 0; k < 6; k++) B(T, 0.014, 0.06, 0.01, hot, x * b + (k % 2 ? 0.01 : -0.01), 0.66 - k * 0.075, f + 0.012, 0, 0, k % 2 ? 0.25 : -0.25);
      B(T, 0.46 * b, 0.04, 0.32 * b, rope, 0, 0.14, 0); strip(r, T, 0.1 * b, 0.12, f + 0.01, 0.025, [0.14, 0.1], rope, { spring: RIBBON, lx: [-0.8, 0.3], th: 0.012 });
      for (const [x, z, ry] of [[0, 0.14, 0], [0, -0.14, 0], [0.18, 0, 1.4], [-0.18, 0, -1.4]]) strip(r, hips, x * b, 0, z * b, 0.26, [0.36, 0.32, 0.2], M.main, { trim: soot, ry, lx: z > 0 ? [-0.9, 0.1] : [-0.1, 0.9], taper: 1.1 });
      for (const L of [true, false]) { B(fore(r, L), 0.18 * b, 0.16, 0.19 * b, r.m(0x4a3424), 0, -0.22, 0); B(fore(r, L), 0.185 * b, 0.02, 0.195 * b, M.trim, 0, -0.14, 0); }
      emitter(r, T, 0, 0.45, f + 0.03, 'ember', 1.5, 'chest');
    },
    // Storm Vestment: a dark oilskin vestment, copper wire wound round the chest and arms in loose coils, a high
    // collar, a copper clasp
    storm(r, M, T, rune, hips) {
      const { bulk: b } = r.dims, f = 0.15 * b, oil = r.m(dark(M.mainHex, 0.4)), copper = r.m(0xb06a3a);
      B(T, 0.5 * b, 0.46, 0.3 * b, oil, 0, 0.46, 0); B(T, 0.36, 0.16, 0.32, oil, 0, 0.76, -0.02); B(T, 0.38, 0.02, 0.34, M.trim, 0, 0.84, -0.02);
      for (let k = 0; k < 5; k++) { const c = ring(T, 0.26 * b, 0.008, copper, 0, 0.26 + k * 0.1, 0, PI / 2 + (k % 2 ? 0.12 : -0.12), 0, 16); c.scale.y = 0.65; }
      C(T, 0.03, 0.03, 0.015, copper, 0, 0.66, f + 0.01, PI / 2, 0, 0, 8);
      B(T, 0.46 * b, 0.05, 0.32 * b, M.detail, 0, 0.12, 0);
      for (const [x, z, ry] of [[0, 0.14, 0], [0, -0.14, 0]]) strip(r, hips, x * b, 0, z * b, 0.32, [0.34, 0.28], oil, { trim: copper, ry, lx: z > 0 ? [-0.9, 0.1] : [-0.1, 0.9], taper: 1.05 });
      for (const L of [true, false]) { B(fore(r, L), 0.16 * b, 0.26, 0.17 * b, oil, 0, -0.17, 0); for (let k = 0; k < 3; k++) ring(fore(r, L), 0.085 * b, 0.007, copper, 0, -0.08 - k * 0.07, 0, PI / 2, 0, 10); }
      emitter(r, T, 0, 0.5, f + 0.03, 'sparkle', 1, 'chest');
    },
  },
  pants: {
    // Choir Skirts: leather smith's skirts over the legs, iron-shod boots, steam venting at the hem now and then
    choir(r, M) {
      const { bulk: b } = r.dims, leather = r.m(dark(M.mainHex, 0.2)), iron = r.m(0x4a4a50), boot = r.m(0x2a2220);
      for (const L of [true, false]) {
        const lg = leg(r, L), sh = shin(r, L), ft = -r.dims.shin + 0.06;
        B(lg, 0.17 * b, 0.38, 0.18 * b, leather, 0, -0.21, 0); B(lg, 0.175 * b, 0.025, 0.185 * b, M.trim, 0, -0.38, 0);
        B(sh, 0.14 * b, 0.26, 0.15 * b, M.main, 0, -0.18, 0);
        B(sh, 0.17 * b, 0.2, 0.2 * b, boot, 0, ft + 0.04, 0.02); B(sh, 0.18 * b, 0.05, 0.3 * b, iron, 0, ft - 0.06, 0.05); B(sh, 0.17 * b, 0.05, 0.07, iron, 0, ft - 0.03, 0.17);
      }
      emitter(r, leg(r, true), 0, -0.4, 0.05, 'steam', 0.8, 0xd8dcdc); emitter(r, leg(r, false), 0, -0.4, -0.05, 'steam', 0.8, 0xd8dcdc);
    },
    // Copper-Wound Leggings: legs wrapped in dark cloth, copper bands at knee and ankle, plain boots
    storm(r, M) {
      const { bulk: b } = r.dims, wrap = r.m(dark(M.mainHex, 0.3)), copper = r.m(0xb06a3a), boot = r.m(0x2a2422);
      for (const L of [true, false]) {
        const lg = leg(r, L), sh = shin(r, L), ft = -r.dims.shin + 0.06;
        B(lg, 0.15 * b, 0.36, 0.16 * b, M.main, 0, -0.22, 0); for (let i = 0; i < 4; i++) B(lg, 0.155 * b, 0.03, 0.165 * b, wrap, 0, -0.1 - i * 0.08, 0, 0, 0, i % 2 ? 0.2 : -0.2);
        B(sh, 0.14 * b, 0.3, 0.15 * b, M.main, 0, -0.2, 0);
        for (const y of [0.0, -0.34]) C(sh, 0.08 * b, 0.08 * b, 0.035, copper, 0, y, 0, 0, 0, 0, 10);
        B(sh, 0.16 * b, 0.12, 0.26 * b, boot, 0, ft, 0.04);
      }
    },
  },
});
