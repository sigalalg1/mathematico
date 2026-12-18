import { amountAnswer, builderFor, createG6Activity, gcdOf, makeChoice, multiplesOf, NS as ROOT, percentOfUnits, pick, randomInt, shuffledOptions, showUnits, THINGS, UNITS, type G6Builder, type G6Difficulty, type RandomSource, type Thing } from './common';

/**
 * Topic `grade6PercentProblems`: prices and percent. The amount of a discount, a price after a rise, the final price after a
 * discount (and after two steps), the price before a change, and the better of several offers. All prices are exact: a
 * whole number of thousandths with at most two decimal places, never a floating point value.
 */

const NS = `${ROOT}.problems`;
const MINUS = '−';

const thingParam = (thing: Thing): string => `i18n:${ROOT}.things.${thing}`;

/** A price changed by `signedP` percent (positive: up, negative: down), in thousandths; null when it is not a whole number of thousandths. */
export function changeUnits(units: number, signedP: number): number | null {
  const product = units * (100 + signedP);
  return product % 100 === 0 ? product / 100 : null;
}

const hasTwoPlaces = (units: number): boolean => units % 10 === 0;

const BASIC_P = [10, 20, 25, 50];
const INTERMEDIATE_P = [20, 25, 40, 50, 60, 75, 80];
const HARD_P = [8, 12, 15, 16, 24, 35, 45, 65, 85, 90, 20, 30, 40, 60, 75];

/** A price (thousandths) for which p% is an exact amount: round shekels at basic, other shekels at intermediate, with agorot at hard. */
export function generatePrice(difficulty: G6Difficulty, p: number, random: RandomSource): number {
  const step = 100 / gcdOf(p, 100);
  if (difficulty === 'basic') {
    const round = multiplesOf(20, 40, 400).filter((n) => (p * n) % 100 === 0);
    return pick(random, round.length > 0 ? round : [100]) * UNITS;
  }
  if (difficulty === 'intermediate') {
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const n = step * randomInt(random, Math.ceil(15 / step), Math.max(Math.ceil(15 / step), Math.floor(300 / step)));
      if (n % 10 !== 0) return n * UNITS;
    }
    return step * Math.max(1, Math.round(35 / step)) * UNITS;
  }
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const agorot = step * randomInt(random, Math.ceil(1500 / step), Math.floor(40000 / step));
    if (agorot % 100 !== 0) return agorot * 10;
  }
  return step * Math.ceil(1500 / step) * 10;
}

const percentsFor = (difficulty: G6Difficulty): number[] => (difficulty === 'basic' ? BASIC_P : difficulty === 'intermediate' ? INTERMEDIATE_P : HARD_P);

/* ---------------------------------------------------------------- the amount of a discount */

export interface PriceSpec {
  thing: Thing;
  p: number;
  /** The price, thousandths. */
  n: number;
}

export function generateDiscount(difficulty: G6Difficulty, random: RandomSource): PriceSpec {
  const p = pick(random, percentsFor(difficulty));
  return { thing: pick(random, THINGS), p, n: generatePrice(difficulty, p, random) };
}

export function assertSoundPrice(spec: PriceSpec): void {
  const part = percentOfUnits(spec.p, spec.n);
  if (part === null || !hasTwoPlaces(part) || !hasTwoPlaces(spec.n)) throw new Error('price: the amount is not an exact price');
  if (spec.p <= 0 || spec.p >= 100) throw new Error('price: p must be between 0 and 100');
}

export const discountBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateDiscount(difficulty, random);
  assertSoundPrice(spec);
  const { thing, p, n } = spec;
  const d = percentOfUnits(p, n)!;
  return amountAnswer({
    id: `g6ppd-${index}`,
    prompt: `discount ${thing} ${showUnits(n)} ${p}`,
    units: d,
    slips: [n - d, d * 10, d / 10, p * UNITS, n + d],
    random,
    difficulty,
    typedFrom: 'intermediate',
    money: true,
    payload: { promptKey: `${NS}.prompt.discount`, promptParams: { item: thingParam(thing), n: showUnits(n), p }, visual: { kind: 'none' }, explainKey: `${NS}.explain.discount`, explainParams: { n: showUnits(n), p, d: showUnits(d) } },
  });
});

/* ---------------------------------------------------------------- the price after a rise */

export function generateIncrease(difficulty: G6Difficulty, random: RandomSource): PriceSpec {
  const p = pick(random, difficulty === 'hard' ? [8, 12, 15, 16, 24, 35, 45, 60, 20, 30, 40, 75] : difficulty === 'basic' ? BASIC_P : INTERMEDIATE_P);
  return { thing: pick(random, THINGS), p, n: generatePrice(difficulty, p, random) };
}

export const increaseBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateIncrease(difficulty, random);
  assertSoundPrice(spec);
  const { thing, p, n } = spec;
  const d = percentOfUnits(p, n)!;
  return amountAnswer({
    id: `g6ppi-${index}`,
    prompt: `increase ${thing} ${showUnits(n)} ${p}`,
    units: n + d,
    slips: [d, n - d, n + d * 10, n + p * UNITS, (n * 11) / 10],
    random,
    difficulty,
    typedFrom: 'intermediate',
    money: true,
    payload: { promptKey: `${NS}.prompt.increase`, promptParams: { item: thingParam(thing), n: showUnits(n), p }, visual: { kind: 'none' }, explainKey: `${NS}.explain.increase`, explainParams: { n: showUnits(n), p, d: showUnits(d) } },
  });
});

/* ---------------------------------------------------------------- the final price */

export type FinalKind = 'discount' | 'increase' | 'twoDiscounts' | 'upThenDown';

export interface FinalSpec {
  kind: FinalKind;
  thing: Thing;
  p: number;
  /** The second percent, for the two-step kinds. */
  q: number;
  n: number;
}

/** The final price in thousandths, or null when a step is not exact. */
export function finalUnits(spec: FinalSpec): number | null {
  const signs: Record<FinalKind, [number, number | null]> = { discount: [-spec.p, null], increase: [spec.p, null], twoDiscounts: [-spec.p, -spec.q], upThenDown: [spec.p, -spec.q] };
  const [first, second] = signs[spec.kind];
  const one = changeUnits(spec.n, first);
  if (one === null) return null;
  return second === null ? one : changeUnits(one, second);
}

export function generateFinal(difficulty: G6Difficulty, random: RandomSource): FinalSpec {
  const thing = pick(random, THINGS);
  if (difficulty === 'hard') {
    for (let attempt = 0; attempt < 400; attempt += 1) {
      const kind: FinalKind = pick(random, ['twoDiscounts', 'upThenDown']);
      const p = pick(random, [10, 20, 25, 30, 40, 50]);
      const q = pick(random, [10, 20, 25, 50]);
      const spec = { kind, thing, p, q, n: pick(random, multiplesOf(20, 40, 400)) * UNITS };
      const result = finalUnits(spec);
      if (result !== null && hasTwoPlaces(result)) return spec;
    }
    return { kind: 'twoDiscounts', thing, p: 20, q: 10, n: 200 * UNITS };
  }
  const kind: FinalKind = difficulty === 'basic' ? 'discount' : pick(random, ['discount', 'increase']);
  const p = pick(random, percentsFor(difficulty));
  return { kind, thing, p, q: 0, n: generatePrice(difficulty, p, random) };
}

export function assertSoundFinal(spec: FinalSpec): void {
  const result = finalUnits(spec);
  if (result === null || !hasTwoPlaces(result) || !hasTwoPlaces(spec.n)) throw new Error('final: the final price is not exact');
  if (result <= 0) throw new Error('final: the price must stay positive');
}

export const finalBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateFinal(difficulty, random);
  assertSoundFinal(spec);
  const { kind, thing, p, q, n } = spec;
  const result = finalUnits(spec)!;
  const first = percentOfUnits(p, n)!;
  const slips =
    kind === 'discount'
      ? [first, n + first, n - p * UNITS, n - first * 10]
      : kind === 'increase'
        ? [first, n - first, n + p * UNITS, n + first * 10]
        : kind === 'twoDiscounts'
          ? [changeUnits(n, -(p + q)) ?? 0, n - percentOfUnits(p, n)! - percentOfUnits(q, n)!, n, first]
          : [n, changeUnits(n, p - q) ?? 0, changeUnits(n, -q) ?? 0, changeUnits(n, p) ?? 0];
  return amountAnswer({
    id: `g6ppf-${index}`,
    prompt: `final ${kind} ${thing} ${showUnits(n)} ${p} ${q}`,
    units: result,
    slips,
    random,
    difficulty,
    typedFrom: 'intermediate',
    money: true,
    payload: {
      promptKey: `${NS}.prompt.final.${kind}`,
      promptParams: { item: thingParam(thing), n: showUnits(n), p, q },
      visual: { kind: 'none' },
      explainKey: `${NS}.explain.final.${kind}`,
      explainParams: { n: showUnits(n), p, q, first: showUnits(changeUnits(n, kind === 'discount' || kind === 'twoDiscounts' ? -p : p)!) },
    },
  });
});

/* ---------------------------------------------------------------- the price before */

export interface BeforeSpec {
  kind: 'afterDiscount' | 'afterIncrease';
  thing: Thing;
  p: number;
  /** The price before the change: the answer, thousandths. */
  n: number;
}

/** The price after the change, thousandths, or null. */
export function afterUnits(spec: BeforeSpec): number | null {
  return changeUnits(spec.n, spec.kind === 'afterDiscount' ? -spec.p : spec.p);
}

export function generateBefore(difficulty: G6Difficulty, random: RandomSource): BeforeSpec {
  const thing = pick(random, THINGS);
  if (difficulty === 'basic') {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const p = pick(random, BASIC_P);
      const n = pick(random, multiplesOf(20, 40, 300));
      if ((n * (100 - p)) % 100 === 0) return { kind: 'afterDiscount', thing, p, n: n * UNITS };
    }
  }
  if (difficulty === 'intermediate') {
    const p = pick(random, [20, 25, 40, 60, 75, 30, 50]);
    const step = 100 / gcdOf(100 - p, 100);
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const n = step * randomInt(random, Math.ceil(20 / step), Math.max(Math.ceil(20 / step), Math.floor(300 / step)));
      if (n % 10 !== 0 || attempt === 39) return { kind: 'afterDiscount', thing, p, n: n * UNITS };
    }
  }
  return { kind: pick(random, ['afterDiscount', 'afterIncrease']), thing, p: pick(random, [5, 8, 12, 15, 18, 35, 45, 55, 60]), n: randomInt(random, 40, 400) * UNITS };
}

export function assertSoundBefore(spec: BeforeSpec): void {
  const after = afterUnits(spec);
  if (after === null || !hasTwoPlaces(after)) throw new Error('before: the price after the change is not exact');
  if (spec.n % UNITS !== 0) throw new Error('before: the price before is a whole number of shekels');
}

export const beforeBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateBefore(difficulty, random);
  assertSoundBefore(spec);
  const { kind, thing, p, n } = spec;
  const m = afterUnits(spec)!;
  const naive = changeUnits(m, kind === 'afterDiscount' ? p : -p);
  return amountAnswer({
    id: `g6ppb-${index}`,
    prompt: `before ${kind} ${thing} ${showUnits(m)} ${p}`,
    units: n,
    slips: [naive ?? 0, m + p * UNITS, m - p * UNITS, m * 2, m + (m - n)],
    random,
    difficulty,
    typedFrom: 'intermediate',
    money: true,
    payload: { promptKey: `${NS}.prompt.before.${kind}`, promptParams: { item: thingParam(thing), m: showUnits(m), p }, visual: { kind: 'none' }, explainKey: `${NS}.explain.before.${kind}`, explainParams: { m: showUnits(m), p, n: showUnits(n), rest: kind === 'afterDiscount' ? 100 - p : 100 + p } },
  });
});

/* ---------------------------------------------------------------- the better offer */

export interface Offer {
  n: number;
  p: number;
}

export interface CompareSpec {
  ask: 'save' | 'final';
  offers: Offer[];
}

const offerValue = (offer: Offer, ask: CompareSpec['ask']): number => (ask === 'save' ? (offer.p * offer.n) / 100 : offer.n - (offer.p * offer.n) / 100);

/** The best offer: the one that saves the most, or the one with the lowest final price. */
export function bestOffer(spec: CompareSpec): Offer {
  return spec.offers.reduce((best, offer) => {
    const better = spec.ask === 'save' ? offerValue(offer, 'save') > offerValue(best, 'save') : offerValue(offer, 'final') < offerValue(best, 'final');
    return better ? offer : best;
  });
}

export function generateCompare(difficulty: G6Difficulty, random: RandomSource): CompareSpec {
  const ask: CompareSpec['ask'] = difficulty === 'hard' ? 'final' : 'save';
  const count = difficulty === 'basic' ? 2 : 3;
  for (let attempt = 0; attempt < 600; attempt += 1) {
    const offers: Offer[] = [];
    while (offers.length < count) {
      const p = pick(random, [10, 15, 20, 25, 30, 40, 50, 60, 75]);
      const step = 100 / gcdOf(p, 100);
      const n = step * randomInt(random, Math.ceil(40 / step), Math.floor(400 / step));
      offers.push({ n, p });
    }
    const spec = { ask, offers };
    const values = offers.map((offer) => offerValue(offer, ask));
    if (new Set(values).size !== count || new Set(offers.map((offer) => offer.p)).size !== count || new Set(offers.map((offer) => offer.n)).size !== count) continue;
    const best = bestOffer(spec);
    const maxPercent = Math.max(...offers.map((offer) => offer.p));
    // the biggest percent should not always be the answer: the point is to work out the amounts
    if (best.p === maxPercent && random() < 0.6) continue;
    return spec;
  }
  return { ask, offers: [{ n: 80, p: 25 }, { n: 60, p: 40 }] };
}

export function assertSoundCompare(spec: CompareSpec): void {
  if (spec.offers.length < 2) throw new Error('compare: needs at least two offers');
  const values = spec.offers.map((offer) => {
    if ((offer.p * offer.n) % 100 !== 0) throw new Error('compare: the amount is not exact');
    return offerValue(offer, spec.ask);
  });
  if (new Set(values).size !== values.length) throw new Error('compare: two offers tie');
}

const offerText = (offer: Offer): string => `${offer.n} ${MINUS} ${offer.p}%`;

export const compareBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateCompare(difficulty, random);
  assertSoundCompare(spec);
  const best = bestOffer(spec);
  const answer = offerText(best);
  return makeChoice({
    id: `g6ppc-${index}`,
    prompt: `compare ${spec.ask} ${spec.offers.map(offerText).join(' | ')}`,
    answer,
    options: shuffledOptions(answer, spec.offers.filter((offer) => offer !== best).map(offerText), random),
    optionStyle: 'order',
    payload: {
      promptKey: `${NS}.prompt.compare.${spec.ask}`,
      visual: { kind: 'none' },
      explainKey: `${NS}.explain.compare.${spec.ask}`,
      explainParams: { amounts: spec.offers.map((offer) => `${offerValue(offer, spec.ask)}`).join(', ') },
    },
  });
});

/* ---------------------------------------------------------------- activities */

export const PROBLEMS_SKILLS = {
  discount: 'g6PpDiscount',
  increase: 'g6PpIncrease',
  final: 'g6PpFinal',
  before: 'g6PpBefore',
  compare: 'g6PpCompare',
} as const;

export const problemsActivities = [
  createG6Activity(PROBLEMS_SKILLS.discount, `${NS}.skills.${PROBLEMS_SKILLS.discount}`, discountBuilder),
  createG6Activity(PROBLEMS_SKILLS.increase, `${NS}.skills.${PROBLEMS_SKILLS.increase}`, increaseBuilder),
  createG6Activity(PROBLEMS_SKILLS.final, `${NS}.skills.${PROBLEMS_SKILLS.final}`, finalBuilder),
  createG6Activity(PROBLEMS_SKILLS.before, `${NS}.skills.${PROBLEMS_SKILLS.before}`, beforeBuilder),
  createG6Activity(PROBLEMS_SKILLS.compare, `${NS}.skills.${PROBLEMS_SKILLS.compare}`, compareBuilder),
];
