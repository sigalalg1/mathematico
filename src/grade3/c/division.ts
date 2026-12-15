import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import { type RandomSource } from '../../utils/random';
import { builderFor, createG3Activity, DIVIDE, entryOptions, makeQuestion, parseWholeNumber, pick, pickDistractors, sameBoxes, shuffledOptions } from './common';
import type { G3Difficulty, G3Payload, LongDivStep, StepRow } from './types';

/**
 * C11 - division by a single digit: partial quotients (split the dividend
 * into easy multiples), the long-division layout filled in step by step, the
 * whole quotient typed, and sharing stories.
 *
 * SCOPE NEEDS VERIFICATION. Product choices: every division here is exact (no
 * remainder: the remainder is a separate unit, see docs/grade-3-progress-c.md),
 * dividends stay below 1,000 and divisors are 2-9.
 */

export type DivSkillId = 'g3DivPartial' | 'g3DivLong' | 'g3DivQuotient' | 'g3DivStory';
export const DIV_SKILL_IDS: DivSkillId[] = ['g3DivPartial', 'g3DivLong', 'g3DivQuotient', 'g3DivStory'];

const PREFIX = 'grade3Division';

export interface DivSpec {
  divisor: number;
  quotient: number;
  dividend: number;
}

const spec = (divisor: number, quotient: number): DivSpec => ({ divisor, quotient, dividend: divisor * quotient });

/** The long-division steps of `dividend / divisor`, as written on paper (one step per quotient digit). */
export function longDivision(dividend: number, divisor: number): LongDivStep[] {
  const digits = String(dividend).split('').map(Number);
  const steps: LongDivStep[] = [];
  let current = 0;
  let started = false;
  digits.forEach((digit, col) => {
    current = current * 10 + digit;
    if (!started && current < divisor && col < digits.length - 1) return;
    started = true;
    const quotientDigit = Math.floor(current / divisor);
    const product = quotientDigit * divisor;
    steps.push({ endCol: col, quotientDigit, product, remainder: current - product });
    current -= product;
  });
  return steps;
}

/** Every `d` x `q` whose quotient and dividend sit in the given ranges, as a flat list to pick from. */
function candidates(divisors: number[], quotient: { min: number; max: number }, dividend: { min: number; max: number }, accept: (s: DivSpec) => boolean = () => true): DivSpec[] {
  const found: DivSpec[] = [];
  for (const d of divisors) {
    for (let q = quotient.min; q <= quotient.max; q += 1) {
      const s = spec(d, q);
      if (s.dividend >= dividend.min && s.dividend <= dividend.max && accept(s)) found.push(s);
    }
  }
  return found;
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const noZeroOnes = (s: DivSpec) => s.quotient % 10 !== 0;

const POOLS = new Map<string, DivSpec[]>();
function pool(name: string, build: () => DivSpec[]): DivSpec[] {
  const cached = POOLS.get(name);
  if (cached) return cached;
  const made = build();
  POOLS.set(name, made);
  return made;
}

/** Two-digit quotient with a non-zero ones digit: partial quotients and the long-division layout. */
export function twoDigitSpec(difficulty: G3Difficulty, random: RandomSource, layout: boolean): DivSpec {
  if (difficulty === 'basic') {
    // Each digit of the dividend is one product (no carrying): 84 / 4.
    return pick(random, pool(layout ? 'basicLayout' : 'basicPartial', () => candidates(range(2, 5), { min: 11, max: 49 }, { min: 10, max: 99 }, (s) => noZeroOnes(s) && (!layout || (Math.floor(s.quotient / 10) * s.divisor <= 9 && (s.quotient % 10) * s.divisor <= 9)))));
  }
  if (difficulty === 'intermediate') return pick(random, pool('inter', () => candidates(range(2, 9), { min: 11, max: 49 }, { min: 10, max: 99 }, noZeroOnes)));
  return pick(random, pool('hard', () => candidates(range(2, 9), { min: 12, max: 99 }, { min: 100, max: 999 }, noZeroOnes)));
}

// --- partial quotients ----------------------------------------------------

export function partialSplit(s: DivSpec): [number, number] {
  const tens = Math.floor(s.quotient / 10) * 10;
  return [s.divisor * tens, s.divisor * (s.quotient - tens)];
}

function partialQuestion(difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> {
  const s = twoDigitSpec(difficulty, random, false);
  const [d1, d2] = partialSplit(s);
  const answers = [d1 / s.divisor, d2 / s.divisor, s.quotient];
  const rows: StepRow[] = [
    { cells: [{ k: 'text', v: `${d1} ${DIVIDE} ${s.divisor} =` }, { k: 'input', label: `${PREFIX}.field.firstPart` }] },
    { cells: [{ k: 'text', v: `${d2} ${DIVIDE} ${s.divisor} =` }, { k: 'input', label: `${PREFIX}.field.secondPart` }] },
    { cells: [{ k: 'text', v: `${s.dividend} ${DIVIDE} ${s.divisor} =` }, { k: 'input', label: `${PREFIX}.field.total` }] },
  ];
  return makeQuestion({
    id: `g3dpart-${index}`,
    prompt: `${s.dividend} ${DIVIDE} ${s.divisor}`,
    answer: answers.join(','),
    options: entryOptions(answers.join(',')),
    payload: {
      promptKey: `${PREFIX}.partial.prompt`,
      math: `${s.dividend} ${DIVIDE} ${s.divisor} = ${d1} ${DIVIDE} ${s.divisor} + ${d2} ${DIVIDE} ${s.divisor}`,
      visual: { kind: 'bar', total: s.dividend, parts: [d1, d2] },
      response: 'steps',
      optionStyle: 'text',
      rows,
      answers,
      explainKey: `${PREFIX}.explain.partial`,
    },
    grade: (value) => sameBoxes(value, answers),
  });
}

// --- long division layout --------------------------------------------------

/** Boxes of the long-division layout in reading order: quotient digit, product, difference for every step. */
export function layoutAnswers(steps: LongDivStep[]): number[] {
  return steps.flatMap((step) => [step.quotientDigit, step.product, step.remainder]);
}

function longQuestion(difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> {
  const s = twoDigitSpec(difficulty, random, true);
  const steps = longDivision(s.dividend, s.divisor);
  const answers = layoutAnswers(steps);
  return makeQuestion({
    id: `g3dlong-${index}`,
    prompt: `${s.dividend} ${DIVIDE} ${s.divisor}`,
    answer: answers.join(','),
    options: entryOptions(answers.join(',')),
    payload: {
      promptKey: `${PREFIX}.long.prompt`,
      math: `${s.dividend} ${DIVIDE} ${s.divisor}`,
      visual: { kind: 'longdiv', divisor: s.divisor, dividend: s.dividend, steps, mode: 'input' },
      response: 'steps',
      optionStyle: 'text',
      answers,
      explainKey: `${PREFIX}.explain.long`,
    },
    grade: (value) => sameBoxes(value, answers),
  });
}

// --- the whole quotient ----------------------------------------------------

export function quotientSpec(difficulty: G3Difficulty, random: RandomSource): DivSpec {
  if (difficulty === 'basic') return pick(random, pool('quoBasic', () => candidates(range(2, 5), { min: 10, max: 49 }, { min: 10, max: 99 })));
  if (difficulty === 'intermediate') return pick(random, pool('quoInter', () => candidates(range(2, 9), { min: 10, max: 49 }, { min: 10, max: 99 })));
  // Three-digit quotients and dividends, a zero in the quotient about half the time.
  const withZero = random() < 0.5;
  return pick(random, pool(withZero ? 'quoHardZero' : 'quoHard', () => candidates(range(2, 9), { min: 100, max: 499 }, { min: 100, max: 999 }, (s) => (String(s.quotient).includes('0') === withZero))));
}

function quotientQuestion(difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> {
  const s = quotientSpec(difficulty, random);
  const steps = longDivision(s.dividend, s.divisor);
  return makeQuestion({
    id: `g3dquo-${index}`,
    prompt: `${s.dividend} ${DIVIDE} ${s.divisor}`,
    answer: String(s.quotient),
    options: entryOptions(String(s.quotient)),
    payload: {
      promptKey: `${PREFIX}.quotient.prompt`,
      math: `${s.dividend} ${DIVIDE} ${s.divisor} = ?`,
      visual: { kind: 'longdiv', divisor: s.divisor, dividend: s.dividend, steps, mode: 'frame' },
      response: 'entry',
      optionStyle: 'text',
      explainKey: `${PREFIX}.explain.quotient`,
    },
    grade: (value) => parseWholeNumber(value) === s.quotient,
  });
}

// --- stories ---------------------------------------------------------------

export const STORY_ITEMS = ['sticker', 'marble', 'page', 'coin', 'cookie'] as const;

function storyQuestion(difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> {
  const s = difficulty === 'hard' ? pick(random, pool('storyHard', () => candidates(range(2, 9), { min: 12, max: 99 }, { min: 100, max: 999 }))) : difficulty === 'intermediate' ? pick(random, pool('storyInter', () => candidates(range(2, 9), { min: 5, max: 49 }, { min: 10, max: 99 }))) : pick(random, pool('storyBasic', () => candidates(range(2, 5), { min: 3, max: 19 }, { min: 10, max: 99 })));
  const item = pick(random, STORY_ITEMS);
  const sharing = random() < 0.5;
  const choose = difficulty === 'basic';
  const answer = s.quotient;
  const wrong = choose ? pickDistractors(answer, [answer + 1, answer - 1, answer + 10, answer - 10, s.dividend - s.divisor, answer + s.divisor], { min: 1, max: 999 }) : [];
  return makeQuestion({
    id: `g3dstory-${index}`,
    prompt: `${s.dividend} ${DIVIDE} ${s.divisor}`,
    answer: String(answer),
    options: choose ? shuffledOptions(String(answer), wrong.map(String), random) : entryOptions(String(answer)),
    payload: {
      promptKey: `${PREFIX}.story.${sharing ? 'share' : 'group'}`,
      promptParams: { total: s.dividend, n: s.divisor, item: `i18n:${PREFIX}.items.${item}` },
      visual: { kind: 'none' },
      response: choose ? 'choice' : 'entry',
      optionStyle: 'text',
      explainKey: `${PREFIX}.explain.story`,
    },
    grade: (value) => parseWholeNumber(value) === answer,
  });
}

export const DIV_BUILDERS = {
  g3DivPartial: builderFor(partialQuestion),
  g3DivLong: builderFor(longQuestion),
  g3DivQuotient: builderFor(quotientQuestion),
  g3DivStory: builderFor(storyQuestion),
} as const;

export const divisionActivities: TrainingActivityDefinition<G3Payload>[] = DIV_SKILL_IDS.map((id) => createG3Activity(id, `${PREFIX}.skills.${id}`, DIV_BUILDERS[id]));
