import type { G5Lesson } from '../../grade5/decimals/types';

/**
 * One short lesson per topic: a picture, a title and one sentence per step, drawn by the same code as the practice. Copy lives
 * under `grade6Percent.lessons.<lesson id>.steps.<step key>`. The numbers here are not used as fixed practice items.
 */

export const OF_QUANTITY_LESSON: G5Lesson = {
  id: 'percent-of-quantity',
  steps: [
    { key: 'tenth', visual: { kind: 'bar', percent: 10 }, equation: '10% × 60 = 6' },
    { key: 'many', visual: { kind: 'bar', percent: 30 }, equation: '30% × 60 = 3 × 6 = 18' },
    { key: 'over', visual: { kind: 'grid', whole: 1, shaded: 20, of: 100 }, equation: '120% × 50 = 60' },
  ],
};

export const WHAT_PERCENT_LESSON: G5Lesson = {
  id: 'what-percent',
  steps: [
    { key: 'ratio', visual: { kind: 'grid', whole: 0, shaded: 35, of: 100 }, equation: '7/20 = 35/100 = 35%' },
    { key: 'scale', visual: { kind: 'none' }, equation: '9 : 25 = 36/100 = 36%' },
    { key: 'over', visual: { kind: 'grid', whole: 1, shaded: 25, of: 100 }, equation: '5/4 = 125%' },
  ],
};

export const PROBLEMS_LESSON: G5Lesson = {
  id: 'discount-and-increase',
  steps: [
    { key: 'discount', visual: { kind: 'bar', percent: 80 }, equation: '200 − 20% = 200 × 80% = 160' },
    { key: 'increase', visual: { kind: 'none' }, equation: '200 + 15% = 200 × 115% = 230' },
    { key: 'before', visual: { kind: 'bar', percent: 75 }, equation: '? × 75% = 90, ? = 120' },
  ],
};
