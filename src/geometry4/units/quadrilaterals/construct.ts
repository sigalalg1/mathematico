/**
 * Construction tasks on the 9x9 point grid. Every answer is judged from its
 * whole-number coordinates (exact squared lengths, dot and cross products), so
 * EVERY valid rectangle or square is accepted, in any turn and any order of
 * tapping, and near-misses are rejected.
 */
import type { Evaluation, Geo4Family, Geo4Question } from '../../question';
import { encodeGridPoints } from '../../question';
import { quadFacts, type QuadFacts } from '../../exact';
import type { Pt } from '../../math';
import { parseGrid } from '../lines/construct';
import { GRID, gridScene } from '../lines/figures';
import { shapeProblem } from '../polygons/gridTasks';
import { makeLatticeQuad, type LatticeKind, type MakeOptions, type Rand } from './figures';
import { k } from './common';
import { placeOnGrid } from './scenes';

const pick = <T,>(r: Rand, xs: readonly T[]): T => xs[Math.floor(r() * xs.length) % xs.length];

const wrong = (messageKey: string, messageParams?: Record<string, string | number>): Evaluation => ({ correct: false, messageKey, messageParams });

/** Does a side of the figure run exactly horizontally or vertically? */
export const hasAxisSide = (pts: readonly Pt[]): boolean => pts.some((p, i) => p.x === pts[(i + 1) % pts.length].x || p.y === pts[(i + 1) % pts.length].y);

// ------------------------------------------------------------------ build a named quadrilateral

interface BuildSpec {
  id: string;
  test: (f: QuadFacts, pts: readonly Pt[]) => boolean;
  /** Why a valid quadrilateral fails the test: a feedback suffix and its parameters. */
  reason: (f: QuadFacts, pts: readonly Pt[]) => { key: string; params?: Record<string, number> };
  sample: { kind: LatticeKind; opts: MakeOptions };
}

const notRightOrEqual = (f: QuadFacts): { key: string; params?: Record<string, number> } => (f.isRectangle ? { key: 'notEqual' } : { key: 'notRight', params: { n: f.rightCorners.length } });

export const BUILD_SPECS: BuildSpec[] = [
  { id: 'square', test: (f) => f.isSquare, reason: notRightOrEqual, sample: { kind: 'square', opts: {} } },
  { id: 'tiltedSquare', test: (f, p) => f.isSquare && !hasAxisSide(p), reason: (f, p) => (f.isSquare && hasAxisSide(p) ? { key: 'axisSide' } : notRightOrEqual(f)), sample: { kind: 'square', opts: { orientation: 'tilt' } } },
  { id: 'rectNotSquare', test: (f) => f.isRectangle && !f.isSquare, reason: (f) => (f.isSquare ? { key: 'isSquare' } : { key: 'notRight', params: { n: f.rightCorners.length } }), sample: { kind: 'rectangle', opts: {} } },
  { id: 'tiltedRect', test: (f, p) => f.isRectangle && !hasAxisSide(p), reason: (f, p) => (f.isRectangle && hasAxisSide(p) ? { key: 'axisSide' } : { key: 'notRight', params: { n: f.rightCorners.length } }), sample: { kind: 'rectangle', opts: { orientation: 'tilt' } } },
  {
    id: 'thinRect',
    test: (f) => f.isRectangle && Math.max(...f.sidesSq) >= 9 * Math.min(...f.sidesSq),
    reason: (f) => (f.isRectangle ? { key: 'notThin' } : { key: 'notRight', params: { n: f.rightCorners.length } }),
    sample: { kind: 'rectangle', opts: { thin: true } },
  },
  { id: 'parNotRect', test: (f) => f.isParallelogram && !f.isRectangle, reason: (f) => (f.isRectangle ? { key: 'isRect' } : { key: 'notParallel', params: { n: f.parallelPairCount } }), sample: { kind: 'parallelogram', opts: {} } },
  { id: 'rhombusNotSquare', test: (f) => f.isRhombus && !f.isSquare, reason: (f) => (f.isSquare ? { key: 'isSquare' } : { key: 'notEqual' }), sample: { kind: 'rhombus', opts: {} } },
  { id: 'trapezoid', test: (f) => f.isTrapezoid, reason: (f) => (f.parallelPairCount === 2 ? { key: 'twoPairs' } : { key: 'notParallel', params: { n: f.parallelPairCount } }), sample: { kind: 'trapezoid', opts: {} } },
  { id: 'twoRight', test: (f) => f.rightCorners.length === 2, reason: (f) => ({ key: 'rightCount', params: { n: f.rightCorners.length } }), sample: { kind: 'rightTrapezoid', opts: {} } },
];

export function buildEvaluator(spec: BuildSpec): (value: string) => Evaluation {
  return (value) => {
    const pts = parseGrid(value);
    if (!pts || pts.length !== 4) return wrong(k('fb.build.needFour'));
    const problem = shapeProblem(pts);
    if (problem) return wrong(problem.key, problem.params);
    const facts = quadFacts(pts);
    if (!facts) return wrong(k('fb.build.needFour'));
    if (spec.test(facts, pts)) return { correct: true, messageKey: k(`fb.build.ok.${spec.id}`) };
    const why = spec.reason(facts, pts);
    return wrong(k(`fb.build.${why.key}`), why.params);
  };
}

const buildQuadKind: Geo4Family = {
  family: 'buildQuadKind',
  skill: 'Build on the grid a square, a rectangle that is not a square, a tilted or thin rectangle, a parallelogram that is not a rectangle, a rhombus that is not a square, a trapezoid or a shape with two right angles; every valid shape is accepted.',
  difficulties: ['advanced'],
  response: 'grid',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const spec = pick(r, BUILD_SPECS);
    const q = makeLatticeQuad(r, spec.sample.kind, { maxExtent: 7, ...spec.sample.opts });
    const pts = placeOnGrid(r, q.pts);
    return {
      id,
      family: 'buildQuadKind',
      difficulty,
      promptKey: k(`q.build.${spec.id}`),
      noteKey: k(spec.id === 'trapezoid' ? 'note.buildTrapezoid' : 'note.buildAny'),
      scene: gridScene([]),
      response: { type: 'grid', cols: GRID.cols, rows: GRID.rows, minPoints: 4, maxPoints: 4, closed: true },
      evaluate: buildEvaluator(spec),
      solution: encodeGridPoints(pts),
      answerText: spec.id,
    };
  },
};

// ------------------------------------------------------------------ complete a rectangle or a square

export type CompleteVariant = 'threeCorners' | 'diagonal' | 'squareSide' | 'rectSide';
export const COMPLETE_VARIANTS: CompleteVariant[] = ['threeCorners', 'diagonal', 'squareSide', 'rectSide'];

interface CompleteGiven {
  A: Pt;
  B?: Pt;
  C?: Pt;
}

/** The cyclic orders in which the given and tapped points could form the shape. */
function candidates(variant: CompleteVariant, given: CompleteGiven, tapped: readonly Pt[]): Pt[][] {
  const { A, B, C } = given;
  if (variant === 'threeCorners') return [[A, B!, C!, tapped[0]]];
  if (variant === 'diagonal') return [[A, tapped[0], C!, tapped[1]]];
  return [[A, B!, tapped[0], tapped[1]], [A, B!, tapped[1], tapped[0]]];
}

export function completeEvaluator(variant: CompleteVariant, given: CompleteGiven): (value: string) => Evaluation {
  const need = variant === 'diagonal' || variant === 'squareSide' || variant === 'rectSide' ? 2 : 1;
  return (value) => {
    const tapped = parseGrid(value);
    if (!tapped || tapped.length !== need) return wrong(k(`fb.complete.need${need}`));
    const options = candidates(variant, given, tapped);
    const facts = options.map((pts) => quadFacts(pts)).filter((f): f is QuadFacts => f !== null);
    if (facts.length === 0) return wrong(k('fb.complete.notShape'));
    const wantSquare = variant === 'squareSide';
    const ok = facts.some((f) => (wantSquare ? f.isSquare : f.isRectangle && (variant !== 'rectSide' || !f.isSquare)));
    if (ok) return { correct: true, messageKey: k(`fb.complete.ok.${variant}`) };
    const best = facts.find((f) => f.isRectangle) ?? facts[0];
    if (best.isRectangle && variant === 'rectSide') return wrong(k('fb.complete.isSquare'));
    if (best.isRectangle) return wrong(k('fb.complete.notEqual'));
    return wrong(k('fb.complete.notRight'), { n: best.rightCorners.length });
  };
}

const completeRectangle: Geo4Family = {
  family: 'completeRectangle',
  skill: 'Complete a rectangle from three corners, from two opposite corners (the diagonal), or from one side; or complete a square from one side. Every valid answer is accepted, in any turn.',
  difficulties: ['advanced'],
  response: 'grid',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const variant = pick(r, COMPLETE_VARIANTS);
    const kind: LatticeKind = variant === 'squareSide' ? 'square' : variant === 'rectSide' ? 'rectangle' : 'rectangle';
    const q = makeLatticeQuad(r, kind, { orientation: r() < 0.5 ? 'tilt' : 'any', maxExtent: 7 });
    const pts = placeOnGrid(r, q.pts);
    const [A, B, C, D] = pts;
    const given: CompleteGiven = variant === 'threeCorners' ? { A, B, C } : variant === 'diagonal' ? { A, C } : { A, B };
    const solution = variant === 'threeCorners' ? [D] : variant === 'diagonal' ? [B, D] : [C, D];
    const segments: [string, string][] = variant === 'threeCorners' ? [['A', 'B'], ['B', 'C']] : variant === 'diagonal' ? [['A', 'C']] : [['A', 'B']];
    const shown = [
      { id: 'A', ...A, label: 'A' },
      ...(given.B ? [{ id: 'B', ...given.B, label: 'B' }] : []),
      ...(given.C ? [{ id: 'C', ...given.C, label: 'C' }] : []),
    ];
    return {
      id,
      family: 'completeRectangle',
      difficulty,
      promptKey: k(`q.complete.${variant}`),
      noteKey: k(variant === 'threeCorners' ? 'note.completeOne' : 'note.completeAny'),
      scene: gridScene(shown, segments),
      response: { type: 'grid', cols: GRID.cols, rows: GRID.rows, minPoints: solution.length, maxPoints: solution.length, closed: false },
      evaluate: completeEvaluator(variant, given),
      solution: encodeGridPoints(solution),
      answerText: variant === 'threeCorners' ? 'D' : variant === 'diagonal' ? 'BD' : 'CD',
    };
  },
};

export const CONSTRUCT_FAMILIES: Geo4Family[] = [buildQuadKind, completeRectangle];
