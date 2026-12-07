/* Cosmic Colony: musica (tracce generate con Abracadabrax) ed effetti sonori
   sintetizzati al momento con Web Audio, così non pesano sul pacchetto. */
(function () {
  'use strict';
  var CC = window.CC = window.CC || {};
  var ctx = null, master = null;
  var music = null, musicId = null, fadeTimer = null, paused = false;
  var MUSIC_GAIN = 0.7;

  function settings() { return CC.S ? CC.S.settings : { music: 0.6, sfx: 0.8, mute: false }; }
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC(); master = ctx.createGain(); master.connect(ctx.destination);
    return ctx;
  }
  function sfxVol() { var s = settings(); return s.mute ? 0 : s.sfx; }
  function musicVol() { var s = settings(); return s.mute ? 0 : s.music * MUSIC_GAIN; }

  function tone(freq, start, dur, type, vol, slideTo) {
    var o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + start;
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(start, dur, vol, fromHz, toHz) {
    var len = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    var src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + start;
    src.buffer = buf; f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(fromHz, t); f.frequency.exponentialRampToValueAtTime(toHz, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master); src.start(t);
  }
  var SFX = {
    click: function () { tone(660, 0, 0.07, 'triangle', 0.18); },
    pick: function () { tone(520, 0, 0.06, 'sine', 0.14, 700); },
    place: function () { tone(1320, 0, 0.09, 'triangle', 0.22); tone(1980, 0.02, 0.12, 'sine', 0.12); noise(0, 0.04, 0.12, 3000, 1200); },
    bad: function () { tone(220, 0, 0.14, 'sine', 0.18, 160); },
    clear: function (n) {
      var notes = [523, 659, 784, 1047, 1319, 1568];
      for (var i = 0; i < Math.min(6, 3 + (n || 1)); i++) tone(notes[i], i * 0.06, 0.32, 'sine', 0.2);
      noise(0, 0.25, 0.08, 1500, 6000);
    },
    module: function () { tone(880, 0, 0.12, 'sine', 0.2); tone(1320, 0.08, 0.2, 'sine', 0.2); },
    merge: function () { noise(0, 0.3, 0.14, 400, 5000); tone(659, 0.18, 0.3, 'sine', 0.22); tone(988, 0.26, 0.4, 'sine', 0.22); tone(1319, 0.34, 0.5, 'sine', 0.18); },
    install: function () { tone(330, 0, 0.18, 'triangle', 0.2, 660); tone(990, 0.16, 0.35, 'sine', 0.2); },
    coins: function () { for (var i = 0; i < 5; i++) tone(1200 + i * 180, i * 0.05, 0.1, 'square', 0.06); },
    star: function () { tone(1047, 0, 0.25, 'sine', 0.22); tone(1568, 0.05, 0.3, 'sine', 0.16); },
    laser: function () { tone(1800, 0, 0.35, 'sawtooth', 0.1, 200); noise(0, 0.3, 0.1, 5000, 500); },
    lose: function () { tone(392, 0, 0.3, 'sine', 0.2); tone(330, 0.2, 0.3, 'sine', 0.2); tone(262, 0.4, 0.5, 'sine', 0.2); }
  };
  function sfx(name, arg) {
    var v = sfxVol();
    if (v <= 0 || !SFX[name] || !ensure()) return;
    master.gain.value = v;
    try { SFX[name](arg); } catch (e) { /* un effetto mancato non deve fermare il gioco */ }
  }

  function playMusic(id) {
    if (musicId === id && music) { music.volume = musicVol(); if (!paused && music.paused) music.play().catch(function () {}); return; }
    var old = music;
    musicId = id;
    music = new Audio('audio/' + id + '.mp3');
    music.loop = true; music.volume = 0;
    if (!paused) music.play().catch(function () {});
    clearInterval(fadeTimer);
    var step = 0, cur = music;
    fadeTimer = setInterval(function () {
      step++;
      var k = Math.min(1, step / 12);
      cur.volume = musicVol() * k;
      if (old) old.volume = Math.max(0, old.volume * (1 - k));
      if (k >= 1) { clearInterval(fadeTimer); if (old) { old.pause(); old.src = ''; } }
    }, 80);
  }
  function jingle(id) {
    if (settings().mute || settings().music <= 0) return;
    var a = new Audio('audio/' + id + '.mp3');
    a.volume = Math.min(1, settings().music * 1.1);
    if (music) { var back = music; back.volume = musicVol() * 0.25; a.onended = function () { back.volume = musicVol(); }; }
    a.play().catch(function () {});
  }
  function refresh() { if (music) music.volume = musicVol(); }
  function pause() { paused = true; if (music) music.pause(); if (ctx && ctx.state === 'running') ctx.suspend(); }
  function resume() { paused = false; if (music) music.play().catch(function () {}); }
  function unlock() { ensure(); if (music && music.paused && !paused) music.play().catch(function () {}); }

  CC.Audio = { sfx: sfx, music: playMusic, jingle: jingle, refresh: refresh, pause: pause, resume: resume, unlock: unlock };
})();
