import type { NpcDefinition, NpcId } from './types';

export const NPCS: Record<NpcId, NpcDefinition> = {
  kaelen: {
    id: 'kaelen',
    name: 'Kaelen',
    role: 'Pedagang Pengembara',
    color: '#2d4c5c',
    accent: '#6cf5ed',
    greeting:
      'Koin Gold selalu lebih berguna daripada harapan kosong di Kiki Forest. Mau beli perbekalan, Kunci Berkarat, atau Berkah Api?',
    actionLabel: 'Buka Toko Kaelen',
  },
  eryna: {
    id: 'eryna',
    name: 'Eryna',
    role: 'Pandai Besi & Penempa Elemen',
    color: '#5a3228',
    accent: '#ff9d47',
    greeting:
      'Tiga item berelemen sama bakal membangkitkan Synergy kuat! Bawa gear-mu ke sini kalau mau mengubah elemennya atau menempa senjata.',
    actionLabel: 'Buka Tempa & Reforge Elemen',
  },
  sylas: {
    id: 'sylas',
    name: 'Sylas',
    role: 'Pengintai Penjaga Hutan',
    color: '#2a4738',
    accent: '#82f59b',
    greeting:
      'Monster Elit dan Dungeon tersembunyi makin menggila sejak segel retak. Bantu aku memburu mereka dan kuberi hadiah langka.',
    actionLabel: 'Lihat Misi Bounty',
  },
  mora: {
    id: 'mora',
    name: 'Mora',
    role: 'Ahli Herbal & Penjaga Lore',
    color: '#3c2a54',
    accent: '#d699ff',
    greeting:
      'Kabut ini dulu tidak jahat—Kiki hanya ketakutan setelah segelnya pecah. Kumpulkan bunga Moonpetal dan pelajari reaksi 3 Elemen!',
    actionLabel: 'Lihat Quest Misteri',
  },
};
