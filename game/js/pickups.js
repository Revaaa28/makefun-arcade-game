// pickups.js — energy orbs and power-ups: spawning, drift, magnet pull and
// collection. Orbs are the combo engine; power-ups drop from kills and cycle
// SHIELD -> SLOW-MO -> MAGNET.
(function () {
  'use strict';
  var NV = (window.NV = window.NV || {});
  var ORB_INTERVAL = 1.5; // tuned down from 1.6: the combo chain starved on sparse fields
  var ORB_MAX = 14;
  var ORB_COLLECT_DIST = 26; // beyond the ship's radius: fly-over collection
  var TYPES = ['shield', 'slowmo', 'magnet'];
  var LABELS = { shield: 'SHIELD', slowmo: 'SLOW-MO', magnet: 'MAGNET' };
  var nextType = 0;

  function makeOrb(x, y, rng) {
    var a = rng() * Math.PI * 2;
    var v = 12 + rng() * 22;
    return {
      x: x, y: y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      r: 10, phase: rng() * Math.PI * 2,
    };
  }

  function makePowerup(x, y, forcedType) {
    var type = forcedType || TYPES[nextType % TYPES.length];
    nextType += 1;
    return { x: x, y: y, vx: 0, vy: 0, r: 13, type: type, phase: Math.random() * Math.PI * 2 };
  }

  // Continuous orb supply while a wave is live.
  function updateSupply(G, dt) {
    G.orbTimer -= dt;
    if (G.orbTimer <= 0 && G.orbs.length < ORB_MAX && !G.over) {
      G.orbTimer = ORB_INTERVAL;
      var spot = NV.sim.randomFieldPoint(120);
      G.orbs.push(makeOrb(spot.x, spot.y, G.rng));
    }
  }

  function update(G, dt) {
    var player = G.player;
    var i, o;
    for (i = G.orbs.length - 1; i >= 0; i--) {
      o = G.orbs[i];
      o.phase += dt * 3.2;
      if (G.fx.magnetT > 0 && player.alive) {
        var dx = player.x - o.x;
        var dy = player.y - o.y;
        var d = Math.hypot(dx, dy) || 1;
        var pull = 340 * dt;
        o.vx += (dx / d) * pull * 3.2;
        o.vy += (dy / d) * pull * 3.2;
      }
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.vx *= 0.995;
      o.vy *= 0.995;
      NV.sim.keepInside(o, o.r + 4);
      if (player.alive && Math.hypot(player.x - o.x, player.y - o.y) < player.r + ORB_COLLECT_DIST) {
        G.orbs.splice(i, 1);
        NV.sim.collectOrb(o);
      }
    }
    for (i = G.powerups.length - 1; i >= 0; i--) {
      var pu = G.powerups[i];
      pu.phase += dt * 2.4;
      // Dropped power-ups drift toward the ship slowly, so a drop is earned
      // by flying to it, not by luck of where it fell.
      if (player.alive) {
        var pdx = player.x - pu.x;
        var pdy = player.y - pu.y;
        var pd = Math.hypot(pdx, pdy) || 1;
        pu.x += (pdx / pd) * 26 * dt;
        pu.y += (pdy / pd) * 26 * dt;
      }
      if (player.alive && Math.hypot(player.x - pu.x, player.y - pu.y) < player.r + pu.r + 6) {
        G.powerups.splice(i, 1);
        NV.sim.applyPowerup(pu);
      }
    }
  }

  NV.pickups = {
    makeOrb: makeOrb,
    makePowerup: makePowerup,
    updateSupply: updateSupply,
    update: update,
    LABELS: LABELS,
    ORB_MAX: ORB_MAX,
  };
})();
