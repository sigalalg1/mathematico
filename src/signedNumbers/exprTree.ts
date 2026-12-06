/**
 * A small typed expression tree for the four operations, with exact rational
 * evaluation and an explicit UNDEFINED state.
 *
 * Why a tree and not a string: precedence, grouping, the fraction bar and the
 * difference between a negative number (`-3`), the opposite of a group
 * (`-(3+2)`) and a binary subtraction (`3-2`) are all *structure*. The tree is
 * the single source of truth: it is evaluated exactly (no floating point, no
 * `eval`), printed, rendered and walked step by step by the solver.
 *
 * Division by zero never throws and is never silently simplified: it makes the
 * node UNDEFINED, and UNDEFINED propagates — `0 × (1 ÷ 0)` is undefined, not 0.
 */
import { abs, add, eq, formatRational, isZero, mul, neg, parseRational, rat, sub, type NumberStyle, type Rational } from './rational';

export type Op = '+' | '-' | '×' | '÷';

export type Node =
  /** A number. May be negative: `-3` is one number, not an operation. */
  | { kind: 'num'; value: Rational; style?: NumberStyle }
  /** A named unknown (statements, open tasks). Never present in a solver tree. */
  | { kind: 'var'; name: string }
  /** The opposite of something that is not a plain number: `-(3+2)`, `-(-4)`. */
  | { kind: 'neg'; arg: Node }
  | { kind: 'abs'; arg: Node }
  | { kind: 'group'; arg: Node; bracket?: 'round' | 'square' }
  | { kind: 'bin'; op: Op; left: Node; right: Node }
  /** A fraction bar: numerator and denominator are each evaluated first, then divided. */
  | { kind: 'frac'; num: Node; den: Node };

export const UNDEFINED = { undefined: true } as const;
export type Undefined = typeof UNDEFINED;
export type Value = Rational | Undefined;

export const isUndefined = (value: Value): value is Undefined => 'undefined' in value;

// --- construction ---------------------------------------------------------------------------

export const num = (value: Rational | number, style?: NumberStyle): Node => ({
  kind: 'num',
  value: typeof value === 'number' ? rat(value) : value,
  ...(style ? { style } : {}),
});
export const vr = (name: string): Node => ({ kind: 'var', name });
export const neg1 = (arg: Node): Node => ({ kind: 'neg', arg });
export const absN = (arg: Node): Node => ({ kind: 'abs', arg });
export const grp = (arg: Node, bracket: 'round' | 'square' = 'round'): Node => ({ kind: 'group', arg, bracket });
export const bin = (op: Op, left: Node, right: Node): Node => ({ kind: 'bin', op, left, right });
export const fr = (numerator: Node, denominator: Node): Node => ({ kind: 'frac', num: numerator, den: denominator });

/** `a op b op c ...` evaluated left to right, exactly as a student reads it. */
export function chain(first: Node, rest: [Op, Node][]): Node {
  return rest.reduce((left, [op, right]) => bin(op, left, right), first);
}

// --- evaluation -----------------------------------------------------------------------------

export type Env = Record<string, Rational>;

function divide(a: Rational, b: Rational): Value {
  if (isZero(b)) return UNDEFINED;
  return rat(a.n * b.d * (b.n < 0 ? -1 : 1), a.d * Math.abs(b.n));
}

export function applyOp(op: Op, a: Rational, b: Rational): Value {
  switch (op) {
    case '+':
      return add(a, b);
    case '-':
      return sub(a, b);
    case '×':
      return mul(a, b);
    case '÷':
      return divide(a, b);
  }
}

export function evaluate(node: Node, env: Env = {}): Value {
  switch (node.kind) {
    case 'num':
      return node.value;
    case 'var': {
      const value = env[node.name];
      if (!value) throw new Error(`unbound variable ${node.name}`);
      return value;
    }
    case 'neg': {
      const inner = evaluate(node.arg, env);
      return isUndefined(inner) ? inner : neg(inner);
    }
    case 'abs': {
      const inner = evaluate(node.arg, env);
      return isUndefined(inner) ? inner : abs(inner);
    }
    case 'group':
      return evaluate(node.arg, env);
    case 'bin': {
      const left = evaluate(node.left, env);
      const right = evaluate(node.right, env);
      if (isUndefined(left) || isUndefined(right)) return UNDEFINED;
      return applyOp(node.op, left, right);
    }
    case 'frac': {
      const top = evaluate(node.num, env);
      const bottom = evaluate(node.den, env);
      if (isUndefined(top) || isUndefined(bottom)) return UNDEFINED;
      return divide(top, bottom);
    }
  }
}

export function valueEquals(a: Value, b: Value): boolean {
  if (isUndefined(a) || isUndefined(b)) return isUndefined(a) && isUndefined(b);
  return eq(a, b);
}

/** Text of a value: the number, or the word the caller supplies for "undefined". */
export function formatValue(value: Value, style: NumberStyle = 'auto', undefinedText = 'undefined'): string {
  return isUndefined(value) ? undefinedText : formatRational(value, style);
}

/** Every variable name used in a tree, in order of first appearance. */
export function variablesOf(node: Node): string[] {
  const out: string[] = [];
  const visit = (current: Node): void => {
    switch (current.kind) {
      case 'var':
        if (!out.includes(current.name)) out.push(current.name);
        return;
      case 'num':
        return;
      case 'neg':
      case 'abs':
      case 'group':
        visit(current.arg);
        return;
      case 'bin':
        visit(current.left);
        visit(current.right);
        return;
      case 'frac':
        visit(current.num);
        visit(current.den);
    }
  };
  visit(node);
  return out;
}

// --- structure helpers ----------------------------------------------------------------------

export type Path = number[];

export const pathKey = (path: Path): string => (path.length === 0 ? 'root' : path.join('.'));
export const parsePathKey = (key: string): Path | null => {
  if (key === 'root') return [];
  if (!/^\d+(\.\d+)*$/.test(key)) return null;
  return key.split('.').map(Number);
};

export function childrenOf(node: Node): Node[] {
  switch (node.kind) {
    case 'num':
    case 'var':
      return [];
    case 'neg':
    case 'abs':
    case 'group':
      return [node.arg];
    case 'bin':
      return [node.left, node.right];
    case 'frac':
      return [node.num, node.den];
  }
}

function withChildren(node: Node, children: Node[]): Node {
  switch (node.kind) {
    case 'num':
    case 'var':
      return node;
    case 'neg':
    case 'abs':
    case 'group':
      return { ...node, arg: children[0] };
    case 'bin':
      return { ...node, left: children[0], right: children[1] };
    case 'frac':
      return { ...node, num: children[0], den: children[1] };
  }
}

export function getAt(node: Node, path: Path): Node | null {
  let current: Node = node;
  for (const index of path) {
    const next = childrenOf(current)[index];
    if (!next) return null;
    current = next;
  }
  return current;
}

export function replaceAt(node: Node, path: Path, replacement: Node): Node {
  if (path.length === 0) return replacement;
  const [head, ...rest] = path;
  const children = childrenOf(node);
  if (!children[head]) throw new Error('path leaves the tree');
  return withChildren(node, children.map((child, index) => (index === head ? replaceAt(child, rest, replacement) : child)));
}

/** All operation nodes (those a student can be asked to perform), outermost first. */
export function operationPaths(node: Node, path: Path = []): Path[] {
  const own: Path[] = node.kind === 'bin' || node.kind === 'neg' || node.kind === 'frac' || node.kind === 'abs' ? [path] : [];
  return [...own, ...childrenOf(node).flatMap((child, index) => operationPaths(child, [...path, index]))];
}

/** Counts operations (binary operators, fraction bars and opposite-of-group signs). */
export const operationCount = (node: Node): number => operationPaths(node).length;

/** Does the tree contain a node of this kind? */
export function contains(node: Node, kind: Node['kind']): boolean {
  return node.kind === kind || childrenOf(node).some((child) => contains(child, kind));
}

/**
 * Tidies a tree: a bracket around a lone number carries no meaning and is
 * dropped (`(5)` is `5`), except directly under a unary minus where `-(5)` is
 * still an operation the student has to perform. Negative numbers get their
 * brackets back at print time, from the context they sit in.
 */
export function normalize(node: Node, parent: Node | null = null): Node {
  const children = childrenOf(node).map((child) => normalize(child, node));
  const next = withChildren(node, children);
  if (next.kind === 'group' && next.arg.kind === 'num' && parent?.kind !== 'neg') return next.arg;
  if (next.kind === 'group' && next.arg.kind === 'group') return next.arg;
  return next;
}

// --- printing -------------------------------------------------------------------------------

/** Where a node sits relative to its parent: decides whether a negative number needs brackets. */
export type Position = 'root' | 'leftAddSub' | 'leftMulDiv' | 'right' | 'negArg' | 'inside';

export function childPosition(parent: Node, index: number): Position {
  switch (parent.kind) {
    case 'bin':
      return index === 1 ? 'right' : parent.op === '+' || parent.op === '-' ? 'leftAddSub' : 'leftMulDiv';
    case 'neg':
      return 'negArg';
    default:
      return 'inside';
  }
}

/** A negative number is bracketed next to an operator; a positive number under a minus is too. */
export function numberNeedsBrackets(value: Rational, style: NumberStyle | undefined, position: Position): boolean {
  if (position === 'negArg') return true;
  const mixed = style === 'mixed' && value.d !== 1;
  if (mixed && position !== 'root' && position !== 'inside') return true;
  if (value.n >= 0) return false;
  return position === 'right' || position === 'leftMulDiv';
}

export const MINUS = '−';
export const display = (text: string): string => text.replace(/-/g, MINUS);

export function numberText(node: Extract<Node, { kind: 'num' }>, position: Position): string {
  const text = formatRational(node.value, node.style ?? 'auto');
  return numberNeedsBrackets(node.value, node.style, position) ? `(${text})` : text;
}

/** Plain text, the form used in prompts, signatures and tests: `8 − (3 − 5) × 2`. */
export function toText(node: Node, position: Position = 'root'): string {
  switch (node.kind) {
    case 'num':
      return display(numberText(node, position));
    case 'var':
      return node.name;
    case 'neg':
      return `${MINUS}${toText(node.arg, 'negArg')}`;
    case 'abs':
      return `|${toText(node.arg, 'inside')}|`;
    case 'group': {
      const [open, close] = node.bracket === 'square' ? ['[', ']'] : ['(', ')'];
      return `${open}${toText(node.arg, 'inside')}${close}`;
    }
    case 'bin':
      return `${toText(node.left, childPosition(node, 0))} ${node.op === '-' ? MINUS : node.op} ${toText(node.right, childPosition(node, 1))}`;
    case 'frac': {
      const part = (child: Node): string => (child.kind === 'num' || child.kind === 'group' ? toText(child, 'inside') : `(${toText(child, 'inside')})`);
      return `${part(node.num)} ÷ ${part(node.den)}`;
    }
  }
}

// --- parsing --------------------------------------------------------------------------------

export type ExprParseProblem = 'empty' | 'syntax' | 'brackets' | 'number';

export type ParsedExpr = { ok: true; node: Node } | { ok: false; problem: ExprParseProblem };

type Token = { t: 'num'; value: Rational; text: string } | { t: 'op'; op: Op } | { t: 'open'; square: boolean } | { t: 'close'; square: boolean };

function tokenize(input: string): Token[] | null {
  const text = input.replace(/[−‒–—־]/g, '-');
  const tokens: Token[] = [];
  let at = 0;
  while (at < text.length) {
    const ch = text[at];
    if (/\s/.test(ch)) {
      at += 1;
    } else if (/[0-9.,]/.test(ch)) {
      let end = at;
      while (end < text.length && /[0-9.,]/.test(text[end])) end += 1;
      const raw = text.slice(at, end);
      const value = parseRational(raw);
      if (!value) return null;
      tokens.push({ t: 'num', value, text: raw });
      at = end;
    } else if (ch === '+') {
      tokens.push({ t: 'op', op: '+' });
      at += 1;
    } else if (ch === '-') {
      tokens.push({ t: 'op', op: '-' });
      at += 1;
    } else if (ch === '×' || ch === '*' || ch === '·' || ch === 'x' || ch === 'X') {
      tokens.push({ t: 'op', op: '×' });
      at += 1;
    } else if (ch === '÷' || ch === ':' || ch === '/') {
      tokens.push({ t: 'op', op: '÷' });
      at += 1;
    } else if (ch === '(' || ch === '[') {
      tokens.push({ t: 'open', square: ch === '[' });
      at += 1;
    } else if (ch === ')' || ch === ']') {
      tokens.push({ t: 'close', square: ch === ']' });
      at += 1;
    } else {
      return null;
    }
  }
  return tokens;
}

/**
 * Parses what a student types: decimal numbers, `+ - × ÷` (also `* x : /`),
 * round and square brackets, a unary minus. `-3` directly before a number is
 * that negative number; `-(…)` is the opposite of a group. Multiplication and
 * division bind tighter than addition and subtraction; equal precedence is
 * read left to right. Anything else is rejected, never guessed at.
 */
export function parseExpr(input: string): ParsedExpr {
  if (input.trim() === '') return { ok: false, problem: 'empty' };
  const tokens = tokenize(input);
  if (!tokens) return { ok: false, problem: 'syntax' };
  let at = 0;
  let failure: ExprParseProblem | null = null;
  const fail = (problem: ExprParseProblem): null => {
    failure ??= problem;
    return null;
  };

  const primary = (): Node | null => {
    const token = tokens[at];
    if (!token) return fail('syntax');
    if (token.t === 'num') {
      at += 1;
      return num(token.value, /[.,]/.test(token.text) ? 'decimal' : undefined);
    }
    if (token.t === 'op' && (token.op === '-' || token.op === '+')) {
      at += 1;
      const next = tokens[at];
      if (token.op === '+') return primary();
      if (next?.t === 'num') {
        at += 1;
        return num(neg(next.value), /[.,]/.test(next.text) ? 'decimal' : undefined);
      }
      const inner = primary();
      return inner ? neg1(inner) : null;
    }
    if (token.t === 'open') {
      at += 1;
      const inner = sum();
      const close = tokens[at];
      if (!inner) return null;
      if (!close || close.t !== 'close' || close.square !== token.square) return fail('brackets');
      at += 1;
      return grp(inner, token.square ? 'square' : 'round');
    }
    return fail(token.t === 'close' ? 'brackets' : 'syntax');
  };

  const product = (): Node | null => {
    let left = primary();
    while (left) {
      const token = tokens[at];
      if (token?.t === 'op' && (token.op === '×' || token.op === '÷')) {
        at += 1;
        const right = primary();
        if (!right) return null;
        left = bin(token.op, left, right);
      } else break;
    }
    return left;
  };

  const sum = (): Node | null => {
    let left = product();
    while (left) {
      const token = tokens[at];
      if (token?.t === 'op' && (token.op === '+' || token.op === '-')) {
        at += 1;
        const right = product();
        if (!right) return null;
        left = bin(token.op, left, right);
      } else break;
    }
    return left;
  };

  const node = sum();
  if (!node) return { ok: false, problem: failure ?? 'syntax' };
  if (at !== tokens.length) return { ok: false, problem: tokens[at].t === 'close' ? 'brackets' : 'syntax' };
  return { ok: true, node: normalize(node) };
}

/** The numeric literals of a tree, left to right (used to check "use exactly these numbers"). */
export function literalsOf(node: Node): Rational[] {
  if (node.kind === 'num') return [node.value];
  return childrenOf(node).flatMap(literalsOf);
}

/** Every operator used (binary ones only). */
export function operatorsOf(node: Node): Op[] {
  const own: Op[] = node.kind === 'bin' ? [node.op] : [];
  return [...own, ...childrenOf(node).flatMap(operatorsOf)];
}

/** Tree equality for tests and de-duplication. */
export function sameTree(a: Node, b: Node): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
