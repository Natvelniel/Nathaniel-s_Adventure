import type { Rect, Vec2 } from './types';

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

export function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function calculatePlayerHitDamage(
  baseDamage: number,
  critChance: number,
  roll: number = Math.random(),
  multiplier = 1
): { damage: number; isCrit: boolean } {
  const isCrit = roll < critChance;
  const raw = baseDamage * multiplier * (isCrit ? 1.65 : 1);
  return {
    damage: Math.max(1, Math.round(raw)),
    isCrit,
  };
}

export function calculateIncomingDamage(
  rawDamage: number,
  defense: number,
  ironWardActive: boolean
): number {
  const mitigated = Math.max(2, rawDamage - defense);
  const finalDmg = ironWardActive ? mitigated * 0.4 : mitigated;
  return Math.max(1, Math.round(finalDmg));
}

export function isPointInSlashArc(
  originX: number,
  originY: number,
  facingAngle: number,
  range: number,
  arcRadians: number,
  targetX: number,
  targetY: number,
  targetRadius: number
): boolean {
  const d = dist(originX, originY, targetX, targetY);
  if (d > range + targetRadius) return false;
  if (d < targetRadius * 0.85) return true;
  const angleToTarget = Math.atan2(targetY - originY, targetX - originX);
  const delta = Math.abs(normalizeAngle(angleToTarget - facingAngle));
  return delta <= arcRadians * 0.5 + Math.asin(Math.min(0.95, targetRadius / Math.max(d, 1)));
}

export function circleIntersectsCircle(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number
): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const r = ar + br;
  return dx * dx + dy * dy <= r * r;
}

export function resolveCircleRect(
  cx: number,
  cy: number,
  radius: number,
  rect: Rect
): Vec2 {
  const closestX = clamp(cx, rect.x, rect.x + rect.w);
  const closestY = clamp(cy, rect.y, rect.y + rect.h);
  const dx = cx - closestX;
  const dy = cy - closestY;
  const dSq = dx * dx + dy * dy;
  if (dSq >= radius * radius) return { x: cx, y: cy };
  if (dSq === 0) {
    // inside rect — push to nearest edge
    const left = Math.abs(cx - rect.x);
    const right = Math.abs(rect.x + rect.w - cx);
    const top = Math.abs(cy - rect.y);
    const bottom = Math.abs(rect.y + rect.h - cy);
    const minEdge = Math.min(left, right, top, bottom);
    if (minEdge === left) return { x: rect.x - radius, y: cy };
    if (minEdge === right) return { x: rect.x + rect.w + radius, y: cy };
    if (minEdge === top) return { x: cx, y: rect.y - radius };
    return { x: cx, y: rect.y + rect.h + radius };
  }
  const d = Math.sqrt(dSq);
  const push = radius - d;
  return {
    x: cx + (dx / d) * push,
    y: cy + (dy / d) * push,
  };
}

export function resolveCircleCircle(
  cx: number,
  cy: number,
  cr: number,
  ox: number,
  oy: number,
  or: number
): Vec2 {
  const dx = cx - ox;
  const dy = cy - oy;
  const d = Math.hypot(dx, dy);
  const minDist = cr + or;
  if (d >= minDist || d === 0) return { x: cx, y: cy };
  const push = minDist - d;
  return {
    x: cx + (dx / d) * push,
    y: cy + (dy / d) * push,
  };
}

export function pointToSegmentDistance(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const abLenSq = abx * abx + aby * aby;
  if (abLenSq === 0) return dist(px, py, ax, ay);
  const t = clamp(((px - ax) * abx + (py - ay) * aby) / abLenSq, 0, 1);
  return dist(px, py, ax + t * abx, ay + t * aby);
}
