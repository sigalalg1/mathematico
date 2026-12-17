import { answerQuestion, isCorrectAnswer, skipQuestion, type Exam, type ExamAnswer } from '../exam/examSession';
import type { TrainingQuestion } from '../types/training';
import type { FinishOutcome } from './bridge';

/** A value that is certainly not the right answer (an option the checker rejects, else a made-up one). */
export function wrongValueFor(question: Pick<TrainingQuestion<unknown>, 'answer' | 'options' | 'grade'>): string {
  const candidate = question.options.find((option) => !(question.grade ? question.grade(option) : option === question.answer));
  return candidate ?? '__test-mode-wrong__';
}

/** "Some wrong": every second question (the 2nd, 4th, ...) is answered wrongly, the rest rightly. Deterministic. */
export function isWrongSlot(index: number): boolean {
  return index % 2 === 1;
}

/**
 * The exam's complete answer list: what the child already answered stays, every other question gets the outcome,
 * produced by the REAL `answerQuestion` / `skipQuestion` of the exam session (so grading is the exam's own).
 */
export function completeExamAnswers(exam: Exam, existing: readonly ExamAnswer[], outcome: FinishOutcome): ExamAnswer[] {
  const done = new Set(existing.map((answer) => answer.index));
  const all = [...existing];
  exam.questions.forEach(({ question }, index) => {
    if (done.has(index)) return;
    if (outcome === 'allSkipped') all.push(skipQuestion(exam, index));
    else if (outcome === 'someWrong' && isWrongSlot(index)) all.push(answerQuestion(exam, index, wrongValueFor(question)));
    else all.push(answerQuestion(exam, index, question.answer));
  });
  return all.sort((a, b) => a.index - b.index);
}

/** What the practice driver submits for a question: the right answer, or (in "some wrong") a wrong one on every second slot. */
export function practiceValueFor(
  outcome: Exclude<FinishOutcome, 'allSkipped'>,
  index: number,
  question: Pick<TrainingQuestion<unknown>, 'answer' | 'options' | 'grade'>,
): string {
  return outcome === 'someWrong' && isWrongSlot(index) ? wrongValueFor(question) : question.answer;
}

/** Re-exported for tests: the exam's own checker. */
export { isCorrectAnswer };
