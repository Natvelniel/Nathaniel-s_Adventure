import { describe, expect, it } from 'vitest';
import {
  buyNextArmorTier,
  buyNextWeaponTier,
  computeDerivedStats,
  createInitialProgression,
  forgeArmor,
  forgeWeapon,
  upgradeSkill,
} from '../src/game/progression';

describe('progression', () => {
  it('computes initial stats correctly', () => {
    const prog = createInitialProgression();
    const stats = computeDerivedStats(prog);
    expect(stats.maxHp).toBe(100);
    expect(stats.damage).toBe(18);
    expect(stats.defense).toBe(0);
    expect(stats.poisonResist).toBe(0);
  });

  it('forges weapon and armor and increases derived stats', () => {
    const prog = createInitialProgression();
    prog.shards = 200;
    expect(forgeWeapon(prog).ok).toBe(true);
    expect(forgeArmor(prog).ok).toBe(true);
    const stats = computeDerivedStats(prog);
    expect(stats.damage).toBeGreaterThan(18);
    expect(stats.maxHp).toBe(112);
    expect(prog.shards).toBeLessThan(200);
  });

  it('enforces shard and essence requirements on tier upgrades', () => {
    const prog = createInitialProgression();
    prog.shards = 10;
    expect(buyNextWeaponTier(prog).ok).toBe(false);

    prog.shards = 200;
    expect(buyNextWeaponTier(prog).ok).toBe(true);
    expect(prog.weaponTier).toBe(1);

    // Tier 2 needs 1 boss essence
    prog.shards = 300;
    expect(buyNextWeaponTier(prog).ok).toBe(false);
    prog.essence = 1;
    expect(buyNextWeaponTier(prog).ok).toBe(true);
    expect(prog.weaponTier).toBe(2);
    expect(prog.essence).toBe(0);
  });

  it('enforces armor tier upgrade and poison resistance boost', () => {
    const prog = createInitialProgression();
    prog.shards = 200;
    expect(buyNextArmorTier(prog).ok).toBe(true);
    const stats = computeDerivedStats(prog);
    expect(stats.maxHp).toBe(140);
    expect(stats.poisonResist).toBeCloseTo(0.2);
  });

  it('upgrades passive skill hearthWarmth and increases maxPotions', () => {
    const prog = createInitialProgression();
    prog.shards = 200;
    expect(upgradeSkill(prog, 'hearthWarmth').ok).toBe(true);
    expect(prog.maxPotions).toBe(4);
    expect(computeDerivedStats(prog).lanternRadius).toBeGreaterThan(230);
  });
});
