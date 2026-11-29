// Tumbleworks — main game controller: loop, input, screens, HUD, toolbar,
// particles, the collapse challenge and the deterministic screenshot mode.

import { World, makeBody } from './physics.js';
import { makeRenderer } from './render.js';
import { SoundBank } from './audio.js';
import {
  CHALLENGE,
  GROUND_Y,
  TOOL_DEFS,
  WORLD_H,
  WORLD_W,
  buildStarterScene,
  makeWorld,
  partsUsed,
  scoreResult,
  spawnPart,
  spawnWreckingBall,
  towerHeight,
} from './world.js';
import { autopilotStep, makeShotRand, shotSteps } from './shots.js';
import { mulberry32 } from './random.js';

const canvas = document.getElementById('game');
const $ = (id) => document.getElementById(id);
const DT = 1 / 60;

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = parseInt(params.get('seed') || '1', 10) || 1;

const sounds = new SoundBank();

const game = {
  world: makeWorld(mulberry32(SEED)),
  particles: [],
  time: 0,
  phase: 'title', // title | build | test | end
  tool: 'grab',
  paused: false,
  gravityOn: true,
  drag: null,
  buildTimer: CHALLENGE.buildSeconds,
  testTimer: CHALLENGE.testSeconds,
  peakHeight: 0,
  score: 0,
  result: null,
  shot: SHOT,
  shotRand: makeShotRand(SEED),
  shotStep: 0,
  shotDone: false,
  muted: false,
  shake: 0,
};

const renderer = makeRenderer(canvas);
canvas.width = WORLD_W;
canvas.height = WORLD_H;

function setPhase(p) {
  game.phase = p;
  document.body.dataset.phase = p;
  $('title-screen').hidden = p !== 'title';
  $('end-screen').hidden = p !== 'end';
  $('hud').hidden = p === 'title';
  $('toolbar').hidden = p === 'title' || p === 'end';
  updateHud();
}

function startGame() {
  sounds.unlock();
  sounds.pop();
  game.world = makeWorld(mulberry32((Date.now() % 100000) + 7));
  game.particles = [];
  game.buildTimer = CHALLENGE.buildSeconds;
  game.testTimer = CHALLENGE.testSeconds;
  game.peakHeight = 0;
  game.score = 0;
  game.result = null;
  game.drag = null;
  buildStarterScene(game.world, Math.random);
  setPhase('build');
}

function restart() {
  startGame();
}

function updateHud() {
  const height = Math.round(towerHeight(game.world));
  game.peakHeight = Math.max(game.peakHeight, height);
  $('hud-height').textContent = `${height} px`;
  $('hud-parts').textContent = String(partsUsed(game.world));
  const t = game.phase === 'test' ? game.testTimer : game.buildTimer;
  $('hud-timer').textContent = `${Math.max(0, Math.ceil(t))}s`;
  $('hud-timer').classList.toggle('urgent', t <= 10 && game.phase !== 'title');
  $('test-btn').textContent = game.phase === 'test' ? 'TESTING…' : '▶ TEST IT!';
  $('test-btn').disabled = game.phase === 'test' || game.phase === 'end';
  $('pause-btn').textContent = game.paused ? '▶ Resume' : '⏸ Pause';
}

function addParticles(x, y, n, color, speed) {
  const rand = game.shot ? game.shotRand : Math.random;
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2;
    const v = (0.3 + rand() * 0.7) * (speed || 160);
    game.particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 40,
      life: 0.5 + rand() * 0.5,
      maxLife: 1,
      size: 2 + rand() * 3.5,
      color: color || '#ffcf7d',
    });
  }
  if (game.particles.length > 400) game.particles.splice(0, game.particles.length - 400);
}

function explodeAt(x, y, radius, power) {
  game.world.explode(x, y, radius, power);
  addParticles(x, y, 42, '#ff9a3d', 320);
  addParticles(x, y, 24, '#5a4a3a', 200);
  game.shake = 10;
  sounds.boom();
}

// The autopilot (shots.js) drives explosions and phase changes through the
// game object.
game.explodeAt = explodeAt;
game.setPhase = setPhase;

function startTest() {
  if (game.phase !== 'build') return;
  sounds.whoosh();
  game.testTimer = CHALLENGE.testSeconds;
  setPhase('test');
  spawnWreckingBall(game.world, Math.random);
  updateHud();
}

function endTest() {
  game.result = scoreResult(game.world, game.peakHeight);
  game.score = game.result.total;
  $('end-score').textContent = `${game.result.total} pts`;
  $('end-detail').textContent = game.result.passed
    ? `Your tower stood ${game.result.standing}px tall — above the target line! Peak height ${game.result.peak}px with ${game.result.parts} parts.`
    : `Your tower stood ${game.result.standing}px tall after the wrecking ball (peak ${game.result.peak}px, ${game.result.parts} parts). Build higher and sturdier, then test again!`;
  $('end-title').textContent = game.result.passed ? '🏆 TOWER STOOD!' : '💥 TOWER FELL!';
  setPhase('end');
  sounds.chime();
  updateHud();
}

function clearWorld() {
  game.world.clearDynamic();
  game.particles = [];
  game.peakHeight = 0;
  sounds.pop();
}

// ---- input ----

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * WORLD_W,
    y: ((e.clientY - rect.top) / rect.height) * WORLD_H,
  };
}

function bodyAt(x, y) {
  let best = null;
  let bestD = Infinity;
  for (const b of game.world.bodies) {
    if (b.fixed) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    const r = b.kind === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2;
    const d = Math.hypot(dx, dy) - r;
    if (d < 8 && d < bestD) {
      best = b;
      bestD = d;
    }
  }
  return best;
}

canvas.addEventListener('pointerdown', (e) => {
  if (game.phase === 'title' || game.phase === 'end') return;
  sounds.unlock();
  const p = canvasPos(e);
  canvas.setPointerCapture(e.pointerId);
  if (game.tool === 'grab') {
    const b = bodyAt(p.x, p.y);
    if (b) {
      game.drag = { body: b, x: p.x, y: p.y };
      b.asleep = false;
      b.sleep = 0;
    }
  } else if (game.tool === 'bomb') {
    explodeAt(p.x, p.y, 260, 900);
  } else if (game.tool === 'delete') {
    const b = bodyAt(p.x, p.y);
    if (b) {
      addParticles(b.x, b.y, 12, '#cccccc', 120);
      game.world.remove(b);
      sounds.pop();
    }
  } else {
    const b = spawnPart(game.world, game.tool, p.x, p.y, Math.random);
    if (b) {
      addParticles(p.x, p.y, 8, '#ffffff', 90);
      sounds.pop();
    }
  }
  updateHud();
});

canvas.addEventListener('pointermove', (e) => {
  const p = canvasPos(e);
  if (game.drag) {
    game.drag.x = p.x;
    game.drag.y = p.y;
  }
});

canvas.addEventListener('pointerup', () => {
  game.drag = null;
});

window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  const def = TOOL_DEFS.find((t) => t.key === e.key);
  if (def) {
    selectTool(def.id);
    return;
  }
  if (e.key === ' ' || e.key === 'p' || e.key === 'P') {
    e.preventDefault();
    togglePause();
  } else if (e.key === 't' || e.key === 'T') {
    startTest();
  } else if (e.key === 'c' || e.key === 'C') {
    clearWorld();
  } else if (e.key === 'r' || e.key === 'R') {
    restart();
  } else if (e.key === 'g' || e.key === 'G') {
    toggleGravity();
  } else if (e.key === 'Enter') {
    if (game.phase === 'title') startGame();
    else if (game.phase === 'end') restart();
  } else if (e.key === 'Escape') {
    if (game.phase !== 'title') setPhase('title');
  }
});

function selectTool(id) {
  game.tool = id;
  document.querySelectorAll('.tool-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tool === id);
  });
  $('tool-hint').textContent = TOOL_DEFS.find((t) => t.id === id).hint;
}

function togglePause() {
  if (game.phase === 'title' || game.phase === 'end') return;
  game.paused = !game.paused;
  updateHud();
}

function toggleGravity() {
  game.gravityOn = !game.gravityOn;
  game.world.gravity = game.gravityOn ? 1400 : 0;
  $('gravity-btn').textContent = game.gravityOn ? '🌍 Gravity: ON' : '🪐 Gravity: OFF';
  sounds.pop();
}

function toggleSound() {
  game.muted = !game.muted;
  sounds.enabled = !game.muted;
  $('sound-btn').textContent = game.muted ? '🔇 Sound: OFF' : '🔊 Sound: ON';
}

// ---- toolbar + buttons ----

const toolbar = $('toolbar');
for (const def of TOOL_DEFS) {
  const btn = document.createElement('button');
  btn.className = 'tool-btn';
  btn.dataset.tool = def.id;
  btn.textContent = `${def.name} [${def.key}]`;
  btn.title = def.hint;
  btn.addEventListener('click', () => {
    sounds.unlock();
    selectTool(def.id);
  });
  toolbar.appendChild(btn);
}
selectTool('grab');

// Gravity slider, built here so the toolbar stays one JS-owned bar.
const sliderWrap = document.createElement('div');
sliderWrap.className = 'slider-wrap';
sliderWrap.innerHTML = '<span id="gravity-label">Gravity 100%</span><input id="gravity-slider" type="range" min="0" max="2" step="0.05" value="1" aria-label="Gravity strength">';
const sep = document.createElement('div');
sep.className = 'sep';
toolbar.appendChild(sep);
toolbar.appendChild(sliderWrap);
$('gravity-slider').addEventListener('input', (e) => {
  const v = parseFloat(e.target.value);
  game.world.gravity = v * 1400;
  game.gravityOn = v > 0.05;
  $('gravity-label').textContent = `Gravity ${Math.round(v * 100)}%`;
});

$('play-btn').addEventListener('click', startGame);
$('test-btn').addEventListener('click', startTest);
$('pause-btn').addEventListener('click', togglePause);
$('clear-btn').addEventListener('click', clearWorld);
$('gravity-btn').addEventListener('click', toggleGravity);
$('sound-btn').addEventListener('click', toggleSound);
$('wind-btn').addEventListener('click', () => {
  game.world.wind = game.world.wind === 0 ? 260 : 0;
  $('wind-btn').textContent = game.world.wind ? '💨 Wind: ON' : '💨 Wind: OFF';
  sounds.whoosh();
});
$('restart-btn').addEventListener('click', restart);
$('again-btn').addEventListener('click', restart);
$('title-howto').addEventListener('click', () => {
  $('howto').hidden = !$('howto').hidden;
});

// ---- simulation loop ----

let last = performance.now();
let acc = 0;

function frame(now) {
  requestAnimationFrame(frame);
  let elapsed = (now - last) / 1000;
  last = now;
  if (elapsed > 0.1) elapsed = 0.1;

  if (game.shot && !game.shotDone) {
    // Deterministic screenshot mode: fixed steps, no wall-clock drift.
    // The autopilot runs first so its step-0 scene setup happens before
    // the first simulation step.
    game.shotDone = autopilotStep(game, game.shotStep);
    game.world.step(DT);
    game.shotStep++;
    if (game.shotDone) {
      window.__shotReady = true;
      document.title = `Tumbleworks — ${game.shot} ready`;
    }
  } else if (!game.paused && game.phase !== 'title' && game.phase !== 'end') {
    acc += elapsed;
    while (acc >= DT) {
      stepGame(DT);
      acc -= DT;
    }
  }

  // Drag spring.
  if (game.drag && game.drag.body && !game.drag.body.dead) {
    const b = game.drag.body;
    const dx = game.drag.x - b.x;
    const dy = game.drag.y - b.y;
    b.vx += dx * 18 * DT * 60 * 0.16;
    b.vy += dy * 18 * DT * 60 * 0.16;
    b.vx *= 0.86;
    b.vy *= 0.86;
  }

  // Particles.
  for (const p of game.particles) {
    p.x += p.vx * DT;
    p.y += p.vy * DT;
    p.vy += 500 * DT;
    p.life -= DT;
  }
  game.particles = game.particles.filter((p) => p.life > 0);

  // Impact sounds + dust.
  for (const hit of game.world.impacts) {
    if (hit.boom) continue;
    if (hit.mag > 250) {
      sounds.thud(hit.mag);
      if (hit.mag > 500) addParticles(hit.x, hit.y, 5, '#c9a06a', 90);
    } else if (hit.mag > 90) {
      sounds.clack(hit.mag);
    }
  }

  game.time += DT;
  if (game.shake > 0) game.shake *= 0.88;
  renderer.render({
    world: game.world,
    particles: game.particles,
    time: game.time,
    drag: game.drag,
    phase: game.phase,
    challengeTargetY: 150,
  });
}

function stepGame(dt) {
  game.world.step(dt);
  if (game.phase === 'build') {
    game.buildTimer -= dt;
    game.peakHeight = Math.max(game.peakHeight, towerHeight(game.world));
    if (game.buildTimer <= 0) {
      game.buildTimer = 0;
      startTest();
    }
  } else if (game.phase === 'test') {
    game.testTimer -= dt;
    game.peakHeight = Math.max(game.peakHeight, towerHeight(game.world));
    if (game.testTimer <= 0) {
      game.testTimer = 0;
      endTest();
    }
  }
  updateHud();
}

// ---- boot ----

if (game.shot) {
  // Screenshot mode: skip the title interaction, run the autopilot.
  document.body.classList.add('shot-mode');
  game.world = makeWorld(game.shotRand);
  if (game.shot === 'start') {
    buildStarterScene(game.world, game.shotRand);
    setPhase('title');
  } else {
    setPhase(game.shot === 'build' ? 'build' : 'play');
    $('hud-timer').textContent = '42s';
  }
  game.paused = false;
} else {
  buildStarterScene(game.world, Math.random);
  setPhase('title');
}

updateHud();
requestAnimationFrame(frame);
