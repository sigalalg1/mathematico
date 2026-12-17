import { useEffect, useReducer, useRef } from 'react';
import type { Exam, ExamAnswer } from '../exam/examSession';
import type { TrainingQuestion } from '../types/training';
import { registerExamRun, registerPracticeRun, type FinishOutcome } from './bridge';
import { completeExamAnswers, practiceValueFor } from './finish';
import { isTestModeOn } from './flag';

/*
 * The only code the normal screens carry for test mode: two tiny hooks that register the running exam / practice
 * with the panel. With test mode off they do nothing (one flag read when the screen mounts).
 */

/** In ExamRun: lets the panel fill the remaining questions and finish. `onFinish` is the screen's own finish. */
export function useTestModeExamRun(exam: Exam, answers: readonly ExamAnswer[], onFinish: (answers: ExamAnswer[]) => void): void {
  const latest = useRef({ answers, onFinish });
  useEffect(() => {
    latest.current = { answers, onFinish };
  });
  useEffect(() => {
    if (!isTestModeOn()) return undefined;
    return registerExamRun({
      remaining: () => exam.questions.length - latest.current.answers.length,
      finish: (outcome: FinishOutcome) => {
        const before = latest.current.answers.length;
        const complete = completeExamAnswers(exam, latest.current.answers, outcome);
        latest.current.onFinish(complete);
        return { filled: complete.length - before, total: exam.questions.length };
      },
    });
  }, [exam]);
}

/** The slice of a training session the driver needs (structurally what `useTrainingSession` returns). */
interface DrivenSession {
  phase: string;
  index: number;
  total: number;
  question: Pick<TrainingQuestion<never>, 'answer' | 'options' | 'grade'>;
  result: unknown;
  submit: (value: string) => void;
  advance: () => void;
}

/**
 * In TrainingRun: lets the panel finish a running practice. It does NOT touch results: it answers the remaining
 * questions with the session's own `submit` and `advance`, so the session completes, the result is computed,
 * the tracking, records and fox rewards run, and the real results screen shows.
 */
export function useTestModePracticeRun(session: DrivenSession): void {
  const plan = useRef<Exclude<FinishOutcome, 'allSkipped'> | null>(null);
  const [tick, wake] = useReducer((n: number) => n + 1, 0);
  const driven = useRef('');
  const live = useRef(session);
  useEffect(() => {
    live.current = session;
  });

  useEffect(() => {
    if (!isTestModeOn()) return undefined;
    return registerPracticeRun({
      remaining: () => (live.current.result ? 0 : live.current.total - live.current.index),
      finish: (outcome) => {
        const filled = live.current.result ? 0 : live.current.total - live.current.index;
        plan.current = outcome;
        driven.current = '';
        wake();
        return { filled, total: live.current.total };
      },
    });
  }, []);

  const { phase, index, result, submit, advance, question } = session;
  useEffect(() => {
    const outcome = plan.current;
    if (!outcome) return;
    if (result || phase === 'completed') {
      plan.current = null;
      return;
    }
    const step = `${index}:${phase}`;
    if (driven.current === step) return; // one move per (question, phase), however often the effect runs
    driven.current = step;
    if (phase === 'answering') submit(practiceValueFor(outcome, index, question));
    else if (phase === 'feedback' || phase === 'retry') advance();
  }, [tick, phase, index, result, question, submit, advance]);
}
