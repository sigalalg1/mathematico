/**
 * Pure fraction arithmetic for the Grade 5 fractions topics. Fractions are written as text everywhere inside the
 * engines (answers, options, expressions): `3/4` for a fraction and `2_3/4` for a mixed number (2 and 3/4). The view
 * turns that text into stacked fractions, so a child never sees a slash.
 */

export interface Frac {
  n: number;
  d: number;
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) [x, y] = [y, x % y];
  return x;
}

export function lcm(a: number, b: number): number {
  return (a / gcd(a, b)) * b;
}

export const frac = (n: number, d: number): Frac => ({ n, d });

export function reduce(f: Frac): Frac {
  const g = gcd(f.n, f.d) || 1;
  return { n: f.n / g, d: f.d / g };
}

export const isSimplest = (f: Frac): boolean => gcd(f.n, f.d) === 1;

export const sameValue = (a: Frac, b: Frac): boolean => a.n * b.d === b.n * a.d;

/** -1, 0 or 1 for a < b, a = b, a > b. */
export function compare(a: Frac, b: Frac): -1 | 0 | 1 {
  const diff = a.n * b.d - b.n * a.d;
  return diff === 0 ? 0 : diff > 0 ? 1 : -1;
}

export const addFrac = (a: Frac, b: Frac): Frac => {
  const d = lcm(a.d, b.d);
  return { n: (a.n * d) / a.d + (b.n * d) / b.d, d };
};

export const subFrac = (a: Frac, b: Frac): Frac => {
  const d = lcm(a.d, b.d);
  return { n: (a.n * d) / a.d - (b.n * d) / b.d, d };
};

export const timesWhole = (f: Frac, k: number): Frac => ({ n: f.n * k, d: f.d });

export const expand = (f: Frac, k: number): Frac => ({ n: f.n * k, d: f.d * k });

export const isImproper = (f: Frac): boolean => f.n >= f.d;

export interface Mixed {
  w: number;
  n: number;
  d: number;
}

/** 11/4 -> 2 and 3/4 (the fraction part is not reduced). */
export function toMixed(f: Frac): Mixed {
  return { w: Math.floor(f.n / f.d), n: f.n % f.d, d: f.d };
}

export const fromMixed = (m: Mixed): Frac => ({ n: m.w * m.d + m.n, d: m.d });

export const fmtFrac = (f: Frac): string => `${f.n}/${f.d}`;

/** `2_3/4`; a whole number with no fraction part is written without it. */
export const fmtMixed = (m: Mixed): string => (m.n === 0 ? String(m.w) : m.w === 0 ? `${m.n}/${m.d}` : `${m.w}_${m.n}/${m.d}`);

/** Text of a value as a mixed number when it is more than a whole, otherwise as a fraction. */
export const fmtValue = (f: Frac): string => (f.n >= f.d ? fmtMixed(toMixed(f)) : fmtFrac(f));

/**
 * Reads a typed answer: `n/d`, `w_n/d` (a whole number and a fraction) or a plain whole number. Digits may be
 * Arabic-Indic. Returns the fraction it stands for, not reduced, or null when the text is not a fraction.
 */
export function parseAnswer(raw: string): Frac | null {
  const text = raw
    .trim()
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0));
  const match = /^(?:(\d{1,3})_)?(\d{1,4})\/(\d{1,4})$/.exec(text);
  if (match) {
    const d = Number(match[3]);
    if (d === 0) return null;
    return { n: Number(match[1] ?? 0) * d + Number(match[2]), d };
  }
  if (/^\d{1,4}$/.test(text)) return { n: Number(text), d: 1 };
  return null;
}

/** Splits `2_3/4` or `3/4` into its parts for display; null for text that is not a fraction. */
export function splitToken(token: string): { whole: number | null; n: number; d: number } | null {
  const match = /^(?:(\d+)_)?(\d+)\/(\d+)$/.exec(token);
  if (!match) return null;
  return { whole: match[1] === undefined ? null : Number(match[1]), n: Number(match[2]), d: Number(match[3]) };
}
