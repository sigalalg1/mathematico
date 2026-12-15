import type { G2Lesson, G2Visual } from './types';

/**
 * The short lessons: a picture, a title and one sentence per step. Pictures are built from the same visual model
 * (and therefore the same drawing code) as the practice, so a lesson shows exactly what the exercises ask about.
 * Copy lives under `grade2A.lessons.<lesson id>.steps.<step key>`.
 */

const vertical = (op: '+' | '−', top: number, bottom: number, filled: number, marks: boolean): G2Visual => ({ kind: 'vertical', op, top, bottom, marks, filled, blank: null, shift: 0 });

export const ADD_SUB_20_LESSON: G2Lesson = {
  id: 'make-ten',
  steps: [
    { key: 'makeTen', scene: { kind: 'numberLine', max: 20, marks: [8], hops: [{ from: 8, to: 10 }, { from: 10, to: 13 }] }, visual: { kind: 'none' }, equation: '8 + 5 = 13' },
    { key: 'missing', scene: { kind: 'numberLine', max: 20, marks: [7, 15], hops: [{ from: 7, to: 15 }] }, visual: { kind: 'none' }, equation: '7 + 8 = 15' },
    { key: 'doubles', visual: { kind: 'rows', a: 6, b: 6 }, equation: '6 + 6 = 12' },
    { key: 'near', visual: { kind: 'rows', a: 6, b: 7 }, equation: '6 + 7 = 13' },
  ],
};

export const TENS_ONES_LESSON: G2Lesson = {
  id: 'tens-ones',
  steps: [
    { key: 'tensOnes', visual: { kind: 'blocks', hundreds: 0, tens: 4, ones: 7 }, equation: '47 = 40 + 7' },
    { key: 'sequence', visual: { kind: 'sequence', terms: [10, 20, 30, 40, 50] } },
    { key: 'compare', visual: { kind: 'blockPair', a: { hundreds: 0, tens: 4, ones: 7 }, b: { hundreds: 0, tens: 7, ones: 4 } }, equation: '47 < 74' },
  ],
};

export const EVEN_ODD_LESSON: G2Lesson = {
  id: 'even-odd',
  steps: [
    { key: 'even', visual: { kind: 'pairs', total: 8 }, equation: '8 = 4 + 4' },
    { key: 'odd', visual: { kind: 'pairs', total: 7 }, equation: '7 = 3 + 3 + 1' },
    { key: 'evenDigits', visual: { kind: 'sequence', terms: [0, 2, 4, 6, 8] }, equation: '24, 36, 50, 82' },
    { key: 'oddDigits', visual: { kind: 'sequence', terms: [1, 3, 5, 7, 9] }, equation: '13, 27, 45, 69' },
    { key: 'sums', visual: { kind: 'pairs', total: 7 }, equation: '3 + 4 = 7' },
  ],
};

export const PLAIN_LESSON: G2Lesson = {
  id: 'tens-and-ones-apart',
  steps: [
    { key: 'add', visual: { kind: 'blockSum', a: { hundreds: 0, tens: 2, ones: 3 }, b: { hundreds: 0, tens: 1, ones: 4 } }, equation: '23 + 14 = 37' },
    { key: 'sub', visual: { kind: 'blocks', hundreds: 0, tens: 3, ones: 8, crossedTens: 1, crossedOnes: 5 }, equation: '38 − 15 = 23' },
    { key: 'column', visual: vertical('+', 45, 32, 2, false), equation: '45 + 32 = 77' },
  ],
};

export const REGROUP_LESSON: G2Lesson = {
  id: 'regroup',
  steps: [
    { key: 'tenOnes', visual: { kind: 'blockSum', a: { hundreds: 0, tens: 2, ones: 7 }, b: { hundreds: 0, tens: 0, ones: 8 } }, equation: '27 + 8 = 35' },
    { key: 'carry', visual: vertical('+', 27, 8, 2, true), equation: '27 + 8 = 35' },
    { key: 'borrow', visual: vertical('−', 42, 17, 2, true), equation: '42 − 17 = 25' },
    { key: 'check', visual: vertical('+', 56, 38, 2, true), equation: '56 + 38 = 94' },
  ],
};

export const HUNDREDS_LESSON: G2Lesson = {
  id: 'hundreds',
  steps: [
    { key: 'hundred', visual: { kind: 'blocks', hundreds: 1, tens: 3, ones: 5 }, equation: '135 = 100 + 30 + 5' },
    { key: 'tenTens', visual: { kind: 'blocks', hundreds: 0, tens: 10, ones: 0 } },
    { key: 'threeDigits', visual: { kind: 'blocks', hundreds: 3, tens: 4, ones: 6 }, equation: '346 = 300 + 40 + 6' },
    { key: 'thousand', visual: { kind: 'sequence', terms: [600, 700, 800, 900, 1000] } },
  ],
};

export const VERTICAL_LESSON: G2Lesson = {
  id: 'columns',
  steps: [
    { key: 'align', visual: vertical('+', 45, 7, 0, false), equation: '45 + 7' },
    { key: 'ones', visual: vertical('+', 36, 28, 1, true), equation: '6 + 8 = 14' },
    { key: 'tens', visual: vertical('+', 36, 28, 2, true), equation: '36 + 28 = 64' },
    { key: 'sub', visual: vertical('−', 53, 27, 2, true), equation: '53 − 27 = 26' },
    { key: 'threeDigits', visual: vertical('+', 245, 178, 3, true), equation: '245 + 178 = 423' },
  ],
};
