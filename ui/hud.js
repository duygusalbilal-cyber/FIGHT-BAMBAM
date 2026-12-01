import { moveName } from '../animations/moves.js';
// Dövüş ekranı arayüzü: can çubukları, zaman, özel güç, kombinasyon sayacı, anonslar
export class HUD {
  constructor(root, game) {
    this.root = root;
    this.game = game;
    root.innerHTML = `
      <div class="hud-top">
        ${[0, 1].map(i => `
        <div class="hud-side side-${i}">
          <div class="portrait"><canvas width="96" height="96"></canvas></div>
          <div class="bars">
            <div class="name-row"><span class="pname"></span><span class="wins"></span></div>
            <div class="hp"><div class="hp-trail"></div><div class="hp-fill"></div><div class="hp-shine"></div></div>
            <div class="stun"><div class="stun-fill"></div></div>
          </div>
        </div>`).join('')}
        <div class="timer"><span>99</span><button class="pause-btn" aria-label="Duraklat">❚❚</button></div>
      </div>
      <div class="hud-bottom">
        ${[0, 1].map(i => `
        <div class="meter side-${i}">
          <div class="meter-label">GÜÇ</div>
          <div class="meter-bar"><div class="meter-fill"></div><div class="meter-mid"></div></div>
          <div class="meter-tags"><span class="tag-sp">ÖZEL</span><span class="tag-su">SÜPER</span></div>
        </div>`).join('')}
      </div>
      <div class="combo side-0"><b></b><span>VURUŞ</span><i></i></div>
      <div class="combo side-1"><b></b><span>VURUŞ</span><i></i></div>
      <div class="popup-zone side-0"></div><div class="popup-zone side-1"></div>
      <div class="announce"><div class="a-main"></div><div class="a-sub"></div></div>
      <div class="banner"><div class="b-name"></div><div class="b-title"></div></div>
      <div class="super-cut"><canvas width="160" height="160"></canvas><div class="sc-text"></div></div>
      <div class="training-panel">
        <div class="tp-row"><b>Son kombinasyon:</b> <span class="tp-combo">0 vuruş / 0 hasar</span></div>
        <div class="tp-row"><b>Kukla:</b>
          <select class="tp-dummy"><option value="stand">Ayakta</option><option value="block">Blok</option><option value="crouch">Eğilip blok</option><option value="jump">Zıplama</option><option value="cpu">Yapay zekâ</option></select>
        </div>
        <div class="tp-row tp-input"></div>
      </div>
      <div class="fps"></div>
    `;
    this.q = s => root.querySelector(s);
    this.sides = [0, 1].map(i => ({
      name: root.querySelector(`.side-${i} .pname`), wins: root.querySelector(`.side-${i} .wins`),
      fill: root.querySelector(`.hud-side.side-${i} .hp-fill`), trail: root.querySelector(`.hud-side.side-${i} .hp-trail`),
      stun: root.querySelector(`.hud-side.side-${i} .stun-fill`), portrait: root.querySelector(`.hud-side.side-${i} canvas`),
      meter: root.querySelector(`.meter.side-${i} .meter-fill`), meterEl: root.querySelector(`.meter.side-${i}`),
      combo: root.querySelector(`.combo.side-${i}`), popups: root.querySelector(`.popup-zone.side-${i}`),
      hpEl: root.querySelector(`.hud-side.side-${i} .hp`),
      trailV: 1, lastCombo: 0, comboT: 0, comboDmg: 0,
    }));
    this.timerEl = this.q('.timer span');
    this.announceEl = this.q('.announce');
    this.bannerEl = this.q('.banner');
    this.superEl = this.q('.super-cut');
    this.fpsEl = this.q('.fps');
    this.trainingEl = this.q('.training-panel');
    this.q('.pause-btn').addEventListener('click', e => { e.stopPropagation(); game.pause(); });
    this.q('.tp-dummy').addEventListener('change', e => {
      const m = game.match;
      if (m && m.ai[1]) m.ai[1].dummy = e.target.value === 'cpu' ? null : e.target.value;
    });
  }

  show(match) {
    this.match = match;
    this.root.classList.add('visible');
    this.root.classList.toggle('training', !!match.cfg.training);
    match.fighters.forEach((f, i) => {
      const s = this.sides[i];
      s.name.textContent = f.def.name;
      s.trailV = 1;
      s.combo.classList.remove('show');
      const ctx = s.portrait.getContext('2d');
      ctx.clearRect(0, 0, 96, 96);
      const src = this.game.faceCanvas(f.def);
      if (src) ctx.drawImage(src, 70, 80, 372, 470, 0, 0, 96, 96 * 470 / 372);
      s.portrait.parentElement.style.borderColor = f.def.color;
    });
    const sc = this.superEl.querySelector('canvas');
    this.update(match, true);
  }
  hide() { this.root.classList.remove('visible'); this.match = null; }

  update(match, force) {
    if (!match) return;
    match.fighters.forEach((f, i) => {
      const s = this.sides[i];
      const v = Math.max(0, f.health / f.maxHealth);
      s.fill.style.transform = `scaleX(${v})`;
      if (s.trailV > v) s.trailV = Math.max(v, s.trailV - (force ? 1 : 0.004)); else s.trailV = v;
      s.trail.style.transform = `scaleX(${s.trailV})`;
      s.hpEl.classList.toggle('low', v < 0.25);
      s.stun.style.transform = `scaleX(${Math.min(1, f.stun / 100)})`;
      s.meter.style.transform = `scaleX(${f.meter / 100})`;
      s.meterEl.classList.toggle('sp', f.meter >= 50);
      s.meterEl.classList.toggle('su', f.meter >= 100);
      const need = match.need;
      let w = '';
      for (let k = 0; k < need; k++) w += `<i class="${k < f.wins ? 'on' : ''}"></i>`;
      if (s._w !== w) { s.wins.innerHTML = w; s._w = w; }
      if (s.comboT > 0) { s.comboT--; if (s.comboT === 0) s.combo.classList.remove('show'); }
    });
    const t = match.timer;
    this.timerEl.textContent = t === Infinity ? '∞' : Math.ceil(t);
    this.timerEl.parentElement.classList.toggle('urgent', t !== Infinity && t < 10 && match.phase === 'fight');
    if (this.game.touch) this.game.touch.update(match.fighters);
  }

  combo(i, n) {
    const s = this.sides[i];
    const f = this.match && this.match.fighters[i];
    s.combo.querySelector('b').textContent = n;
    s.combo.querySelector('i').textContent = n >= 6 ? 'EFSANE!' : n >= 4 ? 'MÜKEMMEL!' : n >= 3 ? 'HARİKA!' : '';
    s.combo.classList.remove('show'); void s.combo.offsetWidth; s.combo.classList.add('show');
    s.comboT = 90;
    if (this.match && this.match.cfg.training && f) {
      const o = this.match.fighters[1 - i];
      this.q('.tp-combo').textContent = `${n} vuruş / ${Math.round(o.maxHealth - o.health)} hasar`;
    }
  }

  popup(i, text, cls = '') {
    const s = this.sides[i];
    const e = document.createElement('div');
    e.className = 'popup ' + cls;
    e.textContent = text;
    s.popups.appendChild(e);
    setTimeout(() => e.remove(), 1400);
  }

  announce(main, sub = '', cls = '') {
    const a = this.announceEl;
    a.className = 'announce';
    a.querySelector('.a-main').textContent = main;
    a.querySelector('.a-sub').textContent = sub;
    void a.offsetWidth;
    a.classList.add('show');
    if (cls) a.classList.add(cls);
    clearTimeout(this._at);
    this._at = setTimeout(() => a.classList.remove('show'), cls === 'win' ? 2600 : 1300);
  }

  banner(name, title, color) {
    const b = this.bannerEl;
    b.querySelector('.b-name').textContent = name;
    b.querySelector('.b-title').textContent = title || '';
    b.style.setProperty('--c', color);
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    clearTimeout(this._bt);
    this._bt = setTimeout(() => b.classList.remove('show'), 1500);
  }

  superBanner(f) {
    const e = this.superEl;
    const c = e.querySelector('canvas').getContext('2d');
    c.clearRect(0, 0, 160, 160);
    const src = this.game.faceCanvas(f.def);
    if (src) c.drawImage(src, 70, 80, 372, 470, 0, 0, 160, 160 * 470 / 372);
    e.querySelector('.sc-text').textContent = f.move ? moveName(f.def, f.move).toUpperCase() : '';
    e.style.setProperty('--c', f.def.color);
    e.classList.toggle('right', f.index === 1);
    e.classList.remove('show'); void e.offsetWidth; e.classList.add('show');
    clearTimeout(this._st);
    this._st = setTimeout(() => e.classList.remove('show'), 1300);
  }

  flashLow(i) { this.sides[i].hpEl.classList.add('flash'); setTimeout(() => this.sides[i].hpEl.classList.remove('flash'), 1200); }

  setFps(v, show) { this.fpsEl.style.display = show ? 'block' : 'none'; if (show) this.fpsEl.textContent = v + ' FPS'; }
}
