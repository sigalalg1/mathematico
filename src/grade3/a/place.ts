import { blocksOf } from '../../grade2/a/common';
import { builderFor, createG3Activity, digitAt, entryOr, numericQuestion, pick, randomInt, type G3Builder, type RandomSource } from './common';
import { drawNumber, expandedParts, placeKey, placesOf, rangeOf, swapNeighbours, fallbackNumber } from './numbers';
import type { G3Difficulty, G3Payload, Scale } from './types';

/**
 * C03 / C07 - place value. One engine for both scales: `scale` is 1,000 (hundreds, tens, ones) or 10,000 (adds the
 * thousands place). Kinds: read a picture, build a number from its places, the value of a digit, the digit in a
 * place, expanded form (whole and with a missing part), and how many tens / hundreds / thousands a number holds.
 */

export type PlaceKind = 'count' | 'compose' | 'valueOf' | 'digitIn' | 'expanded' | 'expandedMissing' | 'howMany';

export interface PlaceSpec {
  kind: PlaceKind;
  scale: Scale;
  n: number;
  /** valueOf / digitIn / expandedMissing: the place asked about (0 ones ... 3 thousands). */
  place: number;
  /** howMany: the unit counted (10, 100 or 1000). */
  unit: number;
  answer: number;
}

const KINDS: Record<G3Difficulty, PlaceKind[]> = {
  basic: ['count', 'compose', 'digitIn'],
  intermediate: ['count', 'compose', 'valueOf', 'expanded'],
  hard: ['valueOf', 'expandedMissing', 'expanded', 'howMany', 'compose'],
};

export function generatePlace(scale: Scale, difficulty: G3Difficulty, random: RandomSource): PlaceSpec {
  const kind = pick(random, KINDS[difficulty]);
  const places = placesOf(scale);
  for (let attempt = 0; attempt < 600; attempt += 1) {
    if (kind === 'howMany') {
      const unit = pick(random, scale === 1000 ? [10, 100] : [10, 100, 1000]);
      const { min } = rangeOf(scale, difficulty);
      const n = unit * randomInt(random, Math.ceil(min / unit), scale / unit);
      return { kind, scale, n, place: 0, unit, answer: n / unit };
    }
    const n = drawNumber(scale, difficulty, random, { below: true });
    if (kind === 'valueOf' || kind === 'digitIn') {
      const place = randomInt(random, 0, places - 1);
      const digit = digitAt(n, place);
      const occurrences = String(n).split('').filter((ch) => Number(ch) === digit).length;
      if (kind === 'valueOf' && (digit === 0 || occurrences !== 1)) continue;
      if (kind === 'digitIn' && place === 0 && random() < 0.5) continue;
      return { kind, scale, n, place, unit: 1, answer: kind === 'valueOf' ? digit * 10 ** place : digit };
    }
    if (kind === 'expandedMissing') {
      const place = randomInt(random, 1, places - 1);
      if (digitAt(n, place) === 0 || expandedParts(n).length < 3) continue;
      return { kind, scale, n, place, unit: 1, answer: digitAt(n, place) * 10 ** place };
    }
    if (kind === 'expanded' && expandedParts(n).length < 3) continue;
    return { kind, scale, n, place: 0, unit: 1, answer: n };
  }
  const n = fallbackNumber(scale);
  return { kind: 'compose', scale, n, place: 0, unit: 1, answer: n };
}

export function assertSoundPlace(spec: PlaceSpec, difficulty: G3Difficulty): void {
  const { min, max } = rangeOf(spec.scale, difficulty);
  if (spec.n < min || spec.n > max) throw new Error('place: number outside the level range');
  if (spec.kind === 'howMany') {
    if (spec.n % spec.unit !== 0 || spec.answer !== spec.n / spec.unit) throw new Error('place: wrong group count');
    return;
  }
  if (spec.n >= spec.scale) throw new Error('place: number must be below the top');
  if (difficulty === 'basic' && String(spec.n).includes('0')) throw new Error('place: basic has no zero digits');
  if (spec.kind === 'valueOf' && spec.answer !== digitAt(spec.n, spec.place) * 10 ** spec.place) throw new Error('place: wrong value');
  if (spec.kind === 'digitIn' && spec.answer !== digitAt(spec.n, spec.place)) throw new Error('place: wrong digit');
  if (spec.kind === 'expanded' && expandedParts(spec.n).reduce((sum, part) => sum + part, 0) !== spec.answer) throw new Error('place: expanded form does not add up');
  if (spec.kind === 'expandedMissing' && !expandedParts(spec.n).includes(spec.answer)) throw new Error('place: the missing part is not a part of the number');
}

/** The expanded-form text of the question: parts joined by +, the asked part (if any) replaced by "?". */
export function expandedText(spec: PlaceSpec): string {
  const parts = expandedParts(spec.n);
  if (spec.kind === 'expanded') return `${parts.join(' + ')} = ?`;
  const hidden = parts.map((part) => (part === spec.answer ? '?' : String(part)));
  return `${spec.n} = ${hidden.join(' + ')}`;
}

function wrongFor(spec: PlaceSpec, random: RandomSource): number[] {
  const { n, answer, place, unit } = spec;
  if (spec.kind === 'valueOf') {
    const digit = digitAt(n, place);
    return [digit, digit * 10 ** (place === 0 ? 1 : place - 1), digit * 10 ** (place + 1), answer * 10, answer / 10];
  }
  if (spec.kind === 'digitIn') return [digitAt(n, place + 1), digitAt(n, Math.max(0, place - 1)), digitAt(n, place) + 1, digitAt(n, place) - 1, 0];
  if (spec.kind === 'expandedMissing') return [digitAt(n, place), digitAt(n, place) * 10 ** (place + 1), answer * 10, answer / 10, answer + 10 ** place];
  if (spec.kind === 'howMany') return [answer * 10, Math.floor(answer / 10), n / (unit * 10), n / Math.max(1, unit / 10), answer + 1, answer - 1];
  const swapped = swapNeighbours(n, random);
  const candidates = [n + 10, n - 10, n + 100, n - 100, n + 10 ** (String(n).length - 1), n * 10, Math.floor(n / 10), n + 1, n - 1];
  return swapped === null ? candidates : [swapped, ...candidates];
}

export function placeBuilder(scale: Scale): G3Builder {
  const prefix = 'grade3A.numbers.prompt.place';
  return builderFor((difficulty, random, index) => {
    const spec = generatePlace(scale, difficulty, random);
    assertSoundPlace(spec, difficulty);
    const { n, kind } = spec;
    const places = placesOf(scale);
    const math = kind === 'expanded' || kind === 'expandedMissing' ? expandedText(spec) : undefined;
    const visual: G3Payload['visual'] =
      kind === 'count' ? (scale === 1000 ? { kind: 'blocks', ...blocksOf(n) } : { kind: 'placeChart', value: n, columns: 4, blank: null }) : { kind: 'none' };
    const unitWord = kind === 'howMany' ? `i18n:grade3A.numbers.unit.${spec.unit}` : '';
    const promptKey =
      kind === 'compose' ? `${prefix}.compose${places}` : kind === 'expandedMissing' ? `${prefix}.expandedMissing` : `${prefix}.${kind}`;
    const typed = (kind === 'compose' || kind === 'expanded' || kind === 'howMany') && entryOr(difficulty, 'hard') === 'entry';
    return numericQuestion({
      id: `g3p${scale}-${index}`,
      prompt: `${kind} ${n} ${spec.place} ${spec.unit}`,
      answer: spec.answer,
      wrong: wrongFor(spec, random),
      range: { min: 0, max: scale },
      random,
      payload: {
        promptKey,
        promptParams: { n, th: digitAt(n, 3), h: digitAt(n, 2), t: digitAt(n, 1), o: digitAt(n, 0), digit: digitAt(n, spec.place), place: placeKey(spec.place), ...(kind === 'howMany' ? { unit: unitWord } : {}) },
        math,
        visual,
        response: typed ? 'entry' : 'choice',
        explainKey: `grade3A.numbers.explain.${kind === 'valueOf' ? 'value' : kind === 'digitIn' ? 'digitIn' : kind === 'howMany' ? 'howMany' : kind === 'expandedMissing' ? 'expandedMissing' : 'places'}`,
        explainParams: kind === 'howMany' ? { unit: unitWord } : undefined,
      },
    });
  });
}

export const PLACE_SKILLS = { 1000: 'g3Place1000', 10000: 'g3Place10000' } as const;
export const placeActivities = ([1000, 10000] as const).map((scale) => createG3Activity(PLACE_SKILLS[scale], `grade3A.numbers${scale}.skills.${PLACE_SKILLS[scale]}`, placeBuilder(scale)));
