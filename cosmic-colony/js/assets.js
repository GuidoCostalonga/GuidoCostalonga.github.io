/* Cosmic Colony: caricamento delle immagini (generate con Higgsfield) e
   tessere colorate ricavate dalla tessera chiara di base. */
(function () {
  'use strict';
  var CC = window.CC = window.CC || {};
  var NAMES = ['t_base', 't_luce', 't_esa', 't_roccia', 'b_blocco', 'b_laser', 'b_annulla', 'b_jolly',
    'i_energia', 'i_moneta', 'i_cristallo', 'i_stella', 'r_calmo', 'r_felice', 'r_indica', 'r_dorme',
    'p_luna', 'p_marte', 'p_europa', 'p_stazione'];
  ['oss', 'sol', 'hab', 'lab', 'ser', 'att'].forEach(function (t) { for (var l = 1; l <= 4; l++) NAMES.push('m_' + t + l); });
  var TINTS = ['#4aa8ff', '#a78bfa', '#ff9f5a', '#4fd6c0', '#ff7fa8', '#ffd166'];
  var TILE_PX = 96;
  var images = {}, tiles = [];

  function load(onProgress) {
    var done = 0;
    return Promise.all(NAMES.map(function (n) {
      return new Promise(function (resolve) {
        var im = new Image();
        im.onload = im.onerror = function () { done++; if (onProgress) onProgress(done / NAMES.length); resolve(); };
        im.src = 'img/' + n + '.webp'; images[n] = im;
      });
    })).then(buildTiles);
  }
  function buildTiles() {
    var styles = ['t_base', 't_luce', 't_esa'];
    tiles = TINTS.map(function (color, i) {
      var base = images[styles[i % styles.length]];
      var c = document.createElement('canvas'); c.width = c.height = TILE_PX;
      var g = c.getContext('2d');
      g.drawImage(base, 0, 0, TILE_PX, TILE_PX);
      g.globalCompositeOperation = 'multiply'; g.fillStyle = color; g.fillRect(0, 0, TILE_PX, TILE_PX);
      g.globalCompositeOperation = 'destination-in'; g.drawImage(base, 0, 0, TILE_PX, TILE_PX);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 0.18; g.drawImage(base, 0, 0, TILE_PX, TILE_PX);
      return c;
    });
  }
  CC.Assets = {
    load: load, TINTS: TINTS,
    img: function (n) { return images[n]; },
    tile: function (i) { return tiles[i % tiles.length]; },
    src: function (n) { return 'img/' + n + '.webp'; },
    moduleSrc: function (t, l) { return t === 'jolly' ? 'img/b_jolly.webp' : 'img/m_' + t + l + '.webp'; }
  };
})();
