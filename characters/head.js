// Prosedürel 3D kafa: göz çukurları, burun, elmacık, dudak, çene heykeli + göz küreleri, kaşlar,
// telli (katmanlı) saç ve sakal. Her karakterin "face" parametreleriyle farklı bir yüz oluşur.
import * as THREE from 'three';

const DEF_FACE = {
  jaw: 1.0,        // çene genişliği
  chin: 1.0,       // çene öne çıkıklığı
  nose: 1.0,       // burun uzunluğu/çıkıklığı
  noseW: 1.0,      // burun genişliği
  brow: 1.0,       // kaş kemiği
  cheek: 1.0,      // elmacık kemiği
  lips: 1.0,       // dudak dolgunluğu
  eyes: 1.0,       // göz büyüklüğü
  eyeColor: '#3a2618',
  skull: 1.0,      // kafatası genişliği
  ears: 1.0,
  female: false,
};

const g2 = (x, y, cx, cy, sx, sy) => { const dx = (x - cx) / sx, dy = (y - cy) / sy; return Math.exp(-(dx * dx + dy * dy)); };
const sstep = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// Birim küre üzerindeki bir nokta için yüz yer değiştirmesi (normal yönünde) ve renk çarpanı
function sculpt(x, y, z, F) {
  const front = sstep(-0.05, 0.55, z);
  let d = 0;
  // Kafatası: arka-üst dolgun, şakaklar hafif içe
  d += 0.04 * sstep(0.2, 0.9, y) * (1 - front) * (F.skull - 0.9);
  d -= 0.035 * g2(Math.abs(x), y, 0.78, 0.18, 0.16, 0.22) * front;
  // Göz çukurları
  for (const s of [-1, 1]) {
    d -= 0.07 * g2(x, y, s * 0.31, 0.1, 0.17 * F.eyes, 0.11) * front;
    // Kaş kemiği
    d += 0.05 * F.brow * g2(x, y, s * 0.3, 0.27, 0.24, 0.07) * front;
    // Elmacık kemikleri
    d += 0.045 * F.cheek * g2(x, y, s * 0.5, -0.08, 0.16, 0.12) * front;
    // Burun kanatları
    d += 0.05 * F.noseW * g2(x, y, s * 0.085 * F.noseW, -0.2, 0.06, 0.06) * front;
  }
  // Burun sırtı ve ucu
  const bridge = sstep(0.18, -0.2, y) * (1 - sstep(-0.22, -0.3, y));
  d += F.nose * (0.045 + 0.13 * sstep(0.12, -0.18, y)) * bridge * Math.exp(-(x * x) / (0.0045 * F.noseW * F.noseW)) * front;
  d += 0.06 * F.nose * g2(x, y, 0, -0.19, 0.08 * F.noseW, 0.06) * front;
  // Dudaklar ve ağız çizgisi
  d += 0.05 * F.lips * g2(x, y, 0, -0.37, 0.2, 0.045) * front;
  d += 0.055 * F.lips * g2(x, y, 0, -0.47, 0.18, 0.05) * front;
  d -= 0.022 * g2(x, y, 0, -0.42, 0.2, 0.012) * front;
  // Burun-dudak oluğu ve çene çukuru
  d -= 0.02 * g2(x, y, 0, -0.3, 0.04, 0.05) * front;
  d -= 0.02 * g2(x, y, 0, -0.56, 0.12, 0.03) * front;
  // Çene
  d += 0.08 * F.chin * g2(x, y, 0, -0.68, 0.22, 0.1) * front;
  return d;
}

function tintAt(x, y, z, F) {
  const front = sstep(-0.05, 0.55, z);
  // dudak rengi, yanak kızarıklığı, göz altı
  const lip = (g2(x, y, 0, -0.37, 0.19, 0.035) + g2(x, y, 0, -0.47, 0.17, 0.04)) * front;
  const blush = (g2(x, y, 0.45, -0.15, 0.16, 0.12) + g2(x, y, -0.45, -0.15, 0.16, 0.12)) * front;
  const under = (g2(x, y, 0.3, 0.0, 0.12, 0.04) + g2(x, y, -0.3, 0.0, 0.12, 0.04)) * front;
  const nose = g2(x, y, 0, -0.18, 0.08, 0.06) * front;
  let r = 1, g = 1, b = 1;
  r -= lip * 0.05; g -= lip * 0.3; b -= lip * 0.25;
  g -= blush * 0.08; b -= blush * 0.06;
  r -= under * 0.12; g -= under * 0.12; b -= under * 0.08;
  g -= nose * 0.06; b -= nose * 0.05;
  return [Math.max(0, r), Math.max(0, g), Math.max(0, b)];
}

// Saç / sakal bölgeleri (birim küre koordinatlarında)
function inScalp(x, y, z, style) {
  if (style === 'bald') return false;
  const hairline = z > 0.3 ? 0.5 - (style === 'buzz' ? 0.0 : 0.05) : z > -0.2 ? 0.2 : -0.35;
  if (style === 'mohawk') return Math.abs(x) < 0.18 && y > (z > 0 ? 0.45 : -0.2);
  if (Math.abs(x) > 0.82 && y < 0.35 && y > -0.25 && z > -0.3) return false; // kulak çevresi
  return y > hairline - (z < 0 ? 0.15 : 0);
}
function inBeard(x, y, z, style) {
  if (!style || style === 'none') return false;
  if (z < -0.25) return false;
  const lipZone = Math.abs(x) < 0.24 && y < -0.33 && y > -0.52;
  if (style === 'goatee') return Math.abs(x) < 0.25 && y < -0.5 && z > 0.3;
  if (style === 'mustache') return Math.abs(x) < 0.3 && y < -0.28 && y > -0.36 && z > 0.5;
  const cheekLine = -0.2 - 0.12 * (1 - Math.abs(x)) + (style === 'full' ? 0.08 : 0);
  if (lipZone && !(y > -0.36 && y < -0.29)) return false; // dudakları açık bırak, bıyık kalsın
  return y < cheekLine && Math.abs(x) < 0.95;
}

let strandTex = null;
function strandTexture() {
  if (strandTex) return strandTex;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  const img = x.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    // alphaMap yeşil kanalı okur: rastgele tel yoğunluğu RGB'ye yazılır
    const v = Math.floor(Math.random() * 255);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  strandTex = new THREE.CanvasTexture(c);
  strandTex.wrapS = strandTex.wrapT = THREE.RepeatWrapping;
  strandTex.magFilter = THREE.NearestFilter;
  strandTex.minFilter = THREE.NearestFilter;
  strandTex.generateMipmaps = false;
  return strandTex;
}

// Katmanlı saç: aynı bölgenin giderek büyüyen ve seyrelen kabukları → yumuşak, telli görünüm
function shellLayers(baseGeo, unitPos, filterFn, layers, thickness, color, density, extraScale = null, baseColor = null, solidBase = true) {
  const pos = baseGeo.attributes.position, idx = baseGeo.index.array, up = unitPos;
  const keep = [];
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    const cx = (up.getX(a) + up.getX(b) + up.getX(c)) / 3, cy = (up.getY(a) + up.getY(b) + up.getY(c)) / 3, cz = (up.getZ(a) + up.getZ(b) + up.getZ(c)) / 3;
    if (filterFn(cx, cy, cz)) keep.push(a, b, c);
  }
  const group = new THREE.Group();
  if (!keep.length) return group;
  const sub = new THREE.BufferGeometry();
  sub.setAttribute('position', pos.clone());
  sub.setAttribute('normal', baseGeo.attributes.normal.clone());
  // UV: küresel açılarla, telleri yoğunlaştırmak için yüksek tekrar
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const X = up.getX(i), Y = up.getY(i), Z = up.getZ(i);
    uv[i * 2] = (Math.atan2(X, Z) / (Math.PI * 2) + 0.5) * 18;
    uv[i * 2 + 1] = (Math.acos(Math.max(-1, Math.min(1, Y / Math.hypot(X, Y, Z)))) / Math.PI) * 9;
  }
  sub.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  sub.setIndex(keep);
  const tex = strandTexture();
  for (let L = 0; L < layers; L++) {
    const t = L / Math.max(1, layers - 1);
    const base = L === 0 && solidBase;
    const col = base && baseColor ? new THREE.Color(baseColor) : new THREE.Color(color).multiplyScalar(0.7 + t * 0.5);
    const mat = new THREE.MeshStandardMaterial({
      color: col, roughness: 0.6 + 0.2 * (1 - t), metalness: 0,
      alphaMap: tex, alphaTest: base ? 0.0 : density + t * (1 - density) * 0.85,
      transparent: false, side: base ? THREE.FrontSide : THREE.DoubleSide,
    });
    const m = new THREE.Mesh(sub, mat);
    const s = 1 + thickness * (0.15 + t);
    if (extraScale) m.scale.set(s * extraScale[0], s * extraScale[1], s * extraScale[2]);
    else m.scale.setScalar(s);
    m.castShadow = L === 0;
    group.add(m);
  }
  return group;
}

function irisTexture(color) {
  // Küre UV'si 2:1 olduğundan doku 256x128; iris ortada (u=0.5, v=0.5)
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#efe9e2'; x.fillRect(0, 0, 256, 128);
  const col = new THREE.Color(color);
  const cx = 128, cy = 64, R = 23;
  for (let i = 0; i < 10; i++) {
    x.strokeStyle = 'rgba(190,70,70,0.22)'; x.lineWidth = 0.7;
    const a = Math.random() * Math.PI * 2;
    x.beginPath(); x.moveTo(cx + Math.cos(a) * 70, cy + Math.sin(a) * 40); x.quadraticCurveTo(cx + Math.cos(a + 0.3) * 45, cy + Math.sin(a + 0.3) * 32, cx + Math.cos(a) * (R + 2), cy + Math.sin(a) * (R + 2)); x.stroke();
  }
  const g = x.createRadialGradient(cx, cy, 2, cx, cy, R);
  g.addColorStop(0, '#030303'); g.addColorStop(0.36, '#030303');
  g.addColorStop(0.4, '#' + col.clone().multiplyScalar(0.55).getHexString());
  g.addColorStop(0.82, '#' + col.getHexString());
  g.addColorStop(1, '#120c08');
  x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.fill();
  for (let i = 0; i < 50; i++) {
    const a = Math.random() * Math.PI * 2;
    x.strokeStyle = `rgba(255,255,255,${Math.random() * 0.12})`;
    x.beginPath(); x.moveTo(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9); x.lineTo(cx + Math.cos(a) * (R - 1), cy + Math.sin(a) * (R - 1)); x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function white(geo) {
  const n = geo.attributes.position.count;
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  return geo;
}

// Ana fonksiyon: kafa grubunu üretir. hr = kafa yarıçapı (metre)
export function buildHead(def, hr, skinMat) {
  const F = Object.assign({}, DEF_FACE, def.face || {});
  const group = new THREE.Group();
  const SX = 0.88 * F.skull * (F.female ? 0.94 : 1), SY = 1.1, SZ = 1.02;

  const geo = new THREE.SphereGeometry(1, 72, 56);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    let { x, y, z } = v;
    // Çene ve alt yüz daralması
    if (y < -0.1) {
      const k = sstep(-0.1, -1.0, y);
      const jw = 1 - k * (0.32 - (F.jaw - 1) * 0.35);
      x *= jw;
      z *= 1 - k * 0.18;
      if (z > 0) z += k * 0.08 * F.chin;
    }
    // Ense
    if (z < 0 && y < 0) z *= 1 - 0.1 * sstep(0, -0.8, y);
    const d = sculpt(v.x, v.y, v.z, F);
    const n = new THREE.Vector3(x, y, z).normalize();
    x += n.x * d; y += n.y * d; z += n.z * d;
    pos.setXYZ(i, x, y, z);
    const c = tintAt(v.x, v.y, v.z, F);
    colors[i * 3] = c[0]; colors[i * 3 + 1] = c[1]; colors[i * 3 + 2] = c[2];
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.scale(SX * hr, SY * hr, SZ * hr);

  // Heykellenmiş yüzeyde (x,y) birim koordinatındaki ön noktayı döndürür
  const surf = (ux, uy, out = 0) => {
    const z0 = Math.sqrt(Math.max(0, 1 - ux * ux - uy * uy));
    const d = sculpt(ux, uy, z0, F) + out;
    return new THREE.Vector3(ux * (1 + d) * SX * hr, uy * (1 + d) * SY * hr, z0 * (1 + d) * SZ * hr);
  };
  const unitGeo = new THREE.SphereGeometry(1, 72, 56);

  const headMat = skinMat.clone();
  headMat.vertexColors = true;
  const head = new THREE.Mesh(geo, headMat);
  head.castShadow = true; head.receiveShadow = true;
  group.add(head);

  // Kulaklar
  const earGeo = white(new THREE.SphereGeometry(1, 16, 12));
  earGeo.scale(0.07 * hr * F.ears, 0.24 * hr * F.ears, 0.15 * hr * F.ears);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, headMat);
    ear.position.set(s * SX * hr * 0.92, -0.02 * hr, -0.06 * hr);
    ear.rotation.y = s * 0.35;
    ear.castShadow = true;
    group.add(ear);
    const lobe = new THREE.Mesh(white(new THREE.TorusGeometry(0.11 * hr * F.ears, 0.035 * hr, 8, 16, Math.PI * 1.4)), headMat);
    lobe.position.copy(ear.position); lobe.position.x += s * 0.02 * hr; lobe.rotation.set(0, s * 1.2, 1.2);
    group.add(lobe);
  }

  // Gözler
  const eyeR = 0.115 * hr * F.eyes;
  const eyeMat = new THREE.MeshPhysicalMaterial({ map: irisTexture(F.eyeColor), roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 });
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(eyeR, 24, 16), eyeMat);
    // dokunun ortası (iris) +Z'ye baksın
    e.rotation.y = -Math.PI / 2;
    const sp = surf(s * 0.31, 0.1, 0);
    e.position.set(sp.x, sp.y, sp.z - eyeR * 0.72);
    group.add(e);
    eyes.push(e);
    // Göz kapağı (üst): gözün üstünü örten deri kabuk → doğal bakış
    const lid = new THREE.Mesh(white(new THREE.SphereGeometry(eyeR * 1.12, 20, 12, 0, Math.PI * 2, 0, Math.PI * (F.female ? 0.33 : 0.36))), headMat);
    lid.position.copy(e.position);
    lid.rotation.x = 0.22;
    group.add(lid);
    const low = new THREE.Mesh(white(new THREE.SphereGeometry(eyeR * 1.08, 20, 10, 0, Math.PI * 2, Math.PI * 0.72, Math.PI * 0.28)), headMat);
    low.position.copy(e.position);
    low.rotation.x = -0.2;
    group.add(low);
  }

  // Kaşlar
  const browMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(def.hair || '#1a1412').multiplyScalar(0.8), roughness: 0.8 });
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const xx = s * (0.12 + t * 0.32);
      const yy = 0.27 + Math.sin(t * Math.PI) * 0.05 - t * (F.female ? 0.0 : 0.03);
      pts.push(surf(xx, yy, 0.012));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const bg = new THREE.TubeGeometry(curve, 12, (F.female ? 0.018 : 0.028) * hr * (def.face && def.face.browThick || 1), 6, false);
    const brow = new THREE.Mesh(bg, browMat);
    group.add(brow);
  }

  // Saç
  const hairGroup = new THREE.Group();
  group.add(hairGroup);
  const style = def.hairStyle || 'short';
  const baseSphere = geo;
  const upos = unitGeo.attributes.position;
  const filt = fn => fn;
  if (style !== 'bald') {
    const thick = { buzz: 0.025, short: 0.07, afro: 0.38, long: 0.08, mohawk: 0.22, bun: 0.07, ponytail: 0.07 }[style] || 0.07;
    const layers = { buzz: 3, short: 8, afro: 12, long: 8, mohawk: 10, bun: 8, ponytail: 8 }[style] || 8;
    const scalp = new THREE.Color(def.skin || '#c08a68').lerp(new THREE.Color(def.hair || '#1a1412'), style === 'buzz' ? 0.55 : 0.8);
    const hs = shellLayers(baseSphere, upos, filt((x, y, z) => inScalp(x, y, z, style)), layers, thick, def.hair || '#1a1412', style === 'buzz' ? 0.5 : 0.3,
      style === 'afro' ? [1.05, 1.08, 1.05] : style === 'mohawk' ? [0.75, 1.12, 1.0] : null, scalp);
    hairGroup.add(hs);
    if (style === 'long' || style === 'ponytail') {
      const hm = new THREE.MeshStandardMaterial({ color: def.hair, roughness: 0.6, bumpMap: strandTexture(), bumpScale: 2 });
      if (style === 'long') {
        const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.75 * hr, 1.3 * hr, 6, 16), hm);
        back.scale.set(1.15, 1, 0.45); back.position.set(0, -0.75 * hr, -0.62 * hr);
        back.castShadow = true; hairGroup.add(back);
      } else {
        const tie = new THREE.Mesh(new THREE.TorusGeometry(0.12 * hr, 0.05 * hr, 8, 16), new THREE.MeshStandardMaterial({ color: def.trim || '#222', roughness: 0.4 }));
        tie.position.set(0, 0.2 * hr, -1.05 * hr); group.add(tie);
        const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.17 * hr, 1.4 * hr, 6, 12), hm);
        tail.position.set(0, -0.55 * hr, -1.15 * hr); tail.rotation.x = 0.25; tail.castShadow = true;
        hairGroup.add(tail);
      }
    }
    if (style === 'bun') {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.32 * hr, 16, 12), new THREE.MeshStandardMaterial({ color: def.hair, roughness: 0.6, bumpMap: strandTexture(), bumpScale: 2 }));
      bun.position.set(0, 0.75 * hr, -0.75 * hr); hairGroup.add(bun);
    }
  }
  // Sakal
  if (def.beard && def.beard !== 'none') {
    const thick = { stubble: 0.01, short: 0.045, full: 0.11, goatee: 0.07, mustache: 0.05 }[def.beard] || 0.05;
    const layers = def.beard === 'stubble' ? 2 : def.beard === 'full' ? 8 : 6;
    const bc = def.beardColor || def.hair || '#1a1412';
    const shade = new THREE.Color(def.skin || '#c08a68').lerp(new THREE.Color(bc), def.beard === 'stubble' ? 0.28 : def.beard === 'full' ? 0.75 : 0.5);
    const bs = shellLayers(baseSphere, upos, filt((x, y, z) => inBeard(x, y, z, def.beard)), layers, thick, bc, def.beard === 'stubble' ? 0.72 : 0.42, null, shade, true);
    hairGroup.add(bs);
  }

  // Doğal görünüm için gözleri sabit bir noktaya yönelt
  return {
    group, head, headMat, eyes, hairGroup,
    setVisible(v) { group.visible = v; },
    dispose() {
      group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== skinMat) o.material.dispose && o.material.dispose(); });
      unitGeo.dispose();
    },
  };
}
