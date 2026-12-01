// Girdi sistemi: klavye, gamepad ve sanal (dokunmatik / yapay zekâ) kontrolcüler
import { Settings } from '../core/settings.js';

export const ACTIONS = ['left', 'right', 'up', 'down', 'lp', 'lk', 'hp', 'hk', 'block', 'sp', 'su', 'dodge'];
export const ACTION_LABELS = {
  left: 'Sol', right: 'Sağ', up: 'Zıpla', down: 'Eğil', lp: 'Yumruk', lk: 'Tekme', hp: 'Güçlü Yumruk',
  hk: 'Güçlü Tekme', block: 'Blok', sp: 'Özel Saldırı', su: 'Süper / Bitirici', dodge: 'Kaçınma',
};
const HELD = new Set(['left', 'right', 'up', 'down', 'block']);

export const DEFAULT_BINDINGS = {
  0: { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', lp: 'KeyF', lk: 'KeyG', hp: 'KeyR', hk: 'KeyT', block: 'KeyQ', sp: 'KeyE', su: 'KeyC', dodge: 'Space' },
  1: { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', lp: 'KeyJ', lk: 'KeyK', hp: 'KeyU', hk: 'KeyI', block: 'KeyL', sp: 'KeyO', su: 'KeyP', dodge: 'KeyM' },
};
const NUMPAD_P2 = { Numpad1: 'lp', Numpad2: 'lk', Numpad4: 'hp', Numpad5: 'hk', Numpad0: 'block', Numpad6: 'sp', Numpad3: 'su', NumpadEnter: 'dodge' };

export class Controller {
  constructor() { this.h = {}; this.buf = []; this.src = {}; }
  held(n) { return !!this.h[n]; }
  push(n) { this.buf.push({ n, age: 0 }); }
  take(n) { const i = this.buf.findIndex(b => b.n === n); if (i >= 0) { this.buf.splice(i, 1); return true; } return false; }
  peek(n) { return this.buf.some(b => b.n === n); }
  // Kaynaklara göre basılı tutma birleşimi
  setHeld(source, n, v) {
    this.src[source] = this.src[source] || {};
    this.src[source][n] = v;
    let any = false;
    for (const s in this.src) if (this.src[s][n]) { any = true; break; }
    this.h[n] = any;
  }
  tick() { for (const b of this.buf) b.age++; this.buf = this.buf.filter(b => b.age < 9); }
  clear() { this.h = {}; this.buf = []; this.src = {}; }
}

export class InputManager {
  constructor() {
    this.controllers = [new Controller(), new Controller()];
    this.singlePlayer = true;
    this.enabled = true;
    this.listeners = [];
    this.padPrev = [{}, {}, {}, {}];
    this.rebuild();
    Settings.onChange(k => { if (k === 'bindings' || k === '*') this.rebuild(); });
    window.addEventListener('keydown', e => this.onKey(e, true));
    window.addEventListener('keyup', e => this.onKey(e, false));
    window.addEventListener('blur', () => this.controllers.forEach(c => c.clear()));
  }

  bindings() {
    const b = Settings.get('bindings');
    return { 0: Object.assign({}, DEFAULT_BINDINGS[0], b && b[0]), 1: Object.assign({}, DEFAULT_BINDINGS[1], b && b[1]) };
  }

  rebuild() {
    const b = this.bindings();
    this.map = {};
    for (const p of [0, 1]) for (const a in b[p]) this.map[b[p][a]] = [p, a];
    for (const code in NUMPAD_P2) if (!this.map[code]) this.map[code] = [1, NUMPAD_P2[code]];
  }

  onKey(e, down) {
    if (this.captureKey) { if (down) { e.preventDefault(); this.captureKey(e.code); this.captureKey = null; } return; }
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    this.listeners.forEach(fn => fn(e, down));
    const m = this.map[e.code];
    if (!m || !this.enabled) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    let [p, a] = m;
    // Tek oyunculu modda iki tuş seti de 1. oyuncuyu kontrol eder
    if (this.singlePlayer) p = 0;
    const c = this.controllers[p];
    if (HELD.has(a)) c.setHeld('kb' + m[0], a, down);
    if (down && !e.repeat && a !== 'left' && a !== 'right' && a !== 'down') c.push(a);
  }

  // Gamepad yoklaması (her karede)
  pollGamepads() {
    if (!navigator.getGamepads) return;
    const pads = Array.from(navigator.getGamepads() || []).filter(Boolean);
    pads.slice(0, 2).forEach((pad, i) => {
      const p = this.singlePlayer ? 0 : i;
      const c = this.controllers[p];
      const btn = k => pad.buttons[k] && pad.buttons[k].pressed;
      const ax = pad.axes || [];
      const st = {
        left: btn(14) || ax[0] < -0.45, right: btn(15) || ax[0] > 0.45,
        up: btn(12) || ax[1] < -0.6, down: btn(13) || ax[1] > 0.55,
        block: btn(5),
      };
      for (const a in st) c.setHeld('pad' + i, a, !!st[a]);
      const prev = this.padPrev[i];
      const presses = { lp: btn(2), hp: btn(3), lk: btn(0), hk: btn(1), dodge: btn(4), sp: btn(7), su: btn(6), up: st.up, block: st.block, start: btn(9), back: btn(8) };
      for (const a in presses) {
        if (presses[a] && !prev[a]) {
          if (a === 'start' || a === 'back') this.padEvent && this.padEvent(a, i);
          else if (this.enabled) c.push(a);
        }
      }
      this.padPrev[i] = presses;
      // Menü gezintisi için yön tuşları
      const nav = { navUp: st.up, navDown: st.down, navLeft: st.left, navRight: st.right, ok: btn(0), cancel: btn(1) };
      const pn = prev._nav || {};
      for (const a in nav) if (nav[a] && !pn[a] && this.padEvent) this.padEvent(a, i);
      this.padPrev[i]._nav = nav;
    });
  }

  tick() { this.controllers.forEach(c => c.tick()); }
  clearAll() { this.controllers.forEach(c => c.clear()); }
  onRawKey(fn) { this.listeners.push(fn); }
  keyName(code) {
    if (!code) return '-';
    return code.replace('Key', '').replace('Digit', '').replace('Arrow', '').replace('Left', '←').replace('Right', '→').replace('Up', '↑').replace('Down', '↓').replace('Numpad', 'Num ').replace('Space', 'Boşluk').replace('Shift', 'Shift');
  }
}
