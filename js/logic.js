// Izgara kuralları (oyun ve Node denetimi ortak kullanır).
// Karolar: '.' boş, '#' tuğla (kazılır), '=' taş (kazılmaz), 'H' merdiven, '-' halat,
// '^' gizli merdiven (tüm altınlar toplanınca belirir), 'X' sahte tuğla (tuğla gibi görünür, içinden düşülür).
// Bölüm haritasında ayrıca: '$' altın, 'P' Popeye, 'E' korsan, 'S' ıspanak kutusu.
export const COLS = 20;
export const ROWS = 12;

export function parseLevel(rows) {
  const grid = [],
    gold = [],
    enemies = [],
    spinach = [];
  let player = { c: 1, r: ROWS - 2 };
  for (let r = 0; r < ROWS; r++) {
    const line = (rows[r] || '').padEnd(COLS, '.');
    const row = [];
    for (let c = 0; c < COLS; c++) {
      let ch = line[c];
      if (ch === '$') gold.push({ c, r });
      else if (ch === 'P') player = { c, r };
      else if (ch === 'E') enemies.push({ c, r });
      else if (ch === 'S') spinach.push({ c, r });
      if ('$PES'.includes(ch)) ch = '.';
      row.push(ch);
    }
    grid.push(row);
  }
  return { grid, gold, enemies, spinach, player };
}

/**
 * Dünya: grid + açık delikler + gizli merdivenler. occ(c, r) -> o hücrede kapana düşmüş korsan var mı.
 * holes: Map 'c,r' -> { phase } ('dig' iken hâlâ dolu, 'open' / 'fill' iken boş)
 */
export class World {
  constructor(level) {
    this.grid = level.grid.map((r) => r.slice());
    this.holes = new Map();
    this.revealed = false;
    this.trapped = () => false;
  }
  t(c, r) {
    if (c < 0 || c >= COLS || r >= ROWS) return '=';
    if (r < 0) return '.';
    return this.grid[r][c];
  }
  hole(c, r) {
    const h = this.holes.get(c + ',' + r);
    return h && h.phase !== 'dig' ? h : null;
  }
  solid(c, r) {
    const t = this.t(c, r);
    if (t === '=') return true;
    if (t === '#') return !this.hole(c, r);
    return false;
  }
  ladder(c, r) {
    const t = this.t(c, r);
    return t === 'H' || (t === '^' && this.revealed);
  }
  rope(c, r) {
    return this.t(c, r) === '-';
  }
  /** (c, r) hücresinin üstünde durulabilir mi */
  stand(c, r, forEnemy = false) {
    return this.solid(c, r) || this.ladder(c, r) || this.trapped(c, r, forEnemy);
  }
  falls(c, r, forEnemy = false) {
    if (r >= ROWS - 1) return false;
    if (this.ladder(c, r) || this.rope(c, r)) return false;
    return !this.stand(c, r + 1, forEnemy);
  }
  /** Bir adımda gidilebilecek hücreler (kazmadan). dir: 'L' 'R' 'U' 'D' */
  step(c, r, dir, forEnemy = false) {
    if (this.falls(c, r, forEnemy)) return dir === 'F' ? [c, r + 1] : null;
    if (dir === 'L' || dir === 'R') {
      const nc = c + (dir === 'L' ? -1 : 1);
      return this.solid(nc, r) ? null : [nc, r];
    }
    if (dir === 'U') return this.ladder(c, r) && r > 0 && !this.solid(c, r - 1) ? [c, r - 1] : null;
    if (dir === 'D') {
      if (r >= ROWS - 1 || this.solid(c, r + 1)) return null;
      if (this.ladder(c, r + 1) || this.ladder(c, r) || this.rope(c, r)) return [c, r + 1];
      return null;
    }
    return null;
  }
  /** Kazılabilir mi: (c, r)'de duran kişi s yönüne (-1 / 1) */
  canDig(c, r, s) {
    const bc = c + s,
      br = r + 1;
    if (br >= ROWS || bc < 0 || bc >= COLS) return false;
    if (this.t(bc, br) !== '#' || this.holes.has(bc + ',' + br)) return false;
    if (this.solid(bc, r) || this.ladder(bc, r)) return false;
    return true;
  }
  /** Gizli merdivenler dahil üstten çıkış hücresi mi */
  exitAt(c, r) {
    return r === 0 && this.ladder(c, r);
  }
}

const DIRS = ['L', 'R', 'U', 'D'];
/** BFS: from -> her hücreye ilk adım yönü. Korsan yapay zekâsı kullanır. */
export function routeTo(world, from, goal, forEnemy = true) {
  const key = (c, r) => r * COLS + c;
  const first = new Int8Array(COLS * ROWS).fill(-1);
  const seen = new Uint8Array(COLS * ROWS);
  const q = [[from.c, from.r]];
  seen[key(from.c, from.r)] = 1;
  while (q.length) {
    const [c, r] = q.shift();
    if (c === goal.c && r === goal.r) return first[key(c, r)];
    const fall = world.falls(c, r, forEnemy);
    const opts = fall ? ['F'] : DIRS;
    for (let i = 0; i < opts.length; i++) {
      const n = world.step(c, r, opts[i], forEnemy);
      if (!n || n[1] < 0) continue;
      const k = key(n[0], n[1]);
      if (seen[k]) continue;
      seen[k] = 1;
      first[k] = c === from.c && r === from.r ? (fall ? 4 : i) : first[key(c, r)];
      q.push(n);
    }
  }
  return -1;
}
export const DIR_OF = ['L', 'R', 'U', 'D', 'F'];
