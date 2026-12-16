/**
 * Question model of the Grade 5 natural-numbers module (big numbers, x and divided-by 10/100/1000, long division,
 * primes, order of operations, average and median, Roman numerals, time, word problems). The payload carries
 * everything the picture needs, so the drawing and the answer are built from the same numbers.
 */

export type G5Difficulty = 'basic' | 'intermediate' | 'hard';

export type G5Visual =
  | { kind: 'none' }
  /** A row of numbers (a data set, a sequence); `null` is a dashed "?" tile. */
  | { kind: 'chips'; values: (number | string | null)[] }
  /** The column-division frame: the dividend under the bracket, the divisor beside it. */
  | { kind: 'divLayout'; dividend: number; divisor: number }
  /** The digits of a number grouped into millions, thousands and ones; `mark` highlights one digit position (0 = ones). */
  | { kind: 'groups'; value: number; mark: number | null }
  /** A digital clock face, "08:15". */
  | { kind: 'digital'; time: string; label?: string };

/** `roman` = Roman numerals (serif), `order` = wide option, one per row, `kind` = prime / composite / neither and `compare` = < = > (both translated). */
export type G5OptionStyle = 'text' | 'order' | 'roman' | 'yesno' | 'kind' | 'compare';

export interface G5Payload {
  promptKey: string;
  promptParams?: Record<string, string | number>;
  /** The expression under the instruction (LTR). */
  math?: string;
  math2?: string;
  visual: G5Visual;
  response: 'choice' | 'entry';
  optionStyle: G5OptionStyle;
  /** A second instruction line under the story (the question of a word problem). */
  askKey?: string;
  /** Numbers are years: no thousands separator in the expression, the options or the sentences. */
  plain?: boolean;
  explainKey: string;
  explainParams?: Record<string, string | number>;
}
