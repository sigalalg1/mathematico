import { describe, expect, it } from 'vitest';
import { parseAlgebra } from '../algebra/algParse';
import { algSegments, algText } from '../algebra/algPrint';
import { diagnoseAlg, equivalentTrees, witnessOfDifference, type AlgExprResponse } from '../algebra/algExpr';
import { polyDegree, polyEquals, polyOf, polyText } from '../algebra/poly';
import { evaluate, isUndefined, type Node } from '../exprTree';
import { findMisconception, gradeAnswer, type SignedQuestion } from '../question';
import { formatRational, rat, toNumber } from '../rational';
import { createSeededRandom } from '../generatorKit';
import { T, substitute, valueAt } from '../units/algKit';

const parse = (text: string, vars: string[] = ['x']): Node => {
  const result = parseAlgebra(text, vars);
  if (!result.ok) throw new Error(`${text}: ${result.problem}`);
  return result.node;
};
const problem = (text: string, vars: string[] = ['x']) => {
  const result = parseAlgebra(text, vars);
  return result.ok ? null : result.problem;
};
const poly = (text: string, vars: string[] = ['x']) => {
  const result = polyOf(parse(text, vars));
  if (!result.ok) throw new Error(`${text}: ${result.reason}`);
  return result.poly;
};
const same = (a: string, b: string, vars: string[] = ['x']) => polyEquals(poly(a, vars), poly(b, vars));

/** A plain-number evaluation of a tree (independent of the exact evaluator). */
function floatValue(node: Node, env: Record<string, number>): number {
  switch (node.kind) {
    case 'num':
      return node.value.n / node.value.d;
    case 'var':
      return env[node.name];
    case 'group':
      return floatValue(node.arg, env);
    case 'neg':
      return -floatValue(node.arg, env);
    case 'abs':
      return Math.abs(floatValue(node.arg, env));
    case 'frac':
      return floatValue(node.num, env) / floatValue(node.den, env);
    case 'pow':
      return floatValue(node.base, env) ** node.exp;
    case 'sqrt':
      return Math.sqrt(floatValue(node.arg, env));
    case 'bin': {
      const a = floatValue(node.left, env);
      const b = floatValue(node.right, env);
      return node.op === '+' ? a + b : node.op === '-' ? a - b : node.op === '×' ? a * b : a / b;
    }
  }
}

describe('algebra parser', () => {
  it('reads unambiguous implicit multiplication', () => {
    for (const text of ['2x', '3(x+2)', 'x(x+1)', '(x+1)(x+2)', '2x²', 'x^3', '-3x', 'x*x', '2 x', 'x(2)']) expect(problem(text), text).toBeNull();
    expect(same('2x', '2*x')).toBe(true);
    expect(same('3(x+2)', '3*(x+2)')).toBe(true);
    expect(same('(x+1)(x+2)', 'x^2+3x+2')).toBe(true);
    expect(same('xx', 'x^2')).toBe(true);
  });

  it('refuses what could be read two ways, with a stated reason', () => {
    expect(problem('x2')).toBe('ambiguous');
    expect(problem('(x+1)2')).toBe('ambiguous');
    expect(problem('6÷2x')).toBe('ambiguous');
    expect(problem('')).toBe('empty');
    expect(problem('  ')).toBe('empty');
    expect(problem('2x+')).not.toBeNull();
    expect(problem('(x+1')).toBe('brackets');
    expect(problem('x+1)')).toBe('brackets');
    expect(problem('x=3')).toBe('notExpression');
    expect(problem('x<3')).not.toBeNull();
    expect(problem('x^0')).toBe('exponent');
    expect(problem('x^7')).toBe('exponent');
    expect(problem('x^-1')).toBe('exponent');
    expect(problem('x^y', ['x', 'y'])).toBe('exponent');
    expect(problem('1,5x')).not.toBeNull();
    expect(problem('x'.repeat(100))).toBe('tooLong');
  });

  it('allows only the letters of the question and says which letter is not allowed', () => {
    const result = parseAlgebra('2y+1', ['x']);
    expect(result).toMatchObject({ ok: false, problem: 'unknownVariable', detail: 'y' });
    expect(problem('2x+y', ['x', 'y'])).toBeNull();
    expect(problem('sin(x)')).toBe('unsupported');
    expect(problem('eval')).not.toBeNull();
    expect(problem('__proto__')).not.toBeNull();
    expect(problem('constructor')).not.toBeNull();
    expect(problem('2x; alert(1)')).not.toBeNull();
    expect(problem('x`1`')).not.toBeNull();
  });

  it('accepts a capital letter as the lower-case variable and unicode signs', () => {
    expect(same('X+1', 'x+1')).toBe(true);
    expect(same('x−1', 'x-1')).toBe(true);
    expect(same('2×x', '2x')).toBe(true);
    expect(same('x²', 'x^2')).toBe(true);
    expect(same('x÷2', 'x/2')).toBe(true);
  });

  it('follows the order of operations and the sign rules', () => {
    expect(evaluate(parse('2+3x', ['x']), { x: rat(4) })).toEqual(rat(14));
    expect(valueAt('-x^2', { x: -3 })).toEqual(rat(-9));
    expect(valueAt('(-x)^2', { x: -3 })).toEqual(rat(9));
    expect(valueAt('2-3-4', {})).toEqual(rat(-5));
    expect(valueAt('2x-(x-2)', { x: 5 })).toEqual(rat(7));
    expect(valueAt('x/2+1/2', { x: 3 })).toEqual(rat(2));
    expect(valueAt('1.5x', { x: 2 })).toEqual(rat(3));
  });

  it('prints what it parsed with explicit structure: implicit products, brackets and powers', () => {
    expect(algText(parse('2*x+3'))).toBe('2x + 3');
    expect(algText(parse('3(x+2)'))).toBe('3(x + 2)');
    expect(algText(parse('x^2-2x'))).toBe('x^2 − 2x');
    expect(algText(parse('x*x'))).toBe('x × x');
    expect(algText(parse('2x-(x-2)'))).toBe('2x − (x − 2)');
  });

  it('round trip: printing and parsing again gives the same polynomial (seeded random expressions)', () => {
    const random = createSeededRandom(42);
    const pick = <T>(items: T[]): T => items[Math.floor(random() * items.length)];
    const build = (depth: number): string => {
      if (depth === 0) return pick(['x', 'y', '2', '3', '5', '7']);
      const op = pick(['+', '-', '*', 'p', 'g']);
      if (op === 'p') return `(${build(depth - 1)})^${pick([2, 3])}`;
      if (op === 'g') return `(${build(depth - 1)})`;
      return `${build(depth - 1)}${op}${build(depth - 1)}`;
    };
    let checked = 0;
    for (let index = 0; index < 400; index += 1) {
      const text = build(3);
      const parsed = parseAlgebra(text, ['x', 'y']);
      if (!parsed.ok) continue;
      const first = polyOf(parsed.node);
      if (!first.ok) continue;
      const printed = algText(parsed.node);
      const again = parseAlgebra(printed, ['x', 'y']);
      expect(again.ok, `${text} → ${printed}`).toBe(true);
      if (!again.ok) continue;
      const second = polyOf(again.node);
      expect(second.ok && polyEquals(first.poly, second.poly), `${text} → ${printed}`).toBe(true);
      checked += 1;
    }
    expect(checked).toBeGreaterThan(300);
  });
});

describe('exact polynomial normal form', () => {
  it('writes the normal form with exact coefficients', () => {
    expect(polyText(poly('3(x+2)'))).toBe('3x + 6');
    expect(polyText(poly('x+x'))).toBe('2x');
    expect(polyText(poly('x(x-2)'))).toBe('x^2 − 2x');
    expect(polyText(poly('x/2'))).toBe('(0.5)x');
    expect(polyText(poly('x−x'))).toBe('0');
  });

  it('knows the degree and refuses what is not a polynomial', () => {
    expect(polyDegree(poly('x^2+x^3'))).toBe(3);
    expect(polyDegree(poly('5'))).toBe(0);
    expect(polyOf(parse('1/x'))).toMatchObject({ ok: false, reason: 'notPolynomial' });
    expect(polyOf(parse('x/(x+1)'))).toMatchObject({ ok: false, reason: 'notPolynomial' });
    expect(polyOf(parse('1/0'))).toMatchObject({ ok: false, reason: 'divisionByZero' });
    expect(polyOf(parse('x^6*x^6'))).toMatchObject({ ok: false, reason: 'tooBig' });
  });

  it('equality of normal forms agrees with brute force over a grid, for random pairs (no sampling decides equality)', () => {
    const random = createSeededRandom(7);
    const pick = <T>(items: T[]): T => items[Math.floor(random() * items.length)];
    const terms = ['x', '2x', 'x^2', '3', '(x+1)', '2(x-1)', 'x(x+2)', '(x-1)^2', '4', 'x+x', '3x-x'];
    let equalPairs = 0;
    for (let index = 0; index < 600; index += 1) {
      const a = `${pick(terms)}${pick(['+', '-'])}${pick(terms)}`;
      const b = `${pick(terms)}${pick(['+', '-'])}${pick(terms)}`;
      const exact = same(a, b);
      const grid = Array.from({ length: 41 }, (_, i) => i - 20).every((x) => Math.abs(floatValue(parse(a), { x }) - floatValue(parse(b), { x })) < 1e-9);
      expect(exact, `${a} vs ${b}`).toBe(grid);
      if (exact) equalPairs += 1;
    }
    expect(equalPairs).toBeGreaterThan(5);
  });

  it('the algebra the spec names: 3(x+2)=3x+6, x+x=2x, but x² is not 2x', () => {
    expect(same('3(x+2)', '3x+6')).toBe(true);
    expect(same('x+x', '2x')).toBe(true);
    expect(same('x^2', '2x')).toBe(false);
    expect(same('3x', 'x+3')).toBe(false);
    expect(same('3x', 'x^3')).toBe(false);
    expect(same('5-x', 'x-5')).toBe(false);
    expect(same('x(x+2)', 'x^2+2x')).toBe(true);
    expect(same('(x+1)^2', 'x^2+1')).toBe(false);
    expect(same('2(x+3)', '2x+3')).toBe(false);
  });
});

describe('substitution', () => {
  it('2x² − 3x at x = −2 is 14, with the negative value in brackets and every occurrence highlighted', () => {
    const tree = T('2x^2−3x');
    expect(valueAt(tree, { x: -2 })).toEqual(rat(14));
    const segments = algSegments(tree, { env: { x: rat(-2) } });
    expect(segments.map((seg) => seg.text).join('')).toBe('2 × (−2)^2 − 3 × (−2)');
    expect(segments.filter((seg) => seg.hl).map((seg) => seg.text)).toEqual(['(−2)', '(−2)']);
    const direct = substitute(tree, { x: rat(-2) });
    expect(toNumber(evaluate(direct) as ReturnType<typeof rat>)).toBe(14);
  });

  it('substituting agrees with evaluating the normal form, for random expressions, one and two variables, negatives and zero', () => {
    const random = createSeededRandom(99);
    const pick = <T>(items: T[]): T => items[Math.floor(random() * items.length)];
    const parts = ['x', 'y', '2x', '3y', 'xy', 'x^2', 'y^2', '(x+y)', '(x-y)', '4', '2(x+3)'];
    for (let index = 0; index < 300; index += 1) {
      const text = `${pick(parts)}${pick(['+', '-', '*'])}${pick(parts)}${pick(['+', '-'])}${pick(parts)}`;
      const tree = parse(text, ['x', 'y']);
      const normal = polyOf(tree);
      if (!normal.ok) continue;
      const x = Math.floor(random() * 11) - 5;
      const y = Math.floor(random() * 11) - 5;
      const exact = evaluate(substitute(tree, { x: rat(x), y: rat(y) }));
      expect(isUndefined(exact)).toBe(false);
      expect(toNumber(exact as ReturnType<typeof rat>), `${text} at ${x},${y}`).toBeCloseTo(floatValue(tree, { x, y }), 9);
    }
  });

  it('fractions and decimals are exact, zero is fine, and a zero denominator is undefined (never NaN or a crash)', () => {
    expect(valueAt('x/2+1/3', { x: 1 })).toEqual(rat(5, 6));
    expect(valueAt('0.5x', { x: 3 })).toEqual(rat(3, 2));
    expect(valueAt('x^2', { x: 0 })).toEqual(rat(0));
    const tree = parse('6÷(x−2)');
    expect(isUndefined(evaluate(tree, { x: rat(2) }))).toBe(true);
    expect(evaluate(tree, { x: rat(5) })).toEqual(rat(2));
    expect(formatRational(rat(-3, 2))).toBe('-1.5');
    expect(formatRational(rat(-1, 3))).toBe('-1/3');
  });
});

describe('typed answers are checked by exact normalisation, with a counterexample for a wrong one', () => {
  const spec = (to: string, extra: Partial<AlgExprResponse> = {}): AlgExprResponse => ({ type: 'algExpr', vars: ['x'], accept: { kind: 'equivalent', to }, example: to, ...extra });
  const question = (response: AlgExprResponse, traps: SignedQuestion['traps'] = []): SignedQuestion => ({
    id: 'q',
    unit: 'algEquality',
    family: 'test',
    difficulty: 'basic',
    promptKey: 'p',
    response,
    explanationKey: 'e',
    traps,
    answerText: response.example,
  });

  it('accepts any equivalent form', () => {
    const q = question(spec('3(x+2)'));
    for (const answer of ['3x+6', '6+3x', '3(x+2)', '3*x+3*2', 'x+x+x+6', '2(x+2)+x+2']) expect(gradeAnswer(q, answer), answer).toBe(true);
  });

  it('rejects a non-equivalent expression that agrees at one input, and names an input where they differ', () => {
    // x² and 2x agree at x = 2 (and 0); 2x + 2 and 3x agree at 2.
    const q = question(spec('x^2'));
    expect(gradeAnswer(q, '2x')).toBe(false);
    const feedback = findMisconception(q, '2x');
    expect(feedback?.key).toBe('algebraUnit.fb.notEquivalent');
    const values = feedback!.values as { at: string; yours: string; target: string };
    expect(values.yours).not.toBe(values.target);
    const x = Number(values.at.replace(/^x = /, '').replace('−', '-'));
    expect(Number.isInteger(x)).toBe(true);
    expect(floatValue(parse('2x'), { x })).not.toBe(floatValue(parse('x^2'), { x }));
    expect(String(floatValue(parse('2x'), { x }))).toBe(values.yours.replace('−', '-'));
  });

  it('the witness really separates two different polynomials, for random pairs', () => {
    const random = createSeededRandom(5);
    const pick = <T>(items: T[]): T => items[Math.floor(random() * items.length)];
    const forms = ['x', '2x', 'x^2', '3', 'x+3', '3x', 'x^2+x', 'x^3', '2x+1', 'x(x-1)', '(x-2)(x+2)', '4'];
    let separated = 0;
    for (const a of forms) {
      for (const b of forms) {
        if (a === b) continue;
        const witness = witnessOfDifference(parse(a), parse(b));
        if (same(a, b)) expect(witness, `${a} ${b}`).toBeNull();
        else {
          expect(witness, `${a} ${b}`).not.toBeNull();
          const x = Number(formatRational(witness!.env.x ?? rat(0)));
          expect(floatValue(parse(a), { x }), `${a} vs ${b} at ${x}`).not.toBeCloseTo(floatValue(parse(b), { x }), 9);
          separated += 1;
        }
      }
    }
    expect(separated).toBeGreaterThan(100);
    void pick;
  });

  it('exact equivalence is decided without sampling: equivalentTrees agrees with the normal forms', () => {
    for (const [a, b] of [['x+x', '2x'], ['x^2', '2x'], ['(x+1)(x-1)', 'x^2-1'], ['x/2', '0.5x']]) {
      expect(equivalentTrees(parse(a), parse(b)), `${a} ${b}`).toBe(same(a, b));
    }
  });

  it('a known wrong idea gets its own message, not the generic counterexample', () => {
    const q = question(spec('5-x'), [{ answer: 'x-5', messageKey: 'algebraUnit.trap.word.orderSwapped', values: { expr: 'x − 5' } }]);
    expect(findMisconception(q, 'x-5')?.key).toBe('algebraUnit.trap.word.orderSwapped');
    expect(findMisconception(q, '-x+5')).toBeNull();
    expect(findMisconception(q, '2x')?.key).toBe('algebraUnit.fb.notEquivalent');
    // A known wrong idea typed in an equal form is still recognised.
    expect(findMisconception(q, '-5+x')?.key).toBe('algebraUnit.trap.word.orderSwapped');
  });

  it('requirements on the form: no brackets, or a different expression from the given one', () => {
    const noBrackets = spec('3(x+2)', { form: 'noBrackets' });
    expect(diagnoseAlg(noBrackets, '3x+6')).toBeNull();
    expect(diagnoseAlg(noBrackets, '3(x+2)')?.problem).toBe('formNoBrackets');
    const different = spec('x+x', { differFrom: 'x+x' });
    expect(diagnoseAlg(different, '2x')).toBeNull();
    expect(diagnoseAlg(different, 'x + x')?.problem).toBe('sameForm');
    expect(diagnoseAlg(different, 'x+x+1')?.problem).toBe('notEquivalent');
  });

  it('reports unreadable or unsupported input instead of guessing, and never submits a wrong parse', () => {
    const q = spec('2x');
    expect(diagnoseAlg(q, '')?.problem).toBe('empty');
    expect(diagnoseAlg(q, '2y')?.problem).toBe('unknownVariable');
    expect(diagnoseAlg(q, '2/x')?.problem).toBe('notPolynomial');
    expect(diagnoseAlg(q, '2x=4')?.problem).toBe('notExpression');
    expect(diagnoseAlg(q, 'x2')?.problem).toBe('ambiguous');
    expect(gradeAnswer(question(q), '2/x')).toBe(false);
  });
});

describe('a finite domain: any rule that fits the stated stages is accepted', () => {
  const response: AlgExprResponse = {
    type: 'algExpr',
    vars: ['n'],
    accept: {
      kind: 'agreesAt',
      variable: 'n',
      points: [
        { at: '1', value: '3' },
        { at: '2', value: '5' },
        { at: '3', value: '7' },
      ],
      maxDegree: 3,
    },
    example: '2n+1',
  };
  const q: SignedQuestion = { id: 'q', unit: 'algPatterns', family: 'anyRule', difficulty: 'advanced', promptKey: 'p', response, explanationKey: 'e', answerText: '2n + 1' };

  it('accepts the obvious rule and every other polynomial through the three stages', () => {
    for (const answer of ['2n+1', '1+2n', 'n+n+1', '2n+1+(n-1)(n-2)(n-3)', '2n+1+4(n-1)(n-2)(n-3)', 'n^2+n-1+(2-n)(n-1)']) {
      // The last one is n² + n − 1 + (2n − n² − 2 + n)... it is only accepted if it really fits.
      const fits = [1, 2, 3].every((value, index) => Math.abs(floatValue(parse(answer, ['n']), { n: value }) - (3 + 2 * index)) < 1e-9);
      expect(gradeAnswer(q, answer), answer).toBe(fits);
    }
    expect(gradeAnswer(q, '2n+1')).toBe(true);
    expect(gradeAnswer(q, '2n+1+(n-1)(n-2)(n-3)')).toBe(true);
  });

  it('rejects a rule that misses a stage (with the stage named), or is too complicated', () => {
    expect(gradeAnswer(q, '2n+2')).toBe(false);
    expect(findMisconception(q, '2n+2')).toMatchObject({ key: 'algebraUnit.fb.notMatching', values: { at: '1', yours: '4', target: '3' } });
    expect(gradeAnswer(q, '3n')).toBe(false);
    expect(gradeAnswer(q, '2n+1+(n-1)(n-2)(n-3)n')).toBe(false);
    expect(findMisconception(q, '2n+1+(n-1)(n-2)(n-3)n')).toMatchObject({ key: 'algebraUnit.fb.degree' });
  });
});
