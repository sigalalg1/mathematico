import { MINUS, TIMES, builderFor, createG5Activity, entryOr, fmt, numericQuestion, pick, randomInt, textQuestion, type G5Builder, type RandomSource } from './common';
import type { G5Difficulty } from './types';

/**
 * Book 15 chapter A (pp. 6-9, "large numbers from a million: review and deepening") and the estimation that goes with
 * it: place value up to hundreds of millions, comparing and ordering with equal leading digits, rounding, and
 * estimating a sum, difference or product by rounding each number to its leading digit.
 * Book 13 (the "natural numbers A" part of the brief) is the fractions book: there is no scope to verify against it.
 */

const PLACE_NAMES = ['ones', 'tens', 'hundreds', 'thousands', 'tenThousands', 'hundredThousands', 'millions', 'tenMillions', 'hundredMillions'] as const;

/** A number of `digits` digits with no leading zero and at least one zero inside it from intermediate on. */
export function drawNumber(digits: number, difficulty: G5Difficulty, random: RandomSource): number {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    let value = randomInt(random, 10 ** (digits - 1), 10 ** digits - 1);
    if (difficulty === 'basic') value = Number(String(value).replace(/0/g, () => String(randomInt(random, 1, 9))));
    if (difficulty !== 'basic' && !String(value).slice(1).includes('0') && random() < 0.7) continue;
    return value;
  }
  return 10 ** (digits - 1) + 305;
}

function digitCount(difficulty: G5Difficulty, random: RandomSource): number {
  return difficulty === 'basic' ? randomInt(random, 6, 7) : difficulty === 'intermediate' ? randomInt(random, 7, 8) : randomInt(random, 8, 9);
}

// --- place value ----------------------------------------------------------------------------------------------------------------------------

export type PlaceKind = 'digitValue' | 'howMany' | 'expand' | 'missingPart';

export interface PlaceSpec {
  kind: PlaceKind;
  value: number;
  /** Place of the marked digit (0 = ones) or of the unit counted. */
  place: number;
  answer: number;
  parts: number[];
  missingIndex: number;
}

export function generatePlace(difficulty: G5Difficulty, random: RandomSource): PlaceSpec {
  const kinds: PlaceKind[] = difficulty === 'basic' ? ['digitValue', 'digitValue', 'expand'] : difficulty === 'intermediate' ? ['digitValue', 'howMany', 'expand', 'missingPart'] : ['digitValue', 'howMany', 'missingPart', 'missingPart'];
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const kind = pick(random, kinds);
    const digits = digitCount(difficulty, random);
    const value = drawNumber(digits, difficulty, random);
    const text = String(value);
    if (kind === 'digitValue') {
      const place = randomInt(random, 0, digits - 1);
      const digit = Number(text[digits - 1 - place]);
      if (digit === 0) continue;
      return { kind, value, place, answer: digit * 10 ** place, parts: [], missingIndex: -1 };
    }
    if (kind === 'howMany') {
      const place = pick(random, [3, 4, 5, 6]);
      if (digits - 1 < place) continue;
      return { kind, value, place, answer: Math.floor(value / 10 ** place), parts: [], missingIndex: -1 };
    }
    const parts = [...text].map((digit, position) => Number(digit) * 10 ** (digits - 1 - position)).filter((part) => part > 0);
    if (parts.length < 3 || parts.length > 5) continue;
    if (kind === 'expand') return { kind, value, place: 0, answer: value, parts, missingIndex: -1 };
    const missingIndex = randomInt(random, 0, parts.length - 1);
    return { kind, value, place: 0, answer: parts[missingIndex], parts, missingIndex };
  }
  return { kind: 'digitValue', value: 3_250_000, place: 5, answer: 200_000, parts: [], missingIndex: -1 };
}

export function assertSoundPlace(spec: PlaceSpec): void {
  if (spec.kind === 'digitValue') {
    const digit = Number(String(spec.value)[String(spec.value).length - 1 - spec.place]);
    if (digit * 10 ** spec.place !== spec.answer || digit === 0) throw new Error('place: wrong digit value');
  }
  if (spec.kind === 'howMany' && Math.floor(spec.value / 10 ** spec.place) !== spec.answer) throw new Error('place: wrong count');
  if (spec.kind === 'expand' || spec.kind === 'missingPart') {
    if (spec.parts.reduce((total, part) => total + part, 0) !== spec.value) throw new Error('place: parts do not add up');
    if (spec.kind === 'missingPart' && spec.parts[spec.missingIndex] !== spec.answer) throw new Error('place: wrong missing part');
  }
}

export const placeBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generatePlace(difficulty, random);
  assertSoundPlace(spec);
  const { kind, value, place, answer } = spec;
  const digits = String(value).length;
  if (kind === 'digitValue') {
    const digit = Number(String(value)[digits - 1 - place]);
    const options = [digit, digit * 10 ** Math.max(0, place - 1), digit * 10 ** (place + 1), digit * 10 ** Math.min(digits - 1, place + 2), place > 0 ? digit * 10 ** (place - 1) : digit * 10];
    return numericQuestion({
      id: `g5bp-${index}`,
      prompt: fmt(value),
      answer,
      wrong: options,
      range: { min: 1, max: 10 ** digits },
      random,
      payload: { promptKey: 'grade5N.big.q.digitValue', promptParams: { digit }, visual: { kind: 'groups', value, mark: place }, response: entryOr(difficulty, 'hard'), explainKey: 'grade5N.big.x.digitValue', explainParams: { digit, place: `i18n:grade5N.big.place.${PLACE_NAMES[place]}`, value: fmt(answer) } },
    });
  }
  if (kind === 'howMany') {
    return numericQuestion({
      id: `g5bp-${index}`,
      prompt: fmt(value),
      answer,
      wrong: [Math.floor(value / 10 ** (place + 1)), Math.floor(value / 10 ** (place - 1)), Number(String(value).slice(0, 2)), Math.floor(value / 10 ** place) + 1],
      range: { min: 1, max: value },
      random,
      payload: { promptKey: 'grade5N.big.q.howMany', promptParams: { unit: `i18n:grade5N.big.unit.${PLACE_NAMES[place]}` }, math: fmt(value), visual: { kind: 'none' }, response: entryOr(difficulty, 'hard'), explainKey: 'grade5N.big.x.howMany', explainParams: { unit: `i18n:grade5N.big.unit.${PLACE_NAMES[place]}`, value: fmt(answer) } },
    });
  }
  if (kind === 'expand') {
    const math = `${spec.parts.map(fmt).join(' + ')} = ?`;
    const swapped = spec.parts.map((part, position) => (position === 0 ? part * 10 : part)).reduce((a, b) => a + b, 0);
    return numericQuestion({
      id: `g5bp-${index}`,
      prompt: math,
      answer: value,
      wrong: [swapped, value + spec.parts[spec.parts.length - 1], value - spec.parts[0] + spec.parts[0] / 10, Number(String(value).replace(/0/g, '')) || value + 1, value * 10],
      range: { min: 1, max: 10 ** (digits + 1) },
      random,
      payload: { promptKey: 'grade5N.big.q.expand', math, response: entryOr(difficulty, 'hard'), explainKey: 'grade5N.big.x.expand', explainParams: { value: fmt(value) } },
    });
  }
  const shown = spec.parts.map((part, position) => (position === spec.missingIndex ? '?' : fmt(part))).join(' + ');
  const math = `${fmt(value)} = ${shown}`;
  return numericQuestion({
    id: `g5bp-${index}`,
    prompt: math,
    answer,
    wrong: [answer * 10, answer / 10, spec.parts[(spec.missingIndex + 1) % spec.parts.length], value - answer],
    range: { min: 1, max: value },
    random,
    payload: { promptKey: 'grade5N.big.q.missingPart', math, response: entryOr(difficulty, 'intermediate'), explainKey: 'grade5N.big.x.missingPart', explainParams: { value: fmt(answer) } },
  });
});

// --- comparing ---------------------------------------------------------------------------------------------------------------------------

export type CompareKind = 'sign' | 'extreme' | 'missingDigit';

export interface CompareSpec {
  kind: CompareKind;
  a: number;
  b: number;
  numbers: number[];
  which: 'largest' | 'smallest';
  /** For missingDigit: the number with a hidden digit, its position from the left, and the digits that work. */
  pattern: string;
  hiddenPosition: number;
  compareTo: number;
  sign: '<' | '>';
  working: number[];
}

/** A number that agrees with `base` except for one inner digit (or, sometimes, for one more or fewer digit). */
export function neighbour(base: number, random: RandomSource): number {
  const text = String(base);
  const position = randomInt(random, 1, text.length - 1);
  const digit = Number(text[position]);
  const next = (digit + randomInt(random, 1, 8)) % 10;
  return Number(text.slice(0, position) + String(next) + text.slice(position + 1));
}

/** Swaps two neighbouring digits (never the first, so the length is kept). */
export function swapAdjacent(base: number, random: RandomSource): number {
  const text = [...String(base)];
  const position = randomInt(random, 1, text.length - 2);
  [text[position], text[position + 1]] = [text[position + 1], text[position]];
  return Number(text.join(''));
}

export function generateCompare(difficulty: G5Difficulty, random: RandomSource): CompareSpec {
  const empty = { numbers: [], which: 'largest' as const, pattern: '', hiddenPosition: -1, compareTo: 0, sign: '>' as const, working: [] };
  const kinds: CompareKind[] = difficulty === 'basic' ? ['sign', 'sign', 'extreme'] : difficulty === 'intermediate' ? ['sign', 'extreme', 'missingDigit'] : ['sign', 'extreme', 'missingDigit', 'missingDigit'];
  const kind = pick(random, kinds);
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const digits = digitCount(difficulty, random);
    const base = drawNumber(digits, difficulty, random);
    if (kind === 'sign') {
      let other = random() < 0.1 && difficulty !== 'basic' ? base : neighbour(base, random);
      if (difficulty !== 'basic' && random() < 0.25) other = swapAdjacent(base, random);
      if (other === base && difficulty === 'basic') continue;
      return { ...empty, kind, a: base, b: other };
    }
    if (kind === 'extreme') {
      const set = new Set<number>([base]);
      while (set.size < 4) set.add(neighbour(base, random));
      const which = random() < 0.5 ? 'largest' : 'smallest';
      return { ...empty, kind, a: base, b: base, numbers: [...set], which };
    }
    const text = String(base);
    const hiddenPosition = randomInt(random, 1, digits - 2);
    const compareTo = neighbour(base, random);
    if (compareTo === base) continue;
    const sign: '<' | '>' = random() < 0.5 ? '<' : '>';
    const working: number[] = [];
    for (let digit = 0; digit <= 9; digit += 1) {
      const candidate = Number(text.slice(0, hiddenPosition) + String(digit) + text.slice(hiddenPosition + 1));
      if (String(candidate).length !== digits) continue;
      if (sign === '>' ? candidate > compareTo : candidate < compareTo) working.push(digit);
    }
    if (working.length < 1 || working.length > 9) continue;
    return { ...empty, kind, a: base, b: compareTo, pattern: text.slice(0, hiddenPosition) + '_' + text.slice(hiddenPosition + 1), hiddenPosition, compareTo, sign, working };
  }
  return { ...empty, kind: 'sign', a: 23_245_012, b: 23_045_012 };
}

export function assertSoundCompare(spec: CompareSpec): void {
  if (spec.kind === 'extreme') {
    if (new Set(spec.numbers).size !== 4) throw new Error('compare: four different numbers');
    if (spec.numbers.some((value) => String(value).length !== String(spec.a).length)) throw new Error('compare: same length');
  }
  if (spec.kind === 'missingDigit') {
    for (let digit = 0; digit <= 9; digit += 1) {
      const candidate = Number(spec.pattern.replace('_', String(digit)));
      const ok = String(candidate).length === spec.pattern.length && (spec.sign === '>' ? candidate > spec.compareTo : candidate < spec.compareTo);
      if (ok !== spec.working.includes(digit)) throw new Error('compare: wrong digit set');
    }
  }
}

export const compareBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateCompare(difficulty, random);
  assertSoundCompare(spec);
  if (spec.kind === 'sign') {
    const sign = spec.a < spec.b ? '<' : spec.a > spec.b ? '>' : '=';
    return textQuestion({
      id: `g5bc-${index}`,
      prompt: `${spec.a} ? ${spec.b}`,
      answer: sign,
      wrong: ['<', '=', '>'].filter((value) => value !== sign),
      howMany: 2,
      random,
      payload: { promptKey: 'grade5N.big.q.sign', math: `${fmt(spec.a)}  ?  ${fmt(spec.b)}`, optionStyle: 'compare', explainKey: 'grade5N.big.x.sign', explainParams: { a: fmt(spec.a), b: fmt(spec.b) } },
    });
  }
  if (spec.kind === 'extreme') {
    const answer = spec.which === 'largest' ? Math.max(...spec.numbers) : Math.min(...spec.numbers);
    return textQuestion({
      id: `g5bc-${index}`,
      prompt: spec.numbers.join(', '),
      answer: String(answer),
      wrong: spec.numbers.filter((value) => value !== answer).map(String),
      random,
      payload: { promptKey: `grade5N.big.q.${spec.which}`, visual: { kind: 'none' }, optionStyle: 'order', explainKey: 'grade5N.big.x.extreme', explainParams: { value: fmt(answer) } },
    });
  }
  const groupedPattern = groupPattern(spec.pattern);
  return numericQuestion({
    id: `g5bc-${index}`,
    prompt: `${spec.pattern} ${spec.sign} ${spec.compareTo}`,
    answer: spec.working.length,
    wrong: [spec.working.length + 1, spec.working.length - 1, 10 - spec.working.length, 9, spec.working.length + 2],
    range: { min: 0, max: 10 },
    random,
    payload: { promptKey: 'grade5N.big.q.missingDigit', math: `${groupedPattern}  ${spec.sign}  ${fmt(spec.compareTo)}`, response: entryOr(difficulty, 'hard'), explainKey: 'grade5N.big.x.missingDigit', explainParams: { digits: spec.working.join(', ') } },
  });
});

/** Groups the digits of a pattern with one hidden digit ("45398_05") in threes from the right. */
export function groupPattern(pattern: string): string {
  const chunks: string[] = [];
  for (let end = pattern.length; end > 0; end -= 3) chunks.unshift(pattern.slice(Math.max(0, end - 3), end));
  return chunks.join(',');
}

// --- rounding ----------------------------------------------------------------------------------------------------------------------------

export function roundTo(value: number, unit: number): number {
  return Math.floor((value + unit / 2) / unit) * unit;
}

export interface RoundSpec {
  value: number;
  unit: number;
  result: number;
}

export function generateRound(difficulty: G5Difficulty, random: RandomSource): RoundSpec {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const unit = difficulty === 'basic' ? pick(random, [1000, 10000]) : difficulty === 'intermediate' ? pick(random, [10000, 100000]) : pick(random, [100000, 1_000_000, 10000]);
    const digits = difficulty === 'basic' ? randomInt(random, 5, 6) : difficulty === 'intermediate' ? randomInt(random, 6, 7) : randomInt(random, 7, 9);
    const value = randomInt(random, 10 ** (digits - 1), 10 ** digits - 1);
    if (value < unit * 2) continue;
    // From intermediate on, some numbers sit exactly halfway.
    const half = difficulty !== 'basic' && random() < 0.2 ? Math.floor(value / unit) * unit + unit / 2 : value;
    return { value: half, unit, result: roundTo(half, unit) };
  }
  return { value: 345_678, unit: 10000, result: 350_000 };
}

export function assertSoundRound(spec: RoundSpec): void {
  if (spec.result % spec.unit !== 0 || Math.abs(spec.result - spec.value) > spec.unit / 2) throw new Error('round: not the nearest multiple');
  if (Math.abs(spec.result - spec.value) === spec.unit / 2 && spec.result < spec.value) throw new Error('round: halves go up');
}

export const roundBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateRound(difficulty, random);
  assertSoundRound(spec);
  const down = Math.floor(spec.value / spec.unit) * spec.unit;
  return numericQuestion({
    id: `g5br-${index}`,
    prompt: `${spec.value} ≈ ?`,
    answer: spec.result,
    wrong: [down === spec.result ? down + spec.unit : down, down + spec.unit, spec.result + spec.unit, spec.result - spec.unit, Math.floor(spec.value / (spec.unit * 10)) * spec.unit * 10, spec.result * 10],
    range: { min: 0, max: 10 ** 10 },
    random,
    payload: { promptKey: 'grade5N.big.q.round', promptParams: { unit: spec.unit }, math: fmt(spec.value), response: entryOr(difficulty, 'hard'), explainKey: 'grade5N.big.x.round', explainParams: { unit: spec.unit, result: fmt(spec.result) } },
  });
});

// --- estimating --------------------------------------------------------------------------------------------------------------------------

/** Rounds to the leading digit: 38,420 -> 40,000; 6,950 -> 7,000; 450 -> 500. */
export function roundLeading(value: number): number {
  const unit = 10 ** (String(value).length - 1);
  return roundTo(value, unit);
}

export interface EstimateSpec {
  a: number;
  b: number;
  op: '+' | '−' | '×';
  exact: number;
  estimate: number;
}

export function generateEstimate(difficulty: G5Difficulty, random: RandomSource): EstimateSpec {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const op = difficulty === 'basic' ? pick(random, ['+', '−'] as const) : difficulty === 'intermediate' ? pick(random, ['+', '−', '×'] as const) : pick(random, ['×', '×', '+', '−'] as const);
    let a: number;
    let b: number;
    if (op === '×') {
      a = difficulty === 'intermediate' ? randomInt(random, 120, 9999) : randomInt(random, 1200, 99999);
      b = difficulty === 'intermediate' ? randomInt(random, 2, 9) : randomInt(random, 12, 98);
    } else {
      const digits = difficulty === 'basic' ? randomInt(random, 4, 5) : difficulty === 'intermediate' ? randomInt(random, 5, 6) : randomInt(random, 6, 7);
      a = randomInt(random, 10 ** (digits - 1), 10 ** digits - 1);
      b = randomInt(random, 10 ** (digits - 2), 10 ** digits - 1);
    }
    if (op === '−' && a <= b) [a, b] = [b, a];
    if (a === b) continue;
    const ra = roundLeading(a);
    const rb = roundLeading(b);
    const estimate = op === '+' ? ra + rb : op === '−' ? ra - rb : ra * rb;
    const exact = op === '+' ? a + b : op === '−' ? a - b : a * b;
    if (estimate <= 0 || estimate === exact) continue;
    return { a, b, op, exact, estimate };
  }
  return { a: 38_420, b: 6_950, op: '+', exact: 45_370, estimate: 47_000 };
}

export function assertSoundEstimate(spec: EstimateSpec): void {
  const { a, b, op } = spec;
  const ra = roundLeading(a);
  const rb = roundLeading(b);
  const estimate = op === '+' ? ra + rb : op === '−' ? ra - rb : ra * rb;
  if (estimate !== spec.estimate || estimate <= 0) throw new Error('estimate: wrong estimate');
  if (spec.exact === spec.estimate) throw new Error('estimate: must differ from the exact value');
}

export const estimateBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateEstimate(difficulty, random);
  assertSoundEstimate(spec);
  const sign = spec.op === '×' ? TIMES : spec.op === '−' ? MINUS : '+';
  const math = `${fmt(spec.a)} ${sign} ${fmt(spec.b)}`;
  return numericQuestion({
    id: `g5be-${index}`,
    prompt: math,
    answer: spec.estimate,
    wrong: [spec.exact, spec.estimate * 10, Math.floor(spec.estimate / 10), spec.estimate + 10 ** (String(spec.estimate).length - 1), spec.estimate - 10 ** (String(spec.estimate).length - 2)],
    range: { min: 1, max: 10 ** 12 },
    random,
    payload: { promptKey: 'grade5N.big.q.estimate', math, response: entryOr(difficulty, 'hard'), explainKey: 'grade5N.big.x.estimate', explainParams: { a: fmt(roundLeading(spec.a)), b: fmt(roundLeading(spec.b)), sign, result: fmt(spec.estimate) } },
  });
});

export const BIG_SKILLS = ['g5BigPlace', 'g5BigCompare', 'g5BigRound', 'g5Estimate'] as const;
export const BIG_BUILDERS = { g5BigPlace: placeBuilder, g5BigCompare: compareBuilder, g5BigRound: roundBuilder, g5Estimate: estimateBuilder };
export const bigActivities = BIG_SKILLS.map((id) => createG5Activity(id, `grade5N.big.skills.${id}`, BIG_BUILDERS[id]));
