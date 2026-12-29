import type { BossEntity, BossKind, DifficultyMode, DungeonId, EnemyKind, LevelDefinition, Vec2 } from './types';
import { DIFFICULTY_META } from './config';

export interface DungeonMeta {
  id: DungeonId;
  name: string;
  subtitle: string;
  levelIndex: number;
  totalRooms: number;
  bossKind: BossKind;
  bossName: string;
  bossSubtitle: string;
  fogTint: string;
  groundColor: string;
  enemyPool: EnemyKind[];
}

export const DUNGEON_META: Record<DungeonId, DungeonMeta> = {
  crypt: {
    id: 'crypt',
    name: 'Sunken Root Crypt',
    subtitle: 'Ruang Bawah Tanah Akar Kuno',
    levelIndex: 0,
    totalRooms: 3,
    bossKind: 'rotfang',
    bossName: 'ROTFANG',
    bossSubtitle: 'Penjaga Makam Akar',
    fogTint: '#09100a',
    groundColor: '#17211a',
    enemyPool: ['mossStalker', 'sporeBeetle', 'thornArcher'],
  },
  belltower: {
    id: 'belltower',
    name: 'Mistbound Belltower',
    subtitle: 'Menara Lonceng Kabut',
    levelIndex: 1,
    totalRooms: 3,
    bossKind: 'mistHerald',
    bossName: 'MIST HERALD',
    bossSubtitle: 'Penyeru Badai Rawa',
    fogTint: '#081217',
    groundColor: '#132229',
    enemyPool: ['mireLeaper', 'lanternWisp', 'forestShaman'],
  },
  sanctum: {
    id: 'sanctum',
    name: 'Sanctum of Wardens',
    subtitle: 'Kuil Terlarang Para Penjaga',
    levelIndex: 2,
    totalRooms: 4,
    bossKind: 'hollowArchon',
    bossName: 'HOLLOW ARCHON',
    bossSubtitle: 'Panglima Terkorupsi',
    fogTint: '#11091b',
    groundColor: '#1f162b',
    enemyPool: ['barkSentinel', 'blightBrute', 'shadowHusk', 'forestShaman'],
  },
};

export function createDungeonBoss(
  kind: BossKind,
  center: Vec2,
  difficulty: DifficultyMode = 'normal'
): BossEntity {
  const dm = DIFFICULTY_META[difficulty];
  if (kind === 'rotfang') {
    const hp = Math.round(420 * dm.enemyHpMult);
    return {
      id: 'dboss-rotfang',
      kind,
      name: 'ROTFANG',
      subtitle: 'Penjaga Makam Akar',
      x: center.x,
      y: center.y - 40,
      vx: 0,
      vy: 0,
      radius: 38,
      hp,
      maxHp: hp,
      damage: Math.round(24 * dm.enemyDmgMult),
      speed: 112,
      phase: 1,
      state: 'chase',
      attackPattern: 0,
      stateTimer: 0,
      patternCooldown: 1.5,
      hitFlashTimer: 0,
      visible: true,
      revealTimer: 0,
      shielded: false,
      enraged: false,
      facing: Math.PI / 2,
      defeated: false,
      effects: [],
      elementStacks: [],
    };
  }
  if (kind === 'mistHerald') {
    const hp = Math.round(560 * dm.enemyHpMult);
    return {
      id: 'dboss-mistherald',
      kind,
      name: 'MIST HERALD',
      subtitle: 'Penyeru Badai Rawa',
      x: center.x,
      y: center.y - 40,
      vx: 0,
      vy: 0,
      radius: 36,
      hp,
      maxHp: hp,
      damage: Math.round(28 * dm.enemyDmgMult),
      speed: 126,
      phase: 1,
      state: 'chase',
      attackPattern: 0,
      stateTimer: 0,
      patternCooldown: 1.4,
      hitFlashTimer: 0,
      visible: true,
      revealTimer: 0,
      shielded: false,
      enraged: false,
      facing: Math.PI / 2,
      defeated: false,
      effects: [],
      elementStacks: [],
    };
  }
  const hp = Math.round(780 * dm.enemyHpMult);
  return {
    id: 'dboss-archon',
    kind: 'hollowArchon',
    name: 'HOLLOW ARCHON',
    subtitle: 'Panglima Terkorupsi',
    x: center.x,
    y: center.y - 40,
    vx: 0,
    vy: 0,
    radius: 42,
    hp,
    maxHp: hp,
    damage: Math.round(33 * dm.enemyDmgMult),
    speed: 132,
    phase: 1,
    state: 'chase',
    attackPattern: 0,
    stateTimer: 0,
    patternCooldown: 1.3,
    hitFlashTimer: 0,
    visible: true,
    revealTimer: 0,
    shielded: false,
    enraged: false,
    facing: Math.PI / 2,
    defeated: false,
    effects: [],
    elementStacks: [],
  };
}

export function buildDungeonRoom(dungeonId: DungeonId, roomNumber: number): LevelDefinition {
  const meta = DUNGEON_META[dungeonId];
  const isBossRoom = roomNumber >= meta.totalRooms;
  const isTreasureRoom = roomNumber === 2 && meta.totalRooms >= 3;
  const width = 1120;
  const height = 860;
  const cx = width / 2;
  const cy = height / 2;

  const trees = [];
  for (let x = 28; x <= width - 28; x += 84) {
    trees.push({ x, y: 28, radius: 26, canopyRadius: 40, hueShift: 0, variant: 'pillar' as const });
    trees.push({ x, y: height - 28, radius: 26, canopyRadius: 40, hueShift: 0, variant: 'pillar' as const });
  }
  for (let y = 108; y <= height - 108; y += 84) {
    trees.push({ x: 28, y, radius: 26, canopyRadius: 40, hueShift: 0, variant: 'pillar' as const });
    trees.push({ x: width - 28, y, radius: 26, canopyRadius: 40, hueShift: 0, variant: 'pillar' as const });
  }

  const enemySpawns: LevelDefinition['enemySpawns'] = [];
  if (!isBossRoom) {
    const count = isTreasureRoom ? 3 : 4 + meta.levelIndex;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const kind = meta.enemyPool[i % meta.enemyPool.length];
      enemySpawns.push({
        kind,
        x: cx + Math.cos(a) * 230,
        y: cy - 40 + Math.sin(a) * 165,
        elite: i === 0 ? (dungeonId === 'sanctum' ? 'armored' : 'frenzied') : undefined,
      });
    }
  }

  const interactables: LevelDefinition['interactables'] = [
    {
      id: `d-${dungeonId}-r${roomNumber}-chest`,
      kind: 'chest',
      chestVariant: isBossRoom ? 'cursed' : isTreasureRoom ? 'locked' : 'normal',
      x: isBossRoom ? cx + 190 : cx,
      y: isBossRoom ? cy : cy - 110,
      radius: 26,
      label: isBossRoom
        ? 'Buka Peti Bos Terkutuk (Rare+)'
        : isTreasureRoom
          ? 'Buka Peti Harta Terkunci (1 Kunci)'
          : 'Buka Peti Dungeon',
      opened: false,
    },
    {
      id: `d-${dungeonId}-r${roomNumber}-exit`,
      kind: 'exit_portal',
      dungeonId,
      x: cx,
      y: 120,
      radius: 34,
      label: isBossRoom
        ? 'Keluar Dungeon (Selesai · Kembali ke Outpost)'
        : `Lanjut ke Ruang ${roomNumber + 1} / ${meta.totalRooms}`,
    },
  ];

  if (isTreasureRoom) {
    interactables.push({
      id: `d-${dungeonId}-r${roomNumber}-cf`,
      kind: 'campfire',
      x: cx - 190,
      y: cy + 80,
      radius: 32,
      label: 'Api Unggun Dungeon · Pulihkan & Upgrade',
    });
  }

  return {
    index: meta.levelIndex,
    isDungeon: true,
    dungeonId,
    dungeonRoom: roomNumber,
    dungeonTotalRooms: meta.totalRooms,
    name: `${meta.name} (${roomNumber}/${meta.totalRooms})`,
    subtitle: meta.subtitle,
    width,
    height,
    ambientColor: '#12101a',
    groundColor: meta.groundColor,
    fogOpacity: 0.48,
    fogTint: meta.fogTint,
    spawn: { x: cx, y: height - 120 },
    campfirePos: { x: cx - 190, y: cy + 80 },
    merchantPos: { x: -400, y: -400 },
    gatePos: { x: cx, y: 120 },
    gateWidth: 160,
    gateY: 120,
    gateOpen: true,
    bossArenaCenter: { x: cx, y: cy - 30 },
    bossArenaRadius: 270,
    bossKind: meta.bossKind,
    objectivePuzzle: isBossRoom
      ? `Kalahkan ${meta.bossName} untuk menaklukkan Dungeon!`
      : `Kalahkan semua monster untuk membuka Portal Ruang ${roomNumber + 1}!`,
    objectiveBoss: isBossRoom
      ? `Kalahkan ${meta.bossName}!`
      : 'Portal terbuka! Masuk ke utara untuk ruang berikutnya.',
    trees,
    walls: [],
    hazards: [],
    interactables,
    enemySpawns,
    puzzle: { type: 'rune_order', solved: true },
    introTitle: `${meta.name} — Ruang ${roomNumber}`,
    introBody: isBossRoom
      ? `Aura gelap menebal. ${meta.bossName} menjaga harta terakhir dungeon ini!`
      : 'Bersihkan monster di ruangan ini untuk membuka portal berikutnya.',
  };
}
