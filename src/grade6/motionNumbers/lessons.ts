import type { G5Lesson } from '../../grade5/decimals/types';

/**
 * One short lesson per topic: a picture, a title and one sentence per step, drawn by the same code as the practice. Copy lives
 * under `grade6MotionNumbers.lessons.<lesson id>.steps.<step key>`. The numbers here are not used as fixed practice items.
 */

export const MOTION_LESSON: G5Lesson = {
  id: 'speed-time-distance',
  steps: [
    { key: 'distance', visual: { kind: 'none' }, equation: '48 × 2.5 = 120' },
    { key: 'time', visual: { kind: 'none' }, equation: '90 ÷ 60 = 1.5' },
    { key: 'speed', visual: { kind: 'none' }, equation: '30 ÷ 0.5 = 60' },
  ],
};

export const MIXED_LESSON: G5Lesson = {
  id: 'numbers-together',
  steps: [
    { key: 'same', visual: { kind: 'line', lo: 0, hi: 1000, places: 1, markers: [{ value: 750, label: '?' }], showEnds: true, showMid: true }, equation: '3/4 = 0.75' },
    { key: 'order', visual: { kind: 'none' }, equation: '0.6 < 7/10 < 0.8' },
    { key: 'brackets', visual: { kind: 'none' }, equation: '2 + 3 × 4 = 14' },
  ],
};

export const MULTI_LESSON: G5Lesson = {
  id: 'first-question',
  steps: [
    { key: 'inner', visual: { kind: 'bar', percent: 40 }, equation: '120 × 2/5 = 48' },
    { key: 'next', visual: { kind: 'none' }, equation: '120 − 48 = 72' },
    { key: 'check', visual: { kind: 'none' }, equation: '48 + 72 = 120' },
  ],
};
