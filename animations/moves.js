// Hareket (saldırı) tanımları. Kare sayıları 60 FPS mantık hızına göredir.
// keys: [kare, poz, yumuşatma]   hits: isabet pencereleri   cancel: kombinasyon iptal penceresi
// Her saldırı: hazırlık (startup) -> aktif (isabet) -> toparlanma (recovery)

const SPECIAL_CANCELS = ['special', 'super'];

export const MOVES = {
  lp: {
    name: 'Düz Yumruk', total: 19,
    keys: [[0, 'stance'], [3, 'jabChamber', 'in'], [6, 'jab', 'out'], [10, 'jab'], [19, 'stance', 'inout']],
    hits: [{ f: [6, 8], limb: 'handL', dmg: 5, hs: 15, bs: 10, kb: 1.4, level: 'high', react: 'high', stun: 6 }],
    cancel: [6, 17], into: ['lp2', 'hp', 'lk', 'dlp', ...SPECIAL_CANCELS],
    sfx: [[4, 'whooshS']], vel: [[3, 7, 1.2]],
  },
  lp2: {
    name: 'Kroşe Ön', total: 22,
    keys: [[0, 'jab'], [3, 'hookChamber', 'in'], [7, 'hook', 'out'], [11, 'hook'], [22, 'stance', 'inout']],
    hits: [{ f: [7, 9], limb: 'handL', dmg: 6, hs: 17, bs: 11, kb: 1.6, level: 'high', react: 'high', stun: 8 }],
    cancel: [7, 20], into: ['hp', 'hk', ...SPECIAL_CANCELS],
    sfx: [[5, 'whooshS']], vel: [[3, 8, 1.4]],
  },
  hp: {
    name: 'Güçlü Yumruk', total: 32,
    keys: [[0, 'stance'], [6, 'crossChamber', 'in'], [10, 'cross', 'out'], [15, 'cross'], [32, 'stance', 'inout']],
    hits: [{ f: [10, 13], limb: 'handR', dmg: 12, hs: 22, bs: 14, kb: 2.6, level: 'high', react: 'high', stun: 14, heavy: true }],
    cancel: [10, 26], into: ['hk', ...SPECIAL_CANCELS],
    sfx: [[8, 'whooshM']], vel: [[6, 12, 2.6]],
  },
  lk: {
    name: 'Ön Tekme', total: 25,
    keys: [[0, 'stance'], [5, 'frontKickChamber', 'in'], [8, 'frontKick', 'out'], [12, 'frontKick'], [25, 'stance', 'inout']],
    hits: [{ f: [8, 11], limb: 'footL', dmg: 7, hs: 17, bs: 11, kb: 2.0, level: 'mid', react: 'body', stun: 8 }],
    cancel: [8, 22], into: ['hk', 'hp', ...SPECIAL_CANCELS],
    sfx: [[6, 'whooshM']], vel: [[5, 10, 1.0]],
  },
  hk: {
    name: 'Güçlü Tekme', total: 38,
    keys: [[0, 'stance'], [8, 'roundChamber', 'in'], [13, 'roundKick', 'out'], [18, 'roundKick'], [27, 'roundChamber', 'inout'], [38, 'stance', 'inout']],
    hits: [{ f: [13, 16], limb: 'footR', dmg: 14, hs: 24, bs: 15, kb: 3.6, level: 'high', react: 'high', stun: 16, heavy: true, kdCombo: 2 }],
    cancel: [13, 30], into: SPECIAL_CANCELS,
    sfx: [[10, 'whooshL']], vel: [[6, 14, 1.6]],
  },
  dlp: {
    name: 'Alçak Yumruk', total: 18, crouch: true,
    keys: [[0, 'crouch'], [4, 'lowJab', 'out'], [9, 'lowJab'], [18, 'crouch', 'inout']],
    hits: [{ f: [4, 7], limb: 'handL', dmg: 4, hs: 14, bs: 9, kb: 1.0, level: 'mid', react: 'body', stun: 5 }],
    cancel: [4, 16], into: ['dlp', 'dlk', 'dhp', ...SPECIAL_CANCELS],
    sfx: [[3, 'whooshS']],
  },
  dlk: {
    name: 'Alçak Tekme', total: 24, crouch: true,
    keys: [[0, 'crouch'], [6, 'lowKick', 'out'], [11, 'lowKick'], [24, 'crouch', 'inout']],
    hits: [{ f: [6, 9], limb: 'footL', dmg: 6, hs: 16, bs: 10, kb: 1.4, level: 'low', react: 'low', stun: 6 }],
    cancel: [6, 20], into: ['dhk', ...SPECIAL_CANCELS],
    sfx: [[5, 'whooshS']],
  },
  dhp: {
    name: 'Aparkat', total: 34,
    keys: [[0, 'crouch'], [5, 'uppercutChamber', 'in'], [10, 'uppercut', 'out'], [16, 'uppercut'], [34, 'stance', 'inout']],
    hits: [{ f: [9, 13], limb: 'handR', dmg: 13, hs: 30, bs: 16, kb: 1.8, launch: 6.5, kd: true, level: 'mid', react: 'high', stun: 16, heavy: true }],
    cancel: [10, 24], into: SPECIAL_CANCELS, antiAir: true,
    sfx: [[8, 'whooshL']], vel: [[5, 11, 1.8]],
  },
  dhk: {
    name: 'Süpürme', total: 40, crouch: true,
    keys: [[0, 'crouch'], [7, 'sweep', 'out'], [14, 'sweep'], [26, 'crouch', 'inout'], [40, 'crouch']],
    hits: [{ f: [8, 13], limb: 'footR', dmg: 10, hs: 30, bs: 14, kb: 1.2, kd: true, level: 'low', react: 'low', stun: 12, heavy: true }],
    cancel: [8, 28], into: SPECIAL_CANCELS,
    sfx: [[6, 'whooshL']], spin: [3, 16, 0.0],
  },
  jp: {
    name: 'Hava Yumruğu', total: 22, air: true,
    keys: [[0, 'jumpTuck'], [4, 'jumpPunch', 'out'], [14, 'jumpPunch'], [22, 'jumpTuck', 'inout']],
    hits: [{ f: [4, 12], limb: 'handR', dmg: 8, hs: 18, bs: 12, kb: 1.6, level: 'overhead', react: 'high', stun: 10 }],
    sfx: [[3, 'whooshM']],
  },
  jk: {
    name: 'Uçan Tekme', total: 26, air: true,
    keys: [[0, 'jumpTuck'], [5, 'jumpKick', 'out'], [18, 'jumpKick'], [26, 'jumpTuck', 'inout']],
    hits: [{ f: [5, 16], limb: 'footL', dmg: 10, hs: 20, bs: 13, kb: 2.2, level: 'overhead', react: 'high', stun: 12, heavy: true }],
    sfx: [[4, 'whooshL']],
  },
};

// Karaktere özel saldırılar
export const SPECIALS = {
  storm: {
    name: 'Fırtına Kombosu', total: 50, cost: 50, special: true,
    keys: [[0, 'stance'], [5, 'dash', 'in'], [12, 'jab', 'out'], [16, 'jabChamber'], [19, 'cross', 'out'], [24, 'cross'], [27, 'uppercutChamber', 'in'], [32, 'uppercut', 'out'], [40, 'uppercut'], [50, 'stance', 'inout']],
    hits: [
      { f: [12, 14], limb: 'handL', dmg: 5, hs: 24, bs: 10, kb: 0.4, level: 'mid', react: 'high', stun: 6, multi: 1 },
      { f: [19, 21], limb: 'handR', dmg: 6, hs: 24, bs: 10, kb: 0.4, level: 'mid', react: 'body', stun: 6, multi: 2 },
      { f: [31, 35], limb: 'handR', dmg: 11, hs: 30, bs: 16, kb: 2.0, launch: 6.8, kd: true, level: 'mid', react: 'high', stun: 14, heavy: true, multi: 3 },
    ],
    vel: [[4, 12, 7.0], [17, 21, 2.0], [28, 33, 2.0]],
    sfx: [[3, 'charge'], [11, 'whooshS'], [18, 'whooshM'], [30, 'whooshL']], aura: [0, 40], invul: [2, 9],
  },
  cyclone: {
    name: 'Kasırga Tekmesi', total: 52, cost: 50, special: true,
    keys: [[0, 'stance'], [5, 'crouchPrep', 'in'], [10, 'spinKick', 'out'], [30, 'spinKick'], [38, 'jumpTuck'], [52, 'stance', 'inout']],
    hits: [
      { f: [12, 16], limb: 'footR', dmg: 8, hs: 26, bs: 12, kb: 0.6, level: 'mid', react: 'high', stun: 8, multi: 1 },
      { f: [22, 27], limb: 'footR', dmg: 11, hs: 30, bs: 15, kb: 3.0, launch: 5.0, kd: true, level: 'mid', react: 'high', stun: 14, heavy: true, multi: 2 },
    ],
    jump: [9, 5.2], vel: [[9, 30, 4.0]], spin: [10, 30, 2], air: false,
    sfx: [[3, 'charge'], [11, 'whooshL'], [21, 'whooshL']], aura: [0, 34], invul: [5, 12],
  },
  meteor: {
    name: 'Meteor Yumruğu', total: 56, cost: 50, special: true,
    keys: [[0, 'stance'], [6, 'crouchPrep', 'in'], [12, 'jumpTuck', 'out'], [22, 'crossChamber'], [30, 'jumpPunch', 'out'], [40, 'crouch', 'in'], [56, 'stance', 'inout']],
    hits: [
      { f: [28, 38], limb: 'handR', dmg: 16, hs: 30, bs: 18, kb: 2.4, kd: true, launch: 3.0, level: 'overhead', react: 'high', stun: 20, heavy: true },
    ],
    jump: [11, 6.0], vel: [[11, 32, 3.2]],
    sfx: [[4, 'charge'], [27, 'whooshL']], aura: [0, 40], invul: [8, 20],
  },
  flurry: {
    name: 'Yumruk Yağmuru', total: 54, cost: 50, special: true,
    keys: [[0, 'stance'], [4, 'dash', 'in'], [9, 'jab', 'out'], [13, 'jabChamber'], [16, 'cross', 'out'], [20, 'crossChamber'], [23, 'jab', 'out'], [27, 'jabChamber'], [30, 'cross', 'out'], [34, 'hookChamber', 'in'], [39, 'hook', 'out'], [46, 'hook'], [54, 'stance', 'inout']],
    hits: [
      { f: [9, 11], limb: 'handL', dmg: 3, hs: 22, bs: 8, kb: 0.3, level: 'mid', react: 'high', stun: 4 },
      { f: [16, 18], limb: 'handR', dmg: 3, hs: 22, bs: 8, kb: 0.3, level: 'mid', react: 'body', stun: 4 },
      { f: [23, 25], limb: 'handL', dmg: 3, hs: 22, bs: 8, kb: 0.3, level: 'mid', react: 'high', stun: 4 },
      { f: [30, 32], limb: 'handR', dmg: 4, hs: 22, bs: 8, kb: 0.3, level: 'mid', react: 'body', stun: 4 },
      { f: [38, 42], limb: 'handL', dmg: 9, hs: 30, bs: 14, kb: 3.4, kd: true, launch: 3.5, level: 'mid', react: 'high', stun: 12, heavy: true },
    ],
    vel: [[3, 9, 6.0], [10, 34, 1.2]],
    sfx: [[2, 'charge'], [8, 'whooshS'], [15, 'whooshS'], [22, 'whooshS'], [29, 'whooshS'], [37, 'whooshL']], aura: [0, 44], invul: [2, 7],
  },
  // Süper / bitirici hareketler: ilk darbe rakibi kilitler, ardından sinematik seri
  redLightning: {
    name: 'Kırmızı Şimşek', total: 104, cost: 100, super: true,
    keys: [[0, 'stance'], [4, 'charge', 'in'], [18, 'charge'], [22, 'dash', 'in'], [27, 'gutPunch', 'out'], [36, 'gutPunch'],
      [40, 'hookChamber', 'in'], [45, 'hook', 'out'], [52, 'hook'], [55, 'crossChamber', 'in'], [60, 'cross', 'out'], [66, 'cross'],
      [70, 'uppercutChamber', 'in'], [78, 'uppercut', 'out'], [94, 'uppercut'], [104, 'stance', 'inout']],
    hits: [{ f: [26, 31], limb: 'handR', dmg: 6, hs: 90, bs: 18, kb: 0.2, level: 'mid', react: 'body', stun: 0, lock: true }],
    script: [
      { f: 45, dmg: 7, react: 'high', limb: 'handL', sfx: 'hitM' },
      { f: 60, dmg: 8, react: 'high', limb: 'handR', sfx: 'hitL' },
      { f: 78, dmg: 17, react: 'high', limb: 'handR', launch: 8.5, kb: 3.5, kd: true, final: true, sfx: 'hitXL' },
    ],
    vel: [[22, 28, 9.0]], aura: [2, 100], invul: [0, 30], cinematic: true,
    sfx: [[2, 'superCharge'], [24, 'whooshL'], [44, 'whooshM'], [59, 'whooshM'], [76, 'whooshL']],
  },
  dragonWheel: {
    name: 'Ejder Çarkı', total: 112, cost: 100, super: true,
    keys: [[0, 'stance'], [4, 'charge', 'in'], [18, 'charge'], [22, 'dash', 'in'], [27, 'kneeStrike', 'out'], [36, 'kneeStrike'],
      [40, 'roundChamber', 'in'], [46, 'roundKick', 'out'], [54, 'roundKick'], [58, 'spinKick', 'in'], [64, 'spinKick'],
      [72, 'axeKick', 'in'], [84, 'axeKick'], [88, 'axeDown', 'out'], [100, 'axeDown'], [112, 'stance', 'inout']],
    hits: [{ f: [26, 31], limb: 'footR', dmg: 6, hs: 95, bs: 18, kb: 0.2, level: 'mid', react: 'body', stun: 0, lock: true }],
    script: [
      { f: 46, dmg: 7, react: 'high', limb: 'footR', sfx: 'hitL' },
      { f: 62, dmg: 8, react: 'high', limb: 'footR', sfx: 'hitL' },
      { f: 88, dmg: 17, react: 'high', limb: 'footL', kb: 2.5, kd: true, slam: true, final: true, sfx: 'hitXL' },
    ],
    vel: [[22, 28, 9.0]], spin: [56, 66, 1], aura: [2, 104], invul: [0, 30], cinematic: true,
    sfx: [[2, 'superCharge'], [24, 'whooshL'], [44, 'whooshL'], [60, 'whooshL'], [86, 'whooshL']],
  },
};

// Hareket hareketleri (saldırı olmayan)
export const MOTIONS = {
  dash: { total: 16, keys: [[0, 'stance'], [3, 'dash', 'out'], [12, 'dash'], [16, 'stance', 'inout']], vel: [[1, 12, 6.5]] },
  backdash: { total: 20, keys: [[0, 'stance'], [3, 'backdash', 'out'], [14, 'backdash'], [20, 'stance', 'inout']], vel: [[1, 14, -5.5]], invul: [1, 8] },
  sidestep: { total: 26, keys: [[0, 'stance'], [5, 'sidestep', 'out'], [18, 'sidestep'], [26, 'stance', 'inout']], invul: [3, 17] },
  getup: { total: 36, keys: [[0, 'lying'], [12, 'getupSit', 'inout'], [24, 'crouch', 'inout'], [36, 'stance', 'inout']], invul: [0, 36] },
  jumpLand: { total: 7, keys: [[0, 'crouchPrep'], [7, 'stance', 'inout']] },
  intro: { total: 90, keys: [[0, 'relaxed'], [20, 'taunt', 'inout'], [55, 'taunt'], [75, 'stance', 'inout'], [90, 'stance']] },
};

export const ALL_MOVES = Object.assign({}, MOVES, SPECIALS, MOTIONS);

// Easing fonksiyonları
export const EASE = {
  lin: t => t,
  in: t => t * t,
  out: t => 1 - (1 - t) * (1 - t),
  inout: t => t * t * (3 - 2 * t),
};

// Karaktere özel hareket adı (ör. aynı hareket setini kullanan karakterlerin farklı isimleri)
export function moveName(def, m) {
  if (!m) return '';
  if (m.super && def.superName) return def.superName;
  if (m.special && !m.super && def.specialName) return def.specialName;
  return m.name;
}
