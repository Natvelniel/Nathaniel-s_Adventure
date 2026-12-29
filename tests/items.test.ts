import { describe, expect, it } from 'vitest';
import { generateLootItem, rollChestLoot, rollRarity } from '../src/game/items';
import { generateShopStock } from '../src/game/shop';

describe('items & rarity chests', () => {
  it('respects minimum rarity guarantee on rollRarity', () => {
    const r = rollRarity(0, 'epic', () => 0);
    expect(r).toBe('epic');
  });

  it('generates equipment items with affixes matching rarity count', () => {
    const common = generateLootItem(0, 'common', 'weapon', () => 0.1);
    const epic = generateLootItem(1, 'epic', 'relic', () => 0.2);
    expect(common.affixes.length).toBe(1);
    expect(epic.affixes.length).toBe(3);
    expect(epic.sellValue).toBeGreaterThan(common.sellValue);
  });

  it('triggers mimic on mimic chest variant', () => {
    const res = rollChestLoot('mimic', 1);
    expect(res.triggerMimic).toBe(true);
    expect(res.items.length).toBe(0);
  });

  it('guarantees ambush & minimum rare gear on cursed chest', () => {
    const res = rollChestLoot('cursed', 1, 0, () => 0.1);
    expect(res.triggerAmbush).toBe(true);
    expect(['rare', 'epic', 'legendary']).toContain(res.rarity);
    expect(res.items.length).toBeGreaterThanOrEqual(1);
  });

  it('generates merchant shop stock with consumables, key, blessings, and gear', () => {
    const stock = generateShopStock(0, 0, () => 0.4);
    expect(stock.some((s) => s.kind === 'consumable')).toBe(true);
    expect(stock.some((s) => s.kind === 'key')).toBe(true);
    expect(stock.some((s) => s.kind === 'blessing')).toBe(true);
    expect(stock.filter((s) => s.kind === 'item').length).toBe(3);
  });
});
