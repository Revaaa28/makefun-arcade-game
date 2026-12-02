// progression.js — the run's scoring state and its single source of truth:
// score, combo multiplier and chain, lives, and the run ledger (orbs, kills,
// accuracy, best combo, time). Every display reads from here via sim.
(function () {
  'use strict';
  var NV = (window.NV = window.NV || {});
  var MAX_MULT = 8;
  var CHAIN_PER_MULT = 5;
  var LIFE_EVERY = 10000;
  var MAX_LIVES = 5;

  var P = null;

  function reset() {
    P = {
      score: 0,
      mult: 1,
      chain: 0,
      lives: 3,
      nextLifeAt: LIFE_EVERY,
      orbs: 0,
      kills: 0,
      shotsFired: 0,
      shotsHit: 0,
      bestCombo: 1,
      time: 0,
    };
    return P;
  }

  // Add base points at the current multiplier; returns the points scored.
  // Crossing each 10,000 mark banks an extra life (max 5).
  function addScore(base) {
    var points = base * P.mult;
    P.score += points;
    while (P.score >= P.nextLifeAt) {
      P.nextLifeAt += LIFE_EVERY;
      if (P.lives < MAX_LIVES) {
        P.lives += 1;
        NV.audio.chime();
      }
    }
    return points;
  }

  // An orb was collected: count it, then advance the chain; a full chain of
  // 5 clean orbs raises the multiplier by 1 (cap x8).
  function onOrb() {
    P.orbs += 1;
    P.chain += 1;
    if (P.chain >= CHAIN_PER_MULT) {
      P.chain -= CHAIN_PER_MULT;
      if (P.mult < MAX_MULT) P.mult += 1;
      if (P.mult > P.bestCombo) P.bestCombo = P.mult;
    }
  }

  // A hit taken: the multiplier and the chain reset to the floor.
  function onHitTaken() {
    P.mult = 1;
    P.chain = 0;
  }

  function accuracy() {
    if (P.shotsFired === 0) return 0;
    return Math.round((100 * P.shotsHit) / P.shotsFired);
  }

  function formatTime(seconds) {
    var total = Math.floor(seconds);
    var m = Math.floor(total / 60);
    var s = total % 60;
    return m + ':' + String(s).padStart(2, '0');
  }

  NV.progression = {
    reset: reset,
    state: function () { return P; },
    addScore: addScore,
    onOrb: onOrb,
    onHitTaken: onHitTaken,
    accuracy: accuracy,
    formatTime: formatTime,
    MAX_MULT: MAX_MULT,
    CHAIN_PER_MULT: CHAIN_PER_MULT,
    LIFE_EVERY: LIFE_EVERY,
    MAX_LIVES: MAX_LIVES,
  };
})();
