// Dövüşçü: durum makinesi, fizik, animasyon karıştırma, isabet algılama
import * as THREE from 'three';
import { buildFighterModel } from './rig.js';
import { JOINTS, getPose, blankPose, copyPose, lerpPose } from '../animations/poses.js';
import { ALL_MOVES, MOVES, SPECIALS, MOTIONS, EASE } from '../animations/moves.js';

const DT = 1 / 60;
const GRAVITY = -24;
const JUMP_V = 7.6;
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();

// Uzuv isabet segmentleri: [başlangıç eklemi, uç eklemi, uzatma, yarıçap]
const LIMBS = {
  handL: ['fArmL', 'handL', 0.1, 0.085],
  handR: ['fArmR', 'handR', 0.1, 0.085],
  footL: ['shinL', 'footL', 0.14, 0.09],
  footR: ['shinR', 'footR', 0.14, 0.09],
};
// Hasar alan küreler
const HURT = [
  { j: 'head', up: 0.09, r: 0.13, zone: 'head' },
  { j: 'chest', up: 0.16, r: 0.2, zone: 'body' },
  { j: 'spine', up: 0.1, r: 0.18, zone: 'body' },
  { j: 'hips', up: 0.02, r: 0.17, zone: 'body' },
  { j: 'shinL', up: 0.0, r: 0.1, zone: 'legs' },
  { j: 'shinR', up: 0.0, r: 0.1, zone: 'legs' },
  { j: 'footL', up: 0.0, r: 0.08, zone: 'legs' },
  { j: 'footR', up: 0.0, r: 0.08, zone: 'legs' },
];
// Yere oturtma noktaları (dünya Y'si en düşük olan yere değer)
const GROUND_PTS = [
  ['footL', [0, -0.075, 0.17]], ['footL', [0, -0.075, -0.05]],
  ['footR', [0, -0.075, 0.17]], ['footR', [0, -0.075, -0.05]],
  ['shinL', [0, 0, 0.06]], ['shinR', [0, 0, 0.06]],
  ['hips', [0, -0.05, -0.12]], ['chest', [0, 0.12, -0.12]], ['head', [0, 0.1, -0.1]],
  ['handL', [0, -0.06, 0]], ['handR', [0, -0.06, 0]],
];

function segSphereDist(a, b, c, outPoint) {
  _v3.subVectors(b, a);
  const len2 = _v3.lengthSq() || 1e-6;
  let t = _v1.subVectors(c, a).dot(_v3) / len2;
  t = Math.max(0, Math.min(1, t));
  outPoint.copy(a).addScaledVector(_v3, t);
  return outPoint.distanceTo(c);
}

export class Fighter {
  constructor(def, index, hooks) {
    this.def = def;
    this.index = index;
    this.hooks = hooks; // { onHit, onBlock, onWhiff, sfx, voice, onKO, onEvent }
    this.model = buildFighterModel(def);
    this.root = this.model.root;
    this.J = this.model.joints;
    this.maxHealth = def.stats.health;
    this.cur = blankPose(); this.snap = blankPose(); this.tmpA = blankPose(); this.tmpB = blankPose(); this.target = blankPose();
    this.resetRound(index === 0 ? -1.3 : 1.3);
    this.wins = 0;
    this.stats = { hits: 0, dmg: 0, maxCombo: 0, blocks: 0, specials: 0 };
    this.time = Math.random() * 10;
  }

  resetRound(x) {
    this.x = x; this.y = 0; this.z = 0; this.vx = 0; this.vy = 0;
    this.facing = x < 0 ? 1 : -1;
    this.health = this.maxHealth;
    this.displayHealth = this.maxHealth;
    this.meter = this.meter || 0;
    this.stun = 0;
    this.state = 'idle'; this.sf = 0;
    this.move = null; this.mf = 0;
    this.hitsDone = new Set();
    this.hitConfirmed = false;
    this.stunFrames = 0;
    this.combo = 0; this.comboTimer = 0;
    this.lockTarget = null; this.lockedBy = null;
    this.airAttackUsed = false;
    this.react = 'high';
    this.yaw = 0;
    this.groundOff = 0;
    this.walkPhase = 0;
    this.lastFwdTap = -99; this.lastBackTap = -99; this.prevFwd = false; this.prevBack = false;
    this.frame = 0;
    this.blendFrames = 0; this.blendTotal = 1;
    this.lastLimbTip = {};
    this.invulFrames = 0;
    this.sweat = 0;
    this.kdCount = 0;
    this.koDone = false;
    this.wobble = 0;
    this.applyFacing();
  }

  get mirror() { return this.facing < 0; }
  get dead() { return this.health <= 0; }
  get grounded() { return this.y <= 0.0001; }
  get isAttacking() { return this.state === 'attack'; }

  // Karakter rakibe bakar ama gövde kameraya ¾ açıyla döner (yüz görünsün diye)
  applyFacing() {
    const toCam = this.facing > 0 ? -0.3 : 0.3;
    this.root.rotation.y = (this.facing > 0 ? Math.PI / 2 : -Math.PI / 2) + toCam + this.yaw;
  }

  setState(s, blend = 5) {
    this.state = s; this.sf = 0;
    this.startBlend(blend);
  }
  startBlend(n) {
    copyPose(this.cur, this.snap);
    this.blendFrames = n; this.blendTotal = Math.max(1, n);
  }

  startMove(id, blend = 3) {
    const m = ALL_MOVES[id];
    if (!m) return false;
    if (m.cost && this.meter < m.cost) return false;
    if (m.cost) { this.meter -= m.cost; this.stats.specials++; }
    this.move = m; this.moveId = id; this.mf = 0;
    this.hitsDone.clear();
    this.hitConfirmed = false;
    this.lockTarget = null;
    this.state = MOTIONS[id] ? 'motion' : 'attack';
    this.sf = 0;
    this.startBlend(blend);
    if (m.special || m.super) this.hooks.onEvent && this.hooks.onEvent(m.super ? 'super' : 'special', this, m);
    if (m.hits && m.hits.some(h => h.heavy) && Math.random() < 0.7) this.hooks.sfx('grunt', this);
    return true;
  }

  // ---- Girdi okuma ----
  readInput(ctl, opp) {
    const fwdHeld = this.facing > 0 ? ctl.held('right') : ctl.held('left');
    const backHeld = this.facing > 0 ? ctl.held('left') : ctl.held('right');
    const down = ctl.held('down'), up = ctl.held('up');
    // Çift dokunma ile atılma
    if (fwdHeld && !this.prevFwd) { if (this.frame - this.lastFwdTap < 14) ctl.push('dashF'); this.lastFwdTap = this.frame; }
    if (backHeld && !this.prevBack) { if (this.frame - this.lastBackTap < 14) ctl.push('dashB'); this.lastBackTap = this.frame; }
    this.prevFwd = fwdHeld; this.prevBack = backHeld;
    return { fwd: fwdHeld, back: backHeld, down, up, block: ctl.held('block') };
  }

  tryAttack(ctl, dir) {
    if (ctl.take('su')) {
      if (this.meter >= 100) return this.startMove(this.def.super, 2);
      this.hooks.onEvent && this.hooks.onEvent('noMeter', this);
    }
    if (ctl.take('sp')) {
      if (this.meter >= 50) return this.startMove(this.def.special, 2);
      this.hooks.onEvent && this.hooks.onEvent('noMeter', this);
    }
    const c = dir.down;
    if (ctl.take('hp')) return this.startMove(c ? 'dhp' : 'hp');
    if (ctl.take('hk')) return this.startMove(c ? 'dhk' : 'hk');
    if (ctl.take('lp')) return this.startMove(c ? 'dlp' : 'lp');
    if (ctl.take('lk')) return this.startMove(c ? 'dlk' : 'lk');
    return false;
  }

  tryCancel(ctl, dir) {
    const m = this.move;
    if (!m || !m.into || !this.hitConfirmed) return false;
    if (this.mf < m.cancel[0] || this.mf > m.cancel[1]) return false;
    const c = dir.down;
    const map = [['su', this.def.super, 'super'], ['sp', this.def.special, 'special'], ['hp', c ? 'dhp' : 'hp'], ['hk', c ? 'dhk' : 'hk'], ['lp', this.moveId === 'lp' && !c ? 'lp2' : (c ? 'dlp' : 'lp')], ['lk', c ? 'dlk' : 'lk']];
    for (const [btn, id, alias] of map) {
      const key = alias || id;
      if (!m.into.includes(key) && !m.into.includes(id)) continue;
      if (ctl.peek(btn)) {
        const mv = ALL_MOVES[id];
        if (mv && mv.cost && this.meter < mv.cost) continue;
        ctl.take(btn);
        return this.startMove(id, 2);
      }
    }
    return false;
  }

  // ---- Ana güncelleme (sabit 60 Hz) ----
  update(ctl, opp, match) {
    this.frame++; this.sf++;
    this.time += DT;
    if (this.invulFrames > 0) this.invulFrames--;
    if (this.comboTimer > 0) { this.comboTimer--; if (this.comboTimer === 0) this.combo = 0; }
    if (this.stunDecayDelay > 0) this.stunDecayDelay--; else this.stun = Math.max(0, this.stun - 0.25);

    const canAct = match.fighting && !this.dead;
    const dir = ctl ? this.readInput(ctl, opp) : { fwd: false, back: false, down: false, up: false, block: false };

    // Yüzleşme yönü (yerdeyken ve serbestken)
    const free = ['idle', 'walk', 'crouch', 'block', 'crouchBlock'].includes(this.state);
    if (free && this.grounded && Math.abs(opp.x - this.x) > 0.05) {
      const f = Math.sign(opp.x - this.x);
      if (f !== this.facing) { this.facing = f; this.startBlend(6); }
    }

    switch (this.state) {
      case 'idle': case 'walk': case 'crouch': case 'block': case 'crouchBlock': {
        if (!canAct) { this.toNeutral(dir, false); break; }
        if (ctl.take('dodge')) {
          if (dir.back) { this.startMove('backdash', 3); break; }
          if (dir.fwd) { this.startMove('dash', 3); break; }
          this.startMove('sidestep', 3); this.hooks.sfx('whooshS', this); break;
        }
        if (ctl.take('dashF')) { this.startMove('dash', 3); this.hooks.sfx('step', this); break; }
        if (ctl.take('dashB')) { this.startMove('backdash', 3); this.hooks.sfx('step', this); break; }
        if (this.tryAttack(ctl, dir)) break;
        if (dir.up && !dir.block) {
          this.setState('prejump', 3);
          this.jumpDir = dir.fwd ? 1 : dir.back ? -1 : 0;
          break;
        }
        this.toNeutral(dir, true);
        break;
      }
      case 'prejump':
        if (this.sf >= 4) {
          this.vy = JUMP_V; this.y = 0.001;
          this.vx = this.facing * this.jumpDir * 2.9;
          this.airAttackUsed = false;
          this.setState('jump', 4);
          this.hooks.sfx('jump', this);
        }
        break;
      case 'jump':
        if (canAct && !this.airAttackUsed && ctl) {
          if (ctl.take('lk') || ctl.take('hk')) { this.airAttackUsed = true; const vx = this.vx; this.startMove('jk', 2); this.vx = vx; }
          else if (ctl.take('lp') || ctl.take('hp')) { this.airAttackUsed = true; const vx = this.vx; this.startMove('jp', 2); this.vx = vx; }
        }
        break;
      case 'attack': case 'motion':
        this.updateMove(ctl, dir, opp, match);
        break;
      case 'hitstun':
        this.stunFrames--;
        if (this.stunFrames <= 0) {
          if (this.stun >= 100 && !this.dead) this.enterDizzy();
          else this.setState('idle', 8);
        }
        break;
      case 'blockstun':
        this.stunFrames--;
        if (this.stunFrames <= 0) this.setState(this.blockType === 'crouch' ? 'crouchBlock' : 'block', 4);
        break;
      case 'airhit':
        // havada savruluyor: yere değince yere düşme
        break;
      case 'knockdown':
        if (this.dead) break;
        if (this.sf > (this.kdLong ? 55 : 38)) { this.startMove('getup', 4); this.hooks.sfx('getup', this); }
        break;
      case 'dizzy':
        this.stunFrames--;
        if (this.sf % 40 === 1) this.hooks.sfx('dizzy', this);
        if (this.stunFrames <= 0) { this.stun = 0; this.setState('idle', 8); }
        break;
      case 'locked':
        break;
      case 'intro':
        this.mf++;
        if (this.mf >= MOTIONS.intro.total) this.setState('idle', 6);
        break;
      case 'win': case 'lose': case 'ko':
        break;
    }
    this.physics(opp, match);
  }

  toNeutral(dir, canMove) {
    let s = 'idle';
    this.vx *= 0.7;
    if (canMove) {
      if (dir.down) s = (dir.back || dir.block) ? 'crouchBlock' : 'crouch';
      else if (dir.block) s = 'block';
      else if (dir.fwd || dir.back) {
        s = 'walk';
        const sp = this.def.walk * (dir.fwd ? 1 : -0.78);
        this.vx = this.facing * sp;
        this.walkDir = dir.fwd ? 1 : -1;
      }
    }
    if (s !== this.state) this.setState(s, s === 'walk' || this.state === 'walk' ? 7 : 5);
    this.holdingBack = canMove && dir.back && !dir.fwd;
  }

  updateMove(ctl, dir, opp, match) {
    const m = this.move;
    this.mf++;
    // Hız profili
    let moving = false;
    if (m.vel) for (const [a, b, v] of m.vel) if (this.mf >= a && this.mf <= b) { this.vx = this.facing * v; moving = true; }
    if (!moving && this.grounded) this.vx *= 0.75;
    if (m.jump && this.mf === m.jump[0]) { this.vy = m.jump[1]; this.y = 0.001; }
    if (m.invul && this.mf >= m.invul[0] && this.mf <= m.invul[1]) this.invulFrames = Math.max(this.invulFrames, 1);
    if (m.sfx) for (const [f, s] of m.sfx) if (f === this.mf) this.hooks.sfx(s, this);
    // Yan adım (z ekseninde kaçınma)
    if (this.moveId === 'sidestep') {
      const t = this.mf / m.total;
      this.z = -Math.sin(Math.min(1, t) * Math.PI) * 0.85;
    }
    // Dönüş
    this.yaw = 0;
    if (m.spin) {
      const [a, b, turns] = m.spin;
      if (this.mf >= a && this.mf <= b) this.yaw = EASE.inout((this.mf - a) / (b - a)) * turns * Math.PI * 2 * -1;
    }
    // Süper: kilitli rakibe senaryolu darbeler
    if (m.script && this.lockTarget) {
      for (const s of m.script) if (s.f === this.mf) match.scriptedHit(this, this.lockTarget, s);
      if (this.lockTarget && this.lockTarget.state === 'locked') {
        // rakibi önünde tut
        const tx = this.x + this.facing * 0.82;
        this.lockTarget.x += (tx - this.lockTarget.x) * 0.35;
      }
    } else if (m.super && this.mf === 40 && !this.lockTarget) {
      // ilk darbe tutmadı: hareketi erken bitir
      this.mf = m.total - 14;
    }
    // Kombinasyon iptali
    if (ctl && this.state === 'attack' && match.fighting && this.tryCancel(ctl, dir)) return;
    if (this.mf >= m.total) {
      if (this.moveId === 'getup') this.invulFrames = 6;
      if (this.lockTarget && this.lockTarget.state === 'locked') { this.lockTarget.lockedBy = null; this.lockTarget.setState('idle', 6); }
      this.lockTarget = null;
      this.move = null; this.yaw = 0; this.z = 0;
      if (!this.grounded) { this.setState('jump', 4); this.airAttackUsed = true; }
      else this.setState(m.crouch && dir.down ? 'crouch' : 'idle', 5);
    }
  }

  enterDizzy() {
    this.setState('dizzy', 8);
    this.stunFrames = 140;
    this.stun = 100;
    this.hooks.onEvent && this.hooks.onEvent('dizzy', this);
  }

  physics(opp, match) {
    const half = match.stageHalf;
    if (this.state !== 'locked') {
      this.x += this.vx * DT;
    }
    if (!this.grounded || this.vy > 0) {
      this.vy += GRAVITY * DT * (this.state === 'locked' ? 0.5 : 1);
      this.y += this.vy * DT;
      if (this.y <= 0) {
        this.y = 0;
        const wasFalling = this.state === 'airhit';
        const landingVy = this.vy;
        this.vy = 0;
        if (wasFalling) {
          if (landingVy < -6 && !this.bounced) { this.vy = 2.6; this.y = 0.001; this.bounced = true; this.hooks.sfx('bodyfall', this); match.onLanding(this, true); }
          else { this.setState(this.dead ? 'ko' : 'knockdown', 3); this.kdCount++; this.vx *= 0.3; this.hooks.sfx('bodyfall', this); match.onLanding(this, true); if (this.dead) this.hooks.onKO && this.hooks.onKO(this); }
        } else if (this.state === 'jump') { this.startMove('jumpLand', 2); this.hooks.sfx('land', this); match.onLanding(this, false); }
        else if (this.state === 'attack' && this.move && this.move.air) { this.move = null; this.startMove('jumpLand', 2); this.hooks.sfx('land', this); }
      }
    }
    // Sürtünme
    if (this.grounded && ['hitstun', 'blockstun', 'knockdown', 'ko', 'dizzy'].includes(this.state)) this.vx *= 0.86;
    // Sahne sınırları
    if (this.x < -half) { this.x = -half; if (this.state === 'airhit' && Math.abs(this.vx) > 3) { this.vx = -this.vx * 0.3; match.onWall(this); } else this.vx = 0; }
    if (this.x > half) { this.x = half; if (this.state === 'airhit' && Math.abs(this.vx) > 3) { this.vx = -this.vx * 0.3; match.onWall(this); } else this.vx = 0; }
    // Kamera sınırı: oyuncular birbirinden çok uzaklaşamaz
    const maxSep = 6.0;
    if (Math.abs(this.x - opp.x) > maxSep) this.x = opp.x + Math.sign(this.x - opp.x) * maxSep;
  }

  // ---- Animasyon ----
  sampleMove(m, f, out) {
    const keys = m.keys;
    let i = 0;
    while (i < keys.length - 1 && keys[i + 1][0] <= f) i++;
    const k0 = keys[i], k1 = keys[Math.min(i + 1, keys.length - 1)];
    const p0 = getPose(k0[1], this.mirror), p1 = getPose(k1[1], this.mirror);
    if (k0 === k1 || k1[0] === k0[0]) return copyPose(p0, out);
    const t = Math.max(0, Math.min(1, (f - k0[0]) / (k1[0] - k0[0])));
    const e = EASE[k1[2] || 'inout'](t);
    return lerpPose(p0, p1, e, out);
  }

  computeTarget() {
    const T = this.target, mir = this.mirror;
    const st = this.state;
    if (st === 'attack' || st === 'motion') {
      this.sampleMove(this.move, this.mf, T);
    } else if (st === 'intro') {
      this.sampleMove(MOTIONS.intro, this.mf, T);
    } else if (st === 'walk') {
      this.walkPhase += Math.abs(this.vx) * DT * 1.15;
      const ph = this.walkPhase % 1;
      const a = getPose('walkA', mir), s = getPose('stance', mir), b = getPose('walkB', mir);
      const prev = Math.floor((this.walkPhase - Math.abs(this.vx) * DT * 1.15) * 2);
      if (Math.floor(this.walkPhase * 2) !== prev) this.hooks.sfx('step', this);
      const seq = this.walkDir > 0 ? [s, a, s, b, s] : [s, b, s, a, s];
      const seg = ph * 4, i = Math.floor(seg);
      lerpPose(seq[i], seq[i + 1], EASE.inout(seg - i), T);
    } else if (st === 'hitstun') {
      const reactPose = getPose(this.react === 'body' ? 'hitBody' : this.react === 'low' ? 'hitLow' : 'hitHigh', mir);
      const total = this.stunTotal || 15;
      const t = 1 - this.stunFrames / total;
      const w = t < 0.45 ? 1 : 1 - EASE.inout((t - 0.45) / 0.55);
      lerpPose(getPose('stance', mir), reactPose, w, T);
    } else if (st === 'locked') {
      copyPose(getPose(this.react === 'body' ? 'hitBody' : 'hitHigh', mir), T);
    } else if (st === 'blockstun') {
      copyPose(getPose(this.blockType === 'crouch' ? 'crouchBlock' : 'block', mir), T);
    } else if (st === 'airhit') {
      copyPose(getPose('fall', mir), T);
    } else if (st === 'knockdown' || st === 'ko') {
      copyPose(getPose('lying', mir), T);
    } else if (st === 'jump') {
      copyPose(getPose('jumpTuck', mir), T);
    } else if (st === 'prejump') {
      copyPose(getPose('crouchPrep', mir), T);
    } else if (st === 'dizzy') {
      copyPose(getPose('dizzy', mir), T);
    } else if (st === 'win') {
      const seq = this.winPose || 'victoryArms';
      copyPose(getPose(seq, mir), T);
    } else if (st === 'lose') {
      copyPose(getPose(this.losePose || 'tired', mir), T);
    } else if (st === 'menu') {
      copyPose(getPose(this.menuPose || 'stance', mir), T);
    } else {
      copyPose(getPose(st === 'crouch' ? 'crouch' : st === 'block' ? 'block' : st === 'crouchBlock' ? 'crouchBlock' : 'stance', mir), T);
    }
    return T;
  }

  animate(alpha = 1) {
    const T = this.computeTarget();
    // Geçiş karıştırma
    if (this.blendFrames > 0) {
      const w = 1 - this.blendFrames / this.blendTotal;
      lerpPose(this.snap, T, EASE.inout(w), this.cur);
      this.blendFrames--;
    } else copyPose(T, this.cur);

    const C = this.cur, J = this.J;
    for (const j of JOINTS) J[j].rotation.set(C[j][0], C[j][1], C[j][2]);
    // Baş ve boyun kameraya doğru hafif döner: yüz ¾ açıdan net görünür
    const camSign = this.mirror ? 1 : -1;
    const lying = this.state === 'knockdown' || this.state === 'ko' || this.state === 'airhit';
    if (!lying) {
      J.neck.rotation.y += camSign * 0.2;
      J.head.rotation.y += camSign * 0.25;
      J.chest.rotation.y += camSign * 0.08;
    }
    // Prosedürel katmanlar: nefes, sendeleme, sallanma
    const t = this.time;
    const idleLike = ['idle', 'block', 'crouch', 'walk', 'menu', 'crouchBlock'].includes(this.state);
    const breath = Math.sin(t * (this.health < this.maxHealth * 0.3 ? 4.2 : 2.4));
    if (idleLike) {
      J.spine.rotation.x += breath * 0.025;
      J.chest.rotation.x += breath * 0.02;
      J.uArmL.rotation.x += Math.sin(t * 2.4 + 0.6) * 0.04;
      J.uArmR.rotation.x += Math.sin(t * 2.4 + 1.3) * 0.04;
      J.thighL.rotation.x += Math.sin(t * 2.4) * 0.03;
      J.shinL.rotation.x -= Math.sin(t * 2.4) * 0.05;
      J.thighR.rotation.x += Math.sin(t * 2.4) * 0.03;
      J.shinR.rotation.x -= Math.sin(t * 2.4) * 0.05;
    }
    if (this.state === 'dizzy') {
      const s = Math.sin(t * 3.2);
      J.hips.rotation.z += s * 0.08; J.chest.rotation.z += s * 0.1; J.head.rotation.z += Math.sin(t * 2.1) * 0.2;
    }
    if (this.wobble > 0) {
      const w = this.wobble;
      J.head.rotation.z += Math.sin(t * 40) * 0.12 * w; J.chest.rotation.z += Math.sin(t * 33) * 0.05 * w;
      this.wobble = Math.max(0, w - 0.06);
    }

    // Kök konumu
    this.applyFacing();
    const fwd = C.fwd || 0;
    this.root.position.set(this.x + this.facing * fwd, this.y, this.z);
    // Yere oturtma
    this.root.updateMatrixWorld(true);
    let minY = Infinity;
    for (const [j, off] of GROUND_PTS) {
      _v1.set(off[0], off[1], off[2]);
      this.J[j].localToWorld(_v1);
      if (_v1.y < minY) minY = _v1.y;
    }
    const want = this.y - minY;
    const airborne = this.y > 0.02;
    if (airborne) this.groundOff += (Math.min(want, 0.25) - this.groundOff) * 0.15;
    else this.groundOff += (want - this.groundOff) * (this.state === 'knockdown' || this.state === 'ko' || this.state === 'motion' ? 0.35 : 0.6);
    this.root.position.y = this.y + this.groundOff;
    // Temas gölgesi: zeminde kalır, yükseldikçe küçülür/solar
    const blob = this.model.blob;
    blob.position.set(0, -this.root.position.y + 0.012, 0);
    const lyingNow = this.state === 'knockdown' || this.state === 'ko';
    const k = Math.max(0.3, 1 - this.y * 0.6);
    blob.scale.set(k * (lyingNow ? 1.7 : 1), k, 1);
    blob.material.opacity = k;
    this.root.updateMatrixWorld(true);
    // Ter efekti
    const sweatTarget = Math.min(1, (1 - this.health / this.maxHealth) * 0.9 + 0.15);
    this.sweat += (sweatTarget - this.sweat) * 0.01;
    this.model.setSweat(this.sweat);
  }

  // ---- İsabet algılama ----
  limbSegment(limb, a, b) {
    const L = LIMBS[limb];
    this.J[L[0]].getWorldPosition(a);
    this.J[L[1]].getWorldPosition(b);
    _v2.subVectors(b, a).normalize();
    b.addScaledVector(_v2, L[2]);
    return L[3];
  }

  hurtSpheres() {
    if (!this._hurt) this._hurt = HURT.map(h => ({ c: new THREE.Vector3(), r: h.r, zone: h.zone, j: h.j, up: h.up }));
    for (const h of this._hurt) {
      this.J[h.j].getWorldPosition(h.c);
      h.c.y += h.up;
    }
    return this._hurt;
  }

  limbTip(limb, out) {
    const L = LIMBS[limb];
    this.J[L[1]].getWorldPosition(out);
    return out;
  }

  // Aktif isabet penceresindeki darbeyi döndürür
  activeHits() {
    if (this.state !== 'attack' || !this.move || !this.move.hits) return null;
    const res = [];
    this.move.hits.forEach((h, i) => {
      if (this.mf >= h.f[0] && this.mf <= h.f[1] && !this.hitsDone.has(i)) res.push([h, i]);
    });
    return res.length ? res : null;
  }

  isCrouching() {
    return this.state === 'crouch' || this.state === 'crouchBlock' || (this.state === 'attack' && this.move && this.move.crouch) || (this.state === 'blockstun' && this.blockType === 'crouch');
  }

  blockingType() {
    if (this.state === 'block') return 'stand';
    if (this.state === 'crouchBlock') return 'crouch';
    if (this.state === 'blockstun') return this.blockType;
    if ((this.state === 'idle' || this.state === 'walk') && this.holdingBack) return 'stand';
    if (this.state === 'crouch' && this.holdingBack) return 'crouch';
    return null;
  }

  canBeHit() {
    if (this.invulFrames > 0) return false;
    if (this.state === 'knockdown' || this.state === 'ko' || this.state === 'win') return false;
    if (this.state === 'motion' && this.move && this.move.invul && this.mf >= this.move.invul[0] && this.mf <= this.move.invul[1]) return false;
    return true;
  }

  // Darbeyi al
  takeHit(attacker, hit, dmg, opts = {}) {
    this.health = Math.max(0, this.health - dmg);
    this.stun += (hit.stun || 0) * (this.state === 'dizzy' ? 0 : 1);
    this.stunDecayDelay = 120;
    if (this.state === 'dizzy') this.stun = 0;
    this.react = opts.zone === 'legs' ? 'low' : (hit.react || 'high');
    this.wobble = hit.heavy ? 1 : 0.6;
    this.move = null; this.yaw = 0; this.z = 0;
    this.lockTarget = null;
    const dir = attacker.facing;
    const airborne = !this.grounded || this.state === 'airhit';
    if (this.dead) {
      this.state = 'airhit'; this.sf = 0; this.startBlend(2);
      this.vy = Math.max(hit.launch || 0, 4.8); this.y = Math.max(this.y, 0.01);
      this.vx = dir * Math.max(3.2, (hit.kb || 2) * 1.4);
      this.bounced = false;
      return;
    }
    if (opts.lock) {
      this.state = 'locked'; this.sf = 0; this.lockedBy = attacker; this.startBlend(2);
      this.vx = 0;
      return;
    }
    if (hit.kd || hit.launch || airborne || (hit.kdCombo && attacker.combo >= hit.kdCombo)) {
      this.state = 'airhit'; this.sf = 0; this.startBlend(2);
      this.vy = hit.launch || (airborne ? 3.2 : 4.0);
      if (hit.slam) this.vy = -3;
      this.y = Math.max(this.y, 0.01);
      this.vx = dir * (hit.kb || 2) * 1.2;
      this.bounced = false;
      this.kdLong = !!hit.kd;
      return;
    }
    this.state = 'hitstun'; this.sf = 0; this.startBlend(2);
    this.stunFrames = hit.hs; this.stunTotal = hit.hs;
    this.vx = dir * (hit.kb || 1.5);
  }

  takeBlock(attacker, hit, type) {
    this.state = 'blockstun'; this.sf = 0; this.startBlend(2);
    this.blockType = type;
    this.stunFrames = hit.bs; this.stunTotal = hit.bs;
    this.vx = attacker.facing * (hit.kb || 1.5) * 0.9;
    this.stats.blocks++;
  }

  dispose() { this.model.dispose(); }
}
