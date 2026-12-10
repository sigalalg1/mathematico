import { describe, expect, it } from 'vitest';
import { createSeededRandom } from '../../../utils/seededRandom';
import { cellKey, parseCellKey } from '../../grid/cells';
import { analyzeCells, closeUnder, isClosed, layoutMotions, mapCells, mirror, patternAxes, patternCenter, preserves, turn, type Layout } from '../cellSymmetry';
import { pt } from '../../../signedNumbers/plane/planeModel';
import { rat } from '../../../signedNumbers/rational';
import { symmetryClass } from '../polygonSymmetry';

const COLS = 6;
const ROWS = 6;
const randomCells = (random: () => number, density: number, cols = COLS, rows = ROWS): Set<string> => {
  const out = new Set<string>();
  for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) if (random() < density) out.add(cellKey(c, r));
  return out.size === 0 ? new Set([cellKey(0, 0)]) : out;
};
const cellsOf = (...keys: string[]): Set<string> => new Set(keys);

/**
 * Independent oracle on plain integers (no motion model, no rationals): each mirror line and turn is a formula on
 * cell indices (column c, row r with row 0 at the top).
 */
type Fn = (c: number, r: number) => [number, number];
const apply = (cells: ReadonlySet<string>, f: Fn): Set<string> => new Set([...cells].map((k) => { const { c, r } = parseCellKey(k); const [a, b] = f(c, r); return cellKey(a, b); }));
const same = (a: ReadonlySet<string>, b: ReadonlySet<string>) => a.size === b.size && [...a].every((k) => b.has(k));
function oracle(cells: ReadonlySet<string>) {
  const all = [...cells].map(parseCellKey);
  const lo = (f: (p: { c: number; r: number }) => number) => Math.min(...all.map(f));
  const hi = (f: (p: { c: number; r: number }) => number) => Math.max(...all.map(f));
  let axes = 0;
  // column c -> m - c; row r -> m - r
  for (let m = lo((p) => p.c) * 2 - 1; m <= hi((p) => p.c) * 2 + 1; m += 1) if (same(apply(cells, (c, r) => [m - c, r]), cells)) axes += 1;
  for (let m = lo((p) => p.r) * 2 - 1; m <= hi((p) => p.r) * 2 + 1; m += 1) if (same(apply(cells, (c, r) => [c, m - r]), cells)) axes += 1;
  // "/" diagonal: (c, r) -> (-r - 1 - k, -c - 1 - k); "\" diagonal: (c, r) -> (r + k, c - k)
  for (let k = -40; k <= 40; k += 1) {
    if (same(apply(cells, (c, r) => [-r - 1 - k, -c - 1 - k]), cells)) axes += 1;
    if (same(apply(cells, (c, r) => [r + k, c - k]), cells)) axes += 1;
  }
  // turns about the mean of the cell centres, with floats
  const cx = all.reduce((s, p) => s + p.c + 0.5, 0) / all.length;
  const cy = all.reduce((s, p) => s + (-p.r - 0.5), 0) / all.length;
  let turns = 0;
  for (const quarter of [1, 2, 3]) {
    const mapped = new Set<string>();
    let landed = true;
    for (const p of all) {
      let dx = p.c + 0.5 - cx;
      let dy = -p.r - 0.5 - cy;
      for (let i = 0; i < quarter; i += 1) [dx, dy] = [-dy, dx];
      const c = cx + dx - 0.5;
      const r = -(cy + dy) - 0.5;
      if (Math.abs(c - Math.round(c)) > 1e-9 || Math.abs(r - Math.round(r)) > 1e-9) landed = false;
      mapped.add(cellKey(Math.round(c), Math.round(r)));
    }
    if (landed && same(mapped, cells)) turns += 1;
  }
  return { axes, order: 1 + turns };
}

describe('square-grid pattern symmetry (exact, on the shared motion model)', () => {
  it('agrees with the integer oracle on random, symmetric and near-symmetric patterns', () => {
    const random = createSeededRandom(2024);
    const layouts: Layout[] = ['v', 'h', 'vh', 'up', 'down', 'diagonals', 'turn2', 'turn4'];
    const grid = { cols: COLS, rows: ROWS };
    const seen = new Set<string>();
    for (let run = 0; run < 160; run += 1) {
      let cells = randomCells(random, run % 2 ? 0.12 : 0.3);
      if (run % 4 !== 0) {
        const closed = closeUnder(cells, layoutMotions(layouts[run % layouts.length], grid), grid);
        if (closed) cells = closed;
      }
      if (run % 5 === 1) {
        // a near miss: one cell of a symmetric pattern taken away
        const first = [...cells][0];
        if (cells.size > 1) cells.delete(first);
      }
      const fast = analyzeCells(cells);
      const slow = oracle(cells);
      expect({ axes: fast.axisCount, order: fast.order }, [...cells].join(' ')).toEqual(slow);
      seen.add(fast.symmetryClass);
    }
    expect([...seen].sort()).toEqual(['both', 'neither', 'reflection', 'rotation']);
  });

  it('known patterns: a plain square has 4 axes and order 4, a bar 2 and 2, an L none, an S piece only a half turn', () => {
    expect(analyzeCells(cellsOf('0,0', '1,0', '0,1', '1,1'))).toMatchObject({ axisCount: 4, order: 4, symmetryClass: 'both' });
    expect(analyzeCells(cellsOf('0,0', '1,0', '2,0'))).toMatchObject({ axisCount: 2, order: 2 });
    expect(analyzeCells(cellsOf('0,0', '0,1', '0,2', '1,2'))).toMatchObject({ axisCount: 0, order: 1, symmetryClass: 'neither' });
    expect(analyzeCells(cellsOf('1,0', '2,0', '0,1', '1,1'))).toMatchObject({ axisCount: 0, order: 2, symmetryClass: 'rotation' });
    expect(analyzeCells(cellsOf('0,0', '1,1'))).toMatchObject({ axisCount: 2, order: 2 }); // the two diagonals
    expect(analyzeCells(cellsOf('0,0', '1,0', '0,1'))).toMatchObject({ axisCount: 1, order: 1, symmetryClass: 'reflection' }); // the diagonal axis
  });

  it('a diagonal axis is found, with the right line', () => {
    const lines = patternAxes(cellsOf('0,0', '1,1'));
    expect(lines.map((l) => l.kind).sort()).toEqual(['down', 'up']);
    expect(preserves(cellsOf('0,0', '2,1'), mirror({ kind: 'v', c: rat(3, 2) }))).toBe(false);
    expect(preserves(cellsOf('0,0', '3,0'), mirror({ kind: 'v', c: rat(2) }))).toBe(true);
  });

  it('a motion that does not land on cells is not a symmetry (a quarter turn about a cell corner of a 2 x 1 bar)', () => {
    const bar = cellsOf('0,0', '1,0');
    expect(mapCells(bar, turn(pt(1, 0), 1))).not.toBeNull();
    expect(mapCells(cellsOf('0,0'), turn(pt(rat(1, 2), rat(-1, 2)), 1))).toEqual(cellsOf('0,0'));
    expect(preserves(bar, turn(patternCenter(bar), 1))).toBe(false); // a 2 x 1 bar turned 90 degrees stands upright
    expect(preserves(bar, turn(patternCenter(bar), 2))).toBe(true);
  });

  it('closure: contains the pattern, is closed, is the smallest such pattern, and fails outside the grid', () => {
    const random = createSeededRandom(77);
    const grid = { cols: COLS, rows: ROWS };
    for (const layout of ['v', 'h', 'vh', 'up', 'down', 'diagonals', 'turn2', 'turn4'] as Layout[]) {
      const motions = layoutMotions(layout, grid);
      for (let run = 0; run < 15; run += 1) {
        const given = randomCells(random, 0.1);
        const closed = closeUnder(given, motions, grid);
        expect(closed, layout).not.toBeNull();
        for (const k of given) expect(closed!.has(k)).toBe(true);
        expect(isClosed(closed!, motions)).toBe(true);
        // smallest: every added cell is the image of a given cell under some product of the motions, so removing any added cell breaks closure
        for (const k of closed!) {
          if (given.has(k)) continue;
          const smaller = new Set(closed!);
          smaller.delete(k);
          expect(isClosed(smaller, motions) && [...given].every((g) => smaller.has(g))).toBe(false);
        }
        expect(closeUnder(closed!, motions, grid)).toEqual(closed);
      }
    }
    expect(closeUnder(cellsOf('5,0'), [mirror({ kind: 'v', c: rat(1) })], grid)).toBeNull(); // the image is at column -3
  });

  it('closure with a vertical axis equals the images found by the plain index formula', () => {
    const grid = { cols: 8, rows: 4 };
    const random = createSeededRandom(3);
    for (let run = 0; run < 30; run += 1) {
      const given = randomCells(random, 0.15, 8, 4);
      const closed = closeUnder(given, layoutMotions('v', grid), grid)!;
      const expected = new Set([...given, ...apply(given, (c, r) => [7 - c, r])]);
      expect(same(closed, expected)).toBe(true);
    }
  });

  it('classifies by axes and order', () => {
    expect(analyzeCells(cellsOf('0,0')).symmetryClass).toBe(symmetryClass(4, 4));
  });
});
