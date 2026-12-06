/**
 * The step-by-step evaluator behind the precedence solver.
 *
 * Standard order is already encoded in the tree (multiplication and division
 * bind tighter, equal precedence leans left, brackets and fraction parts are
 * their own scopes), so "which operation may I do next?" is purely structural:
 * an operation is ready when every operand is already a number. That gives
 * exactly the legal choices — including independent groups, which may be done
 * in either order — and never lets `24 ÷ 3 × 2` start with the `×`.
 *
 * Everything is pure: a `SolverState` is plain data, so undo and reset are
 * just earlier states, and tests can replay any solution.
 */
import { eq, formatRational, mul, neg, parseRational, rat, type Rational } from './rational';
import {
  UNDEFINED,
  applyOp,
  childrenOf,
  evaluate,
  getAt,
  isUndefined,
  normalize,
  num,
  powValue,
  replaceAt,
  sqrtValue,
  type Node,
  type Path,
  type Value,
} from './exprTree';

const isNumber = (node: Node): node is Extract<Node, { kind: 'num' }> => node.kind === 'num';

/** The number a node already is: a plain number, or a number kept in brackets under a minus: `-(5)`. */
function numberOf(node: Node): Extract<Node, { kind: 'num' }> | null {
  if (isNumber(node)) return node;
  if (node.kind === 'group' && isNumber(node.arg)) return node.arg;
  return null;
}

/** Paths of the operations that can be performed right now. */
export function readyPaths(node: Node, path: Path = []): Path[] {
  switch (node.kind) {
    case 'num':
    case 'var':
      return [];
    case 'group':
      return readyPaths(node.arg, [...path, 0]);
    case 'neg':
    case 'abs':
    case 'sqrt':
      return numberOf(node.arg) ? [path] : readyPaths(node.arg, [...path, 0]);
    case 'pow':
      return numberOf(node.base) ? [path] : readyPaths(node.base, [...path, 0]);
    case 'bin':
      return isNumber(node.left) && isNumber(node.right)
        ? [path]
        : [...readyPaths(node.left, [...path, 0]), ...readyPaths(node.right, [...path, 1])];
    case 'frac':
      return isNumber(node.num) && isNumber(node.den)
        ? [path]
        : [...readyPaths(node.num, [...path, 0]), ...readyPaths(node.den, [...path, 1])];
  }
}

export const samePath = (a: Path, b: Path): boolean => a.length === b.length && a.every((value, index) => value === b[index]);
export const isReady = (node: Node, path: Path): boolean => readyPaths(node).some((candidate) => samePath(candidate, path));

/** The value an operation produces: a number, or UNDEFINED (division by zero). */
export function resultOf(node: Node, path: Path): Value {
  const target = getAt(node, path);
  if (!target) throw new Error('no such operation');
  if (target.kind === 'bin' && isNumber(target.left) && isNumber(target.right)) return applyOp(target.op, target.left.value, target.right.value);
  if (target.kind === 'frac' && isNumber(target.num) && isNumber(target.den)) return applyOp('÷', target.num.value, target.den.value);
  if (target.kind === 'neg' && numberOf(target.arg)) return neg(numberOf(target.arg)!.value);
  if (target.kind === 'pow' && numberOf(target.base)) return powValue(numberOf(target.base)!.value, target.exp);
  if (target.kind === 'sqrt' && numberOf(target.arg)) return sqrtValue(numberOf(target.arg)!.value);
  throw new Error('that operation is not ready');
}

export interface OperationView {
  kind: 'bin' | 'neg' | 'frac' | 'pow' | 'sqrt';
  op: '+' | '-' | '×' | '÷' | 'opposite' | 'bar' | 'power' | 'root';
  operands: Rational[];
  /** The exponent of a power. */
  exponent?: number;
}

/** What a ready operation does, for highlighting and for feedback. */
export function describeOperation(node: Node, path: Path): OperationView | null {
  const target = getAt(node, path);
  if (!target) return null;
  if (target.kind === 'bin' && isNumber(target.left) && isNumber(target.right)) return { kind: 'bin', op: target.op, operands: [target.left.value, target.right.value] };
  if (target.kind === 'frac' && isNumber(target.num) && isNumber(target.den)) return { kind: 'frac', op: 'bar', operands: [target.num.value, target.den.value] };
  if (target.kind === 'neg' && numberOf(target.arg)) return { kind: 'neg', op: 'opposite', operands: [numberOf(target.arg)!.value] };
  if (target.kind === 'pow' && numberOf(target.base)) return { kind: 'pow', op: 'power', operands: [numberOf(target.base)!.value], exponent: target.exp };
  if (target.kind === 'sqrt' && numberOf(target.arg)) return { kind: 'sqrt', op: 'root', operands: [numberOf(target.arg)!.value] };
  return null;
}

/**
 * Why a tapped operation cannot be done yet (or that it was not an operation at all).
 * `powerFirst`: a power inside must be done before the multiplication, division, addition or minus that uses it.
 * `radicand`: the radical bar covers a whole expression, which must be calculated before the root.
 */
export type NotReadyReason = 'precedence' | 'leftToRight' | 'parentheses' | 'fractionBar' | 'notOperation' | 'later' | 'powerFirst' | 'radicand';

export function whyNotReady(node: Node, path: Path): NotReadyReason {
  const target = getAt(node, path);
  if (!target) return 'notOperation';
  if (target.kind === 'num' || target.kind === 'var' || target.kind === 'group') return 'notOperation';
  const pending = childrenOf(target).find((child) => !numberOf(child));
  if (!pending) return 'later';
  if (target.kind === 'frac') return 'fractionBar';
  if (target.kind === 'sqrt') return 'radicand';
  if (pending.kind === 'group') return 'parentheses';
  if (pending.kind === 'frac') return 'fractionBar';
  if (pending.kind === 'pow') return 'powerFirst';
  if (pending.kind === 'sqrt') return 'radicand';
  if (target.kind === 'bin' && pending.kind === 'bin') {
    const rank = (op: string): number => (op === '×' || op === '÷' ? 2 : 1);
    if (rank(pending.op) > rank(target.op)) return 'precedence';
    if (rank(pending.op) === rank(target.op)) return 'leftToRight';
  }
  // A bracketed or nested sub-expression has to be settled first.
  return 'parentheses';
}

// --- solver state ---------------------------------------------------------------------------

export interface HistoryEntry {
  /** The whole expression before this step. */
  before: Node;
  path: Path;
  value: Value;
}

export type Outcome = 'running' | 'value' | 'undefined';

export interface SolverState {
  initial: Node;
  current: Node;
  history: HistoryEntry[];
  outcome: Outcome;
}

export function startSolver(tree: Node): SolverState {
  const initial = normalize(tree);
  return { initial, current: initial, history: [], outcome: initial.kind === 'num' ? 'value' : 'running' };
}

/** Performs one operation: the subexpression is replaced by its result and the rest is kept. */
export function applyStep(state: SolverState, path: Path, value: Value): SolverState {
  if (state.outcome !== 'running') return state;
  const entry: HistoryEntry = { before: state.current, path, value };
  if (isUndefined(value)) return { ...state, history: [...state.history, entry], outcome: 'undefined' };
  const next = normalize(replaceAt(state.current, path, num(value)));
  return { ...state, current: next, history: [...state.history, entry], outcome: next.kind === 'num' ? 'value' : 'running' };
}

export function undo(state: SolverState): SolverState {
  const last = state.history[state.history.length - 1];
  if (!last) return state;
  return { ...state, current: last.before, history: state.history.slice(0, -1), outcome: 'running' };
}

export const reset = (state: SolverState): SolverState => startSolver(state.initial);

/** The number the finished expression came to, or `UNDEFINED`, or `null` while it is still running. */
export function finalValue(state: SolverState): Value | null {
  if (state.outcome === 'undefined') return UNDEFINED;
  return state.current.kind === 'num' ? state.current.value : null;
}

// --- checking a typed result ----------------------------------------------------------------------

export type StepFeedback =
  | 'correct'
  | 'unreadable'
  | 'divisionByZero'
  | 'notUndefined'
  | 'sign'
  | 'wrongOperation'
  | 'arithmetic'
  // Powers and roots.
  | 'negativeRadicand'
  | 'notExact'
  | 'overflow'
  | 'multipliedInstead'
  | 'rootNotNegative'
  | 'halvedInstead';

/** The text a student types to say "this is undefined". */
export const UNDEFINED_ANSWER = 'undefined';

export function checkStepAnswer(node: Node, path: Path, answer: string): { feedback: StepFeedback; value: Value } {
  const expected = resultOf(node, path);
  if (isUndefined(expected)) {
    return answer.trim().toLowerCase() === UNDEFINED_ANSWER
      ? { feedback: 'correct', value: expected }
      : { feedback: expected.reason, value: expected };
  }
  if (answer.trim().toLowerCase() === UNDEFINED_ANSWER) return { feedback: 'notUndefined', value: expected };
  const typed = parseRational(answer);
  if (!typed) return { feedback: 'unreadable', value: expected };
  if (eq(typed, expected)) return { feedback: 'correct', value: expected };
  const operation = describeOperation(node, path);
  if (operation?.kind === 'sqrt') {
    // Only the principal (non-negative) root is a root; ±r is the answer to x² = a, which is a different question.
    if (eq(typed, neg(expected))) return { feedback: 'rootNotNegative', value: expected };
    if (eq(typed, mul(operation.operands[0], rat(1, 2)))) return { feedback: 'halvedInstead', value: expected };
    return { feedback: 'arithmetic', value: expected };
  }
  if (operation?.kind === 'pow') {
    const [base] = operation.operands;
    // 3^4 is not 3 × 4 — the most common slip.
    if (eq(typed, mul(base, rat(operation.exponent ?? 1)))) return { feedback: 'multipliedInstead', value: expected };
  }
  if (eq(typed, neg(expected))) return { feedback: 'sign', value: expected };
  const view = describeOperation(node, path);
  if (view && view.operands.length === 2) {
    const [a, b] = view.operands;
    const others = (['+', '-', '×', '÷'] as const).filter((op) => op !== view.op).map((op) => applyOp(op, a, b));
    if (others.some((other) => !isUndefined(other) && eq(other, typed))) return { feedback: 'wrongOperation', value: expected };
  }
  return { feedback: 'arithmetic', value: expected };
}

/** The answer to the whole expression, typed in "final answer only" mode. */
export function checkFinalAnswer(tree: Node, answer: string): boolean {
  const expected = evaluate(tree);
  if (isUndefined(expected)) return answer.trim().toLowerCase() === UNDEFINED_ANSWER;
  const typed = parseRational(answer);
  return typed !== null && eq(typed, expected);
}

// --- hints, traces -------------------------------------------------------------------------

/** First hint: where to look. Second: the operation itself. Always a legal choice. */
export function hintFor(state: SolverState, level: 1 | 2): { path: Path; operation: OperationView } | null {
  if (state.outcome !== 'running') return null;
  const [first] = readyPaths(state.current);
  if (!first) return null;
  const operation = describeOperation(state.current, first);
  if (!operation) return null;
  return level === 1 ? { path: first, operation: { ...operation, operands: [] } } : { path: first, operation };
}

export interface TraceStep {
  before: Node;
  path: Path;
  value: Value;
}

/** A complete worked solution, always taking the leftmost ready operation. */
export function trace(tree: Node): { steps: TraceStep[]; end: Node; outcome: Outcome } {
  let state = startSolver(tree);
  while (state.outcome === 'running') {
    const [path] = readyPaths(state.current);
    if (!path) throw new Error('stuck expression');
    state = applyStep(state, path, resultOf(state.current, path));
  }
  return { steps: state.history, end: state.current, outcome: state.outcome };
}

/** Every distinct order in which a complete solution can be performed ends in the same value. */
export function allOutcomes(tree: Node, limit = 5000): Set<string> {
  const results = new Set<string>();
  let budget = limit;
  const visit = (state: SolverState): void => {
    if (budget <= 0) return;
    if (state.outcome !== 'running') {
      budget -= 1;
      const value = finalValue(state);
      results.add(value === null || isUndefined(value) ? 'undefined' : formatRational(value, 'fraction'));
      return;
    }
    for (const path of readyPaths(state.current)) visit(applyStep(state, path, resultOf(state.current, path)));
  };
  visit(startSolver(tree));
  return results;
}
