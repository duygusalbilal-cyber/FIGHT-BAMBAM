// Rakip yapay zekâsı: tepki gecikmesi, mesafe yönetimi, blok, cezalandırma, kombinasyon
import { ALL_MOVES } from '../animations/moves.js';

export const DIFFICULTY = {
  easy:   { label: 'Kolay',  react: 26, block: 0.18, aggr: 0.35, chain: 0.25, anti: 0.15, punish: 0.2, special: 0.15, think: 22 },
  normal: { label: 'Normal', react: 16, block: 0.45, aggr: 0.55, chain: 0.55, anti: 0.35, punish: 0.5, special: 0.35, think: 14 },
  hard:   { label: 'Zor',    react: 10, block: 0.7,  aggr: 0.7,  chain: 0.8,  anti: 0.6,  punish: 0.75, special: 0.55, think: 9 },
  expert: { label: 'Usta',   react: 6,  block: 0.85, aggr: 0.8,  chain: 0.95, anti: 0.8,  punish: 0.9, special: 0.7, think: 6 },
};

export class AIController {
  constructor(me, opp, ctl, level = 'normal', dummy = null) {
    this.me = me; this.opp = opp; this.c = ctl;
    this.setLevel(level);
    this.dummy = dummy; // antrenman: 'stand' | 'block' | 'crouch' | 'jump' | 'cpu'
    this.history = [];
    this.plan = null; this.planT = 0;
    this.thinkT = 0;
    this.blockHold = 0;
    this.walkT = 0;
    this.f = 0;
  }
  setLevel(l) { this.lv = DIFFICULTY[l] || DIFFICULTY.normal; this.level = l; }

  hold(a, v) { this.c.setHeld('ai', a, v); }
  releaseAll() { for (const a of ['left', 'right', 'up', 'down', 'block']) this.hold(a, false); }
  dirKey(sign) { return (this.me.facing * sign) > 0 ? 'right' : 'left'; }

  update(match) {
    this.f++;
    const me = this.me, opp = this.opp, lv = this.lv;
    this.history.push({ state: opp.state, move: opp.move, mf: opp.mf, x: opp.x, y: opp.y, vy: opp.vy });
    if (this.history.length > 40) this.history.shift();
    const seen = this.history[Math.max(0, this.history.length - 1 - lv.react)];
    this.releaseAll();
    if (!match.fighting || me.dead) return;

    if (this.dummy && this.dummy !== 'cpu') return this.dummyLogic(seen);

    const d = Math.abs(opp.x - me.x);
    const free = ['idle', 'walk', 'crouch', 'block', 'crouchBlock'].includes(me.state);
    const lowHp = me.health < me.maxHealth * 0.3;
    const R = Math.random;

    // 1) Kombinasyon devamı
    if (me.state === 'attack' && me.hitConfirmed && me.move && me.move.into && !this.chainDecided) {
      this.chainDecided = true;
      if (R() < lv.chain) {
        const opts = me.move.into.filter(id => {
          const mv = ALL_MOVES[id === 'special' ? me.def.special : id === 'super' ? me.def.super : id];
          return mv && (!mv.cost || me.meter >= mv.cost);
        });
        if (opts.length) {
          const pick = opts[Math.floor(R() * opts.length)];
          const btn = { lp: 'lp', lp2: 'lp', hp: 'hp', lk: 'lk', hk: 'hk', dlp: 'lp', dlk: 'lk', dhp: 'hp', dhk: 'hk', special: 'sp', super: 'su' }[pick];
          if (pick.startsWith('d')) this.hold('down', true);
          if (btn) this.c.push(btn);
        }
      }
    }
    if (me.state !== 'attack') this.chainDecided = false;
    if (me.state === 'attack' && me.move && me.move.crouch) this.hold('down', true);

    // 2) Savunma: rakip saldırıyor ve yakın
    const oppAtk = seen.state === 'attack' && seen.move && seen.move.hits;
    if (oppAtk && d < 1.9 && (free || me.state === 'blockstun')) {
      if (this.blockDecision === undefined || this.blockDecisionFor !== seen.move) {
        this.blockDecisionFor = seen.move;
        this.blockDecision = R() < lv.block * (lowHp ? 1.15 : 1) ? (R() < 0.12 * lv.block ? 'dodge' : 'block') : 'none';
      }
      if (this.blockDecision === 'block') {
        const low = seen.move.hits.some(h => h.level === 'low');
        if (low) { this.hold('down', true); this.hold(this.dirKey(-1), true); }
        else this.hold('block', true);
        this.blockHold = 10;
        return;
      }
      if (this.blockDecision === 'dodge' && free) { this.c.push('dodge'); this.blockDecision = 'none'; return; }
    } else this.blockDecision = undefined;
    if (this.blockHold > 0 && me.state === 'blockstun') { this.blockHold--; this.hold('block', true); return; }

    if (!free) return;

    // 3) Hava savunması (aparkat)
    if ((seen.state === 'jump' || (seen.move && seen.move.air)) && d < 1.7 && seen.vy < 2 && R() < lv.anti * 0.25) {
      this.hold('down', true); this.c.push('hp'); return;
    }

    // 4) Cezalandırma: rakip boşa vurdu ve toparlanıyor
    if (opp.state === 'attack' && opp.move && opp.move.hits && !opp.hitConfirmed) {
      const lastActive = Math.max(...opp.move.hits.map(h => h.f[1]));
      if (opp.mf > lastActive && d < 1.35 && R() < lv.punish * 0.3) {
        this.c.push(R() < 0.5 ? 'hp' : 'lk'); return;
      }
    }

    // 5) Süper / özel
    if (me.meter >= 100 && d < 2.0 && R() < lv.special * 0.04 && opp.state !== 'knockdown') { this.c.push('su'); return; }
    if (me.meter >= 50 && d < 1.6 && R() < lv.special * 0.025 && opp.state !== 'knockdown') { this.c.push('sp'); return; }
    if (opp.state === 'dizzy' && d < 1.4) { this.c.push(me.meter >= 100 ? 'su' : me.meter >= 50 ? 'sp' : 'hk'); return; }

    // 6) Planlı nötr hareket
    this.thinkT--;
    if (this.thinkT <= 0 || !this.plan) {
      this.thinkT = lv.think + Math.floor(R() * lv.think);
      const range = 1.05;
      const aggr = lv.aggr * (lowHp ? 0.7 : 1) * (opp.state === 'knockdown' ? 0.4 : 1);
      if (d > range + 0.25) {
        const r = R();
        this.plan = r < 0.07 * aggr ? 'jumpIn' : r < 0.16 ? 'dash' : r < 0.85 ? 'approach' : 'wait';
      } else if (d < 0.7) {
        this.plan = R() < 0.4 ? 'backoff' : 'attack';
      } else {
        const r = R();
        this.plan = r < aggr ? 'attack' : r < aggr + 0.15 ? 'backoff' : r < aggr + 0.25 ? 'crouchBlock' : 'wait';
      }
      this.planT = this.thinkT;
    }
    switch (this.plan) {
      case 'approach': this.hold(this.dirKey(1), true); break;
      case 'backoff': this.hold(this.dirKey(-1), true); break;
      case 'crouchBlock': this.hold('down', true); this.hold(this.dirKey(-1), true); break;
      case 'dash': this.hold(this.dirKey(1), true); this.c.push('dodge'); this.plan = 'approach'; break;
      case 'jumpIn': this.hold('up', true); this.hold(this.dirKey(1), true); this.plan = 'airAtk'; this.airT = 18 + Math.floor(R() * 10); break;
      case 'airAtk':
        if (me.state === 'jump' && --this.airT <= 0) { this.c.push(R() < 0.6 ? 'lk' : 'lp'); this.plan = null; }
        break;
      case 'attack': {
        if (d > 1.25) { this.hold(this.dirKey(1), true); break; }
        const r = R();
        const pick = r < 0.3 ? 'lp' : r < 0.5 ? 'lk' : r < 0.65 ? 'hp' : r < 0.77 ? 'hk' : r < 0.87 ? 'dlk' : r < 0.94 ? 'dhk' : 'dlp';
        if (pick.startsWith('d')) this.hold('down', true);
        this.c.push(pick.replace(/^d/, ''));
        this.plan = 'wait';
        break;
      }
      default: break;
    }
  }

  dummyLogic(seen) {
    const me = this.me;
    switch (this.dummy) {
      case 'block': this.hold('block', true); break;
      case 'crouch': this.hold('down', true); this.hold(this.dirKey(-1), true); break;
      case 'jump': if (me.state === 'idle' && this.f % 50 === 0) this.hold('up', true); break;
      default: break;
    }
  }
}
