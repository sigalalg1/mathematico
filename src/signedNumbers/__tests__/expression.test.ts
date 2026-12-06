import { describe, expect, it } from 'vitest';
import {
  abbreviate,
  chainValue,
  formatAbbreviated,
  formatBinary,
  formatChain,
  formatPartialChain,
  makeChain,
  parseAbbreviated,
  resultSign,
  samePermutation,
  sameSequence,
  sumOf,
} from '../expression';
import { eq, r, rat } from '../rational';

describe('chains', () => {
  const chain = makeChain([rat(-7), rat(-3), rat(5), rat(-2)].map((v, i) => (i === 1 ? rat(-3) : i === 3 ? rat(2) : v)), ['-', '+', '-']);

  it('keeps the operation sign and the operand sign apart', () => {
    expect(formatChain(chain)).toBe('(-7)-(-3)+(+5)-(+2)');
    expect(abbreviate(chain).map((v) => v.n)).toEqual([-7, 3, 5, -2]);
    expect(formatAbbreviated(abbreviate(chain))).toBe('-7+3+5-2');
    expect(eq(chainValue(chain), rat(-1))).toBe(true);
  });

  it('derives the result sign from both signs for all four rules', () => {
    expect(resultSign('+', rat(3))).toBe('+');
    expect(resultSign('+', rat(-3))).toBe('-');
    expect(resultSign('-', rat(3))).toBe('-');
    expect(resultSign('-', rat(-3))).toBe('+');
    expect(resultSign(null, rat(-3))).toBe('-');
    expect(resultSign(null, rat(3))).toBe('+');
  });

  it('the value of a chain equals the sum of its abbreviation', () => {
    for (const ops of [['+', '+'], ['+', '-'], ['-', '+'], ['-', '-']] as const) {
      const c = makeChain([r('-1/2'), r('3/4'), r('-2.5')], [...ops]);
      expect(eq(chainValue(c), sumOf(abbreviate(c)))).toBe(true);
    }
  });

  it('formats partial chains and single operations', () => {
    expect(formatPartialChain(chain, [false, true, true, false])).toBe('-7-(-3)+(+5)-2');
    expect(formatBinary(rat(3), '-', rat(-5))).toBe('3-(-5)');
    expect(formatBinary(rat(-3), '+', rat(5))).toBe('-3+5');
  });
});

describe('parseAbbreviated', () => {
  const ok = (text: string) => {
    const parsed = parseAbbreviated(text);
    if (!parsed.ok) throw new Error(`${text}: ${parsed.problem}`);
    return parsed.terms;
  };

  it('parses signs, spaces, typographic minus, decimals, fractions and mixed numbers', () => {
    expect(ok('-7+3+5-2').map((v) => v.n)).toEqual([-7, 3, 5, -2]);
    expect(ok('−7 + 3 − 2').map((v) => v.n)).toEqual([-7, 3, -2]);
    expect(eq(ok('1/2-1 1/4+0.5')[1], r('-5/4'))).toBe(true);
    expect(eq(ok('-2 1/2+1')[0], r('-5/2'))).toBe(true);
    expect(ok('+4-1').map((v) => v.n)).toEqual([4, -1]);
  });

  it('rejects two signs in a row, brackets, empty and junk — it never guesses', () => {
    expect(parseAbbreviated('5+-3')).toEqual({ ok: false, problem: 'doubleSign' });
    expect(parseAbbreviated('5--3')).toEqual({ ok: false, problem: 'doubleSign' });
    expect(parseAbbreviated('5-(-3)')).toEqual({ ok: false, problem: 'brackets' });
    expect(parseAbbreviated('')).toEqual({ ok: false, problem: 'empty' });
    expect(parseAbbreviated('5+')).toEqual({ ok: false, problem: 'doubleSign' });
    expect(parseAbbreviated('5*3').ok).toBe(false);
    expect(parseAbbreviated('abc').ok).toBe(false);
  });

  it('round-trips what the formatter writes', () => {
    for (const terms of [[rat(-7), rat(3)], [r('1/2'), r('-3/4'), r('-2.5')], [rat(0), rat(-1)]]) {
      expect(sameSequence(ok(formatAbbreviated(terms)), terms)).toBe(true);
    }
  });

  it('compares sequences and permutations', () => {
    expect(sameSequence([rat(1), rat(-2)], [rat(1), rat(-2)])).toBe(true);
    expect(sameSequence([rat(1), rat(-2)], [rat(-2), rat(1)])).toBe(false);
    expect(samePermutation([rat(1), rat(-2)], [rat(-2), rat(1)])).toBe(true);
    expect(samePermutation([rat(1), rat(1)], [rat(1), rat(-1)])).toBe(false);
  });
});
