import type { ElementKind, EquipmentSlot, HeroClassId, LootItem, SynergyResult, TriadReaction } from './types';

export const ELEMENT_LIST: ElementKind[] = ['fire', 'frost', 'volt', 'nature', 'shadow'];

export const ELEMENT_META: Record<
  ElementKind,
  { name: string; glyph: string; color: string; bg: string }
> = {
  fire: { name: 'Fire', glyph: '🔥', color: '#ff8a42', bg: 'rgba(255,138,66,0.16)' },
  frost: { name: 'Frost', glyph: '❄', color: '#7ee6ff', bg: 'rgba(126,230,255,0.16)' },
  volt: { name: 'Volt', glyph: '⚡', color: '#ffe169', bg: 'rgba(255,225,105,0.16)' },
  nature: { name: 'Nature', glyph: '🌿', color: '#6fe08f', bg: 'rgba(111,224,143,0.16)' },
  shadow: { name: 'Shadow', glyph: '☽', color: '#c485ff', bg: 'rgba(196,133,255,0.16)' },
};

export const SYNERGY_TRAITS: Record<ElementKind, { name: string; desc: string }> = {
  fire: {
    name: 'Inferno Ascendant',
    desc: '3× Fire: +20% Damage & ledakan api kecil tiap serangan!',
  },
  frost: {
    name: 'Glacial Sovereign',
    desc: '3× Frost: +25% Crit DMG pada musuh Frost & ledakan es saat mati.',
  },
  volt: {
    name: 'Stormbringer',
    desc: '3× Volt: Tiap serangan ke-3 menyambar petir ke musuh sekitar.',
  },
  nature: {
    name: 'Verdant Warden',
    desc: '3× Nature: +22 Max HP, +25% Tahan Racun & pulih HP saat membunuh.',
  },
  shadow: {
    name: 'Nightstalker',
    desc: '3× Shadow: +12% Crit, +30% Crit DMG & Dash memberi stealth singkat.',
  },
};

export function computeActiveSynergies(
  equipped: Record<EquipmentSlot, LootItem | null>,
  heroElement: ElementKind
): SynergyResult {
  const counts: Record<ElementKind, number> = {
    fire: 0,
    frost: 0,
    volt: 0,
    nature: 0,
    shadow: 0,
  };

  // Hero affinity counts as 1 stack toward 3-of-a-kind!
  counts[heroElement] += 1;

  for (const item of Object.values(equipped)) {
    if (item?.element) {
      counts[item.element] += 1;
    }
  }

  const activeTraits = ELEMENT_LIST.filter((el) => counts[el] >= 3).map((el) => ({
    element: el,
    count: counts[el],
    name: SYNERGY_TRAITS[el].name,
    desc: SYNERGY_TRAITS[el].desc,
  }));

  return { elementCounts: counts, activeTraits };
}

export function resolveTriadReaction(stacks: ElementKind[]): TriadReaction | null {
  if (stacks.length < 3) return null;
  const s = stacks.slice(-3);
  const count = (el: ElementKind) => s.filter((x) => x === el).length;
  const uniq = new Set(s);

  // Triple same element reactions
  if (count('fire') === 3) {
    return {
      id: 'supernova',
      name: 'SUPERNOVA',
      color: '#ff7b3b',
      bonusDamageMult: 1.85,
      effect: 'aoe_burn',
      desc: 'Ledakan api besar membakar semua musuh sekitar!',
    };
  }
  if (count('frost') === 3) {
    return {
      id: 'deep_freeze',
      name: 'DEEP FREEZE',
      color: '#7ee6ff',
      bonusDamageMult: 1.55,
      effect: 'deep_freeze',
      desc: 'Membekukan musuh 3 detik & membuatnya rentan!',
    };
  }
  if (count('volt') === 3) {
    return {
      id: 'overcharge',
      name: 'OVERCHARGE',
      color: '#ffe169',
      bonusDamageMult: 1.7,
      effect: 'chain_volt',
      desc: 'Petir berantai menyambar musuh di dekatnya!',
    };
  }
  if (count('nature') === 3) {
    return {
      id: 'overgrowth',
      name: 'OVERGROWTH',
      color: '#6fe08f',
      bonusDamageMult: 1.5,
      effect: 'plague_cloud',
      desc: 'Akar beracun meledak ke area sekitar!',
    };
  }
  if (count('shadow') === 3) {
    return {
      id: 'oblivion',
      name: 'OBLIVION',
      color: '#c485ff',
      bonusDamageMult: 2.05,
      effect: 'true_burst',
      desc: 'Damage bayangan murni masif menembus zirah!',
    };
  }

  // Named 3-element mixed Triads
  if (uniq.has('fire') && uniq.has('frost') && uniq.has('volt')) {
    return {
      id: 'prismatic_cataclysm',
      name: 'PRISMATIC CATACLYSM',
      color: '#ff94e8',
      bonusDamageMult: 2.4,
      effect: 'chain_volt',
      desc: 'Kombinasi Fire+Frost+Volt memicu kehancuran prismatik!',
    };
  }
  if (uniq.has('nature') && uniq.has('fire') && uniq.has('shadow')) {
    return {
      id: 'blighted_plague',
      name: 'BLIGHTED PLAGUE',
      color: '#b4ff69',
      bonusDamageMult: 2.1,
      effect: 'plague_cloud',
      desc: 'Wabah api-bayangan menyebar & membakar racun!',
    };
  }
  if (uniq.has('volt') && uniq.has('frost') && uniq.has('shadow')) {
    return {
      id: 'void_tempest',
      name: 'VOID TEMPEST',
      color: '#9d8cff',
      bonusDamageMult: 2.15,
      effect: 'void_pull',
      desc: 'Pusaran hampa menarik musuh & melemahkan pertahanan!',
    };
  }

  // Generic 3-stack burst
  return {
    id: 'elemental_burst',
    name: 'ELEMENTAL BURST',
    color: '#ffd97a',
    bonusDamageMult: 1.5,
    effect: 'true_burst',
    desc: 'Reaksi 3 elemen meledak di target!',
  };
}

export function applyElementStack(
  targetStacks: ElementKind[],
  element: ElementKind
): TriadReaction | null {
  targetStacks.push(element);
  if (targetStacks.length >= 3) {
    const reaction = resolveTriadReaction(targetStacks);
    targetStacks.length = 0;
    return reaction;
  }
  return null;
}

export function getHeroDefaultElement(heroClass: HeroClassId): ElementKind {
  switch (heroClass) {
    case 'fighter':
      return 'fire';
    case 'archer':
      return 'frost';
    case 'assassin':
      return 'shadow';
    case 'mage':
      return 'volt';
  }
}
