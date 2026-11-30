// Canvas rendering: soft sky, a ground strip, and every body drawn with
// a flat fill, a darker edge and a little detail — plank grain, crate
// cross-braces, a highlight on each ball — so a still frame already
// reads as a built place, not a debug view.
'use strict';

function drawWorld(ctx, world, fx) {
  const W = world.width, H = world.height;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#fdf8ec');
  sky.addColorStop(0.75, '#f7ecd2');
  sky.addColorStop(1, '#efdcae');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // distant hills
  ctx.fillStyle = '#e7d8b4';
  ctx.beginPath();
  ctx.moveTo(0, H - 120);
  ctx.quadraticCurveTo(W * 0.25, H - 210, W * 0.5, H - 130);
  ctx.quadraticCurveTo(W * 0.75, H - 60, W, H - 150);
  ctx.lineTo(W, H); ctx.lineTo(0, H);
  ctx.fill();

  // ground
  ctx.fillStyle = '#8a6d4f';
  ctx.fillRect(0, H - 28, W, 28);
  ctx.fillStyle = '#77593c';
  for (let x = 8; x < W; x += 46) ctx.fillRect(x, H - 16, 22, 4);

  for (const b of world.bodies) drawBody(ctx, b);

  // transient effects (bomb flashes, cannon puffs)
  for (const f of fx) {
    ctx.globalAlpha = Math.max(0, f.life / f.max);
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r * (1.6 - f.life / f.max), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawBody(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.a);
  ctx.fillStyle = b.color;
  ctx.strokeStyle = 'rgba(46,32,18,0.45)';
  ctx.lineWidth = 2;
  if (b.kind === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(-b.r * 0.35, -b.r * 0.35, b.r * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(46,32,18,0.25)';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(b.r * 0.85, 0);
    ctx.stroke();
  } else {
    const hw = b.w / 2, hh = b.h / 2;
    ctx.beginPath();
    ctx.rect(-hw, -hh, b.w, b.h);
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(46,32,18,0.22)';
    ctx.lineWidth = 1.5;
    if (b.h <= 18 && b.w > 60) {
      // plank grain
      ctx.beginPath();
      ctx.moveTo(-hw + 8, -2); ctx.lineTo(hw - 8, -2);
      ctx.moveTo(-hw + 8, 3); ctx.lineTo(hw - 14, 3);
      ctx.stroke();
    } else if (Math.abs(b.w - b.h) < 4) {
      // crate cross-brace
      ctx.beginPath();
      ctx.moveTo(-hw + 4, -hh + 4); ctx.lineTo(hw - 4, hh - 4);
      ctx.moveTo(hw - 4, -hh + 4); ctx.lineTo(-hw + 4, hh - 4);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(0, -hh + 4); ctx.lineTo(0, hh - 4);
      ctx.stroke();
    }
  }
  ctx.restore();
}
