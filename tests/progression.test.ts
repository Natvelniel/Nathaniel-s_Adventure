import { describe, expect, it } from 'vitest';
import { generateLootItem } from '../src/game/items';
import {
  addItemToInventory,
  applyBuildPreset,
  buyNextArmorTier,
  buyNextWeaponTier,
  computeDerivedStats,
  createInitialProgression,
  equipItem,
  forgeArmor,
  forgeWeapon,
  reforgeItemElement,
  saveBuildPreset,
  upgradeSkill,
} from '../src/game/progression';

describe('progression v3', () => {
  it('computes initial fighter stats correctly', () => {
    const prog = createInitialProgression('fighter');
    const stats = computeDerivedStats(prog);
    expect(stats.maxHp).toBe(135);
    expect(stats.defense).toBe(4);
    expect(stats.poisonResist).toBe(0);
  });

  it('forges weapon and armor and increases derived stats', () => {
    const prog = createInitialProgression('fighter');
    prog.shards = 200;
    expect(forgeWeapon(prog).ok).toBe(true);
    expect(forgeArmor(prog).ok).toBe(true);
    const stats = computeDerivedStats(prog);
    expect(stats.damage).toBeGreaterThan(19);
    expect(stats.maxHp).toBe(147);
  });

  it('enforces shard and essence requirements on tier upgrades', () => {
    const prog = createInitialProgression('fighter');
    prog.shards = 10;
    expect(buyNextWeaponTier(prog).ok).toBe(false);
    prog.shards = 200;
    expect(buyNextWeaponTier(prog).ok).toBe(true);
    prog.shards = 300;
    expect(buyNextWeaponTier(prog).ok).toBe(false);
    prog.essence = 1;
    expect(buyNextWeaponTier(prog).ok).toBe(true);
    expect(prog.weaponTier).toBe(2);
  });

  it('supports 6-slot build presets and element reforging', () => {
    const prog = createInitialProgression('archer');
    prog.gold = 200;
    const helm = generateLootItem(0, 'rare', 'helm', () => 0.1, 'nature');
    const boots = generateLootItem(0, 'rare', 'boots', () => 0.2, 'frost');
    addItemToInventory(prog, helm);
    addItemToInventory(prog, boots);
    equipItem(prog, helm.id);
    equipItem(prog, boots.id);

    expect(reforgeItemElement(prog, helm.id, 'frost', 40).ok).toBe(true);
    expect(prog.equipped.helm?.element).toBe('frost');

    saveBuildPreset(prog, 0);
    prog.heroClass = 'mage';
    expect(applyBuildPreset(prog, 0).ok).toBe(true);
    expect(prog.heroClass).toBe('archer');
    expect(prog.equipped.helm?.id).toBe(helm.id);
  });

  it('enforces armor tier upgrade and hearthWarmth skill', () => {
    const prog = createInitialProgression('fighter');
    prog.shards = 200;
    expect(buyNextArmorTier(prog).ok).toBe(true);
    expect(upgradeSkill(prog, 'hearthWarmth').ok).toBe(true);
    expect(prog.maxPotions).toBe(4);
  });
});
