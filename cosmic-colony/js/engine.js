/* Cosmic Colony: motore del rompicapo. Logica pura, senza accesso alla pagina,
   così gira anche in Node per le prove automatiche e il bilanciamento. */
(function (root) {
  'use strict';
  var N = 8;
  var COLORS = 6;
  var MODULE_TYPES = ['oss', 'sol', 'hab', 'lab', 'ser', 'att'];
  var CELL_POINTS = 1;
  var CLEAR_POINTS = 10;
  var STREAK_BONUS = 20;

  /* ---------- Generatore casuale con seme (mulberry32) ---------- */
  function makeRng(seed) {
    var a = seed >>> 0;
    var f = function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.int = function (n) { return Math.floor(f() * n); };
    f.pick = function (arr) { return arr[f.int(arr.length)]; };
    return f;
  }

  /* ---------- Forme dei blocchi ---------- */
  function normalize(cells) {
    var mr = Infinity, mc = Infinity;
    cells.forEach(function (p) { mr = Math.min(mr, p[0]); mc = Math.min(mc, p[1]); });
    return cells.map(function (p) { return [p[0] - mr, p[1] - mc]; })
      .sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
  }
  function rotate(cells) { return normalize(cells.map(function (p) { return [p[1], -p[0]]; })); }
  function parse(rows) {
    var out = [];
    rows.forEach(function (row, r) {
      for (var c = 0; c < row.length; c++) if (row[c] === '#') out.push([r, c]);
    });
    return normalize(out);
  }
  var BASE_SHAPES = [
    [0, ['#']], [0, ['##']], [0, ['###']], [0, ['##', '##']], [0, ['#.', '##']],
    [1, ['####']], [1, ['#..', '###']], [1, ['..#', '###']], [1, ['.#.', '###']],
    [1, ['.##', '##.']], [1, ['##.', '.##']], [1, ['###', '###']],
    [2, ['#####']], [2, ['###', '###', '###']], [2, ['#..', '#..', '###']], [2, ['.#.', '###', '.#.']],
    [3, ['#.#', '###']], [3, ['#.', '.#']], [3, ['#..', '.#.', '..#']]
  ];
  var SHAPES = [];
  (function build() {
    var seen = {};
    BASE_SHAPES.forEach(function (def) {
      var cells = parse(def[1]);
      for (var k = 0; k < 4; k++) {
        var key = JSON.stringify(cells);
        if (!seen[key]) {
          seen[key] = true;
          var h = 0, w = 0;
          cells.forEach(function (p) { h = Math.max(h, p[0] + 1); w = Math.max(w, p[1] + 1); });
          SHAPES.push({ id: SHAPES.length, tier: def[0], cells: cells, h: h, w: w });
        }
        cells = rotate(cells);
      }
    });
  })();

  /* ---------- Definizione dei livelli ---------- */
  var P = {
    cuore: ['........', '.##..##.', '########', '########', '.######.', '..####..', '...##...', '........'],
    anello: ['........', '..####..', '.#....#.', '.#....#.', '.#....#.', '.#....#.', '..####..', '........'],
    croce: ['...##...', '...##...', '...##...', '###..###', '###..###', '...##...', '...##...', '........'],
    rombo: ['...##...', '..#..#..', '.#....#.', '#......#', '#......#', '.#....#.', '..#..#..', '...##...'],
    cornice: ['........', '.######.', '.#....#.', '.#....#.', '.#....#.', '.#....#.', '.######.', '........'],
    razzo: ['...##...', '..####..', '..####..', '..####..', '.######.', '.##..##.', '.#....#.', '........'],
    saturno: ['........', '...##...', '..####..', '########', '########', '..####..', '...##...', '........'],
    stella: ['...##...', '...##...', '########', '.######.', '..####..', '.######.', '.##..##.', '........']
  };
  /* Livelli fatti a mano: la guida iniziale e i momenti chiave di ogni pianeta. */
  var HANDMADE = {
    1: { type: 'lines', target: 2, moves: 12, tier: 0, help: 1, moduleRate: 0, tut: 'trascina',
      fill: ['........', '........', '........', '........', '........', '........', '#####...', '######..'],
      firstTray: [2, 1, 3] },
    2: { type: 'score', target: 150, moves: 14, tier: 0, help: 1, moduleRate: 0, tut: 'punti',
      fill: ['........', '........', '........', '........', '........', '........', '..######', '########'.replace('#', '.')] },
    3: { type: 'modules', target: 2, modType: 'oss', moves: 16, tier: 0, help: 1, moduleRate: 0.9, tut: 'moduli',
      fill: ['........', '........', '........', '........', '........', '........', '####....', '#####...'] },
    4: { type: 'rocks', moves: 26, tier: 0, help: 1, moduleRate: 0.3, tut: 'rocce',
      rocks: ['........', '........', '........', '........', '........', '........', '...##...', '..####..'] },
    5: { type: 'score', target: 260, moves: 16, tier: 0, help: 1, moduleRate: 0.4, tut: 'potenziamenti' },
    6: { type: 'modules', target: 3, modType: 'sol', moves: 18, tier: 0, help: 1, moduleRate: 0.8, tut: 'base' },
    25: { type: 'rocks', tier: 1, help: 0.9, moduleRate: 0.4, rocks: P.cuore },
    50: { type: 'rocks', tier: 1, help: 0.9, moduleRate: 0.5, rocks: P.razzo },
    75: { type: 'rocks', tier: 1, help: 0.85, moduleRate: 0.4, rocks: P.anello },
    100: { type: 'rocks', tier: 1, help: 0.85, moduleRate: 0.5, rocks: P.saturno },
    125: { type: 'rocks', tier: 2, help: 0.8, moduleRate: 0.4, rocks: P.rombo },
    150: { type: 'rocks', tier: 2, help: 0.8, moduleRate: 0.5, rocks: P.croce },
    175: { type: 'rocks', tier: 2, help: 0.75, moduleRate: 0.4, rocks: P.cornice },
    200: { type: 'rocks', tier: 2, help: 0.75, moduleRate: 0.6, rocks: P.stella }
  };
  var TYPE_CYCLE = ['score', 'lines', 'modules', 'rocks', 'score', 'modules', 'lines', 'score'];
  var LEVELS_PER_PLANET = 50;

  function planetOf(n) { return Math.min(3, Math.floor((n - 1) / LEVELS_PER_PLANET)); }

  /* Difficoltà da 0 a 1: cresce lungo i 200 livelli, con un piccolo respiro
     all'inizio di ogni pianeta. Oltre il livello 200 resta al massimo. */
  function difficulty(n) {
    var base = Math.min(1, (n - 1) / 220);
    var inPlanet = ((n - 1) % LEVELS_PER_PLANET) / LEVELS_PER_PLANET;
    var breath = n <= 200 && inPlanet < 0.12 ? 0.08 : 0;
    return Math.max(0, base - breath);
  }

  function levelDef(n, opts) {
    opts = opts || {};
    var rng = makeRng(7919 * n + (opts.salt || 0));
    var d = opts.d !== undefined ? opts.d : difficulty(n);
    var hm = opts.salt ? null : HANDMADE[n];
    var def = {
      n: n, planet: planetOf(n), d: d, seed: 104729 * n + 13 + (opts.salt || 0),
      type: opts.type || TYPE_CYCLE[(n + Math.floor(n / 8)) % TYPE_CYCLE.length],
      tier: d < 0.12 ? 0 : d < 0.4 ? 1 : d < 0.75 ? 2 : 3,
      help: Math.max(0.35, 0.95 - d * 0.6),
      moduleRate: 0.22 + rng() * 0.12,
      clutter: d < 0.15 ? 0 : Math.floor(d * 10 * rng()),
      fill: null, rocks: null, firstTray: null, tut: null, handmade: !!hm
    };
    if (hm) Object.keys(hm).forEach(function (k) { def[k] = hm[k]; });
    if (def.type === 'score') {
      def.moves = def.moves || 18 + rng.int(5);
      def.target = def.target || Math.round(def.moves * (12 + d * 10) / 10) * 10;
    } else if (def.type === 'lines') {
      def.moves = def.moves || 20 + rng.int(5);
      def.target = def.target || Math.round(def.moves * (0.19 + d * 0.08));
    } else if (def.type === 'modules') {
      def.moves = def.moves || 22 + rng.int(5);
      def.modType = def.modType || (rng() < 0.35 ? 'any' : rng.pick(MODULE_TYPES));
      def.target = def.target || (def.modType === 'any' ? 4 + Math.round(d * 4) : 3 + Math.round(d * 2));
      if (!hm) def.moduleRate = 0.6;
    } else if (def.type === 'rocks') {
      if (!def.rocks) def.rocks = randomRocks(rng, 5 + Math.round(d * 11));
      var count = countPattern(def.rocks);
      def.moves = def.moves || Math.round(18 + count * (2.5 - d * 0.6) + rng.int(4));
      def.target = count;
    }
    /* Primi passi più comodi: un quarto di mosse in più nei primi trenta livelli. */
    if (!hm && !opts.salt && n <= 30) def.moves = Math.round(def.moves * 1.25);
    def.reward = 40 + Math.min(n, 300) * 2;
    return def;
  }
  function countPattern(rows) {
    var k = 0;
    rows.forEach(function (r) { for (var i = 0; i < r.length; i++) if (r[i] === '#') k++; });
    return k;
  }
  /* Rocce simmetriche rispetto all'asse verticale, mai una riga intera. */
  function randomRocks(rng, count) {
    var g = [];
    for (var r = 0; r < N; r++) g.push('........'.split(''));
    var placed = 0, guard = 0;
    while (placed < count && guard++ < 400) {
      var rr = 2 + rng.int(N - 2), cc = rng.int(N / 2);
      if (g[rr][cc] === '#') continue;
      var rowCount = g[rr].filter(function (x) { return x === '#'; }).length;
      if (rowCount >= 4) continue;
      g[rr][cc] = '#'; g[rr][N - 1 - cc] = '#'; placed += 2;
    }
    return g.map(function (row) { return row.join(''); });
  }

  /* ---------- Stato di gioco ---------- */
  function createGame(def, seedOverride) {
    var rng = makeRng(seedOverride !== undefined ? seedOverride : def.seed);
    var s = {
      def: def, rng: rng, grid: new Array(N * N).fill(null), tray: [null, null, null],
      score: 0, lines: 0, movesLeft: def.moves, collected: {}, collectedTotal: 0,
      rocksLeft: 0, streak: 0, done: null, turn: 0, rescued: false
    };
    var r, c;
    if (def.fill) for (r = 0; r < N; r++) for (c = 0; c < N; c++) {
      if (def.fill[r][c] === '#') s.grid[r * N + c] = { c: (r + c) % COLORS, k: 'n', m: null };
    }
    if (def.rocks) for (r = 0; r < N; r++) for (c = 0; c < N; c++) {
      if (def.rocks[r][c] === '#') { s.grid[r * N + c] = { c: 0, k: 'r', m: null }; s.rocksLeft++; }
    }
    var clutter = def.clutter || 0, guard = 0;
    while (clutter > 0 && guard++ < 200) {
      var i = rng.int(N * N);
      if (s.grid[i] || Math.floor(i / N) < 3) continue;
      s.grid[i] = { c: rng.int(COLORS), k: 'n', m: null }; clutter--;
    }
    if (def.firstTray) {
      s.tray = def.firstTray.map(function (id, k) {
        return makePiece(s, shapeByBaseIndex(id), k);
      });
    } else refill(s);
    return s;
  }
  function shapeByBaseIndex(i) {
    var target = JSON.stringify(parse(BASE_SHAPES[i][1]));
    for (var k = 0; k < SHAPES.length; k++) if (JSON.stringify(SHAPES[k].cells) === target) return SHAPES[k];
    return SHAPES[0];
  }
  function makePiece(s, shape, slot) {
    var def = s.def, rng = s.rng;
    var piece = { shape: shape.id, cells: shape.cells, h: shape.h, w: shape.w, c: rng.int(COLORS), mi: -1, mt: null, ml: 1 };
    if (rng() < def.moduleRate) {
      piece.mi = rng.int(shape.cells.length);
      var wanted = def.type === 'modules' && def.modType !== 'any' ? def.modType : null;
      piece.mt = wanted && rng() < 0.65 ? wanted : rng.pick(MODULE_TYPES);
      piece.ml = def.planet >= 1 && rng() < 0.08 + def.planet * 0.04 ? 2 : 1;
    }
    return piece;
  }
  function canPlace(s, piece, r, c) {
    if (r < 0 || c < 0 || r + piece.h > N || c + piece.w > N) return false;
    for (var i = 0; i < piece.cells.length; i++) {
      if (s.grid[(r + piece.cells[i][0]) * N + c + piece.cells[i][1]]) return false;
    }
    return true;
  }
  function fitsAnywhere(s, piece) {
    for (var r = 0; r <= N - piece.h; r++) for (var c = 0; c <= N - piece.w; c++) {
      if (canPlace(s, piece, r, c)) return true;
    }
    return false;
  }
  /* Quante linee si completerebbero posando la forma in (r, c). */
  function linesIfPlaced(s, piece, r, c) {
    var rows = {}, cols = {}, i;
    for (i = 0; i < piece.cells.length; i++) { rows[r + piece.cells[i][0]] = 1; cols[c + piece.cells[i][1]] = 1; }
    var filled = function (rr, cc) {
      if (s.grid[rr * N + cc]) return true;
      for (var k = 0; k < piece.cells.length; k++) {
        if (r + piece.cells[k][0] === rr && c + piece.cells[k][1] === cc) return true;
      }
      return false;
    };
    var count = 0, x;
    Object.keys(rows).forEach(function (rr) {
      for (x = 0; x < N; x++) if (!filled(+rr, x)) return;
      count++;
    });
    Object.keys(cols).forEach(function (cc) {
      for (x = 0; x < N; x++) if (!filled(x, +cc)) return;
      count++;
    });
    return count;
  }
  function bestLines(s, shape) {
    var best = -1;
    for (var r = 0; r <= N - shape.h; r++) for (var c = 0; c <= N - shape.w; c++) {
      if (canPlace(s, shape, r, c)) best = Math.max(best, linesIfPlaced(s, shape, r, c));
    }
    return best; // -1: non entra
  }
  function weightOf(shape, def) {
    if (shape.tier > def.tier) return 0;
    var w = [10, 7, 4, 2][shape.tier];
    if (shape.cells.length === 1) w = 3;
    return w;
  }
  /* Rifornisce il vassoio. Con probabilità «help» sceglie una forma che entra
     e che, se possibile, completa una linea: è la mano gentile del gioco. */
  function refill(s) {
    var def = s.def, rng = s.rng, slot;
    var pool = SHAPES.filter(function (sh) { return weightOf(sh, def) > 0; });
    var total = pool.reduce(function (a, sh) { return a + weightOf(sh, def); }, 0);
    var randomShape = function () {
      var x = rng() * total;
      for (var i = 0; i < pool.length; i++) { x -= weightOf(pool[i], def); if (x <= 0) return pool[i]; }
      return pool[0];
    };
    for (slot = 0; slot < 3; slot++) {
      var shape = randomShape();
      if (rng() < def.help) {
        var cands = [];
        for (var t = 0; t < 6; t++) { var sh = randomShape(); cands.push({ sh: sh, v: bestLines(s, sh) }); }
        cands.sort(function (a, b) { return b.v - a.v; });
        if (cands[0].v >= 0) shape = cands[0].sh;
      }
      s.tray[slot] = makePiece(s, shape, slot);
    }
    if (!anyMove(s)) {
      var fitting = pool.filter(function (sh) { return bestLines(s, sh) >= 0; });
      if (fitting.length) s.tray[0] = makePiece(s, rng.pick(fitting), 0);
    }
  }
  function anyMove(s) {
    for (var i = 0; i < 3; i++) if (s.tray[i] && fitsAnywhere(s, s.tray[i])) return true;
    return false;
  }
  /* Cancella le linee complete e restituisce che cosa è successo. */
  function clearLines(s) {
    var rows = [], cols = [], r, c, full;
    for (r = 0; r < N; r++) { full = true; for (c = 0; c < N; c++) if (!s.grid[r * N + c]) { full = false; break; } if (full) rows.push(r); }
    for (c = 0; c < N; c++) { full = true; for (r = 0; r < N; r++) if (!s.grid[r * N + c]) { full = false; break; } if (full) cols.push(c); }
    var set = {};
    rows.forEach(function (rr) { for (var x = 0; x < N; x++) set[rr * N + x] = 1; });
    cols.forEach(function (cc) { for (var x = 0; x < N; x++) set[x * N + cc] = 1; });
    var cells = Object.keys(set).map(Number), modules = [], rocks = 0;
    cells.forEach(function (i) {
      var cell = s.grid[i];
      if (cell.m) modules.push({ type: cell.m, level: cell.ml || 1, idx: i });
      if (cell.k === 'r') rocks++;
    });
    var snapshot = cells.map(function (i) { return { idx: i, cell: s.grid[i] }; });
    cells.forEach(function (i) { s.grid[i] = null; });
    return { rows: rows, cols: cols, cells: cells, snapshot: snapshot, modules: modules, rocks: rocks };
  }
  function applyClear(s, cl) {
    var n = cl.rows.length + cl.cols.length, gained = 0;
    if (n > 0) {
      s.streak++;
      gained = cl.cells.length * CLEAR_POINTS * n + (s.streak - 1) * STREAK_BONUS;
      s.lines += n;
    } else s.streak = 0;
    s.rocksLeft -= cl.rocks;
    cl.modules.forEach(function (m) {
      s.collected[m.type] = (s.collected[m.type] || 0) + 1; s.collectedTotal++;
    });
    s.score += gained;
    return gained;
  }
  function place(s, slot, r, c) {
    var piece = s.tray[slot];
    if (s.done || !piece || !canPlace(s, piece, r, c)) return null;
    var placed = [];
    piece.cells.forEach(function (p, i) {
      var idx = (r + p[0]) * N + c + p[1];
      s.grid[idx] = { c: piece.c, k: 'n', m: i === piece.mi ? piece.mt : null, ml: piece.ml };
      placed.push(idx);
    });
    s.tray[slot] = null; s.movesLeft--; s.turn++;
    s.score += placed.length * CELL_POINTS;
    var cl = clearLines(s);
    var gained = applyClear(s, cl) + placed.length * CELL_POINTS;
    if (!s.tray[0] && !s.tray[1] && !s.tray[2]) refill(s);
    var ev = { placed: placed, clear: cl, gained: gained, streak: s.streak, stuck: false };
    finish(s, ev);
    return ev;
  }
  function progress(s) {
    var d = s.def;
    if (d.type === 'score') return [Math.min(s.score, d.target), d.target];
    if (d.type === 'lines') return [Math.min(s.lines, d.target), d.target];
    if (d.type === 'rocks') return [d.target - s.rocksLeft, d.target];
    var got = d.modType === 'any' ? s.collectedTotal : (s.collected[d.modType] || 0);
    return [Math.min(got, d.target), d.target];
  }
  function finish(s, ev) {
    var p = progress(s);
    if (p[0] >= p[1]) s.done = 'win';
    else if (s.movesLeft <= 0) s.done = 'lose';
    else if (!anyMove(s)) { ev.stuck = true; }
    return s.done;
  }
  /* Soccorso quando nessun blocco entra: nuovi blocchi che entrano di sicuro. */
  function rescue(s) {
    var saveHelp = s.def.help;
    s.def.help = 1; refill(s); s.def.help = saveHelp; s.rescued = true;
    return anyMove(s);
  }
  function stars(s) {
    if (s.done !== 'win') return 0;
    var frac = s.movesLeft / s.def.moves;
    return frac >= 0.3 ? 3 : frac >= 0.12 ? 2 : 1;
  }
  /* Potenziamento laser: cancella una riga intera a scelta. */
  function laserRow(s, r) {
    var cells = [], modules = [], rocks = 0, snapshot = [];
    for (var c = 0; c < N; c++) {
      var i = r * N + c, cell = s.grid[i];
      if (!cell) continue;
      cells.push(i); snapshot.push({ idx: i, cell: cell });
      if (cell.m) modules.push({ type: cell.m, level: cell.ml || 1, idx: i });
      if (cell.k === 'r') rocks++;
      s.grid[i] = null;
    }
    var cl = { rows: [r], cols: [], cells: cells, snapshot: snapshot, modules: modules, rocks: rocks };
    s.rocksLeft -= rocks;
    modules.forEach(function (m) { s.collected[m.type] = (s.collected[m.type] || 0) + 1; s.collectedTotal++; });
    var gained = cells.length * CLEAR_POINTS; s.score += gained; s.lines += cells.length ? 1 : 0;
    var ev = { placed: [], clear: cl, gained: gained, streak: s.streak, stuck: false };
    finish(s, ev);
    return ev;
  }
  /* Potenziamento blocco singolo: sostituisce il primo posto libero del vassoio. */
  function singleBlock(s) {
    var slot = s.tray.indexOf(null);
    if (slot < 0) slot = 0;
    s.tray[slot] = { shape: 0, cells: [[0, 0]], h: 1, w: 1, c: 1, mi: -1, mt: null, ml: 1, gift: true };
    return slot;
  }
  /* Istantanea per «annulla»: copia tutto tranne il generatore casuale. */
  function snapshot(s) {
    return JSON.stringify({ grid: s.grid, tray: s.tray, score: s.score, lines: s.lines, movesLeft: s.movesLeft,
      collected: s.collected, collectedTotal: s.collectedTotal, rocksLeft: s.rocksLeft, streak: s.streak, turn: s.turn });
  }
  function restore(s, snap) {
    var o = JSON.parse(snap);
    Object.keys(o).forEach(function (k) { s[k] = o[k]; });
    s.done = null;
  }

  var api = {
    N: N, COLORS: COLORS, MODULE_TYPES: MODULE_TYPES, SHAPES: SHAPES, LEVELS_PER_PLANET: LEVELS_PER_PLANET,
    makeRng: makeRng, levelDef: levelDef, planetOf: planetOf, difficulty: difficulty,
    createGame: createGame, canPlace: canPlace, fitsAnywhere: fitsAnywhere, linesIfPlaced: linesIfPlaced,
    place: place, anyMove: anyMove, progress: progress, rescue: rescue, stars: stars,
    laserRow: laserRow, singleBlock: singleBlock, snapshot: snapshot, restore: restore
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.CC = root.CC || {}; root.CC.Engine = api; }
})(typeof window !== 'undefined' ? window : globalThis);
