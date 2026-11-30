// Crumbleworks boot: world, starter scene, the fixed-step loop, the
// toolbar wiring, the Demolish shot (a boulder fired at the tower from
// the left at a computed arc) and the HUD counters — bodies in the
// world, and how many of the starter pieces have toppled.
'use strict';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const world = new World(canvas.width, canvas.height);
const fx = [];
buildStarterScene(world);
const starterIds = new Set(world.bodies.map((b) => b.id));
const starterPose = new Map(world.bodies.map((b) => [b.id, { x: b.x, y: b.y, a: b.a }]));

const input = new Input(canvas, world, fx);
let paused = false;

document.querySelectorAll('[data-tool]').forEach((el) => {
  el.addEventListener('click', () => input.setTool(el.dataset.tool));
});
const pauseBtn = document.getElementById('btn-pause');
function setPaused(p) {
  paused = p;
  pauseBtn.textContent = paused ? 'Play' : 'Pause';
}
pauseBtn.addEventListener('click', () => setPaused(!paused));
input.onPause = () => setPaused(!paused);
input.onReset = () => reset();
input.onClear = () => { world.clear(); world.wakeAll(); };
document.getElementById('btn-reset').addEventListener('click', () => reset());
document.getElementById('btn-clear').addEventListener('click', () => { world.clear(); });
document.getElementById('btn-demolish').addEventListener('click', demolish);

const gravityInput = document.getElementById('gravity');
gravityInput.addEventListener('input', () => {
  world.gravity = Number(gravityInput.value);
  document.getElementById('gravity-val').textContent = gravityInput.value;
  world.wakeAll();
});

function reset() {
  buildStarterScene(world);
  starterIds.clear(); starterPose.clear();
  for (const b of world.bodies) {
    starterIds.add(b.id);
    starterPose.set(b.id, { x: b.x, y: b.y, a: b.a });
  }
}

function demolish() {
  // Fire a boulder from the left edge at the tower's third floor.
  const shot = boulder(60, world.height - 330);
  shot.vx = 880; shot.vy = -260;
  world.add(shot);
  world.wakeAll();
  fx.push({ x: 60, y: world.height - 330, r: 46, life: 0.3, max: 0.3, color: '#d9d9d9' });
}

const bodiesEl = document.getElementById('hud-bodies');
const toppledEl = document.getElementById('hud-toppled');
const stateEl = document.getElementById('hud-state');
let frames = 0;
function updateHud() {
  bodiesEl.textContent = world.bodies.length;
  let toppled = 0;
  for (const b of world.bodies) {
    const p = starterPose.get(b.id);
    if (!p) continue;
    const moved = Math.hypot(b.x - p.x, b.y - p.y);
    if (moved > 46 || Math.abs(b.a - p.a) > 0.5) toppled++;
  }
  toppledEl.textContent = toppled;
  stateEl.textContent = toppled === 0 ? 'Standing' : toppled < 8 ? 'Wobbling' : 'Demolished';
  stateEl.style.color = toppled === 0 ? '#386641' : toppled < 8 ? '#9a6a14' : '#bc4749';
}

let last = performance.now();
let acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.05) dt = 0.05;
  if (!paused) {
    acc += dt;
    while (acc > 1 / 120) {
      input.applyGrab();
      world.step(1 / 120);
      acc -= 1 / 120;
    }
  }
  for (let i = fx.length - 1; i >= 0; i--) {
    fx[i].life -= dt;
    if (fx[i].life <= 0) fx.splice(i, 1);
  }
  // cannon aim line
  drawWorld(ctx, world, fx);
  if (input.aim) {
    ctx.strokeStyle = 'rgba(188,71,73,0.75)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(input.aim.x, input.aim.y);
    ctx.lineTo(input.mouse.x, input.mouse.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (frames++ % 12 === 0) updateHud();
}
requestAnimationFrame(frame);
updateHud();
