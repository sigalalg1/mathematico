import { complementaryOrientation, type Piece } from '../../../../geometry4/trianglePieces';

/**
 * Each cell cycles through: empty, one triangle in 4 turns, a whole cell made
 * of two triangles (2 ways). Tapping or pressing Enter/Space on a cell moves to
 * the next state, so there is no dragging and nothing can overlap inside a cell.
 */
export const CELL_STATES = 7;

export function cellState(pieces: readonly Piece[], x: number, y: number): number {
  const here = pieces.filter((p) => p.x === x && p.y === y);
  if (here.length === 0) return 0;
  if (here.length === 1) return here[0].o + 1;
  const turns = here.map((p) => p.o);
  return turns.includes(0) ? 5 : 6;
}

export function piecesForState(x: number, y: number, state: number): Piece[] {
  if (state === 0) return [];
  if (state <= 4) return [{ x, y, o: (state - 1) as Piece['o'] }];
  const first = (state === 5 ? 0 : 1) as Piece['o'];
  return [
    { x, y, o: first },
    { x, y, o: complementaryOrientation(first) },
  ];
}

/** The pieces after the cell (x, y) moves on to its next state. */
export function cycleCell(pieces: readonly Piece[], x: number, y: number): Piece[] {
  const next = (cellState(pieces, x, y) + 1) % CELL_STATES;
  return [...pieces.filter((p) => p.x !== x || p.y !== y), ...piecesForState(x, y, next)];
}
