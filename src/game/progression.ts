import {
  ARMOR_TIERS,
  BASE_DASH_COOLDOWN,
  BASE_LANTERN_RADIUS,
  BASE_MOVE_SPEED,
  BASE_PLAYER_HP,
  BASE_POTION_HEAL,
  MAX_FORGE_LEVEL,
  MAX_INVENTORY_SIZE,
  SKILL_CONFIGS,
  WEAPON_TIERS,
} from './config';
import { hasStatus } from './effects';
import type {
  DerivedPlayerStats,
  EquipmentSlot,
  LootItem,
  PlayerProgression,
  SkillId,
  StatusEffect,
} from './types';

export function createInitialProgression(): PlayerProgression {
  return {
    weaponTier: 0,
    weaponForge: 0,
    armorTier: 0,
    armorForge: 0,
    skills: {
      slashWave: 1,
      lanternFlare: 1,
      ironWard: 1,
      quickStep: 0,
      huntersInstinct: 0,
      hearthWarmth: 0,
    },
    shards: 25,
    gold: 60,
    essence: 0,
    keys: 1,
    potions: 3,
    maxPotions: 3,
    consumables: {
      potion: 3,
      elixir_atk: 1,
      lantern_oil: 1,
      antidote: 1,
      smoke_bomb: 1,
    },
    inventory: [],
    equipped: {
      weapon: null,
      armor: null,
      relic1: null,
      relic2: null,
    },
  };
}

export function getWeaponForgeCost(tier: number, currentForge: number): number {
  return Math.round(18 + tier * 20 + currentForge * (14 + tier * 8));
}

export function getArmorForgeCost(tier: number, currentForge: number): number {
  return Math.round(16 + tier * 18 + currentForge * (12 + tier * 7));
}

export function getSkillUpgradeCost(id: SkillId, currentLevel: number): number {
  const cfg = SKILL_CONFIGS.find((s) => s.id === id);
  if (!cfg) return 9999;
  return cfg.baseCost + currentLevel * cfg.costStep;
}

export function computeDerivedStats(
  prog: PlayerProgression,
  effects: StatusEffect[] = []
): DerivedPlayerStats {
  const weapon = WEAPON_TIERS[Math.min(prog.weaponTier, WEAPON_TIERS.length - 1)];
  const armor = ARMOR_TIERS[Math.min(prog.armorTier, ARMOR_TIERS.length - 1)];
  const quickLv = prog.skills.quickStep ?? 0;
  const hunterLv = prog.skills.huntersInstinct ?? 0;
  const hearthLv = prog.skills.hearthWarmth ?? 0;

  let bonusDmg = 0;
  let bonusCrit = 0;
  let bonusHp = 0;
  let bonusDef = 0;
  let bonusPoisonRes = 0;
  let bonusSpeed = 0;
  let lifesteal = 0;
  let burnChance = 0;
  let frostChance = 0;
  let bleedChance = 0;
  let thorns = 0;
  let goldBonusPct = 0;
  let oilSavePct = 0;

  const gearList = [
    prog.equipped?.weapon,
    prog.equipped?.armor,
    prog.equipped?.relic1,
    prog.equipped?.relic2,
  ];
  for (const item of gearList) {
    if (!item) continue;
    for (const af of item.affixes) {
      if (af.kind === 'damage') bonusDmg += af.value;
      else if (af.kind === 'critChance') bonusCrit += af.value / 100;
      else if (af.kind === 'maxHp') bonusHp += af.value;
      else if (af.kind === 'defense') bonusDef += af.value;
      else if (af.kind === 'poisonResist') bonusPoisonRes += af.value / 100;
      else if (af.kind === 'moveSpeed') bonusSpeed += af.value;
      else if (af.kind === 'lifesteal') lifesteal += af.value / 100;
      else if (af.kind === 'burn') burnChance += af.value / 100;
      else if (af.kind === 'frost') frostChance += af.value / 100;
      else if (af.kind === 'bleed') bleedChance += af.value / 100;
      else if (af.kind === 'thorns') thorns += af.value;
      else if (af.kind === 'goldBonus') goldBonusPct += af.value / 100;
      else if (af.kind === 'lanternOilSave') oilSavePct += af.value / 100;
    }
  }

  let damage = weapon.damage + prog.weaponForge * (4 + weapon.tier * 2) + bonusDmg;
  let critChance = weapon.critChance + hunterLv * 0.06 + bonusCrit;
  let moveSpeed = BASE_MOVE_SPEED + quickLv * 18 + bonusSpeed;

  if (hasStatus(effects, 'might')) {
    damage = Math.round(damage * 1.35);
    critChance += 0.15;
  }
  if (hasStatus(effects, 'haste')) {
    moveSpeed = Math.round(moveSpeed * 1.25);
  }
  if (hasStatus(effects, 'slow')) {
    moveSpeed = Math.round(moveSpeed * 0.65);
  }

  return {
    maxHp: BASE_PLAYER_HP + armor.maxHpBonus + prog.armorForge * 12 + bonusHp,
    damage: Math.max(1, damage),
    range: weapon.range,
    arc: weapon.arc,
    attackCooldown: Math.max(0.17, weapon.cooldown - prog.weaponForge * 0.012),
    critChance: Math.min(0.8, critChance),
    defense: armor.defense + Math.floor(prog.armorForge * 0.9) + bonusDef,
    poisonResist: Math.min(0.88, armor.poisonResist + prog.armorForge * 0.02 + bonusPoisonRes),
    moveSpeed,
    dashCooldown: Math.max(0.65, BASE_DASH_COOLDOWN - quickLv * 0.16),
    shardMultiplier: 1 + hunterLv * 0.22 + goldBonusPct,
    goldMultiplier: 1 + hunterLv * 0.2 + goldBonusPct,
    potionHeal: BASE_POTION_HEAL + hearthLv * 18,
    lanternRadius: BASE_LANTERN_RADIUS + hearthLv * 32,
    lifesteal: Math.min(0.35, lifesteal),
    burnChance: Math.min(0.85, burnChance),
    frostChance: Math.min(0.85, frostChance),
    bleedChance: Math.min(0.85, bleedChance),
    thorns,
    oilDrainMultiplier: Math.max(0.3, 1 - hearthLv * 0.12 - oilSavePct),
  };
}

export function addItemToInventory(prog: PlayerProgression, item: LootItem): boolean {
  if (prog.inventory.length >= MAX_INVENTORY_SIZE) return false;
  prog.inventory.push(item);
  return true;
}

export function equipItem(
  prog: PlayerProgression,
  itemId: string,
  targetSlot?: EquipmentSlot
): { ok: boolean; reason?: string } {
  const idx = prog.inventory.findIndex((i) => i.id === itemId);
  if (idx < 0) return { ok: false, reason: 'Item tidak ada di tas.' };
  const item = prog.inventory[idx];

  let slot: EquipmentSlot;
  if (item.slot === 'weapon') slot = 'weapon';
  else if (item.slot === 'armor') slot = 'armor';
  else if (targetSlot === 'relic1' || targetSlot === 'relic2') slot = targetSlot;
  else slot = prog.equipped.relic1 === null ? 'relic1' : 'relic2';

  const prev = prog.equipped[slot];
  prog.inventory.splice(idx, 1);
  if (prev) prog.inventory.push(prev);
  prog.equipped[slot] = item;
  return { ok: true };
}

export function unequipItem(prog: PlayerProgression, slot: EquipmentSlot): boolean {
  const item = prog.equipped[slot];
  if (!item || prog.inventory.length >= MAX_INVENTORY_SIZE) return false;
  prog.equipped[slot] = null;
  prog.inventory.push(item);
  return true;
}

export function sellInventoryItem(prog: PlayerProgression, itemId: string): { ok: boolean; gold?: number } {
  const idx = prog.inventory.findIndex((i) => i.id === itemId);
  if (idx < 0) return { ok: false };
  const item = prog.inventory.splice(idx, 1)[0];
  prog.gold += item.sellValue;
  return { ok: true, gold: item.sellValue };
}

export function buyNextWeaponTier(prog: PlayerProgression): { ok: boolean; reason?: string } {
  const nextTier = prog.weaponTier + 1;
  if (nextTier >= WEAPON_TIERS.length) return { ok: false, reason: 'Sudah tier tertinggi.' };
  const cfg = WEAPON_TIERS[nextTier];
  if (prog.shards < cfg.shardCost) return { ok: false, reason: 'Forest Shards kurang.' };
  if (prog.essence < cfg.essenceCost) return { ok: false, reason: 'Boss Essence kurang.' };

  prog.shards -= cfg.shardCost;
  prog.essence -= cfg.essenceCost;
  prog.weaponTier = nextTier;
  prog.weaponForge = 0;
  return { ok: true };
}

export function forgeWeapon(prog: PlayerProgression): { ok: boolean; reason?: string } {
  if (prog.weaponForge >= MAX_FORGE_LEVEL) return { ok: false, reason: 'Tempa maksimal.' };
  const cost = getWeaponForgeCost(prog.weaponTier, prog.weaponForge);
  if (prog.shards < cost) return { ok: false, reason: 'Forest Shards kurang.' };
  prog.shards -= cost;
  prog.weaponForge += 1;
  return { ok: true };
}

export function buyNextArmorTier(prog: PlayerProgression): { ok: boolean; reason?: string } {
  const nextTier = prog.armorTier + 1;
  if (nextTier >= ARMOR_TIERS.length) return { ok: false, reason: 'Sudah tier tertinggi.' };
  const cfg = ARMOR_TIERS[nextTier];
  if (prog.shards < cfg.shardCost) return { ok: false, reason: 'Forest Shards kurang.' };
  if (prog.essence < cfg.essenceCost) return { ok: false, reason: 'Boss Essence kurang.' };

  prog.shards -= cfg.shardCost;
  prog.essence -= cfg.essenceCost;
  prog.armorTier = nextTier;
  prog.armorForge = 0;
  return { ok: true };
}

export function forgeArmor(prog: PlayerProgression): { ok: boolean; reason?: string } {
  if (prog.armorForge >= MAX_FORGE_LEVEL) return { ok: false, reason: 'Penguatan maksimal.' };
  const cost = getArmorForgeCost(prog.armorTier, prog.armorForge);
  if (prog.shards < cost) return { ok: false, reason: 'Forest Shards kurang.' };
  prog.shards -= cost;
  prog.armorForge += 1;
  return { ok: true };
}

export function upgradeSkill(prog: PlayerProgression, id: SkillId): { ok: boolean; reason?: string } {
  const cfg = SKILL_CONFIGS.find((s) => s.id === id);
  if (!cfg) return { ok: false, reason: 'Skill tidak ditemukan.' };
  const cur = prog.skills[id] ?? 0;
  if (cur >= cfg.maxLevel) return { ok: false, reason: 'Skill sudah maksimal.' };
  const cost = getSkillUpgradeCost(id, cur);
  if (prog.shards < cost) return { ok: false, reason: 'Forest Shards kurang.' };

  prog.shards -= cost;
  prog.skills[id] = cur + 1;
  if (id === 'hearthWarmth') {
    prog.maxPotions = 3 + Math.min(3, prog.skills.hearthWarmth);
    prog.consumables.potion = Math.min(prog.maxPotions + 4, (prog.consumables.potion ?? 0) + 1);
    prog.potions = prog.consumables.potion;
  }
  return { ok: true };
}
