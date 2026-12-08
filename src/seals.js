// The five seals of a dungeon (placed by dungeon.js). Break three to open the door to the mini boss; the fourth and
// fifth pay bonus gold. Each is guarded:
//   elite  - an elite and its pack stand round the shrine: kill them all and the seal breaks
//   circle - stand in the ring round the shrine for 30 s (time only runs with someone inside; it slips back slowly
//            when nobody is), while waves come in from the chamber's edges; when it breaks, every enemy left in
//            the chamber fades away
//   altar  - three cursed effigies stand round the shrine; once you come near, enemies pour out of it every few
//            seconds until all three are broken
//   valve  - (the Sump Lines) three flood valves stand round the shrine, 6-7 m out: stand at one for 5 s to turn it
//            (it slips back slowly when nobody is at it) while the drowned come in from the edges every 7 s; all three
//            open and the shrine drowns
//   bells  - (Saint Orsk's Spire) three bells hang in frames round the shrine and the choir sings a hymn of four notes
//            on them, again every 7 s: strike the bells in that order. A wrong bell starts the hymn over and calls
//            the choir's guards in; the fourth right note breaks the shrine. Every 14 s a straggler comes anyway
// The host (or a solo player) runs them and tells the party: 'seal' messages (event started, progress, broken) and
// 'rsv' for each enemy called in (they were built with the dungeon and wait off stage, so ids match everywhere).
import { NUM } from './scale.js';
import { partyCount } from './progress.js';
import * as THREE from 'three';
import { SEALS_NEEDED } from './dungeon.js';

const HOLD_TIME = 30, WAVES = [0, 7, 14, 21], ALTAR_EVERY = 5;
const VALVE_TIME = 5, VALVE_REACH = 1.7, VALVE_EVERY = 7, BELL_EVERY = 7, NOTE = 0.85, BELL_TRICKLE = 14;
const BARRAGE_TIME = 2, BARRAGE_REACH = 1.7, BARRAGE_EVERY = 7, BARRAGE_VOLLEY = 2.5;
const BELL_COLORS = [0xff4a2a, 0xffd050, 0xb070ff]; // each bell its own colour, so the hymn can be read
// the Sunless Deep's: the Ore Cart (push it home: faster with more pushing), the Lantern Run (carry the light home;
// struck, you drop it; left on the floor it gutters out and goes back to its hook), the Prism (turn three mirrors a
// notch a second until the beam runs home)
const BELLOWS_REACH = 1.9, BELLOWS_PUMP = 10, BELLOWS_DECAY = 7, BELLOWS_BAND = [45, 70], BELLOWS_HOLD = 20, BELLOWS_OUT = 1.5, BELLOWS_EVERY = 7;
const CART_REACH = 2.3, CART_SPEED = 1.5, CART_EVERY = 6, CRANE_REACH = 2.0, CRANE_SPEED = 1.3, CRANE_EVERY = 7, LANTERN_REACH = 1.4, LANTERN_HOME = 2.6, LANTERN_OUT = 8, LANTERN_EVERY = 7, MIRROR_REACH = 1.8, MIRROR_TURN = 1.0, PRISM_EVERY = 8;

const rgb = (hex) => [(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255];

export class Seals {
  constructor(game) {
    this.game = game; this.list = []; this.broken = 0; this.label = null; this.sendT = 0;
  }

  setup(world) {
    this.world = world;
    this.list = (world.seals || []).map((def) => ({ def, state: 'idle', prog: 0, waves: 0, spawnT: 0 }));
    this.broken = 0;
    this.enc = world.dungeon?.enc || null;
    this.label = null;
    if (this.enc) this.makeLabel();
  }

  get active() { return this.list.length > 0; }
  playersNear(x, z, r) { return this.game.allPlayers().some((p) => p.alive && Math.hypot(p.pos.x - x, p.pos.z - z) < r); }

  update(dt) {
    if (!this.list.length) return;
    const g = this.game;
    for (const s of this.list) {
      if (s.def.valves) this.drawValves(s, dt);
      if (s.def.song) this.drawBells(s, dt);
      if (s.def.cart) this.drawCart(s, dt);
      if (s.def.crane) this.drawCrane(s, dt);
      if (s.def.bellows) this.drawBellows(s, dt);
      if (s.def.lantern) this.drawLantern(s, dt);
      if (s.def.prism) this.drawPrism(s, dt);
      if (s.def.posts) this.drawFlares(s, dt);
      if (s.def.ring) {
        // the ring brightens while the circle is being held
        s.def.ring.material.opacity = s.state === 'active' ? 0.55 + Math.sin(g.time * 8) * 0.2 : s.state === 'broken' ? 0 : 0.3;
        s.def.ring.scale.setScalar(s.state === 'active' ? 1 - (s.prog / HOLD_TIME) * 0.15 : 1);
      }
    }
    // the boss door: three broken seals open it, whatever else happens (checked every frame, on every device)
    this.checkDoor();
    if (g.isGuest) return;
    // the host repeats which seals are broken every couple of seconds, so a teammate who missed one catches up
    if (g.mp.active && (this.syncT = (this.syncT ?? 2) - dt) <= 0) {
      this.syncT = 2;
      const b = this.list.filter((x) => x.state === 'broken').map((x) => x.def.i);
      if (b.length) g.mp.sendAll({ t: 'seal', s: 'sync', b });
    }
    this.sendT -= dt;
    for (const s of this.list) {
      if (s.state === 'broken') continue;
      const d = s.def;
      if (d.kind === 'elite') {
        if (d.guards.every((sp) => !sp.enemy.alive)) this.breakSeal(s);
      } else if (d.kind === 'altar') {
        const eff = d.effigies.map((sp) => sp.enemy);
        if (s.state === 'idle' && (this.playersNear(d.x, d.z, 10) || eff.some((e) => e.hp < e.maxHp))) this.start(s);
        if (s.state === 'active' && (s.spawnT -= dt) <= 0) { s.spawnT = ALTAR_EVERY; this.callIn(s, 2, true); } // (until its 8 / 10 / 11 are out)
        if (eff.every((e) => !e.alive)) this.breakSeal(s);
      } else if (d.kind === 'valve') {
        if (s.state === 'idle' && this.playersNear(d.x, d.z, 11)) { this.start(s); s.spawnT = 1.5; }
        if (s.state !== 'active') continue;
        for (const v of d.valves) {
          if (v.done) continue;
          v.prog = this.playersNear(v.x, v.z, VALVE_REACH) ? v.prog + dt : Math.max(0, v.prog - dt * 0.35);
          if (v.prog >= VALVE_TIME) { v.done = true; this.valveOpened(s, v); }
        }
        if ((s.spawnT -= dt) <= 0) { s.spawnT = VALVE_EVERY; this.callIn(s, partyCount(2, this.world.dungeon.players), false); }
        if (d.valves.every((v) => v.done)) this.breakSeal(s);
        else if (this.sendT <= 0 && g.mp.active) g.mp.sendAll({ t: 'seal', i: d.i, s: 'p', v: d.valves.map((v) => Math.round(v.prog * 10) / 10) });
      } else if (d.kind === 'barrage') {
        if (s.state === 'idle' && this.playersNear(d.x, d.z, 11)) { this.start(s); s.spawnT = 1.5; }
        if (s.state !== 'active') continue;
        for (const p of d.posts) {
          if (p.done) continue;
          p.prog = this.playersNear(p.x, p.z, BARRAGE_REACH) ? p.prog + dt : Math.max(0, p.prog - dt * 0.35);
          if (p.prog >= BARRAGE_TIME) { p.done = true; this.flareLit(s, p); }
        }
        if ((s.spawnT -= dt) <= 0) { s.spawnT = BARRAGE_EVERY; this.callIn(s, partyCount(2, this.world.dungeon.players), false); }
        // all 3 lit → volley after 2.5 s
        if (d.posts.every((p) => p.done)) {
          if (s.volleyT == null) s.volleyT = BARRAGE_VOLLEY;
          s.volleyT -= dt;
          if (s.volleyT <= 0) { this.fireVolley(s); this.breakSeal(s); }
        }
        else if (this.sendT <= 0 && g.mp.active) g.mp.sendAll({ t: 'seal', i: d.i, s: 'bp', v: d.posts.map((p) => Math.round(p.prog * 10) / 10), l: d.posts.map((p) => p.done ? 1 : 0) });
      } else if (d.kind === 'cart') {
        const C = d.cart, at = this.cartPos(d);
        const pushers = g.allPlayers().filter((p) => p.alive && Math.hypot(p.pos.x - at.x, p.pos.z - at.z) < CART_REACH).length;
        if (s.state === 'idle' && pushers) this.start(s);
        if (s.state !== 'active') continue;
        if (pushers) C.prog = Math.min(C.len, C.prog + dt * CART_SPEED * (1 + (pushers - 1) * 0.4));
        if ((s.spawnT = (s.spawnT ?? 2) - dt) <= 0) { s.spawnT = CART_EVERY; this.callIn(s, partyCount(2, this.world.dungeon.players), false); }
        if (C.prog >= C.len) this.breakSeal(s);
        else if (this.sendT <= 0 && g.mp.active) g.mp.sendAll({ t: 'seal', i: d.i, s: 'p', c: Math.round(C.prog * 10) / 10 });
      } else if (d.kind === 'crane') {
        const CR = d.crane;
        let anyHauling = false;
        for (const L of CR.loads) {
          if (L.done) continue;
          const lx = L.from.x + Math.sin(L.ang) * L.prog, lz = L.from.z + Math.cos(L.ang) * L.prog;
          const haulers = g.allPlayers().filter((p) => p.alive && Math.hypot(p.pos.x - lx, p.pos.z - lz) < CRANE_REACH).length;
          if (haulers) {
            anyHauling = true;
            L.prog = Math.min(L.len, L.prog + dt * CRANE_SPEED * (1 + (haulers - 1) * 0.4));
            L.swing = Math.min(0.4, (L.swing || 0) + dt * 0.3);
            if (L.prog >= L.len) {
              L.done = true; g.audio.play('slam', 0.7);
              const ex = L.from.x + Math.sin(L.ang) * L.len, ez = L.from.z + Math.cos(L.ang) * L.len;
              g.impact?.(ex, ez, 3, 0.8);
            }
          } else {
            L.swing = Math.max(0, (L.swing || 0) - dt * 0.5);
          }
        }
        if (s.state === 'idle' && anyHauling) this.start(s);
        if (s.state !== 'active') continue;
        if ((s.spawnT = (s.spawnT ?? 2) - dt) <= 0) { s.spawnT = CRANE_EVERY; this.callIn(s, partyCount(2, this.world.dungeon.players), false); }
        if (CR.loads.every((L) => L.done)) this.breakSeal(s);
        else if (this.sendT <= 0 && g.mp.active) g.mp.sendAll({ t: 'seal', i: d.i, s: 'p', cr: CR.loads.map((L) => Math.round(L.prog * 10) / 10) });
      } else if (d.kind === 'bellows') {
        // the bellows: each one worked (someone at it) pumps the furnace's pressure up, which bleeds away on its own;
        // in the green band it counts toward the burst; once it's been there, out of the band too long it surges
        const B = d.bellows, ps = g.allPlayers().filter((p) => p.alive);
        let pumps = 0;
        for (const b of B.list) { b.on = ps.some((p) => Math.hypot(p.pos.x - b.x, p.pos.z - b.z) < BELLOWS_REACH); if (b.on) pumps++; }
        if (s.state === 'idle' && pumps) this.start(s);
        if (s.state !== 'active') continue;
        B.p = Math.max(0, Math.min(100, B.p + (pumps * BELLOWS_PUMP - BELLOWS_DECAY) * dt));
        const inBand = B.p >= BELLOWS_BAND[0] && B.p <= BELLOWS_BAND[1];
        if (inBand) { B.held += dt; B.seen = true; B.out = 0; }
        else if (B.seen && (B.out += dt) >= BELLOWS_OUT) this.surge(s);
        if ((s.spawnT = (s.spawnT ?? 3) - dt) <= 0) { s.spawnT = BELLOWS_EVERY; this.callIn(s, partyCount(2, this.world.dungeon.players), false); }
        if (B.held >= BELLOWS_HOLD) this.breakSeal(s);
        else if (this.sendT <= 0 && g.mp.active) g.mp.sendAll({ t: 'seal', i: d.i, s: 'p', bw: [Math.round(B.p), Math.round(B.held * 10) / 10] });
      } else if (d.kind === 'lantern') {
        const L = d.lantern, ps = g.allPlayers().filter((p) => p.alive);
        if (L.state === 'hook' || L.state === 'floor') {
          L.lock = Math.max(0, (L.lock || 0) - dt);
          const p = L.lock > 0 ? null : ps.find((q) => Math.hypot(q.pos.x - L.x, q.pos.z - L.z) < LANTERN_REACH);
          if (p) { if (s.state === 'idle') this.start(s); L.state = 'carried'; L.who = p; L.hp = p.hp; g.audio.play('ping', 0.6); g.ui.toastSmall?.('CARRY THE LANTERN TO THE SHRINE'); }
          else if (L.state === 'floor' && (L.t -= dt) <= 0) { L.state = 'hook'; L.x = L.hook.x; L.z = L.hook.z; g.ui.toastSmall?.('THE LANTERN GUTTERS OUT · BACK TO ITS HOOK'); }
        }
        if (L.state === 'carried') {
          const p = L.who;
          if (!p?.alive || p.hp < L.hp - 0.5) {
            // knocked out of their hands: it rolls a step away and can't be snatched up for a moment
            const a = Math.random() * Math.PI * 2; let x = p.pos.x + Math.cos(a) * 1.8, z = p.pos.z + Math.sin(a) * 1.8;
            if (!this.world.walkable(x, z, 0.3)) { x = p.pos.x; z = p.pos.z; }
            L.state = 'floor'; L.t = LANTERN_OUT; L.lock = 1.2; L.x = x; L.z = z; g.audio.play('clang', 0.5); g.ui.toastSmall?.('THE LANTERN FALLS · PICK IT UP');
          }
          else { L.hp = p.hp; L.x = p.pos.x; L.z = p.pos.z; if (Math.hypot(p.pos.x - d.x, p.pos.z - d.z) < LANTERN_HOME) this.breakSeal(s); }
        }
        if (s.state === 'active' && (s.spawnT = (s.spawnT ?? 3) - dt) <= 0) { s.spawnT = LANTERN_EVERY; this.callIn(s, partyCount(2, this.world.dungeon.players), false); }
        if (s.state === 'active' && this.sendT <= 0 && g.mp.active) g.mp.sendAll({ t: 'seal', i: d.i, s: 'p', L: [L.state, Math.round(L.x * 10) / 10, Math.round(L.z * 10) / 10] });
      } else if (d.kind === 'prism') {
        const P = d.prism;
        if (s.state === 'idle' && this.playersNear(d.x, d.z, 11)) this.start(s);
        if (s.state !== 'active') continue;
        for (const m of P.mirrors) {
          if (!this.playersNear(m.x, m.z, MIRROR_REACH)) { m.prog = 0; continue; }
          if ((m.prog += dt) >= MIRROR_TURN) { m.prog = 0; m.notch = (m.notch + 1) % 8; g.audio.play('clang', 0.3); }
        }
        if ((s.spawnT = (s.spawnT ?? 3) - dt) <= 0) { s.spawnT = PRISM_EVERY; this.callIn(s, partyCount(2, this.world.dungeon.players), false); }
        if (P.mirrors.every((m) => m.notch === m.want)) this.breakSeal(s);
        else if (this.sendT <= 0 && g.mp.active) g.mp.sendAll({ t: 'seal', i: d.i, s: 'p', m: P.mirrors.map((m) => m.notch) });
      } else if (d.kind === 'bells') {
        if (s.state === 'idle' && this.playersNear(d.x, d.z, 12)) this.start(s);
        if (s.state === 'active' && (s.spawnT = (s.spawnT ?? BELL_TRICKLE) - dt) <= 0) { s.spawnT = BELL_TRICKLE; this.callIn(s, 1, false); }
      } else {
        const inside = this.playersNear(d.x, d.z, d.radius);
        if (s.state === 'idle' && inside) this.start(s);
        if (s.state !== 'active') continue;
        s.prog = inside ? s.prog + dt : Math.max(0, s.prog - dt * 0.25);
        const due = WAVES.filter((t) => s.prog >= t).length;
        while (s.waves < due) { s.waves++; this.callIn(s, partyCount(2, this.world.dungeon.players), false); } // 2 / 2 / 3 a wave by party size
        if (s.prog >= HOLD_TIME) this.breakSeal(s);
        else if (this.sendT <= 0 && g.mp.active) g.mp.sendAll({ t: 'seal', i: d.i, s: 'p', p: Math.round(s.prog * 10) / 10 });
      }
    }
    if (this.sendT <= 0) this.sendT = 0.25;
  }

  // bring n waiting enemies into the fight: out of the altar, or in from the chamber's edges
  callIn(s, n, fromAltar) {
    const d = s.def, g = this.game;
    for (let k = 0; k < n; k++) {
      const sp = d.reserves.find((r) => r.enemy.reserve);
      if (!sp) return;
      let x, z;
      if (fromAltar) { const a = Math.random() * Math.PI * 2; x = d.x + Math.cos(a) * 2.2; z = d.z + Math.sin(a) * 2.2; }
      else { const p = d.spawnPts[Math.floor(Math.random() * d.spawnPts.length)]; x = p.x + (Math.random() - 0.5); z = p.z + (Math.random() - 0.5); }
      g.activateReserve(sp.enemy, x, z);
    }
  }

  start(s, net = false) {
    if (s.state !== 'idle') return;
    s.state = 'active';
    const g = this.game;
    g.audio.play('fog');
    g.ui.toast({ circle: 'HOLD THE UPLINK', valve: 'OPEN THE FLOOD VALVES', bells: 'RING THE BELLS AS THE CHOIR SINGS', cart: 'PUSH THE ORE CART HOME', crane: 'HAUL THE LOADS TO THE DROP', bellows: 'WORK THE BELLOWS · KEEP THE PRESSURE IN THE GREEN', lantern: 'BRING THE LIGHT TO THE SHRINE', prism: 'TURN THE MIRRORS · BEND THE LIGHT HOME', barrage: 'LIGHT THE FLARES · CALL THE GUNS' }[s.def.kind] || 'DESTROY THE HERETIC IDOLS', 2.2);
    if (s.def.song) { s.step = 0; s.playT = BELL_EVERY - 1.2; } // (the choir starts at once)
    if (!net && g.mp.active && !g.isGuest) g.mp.sendAll({ t: 'seal', i: s.def.i, s: 'a' });
  }

  breakSeal(s, net = false) {
    if (s.state === 'broken') return;
    const g = this.game, d = s.def;
    s.state = 'broken'; d.broken = true;
    d.crystal.visible = false; d.beam.visible = false;
    this.broken = this.list.filter((x) => x.state === 'broken').length;
    const opens = this.checkDoor();
    // whoever was still waiting to be called in stays away
    for (const sp of d.reserves) if (sp.enemy.reserve) g.reserves = g.reserves.filter((e) => e !== sp.enemy);
    // a held circle: everything still fighting in its chamber fades away (no gold or hearts; they count as cleared)
    if (d.kind === 'circle' && !g.isGuest) for (const e of g.enemies) {
      if (!e.alive || e.isBoss || e.mod !== d.mod) continue;
      try {
        e.vanished = true;
        g.fx.burst(new THREE.Vector3(e.pos.x, 1 + (e.pos.y || 0), e.pos.z), 18, [0.7, 0.5, 1], 3, 0.7, 0.25);
        e.die(true); e.rig.root.visible = false;
      } catch (err) { console.warn('circle clear', err); }
    }
    const at = new THREE.Vector3(d.x, 3.7, d.z);
    g.pfx?.play('parry', at);
    g.fx.burst(at, 40, [0.8, 0.5, 1], 6, 0.9, 0.3);
    g.fx.shockwave(d.x, d.z, 5);
    g.fx.addShake(0.4);
    g.audio.play('bonfire');
    if (!net && g.mp.active && !g.isGuest) g.mp.sendAll({ t: 'seal', i: d.i, s: 'b' });
    g.ui.toast(this.broken <= SEALS_NEEDED ? `WARD SHRINE BROKEN ${this.broken}/${SEALS_NEEDED}` : 'WARD SHRINE BROKEN', 2.5);
    if (opens) setTimeout(() => g.ui.toast('THE BLAST DOOR GRINDS OPEN', 3), 2600);
    if (opens) g.bossPortal?.(d); // (a raid: a way straight down to the boss opens by the last shrine: main.js)
    this.drawLabel();
  }

  // the door to the mini boss opens once three seals are broken (true the moment it opens); nothing else counts.
  // Before the fight it's fog you can walk through; once the fight starts the fight closes it as usual
  checkDoor() {
    if (!this.enc || !this.enc.sealed || this.enc.active) return false;
    if (this.list.filter((x) => x.state === 'broken').length < SEALS_NEEDED) return false;
    this.enc.sealed = false;
    this.world.setGate(this.enc.gateIn, true, true);
    this.drawLabel();
    return true;
  }

  // party: the host's word on a seal
  onNet(d) {
    if (d.s === 'sync') { for (const i of d.b || []) { const x = this.list.find((y) => y.def.i === i); if (x && x.state !== 'broken') this.breakSeal(x, true); } return; }
    const s = this.list.find((x) => x.def.i === d.i);
    if (!s) return;
    if (d.s === 'a') this.start(s, true);
    else if (d.s === 'p') {
      if (s.state === 'idle') this.start(s, true);
      if (d.v) d.v.forEach((p, k) => { const v = s.def.valves?.[k]; if (v && !v.done) v.prog = p; });
      else if (d.c != null) s.def.cart.prog = d.c;
      else if (d.bw) { const B = s.def.bellows; [B.p, B.held] = d.bw; }
      else if (d.cr) d.cr.forEach((v, k) => { const L = s.def.crane?.loads[k]; if (L) { L.prog = v; if (v >= L.len) L.done = true; } });
      else if (d.L) { const L = s.def.lantern; [L.state, L.x, L.z] = d.L; }
      else if (d.m) d.m.forEach((n, k) => { if (s.def.prism.mirrors[k]) s.def.prism.mirrors[k].notch = n; });
      else s.prog = d.p;
    }
    else if (d.s === 'vo') { const v = s.def.valves?.[d.k]; if (v && !v.done) { v.done = true; v.prog = VALVE_TIME; this.valveOpened(s, v, true); } }
    else if (d.s === 'bp') {
      if (s.state === 'idle') this.start(s, true);
      if (d.v) d.v.forEach((p, k) => { const post = s.def.posts?.[k]; if (post && !post.done) post.prog = p; });
      if (d.l) d.l.forEach((lit, k) => { const post = s.def.posts?.[k]; if (lit && post && !post.done) { post.done = true; post.prog = BARRAGE_TIME; this.flareLit(s, post, true); } });
    }
    else if (d.s === 'bl') { const post = s.def.posts?.[d.k]; if (post && !post.done) { post.done = true; post.prog = BARRAGE_TIME; this.flareLit(s, post, true); } }
    else if (d.s === 'bell') { if (s.state === 'idle') this.start(s, true); this.ring(s, d.b, !!d.ok, d.step, true); }
    else if (d.s === 'b') this.breakSeal(s, true);
  }

  // "SEALED 1/3" over the boss door
  makeLabel() {
    const gate = this.world.gates[this.enc.gateIn];
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const tex = new THREE.CanvasTexture(c);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    s.scale.set(4, 1, 1); s.position.set(gate.x, gate.alongX ? 4.2 : 6.6, gate.z); s.renderOrder = 9;
    this.world.mods[this.enc.mod].group.add(s);
    this.label = { s, c, tex };
    this.drawLabel();
  }

  drawLabel() {
    if (!this.label) return;
    const { c, tex, s } = this.label, g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    const open = this.broken >= SEALS_NEEDED;
    s.visible = !open;
    g.font = 'bold 34px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 6; g.strokeStyle = '#000';
    const t = `LOCKED ${Math.min(this.broken, SEALS_NEEDED)}/${SEALS_NEEDED}`;
    g.strokeText(t, 128, 32); g.fillStyle = '#c99aff'; g.fillText(t, 128, 32);
    tex.needsUpdate = true;
  }

  // ---------- flood valves ----------
  valveOpened(s, v, net = false) {
    const g = this.game, d = s.def;
    g.fx.burst({ x: v.x, y: 1.9, z: v.z }, 30, [0.85, 0.95, 0.95], 4, 0.9, 0.3); // a gout of steam
    g.fx.shockwave(v.x, v.z, 2, 0x5ae0b0, 0.4);
    g.audio.play('clang', 0.8); g.audio.play('fog', 0.5);
    const k = d.valves.indexOf(v), n = d.valves.filter((x) => x.done).length;
    if (n < 3) g.ui.toastSmall?.(`VALVE OPEN ${n}/3`);
    if (!net && g.mp.active && !g.isGuest) g.mp.sendAll({ t: 'seal', i: d.i, s: 'vo', k });
  }
  // on every screen: a wheel turns while it's worked, its gauge creeps from red to green, steam spits from the vent
  drawValves(s, dt) {
    const g = this.game;
    for (const v of s.def.valves) {
      const k = Math.min(1, v.prog / VALVE_TIME), moving = s.state === 'active' && !v.done && v.prog > (v.last ?? 0) + 1e-4;
      v.last = v.prog;
      if (moving) { v.wheel.rotation.z -= dt * 2.4; if (Math.random() < dt * 12) g.fx.add.spawn({ x: v.x + (Math.random() - 0.5) * 0.3, y: 2.1, z: v.z + (Math.random() - 0.5) * 0.3, vy: 1.6, life: 0.8, size: 0.2, size1: 0.6, r: 0.8, g: 0.85, b: 0.85, alpha: 0.5 }); }
      v.lamp.color.setRGB(1 - k * 0.65, 0.23 + k * 0.65, 0.14 + k * 0.5);
      v.needle.rotation.z = 1.2 - k * 2.4;
    }
  }

  // ---------- barrage (flare posts) ----------
  flareLit(s, p, net = false) {
    const g = this.game, d = s.def;
    // red flare burst
    g.fx.burst({ x: p.x, y: 2.5, z: p.z }, 30, [1, 0.3, 0.15], 4, 0.9, 0.3);
    g.fx.shockwave(p.x, p.z, 2, 0xff3020, 0.4);
    g.audio.play('clang', 0.7); g.audio.play('fog', 0.4);
    // switch on the light
    p.capMat.color.setHex(0xff5a3a);
    p.light.power = 8;
    // telegraph a random spot 3-5 m from the shrine
    const a = Math.random() * Math.PI * 2, dist = 3 + Math.random() * 2;
    const tx = d.x + Math.cos(a) * dist, tz = d.z + Math.sin(a) * dist;
    g.fx.telegraph(tx, tz, 3, BARRAGE_VOLLEY, 0xff3020);
    (s.targets ||= []).push({ x: tx, z: tz });
    const n = d.posts.filter((x) => x.done).length;
    if (n < 3) g.ui.toastSmall?.(`FLARE LIT ${n}/3`);
    if (!net && g.mp.active && !g.isGuest) g.mp.sendAll({ t: 'seal', i: d.i, s: 'bl', k: d.posts.indexOf(p) });
  }
  fireVolley(s) {
    const g = this.game;
    for (const t of (s.targets || [])) {
      g.impact(t.x, t.z, 3, 0.8);
      // dust burst
      g.fx.burst({ x: t.x, y: 0.3, z: t.z }, 20, [0.6, 0.5, 0.4], 3, 0.6, 0.25);
      // damage players in radius
      for (const p of g.allPlayers()) {
        if (!p.alive) continue;
        const d = Math.hypot(p.pos.x - t.x, p.pos.z - t.z);
        if (d < 3 + (p.radius || 0) * 0.5) g.projectileHit(p, { dmg: 40 * NUM, knock: 'heavy', src: [t.x, t.z] });
      }
    }
    g.fx.addShake(0.5);
  }
  drawFlares(s, dt) {
    const g = this.game;
    for (const p of s.def.posts) {
      if (p.done) continue;
      const moving = s.state === 'active' && p.prog > (p.last ?? 0) + 1e-4;
      p.last = p.prog;
      if (moving && Math.random() < dt * 8) g.fx.add.spawn({ x: p.x + (Math.random() - 0.5) * 0.2, y: 2.3, z: p.z + (Math.random() - 0.5) * 0.2, vy: 1.2, life: 0.5, size: 0.15, size1: 0.4, r: 1, g: 0.4, b: 0.2, alpha: 0.5 });
    }
  }

  // ---------- choir bells ----------
  // a strike on one of a shrine's bells (foes.js chime: called where the enemies are run, the host in a party)
  strike(e) {
    const g = this.game;
    if (g.isGuest) return;
    for (const s of this.list) {
      const d = s.def, b = d.chimes?.findIndex((sp) => sp.enemy === e) ?? -1;
      if (b < 0) continue;
      if (s.state === 'broken') return;
      if (g.time - (s.struckAt ?? -9) < 0.35) return; // (a combo's hits are one strike)
      s.struckAt = g.time;
      if (s.state === 'idle') this.start(s);
      const ok = d.song[s.step || 0] === b;
      const step = ok ? (s.step || 0) + 1 : 0;
      if (g.mp.active) g.mp.sendAll({ t: 'seal', i: d.i, s: 'bell', b, ok: ok ? 1 : 0, step });
      this.ring(s, b, ok, step);
      if (!ok) this.callIn(s, partyCount(2, this.world.dungeon.players), false); // the choir answers a wrong note
      else if (step >= d.song.length) this.breakSeal(s);
      return;
    }
  }
  // a bell rung (on every screen): it swings, sounds, and flashes gold (right) or red (wrong, and the hymn starts over)
  ring(s, b, ok, step, net = false) {
    const g = this.game, d = s.def, e = d.chimes?.[b]?.enemy;
    s.step = step;
    if (e) { e.swing = 1; g.fx.burst({ x: e.pos.x, y: 2.1 + (e.pos.y || 0), z: e.pos.z }, ok ? 22 : 14, ok ? [1, 0.85, 0.4] : [1, 0.25, 0.15], 4, 0.6, 0.25); g.fx.shockwave(e.pos.x, e.pos.z, ok ? 2.5 : 1.6, ok ? 0xffd070 : 0xff3a24, 0.4); e.flashT = 0.5; e.flashOk = ok; }
    g.audio.play('clang', ok ? 0.9 : 0.6); if (ok) g.audio.play('parry', 0.25);
    if (!ok) { g.ui.toastSmall?.('A WRONG NOTE · THE CHOIR ANSWERS'); s.playT = BELL_EVERY - 1.5; }
    else if (step < d.song.length) g.ui.toastSmall?.(`THE HYMN ${step}/${d.song.length}`);
  }
  // on every screen: the choir sings the hymn on the bells every few seconds (each bell lights in its colour); a
  // struck bell swings and flashes
  drawBells(s, dt) {
    const g = this.game, d = s.def;
    let singing = -1;
    if (s.state === 'active') {
      s.playT = (s.playT ?? 0) + dt;
      if (s.playT >= BELL_EVERY) {
        const t = s.playT - BELL_EVERY, n = Math.floor(t / NOTE);
        if (n >= d.song.length) s.playT = 0;
        else {
          singing = d.song[n];
          if (n !== s.sung) { s.sung = n; const e = d.chimes?.[singing]?.enemy; if (e) { e.swing = 0.6; g.audio.play('clang', 0.35); g.fx.burst({ x: e.pos.x, y: 2.3 + (e.pos.y || 0), z: e.pos.z }, 8, rgb(BELL_COLORS[singing]), 2, 0.6, 0.2); } }
        }
      } else s.sung = -1;
    }
    (d.chimes || []).forEach((sp, k) => {
      const e = sp.enemy; if (!e?.rig?.bellGlow) return;
      e.swing = Math.max(0, (e.swing || 0) - dt * 1.2); e.flashT = Math.max(0, (e.flashT || 0) - dt);
      if (e.rig.bellG) e.rig.bellG.rotation.x = Math.sin(g.time * 9) * 0.35 * e.swing;
      const c = e.rig.bellGlow.color;
      if (s.state === 'broken') c.setHex(0x1a140a);
      else if (e.flashT > 0) c.setHex(e.flashOk ? 0xfff0b0 : 0xff2a14);
      else if (singing === k) c.setHex(BELL_COLORS[k]);
      else c.setHex(BELL_COLORS[k]).multiplyScalar(s.state === 'active' ? 0.22 : 0.12);
    });
  }

  // ---------- the Sunless Deep's ----------
  cartPos(d) { const C = d.cart; return { x: C.from.x + Math.sin(C.ang) * C.prog, z: C.from.z + Math.cos(C.ang) * C.prog }; }
  // the cart rolls along its rails (on every screen), its wheels turning, dust off them while it moves
  drawCart(s, dt) {
    const d = s.def, C = d.cart, at = this.cartPos(d), w = this.world, g = this.game;
    const moving = C.prog > (C.last ?? 0) + 1e-4; C.last = C.prog;
    C.g.position.set(at.x, w.floorAt(at.x, at.z), at.z); C.light.x = at.x; C.light.z = at.z; C.light.y = w.floorAt(at.x, at.z) + 1.8;
    if (moving && Math.random() < dt * 14) g.fx.dust({ x: at.x, z: at.z }, 2, 0.6);
    if (s.state === 'broken' && !C.spilled) { C.spilled = true; g.fx.burst({ x: at.x, y: 1.2 + w.floorAt(at.x, at.z), z: at.z }, 30, [1, 0.7, 0.3], 4, 0.8, 0.3); }
  }
  // the crane loads: position each crate along its rail, swing it while hauling, drop it when done
  drawCrane(s, dt) {
    const d = s.def, CR = d.crane, w = this.world, g = this.game;
    for (const L of CR.loads) {
      if (L.done && L.dropped) { L.g.visible = false; continue; }
      const px = L.from.x + Math.sin(L.ang) * L.prog, pz = L.from.z + Math.cos(L.ang) * L.prog;
      if (L.done) {
        // animate the crate falling
        L.dropT = (L.dropT || 0) + dt;
        if (L.dropT > 0.5) { L.dropped = true; L.g.visible = false; continue; }
        L.g.position.set(px, w.floorAt(px, pz) - L.dropT * 4, pz);
      } else {
        L.g.position.set(px, w.floorAt(px, pz), pz);
      }
      // swing the crate
      L.pivot.rotation.x = Math.sin(g.time * 3) * (L.swing || 0); // (along the rail, from the beam)
      // dust while moving
      const moving = L.prog > (L.last ?? 0) + 1e-4; L.last = L.prog;
      if (moving && Math.random() < dt * 10) g.fx.dust({ x: px, z: pz }, 1, 0.5);
    }
  }
  // the furnace surges (pressure out of the band too long): a ring of fire out from the shrine, the pressure thrown
  // back down below the band and 5 s of the held time lost
  surge(s) {
    const d = s.def, B = d.bellows, g = this.game;
    B.out = 0; B.p = 28; B.held = Math.max(0, B.held - 5); B.seen = false; // (no second surge until it's back in the band)
    g.fx.shockwave(d.x, d.z, 8, 0xff6a20, 0.5); g.fx.addShake(0.6); g.audio.play('slam', 0.8);
    g.spawnFireRing(d.x, d.z, 7.5, 0.9, 22);
    g.ui.toastSmall?.('THE FURNACE SURGES');
  }
  // the bellows heave while worked; the gauge's needle shows the pressure; the furnace glows with it
  drawBellows(s, dt) {
    const B = s.def.bellows, g = this.game;
    for (const b of B.list) {
      b.k += dt * (b.on && s.state === 'active' ? 5 : 0);
      const lift = b.on && s.state === 'active' ? Math.abs(Math.sin(b.k)) : 0.6;
      b.top.position.y = 0.6 + lift * 0.45; b.fold.scale.y = 0.3 + lift * 0.9; b.fold.position.y = 0.5 + (0.3 + lift * 0.9) * 0.25;
      if (b.on && Math.random() < dt * 10) g.fx.add.spawn({ x: b.x, y: 0.8, z: b.z, vy: 1, life: 0.5, size: 0.08, size1: 0.02, r: 1, g: 0.6, b: 0.2 });
    }
    B.needle.rotation.z = 1.6 - (B.p / 100) * 3.2;
    B.light.power = s.state === 'broken' ? 0 : 1.5 + B.p / 14;
  }
  // the lantern: on its hook, in the carrier's hand (its light going with them), or guttering on the floor
  drawLantern(s, dt) {
    const L = s.def.lantern, w = this.world, g = this.game;
    if (s.state === 'broken') { L.mesh.visible = false; L.light.power = 0; return; }
    let x = L.x, z = L.z, y;
    if (L.state === 'carried' && L.who?.pos) { const p = L.who; x = p.pos.x + Math.sin(p.yaw + 1.2) * 0.5; z = p.pos.z + Math.cos(p.yaw + 1.2) * 0.5; y = (p.pos.y || 0) + 1.0; }
    else if (L.state === 'hook') { x = L.hook.x; z = L.hook.z; y = L.hook.y; }
    else y = w.floorAt(x, z) + (L.state === 'carried' ? 1.0 : 0.18); // (carried by someone this screen only hears of: at their height)
    L.mesh.position.set(x, y, z); L.mesh.rotation.y += dt;
    const flick = L.state === 'floor' ? 0.4 + Math.random() * 0.5 * Math.min(1, L.t / LANTERN_OUT) : 1;
    L.light.x = x; L.light.z = z; L.light.y = y + 0.3; L.light.power = 7 * flick; L.light.range = L.state === 'carried' ? 10 : 8;
    if (Math.random() < dt * 8) g.fx.add.spawn({ x, y: y + 0.2, z, vy: 0.6, life: 0.5, size: 0.08, size1: 0.02, r: 1, g: 0.8, b: 0.4 });
  }
  // the beam: from the wall crystal to the first mirror, and on from each mirror that faces right; a wrong one throws
  // it off into the dark
  drawPrism(s, dt) {
    const P = s.def.prism, g = this.game, w = this.world;
    for (const m of P.mirrors) { const want = m.base + m.notch * Math.PI / 4; m.pivot.rotation.y += (want - m.pivot.rotation.y) * Math.min(1, dt * 8); }
    if ((P.drawT = (P.drawT ?? 0) - dt) > 0) return;
    P.drawT = 0.1;
    for (const b of P.beams) g.scene.remove(b);
    P.beams = [];
    if (s.state === 'broken') return;
    const mat = (P.mat ||= new THREE.MeshBasicMaterial({ color: 0xd8c8ff, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }));
    const seg = (a, b) => { const len = Math.hypot(b.x - a.x, b.z - a.z), y = 1.6 + w.floorAt(a.x, a.z); const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, len), mat); m.position.set((a.x + b.x) / 2, y, (a.z + b.z) / 2); m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); g.scene.add(m); P.beams.push(m); };
    let from = P.src;
    for (let k = 0; k < P.mirrors.length; k++) {
      const m = P.mirrors[k]; seg(from, m);
      if (m.notch !== m.want) { const off = m.base + m.notch * Math.PI / 4 + (m.base + m.notch * Math.PI / 4 - m.inA); seg(m, { x: m.x + Math.sin(off) * 4, z: m.z + Math.cos(off) * 4 }); return; }
      from = m;
    }
    seg(from, { x: s.def.x, z: s.def.z });
  }

  // a line for the HUD while you stand in a seal's chamber during its event
  promptFor(p) {
    for (const s of this.list) {
      if (s.state !== 'active') continue;
      const d = s.def;
      if (Math.hypot(p.pos.x - d.x, p.pos.z - d.z) > 16) continue;
      if (d.kind === 'circle') {
        const inside = Math.hypot(p.pos.x - d.x, p.pos.z - d.z) < d.radius;
        return `${inside ? 'HOLD THE UPLINK' : 'GET IN THE UPLINK'} · ${Math.max(0, Math.ceil(HOLD_TIME - s.prog))}s`;
      }
      if (d.kind === 'altar') return `DESTROY THE IDOLS · ${d.effigies.filter((sp) => !sp.enemy.alive).length}/3`;
      if (d.kind === 'valve') {
        const at = d.valves.find((v) => !v.done && Math.hypot(p.pos.x - v.x, p.pos.z - v.z) < VALVE_REACH);
        return `OPEN THE FLOOD VALVES · ${d.valves.filter((v) => v.done).length}/3${at ? ` · TURNING ${Math.round(at.prog / VALVE_TIME * 100)}%` : ' · STAND AT A VALVE'}`;
      }
      if (d.kind === 'barrage') {
        const lit = d.posts.filter((p) => p.done).length;
        const at = d.posts.find((post) => !post.done && Math.hypot(p.pos.x - post.x, p.pos.z - post.z) < BARRAGE_REACH);
        return `LIGHT THE FLARES · ${lit}/3${lit >= 3 ? ' · GUNS INBOUND' : at ? ` · LIGHTING ${Math.round(at.prog / BARRAGE_TIME * 100)}%` : ''}`;
      }
      if (d.kind === 'bells') return `STRIKE THE BELLS AS THE CHOIR SINGS · ${s.step || 0}/${d.song.length}`;
      if (d.kind === 'cart') return `PUSH THE ORE CART HOME · ${Math.round(d.cart.prog / d.cart.len * 100)}%`;
      if (d.kind === 'bellows') { const B = d.bellows, inB = B.p >= BELLOWS_BAND[0] && B.p <= BELLOWS_BAND[1]; return `WORK THE BELLOWS · PRESSURE ${Math.round(B.p)} ${inB ? 'IN THE GREEN' : B.p < BELLOWS_BAND[0] ? 'TOO LOW' : 'TOO HIGH'} · ${Math.floor(B.held)}/${BELLOWS_HOLD}s`; }
      if (d.kind === 'crane') return `HAUL THE LOADS · ${d.crane.loads.filter((L) => L.done).length}/3`;
      if (d.kind === 'lantern') return d.lantern.state === 'carried' ? (d.lantern.who === p ? 'CARRY THE LANTERN TO THE SHRINE · DON\'T GET HIT' : 'GUARD THE LANTERN-BEARER') : d.lantern.state === 'floor' ? `PICK UP THE LANTERN · ${Math.ceil(d.lantern.t)}s` : 'FETCH THE LANTERN FROM ITS HOOK';
      if (d.kind === 'prism') { const at = d.prism.mirrors.find((m) => Math.hypot(p.pos.x - m.x, p.pos.z - m.z) < MIRROR_REACH); return `TURN THE MIRRORS · ${d.prism.mirrors.filter((m) => m.notch === m.want).length}/3 RIGHT${at ? ' · TURNING' : ' · STAND AT A MIRROR'}`; }
    }
    return null;
  }
}
