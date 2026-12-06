/**
 * Signed-term expressions for addition, subtraction and abbreviated notation.
 *
 * Two shapes of the same sum are kept apart on purpose:
 *
 *  - a **chain** (`(-7)-(-3)+(+5)`): every term has an *operation* sign
 *    (`+` or `-`, absent on the first term) and an *operand* sign inside its
 *    brackets. These are two different things, and the whole of chapter 9 is
 *    about telling them apart.
 *  - an **abbreviated** sequence (`-7+3+5`): one signed term after another,
 *    each term carrying the single sign that results from combining the two.
 *
 * Everything is exact `Rational` arithmetic, and there is no `eval`: typed
 * text is tokenised by `parseAbbreviated`, which tells a unary sign from a
 * binary operator and rejects anything it is not sure about.
 */
import { add, eq, formatRational, neg, parseRational, rat, sign, ZERO, type NumberStyle, type Rational } from './rational';

export type Sign = '+' | '-';

/** One term of a chain: an operation sign (absent on the first term) and a signed operand. */
export interface ChainTerm {
  op: Sign | null;
  /** The number inside the brackets, with its own sign. */
  operand: Rational;
}

/** The sign a term contributes once the operation and operand signs are combined. */
export function resultSign(op: Sign | null, operand: Rational): Sign {
  const operandNegative = operand.n < 0;
  const opNegative = op === '-';
  return operandNegative !== opNegative ? '-' : '+';
}

/** The value a chain term adds to the running total (`- (-3)` contributes `+3`). */
export function termValue(term: ChainTerm): Rational {
  return term.op === '-' ? neg(term.operand) : term.operand;
}

export function chainValue(terms: ChainTerm[]): Rational {
  return terms.reduce((total, term) => add(total, termValue(term)), ZERO);
}

/** The abbreviated terms of a chain, in the same order. */
export function abbreviate(terms: ChainTerm[]): Rational[] {
  return terms.map(termValue);
}

export const sumOf = (values: Rational[]): Rational => values.reduce((total, value) => add(total, value), ZERO);

/** Builds a chain from signed operands: the first has no operation, the rest use `ops`. */
export function makeChain(operands: Rational[], ops: Sign[]): ChainTerm[] {
  if (ops.length !== operands.length - 1) throw new Error('a chain of n operands needs n-1 operations');
  return operands.map((operand, index) => ({ op: index === 0 ? null : ops[index - 1], operand }));
}

// --- display ---------------------------------------------------------------------------

/** The signed operand written in brackets: `(-3)`, `(+5)`, `(-1/2)`. */
export function formatOperand(operand: Rational, style: NumberStyle = 'auto'): string {
  const text = formatRational(operand, style);
  return operand.n < 0 ? `(${text})` : `(+${text})`;
}

/** `(-7)-(-3)+(+5)`. A leading plus operand is written `(+7)`. */
export function formatChain(terms: ChainTerm[], style: NumberStyle = 'auto'): string {
  return terms.map((term) => `${term.op ?? ''}${formatOperand(term.operand, style)}`).join('');
}

/**
 * A mixed chain where only some terms are written in brackets, e.g. the
 * leading term bare: `-7-(-3)+5`. `bracketed[i]` says whether term i's
 * operand is wrapped.
 */
export function formatPartialChain(terms: ChainTerm[], bracketed: boolean[], style: NumberStyle = 'auto'): string {
  return terms
    .map((term, index) => {
      const text = bracketed[index] ? formatOperand(term.operand, style) : formatRational(term.operand, style);
      return `${term.op ?? ''}${text}`;
    })
    .join('');
}

/** `-7+3+5-2`: terms joined by their own signs; a leading plus is not written. */
export function formatAbbreviated(values: Rational[], style: NumberStyle = 'auto'): string {
  return values
    .map((value, index) => {
      const text = formatRational(value, style);
      if (index === 0) return text;
      return value.n < 0 ? text : `+${text}`;
    })
    .join('');
}

/** A single operation on two operands: `3-(-5)`, `-4+(-2)`. The right operand is always bracketed when negative. */
export function formatBinary(left: Rational, op: Sign, right: Rational, style: NumberStyle = 'auto'): string {
  const l = formatRational(left, style);
  const r = formatRational(right, style);
  return `${l}${op}${right.n < 0 ? `(${r})` : r}`;
}

// --- typed input ------------------------------------------------------------------------------

export type ParseProblem = 'empty' | 'brackets' | 'doubleSign' | 'syntax';

export type ParsedAbbreviation = { ok: true; terms: Rational[] } | { ok: false; problem: ParseProblem };

/**
 * Parses an abbreviated expression such as `-7+3+5-2` or `1/2-1 1/4+0.5`.
 *
 * A sign belongs to the number after it. Two signs in a row (`5+-3`, `5--3`)
 * are a mistake in abbreviated notation — that is exactly the thing the
 * student is learning to remove — so they are reported, not guessed at.
 * Brackets are rejected: an abbreviated expression has none.
 */
export function parseAbbreviated(input: string): ParsedAbbreviation {
  const text = input
    .trim()
    .replace(/[−‒–—־]/g, '-')
    .replace(/\s+/g, ' ');
  if (text === '') return { ok: false, problem: 'empty' };
  if (/[()[\]{}]/.test(text)) return { ok: false, problem: 'brackets' };
  if (!/^[0-9 .,/+-]+$/.test(text)) return { ok: false, problem: 'syntax' };

  const pieces = text.split(/(?=[+-])/).map((piece) => piece.trim());
  const terms: Rational[] = [];
  for (let index = 0; index < pieces.length; index += 1) {
    const piece = pieces[index];
    const body = piece.replace(/^[+-]\s*/, '');
    if (body === '') return { ok: false, problem: pieces.length === 1 ? 'empty' : 'doubleSign' };
    // A later piece always starts with its sign (the split keeps it there).
    if (index > 0 && !/^[+-]/.test(piece)) return { ok: false, problem: 'syntax' };
    const value = parseRational(piece);
    if (!value) return { ok: false, problem: 'syntax' };
    terms.push(value);
  }
  return { ok: true, terms };
}

/** Same terms, same order. */
export function sameSequence(a: Rational[], b: Rational[]): boolean {
  return a.length === b.length && a.every((value, index) => eq(value, b[index]));
}

/** Same terms in any order (each signed term moves with its own sign). */
export function samePermutation(a: Rational[], b: Rational[]): boolean {
  if (a.length !== b.length) return false;
  const rest = [...b];
  for (const value of a) {
    const at = rest.findIndex((candidate) => eq(candidate, value));
    if (at < 0) return false;
    rest.splice(at, 1);
  }
  return true;
}

/** The resulting signs of an abbreviated sequence, as a `+`/`-` string (zero counts as `+`). */
export const signsOf = (values: Rational[]): string => values.map((value) => (sign(value) < 0 ? '-' : '+')).join('');

/** Magnitudes helper for generators: a non-negative integer as a rational. */
export const mag = (n: number): Rational => rat(Math.abs(n));
