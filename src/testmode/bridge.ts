import { useSyncExternalStore } from 'react';

/**
 * How the panel reaches the exam or practice that is running on screen. The running screens register a handle
 * (see hooks.ts); the panel only calls it. Plain module state, no React tree coupling.
 */

export type FinishOutcome = 'allCorrect' | 'someWrong' | 'allSkipped';

export interface FinishReport {
  /** Questions filled in by the shortcut (the ones the child had not answered yet). */
  filled: number;
  total: number;
}

export interface ExamRunHandle {
  /** Questions not answered yet. */
  remaining: () => number;
  /** Fills the rest through the real answering path and moves to the summary. */
  finish: (outcome: FinishOutcome) => FinishReport;
}

export interface PracticeRunHandle {
  remaining: () => number;
  /** Answers the rest through the real session (submit and advance) until the real results screen. */
  finish: (outcome: Exclude<FinishOutcome, 'allSkipped'>) => FinishReport;
}

export interface RunningHandles {
  exam: ExamRunHandle | null;
  practice: PracticeRunHandle | null;
}

let current: RunningHandles = { exam: null, practice: null };
const listeners = new Set<() => void>();

function set(next: RunningHandles): void {
  current = next;
  listeners.forEach((listener) => listener());
}

export function getRunningHandles(): RunningHandles {
  return current;
}

export function registerExamRun(handle: ExamRunHandle): () => void {
  set({ ...current, exam: handle });
  return () => {
    if (current.exam === handle) set({ ...current, exam: null });
  };
}

export function registerPracticeRun(handle: PracticeRunHandle): () => void {
  set({ ...current, practice: handle });
  return () => {
    if (current.practice === handle) set({ ...current, practice: null });
  };
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The panel re-renders when an exam or practice starts or ends. */
export function useRunningHandles(): RunningHandles {
  return useSyncExternalStore(subscribe, getRunningHandles, getRunningHandles);
}
