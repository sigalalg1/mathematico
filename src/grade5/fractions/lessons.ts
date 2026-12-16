import type { G5Lesson } from './types';

/**
 * The short lessons: a picture, a title and one sentence per step. Pictures use the same visual model (and the same
 * drawing code) as the practice. Copy lives under `grade5Fractions.lessons.<lesson id>.steps.<step key>`.
 */

export const EQUAL_LESSON: G5Lesson = {
  id: 'expand-and-reduce',
  steps: [
    { key: 'same', visual: { kind: 'bar', parts: 2, shaded: 1, split: 3 }, equation: '1/2 = 3/6' },
    { key: 'expand', visual: { kind: 'arrows', left: '2/5', right: '6/15', op: '×', factor: '3' }, equation: '2/5 = 6/15' },
    { key: 'reduce', visual: { kind: 'arrows', left: '6/15', right: '2/5', op: '÷', factor: '3' }, equation: '6/15 = 2/5' },
    { key: 'simplest', visual: { kind: 'arrows', left: '12/18', right: '2/3', op: '÷', factor: '6' }, equation: '12/18 = 2/3' },
  ],
};

export const COMMON_LESSON: G5Lesson = {
  id: 'common-denominator',
  steps: [
    { key: 'why', visual: { kind: 'barPair', a: { parts: 4, shaded: 3 }, b: { parts: 6, shaded: 5 } }, equation: '3/4 ? 5/6' },
    { key: 'multiple', visual: { kind: 'arrows', left: '3/4', right: '9/12', op: '×', factor: '3' }, equation: '3/4 = 9/12' },
    { key: 'compare', visual: { kind: 'none' }, equation: '9/12 < 10/12' },
  ],
};

export const ADD_LESSON: G5Lesson = {
  id: 'add-different-denominators',
  steps: [
    { key: 'jugs', visual: { kind: 'jugPair', a: { parts: 2, level: 1 }, b: { parts: 5, level: 2 } }, equation: '1/2 + 2/5 = ?' },
    { key: 'common', visual: { kind: 'arrows', left: '1/2', right: '5/10', op: '×', factor: '5' }, equation: '1/2 = 5/10' },
    { key: 'add', visual: { kind: 'none' }, equation: '5/10 + 4/10 = 9/10' },
    { key: 'mixed', visual: { kind: 'none' }, equation: '2_1/2 − 2/7 = 2_7/14 − 4/14 = 2_3/14' },
  ],
};

export const MIXED_LESSON: G5Lesson = {
  id: 'mixed-and-improper',
  steps: [
    { key: 'toMixed', visual: { kind: 'bar', parts: 4, shaded: 3, split: 1 }, equation: '11/4 = 2_3/4' },
    { key: 'toImproper', visual: { kind: 'none' }, equation: '2_3/4 = 11/4' },
    { key: 'between', visual: { kind: 'none' }, equation: '1 < 7/4 < 2' },
  ],
};

export const STORY_LESSON: G5Lesson = {
  id: 'solve-a-story',
  steps: [
    { key: 'read', visual: { kind: 'bar', parts: 3, shaded: 1, split: 4 }, equation: '1/3 = 4/12' },
    { key: 'add', visual: { kind: 'none' }, equation: '4/12 + 3/12 = 7/12' },
    { key: 'left', visual: { kind: 'none' }, equation: '1 − 7/12 = 5/12' },
  ],
};
