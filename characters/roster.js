// Özgün dövüşçü kadrosu (8 karakter). Tümü kurgusaldır; gerçek kişileri temsil etmez.
// İsteyen oyuncu, Karakterler ekranından herhangi bir karaktere kendi fotoğrafını yükleyebilir.
import { Save } from '../core/settings.js';

export const ROSTER = [
  {
    id: 'p1', name: 'BAM', title: 'Kırmızı Fırtına', origin: 'İstanbul',
    style: 'Kickboks / Boks', bio: 'Hızlı eller, amansız baskı. Rakibini köşeye sıkıştırmadan durmaz.',
    skin: '#c48c68', hair: '#1d1713', hairStyle: 'short', beard: 'stubble',
    face: { jaw: 1.08, chin: 1.1, nose: 1.0, noseW: 1.0, brow: 1.1, cheek: 1.0, lips: 0.9, eyes: 1.0, eyeColor: '#3a2416' },
    shorts: '#8e0f16', shortsSheen: '#ff6a6a', trim: '#f2b632', gloves: '#b3121b', wraps: '#f1f1f1', shoes: '#151515',
    top: null, height: 1.0, build: 1.06,
    stats: { power: 8, speed: 7, defense: 6, health: 1000 }, walk: 1.75, dmgMul: 1.05,
    special: 'storm', super: 'redLightning', color: '#e23a3a', accent: '#f2b632', rival: 'p2',
    lines: { intro: 'Hazır ol, geliyorum!', win: 'Bu daha başlangıç!', super: 'Kırmızı Şimşek!' },
    voicePitch: 0.9,
  },
  {
    id: 'p2', name: 'BAMBAM', title: 'Mavi Ejder', origin: 'İzmir',
    style: 'Muay Thai / Tekvando', bio: 'Uzun menzilli tekmeler ve dönen saldırılarla rakibini uzakta tutar.',
    skin: '#a9734f', hair: '#2a1f18', hairStyle: 'buzz', beard: 'goatee',
    face: { jaw: 0.98, chin: 1.0, nose: 1.1, noseW: 0.9, brow: 1.0, cheek: 1.15, lips: 1.0, eyes: 0.95, eyeColor: '#2a1a10' },
    shorts: '#0f3d8e', shortsSheen: '#7ab0ff', trim: '#e8e8e8', gloves: '#1556c9', wraps: '#202020', shoes: '#f0f0f0',
    top: '#121418', topTrim: true, height: 1.02, build: 1.0,
    stats: { power: 7, speed: 8, defense: 7, health: 1000 }, walk: 1.9, dmgMul: 1.0,
    special: 'cyclone', super: 'dragonWheel', color: '#3a7be2', accent: '#9fd0ff', rival: 'p1',
    lines: { intro: 'Seni bekliyordum.', win: 'Kazanan belli oldu!', super: 'Ejder Çarkı!' },
    voicePitch: 1.05,
  },
  {
    id: 'demir', name: 'DEMİR', title: 'Demir Yumruk', origin: 'Trabzon',
    style: 'Ağır Sıklet Boks', bio: 'Yavaş ama tek yumruğu raundu bitirir. Gardı neredeyse delinmez.',
    skin: '#d9a07c', hair: '#2b1a12', hairStyle: 'bald', beard: 'full', beardColor: '#2b1a12',
    face: { jaw: 1.2, chin: 1.0, nose: 1.15, noseW: 1.25, brow: 1.35, cheek: 0.95, lips: 0.95, eyes: 0.9, eyeColor: '#4a3020', skull: 1.04, browThick: 1.3 },
    shorts: '#1a1a1a', shortsSheen: '#c0c0c0', trim: '#c0c0c0', gloves: '#2a2a2a', wraps: '#d0d0d0', shoes: '#111111',
    top: null, height: 1.05, build: 1.2,
    stats: { power: 10, speed: 4, defense: 9, health: 1150 }, walk: 1.45, dmgMul: 1.22,
    special: 'meteor', super: 'redLightning', superName: 'Demir Balyoz', color: '#9aa3ad', accent: '#e0e6ee', rival: 'atlas',
    lines: { intro: 'Ayakta kalabilirsen tebrikler.', win: 'Demir eğilmez!', super: 'Demir Balyoz!' },
    voicePitch: 0.78,
  },
  {
    id: 'ruzgar', name: 'RÜZGAR', title: 'Kelebek Adım', origin: 'Antalya',
    style: 'Teknik Boks', bio: 'Ayak oyunu ve hızlı kombinasyonlarla rakibini yorar, yakalanmaz.',
    skin: '#e6b391', hair: '#6b4a2a', hairStyle: 'short', beard: 'none',
    face: { jaw: 0.92, chin: 0.95, nose: 0.9, noseW: 0.85, brow: 0.9, cheek: 1.1, lips: 0.9, eyes: 1.05, eyeColor: '#3a6a4a' },
    shorts: '#0d6b4a', shortsSheen: '#7affc8', trim: '#ffffff', gloves: '#e8e8e8', wraps: '#0d6b4a', shoes: '#ffffff',
    top: null, height: 0.98, build: 0.92,
    stats: { power: 5, speed: 10, defense: 6, health: 920 }, walk: 2.2, dmgMul: 0.9,
    special: 'flurry', super: 'redLightning', superName: 'Fırtına Dansı', color: '#2ad49a', accent: '#c8ffe8', rival: 'toro',
    lines: { intro: 'Yakalayabilirsen yakala.', win: 'Rüzgârı tutamazsın!', super: 'Fırtına Dansı!' },
    voicePitch: 1.1,
  },
  {
    id: 'atlas', name: 'ATLAS', title: 'Dağ', origin: 'Erzurum',
    style: 'Güreş / Kickboks', bio: 'Arenanın en iri adamı. Darbeleri sallamaz, savurur.',
    skin: '#b98262', hair: '#120c0a', hairStyle: 'mohawk', beard: 'short',
    face: { jaw: 1.28, chin: 1.15, nose: 1.1, noseW: 1.2, brow: 1.4, cheek: 1.0, lips: 1.0, eyes: 0.85, eyeColor: '#2a1a10', skull: 1.06, ears: 1.15, browThick: 1.2 },
    shorts: '#5a2a0a', shortsSheen: '#ffb070', trim: '#ff8a2a', gloves: '#8a3a0a', wraps: '#f0e0d0', shoes: '#2a1a10',
    top: null, height: 1.09, build: 1.3,
    stats: { power: 10, speed: 3, defense: 10, health: 1250 }, walk: 1.35, dmgMul: 1.25,
    special: 'meteor', super: 'dragonWheel', superName: 'Çığ', color: '#ff8a2a', accent: '#ffd0a0', rival: 'demir',
    lines: { intro: 'Dağ yerinden oynamaz.', win: 'Sıradaki!', super: 'Çığ!' },
    voicePitch: 0.72,
  },
  {
    id: 'kenji', name: 'KENJI', title: 'Sessiz Kılıç', origin: 'Osaka',
    style: 'Karate / Kickboks', bio: 'Sabırlı, kesin ve ölçülü. Tek bir açıklık yeter.',
    skin: '#e3b48e', hair: '#0a0a0a', hairStyle: 'bun', beard: 'none',
    face: { jaw: 0.95, chin: 0.95, nose: 0.85, noseW: 0.95, brow: 0.85, cheek: 1.2, lips: 0.85, eyes: 0.9, eyeColor: '#1a1008' },
    shorts: '#f4f4f4', shortsSheen: '#ffffff', trim: '#c81a22', gloves: '#c81a22', wraps: '#ffffff', shoes: '#f4f4f4',
    top: null, height: 0.99, build: 0.95,
    stats: { power: 7, speed: 9, defense: 7, health: 980 }, walk: 2.0, dmgMul: 1.0,
    special: 'cyclone', super: 'dragonWheel', specialName: 'Ay Hilali Tekmesi', superName: 'Bin Yaprak', color: '#f4f4f4', accent: '#ff4a4a', rival: 'elena',
    lines: { intro: 'Saygıyla başlayalım.', win: 'Disiplin kazandı.', super: 'Bin Yaprak!' },
    voicePitch: 1.0,
  },
  {
    id: 'elena', name: 'ELENA', title: 'Buz Kraliçesi', origin: 'Belgrad',
    style: 'Kickboks', bio: 'Soğukkanlı ve keskin. Diz ve tekmeleriyle mesafeyi o belirler.',
    skin: '#efc6a8', hair: '#d9c38a', hairStyle: 'ponytail', beard: 'none', female: true, topStyle: 'bra',
    face: { female: true, jaw: 0.85, chin: 0.9, nose: 0.82, noseW: 0.8, brow: 0.7, cheek: 1.15, lips: 1.15, eyes: 1.08, eyeColor: '#3a6aa0' },
    shorts: '#1a2a4a', shortsSheen: '#9ac8ff', trim: '#9ac8ff', gloves: '#e8f2ff', wraps: '#9ac8ff', shoes: '#e8f2ff',
    top: '#1a2a4a', height: 0.94, build: 0.86,
    stats: { power: 6, speed: 9, defense: 7, health: 950 }, walk: 2.05, dmgMul: 0.98,
    special: 'cyclone', super: 'dragonWheel', specialName: 'Buz Kasırgası', superName: 'Kutup Fırtınası', color: '#9ac8ff', accent: '#ffffff', rival: 'kenji',
    lines: { intro: 'Soğuk bir gece olacak.', win: 'Buz gibi bir zafer.', super: 'Kutup Fırtınası!' },
    voicePitch: 1.65,
  },
  {
    id: 'toro', name: 'TORO', title: 'Boğa', origin: 'Monterrey',
    style: 'Sokak Boksu', bio: 'Durmadan ileri yürür, darbe yemekten korkmaz, aparkatı ölümcül.',
    skin: '#8a5a3a', hair: '#0e0a08', hairStyle: 'afro', beard: 'mustache',
    face: { jaw: 1.12, chin: 1.05, nose: 1.05, noseW: 1.3, brow: 1.2, cheek: 1.05, lips: 1.2, eyes: 0.95, eyeColor: '#1a0e08', browThick: 1.2 },
    shorts: '#c8a01a', shortsSheen: '#fff27a', trim: '#1a1a1a', gloves: '#c8a01a', wraps: '#1a1a1a', shoes: '#1a1a1a',
    top: null, height: 1.0, build: 1.12,
    stats: { power: 9, speed: 6, defense: 5, health: 1080 }, walk: 1.7, dmgMul: 1.12,
    special: 'storm', super: 'redLightning', specialName: 'Boğa Hücumu', superName: 'Kızıl Pelerin', color: '#e0b020', accent: '#ff5a2a', rival: 'ruzgar',
    lines: { intro: 'Hadi bakalım, göster kendini!', win: 'Boğa durdurulamaz!', super: 'Kızıl Pelerin!' },
    voicePitch: 0.85,
  },
];

// Oyuncu özelleştirmelerini (isim, saç, fotoğraf) ana tanımla birleştir
export function getCharacter(id) {
  const base = ROSTER.find(c => c.id === id) || ROSTER[0];
  const custom = Save.get('char.' + id, {});
  const d = Object.assign({}, base, custom.overrides || {}, { custom });
  d.lines = Object.assign({ lose: 'Bu dövüş burada bitmedi!' }, base.lines);
  return d;
}

export function saveCustom(id, patch) {
  const cur = Save.get('char.' + id, {});
  const next = Object.assign({}, cur, patch);
  if (patch.overrides) next.overrides = Object.assign({}, cur.overrides || {}, patch.overrides);
  Save.set('char.' + id, next);
  return next;
}

// "Gölge" varyantı: hikâye ve hayatta kalma modlarında ek rakipler için
export function shadowVariant(def, n = 1) {
  const v = Object.assign({}, def);
  v.variant = 'shadow';
  v.name = 'GÖLGE ' + def.name;
  v.shorts = '#111111'; v.trim = '#7b2cff'; v.gloves = '#2a0f45'; v.top = def.top ? '#050505' : null;
  v.shortsSheen = '#7b2cff';
  v.stats = Object.assign({}, def.stats, { health: Math.round(def.stats.health * (0.85 + 0.1 * n)) });
  v.dmgMul = def.dmgMul * (0.95 + 0.05 * n);
  v.color = '#7b2cff';
  return v;
}

export function specialName(def) { return def.specialName || null; }
export function superName(def) { return def.superName || null; }
