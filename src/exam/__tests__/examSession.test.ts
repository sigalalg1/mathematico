import { describe, expect, it } from 'vitest';
import type { TrainingQuestion } from '../../types/training';
import { MIN_ANSWERED_FOR_SUMMARY } from '../examComposer';
import {
  answerQuestion,
  buildExam,
  feedbackWhileRunning,
  skipQuestion,
  summarizeExam,
  type ExamAnswer,
  type ExamQuestionGenerator,
} from '../examSession';

/** Fake generator: question `<activity>-<n>` with answer "right" and a custom grader for one activity. */
const generate: ExamQuestionGenerator = (activityId, count) =>
  Array.from({ length: count }, (_, n): TrainingQuestion<unknown> => ({
    id: `${activityId}-${n}`,
    prompt: `${activityId} ${n}`,
    answer: 'right',
    options: ['right', 'left'],
    grade: activityId === 'lenient' ? (value) => value === 'right' || value === 'also' : undefined,
  }));

const base = { activityIds: ['a', 'b', 'lenient'], total: 10, deferred: true, seed: 42, generate };

describe('building the exam', () => {
  it('draws the planned number of questions from every activity, in a mixed order', () => {
    const exam = buildExam(base);
    expect(exam.questions).toHaveLength(10);
    for (const entry of exam.split.entries) {
      expect(exam.questions.filter((item) => item.activityId === entry.activityId)).toHaveLength(entry.count);
    }
    expect(exam.split.entries.map((entry) => entry.count).sort()).toEqual([3, 3, 4]);
    const order = exam.questions.map((item) => item.activityId);
    expect(order).not.toEqual([...order].sort());
  });

  it('is the same for the same seed and different for another', () => {
    const ids = (seed: number) => buildExam({ ...base, seed }).questions.map((item) => item.question.id);
    expect(ids(5)).toEqual(ids(5));
    expect(ids(5)).not.toEqual(ids(6));
  });

  it('cycles a small question pool rather than inventing questions', () => {
    const exam = buildExam({ ...base, activityIds: ['a'], total: 5, generate: (id) => generate(id, 2) });
    expect(exam.questions).toHaveLength(5);
    expect(new Set(exam.questions.map((item) => item.question.id)).size).toBe(2);
  });
});

describe('answers', () => {
  const exam = buildExam(base);
  const indexOf = (activityId: string) => exam.questions.findIndex((item) => item.activityId === activityId);

  it('grades with the question own checker (grade) or the canonical answer', () => {
    const lenient = indexOf('lenient');
    expect(answerQuestion(exam, lenient, 'also').status).toBe('correct');
    const plain = indexOf('a');
    expect(answerQuestion(exam, plain, 'right').status).toBe('correct');
    expect(answerQuestion(exam, plain, 'left').status).toBe('wrong');
  });

  it('records a skip as skipped, never as wrong', () => {
    const skipped = skipQuestion(exam, 0);
    expect(skipped.status).toBe('skipped');
    expect(skipped.value).toBeNull();
  });
});

describe('feedback while the exam runs', () => {
  const answers = (deferred: boolean) => {
    const exam = buildExam({ ...base, deferred });
    return { exam, right: answerQuestion(exam, 0, 'right'), wrong: answerQuestion(exam, 0, 'left'), skipped: skipQuestion(exam, 0) };
  };

  it('never leaks the verdict or the correct answer when feedback is at the end', () => {
    const { exam, right, wrong, skipped } = answers(true);
    expect(feedbackWhileRunning(exam, right)).toBeNull();
    expect(feedbackWhileRunning(exam, wrong)).toBeNull();
    expect(feedbackWhileRunning(exam, skipped)).toBeNull();
  });

  it('shows the verdict in immediate mode, but never for a skipped question', () => {
    const { exam, right, wrong, skipped } = answers(false);
    expect(feedbackWhileRunning(exam, right)).toEqual({ isCorrect: true, correctAnswer: 'right', value: 'right' });
    expect(feedbackWhileRunning(exam, wrong)).toEqual({ isCorrect: false, correctAnswer: 'right', value: 'left' });
    expect(feedbackWhileRunning(exam, skipped)).toBeNull();
  });
});

describe('per-topic summary', () => {
  it('counts right, wrong and skipped per activity and in total, with skipped apart from wrong', () => {
    const exam = buildExam({ ...base, activityIds: ['a', 'b'], total: 10 });
    const list: ExamAnswer[] = exam.questions.map((item, index) => {
      if (item.activityId === 'b') return index % 2 === 0 ? skipQuestion(exam, index) : answerQuestion(exam, index, 'left');
      return answerQuestion(exam, index, index % 3 === 0 ? 'left' : 'right');
    });
    const summary = summarizeExam(exam, list);
    expect(summary.planned).toBe(10);
    expect(summary.answered + summary.skipped).toBe(10);
    for (const item of summary.perActivity) {
      const mine = list.filter((answer) => answer.activityId === item.activityId);
      expect(item.correct).toBe(mine.filter((answer) => answer.status === 'correct').length);
      expect(item.skipped).toBe(mine.filter((answer) => answer.status === 'skipped').length);
      expect(item.answered).toBe(item.correct + mine.filter((answer) => answer.status === 'wrong').length);
    }
    expect(summary.correct).toBe(summary.perActivity.reduce((sum, item) => sum + item.correct, 0));
  });

  it('does not summarise an activity with too few answers, and calls weak only with enough answers', () => {
    const exam = buildExam({ ...base, activityIds: ['a', 'b'], total: 10 });
    const answerAll = (rightFor: string, wrongFor: string) =>
      exam.questions.map((item, index) => answerQuestion(exam, index, item.activityId === rightFor ? 'right' : item.activityId === wrongFor ? 'left' : 'right'));
    const summary = summarizeExam(exam, answerAll('a', 'b'));
    const b = summary.perActivity.find((item) => item.activityId === 'b')!;
    expect(b.enough).toBe(true);
    expect(b.weak).toBe(true);
    expect(summary.perActivity.find((item) => item.activityId === 'a')!.weak).toBe(false);

    // Only skipping: nothing answered, not enough, not weak.
    const skippedAll = summarizeExam(exam, exam.questions.map((_, index) => skipQuestion(exam, index)));
    for (const item of skippedAll.perActivity) {
      expect(item.answered).toBe(0);
      expect(item.enough).toBe(false);
      expect(item.weak).toBe(false);
    }

    // Just under the threshold: wrong answers but not enough of them.
    const few = exam.questions.map((item, index) => (item.activityId === 'b' && index < exam.questions.length ? answerQuestion(exam, index, 'left') : skipQuestion(exam, index)));
    const fewSummary = summarizeExam(exam, few.map((answer, i) => (i % 2 === 0 ? answer : skipQuestion(exam, i))));
    for (const item of fewSummary.perActivity) {
      expect(item.enough).toBe(item.answered >= MIN_ANSWERED_FOR_SUMMARY);
      if (!item.enough) expect(item.weak).toBe(false);
    }
  });
});
