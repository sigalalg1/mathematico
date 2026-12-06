/**
 * Exact reasoning helpers shared by the add/subtract generators and their
 * tests: a linear-equation solver (so every grid, pyramid and path puzzle can
 * be proven to have exactly one answer) and a "what do we know?" checker (so
 * "can you tell the sign of a + b?" is decided by enumerating every case that
 * fits the facts, not by a rule of thumb).
 */
import { add, cmp, eq, mul, neg, rat, sign, sub, type Rational, ZERO } from './rational';
import { abs } from './rational';

// --- linear equations ---------------------------------------------------------------------

export interface LinearEquation {
  terms: { id: string; coef: number }[];
  equals: Rational;
}

export type LinearSolution =
  | { kind: 'unique'; values: Record<string, Rational> }
  | { kind: 'none' }
  | { kind: 'many' };

/** Gauss–Jordan elimination over exact rationals. `ids` are the unknowns. */
export function solveLinear(equations: LinearEquation[], ids: string[]): LinearSolution {
  const columns = ids.length;
  const rows: Rational[][] = equations.map((equation) => {
    const row: Rational[] = ids.map(() => ZERO);
    for (const { id, coef } of equation.terms) {
      const at = ids.indexOf(id);
      if (at < 0) throw new Error(`unknown id ${id}`);
      row[at] = add(row[at], rat(coef));
    }
    row.push(equation.equals);
    return row;
  });

  let pivotRow = 0;
  const pivotColumns: number[] = [];
  for (let column = 0; column < columns && pivotRow < rows.length; column += 1) {
    const found = rows.findIndex((row, index) => index >= pivotRow && sign(row[column]) !== 0);
    if (found < 0) continue;
    [rows[pivotRow], rows[found]] = [rows[found], rows[pivotRow]];
    const pivot = rows[pivotRow][column];
    rows[pivotRow] = rows[pivotRow].map((value) => divide(value, pivot));
    for (let other = 0; other < rows.length; other += 1) {
      if (other === pivotRow || sign(rows[other][column]) === 0) continue;
      const factor = rows[other][column];
      rows[other] = rows[other].map((value, at) => sub(value, mul(factor, rows[pivotRow][at])));
    }
    pivotColumns.push(column);
    pivotRow += 1;
  }

  for (const row of rows) {
    const allZero = row.slice(0, columns).every((value) => sign(value) === 0);
    if (allZero && sign(row[columns]) !== 0) return { kind: 'none' };
  }
  if (pivotColumns.length < columns) return { kind: 'many' };
  const values: Record<string, Rational> = {};
  pivotColumns.forEach((column, index) => {
    values[ids[column]] = rows[index][columns];
  });
  return { kind: 'unique', values };
}

function divide(a: Rational, b: Rational): Rational {
  return rat(a.n * b.d * (b.n < 0 ? -1 : 1), a.d * Math.abs(b.n));
}

// --- what do we know? ---------------------------------------------------------------------

/** A fact about named numbers. `a`, `b`, `c` range over a finite set of values when checking. */
export type Fact =
  | { kind: 'sign'; of: string; is: 'positive' | 'negative' | 'zero' }
  | { kind: 'less'; left: string; right: string }
  | { kind: 'absLess'; left: string; right: string }
  | { kind: 'absEqual'; left: string; right: string };

/** Values the checker tries for each unknown: integers and halves around zero. */
export const SAMPLE_VALUES: Rational[] = (() => {
  const values: Rational[] = [];
  for (let twice = -16; twice <= 16; twice += 1) values.push(rat(twice, 2));
  return values;
})();

function holds(fact: Fact, env: Record<string, Rational>): boolean {
  switch (fact.kind) {
    case 'sign': {
      const s = sign(env[fact.of]);
      return fact.is === 'positive' ? s > 0 : fact.is === 'negative' ? s < 0 : s === 0;
    }
    case 'less':
      return cmp(env[fact.left], env[fact.right]) < 0;
    case 'absLess':
      return cmp(abs(env[fact.left]), abs(env[fact.right])) < 0;
    case 'absEqual':
      return eq(abs(env[fact.left]), abs(env[fact.right]));
  }
}

export type SignOutcome = 'positive' | 'negative' | 'zero';

/**
 * Every sign the expression can take over all samples that satisfy the facts.
 * One entry means the facts determine the sign; several mean "cannot tell".
 * Empty means the facts contradict each other (a generator bug).
 */
export function possibleSigns(
  names: string[],
  facts: Fact[],
  expression: (env: Record<string, Rational>) => Rational,
  samples: Rational[] = SAMPLE_VALUES,
): Set<SignOutcome> {
  const outcomes = new Set<SignOutcome>();
  const env: Record<string, Rational> = {};
  const visit = (depth: number) => {
    if (depth === names.length) {
      if (facts.every((fact) => holds(fact, env))) {
        const s = sign(expression(env));
        outcomes.add(s > 0 ? 'positive' : s < 0 ? 'negative' : 'zero');
      }
      return;
    }
    for (const value of samples) {
      env[names[depth]] = value;
      visit(depth + 1);
    }
  };
  visit(0);
  return outcomes;
}

/** `-x` for expressions written as `a - b`, kept here so generators read naturally. */
export const minus = (x: Rational): Rational => neg(x);
