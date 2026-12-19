import type { G5Lesson } from '../../grade5/fractions/types';

/**
 * One short lesson per topic: a picture, a title and one sentence per step, drawn by the same code as the practice. Copy lives
 * under `grade6FracMulDiv.lessons.<lesson id>.steps.<step key>`. The numbers here are not used as fixed practice items.
 */

export const PART_OF_PART_LESSON: G5Lesson = {
  id: 'part-of-a-part',
  steps: [
    { key: 'cut', visual: { kind: 'bar', parts: 3, shaded: 1, split: 4 }, equation: '1/4 × 1/3 = 1/12' },
    { key: 'rule', visual: { kind: 'none' }, equation: '2/3 × 3/5 = 6/15 = 2/5' },
    { key: 'smaller', visual: { kind: 'none' }, equation: '3/4 × 2/3 < 3/4' },
  ],
};

export const HOW_MANY_FIT_LESSON: G5Lesson = {
  id: 'how-many-fit',
  steps: [
    { key: 'fit', visual: { kind: 'jug', parts: 8, level: 6 }, equation: '3/4 ÷ 1/8 = 6' },
    { key: 'flip', visual: { kind: 'none' }, equation: '2/3 ÷ 4/5 = 2/3 × 5/4 = 5/6' },
    { key: 'check', visual: { kind: 'none' }, equation: '5/6 × 4/5 = 2/3' },
  ],
};
