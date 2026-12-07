/**
 * A safe parser for what a student types as an algebraic expression.
 *
 * - Variables come from an explicit allowlist of single letters (`['x']`,
 *   `['a', 'b']`); any other letter is rejected with its name, never guessed.
 * - Implicit multiplication is read only where it is unambiguous: a number or
 *   a closing bracket or a variable directly before a variable or an opening
 *   bracket (`2x`, `3(x+1)`, `xy`, `(x+1)(x+2)`). A digit directly after a
 *   letter (`x2`) is refused, and so is implicit multiplication after a
 *   division sign (`6 ÷ 2x` could mean either of two things).
 * - Powers are whole numbers from 1 to MAX_ALG_EXPONENT: `x^2`, `x²`, `(x+1)^2`.
 * - Everything else (equations, functions, decimals with a comma, empty
 *   brackets, negative or fractional exponents) is reported with a reason the
 *   interface turns into a helpful message.
 *
 * The result is the same typed tree the rest of the Signed Numbers engine uses
 * (`Node` in ../exprTree), so it is evaluated exactly and printed by one code
 * path. No `eval`, no floating point.
 */
import { parseRational, rat, neg, type Rational } from '../rational';
import { bin, grp, neg1, normalize, num, pw, vr, type Node, type Op } from '../exprTree';

export const MAX_ALG_EXPONENT = 6;
const MAX_LENGTH = 80;
const MAX_DEPTH = 12;

export type AlgParseProblem =
  | 'empty'
  | 'syntax'
  | 'brackets'
  | 'number'
  | 'unknownVariable'
  | 'unsupported'
  | 'ambiguous'
  | 'exponent'
  | 'notExpression'
  | 'tooLong';

export type AlgParsed = { ok: true; node: Node } | { ok: false; problem: AlgParseProblem; detail?: string };

type Token =
  | { t: 'num'; value: Rational; text: string }
  | { t: 'var'; name: string }
  | { t: 'op'; op: Op }
  | { t: 'open'; square: boolean }
  | { t: 'close'; square: boolean }
  | { t: 'pow' };

const SUPERSCRIPTS: Record<string, string> = { '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6' };

type Tokenized = { tokens: Token[] } | { problem: AlgParseProblem; detail?: string };

function tokenize(input: string, allowed: readonly string[]): Tokenized {
  const text = input.replace(/[−‒–—־]/g, '-');
  const tokens: Token[] = [];
  let at = 0;
  while (at < text.length) {
    const ch = text[at];
    if (/\s/.test(ch)) {
      at += 1;
    } else if (/[0-9.]/.test(ch)) {
      let end = at;
      while (end < text.length && /[0-9.]/.test(text[end])) end += 1;
      const raw = text.slice(at, end);
      const value = parseRational(raw);
      if (!value) return { problem: 'number', detail: raw };
      tokens.push({ t: 'num', value, text: raw });
      at = end;
    } else if (/[a-zA-Z]/.test(ch)) {
      let end = at;
      while (end < text.length && /[a-zA-Z]/.test(text[end])) end += 1;
      const run = text.slice(at, end);
      for (const letter of run) {
        const name = allowed.includes(letter) ? letter : allowed.includes(letter.toLowerCase()) ? letter.toLowerCase() : null;
        if (!name) return run.length > 2 ? { problem: 'unsupported', detail: run } : { problem: 'unknownVariable', detail: letter };
        tokens.push({ t: 'var', name });
      }
      at = end;
    } else if (ch === '^') {
      tokens.push({ t: 'pow' });
      at += 1;
    } else if (SUPERSCRIPTS[ch]) {
      tokens.push({ t: 'pow' }, { t: 'num', value: rat(Number(SUPERSCRIPTS[ch])), text: SUPERSCRIPTS[ch] });
      at += 1;
    } else if (ch === '+') {
      tokens.push({ t: 'op', op: '+' });
      at += 1;
    } else if (ch === '-') {
      tokens.push({ t: 'op', op: '-' });
      at += 1;
    } else if (ch === '×' || ch === '*' || ch === '·') {
      tokens.push({ t: 'op', op: '×' });
      at += 1;
    } else if (ch === '÷' || ch === '/' || ch === ':') {
      tokens.push({ t: 'op', op: '÷' });
      at += 1;
    } else if (ch === '(' || ch === '[') {
      tokens.push({ t: 'open', square: ch === '[' });
      at += 1;
    } else if (ch === ')' || ch === ']') {
      tokens.push({ t: 'close', square: ch === ']' });
      at += 1;
    } else if (ch === '=' || ch === '<' || ch === '>' || ch === '≤' || ch === '≥' || ch === '≠') {
      return { problem: 'notExpression' };
    } else {
      return { problem: 'syntax', detail: ch };
    }
  }
  return { tokens };
}

/** Parses a typed algebraic expression over the allowed single-letter variables. */
export function parseAlgebra(input: string, variables: readonly string[]): AlgParsed {
  if (input.trim() === '') return { ok: false, problem: 'empty' };
  if (input.length > MAX_LENGTH) return { ok: false, problem: 'tooLong' };
  const lexed = tokenize(input, variables);
  if ('problem' in lexed) return { ok: false, ...lexed };
  const { tokens } = lexed;

  let at = 0;
  let depth = 0;
  const state: { failure: { problem: AlgParseProblem; detail?: string } | null } = { failure: null };
  const fail = (problem: AlgParseProblem, detail?: string): null => {
    state.failure ??= { problem, detail };
    return null;
  };

  const atom = (): Node | null => {
    const token = tokens[at];
    if (!token) return fail('syntax');
    if (token.t === 'num') {
      at += 1;
      return num(token.value, token.text.includes('.') ? 'decimal' : undefined);
    }
    if (token.t === 'var') {
      at += 1;
      return vr(token.name);
    }
    if (token.t === 'open') {
      depth += 1;
      if (depth > MAX_DEPTH) return fail('syntax');
      at += 1;
      const inner = sum();
      if (!inner) return null;
      const close = tokens[at];
      if (!close || close.t !== 'close' || close.square !== token.square) return fail('brackets');
      at += 1;
      depth -= 1;
      return grp(inner, token.square ? 'square' : 'round');
    }
    return fail(token.t === 'close' ? 'brackets' : 'syntax');
  };

  const powered = (): Node | null => {
    const base = atom();
    if (!base) return null;
    if (tokens[at]?.t !== 'pow') return base;
    at += 1;
    const exponent = tokens[at];
    if (exponent?.t === 'op' || exponent?.t === 'open' || exponent?.t === 'var') return fail('exponent');
    if (exponent?.t !== 'num' || !/^\d+$/.test(exponent.text)) return fail('exponent');
    const value = Number(exponent.text);
    if (value < 1 || value > MAX_ALG_EXPONENT) return fail('exponent');
    at += 1;
    if (tokens[at]?.t === 'pow') return fail('syntax');
    return pw(base, value);
  };

  /** A factor with an optional leading minus: `-3` is one number, `-x` and `-(…)` are the opposite. */
  const unary = (): Node | null => {
    const token = tokens[at];
    if (token?.t === 'op' && (token.op === '-' || token.op === '+')) {
      at += 1;
      const next = tokens[at];
      if (token.op === '+') return unary();
      if (next?.t === 'num' && tokens[at + 1]?.t !== 'pow') {
        at += 1;
        return num(neg(next.value), next.text.includes('.') ? 'decimal' : undefined);
      }
      const inner = unary();
      return inner ? neg1(inner) : null;
    }
    return powered();
  };

  const startsFactor = (token: Token | undefined): boolean => token?.t === 'var' || token?.t === 'open';

  const product = (): Node | null => {
    let left = unary();
    let afterDivision = false;
    while (left) {
      const token = tokens[at];
      if (token?.t === 'op' && (token.op === '×' || token.op === '÷')) {
        at += 1;
        const right = unary();
        if (!right) return null;
        left = bin(token.op, left, right);
        afterDivision = token.op === '÷';
      } else if (startsFactor(token)) {
        if (afterDivision) return fail('ambiguous', 'division');
        const right = powered();
        if (!right) return null;
        left = bin('×', left, right);
      } else if (token?.t === 'num') {
        return fail(left.kind === 'num' ? 'syntax' : 'ambiguous', 'digit');
      } else break;
    }
    return left;
  };

  function sum(): Node | null {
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
  }

  const node = sum();
  if (!node) return { ok: false, problem: state.failure?.problem ?? 'syntax', detail: state.failure?.detail };
  if (at !== tokens.length) return { ok: false, problem: tokens[at].t === 'close' ? 'brackets' : 'syntax' };
  return { ok: true, node: normalize(node) };
}
