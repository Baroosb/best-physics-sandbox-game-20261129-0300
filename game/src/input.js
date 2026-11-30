// Mouse and keyboard input. Tools: grab (drag any body with a spring),
// spawn ball / crate / plank / boulder at the click, cannon (drag to aim,
// release to fire), bomb (radial blast) and eraser. Keys 1-7 pick tools,
// Space pauses, R rebuilds the starter scene, C clears.
'use strict';

const TOOLS = ['grab', 'ball', 'crate', 'plank', 'boulder', 'cannon', 'bomb', 'erase'];

class Input {
  constructor(canvas, world, fx) {
    this.canvas = canvas;
    this.world = world;
    this.fx = fx;
    this.tool = 'grab';
    this.mouse = { x: 0, y: 0, down: false };
    this.grabbed = null;
    this.aim = null; // cannon drag start
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    canvas.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('keydown', (e) => this.key(e));
  }

  pos(e) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (this.canvas.width / r.width),
      y: (e.clientY - r.top) * (this.canvas.height / r.height),
    };
  }

  topAt(x, y) {
    const bodies = this.world.bodies;
    for (let i = bodies.length - 1; i >= 0; i--) {
      const b = bodies[i];
      if (b.kind === 'circle') {
        const dx = x - b.x, dy = y - b.y;
        if (dx * dx + dy * dy <= b.r * b.r) return b;
      } else if (pointInBox(x, y, b)) return b;
    }
    return null;
  }

  down(e) {
    const p = this.pos(e);
    this.mouse.x = p.x; this.mouse.y = p.y; this.mouse.down = true;
    const w = this.world;
    if (this.tool === 'grab') {
      this.grabbed = this.topAt(p.x, p.y);
      if (this.grabbed) { this.grabbed.asleep = false; this.grabbed.sleepy = 0; }
    } else if (this.tool === 'ball') {
      w.add(ball(p.x, p.y, 18));
    } else if (this.tool === 'crate') {
      w.add(crate(p.x, p.y, 44, PALETTE[Math.floor(Math.random() * PALETTE.length)]));
    } else if (this.tool === 'plank') {
      w.add(plank(p.x, p.y, 150, 0));
    } else if (this.tool === 'boulder') {
      w.add(boulder(p.x, p.y));
    } else if (this.tool === 'cannon') {
      this.aim = p;
    } else if (this.tool === 'bomb') {
      w.explode(p.x, p.y, 190, 26);
      this.fx.push({ x: p.x, y: p.y, r: 90, life: 0.45, max: 0.45, color: '#f4a259' });
    } else if (this.tool === 'erase') {
      const b = this.topAt(p.x, p.y);
      if (b) w.remove(b);
    }
  }

  move(e) {
    const p = this.pos(e);
    this.mouse.x = p.x; this.mouse.y = p.y;
  }

  up(e) {
    this.mouse.down = false;
    if (this.tool === 'cannon' && this.aim) {
      const p = this.pos(e);
      const dx = this.aim.x - p.x, dy = this.aim.y - p.y;
      const b = boulder(this.aim.x, this.aim.y);
      b.vx = dx * 3.4; b.vy = dy * 3.4;
      this.world.add(b);
      this.fx.push({ x: this.aim.x, y: this.aim.y, r: 40, life: 0.3, max: 0.3, color: '#d9d9d9' });
      this.aim = null;
    }
    this.grabbed = null;
  }

  // Called every physics frame: the grab spring pulls the held body
  // toward the pointer, hard enough to lift crates but soft enough to
  // swing them.
  applyGrab() {
    const b = this.grabbed;
    if (!b) return;
    const k = 26, damp = 6;
    b.vx += ((this.mouse.x - b.x) * k - b.vx * damp) * 0.016;
    b.vy += ((this.mouse.y - b.y) * k - b.vy * damp) * 0.016;
    b.asleep = false; b.sleepy = 0;
  }

  key(e) {
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= TOOLS.length) this.setTool(TOOLS[n - 1]);
    else if (e.key === ' ') { e.preventDefault(); this.onPause && this.onPause(); }
    else if (e.key === 'r' || e.key === 'R') this.onReset && this.onReset();
    else if (e.key === 'c' || e.key === 'C') this.onClear && this.onClear();
  }

  setTool(name) {
    this.tool = name;
    document.querySelectorAll('[data-tool]').forEach((el) => {
      el.classList.toggle('here', el.dataset.tool === name);
    });
  }
}
