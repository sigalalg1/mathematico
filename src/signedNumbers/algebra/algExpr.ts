/**
 * Open "write an expression" tasks. A typed answer is decided by exact
 * canonical polynomial normalisation (see poly.ts), never by comparing text
 * and never by sampling values: every expression that is equal to the target
 * for every input is accepted, however it is written; an expression that
 * merely agrees at one or two inputs is rejected, and the feedback names an
 * input where the two differ.
 *
 * A second kind of task ("write any rule that gives these first terms") is
 * decided on an explicitly stated finite domain: the listed stage numbers.
 */
import { eq, formatRational, parseRational, rat, type Rational } from '../rational';
import { evaluate, isUndefined, variablesOf, contains, type Node } from '../exprTree';
import { parseAlgebra, type AlgParseProblem } from './algParse';
import { MAX_DEGREE, polyDegree, polyEquals, polyOf, polyText, type PolyFailure } from './poly';
import { algText } from './algPrint';

export interface AlgPoint {
  /** The value of the variable (a number as text: `3`, `-1/2`). */
  at: string;
  /** What the expression must give there. */
  value: string;
}

export type AlgAccept =
  /** Equal to `to` for every value of every variable. */
  | { kind: 'equivalent'; to: string }
  /** Equal to the required values at the listed inputs (the stated finite domain), and a polynomial of at most `maxDegree`. */
  | { kind: 'agreesAt'; variable: string; points: AlgPoint[]; maxDegree: number };

export interface AlgExprResponse {
  type: 'algExpr';
  /** The allowed variables, as single letters. */
  vars: string[];
  accept: AlgAccept;
  /** An extra requirement on how the answer is written. */
  form?: 'noBrackets' | 'hasBrackets';
  /** The answer must be written differently from this expression (it is already correct). */
  differFrom?: string;
  /** One accepted answer, for the explanation and for tests. */
  example: string;
}

export type AlgProblem =
  | AlgParseProblem
  | 'notPolynomial'
  | 'divisionByZero'
  | 'tooBig'
  | 'sameForm'
  | 'formNoBrackets'
  | 'formHasBrackets'
  | 'degree'
  | 'notEquivalent'
  | 'notMatching';

export interface AlgDiagnosis {
  problem: AlgProblem;
  detail?: string;
  /** For `notEquivalent`: an input where the typed expression and the target differ. */
  counter?: { env: Record<string, string>; yours: string; target: string; label: string };
  /** For `notMatching` (a finite domain): the first listed input that fails. */
  miss?: { at: string; yours: string; target: string };
}

/** Parses trusted generator text; throws if it is not valid (a bug in a generator, caught by the soundness test). */
export function algNode(text: string, vars: readonly string[]): Node {
  const parsed = parseAlgebra(text, vars);
  if (!parsed.ok) throw new Error(`algebra text cannot be read: "${text}" (${parsed.problem})`);
  return parsed.node;
}

const FAIL: Record<PolyFailure, AlgProblem> = { notPolynomial: 'notPolynomial', divisionByZero: 'divisionByZero', tooBig: 'tooBig' };

/** The integers tried, smallest first, when looking for an input where two different polynomials differ. */
const WITNESS_VALUES: Rational[] = (() => {
  const out: Rational[] = [rat(0)];
  for (let step = 1; step <= MAX_DEGREE + 1; step += 1) out.push(rat(step), rat(-step));
  return out;
})();

/**
 * An input (integers, smallest first) where two expressions have different
 * values, or `null`. A non-zero polynomial of degree d cannot vanish at d + 1
 * different values of one variable, so for polynomials that are NOT equal a
 * witness always exists among these values — this only finds a witness to
 * show; equivalence itself is decided by the normal form.
 */
export function witnessOfDifference(a: Node, b: Node): { env: Record<string, Rational>; a: Rational; b: Rational } | null {
  const names = [...new Set([...variablesOf(a), ...variablesOf(b)])].sort();
  const pick = (index: number, env: Record<string, Rational>): { env: Record<string, Rational>; a: Rational; b: Rational } | null => {
    if (index === names.length) {
      const left = evaluate(a, env);
      const right = evaluate(b, env);
      if (isUndefined(left) || isUndefined(right) || eq(left, right)) return null;
      return { env: { ...env }, a: left, b: right };
    }
    for (const value of WITNESS_VALUES) {
      const found = pick(index + 1, { ...env, [names[index]]: value });
      if (found) return found;
    }
    return null;
  };
  return pick(0, {});
}

/** Exact equivalence of two trees of the supported grammar: `null` when one has no polynomial form. */
export function equivalentTrees(a: Node, b: Node): boolean | null {
  const left = polyOf(a);
  const right = polyOf(b);
  if (!left.ok || !right.ok) return null;
  return polyEquals(left.poly, right.poly);
}

/** The simplified form of a tree (`3x + 6`), or `null`. */
export function simplifiedText(node: Node): string | null {
  const result = polyOf(node);
  return result.ok ? polyText(result.poly) : null;
}

const labelOf = (env: Record<string, Rational>): string =>
  Object.entries(env)
    .map(([name, value]) => `${name} = ${formatRational(value)}`)
    .join(', ')
    .replace(/-/g, '−');

/** `null` when the typed text answers the task; otherwise what is wrong with it. */
export function diagnoseAlg(spec: AlgExprResponse, answer: string): AlgDiagnosis | null {
  const parsed = parseAlgebra(answer, spec.vars);
  if (!parsed.ok) return { problem: parsed.problem, detail: parsed.detail };
  const { node } = parsed;
  const mine = polyOf(node);
  if (!mine.ok) return { problem: FAIL[mine.reason] };

  if (spec.accept.kind === 'agreesAt') {
    if (polyDegree(mine.poly) > spec.accept.maxDegree) return { problem: 'degree', detail: String(spec.accept.maxDegree) };
    for (const point of spec.accept.points) {
      const at = parseRational(point.at);
      const want = parseRational(point.value);
      if (!at || !want) throw new Error('malformed finite-domain point');
      const got = evaluate(node, { [spec.accept.variable]: at });
      if (isUndefined(got) || !eq(got, want)) return { problem: 'notMatching', miss: { at: point.at, yours: isUndefined(got) ? '?' : formatRational(got), target: point.value } };
    }
    return null;
  }

  const target = algNode(spec.accept.to, spec.vars);
  const theirs = polyOf(target);
  if (!theirs.ok) throw new Error('the target of an open task has no polynomial form');
  if (!polyEquals(mine.poly, theirs.poly)) {
    const witness = witnessOfDifference(node, target);
    return {
      problem: 'notEquivalent',
      counter: witness
        ? {
            env: Object.fromEntries(Object.entries(witness.env).map(([name, value]) => [name, formatRational(value)])),
            yours: formatRational(witness.a),
            target: formatRational(witness.b),
            label: labelOf(witness.env),
          }
        : undefined,
    };
  }
  if (spec.form === 'noBrackets' && contains(node, 'group')) return { problem: 'formNoBrackets' };
  if (spec.form === 'hasBrackets' && !contains(node, 'group')) return { problem: 'formHasBrackets' };
  if (spec.differFrom !== undefined && algText(algNode(spec.differFrom, spec.vars)) === algText(node)) return { problem: 'sameForm' };
  return null;
}
