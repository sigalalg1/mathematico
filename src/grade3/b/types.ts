import type { G2Visual } from '../../grade2/b/types';

/**
 * Shared question model of the Grade 3 multiplication, division and rules
 * topics (C01 tables and division facts, C02 divisibility signs, C05 order of
 * operations, C06 division with remainder). Every question is a normal training
 * question; the payload carries everything the picture needs, so the drawing and
 * the answer are always built from the same numbers.
 */

export type G3Difficulty = 'basic' | 'intermediate' | 'hard';

export type G3Visual =
  | G2Visual
  /** `total` objects ringed in groups of `per`; the objects that do not fill a group stay loose (the remainder). */
  | { kind: 'remainder'; total: number; per: number };

export interface G3Payload {
  /** i18n key of the instruction sentence. */
  promptKey: string;
  promptParams?: Record<string, string | number>;
  /** An expression shown large and left-to-right, e.g. `3 × 4 = ?`. */
  math?: string;
  visual: G3Visual;
  /** `choice` shows the options, `entry` asks for one number, `pair` asks for a quotient and a remainder. */
  response: 'choice' | 'entry' | 'pair';
  /** `text`: options are shown as they are (numbers, equations). `label`: each option is a key under `labelPrefix`. */
  optionStyle: 'text' | 'label';
  labelPrefix?: string;
  /** Short hint shown after a wrong answer; it never states the answer. */
  explainKey: string;
  explainParams?: Record<string, string | number>;
}
