/**
 * Shared question model for the Grade 2 measures topics: length (B11) and
 * time (B14). Every question carries everything its picture needs, so the
 * drawing and the answer are always built from the same numbers.
 */
import type { ClockTime } from '../../grade1Late/clock';

export type G2Difficulty = 'basic' | 'intermediate' | 'hard';

export type LengthUnit = 'cm' | 'm';

export interface BarSpec {
  /** i18n key suffix under `grade2Length.items.*`. */
  key: string;
  /** Length in centimetres. */
  length: number;
}

export type StripSet = 'days' | 'months';

export type G2Visual =
  | { kind: 'none' }
  /** Horizontal bars; `cells` draws one square per cm so a difference can be counted. */
  | { kind: 'bars'; bars: BarSpec[]; cells: boolean }
  /** A ruler starting at 0 with the object lying along it from 0. */
  | { kind: 'ruler'; length: number; max: number; labelEvery: number; itemKey: string }
  /** A bar of `total` split into two parts (parts sum to total); `unknown` is the label drawn as "?". */
  | { kind: 'segments'; total: number; parts: [number, number]; unknown: 'total' | 0 | 1; unit: LengthUnit }
  | { kind: 'clock'; hour: number; minute: number }
  | { kind: 'clockPair'; start: ClockTime; end: ClockTime | null }
  /** A run of consecutive days or months; `blank` is the position of the "?" tile. */
  | { kind: 'strip'; set: StripSet; items: number[]; blank: number }
  /** A month page: weekday of the 1st (0 = Sunday), number of days, the marked date. */
  | { kind: 'calendar'; firstDay: number; days: number; mark: number };

/** How the answer options are drawn. `key` options are i18n key suffixes under `optionKeyPrefix`; `measure` options look like `15:cm`. */
export type G2OptionStyle = 'text' | 'clock' | 'key' | 'measure';

export interface G2Payload {
  promptKey: string;
  /** Params for the sentence; a string starting with `i18n:` is translated before use. */
  promptParams?: Record<string, string | number>;
  /** An expression shown large and left-to-right, e.g. `12 + 5`. */
  math?: string;
  visual: G2Visual;
  response: 'choice' | 'entry';
  optionStyle: G2OptionStyle;
  /** With optionStyle `key`: the i18n prefix the option is appended to. */
  optionKeyPrefix?: string;
  /** Short hint shown after a wrong answer; it never states the answer. */
  explainKey: string;
  explainParams?: Record<string, string | number>;
  /** Unit word shown after a typed answer. */
  entryUnit?: LengthUnit;
}
