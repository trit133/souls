// Runes: socketed into a character's skill tree (its eight rune sockets: four on the socket ring, four on the outer ring, skilltree.js) for an effect in every raid.
// Five types: roll (changes the roll; never a cooldown), aura (always round you), summon (a key / a phone button,
// on a cooldown), buff (a key / a button, a set number of times a raid), utility (base stats, an extra revive).
// One rune of each type at a time in a tree; support runes (they strengthen one type) can go in as many sockets as
// you like. Runes are forged at the workbench (hermitage.js) from the stash's materials and kept in the stash, shared
// by every character, never used up; Varek's five unique runes, one of each type, are his reward (main.js).
// The Shattered March: 10 runes (2 a type), 11 supports (2 a type, and Butcher's Mark for maiming: gore.js), Varek's
// 5. Kept tame; the unique ones less so.
//
// In a raid (RuneRuntime): the roll's distance and its embers / Sandevistan afterimages, the aura's ring with its
// slow and burn, the summons (a servo-skull, a scrap hound, Varek's echo) with their own simple AI, the buffs, Second
// Wind. Rune damage goes through each enemy's receive (in a party a guest's hits reach the host as usual); the aura
// and summons ride on the player's snapshot (mp.js) so teammates see them, and the host slows enemies in any
// player's aura.
import * as THREE from 'three';
import { NUM } from './scale.js';
import { owned } from './skilltree.js';
import { buildHumanoid } from './models.js';
import { TYPES } from './enemies.js';
const TYPES_OF = (k) => TYPES[k]; // (the Reaches' summons wear their own kind's looks)

export const RUNE_TYPES = {
  roll: { name: 'Roll', color: '#6ab4ff', hex: 0x6ab4ff, desc: 'Changes your roll. Never on a cooldown.' },
  aura: { name: 'Aura', color: '#ff8a3a', hex: 0xff8a3a, desc: 'Always round you.' },
  summon: { name: 'Summon', color: '#6aff9a', hex: 0x6aff9a, desc: 'Called with the Summon key (or button); on a cooldown.' },
  buff: { name: 'Buff', color: '#ff4a5a', hex: 0xff4a5a, desc: 'Used with the Rune Buff key (or button); a set number of times a raid.' },
  util: { name: 'Utility', color: '#e8c25a', hex: 0xe8c25a, desc: 'Base stats, or a second chance.' },
};
const TYPE_ORDER = ['roll', 'aura', 'summon', 'buff', 'util'];

// glyphs: 7 x 7, '#' lit, carved into each rune's stone
const G = (s) => s.split('/');
export const RUNES = {
  // ---------- roll ----------
  long_stride: { type: 'roll', kind: 'main', name: 'Long Stride', desc: 'Your roll carries you 15% further.', fx: { dist: 0.15 },
    recipe: { scrap_iron: 6, ash_rag: 4, copper_coil: 2 }, glyph: G('.......//#.....#/.#...#./..#.#../...#.../.......') },
  ember_step: { type: 'roll', kind: 'main', name: 'Ember Step', desc: 'Your roll leaves a trail of embers for 2.5 s that burn enemies standing in it.', fx: { ember: 2 },
    recipe: { promethium_residue: 4, spent_casings: 6, copper_coil: 2, servo_motor: 1 }, glyph: G('...#.../..##.../..###../.#####./.#####./..###../.......') },
  // ---------- aura ----------
  chill_halo: { type: 'aura', kind: 'main', name: 'Chill Halo', desc: 'Enemies within 3 m of you move 12% slower.', fx: { r: 3, slow: 0.12 },
    recipe: { cracked_lens: 4, copper_coil: 3, ash_rag: 4, purity_seal: 1 }, glyph: G('...#.../.#.#.#./..###../#######/..###../.#.#.#./...#...') },
  cinder_halo: { type: 'aura', kind: 'main', name: 'Cinder Halo', desc: 'Enemies within 2.5 m of you take a little fire damage every half second.', fx: { r: 2.5, burn: 1.5 },
    recipe: { promethium_residue: 5, scrap_iron: 6, servo_motor: 1 }, glyph: G('.#...#./..#.#../.#####./.#...#./.#...#./.#####./.......') },
  // ---------- summon ----------
  servo_skull: { type: 'summon', kind: 'main', name: 'Servo-Skull', desc: 'Calls a servo-skull that hovers at your shoulder for 20 s, firing needles at the nearest enemy. 45 s cooldown.', fx: { pet: 'skull', dur: 20, cd: 45 },
    recipe: { servo_motor: 2, cracked_lens: 3, scrap_iron: 6, augury_shard: 1 }, glyph: G('.#####./#######/##.#.##/#######/.#####./.#.#.#./.......') },
  scrap_hound: { type: 'summon', kind: 'main', name: 'Scrap Hound', desc: 'Calls a hound of scrap iron that runs down and bites the nearest enemy for 20 s. 45 s cooldown.', fx: { pet: 'hound', dur: 20, cd: 45 },
    recipe: { scrap_iron: 10, servo_motor: 2, copper_coil: 3 }, glyph: G('.......//##...../.######/.######/.#.#.#./.#.#.#./.......') },
  // ---------- buff ----------
  litany_fury: { type: 'buff', kind: 'main', name: 'Litany of Fury', desc: 'For 12 s you deal 15% more damage. Once a raid.', fx: { buff: 'fury', dur: 12 },
    recipe: { ash_rag: 6, purity_seal: 2, spent_casings: 4 }, glyph: G('...#.../..###../...#.../.#.#.#./..###../...#.../...#...') },
  iron_litany: { type: 'buff', kind: 'main', name: 'Iron Litany', desc: 'For 12 s you take 20% less damage. Once a raid.', fx: { buff: 'iron', dur: 12 },
    recipe: { scrap_iron: 8, purity_seal: 2, copper_coil: 2 }, glyph: G('#######/#.....#/#.###.#/#.#.#.#/#.###.#/.#...#./..###..') },
  // ---------- utility ----------
  hearth_rune: { type: 'util', kind: 'main', name: 'Hearth Rune', desc: '+150 health.', fx: { hp: 150 },
    recipe: { ash_rag: 8, promethium_residue: 3, copper_coil: 2 }, glyph: G('.......//.##.##./#######/#######/.#####./..###../...#...') },
  second_wind: { type: 'util', kind: 'main', name: 'Second Wind', desc: 'Once a raid, when you would fall, you rise again with 30% health instead. Works in a party too.', fx: { winds: 1 },
    recipe: { purity_seal: 2, augury_shard: 1, cracked_lens: 3, ash_rag: 4 }, glyph: G('...#.../..#.#../.#...#./...#.../..#.#../.#...#./.......') },

  // ---------- supports: each strengthens its type; stack in as many sockets as you have ----------
  far_step: { type: 'roll', kind: 'support', name: 'Far Step', desc: 'Support · Roll: +8% roll distance.', fx: { dist: 0.08 },
    recipe: { scrap_iron: 4, ash_rag: 3 }, glyph: G('.......//...#.../....#../#######/....#../...#.../.......') },
  kindling: { type: 'roll', kind: 'support', name: 'Kindling', desc: 'Support · Roll: your roll rune\'s effect is 50% stronger (more distance, hotter embers, a longer Sandevistan).', fx: { rollPow: 0.5 },
    recipe: { promethium_residue: 3, spent_casings: 4, purity_seal: 1 }, glyph: G('...#.../...#.../..###../..###../.##.##./.#...#./.......') },
  wide_ward: { type: 'aura', kind: 'support', name: 'Wide Ward', desc: 'Support · Aura: +20% aura radius.', fx: { auraR: 0.2 },
    recipe: { cracked_lens: 2, copper_coil: 2, scrap_iron: 3 }, glyph: G('.......//.#...#./#.....#/#..#..#/#.....#/.#...#./.......') },
  fervent_ward: { type: 'aura', kind: 'support', name: 'Fervent Ward', desc: 'Support · Aura: your aura\'s slow and burn are 30% stronger.', fx: { auraPow: 0.3 },
    recipe: { copper_coil: 3, promethium_residue: 2, servo_motor: 1 }, glyph: G('...#.../..###../.#####./..###../...#.../..#.#../.#...#.') },
  pack_call: { type: 'summon', kind: 'support', name: 'Pack Call', desc: 'Support · Summon: one more of whatever you summon.', fx: { pets: 1 },
    recipe: { servo_motor: 2, scrap_iron: 6, augury_shard: 1 }, glyph: G('.......//##.##../##.##../.......//.##.##./.##.##.') },
  short_leash: { type: 'summon', kind: 'support', name: 'Short Leash', desc: 'Support · Summon: summon cooldown 15% shorter.', fx: { petCd: 0.15 },
    recipe: { copper_coil: 3, spent_casings: 4 }, glyph: G('..###../.#...#./#..#..#/#..##.#/#.....#/.#...#./..###..') },
  long_litany: { type: 'buff', kind: 'support', name: 'Long Litany', desc: 'Support · Buff: your rune buff lasts 4 s longer.', fx: { buffDur: 4 },
    recipe: { ash_rag: 4, spent_casings: 3, copper_coil: 1 }, glyph: G('#######/.#...#./..#.#../...#.../..#.#../.#...#./#######') },
  second_litany: { type: 'buff', kind: 'support', name: 'Second Litany', desc: 'Support · Buff: your rune buff can be used once more a raid.', fx: { buffUses: 1 },
    recipe: { purity_seal: 2, augury_shard: 1 }, glyph: G('.......//.#..#../.#..#../.#..#../.#..#../.......') },
  iron_blood: { type: 'util', kind: 'support', name: 'Iron Blood', desc: 'Support · Utility: +100 health.', fx: { hp: 100 },
    recipe: { scrap_iron: 5, ash_rag: 3 }, glyph: G('...#.../..###../.#####./.#####./..###../.......//') },
  butchers_mark: { type: 'util', kind: 'support', name: "Butcher's Mark", desc: 'Support · Utility: the last blow of a slashing combo is 40% more likely to take a limb off (or a head, where the combo can).', fx: { maim: 0.4 },
    recipe: { scrap_iron: 8, spent_casings: 6, purity_seal: 2, augury_shard: 1 }, glyph: G('......./.####../.#####./.####../...#.../...#.../..###..') },
  deep_breath: { type: 'util', kind: 'support', name: 'Deep Breath', desc: 'Support · Utility: +8 stamina.', fx: { st: 8 },
    recipe: { copper_coil: 2, spent_casings: 4 }, glyph: G('.......//.#...#./#.#.#.#/#..#..#/#.....#/.#####.') },

  // ---------- Varek's five: one of each type, his reward ----------
  sandevistan: { type: 'roll', kind: 'unique', name: 'Sandevistan', desc: 'Your roll becomes a burst of impossible speed: it goes 60% further, the world nearly stops around you (on your own), and you leave a chain of afterimages in your chest glow\'s colour.', fx: { dist: 0.6, sande: true },
    glyph: G('#...#../.#...#./..#...#/...#.../..#...#/.#...#./#...#..') },
  varek_halo: { type: 'aura', kind: 'unique', name: 'Varek\'s Halo', desc: 'A ring of slow-burning embers like his blade: enemies within 3.5 m move 18% slower and burn.', fx: { r: 3.5, slow: 0.18, burn: 2.2 },
    glyph: G('.#.#.#./#.....#/..###../#.#.#.#/..###../#.....#/.#.#.#.') },
  sentinel_echo: { type: 'summon', kind: 'unique', name: 'Sentinel Echo', desc: 'Calls a burning echo of Archon Varek that fights beside you for 15 s, cleaving everything in front of it. 60 s cooldown.', fx: { pet: 'echo', dur: 15, cd: 60 },
    glyph: G('.#...#./.#####./##.#.##/.#####./..#.#../.#####./#.....#') },
  last_stand: { type: 'buff', kind: 'unique', name: 'Last Stand of the Sentinel', desc: 'For 10 s nothing can take you below 1 health and you hit 25% harder. Once a raid.', fx: { buff: 'stand', dur: 10 },
    glyph: G('...#.../.#####./...#.../...#.../.#.#.#./.#.#.#./#######') },
  archon_mantle: { type: 'util', kind: 'unique', name: 'Archon\'s Mantle', desc: '+300 health, and once a raid you rise again with 30% health when you would fall.', fx: { hp: 300, winds: 1 },
    glyph: G('#.#.#.#/#######/.#####./.##.##./.#####./.#####./#######') },
};
// ---------- the Sunless Deep (region 2, 2026-11-26): 10 runes, 10 supports and the Kilnfather's 5, a step up from
// the March's, forged from the Deep's materials ----------
Object.assign(RUNES, {
  shard_step: { type: 'roll', kind: 'main', region: 'r2', name: 'Shard Step', desc: 'Your roll leaves a trail of seer-glass shards for 2.5 s that cut enemies standing in it (bleed).', fx: { ember: 2.6, trailEl: 'bleed', trailHex: 0xb090ff },
    recipe: { raw_seerglass: 4, ore_chunk: 6, pit_timber: 3 }, glyph: G('...#.../..#.#../.#...#./..#.#../...#.../..#.#../.#...#.') },
  lantern_step: { type: 'roll', kind: 'main', region: 'r2', name: 'Lantern Step', desc: 'Each roll heals you for 3% of your health, in a flash of lamplight.', fx: { heal: 0.03 },
    recipe: { lamp_oil: 6, glowcap: 3, ore_chunk: 4 }, glyph: G('..###../.#...#./.#.#.#./.#...#./..###../...#.../..###..') },
  spore_halo: { type: 'aura', kind: 'main', region: 'r2', name: 'Spore Halo', desc: 'Spores drift round you: enemies within 2.8 m take poison damage every half second.', fx: { r: 2.8, burn: 1.8, el: 'poison', hex: 0x3ad8c8 },
    recipe: { glowcap: 5, lamp_oil: 4, rivet_spool: 2 }, glyph: G('.#...#./..#.#../#..#..#/.#.#.#./#..#..#/..#.#../.#...#.') },
  glass_halo: { type: 'aura', kind: 'main', region: 'r2', name: 'Glass Halo', desc: 'A ring of turning shards: enemies within 3.2 m move 15% slower and bleed.', fx: { r: 3.2, slow: 0.15, burn: 1.0, el: 'bleed', hex: 0xb090ff },
    recipe: { raw_seerglass: 4, prism_lens: 1, pit_timber: 4 }, glyph: G('...#.../.#.#.#./#.....#/.#.#.#./#.....#/.#.#.#./...#...') },
  lantern_wisp: { type: 'summon', kind: 'main', region: 'r2', name: 'Lantern Wisp', desc: 'Calls a burning wisp that circles you for 22 s, throwing fire at the nearest enemy. 45 s cooldown.', fx: { pet: 'wisp', dur: 22, cd: 45 },
    recipe: { lamp_oil: 6, glowcap: 3, prism_lens: 1 }, glyph: G('...#.../..###../.#####./.#####./..###../.......//') },
  burrow_grub: { type: 'summon', kind: 'main', region: 'r2', name: 'Tame Grub', desc: 'Calls a burrow grub that chases down and bites the nearest enemy for 20 s, its bite poisoning. 40 s cooldown.', fx: { pet: 'grub', dur: 20, cd: 40 },
    recipe: { ore_chunk: 8, glowcap: 3, borer_tooth: 1 }, glyph: G('.......//.#####./#######/#.#.#.#/#######/.#####./.......') },
  kiln_litany: { type: 'buff', kind: 'main', region: 'r2', name: 'Kiln Litany', desc: 'For 12 s you deal 12% more damage and take 10% less. Once a raid.', fx: { buff: 'kiln', dur: 12 },
    recipe: { lamp_oil: 5, rivet_spool: 3, ore_chunk: 4 }, glyph: G('#.#.#.#/#######/.#####./..###../.#####./#######/.......') },
  quickening: { type: 'buff', kind: 'main', region: 'r2', name: 'Quickening', desc: 'For 10 s you attack 25% faster and move 15% faster. Once a raid.', fx: { buff: 'swift', dur: 10 },
    recipe: { rivet_spool: 4, raw_seerglass: 3, pit_timber: 3 }, glyph: G('#...#../.#...#./..#...#/...#.../..#...#/.#...#./#...#..') },
  ore_heart: { type: 'util', kind: 'main', region: 'r2', name: 'Ore Heart', desc: '+220 health.', fx: { hp: 220 },
    recipe: { ore_chunk: 10, pit_timber: 4, rivet_spool: 2 }, glyph: G('.......//.##.##./#######/###.###/.#####./..###../...#...') },
  deep_lungs: { type: 'util', kind: 'main', region: 'r2', name: 'Deep Lungs', desc: '+18 stamina.', fx: { st: 18 },
    recipe: { glowcap: 4, lamp_oil: 4, ore_chunk: 4 }, glyph: G('.......//.#...#./##.#.##/##.#.##/##...##/.##.##./.......') },
  glass_soles: { type: 'roll', kind: 'support', region: 'r2', name: 'Glass Soles', desc: 'Support · Roll: +12% roll distance.', fx: { dist: 0.12 },
    recipe: { raw_seerglass: 2, ore_chunk: 3 }, glyph: G('.......//...#.../..#.#../.#...#./#######/.......//') },
  bright_wick: { type: 'roll', kind: 'support', region: 'r2', name: 'Bright Wick', desc: 'Support · Roll: your roll rune\'s effect is 60% stronger.', fx: { rollPow: 0.6 },
    recipe: { lamp_oil: 4, glowcap: 2 }, glyph: G('...#.../..###../...#.../...#.../..###../.#####./.......') },
  deep_reach: { type: 'aura', kind: 'support', region: 'r2', name: 'Deep Reach', desc: 'Support · Aura: +30% aura radius.', fx: { auraR: 0.3 },
    recipe: { pit_timber: 4, raw_seerglass: 2 }, glyph: G('#.....#/.#...#./..#.#../...#.../..#.#../.#...#./#.....#') },
  caustic: { type: 'aura', kind: 'support', region: 'r2', name: 'Caustic', desc: 'Support · Aura: your aura\'s slow and damage are 40% stronger.', fx: { auraPow: 0.4 },
    recipe: { glowcap: 3, rivet_spool: 2 }, glyph: G('..###../.#...#./#.#.#.#/#..#..#/#.#.#.#/.#...#./..###..') },
  brood: { type: 'summon', kind: 'support', region: 'r2', name: 'Brood', desc: 'Support · Summon: one more of whatever you summon.', fx: { pets: 1 },
    recipe: { glowcap: 3, ore_chunk: 5, borer_tooth: 1 }, glyph: G('.......//.#.#.#./#######/.#.#.#./#######/.#.#.#./.......') },
  quick_whistle: { type: 'summon', kind: 'support', region: 'r2', name: 'Quick Whistle', desc: 'Support · Summon: summon cooldown 20% shorter.', fx: { petCd: 0.2 },
    recipe: { rivet_spool: 3, pit_timber: 3 }, glyph: G('...#.../..###../...#.../.#.#.#./...#.../..###../...#...') },
  slow_burn: { type: 'buff', kind: 'support', region: 'r2', name: 'Slow Burn', desc: 'Support · Buff: your rune buff lasts 5 s longer.', fx: { buffDur: 5 },
    recipe: { lamp_oil: 4, ore_chunk: 3 }, glyph: G('#######/#.....#/#.###.#/#.#.#.#/#.###.#/#.....#/#######') },
  spare_litany: { type: 'buff', kind: 'support', region: 'r2', name: 'Spare Litany', desc: 'Support · Buff: your rune buff can be used once more a raid.', fx: { buffUses: 1 },
    recipe: { prism_lens: 1, raw_seerglass: 3 }, glyph: G('.......//.#...#./.##.##./.#.#.#./.#...#./.......//') },
  seer_blood: { type: 'util', kind: 'support', region: 'r2', name: 'Seer Blood', desc: 'Support · Utility: +160 health.', fx: { hp: 160 },
    recipe: { raw_seerglass: 3, ore_chunk: 4 }, glyph: G('...#.../..###../.#####./.##.##./..###../...#.../.......') },
  iron_lungs: { type: 'util', kind: 'support', region: 'r2', name: 'Iron Lungs', desc: 'Support · Utility: +12 stamina.', fx: { st: 12 },
    recipe: { rivet_spool: 2, pit_timber: 4 }, glyph: G('.......//##...##/#.#.#.#/#..#..#/#.#.#.#/##...##/.......') },
  // the Kilnfather's five: one of each type, his reward
  kilnwalk: { type: 'roll', kind: 'unique', region: 'r2', name: 'Kilnwalk', desc: 'Your roll goes 40% further and leaves molten glass behind you that burns hard for 2.5 s, in your chest glow\'s colour.', fx: { dist: 0.4, ember: 4, trailEl: 'fire', trailGlow: true },
    glyph: G('#.#.#.#/.#####./##...##/.#.#.#./##...##/.#####./#.#.#.#') },
  kiln_halo: { type: 'aura', kind: 'unique', region: 'r2', name: 'Halo of the Kiln', desc: 'The Crucible\'s heat round you: enemies within 4 m move 20% slower and burn hard.', fx: { r: 4, slow: 0.2, burn: 3, el: 'fire', hex: 0xff6a1a },
    glyph: G('.#####./#.....#/#.###.#/#.#.#.#/#.###.#/#.....#/.#####.') },
  glass_golem: { type: 'summon', kind: 'unique', region: 'r2', name: 'Glass Golem', desc: 'Calls a golem of molten glass that fights beside you for 18 s, cleaving everything in front of it. 55 s cooldown.', fx: { pet: 'golem', dur: 18, cd: 55 },
    glyph: G('..###../.#####./#.#.#.#/#######/.#.#.#./.#...#./##...##') },
  molten_heart: { type: 'buff', kind: 'unique', region: 'r2', name: 'Molten Heart', desc: 'For 12 s you hit 20% harder, attack 15% faster and take 15% less. Once a raid.', fx: { buff: 'molten', dur: 12 },
    glyph: G('.##.##./#######/#######/.#####./..###../...#.../.......') },
  first_glass: { type: 'util', kind: 'unique', region: 'r2', name: 'The First Glass', desc: '+400 health and +10 stamina, and once a raid you rise again with 30% health when you would fall.', fx: { hp: 400, st: 10, winds: 1 },
    glyph: G('...#.../..###../.#.#.#./#######/.#.#.#./..###../...#...') },
});
// ---------- the Forge Reaches (region 3, 2026-12-07): 10 runes, 10 supports and Saint Ferrum's 5, forged from the
// Reaches' materials. Kept tame, as the design has them (docs/region3-design.md 10) ----------
Object.assign(RUNES, {
  snow_step: { type: 'roll', kind: 'main', region: 'r3', name: 'Snow-Step', desc: 'Your roll leaves a trail of frost for 3 s: enemies on it move 10% slower, and the cold builds on them.', fx: { ember: 0.6, trailEl: 'frost', trailHex: 0xc8e8ff, trailT: 3, trailSlow: 0.1 },
    recipe: { frozen_coal: 6, trench_scrap: 4, bale_wire: 2 }, glyph: G('...#.../.#.#.#./..###../#######/..###../.#.#.#./...#...') },
  anvil_roll: { type: 'roll', kind: 'main', region: 'r3', name: 'Anvil-Roll', desc: 'Your roll ends in a small shockwave (0.5 m round you) that hurts a little and breaks a weak enemy\'s guard.', fx: { quake: { r: 0.5, dmg: 6, poise: 30 } },
    recipe: { hull_plate: 3, trench_scrap: 6, slag_bolt: 2 }, glyph: G('.......//.#####./..###../...#.../.#####./#######/.......') },
  furnace_aura: { type: 'aura', kind: 'main', region: 'r3', name: 'Furnace-Aura', desc: 'A furnace\'s warmth round you: enemies within 3 m take 2 fire damage a second.', fx: { r: 3, burn: 1, el: 'fire', hex: 0xff7a2a },
    recipe: { frozen_coal: 5, slag_bolt: 3, trench_scrap: 4 }, glyph: G('...#.../..#.#../.#.#.#./.#.#.#./.#####./#.....#/#######') },
  blizzard_aura: { type: 'aura', kind: 'main', region: 'r3', name: 'Blizzard-Aura', desc: 'A cold wind round you: enemies within 3 m move 8% slower.', fx: { r: 3, slow: 0.08, hex: 0xc8e8ff },
    recipe: { frozen_coal: 4, bale_wire: 4, hull_plate: 2 }, glyph: G('#.....#/.#.#.#./..###../.##.##./..###../.#.#.#./#.....#') },
  conscript_wave: { type: 'summon', kind: 'main', region: 'r3', name: 'Conscript-Wave', desc: 'Calls two Frostbitten Conscripts to your side for 10 s: they charge the nearest enemy and cut at it. 30 s cooldown.', fx: { pet: 'conscript', dur: 10, cd: 30, n: 2 },
    recipe: { trench_scrap: 8, bale_wire: 3, chain_link: 2 }, glyph: G('.#...#./###.###/.#...#./.#...#./##...##/.#...#./.#...#.') },
  choir_summon: { type: 'summon', kind: 'main', region: 'r3', name: 'Choir-Summon', desc: 'Calls a Forge-Choir Acolyte to fight beside you for 15 s, swinging its hammer-pike. 45 s cooldown.', fx: { pet: 'acolyte', dur: 15, cd: 45 },
    recipe: { slag_bolt: 4, chain_link: 3, frozen_coal: 3 }, glyph: G('...#.../..###../...#.../.#####./...#.../..#.#../.#...#.') },
  rally_cry: { type: 'buff', kind: 'main', region: 'r3', name: 'Rally Cry', desc: 'For 8 s you deal 20% more damage. Three times a raid.', fx: { buff: 'rally', dur: 8, uses: 3 },
    recipe: { trench_scrap: 6, bale_wire: 3, slag_bolt: 2 }, glyph: G('..#.#../.#####./..#.#../.#####./..#.#../...#.../...#...') },
  forge_surge: { type: 'buff', kind: 'main', region: 'r3', name: 'Forge Surge', desc: 'For 6 s you attack 25% faster. Three times a raid.', fx: { buff: 'surge', dur: 6, uses: 3 },
    recipe: { frozen_coal: 5, slag_bolt: 3, chain_link: 2 }, glyph: G('...##../..##.../.##..../#######/....##./...##../..##...') },
  vigil_endurance: { type: 'util', kind: 'main', region: 'r3', name: 'Vigil\'s Endurance', desc: '+50 health.', fx: { hp: 50 },
    recipe: { hull_plate: 3, trench_scrap: 4 }, glyph: G('.......//.##.##./#######/.#####./..###../...#.../.......') },
  siege_stamina: { type: 'util', kind: 'main', region: 'r3', name: 'Siege-Stamina', desc: '+15 stamina.', fx: { st: 15 },
    recipe: { frozen_coal: 4, bale_wire: 3 }, glyph: G('.......//#.#.#.#/#.#.#.#/#######/.#####./..###..') },
  // (supports: each strengthens its type)
  packed_snow: { type: 'roll', kind: 'support', region: 'r3', name: 'Packed Snow', desc: 'Support · Roll: +0.5 m roll distance.', fx: { dist: 0.1 },
    recipe: { frozen_coal: 3, trench_scrap: 3 }, glyph: G('.......//.#.#.#./#######/.#.#.#./.......//') },
  hobnails: { type: 'roll', kind: 'support', region: 'r3', name: 'Hobnails', desc: 'Support · Roll: whatever your roll leaves behind (a trail, a shockwave) lasts or reaches 30% more.', fx: { rollPow: 0.3 },
    recipe: { slag_bolt: 2, trench_scrap: 4 }, glyph: G('.......//#.#.#.#/.......//#.#.#.#/.......//') },
  brazier_coals: { type: 'aura', kind: 'support', region: 'r3', name: 'Brazier Coals', desc: 'Support · Aura: +1 m radius.', fx: { auraRm: 1 },
    recipe: { frozen_coal: 4, slag_bolt: 2 }, glyph: G('.......//..###../.#####./#######/.#####./.......') },
  bitter_wind: { type: 'aura', kind: 'support', region: 'r3', name: 'Bitter Wind', desc: 'Support · Aura: +4% slow and +1 burn a second.', fx: { auraSlow: 0.04, auraBurn: 0.5 },
    recipe: { bale_wire: 3, frozen_coal: 3 }, glyph: G('.......//####.../..#####/####.../..#####/.......') },
  muster_roll: { type: 'summon', kind: 'support', region: 'r3', name: 'Muster Roll', desc: 'Support · Summon: summons last 4 s longer.', fx: { petDur: 4 },
    recipe: { trench_scrap: 4, chain_link: 2 }, glyph: G('#######/#.....#/#.###.#/#.....#/#.###.#/#.....#/#######') },
  drill_sergeant: { type: 'summon', kind: 'support', region: 'r3', name: 'Drill Sergeant', desc: 'Support · Summon: 8 s off the summon\'s cooldown.', fx: { petCdS: 8 },
    recipe: { bale_wire: 3, slag_bolt: 2 }, glyph: G('..###../...#.../#######/...#.../..#.#../.#...#./.......') },
  spare_rations: { type: 'buff', kind: 'support', region: 'r3', name: 'Spare Rations', desc: 'Support · Buff: your rune buff can be used once more a raid.', fx: { buffUses: 1 },
    recipe: { frozen_coal: 3, hull_plate: 2 }, glyph: G('.......//.#####./.#.#.#./.#####./.#.#.#./.#####.') },
  long_watch: { type: 'buff', kind: 'support', region: 'r3', name: 'Long Watch', desc: 'Support · Buff: your rune buff lasts 2 s longer.', fx: { buffDur: 2 },
    recipe: { trench_scrap: 3, frozen_coal: 3 }, glyph: G('..###../.#...#./#..#..#/#..##.#/#.....#/.#...#./..###..') },
  greatcoat: { type: 'util', kind: 'support', region: 'r3', name: 'Greatcoat', desc: 'Support · Utility: +40 health.', fx: { hp: 40 },
    recipe: { bale_wire: 3, trench_scrap: 3 }, glyph: G('..###../.#####./#.###.#/#.###.#/..###../..#.#../..#.#..') },
  hot_tea: { type: 'util', kind: 'support', region: 'r3', name: 'Hot Tea', desc: 'Support · Utility: +8 stamina and +8 mana.', fx: { st: 8, mana: 8 },
    recipe: { frozen_coal: 3, slag_bolt: 1 }, glyph: G('..#.#../...#.../.#####./.#...##/.#...##/.#####./.......') },
  // Saint Ferrum's five: one of each type, his reward
  ferrum_step: { type: 'roll', kind: 'unique', region: 'r3', name: 'Ferrum\'s Step', desc: 'Your roll leaves a trail of furnace-light for 5 s that burns enemies on it hard, in your chest glow\'s colour.', fx: { ember: 2.5, trailEl: 'fire', trailGlow: true, trailT: 5 },
    glyph: G('#.....#/.#...#./..#.#../...#.../..#.#../.#...#./#######') },
  anvil_presence: { type: 'aura', kind: 'unique', region: 'r3', name: 'Anvil\'s Presence', desc: 'The weight of the Anvil round you: enemies within 5 m move 15% slower and take 5 fire damage a second.', fx: { r: 5, slow: 0.15, burn: 2.5, el: 'fire', hex: 0xff6a1a },
    glyph: G('.......//#######/.#####./...#.../.#####./#######/.......') },
  saints_champion: { type: 'summon', kind: 'unique', region: 'r3', name: 'Saint\'s Champion', desc: 'Calls Saint Ferrum\'s echo for 20 s: every 4 s he strikes the anvil and a ring of fire breaks out 3 m round him. 90 s cooldown.', fx: { pet: 'ferrum', dur: 20, cd: 90 },
    glyph: G('.#.#.#./#.....#/..###../.#####./..###../.#.#.#./#######') },
  ferrum_blessing: { type: 'buff', kind: 'unique', region: 'r3', name: 'Ferrum\'s Blessing', desc: 'For 12 s you deal 40% more damage. Twice a raid.', fx: { buff: 'blessing', dur: 12, uses: 2 },
    glyph: G('...#.../.#.#.#./..###../#######/..###../.#.#.#./...#...') },
  anvil_revive: { type: 'util', kind: 'unique', region: 'r3', name: 'Anvil\'s Revive', desc: 'Once a raid, when you would fall, you rise again with 30% health instead.', fx: { winds: 1 },
    glyph: G('...#.../..###../...#.../.#####./.#####./.#####./#######') },
});
export const FERRUM_RUNES = ['ferrum_step', 'anvil_presence', 'saints_champion', 'ferrum_blessing', 'anvil_revive'];
export const VAREK_RUNES = ['sandevistan', 'varek_halo', 'sentinel_echo', 'last_stand', 'archon_mantle'];
export const KILN_RUNES = ['kilnwalk', 'kiln_halo', 'glass_golem', 'molten_heart', 'first_glass'];
// a rune buff's effect: damage dealt, attack speed and move speed multiplied, damage taken multiplied (take)
export const BUFF_FX = { fury: { dmg: 1.15 }, iron: { take: 0.8 }, stand: { dmg: 1.25 }, kiln: { dmg: 1.12, take: 0.9 }, swift: { aspd: 1.25, move: 1.15 }, molten: { dmg: 1.2, aspd: 1.15, take: 0.85 }, rally: { dmg: 1.2 }, surge: { aspd: 1.25 }, blessing: { dmg: 1.4 } };
const BUFF_RGB = { fury: [1, 0.3, 0.2], iron: [0.6, 0.7, 0.9], stand: [1, 0.85, 0.3], kiln: [1, 0.55, 0.15], swift: [0.6, 0.9, 1], molten: [1, 0.45, 0.1], rally: [1, 0.4, 0.3], surge: [1, 0.75, 0.3], blessing: [1, 0.85, 0.45] };
export const RUNE_ORDER = Object.keys(RUNES).sort((a, b) => TYPE_ORDER.indexOf(RUNES[a].type) - TYPE_ORDER.indexOf(RUNES[b].type) || ['main', 'support', 'unique'].indexOf(RUNES[a].kind) - ['main', 'support', 'unique'].indexOf(RUNES[b].kind));
export const kindLabel = (R) => `${RUNE_TYPES[R.type].name}${R.kind === 'support' ? ' support' : R.kind === 'unique' ? ' · unique' : ''} rune`;

// ---------- the icon: a stone tablet rimmed in its type's colour, its glyph lit; Varek's in gold ----------
const iconCache = new Map();
export function runeCanvas(id) {
  if (iconCache.has(id)) return iconCache.get(id);
  const R = RUNES[id], cv = document.createElement('canvas'); cv.width = cv.height = 16;
  const c = cv.getContext('2d'), T = RUNE_TYPES[R.type], uniq = R.kind === 'unique', sup = R.kind === 'support';
  const px = (x, y, col) => { c.fillStyle = col; c.fillRect(x, y, 1, 1); };
  const rim = uniq ? '#ffd36a' : T.color, stone = uniq ? '#3a2a40' : sup ? '#2e2a28' : '#3a3632', stone2 = uniq ? '#4a3654' : sup ? '#3a3632' : '#4a4540';
  for (let y = 1; y < 15; y++) for (let x = 2; x < 14; x++) {
    const corner = (y === 1 || y === 14) && (x === 2 || x === 13);
    if (corner) continue;
    const edge = y === 1 || y === 14 || x === 2 || x === 13 || ((y === 2 || y === 13) && (x === 3 || x === 12));
    px(x, y, edge ? '#140e0a' : (x + y) % 5 === 0 ? stone2 : stone);
  }
  for (let x = 3; x < 13; x++) { px(x, 2, rim); px(x, 13, rim); } for (let y = 3; y < 13; y++) { px(3, y, rim); px(12, y, rim); }
  if (sup) for (let y = 3; y < 13; y += 2) { px(3, y, stone); px(12, y, stone); } // (a support: a broken rim)
  const lit = uniq ? '#fff4c8' : T.color;
  R.glyph.forEach((row, gy) => [...row].forEach((ch, gx) => { if (ch === '#') px(4 + gx, 4 + gy, lit); }));
  iconCache.set(id, cv);
  return cv;
}
export function runeIconEl(id, px = 3) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 16; cv.className = 'item-ic';
  cv.getContext('2d').drawImage(runeCanvas(id), 0, 0); cv.style.width = cv.style.height = 16 * px + 'px';
  return cv;
}

// ---------- the account: runes owned (d.runes), what's in each character's sockets (d.runeSlots[kind][node]) ----------
export const ownsRune = (d, id) => !!d?.runes?.[id];
export function grantRune(d, id) { (d.runes ||= {})[id] = 1; }
export const socketed = (d, kind) => d?.runeSlots?.[kind] || {};
// can this rune go in this socket? one of each type per tree (a support can go in as many as you like)
export function socketCheck(d, kind, node, id) {
  if (!id) return { ok: true };
  if (!ownsRune(d, id)) return { ok: false, why: 'Not forged yet' };
  const R = RUNES[id];
  if (R.kind === 'support') return { ok: true };
  for (const [n, other] of Object.entries(socketed(d, kind))) if (n !== node && RUNES[other] && RUNES[other].kind !== 'support' && RUNES[other].type === R.type) return { ok: false, why: `Already a ${RUNE_TYPES[R.type].name.toLowerCase()} rune in this tree (${RUNES[other].name})` };
  return { ok: true };
}
export function setSocket(d, kind, node, id) {
  if (!socketCheck(d, kind, node, id).ok) return false;
  const S = ((d.runeSlots ||= {})[kind] ||= {});
  if (id) S[node] = id; else delete S[node];
  return true;
}

// ---------- what a character's socketed runes add up to (only sockets in nodes they own count) ----------
export function runeLoadout(d, kind) {
  const L = { roll: { dist: 1, ember: 0, sande: false }, aura: null, summon: null, buff: null, util: { hp: 0, st: 0, mana: 0, winds: 0, maim: 0 }, ids: [] };
  if (!d) return L;
  const have = owned(d, kind), list = Object.entries(socketed(d, kind)).filter(([n, id]) => have.has(n) && RUNES[id] && ownsRune(d, id)).map(([, id]) => id);
  return loadoutOf(list);
}
// what a set of socketed runes adds up to (also used by the tests: scripts/deep-runes.mjs)
export function loadoutOf(list) {
  const L = { roll: { dist: 1, ember: 0, sande: false }, aura: null, summon: null, buff: null, util: { hp: 0, st: 0, mana: 0, winds: 0, maim: 0 }, ids: [] };
  L.ids = list;
  const sup = { dist: 0, rollPow: 0, auraR: 0, auraPow: 0, pets: 0, petCd: 0, buffDur: 0, buffUses: 0, auraRm: 0, auraSlow: 0, auraBurn: 0, petDur: 0, petCdS: 0 };
  let roll = null;
  for (const id of list) {
    const R = RUNES[id], f = R.fx;
    if (R.kind === 'support') { for (const k in sup) sup[k] += f[k] || 0; L.util.hp += f.hp || 0; L.util.st += f.st || 0; L.util.mana += f.mana || 0; L.util.maim += f.maim || 0; continue; }
    if (R.type === 'roll') roll = R;
    else if (R.type === 'aura') L.aura = { id, r: f.r, slow: f.slow || 0, burn: f.burn || 0, el: f.el || 'fire', hex: f.hex ?? (R.kind === 'unique' ? 0xff5a2a : f.slow && !f.burn ? 0x6ab4ff : 0xff8a3a) };
    else if (R.type === 'summon') L.summon = { id, pet: f.pet, dur: f.dur, cd: f.cd, n: f.n || 1 };
    else if (R.type === 'buff') L.buff = { id, buff: f.buff, dur: f.dur, uses: f.uses || 1 };
    else { L.util.hp += f.hp || 0; L.util.winds += f.winds || 0; L.util.st += f.st || 0; L.util.mana += f.mana || 0; }
  }
  const pow = 1 + sup.rollPow;
  L.roll.dist = 1 + ((roll?.fx.dist || 0) * pow) + sup.dist;
  if (roll?.fx.ember) { L.roll.ember = roll.fx.ember * pow; L.roll.trailEl = roll.fx.trailEl || 'fire'; L.roll.trailHex = roll.fx.trailHex ?? null; L.roll.trailGlow = !!roll.fx.trailGlow; L.roll.trailT = (roll.fx.trailT || 2.5) * (roll.fx.trailT ? pow : 1); L.roll.trailSlow = roll.fx.trailSlow || 0; }
  if (roll?.fx.quake) L.roll.quake = { r: roll.fx.quake.r * pow, dmg: roll.fx.quake.dmg, poise: roll.fx.quake.poise }; // (Anvil-Roll: a shockwave where the roll ends)
  if (roll?.fx.heal) L.roll.heal = roll.fx.heal * pow;
  if (roll?.fx.sande) { L.roll.sande = true; L.roll.sandeT = 0.9 * pow; }
  if (L.aura) { L.aura.r = L.aura.r * (1 + sup.auraR) + sup.auraRm; L.aura.slow = (L.aura.slow + sup.auraSlow) * (1 + sup.auraPow); L.aura.burn = (L.aura.burn + sup.auraBurn) * (1 + sup.auraPow); }
  if (L.summon) { L.summon.n += sup.pets; L.summon.dur += sup.petDur; L.summon.cd = Math.max(5, L.summon.cd * Math.max(0.4, 1 - sup.petCd) - sup.petCdS); }
  if (L.buff) { L.buff.dur += sup.buffDur; L.buff.uses += sup.buffUses; }
  return L;
}

// ---------- in a raid ----------
const V = new THREE.Vector3();
const glow = (hex, o = 0.6) => new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
function box(g, w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; }
const L = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });

// the creatures summons call up (also drawn for teammates from the snapshot)
function petModel(pet) {
  const g = new THREE.Group(), parts = {};
  if (pet === 'skull') {
    const s = new THREE.Group(); s.position.y = 1.7; g.add(s); parts.body = s;
    box(s, 0.24, 0.22, 0.24, L(0xd8ccb0), 0, 0, 0); box(s, 0.2, 0.06, 0.12, L(0xb8ac90), 0, -0.13, 0.04);
    box(s, 0.07, 0.05, 0.02, new THREE.MeshBasicMaterial({ color: 0xff3a1a }), -0.05, 0.02, 0.13); box(s, 0.05, 0.05, 0.02, L(0x111111), 0.05, 0.02, 0.13);
    box(s, 0.02, 0.18, 0.02, L(0x3a3a40), 0.08, 0.18, -0.02); box(s, 0.16, 0.03, 0.16, L(0x5a5a62), 0, -0.2, 0);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.012, 4, 14), glow(0x6aff9a, 0.7)); ring.rotation.x = Math.PI / 2; ring.position.y = -0.24; s.add(ring);
    parts.eye = s.children[2];
  } else if (pet === 'hound') {
    const metal = L(0x6a6058), dark = L(0x3a3430), rust = L(0x7a4a2a);
    box(g, 0.32, 0.26, 0.7, metal, 0, 0.5, 0); box(g, 0.34, 0.08, 0.5, rust, 0, 0.66, -0.02);
    const head = new THREE.Group(); head.position.set(0, 0.66, 0.42); g.add(head); parts.head = head;
    box(head, 0.24, 0.22, 0.28, metal, 0, 0, 0.06); box(head, 0.18, 0.1, 0.2, dark, 0, -0.08, 0.2);
    for (const sx of [-1, 1]) { box(head, 0.04, 0.03, 0.02, new THREE.MeshBasicMaterial({ color: 0x6aff9a }), sx * 0.07, 0.04, 0.21); box(head, 0.06, 0.12, 0.04, dark, sx * 0.08, 0.15, -0.02); }
    parts.legs = [];
    for (const [x, z] of [[-0.12, 0.25], [0.12, 0.25], [-0.12, -0.25], [0.12, -0.25]]) { const l = new THREE.Group(); l.position.set(x, 0.4, z); g.add(l); box(l, 0.07, 0.4, 0.07, dark, 0, -0.2, 0); parts.legs.push(l); }
    const tail = box(g, 0.04, 0.04, 0.3, dark, 0, 0.62, -0.45); tail.rotation.x = -0.6; parts.tail = tail;
  } else if (pet === 'wisp') {
    // a lantern wisp: a little caged flame with a halo of embers
    const s = new THREE.Group(); s.position.y = 1.7; g.add(s); parts.body = s;
    box(s, 0.2, 0.26, 0.2, new THREE.MeshBasicMaterial({ color: 0xffb040 }), 0, 0, 0);
    for (const [x, z] of [[-0.11, -0.11], [0.11, -0.11], [-0.11, 0.11], [0.11, 0.11]]) box(s, 0.03, 0.3, 0.03, L(0x3a3a40), x, 0, z);
    box(s, 0.26, 0.03, 0.26, L(0x3a3a40), 0, 0.15, 0); box(s, 0.26, 0.03, 0.26, L(0x3a3a40), 0, -0.15, 0);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.015, 4, 14), glow(0xff8a2a, 0.7)); ring.rotation.x = Math.PI / 2; s.add(ring);
    parts.eye = s.children[0];
  } else if (pet === 'grub') {
    // a tame burrow grub: fat pale rings, a round mouth of teeth
    const flesh = L(0xd8ccb8), fold = L(0xa89a84);
    for (let k = 0; k < 4; k++) box(g, 0.44 - k * 0.05, 0.34 - k * 0.04, 0.22, k % 2 ? fold : flesh, 0, 0.22, -0.3 + k * 0.2);
    const head = new THREE.Group(); head.position.set(0, 0.26, 0.42); g.add(head); parts.head = head;
    box(head, 0.36, 0.3, 0.22, flesh, 0, 0, 0); box(head, 0.18, 0.14, 0.04, L(0x3a1a14), 0, -0.02, 0.12);
    for (const sx of [-1, 1]) box(head, 0.04, 0.04, 0.02, new THREE.MeshBasicMaterial({ color: 0x8af050 }), sx * 0.1, 0.08, 0.12);
    parts.legs = []; parts.tail = null;
  } else if (pet === 'golem') {
    // the Kilnfather's gift: a golem of molten glass, the fire moving in it
    const rig = buildHumanoid({ scale: 1.35, skin: 0x5a3a2a, cloth: 0x2a1a14, armor: 0x3a2a24, head: 'none', weapon: 'club', eyes: 0xffd040, bulk: 1.4 });
    const shell = glow(0x5ab8d8, 0.45);
    rig.root.traverse((o) => { if (o.isMesh && o !== rig.shadow) o.material = shell; });
    if (rig.shadow) rig.shadow.visible = false;
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.2), glow(0xff6a1a, 0.9)); core.position.y = 0.4; rig.j.torso.add(core);
    g.add(rig.root); parts.rig = rig;
  } else if (pet === 'conscript' || pet === 'acolyte') {
    // the Reaches' own on your side (Jonah, 2026-12-06: friendly Conscripts and Acolytes): their looks, a green glint
    const T = TYPES_OF(pet === 'conscript' ? 'conscript' : 'choir');
    const rig = buildHumanoid({ ...(T?.model || {}), eyes: 0x6aff9a, scale: pet === 'conscript' ? 0.95 : 1 });
    g.add(rig.root); parts.rig = rig;
  } else if (pet === 'ferrum') {
    // Saint Ferrum's echo: the smith in furnace-light, an anvil before him
    const rig = buildHumanoid({ scale: 1.4, skin: 0x5a4a40, cloth: 0x2a1e18, armor: 0x3a3a42, head: 'bare', weapon: 'club', eyes: 0xffc060, bulk: 1.35 });
    const m = glow(0xffa040, 0.42);
    rig.root.traverse((o) => { if (o.isMesh && o !== rig.shadow) o.material = m; });
    if (rig.shadow) rig.shadow.visible = false;
    g.add(rig.root); parts.rig = rig;
  } else {
    // Varek's echo: his shape in burning light
    const rig = buildHumanoid({ scale: 1.3, skin: 0x5a5048, cloth: 0x1e1c20, armor: 0x34343c, accent: 0x6a1412, head: 'horned', weapon: 'greatsword', eyes: 0xffb040, bulk: 1.2 });
    const m = glow(0xff5a2a, 0.42);
    rig.root.traverse((o) => { if (o.isMesh && o !== rig.shadow) o.material = m; });
    if (rig.shadow) rig.shadow.visible = false;
    g.add(rig.root); parts.rig = rig;
  }
  return { g, parts };
}
const TARGET_R = { skull: 9, hound: 12, echo: 10, wisp: 9, grub: 11, golem: 10, conscript: 12, acolyte: 10, ferrum: 9 };
// the Deep's summons ride the March's behaviours: the wisp a servo-skull's, the grub a hound's, the golem the echo's
const BEHAVE = { skull: 'skull', wisp: 'skull', hound: 'hound', grub: 'hound', echo: 'echo', golem: 'echo', conscript: 'echo', acolyte: 'echo', ferrum: 'echo' }; // (the Reaches': a friendly Conscript or Acolyte, Ferrum's echo)
const PET_HIT = { skull: [6, 'phys', 0x9affb0], wisp: [8, 'fire', 0xffa040], hound: [8, 'phys'], grub: [9, 'poison'], echo: [14, 'fire'], golem: [17, 'bleed'], conscript: [7, 'phys'], acolyte: [10, 'phys'], ferrum: [20, 'fire'] };
// (how long between their blows, and Ferrum's echo's ring: he strikes the anvil, not a swing)
const PET_CD = { conscript: 1.0, acolyte: 1.4, ferrum: 4 };

export class RuneRuntime {
  constructor(game) { this.game = game; this.reset(); }

  // a new run: the player's loadout, the HUD's buttons, everything cleared
  reset() {
    const g = this.game;
    for (const p of this.pets || []) g.scene?.remove(p.g);
    for (const e of this.embers || []) g.scene?.remove(e.m);
    for (const a of this.ghosts || []) g.scene?.remove(a.g);
    if (this.ring) g.scene?.remove(this.ring);
    for (const r of Object.values(this.remote || {})) { if (r.ring) g.scene?.remove(r.ring); for (const p of r.pets) g.scene?.remove(p.g); }
    this.pets = []; this.embers = []; this.ghosts = []; this.ring = null; this.remote = {};
    this.burnT = 0; this.emberT = 0; this.ghostT = 0; this.foeSlowT = 0; this.lastRoll = false;
    this.L = null;
  }
  attach(p, L) {
    this.reset();
    this.L = L; this.p = p;
    p.runeL = L; p.summonCd = 0; p.buffUses = L.buff?.uses || 0; p.buffT = 0; p.buffKind = null; p.winds = L.util.winds;
    const touch = (id, on, label) => { const b = document.getElementById(id); if (b) { b.classList.toggle('hidden', !on); if (label) b.textContent = label; } };
    touch('b-summon', !!L.summon, 'SUMMON'); touch('b-runebuff', !!L.buff, 'RUNE');
    if (L.aura) this.ring = this.auraRing(L.aura);
    this.hud();
  }

  // ---------- the keys / buttons ----------
  use(a) {
    const p = this.p, L = this.L, g = this.game;
    if (!p?.alive || !L) return;
    if (a === 'summon') {
      if (!L.summon) return;
      if (p.summonCd > 0) { g.ui.toastSmall?.(`Summon ready in ${Math.ceil(p.summonCd)}s`); return; }
      p.summonCd = L.summon.cd;
      for (const old of this.pets) g.scene.remove(old.g);
      this.pets = [];
      for (let i = 0; i < L.summon.n; i++) this.spawnPet(L.summon.pet, L.summon.dur, i);
      g.audio.play('fog', 0.6); g.fx.burst({ x: p.pos.x, y: 0.8 + (p.pos.y || 0), z: p.pos.z }, 24, [0.4, 1, 0.6], 4, 0.6, 0.2);
      g.ui.toastSmall?.(`${L.summon.n > 1 ? L.summon.n + ' × ' : ''}${RUNES[L.summon.id].name}`);
    } else if (a === 'runebuff') {
      if (!L.buff) return;
      if (p.buffT > 0) return;
      if (p.buffUses <= 0) { g.ui.toastSmall?.('Your rune buff is spent for this raid'); return; }
      p.buffUses--; p.buffT = L.buff.dur; p.buffKind = L.buff.buff;
      const B = BUFF_FX[p.buffKind] || {}; p.dmgMul *= B.dmg || 1; p.aspdMul *= B.aspd || 1; p.moveMul *= B.move || 1;
      g.audio.play('heal', 0.8); g.ui.toast(RUNES[L.buff.id].name.toUpperCase(), 2);
    }
    this.hud();
  }
  endBuff() {
    const p = this.p;
    const B = BUFF_FX[p.buffKind] || {}; p.dmgMul /= B.dmg || 1; p.aspdMul /= B.aspd || 1; p.moveMul /= B.move || 1;
    p.buffKind = null; p.buffT = 0;
  }
  // (player.js) what a hit does with a buff up, and falling with Second Wind or Last Stand
  hitMul() { return BUFF_FX[this.p?.buffKind]?.take || 1; }
  // returns true if the fall was stopped
  saveFromDeath(p) {
    const g = this.game;
    if (p.buffKind === 'stand') { p.hp = 1; return true; }
    if (p.winds > 0) {
      p.winds--; p.hp = Math.round(p.maxHp * 0.3);
      g.ui.toast('SECOND WIND', 2.2); g.audio.play('heal', 1);
      g.fx.burst({ x: p.pos.x, y: 1 + (p.pos.y || 0), z: p.pos.z }, 40, [1, 0.85, 0.4], 6, 0.8, 0.3); g.fx.shockwave?.(p.pos.x, p.pos.z, 2.5, 0xffd36a, 0.5);
      return true;
    }
    return false;
  }

  // ---------- the roll (player.js calls this every frame of a roll) ----------
  onRoll(p, dt) {
    const L = this.L, g = this.game;
    if (!L) return;
    if (L.roll.ember && (this.emberT -= dt) <= 0) {
      this.emberT = 0.07;
      const hex = L.roll.trailGlow ? (p.rig.chestGlow ?? 0xff6a1a) : L.roll.trailHex ?? 0xff6a1a; // (the Kilnwalk's glass: your chest glow's colour)
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.45, 8), glow(hex, 0.45)); m.rotation.x = -Math.PI / 2; m.userData.hex = hex; m.position.set(p.pos.x, 0.05 + (p.pos.y || 0), p.pos.z); g.scene.add(m);
      this.embers.push({ x: p.pos.x, z: p.pos.z, t: L.roll.trailT || 2.5, m, slow: L.roll.trailSlow || 0 });
    }
    if (L.roll.heal && !this.lastRoll && p.alive) { // (Lantern Step: a little health back with each roll)
      const got = Math.min(p.maxHp - p.hp, p.maxHp * L.roll.heal); p.hp += got;
      g.fx.burst({ x: p.pos.x, y: 1 + (p.pos.y || 0), z: p.pos.z }, 10, [1, 0.85, 0.5], 2, 0.4, 0.2);
    }
    if (L.roll.sande) {
      if (!this.lastRoll && !g.mp.active) this.foeSlowT = L.roll.sandeT; // (alone: the world nearly stops)
      if ((this.ghostT -= dt) <= 0) { this.ghostT = 0.05; this.afterimage(p, p.rig.chestGlow ?? 0x8ad8ff); }
    }
    this.lastRoll = true;
  }
  // Anvil-Roll: a small shockwave where the roll ends (it breaks a weak enemy's guard)
  rollQuake(p) {
    const g = this.game, Q = this.L.roll.quake;
    g.fx.shockwave?.(p.pos.x, p.pos.z, Q.r + 0.6, 0xd8d0c0, 0.3); g.fx.dust?.({ x: p.pos.x, z: p.pos.z }, 6, 0.6); g.audio.play('slam', 0.25);
    for (const e of g.enemiesAll()) if (e.alive && !e.reserve && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < Q.r + 0.4 + (e.radius || 0.4)) {
      const hp0 = e.hp, d = Q.dmg * NUM * (p.dmgMul || 1), r = e.receive({ dmg: d, poise: Q.poise, srcPos: p.pos, attacker: p, noKnock: true });
      if (r !== 'none') g.dmgPops(e, { phys: e.puppet ? d : hp0 - e.hp }, 'me');
    }
  }
  afterimage(p, hex) {
    const g = this.game, c = p.rig.root.clone(true), m = glow(hex, 0.5);
    c.traverse((o) => { if (o.isMesh || o.isSprite) o.material = m; });
    g.scene.add(c);
    this.ghosts.push({ g: c, m, t: 0.45 });
  }
  get foeTime() { return this.foeSlowT > 0 ? 0.25 : 1; } // (main.js runs the enemies at this speed)

  // ---------- the aura ----------
  auraRing(A) {
    const g = new THREE.Group(), m = glow(A.hex, 0.35), m2 = glow(A.hex, 0.18);
    const ring = new THREE.Mesh(new THREE.RingGeometry(A.r - 0.12, A.r, 40), m); ring.rotation.x = -Math.PI / 2; g.add(ring);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(A.r, 40), m2); inner.rotation.x = -Math.PI / 2; inner.position.y = -0.005; g.add(inner);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, t = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.3), m); t.rotation.x = -Math.PI / 2; t.rotation.z = -a; t.position.set(Math.sin(a) * (A.r - 0.3), 0, Math.cos(a) * (A.r - 0.3)); g.add(t); }
    g.userData = { A, m, m2 };
    this.game.scene.add(g);
    return g;
  }
  // (actor.js, where enemies are run) how much any player's aura slows a spot
  slowAt(x, z) {
    let s = 1;
    const own = this.L?.aura, p = this.p;
    if (own?.slow && p?.alive && Math.hypot(x - p.pos.x, z - p.pos.z) < own.r) s *= 1 - own.slow;
    for (const E of this.embers || []) if (E.slow && Math.hypot(x - E.x, z - E.z) < 0.9) { s *= 1 - E.slow; break; } // (Snow-Step's frost underfoot)
    for (const r of this.game.mp.active ? this.game.mp.peers.values() : []) {
      const a = r.net?.ra;
      if (a && r.alive && a[1] > 0 && Math.hypot(x - r.pos.x, z - r.pos.z) < a[0]) s *= 1 - a[1];
    }
    return s;
  }

  // a hit from a rune (aura, embers, a summon), from this player
  damage(e, dmg, el = 'phys') {
    const g = this.game, p = this.p;
    if (!e?.alive || !p) return;
    const hp0 = e.hp, d = dmg * NUM * (p.dmgMul || 1);
    const r = e.receive({ dmg: d, poise: 0, srcPos: p.pos, attacker: p, noKnock: true });
    if (r === 'none') return;
    const dealt = e.puppet ? d : hp0 - e.hp;
    g.dmgPops(e, { [el]: dealt }, 'me');
    g.mp.event({ k: 'hit', id: e.netId, heavy: false, d: { [el]: Math.round(dealt) } });
  }
  nearest(x, z, r) {
    let best = null, bd = r;
    for (const e of this.game.enemiesAll()) { if (!e.alive || e.reserve) continue; const d = Math.hypot(e.pos.x - x, e.pos.z - z); if (d < bd) { bd = d; best = e; } }
    return best;
  }

  // ---------- summons ----------
  spawnPet(pet, dur, i) {
    const g = this.game, p = this.p, M = petModel(pet), a = (i / Math.max(1, this.L.summon.n)) * Math.PI * 2 + 1;
    M.g.position.set(p.pos.x + Math.cos(a) * 1.2, 0, p.pos.z + Math.sin(a) * 1.2);
    g.scene.add(M.g);
    this.pets.push({ pet, ...M, t: dur, cd: 0.5 + i * 0.3, ph: a, pos: M.g.position, yaw: 0, swing: 0 });
  }
  updatePet(P, dt) {
    const g = this.game, p = this.p, pos = P.pos, t = g.time;
    P.t -= dt; P.cd -= dt;
    const tgt = this.nearest(pos.x, pos.z, TARGET_R[P.pet]);
    const kind = BEHAVE[P.pet] || 'echo', [hitDmg, hitEl, hitHex] = PET_HIT[P.pet] || [10, 'phys'];
    if (kind === 'skull') {
      // hovers at your shoulder, bobbing; a needle at the nearest enemy every 1.2 s
      const want = V.set(p.pos.x + Math.cos(t * 0.8 + P.ph) * 0.9, 0, p.pos.z + Math.sin(t * 0.8 + P.ph) * 0.9);
      pos.lerp(want, Math.min(1, dt * 4));
      P.parts.body.position.y = 1.7 + Math.sin(t * 3 + P.ph) * 0.08;
      if (tgt) P.yaw = Math.atan2(tgt.pos.x - pos.x, tgt.pos.z - pos.z);
      if (tgt && P.cd <= 0) {
        P.cd = 1.2;
        const from = new THREE.Vector3(pos.x, 1.7, pos.z), to = new THREE.Vector3(tgt.pos.x, 1.1 * tgt.rig.root.scale.y + (tgt.pos.y || 0), tgt.pos.z);
        this.tracer(from, to, hitHex ?? 0x9affb0);
        this.damage(tgt, hitDmg, hitEl);
        g.audio.play('bow', 0.35);
      }
    } else if (kind === 'hound') {
      // runs at the nearest enemy and bites; with none, trots at your heel
      const goal = tgt ? tgt.pos : V.set(p.pos.x + Math.cos(P.ph) * 1.4, 0, p.pos.z + Math.sin(P.ph) * 1.4);
      const dx = goal.x - pos.x, dz = goal.z - pos.z, d = Math.hypot(dx, dz), reach = tgt ? 0.9 + (tgt.radius || 0.45) : 0.4;
      let moving = false;
      if (d > reach) {
        const sp = Math.min(d - reach, (tgt ? 6 : 5) * dt), to = new THREE.Vector3(pos.x + (dx / d) * sp, 0, pos.z + (dz / d) * sp);
        g.world.resolve(pos, to, 0.3); pos.x = to.x; pos.z = to.z; moving = true;
      }
      if (d > 0.01) P.yaw = Math.atan2(dx, dz);
      if (tgt && d <= reach + 0.1 && P.cd <= 0) { P.cd = 1.0; P.swing = 0.25; this.damage(tgt, hitDmg, hitEl); g.audio.play('hit', 0.4); }
      const run = moving ? Math.sin(t * 18) : 0;
      P.parts.legs?.forEach((l, k) => { l.rotation.x = run * 0.7 * (k % 2 ? 1 : -1) * (k < 2 ? 1 : -1); });
      if (P.parts.head) P.parts.head.rotation.x = P.swing > 0 ? -0.5 : 0; P.swing -= dt;
      if (P.parts.tail) P.parts.tail.rotation.y = Math.sin(t * 10) * 0.4;
    } else {
      // Varek's echo: strides at the nearest enemy and cleaves everything in front of it
      const goal = tgt ? tgt.pos : V.set(p.pos.x + Math.cos(P.ph) * 1.8, 0, p.pos.z + Math.sin(P.ph) * 1.8);
      const dx = goal.x - pos.x, dz = goal.z - pos.z, d = Math.hypot(dx, dz), reach = tgt ? 1.8 : 0.5;
      let moving = false;
      if (d > reach) { const sp = Math.min(d - reach, 4.5 * dt), to = new THREE.Vector3(pos.x + (dx / d) * sp, 0, pos.z + (dz / d) * sp); g.world.resolve(pos, to, 0.5); pos.x = to.x; pos.z = to.z; moving = true; }
      if (d > 0.01) P.yaw = Math.atan2(dx, dz);
      if (P.pet === 'ferrum' && tgt && d <= reach + 1.5 && P.cd <= 0) {
        // Ferrum's echo strikes the anvil: a ring of fire 3 m round him
        P.cd = PET_CD.ferrum; P.swing = 0.5;
        for (const e of g.enemiesAll()) if (e.alive && Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z) < 3 + (e.radius || 0.4)) this.damage(e, hitDmg, hitEl);
        g.fx.shockwave?.(pos.x, pos.z, 3, 0xffa040, 0.45); g.fx.addShake?.(0.2); g.audio.play('slam', 0.6);
      } else if (P.pet !== 'ferrum' && tgt && d <= reach + 0.2 && P.cd <= 0) {
        P.cd = PET_CD[P.pet] || 1.3; P.swing = 0.5;
        for (const e of g.enemiesAll()) if (e.alive && Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z) < 2.8 && Math.cos(Math.atan2(e.pos.x - pos.x, e.pos.z - pos.z) - P.yaw) > 0) this.damage(e, hitDmg, hitEl);
        g.fx.shockwave?.(pos.x + Math.sin(P.yaw) * 1.4, pos.z + Math.cos(P.yaw) * 1.4, 1.6, P.pet === 'golem' ? 0x8ae0ff : 0xff6a2a, 0.35); g.audio.play('heavySwing', 0.6);
      }
      P.swing -= dt;
      const sw = P.swing > 0 ? 1 - P.swing / 0.5 : -1, run = moving ? Math.sin(t * 9) : 0;
      P.parts.rig.apply({ legL: [-run * 0.5, 0, 0.03], legR: [run * 0.5, 0, -0.03], torso: [0.1, sw >= 0 ? 0.9 - sw * 1.8 : 0, 0], armR: sw >= 0 ? [-2.6 + sw * 2, 0, 0.2] : [-0.4, 0, -0.2], foreR: [-0.3, 0, 0], armL: sw >= 0 ? [-2.4 + sw * 1.8, 0, -0.2] : [-0.3, 0, 0.2], foreL: [-0.4, 0, 0] }, dt, 14);
      if (Math.random() < dt * 20) g.fx.ember?.({ x: pos.x, y: 0.5 + Math.random() * 2, z: pos.z }, 0.4, 1.2);
    }
    P.g.rotation.y = P.yaw;
    if (P.t < 1) P.g.traverse((o) => { if (o.material?.transparent !== undefined) { o.material.transparent = true; o.material.opacity = Math.max(0, P.t) * (o.material.blending === THREE.AdditiveBlending ? 0.42 : 1); } });
  }
  tracer(from, to, hex) {
    const g = this.game, d = to.clone().sub(from), len = d.length(), m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, len, 4), glow(hex, 0.9));
    m.position.copy(from).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    g.scene.add(m); this.ghosts.push({ g: m, m: m.material, t: 0.12 });
  }

  // ---------- every frame (main.js) ----------
  update(dt) {
    const g = this.game, p = this.p, L = this.L;
    if (!p || !L) return;
    if (p.state !== 'roll') { if (this.lastRoll && L.roll.quake && p.alive) this.rollQuake(p); this.lastRoll = false; }
    this.foeSlowT = Math.max(0, this.foeSlowT - dt);
    p.summonCd = Math.max(0, p.summonCd - dt);
    if (p.buffT > 0 && (p.buffT -= dt) <= 0) { this.endBuff(); g.ui.toastSmall?.('Your rune buff fades'); }
    if (p.buffKind && Math.random() < dt * 25) { const c = BUFF_RGB[p.buffKind] || [1, 1, 1]; g.fx.add.spawn({ x: p.pos.x + (Math.random() - 0.5) * 0.7, y: 0.3 + Math.random() * 1.6, z: p.pos.z + (Math.random() - 0.5) * 0.7, vy: 1.2, life: 0.6, size: 0.14, size1: 0.02, r: c[0], g: c[1], b: c[2] }); }
    // the aura: its ring follows you; it burns every half second
    if (this.ring) {
      this.ring.position.set(p.pos.x, 0.06 + (p.pos.y || 0), p.pos.z); this.ring.rotation.y += dt * 0.5; this.ring.visible = p.alive;
      this.ring.userData.m.opacity = 0.28 + Math.sin(g.time * 3) * 0.08;
      if (L.aura.burn && p.alive && (this.burnT -= dt) <= 0) {
        this.burnT = 0.5;
        for (const e of g.enemiesAll()) if (e.alive && !e.reserve && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < L.aura.r + (e.radius || 0.4)) this.damage(e, L.aura.burn, L.aura.el || 'fire');
      }
      if (Math.random() < dt * 14) { const a = Math.random() * 6.28, r = Math.random() * L.aura.r, c = new THREE.Color(L.aura.hex); g.fx.add.spawn({ x: p.pos.x + Math.cos(a) * r, y: 0.1, z: p.pos.z + Math.sin(a) * r, vy: 0.8, life: 0.7, size: 0.1, size1: 0.02, r: c.r, g: c.g, b: c.b, alpha: 0.7 }); }
    }
    // embers left by the roll
    if (this.embers.length) {
      const tick = (this.emberHitT = (this.emberHitT || 0) - dt) <= 0;
      if (tick) this.emberHitT = 0.5;
      const hit = new Set();
      for (const E of this.embers) {
        E.t -= dt; E.m.material.opacity = Math.min(0.45, E.t * 0.3);
        if (Math.random() < dt * 6) { if (L.roll.trailEl === 'fire' && !L.roll.trailGlow) g.fx.flame?.({ x: E.x + (Math.random() - 0.5) * 0.4, y: 0.1, z: E.z + (Math.random() - 0.5) * 0.4 }, 0.35); else { const c = new THREE.Color(E.m.userData.hex ?? 0xb090ff); g.fx.add.spawn({ x: E.x + (Math.random() - 0.5) * 0.5, y: 0.15, z: E.z + (Math.random() - 0.5) * 0.5, vy: 0.9, life: 0.5, size: 0.1, size1: 0.02, r: c.r, g: c.g, b: c.b }); } }
        if (tick) for (const e of g.enemiesAll()) if (e.alive && !hit.has(e) && Math.hypot(e.pos.x - E.x, e.pos.z - E.z) < 0.9 + (e.radius || 0.4)) { hit.add(e); this.damage(e, L.roll.ember, L.roll.trailEl || 'fire'); }
      }
      this.embers = this.embers.filter((E) => { if (E.t > 0) return true; g.scene.remove(E.m); E.m.geometry.dispose(); return false; });
    }
    // afterimages and tracers fading
    for (const A of this.ghosts) { A.t -= dt; A.m.opacity = Math.max(0, A.t) * 1.1; }
    this.ghosts = this.ghosts.filter((A) => { if (A.t > 0) return true; g.scene.remove(A.g); return false; });
    // summons
    for (const P of this.pets) this.updatePet(P, dt);
    this.pets = this.pets.filter((P) => { if (P.t > 0 && p.alive !== false) return true; g.scene.remove(P.g); g.fx.burst({ x: P.pos.x, y: 0.8 + (P.pos.y || 0), z: P.pos.z }, 12, [0.6, 0.9, 0.6], 2.5, 0.5, 0.15); return false; });
    this.updateRemote(dt);
    this.hud();
  }
  hud() {
    const p = this.p, L = this.L, el = document.getElementById('rune-hud');
    if (!el || !p) return;
    const parts = [];
    if (L?.summon) parts.push(p.summonCd > 0 ? `Summon ${Math.ceil(p.summonCd)}s` : 'Summon ready');
    if (L?.buff) parts.push(p.buffT > 0 ? `${RUNES[L.buff.id].name} ${Math.ceil(p.buffT)}s` : p.buffUses > 0 ? `Rune buff ×${p.buffUses}` : 'Rune buff spent');
    if (p.winds > 0) parts.push(`Second Wind ×${p.winds}`);
    const txt = parts.join(' · ');
    if (txt !== this.hudTxt) { this.hudTxt = txt; el.textContent = txt; }
    document.getElementById('b-summon')?.classList.toggle('cd', p.summonCd > 0);
    document.getElementById('b-runebuff')?.classList.toggle('cd', !(p.buffUses > 0) || p.buffT > 0);
  }

  // ---------- teammates: their aura ring, summons and afterimages, from their snapshot (mp.js) ----------
  snapshot() {
    const L = this.L, p = this.p, out = {};
    if (!L || !p) return out;
    if (L.aura) out.ra = [Math.round(L.aura.r * 10) / 10, Math.round(L.aura.slow * 100) / 100, L.aura.hex];
    if (this.pets.length) out.sm = this.pets.map((P) => [P.pet, Math.round(P.pos.x * 100) / 100, Math.round(P.pos.z * 100) / 100, Math.round(P.yaw * 100) / 100]);
    if (L.roll.sande) out.sv = p.rig.chestGlow ?? 0x8ad8ff;
    return out;
  }
  updateRemote(dt) {
    const g = this.game;
    if (!g.mp.active) return;
    for (const r of g.mp.peers.values()) {
      const s = r.net || {}, R = (this.remote[r.pid] ||= { ring: null, ringKey: '', pets: [], gT: 0 });
      // the aura ring
      const key = s.ra ? s.ra.join() : '';
      if (key !== R.ringKey) { if (R.ring) g.scene.remove(R.ring); R.ring = s.ra ? this.auraRing({ r: s.ra[0], hex: s.ra[2] }) : null; R.ringKey = key; }
      if (R.ring) { R.ring.position.set(r.pos.x, 0.06 + (r.pos.y || 0), r.pos.z); R.ring.rotation.y += dt * 0.5; R.ring.visible = r.alive; }
      // summons
      const sm = s.sm || [];
      while (R.pets.length > sm.length) g.scene.remove(R.pets.pop().g);
      sm.forEach((q, i) => {
        if (!R.pets[i] || R.pets[i].pet !== q[0]) { if (R.pets[i]) g.scene.remove(R.pets[i].g); const M = petModel(q[0]); g.scene.add(M.g); R.pets[i] = { pet: q[0], ...M }; M.g.position.set(q[1], 0, q[2]); }
        const P = R.pets[i]; P.g.position.x += (q[1] - P.g.position.x) * Math.min(1, dt * 12); P.g.position.z += (q[2] - P.g.position.z) * Math.min(1, dt * 12); P.g.rotation.y = q[3];
        if (P.pet === 'skull') P.parts.body.position.y = 1.7 + Math.sin(g.time * 3 + i) * 0.08;
      });
      // a teammate's Sandevistan roll leaves its afterimages here too
      if (s.sv != null && s.st === 'roll' && (R.gT -= dt) <= 0) { R.gT = 0.05; this.afterimage(r, s.sv); }
    }
  }
}
