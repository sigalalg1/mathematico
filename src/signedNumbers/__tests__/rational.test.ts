import { describe, expect, it } from 'vitest';
import {
  abs,
  add,
  cmp,
  distance,
  eq,
  formatAbs,
  formatRational,
  formatTerm,
  hasTerminatingDecimal,
  neg,
  parseRational,
  r,
  rat,
  sameSet,
  sub,
  uniqueValues,
} from '../rational';

describe('rational construction', () => {
  it('reduces and keeps the denominator positive', () => {
    expect(rat(2, 4)).toEqual({ n: 1, d: 2 });
    expect(rat(3, -6)).toEqual({ n: -1, d: 2 });
    expect(rat(-9, -3)).toEqual({ n: 3, d: 1 });
  });

  it('never produces negative zero', () => {
    expect(Object.is(rat(0).n, -0)).toBe(false);
    expect(Object.is(rat(-0, 5).n, -0)).toBe(false);
    expect(Object.is(neg(rat(0)).n, -0)).toBe(false);
    expect(formatRational(neg(rat(0)))).toBe('0');
    expect(Object.is(abs(rat(0)).n, -0)).toBe(false);
  });

  it('rejects a zero denominator and non-integer parts', () => {
    expect(() => rat(1, 0)).toThrow();
    expect(() => rat(0.5)).toThrow();
  });
});

describe('exact arithmetic avoids floating-point error', () => {
  it('0.1 + 0.2 is exactly 0.3', () => {
    expect(eq(add(r('0.1'), r('0.2')), r('0.3'))).toBe(true);
    // The float way is wrong, which is exactly why this module exists.
    expect(0.1 + 0.2 === 0.3).toBe(false);
  });

  it('distances are never negative and never lose precision', () => {
    expect(distance(r('-8'), r('-3'))).toEqual(rat(5));
    expect(distance(r('-4'), r('7'))).toEqual(rat(11));
    expect(distance(r('-2.5'), r('1.1'))).toEqual(r('3.6'));
    expect(distance(r('1/3'), r('-1/3'))).toEqual(r('2/3'));
  });

  it('compares across mixed fractions and decimals', () => {
    expect(cmp(r('-1/3'), r('-0.3'))).toBe(-1);
    expect(cmp(r('1/2'), r('0.5'))).toBe(0);
    expect(cmp(r('-7'), r('-3'))).toBe(-1);
    expect(sub(r('1/2'), r('1/3'))).toEqual(r('1/6'));
  });
});

describe('parsing what a child types', () => {
  it.each([
    ['-3', rat(-3)],
    ['+3', rat(3)],
    ['−3', rat(-3)], // typographic minus
    ['  7 ', rat(7)],
    ['2.5', rat(5, 2)],
    ['-2,5', rat(-5, 2)], // decimal comma
    ['.5', rat(1, 2)],
    ['-5/2', rat(-5, 2)],
    ['-2 1/2', rat(-5, 2)],
    ['0', rat(0)],
    ['-0', rat(0)],
    ['-0.0', rat(0)],
    ['4/8', rat(1, 2)],
  ])('parses %j', (input, expected) => {
    const parsed = parseRational(input);
    expect(parsed).toEqual(expected);
    expect(Object.is(parsed?.n, -0)).toBe(false);
  });

  it.each(['', ' ', 'abc', '--3', '3-', '1/0', '1..2', '2 3', '1/2/3', '3 1', 'NaN', '1e3', '٣'])('rejects %j', (input) => {
    expect(parseRational(input)).toBeNull();
  });

  it('treats equivalent representations as the same number', () => {
    for (const [a, b] of [['0.5', '1/2'], ['-2.5', '-5/2'], ['-2.50', '-2 1/2'], ['3', '3.0'], ['-0.75', '-3/4']]) {
      expect(eq(r(a), r(b))).toBe(true);
    }
  });
});

describe('formatting', () => {
  it('prints integers, terminating decimals and fractions canonically', () => {
    expect(formatRational(rat(-3))).toBe('-3');
    expect(formatRational(r('-2.5'))).toBe('-2.5');
    expect(formatRational(r('0.05'))).toBe('0.05');
    expect(formatRational(rat(1, 3))).toBe('1/3');
    expect(formatRational(rat(-5, 2), 'fraction')).toBe('-5/2');
    expect(formatRational(rat(-5, 2), 'mixed')).toBe('-2 1/2');
    expect(formatRational(rat(1, 4), 'decimal')).toBe('0.25');
    expect(formatRational(rat(1, 3), 'decimal')).toBe('1/3');
  });

  it('round-trips through parse', () => {
    for (const text of ['-7', '12', '-0.25', '3/7', '-1.625', '100']) {
      expect(formatRational(parseRational(text)!)).toBe(text);
    }
    expect(formatRational(parseRational('-13/8')!, 'fraction')).toBe('-13/8');
    // `auto` prefers the exact decimal when one exists.
    expect(formatRational(parseRational('1/2')!)).toBe('0.5');
  });

  it('brackets negative terms and writes absolute-value bars', () => {
    expect(formatTerm(rat(-4))).toBe('(-4)');
    expect(formatTerm(rat(4))).toBe('4');
    expect(formatAbs(rat(-7))).toBe('|-7|');
    expect(formatAbs(r('-1/2'), 'fraction')).toBe('|-1/2|');
    expect(formatAbs(r('-1/2'))).toBe('|-0.5|');
  });

  it('knows which fractions terminate', () => {
    expect(hasTerminatingDecimal(rat(1, 8))).toBe(true);
    expect(hasTerminatingDecimal(rat(1, 3))).toBe(false);
  });
});

describe('sets of values', () => {
  it('ignores order and duplicates', () => {
    expect(sameSet([r('6'), r('-6')], [r('-6'), r('6'), r('6.0')])).toBe(true);
    expect(sameSet([r('6')], [r('6'), r('-6')])).toBe(false);
    expect(uniqueValues([r('1/2'), r('0.5'), r('1')])).toHaveLength(2);
  });
});
