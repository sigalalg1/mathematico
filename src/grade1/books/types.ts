/**
 * Question model of the Grade 1 "book gaps" module (length, place and direction, mixed groups, build-it tasks,
 * time and tables). The payload carries everything the picture needs, so the drawing and the answer always
 * come from the same numbers.
 */

export type BShape = 'circle' | 'square' | 'triangle' | 'star' | 'diamond' | 'heart';

export interface Pt {
  x: number;
  y: number;
}

export interface BBar {
  /** `a`, `b`, `c`: the label drawn on the strip and the id of the answer option. */
  id: string;
  /** Length in grid units. */
  len: number;
  /** Where the strip starts, in grid units from the left edge. */
  offset: number;
  /** Small tilt in degrees (hard level), the strip is still measured by `len`. */
  tilt: number;
}

export type BUnit = 'clip' | 'cube' | 'step';
export type BDirection = 'up' | 'down' | 'left' | 'right';

export interface BGridStep {
  dir: BDirection;
  n: number;
}

export interface BMixedGroup {
  shape: BShape;
  count: number;
}

export interface BTableRow {
  shape: BShape;
  count: number;
}

export type BVisual =
  | { kind: 'none' }
  /** Strips to compare directly. */
  | { kind: 'bars'; bars: BBar[]; max: number }
  /** A and B are far apart; the strip M is first laid along A, then along B. */
  | { kind: 'via'; lenA: number; lenB: number; tiltB: number; max: number }
  /** A stick and a gap between two posts. */
  | { kind: 'fit'; gap: number; stick: number; max: number }
  /** Strips measured with unit tiles laid end to end. */
  | { kind: 'units'; rows: { id: string; units: number }[]; unit: BUnit }
  /** A crayon lying on a centimetre ruler from `from` to `to`. */
  | { kind: 'ruler'; max: number; from: number; to: number }
  /** A ruler with a movable flag (the child sets it). */
  | { kind: 'rulerMark'; max: number; from: number }
  | { kind: 'placeBox'; where: 'above' | 'below' | 'beside'; side: 'left' | 'right' }
  /** `cells` is row-major, `null` is an empty place. */
  | { kind: 'shelf'; cols: number; rows: number; cells: (BShape | null)[]; focus: number | null }
  | { kind: 'row'; items: BShape[]; focus: number | null; second: number | null }
  | { kind: 'nearFar'; ref: Pt; items: { shape: BShape; at: Pt }[] }
  | { kind: 'gridPath'; cols: number; rows: number; start: { c: number; r: number }; items: { shape: BShape; c: number; r: number }[]; steps: BGridStep[] }
  /** Whole and its two parts (parts are the two kinds of object). `null` = hidden (the question). */
  | { kind: 'mixed'; whole: BMixedGroup[] | null; wholeTotal: number | null; part1: BMixedGroup | null; part2: BMixedGroup | null }
  | { kind: 'scatter'; points: { shape: BShape; at: Pt }[]; target: BShape | null; select: boolean; goal: number | null }
  /** Ten-frames the child fills (`build`) or moves counters between (`make`). */
  | { kind: 'frames'; frames: 1 | 2; mode: 'build' | 'make'; start: [number, number] }
  | { kind: 'clockSet'; ask: 'hour' | 'minute'; hour: number; minute: number }
  | { kind: 'clockPair'; first: { hour: number }; second: { hour: number }; labelled: 'duration' | 'event' }
  | { kind: 'week'; highlight: number | null }
  | { kind: 'table'; rows: BTableRow[]; show: 'number' | 'tally'; focus: number | null };

/** How the child answers. */
export type BResponse = 'choice' | 'rulerStep' | 'clockTap' | 'frames' | 'tapSelect';

/**
 * How the answer options are drawn: a number, a word from `grade1Books.words.*`, a shape, a small group of
 * shapes (`shape:count`) or a quick drawing (`rects:dots` or `rects:dots+more`).
 */
export type BOptionStyle = 'text' | 'word' | 'shape' | 'group' | 'drawing';

export interface BPayload {
  promptKey: string;
  promptParams?: Record<string, string | number>;
  /** An expression or time shown large and left to right. */
  math?: string;
  visual: BVisual;
  response: BResponse;
  optionStyle: BOptionStyle;
  /** Short hint after a wrong answer; it never states the answer. */
  explainKey: string;
  explainParams?: Record<string, string | number>;
}

export type BDifficulty = 'basic' | 'intermediate' | 'hard';
