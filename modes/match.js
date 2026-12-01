// Maç yöneticisi: raunt akışı, zamanlayıcı, isabet çözümleme, efekt/ses/anons tetikleme
import * as THREE from 'three';
import { Fighter } from '../characters/fighter.js';
import { AIController } from '../ai/ai.js';
import { Settings } from '../core/settings.js';
import { moveName } from '../animations/moves.js';

const STEP = 1 / 60;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Vector3();

function segDist(a, b, c, out) {
  _q.subVectors(b, a);
  const l2 = _q.lengthSq() || 1e-6;
  let t = (c.x - a.x) * _q.x + (c.y - a.y) * _q.y + (c.z - a.z) * _q.z;
  t = Math.max(0, Math.min(1, t / l2));
  out.copy(a).addScaledVector(_q, t);
  return out.distanceTo(c);
}

export class Match {
  constructor(game, cfg) {
    this.game = game;
    this.cfg = Object.assign({ rounds: Settings.get('rounds'), roundTime: Settings.get('roundTime'), aiLevel: Settings.get('difficulty') }, cfg);
    this.hooks = {
      sfx: (n, f) => this.sfx(n, f),
      onEvent: (e, f, m) => this.onFighterEvent(e, f, m),
      onKO: f => {},
    };
    this.fighters = [new Fighter(cfg.p1, 0, this.hooks), new Fighter(cfg.p2, 1, this.hooks)];
    this.fighters.forEach(f => game.scene.add(f.root));
    if (cfg.p1Health !== undefined) this.carryHealth = cfg.p1Health;
    game.applyFaces(this.fighters);
    this.ctl = game.input.controllers;
    this.ai = [null, null];
    if (cfg.p1Ai) this.ai[0] = new AIController(this.fighters[0], this.fighters[1], this.ctl[0], cfg.aiLevel);
    if (cfg.p2Ai) this.ai[1] = new AIController(this.fighters[1], this.fighters[0], this.ctl[1], cfg.aiLevel, cfg.training ? (cfg.dummy || 'stand') : null);
    this.stageHalf = game.arena.half;
    this.round = 0;
    this.need = Math.ceil(this.cfg.rounds / 2);
    this.acc = 0;
    this.timeScale = 1;
    this.hitstop = 0;
    this.phase = 'intro';
    this.phaseT = 0;
    this.fighting = false;
    this.lastLine = -10;
    this.clock = 0;
    this.lastHitClock = 0;
    this.totalTime = 0;
    this.lowSaid = [false, false];
    this.events = [];
    this.paused = false;
  }

  get fighters2() { return this.fighters; }

  start(skipIntro = false) {
    this.game.camDir.mode = 'fight';
    this.game.hud.show(this);
    if (skipIntro || this.cfg.training) this.startRound();
    else this.introSequence();
  }

  introSequence() {
    this.phase = 'intro'; this.phaseT = 0;
    const [a, b] = this.fighters;
    a.resetRound(-1.5); b.resetRound(1.5);
    a.state = 'intro'; a.mf = 0; b.state = 'relaxed';
    b.state = 'intro'; b.mf = -70;
    this.game.camDir.cinematic({ type: 'intro', target: a, duration: 1.6 });
    this.game.hud.banner(a.def.name, a.def.title, a.def.color);
    this.game.audio.say(a.def.lines.intro, { pitch: a.def.voicePitch, rate: 1.05 });
  }

  startRound() {
    this.round++;
    this.phase = 'roundIntro'; this.phaseT = 0;
    this.fighting = false;
    const [a, b] = this.fighters;
    a.resetRound(-1.3); b.resetRound(1.3);
    if (this.carryHealth !== undefined) a.health = a.displayHealth = this.carryHealth;
    if (this.cfg.training) { a.meter = 100; b.meter = 100; }
    this.timer = this.cfg.training ? Infinity : this.cfg.roundTime;
    this.game.camDir.clearCinematic();
    this.game.input.clearAll();
    this.game.fx.clear();
    this.lowSaid = [false, false];
    this.koInfo = null;
    const totalRounds = this.cfg.rounds;
    const isFinal = (a.wins === this.need - 1 && b.wins === this.need - 1) && totalRounds > 1;
    const key = this.cfg.training ? 'training' : isFinal ? 'finalRound' : ('round' + Math.min(this.round, 4));
    if (!this.cfg.training) {
      this.game.hud.announce(isFinal ? 'SON RAUNT' : `${this.round}. RAUNT`, '');
      this.game.audio.play('bell');
      this.game.audio.say(key);
      this.schedule(1.25, () => { this.game.hud.announce('HAZIR MISIN?', ''); this.game.audio.say('ready'); });
      this.schedule(2.5, () => this.beginFight());
    } else {
      this.game.hud.announce('ANTRENMAN', 'Sınırsız süre ve can');
      this.game.audio.say('training');
      this.schedule(1.2, () => this.beginFight());
    }
    this.game.hud.update(this, true);
  }

  beginFight() {
    this.phase = 'fight'; this.fighting = true; this.phaseT = 0;
    this.game.hud.announce('DÖVÜŞ!', '', 'fight');
    this.game.audio.say('fight');
    this.game.audio.play('crowdCheer');
    this.game.arenaInfo.crowd && this.game.arenaInfo.crowd.cheer(1);
    this.lastHitClock = this.clock;
    this.nextChant = this.clock + 4 + Math.random() * 4;
    if (this.hasCrowd()) this.game.audio.claps(this.game.audio.ctx ? this.game.audio.ctx.currentTime + 0.6 : 0);
  }

  hasCrowd() { return !!this.game.arenaInfo.crowd && !this.cfg.training; }
  crowdChant(name, vol = 1) {
    if (!this.hasCrowd()) return;
    this.game.audio.chant(name, { vol });
    this.game.arenaInfo.crowd.cheer(0.8);
  }

  schedule(t, fn) { this.events.push({ t: this.clock + t, fn }); }

  // ---- Ana döngü ----
  update(dt) {
    if (this.paused) return;
    this.acc += Math.min(dt, 0.1) * this.timeScale;
    let steps = 0;
    while (this.acc >= STEP && steps < 6) {
      this.acc -= STEP; steps++;
      this.tick();
    }
    // Animasyonu her karede uygula (render ile senkron)
    this.fighters.forEach(f => f.animate());
    // Efektler: aura, izler, yıldızlar
    const fx = this.game.fx;
    for (const f of this.fighters) {
      const m = f.move;
      if (m && m.aura && f.mf >= m.aura[0] && f.mf <= m.aura[1]) {
        f.limbTip('handL', _a); fx.burst('aura', _a, 1, f.def.color);
        f.limbTip('handR', _a); fx.burst('aura', _a, 1, f.def.color);
        if (m.super) { f.limbTip('footR', _a); fx.burst('aura', _a, 1, f.def.accent); }
      }
      if (f.state === 'attack' && m && m.hits) {
        for (const h of m.hits) if (f.mf >= h.f[0] - 3 && f.mf <= h.f[1] + 1) { f.limbTip(h.limb, _a); fx.trail(f.index + h.limb, _a, m.special || m.super ? f.def.color : 0xffffff, h.heavy ? 0.14 : 0.09); }
      }
      if (m && m.script && f.lockTarget) {
        for (const s of m.script) if (f.mf >= s.f - 5 && f.mf <= s.f + 1) { f.limbTip(s.limb, _a); fx.trail(f.index + s.limb, _a, f.def.color, 0.16); }
      }
      const head = f.J.head.getWorldPosition(_b);
      fx.setStars('dz' + f.index, head, f.state === 'dizzy');
    }
  }

  tick() {
    this.clock += STEP;
    for (let i = this.events.length - 1; i >= 0; i--) if (this.events[i].t <= this.clock) { const e = this.events[i]; this.events.splice(i, 1); e.fn(); }
    this.game.input.tick();
    if (this.hitstop > 0) { this.hitstop--; return; }
    this.phaseT += STEP;
    const [a, b] = this.fighters;

    if (this.phase === 'intro') {
      a.mf++; b.mf++;
      if (this.phaseT > 1.6 && !this.introB) {
        this.introB = true; b.mf = 0;
        this.game.camDir.cinematic({ type: 'intro', target: b, duration: 1.6 });
        this.game.hud.banner(b.def.name, b.def.title, b.def.color);
        this.game.audio.say(b.def.lines.intro, { pitch: b.def.voicePitch, rate: 1.05 });
      }
      if (this.phaseT > 3.3 || this.skipIntro) { this.introB = false; this.skipIntro = false; this.startRound(); }
      [a, b].forEach(f => { f.time += STEP; });
      return;
    }

    // Yapay zekâ
    this.ai.forEach((ai, i) => ai && ai.update(this));
    a.update(this.ctl[0], b, this);
    b.update(this.ctl[1], a, this);
    // Animasyon pozlarını isabet testi için güncelle
    a.animate(); b.animate();
    this.resolveHits();
    this.pushApart();

    if (this.phase === 'fight') {
      this.totalTime += STEP;
      if (this.timer !== Infinity) {
        this.timer -= STEP;
        if (this.timer <= 0) { this.timer = 0; this.timeUp(); }
      }
      if (this.cfg.training) this.trainingTick();
      // Uzun süre vuruş olmazsa
      if (this.clock - this.lastHitClock > 7 && !this.cfg.training) { this.line('attack'); this.crowdChant('hadi', 0.8); this.lastHitClock = this.clock; }
      // Periyodik tezahürat
      if (this.nextChant && this.clock > this.nextChant) {
        this.nextChant = this.clock + 12 + Math.random() * 10;
        const low = this.fighters.some(f => f.health < f.maxHealth * 0.3);
        const pick = low ? 'bitir' : ['vur', 'hadi', 'ole', 'yuru'][Math.floor(Math.random() * 4)];
        this.crowdChant(pick, 0.75);
      }
      // Düşük can anonsu
      this.fighters.forEach((f, i) => {
        if (!this.lowSaid[i] && f.health > 0 && f.health < f.maxHealth * 0.18) { this.lowSaid[i] = true; this.line('finalBlow'); this.game.hud.flashLow(i); }
      });
    }
    if (this.phase === 'ko') {
      if (this.phaseT > 0.9) this.timeScale = Math.min(1, this.timeScale + 0.02);
    }
    this.game.hud.update(this);
  }

  trainingTick() {
    for (const f of this.fighters) {
      f.meter = Math.min(100, f.meter + 0.5);
      const idle = ['idle', 'walk', 'crouch', 'block', 'crouchBlock'].includes(f.state);
      if (idle && f.health < f.maxHealth && this.clock - (f.lastHurt || 0) > 1.2) f.health = Math.min(f.maxHealth, f.health + 25);
      if (f.health <= 0) f.health = 1;
    }
  }

  line(key, force = false) {
    if (!force && this.clock - this.lastLine < 2.6) return;
    this.lastLine = this.clock;
    this.game.audio.say(key, { interrupt: force });
  }

  // ---- İsabet çözümleme ----
  resolveHits() {
    const pending = [];
    for (const att of this.fighters) {
      const hits = att.activeHits();
      if (!hits) continue;
      const def = this.fighters[1 - att.index];
      if (!def.canBeHit() || def.state === 'locked') continue;
      for (const [h, idx] of hits) {
        if (h.level === 'high' && def.isCrouching()) continue;
        if (Math.abs(def.z - att.z) > 0.45) continue;
        const r = att.limbSegment(h.limb, _a, _b);
        const spheres = def.hurtSpheres();
        let best = null, bestD = Infinity;
        for (const s of spheres) {
          const d = segDist(_a, _b, s.c, _p);
          if (d < s.r + r && d < bestD) { bestD = d; best = { zone: s.zone, point: _p.clone().lerp(s.c, 0.4) }; }
        }
        if (best) { pending.push({ att, def, h, idx, ...best }); break; }
      }
    }
    for (const p of pending) this.applyHit(p);
  }

  applyHit({ att, def, h, idx, zone, point }) {
    att.hitsDone.add(idx);
    att.hitConfirmed = true;
    const game = this.game;
    const bt = def.blockingType();
    const facingOk = def.facing === -att.facing;
    const canBlock = bt && facingOk && def.state !== 'dizzy' && ((bt === 'stand' && h.level !== 'low') || (bt === 'crouch' && h.level !== 'overhead'));
    const pan = THREE.MathUtils.clamp(point.x / 6, -1, 1);
    if (canBlock) {
      def.takeBlock(att, h, bt);
      const chip = (att.move && (att.move.special || att.move.super)) ? Math.round(h.dmg * 10 * 0.15) : 0;
      if (chip) def.health = Math.max(1, def.health - chip);
      att.meter = Math.min(100, att.meter + h.dmg * 0.5);
      def.meter = Math.min(100, def.meter + h.dmg * 0.3);
      if (Math.abs(def.x) >= this.stageHalf - 0.05) att.vx = -att.facing * (h.kb || 1.5);
      this.hitstop = 4;
      game.fx.burst('block', point, att.facing);
      game.audio.play('block', { pan });
      game.camDir.shake(0.03);
      game.hud.popup(def.index, 'BLOK', 'block');
      if (att.move && att.move.super) att.mf = att.move.total - 14;
      return;
    }
    const wasHurt = ['hitstun', 'airhit', 'locked', 'dizzy', 'knockdown'].includes(def.state);
    const firstStart = def.move && def.move.hits ? def.move.hits[0].f[0] : 0;
    const counter = def.state === 'attack' && def.move && def.mf < firstStart;
    att.combo = wasHurt ? att.combo + 1 : 1;
    att.comboTimer = 70;
    const scale = att.combo > 2 ? Math.max(0.4, 1 - 0.1 * (att.combo - 2)) : 1;
    let dmg = Math.round(h.dmg * 10 * (att.def.dmgMul || 1) * scale * (counter ? 1.2 : 1));
    if (this.cfg.training) def.lastHurt = this.clock;
    const hpBefore = def.health;
    def.takeHit(att, h, dmg, { zone, lock: !!h.lock });
    if (h.lock && !def.dead) { att.lockTarget = def; this.superCinematic(att, def); }
    att.stats.hits++; att.stats.dmg += dmg; att.stats.maxCombo = Math.max(att.stats.maxCombo, att.combo);
    const m0 = att.meter;
    att.meter = Math.min(100, att.meter + h.dmg * 1.1);
    def.meter = Math.min(100, def.meter + h.dmg * 0.55);
    if ((m0 < 50 && att.meter >= 50) || (m0 < 100 && att.meter >= 100)) game.audio.play('meter');
    this.lastHitClock = this.clock;
    // Efektler
    const heavy = !!h.heavy || dmg >= 110;
    this.hitstop = heavy ? 9 : 5;
    game.fx.burst(heavy ? 'heavy' : 'hit', point, att.facing);
    game.audio.play(dmg >= 120 ? 'hitL' : dmg >= 70 ? 'hitM' : 'hitS', { pan, pitch: zone === 'head' ? 1.15 : 1 });
    if (Math.random() < (heavy ? 0.9 : 0.4)) game.audio.play('hurt', { pitch: def.def.voicePitch || 1, pan });
    game.camDir.shake(heavy ? 0.14 : 0.05);
    if (heavy) { game.camDir.kick(0.5); game.engine.hitFlash(0.25, 0.006); game.arenaInfo.crowd && game.arenaInfo.crowd.cheer(0.5); }
    if (att.combo >= 2) game.hud.combo(att.index, att.combo);
    if (counter) { game.hud.popup(att.index, 'KARŞI SALDIRI!', 'counter'); this.line('counter'); }
    if (att.combo === 4) { this.line('perfectCombo', true); this.crowdChant('vur', 0.9); }
    if (heavy && this.hasCrowd() && Math.random() < 0.5) game.audio.crowdReact('ooh');
    else if (att.combo === 3 && !this.ai[def.index]) this.line('defend');
    else if (heavy && Math.random() < 0.35) this.line('goodHit');
    if (def.dead && hpBefore > 0) this.onKO(def, att, false);
    else if (def.stun >= 100 && def.state !== 'dizzy' && def.state !== 'airhit') { /* hitstun bitince sersemler */ }
  }

  scriptedHit(att, def, s) {
    if (def.state !== 'locked') return;
    const dmg = Math.round(s.dmg * 10 * (att.def.dmgMul || 1));
    const hpBefore = def.health;
    def.takeHit(att, { react: s.react, kb: s.kb, launch: s.launch, kd: s.kd, slam: s.slam, heavy: true, stun: 0, hs: 60 }, dmg, { lock: !s.final });
    att.stats.hits++; att.stats.dmg += dmg;
    att.combo++; att.comboTimer = 90;
    att.stats.maxCombo = Math.max(att.stats.maxCombo, att.combo);
    def.J.chest.getWorldPosition(_p);
    const game = this.game;
    this.hitstop = s.final ? 16 : 8;
    game.fx.burst(s.final ? 'superBurst' : 'heavy', _p, att.facing, att.def.color);
    game.audio.play(s.sfx || 'hitL', { pan: THREE.MathUtils.clamp(_p.x / 6, -1, 1) });
    game.audio.play('hurt', { pitch: def.def.voicePitch || 1 });
    game.camDir.shake(s.final ? 0.3 : 0.12);
    game.camDir.kick(s.final ? 1 : 0.4);
    game.engine.hitFlash(s.final ? 0.6 : 0.2, s.final ? 0.012 : 0.005);
    game.hud.combo(att.index, att.combo);
    if (s.final) {
      att.lockTarget = null;
      this.timeScale = 0.35;
      this.schedule(0.5, () => { if (this.phase !== 'ko') this.timeScale = 1; game.camDir.clearCinematic(); game.engine.setDesaturate(0); });
      game.arenaInfo.crowd && game.arenaInfo.crowd.cheer(1.5);
      game.audio.play('crowdCheer');
    }
    if (def.dead && hpBefore > 0) this.onKO(def, att, true);
  }

  superCinematic(att, def) {
    const game = this.game;
    game.camDir.cinematic({ type: 'super', target: att, other: def, duration: (att.move.total - att.mf) / 60 });
    game.hud.superBanner(att);
    game.audio.say(att.def.lines.super, { pitch: att.def.voicePitch, rate: 1.1 });
    game.engine.setDesaturate(0.25);
    this.timeScale = 0.85;
  }

  onFighterEvent(e, f, m) {
    const game = this.game;
    if (e === 'super') {
      game.audio.play('superCharge');
      game.engine.hitFlash(0.3, 0);
      game.camDir.kick(0.6);
      f.J.chest.getWorldPosition(_p);
      game.fx.burst('superBurst', _p, 1, f.def.color);
      game.hud.popup(f.index, moveName(f.def, m).toUpperCase(), 'super');
    } else if (e === 'special') {
      game.hud.popup(f.index, moveName(f.def, m).toUpperCase(), 'special');
    } else if (e === 'dizzy') {
      game.hud.popup(f.index, 'SERSEMLEDİ!', 'dizzy');
      this.line('dizzy', true);
    } else if (e === 'noMeter') {
      if (!this.ai[f.index]) game.hud.popup(f.index, 'GÜÇ YETERSİZ', 'nometer');
    }
  }

  sfx(name, f) {
    const pan = THREE.MathUtils.clamp(f.x / 6, -1, 1);
    if (name === 'grunt') this.game.audio.play('grunt', { pitch: f.def.voicePitch || 1, pan });
    else this.game.audio.play(name, { pan, vol: 0.7 });
  }

  onLanding(f, heavy) {
    f.J.hips.getWorldPosition(_p);
    this.game.fx.burst('dust', _p, 1, 0xc8b8a0);
    if (heavy) { this.game.camDir.shake(0.12); }
  }
  onWall(f) {
    this.game.audio.play('wall');
    this.game.camDir.shake(0.18);
    f.J.chest.getWorldPosition(_p);
    this.game.fx.burst('dust', _p, 1, 0xffffff);
  }

  pushApart() {
    const [a, b] = this.fighters;
    if (a.state === 'locked' || b.state === 'locked') return;
    if (Math.abs(a.z - b.z) > 0.4) return;
    const dx = b.x - a.x;
    // İtme mesafesi karakterlerin cüssesine göre (iri karakterler daha geniş)
    const minD = 0.3 * ((a.def.build || 1) + (b.def.build || 1)) + 0.04;
    const yOverlap = Math.abs(a.y - b.y) < 1.0;
    if (Math.abs(dx) < minD && yOverlap) {
      const push = (minD - Math.abs(dx)) / 2;
      const s = Math.sign(dx) || (a.facing > 0 ? 1 : -1);
      a.x -= s * push; b.x += s * push;
      const H = this.stageHalf;
      if (a.x < -H) { b.x += -H - a.x; a.x = -H; }
      if (a.x > H) { b.x -= a.x - H; a.x = H; }
      if (b.x < -H) { a.x += -H - b.x; b.x = -H; }
      if (b.x > H) { a.x -= b.x - H; b.x = H; }
    }
  }

  // ---- Raunt sonu ----
  onKO(loser, winner, finisher) {
    if (this.phase !== 'fight') return;
    if (this.cfg.training) { loser.health = 1; return; }
    this.phase = 'ko'; this.phaseT = 0; this.fighting = false;
    this.timeScale = 0.25;
    this.koInfo = { loser, winner, finisher };
    const game = this.game;
    game.audio.play('ko');
    game.audio.play('crowdCheer');
    if (this.hasCrowd()) game.audio.crowdReact('cheer');
    game.arenaInfo.crowd && game.arenaInfo.crowd.cheer(1.5);
    game.engine.hitFlash(0.7, 0.015);
    game.camDir.shake(0.3);
    loser.J.chest.getWorldPosition(_p);
    game.fx.burst('ko', _p, winner.facing);
    game.camDir.cinematic({ type: 'ko', target: loser, duration: 2.2 });
    game.hud.announce(finisher ? 'BİTİRİCİ!' : 'NAKAVT!', '', 'ko');
    game.audio.say(finisher ? 'finisher' : 'ko', { interrupt: true });
    const perfect = winner.health >= winner.maxHealth;
    this.schedule(2.0, () => { this.timeScale = 1; this.endRound(winner, loser, perfect); });
  }

  timeUp() {
    if (this.phase !== 'fight') return;
    this.phase = 'ko'; this.fighting = false; this.phaseT = 0;
    const [a, b] = this.fighters;
    this.game.hud.announce('SÜRE DOLDU!', '', 'ko');
    this.game.audio.say('timeUp', { interrupt: true });
    this.game.audio.play('bell');
    if (a.health === b.health) {
      this.schedule(1.8, () => { this.game.hud.announce('BERABERE', ''); this.game.audio.say('draw'); });
      this.schedule(3.4, () => {
        if (this.round >= this.cfg.rounds * 2) this.endRound(a, b, false); else this.startRound();
      });
      return;
    }
    const w = a.health > b.health ? a : b, l = w === a ? b : a;
    this.schedule(1.8, () => this.endRound(w, l, false, true));
  }

  endRound(winner, loser, perfect, byTime = false) {
    winner.wins++;
    this.phase = 'roundEnd'; this.phaseT = 0;
    const game = this.game;
    game.engine.setDesaturate(0);
    if (!loser.dead) loser.setState('lose', 12);
    winner.winPose = ['victoryArms', 'flex', 'fistPump'][Math.floor(Math.random() * 3)];
    winner.setState('win', 14);
    winner.move = null;
    game.camDir.cinematic({ type: 'win', target: winner, duration: 99 });
    game.hud.update(this, true);
    if (perfect) { game.hud.announce('KUSURSUZ!', winner.def.name + ' kazandı', 'win'); game.audio.say('perfect'); }
    else game.hud.announce(winner.def.name, 'RAUNDU KAZANDI', 'win');
    const matchOver = winner.wins >= this.need;
    if (matchOver) {
      this.schedule(1.6, () => {
        this.crowdChant('sampiyon', 1);
        game.audio.say('winner', { interrupt: true });
        game.hud.announce('KAZANAN BELLİ OLDU!', winner.def.name, 'win');
      });
      this.schedule(3.6, () => {
        game.audio.say(winner.def.lines.win, { pitch: winner.def.voicePitch });
      });
      this.schedule(5.0, () => this.finish(winner, loser));
    } else {
      this.schedule(3.2, () => this.startRound());
    }
  }

  finish(winner, loser) {
    this.phase = 'over';
    const result = {
      winner, loser, winnerIndex: winner.index,
      stats: this.fighters.map(f => ({ ...f.stats, wins: f.wins, health: f.health })),
      time: this.totalTime, round: this.round,
      p1Health: this.fighters[0].health,
    };
    this.cfg.onEnd && this.cfg.onEnd(result);
  }

  dispose() {
    this.fighters.forEach(f => { this.game.scene.remove(f.root); f.dispose(); });
    this.game.fx.clear();
    this.game.camDir.clearCinematic();
    this.game.engine.setDesaturate(0);
    this.game.input.clearAll();
  }
}
