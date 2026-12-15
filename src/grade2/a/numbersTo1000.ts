import type { TrainingQuestion } from '../../types/training';
import { blocksOf, builderFor, createG2Activity, makeQuestion, numericQuestion, pick, randomInt, shuffledOptions, type G2Builder, type RandomSource } from './common';
import type { G2Difficulty, G2Payload } from './types';

/**
 * B09 - numbers to 1,000. The level IS the range: basic works inside 100-200 (one hundred and a bit), intermediate
 * opens up to 999, hard adds numbers with zeros and 1,000 itself.
 */

export type To1000SkillId = 'g2Hundreds' | 'g2Seq1000' | 'g2Compare1000' | 'g2Grouping';
export const TO_1000_SKILL_IDS: To1000SkillId[] = ['g2Hundreds', 'g2Seq1000', 'g2Compare1000', 'g2Grouping'];

const PREFIX = 'grade2A.to1000';

export function rangeOf(difficulty: G2Difficulty): { min: number; max: number } {
  return difficulty === 'basic' ? { min: 100, max: 200 } : difficulty === 'intermediate' ? { min: 100, max: 999 } : { min: 100, max: 1000 };
}

const hundredsOf = (n: number): number => Math.floor(n / 100);
const tensOf = (n: number): number => Math.floor((n % 100) / 10);
const onesOf = (n: number): number => n % 10;

/** A number in the level's range; intermediate avoids zero digits, hard is free. `blocks` caps it below 1000. */
export function drawNumber(difficulty: G2Difficulty, random: RandomSource, below1000 = false): number {
  const { min, max } = rangeOf(difficulty);
  const top = below1000 ? Math.min(max, 999) : max;
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const n = randomInt(random, min, top);
    if (difficulty === 'intermediate' && (tensOf(n) === 0 || onesOf(n) === 0)) continue;
    return n;
  }
  return 345;
}

// --- hundreds, tens, ones ----------------------------------------------------------------------------------------------

export type HundredsKind = 'count' | 'compose' | 'valueOf' | 'expanded' | 'expandedMissing';

export interface HundredsSpec {
  kind: HundredsKind;
  n: number;
  /** valueOf: the digit asked about and its place (0 ones, 1 tens, 2 hundreds). */
  digit: number;
  place: number;
  answer: number;
}

export function expandedParts(n: number): number[] {
  return [hundredsOf(n) * 100, tensOf(n) * 10, onesOf(n)].filter((part) => part > 0);
}

export function generateHundreds(difficulty: G2Difficulty, random: RandomSource): HundredsSpec {
  const kind: HundredsKind =
    difficulty === 'basic'
      ? pick(random, ['count', 'compose'] as const)
      : difficulty === 'intermediate'
        ? pick(random, ['count', 'compose', 'valueOf'] as const)
        : pick(random, ['valueOf', 'expanded', 'expandedMissing', 'compose'] as const);
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const n = drawNumber(difficulty, random, true);
    if (kind === 'valueOf') {
      const place = randomInt(random, 0, 2);
      const digit = Math.floor(n / 10 ** place) % 10;
      const occurrences = String(n).split('').filter((ch) => Number(ch) === digit).length;
      if (digit === 0 || occurrences !== 1) continue;
      return { kind, n, digit, place, answer: digit * 10 ** place };
    }
    if (kind === 'expandedMissing') {
      // hide the tens part; it must be non-zero so the other two parts are shown
      if (tensOf(n) === 0 || (onesOf(n) === 0 && hundredsOf(n) === 0)) continue;
      return { kind, n, digit: 0, place: 1, answer: tensOf(n) * 10 };
    }
    if (kind === 'expanded' && expandedParts(n).length < 2) continue;
    return { kind, n, digit: 0, place: 0, answer: n };
  }
  return { kind: 'count', n: 345, digit: 0, place: 0, answer: 345 };
}

export function assertSoundHundreds(spec: HundredsSpec, difficulty: G2Difficulty): void {
  const { min, max } = rangeOf(difficulty);
  if (spec.n < min || spec.n > Math.min(max, 999)) throw new Error('hundreds: number outside the level range');
  if (difficulty === 'intermediate' && (tensOf(spec.n) === 0 || onesOf(spec.n) === 0)) throw new Error('hundreds: intermediate has no zero digits');
  if (spec.kind === 'valueOf' && spec.answer !== spec.digit * 10 ** spec.place) throw new Error('hundreds: wrong value');
  if (spec.kind === 'expanded' && expandedParts(spec.n).reduce((sum, part) => sum + part, 0) !== spec.answer) throw new Error('hundreds: expanded form does not add up');
}

function digitWrong(spec: HundredsSpec): number[] {
  const { n, digit, place } = spec;
  return [digit, digit * 10 ** (place === 2 ? 1 : 2), spec.answer * 10, spec.answer / 10, n].filter((value) => Number.isInteger(value));
}

const hundredsBuilder = builderFor((difficulty, random, index) => {
  const spec = generateHundreds(difficulty, random);
  assertSoundHundreds(spec, difficulty);
  const { n } = spec;
  const h = hundredsOf(n);
  const t = tensOf(n);
  const o = onesOf(n);
  const swapped = o * 100 + t * 10 + h;
  const parts = expandedParts(n);
  const math = spec.kind === 'expanded' ? `${parts.join(' + ')} = ?` : spec.kind === 'expandedMissing' ? `${n} = ${hundredsOf(n) > 0 ? `${h * 100} + ` : ''}? ${o > 0 ? `+ ${o}` : ''}`.trim() : undefined;
  const wrong =
    spec.kind === 'valueOf'
      ? digitWrong(spec)
      : spec.kind === 'expandedMissing'
        ? [t, t * 100, spec.answer + 10, spec.answer - 10, h * 100]
        : [swapped, n + 1, n - 1, n + 10, n - 10, n + 100, n - 100, h + t + o];
  const visual: G2Payload['visual'] = spec.kind === 'count' ? { kind: 'blocks', ...blocksOf(n) } : { kind: 'none' };
  return numericQuestion({
    id: `g2h-${index}`,
    prompt: math ?? `${spec.kind} ${n}`,
    answer: spec.answer,
    wrong,
    range: { min: 0, max: 1000 },
    random,
    payload: {
      promptKey: `${PREFIX}.prompt.hundreds.${spec.kind}`,
      promptParams: { n, h, t, o, digit: spec.digit },
      math,
      visual,
      response: difficulty === 'hard' && (spec.kind === 'expanded' || spec.kind === 'compose') ? 'entry' : 'choice',
      explainKey: `${PREFIX}.explain.${spec.kind === 'valueOf' ? 'value' : spec.kind === 'expandedMissing' ? 'expandedMissing' : 'places'}`,
    },
  });
});

// --- sequences ----------------------------------------------------------------------------------------------------------

export type Seq1000Kind = 'blank' | 'after' | 'before' | 'between';

export interface Seq1000Spec {
  kind: Seq1000Kind;
  step: number;
  terms: number[];
  blank: number;
  given: number;
  answer: number;
}

export function generateSeq1000(difficulty: G2Difficulty, random: RandomSource): Seq1000Spec {
  const { min, max } = rangeOf(difficulty);
  if (difficulty === 'hard' && random() < 0.35) {
    const kind = pick(random, ['after', 'before', 'between'] as const);
    const lo = kind === 'after' ? 100 : 101;
    const hi = kind === 'before' ? 1000 : 999;
    const special = [199, 200, 299, 300, 499, 500, 899, 900, 999, 1000].filter((value) => value >= lo && value <= hi);
    const n = random() < 0.5 ? pick(random, special) : randomInt(random, lo, hi);
    const answer = kind === 'after' ? n + 1 : kind === 'before' ? n - 1 : n;
    return { kind, step: 1, terms: [], blank: -1, given: kind === 'between' ? n - 1 : n, answer };
  }
  const steps = difficulty === 'basic' ? [1, 10] : difficulty === 'intermediate' ? [1, 10, 100] : [1, 2, 5, 10, 50, 100];
  const step = pick(random, steps);
  const descending = difficulty === 'hard' && random() < 0.5;
  const span = step * 4;
  const align = step === 1 || step === 2 ? 1 : step; // a start on a multiple of the step reads as counting by that step
  let start: number;
  if (step === 1 && difficulty === 'intermediate' && random() < 0.5) {
    start = pick(random, [198, 298, 398, 498, 598, 698, 798, 898]) - randomInt(random, 0, 1); // counting over a hundred
  } else {
    const lowest = Math.ceil(min / align) * align;
    const highest = Math.floor((max - span) / align) * align;
    start = lowest + randomInt(random, 0, (highest - lowest) / align) * align;
  }
  const ascending = Array.from({ length: 5 }, (_, i) => start + step * i);
  const terms = descending ? [...ascending].reverse() : ascending;
  const blank = randomInt(random, 0, 4);
  return { kind: 'blank', step: descending ? -step : step, terms, blank, given: 0, answer: terms[blank] };
}

export function assertSoundSeq1000(spec: Seq1000Spec, difficulty: G2Difficulty): void {
  const { min, max } = rangeOf(difficulty);
  if (spec.kind !== 'blank') {
    if (spec.answer < 100 || spec.answer > 1000) throw new Error('seq1000: neighbour outside 100..1000');
    return;
  }
  for (let i = 1; i < spec.terms.length; i += 1) if (spec.terms[i] - spec.terms[i - 1] !== spec.step) throw new Error('seq1000: not an arithmetic sequence');
  if (spec.terms.some((term) => term < min || term > max)) throw new Error('seq1000: term outside the level range');
  if (spec.terms[spec.blank] !== spec.answer) throw new Error('seq1000: wrong answer');
}

const seqBuilder = builderFor((difficulty, random, index) => {
  const spec = generateSeq1000(difficulty, random);
  assertSoundSeq1000(spec, difficulty);
  if (spec.kind !== 'blank') {
    return numericQuestion({
      id: `g2s1k-${index}`,
      prompt: `${spec.kind} ${spec.given}`,
      answer: spec.answer,
      wrong: [spec.answer + 1, spec.answer - 1, spec.answer + 10, spec.answer - 10, spec.answer + 100],
      range: { min: 90, max: 1000 },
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
    id: `g2s1k-${index}`,
    prompt: spec.terms.map((term, position) => (position === spec.blank ? '?' : String(term))).join(', '),
    answer: spec.answer,
    wrong: [spec.answer + 1, spec.answer - 1, spec.answer + 10, spec.answer - 10, spec.answer - spec.step, spec.answer + 2 * direction, spec.answer + 100],
    range: { min: 90, max: 1000 },
    random,
    payload: {
      promptKey: `${PREFIX}.prompt.seq`,
      visual: { kind: 'sequence', terms: spec.terms.map((term, position) => (position === spec.blank ? null : term)) },
      explainKey: direction > 0 ? `${PREFIX}.explain.seqUp` : `${PREFIX}.explain.seqDown`,
      explainParams: { step },
    },
  });
});

// --- comparing --------------------------------------------------------------------------------------------------------------

export type Compare1000Kind = 'sign' | 'expanded' | 'largest' | 'smallest';

export interface Compare1000Spec {
  kind: Compare1000Kind;
  numbers: number[];
  leftParts?: number[];
  answer: string;
}

export function signOf(a: number, b: number): '<' | '=' | '>' {
  return a < b ? '<' : a > b ? '>' : '=';
}

function permutation(n: number, random: RandomSource): number {
  const digits = String(n).split('');
  for (let attempt = 0; attempt < 20; attempt += 1) {
    for (let i = digits.length - 1; i > 0; i -= 1) {
      const j = randomInt(random, 0, i);
      [digits[i], digits[j]] = [digits[j], digits[i]];
    }
    const candidate = Number(digits.join(''));
    if (digits[0] !== '0' && candidate !== n) return candidate;
  }
  return n;
}

export function generateCompare1000(difficulty: G2Difficulty, random: RandomSource): Compare1000Spec {
  const { min, max } = rangeOf(difficulty);
  if (difficulty === 'basic') {
    for (;;) {
      const a = randomInt(random, 100, 200);
      const b = randomInt(random, 100, 200);
      if (tensOf(a) !== tensOf(b) || (a !== b && random() < 0.25)) return { kind: 'sign', numbers: [a, b], answer: signOf(a, b) };
    }
  }
  const kind = difficulty === 'intermediate' ? pick(random, ['sign', 'sign', 'largest', 'smallest'] as const) : pick(random, ['sign', 'expanded', 'expanded', 'largest', 'smallest'] as const);
  if (kind === 'largest' || kind === 'smallest') {
    const set = new Set<number>();
    while (set.size < 3) set.add(drawNumber(difficulty, random));
    const numbers = [...set];
    return { kind, numbers, answer: String(kind === 'largest' ? Math.max(...numbers) : Math.min(...numbers)) };
  }
  const a = drawNumber(difficulty, random);
  const partner = (): number => {
    const mode = randomInt(random, 0, 4);
    if (mode === 0) return hundredsOf(a) * 100 + randomInt(random, 0, 99); // same hundreds
    if (mode === 1) return hundredsOf(a) * 100 + tensOf(a) * 10 + randomInt(random, 0, 9); // same hundreds and tens
    if (mode === 2) return permutation(a, random); // same digits
    if (mode === 3) return a;
    return randomInt(random, min, max);
  };
  let b = a;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const candidate = partner();
    if (candidate < min || candidate > max) continue;
    if (difficulty === 'intermediate' && (tensOf(candidate) === 0 || onesOf(candidate) === 0)) continue;
    b = candidate;
    break;
  }
  if (kind === 'expanded') {
    const parts = expandedParts(a);
    if (parts.length >= 2 && a < 1000) return { kind, numbers: [a, b], leftParts: parts, answer: signOf(a, b) };
  }
  return { kind: 'sign', numbers: [a, b], answer: signOf(a, b) };
}

export function assertSoundCompare1000(spec: Compare1000Spec, difficulty: G2Difficulty): void {
  const { min, max } = rangeOf(difficulty);
  if (spec.numbers.some((value) => value < min || value > max)) throw new Error('compare1000: outside the level range');
  if (spec.kind === 'sign' || spec.kind === 'expanded') {
    if (spec.answer !== signOf(spec.numbers[0], spec.numbers[1])) throw new Error('compare1000: wrong sign');
    if (spec.kind === 'expanded' && spec.leftParts!.reduce((sum, part) => sum + part, 0) !== spec.numbers[0]) throw new Error('compare1000: left side does not add up');
  } else if (new Set(spec.numbers).size !== 3) throw new Error('compare1000: three different numbers');
}

const compareBuilder = builderFor((difficulty, random, index): TrainingQuestion<G2Payload> => {
  const spec = generateCompare1000(difficulty, random);
  assertSoundCompare1000(spec, difficulty);
  if (spec.kind === 'largest' || spec.kind === 'smallest') {
    return makeQuestion({
      id: `g2c1k-${index}`,
      prompt: `${spec.kind} ${spec.numbers.join(' ')}`,
      answer: spec.answer,
      options: shuffledOptions(spec.answer, spec.numbers.map(String).filter((value) => value !== spec.answer), random),
      payload: { promptKey: `${PREFIX}.prompt.${spec.kind}`, visual: { kind: 'none' }, response: 'choice', optionStyle: 'text', explainKey: `${PREFIX}.explain.hundredsFirst` },
    });
  }
  const [a, b] = spec.numbers;
  const left = spec.kind === 'expanded' ? spec.leftParts!.join(' + ') : String(a);
  return makeQuestion({
    id: `g2c1k-${index}`,
    prompt: `${left} ? ${b}`,
    answer: spec.answer,
    options: ['<', '=', '>'],
    payload: {
      promptKey: `${PREFIX}.prompt.sign`,
      math: `${left} ? ${b}`,
      visual: difficulty === 'basic' ? { kind: 'blockPair', a: blocksOf(a), b: blocksOf(b) } : { kind: 'none' },
      response: 'choice',
      optionStyle: 'sign',
      explainKey: `${PREFIX}.explain.${difficulty === 'basic' ? 'moreBlocks' : 'hundredsFirst'}`,
    },
  });
});

// --- grouping in tens and hundreds -----------------------------------------------------------------------------------------

export type GroupingKind = 'rods' | 'tensIn' | 'fullTens' | 'hundredsIn' | 'tensInHundreds';

export interface GroupingSpec {
  kind: GroupingKind;
  n: number;
  answer: number;
}

export function generateGrouping(difficulty: G2Difficulty, random: RandomSource): GroupingSpec {
  const kind: GroupingKind =
    difficulty === 'basic'
      ? pick(random, ['rods', 'tensIn'] as const)
      : difficulty === 'intermediate'
        ? pick(random, ['tensIn', 'hundredsIn', 'tensInHundreds'] as const)
        : pick(random, ['fullTens', 'tensIn', 'hundredsIn', 'tensInHundreds'] as const);
  const { min, max } = rangeOf(difficulty);
  if (kind === 'rods') {
    const tens = randomInt(random, 11, 20);
    return { kind, n: tens * 10, answer: tens * 10 };
  }
  if (kind === 'tensIn') {
    const tens = randomInt(random, Math.ceil(min / 10) + 1, Math.floor(max / 10));
    return { kind, n: tens * 10, answer: tens };
  }
  if (kind === 'fullTens') {
    const n = randomInt(random, min, 999);
    return { kind, n, answer: Math.floor(n / 10) };
  }
  if (kind === 'hundredsIn') {
    const hundreds = randomInt(random, 2, Math.floor(max / 100));
    return { kind, n: hundreds * 100, answer: hundreds };
  }
  const hundreds = randomInt(random, 1, Math.floor(max / 100));
  return { kind, n: hundreds * 100, answer: hundreds * 10 };
}

export function assertSoundGrouping(spec: GroupingSpec, difficulty: G2Difficulty): void {
  const { max } = rangeOf(difficulty);
  if (spec.n < 100 || spec.n > max) throw new Error('grouping: outside the level range');
  const expected = { rods: spec.n, tensIn: spec.n / 10, fullTens: Math.floor(spec.n / 10), hundredsIn: spec.n / 100, tensInHundreds: spec.n / 10 }[spec.kind];
  if (expected !== spec.answer) throw new Error('grouping: wrong answer');
  if (spec.kind !== 'fullTens' && spec.kind !== 'rods' && spec.n % (spec.kind === 'hundredsIn' || spec.kind === 'tensInHundreds' ? 100 : 10) !== 0) throw new Error('grouping: whole groups only');
}

const groupingBuilder = builderFor((difficulty, random, index) => {
  const spec = generateGrouping(difficulty, random);
  assertSoundGrouping(spec, difficulty);
  const { n, answer } = spec;
  const wrong = spec.kind === 'rods' ? [answer / 10, answer + 10, answer - 10, answer + 100, answer / 10 + 100] : [Math.floor(n / 100), answer * 10, Math.floor(answer / 10), answer + 1, answer - 1, answer + 10];
  const visual: G2Payload['visual'] = spec.kind === 'rods' ? { kind: 'blocks', hundreds: 0, tens: n / 10, ones: 0 } : { kind: 'none' };
  return numericQuestion({
    id: `g2grp-${index}`,
    prompt: `${spec.kind} ${n}`,
    answer,
    wrong,
    range: { min: 0, max: 1000 },
    random,
    payload: {
      promptKey: `${PREFIX}.prompt.grouping.${spec.kind}`,
      promptParams: { n, h: n / 100 },
      visual,
      response: difficulty === 'hard' && spec.kind === 'fullTens' ? 'entry' : 'choice',
      explainKey: `${PREFIX}.explain.grouping`,
    },
  });
});

export const TO_1000_BUILDERS: Record<To1000SkillId, G2Builder> = {
  g2Hundreds: hundredsBuilder,
  g2Seq1000: seqBuilder,
  g2Compare1000: compareBuilder,
  g2Grouping: groupingBuilder,
};

export const to1000Activities = TO_1000_SKILL_IDS.map((id) => createG2Activity(id, `${PREFIX}.skills.${id}`, TO_1000_BUILDERS[id]));
