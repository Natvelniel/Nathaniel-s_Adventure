import type { PuzzleState, RuneSymbol } from './types';

export function interactRuneLantern(
  puzzle: PuzzleState,
  nodeId: string
): { status: 'lit' | 'wrong' | 'solved' | 'ignored' } {
  if (puzzle.type !== 'rune_order' || puzzle.solved) return { status: 'ignored' };
  const nodes = puzzle.runeNodes ?? [];
  const target = puzzle.targetOrder ?? [];
  const entered = puzzle.enteredOrder ?? [];

  const node = nodes.find((n) => n.id === nodeId);
  if (!node || node.lit) return { status: 'ignored' };

  const expected = target[entered.length];
  if (node.symbol === expected) {
    node.lit = true;
    entered.push(node.symbol);
    puzzle.enteredOrder = entered;
    if (entered.length === target.length) {
      puzzle.solved = true;
      return { status: 'solved' };
    }
    return { status: 'lit' };
  }

  // Wrong order: reset all lanterns with flash
  for (const n of nodes) n.lit = false;
  puzzle.enteredOrder = [];
  puzzle.resetFlash = 0.65;
  return { status: 'wrong' };
}

export function rotateMirrorPillar(
  puzzle: PuzzleState,
  pillarId: string
): { status: 'rotated' | 'solved' | 'ignored' } {
  if (puzzle.type !== 'mirror_beams' || puzzle.solved) return { status: 'ignored' };
  const mirrors = puzzle.mirrors ?? [];
  const target = mirrors.find((m) => m.id === pillarId);
  if (!target) return { status: 'ignored' };

  target.angleIndex = (target.angleIndex + 1) % 4;
  return evaluateMirrorBeams(puzzle);
}

export function evaluateMirrorBeams(
  puzzle: PuzzleState
): { status: 'rotated' | 'solved' } {
  const mirrors = puzzle.mirrors ?? [];
  let chainAlive = true;
  for (const m of mirrors) {
    m.hitByBeam = chainAlive;
    if (m.angleIndex !== m.targetAngleIndex) {
      chainAlive = false;
    }
  }
  if (chainAlive && mirrors.length > 0) {
    puzzle.solved = true;
    return { status: 'solved' };
  }
  return { status: 'rotated' };
}

export function stepOnSealPlate(
  puzzle: PuzzleState,
  plateId: string
): { status: 'pressed' | 'wrong' | 'solved' | 'ignored'; symbol?: RuneSymbol } {
  if (puzzle.type !== 'element_plates' || puzzle.solved) return { status: 'ignored' };
  const plates = puzzle.plates ?? [];
  const target = puzzle.targetPlates ?? [];
  const pressedOrder = puzzle.pressedOrder ?? [];

  const plate = plates.find((p) => p.id === plateId);
  if (!plate || plate.pressed) return { status: 'ignored' };

  const expected = target[pressedOrder.length];
  if (plate.symbol === expected) {
    plate.pressed = true;
    pressedOrder.push(plate.symbol);
    puzzle.pressedOrder = pressedOrder;
    if (pressedOrder.length === target.length) {
      puzzle.solved = true;
      return { status: 'solved', symbol: plate.symbol };
    }
    return { status: 'pressed', symbol: plate.symbol };
  }

  for (const p of plates) p.pressed = false;
  puzzle.pressedOrder = [];
  puzzle.resetFlash = 0.65;
  return { status: 'wrong', symbol: plate.symbol };
}
