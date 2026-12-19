import type { G5Lesson } from '../../grade5/fractions/types';

/**
 * One short lesson: a picture, a title and one sentence per step, drawn by the same code as the practice. Copy lives under
 * `grade6DivWhole.lessons.<lesson id>.steps.<step key>`. The numbers here are not used as fixed practice items.
 */

export const DIV_WHOLE_LESSON: G5Lesson = {
  id: 'fraction-divided-by-whole',
  steps: [
    { key: 'share', visual: { kind: 'jug', parts: 6, level: 4 }, equation: '4/6 ÷ 2 = 2/6' },
    { key: 'smaller', visual: { kind: 'jug', parts: 5, level: 3 }, equation: '3/5 ÷ 2 = 3/10' },
    { key: 'howMany', visual: { kind: 'none' }, equation: '3 ÷ 1/4 = 12' },
  ],
};
