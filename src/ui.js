import { NUM } from './scale.js';
import { icon } from './icons.js';
import { STATUS } from './status.js';
const STATUS_ICON = { bleed: 'bleed', fire: 'fire', frost: 'frost', poison: 'poison' };
// DOM HUD: bars with trailing "chip" damage, boss bar, prompts, toasts, enemy health bars.
const $ = (id) => document.getElementById(id);

class Bar {
  constructor(el) { this.fill = el.querySelector('.fill'); this.chip = el.querySelector('.chip'); this.v = 1; this.c = 1; this.hold = 0; }
  set(v, dt) {
    v = Math.max(0, Math.min(1, v));
    if (v < this.v) this.hold = 0.7;
    this.v = v;
    if (this.c < v) this.c = v;
    else if ((this.hold -= dt) <= 0) this.c = Math.max(v, this.c - dt * 0.5);
    this.fill.style.transform = `scaleX(${v})`;
    if (this.chip) this.chip.style.transform = `scaleX(${this.c})`;
  }
  snap(v) { this.v = this.c = v; this.set(v, 0); }
}

export class UI {
  constructor() {
    this.hp = new Bar(document.querySelector('.bar.hp'));
    this.st = new Bar(document.querySelector('.bar.st'));
    this.mn = new Bar(document.querySelector('.bar.mn'));
    this.boss = new Bar(document.querySelector('.bar.bosshp'));
    this.toastEl = $('toast');
    this.promptEl = $('prompt');
    this.flaskEl = $('flask-count');
    this.bars = [];
    this.barLayer = document.createElement('div');
    this.barLayer.style.cssText = 'position:fixed;inset:0;pointer-events:none;';
    document.body.insertBefore(this.barLayer, $('hud'));
    this.toastT = null;
  }

  show(id, v = true) { $(id).classList.toggle('hidden', !v); }

  setMaxHp(hp, st) {
    document.querySelector('.bar.hp').style.width = Math.min(100, hp / 1.6 / NUM) + '%';
    document.querySelector('.bar.st').style.width = Math.min(100, st / 1.3) + '%';
  }

  update(dt, p) {
    this.hp.set(p.hp / p.maxHp, dt);
    this.st.set(p.st / p.maxSt, dt);
    this.st.fill.parentElement.classList.toggle('tired', p.fatigue > 0.45);
    this.flaskEl.textContent = p.flasks;
    // the specials' cooldowns (and the evolved knight's shield charge)
    const sp = p.c?.special;
    const cd = sp === 'parry' ? ['Parry', p.parryCd] : sp === 'dash' ? ['Dash', p.dashCd] : sp === 'sigil' ? ['Sigil', p.sigilCd || 0]
      : sp === 'quake' ? [p.evo === 'berserk' ? 'Pyresunder' : 'Earthsunder', p.quakeCd] : sp === 'piston' ? [p.vented ? 'Overpressure' : 'Piston Slam', p.pistonCd]
      : sp === 'orbit' ? ['Shard Orbit', p.orbitCd] : sp === 'flare' ? ['Flare', p.flareCd] : sp === 'brace' ? [p.braceT > 0 ? 'Braced' : 'Brace', p.braceCd] : sp === 'hookpull' ? ['Hook Pull', p.hookCd] : sp === 'flarewall' ? ['Flare Wall', p.wallCd] : p.evo === 'aegisRam' ? ['Charge', p.chargeCd] : null;
    const txt = cd ? (cd[1] < 0 ? `${cd[0]} ${Math.ceil(-cd[1])}s left` : cd[1] > 0 ? `${cd[0]} ${Math.ceil(cd[1])}s` : `${cd[0]} ready`) : '';
    if (txt !== this.abTxt) {
      this.abTxt = txt;
      const el = (this.abEl ||= document.getElementById('ability'));
      el.textContent = txt; el.classList.toggle('ready', !!cd && !(cd[1] > 0));
      document.getElementById('b-special')?.classList.toggle('cd', ['parry', 'dash', 'sigil', 'piston', 'orbit', 'flare'].includes(sp) && cd[1] > 0);
    }
    // status build-up on you: a big icon per building status with its meter under it; it flashes each time a hit
    // adds to it, and bursts when it procs. Built once per status and updated in place (so the flashes replay)
    const bars = p.status?.bars() || [], box = (this.psEl ||= document.getElementById('pstatus'));
    this.psIcons ||= {};
    for (const k of Object.keys(STATUS)) {
      const b = bars.find((x) => x.k === k);
      let el = this.psIcons[k];
      if (!b) { if (el) { el.remove(); delete this.psIcons[k]; } continue; }
      if (!el) {
        el = this.psIcons[k] = document.createElement('span');
        el.className = 'psicon'; el.style.color = STATUS[k].color; el.style.setProperty('--c', STATUS[k].color);
        el.innerHTML = `${icon(STATUS_ICON[k])}<b class="psbar"><i></i></b>`;
        box.append(el);
      }
      el.querySelector('i').style.transform = `scaleX(${b.flash ? 1 : b.v.toFixed(3)})`;
      const hit = b.hit && !b.flash;
      if (hit && !el._hit) { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); }
      el._hit = hit;
      if (b.flash && !el._proc) { el.classList.remove('proc'); void el.offsetWidth; el.classList.add('proc'); }
      el._proc = b.flash;
    }
    if (p.maxMana) {
      this.mn.set(p.mana / p.maxMana, dt);
      const txt = `${Math.floor(p.mana)} / ${p.maxMana}`;
      if (txt !== this.mnTxt) { this.mnTxt = txt; (this.mnNum ||= document.querySelector('.bar.mn .num')).textContent = txt; }
    }
  }

  // teammates' names and health
  party(list) {
    const html = list.map((p) => `<div class="pm${p.alive ? '' : ' down'}"><span>${String(p.name).replace(/[<&]/g, '')}${p.alive ? '' : ' · DOWN'}</span><i style="transform:scaleX(${Math.max(0, (p.hp || 0) / (p.maxHp || 1))})"></i></div>`).join('');
    if (html !== this.partyHtml) { this.partyHtml = html; document.getElementById('party').innerHTML = html; }
  }

  redFlash() {
    const el = document.getElementById('redflash');
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  }

  // red flash on the stamina bar after a whiffed parry
  staminaPenalty() {
    const el = document.querySelector('.bar.st');
    el.classList.remove('penalty'); void el.offsetWidth; el.classList.add('penalty');
  }

  toast(text, dur = 2.5) {
    this.toastEl.textContent = text;
    this.toastEl.classList.toggle('show', !!text && dur > 0);
    clearTimeout(this.toastT);
    if (dur > 0) this.toastT = setTimeout(() => this.toastEl.classList.remove('show'), dur * 1000);
  }
  toastSmall(text) { this.prompt(text); this.smallT = performance.now() + 1200; }

  prompt(text) {
    if (!text) { this.promptEl.classList.add('hidden'); this.promptText = null; return; }
    if (this.promptText !== text) { this.promptEl.textContent = text; this.promptText = text; }
    this.promptEl.classList.remove('hidden');
  }

  // run progress + acquired power-up tags
  setProgress(i, n) { document.getElementById('progress').textContent = `AREA ${i}/${n}`; }
  setRunGold(n) { document.getElementById("run-gold").textContent = `◆ ${n} banked`; }
  setBoons(list) {
    document.getElementById('boon-tags').innerHTML = list.map((b) => `<span class="boon-tag" style="color:${b.color}">${b.tag}${b.n > 1 ? ' ×' + b.n : ''}</span>`).join('');
  }
  bossStatus(bars) {
    const el = document.getElementById('boss-status');
    el.innerHTML = bars.map((b) => `<div class="smeter"><div style="background:${b.color};transform:scaleX(${b.v})"></div></div>`).join('');
  }
  // a damage number that pops out and floats up
  dmgNumber(x, y, n, kind, color, delay = 0) {
    const d = document.createElement('div');
    d.className = 'dmgnum ' + kind; d.textContent = kind === 'critical' ? n + '!' : n;
    if (color) d.style.color = color;
    if (delay) d.style.animationDelay = delay + 'ms';
    d.style.left = x + (Math.random() - 0.5) * 16 + 'px'; d.style.top = y + 'px';
    this.barLayer.appendChild(d);
    setTimeout(() => d.remove(), 950 + delay);
  }

  popup(x, y, text, color) {
    const d = document.createElement('div');
    d.className = 'popup'; d.textContent = text; d.style.color = color;
    d.style.left = x + 'px'; d.style.top = y + 'px';
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 1200);
  }

  // reward picker: cards = [{ key, name, desc, rest? }]; resolves with the chosen key
  showReward(cards, onPick, cashLabel) {
    const wrap = document.getElementById('reward-cards');
    const cash = document.getElementById('cashout');
    cash.textContent = cashLabel;
    cash.onclick = () => pick('cashout');
    wrap.innerHTML = '';
    let done = false;
    const pick = (k) => { if (done) return; done = true; removeEventListener('keydown', onKey); this.show('reward', false); onPick(k); };
    cards.forEach((c, i) => {
      const b = document.createElement('button');
      b.className = 'rcard' + (c.rest ? ' rest' : '');
      b.innerHTML = `<div class="rname" style="color:${c.color || ''}">${c.name}</div><div class="rdesc">${c.desc}</div><div class="rkey">[${i + 1}]</div>`;
      b.addEventListener('click', () => pick(c.key));
      wrap.appendChild(b);
    });
    const onKey = (e) => { const n = parseInt(e.key, 10); if (n >= 1 && n <= cards.length) pick(cards[n - 1].key); };
    addEventListener('keydown', onKey);
    this.show('reward');
  }

  // floating health bars above damaged enemies
  enemyBars(list) {
    while (this.bars.length < list.length) {
      const d = document.createElement('div');
      d.style.cssText = 'position:absolute;width:64px;height:5px;margin-left:-32px;background:rgba(0,0,0,.6);border:1px solid #4a4030;';
      const f = document.createElement('div');
      f.style.cssText = 'height:100%;background:#a8302a;transform-origin:left;';
      const st = document.createElement('div');
      st.style.cssText = 'position:absolute;left:0;right:0;top:6px;display:flex;justify-content:center;gap:2px;';
      d.appendChild(f); d.appendChild(st); this.barLayer.appendChild(d);
      this.bars.push({ d, f, s: st });
    }
    this.bars.forEach((b, i) => {
      const e = list[i];
      if (!e) { b.d.style.display = 'none'; return; }
      b.d.style.display = 'block';
      b.d.style.transform = `translate(${e.x}px, ${e.y}px)`;
      b.f.style.transform = `scaleX(${e.v})`;
      // status: just an icon per effect building up (it flashes when it procs); the meter stays hidden
      const sm = (e.status || []).map((s) => `<span class="sticon${s.flash ? ' proc' : ''}" style="color:${s.color}">${icon(STATUS_ICON[s.k])}</span>`).join('');
      if (b.sm !== sm) { b.sm = sm; b.s.innerHTML = sm; }
    });
  }
}
