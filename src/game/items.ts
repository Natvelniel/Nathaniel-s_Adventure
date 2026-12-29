import { RARITY_META } from './config';
import type {
  AffixKind,
  ChestRollResult,
  ChestVariant,
  ConsumableId,
  ItemAffix,
  LootItem,
  Rarity,
} from './types';

let lootUid = 1;
const nextLootId = () => `item-${lootUid++}`;

const WEAPON_BASES = [
  { name: 'Belati Lumut', icon: '🗡' },
  { name: 'Golok Rawa', icon: '⚔' },
  { name: 'Kapak Akar', icon: '🪓' },
  { name: 'Pedang Kabut', icon: '🗡' },
  { name: 'Tombak Fajar', icon: '⟰' },
];

const ARMOR_BASES = [
  { name: 'Rompi Kulit', icon: '🥋' },
  { name: 'Mantel Kabut', icon: '🧥' },
  { name: 'Zirah Ranting', icon: '🛡' },
  { name: 'Jubah Penjaga', icon: '🛡' },
];

const RELIC_BASES = [
  { name: 'Cincin Bayangan', icon: '💍' },
  { name: 'Jimat Lumut', icon: '🧿' },
  { name: 'Taring Serigala', icon: '🦷' },
  { name: 'Lentera Saku Kuno', icon: '✦' },
  { name: 'Batu Perisai', icon: '◆' },
  { name: 'Kompas Darah', icon: '◈' },
];

const RARITY_PREFIX: Record<Rarity, string[]> = {
  common: ['Usang', 'Retak', 'Sederhana'],
  uncommon: ['Tajam', 'Kokoh', 'Terberkati'],
  rare: ['Berkilau', 'Taring Bulan', 'Rawa Gelap'],
  epic: ['Terkutuk', 'Mistik', 'Jantung Hutan'],
  legendary: ['Abadi', 'Sovereign', 'Fajar Kiki'],
};

const AFFIX_POOL: Record<'weapon' | 'armor' | 'relic', { kind: AffixKind; min: number; max: number; label: (v: number) => string }[]> = {
  weapon: [
    { kind: 'damage', min: 4, max: 9, label: (v) => `+${v} Damage` },
    { kind: 'critChance', min: 4, max: 10, label: (v) => `+${v}% Crit` },
    { kind: 'lifesteal', min: 4, max: 9, label: (v) => `${v}% Lifesteal` },
    { kind: 'burn', min: 14, max: 30, label: (v) => `${v}% Peluang Bakar` },
    { kind: 'frost', min: 16, max: 32, label: (v) => `${v}% Peluang Beku` },
    { kind: 'bleed', min: 16, max: 34, label: (v) => `${v}% Peluang Bleed` },
  ],
  armor: [
    { kind: 'maxHp', min: 14, max: 30, label: (v) => `+${v} Max HP` },
    { kind: 'defense', min: 2, max: 5, label: (v) => `+${v} Defense` },
    { kind: 'poisonResist', min: 10, max: 22, label: (v) => `+${v}% Tahan Racun` },
    { kind: 'thorns', min: 4, max: 10, label: (v) => `${v} Pantul Duri` },
    { kind: 'moveSpeed', min: 8, max: 18, label: (v) => `+${v} Kecepatan` },
  ],
  relic: [
    { kind: 'damage', min: 3, max: 7, label: (v) => `+${v} Damage` },
    { kind: 'critChance', min: 4, max: 9, label: (v) => `+${v}% Crit` },
    { kind: 'maxHp', min: 12, max: 26, label: (v) => `+${v} Max HP` },
    { kind: 'goldBonus', min: 14, max: 32, label: (v) => `+${v}% Gold & Shards` },
    { kind: 'lanternOilSave', min: 18, max: 36, label: (v) => `-${v}% Konsumsi Minyak` },
    { kind: 'lifesteal', min: 3, max: 8, label: (v) => `${v}% Lifesteal` },
  ],
};

export function rollRarity(
  rarityBonus = 0,
  minRarity?: Rarity,
  rng: () => number = Math.random
): Rarity {
  const order: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
  const minIdx = minRarity ? order.indexOf(minRarity) : 0;

  const weights = order.map((r, idx) => {
    if (idx < minIdx) return 0;
    const base = RARITY_META[r].weight;
    const boost = idx >= 2 ? 1 + rarityBonus * (idx - 1) : Math.max(0.4, 1 - rarityBonus * 0.2);
    return base * boost;
  });

  const total = weights.reduce((a, b) => a + b, 0);
  let pick = rng() * total;
  for (let i = 0; i < order.length; i++) {
    if (weights[i] <= 0) continue;
    pick -= weights[i];
    if (pick <= 0) return order[i];
  }
  return order[minIdx];
}

export function generateLootItem(
  levelIndex: number,
  forcedRarity?: Rarity,
  forcedSlot?: 'weapon' | 'armor' | 'relic',
  rng: () => number = Math.random
): LootItem {
  const rarity = forcedRarity ?? rollRarity(levelIndex * 0.2, undefined, rng);
  const meta = RARITY_META[rarity];
  const slots: ('weapon' | 'armor' | 'relic')[] = ['weapon', 'armor', 'relic'];
  const slot = forcedSlot ?? slots[Math.floor(rng() * slots.length)];

  const baseList =
    slot === 'weapon' ? WEAPON_BASES : slot === 'armor' ? ARMOR_BASES : RELIC_BASES;
  const base = baseList[Math.floor(rng() * baseList.length)];
  const prefixPool = RARITY_PREFIX[rarity];
  const prefix = prefixPool[Math.floor(rng() * prefixPool.length)];

  const levelMult = 1 + levelIndex * 0.28;
  const rarityMult =
    rarity === 'legendary'
      ? 2.15
      : rarity === 'epic'
        ? 1.72
        : rarity === 'rare'
          ? 1.38
          : rarity === 'uncommon'
            ? 1.15
            : 0.9;

  const pool = [...AFFIX_POOL[slot]];
  const affixes: ItemAffix[] = [];
  for (let i = 0; i < meta.affixCount && pool.length > 0; i++) {
    const idx = Math.floor(rng() * pool.length);
    const chosen = pool.splice(idx, 1)[0];
    const raw = chosen.min + rng() * (chosen.max - chosen.min);
    const val = Math.max(1, Math.round(raw * levelMult * rarityMult));
    affixes.push({
      kind: chosen.kind,
      value: val,
      label: chosen.label(val),
    });
  }

  const sellValue = Math.round((16 + levelIndex * 14) * meta.sellMult);
  return {
    id: nextLootId(),
    name: `${base.name} ${prefix}`,
    slot,
    rarity,
    level: levelIndex + 1,
    sellValue,
    icon: base.icon,
    desc: `${meta.label} ${slot === 'weapon' ? 'Senjata' : slot === 'armor' ? 'Armor' : 'Relic'} (Lv.${levelIndex + 1})`,
    affixes,
  };
}

export function rollChestLoot(
  variant: ChestVariant,
  levelIndex: number,
  difficultyRarityBonus = 0,
  rng: () => number = Math.random
): ChestRollResult {
  if (variant === 'mimic') {
    return {
      rarity: 'rare',
      gold: 0,
      shards: 0,
      keys: 0,
      consumables: {},
      items: [],
      triggerMimic: true,
    };
  }

  const minRarity: Rarity | undefined =
    variant === 'cursed' ? 'rare' : variant === 'locked' ? 'uncommon' : undefined;
  const bonus =
    difficultyRarityBonus +
    levelIndex * 0.22 +
    (variant === 'cursed' ? 0.95 : variant === 'locked' ? 0.5 : 0);

  const rarity = rollRarity(bonus, minRarity, rng);
  const mult =
    rarity === 'legendary'
      ? 2.8
      : rarity === 'epic'
        ? 2.1
        : rarity === 'rare'
          ? 1.55
          : rarity === 'uncommon'
            ? 1.2
            : 1;

  const gold = Math.round((28 + rng() * 24 + levelIndex * 18) * mult);
  const shards = Math.round((22 + rng() * 18 + levelIndex * 15) * mult);
  const consumables: Partial<Record<ConsumableId, number>> = {};
  const items: LootItem[] = [];

  // Always drop 1 helpful consumable
  const consPool: ConsumableId[] = ['potion', 'lantern_oil', 'antidote', 'elixir_atk', 'smoke_bomb'];
  const c1 = consPool[Math.floor(rng() * consPool.length)];
  consumables[c1] = 1;
  if (rarity !== 'common') {
    const c2 = consPool[Math.floor(rng() * consPool.length)];
    consumables[c2] = (consumables[c2] ?? 0) + 1;
  }

  // Equipment chance increases dramatically with rarity & chest type
  const gearChance =
    variant === 'cursed' ? 1 : variant === 'locked' ? 0.85 : rarity === 'common' ? 0.35 : 0.72;
  if (rng() < gearChance) {
    items.push(generateLootItem(levelIndex, rarity, undefined, rng));
  }
  if (variant === 'cursed' && rng() < 0.45) {
    items.push(generateLootItem(levelIndex, rollRarity(bonus, 'uncommon', rng), undefined, rng));
  }

  const keys = variant === 'normal' && rng() < 0.28 ? 1 : 0;

  return {
    rarity,
    gold,
    shards,
    keys,
    consumables,
    items,
    triggerAmbush: variant === 'cursed',
  };
}
