// FIGHT BAMBAM — ana oyun döngüsü ve sistemlerin bağlanması
import * as THREE from 'three';
import { Engine } from './core/engine.js';
import { Settings, Save, isMobile } from './core/settings.js';
import { CameraDirector } from './core/camera.js';
import { FX } from './fx/particles.js';
import { AudioEngine } from './audio/audio.js';
import { InputManager } from './controls/input.js';
import { TouchControls } from './mobile/touch.js';
import { HUD } from './ui/hud.js';
import { UI } from './ui/ui.js';
import { ModeManager } from './modes/modes.js';
import { Match } from './modes/match.js';
import { buildArena } from './arenas/arenas.js';
import { Fighter } from './characters/fighter.js';
import { ROSTER, getCharacter, saveCustom } from './characters/roster.js';
import { buildFaceFromPhoto, placeholderFace, loadImage, composeFace } from './characters/face.js';

class Game {
  constructor() {
    document.body.classList.add(isMobile ? 'is-mobile' : 'is-desktop');
    this.updateOrientation();
    window.addEventListener('resize', () => this.updateOrientation());
    document.documentElement.style.setProperty('--ctl-scale', Settings.get('controlScale'));

    this.engine = new Engine(document.getElementById('stage'));
    this.scene = this.engine.scene;
    this.camDir = new CameraDirector(this.engine.camera);
    this.fx = new FX(this.scene);
    this.fx.setQuality(this.engine.preset);
    this.applyTrails();
    this.audio = new AudioEngine();
    this.input = new InputManager();
    this.touch = isMobile ? new TouchControls(document.getElementById('touch'), this.input) : null;
    this.hud = new HUD(document.getElementById('hud'), this);
    this.ui = new UI(document.getElementById('screens'), this);
    this.modes = new ModeManager(this);
    this.faces = {};
    this.match = null;
    this.menuFighters = [];
    this.arenaInfo = null;
    this.time = 0;
    this.last = performance.now();

    this.engine.onQualityChange = p => {
      if (!this.fx) return;
      this.fx.setQuality(p); this.applyTrails();
      if (this.arenaInfo) this.loadArena(this.arenaInfo.id, true);
    };
    this.engine.onAutoDowngrade = label => this.ui.toast(`Performans için grafik kalitesi "${label}" seviyesine düşürüldü`);
    Settings.onChange(k => { if (k === 'motionBlur') this.applyTrails(); });

    // Ses kilidini ilk dokunuşta aç (iOS)
    const unlock = () => this.audio.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.match && !this.match.paused) this.pause(); });
    // iOS çift dokunma yakınlaştırma / kaydırmayı engelle
    document.addEventListener('gesturestart', e => e.preventDefault());
    document.addEventListener('touchmove', e => { if (!e.target.closest('.screen')) e.preventDefault(); }, { passive: false });
  }

  applyTrails() { this.fx.trailsOn = this.engine.preset.trails && Settings.get('motionBlur'); }

  updateOrientation() {
    const portrait = window.innerHeight > window.innerWidth;
    document.body.classList.toggle('portrait', portrait);
    document.body.classList.toggle('landscape', !portrait);
  }

  async boot() {
    const bar = document.querySelector('#loading .load-bar div');
    const txt = document.querySelector('#loading .load-text');
    const step = (p, t) => { bar.style.width = p + '%'; txt.textContent = t; };
    step(15, 'Yüzler hazırlanıyor…');
    await this.loadFaces();
    step(55, 'Arena kuruluyor…');
    await new Promise(r => setTimeout(r, 30));
    this.loadArena(Settings.get('arena') || 'cinematic');
    step(80, 'Karakterler oluşturuluyor…');
    await new Promise(r => setTimeout(r, 30));
    this.showMenuScene();
    step(100, 'Hazır');
    this.camDir.snap();
    requestAnimationFrame(t => this.loop(t));
    setTimeout(() => {
      document.getElementById('loading').classList.remove('visible');
      this.ui.title();
    }, 250);
  }

  // ---- Yüzler ----
  photoData(id) { return Save.get('photo.' + id, null) || (this.repoFaces && this.repoFaces[id]) || null; }
  hasPhoto(id) { return !!(this.faces[id] && this.faces[id].fromPhoto); }

  async loadFaces() {
    try {
      const r = await fetch('assets/faces/faces.json', { cache: 'no-cache' });
      if (r.ok) {
        const j = await r.json();
        this.repoFaces = {};
        for (const id in j) if (j[id] && j[id].file) this.repoFaces[id] = { img: 'assets/faces/' + j[id].file, crop: j[id].crop, defaults: j[id] };
      }
    } catch (e) { /* depoda henüz fotoğraf yok */ }
    for (const c of ROSTER) await this.buildFace(c.id);
  }

  async buildFace(id) {
    const def = getCharacter(id);
    const pd = this.photoData(id);
    if (pd && pd.img) {
      try {
        const img = await loadImage(pd.img);
        const crop = pd.crop || { x: 0, y: 0, scale: 1, rot: 0 };
        const f = buildFaceFromPhoto(img, crop);
        f.fromPhoto = true;
        this.disposeFace(id);
        this.faces[id] = f;
        // Depodaki varsayılan isim vb.
        if (pd.defaults && !def.custom.overrides) {
          const ov = {};
          ['name', 'title', 'hairStyle', 'beard'].forEach(k => { if (pd.defaults[k]) ov[k] = pd.defaults[k]; });
          if (Object.keys(ov).length) this.repoOverrides = Object.assign(this.repoOverrides || {}, { [id]: ov });
        }
        return;
      } catch (e) { console.warn('Yüz fotoğrafı yüklenemedi', id, e); }
    }
    const f = placeholderFace(def.skin, def.accent, '');
    f.fromPhoto = false;
    this.disposeFace(id);
    this.faces[id] = f;
  }

  disposeFace(id) {
    const f = this.faces[id];
    if (!f) return;
    if (f.texture) f.texture.dispose();
    if (f.cache) Object.values(f.cache).forEach(c => c.texture.dispose());
  }

  async setFacePhoto(id, dataUrl, crop) {
    try { Save.set('photo.' + id, { img: dataUrl, crop }); }
    catch (e) { this.ui.toast('Fotoğraf bu cihazda saklanamadı (depolama dolu).'); }
    await this.buildFace(id);
    const def = getCharacter(id);
    if (!def.custom.manualColors) {
      const f = this.faces[id];
      saveCustom(id, { overrides: { skin: f.skin, hair: f.hair } });
    }
    this.refreshMenuFighters();
    return true;
  }
  async removeFacePhoto(id) {
    Save.set('photo.' + id, null);
    saveCustom(id, { overrides: { skin: ROSTER.find(c => c.id === id).skin, hair: ROSTER.find(c => c.id === id).hair }, manualColors: false });
    await this.buildFace(id);
    this.refreshMenuFighters();
  }
  // Karakterin ten rengine göre birleştirilmiş (opak) yüz dokusu — önbellekli
  faceFor(def) {
    const f = this.faces[def.id];
    if (!f) return null;
    const skin = (def.skin || f.skin || '#c08a68').toLowerCase();
    f.cache = f.cache || {};
    if (!f.cache[skin]) f.cache[skin] = composeFace(f.masked, skin);
    return f.cache[skin];
  }
  faceCanvas(def) { const c = this.faceFor(def); return c && c.canvas; }

  applyFaces(fighters) {
    for (const f of fighters) {
      const face = this.faceFor(f.def);
      if (!face) continue;
      f.model.setFace(face.texture);
      const d = f.def;
      f.model.setSkin(d.skin);
      if (d.hair) f.model.setHair(d.hair);
      if (d.variant === 'shadow') {
        f.model.mats.face.color.set(0xb8a8d8);
        f.model.mats.skin.color.multiply(new THREE.Color(0xb8a8d8));
      }
    }
  }

  // ---- Arena ----
  loadArena(id, force = false) {
    if (this.arenaInfo && this.arenaInfo.id === id && !force) return;
    if (this.arenaInfo) { this.scene.remove(this.arenaInfo.group); this.arenaInfo.dispose(); }
    const info = buildArena(id, this.engine.preset);
    this.scene.add(info.group);
    this.arenaInfo = info;
    this.arena = info;
    this.scene.fog = info.fog ? new THREE.Fog(info.fog.color, info.fog.near, info.fog.far) : null;
    this.engine.setGrade(info.grade);
    this.audio.startAmbience(info.ambience);
    this.audio.setReverb(info.reverb || 0.2);
    this.engine.applyQualityShadows && this.engine.applyQualityShadows();
    this.scene.traverse(o => { if (o.isMesh && o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => m.needsUpdate = true); } });
  }
  previewArena(id) { this.loadArena(id); }

  // ---- Menü sahnesi ----
  showMenuScene(p1 = 'p1', p2 = 'p2', p2Def = null) {
    this.camDir.mode = 'menu';
    const want = [p1, p2 || null];
    const key = want.join('|') + (p2Def ? p2Def.name : '');
    if (this.menuKey === key && this.menuFighters.length) return;
    this.clearMenuFighters();
    this.menuKey = key;
    const hooks = { sfx: () => {}, onEvent: () => {} };
    const defs = [getCharacter(p1), p2Def || (p2 ? getCharacter(p2) : null)].filter(Boolean);
    defs.forEach((d, i) => {
      const f = new Fighter(d, i, hooks);
      f.resetRound(defs.length === 1 ? -0.0001 : (i === 0 ? -0.85 : 0.85));
      if (defs.length === 1) f.facing = 1;
      f.state = 'menu';
      f.menuPose = 'stance';
      this.scene.add(f.root);
      this.menuFighters.push(f);
    });
    this.applyFaces(this.menuFighters);
    if (defs.length === 1) {
      // Tek karakter: kameraya doğru dönük
      this.menuFighters[0].facing = 1;
    }
  }
  clearMenuFighters() {
    this.menuFighters.forEach(f => { this.scene.remove(f.root); f.dispose(); });
    this.menuFighters = [];
    this.menuKey = null;
  }
  refreshMenuFighters() {
    const k = this.menuKey;
    if (!k) return;
    const [a, b] = k.split('|');
    this.menuKey = null;
    this.showMenuScene(a, b && b !== 'null' ? b : null);
  }

  // ---- Maç ----
  startMatch(cfg) {
    this.ui.hide();
    this.endMatch(true);
    this.clearMenuFighters();
    if (this.repoOverrides) {
      for (const k of ['p1', 'p2']) {
        const ov = this.repoOverrides[cfg[k].id];
        if (ov && !cfg[k].custom.overrides && cfg[k].variant !== 'shadow') Object.assign(cfg[k], ov);
      }
    }
    this.loadArena(cfg.arena);
    const twoHumans = !cfg.p1Ai && !cfg.p2Ai;
    this.input.singlePlayer = !twoHumans;
    this.input.clearAll();
    if (this.touch) this.touch.show(twoHumans);
    document.body.classList.add('fighting');
    document.body.classList.toggle('dual', twoHumans && isMobile);
    this.audio.music('fight', Math.floor(Math.random() * 5));
    this.lastCfg = cfg;
    this.match = new Match(this, cfg);
    this.match.start();
    this.engine.resize();
  }

  endMatch(keepUi = false) {
    if (!this.match) return;
    this.match.dispose();
    this.match = null;
    this.hud.hide();
    if (this.touch) this.touch.hide();
    document.body.classList.remove('fighting', 'dual');
    if (window.speechSynthesis) speechSynthesis.cancel();
    this.engine.resize();
  }

  restartMatch() {
    const cfg = this.lastCfg;
    this.ui.hide();
    this.endMatch(true);
    if (cfg) { this.startMatch(cfg); }
  }

  quitToMenu() {
    this.endMatch();
    this.audio.music('menu');
    this.ui.mainMenu();
  }

  pause() {
    if (!this.match || this.match.paused || this.match.phase === 'over') return;
    this.match.paused = true;
    if (window.speechSynthesis) speechSynthesis.cancel();
    if (this.touch) this.touch.root.classList.remove('visible');
    this.ui.pauseMenu();
  }
  resume() {
    if (!this.match) { this.ui.mainMenu(); return; }
    this.ui.hide();
    this.match.paused = false;
    this.input.clearAll();
    if (this.touch) this.touch.root.classList.add('visible');
  }

  // ---- Döngü ----
  loop(now) {
    requestAnimationFrame(t => this.loop(t));
    if (!this.engine.shouldRender(now)) return;
    const dt = Math.min(0.1, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    this.time += dt;
    this.input.pollGamepads();

    let fighters = null;
    if (this.match) {
      this.match.update(dt);
      fighters = this.match.fighters;
    } else {
      for (const f of this.menuFighters) { f.time += dt; f.frame++; f.animate(); }
    }
    if (this.arenaInfo) {
      this.arenaInfo.update && this.arenaInfo.update(this.time, dt);
      this.ambientParticles(dt);
    }
    this.camDir.update(dt, fighters, this.arenaInfo);
    this.fx.update(dt, this.engine.camera);
    this.hud.setFps(this.engine.fps, Settings.get('showFps'));
    this.engine.trackPerformance(dt);
    this.engine.render(dt);
  }

  ambientParticles(dt) {
    const kind = this.arenaInfo.particles;
    if (!kind || this.engine.preset.particles < 0.5) return;
    const R = Math.random;
    if (kind === 'embers' && R() < 0.3) this.fx.emit({ x: (R() - 0.5) * 16, y: 0.2, z: -1 - R() * 4, vx: 0.3 + R() * 0.5, vy: 0.4 + R() * 0.8, vz: 0, life: 3 + R() * 2, size: 0.05, size2: 0.01, r: 1, g: 0.5, b: 0.1, drag: 0.995 });
    if (kind === 'motes' && R() < 0.4) this.fx.emit({ x: (R() - 0.5) * 14, y: R() * 4, z: (R() - 0.5) * 8, vx: 0, vy: 0.15 + R() * 0.2, vz: 0, life: 4, size: 0.06, size2: 0.0, r: 0.7, g: 0.5, b: 1, drag: 1 });
    if (kind === 'smoke' && R() < 0.12) this.fx.emit({ x: (R() - 0.5) * 12, y: 2.5 + R() * 2, z: -2 - R() * 3, vx: 0.1, vy: 0.05, vz: 0, life: 6, size: 2.5, size2: 3.5, r: 0.12, g: 0.08, b: 0.06, a: 0.35, drag: 1 });
  }
}

const game = new Game();
window.__game = game;
game.boot().catch(e => {
  console.error(e);
  const t = document.querySelector('#loading .load-text');
  if (t) t.textContent = 'Başlatma hatası: ' + e.message;
});
