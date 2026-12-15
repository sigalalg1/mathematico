import { digitAt, hasZeroDigit, randomInt, type RandomSource } from './common';
import type { G3Difficulty, Scale } from './types';

/**
 * Number ranges of the two number topics. The level is mostly the range: basic is a number with no zero digit,
 * intermediate is any number below the top, hard adds numbers with zeros and the top number itself (1,000 / 10,000).
 */

export const PLACE_NAMES = ['ones', 'tens', 'hundreds', 'thousands'] as const;

export function placesOf(scale: Scale): number {
  return scale === 1000 ? 3 : 4;
}

export function rangeOf(scale: Scale, difficulty: G3Difficulty): { min: number; max: number } {
  return { min: scale === 1000 ? 100 : 1000, max: difficulty === 'hard' ? scale : scale - 1 };
}

export function fallbackNumber(scale: Scale): number {
  return scale === 1000 ? 345 : 3456;
}

/** A number of the level's range. `below` caps it under the top number; `zeros` forces zero digits (hard only). */
export function drawNumber(scale: Scale, difficulty: G3Difficulty, random: RandomSource, options: { below?: boolean; zeros?: boolean } = {}): number {
  const { min, max } = rangeOf(scale, difficulty);
  const top = options.below ? Math.min(max, scale - 1) : max;
  if (difficulty === 'hard' && !options.below && random() < 0.04) return scale; // now and then the top number itself
  const wantZero = difficulty === 'hard' && (options.zeros ?? random() < 0.45);
  for (let attempt = 0; attempt < 600; attempt += 1) {
    const n = randomInt(random, min, top);
    if (difficulty === 'basic' && hasZeroDigit(n)) continue;
    if (wantZero && !hasZeroDigit(n)) continue;
    return n;
  }
  return fallbackNumber(scale);
}

/** The digits of `n` split into place values, e.g. 3407 -> [3000, 400, 7] (zero parts left out). */
export function expandedParts(n: number): number[] {
  const parts: number[] = [];
  for (let place = String(n).length - 1; place >= 0; place -= 1) {
    const part = digitAt(n, place) * 10 ** place;
    if (part > 0) parts.push(part);
  }
  return parts;
}

/** Swaps one pair of different neighbouring digits (a classic slip); null when there is none. */
export function swapNeighbours(n: number, random: RandomSource): number | null {
  const digits = String(n).split('');
  const options: number[] = [];
  for (let i = 0; i < digits.length - 1; i += 1) {
    if (digits[i] === digits[i + 1]) continue;
    const copy = [...digits];
    [copy[i], copy[i + 1]] = [copy[i + 1], copy[i]];
    if (copy[0] !== '0') options.push(Number(copy.join('')));
  }
  return options.length ? options[randomInt(random, 0, options.length - 1)] : null;
}

export function signOf(a: number, b: number): '<' | '=' | '>' {
  return a < b ? '<' : a > b ? '>' : '=';
}

export function placeKey(place: number): string {
  return `i18n:grade3A.numbers.place.${PLACE_NAMES[place]}`;
}
