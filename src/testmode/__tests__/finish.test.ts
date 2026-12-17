import { describe, expect, it } from 'vitest';
import type { TrainingQuestion } from '../../types/training';
import { answerQuestion, buildExam, summarizeExam, type ExamQuestionGenerator } from '../../exam/examSession';
import { completeExamAnswers, practiceValueFor, wrongValueFor } from '../finish';

const generate: ExamQuestionGenerator = (activityId, count) =>
  Array.from({ length: count }, (_, n): TrainingQuestion<unknown> => ({
    id: `${activityId}-${n}`,
    prompt: `${activityId} ${n}`,
    answer: 'right',
    options: ['right', 'left'],
    grade: activityId === 'lenient' ? (value) => value === 'right' || value === 'also' : undefined,
  }));
const exam = buildExam({ activityIds: ['a', 'b', 'lenient'], total: 10, deferred: true, seed: 7, generate });

describe('completeExamAnswers (through the real answering path)', () => {
  it('all correct: every question graded correct', () => {
    const answers = completeExamAnswers(exam, [], 'allCorrect');
    expect(answers).toHaveLength(10);
    const summary = summarizeExam(exam, answers);
    expect(summary).toMatchObject({ planned: 10, answered: 10, correct: 10, skipped: 0 });
  });

  it('some wrong: every second question is wrong, the rest right', () => {
    const summary = summarizeExam(exam, completeExamAnswers(exam, [], 'someWrong'));
    expect(summary).toMatchObject({ answered: 10, correct: 5, skipped: 0 });
  });

  it('all skipped: nothing answered, everything skipped', () => {
    const summary = summarizeExam(exam, completeExamAnswers(exam, [], 'allSkipped'));
    expect(summary).toMatchObject({ answered: 0, correct: 0, skipped: 10 });
  });

  it('keeps what the child already answered and fills only the rest, in order', () => {
    const existing = [answerQuestion(exam, 0, 'left'), answerQuestion(exam, 1, 'right')];
    const answers = completeExamAnswers(exam, existing, 'allCorrect');
    expect(answers.map((a) => a.index)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(answers[0].status).toBe('wrong');
    expect(answers.slice(1).every((a) => a.status === 'correct')).toBe(true);
  });

  it('a wrong value is rejected by the question own grader', () => {
    const q: TrainingQuestion<unknown> = { id: 'x', prompt: 'x', answer: 'ok', options: ['ok', 'ok2', 'no'], grade: (v) => v.startsWith('ok') };
    expect(wrongValueFor(q)).toBe('no');
    expect(wrongValueFor({ answer: 'a', options: ['a'] })).toBe('__test-mode-wrong__');
  });

  it('practice values: right answers, or a wrong one on every second slot', () => {
    const q = { answer: 'r', options: ['r', 'w'] };
    expect([0, 1, 2, 3].map((i) => practiceValueFor('allCorrect', i, q))).toEqual(['r', 'r', 'r', 'r']);
    expect([0, 1, 2, 3].map((i) => practiceValueFor('someWrong', i, q))).toEqual(['r', 'w', 'r', 'w']);
  });
});
