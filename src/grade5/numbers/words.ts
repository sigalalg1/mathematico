import { builderFor, createG5Activity, entryOr, numericQuestion, pick, randomInt, type G5Builder, type RandomSource } from './common';
import type { G5Difficulty } from './types';

/**
 * Multi-step word problems on whole numbers (books 13 and 15, "problems with more than one step"). Each template draws
 * its numbers from the difficulty, computes the answer from them, and keeps the partial results that a child who stops
 * after one step would give (used as wrong options). Every answer is a whole number.
 */

export interface WordSpec {
  key: string;
  params: Record<string, number>;
  answer: number;
  steps: 2 | 3;
  /** Intermediate results and typical slips, used as wrong options. */
  slips: number[];
}

type Template = (difficulty: G5Difficulty, random: RandomSource) => WordSpec;

const small = (difficulty: G5Difficulty, random: RandomSource, basic: [number, number], mid: [number, number], hard: [number, number]): number => {
  const [lo, hi] = difficulty === 'basic' ? basic : difficulty === 'intermediate' ? mid : hard;
  return randomInt(random, lo, hi);
};

const tickets: Template = (d, r) => {
  const adults = small(d, r, [2, 8], [12, 60], [120, 450]);
  const kids = small(d, r, [3, 9], [10, 80], [150, 600]);
  const adultPrice = small(d, r, [4, 9], [20, 45], [35, 80]);
  const kidPrice = adultPrice - small(d, r, [1, 3], [5, 12], [10, 25]);
  return { key: 'tickets', params: { adults, kids, adultPrice, kidPrice }, answer: adults * adultPrice + kids * kidPrice, steps: 2, slips: [adults * adultPrice, kids * kidPrice, (adults + kids) * adultPrice] };
};

const change: Template = (d, r) => {
  const count = small(d, r, [3, 9], [6, 24], [12, 60]);
  const price = small(d, r, [4, 9], [12, 48], [35, 95]);
  const total = count * price;
  const paid = Math.ceil((total + 1) / (d === 'basic' ? 10 : 100)) * (d === 'basic' ? 10 : 100);
  return { key: 'change', params: { count, price, paid }, answer: paid - total, steps: 2, slips: [total, paid - price, paid + total, paid - count] };
};

const boxes: Template = (d, r) => {
  const size = small(d, r, [4, 9], [12, 25], [24, 48]);
  const full = small(d, r, [3, 9], [8, 40], [40, 120]);
  const extra = randomInt(r, 1, size - 1);
  const total = full * size + extra;
  return { key: 'boxes', params: { total, size }, answer: full + 1, steps: 2, slips: [full, full + 2, extra, Math.round(total / size) === full ? full + 2 : Math.round(total / size)] };
};

const leftover: Template = (d, r) => {
  const kids = small(d, r, [3, 9], [12, 30], [25, 60]);
  const each = small(d, r, [4, 15], [20, 90], [100, 400]);
  const extra = randomInt(r, 1, kids - 1);
  const total = kids * each + extra;
  return { key: 'leftover', params: { total, kids }, answer: extra, steps: 2, slips: [each, each + 1, kids - extra, total - each] };
};

const production: Template = (d, r) => {
  const perDay = small(d, r, [20, 60], [120, 450], [1200, 4800]);
  const days = small(d, r, [3, 6], [5, 12], [12, 30]);
  const sold = Math.floor((perDay * days * randomInt(r, 40, 85)) / 100 / 10) * 10 + 5;
  return { key: 'production', params: { perDay, days, sold }, answer: perDay * days - sold, steps: 2, slips: [perDay * days, perDay * days + sold, perDay - sold > 0 ? perDay - sold : sold - perDay] };
};

const savings: Template = (d, r) => {
  const weekly = small(d, r, [5, 20], [15, 60], [45, 150]);
  const weeks = small(d, r, [3, 9], [6, 20], [12, 40]);
  const have = small(d, r, [10, 40], [50, 400], [300, 2000]);
  const price = have + weekly * weeks;
  return { key: 'savings', params: { have, price, weekly }, answer: weeks, steps: 2, slips: [price - have, price / weekly > 0 ? Math.round(price / weekly) : weeks + 1, weeks + 1, weeks - 1] };
};

const average: Template = (d, r) => {
  const mean = small(d, r, [60, 90], [70, 95], [120, 400]);
  const count = d === 'hard' ? 5 : 4;
  const marks: number[] = [];
  const spread = d === 'hard' ? 60 : 15;
  for (let i = 0; i < count - 1; i += 1) marks.push(mean + randomInt(r, -spread, spread));
  const last = mean * count - marks.reduce((a, b) => a + b, 0);
  const all = [...marks, last];
  const params: Record<string, number> = { mean };
  marks.forEach((value, i) => (params[`m${i + 1}`] = value));
  return { key: count === 4 ? 'average4' : 'average5', params, answer: last, steps: 3, slips: [mean * count, mean, marks.reduce((a, b) => a + b, 0), Math.abs(mean - marks[0])].concat(all.length ? [] : []) };
};

const compare: Template = (d, r) => {
  const n1 = small(d, r, [3, 8], [6, 20], [12, 40]);
  const p1 = small(d, r, [5, 12], [14, 60], [45, 220]);
  const n2 = small(d, r, [3, 8], [6, 20], [12, 40]);
  const p2 = p1 + small(d, r, [2, 4], [3, 15], [10, 40]);
  const a = n1 * p1;
  const b = n2 * p2;
  if (a === b) return compare(d, r);
  return { key: 'compare', params: { n1, p1, n2, p2 }, answer: Math.abs(a - b), steps: 3, slips: [a, b, a + b, Math.abs(p1 - p2)] };
};

const share: Template = (d, r) => {
  const people = small(d, r, [3, 6], [6, 15], [12, 40]);
  const each = small(d, r, [10, 30], [25, 90], [120, 480]);
  const discount = small(d, r, [10, 20], [20, 100], [100, 900]);
  const cost = people * each + discount;
  return { key: 'share', params: { cost, discount, people }, answer: each, steps: 2, slips: [Math.floor(cost / people), cost - discount, each + discount, each - 1] };
};

const pages: Template = (d, r) => {
  const perDay = small(d, r, [10, 25], [20, 45], [40, 95]);
  const daysDone = small(d, r, [2, 4], [3, 9], [5, 14]);
  const perLater = small(d, r, [10, 20], [25, 60], [30, 120]);
  const daysLeft = small(d, r, [3, 8], [3, 12], [4, 25]);
  const total = perDay * daysDone + perLater * daysLeft;
  return { key: 'pages', params: { total, perDay, daysDone, perLater }, answer: daysLeft, steps: 3, slips: [total - perDay * daysDone, perDay * daysDone, daysLeft + 1, daysLeft - 1] };
};

const TWO_STEP: Template[] = [tickets, change, boxes, leftover, production, savings, share];
const THREE_STEP: Template[] = [average, compare, pages, tickets, share];

export function generateWord(difficulty: G5Difficulty, random: RandomSource): WordSpec {
  const pool = difficulty === 'basic' ? TWO_STEP : difficulty === 'intermediate' ? [...TWO_STEP, ...THREE_STEP] : [...THREE_STEP, ...THREE_STEP, ...TWO_STEP];
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const spec = pick(random, pool)(difficulty, random);
    if (spec.answer >= 1 && Number.isInteger(spec.answer)) return spec;
  }
  return tickets('basic', random);
}

/** Recomputes the answer from the printed numbers, independent of the template, for the tests. */
export function checkWord(spec: WordSpec): number {
  const p = spec.params;
  switch (spec.key) {
    case 'tickets':
      return p.adults * p.adultPrice + p.kids * p.kidPrice;
    case 'change':
      return p.paid - p.count * p.price;
    case 'boxes':
      return Math.ceil(p.total / p.size);
    case 'leftover':
      return p.total % p.kids;
    case 'production':
      return p.perDay * p.days - p.sold;
    case 'savings':
      return (p.price - p.have) / p.weekly;
    case 'average4':
      return p.mean * 4 - p.m1 - p.m2 - p.m3;
    case 'average5':
      return p.mean * 5 - p.m1 - p.m2 - p.m3 - p.m4;
    case 'compare':
      return Math.abs(p.n1 * p.p1 - p.n2 * p.p2);
    case 'share':
      return (p.cost - p.discount) / p.people;
    case 'pages':
      return (p.total - p.perDay * p.daysDone) / p.perLater;
    default:
      throw new Error(`words: unknown template ${spec.key}`);
  }
}

export const wordsBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateWord(difficulty, random);
  return numericQuestion({
    id: `g5w-${index}`,
    prompt: spec.key,
    answer: spec.answer,
    wrong: [...spec.slips, spec.answer + 10, spec.answer - 10, spec.answer + 1, spec.answer - 1],
    range: { min: 0, max: Math.max(spec.answer * 4, 60) },
    random,
    payload: {
      promptKey: `grade5N.words.t.${spec.key}`,
      promptParams: spec.params,
      response: entryOr(difficulty, 'intermediate'),
      explainKey: `grade5N.words.x.${spec.key}`,
      explainParams: { ...spec.params, answer: spec.answer, first: spec.slips[0] },
    },
  });
});

export const WORD_SKILLS = ['g5Words'] as const;
export const WORD_BUILDERS = { g5Words: wordsBuilder };
export const wordActivities = WORD_SKILLS.map((id) => createG5Activity(id, `grade5N.words.skills.${id}`, WORD_BUILDERS[id]));
