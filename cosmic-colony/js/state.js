/* Cosmic Colony: dati di gioco, salvataggio e regole della meta progressione
   (energia, raccolto passivo, hangar, unioni, basi, pianeti, eventi, tessera). */
(function () {
  'use strict';
  var CC = window.CC = window.CC || {};
  var E = CC.Engine;
  var SAVE_KEY = 'cosmic_colony_save_v1';
  var MINUTE = 60000, HOUR = 3600000, DAY = 86400000;

  var D = CC.Data = {
    MODULE_TYPES: E.MODULE_TYPES,
    MAX_MODULE_LEVEL: 4,
    PROD_BASE: { oss: 30, sol: 36, hab: 42, lab: 48, ser: 54, att: 60 },
    PROD_MULT: [0, 1, 2.5, 6, 15],
    PLANETS: [
      { id: 'luna', power: 0 }, { id: 'marte', power: 6 }, { id: 'europa', power: 9 }, { id: 'stazione', power: 12 }
    ],
    BAY_SIZE: 20,
    ENERGY_MAX: 30, ENERGY_COST: 5, ENERGY_REGEN_MS: 4 * MINUTE, FREE_LEVELS: 10,
    PASSIVE_CAP_MS: 8 * HOUR,
    DISCOVERY_LEVELS: [5, 15, 30, 50, 65, 80, 100, 115, 130, 150, 175, 200],
    BOOSTERS: ['blocco', 'laser', 'annulla'],
    PASS_STEP: 6, PASS_TIERS: 15,
    ASTER_STAGES: 5, ASTER_ON_DAYS: 4, ASTER_CYCLE_DAYS: 7, ASTER_ENERGY: 3,
    SELL_VALUE: [0, 30, 80, 220, 600]
  };
  /* Ricompense della tessera: gratuita e speciale, un premio per grado. */
  D.passReward = function (tier, premium) {
    if (premium) {
      if (tier === D.PASS_TIERS) return { skin: 'gold' };
      if (tier % 5 === 0) return { jolly: 1 };
      return tier % 2 ? { gems: 15 } : { boosters: 1 };
    }
    if (tier % 5 === 0) return { gems: 10 };
    return tier % 2 ? { coins: 150 + tier * 20 } : { boosters: 1 };
  };

  function fresh() {
    var now = Date.now();
    return {
      v: 1, savedAt: now, lang: null, coins: 200, gems: 10,
      energy: D.ENERGY_MAX, energyAt: now,
      level: 1, stars: {}, planets: 1,
      bay: new Array(D.BAY_SIZE).fill(null),
      bases: D.PLANETS.map(function () { return { oss: 0, sol: 0, hab: 0, lab: 0, ser: 0, att: 0 }; }),
      boosters: { blocco: 2, laser: 2, annulla: 3 },
      album: {}, disc: [], lastCollect: now,
      settings: { music: 0.6, sfx: 0.8, mute: false },
      daily: { day: 0, done: false },
      aster: { cycle: 0, stage: 0 },
      pass: { month: '', xp: 0, free: [], prem: [], premium: false },
      noAds: false, skin: null, tut: {}
    };
  }
  var S = null;
  var saveTimer = null;

  function sanitize(o) {
    var base = fresh();
    if (!o || typeof o !== 'object' || o.v !== 1) return base;
    Object.keys(base).forEach(function (k) {
      if (o[k] === undefined || o[k] === null || typeof o[k] !== typeof base[k]) { if (k !== 'lang' && k !== 'skin') o[k] = base[k]; }
    });
    if (!Array.isArray(o.bay)) o.bay = base.bay;
    while (o.bay.length < D.BAY_SIZE) o.bay.push(null);
    o.bay = o.bay.slice(0, D.BAY_SIZE).map(function (m) {
      return m && (D.MODULE_TYPES.indexOf(m.t) >= 0 || m.t === 'jolly') && m.l >= 1 && m.l <= D.MAX_MODULE_LEVEL ? { t: m.t, l: m.l | 0 } : null;
    });
    if (!Array.isArray(o.bases) || o.bases.length !== D.PLANETS.length) o.bases = base.bases;
    ['coins', 'gems', 'energy', 'level'].forEach(function (k) { o[k] = Math.max(0, Math.floor(Number(o[k]) || 0)); });
    o.level = Math.max(1, o.level); o.planets = Math.min(D.PLANETS.length, Math.max(1, o.planets | 0));
    return o;
  }
  function readNative() {
    try { return window.AndroidBridge ? JSON.parse(window.AndroidBridge.load() || 'null') : null; } catch (e) { return null; }
  }
  function load() {
    var local = null;
    try { local = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { local = null; }
    var native = readNative();
    var pick = local && native ? ((native.savedAt || 0) > (local.savedAt || 0) ? native : local) : (local || native);
    S = sanitize(pick);
    CC.S = S;
    return S;
  }
  function saveNow() {
    saveTimer = null;
    S.savedAt = Date.now();
    var json = JSON.stringify(S);
    try { localStorage.setItem(SAVE_KEY, json); } catch (e) { /* memoria piena: resta la copia nativa */ }
    try { if (window.AndroidBridge) window.AndroidBridge.save(json); } catch (e) { /* ponte non disponibile */ }
  }
  function save() { if (!saveTimer) saveTimer = setTimeout(saveNow, 400); }

  /* ---------- Energia ---------- */
  function tickEnergy() {
    var now = Date.now();
    if (S.energyAt > now) S.energyAt = now; // orologio spostato indietro
    if (S.energy >= D.ENERGY_MAX) { S.energyAt = now; return; }
    var gained = Math.floor((now - S.energyAt) / D.ENERGY_REGEN_MS);
    if (gained > 0) {
      S.energy = Math.min(D.ENERGY_MAX, S.energy + gained);
      S.energyAt = S.energy >= D.ENERGY_MAX ? now : S.energyAt + gained * D.ENERGY_REGEN_MS;
    }
  }
  function energyNextMs() { return S.energy >= D.ENERGY_MAX ? 0 : D.ENERGY_REGEN_MS - (Date.now() - S.energyAt); }
  function levelCost(n, mode) {
    if (mode === 'daily') return 0;
    if (mode === 'aster') return D.ASTER_ENERGY;
    return n <= D.FREE_LEVELS ? 0 : D.ENERGY_COST;
  }
  function spendEnergy(k) { tickEnergy(); if (S.energy < k) return false; if (S.energy >= D.ENERGY_MAX) S.energyAt = Date.now(); S.energy -= k; save(); return true; }
  function addEnergy(k) { tickEnergy(); S.energy += k; save(); }

  /* ---------- Raccolto passivo ---------- */
  function prodOf(t, l) { return l ? Math.round(D.PROD_BASE[t] * D.PROD_MULT[l]) : 0; }
  function passiveRate() {
    var total = 0;
    S.bases.forEach(function (b, p) { if (p < S.planets) D.MODULE_TYPES.forEach(function (t) { total += prodOf(t, b[t]); }); });
    return total;
  }
  function passivePending() {
    var now = Date.now();
    if (S.lastCollect > now) S.lastCollect = now;
    var elapsed = Math.min(D.PASSIVE_CAP_MS, now - S.lastCollect);
    return Math.floor(passiveRate() * elapsed / HOUR);
  }
  function collectPassive(mult) {
    var n = passivePending() * (mult || 1);
    S.coins += n; S.lastCollect = Date.now(); save();
    return n;
  }

  /* ---------- Hangar, unioni, basi ---------- */
  function discover(t, l) { if (t !== 'jolly') S.album[t + l] = true; }
  function addModule(t, l) {
    var i = S.bay.indexOf(null);
    if (i < 0) { S.coins += D.SELL_VALUE[l]; return -1; }
    S.bay[i] = { t: t, l: l }; discover(t, l);
    return i;
  }
  /* Esito di un trascinamento dall'hangar su un'altra casella dell'hangar. */
  function dropOnBay(from, to) {
    var a = S.bay[from], b = S.bay[to];
    if (!a || from === to) return { kind: 'none' };
    if (!b) { S.bay[to] = a; S.bay[from] = null; save(); return { kind: 'move' }; }
    var jolly = a.t === 'jolly' || b.t === 'jolly';
    var same = a.t === b.t && a.l === b.l && a.t !== 'jolly';
    if (same || (jolly && !(a.t === 'jolly' && b.t === 'jolly'))) {
      var target = a.t === 'jolly' ? b : (b.t === 'jolly' ? a : b);
      if (target.l >= D.MAX_MODULE_LEVEL) return { kind: 'max' };
      S.bay[to] = { t: target.t, l: target.l + 1 }; S.bay[from] = null;
      discover(target.t, target.l + 1); save();
      return { kind: 'merge', t: target.t, l: target.l + 1 };
    }
    S.bay[to] = a; S.bay[from] = b; save();
    return { kind: 'swap' };
  }
  function mergeAll() {
    var merged = 0, again = true;
    while (again) {
      again = false;
      for (var i = 0; i < S.bay.length && !again; i++) for (var j = i + 1; j < S.bay.length; j++) {
        var a = S.bay[i], b = S.bay[j];
        if (a && b && a.t === b.t && a.l === b.l && a.t !== 'jolly' && a.l < D.MAX_MODULE_LEVEL) {
          dropOnBay(j, i); merged++; again = true; break;
        }
      }
    }
    return merged;
  }
  function install(planet, from) {
    var m = S.bay[from];
    if (!m || m.t === 'jolly') return { kind: 'none' };
    var cur = S.bases[planet][m.t];
    if (m.l <= cur) return { kind: 'worse' };
    collectPassive(1); // chiude il conto con la produzione precedente
    S.bases[planet][m.t] = m.l;
    S.bay[from] = cur ? { t: m.t, l: cur } : null;
    save();
    return { kind: 'install', t: m.t, l: m.l };
  }
  function sell(from) {
    var m = S.bay[from];
    if (!m) return 0;
    var v = D.SELL_VALUE[m.l]; S.coins += v; S.bay[from] = null; save();
    return v;
  }
  function basePower(p) { var k = 0; D.MODULE_TYPES.forEach(function (t) { k += S.bases[p][t]; }); return k; }

  /* ---------- Pianeti e livelli ---------- */
  function planetUnlockable(p) {
    return p < D.PLANETS.length && p === S.planets && S.level > p * E.LEVELS_PER_PLANET && basePower(p - 1) >= D.PLANETS[p].power;
  }
  function tryUnlockPlanet() {
    if (planetUnlockable(S.planets)) { S.planets++; save(); return S.planets - 1; }
    return -1;
  }
  function canPlay(n) { return n <= S.level && E.planetOf(n) < S.planets; }
  function nextBlocked() { return E.planetOf(S.level) >= S.planets; }

  /* Registra una vittoria e restituisce tutto ciò che è stato guadagnato. */
  function recordWin(def, mode, stars, haul) {
    var out = { coins: def.reward, lost: 0, disc: [], planet: -1, extra: null };
    S.coins += out.coins;
    haul.forEach(function (m) { if (addModule(m.type, m.level) < 0) out.lost++; });
    passAdd(stars);
    if (mode === 'campaign') {
      S.stars[def.n] = Math.max(S.stars[def.n] || 0, stars);
      if (def.n === S.level) S.level++;
      D.DISCOVERY_LEVELS.forEach(function (lv, i) {
        if (def.n >= lv && S.disc.indexOf(i + 1) < 0) { S.disc.push(i + 1); out.disc.push(i + 1); }
      });
      out.planet = tryUnlockPlanet();
    } else if (mode === 'daily') {
      S.daily = { day: dayNumber(), done: true };
      S.coins += 150; out.coins += 150; out.extra = giveBooster();
    } else if (mode === 'aster') {
      S.aster.stage++;
      if (S.aster.stage >= D.ASTER_STAGES) { S.gems += 15; addModule('jolly', 1); out.extra = 'aster'; }
    }
    save();
    return out;
  }
  function giveBooster() {
    var b = D.BOOSTERS[Math.floor(Math.random() * D.BOOSTERS.length)];
    S.boosters[b]++; return b;
  }

  /* ---------- Eventi a tempo (orologio del dispositivo) ---------- */
  function dayNumber() { var d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * MINUTE) / DAY); }
  function dailyAvailable() { return !(S.daily.day === dayNumber() && S.daily.done); }
  function dailyDef() {
    var day = dayNumber(), n = Math.min(S.level, 200);
    return E.levelDef(n, { salt: day * 17 + 1, d: Math.min(0.55, E.difficulty(n) + 0.05) });
  }
  function asterInfo() {
    var day = dayNumber(), cycle = Math.floor(day / D.ASTER_CYCLE_DAYS), pos = day % D.ASTER_CYCLE_DAYS;
    if (S.aster.cycle !== cycle) { S.aster = { cycle: cycle, stage: 0 }; }
    var d = new Date(), msToday = d.getHours() * HOUR + d.getMinutes() * MINUTE;
    var on = pos < D.ASTER_ON_DAYS;
    var left = ((on ? D.ASTER_ON_DAYS : D.ASTER_CYCLE_DAYS) - pos) * DAY - msToday;
    return { on: on, left: left, stage: S.aster.stage, done: S.aster.stage >= D.ASTER_STAGES, cycle: cycle };
  }
  function asterDef() {
    var info = asterInfo(), n = Math.min(S.level, 200);
    return E.levelDef(n, { salt: info.cycle * 100 + info.stage + 5, type: 'rocks', d: Math.min(0.6, 0.15 + info.stage * 0.1) });
  }
  function passInfo() {
    var d = new Date(), month = d.getFullYear() + '-' + (d.getMonth() + 1);
    if (S.pass.month !== month) S.pass = { month: month, xp: 0, free: [], prem: [], premium: false };
    return { tier: Math.min(D.PASS_TIERS, Math.floor(S.pass.xp / D.PASS_STEP)), xp: S.pass.xp };
  }
  function passAdd(stars) { passInfo(); S.pass.xp += stars; }
  function grant(r) {
    if (r.coins) S.coins += r.coins;
    if (r.gems) S.gems += r.gems;
    if (r.boosters) D.BOOSTERS.forEach(function (b) { S.boosters[b] += r.boosters; });
    if (r.jolly) addModule('jolly', 1);
    if (r.skin) S.skin = r.skin;
    save();
  }
  function passClaim(tier, premium) {
    var info = passInfo(), list = premium ? S.pass.prem : S.pass.free;
    if (tier > info.tier || list.indexOf(tier) >= 0 || (premium && !S.pass.premium)) return null;
    list.push(tier);
    var r = D.passReward(tier, premium); grant(r);
    return r;
  }

  /* ---------- Trasferimento del salvataggio ---------- */
  function exportCode() { saveNow(); return btoa(unescape(encodeURIComponent(JSON.stringify(S)))); }
  function importCode(code) {
    try {
      var o = JSON.parse(decodeURIComponent(escape(atob(String(code).trim()))));
      if (!o || o.v !== 1) return false;
      S = CC.S = sanitize(o); saveNow();
      return true;
    } catch (e) { return false; }
  }
  function reset() { S = CC.S = fresh(); saveNow(); }

  CC.State = {
    load: load, save: save, saveNow: saveNow, tickEnergy: tickEnergy, energyNextMs: energyNextMs, levelCost: levelCost,
    spendEnergy: spendEnergy, addEnergy: addEnergy, prodOf: prodOf, passiveRate: passiveRate, passivePending: passivePending,
    collectPassive: collectPassive, addModule: addModule, dropOnBay: dropOnBay, mergeAll: mergeAll, install: install, sell: sell,
    basePower: basePower, tryUnlockPlanet: tryUnlockPlanet, canPlay: canPlay, nextBlocked: nextBlocked, recordWin: recordWin,
    giveBooster: giveBooster, dailyAvailable: dailyAvailable, dailyDef: dailyDef, asterInfo: asterInfo, asterDef: asterDef,
    passInfo: passInfo, passClaim: passClaim, grant: grant, exportCode: exportCode, importCode: importCode, reset: reset
  };
})();
