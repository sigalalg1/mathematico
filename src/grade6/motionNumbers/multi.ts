import { builderFor, createG6Activity, decimalAnswer, gcdOf, pick, randomInt, showUnits, UNITS, type G6Builder, type G6Difficulty, type RandomSource } from './common';

/**
 * Topic `grade6MultiStep`: word problems that take more than one calculation. Finding the in-between quantity first (the
 * "intermediate question"), two-step problems and problems of three or four steps, with fractions of an amount, prices and
 * journeys in two legs. Every problem is solved by `solve` from whole numbers and thousandths, so each answer is exact.
 */

export const NS = 'grade6MotionNumbers.multi';

export type Kind = 'ribbon' | 'screws' | 'trail' | 'screws2' | 'ribbon2';

/** The raw numbers of a problem: counts and wholes as they are, prices and times in thousandths. */
export type Raw = Record<string, number>;

export interface Solved {
  /** Every result on the way, in thousandths; the last is the answer. */
  steps: number[];
  /** The quantity the in-between question asks for. */
  inner: number;
}

const U = UNITS;

/** Solves a problem from its raw numbers, or null when a step is not exact or a result is not positive. */
export function solve(kind: Kind, raw: Raw): Solved | null {
  let out: Solved;
  if (kind === 'ribbon') {
    const total = raw.n * raw.p;
    out = { steps: [total, raw.b * U - total], inner: total };
  } else if (kind === 'screws') {
    if ((raw.t * raw.a) % raw.d !== 0) return null;
    const used = (raw.t * raw.a) / raw.d;
    out = { steps: [used * U, (raw.t - used) * U], inner: used * U };
  } else if (kind === 'screws2') {
    if ((raw.t * raw.a) % raw.d !== 0) return null;
    const used1 = (raw.t * raw.a) / raw.d;
    const left1 = raw.t - used1;
    if ((left1 * raw.c) % raw.e !== 0) return null;
    const used2 = (left1 * raw.c) / raw.e;
    out = { steps: [used1 * U, left1 * U, used2 * U, (left1 - used2) * U], inner: left1 * U };
  } else if (kind === 'trail') {
    const first = raw.v1 * raw.t1;
    const second = raw.v2 * raw.t2;
    out = { steps: [first, second, first + second], inner: first };
  } else {
    const first = raw.n1 * raw.p1;
    const second = raw.n2 * raw.p2;
    const total = first + second;
    out = { steps: [first, second, total, raw.b * U - total], inner: total };
  }
  if (out.steps.some((step) => !Number.isInteger(step) || step <= 0)) return null;
  return out;
}

export interface Problem {
  kind: Kind;
  raw: Raw;
  solved: Solved;
}

const SPEEDS = (random: RandomSource, lo: number, hi: number): number => 4 * randomInt(random, lo, hi);
const nextMultiple = (value: number, step: number): number => Math.floor(value / step + 1) * step;

/** A price in thousandths: `places` places, not a whole number. */
const price = (random: RandomSource, places: number, lo: number, hi: number): number => {
  const step = 10 ** (3 - places);
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const value = randomInt(random, lo * 10 ** places, hi * 10 ** places) * step;
    if (value % U !== 0 && value % (step * 10) !== 0) return value;
  }
  return lo * U + step;
};

export function generateProblem(kind: Kind, difficulty: G6Difficulty, random: RandomSource): Problem {
  const level = difficulty === 'basic' ? 0 : difficulty === 'intermediate' ? 1 : 2;
  for (let attempt = 0; attempt < 500; attempt += 1) {
    let raw: Raw;
    if (kind === 'ribbon') {
      const n = randomInt(random, [2, 3, 5][level], [6, 12, 20][level]);
      const p = price(random, level === 0 ? 1 : 2, 1, [9, 15, 40][level]);
      raw = { n, p, b: nextMultiple((n * p) / U, [10, 10, 50][level]) };
    } else if (kind === 'screws') {
      const d = pick(random, level === 0 ? [2, 4, 5, 10] : [3, 4, 5, 6, 8, 10, 12]);
      raw = { d, a: randomInt(random, 1, d - 1), t: d * randomInt(random, [2, 5, 10][level], [10, 30, 60][level]) };
      if (gcdOf(raw.a, raw.d) !== 1) continue;
    } else if (kind === 'screws2') {
      const d = pick(random, level === 0 ? [2, 4, 5] : [2, 3, 4, 5, 6, 8, 10]);
      const e = pick(random, level === 0 ? [2, 4, 5] : [2, 3, 4, 5, 6, 8, 10]);
      raw = { d, e, a: randomInt(random, 1, d - 1), c: randomInt(random, 1, e - 1), t: d * e * randomInt(random, [1, 2, 4][level], [4, 8, 15][level]) };
      if (gcdOf(raw.a, raw.d) !== 1 || gcdOf(raw.c, raw.e) !== 1) continue;
    } else if (kind === 'trail') {
      const times = level === 0 ? [2, 3, 4] : level === 1 ? [0.5, 1.5, 2, 2.5, 3] : [0.25, 0.75, 1.25, 1.75, 2.25, 2.75, 3.5];
      raw = { v1: SPEEDS(random, 3, 12 + 4 * level), t1: Math.round(pick(random, times) * U), v2: SPEEDS(random, 3, 12 + 4 * level), t2: Math.round(pick(random, times) * U) };
      if (raw.v1 === raw.v2 && raw.t1 === raw.t2) continue;
    } else {
      const n1 = randomInt(random, 2, [5, 9, 14][level]);
      const n2 = randomInt(random, 2, [5, 9, 14][level]);
      const p1 = price(random, level === 0 ? 1 : 2, 1, [9, 12, 30][level]);
      const p2 = price(random, level === 0 ? 1 : 2, 1, [9, 12, 30][level]);
      raw = { n1, n2, p1, p2, b: nextMultiple((n1 * p1 + n2 * p2) / U, [10, 10, 50][level]) };
    }
    const solved = solve(kind, raw);
    if (solved && solved.inner !== solved.steps[solved.steps.length - 1]) return { kind, raw, solved };
  }
  const raw = { n: 3, p: 2500, b: 10 };
  return { kind: 'ribbon', raw, solved: solve('ribbon', raw)! };
}

export function assertSoundProblem(problem: Problem): void {
  const again = solve(problem.kind, problem.raw);
  if (!again) throw new Error('problem: every step must be exact and positive');
  if (JSON.stringify(again) !== JSON.stringify(problem.solved)) throw new Error('problem: the stored solution does not match the numbers');
  if (again.inner === again.steps[again.steps.length - 1]) throw new Error('problem: the in-between quantity differs from the final answer');
  if (problem.kind === 'ribbon' || problem.kind === 'ribbon2') {
    const total = problem.kind === 'ribbon' ? problem.raw.n * problem.raw.p : problem.raw.n1 * problem.raw.p1 + problem.raw.n2 * problem.raw.p2;
    if (problem.raw.b * U <= total) throw new Error('problem: the payment covers the price');
  }
}

/** Text parameters of the story (what the sentences say), from the raw numbers. */
export function paramsOf(problem: Problem): Record<string, string | number> {
  const r = problem.raw;
  switch (problem.kind) {
    case 'ribbon':
      return { n: r.n, p: showUnits(r.p), b: r.b };
    case 'screws':
      return { t: r.t, f: `${r.a}/${r.d}` };
    case 'screws2':
      return { t: r.t, f1: `${r.a}/${r.d}`, f2: `${r.c}/${r.e}` };
    case 'trail':
      return { v1: r.v1, t1: showUnits(r.t1), v2: r.v2, t2: showUnits(r.t2) };
    default:
      return { n1: r.n1, p1: showUnits(r.p1), n2: r.n2, p2: showUnits(r.p2), b: r.b };
  }
}

/** The numbers a child might wrongly use or report: every step result plus the given numbers. */
function slipsOf(problem: Problem, exclude: number): number[] {
  const r = problem.raw;
  const given = Object.entries(r).map(([key, value]) => (['p', 'p1', 'p2', 't1', 't2'].includes(key) ? value : value * U));
  const steps = problem.solved.steps;
  const last = steps[steps.length - 1];
  return [...steps, ...given, last + U, Math.abs(last - U), exclude * 10, last * 2].filter((value) => value !== exclude);
}

/* ---------------------------------------------------------------- the final answer */

const KINDS_TWO: Kind[] = ['ribbon', 'screws'];
const KINDS_MULTI: Kind[] = ['trail', 'screws2', 'ribbon2'];
const KINDS_INNER_BY_LEVEL: Record<G6Difficulty, Kind[]> = { basic: ['ribbon', 'screws'], intermediate: ['ribbon', 'screws', 'screws2'], hard: ['screws2', 'ribbon2', 'ribbon'] };

function finalBuilder(kinds: Kind[], prefix: string, typedFrom: 'basic' | 'intermediate'): G6Builder {
  return builderFor((difficulty, random, index) => {
    const kind = pick(random, kinds);
    const problem = generateProblem(kind, difficulty, random);
    assertSoundProblem(problem);
    const answer = problem.solved.steps[problem.solved.steps.length - 1];
    return decimalAnswer({
      id: `${prefix}-${index}`,
      prompt: `${kind} ${JSON.stringify(problem.raw)}`,
      units: answer,
      slips: slipsOf(problem, answer),
      random,
      difficulty,
      typedFrom,
      payload: { promptKey: `${NS}.story.${kind}`, promptParams: paramsOf(problem), visual: { kind: 'none' }, explainKey: `${NS}.explain.${kind}` },
    });
  });
}

export const twoStepBuilder: G6Builder = finalBuilder(KINDS_TWO, 'g6mst', 'intermediate');
export const multiBuilder: G6Builder = finalBuilder(KINDS_MULTI, 'g6msm', 'intermediate');

/* ---------------------------------------------------------------- the in-between question */

export const innerBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const kind = pick(random, KINDS_INNER_BY_LEVEL[difficulty]);
  const problem = generateProblem(kind, difficulty, random);
  assertSoundProblem(problem);
  const { inner } = problem.solved;
  return decimalAnswer({
    id: `g6msi-${index}`,
    prompt: `inner ${kind} ${JSON.stringify(problem.raw)}`,
    units: inner,
    slips: slipsOf(problem, inner),
    random,
    difficulty,
    typedFrom: null,
    payload: { promptKey: `${NS}.inner.${kind}`, promptParams: paramsOf(problem), visual: { kind: 'none' }, explainKey: `${NS}.explainInner.${kind}` },
  });
});

/* ---------------------------------------------------------------- activities */

export const MULTI_SKILLS = {
  inner: 'g6MsInner',
  twoStep: 'g6MsTwoStep',
  multi: 'g6MsMulti',
} as const;

export const multiActivities = [
  createG6Activity(MULTI_SKILLS.inner, `${NS}.skills.${MULTI_SKILLS.inner}`, innerBuilder),
  createG6Activity(MULTI_SKILLS.twoStep, `${NS}.skills.${MULTI_SKILLS.twoStep}`, twoStepBuilder),
  createG6Activity(MULTI_SKILLS.multi, `${NS}.skills.${MULTI_SKILLS.multi}`, multiBuilder),
];
