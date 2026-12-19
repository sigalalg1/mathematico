import type { G5Lesson } from '../../grade5/decimals/types';

/**
 * One short lesson per topic: a picture, a title and one sentence per step, drawn by the same code as the practice. Copy lives
 * under `grade6DecimalOps.lessons.<lesson id>.steps.<step key>`. The numbers here are not used as fixed practice items.
 */

export const SHIFT_LESSON: G5Lesson = {
  id: 'move-the-point',
  steps: [
    { key: 'times', visual: { kind: 'table', heads: ['100', '10', '1', '1/10', '1/100'], digits: ['', '', '3', '7', '5'] }, equation: '3.75 × 10 = 37.5' },
    { key: 'divide', visual: { kind: 'table', heads: ['100', '10', '1', '1/10', '1/100'], digits: ['', '8', '4', '', ''] }, equation: '84 ÷ 100 = 0.84' },
    { key: 'units', visual: { kind: 'none' }, equation: '2.5 m = 250 cm' },
  ],
};

export const MULTIPLY_LESSON: G5Lesson = {
  id: 'multiply-decimals',
  steps: [
    { key: 'whole', visual: { kind: 'none' }, equation: '0.6 × 4 = 24 ÷ 10 = 2.4' },
    { key: 'places', visual: { kind: 'none' }, equation: '12 × 34 = 408' },
    { key: 'point', visual: { kind: 'none' }, equation: '1.2 × 3.4 = 4.08' },
  ],
};
