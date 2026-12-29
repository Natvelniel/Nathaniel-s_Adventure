import type { SaveData } from './types';

const SAVE_KEY = 'kiki_forest_save_v1';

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
    if (
      parsed.version !== 1 ||
      typeof parsed.levelIndex !== 'number' ||
      !parsed.progression ||
      !parsed.stats
    ) {
      return null;
    }
    return parsed as SaveData;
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
