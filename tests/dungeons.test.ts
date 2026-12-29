import { describe, expect, it } from 'vitest';
import { buildDungeonRoom, createDungeonBoss, DUNGEON_META } from '../src/game/dungeons';
import { buildOutpostLevel, WORLD_NODES } from '../src/game/world';

describe('world & dungeons', () => {
  it('creates safe outpost hub with 4 NPCs and Hero Shrine', () => {
    const hub = buildOutpostLevel();
    expect(hub.isHub).toBe(true);
    expect(hub.enemySpawns.length).toBe(0);
    expect(hub.interactables.filter((i) => i.kind === 'npc').length).toBe(4);
    expect(hub.interactables.some((i) => i.kind === 'hero_shrine')).toBe(true);
    expect(WORLD_NODES.length).toBe(7);
  });

  it('generates multi-room dungeon and spawns dungeon boss on final room', () => {
    const meta = DUNGEON_META.crypt;
    const room1 = buildDungeonRoom('crypt', 1);
    const bossRoom = buildDungeonRoom('crypt', meta.totalRooms);
    expect(room1.isDungeon).toBe(true);
    expect(room1.enemySpawns.length).toBeGreaterThan(0);
    expect(bossRoom.bossKind).toBe('rotfang');
    const boss = createDungeonBoss('rotfang', bossRoom.bossArenaCenter);
    expect(boss.name).toBe('ROTFANG');
  });
});
