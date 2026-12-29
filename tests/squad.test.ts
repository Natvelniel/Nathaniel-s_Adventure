import { describe, expect, it } from 'vitest';
import {
  createInitialCompanions,
  createInitialCooldownsByHero,
  swapActiveHero,
  SWITCH_COOLDOWN_SEC,
} from '../src/game/squad';
import type { PlayerState } from '../src/game/types';

function mockPlayer(): PlayerState {
  return {
    x: 500,
    y: 500,
    vx: 0,
    vy: 0,
    radius: 15,
    angle: -Math.PI / 2,
    hp: 100,
    stamina: 100,
    maxStamina: 100,
    lanternOil: 100,
    invulnTimer: 0,
    attackTimer: 0,
    attackSwingTimer: 0,
    attackSwingAngle: 0,
    comboStep: 0,
    hitCount: 0,
    comboResetTimer: 0,
    parryTimer: 0,
    parryCooldownTimer: 0,
    dashTimer: 0,
    dashCooldownTimer: 0,
    dashDirX: 0,
    dashDirY: -1,
    skillCooldowns: { slashWave: 4.0, lanternFlare: 2.5, ironWard: 0 },
    cooldownsByHero: createInitialCooldownsByHero(),
    switchCooldown: 0,
    resonance: 0,
    enhancedTagTimer: 0,
    formation: 'aggressive',
    ironWardTimer: 0,
    flareTimer: 0,
    hitFlashTimer: 0,
    stepTimer: 0,
    walkCycle: 0,
    effects: [],
  };
}

describe('4-Hero Squad System', () => {
  it('spawns 3 inactive companions covering the remaining classes', () => {
    const comps = createInitialCompanions('fighter', { x: 400, y: 400 });
    expect(comps).toHaveLength(3);
    const ids = comps.map((c) => c.heroClass).sort();
    expect(ids).toEqual(['archer', 'assassin', 'mage']);
  });

  it('preserves independent cooldowns per hero and triggers Tag Strike on swap', () => {
    const player = mockPlayer();
    const comps = createInitialCompanions('fighter', { x: player.x, y: player.y });

    const res = swapActiveHero('fighter', 'mage', player, comps);
    expect(res.swapped).toBe(true);
    expect(res.tagStrike?.element).toBe('volt');
    expect(player.switchCooldown).toBe(SWITCH_COOLDOWN_SEC);

    // Outgoing Fighter cooldowns were saved
    expect(player.cooldownsByHero.fighter.q).toBeCloseTo(4.0);
    expect(player.cooldownsByHero.fighter.e).toBeCloseTo(2.5);
    // Incoming Mage starts fresh
    expect(player.skillCooldowns.slashWave).toBe(0);
    // Outgoing Fighter replaced Mage inside companions list
    expect(comps.some((c) => c.heroClass === 'fighter')).toBe(true);
    expect(comps.some((c) => c.heroClass === 'mage')).toBe(false);

    // Switching back restores Fighter's cooldowns
    swapActiveHero('mage', 'fighter', player, comps);
    expect(player.skillCooldowns.slashWave).toBeCloseTo(4.0);
    expect(player.skillCooldowns.lanternFlare).toBeCloseTo(2.5);
  });

  it('does nothing when swapping to the already active hero', () => {
    const player = mockPlayer();
    const comps = createInitialCompanions('archer', { x: player.x, y: player.y });
    const res = swapActiveHero('archer', 'archer', player, comps);
    expect(res.swapped).toBe(false);
    expect(res.tagStrike).toBeNull();
  });
});
