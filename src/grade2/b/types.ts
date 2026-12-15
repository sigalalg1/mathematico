/**
 * Shared question model for the Grade 2 multiplication and division topics
 * (B05 meaning of multiplication, B06 meaning of division, B07 multiplication
 * and division together, B08 the 2, 4, 5 and 10 tables).
 *
 * Every question is a normal training question; the payload carries everything
 * the picture needs, so the drawing and the answer are always built from the
 * same numbers.
 */

export type G2Difficulty = 'basic' | 'intermediate' | 'hard';

export type G2Visual =
  | { kind: 'none' }
  /** `groups` equal groups of `size` objects. */
  | { kind: 'groups'; groups: number; size: number }
  /** A rectangular array: `rows` rows of `cols` objects. */
  | { kind: 'array'; rows: number; cols: number }
  /** A number line from 0 covering `total` jumps of `size`; the first `drawn` are drawn; `hideEnd` replaces the last landing number with ?. */
  | { kind: 'jumps'; size: number; drawn: number; total: number; hideEnd: boolean }
  /**
   * `total` objects. mode `dealt`: shared on `parts` plates; `pile`: a loose pile above `parts` empty plates;
   * `grouped`: loose objects already ringed in groups of `per`; `loose`: loose objects only.
   */
  | { kind: 'share'; total: number; parts: number; per: number; mode: 'dealt' | 'pile' | 'grouped' | 'loose' }
  | { kind: 'sequence'; terms: (number | null)[] };

/** How the answer options are drawn: text, or a small picture named by an option key such as `g3x4`. */
export type G2OptionStyle = 'text' | 'picture';

export interface G2Payload {
  /** i18n key of the instruction sentence. */
  promptKey: string;
  /** Params for the sentence; a string starting with `i18n:` is translated before use. */
  promptParams?: Record<string, string | number>;
  /** An expression shown large and left-to-right, e.g. `3 × 4`. */
  math?: string;
  visual: G2Visual;
  /** `choice` shows the options; `entry` asks for a number; `sentence` asks for a written number sentence. */
  response: 'choice' | 'entry' | 'sentence';
  optionStyle: G2OptionStyle;
  /** Short hint shown after a wrong answer; it never states the answer. */
  explainKey: string;
  explainParams?: Record<string, string | number>;
}

/** A picture option key: kind (g groups, a array, j jumps) + count + `x` + size. */
export interface PictureOption {
  kind: 'g' | 'a' | 'j';
  count: number;
  size: number;
}
