// staging.js — deterministic staged states for the screenshots, selected
// with ?scene=cover|title|wave|gameover&seed=7. Every staged frame is built
// from the game's own state and spawn functions, so the picture and the
// numbers always agree; staged scenes freeze the sim (except title, whose
// attract mode is the show) so a screenshot is exact.
(function () {
  'use strict';
  var NV = (window.NV = window.NV || {});

  function params() {
    var q = new URLSearchParams(window.location.search);
    return { scene: q.get('scene'), seed: parseInt(q.get('seed') || '7', 10) || 7 };
  }

  function seedTitleScores() {
    if (NV.save.loadScores().length > 0) return;
    NV.save.storeScores([
      { score: 31240, wave: 11, date: '2026-11-29' },
      { score: 24870, wave: 9, date: '2026-11-30' },
      { score: 17420, wave: 7, date: '2026-11-28' },
      { score: 9870, wave: 5, date: '2026-12-01' },
      { score: 4310, wave: 3, date: '2026-11-27' },
    ]);
  }

  function setProgression(fields) {
    var P = NV.progression.state();
    Object.keys(fields).forEach(function (k) { P[k] = fields[k]; });
    return P;
  }

  function place(G, make, x, y) {
    var e = make(x, y);
    G.enemies.push(e);
    return e;
  }

  // cover — Wave 6 at a combo peak: the richest cabinet frame.
  function stageCover(seed) {
    var G = NV.sim.newGame(seed);
    G.wave = 6;
    G.phase = 'active';
    setProgression({
      score: 12480, mult: 6, chain: 3, lives: 2, nextLifeAt: 20000,
      orbs: 132, kills: 74, shotsFired: 260, shotsHit: 171, bestCombo: 7, time: 231,
    });
    G.time = 231;
    G.fx.shield = true;
    G.fx.shieldT = 6;
    var p = G.player;
    p.x = 560; p.y = 470; p.vx = 235; p.vy = -95; p.angle = -0.4;
    var E = NV.enemies;
    var spots = [
      [300, 210], [420, 150], [760, 180], [905, 260], [1010, 430],
      [880, 590], [660, 640], [350, 610], [235, 420],
    ];
    for (var i = 0; i < spots.length; i++) place(G, E.makeSweeper, spots[i][0], spots[i][1]);
    place(G, E.makeSpinner, 985, 140);
    place(G, E.makeSpinner, 190, 640);
    var orbSpots = [
      [640, 380], [705, 430], [470, 330], [815, 470],
      [545, 575], [390, 480], [760, 285], [610, 520],
    ];
    for (var j = 0; j < orbSpots.length; j++) {
      G.orbs.push(NV.pickups.makeOrb(orbSpots[j][0], orbSpots[j][1], G.rng));
    }
    // One enemy bullet in near-miss range, its bonus already on the board.
    G.ebullets.push({ x: 605, y: 428, vx: 130, vy: 190, r: 5, life: 4, nearMissed: true });
    NV.feel.floater(560, 420, 'NEAR MISS +150', '#ff7ad9', 2.6);
    NV.feel.burst(700, 300, '#ff2d95', 10, 200, 0.9);
    G.frozen = true;
    return 'cover';
  }

  // wave — the Wave 5 Vault Warden fight, boss worn to 19/30.
  function stageWave(seed) {
    var G = NV.sim.newGame(seed);
    G.wave = 5;
    G.phase = 'active';
    setProgression({
      score: 8240, mult: 4, chain: 2, lives: 3, nextLifeAt: 10000,
      orbs: 88, kills: 51, shotsFired: 190, shotsHit: 121, bestCombo: 5, time: 164,
    });
    G.time = 164;
    G.fx.magnetT = 8;
    var p = G.player;
    p.x = 405; p.y = 565; p.vx = 60; p.vy = -40; p.angle = 0.7;
    var warden = NV.enemies.makeWarden(5);
    warden.x = 700; warden.y = 300; warden.hp = 19;
    G.enemies.push(warden);
    var E = NV.enemies;
    place(G, E.makeSweeper, 830, 460);
    place(G, E.makeSweeper, 560, 190);
    place(G, E.makeSweeper, 950, 210);
    // The last radial burst, mid-flight around the Warden.
    for (var i = 0; i < 10; i++) {
      var a = (i / 10) * Math.PI * 2 + 0.42;
      G.ebullets.push({
        x: warden.x + Math.cos(a) * 118, y: warden.y + Math.sin(a) * 118,
        vx: Math.cos(a) * 205, vy: Math.sin(a) * 205, r: 5, life: 4, nearMissed: false,
      });
    }
    var orbSpots = [[330, 420], [500, 660], [880, 620], [1080, 420]];
    for (var j = 0; j < orbSpots.length; j++) {
      G.orbs.push(NV.pickups.makeOrb(orbSpots[j][0], orbSpots[j][1], G.rng));
    }
    G.frozen = true;
    return 'wave';
  }

  // gameover — the ledger of a Wave 8 run, the new entry #2 in the table.
  function stageGameover(seed) {
    var G = NV.sim.newGame(seed);
    G.wave = 8;
    G.phase = 'active';
    setProgression({
      score: 24360, mult: 1, chain: 0, lives: 0, nextLifeAt: 30000,
      orbs: 187, kills: 96, shotsFired: 320, shotsHit: 195, bestCombo: 7, time: 272,
    });
    G.time = 272;
    G.player.alive = false;
    G.over = true;
    NV.save.storeScores([
      { score: 31240, wave: 11, date: '2026-11-29' },
      { score: 24360, wave: 8, date: '2026-12-02' },
      { score: 19870, wave: 8, date: '2026-11-30' },
      { score: 12480, wave: 6, date: '2026-12-01' },
      { score: 6930, wave: 4, date: '2026-11-27' },
    ]);
    var E = NV.enemies;
    place(G, E.makeSweeper, 300, 240);
    place(G, E.makeSweeper, 940, 560);
    place(G, E.makeSpinner, 1010, 200);
    var orbSpots = [[420, 560], [700, 300], [560, 640]];
    for (var j = 0; j < orbSpots.length; j++) {
      G.orbs.push(NV.pickups.makeOrb(orbSpots[j][0], orbSpots[j][1], G.rng));
    }
    G.frozen = true;
    return 'gameover';
  }

  // title — the title screen over a live attract-mode run.
  function stageTitle(seed) {
    seedTitleScores();
    var G = NV.sim.beginRun(seed);
    G.autopilot = true;
    return 'title';
  }

  function apply() {
    var q = params();
    if (!q.scene) return null;
    if (q.scene === 'cover') return stageCover(q.seed);
    if (q.scene === 'wave') return stageWave(q.seed);
    if (q.scene === 'gameover') return stageGameover(q.seed);
    if (q.scene === 'title') return stageTitle(q.seed);
    return null;
  }

  NV.staging = { apply: apply, params: params, seedTitleScores: seedTitleScores };
})();
