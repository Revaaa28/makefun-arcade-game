// input.js — keyboard and mouse state. Movement and firing are polled every
// frame from `keys`/`mouse`; one-shot keys (pause, mute, confirm) are queued
// in `pressed` and drained by main once per frame.
(function () {
  'use strict';
  var NV = (window.NV = window.NV || {});
  var keys = {};
  var pressed = {};
  var mouse = { x: 640, y: 400, down: false, inside: false };

  var GAME_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];

  function attach(canvas) {
    window.addEventListener('keydown', function (ev) {
      if (GAME_KEYS.indexOf(ev.code) !== -1) ev.preventDefault();
      if (!ev.repeat) pressed[ev.code] = true;
      keys[ev.code] = true;
      NV.audio.unlock();
    });
    window.addEventListener('keyup', function (ev) {
      keys[ev.code] = false;
    });
    window.addEventListener('blur', function () {
      keys = {};
      mouse.down = false;
    });
    canvas.addEventListener('mousemove', function (ev) {
      var rect = canvas.getBoundingClientRect();
      mouse.x = (ev.clientX - rect.left) * (canvas.width / rect.width);
      mouse.y = (ev.clientY - rect.top) * (canvas.height / rect.height);
      mouse.inside = true;
    });
    canvas.addEventListener('mousedown', function (ev) {
      if (ev.button === 0) {
        mouse.down = true;
        NV.audio.unlock();
      }
    });
    window.addEventListener('mouseup', function (ev) {
      if (ev.button === 0) mouse.down = false;
    });
    canvas.addEventListener('mouseleave', function () {
      mouse.inside = false;
    });
  }

  function axis() {
    var x = 0;
    var y = 0;
    if (keys.KeyA || keys.ArrowLeft) x -= 1;
    if (keys.KeyD || keys.ArrowRight) x += 1;
    if (keys.KeyW || keys.ArrowUp) y -= 1;
    if (keys.KeyS || keys.ArrowDown) y += 1;
    return { x: x, y: y };
  }

  NV.input = {
    attach: attach,
    keys: keys,
    mouse: mouse,
    axis: axis,
    firing: function () { return mouse.down || !!keys.Space; },
    // Returns true once per physical press of the given code.
    takePressed: function (code) {
      var was = !!pressed[code];
      pressed[code] = false;
      return was;
    },
    clearPressed: function () { pressed = {}; },
  };
})();
