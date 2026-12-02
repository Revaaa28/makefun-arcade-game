// save.js — localStorage persistence: the top-5 high-score table and the
// mute preference. Nothing else is stored; a run lives in memory only.
(function () {
  'use strict';
  var NV = (window.NV = window.NV || {});
  var SCORE_KEY = 'neonvault.highscores.v1';
  var MUTE_KEY = 'neonvault.muted.v1';
  var MAX_ENTRIES = 5;

  function loadScores() {
    try {
      var raw = localStorage.getItem(SCORE_KEY);
      if (!raw) return [];
      var list = JSON.parse(raw);
      if (!Array.isArray(list)) return [];
      return list.filter(function (e) {
        return e && typeof e.score === 'number' && typeof e.wave === 'number';
      }).slice(0, MAX_ENTRIES);
    } catch (err) {
      return [];
    }
  }

  function storeScores(list) {
    try {
      localStorage.setItem(SCORE_KEY, JSON.stringify(list.slice(0, MAX_ENTRIES)));
    } catch (err) { /* storage unavailable: the table just does not persist */ }
  }

  // Insert a finished run; returns its 0-based place in the table, or -1 when
  // it does not make the top 5.
  function addScore(score, wave, dateStr) {
    var list = loadScores();
    var entry = { score: score, wave: wave, date: dateStr || today() };
    list.push(entry);
    list.sort(function (a, b) { return b.score - a.score; });
    var place = list.indexOf(entry);
    storeScores(list);
    return place < MAX_ENTRIES ? place : -1;
  }

  function today() {
    var d = new Date();
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    var dd = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + mm + '-' + dd;
  }

  function getMuted() {
    try { return localStorage.getItem(MUTE_KEY) === '1'; } catch (err) { return false; }
  }

  function setMuted(muted) {
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (err) { /* ignore */ }
  }

  NV.save = {
    loadScores: loadScores,
    storeScores: storeScores,
    addScore: addScore,
    today: today,
    getMuted: getMuted,
    setMuted: setMuted,
    MAX_ENTRIES: MAX_ENTRIES,
  };
})();
