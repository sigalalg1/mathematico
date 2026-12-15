import type { TrainingQuestion } from '../types/training';
import { randomInt, seededRandom, type RandomSource } from '../utils/random';
import { shuffle } from '../utils/shuffle';

/**
 * Shared vocabulary of the Grade 1 arithmetic activities (A01-A03).
 *
 * Every question carries a `task` payload that holds the DATA the picture is
 * drawn from. `deriveAnswer` recomputes the answer from that same data alone,
 * so a drawing and its answer cannot drift apart: the unit tests assert that
 * `deriveAnswer(payload) === question.answer` for every generated question.
 */

export type Rand = RandomSource;
export type G1Level = 'basic' | 'intermediate' | 'hard';
export const G1_LEVELS: G1Level[] = ['basic', 'intermediate', 'hard'];

/** The minus sign (U+2212), as in the Grade 2 fluency activities. */
export const MINUS = '−';
export type Op = '+' | typeof MINUS;

/** Bumped whenever ranges or question shapes materially change. */
export const G1_RULES_VERSION = 1;

export function levelOf(value: string | null): G1Level {
  return value === 'intermediate' || value === 'hard' ? value : 'basic';
}

/** A seed for one session; the engines themselves only ever see the seeded source. */
export function newSessionSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
}

export function sessionRandom(): Rand {
  return seededRandom(newSessionSeed());
}

// --- tasks ---------------------------------------------------------------------

export type CompareMode = 'bigger' | 'smaller' | 'sign';
export type FiveKind = 'fiveAnd' | 'splitFive' | 'bridge';
export type DoublesKind = 'double' | 'near' | 'half';

export type G1Task =
  // A01
  | { task: 'count'; cells: number[] }
  | { task: 'pickGroup'; n: number }
  | { task: 'sequence'; items: (number | null)[]; step: 1 | -1 }
  | { task: 'lineRead'; max: number; marked: number; sparse: boolean }
  | { task: 'lineTap'; max: number; target: number }
  | { task: 'compose'; whole: number; known: number }
  | { task: 'compare'; left: number; right: number; mode: CompareMode; showCounters: boolean }
  // A02
  | { task: 'story'; start: number; change: number; op: Op }
  | { task: 'parts'; whole: number | null; a: number | null; b: number | null; showCounters: boolean }
  | { task: 'family'; trio: [number, number, number]; slot: number }
  | { task: 'familyOdd'; trio: [number, number, number]; equations: string[] }
  | { task: 'draw'; a: number; b: number; op: Op }
  | { task: 'lineSolve'; a: number; b: number; op: Op }
  | { task: 'fact'; left: number; right: number; op: Op; missing: 'result' | 'left' | 'right' }
  // A03
  | { task: 'makeTen'; known: number; showFrame: boolean; form: 'plus' | 'minus' }
  | { task: 'zeroOne'; n: number; k: 0 | 1; op: Op; kFirst: boolean; showCounters: boolean }
  | { task: 'doubles'; n: number; kind: DoublesKind }
  | { task: 'useFive'; kind: FiveKind; a: number; b: number };

export type G1Payload = G1Task & {
  /** The exercise as math text (LTR). Shown big under the picture. */
  expression?: string;
  /** How the answer is entered. */
  input: 'choice' | 'number';
  /** For `choice`: options drawn as groups of counters instead of numerals. */
  optionStyle?: 'text' | 'groups';
  /** For `number`: the largest button on the pad. */
  numberMax?: number;
  /** A short, true equation shown after a miss, e.g. `7 + 3 = 10`. */
  explanation: string;
};

export type G1Question = TrainingQuestion<G1Payload>;

export const sentence = (left: number, op: Op, right: number, result: number) => `${left} ${op} ${right} = ${result}`;

// --- answers ---------------------------------------------------------------------

/** The numeric result of `a op b`; throws on a negative or a non-integer so no question can ask for one. */
export function evaluate(a: number, op: Op, b: number): number {
  const value = op === '+' ? a + b : a - b;
  if (!Number.isInteger(value) || value < 0) throw new Error(`grade1: ${a} ${op} ${b} = ${value} is not allowed`);
  return value;
}

function stepOf(items: (number | null)[], step: 1 | -1): number {
  const index = items.indexOf(null);
  if (index < 0 || items.filter((item) => item === null).length !== 1) throw new Error('grade1: a sequence needs exactly one gap');
  const before = index > 0 ? items[index - 1] : null;
  const after = index < items.length - 1 ? items[index + 1] : null;
  if (before !== null) return before + step;
  if (after !== null) return after - step;
  throw new Error('grade1: a sequence gap needs a neighbour');
}

/** The equations of a fact family `[a, b, whole]` in a fixed order; each is `[left, op, right, result]`. */
export function familyEquations(trio: [number, number, number]): [number, Op, number, number][] {
  const [a, b, whole] = trio;
  return [
    [a, '+', b, whole],
    [b, '+', a, whole],
    [whole, MINUS, a, b],
    [whole, MINUS, b, a],
  ];
}

/** The four lines of a fact family as text, with `slot` (0..11, three per line) replaced by `?`. */
export function familyLines(trio: [number, number, number], slot: number | null): string[] {
  return familyEquations(trio).map(([left, op, right, result], index) => {
    const cells = [String(left), String(right), String(result)];
    if (slot !== null && Math.floor(slot / 3) === index) cells[slot % 3] = '?';
    return `${cells[0]} ${op} ${cells[1]} = ${cells[2]}`;
  });
}

/** Parses `x + y = z` / `x − y = z` into numbers; `null` when it does not look like one. */
export function parseEquation(text: string): { left: number; op: Op; right: number; result: number } | null {
  const match = /^(\d+) ([+−]) (\d+) = (\d+)$/.exec(text);
  if (!match) return null;
  return { left: Number(match[1]), op: match[2] as Op, right: Number(match[3]), result: Number(match[4]) };
}

function belongsToFamily(text: string, trio: [number, number, number]): boolean {
  const parsed = parseEquation(text);
  if (!parsed) return false;
  if (evaluate(parsed.left, parsed.op, parsed.right) !== parsed.result) return false;
  return familyEquations(trio).some(([l, op, r, res]) => l === parsed.left && op === parsed.op && r === parsed.right && res === parsed.result);
}

/**
 * The answer a payload implies, computed from the payload's own data and
 * nothing else. The single place that defines what is "correct".
 */
export function deriveAnswer(payload: G1Payload): string {
  switch (payload.task) {
    case 'count':
      return String(payload.cells.length);
    case 'pickGroup':
      return String(payload.n);
    case 'sequence':
      return String(stepOf(payload.items, payload.step));
    case 'lineRead':
      return String(payload.marked);
    case 'lineTap':
      return String(payload.target);
    case 'compose':
      return String(payload.whole - payload.known);
    case 'compare': {
      const { left, right, mode } = payload;
      if (mode === 'sign') return left < right ? '<' : left > right ? '>' : '=';
      return String(mode === 'bigger' ? Math.max(left, right) : Math.min(left, right));
    }
    case 'story':
      return sentence(payload.start, payload.op, payload.change, evaluate(payload.start, payload.op, payload.change));
    case 'parts': {
      const { whole, a, b } = payload;
      if (whole === null && a !== null && b !== null) return String(a + b);
      if (whole !== null && a === null && b !== null) return String(whole - b);
      if (whole !== null && a !== null && b === null) return String(whole - a);
      throw new Error('grade1: parts needs exactly one unknown');
    }
    case 'family': {
      const equation = familyEquations(payload.trio)[Math.floor(payload.slot / 3)];
      return String(equation[payload.slot % 3 === 0 ? 0 : payload.slot % 3 === 1 ? 2 : 3]);
    }
    case 'familyOdd': {
      const odd = payload.equations.filter((text) => !belongsToFamily(text, payload.trio));
      if (odd.length !== 1) throw new Error('grade1: a family odd-one-out needs exactly one stranger');
      return odd[0];
    }
    case 'draw':
    case 'lineSolve':
      return String(evaluate(payload.a, payload.op, payload.b));
    case 'fact': {
      const { left, right, op, missing } = payload;
      const result = evaluate(left, op, right);
      return String(missing === 'result' ? result : missing === 'left' ? left : right);
    }
    case 'makeTen':
      return String(10 - payload.known);
    case 'zeroOne':
      return String(evaluate(payload.n, payload.op, payload.k));
    case 'doubles':
      return String(payload.kind === 'double' ? payload.n * 2 : payload.kind === 'near' ? payload.n * 2 + 1 : payload.n);
    case 'useFive':
      return String(payload.kind === 'fiveAnd' ? 5 + payload.b : payload.kind === 'splitFive' ? payload.a - 5 : payload.a + payload.b);
  }
}

// --- answer checking ---------------------------------------------------------------

/** Normalises an entered answer: trims, drops spaces inside a sentence's operators and a leading `+`. */
export function normaliseAnswer(value: string): string {
  const trimmed = value.trim().replace(/\s+/g, ' ');
  if (/^\d+$/.test(trimmed)) return String(Number(trimmed));
  return trimmed.replace(/-/g, MINUS);
}

/** True when `value` is an accepted answer: a number with stray zeros/space, or a sentence with a hyphen for the minus. */
export function checkAnswer(expected: string, value: string): boolean {
  return normaliseAnswer(value) === normaliseAnswer(expected);
}

// --- options -------------------------------------------------------------------------

/** Distinct whole-number options in `[min, max]`: the answer plus nearby slips, shuffled. */
export function numberOptions(answer: number, rng: Rand, min: number, max: number, count = 4): string[] {
  const pool: number[] = [];
  for (let distance = 1; distance <= max - min; distance += 1) {
    for (const value of [answer - distance, answer + distance]) {
      if (value >= min && value <= max && !pool.includes(value)) pool.push(value);
    }
  }
  const near = pool.slice(0, Math.max(count - 1, 2) + 1);
  const picked = shuffle(near, rng).slice(0, count - 1);
  return shuffle([answer, ...picked], rng).map(String);
}

/** Builds a question from its payload; the answer is always `deriveAnswer`. */
export function makeQuestion(
  id: string,
  payload: G1Payload,
  prompt: string,
  options: string[],
): G1Question {
  const answer = deriveAnswer(payload);
  return {
    id,
    prompt,
    answer,
    options,
    payload,
    grade: (value) => checkAnswer(answer, value),
  };
}

/** A pad of the numbers `0..max` as the answer options of a number-entry question. */
export function padOptions(max: number): string[] {
  return Array.from({ length: max + 1 }, (_, index) => String(index));
}

/**
 * Runs a generator `count` times, re-drawing a handful of times when it repeats
 * the previous prompt so a narrow pool does not ask the same thing twice in a row.
 */
export function buildSession(
  prefix: string,
  count: number,
  generate: (index: number) => G1Question,
): G1Question[] {
  const questions: G1Question[] = [];
  let previous = '';
  for (let index = 0; index < count; index += 1) {
    let question = generate(index);
    for (let attempt = 0; attempt < 8 && `${question.prompt}|${question.answer}` === previous; attempt += 1) {
      question = generate(index);
    }
    previous = `${question.prompt}|${question.answer}`;
    questions.push({ ...question, id: `${prefix}-${index}` });
  }
  return questions;
}

/** `cells` on a 5x2 grid: the first `n` in order (a frame) or `n` shuffled positions (scattered). */
export function counterCells(n: number, layout: 'frame' | 'scatter', rng: Rand): number[] {
  if (layout === 'frame') return Array.from({ length: n }, (_, index) => index);
  return shuffle(Array.from({ length: 10 }, (_, index) => index), rng).slice(0, n).sort((x, y) => x - y);
}

export { randomInt };
