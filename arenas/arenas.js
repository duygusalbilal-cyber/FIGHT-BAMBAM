// 6 dövüş arenası: her biri kendi ışıklandırması, atmosferi, renk düzenlemesi ve ambiyansıyla
import * as THREE from 'three';

export const ARENAS = [
  { id: 'pro', name: 'Profesyonel Arena', desc: 'Işıklar, kalabalık, ring. Büyük maç gecesi.', color: '#e23a3a' },
  { id: 'roof', name: 'Gece Şehir Çatısı', desc: 'Yağmur, neon ve şehrin ışıkları.', color: '#36c2ff' },
  { id: 'gym', name: 'Modern Spor Salonu', desc: 'Ahşap zemin, aynalar ve kum torbaları.', color: '#f2b632' },
  { id: 'club', name: 'Yeraltı Dövüş Kulübü', desc: 'Tel örgü, çıplak ampuller, kural yok.', color: '#ff5a2a' },
  { id: 'outdoor', name: 'Açık Hava Dövüş Alanı', desc: 'Dağlarda gün batımı.', color: '#ff9a3a' },
  { id: 'cinematic', name: 'Sinematik Özel Arena', desc: 'Boşlukta süzülen enerji platformu.', color: '#a26bff' },
];

// ---- Yardımcılar ----
function canvasTex(w, h, draw, repeat = [1, 1], srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function noiseFill(x, w, h, base, amt, n = 4000, size = 2) {
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    const v = Math.random() < 0.5 ? 0 : 255;
    x.fillStyle = `rgba(${v},${v},${v},${Math.random() * amt})`;
    x.fillRect(Math.random() * w, Math.random() * h, size * Math.random() + 0.5, size * Math.random() + 0.5);
  }
}
function sky(group, top, mid, bottom, glow = null) {
  const g = new THREE.SphereGeometry(180, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { top: { value: new THREE.Color(top) }, mid: { value: new THREE.Color(mid) }, bottom: { value: new THREE.Color(bottom) }, glow: { value: new THREE.Color(glow || mid) }, glowDir: { value: new THREE.Vector3(0, 0.05, -1).normalize() } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: `uniform vec3 top, mid, bottom, glow; uniform vec3 glowDir; varying vec3 vP;
      void main(){ float h = vP.y; vec3 c = h > 0.0 ? mix(mid, top, smoothstep(0.0, 0.6, h)) : mix(mid, bottom, smoothstep(0.0, -0.3, h));
      float g = pow(max(dot(vP, glowDir), 0.0), 6.0); c += glow * g * 0.8; gl_FragColor = vec4(c, 1.0); }`,
  });
  const s = new THREE.Mesh(g, m);
  s.renderOrder = -10;
  group.add(s);
  return s;
}
function keyLight(group, color, intensity, pos, shadowSize, shadows) {
  const l = new THREE.DirectionalLight(color, intensity);
  l.position.set(...pos);
  l.target.position.set(0, 0.8, 0);
  if (shadows) {
    l.castShadow = true;
    l.shadow.mapSize.set(shadowSize, shadowSize);
    const s = l.shadow.camera; s.left = -7; s.right = 7; s.top = 6; s.bottom = -3; s.near = 0.5; s.far = 40;
    l.shadow.bias = -0.0004; l.shadow.normalBias = 0.02;
    l.shadow.radius = 4;
  }
  group.add(l); group.add(l.target);
  return l;
}
function lightCone(group, pos, target, color, len = 9, radius = 1.6, opacity = 0.08) {
  const g = new THREE.ConeGeometry(radius, len, 32, 1, true);
  g.translate(0, -len / 2, 0);
  const m = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOp: { value: opacity } },
    vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = position.y; vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: `uniform vec3 uColor; uniform float uOp; varying float vY; varying vec3 vN; varying vec3 vV;
      void main(){ float f = pow(abs(dot(vN, vV)), 1.5); float fade = smoothstep(-${len.toFixed(1)}, 0.0, vY); gl_FragColor = vec4(uColor, f * fade * uOp); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const c = new THREE.Mesh(g, m);
  c.position.copy(pos);
  c.lookAt(target);
  c.rotateX(Math.PI / 2);
  group.add(c);
  return c;
}
// Kalabalık (instanced silüetler)
function crowd(group, count, placeFn, palette, update) {
  const body = new THREE.CapsuleGeometry(0.22, 0.6, 4, 8);
  const head = new THREE.SphereGeometry(0.13, 10, 8);
  const mb = new THREE.MeshStandardMaterial({ roughness: 0.9, color: 0xffffff });
  const ib = new THREE.InstancedMesh(body, mb, count);
  const ih = new THREE.InstancedMesh(head, new THREE.MeshStandardMaterial({ roughness: 0.8, color: 0x6a4a3a }), count);
  const data = [];
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const p = placeFn(i);
    data.push({ p, ph: Math.random() * 6.28, amp: 0.03 + Math.random() * 0.08, sp: 4 + Math.random() * 6 });
    col.set(palette[Math.floor(Math.random() * palette.length)]).multiplyScalar(0.4 + Math.random() * 0.6);
    ib.setColorAt(i, col);
    col.setHSL(0.06, 0.4, 0.15 + Math.random() * 0.35);
    ih.setColorAt(i, col);
  }
  group.add(ib); group.add(ih);
  let excite = 0;
  const api = {
    cheer(v) { excite = Math.min(1.5, excite + v); },
    update(t) {
      excite = Math.max(0, excite - 0.01);
      for (let i = 0; i < count; i++) {
        const d = data[i];
        const b = Math.abs(Math.sin(t * d.sp * (0.6 + excite * 0.6) + d.ph)) * d.amp * (1 + excite * 3);
        m4.makeTranslation(d.p.x, d.p.y + 0.52 + b, d.p.z); ib.setMatrixAt(i, m4);
        m4.makeTranslation(d.p.x, d.p.y + 1.05 + b, d.p.z); ih.setMatrixAt(i, m4);
      }
      ib.instanceMatrix.needsUpdate = true; ih.instanceMatrix.needsUpdate = true;
    },
  };
  api.update(0);
  return api;
}
function logoTexture(text, sub, color, bg = 'rgba(0,0,0,0)', w = 1024, h = 256) {
  return canvasTex(w, h, (x) => {
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `900 ${h * 0.5}px "Arial Black", Impact, sans-serif`;
    x.fillStyle = color; x.shadowColor = color; x.shadowBlur = 25;
    x.fillText(text, w / 2, h * (sub ? 0.42 : 0.5));
    if (sub) { x.font = `bold ${h * 0.16}px sans-serif`; x.shadowBlur = 8; x.fillText(sub, w / 2, h * 0.82); }
  });
}

// ---- Arenalar ----
const BUILDERS = {
  pro(g, q) {
    sky(g, 0x020205, 0x07070d, 0x020203);
    const half = 3.7;
    // Ring minderi
    const mat = canvasTex(1024, 1024, (x, w, h) => {
      noiseFill(x, w, h, '#1b2a4a', 0.06, 9000);
      x.strokeStyle = 'rgba(255,255,255,0.15)'; x.lineWidth = 6; x.strokeRect(30, 30, w - 60, h - 60);
      x.save(); x.translate(w / 2, h / 2);
      x.fillStyle = 'rgba(226,58,58,0.85)'; x.beginPath(); x.arc(0, 0, 210, 0, Math.PI * 2); x.fill();
      x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.arc(0, 0, 180, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#fff'; x.font = '900 92px "Arial Black", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('FIGHT', 0, -45); x.fillStyle = '#f2b632'; x.fillText('BAMBAM', 0, 50);
      x.restore();
    });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(9, 0.4, 9), [
      new THREE.MeshStandardMaterial({ color: 0x8e0f16, roughness: 0.6 }), new THREE.MeshStandardMaterial({ color: 0x8e0f16, roughness: 0.6 }),
      new THREE.MeshPhysicalMaterial({ map: mat, roughness: 0.55, sheen: 0.5, clearcoat: 0.15 }), new THREE.MeshStandardMaterial({ color: 0x111111 }),
      new THREE.MeshStandardMaterial({ color: 0x8e0f16, roughness: 0.6 }), new THREE.MeshStandardMaterial({ color: 0x8e0f16, roughness: 0.6 }),
    ]);
    floor.position.y = -0.2; floor.receiveShadow = true; g.add(floor);
    // Apron LED
    const led = logoTexture('FIGHT BAMBAM', 'DÜNYA ŞAMPİYONASI', '#ffd36a', '#120404', 1024, 128);
    for (const s of [-1, 1]) {
      const a = new THREE.Mesh(new THREE.PlaneGeometry(9, 0.5), new THREE.MeshBasicMaterial({ map: led, toneMapped: false }));
      a.position.set(0, -0.15, s * 4.52); if (s < 0) a.rotation.y = Math.PI; g.add(a);
    }
    // Arena zemini
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.35, metalness: 0.2 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -1.0; ground.receiveShadow = true; g.add(ground);
    // Köşe direkleri ve halatlar
    const post = new THREE.MeshPhysicalMaterial({ color: 0xc0c0c8, metalness: 1, roughness: 0.25 });
    const pad = [new THREE.MeshStandardMaterial({ color: 0xd11f2a, roughness: 0.5 }), new THREE.MeshStandardMaterial({ color: 0x1f53d1, roughness: 0.5 })];
    const ropeMat = [new THREE.MeshPhysicalMaterial({ color: 0xd8d8d8, roughness: 0.4, clearcoat: 0.6 }), new THREE.MeshPhysicalMaterial({ color: 0xc1121f, roughness: 0.4, clearcoat: 0.6 })];
    const corners = [[-4.2, -4.2], [4.2, -4.2], [4.2, 4.2], [-4.2, 4.2]];
    corners.forEach(([x, z], i) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.7, 16), post); p.position.set(x, 0.85, z); p.castShadow = true; g.add(p);
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.2, 0.22), pad[i % 2]); c.position.set(x, 0.85, z); g.add(c);
    });
    for (let r = 0; r < 3; r++) {
      const y = 0.45 + r * 0.42;
      for (let i = 0; i < 4; i++) {
        const [x1, z1] = corners[i], [x2, z2] = corners[(i + 1) % 4];
        const len = Math.hypot(x2 - x1, z2 - z1);
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, len, 10), ropeMat[r === 1 ? 1 : 0]);
        rope.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
        rope.rotation.z = Math.PI / 2; rope.rotation.y = Math.atan2(-(z2 - z1), x2 - x1);
        rope.castShadow = true; g.add(rope);
      }
    }
    // Işık sistemi
    keyLight(g, 0xfff2e0, 3.2, [2, 12, 6], q.shadowSize, q.shadows);
    const fill = new THREE.HemisphereLight(0x6a7aa0, 0x200808, 0.5); g.add(fill);
    const rimL = new THREE.SpotLight(0xff4a4a, 60, 25, 0.5, 0.6); rimL.position.set(-7, 6, -4); rimL.target.position.set(0, 1, 0); g.add(rimL, rimL.target);
    const rimR = new THREE.SpotLight(0x4a7aff, 60, 25, 0.5, 0.6); rimR.position.set(7, 6, -4); rimR.target.position.set(0, 1, 0); g.add(rimR, rimR.target);
    const front = new THREE.SpotLight(0xffffff, 40, 30, 0.45, 0.7); front.position.set(0, 7, 10); front.target.position.set(0, 1, 0); g.add(front, front.target);
    // Tavan ışık iskelesi
    const truss = new THREE.MeshStandardMaterial({ color: 0x222226, metalness: 0.8, roughness: 0.4 });
    for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.BoxGeometry(12, 0.25, 0.25), truss); t.position.set(0, 9, s * 4); g.add(t); }
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff4dd, toneMapped: false });
    for (let i = -2; i <= 2; i++) for (const s of [-1, 1]) {
      const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.22, 20), lampMat);
      lamp.position.set(i * 2.4, 8.85, s * 4); lamp.lookAt(0, 0, 0); g.add(lamp);
      if (q.envDetail >= 1 && (i + s) % 2 === 0) lightCone(g, lamp.position.clone(), new THREE.Vector3(i * 0.6, 0, 0), 0xfff0d0, 10, 1.4, 0.05);
    }
    // Dev ekran
    const screen = new THREE.Mesh(new THREE.BoxGeometry(6, 2.2, 0.3), new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.6, roughness: 0.4 }));
    screen.position.set(0, 7.2, -9); g.add(screen);
    const sTex = logoTexture('FIGHT BAMBAM', 'CANLI YAYIN', '#ff4444', '#050510', 1024, 384);
    const sface = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 2.0), new THREE.MeshBasicMaterial({ map: sTex, toneMapped: false }));
    sface.position.set(0, 7.2, -8.84); g.add(sface);
    // Seyirciler
    const n = [120, 260, 420, 620][q.envDetail] || 260;
    const cr = crowd(g, n, i => {
      const side = i % 3, row = Math.floor(Math.random() * 6);
      const along = (Math.random() - 0.5) * (14 + row * 2);
      const d = 7 + row * 1.1;
      const y = -1 + row * 0.55;
      if (side === 0) return new THREE.Vector3(along, y, -d);
      if (side === 1) return new THREE.Vector3(-d - 1, y, along * 0.6);
      return new THREE.Vector3(d + 1, y, along * 0.6);
    }, [0x8e1b1b, 0x1b3c8e, 0x333333, 0x5a5a5a, 0x7a5a2a, 0x223322]);
    // Tribün basamakları
    for (let r = 0; r < 6; r++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(30, 0.55, 1.1), new THREE.MeshStandardMaterial({ color: 0x141418, roughness: 0.8 }));
      st.position.set(0, -1.25 + r * 0.55, -7 - r * 1.1); g.add(st);
    }
    // Fotoğraf flaşları
    const flash = new THREE.PointLight(0xffffff, 0, 12);
    g.add(flash);
    return {
      half, ambience: 'crowd', reverb: 0.3, crowd: cr, rimA: 0xff5a4a, rimB: 0x4a8aff, rimI: 2.0,
      fog: { color: 0x050508, near: 14, far: 60 },
      grade: { tint: 0xfff4ea, contrast: 1.12, saturation: 1.12, vignette: 0.45, exposure: 1.0, bloom: 0.55, bloomThreshold: 0.8 },
      update(t) {
        cr.update(t);
        if (Math.random() < 0.02) { flash.position.set((Math.random() - 0.5) * 20, 1 + Math.random() * 3, -8 - Math.random() * 4); flash.intensity = 30; }
        flash.intensity *= 0.7;
      },
    };
  },

  roof(g, q) {
    sky(g, 0x020414, 0x0b1430, 0x05060c, 0x2a3a7a);
    const half = 5.6;
    const conc = canvasTex(1024, 1024, (x, w, h) => {
      noiseFill(x, w, h, '#3a3c42', 0.12, 20000, 3);
      x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 3;
      for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * w / 4, 0); x.lineTo(i * w / 4, h); x.stroke(); x.beginPath(); x.moveTo(0, i * h / 4); x.lineTo(w, i * h / 4); x.stroke(); }
    }, [4, 4]);
    // Islak zemin için pürüzlülük haritası (su birikintileri)
    const rough = canvasTex(512, 512, (x, w, h) => {
      x.fillStyle = '#d0d0d0'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) {
        const gr = x.createRadialGradient(0, 0, 0, 0, 0, 1);
        x.save(); x.translate(Math.random() * w, Math.random() * h); x.scale(20 + Math.random() * 60, 10 + Math.random() * 30);
        gr.addColorStop(0, '#101010'); gr.addColorStop(1, 'rgba(208,208,208,0)'); x.fillStyle = gr; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore();
      }
    }, [2, 2], false);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 12), new THREE.MeshStandardMaterial({ map: conc, roughnessMap: rough, roughness: 1, metalness: 0.15, envMapIntensity: 1.4 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
    // Korkuluk
    const rail = new THREE.MeshStandardMaterial({ color: 0x55585e, metalness: 0.9, roughness: 0.35 });
    for (const z of [-5.5]) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 18, 8), rail); bar.rotation.z = Math.PI / 2; bar.position.set(0, 1.1, z); g.add(bar);
      for (let i = -9; i <= 9; i += 1.5) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 8), rail); p.position.set(i, 0.55, z); g.add(p); }
    }
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(18, 0.4, 0.4), new THREE.MeshStandardMaterial({ color: 0x2c2d31, roughness: 0.9 }));
    ledge.position.set(0, 0.2, -5.8); g.add(ledge);
    // Klima üniteleri ve su deposu
    const metal = new THREE.MeshStandardMaterial({ color: 0x8a8d93, metalness: 0.7, roughness: 0.45 });
    [[-7.5, -3.5], [7.2, -3], [-7, 2.5]].forEach(([x, z]) => {
      const u = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 1.0), metal); u.position.set(x, 0.55, z); u.castShadow = true; u.receiveShadow = true; g.add(u);
      const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 20), new THREE.MeshStandardMaterial({ color: 0x222 })); fan.position.set(x, 1.11, z); g.add(fan);
    });
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.4, 24), new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 0.8 }));
    tank.position.set(9, 3.4, -4); g.add(tank);
    for (const [x, z] of [[8, -5], [10, -5], [8, -3], [10, -3]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6), metal); l.position.set(x, 1.1, z); g.add(l); }
    // Neon tabela
    const neon = logoTexture('BAMBAM', 'GECE DÖVÜŞLERİ', '#ff2bd6', 'rgba(0,0,0,0)', 1024, 320);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.9), new THREE.MeshBasicMaterial({ map: neon, transparent: true, toneMapped: false, color: 0xffffff }));
    sign.position.set(-2, 3.6, -6.5); g.add(sign);
    const neonLight = new THREE.PointLight(0xff2bd6, 25, 12); neonLight.position.set(-2, 3.4, -5.5); g.add(neonLight);
    const cyan = new THREE.PointLight(0x22c7ff, 18, 12); cyan.position.set(6, 2.5, -2); g.add(cyan);
    // Şehir silüeti
    const win = canvasTex(256, 512, (x, w, h) => {
      x.fillStyle = '#05070d'; x.fillRect(0, 0, w, h);
      for (let yy = 8; yy < h; yy += 18) for (let xx = 8; xx < w; xx += 16) {
        if (Math.random() < 0.45) { const c = Math.random() < 0.8 ? '255,214,140' : '160,210,255'; x.fillStyle = `rgba(${c},${0.4 + Math.random() * 0.6})`; x.fillRect(xx, yy, 9, 11); }
      }
    }, [1, 1]);
    const bmat = new THREE.MeshStandardMaterial({ color: 0x0b0d14, emissive: 0xffffff, emissiveMap: win, emissiveIntensity: 1.2, roughness: 0.8 });
    const count = [60, 120, 200, 280][q.envDetail] || 120;
    const box = new THREE.BoxGeometry(1, 1, 1);
    const ib = new THREE.InstancedMesh(box, bmat, count);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      const a = (Math.random() - 0.5) * Math.PI * 1.3;
      const d = 25 + Math.random() * 70;
      const hgt = 8 + Math.random() * 45 * (1 - d / 140);
      const wdt = 3 + Math.random() * 6;
      m4.compose(new THREE.Vector3(Math.sin(a) * d, hgt / 2 - 18, -Math.cos(a) * d), new THREE.Quaternion(), new THREE.Vector3(wdt, hgt, wdt));
      ib.setMatrixAt(i, m4);
    }
    g.add(ib);
    // Ay
    const moon = new THREE.Mesh(new THREE.CircleGeometry(4, 32), new THREE.MeshBasicMaterial({ color: 0xdfe8ff, toneMapped: false }));
    moon.position.set(40, 45, -120); moon.lookAt(0, 0, 0); g.add(moon);
    keyLight(g, 0x9bb5ff, 1.6, [-6, 10, 6], q.shadowSize, q.shadows);
    g.add(new THREE.HemisphereLight(0x3a4a8a, 0x0a0a12, 0.55));
    const front = new THREE.SpotLight(0xffe0c0, 25, 25, 0.5, 0.8); front.position.set(0, 6, 9); front.target.position.set(0, 1, 0); g.add(front, front.target);
    // Yağmur
    const rainN = [0, 600, 1200, 2000][q.envDetail] || 600;
    let rain = null;
    if (rainN) {
      const rg = new THREE.BufferGeometry();
      const rp = new Float32Array(rainN * 6);
      for (let i = 0; i < rainN; i++) { const x = (Math.random() - 0.5) * 24, y = Math.random() * 14, z = (Math.random() - 0.5) * 14; rp.set([x, y, z, x + 0.03, y - 0.35, z], i * 6); }
      rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
      rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0x9ab8ff, transparent: true, opacity: 0.35 }));
      g.add(rain);
    }
    return {
      half, ambience: 'city', reverb: 0.1, rimA: 0xff2bd6, rimB: 0x22c7ff, rimI: 2.2,
      fog: { color: 0x0a1024, near: 12, far: 90 },
      grade: { tint: 0xd8e4ff, contrast: 1.14, saturation: 1.15, vignette: 0.5, exposure: 1.05, bloom: 0.8, bloomThreshold: 0.7 },
      update(t, dt) {
        neonLight.intensity = 22 + Math.sin(t * 30) * (Math.random() < 0.03 ? 15 : 1);
        if (rain) {
          const p = rain.geometry.attributes.position;
          for (let i = 0; i < p.count; i += 2) {
            let y = p.getY(i) - dt * 14;
            if (y < 0) y += 14;
            p.setY(i, y); p.setY(i + 1, y - 0.35);
          }
          p.needsUpdate = true;
        }
      },
    };
  },

  gym(g, q) {
    sky(g, 0x8fb4d8, 0xcfe0f0, 0x888888);
    const half = 5.6;
    const wood = canvasTex(1024, 1024, (x, w, h) => {
      const rows = 16;
      for (let r = 0; r < rows; r++) {
        let xx = -Math.random() * 200;
        while (xx < w) {
          const len = 180 + Math.random() * 240;
          const l = 40 + Math.random() * 12;
          x.fillStyle = `hsl(${28 + Math.random() * 6}, ${45 + Math.random() * 10}%, ${l}%)`;
          x.fillRect(xx, r * h / rows, len, h / rows - 2);
          for (let k = 0; k < 14; k++) { x.fillStyle = `rgba(60,30,10,${Math.random() * 0.12})`; x.fillRect(xx, r * h / rows + Math.random() * h / rows, len, 1); }
          xx += len + 2;
        }
      }
    }, [3, 3]);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 14), new THREE.MeshPhysicalMaterial({ map: wood, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.15 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
    // Dövüş minderi
    const mat = new THREE.Mesh(new THREE.BoxGeometry(12, 0.04, 4), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.7 }));
    mat.position.y = 0.0; mat.receiveShadow = true; g.add(mat);
    // Duvarlar ve pencereler
    const wall = new THREE.MeshStandardMaterial({ color: 0xe8e6e0, roughness: 0.9 });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(20, 7), wall); back.position.set(0, 3.5, -6); back.receiveShadow = true; g.add(back);
    const winMat = new THREE.MeshBasicMaterial({ color: 0xdcefff, toneMapped: false });
    for (let i = -3; i <= 3; i++) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 3.0), winMat); w.position.set(i * 2.7, 3.8, -5.98); g.add(w);
      const f = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.1), new THREE.MeshStandardMaterial({ color: 0x222222 })); f.position.set(i * 2.7, 3.8, -5.93); g.add(f);
    }
    // Ayna duvarı
    const mirror = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.4), new THREE.MeshStandardMaterial({ color: 0xb8c4cc, metalness: 1, roughness: 0.03, envMapIntensity: 1.5 }));
    mirror.position.set(-9.9, 1.6, 0); mirror.rotation.y = Math.PI / 2; g.add(mirror);
    const lw = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), wall); lw.position.set(-10, 3.5, 1); lw.rotation.y = Math.PI / 2; g.add(lw);
    const rw = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), wall); rw.position.set(10, 3.5, 1); rw.rotation.y = -Math.PI / 2; g.add(rw);
    // Logo
    const logo = logoTexture('BAMBAM GYM', 'GÜÇ • DİSİPLİN • ONUR', '#d82a2a', 'rgba(0,0,0,0)', 1024, 256);
    const lg = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.25), new THREE.MeshBasicMaterial({ map: logo, transparent: true })); lg.position.set(0, 6.2, -5.95); g.add(lg);
    // Kum torbaları
    const bagMat = new THREE.MeshPhysicalMaterial({ color: 0x7a1010, roughness: 0.45, clearcoat: 0.4 });
    const bags = [];
    for (const [x, z] of [[-7, -3.5], [-4.5, -4.2], [7, -3.5], [4.5, -4.2]]) {
      const pivot = new THREE.Group(); pivot.position.set(x, 6.5, z);
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.5, 6), new THREE.MeshStandardMaterial({ color: 0x999999, metalness: 1, roughness: 0.3 })); chain.position.y = -1.25; pivot.add(chain);
      const bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.2, 6, 16), bagMat); bag.position.y = -3.3; bag.castShadow = true; pivot.add(bag);
      g.add(pivot); bags.push({ pivot, ph: Math.random() * 6 });
    }
    // Dambıl rafı
    const rack = new THREE.Mesh(new THREE.BoxGeometry(3, 0.8, 0.6), new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.6, roughness: 0.5 }));
    rack.position.set(7.5, 0.4, 2.5); rack.rotation.y = -0.3; g.add(rack);
    for (let i = 0; i < 6; i++) {
      const db = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.4, 12), new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.8, roughness: 0.3 }));
      db.rotation.z = Math.PI / 2; db.position.set(6.4 + i * 0.42, 0.9, 2.9 - i * 0.13); g.add(db);
    }
    // Tavan ışıkları
    const panel = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    for (let i = -2; i <= 2; i++) for (const z of [-2, 2]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.35), panel); p.rotation.x = Math.PI / 2; p.position.set(i * 3.5, 6.9, z); g.add(p);
    }
    const gymCrowd = crowd(g, [24, 40, 60, 80][q.envDetail] || 40, i => {
      const r = Math.random();
      if (r < 0.6) return new THREE.Vector3((Math.random() - 0.5) * 14, 0, -3.2 - Math.random() * 2.2);
      const s2 = r < 0.8 ? -1 : 1;
      return new THREE.Vector3(s2 * (7 + Math.random() * 2), 0, (Math.random() - 0.5) * 4);
    }, [0x2a3a6a, 0x6a2a2a, 0x444444, 0x2a5a3a, 0xd0d0d0]);
    keyLight(g, 0xffffff, 2.6, [3, 10, 5], q.shadowSize, q.shadows);
    g.add(new THREE.HemisphereLight(0xfff6ea, 0x6a5a48, 1.0));
    const winLight = new THREE.DirectionalLight(0xcfe6ff, 0.9); winLight.position.set(0, 4, -10); g.add(winLight);
    return {
      half, ambience: 'gym', reverb: 0.35, crowd: gymCrowd, rimA: 0xffe0c0, rimB: 0xc0e0ff, rimI: 1.0,
      fog: { color: 0xd8dde3, near: 18, far: 70 },
      grade: { tint: 0xfff8f0, contrast: 1.05, saturation: 1.05, vignette: 0.3, exposure: 0.95, bloom: 0.3, bloomThreshold: 0.92 },
      update(t) { gymCrowd.update(t); bags.forEach(b => { b.pivot.rotation.z = Math.sin(t * 0.9 + b.ph) * 0.03; b.pivot.rotation.x = Math.sin(t * 0.7 + b.ph) * 0.02; }); },
    };
  },

  club(g, q) {
    sky(g, 0x050303, 0x0a0606, 0x030202);
    const half = 4.6;
    const conc = canvasTex(1024, 1024, (x, w, h) => {
      noiseFill(x, w, h, '#2b2826', 0.15, 25000, 3);
      for (let i = 0; i < 30; i++) {
        x.save(); x.translate(Math.random() * w, Math.random() * h); x.scale(1 + Math.random() * 3, 1);
        const gr = x.createRadialGradient(0, 0, 0, 0, 0, 40 + Math.random() * 60); gr.addColorStop(0, 'rgba(10,6,4,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = gr; x.beginPath(); x.arc(0, 0, 100, 0, 7); x.fill(); x.restore();
      }
      x.strokeStyle = 'rgba(200,30,20,0.5)'; x.lineWidth = 10; x.beginPath(); x.arc(w / 2, h / 2, 330, 0, 7); x.stroke();
    }, [1, 1]);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ map: conc, roughness: 0.85, metalness: 0.05 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
    // Tel örgü kafes
    const fence = canvasTex(128, 128, (x, w, h) => {
      x.clearRect(0, 0, w, h); x.strokeStyle = '#bbbbbb'; x.lineWidth = 5;
      x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w / 2, 0); x.lineTo(w, h / 2); x.lineTo(w / 2, h); x.closePath(); x.stroke();
    }, [30, 6]);
    const fenceMat = new THREE.MeshStandardMaterial({ map: fence, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, metalness: 0.8, roughness: 0.4 });
    const fb = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.2), fenceMat); fb.position.set(0, 1.6, -3.2); g.add(fb);
    for (const s of [-1, 1]) { const fs = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.2), fenceMat); fs.position.set(s * 5.2, 1.6, 0); fs.rotation.y = Math.PI / 2; g.add(fs); }
    for (let i = -7; i <= 7; i += 2.3) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.3, 8), new THREE.MeshStandardMaterial({ color: 0x666666, metalness: 0.9, roughness: 0.4 })); p.position.set(i, 1.65, -3.2); g.add(p); }
    // Tuğla duvar
    const brick = canvasTex(512, 512, (x, w, h) => {
      x.fillStyle = '#2a1a14'; x.fillRect(0, 0, w, h);
      for (let r = 0; r < 16; r++) for (let c = 0; c < 8; c++) {
        x.fillStyle = `hsl(${10 + Math.random() * 8}, ${35 + Math.random() * 15}%, ${16 + Math.random() * 12}%)`;
        x.fillRect(c * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 28);
      }
    }, [5, 2]);
    const bw = new THREE.Mesh(new THREE.PlaneGeometry(24, 8), new THREE.MeshStandardMaterial({ map: brick, roughness: 0.95 })); bw.position.set(0, 4, -8); g.add(bw);
    // Borular
    const pipe = new THREE.MeshStandardMaterial({ color: 0x3a3330, metalness: 0.7, roughness: 0.5 });
    for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 24, 12), pipe); p.rotation.z = Math.PI / 2; p.position.set(0, 6 + i * 0.4, -7.5 + i * 0.3); g.add(p); }
    // Çıplak ampuller
    const bulbs = [];
    for (const [x, z] of [[-2.2, 0], [0, 0.5], [2.2, 0], [0, -2]]) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 3, 4), new THREE.MeshBasicMaterial({ color: 0x111111 })); cord.position.set(x, 5.5, z); g.add(cord);
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffc070, toneMapped: false })); b.position.set(x, 4.0, z); g.add(b);
      const l = new THREE.PointLight(0xffa850, 10, 9, 1.6); l.position.set(x, 3.9, z); g.add(l);
      bulbs.push({ l, b, ph: Math.random() * 10 });
    }
    keyLight(g, 0xffb070, 1.6, [1, 9, 3], q.shadowSize, q.shadows);
    g.add(new THREE.HemisphereLight(0x402820, 0x080404, 0.6));
    const red = new THREE.PointLight(0xff2010, 20, 14); red.position.set(-5, 2, -5); g.add(red);
    const front = new THREE.SpotLight(0xffd0a0, 18, 20, 0.5, 0.8); front.position.set(0, 5, 8); front.target.position.set(0, 1, 0); g.add(front, front.target);
    const n = [60, 120, 180, 260][q.envDetail] || 120;
    const cr = crowd(g, n, i => {
      const side = i % 3;
      if (side === 0) return new THREE.Vector3((Math.random() - 0.5) * 13, 0, -3.8 - Math.random() * 3);
      const s = side === 1 ? -1 : 1;
      return new THREE.Vector3(s * (5.8 + Math.random() * 2.5), 0, (Math.random() - 0.5) * 5);
    }, [0x2a2a2a, 0x3a2a22, 0x1a1a22, 0x4a3a2a]);
    if (q.envDetail >= 1) lightCone(g, new THREE.Vector3(0, 4.2, 0.2), new THREE.Vector3(0, 0, 0.2), 0xffb070, 4.5, 2.2, 0.06);
    return {
      half, ambience: 'club', reverb: 0.5, crowd: cr, rimA: 0xff4a1a, rimB: 0xffb070, rimI: 1.8,
      fog: { color: 0x120806, near: 6, far: 30 },
      grade: { tint: 0xffe2c8, contrast: 1.2, saturation: 0.95, vignette: 0.6, exposure: 1.05, bloom: 0.7, bloomThreshold: 0.75 },
      update(t) {
        cr.update(t);
        bulbs.forEach(b => { const f = Math.random() < 0.01 ? 0.2 : 1; b.l.intensity = (9 + Math.sin(t * 8 + b.ph) * 0.6) * f; });
      },
      particles: 'smoke',
    };
  },

  outdoor(g, q) {
    const skyM = sky(g, 0x2a3f7a, 0xff9a52, 0x6a4a3a, 0xffd28a);
    skyM.material.uniforms.glowDir.value.set(0.4, 0.05, -1).normalize();
    const half = 6;
    const dirt = canvasTex(1024, 1024, (x, w, h) => {
      noiseFill(x, w, h, '#7a5c3e', 0.18, 30000, 3);
      for (let i = 0; i < 200; i++) { x.fillStyle = `rgba(${90 + Math.random() * 40},${70 + Math.random() * 30},${50 + Math.random() * 20},0.8)`; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, 2 + Math.random() * 6, 0, 7); x.fill(); }
    }, [5, 5]);
    const grass = canvasTex(512, 512, (x, w, h) => noiseFill(x, w, h, '#4a6a2a', 0.25, 20000, 4), [20, 20]);
    const field = new THREE.Mesh(new THREE.CircleGeometry(120, 64), new THREE.MeshStandardMaterial({ map: grass, roughness: 0.95 }));
    field.rotation.x = -Math.PI / 2; field.position.y = -0.02; field.receiveShadow = true; g.add(field);
    const arena = new THREE.Mesh(new THREE.CircleGeometry(8, 64), new THREE.MeshStandardMaterial({ map: dirt, roughness: 0.95 }));
    arena.rotation.x = -Math.PI / 2; arena.receiveShadow = true; g.add(arena);
    // Taş halka
    const stone = new THREE.MeshStandardMaterial({ color: 0x777068, roughness: 0.9, flatShading: true });
    for (let i = 0; i < 36; i++) {
      const a = i / 36 * Math.PI * 2;
      const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3 + Math.random() * 0.2, 0), stone);
      s.position.set(Math.cos(a) * 8.2, 0.1, Math.sin(a) * 8.2); s.rotation.set(Math.random(), Math.random(), Math.random()); s.castShadow = true; g.add(s);
    }
    // Dağlar
    const mtn = new THREE.MeshStandardMaterial({ color: 0x3a3048, roughness: 1, flatShading: true });
    for (let i = 0; i < 14; i++) {
      const a = -Math.PI * 0.9 + i / 13 * Math.PI * 0.8 - Math.PI / 2 * 0;
      const d = 70 + Math.random() * 40;
      const geo = new THREE.ConeGeometry(15 + Math.random() * 20, 20 + Math.random() * 30, 7, 3);
      const p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) if (p.getY(k) < 10) p.setX(k, p.getX(k) * (0.8 + Math.random() * 0.4));
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mtn);
      m.position.set(Math.sin(a + Math.PI) * d * -1, 5, -Math.abs(Math.cos(a)) * d - 30);
      g.add(m);
    }
    // Ağaçlar
    const trunk = new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 1 });
    const leaves = new THREE.MeshStandardMaterial({ color: 0x2a4a1e, roughness: 0.9, flatShading: true });
    for (let i = 0; i < 18; i++) {
      const x = (Math.random() - 0.5) * 50, z = -12 - Math.random() * 25;
      if (Math.abs(x) < 3 && z > -14) continue;
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.25, 2.5, 6), trunk); t.position.set(x, 1.25, z); g.add(t);
      const l = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3.5, 7), leaves); l.position.set(x, 3.8, z); l.castShadow = true; g.add(l);
    }
    // Güneş
    const sun = new THREE.Mesh(new THREE.CircleGeometry(6, 32), new THREE.MeshBasicMaterial({ color: 0xffe0a0, toneMapped: false }));
    sun.position.set(55, 9, -150); sun.lookAt(0, 0, 0); g.add(sun);
    // Meşaleler
    const torches = [];
    for (const x of [-8.5, 8.5]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 8), trunk); pole.position.set(x, 1.1, -2); g.add(pole);
      const fire = new THREE.PointLight(0xff7a2a, 12, 8); fire.position.set(x, 2.4, -2); g.add(fire);
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffa040, toneMapped: false })); flame.position.set(x, 2.35, -2); flame.scale.y = 1.6; g.add(flame);
      torches.push({ fire, flame, ph: Math.random() * 10 });
    }
    const outCrowd = crowd(g, [30, 50, 80, 110][q.envDetail] || 50, i => {
      const a = -Math.PI * (0.1 + Math.random() * 0.8);
      const d = 9.2 + Math.random() * 3;
      return new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d);
    }, [0x5a3a2a, 0x3a4a2a, 0x6a5a3a, 0x2a2a3a, 0x8a2a1a]);
    keyLight(g, 0xffc890, 3.0, [12, 6, -8], q.shadowSize, q.shadows);
    g.add(new THREE.HemisphereLight(0x8aa0e0, 0x5a3a20, 0.85));
    const fill = new THREE.DirectionalLight(0x8090ff, 0.5); fill.position.set(-5, 4, 8); g.add(fill);
    return {
      half, ambience: 'wind', reverb: 0.05, crowd: outCrowd, rimA: 0xffb060, rimB: 0x8090ff,
      fog: { color: 0xd08a6a, near: 30, far: 160 },
      grade: { tint: 0xffefd8, contrast: 1.08, saturation: 1.15, vignette: 0.35, exposure: 1.0, bloom: 0.5, bloomThreshold: 0.85 },
      update(t) { outCrowd.update(t); torches.forEach(tr => { tr.fire.intensity = 10 + Math.sin(t * 13 + tr.ph) * 2 + Math.random() * 2; tr.flame.scale.y = 1.4 + Math.sin(t * 17 + tr.ph) * 0.3; }); },
      particles: 'embers',
    };
  },

  cinematic(g, q) {
    sky(g, 0x05020f, 0x150a2e, 0x020108, 0x6a2aff);
    const half = 5.2;
    // Yıldızlar
    const sg = new THREE.BufferGeometry();
    const sp = new Float32Array(1500 * 3);
    for (let i = 0; i < 1500; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(150); v.y = Math.abs(v.y) * 0.9 - 10; sp.set([v.x, v.y, v.z], i * 3); }
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    g.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.5, sizeAttenuation: true, transparent: true, opacity: 0.8 })));
    // Platform
    const rune = canvasTex(1024, 1024, (x, w, h) => {
      x.fillStyle = '#0c0a14'; x.fillRect(0, 0, w, h);
      x.translate(w / 2, h / 2);
      for (let r = 0; r < 5; r++) { x.strokeStyle = `rgba(170,110,255,${0.25 + r * 0.12})`; x.lineWidth = 3 + r; x.beginPath(); x.arc(0, 0, 120 + r * 85, 0, 7); x.stroke(); }
      x.font = 'bold 36px serif'; x.fillStyle = 'rgba(200,160,255,0.9)';
      const sy = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
      for (let i = 0; i < 48; i++) { x.save(); x.rotate(i / 48 * Math.PI * 2); x.fillText(sy[i % sy.length], 0, -410); x.restore(); }
      for (let i = 0; i < 6; i++) { x.save(); x.rotate(i / 6 * Math.PI * 2); x.strokeStyle = 'rgba(170,110,255,0.5)'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -120); x.lineTo(0, -460); x.stroke(); x.restore(); }
    }, [1, 1]);
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(7, 5.5, 1.2, 64), [
      new THREE.MeshStandardMaterial({ color: 0x1a1426, metalness: 0.7, roughness: 0.35 }),
      new THREE.MeshPhysicalMaterial({ map: rune, emissive: 0xffffff, emissiveMap: rune, emissiveIntensity: 0.7, metalness: 0.6, roughness: 0.25, clearcoat: 1 }),
      new THREE.MeshStandardMaterial({ color: 0x0a0812 }),
    ]);
    plat.position.y = -0.6; plat.receiveShadow = true; g.add(plat);
    const edge = new THREE.Mesh(new THREE.TorusGeometry(7, 0.05, 8, 128), new THREE.MeshBasicMaterial({ color: 0xb07aff, toneMapped: false }));
    edge.rotation.x = Math.PI / 2; edge.position.y = 0.01; g.add(edge);
    // Enerji sütunları
    const pillars = [];
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + Math.PI / 6;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 5, 6), new THREE.MeshStandardMaterial({ color: 0x18122a, metalness: 0.8, roughness: 0.3 }));
      p.position.set(Math.cos(a) * 8.5, 1.5, Math.sin(a) * 8.5 - 1); g.add(p);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5.2, 8), new THREE.MeshBasicMaterial({ color: 0xc090ff, toneMapped: false }));
      core.position.copy(p.position); g.add(core);
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.4), new THREE.MeshBasicMaterial({ color: 0xe0c8ff, toneMapped: false }));
      crystal.position.set(p.position.x, 4.6, p.position.z); g.add(crystal);
      pillars.push({ crystal, ph: i });
    }
    // Süzülen kayalar
    const rocks = [];
    const rm = new THREE.MeshStandardMaterial({ color: 0x2a2236, roughness: 0.9, flatShading: true });
    for (let i = 0; i < 16; i++) {
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5 + Math.random() * 1.5, 0), rm);
      r.position.set((Math.random() - 0.5) * 50, -3 + Math.random() * 14, -12 - Math.random() * 30);
      g.add(r); rocks.push({ r, ph: Math.random() * 6, sp: 0.2 + Math.random() * 0.4 });
    }
    keyLight(g, 0xe8d8ff, 2.4, [4, 10, 6], q.shadowSize, q.shadows);
    g.add(new THREE.HemisphereLight(0x6a4aaa, 0x0a0418, 0.6));
    const under = new THREE.PointLight(0xa070ff, 25, 12); under.position.set(0, 0.5, 2); g.add(under);
    const rimA = new THREE.SpotLight(0xff3a9a, 50, 25, 0.5, 0.6); rimA.position.set(-6, 5, -5); rimA.target.position.set(0, 1, 0); g.add(rimA, rimA.target);
    const rimB = new THREE.SpotLight(0x3ab0ff, 50, 25, 0.5, 0.6); rimB.position.set(6, 5, -5); rimB.target.position.set(0, 1, 0); g.add(rimB, rimB.target);
    return {
      half, ambience: 'void', reverb: 0.6, rimA: 0xff3a9a, rimB: 0x3ab0ff, rimI: 2.2,
      fog: { color: 0x0a0618, near: 20, far: 120 },
      grade: { tint: 0xf4eaff, contrast: 1.12, saturation: 1.2, vignette: 0.5, exposure: 1.0, bloom: 0.9, bloomThreshold: 0.65 },
      update(t) {
        pillars.forEach(p => { p.crystal.rotation.y = t + p.ph; p.crystal.position.y = 4.6 + Math.sin(t * 1.5 + p.ph) * 0.15; });
        rocks.forEach(r => { r.r.position.y += Math.sin(t * r.sp + r.ph) * 0.004; r.r.rotation.x += 0.002; r.r.rotation.y += 0.003; });
        edge.material.color.setHSL(0.75 + Math.sin(t * 0.5) * 0.05, 1, 0.65);
      },
      particles: 'motes',
    };
  },
};

export function buildArena(id, quality) {
  const group = new THREE.Group();
  group.name = 'arena-' + id;
  const builder = BUILDERS[id] || BUILDERS.pro;
  const info = builder(group, quality);
  info.id = id;
  info.group = group;
  info.dispose = () => {
    group.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map) m.map.dispose(); if (m.emissiveMap) m.emissiveMap.dispose(); m.dispose(); });
    });
  };
  return info;
}
