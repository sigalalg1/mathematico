import { completeGameSession, startGameSession } from '../tracking/activityTracker';
import type { ActivityMistake } from '../types/activity';
import type { Exam, ExamAnswer } from './examSession';

/**
 * Saves a finished exam through the existing per-activity session API (`startGameSession` /
 * `completeGameSession`), one session per activity that has at least one answered question. No storage
 * schema changes.
 *
 * What is recorded: per activity, the number of ANSWERED questions (right + wrong), how many were right and
 * the wrong ones (as mistakes). Skipped questions are not counted at all (they are neither answered nor
 * wrong). What is not recorded: the exam as a whole (there is no "exam" entity), the order, the time, the
 * feedback mode, and activities where every question was skipped. An exam is not a timed challenge, so no
 * training record (`saveTrainingResult`) is written.
 *
 * Returns the number of activity sessions written. Never throws (tracking must not interrupt the child).
 */
export async function recordExamResults(exam: Exam, answers: readonly ExamAnswer[], userId: string | null): Promise<number> {
  let written = 0;
  for (const entry of exam.split.entries) {
    const mine = answers.filter((answer) => answer.activityId === entry.activityId && answer.status !== 'skipped');
    if (mine.length === 0) continue;
    const mistakes: ActivityMistake[] = mine
      .filter((answer) => answer.status === 'wrong')
      .map((answer) => ({ questionId: answer.questionId, selectedAnswer: answer.value ?? '', correctAnswer: answer.correctAnswer }));
    try {
      const sessionId = await startGameSession(entry.activityId, userId);
      await completeGameSession(sessionId, {
        questionsCount: mine.length,
        correctCount: mine.filter((answer) => answer.status === 'correct').length,
        mistakes,
      });
      written += 1;
    } catch {
      // Tracking failures must never surface to the child.
    }
  }
  return written;
}
