/** Advanced families: constructing polygons on a point grid, reasons, claims and statement correction. */
import { pickName } from '../../names';
import { encodeGridPoints, type Evaluation, type Geo4Family, type Geo4Question } from '../../question';
import { validatePolygon, type Pt } from '../../math';
import type { GeoScene } from '../../scene';
import { CONSTRUCT_SPECS, GRID, gridScene, gridToStage, parseGridAnswer, sampleGridPolygon, shapeProblem, symmetric, unmetCondition } from './gridTasks';
import { choiceQuestion, figureReason, k } from './common';
import { LETTERS, singleFigureScene } from './scenes';
import { makeCrossing, makeNonPolygon, makeOpen, makePolygon, pick, ri, shuffle, type Fig, type NonPolygonKind, type PolyStyle, type Rand } from './shapes';

const answerOf = (pts: readonly Pt[]): string => pts.map((p) => `(${p.x},${p.y})`).join(' ');

/** Shared grid question shape: any valid answer is accepted; `judge` returns an evaluation for a valid polygon. */
function gridQuestion(args: {
  id: string;
  family: string;
  promptKey: string;
  promptParams?: Record<string, string | number>;
  noteKey?: string;
  scene: GeoScene;
  solution: Pt[];
  judge: (pts: Pt[]) => Evaluation;
}): Geo4Question {
  const { id, family, promptKey, promptParams, noteKey, scene, solution, judge } = args;
  return {
    id,
    family,
    difficulty: 'advanced',
    promptKey,
    promptParams,
    noteKey,
    scene,
    response: { type: 'grid', cols: GRID.cols, rows: GRID.rows, minPoints: 3, maxPoints: 10, closed: true },
    evaluate: (value) => {
      const pts = parseGridAnswer(value);
      if (pts === null) return { correct: false, messageKey: k('fb.grid.invalid') };
      const problem = shapeProblem(pts);
      if (problem) return { correct: false, messageKey: problem.key, messageParams: problem.params as Record<string, number> | undefined };
      return judge(pts);
    },
    solution: encodeGridPoints(solution),
    answerText: answerOf(solution),
  };
}

const wrongCount = (count: number, want: number): Evaluation => ({ correct: false, messageKey: k('fb.grid.wrongCount'), messageParams: { count, want } });

// ----------------------------------------------------------------- construct an n-gon

const constructNGon: Geo4Family = {
  family: 'constructNGon',
  skill: 'Construct any polygon with a given number of sides on a point grid (validated from coordinates; every valid shape is accepted).',
  difficulties: ['advanced'],
  response: 'grid',
  make: ({ random, id }) => {
    const n = ri(random, 4, 7);
    const solution = sampleGridPolygon(random, n) ?? symmetric(random, CONSTRUCT_SPECS.find((s) => s.n === 5)!.example);
    return gridQuestion({
      id,
      family: 'constructNGon',
      promptKey: k(`q.constructNGon.n${n}`),
      noteKey: k('note.constructAny'),
      scene: gridScene(),
      solution,
      judge: (pts) => (pts.length === n ? { correct: true, messageKey: k('fb.grid.good'), messageParams: { n } } : wrongCount(pts.length, n)),
    });
  },
};

// ----------------------------------------------------------------- complete an unfinished polygon

const completeUnfinished: Geo4Family = {
  family: 'completeUnfinished',
  skill: 'Finish an unfinished figure so it becomes a polygon with a given number of sides, keeping the sides already drawn.',
  difficulties: ['advanced'],
  response: 'grid',
  make: ({ random, id }) => {
    const n = ri(random, 4, 6);
    const full = sampleGridPolygon(random, n);
    if (!full) throw new Error('could not sample a polygon to complete');
    const start = ri(random, 0, n - 1);
    const rotated = full.map((_, i) => full[(start + i) % n]);
    const givenCount = n === 4 ? 3 : n === 5 ? ri(random, 3, 4) : 4;
    const given = rotated.slice(0, givenCount);
    const ids = given.map((_, i) => `g${i}`);
    const scene = gridScene({
      points: given.map((p, i) => ({ id: ids[i], ...gridToStage(p), label: LETTERS[i] })),
      polygons: [{ id: 'given', vertices: ids, open: true }],
    });
    const adjacentIn = (pts: readonly Pt[], a: Pt, b: Pt): boolean => {
      const i = pts.findIndex((p) => p.x === a.x && p.y === a.y);
      const j = pts.findIndex((p) => p.x === b.x && p.y === b.y);
      return i >= 0 && j >= 0 && (Math.abs(i - j) === 1 || Math.abs(i - j) === pts.length - 1);
    };
    return gridQuestion({
      id,
      family: 'completeUnfinished',
      promptKey: k(`q.complete.n${n}`),
      noteKey: k('note.completeKeep'),
      scene,
      solution: rotated,
      judge: (pts) => {
        for (let i = 0; i + 1 < given.length; i += 1) {
          if (!adjacentIn(pts, given[i], given[i + 1])) return { correct: false, messageKey: k('fb.grid.keepGiven'), messageParams: { a: LETTERS[i], b: LETTERS[i + 1] } };
        }
        return pts.length === n ? { correct: true, messageKey: k('fb.grid.good'), messageParams: { n } } : wrongCount(pts.length, n);
      },
    });
  },
};

// ----------------------------------------------------------------- construct with properties

const constructWithProperty: Geo4Family = {
  family: 'constructWithProperty',
  skill: 'Construct a polygon that satisfies several properties at once (number of sides, parallel sides, a right angle, an inward corner).',
  difficulties: ['advanced'],
  response: 'grid',
  make: ({ random, id }) => {
    const spec = pick(random, CONSTRUCT_SPECS);
    const sampled = sampleGridPolygon(random, spec.n, (pts) => unmetCondition(pts, spec.conds) === null);
    const solution = sampled ?? symmetric(random, spec.example);
    if (!validatePolygon(solution).ok || unmetCondition(solution, spec.conds) !== null) throw new Error(`bad example for ${spec.id}`);
    return gridQuestion({
      id,
      family: 'constructWithProperty',
      promptKey: k(`q.construct.${spec.id}`),
      noteKey: k('note.constructAny'),
      scene: gridScene(),
      solution,
      judge: (pts) => {
        if (pts.length !== spec.n) return wrongCount(pts.length, spec.n);
        const unmet = unmetCondition(pts, spec.conds);
        return unmet ? { correct: false, messageKey: k(`fb.grid.need.${unmet}`) } : { correct: true, messageKey: k('fb.grid.goodProps'), messageParams: { n: spec.n } };
      },
    });
  },
};

// ----------------------------------------------------------------- why is it not a polygon

const REASON_DECOYS = ['regular', 'symmetric', 'few'] as const;

const whyNotPolygon: Geo4Family = {
  family: 'whyNotPolygon',
  skill: 'Explain why a figure is not a polygon (open, crossing sides, curved, disconnected) and reject irrelevant reasons.',
  difficulties: ['advanced'],
  response: 'choice',
  make: ({ random, id, difficulty }) => {
    const kind: NonPolygonKind = pick(random, ['open', 'crossing', 'circle', 'apart'] as NonPolygonKind[]);
    const fig = makeNonPolygon(random, kind);
    // Reasons that are also true for this figure are never offered as wrong answers
    // (an open path and disconnected pieces can both be called "not closed"; a circle has no sides to count).
    const kindReasons = (['open', 'crossing', 'circle', 'apart'] as NonPolygonKind[]).filter((x) => x !== kind && !(kind === 'open' && x === 'apart') && !(kind === 'apart' && x === 'open'));
    const decoys = shuffle(random, REASON_DECOYS.filter((d) => !(kind === 'circle' && d === 'few')));
    const chosen = shuffle(random, [...shuffle(random, kindReasons).slice(0, 2), ...decoys.slice(0, 2)]).slice(0, 3);
    if (!chosen.some((c) => (REASON_DECOYS as readonly string[]).includes(c))) chosen[0] = decoys[0];
    const optionIds = shuffle(random, [kind, ...chosen]);
    const reason = figureReason(fig);
    return choiceQuestion({
      id,
      family: 'whyNotPolygon',
      difficulty,
      promptKey: k('q.whyNot'),
      scene: singleFigureScene(random, fig),
      options: optionIds.map((o) => ({ id: o, labelKey: k(`opt.why.${o}`) })),
      columns: 1,
      correctId: kind,
      explain: (picked) => (picked && (REASON_DECOYS as readonly string[]).includes(picked) ? { messageKey: k(`fb.why.${picked}`) } : reason),
      answerText: '✓',
    });
  },
};

// ----------------------------------------------------------------- does the figure fit the claim

const satisfiesDefinition: Geo4Family = {
  family: 'satisfiesDefinition',
  skill: 'Check a proposed claim ("this figure is a pentagon") against the definition: is it a polygon, and does it have that many sides?',
  difficulties: ['advanced'],
  response: 'choice',
  make: ({ random, id, difficulty }) => {
    const claimed = ri(random, 4, 7);
    const roll = random();
    let fig: Fig;
    let truth: 'yes' | 'count' | 'notPoly';
    if (roll < 0.34) {
      fig = makePolygon(random, claimed, pick(random, (claimed >= 4 ? ['convex', 'concave', 'regular'] : ['convex']) as PolyStyle[]));
      truth = 'yes';
    } else if (roll < 0.67) {
      const actual = pick(random, [claimed - 1, claimed + 1].filter((m) => m >= 3 && m <= 8));
      fig = makePolygon(random, actual, pick(random, (actual >= 4 ? ['convex', 'concave', 'regular'] : ['convex']) as PolyStyle[]));
      truth = 'count';
    } else {
      truth = 'notPoly';
      // Same number of corners as the claim, so counting alone would mislead.
      fig = random() < 0.5 ? makeOpen(random, claimed) : makeCrossing(random, claimed);
    }
    const actualSides = fig.kind === 'polygon' ? fig.n : 0;
    return choiceQuestion({
      id,
      family: 'satisfiesDefinition',
      difficulty,
      promptKey: k(`q.claim.n${claimed}`),
      promptParams: { name: pickName(random) },
      scene: singleFigureScene(random, fig),
      options: [
        { id: 'yes', labelKey: k('opt.claimYes') },
        { id: 'count', labelKey: k('opt.claimCount') },
        { id: 'notPoly', labelKey: k('opt.claimNotPoly') },
      ],
      correctId: truth,
      explain: () =>
        truth === 'yes'
          ? { messageKey: k('fb.claim.yes'), messageParams: { n: claimed } }
          : truth === 'count'
            ? { messageKey: k('fb.claim.count'), messageParams: { n: actualSides } }
            : { messageKey: k(`fb.claim.not.${fig.kind === 'crossing' ? 'crossing' : 'open'}`) },
      answerText: truth === 'yes' ? '✓' : '✕',
    });
  },
};

// ----------------------------------------------------------------- correct the statement

type StatementFig = 'irregular' | 'dent' | 'circle' | 'open' | 'crossing' | 'hexagon' | 'pentagon' | 'turned' | 'rectangle' | 'square';

export const STATEMENTS: { id: string; fig: StatementFig }[] = [
  { id: 's1', fig: 'irregular' },
  { id: 's2', fig: 'dent' },
  { id: 's3', fig: 'circle' },
  { id: 's4', fig: 'open' },
  { id: 's5', fig: 'hexagon' },
  { id: 's6', fig: 'pentagon' },
  { id: 's7', fig: 'turned' },
  { id: 's8', fig: 'crossing' },
  { id: 's9', fig: 'rectangle' },
  { id: 's10', fig: 'square' },
  { id: 's11', fig: 'dent' },
];

function statementFigure(random: Rand, kind: StatementFig): Fig {
  switch (kind) {
    case 'irregular':
      return makePolygon(random, ri(random, 4, 6), 'convex');
    case 'dent':
      return makePolygon(random, ri(random, 5, 6), 'concave');
    case 'circle':
      return { kind: 'circle' };
    case 'open':
      return makeNonPolygon(random, 'open');
    case 'crossing':
      return makeNonPolygon(random, 'crossing');
    case 'hexagon':
      return makePolygon(random, 6, 'convex');
    case 'pentagon':
      return makePolygon(random, 5, 'convex');
    case 'turned':
      return makePolygon(random, ri(random, 4, 6), 'convex');
    case 'rectangle':
      return rect(random, false);
    default:
      return rect(random, true);
  }
}

function rect(random: Rand, square: boolean): Fig {
  const h = square ? 1 : 0.4 + random() * 0.2;
  return { kind: 'polygon', pts: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: h }, { x: 0, y: h }], n: 4, convex: true, regular: square };
}

const statementCorrection: Geo4Family = {
  family: 'statementCorrection',
  skill: 'Find the sentence that corrects a false statement about polygons (regular, dented, curved, open, crossing, sides = vertices, square vs rectangle).',
  difficulties: ['advanced'],
  response: 'choice',
  make: ({ random, id, difficulty }) => {
    const item = pick(random, STATEMENTS);
    const order = shuffle(random, ['ok', 'd1', 'd2']);
    return choiceQuestion({
      id,
      family: 'statementCorrection',
      difficulty,
      promptKey: k('q.statement'),
      noteKey: k(`statements.${item.id}.wrong`),
      scene: singleFigureScene(random, statementFigure(random, item.fig)),
      options: order.map((o) => ({ id: o, labelKey: k(`statements.${item.id}.${o}`) })),
      columns: 1,
      correctId: 'ok',
      explain: () => ({ messageKey: k(`statements.${item.id}.why`) }),
      answerText: '✓',
    });
  },
};

export const ADVANCED_FAMILIES: Geo4Family[] = [constructNGon, completeUnfinished, constructWithProperty, whyNotPolygon, satisfiesDefinition, statementCorrection];
