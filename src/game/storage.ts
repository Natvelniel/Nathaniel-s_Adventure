import { createInitialProgression } from './progression';
import type { GameSettings, SaveData } from './types';

const SAVE_KEY = 'kiki_forest_save_v2';

export function defaultSettings(): GameSettings {
  return {
    difficulty: 'normal',
    lanternOilEnabled: true,
    weatherEnabled: true,
    reducedShake: false,
  };
}

export function saveGame(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota/privacy failures
  }
}

export function loadGame(): SaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (!parsed.progression || typeof parsed.levelIndex !== 'number') return null;

    const base = createInitialProgression();
    const prog = {
      ...base,
      ...parsed.progression,
      skills: { ...base.skills, ...(parsed.progression.skills ?? {}) },
      consumables: { ...base.consumables, ...(parsed.progression.consumables ?? {}) },
      equipped: { ...base.equipped, ...(parsed.progression.equipped ?? {}) },
      inventory: Array.isArray(parsed.progression.inventory) ? parsed.progression.inventory : [],
    };
    prog.potions = prog.consumables.potion;

    return {
      version: 2,
      levelIndex: parsed.levelIndex,
      progression: prog,
      stats: {
        enemiesDefeated: parsed.stats?.enemiesDefeated ?? 0,
        elitesDefeated: parsed.stats?.elitesDefeated ?? 0,
        bossesDefeated: parsed.stats?.bossesDefeated ?? 0,
        chestsOpened: parsed.stats?.chestsOpened ?? 0,
        parriesLanded: parsed.stats?.parriesLanded ?? 0,
        damageDealt: parsed.stats?.damageDealt ?? 0,
        elapsedSeconds: parsed.stats?.elapsedSeconds ?? 0,
        deaths: parsed.stats?.deaths ?? 0,
      },
      settings: {
        ...defaultSettings(),
        ...(parsed.settings ?? {}),
      },
      savedAt: parsed.savedAt ?? new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore
  }
}
