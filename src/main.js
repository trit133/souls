import { NUM, migrateNumbers } from './scale.js';
import { PixelPass, PIXEL_H, LAYER_YOU, LAYER_FOES } from './pixel.js';
import * as THREE from 'three';
import './style.css';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { FX } from './fx.js';
import { Fx3D, knightHitColor } from './fx3d.js';
import { PFX } from './pfx.js';
import { VFX, pack, unpack } from './vfx.js';
import { WeaponFx } from './weaponfx.js';
import { World } from './world.js';
import { Dungeon, mix } from './dungeon.js';
import { City } from './city.js';
import './sump.js'; import './spire.js'; import './ward.js'; import './cut.js'; import './hill.js'; import './procmaps.js'; import './carvedmaps.js'; // (the areas' maps: Ashfall Ward, the Drained Cut, the Spire's hill) // (the deeper areas' own maps, registered on City.MAPS)
import './lanternhold.js'; import './wormways.js'; import './glasshallow.js'; // (the Sunless Deep's maps register themselves too: City.MAPS)
import { AREAS, areaOpen, masterKills } from './regions.js';
import { needsPick, showPick } from './regionbuffs.js';
import { armorFx } from './deeparmory.js';
import { DeepWeapons } from './deepweapons.js';
import { ForgeWeapons } from './forgeweapons.js';
import { DEEP_PIECES, pieceKey } from './outfits.js';
import { WorldMap } from './worldmap.js';
import { gemFor, ITEMS, addItems, countItems, itemsText } from './items.js';
import * as ItemsLib from './items.js';
import { loadout, BASE_WEAPON } from './weapons.js';
import * as WeaponsLib from './weapons.js';
import { SIGIL, VEIL, QUAKE } from './weaponmoves.js';
import { pickLayout } from './modules.js';
import { Seals } from './seals.js';
import { Chests } from './chests.js';
import { Basements } from './basements.js';
import { Minimap } from './minimap.js';
import { Player, PERFECT } from './player.js';
import { Enemy, NIGHT, TYPES as FOE_TYPES } from './enemies.js';
import { Boss, BOSS_MOVES, BOSSES } from './boss.js';
import { UI } from './ui.js';
import { angDiff } from './actor.js';
import { BOONS, rollBoons } from './boons.js';
import { STATUS } from './status.js';
import { OnlineAccounts } from './account.js';
import { Multiplayer } from './mp.js';
import { PartyTab } from './partytab.js';
import { Pings } from './pings.js';
import { rng } from './world.js';
import { MINI_GOLD, BOSS_GOLD, FINAL_GOLD, KILL_AREA, MASTER_TIER, MASTER_VERSION, extraEnemyShare, killGold, partyShare, GOLD_RATE, REGION_GOLD } from './progress.js';
const FULL_CLEAR_EMERALDS = 5; // for killing everything in a dungeon
import { wornOutfit, migrateCosmetics, cosmetics, tickOutfitColors } from './outfits.js';
import { treeStats, migrateUpgrades, migrateTree, TREE_VERSION, TREES, RES_PICKS } from './skilltree.js';
import { playerParts, enemyParts, scaleParts, sumParts, ELEMS, TYPES, TYPE_COLOR, BUILD_PER_DMG, SPELL_BUILD, rollElems, mitigate } from './damage.js';
import { TreeUI } from './treeui.js';
import { SkinMenu } from './skinmenu.js';
import { FireTitle } from './title.js';
import { attachCardFx } from './cardfx.js';
import { Home } from './home.js';
import { Hermitage } from './hermitage.js';
import { Bazaar } from './bazaar.js';
import { noteKill, restockAll, relicsWanted, bazaarPerks } from './traders.js';
import { Ragdolls } from './ragdoll.js';
import { Gore, BLADES } from './gore.js';
import { TrainPads } from './trainpads.js';
import { RuneRuntime, grantRune, ownsRune, VAREK_RUNES, KILN_RUNES, FERRUM_RUNES, RUNES } from './runes.js';
import { rollDefenses, enemyMitigate, enemyBuildMul, critRoll, RES_ELEMS } from './defenses.js';
import { ELITE } from './enemies.js';
import { currentRecord } from './records.js';
import { pixelMenus, syncRanges, pxButton } from './pixelmenus.js';
import { Lighting, GFX_PRESETS, GFX_KEYS } from './lighting.js';
import { ComboList } from './combolist.js';
import { LayoutEditor, applyLayout } from './touchlayout.js';
import { ACTIONS, DEFAULTS, normalize, loadGuest, saveGuest, keyLabel } from './settings.js';

// render no more than ~1080p worth of pixels; bigger screens (ultrawide, 4K) are upscaled

const $ = (id) => document.getElementById(id);
const HEART_CHANCE = 0.33, HEART_HEAL = 20 * NUM; // hearts: a third of enemies drop one, healing 20 (at the old size, like every number: scale.js)
const PARRY_EARLY = 0.23, PARRY_LATE = 0; // seconds before impact
// how dark each raid map is by day (updateNightLights): 'bright' (bright sun: nothing), 'dim' (anything less: the ground
// lit under you), 'dark' (the ground lit and your vision cone too). Unlisted: dim
const MAP_LIGHT = { r1a1: 'dim', r1a2: 'dark', r1a3: 'bright', r1f: 'bright', r2a1: 'dark', r2a2: 'dark', r2a3: 'dark', r2f: 'dark' };
const CHAR_NAMES = { knight: 'Templar', rogue: 'Shrike', mage: 'Adept' };
const MANA_PER_HIT = 10;
// player spells: little blue bolts, and exploding fireballs (bigger once evolved)
const SPELLS = {
  bolt: { dmg: 8 * NUM, speed: 17, life: 1.3, r: 0.35, size: 0.2, color: 0x5ab0ff, poise: 0, noKnock: true },
  fire: { dmg: 120 * NUM, speed: 12, life: 1.6, r: 0.7, size: 0.5, color: 0xff7a1a, poise: 69, aoe: 3 },
};


// damage parts for the wire: whole numbers, zeros dropped
const packParts = (p) => Object.fromEntries(Object.entries(p).filter(([, v]) => v >= 0.5).map(([k, v]) => [k, Math.round(v)]));

// how far past an enemy's reach (m) a party hit still counts, for the link's lag
const NET_SLACK = 0.6;

class Game {
  constructor() {
    this.canvas = $('game');
    // the scene is drawn small and scaled up by src/pixel.js, so no antialiasing
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance' });
    this.pixel = new PixelPass(this.renderer);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x15130f);
    this.scene.fog = new THREE.Fog(0x1a1712, 24, 55);
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 200);
    this.camPos = new THREE.Vector3(0, 14, 14);
    this.camLook = new THREE.Vector3();

    this.hemi = new THREE.HemisphereLight(0x9aa6c8, 0x4a3a28, 2.0); this.scene.add(this.hemi);
    const sun = new THREE.DirectionalLight(0xffd8a8, 2.0);
    sun.position.set(-8, 14, 6); this.scene.add(sun); this.sun = sun;
    this.nightLights = null;

    this.input = new Input();
    document.documentElement.classList.toggle('phone', this.input.isPhone); // the phone layout (style.css html.phone)
    this.audio = new Audio();
    this.fx = new FX(this.scene);
    this.fx.floorAt = (x, z) => this.world?.floorAt(x, z) || 0; // (ground decals sit on the terrain)
    this.pfx = new PFX(this);
    this.fx3d = new Fx3D(this.scene); // (the Templar's effects in 3D: fx3d.js)
    this.weaponFx = new WeaponFx(this);
    this.world = new World(this.scene); this.world.game = this; // (a map's own hazards reach the players: modules.js lava)
    this.lighting = new Lighting(this); // (the enhanced lighting: the Proving Ring for now)
    this.ui = new UI();

    this.time = 0;
    this.freeze = 0;
    this.slow = 0;
    this.tokens = 0;
    this.maxTokens = 99; // replaced by assignEngagement()
    this.projectiles = [];
    this.rings = [];
    this.hearts = [];
    this.mode = 'title';
    this.enemies = [];
    this.bosses = [];
    this.encounters = [];
    this.bossMoves = BOSS_MOVES;
    this.player = null;
    this.lockSprite = this.makeLockSprite();
    this.makeParryCues();
    // the server's copy may carry settings changed on another device
    this.accounts = new OnlineAccounts(() => { this.settingsFor = null; if (this.mode === 'title') this.refreshTitle(); else this.loadSettings(); });
    this.mp = new Multiplayer(this);
    this.fx.rawTelegraph = this.fx.telegraph.bind(this.fx);
    this.fx.telegraph = (x, z, r, dur, color) => {
      if (this.mp.active && this.mp.isHost) this.mp.sendAll({ t: 'tele', x, z, r, dur, color });
      return this.fx.rawTelegraph(x, z, r, dur, color);
    };
    this.runGold = 0; this.secGold = [0, 0, 0, 0]; this.roomGold = {}; this.roomKills = {};
    this.runBanked = 0; this.bankedKeys = new Set();
    this.minisFelled = 0;
    this.deaths = 0;
    this.reserves = [];
    this.seals = new Seals(this);
    this.chests = new Chests(this);
    this.itemsLib = ItemsLib; // (the item tables, for the stash and the test scripts)
    this.weaponsLib = { ...WeaponsLib, TREES }; // (the weapons and the trees, for the test scripts)
    this.basements = new Basements(this);
    this.minimap = new Minimap(this);
    this.comboList = new ComboList(this); // (the Combos button under the bars: combolist.js)
    this.buildRun();

    this.bindUI();
    new FireTitle($('title-fire'), 'THE LAST CRUSADE');
    this.home ||= new Home(this);
    pixelMenus();
    document.querySelectorAll('.pick[data-pick]').forEach((el) => attachCardFx(el, el.dataset.pick));
    this.resize();
    addEventListener('resize', () => this.resize());
    window.visualViewport?.addEventListener('resize', () => this.resize());
    this.last = performance.now();
    requestAnimationFrame((t) => this.loop(t));
    this.hiddenTicker();
  }

  // the encounter currently being fought (mini boss or final boss), if any
  get activeEnc() { return this.encounters.find((e) => e.active) || null; }
  get bossActive() { return !!this.activeEnc; }
  get bossDefeated() { return this.encounters.find((e) => e.kind === 'boss')?.defeated; }

  enemiesAll() {
    const enc = this.activeEnc;
    return enc && enc.boss.alive ? [...this.enemies, enc.boss] : this.enemies;
  }

  // A raid: one area off the world map (regions.js), picked there (the first area by default).
  // (?chain in the address plays the old chain of rooms instead, ?dungeon the old run of three dungeons and Varek:
  // the older test scripts use them)
  newLayout() {
    const q = new URLSearchParams(location.search), night = !!(this.nightRaid && this.nightUnlocked);
    if (this.training || q.has('training')) return ['training']; // the Sanctum's training arena (modules.js TRAINING_ARENA)
    if (q.has('chain')) return pickLayout();
    if (q.has('dungeon')) return night ? 'night' : 'dungeon';
    const raid = areaOpen(AREAS[this.raidArea], this.accounts.data) ? this.raidArea : 'r1a1'; // (an area you don't have the gems for: the first)
    return { raid, night, mt: masterKills(this.accounts.data, AREAS[raid].region) }; // (mt: the master tier, the host's for a party) // (an area you don't have the gems for: the first)
  }

  // Night Raid unlocks (for the whole account) once you beat the second mini boss of a run
  get nightUnlocked() { return !!(this.accounts.user && this.accounts.data?.nightRaid); }
  refreshNight() {
    const on = this.nightUnlocked, label = `Night Raid: ${this.nightRaid && on ? 'On' : 'Off'}`;
    if (!on) this.nightRaid = false;
    for (const id of ['hm-night', 'lobby-night', 'wm-night']) {
      const b = $(id); if (!b) continue;
      if (id !== 'wm-night') b.classList.toggle('hidden', !on || (id === 'lobby-night' && !this.mp.isHost)); // (the map's own panel shows its toggle)
      b.classList.toggle('on', !!this.nightRaid);
      const lab = b.querySelector('.tile-t');
      if (lab?.plabel) lab.plabel.set(label); else if (lab) lab.textContent = label; else b.textContent = label;
    }
  }

  // Night Raid: near darkness; each player sees a 5 m cone ahead (and a faint glow round them), torches light
  // their surroundings, glowing eyes and fires show in the dark
  setNight(on) {
    // a faint cold moonlight: walls show as dark blue shapes, nothing more
    this.darkK = 0; // (a raid's dark places dim this again: darkLight)
    this.hemi.intensity = on ? 0.3 : 2.0;
    this.hemi.color.set(on ? 0x40507a : 0x9aa6c8); this.hemi.groundColor.set(on ? 0x08080a : 0x4a3a28);
    this.sun.intensity = on ? 0 : 2.0;
    this.sun.color.set(0xffd8a8); // (an area's own sun: darkLight)
    this.world.nightLight = on ? { power: 0.3, range: 0.6 } : null; // torches, braziers and bonfires: 30% as bright, 60% the reach
    this.scene.background.set(on ? 0x040508 : 0x15130f);
    this.scene.fog.color.set(on ? 0x040508 : 0x1a1712);
    const cones = on || !!this.run?.raid || !!this.training; // (a raid has dark places too: houses, basements; and a dim map lights the ground under you)
    if (cones && !this.nightLights) {
      // one cone and one glow per player (up to 3); added once, so shaders compile once
      this.nightLights = [0, 1, 2].map(() => {
        const cone = new THREE.SpotLight(0xffdcae, 0, 8, 1.05, 0.45, 1.2), glow = new THREE.PointLight(0xffc890, 0, 3.2, 1.5);
        this.scene.add(cone, cone.target, glow);
        return { cone, glow };
      });
    }
    if (!cones && this.nightLights) { for (const L of this.nightLights) this.scene.remove(L.cone, L.cone.target, L.glow); this.nightLights = null; }
  }

  updateNightLights() {
    if (!this.nightLights) return;
    const players = this.mode === 'title' ? [] : this.allPlayers(), D = this.world.dungeon;
    // how dark the map is by day (MAP_LIGHT): a dim one lights the ground under each player, a dark one gives them
    // their cone as well; a bright one neither (only its dark places do, as at night)
    const look = this.training ? 'dim' : MAP_LIGHT[this.run?.raid] || 'dim';
    this.nightLights.forEach((L, i) => {
      const p = players[i];
      // at night always; in a raid by day, wherever that player is in the dark (a house, a basement), or all the
      // time on a dark map
      const dark = !p ? 0 : this.night || D?.darkAt?.(p.pos.x, p.pos.z) || look === 'dark' ? 1 : 0;
      const ground = !p ? 0 : look !== 'bright' && !this.night ? 1 : 0;
      L.k = (L.k || 0) + (dark - (L.k || 0)) * 0.12; L.g = (L.g || 0) + (ground - (L.g || 0)) * 0.12;
      L.cone.intensity = p && p.alive !== false ? 17 * L.k : 0; L.glow.intensity = p ? Math.max(1.1 * L.k, 6 * L.g) : 0;
      L.glow.distance = 3.2 + 2.3 * L.g;
      if (!p) return;
      const f = { x: Math.sin(p.yaw), z: Math.cos(p.yaw) };
      const gy = p.pos.y || 0; // (the ground he stands on: a house up on a terrace, a cellar's sunken hall)
      L.cone.position.set(p.pos.x - f.x * 1.2, gy + 3.4, p.pos.z - f.z * 1.2); // from above and behind: lights the ground ahead, not you
      L.cone.target.position.set(p.pos.x + f.x * 4, gy, p.pos.z + f.z * 4);
      L.glow.position.set(p.pos.x, 1.4 + (p.pos.y || 0), p.pos.z);
    });
  }

  // the outlines (pixel.js): you in white, every live enemy (and boss) in red; their meshes join those layers as they
  // come and leave them when they die
  outlineLayers() {
    this.pixel.outline = this.mode === 'play' && !!this.player;
    if (!this.pixel.outline) return;
    const tag = (rig, layer) => { if (!rig?.root || rig.root.userData.olL === layer) return; const was = rig.root.userData.olL; rig.root.userData.olL = layer; rig.root.traverse((o) => { if (!o.isMesh || o === rig.shadow) return; if (was) o.layers.disable(was); if (layer) o.layers.enable(layer); }); };
    tag(this.player.rig, this.player.alive ? LAYER_YOU : 0);
    // (only enemies near enough to be on screen: each is many small meshes, and the mask draws them twice a frame)
    const P = this.player.pos;
    for (const e of [...this.enemies, ...(this.bosses || [])]) tag(e.rig, e.alive && !e.reserve && e.rig?.root?.visible !== false && Math.abs(e.pos.x - P.x) < 22 && Math.abs(e.pos.z - P.z) < 22 ? LAYER_FOES : 0);
    // (a mesh added to a rig since: a weapon swapped, a glow: picked up a little later)
    if ((this.olT = (this.olT || 0) + 1) % 30 === 0) for (const e of [this.player, ...this.enemies, ...(this.bosses || [])]) { const L = e?.rig?.root?.userData.olL; if (L) e.rig.root.traverse((o) => { if (o.isMesh && o !== e.rig.shadow) o.layers.enable(L); }); }
  }

  // a party fights 15% / 30% more regular enemies, placed near the originals
  extraSpawns(players, seed) {
    const share = extraEnemyShare(players), pool = this.world.spawns.filter((s) => s.type !== 'brute' && !FOE_TYPES[s.type]?.heavy && !s.o.reserve && !s.o.effigy && !s.o.elite);
    const r = rng(seed + 7), out = [];
    for (let i = 0, n = Math.round(pool.length * share); i < n; i++) {
      const s = pool[Math.floor(r() * pool.length)];
      for (let tries = 0; tries < 12; tries++) {
        const a = r() * Math.PI * 2, d = 1.4 + r() * 1.6, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d;
        if (!this.world.walkable(x, z, 0.5, s.mod)) continue;
        out.push({ ...s, x, z, o: { ...s.o, patrol: null } });
        break;
      }
    }
    return out;
  }

  // layout: 'dungeon' for a run of dungeons, or a list of module keys (a chain, as the tests use)
  buildRun(layout = this.newLayout(), seed = (Math.random() * 1e9) | 0, players = 1) {
    this.runSeed = seed; this.runPlayers = players;
    if (layout?.raid) {
      // a raid: one hand-built area, its shrines and its boss (city.js)
      const area = AREAS[layout.raid];
      // how many times this account (the host's, in a party: it comes with the layout) has beaten the region's master
      const mt = Math.min(3, layout.mt ?? masterKills(this.accounts.data, area.region));
      this.run = { raid: area.id, night: !!layout.night, minis: [area.boss], mt, final: area.kind === 'final' };
      this.act = 0;
      GOLD_RATE.k = REGION_GOLD[area.region] || 1; GOLD_RATE.kill = KILL_AREA[area.id] || 0; GOLD_RATE.m = MASTER_TIER.gold[mt] * (1 + bazaarPerks(this.accounts.user ? this.accounts.data : null).gold); // (a deeper region pays more, and more again once its master falls: progress.js; Krell's cut: traders.js)
      // a region's last area: the approach and its master's arena, everything as hard as the last act of the old run
      if (area.kind === 'final') { this.act = 3; return this.buildLevel(area.chain || ['bastion', 'throne'], seed, players); }
      return this.buildLevel({ dungeon: new City(seed, area, players) }, seed, players);
    }
    if (layout === 'dungeon' || layout === 'night') {
      const r = rng(mix(seed + 3)), minis = ['hask', 'vael', 'gorrath'];
      for (let i = 2; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [minis[i], minis[j]] = [minis[j], minis[i]]; }
      this.run = { minis, night: layout === 'night' };
      return this.buildAct(0);
    }
    this.run = null; this.act = 0; this.night = false; GOLD_RATE.k = 1; GOLD_RATE.kill = 0; GOLD_RATE.m = 1;
    this.buildLevel(layout, seed, players);
  }

  // act 0-2: a dungeon ending in that act's mini boss; act 3: the approach and Varek's throne
  buildAct(n) {
    this.act = n;
    const seed = this.runSeed + n * 7919;
    this.buildLevel(n < 3 ? { dungeon: new Dungeon(seed, n, this.run.minis[n], this.runPlayers) } : ['gate', 'boss'], seed, this.runPlayers);
  }

  buildLevel(layout, seed, players) {
    this.ragdolls?.clear(); this.gore?.clear(); // (the last level's dead, its severed pieces and its pools)
    for (const e of [...this.enemies, ...this.reserves]) e.remove();
    for (const b of this.bosses) b.remove();
    this.projectiles.forEach((p) => this.scene.remove(p.mesh)); this.projectiles = []; this.pfx?.clear(); this.rings = [];
    this.clearRelics();
    for (const S of this.sigils || []) this.scene.remove(S.g); this.sigils = []; // (a sigil or a laser left from the last run)
    this.deepw?.clear(); this.forgew?.clear();
    for (const B of this.beams || []) B.t = B.dur; this.updateBeams(0);
    this.clearHearts();
    this.layout = layout;
    this.portal = null;
    this.night = !!this.run?.night;
    this.setNight(this.night);
    this.world.build(layout, seed);
    // tier = mini bosses passed before a module (in a run of dungeons, the act); everything after them is stronger
    const tierAt = this.run ? () => this.act : (i) => layout.slice(0, i).filter((k) => k.startsWith('mini:')).length;
    const spawns = [...this.world.spawns, ...this.extraSpawns(players, seed)];
    // a type that brings companions (a Mirror Shade's two copies: deepfoes.js) gets them, waiting off stage
    for (const sp of [...spawns]) {
      const n = FOE_TYPES[sp.type]?.companions; if (!n) continue;
      const id = 'sh' + spawns.indexOf(sp); sp.o = { ...sp.o, shadeId: id };
      for (let k = 0; k < n; k++) spawns.push({ type: 'shadecopy', x: sp.x, z: sp.z, yaw: sp.yaw, mod: sp.mod, o: { look: sp.o.look, reserve: true, copyOf: id } });
    }
    const all = spawns.map((s) => (s.enemy = new Enemy(this, s.type, s.x, s.z, s.yaw, { ...s.o, mod: s.mod, tier: tierAt(s.mod), players, night: this.night })));
    for (const e of all) e.roam = this.world.dungeon?.roam(e.mod) ?? null;
    for (const e of all) { e.gy = e.pos.y = this.world.floorAt(e.pos.x, e.pos.z); e.rig.root.position.y = e.gy + (e.y || 0); } // (stood on the terrain from the start, not only once they wake)
    this.enemies = all.filter((e) => !e.reserve);
    this.reserves = all.filter((e) => e.reserve); // seal events call these in (seals.js)
    this.clearTotal = this.enemies.filter((e) => !e.event && !e.effigy).length; this.clearKilled = 0; this.clearPaid = false;
    this.encounters = this.world.encounters;
    this.bosses = this.encounters.map((enc) => {
      enc.boss = new Boss(this, BOSSES[enc.bossId] || BOSSES.varek, // (a final arena names its master: modules.js)
        enc.arena, enc.mod, tierAt(enc.mod), players);
      enc.boss.enc = enc;
      if (this.night) { enc.boss.maxHp = enc.boss.hp = Math.round(enc.boss.maxHp * NIGHT.hp); enc.boss.dmgScale *= NIGHT.dmg; } // bosses too, at night
      return enc.boss;
    });
    // the region's master tier: its enemies stronger, and its master himself in his second or third version
    const mt = this.run?.raid ? this.run.mt || 0 : 0;
    if (mt) for (const e of all) if (!e.effigy) {
      e.maxHp = e.hp = Math.round(e.maxHp * MASTER_TIER.hp[mt]); e.dmgScale *= MASTER_TIER.dmg[mt];
      e.spdScale *= MASTER_TIER.spd[mt]; e.atkScale *= MASTER_TIER.spd[mt];
    }
    this.boss = this.encounters.find((e) => e.kind === 'boss')?.boss || null;
    this.masterV = 1;
    if (this.run?.final && this.boss) { this.masterV = 1 + Math.min(2, mt); this.boss.setVersion(this.masterV, MASTER_VERSION[this.masterV]); }
    // stable ids shared by every device in a party; guests' copies are host-driven puppets
    this.netMap = {};
    const puppet = this.mp?.active && !this.mp.isHost;
    all.forEach((e, i) => { e.netId = i; e.puppet = puppet; this.netMap[i] = e; });
    this.bosses.forEach((b, i) => { b.netId = 1000 + i; b.puppet = puppet; this.netMap[1000 + i] = b; });
    // regular enemies carrying elemental damage: more of them the further into the run (same roll on every device)
    const er = rng(seed + 13);
    for (const e of all) e.setElems(rollElems(e.tier, er));
    // armour and resistances (defenses.js): every enemy and boss rolls its own, the same on every device
    const dr = rng(seed + 29);
    for (const e of all) e.def = e.effigy ? { armor: 0, res: {}, crit: 0, critDmg: 0 } : rollDefenses(dr, { type: e.type, elite: !!e.elite, tier: e.tier });
    for (const e of all) if (e.armorMul) e.def.armor = Math.round(e.def.armor * e.armorMul);
    for (const b of this.bosses) b.def = rollDefenses(dr, { boss: b.cfg.id, tier: b.tier });
    if (this.masterV > 1) { const D = this.boss.def, k = MASTER_VERSION[this.masterV].def; D.armor = Math.min(60, Math.round(Math.max(D.armor, 10) * k)); /* (a master with none starts from 10) */ for (const el of Object.keys(D.res || {})) D.res[el] = Math.round(D.res[el] * k); } // (a stronger version: its defences too)
    this.tokens = 0;
    this.resetEncounters();
    this.seals.setup(this.world);
    this.chests.setup(this.world);
    this.basements.setup(this.world);
    this.minimap.setup(this.world);
  }

  // the menus' music: the record in the jukebox (records.js)
  titleSong() { return currentRecord(this.accounts.user ? this.accounts.data : null).song; }

  // the share of a dungeon's enemies killed (not counting ones called in by seals)
  clearPct() { return this.clearTotal ? Math.min(100, Math.floor(this.clearKilled / this.clearTotal * 100)) : 0; }
  get areaName() { return this.world.dungeon ? this.world.dungeon.def.name : this.world.mods[0]?.name || ''; }

  // a seal calls in an enemy that was waiting off stage (the host tells the party which, and where)
  activateReserve(e, x, z) {
    if (!e.reserve) return;
    e.reserve = false;
    this.reserves = this.reserves.filter((r) => r !== e);
    this.enemies.push(e);
    e.pos.set(x, 0, z); e.home = { x, z, yaw: e.yaw }; e.rig.root.visible = true;
    this.pfx?.play('poof', e.pos.clone().setY(0.4 + (e.pos.y || 0)), { size: 1.3 });
    this.fx.burst({ x, y: 1, z }, 16, [0.6, 0.2, 0.8], 3, 0.6, 0.25);
    if (!this.isGuest) { e.alertDelay = 0.35; if (this.mp.active) this.mp.sendAll({ t: 'rsv', id: e.netId, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 }); }
  }

  // into the next act: the world is rebuilt round the party, who keep everything they carry
  enterAct(n) {
    if (!this.run || n === this.act || n > 3) return;
    this.buildAct(n);
    const p = this.player;
    p.pos.set(this.world.start.x, 0, this.world.start.z); p.lock = null; p.kb.set(0, 0, 0);
    if (!p.alive) p.revive(0.5);
    this.lastGood = null;
    this.roomGold = {}; this.roomKills = {};
    this.seenMod = n;
    this.camPos.set(p.pos.x, 14, p.pos.z + 12);
    this.ui.setProgress(n + 1, 4);
    this.audio.play('fog');
    this.audio.ambience(this.night ? 'night' : 'day', n);
    this.ui.toast(this.areaName.toUpperCase(), 3);
  }

  // the stair down out of a beaten mini boss's arena: anyone can take the party on
  descend() {
    if (!this.portal || this.act >= 3) return;
    if (this.mp.active && this.isGuest) { this.mp.send({ t: 'descend' }); return; }
    const n = this.act + 1;
    if (this.mp.active) this.mp.sendAll({ t: 'act', n });
    this.enterAct(n);
  }

  // a raid's stairs: down into a basement or back up (each player goes alone; the party sees you blink across)
  takeStair(s) {
    const p = this.player;
    p.pos.set(s.to.x, 0, s.to.z); p.vel.set(0, 0, 0); p.lock = null;
    this.lastGood = null;
    this.camPos.set(p.pos.x, 14, p.pos.z + 12); this.camLook.set(p.pos.x, 0.8 + (p.pos.y || 0), p.pos.z);
    this.audio.play('roll', 0.6);
    this.ui.toastSmall(s.name.toUpperCase());
    if (s.u) this.basements.found(s.u.k); // (marked over the building on the surface for everyone)
  }

  // in a raid's dark places (under a roof, underground) the daylight goes, as at night: you see by your cone and
  // the lamps; back out in the open it returns
  darkLight(dt) {
    const D = this.world.dungeon;
    if (!D?.darkAt || this.night) return;
    const dark = this.player && D.darkAt(this.player.pos.x, this.player.pos.z) ? D.darkness?.(this.player.pos.x, this.player.pos.z) ?? 1 : 0; // (how dark: an area can be dim rather than black)
    const k = (this.darkK = (this.darkK || 0) + (dark - (this.darkK || 0)) * Math.min(1, dt * 4));
    // an area's own daylight out in the open (D.sky: brighter, warmer or greyer than the ward's), going as it darkens
    const S = this.lighting?.sky || D.sky || {}, H = S.hemi ?? 2.0, Sn = S.sun ?? 2.0; // (the enhanced lighting's sky, where it's on)
    this.hemi.intensity = H - (H - 0.28) * k; this.sun.intensity = Sn * (1 - k);
    (this._sky ||= [new THREE.Color(0x9aa6c8), new THREE.Color(0x40507a), new THREE.Color(0x1a1712), new THREE.Color(0x040508), new THREE.Color(), new THREE.Color()]);
    this._sky[4].set(S.hemiColor ?? 0x9aa6c8); this._sky[5].set(S.fog ?? 0x1a1712);
    this.hemi.color.lerpColors(this._sky[4], this._sky[1], k);
    if (this.lighting?.sky) this.hemi.groundColor.set(S.ground);
    this.scene.fog.color.lerpColors(this._sky[5], this._sky[3], k);
    this.sun.color.set(S.sunColor ?? 0xffd8a8);
  }

  openPortal(enc) {
    const A = enc.arena, group = this.world.mods[enc.mod].group;
    const g = new THREE.Group(); g.position.set(A.x, 0, A.z);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), new THREE.MeshBasicMaterial({ color: 0x050708 }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.05; g.add(disc);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 1.95, 32), new THREE.MeshBasicMaterial({ color: 0x7ae0ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; g.add(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 7, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x7ae0ff, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 3.5; g.add(beam);
    group.add(g);
    this.portal = { x: A.x, z: A.z, g, ring };
  }

  // a raid's last shrine broken: a portal opens beside it, straight down to the boss's corridor (just short of the
  // open blast door). It's a stair like any other (city.js stairs): each player steps through on their own, and
  // everyone gets one, since the shrine breaks on every screen
  bossPortal(d) {
    const D = this.world.dungeon, u = D?.unders?.find((x) => x.kind === 'boss');
    if (!u || D.bossPortal) return;
    const w = this.world;
    let px = d.x, pz = d.z + 3.2;
    for (let t = 0; t < 16 && !w.walkable(px, pz, 0.9); t++) { const a = t / 16 * Math.PI * 2; px = d.x + Math.sin(a) * 3.4; pz = d.z + Math.cos(a) * 3.4; }
    const y = w.floorAt(px, pz), col = 0xc84aff;
    const g = new THREE.Group(); g.position.set(px, y, pz);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.15, 24), new THREE.MeshBasicMaterial({ color: 0x07030c }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.05; g.add(disc);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.45, 32), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; g.add(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.25, 6, 16, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 3; g.add(beam);
    w.root.add(g); w.extras.push(g);
    D.bossPortal = { g, ring, beam };
    w.lights.push({ x: px, y: y + 2, z: pz, color: col, power: 8, range: 9, src: {} });
    w.ambient.push({ x: px, z: pz, update: (dt, t) => { ring.material.opacity = 0.6 + Math.sin(t * 5) * 0.3; beam.rotation.y = t * 0.6; ring.rotation.z = t * 0.8; } });
    const name = D.arena?.().name || 'The boss';
    D.stairs.push({ x: px, z: pz, to: { x: u.ox, z: u.oz - 13 }, label: `Step through to ${name}`, down: true, name, u });
    this.fx.burst({ x: px, y: y + 1, z: pz }, 40, [0.8, 0.35, 1], 5, 0.9, 0.3);
    setTimeout(() => this.ui.toast('A WAY DOWN TO THE BOSS OPENS BY THE SHRINE', 3), 5400);
  }

  makeLockSprite() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.arc(32, 32, 13, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(200,40,30,1)'; g.beginPath(); g.arc(32, 32, 8, 0, Math.PI * 2); g.fill();
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
    s.scale.setScalar(0.45); s.renderOrder = 10; s.visible = false;
    this.scene.add(s);
    return s;
  }

  // ---------- UI / flow ----------
  bindUI() {
    $('resume').addEventListener('click', () => this.setPaused(false));
    $('restart').addEventListener('click', () => this.toTitle());
    const readyOr = (btn, solo) => () => {
      if (!this.mp.active) return solo();
      $(btn).disabled = true;
      this.mp.setReady();
    };
    $('again').addEventListener('click', readyOr('again', () => (this.run?.raid ? this.backToMap() : this.toTitle())));
    $('retry').addEventListener('click', readyOr('retry', () => { this.audio.unlock(); this.start(this.kind); }));
    $('go-title').addEventListener('click', () => this.toTitle());
    // after a run: solo opens the upgrade shop here; a party goes back to the room's lobby (upgrades inside)
    for (const id of ['go-lobby', 'victory-lobby']) $(id).addEventListener('click', () => this.afterRunLobby());
    $('btn-settings').addEventListener('click', () => this.openSettings());
    this.hermitage = new Hermitage(this);
    this.bazaar = new Bazaar(this);
    this.runes = new RuneRuntime(this);
    this.deepw = new DeepWeapons(this); // (the Sunless Deep's weapons at work: thrown rings, burning floors, the piston)
    this.forgew = new ForgeWeapons(this); // (the Forge Reaches': the brace, the hook's pull, signal rounds, flare walls, the storm)
    this.ragdolls = new Ragdolls(this); // (the dead go limp: ragdoll.js)
    this.gore = new Gore(this); // (blood, oil, the neck: gore.js)
    this.trainPads = new TrainPads(this); // (the training ring's summoning pads: trainpads.js)
    this.worldMap = new WorldMap(this);
    this.partyTab = new PartyTab(this);
    this.pings = new Pings(this);
    $('btn-herm').addEventListener('click', () => { this.audio.unlock(); this.hermitage.open(); });
    $('lobby-night').addEventListener('click', () => { this.nightRaid = !this.nightRaid; this.refreshNight(); });
    $('set-signout').addEventListener('click', () => { this.accounts.signOut(); this.closeSettings(); this.refreshTitle(); });
    // fullscreen has to start from a click; phones that support it also lock to landscape. Hidden where the
    // browser can't (iPhone Safari), and the label follows Esc / F11 too
    const fsOn = () => document.fullscreenElement || document.webkitFullscreenElement;
    const fsOk = document.fullscreenEnabled || document.webkitFullscreenEnabled;
    const fsLabel = () => document.querySelectorAll('[data-fs]').forEach((b) => {
      const text = fsOn() ? 'Exit Fullscreen' : 'Fullscreen', lab = b.querySelector('.tile-t'); // the home tile's label is pixel art
      if (lab?.plabel) lab.plabel.set(text); else if (lab) lab.textContent = text; else b.textContent = text;
      b.classList.toggle('hidden', !fsOk);
    });
    const toggleFs = () => {
      if (fsOn()) return (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      const el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen;
      Promise.resolve(req.call(el, { navigationUI: 'hide' }))
        .then(() => screen.orientation?.lock?.('landscape').catch(() => {}))
        .catch(() => {});
    };
    document.querySelectorAll('[data-fs]').forEach((b) => b.addEventListener('click', toggleFs));
    document.addEventListener('fullscreenchange', fsLabel);
    document.addEventListener('webkitfullscreenchange', fsLabel);
    // in fullscreen, Escape is the game's (pause) rather than the browser's way out: Chrome and Edge hand it over with
    // the Keyboard Lock (holding Escape for a moment still leaves fullscreen there); elsewhere the browser keeps it
    const escLock = () => { const kb = navigator.keyboard; if (!kb?.lock) return; if (fsOn()) kb.lock(['Escape']).catch(() => {}); else kb.unlock?.(); };
    document.addEventListener('fullscreenchange', escLock);
    document.addEventListener('webkitfullscreenchange', escLock);
    fsLabel();
    $('pause-settings').addEventListener('click', () => this.openSettings());
    $('set-back').addEventListener('click', () => this.closeSettings());
    $('set-quality').addEventListener('change', (e) => { this.settings.quality = e.target.value; this.applySettings(this.settings); this.saveSettings(); });
    $('set-reset').addEventListener('click', () => { this.applySettings(normalize()); this.saveSettings(); this.renderSettings(); });
    // graphics: a preset sets every switch; changing a switch makes it Custom (or the preset it now matches)
    document.querySelectorAll('[data-gfx]').forEach((el) => el.addEventListener('change', () => {
      const s = this.settings, k = el.dataset.gfx, v = el.value === 'true' ? true : el.value === 'false' ? false : el.value;
      if (k === 'gfx') { s.gfx = v; if (GFX_PRESETS[v]) Object.assign(s, GFX_PRESETS[v]); }
      else {
        s[k] = v;
        if (GFX_KEYS.includes(k)) s.gfx = Object.keys(GFX_PRESETS).find((p) => GFX_KEYS.every((q) => GFX_PRESETS[p][q] === s[q])) || 'custom';
      }
      this.applySettings(s); this.saveSettings(); this.renderSettings();
    }));
    document.querySelectorAll('[data-set]').forEach((el) => {
      el.addEventListener('input', () => {
        this.settings[el.dataset.set] = el.value / 100;
        el.nextElementSibling.textContent = el.value + '%';
        this.applySettings(this.settings);
        if (el.dataset.set === 'sfx' || el.dataset.set === 'master') { this.audio.unlock(); this.audio.play('hit', 0.6); }
      });
      el.addEventListener('change', () => this.saveSettings());
    });
    // in a room, Leave keeps the lobby open; outside one, Back closes it
    $('lobby-back').addEventListener('click', () => {
      if (this.mp.code) { this.mp.leave(); $('lobby-err').textContent = ''; this.renderLobby(); } else this.ui.show('lobby', false);
    });
    const tryNet = (fn) => fn().catch((e) => this.lobbyError(e.message));
    $('lobby-create').addEventListener('click', () => tryNet(() => this.mp.create(this.lobbyKind)));
    $('lobby-joinbtn').addEventListener('click', () => tryNet(() => this.mp.join($('lobby-input').value.trim(), this.lobbyKind)));
    $('lobby-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('lobby-joinbtn').click(); });
    $('lobby-start').addEventListener('click', () => this.pickPartyArea()); // (the host picks where on the world map first)
    // stay in the room but walk the Sanctum; the party tab (partytab.js) has a Lobby button back
    $('lobby-home').addEventListener('click', () => {
      this.ui.show('lobby', false);
      if (this.mode === 'lobby') this.mode = 'title'; // (back from a party run)
      if (!this.hermitage.active) this.hermitage.open(this.lobbyKind);
    });
    $('lobby-shop').addEventListener('click', () => { this.treeUI.open(); });
    this.skinMenu = new SkinMenu(this);
    this.treeUI = new TreeUI(this);
    this.layoutEditor = new LayoutEditor(this);
    $('lobby-skins').addEventListener('click', () => this.skinMenu.open(this.lobbyKind));
    $('lobby-settings').addEventListener('click', () => this.openSettings());
    $('lobby-copy').addEventListener('click', () => {
      navigator.clipboard?.writeText(this.mp.code || '').then(() => { $('lobby-copy').textContent = 'Copied'; setTimeout(() => { $('lobby-copy').textContent = 'Copy'; }, 1500); }, () => {});
    });
    $('chat-form').addEventListener('submit', (e) => {
      e.preventDefault();
      if (this.mp.chat($('chat-input').value)) $('chat-input').value = '';
    });
    document.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => {
      // a locked Spellsword opens Upgrades, where it can be bought without leaving the room
      if (b.dataset.pick === 'mage' && !this.accounts.data?.upgrades.mage) { this.treeUI.open('mage'); return; }
      this.lobbyKind = b.dataset.pick; if (this.mp.code) this.mp.setKind(this.lobbyKind); this.renderLobby();
    }));
    $('shop-back').addEventListener('click', () => { this.ui.show('shop', false); this.refreshTitle(); this.renderLobby(); });
    $('acct-back').addEventListener('click', () => { this.ui.show('account', false); if (this.hermitage) this.hermitage.pending = false; });
    const auth = async (fn) => {
      try {
        await fn($('acct-user').value.trim(), $('acct-pass').value);
        $('acct-pass').value = '';
        this.ui.show('account', false); this.refreshTitle();
      } catch (e) { $('acct-err').textContent = e.message; }
    };
    $('acct-form').addEventListener('submit', (e) => { e.preventDefault(); auth((u, p) => this.accounts.signIn(u, p)); });
    $('acct-signup').addEventListener('click', () => auth((u, p) => this.accounts.signUp(u, p)));
    this.refreshTitle();
    const pr = $('prompt');
    const tapPrompt = (e) => { e.preventDefault(); this.input.pressed.add('interact'); };
    pr.addEventListener('touchstart', tapPrompt, { passive: false });
    pr.addEventListener('click', tapPrompt);
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.mode === 'play') this.setPaused(true); });
    // browsers hold sound back until the first tap or key: the title theme starts there
    const firstGesture = () => {
      this.audio.unlock();
      if (!this.audio.ctx) return;
      if (this.mode === 'title' || this.mode === 'lobby') this.audio.titleMusic(this.titleSong());
      for (const ev of ['click', 'touchend', 'keydown']) removeEventListener(ev, firstGesture, true);
    };
    for (const ev of ['click', 'touchend', 'keydown']) addEventListener(ev, firstGesture, true);
    // resume audio on any touch (iOS suspends it when backgrounded)
    addEventListener('touchstart', () => this.audio.ctx && this.audio.ctx.state !== 'running' && this.audio.unlock(), { passive: true });
  }

  // the world map (worldmap.js) over the Sanctum: pick an area and the raid begins
  openWorldMap() {
    this.audio.unlock();
    this.worldMap.open((id) => { this.raidArea = id; this.hermitage.begin(); });
  }
  // a party's host picks the region and area on the world map (over the lobby or the end screen); Deploy starts the
  // party's raid there, Back leaves things as they were. The others are told the host is choosing
  pickPartyArea() {
    const m = this.mp;
    if (!m.isHost || m.members.length < 2) return;
    this.audio.unlock();
    m.sendAll({ t: 'picking' });
    this.worldMap.open((id) => { this.raidArea = id; m.startRun(); }, () => m.sendAll({ t: 'picking', off: 1 }), { over: true });
  }
  // a guest: what the host is up to
  hostPicking(on) {
    const t = on ? 'The host is choosing where to raid…' : '';
    if (!this.mp.code) return;
    if ($('lobby-wait')) $('lobby-wait').textContent = on ? t : 'Waiting for the host to start';
    if (on) { $('ready-status').textContent = t; $('victory-ready').textContent = t; }
  }
  backToMap() {
    this.toTitle();
    this.hermitage.open(this.kind);
    if (this.hermitage.active) this.openWorldMap();
  }

  get isGuest() { return this.mp.active && !this.mp.isHost; }

  // every player in the run: this device's plus teammates
  allPlayers() { return this.mp.active ? [this.player, ...this.mp.peers.values()] : [this.player]; }

  // the weapon and evolution a character fights with (weapons.js); a guest has the starting weapon
  loadoutFor(kind) { return this.accounts.user && this.accounts.data ? loadout(this.accounts.data, kind) : { weapon: BASE_WEAPON[kind], evo: null }; }

  targetOf(e) {
    let best = this.player, bd = Infinity;
    for (const p of this.allPlayers()) {
      if (!p.alive || p.veilT > 0 || p.veiled) continue; // (Ghost Veil: unseen)
      const d = e.distTo(p);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  startParty(kind, layout, seed, players) { this.ui.show('lobby', false); this.start(kind, { layout, seed, players }); }

  start(kind, party = null) {
    this.pings?.clear();
    if (this.hermitage?.active) this.hermitage.close(false);
    if (this.player) this.player.remove();
    this.overShown = false;
    this.kind = kind;
    if (party) this.training = false;
    if (party) this.buildRun(party.layout, party.seed, party.players); else this.buildRun();
    this.waitingOnParty = false; this.reviving = null;
    this.respawnAt = this.run ? { ...this.world.start } : { x: 0, z: this.training ? -4 : -2.5 };
    this.player = new Player(this, kind, this.respawnAt.x, this.respawnAt.z, this.accounts.user ? treeStats(kind, this.accounts.data) : {});
    this.runes.attach(this.player, this.player.runeL); // (its socketed runes in play: runes.js)
    this.runGold = 0; this.minisFelled = 0; this.secGold = [0, 0, 0, 0]; this.roomGold = {}; this.roomKills = {};
    this.runBanked = 0; this.bankedKeys = new Set();
    this.raidLoot = {}; this.lootDone = false; this.bossFelled = false; // (a raid's materials: in the stash the moment you pick them up)
    if (this.run?.raid) this.placeRelics(); else this.clearRelics();
    this.pouchOpen = false; this.renderPouch();
    this.ui.setRunGold(0);
    $('run-gold').title = 'Gold banked to your account this run';
    if (this.accounts.data && !this.training) { this.accounts.data.stats.runs++; this.accounts.save(); }
    this.ui.setBoons([]);
    this.ui.setProgress(1, this.run ? 4 : this.world.mods.length);
    $('progress').classList.toggle('hidden', !!this.run?.raid || !!this.training);
    $('restart').textContent = this.training ? 'Back to the Sanctum' : 'Quit to Title';
    document.querySelector('#victory .banner').textContent = 'THE LAST SENTINEL FALLS';
    this.minimap.el.classList.toggle('touch', this.input.isTouch);
    this.ui.show('gameover', false); this.ui.show('reward', false);
    this.lastGood = null;
    this.seenMod = 0;
    this.deaths = 0;
    this.startTime = this.time;
    this.mode = 'play';
    this.audio.ambience(this.night ? 'night' : 'day', this.act);
    this.ui.setMaxHp(this.player.maxHp, this.player.maxSt);
    this.ui.hp.snap(1); this.ui.st.snap(1);
    $('b-special').textContent = { block: 'BLOCK', parry: 'PARRY', fire: 'FIRE', guard: 'GUARD', dash: 'DASH', sigil: 'SIGIL' }[this.player.c.special] || 'SPECIAL';
    $('b-heavy').textContent = kind === 'mage' ? 'BOLT' : 'R2';
    document.querySelector('.bar.mn').classList.toggle('hidden', kind !== 'mage');
    this.ui.show('menu', false); this.ui.show('hud'); this.ui.show('victory', false); this.ui.show('death', false);
    this.ui.show('touch', this.input.isTouch);
    this.camPos.set(this.player.pos.x, 14, this.player.pos.z + 12);
    this.ui.toast((this.night ? 'NIGHT RAID · ' : '') + this.areaName.toUpperCase(), 3);
    this.input.reset();
  }

  toTitle() {
    this.mode = 'title'; this.training = false;
    this.pings.clear();
    $('retry').textContent = 'Try Again'; $('again').textContent = 'Play Again';
    if (this.mp.active || this.mp.code) this.mp.leave();
    this.audio.titleMusic(this.titleSong());
    this.ui.show('pause', false); this.ui.show('victory', false); this.ui.show('death', false);
    this.ui.show('gameover', false); this.ui.show('reward', false);
    this.ui.show('hud', false); this.ui.show('touch', false); this.ui.show('menu');
    this.ui.prompt(null);
    this.ui.enemyBars([]);
    this.refreshTitle();
    if (this.accounts.user) this.hermitage.open(this.kind); // back to the hideout
  }

  setPaused(v) {
    // a party keeps running: the menu just opens over the game
    if (this.mp.active) { this.ui.show('pause', v); return; }
    if (v && this.mode !== 'play') return;
    if (!v && this.mode !== 'paused') return;
    this.mode = v ? 'paused' : 'play';
    this.ui.show('pause', v);
    this.input.reset();
    if (!v) this.audio.unlock();
  }

  // put every unbeaten encounter back to its pre-fight state
  resetEncounters() {
    for (const enc of this.encounters) {
      enc.active = false;
      if (enc.defeated) {
        this.world.setGate(enc.gateIn, true, false);
        if (enc.gateOut) this.world.setGate(enc.gateOut, true, false);
        continue;
      }
      enc.boss.reset();
      this.world.setGate(enc.gateIn, !enc.sealed, true); // fog you can walk through (a dungeon's door stays shut until its seals break)
      if (enc.gateOut) this.world.setGate(enc.gateOut, false, true);
    }
    this.ui.show('boss', false);
    this.audio.stopMusic();
    this.projectiles.forEach((p) => this.scene.remove(p.mesh)); this.projectiles = []; this.pfx?.clear();
    this.rings = []; this.clearHearts();
  }

  startEncounter(enc) {
    enc.active = true;
    if (this.mp.active && this.mp.isHost) this.mp.sendAll({ t: 'enc', i: this.encounters.indexOf(enc) });
    // the whole party is pulled in when the fog closes
    const p = this.player, A = enc.arena;
    if (Math.hypot(p.pos.x - A.x, p.pos.z - A.z) > A.r - 1) { p.pos.set(A.x, 0, A.z + A.r - 3); this.lastGood = null; this.camPos.set(p.pos.x, 14, p.pos.z + 12); }
    this.world.setGate(enc.gateIn, false, true);
    this.audio.play('fog');
    enc.boss.wake();
    $('boss-name').textContent = enc.boss.name;
    this.ui.show('boss');
    this.ui.boss.snap(1);
    this.audio.startMusic(enc.boss?.cfg?.music || (enc.kind === 'mini' ? enc.bossId : 'varek'));
    setTimeout(() => enc.active && this.audio.play('roar', enc.kind === 'mini' ? 0.5 : 0.8), 1200);
  }

  // ---------- settings (per account; guests keep them on this device) ----------
  loadSettings() {
    const key = this.accounts.user || '';
    if (this.settingsFor === key && this.settings) return;
    this.settingsFor = key;
    // an account starts from defaults; guests use this device's settings
    this.applySettings(this.accounts.user ? normalize(this.accounts.data?.settings) : loadGuest());
  }

  applySettings(s) {
    this.settings = s;
    this.input.setBinds(s.binds);
    this.audio.setVolumes({ master: s.master, music: s.music, sfx: s.sfx, team: s.team });
    this.fx.shakeMul = s.shake;
    this.lighting?.configure(s);
    const root = document.documentElement.style;
    root.setProperty('--touch-size', s.touchSize); root.setProperty('--touch-opacity', s.touchOpacity);
    if (!this.layoutEditor?.layout) applyLayout(s.touchLayout);
    if (this.camera) this.resize();
    const b = s.binds, k = (a) => b[a].filter(Boolean).map(keyLabel).join('/') || '—';
    $('kb-help').innerHTML = `<b>Keyboard:</b> ${k('up')} ${k('left')} ${k('down')} ${k('right')} move · ${k('sprint')} sprint · ${k('roll')} roll · ${k('attack')} attack · ${k('heavy')} heavy · ${k('special')} block/parry · ${k('heal')} inject · ${k('lock')} lock-on · ${k('interact')} interact · ${k('ping')} ping (hold: wheel) · ${k('summon')} summon (rune) · ${k('runebuff')} rune buff · ${k('chat')} party chat · ${k('pause')} pause`;
  }

  saveSettings() {
    if (this.accounts.user) { this.accounts.data.settings = this.settings; this.accounts.save(); } else saveGuest(this.settings);
  }

  openSettings() {
    this.renderSettings();
    syncRanges();
    $('set-signout').classList.toggle('hidden', !this.accounts.user || this.mode !== 'title');
    this.ui.show('settings');
  }

  closeSettings() {
    this.input.capture = null;
    this.ui.show('settings', false);
  }

  renderSettings() {
    const s = this.settings;
    $('set-owner').textContent = this.accounts.user ? `Saved to ${this.accounts.displayName}'s account` : 'Guest: saved on this device only. Sign in to keep them on your account.';
    $('set-quality').value = s.quality;
    document.querySelectorAll('[data-gfx]').forEach((el) => { el.value = String(s[el.dataset.gfx]); });
    document.querySelectorAll('[data-set]').forEach((el) => {
      const k = el.dataset.set;
      el.value = Math.round(s[k] * 100);
      el.nextElementSibling.textContent = el.value + '%';
    });
    const wrap = $('binds');
    wrap.innerHTML = '';
    for (const [a, label] of ACTIONS) {
      const name = document.createElement('div'); name.textContent = label; wrap.appendChild(name);
      for (const slot of [0, 1]) {
        const btn = document.createElement('button');
        const code = s.binds[a][slot];
        btn.textContent = keyLabel(code);
        btn.classList.toggle('empty', !code);
        btn.addEventListener('click', () => this.captureBind(btn, a, slot));
        wrap.appendChild(btn);
      }
    }
  }

  // wait for the next key / mouse button; a key already used elsewhere moves here
  captureBind(btn, action, slot) {
    if (this.input.capture) return;
    btn.textContent = 'Press a key…'; btn.classList.add('wait');
    // safe to listen right away: this click's own mouse press has already happened
    {
      this.input.capture = (code) => {
        this.input.capture = null;
        const b = this.settings.binds;
        if (code === 'Escape') return this.renderSettings();
        if (code === 'Backspace' || code === 'Delete') b[action][slot] = '';
        else {
          for (const [a] of ACTIONS) b[a] = b[a].map((c) => (c === code ? '' : c));
          b[action][slot] = code;
        }
        this.applySettings(this.settings); this.saveSettings(); this.renderSettings();
      };
    }
  }

  refreshTitle() {
    this.loadSettings();
    const A = this.accounts;
    // the old upgrade shop became skill trees: its spending comes back once as gold
    // gold from before the numbers grew ×10 (scale.js): first, so later refunds are already in the new size
    if (A.user && A.data && migrateNumbers(A.data)) A.save();
    if (A.user && A.data && !A.data.treeMigrated) {
      const back = migrateUpgrades(A.data);
      A.save();
      if (back) setTimeout(() => this.ui.toast(`SKILL TREES ARE HERE · ◆ ${back} REFUNDED`, 4), 300);
    }
    if (A.user && A.data && !(A.data.treeV >= TREE_VERSION)) {
      const back = migrateTree(A.data);
      A.save();
      if (back) setTimeout(() => this.ui.toast(`SKILL TREES REBUILT · ◆ ${back} REFUNDED`, 4), 300);
    }
    // every weapon, every evolution and every rune unlocked for joeandre (asked for 2026-11-13 / 11-14: testing them)
    if (A.user === 'joeandre' && A.data) {
      const W = WeaponsLib.armoury(A.data); let added = false;
      for (const [id, w] of Object.entries(WeaponsLib.WEAPONS)) {
        if (w.region && !W.owned[id]) { W.owned[id] = 1; added = true; }
        if (w.evo && !W.evos[w.evo.id]) { W.evos[w.evo.id] = 1; added = true; }
      }
      for (const id of Object.keys(RUNES)) if (!ownsRune(A.data, id)) { grantRune(A.data, id); added = true; }
      // and every gem of the March, so every area and Varek's door are open (asked for 2026-11-15: playing them), and
      // Brother Vesk's stall open without beating Varek (traders.js traderKeys)
      A.data.gems ||= {};
      for (const g of ['gem_hask', 'gem_vael', 'gem_gorrath', 'gem_lampking', 'gem_borer', 'gem_hierophant']) if (!A.data.gems[g]) { A.data.gems[g] = 1; added = true; }
      // and the Sunless Deep open without beating Varek (asked for 2026-11-26: "just do it all")
      A.data.regionKeys ||= {};
      if (!A.data.regionKeys.r2) { A.data.regionKeys.r2 = 1; added = true; }
      // and the Forge Reaches while it's still being built: on his map, the Vigil Line open without the Crucible, and
      // Oskarr's, the Abbess's and the Armourer's gems so every area of it is open, the Heart too (asked for 2026-12-07)
      A.data.preview ||= {};
      if (!A.data.preview.r3) { A.data.preview.r3 = 1; added = true; }
      if (!A.data.regionKeys.r3) { A.data.regionKeys.r3 = 1; added = true; }
      for (const g of ['gem_oskarr', 'gem_abbess', 'gem_armourer']) if (!A.data.gems[g]) { A.data.gems[g] = 1; added = true; }
      A.data.traderKeys ||= {};
      if (!A.data.traderKeys.vesk) { A.data.traderKeys.vesk = 1; added = true; }
      for (const k of ['kettle', 'sorrow', 'krell', 'tobias']) if (!A.data.traderKeys[k]) { A.data.traderKeys[k] = 1; added = true; }
      if (!A.data.exchange) { A.data.exchange = 1; added = true; } // (the Bazaar's Exchange, open)
      // and every piece of the Sunless Deep's armour (asked for 2026-11-26)
      A.data.cosmetics ??= { pieces: [], colors: [] };
      for (const [k, sl, id] of DEEP_PIECES) { const key = pieceKey(k, sl, id); if (!A.data.cosmetics.pieces.includes(key)) { A.data.cosmetics.pieces.push(key); added = true; } }
      // and every node of all three skill trees (asked for 2026-12-04): the travel nodes two thirds Strength (health),
      // a third Dexterity (stamina), the resistance ones split evenly over the four elements. Once (joeTree), so what he
      // changes afterwards stays
      if (!A.data.joeTree) {
        A.data.tree ||= {}; A.data.treePick ||= {};
        for (const kind of ['knight', 'rogue', 'mage']) {
          const T = TREES[kind], ids = [...T.nodes.keys()].filter((id) => id !== 'start');
          A.data.tree[kind] = ids;
          const pick = (A.data.treePick[kind] = {});
          const travel = ids.map((id) => T.nodes.get(id)).filter((n) => n.role === 'travel');
          travel.filter((n) => !n.res).forEach((n, i) => { pick[n.id] = i % 3 === 2 ? 'dex' : 'str'; });
          travel.filter((n) => n.res).forEach((n, i) => { pick[n.id] = RES_PICKS[i % RES_PICKS.length]; });
        }
        A.data.joeTree = 1; added = true;
      }
      if (added) A.save();
    }
    // skins became outfits: every kill so far is an emerald, unlocked skins became pieces and colours
    if (A.user && A.data && !A.data.cosmeticsV1) {
      const em = migrateCosmetics(A.data);
      A.save();
      if (em) setTimeout(() => this.ui.toast(`THE CUSTOMIZER IS HERE · ${em} EMERALDS FROM YOUR KILLS`, 4.5), 900);
    }
    $('acct-name').textContent = A.user ? A.displayName : '';
    $('acct-gold').textContent = A.user ? `◆ ${A.data.gold}` : '';
    this.refreshNight();
    // signed out: only the sign-in tile; signed in: the menu (or the character select, if that was open)
    this.home ||= new Home(this); // (bindUI refreshes the title before the constructor gets here)
    this.home.setGold(A.user ? A.data.gold : null);
    this.home.show(!A.user ? 'out' : this.home.view === 'out' ? 'in' : this.home.view);
    // signing in from the Hermitage tile carries on into the Hermitage
    if (this.hermitage) {
      this.hermitage.refresh();
      if (!A.user && this.hermitage.active) this.hermitage.close(); // signed out: back to the title
      if (A.user && this.hermitage.pending) { this.hermitage.pending = false; this.ui.show('account', false); this.hermitage.open(); }
    }
  }



  // gold goes into the current section of the run (sections end at each mini boss)
  addRunGold(n, a) {
    if (this.isGuest) return; // the host keeps the party's pot
    this.runGold += n;
    this.secGold[Math.min(3, this.minisFelled)] += n;
    if (this.mp.active) this.mp.sendAll({ t: 'gold', n: this.runGold, s: this.secGold });
    if (a) this.statusPopup(a, `+${n}`, '#e8c25a');
  }

  // kills fill the room's pot; it pays out when the room is cleared
  onEnemyKilled(e) {
    // Second Wind (Knight notable): a kill heals the one who landed it
    const p = this.player, kh = p?.tree?.killHeal;
    if (kh && p.alive && e.lastHitBy === p) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * kh / 100);
    if (this.isGuest || e.trainee) return; // (one called in on a training pad: worth nothing)
    // solo: your kill. A party shares each room's kills when it's cleared (see openRoom)
    if (this.mp.active) this.roomKills[e.mod] = (this.roomKills[e.mod] || 0) + 1;
    else if (!e.effigy) this.creditKill(e);
    // gold for the kill (progress.js), the same for everyone in the party; Night Raid doubles half of them
    let n = e.vanished ? 0 : killGold(e); // (a held circle's leftovers fade away: no gold or hearts)
    if (this.night && n && Math.random() < 0.5) n *= 2;
    if (n) { this.earnKill(n, e); if (this.mp.active) this.mp.sendAll({ t: 'kgold', n, id: e.netId }); }
    // a third of enemies drop a heart (the host decides and tells the party)
    if (!e.effigy && !e.vanished && Math.random() < HEART_CHANCE) {
      const id = `h${this.heartN = (this.heartN || 0) + 1}`;
      this.spawnHeart(e.pos.x, e.pos.z, id);
      if (this.mp.active) this.mp.sendAll({ t: 'heart', x: e.pos.x, z: e.pos.z, id });
    }
    if (this.world.dungeon && !e.event && !e.effigy) {
      this.clearKilled++;
      if (this.mp.active) this.mp.sendAll({ t: 'prog', k: this.clearKilled });
      if (this.clearKilled >= this.clearTotal) this.fullClear();
    }
  }

  // ---------- hearts ----------
  // a red pixel heart that bobs where an enemy fell; walk over it (when hurt) to heal HEART_HEAL. In a party the
  // first to reach it takes it
  heartTex() {
    if (this._heartTex) return this._heartTex;
    const rows = ['.##...##.', '####.####', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'];
    const c = document.createElement('canvas'); c.width = 11; c.height = 10; const x = c.getContext('2d');
    rows.forEach((r, y) => [...r].forEach((ch, i) => { if (ch !== '#') return; x.fillStyle = '#5a0a0e'; x.fillRect(i + 1, y + 1, 1, 1); }));
    rows.forEach((r, y) => [...r].forEach((ch, i) => { if (ch !== '#') return; x.fillStyle = (y < 2 && i < 3) ? '#ff9a9a' : '#e0202a'; x.fillRect(i, y, 1, 1); }));
    const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
    return (this._heartTex = t);
  }
  spawnHeart(x, z, id) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.heartTex(), transparent: true, depthWrite: false }));
    s.scale.set(0.55, 0.5, 1); s.position.set(x, 0.6 + this.world.floorAt(x, z), z); this.scene.add(s);
    this.hearts.push({ id, x, z, s, t: Math.random() * 6 });
  }
  takeHeart(id, net = false) {
    const i = this.hearts.findIndex((h) => h.id === id);
    if (i < 0) return;
    const [h] = this.hearts.splice(i, 1);
    this.scene.remove(h.s); h.s.material.dispose();
    if (!net && this.mp.active) this.mp.sendAll({ t: 'heartTaken', id });
  }
  clearHearts() { for (const h of this.hearts || []) { this.scene.remove(h.s); h.s.material.dispose(); } this.hearts = []; }
  updateHearts(dt) {
    const p = this.player;
    for (const h of [...this.hearts]) {
      h.t += dt; h.s.position.y = 0.6 + Math.sin(h.t * 3) * 0.12;
      if (!p?.alive || p.hp >= p.maxHp || Math.hypot(p.pos.x - h.x, p.pos.z - h.z) > 1.1) continue;
      const got = Math.min(HEART_HEAL, p.maxHp - p.hp);
      p.hp += got;
      this.statusPopup(p, `+${Math.round(got)}`, '#ff6a6a');
      this.audio.play('heal', 0.6);
      this.fx.burst({ x: h.x, y: 0.7, z: h.z }, 10, [1, 0.3, 0.3], 2.5, 0.6, 0.15);
      this.takeHeart(h.id);
    }
  }

  // a kill's gold (solo all of it; in a party everyone gets a share of every kill), banked at once
  earnKill(n, e) {
    const share = this.mp.active ? partyShare(this.runPlayers || this.mp.members.length || 2) : 1, g = Math.round(n * share);
    if (!g) return;
    this.runBanked += g;
    this.ui.setRunGold(this.runBanked);
    if (e) this.statusPopup(e, `+${g}`, '#e8c25a');
    const A = this.accounts;
    if (A.data) {
      A.data.gold += g; A.data.stats.goldEarned += g;
      clearTimeout(this.goldSave); this.goldSave = setTimeout(() => A.save(), 1500); // (saved a moment after the last kill)
    }
  }

  // every enemy in the dungeon dead: emeralds for everyone
  fullClear(net = false) {
    if (this.clearPaid) return;
    this.clearPaid = true; this.clearKilled = this.clearTotal;
    if (!net && this.mp.active) this.mp.sendAll({ t: 'clear100' });
    this.addEmeralds(FULL_CLEAR_EMERALDS);
    this.ui.toast(`SECTOR PURGED · +${FULL_CLEAR_EMERALDS} EMERALDS`, 3.5);
    this.audio.play('victory');
  }

  addEmeralds(n) {
    const d = this.accounts.data;
    if (!d || !this.accounts.user) return;
    cosmetics(d).emeralds += n;
    this.ui.emeralds?.(d.emeralds);
    this.accounts.save();
  }

  // the killing blow earns that player emeralds (the host tells teammates about theirs); a boss is worth 2
  creditKill(e) {
    const k = e.lastHitBy;
    if (k === this.player) { this.addKill(1, !!e.isBoss); this.bazaarKill(e.type); }
    else if (k?.pid && this.mp.active) this.mp.send({ t: 'kill', boss: !!e.isBoss, type: e.type }, k.pid);
  }

  // a kill of yours counts toward a trader's hunt (traders.js); a finished hunt gets a word on screen
  bazaarKill(type) {
    const d = this.accounts.data;
    if (!d || !this.accounts.user || !type) return;
    const T = noteKill(d, type);
    if (T) { this.ui.toastSmall?.(`${T.name}'s hunt is done: hand it in at the Bazaar`); this.audio.play('uiTick', 1); }
    this.accounts.save();
  }

  // ---------- the Bazaar's relics: hidden in a raid area while a trader's quest wants one (traders.js) ----------
  // each by one of the area's supply drums (somewhere new each raid), a glint and a faint pillar of light marking it;
  // walk over it to take it (straight into the stash, kept if you fall)
  placeRelics() {
    this.clearRelics();
    const d = this.accounts.data, want = this.accounts.user ? relicsWanted(d, this.run?.raid) : [], spots = [...(this.chests?.drums || [])];
    for (const id of want) {
      if (!spots.length) break;
      const D = spots.splice(Math.floor(Math.random() * spots.length), 1)[0].def, a = Math.random() * Math.PI * 2, x = D.x + Math.cos(a) * 0.9, z = D.z + Math.sin(a) * 0.9;
      const g = new THREE.Group(); g.position.set(x, this.world.floorAt(x, z), z);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), new THREE.MeshBasicMaterial({ color: 0xc890ff })); gem.position.y = 0.55; gem.scale.y = 1.4; g.add(gem);
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 3.2, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xb070ff, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); pillar.position.y = 1.6; g.add(pillar);
      this.scene.add(g);
      this.relics.push({ id, x, z, g, gem, t: Math.random() * 6 });
    }
  }
  clearRelics() { for (const R of this.relics || []) this.scene.remove(R.g); this.relics = []; }
  updateRelics(dt) {
    const p = this.player;
    for (const R of [...(this.relics || [])]) {
      R.t += dt; R.gem.rotation.y += dt * 2; R.gem.position.y = 0.55 + Math.sin(R.t * 2.5) * 0.08;
      if (Math.random() < dt * 6) this.fx.add.spawn({ x: R.x + (Math.random() - 0.5) * 0.3, y: 0.3, z: R.z + (Math.random() - 0.5) * 0.3, vy: 1.2, life: 0.8, size: 0.1, size1: 0.02, r: 0.8, g: 0.6, b: 1, alpha: 0.9 });
      if (!p?.alive || Math.hypot(p.pos.x - R.x, p.pos.z - R.z) > 1.0) continue;
      this.scene.remove(R.g); this.relics.splice(this.relics.indexOf(R), 1);
      this.addLoot({ [R.id]: 1 }); this.lootFeed({ [R.id]: 1 });
      this.ui.toast(`${ITEMS[R.id].name.toUpperCase()} FOUND`, 2.5); this.audio.play('heal', 0.7);
      this.fx.burst({ x: R.x, y: 0.6, z: R.z }, 24, [0.8, 0.6, 1], 3, 0.7, 0.2);
    }
  }

  // kills: counted per character, and each one is an emerald (a boss, 2) to spend in the customizer
  addKill(add = 1, boss = false) {
    const d = this.accounts.data, kind = this.kind;
    if (!d || !this.accounts.user || add <= 0) return;
    d.kills = d.kills || {};
    d.kills[kind] = (d.kills[kind] || 0) + add;
    cosmetics(d).emeralds += add * (boss ? 2 : 1);
    this.ui.emeralds?.(d.emeralds);
  }

  // the outfit a character wears ({} for guests: the default look)
  equippedOutfit(kind) { return this.accounts.user && this.accounts.data ? wornOutfit(cosmetics(this.accounts.data), kind) : {}; }

  sameRoom(e, p) {
    const m = this.world.moduleAt(p.pos.x, p.pos.z).i;
    return e.roam ? e.roam.has(m) : m === e.mod;
  }

  // open a room's exit once all of its enemies are dead (host / solo decide). In a dungeon there are no exits:
  // each chamber pays its gold once everything in it (and anything its seal might still call in) is dead
  stepRooms() {
    if (this.world.dungeon) {
      for (const m of this.world.mods) {
        if (m.cleared || (!m.cell && !m.zone) || this.enemies.some((e) => e.alive && e.mod === m.i) || this.reserves.some((e) => e.mod === m.i)) continue;
        m.cleared = true;
        const n = this.roomGold[m.i] || 0, k = this.roomKills[m.i] || 0;
        this.roomGold[m.i] = 0; this.roomKills[m.i] = 0;
        if (!n && !k) continue;
        if (n) this.addRunGold(n);
        this.openRoom(m.i, n, k);
        if (this.mp.active) this.mp.sendAll({ t: 'room', i: m.i, n, k });
      }
      return;
    }
    for (const m of this.world.mods) {
      const g = this.world.gates['exit' + m.i];
      if (!g || g.open || this.enemies.some((e) => e.alive && e.mod === m.i)) continue;
      const n = this.roomGold[m.i] || 0;
      this.roomGold[m.i] = 0;
      if (n) this.addRunGold(n);
      const k = this.roomKills[m.i] || 0;
      this.roomKills[m.i] = 0;
      this.openRoom(m.i, n, k);
      if (this.mp.active) this.mp.sendAll({ t: 'room', i: m.i, n, k });
    }
  }

  openRoom(i, n, kills = 0) {
    this.world.setGate('exit' + i, true, false);
    // party: the room's kills are split evenly (rounded up) for everyone's skins
    if (kills && this.mp.active && !this.bankedKeys.has('kills' + i)) {
      this.bankedKeys.add('kills' + i);
      this.addKill(Math.ceil(kills / Math.max(1, this.mp.members.length || this.allPlayers().length)));
    }
    this.bankNow(n, 'room' + this.act + ':' + i);
    if (this.world.dungeon) { if (n) this.ui.toastSmall(`Chamber cleared · ◆ +${n}`); return; }
    this.ui.toast(`AREA CLEARED${n ? ` · ◆ +${n} ${this.accounts.user ? 'banked' : '(guest: not saved)'}` : ''}`, 2.5);
    this.audio.play('fog');
  }

  // gold is kept on the account the moment it is earned (room clear / boss); each
  // reward is keyed so a repeated message can never pay twice
  bankNow(n, key) {
    if (!n || this.bankedKeys.has(key)) return 0;
    this.bankedKeys.add(key);
    this.runBanked += n;
    this.ui.setRunGold(this.runBanked);
    const A = this.accounts;
    if (A.data) {
      A.data.gold += n;
      A.data.stats.goldEarned += n;
      A.data.stats.bestArea = Math.max(A.data.stats.bestArea, this.seenMod + 1);
      A.save();
    }
    return n;
  }

  // one enemy fights each player; everyone else that has noticed them waits its turn
  assignEngagement() {
    const fighting = this.enemies.filter((e) => e.alive && !e.puppet && e.state !== 'idle' && e.state !== 'sit' && e.state !== 'return' && e.state !== 'dead');
    const taken = new Set(), now = this.time;
    for (const p of this.allPlayers()) {
      if (!p.alive) continue;
      const mine = fighting.filter((e) => !taken.has(e) && this.targetOf(e) === p);
      if (!mine.length) continue;
      const hitByMe = mine.filter((e) => now - (e.lastHitBy[p.uid] ?? -99) < 2.5).sort((a, b) => b.lastHitBy[p.uid] - a.lastHitBy[p.uid])[0];
      const current = mine.find((e) => e.engagedTo === p.uid && e.distTo(p) < 9);
      const pick = hitByMe || current || mine.reduce((a, b) => (a.distTo(p) <= b.distTo(p) ? a : b));
      taken.add(pick); pick.engagedTo = p.uid;
    }
    for (const e of this.enemies) {
      const was = e.engaged;
      e.engaged = taken.has(e);
      if (!e.engaged) { e.engagedTo = null; if (was) e.watchCd = e.watchGap(); }
    }
  }

  // No checkpoints: death ends the run (banked gold is already safe on the account).
  // In a party you go down instead; the run ends only when everyone is down.
  onPlayerDeath() {
    this.deaths++;
    this.audio.play('death');
    if (this.mp.active) {
      this.ui.toast('YOU ARE DOWN', 3);
      this.mp.sendAll({ t: 'down' });
      this.mp.checkWipe();
      return;
    }
    this.gameOver();
  }

  gameOver() {
    if (this.overShown) return;
    this.overShown = true;
    this.audio.stopMusic(2);
    this.audio.ambience(null);
    this.ui.show('reward', false);
    this.ui.show('death');
    const s = Math.round(this.time - this.startTime);
    const felled = this.encounters.filter((e) => e.defeated).map((e) => e.boss.name.split(',')[0]);
    setTimeout(() => {
      if (this.mode === 'title') return;
      this.ui.show('death', false);
      this.mode = 'over';
      $('gameover-title').textContent = 'The run has ended';
      if (this.accounts.data) { this.accounts.data.stats.bestArea = Math.max(this.accounts.data.stats.bestArea, this.seenMod + 1); this.accounts.save(); }
      const res = this.commitLoot();
      $('gameover-stats').innerHTML = [
        `Banked this run: ◆ ${this.runBanked}${this.accounts.user ? '' : ' (guest: not saved)'}`,
        this.run?.raid ? `Fell in ${this.areaName} · shrines broken ${Math.min(3, this.seals.broken)}/3<br>Materials found: ${res && countItems(res.kept) ? itemsText(res.kept) : 'none'}${res && countItems(res.kept) && !this.accounts.user ? ' (guest: not saved)' : ''}` : this.run ? `Reached ${this.areaName} (${this.act + 1} of 4)` : `Reached area ${this.seenMod + 1} of ${this.world.mods.length} — ${this.world.mods[this.seenMod].name}`,
        `Bosses felled: ${felled.length ? felled.join(', ') : 'none'}`,
        `Boons: ${this.player.boonList.length ? this.player.boonList.map((x) => BOONS[x.key].name + (x.n > 1 ? ' ×' + x.n : '')).join(', ') : 'none'}`,
        `Time ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`,
      ].join('<br>');
      this.ui.show('hud', false); this.ui.show('touch', false);
      this.showRetry();
      this.ui.show('gameover');
    }, 3400);
  }

  // ---------- party ----------
  // a revive costs every player 10% of their max health for the rest of the run
  onRevive(pid) {
    const p = this.player;
    p.maxHp = Math.max(1, Math.round(p.maxHp * 0.9));
    p.hp = Math.min(p.hp, p.maxHp);
    this.ui.setMaxHp(p.maxHp, p.maxSt);
    if (pid === this.mp.id) p.revive(0.5);
    else { const r = this.mp.peers.get(pid); if (r) r.alive = true; }
    this.ui.toast('REVIVED · ALL LOSE 10% MAX HEALTH', 2.5);
    this.audio.play('heal');
  }

  startRevive(target) {
    this.player.endVeil?.(); // (Ghost Veil: reaching for a fallen teammate shows you)
    this.reviving = { pid: target.pid, t: 1.5 };
    this.player.setState('rest');
  }

  stepRevive(dt) {
    const R = this.reviving, p = this.player;
    if (!R) return;
    const tg = this.mp.peers.get(R.pid);
    if (p.state !== 'rest' || !tg || tg.alive) { this.reviving = null; return; }
    if ((R.t -= dt) <= 0) {
      this.reviving = null;
      this.mp.sendAll({ t: 'revive', pid: R.pid });
      this.onRevive(R.pid);
      p.setState('move');
    }
  }

  resumeParty() {
    this.waitingOnParty = false;
    this.ui.prompt(null);
    this.mode = 'play';
    this.last = performance.now();
  }

  // run-end button: Try Again alone; in a party everyone readies up
  showRetry() {
    const party = this.mp.active;
    $('retry').textContent = party ? 'Ready Up' : 'Try Again';
    $('retry').disabled = false;
    $('ready-status').textContent = '';
    $('again').textContent = party ? 'Ready Up' : this.run?.raid ? 'Back to Map' : 'Play Again';
    $('go-lobby').textContent = $('victory-lobby').textContent = party ? 'Lobby & Skill Trees' : 'Skill Trees';
    $('go-lobby').classList.toggle('hidden', !party && !this.accounts.user);
    $('victory-lobby').classList.toggle('hidden', !party && !this.accounts.user);
    $('again').disabled = false;
    $('victory-ready').textContent = '';
    this.mp.ready.clear();
  }

  afterRunLobby() {
    this.audio.titleMusic(this.titleSong());
    if (!this.mp.active) { this.treeUI.open(this.kind); return; }
    this.mode = 'lobby';
    for (const s of ['gameover', 'victory', 'death', 'reward', 'hud', 'touch']) this.ui.show(s, false);
    this.ui.prompt(null); this.ui.enemyBars([]);
    this.ui.show('menu');
    this.refreshTitle();
    this.openLobby();
  }

  renderReady(n, total) {
    const text = n < 0 ? 'Everyone else left. Go back to the title to start a new room.' : `${n} of ${total} ready`;
    $('ready-status').textContent = text; $('victory-ready').textContent = text;
  }

  // ---------- lobby ----------
  openLobby() {
    this.lobbyKind = this.lobbyKind || 'knight';
    $('lobby-err').textContent = '';
    this.renderLobby();
    this.ui.show('lobby');
  }

  lobbyError(e) { $('lobby-err').textContent = e; }

  renderLobby() {
    const m = this.mp, inRoom = !!m.code;
    const esc = (s) => String(s).replace(/[<&>"]/g, '');
    $('lobby-join').classList.toggle('hidden', inRoom);
    $('lobby-chat').classList.toggle('hidden', !inRoom);
    $('lobby-party').classList.toggle('hidden', !inRoom);
    $('lobby-coderow').classList.toggle('hidden', !inRoom);
    $('lobby-code').textContent = m.code || '';
    const slots = m.members.map((x) => `<div class="member k-${esc(x.kind)}"><span class="mname">${esc(x.name)}</span><span class="mclass">${CHAR_NAMES[x.kind] || ''}</span>${x.id === m.host ? '<span class="tag">Host</span>' : ''}${x.id === m.id ? '<span class="tag you">You</span>' : ''}</div>`);
    while (inRoom && slots.length < 3) slots.push('<div class="member open"><span class="mname">Open slot</span></div>');
    $('lobby-members').innerHTML = slots.join('');
    $('lobby-start').classList.toggle('hidden', !m.isHost);
    this.refreshNight();
    $('lobby-start').disabled = m.members.length < 2;
    $('lobby-back').textContent = inRoom ? 'Leave Room' : 'Back';
    $('lobby-home').classList.toggle('hidden', !inRoom || !this.accounts.user);
    $('lobby-wait').textContent = !inRoom ? '' : m.isHost ? (m.members.length < 2 ? 'Share the code. Needs 2 or 3 players.' : 'Everyone ready? Start when you are.') : 'Waiting for the host to start';
    const mageOpen = !!this.accounts.data?.upgrades.mage;
    document.querySelectorAll('[data-pick]').forEach((b) => {
      b.classList.toggle('on', b.dataset.pick === this.lobbyKind);
      b.classList.toggle('locked', b.dataset.pick === 'mage' && !mageOpen);
      b.setAttribute('aria-pressed', b.dataset.pick === this.lobbyKind);
    });
    const lock = document.querySelector('[data-pick="mage"] > span'); // (the name above is a pixel label)
    lock.textContent = mageOpen ? 'Hits build mana · cryo lance & plasma' : 'Locked · tap to unlock in Skill Trees';
    this.renderChat();
  }

  renderChat() {
    const log = $('chat-log');
    const atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 30;
    log.replaceChildren(...this.mp.chatLog.map((l) => {
      const d = document.createElement('div');
      d.className = 'chat-line' + (l.sys ? ' sys' : '') + (l.me ? ' me' : '');
      if (!l.sys) { const n = document.createElement('b'); n.textContent = l.name; d.append(n, ' '); }
      d.append(l.text);
      return d;
    }));
    if (atEnd) log.scrollTop = log.scrollHeight;
    this.partyTab?.render();
  }

  onPartyClosed(reason, wasRunning = true) {
    this.ui.show('lobby', false);
    if (this.mode !== 'title' && wasRunning) { this.toTitle(); }
    if (reason) { this.renderLobby(); this.ui.show('lobby'); this.lobbyError(reason); }
  }

  // After a mini boss: pick one of three power-ups, or rest (full HP + flasks).
  offerReward() {
    const p = this.player;
    this.mode = 'reward';
    this.input.reset();
    const cards = rollBoons().map((k) => ({ key: k, name: BOONS[k].name, color: BOONS[k].color, desc: BOONS[k].desc(p) }));
    cards.push({ key: 'rest', rest: true, name: 'Rest', desc: `Restore all vital function (${Math.round(p.hp)}/${p.maxHp}) and refill your injectors (${p.flasks}/${p.maxFlasks}).` });
    this.ui.showReward(cards, (k) => this.claimReward(k), '');
    $('cashout').classList.add('hidden'); // gold is banked as you go, so there is nothing to cash out
  }

  claimReward(k) {
    const p = this.player;
    if (k === 'rest') {
      p.hp = p.maxHp; p.st = p.maxSt; p.flasks = p.maxFlasks;
      this.audio.play('bonfire');
      this.fx.burst({ x: p.pos.x, y: 1 + (p.pos.y || 0), z: p.pos.z }, 30, [1, 0.75, 0.35], 3, 0.9, 0.22);
    } else {
      BOONS[k].apply(p);
      const e = p.boonList.find((x) => x.key === k);
      if (e) e.n++; else p.boonList.push({ key: k, n: 1 });
      this.ui.setMaxHp(p.maxHp, p.maxSt);
      this.ui.setBoons(p.boonList.map((x) => ({ tag: BOONS[x.key].tag, color: BOONS[x.key].color, n: x.n })));
      this.audio.play('heal');
      this.fx.burst({ x: p.pos.x, y: 1 + (p.pos.y || 0), z: p.pos.z }, 30, [1, 0.9, 0.6], 3, 0.9, 0.22);
    }
    if (this.mp.active) {
      this.mode = 'wait';
      this.waitingOnParty = true;
      this.ui.prompt('Waiting for the party…');
      if (this.isGuest) this.mp.send({ t: 'picked' }); else this.mp.checkPicks();
      return;
    }
    this.mode = 'play';
    this.last = performance.now();
  }

  // A boss's drop and its section bonus bank straight away. The host works out the
  // amounts and sends them (`net`) so every device banks exactly the same.
  bossPayout(enc, net) {
    const section = enc.kind === 'mini' ? this.minisFelled : 3;
    // a boss pays everyone in the party its full drop (double at night)
    let drop;
    if (net && this.isGuest) drop = net.drop || 0;
    else if (enc.kind !== 'mini' && FINAL_GOLD[this.run?.raid]) { drop = FINAL_GOLD[this.run.raid] * MASTER_VERSION[this.masterV || 1].gold * (this.night ? 2 : 1); this.addRunGold(drop, enc.boss); } // (its own drop, not scaled by the region's rate)
    else { drop = Math.round((enc.kind === 'mini' ? MINI_GOLD[section] : BOSS_GOLD) * (this.night ? 2 : 1) * GOLD_RATE.k); this.addRunGold(drop, enc.boss); }
    this.bankNow(drop, 'boss' + this.encounters.indexOf(enc));
    return { drop, bonus: 0 };
  }

  onBossDeath(boss, net = null) {
    const enc = boss.enc;
    if (enc.defeated) return;
    if (this.mp.active) this.addKill(1, true); // a boss counts once for everyone in the party (2 emeralds each)
    else this.creditKill(boss);
    enc.defeated = true;
    enc.active = false;
    this.audio.stopMusic(3);
    this.fx.addShake(0.8);
    this.slow = 1.6;
    if (enc.kind === 'mini') {
      const pay = this.bossPayout(enc, net);
      this.minisFelled++;
      if (this.minisFelled >= 2 && this.accounts.user && this.accounts.data && !this.accounts.data.nightRaid) {
        this.accounts.data.nightRaid = true; this.accounts.save();
        setTimeout(() => this.ui.toast('NIGHT RAID UNLOCKED', 3), 4800);
      }
      this.announceBossDeath(enc, pay);
      if (enc.raid) { this.raidComplete(enc); return; } // a raid ends with its boss
      // the way on opens right away (in a dungeon: a stair down in the arena); fanfare, then the reward choice
      this.world.setGate(enc.gateIn, true, false);
      if (enc.gateOut) this.world.setGate(enc.gateOut, true, false);
      if (enc.dungeon && this.act < 3) this.openPortal(enc);
      if (this.mp.active && !this.player.alive && this.mode === 'play') {
        this.player.revive(0.5);
        this.mp.sendAll({ t: 'up' });
        this.ui.toast('BACK ON YOUR FEET', 2);
      }
      setTimeout(() => {
        if (this.mode !== 'play' || !this.player.alive) return;
        this.audio.play('victory');
        this.audio.calm();
        this.ui.toast('THE HERETIC IS PURGED', 2);
        this.ui.show('boss', false);
        setTimeout(() => this.mode === 'play' && this.player.alive && this.offerReward(), 1300);
      }, 2000);
      return;
    }
    this.audio.ambience(null);
    // nothing left can hurt the player once Varek falls
    this.projectiles.forEach((p) => this.scene.remove(p.mesh)); this.projectiles = []; this.pfx?.clear(); this.rings = [];
    const pay = this.bossPayout(enc, net);
    this.announceBossDeath(enc, pay);
    if (this.accounts.data) {
      const st = this.accounts.data.stats;
      if (this.run?.raid) { const d = this.accounts.data; d.raids = d.raids || {}; d.raids[this.run.raid] = (d.raids[this.run.raid] || 0) + 1; } // (the region's master: its pin gets its tick)
      // a region's master comes back stronger next time (to his third version), and his region pays more
      if (this.run?.final) { const who = enc.boss.name.split(',')[0].replace(/ I+$/, '').toUpperCase(); setTimeout(() => this.ui.toast(this.masterV < 3 ? `${who} WILL RETURN STRONGER · HIS REGION PAYS MORE` : `${who} FALLS AT HIS STRONGEST`, 4), 3000); }
      // Varek's five unique runes, one of each type (runes.js), the first time he falls
      // the Kilnfather's five, the first time he falls
      if (this.accounts.user && enc.boss?.cfg?.id === 'kilnfather' && KILN_RUNES.some((id) => !ownsRune(this.accounts.data, id))) {
        for (const id of KILN_RUNES) grantRune(this.accounts.data, id);
        setTimeout(() => this.ui.toast('THE KILNFATHER\'S FIVE RUNES ARE YOURS · socket them in your tree', 4), 5200);
      }
      if (this.accounts.user && enc.boss?.cfg?.id === 'ferrum' && FERRUM_RUNES.some((id) => !ownsRune(this.accounts.data, id))) {
        for (const id of FERRUM_RUNES) grantRune(this.accounts.data, id);
        setTimeout(() => this.ui.toast('SAINT FERRUM\'S FIVE RUNES ARE YOURS · socket them in your tree', 4), 5200);
      }
      if (this.accounts.user && enc.boss?.cfg?.id === 'varek' && VAREK_RUNES.some((id) => !ownsRune(this.accounts.data, id))) {
        for (const id of VAREK_RUNES) grantRune(this.accounts.data, id);
        setTimeout(() => this.ui.toast('VAREK\'S FIVE RUNES ARE YOURS · socket them in your tree', 4), 5200);
      }
      st.wins++;
      st.winsBy = st.winsBy || {}; st.winsBy[this.kind] = (st.winsBy[this.kind] || 0) + 1;
      this.accounts.save();
    }
    const goldLine = `Banked this run: ◆ ${this.runBanked}${pay.bonus ? ` (incl. ×3 bonus ◆ ${pay.bonus})` : ''}${this.accounts.user ? '' : ' (guest: not saved)'}`;
    setTimeout(() => {
      this.audio.play('victory');
      const s = Math.round(this.time - this.startTime);
      $('victory-stats').innerHTML = `Time ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}  ·  ${CHAR_NAMES[this.kind]}<br>${goldLine}<br>Boons: ${this.player.boonList.map((x) => BOONS[x.key].name + (x.n > 1 ? ' ×' + x.n : '')).join(', ') || 'none'}`;
      this.showRetry();
      this.ui.show('victory');
      this.ui.show('boss', false);
      this.world.setGate(enc.gateIn, true, false);
      // a region's master, beaten for the first time by this character: a strength to carry on (regionbuffs.js)
      const region = AREAS[this.run?.raid]?.region;
      if (this.accounts.user && needsPick(this.accounts.data, this.kind, region)) showPick(this, this.kind, region, CHAR_NAMES[this.kind]);
    }, 2600);
  }

  // the raid's boss is dead: its gem (or, once you have it, extra gold), and a way out opens in the pit. The raid goes
  // on until you leave through a door (extract) or quit
  raidComplete(enc) {
    this.world.setGate(enc.gateIn, true, false);
    this.projectiles.forEach((p) => this.scene.remove(p.mesh)); this.projectiles = []; this.pfx?.clear(); this.rings = [];
    if (this.mp.active && !this.player.alive && this.mode === 'play') { this.player.revive(0.5); this.mp.sendAll({ t: 'up' }); }
    this.bossFelled = true;
    const d = this.accounts.data, gem = gemFor(enc.bossId);
    let line = '';
    if (d) {
      d.raids = d.raids || {}; d.raids[this.run.raid] = (d.raids[this.run.raid] || 0) + 1;
      d.gems = d.gems || {};
      // its gem, every time: carry as many as you like (Brother Vesk buys the spares)
      if (gem) { const had = d.gems[gem] || 0; d.gems[gem] = had + 1; line = had ? `ANOTHER ${ITEMS[gem].name.toUpperCase()} · YOU CARRY ${had + 1}` : `${ITEMS[gem].name.toUpperCase()} TAKEN`; }
      this.accounts.save();
    } else if (gem) line = `${ITEMS[gem].name.toUpperCase()} (guest: not saved)`;
    // a way out opens in the middle of the pit
    const A = enc.arena, group = this.world.mods[enc.mod].group, g = new THREE.Group(); g.position.set(A.x, 0, A.z);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.8, 32), new THREE.MeshBasicMaterial({ color: 0x5aff7a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; g.add(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.5, 7, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x5aff7a, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 3.5; g.add(beam);
    group.add(g);
    this.world.dungeon.exits.push({ x: A.x, z: A.z, label: 'Climb out of the pit' });
    setTimeout(() => {
      if (this.mode !== 'play') return;
      this.audio.play('victory'); this.audio.calm();
      this.ui.show('boss', false);
      this.ui.toast(`THE HERETIC IS PURGED${line ? ' · ' + line : ''} · A WAY OUT OPENS`, 4);
    }, 2000);
  }

  // the raid's haul (what you picked up, already in the stash), once, for the end screens
  commitLoot() {
    if (!this.run?.raid || this.lootDone) return null;
    this.lootDone = true;
    const d = this.accounts.data;
    if (d && this.accounts.user) { restockAll(d); this.accounts.save(); } // (the Bazaar's traders restock after every raid)
    return { kept: { ...(this.raidLoot || {}) } };
  }

  // picked up in a raid (a chest, a drum): straight into the stash, kept even if you fall; the pouch lists this raid's haul
  addLoot(items) {
    addItems(this.raidLoot ||= {}, items);
    const d = this.accounts.data;
    if (d) { d.items = addItems(d.items || {}, items); this.accounts.save(); }
    this.renderPouch();
  }

  // what you just got: big lines with each item's icon, in its rarity's colour, that fade after a few seconds
  lootFeed(items) {
    const feed = (this.feedEl ||= Object.assign(document.createElement('div'), { id: 'loot-feed' }));
    if (!feed.isConnected) $('hud').append(feed);
    const list = Object.entries(items).sort((a, b) => ItemsLib.tierOf(b[0]) - ItemsLib.tierOf(a[0]));
    for (const [id, n] of list) {
      const it = ITEMS[id], col = ItemsLib.itemTier(id).color, line = document.createElement('div');
      line.className = 'lf-line r-' + it.rarity; line.style.color = col;
      line.append(ItemsLib.iconEl(id, 2), Object.assign(document.createElement('span'), { textContent: `+${n} ${it.name}` }));
      feed.append(line);
      setTimeout(() => line.classList.add('out'), 3800);
      setTimeout(() => line.remove(), 4500);
    }
    while (feed.children.length > 7) feed.firstChild.remove();
    this.audio.play('uiTick', 0.8);
  }

  // ---------- the pouch: what you carry in a raid (I, or the POUCH button) ----------
  togglePouch(v) {
    const el = this.pouchEl();
    this.pouchOpen = v ?? !this.pouchOpen;
    el.classList.toggle('hidden', !this.pouchOpen);
    this.renderPouch();
  }
  pouchEl() {
    if (this._pouch) return this._pouch;
    const el = document.createElement('div'); el.id = 'pouch'; el.className = 'hidden';
    el.innerHTML = '<div class="pc-h"><span>Pouch</span><button id="pc-close">✕</button></div><div id="pc-safe"></div><div id="pc-list"></div><div id="pc-worth"></div>';
    $('hud').append(el);
    el.querySelector('#pc-close').addEventListener('click', (e) => { e.stopPropagation(); this.togglePouch(false); });
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    const btn = document.createElement('button'); btn.id = 'pouch-btn'; btn.className = 'mini-btn'; btn.textContent = 'POUCH';
    btn.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); this.togglePouch(); });
    // (beside the Combos button, so the combo list drops down under both instead of under the pouch)
    const row = $('combo-hud'); if (row) row.insertBefore(btn, row.children[1]); else $('hud').append(btn);
    pxButton(btn, 'rust', 2);
    return (this._pouch = el);
  }
  renderPouch() {
    const el = this.pouchEl(), raid = !!this.run?.raid;
    $('pouch-btn').classList.toggle('hidden', !raid);
    if (!raid) { el.classList.add('hidden'); this.pouchOpen = false; }
    const n = countItems(this.raidLoot);
    $('pouch-btn').textContent = n ? `POUCH ${n}` : 'POUCH';
    if (!this.pouchOpen) return;
    const list = Object.entries(this.raidLoot || {}).filter(([, k]) => k > 0)
      .sort((a, b) => ItemsLib.tierOf(b[0]) - ItemsLib.tierOf(a[0]));
    $('pc-safe').textContent = this.accounts.user ? 'Found this raid. Already in your stash, kept even if you fall.' : 'Found this raid (guest: not saved).';
    $('pc-list').replaceChildren(...(list.length ? list.map(([id, k]) => {
      const it = ITEMS[id], R = ItemsLib.itemTier(id), row = document.createElement('div');
      row.className = 'pc-row'; row.style.borderColor = R.color; ItemsLib.twinkle(row, id);
      row.append(ItemsLib.iconEl(id, 2), Object.assign(document.createElement('span'), { className: 'pc-n', textContent: it.name }), Object.assign(document.createElement('span'), { className: 'pc-k', textContent: `×${k}` }), Object.assign(document.createElement('span'), { className: 'pc-v', textContent: `◆ ${ItemsLib.itemValue(id) * k}` }));
      row.querySelector('.pc-n').style.color = R.color;
      return row;
    }) : [Object.assign(document.createElement('div'), { className: 'pc-empty', textContent: 'Empty. Smash drums and open chests.' })]));
    $('pc-worth').textContent = list.length ? `Worth ◆ ${list.reduce((s, [id, k]) => s + ItemsLib.itemValue(id) * k, 0)}` : '';
  }

  // out through a door (the camp gate, or the pit once the boss is dead)
  extract() {
    if (!this.run?.raid || (this.mode !== 'play' && this.mode !== 'wait')) return;
    const res = this.commitLoot() || { kept: {} };
    this.mode = 'over';
    this.audio.play(this.bossFelled ? 'victory' : 'fog'); this.audio.stopMusic(1); this.audio.ambience(null);
    const s = Math.round(this.time - this.startTime), n = countItems(res.kept);
    document.querySelector('#victory .banner').textContent = this.bossFelled ? `${this.areaName.toUpperCase()} IS PURGED` : `OUT OF ${this.areaName.toUpperCase()}`;
    $('victory-stats').innerHTML = [
      `${CHAR_NAMES[this.kind]}  ·  Time ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}  ·  shrines ${Math.min(3, this.seals.broken)}/3${this.bossFelled ? '  ·  boss slain' : ''}`,
      `Materials found: ${n ? itemsText(res.kept) : 'none'}${n && !this.accounts.user ? ' (guest: not saved)' : ''}`,
      `Banked this raid: ◆ ${this.runBanked}${this.accounts.user ? '' : ' (guest: not saved)'}`,
    ].join('<br>');
    for (const k of ['hud', 'touch', 'boss', 'reward']) this.ui.show(k, false);
    this.ui.prompt(null);
    this.showRetry();
    this.ui.show('victory');
  }

  announceBossDeath(enc, pay) {
    if (this.mp.active && this.mp.isHost) this.mp.sendAll({ t: 'bossdead', i: this.encounters.indexOf(enc), ...pay });
  }

  // ---------- combat resolution ----------
  // a host's enemy says it hit us: only if, from where the host had it, we really are in its reach here (the host
  // judged it against where it last saw us, a moment old, so a roll out of reach would still have been hit)
  netHitFair(e, h, d) {
    const p = this.player;
    if (d.x == null || !p) return true;
    const real = { x: e.pos.x, z: e.pos.z, yaw: e.yaw };
    e.pos.x = d.x; e.pos.z = d.z; e.yaw = d.y;
    const slack = { ...h, range: (h.range || 0) + NET_SLACK, radius: (h.radius || 0) + NET_SLACK, arc: (h.arc || 0) + 0.35 };
    const ok = e.hitTest(slack, p) && this.world.lineClear(d.x, d.z, p.pos.x, p.pos.z);
    e.pos.x = real.x; e.pos.z = real.z; e.yaw = real.yaw;
    return ok;
  }

  resolveHit(att, tg, h, def) {
    const info = { // (moves are written at the old size: scale.js)
      dmg: h.dmg * NUM, poise: h.poise, knock: h.knock, srcPos: att.pos, attacker: att, hit: h,
      parryable: !!(h.parry ?? def.parry), unblockable: !!def.unblockable,
    };
    if (att !== this.player) { info.dmg *= att.dmgScale || 1; info.elems = att.elems; info.buildMul = att.elemBuild ?? 1; }
    // Ghost Veil: the first strike out of hiding is always a backstab, a critical hit for triple damage (with the
    // Wrist Blade it's the knife in the neck: player.js neckStab)
    if (att === this.player && att.veilStrike) {
      info.dmg *= VEIL.backstab; info.backstab = true;
      this.statusPopup(tg, 'BACKSTAB', '#ff4a3a'); this.vfx('redCrit', tg.pos.clone().setY(1.2 + (tg.pos.y || 0)));
    }
    if (h.pctHp) { info.dmg = (tg.maxHp || 100) * h.pctHp; info.elems = null; } // a share of the target's health, pure force (the hold burst)
    // an enemy's critical hit (its rolled chance and bonus: defenses.js)
    else if (att !== this.player) { const cm = critRoll(att.def?.crit, att.def?.critDmg); if (cm > 1) { info.dmg *= cm; info.crit = true; } }
    if (att === this.player && def.comboMove) info.combo = true; // a combo hit: can hold a weak enemy (hold.js)
    if (tg.isRemote) { this.mp.send({ t: 'dmg', id: att.netId, k: att.atkKey, i: def.hits.indexOf(h), x: Math.round(att.pos.x * 100) / 100, z: Math.round(att.pos.z * 100) / 100, y: Math.round(att.yaw * 100) / 100 }, tg.pid); return; }
    const hp = new THREE.Vector3(tg.pos.x, 1.1 * tg.rig.root.scale.y + (tg.pos.y || 0), tg.pos.z);
    const dir = new THREE.Vector3(tg.pos.x - att.pos.x, 0, tg.pos.z - att.pos.z).normalize();
    if (tg === this.player) {
      const r = tg.receive(info);
      if (r === 'parry') {
        att.onParried();
        this.audio.play('parry');
        this.mp.event({ k: 'parry' });
        if (tg.evo === 'redRiposte') { this.ui.redFlash(); tg.rig.flash(1, 0.1, 0.1); tg.instantRiposte(att); }
        const w = tg.rig.tipL ? tg.rig.tipL.getWorldPosition(new THREE.Vector3()) : hp;
        this.fx.sparks(w, null, 26, [1, 0.95, 0.7]);
        this.pfx.play('parry', w);
        this.hitstop(0.12); if (tg.evo !== 'redRiposte') this.slow = 0.35;
        this.fx.addShake(0.4);
      } else if (r === 'perfect') {
        // a Templar's perfect block: a blow that could be parried staggers its attacker briefly (bosses a little longer)
        if (h.parry ?? def.parry) att.onParried(att.isBoss ? PERFECT.bossStagger : PERFECT.stagger);
        this.audio.play('parry'); this.audio.play('clang', 0.7);
        this.mp.event({ k: 'parry' });
        const s = tg.rig.shield ? tg.rig.shield.getWorldPosition(new THREE.Vector3()) : hp;
        this.fx.sparks(s, dir.clone().negate(), 22, [1, 0.75, 0.3]);
        this.pfx.play('block', s, { dir: dir.clone().negate() });
        this.statusPopup(tg, 'PERFECT BLOCK', '#ffb040');
        this.hitstop(0.08); this.fx.addShake(0.3);
      } else if (r === 'block' || r === 'guardbreak') {
        this.audio.play('clang');
        this.mp.event({ k: 'block' });
        const s = tg.rig.shield ? tg.rig.shield.getWorldPosition(new THREE.Vector3()) : hp;
        this.fx.sparks(s, dir.clone().negate(), 14);
        this.pfx.play('block', s, { dir: dir.clone().negate() });
        this.hitstop(0.05); this.fx.addShake(r === 'guardbreak' ? 0.6 : 0.25);
        if (r === 'guardbreak') this.audio.play('bigHit');
      } else if (r === 'hit') {
        this.audio.play(h.knock === 'heavy' ? 'bigHit' : 'hurt');
        this.mp.event({ k: 'hurt', heavy: h.knock === 'heavy' });
        this.fx.blood(hp, dir, 12);
        this.pfx.play('hurt', hp, { dir });
        this.hitstop(h.knock === 'heavy' ? 0.1 : 0.07);
        this.fx.addShake(h.knock === 'heavy' ? 0.7 : 0.4);
        if (info.crit) this.critTaken(tg);
      }
      if (h.knockback && (r === 'hit' || r === 'block') && !tg.comboArmored() && !tg.chargeArmored()) tg.kb.copy(dir).multiplyScalar(h.knockback); // (no shove mid-combo or mid charge)
      return;
    }
    if (att === this.player) {
      // skill tree: flat damage, knife and counter bonuses, stun buildup
      // the weapon is physical; the tree and Infusions add each damage type
      const T = att.tree || {};
      let mul = att.dmgMul * (att.c.caster ? 1 + (T.knifeDmg || 0) / 100 : 1) * (def === att.c.attacks.guardCounter ? 1 + (T.counter || 0) / 100 : 1);
      // notables and keystones (skilltree.js)
      const heavyMove = !!(def.finisher || def.heavyHit || def === att.c.attacks.heavy);
      mul *= this.treeMul(T, att, tg);
      if (T.finisherPct && def.finisher) mul *= 1 + T.finisherPct / 100;
      if (T.headsman) mul *= heavyMove ? 1.4 : 0.8;
      if (T.spellblade && att.c.caster) mul *= 0.8; // Spellblade: the knife is weaker
      info.parts = scaleParts(playerParts(T, att.statusLv, info.dmg), mul);
      // some combo moves turn part of the weapon's physical damage into an element (Rimeblade, Shatter: frost)
      if (def.convert) for (const [k, sh] of Object.entries(def.convert)) { info.parts[k] = (info.parts[k] || 0) + info.parts.phys * sh; info.parts.phys *= 1 - sh; }
      if (T.emberOath) { info.parts.fire = (info.parts.fire || 0) + info.parts.phys * 0.5 * (1 + (T.firePct || 0) / 100); info.parts.phys *= 0.5; } // Ember Oath: half the steel burns
      for (const [k, m] of Object.entries(this.elemMul(T))) if (info.parts[k]) info.parts[k] *= m; // Plaguelord, Pyromania, Rime Heart
      if (T.counterSt && def === att.c.attacks.guardCounter) att.st = Math.min(att.maxSt, att.st + T.counterSt);
      // the target's armour and resistances (defenses.js); its status build-up is cut by the full resistance
      const mit = enemyMitigate(info.parts, tg.def);
      info.parts = mit.parts; info.buildParts = mit.build;
      // your critical hit: +50% and the tree's crit damage, build-up too
      const cm = critRoll(T.critChance, T.critPower);
      if (cm > 1) { info.parts = scaleParts(info.parts, cm); info.buildParts = scaleParts(info.buildParts, cm); info.crit = true; }
      info.dmg = sumParts(info.parts);
      // a combo staggers each enemy at most once
      if ((def.comboMove || att.cmb) && att.cmbStag?.has(tg)) info.poise = 0;
      info.poise *= 1 + (T.stun || 0) / 100;
    }
    const hp0 = tg.hp;
    const r = tg.receive(info);
    if (r === 'none') return;
    if (r === 'stagger' && att === this.player && (def.comboMove || att.cmb)) att.cmbStag?.add(tg);
    if (att === this.player && att.cmbDepth && (def.comboMove || att.cmb)) att.cmbHit?.add(att.cmbDepth); // (a combo move that landed)
    const heavy = def.heavyHit, dealt = tg.puppet ? info.dmg : Math.max(0, hp0 - tg.hp);
    if (att === this.player) this.deepw?.landed(att, tg, def); // (the Pit-Breaker's Overpressure counts its swings that land)
    const shown = scaleParts(info.parts || { phys: info.dmg }, info.dmg > 0 ? dealt / info.dmg : 0);
    this.dmgPops(tg, shown, info.crit ? 'critical' : heavy ? 'heavy' : 'me');
    if (info.crit) { this.audio.play('bigHit', 0.7); this.fx.addShake(0.2); }
    if (att === this.player && att.c.caster) att.mana = Math.min(att.maxMana, att.mana + MANA_PER_HIT + (att.tree?.manaHit || 0)); // knife hits only
    if (att === this.player && tg.alive) this.applyStatus(tg, info.buildParts || info.parts, BUILD_PER_DMG);
    this.audio.play(heavy ? 'bigHit' : 'hit', 0.9);
    // a blade squirts it out of them (gore.js: blood, a machine's oil, the dummy's straw), more the harder it bit; a
    // blunt blow or an enemy's only a little
    const blade = !!(att.c?.weapon && BLADES.has(att.c.weapon) && tg.maxHp);
    this.mp.event({ k: 'hit', id: tg.netId, heavy: !!heavy, d: packParts(shown), b: blade ? 1 : 0 });
    this.gore.spray(hp, dir, blade ? Math.round(10 + Math.min(24, 60 * dealt / tg.maxHp) + (heavy ? 6 : 0)) : heavy ? 8 : 5, tg, blade ? 1 : 0.6);
    // the last blow of a slashing combo can take a piece off (gore.js)
    if (att === this.player && def.finisher && h === def.hits[def.hits.length - 1]) this.gore.tryMaim(att, tg, def, h, dealt, dir);
    // the Templar's blows: a flash, streaking sparks, a shock ring (fx3d.js); everyone else's: the pixel spark
    if (att === this.player && att.kind === 'knight') this.fx3d.impact(hp, dir, { heavy: heavy || att.c.style === 'slab' || att.c.style === 'piston', color: knightHitColor(att.c.style, att.rig.chestGlow) });
    else { this.fx.sparks(hp, dir, 5, [1, 0.6, 0.3]); this.pfx.play(heavy ? 'heavyHit' : 'hit', hp, { dir }); }
    this.hitstop(r === 'kill' ? 0.11 : heavy ? 0.09 : 0.055);
    this.fx.addShake(def.onHitShake || (r === 'kill' ? 0.35 : 0.15));
  }

  // status build-up: each point of elemental damage adds `per` to that status's meter
  applyStatus(tg, parts, per) {
    if (!tg.status || !parts) return;
    for (const k of ELEMS) if (parts[k] > 0) tg.status.add(k, parts[k] * per, this);
  }

  // one floating number per damage type in a hit, each in its type's colour, fanned out a little
  dmgPops(e, parts, style = 'me') {
    if (!e?.rig || !parts) return;
    const list = TYPES.filter((k) => parts[k] > 0.5);
    const v = new THREE.Vector3(e.pos.x, 2.2 * e.rig.root.scale.y + (e.y || 0) + (e.pos.y || 0), e.pos.z).project(this.camera);
    if (v.z > 1) return;
    const x = (v.x * 0.5 + 0.5) * innerWidth, y = (-v.y * 0.5 + 0.5) * innerHeight;
    list.forEach((k, i) => {
      const color = k === 'phys' ? null : TYPE_COLOR[k];
      this.ui.dmgNumber(x + (i - (list.length - 1) / 2) * 30, y - i * 7, Math.round(parts[k]), style, color, i * 45);
    });
  }

  // damage dealt by status effects (bleed/frost bursts, poison/fire ticks)
  // floating damage numbers: yours white, heavy hits bigger, crits gold, teammates grey, status in its colour
  dmgPop(e, amount, kind = 'me') {
    if (!(amount > 0.5) || !e?.rig) return;
    if (kind.startsWith('dot:')) {
      // damage over time: gather it and show it about twice a second
      e.dotAcc = (e.dotAcc || 0) + amount;
      if ((e.dotT = (e.dotT ?? 0) - 1) > 0 && e.dotAcc < 40) return;
      e.dotT = 30; amount = e.dotAcc; e.dotAcc = 0;
    }
    const v = new THREE.Vector3(e.pos.x, 2.2 * e.rig.root.scale.y + (e.y || 0) + (e.pos.y || 0), e.pos.z).project(this.camera);
    if (v.z > 1) return;
    const st = kind.split(':')[1];
    this.ui.dmgNumber((v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight, Math.round(amount), kind.split(':')[0], st ? STATUS[st].color : null);
  }

  statusDamage(a, dmg, dot = false, kind = null) {
    if (!a.isPlayer) this.dmgPop(a, Math.min(dmg, a.hp), (dot ? 'dot:' : 'status:') + (kind || 'bleed'));
    if (!a.alive) return;
    a.hp -= dmg;
    if (!dot) a.rig.flash(1, 0.4, 0.4);
    if (a.hpShow !== undefined) a.hpShow = 4;
    if (a.hp <= 0) { a.hp = 0; if (a.state !== 'riposted') a.die(); }
  }

  statusPopup(a, text, color) {
    const v = new THREE.Vector3(a.pos.x, 2.6 * a.rig.root.scale.y + a.y + (a.pos.y || 0), a.pos.z).project(this.camera);
    if (v.z > 1) return;
    this.ui.popup((v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight, text, color);
  }

  // a combo finisher's burst round the player (Arc Step's frost nova): spell damage to everything within `r`
  comboBlast(p, r, dmg, poise, elem = 'frost') {
    for (const e of this.enemiesAll()) if (e.alive && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < r + e.radius) {
      const st0 = e.state, staggered = p.cmbStag?.has(e); // (a combo staggers each enemy once)
      this.spellDamage({ dmg, poise: staggered ? 0 : poise, pos: p.pos.clone(), kind: elem === 'fire' ? 'fire' : 'bolt', combo: true }, e);
      if (e.state === 'hurt' && st0 !== 'hurt') p.cmbStag?.add(e);
    }
  }

  // a riposte or finisher: `base` physical, flat tree damage counted `flatHits` times (a parry stab hits like three lights)
  riposteHit(p, tg, base, flatHits = 1) {
    const T = { ...(p.tree || {}) };
    for (const k of TYPES) if (T[k + 'Dmg']) T[k + 'Dmg'] *= flatHits;
    const raw = scaleParts(playerParts(T, p.statusLv, base), p.dmgMul * (1 + (p.tree?.ripDmg || 0) / 100) * (p.tree?.glassFang ? 1.4 : 1)); // (Glass Fang)
    const mit = enemyMitigate(raw, tg.def), parts = mit.parts; // (through its armour and resistances)
    const dmg = sumParts(parts);
    if (tg.alive) this.applyStatus(tg, mit.build, BUILD_PER_DMG);
    this.mp.event({ k: 'rip', id: tg.netId, d: packParts(parts) });
    this.dmgPops(tg, parts, 'crit');
    if (tg.puppet) { this.mp.send({ t: 'rip', id: tg.netId, dmg }); tg.rig.flash(1, 0.3, 0.2); this.audio.play('riposte'); this.hitstop(0.16); this.fx.addShake(0.7); return; }
    const hp = new THREE.Vector3(tg.pos.x, 1.2 * tg.rig.root.scale.y + (tg.pos.y || 0), tg.pos.z);
    tg.lastHitBy = p;
    if (tg.T?.still) tg.receive({ dmg, poise: 0, attacker: p }); // (the training dummy: it takes it its own way, and never breaks)
    else tg.hp -= dmg;
    tg.rig.flash(1, 0.3, 0.2);
    if (tg.hp <= 0) tg.hp = 0;
    if (tg.hpShow !== undefined) tg.hpShow = 4;
    this.audio.play('riposte');
    if (!p.ripNeck) this.gore.spray(hp, p.fwd().clone(), 30, tg); // (the neck stab makes its own: player.js NECK_FX)
    this.fx.burst(hp, 20, [1, 0.3, 0.2], 5, 0.6, 0.25);
    this.pfx.play('crit', hp);
    this.hitstop(0.16);
    this.fx.addShake(0.7);
    if (!p.ripNeck) tg.kb.copy(p.fwd()).multiplyScalar(5); // (held on the knife, not shoved off it)
  }

  // evolved knight's shield charge meeting an enemy: a little damage and a hard shove
  shieldBash(p, e, dir) {
    const push = (e.isBoss ? 4 : e.heavy ? 7 : 12) * (1 + (p.tree?.chargeKb || 0) / 100);
    const hp = new THREE.Vector3(e.pos.x, 1.1 * e.rig.root.scale.y + (e.pos.y || 0), e.pos.z);
    if (e.puppet) {
      this.mp.send({ t: 'hit', id: e.netId, dmg: 10 * NUM * p.dmgMul * (1 - (e.def?.armor || 0) / 100), poise: 12, kb: [dir.x * push, dir.z * push] });
      e.hp = Math.max(1, e.hp - 10 * NUM * p.dmgMul * (1 - (e.def?.armor || 0) / 100)); e.hpShow = 4;
    } else {
      const r = e.receive({ dmg: 10 * NUM * p.dmgMul * (1 - (e.def?.armor || 0) / 100), poise: 12, srcPos: p.pos, attacker: p, noKnock: true });
      if (r !== 'none') e.kb.copy(dir).multiplyScalar(push);
    }
    this.vfx('bash', hp, dir.clone());
    this.hitstop(0.05);
  }

  // the Penitent Slab's special, Earthsunder: the blade driven into the ground and twisted, the ground breaking in a
  // ring that throws everyone in it back (brutes less, bosses only a little) and hurts a little. Pyresunder (fire,
  // the evolution) reaches wider, hits far harder and builds burn. Walls shelter what's behind them
  groundQuake(p, fire) {
    const Q = fire ? QUAKE.fire : QUAKE;
    this.vfx('quake', new THREE.Vector3(p.pos.x, 0.05 + (p.pos.y || 0), p.pos.z), Q.r, !!fire);
    this.chests.drumsAt(p.pos.x, p.pos.z, Q.r);
    for (const e of this.enemiesAll()) {
      if (!e.alive || e.y > 1.5) continue;
      const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d = Math.hypot(dx, dz);
      if (d > Q.r + e.radius || !this.world.lineClear(p.pos.x, p.pos.z, e.pos.x, e.pos.z)) continue;
      const dir = d > 0.05 ? new THREE.Vector3(dx / d, 0, dz / d) : p.fwd().clone();
      const push = (e.isBoss ? Q.boss : e.heavy ? Q.heavy : Q.push) * (1 - 0.3 * Math.min(1, d / Q.r)); // (a little less at the rim)
      const kb = [dir.x * push, dir.z * push];
      if (fire) { if (this.spellDamage({ dmg: Q.dmg * NUM, poise: Q.poise, pos: p.pos.clone(), kind: 'fire', noKnock: true, kb }, e) === 'none') continue; }
      else {
        const dmg = Q.dmg * NUM * p.dmgMul * (1 - (e.def?.armor || 0) / 100), hp0 = e.hp;
        if (e.receive({ dmg, poise: Q.poise, srcPos: p.pos, attacker: p, noKnock: true, kb }) === 'none') continue;
        const dealt = e.puppet ? dmg : hp0 - e.hp;
        this.dmgPops(e, { phys: dealt }, 'me');
        this.mp.event({ k: 'hit', id: e.netId, d: { phys: Math.round(dealt) } });
      }
      if (!e.puppet && e.alive) e.kb.set(kb[0], 0, kb[1]); // (a teammate's game moves its own enemies: the push goes with the hit)
    }
    this.hitstop(fire ? 0.08 : 0.05);
  }

  hitstop(t) { this.freeze = Math.max(this.freeze, t); }

  // a named effect, here and on every teammate's screen (see vfx.js)
  vfx(name, ...args) {
    VFX[name]?.(this, ...args, true);
    if (this.mp.active) this.mp.event({ k: 'fx', n: name, a: args.map(pack) });
  }
  playVfx(name, args) { if (VFX[name]) VFX[name](this, ...args.map(unpack), false); }
  // { p: pid } -> a player on this screen; { e: netId } -> an enemy
  playerRef(r) { return !r ? null : r.p === this.mp.id || r.p === 'me' ? this.player : this.mp.peers.get(r.p); }
  entityRef(r) { return !r ? null : r.e != null ? this.mp.entity(r.e) || (this.enemiesAll().find((x) => x.netId === r.e)) : null; }
  myRef() { return { p: this.mp.active ? this.mp.id : 'me' }; }

  // Parry window: from PARRY_EARLY seconds before a parryable hit lands until it lands.
  // Attackers whose next parryable hit is inside that window and would reach the player.
  parryTargets(p, slack = 0) {
    const out = [];
    for (const e of this.enemiesAll()) {
      if (!e.alive) continue;
      const np = e.nextParry();
      const early = PARRY_EARLY + (p.evo === 'redRiposte' ? 0.05 : 0) + (p.tree?.parryWin || 0) / 1000; // Red Riposte adds 50ms
      if (!np || np.tth < PARRY_LATE - slack || np.tth > early + slack) continue;
      if (e.distTo(p) > (np.h.range ?? 3) + p.radius + 0.8) continue;
      if (Math.abs(angDiff(e.yaw, e.yawTo(p.pos))) > (np.h.arc ?? 2) / 2 + 0.5) continue;
      out.push({ e, np });
    }
    return out.sort((a, b) => a.e.distTo(p) - b.e.distTo(p));
  }

  // a bright white ring on attackers during their parry window (rogue only: knights block): a soft glow, a dark
  // edge so it reads on light ground, and a thick white band that pulses
  makeParryCues() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.shadowColor = 'rgba(255,255,255,1)'; g.shadowBlur = 14;
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 22; g.beginPath(); g.arc(64, 64, 44, 0, Math.PI * 2); g.stroke();
    g.shadowBlur = 0;
    g.strokeStyle = 'rgba(20,16,12,0.9)'; g.lineWidth = 16; g.beginPath(); g.arc(64, 64, 44, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,1)'; g.lineWidth = 11; g.beginPath(); g.arc(64, 64, 44, 0, Math.PI * 2); g.stroke();
    const tex = new THREE.CanvasTexture(c);
    this.parryCues = [];
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 1, depthTest: false }));
      s.renderOrder = 11; s.visible = false; this.scene.add(s); this.parryCues.push(s);
    }
  }

  updateParryCues() {
    const p = this.player;
    const list = p && p.alive && p.kind === 'rogue' && !(p.parryCd > 0) && this.mode === 'play' ? this.parryTargets(p) : [];
    const pulse = 1 + Math.sin(this.time * 30) * 0.06;
    this.parryCues.forEach((s, i) => {
      const t = list[i];
      s.visible = !!t;
      if (!t) return;
      const k = t.e.rig.root.scale.y;
      s.position.set(t.e.pos.x, t.e.y + 1.35 * k + (t.e.pos.y || 0), t.e.pos.z);
      s.scale.setScalar((0.6 + 0.2 * k) * pulse);
    });
  }

  impact(x, z, radius, shake) {
    if (this.mp.active && this.mp.isHost) this.mp.sendAll({ t: 'impact', x, z, r: radius, s: shake });
    this.fx.shockwave(x, z, radius);
    this.fx.dust({ x, z }, 14, radius * 0.8);
    this.fx.sparks({ x, y: 0.2, z }, null, 10, [1, 0.6, 0.25]);
    this.fx.scorch(x, z, radius * 0.4);
    this.fx.addShake(shake);
    this.audio.play('slam', Math.min(1, shake + 0.3));
  }

  spawnArrow(e) {
    const p = this.targetOf(e);
    const from = new THREE.Vector3(e.pos.x, 1.45 + (e.pos.y || 0), e.pos.z);
    const f = e.fwd();
    from.addScaledVector(f, 0.6);
    const to = new THREE.Vector3(p.pos.x, 1.1 + (p.pos.y || 0), p.pos.z);
    const dir = to.sub(from).normalize();
    // archers aim where they are facing (tracking stops just before release) — sidesteps work
    const flat = new THREE.Vector3(dir.x, 0, dir.z).normalize();
    if (Math.abs(angDiff(Math.atan2(flat.x, flat.z), e.yaw)) > 0.25) dir.set(f.x, dir.y, f.z).normalize();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.8), new THREE.MeshBasicMaterial({ color: 0xd8c8a0 }));
    mesh.position.copy(from);
    mesh.lookAt(from.clone().add(dir));
    this.scene.add(mesh);
    this.addProj(this.foeCrit(e, { kind: 'arrow', pos: from, vel: dir.multiplyScalar(18), life: 1.6, mesh, r: 0.3, dmg: 12 * NUM * e.dmgScale, elems: e.elems }));
  }

  spawnFireWave(b, off) {
    const f = b.fwd().clone();
    for (const a of [-0.3, 0, 0.3]) {
      const d = f.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
      const pos = new THREE.Vector3(b.pos.x + f.x * off, 0.3, b.pos.z + f.z * off);
      this.addProj(this.foeCrit(b, { kind: 'fire', pos, vel: d.multiplyScalar(10), life: 1.1, r: 0.85, dmg: 20 * NUM * b.dmgScale, mesh: null, elems: { fire: 0.4 } }));
    }
    this.audio.play('fire');
  }

  // Gorrath's thrown boulder: arcs down toward where the player stands
  spawnRock(b) {
    const p = this.targetOf(b);
    const f = b.fwd();
    const from = new THREE.Vector3(b.pos.x + f.x * 1.2, 4.2, b.pos.z + f.z * 1.2);
    const to = new THREE.Vector3(p.pos.x, 0.6 + (p.pos.y || 0), p.pos.z);
    const dir = to.clone().sub(from).normalize();
    const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), this.world.mats.rockDark);
    mesh.position.copy(from); this.scene.add(mesh);
    this.addProj(this.foeCrit(b, { kind: 'rock', pos: from, vel: dir.multiplyScalar(15), life: 2, mesh, r: 0.95, dmg: 26 * NUM * b.dmgScale, knock: 'heavy', elems: b.elems, buildMul: b.elemBuild }));
    this.audio.play('heavySwing', 1);
  }

  // a shot rolls its shooter's crit when it's loosed
  foeCrit(att, q) {
    const cm = critRoll(att.def?.crit, att.def?.critDmg);
    if (cm > 1) { q.dmg *= cm; q.crit = true; }
    return q;
  }
  // an enemy's critical hit landing on you: a callout over your head and a harder shake
  critTaken(p) {
    this.statusPopup(p, 'Critical!', '#ff8a3c');
    this.fx.addShake(0.35);
  }

  // shots are shown on every device; only their owner's device applies them
  addProj(q) {
    this.projectiles.push(q);
    if (!this.mp.active) return;
    const look = q.kind === 'arrow' ? 'arrow' : q.kind === 'rock' ? 'rock' : q.friendly ? q.kind : null;
    this.mp.sendAll({ t: 'proj', kind: q.kind, look, p: q.pos.toArray(), v: q.vel.toArray(), life: q.life, big: q.r });
  }

  addGhost(d) {
    let mesh = null;
    if (d.look === 'arrow') mesh = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.8), new THREE.MeshBasicMaterial({ color: 0xd8c8a0 }));
    else if (d.look === 'rock') mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), this.world.mats.rockDark);
    else if (d.look) { mesh = new THREE.Mesh(new THREE.SphereGeometry(d.big * 0.7, 10, 8), new THREE.MeshBasicMaterial({ color: d.look === 'bolt' ? 0x5ab0ff : 0xff7a1a })); mesh.visible = false; }
    const pos = new THREE.Vector3(...d.p), vel = new THREE.Vector3(...d.v);
    if (mesh) { mesh.position.copy(pos); if (d.look === 'arrow') mesh.lookAt(pos.clone().add(vel)); this.scene.add(mesh); }
    const q = { ghost: true, kind: d.kind, pos, vel, life: d.life, mesh };
    if (d.look === 'bolt' || d.look === 'fire') q.pfx = this.pfx.play(d.look === 'fire' ? (d.big > 0.8 ? 'bigFireball' : 'fireball') : 'bolt', pos, { follow: q });
    this.projectiles.push(q);
    if (d.look === 'bolt' || d.look === 'fire') this.audio.remote(d.look === 'fire' ? 'fire' : 'bow', 0.7);
  }

  // a hostile shot reaching a player on this device
  projectileHit(t, q) {
    const src = new THREE.Vector3(q.src[0], 0, q.src[1]);
    const r = t.receive({ dmg: q.dmg, poise: 20, knock: q.knock || 'light', srcPos: src, parryable: false, elems: q.elems, buildMul: q.buildMul });
    if (t.isRemote) return r;
    const chest = new THREE.Vector3(t.pos.x, 1.1 + (t.pos.y || 0), t.pos.z);
    if (r === 'hit') { this.audio.play('hurt'); this.mp.event({ k: 'hurt' }); this.fx.blood(chest, null, 8); this.pfx.play('hurt', chest, { dir: chest.clone().sub(src) }); this.hitstop(0.05); this.fx.addShake(0.3); if (q.crit) this.critTaken(t); }
    if (r === 'block') { this.audio.play('clang', 0.6); this.mp.event({ k: 'block' }); this.fx.sparks(chest, null, 8); }
    return r;
  }

  spawnSpell(p, kind, spread = 0, dmg = null) { // dmg: override (combo finishers' lances)
    const S = SPELLS[kind], big = kind === 'fire' && p.evo === 'twinPlasma' ? 1.45 : 1;
    const f = p.fwd().clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spread);
    const pos = new THREE.Vector3(p.pos.x + f.x * 0.8, 1.25 + (p.pos.y || 0), p.pos.z + f.z * 0.8);
    // up or down to a locked target on another level (terrain.js): the shot climbs or drops to its chest
    const L = p.lock?.alive ? p.lock : null, dh = L ? (L.pos.y || 0) + 1.1 - pos.y : 0, hd = L ? Math.max(1, Math.hypot(L.pos.x - pos.x, L.pos.z - pos.z)) : 1;
    if (Math.abs(dh) > 0.4) f.y = dh / hd;
    // the sphere only carries the shot; what you see is the pixelfx bolt or fireball riding on it
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(S.size * big, 10, 8), new THREE.MeshBasicMaterial({ color: S.color }));
    mesh.position.copy(pos); mesh.visible = false; this.scene.add(mesh);
    const q = { kind, friendly: true, pos, vel: f.multiplyScalar(S.speed), life: S.life, mesh, r: S.r * big, dmg: dmg ?? S.dmg, poise: S.poise, noKnock: !!S.noKnock, aoe: S.aoe ? S.aoe * big * (1 + (p.tree?.fireRadius || 0) / 100) : 0 };
    q.pfx = this.pfx.play(kind === 'fire' ? (big > 1 ? 'bigFireball' : 'fireball') : 'bolt', pos, { follow: q });
    this.addProj(q);
    this.audio.play(kind === 'fire' ? 'fire' : 'bow', 0.7);
  }

  // skill tree bonuses that depend on the target and on you: Executioner's Mark, Last Stand, Pyre, Exsanguinate,
  // Wither, Shatterpoint (skilltree.js)
  treeMul(T, att, tg) {
    let m = 1;
    const st = tg.status;
    if (T.execute && tg.maxHp && tg.hp / tg.maxHp < 0.3) m *= 1 + T.execute / 100;
    if (T.lowHpDmg && att.hp / att.maxHp < 0.5) m *= 1 + T.lowHpDmg / 100;
    if (T.burnDmg && st?.dots?.fire) m *= 1 + T.burnDmg / 100;
    if (T.bleedTgt && st && st.meter.bleed / st.resist.bleed >= 0.5) m *= 1 + T.bleedTgt / 100;
    if (T.poisonedDmg && st?.dots?.poison) m *= 1 + T.poisonedDmg / 100;
    if (T.frozenDmg && st?.frostT > 0) m *= 1 + T.frozenDmg / 100;
    return m;
  }
  // keystones that change an element: Plaguelord, Pyromania, Rime Heart
  elemMul(T) {
    const m = {};
    if (T.plague) { m.poison = 1.5; m.phys = 0.8; }
    if (T.pyromania) m.fire = (m.fire || 1) * 1.4;
    if (T.rimeHeart) { m.frost = (m.frost || 1) * 1.4; m.fire = (m.fire || 1) * 0.5; }
    return m;
  }

  spellDamage(q, e, mul = 1) {
    const T = this.player.tree || {}, el0 = q.kind === 'fire' ? 'fire' : 'frost';
    mul *= this.treeMul(T, this.player, e) * (this.elemMul(T)[el0] || 1) * (T.spellblade ? 1.3 : 1); // (Spellblade: spells +30%)
    const res = Math.min(75, e.def?.res?.[el0] || 0) / 100; // the target's resistance to the spell's element
    const cm = critRoll(T.critChance, T.critPower); // (a spell can crit too)
    const raw = q.dmg * mul * cm * this.player.dmgMul * (1 + (T.spellDmg || 0) / 100);
    const hp0 = e.hp, sd = raw * (1 - res);
    const r = e.receive({ dmg: sd, poise: q.poise, srcPos: q.pos, attacker: this.player, noKnock: q.noKnock, combo: !!q.combo, kb: q.kb });
    if (r === 'none') return r;
    // the bolt is frost, the fireball fire
    const el = q.kind === 'fire' ? 'fire' : 'frost', dealt = e.puppet ? sd : hp0 - e.hp;
    this.dmgPops(e, { [el]: dealt }, cm > 1 ? 'critical' : q.kind === 'fire' ? 'heavy' : 'me');
    if (cm > 1) this.fx.addShake(0.2);
    this.fx.sparks(new THREE.Vector3(e.pos.x, 1.1 * e.rig.root.scale.y + (e.pos.y || 0), e.pos.z), null, 8, q.kind === 'fire' ? [1, 0.6, 0.2] : [0.5, 0.75, 1]);
    this.audio.play(q.kind === 'fire' ? 'bigHit' : 'hit', 0.8);
    this.mp.event({ k: 'hit', id: e.netId, heavy: q.kind === 'fire', d: { [el]: Math.round(dealt) } });
    this.hitstop(q.kind === 'fire' ? 0.08 : 0.04);
    if (e.alive) this.applyStatus(e, { [el]: raw * enemyBuildMul(res) }, SPELL_BUILD);
    return r;
  }

  // Blue bolts and fireballs fly straight; a fireball bursts on contact or at range.
  updateSpell(q, dt) {
    for (let i = 0; i < (q.kind === 'fire' ? 2 : 1); i++) {
      const b = q.kind === 'fire' ? [1, 0.45, 0.1] : [0.45, 0.7, 1];
      this.fx.add.spawn({ x: q.pos.x + (Math.random() - 0.5) * q.r, y: q.pos.y + (Math.random() - 0.5) * q.r, z: q.pos.z + (Math.random() - 0.5) * q.r, life: 0.3, size: q.r * 0.8, size1: 0.03, r: b[0], g: b[1], b: b[2] });
    }
    const wall = this.hitsWall(q, dt);
    this.chests.drumsAt(q.pos.x, q.pos.z, q.r * 0.6); // (a bolt or a fireball smashes a drum it passes)
    if (wall) q.pos.addScaledVector(q.vel, -dt); // (bursts on the wall's face, not inside it)
    let dead = q.life <= 0 || !this.world.walkable(q.pos.x, q.pos.z, -0.5) || wall;
    let hit = null;
    if (!dead) for (const e of this.enemiesAll()) {
      if (e.alive && e.y < 1.5 && Math.abs(q.pos.y - (e.pos.y || 0) - 1) < 1.5 && Math.hypot(q.pos.x - e.pos.x, q.pos.z - e.pos.z) < q.r + e.radius) { hit = e; dead = true; break; } // (and at its height: terrain.js)
    }
    if (!dead) return false;
    if (q.pfx) this.pfx.kill(q.pfx);
    if (q.aoe) this.vfx('explosion', new THREE.Vector3(q.pos.x, 0, q.pos.z), q.aoe / 3);
    else this.vfx('boltHit', q.pos.clone());
    if (q.aoe) {
      this.fx.shockwave(q.pos.x, q.pos.z, q.aoe, 0xff8a30, 0.4);
      this.chests.drumsAt(q.pos.x, q.pos.z, q.aoe);
      this.fx.burst(q.pos, 40, [1, 0.5, 0.1], 7, 0.7, 0.4);
      this.fx.addShake(0.35);
      for (const e of this.enemiesAll()) if (e.alive && Math.hypot(q.pos.x - e.pos.x, q.pos.z - e.pos.z) < q.aoe + e.radius && this.world.lineClear(q.pos.x, q.pos.z, e.pos.x, e.pos.z)) this.spellDamage(q, e);
    } else if (hit) this.spellDamage(q, hit);
    return true;
  }

  spawnFireRing(x, z, maxR, dur, dmg) {
    if (this.mp.active) this.mp.sendAll({ t: 'ring', x, z, maxR, dur });
    this.rings.push(this.foeCrit(this.activeEnc?.boss || {}, { x, z, maxR, dur, dmg: dmg * NUM * (this.activeEnc?.boss.dmgScale || 1), t: 0, hit: new Set() }));
    this.audio.play('fire');
  }

  // an outline that shows through whatever stands between the camera and an actor (a raid's buildings and walls)
  ghostSet(a, on, color) {
    if (!on && !a.ghost) return;
    if (!a.ghost) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthTest: false, depthWrite: false });
      const list = [];
      a.rig.root.traverse((o) => { if (o.isMesh && o.geometry && !o.userData.ghost) list.push(o); });
      a.ghost = list.map((o) => { const g = new THREE.Mesh(o.geometry, mat); g.userData.ghost = true; g.renderOrder = 20; g.visible = false; o.add(g); return g; });
      a.ghostOn = false;
    }
    if (a.ghostOn === on) return;
    a.ghostOn = on;
    for (const g of a.ghost) g.visible = on;
  }
  updateGhosts() {
    const D = this.world.dungeon;
    if (!D?.hides) return;
    for (const p of this.allPlayers()) this.ghostSet(p, p.alive !== false && D.hides(p.pos.x, p.pos.z), 0xf0e0b8);
    const me = this.player.pos;
    for (const e of this.enemies) {
      if (D.fadedAt?.(e.pos.x, e.pos.z)) { e.rig.root.visible = false; continue; } // (in a building faded to glass: unseen)
      const near = e.alive && e.rig.root.visible && Math.abs(e.pos.x - me.x) < 20 && Math.abs(e.pos.z - me.z) < 20;
      this.ghostSet(e, near && D.hides(e.pos.x, e.pos.z), 0xd04030);
    }
  }

  // ---------- the Psy-Staff's warding sigils (placed by VFX.sigil on every screen) ----------
  // enemies inside one move at half speed (enemies.js), their shots break on its edge, and a Storm Sigil (its owner's
  // screen) calls lightning onto one of them every 0.6 s
  placeSigil(pos, storm, owner) {
    // a circle of light on the floor: a double outer ring, a band of runes turning the other way, a hexagram, a
    // glowing heart; motes rise off it while it lasts (updateSigils), and a wave of cold rolls out to its edge
    const R = SIGIL.r, col = storm ? 0x9ad0ff : 0xc890ff, g = new THREE.Group(); g.position.set(pos.x, 0.06, pos.z);
    const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const flat = (geo, y = 0) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.y = y; g.add(m); return m; };
    flat(new THREE.RingGeometry(R - 0.22, R, 64)); flat(new THREE.RingGeometry(R - 0.5, R - 0.42, 64));
    for (const a0 of [0, Math.PI]) flat(new THREE.RingGeometry(R * 0.52, R * 0.56, 3, 1, a0, Math.PI * 2)).rotation.z = a0 + Math.PI / 2; // the hexagram
    flat(new THREE.RingGeometry(R * 0.18, R * 0.24, 24)); flat(new THREE.CircleGeometry(R * 0.1, 16), 0.01);
    const runes = new THREE.Group(); g.add(runes);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2, r = new THREE.Mesh(new THREE.PlaneGeometry(i % 2 ? 0.18 : 0.12, i % 3 ? 0.32 : 0.22), mat);
      r.rotation.x = -Math.PI / 2; r.rotation.z = -a; r.position.set(Math.sin(a) * (R - 0.85), 0.01, Math.cos(a) * (R - 0.85)); runes.add(r);
    }
    this.scene.add(g);
    (this.sigils ||= []).push({ x: pos.x, z: pos.z, t: SIGIL.dur, storm, mine: owner === this.player, g, mat, runes, col: new THREE.Color(col), zapT: SIGIL.zapEvery });
    this.fx.burst({ x: pos.x, y: 0.5, z: pos.z }, 40, storm ? [0.6, 0.85, 1] : [0.78, 0.56, 1], 5, 0.7, 0.22);
    this.fx.shockwave(pos.x, pos.z, R, 0x9fdcff, 0.5);
    // everything inside when it's laid freezes solid (decided where the enemies are run: alone, or the party's host)
    // (a boss or mini boss isn't frozen but chilled: slowed right down for a while, frost on it on every screen)
    if (!this.isGuest) for (const e of this.enemiesAll()) if (e.alive && Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z) < SIGIL.r + e.radius) {
      if (e.isBoss) { e.chillFor(SIGIL.bossChill); this.vfx('chill', { e: e.netId }, SIGIL.bossChill); } else e.freezeFor?.(SIGIL.freeze);
    }
  }
  // a laser: a white-hot core in violet glow from `from` along dir for len m, flickering, fading in ~0.35 s, with a
  // flare where it leaves the focus (visual)
  fireBeam(from, dir, len, color) {
    const add = (o) => new THREE.MeshBasicMaterial({ color: o.c, transparent: true, opacity: o.o, blending: THREE.AdditiveBlending, depthWrite: false });
    const beam = new THREE.Group(); beam.position.copy(from);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    const mats = [];
    for (const [r, c, o] of [[0.035, 0xffffff, 1], [0.1, color, 0.75], [0.26, color, 0.22]]) {
      const m = add({ c, o }), cy = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 10, 1, true), m); cy.position.y = 0.5; beam.add(cy); mats.push(m);
    }
    const flare = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), add({ c: 0xf0d8ff, o: 1 })); flare.position.copy(from); mats.push(flare.material);
    beam.scale.set(1, 0.01, 1);
    this.scene.add(beam, flare);
    (this.beams ||= []).push({ beam, flare, mats, len, t: 0, dur: 0.36, base: mats.map((m) => m.opacity) });
  }
  updateBeams(dt) {
    if (!this.beams?.length) return;
    for (const B of this.beams) {
      B.t += dt;
      const k = B.t / B.dur, grow = Math.min(1, B.t / 0.05), fade = k < 0.55 ? 1 : Math.max(0, 1 - (k - 0.55) / 0.45);
      const w = (0.6 + 0.4 * fade) * (0.85 + Math.random() * 0.3);
      B.beam.scale.set(w, B.len * grow, w);
      B.flare.scale.setScalar(w * (1.2 - 0.5 * k));
      B.mats.forEach((m, i) => { m.opacity = B.base[i] * fade * (i ? 0.8 + Math.random() * 0.2 : 1); });
    }
    this.beams = this.beams.filter((B) => {
      if (B.t < B.dur) return true;
      this.scene.remove(B.beam, B.flare);
      for (const o of [B.beam, B.flare]) o.traverse((x) => { x.geometry?.dispose(); x.material?.dispose(); });
      return false;
    });
  }
  sigilSlowAt(x, z) { for (const S of this.sigils || []) if (Math.hypot(x - S.x, z - S.z) < SIGIL.r) return SIGIL.slow; return 1; }
  updateSigils(dt) {
    for (const e of this.enemiesAll()) if (e.chillFxUntil > this.time && e.alive && Math.random() < dt * 40) {
      const s = e.rig.root.scale.y || 1; this.fx.add.spawn({ x: e.pos.x + (Math.random() - 0.5) * e.radius * 2, y: (0.3 + Math.random() * 1.8) * s, z: e.pos.z + (Math.random() - 0.5) * e.radius * 2, vy: 0.4, life: 0.8, size: 0.16, size1: 0.03, r: 0.7, g: 0.9, b: 1, alpha: 0.85 });
    }
    if (!this.sigils?.length) return;
    for (const S of this.sigils) {
      S.t -= dt;
      S.g.rotation.y += dt * 0.5; // (and below: frost drifting off anything chilled) S.runes.rotation.y -= dt * 1.4; S.mat.opacity = Math.min(0.55, S.t * 0.4) * (0.8 + Math.sin(this.time * 6) * 0.2);
      if (Math.random() < dt * 22) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * SIGIL.r; this.fx.add.spawn({ x: S.x + Math.cos(a) * r, y: 0.1, z: S.z + Math.sin(a) * r, vy: 0.9 + Math.random(), life: 0.9, size: 0.12, size1: 0.02, r: S.col.r, g: S.col.g, b: S.col.b, alpha: 0.8 }); }
      // enemy shots break on it
      for (const q of this.projectiles) if (!q.friendly && Math.hypot(q.pos.x - S.x, q.pos.z - S.z) < SIGIL.r) q.life = 0;
      if (S.storm && S.mine && (S.zapT -= dt) <= 0) {
        S.zapT = SIGIL.zapEvery;
        const inside = this.enemiesAll().filter((e) => e.alive && Math.hypot(e.pos.x - S.x, e.pos.z - S.z) < SIGIL.r + e.radius);
        const e = inside[Math.floor(Math.random() * inside.length)];
        if (e) { this.vfx('boltHit', e.pos.clone().setY(1.2 + (e.pos.y || 0))); this.fx.sparks(e.pos.clone().setY(2.5 + (e.pos.y || 0)), new THREE.Vector3(0, -1, 0), 10, [0.7, 0.9, 1]); this.spellDamage({ dmg: 14 * NUM, poise: 6, pos: e.pos.clone(), kind: 'bolt' }, e); }
      }
    }
    this.sigils = this.sigils.filter((S) => { if (S.t > 0) return true; this.scene.remove(S.g); return false; });
  }
  // ---------- Ghost Veil: whoever is veiled shows as a thin shade in their armour's colour, trailing ghosts ----------
  setVeiled(p, on) {
    if (!p?.rig) return;
    p.veiled = on;
    const col = p.c?.model ? (p.rig.armorHex ?? p.c.model.armor) : 0x8a8a90;
    p.veilMat ||= new THREE.MeshBasicMaterial({ color: new THREE.Color(col).lerp(new THREE.Color(0xe8f0ff), 0.35), transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }); // (your armour's colour, paled to a ghost)
    p.rig.root.traverse((o) => { if (!o.isMesh || o.userData.ghost) return; if (on) { o.userData.mat0 ??= o.material; o.material = p.veilMat; } else if (o.userData.mat0) { o.material = o.userData.mat0; o.userData.mat0 = null; } });
  }
  updateVeils(dt) {
    for (const p of this.allPlayers()) {
      if (!p.veiled) continue;
      if ((p.veilFxT = (p.veilFxT || 0) - dt) > 0) continue;
      p.veilFxT = 0.045;
      const c = new THREE.Color(p.veilMat.color);
      for (const y of [0.35, 0.95, 1.55]) this.fx.add.spawn({ x: p.pos.x + (Math.random() - 0.5) * 0.25, y, z: p.pos.z + (Math.random() - 0.5) * 0.25, life: 0.55, size: 0.42, size1: 0.08, r: c.r, g: c.g, b: c.b, alpha: 0.45 });
    }
  }

  // a shot that has gone into a wall this frame (checked at its end and half way back, so a fast one can't skip it)
  hitsWall(q, dt) {
    return this.world.blocked(q.pos.x, q.pos.z, 0.05) || this.world.blocked(q.pos.x - q.vel.x * dt / 2, q.pos.z - q.vel.z * dt / 2, 0.05);
  }

  updateProjectiles(dt) {
    const p = this.player;
    this.projectiles = this.projectiles.filter((q) => {
      q.life -= dt;
      q.pos.addScaledVector(q.vel, dt);
      if (q.mesh) q.mesh.position.copy(q.pos);
      if (q.ghost) {
        if (!q.mesh && q.kind === 'fire') for (let i = 0; i < 3; i++) this.fx.flame({ x: q.pos.x, y: 0.1, z: q.pos.z }, 1.1);
        const over = q.life <= 0 || this.hitsWall(q, dt);
        if (over && q.mesh) { this.scene.remove(q.mesh); q.mesh.geometry.dispose(); }
        if (over && q.pfx) this.pfx.kill(q.pfx);
        return !over;
      }
      if (q.friendly) {
        const over = this.updateSpell(q, dt);
        if (over) { this.scene.remove(q.mesh); q.mesh.geometry.dispose(); }
        return !over;
      }
      if (q.kind === 'fire') {
        for (let i = 0; i < 3; i++) this.fx.flame({ x: q.pos.x, y: 0.1, z: q.pos.z }, 1.1);
        if (Math.random() < dt * 20) this.fx.scorch(q.pos.x, q.pos.z, 0.7);
      }
      if (q.kind === 'rock') { q.mesh.rotation.x += dt * 8; q.mesh.rotation.z += dt * 5; }
      let dead = q.life <= 0 || !this.world.walkable(q.pos.x, q.pos.z, -0.5) || q.pos.y < this.world.floorAt(q.pos.x, q.pos.z) + 0.25 || this.hitsWall(q, dt); // (into the ground, or a terrace's face)
      if (dead && q.kind === 'rock') this.impact(q.pos.x, q.pos.z, 1.6, 0.35);
      // the evolved spectral shield stops shots at the wall, ahead of the knight
      if (!dead) for (const t of this.allPlayers()) {
        const wall = t.spectral?.visible ? 0.75 : 0;
        if (!t.alive || Math.hypot(q.pos.x - t.pos.x, q.pos.z - t.pos.z) >= q.r + t.radius + wall || Math.abs(q.pos.y - (t.pos.y || 0) - 1) > 1.5 + q.r) continue; // (and at its height: terrain.js)
        const b = q.pos.clone().addScaledVector(q.vel, -0.1);
        if (this.projectileHit(t, { dmg: q.dmg, knock: q.knock, src: [b.x, b.z], elems: q.elems, buildMul: q.buildMul }) !== 'dodge') { dead = true; break; }
      }
      if (dead && q.mesh) { this.scene.remove(q.mesh); q.mesh.geometry.dispose(); }
      return !dead;
    });
    this.rings = this.rings.filter((g) => {
      g.t += dt;
      const r = g.maxR * Math.min(1, g.t / g.dur);
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2;
        this.fx.flame({ x: g.x + Math.cos(a) * r, y: 0.1, z: g.z + Math.sin(a) * r }, 0.9);
      }
      if (!g.ghost) for (const t of this.allPlayers()) {
        if (g.hit.has(t) || !t.alive || Math.abs(Math.hypot(t.pos.x - g.x, t.pos.z - g.z) - r) >= 0.7) continue;
        if (this.projectileHit(t, { dmg: g.dmg, crit: g.crit, src: [g.x, g.z], elems: { fire: 0.4 } }) !== 'dodge') g.hit.add(t);
      }
      return g.t < g.dur;
    });
  }

  // ---------- frame ----------
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    // the scene renders at about PIXEL_H game pixels tall; CSS scales the canvas up (see pixel.js)
    const px = this.pixel.setSize(w, h, window.devicePixelRatio || 1, PIXEL_H[this.settings?.quality] || PIXEL_H.medium);
    // 21:9 gets its full width; anything wider (32:9) keeps the 21:9 horizontal view
    const aspect = px.w / px.h, maxA = 2.4;
    this.camera.aspect = aspect;
    this.camera.fov = aspect > maxA ? 2 * Math.atan(Math.tan((48 / 2) * Math.PI / 180) * maxA / aspect) * 180 / Math.PI : 48;
    this.camera.updateProjectionMatrix();
    this.hermitage?.resize(aspect);
    this.bazaar?.resize(aspect);
    this.fx.setScale(px.h * 0.9 * (48 / this.camera.fov));
  }

  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    this.partyTab?.sync();
    let rdt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.pings?.update(rdt);
    if (this.bazaar?.active && this.mode === 'title') {
      this.bazaar.update(rdt);
      this.lighting.update(rdt); // (off here: puts a hideout's back)
      this.pixel.render(this.bazaar.scene, this.bazaar.camera);
      return;
    }
    if (this.hermitage?.active && this.mode === 'title') {
      this.hermitage.update(rdt);
      this.lighting.update(rdt); // (a hideout's shadows and moonbeam)
      this.pixel.render(this.hermitage.scene, this.hermitage.camera);
      return;
    }
    if (this.mode === 'play' || this.mode === 'title') this.advance(now);
    this.lighting.update(rdt);
    this.pixel.render(this.scene, this.camera);
  }

  // moves the game on to now. Alone, a frame counts at most 50 ms (a hitch slows the game rather than skipping
  // it) and hit-stop pauses it. A party's host runs every enemy for everyone, so there the world keeps real time:
  // a slow frame is made up in 50 ms steps (up to a second) and hit-stop doesn't stop it
  advance(now) {
    const host = this.mp.active && this.mp.isHost;
    if (now < (this.simAt ?? 0)) return; // (a frame's time can be a hair behind the worker's last tick)
    let rdt = (now - (this.simAt ?? now)) / 1000;
    this.simAt = now;
    if (rdt > 1.5) rdt = 0.05; // (back from the menus, not a hitch)
    if (!host) {
      rdt = Math.min(0.05, rdt);
      let dt = rdt;
      if (this.freeze > 0) { this.freeze -= rdt; dt = 0; }
      else if (this.slow > 0) { this.slow -= rdt; dt *= 0.35; }
      return this.step(dt, rdt);
    }
    this.freeze = 0; this.slow = 0;
    rdt = Math.min(1, rdt);
    do { const dt = Math.min(0.05, rdt); this.step(dt, dt); rdt -= dt; } while (rdt > 1e-4);
  }

  // a party's host with its tab hidden: the browser stops drawing it, so a worker's timer keeps the world going for
  // everyone else (nothing is drawn meanwhile)
  hiddenTicker() {
    const src = 'setInterval(() => postMessage(0), 33)';
    const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    w.onmessage = () => {
      if (!document.hidden || !this.mp.active || !this.mp.isHost || this.mode !== 'play') return;
      this.advance(performance.now());
    };
  }

  step(dt, rdt) {
    this.time += dt;
    const presses = this.input.drain();
    const p = this.player;

    if (this.mode === 'play') {
      if (presses.has('pause')) { this.setPaused(true); return; }
      if (presses.has('lock') && p.alive) this.toggleLock();
      if (presses.has('map')) this.minimap.toggle();
      if (presses.has('inventory') && this.run?.raid) this.togglePouch();

      if (dt > 0) {
        if (!this.isGuest) { this.assignEngagement(); this.stepRooms(); }
        p.update(dt, this.input, presses);
        for (const q of this.allPlayers()) armorFx(q.rig, this.fx, dt); // (the Deep's armour: embers, smoke, steam, sparkle off it: deeparmory.js)
        const ps = this.allPlayers().map((x) => x.pos);
        const close = (o, r) => ps.some((q) => Math.abs(o.pos.z - q.z) < r && Math.abs(o.pos.x - q.x) < r);
        for (const e of this.enemies) {
          // distance culling: far enemies neither think nor draw
          const near = close(e, 42);
          e.rig.root.visible = near && !(e.state === 'dead' && !e.ragdoll && e.t > (e.effigy ? 3 : 4.5)); // (a ragdoll stays where it fell)
          if (near) e.update(dt * this.runes.foeTime); // (a Sandevistan roll nearly stops them: runes.js)
        }
        for (const b of this.bosses) {
          const near = close(b, 50);
          if (!near) b.rig.root.visible = false;
          else if (b.state !== 'dead') b.rig.root.visible = true;
          if (near) b.update(dt * this.runes.foeTime);
        }
        this.separate();
        this.updateProjectiles(dt);
        this.updateSigils(dt);
        this.deepw.update(dt); this.forgew.update(dt);
        this.updateBeams(dt);
        this.updateVeils(dt);
        this.updateHearts(dt);
        this.updateRelics(dt);
        this.runes.update(dt);
        this.seals.update(dt);
        this.chests.update(dt);
        this.chests.updateDrums();
        this.basements.update();
        this.mp.tick(dt);
        this.ragdolls.update(dt);
        this.gore.update(dt);
        this.stepRevive(dt);
      } else {
        // keep buffered inputs during hitstop
        for (const a of presses) if (a !== 'lock' && a !== 'pause' && a !== 'interact' && a !== 'inventory' && a !== 'map') p.push(a);
      }

      // standing over a downed teammate
      const down = this.mp.active && p.alive && p.state === 'move' ? [...this.mp.peers.values()].find((x) => !x.alive && p.distTo(x) < 2.4) : null;
      const atPortal = this.portal && p.alive && Math.hypot(p.pos.x - this.portal.x, p.pos.z - this.portal.z) < 2.2;
      const sealLine = this.seals.promptFor(p);
      const padLine = this.training && this.world.trainPads?.length ? this.trainPads.update(dt) : null; // (the training ring's pads)
      const stair = p.alive && p.state === 'move' && !this.bossActive ? this.world.dungeon?.stairAt?.(p.pos.x, p.pos.z) : null;
      const chest = this.chests.promptFor(p, this.input.lastDevice === 'touch' ? 'Tap' : 'F');
      const exit = p.alive && p.state === 'move' && !this.bossActive ? this.world.dungeon?.exits?.find((e) => Math.hypot(p.pos.x - e.x, p.pos.z - e.z) < 1.8) : null;
      const ladder = p.alive && p.state === 'move' ? this.world.terrain.raisedAt(p.pos.x, p.pos.z, p.gy) : null; // (a pulled-up ladder: lower it, opening the shortcut: terrain.js)
      if (down) {
        this.ui.prompt(`${this.input.lastDevice === 'touch' ? 'Tap' : 'F'}: Revive ${down.name} (all lose 10% max health)`);
        if (presses.has('interact')) this.startRevive(down);
      } else if (atPortal) {
        this.ui.prompt(`${this.input.lastDevice === 'touch' ? 'Tap' : 'F'}: Descend${this.mp.active ? ' (takes the whole party)' : ''}`);
        if (presses.has('interact')) this.descend();
      } else if (stair) {
        this.ui.prompt(`${this.input.lastDevice === 'touch' ? 'Tap' : 'F'}: ${stair.label}`);
        if (presses.has('interact')) this.takeStair(stair);
      } else if (exit) {
        this.ui.prompt(`${this.input.lastDevice === 'touch' ? 'Tap' : 'F'}: ${exit.label} · keep all you carry${this.mp.active ? ' (takes the whole party)' : ''}`);
        if (presses.has('interact')) { if (this.mp.active) this.mp.sendAll({ t: 'extract' }); this.extract(); }
      } else if (ladder) {
        this.ui.prompt(`${this.input.lastDevice === 'touch' ? 'Tap' : 'F'}: Lower the ladder`);
        if (presses.has('interact')) { this.world.terrain.lower(ladder); this.audio.play('clang', 0.6); if (this.mp.active) this.mp.sendAll({ t: 'ladder', i: ladder.i }); }
      } else if (chest) {
        this.ui.prompt(chest.line);
        if (presses.has('interact')) this.chests.tryOpen(chest.c);
      } else if (sealLine) this.ui.prompt(sealLine);
      else if (padLine) this.ui.prompt(padLine);
      else if (performance.now() > (this.ui.smallT || 0)) this.ui.prompt(null);
      if (this.portal) this.portal.ring.material.opacity = 0.6 + Math.sin(this.time * 5) * 0.3;
      // trigger only once the player is fully inside the arena circle, so locking the
      // fog never leaves them standing on ground that just stopped being walkable
      if (!this.bossActive && !this.isGuest) for (const enc of this.encounters) {
        const A = enc.arena;
        if (!enc.defeated && this.allPlayers().some((t) => t.alive && Math.hypot(t.pos.x - A.x, t.pos.z - A.z) < A.r - 2)) { this.startEncounter(enc); break; }
      }
      // safety net: never let the player end up on non-walkable ground
      const enc = this.activeEnc;
      if (this.world.walkable(p.pos.x, p.pos.z, p.radius)) { (this.lastGood ||= p.pos.clone()).copy(p.pos); }
      else if (this.lastGood && this.world.walkable(this.lastGood.x, this.lastGood.z, p.radius)) p.pos.copy(this.lastGood);
      else if (enc) { p.pos.x += (enc.arena.x - p.pos.x) * 0.2; p.pos.z += (enc.arena.z - p.pos.z) * 0.2; }
      // area title when reaching a new module (a chain of modules only)
      if (!this.run) {
        const m = this.world.moduleAt(p.pos.z);
        if (m.i > this.seenMod) { this.seenMod = m.i; this.ui.toast(m.name.toUpperCase(), 3); this.ui.setProgress(m.i + 1, this.world.mods.length); }
      }
      this.minimap.update(rdt);
      this.world.terrain.update(rdt);
      this.comboList.update();
      this.updateFoePanel(rdt);

      this.ui.update(rdt, p);
      this.ui.party(this.mp.active ? [...this.mp.peers.values()] : []);
      if (enc) {
        this.ui.boss.set(enc.boss.hp / enc.boss.maxHp, rdt);
        this.ui.bossStatus(enc.boss.status.bars().map((b) => ({ v: b.v, color: STATUS[b.k].color })));
      }
      this.updateEnemyBars();
    }

    this.updateParryCues();
    this.updateNightLights();
    this.outlineLayers();
    this.world.update(dt, this.time, this.fx, this.player && this.mode !== 'title' ? this.player.pos : { x: 0, z: -4 });
    if (this.mode !== 'title') this.world.dungeon?.wind?.(dt, this); // (a map's wind: the Gantries' gusts, carvedmaps.js)
    this.fx.update(dt);
    this.pfx.update(dt);
    this.fx3d.update(dt, this.camera);
    tickOutfitColors(this.time); // effect colours on outfits (molten, frost, void, gilded)
    if (this.mode === 'play' || this.mode === 'wait') this.weaponFx.update(dt);
    this.updateCamera(rdt);
    if (this.mode !== 'title') this.darkLight(rdt);
    if (this.mode === 'play' && this.player) this.updateGhosts();
  }

  // the enemy you're locked on to: its armour, resistances and elements in a small panel at the top right (under the map)
  updateFoePanel(dt) {
    if ((this.foeT = (this.foeT || 0) - dt) > 0) return;
    this.foeT = 0.1;
    const el = (this.foeEl ||= Object.assign(document.createElement('div'), { id: 'foe-panel', className: 'hidden' }));
    if (!el.isConnected) document.getElementById('hud').append(el);
    const foe = this.player.lock?.alive ? this.player.lock : null;
    el.classList.toggle('hidden', !foe);
    if (!foe) { this.foeShown = null; return; }
    const map = this.minimap.el.classList.contains('hidden') ? null : this.minimap.el.getBoundingClientRect();
    el.style.top = (map ? map.bottom + (this.input.isPhone ? 4 : 8) : 12) + 'px';
    if (this.foeShown === foe) return;
    this.foeShown = foe;
    const NAMES = { grunt: 'Zealot', spear: 'Pike Zealot', archer: 'Needle Gunner', brute: 'War Servitor', effigy: 'Heretic Idol' };
    const name = foe.isBoss ? foe.name.split(',')[0] : `${foe.elite ? ELITE[foe.elite].name + ' ' : ''}${NAMES[foe.type] || FOE_TYPES[foe.type]?.name || foe.type}`;
    const d = foe.def || { armor: 0, res: {} }, deals = Object.keys(foe.elems || {});
    // damage per hit: its moves' hits averaged (an archer's arrow), with its scaling and the elements it adds
    const hits = foe.type === 'archer' ? [12] : Object.entries(foe.moves || {}).filter(([k]) => k !== 'holdBurst').flatMap(([, m]) => (m.hits || []).filter((h) => h.dmg > 0 && !h.pctHp).map((h) => h.dmg));
    const perHit = hits.length ? Math.round(sumParts(enemyParts((hits.reduce((a, b) => a + b, 0) / hits.length) * NUM * (foe.dmgScale || 1), foe.elems))) : 0;
    const res = RES_ELEMS.filter((k) => d.res?.[k]).map((k) => `<span class="fp-res" style="color:${TYPE_COLOR[k]}">${k[0].toUpperCase() + k.slice(1)} ${d.res[k]}%</span>`).join('') || '<span class="fp-none">none</span>';
    el.innerHTML = `<div class="fp-name">${name}</div>`
      + (perHit ? `<div class="fp-row"><b>Damage per hit</b><span>${perHit}</span></div>` : '')
      + `<div class="fp-row"><b>Crit chance</b><span>${d.crit || 0}%</span></div><div class="fp-row"><b>Crit damage</b><span>+${50 + (d.critDmg || 0)}%</span></div>`
      + `<div class="fp-row"><b>Armour</b><span>${d.armor}%</span></div><div class="fp-bar"><i style="width:${d.armor / 0.6}%"></i></div>`
      + `<div class="fp-row"><b>Resistances</b></div><div class="fp-list">${res}</div>`
      + (deals.length ? `<div class="fp-row"><b>Deals</b></div><div class="fp-list">${deals.map((k) => `<span class="fp-res" style="color:${TYPE_COLOR[k]}">${k[0].toUpperCase() + k.slice(1)}</span>`).join('')}</div>` : '');
  }

  toggleLock() {
    const p = this.player;
    if (p.lock) { p.lock = null; return; }
    let best = null, bs = Infinity;
    // with a mouse: the enemy nearest the cursor on screen; touch: the nearest one the way you're heading
    const m = this.pings.mouse, mouse = m.seen && !this.input.isPhone && this.input.lastDevice !== 'touch';
    const mv = this.input.move();
    const aim = Math.hypot(mv.x, mv.y) > 0.2 ? Math.atan2(mv.x, -mv.y) : p.yaw;
    const v = new THREE.Vector3();
    for (const e of this.enemiesAll()) {
      if (!e.alive) continue;
      const d = p.distTo(e);
      if (d > 16) continue;
      let s;
      if (mouse) {
        v.set(e.pos.x, 1.1 * e.rig.root.scale.y + (e.y || 0) + (e.pos.y || 0), e.pos.z).project(this.camera);
        if (v.z > 1) continue;
        s = Math.hypot((v.x * 0.5 + 0.5) * innerWidth - m.x, (-v.y * 0.5 + 0.5) * innerHeight - m.y);
      } else s = d + Math.abs(angDiff(aim, p.yawTo(e.pos))) * 4;
      if (s < bs) { bs = s; best = e; }
    }
    p.lock = best;
  }

  separate() {
    const pp = this.player.pos, all = [this.player, ...this.enemies.filter((e) => e.alive && Math.abs(e.pos.z - pp.z) < 30 && Math.abs(e.pos.x - pp.x) < 30)];
    const enc = this.activeEnc;
    if (enc && enc.boss.alive && enc.boss.y < 1) all.push(enc.boss);
    const p = this.player;
    if (p.spectral?.visible) {
      // the spectral shield is a solid wall: enemies can't walk through it
      const f = p.fwd(), hw = p.spectralWidth / 2;
      const cx = p.pos.x + f.x * 0.75, cz = p.pos.z + f.z * 0.75;
      for (const e of all) {
        if (e === p) continue;
        const dx = e.pos.x - cx, dz = e.pos.z - cz, d = Math.hypot(dx, dz), m = hw + e.radius;
        if (d < m && d > 1e-4) e.move(dx / d * (m - d), dz / d * (m - d));
      }
    }
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      if (!a.alive && a !== this.player) continue;
      if (a === this.player && (a.state === 'dead')) continue;
      if (a === this.player && a.ripNeck && b === a.riposteTarget) continue; // (on its back with the knife in: no shoving apart)
      const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz), m = a.radius + b.radius;
      if (d < m && d > 1e-4) {
        const push = (m - d);
        // the boss and brutes are immovable for the player
        const wa = b.isBoss || b.heavy ? 1 : 0.5, wb = 1 - wa;
        a.move(-dx / d * push * wa, -dz / d * push * wa);
        b.move(dx / d * push * wb, dz / d * push * wb);
      }
    }
  }

  updateEnemyBars() {
    const list = [];
    const v = new THREE.Vector3();
    const w = window.innerWidth, h = window.innerHeight;
    for (const e of this.enemies) {
      if (!e.alive || e.T?.noBar || (e.hpShow <= 0 && this.player.lock !== e && !e.status.bars().length)) continue; // (a shrine's bell: no bar)
      v.set(e.pos.x, 2.25 * e.rig.root.scale.y + (e.pos.y || 0), e.pos.z).project(this.camera);
      if (v.z > 1) continue;
      list.push({ x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, v: e.hp / e.maxHp, status: e.status.bars().map((b) => ({ k: b.k, flash: b.flash, color: STATUS[b.k].color })) });
    }
    this.ui.enemyBars(list);
  }

  updateCamera(dt) {
    const cam = this.camera;
    if (this.mode === 'title' || !this.player) {
      const a = this.time * 0.08;
      const b = { x: 0, z: -8 };
      this.camPos.set(b.x + Math.sin(a) * 11, 7, b.z + Math.cos(a) * 11);
      cam.position.copy(this.camPos);
      cam.lookAt(b.x, 1, b.z);
      return;
    }
    const p = this.player;
    if (this.debugCam) {
      const d = this.debugCam, t = d.follow ? d.follow.pos : { x: 0, z: 0 };
      cam.position.set(t.x + d.off[0], d.off[1], t.z + d.off[2]); cam.lookAt(t.x, d.lookY ?? 1, t.z); return;
    }
    const aspect = cam.aspect;
    let dist = this.bossActive ? 1.22 : 1;
    if (aspect < 1.3) dist *= 1.35;
    const off = new THREE.Vector3(0, 10.5 * dist, 8.4 * dist);
    const focus = new THREE.Vector3(p.pos.x, 0.8 + (p.pos.y || 0), p.pos.z);
    if (p.lock && p.lock.alive) {
      const t = p.lock.pos;
      const d = Math.min(8, p.distTo(p.lock));
      const k = d / Math.max(0.01, p.distTo(p.lock));
      focus.x += (t.x - p.pos.x) * k * 0.4; focus.z += (t.z - p.pos.z) * k * 0.4;
    } else if (this.activeEnc && this.activeEnc.boss.alive) {
      const B = this.activeEnc.boss;
      focus.x += (B.pos.x - p.pos.x) * 0.22; focus.z += (B.pos.z - p.pos.z) * 0.22;
    } else if (p.vel) {
      focus.addScaledVector(p.vel, 0.18);
    }
    const want = focus.clone().add(off);
    const k = 1 - Math.exp(-5 * dt);
    this.camPos.lerp(want, k);
    this.camLook.lerp(focus, 1 - Math.exp(-7 * dt));
    const sh = this.fx.shakeOffset(new THREE.Vector3());
    cam.position.copy(this.camPos).add(sh);
    cam.lookAt(this.camLook.x + sh.x * 0.5, this.camLook.y, this.camLook.z - 0.6);
    if (this.camTilt) cam.rotateZ(this.camTilt); // (the world leaning: Saint Ferrum's deck as the Anvil steps, ferrumboss.js)

    // lock-on marker
    const L = p.lock;
    this.lockSprite.visible = !!(L && L.alive);
    if (L && L.alive) this.lockSprite.position.set(L.pos.x, L.y + 1.25 * L.rig.root.scale.y + (L.pos.y || 0), L.pos.z);
  }
}

window.game = new Game();
