// render.js — canvas drawing: the neon vault, every entity, particles and
// floating text. Purely a view of sim state; nothing here changes the game.
(function () {
  'use strict';
  var NV = (window.NV = window.NV || {});
  var W = 1280;
  var H = 800;

  function neon(ctx, color, blur) {
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
  }

  function drawBackground(ctx, G) {
    var grad = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 760);
    grad.addColorStop(0, '#0a1230');
    grad.addColorStop(1, '#04060e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // Grid
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.07)';
    ctx.lineWidth = 1;
    ctx.shadowBlur = 0;
    ctx.beginPath();
    for (var x = 40; x < W; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (var y = 40; y < H; y += 40) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();
    if (G.fx.slowmoT > 0) {
      ctx.fillStyle = 'rgba(70, 120, 255, 0.07)';
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawWalls(ctx) {
    var B = NV.sim.BORDER;
    ctx.save();
    neon(ctx, '#00e5ff', 16);
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 3;
    ctx.strokeRect(B, B, W - 2 * B, H - 2 * B);
    ctx.restore();
    for (var i = 0; i < NV.sim.BLOCKS.length; i++) {
      var b = NV.sim.BLOCKS[i];
      ctx.save();
      ctx.fillStyle = 'rgba(255, 45, 149, 0.13)';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      neon(ctx, '#ff2d95', 12);
      ctx.strokeStyle = '#ff2d95';
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 45, 149, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (var y = b.y + 12; y < b.y + b.h; y += 16) {
        ctx.moveTo(b.x + 4, y);
        ctx.lineTo(b.x + b.w - 4, y);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawOrb(ctx, o, t) {
    var pulse = 1 + Math.sin(o.phase) * 0.18;
    ctx.save();
    neon(ctx, '#ffe74c', 18);
    ctx.fillStyle = '#ffe74c';
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.r * pulse * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 231, 76, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.r * pulse, 0, Math.PI * 2);
    ctx.stroke();
    // A slow dashed orbit ring: reads as energy in motion, even in a still.
    ctx.strokeStyle = 'rgba(255, 231, 76, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 6]);
    ctx.lineDashOffset = -o.phase * 9;
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.r * 1.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  var PU_STYLE = {
    shield: { color: '#4ce0ff', glyph: 'S' },
    slowmo: { color: '#ffe74c', glyph: '◷' },
    magnet: { color: '#ff7ad9', glyph: 'M' },
  };

  function drawPowerup(ctx, pu) {
    var st = PU_STYLE[pu.type];
    var bob = Math.sin(pu.phase) * 3;
    ctx.save();
    ctx.translate(pu.x, pu.y + bob);
    neon(ctx, st.color, 14);
    ctx.strokeStyle = st.color;
    ctx.lineWidth = 2;
    ctx.fillStyle = 'rgba(4, 10, 20, 0.85)';
    var r = pu.r;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = st.color;
    ctx.font = '700 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(st.glyph, 0, 1);
    ctx.restore();
  }

  function drawPlayer(ctx, p, t) {
    if (!p.alive) return;
    if (p.invuln > 0 && Math.floor(t * 14) % 2 === 0) return; // invulnerability blink
    ctx.save();
    ctx.translate(p.x, p.y);
    // Shield ring
    if (NV.sim.state().fx.shield) {
      ctx.save();
      neon(ctx, '#4ce0ff', 12);
      ctx.strokeStyle = 'rgba(76, 224, 255, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.r + 9 + Math.sin(t * 5) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.rotate(p.angle);
    // Engine flame
    var flame = 8 + Math.sin(t * 31) * 3;
    ctx.fillStyle = 'rgba(255, 150, 60, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-p.r + 2, -4);
    ctx.lineTo(-p.r - flame, 0);
    ctx.lineTo(-p.r + 2, 4);
    ctx.closePath();
    ctx.fill();
    // Hull
    neon(ctx, '#00e5ff', 16);
    ctx.fillStyle = '#0b2b3d';
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.r + 4, 0);
    ctx.lineTo(-p.r, -p.r + 2);
    ctx.lineTo(-p.r + 5, 0);
    ctx.lineTo(-p.r, p.r - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#7df3ff';
    ctx.beginPath();
    ctx.arc(2, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSweeper(ctx, e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    neon(ctx, '#ff2d95', 13);
    ctx.fillStyle = '#3d0b26';
    ctx.strokeStyle = '#ff2d95';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(e.r + 3, 0);
    ctx.lineTo(-e.r, -e.r + 3);
    ctx.lineTo(-e.r + 4, 0);
    ctx.lineTo(-e.r, e.r - 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawSpinner(ctx, e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    neon(ctx, '#c77dff', 13);
    ctx.strokeStyle = '#c77dff';
    ctx.fillStyle = '#220b3d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -e.r);
    ctx.lineTo(e.r, 0);
    ctx.lineTo(0, e.r);
    ctx.lineTo(-e.r, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e3b8ff';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (e.hp < e.maxHp) drawMiniHp(ctx, e);
  }

  function drawStinger(ctx, e, t) {
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.state === 'telegraph') {
      // The readable warning: a dashed line to the locked dash target.
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 170, 60, ' + (0.35 + 0.3 * Math.sin(t * 26)) + ')';
      ctx.setLineDash([7, 7]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(e.dashX - e.x, e.dashY - e.y);
      ctx.stroke();
      ctx.restore();
    }
    ctx.rotate(e.angle);
    var flash = e.state === 'telegraph' && Math.floor(t * 16) % 2 === 0;
    neon(ctx, '#ff9f43', 13);
    ctx.fillStyle = flash ? '#ffd9a0' : '#3d2408';
    ctx.strokeStyle = '#ff9f43';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(e.r + 6, 0);
    ctx.lineTo(-e.r, -6);
    ctx.lineTo(-e.r + 3, 0);
    ctx.lineTo(-e.r, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawWarden(ctx, e, t) {
    ctx.save();
    ctx.translate(e.x, e.y);
    neon(ctx, '#c77dff', 22);
    ctx.strokeStyle = '#c77dff';
    ctx.fillStyle = '#1d0b33';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (var i = 0; i < 6; i++) {
      var a = (i / 6) * Math.PI * 2 + e.angle * 0.3;
      var px = Math.cos(a) * e.r;
      var py = Math.sin(a) * e.r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.rotate(-e.angle * 0.8);
    ctx.strokeStyle = 'rgba(255, 45, 149, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (var j = 0; j < 6; j++) {
      var a2 = (j / 6) * Math.PI * 2;
      var qx = Math.cos(a2) * e.r * 0.62;
      var qy = Math.sin(a2) * e.r * 0.62;
      if (j === 0) ctx.moveTo(qx, qy); else ctx.lineTo(qx, qy);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ff2d95';
    ctx.beginPath();
    ctx.arc(0, 0, 9 + Math.sin(t * 4) * 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMiniHp(ctx, e) {
    var w = e.r * 2;
    var frac = Math.max(0, e.hp / e.maxHp);
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(e.x - e.r, e.y - e.r - 10, w, 4);
    ctx.fillStyle = '#7df3ff';
    ctx.fillRect(e.x - e.r, e.y - e.r - 10, w * frac, 4);
    ctx.restore();
  }

  function drawBullets(ctx, G) {
    var i, b;
    ctx.save();
    neon(ctx, '#00e5ff', 10);
    ctx.fillStyle = '#bffbff';
    for (i = 0; i < G.bullets.length; i++) {
      b = G.bullets[i];
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.save();
    neon(ctx, '#ff2d95', 10);
    ctx.fillStyle = '#ff5c8a';
    for (i = 0; i < G.ebullets.length; i++) {
      b = G.ebullets[i];
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFeel(ctx, G, t) {
    var F = NV.feel.state;
    var i, p;
    ctx.save();
    for (i = 0; i < F.particles.length; i++) {
      p = F.particles[i];
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.restore();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '700 17px "Segoe UI", sans-serif';
    for (i = 0; i < F.floaters.length; i++) {
      var f = F.floaters[i];
      ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.6);
      ctx.fillStyle = f.color;
      ctx.shadowColor = f.color;
      ctx.shadowBlur = 8;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.restore();
    if (F.flash > 0) {
      ctx.fillStyle = 'rgba(255, 40, 70, ' + (F.flash * 0.5) + ')';
      ctx.fillRect(0, 0, W, H);
    }
  }

  function draw(ctx) {
    var G = NV.sim.state();
    if (!G) return;
    var t = G.time;
    var off = NV.feel.shakeOffset();
    ctx.save();
    ctx.translate(off.x, off.y);
    drawBackground(ctx, G);
    drawWalls(ctx);
    var i;
    for (i = 0; i < G.orbs.length; i++) drawOrb(ctx, G.orbs[i], t);
    for (i = 0; i < G.powerups.length; i++) drawPowerup(ctx, G.powerups[i]);
    for (i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i];
      if (e.kind === 'sweeper') drawSweeper(ctx, e);
      else if (e.kind === 'spinner') drawSpinner(ctx, e);
      else if (e.kind === 'stinger') drawStinger(ctx, e, t);
      else if (e.kind === 'warden') drawWarden(ctx, e, t);
    }
    drawBullets(ctx, G);
    drawPlayer(ctx, G.player, t);
    drawFeel(ctx, G, t);
    ctx.restore();
  }

  NV.render = { draw: draw };
})();
