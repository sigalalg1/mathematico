import { DIVIDE, TIMES } from './common';
import { LESSON_WORD, letterValue, wordLetters, wordValue } from './gematria';
import { longDivision } from './division';
import type { G3Visual } from './types';

/** The short lessons: a few pictures, each with one sentence. They use the same visuals (and drawing code) as the practice. */

export interface G3LessonStep {
  /** Key under `grade3c.lesson.<lesson>.steps.<key>` holding `title` and `body`. */
  key: string;
  visual: G3Visual;
  /** The worked sentence under the picture; left to right; may be empty. */
  equation: string;
}

export type G3LessonId = 'dist' | 'div' | 'gem' | 'time';

const word = wordLetters(LESSON_WORD);

export const G3_LESSONS: Record<G3LessonId, G3LessonStep[]> = {
  dist: [
    { key: 'split', visual: { kind: 'area', a: 7, parts: [10, 4], inside: 'factors', blank: null, bigFirst: false }, equation: `7 ${TIMES} 14 = 7 ${TIMES} 10 + 7 ${TIMES} 4` },
    { key: 'products', visual: { kind: 'area', a: 7, parts: [10, 4], inside: 'products', blank: null, bigFirst: false }, equation: '70 + 28 = 98' },
    { key: 'other', visual: { kind: 'area', a: 6, parts: [5, 3], inside: 'factors', blank: null, bigFirst: false }, equation: `6 ${TIMES} 8 = 6 ${TIMES} 5 + 6 ${TIMES} 3 = 48` },
    { key: 'order', visual: { kind: 'area', a: 4, parts: [20, 6], inside: 'products', blank: null, bigFirst: true }, equation: `26 ${TIMES} 4 = 20 ${TIMES} 4 + 6 ${TIMES} 4 = 104` },
  ],
  div: [
    { key: 'bar', visual: { kind: 'bar', total: 84, parts: [80, 4] }, equation: `84 ${DIVIDE} 4 = 80 ${DIVIDE} 4 + 4 ${DIVIDE} 4` },
    { key: 'partial', visual: { kind: 'bar', total: 72, parts: [60, 12] }, equation: `72 ${DIVIDE} 3 = 20 + 4 = 24` },
    { key: 'long', visual: { kind: 'longdiv', divisor: 3, dividend: 72, steps: longDivision(72, 3), mode: 'solved' }, equation: '' },
    { key: 'check', visual: { kind: 'none' }, equation: `24 ${TIMES} 3 = 72` },
  ],
  gem: [
    { key: 'units', visual: { kind: 'letterTable', from: 0, to: 9 }, equation: '' },
    { key: 'tens', visual: { kind: 'letterTable', from: 9, to: 18 }, equation: '' },
    { key: 'hundreds', visual: { kind: 'letterTable', from: 18, to: 22 }, equation: '' },
    { key: 'word', visual: { kind: 'letters', text: LESSON_WORD }, equation: `${word.map(letterValue).join(' + ')} = ${wordValue(LESSON_WORD)}` },
  ],
  time: [
    { key: 'clock', visual: { kind: 'clock', hour: 3, minute: 25 }, equation: '3:25' },
    { key: 'elapsed', visual: { kind: 'clockPair', start: { hour: 2, minute: 10 }, end: { hour: 2, minute: 55 } }, equation: '10 → 55 = 45' },
    { key: 'convert', visual: { kind: 'none' }, equation: `2 ${TIMES} 60 + 15 = 135` },
  ],
};
