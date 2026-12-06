import { describe, expect, it } from 'vitest';
import { r, rat, type Rational } from '../rational';
import {
  encodeOrder,
  encodePair,
  encodeSet,
  encodeTable,
  findMisconception,
  gradeAnswer,
  rowSolutions,
  satisfies,
  satisfiesPair,
  type Constraint,
  type ResponseSpec,
  type SignedQuestion,
} from '../question';
import { assertQuestionIsSound, makeScale } from '../generatorKit';

function question(response: ResponseSpec, extra: Partial<SignedQuestion> = {}): SignedQuestion {
  return {
    id: 'q',
    unit: 'absolute',
    family: 'test',
    difficulty: 'basic',
    promptKey: 'p',
    explanationKey: 'e',
    response,
    answerText: 'x',
    ...extra,
  };
}

const numeric = (accept: Constraint, example: Rational): SignedQuestion =>
  question({ type: 'numeric', accept, style: 'auto', example }, { answerText: 'x' });

describe('constraints', () => {
  it('absEquals accepts both signs and rejects everything else', () => {
    const c: Constraint = { kind: 'absEquals', value: rat(6) };
    expect([6, -6].every((n) => satisfies(rat(n), c))).toBe(true);
    expect([5, -5, 0, 7].some((n) => satisfies(rat(n), c))).toBe(false);
  });

  it('strict vs inclusive absolute-value bounds differ exactly at the boundary', () => {
    const lessStrict: Constraint = { kind: 'absLess', bound: rat(4) };
    const lessIncl: Constraint = { kind: 'absLess', bound: rat(4), inclusive: true };
    expect(satisfies(rat(4), lessStrict)).toBe(false);
    expect(satisfies(rat(-4), lessStrict)).toBe(false);
    expect(satisfies(rat(3), lessStrict)).toBe(true);
    expect(satisfies(rat(4), lessIncl)).toBe(true);
    expect(satisfies(rat(-4), lessIncl)).toBe(true);
    expect(satisfies(rat(5), lessIncl)).toBe(false);
    const greater: Constraint = { kind: 'absGreater', bound: rat(8) };
    expect(satisfies(rat(-9), greater)).toBe(true);
    expect(satisfies(rat(-8), greater)).toBe(false);
  });

  it('between is strict by default and works on decimals and fractions', () => {
    const c: Constraint = { kind: 'between', low: rat(-3), high: rat(2) };
    expect(satisfies(r('-2.5'), c)).toBe(true);
    expect(satisfies(r('-3'), c)).toBe(false);
    expect(satisfies(r('1/2'), c)).toBe(true);
    expect(satisfies(rat(2), { ...c, inclusive: true } as Constraint)).toBe(true);
  });

  it('distanceFrom gives two numbers around the centre', () => {
    const c: Constraint = { kind: 'distanceFrom', center: rat(-2), distance: rat(3) };
    expect([1, -5].every((n) => satisfies(rat(n), c))).toBe(true);
    expect(satisfies(rat(0), c)).toBe(false);
  });

  it('equalsOwnAbs holds for zero and positives only; combines with not/all', () => {
    const c: Constraint = { kind: 'equalsOwnAbs' };
    expect(satisfies(rat(0), c)).toBe(true);
    expect(satisfies(rat(5), c)).toBe(true);
    expect(satisfies(rat(-5), c)).toBe(false);
    const notPositive: Constraint = { kind: 'all', of: [c, { kind: 'not', of: { kind: 'sign', sign: 'positive' } }] };
    expect(satisfies(rat(0), notPositive)).toBe(true); // the counterexample to "equals its abs => positive"
    expect(satisfies(rat(5), notPositive)).toBe(false);
  });
});

describe('numeric answers with several valid values', () => {
  const q = numeric({ kind: 'absEquals', value: rat(6) }, rat(6));

  it('accepts every equivalent way of writing either valid answer', () => {
    for (const answer of ['6', '+6', '-6', '−6', '6.0', '-6.00', '12/2', '-12/2']) {
      expect(gradeAnswer(q, answer)).toBe(true);
    }
  });

  it('rejects wrong, empty and unparseable answers without throwing', () => {
    for (const answer of ['5', '0', '', 'six', '6-', '--6', '1/0']) expect(gradeAnswer(q, answer)).toBe(false);
  });

  it('treats -0 as 0', () => {
    const zero = numeric({ kind: 'absEquals', value: rat(0) }, rat(0));
    expect(gradeAnswer(zero, '-0')).toBe(true);
    expect(gradeAnswer(zero, '0.0')).toBe(true);
    expect(gradeAnswer(zero, '1')).toBe(false);
  });

  it('accepts decimals and fractions that are equal in value, with no float error', () => {
    const q2 = numeric({ kind: 'equals', values: [r('0.3')] }, r('0.3'));
    expect(gradeAnswer(q2, '0.3')).toBe(true);
    expect(gradeAnswer(q2, '3/10')).toBe(true);
    expect(gradeAnswer(q2, '0.30000001')).toBe(false);
  });
});

describe('set answers: complete, deduplicated, and impossible conditions', () => {
  const both = question({ type: 'set', solutions: [rat(6), rat(-6)], style: 'auto' });
  const none = question({ type: 'set', solutions: [], style: 'auto' });
  const zeroOnly = question({ type: 'set', solutions: [rat(0)], style: 'auto' });

  it('requires the complete solution set, in any order', () => {
    expect(gradeAnswer(both, encodeSet([rat(6), rat(-6)]))).toBe(true);
    expect(gradeAnswer(both, encodeSet([rat(-6), rat(6)]))).toBe(true);
    expect(gradeAnswer(both, encodeSet([rat(6)]))).toBe(false);
    expect(gradeAnswer(both, encodeSet([rat(6), rat(-6), rat(5)]))).toBe(false);
  });

  it('does not count a repeated answer as a second solution', () => {
    expect(gradeAnswer(both, JSON.stringify(['6', '6']))).toBe(false);
    expect(gradeAnswer(both, JSON.stringify(['6', '-6', '6.0']))).toBe(true);
  });

  it('an impossible condition is answered "none", and only "none"', () => {
    expect(gradeAnswer(none, 'none')).toBe(true);
    expect(gradeAnswer(none, encodeSet([rat(6)]))).toBe(false);
    expect(gradeAnswer(both, 'none')).toBe(false);
    expect(gradeAnswer(zeroOnly, encodeSet([rat(0)]))).toBe(true);
    expect(gradeAnswer(zeroOnly, encodeSet([rat(0), rat(0)]))).toBe(true);
  });

  it('rejects malformed input safely', () => {
    for (const bad of ['', '[', '{"a":1}', '[1,2]', '["x"]', 'null']) expect(gradeAnswer(both, bad)).toBe(false);
  });

  it('explains the two recognisable mistakes: only one solution, or "none" when there are some', () => {
    expect(findMisconception(both, encodeSet([rat(6)]))?.key).toBe('signedFoundation.misconception.missingSolution');
    expect(findMisconception(both, 'none')?.key).toBe('signedFoundation.misconception.noneButThereAre');
    expect(findMisconception(none, encodeSet([rat(6)]))?.key).toBe('signedFoundation.misconception.impossibleCondition');
    expect(findMisconception(both, encodeSet([rat(6), rat(-6)]))).toBeNull();
  });
});

describe('placing a point', () => {
  it('exact placement needs the target; approximate allows slack; open-ended accepts any valid value', () => {
    const base = { type: 'place', snap: r('0.5'), style: 'auto' } as const;
    const exact = question({ ...base, target: r('-2.5'), tolerance: rat(0) });
    expect(gradeAnswer(exact, '-2.5')).toBe(true);
    expect(gradeAnswer(exact, '-2')).toBe(false);

    const approx = question({ ...base, target: r('-2.5'), tolerance: r('0.5') });
    expect(gradeAnswer(approx, '-2')).toBe(true);
    expect(gradeAnswer(approx, '-3')).toBe(true);
    expect(gradeAnswer(approx, '-1.5')).toBe(false);

    const open = question({
      ...base,
      target: rat(-2),
      tolerance: rat(0),
      accept: { kind: 'between', low: rat(-3), high: rat(-1) },
    });
    expect(['-2.5', '-2', '-1.5'].every((a) => gradeAnswer(open, a))).toBe(true);
    expect(['-3', '-1', '0', '2'].some((a) => gradeAnswer(open, a))).toBe(false);
  });
});

describe('picking points and choices', () => {
  it('pickPoint and choice accept only the listed ids', () => {
    const pick = question({ type: 'pickPoint', correctIds: ['B'] });
    expect(gradeAnswer(pick, 'B')).toBe(true);
    expect(gradeAnswer(pick, 'A')).toBe(false);
    const choice = question({ type: 'choice', options: [{ id: '<' }, { id: '>' }], correctIds: ['<'] });
    expect(gradeAnswer(choice, '<')).toBe(true);
    expect(gradeAnswer(choice, '>')).toBe(false);
  });
});

describe('ordering', () => {
  const items = [
    { id: 'a', label: '-4', key: rat(-4) },
    { id: 'b', label: '0', key: rat(0) },
    { id: 'c', label: '2', key: rat(2) },
    { id: 'd', label: '-1', key: rat(-1) },
  ];
  const asc = question({ type: 'order', items, direction: 'asc' });

  it('accepts the sorted sequence only', () => {
    expect(gradeAnswer(asc, encodeOrder(['a', 'd', 'b', 'c']))).toBe(true);
    expect(gradeAnswer(asc, encodeOrder(['c', 'b', 'd', 'a']))).toBe(false);
    expect(gradeAnswer(asc, encodeOrder(['a', 'b', 'd', 'c']))).toBe(false);
  });

  it('rejects incomplete, duplicated and unknown sequences', () => {
    for (const bad of ['', 'a,d,b', 'a,a,b,c', 'a,d,b,z', 'a,d,b,c,c']) expect(gradeAnswer(asc, bad)).toBe(false);
  });

  it('supports descending order and recognises a reversed answer', () => {
    const desc = question({ type: 'order', items, direction: 'desc' });
    expect(gradeAnswer(desc, encodeOrder(['c', 'b', 'd', 'a']))).toBe(true);
    expect(findMisconception(asc, encodeOrder(['c', 'b', 'd', 'a']))?.key).toBe('signedFoundation.misconception.orderReversed');
  });

  it('orders by absolute value when the key is the absolute value, ties interchangeable', () => {
    const byAbs = question({
      type: 'order',
      direction: 'asc',
      items: [
        { id: 'x', label: '-3', key: rat(3) },
        { id: 'y', label: '3', key: rat(3) },
        { id: 'z', label: '-1', key: rat(1) },
      ],
    });
    expect(gradeAnswer(byAbs, encodeOrder(['z', 'x', 'y']))).toBe(true);
    expect(gradeAnswer(byAbs, encodeOrder(['z', 'y', 'x']))).toBe(true);
    expect(gradeAnswer(byAbs, encodeOrder(['x', 'z', 'y']))).toBe(false);
  });
});

describe('pairs of numbers', () => {
  it('distance between opposites 9 is -4.5 and 4.5, in either order, never 9 and 0', () => {
    const q = question({
      type: 'pair',
      relation: { distance: rat(9), opposites: true },
      style: 'auto',
      example: [r('-4.5'), r('4.5')],
    });
    expect(gradeAnswer(q, encodePair(r('-4.5'), r('4.5')))).toBe(true);
    expect(gradeAnswer(q, encodePair(r('4.5'), r('-4.5')))).toBe(true);
    expect(gradeAnswer(q, encodePair(rat(9), rat(0)))).toBe(false);
    expect(gradeAnswer(q, encodePair(rat(-4), rat(5)))).toBe(false);
  });

  it('non-opposite pairs at a distance accept many answers but not the opposite pair', () => {
    const relation = { distance: rat(9), opposites: false } as const;
    expect(satisfiesPair(rat(1), rat(10), relation)).toBe(true);
    expect(satisfiesPair(rat(-20), rat(-11), relation)).toBe(true);
    expect(satisfiesPair(r('-4.5'), r('4.5'), relation)).toBe(false);
    expect(satisfiesPair(rat(1), rat(1), relation)).toBe(false);
  });

  it('two different numbers with the same absolute value must be opposites', () => {
    const relation = { different: true, each: { kind: 'absEquals', value: rat(12) } } as const;
    expect(satisfiesPair(rat(12), rat(-12), relation)).toBe(true);
    expect(satisfiesPair(rat(12), rat(12), relation)).toBe(false);
  });
});

describe('tables of number, opposite and absolute value', () => {
  it('derives the original from an absolute value: two for positive, one for zero, none for negative', () => {
    expect(rowSolutions({ abs: rat(18) }).map((row) => row.number.n).sort((a, b) => a - b)).toEqual([-18, 18]);
    expect(rowSolutions({ abs: rat(0) })).toHaveLength(1);
    expect(rowSolutions({ abs: rat(-18) })).toHaveLength(0);
    expect(rowSolutions({ opposite: r('-5.55') })[0].number).toEqual(r('5.55'));
    expect(rowSolutions({ number: rat(-17) })[0]).toMatchObject({ opposite: rat(17), abs: rat(17) });
  });

  const spec: ResponseSpec = {
    type: 'table',
    style: 'auto',
    rows: [{ given: { number: rat(-17) } }, { given: { opposite: r('-5.5') } }, { given: { abs: rat(18) } }, { given: { abs: rat(-18) } }],
  };
  const q = question(spec);

  it('accepts a fully correct table, either valid original for the abs-only row, and "none" for the impossible row', () => {
    const rows = (originalForAbsRow: string, oppositeForAbsRow: string) =>
      encodeTable([
        { cells: { opposite: '17', abs: '17' } },
        { cells: { number: '5.5', abs: '5.5' } },
        { cells: { number: originalForAbsRow, opposite: oppositeForAbsRow } },
        { cells: {}, none: true },
      ]);
    expect(gradeAnswer(q, rows('18', '-18'))).toBe(true);
    expect(gradeAnswer(q, rows('-18', '18'))).toBe(true);
  });

  it('rejects an inconsistent row, a missing cell, a wrong "none", and a missed "none"', () => {
    const good = [
      { cells: { opposite: '17', abs: '17' } },
      { cells: { number: '5.5', abs: '5.5' } },
      { cells: { number: '18', opposite: '-18' } },
      { cells: {}, none: true },
    ];
    expect(gradeAnswer(q, encodeTable(good))).toBe(true);
    expect(gradeAnswer(q, encodeTable([{ cells: { opposite: '-17', abs: '17' } }, ...good.slice(1)]))).toBe(false);
    expect(gradeAnswer(q, encodeTable([{ cells: { opposite: '17' } }, ...good.slice(1)]))).toBe(false);
    expect(gradeAnswer(q, encodeTable([...good.slice(0, 2), { cells: { number: '18', opposite: '18' } }, good[3]]))).toBe(false);
    expect(gradeAnswer(q, encodeTable([...good.slice(0, 3), { cells: { number: '18', opposite: '-18' } }]))).toBe(false);
    expect(gradeAnswer(q, encodeTable([...good.slice(0, 2), { cells: {}, none: true }, good[3]]))).toBe(false);
    expect(gradeAnswer(q, 'not json')).toBe(false);
  });
});

describe('declared traps', () => {
  it('matches a typed answer to a trap regardless of how it is written', () => {
    const q = question(
      { type: 'numeric', accept: { kind: 'equals', values: [rat(7)] }, style: 'auto', example: rat(7) },
      { traps: [{ answer: '-7', messageKey: 'm.notNegative' }] },
    );
    for (const typed of ['-7', '−7', '-7.0', '-14/2']) expect(findMisconception(q, typed)?.key).toBe('m.notNegative');
    expect(findMisconception(q, '8')).toBeNull();
  });
});

describe('the soundness checker', () => {
  it('rejects a line whose scale does not divide the span', () => {
    expect(() => makeScale(-5, 5, 3)).toThrow();
  });

  it('rejects a question whose correct option is missing, or duplicated options', () => {
    expect(() =>
      assertQuestionIsSound(question({ type: 'choice', options: [{ id: 'a', label: 'a' }], correctIds: ['b'] })),
    ).toThrow();
    expect(() =>
      assertQuestionIsSound(
        question({ type: 'choice', options: [{ id: 'a', label: 'x' }, { id: 'b', label: 'x' }], correctIds: ['a'] }),
      ),
    ).toThrow();
  });

  it('rejects a numeric example that breaks its own constraint', () => {
    expect(() => assertQuestionIsSound(numeric({ kind: 'absEquals', value: rat(6) }, rat(5)))).toThrow();
    expect(() => assertQuestionIsSound(numeric({ kind: 'absEquals', value: rat(6) }, rat(6)))).not.toThrow();
  });

  it('rejects a point that is off the line', () => {
    expect(() =>
      assertQuestionIsSound(
        question(
          { type: 'pickPoint', correctIds: ['A'] },
          {
            line: {
              scale: makeScale(-5, 5, 1),
              labels: { kind: 'all' },
              points: [{ id: 'A', value: rat(9), label: 'A' }],
            },
          },
        ),
      ),
    ).toThrow();
  });
});

describe('traps for pairs', () => {
  it('match in either order and however the numbers were typed', () => {
    const q = question(
      { type: 'pair', relation: { distance: rat(9), opposites: true }, style: 'auto', example: [r('-4.5'), r('4.5')] },
      { traps: [{ answer: encodePair(rat(0), rat(9)), messageKey: 'm.endpoints' }] },
    );
    expect(findMisconception(q, JSON.stringify(['9', '0']))?.key).toBe('m.endpoints');
    expect(findMisconception(q, JSON.stringify(['0.0', '+9']))?.key).toBe('m.endpoints');
    expect(findMisconception(q, JSON.stringify(['1', '8']))).toBeNull();
  });
});
