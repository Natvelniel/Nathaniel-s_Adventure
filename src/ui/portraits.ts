import type { DialogueMood, SpeakerId } from '../game/types';

const MOOD_RING: Record<DialogueMood, string> = {
  calm: '#89b4a0',
  urgent: '#ff9052',
  mystic: '#c485ff',
  smile: '#ffd97a',
};

/**
 * Crisp inline dark-fantasy SVG portraits (0 KB external assets, sharp at any DPR).
 */
export function renderPortraitSvg(speaker: SpeakerId, mood: DialogueMood = 'calm', size = 64): string {
  const ring = MOOD_RING[mood];
  const cfg: Record<SpeakerId, { bg: string; cloak: string; hair: string; accent: string; skin: string; icon: string }> = {
    fighter: { bg: '#2c1f1c', cloak: '#6b352c', hair: '#3b291d', accent: '#f2b857', skin: '#efc8a8', icon: '⚔' },
    archer: { bg: '#162b26', cloak: '#255240', hair: '#6e4e2e', accent: '#7ee6ff', skin: '#f2ceb4', icon: '❄' },
    assassin: { bg: '#20152c', cloak: '#312147', hair: '#1d1828', accent: '#c485ff', skin: '#e6c2aa', icon: '☽' },
    mage: { bg: '#162036', cloak: '#263f6b', hair: '#2e2b4e', accent: '#ffe169', skin: '#f5d2ba', icon: '⚡' },
    kaelen: { bg: '#172830', cloak: '#2d4c5c', hair: '#272a30', accent: '#6cf5ed', skin: '#e5bc9c', icon: '◈' },
    eryna: { bg: '#2f1c17', cloak: '#6b3629', hair: '#692a1e', accent: '#ff9d47', skin: '#e9bd9b', icon: '⚒' },
    sylas: { bg: '#172920', cloak: '#2a523b', hair: '#302b22', accent: '#82f59b', skin: '#e2b693', icon: '➤' },
    mora: { bg: '#261933', cloak: '#432d5e', hair: '#3c2154', accent: '#d699ff', skin: '#efd0b6', icon: '✿' },
    narrator: { bg: '#142026', cloak: '#263940', hair: '#7ee6ff', accent: '#7ee6ff', skin: '#7ee6ff', icon: '✦' },
  };
  const c = cfg[speaker] ?? cfg.narrator;

  if (speaker === 'narrator') {
    return `<svg viewBox="0 0 80 80" width="${size}" height="${size}" aria-hidden="true">
      <rect width="80" height="80" rx="14" fill="${c.bg}" stroke="${ring}" stroke-width="2.5"/>
      <path d="M26 66 L28 24 L40 14 L52 24 L54 66 Z" fill="#2d3e46" stroke="${c.accent}" stroke-width="2"/>
      <line x1="34" y1="30" x2="46" y2="30" stroke="${c.accent}" stroke-width="2.5" stroke-linecap="round"/>
      <line x1="34" y1="40" x2="46" y2="40" stroke="${c.accent}" stroke-width="2.5" stroke-linecap="round"/>
      <line x1="34" y1="50" x2="42" y2="50" stroke="${c.accent}" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="40" cy="22" r="3" fill="#fff"/>
    </svg>`;
  }

  return `<svg viewBox="0 0 80 80" width="${size}" height="${size}" aria-hidden="true">
    <defs>
      <radialGradient id="pg-${speaker}" cx="50%" cy="35%" r="65%">
        <stop offset="0%" stop-color="${c.accent}" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="${c.bg}" stop-opacity="1"/>
      </radialGradient>
    </defs>
    <rect width="80" height="80" rx="14" fill="url(#pg-${speaker})" stroke="${ring}" stroke-width="2.5"/>
    <!-- Shoulders & Cloak -->
    <path d="M12 80 Q14 50 40 50 Q66 50 68 80 Z" fill="${c.cloak}" stroke="${c.accent}" stroke-width="1.8"/>
    <path d="M30 50 L40 62 L50 50" fill="none" stroke="${c.accent}" stroke-width="2"/>
    <!-- Neck -->
    <rect x="34" y="42" width="12" height="10" rx="4" fill="${c.skin}"/>
    <!-- Head -->
    <circle cx="40" cy="34" r="16" fill="${c.skin}"/>
    <!-- Hair / Hood -->
    <path d="M23 34 Q24 14 40 15 Q56 14 57 34 Q52 24 40 24 Q28 24 23 34 Z" fill="${c.hair}"/>
    ${speaker === 'assassin' || speaker === 'mage' ? `<path d="M19 42 Q21 11 40 11 Q59 11 61 42 Q55 24 40 22 Q25 24 19 42 Z" fill="${c.cloak}" opacity="0.88"/>` : ''}
    <!-- Eyes -->
    <ellipse cx="34" cy="35" rx="2.2" ry="2.4" fill="#18181b"/>
    <ellipse cx="46" cy="35" rx="2.2" ry="2.4" fill="#18181b"/>
    <circle cx="33.5" cy="34.2" r="0.8" fill="#fff"/>
    <circle cx="45.5" cy="34.2" r="0.8" fill="#fff"/>
    <!-- Subtle expression mouth -->
    ${mood === 'smile'
      ? '<path d="M35 42 Q40 46 45 42" fill="none" stroke="#6b3e30" stroke-width="1.6" stroke-linecap="round"/>'
      : mood === 'urgent'
        ? '<line x1="36" y1="43" x2="44" y2="42" stroke="#6b3e30" stroke-width="1.6" stroke-linecap="round"/>'
        : '<path d="M36 43 Q40 44.5 44 43" fill="none" stroke="#6b3e30" stroke-width="1.5" stroke-linecap="round"/>'}
    <!-- Class/Role badge -->
    <circle cx="65" cy="65" r="10" fill="rgba(10,16,14,0.9)" stroke="${c.accent}" stroke-width="1.4"/>
    <text x="65" y="69" text-anchor="middle" font-size="11" fill="${c.accent}">${c.icon}</text>
  </svg>`;
}
