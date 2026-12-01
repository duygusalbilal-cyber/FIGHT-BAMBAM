// Menüler: başlangıç, ana menü, modlar, karakter seçimi, arena, ayarlar, duraklatma, sonuçlar, hikâye, turnuva, yüz düzenleyici
import { ROSTER, getCharacter, saveCustom } from '../characters/roster.js';
import { ARENAS } from '../arenas/arenas.js';
import { MODES } from '../modes/modes.js';
import { Settings, Save, QUALITY_PRESETS, isMobile } from '../core/settings.js';
import { DIFFICULTY } from '../ai/ai.js';
import { ACTIONS, ACTION_LABELS, DEFAULT_BINDINGS } from '../controls/input.js';
import { MOVES, SPECIALS, moveName } from '../animations/moves.js';
import { loadImage, defaultCrop, drawCropped, GUIDE, FACE_TEX_W, FACE_TEX_H, downscaleToDataURL } from '../characters/face.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class UI {
  constructor(root, game) {
    this.root = root;
    this.game = game;
    this.stack = [];
    this.sel = { mode: 'arcade', p1: 'p1', p2: 'p2', arena: Settings.get('arena'), level: Settings.get('difficulty'), twoPlayer: false };
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (b) { game.audio.unlock(); this.act(b.dataset.act, b); }
    });
    root.addEventListener('pointerover', e => {
      const b = e.target.closest('.btn, .card');
      if (b && b !== this._hover) { this._hover = b; game.audio.play('uiMove'); }
    });
    // Klavye ile menü gezintisi
    game.input.onRawKey((e, down) => {
      if (!down) return;
      if (e.code === 'Escape' || e.code === 'Backspace') {
        if (this.current === 'face' || (e.target && e.target.tagName === 'INPUT')) return;
        if (game.match && !this.current) { game.pause(); return; }
        if (this.current) this.back();
        return;
      }
      if (!this.current) {
        if (game.match && game.match.phase === 'intro' && e.code === 'Enter') game.match.skipIntro = true;
        return;
      }
      const nav = { ArrowUp: 'navUp', ArrowDown: 'navDown', ArrowLeft: 'navLeft', ArrowRight: 'navRight', Enter: 'ok', Space: 'ok' }[e.code];
      if (nav) { e.preventDefault(); this.nav(nav); }
    });
    game.input.padEvent = (a) => {
      if (a === 'start') { if (game.match && !this.current) game.pause(); else if (this.current === 'pause') game.resume(); return; }
      if (!this.current) { if (game.match && game.match.phase === 'intro' && a === 'ok') game.match.skipIntro = true; return; }
      if (a === 'cancel' || a === 'back') this.back(); else this.nav(a);
    };
  }

  // ---- Yardımcılar ----
  show(name, html, cls = '') {
    this.current = name;
    this.root.innerHTML = `<div class="screen screen-${name} ${cls}">${html}</div>`;
    this.root.classList.add('visible');
    this.focusFirst();
    return this.root.firstElementChild;
  }
  hide() { this.current = null; this.root.classList.remove('visible'); this.root.innerHTML = ''; }
  focusables() { return Array.from(this.root.querySelectorAll('.btn:not([disabled]), .card, select, input[type=range], input[type=checkbox]')).filter(e => e.offsetParent !== null); }
  focusFirst() {
    if (isMobile) return;
    const f = this.root.querySelector('.btn.primary') || this.focusables()[0];
    if (f) f.focus({ preventScroll: true });
  }
  nav(dir) {
    const list = this.focusables();
    if (!list.length) return;
    const cur = document.activeElement;
    let i = list.indexOf(cur);
    if (dir === 'ok') { if (cur && list.includes(cur)) { cur.click(); this.game.audio.play('uiOk'); } return; }
    if (cur && cur.tagName === 'INPUT' && cur.type === 'range' && (dir === 'navLeft' || dir === 'navRight')) {
      cur.value = +cur.value + (dir === 'navRight' ? 1 : -1) * (+cur.step || 1); cur.dispatchEvent(new Event('input', { bubbles: true })); return;
    }
    if (i < 0) i = 0;
    else {
      // Konuma göre en yakın öğe
      const r = cur.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let best = null, bd = Infinity;
      for (const e of list) {
        if (e === cur) continue;
        const q = e.getBoundingClientRect();
        const dx = q.left + q.width / 2 - cx, dy = q.top + q.height / 2 - cy;
        const ok = dir === 'navUp' ? dy < -5 : dir === 'navDown' ? dy > 5 : dir === 'navLeft' ? dx < -5 : dx > 5;
        if (!ok) continue;
        const d = (dir === 'navUp' || dir === 'navDown') ? Math.abs(dy) + Math.abs(dx) * 2 : Math.abs(dx) + Math.abs(dy) * 2;
        if (d < bd) { bd = d; best = e; }
      }
      if (!best) return;
      i = list.indexOf(best);
    }
    list[i].focus();
    list[i].scrollIntoView && list[i].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    this.game.audio.play('uiMove');
  }
  back() {
    this.game.audio.play('uiBack');
    const map = { modes: 'main', chars: 'modes', arenas: 'chars', settings: this.settingsReturn || 'main', moves: this.movesReturn || 'pause', howto: 'main', roster: 'main' };
    if (this.current === 'pause') { this.game.resume(); return; }
    if (this.current === 'chars' && this.charStep === 1) { this.charStep = 0; this.charSelect(); return; }
    if (this.current === 'face' || this.current === 'custom') { this.characterScreen(this.charReturn || 'roster'); return; }
    const to = map[this.current];
    if (to) this.open(to);
  }
  open(name) {
    const f = { main: () => this.mainMenu(), modes: () => this.modesMenu(), chars: () => this.charSelect(), arenas: () => this.arenaSelect(), settings: () => this.settings(), pause: () => this.pauseMenu(), moves: () => this.moveList(), howto: () => this.howTo(), roster: () => this.characterScreen('roster') }[name];
    f && f();
  }
  toast(msg, ms = 2500) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('show'), ms);
  }

  act(a, el) {
    const g = this.game;
    if (a !== 'noop') g.audio.play('uiOk');
    switch (a) {
      case 'start': g.audio.unlock(); g.audio.music('menu'); this.mainMenu(); break;
      case 'quick': this.sel = Object.assign(this.sel, { mode: 'arcade', twoPlayer: false }); this.charSelect(); break;
      case 'modes': this.modesMenu(); break;
      case 'roster': this.characterScreen('roster'); break;
      case 'arenaMenu': this.sel.mode = this.sel.mode || 'arcade'; this.arenaSelect(true); break;
      case 'settings': this.settingsReturn = this.current === 'pause' ? 'pause' : 'main'; this.settings(); break;
      case 'howto': this.howTo(); break;
      case 'back': this.back(); break;
      case 'main': g.quitToMenu(); break;
      case 'mode': {
        const m = MODES.find(x => x.id === el.dataset.id);
        this.sel.mode = m.id;
        this.sel.twoPlayer = !!m.twoPlayer;
        this.charStep = 0;
        this.charSelect();
        break;
      }
      case 'pick': this.pickChar(el.dataset.id); break;
      case 'pickRandom': { const ids = ROSTER.map(c => c.id).filter(i => (this.charStep || 0) === 0 || i !== this.sel.p1); this.pickChar(ids[Math.floor(Math.random() * ids.length)]); break; }
      case 'charNext': this.charNext(); break;
      case 'arena': this.sel.arena = el.dataset.id; Settings.set('arena', el.dataset.id); g.previewArena(el.dataset.id); this.root.querySelectorAll('.arena-card').forEach(c => c.classList.toggle('selected', c.dataset.id === el.dataset.id)); break;
      case 'arenaGo': this.launch(); break;
      case 'arenaRandom': { const a2 = ARENAS[Math.floor(Math.random() * ARENAS.length)].id; this.sel.arena = a2; this.launch(); break; }
      case 'resume': g.resume(); break;
      case 'restart': g.restartMatch(); break;
      case 'moves': this.movesReturn = this.current; this.moveList(); break;
      case 'photo': this.pickPhoto(el.dataset.id); break;
      case 'customize': this.customize(el.dataset.id); break;
      case 'editFace': this.faceEditor(el.dataset.id); break;
      case 'twoP': this.sel.twoPlayer = !this.sel.twoPlayer; this.charSelect(); break;
      default: break;
    }
  }

  // ---- Başlangıç ekranı ----
  title() {
    this.show('title', `
      <div class="title-wrap">
        <div class="logo big"><span>FIGHT</span><b>BAMBAM</b></div>
        <div class="tagline">GERÇEK YÜZLER · GERÇEK DÖVÜŞ</div>
        <button class="btn primary pulse" data-act="start">${isMobile ? 'BAŞLAMAK İÇİN DOKUN' : 'BAŞLAMAK İÇİN TIKLA'}</button>
        <div class="hint">${isMobile ? 'En iyi deneyim için telefonu yan çevir' : 'Klavye, fare veya gamepad'}</div>
      </div>`);
  }

  mainMenu() {
    this.game.showMenuScene();
    this.show('main', `
      <div class="menu-side">
        <div class="logo"><span>FIGHT</span><b>BAMBAM</b></div>
        <nav class="menu-list">
          <button class="btn primary" data-act="quick"><i>▶</i>Oyuna Başla</button>
          <button class="btn" data-act="modes"><i>☰</i>Oyun Modları</button>
          <button class="btn" data-act="roster"><i>☺</i>Karakter Seçimi</button>
          <button class="btn" data-act="arenaMenu"><i>⛰</i>Arena Seçimi</button>
          <button class="btn" data-act="settings"><i>⚙</i>Ayarlar</button>
          <button class="btn" data-act="howto"><i>?</i>Nasıl Oynanır</button>
        </nav>
        <div class="menu-foot">${this.facesNote()}</div>
      </div>`);
  }

  facesNote() {
    return `<span class="ok">${ROSTER.length} özgün dövüşçü · 6 arena · 8 mod</span>`;
  }

  modesMenu() {
    this.show('modes', `
      <header class="scr-head"><button class="btn back" data-act="back">‹ Geri</button><h2>OYUN MODLARI</h2></header>
      <div class="mode-grid">
        ${MODES.map(m => `<button class="card mode-card" data-act="mode" data-id="${m.id}">
          <div class="m-icon">${m.icon}</div><div class="m-name">${m.name}</div><div class="m-desc">${m.desc}</div>
          ${this.modeRecord(m.id)}
        </button>`).join('')}
      </div>`);
  }
  modeRecord(id) {
    if (id === 'survival') { const b = Save.get('bestSurvival', 0); return b ? `<div class="m-rec">Rekor: ${b} galibiyet</div>` : ''; }
    if (id === 'timeattack') { const b = Save.get('bestTime', null); return b ? `<div class="m-rec">Rekor: ${b.toFixed(1)} sn</div>` : ''; }
    if (id === 'tournament') { const b = Save.get('tournamentWins', 0); return b ? `<div class="m-rec">Şampiyonluk: ${b}</div>` : ''; }
    return '';
  }

  // ---- Karakter kartı ----
  charCard(c, opts = {}) {
    const d = getCharacter(c.id);
    const st = d.stats;
    const bar = (l, v) => `<div class="stat"><span>${l}</span><div><i style="width:${v * 10}%"></i></div></div>`;
    return `<div class="card char-card ${opts.selected ? 'selected' : ''} ${opts.sel2 ? 'selected2' : ''}" data-act="${opts.act || 'pick'}" data-id="${c.id}" tabindex="0" style="--c:${d.color}">
      <div class="cc-face"><canvas data-face="${c.id}" width="256" height="300"></canvas>${this.game.hasPhoto(c.id) ? '<div class="no-photo ok">📷 FOTOĞRAFLI</div>' : ''}</div>
      <div class="cc-info">
        <div class="cc-name">${esc(d.name)}</div><div class="cc-title">${esc(d.title)}</div>
        <div class="cc-style">${esc(d.style)}</div>
        ${bar('Güç', st.power)}${bar('Hız', st.speed)}${bar('Savunma', st.defense)}
        <div class="cc-moves"><b>Özel:</b> ${moveName(d, SPECIALS[d.special])}<br><b>Bitirici:</b> ${moveName(d, SPECIALS[d.super])}</div>
        <div class="cc-actions">
          <button class="btn small" data-act="photo" data-id="${c.id}">📷 Fotoğraf</button>
          <button class="btn small" data-act="customize" data-id="${c.id}">✎ Düzenle</button>
        </div>
      </div>
      ${opts.badge ? `<div class="cc-badge">${opts.badge}</div>` : ''}
    </div>`;
  }
  drawFaces() {
    this.root.querySelectorAll('canvas[data-face]').forEach(cv => {
      const src = this.game.faceCanvas(getCharacter(cv.dataset.face));
      const x = cv.getContext('2d');
      x.clearRect(0, 0, cv.width, cv.height);
      if (src) {
        // hedef oranını koruyarak yüz bölgesini kırp
        const ar = cv.width / cv.height;
        const sh = 560, sw = sh * ar;
        x.drawImage(src, 256 - sw / 2, 120, sw, sh, 0, 0, cv.width, cv.height);
      }
    });
  }

  characterScreen(ret) {
    if (ret === 'chars') return this.charSelect();
    this.charReturn = ret;
    this.show('roster', `
      <header class="scr-head"><button class="btn back" data-act="${ret === 'roster' ? 'main' : 'back'}">‹ Geri</button><h2>KARAKTERLER</h2></header>
      <p class="scr-note">Tüm dövüşçüler özgün, kurgusal karakterlerdir. İstersen herhangi birine kendi fotoğrafını yükleyebilirsin: fotoğraf kırpılıp 3D kafaya yansıtılır, yüz hatları değiştirilmez ve sadece bu cihazda saklanır.</p>
      <div class="char-row roster-grid">${ROSTER.map(c => this.charCard(c, { act: 'noop' })).join('')}</div>`);
    this.drawFaces();
  }

  charSelect() {
    const mode = MODES.find(m => m.id === this.sel.mode) || MODES[1];
    const twoP = this.sel.twoPlayer;
    const step = this.charStep || 0;
    const who = step === 0 ? '1. OYUNCU' : (twoP ? '2. OYUNCU' : 'RAKİP');
    const needsP2 = mode.twoPlayer || mode.pickOpponent || (mode.allow2p && twoP);
    this.charReturn = 'chars';
    const cur = step === 0 ? this.sel.p1 : this.sel.p2;
    this.show('chars', `
      <header class="scr-head"><button class="btn back" data-act="back">‹ Geri</button><h2>${mode.name.toUpperCase()}</h2><div class="step-tag">${who} SEÇİYOR</div></header>
      <div class="cs-layout">
        <div class="cs-info" id="csInfo"></div>
        <div class="cs-grid">
          ${ROSTER.map(c => { const d = getCharacter(c.id); return `<button class="card tile ${cur === c.id ? 'selected' : ''} ${step === 1 && this.sel.p1 === c.id ? 'p1mark' : ''}" data-act="pick" data-id="${c.id}" style="--c:${d.color}">
            <canvas data-face="${c.id}" width="150" height="176"></canvas><span>${esc(d.name)}</span>${step === 1 && this.sel.p1 === c.id ? '<em>1P</em>' : ''}</button>`; }).join('')}
          <button class="card tile random" data-act="pickRandom"><div class="rnd">?</div><span>RASTGELE</span></button>
        </div>
      </div>
      <div class="select-foot">
        ${!mode.twoPlayer && !twoP && (mode.pickOpponent || mode.id === 'arcade' || step === 0) ? `<label class="field inline">Zorluk
          <select id="diff">${Object.entries(DIFFICULTY).map(([k, v]) => `<option value="${k}" ${this.sel.level === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></label>` : ''}
        ${mode.allow2p ? `<button class="btn small" data-act="twoP">${twoP ? '👥 2 Oyuncu' : '🤖 Yapay Zekâ'}</button>` : ''}
        <button class="btn primary" data-act="charNext">${step === 0 && needsP2 ? 'Rakibi Seç ›' : 'Devam ›'}</button>
      </div>`);
    this.drawFaces();
    this.charInfo(cur);
    const d = this.root.querySelector('#diff');
    if (d) d.addEventListener('change', () => { this.sel.level = d.value; Settings.set('difficulty', d.value); });
    this.game.showMenuScene(this.sel.p1, step === 1 ? this.sel.p2 : null);
  }
  charInfo(id) {
    const el = this.root.querySelector('#csInfo');
    if (!el) return;
    const d = getCharacter(id);
    const st = d.stats;
    const bar = (l, v) => `<div class="stat"><span>${l}</span><div><i style="width:${v * 10}%"></i></div></div>`;
    el.style.setProperty('--c', d.color);
    el.innerHTML = `<div class="ci-name">${esc(d.name)}</div><div class="ci-title">${esc(d.title)} · ${esc(d.origin || '')}</div>
      <div class="ci-style">${esc(d.style)}</div><p class="ci-bio">${esc(d.bio)}</p>
      ${bar('Güç', st.power)}${bar('Hız', st.speed)}${bar('Savunma', st.defense)}
      <div class="cc-moves"><b>Özel:</b> ${moveName(d, SPECIALS[d.special])} · <b>Bitirici:</b> ${moveName(d, SPECIALS[d.super])}</div>
      <div class="cc-actions"><button class="btn small" data-act="photo" data-id="${id}">📷 Kendi fotoğrafını kullan</button><button class="btn small" data-act="customize" data-id="${id}">✎ Düzenle</button></div>`;
  }
  pickChar(id) {
    if ((this.charStep || 0) === 0) this.sel.p1 = id; else this.sel.p2 = id;
    this.root.querySelectorAll('.tile, .char-card').forEach(c => c.classList.toggle('selected', c.dataset.id === id));
    this.charInfo(id);
    this.game.showMenuScene(this.sel.p1, this.charStep ? this.sel.p2 : null);
    this.game.audio.say(getCharacter(id).name, { rate: 1.05 });
  }
  charNext() {
    const mode = MODES.find(m => m.id === this.sel.mode);
    const needsP2 = mode.twoPlayer || mode.pickOpponent || (mode.allow2p && this.sel.twoPlayer);
    if ((this.charStep || 0) === 0 && needsP2) {
      this.charStep = 1;
      if (!this.sel.p2 || this.sel.p2 === this.sel.p1) this.sel.p2 = getCharacter(this.sel.p1).rival || ROSTER.find(c => c.id !== this.sel.p1).id;
      this.charSelect();
      return;
    }
    this.charStep = 0;
    if (!needsP2) this.sel.p2 = getCharacter(this.sel.p1).rival || ROSTER.find(c => c.id !== this.sel.p1).id;
    if (mode.pickArena) this.arenaSelect();
    else this.launch();
  }

  arenaSelect(fromMenu = false) {
    this.arenaFromMenu = fromMenu;
    this.show('arenas', `
      <header class="scr-head"><button class="btn back" data-act="${fromMenu ? 'main' : 'back'}">‹ Geri</button><h2>ARENA SEÇİMİ</h2></header>
      <div class="arena-grid">
        ${ARENAS.map(a => `<button class="card arena-card ${this.sel.arena === a.id ? 'selected' : ''}" data-act="arena" data-id="${a.id}" style="--c:${a.color}">
          <div class="a-name">${a.name}</div><div class="a-desc">${a.desc}</div></button>`).join('')}
      </div>
      <div class="select-foot">
        ${fromMenu ? '<button class="btn primary" data-act="quick">Bu Arenada Dövüş ›</button>' : '<button class="btn" data-act="arenaRandom">🎲 Rastgele</button><button class="btn primary" data-act="arenaGo">DÖVÜŞ! ›</button>'}
      </div>`);
    this.game.previewArena(this.sel.arena);
  }

  launch() {
    this.hide();
    this.game.modes.start(Object.assign({}, this.sel));
  }

  // ---- Fotoğraf yükleme ----
  pickPhoto(id) {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = async () => {
      const file = inp.files && inp.files[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      try {
        const img = await loadImage(url);
        const data = downscaleToDataURL(img, 1100);
        this.faceEditor(id, data, true);
      } catch (e) { this.toast('Fotoğraf açılamadı.'); }
    };
    inp.click();
  }

  faceEditor(id, dataUrl = null, fresh = false) {
    const ch = getCharacter(id);
    const stored = this.game.photoData(id);
    const src = dataUrl || (stored && stored.img);
    if (!src) { this.pickPhoto(id); return; }
    this.current = 'face';
    const scr = this.show('face', `
      <header class="scr-head"><button class="btn back" data-act="back">‹ Vazgeç</button><h2>YÜZÜ HİZALA — ${esc(ch.name)}</h2></header>
      <div class="face-wrap">
        <div class="face-canvas-wrap"><canvas id="faceCv" width="${FACE_TEX_W}" height="${FACE_TEX_H}"></canvas></div>
        <div class="face-side">
          <p>Fotoğrafı sürükleyerek ve yakınlaştırarak yüzü ovalin içine yerleştir:</p>
          <ul><li><b>Gözler</b> yatay kesikli çizgiye,</li><li><b>Ağız</b> alttaki çizgiye,</li><li><b>Çene</b> ovalin alt ucuna gelsin.</li></ul>
          <label class="field">Yakınlaştır <input type="range" id="fz" min="0.05" max="4" step="0.01"></label>
          <label class="field">Döndür <input type="range" id="fr" min="-0.6" max="0.6" step="0.01"></label>
          <p class="small-note">Yüz hatlarına hiçbir filtre veya düzeltme uygulanmaz.</p>
          <button class="btn primary" id="fsave">✓ Kaydet</button>
        </div>
      </div>`);
    const cv = scr.querySelector('#faceCv'), x = cv.getContext('2d');
    let img, crop;
    const draw = () => {
      x.fillStyle = '#111'; x.fillRect(0, 0, cv.width, cv.height);
      drawCropped(x, img, crop);
      // Oval dışını karart
      x.save(); x.fillStyle = 'rgba(0,0,0,0.55)';
      x.beginPath(); x.rect(0, 0, cv.width, cv.height);
      x.ellipse(GUIDE.cx, GUIDE.cy, GUIDE.rx, GUIDE.ry, 0, 0, Math.PI * 2, true); x.fill('evenodd'); x.restore();
      x.strokeStyle = '#f2b632'; x.lineWidth = 3; x.beginPath(); x.ellipse(GUIDE.cx, GUIDE.cy, GUIDE.rx, GUIDE.ry, 0, 0, Math.PI * 2); x.stroke();
      x.setLineDash([10, 8]); x.strokeStyle = 'rgba(80,220,255,0.9)'; x.lineWidth = 2;
      for (const [y, l] of [[GUIDE.eyeY, 'GÖZLER'], [GUIDE.mouthY, 'AĞIZ']]) { x.beginPath(); x.moveTo(GUIDE.cx - GUIDE.rx, y); x.lineTo(GUIDE.cx + GUIDE.rx, y); x.stroke(); x.fillStyle = 'rgba(80,220,255,0.95)'; x.font = 'bold 20px sans-serif'; x.fillText(l, 12, y - 6); }
      x.beginPath(); x.moveTo(GUIDE.cx, GUIDE.cy - GUIDE.ry); x.lineTo(GUIDE.cx, GUIDE.cy + GUIDE.ry); x.stroke();
      x.setLineDash([]);
    };
    loadImage(src).then(im => {
      img = im;
      crop = (!fresh && stored && stored.crop) ? Object.assign({}, stored.crop) : defaultCrop(img);
      const fz = scr.querySelector('#fz'), fr = scr.querySelector('#fr');
      fz.value = crop.scale; fr.value = crop.rot || 0;
      fz.oninput = () => { crop.scale = +fz.value; draw(); };
      fr.oninput = () => { crop.rot = +fr.value; draw(); };
      draw();
      // Sürükleme ve iki parmakla yakınlaştırma
      const pts = new Map();
      let last = null;
      const scaleK = () => cv.width / cv.getBoundingClientRect().width;
      cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); last = null; });
      cv.addEventListener('pointermove', e => {
        if (!pts.has(e.pointerId)) return;
        const prev = pts.get(e.pointerId);
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pts.size === 1) {
          crop.x += (e.clientX - prev.x) * scaleK(); crop.y += (e.clientY - prev.y) * scaleK();
        } else if (pts.size === 2) {
          const [a, b] = [...pts.values()];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (last) { crop.scale = Math.max(0.05, Math.min(4, crop.scale * d / last)); fz.value = crop.scale; }
          last = d;
        }
        draw();
      });
      const up = e => { pts.delete(e.pointerId); last = null; };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      cv.addEventListener('wheel', e => { e.preventDefault(); crop.scale = Math.max(0.05, Math.min(4, crop.scale * (e.deltaY < 0 ? 1.04 : 0.96))); fz.value = crop.scale; draw(); }, { passive: false });
      scr.querySelector('#fsave').onclick = async () => {
        const ok = await this.game.setFacePhoto(id, src, crop);
        if (ok) { this.toast('Yüz kaydedildi ✓'); this.game.audio.play('uiOk'); }
        this.characterScreen(this.charReturn || 'roster');
      };
    });
  }

  customize(id) {
    const d = getCharacter(id);
    const has = this.game.hasPhoto(id);
    this.current = 'custom';
    const scr = this.show('custom', `
      <header class="scr-head"><button class="btn back" data-act="back">‹ Geri</button><h2>DÜZENLE — ${esc(d.name)}</h2></header>
      <div class="custom-form">
        <label class="field">İsim <input id="cname" maxlength="14" value="${esc(d.name)}"></label>
        <label class="field">Lakap <input id="ctitle" maxlength="24" value="${esc(d.title)}"></label>
        <label class="field">Saç stili <select id="chair">${[['short', 'Kısa'], ['buzz', 'Kazınmış'], ['long', 'Uzun'], ['bald', 'Kel']].map(([v, l]) => `<option value="${v}" ${d.hairStyle === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="field">Sakal (yan kısımlar) <select id="cbeard">${[['none', 'Yok'], ['short', 'Kısa'], ['full', 'Gür']].map(([v, l]) => `<option value="${v}" ${d.beard === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="field">Saç rengi <input type="color" id="chc" value="${d.hair}"></label>
        <label class="field">Ten rengi <input type="color" id="csk" value="${d.skin}"> <small>${has ? 'Fotoğraftan otomatik alındı, istersen değiştir.' : ''}</small></label>
        <div class="row-btns">
          <button class="btn" data-act="photo" data-id="${id}">📷 ${has ? 'Fotoğrafı Değiştir' : 'Fotoğraf Yükle'}</button>
          ${has ? `<button class="btn" data-act="editFace" data-id="${id}">⤧ Yüzü Yeniden Hizala</button><button class="btn danger" id="cdel">Fotoğrafı Kaldır</button>` : ''}
          <button class="btn primary" id="csave">✓ Kaydet</button>
        </div>
      </div>`);
    scr.querySelector('#csave').onclick = () => {
      const ov = {
        name: (scr.querySelector('#cname').value || d.name).toUpperCase().slice(0, 14),
        title: scr.querySelector('#ctitle').value.slice(0, 24),
        hairStyle: scr.querySelector('#chair').value, beard: scr.querySelector('#cbeard').value,
        hair: scr.querySelector('#chc').value, skin: scr.querySelector('#csk').value,
      };
      saveCustom(id, { overrides: ov, manualColors: true });
      this.game.refreshMenuFighters();
      this.toast('Karakter kaydedildi ✓');
      this.characterScreen(this.charReturn || 'roster');
    };
    const del = scr.querySelector('#cdel');
    if (del) del.onclick = () => { this.game.removeFacePhoto(id); this.toast('Fotoğraf kaldırıldı'); this.characterScreen(this.charReturn || 'roster'); };
  }

  // ---- Ayarlar ----
  settings(tab = this.settingsTab || 'graphics') {
    this.settingsTab = tab;
    const s = Settings.all();
    const tabs = [['graphics', 'Grafik'], ['audio', 'Ses'], ['controls', 'Kontroller'], ['performance', 'Performans'], ['game', 'Oyun']];
    const sel = (id, opts, val) => `<select data-set="${id}">${opts.map(([v, l]) => `<option value="${v}" ${String(val) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    const rng = (id, val, min = 0, max = 1, step = 0.05) => `<input type="range" data-set="${id}" min="${min}" max="${max}" step="${step}" value="${val}"><output>${Math.round(val * 100)}%</output>`;
    const chk = (id, val) => `<input type="checkbox" data-set="${id}" ${val ? 'checked' : ''}>`;
    let body = '';
    if (tab === 'graphics') body = `
      <div class="set-row"><span>Grafik kalitesi</span>${sel('quality', Object.entries(QUALITY_PRESETS).map(([k, v]) => [k, v.label]), s.quality)}</div>
      <div class="set-row"><span>Işık patlaması (bloom)</span>${chk('bloom', s.bloom)}</div>
      <div class="set-row"><span>Hareket bulanıklığı (darbe izleri)</span>${chk('motionBlur', s.motionBlur)}</div>
      <div class="set-row"><span>Kamera sarsıntısı</span>${chk('shake', s.shake)}</div>
      <p class="small-note">Düşük: gölgesiz, düşük çözünürlük · Orta: gölge + bloom · Yüksek: 2K gölge, 4x MSAA · Ultra: 4K gölge, 8x MSAA, en yüksek çözünürlük</p>`;
    else if (tab === 'audio') body = `
      <div class="set-row"><span>Ana ses</span>${rng('masterVol', s.masterVol)}</div>
      <div class="set-row"><span>Müzik</span>${rng('musicVol', s.musicVol)}</div>
      <div class="set-row"><span>Efektler</span>${rng('sfxVol', s.sfxVol)}</div>
      <div class="set-row"><span>Seslendirme</span>${rng('voiceVol', s.voiceVol)}</div>
      <div class="set-row"><span>Türkçe anons</span>${chk('voiceEnabled', s.voiceEnabled)}</div>
      <p class="small-note">${this.game.audio.hasTurkishVoice() ? '✓ Cihazında Türkçe ses bulundu: ' + esc(this.game.audio.trVoice.name) : '⚠ Cihazında Türkçe konuşma sesi bulunamadı. iPhone: Ayarlar › Erişilebilirlik › Seslendirilen İçerik › Sesler › Türkçe. Windows: Ayarlar › Zaman ve Dil › Konuşma.'} Kayıtlı profesyonel seslendirme dosyaları <code>audio/voice/</code> klasörüne eklenirse otomatik olarak onlar kullanılır.</p>
      <button class="btn small" id="testVoice">🔊 Anonsu test et</button>`;
    else if (tab === 'controls') {
      const b = this.game.input.bindings();
      body = `<div class="bind-grid"><div class="bh"></div><div class="bh">1. Oyuncu</div><div class="bh">2. Oyuncu</div>
        ${ACTIONS.map(a => `<div class="bl">${ACTION_LABELS[a]}</div>${[0, 1].map(p => `<button class="btn small bind" data-p="${p}" data-a="${a}">${this.game.input.keyName(b[p][a])}</button>`).join('')}`).join('')}
        </div>
        <div class="row-btns"><button class="btn small" id="resetBinds">Varsayılana dön</button></div>
        <p class="small-note">Gamepad: X=Yumruk, Y=Güçlü Yumruk, A=Tekme, B=Güçlü Tekme, RB=Blok, LB=Kaçınma, RT=Özel, LT=Süper, Start=Duraklat. İleri-ileri veya Kaçınma+yön = atılma. Geri basılı tutmak da blok yapar.</p>
        ${isMobile ? `<div class="set-row"><span>Dokunmatik buton boyutu</span>${rng('controlScale', s.controlScale, 0.7, 1.4, 0.05)}</div>` : ''}`;
    } else if (tab === 'performance') body = `
      <div class="set-row"><span>FPS sınırı</span>${sel('fpsCap', [[30, '30'], [60, '60'], [90, '90'], [120, '120']], s.fpsCap)}</div>
      <div class="set-row"><span>Otomatik kalite (ısınma/takılma önleme)</span>${chk('autoQuality', s.autoQuality)}</div>
      <div class="set-row"><span>FPS göstergesi</span>${chk('showFps', s.showFps)}</div>
      <p class="small-note">Ekran yenileme hızının üstüne çıkılamaz (ör. 60 Hz ekranda 120 FPS seçilse de 60 gösterir). Mobilde 30 veya 60 FPS pil ve ısınma için daha iyidir.</p>`;
    else if (tab === 'game') body = `
      <div class="set-row"><span>Raunt süresi</span>${sel('roundTime', [[30, '30 sn'], [60, '60 sn'], [99, '99 sn']], s.roundTime)}</div>
      <div class="set-row"><span>Raunt sayısı</span>${sel('rounds', [[1, '1'], [3, '3 (2 kazanan)'], [5, '5 (3 kazanan)']], s.rounds)}</div>
      <div class="set-row"><span>Yapay zekâ zorluğu</span>${sel('difficulty', Object.entries(DIFFICULTY).map(([k, v]) => [k, v.label]), s.difficulty)}</div>
      <div class="row-btns"><button class="btn small danger" id="resetAll">Tüm ayarları sıfırla</button></div>`;
    const scr = this.show('settings', `
      <header class="scr-head"><button class="btn back" data-act="back">‹ Geri</button><h2>AYARLAR</h2></header>
      <div class="tabs">${tabs.map(([k, l]) => `<button class="btn tab ${k === tab ? 'active' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>
      <div class="set-body">${body}</div>`);
    scr.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { this.game.audio.play('uiMove'); this.settings(b.dataset.tab); });
    scr.querySelectorAll('[data-set]').forEach(inp => {
      const k = inp.dataset.set;
      const ev = inp.type === 'range' ? 'input' : 'change';
      inp.addEventListener(ev, () => {
        let v = inp.type === 'checkbox' ? inp.checked : inp.value;
        if (['fpsCap', 'roundTime', 'rounds'].includes(k)) v = +v;
        if (inp.type === 'range') { v = +v; const o = inp.nextElementSibling; if (o) o.textContent = Math.round(v * 100) + '%'; }
        Settings.set(k, v);
        if (k === 'controlScale') document.documentElement.style.setProperty('--ctl-scale', v);
      });
    });
    const tv = scr.querySelector('#testVoice');
    if (tv) tv.onclick = () => this.game.audio.say('fight', { interrupt: true });
    scr.querySelectorAll('.bind').forEach(b => b.onclick = () => {
      b.textContent = 'Bir tuşa bas…'; b.classList.add('waiting');
      this.game.input.captureKey = code => {
        const cur = Settings.get('bindings') || {};
        const p = b.dataset.p;
        cur[p] = Object.assign({}, cur[p] || {}, { [b.dataset.a]: code });
        Settings.set('bindings', JSON.parse(JSON.stringify(cur)));
        this.settings('controls');
      };
    });
    const rb = scr.querySelector('#resetBinds');
    if (rb) rb.onclick = () => { Settings.set('bindings', null); this.settings('controls'); };
    const ra = scr.querySelector('#resetAll');
    if (ra) ra.onclick = () => { Settings.reset(); this.settings('game'); this.toast('Ayarlar sıfırlandı'); };
  }

  // ---- Duraklatma ----
  pauseMenu() {
    this.show('pause', `
      <div class="pause-box">
        <h2>DURAKLATILDI</h2>
        <button class="btn primary" data-act="resume">▶ Devam Et</button>
        <button class="btn" data-act="restart">↻ Yeniden Başlat</button>
        <button class="btn" data-act="moves">☰ Hareket Listesi</button>
        <button class="btn" data-act="settings">⚙ Ayarlar</button>
        <button class="btn danger" data-act="main">⌂ Ana Menü</button>
      </div>`, 'overlay');
  }

  moveList() {
    const ids = this.game.match ? this.game.match.fighters.map(f => f.def) : ROSTER.map(c => getCharacter(c.id));
    const kb = isMobile ? null : this.game.input.bindings()[0];
    const k = a => kb ? `<kbd>${this.game.input.keyName(kb[a])}</kbd>` : `<kbd>${{ lp: 'YUMRUK', lk: 'TEKME', hp: 'G.YUMRUK', hk: 'G.TEKME', sp: 'ÖZEL', su: 'SÜPER', dodge: 'KAÇIN', block: 'BLOK', down: '↓', up: '↑' }[a] || a}</kbd>`;
    const rows = [
      ['Düz Yumruk', k('lp')], ['Kroşe (yumruktan sonra)', k('lp') + ' ' + k('lp')], ['Güçlü Yumruk', k('hp')], ['Ön Tekme', k('lk')], ['Güçlü Tekme (Roundhouse)', k('hk')],
      ['Alçak Yumruk', k('down') + '+' + k('lp')], ['Alçak Tekme', k('down') + '+' + k('lk')], ['Aparkat (havadakine karşı)', k('down') + '+' + k('hp')], ['Süpürme (yere düşürür)', k('down') + '+' + k('hk')],
      ['Hava saldırısı', k('up') + ' sonra ' + k('lp') + ' / ' + k('lk')], ['Blok', k('block') + ' veya geri basılı tut'], ['Alçak blok', k('down') + '+ geri'],
      ['Atılma / Geri çekilme', 'ileri-ileri / geri-geri veya ' + k('dodge') + '+yön'], ['Yan adım (kaçınma)', k('dodge')],
      ['Özel saldırı (½ güç)', k('sp')], ['Süper / bitirici (tam güç)', k('su')],
      ['Kombinasyonlar', `${k('lp')}›${k('lp')}›${k('hp')}›${k('hk')} · ${k('lk')}›${k('hk')}›${k('sp')} · ${k('down')}${k('lp')}›${k('down')}${k('hp')}`],
    ];
    this.show('moves', `
      <header class="scr-head"><button class="btn back" data-act="back">‹ Geri</button><h2>HAREKET LİSTESİ</h2></header>
      <div class="moves-wrap">
        <table class="move-table">${rows.map(([n, i]) => `<tr><td>${n}</td><td>${i}</td></tr>`).join('')}</table>
        <div class="char-specials">${ids.map(d => `<div class="cs" style="--c:${d.color}"><b>${esc(d.name)}</b><div>Özel: <em>${moveName(d, SPECIALS[d.special])}</em></div><div>Bitirici: <em>${moveName(d, SPECIALS[d.super])}</em></div></div>`).join('')}</div>
        <p class="small-note">İsabet eden bir saldırının ardından bir sonraki saldırıya basarak kombinasyon yapılır. Darbe almak sersemleme çubuğunu doldurur; dolunca karakter sersemler.</p>
      </div>`);
  }

  howTo() {
    this.show('howto', `
      <header class="scr-head"><button class="btn back" data-act="back">‹ Geri</button><h2>NASIL OYNANIR</h2></header>
      <div class="howto">
        <section><h3>Amaç</h3><p>Rakibin can çubuğunu sıfırla. Varsayılan olarak 2 raunt kazanan maçı alır. Süre biterse canı fazla olan kazanır.</p></section>
        <section><h3>Güç çubuğu</h3><p>Vurdukça ve darbe aldıkça dolar. Yarısı dolunca <b>Özel Saldırı</b>, tamamen dolunca sinematik <b>Bitirici (Süper)</b> kullanılabilir.</p></section>
        <section><h3>Savunma</h3><p>Geri basılı tut veya Blok tuşunu kullan. Alçak saldırılar için eğilerek blok yap. Kaçınma tuşu yan adım atar ve saldırıları boşa çıkarır.</p></section>
        <section><h3>Sersemletme</h3><p>Art arda darbe alan karakterin sersemleme çubuğu dolar ve kısa süre savunmasız kalır.</p></section>
        <section><h3>Kendi yüzün</h3><p>Karakter Seçimi › Fotoğraf ile iki kişinin fotoğrafını yükle. Yüz kırpılıp 3D kafaya yansıtılır; hiçbir değişiklik yapılmaz.</p></section>
        <section><h3>Kontroller</h3><p>${isMobile ? 'Sol: joystick (yukarı = zıpla, aşağı = eğil). Sağ: saldırı butonları. İki kişilik modda ekran ikiye bölünür.' : '1P: WASD + F/G/R/T, Q blok, E özel, C süper, Boşluk kaçınma. 2P: Ok tuşları + J/K/U/I, L blok, O özel, P süper, M kaçınma. Esc: duraklat.'}</p></section>
      </div>`);
  }

  // ---- Sonuç ----
  results(r, opts = {}) {
    const g = this.game;
    const w = r.winner.def, l = r.loser.def;
    const p1won = r.winnerIndex === 0;
    const vsAI = g.match && g.match.ai[1] && !g.match.ai[0];
    g.audio.music(vsAI ? (p1won ? 'win' : 'lose') : 'win');
    setTimeout(() => { if (this.current === 'results') g.audio.say('rematch'); }, 1600);
    const st = r.stats;
    const row = (lab, a, b) => `<tr><td>${a}</td><th>${lab}</th><td>${b}</td></tr>`;
    this.show('results', `
      <div class="results-box" style="--c:${w.color}">
        <div class="r-title">${opts.title || 'KAZANAN'}</div>
        <div class="r-winner"><canvas data-face="${w.id}" width="180" height="210"></canvas><div><div class="r-name">${esc(w.name)}</div><div class="r-quote">“${esc(w.lines.win)}”</div></div></div>
        ${opts.extra ? `<div class="r-extra">${opts.extra}</div>` : ''}
        <table class="r-stats"><tr><td><b>${esc(r.winnerIndex === 0 ? w.name : l.name)}</b></td><th></th><td><b>${esc(r.winnerIndex === 0 ? l.name : w.name)}</b></td></tr>
          ${row('Raunt', st[0].wins, st[1].wins)}${row('İsabet', st[0].hits, st[1].hits)}${row('Hasar', st[0].dmg, st[1].dmg)}${row('En uzun kombo', st[0].maxCombo, st[1].maxCombo)}${row('Blok', st[0].blocks, st[1].blocks)}${row('Özel/Süper', st[0].specials, st[1].specials)}
        </table>
        <div class="r-btns">
          ${opts.primary ? '<button class="btn primary" id="rPrim"></button>' : ''}
          ${opts.rematch ? `<button class="btn ${opts.primary ? '' : 'primary'}" id="rRe">↻ Rövanş</button>` : ''}
          <button class="btn" id="rChars">Karakter Seçimi</button>
          <button class="btn" data-act="main">⌂ Ana Menü</button>
        </div>
      </div>`, 'overlay');
    this.drawFaces();
    const rp = this.root.querySelector('#rPrim');
    if (rp) { rp.textContent = opts.primary.label + ' ›'; rp.onclick = () => { this.hide(); g.endMatch(); opts.primary.fn(); }; }
    const rr = this.root.querySelector('#rRe');
    if (rr) rr.onclick = () => { this.hide(); g.endMatch(); opts.rematch(); };
    this.root.querySelector('#rChars').onclick = () => { g.endMatch(); this.charStep = 0; this.charSelect(); };
    this.focusFirst();
  }

  story(title, text, me, opp, next, final = false) {
    this.game.endMatch(true);
    this.game.showMenuScene(me.id, opp.id, opp);
    this.show('story', `
      <div class="story-box">
        <div class="s-title">${esc(title)}</div>
        <div class="s-faces"><canvas data-face="${me.id}" width="150" height="175"></canvas><span>VS</span><canvas data-face="${opp.id}" width="150" height="175" class="${opp.variant === 'shadow' ? 'shadow' : ''}"></canvas></div>
        <div class="s-names"><b style="color:${me.color}">${esc(me.name)}</b><b style="color:${opp.color}">${esc(opp.name)}</b></div>
        <p class="s-text"></p>
        <button class="btn primary" id="sNext">${final ? 'Devam ›' : 'DÖVÜŞ! ›'}</button>
      </div>`, 'overlay');
    this.drawFaces();
    // Daktilo efekti
    const p = this.root.querySelector('.s-text');
    let i = 0;
    const tick = () => { if (!p.isConnected) return; p.textContent = text.slice(0, i); i += 2; if (i <= text.length + 1) setTimeout(tick, 16); };
    tick();
    this.root.querySelector('#sNext').onclick = () => { this.hide(); next(); };
  }

  bracket(rounds, stage, next) {
    this.game.endMatch(true);
    const names = ['ÇEYREK FİNAL', 'YARI FİNAL', 'FİNAL'];
    const col = (list, k) => `<div class="b-col"><div class="b-head">${names[k]}</div>${Array.from({ length: list.length / 2 }, (_, i) => `<div class="b-match ${i === 0 && k === stage ? 'current' : ''}"><div>${esc(list[i * 2].name)}</div><div>${esc(list[i * 2 + 1] ? list[i * 2 + 1].name : '')}</div></div>`).join('')}</div>`;
    const html = rounds.map((r, k) => col(r, k)).join('') + (rounds.length < 3 ? Array.from({ length: 3 - rounds.length }, (_, k) => `<div class="b-col"><div class="b-head">${names[rounds.length + k]}</div><div class="b-match tbd"><div>?</div><div>?</div></div></div>`).join('') : '');
    this.show('bracket', `
      <div class="bracket-box"><h2>🏆 TURNUVA</h2><div class="b-tree">${html}</div>
      <p class="b-next">Sıradaki rakip: <b>${esc(rounds[stage][1].name)}</b></p>
      <button class="btn primary" id="bGo">DÖVÜŞ! ›</button></div>`, 'overlay');
    this.root.querySelector('#bGo').onclick = () => { this.hide(); next(); };
  }
}
