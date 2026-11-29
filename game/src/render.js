// Canvas rendering for Tumbleworks: warm workshop sky, textured ground,
// wooden and metal parts with weight, shadows, particles and impact dust.

import { bodyVerts } from './physics.js';
import { GROUND_Y, WORLD_W, WORLD_H } from './world.js';

export function makeRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let skyGrad = null;
  let groundGrad = null;

  function ensureGradients() {
    if (!skyGrad) {
      skyGrad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      skyGrad.addColorStop(0, '#f7d9a0');
      skyGrad.addColorStop(0.45, '#f2b879');
      skyGrad.addColorStop(0.75, '#e08a5a');
      skyGrad.addColorStop(1, '#c96a4a');
      groundGrad = ctx.createLinearGradient(0, GROUND_Y, 0, WORLD_H);
      groundGrad.addColorStop(0, '#7a5230');
      groundGrad.addColorStop(0.25, '#6b4527');
      groundGrad.addColorStop(1, '#4e3018');
    }
  }

  function drawSky(time) {
    ensureGradients();
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    // Sun with a soft halo.
    const sx = 1060;
    const sy = 86;
    const halo = ctx.createRadialGradient(sx, sy, 10, sx, sy, 120);
    halo.addColorStop(0, 'rgba(255, 244, 200, 0.9)');
    halo.addColorStop(1, 'rgba(255, 244, 200, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sx - 130, sy - 130, 260, 260);
    ctx.fillStyle = '#ffedbe';
    ctx.beginPath();
    ctx.arc(sx, sy, 42, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255, 248, 232, 0.85)';
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 340 + time * 6) % (WORLD_W + 240)) - 120;
      const cy = 46 + i * 26;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 62, 16, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 34, cy + 6, 44, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Distant workshop rooftops and a crane silhouette.
    ctx.fillStyle = 'rgba(120, 70, 40, 0.35)';
    ctx.fillRect(0, GROUND_Y - 96, 150, 96);
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y - 96);
    ctx.lineTo(75, GROUND_Y - 140);
    ctx.lineTo(150, GROUND_Y - 96);
    ctx.fill();
    ctx.fillRect(1120, GROUND_Y - 70, 160, 70);
    ctx.beginPath();
    ctx.moveTo(1120, GROUND_Y - 70);
    ctx.lineTo(1200, GROUND_Y - 108);
    ctx.lineTo(1280, GROUND_Y - 70);
    ctx.fill();
    // Crane.
    ctx.strokeStyle = 'rgba(90, 55, 30, 0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(240, GROUND_Y);
    ctx.lineTo(240, GROUND_Y - 190);
    ctx.lineTo(420, GROUND_Y - 190);
    ctx.moveTo(420, GROUND_Y - 190);
    ctx.lineTo(420, GROUND_Y - 150);
    ctx.stroke();
  }

  function drawGround() {
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, GROUND_Y, WORLD_W, WORLD_H - GROUND_Y);
    // Wooden floor planks.
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.lineWidth = 2;
    for (let x = 0; x < WORLD_W; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y);
      ctx.lineTo(x, WORLD_H);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 220, 160, 0.12)';
    ctx.fillRect(0, GROUND_Y, WORLD_W, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, GROUND_Y, WORLD_W, 2);
    // Grass tufts and bolts along the floor edge.
    ctx.strokeStyle = 'rgba(120, 180, 90, 0.8)';
    ctx.lineWidth = 2;
    for (let x = 30; x < WORLD_W; x += 90) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y);
      ctx.lineTo(x - 4, GROUND_Y - 9);
      ctx.moveTo(x + 6, GROUND_Y);
      ctx.lineTo(x + 10, GROUND_Y - 8);
      ctx.stroke();
    }
  }

  function drawBody(b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    // Soft contact shadow.
    if (b.kind === 'circle') {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(-b.r * 0.35, -b.r * 0.4, b.r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      if (b.label === 'wheel') {
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI) / 3;
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * (b.r - 3), Math.sin(a) * (b.r - 3));
        }
        ctx.stroke();
        ctx.fillStyle = '#e8a93c';
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      if (b.label === 'wrecker') {
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.beginPath();
        ctx.arc(-10, -12, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, b.r - 6, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      const w = b.w;
      const h = b.h;
      ctx.fillStyle = b.color;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      if (b.label === 'crate') {
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-w / 2, -h / 2);
        ctx.lineTo(w / 2, h / 2);
        ctx.moveTo(w / 2, -h / 2);
        ctx.lineTo(-w / 2, h / 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(-w / 2, -h / 2, w, 5);
      } else if (b.label === 'plank') {
        ctx.fillStyle = 'rgba(0,0,0,0.15)';
        for (let i = 1; i < 4; i++) {
          ctx.fillRect(-w / 2 + (w / 4) * i - 1, -h / 2 + 2, 2, h - 4);
        }
        ctx.fillStyle = 'rgba(255,255,255,0.15)';
        ctx.fillRect(-w / 2, -h / 2, w, 3);
      } else if (b.label === 'post' || b.label === 'beam') {
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(-w / 2, -h / 2, w, 4);
      }
    }
    ctx.restore();
  }

  function drawJoint(j) {
    ctx.strokeStyle = 'rgba(60, 40, 20, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(j.a.x, j.a.y);
    ctx.lineTo(j.b.x, j.b.y);
    ctx.stroke();
  }

  function drawParticles(particles) {
    for (const p of particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * a + 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawChallengeLine(state) {
    if (state.phase !== 'build' && state.phase !== 'test') return;
    const y = state.challengeTargetY;
    ctx.save();
    ctx.strokeStyle = '#ffd94a';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.lineTo(WORLD_W - 40, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(60, 25, 5, 0.85)';
    ctx.strokeText('TARGET HEIGHT — build your tower up to this line!', 52, y - 8);
    ctx.fillStyle = '#ffd94a';
    ctx.fillText('TARGET HEIGHT — build your tower up to this line!', 52, y - 8);
    ctx.restore();
  }

  function drawDrag(drag) {
    if (!drag || !drag.body) return;
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(drag.x, drag.y);
    ctx.lineTo(drag.body.x, drag.body.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(drag.x, drag.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function render(state) {
    const { world, particles, time, drag } = state;
    ctx.clearRect(0, 0, WORLD_W, WORLD_H);
    drawSky(time);
    // Ground shadows under bodies.
    for (const b of world.bodies) {
      if (b.fixed) continue;
      const groundGap = GROUND_Y - (b.kind === 'circle' ? b.y + b.r : Math.max(...bodyVerts(b).map((v) => v.y)));
      if (groundGap > 0 && groundGap < 160) {
        const w = (b.kind === 'circle' ? b.r * 2 : b.w) * (1 - groundGap / 220);
        ctx.fillStyle = `rgba(0,0,0,${0.22 * (1 - groundGap / 160)})`;
        ctx.beginPath();
        ctx.ellipse(b.x, GROUND_Y + 4, Math.max(6, w / 2), 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    drawGround();
    for (const j of world.joints) drawJoint(j);
    for (const b of world.bodies) drawBody(b);
    drawParticles(particles);
    drawChallengeLine(state);
    drawDrag(drag);
  }

  return { render, ctx };
}
