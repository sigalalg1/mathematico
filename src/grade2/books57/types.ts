import type { B8Visual, Hidden } from '../book8/types';

/**
 * Question model of the Grade 2 "books 5-7" gap-filling activities (see
 * docs/grade-2-progress-books57.md). Every drawing is built from the visual of
 * the payload, which is built from the same numbers as the answer.
 */

export type B57Difficulty = 'basic' | 'intermediate' | 'hard';
export type { Hidden };

export interface JumpStep {
  /** The size of the jump (negative jumps go back); null is drawn as a question mark. */
  delta: number | null;
  /** Where the jump lands; null is drawn as a question mark. */
  to: Hidden;
}

export interface TickMarker {
  value: number;
  /** `?` draws a question mark above the marker; `value` writes the number. */
  label: 'value' | '?';
}

export type B57Visual =
  | B8Visual
  /** A whole on top and its parts below (equal parts when `equal`). */
  | { kind: 'partWhole'; whole: Hidden; parts: Hidden[]; equal?: boolean }
  /** Two quantities (the greater first) with an arc between them labelled with their difference. */
  | { kind: 'difference'; big: Hidden; small: Hidden; diff: Hidden }
  /** Two ten frames: `a` counters in the first, `b` in the second. */
  | { kind: 'tenFrames'; a: number; b: number }
  /** An empty number line: points evenly spaced, jumps drawn as arcs with their size. */
  | { kind: 'jumps'; start: number; steps: JumpStep[] }
  /** A number line with ticks every `step`, bold marks every `major`, some labelled numbers, an optional marker and boxes. */
  | { kind: 'ticks'; from: number; to: number; step: number; major: number; labels: number[]; marker: TickMarker | null; boxes: number[] }
  /** Containers with dots in them (train cars, shelves), one entry per container. */
  | { kind: 'groups'; container: 'car' | 'shelf' | 'box'; groups: number[] }
  /** Several labelled sets of containers, for choosing which one fits a rule. */
  | { kind: 'groupSets'; container: 'car' | 'shelf' | 'box'; sets: { letter: string; groups: number[] }[] }
  /** Dots in rows and columns. */
  | { kind: 'array'; rows: number; cols: number }
  /** A ruler from 0 to `max`; an object from `from` to `to` (when one of them is null only the other mark is shown). */
  | { kind: 'ruler'; from: number | null; to: number | null; max: number; labelEvery: number }
  /** Bars of different lengths with their object names (keys under `grade2Length.items`). */
  | { kind: 'bars'; bars: { key: string; length: number }[] }
  /** A path of segments one after the other, with the length of each and the total. */
  | { kind: 'path'; segments: Hidden[]; total: Hidden }
  | { kind: 'clock'; hour: number; minute: number }
  /** A digital clock showing a 24-hour time. */
  | { kind: 'digital'; hour: number; minute: number }
  /** Events with their times: a small clock face (`face`) or a 24-hour digital time. */
  | { kind: 'events'; face: boolean; items: { key: string; hour: number; minute: number }[] }
  /** A start and an end time shown as digital clocks, the end may be hidden. */
  | { kind: 'digitalPair'; start: { hour: number; minute: number }; end: { hour: number; minute: number } | null };

/**
 * How an option is drawn: as written, a letter, a term, a clock face, an i18n word
 * (`optionKeyPrefix` + option), a duration (`2.5` hours), an interval of tens (`70-80`) or a time with its part of the day (`7:00|evening`).
 */
export type B57OptionMode = 'text' | 'letter' | 'term' | 'clock' | 'key' | 'duration' | 'interval' | 'dayTime';

export interface B57Payload {
  promptKey: string;
  /** A string starting with `i18n:` is translated before use. */
  promptParams?: Record<string, string | number>;
  /** An expression shown large and left to right. */
  math?: string;
  visual: B57Visual;
  response: 'choice' | 'entry';
  optionMode: B57OptionMode;
  /** With optionMode `key`: the i18n prefix the option is appended to. */
  optionKeyPrefix?: string;
  /** Short hint after a wrong answer; it never states the answer. */
  explainKey: string;
  explainParams?: Record<string, string | number>;
  /** A short word after the typed answer (`cm`). */
  entryUnit?: 'cm';
}
