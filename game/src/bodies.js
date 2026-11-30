// Body factories and the starter scene: a raised platform with balls
// and a slide down to a pyramid of crates, and a six-storey tower with
// a ball and a crate on top — a construction worth knocking down.
// Pieces are stacked with exact contact (a floor's pitch is beam height
// plus plank thickness) so the scene settles and sleeps standing.
'use strict';

const PALETTE = ['#c96f4a', '#e8a33d', '#7fb069', '#5b8e7d', '#bc4749', '#4a6fa5', '#8d6e63'];

function ball(x, y, r, color) {
  return makeBody('circle', x, y, { r, color: color || '#bc4749', density: 1.1, rest: 0.32, friction: 0.4 });
}
function crate(x, y, size, color) {
  return makeBody('box', x, y, { w: size, h: size, color: color || '#e8a33d', density: 0.9, friction: 0.7 });
}
function plank(x, y, len, a, color) {
  return makeBody('box', x, y, { w: len, h: 14, a: a || 0, color: color || '#b08968', density: 0.8, friction: 0.9 });
}
function beam(x, y, color) {
  return makeBody('box', x, y, { w: 22, h: 96, color: color || '#7fb069', density: 0.85, friction: 0.9 });
}
function boulder(x, y) {
  return makeBody('circle', x, y, { r: 26, color: '#5d6d66', density: 2.6, rest: 0.08, friction: 0.6 });
}

function buildStarterScene(world) {
  world.clear();
  const H = world.height, ground = H - 28;

  // Raised platform on the left: two beam legs, a flat plank deck,
  // three balls resting on it, and a slide plank down to the right.
  world.add(beam(110, ground - 48, '#8d6e63'));
  world.add(beam(320, ground - 48, '#8d6e63'));
  world.add(plank(215, ground - 102, 300, 0, '#b08968'));
  world.add(ball(150, ground - 126, 17, '#4a6fa5'));
  world.add(ball(205, ground - 126, 17, '#e8a33d'));
  world.add(ball(260, ground - 126, 17, '#7fb069'));
  world.add(plank(415, ground - 55, 190, 0.5, '#b08968'));

  // Pyramid of crates in the middle.
  const px = 610, s = 44;
  for (let row = 0; row < 4; row++) {
    const n = 4 - row;
    for (let i = 0; i < n; i++) {
      world.add(crate(px + (i - (n - 1) / 2) * (s + 2), ground - s / 2 - row * (s + 2),
        s, PALETTE[(row + i) % PALETTE.length]));
    }
  }
  world.add(ball(px, ground - 4 * (s + 2) - 16, 16, '#bc4749'));

  // Tower on the right: beam pairs with plank floors, six storeys.
  // The floor pitch is 108 — beam (96) + plank (14) minus a deliberate
  // 1px overlap at each interface, so resting contacts stay engaged
  // instead of flickering on exact-touch boundaries.
  const tx = 950;
  for (let floor = 0; floor < 6; floor++) {
    const yBase = ground - floor * 108;
    world.add(beam(tx - 62, yBase - 48));
    world.add(beam(tx + 62, yBase - 48));
    world.add(plank(tx, yBase - 102, 190, 0, '#b08968'));
  }
  const topSurface = ground - 5 * 108 - 108;
  world.add(crate(tx - 52, topSurface - 18, 36, '#4a6fa5'));
  world.add(ball(tx + 38, topSurface - 18, 18, '#e8a33d'));
}
