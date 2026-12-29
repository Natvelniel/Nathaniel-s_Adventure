import { clamp, dist } from './combat';
import { hasStatus } from './effects';
import { spawnEnemy } from './levels';
import type {
  BossEntity,
  DifficultyMode,
  EnemyEntity,
  PlayerState,
  Projectile,
  TelegraphZone,
  Vec2,
} from './types';

let uidCounter = 1;
const nextId = (prefix: string) => `${prefix}-${uidCounter++}`;

export interface AIContext {
  player: PlayerState;
  enemies: EnemyEntity[];
  boss: BossEntity | null;
  telegraphs: TelegraphZone[];
  projectiles: Projectile[];
  arenaCenter: Vec2;
  arenaRadius: number;
  difficulty: DifficultyMode;
  dt: number;
  onSound: (name: string) => void;
  onBossHint: (text: string) => void;
  onSpawnAdd: (e: EnemyEntity) => void;
  onHealVfx: (x: number, y: number) => void;
}

export function updateEnemiesAI(ctx: AIContext): void {
  const { player, enemies, telegraphs, projectiles, dt, onSound, onHealVfx } = ctx;
  const playerStealthed = hasStatus(player.effects, 'stealth');

  for (const e of enemies) {
    if (e.hitFlashTimer > 0) e.hitFlashTimer -= dt;
    if (e.stunTimer > 0 || hasStatus(e.effects, 'stun')) {
      if (e.stunTimer > 0) e.stunTimer -= dt;
      e.state = 'stunned';
      e.vx *= 0.85;
      e.vy *= 0.85;
      continue;
    } else if (e.state === 'stunned') {
      e.state = 'idle';
    }

    const slowMult = hasStatus(e.effects, 'frost') ? 0.55 : 1;
    const d = dist(e.x, e.y, player.x, player.y);
    const angle = Math.atan2(player.y - e.y, player.x - e.x);
    e.facing = angle;
    const nearCampSafe = player.y > 1560 && Math.abs(player.x - ctx.arenaCenter.x) < 220;

    // Shaman heals nearby wounded allies
    if (e.kind === 'forestShaman' && e.healCooldown !== undefined) {
      e.healCooldown -= dt;
      if (e.healCooldown <= 0 && d < 360) {
        let healed = false;
        for (const ally of enemies) {
          if (ally.hp < ally.maxHp && dist(e.x, e.y, ally.x, ally.y) < 220) {
            ally.hp = Math.min(ally.maxHp, ally.hp + Math.round(ally.maxHp * 0.22));
            onHealVfx(ally.x, ally.y);
            healed = true;
          }
        }
        if (healed) {
          e.healCooldown = 4.6;
          onSound('potion');
        }
      }
    }

    if (playerStealthed || nearCampSafe) {
      e.state = 'idle';
    }

    if (e.state === 'idle') {
      e.patrolPhase += dt * 1.1;
      e.vx = Math.cos(e.patrolPhase) * 20 * slowMult;
      e.vy = Math.sin(e.patrolPhase * 0.8) * 16 * slowMult;
      if (!playerStealthed && !nearCampSafe && d < e.aggroRange) {
        e.state = 'chase';
      }
      continue;
    }

    if (e.state === 'chase') {
      const stopDist =
        e.kind === 'thornArcher'
          ? 240
          : e.kind === 'lanternWisp' || e.kind === 'sporeBeetle' || e.kind === 'forestShaman'
            ? 200
            : e.kind === 'mireLeaper'
              ? 145
              : e.kind === 'barkSentinel' || e.kind === 'blightBrute'
                ? 72
                : 54;

      if (d > stopDist) {
        e.vx = Math.cos(angle) * e.speed * slowMult;
        e.vy = Math.sin(angle) * e.speed * slowMult;
      } else {
        e.vx *= 0.7;
        e.vy *= 0.7;
        e.state = 'windup';
        e.attackTarget = { x: player.x, y: player.y };
        e.stateTimer =
          e.kind === 'barkSentinel' || e.kind === 'blightBrute'
            ? 0.68
            : e.kind === 'mireLeaper'
              ? 0.55
              : e.kind === 'thornArcher'
                ? 0.52
                : 0.44;

        if (e.kind === 'barkSentinel' || e.kind === 'blightBrute') {
          telegraphs.push({
            id: nextId('tel'),
            kind: 'circle',
            x: player.x,
            y: player.y,
            radius: e.kind === 'blightBrute' ? 70 : 62,
            timer: 0,
            duration: e.stateTimer,
            damage: e.damage,
            color: e.kind === 'blightBrute' ? '#ff556e' : '#ff7d52',
            source: 'enemy',
            triggered: false,
            detonateLife: 0.2,
            appliesEffect: e.kind === 'blightBrute' ? 'bleed' : undefined,
          });
        } else if (e.kind === 'mireLeaper') {
          telegraphs.push({
            id: nextId('tel'),
            kind: 'circle',
            x: player.x,
            y: player.y,
            radius: 44,
            timer: 0,
            duration: 0.55,
            damage: e.damage,
            color: '#5ad2d4',
            source: 'enemy',
            triggered: false,
            detonateLife: 0.18,
          });
        }
      }
      continue;
    }

    if (e.state === 'windup') {
      e.vx *= 0.75;
      e.vy *= 0.75;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.state = 'attack';
        e.stateTimer = 0.22;
        if (
          e.kind === 'sporeBeetle' ||
          e.kind === 'lanternWisp' ||
          e.kind === 'thornArcher' ||
          e.kind === 'forestShaman'
        ) {
          const speed =
            e.kind === 'thornArcher' ? 350 : e.kind === 'lanternWisp' ? 280 : 215;
          const color =
            e.kind === 'thornArcher'
              ? '#e3f57d'
              : e.kind === 'forestShaman'
                ? '#6effb5'
                : e.kind === 'lanternWisp'
                  ? '#7cf7ff'
                  : '#f5b867';
          const count = e.kind === 'sporeBeetle' ? 3 : 1;
          for (let i = 0; i < count; i++) {
            const spread = count === 1 ? 0 : (i - 1) * 0.28;
            projectiles.push({
              id: nextId('eproj'),
              x: e.x,
              y: e.y,
              vx: Math.cos(angle + spread) * speed,
              vy: Math.sin(angle + spread) * speed,
              radius: e.kind === 'thornArcher' ? 6 : 8,
              damage: e.damage,
              life: 2.1,
              color,
              owner: 'enemy',
              appliesEffect:
                e.elite === 'venomous' || e.kind === 'thornArcher'
                  ? 'poison'
                  : undefined,
            });
          }
          onSound('enemyShoot');
        } else if (e.kind === 'mireLeaper' && e.attackTarget) {
          e.x = e.attackTarget.x;
          e.y = e.attackTarget.y;
          onSound('slam');
        } else if (
          e.kind === 'mossStalker' ||
          e.kind === 'shadowHusk' ||
          e.kind === 'mimic'
        ) {
          e.vx = Math.cos(angle) * (e.speed * 2.55 * slowMult);
          e.vy = Math.sin(angle) * (e.speed * 2.55 * slowMult);
          onSound('enemyLunge');
        }
      }
      continue;
    }

    if (e.state === 'attack') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.state = 'recover';
        e.stateTimer = e.kind === 'thornArcher' ? 0.85 : 0.65;
      }
      continue;
    }

    if (e.state === 'recover') {
      e.vx *= 0.8;
      e.vy *= 0.8;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.state = 'chase';
      }
    }
  }
}

export function updateBossAI(ctx: AIContext): void {
  const {
    boss,
    player,
    telegraphs,
    projectiles,
    arenaCenter,
    arenaRadius,
    difficulty,
    dt,
    onSound,
    onBossHint,
    onSpawnAdd,
  } = ctx;
  if (!boss || boss.defeated || boss.state === 'dormant') return;

  if (boss.hitFlashTimer > 0) boss.hitFlashTimer -= dt;
  if (hasStatus(boss.effects, 'stun')) {
    boss.vx *= 0.82;
    boss.vy *= 0.82;
    return;
  }

  if (boss.revealTimer > 0) {
    boss.revealTimer -= dt;
    if (boss.revealTimer <= 0 && boss.kind === 'vespera' && boss.enraged) {
      boss.visible = false;
      boss.shielded = true;
    }
  }

  const hpRatio = boss.hp / boss.maxHp;
  if (boss.phase === 1 && hpRatio <= 0.5) {
    boss.phase = 2;
    boss.enraged = true;
    boss.speed *= 1.18;
    onSound('bossRoar');
    if (boss.kind === 'gnarlroot') {
      onBossHint('Gnarlroot murka! Akar muncul jauh lebih cepat!');
    } else if (boss.kind === 'vespera') {
      boss.visible = false;
      boss.shielded = true;
      onBossHint('Vespera bersembunyi! Nyalakan Lentera Arena (F) atau tekan Suar (E)!');
    } else {
      onBossHint('FASE 2 — Kiki memanggil bayangan & gelombang kejut!');
      onSpawnAdd(spawnEnemy('shadowHusk', arenaCenter.x - 160, arenaCenter.y + 40, nextId('add'), 'frenzied', difficulty));
      onSpawnAdd(spawnEnemy('shadowHusk', arenaCenter.x + 160, arenaCenter.y + 40, nextId('add'), undefined, difficulty));
    }
  }

  const slowMult = hasStatus(boss.effects, 'frost') ? 0.7 : 1;
  const angle = Math.atan2(player.y - boss.y, player.x - boss.x);
  boss.facing = angle;

  if (boss.state === 'chase') {
    const chaseSpeed = (boss.enraged ? boss.speed * 1.12 : boss.speed) * slowMult;
    boss.vx = Math.cos(angle) * chaseSpeed * 0.72;
    boss.vy = Math.sin(angle) * chaseSpeed * 0.72;
    boss.patternCooldown -= dt;

    if (boss.patternCooldown <= 0) {
      boss.vx = 0;
      boss.vy = 0;
      boss.state = 'windup';
      boss.attackPattern = (boss.attackPattern + 1) % 3;

      if (boss.kind === 'gnarlroot') {
        executeGnarlrootWindup(boss, player, telegraphs, arenaCenter, arenaRadius);
      } else if (boss.kind === 'vespera') {
        executeVesperaWindup(boss, player, telegraphs, arenaCenter, arenaRadius, onBossHint);
      } else {
        executeKikiWindup(boss, player, telegraphs, arenaCenter, arenaRadius);
      }
    }
    return;
  }

  if (boss.state === 'windup') {
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      boss.state = 'attack';
      boss.stateTimer = 0.28;
      if (boss.kind === 'gnarlroot') executeGnarlrootFire(boss, player, projectiles, onSound);
      else if (boss.kind === 'vespera') executeVesperaFire(boss, player, projectiles, arenaCenter, arenaRadius, onSound);
      else executeKikiFire(boss, player, projectiles, onSound);
    }
    return;
  }

  if (boss.state === 'attack') {
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      boss.state = 'recover';
      boss.stateTimer = boss.enraged ? 0.45 : 0.75;
    }
    return;
  }

  if (boss.state === 'recover') {
    boss.vx *= 0.85;
    boss.vy *= 0.85;
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      boss.state = 'chase';
      boss.patternCooldown = boss.enraged ? 1.05 : 1.55;
    }
  }
}

function executeGnarlrootWindup(
  boss: BossEntity,
  player: PlayerState,
  telegraphs: TelegraphZone[],
  arenaCenter: Vec2,
  arenaRadius: number
): void {
  if (boss.attackPattern === 0) {
    const count = boss.enraged ? 5 : 3;
    boss.stateTimer = boss.enraged ? 0.78 : 0.92;
    for (let i = 0; i < count; i++) {
      const tx = i === 0 ? player.x : arenaCenter.x + (Math.random() - 0.5) * arenaRadius * 1.3;
      const ty = i === 0 ? player.y : arenaCenter.y + (Math.random() - 0.5) * arenaRadius * 1.2;
      telegraphs.push({
        id: nextId('btel'),
        kind: 'circle',
        x: clamp(tx, arenaCenter.x - arenaRadius + 40, arenaCenter.x + arenaRadius - 40),
        y: clamp(ty, arenaCenter.y - arenaRadius + 40, arenaCenter.y + arenaRadius - 40),
        radius: 68,
        timer: 0,
        duration: boss.stateTimer,
        damage: boss.damage,
        color: '#e65a3c',
        source: 'boss',
        triggered: false,
        detonateLife: 0.25,
        appliesEffect: 'bleed',
      });
    }
  } else if (boss.attackPattern === 1) {
    boss.stateTimer = 0.78;
    telegraphs.push({
      id: nextId('btel'),
      kind: 'circle',
      x: boss.x,
      y: boss.y,
      radius: 145,
      timer: 0,
      duration: 0.78,
      damage: boss.damage + 6,
      color: '#ff4e4e',
      source: 'boss',
      triggered: false,
      detonateLife: 0.26,
    });
  } else {
    boss.stateTimer = 0.65;
  }
}

function executeGnarlrootFire(
  boss: BossEntity,
  player: PlayerState,
  projectiles: Projectile[],
  onSound: (name: string) => void
): void {
  if (boss.attackPattern === 2) {
    const baseAngle = Math.atan2(player.y - boss.y, player.x - boss.x);
    const count = boss.enraged ? 7 : 5;
    for (let i = 0; i < count; i++) {
      const a = baseAngle + (i - (count - 1) / 2) * 0.24;
      projectiles.push({
        id: nextId('bproj'),
        x: boss.x,
        y: boss.y,
        vx: Math.cos(a) * 265,
        vy: Math.sin(a) * 265,
        radius: 10,
        damage: Math.round(boss.damage * 0.8),
        life: 2.3,
        color: '#7ef078',
        owner: 'enemy',
        appliesEffect: 'poison',
      });
    }
    onSound('enemyShoot');
  } else {
    onSound('slam');
  }
}

function executeVesperaWindup(
  boss: BossEntity,
  player: PlayerState,
  telegraphs: TelegraphZone[],
  _arenaCenter: Vec2,
  _arenaRadius: number,
  onBossHint: (text: string) => void
): void {
  if (boss.attackPattern === 0) {
    boss.stateTimer = 0.75;
    telegraphs.push({
      id: nextId('btel'),
      kind: 'circle',
      x: player.x,
      y: player.y,
      radius: 82,
      timer: 0,
      duration: 0.75,
      damage: boss.damage,
      color: '#5ad2d4',
      source: 'boss',
      triggered: false,
      detonateLife: 0.22,
      appliesEffect: 'slow',
    });
  } else if (boss.attackPattern === 1) {
    boss.stateTimer = 0.65;
    if (boss.revealTimer <= 0 && !boss.visible) {
      onBossHint('Gunakan Lentera Arena (F) atau skill Suar (E) untuk menyingkap Vespera!');
    }
  } else {
    boss.stateTimer = 0.78;
    const angle = Math.atan2(player.y - boss.y, player.x - boss.x);
    telegraphs.push({
      id: nextId('btel'),
      kind: 'line',
      x: boss.x,
      y: boss.y,
      endX: boss.x + Math.cos(angle) * 420,
      endY: boss.y + Math.sin(angle) * 420,
      radius: 26,
      width: 44,
      timer: 0,
      duration: 0.78,
      damage: boss.damage + 4,
      color: '#6df0ff',
      source: 'boss',
      triggered: false,
      detonateLife: 0.22,
    });
  }
}

function executeVesperaFire(
  boss: BossEntity,
  player: PlayerState,
  projectiles: Projectile[],
  arenaCenter: Vec2,
  arenaRadius: number,
  onSound: (name: string) => void
): void {
  if (boss.attackPattern === 0) {
    const a = Math.random() * Math.PI * 2;
    const r = 90 + Math.random() * (arenaRadius - 150);
    boss.x = arenaCenter.x + Math.cos(a) * r;
    boss.y = arenaCenter.y + Math.sin(a) * r;
    if (boss.enraged && boss.revealTimer <= 0) {
      boss.visible = false;
      boss.shielded = true;
    }
    onSound('teleport');
  } else if (boss.attackPattern === 1) {
    const count = boss.enraged ? 12 : 8;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.atan2(player.y - boss.y, player.x - boss.x);
      projectiles.push({
        id: nextId('bproj'),
        x: boss.x,
        y: boss.y,
        vx: Math.cos(a) * 245,
        vy: Math.sin(a) * 245,
        radius: 9,
        damage: Math.round(boss.damage * 0.78),
        life: 2.5,
        color: '#6ef2f2',
        owner: 'enemy',
      });
    }
    onSound('enemyShoot');
  } else {
    onSound('slam');
  }
}

function executeKikiWindup(
  boss: BossEntity,
  player: PlayerState,
  telegraphs: TelegraphZone[],
  arenaCenter: Vec2,
  arenaRadius: number
): void {
  if (boss.attackPattern === 0) {
    const count = boss.enraged ? 6 : 4;
    boss.stateTimer = boss.enraged ? 0.72 : 0.85;
    for (let i = 0; i < count; i++) {
      const tx = i === 0 ? player.x : arenaCenter.x + (Math.random() - 0.5) * arenaRadius * 1.45;
      const ty = i === 0 ? player.y : arenaCenter.y + (Math.random() - 0.5) * arenaRadius * 1.35;
      telegraphs.push({
        id: nextId('btel'),
        kind: 'circle',
        x: clamp(tx, arenaCenter.x - arenaRadius + 40, arenaCenter.x + arenaRadius - 40),
        y: clamp(ty, arenaCenter.y - arenaRadius + 40, arenaCenter.y + arenaRadius - 40),
        radius: 72,
        timer: 0,
        duration: boss.stateTimer,
        damage: boss.damage,
        color: '#b56cff',
        source: 'boss',
        triggered: false,
        detonateLife: 0.24,
        appliesEffect: 'bleed',
      });
    }
  } else if (boss.attackPattern === 1) {
    boss.stateTimer = 0.7;
    const angle = Math.atan2(player.y - boss.y, player.x - boss.x);
    for (const offset of boss.enraged ? [-0.25, 0, 0.25] : [0]) {
      telegraphs.push({
        id: nextId('btel'),
        kind: 'line',
        x: boss.x,
        y: boss.y,
        endX: boss.x + Math.cos(angle + offset) * 440,
        endY: boss.y + Math.sin(angle + offset) * 440,
        radius: 26,
        width: 48,
        timer: 0,
        duration: 0.7,
        damage: boss.damage + 4,
        color: '#e06bff',
        source: 'boss',
        triggered: false,
        detonateLife: 0.24,
      });
    }
  } else {
    boss.stateTimer = 0.6;
  }
}

function executeKikiFire(
  boss: BossEntity,
  player: PlayerState,
  projectiles: Projectile[],
  onSound: (name: string) => void
): void {
  if (boss.attackPattern === 2) {
    const count = boss.enraged ? 14 : 10;
    const base = Math.atan2(player.y - boss.y, player.x - boss.x);
    for (let i = 0; i < count; i++) {
      const a = base + (i / count) * Math.PI * 2;
      projectiles.push({
        id: nextId('bproj'),
        x: boss.x,
        y: boss.y,
        vx: Math.cos(a) * (boss.enraged ? 280 : 240),
        vy: Math.sin(a) * (boss.enraged ? 280 : 240),
        radius: 9,
        damage: Math.round(boss.damage * 0.75),
        life: 2.7,
        color: '#d08aff',
        owner: 'enemy',
      });
    }
    onSound('enemyShoot');
  } else {
    onSound('slam');
  }
}
