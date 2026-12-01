// Karakter listesi. Yüzler fotoğraflardan gelir (assets/faces/ veya oyuncunun yüklediği fotoğraf).
import { Save } from '../core/settings.js';

export const ROSTER = [
  {
    id: 'p1', slot: 1, name: 'BAM', title: 'Kırmızı Fırtına',
    style: 'Kickboks / Boks', bio: 'Hızlı eller, amansız baskı. Rakibini köşeye sıkıştırmadan durmaz.',
    skin: '#c08a68', hair: '#1d1713', hairStyle: 'short', beard: 'none',
    shorts: '#8e0f16', shortsSheen: '#ff6a6a', trim: '#f2b632', gloves: '#b3121b', wraps: '#f1f1f1', shoes: '#151515',
    top: null, sleeves: false, height: 1.0, build: 1.06,
    stats: { power: 8, speed: 7, defense: 6, health: 1000 }, walk: 1.75, dmgMul: 1.05,
    special: 'storm', super: 'redLightning', color: '#e23a3a', accent: '#f2b632',
    lines: { intro: 'Hazır ol, geliyorum!', win: 'Bu daha başlangıç!', lose: 'Bu dövüş burada bitmedi!', super: 'Kırmızı Şimşek!' },
    voicePitch: 0.9,
  },
  {
    id: 'p2', slot: 2, name: 'BAMBAM', title: 'Mavi Ejder',
    style: 'Muay Thai / Tekvando', bio: 'Uzun menzilli tekmeler ve dönen saldırılarla rakibini uzakta tutar.',
    skin: '#b07a58', hair: '#2a1f18', hairStyle: 'buzz', beard: 'none',
    shorts: '#0f3d8e', shortsSheen: '#7ab0ff', trim: '#e8e8e8', gloves: '#1556c9', wraps: '#202020', shoes: '#f0f0f0',
    top: '#121418', topTrim: true, sleeves: false, height: 1.02, build: 1.0,
    stats: { power: 7, speed: 8, defense: 7, health: 1000 }, walk: 1.9, dmgMul: 1.0,
    special: 'cyclone', super: 'dragonWheel', color: '#3a7be2', accent: '#9fd0ff',
    lines: { intro: 'Seni bekliyordum.', win: 'Kazanan belli oldu!', lose: 'Bu dövüş burada bitmedi!', super: 'Ejder Çarkı!' },
    voicePitch: 1.05,
  },
];

// Oyuncu özelleştirmelerini (isim, saç, fotoğraf) ana tanımla birleştir
export function getCharacter(id) {
  const base = ROSTER.find(c => c.id === id) || ROSTER[0];
  const custom = Save.get('char.' + id, {});
  return Object.assign({}, base, custom.overrides || {}, { custom });
}

export function saveCustom(id, patch) {
  const cur = Save.get('char.' + id, {});
  const next = Object.assign({}, cur, patch);
  if (patch.overrides) next.overrides = Object.assign({}, cur.overrides || {}, patch.overrides);
  Save.set('char.' + id, next);
  return next;
}

// "Gölge" varyantı: hayatta kalma, turnuva ve hikâye modlarında ek rakipler için
export function shadowVariant(def, n = 1) {
  const v = Object.assign({}, def);
  v.variant = 'shadow';
  v.name = 'GÖLGE ' + def.name;
  v.shorts = '#111111'; v.trim = '#7b2cff'; v.gloves = '#2a0f45'; v.top = def.top ? '#050505' : null;
  v.shortsSheen = '#7b2cff';
  v.stats = Object.assign({}, def.stats, { health: Math.round(def.stats.health * (0.85 + 0.1 * n)) });
  v.dmgMul = def.dmgMul * (0.95 + 0.05 * n);
  v.tint = '#5a3a8a';
  return v;
}
