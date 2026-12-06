import type { Geo4Question, Mark } from '../../geometry4/question';

/** What every response block receives from `Geo4QuestionView`. */
export interface BlockProps<Q extends Geo4Question = Geo4Question> {
  question: Q;
  /** True while the answer is being shown (no more input until the student retries or moves on). */
  locked: boolean;
  /** Visual feedback to overlay, by object id. */
  marks: Record<string, Mark>;
  /** Sends the encoded answer to the training engine. */
  submit: (value: string) => void;
  /** Call on any student edit, so stale feedback marks are cleared. */
  onEdit: () => void;
}
