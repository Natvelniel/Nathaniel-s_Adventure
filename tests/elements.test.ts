import { describe, expect, it } from 'vitest';
import { applyElementStack, computeActiveSynergies, resolveTriadReaction } from '../src/game/elements';
import { generateLootItem } from '../src/game/items';
import { EMPTY_EQUIPPED } from '../src/game/progression';
import type { ElementKind } from '../src/game/types';

describe('elements & triad combos', () => {
  it('activates 3-of-a-kind synergy trait when hero + 2 items share element', () => {
    const equipped = {
      ...EMPTY_EQUIPPED,
      weapon: generateLootItem(0, 'rare', 'weapon', () => 0.1, 'fire'),
      helm: generateLootItem(0, 'rare', 'helm', () => 0.1, 'fire'),
    };
    const res = computeActiveSynergies(equipped, 'fire');
    expect(res.elementCounts.fire).toBe(3);
    expect(res.activeTraits.some((t) => t.element === 'fire' && t.name === 'Inferno Ascendant')).toBe(true);
  });

  it('triggers named triple-same and mixed triad reactions at 3 stacks', () => {
    expect(resolveTriadReaction(['fire', 'fire', 'fire'])?.name).toBe('SUPERNOVA');
    expect(resolveTriadReaction(['frost', 'frost', 'frost'])?.name).toBe('DEEP FREEZE');
    expect(resolveTriadReaction(['fire', 'frost', 'volt'])?.name).toBe('PRISMATIC CATACLYSM');
    expect(resolveTriadReaction(['nature', 'fire', 'shadow'])?.name).toBe('BLIGHTED PLAGUE');
    expect(resolveTriadReaction(['volt', 'frost', 'shadow'])?.name).toBe('VOID TEMPEST');
  });

  it('clears element stacks after triggering triad reaction', () => {
    const stacks: ElementKind[] = [];
    expect(applyElementStack(stacks, 'fire')).toBeNull();
    expect(applyElementStack(stacks, 'frost')).toBeNull();
    const rx = applyElementStack(stacks, 'volt');
    expect(rx?.name).toBe('PRISMATIC CATACLYSM');
    expect(stacks.length).toBe(0);
  });
});
