/** Advanced reasoning families: true/false statements and counterexample pictures. */
import type { ChoiceOption, Evaluation, Geo4Family, Geo4Question } from '../../question';
import { chance, lineAngle, dirOf, makePair, pick, pickRotation, projectionOverlap, segLength, shuffled, type R, type Relation, type Seg } from './geometry';
import { labelledPair, thumbScene } from './figures';

const k = (s: string) => `geometry4.lines.${s}`;

const TRUE_FALSE_OPTIONS: ChoiceOption[] = [
  { id: 'true', labelKey: k('opt.true') },
  { id: 'false', labelKey: k('opt.false') },
];

interface Statement {
  id: string;
  truth: boolean;
}

/** Statements about ideas (no figure). */
export const STATIC_STATEMENTS: Statement[] = [
  { id: 'crossPerp', truth: false },
  { id: 'perpRight', truth: true },
  { id: 'parallelSameLength', truth: false },
  { id: 'parallelNeverMeet', truth: true },
  { id: 'horizVertPerp', truth: true },
  { id: 'perpMustTouch', truth: false },
  { id: 'parallelHorizontal', truth: false },
  { id: 'rectanglePairs', truth: true },
  { id: 'rectangleCorners', truth: true },
  { id: 'rotateKeeps', truth: true },
];

export const FIGURE_STATEMENTS = ['figParallel', 'figPerp'] as const;

export const TRUE_FALSE_FAMILY: Geo4Family = {
  family: 'true-false',
  skill: 'Decide whether a statement about parallel and perpendicular lines is true or false (ideas and figure-based claims).',
  difficulties: ['advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }): Geo4Question => {
    const useFigure = chance(r, 0.3);
    let statementId: string;
    let truth: boolean;
    let scene: Geo4Question['scene'];
    if (useFigure) {
      statementId = pick(r, FIGURE_STATEMENTS);
      const wanted: Relation = statementId === 'figParallel' ? 'parallel' : 'perpendicular';
      const isTrue = chance(r, 0.5);
      const rel: Relation = isTrue ? wanted : 'oblique';
      const pair = labelledPair(r, rel, 'apart', rel === 'oblique' ? (s, t) => lineAngle(dirOf(s), dirOf(t)) >= 30 : undefined);
      scene = pair.scene;
      truth = isTrue;
    } else {
      const s = pick(r, STATIC_STATEMENTS);
      statementId = s.id;
      truth = s.truth;
    }
    const messageKey = useFigure ? k(`fb.tf.${statementId}.${truth}`) : k(`fb.tf.${statementId}`);
    const answer = truth ? 'true' : 'false';
    return {
      id,
      family: 'true-false',
      difficulty,
      promptKey: k(`q.tf.${statementId}`),
      scene,
      response: { type: 'choice', options: TRUE_FALSE_OPTIONS, columns: 2 },
      evaluate: (value): Evaluation => ({ correct: value === answer, messageKey }),
      solution: answer,
      answerText: truth ? '✓' : '✕',
    };
  },
};

type CounterId = 'crossPerp' | 'sameLength' | 'mustTouch' | 'aligned' | 'horizontal';
const COUNTER_IDS: CounterId[] = ['crossPerp', 'sameLength', 'mustTouch', 'aligned', 'horizontal'];

type Pair = [Seg, Seg];

function counterPictures(r: R, id: CounterId): { good: Pair; bad: [Pair, Pair] } {
  switch (id) {
    case 'crossPerp':
      return { good: makePair(r, 'oblique', 'cross'), bad: [makePair(r, 'perpendicular', 'cross'), makePair(r, 'parallel', 'apart')] };
    case 'sameLength':
      return {
        good: makePair(r, 'parallel', 'apart', { accept: (s, t) => Math.max(segLength(s), segLength(t)) / Math.min(segLength(s), segLength(t)) >= 1.6 }),
        bad: [
          makePair(r, 'parallel', 'apart', { accept: (s, t) => Math.abs(segLength(s) - segLength(t)) < 1e-9 }),
          makePair(r, 'oblique', 'cross'),
        ],
      };
    case 'mustTouch':
      return {
        good: makePair(r, 'perpendicular', 'apart'),
        bad: [makePair(r, 'perpendicular', pick(r, ['tee', 'touch', 'cross'] as const)), makePair(r, 'oblique', pick(r, ['tee', 'touch'] as const))],
      };
    case 'aligned':
      return {
        good: makePair(r, 'parallel', 'apart', { accept: (s, t) => projectionOverlap(s, t) < 0.05 }),
        bad: [makePair(r, 'parallel', 'apart', { accept: (s, t) => projectionOverlap(s, t) > 0.85 }), makePair(r, 'oblique', 'apart')],
      };
    case 'horizontal':
      return {
        good: makePair(r, 'parallel', 'apart', { dir: pick(r, [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: -1 }, { x: 1, y: -2 }]) }),
        bad: [makePair(r, 'parallel', 'apart', { dir: { x: 1, y: 0 } }), makePair(r, 'parallel', 'apart', { dir: { x: 0, y: 1 } })],
      };
  }
}

export const COUNTEREXAMPLE_FAMILY: Geo4Family = {
  family: 'counterexample',
  skill: 'Choose the picture that shows a claim about parallel/perpendicular lines is wrong (counterexample).',
  difficulties: ['advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }): Geo4Question => {
    const cid = pick(r, COUNTER_IDS);
    const { good, bad } = counterPictures(r, cid);
    const axisOnly = cid === 'horizontal';
    const draw = (pair: Pair): ChoiceOption['scene'] => thumbScene(pair, axisOnly ? 0 : pickRotation(r), axisOnly ? false : chance(r, 0.5));
    const labels = ['A', 'B', 'C'];
    const order = shuffled(r, [good, bad[0], bad[1]]);
    const options: ChoiceOption[] = order.map((pair, i) => ({ id: labels[i], label: labels[i], scene: draw(pair) }));
    const answer = labels[order.indexOf(good)];
    return {
      id,
      family: 'counterexample',
      difficulty,
      promptKey: k(`q.ce.${cid}`),
      response: { type: 'choice', options, columns: 3 },
      evaluate: (value): Evaluation => ({ correct: value === answer, messageKey: k(`fb.ce.${cid}`) }),
      solution: answer,
      answerText: answer,
    };
  },
};

