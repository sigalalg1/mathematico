import { DIVIDE, TIMES, MINUS } from './common';
import type { G3Visual } from './types';

/**
 * The short lessons: a picture or strip, a worked sentence and one line of
 * text per step. Pictures use the same drawing code as the practice.
 */

export interface G3LessonStep {
  /** Key under `grade3b.lesson.<lesson>.steps.<key>` holding `title` and `body`. */
  key: string;
  visual: G3Visual;
  /** The worked sentence under the picture; left to right. Pure arithmetic unless it contains `R` (remainder). */
  equation: string;
}

export type G3LessonId = 'tables' | 'divis' | 'order' | 'remainder';

export const G3_LESSONS: Record<G3LessonId, G3LessonStep[]> = {
  tables: [
    { key: 'table', visual: { kind: 'array', rows: 4, cols: 6 }, equation: `4 ${TIMES} 6 = 24` },
    { key: 'swap', visual: { kind: 'array', rows: 6, cols: 4 }, equation: `6 ${TIMES} 4 = 24` },
    { key: 'zeroOne', visual: { kind: 'array', rows: 1, cols: 7 }, equation: `1 ${TIMES} 7 = 7` },
    { key: 'division', visual: { kind: 'array', rows: 4, cols: 6 }, equation: `24 ${DIVIDE} 4 = 6` },
    { key: 'family', visual: { kind: 'array', rows: 4, cols: 6 }, equation: `24 ${DIVIDE} 6 = 4` },
    { key: 'missing', visual: { kind: 'array', rows: 4, cols: 6 }, equation: `4 ${TIMES} 6 = 24` },
  ],
  divis: [
    { key: 'two', visual: { kind: 'sequence', terms: [2, 4, 6, 8, 10] }, equation: `48 ${DIVIDE} 2 = 24` },
    { key: 'five', visual: { kind: 'sequence', terms: [5, 10, 15, 20, 25] }, equation: `35 ${DIVIDE} 5 = 7` },
    { key: 'ten', visual: { kind: 'sequence', terms: [10, 20, 30, 40, 50] }, equation: `50 ${DIVIDE} 10 = 5` },
    { key: 'last', visual: { kind: 'none' }, equation: `3,475` },
    { key: 'both', visual: { kind: 'none' }, equation: `60 ${DIVIDE} 10 = 6` },
  ],
  order: [
    { key: 'problem', visual: { kind: 'none' }, equation: `2 + 3 ${TIMES} 4` },
    { key: 'rank', visual: { kind: 'none' }, equation: `2 + 3 ${TIMES} 4 = 2 + 12 = 14` },
    { key: 'minus', visual: { kind: 'none' }, equation: `20 ${MINUS} 12 ${DIVIDE} 4 = 20 ${MINUS} 3 = 17` },
    { key: 'brackets', visual: { kind: 'none' }, equation: `(2 + 3) ${TIMES} 4 = 5 ${TIMES} 4 = 20` },
    { key: 'sameRank', visual: { kind: 'none' }, equation: `24 ${DIVIDE} 4 ${TIMES} 3 = 6 ${TIMES} 3 = 18` },
    { key: 'steps', visual: { kind: 'none' }, equation: `5 + 2 ${TIMES} (9 ${MINUS} 6) = 5 + 2 ${TIMES} 3 = 5 + 6 = 11` },
  ],
  remainder: [
    { key: 'groups', visual: { kind: 'remainder', total: 17, per: 5 }, equation: `17 ${DIVIDE} 5 = 3 R 2` },
    { key: 'sentence', visual: { kind: 'remainder', total: 17, per: 5 }, equation: `17 ${DIVIDE} 5 = 3 R 2` },
    { key: 'smaller', visual: { kind: 'remainder', total: 14, per: 4 }, equation: `14 ${DIVIDE} 4 = 3 R 2` },
    { key: 'check', visual: { kind: 'remainder', total: 17, per: 5 }, equation: `5 ${TIMES} 3 + 2 = 17` },
    { key: 'zero', visual: { kind: 'remainder', total: 20, per: 5 }, equation: `20 ${DIVIDE} 5 = 4 R 0` },
  ],
};
