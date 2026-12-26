// Bölüm denetimi: node tools/check-levels.mjs
// Her altına başlangıçtan gidilebiliyor mu, her altından (gizli merdivenler açıkken) çıkışa varılabiliyor mu?
// Kazma yaklaşık modellenir: duran kişi yanındaki alt tuğlayı kazıp içine düşebilir; kazılmış hücre o an boş sayılır.
import { LEVELS } from '../js/levels.js';
import { parseLevel, COLS, ROWS } from '../js/logic.js';

function check(rows, n) {
  const errs = [];
  if (rows.length !== ROWS) errs.push('satır sayısı ' + rows.length);
  rows.forEach((l, i) => l.length !== COLS && errs.push('satır ' + i + ' uzunluk ' + l.length));
  const L = parseLevel(rows);
  const g = L.grid;
  const T = (c, r) => (c < 0 || c >= COLS || r >= ROWS ? '=' : r < 0 ? '.' : g[r][c]);
  function reach(from, revealed, dig) {
    const ladder = (c, r) => T(c, r) === 'H' || (revealed && T(c, r) === '^');
    const seen = new Set([from.c + ',' + from.r]);
    const q = [[from.c, from.r]];
    let exit = false;
    while (q.length) {
      const [c, r] = q.shift();
      const solid = (x, y) => !(x === c && y === r) && (T(x, y) === '=' || T(x, y) === '#');
      const push = (x, y) => {
        if (y < 0 || y >= ROWS || x < 0 || x >= COLS) return;
        const k = x + ',' + y;
        if (!seen.has(k)) seen.add(k), q.push([x, y]);
      };
      if (r === 0 && ladder(c, 0)) exit = true;
      const falls = r < ROWS - 1 && !ladder(c, r) && T(c, r) !== '-' && !solid(c, r + 1) && !ladder(c, r + 1);
      if (falls) {
        push(c, r + 1);
        continue;
      }
      for (const s of [-1, 1]) if (!solid(c + s, r)) push(c + s, r);
      if (ladder(c, r) && r > 0 && !solid(c, r - 1)) push(c, r - 1);
      if (r < ROWS - 1 && !solid(c, r + 1) && (ladder(c, r + 1) || ladder(c, r) || T(c, r) === '-')) push(c, r + 1);
      if (dig)
        for (const s of [-1, 1])
          if (T(c + s, r + 1) === '#' && !solid(c + s, r) && !ladder(c + s, r) && c + s >= 0 && c + s < COLS) push(c + s, r + 1);
    }
    return { seen, exit };
  }
  const a = reach(L.player, false, true);
  const plain = reach(L.player, false, false);
  let needDig = 0;
  for (const p of L.gold) {
    if (!a.seen.has(p.c + ',' + p.r)) errs.push('altına gidilemiyor ' + p.c + ',' + p.r);
    else if (!plain.seen.has(p.c + ',' + p.r)) needDig++;
    if (!reach(p, true, true).exit) errs.push('altından çıkış yok ' + p.c + ',' + p.r);
  }
  for (const p of L.spinach) if (!a.seen.has(p.c + ',' + p.r)) errs.push('ıspanağa gidilemiyor ' + p.c + ',' + p.r);
  if (!L.gold.length) errs.push('altın yok');
  if (!L.enemies.length) errs.push('korsan yok');
  // havada duran altın / korsan / oyuncu (yakalanabilir ama uyarı)
  const air = (p) => p.r < ROWS - 1 && T(p.c, p.r) !== '-' && T(p.c, p.r) !== 'H' && !['#', '=', 'H'].includes(T(p.c, p.r + 1));
  const warn = [];
  for (const p of L.gold) if (air(p)) warn.push('havada altın ' + p.c + ',' + p.r);
  if (air(L.player)) warn.push('oyuncu havada');
  console.log(
    (errs.length ? '✗' : '✓') + ' ' + n + '  altın ' + L.gold.length + ' (kazmalı ' + needDig + ')  korsan ' + L.enemies.length,
    errs.join('; '),
    warn.length ? ' [' + warn.join('; ') + ']' : '',
  );
  return errs.length === 0;
}
let ok = true;
LEVELS.forEach((rows, i) => (ok = check(rows, i + 1) && ok));
process.exit(ok ? 0 : 1);
