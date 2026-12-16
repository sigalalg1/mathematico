import type { TrainingQuestion } from '../types/training';
import { getTrainingActivity } from '../training/registry';
import { seededRandom } from '../utils/random';
import { shuffle } from '../utils/shuffle';
import { resolveLevelDifficulty, type PracticeLevel } from './practiceLevel';
import { MIN_ANSWERED_FOR_SUMMARY, planSplit, type ExamSplit } from './examComposer';

/**
 * The mixed exam session, as pure functions (no React): building the exam from several activities, grading an
 * answer, what the child may be shown, and the per-activity summary.
 *
 * Design (see docs/primary-design/prototype-mapping.md, "Exam"): the training engine runs one activity per
 * session, but its question generators are independent of its screen. The exam asks each selected activity
 * for its share of questions through the activity's own `generateQuestions`, interleaves them in a seeded
 * random order, and grades each answer with the question's own checker. Nothing is invented here.
 */

export interface ExamQuestion {
  activityId: string;
  question: TrainingQuestion<unknown>;
}

export interface Exam {
  questions: ExamQuestion[];
  split: ExamSplit;
  /** True = feedback only at the end: nothing about the answer is shown while the exam runs. */
  deferred: boolean;
  seed: number;
}

export type ExamAnswerStatus = 'correct' | 'wrong' | 'skipped';

export interface ExamAnswer {
  /** Position in the exam. */
  index: number;
  activityId: string;
  questionId: string;
  status: ExamAnswerStatus;
  /** What the child chose; null when skipped. */
  value: string | null;
  correctAnswer: string;
}

/** Produces exactly `count` questions of one activity. Injected in tests. */
export type ExamQuestionGenerator = (activityId: string, count: number) => TrainingQuestion<unknown>[];

/**
 * Generates through the real training activity, at its default difficulty (the first free level when the
 * default is locked on the current plan, the same fallback the activity's own screen applies).
 */
export function createTrainingGenerator(
  isDifficultyLocked: (difficultyId: string) => boolean = () => false,
  /** "My practice" level: when given, the difficulty comes from the level (see practiceLevel.ts), not the default. */
  level?: PracticeLevel | null,
  /** Called when a locked level was replaced by a free one. */
  onFallback?: (activityId: string) => void,
): ExamQuestionGenerator {
  return (activityId, count) => {
    const activity = getTrainingActivity(activityId);
    if (!activity) throw new Error(`exam: unknown training activity ${activityId}`);
    const { capabilities } = activity;
    if (level) {
      const resolved = resolveLevelDifficulty(capabilities, level, isDifficultyLocked);
      if (resolved.fellBack) onFallback?.(activityId);
      return activity.generateQuestions({ difficultyId: resolved.difficultyId, count, mode: 'practice' });
    }
    const chosen = capabilities.defaultDifficultyId;
    const difficultyId =
      chosen !== null && isDifficultyLocked(chosen)
        ? (capabilities.difficulties.find((option) => !isDifficultyLocked(option.id))?.id ?? chosen)
        : chosen;
    return activity.generateQuestions({ difficultyId, count, mode: 'practice' });
  };
}

/** Exactly `count` questions: a generator that returns fewer (a small fact pool) is cycled, never padded with fakes. */
function exactly(questions: TrainingQuestion<unknown>[], count: number): TrainingQuestion<unknown>[] {
  if (questions.length === 0) throw new Error('exam: an activity generated no questions');
  return Array.from({ length: count }, (_, index) => questions[index % questions.length]);
}

export interface BuildExamInput {
  activityIds: readonly string[];
  total: number;
  deferred: boolean;
  seed: number;
  generate: ExamQuestionGenerator;
}

export function buildExam({ activityIds, total, deferred, seed, generate }: BuildExamInput): Exam {
  const random = seededRandom(seed);
  const split = planSplit(activityIds, total, random);
  const pools = new Map<string, TrainingQuestion<unknown>[]>(
    split.entries.map((entry) => [entry.activityId, exactly(generate(entry.activityId, entry.count), entry.count)]),
  );
  // One slot per question, shuffled with the seed: a mixed order, the same for the same seed.
  const slots = shuffle(
    split.entries.flatMap((entry) => Array.from({ length: entry.count }, () => entry.activityId)),
    random,
  );
  const questions = slots.map((activityId) => ({ activityId, question: pools.get(activityId)!.shift()! }));
  return { questions, split, deferred, seed };
}

/** The question's own checker: `grade` when the activity supplies one, else the canonical answer string. */
export function isCorrectAnswer(question: TrainingQuestion<unknown>, value: string): boolean {
  return question.grade ? question.grade(value) : value === question.answer;
}

export function answerQuestion(exam: Exam, index: number, value: string): ExamAnswer {
  const { activityId, question } = exam.questions[index];
  return {
    index,
    activityId,
    questionId: question.id,
    status: isCorrectAnswer(question, value) ? 'correct' : 'wrong',
    value,
    correctAnswer: question.answer,
  };
}

/** "I have not learned this yet": recorded as skipped, never as wrong. */
export function skipQuestion(exam: Exam, index: number): ExamAnswer {
  const { activityId, question } = exam.questions[index];
  return { index, activityId, questionId: question.id, status: 'skipped', value: null, correctAnswer: question.answer };
}

/**
 * The only thing the exam screen may show about an answer while the exam runs. In feedback-at-the-end mode it
 * is always null: no verdict, no correct answer, no explanation. A skipped question never gets feedback.
 */
export function feedbackWhileRunning(exam: Exam, answer: ExamAnswer): { isCorrect: boolean; correctAnswer: string; value: string } | null {
  if (exam.deferred || answer.status === 'skipped' || answer.value === null) return null;
  return { isCorrect: answer.status === 'correct', correctAnswer: answer.correctAnswer, value: answer.value };
}

/** An activity is called weak only when enough was answered and under this share was right. */
export const WEAK_BELOW = 0.6;

export interface ActivitySummary {
  activityId: string;
  planned: number;
  /** Answered right or wrong (skipped is not answered). */
  answered: number;
  correct: number;
  skipped: number;
  /** False when too few questions were answered to say anything about the activity. */
  enough: boolean;
  /** Enough answered and the share right is below `WEAK_BELOW`. Never set when `enough` is false. */
  weak: boolean;
}

export interface ExamSummary {
  perActivity: ActivitySummary[];
  planned: number;
  answered: number;
  correct: number;
  skipped: number;
}

export function summarizeExam(exam: Exam, answers: readonly ExamAnswer[]): ExamSummary {
  const perActivity = exam.split.entries.map((entry): ActivitySummary => {
    const mine = answers.filter((answer) => answer.activityId === entry.activityId);
    const correct = mine.filter((answer) => answer.status === 'correct').length;
    const wrong = mine.filter((answer) => answer.status === 'wrong').length;
    const answered = correct + wrong;
    const enough = answered >= MIN_ANSWERED_FOR_SUMMARY;
    return {
      activityId: entry.activityId,
      planned: entry.count,
      answered,
      correct,
      skipped: mine.length - answered,
      enough,
      weak: enough && correct / answered < WEAK_BELOW,
    };
  });
  const sum = (pick: (item: ActivitySummary) => number) => perActivity.reduce((total, item) => total + pick(item), 0);
  return {
    perActivity,
    planned: sum((item) => item.planned),
    answered: sum((item) => item.answered),
    correct: sum((item) => item.correct),
    skipped: sum((item) => item.skipped),
  };
}
