import type { G5Lesson } from '../../grade5/fractions/types';

/**
 * One short lesson per topic: a picture, a title and one sentence per step, drawn by the same code as the practice.
 * Copy lives under `grade6Fractions.lessons.<lesson id>.steps.<step key>`. The numbers here are not used as fixed
 * practice items.
 */

export const SHARE_LESSON: G5Lesson = {
  id: 'share-as-fraction',
  steps: [
    { key: 'share', visual: { kind: 'strips', wholes: 3, parts: 5 }, equation: '3 ÷ 5 = 3/5' },
    { key: 'more', visual: { kind: 'none' }, equation: '9 ÷ 4 = 9/4' },
    { key: 'mixed', visual: { kind: 'none' }, equation: '9/4 = 2_1/4' },
  ],
};

export const TIMES_WHOLE_LESSON: G5Lesson = {
  id: 'fraction-times-whole',
  steps: [
    { key: 'jumps', visual: { kind: 'bar', parts: 8, shaded: 3, split: 1 }, equation: '3 × 1/8 = 3/8' },
    { key: 'multiply', visual: { kind: 'none' }, equation: '2/5 × 4 = 8/5 = 1_3/5' },
    { key: 'cancel', visual: { kind: 'none' }, equation: '5/6 × 9 = 5/2 × 3 = 15/2 = 7_1/2' },
  ],
};
