import type { Exam, ExamAnswer } from '../../exam/examSession';
import type { TrainingAnswerRecord } from '../../types/training';

/** One question the child got wrong or skipped, ready to show in a read-only review. */
export interface ReviewItem {
  key: string;
  prompt: string;
  status: 'wrong' | 'skipped';
  /** What the child chose; null when skipped. */
  value: string | null;
  correctAnswer: string;
}

/** Share of right answers out of answered, rounded to a whole percent (0 when nothing was answered). */
export function percentCorrect(correct: number, answered: number): number {
  if (answered <= 0) return 0;
  return Math.round((correct / answered) * 100);
}

export function reviewItemsFromExam(exam: Exam, answers: readonly ExamAnswer[]): ReviewItem[] {
  return [...answers]
    .sort((a, b) => a.index - b.index)
    .filter((answer) => answer.status !== 'correct')
    .map((answer) => ({
      key: `${answer.index}-${answer.questionId}`,
      prompt: exam.questions[answer.index]?.question.prompt ?? '',
      status: answer.status === 'skipped' ? 'skipped' : 'wrong',
      value: answer.status === 'skipped' ? null : answer.value,
      correctAnswer: answer.correctAnswer,
    }));
}

export function reviewItemsFromPractice(answers: readonly TrainingAnswerRecord[]): ReviewItem[] {
  return answers
    .map((answer, i) => ({ answer, i }))
    .filter(({ answer }) => !answer.isCorrect)
    .map(({ answer, i }) => ({
      key: `${i}-${answer.questionId}`,
      prompt: answer.prompt,
      status: 'wrong' as const,
      value: answer.answer,
      correctAnswer: answer.correctAnswer,
    }));
}
