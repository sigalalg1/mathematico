/**
 * Familiar shapes families (G4G-05): axes and rotational order of triangles, quadrilaterals and regular polygons, the
 * circle (infinitely many axes, a turn of any size), a diagonal is not automatically an axis, infer a shape from several
 * properties, find a counterexample to a false generalisation.
 *
 * Trapezoid convention (as in G4G-02): a trapezoid has exactly one pair of parallel sides, so a parallelogram is not
 * a trapezoid; the isosceles trapezoid has one axis and no turn symmetry. Every number comes from the engine, which
 * analyses a drawn instance of the shape (any size, any orientation), never from a stored table.
 */
import type { Geo4Difficulty, Geo4Family, Geo4Question } from '../../question';
import { FAMILIAR_KINDS, analyzePolygon, familiarShape, reflectionMatches, type FamiliarKind, type Vec } from '../../../geometry/transform';
import type { SymFig } from '../../symFigure';
import { TRUE_FALSE_OPTIONS, choiceQuestion, countQuestion, int, pick, shapeNameParam, shuffled, turnedBy, unitKeys, withFig, type Rand } from './common';
import { lineAt, makeFig, pointAt, polyOf, radiusOf, standardFolds } from './draw';

const k = unitKeys('familiarShapes');

const BASIC_KINDS: FamiliarKind[] = ['equilateral', 'isosceles', 'scalene', 'square', 'rectangle', 'parallelogram', 'isoTrapezoid'];
const MID_KINDS: FamiliarKind[] = [...BASIC_KINDS, 'rhombus', 'kite', 'trapezoid'];
const ALL_KINDS: FamiliarKind[] = [...FAMILIAR_KINDS];
const kindsFor = (d: Geo4Difficulty): FamiliarKind[] => (d === 'basic' ? BASIC_KINDS : d === 'intermediate' ? MID_KINDS : ALL_KINDS);

/** Properties of a drawn polygon, measured from its coordinates (with a tolerance relative to its size). */
export interface ShapeFacts {
  sides: number;
  axes: number;
  order: number;
  rightAngles: number;
  /** Do all sides have the same length? */
  equalSides: boolean;
  /** Number of pairs of parallel sides. */
  parallelPairs: number;
}

export function shapeFacts(poly: readonly Vec[]): ShapeFacts {
  const n = poly.length;
  const sym = analyzePolygon(poly);
  const sides = poly.map((p, i) => ({ x: poly[(i + 1) % n].x - p.x, y: poly[(i + 1) % n].y - p.y }));
  const len = sides.map((s) => Math.hypot(s.x, s.y));
  const size = Math.max(...len);
  const eps = 1e-7 * size;
  let rightAngles = 0;
  for (let i = 0; i < n; i += 1) {
    const a = sides[(i + n - 1) % n];
    const b = sides[i];
    if (Math.abs(a.x * b.x + a.y * b.y) <= eps * size) rightAngles += 1;
  }
  let parallelPairs = 0;
  for (let i = 0; i < n; i += 1) for (let j = i + 1; j < n; j += 1) if (Math.abs(sides[i].x * sides[j].y - sides[i].y * sides[j].x) <= eps * size) parallelPairs += 1;
  return {
    sides: n,
    axes: sym.axisCount,
    order: sym.order,
    rightAngles,
    equalSides: len.every((l) => Math.abs(l - len[0]) <= eps),
    parallelPairs,
  };
}

const memo = new Map<string, ShapeFacts>();
/** Facts of a shape kind, measured on a canonical-sized instance (they do not depend on size or orientation). */
export function kindFacts(kind: FamiliarKind): ShapeFacts {
  let found = memo.get(kind);
  if (!found) {
    found = shapeFacts(familiarShape(kind, () => 0.5));
    memo.set(kind, found);
  }
  return found;
}

function drawn(r: Rand, kind: FamiliarKind, step = 90): Vec[] {
  return turnedBy(r, familiarShape(kind, r), step);
}

const foldFigure = (poly: Vec[]): SymFig => {
  const sym = analyzePolygon(poly);
  return makeFig({ polys: [polyOf(poly)], folds: standardFolds(sym.center, radiusOf(poly) * 1.35) });
};

// ------------------------------------------------------------------ axes and order of a named shape

const shapeAxes: Geo4Family = {
  family: 'shapeAxes',
  skill: 'How many axes of symmetry does a named familiar shape have (triangles, quadrilaterals, the isosceles trapezoid, regular polygons)?',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const kind = pick(r, kindsFor(difficulty));
    const poly = drawn(r, kind, difficulty === 'basic' ? 90 : 45);
    const facts = shapeFacts(poly);
    return withFig(
      countQuestion({
        id,
        family: 'shapeAxes',
        difficulty,
        promptKey: k('q.shapeAxes'),
        promptParams: { shape: shapeNameParam(kind) },
        noteKey: k('note.shapeAxes'),
        answer: facts.axes,
        feedbackKey: k(`fb.shapeAxes.${facts.axes === 0 ? 'none' : 'some'}`),
        feedbackParams: { n: facts.axes, shape: shapeNameParam(kind) },
        mistakes: [
          ...(facts.sides === 4 && facts.axes < 4 ? [{ value: 4, key: k('fb.shapeAxes.diagonals'), params: { n: facts.axes, shape: shapeNameParam(kind) } }] : []),
          ...(facts.sides !== facts.axes && facts.sides < 7 ? [{ value: facts.sides, key: k('fb.shapeAxes.sides'), params: { n: facts.axes, sides: facts.sides, shape: shapeNameParam(kind) } }] : []),
        ],
      }),
      foldFigure(poly),
    );
  },
};

const shapeOrder: Geo4Family = {
  family: 'shapeOrder',
  skill: 'What is the order of rotational symmetry of a named familiar shape (turns that fit over one full turn, the full turn counted once)?',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const kind = pick(r, kindsFor(difficulty));
    const poly = drawn(r, kind, difficulty === 'basic' ? 90 : 45);
    const facts = shapeFacts(poly);
    return withFig(
      countQuestion({
        id,
        family: 'shapeOrder',
        difficulty,
        promptKey: k('q.shapeOrder'),
        promptParams: { shape: shapeNameParam(kind) },
        noteKey: k('note.shapeOrder'),
        answer: facts.order,
        feedbackKey: k(facts.order === 1 ? 'fb.shapeOrder.one' : 'fb.shapeOrder.ok'),
        feedbackParams: { n: facts.order, shape: shapeNameParam(kind) },
        mistakes: [
          { value: facts.order + 1, key: k('fb.shapeOrder.double'), params: { n: facts.order, shape: shapeNameParam(kind) } },
          ...(facts.axes !== facts.order ? [{ value: facts.axes, key: k('fb.shapeOrder.axes'), params: { n: facts.order, axes: facts.axes, shape: shapeNameParam(kind) } }] : []),
        ],
      }),
      makeFig({ polys: [polyOf(poly, 'ghost'), polyOf(poly, 'shape', { turns: true })], points: [pointAt('center', analyzePolygon(poly).center, 'center')], center: [analyzePolygon(poly).center.x, analyzePolygon(poly).center.y] }),
    );
  },
};

// ------------------------------------------------------------------ which shape has these axes and this order?

function thumb(poly: Vec[]): SymFig {
  return makeFig({ polys: [polyOf(poly)] });
}

const shapeFactsQ: Geo4Family = {
  family: 'shapeFacts',
  skill: 'Choose the shape that has the stated number of axes and the stated order of rotational symmetry.',
  difficulties: ['intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const pool = shuffled(r, kindsFor(difficulty));
      const chosen: { kind: FamiliarKind; poly: Vec[]; facts: ShapeFacts }[] = [];
      for (const kind of pool) {
        const poly = drawn(r, kind, 45);
        const facts = shapeFacts(poly);
        // Different shapes with different (axes, order) pairs, so exactly one option fits.
        if (chosen.some((c) => c.facts.axes === facts.axes && c.facts.order === facts.order)) continue;
        chosen.push({ kind, poly, facts });
        if (chosen.length === 4) break;
      }
      if (chosen.length < 4) continue;
      const target = pick(r, chosen);
      const fits = (c: (typeof chosen)[number]) => c.facts.axes === target.facts.axes && c.facts.order === target.facts.order;
      const correct = chosen.filter(fits);
      return choiceQuestion({
        id,
        family: 'shapeFacts',
        difficulty,
        promptKey: k('q.shapeFacts'),
        promptParams: { axes: target.facts.axes, order: target.facts.order },
        noteKey: k('note.shapeFacts'),
        options: chosen.map((c, i) => ({ id: `o${i}`, label: String.fromCharCode(65 + i), sym: thumb(c.poly) })),
        correctId: `o${chosen.indexOf(correct[0])}`,
        columns: 2,
        explain: () => ({ messageKey: k('fb.shapeFacts'), messageParams: { shape: shapeNameParam(target.kind), axes: target.facts.axes, order: target.facts.order } }),
        answerText: String.fromCharCode(65 + chosen.indexOf(correct[0])),
      });
    }
    throw new Error('shapeFacts: no options');
  },
};

// ------------------------------------------------------------------ a diagonal is not necessarily an axis

const DIAGONAL_KINDS: FamiliarKind[] = ['square', 'rectangle', 'rhombus', 'parallelogram', 'kite'];

const diagonalVsAxis: Geo4Family = {
  family: 'diagonalVsAxis',
  skill: 'A diagonal joins two opposite corners; it is an axis only for some shapes (square, rhombus, one diagonal of a kite), never for a rectangle or a parallelogram.',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const kind = pick(r, difficulty === 'basic' ? (['square', 'rectangle', 'rectangle', 'parallelogram'] as FamiliarKind[]) : DIAGONAL_KINDS);
    const poly = drawn(r, kind, 90);
    const start = int(r, 0, 1);
    const a = poly[start];
    const b = poly[start + 2];
    const deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    const isAxis = reflectionMatches(poly, a, deg);
    return withFig(
      choiceQuestion({
        id,
        family: 'diagonalVsAxis',
        difficulty,
        promptKey: k('q.diagonalVsAxis'),
        promptParams: { shape: shapeNameParam(kind) },
        noteKey: k('note.diagonalVsAxis'),
        options: [{ id: 'yes', labelKey: 'geometry4.symmetry.opt.yes' }, { id: 'no', labelKey: 'geometry4.symmetry.opt.no' }],
        correctId: isAxis ? 'yes' : 'no',
        explain: () => ({ messageKey: k(`fb.diagonalVsAxis.${isAxis ? 'yes' : 'no'}`), messageParams: { shape: shapeNameParam(kind) } }),
        answerText: isAxis ? 'yes' : 'no',
      }),
      makeFig({ polys: [polyOf(poly)], lines: [lineAt('diag', a, deg, Math.hypot(b.x - a.x, b.y - a.y) * 0.62, 'diagonal')], folds: standardFolds(analyzePolygon(poly).center, radiusOf(poly) * 1.35) }),
    );
  },
};

// ------------------------------------------------------------------ the circle

export const circleFigure = (): SymFig =>
  makeFig({
    polys: [],
    circles: [{ id: 'circle', c: [0, 0], r: 1, tone: 'shape' }],
    points: [pointAt('center', { x: 0, y: 0 }, 'center')],
    lines: [lineAt('d1', { x: 0, y: 0 }, 0, 1.25, 'axis'), lineAt('d2', { x: 0, y: 0 }, 60, 1.25, 'axis'), lineAt('d3', { x: 0, y: 0 }, 125, 1.25, 'axis')],
    box: [-1.4, -1.4, 1.4, 1.4],
    pad: 0,
  });

/** What is true of a circle: every line through its centre is an axis and every turn about the centre fits (no finite count). */
export const CIRCLE = { axes: 'infinite', turns: 'every' } as const;

const circle: Geo4Family = {
  family: 'circle',
  skill: 'The circle has infinitely many axes (every line through its centre) and every turn about its centre fits it.',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const about = difficulty === 'basic' ? 'axes' : pick(r, ['axes', 'turns'] as const);
    const labelled = shuffled(r, ['one', 'two', 'four', 'infinite']);
    return withFig(
      choiceQuestion({
        id,
        family: 'circle',
        difficulty,
        promptKey: k(about === 'axes' ? 'q.circleAxes' : 'q.circleTurns'),
        noteKey: k('note.circle'),
        options: labelled.map((o) => ({ id: o, labelKey: k(`opt.circle.${about}.${o}`) })),
        correctId: 'infinite',
        columns: 2,
        explain: () => ({ messageKey: k(about === 'axes' ? 'fb.circleAxes' : 'fb.circleTurns') }),
        answerText: 'infinite',
      }),
      circleFigure(),
    );
  },
};

// ------------------------------------------------------------------ infer the shape from properties

type FactName = 'sides' | 'axes' | 'order' | 'rightAngles' | 'equalSides' | 'parallelPairs';
const FACT_NAMES: FactName[] = ['sides', 'axes', 'order', 'rightAngles', 'equalSides', 'parallelPairs'];

const factValue = (f: ShapeFacts, name: FactName): number | string => (name === 'equalSides' ? (f.equalSides ? 'yes' : 'no') : f[name]);
const factKey = (name: FactName, value: number | string): string => `geometry4.familiarShapes.fact.${name}.${value}`;

const inferShape: Geo4Family = {
  family: 'inferShape',
  skill: 'Name the shape that has all of several stated properties (sides, axes, order, right angles, equal sides, parallel sides).',
  difficulties: ['intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const kinds = kindsFor(difficulty);
    const instances = new Map(kinds.map((kind) => [kind, kindFacts(kind)]));
    for (let attempt = 0; attempt < 400; attempt += 1) {
      const target = pick(r, kinds);
      const want = difficulty === 'intermediate' ? 2 : 3;
      const names = shuffled(r, FACT_NAMES).slice(0, want);
      const holds = (f: ShapeFacts) => names.every((n) => factValue(f, n) === factValue(instances.get(target)!, n));
      // Exactly one shape of the list has all the stated properties.
      if (kinds.filter((kind) => holds(instances.get(kind)!)).length !== 1) continue;
      const others = shuffled(r, kinds.filter((kind) => kind !== target)).slice(0, 3);
      const optionKinds = shuffled(r, [target, ...others]);
      const params: Record<string, string> = {};
      names.forEach((n, i) => {
        params[`f${i + 1}`] = `i18n:${factKey(n, factValue(instances.get(target)!, n))}`;
      });
      return choiceQuestion({
        id,
        family: 'inferShape',
        difficulty,
        promptKey: k(`q.inferShape.${want}`),
        promptParams: params,
        noteKey: k('note.inferShape'),
        options: optionKinds.map((kind) => ({ id: kind, labelKey: `geometry4.familiarShapes.name.${kind}` })),
        correctId: target,
        columns: 2,
        explain: () => ({ messageKey: k('fb.inferShape'), messageParams: { shape: shapeNameParam(target) } }),
        answerText: target,
      });
    }
    throw new Error('inferShape: no property set found');
  },
};

// ------------------------------------------------------------------ counterexamples to false generalisations

interface Claim {
  id: string;
  premise: (f: ShapeFacts) => boolean;
  conclusion: (f: ShapeFacts) => boolean;
}

export const CLAIMS: Claim[] = [
  { id: 'axisThenTurn', premise: (f) => f.axes > 0, conclusion: (f) => f.order > 1 },
  { id: 'turnThenAxis', premise: (f) => f.order > 1, conclusion: (f) => f.axes > 0 },
  { id: 'fourSidesAxis', premise: (f) => f.sides === 4, conclusion: (f) => f.axes > 0 },
  { id: 'axesEqualSides', premise: () => true, conclusion: (f) => f.axes === f.sides },
  { id: 'twoAxesOrderFour', premise: (f) => f.axes === 2, conclusion: (f) => f.order === 4 },
  { id: 'orderEqualsAxes', premise: () => true, conclusion: (f) => f.order === f.axes },
];

/** A counterexample to "if premise then conclusion" is a shape for which the premise holds and the conclusion fails. */
export const refutes = (claim: Claim, f: ShapeFacts): boolean => claim.premise(f) && !claim.conclusion(f);

const counterexample: Geo4Family = {
  family: 'counterexample',
  skill: 'Find a counterexample (a shape that shows the statement is false) to a general claim about axes, turns and sides.',
  difficulties: ['intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const kinds = kindsFor('advanced');
    for (let attempt = 0; attempt < 300; attempt += 1) {
      const claim = pick(r, CLAIMS);
      const shapes = shuffled(r, kinds).map((kind) => ({ kind, poly: drawn(r, kind, 45) }));
      const withFacts = shapes.map((s) => ({ ...s, facts: shapeFacts(s.poly) }));
      const bad = withFacts.filter((s) => refutes(claim, s.facts));
      const fine = withFacts.filter((s) => !refutes(claim, s.facts));
      if (bad.length === 0 || fine.length < 3) continue;
      const winner = bad[0];
      const options = shuffled(r, [winner, ...fine.slice(0, 3)]);
      return choiceQuestion({
        id,
        family: 'counterexample',
        difficulty,
        promptKey: k(`q.counterexample.${claim.id}`),
        noteKey: k('note.counterexample'),
        options: options.map((o, i) => ({ id: `o${i}`, label: String.fromCharCode(65 + i), sym: thumb(o.poly) })),
        correctId: `o${options.indexOf(winner)}`,
        columns: 2,
        explain: (picked) => {
          const pickedOption = picked === null ? null : options[Number(picked.slice(1))];
          return { messageKey: k(`fb.counterexample.${pickedOption && refutes(claim, pickedOption.facts) ? 'ok' : 'no'}`), messageParams: { shape: shapeNameParam(winner.kind), axes: winner.facts.axes, order: winner.facts.order, sides: winner.facts.sides } };
        },
        answerText: String.fromCharCode(65 + options.indexOf(winner)),
      });
    }
    throw new Error('counterexample: no options');
  },
};

// ------------------------------------------------------------------ true or false facts

const trueFalse: Geo4Family = {
  family: 'trueFalse',
  skill: 'True or false: a stated number of axes or order for a named shape (checked by the engine).',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const kind = pick(r, kindsFor(difficulty));
    const poly = drawn(r, kind, 90);
    const facts = shapeFacts(poly);
    const about = pick(r, ['axes', 'order'] as const);
    const actual = facts[about];
    const truthful = r() < 0.5;
    const stated = truthful ? actual : Math.max(about === 'order' ? 1 : 0, actual + pick(r, [-2, -1, 1, 2, facts.sides - actual].filter((d) => d !== 0 && actual + d >= (about === 'order' ? 1 : 0))));
    const holds = stated === actual;
    return withFig(
      choiceQuestion({
        id,
        family: 'trueFalse',
        difficulty,
        promptKey: k(`q.trueFalse.${about}`),
        promptParams: { shape: shapeNameParam(kind), n: stated },
        options: TRUE_FALSE_OPTIONS,
        correctId: holds ? 'true' : 'false',
        explain: () => ({ messageKey: k(`fb.trueFalse.${about}`), messageParams: { shape: shapeNameParam(kind), n: actual } }),
        answerText: holds ? 'true' : 'false',
      }),
      thumb(poly),
    );
  },
};

export const FAMILIAR_FAMILIES: Geo4Family[] = [shapeAxes, shapeOrder, trueFalse, circle, diagonalVsAxis, shapeFactsQ, inferShape, counterexample];
