import { ENEMY_BASE_STATS } from './config';
import type {
  BossEntity,
  BossKind,
  EnemyEntity,
  EnemyKind,
  LevelDefinition,
  TreeObstacle,
  Vec2,
} from './types';

function createTreesWithClearance(
  width: number,
  height: number,
  gateY: number,
  gateX: number,
  gateWidth: number,
  clearCircles: { x: number; y: number; r: number }[],
  seed: number,
  count: number,
  variantPool: TreeObstacle['variant'][]
): TreeObstacle[] {
  const trees: TreeObstacle[] = [];
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  // Border trees around map edges
  const step = 92;
  for (let x = 28; x <= width - 28; x += step) {
    trees.push({
      x,
      y: 30,
      radius: 26,
      canopyRadius: 58 + rand() * 14,
      hueShift: rand() * 20 - 10,
      variant: variantPool[Math.floor(rand() * variantPool.length)],
    });
    trees.push({
      x,
      y: height - 30,
      radius: 26,
      canopyRadius: 58 + rand() * 14,
      hueShift: rand() * 20 - 10,
      variant: variantPool[Math.floor(rand() * variantPool.length)],
    });
  }
  for (let y = 110; y <= height - 110; y += step) {
    trees.push({
      x: 30,
      y,
      radius: 26,
      canopyRadius: 58 + rand() * 14,
      hueShift: rand() * 20 - 10,
      variant: variantPool[Math.floor(rand() * variantPool.length)],
    });
    trees.push({
      x: width - 30,
      y,
      radius: 26,
      canopyRadius: 58 + rand() * 14,
      hueShift: rand() * 20 - 10,
      variant: variantPool[Math.floor(rand() * variantPool.length)],
    });
  }

  // Divider wall line of dense trees except gate gap
  for (let x = 70; x <= width - 70; x += 72) {
    if (Math.abs(x - gateX) < gateWidth * 0.62) continue;
    trees.push({
      x,
      y: gateY,
      radius: 28,
      canopyRadius: 54,
      hueShift: rand() * 16 - 8,
      variant: variantPool[0] === 'pillar' ? 'pillar' : 'ancient',
    });
  }

  // Interior atmospheric trees (respecting clear zones)
  let attempts = 0;
  while (trees.length < count + 120 && attempts < 700) {
    attempts++;
    const x = 110 + rand() * (width - 220);
    const y = 110 + rand() * (height - 220);
    if (Math.abs(y - gateY) < 95) continue;
    if (clearCircles.some((c) => Math.hypot(x - c.x, y - c.y) < c.r)) continue;
    if (trees.some((t) => Math.hypot(x - t.x, y - t.y) < 105)) continue;

    const variant = variantPool[Math.floor(rand() * variantPool.length)];
    trees.push({
      x,
      y,
      radius: variant === 'pillar' ? 22 : 20 + rand() * 8,
      canopyRadius: variant === 'pillar' ? 34 : 46 + rand() * 20,
      hueShift: rand() * 24 - 12,
      variant,
    });
  }

  return trees;
}

export function spawnEnemy(kind: EnemyKind, x: number, y: number, id: string): EnemyEntity {
  const s = ENEMY_BASE_STATS[kind];
  return {
    id,
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: s.radius,
    hp: s.hp,
    maxHp: s.hp,
    damage: s.damage,
    speed: s.speed,
    shardReward: s.shardReward,
    state: 'idle',
    stateTimer: 0,
    hitFlashTimer: 0,
    stunTimer: 0,
    facing: Math.PI * 0.5,
    spawnX: x,
    spawnY: y,
    aggroRange: s.aggroRange,
    patrolPhase: Math.random() * Math.PI * 2,
  };
}

export function createBoss(kind: BossKind, center: Vec2): BossEntity {
  if (kind === 'gnarlroot') {
    return {
      id: 'boss-gnarlroot',
      kind,
      name: 'GNARLROOT',
      subtitle: 'Penjaga Akar Kuno',
      x: center.x,
      y: center.y - 60,
      vx: 0,
      vy: 0,
      radius: 42,
      hp: 460,
      maxHp: 460,
      damage: 22,
      speed: 98,
      phase: 1,
      state: 'dormant',
      attackPattern: 0,
      stateTimer: 0,
      patternCooldown: 1.8,
      hitFlashTimer: 0,
      visible: true,
      revealTimer: 0,
      shielded: false,
      enraged: false,
      facing: Math.PI / 2,
      defeated: false,
    };
  }
  if (kind === 'vespera') {
    return {
      id: 'boss-vespera',
      kind,
      name: 'VESPERA',
      subtitle: 'Perempuan Kabut Rawa',
      x: center.x,
      y: center.y - 70,
      vx: 0,
      vy: 0,
      radius: 34,
      hp: 590,
      maxHp: 590,
      damage: 26,
      speed: 122,
      phase: 1,
      state: 'dormant',
      attackPattern: 0,
      stateTimer: 0,
      patternCooldown: 1.6,
      hitFlashTimer: 0,
      visible: true,
      revealTimer: 0,
      shielded: false,
      enraged: false,
      facing: Math.PI / 2,
      defeated: false,
    };
  }
  return {
    id: 'boss-kiki',
    kind: 'kiki',
    name: 'KIKI',
    subtitle: 'The Hollow Sovereign',
    x: center.x,
    y: center.y - 75,
    vx: 0,
    vy: 0,
    radius: 40,
    hp: 860,
    maxHp: 860,
    damage: 32,
    speed: 138,
    phase: 1,
    state: 'dormant',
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
  };
}

export function buildLevel(index: number): LevelDefinition {
  if (index === 0) return buildLevel1();
  if (index === 1) return buildLevel2();
  return buildLevel3();
}

export const TOTAL_LEVELS = 3;

function buildLevel1(): LevelDefinition {
  const width = 1600;
  const height = 1920;
  const gateY = 760;
  const gateX = width / 2;
  const gateWidth = 170;
  const arenaCenter = { x: width / 2, y: 400 };
  const spawn = { x: width / 2, y: 1710 };
  const campfirePos = { x: width / 2 - 110, y: 1620 };

  const trees = createTreesWithClearance(
    width,
    height,
    gateY,
    gateX,
    gateWidth,
    [
      { x: arenaCenter.x, y: arenaCenter.y, r: 320 },
      { x: spawn.x, y: spawn.y, r: 220 },
      { x: campfirePos.x, y: campfirePos.y, r: 160 },
      { x: width / 2, y: 1300, r: 190 }, // monolith plaza
      { x: 420, y: 1120, r: 150 }, // moon lantern
      { x: 800, y: 980, r: 150 }, // root lantern
      { x: 1180, y: 1120, r: 150 }, // fire lantern
      { x: 1310, y: 1520, r: 130 }, // secret chest
      { x: gateX, y: gateY + 90, r: 150 },
    ],
    101,
    38,
    ['pine', 'ancient', 'dead']
  );

  return {
    index: 0,
    name: 'Whispering Canopy',
    subtitle: 'Hutan Kabut Senja',
    width,
    height,
    ambientColor: '#101d18',
    groundColor: '#15241e',
    fogOpacity: 0.56,
    fogTint: '#07110e',
    spawn,
    campfirePos,
    gatePos: { x: gateX, y: gateY },
    gateWidth,
    gateY,
    gateOpen: false,
    bossArenaCenter: arenaCenter,
    bossArenaRadius: 290,
    bossKind: 'gnarlroot',
    objectivePuzzle: 'Baca prasasti & nyalakan 3 Lentera Rune sesuai urutan',
    objectiveBoss: 'Gerbang terbuka! Kalahkan GNARLROOT di utara',
    trees,
    walls: [],
    hazards: [],
    interactables: [
      {
        id: 'cf-1',
        kind: 'campfire',
        x: campfirePos.x,
        y: campfirePos.y,
        radius: 34,
        label: 'Istirahat & Upgrade (Api Unggun)',
      },
      {
        id: 'mono-1',
        kind: 'monolith',
        x: width / 2,
        y: 1320,
        radius: 30,
        label: 'Baca Prasasti Rune',
        title: 'Prasasti Penjaga Pertama',
        body: 'Gerbang akar menuju Gnarlroot hanya terbuka bagi yang membangunkan ketiga lentera dalam urutan yang ditulis oleh malam: ketika Bulan terbit di barat, Akar mencengkeram pusat, dan Api berkobar di timur.',
        symbols: ['moon', 'root', 'fire'],
      },
      {
        id: 'chest-1',
        kind: 'chest',
        x: 1310,
        y: 1520,
        radius: 26,
        label: 'Buka Peti Tersembunyi',
        opened: false,
      },
    ],
    enemySpawns: [
      { kind: 'mossStalker', x: 560, y: 1470 },
      { kind: 'mossStalker', x: 1030, y: 1490 },
      { kind: 'sporeBeetle', x: 460, y: 1220 },
      { kind: 'mossStalker', x: 1120, y: 1250 },
      { kind: 'sporeBeetle', x: 780, y: 1110 },
      { kind: 'mossStalker', x: 640, y: 990 },
      { kind: 'sporeBeetle', x: 960, y: 970 },
      { kind: 'mossStalker', x: 1280, y: 1430 },
    ],
    puzzle: {
      type: 'rune_order',
      solved: false,
      targetOrder: ['moon', 'root', 'fire'],
      enteredOrder: [],
      resetFlash: 0,
      runeNodes: [
        { id: 'rune-moon', symbol: 'moon', x: 420, y: 1120, lit: false, label: 'Lentera Bulan' },
        { id: 'rune-root', symbol: 'root', x: 800, y: 980, lit: false, label: 'Lentera Akar' },
        { id: 'rune-fire', symbol: 'fire', x: 1180, y: 1120, lit: false, label: 'Lentera Api' },
      ],
    },
    introTitle: 'Bagian I — Whispering Canopy',
    introBody:
      'Kabut tebal menutup jalan pulang. Kompas Nathaniel berputar tanpa arah. Di kejauhan, lentera-lentera batu tua berpendar redup—seolah menunggu seseorang yang cukup berani untuk menghidupkannya.',
  };
}

function buildLevel2(): LevelDefinition {
  const width = 1650;
  const height = 2000;
  const gateY = 780;
  const gateX = width / 2;
  const gateWidth = 170;
  const arenaCenter = { x: width / 2, y: 410 };
  const spawn = { x: width / 2, y: 1790 };
  const campfirePos = { x: width / 2 - 120, y: 1690 };

  const trees = createTreesWithClearance(
    width,
    height,
    gateY,
    gateX,
    gateWidth,
    [
      { x: arenaCenter.x, y: arenaCenter.y, r: 325 },
      { x: spawn.x, y: spawn.y, r: 220 },
      { x: campfirePos.x, y: campfirePos.y, r: 160 },
      { x: 350, y: 1300, r: 130 }, // light source
      { x: 560, y: 1300, r: 150 }, // mirror 1
      { x: 560, y: 1040, r: 150 }, // mirror 2
      { x: 825, y: 1040, r: 160 }, // mirror 3
      { x: 825, y: 1450, r: 160 }, // monolith
      { x: 1340, y: 1340, r: 140 }, // chest
      { x: gateX, y: gateY + 80, r: 160 },
    ],
    202,
    34,
    ['dead', 'pine', 'ancient']
  );

  return {
    index: 1,
    name: 'Hollow Marsh',
    subtitle: 'Rawa Lentera Pucat',
    width,
    height,
    ambientColor: '#0e1d20',
    groundColor: '#132629',
    fogOpacity: 0.6,
    fogTint: '#061014',
    spawn,
    campfirePos,
    gatePos: { x: gateX, y: gateY },
    gateWidth,
    gateY,
    gateOpen: false,
    bossArenaCenter: arenaCenter,
    bossArenaRadius: 295,
    bossKind: 'vespera',
    objectivePuzzle: 'Putar 3 Pilar Cermin agar sinar mengenai Gerbang Rawa',
    objectiveBoss: 'Kalahkan VESPERA — nyalakan Lentera Arena atau tekan E!',
    trees,
    walls: [],
    hazards: [
      { x: 240, y: 1460, w: 300, h: 160, kind: 'poison' },
      { x: 1030, y: 1120, w: 280, h: 190, kind: 'poison' },
      { x: 1060, y: 1480, w: 250, h: 160, kind: 'poison' },
      { x: 240, y: 900, w: 210, h: 200, kind: 'water' },
    ],
    interactables: [
      {
        id: 'cf-2',
        kind: 'campfire',
        x: campfirePos.x,
        y: campfirePos.y,
        radius: 34,
        label: 'Istirahat & Upgrade (Api Unggun)',
      },
      {
        id: 'mono-2',
        kind: 'monolith',
        x: 825,
        y: 1450,
        radius: 30,
        label: 'Baca Prasasti Rawa',
        title: 'Prasasti Sinar Rawa',
        body: 'Kabut rawa membutakan mata. Arahkan sinar suci dari sumber di barat (kiri) melewati 3 Pilar Cermin: naik ke utara, berbelok ke timur, lalu tembak lurus ke Mata Gerbang di utara. Hindari genangan racun hijau!',
      },
      {
        id: 'chest-2',
        kind: 'chest',
        x: 1340,
        y: 1340,
        radius: 26,
        label: 'Buka Peti Rawa',
        opened: false,
      },
      // 3 Arena lanterns for revealing Vespera
      {
        id: 'al-1',
        kind: 'arena_lantern',
        x: arenaCenter.x - 175,
        y: arenaCenter.y + 40,
        radius: 26,
        label: 'Nyalakan Lentera Arena',
        active: false,
        timer: 0,
      },
      {
        id: 'al-2',
        kind: 'arena_lantern',
        x: arenaCenter.x + 175,
        y: arenaCenter.y + 40,
        radius: 26,
        label: 'Nyalakan Lentera Arena',
        active: false,
        timer: 0,
      },
      {
        id: 'al-3',
        kind: 'arena_lantern',
        x: arenaCenter.x,
        y: arenaCenter.y - 165,
        radius: 26,
        label: 'Nyalakan Lentera Arena',
        active: false,
        timer: 0,
      },
    ],
    enemySpawns: [
      { kind: 'mireLeaper', x: 640, y: 1520 },
      { kind: 'lanternWisp', x: 1020, y: 1560 },
      { kind: 'mireLeaper', x: 460, y: 1180 },
      { kind: 'lanternWisp', x: 680, y: 1180 },
      { kind: 'mireLeaper', x: 960, y: 1260 },
      { kind: 'lanternWisp', x: 1180, y: 1010 },
      { kind: 'mireLeaper', x: 670, y: 950 },
      { kind: 'lanternWisp', x: 980, y: 930 },
    ],
    puzzle: {
      type: 'mirror_beams',
      solved: false,
      beamTarget: { x: 825, y: 840 },
      mirrors: [
        // Source is west of mirror 1; target path: M1 UP (3) -> M2 RIGHT (0) -> M3 UP (3) -> Gate Eye
        { id: 'mir-1', x: 560, y: 1300, angleIndex: 1, targetAngleIndex: 3, hitByBeam: true },
        { id: 'mir-2', x: 560, y: 1040, angleIndex: 2, targetAngleIndex: 0, hitByBeam: false },
        { id: 'mir-3', x: 825, y: 1040, angleIndex: 1, targetAngleIndex: 3, hitByBeam: false },
      ],
    },
    introTitle: 'Bagian II — Hollow Marsh',
    introBody:
      'Setelah Gnarlroot tumbang, hutan membuka lorong menuju rawa berpendar pucat. Di sini air beracun mendesis pelan, dan kabut menyembunyikan sosok yang suka mempermainkan cahaya.',
  };
}

function buildLevel3(): LevelDefinition {
  const width = 1700;
  const height = 2080;
  const gateY = 820;
  const gateX = width / 2;
  const gateWidth = 190;
  const arenaCenter = { x: width / 2, y: 420 };
  const spawn = { x: width / 2, y: 1870 };
  const campfirePos = { x: width / 2 - 125, y: 1760 };

  const trees = createTreesWithClearance(
    width,
    height,
    gateY,
    gateX,
    gateWidth,
    [
      { x: arenaCenter.x, y: arenaCenter.y, r: 345 },
      { x: spawn.x, y: spawn.y, r: 230 },
      { x: campfirePos.x, y: campfirePos.y, r: 165 },
      { x: width / 2, y: 1470, r: 210 }, // monolith
      { x: 470, y: 1220, r: 165 }, // fire plate
      { x: 850, y: 1070, r: 165 }, // moon plate
      { x: 1230, y: 1220, r: 165 }, // root plate
      { x: 310, y: 1580, r: 140 }, // chest
      { x: gateX, y: gateY + 95, r: 160 },
    ],
    303,
    30,
    ['pillar', 'statue', 'dead']
  );

  return {
    index: 2,
    name: 'Heart of Kiki',
    subtitle: 'Kuil Jantung Hutan',
    width,
    height,
    ambientColor: '#191426',
    groundColor: '#1e1929',
    fogOpacity: 0.58,
    fogTint: '#0c0816',
    spawn,
    campfirePos,
    gatePos: { x: gateX, y: gateY },
    gateWidth,
    gateY,
    gateOpen: false,
    bossArenaCenter: arenaCenter,
    bossArenaRadius: 315,
    bossKind: 'kiki',
    objectivePuzzle: 'Aktifkan 3 Pelat Segel sesuai petunjuk kuil',
    objectiveBoss: 'Hadapi KIKI, The Hollow Sovereign — patahkan kutukan!',
    trees,
    walls: [],
    hazards: [
      { x: 560, y: 1260, w: 180, h: 120, kind: 'crack' },
      { x: 960, y: 1260, w: 180, h: 120, kind: 'crack' },
    ],
    interactables: [
      {
        id: 'cf-3',
        kind: 'campfire',
        x: campfirePos.x,
        y: campfirePos.y,
        radius: 34,
        label: 'Istirahat & Upgrade (Api Unggun)',
      },
      {
        id: 'mono-3',
        kind: 'monolith',
        x: width / 2,
        y: 1490,
        radius: 30,
        label: 'Baca Prasasti Jantung',
        title: 'Segel Terakhir Kiki',
        body: 'Injak 3 Pelat Segel untuk membangunkan altar terakhir: nyalakan API keberanian dahulu, dinginkan dengan BULAN, lalu ikat kembali dengan AKAR.',
        symbols: ['fire', 'moon', 'root'],
      },
      {
        id: 'chest-3',
        kind: 'chest',
        x: 310,
        y: 1580,
        radius: 26,
        label: 'Buka Peti Kuil',
        opened: false,
      },
    ],
    enemySpawns: [
      { kind: 'barkSentinel', x: 640, y: 1590 },
      { kind: 'shadowHusk', x: 1060, y: 1580 },
      { kind: 'shadowHusk', x: 470, y: 1320 },
      { kind: 'barkSentinel', x: 850, y: 1250 },
      { kind: 'shadowHusk', x: 1230, y: 1310 },
      { kind: 'barkSentinel', x: 680, y: 980 },
      { kind: 'shadowHusk', x: 1020, y: 980 },
    ],
    puzzle: {
      type: 'element_plates',
      solved: false,
      targetPlates: ['fire', 'moon', 'root'],
      pressedOrder: [],
      resetFlash: 0,
      plates: [
        { id: 'pl-fire', symbol: 'fire', x: 470, y: 1220, radius: 42, pressed: false, color: '#ffbe59' },
        { id: 'pl-moon', symbol: 'moon', x: 850, y: 1070, radius: 42, pressed: false, color: '#7ee6e8' },
        { id: 'pl-root', symbol: 'root', x: 1230, y: 1220, radius: 42, pressed: false, color: '#6fd48e' },
      ],
    },
    introTitle: 'Bagian III — Heart of Kiki',
    introBody:
      'Akar-akar batu melingkari kuil kuno yang berdenyut ungu. Di balik gerbang utara, roh penjaga hutan yang dulu melindungi Kiki Forest kini menunggu Nathaniel untuk mengakhiri kutukan.',
  };
}
