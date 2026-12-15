import { evaluate, parseExpr, valueEquals } from '../../signedNumbers/exprTree';
import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import { randomInt, type RandomSource } from '../../utils/random';
import { DIVIDE, TIMES, builderFor, createG3Activity, makeQuestion, numberOptions, parseQuotientRemainder, parseWholeNumber, pick, pickTextDistractors, quotientText, shuffled, type G3Builder } from './common';
import type { G3Difficulty, G3Payload } from './types';

/**
 * C06 - division with remainder: the meaning (full groups and what is left),
 * the quotient and remainder, the check by multiplication, word contexts.
 *
 * Grade 3 module of its own: the Grade 4 `divisionWithRemainder` topic stays
 * hidden and untouched. Ranges (product choice, needs verification): divisor
 * 2-10, quotient up to 10, dividend up to 100; the remainder is always smaller
 * than the divisor; no decimals and no fractions.
 */

export type RemainderSkillId = 'g3RemMeaning' | 'g3RemDivide' | 'g3RemCheck' | 'g3RemStory';
export const REMAINDER_SKILL_IDS: RemainderSkillId[] = ['g3RemMeaning', 'g3RemDivide', 'g3RemCheck', 'g3RemStory'];

const PREFIX = 'grade3b.rem';

export const REM_MAX_DIVIDEND = 100;

export interface RemSpec {
  dividend: number;
  divisor: number;
  quotient: number;
  remainder: number;
}

/**
 * A division with remainder. Basic: divisor 2-5, quotient 1-5, always a real
 * remainder. Intermediate: divisor 2-9, quotient 2-9, sometimes no remainder.
 * Hard: divisor 2-10, quotient 2-10 (dividend at most 100), sometimes none.
 */
export function generateRem(difficulty: G3Difficulty, random: RandomSource): RemSpec {
  const divisor = randomInt(random, 2, difficulty === 'basic' ? 5 : difficulty === 'intermediate' ? 9 : 10);
  const quotient = randomInt(random, difficulty === 'basic' ? 1 : 2, difficulty === 'basic' ? 5 : difficulty === 'intermediate' ? 9 : 10);
  const allowZero = difficulty !== 'basic' && randomInt(random, 0, 4) === 0;
  let remainder = allowZero ? 0 : randomInt(random, 1, divisor - 1);
  if (divisor * quotient + remainder > REM_MAX_DIVIDEND) remainder = 0;
  return { dividend: divisor * quotient + remainder, divisor, quotient, remainder };
}

/** The pictures only get drawn while they stay readable. */
const MAX_PICTURE = 50;
const pictureOf = (spec: RemSpec): G3Payload['visual'] => (spec.dividend <= MAX_PICTURE ? { kind: 'remainder', total: spec.dividend, per: spec.divisor } : { kind: 'none' });

// --- meaning: full groups, what is left ----------------------------------------------------

const meaningQuestion = (difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> => {
  // The picture always exists here: keep the dividend small.
  const spec = (() => {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const candidate = generateRem(difficulty, random);
      if (candidate.dividend <= MAX_PICTURE && (difficulty !== 'basic' || candidate.remainder > 0)) return candidate;
    }
    return { dividend: 17, divisor: 5, quotient: 3, remainder: 2 };
  })();
  const askLeft = randomInt(random, 0, 1) === 1;
  const answer = askLeft ? spec.remainder : spec.quotient;
  const candidates = askLeft ? [spec.quotient, spec.divisor, spec.remainder + 1, spec.divisor - spec.remainder] : [spec.remainder, spec.divisor, spec.quotient + 1, spec.quotient - 1, spec.dividend];
  return makeQuestion({
    id: `g3rm-${index}`,
    prompt: `${spec.dividend} ${DIVIDE} ${spec.divisor}`,
    answer: String(answer),
    options: numberOptions(answer, candidates, random, { min: 0, max: REM_MAX_DIVIDEND }),
    payload: {
      promptKey: `${PREFIX}.meaning.${askLeft ? 'left' : 'groups'}`,
      promptParams: { per: spec.divisor },
      visual: { kind: 'remainder', total: spec.dividend, per: spec.divisor },
      response: difficulty === 'hard' ? 'entry' : 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.meaning.explain`,
      explainParams: { per: spec.divisor },
    },
    grade: (value) => parseWholeNumber(value) === answer,
  });
};

// --- quotient and remainder ---------------------------------------------------------------

export function isQuotientRemainder(spec: RemSpec, value: string): boolean {
  const parsed = parseQuotientRemainder(value);
  return parsed !== null && parsed.quotient === spec.quotient && parsed.remainder === spec.remainder;
}

const divideQuestion = (difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> => {
  const spec = generateRem(difficulty, random);
  const { dividend, divisor, quotient, remainder } = spec;
  const answer = quotientText(quotient, remainder);
  const slips = [
    quotientText(remainder, quotient),
    quotientText(quotient + 1, remainder),
    quotientText(quotient - 1, remainder),
    quotientText(quotient, remainder + 1),
    quotientText(quotient, divisor),
    quotientText(quotient + 1, Math.max(0, divisor - remainder)),
    quotientText(quotient, remainder === 0 ? 1 : 0),
    quotientText(quotient + 2, remainder),
    quotientText(quotient, remainder + 2),
  ];
  const wrong = pickTextDistractors(answer, slips, (value) => isQuotientRemainder(spec, value));
  return makeQuestion({
    id: `g3rd-${index}`,
    prompt: `${dividend} ${DIVIDE} ${divisor}`,
    answer,
    options: shuffled([answer, ...wrong], random),
    payload: {
      promptKey: `${PREFIX}.divide.${difficulty === 'hard' ? 'typed' : 'prompt'}`,
      math: `${dividend} ${DIVIDE} ${divisor} = ?`,
      visual: difficulty === 'basic' ? pictureOf(spec) : { kind: 'none' },
      response: difficulty === 'hard' ? 'pair' : 'choice',
      optionStyle: 'text',
      explainKey: remainder === 0 ? `${PREFIX}.divide.explainExact` : `${PREFIX}.divide.explain`,
      explainParams: { divisor },
    },
    grade: (value) => isQuotientRemainder(spec, value),
  });
};

// --- the check by multiplication ------------------------------------------------------------

/** `d x q + r = n`, the check of a division with remainder. */
export const checkEquation = (spec: RemSpec): string => `${spec.divisor} ${TIMES} ${spec.quotient} + ${spec.remainder} = ${spec.dividend}`;

const checkChoiceQuestion = (difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> => {
  // A real remainder: with remainder 0 the options "d x q = n" would be true too.
  let spec = generateRem(difficulty === 'basic' ? 'basic' : 'intermediate', random);
  while (spec.remainder === 0) spec = generateRem('intermediate', random);
  const { dividend, divisor, quotient, remainder } = spec;
  const answer = checkEquation(spec);
  const slips = [
    `${divisor} ${TIMES} ${remainder} + ${quotient} = ${dividend}`,
    `${quotient} ${TIMES} ${remainder} + ${divisor} = ${dividend}`,
    `${divisor} ${TIMES} ${quotient} = ${dividend}`,
    `${divisor} + ${quotient} + ${remainder} = ${dividend}`,
    `${divisor} ${TIMES} ${quotient + 1} + ${remainder} = ${dividend}`,
    `${divisor} ${TIMES} ${quotient} − ${remainder} = ${dividend}`,
    `${divisor} ${TIMES} ${quotient} + ${remainder + 1} = ${dividend}`,
  ];
  // A wrong option must really be a false statement about these numbers (never another valid check).
  const wrong = pickTextDistractors(answer, slips, (value) => value === answer || statementIsTrue(value));
  return makeQuestion({
    id: `g3rc-${index}`,
    prompt: `${dividend} ${DIVIDE} ${divisor} = ${quotientText(quotient, remainder)}`,
    answer,
    options: shuffled([answer, ...wrong], random),
    payload: {
      promptKey: `${PREFIX}.check.prompt`,
      math: `${dividend} ${DIVIDE} ${divisor} = ${quotientText(quotient, remainder)}`,
      visual: { kind: 'none' },
      response: 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.check.explain`,
    },
    grade: (value) => isTrueCheck(spec, value),
  });
};

/** Does `x op y ... = z` hold as arithmetic? (Used so that a wrong option can never be a true statement.) */
export function statementIsTrue(text: string): boolean {
  const [left, right, ...more] = text.split('=');
  if (right === undefined || more.length > 0) return false;
  const a = parseExpr(left);
  const b = parseExpr(right);
  return a.ok && b.ok && valueEquals(evaluate(a.node), evaluate(b.node));
}

/** True only for the check equation itself (the same numbers in the same roles, spaces ignored). */
export function isTrueCheck(spec: RemSpec, value: string): boolean {
  return value.replace(/\s+/g, ' ').trim() === checkEquation(spec);
}

type CheckBlank = 'quotient' | 'remainder' | 'dividend';

const checkTypedQuestion = (random: RandomSource, index: number): TrainingQuestion<G3Payload> => {
  const spec = generateRem('hard', random);
  const { dividend, divisor, quotient, remainder } = spec;
  const blank = pick<CheckBlank>(random, ['quotient', 'remainder', 'dividend']);
  const answer = blank === 'quotient' ? quotient : blank === 'remainder' ? remainder : dividend;
  const math = `${divisor} ${TIMES} ${blank === 'quotient' ? '?' : quotient} + ${blank === 'remainder' ? '?' : remainder} = ${blank === 'dividend' ? '?' : dividend}`;
  return makeQuestion({
    id: `g3rc-${index}`,
    prompt: math,
    answer: String(answer),
    options: numberOptions(answer, [answer + 1, answer - 1, divisor, quotient + remainder], random, { min: 0, max: REM_MAX_DIVIDEND }),
    payload: {
      promptKey: `${PREFIX}.check.fill`,
      math,
      visual: { kind: 'none' },
      response: 'entry',
      optionStyle: 'text',
      explainKey: `${PREFIX}.check.explainFill.${blank}`,
    },
    grade: (value) => parseWholeNumber(value) === answer,
  });
};

const checkQuestion = (difficulty: G3Difficulty, random: RandomSource, index: number) =>
  difficulty === 'hard' ? checkTypedQuestion(random, index) : checkChoiceQuestion(difficulty, random, index);

// --- word contexts ----------------------------------------------------------------------------

export const STORY_ITEMS = ['apple', 'star', 'ball', 'cookie', 'sticker', 'flower'] as const;
export type StoryKind = 'groups' | 'left' | 'need';

const storyQuestion = (difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> => {
  // "How many are needed" (round up) is the hardest reading; it needs a real remainder.
  const wantsNeed = difficulty === 'hard' && randomInt(random, 0, 2) === 0;
  let spec = generateRem(difficulty, random);
  while (wantsNeed && spec.remainder === 0) spec = generateRem(difficulty, random);
  const kind: StoryKind = wantsNeed ? 'need' : randomInt(random, 0, 1) === 0 ? 'groups' : 'left';
  const answer = kind === 'need' ? spec.quotient + 1 : kind === 'groups' ? spec.quotient : spec.remainder;
  const candidates = kind === 'need' ? [spec.quotient, spec.remainder, spec.quotient + 2, spec.dividend] : [kind === 'groups' ? spec.remainder : spec.quotient, spec.divisor, answer + 1, answer - 1, spec.quotient + 1];
  const item = pick(random, STORY_ITEMS);
  return makeQuestion({
    id: `g3rs-${index}`,
    prompt: `${spec.dividend} ${DIVIDE} ${spec.divisor}`,
    answer: String(answer),
    options: numberOptions(answer, candidates, random, { min: 0, max: REM_MAX_DIVIDEND }),
    payload: {
      promptKey: `${PREFIX}.story.${kind}`,
      promptParams: { total: spec.dividend, per: spec.divisor, item: `i18n:grade2b.items.${item}` },
      visual: difficulty === 'basic' ? pictureOf(spec) : { kind: 'none' },
      response: difficulty === 'hard' ? 'entry' : 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.story.explain.${kind}`,
      explainParams: { per: spec.divisor },
    },
    grade: (value) => parseWholeNumber(value) === answer,
  });
};

export const REMAINDER_BUILDERS: Record<RemainderSkillId, G3Builder> = {
  g3RemMeaning: builderFor(meaningQuestion),
  g3RemDivide: builderFor(divideQuestion),
  g3RemCheck: builderFor(checkQuestion),
  g3RemStory: builderFor(storyQuestion),
};

export const remainderActivities: TrainingActivityDefinition<G3Payload>[] = REMAINDER_SKILL_IDS.map((id) => createG3Activity(id, `${PREFIX}.skills.${id}`, REMAINDER_BUILDERS[id]));
