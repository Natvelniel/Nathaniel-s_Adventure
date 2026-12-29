import { getDefaultUnlockedLoreIds } from './lore';
import { createInitialQuests } from './quests';
import type { DungeonId, LevelDefinition, WorldNode, WorldProgress, WorldZoneId } from './types';

export const WORLD_NODES: WorldNode[] = [
  {
    id: 'outpost',
    name: 'Desa Kiki',
    subtitle: 'Suaka Aman · 4 NPC · Papan Misi · Gerbang Utara',
    kind: 'hub',
    levelIndex: -1,
    xPct: 50,
    yPct: 86,
    connectedTo: ['zone_0'],
    recommendedLevel: 1,
  },
  {
    id: 'zone_0',
    name: 'Whispering Canopy',
    subtitle: 'Wilayah I · Boss: Gnarlroot (Lemah: Fire)',
    kind: 'zone',
    levelIndex: 0,
    xPct: 36,
    yPct: 62,
    connectedTo: ['outpost', 'crypt', 'zone_1'],
    recommendedLevel: 1,
  },
  {
    id: 'crypt',
    name: 'Sunken Root Crypt',
    subtitle: 'Dungeon Lv.1 · 3 Ruang · Boss: Rotfang',
    kind: 'dungeon',
    levelIndex: 0,
    xPct: 14,
    yPct: 44,
    connectedTo: ['zone_0'],
    recommendedLevel: 1,
  },
  {
    id: 'zone_1',
    name: 'Hollow Marsh',
    subtitle: 'Wilayah II · Boss: Vespera (Lemah: Volt)',
    kind: 'zone',
    levelIndex: 1,
    xPct: 65,
    yPct: 58,
    connectedTo: ['zone_0', 'belltower', 'zone_2'],
    recommendedLevel: 2,
  },
  {
    id: 'belltower',
    name: 'Mistbound Belltower',
    subtitle: 'Dungeon Lv.2 · 3 Ruang · Boss: Mist Herald',
    kind: 'dungeon',
    levelIndex: 1,
    xPct: 84,
    yPct: 34,
    connectedTo: ['zone_1'],
    recommendedLevel: 2,
  },
  {
    id: 'zone_2',
    name: 'Heart of Kiki',
    subtitle: 'Wilayah III · Boss Akhir: Kiki',
    kind: 'zone',
    levelIndex: 2,
    xPct: 52,
    yPct: 20,
    connectedTo: ['zone_1', 'sanctum'],
    recommendedLevel: 3,
  },
  {
    id: 'sanctum',
    name: 'Sanctum of Wardens',
    subtitle: 'Dungeon Lv.3 · 4 Ruang · Boss: Hollow Archon',
    kind: 'dungeon',
    levelIndex: 2,
    xPct: 20,
    yPct: 16,
    connectedTo: ['zone_2'],
    recommendedLevel: 3,
  },
];

export function createInitialWorldProgress(): WorldProgress {
  return {
    discovered: ['outpost', 'zone_0', 'crypt'],
    clearedDungeons: [],
    defeatedZoneBosses: [],
    quests: createInitialQuests(),
    unlockedLoreIds: getDefaultUnlockedLoreIds(),
  };
}

export function discoverNode(world: WorldProgress, id: WorldZoneId | DungeonId): void {
  if (!world.discovered.includes(id)) {
    world.discovered.push(id);
  }
}

export function buildOutpostLevel(): LevelDefinition {
  const width = 1920;
  const height = 1400;
  const cx = width / 2;
  const cy = height / 2 + 40;
  const gateX = cx;
  const gateY = 128;

  const trees = [];
  // Dense perimeter forest framing the village, leaving the North Village Gate open!
  for (let x = 36; x <= width - 36; x += 92) {
    if (Math.abs(x - gateX) > 125) {
      trees.push({ x, y: 38, radius: 26, canopyRadius: 62, hueShift: 0, variant: 'pine' as const });
    }
    trees.push({ x, y: height - 38, radius: 26, canopyRadius: 62, hueShift: 0, variant: 'ancient' as const });
  }
  for (let y = 120; y <= height - 120; y += 92) {
    trees.push({ x: 38, y, radius: 26, canopyRadius: 62, hueShift: 0, variant: 'pine' as const });
    trees.push({ x: width - 38, y, radius: 26, canopyRadius: 62, hueShift: 0, variant: 'ancient' as const });
  }
  // Decorative interior courtyard trees giving cozy depth without blocking pathways
  const decorSpots = [
    { x: cx - 580, y: cy - 360, variant: 'ancient' as const },
    { x: cx + 580, y: cy - 360, variant: 'ancient' as const },
    { x: cx - 640, y: cy + 320, variant: 'pine' as const },
    { x: cx + 640, y: cy + 320, variant: 'pine' as const },
    { x: cx - 220, y: cy - 340, variant: 'pine' as const },
    { x: cx + 220, y: cy - 340, variant: 'pine' as const },
  ];
  for (const s of decorSpots) {
    trees.push({ x: s.x, y: s.y, radius: 24, canopyRadius: 56, hueShift: 0, variant: s.variant });
  }

  return {
    index: -1,
    isHub: true,
    name: 'Desa Kiki',
    subtitle: 'Suaka Api Unggun · Kuartet Penjelajah',
    width,
    height,
    ambientColor: '#132620',
    groundColor: '#18241d',
    fogOpacity: 0.3,
    fogTint: '#091411',
    spawn: { x: cx, y: cy + 120 },
    campfirePos: { x: cx, y: cy },
    merchantPos: { x: cx + 310, y: cy - 40 },
    gatePos: { x: gateX, y: gateY },
    gateWidth: 210,
    gateY,
    gateOpen: true,
    bossArenaCenter: { x: cx, y: -400 },
    bossArenaRadius: 10,
    bossKind: 'gnarlroot',
    objectivePuzzle: 'Jelajahi Desa Kiki, tekan F1–F4 untuk ganti hero, lalu keluar lewat Gerbang Utara!',
    objectiveBoss: 'Jelajahi Desa Kiki, tekan F1–F4 untuk ganti hero, lalu keluar lewat Gerbang Utara!',
    trees,
    walls: [],
    hazards: [],
    interactables: [
      {
        id: 'hub-cf',
        kind: 'campfire',
        x: cx,
        y: cy,
        radius: 38,
        label: 'Api Unggun Besar · Pulihkan HP, Minyak & Tempa',
      },
      {
        id: 'hub-board',
        kind: 'quest_board',
        x: cx + 118,
        y: cy + 28,
        radius: 30,
        label: 'Papan Misi Desa (Buka Quest Log)',
      },
      {
        id: 'hub-gate',
        kind: 'village_gate',
        x: gateX,
        y: gateY + 26,
        radius: 56,
        label: 'Gerbang Utara · Keluar ke Whispering Canopy',
      },
      {
        id: 'hub-shrine',
        kind: 'hero_shrine',
        x: cx,
        y: cy - 230,
        radius: 36,
        label: 'Hero Shrine · Info Kuartet & Preset Build',
      },
      // District West: Blacksmith Forge
      {
        id: 'npc-eryna',
        kind: 'npc',
        npcId: 'eryna',
        x: cx - 310,
        y: cy - 40,
        radius: 32,
        label: 'Eryna · Pandai Besi (Tempa & Reforge Elemen)',
        ambientBubble: 'Tiga gear berelemen sama = Synergy dahsyat!',
      },
      // District East: Merchant Plaza
      {
        id: 'npc-kaelen',
        kind: 'npc',
        npcId: 'kaelen',
        x: cx + 310,
        y: cy - 40,
        radius: 32,
        label: 'Kaelen · Pedagang (Beli/Jual Gear & Buff)',
        ambientBubble: 'Diskon spesial sebelum kabut makin pekat!',
      },
      // District South-West: Scout Watchpost & Training Dummy
      {
        id: 'npc-sylas',
        kind: 'npc',
        npcId: 'sylas',
        x: cx - 290,
        y: cy + 215,
        radius: 32,
        label: 'Sylas · Pengintai (Misi Bounty)',
        ambientBubble: 'Coba combo Triad di boneka latihan sana!',
      },
      {
        id: 'hub-dummy',
        kind: 'training_dummy',
        x: cx - 420,
        y: cy + 235,
        radius: 26,
        label: 'Boneka Latihan (Tes Combo F1–F4 & Elemental Triad)',
        dummyTotalDmg: 0,
        dummyResetTimer: 0,
      },
      // District South-East: Herbalist Garden & Lore Tablet
      {
        id: 'npc-mora',
        kind: 'npc',
        npcId: 'mora',
        x: cx + 290,
        y: cy + 215,
        radius: 32,
        label: 'Mora · Ahli Herbal & Lore (Side Quest)',
        ambientBubble: 'Kiki tidak jahat... ia hanya terluka.',
      },
      {
        id: 'lore-village-1',
        kind: 'lore_tablet',
        loreId: 'shattered_veil',
        x: cx + 435,
        y: cy + 225,
        radius: 28,
        label: 'Baca Prasasti Kuno (Buka Lore Codex)',
        title: 'Tragedi Kiki, Penjaga yang Ketakutan',
        body: 'Ukiran tua di taman Mora bercerita: Kiki dulu melindungi desa ini dari badai. Saat Segel Empat Cahaya retak, rasa takutnya menjelma menjadi kabut yang menelan seluruh hutan.',
      },
      // Flank Dungeon Portals in the northern village terrace
      {
        id: 'portal-dungeon-crypt',
        kind: 'dungeon_portal',
        dungeonId: 'crypt',
        x: cx - 430,
        y: cy - 235,
        radius: 36,
        label: 'Portal Dungeon · Sunken Root Crypt (Lv.1)',
      },
      {
        id: 'portal-dungeon-bell',
        kind: 'dungeon_portal',
        dungeonId: 'belltower',
        x: cx + 430,
        y: cy - 235,
        radius: 36,
        label: 'Portal Dungeon · Mistbound Belltower (Lv.2)',
      },
    ],
    enemySpawns: [],
    puzzle: { type: 'rune_order', solved: true },
    introTitle: 'Desa Kiki — Suaka Empat Cahaya',
    introBody:
      'Kau dan ketiga kawanmu (Lyra, Vane, Sera) berlindung di bawah api unggun Desa Kiki. Tekan F1–F4 kapan saja untuk bertukar hero utama, kunjungi 4 penjaga desa, lalu lewati Gerbang Utara menuju Whispering Canopy!',
  };
}
