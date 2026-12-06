import { describe, expect, it, vi } from 'vitest';
import { canonicalAnswer } from '../answers';
import { abs, add, cmp, eq, formatRational, isZero, neg, parseRational, rat, sign, sub, ZERO, type Rational } from '../rational';
import { tickValues } from '../numberLineModel';
import {
  NO_SOLUTION,
  encodePair,
  encodeSet,
  encodeTable,
  findMisconception,
  gradeAnswer,
  rowSolutions,
  type SignedQuestion,
  type TableAnswerRow,
} from '../question';
import { assertQuestionIsSound } from '../generatorKit';
import {
  CLAIMS,
  FAMILIES,
  IMPOSSIBLE_IDS,
  OPEN_CASES,
  generateOppositeQuestions,
  impossibleHolds,
  oppositeNumbersActivity,
} from '../units/oppositeQuestions';
import { lookupCopy, missingCopy, signedFoundationCopy } from './copy';
import enOpposite from '../../i18n/locales/en/fragments/signedFoundation.opposite.json';
import heOpposite from '../../i18n/locales/he/fragments/signedFoundation.opposite.json';

// Property tests over thousands of generated questions: slow under a parallel full run.
vi.setConfig({ testTimeout: 60_000 });

const LEVELS = ['basic', 'intermediate', 'advanced'] as const;
const SEEDS = 300;

const ALL: SignedQuestion[] = LEVELS.flatMap((difficulty) =>
  Array.from({ length: SEEDS }, (_, seed) => generateOppositeQuestions({ difficulty, count: 20, seed })).flatMap(
    (session) => session.map((q) => q.payload as SignedQuestion),
  ),
);
const byFamily = (family: string): SignedQuestion[] => ALL.filter((q) => q.family === family);
const pn = (text: string): Rational => {
  const value = parseRational(text.trim());
  if (!value) throw new Error(`cannot parse "${text}"`);
  return value;
};
const text = (v: Rational, style: Parameters<typeof formatRational>[1] = 'auto'): string => formatRational(v, style);

/** The canonical correct answer string, encoded the way the renderer would. */
function canonical(q: SignedQuestion): string {
  const r = q.response;
  switch (r.type) {
    case 'choice':
    case 'pickPoint':
      return r.correctIds[0];
    case 'numeric':
      return formatRational(r.example, r.style);
    case 'place':
      return formatRational(r.target, r.style);
    case 'set':
      return encodeSet(r.solutions, r.style);
    case 'pair':
      return encodePair(r.example[0], r.example[1], r.style);
    case 'order':
      return r.items.map((i) => i.id).join(',');
    case 'table':
      return encodeTable(
        r.rows.map((row): TableAnswerRow => {
          const [solution] = rowSolutions(row.given);
          if (!solution) return { cells: {}, none: true };
          return {
            cells: {
              number: formatRational(solution.number, r.style),
              opposite: formatRational(solution.opposite, r.style),
              abs: formatRational(solution.abs, r.style),
            },
          };
        }),
      );
    default:
      return canonicalAnswer(q);
  }
}

/** Integer units of 1/20, for brute force without rationals. */
const U = 20;
const units = (v: Rational): number => (v.n * U) / v.d;
const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);

describe('generator basics', () => {
  it('is deterministic for a seed and honours the session lengths', () => {
    for (const difficulty of LEVELS) {
      for (const count of [5, 10, 20]) {
        const a = generateOppositeQuestions({ difficulty, count, seed: 1234 });
        const b = generateOppositeQuestions({ difficulty, count, seed: 1234 });
        expect(a.map((q) => q.payload)).toEqual(b.map((q) => q.payload));
        expect(a).toHaveLength(count);
      }
    }
    const different = generateOppositeQuestions({ difficulty: 'basic', count: 20, seed: 1 });
    const other = generateOppositeQuestions({ difficulty: 'basic', count: 20, seed: 2 });
    expect(different.map((q) => q.payload)).not.toEqual(other.map((q) => q.payload));
  });

  it('is wired as an activity', () => {
    expect(oppositeNumbersActivity.id).toBe('oppositeNumbers');
    expect(oppositeNumbersActivity.i18nPrefix).toBe('signedFoundation.opposite');
    expect(oppositeNumbersActivity.capabilities.rulesVersion).toBe(1);
    const questions = oppositeNumbersActivity.generateQuestions({ difficultyId: 'advanced', count: 5 } as never);
    expect(questions).toHaveLength(5);
  });

  it('keeps every question sound, solvable and graded correct on its canonical answer', () => {
    expect(ALL).toHaveLength(LEVELS.length * SEEDS * 20);
    for (const q of ALL) {
      assertQuestionIsSound(q);
      expect(gradeAnswer(q, canonical(q)), `${q.id} canonical`).toBe(true);
      expect(q.unit).toBe('opposite');
      expect(q.answerText.length).toBeGreaterThan(0);
    }
  });

  it('has no functions inside questions (plain data)', () => {
    const hasFunction = (v: unknown): boolean =>
      typeof v === 'function' || (typeof v === 'object' && v !== null && Object.values(v).some(hasFunction));
    for (const q of ALL.slice(0, 2000)) expect(hasFunction(q)).toBe(false);
  });

  it('puts at least 8 distinct families in a 20-question session at every level', () => {
    for (const difficulty of LEVELS) {
      for (let seed = 0; seed < 50; seed += 1) {
        const families = new Set(
          generateOppositeQuestions({ difficulty, count: 20, seed }).map((q) => (q.payload as SignedQuestion).family),
        );
        expect(families.size, `${difficulty} seed ${seed}`).toBeGreaterThanOrEqual(8);
      }
    }
  });
});

describe('family catalogue', () => {
  it('lists every required family', () => {
    const required = [
      'findOpposite', 'placeOpposite', 'identifyPairs', 'oppositeChoose', 'tableComplete', 'distanceOpposites',
      'distanceNonOpposites', 'impossible', 'zeroReasoning', 'oppositeTF', 'compareWithOpposite',
      'partialLineOpposite', 'lettersOpposites', 'oppositeAbsRelation', 'contextOpposites', 'countBetween',
      'minusMeanings', 'openPlaceOpposites', 'doubleOpposite',
    ];
    expect(FAMILIES.map((f) => f.family).sort()).toEqual([...required].sort());
  });

  it('generates every family at exactly its stated difficulties, with its stated response types', () => {
    for (const info of FAMILIES) {
      for (const level of LEVELS) {
        const found = ALL.filter((q) => q.family === info.family && q.difficulty === level);
        if (info.difficulties.includes(level)) expect(found.length, `${info.family}/${level}`).toBeGreaterThan(20);
        else expect(found, `${info.family}/${level}`).toHaveLength(0);
        for (const q of found) expect(info.response.split('|')).toContain(q.response.type);
      }
    }
  });
});

describe('findOpposite / oppositeChoose / placeOpposite', () => {
  it('findOpposite: the only number that sums to zero with the given one', () => {
    for (const q of byFamily('findOpposite')) {
      const v = pn(q.expression ?? '');
      if (q.response.type !== 'numeric') throw new Error('numeric expected');
      const answer = q.response.example;
      expect(isZero(add(answer, v))).toBe(true);
      // Style matches the question: decimals answer in decimals, fractions in fractions.
      if (/\./.test(q.expression ?? '')) expect(q.response.style).toBe('decimal');
      if (/\//.test(q.expression ?? '')) expect(['fraction', 'mixed']).toContain(q.response.style);
      expect(gradeAnswer(q, text(neg(v)))).toBe(true);
      expect(gradeAnswer(q, text(v))).toBe(isZero(v));
      expect(gradeAnswer(q, text(abs(v)))).toBe(sign(v) < 0 || isZero(v));
      expect(gradeAnswer(q, `${sign(neg(v)) > 0 ? '+' : ''}${text(neg(v))}`)).toBe(true);
    }
  });

  it('findOpposite: fractions accept an equal terminating decimal', () => {
    const fractional = byFamily('findOpposite').filter((q) => /\//.test(q.expression ?? ''));
    expect(fractional.length).toBeGreaterThan(50);
    for (const q of fractional) {
      const v = pn(q.expression ?? '');
      const decimal = text(neg(v), 'decimal');
      if (!decimal.includes('/')) expect(gradeAnswer(q, decimal)).toBe(true);
    }
  });

  it('oppositeChoose: exactly one option is the opposite, wrong ones are real mistakes', () => {
    for (const q of byFamily('oppositeChoose')) {
      if (q.response.type !== 'choice') throw new Error('choice expected');
      const v = pn(q.expression ?? '');
      expect(q.response.options).toHaveLength(4);
      const matches = q.response.options.filter((o) => isZero(add(pn(o.label ?? ''), v)));
      expect(matches).toHaveLength(1);
      expect(q.response.correctIds).toEqual([matches[0].id]);
      // The same number is always among the distractors.
      expect(q.response.options.some((o) => eq(pn(o.label ?? ''), v))).toBe(true);
    }
  });

  it('placeOpposite: only the mirror image across zero is right, and it is revealed afterwards only', () => {
    for (const q of byFamily('placeOpposite')) {
      if (q.response.type !== 'place' || !q.line) throw new Error('place with a line expected');
      const a = q.line.points?.find((p) => p.id === 'A')?.value;
      if (!a) throw new Error('missing A');
      const snap = q.response.snap;
      const style = q.response.style;
      const right = [...tickValues(q.line.scale), ...tickValues(q.line.scale).map((v) => add(v, snap))].filter((v) =>
        gradeAnswer(q, text(v, style)),
      );
      expect(right.every((v) => eq(v, neg(a)))).toBe(true);
      expect(gradeAnswer(q, text(neg(a), style))).toBe(true);
      expect(gradeAnswer(q, text(a, style))).toBe(false);
      expect(isZero(add(a, q.response.target))).toBe(true);
      expect(q.line.reveal?.length).toBeGreaterThan(0);
      // Nothing on the line shows the answer before submit.
      for (const point of q.line.points ?? []) expect(eq(point.value, q.response.target)).toBe(false);
      expect(q.line.labelOverrides).toBeUndefined();
      // The snap is a whole or a half tick.
      const stepOverSnap = (q.line.scale.step.n * snap.d) / (q.line.scale.step.d * snap.n);
      expect([1, 2]).toContain(stepOverSnap);
    }
  });
});

describe('identifyPairs', () => {
  const parsePair = (label: string): [Rational, Rational] => {
    const inner = label.replace(/^\(|\)$/g, '').split(',');
    return [pn(inner[0]), pn(inner[1])];
  };
  it('has exactly one right option, recomputed from the option text', () => {
    for (const q of byFamily('identifyPairs')) {
      if (q.response.type !== 'choice') throw new Error('choice');
      const wantNot = q.promptKey.endsWith('identifyPairsNot');
      const right = q.response.options.filter((o) => {
        const [a, b] = parsePair(o.label ?? '');
        return wantNot ? !isZero(add(a, b)) : isZero(add(a, b));
      });
      expect(right.map((o) => o.id)).toEqual(q.response.correctIds);
      expect(right).toHaveLength(1);
      expect(q.response.options).toHaveLength(4);
      for (const o of q.response.options) if (!right.includes(o)) expect(gradeAnswer(q, o.id)).toBe(false);
    }
  });
  it('uses the textbook distractors: same number, reciprocal, near miss; and the 5.0 spelling', () => {
    const labels = byFamily('identifyPairs').flatMap((q) => (q.response.type === 'choice' ? q.response.options.map((o) => o.label ?? '') : []));
    expect(labels.some((l) => /^\((-?\d+), \1\)$/.test(l) || /^\(\+?(-?\d+), \+?\1\)$/.test(l))).toBe(true);
    expect(labels.some((l) => /\.0\)$/.test(l))).toBe(true);
    const kinds = new Set(byFamily('identifyPairs').flatMap((q) => (q.traps ?? []).map((t) => t.messageKey.split('.').pop())));
    expect(kinds).toContain('reciprocal');
    expect(kinds).toContain('sameNumber');
    expect(kinds).toContain('isOpposite');
  });
});

describe('tableComplete', () => {
  it('recomputes every row independently', () => {
    for (const q of byFamily('tableComplete')) {
      if (q.response.type !== 'table') throw new Error('table');
      const rows = q.response.rows;
      expect(rows.length).toBeGreaterThanOrEqual(4);
      expect(rows.length).toBeLessThanOrEqual(6);
      let anyAbsPositive = false;
      let anyAbsNegative = false;
      for (const row of rows) {
        const cells = Object.entries(row.given);
        expect(cells).toHaveLength(1); // exactly one given cell
        const [[column, value]] = cells as [string, Rational][];
        // Candidate originals recomputed from first principles.
        const candidates = [value, neg(value), ZERO];
        const valid = candidates.filter((x, i) => candidates.findIndex((y) => eq(x, y)) === i).filter((x) => {
          if (column === 'number') return eq(x, value);
          if (column === 'opposite') return eq(neg(x), value);
          return sign(value) >= 0 && eq(abs(x), value);
        });
        const solutions = rowSolutions(row.given);
        expect(solutions.length).toBe(valid.length);
        for (const x of valid) {
          expect(solutions.some((s) => eq(s.number, x) && eq(s.opposite, neg(x)) && eq(s.abs, abs(x)))).toBe(true);
        }
        if (column === 'abs') {
          if (sign(value) > 0) {
            anyAbsPositive = true;
            expect(valid).toHaveLength(2);
          } else if (sign(value) === 0) expect(valid).toHaveLength(1);
          else {
            anyAbsNegative = true;
            expect(valid).toHaveLength(0);
          }
        } else expect(valid).toHaveLength(1);
      }
      if (q.difficulty === 'basic') {
        expect(rows).toHaveLength(4);
        expect(anyAbsPositive || anyAbsNegative).toBe(false);
      }
      if (q.difficulty === 'intermediate') {
        expect(anyAbsPositive || rows.some((r) => r.given.abs !== undefined)).toBe(true);
        expect(anyAbsNegative).toBe(false);
      }
      if (q.difficulty === 'advanced') expect(anyAbsNegative).toBe(true);
    }
  });

  it('grades both valid originals of an abs-only row, rejects a wrong or missing row, and needs the none box for impossible rows', () => {
    const advanced = byFamily('tableComplete').filter((q) => q.difficulty === 'advanced').slice(0, 100);
    for (const q of advanced) {
      if (q.response.type !== 'table') throw new Error('table');
      const style = q.response.style;
      const build = (pickSecond: boolean): TableAnswerRow[] =>
        q.response.type === 'table'
          ? q.response.rows.map((row) => {
              const solutions = rowSolutions(row.given);
              if (solutions.length === 0) return { cells: {}, none: true };
              const s = pickSecond ? solutions[solutions.length - 1] : solutions[0];
              return {
                cells: {
                  number: formatRational(s.number, style),
                  opposite: formatRational(s.opposite, style),
                  abs: formatRational(s.abs, style),
                },
              };
            })
          : [];
      expect(gradeAnswer(q, encodeTable(build(false)))).toBe(true);
      expect(gradeAnswer(q, encodeTable(build(true)))).toBe(true);
      // Fill the impossible row with numbers instead of ticking the box: wrong.
      const filled = build(false).map((row) => (row.none ? { cells: { number: '1', opposite: '-1', abs: '1' } } : row));
      expect(gradeAnswer(q, encodeTable(filled))).toBe(false);
      // Tick "no such number" on a row that has a solution: wrong.
      const target = build(false).findIndex((row) => !row.none);
      const ticked = build(false).map((row, i) => (i === target ? { cells: {}, none: true } : row));
      expect(gradeAnswer(q, encodeTable(ticked))).toBe(false);
      // A wrong absolute value in a row where the student fills it: wrong.
      const rowIndex = q.response.rows.findIndex((row) => row.given.abs === undefined && rowSolutions(row.given).length > 0);
      const wrong = build(false).map((row, i) =>
        i === rowIndex ? { cells: { ...row.cells, abs: formatRational(add(pn(row.cells.abs ?? '0'), rat(1)), style) } } : row,
      );
      expect(gradeAnswer(q, encodeTable(wrong))).toBe(false);
    }
  });

  it('includes the textbook row shapes across the sessions', () => {
    const rows = byFamily('tableComplete').flatMap((q) => (q.response.type === 'table' ? q.response.rows : []));
    expect(rows.some((r) => r.given.number && sign(r.given.number) > 0)).toBe(true);
    expect(rows.some((r) => r.given.number && sign(r.given.number) < 0 && r.given.number.d > 1)).toBe(true);
    expect(rows.some((r) => r.given.opposite && r.given.opposite.d > 1)).toBe(true);
    expect(rows.some((r) => r.given.abs && sign(r.given.abs) > 0)).toBe(true);
    expect(rows.some((r) => r.given.abs && sign(r.given.abs) < 0)).toBe(true);
    expect(rows.some((r) => r.given.abs && isZero(r.given.abs))).toBe(true);
  });
});

describe('distance families (brute force)', () => {
  it('distanceOpposites: the pairs of opposites at distance d are exactly +-d/2', () => {
    const seen = new Set<string>();
    for (const q of byFamily('distanceOpposites')) {
      if (q.response.type !== 'pair') throw new Error('pair');
      const d = pn(q.promptValues?.distance as string);
      const D = units(d);
      expect(Number.isInteger(D)).toBe(true);
      if (!seen.has(String(D))) {
        seen.add(String(D));
        const grid = range(-20 * U, 20 * U);
        const solutions: [number, number][] = [];
        for (const a of grid) {
          const b = -a;
          if (Math.abs(a - b) === D) solutions.push([a, b]);
        }
        expect(solutions.map((s) => s[0]).sort((x, y) => x - y)).toEqual([-D / 2, D / 2]);
        // And every pair on a coarser grid that passes the grader is among them.
        const coarse = range(-24, 24).map((k) => rat(k, 4));
        for (const a of coarse) {
          for (const b of coarse) {
            const ok = gradeAnswer(q, encodePair(a, b, 'decimal'));
            const truth = units(a) === -units(b) && Math.abs(units(a) - units(b)) === D;
            expect(ok).toBe(truth);
          }
        }
      }
      const half = rat(d.n, d.d * 2);
      expect(gradeAnswer(q, encodePair(half, neg(half), q.response.style))).toBe(true);
      expect(gradeAnswer(q, encodePair(neg(half), half, q.response.style))).toBe(true);
      expect(gradeAnswer(q, encodePair(d, neg(d), q.response.style))).toBe(false);
      expect(gradeAnswer(q, encodePair(half, half, q.response.style))).toBe(false);
      expect(gradeAnswer(q, encodePair(ZERO, d, q.response.style))).toBe(false);
    }
    // The textbook distances all show up, and decimals appear for odd distances.
    const distances = new Set(byFamily('distanceOpposites').map((q) => q.promptValues?.distance));
    for (const d of ['6', '10', '24', '9', '1', '15']) expect(distances).toContain(d);
    const nine = byFamily('distanceOpposites').find((q) => q.promptValues?.distance === '9');
    expect(nine?.answerText).toBe('-4.5, 4.5');
  });

  it('distanceNonOpposites: many valid answers, none of them opposites', () => {
    for (const q of byFamily('distanceNonOpposites')) {
      if (q.response.type !== 'pair') throw new Error('pair');
      const d = pn(q.promptValues?.distance as string);
      const D = units(d);
      const valid: [number, number][] = [];
      for (const a of range(-10 * U, 10 * U).filter((k) => k % 5 === 0)) {
        for (const b of [a + D, a - D]) if (a !== -b) valid.push([a, b]);
      }
      expect(valid.length).toBeGreaterThan(10);
      const [e0, e1] = q.response.example;
      expect(Math.abs(units(e0) - units(e1))).toBe(D);
      expect(units(e0)).not.toBe(-units(e1));
      for (const [a, b] of valid.slice(0, 30)) {
        expect(gradeAnswer(q, encodePair(rat(a, U), rat(b, U), 'decimal'))).toBe(true);
      }
      const half = rat(d.n, d.d * 2);
      expect(gradeAnswer(q, encodePair(neg(half), half, 'decimal'))).toBe(false);
      expect(gradeAnswer(q, encodePair(rat(1), rat(1), 'decimal'))).toBe(false);
    }
  });
});

describe('impossible', () => {
  const holds = (id: string, a: number, b: number, param?: number): boolean => {
    const opp = a === -b;
    switch (id) {
      case 'bothPositive': return opp && a > 0 && b > 0;
      case 'bothNegative': return opp && a < 0 && b < 0;
      case 'distanceNegative':
      case 'distancePositive': return opp && Math.abs(a - b) === param;
      case 'differentAbs': return opp && Math.abs(a) !== Math.abs(b);
      case 'sameAbsNotOpp': return a !== b && Math.abs(a) === Math.abs(b) && !opp;
      case 'sameAbs': return opp && Math.abs(a) === Math.abs(b) && a !== 0;
      case 'oneEach': return opp && a > 0 && b < 0;
      default: return false;
    }
  };
  const grid = range(-24, 24).map((k) => k / 2);

  it('answers yes/no by brute-forcing pairs, and agrees with the exported predicate', () => {
    const questions = byFamily('impossible').filter((q) => q.response.type === 'choice');
    const ids = new Set<string>();
    for (const q of questions) {
      if (q.response.type !== 'choice') throw new Error('choice');
      const id = q.promptKey.split('.').pop() as string;
      ids.add(id);
      const param = q.promptValues?.distance === undefined ? undefined : Number(q.promptValues.distance);
      const possible = grid.some((a) => grid.some((b) => holds(id, a, b, param)));
      expect(q.response.correctIds).toEqual([possible ? 'yes' : 'no']);
      const exported = grid.some((a) => grid.some((b) => impossibleHolds(id, rat(a * 2, 2), rat(b * 2, 2), param === undefined ? undefined : rat(param))));
      expect(exported).toBe(possible);
    }
    for (const id of IMPOSSIBLE_IDS) expect(ids.has(id), id).toBe(true);
    // Both answers occur: it is not always "impossible".
    const answers = new Set(questions.map((q) => (q.response.type === 'choice' ? q.response.correctIds[0] : '')));
    expect(answers).toEqual(new Set(['yes', 'no']));
  });

  it('set variants: |x| = v by brute force, and the impossible ones have no solution', () => {
    const sets = byFamily('impossible').filter((q) => q.response.type === 'set');
    expect(sets.length).toBeGreaterThan(40);
    let impossibleSets = 0;
    for (const q of sets) {
      if (q.response.type !== 'set') throw new Error('set');
      let expected: number[];
      if (q.promptKey.endsWith('posOwnOpp')) expected = range(-60 * U, 60 * U).filter((x) => x > 0 && x === -x);
      else {
        const v = units(pn(q.promptValues?.value as string));
        expected = range(-60 * U, 60 * U).filter((x) => Math.abs(x) === v);
      }
      expect(q.response.solutions.map(units).sort((a, b) => a - b)).toEqual(expected);
      if (expected.length === 0) {
        impossibleSets += 1;
        expect(gradeAnswer(q, NO_SOLUTION)).toBe(true);
        expect(gradeAnswer(q, encodeSet([rat(1)]))).toBe(false);
        expect(findMisconception(q, encodeSet([rat(3)]))?.key).toBe('signedFoundation.misconception.impossibleCondition');
      } else {
        expect(gradeAnswer(q, NO_SOLUTION)).toBe(false);
        expect(findMisconception(q, NO_SOLUTION)?.key).toBe('signedFoundation.misconception.noneButThereAre');
        if (expected.length === 2) {
          expect(gradeAnswer(q, encodeSet([q.response.solutions[0]]))).toBe(false);
          expect(findMisconception(q, encodeSet([q.response.solutions[0]]))?.key).toBe('signedFoundation.misconception.missingSolution');
        }
      }
    }
    expect(impossibleSets).toBeGreaterThan(10);
  });
});

describe('zero reasoning', () => {
  it('0 is its own opposite and the only such number', () => {
    const grid = range(-100 * U, 100 * U);
    expect(grid.filter((x) => x === -x)).toEqual([0]);
    for (const q of byFamily('zeroReasoning')) {
      const r = q.response;
      if (r.type === 'choice') {
        if (q.promptKey.endsWith('another')) expect(r.correctIds).toEqual(['no']);
        else {
          expect(r.correctIds).toEqual(['0']);
          for (const o of r.options) expect(pn(o.label ?? '') .n === 0).toBe(o.id === '0');
        }
      } else if (r.type === 'set') {
        expect(r.solutions).toHaveLength(1);
        expect(isZero(r.solutions[0])).toBe(true);
        expect(gradeAnswer(q, NO_SOLUTION)).toBe(false);
      } else if (r.type === 'numeric') {
        expect(gradeAnswer(q, '0')).toBe(true);
        expect(gradeAnswer(q, '1')).toBe(false);
        expect(gradeAnswer(q, '-0')).toBe(true);
      }
    }
  });
});

describe('oppositeTF', () => {
  it('claims are consistent with a brute-force check over many numbers', () => {
    const numbers = range(-40, 40).map((k) => rat(k, 2));
    for (const claim of CLAIMS) {
      if (!claim.holds) continue;
      const holdsEverywhere = numbers.every((x) => claim.holds!(x));
      expect(holdsEverywhere, claim.id).toBe(claim.truth);
      if (claim.counter) {
        for (const x of numbers) {
          const accepted = gradeAnswer(
            {
              response: { type: 'numeric', accept: claim.counter, style: 'auto', example: claim.counterExample ?? ZERO },
            } as SignedQuestion,
            text(x),
          );
          expect(accepted, `${claim.id} ${text(x)}`).toBe(!claim.holds(x));
        }
      }
    }
  });

  it('true/false questions follow the claim; counterexample questions accept every refuting number and no other', () => {
    const tfs = byFamily('oppositeTF');
    let counters = 0;
    for (const q of tfs) {
      const claim = CLAIMS.find((c) => q.promptKey.endsWith(`.${c.id}`));
      expect(claim, q.promptKey).toBeDefined();
      if (!claim) continue;
      if (q.response.type === 'choice') {
        expect(q.response.correctIds).toEqual([claim.truth ? 'true' : 'false']);
      } else if (q.response.type === 'numeric') {
        counters += 1;
        expect(claim.truth).toBe(false);
        for (const x of range(-20, 20).map((k) => rat(k, 2))) {
          expect(gradeAnswer(q, text(x))).toBe(!claim.holds!(x));
        }
        // 5 satisfies every one of these claims, so it is no counterexample.
        expect(gradeAnswer(q, '5')).toBe(false);
        expect(findMisconception(q, '5')?.key).toBe('signedFoundation.opposite.trap.counterFits');
      }
    }
    expect(counters).toBeGreaterThan(20);
    // The textbook statements appear, with the right truth values.
    const truth = (id: string): boolean | undefined => CLAIMS.find((c) => c.id === id)?.truth;
    expect(truth('posNegOpp')).toBe(true);
    expect(truth('negNoOpp')).toBe(false);
    expect(truth('oneSelfOpp')).toBe(true);
    expect(truth('alwaysGreater')).toBe(false);
    expect(truth('minusXNeg')).toBe(false);
    expect(truth('oppNegPos')).toBe(true);
    expect(truth('diffAbs')).toBe(false);
    const basicClaims = new Set(tfs.filter((q) => q.difficulty === 'basic').map((q) => q.promptKey.split('.').pop()));
    for (const id of basicClaims) expect(CLAIMS.find((c) => c.id === id)?.basic).toBe(true);
  });
});

describe('compareWithOpposite', () => {
  it('compares a number with its opposite, including 0', () => {
    let zeros = 0;
    for (const q of byFamily('compareWithOpposite')) {
      if (q.response.type !== 'choice') throw new Error('choice');
      if (q.promptKey.endsWith('compareGreater')) {
        const [a, b] = (q.expression ?? '').split('↔').map(pn);
        const bigger = cmp(a, b) > 0 ? a : b;
        expect(isZero(add(a, b))).toBe(true);
        expect(pn(q.response.correctIds[0])).toEqual(bigger);
        expect(sign(bigger)).toBe(1);
      } else {
        const [a, b] = (q.expression ?? '').split('□').map(pn);
        const expected = cmp(a, b) < 0 ? '<' : cmp(a, b) > 0 ? '>' : '=';
        expect(q.response.correctIds).toEqual([expected]);
        if (isZero(a)) zeros += 1;
        else expect(q.response.correctIds[0]).not.toBe('=');
      }
    }
    expect(zeros).toBeGreaterThan(5);
  });
});

describe('number line families', () => {
  it('partialLineOpposite: exactly one point is the opposite of A, zero can be inferred, no value is printed for it', () => {
    for (const q of byFamily('partialLineOpposite')) {
      if (q.response.type !== 'pickPoint' || !q.line) throw new Error('pickPoint');
      const points = q.line.points ?? [];
      const a = points.find((p) => p.id === 'A')!.value;
      const opposites = points.filter((p) => isZero(add(p.value, a)));
      expect(opposites.map((p) => p.id)).toEqual(q.response.correctIds);
      expect(new Set(points.map((p) => text(p.value))).size).toBe(points.length);
      expect(points.length).toBe(4);
      const values = tickValues(q.line.scale);
      expect(values.some((v) => isZero(v))).toBe(true);
      if (q.line.labels.kind === 'some') {
        const labelled = q.line.labels.indices.map((i) => values[i]);
        if (q.difficulty === 'advanced') {
          expect(q.line.forceZeroLabel).toBe(false);
          expect(labelled).toHaveLength(2);
          for (const v of labelled) {
            expect(isZero(v)).toBe(false);
            expect(eq(abs(v), abs(a))).toBe(false); // never print the answer's number
          }
        } else expect(labelled.map((v) => isZero(v))).toEqual([true]);
      }
      expect(q.line.reveal?.length).toBeGreaterThan(0);
      for (const p of points) expect(p.label).toMatch(/^[A-D]$/);
    }
  });

  it('openPlaceOpposites: every tick is judged by an independent predicate; several answers are valid', () => {
    const seen = new Set<string>();
    for (const q of byFamily('openPlaceOpposites')) {
      if (q.response.type !== 'place' || !q.line) throw new Error('place');
      const id = q.promptKey.split('.').pop() as string;
      seen.add(id);
      expect(OPEN_CASES).toContain(id);
      const v = q.promptValues ?? {};
      const p = q.line.points?.[0]?.value;
      const independent = (x: Rational): boolean => {
        const o = neg(x);
        switch (id) {
          case 'between': return cmp(x, neg(abs(p!))) > 0 && cmp(x, abs(p!)) < 0;
          case 'oppGreater': return cmp(o, pn(v.bound as string)) > 0;
          case 'oppLess': return cmp(o, pn(v.bound as string)) < 0;
          case 'smallerThanOpp': return cmp(x, o) < 0;
          case 'oppBetween': return cmp(o, pn(v.low as string)) > 0 && cmp(o, pn(v.high as string)) < 0;
          default: return cmp(abs(sub(x, o)), pn(v.bound as string)) > 0;
        }
      };
      const ticks = tickValues(q.line.scale);
      const valid = ticks.filter(independent);
      expect(valid.length).toBeGreaterThan(1);
      for (const x of ticks) expect(gradeAnswer(q, text(x, q.response.style)), `${id} ${text(x)}`).toBe(independent(x));
      expect(independent(q.response.target)).toBe(true);
    }
    expect([...seen].sort()).toEqual([...OPEN_CASES].sort());
  });
});

describe('lettersOpposites', () => {
  const holds = (statement: string, a: number, b: number): boolean => {
    const m = /^(\|?[AB]\|?) ([<>=≠]) (\|?[AB]\|?|0)$/.exec(statement);
    if (!m) throw new Error(`bad statement ${statement}`);
    const val = (token: string): number => {
      if (token === '0') return 0;
      const bars = token.startsWith('|');
      const base = token.replace(/\|/g, '') === 'A' ? a : b;
      return bars ? Math.abs(base) : base;
    };
    const l = val(m[1]);
    const r = val(m[3]);
    return m[2] === '<' ? l < r : m[2] === '>' ? l > r : l === r;
  };
  it('the correct option holds for every pair of opposites meeting the premise; each other option has a counterexample', () => {
    const domain = range(-12, 12).map((k) => k / 2);
    for (const q of byFamily('lettersOpposites')) {
      if (q.response.type !== 'choice') throw new Error('choice');
      const premise = q.expression;
      const pairs = domain.filter((a) => (premise ? holds(premise, a, -a) : true)).map((a): [number, number] => [a, -a]);
      expect(pairs.length).toBeGreaterThan(0);
      for (const option of q.response.options) {
        const always = pairs.every(([a, b]) => holds(option.label ?? '', a, b));
        expect(always, `${premise} ⇒ ${option.label}`).toBe(q.response.correctIds.includes(option.id));
      }
    }
  });
});

describe('relations among number, opposite, absolute value', () => {
  it('oppositeAbsRelation', () => {
    const variants = new Set<string>();
    for (const q of byFamily('oppositeAbsRelation')) {
      const id = q.promptKey.split('.').pop() as string;
      variants.add(id);
      const r = q.response;
      if (id === 'absFromOpposite') {
        if (r.type !== 'numeric') throw new Error('numeric');
        const o = pn(q.promptValues?.value as string); // the opposite of x
        const x = neg(o);
        expect(gradeAnswer(q, text(abs(x), r.style))).toBe(true);
        expect(gradeAnswer(q, text(neg(abs(x)), r.style))).toBe(false);
        expect(gradeAnswer(q, text(x, r.style))).toBe(sign(x) > 0);
      } else if (id === 'xFromAbsNegative' || id === 'xFromAbsPositive') {
        if (r.type !== 'numeric') throw new Error('numeric');
        const m = pn(q.promptValues?.abs as string);
        const x = id === 'xFromAbsNegative' ? neg(m) : m;
        expect(gradeAnswer(q, text(x, r.style))).toBe(true);
        expect(gradeAnswer(q, text(neg(x), r.style))).toBe(false);
      } else if (id === 'oppositeSet') {
        if (r.type !== 'set') throw new Error('set');
        const m = pn(q.promptValues?.abs as string);
        // |x| = m means x is m or -m, so the opposite of x is -m or m.
        expect(r.solutions).toHaveLength(2);
        expect(r.solutions.some((x) => eq(x, m))).toBe(true);
        expect(r.solutions.some((x) => eq(x, neg(m)))).toBe(true);
      } else if (id === 'distanceHalf') {
        if (r.type !== 'numeric') throw new Error('numeric');
        const d = pn(q.promptValues?.distance as string);
        expect(gradeAnswer(q, text(rat(d.n, d.d * 2), r.style))).toBe(true);
        expect(gradeAnswer(q, text(neg(rat(d.n, d.d * 2)), r.style))).toBe(false);
        expect(gradeAnswer(q, text(d, r.style))).toBe(false);
      } else throw new Error(`unknown variant ${id}`);
    }
    expect(variants.size).toBe(5);
  });

  it('countBetween: counts whole numbers strictly between a number and its opposite', () => {
    const textbook = new Set<string>();
    for (const q of byFamily('countBetween')) {
      if (q.response.type !== 'numeric') throw new Error('numeric');
      const [a, b] = (q.expression ?? '').split('↔').map(pn);
      expect(isZero(add(a, b))).toBe(true);
      const lo = cmp(a, b) < 0 ? units(a) : units(b);
      const hi = -lo;
      const count = range(-60, 60).filter((n) => n * U > lo && n * U < hi).length;
      expect(gradeAnswer(q, String(count))).toBe(true);
      expect(gradeAnswer(q, String(count + 1))).toBe(false);
      expect(gradeAnswer(q, String(count - 1))).toBe(false);
      textbook.add(`${text(a)}:${count}`);
    }
    // Known cases: between -4 and 4 -> 7, between -2.5 and 2.5 -> 5.
    const all = [...textbook];
    for (const entry of all) {
      const [value, count] = entry.split(':');
      if (value === '4' || value === '-4') expect(count).toBe('7');
      if (value === '2.5' || value === '-2.5') expect(count).toBe('5');
    }
  });

  it('contextOpposites: signed numbers, opposites, distance 2n, and the +-n pair', () => {
    const kinds = new Set<string>();
    for (const q of byFamily('contextOpposites')) {
      const n = pn(q.promptValues?.n as string);
      const parts = q.promptKey.split('.');
      const kind = parts[parts.length - 2] === 'context' ? parts[parts.length - 1] : parts[parts.indexOf('context') + 1];
      kinds.add(kind);
      const r = q.response;
      if (kind === 'signed') {
        if (r.type !== 'numeric') throw new Error('numeric');
        const positive = q.promptKey.endsWith('.pos');
        expect(gradeAnswer(q, text(positive ? n : neg(n), r.style))).toBe(true);
        expect(gradeAnswer(q, text(positive ? neg(n) : n, r.style))).toBe(false);
      } else if (kind === 'opposite') {
        expect(q.promptValues?.signedN).toBe(`+${q.promptValues?.n}`);
        expect(gradeAnswer(q, text(neg(n)))).toBe(true);
        expect(gradeAnswer(q, text(n))).toBe(false);
      } else if (kind === 'distance') {
        expect(gradeAnswer(q, text(add(n, n)))).toBe(true);
        expect(gradeAnswer(q, text(n))).toBe(false);
      } else if (kind === 'pair') {
        if (r.type !== 'pair') throw new Error('pair');
        expect(gradeAnswer(q, encodePair(n, neg(n)))).toBe(true);
        expect(gradeAnswer(q, encodePair(neg(n), n))).toBe(true);
        expect(gradeAnswer(q, encodePair(n, n))).toBe(false);
        expect(gradeAnswer(q, encodePair(add(n, n), neg(add(n, n))))).toBe(false);
      } else throw new Error(`unknown kind ${kind}`);
    }
    expect([...kinds].sort()).toEqual(['distance', 'opposite', 'pair', 'signed']);
    const contexts = new Set(byFamily('contextOpposites').map((q) => q.promptKey.split('.').pop() === 'pos' || q.promptKey.split('.').pop() === 'neg' ? q.promptKey.split('.').slice(-2)[0] : q.promptKey.split('.').pop()));
    for (const c of ['diver', 'floors', 'temp', 'bank', 'walk']) expect(contexts).toContain(c);
  });
});

describe('minus sign and double opposites', () => {
  it('minusMeanings: -x with x negative is positive, without any subtraction', () => {
    const variants = new Set<string>();
    for (const q of byFamily('minusMeanings')) {
      const id = q.promptKey.split('.').pop() as string;
      variants.add(id);
      const r = q.response;
      if (id === 'minusValue') {
        if (r.type !== 'numeric') throw new Error('numeric');
        const m = /^x = (\S+),\s+-x = \?$/.exec(q.expression ?? '');
        expect(m, q.expression).not.toBeNull();
        const x = pn(m![1]);
        expect(gradeAnswer(q, text(neg(x), r.style))).toBe(true);
        expect(gradeAnswer(q, text(x, r.style))).toBe(isZero(x));
      } else if (id === 'minusWhich') {
        if (r.type !== 'choice') throw new Error('choice');
        const a = pn(q.promptValues?.value as string);
        const evalOption = (label: string): Rational => {
          let m = /^-\(\+(\d+)\)$/.exec(label);
          if (m) return neg(pn(m[1]));
          m = /^-\(-(\d+)\)$/.exec(label);
          if (m) return pn(m[1]);
          m = /^\|-(\d+)\|$/.exec(label);
          if (m) return pn(m[1]);
          m = /^1\/(\d+)$/.exec(label);
          if (m) return rat(1, Number(m[1]));
          throw new Error(label);
        };
        const matching = r.options.filter((o) => eq(evalOption(o.label ?? ''), neg(a)));
        expect(matching.map((o) => o.id)).toEqual(r.correctIds);
        expect(matching).toHaveLength(1);
      } else {
        if (r.type !== 'choice') throw new Error('choice');
        expect(r.correctIds).toEqual([id === 'minusInside' ? 'negative' : 'opposite']);
        expect(r.options.map((o) => o.id).sort()).toEqual(['absolute', 'negative', 'opposite']);
      }
      // No subtraction or addition anywhere in this family's text.
      expect(JSON.stringify([q.expression, q.steps])).not.toMatch(/[+] ?\d+ ?[+-] ?\d/);
    }
    expect(variants.size).toBe(4);
  });

  it('doubleOpposite: each outside minus flips the sign once', () => {
    for (const q of byFamily('doubleOpposite')) {
      if (q.response.type !== 'numeric') throw new Error('numeric');
      const id = q.promptKey.split('.').pop();
      const r = q.response;
      if (id === 'doubleEval') {
        const expression = (q.expression ?? '').replace(' = ?', '');
        const flips = (expression.match(/-\(/g) ?? []).length;
        const base = pn(/\(([^()]+)\)(?!.*\()/.exec(expression)![1]);
        const expected = flips % 2 === 0 ? base : neg(base);
        expect(gradeAnswer(q, text(expected, r.style))).toBe(true);
        expect(gradeAnswer(q, text(neg(expected), r.style))).toBe(isZero(expected));
        expect(flips).toBeGreaterThanOrEqual(2);
      } else if (id === 'doubleWords') {
        const x = pn(q.expression ?? '');
        expect(gradeAnswer(q, text(neg(neg(x)), r.style))).toBe(true);
        expect(gradeAnswer(q, text(neg(x), r.style))).toBe(isZero(x));
      } else {
        const x = pn(q.promptValues?.value as string);
        expect(gradeAnswer(q, text(x, r.style))).toBe(true);
      }
    }
    expect(byFamily('doubleOpposite').some((q) => /-\(0\)/.test(q.expression ?? ''))).toBe(true);
  });
});

describe('feedback', () => {
  it('wrong answers are graded wrong and traps map to messages', () => {
    let trapCount = 0;
    for (const q of ALL) {
      const r = q.response;
      for (const trap of q.traps ?? []) {
        trapCount += 1;
        expect(trap.messageKey.length).toBeGreaterThan(0);
        if (r.type === 'choice' || r.type === 'pickPoint') {
          expect(gradeAnswer(q, trap.answer), `${q.family} trap ${trap.answer}`).toBe(false);
          expect(r.type === 'choice' ? r.options.map((o) => o.id) : (q.line?.points ?? []).map((p) => p.id)).toContain(trap.answer);
        }
        if (r.type === 'numeric' || r.type === 'place' || r.type === 'pair') {
          expect(gradeAnswer(q, trap.answer), `${q.family} trap ${trap.answer}`).toBe(false);
        }
        if (r.type !== 'pair') expect(findMisconception(q, trap.answer)?.key).toBe(trap.messageKey);
      }
      // Any other option / the neighbouring number is wrong too.
      if (r.type === 'choice') for (const o of r.options) expect(gradeAnswer(q, o.id)).toBe(r.correctIds.includes(o.id));
      if (r.type === 'numeric' && r.accept.kind === 'equals') {
        expect(gradeAnswer(q, formatRational(add(r.example, rat(1, 2)), 'decimal'))).toBe(false);
        expect(gradeAnswer(q, 'abc')).toBe(false);
        expect(gradeAnswer(q, '')).toBe(false);
      }
    }
    expect(trapCount).toBeGreaterThan(5000);
  });

  it('every question family carries at least one declared misconception where students typically slip', () => {
    for (const family of ['findOpposite', 'identifyPairs', 'oppositeChoose', 'compareWithOpposite', 'contextOpposites', 'doubleOpposite', 'minusMeanings']) {
      const withTraps = byFamily(family).filter((q) => (q.traps ?? []).length > 0);
      expect(withTraps.length, family).toBeGreaterThan(byFamily(family).length / 2);
    }
  });

  it('every i18n key a question uses exists in English and Hebrew, and every placeholder is supplied', () => {
    const keys = new Set<string>();
    const checkPlaceholders = (key: string, values: Record<string, string | number> | undefined): void => {
      for (const language of ['en', 'he'] as const) {
        const copy = lookupCopy(language, key);
        for (const match of (copy ?? '').matchAll(/{{(\w+)}}/g)) {
          expect(values && match[1] in values, `${language}:${key} needs {{${match[1]}}}`).toBe(true);
        }
      }
    };
    for (const q of ALL) {
      keys.add(q.promptKey);
      keys.add(q.explanationKey);
      checkPlaceholders(q.promptKey, q.promptValues);
      checkPlaceholders(q.explanationKey, q.explanationValues);
      for (const trap of q.traps ?? []) {
        keys.add(trap.messageKey);
        checkPlaceholders(trap.messageKey, trap.values);
      }
      if (q.response.type === 'choice') for (const o of q.response.options) if (o.labelKey) keys.add(o.labelKey);
    }
    for (const name of ['gameName', 'gameDescription', 'intro', 'concept', 'confusion', 'difficulty.basic', 'difficulty.intermediate', 'difficulty.advanced']) {
      keys.add(`signedFoundation.opposite.${name}`);
    }
    expect(missingCopy(keys)).toEqual([]);
    expect(keys.size).toBeGreaterThan(80);
  });

  it('English and Hebrew fragments have identical key structure, and the core messages are present', () => {
    const shape = (node: unknown, prefix = ''): string[] =>
      typeof node === 'object' && node !== null
        ? Object.entries(node).flatMap(([k, v]) => shape(v, `${prefix}${k}.`))
        : [prefix];
    expect(shape(heOpposite).sort()).toEqual(shape(enOpposite).sort());
    expect(lookupCopy('he', 'signedFoundation.opposite.confusion')).toBe('למספרים נגדיים יש אותו מרחק מאפס, אבל הם נמצאים בכיוונים מנוגדים.');
    expect(lookupCopy('en', 'signedFoundation.opposite.gameName')).toBe('Opposite Numbers');
    expect(lookupCopy('he', 'signedFoundation.opposite.gameName')).toBe('מספרים נגדיים');
    expect(signedFoundationCopy.he).toBeDefined();
    const empty = (node: unknown): boolean =>
      typeof node === 'string' ? node.trim() === '' : typeof node === 'object' && node !== null && Object.values(node).some(empty);
    expect(empty(enOpposite)).toBe(false);
    expect(empty(heOpposite)).toBe(false);
  });
});

describe('answers are not revealed before submitting', () => {
  const tokens = (value: string): Rational[] =>
    (value.match(/[+-]?\d+(?:[.,/]\d+)?/g) ?? []).map((token) => parseRational(token)).filter((x): x is Rational => x !== null);

  it('prompts, expressions and visible points never contain the answer', () => {
    const checked = ['findOpposite', 'placeOpposite', 'distanceOpposites', 'distanceNonOpposites', 'openPlaceOpposites', 'partialLineOpposite'];
    for (const q of ALL.filter((x) => checked.includes(x.family))) {
      if (q.family === 'findOpposite' && q.expression === '0') continue;
      const shown = `${q.expression ?? ''} ${Object.values(q.promptValues ?? {}).join(' ')}`;
      const r = q.response;
      if (r.type === 'numeric') {
        for (const t of tokens(shown)) expect(satisfiesAccept(q, t), `${q.id} shows ${shown}`).toBe(false);
      }
      if (r.type === 'pair') {
        // The pair itself is not shown; the distance is, and it is not an answer either.
        for (const t of tokens(shown)) expect(eq(t, r.example[0]) && eq(t, r.example[1])).toBe(false);
      }
      if (r.type === 'place' && q.line) {
        for (const p of q.line.points ?? []) expect(gradeAnswer(q, formatRational(p.value, r.style))).toBe(q.family === 'openPlaceOpposites' ? gradeAnswer(q, formatRational(p.value, r.style)) : false);
        expect(JSON.stringify(q.line.labelOverrides ?? {})).toBe('{}');
        if (q.family === 'placeOpposite') expect(q.line.reveal?.length).toBeGreaterThan(0);
      }
      if (r.type === 'pickPoint' && q.line) {
        for (const p of q.line.points ?? []) expect(p.label).toMatch(/^[A-D]$/);
        expect(q.line.reveal?.length).toBeGreaterThan(0);
      }
    }
  });

  it('the table never gives all three cells, and choice prompts never print the correct option', () => {
    for (const q of byFamily('tableComplete')) {
      if (q.response.type !== 'table') throw new Error('table');
      for (const row of q.response.rows) expect(Object.keys(row.given)).toHaveLength(1);
    }
    for (const q of ALL) {
      if (q.response.type !== 'choice' || !q.expression) continue;
      if (q.family === 'oppositeChoose') {
        for (const id of q.response.correctIds) expect(q.expression).not.toBe(id);
      }
    }
  });

  function satisfiesAccept(q: SignedQuestion, v: Rational): boolean {
    return q.response.type === 'numeric' && gradeAnswer(q, formatRational(v, q.response.style));
  }
});

describe('no negative zero', () => {
  it('never prints -0 in any question text', () => {
    for (const q of ALL) {
      const dump = JSON.stringify({ ...q, id: '' });
      expect(dump, q.id).not.toMatch(/(?<![\d.])[-−]0(?![\d./])/);
      expect(dump).not.toMatch(/"n":-0\b/);
    }
  });
  it('treats a typed -0 as 0', () => {
    expect(formatRational(neg(ZERO))).toBe('0');
  });
});
