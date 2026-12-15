/**
 * A04 - numbers to 20: recognising a quantity, the number sequence, and the structure of 11-20
 * (a ten and some ones). Levels: `basic` 1-10, `teens` 10-20, `mixed` 1-20.
 */
import { defineGrade1Activity, rint, type G1Family, type G1Spec, type Rand } from './common';

export const NUMBERS_TO_20_ID = 'grade1NumbersTo20';
export const NUMBERS_TO_20_LEVELS = ['basic', 'teens', 'mixed'] as const;
export type NumbersLevel = (typeof NUMBERS_TO_20_LEVELS)[number];

const KEY = 'grade1.numbersTo20';

/** Numbers a level draws quantities and comparisons from. */
export function quantityRange(level: string): [number, number] {
  return level === 'basic' ? [1, 10] : level === 'teens' ? [11, 20] : [1, 20];
}

/** Numbers a level draws sequences from (the teens level starts at 10 so the step over ten is practised). */
export function sequenceRange(level: string): [number, number] {
  return level === 'basic' ? [1, 10] : level === 'teens' ? [10, 20] : [1, 20];
}

const clampRange = (level: string): [number, number] => (level === 'basic' ? [1, 10] : [1, 20]);

function count({ random, level }: { random: Rand; level: string }): G1Spec {
  const [lo, hi] = quantityRange(level);
  const n = rint(random, lo, hi);
  return {
    prompt: `${n} ●`,
    answer: String(n),
    wrong: [n - 1, n + 1, n - 2, n + 2],
    range: clampRange(level),
    model: { family: 'count', textKey: `${KEY}.q.count`, scene: { kind: 'dots', count: n } },
  };
}

function after({ random, level }: { random: Rand; level: string }): G1Spec {
  const [lo, hi] = sequenceRange(level);
  const n = rint(random, lo, hi - 1);
  return {
    prompt: `${n}, ?`,
    answer: String(n + 1),
    wrong: [n - 1, n + 2, n, n - 2],
    range: clampRange(level),
    model: { family: 'after', textKey: `${KEY}.q.after`, textParams: { n }, equation: `${n}, ?` },
  };
}

function before({ random, level }: { random: Rand; level: string }): G1Spec {
  const [lo, hi] = sequenceRange(level);
  const n = rint(random, lo + 1, hi);
  return {
    prompt: `?, ${n}`,
    answer: String(n - 1),
    wrong: [n + 1, n - 2, n, n + 2],
    range: clampRange(level),
    model: { family: 'before', textKey: `${KEY}.q.before`, textParams: { n }, equation: `?, ${n}` },
  };
}

function between({ random, level }: { random: Rand; level: string }): G1Spec {
  const [lo, hi] = sequenceRange(level);
  const a = rint(random, lo, hi - 2);
  return {
    prompt: `${a}, ?, ${a + 2}`,
    answer: String(a + 1),
    wrong: [a, a + 2, a + 3, a - 1],
    range: clampRange(level),
    model: { family: 'between', textKey: `${KEY}.q.between`, textParams: { a, b: a + 2 }, equation: `${a}, ?, ${a + 2}` },
  };
}

/** Four consecutive numbers, up or down, one hidden. */
function missing({ random, level }: { random: Rand; level: string }): G1Spec {
  const [lo, hi] = sequenceRange(level);
  const start = rint(random, lo, hi - 3);
  const ascending = random() < 0.6;
  const run = [0, 1, 2, 3].map((i) => (ascending ? start + i : start + 3 - i));
  const hidden = rint(random, 0, 3);
  const answer = run[hidden];
  const shown = run.map((n, i) => (i === hidden ? '?' : String(n))).join(', ');
  return {
    prompt: shown,
    answer: String(answer),
    wrong: [answer + 1, answer - 1, answer + 2, answer - 2],
    range: clampRange(level),
    model: { family: 'missing', textKey: `${KEY}.q.missing`, equation: shown },
  };
}

function compare({ random, level }: { random: Rand; level: string }): G1Spec {
  const [lo, hi] = quantityRange(level);
  const a = rint(random, lo, hi);
  let b = rint(random, lo, hi);
  // Never equal; in the teens level keep the pair close so the tens digit alone cannot decide.
  for (let attempt = 0; attempt < 20 && (b === a || (level === 'teens' && Math.abs(a - b) > 4)); attempt += 1) b = rint(random, lo, hi);
  if (b === a) b = a === hi ? a - 1 : a + 1;
  const wantBigger = random() < 0.5;
  const answer = wantBigger ? Math.max(a, b) : Math.min(a, b);
  const options = random() < 0.5 ? [String(a), String(b)] : [String(b), String(a)];
  return {
    prompt: `${a} ? ${b}`,
    answer: String(answer),
    options,
    model: { family: 'compare', textKey: wantBigger ? `${KEY}.q.bigger` : `${KEY}.q.smaller` },
  };
}

function lineRead({ random, level }: { random: Rand; level: string }): G1Spec {
  const max = level === 'basic' ? 10 : 20;
  const [lo, hi] = level === 'basic' ? [1, 10] : level === 'teens' ? [11, 19] : [1, 19];
  const n = rint(random, lo, hi);
  return {
    prompt: `0 → ${max}: ?`,
    answer: String(n),
    wrong: [n - 1, n + 1, n - 2, n + 2],
    range: [0, max],
    model: { family: 'lineRead', textKey: `${KEY}.q.lineRead`, scene: { kind: 'numberLine', max, mystery: n } },
  };
}

function tenAndOnes({ random }: { random: Rand }): G1Spec {
  const ones = rint(random, 1, 9);
  return {
    prompt: `10 + ${ones}`,
    answer: String(10 + ones),
    // Forgetting the full ten (answering with the ones) is the typical slip.
    wrong: [ones, 10 + ones + 1, 10 + ones - 1, 20],
    range: [1, 20],
    model: { family: 'tenAndOnes', textKey: `${KEY}.q.whichNumber`, scene: { kind: 'tenAndOnes', ones } },
  };
}

function tenPlus({ random }: { random: Rand }): G1Spec {
  const ones = rint(random, 1, 9);
  const asksOnes = random() < 0.5;
  const equation = asksOnes ? `${10 + ones} = 10 + ?` : `10 + ${ones} = ?`;
  return {
    prompt: equation,
    answer: String(asksOnes ? ones : 10 + ones),
    wrong: asksOnes ? [10 + ones, ones + 1, ones - 1, 10 - ones] : [ones, 10 + ones + 1, 10 + ones - 1, 20],
    range: asksOnes ? [0, 9] : [1, 20],
    model: { family: asksOnes ? 'teenOnes' : 'tenPlus', textKey: `${KEY}.q.complete`, equation },
  };
}

const ALL: readonly NumbersLevel[] = NUMBERS_TO_20_LEVELS;

export const NUMBERS_TO_20_FAMILIES: G1Family[] = [
  { id: 'count', levels: ALL, make: count },
  { id: 'lineRead', levels: ALL, make: lineRead },
  { id: 'after', levels: ALL, make: after },
  { id: 'before', levels: ALL, make: before },
  { id: 'missing', levels: ALL, make: missing },
  { id: 'compare', levels: ALL, make: compare },
  { id: 'between', levels: ['teens', 'mixed'], make: between },
  { id: 'tenAndOnes', levels: ['teens', 'mixed'], make: tenAndOnes },
  { id: 'tenPlus', levels: ['teens', 'mixed'], make: tenPlus },
];

export const NUMBERS_TO_20_CONFIG = {
  id: NUMBERS_TO_20_ID,
  i18nPrefix: KEY,
  families: NUMBERS_TO_20_FAMILIES,
  levels: NUMBERS_TO_20_LEVELS,
  rulesVersion: 1,
};

export const numbersTo20Activity = defineGrade1Activity(NUMBERS_TO_20_CONFIG);
