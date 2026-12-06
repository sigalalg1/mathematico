import { describe, expect, it } from 'vitest';
import { canonicalAnswer } from '../answers';
import { assertQuestionIsSound } from '../generatorKit';
import {
  bankSolutions,
  encodeBank,
  encodeBuild,
  encodeCells,
  encodeSigns,
  findMisconception,
  gradeAnswer,
  puzzleSolutionKind,
  type SignedQuestion,
} from '../question';
import { r, rat } from '../rational';

const base = { unit: 'notation', difficulty: 'basic', promptKey: 'p', explanationKey: 'e', id: 'q', family: 'test' } as const;

const signsQuestion = (): SignedQuestion => ({
  ...base,
  answerText: '-7+3+5-2',
  response: {
    type: 'signs',
    style: 'auto',
    slots: [
      { shown: '(-7)', magnitude: rat(7) },
      { shown: '-(-3)', magnitude: rat(3) },
      { shown: '+(+5)', magnitude: rat(5) },
      { shown: '-(+2)', magnitude: rat(2) },
    ],
    expected: ['-', '+', '+', '-'],
  },
});

describe('signs response', () => {
  it('grades each resulting sign, not the total', () => {
    const q = signsQuestion();
    assertQuestionIsSound(q);
    expect(gradeAnswer(q, encodeSigns(['-', '+', '+', '-']))).toBe(true);
    // -7 -3 +5 +2 has the same... no: total -3 vs -1, but even a total-preserving swap must fail.
    expect(gradeAnswer(q, encodeSigns(['-', '-', '+', '-']))).toBe(false);
    expect(gradeAnswer(q, '+-')).toBe(false);
  });

  it('with a target accepts any choice that reaches it', () => {
    const q: SignedQuestion = {
      ...base,
      answerText: '5-2+1',
      response: { type: 'signs', style: 'auto', slots: [{ shown: '1', magnitude: rat(1) }, { shown: '1', magnitude: rat(1) }, { shown: '2', magnitude: rat(2) }], targetSum: rat(0) },
    };
    assertQuestionIsSound(q);
    expect(canonicalAnswer(q)).toMatch(/^[+-]{3}$/);
    expect(gradeAnswer(q, '++-')).toBe(true); // 1+1-2
    expect(gradeAnswer(q, '--+')).toBe(true); // -1-1+2
    expect(gradeAnswer(q, '+++')).toBe(false);
  });
});

describe('expression response', () => {
  const q: SignedQuestion = {
    ...base,
    answerText: '-7+3+5-2',
    response: { type: 'expression', style: 'auto', order: 'sequence', terms: [rat(-7), rat(3), rat(5), rat(-2)] },
  };

  it('accepts the right sequence, tolerant of spaces and the typographic minus', () => {
    expect(gradeAnswer(q, '-7+3+5-2')).toBe(true);
    expect(gradeAnswer(q, '−7 + 3 + 5 − 2')).toBe(true);
  });

  it('rejects a wrong rewrite even when its total is right, and says so', () => {
    // -7 -3 +5 +2 = -3 is wrong; -7+3+5-2 = -1. -4+3 = -1 has the same total but different terms.
    expect(gradeAnswer(q, '-1')).toBe(false);
    expect(findMisconception(q, '-1')?.key).toBe('signedFoundation.misconception.rewriteTotalOnly');
    expect(findMisconception(q, '-7+3+5--2')?.key).toBe('signedFoundation.misconception.parse.doubleSign');
    expect(findMisconception(q, '-7+(3)+5-2')?.key).toBe('signedFoundation.misconception.parse.brackets');
  });

  it('in permutation mode accepts a reordering that keeps each sign', () => {
    const p: SignedQuestion = { ...q, response: { type: 'expression', style: 'auto', order: 'permutation', terms: [rat(-7), rat(3), rat(5), rat(-2)] } };
    expect(gradeAnswer(p, '5+3-7-2')).toBe(true);
    expect(gradeAnswer(p, '5-3-7-2')).toBe(false);
  });
});

describe('build response', () => {
  const q: SignedQuestion = {
    ...base,
    answerText: '-7+3',
    response: { type: 'build', style: 'auto', terms: [rat(-7), rat(3)] },
  };
  it('accepts every bracketed form that reproduces each term', () => {
    expect(gradeAnswer(q, encodeBuild([[null, '-'], ['+', '+']]))).toBe(true); // (-7)+(+3)
    expect(gradeAnswer(q, encodeBuild([[null, '-'], ['-', '-']]))).toBe(true); // (-7)-(-3)
    expect(gradeAnswer(q, encodeBuild([[null, '-'], ['+', '-']]))).toBe(false); // (-7)+(-3)
    expect(gradeAnswer(q, encodeBuild([[null, '+'], ['+', '+']]))).toBe(false);
  });
  it('the canonical answer is itself valid', () => {
    expect(gradeAnswer(q, canonicalAnswer(q))).toBe(true);
  });
});

describe('cells response', () => {
  // A 3-cell pyramid: base a, b; top = a + b.
  const q: SignedQuestion = {
    ...base,
    answerText: '-1',
    response: {
      type: 'cells',
      style: 'auto',
      cells: [{ id: 'a', given: rat(-4) }, { id: 'b' }, { id: 't', given: rat(-1) }],
      rows: [[{ cell: 't' }], [{ cell: 'a' }, { cell: 'b' }]],
      equations: [{ terms: [{ id: 'a', coef: 1 }, { id: 'b', coef: 1 }, { id: 't', coef: -1 }], equals: rat(0) }],
    },
  };
  it('is well posed and graded by its rules', () => {
    assertQuestionIsSound(q);
    expect(puzzleSolutionKind(q.response as never).kind).toBe('unique');
    expect(gradeAnswer(q, encodeCells({ b: '3' }))).toBe(true);
    expect(gradeAnswer(q, encodeCells({ b: '6/2' }))).toBe(true);
    expect(gradeAnswer(q, encodeCells({ b: '-3' }))).toBe(false);
    expect(gradeAnswer(q, encodeCells({}))).toBe(false);
  });
  it('an under-determined puzzle is reported as unsound', () => {
    const loose: SignedQuestion = {
      ...q,
      response: {
        type: 'cells',
        style: 'auto',
        cells: [{ id: 'a' }, { id: 'b' }, { id: 't', given: rat(-1) }],
        rows: [[{ cell: 't' }], [{ cell: 'a' }, { cell: 'b' }]],
        equations: [{ terms: [{ id: 'a', coef: 1 }, { id: 'b', coef: 1 }, { id: 't', coef: -1 }], equals: rat(0) }],
      },
    };
    expect(() => assertQuestionIsSound(loose)).toThrow(/more than one/);
  });
});

describe('bank response', () => {
  const q: SignedQuestion = {
    ...base,
    answerText: '-3, 3',
    response: {
      type: 'bank',
      style: 'auto',
      target: rat(0),
      count: 2,
      tiles: [
        { id: 't1', value: rat(-3) },
        { id: 't2', value: rat(3) },
        { id: 't3', value: rat(5) },
        { id: 't4', value: rat(-5) },
        { id: 't5', value: rat(1) },
      ],
    },
  };
  it('accepts every legal selection, not only the generated one', () => {
    assertQuestionIsSound(q);
    const solutions = bankSolutions(q.response as never);
    expect(solutions).toHaveLength(2);
    for (const solution of solutions) expect(gradeAnswer(q, encodeBank(solution))).toBe(true);
    expect(gradeAnswer(q, encodeBank(['t1', 't3']))).toBe(false);
    expect(gradeAnswer(q, encodeBank(['t1', 't2', 't5']))).toBe(false); // wrong count
    expect(gradeAnswer(q, 't1,t1')).toBe(false); // no reuse
  });
  void r;
});
