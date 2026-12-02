// enemies.js — the vault's security swarm. Four kinds, one job each:
// Sweepers chase, Spinners orbit and shoot, Stingers telegraph a dash, and
// the Vault Warden (boss, every 5th wave) patrols, bursts and summons.
// Movement and timers live here; damage and death are resolved by sim.
(function () {
  'use strict';
  var NV = (window.NV = window.NV || {});

  function base(x, y, kind, hp, r, value) {
    return {
      kind: kind, x: x, y: y, vx: 0, vy: 0,
      hp: hp, maxHp: hp, r: r, value: value,
      angle: Math.random() * Math.PI * 2,
      fireT: 0, stateT: 0, state: 'stalk', nearMissed: false, dead: false,
    };
  }

  function makeSweeper(x, y) { return base(x, y, 'sweeper', 1, 13, 50); }
  function makeSpinner(x, y) {
    var e = base(x, y, 'spinner', 2, 15, 75);
    e.fireT = 1 + Math.random() * 1.4;
    e.orbitDir = Math.random() < 0.5 ? 1 : -1;
    return e;
  }
  function makeStinger(x, y) {
    var e = base(x, y, 'stinger', 1, 12, 100);
    e.state = 'stalk';
    e.stateT = 0.8 + Math.random() * 0.8;
    e.dashX = 0; e.dashY = 0;
    return e;
  }
  function makeWarden(wave) {
    var hp = 20 + 10 * (wave / 5);
    var e = base(640, 210, 'warden', hp, 46, 1000);
    e.fireT = 2.5;
    e.summonT = 8;
    e.burstAngle = 0;
    e.patrol = 0;
    return e;
  }

  function slowFactor(G) { return G.fx.slowmoT > 0 ? 0.5 : 1; }

  function steer(e, tx, ty, speed, dt, turn) {
    var dx = tx - e.x;
    var dy = ty - e.y;
    var d = Math.hypot(dx, dy) || 1;
    var want = Math.atan2(dy, dx);
    var diff = want - e.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    e.angle += Math.max(-turn * dt, Math.min(turn * dt, diff));
    e.vx = Math.cos(e.angle) * speed;
    e.vy = Math.sin(e.angle) * speed;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
  }

  function updateSweeper(G, e, dt) {
    // Playtest tuning: the first build's 90 + 6/wave let the ship outrun the
    // whole swarm at cruise speed; 96 + 7/wave keeps late waves honest.
    var speed = (96 + 7 * G.wave) * slowFactor(G);
    steer(e, G.player.x, G.player.y, speed, dt, 3.4);
  }

  function updateSpinner(G, e, dt) {
    var p = G.player;
    var dx = e.x - p.x;
    var dy = e.y - p.y;
    var d = Math.hypot(dx, dy) || 1;
    var ang = Math.atan2(dy, dx) + e.orbitDir * dt * 0.85 * slowFactor(G);
    var want = 195;
    var nx = p.x + Math.cos(ang) * want;
    var ny = p.y + Math.sin(ang) * want;
    var speed = 150 * slowFactor(G);
    var mx = nx - e.x;
    var my = ny - e.y;
    var md = Math.hypot(mx, my) || 1;
    var step = Math.min(md, speed * dt);
    e.x += (mx / md) * step;
    e.y += (my / md) * step;
    e.angle += dt * 2.2;
    e.fireT -= dt * slowFactor(G);
    if (e.fireT <= 0 && p.alive) {
      e.fireT = 2.2;
      NV.sim.spawnEnemyBullet(e.x, e.y, Math.atan2(p.y - e.y, p.x - e.x), 250);
    }
  }

  function updateStinger(G, e, dt) {
    var p = G.player;
    var sf = slowFactor(G);
    e.stateT -= dt * sf;
    if (e.state === 'stalk') {
      steer(e, p.x, p.y, 120 * sf, dt, 2.6);
      if (e.stateT <= 0 && Math.hypot(p.x - e.x, p.y - e.y) < 330) {
        e.state = 'telegraph';
        e.stateT = 0.6;
        e.dashX = p.x; e.dashY = p.y;
      } else if (e.stateT <= 0) {
        e.stateT = 0.4;
      }
    } else if (e.state === 'telegraph') {
      e.vx *= 0.8; e.vy *= 0.8;
      e.dashX = p.x; e.dashY = p.y; // the aim tracks until the dash fires
      if (e.stateT <= 0) {
        e.state = 'dash';
        e.stateT = 0.42;
        var a = Math.atan2(e.dashY - e.y, e.dashX - e.x);
        e.angle = a;
        e.vx = Math.cos(a) * 640;
        e.vy = Math.sin(a) * 640;
      }
    } else if (e.state === 'dash') {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.stateT <= 0) {
        e.state = 'recover';
        e.stateT = 0.7;
      }
    } else { // recover
      e.vx *= 0.9; e.vy *= 0.9;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.stateT <= 0) {
        e.state = 'stalk';
        e.stateT = 0.5 + Math.random() * 0.6;
      }
    }
  }

  var PATROL = [
    { x: 640, y: 200 }, { x: 950, y: 320 }, { x: 640, y: 430 }, { x: 330, y: 320 },
  ];

  function updateWarden(G, e, dt) {
    var sf = slowFactor(G);
    var target = PATROL[e.patrol % PATROL.length];
    if (Math.hypot(target.x - e.x, target.y - e.y) < 26) e.patrol += 1;
    steer(e, target.x, target.y, 52 * sf, dt, 1.1);
    e.angle += dt * 0.7;
    e.fireT -= dt * sf;
    if (e.fireT <= 0) {
      e.fireT = 2.5;
      e.burstAngle += 0.42;
      for (var i = 0; i < 14; i++) {
        NV.sim.spawnEnemyBullet(e.x, e.y, e.burstAngle + (i / 14) * Math.PI * 2, 205);
      }
    }
    e.summonT -= dt * sf;
    if (e.summonT <= 0) {
      e.summonT = 8;
      for (var j = 0; j < 2; j++) {
        var s = makeSweeper(e.x + (j === 0 ? -60 : 60), e.y + 40);
        G.enemies.push(s);
      }
    }
  }

  function update(G, e, dt) {
    if (e.kind === 'sweeper') updateSweeper(G, e, dt);
    else if (e.kind === 'spinner') updateSpinner(G, e, dt);
    else if (e.kind === 'stinger') updateStinger(G, e, dt);
    else if (e.kind === 'warden') updateWarden(G, e, dt);
    if (e.kind !== 'stinger' || e.state === 'stalk') {
      // Walls block enemy movement; the stinger's dash is the one exception
      // it pays for with its recover window.
      NV.sim.collideWalls(e);
    }
    NV.sim.keepInside(e, e.r + 2);
  }

  NV.enemies = {
    makeSweeper: makeSweeper,
    makeSpinner: makeSpinner,
    makeStinger: makeStinger,
    makeWarden: makeWarden,
    update: update,
  };
})();
