import { describe, expect, it } from 'vitest';
import {
  calculateIncomingDamage,
  calculatePlayerHitDamage,
  isPointInSlashArc,
  pointToSegmentDistance,
  resolveCircleRect,
} from '../src/game/combat';

describe('combat math', () => {
  it('applies critical hit multiplier when roll < critChance', () => {
    const crit = calculatePlayerHitDamage(20, 0.5, 0.2);
    const normal = calculatePlayerHitDamage(20, 0.5, 0.8);
    expect(crit.isCrit).toBe(true);
    expect(crit.damage).toBe(33);
    expect(normal.isCrit).toBe(false);
    expect(normal.damage).toBe(20);
  });

  it('mitigates incoming damage with defense and iron ward', () => {
    expect(calculateIncomingDamage(20, 5, false)).toBe(15);
    expect(calculateIncomingDamage(20, 5, true)).toBe(6);
    expect(calculateIncomingDamage(4, 10, false)).toBe(2);
  });

  it('detects targets within slash arc and ignores targets behind player', () => {
    expect(isPointInSlashArc(0, 0, 0, 70, Math.PI * 0.7, 50, 0, 15)).toBe(true);
    expect(isPointInSlashArc(0, 0, 0, 70, Math.PI * 0.7, -50, 0, 15)).toBe(false);
    expect(isPointInSlashArc(0, 0, 0, 70, Math.PI * 0.7, 120, 0, 15)).toBe(false);
  });

  it('resolves circle vs rect collisions outward', () => {
    const res = resolveCircleRect(50, 95, 15, { x: 0, y: 100, w: 200, h: 30 });
    expect(res.y).toBeCloseTo(85);
  });

  it('computes point to line segment distance accurately', () => {
    expect(pointToSegmentDistance(50, 20, 0, 0, 100, 0)).toBeCloseTo(20);
    expect(pointToSegmentDistance(120, 0, 0, 0, 100, 0)).toBeCloseTo(20);
  });
});
