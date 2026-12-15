import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import { randomInt, type RandomSource } from '../../utils/random';
import { builderFor, createG3Activity, entryOptions, makeQuestion, parseWholeNumber, pick, sameBoxes, shuffledOptions, TIMES } from './common';
import type { G3Difficulty, G3Payload, StepRow } from './types';

/**
 * C10 - the distributive property (pilug, in Hebrew): split one factor, multiply each
 * part, add the products. Area model: a rectangle of height `a` split along
 * its width; the picture and every expression are built from the same
 * `SplitSpec`.
 *
 * SCOPE NEEDS VERIFICATION: the exact grade-3 range and wording are product
 * choices, documented in docs/grade-3-progress-c.md.
 */

export type DistSkillId = 'g3DistSteps' | 'g3DistMissing' | 'g3DistChoose';
export const DIST_SKILL_IDS: DistSkillId[] = ['g3DistSteps', 'g3DistMissing', 'g3DistChoose'];

const PREFIX = 'grade3Distributive';

export interface SplitSpec {
  /** The one-digit factor. */
  a: number;
  /** The factor that is split (b = parts[0] + parts[1]). */
  b: number;
  parts: [number, number];
  /** True when the split factor is written first (14 x 7). */
  bigFirst: boolean;
}

/** The expression `x x y` with the split factor first when `bigFirst`. */
export function term(spec: SplitSpec, split: number | string): string {
  return spec.bigFirst ? `${split} ${TIMES} ${spec.a}` : `${spec.a} ${TIMES} ${split}`;
}

export const wholeExpr = (spec: SplitSpec) => term(spec, spec.b);
export const productsOf = (spec: SplitSpec): [number, number] => [spec.a * spec.parts[0], spec.a * spec.parts[1]];

/** Splits at the tens (14 = 10 + 4) for basic and intermediate; hard also uses 5 + n for 6-9. */
export function generateSplit(difficulty: G3Difficulty, random: RandomSource, allowFives = false): SplitSpec {
  if (allowFives && random() < 0.4) {
    const b = randomInt(random, 6, 9);
    return { a: randomInt(random, 3, 9), b, parts: [5, b - 5], bigFirst: random() < 0.5 };
  }
  if (difficulty === 'basic') {
    const b = randomInt(random, 11, 19);
    return { a: randomInt(random, 2, 5), b, parts: [10, b - 10], bigFirst: false };
  }
  if (difficulty === 'intermediate') {
    const tens = randomInt(random, 1, 2);
    const ones = randomInt(random, 1, 9);
    return { a: randomInt(random, 2, 9), b: tens * 10 + ones, parts: [tens * 10, ones], bigFirst: random() < 0.4 };
  }
  const tens = randomInt(random, 2, 4);
  const ones = randomInt(random, 1, 9);
  return { a: randomInt(random, 3, 9), b: tens * 10 + ones, parts: [tens * 10, ones], bigFirst: random() < 0.5 };
}

/** Value of a sum of products such as `7 x 10 + 4`: the tests and the distractor filter use it, nothing evaluates user text. */
export function valueOf(expression: string): number {
  return expression
    .split('+')
    .map((sum) => sum.split(TIMES).reduce((product, factor) => product * Number(factor.trim()), 1))
    .reduce((x, y) => x + y, 0);
}

// --- steps -----------------------------------------------------------------

function stepsQuestion(difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> {
  const spec = generateSplit(difficulty, random, difficulty === 'hard');
  const [p1, p2] = productsOf(spec);
  const total = spec.a * spec.b;
  const [b1, b2] = spec.parts;
  const rows: StepRow[] = [
    { cells: [{ k: 'text', v: `${term(spec, b1)} =` }, { k: 'input', label: `${PREFIX}.field.firstPart` }] },
    { cells: [{ k: 'text', v: `${term(spec, b2)} =` }, { k: 'input', label: `${PREFIX}.field.secondPart` }] },
    { cells: [{ k: 'text', v: `${wholeExpr(spec)} =` }, { k: 'input', label: `${PREFIX}.field.total` }] },
  ];
  const answers = [p1, p2, total];
  return makeQuestion({
    id: `g3dsteps-${index}`,
    prompt: wholeExpr(spec),
    answer: answers.join(','),
    options: entryOptions(answers.join(',')),
    payload: {
      promptKey: `${PREFIX}.steps.prompt`,
      math: `${wholeExpr(spec)} = ${term(spec, b1)} + ${term(spec, b2)}`,
      visual: { kind: 'area', a: spec.a, parts: spec.parts, inside: 'factors', blank: null, bigFirst: spec.bigFirst },
      response: 'steps',
      optionStyle: 'text',
      rows,
      answers,
      explainKey: `${PREFIX}.explain.steps`,
    },
    grade: (value) => sameBoxes(value, answers),
  });
}

// --- missing number --------------------------------------------------------

export type MissingKind = 'part' | 'first' | 'second' | 'whole';

function kindsFor(difficulty: G3Difficulty): MissingKind[] {
  if (difficulty === 'basic') return ['first', 'second'];
  if (difficulty === 'intermediate') return ['first', 'second', 'part', 'whole'];
  return ['first', 'second', 'part', 'whole'];
}

export function missingEquation(spec: SplitSpec, kind: MissingKind): { math: string; answer: number } {
  const [b1, b2] = spec.parts;
  const [p1, p2] = productsOf(spec);
  const whole = wholeExpr(spec);
  switch (kind) {
    case 'part':
      return { math: `${whole} = ${term(spec, b1)} + ${term(spec, '?')}`, answer: b2 };
    case 'first':
      return { math: `${whole} = ? + ${term(spec, b2)}`, answer: p1 };
    case 'second':
      return { math: `${whole} = ${term(spec, b1)} + ?`, answer: p2 };
    case 'whole':
      return { math: `${term(spec, b1)} + ${term(spec, b2)} = ${term(spec, '?')}`, answer: spec.b };
  }
}

const BLANK_OF: Record<MissingKind, 'p1' | 'p2' | 'b2' | 'b'> = { first: 'p1', second: 'p2', part: 'b2', whole: 'b' };

function missingQuestion(difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> {
  const spec = generateSplit(difficulty, random, difficulty === 'hard');
  const kind = pick(random, kindsFor(difficulty));
  const { math, answer } = missingEquation(spec, kind);
  return makeQuestion({
    id: `g3dmiss-${index}`,
    prompt: math,
    answer: String(answer),
    options: entryOptions(String(answer)),
    payload: {
      promptKey: `${PREFIX}.missing.prompt`,
      math,
      visual: { kind: 'area', a: spec.a, parts: spec.parts, inside: kind === 'first' || kind === 'second' ? 'products' : 'factors', blank: BLANK_OF[kind], bigFirst: spec.bigFirst },
      response: 'entry',
      optionStyle: 'text',
      explainKey: `${PREFIX}.explain.missing.${kind}`,
    },
    grade: (value) => parseWholeNumber(value) === answer,
  });
}

// --- choose the split ------------------------------------------------------

/** Candidate wrong splits, most tempting first; none equals the whole product. */
export function splitDistractors(spec: SplitSpec): string[] {
  const [b1, b2] = spec.parts;
  const target = spec.a * spec.b;
  const candidates = [
    `${term(spec, b1)} + ${b2}`,
    `${term(spec, b1)} + ${term(spec, b2 + 1)}`,
    `${b1} + ${term(spec, b2)}`,
    `${term(spec, b2)} + ${b1}`,
    `${term(spec, b1)} + ${term(spec, b1)}`,
    `${term(spec, b1 + 1)} + ${term(spec, b2)}`,
  ];
  return candidates.filter((candidate, i) => candidates.indexOf(candidate) === i && valueOf(candidate) !== target);
}

export function correctSplit(spec: SplitSpec): string {
  return `${term(spec, spec.parts[0])} + ${term(spec, spec.parts[1])}`;
}

function chooseQuestion(difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> {
  const spec = generateSplit(difficulty, random, difficulty === 'hard');
  const answer = correctSplit(spec);
  const wrong = splitDistractors(spec).slice(0, 3);
  return makeQuestion({
    id: `g3dchoose-${index}`,
    prompt: wholeExpr(spec),
    answer,
    options: shuffledOptions(answer, wrong, random),
    payload: {
      promptKey: `${PREFIX}.choose.prompt`,
      math: wholeExpr(spec),
      visual: { kind: 'area', a: spec.a, parts: spec.parts, inside: 'none', blank: null, bigFirst: spec.bigFirst },
      response: 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.explain.choose`,
    },
  });
}

export const DIST_BUILDERS = {
  g3DistSteps: builderFor(stepsQuestion),
  g3DistMissing: builderFor(missingQuestion),
  g3DistChoose: builderFor(chooseQuestion),
} as const;

export const distributiveActivities: TrainingActivityDefinition<G3Payload>[] = DIST_SKILL_IDS.map((id) => createG3Activity(id, `${PREFIX}.skills.${id}`, DIST_BUILDERS[id]));
