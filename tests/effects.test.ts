import { describe, expect, it } from 'vitest';
import { applyStatusEffect, hasStatus, removeStatusEffect, tickStatusEffects } from '../src/game/effects';
import { generateLootItem } from '../src/game/items';
import {
  addItemToInventory,
  computeDerivedStats,
  createInitialProgression,
  equipItem,
  sellInventoryItem,
  unequipItem,
} from '../src/game/progression';
import type { StatusEffect } from '../src/game/types';

describe('status effects & equipment', () => {
  it('ticks damage over time and expires effects', () => {
    const list: StatusEffect[] = [];
    applyStatusEffect(list, 'burn', 2.0, 7);
    expect(hasStatus(list, 'burn')).toBe(true);

    let totalDot = 0;
    tickStatusEffects(list, 1.0, (_k, amt) => {
      totalDot += amt;
    });
    expect(totalDot).toBe(7);

    tickStatusEffects(list, 1.2, () => {});
    expect(hasStatus(list, 'burn')).toBe(false);
  });

  it('removes debuff cleanly and applies might buff to derived damage', () => {
    const prog = createInitialProgression();
    const list: StatusEffect[] = [];
    applyStatusEffect(list, 'poison', 5, 4);
    removeStatusEffect(list, 'poison');
    expect(hasStatus(list, 'poison')).toBe(false);

    const baseDmg = computeDerivedStats(prog, list).damage;
    applyStatusEffect(list, 'might', 10, 1);
    expect(computeDerivedStats(prog, list).damage).toBeGreaterThan(baseDmg);
  });

  it('equips, unequips, and sells inventory items safely', () => {
    const prog = createInitialProgression();
    const item = generateLootItem(0, 'rare', 'relic', () => 0.1);
    expect(addItemToInventory(prog, item)).toBe(true);
    expect(equipItem(prog, item.id).ok).toBe(true);
    expect(prog.equipped.relic1?.id).toBe(item.id);
    expect(unequipItem(prog, 'relic1')).toBe(true);
    expect(prog.inventory.length).toBe(1);

    const goldBefore = prog.gold;
    const sale = sellInventoryItem(prog, item.id);
    expect(sale.ok).toBe(true);
    expect(prog.gold).toBe(goldBefore + item.sellValue);
  });
});
