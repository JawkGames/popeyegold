// Node'da sahte Phaser ile oyun mantığı denemesi: node tools/sim.mjs [saniye]
// Bot en yakın altına yürür (yol yoksa kazar); çökme, takılma ve bölüm bitirme sayılır.
const noop = () => {};
const chain = () =>
  new Proxy(
    { x: 0, y: 0, scale: 1, rotation: 0, alpha: 1, visible: true },
    {
      get(t, k) {
        if (k in t) return t[k];
        return (...a) => {
          if (k === 'setPosition') (t.x = a[0]), (t.y = a[1]);
          if (k === 'setVisible') t.visible = a[0];
          if (k === 'setAlpha') t.alpha = a[0];
          if (k === 'setScale') t.scale = a[0];
          return p;
        };
      },
      set(t, k, v) {
        t[k] = v;
        return true;
      },
    },
  );
let p;
const ctx = new Proxy({}, { get: (t, k) => (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop: noop }) : noop), set: () => true });
globalThis.document = {
  createElement: () => ({ getContext: () => ctx, width: 0, height: 0 }),
};
globalThis.window = globalThis;
// navigator Node 22'de hazır
globalThis.Phaser = {
  Scene: class {
    constructor() {
      this.textures = { set: new Set(), exists: (k) => this.textures.set.has(k), addCanvas: (k) => this.textures.set.add(k), addSpriteSheet: (k) => this.textures.set.add(k) };
      this.add = {
        image: () => (p = chain()),
        text: () => (p = chain()),
        rectangle: () => (p = chain()),
      };
      this.scale = { width: 1280, on: noop };
      this.time = { now: 0 };
    }
  },
  BlendModes: { ADD: 1 },
};
const { GameScene } = await import('../js/game.js');
const { routeTo, DIR_OF } = await import('../js/logic.js');
const { LEVELS } = await import('../js/levels.js');

// planlayıcı: kazma dahil BFS, ilk eylemi döndürür (null = yol yok)
function plan(w, from, goal) {
  const key = (c, r) => r * 20 + c;
  const seen = new Map([[key(from.c, from.r), null]]);
  const q = [[from.c, from.r, null, 0]];
  while (q.length) {
    const [c, r, first, n] = q.shift();
    if (c === goal.c && r === goal.r) return (plan.len = n), first || 'here';
    const dug = w.t(c, r) === '#';
    const solid = (x, y) => !(x === c && y === r) && w.solid(x, y);
    const add = (x, y, act) => {
      if (y < 0 || y > 11 || x < 0 || x > 19) return;
      const k = key(x, y);
      if (seen.has(k) || (plan.danger && plan.danger.has(k))) return;
      seen.set(k, 1);
      q.push([x, y, first || act, n + 1]);
    };
    if (w.falls(c, r) && !(dug && solid(c, r + 1))) {
      add(c, r + 1, 'F');
      continue;
    }
    for (const d of ['L', 'R', 'U', 'D']) {
      const n = w.step(c, r, d);
      if (n) add(n[0], n[1], d);
    }
    if (dug) for (const s of [-1, 1]) if (!solid(c + s, r)) add(c + s, r, s < 0 ? 'L' : 'R');
    for (const s of [-1, 1]) if (w.canDig(c, r, s) && !w.falls(c, r)) add(c + s, r + 1, s < 0 ? 'digL' : 'digR');
  }
  return null;
}
const inp = {
  d: null,
  q: [],
  dir() {
    return this.d;
  },
  take() {
    return this.q.shift() || null;
  },
  reset() {
    this.q = [];
  },
};
const stats = { clear: 0, die: 0, over: 0, states: {} };
const s = new GameScene({
  input: inp,
  audio: { play: noop },
  save: { setHiScore: noop, unlock: noop },
  images: {},
  t: (k) => k,
  ui: (st) => {
    stats.states[st] = (stats.states[st] || 0) + 1;
    if (st === 'clear') {
      stats.clear++;
      stats.cleared = (stats.cleared || []).concat(s.stage);
      if (only) s.start(s.stage);
      else s.next();
    }
    if (st === 'dying') stats.dieAt = Object.assign(stats.dieAt || {}, { [s.stage]: ((stats.dieAt || {})[s.stage] || 0) + 1 });
    if (st === 'over') {
      stats.over++;
      s.start(s.stage);
    }
  },
  ready: noop,
});
s.create();
const startStage = +process.argv[3] || 1;
const noPir = process.argv.includes('nopir');
const only = process.argv.includes('only');
if (noPir) {
  const sp = s.spawnObjects.bind(s);
  s.spawnObjects = () => {
    s.pirStart = [];
    sp();
  };
}
const od = s.die.bind(s);
s.die = (r) => {
  if (s.state === 'play' && !r) {
    const near = s.pirates.some((e) => e.mode !== 'spawn' && Math.abs(s.pos(e)[0] - s.pos(s.p)[0]) < 0.7 && Math.abs(s.pos(e)[1] - s.pos(s.p)[1]) < 0.7);
    const k = near ? 'pirate' : 'hole@' + s.p.c + ',' + s.p.r;
    stats.cause = stats.cause || {};
    stats.cause[k] = (stats.cause[k] || 0) + 1;
  }
  od(r);
};
s.start(startStage);
const secs = +process.argv[2] || 600;
let stuck = 0,
  lastKey = '',
  perStage = {};
for (let f = 0; f < secs * 60; f++) {
  s.time.now += 1000 / 60;
  // bot
  if (s.state === 'play') {
    const h = s.p.moving ? { c: s.p.tc, r: s.p.tr } : s.p;
    const w = s.w;
    const golds = s.golds.filter((g) => !g.taken);
    let goal = null,
      act = null;
    plan.danger = new Set();
    for (const e of s.pirates)
      if (e.mode !== 'spawn' && e.mode !== 'trap')
        for (const [a, b] of [[e.c, e.r], [e.tc, e.tr]])
          for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (Math.abs(dx) + Math.abs(dy) <= 1) plan.danger.add((b + dy) * 20 + a + dx);
    if (s.exitOpen) {
      for (let c = 0; c < 20; c++) if (w.ladder(c, 0)) goal = { c, r: 0 };
      act = goal && plan(w, h, goal);
      if (act === 'here') act = 'U';
    } else {
      let best = 1e9;
      for (const g of golds) {
        const a = plan(w, h, g);
        if (a && plan.len < best) (best = plan.len), (goal = g), (act = a);
      }
    }
    if (act === 'digL' || act === 'digR') {
      inp.d = null;
      if (!s.p.moving && s.p.mode !== 'dig' && f % 8 === 0) inp.q.push(act);
    } else if (act && act !== 'here' && act !== 'F') {
      const P = s.p,
        opp = { L: 'R', R: 'L', U: 'D', D: 'U' };
      const cur = P.moving ? (P.tc < P.c ? 'L' : P.tc > P.c ? 'R' : P.tr < P.r ? 'U' : 'D') : null;
      inp.d = P.moving && act === opp[cur] ? null : act;
    }
    else if (act) inp.d = null;
    else {
      inp.d = ['L', 'R', 'U', 'D'][Math.floor(f / 40) % 4];
    }
    // korsan yakındaysa kaz
    for (const e of s.pirates)
      if (e.mode !== 'spawn' && e.r === h.r && Math.abs(e.c - h.c) <= 3 && Math.abs(e.c - h.c) >= 2 && f % 10 === 0) inp.q.push(e.c < h.c ? 'digL' : 'digR');
    const key = h.c + ',' + h.r + ',' + s.goldLeft;
    if (key === lastKey) stuck++;
    else stuck = 0;
    lastKey = key;
    if (stuck > 60 * 25) {
      s.restartLevel();
      stuck = 0;
      stats.restart = (stats.restart || 0) + 1;
    }
  }
  if (s.state === 'pause' || s.state === 'menu') s.start(1);
  s.update(0, 1000 / 60);
  if (process.argv.includes('trace') && f % 30 === 0) console.log(f, s.state, s.p.c, s.p.r, s.p.tc, s.p.tr, s.p.t.toFixed(2), s.p.mode, s.p.moving, inp.d, s.goldLeft, JSON.stringify(inp.q), s.p.pend, s.p.digT.toFixed(2));
  perStage[s.stage] = (perStage[s.stage] || 0) + 1;
}
console.log(JSON.stringify(stats.cause), stats.clear, 'son bölüm', s.stage, 'skor', s.score);
console.log('bölümde geçen sn:', Object.entries(perStage).map(([k, v]) => k + ':' + Math.round(v / 60)).join(' '));
