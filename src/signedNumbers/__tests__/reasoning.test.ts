import { describe, expect, it } from 'vitest';
import { possibleSigns, solveLinear } from '../reasoning';
import { add, r, rat, sub } from '../rational';

describe('solveLinear', () => {
  it('finds the unique solution exactly', () => {
    const solution = solveLinear(
      [
        { terms: [{ id: 'a', coef: 1 }, { id: 'b', coef: 1 }], equals: rat(1) },
        { terms: [{ id: 'a', coef: 1 }, { id: 'b', coef: -1 }], equals: rat(2) },
      ],
      ['a', 'b'],
    );
    expect(solution.kind).toBe('unique');
    if (solution.kind === 'unique') {
      expect(solution.values.a).toEqual(r('3/2'));
      expect(solution.values.b).toEqual(r('-1/2'));
    }
  });

  it('tells apart no solution and many solutions', () => {
    expect(solveLinear([{ terms: [{ id: 'a', coef: 1 }], equals: rat(1) }, { terms: [{ id: 'a', coef: 1 }], equals: rat(2) }], ['a']).kind).toBe('none');
    expect(solveLinear([{ terms: [{ id: 'a', coef: 1 }, { id: 'b', coef: 1 }], equals: rat(1) }], ['a', 'b']).kind).toBe('many');
  });
});

describe('possibleSigns', () => {
  it('decides when the facts determine the sign', () => {
    // a > 0 > b with |a| > |b|  =>  a + b > 0
    const facts = [
      { kind: 'sign', of: 'a', is: 'positive' },
      { kind: 'sign', of: 'b', is: 'negative' },
      { kind: 'absLess', left: 'b', right: 'a' },
    ] as const;
    expect([...possibleSigns(['a', 'b'], [...facts], (e) => add(e.a, e.b))]).toEqual(['positive']);
  });

  it('reports "cannot tell" when the facts are not enough', () => {
    const facts = [
      { kind: 'sign', of: 'a', is: 'positive' },
      { kind: 'sign', of: 'b', is: 'negative' },
    ] as const;
    expect(possibleSigns(['a', 'b'], [...facts], (e) => add(e.a, e.b)).size).toBe(3);
  });

  it('a - b is positive whenever b < a', () => {
    const outcomes = possibleSigns(['a', 'b'], [{ kind: 'less', left: 'b', right: 'a' }], (e) => sub(e.a, e.b));
    expect([...outcomes]).toEqual(['positive']);
  });
});
