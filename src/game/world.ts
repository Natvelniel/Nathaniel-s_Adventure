import type { DungeonId, LevelDefinition, WorldNode, WorldProgress, WorldZoneId } from './types';
import { createInitialQuests } from './quests';

export const WORLD_NODES: WorldNode[] = [
  {
    id: 'outpost',
    name: 'Kiki Outpost',
    subtitle: 'Perkemahan Aman · 4 NPC & Hero Shrine',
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
    subtitle: 'Wilayah I · Boss: Gnarlroot',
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
    subtitle: 'Wilayah II · Boss: Vespera',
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
  };
}

export function discoverNode(world: WorldProgress, id: WorldZoneId | DungeonId): void {
  if (!world.discovered.includes(id)) {
    world.discovered.push(id);
  }
}

export function buildOutpostLevel(): LevelDefinition {
  const width = 1280;
  const height = 960;
  const cx = width / 2;
  const cy = height / 2 + 40;

  const trees = [];
  for (let x = 32; x <= width - 32; x += 92) {
    trees.push({ x, y: 32, radius: 26, canopyRadius: 58, hueShift: 0, variant: 'pine' as const });
    trees.push({ x, y: height - 32, radius: 26, canopyRadius: 58, hueShift: 0, variant: 'ancient' as const });
  }
  for (let y = 115; y <= height - 115; y += 92) {
    trees.push({ x: 32, y, radius: 26, canopyRadius: 58, hueShift: 0, variant: 'pine' as const });
    trees.push({ x: width - 32, y, radius: 26, canopyRadius: 58, hueShift: 0, variant: 'ancient' as const });
  }

  return {
    index: -1,
    isHub: true,
    name: 'Kiki Outpost',
    subtitle: 'Perkemahan Aman Para Penyintas',
    width,
    height,
    ambientColor: '#132620',
    groundColor: '#182b23',
    fogOpacity: 0.34,
    fogTint: '#091411',
    spawn: { x: cx, y: cy + 120 },
    campfirePos: { x: cx, y: cy },
    merchantPos: { x: cx + 195, y: cy - 30 },
    gatePos: { x: cx, y: 92 },
    gateWidth: 220,
    gateY: 92,
    gateOpen: true,
    bossArenaCenter: { x: cx, y: -400 },
    bossArenaRadius: 10,
    bossKind: 'gnarlroot',
    objectivePuzzle: 'Temui 4 NPC, atur Hero & Build, lalu tekan M untuk menjelajah!',
    objectiveBoss: 'Temui 4 NPC, atur Hero & Build, lalu tekan M untuk menjelajah!',
    trees,
    walls: [],
    hazards: [],
    interactables: [
      {
        id: 'hub-cf',
        kind: 'campfire',
        x: cx,
        y: cy,
        radius: 36,
        label: 'Api Unggun · Pulihkan HP, Minyak & Upgrade',
      },
      {
        id: 'hub-shrine',
        kind: 'hero_shrine',
        x: cx,
        y: cy - 165,
        radius: 34,
        label: 'Hero Shrine (Ganti Kelas: Fighter/Archer/Assassin/Mage)',
      },
      {
        id: 'npc-kaelen',
        kind: 'npc',
        npcId: 'kaelen',
        x: cx + 195,
        y: cy - 30,
        radius: 30,
        label: 'Kaelen · Pedagang (Beli/Jual Gear & Buff)',
      },
      {
        id: 'npc-eryna',
        kind: 'npc',
        npcId: 'eryna',
        x: cx - 195,
        y: cy - 30,
        radius: 30,
        label: 'Eryna · Pandai Besi (Tempa & Reforge Elemen)',
      },
      {
        id: 'npc-sylas',
        kind: 'npc',
        npcId: 'sylas',
        x: cx - 175,
        y: cy + 125,
        radius: 30,
        label: 'Sylas · Pengintai (Side Quest Bounty)',
      },
      {
        id: 'npc-mora',
        kind: 'npc',
        npcId: 'mora',
        x: cx + 175,
        y: cy + 125,
        radius: 30,
        label: 'Mora · Ahli Herbal (Side Quest & Lore)',
      },
      {
        id: 'portal-dungeon-crypt',
        kind: 'dungeon_portal',
        dungeonId: 'crypt',
        x: cx - 350,
        y: cy - 150,
        radius: 36,
        label: 'Portal Dungeon · Sunken Root Crypt (Lv.1)',
      },
      {
        id: 'portal-dungeon-bell',
        kind: 'dungeon_portal',
        dungeonId: 'belltower',
        x: cx + 350,
        y: cy - 150,
        radius: 36,
        label: 'Portal Dungeon · Mistbound Belltower (Lv.2)',
      },
    ],
    enemySpawns: [],
    puzzle: { type: 'rune_order', solved: true },
    introTitle: 'Selamat Datang di Kiki Outpost',
    introBody:
      'Satu-satunya tempat yang tidak tersentuh kabut pekat. Bicara dengan Kaelen, Eryna, Sylas, dan Mora untuk bersiap. Gunakan Hero Shrine untuk berganti kelas, lalu buka World Map (M) untuk memulai ekspedisi!',
  };
}
