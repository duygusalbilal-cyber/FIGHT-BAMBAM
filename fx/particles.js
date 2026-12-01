// Parçacık efektleri: kıvılcım, toz, ter, aura, şok halkası, darbe izleri (hareket bulanıklığı)
import * as THREE from 'three';

const MAX = 2400;

const vert = `
attribute float size; attribute float alpha; attribute vec3 color;
varying float vAlpha; varying vec3 vColor;
void main(){
  vAlpha = alpha; vColor = color;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = size * (420.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const frag = `
varying float vAlpha; varying vec3 vColor;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float a = smoothstep(0.5, 0.0, d);
  a = a * a;
  gl_FragColor = vec4(vColor * (1.0 + a), a * vAlpha);
}`;

export class FX {
  constructor(scene) {
    this.scene = scene;
    this.mult = 1;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(MAX * 3);
    this.col = new Float32Array(MAX * 3);
    this.size = new Float32Array(MAX);
    this.alpha = new Float32Array(MAX);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo = g;
    this.add = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.add.frustumCulled = false;
    this.add.renderOrder = 10;
    scene.add(this.add);
    this.parts = [];
    this.free = [];
    for (let i = MAX - 1; i >= 0; i--) this.free.push(i);
    this.rings = [];
    this.trails = [];
    this.stars = [];
    // Şok halkası dokusu
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 30, 64, 64, 62);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    this.ringTex = new THREE.CanvasTexture(c);
    // Yıldız (sersemleme)
    const s = document.createElement('canvas'); s.width = s.height = 64;
    const sx = s.getContext('2d');
    sx.fillStyle = '#ffe14a'; sx.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 12 : 28, a = i / 10 * Math.PI * 2 - Math.PI / 2; sx.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
    sx.fill();
    this.starTex = new THREE.CanvasTexture(s);
  }

  setQuality(p) { this.mult = p.particles; this.trailsOn = p.trails; }

  emit(o) {
    if (!this.free.length) return;
    const i = this.free.pop();
    this.parts.push({ i, x: o.x, y: o.y, z: o.z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, life: o.life, max: o.life, size: o.size, size2: o.size2 !== undefined ? o.size2 : o.size * 0.2, r: o.r, g: o.g, b: o.b, grav: o.grav || 0, drag: o.drag || 0.98, a: o.a || 1 });
  }

  burst(type, p, dir = 1, color = null) {
    const n = k => Math.max(1, Math.round(k * this.mult));
    const R = Math.random;
    const C = new THREE.Color(color || 0xffffff);
    switch (type) {
      case 'hit': case 'heavy': {
        const heavy = type === 'heavy';
        for (let k = 0; k < n(heavy ? 70 : 34); k++) {
          const sp = (heavy ? 9 : 6) * (0.3 + R());
          const th = (R() - 0.5) * 2.2, ph = (R() - 0.5) * 2.2;
          this.emit({ x: p.x, y: p.y, z: p.z, vx: dir * Math.cos(th) * sp * (0.5 + R()), vy: Math.sin(th) * sp + 1, vz: Math.sin(ph) * sp * 0.6, life: 0.25 + R() * 0.35, size: 0.06 + R() * 0.06, r: 1, g: 0.75 + R() * 0.25, b: 0.4 * R(), grav: -14, drag: 0.9 });
        }
        for (let k = 0; k < n(heavy ? 6 : 3); k++) this.emit({ x: p.x, y: p.y, z: p.z, life: 0.12 + k * 0.03, size: (heavy ? 1.3 : 0.8) + R() * 0.3, size2: 0.1, r: 1, g: 0.85, b: 0.6, a: 0.9 });
        this.ring(p, heavy ? 1.6 : 0.9, heavy ? 0xffc070 : 0xffffff, heavy ? 0.28 : 0.18);
        // ter damlacıkları
        for (let k = 0; k < n(heavy ? 14 : 6); k++) this.emit({ x: p.x, y: p.y + 0.05, z: p.z, vx: dir * (1 + R() * 3), vy: 1 + R() * 2.5, vz: (R() - 0.5) * 2, life: 0.5 + R() * 0.4, size: 0.03 + R() * 0.02, size2: 0.02, r: 0.6, g: 0.75, b: 0.9, a: 0.6, grav: -12, drag: 0.99 });
        break;
      }
      case 'block':
        for (let k = 0; k < n(26); k++) {
          const a = (R() - 0.5) * Math.PI;
          this.emit({ x: p.x, y: p.y, z: p.z, vx: dir * Math.cos(a) * 4 * R(), vy: Math.sin(a) * 4, vz: (R() - 0.5) * 3, life: 0.2 + R() * 0.2, size: 0.05 + R() * 0.04, r: 0.4, g: 0.75, b: 1, grav: -6, drag: 0.88 });
        }
        this.emit({ x: p.x, y: p.y, z: p.z, life: 0.14, size: 0.9, size2: 0.2, r: 0.4, g: 0.7, b: 1, a: 0.8 });
        this.ring(p, 0.8, 0x66aaff, 0.16);
        break;
      case 'dust':
        for (let k = 0; k < n(30); k++) this.emit({ x: p.x + (R() - 0.5) * 0.6, y: 0.05 + R() * 0.1, z: p.z + (R() - 0.5) * 0.6, vx: (R() - 0.5) * 3, vy: R() * 1.2, vz: (R() - 0.5) * 2, life: 0.6 + R() * 0.6, size: 0.25 + R() * 0.3, size2: 0.6, r: C.r * 0.35, g: C.g * 0.33, b: C.b * 0.3, a: 0.5, drag: 0.92 });
        break;
      case 'aura':
        for (let k = 0; k < n(3); k++) this.emit({ x: p.x + (R() - 0.5) * 0.15, y: p.y + (R() - 0.5) * 0.15, z: p.z + (R() - 0.5) * 0.15, vx: (R() - 0.5) * 0.5, vy: 0.8 + R(), vz: (R() - 0.5) * 0.5, life: 0.35 + R() * 0.25, size: 0.12 + R() * 0.1, size2: 0.01, r: C.r, g: C.g, b: C.b, a: 0.9, drag: 0.95 });
        break;
      case 'superBurst':
        for (let k = 0; k < n(120); k++) {
          const a = R() * Math.PI * 2, e = (R() - 0.3) * 1.2;
          this.emit({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * 6 * R(), vy: e * 6, vz: Math.sin(a) * 6 * R(), life: 0.5 + R() * 0.6, size: 0.08 + R() * 0.1, r: C.r, g: C.g, b: C.b, drag: 0.92 });
        }
        this.ring(p, 3.5, color || 0xffffff, 0.5);
        break;
      case 'ko':
        for (let k = 0; k < n(160); k++) {
          const a = R() * Math.PI * 2, sp = 3 + R() * 10;
          this.emit({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: (R() - 0.5) * sp, life: 0.4 + R() * 0.8, size: 0.06 + R() * 0.1, r: 1, g: 0.6 + R() * 0.4, b: 0.3, grav: -8, drag: 0.94 });
        }
        this.ring(p, 4, 0xffd27a, 0.6);
        break;
    }
  }

  ring(p, scale, color, life) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.ringTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.position.copy(p);
    this.scene.add(m);
    this.rings.push({ m, life, max: life, scale });
  }

  // Darbe izi (hareket bulanıklığı): saldıran uzvun yolunu çizen şerit
  trail(id, pos, color, width = 0.12) {
    if (!this.trailsOn) return;
    let t = this.trails.find(t => t.id === id);
    if (!t) {
      const N = 12;
      const g = new THREE.BufferGeometry();
      const arr = new Float32Array(N * 2 * 3);
      g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const al = new Float32Array(N * 2);
      g.setAttribute('a', new THREE.BufferAttribute(al, 1));
      const idx = [];
      for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      g.setIndex(idx);
      const mat = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(color) }, uFade: { value: 1 } },
        vertexShader: 'attribute float a; varying float vA; void main(){ vA=a; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
        fragmentShader: 'uniform vec3 uColor; uniform float uFade; varying float vA; void main(){ gl_FragColor = vec4(uColor*1.6, vA*vA*0.55*uFade);}',
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(g, mat);
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      t = { id, mesh, pts: [], N, width, fade: 1 };
      this.trails.push(t);
    }
    t.pts.unshift(pos.clone());
    if (t.pts.length > t.N) t.pts.pop();
    t.fade = 1; t.alive = true;
  }

  // Sersemleme yıldızları
  setStars(id, pos, on) {
    let s = this.stars.find(s => s.id === id);
    if (on && !s) {
      const group = new THREE.Group();
      for (let i = 0; i < 4; i++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.starTex, transparent: true, depthWrite: false }));
        sp.scale.setScalar(0.12); group.add(sp);
      }
      this.scene.add(group);
      s = { id, group, t: 0 };
      this.stars.push(s);
    }
    if (s && !on) { this.scene.remove(s.group); this.stars = this.stars.filter(x => x !== s); return; }
    if (s) {
      s.group.position.copy(pos); s.group.position.y += 0.22;
      s.t += 0.05;
      s.group.children.forEach((c, i) => { const a = s.t * 2 + i * Math.PI / 2; c.position.set(Math.cos(a) * 0.2, Math.sin(a * 2) * 0.03, Math.sin(a) * 0.2); });
    }
  }

  update(dt, camera) {
    for (let k = this.parts.length - 1; k >= 0; k--) {
      const p = this.parts[k];
      p.life -= dt;
      const i = p.i;
      if (p.life <= 0) { this.alpha[i] = 0; this.size[i] = 0; this.free.push(i); this.parts.splice(k, 1); continue; }
      p.vy += p.grav * dt;
      const d = Math.pow(p.drag, dt * 60);
      p.vx *= d; p.vy *= d; p.vz *= d;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.01 && p.grav < 0) { p.y = 0.01; p.vy *= -0.3; p.vx *= 0.6; }
      const t = p.life / p.max;
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      this.col[i * 3] = p.r; this.col[i * 3 + 1] = p.g; this.col[i * 3 + 2] = p.b;
      this.size[i] = p.size2 + (p.size - p.size2) * t;
      this.alpha[i] = Math.min(1, t * 2) * p.a;
    }
    for (const a of ['position', 'color', 'size', 'alpha']) this.geo.attributes[a].needsUpdate = true;
    for (let k = this.rings.length - 1; k >= 0; k--) {
      const r = this.rings[k];
      r.life -= dt;
      const t = 1 - r.life / r.max;
      r.m.scale.setScalar(0.2 + t * r.scale);
      r.m.material.opacity = 1 - t;
      if (camera) r.m.quaternion.copy(camera.quaternion);
      if (r.life <= 0) { this.scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); this.rings.splice(k, 1); }
    }
    for (let k = this.trails.length - 1; k >= 0; k--) {
      const t = this.trails[k];
      if (!t.alive) { t.fade -= dt * 6; if (t.pts.length > 1) t.pts.pop(); }
      t.alive = false;
      t.mesh.material.uniforms.uFade.value = Math.max(0, t.fade);
      const pos = t.mesh.geometry.attributes.position, al = t.mesh.geometry.attributes.a;
      const up = camera ? new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion) : new THREE.Vector3(0, 1, 0);
      for (let i = 0; i < t.N; i++) {
        const p = t.pts[Math.min(i, t.pts.length - 1)];
        if (!p) continue;
        const w = t.width * (1 - i / t.N);
        pos.setXYZ(i * 2, p.x + up.x * w, p.y + up.y * w, p.z + up.z * w);
        pos.setXYZ(i * 2 + 1, p.x - up.x * w, p.y - up.y * w, p.z - up.z * w);
        const a = i < t.pts.length ? 1 - i / t.N : 0;
        al.setX(i * 2, a); al.setX(i * 2 + 1, a);
      }
      pos.needsUpdate = true; al.needsUpdate = true;
      if (t.fade <= 0) { this.scene.remove(t.mesh); t.mesh.geometry.dispose(); t.mesh.material.dispose(); this.trails.splice(k, 1); }
    }
  }

  clear() {
    for (const p of this.parts) { this.alpha[p.i] = 0; this.size[p.i] = 0; this.free.push(p.i); }
    this.parts = [];
    this.rings.forEach(r => this.scene.remove(r.m)); this.rings = [];
    this.trails.forEach(t => this.scene.remove(t.mesh)); this.trails = [];
    this.stars.forEach(s => this.scene.remove(s.group)); this.stars = [];
  }

  // Sahne değişince yeniden ekle
  attach(scene) {
    this.scene = scene;
    scene.add(this.add);
  }
}
