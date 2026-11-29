// Scripted autopilot for deterministic screenshots. Each ?shot= scene
// drives the REAL game (same spawn code, same physics, fixed seed) for a
// fixed number of fixed steps, then sets window.__shotReady so the
// screenshot tool can capture a byte-identical frame every run.

import { buildStarterScene, scatterBalls, spawnPart, spawnWreckingBall } from './world.js';
import { makeBody } from './physics.js';
import { mulberry32 } from './random.js';

// The starter scene drops two balls onto the tower; for the posed shots
// the balls are removed so the tower stands until the wrecking ball or the
// bomb does its work.
function removeBalls(world) {
  for (const b of [...world.bodies]) {
    if (!b.fixed && b.label === 'ball') world.remove(b);
  }
}

// A precise pyramid tower: identical 44px crates on a 46px grid, so the
// stack settles instead of shoving itself apart.
function buildPyramidTower(world, cx, withPlank = true) {
  const gy = world.groundY;
  const rows = [3, 2, 3, 2, 1];
  const colors = ['#b07a3f', '#a06a35', '#c08a4b'];
  rows.forEach((n, row) => {
    const y = gy - 22 - row * 44;
    for (let i = 0; i < n; i++) {
      world.add(makeBody({
        kind: 'rect',
        x: cx + (i - (n - 1) / 2) * 46,
        y,
        w: 44,
        h: 44,
        mass: 1.4,
        restitution: 0.1,
        friction: 0.7,
        color: colors[(row + i) % 3],
        label: 'crate',
      }));
    }
  });
  if (withPlank) {
    world.add(makeBody({ kind: 'rect', x: cx, y: gy - 22 - 5 * 44 - 7, w: 150, h: 14, mass: 1.6, restitution: 0.08, friction: 0.6, color: '#b07a3f', label: 'plank' }));
  }
}

const STEPS = {
  start: 150, // tower settled, balls resting on the plank
  play: 96, // balls and planks still flying after a bomb
  collapse: 108, // wrecking ball mid-swing through the tower
  build: 130, // a tall tower built, plank bridge, chain hanging
};

export function shotSteps(shot) {
  return STEPS[shot] || STEPS.play;
}

// Runs the autopilot for one fixed step. Returns true when the scene is done.
export function autopilotStep(game, step) {
  const shot = game.shot;
  const rand = game.shotRand;
  if (step === 0) {
    game.world.clearDynamic();
    if (shot === 'start') {
      // A clean standing pyramid, clear of the title panel on the right.
      buildPyramidTower(game.world, 1010, false);
      spawnPart(game.world, 'ball', 300, 120, rand);
      spawnPart(game.world, 'wheel', 240, 380, rand);
      game.setPhase('title');
    } else if (shot === 'play') {
      buildStarterScene(game.world, rand);
      scatterBalls(game.world, rand);
      game.setPhase('play');
    } else if (shot === 'collapse') {
      buildStarterScene(game.world, rand);
      removeBalls(game.world);
      game.setPhase('test');
      spawnWreckingBall(game.world, rand);
      game.testTimer = 6;
    } else if (shot === 'build') {
      buildPyramidTower(game.world, 620);
      spawnPart(game.world, 'plank', 480, game.world.groundY - 100, rand);
      // A chain hanging from a bolt under the beam.
      const anchor = makeBody({ kind: 'circle', x: 880, y: 100, r: 5, fixed: true, color: '#3a3f4a', label: 'bolt' });
      game.world.add(anchor);
      const first = spawnPart(game.world, 'chain', 880, 116, rand);
      if (first) game.world.addJoint(anchor, first);
      spawnPart(game.world, 'ball', 300, 120, rand);
      spawnPart(game.world, 'ball', 940, 90, rand);
      spawnPart(game.world, 'wheel', 240, 380, rand);
      game.setPhase('build');
    }
    game.paused = false;
  }
  if (shot === 'play' && step === 30) {
    // Let the scene settle, then blast it mid-flight for the action shot.
    game.explodeAt(640, 280, 240, 650);
  }
  if (shot === 'play' && step === 40) {
    spawnPart(game.world, 'ball', 420, 90, rand);
    spawnPart(game.world, 'ball', 840, 70, rand);
  }
  if (shot === 'collapse' && step === 30) {
    game.explodeAt(560, 300, 180, 420);
  }
  return step >= shotSteps(shot);
}

export function makeShotRand(seed) {
  return mulberry32(seed);
}
