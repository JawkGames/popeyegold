// Oyun mantığı + çizim (Phaser sahnesi).
// Popeye liman iskelesindeki katlarda koşar, merdiven tırmanır, halata tutunur ve tüm altınları toplar.
// Yanındaki alt tuğlayı yumrukla kırıp (kazma) geçici delik açar: delik bir süre sonra kendiliğinden dolar.
// Korsanlar Popeye'yi kovalar, deliğe düşünce bir süre takılır (üstünden geçilebilir), delik dolarsa ezilip üstte yeniden belirir.
// Korsan altın alabilir; deliğe düşünce bırakır. Tüm altın toplanınca gizli merdivenler belirir; en üstten çıkınca bölüm biter.
// Ispanak kutusu: kısa süre korsanlara dokunmak onları uçurur. Ölünce bölüm baştan başlar.
import { C, THEMES, board, enemySpeed } from './config.js';
import { COLS, ROWS, World, parseLevel, routeTo, DIR_OF } from './logic.js';
import { LEVELS } from './levels.js';
import { SHEETS, F, UNIT, brickTex, stoneTex, ladderTex, ropeTex, holeTex, puffTex, chipTex, glowCanvas, sparkTex, backTex } from './art.js';

const rand = (a, b) => a + Math.random() * (b - a);
const Z = { tile: 10, ladder: 11, hole: 12, gold: 20, pirate: 30, hero: 32, fx: 40, text: 50 };
const HERO = 1.42; // karo boyuna göre çizim boyu
const PIR = 1.36;

export class GameScene extends Phaser.Scene {
  constructor(hooks) {
    super('game');
    this.hooks = hooks; // { input, audio, save, images, t, ui(state), ready(scene) }
    this.state = 'menu';
    this.score = 0;
    this.stage = 1;
    this.lives = C.lives;
    this.left = 0;
    this.level = null;
  }

  // ---------- kurulum ----------
  create() {
    const { images } = this.hooks;
    for (const k of Object.keys(SHEETS))
      if (images[k] && !this.textures.exists(k))
        this.textures.addSpriteSheet(k, images[k], { frameWidth: SHEETS[k].cell, frameHeight: SHEETS[k].cell });
    this.tex('puff', puffTex);
    this.tex('spark', sparkTex);
    this.tex('glowG', () => glowCanvas('rgba(140,255,110,0.85)', 160));
    this.tex('glowY', () => glowCanvas('rgba(255,215,90,0.75)', 120));
    this.back = this.add.image(0, 0, '__DEFAULT').setOrigin(0, 0).setDepth(0);
    this.tiles = [];
    this.golds = [];
    this.pirates = [];
    this.fx = [];
    this.holeImgs = new Map();
    this.heroGlow = this.add.image(0, 0, 'glowG').setBlendMode(Phaser.BlendModes.ADD).setVisible(false).setDepth(Z.hero - 1);
    this.hero = this.sprite('hero').setDepth(Z.hero);
    this.hero.setVisible(false);
    this.dim = this.add.rectangle(0, 0, 2000, 720, 0x000000, 0).setOrigin(0, 0).setDepth(Z.text - 1);
    this.p = null;
    this.key = '';
    this.loadLevel(1);
    this.B = board(this.scale.width);
    this.spawnObjects();
    this.layout();
    this.scale.on('resize', () => this.layout());
    this.hooks.ready(this);
  }

  tex(name, make) {
    if (!this.textures.exists(name)) this.textures.addCanvas(name, make());
    return name;
  }
  sprite(sheet) {
    const im = this.add.image(0, 0, this.textures.exists(sheet) ? sheet : '__DEFAULT');
    im.setOrigin(0.5, SHEETS[sheet].base / SHEETS[sheet].cell);
    return im;
  }

  // ---------- bölüm / yerleşim ----------
  get idx() {
    return (this.stage - 1) % LEVELS.length;
  }
  get lap() {
    return Math.floor((this.stage - 1) / LEVELS.length);
  }
  get theme() {
    return THEMES[this.idx % THEMES.length];
  }
  /** Haritayı okur, dünyayı ve nesneleri baştan kurar (ölünce de çağrılır) */
  loadLevel(stage) {
    this.stage = stage;
    this.level = parseLevel(LEVELS[this.idx]);
    this.w = new World(this.level);
    this.w.trapped = (c, r) => this.pirates.some((e) => e.mode === 'trap' && e.c === c && e.r === r);
    this.exitOpen = false;
    this.goldLeft = this.level.gold.length;
    this.left = this.goldLeft;
    this.dug = 0;
    this.trappedN = 0;
    this.p = { kind: 'hero', c: this.level.player.c, r: this.level.player.r, tc: 0, tr: 0, t: 0, moving: false, mode: 'stand', face: 1, anim: 0, power: 0, digT: 0, pend: null, pendT: 0, eat: 0 };
    this.pirStart = this.level.enemies;
    this.speedK = enemySpeed(this.stage, this.lap);
  }
  /** Ekran boyu ya da bölüm değişince karoları ve nesneleri yeniden kurar */
  layout() {
    const W = (this.W = this.scale.width);
    this.B = board(W);
    const T = this.B.T;
    this.dim.setSize(W, 720);
    const th = this.theme;
    const key = 'back_' + th.name + '_' + W;
    this.tex(key, () => backTex(W, th));
    this.back.setTexture(key);
    // karo dokuları (boy + tema)
    const s = '_' + T + '_' + th.name;
    this.K = {
      brick: [0, 1, 2].map((v) => this.tex('brick' + v + s, () => brickTex(T, th, v))),
      stone: this.tex('stone' + s, () => stoneTex(T, th)),
      ladder: this.tex('ladder_' + T, () => ladderTex(T)),
      gladder: this.tex('gladder_' + T, () => ladderTex(T, true)),
      rope: this.tex('rope_' + T, () => ropeTex(T)),
      hole: this.tex('hole_' + T, () => holeTex(T)),
      chip: this.tex('chip_' + th.name, () => chipTex(th)),
    };
    this.buildTiles();
    for (const it of this.golds) it.img.setScale((T * (it.kind === 'gold' ? 0.72 : 0.86)) / UNIT);
    for (const e of this.pirates) e.img.setScale((T * PIR) / UNIT), e.coin.setScale((T * 0.42) / UNIT);
    this.hero.setScale((T * HERO) / UNIT);
    this.heroGlow.setScale((T * 3) / 160);
    for (const v of this.holeImgs.values()) v.pit.destroy();
    this.holeImgs = new Map();
    this.syncHoles();
    this.holeCrops();
  }
  /** Bölüm başında: altınlar, ıspanak, korsanlar yeniden */
  spawnObjects() {
    for (const g of this.golds) g.img.destroy();
    for (const e of this.pirates) e.img.destroy(), e.coin.destroy();
    for (const f of this.fx) if (!f.keep) f.img.destroy();
    for (const h of this.holeImgs.values()) h.pit.destroy();
    this.golds = [];
    this.pirates = [];
    this.fx = [];
    this.holeImgs = new Map();
    this.origGold = this.level.gold.map((p) => ({ ...p }));
    for (const p of this.level.gold) this.addGold(p.c, p.r, 'gold');
    for (const p of this.level.spinach) this.addGold(p.c, p.r, 'spinach');
    for (const p of this.pirStart) this.addPirate(p.c, p.r);
  }
  buildTiles() {
    for (const im of this.tiles) im.destroy();
    this.tiles = [];
    this.fx = this.fx.filter((f) => !f.keep);
    this.brickImg = new Map();
    this.hidden = [];
    const { T, x, y } = this.B;
    const g = this.w.grid;
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const ch = g[r][c];
        let k = null;
        if (ch === '#' || ch === 'X') k = this.K.brick[(c * 7 + r * 3) % 3];
        else if (ch === '=') k = this.K.stone;
        else if (ch === 'H') k = this.K.ladder;
        else if (ch === '-') k = this.K.rope;
        else if (ch === '^') k = this.K.gladder;
        if (!k) continue;
        const im = this.add.image(x + c * T, y + r * T, k).setOrigin(0, 0).setDepth(ch === 'H' || ch === '^' ? Z.ladder : Z.tile);
        if (ch === '^') {
          im.setVisible(this.w.revealed);
          this.hidden.push(im);
        }
        if (ch === '#') this.brickImg.set(c + ',' + r, im);
        this.tiles.push(im);
      }
  }
  addGold(c, r, kind) {
    const T = this.B.T;
    const img = this.sprite('items').setFrame(kind === 'gold' ? F.coin : F.spinach);
    img.setScale((T * (kind === 'gold' ? 0.72 : 0.86)) / UNIT).setDepth(Z.gold);
    const it = { c, r, kind, img, ph: Math.random() * 6 };
    this.golds.push(it);
    return it;
  }
  addPirate(c, r) {
    const T = this.B.T;
    const img = this.sprite('items').setFrame(F.pirate.stand).setScale((T * PIR) / UNIT).setDepth(Z.pirate);
    const coin = this.sprite('items').setFrame(F.coin).setScale((T * 0.42) / UNIT).setDepth(Z.pirate + 1).setVisible(false);
    const e = { kind: 'pirate', c, r, tc: c, tr: r, t: 0, moving: false, mode: 'stand', face: -1, anim: Math.random(), img, coin, gold: false, carry: 0, wait: 1.4 + Math.random() * 0.8, trapT: 0, spawnT: 0 };
    this.pirates.push(e);
    return e;
  }

  // ---------- oyun akışı ----------
  /** Yeni oyun: verilen bölümden başlar */
  start(stage = 1) {
    this.score = 0;
    this.lives = C.lives;
    this.used = false;
    this.beginStage(stage);
  }
  next() {
    this.beginStage(this.stage + 1);
  }
  continueGame() {
    this.used = true;
    this.lives = 1;
    this.beginStage(this.stage, true);
  }
  /** Bölümü baştan kur (retry: ölünce aynı bölüm) */
  beginStage(stage, retry = false) {
    if (!retry) {
      this.stageScore = this.score;
      this.livesAtStart = this.lives;
    }
    this.loadLevel(stage);
    this.spawnObjects();
    this.layout();
    this.result = null;
    this.mode('intro');
    this.timer = C.intro;
    this.hooks.input.reset();
  }
  /** Duraklat menüsünden: can harcayıp bölümü baştan başlat */
  restartLevel() {
    if (this.state === 'menu') return;
    this.state = 'play';
    this.die(true);
  }
  mode(s) {
    this.state = s;
    this.hooks.ui(s);
  }

  addScore(n, c, r, color) {
    if (!n) return;
    this.score += n;
    this.hooks.save.setHiScore(this.score);
    if (c !== undefined) this.popup('+' + n, c, r, color);
  }
  /** Hücre üstünde yükselen yazı */
  popup(text, c, r, color = '#ffe27a', size = 28) {
    const { T, x, y } = this.B;
    const img = this.add
      .text(x + (c + 0.5) * T, y + r * T, text, { fontFamily: 'Lilita, Arial', fontSize: size + 'px', color, stroke: '#0a1835', strokeThickness: 6 })
      .setOrigin(0.5)
      .setDepth(Z.text);
    this.fx.push({ img, vy: -50, life: 1.1, t: 0, text: true });
  }
  puff(px, py, n = 3, scale = 0.8) {
    for (let i = 0; i < n; i++) {
      const img = this.add.image(px + rand(-10, 10), py + rand(-6, 6), 'puff').setDepth(Z.fx).setScale(scale * rand(0.6, 1.1)).setAlpha(0.8);
      this.fx.push({ img, vx: rand(-30, 30), vy: rand(-40, -10), life: rand(0.4, 0.7), t: 0, grow: 1.2 });
    }
  }
  chips(px, py, n = 6) {
    for (let i = 0; i < n; i++) {
      const img = this.add.image(px + rand(-12, 12), py, this.K.chip).setDepth(Z.fx).setScale(rand(0.6, 1.1));
      this.fx.push({ img, vx: rand(-110, 110), vy: rand(-260, -120), g: 900, spin: rand(-8, 8), life: rand(0.5, 0.8), t: 0 });
    }
  }
  sparks(px, py, n = 5) {
    for (let i = 0; i < n; i++) {
      const img = this.add.image(px, py, 'spark').setDepth(Z.fx).setScale(rand(0.4, 0.8)).setBlendMode(Phaser.BlendModes.ADD);
      const a = rand(0, Math.PI * 2),
        v = rand(60, 160);
      this.fx.push({ img, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.35, 0.6), t: 0, spin: rand(-6, 6) });
    }
  }

  // ---------- döngü ----------
  update(_, delta) {
    const dt = Math.min(0.05, delta / 1000);
    if (['play', 'intro', 'dying', 'clearing'].includes(this.state)) this.tick(dt);
    else if (this.state === 'menu') this.fxTick(dt);
    if (this.level) this.draw(dt);
  }
  tick(dt) {
    this.fxTick(dt);
    if (this.state === 'intro') {
      this.timer -= dt;
      if (this.timer <= 0 || this.hooks.input.dir()) this.mode('play');
      return;
    }
    if (this.state === 'dying') {
      this.timer -= dt;
      this.p.anim += dt;
      if (this.timer <= 0) {
        this.lives--;
        if (this.lives <= 0) this.mode('over');
        else this.beginStage(this.stage, true);
      }
      return;
    }
    if (this.state === 'clearing') {
      this.timer -= dt;
      this.p.anim += dt;
      if (this.timer <= 0) this.mode('clear');
      return;
    }
    this.holeTick(dt);
    if (this.state !== 'play') return;
    this.heroTick(dt);
    if (this.state !== 'play') return;
    for (const e of this.pirates) this.pirateTick(e, dt);
    this.touchTick();
  }

  // ---------- hareket ortak ----------
  speedOf(e) {
    const k = e.kind === 'hero' ? 1 : this.speedK;
    return (e.move === 'fall' ? C.fall : e.move === 'climb' ? C.climb : e.move === 'rope' ? C.rope : C.run) * (e.move === 'fall' ? 1 : k);
  }
  go(e, c, r, move) {
    e.tc = c;
    e.tr = r;
    e.t = 0;
    e.moving = true;
    e.move = move;
    e.mode = move;
    if (c !== e.c) e.face = c < e.c ? -1 : 1;
  }
  /** e'yi dt kadar yürütür; hücreye varınca arrive, yeni karar için decide */
  advance(e, dt, decide, arrive) {
    let left = dt;
    for (let guard = 0; left > 0 && guard < 4; guard++) {
      if (!e.moving && !decide()) break;
      const v = this.speedOf(e);
      const need = (1 - e.t) / v;
      if (left < need) {
        e.t += left * v;
        e.anim += left * v;
        left = 0;
      } else {
        left -= need;
        e.anim += need * v;
        e.c = e.tc;
        e.r = e.tr;
        e.t = 0;
        e.moving = false;
        arrive();
        if (this.state !== 'play') return;
      }
    }
  }
  pos(e) {
    return e.moving ? [e.c + (e.tc - e.c) * e.t, e.r + (e.tr - e.r) * e.t] : [e.c, e.r];
  }
  /** Hareket türü: yatay -> koşma / halat, dikey -> tırmanma / düşme */
  moveKind(c, r, n, d) {
    const w = this.w;
    if (d === 'L' || d === 'R') return w.rope(n[0], n[1]) ? 'rope' : 'run';
    if (d === 'U') return 'climb';
    return w.ladder(n[0], n[1]) || w.ladder(c, r) ? 'climb' : 'fall';
  }

  // ---------- Popeye ----------
  heroTick(dt) {
    const p = this.p,
      inp = this.hooks.input;
    p.power = Math.max(0, p.power - dt);
    p.eat = Math.max(0, p.eat - dt);
    let a;
    while ((a = inp.take())) {
      p.pend = a;
      p.pendT = 0.35;
    }
    p.pendT -= dt;
    if (p.pendT <= 0) p.pend = null;
    if (p.mode === 'dig') {
      p.digT -= dt;
      if (p.digT > 0) return;
      p.mode = 'stand';
    }
    // yatay / dikey koşarken ters yöne basınca hemen döner
    const d = inp.dir();
    if (p.moving && p.move !== 'fall' && d) {
      const back =
        (p.tc > p.c && d === 'L') || (p.tc < p.c && d === 'R') || (p.tr < p.r && d === 'D') || (p.tr > p.r && d === 'U' && p.move === 'climb');
      if (back) {
        [p.c, p.tc] = [p.tc, p.c];
        [p.r, p.tr] = [p.tr, p.r];
        p.t = 1 - p.t;
        if (p.tc !== p.c) p.face = p.tc < p.c ? -1 : 1;
      }
    }
    // kazma isteği: bir hücreye varınca (ya da dururken) uygulanır; yarıdan önceyse geri dönülür
    if (p.pend && p.moving && p.move !== 'fall' && p.t < 0.35) {
      [p.c, p.tc] = [p.tc, p.c];
      [p.r, p.tr] = [p.tr, p.r];
      p.t = 1 - p.t;
    }
    this.advance(
      p,
      dt,
      () => this.heroDecide(),
      () => this.heroArrive(),
    );
  }
  heroDecide() {
    const p = this.p,
      w = this.w,
      { c, r } = p;
    if (w.falls(c, r)) {
      this.go(p, c, r + 1, 'fall');
      return true;
    }
    if (p.pend) {
      const s = p.pend === 'digL' ? -1 : 1;
      p.pend = null;
      if (this.dig(s)) return false;
    }
    const d = this.hooks.input.dir();
    if (d === 'U' && r === 0 && w.ladder(c, 0) && this.exitOpen) {
      this.beginClear();
      return false;
    }
    p.mode = w.rope(c, r) ? 'hang' : w.ladder(c, r) && !w.stand(c, r + 1) ? 'cling' : 'stand';
    if (!d) return false;
    if (d === 'L' || d === 'R') p.face = d === 'L' ? -1 : 1;
    const n = w.step(c, r, d);
    if (!n || n[1] < 0) return false;
    this.go(p, n[0], n[1], this.moveKind(c, r, n, d));
    return true;
  }
  heroArrive() {
    const p = this.p;
    for (const it of this.golds) {
      if (it.taken || it.c !== p.c || it.r !== p.r) continue;
      it.taken = true;
      it.img.setVisible(false);
      const { T, x, y } = this.B;
      this.sparks(x + (p.c + 0.5) * T, y + (p.r + 0.5) * T, 7);
      if (it.kind === 'gold') {
        this.hooks.audio.play('tip', 0.8, 1.1);
        this.addScore(C.scores.gold, p.c, p.r);
        this.goldLeft--;
        this.checkReveal();
      } else {
        p.power = C.power;
        p.eat = 0.6;
        this.hooks.audio.play('pickup');
        this.popup(this.hooks.t('power'), p.c, p.r - 1, '#9dff7a', 30);
      }
    }
  }
  /** s yönündeki alt tuğlayı kırar */
  dig(s) {
    const p = this.p,
      w = this.w;
    if (!w.canDig(p.c, p.r, s)) return false;
    const bc = p.c + s,
      br = p.r + 1;
    // üstünde ya da içinde korsan varsa kazılmaz
    if (this.pirates.some((e) => e.mode !== 'spawn' && [e.c, e.tc].includes(bc) && [e.r, e.tr].some((rr) => rr === p.r || rr === br))) return false;
    w.holes.set(bc + ',' + br, { c: bc, r: br, phase: 'dig', t: C.dig });
    p.mode = 'dig';
    p.digT = C.dig;
    p.face = s;
    p.moving = false;
    this.dug++;
    const { T, x, y } = this.B;
    this.chips(x + (bc + 0.5) * T, y + br * T + 4, 6);
    this.puff(x + (bc + 0.5) * T, y + br * T, 2, 0.7);
    this.hooks.audio.play('push', 0.7, 0.8);
    this.hooks.audio.play('crumble', 0.6);
    this.syncHoles();
    return true;
  }
  checkReveal() {
    this.left = this.goldLeft;
    if (this.goldLeft > 0 || this.exitOpen) return;
    this.exitOpen = true;
    this.w.revealed = true;
    for (const im of this.hidden) {
      im.setVisible(true).setAlpha(0);
      this.fx.push({ img: im, fadeIn: true, life: 0.8, t: 0, keep: true });
    }
    this.hooks.audio.play('bell');
    this.hooks.audio.play('register', 0.7);
    const top = this.hidden.length ? this.hidden[0] : null;
    if (top) {
      const { T, x, y } = this.B;
      this.sparks(top.x + T / 2, top.y + T / 2, 10);
    }
    const p = this.p;
    this.popup(this.hooks.t('escape'), p.c, Math.max(1, p.r - 1), '#ffe27a', 34);
  }
  beginClear() {
    const lap = this.lap;
    this.clearBonus = C.scores.clear + C.scores.perStage * (this.stage - 1) + lap * 500;
    this.result = { gold: this.level.gold.length, trapped: this.trappedN, dug: this.dug };
    this.addScore(this.clearBonus);
    this.lifeGained = this.lives < C.maxLives;
    if (this.lifeGained) this.lives++;
    this.hooks.save.unlock(this.stage + 1);
    this.hooks.audio.play('clear');
    this.hooks.audio.play(this.idx === LEVELS.length - 1 ? 'victory' : 'applause', 0.6);
    this.p.mode = 'win';
    this.p.anim = 0;
    this.mode('clearing');
    this.timer = C.clearPause;
  }
  /** Popeye öldü (ya da duraklatmadan yeniden başlatıldı) */
  die(restart = false) {
    if (this.state !== 'play') return;
    const p = this.p;
    p.mode = 'dead';
    p.anim = 0;
    this.hooks.audio.play(restart ? 'click' : 'die');
    this.mode('dying');
    this.timer = restart ? 0.4 : C.deathPause;
  }

  // ---------- delikler ----------
  holeTick(dt) {
    const w = this.w;
    let changed = false;
    for (const [k, h] of w.holes) {
      h.t -= dt;
      if (h.t > 0) continue;
      changed = true;
      if (h.phase === 'dig') {
        h.phase = 'open';
        h.t = C.holeOpen;
      } else if (h.phase === 'open') {
        h.phase = 'fill';
        h.t = C.holeFill;
        this.hooks.audio.play('fillin', 0.5);
      } else {
        w.holes.delete(k);
        this.closed(h.c, h.r);
      }
    }
    if (changed) this.syncHoles();
    this.holeCrops();
  }
  /** Kazılan / dolan tuğlanın görünen kısmı */
  holeCrops() {
    const w = this.w,
      T = this.B.T;
    for (const [k, h] of w.holes) {
      const im = this.brickImg.get(k);
      if (!im) continue;
      let f = 0;
      if (h.phase === 'dig') f = h.t / C.dig;
      else if (h.phase === 'fill') f = 1 - h.t / C.holeFill;
      const hh = Math.max(0, Math.round(T * f));
      im.setVisible(hh > 0);
      if (hh > 0) im.setCrop(0, T - hh, T, hh);
    }
  }
  /** Delik kapandı: içindekiler ezilir */
  closed(c, r) {
    const im = this.brickImg.get(c + ',' + r);
    if (im) im.setCrop().setVisible(true);
    const p = this.p;
    const inHole = (e) => (e.c === c && e.r === r) || (e.moving && e.tc === c && e.tr === r && e.t > 0.5);
    if (inHole(p)) {
      this.die();
      return;
    }
    for (const e of this.pirates)
      if (e.mode !== 'spawn' && inHole(e)) {
        this.addScore(C.scores.crush, c, r - 1, '#9dd8ff');
        this.hooks.audio.play('angry', 0.8);
        this.killPirate(e);
      }
  }
  syncHoles() {
    const T = this.B.T,
      { x, y } = this.B;
    for (const [k, h] of this.w.holes) {
      if (this.holeImgs.has(k)) continue;
      const pit = this.add.image(x + h.c * T, y + h.r * T, this.K.hole).setOrigin(0, 0).setDepth(Z.hole);
      this.holeImgs.set(k, { pit });
    }
    for (const [k, v] of this.holeImgs)
      if (!this.w.holes.has(k)) {
        v.pit.destroy();
        this.holeImgs.delete(k);
      }
  }

  // ---------- korsanlar ----------
  pirateTick(e, dt) {
    const w = this.w;
    if (e.mode === 'spawn') {
      e.spawnT -= dt;
      if (e.spawnT <= 0) {
        e.mode = 'stand';
        e.img.setVisible(true).setAlpha(0);
        e.fade = 0.4;
        e.wait = 0.3;
      }
      return;
    }
    if (e.fade > 0) e.fade = Math.max(0, e.fade - dt);
    if (e.mode === 'trap') {
      e.trapT -= dt;
      e.anim += dt;
      if (e.trapT > 0) return;
      // delikten çık: yukarı tırman
      if (!w.solid(e.c, e.r - 1) && !this.pirateAt(e.c, e.r - 1, e)) {
        this.go(e, e.c, e.r - 1, 'climb');
        e.mode = 'climb';
      } else {
        e.trapT = 0.3;
        return;
      }
    }
    if (e.wait > 0 && !e.moving) {
      e.wait -= dt;
      return;
    }
    this.advance(
      e,
      dt,
      () => this.pirateDecide(e),
      () => this.pirateArrive(e),
    );
  }
  /** (c, r) hücresinde (ya da oraya giden) başka korsan var mı */
  pirateAt(c, r, self) {
    return this.pirates.some((o) => o !== self && o.mode !== 'spawn' && ((o.c === c && o.r === r) || (o.moving && o.tc === c && o.tr === r)));
  }
  pirateDecide(e) {
    const w = this.w,
      { c, r } = e;
    if (w.falls(c, r, true)) {
      if (this.pirateAt(c, r + 1, e)) {
        e.wait = 0.1;
        return false;
      }
      this.go(e, c, r + 1, 'fall');
      return true;
    }
    const p = this.p;
    const goal = p.moving && p.t > 0.5 ? { c: p.tc, r: p.tr } : { c: p.c, r: p.r };
    let d = null;
    const k = routeTo(w, e, goal, true);
    if (k >= 0) d = DIR_OF[k];
    else {
      // yol yok: aynı satırdaysa ona doğru, değilse rastgele
      d = p.c < c ? 'L' : 'R';
    }
    if (Math.random() < 0.1) d = ['L', 'R', 'U', 'D'][Math.floor(Math.random() * 4)];
    let n = d && d !== 'F' ? w.step(c, r, d, true) : null;
    if (!n || n[1] < 0 || this.pirateAt(n[0], n[1], e)) {
      e.mode = w.rope(c, r) ? 'hang' : 'stand';
      e.wait = 0.18;
      return false;
    }
    this.go(e, n[0], n[1], this.moveKind(c, r, n, d));
    return true;
  }
  pirateArrive(e) {
    const w = this.w;
    // deliğe düştü
    if (w.t(e.c, e.r) === '#' && w.hole(e.c, e.r)) {
      e.mode = 'trap';
      e.trapT = C.trap;
      e.anim = 0;
      this.trappedN++;
      this.addScore(C.scores.trap, e.c, e.r - 1, '#9dd8ff');
      this.hooks.audio.play('thud', 0.8);
      const { T, x, y } = this.B;
      this.puff(x + (e.c + 0.5) * T, y + (e.r + 1) * T - 6, 3, 0.7);
      if (e.gold) this.pirateDrop(e, e.c, e.r - 1);
      return;
    }
    // altın al / bırak
    const here = this.golds.find((it) => !it.taken && it.kind === 'gold' && it.c === e.c && it.r === e.r);
    if (here && !e.gold && Math.random() < C.pickChance) {
      here.taken = true;
      here.img.setVisible(false);
      this.golds.splice(this.golds.indexOf(here), 1);
      here.img.destroy();
      e.gold = true;
      e.carry = Math.floor(rand(C.carry[0], C.carry[1]));
    } else if (e.gold && --e.carry <= 0 && !w.falls(e.c, e.r, true) && w.t(e.c, e.r) === '.' && !here) this.pirateDrop(e, e.c, e.r);
  }
  pirateDrop(e, c, r) {
    const w = this.w;
    if (r < 0 || w.solid(c, r) || w.ladder(c, r) || w.rope(c, r) || this.golds.some((it) => !it.taken && it.c === c && it.r === r)) return;
    e.gold = false;
    this.addGold(c, r, 'gold');
  }
  killPirate(e) {
    if (e.gold) {
      // altın kaybolmasın: bulunduğu yere (delikteyse üstüne), olmazsa bölümün ilk boş altın yerine bırakılır
      const r = this.w.t(e.c, e.r) === '#' ? e.r - 1 : e.r;
      this.pirateDrop(e, e.c, r);
      if (e.gold) {
        const spot = this.origGold.find((o) => !this.golds.some((it) => !it.taken && it.c === o.c && it.r === o.r)) || this.origGold[0];
        e.gold = false;
        this.addGold(spot.c, spot.r, 'gold');
      }
    }
    const { T, x, y } = this.B;
    const [px, py] = this.pos(e);
    this.puff(x + (px + 0.5) * T, y + (py + 0.5) * T, 5, 1);
    const s = this.spawnSpot();
    Object.assign(e, { c: s.c, r: s.r, tc: s.c, tr: s.r, t: 0, moving: false, mode: 'spawn', spawnT: C.respawn, trapT: 0 });
    e.img.setVisible(false);
  }
  /** Üst sıralarda boş bir hücre (Popeye'den uzak) */
  spawnSpot() {
    const w = this.w,
      p = this.p;
    for (let r = 0; r < 3; r++) {
      const opts = [];
      for (let c = 0; c < COLS; c++)
        if (!w.solid(c, r) && !w.ladder(c, r) && w.t(c, r) !== '^' && !this.pirateAt(c, r) && Math.abs(c - p.c) + Math.abs(r - p.r) > 4) opts.push(c);
      if (opts.length) return { c: opts[Math.floor(Math.random() * opts.length)], r };
    }
    return { ...this.pirStart[0] };
  }

  /** Popeye ile korsan çarpışması */
  touchTick() {
    const p = this.p;
    const [hx, hy] = this.pos(p);
    for (const e of this.pirates) {
      if (e.mode === 'spawn' || e.fade > 0.2) continue;
      const [ex, ey] = this.pos(e);
      if (Math.abs(ex - hx) < 0.62 && Math.abs(ey - hy) < 0.66) {
        if (p.power > 0) {
          this.addScore(C.scores.punch, Math.round(ex), Math.round(ey) - 1, '#9dff7a');
          this.hooks.audio.play('push', 1, 1.2);
          this.hooks.audio.play('angry', 0.6, 1.4);
          this.killPirate(e);
        } else {
          this.die();
          return;
        }
      }
    }
  }

  // ---------- efektler ----------
  fxTick(dt) {
    for (const f of this.fx) {
      f.t += dt;
      const k = Math.min(1, f.t / f.life);
      if (f.fadeIn) {
        f.img.setAlpha(k);
        continue;
      }
      f.vy += (f.g || 0) * dt;
      f.img.x += (f.vx || 0) * dt;
      f.img.y += f.vy * dt;
      if (f.spin) f.img.rotation += f.spin * dt;
      if (f.grow) f.img.setScale(f.img.scale * (1 + f.grow * dt));
      if (!f.text) f.img.setAlpha(1 - k);
      else if (k > 0.6) f.img.setAlpha(1 - (k - 0.6) / 0.4);
    }
    const dead = this.fx.filter((f) => f.t >= f.life);
    for (const f of dead) if (!f.keep) f.img.destroy();
    if (dead.length) this.fx = this.fx.filter((f) => f.t < f.life);
  }

  // ---------- çizim ----------
  draw(dt) {
    const { T, x, y } = this.B;
    const now = this.time.now / 1000;
    // altınlar: hafif sallanma + ara sıra parıltı
    for (const it of this.golds) {
      if (it.taken) continue;
      const bob = Math.sin(now * 3 + it.ph) * T * 0.04;
      it.img.setPosition(x + (it.c + 0.5) * T, y + (it.r + 1) * T - T * 0.06 + bob);
      if (it.kind === 'gold' && this.state === 'play' && Math.random() < dt * 0.25) this.sparks(it.img.x + rand(-T * 0.2, T * 0.2), it.img.y - T * 0.4, 1);
    }
    // korsanlar
    for (const e of this.pirates) {
      const im = e.img;
      if (e.mode === 'spawn') continue;
      const [px, py] = this.pos(e);
      let fx = x + (px + 0.5) * T,
        fy = y + (py + 1) * T,
        frame = F.pirate.stand,
        flip = e.face < 0,
        rot = 0;
      const m = e.moving ? e.move : e.mode;
      if (m === 'run') {
        frame = Math.floor(e.anim * 2.2) % 2 ? F.pirate.walk : F.pirate.stand;
        fy -= Math.abs(Math.sin(e.anim * Math.PI * 2.2)) * T * 0.05;
      } else if (m === 'climb' || m === 'cling') {
        frame = F.pirate.back;
        flip = Math.floor(e.anim * 2.4) % 2 === 1;
      } else if (m === 'rope' || m === 'hang') {
        frame = F.pirate.back;
        fy += T * 0.3;
        flip = Math.floor(e.anim * 2.4) % 2 === 1;
      } else if (m === 'fall') frame = F.pirate.jump;
      else if (m === 'trap') {
        frame = F.pirate.jump;
        fy += T * 0.08;
        fx += Math.sin(e.anim * 30) * T * 0.04 * (e.trapT < 0.8 ? 1 : 0.3);
      }
      im.setFrame(frame).setFlipX(flip).setPosition(fx, fy).setRotation(rot);
      im.setAlpha(e.fade > 0 ? 1 - e.fade / 0.4 : 1);
      e.coin.setVisible(e.gold).setPosition(fx, fy - T * 1.32);
    }
    // Popeye
    const p = this.p;
    if (p) {
      const [px, py] = this.pos(p);
      let fx = x + (px + 0.5) * T,
        fy = y + (py + 1) * T,
        frame = F.hero.stand,
        flip = p.face < 0,
        rot = 0;
      const m = p.moving ? p.move : p.mode;
      if (p.eat > 0) frame = F.hero.spinach;
      else if (m === 'run') {
        fy -= Math.abs(Math.sin(p.anim * Math.PI * 2.2)) * T * 0.07;
        rot = Math.sin(p.anim * Math.PI * 2.2) * 0.07;
      } else if (m === 'climb' || m === 'cling') {
        frame = F.hero.back;
        flip = Math.floor(p.anim * 2.4) % 2 === 1;
      } else if (m === 'rope' || m === 'hang') {
        frame = F.hero.hang;
        fy += T * 0.34;
        rot = m === 'rope' ? Math.sin(p.anim * Math.PI * 2.4) * 0.08 : 0;
      } else if (m === 'fall') frame = F.hero.fall;
      else if (m === 'dig') frame = F.hero.push;
      else if (m === 'dead') {
        frame = F.hero.dizzy;
        rot = Math.sin(p.anim * 14) * 0.15;
      } else if (m === 'win') {
        frame = F.hero.win;
        fy -= Math.abs(Math.sin(p.anim * 6)) * T * 0.25;
      }
      this.hero.setFrame(frame).setFlipX(flip).setPosition(fx, fy).setRotation(rot);
      this.hero.setVisible(this.state !== 'menu');
      const pw = p.power > 0 && (p.power > 1.5 || Math.floor(now * 8) % 2);
      this.heroGlow.setVisible(!!pw && this.state !== 'menu').setPosition(fx, fy - T * 0.6);
    }
    // delik içi: kazılırken / dolarken görünür, açıkken koyu
    for (const [k, v] of this.holeImgs) {
      const h = this.w.holes.get(k);
      v.pit.setAlpha(h && h.phase === 'dig' ? 1 - h.t / C.dig : 1);
    }
  }
}
