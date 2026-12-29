import type {
  ArmorTierConfig,
  EnemyKind,
  RuneSymbol,
  SkillConfig,
  WeaponTierConfig,
} from './types';

export const RUNE_META: Record<RuneSymbol, { glyph: string; name: string; color: string }> = {
  moon: { glyph: '☽', name: 'Bulan', color: '#7ee6e8' },
  root: { glyph: '⌘', name: 'Akar', color: '#6fd48e' },
  fire: { glyph: '✦', name: 'Api', color: '#ffbe59' },
};

export const WEAPON_TIERS: WeaponTierConfig[] = [
  {
    tier: 0,
    name: 'Pisau Pemotong Kayu',
    desc: 'Pisau saku andalan Nathaniel saat tersesat. Ringan, namun jangkauannya pendek.',
    damage: 18,
    range: 64,
    arc: Math.PI * 0.68,
    cooldown: 0.34,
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
    range: 76,
    arc: Math.PI * 0.78,
    cooldown: 0.36,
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
    range: 88,
    arc: Math.PI * 0.85,
    cooldown: 0.3,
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
    range: 102,
    arc: Math.PI * 0.9,
    cooldown: 0.27,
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
    desc: 'Ledakan cahaya yang men-stun monster, membuka kabut gelap, dan menyingkap wujud Vespera.',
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
    desc: 'Membentuk pelindung sementara yang mengurangi 60% damage masuk & mendorong musuh.',
    maxLevel: 5,
    baseCooldown: 11,
    baseCost: 35,
    costStep: 28,
  },
  {
    id: 'quickStep',
    name: 'Langkah Ringan',
    kind: 'passive',
    desc: 'Mempercepat kecepatan gerak & memangkas waktu tunggu Dash.',
    maxLevel: 4,
    baseCost: 22,
    costStep: 20,
  },
  {
    id: 'huntersInstinct',
    name: 'Insting Pemburu',
    kind: 'passive',
    desc: 'Meningkatkan peluang Critical Hit dan jumlah Forest Shards dari monster.',
    maxLevel: 4,
    baseCost: 24,
    costStep: 24,
  },
  {
    id: 'hearthWarmth',
    name: 'Hawa Api Unggun',
    kind: 'passive',
    desc: 'Memperluas cahaya lentera, memperbesar efek ramuan, & menambah kuota ramuan.',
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
    aggroRange: number;
    color: string;
    accent: string;
  }
> = {
  mossStalker: {
    name: 'Moss Stalker',
    radius: 17,
    hp: 46,
    damage: 11,
    speed: 118,
    shardReward: 12,
    aggroRange: 270,
    color: '#345740',
    accent: '#9cf596',
  },
  sporeBeetle: {
    name: 'Spore Beetle',
    radius: 15,
    hp: 36,
    damage: 14,
    speed: 88,
    shardReward: 14,
    aggroRange: 290,
    color: '#5a3f57',
    accent: '#f0b86e',
  },
  mireLeaper: {
    name: 'Mire Leaper',
    radius: 18,
    hp: 68,
    damage: 17,
    speed: 132,
    shardReward: 18,
    aggroRange: 300,
    color: '#2c5459',
    accent: '#6cf0eb',
  },
  lanternWisp: {
    name: 'Lantern Wisp',
    radius: 14,
    hp: 52,
    damage: 15,
    speed: 96,
    shardReward: 20,
    aggroRange: 340,
    color: '#264257',
    accent: '#82f6ff',
  },
  barkSentinel: {
    name: 'Bark Sentinel',
    radius: 23,
    hp: 115,
    damage: 24,
    speed: 84,
    shardReward: 26,
    aggroRange: 290,
    color: '#4e3b2e',
    accent: '#e08952',
  },
  shadowHusk: {
    name: 'Shadow Husk',
    radius: 16,
    hp: 78,
    damage: 21,
    speed: 142,
    shardReward: 24,
    aggroRange: 330,
    color: '#261c36',
    accent: '#c38bff',
  },
};

export const BASE_PLAYER_HP = 100;
export const BASE_MOVE_SPEED = 225;
export const BASE_DASH_COOLDOWN = 1.4;
export const DASH_DURATION = 0.19;
export const DASH_SPEED = 620;
export const BASE_LANTERN_RADIUS = 300;
export const BASE_POTION_HEAL = 46;
export const DEATH_SHARD_PENALTY = 0.1;
