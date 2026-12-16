import { builderFor, createG5Activity, entryOr, numericQuestion, pick, randomInt, textQuestion, type G5Builder, type RandomSource } from './common';
import type { G5Difficulty } from './types';

/**
 * Book 14 pp. 115-126: Roman numerals. I, V, X (1, 5, 10) and L, C, D, M (50, 100, 500, 1,000); the values are added
 * from left to right unless a smaller symbol stands before a larger one, then it is subtracted (IV, IX, XL, XC, CD, CM).
 * Only the standard spelling is used (99 is XCIX), numbers 1 to 3,999.
 */

const TABLE: [number, string][] = [
  [1000, 'M'],
  [900, 'CM'],
  [500, 'D'],
  [400, 'CD'],
  [100, 'C'],
  [90, 'XC'],
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

export function toRoman(value: number): string {
  if (!Number.isInteger(value) || value < 1 || value > 3999) throw new Error(`roman: ${value} is outside 1..3999`);
  let rest = value;
  let text = '';
  for (const [amount, symbol] of TABLE) {
    while (rest >= amount) {
      text += symbol;
      rest -= amount;
    }
  }
  return text;
}

const SYMBOL_VALUE: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };

/** Reads a Roman numeral; null when it is not spelled in the standard way. */
export function fromRoman(text: string): number | null {
  if (!/^[IVXLCDM]+$/.test(text)) return null;
  let total = 0;
  for (let i = 0; i < text.length; i += 1) {
    const current = SYMBOL_VALUE[text[i]];
    const next = SYMBOL_VALUE[text[i + 1]] ?? 0;
    total += current < next ? -current : current;
  }
  return total >= 1 && total <= 3999 && toRoman(total) === text ? total : null;
}

function rangeOf(difficulty: G5Difficulty): [number, number] {
  return difficulty === 'basic' ? [2, 39] : difficulty === 'intermediate' ? [40, 399] : [400, 3999];
}

function numeralFor(difficulty: G5Difficulty, random: RandomSource): number {
  const [lo, hi] = rangeOf(difficulty);
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const value = randomInt(random, lo, hi);
    // Prefer numbers that exercise the subtractive forms and a mix of symbols.
    if (/IV|IX|XL|XC|CD|CM/.test(toRoman(value)) || random() < 0.45) return value;
  }
  return randomInt(random, lo, hi);
}

/** Valid numerals of nearby numbers: the plausible slips. */
export function nearbyRomans(value: number, random: RandomSource, howMany = 6): string[] {
  const offsets = [1, -1, 2, -2, 5, -5, 10, -10, 4, -4, 50, -50, 100, -100, 9, -9];
  const start = randomInt(random, 0, 3);
  const out: string[] = [];
  for (let i = 0; i < offsets.length && out.length < howMany; i += 1) {
    const candidate = value + offsets[(i + start) % offsets.length];
    if (candidate >= 1 && candidate <= 3999 && candidate !== value) out.push(toRoman(candidate));
  }
  return out;
}

// --- reading --------------------------------------------------------------------------------------------------------------------------

export const readBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const value = numeralFor(difficulty, random);
  const text = toRoman(value);
  const parts = text.match(/CM|CD|XC|XL|IX|IV|[MDCLXVI]/g) ?? [];
  return numericQuestion({
    id: `g5rr-${index}`,
    prompt: text,
    answer: value,
    wrong: [value + 2, value - 2, value + 10, value - 10, value + 1, value - 1, parts.reduce((total, symbol) => total + (SYMBOL_VALUE[symbol[0]] ?? 0), 0) + (parts.length > 3 ? 1 : 0)],
    range: { min: 1, max: 4100 },
    random,
    payload: { promptKey: 'grade5N.roman.q.read', math: text, optionStyle: 'roman', response: entryOr(difficulty, 'hard'), explainKey: 'grade5N.roman.x.read', explainParams: { numeral: text, parts: parts.join(' + '), value } },
  });
});

// --- writing --------------------------------------------------------------------------------------------------------------------------

export const writeBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const value = numeralFor(difficulty, random);
  const text = toRoman(value);
  return textQuestion({
    id: `g5rw-${index}`,
    prompt: String(value),
    answer: text,
    wrong: nearbyRomans(value, random),
    random,
    payload: { promptKey: 'grade5N.roman.q.write', math: String(value), optionStyle: 'roman', explainKey: 'grade5N.roman.x.write', explainParams: { numeral: text, value } },
  });
});

// --- calculating ------------------------------------------------------------------------------------------------------------------------

export interface RomanCalcSpec {
  a: number;
  b: number;
  op: '+' | '−' | '×' | ':';
  result: number;
}

export function generateRomanCalc(difficulty: G5Difficulty, random: RandomSource): RomanCalcSpec {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const op = difficulty === 'basic' ? pick(random, ['+', '+', '−'] as const) : difficulty === 'intermediate' ? pick(random, ['+', '−', '×'] as const) : pick(random, ['+', '−', '×', ':'] as const);
    const cap = difficulty === 'basic' ? 20 : difficulty === 'intermediate' ? 200 : 2000;
    let a = randomInt(random, 2, cap);
    let b = randomInt(random, 2, op === '×' || op === ':' ? (difficulty === 'hard' ? 20 : 9) : cap);
    if (op === ':') a = b * randomInt(random, 2, difficulty === 'hard' ? 99 : 9);
    if (op === '−' && b >= a) [a, b] = [b, a];
    const result = op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : a / b;
    if (!Number.isInteger(result) || result < 1 || result > 3999 || a === b) continue;
    if (difficulty === 'basic' && result > 39) continue;
    return { a, b, op, result };
  }
  return { a: 9, b: 12, op: '+', result: 21 };
}

export function assertSoundRomanCalc(spec: RomanCalcSpec): void {
  const { a, b, op, result } = spec;
  const real = op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : a / b;
  if (real !== result || result < 1 || result > 3999 || fromRoman(toRoman(result)) !== result) throw new Error('roman calc: wrong result or out of range');
}

export const calcBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateRomanCalc(difficulty, random);
  assertSoundRomanCalc(spec);
  const math = `${toRoman(spec.a)} ${spec.op} ${toRoman(spec.b)}`;
  return textQuestion({
    id: `g5rc-${index}`,
    prompt: math,
    answer: toRoman(spec.result),
    wrong: nearbyRomans(spec.result, random),
    random,
    payload: { promptKey: 'grade5N.roman.q.calc', math: `${math} = ?`, math2: `${spec.a} ${spec.op} ${spec.b}`, optionStyle: 'roman', explainKey: 'grade5N.roman.x.calc', explainParams: { exercise: `${spec.a} ${spec.op} ${spec.b} = ${spec.result}`, numeral: toRoman(spec.result) } },
  });
});

// --- sequences ------------------------------------------------------------------------------------------------------------------------------

export interface RomanSeqSpec {
  terms: number[];
  hiddenIndex: number;
  step: number;
}

export function generateRomanSeq(difficulty: G5Difficulty, random: RandomSource): RomanSeqSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const step = difficulty === 'basic' ? randomInt(random, 2, 5) : difficulty === 'intermediate' ? pick(random, [5, 10, 20, 25, 50]) : pick(random, [50, 100, 150, 250, 400, 500]);
    const length = difficulty === 'basic' ? 5 : 6;
    const start = randomInt(random, 1, difficulty === 'basic' ? 15 : difficulty === 'intermediate' ? 100 : 800);
    const terms = Array.from({ length }, (_, i) => start + i * step);
    if (terms[length - 1] > (difficulty === 'basic' ? 39 : 3999)) continue;
    return { terms, hiddenIndex: randomInt(random, 1, length - 2), step };
  }
  return { terms: [4, 8, 12, 16, 20], hiddenIndex: 3, step: 4 };
}

export function assertSoundRomanSeq(spec: RomanSeqSpec): void {
  for (let i = 1; i < spec.terms.length; i += 1) if (spec.terms[i] - spec.terms[i - 1] !== spec.step) throw new Error('roman seq: not an equal step');
  if (spec.hiddenIndex < 1 || spec.hiddenIndex > spec.terms.length - 2) throw new Error('roman seq: the hidden term must be inside the run');
}

export const seqBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateRomanSeq(difficulty, random);
  assertSoundRomanSeq(spec);
  const hidden = spec.terms[spec.hiddenIndex];
  const shown = spec.terms.map((term, position) => (position === spec.hiddenIndex ? null : toRoman(term)));
  return textQuestion({
    id: `g5rs-${index}`,
    prompt: shown.map((value) => value ?? '?').join(', '),
    answer: toRoman(hidden),
    wrong: [hidden + spec.step, hidden - spec.step, hidden + 1, hidden - 1, hidden + 10, hidden - 10].filter((value) => value >= 1 && value <= 3999).map(toRoman),
    random,
    payload: { promptKey: 'grade5N.roman.q.seq', visual: { kind: 'chips', values: shown }, optionStyle: 'roman', explainKey: 'grade5N.roman.x.seq', explainParams: { step: spec.step, numeral: toRoman(hidden), value: hidden } },
  });
});

export const ROMAN_SKILLS = ['g5RomanRead', 'g5RomanWrite', 'g5RomanCalc', 'g5RomanSeq'] as const;
export const ROMAN_BUILDERS = { g5RomanRead: readBuilder, g5RomanWrite: writeBuilder, g5RomanCalc: calcBuilder, g5RomanSeq: seqBuilder };
export const romanActivities = ROMAN_SKILLS.map((id) => createG5Activity(id, `grade5N.roman.skills.${id}`, ROMAN_BUILDERS[id]));
