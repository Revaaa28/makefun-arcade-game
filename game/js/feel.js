// feel.js — the feel director: hitstop, screen shake, particle bursts,
// floating score text and the damage flash. The sim reports events; this
// module turns them into moment-to-moment feedback and owns their update.
(function () {
  'use strict';
  var NV = (window.NV = window.NV || {});

  var F = {
    hitstop: 0,      // seconds of frozen sim time remaining
    shake: 0,        // current shake magnitude in px, decays
    flash: 0,        // damage flash alpha 0..1, decays
    particles: [],
    floaters: [],
  };

  function reset() {
    F.hitstop = 0;
    F.shake = 0;
    F.flash = 0;
    F.particles.length = 0;
    F.floaters.length = 0;
  }

  function burst(x, y, color, count, speed, life) {
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2;
      var v = speed * (0.3 + Math.random() * 0.7);
      F.particles.push({
        x: x, y: y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: life * (0.6 + Math.random() * 0.4), maxLife: life,
        color: color, size: 2 + Math.random() * 3,
      });
    }
  }

  function floater(x, y, text, color, life) {
    F.floaters.push({ x: x, y: y, text: text, color: color, life: life || 1.1, maxLife: life || 1.1 });
  }

  function update(dt) {
    if (F.hitstop > 0) F.hitstop -= dt;
    F.shake = Math.max(0, F.shake - dt * 46);
    F.flash = Math.max(0, F.flash - dt * 2.6);
    for (var i = F.particles.length - 1; i >= 0; i--) {
      var p = F.particles[i];
      p.life -= dt;
      if (p.life <= 0) { F.particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
    }
    for (var j = F.floaters.length - 1; j >= 0; j--) {
      var f = F.floaters[j];
      f.life -= dt;
      if (f.life <= 0) { F.floaters.splice(j, 1); continue; }
      f.y -= 34 * dt;
    }
  }

  function shakeOffset() {
    if (F.shake <= 0) return { x: 0, y: 0 };
    return {
      x: (Math.random() * 2 - 1) * F.shake,
      y: (Math.random() * 2 - 1) * F.shake,
    };
  }

  NV.feel = {
    state: F,
    reset: reset,
    update: update,
    burst: burst,
    floater: floater,
    shakeOffset: shakeOffset,
    onPickup: function (x, y) { burst(x, y, '#ffe74c', 8, 130, 0.4); },
    onKill: function (x, y) {
      F.hitstop = Math.max(F.hitstop, 0.04);
      F.shake = Math.max(F.shake, 4);
      burst(x, y, '#ff2d95', 14, 220, 0.5);
    },
    onBossKill: function (x, y) {
      F.hitstop = Math.max(F.hitstop, 0.09);
      F.shake = Math.max(F.shake, 11);
      burst(x, y, '#c77dff', 46, 320, 0.9);
      burst(x, y, '#ffffff', 20, 200, 0.6);
    },
    onPlayerHit: function () {
      F.hitstop = Math.max(F.hitstop, 0.12);
      F.shake = Math.max(F.shake, 14);
      F.flash = 0.55;
    },
    onShieldBlock: function () {
      F.shake = Math.max(F.shake, 6);
      F.flash = Math.max(F.flash, 0.25);
    },
  };
})();
