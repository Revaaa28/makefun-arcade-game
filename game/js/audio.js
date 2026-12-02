// audio.js — every sound is synthesized with WebAudio; there are no audio
// files. The context is created lazily on the first user gesture, and every
// cue is a short oscillator or noise burst through one master gain.
(function () {
  'use strict';
  var NV = (window.NV = window.NV || {});
  var ctx = null;
  var master = null;
  var muted = NV.save.getMuted();

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.42;
      master.connect(ctx.destination);
      return true;
    } catch (err) {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (muted || !ensureContext()) return;
    var t0 = ctx.currentTime + (delay || 0);
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noiseBurst(dur, vol) {
    if (muted || !ensureContext()) return;
    var t0 = ctx.currentTime;
    var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource();
    src.buffer = buffer;
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  NV.audio = {
    unlock: ensureContext,
    isMuted: function () { return muted; },
    toggleMute: function () {
      muted = !muted;
      NV.save.setMuted(muted);
      if (master) master.gain.value = muted ? 0 : 0.42;
      return muted;
    },
    // Pickup blip: the pitch climbs with the combo multiplier.
    blip: function (mult) { tone(420 + 70 * mult, 0.09, 'square', 0.16, 660 + 90 * mult); },
    power: function () { tone(520, 0.16, 'triangle', 0.22, 1180); },
    shoot: function () { tone(880, 0.05, 'sawtooth', 0.05, 320); },
    zap: function () { tone(340, 0.12, 'sawtooth', 0.14, 60); noiseBurst(0.08, 0.10); },
    bossZap: function () { tone(220, 0.3, 'sawtooth', 0.22, 40); noiseBurst(0.28, 0.2); },
    thud: function () { tone(120, 0.22, 'sine', 0.34, 38); noiseBurst(0.16, 0.22); },
    shieldDown: function () { tone(700, 0.14, 'triangle', 0.2, 210); },
    chime: function () {
      tone(523, 0.12, 'triangle', 0.2);
      tone(659, 0.12, 'triangle', 0.2, null, 0.09);
      tone(784, 0.2, 'triangle', 0.22, null, 0.18);
    },
    alarm: function () {
      tone(392, 0.16, 'square', 0.2);
      tone(392, 0.16, 'square', 0.2, null, 0.22);
      tone(311, 0.3, 'square', 0.2, null, 0.44);
    },
    descent: function () {
      tone(392, 0.7, 'triangle', 0.24, 98);
      tone(196, 0.9, 'sine', 0.2, 49, 0.25);
    },
  };
})();
