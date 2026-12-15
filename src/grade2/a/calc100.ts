import {
  blocksOf,
  builderFor,
  createG2Activity,
  makeQuestion,
  MINUS,
  numericQuestion,
  pick,
  randomInt,
  type G2Builder,
  type RandomSource,
} from './common';
import type { G2Difficulty, G2OptionStyle, G2Operator, G2Visual } from './types';

/**
 * B03 and B04 - adding and subtracting numbers to 100, first without regrouping and then with it.
 *
 * "Regrouping" here means the ones column: a carry when the ones add up to 10 or more, a borrow when there are not
 * enough ones to take away. Whole-tens sums that reach 100 (60 + 40) and 100 - 40 stay in the "no regrouping" set:
 * they are tens facts, not a ones carry (documented in the progress doc as a product decision).
 */

export type CalcFlavor = 'plain' | 'regroup';
export type CalcUnknown = 'result' | 'second' | 'first';

export interface CalcProblem {
  op: G2Operator;
  a: number;
  b: number;
  result: number;
  unknown: CalcUnknown;
  answer: number;
}

export const onesOf = (n: number): number => n % 10;
export const tensOf = (n: number): number => Math.floor(n / 10);

/** Ones carry (+) or ones borrow (-). */
export function needsRegroup(op: G2Operator, a: number, b: number): boolean {
  return op === '+' ? onesOf(a) + onesOf(b) >= 10 : onesOf(a) < onesOf(b);
}

function make(op: G2Operator, a: number, b: number, unknown: CalcUnknown = 'result'): CalcProblem {
  const result = op === '+' ? a + b : a - b;
  return { op, a, b, result, unknown, answer: unknown === 'result' ? result : unknown === 'second' ? b : a };
}

export function calcExpression(p: CalcProblem): string {
  const a = p.unknown === 'first' ? '?' : String(p.a);
  const b = p.unknown === 'second' ? '?' : String(p.b);
  const c = p.unknown === 'result' ? '?' : String(p.result);
  return `${a} ${p.op} ${b} = ${c}`;
}

/** Draws until `accept` holds (bounded). The predicates are the level's own rules, so the loop is a rejection sampler, not a search. */
function draw(produce: () => CalcProblem, accept: (p: CalcProblem) => boolean, fallback: CalcProblem): CalcProblem {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const p = produce();
    if (accept(p)) return p;
  }
  return fallback;
}

export function generateCalc(op: G2Operator, flavor: CalcFlavor, difficulty: G2Difficulty, random: RandomSource): CalcProblem {
  const regroup = flavor === 'regroup';
  const wantsRegroup = (p: CalcProblem) => needsRegroup(p.op, p.a, p.b) === regroup;
  const wholeTens = (n: number) => n % 10 === 0;

  if (op === '+') {
    if (!regroup && difficulty === 'hard' && random() < 0.3) {
      const x = randomInt(random, 1, 9) * 10;
      return make('+', x, randomInt(random, 1, (100 - x) / 10) * 10);
    }
    const produce = () => {
      const a = randomInt(random, regroup && difficulty === 'basic' ? 11 : 11, 89);
      const b = difficulty === 'basic' ? (regroup ? randomInt(random, 2, 9) : pick(random, [randomInt(random, 1, 9), randomInt(random, 1, 8) * 10])) : randomInt(random, 11, 89);
      return make('+', a, b);
    };
    const accept = (p: CalcProblem) => wantsRegroup(p) && p.result <= (difficulty === 'hard' && regroup ? 100 : 99) && (regroup || !wholeTens(p.a) || difficulty !== 'basic');
    return draw(produce, accept, regroup ? make('+', 38, 7) : make('+', 32, 5));
  }

  if (!regroup && difficulty === 'hard' && random() < 0.3) {
    const first = randomInt(random, 2, 10) * 10;
    return make(MINUS, first === 100 ? 100 : first, randomInt(random, 1, first / 10 - 1) * 10);
  }
  const produce = () => {
    const a = randomInt(random, regroup ? 21 : 12, 99);
    const b = difficulty === 'basic' ? (regroup ? randomInt(random, 2, 9) : pick(random, [randomInt(random, 1, 9), randomInt(random, 1, 8) * 10])) : randomInt(random, 11, 89);
    return make(MINUS, a, b);
  };
  const accept = (p: CalcProblem) => wantsRegroup(p) && p.result >= 1 && p.b < p.a;
  return draw(produce, accept, regroup ? make(MINUS, 52, 7) : make(MINUS, 58, 5));
}

/** Turns a result problem into a missing-number one (same numbers, a different place hidden). */
export function hide(p: CalcProblem, unknown: CalcUnknown): CalcProblem {
  return make(p.op, p.a, p.b, unknown);
}

export function assertSoundCalc(p: CalcProblem, flavor: CalcFlavor, difficulty: G2Difficulty): void {
  if (![p.a, p.b, p.result].every((value) => Number.isInteger(value) && value >= 1 && value <= 100)) throw new Error('calc100: number outside 1..100');
  if (p.op === '+' ? p.a + p.b !== p.result : p.a - p.b !== p.result) throw new Error('calc100: wrong result');
  if (needsRegroup(p.op, p.a, p.b) !== (flavor === 'regroup')) throw new Error(`calc100: ${flavor} problem has the wrong regrouping`);
  if (flavor === 'regroup' && p.result > (p.op === '+' && difficulty === 'hard' ? 100 : 99)) throw new Error('calc100: regrouping results stay within 99 (100 only at the hard level)');
  if (flavor === 'plain' && p.result > 100) throw new Error('calc100: plain results stay within 100');
  if (p.result === 100 && !(difficulty === 'hard' && (flavor === 'plain' || p.op === '+'))) throw new Error('calc100: 100 appears only at the hard level');
  if (p.a === 100 && !(flavor === 'plain' && p.op === MINUS && difficulty === 'hard')) throw new Error('calc100: 100 as a minuend only at the hard plain level');
  if (flavor === 'plain' && p.result === 100 && (onesOf(p.a) !== 0 || onesOf(p.b) !== 0)) throw new Error('calc100: 100 is reached by whole tens only');
}

/** The slips a child really makes: forgetting the carry/borrow, smaller-from-larger in the ones, tens and ones mixed. */
export function calcWrong(p: CalcProblem): number[] {
  const { op, a, b, result } = p;
  if (p.unknown !== 'result') return [p.answer + 1, p.answer - 1, p.answer + 10, p.answer - 10, op === '+' ? a + b : result];
  if (op === '+') return [result - 10, result + 10, result + 1, result - 1, (tensOf(a) + tensOf(b)) * 10];
  return [result + 10, (tensOf(a) - tensOf(b)) * 10 + Math.abs(onesOf(a) - onesOf(b)), result - 10, result + 1, result - 1, a + b];
}

function visualFor(p: CalcProblem, mode: 'blocks' | 'vertical' | 'vertical-marks' | 'none'): G2Visual {
  if (mode === 'none' || p.unknown !== 'result') return { kind: 'none' };
  if (mode === 'blocks') {
    return p.op === '+' ? { kind: 'blockSum', a: blocksOf(p.a), b: blocksOf(p.b) } : { kind: 'blocks', hundreds: 0, tens: tensOf(p.a), ones: onesOf(p.a), crossedTens: tensOf(p.b), crossedOnes: onesOf(p.b) };
  }
  return { kind: 'vertical', op: p.op, top: p.a, bottom: p.b, marks: mode === 'vertical-marks', filled: 0, blank: null, shift: 0 };
}

const PLAIN = 'grade2A.addSubPlain';
const REGROUP = 'grade2A.regroup';

interface CalcQuestionOptions {
  prefix: string;
  flavor: CalcFlavor;
  idPrefix: string;
  visual: (difficulty: G2Difficulty, p: CalcProblem) => 'blocks' | 'vertical' | 'vertical-marks' | 'none';
}

function calcQuestion(p: CalcProblem, difficulty: G2Difficulty, random: RandomSource, index: number, o: CalcQuestionOptions) {
  assertSoundCalc(p, o.flavor, difficulty);
  const expression = calcExpression(p);
  const mode = o.visual(difficulty, p);
  const kind = p.unknown === 'result' ? (p.op === '+' ? 'add' : 'sub') : 'missing';
  return numericQuestion({
    id: `${o.idPrefix}-${index}`,
    prompt: expression,
    answer: p.answer,
    wrong: calcWrong(p),
    range: { min: 0, max: 100 },
    random,
    payload: {
      promptKey: `${o.prefix}.prompt.${p.unknown === 'result' ? 'result' : 'missing'}`,
      math: mode === 'vertical' || mode === 'vertical-marks' ? undefined : expression,
      visual: visualFor(p, mode),
      response: difficulty === 'hard' ? 'entry' : 'choice',
      explainKey: `${o.prefix}.explain.${kind}`,
      explainParams: { a: p.a, b: p.b, c: p.result },
    },
  });
}

// --- B03: no regrouping ----------------------------------------------------------------------------------------------

export type PlainSkillId = 'g2PlainAdd' | 'g2PlainSub' | 'g2PlainMissing';
export const PLAIN_SKILL_IDS: PlainSkillId[] = ['g2PlainAdd', 'g2PlainSub', 'g2PlainMissing'];

const plainOptions: Omit<CalcQuestionOptions, 'idPrefix'> = {
  prefix: PLAIN,
  flavor: 'plain',
  visual: (difficulty, p) => (difficulty === 'basic' && p.unknown === 'result' ? 'blocks' : 'none'),
};

export function generatePlainMissing(difficulty: G2Difficulty, random: RandomSource): CalcProblem {
  const op = pick(random, ['+', MINUS] as const);
  const base = generateCalc(op, 'plain', difficulty === 'hard' ? 'intermediate' : difficulty, random);
  const unknown: CalcUnknown = difficulty === 'basic' ? 'second' : pick(random, ['second', 'first'] as const);
  return hide(base, unknown);
}

export const PLAIN_BUILDERS: Record<PlainSkillId, G2Builder> = {
  g2PlainAdd: builderFor((difficulty, random, index) => calcQuestion(generateCalc('+', 'plain', difficulty, random), difficulty, random, index, { ...plainOptions, idPrefix: 'g2padd' })),
  g2PlainSub: builderFor((difficulty, random, index) => calcQuestion(generateCalc(MINUS, 'plain', difficulty, random), difficulty, random, index, { ...plainOptions, idPrefix: 'g2psub' })),
  g2PlainMissing: builderFor((difficulty, random, index) => calcQuestion(generatePlainMissing(difficulty, random), difficulty, random, index, { ...plainOptions, idPrefix: 'g2pmis' })),
};

export const plainActivities = PLAIN_SKILL_IDS.map((id) => createG2Activity(id, `${PLAIN}.skills.${id}`, PLAIN_BUILDERS[id]));

// --- B04: with regrouping --------------------------------------------------------------------------------------------

export type RegroupSkillId = 'g2RegroupAdd' | 'g2RegroupSub' | 'g2RegroupMixed';
export const REGROUP_SKILL_IDS: RegroupSkillId[] = ['g2RegroupAdd', 'g2RegroupSub', 'g2RegroupMixed'];

/** Basic: a column picture with the carry marks. Intermediate: the column picture alone. Hard: the plain equation. */
const regroupVisual: CalcQuestionOptions['visual'] = (difficulty) => (difficulty === 'basic' ? 'vertical-marks' : difficulty === 'intermediate' ? 'vertical' : 'none');

const regroupOptions: Omit<CalcQuestionOptions, 'idPrefix'> = { prefix: REGROUP, flavor: 'regroup', visual: regroupVisual };

export type MixedKind = 'calc' | 'needs';

export interface MixedSpec {
  kind: MixedKind;
  flavor: CalcFlavor;
  problem: CalcProblem;
}

export function generateMixed(difficulty: G2Difficulty, random: RandomSource): MixedSpec {
  const op = pick(random, ['+', MINUS] as const);
  const kind: MixedKind = difficulty !== 'basic' && random() < (difficulty === 'intermediate' ? 0.3 : 0.25) ? 'needs' : 'calc';
  const flavor: CalcFlavor = kind === 'needs' ? pick(random, ['plain', 'regroup'] as const) : random() < 0.7 ? 'regroup' : 'plain';
  return { kind, flavor, problem: generateCalc(op, flavor, difficulty === 'basic' ? 'intermediate' : difficulty, random) };
}

const mixedBuilder = builderFor((difficulty, random, index) => {
  const spec = generateMixed(difficulty, random);
  const p = spec.problem;
  if (spec.kind === 'calc') {
    return calcQuestion(p, difficulty, random, index, { ...regroupOptions, flavor: spec.flavor, idPrefix: 'g2rmix', visual: (d) => (d === 'basic' ? 'vertical-marks' : 'none') });
  }
  assertSoundCalc(p, spec.flavor, difficulty);
  const expression = calcExpression(hide(p, 'result'));
  const optionStyle: G2OptionStyle = 'yesno';
  return makeQuestion({
    id: `g2rmix-${index}`,
    prompt: expression,
    answer: needsRegroup(p.op, p.a, p.b) ? 'yes' : 'no',
    options: ['yes', 'no'],
    payload: {
      promptKey: `${REGROUP}.prompt.needs`,
      math: expression,
      visual: { kind: 'none' },
      response: 'choice',
      optionStyle,
      explainKey: `${REGROUP}.explain.${p.op === '+' ? 'needsAdd' : 'needsSub'}`,
    },
  });
});

export const REGROUP_BUILDERS: Record<RegroupSkillId, G2Builder> = {
  g2RegroupAdd: builderFor((difficulty, random, index) => calcQuestion(generateCalc('+', 'regroup', difficulty, random), difficulty, random, index, { ...regroupOptions, idPrefix: 'g2radd' })),
  g2RegroupSub: builderFor((difficulty, random, index) => calcQuestion(generateCalc(MINUS, 'regroup', difficulty, random), difficulty, random, index, { ...regroupOptions, idPrefix: 'g2rsub' })),
  g2RegroupMixed: mixedBuilder,
};

export const regroupActivities = REGROUP_SKILL_IDS.map((id) => createG2Activity(id, `${REGROUP}.skills.${id}`, REGROUP_BUILDERS[id]));
