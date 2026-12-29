import type { BuffKind, StatusEffect } from './types';

const DEBUFF_SET = new Set<BuffKind>(['poison', 'bleed', 'slow', 'burn', 'frost', 'stun', 'vulnerable']);

export function applyStatusEffect(
  list: StatusEffect[],
  kind: BuffKind,
  duration: number,
  magnitude = 1
): void {
  const existing = list.find((e) => e.kind === kind);
  if (existing) {
    existing.duration = Math.max(existing.duration, duration);
    existing.maxDuration = Math.max(existing.maxDuration, duration);
    existing.magnitude = Math.max(existing.magnitude, magnitude);
    return;
  }
  list.push({
    kind,
    duration,
    maxDuration: duration,
    magnitude,
    tickTimer: 0.9,
    isDebuff: DEBUFF_SET.has(kind),
  });
}

export function removeStatusEffect(list: StatusEffect[], kind: BuffKind): void {
  const idx = list.findIndex((e) => e.kind === kind);
  if (idx >= 0) list.splice(idx, 1);
}

export function hasStatus(list: StatusEffect[], kind: BuffKind): boolean {
  return list.some((e) => e.kind === kind && e.duration > 0);
}

export function tickStatusEffects(
  list: StatusEffect[],
  dt: number,
  onDot: (kind: BuffKind, amount: number) => void
): void {
  for (let i = list.length - 1; i >= 0; i--) {
    const ef = list[i];
    ef.duration -= dt;

    if (
      ef.kind === 'poison' ||
      ef.kind === 'bleed' ||
      ef.kind === 'burn' ||
      ef.kind === 'regen'
    ) {
      ef.tickTimer = (ef.tickTimer ?? 0.9) - dt;
      if (ef.tickTimer <= 0) {
        ef.tickTimer = 0.9;
        onDot(ef.kind, ef.magnitude);
      }
    }

    if (ef.duration <= 0) {
      list.splice(i, 1);
    }
  }
}
