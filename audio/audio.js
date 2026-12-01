// Ses motoru: Web Audio ile gerçek zamanlı sentezlenen efektler, prosedürel müzik,
// Türkçe anons (kayıtlı ses dosyası varsa onu, yoksa cihazın Türkçe konuşma sentezini kullanır)
import { Settings } from '../core/settings.js';

export const LINES = {
  ready: 'Hazır mısın?',
  fight: 'Dövüş başlasın!',
  attack: 'Saldır!',
  goodHit: 'Güzel vuruş!',
  perfectCombo: 'Mükemmel kombinasyon!',
  defend: 'Savun!',
  finalBlow: 'Son darbe!',
  winner: 'Kazanan belli oldu!',
  rematch: 'Rövanş istiyor musun?',
  notOver: 'Bu dövüş burada bitmedi!',
  round1: 'Birinci raunt!', round2: 'İkinci raunt!', round3: 'Üçüncü raunt!', round4: 'Dördüncü raunt!', finalRound: 'Son raunt!',
  ko: 'Nakavt!', timeUp: 'Süre doldu!', draw: 'Berabere!', finisher: 'Bitirici hareket!', dizzy: 'Sersemledi!', counter: 'Karşı saldırı!',
  perfect: 'Kusursuz zafer!', newRecord: 'Yeni rekor!', training: 'Antrenman başlasın!', nextOpponent: 'Sıradaki rakip!',
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.voiceFiles = {};
    this.trVoice = null;
    this.musicMode = null;
    this.ambience = null;
    this.speechQueue = [];
    this.loadVoices();
    if (window.speechSynthesis) speechSynthesis.onvoiceschanged = () => this.loadVoices();
    Settings.onChange(() => this.applyVolumes());
    // Kayıtlı Türkçe seslendirme dosyaları (audio/voice/manifest.json)
    fetch('audio/voice/manifest.json').then(r => r.ok ? r.json() : {}).then(m => { this.voiceManifest = m || {}; }).catch(() => { this.voiceManifest = {}; });
  }

  loadVoices() {
    if (!window.speechSynthesis) return;
    const vs = speechSynthesis.getVoices();
    const tr = vs.filter(v => /^tr/i.test(v.lang));
    // Daha doğal sesleri tercih et
    this.trVoice = tr.find(v => /natural|neural|premium|enhanced|yelda|emel|ahmet/i.test(v.name)) || tr[0] || null;
    this.trVoices = tr;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const c = this.ctx;
    this.master = c.createGain();
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -14; this.comp.ratio.value = 4; this.comp.attack.value = 0.003; this.comp.release.value = 0.2;
    this.master.connect(this.comp); this.comp.connect(c.destination);
    this.musicBus = c.createGain(); this.musicBus.connect(this.master);
    this.sfxBus = c.createGain(); this.sfxBus.connect(this.master);
    this.voiceBus = c.createGain(); this.voiceBus.connect(this.master);
    // Arena yankısı (konvolüsyon)
    this.reverb = c.createConvolver();
    this.reverb.buffer = this.makeImpulse(1.6, 2.5);
    this.reverbSend = c.createGain(); this.reverbSend.gain.value = 0.18;
    this.reverbSend.connect(this.reverb); this.reverb.connect(this.sfxBus);
    this.noiseBuf = this.makeNoise(2);
    this.applyVolumes();
    this.ready = true;
    // iOS: boş bir konuşma ile sentezi uyandır
    if (window.speechSynthesis) { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) {} }
    if (this.pendingMusic) { const m = this.pendingMusic; this.pendingMusic = null; this.music(m.mode, m.variant); }
  }

  applyVolumes() {
    if (!this.ctx) return;
    const s = Settings.all();
    this.master.gain.value = s.masterVol;
    this.musicBus.gain.value = s.musicVol * 0.6;
    this.sfxBus.gain.value = s.sfxVol;
    this.voiceBus.gain.value = s.voiceVol;
  }

  makeNoise(sec) {
    const c = this.ctx, b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  makeImpulse(sec, decay) {
    const c = this.ctx, len = c.sampleRate * sec, b = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
    return b;
  }
  setReverb(amount) { if (this.reverbSend) this.reverbSend.gain.value = amount; }

  // ---- Yapı taşları ----
  noise(t, dur, { type = 'bandpass', f = 1000, q = 1, f2 = null, gain = 0.5, attack = 0.002, pan = 0, send = 0.2 } = {}) {
    const c = this.ctx;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = c.createStereoPanner ? c.createStereoPanner() : null;
    src.connect(fl); fl.connect(g);
    if (p) { p.pan.value = pan; g.connect(p); p.connect(this.sfxBus); } else g.connect(this.sfxBus);
    if (send) { const s = c.createGain(); s.gain.value = send; g.connect(s); s.connect(this.reverbSend); }
    src.start(t, Math.random() * 1.5, dur + 0.05);
  }
  tone(t, dur, { type = 'sine', f = 100, f2 = null, gain = 0.5, attack = 0.002, pan = 0, bus = null, send = 0.1 } = {}) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    const p = c.createStereoPanner ? c.createStereoPanner() : null;
    if (p) { p.pan.value = pan; g.connect(p); p.connect(bus || this.sfxBus); } else g.connect(bus || this.sfxBus);
    if (send) { const s = c.createGain(); s.gain.value = send; g.connect(s); s.connect(this.reverbSend); }
    o.start(t); o.stop(t + dur + 0.05);
  }

  // ---- Efektler ----
  play(name, opts = {}) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + 0.005, pan = opts.pan || 0, P = opts.pitch || 1;
    switch (name) {
      case 'hitS': // hafif darbe: tok et sesi
        this.tone(t, 0.09, { f: 160 * P, f2: 60, gain: 0.7, pan });
        this.noise(t, 0.07, { f: 2200, q: 0.8, gain: 0.45, pan });
        this.noise(t, 0.03, { type: 'highpass', f: 5000, gain: 0.25, pan });
        break;
      case 'hitM':
        this.tone(t, 0.14, { f: 130 * P, f2: 45, gain: 0.85, pan });
        this.noise(t, 0.12, { f: 1500, q: 0.7, gain: 0.6, pan, send: 0.3 });
        this.noise(t, 0.04, { type: 'highpass', f: 4000, gain: 0.35, pan });
        break;
      case 'hitL':
        this.tone(t, 0.22, { f: 110 * P, f2: 35, gain: 1.0, pan });
        this.tone(t, 0.1, { type: 'triangle', f: 320, f2: 90, gain: 0.35, pan });
        this.noise(t, 0.18, { f: 1100, q: 0.6, gain: 0.75, pan, send: 0.4 });
        this.noise(t + 0.01, 0.06, { type: 'highpass', f: 3500, gain: 0.45, pan });
        break;
      case 'hitXL':
        this.tone(t, 0.5, { f: 90, f2: 28, gain: 1.0, pan });
        this.tone(t, 0.25, { type: 'square', f: 180, f2: 40, gain: 0.25, pan });
        this.noise(t, 0.45, { f: 800, f2: 200, q: 0.5, gain: 0.9, pan, send: 0.6 });
        this.noise(t, 0.08, { type: 'highpass', f: 3000, gain: 0.6, pan });
        break;
      case 'block':
        this.tone(t, 0.06, { type: 'triangle', f: 520, f2: 300, gain: 0.35, pan });
        this.noise(t, 0.08, { f: 3200, q: 2, gain: 0.45, pan });
        this.tone(t, 0.12, { f: 140, f2: 80, gain: 0.4, pan });
        break;
      case 'whooshS': this.noise(t, 0.12, { f: 900, f2: 2600, q: 1.5, gain: 0.22, attack: 0.03, pan, send: 0 }); break;
      case 'whooshM': this.noise(t, 0.18, { f: 600, f2: 2200, q: 1.2, gain: 0.3, attack: 0.04, pan, send: 0.05 }); break;
      case 'whooshL': this.noise(t, 0.28, { f: 400, f2: 1800, q: 1.0, gain: 0.38, attack: 0.06, pan, send: 0.1 }); break;
      case 'step': this.noise(t, 0.05, { type: 'lowpass', f: 600, gain: 0.18 * (opts.vol || 1), pan, send: 0.05 }); this.tone(t, 0.04, { f: 90, f2: 60, gain: 0.12, pan, send: 0 }); break;
      case 'jump': this.noise(t, 0.08, { type: 'lowpass', f: 900, gain: 0.2, pan }); break;
      case 'land': this.noise(t, 0.1, { type: 'lowpass', f: 500, gain: 0.35, pan }); this.tone(t, 0.08, { f: 80, f2: 50, gain: 0.3, pan }); break;
      case 'bodyfall':
        this.tone(t, 0.3, { f: 70, f2: 30, gain: 0.9, pan });
        this.noise(t, 0.25, { type: 'lowpass', f: 700, gain: 0.6, pan, send: 0.4 });
        break;
      case 'getup': this.noise(t, 0.2, { type: 'lowpass', f: 900, gain: 0.15, attack: 0.05, pan }); break;
      case 'wall': this.tone(t, 0.3, { f: 60, f2: 30, gain: 0.8, pan }); this.noise(t, 0.3, { f: 400, gain: 0.6, pan, send: 0.5 }); break;
      case 'charge':
        this.tone(t, 0.35, { type: 'sawtooth', f: 120, f2: 480, gain: 0.12, attack: 0.05, pan });
        this.noise(t, 0.35, { f: 600, f2: 3000, q: 4, gain: 0.15, attack: 0.1, pan });
        break;
      case 'superCharge':
        this.tone(t, 0.8, { type: 'sawtooth', f: 80, f2: 640, gain: 0.18, attack: 0.1, pan, send: 0.4 });
        this.tone(t, 0.8, { type: 'square', f: 81, f2: 645, gain: 0.08, attack: 0.1, pan });
        this.noise(t, 0.9, { f: 300, f2: 5000, q: 6, gain: 0.25, attack: 0.2, pan, send: 0.4 });
        break;
      case 'ko':
        this.tone(t, 1.6, { f: 70, f2: 25, gain: 1.0 });
        this.noise(t, 1.4, { f: 500, f2: 80, q: 0.4, gain: 0.8, send: 1.0 });
        break;
      case 'dizzy':
        for (let i = 0; i < 3; i++) this.tone(t + i * 0.09, 0.08, { type: 'sine', f: 1800 + i * 300, f2: 1400, gain: 0.08, pan });
        break;
      case 'meter': this.tone(t, 0.25, { type: 'triangle', f: 660, f2: 1320, gain: 0.15, attack: 0.02 }); break;
      case 'uiMove': this.tone(t, 0.05, { type: 'triangle', f: 900, gain: 0.08, send: 0 }); break;
      case 'uiOk': this.tone(t, 0.08, { type: 'triangle', f: 700, f2: 1100, gain: 0.12, send: 0 }); this.tone(t + 0.05, 0.1, { type: 'triangle', f: 1100, gain: 0.08, send: 0 }); break;
      case 'uiBack': this.tone(t, 0.08, { type: 'triangle', f: 600, f2: 400, gain: 0.1, send: 0 }); break;
      case 'bell':
        for (const [f, g] of [[880, 0.35], [1320, 0.2], [2210, 0.1]]) this.tone(t, 1.2, { f, gain: g, send: 0.5 });
        break;
      case 'crowdCheer': this.noise(t, 1.8, { f: 1200, q: 0.5, gain: 0.35, attack: 0.25, send: 0.6 }); break;
      case 'grunt': this.vocal(t, opts.pitch || 1, 0.18, 'hah', pan); break;
      case 'hurt': this.vocal(t, (opts.pitch || 1) * 1.1, 0.22, 'ugh', pan); break;
      case 'breath': this.noise(t, 0.45, { f: 1400, q: 0.8, gain: 0.05 * (opts.vol || 1), attack: 0.15, pan, send: 0 }); break;
      default: break;
    }
  }

  // Basit formant sentezi ile efor / acı sesleri
  vocal(t, pitch, dur, kind, pan) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = 'sawtooth';
    const base = 115 * pitch;
    o.frequency.setValueAtTime(base * 1.15, t); o.frequency.exponentialRampToValueAtTime(base * 0.8, t + dur);
    const n = c.createBufferSource(); n.buffer = this.noiseBuf;
    const ng = c.createGain(); ng.gain.value = 0.35;
    const formants = kind === 'ugh' ? [[600, 8], [1000, 9], [2400, 10]] : [[750, 7], [1250, 8], [2600, 10]];
    const out = c.createGain();
    out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.5, t + 0.015); out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const [f, q] of formants) {
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * (0.95 + Math.random() * 0.1) * Math.sqrt(pitch); bp.Q.value = q;
      o.connect(bp); n.connect(bp); bp.connect(out);
    }
    n.connect(ng);
    const p = c.createStereoPanner ? c.createStereoPanner() : null;
    if (p) { p.pan.value = pan || 0; out.connect(p); p.connect(this.voiceBus); } else out.connect(this.voiceBus);
    o.start(t); o.stop(t + dur + 0.05); n.start(t, Math.random(), dur + 0.05);
  }


  // ---- Türkçe tezahürat (kalabalık koro sentezi) ----
  // Her hece: ünsüz (gürültü patlaması) + ünlü (formant filtreli çok sesli koro) + kapanış ünsüzü.
  static VOWELS = {
    a: [760, 1180, 2500], e: [520, 1800, 2500], i: [300, 2200, 2950], ı: [360, 1500, 2500],
    o: [560, 880, 2450], ö: [440, 1550, 2350], u: [330, 900, 2300], ü: [300, 1650, 2250],
  };
  static CHANTS = {
    vur:      { bpm: 150, parts: [['vur', 2], ['vur', 2], ['vur', 4]], repeat: 2 },
    hadi:     { bpm: 160, parts: [['ha', 1], ['di', 2], ['ha', 1], ['di', 4]], repeat: 2 },
    sampiyon: { bpm: 150, parts: [['şam', 1.5], ['pi', 1], ['yon', 3.5]], repeat: 2 },
    yuru:     { bpm: 140, parts: [['yü', 1], ['rü', 3], ['yü', 1], ['rü', 3]], repeat: 1 },
    bitir:    { bpm: 150, parts: [['bi', 1], ['tir', 3], ['bi', 1], ['tir', 3]], repeat: 1 },
    ole:      { bpm: 120, parts: [['o', 2], ['le', 2], ['o', 1], ['le', 1], ['o', 1], ['le', 3]], repeat: 1 },
  };

  crowdVoices() { return Math.round(14 + (Settings.get('sfxVol') > 0 ? 10 : 0) * (navigator.hardwareConcurrency > 4 ? 1 : 0.4)); }

  syllable(t, syl, dur, gain = 1) {
    const c = this.ctx, V = AudioEngine.VOWELS;
    const vowelIdx = [...syl].findIndex(ch => V[ch]);
    if (vowelIdx < 0) return;
    const onset = syl.slice(0, vowelIdx), vowel = syl[vowelIdx], coda = syl.slice(vowelIdx + 1);
    const out = c.createGain(); out.gain.value = 0.9 * gain;
    out.connect(this.sfxBus);
    const send = c.createGain(); send.gain.value = 0.9; out.connect(send); send.connect(this.reverbSend);
    // Başlangıç ünsüzü
    const cons = (ch, at, len) => {
      if ('şs'.includes(ch)) this.noiseTo(out, at, len, ch === 'ş' ? 2800 : 6000, 2, 0.5);
      else if ('ptkç'.includes(ch)) this.noiseTo(out, at, 0.025, 2200, 0.8, 0.6);
      else if ('bdg'.includes(ch)) this.noiseTo(out, at, 0.02, 600, 0.8, 0.5);
      else if (ch === 'h') this.noiseTo(out, at, len, 1400, 0.6, 0.35);
      else if (ch === 'v' || ch === 'f') this.noiseTo(out, at, len, 4000, 0.8, 0.2);
    };
    const onLen = onset ? 0.06 : 0;
    for (const ch of onset) cons(ch, t, onLen);
    // Ünlü korosu
    const n = this.crowdVoices();
    const F = V[vowel];
    const vStart = t + onLen * 0.7, vEnd = t + dur * (coda ? 0.78 : 0.95);
    const filters = F.map((f, i) => { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 6 + i * 2; b.connect(out); return b; });
    const fg = [1, 0.55, 0.25];
    for (let k = 0; k < n; k++) {
      const o = c.createOscillator(); o.type = 'sawtooth';
      const f0 = (k % 4 === 0 ? 210 : 120) * (0.85 + Math.random() * 0.35); // karışık kadın/erkek sesleri
      const jit = Math.random() * 0.05;
      o.frequency.setValueAtTime(f0 * 1.05, vStart + jit);
      o.frequency.linearRampToValueAtTime(f0, vEnd);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, vStart + jit);
      g.gain.exponentialRampToValueAtTime(0.16 / Math.sqrt(n), vStart + jit + 0.04);
      g.gain.setValueAtTime(0.16 / Math.sqrt(n), vEnd - 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, vEnd + 0.06);
      o.connect(g);
      filters.forEach((b, i) => { const gg = c.createGain(); gg.gain.value = fg[i]; g.connect(gg); gg.connect(b); });
      o.start(vStart + jit); o.stop(vEnd + 0.1);
    }
    // Kapanış ünsüzü
    for (const ch of coda) {
      if (ch === 'r') { for (let i = 0; i < 3; i++) this.noiseTo(out, vEnd + i * 0.025, 0.015, 1200, 1, 0.25); }
      else if (ch === 'm' || ch === 'n') this.humTo(out, vEnd - 0.02, 0.12, ch === 'm' ? 250 : 300);
      else cons(ch, vEnd, 0.05);
    }
  }
  noiseTo(dest, t, dur, f, q, gain) {
    const c = this.ctx;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf;
    const fl = c.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.02);
    src.connect(fl); fl.connect(g); g.connect(dest);
    src.start(t, Math.random(), dur + 0.05);
  }
  humTo(dest, t, dur, f) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = 125;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = f;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp); lp.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  claps(t, pattern = [0, 1, 2, 2.5, 3], beat = 0.38, count = 18) {
    const c = this.ctx;
    for (const p of pattern) for (let k = 0; k < count; k++) {
      const at = t + p * beat + (Math.random() - 0.5) * 0.035;
      this.noise(at, 0.05, { f: 1400 + Math.random() * 1400, q: 1.2, gain: 0.07, send: 0.5 });
    }
  }

  chant(name, opts = {}) {
    if (!this.ready || this.chanting) return;
    const C = AudioEngine.CHANTS[name];
    if (!C) return;
    const beat = 60 / C.bpm;
    let t = this.ctx.currentTime + 0.05;
    this.chanting = true;
    const vol = opts.vol || 1;
    for (let r = 0; r < (opts.repeat || C.repeat); r++) {
      for (const [syl, len] of C.parts) {
        this.syllable(t, syl, len * beat * 0.92, vol);
        // her vuruşta alkış
        this.noise(t, 0.05, { f: 1800, q: 1, gain: 0.12 * vol, send: 0.5 });
        t += len * beat;
      }
      t += beat;
    }
    setTimeout(() => { this.chanting = false; }, (t - this.ctx.currentTime) * 1000);
  }

  // Kalabalık tepkileri: büyük darbede "Ooo!", nakavtta coşku
  crowdReact(kind) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + 0.02;
    if (kind === 'ooh') {
      const out = this.ctx.createGain(); out.gain.value = 0.8; out.connect(this.sfxBus);
      const s = this.ctx.createGain(); s.gain.value = 1; out.connect(s); s.connect(this.reverbSend);
      const n = 16, F = AudioEngine.VOWELS.o;
      const filters = F.map((f, i) => { const b = this.ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 5; b.connect(out); return b; });
      for (let k = 0; k < n; k++) {
        const o = this.ctx.createOscillator(); o.type = 'sawtooth';
        const f0 = (k % 3 === 0 ? 230 : 130) * (0.85 + Math.random() * 0.3);
        o.frequency.setValueAtTime(f0 * 1.25, t); o.frequency.exponentialRampToValueAtTime(f0 * 0.8, t + 0.9);
        const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.12 + Math.random() * 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.0);
        o.connect(g); filters.forEach(b => g.connect(b)); o.start(t); o.stop(t + 1.1);
      }
    } else if (kind === 'cheer') {
      this.noise(t, 2.4, { f: 1100, q: 0.4, gain: 0.45, attack: 0.15, send: 0.8 });
      this.syllable(t + 0.05, 'e', 1.0, 0.8);
      this.claps(t + 0.4, [0, 0.5, 1, 1.5, 2, 2.5], 0.3, 22);
    }
  }

  // ---- Türkçe anons ----
  say(key, opts = {}) {
    if (!Settings.get('voiceEnabled')) return;
    const text = LINES[key] || key;
    // 1) Kayıtlı ses dosyası varsa
    const file = this.voiceManifest && this.voiceManifest[key];
    if (file && this.ready) {
      this.playFile('audio/voice/' + file, opts.vol || 1);
      return;
    }
    // 2) Cihazın Türkçe konuşma sentezi
    if (!window.speechSynthesis) return;
    try {
      if (opts.interrupt !== false) speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'tr-TR';
      if (this.trVoice) u.voice = this.trVoice;
      u.rate = opts.rate || 1.02;
      u.pitch = opts.pitch || 0.85;
      u.volume = Math.min(1, Settings.get('voiceVol') * Settings.get('masterVol') * 1.1);
      speechSynthesis.speak(u);
    } catch (e) { /* bazı tarayıcılar desteklemez */ }
  }
  hasTurkishVoice() { return !!this.trVoice; }

  async playFile(url, vol = 1) {
    try {
      this.voiceFiles[url] = this.voiceFiles[url] || await fetch(url).then(r => r.arrayBuffer()).then(b => this.ctx.decodeAudioData(b));
      const s = this.ctx.createBufferSource(); s.buffer = this.voiceFiles[url];
      const g = this.ctx.createGain(); g.gain.value = vol;
      s.connect(g); g.connect(this.voiceBus); s.start();
    } catch (e) { console.warn('Ses dosyası çalınamadı', url, e); }
  }

  // ---- Ambiyans ----
  startAmbience(kind) {
    this.stopAmbience();
    if (!this.ready || !kind) return;
    const c = this.ctx;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = c.createBiquadFilter();
    const g = c.createGain(); g.gain.value = 0;
    const lfo = c.createOscillator(); const lg = c.createGain();
    const cfg = {
      crowd: { type: 'bandpass', f: 900, q: 0.6, g: 0.09, lfo: 0.13, lfoAmt: 0.04 },
      city: { type: 'lowpass', f: 420, q: 0.3, g: 0.1, lfo: 0.05, lfoAmt: 0.03 },
      gym: { type: 'lowpass', f: 300, q: 0.4, g: 0.05, lfo: 0.2, lfoAmt: 0.01 },
      club: { type: 'bandpass', f: 600, q: 0.8, g: 0.08, lfo: 0.3, lfoAmt: 0.04 },
      wind: { type: 'bandpass', f: 500, q: 0.5, g: 0.08, lfo: 0.08, lfoAmt: 0.06 },
      void: { type: 'lowpass', f: 200, q: 2, g: 0.09, lfo: 0.06, lfoAmt: 0.05 },
    }[kind] || { type: 'lowpass', f: 400, q: 0.5, g: 0.05, lfo: 0.1, lfoAmt: 0.02 };
    f.type = cfg.type; f.frequency.value = cfg.f; f.Q.value = cfg.q;
    lfo.frequency.value = cfg.lfo; lg.gain.value = cfg.lfoAmt;
    lfo.connect(lg); lg.connect(g.gain);
    src.connect(f); f.connect(g); g.connect(this.sfxBus);
    g.gain.linearRampToValueAtTime(cfg.g, c.currentTime + 2);
    src.start(); lfo.start();
    this.ambience = { src, lfo, g };
  }
  stopAmbience() {
    if (!this.ambience) return;
    const { src, lfo, g } = this.ambience;
    try { g.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.5); src.stop(this.ctx.currentTime + 0.6); lfo.stop(this.ctx.currentTime + 0.6); } catch (e) {}
    this.ambience = null;
  }

  // ---- Prosedürel müzik (adım dizici) ----
  music(mode, variant = 0) {
    if (!this.ready) { this.pendingMusic = { mode, variant }; return; }
    if (this.musicMode === mode && this.musicVariant === variant) return;
    this.stopMusic();
    this.musicMode = mode; this.musicVariant = variant;
    if (!mode) return;
    const c = this.ctx;
    const songs = {
      menu: { bpm: 92, root: 45, scale: [0, 3, 5, 7, 10], drums: 'soft' },
      fight: { bpm: 140, root: 40 + (variant % 5), scale: [0, 3, 5, 7, 8, 10], drums: 'hard' },
      win: { bpm: 110, root: 48, scale: [0, 4, 7, 9, 11], drums: 'soft' },
      lose: { bpm: 70, root: 43, scale: [0, 3, 5, 7, 8], drums: 'none' },
    };
    const s = songs[mode] || songs.menu;
    this.song = s;
    this.step = 0;
    this.nextTime = c.currentTime + 0.1;
    this.musicGain = c.createGain(); this.musicGain.gain.value = 0;
    this.musicGain.connect(this.musicBus);
    this.musicGain.gain.linearRampToValueAtTime(1, c.currentTime + 1.5);
    this.musicTimer = setInterval(() => this.schedule(), 50);
    // Bas ve akor ilerlemesi
    const prog = mode === 'fight' ? [0, 0, 8, 10, 0, 0, 5, 7] : [0, 5, 3, 7];
    this.prog = prog;
  }
  stopMusic() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = null;
    if (this.musicGain) { const g = this.musicGain; g.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.6); setTimeout(() => g.disconnect(), 800); }
    this.musicMode = null;
  }
  schedule() {
    const c = this.ctx, s = this.song;
    const spb = 60 / s.bpm / 4; // 16'lık nota
    while (this.nextTime < c.currentTime + 0.2) {
      const st = this.step, t = this.nextTime;
      const bar = Math.floor(st / 16), pos = st % 16;
      const chordRoot = s.root + this.prog[bar % this.prog.length];
      const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
      const out = this.musicGain;
      const env = (o, g, a, d, peak) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(out); };
      if (s.drums === 'hard') {
        if (pos % 4 === 0 || pos === 10) { const o = c.createOscillator(); const g = c.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12); env(o, g, 0.002, 0.25, 0.9); o.start(t); o.stop(t + 0.3); }
        if (pos === 4 || pos === 12) this.musicNoise(t, 0.16, 1800, 0.35, 'bandpass');
        if (pos % 2 === 1 || pos % 4 === 2) this.musicNoise(t, 0.04, 8000, pos % 4 === 2 ? 0.12 : 0.06, 'highpass');
      } else if (s.drums === 'soft') {
        if (pos === 0 || pos === 10) { const o = c.createOscillator(); const g = c.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15); env(o, g, 0.003, 0.3, 0.5); o.start(t); o.stop(t + 0.35); }
        if (pos === 8) this.musicNoise(t, 0.12, 2500, 0.12, 'bandpass');
        if (pos % 2 === 0) this.musicNoise(t, 0.03, 9000, 0.04, 'highpass');
      }
      // Bas
      const bassPat = s.drums === 'hard' ? [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0] : [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0];
      if (bassPat[pos]) {
        const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(chordRoot - 12 + (pos === 11 ? 12 : 0));
        const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(140, t + 0.2);
        const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + spb * 2.5);
        o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + spb * 3);
      }
      // Pad akorları (her ölçü başında)
      if (pos === 0) {
        for (const iv of [0, s.scale[1] || 3, 7, 12]) {
          const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = mtof(chordRoot + 12 + iv); o.detune.value = (Math.random() - 0.5) * 12;
          const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.045, t + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + spb * 16);
          o.connect(g); g.connect(out); o.start(t); o.stop(t + spb * 16 + 0.1);
        }
      }
      // Melodi / arpej
      if (s.drums === 'hard' ? (pos % 2 === 0 && Math.random() < 0.55) : (pos % 4 === 2 && Math.random() < 0.5)) {
        const note = chordRoot + 24 + s.scale[Math.floor(Math.random() * s.scale.length)];
        const o = c.createOscillator(); o.type = s.drums === 'hard' ? 'square' : 'sine'; o.frequency.value = mtof(note);
        const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2200;
        const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(s.drums === 'hard' ? 0.035 : 0.05, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + spb * 1.8);
        o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + spb * 2);
      }
      this.step++;
      this.nextTime += spb;
    }
  }
  musicNoise(t, dur, f, gain, type) {
    const c = this.ctx;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f;
    const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(fl); fl.connect(g); g.connect(this.musicGain);
    src.start(t, Math.random(), dur + 0.02);
  }
}
