import type { LineMarker } from '../../grade5/decimals/types';
import { reducedFractionText } from '../../grade5/decimals/dec';
import { builderFor, createG6Activity, decimalAnswer, gcdOf, makeChoice, pick, placesOf, randomInt, shuffledOptions, showUnits, type G6Builder, type G6Difficulty, type RandomSource } from './common';

/**
 * Topic `grade6DecimalLine`: decimals on a number line of ten equal steps whose size is not always a tenth. Reading a marked
 * point, finding what one step is worth, telling which lettered point is a number, and naming the same point as a fraction or
 * a percent. Everything is in exact thousandths; the line (`lo`, `step`) and the marker come from the same numbers as the answer.
 */

export const NS = 'grade6LineDensity.line';

export interface LineSpec {
  /** The left end, thousandths. */
  lo: number;
  /** The size of one of the ten steps, thousandths. */
  step: number;
}

export const hiOf = (spec: LineSpec): number => spec.lo + 10 * spec.step;
export const tickAt = (spec: LineSpec, k: number): number => spec.lo + k * spec.step;

/** Decimal places needed to write every tick of the line. */
export const placesFor = (spec: LineSpec): number => Math.max(placesOf(spec.lo), placesOf(spec.step), placesOf(hiOf(spec)));

const STEPS: Record<G6Difficulty, number[]> = {
  basic: [200, 500, 250, 100],
  intermediate: [50, 20, 250, 40, 25],
  hard: [5, 25, 2, 4, 15],
};

export function generateLine(difficulty: G6Difficulty, random: RandomSource): LineSpec {
  const step = pick(random, STEPS[difficulty]);
  if (difficulty === 'basic') return { step, lo: step * 10 * randomInt(random, 0, 3) };
  if (difficulty === 'intermediate') return { step, lo: step * randomInt(random, 0, 40) };
  return { step, lo: step * randomInt(random, 4, 80) };
}

export function assertSoundLine(spec: LineSpec): void {
  if (!Number.isInteger(spec.lo) || !Number.isInteger(spec.step) || spec.lo < 0 || spec.step < 1) throw new Error('line: whole thousandths');
  if (spec.lo % spec.step !== 0) throw new Error('line: the left end is a multiple of the step');
  if (placesFor(spec) > 3) throw new Error('line: at most three places');
}

const lineVisual = (spec: LineSpec, markers: LineMarker[]) => ({ kind: 'line' as const, lo: spec.lo, hi: hiOf(spec), places: placesFor(spec), markers, showEnds: true, showMid: true });

/* ---------------------------------------------------------------- read the marked point */

export interface ReadSpec extends LineSpec {
  k: number;
}

export function generateRead(difficulty: G6Difficulty, random: RandomSource): ReadSpec {
  return { ...generateLine(difficulty, random), k: randomInt(random, 1, 9) };
}

export function assertSoundRead(spec: ReadSpec): void {
  assertSoundLine(spec);
  if (!Number.isInteger(spec.k) || spec.k < 1 || spec.k > 9) throw new Error('read: a mark between the ends');
}

export const readBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateRead(difficulty, random);
  assertSoundRead(spec);
  const answer = tickAt(spec, spec.k);
  return decimalAnswer({
    id: `g6dlr-${index}`,
    prompt: `read ${spec.lo} ${spec.step} ${spec.k}`,
    units: answer,
    slips: [tickAt(spec, spec.k - 1), tickAt(spec, spec.k + 1), spec.lo + spec.k * 100, tickAt(spec, 10 - spec.k), spec.lo + spec.k * spec.step * 10],
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: {
      promptKey: `${NS}.prompt.read`,
      visual: lineVisual(spec, [{ value: answer, label: '?' }]),
      explainKey: `${NS}.explain.read`,
      explainParams: { step: showUnits(spec.step) },
    },
  });
});

/* ---------------------------------------------------------------- what is one step worth */

export const stepBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateLine(difficulty, random);
  assertSoundLine(spec);
  const hi = hiOf(spec);
  return decimalAnswer({
    id: `g6dls-${index}`,
    prompt: `step ${spec.lo} ${spec.step}`,
    units: spec.step,
    slips: [(hi - spec.lo) / 5, spec.step * 10, spec.step / 10, (hi - spec.lo) / 9, hi - spec.lo, spec.step * 2],
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: {
      promptKey: `${NS}.prompt.step`,
      promptParams: { lo: showUnits(spec.lo), hi: showUnits(hi) },
      visual: lineVisual(spec, []),
      explainKey: `${NS}.explain.step`,
      explainParams: { lo: showUnits(spec.lo), hi: showUnits(hi) },
    },
  });
});

/* ---------------------------------------------------------------- which lettered point is the number */

export interface PlaceSpec extends LineSpec {
  /** Four distinct marks, increasing, from 1 to 9. */
  ks: number[];
  /** Which of the four (0-3) is the number asked about. */
  target: number;
}

export function generatePlace(difficulty: G6Difficulty, random: RandomSource): PlaceSpec {
  const line = generateLine(difficulty, random);
  const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const ks: number[] = [];
  while (ks.length < 4) {
    const k = pool.splice(randomInt(random, 0, pool.length - 1), 1)[0];
    ks.push(k);
  }
  ks.sort((a, b) => a - b);
  return { ...line, ks, target: randomInt(random, 0, 3) };
}

export function assertSoundPlace(spec: PlaceSpec): void {
  assertSoundLine(spec);
  if (spec.ks.length !== 4 || new Set(spec.ks).size !== 4 || spec.ks.some((k, i) => k < 1 || k > 9 || (i > 0 && k <= spec.ks[i - 1]))) throw new Error('place: four distinct increasing marks');
  if (spec.target < 0 || spec.target > 3) throw new Error('place: the target is one of the four marks');
}

export const LETTERS = ['A', 'B', 'C', 'D'] as const;

export const placeBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generatePlace(difficulty, random);
  assertSoundPlace(spec);
  const value = tickAt(spec, spec.ks[spec.target]);
  return makeChoice({
    id: `g6dlp-${index}`,
    prompt: `place ${spec.lo} ${spec.step} ${spec.ks.join('')} ${spec.target}`,
    answer: LETTERS[spec.target],
    options: [...LETTERS],
    payload: {
      promptKey: `${NS}.prompt.place`,
      math: showUnits(value),
      visual: lineVisual(spec, spec.ks.map((k, i) => ({ value: tickAt(spec, k), label: LETTERS[i] }))),
      explainKey: `${NS}.explain.place`,
      explainParams: { step: showUnits(spec.step) },
    },
  });
});

/* ---------------------------------------------------------------- the same point as a fraction or a percent */

export interface MatchSpec {
  kind: 'fraction' | 'percent';
  lo: number;
  step: number;
  k: number;
}

export function generateMatch(difficulty: G6Difficulty, random: RandomSource): MatchSpec {
  if (difficulty === 'basic') return { kind: 'fraction', lo: 0, step: 100, k: randomInt(random, 1, 9) };
  if (difficulty === 'intermediate') return { kind: 'percent', step: 50, lo: 50 * randomInt(random, 0, 10), k: randomInt(random, 1, 9) };
  return { kind: 'percent', step: 25, lo: 25 * randomInt(random, 0, 20), k: randomInt(random, 1, 9) };
}

export function assertSoundMatch(spec: MatchSpec): void {
  assertSoundLine(spec);
  if (spec.k < 1 || spec.k > 9) throw new Error('match: a mark between the ends');
  if (spec.kind === 'fraction' && (spec.lo !== 0 || spec.step !== 100)) throw new Error('match: fractions are asked on the line from 0 to 1');
  if (spec.kind === 'percent' && hiOf(spec) > 1000) throw new Error('match: at most 100%');
}

export const matchBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateMatch(difficulty, random);
  assertSoundMatch(spec);
  const value = tickAt(spec, spec.k);
  const visual = lineVisual(spec, [{ value, label: '?' }]);
  const id = `g6dlm-${index}`;
  const prompt = `match ${spec.kind} ${spec.lo} ${spec.step} ${spec.k}`;
  if (spec.kind === 'fraction') {
    const g = gcdOf(value, 1000);
    const answer = reducedFractionText(value / g, 1000 / g);
    const wrong: string[] = [];
    for (const [n, d] of [[spec.k, 100], [10 - spec.k, 10], [spec.k + 1, 10], [spec.k - 1, 10], [1, spec.k], [spec.k, 10]] as const) {
      const text = n < 1 || n >= d ? '' : reducedFractionText(n / gcdOf(n, d), d / gcdOf(n, d));
      if (text && text !== answer && !wrong.includes(text) && wrong.length < 3) wrong.push(text);
    }
    for (let extra = 2; wrong.length < 3 && extra < 9; extra += 1) {
      const text = reducedFractionText(extra, 9);
      if (text !== answer && !wrong.includes(text)) wrong.push(text);
    }
    return makeChoice({ id, prompt, answer, options: shuffledOptions(answer, wrong, random), payload: { promptKey: `${NS}.prompt.matchFraction`, visual, explainKey: `${NS}.explain.matchFraction` } });
  }
  const percentUnits = value * 100;
  return decimalAnswer({
    id,
    prompt,
    units: percentUnits,
    slips: [value, percentUnits / 10, percentUnits * 10, tickAt(spec, 10 - spec.k) * 100, tickAt(spec, spec.k + 1) * 100],
    random,
    difficulty,
    typedFrom: 'intermediate',
    unit: '%',
    payload: { promptKey: `${NS}.prompt.matchPercent`, visual, explainKey: `${NS}.explain.matchPercent` },
  });
});

/* ---------------------------------------------------------------- activities */

export const LINE_SKILLS = {
  read: 'g6DlRead',
  step: 'g6DlStep',
  place: 'g6DlPlace',
  match: 'g6DlMatch',
} as const;

export const lineActivities = [
  createG6Activity(LINE_SKILLS.read, `${NS}.skills.${LINE_SKILLS.read}`, readBuilder),
  createG6Activity(LINE_SKILLS.step, `${NS}.skills.${LINE_SKILLS.step}`, stepBuilder),
  createG6Activity(LINE_SKILLS.place, `${NS}.skills.${LINE_SKILLS.place}`, placeBuilder),
  createG6Activity(LINE_SKILLS.match, `${NS}.skills.${LINE_SKILLS.match}`, matchBuilder),
];
