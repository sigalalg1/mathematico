import { MINUS, type G1Payload } from './common';

/**
 * The short lesson of A02: five pictures, each with one sentence. Built from the
 * same payloads (and therefore the same drawing code) as the practice, so the
 * lesson shows exactly what the exercises ask about.
 */

export interface G1LessonStep {
  /** Key under `g1a.lesson.steps.<key>` holding `title` and `body`. */
  key: string;
  payload: G1Payload;
  /** The solved equation shown under the picture. */
  equation: string;
}

export const G1_LESSON_STEPS: G1LessonStep[] = [
  {
    key: 'join',
    payload: { task: 'story', start: 3, change: 2, op: '+', input: 'choice', explanation: '3 + 2 = 5' },
    equation: '3 + 2 = 5',
  },
  {
    key: 'takeAway',
    payload: { task: 'story', start: 5, change: 2, op: MINUS, input: 'choice', explanation: `5 ${MINUS} 2 = 3` },
    equation: `5 ${MINUS} 2 = 3`,
  },
  {
    key: 'parts',
    payload: { task: 'parts', whole: 5, a: 3, b: 2, showCounters: true, input: 'choice', explanation: '3 + 2 = 5' },
    equation: '3 + 2 = 5',
  },
  {
    key: 'family',
    payload: { task: 'family', trio: [2, 3, 5], slot: -1, input: 'choice', explanation: '2 + 3 = 5' },
    equation: '2 + 3 = 5',
  },
  {
    key: 'line',
    payload: { task: 'lineSolve', a: 3, b: 2, op: '+', input: 'choice', explanation: '3 + 2 = 5' },
    equation: '3 + 2 = 5',
  },
];
