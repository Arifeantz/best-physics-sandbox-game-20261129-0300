// World setup, part spawning, tools and the collapse challenge for
// Tumbleworks. Everything the player builds is a real physics body.

import { World, makeBody, resetBodyIds } from './physics.js';
import { mulberry32, range } from './random.js';

export const WORLD_W = 1280;
export const WORLD_H = 480;
export const GROUND_Y = 428;

export const WOOD = '#b07a3f';
export const WOOD_DARK = '#8a5c2b';
export const METAL = '#7d8aa0';
export const RED = '#d64545';
export const BLUE = '#3f7fd0';
export const GREEN = '#5da24a';
export const GOLD = '#e8a93c';
export const PLANK_COLORS = ['#b07a3f', '#a06a35', '#c08a4b'];

export const TOOL_DEFS = [
  { id: 'grab', name: 'Grab', key: '1', hint: 'Drag bodies around' },
  { id: 'box', name: 'Crate', key: '2', hint: 'A sturdy wooden crate' },
  { id: 'ball', name: 'Ball', key: '3', hint: 'A bouncy steel ball' },
  { id: 'plank', name: 'Plank', key: '4', hint: 'A long wooden plank' },
  { id: 'wheel', name: 'Wheel', key: '5', hint: 'A rolling wheel' },
  { id: 'chain', name: 'Chain', key: '6', hint: 'A dangling chain of links' },
  { id: 'bomb', name: 'Bomb', key: '7', hint: 'Click to explode' },
  { id: 'delete', name: 'Remove', key: '8', hint: 'Click a part to remove it' },
];

export function makeWorld(rand) {
  resetBodyIds();
  const world = new World(WORLD_W, WORLD_H, GROUND_Y);
  // Fixed scenery: two stone posts and a hanging beam the player can build on.
  const postL = makeBody({ kind: 'rect', x: 90, y: GROUND_Y - 55, w: 26, h: 110, fixed: true, color: '#8d8578', label: 'post' });
  const postR = makeBody({ kind: 'rect', x: 1190, y: GROUND_Y - 55, w: 26, h: 110, fixed: true, color: '#8d8578', label: 'post' });
  const beam = makeBody({ kind: 'rect', x: 640, y: 92, w: 520, h: 16, fixed: true, color: '#6e5a44', label: 'beam' });
  world.add(postL);
  world.add(postR);
  world.add(beam);
  void rand;
  return world;
}

export function spawnPart(world, tool, x, y, rand) {
  const r = rand || Math.random;
  switch (tool) {
    case 'box': {
      const s = 44 + r() * 14;
      return world.add(makeBody({ kind: 'rect', x, y, w: s, h: s, mass: 1.4, restitution: 0.1, friction: 0.7, color: WOOD, label: 'crate' }));
    }
    case 'ball': {
      const rad = 16 + r() * 10;
      return world.add(makeBody({ kind: 'circle', x, y, r: rad, mass: rad / 12, restitution: 0.55, friction: 0.35, color: Math.random() < 0.5 ? RED : BLUE, label: 'ball' }));
    }
    case 'plank': {
      const len = 120 + r() * 60;
      return world.add(makeBody({ kind: 'rect', x, y, w: len, h: 14, mass: len / 90, restitution: 0.08, friction: 0.6, color: PLANK_COLORS[Math.floor(r() * PLANK_COLORS.length)], label: 'plank' }));
    }
    case 'wheel': {
      return world.add(makeBody({ kind: 'circle', x, y, r: 30, mass: 2.2, restitution: 0.25, friction: 0.9, color: '#3a3f4a', label: 'wheel' }));
    }
    case 'chain': {
      let prev = null;
      let first = null;
      const links = 5;
      for (let i = 0; i < links; i++) {
        const link = world.add(makeBody({ kind: 'circle', x: x + (r() - 0.5) * 4, y: y + i * 26, r: 11, mass: 0.5, restitution: 0.1, friction: 0.4, color: GOLD, label: 'link' }));
        if (prev) world.addJoint(prev, link);
        if (!first) first = link;
        prev = link;
      }
      return first;
    }
    default:
      return null;
  }
}

// A ready-made starter scene: a small tower, a bridge plank and some balls.
export function buildStarterScene(world, rand) {
  const r = rand || Math.random;
  const baseY = GROUND_Y;
  for (let row = 0; row < 3; row++) {
    const y = baseY - 22 - row * 44;
    const n = 3 - row;
    for (let i = 0; i < n; i++) {
      world.add(makeBody({ kind: 'rect', x: 560 + (i - (n - 1) / 2) * 48, y, w: 46, h: 44, mass: 1.4, restitution: 0.1, friction: 0.7, color: PLANK_COLORS[(row + i) % 3], label: 'crate' }));
    }
  }
  world.add(makeBody({ kind: 'rect', x: 560, y: baseY - 22 - 3 * 44 - 7, w: 150, h: 14, mass: 1.6, restitution: 0.08, friction: 0.6, color: WOOD, label: 'plank' }));
  world.add(makeBody({ kind: 'circle', x: 500, y: 120, r: 20, mass: 1.6, restitution: 0.55, friction: 0.35, color: RED, label: 'ball' }));
  world.add(makeBody({ kind: 'circle', x: 640, y: 80, r: 24, mass: 2, restitution: 0.55, friction: 0.35, color: BLUE, label: 'ball' }));
  void r;
}

// The collapse challenge: build a tower that reaches the gold line,
// then press TEST. A wrecking ball swings in; what is left standing scores.
export const CHALLENGE = {
  targetY: 150, // gold line height; tower top must cross it
  testSeconds: 6,
  buildSeconds: 90,
};

export function towerHeight(world) {
  const top = world.highestDynamicY();
  if (top === Infinity) return 0;
  return Math.max(0, GROUND_Y - top);
}

export function partsUsed(world) {
  return world.bodies.filter((b) => !b.fixed).length;
}

export function scoreResult(world, peakHeight) {
  const standing = towerHeight(world);
  const parts = partsUsed(world);
  const survived = standing >= CHALLENGE.targetY - GROUND_Y + 0 || standing > 0;
  const heightScore = Math.round(Math.min(100, (standing / (GROUND_Y - CHALLENGE.targetY)) * 100));
  const efficiency = Math.max(0, 40 - parts);
  const total = Math.round(heightScore * 0.7 + efficiency * 0.3 + (standing >= GROUND_Y - CHALLENGE.targetY ? 25 : 0));
  return {
    standing: Math.round(standing),
    peak: Math.round(peakHeight),
    parts,
    heightScore,
    total: Math.min(150, total),
    survived,
    passed: standing >= GROUND_Y - CHALLENGE.targetY,
  };
}

export function spawnWreckingBall(world, rand) {
  const r = rand || Math.random;
  const ball = world.add(makeBody({ kind: 'circle', x: 180, y: 90, r: 34, mass: 9, restitution: 0.2, friction: 0.4, color: '#2e3138', label: 'wrecker' }));
  ball.vx = 420 + r() * 80;
  ball.vy = 60;
  return ball;
}

export function scatterBalls(world, rand) {
  const colors = [RED, BLUE, GREEN, GOLD];
  for (let i = 0; i < 10; i++) {
    const x = range(rand, 300, 980);
    const y = range(rand, 40, 180);
    world.add(makeBody({ kind: 'circle', x, y, r: 14 + rand() * 12, mass: 1.2, restitution: 0.6, friction: 0.3, color: colors[i % colors.length], label: 'ball' }));
  }
  for (let i = 0; i < 6; i++) {
    const x = range(rand, 350, 950);
    const y = range(rand, 60, 200);
    world.add(makeBody({ kind: 'rect', x, y, w: 90 + rand() * 60, h: 14, mass: 1.4, restitution: 0.1, friction: 0.6, color: PLANK_COLORS[i % 3], label: 'plank', angle: range(rand, -0.6, 0.6) }));
  }
}
