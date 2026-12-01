// Fotoğraftan yüz dokusu üretimi. Yüz hatları DEĞİŞTİRİLMEZ: fotoğraf sadece kırpılır,
// kafa modeline önden projekte edilir ve kenarları cilde yumuşakça karışacak şekilde maskelenir.
import * as THREE from 'three';

export const FACE_TEX_W = 512, FACE_TEX_H = 768;
// Doku içindeki referans çizgileri (kanvas pikseli)
export const GUIDE = {
  cx: 256, cy: 400,          // oval merkezi
  rx: 228, ry: 352,          // oval yarıçapları
  eyeY: 343,                 // göz hizası
  mouthY: 560,               // ağız hizası
  chinY: 745,                // çene
};

export function loadImage(src) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = src;
  });
}

// Görseli kırpma parametrelerine göre doku kanvasına çizer (maskesiz)
export function drawCropped(ctx, img, crop, w = FACE_TEX_W, h = FACE_TEX_H, offY = 0) {
  ctx.save();
  ctx.translate(w / 2 + crop.x, h / 2 + crop.y + offY);
  ctx.rotate(crop.rot || 0);
  const s = crop.scale;
  ctx.drawImage(img, -img.width * s / 2, -img.height * s / 2, img.width * s, img.height * s);
  ctx.restore();
}

// Fotoğrafa göre başlangıç kırpma tahmini (yüz ortalanmış dikey portre varsayımı)
export function defaultCrop(img) {
  const s = (FACE_TEX_H * 1.05) / Math.max(img.height * 0.62, img.width * 0.9);
  return { x: 0, y: img.height * s * 0.08, scale: s, rot: 0 };
}

function avgColor(ctx, x, y, w, h) {
  const d = ctx.getImageData(x, y, w, h).data;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 200) continue;
    r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
  }
  if (!n) return null;
  return new THREE.Color(r / n / 255, g / n / 255, b / n / 255);
}

// Ana fonksiyon: maskeli yüz dokusu + örneklenen cilt/saç renkleri
export function buildFaceFromPhoto(img, crop) {
  const c = document.createElement('canvas');
  c.width = FACE_TEX_W; c.height = FACE_TEX_H;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
  drawCropped(x, img, crop);

  // Cilt tonu: iki yanak ve alın bölgesinden ortalama
  const cheekL = avgColor(x, GUIDE.cx - 110, GUIDE.eyeY + 70, 40, 50);
  const cheekR = avgColor(x, GUIDE.cx + 70, GUIDE.eyeY + 70, 40, 50);
  const brow = avgColor(x, GUIDE.cx - 40, GUIDE.eyeY - 110, 80, 30);
  const skin = new THREE.Color(0, 0, 0);
  let n = 0;
  for (const col of [cheekL, cheekR, brow]) if (col) { skin.add(col); n++; }
  if (n) skin.multiplyScalar(1 / n); else skin.set(0xc58c6a);
  // Fotoğraf ışığına göre vücut için hafif normalize (yüzü değil, sadece vücut rengini)
  const hsl = {}; skin.getHSL(hsl);
  const bodySkin = new THREE.Color().setHSL(hsl.h, Math.min(0.55, hsl.s), THREE.MathUtils.clamp(hsl.l * 0.92, 0.18, 0.72));

  // Saç rengi: ovalin üstündeki bölge (ayrı tuvalde, sınırların dışını da kapsar)
  const t = document.createElement('canvas'); t.width = FACE_TEX_W; t.height = FACE_TEX_H + 260;
  const tx = t.getContext('2d', { willReadFrequently: true });
  tx.fillStyle = 'rgba(0,0,0,0)'; tx.clearRect(0, 0, t.width, t.height);
  drawCropped(tx, img, crop, FACE_TEX_W, FACE_TEX_H, 260);
  const hairC = avgColor(tx, GUIDE.cx - 60, 260 + GUIDE.cy - GUIDE.ry - 20, 120, 50) || new THREE.Color(0x222222);

  // Yumuşak oval maske (kenarlar cilde karışır)
  const m = document.createElement('canvas'); m.width = FACE_TEX_W; m.height = FACE_TEX_H;
  const mx = m.getContext('2d');
  mx.save();
  mx.translate(GUIDE.cx, GUIDE.cy);
  mx.scale(GUIDE.rx / GUIDE.ry, 1);
  const grad = mx.createRadialGradient(0, 0, GUIDE.ry * 0.78, 0, 0, GUIDE.ry * 1.02);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  mx.fillStyle = grad;
  mx.beginPath(); mx.arc(0, 0, GUIDE.ry * 1.05, 0, Math.PI * 2); mx.fill();
  mx.restore();
  // Kenar geçişinde fotoğraf rengini vücut tonuna yaklaştırmak için zemin
  // Fotoğrafın kapsamadığı alanlar siyah değil, örneklenen ten rengiyle dolsun
  const out = document.createElement('canvas'); out.width = FACE_TEX_W; out.height = FACE_TEX_H;
  const ox = out.getContext('2d');
  ox.fillStyle = '#' + skin.getHexString(); ox.fillRect(0, 0, out.width, out.height);
  drawCropped(ox, img, crop);
  ox.globalCompositeOperation = 'destination-in';
  ox.drawImage(m, 0, 0);

  const skinHex = '#' + bodySkin.getHexString();
  const comp = composeFace(out, skinHex);
  return { masked: out, texture: comp.texture, canvas: comp.canvas, skin: skinHex, faceSkin: '#' + skin.getHexString(), hair: '#' + hairC.getHexString() };
}

// Maskeli yüzü, kafa derisiyle aynı renkte opak bir zemine yerleştirir.
// Böylece yüz kabuğunun kenarı kafayla birebir aynı tonda olur ve dikiş görünmez.
export function composeFace(masked, skinHex) {
  const c = document.createElement('canvas'); c.width = FACE_TEX_W; c.height = FACE_TEX_H;
  const x = c.getContext('2d');
  x.fillStyle = skinHex; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(masked, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  return { texture: tex, canvas: c };
}

// Fotoğraf yokken kullanılan nötr yer tutucu yüz
export function placeholderFace(skinHex = '#c48a68', accent = '#e8b04a', label = '') {
  const c = document.createElement('canvas'); c.width = FACE_TEX_W; c.height = FACE_TEX_H;
  const x = c.getContext('2d');
  const { cx, cy, rx, ry, eyeY, mouthY } = GUIDE;
  x.save(); x.translate(cx, cy); x.scale(rx / ry, 1);
  const g = x.createRadialGradient(0, -40, 20, 0, 0, ry);
  g.addColorStop(0, skinHex); g.addColorStop(0.85, skinHex); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.beginPath(); x.arc(0, 0, ry, 0, Math.PI * 2); x.fill();
  x.restore();
  // kaşlar
  x.strokeStyle = 'rgba(40,25,20,0.9)'; x.lineWidth = 14; x.lineCap = 'round';
  for (const s of [-1, 1]) { x.beginPath(); x.moveTo(cx + s * 30, eyeY - 38); x.quadraticCurveTo(cx + s * 70, eyeY - 52, cx + s * 112, eyeY - 34); x.stroke(); }
  // gözler
  for (const s of [-1, 1]) {
    x.fillStyle = '#f4efe8'; x.beginPath(); x.ellipse(cx + s * 70, eyeY, 30, 13, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#3b2a1e'; x.beginPath(); x.arc(cx + s * 66, eyeY, 11, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#000'; x.beginPath(); x.arc(cx + s * 66, eyeY, 5, 0, Math.PI * 2); x.fill();
    x.strokeStyle = 'rgba(30,20,15,0.8)'; x.lineWidth = 4; x.beginPath(); x.ellipse(cx + s * 70, eyeY, 31, 14, 0, Math.PI * 1.05, Math.PI * 1.95); x.stroke();
  }
  // burun
  x.strokeStyle = 'rgba(90,50,35,0.55)'; x.lineWidth = 6;
  x.beginPath(); x.moveTo(cx - 6, eyeY + 20); x.lineTo(cx - 16, eyeY + 120); x.quadraticCurveTo(cx, eyeY + 138, cx + 18, eyeY + 120); x.stroke();
  // ağız
  x.strokeStyle = 'rgba(120,50,45,0.9)'; x.lineWidth = 9;
  x.beginPath(); x.moveTo(cx - 50, mouthY); x.quadraticCurveTo(cx, mouthY + 10, cx + 50, mouthY); x.stroke();
  // "fotoğraf bekleniyor" etiketi (alında küçük)
  if (label) {
    x.fillStyle = accent; x.font = 'bold 30px sans-serif'; x.textAlign = 'center';
    x.fillText(label, cx, cy - ry + 120);
  }
  const comp = composeFace(c, skinHex);
  return { masked: c, texture: comp.texture, canvas: comp.canvas, skin: skinHex, hair: null };
}

// Kullanıcının yüklediği fotoğrafı küçültüp JPEG olarak saklanabilir hale getirir
export function downscaleToDataURL(img, maxSide = 1100) {
  const s = Math.min(1, maxSide / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.9);
}
