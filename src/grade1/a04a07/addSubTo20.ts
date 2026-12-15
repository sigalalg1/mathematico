/**
 * A05 - adding and subtracting to 20. Levels: `basic` (inside one ten), `noCross` (second ten, never passing
 * ten), `crossTen` (the bridging facts, e.g. 7 + 5 and 15 - 7), `doubles` (doubles, halves, near doubles) and
 * `mixed`. Every generator draws numbers from the constraint itself, and `describeFact` re-derives the
 * properties from the operands so a test can prove a level never leaks into another.
 */
import { shuffle } from '../../utils/shuffle';
import { defineGrade1Activity, MINUS, rint, type G1Family, type G1Spec, type Rand } from './common';

export const ADD_SUB_TO_20_ID = 'grade1AddSubTo20';
export const ADD_SUB_TO_20_LEVELS = ['basic', 'noCross', 'crossTen', 'doubles', 'mixed'] as const;
export type AddSubLevel = (typeof ADD_SUB_TO_20_LEVELS)[number];

const KEY = 'grade1.addSubTo20';
const onesOf = (n: number): number => n % 10;

export interface FactFacts {
  op: '+' | '-';
  left: number;
  right: number;
  result: number;
  /** True when the calculation passes through 10 (a carry for +, a borrow for -). */
  crossesTen: boolean;
  isDouble: boolean;
  isNearDouble: boolean;
}

/** Properties of a fact, computed from the operands alone. */
export function describeFact(op: '+' | '-', left: number, right: number): FactFacts {
  const result = op === '+' ? left + right : left - right;
  const crossesTen = op === '+' ? left < 10 && result > 10 : left > 10 && result < 10;
  const isDouble = op === '+' ? left === right : left === 2 * right;
  const isNearDouble = op === '+' && Math.abs(left - right) === 1;
  return { op, left, right, result, crossesTen, isDouble, isNearDouble };
}

type Ctx = { random: Rand; level: string };

function sumWrong(a: number, b: number, op: '+' | '-'): number[] {
  const r = op === '+' ? a + b : a - b;
  // The other operation, then the neighbours: the slips a six-year-old actually makes.
  const flipped = op === '+' ? Math.abs(a - b) : a + b;
  return [r + 1, r - 1, flipped, r + 2, r - 2, op === '+' ? a + b - 10 : a - b + 10];
}

function fact(op: '+' | '-', a: number, b: number): G1Spec {
  const result = op === '+' ? a + b : a - b;
  const sign = op === '+' ? '+' : MINUS;
  const equation = `${a} ${sign} ${b} = ?`;
  return {
    prompt: `${a} ${sign} ${b}`,
    answer: String(result),
    wrong: sumWrong(a, b, op),
    range: [0, 20],
    model: { family: op === '+' ? 'add' : 'sub', textKey: `${KEY}.q.solve`, equation },
  };
}

// --- inside one ten ------------------------------------------------------------------------------

function addWithin10({ random }: Ctx): G1Spec {
  const a = rint(random, 1, 8);
  return fact('+', a, rint(random, 1, 10 - a));
}

function subWithin10({ random }: Ctx): G1Spec {
  const m = rint(random, 3, 10);
  return fact('-', m, rint(random, 1, m - 1));
}

// --- the second ten without crossing -------------------------------------------------------------

function addNoCross({ random }: Ctx): G1Spec {
  const a = rint(random, 10, 18);
  return fact('+', a, rint(random, 1, 9 - onesOf(a)));
}

function subNoCross({ random }: Ctx): G1Spec {
  const m = rint(random, 11, 19);
  return fact('-', m, rint(random, 1, onesOf(m)));
}

// --- crossing ten -------------------------------------------------------------------------------

function addCross({ random }: Ctx): G1Spec {
  const a = rint(random, 2, 9);
  return fact('+', a, rint(random, 11 - a, 9));
}

function subCross({ random }: Ctx): G1Spec {
  const m = rint(random, 11, 18);
  return fact('-', m, rint(random, onesOf(m) + 1, 9));
}

/** A missing addend or subtrahend over the bridge: `8 + ? = 13`, `14 - ? = 6`. */
function missingCross({ random }: Ctx): G1Spec {
  if (random() < 0.5) {
    const a = rint(random, 2, 9);
    const b = rint(random, 11 - a, 9);
    const equation = `${a} + ? = ${a + b}`;
    return {
      prompt: equation,
      answer: String(b),
      wrong: [b + 1, b - 1, a + b - 10, b + 2, b - 2],
      range: [1, 12],
      model: { family: 'missing', textKey: `${KEY}.q.missing`, equation },
    };
  }
  const m = rint(random, 11, 18);
  const b = rint(random, onesOf(m) + 1, 9);
  const equation = `${m} ${MINUS} ? = ${m - b}`;
  return {
    prompt: equation,
    answer: String(b),
    wrong: [b + 1, b - 1, m - b, b + 2, b - 2],
    range: [1, 12],
    model: { family: 'missing', textKey: `${KEY}.q.missing`, equation },
  };
}

/** Number-line step to ten: the first hop is drawn, the child finishes the calculation. */
function lineStep({ random }: Ctx): G1Spec {
  if (random() < 0.5) {
    const a = rint(random, 2, 9);
    const b = rint(random, 11 - a, 9);
    const equation = `${a} + ${b} = ?`;
    return {
      prompt: equation,
      answer: String(a + b),
      wrong: sumWrong(a, b, '+'),
      range: [0, 20],
      model: { family: 'lineStep', textKey: `${KEY}.q.lineStep`, equation, scene: { kind: 'numberLine', max: 20, marks: [a], hops: [{ from: a, to: 10 }] } },
    };
  }
  const m = rint(random, 11, 18);
  const b = rint(random, onesOf(m) + 1, 9);
  const equation = `${m} ${MINUS} ${b} = ?`;
  return {
    prompt: equation,
    answer: String(m - b),
    wrong: sumWrong(m, b, '-'),
    range: [0, 20],
    model: { family: 'lineStep', textKey: `${KEY}.q.lineStep`, equation, scene: { kind: 'numberLine', max: 20, marks: [m], hops: [{ from: m, to: 10 }] } },
  };
}

/** Which equation does the drawn hop show? Options are equations; exactly one matches the picture. */
function lineEquation({ random, level }: Ctx): G1Spec {
  const adding = random() < 0.5;
  const crossing = level === 'crossTen' || level === 'mixed';
  let a: number;
  let d: number;
  if (adding) {
    a = crossing ? rint(random, 2, 9) : rint(random, 1, 8);
    d = crossing ? rint(random, 11 - a, 9) : rint(random, 1, 10 - a);
  } else {
    a = crossing ? rint(random, 11, 18) : rint(random, 4, 10);
    d = crossing ? rint(random, onesOf(a) + 1, 9) : rint(random, 1, a - 1);
  }
  const b = adding ? a + d : a - d;
  const eq = (op: '+' | '-', x: number) => `${a} ${op === '+' ? '+' : MINUS} ${x}`;
  const right = eq(adding ? '+' : '-', d);
  const candidates = [eq(adding ? '-' : '+', d), eq(adding ? '+' : '-', d + 1), eq(adding ? '+' : '-', Math.max(1, d - 1)), eq(adding ? '+' : '-', d + 2)];
  const options = [right];
  for (const c of candidates) {
    if (options.length >= 4) break;
    if (options.includes(c)) continue;
    const [, op, x] = c.split(' ');
    if (op === MINUS && Number(x) > a) continue;
    if (op === '+' && a + Number(x) > 20) continue;
    options.push(c);
  }
  const shuffled = shuffle(options, random);
  return {
    prompt: `${a} → ${b}`,
    answer: right,
    options: shuffled,
    model: { family: 'lineEquation', textKey: `${KEY}.q.lineEquation`, scene: { kind: 'numberLine', max: 20, hops: [{ from: a, to: b }] } },
  };
}

// --- doubles -------------------------------------------------------------------------------------

function doubleAdd({ random }: Ctx): G1Spec {
  const n = rint(random, 2, 10);
  return fact('+', n, n);
}

function halfSub({ random }: Ctx): G1Spec {
  const n = rint(random, 2, 10);
  return fact('-', 2 * n, n);
}

function nearDouble({ random }: Ctx): G1Spec {
  const n = rint(random, 2, 9);
  const spec = fact('+', n, n + 1);
  // Doubles are the anchor: the double itself is the most tempting wrong answer.
  return { ...spec, wrong: [2 * n, 2 * n + 2, ...(spec.wrong ?? [])], model: { ...spec.model, family: 'nearDouble' } };
}

export const ADD_SUB_TO_20_FAMILIES: G1Family[] = [
  { id: 'addWithin10', levels: ['basic', 'mixed'], make: addWithin10 },
  { id: 'subWithin10', levels: ['basic', 'mixed'], make: subWithin10 },
  { id: 'addNoCross', levels: ['noCross', 'mixed'], make: addNoCross },
  { id: 'subNoCross', levels: ['noCross', 'mixed'], make: subNoCross },
  { id: 'addCross', levels: ['crossTen', 'mixed'], make: addCross },
  { id: 'subCross', levels: ['crossTen', 'mixed'], make: subCross },
  { id: 'missingCross', levels: ['crossTen', 'mixed'], make: missingCross },
  { id: 'lineStep', levels: ['crossTen', 'mixed'], make: lineStep },
  { id: 'lineEquation', levels: ['basic', 'crossTen', 'mixed'], make: lineEquation },
  { id: 'doubleAdd', levels: ['doubles', 'mixed'], make: doubleAdd },
  { id: 'halfSub', levels: ['doubles', 'mixed'], make: halfSub },
  { id: 'nearDouble', levels: ['doubles', 'mixed'], make: nearDouble },
];

export const ADD_SUB_TO_20_CONFIG = {
  id: ADD_SUB_TO_20_ID,
  i18nPrefix: KEY,
  families: ADD_SUB_TO_20_FAMILIES,
  levels: ADD_SUB_TO_20_LEVELS,
  rulesVersion: 1,
};

export const addSubTo20Activity = defineGrade1Activity(ADD_SUB_TO_20_CONFIG);
