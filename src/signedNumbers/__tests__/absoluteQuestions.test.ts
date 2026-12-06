import { describe, expect, it, vi } from 'vitest';
import { abs, add, cmp, eq, formatRational, mul, neg, parseRational, rat, sub, type Rational } from '../rational';
import { tickIndexOf } from '../numberLineModel';
import { encodeOrder, encodePair, encodeSet, findMisconception, gradeAnswer, satisfies, type SignedDifficulty, type SignedQuestion } from '../question';
import { assertQuestionIsSound } from '../generatorKit';
import { FAMILIES, absoluteValueActivity, familiesFor, generateAbsoluteQuestions } from '../units/absoluteQuestions';
import { missingCopy } from './copy';

// Property tests over thousands of generated questions: slow under a parallel full run.
vi.setConfig({ testTimeout: 60_000 });

const LEVELS: SignedDifficulty[] = ['basic', 'intermediate', 'advanced'];
const SEEDS = 300;

const sessionOf = (difficulty: SignedDifficulty, seed: number, count = 20): SignedQuestion[] =>
  generateAbsoluteQuestions({ difficulty, count, seed }).map((entry) => entry.payload as SignedQuestion);

function allQuestions(count = 20, seeds = SEEDS): SignedQuestion[] {
  const out: SignedQuestion[] = [];
  for (const level of LEVELS) for (let seed = 1; seed <= seeds; seed += 1) out.push(...sessionOf(level, seed, count));
  return out;
}

const QUESTIONS = allQuestions();
const byFamily = (family: string): SignedQuestion[] => QUESTIONS.filter((q) => q.family === family);

// --- independent evaluator (does not use the generator) ---------------------------------------

function evalTerm(text: string): Rational {
  const t = text.trim();
  let m = /^\((.*)\)$/.exec(t);
  if (m) return evalExpr(m[1]);
  m = /^-([|(].*)$/.exec(t);
  if (m) return neg(evalTerm(m[1]));
  m = /^\|(.+)\|$/.exec(t);
  if (m) return abs(evalExpr(m[1]));
  const value = parseRational(t);
  if (!value) throw new Error(`cannot parse term "${t}"`);
  return value;
}

function evalExpr(text: string): Rational {
  const parts = text.trim().split(/ ([+\-·]) /);
  let result = evalTerm(parts[0]);
  for (let i = 1; i < parts.length; i += 2) {
    const right = evalTerm(parts[i + 1]);
    result = parts[i] === '+' ? add(result, right) : parts[i] === '-' ? sub(result, right) : mul(result, right);
  }
  return result;
}

type Relation = '<' | '≤' | '>' | '≥' | '=';
const relationHolds = (op: Relation, a: Rational, b: Rational): boolean => {
  const c = cmp(a, b);
  return op === '<' ? c < 0 : op === '≤' ? c <= 0 : op === '>' ? c > 0 : op === '≥' ? c >= 0 : c === 0;
};

/** Does a (possibly chained) relation such as "-9 < x < 3" or "|x| + 4 = 1" hold, with variables substituted? */
function holds(expression: string, vars: Record<string, Rational>): boolean {
  let text = expression;
  for (const [name, value] of Object.entries(vars)) text = text.replace(new RegExp(`\\b${name}\\b`, 'g'), `(${formatRational(value)})`);
  const pieces = text.split(/ (<|≤|>|≥|=) /);
  for (let i = 0; i + 2 < pieces.length; i += 2) {
    if (!relationHolds(pieces[i + 1] as Relation, evalExpr(pieces[i]), evalExpr(pieces[i + 2]))) return false;
  }
  return true;
}

const grid = (from: number, to: number, perUnit: number): Rational[] =>
  Array.from({ length: (to - from) * perUnit + 1 }, (_, i) => rat(from * perUnit + i, perUnit));

const stripAsk = (expression: string | undefined): string => (expression ?? '').replace(/ = \?$/, '');

function exampleOf(q: SignedQuestion): Rational {
  if (q.response.type !== 'numeric') throw new Error('not numeric');
  return q.response.example;
}

// --- 1. determinism ------------------------------------------------------------------------------

describe('determinism', () => {
  it('same seed gives identical questions, different seeds differ', () => {
    for (const level of LEVELS) {
      for (const seed of [1, 7, 99, 12345]) {
        expect(JSON.stringify(sessionOf(level, seed))).toBe(JSON.stringify(sessionOf(level, seed)));
      }
      expect(JSON.stringify(sessionOf(level, 1))).not.toBe(JSON.stringify(sessionOf(level, 2)));
    }
  });
  it('is plain data (no functions inside questions)', () => {
    for (const q of QUESTIONS.slice(0, 2000)) expect(JSON.parse(JSON.stringify(q))).toEqual(q);
  });
});

// --- 2. soundness and canonical answers ---------------------------------------------------------

describe('soundness', () => {
  it('every question is sound and its canonical answer is graded correct', () => {
    expect(QUESTIONS.length).toBe(LEVELS.length * SEEDS * 20);
    for (const q of QUESTIONS) {
      assertQuestionIsSound(q);
      const r = q.response;
      if (r.type === 'numeric') expect(gradeAnswer(q, formatRational(r.example, r.style))).toBe(true);
      else if (r.type === 'set') expect(gradeAnswer(q, encodeSet(r.solutions, r.style))).toBe(true);
      else if (r.type === 'pair') expect(gradeAnswer(q, encodePair(r.example[0], r.example[1], r.style))).toBe(true);
      else if (r.type === 'choice' || r.type === 'pickPoint') for (const id of r.correctIds) expect(gradeAnswer(q, id)).toBe(true);
      else if (r.type === 'order') {
        const ids = [...r.items].sort((a, b) => cmp(a.key, b.key)).map((i) => i.id);
        expect(gradeAnswer(q, encodeOrder(ids))).toBe(true);
      }
      expect(q.answerText.length).toBeGreaterThan(0);
    }
  });
  it('is exposed as the existing activity id', () => {
    expect(absoluteValueActivity.id).toBe('absoluteValue');
    expect(absoluteValueActivity.i18nPrefix).toBe('signedFoundation.absolute');
    expect(absoluteValueActivity.capabilities.rulesVersion).toBe(3);
    expect(absoluteValueActivity.generateQuestions({ difficultyId: 'hard', count: 10 })).toHaveLength(10);
  });
});

// --- 3. independent recomputation per family -------------------------------------------------------

describe('calcAbs, outsideMinus, absExpression, fractionsDecimalsAbs (expression families)', () => {
  it('numeric expression answers are recomputed from the expression', () => {
    for (const family of ['calcAbs', 'outsideMinus', 'absExpression', 'fractionsDecimalsAbs']) {
      for (const q of byFamily(family)) {
        if (q.response.type !== 'numeric') continue;
        expect(eq(exampleOf(q), evalExpr(stripAsk(q.expression)))).toBe(true);
        // exactly one accepted value on a fine grid
        const accepted = grid(-30, 30, 2).filter((v) => satisfies(v, q.response.type === 'numeric' ? q.response.accept : { kind: 'equals', values: [] }));
        expect(accepted.every((v) => eq(v, exampleOf(q)))).toBe(true);
      }
    }
  });
  it('|0| = 0 and -|-7| = -7', () => {
    expect(evalExpr('|0|').n).toBe(0);
    expect(formatRational(evalExpr('-|-7|'))).toBe('-7');
    expect(formatRational(evalExpr('-(-|-3|)'))).toBe('3');
    expect(formatRational(evalExpr('|+13 1/8|'), 'mixed')).toBe('13 1/8');
    const zero = byFamily('calcAbs').find((q) => q.expression === '|0| = ?');
    expect(zero).toBeDefined();
    expect(gradeAnswer(zero as SignedQuestion, '0')).toBe(true);
    expect(gradeAnswer(zero as SignedQuestion, '1')).toBe(false);
    const outside = byFamily('outsideMinus').find((q) => q.expression === '-|-7| = ?');
    if (outside) {
      expect(gradeAnswer(outside, '-7')).toBe(true);
      expect(gradeAnswer(outside, '7')).toBe(false);
      expect(findMisconception(outside, '7')?.key).toContain('outsideMinus');
    }
  });
  it('the calcTrue choice has exactly the true equation correct', () => {
    const questions = byFamily('calcAbs').filter((q) => q.response.type === 'choice');
    expect(questions.length).toBeGreaterThan(0);
    for (const q of questions) {
      if (q.response.type !== 'choice') continue;
      const truths = q.response.options.filter((option) => {
        const [left, right] = (option.label ?? '').split(' = ');
        return eq(evalExpr(left), evalExpr(right));
      });
      expect(truths.map((o) => o.id)).toEqual(q.response.correctIds);
    }
  });
  it('contains traps for the minus-outside and negative-distance mistakes', () => {
    const q = byFamily('calcAbs').find((x) => x.expression === '|-7| = ?');
    if (q) expect(findMisconception(q, '-7')?.key).toBe('signedFoundation.absolute.trap.distanceNotNegative');
  });
});

describe('comparison families', () => {
  it('compareAbs, compareSignedWithAbs and fraction comparisons match recomputation', () => {
    for (const family of ['compareAbs', 'compareSignedWithAbs', 'fractionsDecimalsAbs']) {
      for (const q of byFamily(family)) {
        if (q.response.type !== 'choice') continue;
        const [left, right] = (q.expression ?? '').split(' □ ');
        const c = cmp(evalExpr(left), evalExpr(right));
        expect(q.response.correctIds).toEqual([c < 0 ? '<' : c > 0 ? '>' : '=']);
        for (const trap of q.traps ?? []) expect(q.response.correctIds).not.toContain(trap.answer);
      }
    }
  });
  it('covers equal and opposite cases and the textbook shapes', () => {
    const texts = byFamily('compareAbs').map((q) => q.expression);
    expect(byFamily('compareAbs').some((q) => q.response.type === 'choice' && q.response.correctIds[0] === '=')).toBe(true);
    expect(texts.some((t) => /^\|-\d+\| □ \|\+\d+\|$/.test(t ?? ''))).toBe(true);
    expect(byFamily('compareSignedWithAbs').some((q) => /-\|/.test(q.expression ?? ''))).toBe(true);
  });
});

describe('distanceFromZero, fourthTick, realWorldAbs', () => {
  it('distance questions read the point on the line', () => {
    for (const q of byFamily('distanceFromZero')) {
      const points = q.line?.points ?? [];
      if (q.response.type === 'numeric') {
        const point = points.find((p) => p.id === q.promptValues?.point);
        expect(point).toBeDefined();
        expect(eq(exampleOf(q), abs((point as { value: Rational }).value))).toBe(true);
        expect(q.line?.reveal?.length).toBe(1);
      } else if (q.response.type === 'pickPoint') {
        const wanted = parseRational(String(q.promptValues?.distance)) as Rational;
        const ids = points.filter((p) => eq(abs(p.value), wanted)).map((p) => p.id);
        expect(ids).toEqual(q.response.correctIds);
      }
    }
  });
  it('the fourth tick is not necessarily 4: answer = ticks x step', () => {
    const questions = byFamily('fourthTick');
    expect(questions.length).toBeGreaterThan(20);
    for (const q of questions) {
      const line = q.line!;
      const point = line.points![0];
      const zeroIndex = tickIndexOf(line.scale, rat(0))!;
      const pointIndex = tickIndexOf(line.scale, point.value)!;
      const k = Math.abs(pointIndex - zeroIndex);
      expect(q.promptValues?.k).toBe(k);
      expect(eq(exampleOf(q), mul(line.scale.step, rat(k)))).toBe(true);
      expect(eq(line.scale.step, rat(1))).toBe(false);
      expect(q.traps?.some((t) => t.answer === String(k))).toBe(true);
      const labelled = line.labels.kind === 'some' ? line.labels.indices : [];
      expect(labelled).not.toContain(pointIndex);
      if (q.promptValues?.step !== undefined) expect(parseRational(String(q.promptValues.step))).toEqual(line.scale.step);
    }
  });
  it('real-world questions: distance from the reference is |value|, and the value is negative', () => {
    const questions = byFamily('realWorldAbs');
    expect(questions.length).toBeGreaterThan(20);
    for (const q of questions) {
      const value = parseRational(String(q.promptValues?.value)) as Rational;
      expect(value.n).toBeLessThan(0);
      expect(eq(exampleOf(q), abs(value))).toBe(true);
    }
    const prompts = new Set(questions.map((q) => q.promptKey));
    expect(prompts.size).toBe(4);
  });
});

describe('set families: brute-force the solution set', () => {
  it('findBoth: solutions are exactly the numbers on a 1/20 grid satisfying the equation', () => {
    const questions = byFamily('findBoth');
    for (const q of questions) {
      if (q.response.type !== 'set') throw new Error('findBoth must be a set');
      const expression = q.expression ?? '';
      const found = grid(-13, 13, 20).filter((x) => holds(expression, { x }));
      expect(found.length, expression).toBe(q.response.solutions.length);
      for (const x of found) expect(q.response.solutions.some((s) => eq(s, x))).toBe(true);
      expect(gradeAnswer(q, encodeSet(found, q.response.style))).toBe(true);
    }
    const zero = questions.find((q) => q.expression === '|x| = 0');
    expect(zero).toBeDefined();
    expect((zero!.response as { solutions: Rational[] }).solutions).toEqual([rat(0)]);
  });
  it('findBoth: one number is wrong with the specific message, none is wrong', () => {
    const q = byFamily('findBoth').find((x) => x.response.type === 'set' && x.response.solutions.length === 2)!;
    const r = q.response as Extract<SignedQuestion['response'], { type: 'set' }>;
    for (const value of r.solutions) {
      const answer = encodeSet([value], r.style);
      expect(gradeAnswer(q, answer)).toBe(false);
      expect(findMisconception(q, answer)?.key).toBe('signedFoundation.absolute.trap.foundOne');
    }
    expect(gradeAnswer(q, 'none')).toBe(false);
  });
  it('impossible: no number on the grid satisfies the condition, and the empty set is correct', () => {
    const questions = byFamily('impossible');
    for (const q of questions) {
      const condition = q.expression ?? '';
      const any = grid(-30, 30, 4).some((x) => holds(condition, { x }));
      if (q.response.type === 'set') {
        expect(q.response.solutions).toEqual([]);
        expect(any).toBe(false);
        expect(gradeAnswer(q, 'none')).toBe(true);
        expect(gradeAnswer(q, encodeSet([rat(6)]))).toBe(false);
        expect(findMisconception(q, encodeSet([rat(6)]))?.key).toContain('impossibleCondition');
      } else if (q.response.type === 'choice') {
        expect(q.response.correctIds).toEqual([any ? 'yes' : 'no']);
      }
    }
    expect(questions.some((q) => q.response.type === 'choice')).toBe(true);
    expect(questions.some((q) => q.response.type === 'set')).toBe(true);
  });
  it('absInequality: integers in the stated domain, strict vs inclusive boundaries', () => {
    const questions = byFamily('absInequality');
    const ops = new Set<string>();
    for (const q of questions) {
      if (q.response.type === 'set') {
        const from = Number(q.promptValues?.from);
        const to = Number(q.promptValues?.to);
        const found = grid(from, to, 1).filter((x) => holds(q.expression ?? '', { x }));
        expect(found.length).toBeGreaterThan(0);
        expect(found.length).toBe(q.response.solutions.length);
        for (const x of found) expect(q.response.solutions.some((s) => eq(s, x))).toBe(true);
        ops.add(/[<≤>≥]/.exec((q.expression ?? '').replace('|x|', ''))?.[0] ?? '');
      } else if (q.response.type === 'numeric') {
        const n = Number(q.promptValues?.n);
        const atMost = q.promptKey.endsWith('countAtMost');
        const count = grid(-50, 50, 1).filter((x) => (atMost ? cmp(abs(x), rat(n)) <= 0 : cmp(abs(x), rat(n)) < 0)).length;
        expect(eq(exampleOf(q), rat(count))).toBe(true);
      }
    }
    expect([...ops].sort()).toEqual(['<', '>', '≤', '≥']);
  });
  it('absInequality boundary: |x| < 4 excludes 4 and |x| ≤ 4 includes it', () => {
    expect(holds('|x| < 4', { x: rat(4) })).toBe(false);
    expect(holds('|x| ≤ 4', { x: rat(-4) })).toBe(true);
    expect(holds('|x| > 4', { x: rat(4) })).toBe(false);
    expect(holds('|x| ≥ 4', { x: rat(4) })).toBe(true);
    const strict = byFamily('absInequality').find((q) => q.expression?.includes('<') && !q.expression.includes('≤') && q.response.type === 'set')!;
    const k = Number(/< (\d+)$/.exec(strict.expression!)![1]);
    const r = strict.response as Extract<SignedQuestion['response'], { type: 'set' }>;
    expect(r.solutions.some((s) => eq(abs(s), rat(k)))).toBe(false);
    const inclusive = byFamily('absInequality').find((q) => q.expression?.includes('≤') && q.response.type === 'set' && !/^\d/.test(q.expression))!;
    const ik = Number(/≤ (\d+)$/.exec(inclusive.expression!)![1]);
    const ir = inclusive.response as Extract<SignedQuestion['response'], { type: 'set' }>;
    expect(ir.solutions.some((s) => eq(s, rat(ik)))).toBe(true);
    expect(ir.solutions.some((s) => eq(s, rat(-ik)))).toBe(true);
  });
});

describe('point and line families', () => {
  it('greaterAbsPoint: the winner is recomputed from the points', () => {
    const questions = byFamily('greaterAbsPoint');
    let farNegativeNearPositive = false;
    for (const q of questions) {
      const points = q.line!.points!;
      const smaller = q.promptKey.endsWith('pickSmaller');
      const best = [...points].sort((a, b) => cmp(abs(a.value), abs(b.value)));
      const winner = smaller ? best[0] : best[best.length - 1];
      expect(q.response).toEqual({ type: 'pickPoint', correctIds: [winner.id] });
      expect(new Set(points.map((p) => formatRational(abs(p.value)))).size).toBe(points.length);
      if (!smaller && cmp(winner.value, rat(0)) < 0 && points.some((p) => cmp(p.value, rat(0)) > 0)) farNegativeNearPositive = true;
      for (const p of points) expect(/^[A-Z]$/.test(p.label)).toBe(true);
    }
    expect(farNegativeNearPositive).toBe(true);
  });
  it('unknownPoints: statements recomputed from the hidden positions', () => {
    const questions = byFamily('unknownPoints');
    const kinds = new Set<string>();
    for (const q of questions) {
      const vars: Record<string, Rational> = {};
      for (const p of q.line!.points!) vars[p.id] = p.value;
      kinds.add(q.promptKey);
      if (q.promptKey.endsWith('lineStatement')) {
        expect(q.response).toMatchObject({ correctIds: [holds(q.expression!, vars) ? 'true' : 'false'] });
      } else if (q.promptKey.endsWith('statementCompare')) {
        const [l, r] = q.expression!.split(' □ ');
        const sym = (['<', '=', '>'] as const).filter((s) => holds(`${l} ${s} ${r}`, vars));
        expect(sym).toHaveLength(1);
        expect(q.response).toMatchObject({ correctIds: sym });
      } else if (q.promptKey.endsWith('statementPair')) {
        if (q.response.type !== 'choice') throw new Error('choice expected');
        const trueOnes = q.response.options.filter((o) => (o.label ?? '').split(' ; ').every((part) => holds(part, vars)));
        expect(trueOnes.map((o) => o.id)).toEqual(q.response.correctIds);
        expect(q.response.options).toHaveLength(4);
      }
      expect(q.line!.points!.every((p) => /^[a-zA-Z]$/.test(p.label))).toBe(true);
    }
    expect(kinds.size).toBe(3);
  });
  it('orderingVsAbs: item keys match the labels and the requested ordering', () => {
    const orders = byFamily('orderingVsAbs').filter((q) => q.response.type === 'order');
    expect(orders.length).toBeGreaterThan(20);
    for (const q of orders) {
      if (q.response.type !== 'order') continue;
      const byAbs = q.promptKey.endsWith('orderAbs');
      for (const item of q.response.items) {
        const value = parseRational(item.label) as Rational;
        expect(eq(item.key, byAbs ? abs(value) : value)).toBe(true);
      }
      const wrongTrap = q.traps?.[0];
      expect(wrongTrap).toBeDefined();
      expect(gradeAnswer(q, wrongTrap!.answer)).toBe(false);
      expect(findMisconception(q, wrongTrap!.answer)).not.toBeNull();
      const reversed = [...q.response.items].sort((a, b) => cmp(b.key, a.key)).map((i) => i.id);
      expect(gradeAnswer(q, encodeOrder(reversed))).toBe(false);
    }
    for (const q of byFamily('orderingVsAbs').filter((x) => x.response.type === 'choice')) {
      const negative = q.promptKey.endsWith('xNegative');
      expect(q.response).toMatchObject({ correctIds: [negative ? '<' : '='] });
    }
  });
});

describe('conceptual, reverse and find-with-constraint families', () => {
  const TRUTH: Record<string, boolean> = {
    zeroAbs: true,
    oppositesSame: true,
    absNeg: false,
    sameAbsDiff: true,
    negAbsBigger: true,
    biggerBiggerAbs: false,
    absGreaterThanX: false,
    eqOwnAbsPositive: false,
  };
  it('true/false statements have the right truth value; counterexamples are real', () => {
    const questions = byFamily('conceptualTF');
    const seen = new Set<string>();
    for (const q of questions) {
      const match = /prompt\.tf\.(\w+)$/.exec(q.promptKey);
      if (match) {
        seen.add(match[1]);
        expect(q.response).toMatchObject({ correctIds: [TRUTH[match[1]] ? 'true' : 'false'] });
      } else if (q.promptKey.endsWith('counterZero')) {
        expect(grid(-30, 30, 2).filter((x) => gradeAnswer(q, formatRational(x)))).toEqual([rat(0)]);
        expect(gradeAnswer(q, '5')).toBe(false);
      } else if (q.promptKey.endsWith('counterSmaller')) {
        const n = rat(Number(q.promptValues?.n));
        const ok = grid(-30, 30, 2).filter((x) => gradeAnswer(q, formatRational(x)));
        expect(ok.length).toBeGreaterThan(0);
        for (const x of ok) expect(cmp(x, n) < 0 && cmp(abs(x), n) > 0).toBe(true);
        for (const x of grid(-30, 30, 2)) if (cmp(x, n) < 0 && cmp(abs(x), n) > 0) expect(ok.some((y) => eq(x, y))).toBe(true);
      } else if (q.promptKey.endsWith('samePair')) {
        for (const a of grid(-6, 6, 1)) {
          for (const b of grid(-6, 6, 1)) {
            expect(gradeAnswer(q, encodePair(a, b))).toBe(!eq(a, b) && eq(abs(a), abs(b)));
          }
        }
      }
    }
    expect(seen.size).toBe(Object.keys(TRUTH).length);
    for (const q of questions) if (q.response.type === 'choice') for (const t of q.traps ?? []) expect(findMisconception(q, t.answer)?.key).toBe(t.messageKey);
  });
  it('findWithAbs: accepted numbers are exactly those meeting the stated constraints', () => {
    const questions = byFamily('findWithAbs');
    expect(questions.length).toBeGreaterThan(50);
    for (const q of questions) {
      const accepted = grid(-30, 30, 4).filter((x) => gradeAnswer(q, formatRational(x)));
      expect(accepted.length).toBeGreaterThan(1);
      let predicate: (x: Rational) => boolean;
      const n = q.promptValues?.n === undefined ? null : (parseRational(String(q.promptValues.n)) as Rational);
      const key = q.promptKey.split('.').pop();
      if (key === 'findNegGreater') predicate = (x) => cmp(x, rat(0)) < 0 && cmp(abs(x), n!) > 0;
      else if (key === 'findPosLess') predicate = (x) => cmp(x, rat(0)) > 0 && cmp(abs(x), n!) < 0;
      else if (key === 'findAbsEquals') predicate = (x) => eq(abs(x), n!);
      else if (key === 'findAbsLess') predicate = (x) => cmp(abs(x), n!) < 0;
      else predicate = (x) => holds(String(q.promptValues?.first), { x }) && holds(String(q.promptValues?.second), { x });
      for (const x of grid(-30, 30, 4)) expect(accepted.some((y) => eq(x, y))).toBe(predicate(x));
    }
    expect(new Set(questions.map((q) => q.promptKey)).size).toBe(5);
  });
  it('reverseAbs: pairs and numbers satisfy exactly the stated relation', () => {
    const questions = byFamily('reverseAbs');
    const kinds = new Set<string>();
    for (const q of questions) {
      const key = q.promptKey.split('.').pop()!;
      kinds.add(key);
      if (q.response.type === 'pair') {
        const n = q.promptValues?.n === undefined ? null : rat(Number(q.promptValues.n));
        const d = q.promptValues?.d === undefined ? null : rat(Number(q.promptValues.d));
        for (const a of grid(-14, 14, 2)) {
          for (const b of grid(-14, 14, 2)) {
            const expected = n
              ? !eq(a, b) && eq(abs(a), n) && eq(abs(b), n)
              : eq(a, neg(b)) && eq(abs(sub(a, b)), d!);
            expect(gradeAnswer(q, encodePair(a, b))).toBe(expected);
          }
        }
      } else {
        const predicate: Record<string, (x: Rational) => boolean> = {
          reverseGreaterThanOpposite: (x) => cmp(abs(x), neg(x)) > 0,
          reverseEqualsOwn: (x) => eq(abs(x), x),
          reverseOppositeIsAbs: (x) => eq(neg(x), abs(x)),
        };
        for (const x of grid(-30, 30, 2)) expect(gradeAnswer(q, formatRational(x))).toBe(predicate[key](x));
      }
    }
    expect(kinds.size).toBe(5);
  });
});

// --- 4. wrong answers and traps ---------------------------------------------------------------------

describe('traps', () => {
  it('trap answers are wrong answers and resolve to their message', () => {
    let count = 0;
    for (const q of QUESTIONS) {
      for (const trap of q.traps ?? []) {
        count += 1;
        expect(gradeAnswer(q, trap.answer)).toBe(false);
        expect(findMisconception(q, trap.answer)?.key).toBe(trap.messageKey);
      }
    }
    expect(count).toBeGreaterThan(5000);
  });
  it('a clearly wrong answer is graded wrong for numeric, choice and set questions', () => {
    for (const q of QUESTIONS.slice(0, 3000)) {
      if (q.response.type === 'numeric') expect(gradeAnswer(q, 'abc')).toBe(false);
      if (q.response.type === 'choice') expect(gradeAnswer(q, '__nope__')).toBe(false);
      if (q.response.type === 'set') expect(gradeAnswer(q, encodeSet([rat(999)]))).toBe(false);
    }
    const q = byFamily('calcAbs').find((x) => x.expression === '|-5| = ?');
    if (q) {
      expect(gradeAnswer(q, '5')).toBe(true);
      expect(gradeAnswer(q, '+5')).toBe(true);
      expect(gradeAnswer(q, '-5')).toBe(false);
    }
  });
});

// --- 5. coverage of families at levels -------------------------------------------------------------------

describe('family coverage', () => {
  it('every FAMILIES entry appears at each of its stated difficulties and nowhere else', () => {
    const known = new Set(FAMILIES.map((f) => f.family));
    for (const level of LEVELS) {
      const seen = new Set(QUESTIONS.filter((q) => q.difficulty === level).map((q) => q.family));
      for (const family of seen) expect(known.has(family)).toBe(true);
      for (const info of FAMILIES) expect(seen.has(info.family)).toBe(info.difficulties.includes(level));
    }
  });
  it('lists every required family and a count-20 session has at least 8 distinct families per level', () => {
    const required = ['calcAbs', 'distanceFromZero', 'compareAbs', 'compareSignedWithAbs', 'outsideMinus', 'findWithAbs', 'findBoth', 'impossible', 'absInequality', 'greaterAbsPoint', 'unknownPoints', 'orderingVsAbs', 'conceptualTF', 'fractionsDecimalsAbs', 'fourthTick', 'realWorldAbs', 'reverseAbs', 'absExpression'];
    expect(FAMILIES.map((f) => f.family).sort()).toEqual([...required].sort());
    for (const level of LEVELS) {
      expect(familiesFor(level).length).toBeGreaterThanOrEqual(8);
      for (let seed = 1; seed <= SEEDS; seed += 1) {
        expect(new Set(sessionOf(level, seed).map((q) => q.family)).size).toBeGreaterThanOrEqual(8);
      }
    }
  });
  it('mixes response types: not everything is multiple choice', () => {
    for (const level of LEVELS) {
      const types = new Set(QUESTIONS.filter((q) => q.difficulty === level).map((q) => q.response.type));
      expect(types.has('numeric')).toBe(true);
      expect(types.has('choice')).toBe(true);
      expect(types.has('pickPoint') || types.has('set')).toBe(true);
    }
    const advanced = new Set(QUESTIONS.filter((q) => q.difficulty === 'advanced').map((q) => q.response.type));
    expect(advanced.has('set') && advanced.has('pair')).toBe(true);
    expect(new Set(QUESTIONS.map((q) => q.response.type))).toEqual(new Set(['numeric', 'choice', 'set', 'pickPoint', 'order', 'pair']));
  });
});

// --- 6. copy ----------------------------------------------------------------------------------------------

describe('copy', () => {
  it('every i18n key used resolves in English and Hebrew', () => {
    const keys = new Set<string>(['signedFoundation.absolute.gameName', 'signedFoundation.absolute.gameDescription', 'signedFoundation.absolute.intro', 'signedFoundation.absolute.concept']);
    for (const level of LEVELS) keys.add(`signedFoundation.absolute.difficulty.${level}`);
    for (const q of QUESTIONS) {
      keys.add(q.promptKey);
      keys.add(q.explanationKey);
      for (const trap of q.traps ?? []) keys.add(trap.messageKey);
      if (q.response.type === 'choice') for (const o of q.response.options) if (o.labelKey) keys.add(o.labelKey);
    }
    expect(missingCopy(keys)).toEqual([]);
  });
});

// --- 7 and 8. no reveal, no -0 ----------------------------------------------------------------------------

describe('presentation safety', () => {
  const NEGATIVE_ZERO = /(^|[^\d.])-0(?![\d.,/])/;
  it('does not reveal the answer before submission', () => {
    for (const q of QUESTIONS) {
      const r = q.response;
      if (r.type === 'numeric' || r.type === 'set') {
        const values = Object.values(q.promptValues ?? {}).map(String);
        // the answer is never handed over as a given number
        if (r.type === 'numeric' && !q.promptKey.endsWith('findAbsEquals') && values.includes(q.answerText)) throw new Error(`${q.family} ${q.promptKey} ${JSON.stringify(q.promptValues)} ${q.answerText}`);
      }
      for (const point of q.line?.points ?? []) expect(point.label).toMatch(/^[A-Za-z]$/);
      expect(q.line?.labelOverrides).toBeUndefined();
      // annotations that give the distance exist only as reveal
      for (const annotation of q.line?.reveal ?? []) expect(['span', 'marker', 'hop']).toContain(annotation.kind);
      if (q.line && (r.type === 'numeric' || r.type === 'pickPoint')) expect(q.line.reveal?.length ?? 0).toBeGreaterThan(0);
      if (r.type === 'choice') for (const option of r.options) expect(option.label ?? option.labelKey).toBeTruthy();
    }
  });
  it('never prints -0', () => {
    for (const q of QUESTIONS) {
      const texts = [q.answerText, q.expression ?? '', ...(q.steps ?? []), ...Object.values(q.promptValues ?? {}).map(String), ...Object.values(q.explanationValues ?? {}).map(String), ...(q.traps ?? []).map((t) => t.answer)];
      for (const point of q.line?.points ?? []) texts.push(point.label);
      for (const annotation of q.line?.reveal ?? []) texts.push(annotation.label ?? '');
      if (q.response.type === 'choice') for (const option of q.response.options) texts.push(option.label ?? '');
      if (q.response.type === 'order') for (const item of q.response.items) texts.push(item.label);
      for (const text of texts) expect(text).not.toMatch(NEGATIVE_ZERO);
    }
  });
});
