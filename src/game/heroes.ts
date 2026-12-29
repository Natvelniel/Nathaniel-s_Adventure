import { ELEMENT_META } from './elements';
import type { ElementKind, HeroClassId } from './types';

export interface HeroSkillMeta {
  name: string;
  element: ElementKind;
  cooldown: number;
  desc: string;
  icon: string;
}

export interface HeroClassConfig {
  id: HeroClassId;
  name: string;
  title: string;
  desc: string;
  passiveName: string;
  passiveDesc: string;
  defaultElement: ElementKind;
  attackType: 'melee' | 'arrow' | 'dagger' | 'orb';
  baseHpBonus: number;
  baseDmgMult: number;
  baseCritBonus: number;
  baseCritDmgMult: number;
  baseDefBonus: number;
  baseSpeedBonus: number;
  attackCooldownMult: number;
  rangeBonus: number;
  dashCooldownMult: number;
  cloakColor: string;
  trimColor: string;
  skills: {
    q: HeroSkillMeta;
    e: HeroSkillMeta;
    r: HeroSkillMeta;
  };
}

export const HERO_CLASSES: Record<HeroClassId, HeroClassConfig> = {
  fighter: {
    id: 'fighter',
    name: 'Fighter',
    title: 'Penjaga Tebasan',
    desc: 'Petarung jarak dekat tangguh dengan tebasan busur lebar, HP besar, dan pertahanan kokoh.',
    passiveName: 'Iron Resolve',
    passiveDesc: '+25% Max HP, +4 Defense, & knockback serangan lebih kuat.',
    defaultElement: 'fire',
    attackType: 'melee',
    baseHpBonus: 35,
    baseDmgMult: 1.08,
    baseCritBonus: 0,
    baseCritDmgMult: 1.65,
    baseDefBonus: 4,
    baseSpeedBonus: 0,
    attackCooldownMult: 1.0,
    rangeBonus: 8,
    dashCooldownMult: 1.0,
    cloakColor: '#4e2f2b',
    trimColor: '#f2b857',
    skills: {
      q: {
        name: 'Gelombang Bara',
        element: 'fire',
        cooldown: 4.5,
        desc: 'Tebasan gelombang api jarak menengah yang menembus musuh.',
        icon: '🔥',
      },
      e: {
        name: 'Suar Lentera',
        element: 'volt',
        cooldown: 8,
        desc: 'Ledakan petir-cahaya yang men-stun musuh & menyingkap Vespera.',
        icon: '⚡',
      },
      r: {
        name: 'Perisai Akar',
        element: 'nature',
        cooldown: 11,
        desc: 'Pelindung sementara: -60% damage masuk & dorong mundur musuh.',
        icon: '⛨',
      },
    },
  },
  archer: {
    id: 'archer',
    name: 'Archer',
    title: 'Pemburu Kabut',
    desc: 'Penembak jarak jauh akurat dengan panah es cepat, peluang crit tinggi, dan kontrol area.',
    passiveName: 'Eagle Eye',
    passiveDesc: '+16% Critical Chance & jangkauan panah sangat jauh.',
    defaultElement: 'frost',
    attackType: 'arrow',
    baseHpBonus: 0,
    baseDmgMult: 0.96,
    baseCritBonus: 0.16,
    baseCritDmgMult: 1.75,
    baseDefBonus: 1,
    baseSpeedBonus: 18,
    attackCooldownMult: 0.92,
    rangeBonus: 260,
    dashCooldownMult: 0.92,
    cloakColor: '#254a3b',
    trimColor: '#7ee6e8',
    skills: {
      q: {
        name: 'Hujan Panah',
        element: 'frost',
        cooldown: 4.2,
        desc: 'Melepas 5 panah es kipas yang menumpuk stack Frost.',
        icon: '❄',
      },
      e: {
        name: 'Panah Beracun',
        element: 'nature',
        cooldown: 7.5,
        desc: 'Tembakan akar beracun yang melumpuhkan & memberi Poison.',
        icon: '🌿',
      },
      r: {
        name: 'Lompat Mundur',
        element: 'volt',
        cooldown: 8.5,
        desc: 'Mundur cepat sambil menembak kilat & memberi buff Haste.',
        icon: '»',
      },
    },
  },
  assassin: {
    id: 'assassin',
    name: 'Assassin',
    title: 'Bayangan Kiki',
    desc: 'Penyerang super cepat dengan tusukan belati beruntun, stealth, dan critical mematikan.',
    passiveName: 'Shadow Step',
    passiveDesc: '+32 Gerak, Dash lebih singkat, & +35% Critical Damage.',
    defaultElement: 'shadow',
    attackType: 'dagger',
    baseHpBonus: -10,
    baseDmgMult: 1.05,
    baseCritBonus: 0.14,
    baseCritDmgMult: 2.05,
    baseDefBonus: 0,
    baseSpeedBonus: 32,
    attackCooldownMult: 0.72,
    rangeBonus: -4,
    dashCooldownMult: 0.72,
    cloakColor: '#2a1f3d',
    trimColor: '#c07bff',
    skills: {
      q: {
        name: 'Belati Bayangan',
        element: 'shadow',
        cooldown: 3.4,
        desc: 'Lempar 3 belati bayangan yang memberi Bleed & Shadow stack.',
        icon: '🗡',
      },
      e: {
        name: 'Langkah Kelam',
        element: 'volt',
        cooldown: 6.5,
        desc: 'Berkedip cepat & sambar petir di sekitar Nathaniel.',
        icon: '⚡',
      },
      r: {
        name: 'Tirai Asap',
        element: 'shadow',
        cooldown: 10.5,
        desc: 'Masuk Stealth 4 detik, stun musuh sekitar, & beri Vulnerable.',
        icon: '◌',
      },
    },
  },
  mage: {
    id: 'mage',
    name: 'Mage',
    title: 'Penyihir Segel',
    desc: 'Ahli elemen jarak menengah dengan orb arcane pencari target & ledakan Triad ekstrem.',
    passiveName: 'Arcane Flux',
    passiveDesc: 'Serangan dasar homing & +18% Damage elemen.',
    defaultElement: 'volt',
    attackType: 'orb',
    baseHpBonus: -5,
    baseDmgMult: 1.18,
    baseCritBonus: 0.08,
    baseCritDmgMult: 1.75,
    baseDefBonus: 1,
    baseSpeedBonus: 10,
    attackCooldownMult: 1.05,
    rangeBonus: 210,
    dashCooldownMult: 0.96,
    cloakColor: '#1f3652',
    trimColor: '#9b87ff',
    skills: {
      q: {
        name: 'Bola Api',
        element: 'fire',
        cooldown: 3.8,
        desc: 'Bola api meledak luas yang membakar & memberi Fire stack.',
        icon: '🔥',
      },
      e: {
        name: 'Nova Es',
        element: 'frost',
        cooldown: 7.2,
        desc: 'Cincin es beku di sekitar caster — membekukan musuh!',
        icon: '❄',
      },
      r: {
        name: 'Badai Petir',
        element: 'volt',
        cooldown: 10,
        desc: 'Menyambar 5 musuh terdekat dengan petir berantai.',
        icon: '⚡',
      },
    },
  },
};

export const HERO_LIST: HeroClassConfig[] = [
  HERO_CLASSES.fighter,
  HERO_CLASSES.archer,
  HERO_CLASSES.assassin,
  HERO_CLASSES.mage,
];

export function getHeroElementColor(id: HeroClassId): string {
  return ELEMENT_META[HERO_CLASSES[id].defaultElement].color;
}
