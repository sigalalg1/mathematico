/**
 * Independent re-checks of the G7A-08 questions. Nothing here calls a generator
 * helper to decide an answer: each check re-derives the truth from the drawn
 * rays (directions in degrees), from the numbers the question prints, or by
 * scanning every whole number for x, and compares it with what the question
 * says is right.
 */
import { describe, expect, it, vi } from 'vitest';
import { createSeededRandom } from '../generatorKit';
import type { SignedQuestion } from '../question';
import type { AngleFigure } from '../angles/angleModel';
import { SUM_FAMILIES, sumUnit } from '../units/angleSumQuestions';
import { BISECTOR_FAMILIES, bisectorUnit } from '../units/angleBisectorQuestions';
import { LINEAR_FAMILIES, linearUnit } from '../units/angleLinearQuestions';
import { VERTICAL_FAMILIES, verticalUnit } from '../units/angleVerticalQuestions';
import { REVIEW_FAMILIES, reviewUnit } from '../units/angleReviewQuestions';

vi.setConfig({ testTimeout: 180_000 });

type Level = 'basic' | 'intermediate' | 'advanced';
const LEVELS: Level[] = ['basic', 'intermediate', 'advanced'];
type Build = (input: { family: string; difficulty: Level; random: () => number; id: string }) => SignedQuestion;
interface Unit {
  name: string;
  families: Record<Level, string[]>;
  build: Build;
}
const UNITS: Unit[] = [
  { name: 'sum', families: SUM_FAMILIES, build: sumUnit.build as Build },
  { name: 'bis', families: BISECTOR_FAMILIES, build: bisectorUnit.build as Build },
  { name: 'lin', families: LINEAR_FAMILIES, build: linearUnit.build as Build },
  { name: 'vert', families: VERTICAL_FAMILIES, build: verticalUnit.build as Build },
  { name: 'review', families: REVIEW_FAMILIES, build: reviewUnit.build as Build },
];

const SEEDS = 120;

/** Every question of one family (any unit, any tier it appears in), over the seeds. */
function all(family: string): SignedQuestion[] {
  const out: SignedQuestion[] = [];
  for (const unit of UNITS) {
    for (const level of LEVELS) {
      if (!unit.families[level].some((name) => name === family || name.endsWith(`.${family}`))) continue;
      const wanted = unit.families[level].find((name) => name === family || name.endsWith(`.${family}`))!;
      for (let seed = 0; seed < SEEDS; seed += 1) {
        out.push(unit.build({ family: wanted, difficulty: level, random: createSeededRandom(seed * 104729 + 7), id: `bf-${unit.name}-${wanted}-${seed}` }));
      }
    }
  }
  if (out.length === 0) throw new Error(`no question of family ${family}`);
  return out;
}

// --- independent geometry ---------------------------------------------------------------------------------------------------

const dir = (f: AngleFigure, id: string): number => f.rays.find((ray) => ray.id === id)!.deg;
/** The smaller angle between two rays, from their drawn directions. */
const gap = (f: AngleFigure, a: string, b: string): number => {
  const d = Math.abs(dir(f, a) - dir(f, b)) % 360;
  return Math.min(d, 360 - d);
};
const near = (x: number, y: number) => Math.abs(x - y) < 1e-7;
const opposite = (f: AngleFigure, a: string, b: string) => near(gap(f, a, b), 180);
const names = (text: string): [string, string][] => [...text.matchAll(/∠(.)(.)(.)/g)].map((m) => [m[1], m[3]] as [string, string]);
const numberOf = (text: string): number => Number(/-?\d+/.exec(text.replace('−', '-'))![0]);
const answerOf = (q: SignedQuestion): number => Number(q.response.type === 'numeric' ? Number(q.response.example.n) / Number(q.response.example.d) : NaN);
const sorted = (pair: [string, string]) => [...pair].sort().join('');

function linearPair(f: AngleFigure, one: [string, string], two: [string, string]): boolean {
  const common = one.filter((ray) => two.includes(ray));
  if (common.length !== 1) return false;
  const a = one.find((ray) => ray !== common[0])!;
  const b = two.find((ray) => ray !== common[0])!;
  return opposite(f, a, b);
}
const vertical = (f: AngleFigure, one: [string, string], two: [string, string]): boolean =>
  (opposite(f, one[0], two[0]) && opposite(f, one[1], two[1])) || (opposite(f, one[0], two[1]) && opposite(f, one[1], two[0]));

function correctOptionIds(q: SignedQuestion): string[] {
  if (q.response.type !== 'choice') throw new Error('not a choice question');
  return q.response.correctIds;
}

// --- recognising pairs by their rays --------------------------------------------------------------------------------

describe('pairs are recognised by their rays, whatever the turn or the order of the letters', () => {
  it('linear pairs: exactly the pair with a common arm and opposite other arms is right', () => {
    let wrong = 0;
    for (const q of all('isLinearPair')) {
      const f = q.angle!;
      const right = correctOptionIds(q);
      expect(right).toHaveLength(1);
      for (const option of (q.response as Extract<SignedQuestion['response'], { type: 'choice' }>).options) {
        const [one, two] = names(option.label ?? option.id);
        expect(linearPair(f, one, two), `${q.id}: ${option.id}`).toBe(right.includes(option.id));
        if (!right.includes(option.id)) wrong += 1;
      }
    }
    expect(wrong).toBeGreaterThan(100);
  });

  it('vertical angles: the right option has opposite rays; the others are neighbours', () => {
    for (const q of all('identifyPair')) {
      const f = q.angle!;
      const right = correctOptionIds(q);
      for (const option of (q.response as Extract<SignedQuestion['response'], { type: 'choice' }>).options) {
        const [one, two] = names(option.label ?? option.id);
        expect(vertical(f, one, two), `${q.id}: ${option.id}`).toBe(right.includes(option.id));
      }
    }
  });

  it('"which angle must equal this one": the right option is the vertical angle, and it has the same size', () => {
    for (const q of all('whichEqual')) {
      const f = q.angle!;
      const given = names(String(q.promptValues!.one))[0];
      const options = (q.response as Extract<SignedQuestion['response'], { type: 'choice' }>).options;
      for (const option of options) {
        const pair = names(option.label ?? option.id)[0];
        const isRight = correctOptionIds(q).includes(option.id);
        expect(vertical(f, given, pair)).toBe(isRight);
        if (isRight) expect(near(gap(f, given[0], given[1]), gap(f, pair[0], pair[1]))).toBe(true);
      }
    }
  });

  it('the angle made by two side-by-side angles runs from the outer arm of one to the outer arm of the other', () => {
    for (const q of all('nameWhole')) {
      const f = q.angle!;
      const [one, two] = [names(String(q.promptValues!.one))[0], names(String(q.promptValues!.two))[0]];
      const shared = one.find((ray) => two.includes(ray))!;
      const outer = sorted([one.find((ray) => ray !== shared)!, two.find((ray) => ray !== shared)!] as [string, string]);
      for (const option of (q.response as Extract<SignedQuestion['response'], { type: 'choice' }>).options) {
        const pair = names(option.label ?? option.id)[0];
        const isRight = correctOptionIds(q).includes(option.id);
        expect(sorted(pair) === outer).toBe(isRight);
        if (isRight) expect(near(gap(f, pair[0], pair[1]), gap(f, one[0], one[1]) + gap(f, two[0], two[1]))).toBe(true);
      }
    }
  });
});

describe('equations offered as choices are decided by measuring the drawing', () => {
  it('exactly the true equation is marked right', () => {
    let checked = 0;
    for (const q of all('chooseEquation')) {
      const f = q.angle!;
      for (const option of (q.response as Extract<SignedQuestion['response'], { type: 'choice' }>).options) {
        const [lhsText, rhsText] = (option.label ?? option.id).split('=');
        const lhs = names(lhsText).map((pair) => gap(f, pair[0], pair[1]))[0];
        const rhs = names(rhsText).reduce((sum, pair) => sum + gap(f, pair[0], pair[1]), 0);
        expect(near(lhs, rhs), `${q.id}: ${option.id}`).toBe(correctOptionIds(q).includes(option.id));
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(400);
  });

  it('the student\'s wrong equation is really false in the picture', () => {
    for (const q of all('errorDiagnosis')) {
      const f = q.angle!;
      const [lhsText, rhsText] = String(q.promptValues!.claim).split('=');
      const lhs = gap(f, ...(names(lhsText)[0] as [string, string]));
      const rhs = names(rhsText).reduce((sum, pair) => sum + gap(f, pair[0], pair[1]), 0);
      expect(near(lhs, rhs), q.id).toBe(false);
    }
  });

  it('"is the sum equation true": the answer agrees with the numbers printed on the arcs', () => {
    const seen = new Set<string>();
    for (const q of all('overlapCheck')) {
      const [whole, one, two] = ['whole', 'one', 'two'].map((key) => names(String(q.promptValues![key]))[0]);
      const measure = (pair: [string, string]) => gap(q.angle!, pair[0], pair[1]);
      const holds = near(measure(one) + measure(two), measure(whole));
      expect(correctOptionIds(q)).toEqual([holds ? 'true' : 'false']);
      seen.add(`${holds}`);
    }
    expect(seen.size).toBe(2);
  });
});

// --- x: scan every whole number --------------------------------------------------------------------------------------------

/** `(3x − 12)°` as a function of x (the labels use the real minus sign). */
function expression(label: string): (x: number) => number {
  const text = label.replace(/[()°\s]/g, '').replace(/−/g, '-');
  const match = /^(\d*)x([+-]\d+)?$/.exec(text);
  if (!match) throw new Error(`cannot read ${label}`);
  const p = match[1] === '' ? 1 : Number(match[1]);
  const q = match[2] ? Number(match[2]) : 0;
  return (x) => p * x + q;
}

const labelsOf = (q: SignedQuestion) => q.angle!.arcs.map((arc) => arc.label ?? '').filter((label) => label.includes('x'));
const entriesOf = (q: SignedQuestion) => Object.fromEntries(Object.entries(q.promptValues!).map(([key, value]) => [key, String(value)]));

type Relation = (first: number, second: number, q: SignedQuestion) => boolean;
function scanX(family: string, relation: Relation, expected: (x: number, first: number, second: number, q: SignedQuestion) => number) {
  it(`${family}: the one whole number x that fits the facts gives the answer`, () => {
    for (const q of all(family)) {
      const [e1, e2] = labelsOf(q).map(expression);
      const solutions: number[] = [];
      for (let x = -200; x <= 400; x += 1) {
        const first = e1(x);
        const second = e2(x);
        if (first > 0 && second > 0 && relation(first, second, q)) solutions.push(x);
      }
      expect(solutions, q.id).toHaveLength(1);
      const x = solutions[0];
      expect(answerOf(q), `${q.id} ${labelsOf(q).join(' ; ')}`).toBe(expected(x, e1(x), e2(x), q));
    }
  });
}

describe('angles written with x', () => {
  const askX = (q: SignedQuestion) => /\.(eqX|exprX)$/.test(q.promptKey);
  scanX('eqAlgebra', (a, b, q) => a + b === numberOf(entriesOf(q).w), (x, _a, b, q) => (askX(q) ? x : b));
  scanX('bisectorExpr', (a, b) => a === b, (x, a, _b, q) => (askX(q) ? x : 2 * a));
  scanX('exprPair', (a, b) => a + b === 180, (x, a, b, q) => (askX(q) ? x : Math.max(a, b)));
  scanX('exprVertical', (a, b) => a === b, (x, a, _b, q) => (askX(q) ? x : a));
  scanX('chainSteps', (a, b) => a + b === 180, (_x, a) => a);
});

// --- numbers printed in the question -------------------------------------------------------------------------------------------

describe('answers re-derived from the printed numbers', () => {
  it('ratio of a linear pair', () => {
    for (const q of all('ratioPair')) {
      const m = Number(q.promptValues!.m);
      const n = Number(q.promptValues!.n);
      const pick = q.promptKey.endsWith('ratioLarger') ? Math.max(m, n) : Math.min(m, n);
      expect(answerOf(q)).toBe((180 * pick) / (m + n));
    }
  });

  it('"can angles of a and b be a linear pair"', () => {
    for (const q of all('possible')) {
      const sum = numberOf(String(q.promptValues!.a)) + numberOf(String(q.promptValues!.b));
      expect(correctOptionIds(q)).toEqual([sum === 180 ? 'yes' : 'no']);
    }
  });

  it('"do two angles that add to 180 make a linear pair" with no shared arm: never, and the figure shows no shared arm', () => {
    for (const q of all('notAdjacent')) {
      const [one, two] = [names(String(q.promptValues!.one))[0], names(String(q.promptValues!.two))[0]];
      expect(one.some((ray) => two.includes(ray))).toBe(false);
      expect(numberOf(String(q.promptValues!.a)) + numberOf(String(q.promptValues!.b))).toBe(180);
      expect(correctOptionIds(q)).toEqual(['no']);
    }
  });

  it('is the ray a bisector: equal numbers yes, unequal no, one missing cannot tell', () => {
    for (const q of all('isBisector')) {
      const a = numberOf(String(q.promptValues!.a));
      const b = numberOf(String(q.promptValues!.b));
      const key = q.promptKey.split('.').pop();
      const expected = key === 'unknown' ? 'unknown' : a === b ? 'yes' : 'no';
      expect(correctOptionIds(q)).toEqual([expected]);
      expect(key === 'equal' ? a === b : key === 'unequal' ? a !== b : true).toBe(true);
    }
  });

  it('coordinate symmetry: a ray bisects exactly when it is along the sum of the two unit vectors', () => {
    const seen = new Set<string>();
    for (const q of all('coordSymmetry')) {
      const read = (text: string) => {
        const m = /\((-?\d+), (-?\d+)\)/.exec(text)!;
        return { x: Number(m[1]), y: Number(m[2]) };
      };
      const P = read(String(q.promptValues!.p));
      const Qp = read(String(q.promptValues!.q));
      const R = read(String(q.promptValues!.r));
      const up = Math.hypot(P.x, P.y);
      const uq = Math.hypot(Qp.x, Qp.y);
      const sx = P.x / up + Qp.x / uq;
      const sy = P.y / up + Qp.y / uq;
      const bisects = Math.abs(R.x * sy - R.y * sx) < 1e-9 && R.x * sx + R.y * sy > 0;
      expect(correctOptionIds(q)).toEqual([bisects ? 'yes' : 'no']);
      seen.add(String(bisects));
    }
    expect(seen.size).toBe(2);
  });

  it('can the angle be found: the verdict follows the facts the question prints', () => {
    const checks: [string, (q: SignedQuestion) => boolean][] = [
      ['determined', (q) => numberOf(String(q.promptValues!.a)) > numberOf(String(q.promptValues!.w))],
      ['determinedBis', (q) => numberOf(String(q.promptValues!.a)) !== numberOf(String(q.promptValues!.b))],
      ['determinedLinear', (q) => numberOf(String(q.promptValues!.a)) + numberOf(String(q.promptValues!.b)) !== 180],
      ['determinedVert', (q) => numberOf(String(q.promptValues!.a)) !== numberOf(String(q.promptValues!.b))],
    ];
    for (const [family, contradicts] of checks) {
      const seen = new Set<string>();
      for (const q of all(family)) {
        const kind = q.promptKey.split('.').pop()!;
        seen.add(kind);
        expect(correctOptionIds(q)).toEqual([kind]);
        // A contradiction question really contradicts itself; the other two do not.
        if (kind === 'contradiction') expect(contradicts(q), q.id).toBe(true);
      }
      expect(seen).toEqual(new Set(['determined', 'insufficient', 'contradiction']));
    }
  });

  it('three lines through a point: the six angles are a, b, c, a, b, c with a + b + c = 180', () => {
    for (const q of all('threeLines')) {
      const f = q.angle!;
      const rays = f.rays.map((ray) => ray.id);
      const [A, B, C, D, E, F] = rays;
      const around = [gap(f, A, B), gap(f, B, C), gap(f, C, D), gap(f, D, E), gap(f, E, F), gap(f, F, A)];
      expect(around[0] + around[1] + around[2]).toBeCloseTo(180, 6);
      expect(near(around[0], around[3]) && near(around[1], around[4]) && near(around[2], around[5])).toBe(true);
    }
  });
});

// --- the figure itself is the proof ----------------------------------------------------------------------------------------------

describe('figures that carry equal marks or a right-angle square', () => {
  it('marked-equal arcs really are equal in the drawing, and a right-angle square is 90 degrees in the drawing', () => {
    let ticks = 0;
    let rights = 0;
    for (const unit of UNITS) {
      for (const level of LEVELS) {
        for (const family of new Set(unit.families[level])) {
          for (let seed = 0; seed < 40; seed += 1) {
            const q = unit.build({ family, difficulty: level, random: createSeededRandom(seed * 31 + 5), id: `tick-${seed}` });
            const f = q.angle!;
            if (f.notToScale) continue;
            for (const group of [1, 2, 3]) {
              const arcs = f.arcs.filter((arc) => arc.ticks === group);
              for (const arc of arcs) {
                expect(near(gap(f, arc.from, arc.to), gap(f, arcs[0].from, arcs[0].to)), q.id).toBe(true);
                ticks += 1;
              }
            }
            for (const arc of [...f.arcs, ...(f.reveal ?? [])]) {
              if (!arc.right) continue;
              expect(near(gap(f, arc.from, arc.to), 90), q.id).toBe(true);
              rights += 1;
            }
          }
        }
      }
    }
    expect(ticks).toBeGreaterThan(100);
    expect(rights).toBeGreaterThan(20);
  });
});
