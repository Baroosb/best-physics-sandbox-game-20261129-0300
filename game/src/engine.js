// Crumbleworks physics: a small 2D rigid-body engine written for this
// game. Bodies are circles and boxes with mass, inertia, friction and
// restitution; collisions are found with SAT for boxes and closest-point
// tests for circles, and resolved with sequential impulses over several
// substeps, so towers stack, lean and collapse the way players expect.
'use strict';

let NEXT_ID = 1;

function makeBody(kind, x, y, opts) {
  const o = opts || {};
  const density = o.density || 1;
  const b = {
    id: NEXT_ID++,
    kind,
    x, y,
    vx: o.vx || 0, vy: o.vy || 0,
    a: o.a || 0, va: o.va || 0,
    r: o.r || 0, w: o.w || 0, h: o.h || 0,
    friction: o.friction !== undefined ? o.friction : 0.55,
    rest: o.rest !== undefined ? o.rest : 0.12,
    color: o.color || '#c96f4a',
    label: o.label || '',
    isStatic: !!o.static,
    sleepy: 0,
    asleep: false,
  };
  let mass;
  if (kind === 'circle') mass = density * Math.PI * b.r * b.r / 100;
  else mass = density * b.w * b.h / 100;
  b.invMass = b.isStatic ? 0 : 1 / mass;
  let inertia;
  if (kind === 'circle') inertia = 0.5 * mass * b.r * b.r;
  else inertia = mass * (b.w * b.w + b.h * b.h) / 12;
  b.invInertia = b.isStatic ? 0 : 1 / inertia;
  return b;
}

function corners(b) {
  const c = Math.cos(b.a), s = Math.sin(b.a);
  const hw = b.w / 2, hh = b.h / 2;
  const pts = [];
  for (const [lx, ly] of [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]]) {
    pts.push([b.x + lx * c - ly * s, b.y + lx * s + ly * c]);
  }
  return pts;
}

function pointInBox(px, py, b) {
  const c = Math.cos(-b.a), s = Math.sin(-b.a);
  const dx = px - b.x, dy = py - b.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  return Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2;
}

// Collision detectors return {nx, ny, pen, px, py} (normal from A to B,
// contact point) or null.
function collideCircleCircle(A, B) {
  const dx = B.x - A.x, dy = B.y - A.y;
  const rr = A.r + B.r, d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr || d2 === 0) return null;
  const d = Math.sqrt(d2);
  return { nx: dx / d, ny: dy / d, pen: rr - d, px: A.x + dx * (A.r / rr), py: A.y + dy * (A.r / rr) };
}

function collideCircleBox(C, B, flip) {
  const cos = Math.cos(-B.a), sin = Math.sin(-B.a);
  const dx = C.x - B.x, dy = C.y - B.y;
  let lx = dx * cos - dy * sin, ly = dx * sin + dy * cos;
  const hw = B.w / 2, hh = B.h / 2;
  const qx = Math.max(-hw, Math.min(hw, lx)), qy = Math.max(-hh, Math.min(hh, ly));
  let nx, ny, pen, px, py;
  if (qx === lx && qy === ly) {
    // Circle centre inside the box: push out along the smallest exit.
    const ex = hw - Math.abs(lx), ey = hh - Math.abs(ly);
    let lnx = 0, lny = 0;
    if (ex < ey) { lnx = lx >= 0 ? 1 : -1; pen = ex + C.r; }
    else { lny = ly >= 0 ? 1 : -1; pen = ey + C.r; }
    const c2 = Math.cos(B.a), s2 = Math.sin(B.a);
    nx = lnx * c2 - lny * s2; ny = lnx * s2 + lny * c2;
    px = C.x; py = C.y;
  } else {
    const ddx = lx - qx, ddy = ly - qy;
    const d2 = ddx * ddx + ddy * ddy;
    if (d2 >= C.r * C.r) return null;
    const d = Math.sqrt(d2) || 0.0001;
    const c2 = Math.cos(B.a), s2 = Math.sin(B.a);
    nx = (ddx / d) * c2 - (ddy / d) * s2; ny = (ddx / d) * s2 + (ddy / d) * c2;
    pen = C.r - d;
    px = B.x + qx * c2 - qy * s2; py = B.y + qx * s2 + qy * c2;
  }
  // Normal computed from box toward circle; orient from A to B.
  if (!flip) return { nx: -nx, ny: -ny, pen, px, py };
  return { nx, ny, pen, px, py };
}

function collideBoxBox(A, B) {
  const axes = [];
  for (const b of [A, B]) {
    const c = Math.cos(b.a), s = Math.sin(b.a);
    axes.push([c, s], [-s, c]);
  }
  const ca = corners(A), cb = corners(B);
  let best = null;
  for (const [ax, ay] of axes) {
    let mnA = 1e18, mxA = -1e18, mnB = 1e18, mxB = -1e18;
    for (const [px, py] of ca) { const d = px * ax + py * ay; if (d < mnA) mnA = d; if (d > mxA) mxA = d; }
    for (const [px, py] of cb) { const d = px * ax + py * ay; if (d < mnB) mnB = d; if (d > mxB) mxB = d; }
    const overlap = Math.min(mxA, mxB) - Math.max(mnA, mnB);
    if (overlap <= 0) return null;
    if (!best || overlap < best.pen) {
      let nx = ax, ny = ay;
      const mid = (B.x - A.x) * ax + (B.y - A.y) * ay;
      if (mid < 0) { nx = -ax; ny = -ay; }
      best = { nx, ny, pen: overlap, px: 0, py: 0 };
    }
  }
  // Contact points: vertices of either box inside the other (up to 2).
  const pts = [];
  for (const [px, py] of cb) if (pointInBox(px, py, A)) pts.push([px, py]);
  for (const [px, py] of ca) if (pointInBox(px, py, B)) pts.push([px, py]);
  if (pts.length === 0) {
    best.px = (A.x + B.x) / 2; best.py = (A.y + B.y) / 2;
  } else if (pts.length === 1) {
    best.px = pts[0][0]; best.py = pts[0][1];
  } else {
    best.px = (pts[0][0] + pts[1][0]) / 2; best.py = (pts[0][1] + pts[1][1]) / 2;
    best.px2 = pts[1][0]; best.py2 = pts[1][1]; best.two = true;
  }
  return best;
}

function collide(A, B) {
  if (A.kind === 'circle' && B.kind === 'circle') return collideCircleCircle(A, B);
  if (A.kind === 'circle' && B.kind === 'box') return collideCircleBox(A, B, false);
  if (A.kind === 'box' && B.kind === 'circle') return collideCircleBox(B, A, true);
  return collideBoxBox(A, B);
}

function applyImpulse(A, B, hit, px, py) {
  const rax = px - A.x, ray = py - A.y;
  const rbx = px - B.x, rby = py - B.y;
  const vax = A.vx - A.va * ray, vay = A.vy + A.va * rax;
  const vbx = B.vx - B.va * rby, vby = B.vy + B.va * rbx;
  const rvx = vbx - vax, rvy = vby - vay;
  const raCn = rax * hit.ny - ray * hit.nx, rbCn = rbx * hit.ny - rby * hit.nx;
  const massN = A.invMass + B.invMass +
    raCn * raCn * A.invInertia + rbCn * rbCn * B.invInertia;
  if (massN === 0) return;
  const vn = rvx * hit.nx + rvy * hit.ny;
  const rest = Math.max(A.rest, B.rest);
  const bias = vn < -60 ? -rest * vn : 0;
  let jn = -(vn - bias) / massN;
  if (jn < 0) jn = 0;
  A.vx -= jn * hit.nx * A.invMass; A.vy -= jn * hit.ny * A.invMass;
  A.va -= A.invInertia * (rax * (jn * hit.ny) - ray * (jn * hit.nx));
  B.vx += jn * hit.nx * B.invMass; B.vy += jn * hit.ny * B.invMass;
  B.va += B.invInertia * (rbx * (jn * hit.ny) - rby * (jn * hit.nx));
  // Friction along the tangent.
  const tx = -hit.ny, ty = hit.nx;
  const vax2 = A.vx - A.va * ray, vay2 = A.vy + A.va * rax;
  const vbx2 = B.vx - B.va * rby, vby2 = B.vy + B.va * rbx;
  const vt = (vbx2 - vax2) * tx + (vby2 - vay2) * ty;
  const raCt = rax * ty - ray * tx, rbCt = rbx * ty - rby * tx;
  const massT = A.invMass + B.invMass +
    raCt * raCt * A.invInertia + rbCt * rbCt * B.invInertia;
  if (massT === 0) return;
  let jt = -vt / massT;
  const mu = Math.sqrt(A.friction * B.friction);
  const maxF = mu * jn;
  jt = Math.max(-maxF, Math.min(maxF, jt));
  A.vx -= jt * tx * A.invMass; A.vy -= jt * ty * A.invMass;
  A.va -= A.invInertia * (rax * (jt * ty) - ray * (jt * tx));
  B.vx += jt * tx * B.invMass; B.vy += jt * ty * B.invMass;
  B.va += B.invInertia * (rbx * (jt * ty) - rby * (jt * tx));
}

function separate(A, B, hit) {
  const total = A.invMass + B.invMass;
  if (total === 0) return;
  const corr = Math.max(hit.pen - 0.5, 0) * 0.7 / total;
  A.x -= hit.nx * corr * A.invMass; A.y -= hit.ny * corr * A.invMass;
  B.x += hit.nx * corr * B.invMass; B.y += hit.ny * corr * B.invMass;
}

class World {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.gravity = 1500;
    this.bodies = [];
    this.statics = [
      makeBody('box', width / 2, height - 14, { w: width * 2, h: 28, static: true, color: '#8a6d4f', friction: 0.9 }),
      makeBody('box', -14, height / 2, { w: 28, h: height * 2, static: true, color: '#00000000' }),
      makeBody('box', width + 14, height / 2, { w: 28, h: height * 2, static: true, color: '#00000000' }),
    ];
  }
  add(b) { this.bodies.push(b); return b; }
  remove(b) { this.bodies = this.bodies.filter((x) => x !== b); }
  clear() { this.bodies = []; }
  all() { return this.statics.concat(this.bodies); }

  step(dt) {
    const SUB = 4, ITER = 6;
    const h = dt / SUB;
    for (let s = 0; s < SUB; s++) {
      for (const b of this.bodies) {
        if (b.asleep) continue;
        b.vy += this.gravity * h;
        b.vx *= 0.999; b.vy *= 0.999; b.va *= 0.995;
        b.x += b.vx * h; b.y += b.vy * h; b.a += b.va * h;
      }
      const all = this.all();
      for (let it = 0; it < ITER; it++) {
        for (let i = 0; i < all.length; i++) {
          for (let j = i + 1; j < all.length; j++) {
            const A = all[i], B = all[j];
            if (A.invMass + B.invMass === 0) continue;
            if (A.asleep && B.asleep) continue;
            const hit = collide(A, B);
            if (!hit) continue;
            if (A.asleep && !B.asleep) A.asleep = false;
            if (B.asleep && !A.asleep) B.asleep = false;
            applyImpulse(A, B, hit, hit.px, hit.py);
            if (hit.two) applyImpulse(A, B, hit, hit.px2, hit.py2);
            if (it === ITER - 1) separate(A, B, hit);
          }
        }
      }
      // Sleep: bodies that barely move for a while freeze, so stacks settle.
      for (const b of this.bodies) {
        const sp = Math.abs(b.vx) + Math.abs(b.vy) + Math.abs(b.va) * 30;
        if (sp < 13) {
          b.sleepy += h;
          if (b.sleepy > 0.35) { b.asleep = true; b.vx = 0; b.vy = 0; b.va = 0; }
        } else b.sleepy = 0;
      }
    }
  }

  wakeAll() { for (const b of this.bodies) { b.asleep = false; b.sleepy = 0; } }

  explode(x, y, radius, power) {
    for (const b of this.bodies) {
      const dx = b.x - x, dy = b.y - y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > radius || d === 0) continue;
      const f = power * (1 - d / radius);
      b.asleep = false; b.sleepy = 0;
      b.vx += (dx / d) * f * 60 * b.invMass * 0.14;
      b.vy += (dy / d) * f * 60 * b.invMass * 0.14 - f * 2.2;
      b.va += (Math.random() - 0.5) * f * 0.02;
    }
  }
}
