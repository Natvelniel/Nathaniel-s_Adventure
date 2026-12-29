import { describe, expect, it } from 'vitest';
import {
  interactRuneLantern,
  rotateMirrorPillar,
  stepOnSealPlate,
} from '../src/game/puzzles';
import type { PuzzleState } from '../src/game/types';

describe('puzzles', () => {
  it('solves rune_order puzzle in correct order and resets on wrong order', () => {
    const puzzle: PuzzleState = {
      type: 'rune_order',
      solved: false,
      targetOrder: ['moon', 'root', 'fire'],
      enteredOrder: [],
      runeNodes: [
        { id: 'r1', symbol: 'moon', x: 0, y: 0, lit: false, label: 'Bulan' },
        { id: 'r2', symbol: 'root', x: 0, y: 0, lit: false, label: 'Akar' },
        { id: 'r3', symbol: 'fire', x: 0, y: 0, lit: false, label: 'Api' },
      ],
    };

    expect(interactRuneLantern(puzzle, 'r1').status).toBe('lit');
    expect(interactRuneLantern(puzzle, 'r3').status).toBe('wrong');
    expect(puzzle.runeNodes!.every((n) => !n.lit)).toBe(true);

    expect(interactRuneLantern(puzzle, 'r1').status).toBe('lit');
    expect(interactRuneLantern(puzzle, 'r2').status).toBe('lit');
    expect(interactRuneLantern(puzzle, 'r3').status).toBe('solved');
    expect(puzzle.solved).toBe(true);
  });

  it('solves mirror_beams when all pillars align with targets', () => {
    const puzzle: PuzzleState = {
      type: 'mirror_beams',
      solved: false,
      mirrors: [
        { id: 'm1', x: 0, y: 0, angleIndex: 2, targetAngleIndex: 3, hitByBeam: true },
        { id: 'm2', x: 0, y: 0, angleIndex: 3, targetAngleIndex: 0, hitByBeam: false },
      ],
    };

    expect(rotateMirrorPillar(puzzle, 'm1').status).toBe('rotated');
    expect(puzzle.mirrors![1].hitByBeam).toBe(true);
    expect(rotateMirrorPillar(puzzle, 'm2').status).toBe('solved');
    expect(puzzle.solved).toBe(true);
  });

  it('solves element_plates in exact order', () => {
    const puzzle: PuzzleState = {
      type: 'element_plates',
      solved: false,
      targetPlates: ['fire', 'moon', 'root'],
      pressedOrder: [],
      plates: [
        { id: 'p1', symbol: 'fire', x: 0, y: 0, radius: 40, pressed: false, color: '#ffbe59' },
        { id: 'p2', symbol: 'moon', x: 0, y: 0, radius: 40, pressed: false, color: '#7ee6e8' },
        { id: 'p3', symbol: 'root', x: 0, y: 0, radius: 40, pressed: false, color: '#6fd48e' },
      ],
    };

    expect(stepOnSealPlate(puzzle, 'p2').status).toBe('wrong');
    expect(stepOnSealPlate(puzzle, 'p1').status).toBe('pressed');
    expect(stepOnSealPlate(puzzle, 'p2').status).toBe('pressed');
    expect(stepOnSealPlate(puzzle, 'p3').status).toBe('solved');
  });
});
