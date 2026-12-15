import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import { randomInt, type RandomSource } from '../../utils/random';
import { builderFor, createG3Activity, makeQuestion, parseWholeNumber, pick, shuffled, type G3Builder } from './common';
import type { G3Difficulty, G3Payload } from './types';

/**
 * C02 - divisibility signs for 2, 5 and 10: recognise and explain by the last
 * digit. Numbers stay below 10,000. Ranges are a product choice: needs
 * verification.
 */

export type DivisSkillId = 'g3DivisYesNo' | 'g3DivisPick' | 'g3DivisDigit' | 'g3DivisReason';
export const DIVIS_SKILL_IDS: DivisSkillId[] = ['g3DivisYesNo', 'g3DivisPick', 'g3DivisDigit', 'g3DivisReason'];

const PREFIX = 'grade3b.divis';

export type Divisor = 2 | 5 | 10;
export const DIVISORS: Divisor[] = [2, 5, 10];

/** The sign itself: the last digit decides. */
export const isDivisible = (n: number, divisor: Divisor): boolean => n % divisor === 0;
export const lastDigit = (n: number): number => n % 10;
const firstDigit = (n: number): number => Number(String(n)[0]);

export const DIGITS_FOR: Record<Divisor, number[]> = { 2: [0, 2, 4, 6, 8], 5: [0, 5], 10: [0] };

export function numberRange(difficulty: G3Difficulty): { min: number; max: number } {
  return difficulty === 'basic' ? { min: 10, max: 99 } : difficulty === 'intermediate' ? { min: 100, max: 999 } : { min: 1000, max: 9999 };
}

/** A number in range whose divisibility by `divisor` is `wanted`; the last digit is drawn, so the answer cannot be guessed from the size. */
export function numberWith(random: RandomSource, difficulty: G3Difficulty, divisor: Divisor, wanted: boolean): number {
  const { min, max } = numberRange(difficulty);
  const digits = wanted ? DIGITS_FOR[divisor] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((digit) => !DIGITS_FOR[divisor].includes(digit));
  for (;;) {
    const head = randomInt(random, Math.floor(min / 10), Math.floor(max / 10));
    const n = head * 10 + pick(random, digits);
    if (n >= min && n <= max) return n;
  }
}

// --- yes or no -----------------------------------------------------------------------

const yesNoQuestion = (difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> => {
  const divisor = pick(random, DIVISORS);
  const yes = randomInt(random, 0, 1) === 1;
  const n = numberWith(random, difficulty, divisor, yes);
  return makeQuestion({
    id: `g3dy-${index}`,
    prompt: `${n}`,
    answer: yes ? 'yes' : 'no',
    options: shuffled(['yes', 'no'], random),
    payload: {
      promptKey: `${PREFIX}.yesNo.prompt`,
      promptParams: { divisor },
      math: String(n),
      visual: { kind: 'none' },
      response: 'choice',
      optionStyle: 'label',
      labelPrefix: `${PREFIX}.answer`,
      explainKey: `${PREFIX}.yesNo.explain.d${divisor}`,
    },
  });
};

// --- pick the number -----------------------------------------------------------------

const pickQuestion = (difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> => {
  const divisor = pick(random, DIVISORS);
  // Hard also asks for the one number that is NOT divisible.
  const negative = difficulty === 'hard' && randomInt(random, 0, 1) === 1;
  const set = new Set<number>();
  const answer = numberWith(random, difficulty, divisor, !negative);
  set.add(answer);
  let guard = 0;
  while (set.size < 4 && guard++ < 200) set.add(numberWith(random, difficulty, divisor, negative));
  if (set.size < 4) throw new Error('divis: cannot build options');
  return makeQuestion({
    id: `g3dp-${index}`,
    prompt: `${divisor}`,
    answer: String(answer),
    options: shuffled([...set].map(String), random),
    payload: {
      promptKey: `${PREFIX}.pick.${negative ? 'not' : 'is'}`,
      promptParams: { divisor },
      visual: { kind: 'none' },
      response: 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.yesNo.explain.d${divisor}`,
    },
  });
};

// --- the missing last digit ------------------------------------------------------------

const digitQuestion = (difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> => {
  const divisor = pick(random, DIVISORS);
  const { min, max } = numberRange(difficulty);
  const head = randomInt(random, Math.floor(min / 10), Math.floor(max / 10));
  const good = DIGITS_FOR[divisor];
  const bad = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((digit) => !good.includes(digit));
  const answer = pick(random, good);
  const options = shuffled([answer, ...shuffled(bad, random).slice(0, 3)], random).map(String);
  return makeQuestion({
    id: `g3dd-${index}`,
    prompt: `${head}?`,
    answer: String(answer),
    options,
    payload: {
      promptKey: `${PREFIX}.digit.prompt`,
      promptParams: { divisor },
      math: `${head}?`,
      visual: { kind: 'none' },
      response: difficulty === 'hard' ? 'entry' : 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.yesNo.explain.d${divisor}`,
    },
    // Every digit that makes the number divisible is right.
    grade: (value) => {
      const digit = parseWholeNumber(value);
      return digit !== null && digit <= 9 && isDivisible(head * 10 + digit, divisor);
    },
  });
};

// --- explain by the last digit ------------------------------------------------------------

export type ReasonKey = 'last2' | 'last5' | 'last10' | 'first2' | 'first5' | 'lastOdd' | 'lastFive';
export const REASON_KEYS: ReasonKey[] = ['last2', 'last5', 'last10', 'first2', 'first5', 'lastOdd', 'lastFive'];
/** Does the stated reason hold for `n`? A wrong option is only offered when it does NOT hold, so exactly one reason is right. */
export const reasonHolds = (reason: ReasonKey, n: number): boolean => {
  switch (reason) {
    case 'last2':
      return lastDigit(n) % 2 === 0;
    case 'last5':
      return lastDigit(n) === 0 || lastDigit(n) === 5;
    case 'last10':
      return lastDigit(n) === 0;
    case 'first2':
      return firstDigit(n) % 2 === 0;
    case 'first5':
      return firstDigit(n) === 5;
    case 'lastOdd':
      return lastDigit(n) % 2 === 1;
    case 'lastFive':
      return lastDigit(n) === 5;
  }
};

const reasonQuestion = (difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> => {
  const divisor = pick(random, DIVISORS);
  const correct: ReasonKey = `last${divisor}` as ReasonKey;
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const n = numberWith(random, difficulty, divisor, true);
    const wrong = REASON_KEYS.filter((reason) => reason !== correct && !reasonHolds(reason, n));
    if (wrong.length < 3) continue;
    return makeQuestion({
      id: `g3dr-${index}`,
      prompt: `${n}`,
      answer: correct,
      options: shuffled([correct, ...shuffled(wrong, random).slice(0, 3)], random),
      payload: {
        promptKey: `${PREFIX}.reason.prompt`,
        promptParams: { divisor },
        math: String(n),
        visual: { kind: 'none' },
        response: 'choice',
        optionStyle: 'label',
        labelPrefix: `${PREFIX}.reason.option`,
        explainKey: `${PREFIX}.reason.explain`,
      },
    });
  }
  throw new Error('divis: cannot build a reason question');
};

export const DIVIS_BUILDERS: Record<DivisSkillId, G3Builder> = {
  g3DivisYesNo: builderFor(yesNoQuestion),
  g3DivisPick: builderFor(pickQuestion),
  g3DivisDigit: builderFor(digitQuestion),
  g3DivisReason: builderFor(reasonQuestion),
};

export const divisActivities: TrainingActivityDefinition<G3Payload>[] = DIVIS_SKILL_IDS.map((id) => createG3Activity(id, `${PREFIX}.skills.${id}`, DIVIS_BUILDERS[id]));
