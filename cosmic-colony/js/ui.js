/* Cosmic Colony: elementi comuni dell'interfaccia (barra superiore, barra di
   navigazione, avvisi, finestre, messaggio dello sponsor). */
(function () {
  'use strict';
  var CC = window.CC = window.CC || {};
  var T = CC.T;
  var AD_SECONDS = 4, TOAST_MS = 2200;
  var screen, topbar, nav, layer, toastBox, current = 'home', modalOpen = null;

  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (html !== undefined) e.innerHTML = html;
    return e;
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function init() {
    screen = document.getElementById('screen'); topbar = document.getElementById('topbar'); nav = document.getElementById('nav');
    layer = document.getElementById('layer'); toastBox = document.getElementById('toasts');
    setInterval(function () { if (!topbar.classList.contains('hidden')) refreshTop(); }, 1000);
    document.addEventListener('pointerdown', function () { CC.Audio.unlock(); }, { passive: true });
  }
  function buildChrome() {
    topbar.innerHTML =
      '<button class="chip" data-go="shop"><img src="img/i_energia.webp" alt=""><b id="t-energy"></b><small id="t-timer"></small></button>' +
      '<button class="chip" data-go="shop"><img src="img/i_moneta.webp" alt=""><b id="t-coins"></b></button>' +
      '<button class="chip" data-go="shop"><img src="img/i_cristallo.webp" alt=""><b id="t-gems"></b></button>' +
      '<button class="rbtn" data-go="settings" aria-label="' + T('settings') + '">&#9881;</button>';
    var items = [['home', 'p_luna', 'nav_map'], ['base', 'm_hab2', 'nav_base'], ['album', 'i_stella', 'nav_album'], ['events', 'b_jolly', 'nav_events'], ['shop', 'i_cristallo', 'nav_shop']];
    nav.innerHTML = items.map(function (it) {
      return '<button data-go="' + it[0] + '"><img src="img/' + it[1] + '.webp" alt=""><span>' + T(it[2]) + '</span></button>';
    }).join('');
    [topbar, nav].forEach(function (bar) {
      bar.onclick = function (ev) {
        var b = ev.target.closest('[data-go]');
        if (b) { CC.Audio.sfx('click'); CC.Screens.go(b.getAttribute('data-go')); }
      };
    });
  }
  function refreshTop() {
    var S = CC.S, D = CC.Data;
    CC.State.tickEnergy();
    document.getElementById('t-energy').textContent = S.energy + '/' + D.ENERGY_MAX;
    document.getElementById('t-timer').textContent = S.energy >= D.ENERGY_MAX ? '' : CC.fmtTime(CC.State.energyNextMs());
    document.getElementById('t-coins').textContent = CC.fmt(S.coins);
    document.getElementById('t-gems').textContent = CC.fmt(S.gems);
  }
  function mount(node, opts) {
    opts = opts || {};
    screen.innerHTML = ''; screen.appendChild(node);
    topbar.classList.toggle('hidden', opts.top === false);
    nav.classList.toggle('hidden', opts.nav === false);
    if (opts.name) {
      current = opts.name;
      Array.prototype.forEach.call(nav.children, function (b) { b.classList.toggle('on', b.getAttribute('data-go') === opts.name); });
    }
    if (opts.top !== false) refreshTop();
  }
  function toast(text) {
    var t = el('div', { class: 'toast' }, esc(text));
    toastBox.appendChild(t);
    setTimeout(function () { t.classList.add('out'); }, TOAST_MS);
    setTimeout(function () { t.remove(); }, TOAST_MS + 400);
  }
  /* Finestra: { title, text | html, robot, buttons: [{ label, primary, ad, keep, act }], sticky } */
  function modal(o) {
    closeModal();
    var box = el('div', { class: 'modal' });
    var html = '<div class="card">';
    if (o.robot) html += '<img class="bip" src="img/' + o.robot + '.webp" alt="">';
    if (o.image) html += '<img class="hero" src="' + o.image + '" alt="">';
    html += '<h2>' + esc(o.title || '') + '</h2>';
    if (o.text) html += '<p>' + esc(o.text) + '</p>';
    if (o.html) html += o.html;
    html += '<div class="btns"></div></div>';
    box.innerHTML = html;
    var btns = box.querySelector('.btns');
    (o.buttons || [{ label: T('ok'), primary: true }]).forEach(function (b) {
      var btn = el('button', { class: 'btn' + (b.primary ? ' primary' : '') + (b.ad ? ' ad' : '') }, (b.ad ? '&#9654; ' : '') + esc(b.label));
      btn.onclick = function () { CC.Audio.sfx('click'); if (!b.keep) closeModal(); if (b.act) b.act(btn); };
      btns.appendChild(btn);
    });
    if (!o.sticky) box.onclick = function (ev) { if (ev.target === box) closeModal(); };
    layer.appendChild(box); modalOpen = { box: box, sticky: !!o.sticky };
    return box;
  }
  function closeModal() { if (modalOpen) { modalOpen.box.remove(); modalOpen = null; } }
  /* Messaggio dello sponsor premiato. In questa versione è uno spazio dimostrativo. */
  function showAd(done) {
    if (CC.S.noAds) { done(); return; }
    var box = el('div', { class: 'modal ad-box' });
    box.innerHTML = '<div class="card"><img class="bip" src="img/r_calmo.webp" alt=""><h2>' + T('ad_title') + '</h2><p>' + T('ad_txt') + '</p><div class="bar"><i></i></div><p class="small" id="ad-count"></p></div>';
    layer.appendChild(box);
    var left = AD_SECONDS, bar = box.querySelector('.bar i'), count = box.querySelector('#ad-count');
    var tick = function () {
      count.textContent = T('ad_wait', { n: left });
      bar.style.width = (100 * (AD_SECONDS - left) / AD_SECONDS) + '%';
      if (left <= 0) { box.remove(); done(); return; }
      left--; setTimeout(tick, 1000);
    };
    tick();
  }
  CC.UI = {
    init: init, buildChrome: buildChrome, el: el, esc: esc, mount: mount, toast: toast, modal: modal, closeModal: closeModal,
    showAd: showAd, refreshTop: refreshTop, current: function () { return current; },
    hasModal: function () { return !!modalOpen; }, modalSticky: function () { return modalOpen && modalOpen.sticky; }
  };
})();
