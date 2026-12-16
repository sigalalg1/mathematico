/**
 * Exact decimal arithmetic for the Grade 5 decimals module. Every decimal is an integer number of thousandths
 * ("units"), so 2.75 is 2750 and no floating point ever decides an answer. Display always goes through `fmtUnits`.
 */

export const UNITS = 1000;

/** 2750 with 2 places -> "2.75". The value must be representable with that many places. */
export function fmtUnits(units: number, places: number): string {
  if (!Number.isInteger(units)) throw new Error('fmtUnits: not an integer');
  if (places < 0 || places > 3) throw new Error('fmtUnits: places out of range');
  const step = 10 ** (3 - places);
  if (units % step !== 0) throw new Error(`fmtUnits: ${units} needs more than ${places} places`);
  const negative = units < 0;
  const abs = Math.abs(units);
  const whole = Math.floor(abs / UNITS);
  const fraction = String(abs % UNITS).padStart(3, '0').slice(0, places);
  return `${negative ? '−' : ''}${whole}${places > 0 ? `.${fraction}` : ''}`;
}

/** The fewest decimal places (0..3) that show the value exactly. */
export function placesOf(units: number): number {
  for (let places = 0; places < 3; places += 1) if (units % 10 ** (3 - places) === 0) return places;
  return 3;
}

/** Shows the value with its own minimal number of places (0.5, 2.75, 13). */
export function fmtExact(units: number): string {
  return fmtUnits(units, placesOf(units));
}

/**
 * Reads a typed decimal: a point or a comma, Arabic-Indic digits, an optional trailing % and spaces are accepted.
 * Returns thousandths, or null when the text is not a number of up to six whole digits and three decimal places.
 */
export function parseDecimal(raw: string): number | null {
  const normalized = raw
    .trim()
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٫,]/g, '.')
    .replace(/\s*%$/, '')
    .replace(/\s+/g, '');
  const match = /^(\d{0,6})(?:\.(\d{0,3}))?$/.exec(normalized);
  if (!match || (match[1] === '' && (match[2] ?? '') === '')) return null;
  const whole = match[1] === '' ? 0 : Number(match[1]);
  const fraction = Number((match[2] ?? '').padEnd(3, '0') || '0');
  return whole * UNITS + fraction;
}

/** Strict version for generator code: a plain decimal literal such as "0.075". */
export function unitsOf(text: string): number {
  const value = parseDecimal(text);
  if (value === null) throw new Error(`unitsOf: bad decimal ${text}`);
  return value;
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) [x, y] = [y, x % y];
  return x || 1;
}

/** "n/d" or "w n/d" (the form the stacked-fraction renderer understands). */
export function fractionText(numerator: number, denominator: number): string {
  const whole = Math.floor(numerator / denominator);
  const rest = numerator - whole * denominator;
  if (rest === 0) return String(whole);
  return whole > 0 ? `${whole} ${rest}/${denominator}` : `${rest}/${denominator}`;
}

/** A fraction in lowest terms, as text. */
export function reducedFractionText(numerator: number, denominator: number): string {
  const g = gcd(numerator, denominator);
  return fractionText(numerator / g, denominator / g);
}

/** The value of "n/d" or "w n/d" in thousandths when it is exact, otherwise null. */
export function fractionUnits(text: string): number | null {
  const match = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(text);
  if (!match) return null;
  const whole = match[1] ? Number(match[1]) : 0;
  const numerator = Number(match[2]);
  const denominator = Number(match[3]);
  const scaled = (numerator * UNITS) / denominator;
  return Number.isInteger(scaled) ? whole * UNITS + scaled : null;
}

/** Rounds to a multiple of `unit` thousandths; halves go up. */
export function roundUnits(units: number, unit: number): number {
  return Math.floor((units + unit / 2) / unit) * unit;
}
