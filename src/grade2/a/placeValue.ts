import type { TrainingQuestion } from '../../types/training';
import {
  blocksOf,
  builderFor,
  createG2Activity,
  makeQuestion,
  numericQuestion,
  pick,
  randomInt,
  shuffledOptions,
  swapTensOnes,
  type G2Builder,
  type RandomSource,
} from './common';
import type { G2Difficulty, G2Payload } from './types';

/**
 * B02 (part 1) - the decimal structure of numbers to 100: tens and ones, sequences and comparison.
 * Even and odd numbers live in `evenOdd.ts`.
 */

export type PlaceValueSkillId = 'g2TensOnes' | 'g2Seq100' | 'g2Compare100';
export const PLACE_VALUE_SKILL_IDS: PlaceValueSkillId[] = ['g2TensOnes', 'g2Seq100', 'g2Compare100'];

const PREFIX = 'grade2A.placeValue';
const MAX = 100;

// --- tens and ones ------------------------------------------------------------------------------------------------

export type TensOnesKind = 'count' | 'tensIn' | 'onesIn' | 'expanded' | 'expandedMissing' | 'value';

export interface TensOnesSpec {
  kind: TensOnesKind;
  tens: number;
  ones: number;
  n: number;
  answer: number;
  /** For `value`: the digit asked about. */
  digit?: number;
}

export function generateTensOnes(difficulty: G2Difficulty, random: RandomSource): TensOnesSpec {
  const kind: TensOnesKind =
    difficulty === 'basic'
      ? 'count'
      : difficulty === 'intermediate'
        ? pick(random, ['count', 'tensIn', 'onesIn', 'expanded'] as const)
        : pick(random, ['tensIn', 'onesIn', 'expanded', 'expandedMissing', 'value', 'value'] as const);
  for (;;) {
    const tens = randomInt(random, 1, difficulty === 'basic' ? 5 : 9);
    const ones = randomInt(random, kind === 'count' || kind === 'tensIn' || kind === 'onesIn' ? 0 : 1, 9);
    if (kind === 'value' && tens === ones) continue; // the digit must name one place only
    if ((kind === 'tensIn' || kind === 'onesIn') && tens === ones) continue;
    const n = tens * 10 + ones;
    if (kind === 'count' || kind === 'expanded') return { kind, tens, ones, n, answer: n };
    if (kind === 'tensIn') return { kind, tens, ones, n, answer: tens };
    if (kind === 'onesIn') return { kind, tens, ones, n, answer: ones };
    if (kind === 'expandedMissing') return { kind, tens, ones, n, answer: ones === 0 ? tens * 10 : ones };
    const askTens = random() < 0.5;
    return { kind, tens, ones, n, answer: askTens ? tens * 10 : ones, digit: askTens ? tens : ones };
  }
}

export function assertSoundTensOnes(spec: TensOnesSpec, difficulty: G2Difficulty): void {
  if (spec.n !== spec.tens * 10 + spec.ones || spec.n < 10 || spec.n > 99) throw new Error('tensOnes: bad number');
  if (difficulty === 'basic' && spec.n > 59) throw new Error('tensOnes: basic stays within 59');
  if (spec.kind === 'value' && spec.digit !== undefined && spec.answer !== (spec.digit === spec.tens ? spec.tens * 10 : spec.ones)) throw new Error('tensOnes: wrong value');
}

const tensOnesBuilder = builderFor((difficulty, random, index) => {
  const spec = generateTensOnes(difficulty, random);
  assertSoundTensOnes(spec, difficulty);
  const { kind, tens, ones, n } = spec;
  const isDigit = kind === 'tensIn' || kind === 'onesIn';
  const wrong =
    kind === 'value'
      ? [spec.digit === tens ? ones : tens * 10, spec.digit === tens ? ones * 10 : tens, spec.answer + 10, spec.answer - 10, n]
      : isDigit
        ? [kind === 'tensIn' ? ones : tens, tens + ones, tens + 1, ones + 1, tens - 1]
        : kind === 'expandedMissing'
          ? [tens, tens * 10, n, ones + 1]
          : [swapTensOnes(n), n + 1, n - 1, n + 10, n - 10, tens + ones];
  const math = kind === 'expanded' ? `${tens * 10} + ${ones} = ?` : kind === 'expandedMissing' ? `${n} = ${tens * 10} + ?` : undefined;
  const visual: G2Payload['visual'] = kind === 'count' ? { kind: 'blocks', hundreds: 0, tens, ones } : { kind: 'none' };
  return numericQuestion({
    id: `g2tens-${index}`,
    prompt: math ?? String(n),
    answer: spec.answer,
    wrong,
    range: { min: 0, max: isDigit ? 9 : MAX },
    random,
    payload: {
      promptKey: `${PREFIX}.prompt.${kind}`,
      promptParams: { n, digit: spec.digit ?? 0 },
      math,
      visual,
      response: difficulty === 'hard' && (kind === 'expanded' || kind === 'expandedMissing') ? 'entry' : 'choice',
      explainKey: `${PREFIX}.explain.${kind === 'value' ? 'value' : isDigit ? 'digit' : kind === 'count' ? 'count' : 'expanded'}`,
      explainParams: { n, tens, ones },
    },
  });
});

// --- sequences ------------------------------------------------------------------------------------------------------

export type SeqKind = 'blank' | 'after' | 'before' | 'between';

export interface SeqSpec {
  kind: SeqKind;
  step: number;
  terms: number[];
  /** Index of the hidden term (`blank`) */
  blank: number;
  /** For neighbour questions: the number the sentence names. */
  given: number;
  answer: number;
}

export function generateSeq(difficulty: G2Difficulty, random: RandomSource): SeqSpec {
  if (difficulty === 'hard' && random() < 0.35) {
    const kind = pick(random, ['after', 'before', 'between'] as const);
    const given = randomInt(random, 11, 98);
    const answer = kind === 'after' ? given + 1 : kind === 'before' ? given - 1 : given;
    return { kind, step: 1, terms: [], blank: -1, given: kind === 'between' ? given - 1 : given, answer };
  }
  const steps = difficulty === 'basic' ? [1, 10] : [2, 5, 10, 1];
  const step = pick(random, steps);
  const descending = difficulty === 'hard' && random() < 0.5;
  const span = step * 4;
  const startMin = step === 5 ? 5 : 1;
  let start = randomInt(random, startMin, MAX - span);
  if (step === 5) start = Math.max(5, Math.round(start / 5) * 5);
  if (start + span > MAX) start -= 5;
  const ascending = Array.from({ length: 5 }, (_, i) => start + step * i);
  const terms = descending ? [...ascending].reverse() : ascending;
  const blank = randomInt(random, 0, 4);
  return { kind: 'blank', step: descending ? -step : step, terms, blank, given: 0, answer: terms[blank] };
}

export function assertSoundSeq(spec: SeqSpec): void {
  if (spec.kind !== 'blank') {
    if (spec.answer < 1 || spec.answer > MAX) throw new Error('seq: neighbour out of range');
    return;
  }
  for (let i = 1; i < spec.terms.length; i += 1) {
    if (spec.terms[i] - spec.terms[i - 1] !== spec.step) throw new Error('seq: not an arithmetic sequence');
  }
  if (spec.terms.some((term) => term < 1 || term > MAX)) throw new Error('seq: term out of range');
  if (spec.terms[spec.blank] !== spec.answer) throw new Error('seq: wrong answer');
}

const seqBuilder = builderFor((difficulty, random, index) => {
  const spec = generateSeq(difficulty, random);
  assertSoundSeq(spec);
  if (spec.kind !== 'blank') {
    const between = spec.kind === 'between';
    return numericQuestion({
      id: `g2seq-${index}`,
      prompt: `${spec.kind} ${spec.given}`,
      answer: spec.answer,
      wrong: [spec.answer + 1, spec.answer - 1, spec.answer + 10, spec.answer - 10, between ? spec.given : spec.given + (spec.kind === 'after' ? -1 : 1)],
      range: { min: 1, max: MAX },
      random,
      payload: {
        promptKey: `${PREFIX}.prompt.${spec.kind}`,
        promptParams: { n: spec.given, m: spec.given + 2 },
        visual: { kind: 'none' },
        explainKey: `${PREFIX}.explain.neighbour`,
      },
    });
  }
  const step = Math.abs(spec.step);
  const direction = Math.sign(spec.step);
  return numericQuestion({
    id: `g2seq-${index}`,
    prompt: spec.terms.map((term, position) => (position === spec.blank ? '?' : String(term))).join(', '),
    answer: spec.answer,
    wrong: [spec.answer + 1, spec.answer - 1, spec.answer + 10, spec.answer - 10, spec.answer - spec.step, spec.answer + 2 * direction, swapTensOnes(spec.answer)],
    range: { min: 1, max: MAX },
    random,
    payload: {
      promptKey: `${PREFIX}.prompt.seq`,
      visual: { kind: 'sequence', terms: spec.terms.map((term, position) => (position === spec.blank ? null : term)) },
      explainKey: direction > 0 ? `${PREFIX}.explain.seqUp` : `${PREFIX}.explain.seqDown`,
      explainParams: { step },
    },
  });
});

// --- comparing ------------------------------------------------------------------------------------------------------

export type CompareKind = 'sign' | 'expanded' | 'largest' | 'smallest';

export interface CompareSpec {
  kind: CompareKind;
  numbers: number[];
  /** `expanded`: the left side is shown as tens + ones. */
  leftTens?: number;
  leftOnes?: number;
  answer: string;
}

export function signOf(a: number, b: number): '<' | '=' | '>' {
  return a < b ? '<' : a > b ? '>' : '=';
}

export function generateCompare(difficulty: G2Difficulty, random: RandomSource): CompareSpec {
  if (difficulty === 'basic') {
    // Different tens, small numbers, never equal: the blocks decide it.
    for (;;) {
      const a = randomInt(random, 10, 59);
      const b = randomInt(random, 10, 59);
      if (Math.floor(a / 10) !== Math.floor(b / 10)) return { kind: 'sign', numbers: [a, b], answer: signOf(a, b) };
    }
  }
  if (difficulty === 'intermediate') {
    const mode = randomInt(random, 0, 9);
    let a = randomInt(random, 10, 99);
    let b: number;
    if (mode < 4) b = Math.floor(a / 10) * 10 + randomInt(random, 0, 9); // same tens: the ones decide
    else if (mode < 8) {
      while (Math.floor(a / 10) === a % 10 || a % 10 === 0) a = randomInt(random, 10, 99);
      b = swapTensOnes(a); // 47 and 74
    } else b = a; // equal
    return { kind: 'sign', numbers: [a, b], answer: signOf(a, b) };
  }
  const kind = pick(random, ['expanded', 'expanded', 'largest', 'smallest'] as const);
  if (kind === 'expanded') {
    const tens = randomInt(random, 1, 9);
    const ones = randomInt(random, 1, 9);
    const mode = randomInt(random, 0, 2);
    const own = tens * 10 + ones;
    const b = mode === 0 ? own : mode === 1 ? swapTensOnes(own) : Math.min(100, Math.max(10, own + randomInt(random, -9, 9)));
    return { kind, numbers: [own, b], leftTens: tens * 10, leftOnes: ones, answer: signOf(own, b) };
  }
  const set = new Set<number>();
  while (set.size < 3) set.add(randomInt(random, 10, 100));
  const numbers = [...set];
  const answer = kind === 'largest' ? Math.max(...numbers) : Math.min(...numbers);
  return { kind, numbers, answer: String(answer) };
}

export function assertSoundCompare(spec: CompareSpec): void {
  if (spec.numbers.some((value) => value < 10 || value > MAX)) throw new Error('compare: out of range');
  if (spec.kind === 'sign' || spec.kind === 'expanded') {
    if (spec.answer !== signOf(spec.numbers[0], spec.numbers[1])) throw new Error('compare: wrong sign');
  } else if (new Set(spec.numbers).size !== 3) throw new Error('compare: three different numbers');
}

const compareBuilder = builderFor((difficulty, random, index): TrainingQuestion<G2Payload> => {
  const spec = generateCompare(difficulty, random);
  assertSoundCompare(spec);
  if (spec.kind === 'largest' || spec.kind === 'smallest') {
    return makeQuestion({
      id: `g2cmp-${index}`,
      prompt: `${spec.kind} ${spec.numbers.join(' ')}`,
      answer: spec.answer,
      options: shuffledOptions(spec.answer, spec.numbers.map(String).filter((value) => value !== spec.answer), random),
      payload: {
        promptKey: `${PREFIX}.prompt.${spec.kind}`,
        visual: { kind: 'none' },
        response: 'choice',
        optionStyle: 'text',
        explainKey: `${PREFIX}.explain.tensFirst`,
      },
    });
  }
  const [a, b] = spec.numbers;
  const left = spec.kind === 'expanded' ? `${spec.leftTens} + ${spec.leftOnes}` : String(a);
  return makeQuestion({
    id: `g2cmp-${index}`,
    prompt: `${left} ? ${b}`,
    answer: spec.answer,
    options: ['<', '=', '>'],
    payload: {
      promptKey: `${PREFIX}.prompt.sign`,
      math: `${left} ? ${b}`,
      visual: difficulty === 'basic' ? { kind: 'blockPair', a: blocksOf(a), b: blocksOf(b) } : { kind: 'none' },
      response: 'choice',
      optionStyle: 'sign',
      explainKey: `${PREFIX}.explain.${difficulty === 'basic' ? 'moreBlocks' : 'tensFirst'}`,
    },
  });
});

export const PLACE_VALUE_BUILDERS: Record<PlaceValueSkillId, G2Builder> = {
  g2TensOnes: tensOnesBuilder,
  g2Seq100: seqBuilder,
  g2Compare100: compareBuilder,
};

export const placeValueActivities = PLACE_VALUE_SKILL_IDS.map((id) => createG2Activity(id, `${PREFIX}.skills.${id}`, PLACE_VALUE_BUILDERS[id]));
