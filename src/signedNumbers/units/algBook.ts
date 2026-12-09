/**
 * Notation of the Hebrew Grade 7 textbook for the expressions of the compound
 * substitution and constraint tasks (ch. 17-18): multiplication written with a
 * raised dot where a sign is needed, division written with `:`. The older
 * algebra families print `×` and `÷`; the typed-answer parser accepts all of
 * `·`, `×`, `*`, `:`, `÷`, `/`, so a student may use either.
 */
import { formatRational, rat, type Rational } from '../rational';
import { algText } from '../algebra/algPrint';
import { T } from './algKit';

/** A printed algebra string with the book's signs. */
export const bookify = (text: string): string => text.replace(/ ÷ /g, ' : ').replace(/ × /g, ' · ');

/** Trusted expression text as the book would print it (`2(a + b)`, `(a + b) : 12`). */
export const book = (text: string, vars: readonly string[]): string => bookify(algText(T(text, vars)));

/** A number as printed in maths: a real minus sign, fractions as `a/b`. */
export const fmt = (value: Rational | number): string => formatRational(typeof value === 'number' ? rat(value) : value, 'fraction').replace(/-/g, '−');

/** A value as a bracketed term: negatives get brackets (`(−3)`). */
export const par = (value: Rational | number): string => {
  const r = typeof value === 'number' ? rat(value) : value;
  return r.n < 0 ? `(${fmt(r)})` : fmt(r);
};
