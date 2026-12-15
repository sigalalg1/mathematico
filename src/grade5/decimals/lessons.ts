import type { G5Lesson } from './types';

/** Short lessons: a picture, a title and one sentence per step. Copy lives under `grade5Dec.lessons.<id>.steps.<key>`. */

export const TENTHS_LESSON: G5Lesson = {
  id: 'tenths-hundredths',
  steps: [
    { key: 'tenths', visual: { kind: 'grid', whole: 0, shaded: 3, of: 10 }, equation: '3/10 = 0.3' },
    { key: 'hundredths', visual: { kind: 'grid', whole: 0, shaded: 27, of: 100 }, equation: '27/100 = 0.27' },
    { key: 'mixed', visual: { kind: 'grid', whole: 1, shaded: 75, of: 100 }, equation: '1 75/100 = 1.75' },
    { key: 'table', visual: { kind: 'table', heads: ['10', '1', '1/10', '1/100', '1/1000'], digits: ['', '2', '4', '0', '7'] }, equation: '2.407' },
  ],
};

export const COMPARE_LESSON: G5Lesson = {
  id: 'on-the-line',
  steps: [
    { key: 'line', visual: { kind: 'line', lo: 0, hi: 1000, places: 1, markers: [{ value: 500, label: '0.5' }], showEnds: true, showMid: false }, equation: '0.5' },
    { key: 'zoom', visual: { kind: 'line', lo: 400, hi: 500, places: 2, markers: [{ value: 450, label: '0.45' }], showEnds: true, showMid: true }, equation: '0.4 < 0.45 < 0.5' },
    { key: 'compare', visual: { kind: 'line', lo: 0, hi: 1000, places: 1, markers: [{ value: 300, label: '0.3' }, { value: 300, label: '' }], showEnds: true, showMid: false }, equation: '0.3 = 0.30' },
  ],
};

export const ALIGN_LESSON: G5Lesson = {
  id: 'line-up-the-points',
  steps: [
    { key: 'align', visual: { kind: 'vertical', op: '+', top: '1.46', bottom: '0.39', result: null, resultShape: '1.85', marks: [] }, equation: '1.46 + 0.39' },
    { key: 'carry', visual: { kind: 'vertical', op: '+', top: '1.46', bottom: '0.39', result: null, resultShape: '1.85', marks: ['', '', '1', ''] }, equation: '6 + 9 = 15' },
    { key: 'done', visual: { kind: 'vertical', op: '+', top: '1.46', bottom: '0.39', result: '1.85', resultShape: '1.85', marks: ['', '', '1', ''] }, equation: '1.46 + 0.39 = 1.85' },
    { key: 'zeros', visual: { kind: 'vertical', op: '−', top: '30', bottom: '10.9', result: null, resultShape: '19.1', marks: [] }, equation: '30 − 10.9 = 19.1' },
  ],
};

export const ROUNDING_LESSON: G5Lesson = {
  id: 'nearest',
  steps: [
    { key: 'whole', visual: { kind: 'line', lo: 12000, hi: 13000, places: 1, markers: [{ value: 12800, label: '12.8' }], showEnds: true, showMid: true }, equation: '12.8 ≈ 13' },
    { key: 'tenth', visual: { kind: 'line', lo: 2800, hi: 2900, places: 2, markers: [{ value: 2870, label: '2.87' }], showEnds: true, showMid: true }, equation: '2.87 ≈ 2.9' },
    { key: 'half', visual: { kind: 'line', lo: 7000, hi: 8000, places: 1, markers: [{ value: 7500, label: '7.5' }], showEnds: true, showMid: true }, equation: '7.5 ≈ 8' },
  ],
};

export const PERCENT_LESSON: G5Lesson = {
  id: 'part-of-100',
  steps: [
    { key: 'hundred', visual: { kind: 'grid', whole: 0, shaded: 25, of: 100 }, equation: '25% = 25/100 = 0.25' },
    { key: 'half', visual: { kind: 'bar', percent: 50 }, equation: '50% = 1/2' },
    { key: 'of', visual: { kind: 'grid', whole: 0, shaded: 25, of: 100 }, equation: '25% × 40 = 10' },
    { key: 'over', visual: { kind: 'grid', whole: 1, shaded: 50, of: 100 }, equation: '150% = 1.5' },
  ],
};
