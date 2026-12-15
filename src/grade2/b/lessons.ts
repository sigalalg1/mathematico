import { DIVIDE, TIMES } from './common';
import type { G2Visual } from './types';

/**
 * The short lessons: a few pictures, each with one sentence. The pictures use
 * the same visual kinds (and drawing code) as the practice.
 */

export interface G2LessonStep {
  /** Key under `grade2b.lesson.<lesson>.steps.<key>` holding `title` and `body`. */
  key: string;
  visual: G2Visual;
  /** The worked sentence shown under the picture; left to right. */
  equation: string;
}

export type G2LessonId = 'mult' | 'div' | 'tables';

export const G2_LESSONS: Record<G2LessonId, G2LessonStep[]> = {
  mult: [
    { key: 'groups', visual: { kind: 'groups', groups: 3, size: 4 }, equation: '4 + 4 + 4 = 12' },
    { key: 'sentence', visual: { kind: 'groups', groups: 3, size: 4 }, equation: `3 ${TIMES} 4 = 12` },
    { key: 'array', visual: { kind: 'array', rows: 3, cols: 4 }, equation: `3 ${TIMES} 4 = 12` },
    { key: 'jumps', visual: { kind: 'jumps', size: 4, drawn: 3, total: 3, hideEnd: false }, equation: `3 ${TIMES} 4 = 12` },
  ],
  div: [
    { key: 'share', visual: { kind: 'share', total: 12, parts: 3, per: 4, mode: 'dealt' }, equation: `12 ${DIVIDE} 3 = 4` },
    { key: 'group', visual: { kind: 'share', total: 12, parts: 3, per: 4, mode: 'grouped' }, equation: `12 ${DIVIDE} 4 = 3` },
    { key: 'together', visual: { kind: 'array', rows: 3, cols: 4 }, equation: `3 ${TIMES} 4 = 12` },
    { key: 'family', visual: { kind: 'array', rows: 3, cols: 4 }, equation: `12 ${DIVIDE} 3 = 4` },
    { key: 'missing', visual: { kind: 'array', rows: 3, cols: 4 }, equation: `3 ${TIMES} ? = 12` },
  ],
  tables: [
    { key: 'twos', visual: { kind: 'sequence', terms: [2, 4, 6, 8, 10] }, equation: `5 ${TIMES} 2 = 10` },
    { key: 'fives', visual: { kind: 'sequence', terms: [5, 10, 15, 20, 25] }, equation: `5 ${TIMES} 5 = 25` },
    { key: 'tens', visual: { kind: 'sequence', terms: [10, 20, 30, 40, 50] }, equation: `5 ${TIMES} 10 = 50` },
    { key: 'fours', visual: { kind: 'sequence', terms: [4, 8, 12, 16, 20] }, equation: `5 ${TIMES} 4 = 20` },
    { key: 'zeroOne', visual: { kind: 'array', rows: 1, cols: 5 }, equation: `1 ${TIMES} 5 = 5` },
    { key: 'division', visual: { kind: 'array', rows: 4, cols: 5 }, equation: `20 ${DIVIDE} 5 = 4` },
  ],
};
