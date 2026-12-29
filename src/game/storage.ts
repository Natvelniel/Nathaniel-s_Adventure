import { getDefaultUnlockedLoreIds } from './lore';
import { createInitialProgression, createInitialPresets, EMPTY_EQUIPPED } from './progression';
import { createInitialWorldProgress } from './world';
import type { GameSettings, SaveData, WorldZoneId } from './types';

const SAVE_KEY = 'kiki_forest_save_v5';
const LEGACY_V3_KEY = 'kiki_forest_save_v3';
const LEGACY_V2_KEY = 'kiki_forest_save_v2';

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
    // Ignore storage errors
  }
}

export function loadGame(): SaveData | null {
  try {
    const raw =
      localStorage.getItem(SAVE_KEY) ??
      localStorage.getItem(LEGACY_V3_KEY) ??
      localStorage.getItem(LEGACY_V2_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SaveData & { levelIndex?: number }>;
    if (!parsed.progression) return null;

    const base = createInitialProgression();
    const prog = {
      ...base,
      ...parsed.progression,
      heroClass: parsed.progression.heroClass ?? 'fighter',
      skills: { ...base.skills, ...(parsed.progression.skills ?? {}) },
      consumables: { ...base.consumables, ...(parsed.progression.consumables ?? {}) },
      equipped: { ...EMPTY_EQUIPPED, ...(parsed.progression.equipped ?? {}) },
      inventory: Array.isArray(parsed.progression.inventory) ? parsed.progression.inventory : [],
      presets:
        Array.isArray(parsed.progression.presets) && parsed.progression.presets.length === 3
          ? parsed.progression.presets
          : createInitialPresets(),
    };
    prog.potions = prog.consumables.potion;

    const defaultZone: WorldZoneId =
      parsed.currentZone ??
      (parsed.levelIndex === 2
        ? 'zone_2'
        : parsed.levelIndex === 1
          ? 'zone_1'
          : parsed.levelIndex === 0
            ? 'zone_0'
            : 'outpost');

    const worldBase = createInitialWorldProgress();
    const defaultLore = getDefaultUnlockedLoreIds();
    const mergedLore = Array.from(
      new Set([
        ...defaultLore,
        ...(Array.isArray(parsed.world?.unlockedLoreIds) ? parsed.world.unlockedLoreIds : []),
      ])
    );

    const world = parsed.world
      ? {
          discovered: Array.isArray(parsed.world.discovered) ? parsed.world.discovered : worldBase.discovered,
          clearedDungeons: Array.isArray(parsed.world.clearedDungeons) ? parsed.world.clearedDungeons : [],
          defeatedZoneBosses: Array.isArray(parsed.world.defeatedZoneBosses)
            ? parsed.world.defeatedZoneBosses
            : [],
          quests:
            Array.isArray(parsed.world.quests) && parsed.world.quests.length > 0
              ? parsed.world.quests
              : worldBase.quests,
          unlockedLoreIds: mergedLore,
        }
      : worldBase;

    return {
      version: 5,
      currentZone: defaultZone,
      progression: prog,
      world,
      stats: {
        enemiesDefeated: parsed.stats?.enemiesDefeated ?? 0,
        elitesDefeated: parsed.stats?.elitesDefeated ?? 0,
        bossesDefeated: parsed.stats?.bossesDefeated ?? 0,
        dungeonsCleared: parsed.stats?.dungeonsCleared ?? 0,
        chestsOpened: parsed.stats?.chestsOpened ?? 0,
        parriesLanded: parsed.stats?.parriesLanded ?? 0,
        triadsTriggered: parsed.stats?.triadsTriggered ?? 0,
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
    localStorage.removeItem(LEGACY_V3_KEY);
    localStorage.removeItem(LEGACY_V2_KEY);
  } catch {
    // Ignore
  }
}
