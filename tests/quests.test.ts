import { describe, expect, it } from 'vitest';
import { acceptQuest, claimQuestReward, createInitialQuests, trackQuestEvent } from '../src/game/quests';

describe('quests', () => {
  it('accepts, tracks progress, and claims rewards for a side quest', () => {
    const quests = createInitialQuests();
    expect(acceptQuest(quests, 'sq-hunt-elites')).toBe(true);
    expect(trackQuestEvent(quests, 'kill_elite', 2).length).toBe(0);
    const ready = trackQuestEvent(quests, 'kill_elite', 1);
    expect(ready.length).toBe(1);
    expect(ready[0].status).toBe('ready');

    const claimed = claimQuestReward(quests, 'sq-hunt-elites');
    expect(claimed?.status).toBe('completed');
    expect(claimQuestReward(quests, 'sq-hunt-elites')).toBeNull();
  });
});
