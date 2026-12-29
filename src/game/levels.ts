import { DIFFICULTY_META, ELITE_META, ENEMY_BASE_STATS } from './config';
import type {
  BossEntity,
  BossKind,
  DifficultyMode,
  EliteModifier,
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

export function spawnEnemy(
  kind: EnemyKind,
  x: number,
  y: number,
  id: string,
  elite?: EliteModifier,
  difficulty: DifficultyMode = 'normal'
): EnemyEntity {
  const s = ENEMY_BASE_STATS[kind];
  const dm = DIFFICULTY_META[difficulty];
  const em = elite ? ELITE_META[elite] : null;
  const maxHp = Math.round(s.hp * dm.enemyHpMult * (em?.hpMult ?? 1));

  return {
    id,
    kind,
    elite,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: elite ? s.radius + 4 : s.radius,
    hp: maxHp,
    maxHp,
    damage: Math.round(s.damage * dm.enemyDmgMult * (em?.dmgMult ?? 1)),
    speed: s.speed * (em?.speedMult ?? 1),
    shardReward: Math.round(s.shardReward * (elite ? 1.9 : 1)),
    goldReward: Math.round(s.goldReward * dm.goldMult * (elite ? 2.2 : 1)),
    state: 'idle',
    stateTimer: 0,
    healCooldown: kind === 'forestShaman' ? 3.5 : undefined,
    hitFlashTimer: 0,
    stunTimer: 0,
    facing: Math.PI * 0.5,
    spawnX: x,
    spawnY: y,
    aggroRange: s.aggroRange,
    patrolPhase: Math.random() * Math.PI * 2,
    effects: [],
    elementStacks: [],
  };
}

export function createBoss(
  kind: BossKind,
  center: Vec2,
  difficulty: DifficultyMode = 'normal'
): BossEntity {
  const dm = DIFFICULTY_META[difficulty];
  if (kind === 'gnarlroot') {
    const hp = Math.round(480 * dm.enemyHpMult);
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
      hp,
      maxHp: hp,
      damage: Math.round(22 * dm.enemyDmgMult),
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
      effects: [],
      elementStacks: [],
      shieldElement: 'nature',
      shieldHits: 3,
      shieldMaxHits: 3,
      weaknessElement: 'fire',
    };
  }
  if (kind === 'vespera') {
    const hp = Math.round(620 * dm.enemyHpMult);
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
      hp,
      maxHp: hp,
      damage: Math.round(26 * dm.enemyDmgMult),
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
      effects: [],
      elementStacks: [],
      shieldElement: 'frost',
      shieldHits: 3,
      shieldMaxHits: 3,
      weaknessElement: 'volt',
    };
  }
  const hp = Math.round(900 * dm.enemyHpMult);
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
    hp,
    maxHp: hp,
    damage: Math.round(32 * dm.enemyDmgMult),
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
    effects: [],
    elementStacks: [],
    shieldElement: 'shadow',
    shieldHits: 4,
    shieldMaxHits: 4,
    weaknessElement: 'fire',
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
  const campfirePos = { x: width / 2 - 120, y: 1620 };
  const merchantPos = { x: width / 2 + 125, y: 1625 };

  const trees = createTreesWithClearance(
    width,
    height,
    gateY,
    gateX,
    gateWidth,
    [
      { x: arenaCenter.x, y: arenaCenter.y, r: 320 },
      { x: spawn.x, y: spawn.y, r: 230 },
      { x: campfirePos.x, y: campfirePos.y, r: 160 },
      { x: merchantPos.x, y: merchantPos.y, r: 140 },
      { x: width / 2, y: 1300, r: 190 },
      { x: 420, y: 1120, r: 150 },
      { x: 800, y: 980, r: 150 },
      { x: 1180, y: 1120, r: 150 },
      { x: 1310, y: 1520, r: 130 },
      { x: 260, y: 1440, r: 130 },
      { x: 1290, y: 950, r: 130 },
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
    merchantPos,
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
        id: 'return-village-1',
        kind: 'return_village',
        x: spawn.x,
        y: spawn.y + 92,
        radius: 36,
        label: 'Kembali ke Desa Kiki',
      },
      {
        id: 'lore-z1',
        kind: 'lore_tablet',
        loreId: 'lore_gnarlroot',
        x: width / 2 - 220,
        y: 1320,
        radius: 26,
        label: 'Baca Catatan Gnarlroot',
        title: 'Gnarlroot — Penjaga Akar',
        body: 'Kulit kayu Gnarlroot sangat tebal melawan pukulan biasa. Hantam perisainya dengan api Nathaniel atau Bola Api Sera!',
      },
      {
        id: 'cf-1',
        kind: 'campfire',
        x: campfirePos.x,
        y: campfirePos.y,
        radius: 34,
        label: 'Api Unggun · Upgrade, Pulihkan & Isi Minyak',
      },
      {
        id: 'shop-1',
        kind: 'merchant',
        x: merchantPos.x,
        y: merchantPos.y,
        radius: 30,
        label: 'Toko Kaelen (Beli/Jual Item & Buff)',
      },
      {
        id: 'mono-1',
        kind: 'monolith',
        x: width / 2,
        y: 1320,
        radius: 30,
        label: 'Baca Prasasti Rune',
        title: 'Prasasti Penjaga Pertama',
        body: 'Gerbang akar menuju Gnarlroot hanya terbuka bagi yang membangunkan ketiga lentera dalam urutan malam: Bulan di barat, Akar di tengah, lalu Api di timur.',
        symbols: ['moon', 'root', 'fire'],
      },
      {
        id: 'chest-1a',
        kind: 'chest',
        chestVariant: 'normal',
        x: 1310,
        y: 1520,
        radius: 26,
        label: 'Buka Peti Kayu (Rarity Acak)',
        opened: false,
      },
      {
        id: 'chest-1b',
        kind: 'chest',
        chestVariant: 'locked',
        x: 260,
        y: 1440,
        radius: 26,
        label: 'Buka Peti Terkunci (1 Kunci Berkarat)',
        opened: false,
      },
      {
        id: 'chest-1c',
        kind: 'chest',
        chestVariant: 'cursed',
        x: 1290,
        y: 950,
        radius: 26,
        label: 'Buka Peti Terkutuk (Rare+ · Ambush!)',
        opened: false,
      },
      {
        id: 'herb-1a',
        kind: 'herb',
        x: 340,
        y: 1290,
        radius: 22,
        label: 'Petik Bunga Moonpetal',
        opened: false,
      },
      {
        id: 'dp-crypt',
        kind: 'dungeon_portal',
        dungeonId: 'crypt',
        x: 210,
        y: 960,
        radius: 34,
        label: 'Masuk Dungeon: Sunken Root Crypt',
      },
    ],
    enemySpawns: [
      { kind: 'mossStalker', x: 560, y: 1410 },
      { kind: 'thornArcher', x: 1050, y: 1420 },
      { kind: 'sporeBeetle', x: 460, y: 1220 },
      { kind: 'mossStalker', x: 1120, y: 1250, elite: 'frenzied' },
      { kind: 'sporeBeetle', x: 780, y: 1110 },
      { kind: 'thornArcher', x: 640, y: 990 },
      { kind: 'mossStalker', x: 960, y: 970, elite: 'venomous' },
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
      'Kabut tebal menutup jalan pulang. Di dekat api unggun, pengembara bernama Kaelen menawarkan perbekalan. Nyalakan 3 Lentera Rune, waspadai peti terkutuk, dan kuasai Parry (Klik Kanan / C)!',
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
  const campfirePos = { x: width / 2 - 125, y: 1690 };
  const merchantPos = { x: width / 2 + 125, y: 1695 };

  const trees = createTreesWithClearance(
    width,
    height,
    gateY,
    gateX,
    gateWidth,
    [
      { x: arenaCenter.x, y: arenaCenter.y, r: 325 },
      { x: spawn.x, y: spawn.y, r: 230 },
      { x: campfirePos.x, y: campfirePos.y, r: 160 },
      { x: merchantPos.x, y: merchantPos.y, r: 140 },
      { x: 350, y: 1300, r: 130 },
      { x: 560, y: 1300, r: 150 },
      { x: 560, y: 1040, r: 150 },
      { x: 825, y: 1040, r: 160 },
      { x: 825, y: 1450, r: 160 },
      { x: 1340, y: 1340, r: 140 },
      { x: 260, y: 1640, r: 130 },
      { x: 1360, y: 970, r: 130 },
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
    merchantPos,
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
      { x: 240, y: 1460, w: 300, h: 140, kind: 'poison' },
      { x: 1030, y: 1120, w: 280, h: 180, kind: 'poison' },
      { x: 1060, y: 1480, w: 250, h: 150, kind: 'poison' },
      { x: 240, y: 900, w: 210, h: 190, kind: 'water' },
    ],
    interactables: [
      {
        id: 'cf-2',
        kind: 'campfire',
        x: campfirePos.x,
        y: campfirePos.y,
        radius: 34,
        label: 'Api Unggun · Upgrade, Pulihkan & Isi Minyak',
      },
      {
        id: 'shop-2',
        kind: 'merchant',
        x: merchantPos.x,
        y: merchantPos.y,
        radius: 30,
        label: 'Toko Kaelen (Beli/Jual Item & Buff)',
      },
      {
        id: 'mono-2',
        kind: 'monolith',
        x: 825,
        y: 1450,
        radius: 30,
        label: 'Baca Prasasti Rawa',
        title: 'Prasasti Sinar Rawa',
        body: 'Arahkan sinar suci dari sumber di barat melewati 3 Pilar Cermin: naik ke utara, belok timur, lalu tembak lurus ke Mata Gerbang di utara. Siapkan Penawar Rawa (4)!',
      },
      {
        id: 'chest-2a',
        kind: 'chest',
        chestVariant: 'mimic',
        x: 1340,
        y: 1340,
        radius: 26,
        label: 'Buka Peti Rawa',
        opened: false,
      },
      {
        id: 'chest-2b',
        kind: 'chest',
        chestVariant: 'locked',
        x: 260,
        y: 1640,
        radius: 26,
        label: 'Buka Peti Terkunci (1 Kunci Berkarat)',
        opened: false,
      },
      {
        id: 'chest-2c',
        kind: 'chest',
        chestVariant: 'cursed',
        x: 1360,
        y: 970,
        radius: 26,
        label: 'Buka Peti Terkutuk (Rare+ · Ambush!)',
        opened: false,
      },
      {
        id: 'herb-2a',
        kind: 'herb',
        x: 420,
        y: 1620,
        radius: 22,
        label: 'Petik Bunga Moonpetal',
        opened: false,
      },
      {
        id: 'dp-bell',
        kind: 'dungeon_portal',
        dungeonId: 'belltower',
        x: 1390,
        y: 1580,
        radius: 34,
        label: 'Masuk Dungeon: Mistbound Belltower',
      },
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
      { kind: 'forestShaman', x: 480, y: 1180, elite: 'armored' },
      { kind: 'mireLeaper', x: 680, y: 1180 },
      { kind: 'thornArcher', x: 960, y: 1260 },
      { kind: 'lanternWisp', x: 1180, y: 1010, elite: 'vampiric' },
      { kind: 'mireLeaper', x: 670, y: 950 },
      { kind: 'forestShaman', x: 980, y: 930 },
    ],
    puzzle: {
      type: 'mirror_beams',
      solved: false,
      beamTarget: { x: 825, y: 840 },
      mirrors: [
        { id: 'mir-1', x: 560, y: 1300, angleIndex: 1, targetAngleIndex: 3, hitByBeam: true },
        { id: 'mir-2', x: 560, y: 1040, angleIndex: 2, targetAngleIndex: 0, hitByBeam: false },
        { id: 'mir-3', x: 825, y: 1040, angleIndex: 1, targetAngleIndex: 3, hitByBeam: false },
      ],
    },
    introTitle: 'Bagian II — Hollow Marsh',
    introBody:
      'Rawa beracun memanggil para Shaman dan Pemangsa kabut. Tidak semua peti di rawa bisa dipercaya—beberapa mungkin lapar!',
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
  const campfirePos = { x: width / 2 - 130, y: 1760 };
  const merchantPos = { x: width / 2 + 130, y: 1760 };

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
      { x: merchantPos.x, y: merchantPos.y, r: 140 },
      { x: width / 2, y: 1470, r: 210 },
      { x: 470, y: 1220, r: 165 },
      { x: 850, y: 1070, r: 165 },
      { x: 1230, y: 1220, r: 165 },
      { x: 310, y: 1580, r: 140 },
      { x: 1390, y: 1540, r: 140 },
      { x: 1370, y: 1000, r: 140 },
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
    merchantPos,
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
        label: 'Api Unggun · Upgrade, Pulihkan & Isi Minyak',
      },
      {
        id: 'shop-3',
        kind: 'merchant',
        x: merchantPos.x,
        y: merchantPos.y,
        radius: 30,
        label: 'Toko Kaelen (Beli/Jual Item & Buff)',
      },
      {
        id: 'mono-3',
        kind: 'monolith',
        x: width / 2,
        y: 1490,
        radius: 30,
        label: 'Baca Prasasti Jantung',
        title: 'Segel Terakhir Kiki',
        body: 'Injak 3 Pelat Segel untuk membangunkan altar terakhir: API keberanian dahulu, dinginkan dengan BULAN, lalu ikat kembali dengan AKAR.',
        symbols: ['fire', 'moon', 'root'],
      },
      {
        id: 'chest-3a',
        kind: 'chest',
        chestVariant: 'cursed',
        x: 310,
        y: 1580,
        radius: 26,
        label: 'Buka Peti Terkutuk (Rare+ · Ambush!)',
        opened: false,
      },
      {
        id: 'chest-3b',
        kind: 'chest',
        chestVariant: 'locked',
        x: 1390,
        y: 1540,
        radius: 26,
        label: 'Buka Peti Terkunci (1 Kunci Berkarat)',
        opened: false,
      },
      {
        id: 'chest-3c',
        kind: 'chest',
        chestVariant: 'normal',
        x: 1370,
        y: 1000,
        radius: 26,
        label: 'Buka Peti Kuil (Rarity Acak)',
        opened: false,
      },
      {
        id: 'herb-3a',
        kind: 'herb',
        x: 360,
        y: 1350,
        radius: 22,
        label: 'Petik Bunga Moonpetal',
        opened: false,
      },
      {
        id: 'dp-sanctum',
        kind: 'dungeon_portal',
        dungeonId: 'sanctum',
        x: 220,
        y: 1020,
        radius: 34,
        label: 'Masuk Dungeon: Sanctum of Wardens',
      },
    ],
    enemySpawns: [
      { kind: 'barkSentinel', x: 640, y: 1590 },
      { kind: 'blightBrute', x: 1060, y: 1580, elite: 'armored' },
      { kind: 'shadowHusk', x: 470, y: 1320 },
      { kind: 'forestShaman', x: 850, y: 1250, elite: 'frenzied' },
      { kind: 'shadowHusk', x: 1230, y: 1310 },
      { kind: 'blightBrute', x: 680, y: 980 },
      { kind: 'thornArcher', x: 1020, y: 980, elite: 'vampiric' },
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
      'Jantung hutan berdenyut ungu di balik gerbang utara. Kaelen menunggumu untuk terakhir kalinya—lengkapi perlengkapan Legendary, beli Berkah Api, dan akhiri kutukan Kiki!',
  };
}
