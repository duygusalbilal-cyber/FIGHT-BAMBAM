// Ayarlar ve kalıcı veri (localStorage) yönetimi
const KEY = 'fightbambam.settings.v2';
const SAVE_KEY = 'fightbambam.save.v1';

export const isMobile = (() => {
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const ua = /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent);
  return coarse || ua || ('ontouchstart' in window && window.innerWidth < 1100);
})();

export const QUALITY_PRESETS = {
  // pixelRatio: cihazın piksel yoğunluğu bu değerle sınırlanır (telefonlarda 3'e kadar çıkar)
  low:    { label: 'Düşük',  pixelRatio: 1.25, shadows: false, shadowSize: 512,  bloom: false, msaa: 0, fxaa: true,  trails: false, particles: 0.4, envDetail: 0 },
  medium: { label: 'Orta',   pixelRatio: 1.75, shadows: true,  shadowSize: 1024, bloom: true,  msaa: 0, fxaa: true,  trails: true,  particles: 0.7, envDetail: 1 },
  high:   { label: 'Yüksek', pixelRatio: 2.0,  shadows: true,  shadowSize: 2048, bloom: true,  msaa: 4, fxaa: false, trails: true,  particles: 1.0, envDetail: 2 },
  ultra:  { label: 'Ultra',  pixelRatio: 3.0,  shadows: true,  shadowSize: 4096, bloom: true,  msaa: 8, fxaa: false, trails: true,  particles: 1.3, envDetail: 3 },
};

const DEFAULTS = {
  quality: isMobile ? 'medium' : 'high',
  fpsCap: 60,
  autoQuality: true,
  showFps: false,
  bloom: true,
  motionBlur: true,
  shake: true,
  masterVol: 0.9,
  musicVol: 0.55,
  sfxVol: 0.9,
  voiceVol: 1.0,
  voiceEnabled: true,
  roundTime: 60,
  rounds: 3,
  difficulty: 'normal',
  arena: 'pro',
  mobileLayout: 'auto',
  controlScale: 1.0,
  bindings: null,
};

let state = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return Object.assign({}, DEFAULTS, JSON.parse(raw));
  } catch (e) { /* özel modda localStorage kapalı olabilir */ }
  return Object.assign({}, DEFAULTS);
}

export const Settings = {
  get(k) { return state[k]; },
  set(k, v) { state[k] = v; this.save(); listeners.forEach(fn => fn(k, v)); },
  all() { return state; },
  save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} },
  reset() { state = Object.assign({}, DEFAULTS); this.save(); listeners.forEach(fn => fn('*')); },
  onChange(fn) { listeners.push(fn); },
  preset() { return QUALITY_PRESETS[state.quality] || QUALITY_PRESETS.medium; },
};
const listeners = [];

// Oyuncu ilerlemesi, rekorlar, karakter özelleştirmeleri
let save = (() => {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; }
})();

export const Save = {
  get(k, d) { return save[k] !== undefined ? save[k] : d; },
  set(k, v) {
    save[k] = v;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); }
    catch (e) { console.warn('Kayıt alanı dolu olabilir:', e); }
  },
};
