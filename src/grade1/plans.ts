import { familyLines, type G1Payload } from './common';

/**
 * Pure drawing plans: what each task puts on the screen, computed from the
 * payload alone. The React components only paint a plan, and the tests count
 * the counters in a plan against the answer, so the drawing and the answer are
 * proven to come from the same numbers.
 */

/** `a` and `b` are the two counter colours, `cross` a counter taken away, `ghost` one still to be found. */
export type CellState = 'empty' | 'a' | 'b' | 'cross' | 'ghost';

export interface FramePlan {
  /** Ten cells (5 x 2) for a bordered ten-frame; a free scatter keeps the same ten positions. */
  cells: CellState[];
  bordered: boolean;
}

export const FRAME_SIZE = 10;

function run(parts: [CellState, number][]): CellState[] {
  const cells: CellState[] = [];
  for (const [state, count] of parts) for (let index = 0; index < count; index += 1) cells.push(state);
  while (cells.length < FRAME_SIZE) cells.push('empty');
  return cells.slice(0, FRAME_SIZE);
}

/** The counters of a task, as one or more frames; `null` when the task is not drawn with counters. */
export function framesOf(payload: G1Payload): FramePlan[] | null {
  switch (payload.task) {
    case 'count': {
      const cells: CellState[] = Array.from({ length: FRAME_SIZE }, (_, index) => (payload.cells.includes(index) ? 'a' : 'empty'));
      // The first cells in order mean a frame; a scatter leaves gaps.
      const ordered = payload.cells.every((cell, index) => cell === index);
      return [{ cells, bordered: ordered }];
    }
    case 'compare':
      return payload.showCounters
        ? [
            { cells: run([['a', payload.left]]), bordered: true },
            { cells: run([['b', payload.right]]), bordered: true },
          ]
        : null;
    case 'story':
      return [
        {
          cells:
            payload.op === '+'
              ? run([['a', payload.start], ['b', payload.change]])
              : run([['a', payload.start - payload.change], ['cross', payload.change]]),
          // The colours already show the join or the take-away; no frame is needed around the story counters.
          bordered: false,
        },
      ];
    case 'parts': {
      if (!payload.showCounters) return null;
      const { whole, a, b } = payload;
      if (whole === null || (a !== null && b !== null)) return [{ cells: run([['a', a ?? 0], ['b', b ?? 0]]), bordered: true }];
      // The part still to be found is drawn as holes of the frame.
      return [{ cells: a === null ? run([['b', b ?? 0], ['ghost', whole - (b ?? 0)]]) : run([['a', a], ['ghost', whole - a]]), bordered: true }];
    }
    case 'draw':
      return [
        {
          cells:
            payload.op === '+'
              ? run([['a', payload.a], ['b', payload.b]])
              : run([['a', payload.a - payload.b], ['cross', payload.b]]),
          bordered: true,
        },
      ];
    case 'compose':
      return [{ cells: run([['a', payload.known], ['ghost', payload.whole - payload.known]]), bordered: true }];
    case 'makeTen':
      return payload.showFrame ? [{ cells: run([['a', payload.known], ['ghost', 10 - payload.known]]), bordered: true }] : null;
    case 'zeroOne':
      return payload.showCounters ? [{ cells: run([['a', payload.n], [payload.op === '+' ? 'b' : 'cross', payload.k]]), bordered: true }] : null;
    case 'doubles':
      return payload.kind === 'half'
        ? null
        : [
            { cells: run([['a', payload.n]]), bordered: true },
            { cells: run([[payload.kind === 'near' ? 'b' : 'a', payload.kind === 'near' ? payload.n + 1 : payload.n]]), bordered: true },
          ];
    case 'useFive':
      return payload.kind === 'fiveAnd'
        ? [{ cells: run([['a', 5], ['b', payload.b]]), bordered: true }]
        : payload.kind === 'splitFive'
          ? [{ cells: run([['a', 5], ['ghost', payload.a - 5]]), bordered: true }]
          : [{ cells: run([['a', payload.a], ['b', payload.b]]), bordered: true }];
    default:
      return null;
  }
}

/** The number of counters in a plan that count towards "how many" (everything but empties, ghosts and crossed-out ones). */
export function liveCounters(frames: FramePlan[]): number {
  return frames.reduce((sum, frame) => sum + frame.cells.filter((cell) => cell === 'a' || cell === 'b').length, 0);
}

export interface LinePlan {
  max: number;
  /** The tick the marker sits on, `null` for none. */
  marked: number | null;
  /** The jump drawn on the line: a start tick and a signed number of unit hops. */
  hops: { from: number; delta: number } | null;
  /** Labels are drawn on every tick, or only on 0, 5 and 10. */
  sparse: boolean;
}

export function lineOf(payload: G1Payload): LinePlan | null {
  switch (payload.task) {
    case 'lineRead':
      return { max: payload.max, marked: payload.marked, hops: null, sparse: payload.sparse };
    case 'lineSolve':
      return { max: 10, marked: null, hops: { from: payload.a, delta: payload.op === '+' ? payload.b : -payload.b }, sparse: false };
    default:
      return null;
  }
}

/** True when `tick` carries a numeral under it. */
export function tickLabelled(plan: LinePlan, tick: number): boolean {
  return !plan.sparse || tick === 0 || tick === 5 || tick === plan.max;
}

/** The ticks a hop passes through, the starting tick first. */
export function hopPath(from: number, delta: number): number[] {
  const step = delta < 0 ? -1 : 1;
  return Array.from({ length: Math.abs(delta) + 1 }, (_, index) => from + step * index);
}

/** The four lines of a fact family, with the payload's slot (if any) replaced by `?`. */
export function familyView(payload: G1Payload): { trio: [number, number, number]; lines: string[] } | null {
  if (payload.task !== 'family' && payload.task !== 'familyOdd') return null;
  return { trio: payload.trio, lines: familyLines(payload.trio, payload.task === 'family' ? payload.slot : null) };
}
