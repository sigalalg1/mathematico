import type { G5Lesson } from '../../grade5/decimals/types';

/**
 * One short lesson per topic: a picture, a title and one sentence per step, drawn by the same code as the practice. Copy lives
 * under `grade6LineDensity.lessons.<lesson id>.steps.<step key>`. The numbers here are not used as fixed practice items.
 */

export const LINE_LESSON: G5Lesson = {
  id: 'read-the-line',
  steps: [
    { key: 'step', visual: { kind: 'line', lo: 1000, hi: 1500, places: 2, markers: [], showEnds: true, showMid: true }, equation: '(1.5 − 1) ÷ 10 = 0.05' },
    { key: 'read', visual: { kind: 'line', lo: 1000, hi: 1500, places: 2, markers: [{ value: 1200, label: '?' }], showEnds: true, showMid: true }, equation: '1 + 4 × 0.05 = 1.2' },
    { key: 'forms', visual: { kind: 'line', lo: 0, hi: 500, places: 2, markers: [{ value: 350, label: '?' }], showEnds: true, showMid: true }, equation: '0.35 = 7/20 = 35%' },
  ],
};

export const DENSITY_LESSON: G5Lesson = {
  id: 'always-another-number',
  steps: [
    { key: 'between', visual: { kind: 'line', lo: 2300, hi: 2400, places: 2, markers: [{ value: 2350, label: '?' }], showEnds: true, showMid: true }, equation: '2.3 < 2.35 < 2.4' },
    { key: 'zoom', visual: { kind: 'line', lo: 2300, hi: 2310, places: 3, markers: [{ value: 2305, label: '?' }], showEnds: true, showMid: true }, equation: '2.30 < 2.305 < 2.31' },
    { key: 'middle', visual: { kind: 'line', lo: 2000, hi: 3000, places: 1, markers: [{ value: 2500, label: '?' }], showEnds: true, showMid: true }, equation: '(2 + 3) ÷ 2 = 2.5' },
  ],
};
