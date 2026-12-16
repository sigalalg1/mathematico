import { builderFor, createG5Activity, decimalQuestion, entryFrom, randomInt, type G5Builder, type RandomSource } from './common';
import { fmtUnits, roundUnits, UNITS } from './dec';
import type { G5Difficulty, G5Visual } from './types';

/**
 * Book 15 B (printed pp. 70-76): rounding a decimal to a whole number and to tenths, with the number line (the
 * number sits between two neighbours and goes to the nearer one). A number exactly halfway goes up (needs
 * verification: the book's wording is "the nearest"; halves are the usual rule). basic: line, no halves.
 */

export type RoundTo = 'whole' | 'tenth';

export interface RoundSpec {
  to: RoundTo;
  /** The rounding unit in thousandths. */
  unit: number;
  n: number;
  places: number;
  lower: number;
  upper: number;
  answer: number;
}

export function generateRound(to: RoundTo, difficulty: G5Difficulty, random: RandomSource): RoundSpec {
  const unit = to === 'whole' ? UNITS : 100;
  const places = to === 'whole' ? (difficulty === 'basic' ? 1 : difficulty === 'intermediate' ? 2 : 3) : difficulty === 'hard' ? 3 : 2;
  const step = 10 ** (3 - places);
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const wholePart = randomInt(random, 0, difficulty === 'hard' ? 99 : difficulty === 'intermediate' ? 29 : 19);
    const raw = randomInt(random, 1, 10 ** places - 1);
    const n = wholePart * UNITS + raw * step;
    if (n % unit === 0) continue;
    const half = n % unit === unit / 2;
    if (difficulty === 'basic' && half) continue;
    if (difficulty === 'hard' && !half && random() < 0.25) continue;
    const lower = Math.floor(n / unit) * unit;
    return { to, unit, n, places, lower, upper: lower + unit, answer: roundUnits(n, unit) };
  }
  throw new Error('round: no number found');
}

export function roundBuilder(to: RoundTo): G5Builder {
  return builderFor((difficulty, random, index) => {
    const spec = generateRound(to, difficulty, random);
    const { n, unit, lower, upper, answer, places } = spec;
    const answerPlaces = to === 'whole' ? 0 : 1;
    const linePlaces = to === 'whole' ? 1 : 2;
    const visual: G5Visual = difficulty === 'hard' ? { kind: 'none' } : { kind: 'line', lo: lower, hi: upper, places: linePlaces, markers: [{ value: n, label: fmtUnits(n, places) }], showEnds: true, showMid: true };
    const other = to === 'whole' ? roundUnits(n, 100) : roundUnits(n, UNITS);
    return decimalQuestion({
      id: `g5round${to}-${index}`,
      prompt: `round ${fmtUnits(n, places)}`,
      answer,
      places: answerPlaces,
      wrong: [answer === lower ? upper : lower, other, n, answer + unit, answer - unit].filter((value) => value >= 0),
      step: unit,
      random,
      payload: {
        promptKey: `grade5Dec.round.prompt.${to}`,
        math: `${fmtUnits(n, places)} ≈ ?`,
        visual,
        response: entryFrom(difficulty, 'hard'),
        explainKey: n - lower === unit / 2 ? 'grade5Dec.round.explain.half' : `grade5Dec.round.explain.${to}`,
        explainParams: { lower: fmtUnits(lower, answerPlaces), upper: fmtUnits(upper, answerPlaces) },
      },
    });
  });
}

export const ROUND_WHOLE_SKILL = 'g5RoundWhole';
export const ROUND_TENTH_SKILL = 'g5RoundTenth';
export const roundWholeActivity = createG5Activity(ROUND_WHOLE_SKILL, `grade5Dec.convert.skills.${ROUND_WHOLE_SKILL}`, roundBuilder('whole'));
export const roundTenthActivity = createG5Activity(ROUND_TENTH_SKILL, `grade5Dec.convert.skills.${ROUND_TENTH_SKILL}`, roundBuilder('tenth'));
