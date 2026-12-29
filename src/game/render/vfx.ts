import type { GroundDecal, ShockwaveRing, TreeObstacle } from '../types';

export function drawGroundDecals(ctx: CanvasRenderingContext2D, decals: GroundDecal[]): void {
  for (const d of decals) {
    const alpha = Math.max(0, d.life / d.maxLife);
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.angle);

    if (d.kind === 'footprint') {
      // Crisp boot print: heel + sole indentation with subtle rim
      ctx.globalAlpha = alpha * 0.52;
      ctx.fillStyle = '#080e0b';
      ctx.beginPath();
      ctx.ellipse(-2.2, 0, 2.3, 1.8, 0, 0, Math.PI * 2);
      ctx.ellipse(2.4, 0, 3.2, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(205, 190, 155, 0.14)';
      ctx.lineWidth = 0.7;
      ctx.stroke();
    } else if (d.kind === 'blood') {
      ctx.globalAlpha = alpha * 0.55;
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, d.radius, d.radius * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(d.radius * 0.7, d.radius * 0.3, d.radius * 0.35, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'scorch') {
      ctx.globalAlpha = alpha * 0.72;
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, d.radius);
      g.addColorStop(0, 'rgba(12, 8, 6, 0.92)');
      g.addColorStop(0.65, 'rgba(65, 28, 12, 0.55)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, d.radius, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'frost') {
      ctx.globalAlpha = alpha * 0.68;
      ctx.strokeStyle = '#9ef2ff';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * d.radius, Math.sin(a) * d.radius);
        ctx.stroke();
      }
    } else if (d.kind === 'slash') {
      ctx.globalAlpha = alpha * 0.5;
      ctx.strokeStyle = d.color;
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-d.radius, 0);
      ctx.lineTo(d.radius, 0);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawShockwaves(ctx: CanvasRenderingContext2D, rings: ShockwaveRing[]): void {
  for (const r of rings) {
    const t = 1 - r.life / r.maxLife;
    const curR = r.radius + (r.maxRadius - r.radius) * t;
    ctx.save();
    ctx.globalAlpha = Math.max(0, (1 - t) * 0.85);
    ctx.strokeStyle = r.color;
    ctx.lineWidth = Math.max(1.5, r.lineWidth * (1 - t * 0.7));
    ctx.beginPath();
    ctx.arc(r.x, r.y, curR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Dynamic projected shadows cast away from the nearest active light (player lantern or campfire).
 * Creates tangible horror-forest depth without heavy CPU raycasting.
 */
export function drawProjectedTreeShadows(
  ctx: CanvasRenderingContext2D,
  trees: TreeObstacle[],
  lightX: number,
  lightY: number,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number
): void {
  ctx.save();
  for (const t of trees) {
    if (
      t.x + 150 < camX - viewW * 0.65 ||
      t.x - 150 > camX + viewW * 0.65 ||
      t.y + 150 < camY - viewH * 0.65 ||
      t.y - 150 > camY + viewH * 0.65
    ) {
      continue;
    }
    const dx = t.x - lightX;
    const dy = t.y - lightY;
    const d = Math.hypot(dx, dy);
    if (d > 420 || d < 4) continue;

    const nx = dx / d;
    const ny = dy / d;
    const px = -ny;
    const py = nx;
    const r = t.radius * 0.78;
    const len = Math.min(138, 52 + (1 - d / 420) * 86);
    const tipX = t.x + nx * len;
    const tipY = t.y + ny * len;

    // Soft linear gradient shadow so trees fade naturally into the forest mist
    const fade = (1 - d / 420) * 0.3;
    const grad = ctx.createLinearGradient(t.x, t.y, tipX, tipY);
    grad.addColorStop(0, `rgba(0, 0, 0, ${fade.toFixed(3)})`);
    grad.addColorStop(0.55, `rgba(0, 0, 0, ${(fade * 0.45).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(t.x + px * r, t.y + py * r);
    ctx.quadraticCurveTo(
      t.x + px * r * 1.15 + nx * (len * 0.5),
      t.y + py * r * 1.15 + ny * (len * 0.5),
      tipX + px * r * 0.7,
      tipY + py * r * 0.7
    );
    ctx.quadraticCurveTo(tipX + nx * 16, tipY + ny * 16, tipX - px * r * 0.7, tipY - py * r * 0.7);
    ctx.quadraticCurveTo(
      t.x - px * r * 1.15 + nx * (len * 0.5),
      t.y - py * r * 1.15 + ny * (len * 0.5),
      t.x - px * r,
      t.y - py * r
    );
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawRainRipples(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  time: number
): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(180, 225, 230, 0.16)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 16; i++) {
    const cycle = (time * 1.35 + i * 0.43) % 1;
    const rx = ((i * 197.3) % viewW);
    const ry = ((i * 131.7 + Math.floor(time * 1.35 + i * 0.43) * 53) % viewH);
    const rad = 2 + cycle * 16;
    ctx.globalAlpha = (1 - cycle) * 0.25;
    ctx.beginPath();
    ctx.ellipse(rx, ry, rad, rad * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawGodRays(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  time: number,
  levelIndex: number
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const tint =
    levelIndex === 2
      ? 'rgba(170, 118, 255, 0.05)'
      : levelIndex === 1
        ? 'rgba(110, 220, 225, 0.045)'
        : 'rgba(255, 225, 165, 0.045)';

  for (let i = 0; i < 3; i++) {
    const baseX = viewW * (0.18 + i * 0.34) + Math.sin(time * 0.2 + i) * 38;
    const grad = ctx.createLinearGradient(baseX, 0, baseX + 120, viewH);
    grad.addColorStop(0, tint);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(baseX - 40, 0);
    ctx.lineTo(baseX + 70, 0);
    ctx.lineTo(baseX + 260, viewH);
    ctx.lineTo(baseX + 90, viewH);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
