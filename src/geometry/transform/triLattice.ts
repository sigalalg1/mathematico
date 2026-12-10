/**
 * Exact turns of triangular-grid patterns (G4G-05).
 *
 * A triangular grid is described with whole-number "axial" coordinates: the lattice point (a, b) is
 * a steps along one grid direction and b steps along the direction 60 degrees from it. A small
 * triangle is its three lattice points. In these coordinates a turn by 60 degrees is an exact
 * integer map, so a turn of a pattern about a lattice point, a triangle's centre or the middle of an
 * edge never involves a square root or a decimal: the images are exactly the right triangles or the
 * turn is not a symmetry of the grid.
 *
 * Exact working scale: a lattice point (a, b) is stored as the integers (X, Y) = (6(2a + b), 6b),
 * so triangle centres (thirds) and edge middles (halves) are whole numbers too.
 */
export interface TriCell {
  a: number;
  b: number;
  /** An "up" triangle has its corners at (a, b), (a+1, b), (a, b+1); a "down" triangle at (a+1, b), (a, b+1), (a+1, b+1). */
  up: boolean;
}

export type LatticePoint = readonly [number, number];

export const triKey = (t: TriCell): string => `${t.a},${t.b},${t.up ? 'u' : 'd'}`;

export function parseTriKey(key: string): TriCell | null {
  const m = /^(-?\d+),(-?\d+),([ud])$/.exec(key);
  return m ? { a: Number(m[1]), b: Number(m[2]), up: m[3] === 'u' } : null;
}

export const triCorners = (t: TriCell): LatticePoint[] =>
  t.up ? [[t.a, t.b], [t.a + 1, t.b], [t.a, t.b + 1]] : [[t.a + 1, t.b], [t.a, t.b + 1], [t.a + 1, t.b + 1]];

/** The triangle with these three lattice corners, or `null` when they are not the corners of a small triangle. */
export function triFromCorners(corners: readonly LatticePoint[]): TriCell | null {
  if (corners.length !== 3) return null;
  const a = Math.min(...corners.map((p) => p[0]));
  const b = Math.min(...corners.map((p) => p[1]));
  const keys = new Set(corners.map((p) => `${p[0]},${p[1]}`));
  if (keys.size !== 3) return null;
  for (const up of [true, false]) {
    const cell = { a, b, up };
    if (triCorners(cell).every((p) => keys.has(`${p[0]},${p[1]}`))) return cell;
  }
  return null;
}

/** Drawing position (y up) of a lattice point, for unit-length triangle sides. */
export const latticePosition = ([a, b]: LatticePoint): { x: number; y: number } => ({ x: a + b / 2, y: (b * Math.sqrt(3)) / 2 });

// --- exact scaled arithmetic -------------------------------------------------------------------------------------

const SCALE = 6;

interface Scaled {
  X: number;
  Y: number;
}

/**
 * A turn centre: the point (X / n, Y / n) in scaled coordinates. Use `vertexCenter`, `triangleCenter` and
 * `edgeCenter` for the points a turn symmetry of the grid can use.
 */
export interface TriCenter {
  X: number;
  Y: number;
  n: number;
}

const scaled = ([a, b]: LatticePoint): Scaled => ({ X: SCALE * (2 * a + b), Y: SCALE * b });

export const vertexCenter = (p: LatticePoint): TriCenter => ({ ...scaled(p), n: 1 });
export const edgeCenter = (p: LatticePoint, q: LatticePoint): TriCenter => ({ X: scaled(p).X + scaled(q).X, Y: scaled(p).Y + scaled(q).Y, n: 2 });
export const triangleCenter = (t: TriCell): TriCenter => {
  const s = triCorners(t).map(scaled);
  return { X: s[0].X + s[1].X + s[2].X, Y: s[0].Y + s[1].Y + s[2].Y, n: 3 };
};

/** One 60 degree counterclockwise step in axial coordinates: (X, Y) -> ((X - 3Y) / 2, (X + Y) / 2). Both parts must be even. */
function step60(p: Scaled): Scaled {
  if ((p.X - 3 * p.Y) % 2 !== 0 || (p.X + p.Y) % 2 !== 0) throw new Error('triLattice: not an exact lattice turn');
  return { X: (p.X - 3 * p.Y) / 2, Y: (p.X + p.Y) / 2 };
}

/** Turn a lattice point about a centre by `steps` x 60 degrees counterclockwise; `null` when the image is not a lattice point. */
export function turnPoint(p: LatticePoint, center: TriCenter, steps: number): LatticePoint | null {
  // Work in units of 1/(2n) of the scaled grid so that every number stays a whole number.
  const k = ((steps % 6) + 6) % 6;
  const f = 2 * center.n;
  const s = scaled(p);
  let d: Scaled = { X: f * s.X - 2 * center.X, Y: f * s.Y - 2 * center.Y };
  for (let i = 0; i < k; i += 1) d = step60(d);
  const X = center.X * 2 + d.X;
  const Y = center.Y * 2 + d.Y;
  const div = f * SCALE;
  if (X % div !== 0 || Y % div !== 0) return null;
  const x2 = X / div;
  const b = Y / div;
  const twoA = x2 - b;
  if (twoA % 2 !== 0) return null;
  return [twoA / 2, b];
}

export function turnTri(t: TriCell, center: TriCenter, steps: number): TriCell | null {
  const image = triCorners(t).map((p) => turnPoint(p, center, steps));
  if (image.some((p) => p === null)) return null;
  return triFromCorners(image as LatticePoint[]);
}

/** The triangles a turn sends the pattern to, or `null` when some triangle does not land on a triangle. */
export function turnTriCells(cells: ReadonlySet<string>, center: TriCenter, steps: number): Set<string> | null {
  const out = new Set<string>();
  for (const key of cells) {
    const cell = parseTriKey(key);
    if (!cell) return null;
    const image = turnTri(cell, center, steps);
    if (!image) return null;
    out.add(triKey(image));
  }
  return out;
}

const sameSet = (a: ReadonlySet<string>, b: ReadonlySet<string>): boolean => a.size === b.size && [...a].every((k) => b.has(k));

/** The 60-degree steps (1 to 5) about `center` that carry the pattern onto itself. A step of 6 is the full turn and is not listed. */
export function triTurnSteps(cells: ReadonlySet<string>, center: TriCenter): number[] {
  if (cells.size === 0) return [];
  return [1, 2, 3, 4, 5].filter((steps) => {
    const image = turnTriCells(cells, center, steps);
    return image !== null && sameSet(image, cells);
  });
}

/** The centre of a pattern of triangles: the mean of the triangle centres, as an exact `TriCenter`. */
export function triPatternCenter(cells: ReadonlySet<string>): TriCenter {
  let X = 0;
  let Y = 0;
  for (const key of cells) {
    const c = triangleCenter(parseTriKey(key)!);
    X += c.X; // every triangle centre has n = 3: its sum over three corners
    Y += c.Y;
  }
  // Each triangleCenter is (X/3, Y/3); the mean over m cells is (X / (3m), Y / (3m)).
  return { X, Y, n: 3 * cells.size };
}

/** The number of turns that fit, the full turn counted once, about the pattern's centre (1, 2, 3 or 6). */
export const triOrder = (cells: ReadonlySet<string>): number => 1 + triTurnSteps(cells, triPatternCenter(cells)).length;

/**
 * The smallest pattern that contains `cells` and is unchanged by turning `steps` x 60 degrees (for each
 * given step count) about `center`. `null` when some image is off the grid of triangles, or outside the allowed region.
 */
export function closeTri(cells: ReadonlySet<string>, center: TriCenter, stepList: readonly number[], region?: ReadonlySet<string>): Set<string> | null {
  const all = new Set(cells);
  let frontier = new Set(cells);
  for (let round = 0; round < 12 && frontier.size > 0; round += 1) {
    const next = new Set<string>();
    for (const steps of stepList) {
      const image = turnTriCells(frontier, center, steps);
      if (!image) return null;
      for (const key of image) {
        if (region && !region.has(key)) return null;
        if (!all.has(key)) {
          all.add(key);
          next.add(key);
        }
      }
    }
    frontier = next;
  }
  return all;
}

/** Every small triangle whose (a, b) lies in the given ranges (both kinds). */
export function triAll(minA: number, maxA: number, minB: number, maxB: number): TriCell[] {
  const out: TriCell[] = [];
  for (let b = minB; b <= maxB; b += 1) for (let a = minA; a <= maxA; a += 1) out.push({ a, b, up: true }, { a, b, up: false });
  return out;
}

/** Drawing corners (y up) of a triangle. */
export const triPolygon = (t: TriCell): { x: number; y: number }[] => triCorners(t).map(latticePosition);

/** Drawing position (y up) of a turn centre. */
export const centerPosition = (c: TriCenter): { x: number; y: number } => {
  const x2 = c.X / (c.n * SCALE);
  const b = c.Y / (c.n * SCALE);
  return { x: x2 / 2, y: (b * Math.sqrt(3)) / 2 };
};
