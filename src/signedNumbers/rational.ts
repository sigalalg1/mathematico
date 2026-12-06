/**
 * Exact rational arithmetic for the Signed Numbers units.
 *
 * Decimals and fractions are validated here, never with floating point: 0.1 +
 * 0.2 and 3 × 0.1 must not decide whether a student is right. Every value is a
 * reduced fraction with a positive denominator, and zero is always 0/1 — there
 * is no negative zero to leak into an answer or a label.
 */

export interface Rational {
  /** Numerator; carries the sign. */
  n: number;
  /** Denominator; always a positive integer. */
  d: number;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    [x, y] = [y, x % y];
  }
  return x || 1;
}

/** Builds a reduced rational. Throws on a zero denominator or non-integers. */
export function rat(n: number, d = 1): Rational {
  if (!Number.isInteger(n) || !Number.isInteger(d)) throw new Error('rational parts must be integers');
  if (d === 0) throw new Error('zero denominator');
  const sign = d < 0 ? -1 : 1;
  const g = gcd(n, d);
  const num = (sign * n) / g;
  // `+ 0` turns -0 into 0.
  return { n: num + 0, d: Math.abs(d) / g };
}

export const ZERO: Rational = { n: 0, d: 1 };

export const add = (a: Rational, b: Rational): Rational => rat(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a: Rational, b: Rational): Rational => rat(a.n * b.d - b.n * a.d, a.d * b.d);
export const mul = (a: Rational, b: Rational): Rational => rat(a.n * b.n, a.d * b.d);
export const neg = (a: Rational): Rational => rat(-a.n, a.d);
export const abs = (a: Rational): Rational => rat(Math.abs(a.n), a.d);

/** Negative, zero or positive: the sign of `a - b` without ever subtracting floats. */
export function cmp(a: Rational, b: Rational): -1 | 0 | 1 {
  const left = a.n * b.d;
  const right = b.n * a.d;
  return left < right ? -1 : left > right ? 1 : 0;
}

export const eq = (a: Rational, b: Rational): boolean => cmp(a, b) === 0;
export const lt = (a: Rational, b: Rational): boolean => cmp(a, b) < 0;
export const gt = (a: Rational, b: Rational): boolean => cmp(a, b) > 0;
export const isZero = (a: Rational): boolean => a.n === 0;
export const sign = (a: Rational): -1 | 0 | 1 => (a.n < 0 ? -1 : a.n > 0 ? 1 : 0);
export const isInteger = (a: Rational): boolean => a.d === 1;

/** Distance between two points on a number line — never negative. */
export const distance = (a: Rational, b: Rational): Rational => abs(sub(a, b));

export const toNumber = (a: Rational): number => a.n / a.d;

/** Sorts ascending without mutating the input. */
export const sortAscending = (values: Rational[]): Rational[] => [...values].sort(cmp);

/** Removes duplicates (by value), keeping first occurrences. */
export function uniqueValues(values: Rational[]): Rational[] {
  const out: Rational[] = [];
  for (const value of values) if (!out.some((existing) => eq(existing, value))) out.push(value);
  return out;
}

/** True when two lists hold the same set of values, ignoring order and duplicates. */
export function sameSet(a: Rational[], b: Rational[]): boolean {
  const left = uniqueValues(a);
  const right = uniqueValues(b);
  return left.length === right.length && left.every((value) => right.some((other) => eq(value, other)));
}

// --- powers and roots (exact, bounded) ----------------------------------------------------------

/** Largest exponent the app will evaluate (natural exponents only). */
export const MAX_EXPONENT = 12;
/** Numerator and denominator of a power stay below this, so `cmp` (n × d) stays inside the safe-integer range. */
const SAFE_PART = 10_000_000;

/** `base ^ exp` exactly, or `null` when the exponent is not a natural number up to MAX_EXPONENT or the result would be too large. */
export function powRational(base: Rational, exp: number): Rational | null {
  if (!Number.isInteger(exp) || exp < 1 || exp > MAX_EXPONENT) return null;
  let n = 1;
  let d = 1;
  for (let step = 0; step < exp; step += 1) {
    n *= base.n;
    d *= base.d;
    if (Math.abs(n) > SAFE_PART || d > SAFE_PART) return null;
  }
  return rat(n, d);
}

/** The exact integer `k`-th root of a non-negative integer, or `null` when it is not a perfect `k`-th power. */
export function integerRoot(n: number, k: number): number | null {
  if (!Number.isInteger(n) || n < 0 || k < 1) return null;
  const guess = Math.round(Math.pow(n, 1 / k));
  for (const candidate of [guess - 1, guess, guess + 1]) {
    if (candidate >= 0 && candidate ** k === n) return candidate;
  }
  return null;
}

/** The exact `k`-th root of a non-negative rational (numerator and denominator are each tested), or `null`. */
export function rootExact(a: Rational, k: number): Rational | null {
  if (a.n < 0) return null;
  const top = integerRoot(a.n, k);
  const bottom = integerRoot(a.d, k);
  return top === null || bottom === null ? null : rat(top, bottom);
}

/** The principal (non-negative) square root when it is rational, else `null`. Negative numbers have none. */
export const sqrtExact = (a: Rational): Rational | null => rootExact(a, 2);
export const isPerfectSquare = (a: Rational): boolean => sqrtExact(a) !== null;

/** Largest denominator accepted from typed input; keeps `cmp` far inside safe-integer range. */
const MAX_DENOMINATOR = 10_000;
const MAX_MAGNITUDE = 1_000_000;

/**
 * Parses what a child can type: `-3`, `+3`, `−3` (typographic minus), `2.5`,
 * `-2,5` (decimal comma), `-5/2`, `-2 1/2` (mixed number). Returns `null` for
 * anything else — never `NaN`, never a guess.
 */
export function parseRational(input: string): Rational | null {
  const text = input
    .trim()
    .replace(/[−‒–—־]/g, '-')
    .replace(/\s+/g, ' ');
  if (text === '') return null;

  const signMatch = /^([+-]?)\s*(.*)$/.exec(text);
  if (!signMatch) return null;
  const negative = signMatch[1] === '-';
  const body = signMatch[2];

  const build = (value: Rational | null): Rational | null => {
    if (!value) return null;
    if (value.d > MAX_DENOMINATOR || Math.abs(value.n) > MAX_MAGNITUDE * value.d) return null;
    return negative ? neg(value) : value;
  };

  let match = /^(\d+)$/.exec(body);
  if (match) return build(rat(Number(match[1])));

  match = /^(\d+)[.,](\d{1,4})$/.exec(body) ?? /^(\d*)[.,](\d{1,4})$/.exec(body);
  if (match) {
    const decimals = match[2];
    return build(rat(Number(`${match[1] || '0'}${decimals}`), 10 ** decimals.length));
  }

  match = /^(\d+)\s*\/\s*(\d+)$/.exec(body);
  if (match) {
    const denominator = Number(match[2]);
    return denominator === 0 ? null : build(rat(Number(match[1]), denominator));
  }

  match = /^(\d+) (\d+)\s*\/\s*(\d+)$/.exec(body);
  if (match) {
    const denominator = Number(match[3]);
    if (denominator === 0) return null;
    return build(rat(Number(match[1]) * denominator + Number(match[2]), denominator));
  }

  return null;
}

/** Convenience for generators and tests: a trusted literal such as `'-2.5'` or `'3/4'`. */
export function r(literal: string): Rational {
  const value = parseRational(literal);
  if (!value) throw new Error(`not a rational literal: ${literal}`);
  return value;
}

export type NumberStyle = 'auto' | 'decimal' | 'fraction' | 'mixed';

/** True when a fraction has a terminating decimal expansion (denominator 2^a·5^b). */
export function hasTerminatingDecimal(a: Rational): boolean {
  let d = a.d;
  while (d % 2 === 0) d /= 2;
  while (d % 5 === 0) d /= 5;
  return d === 1;
}

/**
 * The canonical text for a value — the one stored in records and shown in
 * prompts. Uses an ASCII hyphen for the sign (matching the rest of the app),
 * `a/b` for fractions, and never prints `-0`.
 *
 * `auto` prints an integer as an integer, a terminating decimal as a decimal
 * and anything else as a fraction.
 */
export function formatRational(a: Rational, style: NumberStyle = 'auto'): string {
  if (a.n === 0) return '0';
  const sgn = a.n < 0 ? '-' : '';
  const magnitude = Math.abs(a.n);
  if (a.d === 1) return `${sgn}${magnitude}`;

  const asFraction = () => `${sgn}${magnitude}/${a.d}`;
  const asMixed = () => {
    const whole = Math.floor(magnitude / a.d);
    const rest = magnitude - whole * a.d;
    return whole === 0 ? asFraction() : `${sgn}${whole} ${rest}/${a.d}`;
  };
  const asDecimal = () => {
    if (!hasTerminatingDecimal(a)) return asFraction();
    // Scale to the smallest power of ten the denominator divides.
    let scale = 1;
    let digits = 0;
    while (scale % a.d !== 0) {
      scale *= 10;
      digits += 1;
    }
    const scaled = String((magnitude * scale) / a.d).padStart(digits + 1, '0');
    const whole = scaled.slice(0, scaled.length - digits);
    const fractional = scaled.slice(scaled.length - digits).replace(/0+$/, '');
    return `${sgn}${whole}${fractional ? `.${fractional}` : ''}`;
  };

  switch (style) {
    case 'fraction':
      return asFraction();
    case 'mixed':
      return asMixed();
    case 'decimal':
      return asDecimal();
    default:
      return hasTerminatingDecimal(a) ? asDecimal() : asFraction();
  }
}

/** A value used as a term in text, bracketed when negative: `(-4)`. */
export function formatTerm(a: Rational, style: NumberStyle = 'auto'): string {
  const text = formatRational(a, style);
  return a.n < 0 ? `(${text})` : text;
}

/** Absolute-value notation: `|-7|`. */
export function formatAbs(a: Rational, style: NumberStyle = 'auto'): string {
  return `|${formatRational(a, style)}|`;
}
