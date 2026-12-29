import {
  ARMOR_TIERS,
  BASE_DASH_COOLDOWN,
  BASE_LANTERN_RADIUS,
  BASE_MOVE_SPEED,
  BASE_PLAYER_HP,
  BASE_POTION_HEAL,
  MAX_FORGE_LEVEL,
  SKILL_CONFIGS,
  WEAPON_TIERS,
} from './config';
import type { DerivedPlayerStats, PlayerProgression, SkillId } from './types';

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
    shards: 20,
    essence: 0,
    potions: 3,
    maxPotions: 3,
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

export function computeDerivedStats(prog: PlayerProgression): DerivedPlayerStats {
  const weapon = WEAPON_TIERS[Math.min(prog.weaponTier, WEAPON_TIERS.length - 1)];
  const armor = ARMOR_TIERS[Math.min(prog.armorTier, ARMOR_TIERS.length - 1)];
  const quickLv = prog.skills.quickStep ?? 0;
  const hunterLv = prog.skills.huntersInstinct ?? 0;
  const hearthLv = prog.skills.hearthWarmth ?? 0;

  return {
    maxHp: BASE_PLAYER_HP + armor.maxHpBonus + prog.armorForge * 12,
    damage: weapon.damage + prog.weaponForge * (4 + weapon.tier * 2),
    range: weapon.range,
    arc: weapon.arc,
    attackCooldown: Math.max(0.18, weapon.cooldown - prog.weaponForge * 0.012),
    critChance: Math.min(0.65, weapon.critChance + hunterLv * 0.06),
    defense: armor.defense + Math.floor(prog.armorForge * 0.9),
    poisonResist: Math.min(0.82, armor.poisonResist + prog.armorForge * 0.02),
    moveSpeed: BASE_MOVE_SPEED + quickLv * 18,
    dashCooldown: Math.max(0.68, BASE_DASH_COOLDOWN - quickLv * 0.16),
    shardMultiplier: 1 + hunterLv * 0.22,
    potionHeal: BASE_POTION_HEAL + hearthLv * 18,
    lanternRadius: BASE_LANTERN_RADIUS + hearthLv * 34,
  };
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
    prog.potions = Math.min(prog.maxPotions, prog.potions + 1);
  }
  return { ok: true };
}
