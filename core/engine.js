// Render motoru: renderer, post-processing, kalite ayarları, FPS sınırlama
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Settings, QUALITY_PRESETS, isMobile } from './settings.js';

// Sinematik renk düzenleme: kontrast, doygunluk, ton, vinyet, film greni, darbe flaşı
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTint: { value: new THREE.Color(1, 1, 1) },
    uContrast: { value: 1.08 },
    uSaturation: { value: 1.1 },
    uVignette: { value: 0.35 },
    uGrain: { value: 0.035 },
    uTime: { value: 0 },
    uFlash: { value: 0 },
    uDesat: { value: 0 },
    uAberration: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec3 uTint; uniform float uContrast, uSaturation, uVignette, uGrain, uTime, uFlash, uDesat, uAberration;
    varying vec2 vUv;
    float rand(vec2 co){ return fract(sin(dot(co, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 dir = vUv - 0.5;
      vec3 c;
      if (uAberration > 0.0) {
        c.r = texture2D(tDiffuse, vUv + dir * uAberration).r;
        c.g = texture2D(tDiffuse, vUv).g;
        c.b = texture2D(tDiffuse, vUv - dir * uAberration).b;
      } else { c = texture2D(tDiffuse, vUv).rgb; }
      c *= uTint;
      c = (c - 0.5) * uContrast + 0.5;
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(l), c, uSaturation * (1.0 - uDesat));
      float v = smoothstep(0.85, 0.2, length(dir) * 1.25);
      c *= mix(1.0 - uVignette, 1.0, v);
      c += (rand(vUv * 731.0 + uTime) - 0.5) * uGrain;
      c = mix(c, vec3(1.0, 0.97, 0.9), uFlash);
      gl_FragColor = vec4(max(c, 0.0), 1.0);
    }`,
};

export class Engine {
  constructor(container) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);
    this.canvas = this.renderer.domElement;
    this.canvas.id = 'game-canvas';

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 400);
    this.camera.position.set(0, 1.6, 7);

    // Ortam yansımaları (PBR materyaller için)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envMap;
    pmrem.dispose();

    this.clock = new THREE.Clock();
    this.time = 0;
    this.flash = 0;
    this.frameTimes = [];
    this.fps = 60;
    this.lastRender = 0;
    this.lowFrames = 0;
    this.applyQuality();
    Settings.onChange((k) => {
      if (k === 'quality' || k === 'bloom' || k === '*') this.applyQuality();
    });
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
    if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(container);
  }

  applyQuality() {
    const p = Settings.preset();
    this.preset = p;
    const dpr = Math.min(window.devicePixelRatio || 1, p.pixelRatio);
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = p.shadows;
    this.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
    if (this.onQualityChange) this.onQualityChange(p);
    this.buildComposer();
    this.resize();
  }

  buildComposer() {
    if (this.composer) this.composer.dispose();
    const p = this.preset;
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y), {
      type: THREE.HalfFloatType,
      samples: this.renderer.capabilities.isWebGL2 ? p.msaa : 0,
    });
    this.composer = new EffectComposer(this.renderer, rt);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);
    this.bloomPass = null;
    if (p.bloom && Settings.get('bloom')) {
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.3, 0.35, 1.25);
      this.composer.addPass(this.bloomPass);
    }
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);
    this.fxaaPass = null;
    if (p.fxaa) {
      this.fxaaPass = new ShaderPass(FXAAShader);
      this.composer.addPass(this.fxaaPass);
    }
    this.gradePass = new ShaderPass(GradeShader);
    this.composer.addPass(this.gradePass);
    if (this._grade) this.setGrade(this._grade);
  }

  setGrade(g) {
    if (!this.gradePass) return;
    const u = this.gradePass.uniforms;
    if (g.tint) u.uTint.value.set(g.tint);
    if (g.contrast !== undefined) u.uContrast.value = g.contrast;
    if (g.saturation !== undefined) u.uSaturation.value = g.saturation;
    if (g.vignette !== undefined) u.uVignette.value = g.vignette;
    if (g.exposure !== undefined) this.renderer.toneMappingExposure = g.exposure;
    if (this.bloomPass && g.bloom !== undefined) this.bloomPass.strength = g.bloom * 0.55;
    if (this.bloomPass && g.bloomThreshold !== undefined) this.bloomPass.threshold = g.bloomThreshold + 0.45;
    this._grade = g;
  }

  resize() {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.composer) {
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
      if (this.fxaaPass) {
        const pr = this.renderer.getPixelRatio();
        this.fxaaPass.material.uniforms.resolution.value.set(1 / (w * pr), 1 / (h * pr));
      }
    }
  }

  // FPS sınırı: ekran yenileme hızından yüksek olamaz; sınır altında kareleri atlar
  shouldRender(now) {
    const cap = Settings.get('fpsCap') || 60;
    const minDelta = 1000 / cap - 1.5;
    if (now - this.lastRender < minDelta) return false;
    this.lastRender = now;
    return true;
  }

  trackPerformance(dt) {
    this.frameTimes.push(dt);
    if (this.frameTimes.length > 60) this.frameTimes.shift();
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    this.fps = Math.round(1 / Math.max(avg, 0.001));
    if (!Settings.get('autoQuality') || this.frameTimes.length < 60) return;
    const cap = Settings.get('fpsCap') || 60;
    const target = Math.min(cap, 60) * 0.6;
    if (this.fps < target) this.lowFrames++; else this.lowFrames = Math.max(0, this.lowFrames - 3);
    if (this.lowFrames > 360) {
      const order = ['low', 'medium', 'high', 'ultra'];
      const i = order.indexOf(Settings.get('quality'));
      if (i > 1) {
        Settings.set('quality', order[i - 1]);
        if (this.onAutoDowngrade) this.onAutoDowngrade(QUALITY_PRESETS[order[i - 1]].label);
      }
      this.lowFrames = 0;
      this.frameTimes.length = 0;
    }
  }

  render(dt) {
    this.time += dt;
    if (this.gradePass) {
      const u = this.gradePass.uniforms;
      u.uTime.value = this.time % 100;
      this.flash = Math.max(0, this.flash - dt * 4);
      u.uFlash.value = this.flash * 0.6;
      u.uAberration.value = Math.max(0, u.uAberration.value - dt * 0.05);
    }
    this.composer.render(dt);
  }

  hitFlash(amount = 0.4, aberr = 0.006) {
    this.flash = Math.max(this.flash, amount);
    if (this.gradePass) this.gradePass.uniforms.uAberration.value = Math.max(this.gradePass.uniforms.uAberration.value, aberr);
  }
  setDesaturate(v) { if (this.gradePass) this.gradePass.uniforms.uDesat.value = v; }
}
