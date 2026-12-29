import type { DialogueMood, SpeakerId } from '../game/types';

const MOOD_RING: Record<DialogueMood, string> = {
  calm: '#96b9a6',
  urgent: '#ff9654',
  mystic: '#c88cff',
  smile: '#ffd97a',
};

/**
 * Dramatically shaded semi-realistic dark-fantasy SVG character portraits
 * with sculpted facial anatomy, layered hair strands, metallic rim lighting,
 * iris catchlights, and painterly radial atmosphere.
 */
export function renderPortraitSvg(speaker: SpeakerId, mood: DialogueMood = 'calm', size = 64): string {
  const ring = MOOD_RING[mood];
  const cfg: Record<
    SpeakerId,
    {
      bgA: string;
      bgB: string;
      cloak: string;
      cloakDark: string;
      armor: string;
      hair: string;
      hairHi: string;
      accent: string;
      skin: string;
      skinShade: string;
      eye: string;
      hood?: boolean;
      beard?: boolean;
      icon: string;
    }
  > = {
    fighter: {
      bgA: '#4a291e', bgB: '#120d0c', cloak: '#6b3328', cloakDark: '#2e1511', armor: '#5a5f66',
      hair: '#2b1d14', hairHi: '#5a3f2d', accent: '#f2b857', skin: '#f2c8a2', skinShade: '#b8825d',
      eye: '#6e8c68', icon: '⚔',
    },
    archer: {
      bgA: '#1d4034', bgB: '#0c1412', cloak: '#255240', cloakDark: '#10261d', armor: '#5c4128',
      hair: '#694426', hairHi: '#a67648', accent: '#7ee6ff', skin: '#f6d2b6', skinShade: '#bf8b69',
      eye: '#4ea8b8', icon: '❄',
    },
    assassin: {
      bgA: '#36214c', bgB: '#0f0a17', cloak: '#2c1e3e', cloakDark: '#140c1f', armor: '#3b3746',
      hair: '#17131e', hairHi: '#3d3350', accent: '#c485ff', skin: '#e8c4aa', skinShade: '#a4775c',
      eye: '#b27bff', hood: true, icon: '☽',
    },
    mage: {
      bgA: '#23345d', bgB: '#0b101f', cloak: '#223a64', cloakDark: '#101d35', armor: '#4c4669',
      hair: '#272348', hairHi: '#5c528f', accent: '#ffe169', skin: '#f7d5be', skinShade: '#c29072',
      eye: '#ffd45e', hood: true, icon: '⚡',
    },
    kaelen: {
      bgA: '#223f4d', bgB: '#0c1418', cloak: '#294857', cloakDark: '#122229', armor: '#6b4e2b',
      hair: '#27272c', hairHi: '#585a64', accent: '#6cf5ed', skin: '#e8be9c', skinShade: '#a87654',
      eye: '#5cc4c4', beard: true, icon: '◈',
    },
    eryna: {
      bgA: '#542a1c', bgB: '#160d0a', cloak: '#633325', cloakDark: '#2a140e', armor: '#4d4845',
      hair: '#5c2419', hairHi: '#9b4430', accent: '#ff9d47', skin: '#eabf9c', skinShade: '#af7854',
      eye: '#d67838', icon: '⚒',
    },
    sylas: {
      bgA: '#203f2f', bgB: '#0b1410', cloak: '#284f39', cloakDark: '#12241a', armor: '#4a3d2d',
      hair: '#2d261d', hairHi: '#5c4e3d', accent: '#82f59b', skin: '#e4b895', skinShade: '#a37150',
      eye: '#74a86e', beard: true, icon: '➤',
    },
    mora: {
      bgA: '#3f2658', bgB: '#120b1a', cloak: '#402a59', cloakDark: '#1e122d', armor: '#2e4a38',
      hair: '#371d4d', hairHi: '#744896', accent: '#d699ff', skin: '#f2d2b8', skinShade: '#b88869',
      eye: '#be84f2', hood: true, icon: '✿',
    },
    narrator: {
      bgA: '#1d323a', bgB: '#091012', cloak: '#263940', cloakDark: '#121b1e', armor: '#263940',
      hair: '#7ee6ff', hairHi: '#ffffff', accent: '#7ee6ff', skin: '#7ee6ff', skinShade: '#3e7278',
      eye: '#7ee6ff', icon: '✦',
    },
  };
  const c = cfg[speaker] ?? cfg.narrator;
  const uid = `${speaker}-${mood}`;

  if (speaker === 'narrator') {
    return `<svg viewBox="0 0 96 96" width="${size}" height="${size}" aria-hidden="true">
      <defs>
        <radialGradient id="nbg-${uid}" cx="50%" cy="30%" r="72%">
          <stop offset="0%" stop-color="${c.bgA}"/>
          <stop offset="100%" stop-color="${c.bgB}"/>
        </radialGradient>
      </defs>
      <rect width="96" height="96" rx="14" fill="url(#nbg-${uid})" stroke="${ring}" stroke-width="2.5"/>
      <path d="M28 84 L32 26 L48 14 L64 26 L68 84 Z" fill="#2c3a40" stroke="#536e76" stroke-width="2"/>
      <path d="M32 26 L48 14 L48 84 L28 84 Z" fill="rgba(255,255,255,0.06)"/>
      <line x1="38" y1="34" x2="58" y2="34" stroke="${c.accent}" stroke-width="2.5" stroke-linecap="round"/>
      <line x1="38" y1="45" x2="54" y2="45" stroke="${c.accent}" stroke-width="2.2" stroke-linecap="round"/>
      <line x1="38" y1="56" x2="57" y2="56" stroke="${c.accent}" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="48" cy="24" r="3.4" fill="#fff"/>
    </svg>`;
  }

  return `<svg viewBox="0 0 96 96" width="${size}" height="${size}" aria-hidden="true">
    <defs>
      <radialGradient id="bg-${uid}" cx="35%" cy="24%" r="80%">
        <stop offset="0%" stop-color="${c.bgA}"/>
        <stop offset="100%" stop-color="${c.bgB}"/>
      </radialGradient>
      <linearGradient id="sk-${uid}" x1="25%" y1="10%" x2="85%" y2="90%">
        <stop offset="0%" stop-color="${c.skin}"/>
        <stop offset="68%" stop-color="${c.skinShade}"/>
        <stop offset="100%" stop-color="#6e4733"/>
      </linearGradient>
      <linearGradient id="cl-${uid}" x1="15%" y1="0%" x2="90%" y2="100%">
        <stop offset="0%" stop-color="${c.cloak}"/>
        <stop offset="100%" stop-color="${c.cloakDark}"/>
      </linearGradient>
    </defs>
    <rect width="96" height="96" rx="14" fill="url(#bg-${uid})" stroke="${ring}" stroke-width="2.4"/>
    <!-- Soft back rim glow -->
    <ellipse cx="48" cy="40" rx="28" ry="30" fill="${c.accent}" opacity="0.14"/>
    <!-- Layered cloak & sculpted armor pauldrons -->
    <path d="M8 96 Q14 58 48 56 Q82 58 88 96 Z" fill="url(#cl-${uid})" stroke="${c.accent}" stroke-width="1.6"/>
    <path d="M12 72 Q26 56 38 66 L36 96 L10 96 Z" fill="${c.armor}" opacity="0.9"/>
    <path d="M84 72 Q70 56 58 66 L60 96 L86 96 Z" fill="${c.armor}" opacity="0.68"/>
    <path d="M36 58 L48 76 L60 58" fill="none" stroke="${c.accent}" stroke-width="2.2"/>
    <circle cx="48" cy="70" r="3.4" fill="${c.accent}"/>
    <!-- Neck with chin cast shadow -->
    <path d="M40 50 L40 62 L56 62 L56 50 Z" fill="${c.skinShade}"/>
    <ellipse cx="48" cy="54" rx="10" ry="4" fill="rgba(40,20,12,0.42)"/>
    <!-- Back hair / hood volume -->
    ${c.hood ? `<path d="M20 62 Q18 12 48 11 Q78 12 76 62 L66 56 Q68 24 48 22 Q28 24 30 56 Z" fill="url(#cl-${uid})" stroke="${c.accent}" stroke-width="1.2"/>` : `<path d="M26 46 Q24 14 48 13 Q72 14 70 46 Z" fill="${c.hair}"/>`}
    <!-- Sculpted face with jawline -->
    <path d="M31 32 Q31 53 48 56 Q65 53 65 32 Q65 18 48 18 Q31 18 31 32 Z" fill="url(#sk-${uid})"/>
    <!-- Cheekbone highlight & warm nose bridge -->
    <ellipse cx="39" cy="40" rx="4.5" ry="2.2" fill="rgba(255,220,190,0.22)"/>
    <path d="M48 33 L46.5 43 L49.5 44" fill="none" stroke="rgba(120,70,45,0.52)" stroke-width="1.4" stroke-linecap="round"/>
    <!-- Optional beard for seasoned NPCs -->
    ${c.beard ? `<path d="M34 45 Q38 57 48 58 Q58 57 62 45 Q54 49 48 48 Q42 49 34 45 Z" fill="${c.hair}" opacity="0.92"/>` : ''}
    <!-- Sculpted eyebrows -->
    <path d="${mood === 'urgent' ? 'M35 32 L43 34' : 'M35 33 Q39 30.5 43 32.5'}" stroke="${c.hair}" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="${mood === 'urgent' ? 'M53 34 L61 32' : 'M53 32.5 Q57 30.5 61 33'}" stroke="${c.hair}" stroke-width="2" fill="none" stroke-linecap="round"/>
    <!-- Expressive detailed eyes with iris & specular catchlight -->
    <ellipse cx="39.5" cy="37" rx="3.4" ry="2.5" fill="#f8f2e8"/>
    <circle cx="40" cy="37" r="2.1" fill="${c.eye}"/>
    <circle cx="40" cy="37" r="1.05" fill="#111"/>
    <circle cx="39.1" cy="36.1" r="0.7" fill="#fff"/>
    <ellipse cx="56.5" cy="37" rx="3.4" ry="2.5" fill="#f8f2e8"/>
    <circle cx="56" cy="37" r="2.1" fill="${c.eye}"/>
    <circle cx="56" cy="37" r="1.05" fill="#111"/>
    <circle cx="55.1" cy="36.1" r="0.7" fill="#fff"/>
    <!-- Mouth -->
    ${mood === 'smile'
      ? '<path d="M43 48 Q48 51.5 53 47.8" fill="none" stroke="#6d3a2c" stroke-width="1.8" stroke-linecap="round"/>'
      : '<path d="M44 48.5 Q48 49.5 52 48.5" fill="none" stroke="#6d3a2c" stroke-width="1.6" stroke-linecap="round"/>'}
    <!-- Front layered hair locks with specular highlight -->
    <path d="M29 34 Q30 16 48 16 Q66 16 67 34 Q61 23 50 24 Q42 22 36 28 Q32 30 29 34 Z" fill="${c.hair}"/>
    <path d="M36 20 Q46 17 56 21" stroke="${c.hairHi}" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.75"/>
    <!-- Subtle vignette frame & class/role crest -->
    <circle cx="79" cy="79" r="11" fill="rgba(8,13,12,0.94)" stroke="${c.accent}" stroke-width="1.5"/>
    <text x="79" y="83" text-anchor="middle" font-size="11.5" fill="${c.accent}">${c.icon}</text>
  </svg>`;
}
