import type { G5Lesson } from '../../grade5/decimals/types';

/**
 * One short lesson per topic: a picture, a title and one sentence per step, drawn by the same code as the practice. Copy lives
 * under `grade6DecDiv.lessons.<lesson id>.steps.<step key>`. The numbers here are not used as fixed practice items.
 */

export const DIVIDE_LESSON: G5Lesson = {
  id: 'divide-decimals',
  steps: [
    { key: 'whole', visual: { kind: 'grid', whole: 1, shaded: 20, of: 100 }, equation: '1.2 ÷ 4 = 0.3' },
    { key: 'point', visual: { kind: 'none' }, equation: '4.5 ÷ 0.15 = 450 ÷ 15' },
    { key: 'fit', visual: { kind: 'bar', percent: 60 }, equation: '2.4 ÷ 0.6 = 4' },
  ],
};

export const TO_DECIMAL_LESSON: G5Lesson = {
  id: 'fraction-as-decimal',
  steps: [
    { key: 'divide', visual: { kind: 'grid', whole: 0, shaded: 75, of: 100 }, equation: '3/4 = 3 ÷ 4 = 0.75' },
    { key: 'mixed', visual: { kind: 'none' }, equation: '2 3/8 = 2.375' },
    { key: 'match', visual: { kind: 'none' }, equation: '0.35 = 7/20' },
  ],
};
