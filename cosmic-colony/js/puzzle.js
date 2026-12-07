/* Cosmic Colony: vista del rompicapo. Disegna griglia e vassoio su canvas,
   gestisce il trascinamento, le animazioni e i potenziamenti. Il ciclo di
   disegno gira solo quando qualcosa si muove, per risparmiare batteria. */
(function () {
  'use strict';
  var CC = window.CC = window.CC || {};
  var E = CC.Engine, A = CC.Assets, T = CC.T;
  var N = E.N;
  var POP_MS = 190, CLEAR_MS = 380, LIFT_CELLS = 1.5, TRAY_SCALE = 0.52, MAX_DPR = 2;
  var cur = null; // partita in corso

  function start(opts) {
    stop();
    var S = CC.S, def = opts.def;
    var root = CC.UI.el('div', { class: 'pz', style: 'background-image:url(img/bg_' + CC.Data.PLANETS[def.planet].id + '.webp)' });
    root.innerHTML =
      '<div class="pz-shade"></div>' +
      '<div class="pz-hud">' +
        '<button class="rbtn" data-act="exit" aria-label="' + T('exit') + '">&#10005;</button>' +
        '<div class="pz-goal"><div class="pz-title"></div><div class="pz-obj"></div><div class="bar"><i></i></div></div>' +
        '<div class="pz-moves"><b></b><span>' + T('moves') + '</span></div>' +
      '</div>' +
      '<div class="pz-score"><img src="img/i_energia.webp" alt=""><b>0</b><span class="pz-haul"></span></div>' +
      '<div class="pz-stage"><canvas></canvas></div>' +
      '<div class="pz-boosters"></div>' +
      '<div class="pz-bip hidden"><img src="img/r_indica.webp" alt=""><p></p></div>';
    CC.UI.mount(root, { nav: false, top: false });
    var canvas = root.querySelector('canvas');
    cur = {
      opts: opts, def: def, mode: opts.mode, s: E.createGame(def, def.tut ? undefined : (Date.now() & 0xffffff)),
      root: root, canvas: canvas, g: canvas.getContext('2d'), L: null,
      drag: null, fx: [], parts: [], pops: {}, shake: 0, raf: 0, laser: false,
      undo: null, haul: [], extraMovesUsed: false, ended: false, hint: null, stuckLose: false
    };
    var c = cur;
    c.title = root.querySelector('.pz-title'); c.obj = root.querySelector('.pz-obj'); c.bar = root.querySelector('.bar i');
    c.moves = root.querySelector('.pz-moves b'); c.score = root.querySelector('.pz-score b'); c.haulEl = root.querySelector('.pz-haul');
    c.title.textContent = c.mode === 'daily' ? T('daily') : c.mode === 'aster' ? T('aster') : T('level', { n: def.n });
    c.obj.innerHTML = objectiveText(def);
    buildBoosters();
    root.querySelector('[data-act=exit]').onclick = askExit;
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    c.onResize = function () { layout(); kick(); };
    window.addEventListener('resize', c.onResize);
    layout(); updateHud(); tutorial(); kick();
    CC.Audio.music(CC.Data.PLANETS[def.planet].id);
  }
  function stop() {
    if (!cur) return;
    cancelAnimationFrame(cur.raf);
    window.removeEventListener('resize', cur.onResize);
    cur = null;
  }
  function objectiveText(def) {
    if (def.type === 'score') return T('obj_score', { n: CC.fmt(def.target) });
    if (def.type === 'lines') return T('obj_lines', { n: def.target });
    if (def.type === 'rocks') return T('obj_rocks', { n: def.target });
    if (def.modType === 'any') return T('obj_mod_any', { n: def.target });
    return T('obj_mod', { n: def.target, m: T('mod_' + def.modType) }) + ' <img class="ico" src="img/m_' + def.modType + '1.webp" alt="">';
  }

  /* ---------- Impaginazione ---------- */
  function layout() {
    var c = cur, stage = c.canvas.parentNode, w = stage.clientWidth, h = stage.clientHeight;
    var dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    c.canvas.width = Math.round(w * dpr); c.canvas.height = Math.round(h * dpr);
    c.canvas.style.width = w + 'px'; c.canvas.style.height = h + 'px';
    var pad = 10, trayFrac = 0.26;
    var board = Math.floor(Math.min(w - pad * 2, (h - pad * 3) * (1 - trayFrac)));
    var cell = Math.floor(board / N); board = cell * N;
    var trayH = Math.min(h - board - pad * 3, cell * 3.2);
    var total = board + pad + trayH;
    var by = Math.max(pad, Math.floor((h - total) / 2));
    c.L = { w: w, h: h, dpr: dpr, cell: cell, board: board, bx: Math.floor((w - board) / 2), by: by, trayY: by + board + pad, trayH: trayH };
  }
  function slotCenter(i) { var L = cur.L; return { x: L.bx + L.board * (i + 0.5) / 3, y: L.trayY + L.trayH / 2 }; }

  /* ---------- Ciclo di disegno ---------- */
  function kick() { if (cur && !cur.raf) cur.raf = requestAnimationFrame(frame); }
  function busy() { var c = cur; return c.drag || c.fx.length || c.parts.length || c.hint || c.shake > 0.3 || Object.keys(c.pops).length; }
  function frame(now) {
    if (!cur) return;
    cur.raf = 0;
    draw(now);
    if (busy()) kick();
  }
  function rr(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function drawCell(g, cell, x, y, size, scale, alpha) {
    var s = size * (scale || 1), o = (size - s) / 2;
    g.globalAlpha = alpha === undefined ? 1 : alpha;
    var img = cell.k === 'r' ? A.img('t_roccia') : A.tile(cell.c);
    g.drawImage(img, x + o + 1, y + o + 1, s - 2, s - 2);
    if (cell.m) {
      var m = A.img('m_' + cell.m + (cell.ml || 1)), ms = s * 0.86;
      g.drawImage(m, x + o + (s - ms) / 2, y + o + (s - ms) / 2, ms, ms);
    }
    g.globalAlpha = 1;
  }
  function drawPiece(g, piece, x, y, size, alpha) {
    piece.cells.forEach(function (p, i) {
      var cell = { c: piece.c, k: 'n', m: i === piece.mi ? piece.mt : null, ml: piece.ml };
      if (piece.gift) { g.globalAlpha = alpha === undefined ? 1 : alpha; g.drawImage(A.img('b_blocco'), x + p[1] * size, y + p[0] * size, size, size); g.globalAlpha = 1; }
      else drawCell(g, cell, x + p[1] * size, y + p[0] * size, size, 1, alpha);
    });
  }
  function draw(now) {
    var c = cur, g = c.g, L = c.L, s = c.s, i, r, col;
    g.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
    g.clearRect(0, 0, L.w, L.h);
    var sx = 0, sy = 0;
    if (c.shake > 0.3) { sx = (Math.random() - 0.5) * c.shake; sy = (Math.random() - 0.5) * c.shake; c.shake *= 0.86; } else c.shake = 0;
    g.save(); g.translate(sx, sy);
    // pannello della griglia
    g.fillStyle = 'rgba(22,16,58,0.78)'; rr(g, L.bx - 8, L.by - 8, L.board + 16, L.board + 16, 22); g.fill();
    g.strokeStyle = 'rgba(190,170,255,0.35)'; g.lineWidth = 2; g.stroke();
    for (r = 0; r < N; r++) for (col = 0; col < N; col++) {
      g.fillStyle = (r + col) % 2 ? 'rgba(255,255,255,0.055)' : 'rgba(255,255,255,0.085)';
      rr(g, L.bx + col * L.cell + 2, L.by + r * L.cell + 2, L.cell - 4, L.cell - 4, L.cell * 0.2); g.fill();
    }
    // anteprima della posa e linee che si completerebbero
    var d = c.drag;
    if (d && d.valid) {
      var piece = s.tray[d.slot], rows = {}, cols = {};
      if (E.linesIfPlaced(s, piece, d.r, d.c) > 0) {
        piece.cells.forEach(function (p) { rows[d.r + p[0]] = 1; cols[d.c + p[1]] = 1; });
        g.fillStyle = 'rgba(255,240,170,' + (0.2 + 0.1 * Math.sin(now / 90)) + ')';
        Object.keys(rows).forEach(function (rw) { if (lineFull(s, piece, d, +rw, true)) { rr(g, L.bx, L.by + rw * L.cell, L.board, L.cell, 10); g.fill(); } });
        Object.keys(cols).forEach(function (cl) { if (lineFull(s, piece, d, +cl, false)) { rr(g, L.bx + cl * L.cell, L.by, L.cell, L.board, 10); g.fill(); } });
      }
      drawPiece(g, piece, L.bx + d.c * L.cell, L.by + d.r * L.cell, L.cell, 0.42);
    }
    if (c.laser && c.laserRow >= 0) { g.fillStyle = 'rgba(120,220,255,0.3)'; rr(g, L.bx, L.by + c.laserRow * L.cell, L.board, L.cell, 10); g.fill(); }
    // celle
    for (i = 0; i < N * N; i++) {
      var cell = s.grid[i];
      if (!cell) continue;
      var scale = 1, t0 = c.pops[i];
      if (t0 !== undefined) {
        var k = (now - t0) / POP_MS;
        if (k >= 1) delete c.pops[i]; else scale = 1 + 0.28 * Math.sin(Math.PI * k) * (1 - k * 0.3);
      }
      drawCell(g, cell, L.bx + (i % N) * L.cell, L.by + Math.floor(i / N) * L.cell, L.cell, scale);
    }
    // effetti
    c.fx = c.fx.filter(function (f) {
      var k = (now - f.t0) / f.dur;
      if (k < 0) return true;
      if (k >= 1) return false;
      f.draw(g, k); return true;
    });
    drawParticles(g, now);
    // vassoio
    g.fillStyle = 'rgba(22,16,58,0.6)'; rr(g, L.bx - 8, L.trayY, L.board + 16, L.trayH, 22); g.fill();
    for (i = 0; i < 3; i++) {
      var p = s.tray[i];
      if (!p || (d && d.slot === i)) continue;
      var ts = L.cell * TRAY_SCALE, ctr = slotCenter(i);
      var fits = E.fitsAnywhere(s, p);
      drawPiece(g, p, ctr.x - p.w * ts / 2, ctr.y - p.h * ts / 2, ts, fits ? 1 : 0.35);
    }
    if (c.hint) drawHint(g, now);
    g.restore();
    if (d) {
      var dp = s.tray[d.slot];
      g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 14; g.shadowOffsetY = 8;
      drawPiece(g, dp, d.x - dp.w * L.cell / 2, d.y - dp.h * L.cell / 2, L.cell, 0.95);
      g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
    }
  }
  function lineFull(s, piece, d, idx, isRow) {
    for (var x = 0; x < N; x++) {
      var r = isRow ? idx : x, cc = isRow ? x : idx;
      if (s.grid[r * N + cc]) continue;
      var inPiece = false;
      for (var k = 0; k < piece.cells.length; k++) if (d.r + piece.cells[k][0] === r && d.c + piece.cells[k][1] === cc) { inPiece = true; break; }
      if (!inPiece) return false;
    }
    return true;
  }
  function drawHint(g, now) {
    var c = cur, L = c.L, h = c.hint, from = slotCenter(h.slot);
    var piece = c.s.tray[h.slot];
    if (!piece) { c.hint = null; return; }
    var tx = L.bx + (h.c + piece.w / 2) * L.cell, ty = L.by + (h.r + piece.h / 2) * L.cell;
    var k = ((now / 1600) % 1), e = k < 0.7 ? k / 0.7 : 1;
    e = e * e * (3 - 2 * e);
    g.strokeStyle = 'rgba(255,255,255,' + (0.5 + 0.4 * Math.sin(now / 200)) + ')'; g.lineWidth = 3; g.setLineDash([8, 6]);
    rr(g, L.bx + h.c * L.cell + 2, L.by + h.r * L.cell + 2, piece.w * L.cell - 4, piece.h * L.cell - 4, 10); g.stroke(); g.setLineDash([]);
    var x = from.x + (tx - from.x) * e, y = from.y + (ty - from.y) * e;
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(x, y, 13, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(120,180,255,0.9)'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 19, 0, Math.PI * 2); g.stroke();
  }

  /* ---------- Particelle ed effetti ---------- */
  function burst(x, y, color, count) {
    var c = cur, now = performance.now();
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 190;
      c.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, t0: now, life: 450 + Math.random() * 450, color: color, size: 2 + Math.random() * 4, star: Math.random() < 0.35 });
    }
  }
  function drawParticles(g, now) {
    var c = cur;
    c.parts = c.parts.filter(function (p) {
      var age = now - p.t0, k = age / p.life;
      if (k >= 1) return false;
      var t = age / 1000, x = p.x + p.vx * t, y = p.y + p.vy * t + 260 * t * t;
      g.globalAlpha = 1 - k; g.fillStyle = p.star ? '#fff7d6' : p.color;
      if (p.star) { var s = p.size * 1.6 * (1 - k * 0.5); g.fillRect(x - s / 2, y - 1, s, 2); g.fillRect(x - 1, y - s / 2, 2, s); }
      else { g.beginPath(); g.arc(x, y, p.size * (1 - k * 0.6), 0, Math.PI * 2); g.fill(); }
      return true;
    });
    g.globalAlpha = 1;
  }
  function floatText(text, x, y, color, size) {
    cur.fx.push({ t0: performance.now(), dur: 950, draw: function (g, k) {
      g.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      g.font = '800 ' + (size || 22) + 'px system-ui, sans-serif'; g.textAlign = 'center';
      g.lineWidth = 5; g.strokeStyle = 'rgba(30,20,70,0.85)'; g.strokeText(text, x, y - 46 * k);
      g.fillStyle = color || '#fff'; g.fillText(text, x, y - 46 * k); g.globalAlpha = 1;
    } });
  }
  function animateEvent(ev) {
    var c = cur, L = c.L, now = performance.now();
    ev.placed.forEach(function (i) { c.pops[i] = now; });
    var cl = ev.clear, n = cl.rows.length + cl.cols.length;
    if (!cl.cells.length) { if (ev.placed.length) CC.Audio.sfx('place'); return; }
    CC.Audio.sfx(c.laserFired ? 'laser' : 'clear', n);
    c.shake = Math.min(14, 4 + n * 3);
    if (navigator.vibrate) { try { navigator.vibrate(n > 1 ? 30 : 15); } catch (e) { /* vibrazione non disponibile */ } }
    cl.snapshot.forEach(function (snap) {
      var x = L.bx + (snap.idx % N) * L.cell, y = L.by + Math.floor(snap.idx / N) * L.cell;
      var delay = ((snap.idx % N) + Math.floor(snap.idx / N)) * 14;
      c.fx.push({ t0: now + delay, dur: CLEAR_MS, draw: function (g, k) {
        drawCell(g, snap.cell, x, y, L.cell, 1 + 0.25 * Math.sin(Math.PI * Math.min(1, k * 2)) - k * 0.9, 1 - k);
        g.globalAlpha = (1 - k) * 0.7; g.fillStyle = '#fff'; rr(g, x + 4, y + 4, L.cell - 8, L.cell - 8, 8); g.fill(); g.globalAlpha = 1;
      } });
      setTimeout(function () { if (cur === c) { burst(x + L.cell / 2, y + L.cell / 2, snap.cell.k === 'r' ? '#cfd3dc' : A.TINTS[snap.cell.c], 5); kick(); } }, delay);
    });
    var cx = L.bx + L.board / 2, cy = L.by + L.board / 2;
    if (cl.cells.length) { var f = cl.cells[Math.floor(cl.cells.length / 2)]; cx = L.bx + (f % N + 0.5) * L.cell; cy = L.by + (Math.floor(f / N) + 0.5) * L.cell; }
    floatText('+' + ev.gained, Math.max(60, Math.min(L.w - 60, cx)), cy, '#ffe98a', 26);
    if (n > 1) floatText(T('combo', { n: n }), L.w / 2, L.by + L.board * 0.3, '#9be7ff', 30);
    else if (ev.streak > 1) floatText(T('streak', { n: ev.streak }), L.w / 2, L.by + L.board * 0.3, '#ffc9de', 24);
    cl.modules.forEach(function (m, k) {
      c.haul.push({ type: m.type, level: m.level });
      flyModule(m, k);
    });
  }
  function flyModule(m, k) {
    var c = cur, L = c.L, stage = c.canvas.getBoundingClientRect(), rootBox = c.root.getBoundingClientRect();
    var img = CC.UI.el('img', { class: 'fly', src: A.moduleSrc(m.type, m.level), alt: '' });
    var x = stage.left - rootBox.left + L.bx + (m.idx % N) * L.cell, y = stage.top - rootBox.top + L.by + Math.floor(m.idx / N) * L.cell;
    img.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + L.cell + 'px;height:' + L.cell + 'px';
    c.root.appendChild(img);
    var target = c.haulEl.getBoundingClientRect();
    setTimeout(function () {
      img.style.transform = 'translate(' + (target.left - rootBox.left - x) + 'px,' + (target.top - rootBox.top - y) + 'px) scale(0.45)';
      img.style.opacity = '0.2';
      CC.Audio.sfx('module');
    }, 120 + k * 110);
    setTimeout(function () { img.remove(); if (cur === c) updateHud(); }, 820 + k * 110);
  }

  /* ---------- Interazione ---------- */
  function pos(ev) { var b = cur.canvas.getBoundingClientRect(); return { x: ev.clientX - b.left, y: ev.clientY - b.top }; }
  function onDown(ev) {
    var c = cur, L = c.L, p = pos(ev);
    if (c.ended || c.s.done) return;
    CC.Audio.unlock();
    if (c.laser) {
      var row = Math.floor((p.y - L.by) / L.cell);
      if (row >= 0 && row < N && p.x >= L.bx && p.x <= L.bx + L.board) fireLaser(row);
      return;
    }
    if (p.y < L.trayY - 6) return;
    var slot = Math.max(0, Math.min(2, Math.floor((p.x - L.bx) / (L.board / 3))));
    if (!c.s.tray[slot]) return;
    c.canvas.setPointerCapture(ev.pointerId);
    c.drag = { slot: slot, x: p.x, y: p.y, valid: false, r: 0, c: 0, touch: ev.pointerType !== 'mouse' };
    hideBip(); CC.Audio.sfx('pick'); updateDrag(p); kick();
  }
  function updateDrag(p) {
    var c = cur, L = c.L, d = c.drag, piece = c.s.tray[d.slot];
    d.x = p.x; d.y = p.y - (d.touch ? L.cell * LIFT_CELLS : L.cell * 0.4);
    var gc = Math.round((d.x - piece.w * L.cell / 2 - L.bx) / L.cell), gr = Math.round((d.y - piece.h * L.cell / 2 - L.by) / L.cell);
    d.valid = E.canPlace(c.s, piece, gr, gc); d.r = gr; d.c = gc;
  }
  function onMove(ev) {
    var c = cur;
    if (!c) return;
    if (c.laser) { var p0 = pos(ev), row = Math.floor((p0.y - c.L.by) / c.L.cell); c.laserRow = row >= 0 && row < N ? row : -1; kick(); return; }
    if (!c.drag) return;
    updateDrag(pos(ev)); kick();
  }
  function onUp() {
    var c = cur;
    if (!c || !c.drag) return;
    var d = c.drag; c.drag = null;
    if (d.valid) {
      c.undo = { snap: E.snapshot(c.s), haul: c.haul.length };
      c.hint = null;
      var ev = E.place(c.s, d.slot, d.r, d.c);
      c.laserFired = false;
      animateEvent(ev); after(ev);
    } else CC.Audio.sfx('bad');
    kick();
  }
  function after(ev) {
    var c = cur;
    if (ev.stuck && !c.s.done) {
      if (!c.s.rescued && E.rescue(c.s)) CC.UI.toast(T('rescue'));
      else { c.s.done = 'lose'; c.stuckLose = true; }
    }
    updateHud();
    if (c.s.done && !c.ended) { c.ended = true; setTimeout(function () { if (cur === c) finish(); }, 750); }
  }
  function updateHud() {
    var c = cur, p = E.progress(c.s);
    c.moves.textContent = c.s.movesLeft;
    c.moves.parentNode.classList.toggle('low', c.s.movesLeft <= 3);
    c.score.textContent = CC.fmt(c.s.score);
    c.bar.style.width = Math.round(100 * p[0] / p[1]) + '%';
    c.haulEl.innerHTML = c.haul.length ? '<img src="img/m_hab1.webp" alt=""> ' + c.haul.length : '';
    CC.Data.BOOSTERS.forEach(function (b) { c.root.querySelector('[data-b=' + b + '] em').textContent = CC.S.boosters[b]; });
  }

  /* ---------- Potenziamenti ---------- */
  function buildBoosters() {
    var box = cur.root.querySelector('.pz-boosters');
    CC.Data.BOOSTERS.forEach(function (b) {
      var btn = CC.UI.el('button', { class: 'bst', 'data-b': b, 'aria-label': T('b_' + b) });
      btn.innerHTML = '<img src="img/b_' + b + '.webp" alt=""><em>0</em><span>' + T('b_' + b) + '</span>';
      btn.onclick = function () { useBooster(b); };
      box.appendChild(btn);
    });
  }
  function useBooster(b) {
    var c = cur, S = CC.S;
    if (c.ended || c.s.done) return;
    CC.Audio.unlock(); hideBip();
    if (b === 'laser' && c.laser) { setLaser(false); return; }
    if (S.boosters[b] <= 0) { CC.UI.toast(T('b_none')); CC.Audio.sfx('bad'); return; }
    if (b === 'blocco') { S.boosters[b]--; E.singleBlock(c.s); CC.Audio.sfx('star'); }
    else if (b === 'laser') { setLaser(true); CC.UI.toast(T('laser_pick')); }
    else if (b === 'annulla') {
      if (!c.undo) { CC.UI.toast(T('undo_none')); return; }
      S.boosters[b]--; E.restore(c.s, c.undo.snap); c.haul.length = c.undo.haul; c.undo = null; c.pops = {}; CC.Audio.sfx('click');
    }
    CC.State.save(); updateHud(); kick();
  }
  function setLaser(on) { cur.laser = on; cur.laserRow = -1; cur.root.querySelector('[data-b=laser]').classList.toggle('on', on); kick(); }
  function fireLaser(row) {
    var c = cur;
    c.undo = { snap: E.snapshot(c.s), haul: c.haul.length };
    CC.S.boosters.laser--; CC.State.save(); setLaser(false);
    c.laserFired = true;
    var ev = E.laserRow(c.s, row);
    animateEvent(ev); after(ev); kick();
  }

  /* ---------- Guida con Bip ---------- */
  function tutorial() {
    var c = cur, key = c.def.tut;
    if (c.mode !== 'campaign' || !key || CC.S.tut[key]) return;
    CC.S.tut[key] = true; CC.State.save();
    var bip = c.root.querySelector('.pz-bip');
    bip.querySelector('p').textContent = T('tut_' + key);
    bip.classList.remove('hidden');
    bip.onclick = hideBip;
    if (key === 'trascina') c.hint = { slot: 0, r: 6, c: 5 };
  }
  function hideBip() { if (cur) cur.root.querySelector('.pz-bip').classList.add('hidden'); }

  /* ---------- Fine del livello ---------- */
  function askExit() {
    CC.Audio.sfx('click');
    CC.UI.modal({ title: T('exit_q'), text: T('exit_txt'), buttons: [
      { label: T('stay'), primary: true }, { label: T('exit'), act: function () { leave('home'); } }] });
  }
  function leave(where, payload) { var o = cur.opts; stop(); o.onEnd(where, payload); }
  function finish() {
    var c = cur, s = c.s;
    if (s.done === 'win') {
      var stars = E.stars(s), res = CC.State.recordWin(c.def, c.mode, stars, c.haul);
      CC.Audio.jingle('vittoria');
      var L = c.L; for (var i = 0; i < 6; i++) burst(L.bx + Math.random() * L.board, L.by + Math.random() * L.board, A.TINTS[i], 14);
      kick();
      var html = '<div class="stars">' + [1, 2, 3].map(function (k) { return '<img class="' + (k <= stars ? 'on' : 'off') + '" style="animation-delay:' + (k * 0.22) + 's" src="img/i_stella.webp" alt="">'; }).join('') + '</div>' +
        '<div class="rew"><span><img src="img/i_moneta.webp" alt=""> <b class="rew-coins">+' + CC.fmt(res.coins) + '</b></span></div>';
      if (c.haul.length) html += '<p class="small">' + T('modules_found') + '</p><div class="rew-mods">' + c.haul.map(function (m) { return '<img src="' + A.moduleSrc(m.type, m.level) + '" alt="">'; }).join('') + '</div>';
      if (res.lost) html += '<p class="small warn">' + T('bay_full') + '</p>';
      if (res.extra === 'aster') html += '<p class="small">' + T('aster_done') + '</p>';
      var buttons = [];
      var goBase = c.def.tut === 'base' || res.lost > 0;
      if (c.mode === 'campaign') buttons.push({ label: goBase ? T('go_base') : T('next'), primary: true, act: function () { leave(goBase ? 'base' : 'next', res); } });
      else buttons.push({ label: T('ok'), primary: true, act: function () { leave('events', res); } });
      buttons.push({ label: T('double_coins'), ad: true, keep: true, act: function (btn) {
        CC.UI.showAd(function () { CC.S.coins += res.coins; CC.State.save(); CC.Audio.sfx('coins'); btn.remove(); var el = document.querySelector('.rew-coins'); if (el) el.textContent = '+' + CC.fmt(res.coins * 2); });
      } });
      if (c.mode === 'campaign') buttons.push({ label: T('home'), act: function () { leave('home', res); } });
      CC.UI.modal({ title: T('win'), html: html, robot: 'r_felice', buttons: buttons, sticky: true });
      [1, 2, 3].forEach(function (k) { if (k <= stars) setTimeout(function () { CC.Audio.sfx('star'); }, k * 220 + 250); });
    } else {
      CC.Audio.sfx('lose');
      var btns = [{ label: T('retry'), primary: true, act: function () { leave('retry'); } }];
      if (!c.extraMovesUsed) btns.push({ label: T('more_moves'), ad: true, keep: true, act: function () {
        CC.UI.showAd(function () {
          c.extraMovesUsed = true; c.ended = false; s.done = null; s.movesLeft += 5; c.stuckLose = false;
          if (!E.anyMove(s)) E.rescue(s);
          CC.UI.closeModal(); updateHud(); kick();
        });
      } });
      btns.push({ label: T('home'), act: function () { leave('home'); } });
      CC.UI.modal({ title: c.stuckLose ? T('lose_stuck') : T('lose'), text: T('lose_txt'), robot: 'r_calmo', buttons: btns, sticky: true });
    }
  }

  CC.Puzzle = { start: start, stop: stop, active: function () { return !!cur; }, back: function () { if (cur && !cur.ended) askExit(); } };
})();
