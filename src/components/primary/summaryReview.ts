import type { Exam, ExamAnswer } from '../../exam/examSession';
import { promptMeta } from '../../training/promptMeta';
import type { TrainingAnswerRecord, TrainingQuestion } from '../../types/training';

/** One question the child got wrong or skipped, ready to show in a read-only review. */
export interface ReviewItem {
  key: string;
  /** The question's own `prompt`; may be an internal string (e.g. "times 5"), see `resolveReviewPrompt`. */
  prompt: string;
  /** Present when the activity keeps its real sentence as `payload.promptKey` (+ params). */
  promptKey?: string;
  promptParams?: Record<string, unknown>;
  /** Exam only: lets the review show the full question again, read-only. */
  activityId?: string;
  question?: TrainingQuestion<unknown>;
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

/** A raw prompt that is an internal token string ("times 5", "boxApples", a translation key) rather than text for a child. */
export function looksInternal(prompt: string): boolean {
  if (/[\u0590-\u05ff]/.test(prompt)) return false;
  return (prompt.match(/[A-Za-z]{3,}/g) ?? []).some((word) => !/^[IVXLCDM]+$/.test(word));
}

type Translate = (key: string, params?: Record<string, unknown>) => string;

/**
 * The text to show for a question in the review. When the raw prompt is an internal string and the activity has a
 * `promptKey`, the translated sentence; otherwise the raw prompt (a plain math line such as "20 + 30 = ?" is already
 * the question, and the sentence would only hide its numbers).
 */
export function resolveReviewPrompt(
  item: { prompt: string; promptKey?: string; promptParams?: Record<string, unknown> },
  t: Translate,
  exists: (key: string) => boolean,
): string {
  if (item.promptKey && looksInternal(item.prompt) && exists(item.promptKey)) {
    // Some activities pass values as "i18n:<key>" and translate them inside their own view.
    const params = item.promptParams
      ? Object.fromEntries(Object.entries(item.promptParams).map(([k, v]) => [k, typeof v === 'string' && v.startsWith('i18n:') ? t(v.slice(5)) : v]))
      : undefined;
    const text = t(item.promptKey, params);
    if (text && text !== item.promptKey) return text;
  }
  return item.prompt;
}

export function reviewItemsFromExam(exam: Exam, answers: readonly ExamAnswer[]): ReviewItem[] {
  return [...answers]
    .sort((a, b) => a.index - b.index)
    .filter((answer) => answer.status !== 'correct')
    .map((answer) => {
      const entry = exam.questions[answer.index];
      return {
      key: `${answer.index}-${answer.questionId}`,
      prompt: entry?.question.prompt ?? '',
      ...promptMeta(entry?.question.payload),
      activityId: answer.activityId,
      question: entry?.question,
      status: answer.status === 'skipped' ? 'skipped' : 'wrong',
      value: answer.status === 'skipped' ? null : answer.value,
      correctAnswer: answer.correctAnswer,
      };
    });
}

export function reviewItemsFromPractice(answers: readonly TrainingAnswerRecord[]): ReviewItem[] {
  return answers
    .map((answer, i) => ({ answer, i }))
    .filter(({ answer }) => !answer.isCorrect)
    .map(({ answer, i }) => ({
      key: `${i}-${answer.questionId}`,
      prompt: answer.prompt,
      promptKey: answer.promptKey,
      promptParams: answer.promptParams,
      status: 'wrong' as const,
      value: answer.answer,
      correctAnswer: answer.correctAnswer,
    }));
}
