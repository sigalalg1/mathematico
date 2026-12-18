import type { G5Lesson } from '../../grade5/fractions/types';

/**
 * One short lesson per topic: a picture, a title and one sentence per step, drawn by the same code as the practice.
 * Copy lives under `grade6Foq.lessons.<lesson id>.steps.<step key>`. The numbers here are not used as fixed practice items.
 */

export const OF_QUANTITY_LESSON: G5Lesson = {
  id: 'part-of-quantity',
  steps: [
    { key: 'oneStrip', visual: { kind: 'bar', parts: 5, shaded: 1, split: 1 }, equation: '35 ÷ 5 = 7' },
    { key: 'manyStrips', visual: { kind: 'bar', parts: 5, shaded: 3, split: 1 }, equation: '7 × 3 = 21' },
    { key: 'oneLine', visual: { kind: 'none' }, equation: '3/5 × 35 = 21' },
  ],
};

export const FIND_WHOLE_LESSON: G5Lesson = {
  id: 'find-the-whole',
  steps: [
    { key: 'known', visual: { kind: 'bar', parts: 4, shaded: 3, split: 1 }, equation: '3/4 × ? = 27' },
    { key: 'onePart', visual: { kind: 'bar', parts: 4, shaded: 1, split: 1 }, equation: '27 ÷ 3 = 9' },
    { key: 'whole', visual: { kind: 'bar', parts: 4, shaded: 4, split: 1 }, equation: '9 × 4 = 36' },
  ],
};

export const WHAT_FRACTION_LESSON: G5Lesson = {
  id: 'what-part-is-it',
  steps: [
    { key: 'partOverWhole', visual: { kind: 'bar', parts: 10, shaded: 4, split: 1 }, equation: '4/10' },
    { key: 'simplest', visual: { kind: 'none' }, equation: '4/10 = 2/5' },
    { key: 'sameUnit', visual: { kind: 'none' }, equation: '250/1000 = 1/4' },
  ],
};
