import { RARITY_META } from './config';
import { ELEMENT_LIST } from './elements';
import type {
  AffixKind,
  ChestRollResult,
  ChestVariant,
  ConsumableId,
  ElementKind,
  ItemAffix,
  LootItem,
  Rarity,
} from './types';

let lootUid = 1;
const nextLootId = () => `item-${lootUid++}`;

type ItemSlotKind = LootItem['slot'];

const SLOT_BASES: Record<ItemSlotKind, { name: string; icon: string }[]> = {
  weapon: [
    { name: 'Belati Lumut', icon: '🗡' },
    { name: 'Golok Rawa', icon: '⚔' },
    { name: 'Kapak Akar', icon: '🪓' },
    { name: 'Busur Kabut', icon: '🏹' },
    { name: 'Tongkat Segel', icon: '✦' },
  ],
  helm: [
    { name: 'Topi Penjelajah', icon: '⛑' },
    { name: 'Mahkota Ranting', icon: '♛' },
    { name: 'Tudung Bayangan', icon: '◒' },
  ],
  armor: [
    { name: 'Rompi Kulit', icon: '🥋' },
    { name: 'Mantel Kabut', icon: '🧥' },
    { name: 'Zirah Ranting', icon: '🛡' },
    { name: 'Jubah Penjaga', icon: '🛡' },
  ],
  boots: [
    { name: 'Sepatu Kabut', icon: '🥾' },
    { name: 'Bot Penjaga', icon: '🥾' },
    { name: 'Langkah Angin', icon: '»' },
  ],
  relic: [
    { name: 'Cincin Bayangan', icon: '💍' },
    { name: 'Jimat Lumut', icon: '🧿' },
    { name: 'Taring Serigala', icon: '🦷' },
    { name: 'Lentera Saku', icon: '✦' },
    { name: 'Batu Perisai', icon: '◆' },
    { name: 'Kompas Darah', icon: '◈' },
  ],
};

const RARITY_PREFIX: Record<Rarity, string[]> = {
  common: ['Usang', 'Retak', 'Sederhana'],
  uncommon: ['Tajam', 'Kokoh', 'Terberkati'],
  rare: ['Berkilau', 'Taring Bulan', 'Rawa Gelap'],
  epic: ['Terkutuk', 'Mistik', 'Jantung Hutan'],
  legendary: ['Abadi', 'Sovereign', 'Fajar Kiki'],
};

const AFFIX_POOL: Record<ItemSlotKind, { kind: AffixKind; min: number; max: number; label: (v: number) => string }[]> = {
  weapon: [
    { kind: 'damage', min: 4, max: 9, label: (v) => `+${v} Damage` },
    { kind: 'critChance', min: 4, max: 10, label: (v) => `+${v}% Crit` },
    { kind: 'lifesteal', min: 4, max: 9, label: (v) => `${v}% Lifesteal` },
    { kind: 'burn', min: 14, max: 30, label: (v) => `${v}% Bakar` },
    { kind: 'frost', min: 16, max: 32, label: (v) => `${v}% Beku` },
    { kind: 'bleed', min: 16, max: 34, label: (v) => `${v}% Bleed` },
  ],
  helm: [
    { kind: 'maxHp', min: 10, max: 24, label: (v) => `+${v} Max HP` },
    { kind: 'defense', min: 2, max: 4, label: (v) => `+${v} Defense` },
    { kind: 'critChance', min: 3, max: 8, label: (v) => `+${v}% Crit` },
    { kind: 'lanternOilSave', min: 14, max: 28, label: (v) => `-${v}% Minyak` },
  ],
  armor: [
    { kind: 'maxHp', min: 14, max: 30, label: (v) => `+${v} Max HP` },
    { kind: 'defense', min: 2, max: 5, label: (v) => `+${v} Defense` },
    { kind: 'poisonResist', min: 10, max: 22, label: (v) => `+${v}% Tahan Racun` },
    { kind: 'thorns', min: 4, max: 10, label: (v) => `${v} Pantul Duri` },
  ],
  boots: [
    { kind: 'moveSpeed', min: 10, max: 24, label: (v) => `+${v} Kecepatan` },
    { kind: 'critChance', min: 3, max: 7, label: (v) => `+${v}% Crit` },
    { kind: 'maxHp', min: 8, max: 18, label: (v) => `+${v} Max HP` },
    { kind: 'poisonResist', min: 8, max: 18, label: (v) => `+${v}% Tahan Racun` },
  ],
  relic: [
    { kind: 'damage', min: 3, max: 7, label: (v) => `+${v} Damage` },
    { kind: 'critChance', min: 4, max: 9, label: (v) => `+${v}% Crit` },
    { kind: 'maxHp', min: 12, max: 26, label: (v) => `+${v} Max HP` },
    { kind: 'goldBonus', min: 14, max: 32, label: (v) => `+${v}% Gold & Shards` },
    { kind: 'lanternOilSave', min: 18, max: 36, label: (v) => `-${v}% Minyak` },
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
  forcedSlot?: ItemSlotKind,
  rng: () => number = Math.random,
  forcedElement?: ElementKind
): LootItem {
  const safeLv = Math.max(0, levelIndex);
  const rarity = forcedRarity ?? rollRarity(safeLv * 0.2, undefined, rng);
  const meta = RARITY_META[rarity];
  const slots: ItemSlotKind[] = ['weapon', 'helm', 'armor', 'boots', 'relic'];
  const slot = forcedSlot ?? slots[Math.floor(rng() * slots.length)];

  const baseList = SLOT_BASES[slot];
  const base = baseList[Math.floor(rng() * baseList.length)];
  const prefixPool = RARITY_PREFIX[rarity];
  const prefix = prefixPool[Math.floor(rng() * prefixPool.length)];

  const element: ElementKind | undefined =
    forcedElement ??
    (rarity !== 'common' || rng() < 0.65
      ? ELEMENT_LIST[Math.floor(rng() * ELEMENT_LIST.length)]
      : undefined);

  const levelMult = 1 + safeLv * 0.28;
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
    affixes.push({ kind: chosen.kind, value: val, label: chosen.label(val) });
  }

  const slotLabel =
    slot === 'weapon' ? 'Senjata' : slot === 'helm' ? 'Helm' : slot === 'armor' ? 'Armor' : slot === 'boots' ? 'Boots' : 'Relic';

  const sellValue = Math.round((16 + safeLv * 14) * meta.sellMult);
  return {
    id: nextLootId(),
    name: `${base.name} ${prefix}`,
    slot,
    rarity,
    element,
    level: safeLv + 1,
    sellValue,
    icon: base.icon,
    desc: `${meta.label} ${slotLabel} (Lv.${safeLv + 1})`,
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

  const safeLv = Math.max(0, levelIndex);
  const minRarity: Rarity | undefined =
    variant === 'cursed' ? 'rare' : variant === 'locked' ? 'uncommon' : undefined;
  const bonus =
    difficultyRarityBonus +
    safeLv * 0.22 +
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

  const gold = Math.round((28 + rng() * 24 + safeLv * 18) * mult);
  const shards = Math.round((22 + rng() * 18 + safeLv * 15) * mult);
  const consumables: Partial<Record<ConsumableId, number>> = {};
  const items: LootItem[] = [];

  const consPool: ConsumableId[] = ['potion', 'lantern_oil', 'antidote', 'elixir_atk', 'smoke_bomb'];
  const c1 = consPool[Math.floor(rng() * consPool.length)];
  consumables[c1] = 1;
  if (rarity !== 'common') {
    const c2 = consPool[Math.floor(rng() * consPool.length)];
    consumables[c2] = (consumables[c2] ?? 0) + 1;
  }

  const gearChance =
    variant === 'cursed' ? 1 : variant === 'locked' ? 0.85 : rarity === 'common' ? 0.45 : 0.78;
  if (rng() < gearChance) {
    items.push(generateLootItem(safeLv, rarity, undefined, rng));
  }
  if (variant === 'cursed' && rng() < 0.55) {
    items.push(generateLootItem(safeLv, rollRarity(bonus, 'uncommon', rng), undefined, rng));
  }

  const keys = variant === 'normal' && rng() < 0.32 ? 1 : 0;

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
