import { describe, expect, it } from 'vitest';
import { MAX_EXPONENT, formatRational, isPerfectSquare, powRational, rat, sqrtExact } from '../rational';
import { evaluate, grp, isUndefined, num, parseExpr, pw, sq, superscripts, toText, type Node, type Value } from '../exprTree';
import { applyStep, checkFinalAnswer, checkStepAnswer, finalValue, readyPaths, resultOf, startSolver, whyNotReady } from '../exprSolver';

const tree = (text: string): Node => {
  const parsed = parseExpr(text);
  if (!parsed.ok) throw new Error(`cannot parse ${text}: ${parsed.problem}`);
  return parsed.node;
};
const valueText = (value: Value): string => (isUndefined(value) ? `undefined:${value.reason}` : formatRational(value, 'fraction'));
const evalText = (text: string): string => valueText(evaluate(tree(text)));

describe('powers: parsing, printing and precedence', () => {
  it('reads the exponent as binding tighter than a minus sign in front', () => {
    expect(evalText('-2^2')).toBe('-4');
    expect(evalText('(-2)^2')).toBe('4');
    expect(evalText('-(2^2)')).toBe('-4');
    expect(evalText('-3^2')).toBe('-9');
    expect(evalText('(-3)^3')).toBe('-27');
  });

  it('puts powers before multiplication, division, addition and subtraction', () => {
    expect(evalText('-2^2 + 3 × (-2)')).toBe('-10');
    expect(evalText('−2² + 3 × (−2)')).toBe('-10');
    expect(evalText('2 × 3^2')).toBe('18');
    expect(evalText('2 + 3^2 × 2')).toBe('20');
    expect(evalText('(2 × 3)^2')).toBe('36');
    expect(evalText('100 ÷ 5^2')).toBe('4');
    expect(evalText('10 − 2^3')).toBe('2');
  });

  it('reads superscript digits and the sqrt word', () => {
    expect(evalText('5²')).toBe('25');
    expect(evalText('(-2)³')).toBe('-8');
    expect(evalText('sqrt(49)')).toBe('7');
  });

  it('powers of fractions and decimals are exact', () => {
    expect(evalText('(1/2)^3')).toBe('1/8');
    expect(evalText('(-2/3)^2')).toBe('4/9');
    expect(evalText('0.5^2')).toBe('1/4');
    expect(evalText('0^5')).toBe('0');
    expect(evalText('1^12')).toBe('1');
    expect(evalText('(-1)^7')).toBe('-1');
    expect(evalText('(-1)^8')).toBe('1');
  });

  it('prints back in a form that reads the same (round trip) with brackets where they matter', () => {
    for (const text of ['-2^2 + 3 × (-2)', '(-2)^2', '(1/2)^3', '2 × 3^2', '(2 + 3)^2', '√(9 + 16)', '√9 + √16', '-√(16)', '√(√(81))']) {
      const first = tree(text);
      const again = tree(toText(first).replace(/−/g, '-'));
      expect(valueText(evaluate(again)), text).toBe(valueText(evaluate(first)));
    }
    expect(toText(pw(num(-2), 2))).toBe('(−2)^2');
    expect(toText(pw(grp(num(2)), 3))).toBe('(2)^3');
  });

  it('rejects exponents that are not whole numbers from 1 to the bound', () => {
    for (const text of ['2^0', '2^13', '2^-1', '2^1.5', '2^', '^2', '2^(1+1)']) {
      expect(parseExpr(text).ok, text).toBe(false);
    }
    expect(MAX_EXPONENT).toBe(12);
    expect(parseExpr('2^12').ok).toBe(true);
  });

  it('a power that is too large is an explicit overflow, never a wrong number', () => {
    expect(powRational(rat(10), 8)).toBeNull();
    expect(evalText('10^8')).toBe('undefined:overflow');
    expect(evalText('10^7')).toBe('10000000');
    expect(powRational(rat(2), 0)).toBeNull();
    expect(powRational(rat(2), 13)).toBeNull();
  });
});

describe('square roots: the radical bar, exactness and undefined', () => {
  it('the bar groups its whole radicand: √(9+16) = 5 but √9 + √16 = 7', () => {
    expect(evalText('√(9 + 16)')).toBe('5');
    expect(evalText('√9 + √16')).toBe('7');
    expect(evalText('√(25 − 9)')).toBe('4');
    expect(evalText('√25 − 9')).toBe('-4');
    expect(evalText('√(2 × 8)')).toBe('4');
    expect(evalText('√(√(81))')).toBe('3');
  });

  it('is the principal (non-negative) root', () => {
    expect(evalText('√16')).toBe('4');
    expect(evalText('-√16')).toBe('-4');
    expect(evalText('√((-4)^2)')).toBe('4');
    expect(evalText('(√16)^2')).toBe('16');
    expect(evalText('√0')).toBe('0');
    expect(evalText('√1')).toBe('1');
  });

  it('detects perfect squares on the numerator and the denominator separately, in lowest terms', () => {
    expect(evalText('√(4/9)')).toBe('2/3');
    expect(evalText('√(25/16)')).toBe('5/4');
    expect(evalText('√(1/4)')).toBe('1/2');
    expect(evalText('√0.49')).toBe('7/10');
    expect(evalText('√(2/9)')).toBe('undefined:notExact');
    expect(evalText('√(4/3)')).toBe('undefined:notExact');
    expect(evalText('√(8/18)')).toBe('2/3');
    expect(isPerfectSquare(rat(49, 100))).toBe(true);
    expect(isPerfectSquare(rat(2, 8))).toBe(true);
    expect(isPerfectSquare(rat(3, 8))).toBe(false);
    expect(sqrtExact(rat(2))).toBeNull();
  });

  it('a negative radicand is an explicit undefined state, a non-square is explicitly not exact', () => {
    expect(evalText('√(-9)')).toBe('undefined:negativeRadicand');
    expect(evalText('√(5 − 14)')).toBe('undefined:negativeRadicand');
    expect(evalText('1 + √(-4)')).toBe('undefined:negativeRadicand');
    expect(evalText('√2')).toBe('undefined:notExact');
    expect(evalText('5 ÷ (√9 − 3)')).toBe('undefined:divisionByZero');
  });

  it('a root of a power or of nested roots keeps exact values', () => {
    expect(evalText('√(3^2 + 4^2)')).toBe('5');
    expect(evalText('2 × √(3^2) + 1')).toBe('7');
    expect(evalText('√(16) × √(9)')).toBe('12');
  });
});

describe('solver: powers and roots as steps', () => {
  it('a power is ready only when its base is a number, and it is done before the product that uses it', () => {
    const t = tree('-2^2 + 3 × (-2)');
    // Ready: the power and the product. The opposite and the sum wait.
    const ready = readyPaths(t).map((p) => p.join('.'));
    expect(ready.length).toBe(2);
    expect(whyNotReady(tree('3 × 2^2'), [])).toBe('powerFirst');
    expect(whyNotReady(tree('1 + 3 × 2^2'), [])).toBe('precedence');
  });

  it('steps through −2² + 3 × (−2): power, then opposite, then product, then sum', () => {
    let state = startSolver(tree('-2^2 + 3 × (-2)'));
    const steps: string[] = [];
    while (state.outcome === 'running') {
      const [path] = readyPaths(state.current);
      const value = resultOf(state.current, path);
      steps.push(valueText(value));
      state = applyStep(state, path, value);
    }
    expect(valueText(finalValue(state)!)).toBe('-10');
    expect(steps).toContain('4');
    expect(steps).toContain('-6');
  });

  it('the root of a not-yet-finished radicand is not ready (radicand first)', () => {
    const t = tree('√(9 + 16)');
    expect(readyPaths(t).map((p) => p.join('.'))).toEqual(['0']);
    expect(whyNotReady(t, [])).toBe('radicand');
  });

  it('checks a typed step with specific feedback', () => {
    const power = tree('3^4');
    expect(checkStepAnswer(power, [], '81').feedback).toBe('correct');
    expect(checkStepAnswer(power, [], '12').feedback).toBe('multipliedInstead');
    expect(checkStepAnswer(power, [], '-81').feedback).toBe('sign');
    expect(checkStepAnswer(power, [], '80').feedback).toBe('arithmetic');

    const root = tree('√36');
    expect(checkStepAnswer(root, [], '6').feedback).toBe('correct');
    expect(checkStepAnswer(root, [], '-6').feedback).toBe('rootNotNegative');
    expect(checkStepAnswer(root, [], '18').feedback).toBe('halvedInstead');
    expect(checkStepAnswer(root, [], '7').feedback).toBe('arithmetic');
    expect(checkStepAnswer(root, [], 'undefined').feedback).toBe('notUndefined');

    const negative = tree('√(5 − 14)');
    const started = startSolver(negative);
    const afterSubtraction = applyStep(started, [0], resultOf(started.current, [0])).current;
    expect(checkStepAnswer(afterSubtraction, [], 'undefined').feedback).toBe('correct');
    expect(checkStepAnswer(afterSubtraction, [], '3').feedback).toBe('negativeRadicand');

    const notSquare = tree('√20');
    expect(checkStepAnswer(notSquare, [], 'undefined').feedback).toBe('correct');
    expect(checkStepAnswer(notSquare, [], '4').feedback).toBe('notExact');
  });

  it('checks a final answer, including undefined', () => {
    expect(checkFinalAnswer(tree('-2^2 + 3 × (-2)'), '-10')).toBe(true);
    expect(checkFinalAnswer(tree('-2^2 + 3 × (-2)'), '2')).toBe(false);
    expect(checkFinalAnswer(tree('√(5 − 14)'), 'undefined')).toBe(true);
    expect(checkFinalAnswer(tree('√(9 + 16)'), '7')).toBe(false);
  });

  it('sentence copy shows an exponent as a superscript, also through a left-to-right isolate', () => {
    expect(superscripts('3^4 = 81')).toBe('3⁴ = 81');
    expect(superscripts('(−2)^10')).toBe('(−2)¹⁰');
    expect(superscripts('⁦⁦2⁩^⁦12⁩⁩')).toBe('⁦⁦2⁩¹²⁩');
    expect(superscripts('no exponent here')).toBe('no exponent here');
  });

  it('builders refuse an exponent outside 1..12', () => {
    expect(() => pw(num(2), 0)).toThrow();
    expect(() => pw(num(2), 13)).toThrow();
    expect(evaluate(sq(num(49)))).toEqual(rat(7));
  });
});
