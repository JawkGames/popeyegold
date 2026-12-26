// Popeye Gold — tüm ayarlar tek yerde.
import { deviceLanguage } from './lang/index.js';
import { COLS, ROWS } from './logic.js';
export const DEFAULT_SETTINGS = { lang: deviceLanguage(), musicOff: false, muted: false };

// AdMob kimlikleri (tek merkez). appId Android manifestine scripts/hazirla.js ile yazılır.
export const AD_CONFIG = {
  appId: 'ca-app-pub-7983529419004158~8199977960',
  interstitialId: 'ca-app-pub-7983529419004158/9293888589',
  rewardedId: 'ca-app-pub-7983529419004158/2947651288',
  rewardedInterstitialId: 'ca-app-pub-7983529419004158/7517451683',
  isTestMode: false,
  interstitialCooldown: 100, // sn: iki geçiş reklamı arası en az
  afterRewardQuiet: 60, // sn: ödüllü reklamdan sonra geçiş reklamı yok
};

// Ekran: yükseklik 720 sabit, en W 960..1720. Üstte HUD, iki yanda dokunmatik düğme sütunları, ortada oyun alanı.
export const LAYOUT = { hud: 78, side: 214, bottom: 10 };
/** Oyun alanı ölçüsü: karo boyu T ve sol üst köşe */
export function board(W) {
  const T = Math.floor(Math.min((W - LAYOUT.side * 2) / COLS, (720 - LAYOUT.hud - LAYOUT.bottom) / ROWS));
  const x = Math.round((W - T * COLS) / 2);
  const y = Math.round(LAYOUT.hud + (720 - LAYOUT.hud - LAYOUT.bottom - T * ROWS) / 2);
  return { T, x, y, w: T * COLS, h: T * ROWS };
}

export const C = {
  surum: '0.03',
  lives: 3,
  maxLives: 9,
  // hızlar: karo / sn
  run: 4.6,
  climb: 3.9,
  rope: 4.2,
  fall: 7.5,
  dig: 0.34, // kazma süresi (sn)
  holeOpen: 6.2, // delik açık kalır
  holeFill: 0.9, // dolma süresi
  trap: 2.3, // korsan delikte bekler
  respawn: 1.4, // ölen korsan üstte yeniden belirir
  power: 7, // ıspanak gücü (sn)
  carry: [3, 11], // korsan altını kaç adım taşır
  pickChance: 0.45, // korsanın altın alma olasılığı
  intro: 1.4,
  deathPause: 1.9,
  clearPause: 1.6,
  scores: { gold: 250, trap: 75, crush: 150, punch: 200, clear: 1500, perStage: 100 },
};
/** Korsan hızı (oyuncuya oran): bölüm ve tur ilerledikçe artar */
export function enemySpeed(stage, lap) {
  return Math.min(0.84, 0.5 + Math.min(stage, 20) * 0.012 + lap * 0.08);
}

// Bölüm temaları (sırayla döner): gök, deniz, uzak kıyı, tuğla, harç, taş
export const THEMES = [
  { name: 'dusk', sky: ['#f39a5b', '#ffd59a'], sea: '#2c6f9c', far: '#7a4a5e', brick: '#b5532f', mortar: '#5a2a18', stone: '#7d8794', sun: '#fff0b0' },
  { name: 'night', sky: ['#0d1b3e', '#2e4b8a'], sea: '#14284d', far: '#1d2c55', brick: '#9a4a36', mortar: '#3a1c14', stone: '#5f6b7d', sun: '#f3f0d8' },
  { name: 'noon', sky: ['#62bff0', '#c8ecff'], sea: '#2f8fc9', far: '#4f7f9a', brick: '#c0663a', mortar: '#6b3420', stone: '#8c96a3', sun: '#fff7c0' },
  { name: 'storm', sky: ['#3f4d5e', '#8796a6'], sea: '#2a4458', far: '#384a5a', brick: '#8d5038', mortar: '#3b2016', stone: '#6c7682', sun: '#d8e2ea' },
];
