// Tumbleworks physics: a small original 2D rigid-body engine.
// Circles and rectangles, gravity, SAT collision, stacking, friction,
// restitution, sleeping bodies and distance joints (chains). Fixed
// timestep, deterministic for a given seed and input script.

export const GRAVITY = 1400; // px / s^2, workshop scale

let nextId = 1;

export function makeBody(opts) {
  const b = {
    id: nextId++,
    kind: opts.kind, // 'circle' | 'rect'
    x: opts.x,
    y: opts.y,
    vx: opts.vx || 0,
    vy: opts.vy || 0,
    angle: opts.angle || 0,
    av: opts.av || 0,
    r: opts.r || 0, // circle radius
    w: opts.w || 0, // rect width
    h: opts.h || 0, // rect height
    mass: opts.mass ?? 1,
    restitution: opts.restitution ?? 0.15,
    friction: opts.friction ?? 0.5,
    color: opts.color || '#c96f3f',
    label: opts.label || '',
    fixed: !!opts.fixed,
    sleep: 0, // frames of near-stillness
    asleep: false,
    dead: false,
    born: opts.born || 0,
  };
  b.invMass = b.fixed ? 0 : 1 / b.mass;
  if (b.kind === 'circle') {
    b.inertia = 0.5 * b.mass * b.r * b.r;
  } else {
    b.inertia = (b.mass * (b.w * b.w + b.h * b.h)) / 12;
  }
  b.invInertia = b.fixed || b.inertia === 0 ? 0 : 1 / b.inertia;
  return b;
}

export function resetBodyIds() {
  nextId = 1;
}

export function bodyVerts(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  const hw = b.w / 2;
  const hh = b.h / 2;
  const pts = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ];
  return pts.map(([px, py]) => ({
    x: b.x + px * c - py * s,
    y: b.y + px * s + py * c,
  }));
}

function projectVerts(verts, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const v of verts) {
    const d = v.x * ax + v.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return [min, max];
}

function projectCircle(b, ax, ay) {
  const d = b.x * ax + b.y * ay;
  return [d - b.r, d + b.r];
}

// SAT test between two rects. Returns {nx, ny, depth} or null.
function satRectRect(a, b) {
  const va = bodyVerts(a);
  const vb = bodyVerts(b);
  const axes = [];
  for (const [v1, v2] of [[va[0], va[1]], [va[1], va[2]], [vb[0], vb[1]], [vb[1], vb[2]]]) {
    const ex = v2.x - v1.x;
    const ey = v2.y - v1.y;
    const len = Math.hypot(ex, ey) || 1;
    axes.push([-ey / len, ex / len]);
  }
  let bestDepth = Infinity;
  let bestAxis = null;
  for (const [ax, ay] of axes) {
    const [minA, maxA] = projectVerts(va, ax, ay);
    const [minB, maxB] = projectVerts(vb, ax, ay);
    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap <= 0) return null;
    if (overlap < bestDepth) {
      bestDepth = overlap;
      bestAxis = [ax, ay];
    }
  }
  let [nx, ny] = bestAxis;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx * nx + dy * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  return { nx, ny, depth: bestDepth };
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = a.r + b.r;
  if (dist >= minDist || dist === 0) return null;
  return { nx: dx / dist, ny: dy / dist, depth: minDist - dist };
}

function collideCircleRect(circle, rect) {
  const c = Math.cos(-rect.angle);
  const s = Math.sin(-rect.angle);
  const lx = (circle.x - rect.x) * c - (circle.y - rect.y) * s;
  const ly = (circle.x - rect.x) * s + (circle.y - rect.y) * c;
  const hw = rect.w / 2;
  const hh = rect.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cy = Math.max(-hh, Math.min(hh, ly));
  const dx = lx - cx;
  const dy = ly - cy;
  const distSq = dx * dx + dy * dy;
  if (distSq >= circle.r * circle.r) return null;
  let nx;
  let ny;
  let depth;
  if (distSq > 0.0001) {
    const dist = Math.sqrt(distSq);
    nx = dx / dist;
    ny = dy / dist;
    depth = circle.r - dist;
  } else {
    // Circle centre inside the rect: push out along the smallest penetration axis.
    const px = hw - Math.abs(lx);
    const py = hh - Math.abs(ly);
    if (px < py) {
      nx = lx >= 0 ? 1 : -1;
      ny = 0;
      depth = px + circle.r;
    } else {
      nx = 0;
      ny = ly >= 0 ? 1 : -1;
      depth = py + circle.r;
    }
  }
  const wc = Math.cos(rect.angle);
  const ws = Math.sin(rect.angle);
  const wnx = nx * wc - ny * ws;
  const wny = nx * ws + ny * wc;
  return { nx: wnx, ny: wny, depth };
}

export function collide(a, b) {
  if (a.kind === 'circle' && b.kind === 'circle') return collideCircleCircle(a, b);
  if (a.kind === 'rect' && b.kind === 'rect') return satRectRect(a, b);
  if (a.kind === 'circle' && b.kind === 'rect') {
    const hit = collideCircleRect(a, b);
    if (!hit) return null;
    return { nx: -hit.nx, ny: -hit.ny, depth: hit.depth };
  }
  const hit = collideCircleRect(b, a);
  if (!hit) return null;
  return hit;
}

function applyImpulse(a, b, hit, restitution) {
  const rx = b.x - a.x;
  const ry = b.y - a.y;
  // Contact point approximated at the midpoint of the overlap.
  const px = a.x + hit.nx * (hit.depth / 2);
  const py = a.y + hit.ny * (hit.depth / 2);
  const raX = px - a.x;
  const raY = py - a.y;
  const rbX = px - b.x;
  const rbY = py - b.y;
  const vaX = a.vx - a.av * raY;
  const vaY = a.vy + a.av * raX;
  const vbX = b.vx - b.av * rbY;
  const vbY = b.vy + b.av * rbX;
  const rvX = vbX - vaX;
  const rvY = vbY - vaY;
  const velAlong = rvX * hit.nx + rvY * hit.ny;
  if (velAlong > 0) return 0;
  const raCross = raX * hit.ny - raY * hit.nx;
  const rbCross = rbX * hit.ny - rbY * hit.nx;
  const massSum =
    a.invMass + b.invMass + raCross * raCross * a.invInertia + rbCross * rbCross * b.invInertia;
  if (massSum === 0) return 0;
  const e = Math.min(a.restitution, b.restitution) * restitution;
  const j = (-(1 + e) * velAlong) / massSum;
  const ix = j * hit.nx;
  const iy = j * hit.ny;
  a.vx -= ix * a.invMass;
  a.vy -= iy * a.invMass;
  a.av -= a.invInertia * (raX * iy - raY * ix);
  b.vx += ix * b.invMass;
  b.vy += iy * b.invMass;
  b.av += b.invInertia * (rbX * iy - rbY * ix);

  // Friction impulse along the tangent.
  const tx = -hit.ny;
  const ty = hit.nx;
  const vt = rvX * tx + rvY * ty;
  const mu = Math.sqrt(a.friction * b.friction);
  const jt = Math.max(-mu * j, Math.min(mu * j, -vt / massSum));
  a.vx -= jt * tx * a.invMass;
  a.vy -= jt * ty * a.invMass;
  a.av -= a.invInertia * (raX * (jt * ty) - raY * (jt * tx));
  b.vx += jt * tx * b.invMass;
  b.vy += jt * ty * b.invMass;
  b.av += b.invInertia * (rbX * (jt * ty) - rbY * (jt * tx));
  return Math.abs(j);
}

export class World {
  constructor(width, height, groundY) {
    this.width = width;
    this.height = height;
    this.groundY = groundY;
    this.bodies = [];
    this.joints = []; // {a, b, rest, strength}
    this.gravity = GRAVITY;
    this.wind = 0;
    this.time = 0;
    this.stepCount = 0;
    this.impacts = []; // {x, y, mag} for sound + particles this step
    this.onImpact = null;
  }

  add(body) {
    this.bodies.push(body);
    return body;
  }

  remove(body) {
    body.dead = true;
    this.bodies = this.bodies.filter((b) => b !== body);
    this.joints = this.joints.filter((j) => j.a !== body && j.b !== body);
  }

  clearDynamic() {
    this.bodies = this.bodies.filter((b) => b.fixed);
    this.joints = [];
  }

  addJoint(a, b) {
    const rest = Math.hypot(b.x - a.x, b.y - a.y);
    const joint = { a, b, rest, strength: 0.6 };
    this.joints.push(joint);
    return joint;
  }

  explode(x, y, radius, power) {
    for (const b of this.bodies) {
      if (b.fixed) continue;
      const dx = b.x - x;
      const dy = b.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < radius) {
        const fall = 1 - d / radius;
        b.vx += (dx / d) * power * fall;
        b.vy += (dy / d) * power * fall - power * fall * 0.4;
        b.av += (Math.random() - 0.5) * 8;
        b.asleep = false;
        b.sleep = 0;
      }
    }
    this.impacts.push({ x, y, mag: power, boom: true });
  }

  step(dt) {
    this.time += dt;
    this.stepCount++;
    this.impacts = [];
    const bodies = this.bodies;
    for (const b of bodies) {
      if (b.fixed || b.asleep) continue;
      b.vy += this.gravity * dt;
      b.vx += this.wind * dt;
      // Gentle air drag so chaos settles.
      b.vx *= 0.999;
      b.av *= 0.995;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.av * dt;
    }

    // Distance joints (chains): a few relaxation passes.
    for (let iter = 0; iter < 3; iter++) {
      for (const j of this.joints) {
        const a = j.a;
        const b = j.b;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        const diff = (d - j.rest) / d;
        const wa = a.invMass / (a.invMass + b.invMass || 1);
        const wb = b.invMass / (a.invMass + b.invMass || 1);
        const k = j.strength;
        a.x += dx * diff * k * wa;
        a.y += dy * diff * k * wa;
        b.x -= dx * diff * k * wb;
        b.y -= dy * diff * k * wb;
      }
    }

    // Collisions, two solver passes for stable stacking.
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < bodies.length; i++) {
        const a = bodies[i];
        for (let k = i + 1; k < bodies.length; k++) {
          const b = bodies[k];
          if (a.fixed && b.fixed) continue;
          if (a.asleep && b.asleep) continue;
          // Cheap broad-phase.
          const ra = a.kind === 'circle' ? a.r : Math.hypot(a.w, a.h) / 2;
          const rb = b.kind === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2;
          if (Math.abs(a.x - b.x) > ra + rb || Math.abs(a.y - b.y) > ra + rb) continue;
          const hit = collide(a, b);
          if (!hit) continue;
          const totalInv = a.invMass + b.invMass;
          if (totalInv > 0) {
            const corr = (hit.depth / totalInv) * 0.8;
            a.x -= hit.nx * corr * a.invMass;
            a.y -= hit.ny * corr * a.invMass;
            b.x += hit.nx * corr * b.invMass;
            b.y += hit.ny * corr * b.invMass;
          }
          const mag = applyImpulse(a, b, hit, 1);
          if (mag > 60 && pass === 0) {
            this.impacts.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, mag });
          }
          a.asleep = false;
          b.asleep = false;
          a.sleep = 0;
          b.sleep = 0;
        }
      }
    }

    // Ground and walls.
    for (const b of bodies) {
      if (b.fixed) continue;
      const r = b.kind === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2;
      const floor = b.kind === 'circle' ? this.groundY - b.r : this.groundY;
      const bottom = b.kind === 'circle' ? b.y + b.r : this.lowestPoint(b);
      if (bottom > this.groundY) {
        const push = this.groundY - bottom;
        b.y += push;
        if (b.vy > 0) {
          if (b.vy > 120) this.impacts.push({ x: b.x, y: this.groundY, mag: b.vy * b.mass });
          b.vy = -b.vy * b.restitution;
          if (Math.abs(b.vy) < 30) b.vy = 0;
          b.vx *= 1 - b.friction * 0.3;
          b.av *= 0.7;
        }
      }
      if (b.x < r) {
        b.x = r;
        if (b.vx < 0) b.vx = -b.vx * b.restitution;
      }
      if (b.x > this.width - r) {
        b.x = this.width - r;
        if (b.vx > 0) b.vx = -b.vx * b.restitution;
      }
      if (b.y < -200) {
        b.y = -200;
        if (b.vy < 0) b.vy = 0;
      }
      void floor;
    }

    // Sleeping: still bodies rest so towers stay put.
    for (const b of bodies) {
      if (b.fixed || b.asleep) continue;
      const speed = Math.hypot(b.vx, b.vy) + Math.abs(b.av) * 20;
      if (speed < 12) {
        b.sleep++;
        if (b.sleep > 45) {
          b.asleep = true;
          b.vx = 0;
          b.vy = 0;
          b.av = 0;
        }
      } else {
        b.sleep = 0;
      }
    }
  }

  lowestPoint(b) {
    if (b.kind === 'circle') return b.y + b.r;
    let max = -Infinity;
    for (const v of bodyVerts(b)) if (v.y > max) max = v.y;
    return max;
  }

  highestDynamicY() {
    let top = Infinity;
    for (const b of this.bodies) {
      if (b.fixed) continue;
      const t = b.kind === 'circle' ? b.y - b.r : Math.min(...bodyVerts(b).map((v) => v.y));
      if (t < top) top = t;
    }
    return top;
  }
}
