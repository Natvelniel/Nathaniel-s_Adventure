import { describe, expect, it } from 'vitest';
import {
  getDefaultUnlockedLoreIds,
  getNpcDialogueScript,
  LORE_ENTRIES,
  unlockLore,
} from '../src/game/lore';
import { createInitialQuests } from '../src/game/quests';

describe('Lore & Codex System', () => {
  it('has unique lore entry ids across all categories', () => {
    const ids = LORE_ENTRIES.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(getDefaultUnlockedLoreIds().length).toBeGreaterThanOrEqual(4);
  });

  it('unlocks new entries once and ignores duplicates or unknown ids', () => {
    const unlocked = getDefaultUnlockedLoreIds();
    expect(unlockLore(unlocked, 'shattered_veil')).toBe(true);
    expect(unlockLore(unlocked, 'shattered_veil')).toBe(false);
    expect(unlockLore(unlocked, 'non_existent_entry')).toBe(false);
  });

  it('provides JRPG dialogue script lines for every NPC', () => {
    const quests = createInitialQuests();
    for (const npc of ['kaelen', 'eryna', 'sylas', 'mora'] as const) {
      const lines = getNpcDialogueScript(npc, quests);
      expect(lines.length).toBeGreaterThanOrEqual(1);
      expect(lines[0].speaker).toBe(npc);
    }
  });
});
