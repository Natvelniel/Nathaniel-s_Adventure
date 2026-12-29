import type { QuestEventType, QuestState } from './types';

export function createInitialQuests(): QuestState[] {
  return [
    // Main Missions
    {
      id: 'main-z1',
      kind: 'main',
      giverNpc: null,
      title: 'Segel I: Whispering Canopy',
      desc: 'Pecahkan puzzle 3 Lentera Rune dan kalahkan Gnarlroot di utara.',
      eventType: 'kill_boss',
      target: 1,
      progress: 0,
      status: 'active',
      rewardGold: 120,
      rewardShards: 60,
      rewardKeys: 1,
    },
    {
      id: 'main-z2',
      kind: 'main',
      giverNpc: null,
      title: 'Segel II: Hollow Marsh',
      desc: 'Susun 3 Pilar Cermin Cahaya dan kalahkan Vespera.',
      eventType: 'kill_boss',
      target: 2,
      progress: 0,
      status: 'active',
      rewardGold: 180,
      rewardShards: 90,
      rewardItemRarity: 'rare',
    },
    {
      id: 'main-z3',
      kind: 'main',
      giverNpc: null,
      title: 'Segel III: Heart of Kiki',
      desc: 'Aktifkan Altar 3 Segel dan bebaskan Kiki, The Hollow Sovereign.',
      eventType: 'kill_boss',
      target: 3,
      progress: 0,
      status: 'active',
      rewardGold: 300,
      rewardShards: 150,
      rewardItemRarity: 'legendary',
    },
    // Side Quests — Sylas (Bounty)
    {
      id: 'sq-hunt-elites',
      kind: 'side',
      giverNpc: 'sylas',
      title: 'Pemburu Monster Elit',
      desc: 'Kalahkan 3 Monster Elit (yang memiliki aura lingkar putus-putus).',
      eventType: 'kill_elite',
      target: 3,
      progress: 0,
      status: 'available',
      rewardGold: 140,
      rewardShards: 65,
      rewardKeys: 1,
      rewardItemRarity: 'rare',
    },
    {
      id: 'sq-clear-dungeon',
      kind: 'side',
      giverNpc: 'sylas',
      title: 'Penakluk Dungeon',
      desc: 'Selesaikan 1 Dungeon mana pun hingga mengalahkan Boss Dungeon.',
      eventType: 'clear_dungeon',
      target: 1,
      progress: 0,
      status: 'available',
      rewardGold: 190,
      rewardShards: 85,
      rewardItemRarity: 'epic',
    },
    {
      id: 'sq-cursed-loot',
      kind: 'side',
      giverNpc: 'sylas',
      title: 'Pemecah Kutukan Peti',
      desc: 'Beranikan diri membuka 2 Peti Terkutuk (ungu) dan kalahkan penyergapnya.',
      eventType: 'open_cursed',
      target: 2,
      progress: 0,
      status: 'available',
      rewardGold: 150,
      rewardShards: 70,
      rewardKeys: 1,
    },
    // Side Quests — Mora (Herbal & Mastery)
    {
      id: 'sq-herbs',
      kind: 'side',
      giverNpc: 'mora',
      title: 'Bunga Moonpetal',
      desc: 'Kumpulkan 3 bunga Moonpetal bercahaya di wilayah Kiki Forest.',
      eventType: 'collect_herb',
      target: 3,
      progress: 0,
      status: 'available',
      rewardGold: 95,
      rewardShards: 55,
      rewardItemRarity: 'uncommon',
    },
    {
      id: 'sq-parry',
      kind: 'side',
      giverNpc: 'mora',
      title: 'Refleks Penjaga',
      desc: 'Lakukan 3 Parry sempurna (Klik Kanan / C) terhadap serangan musuh.',
      eventType: 'land_parry',
      target: 3,
      progress: 0,
      status: 'available',
      rewardGold: 110,
      rewardShards: 60,
      rewardItemRarity: 'rare',
    },
    {
      id: 'sq-triad',
      kind: 'side',
      giverNpc: 'mora',
      title: 'Ahli Reaksi Triad',
      desc: 'Picu 4 kali ledakan Elemental Triad (tumpuk 3 stack elemen di musuh).',
      eventType: 'trigger_triad',
      target: 4,
      progress: 0,
      status: 'available',
      rewardGold: 135,
      rewardShards: 75,
      rewardItemRarity: 'epic',
    },
  ];
}

export function acceptQuest(quests: QuestState[], questId: string): boolean {
  const q = quests.find((x) => x.id === questId);
  if (!q || q.status !== 'available') return false;
  q.status = 'active';
  return true;
}

export function trackQuestEvent(
  quests: QuestState[],
  eventType: QuestEventType,
  amount = 1
): QuestState[] {
  const newlyReady: QuestState[] = [];
  for (const q of quests) {
    if (q.status !== 'active' || q.eventType !== eventType) continue;
    q.progress = Math.min(q.target, q.progress + amount);
    if (q.progress >= q.target) {
      q.status = 'ready';
      newlyReady.push(q);
    }
  }
  return newlyReady;
}

export function claimQuestReward(
  quests: QuestState[],
  questId: string
): QuestState | null {
  const q = quests.find((x) => x.id === questId);
  if (!q || q.status !== 'ready') return null;
  q.status = 'completed';
  return q;
}
