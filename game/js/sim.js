// sim.js — the simulation core: world state, the player, bullets, waves,
// collisions and every scoring event. Rendering reads this state; feel and
// audio are told about events; progression owns the numbers.
(function () {
  'use strict';
  var NV = (window.NV = window.NV || {});
  var W = 1280;
  var H = 800;
  var BORDER = 26;
  var BLOCKS = [
    { x: 290, y: 235, w: 38, h: 190 },
    { x: 952, y: 375, w: 38, h: 190 },
  ];
  var PLAYER_R = 14;
  var PLAYER_SPEED = 340;
  var FIRE_INTERVAL = 1 / 6;
  var BULLET_SPEED = 620;
  var NEAR_MISS_DIST = 30;
  var NEAR_MISS_VALUE = 25;

  var G = null;

  // Deterministic RNG (mulberry32): staged scenes seed it, live play seeds
  // it from the clock, so a seed always rebuilds the same staged frame.
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function newGame(seed) {
    G = {
      rng: mulberry32(seed == null ? (Date.now() % 2147483647) : seed),
      time: 0,
      wave: 0,
      phase: 'banner', // 'active' while a wave is live, 'banner' between
      bannerT: 0,
      bannerText: '',
      over: false,
      deathT: 0,
      autopilot: false,
      frozen: false,
      player: {
        x: W / 2, y: H / 2 + 120, vx: 0, vy: 0, r: PLAYER_R,
        angle: -Math.PI / 2, invuln: 0, fireCd: 0, alive: true,
      },
      bullets: [],
      ebullets: [],
      enemies: [],
      orbs: [],
      powerups: [],
      orbTimer: 0.4,
      fx: { shield: false, shieldT: 0, slowmoT: 0, magnetT: 0 },
    };
    NV.progression.reset();
    NV.feel.reset();
    return G;
  }

  function state() { return G; }

  function randomFieldPoint(margin) {
    var m = margin || 80;
    return {
      x: BORDER + m + G.rng() * (W - 2 * (BORDER + m)),
      y: BORDER + m + G.rng() * (H - 2 * (BORDER + m)),
    };
  }

  function spawnPoint() {
    // Enemies arrive from the edges, never on top of the ship.
    for (var tries = 0; tries < 12; tries++) {
      var side = Math.floor(G.rng() * 4);
      var x, y;
      if (side === 0) { x = BORDER + 30 + G.rng() * (W - 2 * BORDER - 60); y = BORDER + 34; }
      else if (side === 1) { x = BORDER + 30 + G.rng() * (W - 2 * BORDER - 60); y = H - BORDER - 34; }
      else if (side === 2) { x = BORDER + 34; y = BORDER + 30 + G.rng() * (H - 2 * BORDER - 60); }
      else { x = W - BORDER - 34; y = BORDER + 30 + G.rng() * (H - 2 * BORDER - 60); }
      if (Math.hypot(x - G.player.x, y - G.player.y) > 280) return { x: x, y: y };
    }
    return { x: BORDER + 40, y: BORDER + 40 };
  }

  function startWave(n) {
    G.wave = n;
    G.phase = 'banner';
    G.bannerT = 1.6;
    G.bannerText = n % 5 === 0 ? 'WAVE ' + n + ' — VAULT WARDEN' : 'WAVE ' + n;
    if (n % 5 === 0) {
      G.enemies.push(NV.enemies.makeWarden(n));
      for (var i = 0; i < 2; i++) {
        var bp = spawnPoint();
        G.enemies.push(NV.enemies.makeSweeper(bp.x, bp.y));
      }
      NV.audio.alarm();
    } else {
      var sweepers = 4 + 2 * n;
      var spinners = Math.floor(n / 2);
      var stingers = n >= 3 ? n - 2 : 0;
      var k, p;
      for (k = 0; k < sweepers; k++) { p = spawnPoint(); G.enemies.push(NV.enemies.makeSweeper(p.x, p.y)); }
      for (k = 0; k < spinners; k++) { p = spawnPoint(); G.enemies.push(NV.enemies.makeSpinner(p.x, p.y)); }
      for (k = 0; k < stingers; k++) { p = spawnPoint(); G.enemies.push(NV.enemies.makeStinger(p.x, p.y)); }
    }
  }

  function beginRun(seed) {
    newGame(seed);
    startWave(1);
    return G;
  }

  // ---- geometry helpers -------------------------------------------------

  function keepInside(e, pad) {
    if (e.x < BORDER + pad) e.x = BORDER + pad;
    if (e.x > W - BORDER - pad) e.x = W - BORDER - pad;
    if (e.y < BORDER + pad) e.y = BORDER + pad;
    if (e.y > H - BORDER - pad) e.y = H - BORDER - pad;
  }

  function circleRectHit(e, b) {
    var cx = Math.max(b.x, Math.min(e.x, b.x + b.w));
    var cy = Math.max(b.y, Math.min(e.y, b.y + b.h));
    return Math.hypot(e.x - cx, e.y - cy) < e.r;
  }

  // Push a circle out of both wall blocks; returns true when it touched one.
  function collideWalls(e) {
    var touched = false;
    for (var i = 0; i < BLOCKS.length; i++) {
      var b = BLOCKS[i];
      if (!circleRectHit(e, b)) continue;
      touched = true;
      var cx = Math.max(b.x, Math.min(e.x, b.x + b.w));
      var cy = Math.max(b.y, Math.min(e.y, b.y + b.h));
      var dx = e.x - cx;
      var dy = e.y - cy;
      var d = Math.hypot(dx, dy);
      if (d === 0) { e.y = b.y - e.r - 0.5; continue; }
      e.x = cx + (dx / d) * (e.r + 0.5);
      e.y = cy + (dy / d) * (e.r + 0.5);
    }
    return touched;
  }

  function pointInBlock(x, y, pad) {
    for (var i = 0; i < BLOCKS.length; i++) {
      var b = BLOCKS[i];
      if (x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad) return true;
    }
    return false;
  }

  // ---- combat -----------------------------------------------------------

  function spawnBullet(x, y, angle) {
    G.bullets.push({ x: x, y: y, vx: Math.cos(angle) * BULLET_SPEED, vy: Math.sin(angle) * BULLET_SPEED, r: 4, life: 1.5 });
    NV.progression.state().shotsFired += 1;
  }

  function spawnEnemyBullet(x, y, angle, speed) {
    G.ebullets.push({ x: x, y: y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r: 5, life: 4, nearMissed: false });
  }

  function nearestEnemy(x, y) {
    var best = null;
    var bestD = Infinity;
    for (var i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i];
      var d = Math.hypot(e.x - x, e.y - y);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  function fireControl(dt) {
    var p = G.player;
    p.fireCd -= dt;
    if (!NV.input.firing() || p.fireCd > 0 || !p.alive) return;
    var angle;
    if (NV.input.keys.Space || !NV.input.mouse.inside) {
      var target = nearestEnemy(p.x, p.y);
      if (!target) return; // auto-aim holds fire with nothing to shoot at
      angle = Math.atan2(target.y - p.y, target.x - p.x);
    } else {
      angle = Math.atan2(NV.input.mouse.y - p.y, NV.input.mouse.x - p.x);
    }
    p.fireCd = FIRE_INTERVAL;
    p.angle = angle;
    spawnBullet(p.x + Math.cos(angle) * (p.r + 6), p.y + Math.sin(angle) * (p.r + 6), angle);
    NV.audio.shoot();
  }

  function collectOrb(orb) {
    var P = NV.progression.state();
    var points = NV.progression.addScore(10);
    NV.progression.onOrb();
    NV.feel.onPickup(orb.x, orb.y);
    NV.feel.floater(orb.x, orb.y - 14, '+' + points, '#ffe74c', 0.8);
    NV.audio.blip(P.mult);
  }

  function applyPowerup(pu) {
    if (pu.type === 'shield') { G.fx.shield = true; G.fx.shieldT = 10; }
    else if (pu.type === 'slowmo') { G.fx.slowmoT = 8; }
    else if (pu.type === 'magnet') { G.fx.magnetT = 8; }
    NV.feel.floater(pu.x, pu.y - 16, NV.pickups.LABELS[pu.type], '#ffffff', 1.0);
    NV.feel.burst(pu.x, pu.y, '#ffffff', 10, 150, 0.4);
    NV.audio.power();
  }

  function dropRoll(e) {
    var roll = G.rng();
    if (roll < 0.12) {
      G.powerups.push(NV.pickups.makePowerup(e.x, e.y));
    } else if (e.kind === 'sweeper' && roll < 0.72) {
      G.orbs.push(NV.pickups.makeOrb(e.x, e.y, G.rng));
    }
  }

  function killEnemy(e, scored) {
    e.dead = true;
    var P = NV.progression.state();
    if (e.kind === 'warden') {
      if (scored) {
        var pts = NV.progression.addScore(e.value);
        NV.feel.floater(e.x, e.y, '+' + pts, '#c77dff', 1.5);
      }
      P.kills += 1;
      NV.feel.onBossKill(e.x, e.y);
      NV.audio.bossZap();
      for (var i = 0; i < 5; i++) G.orbs.push(NV.pickups.makeOrb(e.x, e.y, G.rng));
      G.powerups.push(NV.pickups.makePowerup(e.x, e.y));
      return;
    }
    if (scored) {
      var points = NV.progression.addScore(e.value);
      NV.feel.floater(e.x, e.y - 10, '+' + points, '#7df3ff', 0.9);
      dropRoll(e);
    }
    P.kills += 1;
    NV.feel.onKill(e.x, e.y);
    NV.audio.zap();
  }

  function damagePlayer() {
    var p = G.player;
    if (!p.alive || p.invuln > 0 || G.over) return;
    if (G.autopilot) {
      // The attract-mode pilot never dies: a hit costs the combo only.
      NV.progression.onHitTaken();
      p.invuln = 1.2;
      NV.feel.onShieldBlock();
      return;
    }
    if (G.fx.shield) {
      G.fx.shield = false;
      G.fx.shieldT = 0;
      p.invuln = 1;
      NV.feel.onShieldBlock();
      NV.feel.floater(p.x, p.y - 24, 'SHIELD DOWN', '#4ce0ff', 1.0);
      NV.audio.shieldDown();
      return;
    }
    var P = NV.progression.state();
    P.lives -= 1;
    NV.progression.onHitTaken();
    NV.feel.onPlayerHit();
    NV.feel.burst(p.x, p.y, '#00e5ff', 18, 240, 0.6);
    NV.audio.thud();
    if (P.lives <= 0) {
      p.alive = false;
      G.deathT = 0.9;
      NV.feel.burst(p.x, p.y, '#ffffff', 30, 300, 0.9);
    } else {
      p.invuln = 2;
    }
  }

  function nearMissCheck(x, y, r, holder) {
    var p = G.player;
    if (!p.alive || holder.nearMissed) return;
    var d = Math.hypot(x - p.x, y - p.y);
    if (d < p.r + r + NEAR_MISS_DIST && d > p.r + r + 2) {
      holder.nearMissed = true;
      var points = NV.progression.addScore(NEAR_MISS_VALUE);
      NV.feel.floater(p.x, p.y - 26, 'NEAR MISS +' + points, '#ff7ad9', 1.0);
    }
  }

  // ---- per-frame update ---------------------------------------------------

  function updatePlayer(dt) {
    var p = G.player;
    if (!p.alive) return;
    if (p.invuln > 0) p.invuln -= dt;
    var ax = 0;
    var ay = 0;
    if (G.autopilot) {
      var steer = autopilotSteer();
      ax = steer.x;
      ay = steer.y;
      // The pilot fires at the nearest drone on its own cadence.
      p.fireCd -= dt;
      if (p.fireCd <= 0) {
        var t = nearestEnemy(p.x, p.y);
        if (t && Math.hypot(t.x - p.x, t.y - p.y) < 560) {
          p.fireCd = FIRE_INTERVAL;
          p.angle = Math.atan2(t.y - p.y, t.x - p.x);
          spawnBullet(p.x, p.y, p.angle);
        }
      }
    } else {
      var axis = NV.input.axis();
      ax = axis.x;
      ay = axis.y;
      if (ax !== 0 || ay !== 0) {
        var len = Math.hypot(ax, ay);
        ax /= len; ay /= len;
      }
      if (NV.input.mouse.inside && !NV.input.keys.Space) {
        p.angle = Math.atan2(NV.input.mouse.y - p.y, NV.input.mouse.x - p.x);
      } else if (ax !== 0 || ay !== 0) {
        p.angle = Math.atan2(ay, ax);
      }
      fireControl(dt);
    }
    p.vx += ax * 1500 * dt;
    p.vy += ay * 1500 * dt;
    var damp = Math.exp(-3.2 * dt);
    p.vx *= damp;
    p.vy *= damp;
    var sp = Math.hypot(p.vx, p.vy);
    if (sp > PLAYER_SPEED) {
      p.vx = (p.vx / sp) * PLAYER_SPEED;
      p.vy = (p.vy / sp) * PLAYER_SPEED;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    // The border and the wall blocks are hazards: touching one is a hit.
    var hitWall = false;
    if (p.x < BORDER + p.r) { p.x = BORDER + p.r; hitWall = true; }
    if (p.x > W - BORDER - p.r) { p.x = W - BORDER - p.r; hitWall = true; }
    if (p.y < BORDER + p.r) { p.y = BORDER + p.r; hitWall = true; }
    if (p.y > H - BORDER - p.r) { p.y = H - BORDER - p.r; hitWall = true; }
    if (collideWalls(p)) hitWall = true;
    if (hitWall) damagePlayer();
  }

  function autopilotSteer() {
    var p = G.player;
    var tx = 0;
    var ty = 0;
    var target = null;
    var bestD = Infinity;
    var i, d;
    for (i = 0; i < G.orbs.length; i++) {
      d = Math.hypot(G.orbs[i].x - p.x, G.orbs[i].y - p.y);
      if (d < bestD) { bestD = d; target = G.orbs[i]; }
    }
    if (target) { tx = target.x - p.x; ty = target.y - p.y; }
    for (i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i];
      d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < 130) { tx += (p.x - e.x) * 2.2; ty += (p.y - e.y) * 2.2; }
    }
    if (p.x < 170) tx += 260;
    if (p.x > W - 170) tx -= 260;
    if (p.y < 170) ty += 260;
    if (p.y > H - 170) ty -= 260;
    for (i = 0; i < BLOCKS.length; i++) {
      var b = BLOCKS[i];
      var cx = Math.max(b.x, Math.min(p.x, b.x + b.w));
      var cy = Math.max(b.y, Math.min(p.y, b.y + b.h));
      if (Math.hypot(p.x - cx, p.y - cy) < 110) { tx += (p.x - cx) * 3; ty += (p.y - cy) * 3; }
    }
    var l = Math.hypot(tx, ty);
    if (l < 1) return { x: 0, y: 0 };
    return { x: tx / l, y: ty / l };
  }

  function updateBullets(dt) {
    var i, b, e;
    for (i = G.bullets.length - 1; i >= 0; i--) {
      b = G.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      var spent = b.life <= 0 || b.x < BORDER || b.x > W - BORDER || b.y < BORDER || b.y > H - BORDER || pointInBlock(b.x, b.y, 0);
      if (!spent) {
        for (var j = 0; j < G.enemies.length; j++) {
          e = G.enemies[j];
          if (!e.dead && Math.hypot(e.x - b.x, e.y - b.y) < e.r + b.r) {
            NV.progression.state().shotsHit += 1;
            e.hp -= 1;
            NV.feel.burst(b.x, b.y, '#ffffff', 3, 90, 0.25);
            if (e.hp <= 0) killEnemy(e, true);
            spent = true;
            break;
          }
        }
      }
      if (spent) G.bullets.splice(i, 1);
    }
    for (i = G.ebullets.length - 1; i >= 0; i--) {
      b = G.ebullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      var gone = b.life <= 0 || b.x < BORDER || b.x > W - BORDER || b.y < BORDER || b.y > H - BORDER || pointInBlock(b.x, b.y, 0);
      if (!gone && G.player.alive) {
        nearMissCheck(b.x, b.y, b.r, b);
        if (Math.hypot(b.x - G.player.x, b.y - G.player.y) < G.player.r + b.r) {
          damagePlayer();
          gone = true;
        }
      }
      if (gone) G.ebullets.splice(i, 1);
    }
  }

  function updateEnemies(dt) {
    for (var i = G.enemies.length - 1; i >= 0; i--) {
      var e = G.enemies[i];
      if (e.dead) { G.enemies.splice(i, 1); continue; }
      NV.enemies.update(G, e, dt);
      if (G.player.alive) {
        nearMissCheck(e.x, e.y, e.r, e);
        if (Math.hypot(e.x - G.player.x, e.y - G.player.y) < e.r + G.player.r) {
          damagePlayer();
          if (e.kind === 'sweeper') killEnemy(e, false);
          else { // knock the heavier kinds back so contact does not stick
            var a = Math.atan2(e.y - G.player.y, e.x - G.player.x);
            e.x += Math.cos(a) * 30;
            e.y += Math.sin(a) * 30;
          }
        }
      }
    }
  }

  function update(dt) {
    if (!G || G.frozen) return;
    G.time += dt;
    NV.progression.state().time = G.time;
    if (G.fx.shieldT > 0) { G.fx.shieldT -= dt; if (G.fx.shieldT <= 0) G.fx.shield = false; }
    if (G.fx.slowmoT > 0) G.fx.slowmoT -= dt;
    if (G.fx.magnetT > 0) G.fx.magnetT -= dt;

    if (G.phase === 'banner') {
      G.bannerT -= dt;
      if (G.bannerT <= 0) G.phase = 'active';
    }
    updatePlayer(dt);
    updateBullets(dt);
    updateEnemies(dt);
    NV.pickups.updateSupply(G, dt);
    NV.pickups.update(G, dt);

    if (!G.player.alive) {
      G.deathT -= dt;
      if (G.deathT <= 0) G.over = true;
    } else if (G.phase === 'active' && G.enemies.length === 0 && !G.over) {
      var bonus = NV.progression.addScore(100 * G.wave);
      NV.feel.floater(G.player.x, G.player.y - 34, 'WAVE CLEAR +' + bonus, '#7df3ff', 1.4);
      NV.audio.chime();
      startWave(G.wave + 1);
    }
  }

  function warden() {
    for (var i = 0; i < G.enemies.length; i++) {
      if (G.enemies[i].kind === 'warden') return G.enemies[i];
    }
    return null;
  }

  NV.sim = {
    W: W, H: H, BORDER: BORDER, BLOCKS: BLOCKS,
    newGame: newGame,
    beginRun: beginRun,
    state: state,
    startWave: startWave,
    update: update,
    spawnEnemyBullet: spawnEnemyBullet,
    collectOrb: collectOrb,
    applyPowerup: applyPowerup,
    killEnemy: killEnemy,
    damagePlayer: damagePlayer,
    keepInside: keepInside,
    collideWalls: collideWalls,
    pointInBlock: pointInBlock,
    randomFieldPoint: randomFieldPoint,
    spawnPoint: spawnPoint,
    nearestEnemy: nearestEnemy,
    warden: warden,
    mulberry32: mulberry32,
  };
})();
