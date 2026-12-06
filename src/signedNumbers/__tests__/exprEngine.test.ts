import { describe, expect, it } from 'vitest';
import { formatRational, rat } from '../rational';
import {
  UNDEFINED,
  bin,
  display,
  evaluate,
  fr,
  grp,
  isUndefined,
  neg1,
  normalize,
  num,
  operationPaths,
  parseExpr,
  pathKey,
  toText,
  type Node,
} from '../exprTree';
import {
  UNDEFINED_ANSWER,
  applyStep,
  checkFinalAnswer,
  checkStepAnswer,
  finalValue,
  hintFor,
  isReady,
  readyPaths,
  reset,
  resultOf,
  startSolver,
  trace,
  undo,
  allOutcomes,
  whyNotReady,
} from '../exprSolver';

const tree = (text: string): Node => {
  const parsed = parseExpr(text);
  if (!parsed.ok) throw new Error(`cannot parse ${text}: ${parsed.problem}`);
  return parsed.node;
};
const value = (text: string): string => {
  const result = evaluate(tree(text));
  return isUndefined(result) ? 'undefined' : formatRational(result, 'fraction');
};
const ready = (text: string): string[] => readyPaths(tree(text)).map(pathKey);

describe('expression trees: exact evaluation', () => {
  it('respects precedence and left-to-right order', () => {
    expect(value('8 - 3 × 2')).toBe('2');
    expect(value('24 ÷ 3 × 2')).toBe('16');
    expect(value('24 ÷ (3 × 2)')).toBe('4');
    expect(value('10 - 3 - 2')).toBe('5');
    expect(value('10 - (3 - 2)')).toBe('9');
  });

  it('keeps a negative literal separate from the binary minus', () => {
    expect(value('-3 - -2')).toBe('-1');
    expect(value('3 - -2')).toBe('5');
    expect(value('-(3 - 8)')).toBe('5');
    expect(value('-(3 + 2) × 2')).toBe('-10');
  });

  it('is exact on fractions and terminating decimals', () => {
    expect(value('1 ÷ 3 + 1 ÷ 3 + 1 ÷ 3')).toBe('1');
    expect(value('0.1 + 0.2')).toBe('3/10');
    expect(value('(-3) × (-1.5)')).toBe('9/2');
  });

  it('has an explicit undefined state that propagates', () => {
    expect(value('5 ÷ 0')).toBe('undefined');
    expect(value('0 ÷ 0')).toBe('undefined');
    expect(value('0 × (1 ÷ 0)')).toBe('undefined');
    expect(value('3 + (4 ÷ (2 - 2))')).toBe('undefined');
    expect(value('0 ÷ 5')).toBe('0');
    expect(evaluate(bin('÷', num(1), num(0)))).toEqual(UNDEFINED);
  });

  it('treats a fraction bar as grouping the top and the bottom', () => {
    expect(isUndefined(evaluate(fr(bin('+', num(3), num(4)), bin('-', num(2), num(2)))))).toBe(true);
    expect(formatRational(evaluate(fr(bin('+', num(-6), num(18)), bin('-', num(5), num(2)))) as never, 'fraction')).toBe('4');
  });

  it('does not use eval and rejects things that are not arithmetic', () => {
    for (const bad of ['alert(1)', '2 ** 3', '2 +', '(2 + 3', '2 + 3)', '', '2 3']) expect(parseExpr(bad).ok, bad).toBe(false);
  });

  it('round-trips through text with a real minus sign', () => {
    const text = toText(tree('-2 - (3 - -4) × 5'));
    expect(display(text)).toContain('−');
    expect(value(text)).toBe(value('-2 - (3 - -4) × 5'));
  });

  it('collapses a bracket around a lone number but keeps it under a minus', () => {
    expect(normalize(grp(num(3))).kind).toBe('num');
    expect(normalize(neg1(grp(num(3)))).kind).toBe('neg');
  });
});

describe('step solver: legal next operations', () => {
  it('offers only the multiplication in 8 − 3 × 2', () => {
    expect(ready('8 - 3 × 2')).toEqual(['1']);
    expect(whyNotReady(tree('8 - 3 × 2'), [])).toBe('precedence');
  });

  it('offers only the leftmost of equal precedence', () => {
    expect(ready('24 ÷ 3 × 2')).toEqual(['0']);
    expect(whyNotReady(tree('24 ÷ 3 × 2'), [])).toBe('leftToRight');
    expect(ready('10 - 3 + 2')).toEqual(['0']);
  });

  it('offers brackets before the outside operation, and independent groups in either order', () => {
    expect(ready('2 × (3 + 4)')).toEqual(['1.0']);
    const both = ready('(1 + 2) - (3 × 4)');
    expect(both).toHaveLength(2);
    expect(whyNotReady(tree('2 × (3 + 4)'), [])).toBe('parentheses');
  });

  it('works inside a fraction bar: top and bottom first, the bar last', () => {
    const bar = fr(bin('+', num(-6), num(18)), bin('-', num(5), num(2)));
    expect(readyPaths(bar)).toHaveLength(2);
    expect(isReady(bar, [])).toBe(false);
    expect(whyNotReady(bar, [])).toBe('fractionBar');
  });

  it('does not treat a number as an operation', () => {
    expect(operationPaths(tree('-3'))).toHaveLength(0);
  });
});

describe('step solver: history, undo, reset, undefined', () => {
  const play = (text: string) => {
    let state = startSolver(tree(text));
    while (state.outcome === 'running') {
      const path = readyPaths(state.current)[0];
      state = applyStep(state, path, resultOf(state.current, path));
    }
    return state;
  };

  it('finishes with the exact value and keeps every step', () => {
    const state = play('(-1 + 6) + 3 × 6');
    expect(state.outcome).toBe('value');
    expect(formatRational(finalValue(state) as never, 'fraction')).toBe('23');
    expect(state.history.length).toBe(3);
  });

  it('undo takes back one step and reset returns to the start', () => {
    let state = startSolver(tree('8 - 3 × 2'));
    state = applyStep(state, [1], rat(6));
    expect(state.history).toHaveLength(1);
    expect(undo(state).history).toHaveLength(0);
    expect(sameText(undo(state).current, state.initial)).toBe(true);
    expect(reset(state).history).toHaveLength(0);
    expect(undo(startSolver(tree('1 + 1'))).history).toHaveLength(0);
  });

  it('recognises a division by zero as undefined and ends the solution', () => {
    const state = play('0 × (1 ÷ 0)');
    expect(state.outcome).toBe('undefined');
    expect(finalValue(state)).toEqual(UNDEFINED);
  });

  it('checks a typed step: right, sign, other operation, arithmetic, unreadable, zero', () => {
    const t = tree('(-6) × 4');
    expect(checkStepAnswer(t, [], '-24').feedback).toBe('correct');
    expect(checkStepAnswer(t, [], '24').feedback).toBe('sign');
    expect(checkStepAnswer(t, [], '-2').feedback).toBe('wrongOperation');
    expect(checkStepAnswer(t, [], '-23').feedback).toBe('arithmetic');
    expect(checkStepAnswer(t, [], 'x').feedback).toBe('unreadable');
    expect(checkStepAnswer(t, [], UNDEFINED_ANSWER).feedback).toBe('notUndefined');
    const zero = tree('5 ÷ 0');
    expect(checkStepAnswer(zero, [], '0').feedback).toBe('divisionByZero');
    expect(checkStepAnswer(zero, [], UNDEFINED_ANSWER).feedback).toBe('correct');
  });

  it('checks the final-answer mode, including undefined', () => {
    expect(checkFinalAnswer(tree('8 - 3 × 2'), '2')).toBe(true);
    expect(checkFinalAnswer(tree('8 - 3 × 2'), '10')).toBe(false);
    expect(checkFinalAnswer(tree('1 ÷ 0'), 'undefined')).toBe(true);
    expect(checkFinalAnswer(tree('1 ÷ 0'), '0')).toBe(false);
  });

  it('gives a hint that points at a legal operation', () => {
    const state = startSolver(tree('8 - 3 × 2'));
    const hint = hintFor(state, 1);
    expect(hint && isReady(state.current, hint.path)).toBe(true);
  });

  it('reaches the same value in every legal order (independent groups)', () => {
    for (const text of ['(1 + 2) - (3 × 4)', '(2 × 3) + (4 × 5) - (6 ÷ 2)', '[(1 + 2) × 3] - (4 - 6)']) {
      const outcomes = allOutcomes(tree(text));
      expect(outcomes.size, text).toBe(1);
      expect([...outcomes][0]).toBe(value(text));
    }
    expect([...allOutcomes(tree('(1 ÷ 0) + (2 - 2)'))]).toEqual(['undefined']);
  });

  it('traces a solution step by step', () => {
    const result = trace(tree('8 - 3 × 2'));
    expect(result.outcome).toBe('value');
    expect(result.steps.map((step) => formatRational(step.value as never, 'fraction'))).toEqual(['6', '2']);
  });
});

function sameText(a: Node, b: Node): boolean {
  return toText(a) === toText(b);
}
