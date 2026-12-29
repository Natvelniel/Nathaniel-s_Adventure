import { CONSUMABLE_META, SHOP_REROLL_BASE_COST } from './config';
import { generateLootItem, rollRarity } from './items';
import type { ConsumableId, ShopStockEntry } from './types';

let shopUid = 1;
const nextShopId = () => `shop-${shopUid++}`;

export function getShopRerollCost(levelIndex: number): number {
  return SHOP_REROLL_BASE_COST + levelIndex * 14;
}

export function generateShopStock(
  levelIndex: number,
  rarityBonus = 0,
  rng: () => number = Math.random
): ShopStockEntry[] {
  const stock: ShopStockEntry[] = [];

  // Core consumables always useful
  const consIds: ConsumableId[] = ['potion', 'elixir_atk', 'lantern_oil', 'antidote', 'smoke_bomb'];
  for (const cid of consIds) {
    const meta = CONSUMABLE_META[cid];
    stock.push({
      id: nextShopId(),
      kind: 'consumable',
      name: meta.name,
      desc: meta.desc,
      rarity: cid === 'elixir_atk' || cid === 'smoke_bomb' ? 'uncommon' : 'common',
      priceGold: Math.round(meta.priceGold * (1 + levelIndex * 0.16)),
      sold: false,
      consumableId: cid,
      qty: 1,
      icon: meta.icon,
    });
  }

  // Rusty Key for locked chests
  stock.push({
    id: nextShopId(),
    kind: 'key',
    name: 'Kunci Berkarat',
    desc: 'Membuka Peti Terkunci dengan jaminan loot Uncommon–Legendary.',
    rarity: 'rare',
    priceGold: 48 + levelIndex * 12,
    sold: false,
    qty: 1,
    icon: '🗝',
  });

  // 2 temporary campfire blessings
  stock.push({
    id: nextShopId(),
    kind: 'blessing',
    name: 'Berkah Api (Regen)',
    desc: 'Pulihkan HP perlahan selama 45 detik — ideal sebelum menghadapi bos.',
    rarity: 'uncommon',
    priceGold: 32 + levelIndex * 8,
    sold: false,
    blessingKind: 'regen',
    blessingDuration: 45,
    icon: '✚',
  });
  stock.push({
    id: nextShopId(),
    kind: 'blessing',
    name: 'Berkah Angin (Haste)',
    desc: 'Tingkatkan kecepatan gerak +25% selama 40 detik.',
    rarity: 'uncommon',
    priceGold: 34 + levelIndex * 8,
    sold: false,
    blessingKind: 'haste',
    blessingDuration: 40,
    icon: '»',
  });

  // 3 random rarity equipment / relics
  for (let i = 0; i < 3; i++) {
    const rar = rollRarity(0.35 + rarityBonus + levelIndex * 0.25, i === 0 ? 'uncommon' : undefined, rng);
    const item = generateLootItem(levelIndex, rar, undefined, rng);
    stock.push({
      id: nextShopId(),
      kind: 'item',
      name: item.name,
      desc: item.affixes.map((a) => a.label).join(' · '),
      rarity: item.rarity,
      priceGold: Math.round(item.sellValue * 2.4),
      sold: false,
      item,
      icon: item.icon,
    });
  }

  return stock;
}
