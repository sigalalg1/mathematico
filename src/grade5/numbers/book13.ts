import { MINUS, TIMES, builderFor, createG5Activity, entryOr, fmt, numericQuestion, pick, randomInt, textQuestion, type G5Builder, type RandomSource } from './common';
import { drawNumber } from './bigNumbers';
import type { G5Difficulty } from './types';

/**
 * Book 13, part "natural numbers A" (printed pp. 107-168): the decimal structure (p. 110-113, cards of 10 / 100 / 1,000 /
 * 1,000,000 and the exercise "3 x 1,000,000 + 2 x 100,000 + 4 x 100"), column addition and subtraction (pp. 121-123),
 * column multiplication (pp. 139-141) and comparison problems "k times", "more by" (pp. 165-166).
 */

// --- decimal structure ------------------------------------------------------------------------------------------------------

const POWER = (place: number): string => fmt(10 ** place);

export interface BuildSpec {
  value: number;
  parts: { digit: number; place: number }[];
}

export function partsOf(value: number): BuildSpec['parts'] {
  const text = String(value);
  return [...text].map((digit, position) => ({ digit: Number(digit), place: text.length - 1 - position })).filter((part) => part.digit > 0);
}

export function expressionOf(parts: BuildSpec['parts']): string {
  return parts.map((part) => (part.place === 0 ? String(part.digit) : `${part.digit} ${TIMES} ${POWER(part.place)}`)).join(' + ');
}

export function generateBuild(difficulty: G5Difficulty, random: RandomSource): BuildSpec {
  const digits = difficulty === 'basic' ? randomInt(random, 5, 6) : difficulty === 'intermediate' ? randomInt(random, 6, 7) : randomInt(random, 7, 9);
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const value = drawNumber(digits, difficulty === 'basic' ? 'intermediate' : difficulty, random);
    const parts = partsOf(value);
    if (parts.length >= 2 && parts.length <= 5) return { value, parts };
  }
  return { value: 3_200_400, parts: partsOf(3_200_400) };
}

export function assertSoundBuild(spec: BuildSpec): void {
  if (spec.parts.reduce((total, part) => total + part.digit * 10 ** part.place, 0) !== spec.value) throw new Error('build: parts do not make the number');
}

export const buildBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateBuild(difficulty, random);
  assertSoundBuild(spec);
  const { value, parts } = spec;
  if (difficulty !== 'basic' && random() < 0.4) {
    const answer = expressionOf(parts);
    const wrong = [
      expressionOf(parts.map((part, i) => (i === 0 && parts.length > 1 ? { ...part, place: part.place + 1 } : part))),
      expressionOf(parts.map((part, i) => (i === parts.length - 1 ? { ...part, place: part.place + 1 } : part))),
      expressionOf(parts.map((part) => ({ ...part, place: Math.max(0, part.place - 1) }))),
      expressionOf([...parts].reverse().map((part, i) => ({ ...part, place: parts[i].place }))),
    ];
    return textQuestion({
      id: `g5db-${index}`,
      prompt: fmt(value),
      answer,
      wrong,
      random,
      payload: { promptKey: 'grade5N.decimal.q.expr', math: fmt(value), visual: { kind: 'groups', value, mark: null }, optionStyle: 'order', explainKey: 'grade5N.decimal.x.expr', explainParams: { value: fmt(value) } },
    });
  }
  const math = `${expressionOf(parts)} = ?`;
  return numericQuestion({
    id: `g5db-${index}`,
    prompt: math,
    answer: value,
    wrong: [value * 10, Math.floor(value / 10), Number(parts.map((p) => p.digit).join('')), value + parts[0].digit * 10 ** parts[0].place, Number(String(value).replace(/0/g, ''))],
    range: { min: 1, max: value * 100 },
    random,
    payload: { promptKey: 'grade5N.decimal.q.build', math, response: entryOr(difficulty, 'intermediate'), explainKey: 'grade5N.decimal.x.build', explainParams: { value: fmt(value) } },
  });
});

export interface WhichSpec {
  digit: number;
  place: number;
  numbers: number[];
  correct: number;
}

const digitAt = (value: number, place: number): number => Math.floor(value / 10 ** place) % 10;

export function generateWhich(difficulty: G5Difficulty, random: RandomSource): WhichSpec {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const digits = difficulty === 'basic' ? randomInt(random, 4, 5) : difficulty === 'intermediate' ? randomInt(random, 5, 7) : randomInt(random, 6, 7);
    const place = randomInt(random, 2, Math.min(digits - 2, difficulty === 'basic' ? 3 : 5));
    const digit = randomInt(random, 2, 9);
    const numbers: number[] = [];
    const used = new Set<number>();
    const make = (hit: boolean): number => {
      for (let i = 0; i < 100; i += 1) {
        const value = drawNumber(digits, 'intermediate', random);
        if (hit !== (digitAt(value, place) === digit)) {
          // force the digit
          if (!hit) continue;
          const adjusted = value - digitAt(value, place) * 10 ** place + digit * 10 ** place;
          if (!used.has(adjusted)) return adjusted;
          continue;
        }
        if (!used.has(value)) return value;
      }
      return -1;
    };
    const correct = make(true);
    used.add(correct);
    numbers.push(correct);
    for (let i = 0; i < 3; i += 1) {
      let wrong = make(false);
      // a decoy: the same digit one place away
      if (i === 0 && random() < 0.8) {
        const alt = place + (random() < 0.5 ? 1 : -1);
        const stripped = correct - digit * 10 ** place + randomInt(random, 0, 9) * (10 ** place === 0 ? 1 : 10 ** place);
        wrong = stripped - digitAt(stripped, alt) * 10 ** alt + digit * 10 ** alt;
        if (digitAt(wrong, place) === digit || String(wrong).length !== digits || used.has(wrong)) wrong = make(false);
      }
      if (wrong < 0 || used.has(wrong)) break;
      used.add(wrong);
      numbers.push(wrong);
    }
    if (numbers.length !== 4 || numbers.some((n) => n < 0)) continue;
    return { digit, place, numbers: numbers.sort((a, b) => ((a * 7919) % 1009) - ((b * 7919) % 1009)), correct };
  }
  return { digit: 2, place: 2, numbers: [528_034, 4_290, 702_410, 3_904_200], correct: 3_904_200 };
}

export function assertSoundWhich(spec: WhichSpec): void {
  if (spec.numbers.filter((value) => digitAt(value, spec.place) === spec.digit).length !== 1) throw new Error('which: exactly one number has the digit in that place');
  if (digitAt(spec.correct, spec.place) !== spec.digit) throw new Error('which: wrong correct number');
  if (new Set(spec.numbers).size !== 4) throw new Error('which: four different numbers');
}

export const whichBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateWhich(difficulty, random);
  assertSoundWhich(spec);
  return textQuestion({
    id: `g5dw-${index}`,
    prompt: `${spec.digit} = ${spec.digit * 10 ** spec.place}`,
    answer: String(spec.correct),
    wrong: spec.numbers.filter((value) => value !== spec.correct).map(String),
    random,
    payload: { promptKey: 'grade5N.decimal.q.which', promptParams: { digit: spec.digit, value: spec.digit * 10 ** spec.place }, optionStyle: 'order', explainKey: 'grade5N.decimal.x.which', explainParams: { number: fmt(spec.correct), digit: spec.digit, value: fmt(spec.digit * 10 ** spec.place) } },
  });
});

export interface ChangeSpec {
  value: number;
  place: number;
  digit: number;
  mode: 'up' | 'down' | 'replace';
  replacement: number;
  next: number;
  /** Signed difference next - value. */
  difference: number;
  ask: 'number' | 'difference';
}

export function generateChange(difficulty: G5Difficulty, random: RandomSource): ChangeSpec {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const digits = difficulty === 'basic' ? randomInt(random, 5, 6) : randomInt(random, 6, 7);
    const value = randomInt(random, 10 ** (digits - 1), 10 ** digits - 1);
    const place = randomInt(random, 1, digits - 1);
    const digit = digitAt(value, place);
    const mode = difficulty === 'basic' ? pick(random, ['up', 'down'] as const) : pick(random, ['up', 'down', 'replace'] as const);
    let replacement: number;
    if (mode === 'up') {
      if (digit === 9) continue;
      replacement = digit + 1;
    } else if (mode === 'down') {
      if (digit === 0 || (place === digits - 1 && digit === 1)) continue;
      replacement = digit - 1;
    } else {
      replacement = randomInt(random, 1, 9);
      if (replacement === digit) continue;
    }
    const next = value + (replacement - digit) * 10 ** place;
    const ask = difficulty === 'hard' || random() < 0.4 ? 'difference' : 'number';
    return { value, place, digit, mode, replacement, next, difference: next - value, ask };
  }
  return { value: 125_437, place: 2, digit: 4, mode: 'up', replacement: 5, next: 125_537, difference: 100, ask: 'number' };
}

export function assertSoundChange(spec: ChangeSpec): void {
  if (digitAt(spec.next, spec.place) !== spec.replacement || spec.next - spec.value !== spec.difference) throw new Error('change: wrong new number');
  if (String(spec.next).length !== String(spec.value).length) throw new Error('change: the length must not change');
}

export const changeBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateChange(difficulty, random);
  assertSoundChange(spec);
  const unit = 10 ** spec.place;
  const answer = spec.ask === 'number' ? spec.next : Math.abs(spec.difference);
  const wrong =
    spec.ask === 'number'
      ? [spec.value + unit * 10, spec.value - unit, spec.value + unit, spec.next + unit, spec.value + spec.replacement * unit, spec.value - unit * 10]
      : [unit, unit * 10, Math.abs(spec.replacement - spec.digit), Math.abs(spec.difference) * 10, Math.floor(Math.abs(spec.difference) / 10)];
  return numericQuestion({
    id: `g5dc-${index}`,
    prompt: fmt(spec.value),
    answer,
    wrong,
    range: { min: 1, max: spec.value * 10 },
    random,
    payload: {
      promptKey: `grade5N.decimal.q.change.${spec.mode}`,
      promptParams: { place: `i18n:grade5N.big.place.${['ones', 'tens', 'hundreds', 'thousands', 'tenThousands', 'hundredThousands', 'millions'][spec.place]}`, digit: spec.replacement },
      math: fmt(spec.value),
      askKey: spec.ask === 'number' ? 'grade5N.decimal.q.askNumber' : spec.difference > 0 ? 'grade5N.decimal.q.askBigger' : 'grade5N.decimal.q.askSmaller',
      response: entryOr(difficulty, 'intermediate'),
      explainKey: 'grade5N.decimal.x.change',
      explainParams: { next: fmt(spec.next), difference: fmt(Math.abs(spec.difference)) },
    },
  });
});

export const DECIMAL_SKILLS = ['g5DecBuild', 'g5DecWhich', 'g5DecChange'] as const;
export const DECIMAL_BUILDERS = { g5DecBuild: buildBuilder, g5DecWhich: whichBuilder, g5DecChange: changeBuilder };
export const decimalActivities = DECIMAL_SKILLS.map((id) => createG5Activity(id, `grade5N.decimal.skills.${id}`, DECIMAL_BUILDERS[id]));

// --- column addition and subtraction ---------------------------------------------------------------------------------------------

export interface AddSpec {
  terms: number[];
  sum: number;
}

export function generateAdd(difficulty: G5Difficulty, random: RandomSource): AddSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const count = difficulty === 'basic' ? 2 : difficulty === 'intermediate' ? pick(random, [2, 3]) : pick(random, [3, 3, 2]);
    const maxDigits = difficulty === 'basic' ? 4 : difficulty === 'intermediate' ? 5 : 7;
    const terms = Array.from({ length: count }, () => {
      const length = randomInt(random, 3, maxDigits);
      return randomInt(random, 10 ** (length - 1), 10 ** length - 1);
    }).map((value) => (random() < 0.15 && difficulty !== 'basic' ? Math.max(10, Math.floor(value / 10) * 10) : value));
    const sum = terms.reduce((a, b) => a + b, 0);
    if (sum < 10 ** (difficulty === 'basic' ? 3 : 4) || sum >= 10 ** (maxDigits + 1)) continue;
    // at least one carry
    if (!carries(terms)) continue;
    return { terms, sum };
  }
  return { terms: [358, 794], sum: 1152 };
}

function carries(terms: number[]): boolean {
  let carry = 0;
  for (let place = 0; place < 9; place += 1) {
    const column = terms.reduce((total, term) => total + digitAt(term, place), 0) + carry;
    if (column >= 10) return true;
    carry = Math.floor(column / 10);
  }
  return false;
}

export function assertSoundAdd(spec: AddSpec): void {
  if (spec.terms.reduce((a, b) => a + b, 0) !== spec.sum || !carries(spec.terms)) throw new Error('add: sum or carry');
}

export const addBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateAdd(difficulty, random);
  assertSoundAdd(spec);
  const math = `${spec.terms.map(fmt).join(' + ')} = ?`;
  return numericQuestion({
    id: `g5ca-${index}`,
    prompt: math,
    answer: spec.sum,
    wrong: [spec.sum - 10, spec.sum + 10, spec.sum - 100, spec.sum + 100, spec.sum - 1000, spec.sum + 1, spec.sum - 1],
    range: { min: 1, max: spec.sum * 3 },
    random,
    payload: { promptKey: 'grade5N.colAddSub.q.add', math, response: entryOr(difficulty, 'intermediate'), explainKey: 'grade5N.colAddSub.x.add', explainParams: { sum: fmt(spec.sum) } },
  });
});

export interface SubSpec {
  a: number;
  b: number;
  difference: number;
}

function borrows(a: number, b: number): boolean {
  for (let place = 0; place < 9; place += 1) {
    if (digitAt(a, place) < digitAt(b, place)) return true;
  }
  return false;
}

export function generateSub(difficulty: G5Difficulty, random: RandomSource): SubSpec {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const digits = difficulty === 'basic' ? randomInt(random, 3, 4) : difficulty === 'intermediate' ? randomInt(random, 4, 5) : randomInt(random, 5, 7);
    const a = difficulty === 'hard' && random() < 0.5 ? drawNumber(digits, 'intermediate', random) : randomInt(random, 10 ** (digits - 1), 10 ** digits - 1);
    const low = 10 ** (randomInt(random, 2, digits) - 1);
    if (a - 1 < low) continue;
    const b = randomInt(random, low, a - 1);
    if (b < 10 || a - b < 1) continue;
    if (!borrows(a, b)) continue;
    return { a, b, difference: a - b };
  }
  return { a: 6726, b: 473, difference: 6253 };
}

export function assertSoundSub(spec: SubSpec): void {
  if (spec.a - spec.b !== spec.difference || spec.difference < 1 || !borrows(spec.a, spec.b)) throw new Error('sub: difference or borrow');
}

export const subBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateSub(difficulty, random);
  assertSoundSub(spec);
  const math = `${fmt(spec.a)} ${MINUS} ${fmt(spec.b)} = ?`;
  return numericQuestion({
    id: `g5cs-${index}`,
    prompt: math,
    answer: spec.difference,
    wrong: [spec.difference + 10, spec.difference - 10, spec.difference + 100, spec.difference - 100, spec.a + spec.b, spec.difference + 1000],
    range: { min: 1, max: spec.a + spec.b },
    random,
    payload: { promptKey: 'grade5N.colAddSub.q.sub', math, response: entryOr(difficulty, 'intermediate'), explainKey: 'grade5N.colAddSub.x.sub', explainParams: { difference: fmt(spec.difference) } },
  });
});

export interface MissingSpec {
  form: 'addend' | 'minuend' | 'subtrahend';
  known: number;
  result: number;
  answer: number;
}

export function generateAddMissing(difficulty: G5Difficulty, random: RandomSource): MissingSpec {
  const digits = difficulty === 'basic' ? randomInt(random, 3, 4) : difficulty === 'intermediate' ? randomInt(random, 4, 5) : randomInt(random, 5, 7);
  const x = randomInt(random, 10 ** (digits - 2), 10 ** digits - 1);
  const y = randomInt(random, 10 ** (digits - 2), 10 ** digits - 1);
  const form = pick(random, ['addend', 'minuend', 'subtrahend'] as const);
  if (form === 'addend') return { form, known: x, result: x + y, answer: y };
  if (form === 'minuend') return { form, known: y, result: x, answer: x + y };
  return { form, known: x + y, result: x, answer: y };
}

export function assertSoundAddMissing(spec: MissingSpec): void {
  const ok = spec.form === 'addend' ? spec.known + spec.answer === spec.result : spec.form === 'minuend' ? spec.answer - spec.known === spec.result : spec.known - spec.answer === spec.result;
  if (!ok || spec.answer < 1 || spec.result < 1) throw new Error('missing: wrong');
}

export const addMissingBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateAddMissing(difficulty, random);
  assertSoundAddMissing(spec);
  const math = spec.form === 'addend' ? `${fmt(spec.known)} + ? = ${fmt(spec.result)}` : spec.form === 'minuend' ? `? ${MINUS} ${fmt(spec.known)} = ${fmt(spec.result)}` : `${fmt(spec.known)} ${MINUS} ? = ${fmt(spec.result)}`;
  return numericQuestion({
    id: `g5cm-${index}`,
    prompt: math,
    answer: spec.answer,
    wrong: [spec.known + spec.result, Math.abs(spec.known - spec.result), spec.answer + 10, spec.answer - 10, spec.answer + 100],
    range: { min: 1, max: (spec.known + spec.result) * 2 },
    random,
    payload: { promptKey: 'grade5N.colAddSub.q.missing', math, response: entryOr(difficulty, 'intermediate'), explainKey: `grade5N.colAddSub.x.missing.${spec.form}`, explainParams: { answer: fmt(spec.answer) } },
  });
});

export const ADDSUB_SKILLS = ['g5ColAdd', 'g5ColSub', 'g5ColMissing'] as const;
export const ADDSUB_BUILDERS = { g5ColAdd: addBuilder, g5ColSub: subBuilder, g5ColMissing: addMissingBuilder };
export const addSubActivities = ADDSUB_SKILLS.map((id) => createG5Activity(id, `grade5N.colAddSub.skills.${id}`, ADDSUB_BUILDERS[id]));

// --- column multiplication -------------------------------------------------------------------------------------------------------

export interface MulSpec {
  a: number;
  b: number;
  product: number;
}

export function generateMul(difficulty: G5Difficulty, random: RandomSource): MulSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    let a: number;
    let b: number;
    if (difficulty === 'basic') {
      a = randomInt(random, 100, 999);
      b = randomInt(random, 2, 9);
    } else if (difficulty === 'intermediate') {
      a = pick(random, [randomInt(random, 1000, 2999), randomInt(random, 30, 99), randomInt(random, 100, 599)]);
      b = a >= 1000 ? randomInt(random, 2, 9) : randomInt(random, 11, 49);
    } else {
      a = pick(random, [randomInt(random, 100, 999), randomInt(random, 1000, 9999), randomInt(random, 300, 399)]);
      b = pick(random, [randomInt(random, 12, 99), 40, 20, 30, randomInt(random, 21, 49)]);
      if (a >= 1000 && b >= 20 && random() < 0.5) b = randomInt(random, 2, 9);
    }
    const product = a * b;
    if (product < 1000 || product > 999_999) continue;
    return { a, b, product };
  }
  return { a: 3542, b: 3, product: 10626 };
}

export function assertSoundMul(spec: MulSpec): void {
  if (spec.a * spec.b !== spec.product) throw new Error('mul: wrong product');
}

export const colMulBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateMul(difficulty, random);
  assertSoundMul(spec);
  const { a, b, product } = spec;
  const math = `${fmt(a)} ${TIMES} ${b} = ?`;
  const lastTen = Math.floor(b / 10) * 10;
  return numericQuestion({
    id: `g5cx-${index}`,
    prompt: math,
    answer: product,
    wrong: [product + 10, product - 10, product + 100, product - 100, a * (b % 10) + a * lastTen * 10 || product * 10, product * 10, Math.floor(product / 10)],
    range: { min: 1, max: product * 11 },
    random,
    payload: { promptKey: 'grade5N.colMul.q.mul', math, response: entryOr(difficulty, 'intermediate'), explainKey: 'grade5N.colMul.x.mul', explainParams: { product: fmt(product) } },
  });
});

export const mulPickBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateMul(difficulty === 'basic' ? 'basic' : 'intermediate', random);
  assertSoundMul(spec);
  const { a, b, product } = spec;
  const wrong = [product * 10, Math.floor(product / 10), product + (product % 10 === 9 ? -1 : 1), product + (product % 10 === 0 ? 2 : -(product % 10)) + 7, product - 1000 > 0 ? product - 1000 : product + 1000, product + 10 ** String(product).length / 10];
  const distinct = [...new Set(wrong)].filter((value) => value !== product && value > 0);
  return textQuestion({
    id: `g5cp-${index}`,
    prompt: `${a} × ${b}`,
    answer: String(product),
    wrong: distinct.map(String),
    random,
    payload: { promptKey: 'grade5N.colMul.q.pick', math: `${fmt(a)} ${TIMES} ${b}`, explainKey: 'grade5N.colMul.x.pick', explainParams: { rough: fmt(Math.round(a / 10 ** (String(a).length - 1)) * 10 ** (String(a).length - 1) * b), product: fmt(product) } },
  });
});

export interface SplitSpec {
  n: number;
  a: number;
  b: number;
  product: number;
}

export function generateSplit(difficulty: G5Difficulty, random: RandomSource): SplitSpec {
  const pairs: [number, number][] = [[2, 9], [3, 6], [3, 4], [2, 6], [4, 5], [6, 5], [2, 7], [3, 8]];
  const [a, b] = pick(random, pairs);
  const n = difficulty === 'basic' ? randomInt(random, 11, 99) : difficulty === 'intermediate' ? randomInt(random, 100, 499) : randomInt(random, 300, 2499);
  return { n, a, b, product: n * a * b };
}

export function assertSoundSplit(spec: SplitSpec): void {
  if (spec.n * spec.a * spec.b !== spec.product) throw new Error('split: wrong product');
}

export const splitBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateSplit(difficulty, random);
  assertSoundSplit(spec);
  const math = `${fmt(spec.n)} ${TIMES} ${spec.a} ${TIMES} ${spec.b} = ?`;
  return numericQuestion({
    id: `g5cl-${index}`,
    prompt: math,
    answer: spec.product,
    wrong: [spec.n * (spec.a + spec.b), spec.product + spec.n, spec.n * spec.a, spec.product * 10, spec.product - spec.n],
    range: { min: 1, max: spec.product * 10 },
    random,
    payload: { promptKey: 'grade5N.colMul.q.split', math, math2: `${fmt(spec.n)} ${TIMES} ${spec.a * spec.b} = ?`, response: entryOr(difficulty, 'intermediate'), explainKey: 'grade5N.colMul.x.split', explainParams: { single: spec.a * spec.b, product: fmt(spec.product) } },
  });
});

export const MUL_SKILLS = ['g5ColMul', 'g5ColMulPick', 'g5MulSplit'] as const;
export const MUL_BUILDERS = { g5ColMul: colMulBuilder, g5ColMulPick: mulPickBuilder, g5MulSplit: splitBuilder };
export const colMulActivities = MUL_SKILLS.map((id) => createG5Activity(id, `grade5N.colMul.skills.${id}`, MUL_BUILDERS[id]));

// --- comparison problems -----------------------------------------------------------------------------------------------------------------

export type Relation = 'more' | 'less' | 'times' | 'timesLess';

export interface PairSpec {
  relation: Relation;
  amount: number;
  pairs: [number, number][];
  correct: number;
}

/** True when the pair (a, b) satisfies the relation "A is <relation> by <amount> than B". */
export function holds(relation: Relation, amount: number, a: number, b: number): boolean {
  switch (relation) {
    case 'more':
      return a - b === amount;
    case 'less':
      return b - a === amount;
    case 'times':
      return a === b * amount;
    case 'timesLess':
      return b === a * amount;
  }
}

export function generatePairs(difficulty: G5Difficulty, random: RandomSource): PairSpec {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const relation = pick(random, difficulty === 'basic' ? (['more', 'times'] as const) : (['more', 'less', 'times', 'timesLess'] as const));
    const amount = relation === 'more' || relation === 'less' ? randomInt(random, 3, difficulty === 'hard' ? 40 : 24) : randomInt(random, 2, difficulty === 'hard' ? 12 : 9);
    const hi = difficulty === 'basic' ? 20 : difficulty === 'intermediate' ? 60 : 99;
    const base = randomInt(random, 2, Math.max(3, Math.floor(hi / (relation === 'times' || relation === 'timesLess' ? amount : 1))));
    let correct: [number, number];
    switch (relation) {
      case 'more':
        correct = [base + amount, base];
        break;
      case 'less':
        correct = [base, base + amount];
        break;
      case 'times':
        correct = [base * amount, base];
        break;
      case 'timesLess':
        correct = [base, base * amount];
        break;
    }
    const wrong: [number, number][] = [
      [correct[1], correct[0]],
      relation === 'more' || relation === 'less' ? [correct[0] + 1, correct[1]] : [correct[0] + amount, correct[1]],
      relation === 'more' || relation === 'less' ? [correct[0] * 1, correct[1] + 2] : [correct[0], correct[1] + 1],
      relation === 'times' || relation === 'timesLess' ? [correct[0] + correct[1], correct[1]] : [correct[0] * 2, correct[1] * 2],
    ];
    const set = [correct, ...wrong];
    const keys = new Set(set.map((pair) => pair.join(',')));
    if (keys.size !== 5 || set.some((pair) => pair[0] < 1 || pair[1] < 1)) continue;
    const options = [correct, ...wrong.filter((pair) => !holds(relation, amount, pair[0], pair[1])).slice(0, 3)];
    if (options.length !== 4) continue;
    const pairs = options.map((pair, i) => ({ pair, key: ((i + 1) * 7 + base) % 11 })).sort((x, y) => x.key - y.key).map((entry) => entry.pair);
    return { relation, amount, pairs, correct: pairs.findIndex((pair) => pair[0] === correct[0] && pair[1] === correct[1]) };
  }
  return { relation: 'more', amount: 5, pairs: [[25, 20], [20, 25], [26, 20], [30, 24]], correct: 0 };
}

export function assertSoundPairs(spec: PairSpec): void {
  const matching = spec.pairs.filter((pair) => holds(spec.relation, spec.amount, pair[0], pair[1]));
  if (matching.length !== 1 || !holds(spec.relation, spec.amount, spec.pairs[spec.correct][0], spec.pairs[spec.correct][1])) throw new Error('pairs: exactly one pair must fit');
  if (new Set(spec.pairs.map((pair) => pair.join(','))).size !== 4) throw new Error('pairs: four different pairs');
}

export const pairsBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generatePairs(difficulty, random);
  assertSoundPairs(spec);
  const labels = spec.pairs.map((pair) => `(${pair[0]}, ${pair[1]})`);
  return textQuestion({
    id: `g5cr-${index}`,
    prompt: `${spec.relation} ${spec.amount}`,
    answer: labels[spec.correct],
    wrong: labels.filter((_, i) => i !== spec.correct),
    random,
    payload: { promptKey: `grade5N.compare.q.pairs.${spec.relation}`, promptParams: { amount: spec.amount }, optionStyle: 'order', explainKey: `grade5N.compare.x.pairs.${spec.relation}`, explainParams: { pair: labels[spec.correct], amount: spec.amount } },
  });
});

export interface CompareStory {
  key: string;
  params: Record<string, number>;
  answer: number;
  slips: number[];
  steps: 1 | 2;
}

type StoryMaker = (difficulty: G5Difficulty, random: RandomSource) => CompareStory;

const scale = (difficulty: G5Difficulty, random: RandomSource, a: [number, number], b: [number, number], c: [number, number]): number => {
  const [lo, hi] = difficulty === 'basic' ? a : difficulty === 'intermediate' ? b : c;
  return randomInt(random, lo, hi);
};

const horseGoat: StoryMaker = (d, r) => {
  const k = scale(d, r, [2, 5], [5, 11], [6, 12]);
  const goat = scale(d, r, [10, 60], [30, 90], [40, 140]);
  const horse = goat * k;
  return { key: 'horseGoat', params: { horse, k }, answer: goat, slips: [horse - k, horse * k, horse + k], steps: 1 };
};
const dogSheep: StoryMaker = (d, r) => {
  const dog = scale(d, r, [10, 40], [30, 90], [100, 400]);
  const diff = scale(d, r, [3, 12], [5, 29], [20, 99]);
  return { key: 'dogSheep', params: { dog, diff }, answer: dog + diff, slips: [dog - diff, diff, dog * diff], steps: 1 };
};
const boxApples: StoryMaker = (d, r) => {
  const k = scale(d, r, [2, 5], [3, 9], [6, 12]);
  const lemons = scale(d, r, [10, 40], [20, 80], [50, 250]);
  const apples = lemons * k;
  return { key: 'boxApples', params: { apples, k }, answer: lemons, slips: [apples - k, apples * k, apples + k], steps: 1 };
};
const feedWeek: StoryMaker = (d, r) => {
  const k = scale(d, r, [2, 5], [5, 20], [11, 55]);
  const feed = scale(d, r, [5, 15], [10, 40], [20, 80]);
  const weight = feed * k;
  return { key: 'feedWeek', params: { weight, k }, answer: feed * 7, slips: [feed, weight * 7, weight / k], steps: 2 };
};
const gooseRabbit: StoryMaker = (d, r) => {
  const k = scale(d, r, [2, 4], [3, 6], [4, 9]);
  const rabbit = scale(d, r, [2, 6], [3, 12], [5, 25]);
  const diff = rabbit * (k - 1);
  return { key: 'gooseRabbit', params: { k, diff }, answer: rabbit * k, slips: [rabbit, diff, diff * k], steps: 2 };
};
const trainBus: StoryMaker = (d, r) => {
  const k = scale(d, r, [2, 4], [3, 6], [5, 9]);
  const base = scale(d, r, [12, 40], [20, 90], [50, 190]);
  const diff = randomInt(r, 3, base - 1);
  const first = base * k;
  return { key: 'trainBus', params: { first, k, diff }, answer: base - diff, slips: [base, first - diff, base + diff], steps: 2 };
};

const STORIES: Record<G5Difficulty, StoryMaker[]> = {
  basic: [horseGoat, dogSheep, boxApples],
  intermediate: [horseGoat, dogSheep, boxApples, feedWeek, gooseRabbit],
  hard: [feedWeek, gooseRabbit, trainBus, horseGoat, boxApples],
};

export function generateCompareStory(difficulty: G5Difficulty, random: RandomSource): CompareStory {
  return pick(random, STORIES[difficulty])(difficulty, random);
}

/** Recomputes the answer from the printed numbers only. */
export function checkCompareStory(story: CompareStory): number {
  const p = story.params;
  switch (story.key) {
    case 'horseGoat':
      return p.horse / p.k;
    case 'dogSheep':
      return p.dog + p.diff;
    case 'boxApples':
      return p.apples / p.k;
    case 'feedWeek':
      return (p.weight / p.k) * 7;
    case 'gooseRabbit':
      return (p.diff / (p.k - 1)) * p.k;
    case 'trainBus': {
      return p.first / p.k - p.diff;
    }
    default:
      throw new Error(`compare: unknown story ${story.key}`);
  }
}

export const storyBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const story = generateCompareStory(difficulty, random);
  return numericQuestion({
    id: `g5cs2-${index}`,
    prompt: story.key,
    answer: story.answer,
    wrong: [...story.slips, story.answer + 1, story.answer - 1, story.answer + 10],
    range: { min: 1, max: Math.max(story.answer * 6, 100) },
    random,
    payload: {
      promptKey: `grade5N.compare.s.${story.key}`,
      promptParams: story.params,
      askKey: `grade5N.compare.q.ask.${story.key}`,
      response: entryOr(difficulty, 'intermediate'),
      explainKey: `grade5N.compare.x.story.${story.key}`,
      explainParams: { ...story.params, answer: story.answer },
    },
  });
});

export const COMPARE_SKILLS = ['g5CmpPairs', 'g5CmpStory'] as const;
export const COMPARE_BUILDERS = { g5CmpPairs: pairsBuilder, g5CmpStory: storyBuilder };
export const compareProblemActivities = COMPARE_SKILLS.map((id) => createG5Activity(id, `grade5N.compare.skills.${id}`, COMPARE_BUILDERS[id]));
