// main.js — boot, screens and the frame loop. Owns the screen state machine
// (title / playing / paused / gameover), the HUD sync, and the wiring from
// buttons and keys into sim. The sim itself never touches the DOM.
(function () {
  'use strict';
  var NV = (window.NV = window.NV || {});
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');

  var els = {
    wave: document.getElementById('wave-label'),
    hostiles: document.getElementById('hostiles-label'),
    score: document.getElementById('score-label'),
    combo: document.getElementById('combo-label'),
    chainFill: document.getElementById('chain-fill'),
    chainLabel: document.getElementById('chain-label'),
    lives: document.getElementById('lives-row'),
    nextLife: document.getElementById('nextlife-label'),
    mute: document.getElementById('mute-label'),
    chips: document.getElementById('chips'),
    bossbar: document.getElementById('bossbar'),
    bossFill: document.getElementById('bossbar-fill'),
    banner: document.getElementById('banner'),
    title: document.getElementById('title-panel'),
    gameover: document.getElementById('gameover-panel'),
    pause: document.getElementById('pause-panel'),
    howto: document.getElementById('howto'),
    ledger: document.getElementById('ledger'),
    titleScores: document.getElementById('title-scores'),
    finalScores: document.getElementById('final-scores'),
    hint: document.getElementById('hint'),
  };

  var screen = 'title'; // 'title' | 'playing' | 'paused' | 'gameover'
  var lastLives = -1;
  var lastBanner = '';
  var gameoverShown = false;

  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }

  function renderScoreTable(ol, highlight) {
    var scores = NV.save.loadScores();
    ol.innerHTML = '';
    if (scores.length === 0) {
      var empty = document.createElement('li');
      empty.textContent = 'No runs yet — be the first name on the board.';
      ol.appendChild(empty);
      return;
    }
    scores.forEach(function (entry, i) {
      var li = document.createElement('li');
      if (i === highlight) li.className = 'new-entry';
      var left = document.createElement('span');
      left.className = 'st-score';
      left.textContent = (i + 1) + '. ' + fmt(entry.score);
      var right = document.createElement('span');
      right.className = 'st-wave';
      right.textContent = 'Wave ' + entry.wave + ' · ' + entry.date;
      li.appendChild(left);
      li.appendChild(right);
      ol.appendChild(li);
    });
  }

  function showPanel(name) {
    els.title.classList.toggle('hidden', name !== 'title');
    els.gameover.classList.toggle('hidden', name !== 'gameover');
    els.pause.classList.toggle('hidden', name !== 'pause');
    els.hint.style.opacity = name === 'playing' ? '1' : '0.35';
  }

  function startRun() {
    NV.audio.unlock();
    NV.sim.beginRun();
    screen = 'playing';
    gameoverShown = false;
    lastLives = -1;
    showPanel(null);
  }

  function enterGameover() {
    screen = 'gameover';
    gameoverShown = true;
    var G = NV.sim.state();
    var P = NV.progression.state();
    var place = -1;
    if (!G.autopilot) {
      place = NV.save.addScore(P.score, G.wave, NV.save.today());
    }
    var rows = [
      ['FINAL SCORE', fmt(P.score)],
      ['WAVE REACHED', String(G.wave)],
      ['ORBS COLLECTED', String(P.orbs)],
      ['DRONES DESTROYED', String(P.kills)],
      ['BEST COMBO', '×' + P.bestCombo],
      ['ACCURACY', NV.progression.accuracy() + '%'],
      ['TIME SURVIVED', NV.progression.formatTime(P.time)],
    ];
    els.ledger.innerHTML = '';
    rows.forEach(function (row) {
      var dt = document.createElement('dt');
      dt.textContent = row[0];
      var dd = document.createElement('dd');
      dd.textContent = row[1];
      els.ledger.appendChild(dt);
      els.ledger.appendChild(dd);
    });
    renderScoreTable(els.finalScores, place);
    showPanel('gameover');
    NV.audio.descent();
  }

  function togglePause() {
    if (screen === 'playing') {
      screen = 'paused';
      showPanel('pause');
    } else if (screen === 'paused') {
      screen = 'playing';
      showPanel(null);
    }
  }

  function toggleMute() {
    var muted = NV.audio.toggleMute();
    els.mute.textContent = muted ? 'SOUND OFF' : 'SOUND ON';
  }

  // ---- HUD sync -----------------------------------------------------------

  function syncHud() {
    var G = NV.sim.state();
    if (!G) return;
    var P = NV.progression.state();
    els.wave.textContent = 'WAVE ' + G.wave;
    els.hostiles.textContent = 'HOSTILES ' + G.enemies.length;
    els.score.textContent = fmt(P.score);
    els.combo.textContent = '×' + P.mult;
    els.chainFill.style.width = (100 * P.chain / NV.progression.CHAIN_PER_MULT) + '%';
    els.chainLabel.textContent = 'CHAIN ' + P.chain + '/' + NV.progression.CHAIN_PER_MULT;
    if (P.lives !== lastLives) {
      lastLives = P.lives;
      els.lives.innerHTML = '';
      for (var i = 0; i < P.lives; i++) {
        var ship = document.createElement('span');
        ship.className = 'life-ship';
        els.lives.appendChild(ship);
      }
    }
    var cycle = P.score - (P.nextLifeAt - NV.progression.LIFE_EVERY);
    els.nextLife.textContent = 'NEXT LIFE ' + fmt(cycle) + ' / ' + fmt(NV.progression.LIFE_EVERY);
    // Power-up chips, seconds computed from state.
    var chips = [];
    if (G.fx.shield) chips.push('<span class="chip shield">SHIELD ' + Math.ceil(G.fx.shieldT) + 's</span>');
    if (G.fx.slowmoT > 0) chips.push('<span class="chip slowmo">SLOW-MO ' + Math.ceil(G.fx.slowmoT) + 's</span>');
    if (G.fx.magnetT > 0) chips.push('<span class="chip magnet">MAGNET ' + Math.ceil(G.fx.magnetT) + 's</span>');
    var chipHtml = chips.join('');
    if (els.chips.innerHTML !== chipHtml) els.chips.innerHTML = chipHtml;
    // Boss bar under the wave label.
    var boss = NV.sim.warden();
    if (boss) {
      els.bossbar.classList.remove('hidden');
      els.bossFill.style.width = (100 * Math.max(0, boss.hp) / boss.maxHp) + '%';
    } else {
      els.bossbar.classList.add('hidden');
    }
    // Wave banner.
    var bannerText = G.phase === 'banner' && screen === 'playing' ? G.bannerText : '';
    if (bannerText !== lastBanner) {
      lastBanner = bannerText;
      els.banner.textContent = bannerText;
      els.banner.classList.toggle('hidden', bannerText === '');
    }
  }

  // ---- frame loop -----------------------------------------------------------

  var lastTs = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.033, (ts - lastTs) / 1000 || 0);
    lastTs = ts;
    if (NV.input.takePressed('KeyM')) toggleMute();
    if (NV.input.takePressed('KeyP') || NV.input.takePressed('Escape')) {
      if (screen === 'playing' || screen === 'paused') togglePause();
    }
    if (NV.input.takePressed('Enter')) {
      if (screen === 'title' || screen === 'gameover') startRun();
      else if (screen === 'paused') togglePause();
    }
    NV.input.clearPressed();
    if (screen === 'playing' || screen === 'title') {
      NV.feel.update(dt);
      if (NV.feel.state.hitstop <= 0) NV.sim.update(dt);
    }
    NV.render.draw(ctx);
    syncHud();
    var G = NV.sim.state();
    if (screen === 'playing' && G && G.over && !gameoverShown) enterGameover();
  }

  // ---- boot -----------------------------------------------------------------

  document.getElementById('start-btn').addEventListener('click', startRun);
  document.getElementById('restart-btn').addEventListener('click', startRun);
  document.getElementById('resume-btn').addEventListener('click', togglePause);
  document.getElementById('howto-btn').addEventListener('click', function () {
    els.howto.classList.toggle('hidden');
  });
  NV.input.attach(canvas);
  els.mute.textContent = NV.audio.isMuted() ? 'SOUND OFF' : 'SOUND ON';

  var scene = NV.staging.apply();
  if (scene === 'gameover') {
    // The staged ledger is shown exactly as a finished run shows it, with
    // its table entry already placed by staging.
    screen = 'gameover';
    gameoverShown = true;
    var P = NV.progression.state();
    var G = NV.sim.state();
    var rows = [
      ['FINAL SCORE', fmt(P.score)],
      ['WAVE REACHED', String(G.wave)],
      ['ORBS COLLECTED', String(P.orbs)],
      ['DRONES DESTROYED', String(P.kills)],
      ['BEST COMBO', '×' + P.bestCombo],
      ['ACCURACY', NV.progression.accuracy() + '%'],
      ['TIME SURVIVED', NV.progression.formatTime(P.time)],
    ];
    rows.forEach(function (row) {
      var dt = document.createElement('dt');
      dt.textContent = row[0];
      var dd = document.createElement('dd');
      dd.textContent = row[1];
      els.ledger.appendChild(dt);
      els.ledger.appendChild(dd);
    });
    renderScoreTable(els.finalScores, 1);
    showPanel('gameover');
  } else if (scene === 'cover' || scene === 'wave') {
    screen = 'playing';
    showPanel(null);
  } else {
    // Default boot and scene=title both land on the title screen, with the
    // attract-mode autopilot playing the real game behind it.
    if (!scene) {
      NV.staging.seedTitleScores();
      var G2 = NV.sim.beginRun(7);
      G2.autopilot = true;
    }
    screen = 'title';
    renderScoreTable(els.titleScores, -1);
    showPanel('title');
  }

  requestAnimationFrame(frame);
})();
