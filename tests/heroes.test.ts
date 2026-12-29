import { describe, expect, it } from 'vitest';
import { HERO_CLASSES, HERO_LIST } from '../src/game/heroes';
import { computeDerivedStats, createInitialProgression } from '../src/game/progression';

describe('hero classes', () => {
  it('exposes all 4 playable hero classes with unique skills', () => {
    expect(HERO_LIST.map((h) => h.id)).toEqual(['fighter', 'archer', 'assassin', 'mage']);
    expect(HERO_CLASSES.archer.attackType).toBe('arrow');
    expect(HERO_CLASSES.mage.attackType).toBe('orb');
    expect(HERO_CLASSES.assassin.attackType).toBe('dagger');
    expect(HERO_CLASSES.fighter.attackType).toBe('melee');
  });

  it('applies hero class base stat modifiers properly', () => {
    const fighter = computeDerivedStats(createInitialProgression('fighter'));
    const archer = computeDerivedStats(createInitialProgression('archer'));
    const assassin = computeDerivedStats(createInitialProgression('assassin'));
    const mage = computeDerivedStats(createInitialProgression('mage'));

    expect(fighter.maxHp).toBeGreaterThan(assassin.maxHp);
    expect(archer.range).toBeGreaterThan(fighter.range);
    expect(assassin.moveSpeed).toBeGreaterThan(fighter.moveSpeed);
    expect(mage.damage).toBeGreaterThan(archer.damage);
  });
});
