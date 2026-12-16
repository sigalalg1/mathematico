import { DIVIDE, TIMES, builderFor, createG5Activity, entryOr, fmt, numericQuestion, pick, randomInt, textQuestion, shuffledOptions, type G5Builder, type RandomSource } from './common';
import type { G5Difficulty, G5Payload } from './types';
import type { TrainingQuestion } from '../../types/training';

/**
 * Book 15 chapter C (pp. 26-45): long division in the column layout by a one-digit and a two-digit divisor, with a
 * remainder that is always smaller than the divisor, and the check by multiplication (quotient x divisor + remainder).
 */

export interface DivSpec {
  dividend: number;
  divisor: number;
  quotient: number;
  remainder: number;
}

const hasInnerZero = (value: number): boolean => /0/.test(String(value).slice(1));

export function generateDivision(digits: 1 | 2, difficulty: G5Difficulty, random: RandomSource): DivSpec {
  for (let attempt = 0; attempt < 600; attempt += 1) {
    let divisor: number;
    let quotient: number;
    let remainder: number;
    if (digits === 1) {
      divisor = randomInt(random, 2, 9);
      if (difficulty === 'basic') {
        quotient = randomInt(random, 20, 199);
        remainder = 0;
      } else if (difficulty === 'intermediate') {
        quotient = randomInt(random, 30, 199);
        remainder = randomInt(random, 1, divisor - 1);
      } else {
        quotient = randomInt(random, 120, 1999);
        remainder = randomInt(random, 0, divisor - 1);
        if (random() < 0.5 && !hasInnerZero(quotient)) continue;
      }
    } else {
      if (difficulty === 'basic') {
        divisor = randomInt(random, 11, 19);
        quotient = randomInt(random, 10, 59);
        remainder = random() < 0.4 ? 0 : randomInt(random, 1, divisor - 1);
      } else if (difficulty === 'intermediate') {
        divisor = randomInt(random, 12, 49);
        quotient = randomInt(random, 20, 199);
        remainder = randomInt(random, 0, divisor - 1);
      } else {
        divisor = pick(random, [randomInt(random, 12, 99), randomInt(random, 4, 9) * 10]);
        quotient = randomInt(random, 30, 399);
        remainder = randomInt(random, 0, divisor - 1);
      }
    }
    const dividend = quotient * divisor + remainder;
    if (dividend > 9999 || dividend < 100) continue;
    return { dividend, divisor, quotient, remainder };
  }
  return { dividend: 417, divisor: 13, quotient: 32, remainder: 1 };
}

export function assertSoundDivision(spec: DivSpec, digits: 1 | 2, difficulty: G5Difficulty): void {
  const { dividend, divisor, quotient, remainder } = spec;
  if (dividend !== quotient * divisor + remainder) throw new Error('division: the check by multiplication fails');
  if (remainder < 0 || remainder >= divisor) throw new Error('division: the remainder must be smaller than the divisor');
  if (digits === 1 && (divisor < 2 || divisor > 9)) throw new Error('division: one-digit divisor');
  if (digits === 2 && (divisor < 11 || divisor > 99)) throw new Error('division: two-digit divisor');
  if (difficulty === 'basic' && digits === 1 && remainder !== 0) throw new Error('division: basic one-digit is exact');
  if (dividend > 9999) throw new Error('division: dividend above 9,999');
}

function divisionBuilder(digits: 1 | 2): G5Builder {
  return builderFor((difficulty, random, index) => {
    const spec = generateDivision(digits, difficulty, random);
    assertSoundDivision(spec, digits, difficulty);
    const { dividend, divisor, quotient, remainder } = spec;
    const askRemainder = remainder > 0 && random() < 0.4;
    const answer = askRemainder ? remainder : quotient;
    const wrong = askRemainder
      ? [remainder + 1, divisor - remainder, Math.max(0, remainder - 1), quotient % 10, divisor, remainder + divisor]
      : [quotient + 1, quotient - 1, quotient * 10, Math.floor(quotient / 10), quotient + 10, remainder ? quotient + remainder : quotient + 2];
    return numericQuestion({
      id: `g5d${digits}-${index}`,
      prompt: `${dividend} ${DIVIDE} ${divisor}`,
      answer,
      wrong,
      range: { min: 0, max: Math.max(answer * 3, 40) },
      random,
      payload: {
        promptKey: askRemainder ? 'grade5N.division.q.remainder' : remainder > 0 ? 'grade5N.division.q.quotientRem' : 'grade5N.division.q.quotient',
        math: `${fmt(dividend)} ${DIVIDE} ${divisor} = ?`,
        visual: { kind: 'divLayout', dividend, divisor },
        response: entryOr(difficulty, 'intermediate'),
        explainKey: remainder > 0 ? 'grade5N.division.x.withRemainder' : 'grade5N.division.x.exact',
        explainParams: { dividend: fmt(dividend), divisor, quotient: fmt(quotient), remainder, product: fmt(quotient * divisor) },
      },
    });
  });
}

export const divOneBuilder = divisionBuilder(1);
export const divTwoBuilder = divisionBuilder(2);

// --- the check by multiplication ------------------------------------------------------------------------------------------------------

export type CheckKind = 'pickCheck' | 'missingQuotient' | 'judge';

export interface CheckSpec extends DivSpec {
  kind: CheckKind;
  /** For `judge`: the result that is shown, and whether it is right. */
  shown: { quotient: number; remainder: number };
  correct: boolean;
}

export function generateCheck(difficulty: G5Difficulty, random: RandomSource): CheckSpec {
  const kind: CheckKind = difficulty === 'basic' ? pick(random, ['pickCheck', 'missingQuotient']) : pick(random, ['pickCheck', 'missingQuotient', 'judge', 'judge']);
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const digits = difficulty === 'basic' ? 1 : pick(random, [1, 2] as const);
    const base = generateDivision(digits, difficulty === 'basic' ? 'intermediate' : difficulty, random);
    if (base.remainder === 0) continue;
    let shown = { quotient: base.quotient, remainder: base.remainder };
    let correct = true;
    if (kind === 'judge' && random() < 0.6) {
      correct = false;
      shown = random() < 0.5 ? { quotient: base.quotient - 1, remainder: base.remainder + base.divisor } : { quotient: base.quotient + 1, remainder: base.remainder };
    }
    return { ...base, kind, shown, correct };
  }
  return { dividend: 417, divisor: 13, quotient: 32, remainder: 1, kind, shown: { quotient: 32, remainder: 1 }, correct: true };
}

export function assertSoundCheck(spec: CheckSpec): void {
  if (spec.dividend !== spec.quotient * spec.divisor + spec.remainder || spec.remainder >= spec.divisor || spec.remainder < 1) throw new Error('check: the base division is wrong');
  const holds = spec.shown.quotient * spec.divisor + spec.shown.remainder === spec.dividend && spec.shown.remainder < spec.divisor;
  if (spec.kind === 'judge' && holds !== spec.correct) throw new Error('check: the shown result does not match its flag');
}

export const checkBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateCheck(difficulty, random);
  assertSoundCheck(spec);
  const { dividend, divisor, quotient, remainder } = spec;
  const common = { explainParams: { dividend: fmt(dividend), divisor, quotient: fmt(quotient), remainder } };
  if (spec.kind === 'pickCheck') {
    const right = `${fmt(quotient)} ${TIMES} ${divisor} + ${remainder}`;
    return textQuestion({
      id: `g5c-${index}`,
      prompt: `${dividend} ${DIVIDE} ${divisor}`,
      answer: right,
      wrong: [`${fmt(quotient)} ${TIMES} ${remainder} + ${divisor}`, `${fmt(quotient)} ${TIMES} ${divisor} − ${remainder}`, `${fmt(quotient)} + ${divisor} + ${remainder}`, `${divisor} ${TIMES} ${remainder} + ${fmt(quotient)}`],
      random,
      payload: { promptKey: 'grade5N.division.q.pickCheck', math: `${fmt(dividend)} ${DIVIDE} ${divisor} = ${fmt(quotient)} (${remainder})`, optionStyle: 'order', explainKey: 'grade5N.division.x.check', ...common },
    });
  }
  if (spec.kind === 'missingQuotient') {
    return numericQuestion({
      id: `g5c-${index}`,
      prompt: `? ${TIMES} ${divisor} + ${remainder} = ${dividend}`,
      answer: quotient,
      wrong: [quotient + 1, quotient - 1, Math.floor(dividend / divisor) + remainder, quotient * 10, dividend - divisor - remainder],
      range: { min: 0, max: dividend },
      random,
      payload: { promptKey: 'grade5N.division.q.missingQuotient', math: `? ${TIMES} ${divisor} + ${remainder} = ${fmt(dividend)}`, response: entryOr(difficulty, 'intermediate'), explainKey: 'grade5N.division.x.check', ...common },
    });
  }
  const shownText = `${fmt(dividend)} ${DIVIDE} ${divisor} = ${fmt(spec.shown.quotient)} (${spec.shown.remainder})`;
  const answer = spec.correct ? 'yes' : 'no';
  const question: TrainingQuestion<G5Payload> = {
    id: `g5c-${index}`,
    prompt: shownText,
    answer,
    options: shuffledOptions(answer, [spec.correct ? 'no' : 'yes'], random),
    payload: {
      promptKey: 'grade5N.division.q.judge',
      math: shownText,
      visual: { kind: 'none' },
      response: 'choice',
      optionStyle: 'yesno',
      explainKey: spec.correct ? 'grade5N.division.x.judgeRight' : spec.shown.remainder >= divisor ? 'grade5N.division.x.judgeBigRemainder' : 'grade5N.division.x.judgeWrong',
      explainParams: { ...common.explainParams, shownQuotient: fmt(spec.shown.quotient), shownRemainder: spec.shown.remainder },
    },
  };
  return question;
});

export const DIVISION_SKILLS = ['g5DivOne', 'g5DivTwo', 'g5DivCheck'] as const;
export const DIVISION_BUILDERS = { g5DivOne: divOneBuilder, g5DivTwo: divTwoBuilder, g5DivCheck: checkBuilder };
export const divisionActivities = DIVISION_SKILLS.map((id) => createG5Activity(id, `grade5N.division.skills.${id}`, DIVISION_BUILDERS[id]));
