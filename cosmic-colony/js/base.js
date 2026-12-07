/* Cosmic Colony: schermata della base. Piazzole del pianeta, hangar dei
   moduli, unioni per trascinamento, vendita e raccolto passivo. */
(function () {
  'use strict';
  var CC = window.CC = window.CC || {};
  var T = CC.T, UI = CC.UI, St = CC.State, D = CC.Data, A = CC.Assets;
  var PADS = { oss: [20, 34, 0.82], sol: [50, 30, 0.82], hab: [80, 34, 0.82], lab: [20, 72, 1], ser: [50, 76, 1], att: [80, 72, 1] };
  var DRAG_THRESHOLD = 6;
  var planet = 0, drag = null;

  function show(p) {
    var S = CC.S;
    planet = Math.max(0, Math.min(S.planets - 1, p === undefined ? planet : p));
    var id = D.PLANETS[planet].id, base = S.bases[planet], power = St.basePower(planet);
    var nextP = S.planets < D.PLANETS.length && planet === S.planets - 1 ? D.PLANETS[S.planets].power : 24;
    var pending = St.passivePending(), rate = St.passiveRate();
    var root = UI.el('div', { class: 'scr base' });
    var html = '<div class="tabs">';
    D.PLANETS.forEach(function (pl, i) {
      html += '<button class="' + (i === planet ? 'on ' : '') + (i < S.planets ? '' : 'locked') + '" data-tab="' + i + '"><img src="img/p_' + pl.id + '.webp" alt=""></button>';
    });
    html += '<h2>' + T('base_title', { p: CC.Screens.planetName(planet) }) + '</h2></div>' +
      '<div class="field ' + (S.skin === 'gold' ? 'gold' : '') + '" style="background-image:url(img/bg_' + id + '.webp)">';
    D.MODULE_TYPES.forEach(function (t) {
      var l = base[t], pos = PADS[t];
      html += '<div class="pad ' + (l ? 'full' : 'empty') + '" data-slot="' + t + '" style="left:' + pos[0] + '%;top:' + pos[1] + '%;--s:' + pos[2] + '">' +
        '<img src="img/m_' + t + (l || 1) + '.webp" alt="">' + (l ? '<em>' + l + '</em>' : '<em class="plus">+</em>') + '</div>';
    });
    html += '</div><div class="info"><div><small>' + T('base_power', { a: power, b: nextP }) + '</small><i class="bar"><i style="width:' + Math.min(100, 100 * power / nextP) + '%"></i></i>' +
      '<small>' + T('production') + ': ' + T('per_hour', { n: CC.fmt(rate) }) + '</small></div>' +
      '<button class="btn mini ' + (pending > 0 ? 'primary' : '') + '" data-act="collect"><img src="img/i_moneta.webp" alt=""> ' + (pending > 0 ? '+' + CC.fmt(pending) : '0') + '</button></div>' +
      '<div class="hangar"><div class="hrow"><h3>' + T('hangar') + '</h3><button class="btn mini" data-act="merge">' + T('merge_all') + '</button>' +
      '<div class="sellbin" data-sell><img src="img/i_moneta.webp" alt=""> ' + T('sell') + '</div></div><div class="cells">';
    S.bay.forEach(function (m, i) {
      html += '<div class="cell" data-bay="' + i + '">' + (m ? '<img draggable="false" src="' + A.moduleSrc(m.t, m.l) + '" alt=""><em>' + (m.t === 'jolly' ? '★' : m.l) + '</em>' : '') + '</div>';
    });
    root.innerHTML = html + '</div></div>';
    root.onclick = onClick;
    root.addEventListener('pointerdown', onDown);
    UI.mount(root, { name: 'base' });
    CC.Audio.music(id);
    guide();
  }
  function guide() {
    var S = CC.S;
    if (S.tut.hangar || !S.bay.some(function (m) { return m; })) return;
    S.tut.hangar = true; St.save();
    UI.modal({ title: T('hangar'), text: T('tut_base1'), robot: 'r_indica', buttons: [{ label: T('next'), primary: true, act: function () {
      UI.modal({ title: T('hangar'), text: T('tut_base2'), robot: 'r_felice' });
    } }] });
  }
  function onClick(ev) {
    var S = CC.S, tab = ev.target.closest('[data-tab]'), act = ev.target.closest('[data-act]'), pad = ev.target.closest('[data-slot]');
    if (tab) {
      var p = +tab.getAttribute('data-tab'); CC.Audio.sfx('click');
      if (p < S.planets) show(p); else UI.toast(T('planet_req', { n: p * 50, p: CC.Screens.planetName(p - 1), k: D.PLANETS[p].power }));
    } else if (act && act.getAttribute('data-act') === 'collect') {
      var n = St.collectPassive(1);
      if (n > 0) { CC.Audio.sfx('coins'); UI.toast('+' + CC.fmt(n)); } else UI.toast(T('nothing_collect'));
      show();
    } else if (act) {
      var k = St.mergeAll();
      if (k) { CC.Audio.sfx('merge'); UI.toast(T('merged')); }
      show();
    } else if (pad) {
      var t = pad.getAttribute('data-slot'), l = S.bases[planet][t];
      UI.toast(l ? T('installed', { m: T('mod_' + t), l: l }) + ' · ' + T('per_hour', { n: CC.fmt(St.prodOf(t, l)) }) : T('slot_empty', { m: T('mod_' + t) }));
    }
  }
  /* Trascinamento dall'hangar: su un'altra casella, su una piazzola o sul cestino. */
  function onDown(ev) {
    var cell = ev.target.closest('[data-bay]');
    if (!cell || !cell.firstChild) return;
    var from = +cell.getAttribute('data-bay'), m = CC.S.bay[from];
    if (!m) return;
    drag = { from: from, m: m, cell: cell, x0: ev.clientX, y0: ev.clientY, ghost: null };
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onUp);
  }
  function onMove(ev) {
    if (!drag) return;
    if (!drag.ghost) {
      if (Math.abs(ev.clientX - drag.x0) + Math.abs(ev.clientY - drag.y0) < DRAG_THRESHOLD) return;
      drag.ghost = UI.el('img', { class: 'ghost', src: A.moduleSrc(drag.m.t, drag.m.l), alt: '' });
      document.body.appendChild(drag.ghost); drag.cell.classList.add('lifting'); CC.Audio.sfx('pick');
      hint(true);
    }
    drag.ghost.style.left = ev.clientX + 'px'; drag.ghost.style.top = ev.clientY + 'px';
  }
  function hint(on) {
    var m = drag && drag.m;
    Array.prototype.forEach.call(document.querySelectorAll('.pad'), function (p) {
      p.classList.toggle('target', !!on && m.t === p.getAttribute('data-slot') && m.l > CC.S.bases[planet][m.t]);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.cell'), function (c) {
      var o = CC.S.bay[+c.getAttribute('data-bay')];
      c.classList.toggle('target', !!on && !!o && o !== m && o.l < D.MAX_MODULE_LEVEL && ((o.t === m.t && o.l === m.l) || (m.t === 'jolly') !== (o.t === 'jolly')));
    });
  }
  function onUp(ev) {
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
    document.removeEventListener('pointercancel', onUp);
    var d = drag; drag = null;
    if (!d) return;
    if (!d.ghost) return; // semplice tocco
    d.ghost.remove();
    var under = document.elementFromPoint(ev.clientX, ev.clientY);
    var cell = under && under.closest('[data-bay]'), pad = under && under.closest('[data-slot]'), bin = under && under.closest('[data-sell]');
    if (cell) {
      var r = St.dropOnBay(d.from, +cell.getAttribute('data-bay'));
      if (r.kind === 'merge') { CC.Audio.sfx('merge'); UI.toast(T('merged') + ' ' + T('mod_' + r.t) + ', ' + T('lvl_short', { l: r.l })); }
      else if (r.kind === 'max') { UI.toast(T('max_level')); CC.Audio.sfx('bad'); }
      else if (r.kind !== 'none') CC.Audio.sfx('place');
      show();
      if (r.kind === 'merge') sparkle('[data-bay="' + cell.getAttribute('data-bay') + '"]');
    } else if (pad) {
      var t = pad.getAttribute('data-slot');
      if (d.m.t !== t) { UI.toast(d.m.t === 'jolly' ? T('tut_base2') : T('wrong_slot', { m: T('mod_' + d.m.t) })); CC.Audio.sfx('bad'); show(); return; }
      var res = St.install(planet, d.from);
      if (res.kind === 'install') {
        CC.Audio.sfx('install'); show(); sparkle('[data-slot="' + t + '"]');
        var unlocked = St.tryUnlockPlanet();
        if (unlocked >= 0) CC.Screens.celebratePlanet(unlocked, function () { CC.Screens.home(); });
      } else { UI.toast(T('not_better')); CC.Audio.sfx('bad'); show(); }
    } else if (bin) {
      var v = St.sell(d.from); CC.Audio.sfx('coins'); UI.toast(T('sold', { n: v })); show();
    } else show();
  }
  function sparkle(sel) {
    var e = document.querySelector(sel);
    if (!e) return;
    e.classList.add('boom');
    for (var i = 0; i < 10; i++) {
      var s = UI.el('i', { class: 'spark' });
      s.style.setProperty('--dx', (Math.random() * 120 - 60) + 'px'); s.style.setProperty('--dy', (Math.random() * -90 - 20) + 'px');
      e.appendChild(s);
    }
    setTimeout(function () { e.classList.remove('boom'); Array.prototype.forEach.call(e.querySelectorAll('.spark'), function (x) { x.remove(); }); }, 800);
  }
  CC.Base = { show: show };
})();
