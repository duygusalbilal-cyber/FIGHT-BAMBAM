// Dokunmatik kontroller: sol tarafta joystick, sağ tarafta saldırı butonları
// Tek oyunculu: tam ekran düzen. İki kişilik: ekran ikiye bölünür (her oyuncuya kompakt set).

const BUTTONS = [
  { a: 'lp', label: 'YUMRUK', cls: 'b-lp' },
  { a: 'hp', label: 'G.YUMRUK', cls: 'b-hp' },
  { a: 'lk', label: 'TEKME', cls: 'b-lk' },
  { a: 'hk', label: 'G.TEKME', cls: 'b-hk' },
  { a: 'block', label: 'BLOK', cls: 'b-block', hold: true },
  { a: 'dodge', label: 'KAÇIN', cls: 'b-dodge' },
  { a: 'sp', label: 'ÖZEL', cls: 'b-sp' },
  { a: 'su', label: 'SÜPER', cls: 'b-su' },
];

function vibrate(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} }

class TouchPad {
  constructor(root, controller, side, compact) {
    this.c = controller;
    this.side = side;
    this.el = document.createElement('div');
    this.el.className = `touchpad side-${side}${compact ? ' compact' : ''}`;
    root.appendChild(this.el);

    // Joystick
    this.stickZone = document.createElement('div');
    this.stickZone.className = 'stick-zone';
    this.stickZone.innerHTML = '<div class="stick-base"><div class="stick-knob"></div></div>';
    this.el.appendChild(this.stickZone);
    this.base = this.stickZone.querySelector('.stick-base');
    this.knob = this.stickZone.querySelector('.stick-knob');
    this.stickId = null;

    // Butonlar
    this.btnWrap = document.createElement('div');
    this.btnWrap.className = 'btn-cluster';
    this.el.appendChild(this.btnWrap);
    this.btns = {};
    for (const b of BUTTONS) {
      const e = document.createElement('div');
      e.className = 'tbtn ' + b.cls;
      e.innerHTML = `<span>${b.label}</span>`;
      e.dataset.action = b.a;
      this.btnWrap.appendChild(e);
      this.btns[b.a] = e;
      const down = ev => {
        ev.preventDefault();
        e.setPointerCapture && e.setPointerCapture(ev.pointerId);
        e.classList.add('down');
        if (b.hold) this.c.setHeld('touch', b.a, true);
        this.c.push(b.a);
        vibrate(b.a === 'su' || b.a === 'sp' ? 25 : 10);
      };
      const up = ev => {
        ev.preventDefault();
        e.classList.remove('down');
        if (b.hold) this.c.setHeld('touch', b.a, false);
      };
      e.addEventListener('pointerdown', down);
      e.addEventListener('pointerup', up);
      e.addEventListener('pointercancel', up);
      e.addEventListener('lostpointercapture', up);
    }

    const sd = ev => {
      if (this.stickId !== null) return;
      ev.preventDefault();
      this.stickId = ev.pointerId;
      this.stickZone.setPointerCapture && this.stickZone.setPointerCapture(ev.pointerId);
      const r = this.stickZone.getBoundingClientRect();
      // Joystick parmağın bastığı yerde belirir (dinamik joystick)
      this.ox = ev.clientX; this.oy = ev.clientY;
      this.base.style.left = (ev.clientX - r.left) + 'px';
      this.base.style.top = (ev.clientY - r.top) + 'px';
      this.base.classList.add('active');
      this.moveStick(ev);
    };
    const sm = ev => { if (ev.pointerId === this.stickId) { ev.preventDefault(); this.moveStick(ev); } };
    const su = ev => {
      if (ev.pointerId !== this.stickId) return;
      this.stickId = null;
      this.knob.style.transform = 'translate(-50%,-50%)';
      this.base.classList.remove('active');
      this.base.style.left = ''; this.base.style.top = '';
      for (const a of ['left', 'right', 'up', 'down']) this.c.setHeld('touch', a, false);
    };
    this.stickZone.addEventListener('pointerdown', sd);
    this.stickZone.addEventListener('pointermove', sm);
    this.stickZone.addEventListener('pointerup', su);
    this.stickZone.addEventListener('pointercancel', su);
  }

  moveStick(ev) {
    const max = this.base.offsetWidth * 0.42 || 50;
    let dx = ev.clientX - this.ox, dy = ev.clientY - this.oy;
    const d = Math.hypot(dx, dy);
    if (d > max) { dx *= max / d; dy *= max / d; }
    this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    const nx = dx / max, ny = dy / max;
    const dead = 0.28;
    const st = {
      left: nx < -0.38 && Math.hypot(nx, ny) > dead,
      right: nx > 0.38 && Math.hypot(nx, ny) > dead,
      up: ny < -0.6,
      down: ny > 0.55,
    };
    for (const a in st) {
      const was = this.c.held(a);
      this.c.setHeld('touch', a, st[a]);
      if (st[a] && !was && a === 'up') vibrate(8);
    }
  }

  setMeter(m) {
    this.btns.sp.classList.toggle('ready', m >= 50);
    this.btns.su.classList.toggle('ready', m >= 100);
  }

  destroy() { this.el.remove(); }
}

export class TouchControls {
  constructor(root, input) {
    this.root = root;
    this.input = input;
    this.pads = [];
  }
  show(dual) {
    this.hide();
    this.root.classList.add('visible');
    this.root.classList.toggle('dual', !!dual);
    if (dual) {
      this.pads.push(new TouchPad(this.root, this.input.controllers[0], 'left', true));
      this.pads.push(new TouchPad(this.root, this.input.controllers[1], 'right', true));
    } else {
      this.pads.push(new TouchPad(this.root, this.input.controllers[0], 'full', false));
    }
  }
  hide() {
    this.pads.forEach(p => p.destroy());
    this.pads = [];
    this.root.classList.remove('visible');
  }
  update(fighters) {
    this.pads.forEach((p, i) => fighters[i] && p.setMeter(fighters[i].meter));
  }
}
