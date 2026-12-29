import type {
  ArmorTierConfig,
  BuffKind,
  ConsumableId,
  DifficultyMode,
  EliteModifier,
  EnemyKind,
  Rarity,
  RuneSymbol,
  SkillConfig,
  WeaponTierConfig,
} from './types';

export const RUNE_META: Record<RuneSymbol, { glyph: string; name: string; color: string }> = {
  moon: { glyph: '☽', name: 'Bulan', color: '#7ee6e8' },
  root: { glyph: '⌘', name: 'Akar', color: '#6fd48e' },
  fire: { glyph: '✦', name: 'Api', color: '#ffbe59' },
};

export const RARITY_META: Record<
  Rarity,
  { label: string; color: string; bg: string; weight: number; sellMult: number; affixCount: number }
> = {
  common: {
    label: 'Common',
    color: '#cbd5df',
    bg: 'rgba(180, 195, 210, 0.12)',
    weight: 50,
    sellMult: 1,
    affixCount: 1,
  },
  uncommon: {
    label: 'Uncommon',
    color: '#5ee08b',
    bg: 'rgba(94, 224, 139, 0.14)',
    weight: 27,
    sellMult: 1.6,
    affixCount: 1,
  },
  rare: {
    label: 'Rare',
    color: '#5cc8ff',
    bg: 'rgba(92, 200, 255, 0.15)',
    weight: 15,
    sellMult: 2.5,
    affixCount: 2,
  },
  epic: {
    label: 'Epic',
    color: '#c07bff',
    bg: 'rgba(192, 123, 255, 0.16)',
    weight: 6,
    sellMult: 4,
    affixCount: 3,
  },
  legendary: {
    label: 'Legendary',
    color: '#ffd257',
    bg: 'rgba(255, 210, 87, 0.18)',
    weight: 2,
    sellMult: 6.5,
    affixCount: 3,
  },
};

export const CONSUMABLE_META: Record<
  ConsumableId,
  { name: string; icon: string; hotkey: string; desc: string; priceGold: number; color: string }
> = {
  potion: {
    name: 'Ramuan Darah',
    icon: '♥',
    hotkey: 'H/1',
    desc: 'Memulihkan HP sesuai level Hawa Api Unggun.',
    priceGold: 22,
    color: '#ff6f6f',
  },
  elixir_atk: {
    name: 'Ramuan Murka',
    icon: '▲',
    hotkey: '2',
    desc: 'Buff +35% Damage & +15% Crit selama 18 detik.',
    priceGold: 38,
    color: '#ff9d47',
  },
  lantern_oil: {
    name: 'Minyak Lentera',
    icon: '☼',
    hotkey: '3',
    desc: 'Isi ulang +65% bahan bakar lentera & cegah kegelapan.',
    priceGold: 26,
    color: '#ffd97a',
  },
  antidote: {
    name: 'Penawar Rawa',
    icon: '✚',
    hotkey: '4',
    desc: 'Hapus racun/bleed & kebal racun selama 14 detik.',
    priceGold: 24,
    color: '#63e89a',
  },
  smoke_bomb: {
    name: 'Bom Asap',
    icon: '◌',
    hotkey: '5',
    desc: 'Men-stun musuh sekitar & memberi Stealth selama 4 detik.',
    priceGold: 42,
    color: '#9ec5d6',
  },
};

export const BUFF_META: Record<BuffKind, { name: string; icon: string; color: string }> = {
  might: { name: 'Murka', icon: '▲', color: '#ff9d47' },
  haste: { name: 'Cepat', icon: '»', color: '#6df5eb' },
  regen: { name: 'Pulih', icon: '✚', color: '#67e89c' },
  ward: { name: 'Perisai', icon: '⛨', color: '#58e296' },
  antidote: { name: 'Kebal', icon: '◈', color: '#8af5be' },
  stealth: { name: 'Asap', icon: '◌', color: '#a8b8c8' },
  poison: { name: 'Racun', icon: '☠', color: '#78e86b' },
  bleed: { name: 'Berdarah', icon: '❣', color: '#f05656' },
  slow: { name: 'Lambat', icon: '≈', color: '#78b8ff' },
  burn: { name: 'Terbakar', icon: '✦', color: '#ff8a42' },
  frost: { name: 'Beku', icon: '❄', color: '#7ee6ff' },
  stun: { name: 'Stun', icon: '★', color: '#ffd97a' },
  vulnerable: { name: 'Rentan', icon: '!', color: '#ff70a6' },
};

export const DIFFICULTY_META: Record<
  DifficultyMode,
  { label: string; enemyHpMult: number; enemyDmgMult: number; goldMult: number; rarityBonus: number; desc: string }
> = {
  normal: {
    label: 'Normal',
    enemyHpMult: 1,
    enemyDmgMult: 1,
    goldMult: 1,
    rarityBonus: 0,
    desc: 'Seimbang untuk penjelajah pertama.',
  },
  veteran: {
    label: 'Veteran',
    enemyHpMult: 1.32,
    enemyDmgMult: 1.25,
    goldMult: 1.35,
    rarityBonus: 0.25,
    desc: 'Monster lebih kuat, loot & Gold lebih tinggi.',
  },
  nightmare: {
    label: 'Nightmare',
    enemyHpMult: 1.68,
    enemyDmgMult: 1.55,
    goldMult: 1.85,
    rarityBonus: 0.6,
    desc: 'Kiki Forest tanpa ampun — peluang Legendary tinggi!',
  },
};

export const ELITE_META: Record<
  EliteModifier,
  { label: string; color: string; hpMult: number; dmgMult: number; speedMult: number }
> = {
  frenzied: { label: 'Frenzied', color: '#ff6464', hpMult: 1.4, dmgMult: 1.22, speedMult: 1.3 },
  venomous: { label: 'Venomous', color: '#72eb76', hpMult: 1.5, dmgMult: 1.15, speedMult: 1.05 },
  armored: { label: 'Armored', color: '#ffd257', hpMult: 2.0, dmgMult: 1.15, speedMult: 0.92 },
  vampiric: { label: 'Vampiric', color: '#c485ff', hpMult: 1.6, dmgMult: 1.2, speedMult: 1.08 },
};

export const WEAPON_TIERS: WeaponTierConfig[] = [
  {
    tier: 0,
    name: 'Pisau Pemotong Kayu',
    desc: 'Pisau saku andalan Nathaniel saat tersesat. Ringan, namun jangkauannya pendek.',
    damage: 18,
    range: 66,
    arc: Math.PI * 0.68,
    cooldown: 0.33,
    critChance: 0.08,
    shardCost: 0,
    essenceCost: 0,
    color: '#d9d4c7',
  },
  {
    tier: 1,
    name: 'Kapak Besi Berkarat',
    desc: 'Ditempa ulang dari besi penjaga hutan. Ayunan berat dengan damage tinggi.',
    damage: 30,
    range: 78,
    arc: Math.PI * 0.78,
    cooldown: 0.35,
    critChance: 0.12,
    shardCost: 45,
    essenceCost: 0,
    color: '#e5a86b',
  },
  {
    tier: 2,
    name: 'Pedang Taring Bulan',
    desc: 'Bilah perak dingin yang memotong kabut rawa dan memperluas busur tebasan.',
    damage: 44,
    range: 90,
    arc: Math.PI * 0.85,
    cooldown: 0.29,
    critChance: 0.18,
    shardCost: 95,
    essenceCost: 1,
    color: '#7ee6e8',
  },
  {
    tier: 3,
    name: 'Tombak Fajar Kiki',
    desc: 'Senjata suci berlumur cahaya mentari pertama. Menghancurkan kulit terkeras sekalipun.',
    damage: 64,
    range: 104,
    arc: Math.PI * 0.9,
    cooldown: 0.26,
    critChance: 0.25,
    shardCost: 165,
    essenceCost: 2,
    color: '#ffd97a',
  },
];

export const ARMOR_TIERS: ArmorTierConfig[] = [
  {
    tier: 0,
    name: 'Jaket Lapuk',
    desc: 'Jaket perjalanan tipis. Cukup menahan angin malam, namun lemah terhadap cakaran.',
    maxHpBonus: 0,
    defense: 0,
    poisonResist: 0,
    shardCost: 0,
    essenceCost: 0,
    color: '#6b7e73',
  },
  {
    tier: 1,
    name: 'Mantel Kulit Penjelajah',
    desc: 'Kulit tebal tahan goresan duri dan taring monster hutan.',
    maxHpBonus: 40,
    defense: 4,
    poisonResist: 0.2,
    shardCost: 40,
    essenceCost: 0,
    color: '#9c734c',
  },
  {
    tier: 2,
    name: 'Zirah Anyaman Kayu',
    desc: 'Lapisan serat pohon kuno yang meredam kabut racun rawa secara signifikan.',
    maxHpBonus: 85,
    defense: 8,
    poisonResist: 0.5,
    shardCost: 90,
    essenceCost: 1,
    color: '#5fa378',
  },
  {
    tier: 3,
    name: 'Pelindung Abadi Kiki',
    desc: 'Diberkahi sisa cahaya pelindung hutan. Pertahanan tertinggi Nathaniel.',
    maxHpBonus: 140,
    defense: 13,
    poisonResist: 0.72,
    shardCost: 155,
    essenceCost: 2,
    color: '#b894ff',
  },
];

export const MAX_FORGE_LEVEL = 5;

export const SKILL_CONFIGS: SkillConfig[] = [
  {
    id: 'slashWave',
    name: 'Tebasan Gelombang',
    kind: 'active',
    hotkey: 'Q',
    desc: 'Melepas gelombang tebasan energi jarak menengah yang menembus monster.',
    maxLevel: 5,
    baseCooldown: 4.5,
    baseCost: 25,
    costStep: 22,
  },
  {
    id: 'lanternFlare',
    name: 'Suar Lentera',
    kind: 'active',
    hotkey: 'E',
    desc: 'Ledakan cahaya yang men-stun monster, membuka kabut gelap, dan menyingkap Vespera.',
    maxLevel: 5,
    baseCooldown: 8,
    baseCost: 30,
    costStep: 26,
  },
  {
    id: 'ironWard',
    name: 'Perisai Akar',
    kind: 'active',
    hotkey: 'R',
    desc: 'Pelindung sementara: kurangi 60% damage masuk & dorong mundur musuh sekitar.',
    maxLevel: 5,
    baseCooldown: 11,
    baseCost: 35,
    costStep: 28,
  },
  {
    id: 'quickStep',
    name: 'Langkah Ringan',
    kind: 'passive',
    desc: 'Meningkatkan kecepatan gerak & memangkas cooldown Dash.',
    maxLevel: 4,
    baseCost: 22,
    costStep: 20,
  },
  {
    id: 'huntersInstinct',
    name: 'Insting Pemburu',
    kind: 'passive',
    desc: 'Meningkatkan Critical Hit, Forest Shards, & Gold dari monster.',
    maxLevel: 4,
    baseCost: 24,
    costStep: 24,
  },
  {
    id: 'hearthWarmth',
    name: 'Hawa Api Unggun',
    kind: 'passive',
    desc: 'Memperluas cahaya lentera, memperhemat minyak, & memperkuat ramuan.',
    maxLevel: 4,
    baseCost: 20,
    costStep: 22,
  },
];

export const ENEMY_BASE_STATS: Record<
  EnemyKind,
  {
    name: string;
    radius: number;
    hp: number;
    damage: number;
    speed: number;
    shardReward: number;
    goldReward: number;
    aggroRange: number;
    color: string;
    accent: string;
  }
> = {
  mossStalker: {
    name: 'Moss Stalker',
    radius: 17,
    hp: 48,
    damage: 11,
    speed: 118,
    shardReward: 12,
    goldReward: 14,
    aggroRange: 270,
    color: '#345740',
    accent: '#9cf596',
  },
  sporeBeetle: {
    name: 'Spore Beetle',
    radius: 15,
    hp: 38,
    damage: 13,
    speed: 88,
    shardReward: 14,
    goldReward: 16,
    aggroRange: 290,
    color: '#5a3f57',
    accent: '#f0b86e',
  },
  thornArcher: {
    name: 'Thorn Archer',
    radius: 16,
    hp: 44,
    damage: 15,
    speed: 102,
    shardReward: 16,
    goldReward: 20,
    aggroRange: 340,
    color: '#3f4a31',
    accent: '#d9eb7a',
  },
  mireLeaper: {
    name: 'Mire Leaper',
    radius: 18,
    hp: 68,
    damage: 17,
    speed: 134,
    shardReward: 18,
    goldReward: 22,
    aggroRange: 300,
    color: '#2c5459',
    accent: '#6cf0eb',
  },
  lanternWisp: {
    name: 'Lantern Wisp',
    radius: 14,
    hp: 52,
    damage: 15,
    speed: 98,
    shardReward: 20,
    goldReward: 24,
    aggroRange: 340,
    color: '#264257',
    accent: '#82f6ff',
  },
  forestShaman: {
    name: 'Forest Shaman',
    radius: 18,
    hp: 76,
    damage: 16,
    speed: 86,
    shardReward: 24,
    goldReward: 28,
    aggroRange: 320,
    color: '#2b3e39',
    accent: '#78ffb8',
  },
  barkSentinel: {
    name: 'Bark Sentinel',
    radius: 23,
    hp: 118,
    damage: 24,
    speed: 84,
    shardReward: 26,
    goldReward: 32,
    aggroRange: 290,
    color: '#4e3b2e',
    accent: '#e08952',
  },
  blightBrute: {
    name: 'Blight Brute',
    radius: 25,
    hp: 145,
    damage: 27,
    speed: 90,
    shardReward: 30,
    goldReward: 38,
    aggroRange: 285,
    color: '#452834',
    accent: '#ff6e7e',
  },
  shadowHusk: {
    name: 'Shadow Husk',
    radius: 16,
    hp: 78,
    damage: 21,
    speed: 144,
    shardReward: 24,
    goldReward: 28,
    aggroRange: 330,
    color: '#261c36',
    accent: '#c38bff',
  },
  mimic: {
    name: 'Mimic',
    radius: 21,
    hp: 120,
    damage: 25,
    speed: 140,
    shardReward: 32,
    goldReward: 75,
    aggroRange: 420,
    color: '#6e4526',
    accent: '#ffcf5c',
  },
};

export const BASE_PLAYER_HP = 100;
export const BASE_MOVE_SPEED = 228;
export const BASE_DASH_COOLDOWN = 1.35;
export const DASH_DURATION = 0.19;
export const DASH_SPEED = 630;
export const BASE_LANTERN_RADIUS = 300;
export const BASE_POTION_HEAL = 48;
export const PARRY_DURATION = 0.34;
export const PARRY_COOLDOWN = 1.15;
export const LANTERN_OIL_DRAIN_PER_SEC = 0.72;
export const DEATH_SHARD_PENALTY = 0.1;
export const SHOP_REROLL_BASE_COST = 28;
export const MAX_INVENTORY_SIZE = 24;
