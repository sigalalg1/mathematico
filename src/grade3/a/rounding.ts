import { builderFor, createG3Activity, numericQuestion, pick, randomInt, entryOr, type G3Builder, type RandomSource } from './common';
import { rangeOf } from './numbers';
import type { G3Difficulty, G3Payload, Scale } from './types';

/**
 * C03 / C07 - rounding (needs verification: which units Grade 3 rounds to). 1,000 scale: to the nearest ten, then the
 * nearest hundred. 10,000 scale: ten, hundred, then thousand. A number exactly halfway rounds up (the usual rule).
 * The number line shows the two neighbouring multiples and the number between them, from the same data as the answer.
 */

export interface RoundSpec {
  scale: Scale;
  n: number;
  /** 10, 100 or 1000. */
  unit: number;
  lower: number;
  upper: number;
  answer: number;
}

export function roundTo(n: number, unit: number): number {
  return Math.floor((n + unit / 2) / unit) * unit;
}

function unitsFor(scale: Scale, difficulty: G3Difficulty): number[] {
  if (scale === 1000) return difficulty === 'basic' ? [10] : difficulty === 'intermediate' ? [100] : [10, 100];
  return difficulty === 'basic' ? [10] : difficulty === 'intermediate' ? [100] : [10, 100, 1000];
}

export function generateRound(scale: Scale, difficulty: G3Difficulty, random: RandomSource): RoundSpec {
  const { min, max } = rangeOf(scale, difficulty);
  const unit = pick(random, unitsFor(scale, difficulty));
  for (let attempt = 0; attempt < 600; attempt += 1) {
    const n = randomInt(random, min, difficulty === 'hard' ? max : scale - 1);
    if (n % unit === 0) continue;
    const half = n % unit === unit / 2;
    if (difficulty === 'basic' && half) continue;
    if (difficulty === 'hard' && !half && random() < 0.3) continue; // hard: halfway numbers come up more often
    const lower = Math.floor(n / unit) * unit;
    const upper = lower + unit;
    if (upper > scale) continue;
    return { scale, n, unit, lower, upper, answer: roundTo(n, unit) };
  }
  return { scale, n: scale === 1000 ? 347 : 3472, unit: 10, lower: scale === 1000 ? 340 : 3470, upper: scale === 1000 ? 350 : 3480, answer: scale === 1000 ? 350 : 3470 };
}

export function assertSoundRound(spec: RoundSpec, difficulty: G3Difficulty): void {
  const { min, max } = rangeOf(spec.scale, difficulty);
  if (spec.n < min || spec.n > max) throw new Error('round: outside the level range');
  if (spec.n % spec.unit === 0) throw new Error('round: already a multiple of the unit');
  if (spec.lower % spec.unit !== 0 || spec.upper - spec.lower !== spec.unit || spec.n < spec.lower || spec.n > spec.upper) throw new Error('round: bad neighbours');
  if (spec.answer !== (spec.n - spec.lower >= spec.unit / 2 ? spec.upper : spec.lower)) throw new Error('round: wrong rounding');
  if (spec.upper > spec.scale) throw new Error('round: above the top number');
}

export function roundBuilder(scale: Scale): G3Builder {
  return builderFor((difficulty, random, index) => {
    const spec = generateRound(scale, difficulty, random);
    assertSoundRound(spec, difficulty);
    const { n, unit, lower, upper, answer } = spec;
    const other = unit === 10 ? 100 : unit === 100 ? (scale === 1000 ? 10 : 1000) : 100;
    const visual: G3Payload['visual'] = difficulty === 'hard' ? { kind: 'none' } : { kind: 'numberLine', lo: lower, hi: upper, marker: n, label: 'value', ends: true };
    return numericQuestion({
      id: `g3r${scale}-${index}`,
      prompt: `round ${n} ${unit}`,
      answer,
      wrong: [answer === lower ? upper : lower, roundTo(n, other), Math.floor(n / other) * other, Math.floor(n / unit) * unit + (answer === lower ? 0 : -unit), answer + unit, answer - unit, n],
      range: { min: 0, max: scale },
      random,
      payload: {
        promptKey: `grade3A.numbers.prompt.round.${unit}`,
        promptParams: { n },
        visual,
        response: entryOr(difficulty, 'hard'),
        explainKey: n - lower === unit / 2 ? 'grade3A.numbers.explain.roundHalf' : 'grade3A.numbers.explain.round',
        explainParams: { lower, upper },
      },
    });
  });
}

export const ROUND_SKILLS = { 1000: 'g3Round1000', 10000: 'g3Round10000' } as const;
export const roundActivities = ([1000, 10000] as const).map((scale) => createG3Activity(ROUND_SKILLS[scale], `grade3A.numbers${scale}.skills.${ROUND_SKILLS[scale]}`, roundBuilder(scale)));
