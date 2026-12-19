import { builderFor, createG6Activity, decimalAnswer, fractionText, gcd, NS as ROOT, optionsFor, parseDecimal, pick, randomInt, showUnits, textQuestion, UNITS, type G6Builder, type G6Difficulty, type RandomSource } from './common';

/**
 * Topic `grade6FractionToDecimal`: a fraction as a decimal number. A fraction is a division of its numerator by its
 * denominator, so a fraction whose denominator divides 1,000 has an exact decimal. Division results, mixed numbers and
 * improper fractions, matching a decimal with its fraction, comparing a fraction with a decimal, and short stories. Every
 * number is a whole number of thousandths; the denominators are always divisors of 1,000, so every answer is exact.
 */

const NS = `${ROOT}.toDecimal`;

/** The value of n/d in thousandths, or null when it is not a whole number of thousandths. */
export function unitsOf(n: number, d: number): number | null {
  const scaled = n * UNITS;
  return scaled % d === 0 ? scaled / d : null;
}

const BASIC_D = [2, 4, 5, 10];
const MID_D = [8, 20, 25, 40, 50];
const HARD_D = [8, 40, 125, 200, 250, 500];

/** A proper fraction in lowest terms with a denominator from the list. */
function properFrom(random: RandomSource, denominators: readonly number[]): { n: number; d: number } {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const d = pick(random, denominators);
    const n = randomInt(random, 1, d - 1);
    if (gcd(n, d) === 1) return { n, d };
  }
  return { n: 1, d: denominators[0] };
}

/* ---------------------------------------------------------------- a proper fraction as a decimal */

export interface DivideSpec {
  n: number;
  d: number;
}

export function generateDivide(difficulty: G6Difficulty, random: RandomSource): DivideSpec {
  return properFrom(random, difficulty === 'basic' ? BASIC_D : difficulty === 'intermediate' ? MID_D : HARD_D);
}

export function assertSoundDivide(spec: DivideSpec): void {
  if (spec.n < 1 || spec.n >= spec.d || gcd(spec.n, spec.d) !== 1 || unitsOf(spec.n, spec.d) === null) throw new Error('divide: a proper fraction in lowest terms with an exact decimal');
}

/** The slips of a fraction read as a decimal: the numbers written side by side after a point. */
function sideBySide(n: number, d: number): number[] {
  return [parseDecimal(`0.${n}${d}`), parseDecimal(`${n}.${d}`), parseDecimal(`0.${d}${n}`)].filter((value): value is number => value !== null);
}

export const divideBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateDivide(difficulty, random);
  assertSoundDivide(spec);
  const { n, d } = spec;
  const units = unitsOf(n, d)!;
  return decimalAnswer({
    id: `g6td-${index}`,
    prompt: `divide ${n}/${d}`,
    units,
    slips: [...sideBySide(n, d), UNITS - units, Math.round((d * UNITS) / n / 10) * 10],
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.divide`, math: `${n}/${d} = ?`, visual: { kind: 'none' }, explainKey: `${NS}.explain.divide` },
  });
});

/* ---------------------------------------------------------------- a division, a mixed number, an improper fraction */

export interface RemainderSpec {
  kind: 'division' | 'mixed' | 'improper';
  /** The whole part (a mixed number), the numerator and the denominator or divisor. */
  w: number;
  n: number;
  d: number;
}

export function generateRemainder(difficulty: G6Difficulty, random: RandomSource): RemainderSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    if (difficulty === 'basic') {
      const d = pick(random, [2, 4, 5]);
      const n = randomInt(random, d + 1, 5 * d);
      if (n % d !== 0) return { kind: 'division', w: 0, n, d };
    } else if (difficulty === 'intermediate') {
      const { n, d } = properFrom(random, [2, 4, 5, 8, 20, 25]);
      return { kind: 'mixed', w: randomInt(random, 1, 9), n, d };
    } else {
      const d = pick(random, [8, 20, 25, 40, 50, 125]);
      const n = randomInt(random, d + 1, 4 * d);
      if (gcd(n, d) === 1) return { kind: 'improper', w: 0, n, d };
    }
  }
  return { kind: 'division', w: 0, n: 7, d: 4 };
}

export function assertSoundRemainder(spec: RemainderSpec, difficulty?: G6Difficulty): void {
  const total = spec.w * spec.d + spec.n;
  if (unitsOf(total, spec.d) === null || total % spec.d === 0) throw new Error('remainder: an exact decimal that is not a whole number');
  if (spec.kind === 'mixed' && (spec.w < 1 || spec.n >= spec.d)) throw new Error('remainder: a mixed number has a whole part and a proper fraction');
  if (spec.kind !== 'mixed' && spec.n <= spec.d) throw new Error('remainder: more than one whole');
  if (difficulty === 'basic' && spec.kind !== 'division') throw new Error('remainder: a division at the basic level');
  if (difficulty === 'intermediate' && spec.kind !== 'mixed') throw new Error('remainder: a mixed number at the intermediate level');
  if (difficulty === 'hard' && (spec.kind !== 'improper' || gcd(spec.n, spec.d) !== 1)) throw new Error('remainder: an improper fraction in lowest terms at the hard level');
}

export const remainderBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateRemainder(difficulty, random);
  assertSoundRemainder(spec, difficulty);
  const { kind, w, n, d } = spec;
  const total = w * d + n;
  const units = unitsOf(total, d)!;
  const math = kind === 'division' ? `${n} ÷ ${d} = ?` : kind === 'mixed' ? `${w} ${n}/${d} = ?` : `${n}/${d} = ?`;
  const whole = Math.floor(total / d);
  return decimalAnswer({
    id: `g6tr-${index}`,
    prompt: `remainder ${math}`,
    units,
    slips: [...sideBySide(n, d).map((value) => value + whole * UNITS), whole * UNITS + (n % d) * 10, (total % d) * UNITS, units * 10, Math.round(units / 10) * 1],
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.${kind}`, math, visual: { kind: 'none' }, explainKey: `${NS}.explain.${kind}` },
  });
});

/* ---------------------------------------------------------------- which fraction equals the decimal */

export interface MatchSpec {
  /** The fraction in lowest terms (improper at the hard level) and its decimal, thousandths. */
  n: number;
  d: number;
  units: number;
}

export function generateMatch(difficulty: G6Difficulty, random: RandomSource): MatchSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    if (difficulty === 'hard') {
      const d = pick(random, [4, 8, 20, 25, 50, 125]);
      const n = randomInt(random, d + 1, 5 * d);
      if (gcd(n, d) === 1) return { n, d, units: unitsOf(n, d)! };
    } else {
      const { n, d } = properFrom(random, difficulty === 'basic' ? BASIC_D : MID_D);
      return { n, d, units: unitsOf(n, d)! };
    }
  }
  return { n: 3, d: 8, units: 375 };
}

export function assertSoundMatch(spec: MatchSpec, difficulty?: G6Difficulty): void {
  if (gcd(spec.n, spec.d) !== 1 || unitsOf(spec.n, spec.d) !== spec.units || spec.n % spec.d === 0) throw new Error('match: a fraction in lowest terms, equal to the decimal, that is not a whole number');
  if (difficulty === 'hard' ? spec.n <= spec.d : spec.n >= spec.d) throw new Error('match: improper only at the hard level');
}

const validOption = (n: number, d: number, improper: boolean): boolean => n >= 1 && d >= 2 && gcd(n, d) === 1 && n % d !== 0 && (improper ? n > d : n < d);

export const matchBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateMatch(difficulty, random);
  assertSoundMatch(spec, difficulty);
  const { n, d, units } = spec;
  const improper = difficulty === 'hard';
  const text = (a: number, b: number): string[] => (validOption(a, b, improper) ? [fractionText(a, b)] : []);
  const answer = fractionText(n, d);
  const options = optionsFor(
    answer,
    [...text(n + 1, d), ...text(n - 1, d), ...text(n, d + 1), ...text(n, d - 1), ...text(n + 1, d + 1), ...text(d, n)],
    (step) => [...text(n + step, d), ...text(n - step, d), ...text(n, d + step), ...text(n, d - step), ...text(n + step, d + step)],
    random,
  );
  return textQuestion({
    id: `g6tm-${index}`,
    prompt: `match ${showUnits(units)}`,
    answer,
    options,
    payload: { promptKey: `${NS}.prompt.match`, math: showUnits(units), visual: { kind: 'none' }, response: 'choice', optionStyle: 'text', explainKey: `${NS}.explain.match` },
  });
});

/* ---------------------------------------------------------------- a fraction against a decimal */

export interface CompareSpec {
  /** The fraction (improper at the hard level, shown as a mixed number) and the decimal, thousandths. */
  n: number;
  d: number;
  units: number;
}

export function compareSign(spec: CompareSpec): '<' | '=' | '>' {
  const left = spec.n * UNITS;
  const right = spec.units * spec.d;
  return left < right ? '<' : left === right ? '=' : '>';
}

export function generateCompare(difficulty: G6Difficulty, random: RandomSource): CompareSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    let n: number;
    let d: number;
    if (difficulty === 'hard') {
      d = pick(random, [8, 20, 25, 40, 125]);
      n = randomInt(random, d + 1, 3 * d);
    } else {
      ({ n, d } = properFrom(random, difficulty === 'basic' ? BASIC_D : [4, 5, 8, 20, 25, 50]));
    }
    if (gcd(n, d) !== 1 || n % d === 0) continue;
    const exact = unitsOf(n, d)!;
    const wantsEqual = difficulty !== 'basic' && random() < 0.25;
    const delta = difficulty === 'basic' ? pick(random, [100, 200]) : difficulty === 'intermediate' ? pick(random, [10, 50, 100, 150]) : pick(random, [5, 10, 25, 125]);
    const units = wantsEqual ? exact : exact + pick(random, [-1, 1]) * delta;
    if (units > 0) return { n, d, units };
  }
  return { n: 3, d: 8, units: 400 };
}

export function assertSoundCompare(spec: CompareSpec): void {
  if (gcd(spec.n, spec.d) !== 1 || spec.n % spec.d === 0 || spec.units <= 0 || unitsOf(spec.n, spec.d) === null) throw new Error('compare: a fraction in lowest terms with an exact decimal, and a positive decimal');
}

export const compareBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateCompare(difficulty, random);
  assertSoundCompare(spec);
  const left = fractionText(spec.n, spec.d);
  return textQuestion({
    id: `g6tc-${index}`,
    prompt: `compare ${left} ${showUnits(spec.units)}`,
    answer: compareSign(spec),
    options: ['<', '=', '>'],
    payload: { promptKey: `${NS}.prompt.compare`, math: `${left} ○ ${showUnits(spec.units)}`, visual: { kind: 'none' }, response: 'choice', optionStyle: 'sign', explainKey: `${NS}.explain.compare` },
  });
});

/* ---------------------------------------------------------------- stories */

export const STORY_SCENES = ['ribbon', 'tank', 'sack'] as const;
export type StoryScene = (typeof STORY_SCENES)[number];

export interface StorySpec {
  scene: StoryScene;
  w: number;
  n: number;
  d: number;
}

export function generateStory(difficulty: G6Difficulty, random: RandomSource): StorySpec {
  const scene = pick(random, STORY_SCENES);
  if (difficulty === 'basic') return { scene, w: 0, ...properFrom(random, BASIC_D) };
  if (difficulty === 'intermediate') return { scene, w: 0, ...properFrom(random, MID_D) };
  return { scene, w: randomInt(random, 1, 9), ...properFrom(random, [8, 20, 25, 40, 125]) };
}

export function assertSoundStory(spec: StorySpec): void {
  if (spec.n < 1 || spec.n >= spec.d || gcd(spec.n, spec.d) !== 1 || unitsOf(spec.n, spec.d) === null || spec.w < 0) throw new Error('story: an exact proper fraction, with a whole part in front or not');
}

export const storyBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateStory(difficulty, random);
  assertSoundStory(spec);
  const { scene, w, n, d } = spec;
  const units = w * UNITS + unitsOf(n, d)!;
  const shown = w > 0 ? `${w} ${n}/${d}` : `${n}/${d}`;
  return decimalAnswer({
    id: `g6ts-${index}`,
    prompt: `story ${scene} ${shown}`,
    units,
    slips: [...sideBySide(n, d).map((value) => value + w * UNITS), UNITS - unitsOf(n, d)! + w * UNITS, units * 10],
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.story.${scene}`, math: `${shown} = ?`, visual: { kind: 'none' }, explainKey: `${NS}.explain.story` },
  });
});

/* ---------------------------------------------------------------- activities */

export const TO_DECIMAL_SKILLS = {
  divide: 'g6FtdDivide',
  remainder: 'g6FtdRemainder',
  match: 'g6FtdMatch',
  compare: 'g6FtdCompare',
  story: 'g6FtdStory',
} as const;

export const toDecimalActivities = [
  createG6Activity(TO_DECIMAL_SKILLS.divide, `${NS}.skills.${TO_DECIMAL_SKILLS.divide}`, divideBuilder),
  createG6Activity(TO_DECIMAL_SKILLS.remainder, `${NS}.skills.${TO_DECIMAL_SKILLS.remainder}`, remainderBuilder),
  createG6Activity(TO_DECIMAL_SKILLS.match, `${NS}.skills.${TO_DECIMAL_SKILLS.match}`, matchBuilder),
  createG6Activity(TO_DECIMAL_SKILLS.compare, `${NS}.skills.${TO_DECIMAL_SKILLS.compare}`, compareBuilder),
  createG6Activity(TO_DECIMAL_SKILLS.story, `${NS}.skills.${TO_DECIMAL_SKILLS.story}`, storyBuilder),
];
