import { builderFor, createG5Activity, entryOr, numericQuestion, pick, randomInt, type G5Builder, type RandomSource } from './common';
import type { G5Difficulty } from './types';

/**
 * Word problems after book 13 pp. 169-199 (printed): A. review and deepening (p. 170-177: years, minutes, "k times
 * longer"), B. two-step problems (p. 178-191: an inner question, the exercise for it, then the question of the problem;
 * "270 pencils, 3 boxes of 84, how many were not packed"), C. multi-step problems (p. 192-199: "50 packages, 30 of them
 * mint, 150 g each, the weight of the lemon ones"; "6 crates of 13 and 5 crates of 20 saplings"). The scan ends at p. 199.
 * Every text is original; the nouns are chosen so that the Hebrew verbs agree (no people with a gender).
 */

export interface WordSpec {
  key: string;
  chapter: 'review' | 'two' | 'multi';
  params: Record<string, number>;
  answer: number;
  /** The answer of the inner question (two-step and multi-step problems). */
  inner?: number;
  steps: 1 | 2 | 3;
  slips: number[];
}

type Template = (difficulty: G5Difficulty, random: RandomSource) => WordSpec;

const level = (d: G5Difficulty, r: RandomSource, a: [number, number], b: [number, number], c: [number, number]): number => {
  const [lo, hi] = d === 'basic' ? a : d === 'intermediate' ? b : c;
  return randomInt(r, lo, hi);
};

// --- A. review ------------------------------------------------------------------------------------------------------------------

const yearOpened: Template = (d, r) => {
  const year = level(d, r, [1890, 1960], [1890, 1990], [1850, 1995]);
  const gap = level(d, r, [10, 60], [20, 99], [51, 140]);
  return { key: 'yearOpened', chapter: 'review', params: { year, gap }, answer: year + gap, steps: 1, slips: [year - gap, gap, year + gap + 10] };
};
const minutesTrip: Template = (d, r) => {
  const hours = level(d, r, [1, 3], [2, 5], [3, 9]);
  const minutes = level(d, r, [10, 50], [5, 55], [5, 55]);
  return { key: 'minutesTrip', chapter: 'review', params: { hours, minutes }, answer: hours * 60 + minutes, steps: 1, slips: [hours * 100 + minutes, hours * 10 + minutes, hours + minutes, hours * 60] };
};
const longerTrack: Template = (d, r) => {
  const a = level(d, r, [4, 20], [12, 60], [25, 130]);
  const k = level(d, r, [2, 5], [3, 9], [4, 12]);
  return { key: 'longerTrack', chapter: 'review', params: { a, k }, answer: a * k, steps: 1, slips: [a + k, a * k + a, Math.floor(a / k) || a + 1, a * k - k] };
};
const yearsSpan: Template = (d, r) => {
  const from = level(d, r, [1900, 1950], [1904, 1980], [1850, 1990]);
  const span = level(d, r, [8, 40], [15, 70], [30, 120]);
  return { key: 'yearsSpan', chapter: 'review', params: { from, to: from + span }, answer: span, steps: 1, slips: [from + span, span + 1, span - 1, span + 10] };
};

// --- B. two steps -----------------------------------------------------------------------------------------------------------------

const boxesLeft: Template = (d, r) => {
  const boxes = level(d, r, [2, 4], [3, 6], [5, 12]);
  const each = level(d, r, [10, 60], [40, 120], [80, 250]);
  const packed = boxes * each;
  const total = packed + level(d, r, [5, 40], [10, 90], [20, 300]);
  return { key: 'boxesLeft', chapter: 'two', params: { total, boxes, each }, answer: total - packed, inner: packed, steps: 2, slips: [packed, total + packed, total - each, each - (total - packed)] };
};
const pensBoxes: Template = (d, r) => {
  const boxes = level(d, r, [3, 6], [4, 9], [6, 14]);
  const each = level(d, r, [8, 30], [20, 60], [40, 150]);
  const broken = level(d, r, [4, 20], [10, 40], [20, 90]);
  const total = boxes * each + broken;
  return { key: 'pensBoxes', chapter: 'two', params: { total, broken, boxes }, answer: each, inner: total - broken, steps: 2, slips: [total - broken, Math.floor(total / boxes) || each + 1, each + broken, each - 1] };
};
const ticketsTwo: Template = (d, r) => {
  const n = level(d, r, [3, 9], [12, 40], [60, 250]);
  const price = level(d, r, [4, 9], [12, 45], [30, 120]);
  const fee = level(d, r, [3, 15], [10, 80], [50, 400]);
  return { key: 'ticketsTwo', chapter: 'two', params: { n, price, fee }, answer: n * price + fee, inner: n * price, steps: 2, slips: [n * price, n + price + fee, n * (price + fee), n * price - fee] };
};
const feedWeekTwo: Template = (d, r) => {
  const perDay = level(d, r, [4, 12], [10, 45], [30, 120]);
  const weeks = level(d, r, [2, 3], [2, 5], [3, 8]);
  return { key: 'feedWeekTwo', chapter: 'two', params: { perDay, weeks }, answer: perDay * 7 * weeks, inner: perDay * 7, steps: 2, slips: [perDay * 7, perDay * weeks, perDay * 7 + weeks, perDay * 14] };
};
const paintCans: Template = (d, r) => {
  const cans = level(d, r, [3, 6], [4, 9], [6, 15]);
  const price = level(d, r, [12, 40], [25, 90], [60, 240]);
  const paid = Math.ceil((cans * price + 1) / 100) * 100;
  return { key: 'paintCans', chapter: 'two', params: { cans, price, paid }, answer: paid - cans * price, inner: cans * price, steps: 2, slips: [cans * price, paid - price, paid + cans * price, paid - cans] };
};
const shelfRows: Template = (d, r) => {
  const rows = level(d, r, [3, 6], [4, 9], [8, 16]);
  const each = level(d, r, [12, 30], [25, 60], [40, 120]);
  const taken = level(d, r, [5, 20], [10, 60], [30, 200]);
  return { key: 'shelfRows', chapter: 'two', params: { rows, each, taken }, answer: rows * each - taken, inner: rows * each, steps: 2, slips: [rows * each, rows * each + taken, each - taken > 0 ? each - taken : taken - each, rows + each - taken] };
};

// --- C. multi-step ----------------------------------------------------------------------------------------------------------------

const lemonCandies: Template = (d, r) => {
  const all = level(d, r, [20, 40], [30, 60], [60, 140]);
  const mint = level(d, r, [5, 15], [10, 30], [20, 60]);
  const w = pick(r, [100, 150, 200, 250, 120]);
  return { key: 'lemonCandies', chapter: 'multi', params: { all, mint, w }, answer: (all - mint) * w, inner: all - mint, steps: 2, slips: [all * w, mint * w, all - mint, (all + mint) * w] };
};
const saplings: Template = (d, r) => {
  const a = level(d, r, [3, 6], [4, 9], [6, 14]);
  const x = level(d, r, [8, 15], [10, 20], [15, 40]);
  const b = level(d, r, [2, 5], [3, 8], [5, 12]);
  const y = level(d, r, [10, 20], [14, 30], [20, 55]);
  return { key: 'saplings', chapter: 'multi', params: { a, x, b, y }, answer: a * x + b * y, inner: a * x, steps: 3, slips: [a * x, b * y, (a + b) * (x + y), a * x + b + y] };
};
const parkArea: Template = (d, r) => {
  const parts = level(d, r, [2, 4], [3, 6], [4, 9]);
  const each = level(d, r, [40, 120], [100, 400], [150, 900]);
  const lawn = level(d, r, [100, 400], [200, 900], [500, 2500]);
  const paths = level(d, r, [50, 200], [100, 500], [200, 900]);
  const total = lawn + paths + parts * each;
  return { key: 'parkArea', chapter: 'multi', params: { total, lawn, paths, parts }, answer: each, inner: total - lawn - paths, steps: 3, slips: [total - lawn - paths, total - lawn, Math.floor(total / parts), each + 10] };
};
const twoShops: Template = (d, r) => {
  const a = level(d, r, [3, 8], [5, 15], [10, 40]);
  const pa = level(d, r, [4, 12], [10, 45], [30, 150]);
  const b = level(d, r, [3, 8], [4, 12], [8, 30]);
  const pb = level(d, r, [5, 15], [12, 50], [40, 190]);
  const spent = a * pa + b * pb;
  const paid = Math.ceil((spent + 1) / 100) * 100;
  return { key: 'twoShops', chapter: 'multi', params: { a, pa, b, pb, paid }, answer: paid - spent, inner: spent, steps: 3, slips: [spent, a * pa, paid - a * pa, paid + spent] };
};
const busTrips: Template = (d, r) => {
  const trips = level(d, r, [3, 6], [4, 9], [6, 15]);
  const seats = level(d, r, [20, 40], [30, 60], [40, 90]);
  const empty = level(d, r, [4, 18], [8, 40], [12, 80]);
  return { key: 'busTrips', chapter: 'multi', params: { trips, seats, empty }, answer: trips * (seats - empty), inner: seats - empty, steps: 2, slips: [trips * seats, trips * empty, seats - empty, trips * (seats + empty)] };
};

export const TEMPLATES: Record<WordSpec['chapter'], Template[]> = {
  review: [yearOpened, minutesTrip, longerTrack, yearsSpan],
  two: [boxesLeft, pensBoxes, ticketsTwo, feedWeekTwo, paintCans, shelfRows],
  multi: [lemonCandies, saplings, parkArea, twoShops, busTrips],
};

export function generateWord(chapter: WordSpec['chapter'], difficulty: G5Difficulty, random: RandomSource): WordSpec {
  const list = TEMPLATES[chapter];
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const spec = pick(random, list)(difficulty, random);
    if (spec.answer >= 1 && Number.isInteger(spec.answer) && (spec.inner === undefined || (spec.inner >= 1 && Number.isInteger(spec.inner)))) return spec;
  }
  return yearOpened('basic', random);
}

/** Recomputes the answer (and the inner answer) from the printed numbers only, independent of the template. */
export function checkWord(spec: WordSpec): { answer: number; inner?: number } {
  const p = spec.params;
  switch (spec.key) {
    case 'yearOpened':
      return { answer: p.year + p.gap };
    case 'minutesTrip':
      return { answer: p.hours * 60 + p.minutes };
    case 'longerTrack':
      return { answer: p.a * p.k };
    case 'yearsSpan':
      return { answer: p.to - p.from };
    case 'boxesLeft':
      return { answer: p.total - p.boxes * p.each, inner: p.boxes * p.each };
    case 'pensBoxes':
      return { answer: (p.total - p.broken) / p.boxes, inner: p.total - p.broken };
    case 'ticketsTwo':
      return { answer: p.n * p.price + p.fee, inner: p.n * p.price };
    case 'feedWeekTwo':
      return { answer: p.perDay * 7 * p.weeks, inner: p.perDay * 7 };
    case 'paintCans':
      return { answer: p.paid - p.cans * p.price, inner: p.cans * p.price };
    case 'shelfRows':
      return { answer: p.rows * p.each - p.taken, inner: p.rows * p.each };
    case 'lemonCandies':
      return { answer: (p.all - p.mint) * p.w, inner: p.all - p.mint };
    case 'saplings':
      return { answer: p.a * p.x + p.b * p.y, inner: p.a * p.x };
    case 'parkArea':
      return { answer: (p.total - p.lawn - p.paths) / p.parts, inner: p.total - p.lawn - p.paths };
    case 'twoShops':
      return { answer: p.paid - (p.a * p.pa + p.b * p.pb), inner: p.a * p.pa + p.b * p.pb };
    case 'busTrips':
      return { answer: p.trips * (p.seats - p.empty), inner: p.seats - p.empty };
    default:
      throw new Error(`words: unknown template ${spec.key}`);
  }
}

function wordsBuilder(chapter: WordSpec['chapter']): G5Builder {
  return builderFor((difficulty, random, index) => {
    const spec = generateWord(chapter, difficulty, random);
    // Two-step and multi-step problems sometimes ask the inner question first (the book's "question in between").
    const askInner = spec.inner !== undefined && difficulty !== 'hard' && random() < 0.35;
    const answer = askInner ? (spec.inner as number) : spec.answer;
    const slips = askInner ? [spec.answer, (spec.inner as number) + 10, (spec.inner as number) - 10] : spec.slips;
    return numericQuestion({
      id: `g5w${chapter[0]}-${index}`,
      prompt: spec.key,
      answer,
      wrong: [...slips, answer + 10, answer - 10, answer + 1, answer - 1],
      range: { min: 0, max: Math.max(answer * 4, 60) },
      random,
      payload: {
        promptKey: `grade5N.words.s.${spec.key}`,
        promptParams: spec.params,
        plain: spec.key === 'yearOpened' || spec.key === 'yearsSpan',
        askKey: askInner ? `grade5N.words.iq.${spec.key}` : `grade5N.words.q.${spec.key}`,
        response: entryOr(difficulty, 'intermediate'),
        explainKey: `grade5N.words.x.${spec.key}`,
        explainParams: { ...spec.params, answer: spec.answer, inner: spec.inner ?? spec.answer },
      },
    });
  });
}

export const reviewBuilder = wordsBuilder('review');
export const twoStepBuilder = wordsBuilder('two');
export const multiBuilder = wordsBuilder('multi');

export const WORD_SKILLS = ['g5WordsReview', 'g5WordsTwoStep', 'g5WordsMulti'] as const;
export const WORD_BUILDERS = { g5WordsReview: reviewBuilder, g5WordsTwoStep: twoStepBuilder, g5WordsMulti: multiBuilder };
export const wordActivities = WORD_SKILLS.map((id) => createG5Activity(id, `grade5N.words.skills.${id}`, WORD_BUILDERS[id]));
