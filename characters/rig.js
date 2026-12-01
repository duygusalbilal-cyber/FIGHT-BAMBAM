// İnsan karakter modeli: eklem hiyerarşisi + kas formlu gövde parçaları + fotoğraf yüz projeksiyonu
import * as THREE from 'three';
import { buildHead } from './head.js';

// Kas şişkinliği olan uzuv profili (lathe). Eklem noktası tepede (y=0), uzuv -Y yönünde uzanır.
function muscleProfile(len, r0, r1, bulge = 0, bulgeAt = 0.35, bulgeW = 0.35, segs = 18) {
  const pts = [];
  const capTop = r0 * 0.85;
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * Math.PI / 2;
    pts.push(new THREE.Vector2(Math.sin(a) * r0, capTop * Math.cos(a)));
  }
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    let r = r0 + (r1 - r0) * t;
    const d = (t - bulgeAt) / bulgeW;
    r += bulge * Math.exp(-d * d * 2.2);
    pts.push(new THREE.Vector2(r, -len * t));
  }
  const capBot = r1 * 0.85;
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * Math.PI / 2;
    pts.push(new THREE.Vector2(Math.cos(a) * r1, -len - capBot * Math.sin(a)));
  }
  pts[pts.length - 1].x = 0.0001;
  pts[0].x = 0.0001;
  return pts;
}

function lathe(pts, mat, sx = 1, sz = 1, radial = 20) {
  // LatheGeometry dış yüzeyler için noktaları aşağıdan yukarıya bekler
  if (pts[0].y > pts[pts.length - 1].y) pts = pts.slice().reverse();
  const g = new THREE.LatheGeometry(pts, radial);
  g.scale(sx, 1, sz);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

function ellip(rx, ry, rz, mat, seg = 24) {
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75));
  g.scale(rx, ry, rz);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

function joint(name, parent, x, y, z) {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

// Kumaş için ince örgü dokusu
let fabricTex = null;
function fabricTexture() {
  if (fabricTex) return fabricTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#808080'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 128; i += 2) {
    x.fillStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.05})`; x.fillRect(0, i, 128, 1);
    x.fillStyle = `rgba(0,0,0,${0.05 + Math.random() * 0.05})`; x.fillRect(i, 0, 1, 128);
  }
  fabricTex = new THREE.CanvasTexture(c);
  fabricTex.wrapS = fabricTex.wrapT = THREE.RepeatWrapping;
  fabricTex.repeat.set(4, 4);
  return fabricTex;
}

// Cilt: gözenek kabartması ve hafif pürüzlülük değişimi
let skinBump = null;
function skinBumpTexture() {
  if (skinBump) return skinBump;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    const v = Math.random() < 0.6 ? 60 : 170;
    x.fillStyle = `rgba(${v},${v},${v},${0.15 + Math.random() * 0.25})`;
    const r = 0.4 + Math.random() * 1.1;
    x.beginPath(); x.arc(Math.random() * 256, Math.random() * 256, r, 0, 7); x.fill();
  }
  skinBump = new THREE.CanvasTexture(c);
  skinBump.wrapS = skinBump.wrapT = THREE.RepeatWrapping;
  skinBump.repeat.set(6, 6);
  return skinBump;
}

let hairTex = null;
function hairTexture() {
  if (hairTex) return hairTex;
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#7a7a7a'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const px = Math.random() * 256, py = Math.random() * 256, l = 6 + Math.random() * 18;
    const v = 90 + Math.random() * 120;
    x.strokeStyle = `rgba(${v},${v},${v},0.55)`; x.lineWidth = 0.6 + Math.random();
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + (Math.random() - 0.5) * 3, py + l); x.stroke();
  }
  hairTex = new THREE.CanvasTexture(c);
  hairTex.wrapS = hairTex.wrapT = THREE.RepeatWrapping;
  hairTex.repeat.set(3, 2);
  return hairTex;
}

// Yüz geometrisi: kafanın ön yarısına oturan, düzlemsel (önden) UV projeksiyonlu kabuk.
// Birim küre koordinatlarında projeksiyon çerçevesi (ölçeklemeden önce)
export const FACE_PROJ = { W: 0.78, T: 0.95, B: -0.95 };
function faceGeometry(r) {
  const g = new THREE.SphereGeometry(r * 1.012, 56, 48, Math.PI / 2 - 1.25, 2.5, 0.22, 2.55);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    uv.setXY(i, 0.5 + x / (2 * FACE_PROJ.W), (y - FACE_PROJ.B) / (FACE_PROJ.T - FACE_PROJ.B));
  }
  uv.needsUpdate = true;
  return g;
}

export function buildFighterModel(def) {
  const root = new THREE.Group();
  root.name = 'fighter-' + def.id;
  const J = {};
  const H = def.height || 1.0;
  const B = def.build || 1.0; // kas kütlesi
  const FEM = !!def.female;
  const topStyle = def.topStyle || (def.top ? 'tank' : null);

  const skin = new THREE.MeshPhysicalMaterial({
    color: def.skin, roughness: 0.5, metalness: 0,
    sheen: 0.45, sheenRoughness: 0.55, sheenColor: new THREE.Color(0xff8a70),
    clearcoat: 0.08, clearcoatRoughness: 0.45,
    bumpMap: skinBumpTexture(), bumpScale: 0.35,
  });
  const fab = fabricTexture();
  const shorts = new THREE.MeshPhysicalMaterial({ color: def.shorts, roughness: 0.75, sheen: 1, sheenColor: new THREE.Color(def.shortsSheen || 0xffffff), sheenRoughness: 0.4, bumpMap: fab, bumpScale: 0.6 });
  const trim = new THREE.MeshStandardMaterial({ color: def.trim, roughness: 0.35, metalness: 0.2, emissive: def.trim, emissiveIntensity: 0.25 });
  const top = def.top ? new THREE.MeshPhysicalMaterial({ color: def.top, roughness: 0.72, sheen: 0.35, sheenColor: new THREE.Color(0x667088), bumpMap: fab, bumpScale: 0.4 }) : skin;
  const glove = new THREE.MeshPhysicalMaterial({ color: def.gloves, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const wrap = new THREE.MeshStandardMaterial({ color: def.wraps || 0xf2f2f2, roughness: 0.85, bumpMap: fab, bumpScale: 0.5 });
  const shoe = new THREE.MeshPhysicalMaterial({ color: def.shoes || 0x1a1a1a, roughness: 0.45, clearcoat: 0.3 });
  const hairMat = new THREE.MeshStandardMaterial({ color: def.hair, roughness: 0.62, metalness: 0.0, bumpMap: hairTexture(), bumpScale: 1.2, map: hairTexture() });

  const mats = { skin, shorts, trim, top, glove, wrap, shoe, hair: hairMat };

  // ---- Eklemler ----
  const hipsY = 0.98 * H;
  J.hips = joint('hips', root, 0, hipsY, 0);
  J.spine = joint('spine', J.hips, 0, 0.11 * H, 0);
  J.chest = joint('chest', J.spine, 0, 0.21 * H, 0);
  J.neck = joint('neck', J.chest, 0, 0.25 * H, 0);
  J.head = joint('head', J.neck, 0, 0.09 * H, 0.01);
  const shX = (FEM ? 0.165 : 0.19) * B;
  J.uArmL = joint('uArmL', J.chest, shX, 0.2 * H, -0.01);
  J.fArmL = joint('fArmL', J.uArmL, 0, -0.29 * H, 0);
  J.handL = joint('handL', J.fArmL, 0, -0.26 * H, 0);
  J.uArmR = joint('uArmR', J.chest, -shX, 0.2 * H, -0.01);
  J.fArmR = joint('fArmR', J.uArmR, 0, -0.29 * H, 0);
  J.handR = joint('handR', J.fArmR, 0, -0.26 * H, 0);
  J.thighL = joint('thighL', J.hips, 0.1, -0.05 * H, 0);
  J.shinL = joint('shinL', J.thighL, 0, -0.44 * H, 0);
  J.footL = joint('footL', J.shinL, 0, -0.44 * H, 0);
  J.thighR = joint('thighR', J.hips, -0.1, -0.05 * H, 0);
  J.shinR = joint('shinR', J.thighR, 0, -0.44 * H, 0);
  J.footR = joint('footR', J.shinR, 0, -0.44 * H, 0);
  for (const k in J) J[k].rotation.order = 'YXZ';

  // ---- Gövde ----
  const pelvis = lathe(muscleProfile(0.2 * H, 0.15 * B * (FEM ? 1.08 : 1), 0.165 * B * (FEM ? 1.1 : 1), 0.01, 0.6), shorts, FEM ? 1.15 : 1.08, 0.76);
  pelvis.position.y = 0.09 * H; J.hips.add(pelvis);
  const band = lathe([new THREE.Vector2(0.158 * B, 0.03), new THREE.Vector2(0.162 * B, 0), new THREE.Vector2(0.158 * B, -0.035)], trim, 1.08, 0.75);
  band.position.y = 0.1 * H; J.hips.add(band);

  const abMat = topStyle === 'tank' ? top : skin;
  const abdomen = lathe(muscleProfile(0.2 * H, 0.155 * B * (FEM ? 0.92 : 1), 0.15 * B * (FEM ? 0.88 : 1), 0.006 * B, 0.5), abMat, 1.06, 0.72);
  abdomen.position.y = 0.22 * H; J.spine.add(abdomen);
  // Karın kası çizgileri (sadece çıplak gövdede)
  if (abMat === skin) {
    for (let r = 0; r < (FEM ? 2 : 3); r++) for (let s = -1; s <= 1; s += 2) {
      const ab = ellip(0.036 * B, 0.03, 0.02, skin, 12);
      ab.position.set(s * 0.037 * B, 0.04 + r * 0.055, 0.1 * B);
      J.spine.add(ab);
    }
  }

  const chestPts = [];
  const cH = 0.3 * H;
  const prof = [[0.0001, -0.02], [0.14, -0.015], [0.155, 0.02], [0.165, 0.08], [0.18, 0.15], [0.19, 0.21], [0.175, 0.26], [0.13, 0.295], [0.06, 0.31], [0.0001, 0.312]];
  for (const [r, y] of prof) chestPts.push(new THREE.Vector2(r * B, y * H));
  const chestMesh = lathe(chestPts.reverse(), top, 1.18, 0.66, 24);
  chestMesh.position.y = -0.02 * H; J.chest.add(chestMesh);
  for (const s of [-1, 1]) {
    const pec = FEM ? ellip(0.07 * B, 0.065 * B, 0.06 * B, top) : ellip(0.085 * B, 0.06 * B, 0.045 * B, top);
    pec.position.set(s * (FEM ? 0.068 : 0.075) * B, (FEM ? 0.15 : 0.17) * H, (FEM ? 0.09 : 0.085) * B); pec.rotation.z = s * 0.25;
    J.chest.add(pec);
    const lat = ellip(0.06 * B, 0.12, 0.08 * B, top);
    lat.position.set(s * 0.15 * B, 0.12 * H, -0.02); J.chest.add(lat);
    const trap = ellip(0.09 * B, 0.045, 0.06, top);
    trap.position.set(s * 0.08 * B, 0.27 * H, -0.02); trap.rotation.z = -s * 0.45; J.chest.add(trap);
  }
  if (def.top && def.topTrim) {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 8, 24), trim);
    collar.rotation.x = Math.PI / 2; collar.position.set(0, 0.29 * H, 0.0); collar.scale.set(1.2, 1, 1);
    J.chest.add(collar);
  }

  const neck = lathe(muscleProfile(0.12 * H, 0.058 * B, 0.065 * B, 0.004), skin, 1, 1);
  neck.position.y = 0.11 * H; J.neck.add(neck);

  // ---- Kafa ----
  const hr = 0.112 * H; // okunabilirlik için gerçek orandan ~%8 büyük
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.09 * H;
  J.head.add(headGroup);
  // Fotoğraf modu kafası (fotoğraf yüklenince kullanılır)
  const photoHead = new THREE.Group();
  headGroup.add(photoHead);
  const skull = ellip(hr * 0.9, hr * 1.1, hr * 1.0, skin, 40);
  photoHead.add(skull);
  const jaw = ellip(hr * 0.68, hr * 0.46, hr * 0.66, skin, 24);
  jaw.position.set(0, -hr * 0.62, hr * 0.06); jaw.receiveShadow = true; photoHead.add(jaw);
  for (const s of [-1, 1]) {
    const ear = ellip(hr * 0.12, hr * 0.26, hr * 0.08, skin, 12);
    ear.position.set(s * hr * 0.88, -hr * 0.05, -hr * 0.05); photoHead.add(ear);
  }
  // Yüz projeksiyonu (fotoğraf)
  const faceGeo = faceGeometry(1);
  faceGeo.scale(hr * 0.9, hr * 1.1, hr * 1.0);
  const faceMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: 0.52, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xff9a80),
    clearcoat: 0.05, clearcoatRoughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2,
  });
  const face = new THREE.Mesh(faceGeo, faceMat);
  face.renderOrder = 2;
  face.receiveShadow = true;
  photoHead.add(face);
  mats.face = faceMat;

  // Saç
  const hairGroup = new THREE.Group();
  photoHead.add(hairGroup);
  function buildHair(style, beard) {
    hairGroup.clear();
    if (style !== 'bald') {
      const thick = style === 'buzz' ? 1.02 : style === 'short' ? 1.07 : 1.1;
      const g = new THREE.SphereGeometry(hr, 40, 24, 0, Math.PI * 2, 0, style === 'long' ? 1.9 : 1.45);
      g.scale(0.9 * thick, 1.1 * thick, 1.0 * thick);
      const cap = new THREE.Mesh(g, hairMat);
      cap.rotation.x = -0.42; cap.position.set(0, hr * 0.06, -hr * 0.06);
      cap.castShadow = true; hairGroup.add(cap);
      if (style === 'long') {
        const back = lathe(muscleProfile(hr * 2.0, hr * 0.85, hr * 0.7, 0.01, 0.3), hairMat, 1, 0.55);
        back.position.set(0, hr * 0.3, -hr * 0.5); hairGroup.add(back);
      }
    }
    if (beard && beard !== 'none') {
      const bt = beard === 'full' ? 1.08 : 1.03;
      const g = new THREE.SphereGeometry(hr, 32, 20, Math.PI / 2 + 0.9, Math.PI * 2 - 1.8, 1.7, 1.2);
      g.scale(0.92 * bt, 1.1 * bt, 1.02 * bt);
      const bm = new THREE.Mesh(g, hairMat);
      hairGroup.add(bm);
    }
  }
  buildHair(['short', 'buzz', 'long', 'bald'].includes(def.hairStyle) ? def.hairStyle : 'short', ['short', 'full'].includes(def.beard) ? def.beard : 'none');
  // Heykel kafa (fotoğraf yoksa)
  const sculpted = buildHead(def, hr, skin);
  headGroup.add(sculpted.group);
  photoHead.visible = false;

  // ---- Kollar ----
  function arm(side, uA, fA, hand) {
    const s = side === 'L' ? 1 : -1;
    const delt = ellip(0.075 * B, 0.08 * B, 0.075 * B, top === skin ? skin : (def.sleeves ? top : skin));
    delt.position.set(s * 0.01, -0.02, 0); uA.add(delt);
    const upper = lathe(muscleProfile(0.27 * H, 0.06 * B, 0.045 * B, 0.017 * B, 0.42, 0.32), def.sleeves ? top : skin, 1, 1.05);
    uA.add(upper);
    const fore = lathe(muscleProfile(0.25 * H, 0.05 * B, 0.034 * B, 0.01 * B, 0.25, 0.3), skin, 1.08, 0.95);
    fA.add(fore);
    const wr = lathe(muscleProfile(0.06, 0.04 * B, 0.038 * B, 0, 0.5), wrap, 1.1, 0.95, 14);
    wr.position.y = -0.2 * H; fA.add(wr);
    // Eldiven (MMA/boks)
    const gl = ellip(0.058 * B, 0.07, 0.062 * B, glove, 20);
    gl.position.set(0, -0.045, 0.012); hand.add(gl);
    const thumb = ellip(0.02, 0.035, 0.02, glove, 10);
    thumb.position.set(s * 0.045 * B, -0.03, 0.04); thumb.rotation.z = s * 0.5; hand.add(thumb);
    const cuff = lathe(muscleProfile(0.05, 0.05 * B, 0.05 * B, 0, 0.5), trim, 1, 1, 14);
    cuff.position.y = 0.02; hand.add(cuff);
  }
  arm('L', J.uArmL, J.fArmL, J.handL);
  arm('R', J.uArmR, J.fArmR, J.handR);

  // ---- Bacaklar ----
  function leg(side, th, sh, ft) {
    const s = side === 'L' ? 1 : -1;
    const thigh = lathe(muscleProfile(0.44 * H, 0.095 * B * (FEM ? 1.04 : 1), 0.056 * B, 0.016 * B, 0.3, 0.4), skin, 1, 1.08, 24);
    th.add(thigh);
    const sl = def.longPants ? 0.44 : 0.22;
    const shortLeg = lathe(muscleProfile(sl * H, 0.102 * B, def.longPants ? 0.06 : 0.092 * B, 0.01, 0.3), shorts, 1.02, 1.07);
    shortLeg.position.y = 0.02; th.add(shortLeg);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.012, sl * H * 0.95, 0.05), trim);
    stripe.position.set(s * 0.1 * B, -sl * H * 0.45, 0); th.add(stripe);
    const shin = lathe(muscleProfile(0.42 * H, 0.056 * B, 0.036, 0.018 * B, 0.22, 0.28), def.longPants ? shorts : skin, 1, 1.12, 24);
    shin.position.z = -0.005; sh.add(shin);
    // Ayak (ayakkabı veya bandaj)
    const footMesh = ellip(0.045, 0.04, 0.12, shoe, 16);
    footMesh.position.set(0, -0.025, 0.06); ft.add(footMesh);
    const sole = ellip(0.043, 0.012, 0.118, new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.9 }), 16);
    sole.position.set(0, -0.058, 0.06); ft.add(sole);
    const ankle = lathe(muscleProfile(0.08, 0.042, 0.045, 0, 0.5), shoe, 1, 1, 14);
    ankle.position.y = 0.05; ft.add(ankle);
  }
  leg('L', J.thighL, J.shinL, J.footL);
  leg('R', J.thighR, J.shinR, J.footR);

  // Ayak altı temas gölgesi (her kalitede karakteri zemine oturtur)
  const blobTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(0.5, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.8), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2;
  blob.renderOrder = 1;
  root.add(blob);

  // Dinamik saç rengi / yüz dokusu ayarlayıcılar
  return {
    blob, sculpted, photoHead,
    setPhotoMode(on) { photoHead.visible = !!on; sculpted.group.visible = !on; },
    root, joints: J, mats, hr, headGroup, face,
    setFace(tex) {
      faceMat.map = tex; faceMat.needsUpdate = true;
    },
    setSkin(color) { skin.color.set(color); sculpted.headMat.color.set(color); },
    setHair(color, style, beard) {
      if (color) hairMat.color.set(color);
      if (style) buildHair(style, beard);
    },
    setSweat(v) { for (const m of [skin, faceMat, sculpted.headMat]) { m.clearcoat = 0.05 + v * 0.75; m.clearcoatRoughness = 0.5 - v * 0.35; m.roughness = 0.52 - v * 0.2; } },
    setShadow(on) { root.traverse(o => { if (o.isMesh) o.castShadow = on; }); },
    dispose() {
      root.traverse(o => {
        if (o.geometry) o.geometry.dispose();
      });
      sculpted.dispose();
      blob.material.dispose(); blobTex.dispose();
      Object.values(mats).forEach(m => m.dispose && m.dispose());
    },
  };
}
