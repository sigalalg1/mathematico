import { shuffle } from '../../utils/shuffle';
import { compare, fmtFrac, fmtMixed, frac, lcm, toMixed, type Frac } from './frac';
import { drawBase } from './equal';
import { builderFor, createG5Activity, makeQuestion, numericQuestion, pick, randomInt, shuffledOptions, type G5Builder, type RandomSource } from './common';
import type { G5Difficulty } from './types';

/**
 * A common denominator of two fractions (a common multiple of the denominators), comparing
 * fractions and mixed numbers with different denominators, and ordering fractions.
 */

const SIGN = { '-1': '<', '0': '=', '1': '>' } as const;
export const signOf = (a: Frac, b: Frac): '<' | '=' | '>' => SIGN[String(compare(a, b)) as '-1' | '0' | '1'];

/** Two different denominators: basic one is a multiple of the other, then any pair with a small common multiple. */
export function drawDenominators(difficulty: G5Difficulty, random: RandomSource): [number, number] {
  if (difficulty === 'basic') {
    const small = randomInt(random, 2, 6);
    const factor = randomInt(random, 2, 3);
    return random() < 0.5 ? [small, small * factor] : [small * factor, small];
  }
  const max = difficulty === 'intermediate' ? 10 : 12;
  const cap = difficulty === 'intermediate' ? 36 : 72;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const b = randomInt(random, 2, max);
    const d = randomInt(random, 2, max);
    if (b !== d && lcm(b, d) <= cap && (difficulty === 'hard' || lcm(b, d) > Math.max(b, d) || random() < 0.2)) return [b, d];
  }
  return [4, 6];
}

/* ---------------------------------------------------------------- common denominator */

export type CommonKind = 'isCommon' | 'pickCommon' | 'smallest' | 'rewrite';

export interface CommonSpec {
  kind: CommonKind;
  a: Frac;
  b: Frac;
  /** The denominator asked about (isCommon / rewrite), or the smallest common denominator. */
  denominator: number;
  isCommon: boolean;
  /** rewrite: which of the two fractions has the question mark. */
  hidden: 0 | 1;
}

export function generateCommon(difficulty: G5Difficulty, random: RandomSource): CommonSpec {
  const kind = pick(random, difficulty === 'basic' ? (['isCommon', 'pickCommon', 'rewrite'] as const) : (['isCommon', 'pickCommon', 'smallest', 'rewrite'] as const));
  const [d1, d2] = drawDenominators(difficulty, random);
  const a = drawBase(random, d1, d1);
  const b = drawBase(random, d2, d2);
  const least = lcm(d1, d2);
  let denominator = least;
  let isCommon = true;
  if (kind === 'isCommon') {
    isCommon = random() < 0.5;
    if (isCommon) denominator = least * randomInt(random, 1, difficulty === 'basic' ? 2 : 3);
    else {
      // a multiple of only one of the denominators, or a number close to a real common multiple
      const candidates = [d1 * randomInt(random, 2, 5), d2 * randomInt(random, 2, 5), least + randomInt(random, 1, 3), least * 2 - 1].filter((value) => value % d1 !== 0 || value % d2 !== 0);
      denominator = pick(random, candidates);
    }
  } else if (kind === 'rewrite') {
    denominator = least * (difficulty === 'hard' && random() < 0.4 ? 2 : 1);
  }
  // rewrite: never ask about a fraction that already has the target denominator (it would be compared to itself).
  let hidden: 0 | 1 = random() < 0.5 ? 0 : 1;
  if (kind === 'rewrite') {
    if (a.d === denominator) hidden = 1;
    else if (b.d === denominator) hidden = 0;
  }
  return { kind, a, b, denominator, isCommon, hidden };
}

export function assertSoundCommon(spec: CommonSpec): void {
  const common = spec.denominator % spec.a.d === 0 && spec.denominator % spec.b.d === 0;
  if (spec.kind === 'isCommon' && common !== spec.isCommon) throw new Error('common: wrong flag');
  if (spec.kind === 'smallest' && spec.denominator !== lcm(spec.a.d, spec.b.d)) throw new Error('common: not the smallest');
  if (spec.kind === 'rewrite' && !common) throw new Error('common: rewrite needs a common denominator');
  if (spec.kind === 'rewrite' && (spec.hidden === 0 ? spec.a : spec.b).d === spec.denominator) throw new Error('common: rewrite asks about a fraction already in the denominator');
  if (spec.a.d === spec.b.d) throw new Error('common: denominators must differ');
}

export const commonBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateCommon(difficulty, random);
  assertSoundCommon(spec);
  const { a, b, denominator } = spec;
  const id = `g5cd-${index}`;
  const pair = `${fmtFrac(a)} , ${fmtFrac(b)}`;
  if (spec.kind === 'isCommon') {
    return makeQuestion({
      id,
      prompt: `isCommon ${pair} ${denominator}`,
      answer: spec.isCommon ? 'yes' : 'no',
      options: ['yes', 'no'],
      payload: { promptKey: 'grade5Fractions.compare.prompt.isCommon', promptParams: { d: denominator }, math: pair, visual: { kind: 'none' }, response: 'choice', optionStyle: 'yesno', explainKey: 'grade5Fractions.compare.explain.isCommon' },
    });
  }
  if (spec.kind === 'smallest') {
    return numericQuestion({
      id,
      prompt: `smallest ${pair}`,
      answer: denominator,
      wrong: [a.d * b.d, a.d + b.d, Math.max(a.d, b.d), denominator * 2],
      range: { min: 2, max: 150 },
      typed: difficulty === 'hard',
      random,
      payload: { promptKey: 'grade5Fractions.compare.prompt.smallest', math: pair, visual: { kind: 'none' }, explainKey: 'grade5Fractions.compare.explain.smallest' },
    });
  }
  if (spec.kind === 'rewrite') {
    const target = spec.hidden === 0 ? a : b;
    const other = spec.hidden === 0 ? b : a;
    const factor = denominator / target.d;
    const otherFactor = denominator / other.d;
    // A fraction already in the target denominator is shown as it is, not as "5/12 = 5/12".
    const shownOther = otherFactor === 1 ? fmtFrac(other) : `${fmtFrac(other)} = ${other.n * otherFactor}/${denominator}`;
    const asked = `${fmtFrac(target)} = ?/${denominator}`;
    return numericQuestion({
      id,
      prompt: `rewrite ${asked}`,
      answer: target.n * factor,
      wrong: [target.n + factor, target.n * factor + 1, target.n * factor - 1, target.n + (denominator - target.d)],
      range: { min: 1, max: 200 },
      typed: difficulty !== 'basic',
      random,
      payload: { promptKey: 'grade5Fractions.compare.prompt.rewrite', promptParams: { d: denominator }, math: spec.hidden === 0 ? asked : shownOther, math2: spec.hidden === 0 ? shownOther : asked, visual: { kind: 'none' }, explainKey: 'grade5Fractions.compare.explain.rewrite' },
    });
  }
  const options = new Set<string>([String(denominator)]);
  const slips = [Math.max(a.d, b.d) * randomInt(random, 2, 4) + 1, a.d + b.d, a.d * randomInt(random, 2, 5), b.d * randomInt(random, 2, 5), denominator + 1, denominator - 1];
  for (const slip of slips) {
    if (options.size < 4 && slip > 1 && !(slip % a.d === 0 && slip % b.d === 0)) options.add(String(slip));
  }
  for (let extra = 1; options.size < 4; extra += 1) if (!((denominator + extra) % a.d === 0 && (denominator + extra) % b.d === 0)) options.add(String(denominator + extra));
  return makeQuestion({
    id,
    prompt: `pickCommon ${pair}`,
    answer: String(denominator),
    options: shuffledOptions(String(denominator), [...options].filter((value) => value !== String(denominator)), random),
    payload: { promptKey: 'grade5Fractions.compare.prompt.pickCommon', math: pair, visual: { kind: 'none' }, response: 'choice', optionStyle: 'text', explainKey: 'grade5Fractions.compare.explain.pickCommon' },
  });
});

/* ---------------------------------------------------------------- comparing */

export interface CompareSpec {
  mixed: boolean;
  /** For mixed numbers `whole` is the shared or different whole part. */
  a: Frac;
  b: Frac;
  wholeA: number;
  wholeB: number;
  answer: '<' | '=' | '>';
}

function value(spec: { a: Frac; wholeA: number }): Frac {
  return { n: spec.wholeA * spec.a.d + spec.a.n, d: spec.a.d };
}

export function generateCompare(difficulty: G5Difficulty, random: RandomSource): CompareSpec {
  const mixed = difficulty === 'hard' && random() < 0.5;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const [d1, d2] = drawDenominators(difficulty, random);
    const a = drawBase(random, d1, d1);
    let b = drawBase(random, d2, d2);
    if (difficulty !== 'basic' && random() < 0.2) {
      const k = lcm(d1, d2) / d1;
      b = frac(a.n * k, a.d * k); // equal fractions
    }
    const wholeA = mixed ? randomInt(random, 1, 3) : 0;
    const wholeB = mixed ? (random() < 0.7 ? wholeA : randomInt(random, 1, 3)) : 0;
    const spec = { mixed, a, b, wholeA, wholeB };
    const answer = signOf(value(spec), value({ a: b, wholeA: wholeB }));
    if (difficulty === 'basic' && answer === '=') continue;
    return { ...spec, answer };
  }
  return { mixed: false, a: frac(1, 2), b: frac(1, 3), wholeA: 0, wholeB: 0, answer: '>' };
}

export function assertSoundCompare(spec: CompareSpec): void {
  const left = value(spec);
  const right = value({ a: spec.b, wholeA: spec.wholeB });
  if (signOf(left, right) !== spec.answer) throw new Error('compare: wrong sign');
  if (spec.a.n >= spec.a.d || spec.b.n >= spec.b.d) throw new Error('compare: fraction parts are proper');
}

export const compareBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateCompare(difficulty, random);
  assertSoundCompare(spec);
  const left = spec.mixed ? fmtMixed({ w: spec.wholeA, n: spec.a.n, d: spec.a.d }) : fmtFrac(spec.a);
  const right = spec.mixed ? fmtMixed({ w: spec.wholeB, n: spec.b.n, d: spec.b.d }) : fmtFrac(spec.b);
  const picture = difficulty === 'basic' && !spec.mixed;
  return makeQuestion({
    id: `g5cp-${index}`,
    prompt: `${left} ? ${right}`,
    answer: spec.answer,
    options: ['<', '=', '>'],
    payload: {
      promptKey: spec.mixed ? 'grade5Fractions.compare.prompt.signMixed' : 'grade5Fractions.compare.prompt.sign',
      math: `${left} ? ${right}`,
      visual: picture ? { kind: 'barPair', a: { parts: spec.a.d, shaded: spec.a.n }, b: { parts: spec.b.d, shaded: spec.b.n } } : { kind: 'none' },
      response: 'choice',
      optionStyle: 'sign',
      explainKey: spec.mixed ? 'grade5Fractions.compare.explain.signMixed' : 'grade5Fractions.compare.explain.sign',
    },
  });
});

/* ---------------------------------------------------------------- ordering */

export interface OrderSpec {
  /** Three different values in the order they are shown (not sorted). */
  items: Frac[];
  mixedForm: boolean;
}

export function generateOrder(difficulty: G5Difficulty, random: RandomSource): OrderSpec {
  const pool = difficulty === 'basic' ? [2, 3, 4, 6, 8, 12] : difficulty === 'intermediate' ? [2, 3, 4, 5, 6, 8, 9, 10, 12] : [3, 4, 5, 6, 8, 10, 12, 15, 16, 20];
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const ds = shuffle(pool, random).slice(0, 3);
    const common = ds.reduce((acc, d) => lcm(acc, d), 1);
    if (common > (difficulty === 'basic' ? 24 : difficulty === 'intermediate' ? 36 : 60)) continue;
    const items = ds.map((d) => drawBase(random, d, d, difficulty === 'hard'));
    const values = new Set(items.map((f) => (f.n * common) / f.d));
    if (values.size === 3) return { items, mixedForm: difficulty === 'hard' };
  }
  return { items: [frac(1, 2), frac(1, 3), frac(3, 4)], mixedForm: false };
}

export function assertSoundOrder(spec: OrderSpec): void {
  const [a, b, c] = spec.items;
  if (compare(a, b) === 0 || compare(a, c) === 0 || compare(b, c) === 0) throw new Error('order: values must differ');
}

const asText = (f: Frac, mixedForm: boolean): string => (mixedForm && f.n >= f.d ? fmtMixed(toMixed(f)) : fmtFrac(f));

export const orderBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateOrder(difficulty, random);
  assertSoundOrder(spec);
  const sorted = [...spec.items].sort(compare);
  const text = (f: Frac) => asText(f, spec.mixedForm);
  const answer = sorted.map(text).join(' < ');
  const [a, b, c] = sorted;
  const wrongs = [[a, c, b], [b, a, c], [c, b, a], [b, c, a], [c, a, b]].map((order) => order.map(text).join(' < '));
  return makeQuestion({
    id: `g5or-${index}`,
    prompt: `order ${spec.items.map(text).join(' ')}`,
    answer,
    options: shuffledOptions(answer, wrongs.slice(0, 3), random),
    payload: { promptKey: 'grade5Fractions.compare.prompt.order', math: spec.items.map(text).join(' , '), visual: { kind: 'none' }, response: 'choice', optionStyle: 'order', explainKey: 'grade5Fractions.compare.explain.order' },
  });
});

export const COMPARE_SKILLS = { common: 'g5CommonDenominator', compare: 'g5CompareFractions', order: 'g5OrderFractions' } as const;

export const compareActivities = [
  createG5Activity(COMPARE_SKILLS.common, `grade5Fractions.compare.skills.${COMPARE_SKILLS.common}`, commonBuilder),
  createG5Activity(COMPARE_SKILLS.compare, `grade5Fractions.compare.skills.${COMPARE_SKILLS.compare}`, compareBuilder),
  createG5Activity(COMPARE_SKILLS.order, `grade5Fractions.compare.skills.${COMPARE_SKILLS.order}`, orderBuilder),
];
