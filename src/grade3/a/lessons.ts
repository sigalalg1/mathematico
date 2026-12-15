import type { G3Lesson, G3Visual } from './types';

/**
 * The short lessons: a picture, a title and one sentence per step. Pictures use the same visual model (and the same
 * drawing code) as the practice. Copy lives under `grade3A.lessons.<lesson id>.steps.<step key>`.
 */

const vertical = (op: '+' | '−', top: number, bottom: number, filled: number, marks = true): G3Visual => ({ kind: 'vertical', op, top, bottom, marks, filled, blank: null, shift: 0 });
const line = (lo: number, hi: number, marker: number | null, label: 'none' | 'value' | 'question' = 'value'): G3Visual => ({ kind: 'numberLine', lo, hi, marker, label, ends: true });

export const PLACE_1000_LESSON: G3Lesson = {
  id: 'hundreds-tens-ones',
  steps: [
    { key: 'threeDigits', visual: { kind: 'blocks', hundreds: 3, tens: 4, ones: 6 }, equation: '346 = 300 + 40 + 6' },
    { key: 'zero', visual: { kind: 'blocks', hundreds: 3, tens: 0, ones: 5 }, equation: '305 = 300 + 5' },
    { key: 'compare', visual: { kind: 'blockPair', a: { hundreds: 3, tens: 4, ones: 6 }, b: { hundreds: 3, tens: 6, ones: 4 } }, equation: '346 < 364' },
    { key: 'sequence', visual: { kind: 'sequence', terms: [298, 299, 300, 301, 302] } },
  ],
};

export const ROUND_1000_LESSON: G3Lesson = {
  id: 'rounding',
  steps: [
    { key: 'near', visual: line(340, 350, 347), equation: '347 ≈ 350' },
    { key: 'half', visual: line(340, 350, 345), equation: '345 ≈ 350' },
    { key: 'hundreds', visual: line(300, 400, 362), equation: '362 ≈ 400' },
  ],
};

export const REGROUP_1000_LESSON: G3Lesson = {
  id: 'three-digits',
  steps: [
    { key: 'ones', visual: vertical('+', 247, 186, 1), equation: '7 + 6 = 13' },
    { key: 'tens', visual: vertical('+', 247, 186, 2), equation: '1 + 4 + 8 = 13' },
    { key: 'hundreds', visual: vertical('+', 247, 186, 3), equation: '247 + 186 = 433' },
    { key: 'sub', visual: vertical('−', 452, 237, 3), equation: '452 − 237 = 215' },
  ],
};

export const ZERO_BORROW_LESSON: G3Lesson = {
  id: 'borrow-zero',
  steps: [
    { key: 'problem', visual: vertical('−', 503, 178, 0), equation: '503 − 178' },
    { key: 'ones', visual: vertical('−', 503, 178, 1), equation: '13 − 8 = 5' },
    { key: 'tens', visual: vertical('−', 503, 178, 2), equation: '9 − 7 = 2' },
    { key: 'hundreds', visual: vertical('−', 503, 178, 3), equation: '503 − 178 = 325' },
  ],
};

export const THOUSANDS_LESSON: G3Lesson = {
  id: 'thousands',
  steps: [
    { key: 'thousand', visual: { kind: 'placeChart', value: 3407, columns: 4, blank: null }, equation: '3,407 = 3,000 + 400 + 7' },
    { key: 'ten', visual: { kind: 'sequence', terms: [9997, 9998, 9999, 10000] }, equation: '9,999 + 1 = 10,000' },
    { key: 'compare', visual: { kind: 'placeChart', value: 4730, columns: 4, blank: null }, equation: '4,730 > 4,370' },
  ],
};

export const LINE_10000_LESSON: G3Lesson = {
  id: 'line-and-rounding',
  steps: [
    { key: 'line', visual: line(0, 10000, 6000, 'question') },
    { key: 'zoom', visual: line(4000, 5000, 4300, 'question') },
    { key: 'round', visual: line(4000, 5000, 4730), equation: '4,730 ≈ 5,000' },
  ],
};

export const VERTICAL_10000_LESSON: G3Lesson = {
  id: 'four-digits',
  steps: [
    { key: 'align', visual: vertical('+', 3758, 2947, 0), equation: '3,758 + 2,947' },
    { key: 'carry', visual: vertical('+', 3758, 2947, 2), equation: '8 + 7 = 15, 1 + 5 + 4 = 10' },
    { key: 'done', visual: vertical('+', 3758, 2947, 4), equation: '3,758 + 2,947 = 6,705' },
    { key: 'sub', visual: vertical('−', 6705, 2947, 4), equation: '6,705 − 2,947 = 3,758' },
  ],
};

export const SHIFT_LESSON: G3Lesson = {
  id: 'shift',
  steps: [
    { key: 'times10', visual: { kind: 'shift', from: 34, to: 340, dir: 'mul', factor: 10, hideTo: false }, equation: '34 × 10 = 340' },
    { key: 'times100', visual: { kind: 'shift', from: 34, to: 3400, dir: 'mul', factor: 100, hideTo: false }, equation: '34 × 100 = 3,400' },
    { key: 'divide', visual: { kind: 'shift', from: 3400, to: 34, dir: 'div', factor: 100, hideTo: false }, equation: '3,400 ÷ 100 = 34' },
    { key: 'whole', visual: { kind: 'shift', from: 6, to: 60, dir: 'mul', factor: 10, hideTo: false }, equation: '3 × 20 = 60' },
  ],
};

export const RELATIONS_LESSON: G3Lesson = {
  id: 'relations',
  steps: [
    { key: 'oneMore', visual: { kind: 'none' }, equation: '38 + 27 = 65  →  38 + 28 = 66' },
    { key: 'inverse', visual: { kind: 'none' }, equation: '38 + 27 = 65  →  65 − 27 = 38' },
    { key: 'times', visual: { kind: 'none' }, equation: '6 × 7 = 42  →  6 × 8 = 48' },
  ],
};

export const STRATEGY_LESSON: G3Lesson = {
  id: 'round-numbers',
  steps: [
    { key: 'compensate', visual: line(390, 400, 398), equation: '398 + 47 = 400 + 47 − 2 = 445' },
    { key: 'complete', visual: line(600, 700, 640), equation: '640 + 60 = 700' },
    { key: 'estimate', visual: line(300, 400, 387), equation: '387 + 212 ≈ 400 + 200 = 600' },
  ],
};
