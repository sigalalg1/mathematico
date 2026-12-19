import type { TrainingQuestion } from '../../types/training';
import type { G5Payload } from '../../grade5/decimals/types';
import { builderFor, createG6Activity, decimalAnswer, entryFrom, isTypable, makeChoice, parseDecimal, pick, randomInt, shuffledOptions, showUnits, UNITS, type G6Builder, type G6Difficulty, type RandomSource } from './common';

/**
 * Topic `grade6Density`: between any two different decimal numbers there is another one. Writing a number between two numbers,
 * counting the numbers of a given kind between two numbers, and the number exactly in the middle. All in exact thousandths.
 */

export const NS = 'grade6LineDensity.density';

/** A decimal with `places` places (thousandths) between two bounds, last digit not zero unless it is a whole number. */
function draw(random: RandomSource, places: number, wholeLo: number, wholeHi: number): number {
  const whole = randomInt(random, wholeLo, wholeHi) * UNITS;
  if (places === 0) return whole;
  const step = 10 ** (3 - places);
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const tail = randomInt(random, 0, 10 ** places - 1) * step;
    if (tail === 0 || tail % (step * 10) !== 0 || places === 1) return whole + tail;
  }
  return whole + step;
}

/* ---------------------------------------------------------------- a number between two numbers */

export interface BetweenSpec {
  lo: number;
  hi: number;
}

export function generateBetween(difficulty: G6Difficulty, random: RandomSource): BetweenSpec {
  if (difficulty === 'basic') {
    const lo = draw(random, 1, 0, 30);
    return { lo, hi: lo + 100 };
  }
  if (difficulty === 'intermediate') {
    const lo = draw(random, randomInt(random, 1, 2), 0, 40);
    return { lo, hi: lo + pick(random, [10, 100]) };
  }
  const lo = draw(random, 2, 0, 40);
  return { lo, hi: lo + 10 };
}

export function assertSoundBetween(spec: BetweenSpec): void {
  if (!Number.isInteger(spec.lo) || !Number.isInteger(spec.hi) || spec.lo < 0 || spec.hi <= spec.lo) throw new Error('between: lo < hi in thousandths');
  if (spec.hi - spec.lo < 10) throw new Error('between: room for a number with three places');
}

/** True when `typed` is a number strictly between the two bounds. */
export const isBetween = (typed: number | null, spec: BetweenSpec): boolean => typed !== null && typed > spec.lo && typed < spec.hi;

/** The midpoint, shown as the example answer (the bounds are far enough apart for it to have at most three places). */
export const midOf = (spec: BetweenSpec): number => (spec.lo + spec.hi) / 2;

export const betweenBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateBetween(difficulty, random);
  assertSoundBetween(spec);
  const { lo, hi } = spec;
  const id = `g6dnb-${index}`;
  const prompt = `between ${showUnits(lo)} ${showUnits(hi)}`;
  const payload = { promptKey: `${NS}.prompt.between`, math: `${showUnits(lo)} < ? < ${showUnits(hi)}`, visual: { kind: 'none' as const }, explainKey: `${NS}.explain.between` };
  if (difficulty === 'basic') {
    // one number inside, three outside: the two ends and a number beyond an end are all different from it
    const inside = lo + 10 * randomInt(random, 1, 9);
    const answer = showUnits(inside);
    const options: string[] = [];
    for (const value of [lo, hi, hi + 10 * randomInt(random, 1, 4), lo - 10 * randomInt(random, 1, 4), hi + 100]) {
      const shown = value >= 0 ? showUnits(value) : '';
      if (shown && shown !== answer && !options.includes(shown) && options.length < 3) options.push(shown);
    }
    return makeChoice({ id, prompt, answer, options: shuffledOptions(answer, options, random), payload });
  }
  const answer = showUnits(midOf(spec));
  const question: TrainingQuestion<G5Payload> = {
    id,
    prompt,
    answer,
    options: [answer],
    payload: { ...payload, response: entryFrom(difficulty, 'intermediate'), optionStyle: 'text' },
    grade: (value) => isBetween(parseDecimal(value), spec),
  };
  return question;
});

/* ---------------------------------------------------------------- how many numbers of a kind are between two numbers */

export type CountUnit = 'tenths' | 'hundredths' | 'thousandths';

export interface CountSpec {
  unit: CountUnit;
  lo: number;
  hi: number;
}

const UNIT_SIZE: Record<CountUnit, number> = { tenths: 100, hundredths: 10, thousandths: 1 };

/** How many numbers of this unit are strictly between lo and hi. */
export const countBetween = (spec: CountSpec): number => (spec.hi - spec.lo) / UNIT_SIZE[spec.unit] - 1;

export function generateCount(difficulty: G6Difficulty, random: RandomSource): CountSpec {
  if (difficulty === 'basic') {
    const lo = randomInt(random, 0, 20) * UNITS;
    return { unit: 'tenths', lo, hi: lo + randomInt(random, 1, 3) * UNITS };
  }
  if (difficulty === 'intermediate') {
    const lo = draw(random, 1, 0, 20);
    return { unit: 'hundredths', lo, hi: lo + randomInt(random, 1, 5) * 100 };
  }
  const lo = draw(random, 2, 0, 20);
  return { unit: 'thousandths', lo, hi: lo + randomInt(random, 1, 5) * 10 };
}

export function assertSoundCount(spec: CountSpec): void {
  const size = UNIT_SIZE[spec.unit];
  if (spec.lo % (size * 10) !== 0 || spec.hi % (size * 10) !== 0) throw new Error('count: the ends are numbers of the previous place');
  if (spec.hi <= spec.lo || countBetween(spec) < 9) throw new Error('count: at least nine numbers between');
}

export const countBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateCount(difficulty, random);
  assertSoundCount(spec);
  const answer = countBetween(spec) * UNITS;
  const { unit, lo, hi } = spec;
  const gap = (hi - lo) / UNIT_SIZE[unit];
  return decimalAnswer({
    id: `g6dnc-${index}`,
    prompt: `count ${unit} ${showUnits(lo)} ${showUnits(hi)}`,
    units: answer,
    slips: [gap * UNITS, (gap + 1) * UNITS, (gap - 2) * UNITS, gap * 10 * UNITS, (countBetween(spec) + 2) * UNITS],
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: {
      promptKey: `${NS}.prompt.count.${unit}`,
      promptParams: { lo: showUnits(lo), hi: showUnits(hi) },
      visual: { kind: 'none' },
      explainKey: `${NS}.explain.count.${unit}`,
      explainParams: { lo: showUnits(lo), hi: showUnits(hi), gap },
    },
  });
});

/* ---------------------------------------------------------------- the number exactly in the middle */

export interface MidSpec {
  lo: number;
  hi: number;
}

export function generateMid(difficulty: G6Difficulty, random: RandomSource): MidSpec {
  if (difficulty === 'basic') {
    const lo = randomInt(random, 0, 30) * UNITS;
    return { lo, hi: lo + randomInt(random, 1, 9) * UNITS };
  }
  if (difficulty === 'intermediate') {
    const lo = draw(random, 1, 0, 30);
    return { lo, hi: lo + randomInt(random, 1, 40) * 100 };
  }
  const lo = draw(random, 2, 0, 30);
  return { lo, hi: lo + randomInt(random, 1, 60) * 10 };
}

export function assertSoundMid(spec: MidSpec): void {
  if (!Number.isInteger(spec.lo) || spec.hi <= spec.lo || (spec.lo + spec.hi) % 2 !== 0 || !isTypable((spec.lo + spec.hi) / 2)) throw new Error('mid: an exact middle in thousandths');
}

export const midBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateMid(difficulty, random);
  assertSoundMid(spec);
  const { lo, hi } = spec;
  const answer = (lo + hi) / 2;
  const diff = hi - lo;
  return decimalAnswer({
    id: `g6dnm-${index}`,
    prompt: `mid ${showUnits(lo)} ${showUnits(hi)}`,
    units: answer,
    slips: [diff / 2, answer + 100, answer - 100, answer + 10, answer - 10, hi - 100],
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: {
      promptKey: `${NS}.prompt.mid`,
      promptParams: { lo: showUnits(lo), hi: showUnits(hi) },
      visual: { kind: 'none' },
      explainKey: `${NS}.explain.mid`,
      explainParams: { lo: showUnits(lo), hi: showUnits(hi) },
    },
  });
});

/* ---------------------------------------------------------------- activities */

export const DENSITY_SKILLS = {
  between: 'g6DnBetween',
  count: 'g6DnCount',
  mid: 'g6DnMid',
} as const;

export const densityActivities = [
  createG6Activity(DENSITY_SKILLS.between, `${NS}.skills.${DENSITY_SKILLS.between}`, betweenBuilder),
  createG6Activity(DENSITY_SKILLS.count, `${NS}.skills.${DENSITY_SKILLS.count}`, countBuilder),
  createG6Activity(DENSITY_SKILLS.mid, `${NS}.skills.${DENSITY_SKILLS.mid}`, midBuilder),
];
