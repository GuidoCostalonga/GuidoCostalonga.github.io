/* Cosmic Colony: schermate di mappa, livelli, album, eventi, negozio e
   impostazioni, più il flusso di avvio e chiusura dei livelli. */
(function () {
  'use strict';
  var CC = window.CC = window.CC || {};
  var T = CC.T, UI = CC.UI, St = CC.State, D = CC.Data, E = CC.Engine;
  var tipIndex = 0;

  function planetName(p) { return T('planet_' + D.PLANETS[p].id); }
  function currentPlanet() { return Math.min(CC.S.planets - 1, E.planetOf(CC.S.level)); }

  /* ---------- Mappa ---------- */
  function home() {
    var S = CC.S, root = UI.el('div', { class: 'scr home', style: 'background-image:url(img/bg_spazio.webp)' });
    tipIndex = tipIndex % 4 + 1;
    var pending = St.passivePending(), rate = St.passiveRate();
    var html = '<header><h1>' + T('title') + '</h1><p>' + T('subtitle') + '</p></header>' +
      '<div class="bip-row"><img class="bob" src="img/' + (pending > 0 ? 'r_felice' : 'r_calmo') + '.webp" alt=""><p class="bubble">' + T('tip_' + tipIndex) + '</p></div>';
    if (rate > 0) html += '<button class="collect ' + (pending > 0 ? 'ready' : '') + '" data-act="collect"><img src="img/i_moneta.webp" alt=""><span>' +
      (pending > 0 ? T('collect', { n: CC.fmt(pending) }) : T('nothing_collect')) + '<small>' + T('per_hour', { n: CC.fmt(rate) }) + '</small></span></button>';
    html += '<div class="planets">';
    D.PLANETS.forEach(function (pl, p) {
      var open = p < S.planets, first = p * 50 + 1, donePl = Math.max(0, Math.min(50, S.level - first));
      html += '<button class="planet ' + (open ? '' : 'locked') + '" data-planet="' + p + '"><img src="img/p_' + pl.id + '.webp" alt=""><span><b>' + planetName(p) + '</b>' +
        (open ? '<small>' + T('planet_progress', { a: donePl, b: 50 }) + '</small><i class="bar"><i style="width:' + (donePl * 2) + '%"></i></i>'
          : '<small>' + T('planet_req', { n: p * 50, p: planetName(p - 1), k: pl.power }) + '</small>') + '</span></button>';
    });
    html += '</div>';
    if (S.level > 200) html += '<p class="note">' + T('endless') + '</p>';
    var cost = St.levelCost(S.level, 'campaign');
    html += '<button class="btn primary play" data-act="play">' + T('play_level', { n: S.level }) + '<small>' + (cost ? T('energy_cost', { n: cost }) : T('free')) + '</small></button>';
    root.innerHTML = html;
    root.onclick = function (ev) {
      var a = ev.target.closest('[data-act]'), pb = ev.target.closest('[data-planet]');
      if (a && a.getAttribute('data-act') === 'play') { CC.Audio.sfx('click'); playNext(); }
      else if (a) collect(home);
      else if (pb) {
        var p = +pb.getAttribute('data-planet'); CC.Audio.sfx('click');
        if (p < S.planets) levels(p);
        else UI.toast(T('planet_req', { n: p * 50, p: planetName(p - 1), k: D.PLANETS[p].power }));
      }
    };
    UI.mount(root, { name: 'home' });
    CC.Audio.music('tema');
  }
  function collect(then) {
    var n = St.collectPassive(1);
    if (n > 0) { CC.Audio.sfx('coins'); UI.toast('+' + CC.fmt(n)); }
    then();
  }
  function levels(p) {
    var S = CC.S, root = UI.el('div', { class: 'scr levels', style: 'background-image:url(img/bg_' + D.PLANETS[p].id + '.webp)' });
    var first = p * 50 + 1, last = p === 3 ? Math.max(200, S.level) : first + 49;
    if (last - first > 99) first = last - 99;
    var html = '<div class="head"><button class="rbtn" data-back>&#8592;</button><h2>' + planetName(p) + '</h2></div><div class="grid">';
    for (var n = first; n <= last; n++) {
      var st = S.stars[n] || 0, open = St.canPlay(n);
      html += '<button class="lv ' + (open ? (n === S.level ? 'now' : '') : 'locked') + (E.levelDef(n).handmade ? ' key' : '') + '" data-n="' + n + '"><b>' + n + '</b><i>' + '★'.repeat(st) + '<u>' + '★'.repeat(3 - st) + '</u></i></button>';
    }
    root.innerHTML = html + '</div>';
    root.onclick = function (ev) {
      if (ev.target.closest('[data-back]')) { CC.Audio.sfx('click'); home(); return; }
      var b = ev.target.closest('[data-n]');
      if (b && !b.classList.contains('locked')) { CC.Audio.sfx('click'); play(+b.getAttribute('data-n'), 'campaign'); }
    };
    UI.mount(root, { name: 'home' });
    var now = root.querySelector('.now'); if (now) now.scrollIntoView({ block: 'center' });
  }

  /* ---------- Avvio e chiusura dei livelli ---------- */
  function playNext() {
    var S = CC.S;
    if (St.nextBlocked()) {
      var p = S.planets;
      UI.modal({ title: T('next_locked'), text: T('next_locked_txt', { p: planetName(p - 1), k: D.PLANETS[p].power, a: St.basePower(p - 1) }), robot: 'r_indica',
        buttons: [{ label: T('go_base'), primary: true, act: function () { CC.Base.show(p - 1); } }, { label: T('close') }] });
      return;
    }
    play(S.level, 'campaign');
  }
  function noEnergy() {
    UI.modal({ title: T('no_energy'), text: T('no_energy_txt'), robot: 'r_dorme', buttons: [
      { label: T('watch_energy'), ad: true, primary: true, act: function () { UI.showAd(function () { St.addEnergy(10); UI.refreshTop(); UI.toast('+10'); }); } },
      { label: T('nav_shop'), act: function () { shop(); } }, { label: T('close') }] });
  }
  function play(n, mode) {
    var def = mode === 'daily' ? St.dailyDef() : mode === 'aster' ? St.asterDef() : E.levelDef(n);
    if (!St.spendEnergy(St.levelCost(n, mode))) { noEnergy(); return; }
    CC.Puzzle.start({ def: def, mode: mode, onEnd: function (where, res) { afterLevel(where, res, n, mode); } });
  }
  function afterLevel(where, res, n, mode) {
    var queue = [];
    if (res) {
      res.disc.forEach(function (i) { queue.push(function (next) {
        CC.Audio.sfx('star');
        UI.modal({ title: T('new_disc'), text: T('disc_' + i), robot: 'r_felice', sticky: true, buttons: [{ label: T('ok'), primary: true, act: next }] });
      }); });
      if (res.planet >= 0) queue.push(function (next) { celebratePlanet(res.planet, next); });
    }
    var go = function () {
      if (where === 'retry') play(n, mode);
      else if (where === 'next') { if (St.nextBlocked()) { home(); playNext(); } else play(CC.S.level, 'campaign'); }
      else if (where === 'base') CC.Base.show(E.planetOf(n));
      else if (where === 'events') events();
      else home();
    };
    var step = function () { var f = queue.shift(); if (f) f(step); else go(); };
    if (queue.length) home();
    step();
  }
  function celebratePlanet(p, next) {
    CC.Audio.jingle('pianeta');
    UI.modal({ title: T('new_planet'), text: planetName(p), image: 'img/p_' + D.PLANETS[p].id + '.webp', sticky: true,
      buttons: [{ label: T('explore'), primary: true, act: next }] });
  }

  /* ---------- Album ---------- */
  function album() {
    var S = CC.S, root = UI.el('div', { class: 'scr album', style: 'background-image:url(img/bg_spazio.webp)' });
    var found = Object.keys(S.album).length;
    var html = '<h2>' + T('album_title') + '</h2><h3>' + T('album_modules', { a: found, b: 24 }) + '</h3><div class="mods">';
    D.MODULE_TYPES.forEach(function (t) {
      for (var l = 1; l <= 4; l++) {
        var has = S.album[t + l];
        html += '<div class="mod ' + (has ? '' : 'unknown') + '"><img src="img/m_' + t + l + '.webp" alt=""><small>' + (has ? T('mod_' + t) + '<br>' + T('lvl_short', { l: l }) : '?') + '</small></div>';
      }
    });
    html += '</div><h3>' + T('album_disc', { a: S.disc.length, b: 12 }) + '</h3><ul class="disc">';
    D.DISCOVERY_LEVELS.forEach(function (lv, i) {
      var has = S.disc.indexOf(i + 1) >= 0;
      html += '<li class="' + (has ? '' : 'unknown') + '">' + (has ? T('disc_' + (i + 1)) : T('disc_locked', { n: lv })) + '</li>';
    });
    root.innerHTML = html + '</ul>';
    UI.mount(root, { name: 'album' });
  }

  /* ---------- Eventi ---------- */
  function rewardText(r) {
    if (r.coins) return CC.fmt(r.coins) + ' <img src="img/i_moneta.webp" alt="">';
    if (r.gems) return r.gems + ' <img src="img/i_cristallo.webp" alt="">';
    if (r.boosters) return '+' + r.boosters + ' <img src="img/b_laser.webp" alt=""><img src="img/b_blocco.webp" alt=""><img src="img/b_annulla.webp" alt="">';
    if (r.jolly) return '<img src="img/b_jolly.webp" alt="">';
    return '✨ ' + T('skin_gold');
  }
  function events() {
    var S = CC.S, root = UI.el('div', { class: 'scr events', style: 'background-image:url(img/bg_spazio.webp)' });
    var daily = St.dailyAvailable(), a = St.asterInfo(), pass = St.passInfo();
    var html = '<h2>' + T('events_title') + '</h2>' +
      '<div class="panel"><img class="pic" src="img/i_stella.webp" alt=""><div><h3>' + T('daily') + '</h3><p>' + T('daily_txt') + '</p><p class="small">' + T('daily_reward') + '</p>' +
      '<button class="btn primary" data-act="daily" ' + (daily ? '' : 'disabled') + '>' + (daily ? T('play_level', { n: '★' }) : T('daily_done')) + '</button></div></div>' +
      '<div class="panel"><img class="pic" src="img/t_roccia.webp" alt=""><div><h3>' + T('aster') + '</h3><p>' + T('aster_txt') + '</p><p class="small">' + (a.on ? T('aster_on', { t: CC.fmtTime(a.left) }) : T('aster_off', { t: CC.fmtTime(a.left) })) + '</p>' +
      '<div class="dots">' + [0, 1, 2, 3, 4].map(function (i) { return '<i class="' + (i < a.stage ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
      '<button class="btn primary" data-act="aster" ' + (a.on && !a.done ? '' : 'disabled') + '>' + (a.done ? T('aster_done') : T('aster_stage', { a: Math.min(5, a.stage + 1), b: 5 }) + ' · ' + T('energy_cost', { n: D.ASTER_ENERGY })) + '</button></div></div>' +
      '<div class="panel col"><h3>' + T('pass') + '</h3><p>' + T('pass_txt') + '</p><p class="small">' + T('pass_stars', { a: pass.xp, b: D.PASS_TIERS * D.PASS_STEP }) + '</p>' +
      '<i class="bar"><i style="width:' + Math.min(100, 100 * pass.xp / (D.PASS_TIERS * D.PASS_STEP)) + '%"></i></i>' +
      (S.pass.premium ? '' : '<p class="small">' + T('pass_locked') + '</p>') + '<div class="tiers"><div class="tier headrow"><b></b><span>' + T('pass_free') + '</span><span>' + T('pass_premium') + '</span></div>';
    for (var t = 1; t <= D.PASS_TIERS; t++) {
      html += '<div class="tier ' + (t <= pass.tier ? 'reached' : '') + '"><b>' + t + '</b>';
      [false, true].forEach(function (prem) {
        var list = prem ? S.pass.prem : S.pass.free, got = list.indexOf(t) >= 0, can = t <= pass.tier && !got && (!prem || S.pass.premium);
        html += '<span class="' + (got ? 'got' : '') + (prem && !S.pass.premium ? ' lock' : '') + '">' + rewardText(D.passReward(t, prem)) +
          (can ? '<button class="btn mini primary" data-claim="' + t + '" data-prem="' + (prem ? 1 : 0) + '">' + T('pass_claim') + '</button>' : got ? '<em>✓</em>' : '') + '</span>';
      });
      html += '</div>';
    }
    root.innerHTML = html + '</div></div>';
    root.onclick = function (ev) {
      var act = ev.target.closest('[data-act]'), cl = ev.target.closest('[data-claim]');
      if (act && !act.disabled) { CC.Audio.sfx('click'); play(CC.S.level, act.getAttribute('data-act')); }
      if (cl) { if (St.passClaim(+cl.getAttribute('data-claim'), cl.getAttribute('data-prem') === '1')) { CC.Audio.sfx('coins'); events(); } }
    };
    UI.mount(root, { name: 'events' });
  }

  /* ---------- Negozio ---------- */
  var SHOP = [
    { id: 'free', icon: 'i_energia', name: 'shop_free', ad: true, buy: function () { St.addEnergy(10); } },
    { id: 'energy', icon: 'i_energia', name: 'shop_energy', gems: 20, buy: function () { CC.S.energy = Math.max(CC.S.energy, D.ENERGY_MAX); } },
    { id: 'boosters', icon: 'b_laser', name: 'shop_boosters', coins: 600, buy: function () { St.grant({ boosters: 2 }); } },
    { id: 'modules', icon: 'm_hab1', name: 'shop_modules', coins: 900, buy: function () { for (var i = 0; i < 3; i++) St.addModule(D.MODULE_TYPES[Math.floor(Math.random() * 6)], 1); } },
    { id: 'jolly', icon: 'b_jolly', name: 'shop_jolly', gems: 15, buy: function () { St.addModule('jolly', 1); } },
    { id: 'gems_s', icon: 'i_cristallo', name: 'shop_gems_s', price: 'price_s', buy: function () { CC.S.gems += 80; } },
    { id: 'gems_m', icon: 'i_cristallo', name: 'shop_gems_m', price: 'price_m', buy: function () { CC.S.gems += 500; } },
    { id: 'gems_l', icon: 'i_cristallo', name: 'shop_gems_l', price: 'price_l', buy: function () { CC.S.gems += 1200; } },
    { id: 'pass', icon: 'i_stella', name: 'shop_pass', price: 'price_pass', once: function () { St.passInfo(); return CC.S.pass.premium; }, buy: function () { St.passInfo(); CC.S.pass.premium = true; } },
    { id: 'noads', icon: 'r_felice', name: 'shop_noads', price: 'price_noads', once: function () { return CC.S.noAds; }, buy: function () { CC.S.noAds = true; } }
  ];
  function shop() {
    var root = UI.el('div', { class: 'scr shop', style: 'background-image:url(img/bg_spazio.webp)' });
    var html = '<h2>' + T('shop_title') + '</h2><p class="note">' + T('shop_demo') + '</p><div class="items">';
    SHOP.forEach(function (it) {
      var owned = it.once && it.once();
      var cost = it.ad ? '&#9654; ' + T('free') : it.gems ? it.gems + ' <img src="img/i_cristallo.webp" alt="">' : it.coins ? CC.fmt(it.coins) + ' <img src="img/i_moneta.webp" alt="">' : T(it.price);
      html += '<div class="item"><img src="img/' + it.icon + '.webp" alt=""><b>' + T(it.name) + '</b><button class="btn mini primary" data-buy="' + it.id + '" ' + (owned ? 'disabled' : '') + '>' + (owned ? T('owned') : cost) + '</button></div>';
    });
    root.innerHTML = html + '</div>';
    root.onclick = function (ev) {
      var b = ev.target.closest('[data-buy]');
      if (!b || b.disabled) return;
      var it = SHOP.filter(function (x) { return x.id === b.getAttribute('data-buy'); })[0], S = CC.S;
      var done = function (msg) { it.buy(); St.save(); CC.Audio.sfx('coins'); UI.toast(T(msg)); shop(); };
      if (it.ad) UI.showAd(function () { done('bought'); });
      else if (it.gems) { if (S.gems < it.gems) { UI.toast(T('not_enough')); CC.Audio.sfx('bad'); } else { S.gems -= it.gems; done('bought'); } }
      else if (it.coins) { if (S.coins < it.coins) { UI.toast(T('not_enough')); CC.Audio.sfx('bad'); } else { S.coins -= it.coins; done('bought'); } }
      else UI.modal({ title: T(it.name), text: T('shop_demo'), buttons: [{ label: T(it.price), primary: true, act: function () { done('demo_buy'); } }, { label: T('cancel') }] });
    };
    UI.mount(root, { name: 'shop' });
  }

  /* ---------- Impostazioni ---------- */
  function settings() {
    var S = CC.S, back = UI.current();
    var root = UI.el('div', { class: 'scr settings', style: 'background-image:url(img/bg_spazio.webp)' });
    root.innerHTML = '<div class="head"><button class="rbtn" data-back>&#8592;</button><h2>' + T('settings') + '</h2></div>' +
      '<div class="panel col"><label>' + T('music') + '<input type="range" min="0" max="100" data-set="music" value="' + Math.round(S.settings.music * 100) + '"></label>' +
      '<label>' + T('sfx') + '<input type="range" min="0" max="100" data-set="sfx" value="' + Math.round(S.settings.sfx * 100) + '"></label>' +
      '<label class="row">' + T('mute') + '<input type="checkbox" data-set="mute" ' + (S.settings.mute ? 'checked' : '') + '></label>' +
      '<label class="row">' + T('language') + '<span><button class="btn mini ' + (CC.getLang() === 'it' ? 'primary' : '') + '" data-lang="it">' + T('lang_it') + '</button> <button class="btn mini ' + (CC.getLang() === 'en' ? 'primary' : '') + '" data-lang="en">' + T('lang_en') + '</button></span></label></div>' +
      '<div class="panel col"><h3>' + T('save_title') + '</h3><p class="small">' + T('save_txt') + '</p><button class="btn" data-act="export">' + T('export') + '</button>' +
      '<textarea rows="2" placeholder="' + T('import_ph') + '"></textarea><button class="btn" data-act="import">' + T('import') + '</button><button class="btn danger" data-act="reset">' + T('reset') + '</button></div>' +
      '<p class="note">' + T('credits') + '<br>Cosmic Colony 1.0</p>';
    root.oninput = function (ev) {
      var k = ev.target.getAttribute('data-set');
      if (!k) return;
      S.settings[k] = k === 'mute' ? ev.target.checked : ev.target.value / 100;
      CC.Audio.refresh(); if (k === 'sfx') CC.Audio.sfx('click'); St.save();
    };
    root.onclick = function (ev) {
      var t = ev.target;
      if (t.closest('[data-back]')) { CC.Audio.sfx('click'); go(back === 'settings' ? 'home' : back); return; }
      var lang = t.getAttribute('data-lang'), act = t.getAttribute('data-act');
      if (lang) { S.lang = lang; CC.setLang(lang); St.save(); UI.buildChrome(); settings(); }
      if (act === 'export') {
        var code = St.exportCode(); root.querySelector('textarea').value = code;
        if (navigator.clipboard) navigator.clipboard.writeText(code).then(function () { UI.toast(T('copied')); }, function () {});
      }
      if (act === 'import') {
        if (St.importCode(root.querySelector('textarea').value)) { CC.setLang(CC.S.lang || 'it'); UI.buildChrome(); UI.toast(T('import_ok')); home(); } else UI.toast(T('import_bad'));
      }
      if (act === 'reset') UI.modal({ title: T('reset_q'), text: T('reset_txt'), buttons: [{ label: T('cancel'), primary: true }, { label: T('reset'), act: function () { St.reset(); CC.S.lang = CC.getLang(); home(); } }] });
    };
    UI.mount(root, { name: back, nav: false });
  }

  function go(name) {
    if (name === 'base') CC.Base.show(currentPlanet());
    else if (name === 'album') album();
    else if (name === 'events') events();
    else if (name === 'shop') shop();
    else if (name === 'settings') settings();
    else home();
  }
  function welcomeBack() {
    var n = St.passivePending();
    if (n < 50) return;
    UI.modal({ title: T('welcome_back'), text: T('welcome_back_txt', { n: CC.fmt(n) }), robot: 'r_felice', buttons: [
      { label: T('collect', { n: CC.fmt(n) }), primary: true, act: function () { St.collectPassive(1); CC.Audio.sfx('coins'); go(UI.current()); } },
      { label: T('collect_double'), ad: true, act: function () { UI.showAd(function () { St.collectPassive(2); CC.Audio.sfx('coins'); go(UI.current()); }); } }] });
  }
  CC.Screens = { go: go, home: home, play: play, playNext: playNext, celebratePlanet: celebratePlanet, welcomeBack: welcomeBack, planetName: planetName };
})();
