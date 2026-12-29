import type { DialogueScriptLine, HeroClassId, LoreEntry, NpcId, QuestState } from './types';

export const SQUAD_MEMBERS: Record<HeroClassId, { name: string; title: string; origin: string; voice: string }> = {
  fighter: {
    name: 'Nathaniel',
    title: 'Pewaris Lentera',
    origin: 'Desa Kiki',
    voice: 'Teguh & penuh rasa ingin tahu; menolak membiarkan kabut menelan kawan-kawannya.',
  },
  archer: {
    name: 'Lyra',
    title: 'Pemanah Angin Beku',
    origin: 'Pesisir Utara',
    voice: 'Tajam dan tenang; panah esnya tak pernah meleset menembus kabut rawa.',
  },
  assassin: {
    name: 'Vane',
    title: 'Pemburu Bayangan',
    origin: 'Bekas Pengawal Segel',
    voice: 'Pendiam tapi setia; memahami retakan gelap di balik kutukan Kiki.',
  },
  mage: {
    name: 'Sera',
    title: 'Sarjana Segel',
    origin: 'Menara Lonceng',
    voice: 'Cerdas & berani; merangkai ulang resonansi 3 Elemen menjadi Triad.',
  },
};

export const LORE_ENTRIES: LoreEntry[] = [
  {
    id: 'origin_nathaniel',
    category: 'kisah',
    title: 'Malam Retaknya Segel Empat Cahaya',
    subtitle: 'Prolog Ekspedisi',
    accent: '#f2b857',
    defaultUnlocked: true,
    body: 'Di usia 20 tahun, Nathaniel mengikuti suara lonceng gaib ke hutan terlarang bernama Kiki Forest. Ketika kabut menutup jalan pulang, ia menemukan tiga penyintas lain di bawah api unggun Desa Kiki — bersama mereka, empat lentera kuno kembali menyala.',
  },
  {
    id: 'desa_kiki',
    category: 'kisah',
    title: 'Desa Kiki, Suaka Terakhir',
    subtitle: 'Benteng Api Unggun',
    accent: '#82f59b',
    defaultUnlocked: true,
    body: 'Desa kecil ini dibangun di atas Lingkaran Batu Purba yang menolak kabut jahat. Kaelen menjaga arus perbekalan, Eryna menghidupkan tungku elemen, Sylas mengawasi gerbang hutan, dan Mora merawat bunga Moonpetal yang menangkal racun.',
  },
  {
    id: 'shattered_veil',
    category: 'kisah',
    title: 'Tragedi Kiki, Penjaga yang Ketakutan',
    subtitle: 'Arsip Mora',
    accent: '#c485ff',
    body: 'Kiki bukanlah raja iblis. Dahulu ia adalah roh penjaga hutan yang merajut empat cahaya — Api, Es, Petir, dan Alam — untuk melindungi manusia. Saat segel itu dipecahkan oleh serakahnya para penambang kuno, rasa takutnya berubah menjadi kabut abadi.',
  },
  {
    id: 'squad_bond',
    category: 'tokoh',
    title: 'Ikatan Kuartet: Nathaniel, Lyra, Vane & Sera',
    subtitle: 'Squad 4-Hero',
    accent: '#7ee6ff',
    defaultUnlocked: true,
    body: 'Tidak ada satu pun yang mampu menembus Kiki Forest sendirian. Tekan F1–F4 kapan saja untuk bertukar peran di garis depan — saat seorang hero melangkah maju, tiga rekannya menjaga formasi dari belakang dan membantu menumpuk elemen!',
  },
  {
    id: 'npc_wardens',
    category: 'tokoh',
    title: 'Empat Penjaga Desa Kiki',
    subtitle: 'Kaelen · Eryna · Sylas · Mora',
    accent: '#ffd98a',
    defaultUnlocked: true,
    body: 'Kaelen menukar koin dengan perbekalan langka. Eryna menempa senjata & mengubah elemen gear. Sylas memburu monster elit serta menjaga boneka latihan di posnya. Mora menyimpan catatan kuno Kiki dan meminta bantuan memetik bunga Moonpetal.',
  },
  {
    id: 'lore_gnarlroot',
    category: 'musuh',
    title: 'Gnarlroot — Penjaga Akar',
    subtitle: 'Bos Wilayah I · Lemah: 🔥 Fire',
    accent: '#89e86f',
    body: 'Pohon purba berusia seribu tahun yang kehilangan arah setelah segel retak. Kulit kayunya tebal menahan sabetan biasa — hantam perisai alamnya dengan tebasan atau Bola Api!',
  },
  {
    id: 'lore_vespera',
    category: 'musuh',
    title: 'Vespera — Ratu Kabut Rawa',
    subtitle: 'Bos Wilayah II · Lemah: ⚡ Volt',
    accent: '#7df2f2',
    body: 'Roh rawa yang bersembunyi di balik pantulan air. Saat hujan dan kabut memekat, sambaran Volt menembus air untuk menyetrum dan mematahkan tirai kabutnya.',
  },
  {
    id: 'lore_kiki',
    category: 'musuh',
    title: 'Kiki — The Hollow Sovereign',
    subtitle: 'Bos Akhir · Fase II Berganti Perisai',
    accent: '#d68fff',
    body: 'Penguasa jantung hutan yang menyatukan seluruh kutukan. Ia menukar perisai elemennya di Fase Kedua — gunakan perpindahan F1–F4 untuk menghancurkan setiap perisainya!',
  },
  {
    id: 'triad_guide',
    category: 'triad',
    title: 'Hukum Elemental Triad (3 Stack)',
    subtitle: 'Resonansi Reaksi',
    accent: '#ff94e8',
    defaultUnlocked: true,
    body: 'Setiap serangan elemen menempelkan 1 stack pada musuh. Saat mencapai 3 stack, ledakan Triad terpicu!\n• 🔥×3 SUPERNOVA (ledakan bakar)\n• ❄×3 DEEP FREEZE (beku 3 detik)\n• ⚡×3 OVERCHARGE (petir berantai)\n• 🔥+❄+⚡ PRISMATIC CATACLYSM (damage ekstrem!)\n• 🌿+🔥+☽ BLIGHTED PLAGUE\n• ⚡+❄+☽ VOID TEMPEST',
  },
];

export const NPC_AMBIENT_LINES: Record<NpcId, string[]> = {
  kaelen: [
    'Diskon spesial sebelum kabut makin pekat!',
    'Bawa pulang harta dari Dungeon, aku beli mahal.',
    'Minyak lentera habis? Jangan mati di gelap.',
  ],
  eryna: [
    'Tiga gear berelemen sama = Synergy dahsyat!',
    'Api tungku ini tak pernah padam sejak segel retak.',
    'Bawa senjatamu kalau mau ganti elemen!',
  ],
  sylas: [
    'Coba combo Triad di boneka latihan sana!',
    'Gerbang utara langsung tembus Whispering Canopy.',
    'Monster elit berkeliaran dekat pohon kuno.',
  ],
  mora: [
    'Kiki tidak jahat... ia hanya terluka.',
    'Moonpetal hanya mekar di bawah cahaya lentera.',
    'Tekan L untuk membaca arsip yang kau temukan.',
  ],
};

export function unlockLore(unlockedIds: string[], loreId: string): boolean {
  if (unlockedIds.includes(loreId)) return false;
  if (!LORE_ENTRIES.some((e) => e.id === loreId)) return false;
  unlockedIds.push(loreId);
  return true;
}

export function getDefaultUnlockedLoreIds(): string[] {
  return LORE_ENTRIES.filter((e) => e.defaultUnlocked).map((e) => e.id);
}

export function getNpcDialogueScript(npcId: NpcId, quests: QuestState[]): DialogueScriptLine[] {
  const hasReady = quests.some((q) => q.giverNpc === npcId && q.status === 'ready');
  switch (npcId) {
    case 'kaelen':
      return [
        {
          speaker: 'kaelen',
          name: 'Kaelen',
          role: 'Pedagang Pengembara',
          mood: 'smile',
          text: 'Selamat datang kembali di Desa Kiki, Nathaniel. Kau dan tiga kawanmu selalu tampak lebih siap setiap kali melewati api unggun.',
        },
        {
          speaker: 'kaelen',
          name: 'Kaelen',
          role: 'Pedagang Pengembara',
          mood: 'calm',
          text: 'Kalau mau bertahan di Dungeon, selalu sedia Kunci Berkarat, Ramuan, dan satu Berkah sebelum keluar gerbang utara.',
        },
      ];
    case 'eryna':
      return [
        {
          speaker: 'eryna',
          name: 'Eryna',
          role: 'Pandai Besi Elemen',
          mood: 'urgent',
          text: 'Perhatikan perisai elemen di tubuh monster elit! Hantam dengan hero yang elemennya cocok supaya perisainya hancur berkeping-keping.',
        },
        {
          speaker: 'eryna',
          name: 'Eryna',
          role: 'Pandai Besi Elemen',
          mood: 'calm',
          text: 'Aku bisa mengubah elemen itemmu (Reforge) seharga 40 Gold atau menempa tingkat Senjata & Armor. Mau mulai sekarang?',
        },
      ];
    case 'sylas':
      return hasReady
        ? [
            {
              speaker: 'sylas',
              name: 'Sylas',
              role: 'Pengintai Hutan',
              mood: 'smile',
              text: 'Kerja bagus! Kabar keberhasilanmu sudah terdengar sampai menara jaga. Ambil hadiahmu sebelum misi berikutnya dimulai.',
            },
          ]
        : [
            {
              speaker: 'sylas',
              name: 'Sylas',
              role: 'Pengintai Hutan',
              mood: 'urgent',
              text: 'Gerbang utara terhubung langsung ke Whispering Canopy. Kalau ingin melatih combo F1–F4, pukul dulu Boneka Latihan di dekat panjiku.',
            },
            {
              speaker: 'sylas',
              name: 'Sylas',
              role: 'Pengintai Hutan',
              mood: 'calm',
              text: 'Kuartetmu punya keunggulan besar: jangan takut menukar Lyra, Vane, atau Sera saat musuh mulai membentuk perisai.',
            },
          ];
    case 'mora':
      return hasReady
        ? [
            {
              speaker: 'mora',
              name: 'Mora',
              role: 'Ahli Herbal & Penjaga Lore',
              mood: 'smile',
              text: 'Cahaya Moonpetal bergetar hangat di tanganmu. Kau benar-benar mendengarkan suara hutan ini.',
            },
          ]
        : [
            {
              speaker: 'mora',
              name: 'Mora',
              role: 'Ahli Herbal & Penjaga Lore',
              mood: 'mystic',
              text: 'Kiki bukan monster tanpa hati. Dahulu ia menjaga seluruh desa ini... sampai Segel Empat Cahaya retak pada malam hujan lebat.',
            },
            {
              speaker: 'mora',
              name: 'Mora',
              role: 'Ahli Herbal & Penjaga Lore',
              mood: 'calm',
              text: 'Bacalah Prasasti Kuno di dekat tamanku dan di seluruh hutan. Semua fragmen sejarah tersimpan rapi di Codex (L).',
            },
          ];
  }
}

export function getBossIntroLore(bossKind: string): { lore: string; color: string } {
  switch (bossKind) {
    case 'gnarlroot':
      return { lore: 'Akar purba yang terbangun oleh ketakutan — lemah terhadap 🔥 Fire!', color: '#89e86f' };
    case 'vespera':
      return { lore: 'Bayangan rawa yang menari di atas air — lemah terhadap ⚡ Volt!', color: '#7df2f2' };
    case 'kiki':
      return { lore: 'Penjaga yang terluka & terkorupsi kabut — hancurkan perisai elemennya!', color: '#d68fff' };
    case 'rotfang':
      return { lore: 'Taring akar dari makam bawah tanah — lemah terhadap 🔥 Fire!', color: '#a8f078' };
    case 'mistHerald':
      return { lore: 'Penyeru badai menara lonceng — lemah terhadap ⚡ Volt!', color: '#7ee6ff' };
    default:
      return { lore: 'Panglima kuil terlarang yang bangkit kembali — gunakan kombo Triad!', color: '#c485ff' };
  }
}
