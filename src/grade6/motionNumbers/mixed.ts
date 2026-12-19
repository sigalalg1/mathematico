import { builderFor, createG6Activity, decimalAnswer, gcdOf, makeChoice, pick, randomInt, shuffledOptions, showUnits, UNITS, type G6Builder, type G6Difficulty, type RandomSource } from './common';

/**
 * Topic `grade6MixedNumbers`: whole numbers, decimals and fractions together. Putting numbers of different kinds in order,
 * calculating with a fraction and a decimal, seeing what the brackets change, and finding the missing number. Every number is
 * an exact number of thousandths (a fraction only with a denominator that divides 1,000), so no answer ever rounds.
 */

export const NS = 'grade6MotionNumbers.mixed';

export type NumKind = 'whole' | 'dec' | 'frac' | 'mixed';

export interface Num {
  kind: NumKind;
  /** The value in thousandths. */
  units: number;
  /** How it is written: `3`, `0.75`, `3/4` or `1 3/4`. */
  text: string;
}

const DENOMINATORS = { basic: [2, 4, 5, 10], intermediate: [2, 4, 5, 8, 10, 20, 25], hard: [2, 4, 5, 8, 10, 20, 25, 40, 50] } as const;

export const whole = (v: number): Num => ({ kind: 'whole', units: v * UNITS, text: String(v) });
export const decimal = (units: number): Num => ({ kind: 'dec', units, text: showUnits(units) });
export function fraction(n: number, d: number, w = 0): Num {
  const units = ((w * d + n) * UNITS) / d;
  if (!Number.isInteger(units) || n >= d || gcdOf(n, d) !== 1) throw new Error('fraction: a proper fraction in lowest terms with an exact decimal value');
  return { kind: w > 0 ? 'mixed' : 'frac', units, text: w > 0 ? `${w} ${n}/${d}` : `${n}/${d}` };
}

/** A decimal with `places` places (not a whole number, last digit not zero). */
function drawDecimal(random: RandomSource, places: number, lo: number, hi: number): Num {
  const step = 10 ** (3 - places);
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const units = randomInt(random, lo * 10 ** places + 1, hi * 10 ** places) * step;
    if (units % UNITS !== 0 && units % (step * 10) !== 0) return decimal(units);
  }
  return decimal(lo * UNITS + step);
}

function drawFraction(random: RandomSource, denominators: readonly number[], withWhole = false): Num {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const d = pick(random, denominators);
    const n = randomInt(random, 1, d - 1);
    if (gcdOf(n, d) === 1) return fraction(n, d, withWhole ? randomInt(random, 1, 4) : 0);
  }
  return fraction(1, 2, withWhole ? 1 : 0);
}

/* ---------------------------------------------------------------- put in order */

export interface OrderSpec {
  numbers: Num[];
}

export function generateOrder(difficulty: G6Difficulty, random: RandomSource): OrderSpec {
  const count = difficulty === 'hard' ? 4 : 3;
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const numbers: Num[] = [];
    for (let i = 0; i < count; i += 1) {
      if (difficulty === 'basic') numbers.push(i === 0 ? whole(randomInt(random, 1, 4)) : drawDecimal(random, 1, 0, 4));
      else if (difficulty === 'intermediate') numbers.push(i === 0 ? drawFraction(random, DENOMINATORS.intermediate) : i === 1 ? drawDecimal(random, 2, 0, 1) : pick(random, [drawFraction(random, DENOMINATORS.intermediate), drawDecimal(random, 1, 0, 1)]));
      else numbers.push([drawFraction(random, DENOMINATORS.hard, true), drawDecimal(random, 2, 1, 4), drawFraction(random, DENOMINATORS.hard), whole(randomInt(random, 1, 4))][i]);
    }
    const values = numbers.map((num) => num.units);
    if (new Set(values).size === count && new Set(numbers.map((num) => num.text)).size === count) return { numbers };
  }
  return { numbers: [whole(1), decimal(1500), fraction(3, 4)] };
}

export function assertSoundOrder(spec: OrderSpec): void {
  if (spec.numbers.length < 3 || new Set(spec.numbers.map((num) => num.units)).size !== spec.numbers.length) throw new Error('order: distinct values');
}

const ordered = (numbers: Num[]): Num[] => [...numbers].sort((a, b) => a.units - b.units);
const joined = (numbers: Num[]): string => numbers.map((num) => num.text).join(' < ');

/** Four distinct orders of the numbers: the right one, and three others (the numbers listed as given, reversed, shuffled). */
export function orderOptions(numbers: Num[], random: RandomSource): { answer: string; options: string[] } {
  const answer = joined(ordered(numbers));
  const wrong: string[] = [];
  const take = (list: Num[]) => {
    const text = joined(list);
    if (text !== answer && !wrong.includes(text) && wrong.length < 3) wrong.push(text);
  };
  take(numbers);
  take([...ordered(numbers)].reverse());
  take(numbers.map((num) => ({ ...num })).sort((a, b) => a.text.localeCompare(b.text)));
  for (let attempt = 0; attempt < 100 && wrong.length < 3; attempt += 1) take([...numbers].sort(() => random() - 0.5));
  return { answer, options: shuffledOptions(answer, wrong, random) };
}

export const orderBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateOrder(difficulty, random);
  assertSoundOrder(spec);
  const { answer, options } = orderOptions(spec.numbers, random);
  return makeChoice({
    id: `g6mno-${index}`,
    prompt: `order ${spec.numbers.map((num) => num.text).join(' , ')}`,
    answer,
    options,
    optionStyle: 'order',
    payload: { promptKey: `${NS}.prompt.order`, math: spec.numbers.map((num) => num.text).join('   '), visual: { kind: 'none' }, explainKey: `${NS}.explain.order` },
  });
});

/* ---------------------------------------------------------------- calculate with a fraction and a decimal */

export type Op = '+' | '−' | '×';

export interface EvalSpec {
  a: Num;
  op: Op;
  b: Num;
  /** Hard level: a third term after a second operator `op2` (+ or −). */
  op2?: '+' | '−';
  c?: Num;
}

const apply = (op: Op, x: number, y: number): number | null => {
  if (op === '+') return x + y;
  if (op === '−') return x >= y ? x - y : null;
  return (x * y) % UNITS === 0 ? (x * y) / UNITS : null;
};

/** The value in thousandths, or null when a step is not exact or would be negative. */
export function valueOf(spec: EvalSpec): number | null {
  const first = apply(spec.op, spec.a.units, spec.b.units);
  if (first === null || !spec.op2 || !spec.c) return first;
  return apply(spec.op2, first, spec.c.units);
}

export function generateEval(difficulty: G6Difficulty, random: RandomSource): EvalSpec {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    let spec: EvalSpec;
    if (difficulty === 'basic') spec = { a: drawFraction(random, DENOMINATORS.basic), op: '+', b: drawDecimal(random, 1, 0, 3) };
    else if (difficulty === 'intermediate') {
      const op = pick(random, ['+', '−', '×'] as const);
      spec = { a: drawFraction(random, DENOMINATORS.intermediate), op, b: op === '×' ? pick(random, [whole(randomInt(random, 2, 9)), drawDecimal(random, 1, 0, 9)]) : drawDecimal(random, pick(random, [1, 2]), 0, 4) };
    } else {
      spec = { a: drawFraction(random, DENOMINATORS.intermediate, true), op: pick(random, ['+', '−'] as const), b: drawDecimal(random, 2, 0, 3), op2: pick(random, ['+', '−'] as const), c: pick(random, [whole(randomInt(random, 1, 3)), drawDecimal(random, 1, 0, 3)]) };
    }
    const value = valueOf(spec);
    if (value !== null && value > 0 && (difficulty !== 'basic' || value < 6 * UNITS)) {
      if (spec.op === '×' && spec.a.units === value) continue;
      return spec;
    }
  }
  return { a: fraction(1, 2), op: '+', b: decimal(300) };
}

export function assertSoundEval(spec: EvalSpec): void {
  const value = valueOf(spec);
  if (value === null || value <= 0) throw new Error('eval: an exact positive value');
  if (spec.a.kind === 'dec' || spec.a.kind === 'whole') throw new Error('eval: starts with a fraction');
}

export const evalText = (spec: EvalSpec): string => `${spec.a.text} ${spec.op} ${spec.b.text}${spec.op2 && spec.c ? ` ${spec.op2} ${spec.c.text}` : ''}`;

export const evalBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateEval(difficulty, random);
  assertSoundEval(spec);
  const value = valueOf(spec)!;
  const first = apply(spec.op, spec.a.units, spec.b.units)!;
  return decimalAnswer({
    id: `g6mne-${index}`,
    prompt: `eval ${evalText(spec)}`,
    units: value,
    slips: [value + 100, value - 100, value + 10, value - 10, value * 10, value / 10, first, value + 1000, value - 1000],
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.eval`, math: `${evalText(spec)} = ?`, visual: { kind: 'none' }, explainKey: `${NS}.explain.eval` },
  });
});

/* ---------------------------------------------------------------- what the brackets change */

export interface ParensSpec {
  a: Num;
  b: Num;
  c: Num;
  /** Which of the four forms has the value asked about. */
  target: number;
}

/** The four forms of three numbers: a + b x c, (a + b) x c, a x b + c and a x (b + c). */
export function parensValues(a: number, b: number, c: number): (number | null)[] {
  const mul = (x: number, y: number): number | null => ((x * y) % UNITS === 0 ? (x * y) / UNITS : null);
  const bc = mul(b, c);
  const ab = mul(a, b);
  const sumAB = mul(a + b, c);
  const sumBC = mul(a, b + c);
  return [bc === null ? null : a + bc, sumAB, ab === null ? null : ab + c, sumBC];
}

export const parensTexts = (a: Num, b: Num, c: Num): string[] => [`${a.text} + ${b.text} × ${c.text}`, `(${a.text} + ${b.text}) × ${c.text}`, `${a.text} × ${b.text} + ${c.text}`, `${a.text} × (${b.text} + ${c.text})`];

export function generateParens(difficulty: G6Difficulty, random: RandomSource): ParensSpec {
  for (let attempt = 0; attempt < 800; attempt += 1) {
    const draw = (): Num => {
      if (difficulty === 'basic') return pick(random, [whole(randomInt(random, 2, 9)), drawDecimal(random, 1, 0, 5)]);
      if (difficulty === 'intermediate') return pick(random, [whole(randomInt(random, 2, 6)), drawDecimal(random, 1, 0, 5), drawFraction(random, DENOMINATORS.basic)]);
      return pick(random, [drawFraction(random, DENOMINATORS.intermediate), drawDecimal(random, pick(random, [1, 2]), 0, 4), whole(randomInt(random, 2, 6))]);
    };
    const a = draw();
    const b = draw();
    const c = draw();
    const values = parensValues(a.units, b.units, c.units);
    if (values.some((value) => value === null) || new Set(values).size !== 4) continue;
    if (new Set([a.text, b.text, c.text]).size < 3) continue;
    if (difficulty !== 'hard' && [a, b, c].some((num) => num.units > 9 * UNITS)) continue;
    return { a, b, c, target: randomInt(random, 0, 3) };
  }
  return { a: whole(2), b: decimal(500), c: whole(4), target: 0 };
}

export function assertSoundParens(spec: ParensSpec): void {
  const values = parensValues(spec.a.units, spec.b.units, spec.c.units);
  if (values.some((value) => value === null)) throw new Error('parens: every form is exact');
  if (new Set(values).size !== 4) throw new Error('parens: the four forms have four different values');
  if (spec.target < 0 || spec.target > 3) throw new Error('parens: a target form');
}

export const parensBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateParens(difficulty, random);
  assertSoundParens(spec);
  const { a, b, c, target } = spec;
  const texts = parensTexts(a, b, c);
  const value = parensValues(a.units, b.units, c.units)[target]!;
  const answer = texts[target];
  return makeChoice({
    id: `g6mnp-${index}`,
    prompt: `parens ${a.text} , ${b.text} , ${c.text} ${target}`,
    answer,
    options: shuffledOptions(answer, texts.filter((text) => text !== answer), random),
    optionStyle: 'order',
    payload: { promptKey: `${NS}.prompt.parens`, math: showUnits(value), visual: { kind: 'none' }, explainKey: `${NS}.explain.parens` },
  });
});

/* ---------------------------------------------------------------- the missing number */

export type MissingKind = 'add' | 'sub' | 'mul' | 'div';

export interface MissingSpec {
  kind: MissingKind;
  x: Num;
  /** The missing number, thousandths. */
  y: number;
}

/** The result z in thousandths, or null when it is not exact (`add`: x + y, `sub`: x - y, `mul`: x * y, `div`: y / x). */
export function resultOf(spec: MissingSpec): number | null {
  if (spec.kind === 'add') return spec.x.units + spec.y;
  if (spec.kind === 'sub') return spec.x.units > spec.y ? spec.x.units - spec.y : null;
  if (spec.kind === 'mul') return (spec.x.units * spec.y) % UNITS === 0 ? (spec.x.units * spec.y) / UNITS : null;
  return (spec.y * UNITS) % spec.x.units === 0 ? (spec.y * UNITS) / spec.x.units : null;
}

export function generateMissing(difficulty: G6Difficulty, random: RandomSource): MissingSpec {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const kind: MissingKind = difficulty === 'hard' ? pick(random, ['mul', 'div'] as const) : difficulty === 'basic' ? pick(random, ['add', 'sub'] as const) : pick(random, ['add', 'sub', 'add'] as const);
    const x = difficulty === 'hard' ? pick(random, [drawFraction(random, DENOMINATORS.intermediate), drawDecimal(random, 1, 0, 9), whole(randomInt(random, 2, 12))]) : drawFraction(random, DENOMINATORS[difficulty === 'basic' ? 'basic' : 'intermediate'], difficulty === 'intermediate' && random() < 0.4);
    const y = difficulty === 'hard' ? pick(random, [drawDecimal(random, 1, 0, 9), drawDecimal(random, 2, 0, 5)]).units : drawDecimal(random, difficulty === 'basic' ? 1 : pick(random, [1, 2]), 0, 4).units;
    const spec: MissingSpec = { kind, x, y };
    const z = resultOf(spec);
    if (z !== null && z > 0 && z <= 999 * UNITS && z !== y) return spec;
  }
  return { kind: 'add', x: fraction(1, 2), y: 300 };
}

export function assertSoundMissing(spec: MissingSpec): void {
  const z = resultOf(spec);
  if (z === null || z <= 0 || spec.y <= 0) throw new Error('missing: an exact positive result and missing number');
}

const OPS: Record<MissingKind, (x: string, z: string) => string> = {
  add: (x, z) => `${x} + ? = ${z}`,
  sub: (x, z) => `${x} − ? = ${z}`,
  mul: (x, z) => `${x} × ? = ${z}`,
  div: (x, z) => `${x} ÷ ? = ${z}`,
};

/** `? ÷ x = z` has the missing number first, so it is shown the other way round. */
export const missingMath = (spec: MissingSpec, z: number): string => (spec.kind === 'div' ? `? ÷ ${spec.x.text} = ${showUnits(z)}` : OPS[spec.kind](spec.x.text, showUnits(z)));

export const missingBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateMissing(difficulty, random);
  assertSoundMissing(spec);
  const z = resultOf(spec)!;
  return decimalAnswer({
    id: `g6mnm-${index}`,
    prompt: `missing ${spec.kind} ${spec.x.text} ${showUnits(spec.y)}`,
    units: spec.y,
    slips: [z + spec.x.units, Math.abs(z - spec.x.units), spec.y + 100, spec.y - 100, spec.y * 10, spec.y / 10, z],
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.missing`, math: missingMath(spec, z), visual: { kind: 'none' }, explainKey: `${NS}.explain.missing.${spec.kind}` },
  });
});

/* ---------------------------------------------------------------- activities */

export const MIXED_SKILLS = {
  order: 'g6MnOrder',
  eval: 'g6MnEval',
  parens: 'g6MnParens',
  missing: 'g6MnMissing',
} as const;

export const mixedActivities = [
  createG6Activity(MIXED_SKILLS.order, `${NS}.skills.${MIXED_SKILLS.order}`, orderBuilder),
  createG6Activity(MIXED_SKILLS.eval, `${NS}.skills.${MIXED_SKILLS.eval}`, evalBuilder),
  createG6Activity(MIXED_SKILLS.parens, `${NS}.skills.${MIXED_SKILLS.parens}`, parensBuilder),
  createG6Activity(MIXED_SKILLS.missing, `${NS}.skills.${MIXED_SKILLS.missing}`, missingBuilder),
];
