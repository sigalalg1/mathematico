/**
 * Advanced construction tasks on a 9x9 point grid. Every check is exact integer
 * arithmetic (cross product 0 = parallel, dot product 0 = perpendicular) and
 * accepts EVERY valid answer, not one stored example.
 */
import { cross, dot, pointOnSegment, sub, validatePolygon, areParallel, arePerpendicular, type Pt } from '../../math';
import { decodeGridPoints, encodeGridPoints, type Evaluation, type Geo4Family, type Geo4Question } from '../../question';
import { chance, DIRS, int, perp, pick, type R } from './geometry';
import { ALL_GRID_POINTS, GRID, gridScene, inGrid } from './figures';
import { isClearPolygon, sideRelations, templatePolygon, type PolygonKind } from './polygons';

const k = (s: string) => `geometry4.lines.${s}`;

/** Parses a grid answer; null for anything that is not a list of in-grid integer points. */
export function parseGrid(value: string): Pt[] | null {
  const pts = decodeGridPoints(value);
  return pts.every(inGrid) ? pts : null;
}

const wrong = (messageKey: string, marks?: Evaluation['marks']): Evaluation => ({ correct: false, messageKey, marks });

// ------------------------------------------------------------------ draw a segment

export type Direction = 'parallel' | 'perpendicular';

interface DrawSpec {
  A: Pt;
  B: Pt;
  /** The point the segment must pass through, if any. */
  P?: Pt;
  kind: Direction;
}

/** Validity of a drawn segment p-q for the spec. Exact. */
export function drawnSegmentVerdict(spec: DrawSpec, p: Pt, q: Pt): 'ok' | 'zero' | 'sameLine' | 'wrongDirection' | 'missesPoint' {
  const u = sub(spec.B, spec.A);
  const v = sub(q, p);
  if (v.x === 0 && v.y === 0) return 'zero';
  if (spec.kind === 'parallel') {
    if (cross(u, v) !== 0) return 'wrongDirection';
    if (cross(u, sub(p, spec.A)) === 0) return 'sameLine';
  } else if (dot(u, v) !== 0) return 'wrongDirection';
  if (spec.P && !pointOnSegment(spec.P, p, q)) return 'missesPoint';
  return 'ok';
}

function drawEvaluate(spec: DrawSpec): (value: string) => Evaluation {
  const through = spec.P !== undefined;
  const base = through ? `fb.drawThrough.${spec.kind}` : `fb.draw.${spec.kind}`;
  return (value) => {
    const pts = parseGrid(value);
    if (!pts || pts.length !== 2) return wrong(k('fb.draw.needTwo'));
    const verdict = drawnSegmentVerdict(spec, pts[0], pts[1]);
    switch (verdict) {
      case 'ok':
        return { correct: true, messageKey: k(`${base}.ok`) };
      case 'zero':
        return wrong(k('fb.draw.needTwo'));
      case 'sameLine':
        return wrong(k('fb.draw.sameLine'));
      case 'missesPoint':
        return wrong(k('fb.draw.missesPoint'), { P: 'missing' });
      default:
        return wrong(k(`${base}.wrong`), through ? { P: 'missing' } : undefined);
    }
  };
}

/** First valid answer found by exhaustive search; also proves the task is solvable. */
export function findDrawAnswer(spec: DrawSpec): [Pt, Pt] | null {
  for (const p of ALL_GRID_POINTS) {
    for (const q of ALL_GRID_POINTS) if (drawnSegmentVerdict(spec, p, q) === 'ok') return [p, q];
  }
  return null;
}

const dist2 = (a: Pt, b: Pt) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

function givenSegment(r: R): { A: Pt; B: Pt; d: Pt } {
  for (let i = 0; i < 400; i += 1) {
    const d = pick(r, DIRS);
    const kk = int(r, 1, 4);
    const sign = chance(r, 0.5) ? 1 : -1;
    const A = { x: int(r, 1, 7), y: int(r, 1, 7) };
    const B = { x: A.x + d.x * kk * sign, y: A.y + d.y * kk * sign };
    if (inGrid(B) && B.x >= 1 && B.y >= 1 && B.x <= 7 && B.y <= 7 && dist2(A, B) >= 9) return { A, B, d };
  }
  throw new Error('givenSegment: failed');
}

function drawFamily(kind: Direction, through: boolean): Geo4Family {
  const name = through ? `${kind}Through` : `${kind}Segment`;
  return {
    family: `draw-${name}`,
    skill: through
      ? `Draw a segment through a given point that is ${kind} to a given segment (point grid, any valid answer).`
      : `Draw any segment that is ${kind} to a given segment on a point grid.`,
    difficulties: ['advanced'],
    response: 'grid',
    make: ({ random: r, difficulty, id }): Geo4Question => {
      for (let attempt = 0; attempt < 400; attempt += 1) {
        const { A, B, d } = givenSegment(r);
        let P: Pt | undefined;
        if (through) {
          P = { x: int(r, 1, 7), y: int(r, 1, 7) };
          if (dist2(P, A) < 4 || dist2(P, B) < 4) continue;
          // a parallel through P must not be AB's own line; a perpendicular may start anywhere
          if (kind === 'parallel' && cross(sub(B, A), sub(P, A)) === 0) continue;
          const step = kind === 'parallel' ? d : perp(d);
          const reachable = [1, -1].some((s) => inGrid({ x: P!.x + step.x * s, y: P!.y + step.y * s }));
          if (!reachable) continue;
        }
        const spec: DrawSpec = { A, B, P, kind };
        const answer = findDrawAnswer(spec);
        if (!answer) continue;
        const points = [
          { id: 'A', ...A, label: 'A' },
          { id: 'B', ...B, label: 'B' },
          ...(P ? [{ id: 'P', ...P, label: 'P' }] : []),
        ];
        return {
          id,
          family: `draw-${name}`,
          difficulty,
          promptKey: k(`q.draw.${name}`),
          promptParams: through ? { seg: 'AB', point: 'P' } : { seg: 'AB' },
          noteKey: k('note.drawAny'),
          scene: gridScene(points, [['A', 'B']]),
          response: { type: 'grid', cols: GRID.cols, rows: GRID.rows, minPoints: 2, maxPoints: 2, closed: false },
          evaluate: drawEvaluate(spec),
          solution: encodeGridPoints(answer),
          answerText: through ? 'P' : 'AB',
        };
      }
      throw new Error('drawFamily: failed');
    },
  };
}

export const DRAW_FAMILIES: Geo4Family[] = [
  drawFamily('parallel', false),
  drawFamily('perpendicular', false),
  {
    family: 'draw-through-point',
    skill: 'Draw a segment through point P that is parallel or perpendicular to a given segment (any valid answer).',
    difficulties: ['advanced'],
    response: 'grid',
    make: (ctx) => ({ ...drawFamily(chance(ctx.random, 0.5) ? 'parallel' : 'perpendicular', true).make(ctx), family: 'draw-through-point' }),
  },
];

// ------------------------------------------------------------------ complete a four-sided shape

export type CompleteKind = 'parallel' | 'perpendicular';

/** Is D a valid fourth vertex for ABCD with the requirement (CD parallel to AB / CD perpendicular to BC)? */
export function completeVerdict(A: Pt, B: Pt, C: Pt, D: Pt, kind: CompleteKind): 'ok' | 'badPoint' | 'badShape' | 'wrongDirection' {
  if ([A, B, C].some((p) => p.x === D.x && p.y === D.y)) return 'badPoint';
  if (!validatePolygon([A, B, C, D]).ok) return 'badShape';
  const good = kind === 'parallel' ? areParallel(A, B, C, D) : arePerpendicular(B, C, C, D);
  return good ? 'ok' : 'wrongDirection';
}

export function validFourthPoints(A: Pt, B: Pt, C: Pt, kind: CompleteKind): Pt[] {
  return ALL_GRID_POINTS.filter((D) => completeVerdict(A, B, C, D, kind) === 'ok');
}

export const COMPLETE_FAMILY: Geo4Family = {
  family: 'complete-quadrilateral',
  skill: 'Add the fourth vertex so a quadrilateral has a parallel (or perpendicular) pair of sides; every valid point is accepted.',
  difficulties: ['advanced'],
  response: 'grid',
  make: ({ random: r, difficulty, id }): Geo4Question => {
    const kind: CompleteKind = chance(r, 0.5) ? 'parallel' : 'perpendicular';
    for (let attempt = 0; attempt < 800; attempt += 1) {
      const A = { x: int(r, 1, 7), y: int(r, 1, 7) };
      const B = { x: int(r, 1, 7), y: int(r, 1, 7) };
      const C = { x: int(r, 1, 7), y: int(r, 1, 7) };
      if ([dist2(A, B), dist2(B, C), dist2(A, C)].some((d) => d < 5)) continue;
      if (cross(sub(B, A), sub(C, B)) === 0) continue;
      // keep the given path clearly bent: not nearly straight, not nearly folded
      if (Math.abs(cross(sub(B, A), sub(C, B))) < 5) continue;
      const valid = validFourthPoints(A, B, C, kind);
      if (valid.length < 2) continue;
      const solution = valid[int(r, 0, valid.length - 1)];
      return {
        id,
        family: 'complete-quadrilateral',
        difficulty,
        promptKey: k(`q.complete.${kind}`),
        promptParams: { point: 'D' },
        noteKey: k('note.completeAny'),
        scene: gridScene(
          [
            { id: 'A', ...A, label: 'A' },
            { id: 'B', ...B, label: 'B' },
            { id: 'C', ...C, label: 'C' },
          ],
          [],
          ['A', 'B', 'C'],
        ),
        response: { type: 'grid', cols: GRID.cols, rows: GRID.rows, minPoints: 1, maxPoints: 1, closed: false },
        evaluate: (value) => {
          const pts = parseGrid(value);
          if (!pts || pts.length !== 1) return wrong(k('fb.complete.needOne'));
          const verdict = completeVerdict(A, B, C, pts[0], kind);
          if (verdict === 'ok') return { correct: true, messageKey: k(`fb.complete.${kind}.ok`) };
          if (verdict === 'badPoint') return wrong(k('fb.complete.badPoint'));
          if (verdict === 'badShape') return wrong(k('fb.complete.badShape'));
          return wrong(k(`fb.complete.${kind}.wrong`));
        },
        solution: encodeGridPoints([solution]),
        answerText: 'D',
      };
    }
    throw new Error('complete-quadrilateral: failed');
  },
};

// ------------------------------------------------------------------ several constraints

export type ParallelReq = 'atLeastOne' | 'exactlyOne' | 'two' | 'none';
export type PerpReq = 'atLeastOne' | 'none';
export interface BuildCombo {
  id: string;
  parallel: ParallelReq;
  perp: PerpReq;
  kinds: PolygonKind[];
}

export const BUILD_COMBOS: BuildCombo[] = [
  { id: 'a', parallel: 'atLeastOne', perp: 'atLeastOne', kinds: ['rightTrapezoid'] },
  { id: 'b', parallel: 'exactlyOne', perp: 'none', kinds: ['trapezoid'] },
  { id: 'c', parallel: 'two', perp: 'none', kinds: ['parallelogram'] },
  { id: 'd', parallel: 'none', perp: 'atLeastOne', kinds: ['rightQuad'] },
  { id: 'e', parallel: 'two', perp: 'atLeastOne', kinds: ['rectangle'] },
];

/** Number of parallel pairs of sides, and number of perpendicular pairs of sides, of a polygon (every pair of sides is checked). */
export function sidePairCounts(pts: readonly Pt[]): { parallel: number; perpendicular: number } {
  let parallel = 0;
  let perpendicular = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const { parallel: p, perpendicular: q } = sideRelations(pts, i);
    parallel += p.filter((j) => j > i).length;
    perpendicular += q.filter((j) => j > i).length;
  }
  return { parallel, perpendicular };
}

export function buildVerdict(combo: BuildCombo, pts: readonly Pt[]): string {
  if (!validatePolygon(pts).ok) return 'badShape';
  const { parallel, perpendicular } = sidePairCounts(pts);
  switch (combo.parallel) {
    case 'atLeastOne':
      if (parallel < 1) return 'needParallel';
      break;
    case 'exactlyOne':
      if (parallel < 1) return 'needParallel';
      if (parallel > 1) return 'tooManyParallel';
      break;
    case 'two':
      if (parallel < 2) return 'needTwoParallel';
      break;
    case 'none':
      if (parallel > 0) return 'noParallelAllowed';
      break;
  }
  if (combo.perp === 'atLeastOne' && perpendicular < 1) return 'needPerp';
  if (combo.perp === 'none' && perpendicular > 0) return 'noPerpAllowed';
  return 'ok';
}

/** A solution inside the grid: a template quadrilateral, flipped/turned/shifted at random. */
export function buildSolution(r: R, combo: BuildCombo): Pt[] {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const world = templatePolygon(r, pick(r, combo.kinds));
    if (!isClearPolygon(world) || buildVerdict(combo, world) !== 'ok') continue;
    const swap = chance(r, 0.5);
    const mx = chance(r, 0.5);
    const my = chance(r, 0.5);
    const moved = world.map((p) => {
      let q = swap ? { x: p.y, y: p.x } : p;
      q = { x: mx ? -q.x : q.x, y: my ? -q.y : q.y };
      return q;
    });
    const minX = Math.min(...moved.map((p) => p.x));
    const minY = Math.min(...moved.map((p) => p.y));
    const w = Math.max(...moved.map((p) => p.x)) - minX;
    const h = Math.max(...moved.map((p) => p.y)) - minY;
    if (w > GRID.cols || h > GRID.rows) continue;
    const dx = int(r, 0, GRID.cols - w) - minX;
    const dy = int(r, 0, GRID.rows - h) - minY;
    const placed = moved.map((p) => ({ x: p.x + dx, y: p.y + dy }));
    if (placed.every(inGrid) && buildVerdict(combo, placed) === 'ok') return placed;
  }
  throw new Error('buildSolution: failed');
}

export const BUILD_FAMILY: Geo4Family = {
  family: 'build-quadrilateral',
  skill: 'Construct a quadrilateral meeting several parallel / perpendicular requirements at once on a point grid; every valid shape is accepted.',
  difficulties: ['advanced'],
  response: 'grid',
  make: ({ random: r, difficulty, id }): Geo4Question => {
    const combo = pick(r, BUILD_COMBOS);
    const solution = buildSolution(r, combo);
    return {
      id,
      family: 'build-quadrilateral',
      difficulty,
      promptKey: k(`q.build.${combo.id}`),
      noteKey: k('note.buildAny'),
      scene: gridScene([]),
      response: { type: 'grid', cols: GRID.cols, rows: GRID.rows, minPoints: 4, maxPoints: 4, closed: true },
      evaluate: (value) => {
        const pts = parseGrid(value);
        if (!pts || pts.length !== 4) return wrong(k('fb.build.needFour'));
        const verdict = buildVerdict(combo, pts);
        if (verdict === 'ok') return { correct: true, messageKey: k(`fb.build.${combo.id}.ok`) };
        return wrong(k(`fb.build.${verdict}`));
      },
      solution: encodeGridPoints(solution),
      answerText: 'ABCD',
    };
  },
};

