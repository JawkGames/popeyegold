// Görseller: sprite sayfaları (assets/sprites) + kodla çizilen liman manzarası, karolar (tuğla, taş, merdiven, halat) ve kapak.
// Her çizim fonksiyonu tuval döndürür; tuvalin ax / ay alanı dayanak noktasıdır (yoksa alt orta).
import { C, THEMES, board } from './config.js';
import { COLS, ROWS } from './logic.js';

// Sprite sayfaları: 4 sütun x 3 satır, kare hücre (tools/sprites.py üretir)
export const SHEETS = {
  hero: { file: 'hero.webp', cell: 256, base: 244 },
  items: { file: 'items.webp', cell: 256, base: 244 },
};
export const UNIT = 220; // tools/sprites.py: grubun en büyük karesinin boyu
export const F = {
  hero: { stand: 0, push: 1, flex: 2, crouch: 3, back: 4, punch: 5, hang: 6, fall: 8, dizzy: 9, spinach: 10, win: 11 },
  ball: 0, spinach: 1, barrel: 2, buoy: 3,
  pirate: { stand: 4, walk: 5, jump: 6, back: 7 },
  gull: { sit: 8, fly: 9, back: 10 },
  coin: 11,
};

export const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function canvas(w, h, ax, ay) {
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.ceil(w));
  cv.height = Math.max(1, Math.ceil(h));
  cv.ax = ax;
  cv.ay = ay;
  return cv;
}
function rrect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function grad(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c));
  return gr;
}
const INK = '#2a160c';

// ---------------- sprite sayfaları ----------------
export async function loadSheets(onProgress) {
  const names = Object.keys(SHEETS);
  const out = {};
  let done = 0;
  await Promise.all(
    names.map(
      (n) =>
        new Promise((res) => {
          const img = new Image();
          const url = './assets/sprites/' + SHEETS[n].file + '?v=' + C.surum;
          const end = () => {
            if (img.naturalWidth) out[n] = img;
            done++;
            onProgress?.(done / names.length);
            res();
          };
          img.onload = end;
          // Test sunucusu (raw.githack) görselleri başka kökenden verir: CORS ile istenmezse tuval kirlenir ve sahne açılmaz.
          img.onerror = () => {
            if (img.crossOrigin) {
              img.crossOrigin = null;
              img.src = url;
            } else end();
          };
          img.crossOrigin = 'anonymous';
          img.src = url;
        }),
    ),
  );
  return out;
}
/** Sprite karesini tuvale çizer: (x, y) = ayak noktası, hh = ekrandaki boy */
export function putFrame(g, img, frame, x, y, hh, { flip = false, rot = 0 } = {}) {
  if (!img) return;
  const cell = 256,
    sx = (frame % 4) * cell,
    sy = Math.floor(frame / 4) * cell,
    k = hh / UNIT;
  g.save();
  g.translate(x, y);
  if (rot) g.rotate(rot);
  if (flip) g.scale(-1, 1);
  g.drawImage(img, sx, sy, cell, cell, -cell * 0.5 * k, -244 * k, cell * k, cell * k);
  g.restore();
}

// ---------------- karolar (T x T) ----------------
/** Liman tuğlası: iki sıra tuğla, harç, üstte ışık */
export function brickTex(T, theme, v = 0) {
  const cv = canvas(T, T, 0, 0);
  const g = cv.getContext('2d');
  seed = 11 + v * 37;
  g.fillStyle = theme.mortar;
  g.fillRect(0, 0, T, T);
  const rows = 2,
    rh = T / rows,
    m = Math.max(1.5, T * 0.05);
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? -T / 4 : 0;
    for (let x = off; x < T; x += T / 2) {
      const bx = Math.max(0, x) + m / 2,
        bw = Math.min(T, x + T / 2) - Math.max(0, x) - m,
        by = r * rh + m / 2,
        bh = rh - m;
      if (bw <= 1) continue;
      const base = shade(theme.brick, (rnd() - 0.5) * 0.18);
      g.fillStyle = base;
      g.fillRect(bx, by, bw, bh);
      g.fillStyle = 'rgba(255,230,190,0.28)';
      g.fillRect(bx, by, bw, Math.max(1.5, bh * 0.18));
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.fillRect(bx, by + bh * 0.8, bw, bh * 0.2);
      // benekler
      for (let i = 0; i < 3; i++) {
        g.fillStyle = 'rgba(40,10,0,0.25)';
        g.fillRect(bx + rnd() * (bw - 3), by + rnd() * (bh - 3), 2, 2);
      }
    }
  }
  g.strokeStyle = 'rgba(0,0,0,0.35)';
  g.lineWidth = 1;
  g.strokeRect(0.5, 0.5, T - 1, T - 1);
  return cv;
}
/** Kazılamayan çelik levha: perçinli, eğimli kenar */
export function stoneTex(T, theme) {
  const cv = canvas(T, T, 0, 0);
  const g = cv.getContext('2d');
  const b = theme.stone;
  g.fillStyle = grad(g, 0, 0, T, T, [shade(b, 0.25), b, shade(b, -0.3)]);
  g.fillRect(0, 0, T, T);
  const e = Math.max(2, T * 0.09);
  g.fillStyle = 'rgba(255,255,255,0.32)';
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(T, 0);
  g.lineTo(T - e, e);
  g.lineTo(e, e);
  g.lineTo(e, T - e);
  g.lineTo(0, T);
  g.fill();
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath();
  g.moveTo(T, T);
  g.lineTo(0, T);
  g.lineTo(e, T - e);
  g.lineTo(T - e, T - e);
  g.lineTo(T - e, e);
  g.lineTo(T, 0);
  g.fill();
  for (const [x, y] of [
    [0.22, 0.22],
    [0.78, 0.22],
    [0.22, 0.78],
    [0.78, 0.78],
  ]) {
    g.fillStyle = shade(b, -0.45);
    g.beginPath();
    g.arc(x * T + 0.8, y * T + 0.8, T * 0.065, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = shade(b, 0.45);
    g.beginPath();
    g.arc(x * T, y * T, T * 0.055, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = 'rgba(0,0,0,0.5)';
  g.strokeRect(0.5, 0.5, T - 1, T - 1);
  return cv;
}
/** Tahta merdiven; gold: belirince altın ışıklı */
export function ladderTex(T, gold = false) {
  const cv = canvas(T, T, 0, 0);
  const g = cv.getContext('2d');
  const wood = gold ? '#ffd34a' : '#a8682f',
    dark = gold ? '#a86a10' : '#5a3214';
  const rail = Math.max(3, T * 0.12),
    x1 = T * 0.16,
    x2 = T * 0.84 - rail;
  // basamaklar
  for (let i = 0; i < 3; i++) {
    const y = T * (0.16 + i * 0.33);
    g.fillStyle = dark;
    g.fillRect(x1, y + 1.5, x2 - x1 + rail, Math.max(3, T * 0.1));
    g.fillStyle = wood;
    g.fillRect(x1, y, x2 - x1 + rail, Math.max(2.5, T * 0.085));
  }
  for (const x of [x1, x2]) {
    g.fillStyle = dark;
    g.fillRect(x + 1.5, 0, rail, T);
    g.fillStyle = grad(g, x, 0, x + rail, 0, [shade(wood, 0.3), wood, shade(wood, -0.25)]);
    g.fillRect(x, 0, rail, T);
  }
  if (gold) {
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = 'rgba(255,220,120,0.18)';
    g.fillRect(0, 0, T, T);
  }
  return cv;
}
/** Gemi halatı: hücrenin üst kısmında yatay, burgulu */
export function ropeTex(T) {
  const cv = canvas(T, T, 0, 0);
  const g = cv.getContext('2d');
  const y = T * 0.16,
    th = Math.max(4, T * 0.13);
  g.fillStyle = '#5b3a12';
  g.fillRect(0, y - th / 2 + 1.5, T, th);
  g.fillStyle = grad(g, 0, y - th / 2, 0, y + th / 2, ['#f3d38a', '#c8973f', '#8a5a1d']);
  g.fillRect(0, y - th / 2, T, th);
  g.strokeStyle = 'rgba(90,50,10,0.75)';
  g.lineWidth = Math.max(1, T * 0.03);
  const n = 4;
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * T;
    g.beginPath();
    g.moveTo(x - th * 0.4, y - th / 2);
    g.lineTo(x + th * 0.4, y + th / 2);
    g.stroke();
  }
  return cv;
}
/** Açık delik: koyu iç ve dipte moloz */
export function holeTex(T) {
  const cv = canvas(T, T, 0, 0);
  const g = cv.getContext('2d');
  g.fillStyle = 'rgba(10,6,4,0.55)';
  g.fillRect(T * 0.04, 0, T * 0.92, T);
  seed = 5;
  for (let i = 0; i < 9; i++) {
    g.fillStyle = i % 2 ? '#7a3a22' : '#4a2414';
    const s = T * (0.06 + rnd() * 0.08);
    g.fillRect(T * 0.1 + rnd() * T * 0.75, T - s - rnd() * T * 0.06, s, s);
  }
  return cv;
}
/** Kaba toz bulutu */
export function puffTex() {
  const cv = canvas(48, 48, 24, 24);
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(24, 24, 2, 24, 24, 24);
  gr.addColorStop(0, 'rgba(255,240,220,0.9)');
  gr.addColorStop(1, 'rgba(255,240,220,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 48, 48);
  return cv;
}
/** Tuğla kırıntısı */
export function chipTex(theme) {
  const cv = canvas(12, 10, 6, 5);
  const g = cv.getContext('2d');
  g.fillStyle = theme ? theme.brick : '#b5532f';
  g.fillRect(0, 0, 12, 10);
  g.fillStyle = 'rgba(255,230,190,0.35)';
  g.fillRect(0, 0, 12, 3);
  return cv;
}
export function glowCanvas(color, size = 96) {
  const cv = canvas(size, size, size / 2, size / 2);
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, color);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  return cv;
}
/** Parıltı yıldızı */
export function sparkTex() {
  const cv = canvas(40, 40, 20, 20);
  const g = cv.getContext('2d');
  g.fillStyle = '#fffbe0';
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2,
      r = i % 2 ? 4 : 19;
    g.lineTo(20 + Math.cos(a) * r, 20 + Math.sin(a) * r);
  }
  g.fill();
  return cv;
}

// ---------------- manzara ----------------
/** Gök, deniz, uzak liman; oyun alanının arkası (ahşap iskele duvarı) ve yan sütunlar */
export function backTex(W, theme = THEMES[0]) {
  const cv = canvas(W, 720, 0, 0);
  const g = cv.getContext('2d');
  seed = 3;
  const horizon = 430;
  g.fillStyle = grad(g, 0, 0, 0, horizon, theme.sky);
  g.fillRect(0, 0, W, horizon);
  // güneş / ay
  g.fillStyle = theme.sun;
  g.globalAlpha = 0.9;
  g.beginPath();
  g.arc(W * 0.78, 150, 52, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;
  if (theme.name === 'night')
    for (let i = 0; i < 70; i++) {
      g.fillStyle = 'rgba(255,250,220,' + (0.4 + rnd() * 0.6) + ')';
      g.fillRect(rnd() * W, rnd() * horizon * 0.8, 2, 2);
    }
  // bulutlar
  g.fillStyle = theme.name === 'storm' ? 'rgba(60,70,85,0.7)' : 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 7; i++) {
    const x = rnd() * W,
      y = 60 + rnd() * 200,
      s = 30 + rnd() * 40;
    for (let j = 0; j < 4; j++) {
      g.beginPath();
      g.ellipse(x + j * s * 0.7, y + (j % 2) * 8, s, s * 0.5, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  // uzak kıyı: evler ve deniz feneri
  g.fillStyle = theme.far;
  let x = 0;
  while (x < W) {
    const w = 40 + rnd() * 70,
      h = 40 + rnd() * 70;
    g.fillRect(x, horizon - h, w, h);
    g.beginPath();
    g.moveTo(x - 6, horizon - h);
    g.lineTo(x + w / 2, horizon - h - 26);
    g.lineTo(x + w + 6, horizon - h);
    g.fill();
    x += w + 4 + rnd() * 30;
  }
  const lx = W * 0.12;
  g.fillRect(lx - 16, horizon - 200, 32, 200);
  g.fillStyle = theme.sun;
  g.fillRect(lx - 12, horizon - 214, 24, 16);
  // deniz
  g.fillStyle = grad(g, 0, horizon, 0, 720, [theme.sea, shade(theme.sea, -0.45)]);
  g.fillRect(0, horizon, W, 720 - horizon);
  g.strokeStyle = shade(theme.sea, 0.3);
  g.lineWidth = 2;
  for (let i = 0; i < 40; i++) {
    const wx = rnd() * W,
      wy = horizon + 10 + rnd() * 280;
    g.beginPath();
    g.arc(wx, wy, 10, Math.PI * 1.1, Math.PI * 1.9);
    g.stroke();
  }
  // oyun alanı: iskele duvarı (koyu ahşap) + çerçeve
  const B = board(W);
  const pad = 10;
  g.fillStyle = '#2a170c';
  rrect(g, B.x - pad, B.y - pad, B.w + pad * 2, B.h + pad * 2, 16);
  g.fill();
  g.save();
  rrect(g, B.x, B.y, B.w, B.h, 6);
  g.clip();
  const plank = 38;
  for (let px = B.x; px < B.x + B.w; px += plank) {
    g.fillStyle = shade('#5b3a22', (rnd() - 0.5) * 0.18);
    g.fillRect(px, B.y, plank - 3, B.h);
    g.fillStyle = '#2b180c';
    g.fillRect(px + plank - 3, B.y, 3, B.h);
  }
  g.fillStyle = grad(g, 0, B.y, 0, B.y + B.h, ['rgba(0,0,0,0.05)', 'rgba(0,0,0,0.45)']);
  g.fillRect(B.x, B.y, B.w, B.h);
  g.restore();
  g.strokeStyle = '#c8973f';
  g.lineWidth = 4;
  rrect(g, B.x - pad + 2, B.y - pad + 2, B.w + pad * 2 - 4, B.h + pad * 2 - 4, 14);
  g.stroke();
  // halat süsü: çerçevenin üstünde
  return cv;
}

// ---------------- kapak / yükleme ekranı ----------------
export function drawCover(width, height, images) {
  const cv = canvas(width, height);
  const g = cv.getContext('2d');
  const theme = THEMES[0];
  g.drawImage(backTex(width, theme), 0, 0);
  const B = board(width);
  const T = B.T;
  // örnek sahne: tuğla katlar, merdivenler, halat, altınlar, korsanlar
  const map = [
    '....................',
    '....................',
    '....................',
    '....................',
    '..$.......$......$..',
    '###H###-------##H###',
    '...H.............H..',
    '...H...$.....$...H..',
    '#####H#####H#####===',
    '.....H.....H........',
    '..$..H.$...H...$....',
    '====================',
  ];
  const bt = brickTex(T, theme),
    st = stoneTex(T, theme),
    lt = ladderTex(T),
    rt = ropeTex(T);
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const ch = map[r][c],
        x = B.x + c * T,
        y = B.y + r * T;
      if (ch === '#') g.drawImage(bt, x, y);
      else if (ch === '=') g.drawImage(st, x, y);
      else if (ch === 'H') g.drawImage(lt, x, y);
      else if (ch === '-') g.drawImage(rt, x, y);
      else if (ch === '$' && images.items) putFrame(g, images.items, F.coin, x + T / 2, y + T - 2, T * 0.72);
    }
  if (images.items) {
    putFrame(g, images.items, F.pirate.walk, B.x + T * 9.5, B.y + T * 8, T * 1.3, { flip: true });
    putFrame(g, images.items, F.pirate.back, B.x + T * 17.5, B.y + T * 7, T * 1.3);
  }
  // büyük Popeye
  if (images.hero) {
    const hx = width * 0.3,
      hy = 704;
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath();
    g.ellipse(hx, hy - 4, 120, 22, 0, 0, Math.PI * 2);
    g.fill();
    putFrame(g, images.hero, F.hero.win, hx, hy, 400);
  }
  // başlık
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const tx = width * 0.3,
    ty = 118;
  g.lineJoin = 'round';
  g.font = '104px Lilita, Arial Black, sans-serif';
  g.lineWidth = 22;
  g.strokeStyle = '#0a1835';
  g.strokeText('POPEYE', tx, ty);
  g.fillStyle = grad(g, 0, ty - 50, 0, ty + 50, ['#fff27a', '#ffb32b', '#f07a1d']);
  g.fillText('POPEYE', tx, ty);
  g.font = '96px Lilita, Arial Black, sans-serif';
  g.lineWidth = 20;
  g.strokeText('GOLD', tx, ty + 92);
  g.fillStyle = grad(g, 0, ty + 46, 0, ty + 138, ['#fffbd0', '#ffd23a', '#c07a10']);
  g.fillText('GOLD', tx, ty + 92);
  if (images.items) {
    putFrame(g, images.items, F.coin, tx - 170, ty + 132, 84, { rot: -0.3 });
    putFrame(g, images.items, F.coin, tx + 172, ty + 130, 72, { rot: 0.3 });
  }
  return cv;
}
