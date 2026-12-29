import { HERO_CLASSES } from './heroes';
import { SQUAD_MEMBERS } from './lore';
import type {
  BossEntity,
  CompanionEntity,
  ElementKind,
  EnemyEntity,
  HeroClassId,
  PlayerState,
  Vec2,
} from './types';

export const SQUAD_ORDER: HeroClassId[] = ['fighter', 'archer', 'assassin', 'mage'];
export const SWITCH_COOLDOWN_SEC = 2.6;

export interface TagStrikeSpec {
  element: ElementKind;
  color: string;
  radius: number;
  damageMult: number;
  knockback: number;
  label: string;
}

export function getTagStrikeSpec(heroClass: HeroClassId): TagStrikeSpec {
  switch (heroClass) {
    case 'fighter':
      return {
        element: 'fire',
        color: '#ff8a42',
        radius: 118,
        damageMult: 0.95,
        knockback: 260,
        label: 'EMBER SLAM!',
      };
    case 'archer':
      return {
        element: 'frost',
        color: '#7ee6ff',
        radius: 105,
        damageMult: 0.85,
        knockback: 180,
        label: 'FROST SNAP!',
      };
    case 'assassin':
      return {
        element: 'shadow',
        color: '#c485ff',
        radius: 112,
        damageMult: 1.15,
        knockback: 140,
        label: 'SHADOW BLINK!',
      };
    case 'mage':
      return {
        element: 'volt',
        color: '#ffe169',
        radius: 128,
        damageMult: 1.0,
        knockback: 160,
        label: 'VOLT BURST!',
      };
  }
}

export function createInitialCooldownsByHero(): Record<HeroClassId, { q: number; e: number; r: number }> {
  return {
    fighter: { q: 0, e: 0, r: 0 },
    archer: { q: 0, e: 0, r: 0 },
    assassin: { q: 0, e: 0, r: 0 },
    mage: { q: 0, e: 0, r: 0 },
  };
}

export function createInitialCompanions(activeHero: HeroClassId, origin: Vec2): CompanionEntity[] {
  const others = SQUAD_ORDER.filter((h) => h !== activeHero);
  const offsets: Vec2[] = [
    { x: -46, y: 38 },
    { x: 46, y: 38 },
    { x: 0, y: 66 },
  ];
  return others.map((heroClass, idx) => ({
    id: `comp-${heroClass}`,
    heroClass,
    name: SQUAD_MEMBERS[heroClass].name,
    x: origin.x + offsets[idx].x,
    y: origin.y + offsets[idx].y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    walkCycle: idx * 1.4,
    attackCooldown: 0.8 + idx * 0.35,
    hitFlashTimer: 0,
    switchGlowTimer: 0,
  }));
}

export function swapActiveHero(
  currentHero: HeroClassId,
  targetHero: HeroClassId,
  player: PlayerState,
  companions: CompanionEntity[]
): { swapped: boolean; tagStrike: TagStrikeSpec | null } {
  if (currentHero === targetHero) return { swapped: false, tagStrike: null };

  // Save outgoing hero cooldowns
  player.cooldownsByHero[currentHero] = {
    q: player.skillCooldowns.slashWave,
    e: player.skillCooldowns.lanternFlare,
    r: player.skillCooldowns.ironWard,
  };

  // Load target hero cooldowns
  const nextCd = player.cooldownsByHero[targetHero] ?? { q: 0, e: 0, r: 0 };
  player.skillCooldowns.slashWave = nextCd.q;
  player.skillCooldowns.lanternFlare = nextCd.e;
  player.skillCooldowns.ironWard = nextCd.r;

  // Replace target companion slot with outgoing hero so all 4 stay visible on field
  const compIdx = companions.findIndex((c) => c.heroClass === targetHero);
  if (compIdx !== -1) {
    const comp = companions[compIdx];
    const oldX = comp.x;
    const oldY = comp.y;
    comp.heroClass = currentHero;
    comp.name = SQUAD_MEMBERS[currentHero].name;
    comp.id = `comp-${currentHero}`;
    comp.x = player.x;
    comp.y = player.y;
    comp.switchGlowTimer = 0.55;
    comp.attackCooldown = Math.max(0.7, comp.attackCooldown);

    // Subtle visual glide swap instead of teleport jarring too far
    if (Math.hypot(oldX - player.x, oldY - player.y) < 160) {
      player.x = player.x * 0.72 + oldX * 0.28;
      player.y = player.y * 0.72 + oldY * 0.28;
    }
  }

  player.switchCooldown = SWITCH_COOLDOWN_SEC;
  return { swapped: true, tagStrike: getTagStrikeSpec(targetHero) };
}

export interface CompanionAssistEvent {
  companion: CompanionEntity;
  targetX: number;
  targetY: number;
  element: ElementKind;
  damageMult: number;
  color: string;
}

export function updateCompanionsAI(
  dt: number,
  player: PlayerState,
  companions: CompanionEntity[],
  enemies: EnemyEntity[],
  boss: BossEntity | null,
  worldW: number,
  worldH: number,
  canAssistAttack: boolean
): CompanionAssistEvent[] {
  const assists: CompanionAssistEvent[] = [];

  // Tick off-field hero cooldowns smoothly
  for (const h of SQUAD_ORDER) {
    const cd = player.cooldownsByHero[h];
    if (!cd) continue;
    cd.q = Math.max(0, cd.q - dt);
    cd.e = Math.max(0, cd.e - dt);
    cd.r = Math.max(0, cd.r - dt);
  }

  const backAngle = player.angle + Math.PI;
  companions.forEach((c, idx) => {
    c.hitFlashTimer = Math.max(0, c.hitFlashTimer - dt);
    c.switchGlowTimer = Math.max(0, c.switchGlowTimer - dt);
    c.attackCooldown = Math.max(0, c.attackCooldown - dt);

    // Fan formation behind player's facing angle
    const fanOffset = (idx - 1) * 0.85;
    const distBehind = idx === 1 ? 74 : 58;
    const anchorX = Math.max(60, Math.min(worldW - 60, player.x + Math.cos(backAngle + fanOffset) * distBehind));
    const anchorY = Math.max(60, Math.min(worldH - 60, player.y + Math.sin(backAngle + fanOffset) * distBehind));

    const dx = anchorX - c.x;
    const dy = anchorY - c.y;
    const d = Math.hypot(dx, dy);

    // Teleport gently if separated far (e.g., dash across room / gate)
    if (d > 280) {
      c.x = anchorX;
      c.y = anchorY;
      c.vx = 0;
      c.vy = 0;
    } else if (d > 10) {
      const moveSpd = Math.min(255, d * 4.2);
      c.vx = (dx / d) * moveSpd;
      c.vy = (dy / d) * moveSpd;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.walkCycle += dt * (moveSpd / 160);
      c.angle = Math.atan2(c.vy, c.vx);
    } else {
      c.vx = 0;
      c.vy = 0;
      c.angle = player.angle;
    }

    // Light assist attack (~35% damage, triggers elemental stack) against nearest threat
    if (canAssistAttack && c.attackCooldown <= 0) {
      let target: { x: number; y: number } | null = null;
      let bestDist = 300;
      for (const e of enemies) {
        const ed = Math.hypot(e.x - c.x, e.y - c.y);
        if (ed < bestDist) {
          bestDist = ed;
          target = e;
        }
      }
      if (boss && !boss.defeated && boss.visible) {
        const bd = Math.hypot(boss.x - c.x, boss.y - c.y);
        if (bd < bestDist) {
          target = boss;
        }
      }
      if (target) {
        c.angle = Math.atan2(target.y - c.y, target.x - c.x);
        const hCfg = HERO_CLASSES[c.heroClass];
        c.attackCooldown = c.heroClass === 'assassin' ? 2.1 : c.heroClass === 'archer' ? 2.4 : 2.8;
        assists.push({
          companion: c,
          targetX: target.x,
          targetY: target.y,
          element: hCfg.defaultElement,
          damageMult: 0.35,
          color: hCfg.trimColor,
        });
      }
    }
  });

  return assists;
}
