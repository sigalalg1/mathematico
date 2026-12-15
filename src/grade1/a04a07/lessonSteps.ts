import type { G1Scene } from './common';

/** One step of the A05 mini lesson. The picture and the sentence describe the same worked example. */
export interface LessonStep {
  id: 'add' | 'sub' | 'doubles';
  /** The worked example the sentence states, as a left-to-right equation. */
  example: string;
  scene: G1Scene;
}

export const ADD_SUB_LESSON_STEPS: LessonStep[] = [
  // 7 + 5: hop to ten (+3), then the rest (+2).
  {
    id: 'add',
    example: '7 + 5 = 12',
    scene: { kind: 'numberLine', max: 20, marks: [7], hops: [{ from: 7, to: 10 }, { from: 10, to: 12 }] },
  },
  // 15 - 7: back to ten (-5), then the rest (-2).
  {
    id: 'sub',
    example: '15 − 7 = 8',
    scene: { kind: 'numberLine', max: 20, marks: [15], hops: [{ from: 15, to: 10 }, { from: 10, to: 8 }] },
  },
  // 6 + 6: a double.
  {
    id: 'doubles',
    example: '6 + 6 = 12',
    scene: { kind: 'groups', item: 'apples', groups: [{ count: 6 }, { count: 6 }], join: 'plus' },
  },
];
