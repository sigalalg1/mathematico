import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import type { RandomSource } from '../../utils/random';
import { MINUS, PLUS, B8_PREFIX, builderFor, createB8Activity, evalSimple, makeQuestion, numberOptions, pick, randomIn, responseFor, sameNumber, parseWholeNumber, shuffled, type B8Builder } from './common';
import { signOf } from './mult';
import type { B8Difficulty, B8Payload, ChainStep, Hidden } from './types';

/**
 * Book 8, chapter 2b (operations to 100): comparing expressions without
 * computing (3.6), 0 in addition and subtraction (3.2), three-term expressions
 * (3.3), missing digits in columns (3.9), the addition table (3.10),
 * inequalities with an unknown (3.8), shape puzzles (1.18, 3.15), arrow chains
 * (1.10, 3.17) and word problems of one or two steps (1.12, 3.11).
 * Numbers stay within 0..100, no negative results. Everything needs verification.
 */

export type OpsSkillId = 'b8CompareAS' | 'b8AddSubZero' | 'b8ThreeTerms' | 'b8MissingDigit' | 'b8AddTable' | 'b8Inequality' | 'b8Shapes' | 'b8Chain' | 'b8Story';
export const OPS_SKILL_IDS: OpsSkillId[] = ['b8CompareAS', 'b8AddSubZero', 'b8ThreeTerms', 'b8MissingDigit', 'b8AddTable', 'b8Inequality', 'b8Shapes', 'b8Chain', 'b8Story'];
const PREFIX = `${B8_PREFIX}.ops`;
const MAX = 100;

// --- 3.6 compare without computing ---------------------------------------------------

export interface AsExpr {
  a: number;
  op: '+' | '−';
  b: number;
}
export const asText = (e: AsExpr) => `${e.a} ${e.op} ${e.b}`;
export const asValue = (e: AsExpr): number => evalSimple(e.a, e.op, e.b) as number;
const inRange = (e: AsExpr) => asValue(e) >= 0 && asValue(e) <= MAX && e.a <= MAX && e.b <= MAX && e.a >= 0 && e.b >= 0;

export interface CompareASSpec {
  left: AsExpr;
  right: AsExpr;
  sign: '>' | '<' | '=';
  reason: 'biggerAddend' | 'shift' | 'sameMinuend' | 'sameSubtrahend' | 'compensate' | 'compute';
}

export function generateCompareAS(difficulty: B8Difficulty, random: RandomSource): CompareASSpec {
  const reasons: CompareASSpec['reason'][] =
    difficulty === 'basic' ? ['biggerAddend', 'shift'] : difficulty === 'intermediate' ? ['biggerAddend', 'shift', 'sameMinuend', 'sameSubtrahend'] : ['shift', 'compensate', 'sameMinuend', 'sameSubtrahend', 'compute'];
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const reason = pick(random, reasons);
    const a = randomIn(random, 10, 60);
    const b = randomIn(random, 5, 40);
    let left: AsExpr;
    let right: AsExpr;
    const d = randomIn(random, 1, 3);
    switch (reason) {
      case 'biggerAddend':
        left = { a, op: '+', b };
        right = random() < 0.5 ? { a, op: '+', b: b + d } : { a: a + d, op: '+', b };
        break;
      case 'shift':
        left = { a, op: '+', b };
        right = { a: a - d, op: '+', b: b + d };
        break;
      case 'sameMinuend':
        left = { a: a + b, op: '−', b };
        right = { a: a + b, op: '−', b: b + d };
        break;
      case 'sameSubtrahend':
        left = { a: a + b, op: '−', b };
        right = { a: a + b + d, op: '−', b };
        break;
      case 'compensate':
        left = { a: a + b, op: '−', b };
        right = { a: a + b + d, op: '−', b: b + d };
        break;
      default:
        left = { a, op: '+', b };
        right = { a: a + b + randomIn(random, 5, 20), op: '−', b: randomIn(random, 5, 20) };
    }
    if (!inRange(left) || !inRange(right)) continue;
    if (random() < 0.5) [left, right] = [right, left];
    return { left, right, sign: signOf(asValue(left), asValue(right)), reason };
  }
  throw new Error('generateCompareAS: no spec');
}

const compareASQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number): TrainingQuestion<B8Payload> => {
  const spec = generateCompareAS(difficulty, random);
  return makeQuestion({
    id: `b8ca-${index}`,
    prompt: `${asText(spec.left)} ? ${asText(spec.right)}`,
    answer: spec.sign,
    options: ['>', '=', '<'],
    payload: {
      promptKey: `${PREFIX}.compare.prompt`,
      math: `${asText(spec.left)}  ?  ${asText(spec.right)}`,
      visual: { kind: 'none' },
      response: 'choice',
      optionMode: 'text',
      explainKey: `${PREFIX}.compare.explain.${spec.reason}`,
    },
  });
};

// --- 3.2 zero in addition and subtraction -----------------------------------------------

export interface ZeroSpec {
  text: string;
  answer: number;
  kind: 'plusZero' | 'minusZero' | 'minusSelf' | 'missingAddend' | 'missingSubtrahend';
  n: number;
}

export function generateAddSubZero(difficulty: B8Difficulty, random: RandomSource): ZeroSpec {
  const n = difficulty === 'basic' ? randomIn(random, 1, 10) : randomIn(random, 11, 99);
  const kinds: ZeroSpec['kind'][] = difficulty === 'basic' ? ['plusZero', 'minusZero'] : difficulty === 'intermediate' ? ['plusZero', 'minusZero', 'minusSelf'] : ['plusZero', 'minusZero', 'minusSelf', 'missingAddend', 'missingSubtrahend'];
  const kind = pick(random, kinds);
  const flip = random() < 0.5;
  switch (kind) {
    case 'plusZero':
      return { kind, n, answer: n, text: flip ? `${n} ${PLUS} 0 = ?` : `0 ${PLUS} ${n} = ?` };
    case 'minusZero':
      return { kind, n, answer: n, text: `${n} ${MINUS} 0 = ?` };
    case 'minusSelf':
      return { kind, n, answer: 0, text: `${n} ${MINUS} ${n} = ?` };
    case 'missingAddend':
      return { kind, n, answer: 0, text: flip ? `${n} ${PLUS} ? = ${n}` : `? ${PLUS} ${n} = ${n}` };
    default:
      return { kind, n, answer: 0, text: `${n} ${MINUS} ? = ${n}` };
  }
}

const zeroQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number): TrainingQuestion<B8Payload> => {
  const spec = generateAddSubZero(difficulty, random);
  return makeQuestion({
    id: `b8az-${index}`,
    prompt: spec.text,
    answer: String(spec.answer),
    options: numberOptions(spec.answer, [0, 1, spec.n, spec.n + 1, spec.n - 1, spec.n * 2], random),
    payload: {
      promptKey: `${PREFIX}.zero.${spec.text.includes('?') && spec.kind.startsWith('missing') ? 'promptMissing' : 'prompt'}`,
      math: spec.text,
      visual: { kind: 'none' },
      response: responseFor(difficulty),
      optionMode: 'text',
      explainKey: `${PREFIX}.zero.explain.${spec.kind}`,
    },
    grade: sameNumber(spec.answer),
  });
};

// --- 3.3 three-term expressions ----------------------------------------------------------

export interface ThreeSpec {
  a: number;
  op1: '+' | '−';
  b: number;
  op2: '+' | '−';
  c: number;
  /** Value after the first operation. */
  middle: number;
  result: number;
}

const apply = (x: number, op: '+' | '−', y: number) => (op === '+' ? x + y : x - y);

export function generateThree(difficulty: B8Difficulty, random: RandomSource): ThreeSpec {
  const ops: ('+' | '−')[][] = difficulty === 'basic' ? [['+', '+']] : difficulty === 'intermediate' ? [['+', '+'], ['−', '−'], ['+', '−']] : [['+', '−'], ['−', '+'], ['−', '−'], ['+', '+']];
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const [op1, op2] = pick(random, ops);
    const big = difficulty === 'basic' ? 30 : 60;
    const a = randomIn(random, 5, big);
    const b = randomIn(random, 3, difficulty === 'basic' ? 30 : 40);
    const c = randomIn(random, 2, difficulty === 'basic' ? 9 : 40);
    const middle = apply(a, op1, b);
    const result = apply(middle, op2, c);
    if (middle < 0 || middle > MAX || result < 0 || result > MAX) continue;
    if (difficulty === 'basic' && result > 70) continue;
    return { a, op1, b, op2, c, middle, result };
  }
  throw new Error('generateThree: no spec');
}

const threeQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number): TrainingQuestion<B8Payload> => {
  const s = generateThree(difficulty, random);
  const text = `${s.a} ${s.op1} ${s.b} ${s.op2} ${s.c}`;
  // Likely slips: the last number added when it should be subtracted, or the other way round, and off-by-ten errors.
  const flipped = apply(s.middle, s.op2 === '+' ? '−' : '+', s.c);
  return makeQuestion({
    id: `b8th-${index}`,
    prompt: text,
    answer: String(s.result),
    options: numberOptions(s.result, [flipped, s.result + 10, s.result - 10, s.result + 1, s.result - 1, s.middle], random),
    payload: {
      promptKey: `${PREFIX}.three.prompt`,
      math: `${text} = ?`,
      visual: { kind: 'none' },
      response: responseFor(difficulty),
      optionMode: 'text',
      explainKey: `${PREFIX}.three.explain`,
    },
    grade: sameNumber(s.result),
  });
};

// --- 3.9 missing digit in a column ------------------------------------------------------

export interface ColumnSpec {
  op: '+' | '−';
  a: number;
  b: number;
  result: number;
  /** Which number holds the hidden digit and which digit of it (0 = tens, 1 = units). */
  row: 'top' | 'bottom' | 'result';
  place: 0 | 1;
  answer: number;
  regroup: boolean;
}

export function generateColumn(difficulty: B8Difficulty, random: RandomSource): ColumnSpec {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const op: '+' | '−' = difficulty === 'basic' ? '+' : difficulty === 'intermediate' ? pick(random, ['+', '−'] as const) : pick(random, ['+', '−', '−'] as const);
    let a = randomIn(random, 11, 89);
    let b = randomIn(random, 11, 88);
    let result: number;
    if (op === '+') {
      result = a + b;
      if (result > 99) continue;
    } else {
      if (b >= a) [a, b] = [b, a];
      result = a - b;
      if (result < 10) continue;
    }
    const regroup = op === '+' ? (a % 10) + (b % 10) >= 10 : a % 10 < b % 10;
    if (difficulty === 'basic' && regroup) continue;
    if (difficulty === 'intermediate' && op === '−' && regroup) continue;
    if (difficulty === 'hard' && !regroup) continue;
    const row = pick(random, ['top', 'bottom', 'result'] as const);
    const place = pick(random, [0, 1] as const);
    const value = row === 'top' ? a : row === 'bottom' ? b : result;
    const answer = place === 0 ? Math.floor(value / 10) : value % 10;
    return { op, a, b, result, row, place, answer, regroup };
  }
  throw new Error('generateColumn: no spec');
}

function withHole(value: number, place: 0 | 1 | null): string {
  const text = String(value);
  if (place === null) return text;
  return place === 0 ? `?${text[1]}` : `${text[0]}?`;
}

const columnQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number): TrainingQuestion<B8Payload> => {
  const s = generateColumn(difficulty, random);
  const hole = (row: ColumnSpec['row'], value: number) => withHole(value, s.row === row ? s.place : null);
  return makeQuestion({
    id: `b8cd-${index}`,
    prompt: `${s.op} ${s.a} ${s.b} ${s.result} ${s.row}${s.place}`,
    answer: String(s.answer),
    options: numberOptions(s.answer, [s.answer + 1, s.answer - 1, s.answer + 2, s.answer - 2, (s.answer + 5) % 10], random, { min: 0, max: 9 }),
    payload: {
      promptKey: `${PREFIX}.column.prompt`,
      visual: { kind: 'column', op: s.op, top: hole('top', s.a), bottom: hole('bottom', s.b), result: hole('result', s.result) },
      response: responseFor(difficulty),
      optionMode: 'text',
      explainKey: `${PREFIX}.column.explain.${s.row === 'result' ? 'result' : 'part'}`,
    },
    grade: sameNumber(s.answer),
  });
};

// --- 3.10 addition table -------------------------------------------------------------------

export interface AddTableSpec {
  rows: number[];
  cols: number[];
  cells: number[][];
  hide: 'cell' | 'rowHead' | 'colHead';
  r: number;
  c: number;
  answer: number;
}

export function generateAddTable(difficulty: B8Difficulty, random: RandomSource): AddTableSpec {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const rows =
      difficulty === 'basic' ? [10, 20, 30].map((v) => v + 10 * randomIn(random, 0, 3)) : [0, 1, 2].map(() => randomIn(random, 12, 60));
    const cols = difficulty === 'basic' ? [0, 1, 2].map(() => randomIn(random, 3, 9)) : [0, 1, 2].map(() => randomIn(random, difficulty === 'hard' ? 11 : 3, difficulty === 'hard' ? 38 : 9));
    if (new Set(rows).size < 3 || new Set(cols).size < 3) continue;
    const cells = rows.map((rv) => cols.map((cv) => rv + cv));
    if (cells.some((line) => line.some((v) => v > MAX))) continue;
    const hide = difficulty === 'basic' ? 'cell' : pick(random, ['cell', 'rowHead', 'colHead'] as const);
    const r = randomIn(random, 0, 2);
    const c = randomIn(random, 0, 2);
    const answer = hide === 'cell' ? cells[r][c] : hide === 'rowHead' ? rows[r] : cols[c];
    return { rows, cols, cells, hide, r, c, answer };
  }
  throw new Error('generateAddTable: no spec');
}

const addTableQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number): TrainingQuestion<B8Payload> => {
  const s = generateAddTable(difficulty, random);
  const rowHeads: Hidden[] = s.rows.map((v, i) => (s.hide === 'rowHead' && i === s.r ? null : v));
  const colHeads: Hidden[] = s.cols.map((v, i) => (s.hide === 'colHead' && i === s.c ? null : v));
  const cells: Hidden[][] = s.cells.map((line, i) => line.map((v, j) => (s.hide === 'cell' && i === s.r && j === s.c ? null : v)));
  return makeQuestion({
    id: `b8at-${index}`,
    prompt: `${s.rows.join(',')} ${s.cols.join(',')} ${s.hide}${s.r}${s.c}`,
    answer: String(s.answer),
    options: numberOptions(s.answer, [s.answer + 10, s.answer - 10, s.answer + 1, s.answer - 1, s.answer + 2], random),
    payload: {
      promptKey: `${PREFIX}.addTable.prompt.${s.hide === 'cell' ? 'cell' : 'head'}`,
      visual: { kind: 'table', corner: PLUS, colHeads, rowHeads, cells },
      response: responseFor(difficulty),
      optionMode: 'text',
      explainKey: `${PREFIX}.addTable.explain.${s.hide === 'cell' ? 'cell' : 'head'}`,
    },
    grade: sameNumber(s.answer),
  });
};

// --- 3.8 inequality with an unknown ----------------------------------------------------------

export interface InequalitySpec {
  form: 'addGt' | 'addLt' | 'subGt' | 'subLt';
  a: number;
  c: number;
}

export const inequalityText = (s: InequalitySpec) => {
  const sign = s.form.endsWith('Gt') ? '>' : '<';
  return s.form.startsWith('add') ? `${s.a} ${PLUS} ? ${sign} ${s.c}` : `${s.a} ${MINUS} ? ${sign} ${s.c}`;
};

/** Does the number make the inequality true, inside the Grade 2 domain (no negative results, nothing above 100)? */
export function holdsInequality(s: InequalitySpec, x: number): boolean {
  if (!Number.isInteger(x) || x < 0) return false;
  if (s.form.startsWith('add')) {
    const value = s.a + x;
    return value <= MAX && (s.form === 'addGt' ? value > s.c : value < s.c);
  }
  if (x > s.a) return false;
  const value = s.a - x;
  return s.form === 'subGt' ? value > s.c : value < s.c;
}

export function generateInequality(difficulty: B8Difficulty, random: RandomSource): InequalitySpec {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const form = pick(random, ['addGt', 'addLt', 'subGt', 'subLt'] as const);
    const round = difficulty === 'basic';
    const a = round ? 10 * randomIn(random, 2, 9) : randomIn(random, 20, 95);
    const c = round ? 10 * randomIn(random, 1, 9) : randomIn(random, 10, 95);
    const spec: InequalitySpec = { form, a, c };
    const solutions = Array.from({ length: MAX + 1 }, (_, x) => x).filter((x) => holdsInequality(spec, x));
    if (solutions.length >= 2 && solutions.length <= 40 && MAX + 1 - solutions.length >= 20) return spec;
  }
  throw new Error('generateInequality: no spec');
}

const inequalityQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number): TrainingQuestion<B8Payload> => {
  const spec = generateInequality(difficulty, random);
  const all = Array.from({ length: MAX + 1 }, (_, x) => x);
  const solutions = all.filter((x) => holdsInequality(spec, x));
  const answer = pick(random, solutions);
  // The tempting wrong numbers are the ones next to the boundary of the solutions.
  const nearMiss = all.filter((x) => !holdsInequality(spec, x) && solutions.some((y) => Math.abs(x - y) <= 2));
  const others = all.filter((x) => !holdsInequality(spec, x));
  const wrong = shuffled([...shuffled(nearMiss, random).slice(0, 2), ...shuffled(others, random)], random)
    .filter((value, position, list) => list.indexOf(value) === position)
    .slice(0, 3);
  const options = shuffled([answer, ...wrong].map(String), random);
  return makeQuestion({
    id: `b8iq-${index}`,
    prompt: inequalityText(spec),
    answer: String(answer),
    options,
    payload: {
      promptKey: `${PREFIX}.inequality.${difficulty === 'hard' ? 'promptWrite' : 'promptPick'}`,
      math: inequalityText(spec),
      visual: { kind: 'none' },
      response: responseFor(difficulty),
      optionMode: 'text',
      explainKey: `${PREFIX}.inequality.explain.${spec.form}`,
    },
    grade: (value) => {
      const parsed = parseWholeNumber(value);
      return parsed !== null && holdsInequality(spec, parsed);
    },
  });
};

// --- 1.18, 3.15 shape puzzles -----------------------------------------------------------------

export const SHAPES = ['●', '■', '▲'] as const;

export interface ShapeSpec {
  lines: string[];
  shape: string;
  answer: number;
  kind: 'pair' | 'known' | 'triple' | 'sumDiff';
}

export function generateShapes(difficulty: B8Difficulty, random: RandomSource): ShapeSpec {
  const [s1, s2] = shuffled([...SHAPES], random);
  const kinds: ShapeSpec['kind'][] = difficulty === 'basic' ? ['pair', 'known'] : difficulty === 'intermediate' ? ['pair', 'known', 'triple'] : ['known', 'triple', 'sumDiff'];
  const kind = pick(random, kinds);
  if (kind === 'pair') {
    const v = randomIn(random, difficulty === 'basic' ? 2 : 5, difficulty === 'basic' ? 20 : 45);
    return { kind, shape: s1, answer: v, lines: [`${s1} ${PLUS} ${s1} = ${2 * v}`] };
  }
  if (kind === 'known') {
    const v = randomIn(random, 10, 60);
    const w = randomIn(random, 5, 100 - v - 1);
    return { kind, shape: s2, answer: w, lines: [`${s1} = ${v}`, `${s1} ${PLUS} ${s2} = ${v + w}`] };
  }
  if (kind === 'triple') {
    const v = randomIn(random, 3, 30);
    return { kind, shape: s1, answer: v, lines: [`${s1} ${PLUS} ${s1} ${PLUS} ${s1} = ${3 * v}`] };
  }
  // sum and difference of two shapes: s1 + s2 = w, s1 - s2 = d (s1 is the bigger one)
  const small = randomIn(random, 5, 30);
  const big = small + 2 * randomIn(random, 1, 10);
  const askBig = random() < 0.5;
  return { kind, shape: askBig ? s1 : s2, answer: askBig ? big : small, lines: [`${s1} ${PLUS} ${s2} = ${big + small}`, `${s1} ${MINUS} ${s2} = ${big - small}`] };
}

const shapesQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number): TrainingQuestion<B8Payload> => {
  const s = generateShapes(difficulty, random);
  return makeQuestion({
    id: `b8sh-${index}`,
    prompt: `${s.lines.join(' ; ')} ${s.shape}`,
    answer: String(s.answer),
    options: numberOptions(s.answer, [s.answer + 1, s.answer - 1, s.answer * 2, Math.floor(s.answer / 2), s.answer + 10], random),
    payload: {
      promptKey: `${PREFIX}.shapes.prompt`,
      promptParams: { shape: s.shape },
      visual: { kind: 'lines', lines: s.lines },
      response: responseFor(difficulty),
      optionMode: 'text',
      explainKey: `${PREFIX}.shapes.explain.${s.kind}`,
    },
    grade: sameNumber(s.answer),
  });
};

// --- 1.10, 3.17 arrow chains -------------------------------------------------------------------

export interface ChainSpec {
  start: number;
  steps: { op: '+' | '−' | '×' | '÷'; n: number; value: number }[];
  /** 0 = the start, k = the value after step k. */
  hidden: number;
  answer: number;
}

export function generateChain(difficulty: B8Difficulty, random: RandomSource): ChainSpec {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const length = difficulty === 'basic' ? 2 : difficulty === 'intermediate' ? 3 : randomIn(random, 3, 4);
    let value = randomIn(random, 2, difficulty === 'basic' ? 40 : 30);
    const start = value;
    const steps: ChainSpec['steps'] = [];
    let ok = true;
    for (let i = 0; i < length && ok; i += 1) {
      const options: { op: '+' | '−' | '×' | '÷'; n: number }[] = [];
      const small = difficulty === 'basic' ? 10 : 20;
      for (const n of [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, small]) {
        if (value + n <= MAX) options.push({ op: '+', n });
        if (value - n >= 0) options.push({ op: '−', n });
      }
      if (difficulty !== 'basic') {
        for (const n of [2, 5, 10]) {
          if (value * n <= MAX && value > 0) options.push({ op: '×', n });
          if (value >= n && value % n === 0) options.push({ op: '÷', n });
        }
      }
      if (options.length === 0) {
        ok = false;
        break;
      }
      const step = pick(random, options);
      value = step.op === '+' ? value + step.n : step.op === '−' ? value - step.n : step.op === '×' ? value * step.n : value / step.n;
      steps.push({ ...step, value });
    }
    if (!ok) continue;
    const hidden = difficulty === 'basic' ? length : randomIn(random, 0, length);
    const answer = hidden === 0 ? start : steps[hidden - 1].value;
    return { start, steps, hidden, answer };
  }
  throw new Error('generateChain: no spec');
}

const chainQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number): TrainingQuestion<B8Payload> => {
  const s = generateChain(difficulty, random);
  const steps: ChainStep[] = s.steps.map((step, i) => ({ op: step.op, n: step.n, value: s.hidden === i + 1 ? null : step.value }));
  return makeQuestion({
    id: `b8ch-${index}`,
    prompt: `${s.start} ${s.steps.map((step) => `${step.op}${step.n}`).join(' ')} ${s.hidden}`,
    answer: String(s.answer),
    options: numberOptions(s.answer, [s.answer + 1, s.answer - 1, s.answer + 10, s.answer - 10, s.answer + 2], random),
    payload: {
      promptKey: `${PREFIX}.chain.prompt`,
      visual: { kind: 'chain', start: s.hidden === 0 ? null : s.start, steps },
      response: responseFor(difficulty),
      optionMode: 'text',
      explainKey: `${PREFIX}.chain.explain.${s.hidden === 0 ? 'back' : 'forward'}`,
    },
    grade: sameNumber(s.answer),
  });
};

// --- 1.12, 3.11 word problems ------------------------------------------------------------------

export const STORY_ITEMS = ['apple', 'sticker', 'cookie', 'ball', 'flower', 'star'] as const;
export const STORY_CONTAINERS = ['box', 'bag', 'basket', 'shelf'] as const;
export type StoryKind = 'remaining' | 'added' | 'removedUnknown' | 'addedUnknown' | 'difference' | 'groupsTotal' | 'groupsShare' | 'twoStep' | 'groupsPlus';

export interface StorySpec {
  kind: StoryKind;
  params: Record<string, number>;
  answer: number;
  item: (typeof STORY_ITEMS)[number];
  container: (typeof STORY_CONTAINERS)[number];
}

export function generateStory(difficulty: B8Difficulty, random: RandomSource): StorySpec {
  const kinds: StoryKind[] =
    difficulty === 'basic' ? ['remaining', 'added', 'groupsTotal'] : difficulty === 'intermediate' ? ['addedUnknown', 'removedUnknown', 'difference', 'groupsShare', 'groupsTotal'] : ['twoStep', 'groupsPlus', 'difference', 'addedUnknown'];
  const kind = pick(random, kinds);
  const item = pick(random, STORY_ITEMS);
  const container = pick(random, STORY_CONTAINERS);
  const base = (params: Record<string, number>, answer: number): StorySpec => ({ kind, params, answer, item, container });
  const small = difficulty === 'basic';
  switch (kind) {
    case 'remaining': {
      const start = randomIn(random, 12, small ? 30 : 90);
      const n = randomIn(random, 3, start - 2);
      return base({ start, n }, start - n);
    }
    case 'added': {
      const start = randomIn(random, 10, 40);
      const n = randomIn(random, 3, 30);
      return base({ start, n }, start + n);
    }
    case 'addedUnknown': {
      const start = randomIn(random, 12, 60);
      const n = randomIn(random, 3, 100 - start - 1 > 35 ? 35 : 100 - start - 1);
      return base({ start, end: start + n }, n);
    }
    case 'removedUnknown': {
      const start = randomIn(random, 20, 95);
      const n = randomIn(random, 3, start - 3);
      return base({ start, end: start - n }, n);
    }
    case 'difference': {
      const b = randomIn(random, 10, 60);
      const d = randomIn(random, 3, 30);
      return base({ a: b + d, b }, d);
    }
    case 'groupsTotal': {
      const size = pick(random, small ? [2, 5, 10] : [2, 4, 5, 10]);
      const groups = randomIn(random, 2, small ? 5 : 10);
      return base({ groups, size }, groups * size);
    }
    case 'groupsShare': {
      const groups = pick(random, [2, 4, 5, 10]);
      const size = randomIn(random, 2, 10);
      return base({ total: groups * size, groups }, size);
    }
    case 'twoStep': {
      const start = randomIn(random, 20, 80);
      const a = randomIn(random, 3, start - 5);
      const b = randomIn(random, 3, Math.min(30, 100 - (start - a)));
      return base({ start, a, b }, start - a + b);
    }
    default: {
      const size = pick(random, [2, 4, 5, 10]);
      const groups = randomIn(random, 2, Math.min(9, Math.floor(80 / size)));
      const extra = randomIn(random, 2, 15);
      return base({ groups, size, extra }, groups * size + extra);
    }
  }
}

const storyQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number): TrainingQuestion<B8Payload> => {
  const s = generateStory(difficulty, random);
  const numbers = Object.values(s.params);
  const sum = numbers.reduce((total, value) => total + value, 0);
  return makeQuestion({
    id: `b8st-${index}`,
    prompt: `${s.kind} ${numbers.join(' ')}`,
    answer: String(s.answer),
    options: numberOptions(s.answer, [sum, ...numbers, s.answer + 1, s.answer - 1, s.answer + 10, s.answer - 10], random),
    payload: {
      promptKey: `${PREFIX}.story.text.${s.kind}`,
      promptParams: { ...s.params, item: `i18n:${B8_PREFIX}.items.${s.item}`, container: `i18n:${B8_PREFIX}.containers.${s.container}.one`, containers: `i18n:${B8_PREFIX}.containers.${s.container}.many` },
      visual: { kind: 'none' },
      response: responseFor(difficulty),
      optionMode: 'text',
      explainKey: `${PREFIX}.story.explain.${s.kind}`,
    },
    grade: sameNumber(s.answer),
  });
};

export const OPS_BUILDERS: Record<OpsSkillId, B8Builder> = {
  b8CompareAS: builderFor(compareASQuestion),
  b8AddSubZero: builderFor(zeroQuestion),
  b8ThreeTerms: builderFor(threeQuestion),
  b8MissingDigit: builderFor(columnQuestion),
  b8AddTable: builderFor(addTableQuestion),
  b8Inequality: builderFor(inequalityQuestion),
  b8Shapes: builderFor(shapesQuestion),
  b8Chain: builderFor(chainQuestion),
  b8Story: builderFor(storyQuestion),
};

export const opsActivities: TrainingActivityDefinition<B8Payload>[] = OPS_SKILL_IDS.map((id) => createB8Activity(id, `${PREFIX}.skills.${id}`, OPS_BUILDERS[id]));
