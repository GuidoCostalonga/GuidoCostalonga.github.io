/* Cosmic Colony: avvio dell'applicazione. */
(function () {
  'use strict';
  var CC = window.CC;
  function boot() {
    var S = CC.State.load();
    if (!S.lang) S.lang = (navigator.language || 'it').toLowerCase().indexOf('it') === 0 ? 'it' : 'en';
    CC.setLang(S.lang);
    CC.UI.init();
    var bar = document.querySelector('#splash .bar i');
    CC.Assets.load(function (k) { bar.style.width = Math.round(k * 100) + '%'; }).then(function () {
      CC.UI.buildChrome();
      document.getElementById('splash').remove();
      CC.Screens.home();
      CC.Screens.welcomeBack();
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { CC.State.saveNow(); CC.Audio.pause(); }
      else { CC.Audio.resume(); if (!CC.Puzzle.active()) { CC.UI.refreshTop(); if (!CC.UI.hasModal()) CC.Screens.welcomeBack(); } }
    });
    window.addEventListener('pagehide', function () { CC.State.saveNow(); });
  }
  /* Tasto indietro di Android: restituisce true se il gioco lo ha gestito. */
  CC.onBack = function () {
    if (CC.UI.hasModal()) { if (!CC.UI.modalSticky()) CC.UI.closeModal(); return true; }
    if (CC.Puzzle.active()) { CC.Puzzle.back(); return true; }
    if (CC.UI.current() !== 'home' || document.querySelector('.scr.levels')) { CC.Screens.home(); return true; }
    CC.State.saveNow();
    return false;
  };
  CC.onPause = function () { CC.State.saveNow(); CC.Audio.pause(); };
  CC.onResume = function () { CC.Audio.resume(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
