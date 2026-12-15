/**
 * Registry fragment of the Grade 1 units A04-A07: topics, routes and training activities, each exported on its
 * own so the shared registries (topics, routes, training) take a single additive line each.
 */
import type { Topic } from '../../types';
import type { TrainingActivityDefinition } from '../../types/training';
import { addSubTo20Activity } from './addSubTo20';
import { firstCompoundActivity } from './firstCompound';
import { numbersTo20Activity } from './numbersTo20';
import { wordProblemsActivity } from './wordProblems';

export const GRADE1_A04_A07_PATHS = {
  numbersTo20: '/grade/1/numbers-to-20',
  addSubTo20: '/grade/1/add-subtract-to-20',
  addSubTo20Practice: '/grade/1/add-subtract-to-20/practice',
  firstCompound: '/grade/1/first-compound',
  wordProblems: '/grade/1/word-problems',
} as const;

/** Topics shown on the Grade 1 page (name and description copy lives in each topic's own fragment). */
export const grade1A04A07Topics: Topic[] = [
  { id: 'grade1NumbersTo20', gradeId: 1, enabled: true, path: GRADE1_A04_A07_PATHS.numbersTo20 },
  { id: 'grade1AddSubTo20', gradeId: 1, enabled: true, path: GRADE1_A04_A07_PATHS.addSubTo20 },
  { id: 'grade1FirstCompound', gradeId: 1, enabled: true, path: GRADE1_A04_A07_PATHS.firstCompound },
  { id: 'grade1WordProblems', gradeId: 1, enabled: true, path: GRADE1_A04_A07_PATHS.wordProblems },
];

/** Typed like the other units' entries in the shared training list (`TrainingActivityDefinition<unknown>`). */
/** Glyph shown on each topic card of the Grade 1 page (plain notation, like the other topics). */
export const grade1A04A07TopicMotifs: Record<string, string> = {
  grade1NumbersTo20: '20',
  grade1AddSubTo20: '+ \u2212',
  grade1FirstCompound: '+ + \u2212',
  grade1WordProblems: '?',
};

export const grade1A04A07Activities = [
  numbersTo20Activity,
  addSubTo20Activity,
  firstCompoundActivity,
  wordProblemsActivity,
] as TrainingActivityDefinition<unknown>[];
