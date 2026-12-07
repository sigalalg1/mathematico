/**
 * Exact canonical polynomial normal form for the supported algebra grammar:
 * `+ − ×`, whole-number powers, brackets and division by a non-zero number.
 *
 * Two expressions of this grammar are equivalent (equal for EVERY value of
 * every variable) if and only if their normal forms are identical, so this
 * module is the proof of equivalence the app uses. It never samples values.
 * Coefficients are exact rationals; anything that could overflow the safe
 * integer range is refused (`tooBig`) rather than silently wrapped.
 */
import { add, formatRational, isZero, mul, neg, rat, type Rational } from '../rational';
import type { Node } from '../exprTree';

export interface Term {
  /** Variable exponents, sorted by variable name. Empty for a constant. */
  exps: [string, number][];
  coef: Rational;
}
export type Poly = Map<string, Term>;

export type PolyFailure = 'notPolynomial' | 'divisionByZero' | 'tooBig';
export type PolyResult = { ok: true; poly: Poly } | { ok: false; reason: PolyFailure };

/** The largest total degree the normal form will hold. */
export const MAX_DEGREE = 8;
const MAX_TERMS = 80;

const monomialKey = (exps: [string, number][]): string => exps.map(([name, power]) => `${name}^${power}`).join('*');
const safe = (value: Rational): boolean => Number.isSafeInteger(value.n) && Number.isSafeInteger(value.d) && Math.abs(value.n) < 1e9 && value.d < 1e9;
const degreeOfTerm = (term: Term): number => term.exps.reduce((sum, [, power]) => sum + power, 0);

class Overflow extends Error {
  reason: PolyFailure;
  constructor(reason: PolyFailure) {
    super(reason);
    this.reason = reason;
  }
}

const constant = (value: Rational): Poly => (isZero(value) ? new Map() : new Map([['', { exps: [], coef: value }]]));
const variable = (name: string): Poly => new Map([[monomialKey([[name, 1]]), { exps: [[name, 1]], coef: rat(1) }]]);

function addInto(target: Poly, term: Term): void {
  const key = monomialKey(term.exps);
  const existing = target.get(key);
  const coef = existing ? add(existing.coef, term.coef) : term.coef;
  if (!safe(coef)) throw new Overflow('tooBig');
  if (isZero(coef)) target.delete(key);
  else target.set(key, { exps: term.exps, coef });
}

function sum(a: Poly, b: Poly, sign: 1 | -1): Poly {
  const out: Poly = new Map(a);
  for (const term of b.values()) addInto(out, sign === 1 ? term : { ...term, coef: neg(term.coef) });
  if (out.size > MAX_TERMS) throw new Overflow('tooBig');
  return out;
}

function mergeExps(a: [string, number][], b: [string, number][]): [string, number][] {
  const powers = new Map<string, number>(a);
  for (const [name, power] of b) powers.set(name, (powers.get(name) ?? 0) + power);
  return [...powers.entries()].sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0));
}

function product(a: Poly, b: Poly): Poly {
  const out: Poly = new Map();
  for (const left of a.values()) {
    for (const right of b.values()) {
      const exps = mergeExps(left.exps, right.exps);
      const term: Term = { exps, coef: mul(left.coef, right.coef) };
      if (degreeOfTerm(term) > MAX_DEGREE) throw new Overflow('tooBig');
      addInto(out, term);
    }
  }
  if (out.size > MAX_TERMS) throw new Overflow('tooBig');
  return out;
}

function build(node: Node): Poly {
  switch (node.kind) {
    case 'num':
      return constant(node.value);
    case 'var':
      return variable(node.name);
    case 'neg':
      return sum(new Map(), build(node.arg), -1);
    case 'group':
      return build(node.arg);
    case 'pow': {
      const base = build(node.base);
      let out = constant(rat(1));
      for (let step = 0; step < node.exp; step += 1) out = product(out, base);
      return out;
    }
    case 'bin': {
      const left = build(node.left);
      const right = build(node.right);
      if (node.op === '+') return sum(left, right, 1);
      if (node.op === '-') return sum(left, right, -1);
      if (node.op === '×') return product(left, right);
      return divideByConstant(left, right);
    }
    case 'frac':
      return divideByConstant(build(node.num), build(node.den));
    default:
      throw new Overflow('notPolynomial');
  }
}

function divideByConstant(top: Poly, bottom: Poly): Poly {
  if (bottom.size === 0) throw new Overflow('divisionByZero');
  const only = bottom.size === 1 ? [...bottom.values()][0] : null;
  if (!only || only.exps.length > 0) throw new Overflow('notPolynomial');
  const reciprocal = rat(only.coef.d * (only.coef.n < 0 ? -1 : 1), Math.abs(only.coef.n));
  return product(top, constant(reciprocal));
}

/** The canonical polynomial of a tree, or why it has none. */
export function polyOf(node: Node): PolyResult {
  try {
    return { ok: true, poly: build(node) };
  } catch (error) {
    if (error instanceof Overflow) return { ok: false, reason: error.reason };
    throw error;
  }
}

export function polyEquals(a: Poly, b: Poly): boolean {
  if (a.size !== b.size) return false;
  for (const [key, term] of a) {
    const other = b.get(key);
    if (!other || term.coef.n !== other.coef.n || term.coef.d !== other.coef.d) return false;
  }
  return true;
}

export const polyDegree = (poly: Poly): number => Math.max(0, ...[...poly.values()].map(degreeOfTerm));

/** Highest power of each variable first, then alphabetical: the order a textbook writes a polynomial in. */
function sortedTerms(poly: Poly): Term[] {
  return [...poly.values()].sort((a, b) => degreeOfTerm(b) - degreeOfTerm(a) || monomialKey(a.exps).localeCompare(monomialKey(b.exps)));
}

/** The simplified polynomial as text: `3x + 6`, `x^2 − 2x`, `0`. */
export function polyText(poly: Poly): string {
  const terms = sortedTerms(poly);
  if (terms.length === 0) return '0';
  return terms
    .map((term, index) => {
      const magnitude = rat(Math.abs(term.coef.n), term.coef.d);
      const body = term.exps.map(([name, power]) => (power === 1 ? name : `${name}^${power}`)).join('');
      const shown = magnitude.d === 1 ? formatRational(magnitude) : `(${formatRational(magnitude)})`;
      const text = term.exps.length === 0 ? formatRational(magnitude) : magnitude.n === 1 && magnitude.d === 1 ? body : `${shown}${body}`;
      const negative = term.coef.n < 0;
      if (index === 0) return negative ? `−${text}` : text;
      return `${negative ? '−' : '+'} ${text}`;
    })
    .join(' ');
}

/** Which variables occur (in any term). */
export const polyVariables = (poly: Poly): string[] => [...new Set([...poly.values()].flatMap((term) => term.exps.map(([name]) => name)))].sort();
