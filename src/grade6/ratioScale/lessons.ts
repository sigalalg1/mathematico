import type { G5Lesson } from '../../grade5/decimals/types';

/**
 * One short lesson per topic: a picture, a title and one sentence per step, drawn by the same code as the practice. Copy lives
 * under `grade6RatioScale.lessons.<lesson id>.steps.<step key>`. The numbers here are not used as fixed practice items.
 */

export const RATIO_LESSON: G5Lesson = {
  id: 'what-is-a-ratio',
  steps: [
    { key: 'order', visual: { kind: 'none' }, equation: '4 : 7' },
    { key: 'equal', visual: { kind: 'none' }, equation: '3 : 5 = 6 : 10 = 9 : 15' },
    { key: 'simplest', visual: { kind: 'none' }, equation: '18 : 24 = 3 : 4' },
  ],
};

export const SPLIT_LESSON: G5Lesson = {
  id: 'split-by-a-ratio',
  steps: [
    { key: 'parts', visual: { kind: 'bar', percent: 60 }, equation: '3 : 2, 3 + 2 = 5' },
    { key: 'one', visual: { kind: 'none' }, equation: '150 ÷ 5 = 30' },
    { key: 'shares', visual: { kind: 'none' }, equation: '3 × 30 = 90, 2 × 30 = 60' },
  ],
};

export const SCALE_LESSON: G5Lesson = {
  id: 'reading-a-scale',
  steps: [
    { key: 'meaning', visual: { kind: 'none' }, equation: '1 : 500' },
    { key: 'convert', visual: { kind: 'none' }, equation: '6 × 500 = 3000 cm = 30 m' },
    { key: 'detail', visual: { kind: 'none' }, equation: '1 : 200 > 1 : 2000' },
  ],
};
