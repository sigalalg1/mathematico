/**
 * The shared question model for the Signed Numbers units.
 *
 * A question is plain, serialisable data: what to show (`line`, `expression`),
 * how the student answers (`response`) and what counts as correct. Nothing in
 * here is a function, so a generated question can be compared, logged and
 * replayed from a seed. Grading lives in `gradeAnswer`, which reads the data —
 * validation is mathematical (exact rationals, constraint predicates, set
 * equality), never a string comparison against one canonical answer.
 */
import {
  abs,
  cmp,
  distance,
  eq,
  formatRational,
  isInteger,
  neg,
  parseRational,
  sameSet,
  sign,
  sortAscending,
  uniqueValues,
  type NumberStyle,
  type Rational,
} from './rational';
import { isWithinTolerance, type LabelPlan, type LineScale } from './numberLineModel';

export type SignedUnit = 'numberLine' | 'absolute' | 'opposite';
export type SignedDifficulty = 'basic' | 'intermediate' | 'advanced';

// --- constraints ------------------------------------------------------------

/** A declarative property of one number; "find a number such that…". */
export type Constraint =
  | { kind: 'equals'; values: Rational[] }
  | { kind: 'sign'; sign: 'positive' | 'negative' | 'nonnegative' | 'nonpositive' }
  | { kind: 'between'; low: Rational; high: Rational; inclusive?: boolean }
  | { kind: 'absLess'; bound: Rational; inclusive?: boolean }
  | { kind: 'absGreater'; bound: Rational; inclusive?: boolean }
  | { kind: 'absEquals'; value: Rational }
  | { kind: 'distanceFrom'; center: Rational; distance: Rational }
  | { kind: 'integer' }
  | { kind: 'equalsOwnAbs' }
  | { kind: 'not'; of: Constraint }
  | { kind: 'all'; of: Constraint[] };

export function satisfies(value: Rational, constraint: Constraint): boolean {
  switch (constraint.kind) {
    case 'equals':
      return constraint.values.some((candidate) => eq(candidate, value));
    case 'sign': {
      const s = sign(value);
      if (constraint.sign === 'positive') return s > 0;
      if (constraint.sign === 'negative') return s < 0;
      if (constraint.sign === 'nonnegative') return s >= 0;
      return s <= 0;
    }
    case 'between': {
      const lo = cmp(value, constraint.low);
      const hi = cmp(value, constraint.high);
      return constraint.inclusive ? lo >= 0 && hi <= 0 : lo > 0 && hi < 0;
    }
    case 'absLess':
      return constraint.inclusive ? cmp(abs(value), constraint.bound) <= 0 : cmp(abs(value), constraint.bound) < 0;
    case 'absGreater':
      return constraint.inclusive ? cmp(abs(value), constraint.bound) >= 0 : cmp(abs(value), constraint.bound) > 0;
    case 'absEquals':
      return eq(abs(value), constraint.value);
    case 'distanceFrom':
      return eq(distance(value, constraint.center), constraint.distance);
    case 'integer':
      return isInteger(value);
    case 'equalsOwnAbs':
      return eq(value, abs(value));
    case 'not':
      return !satisfies(value, constraint.of);
    case 'all':
      return constraint.of.every((part) => satisfies(value, part));
  }
}

// --- display of the line a question carries ------------------------------------

export interface LinePoint {
  id: string;
  value: Rational;
  /** Usually a letter ("A") or a short number caption. */
  label: string;
}

/** Something drawn on the line only after the student has answered. */
export type LineAnnotation =
  | { kind: 'span'; from: Rational; to: Rational; label?: string }
  | { kind: 'marker'; value: Rational; label?: string }
  | { kind: 'hop'; from: Rational; to: Rational; label?: string };

export interface LineSpec {
  scale: LineScale;
  /** Defaults to horizontal. Vertical lines grow upward: negatives below, positives above. */
  orientation?: 'horizontal' | 'vertical';
  /** Which ticks carry a number. */
  labels: LabelPlan;
  /** Replaces the printed label at specific tick indices (used for faulty lines and `x`). */
  labelOverrides?: Record<number, string>;
  /** `decimal`/`fraction`/`mixed`/`auto` for printed tick numbers. */
  labelStyle?: NumberStyle;
  /** Draw tick marks at all? `false` leaves just a bare line with its named points. */
  showTicks?: boolean;
  /** Always label zero, even when the plan would not? Defaults to true when zero is a tick. */
  forceZeroLabel?: boolean;
  /** Points that stay visible the whole time (given points, letters). */
  points?: LinePoint[];
  /** Only shown once the question has been answered. */
  reveal?: LineAnnotation[];
}

// --- responses ----------------------------------------------------------------

export interface ChoiceOption {
  id: string;
  /** Verbatim text, rendered as math (`<`, `|-3|`, `-7`). */
  label?: string;
  /** Translated label, for words ("True", "No solution"). */
  labelKey?: string;
}

export interface OrderItem {
  id: string;
  /** What the item looks like to the student. */
  label: string;
  /** The value the item is ordered by (a number, its absolute value, or a hidden position). */
  key: Rational;
}

/** What a pair of numbers must satisfy together. */
export interface PairRelation {
  /** |a - b| must equal this. */
  distance?: Rational;
  /** `true`: a and b must be opposites; `false`: they must NOT be; absent: either. */
  opposites?: boolean;
  /** a and b must be different numbers. */
  different?: boolean;
  /** Each number individually must satisfy this. */
  each?: Constraint;
}

export type TableColumn = 'number' | 'opposite' | 'abs';

export interface TableRowSpec {
  /** The cells the student is given; every other cell is blank. */
  given: Partial<Record<TableColumn, Rational>>;
}

export type ResponseSpec =
  | { type: 'choice'; options: ChoiceOption[]; correctIds: string[] }
  | { type: 'numeric'; accept: Constraint; style: NumberStyle; example: Rational }
  | { type: 'set'; solutions: Rational[]; style: NumberStyle }
  | {
      type: 'place';
      /** The value the question is built around (and the one named in feedback). */
      target: Rational;
      snap: Rational;
      /** Exact placement uses 0; an "about here" question allows some slack, in value units. */
      tolerance: Rational;
      style: NumberStyle;
      /** Open-ended placement: any snapped value meeting this is correct, `target` is just an example. */
      accept?: Constraint;
    }
  /** Two numbers, e.g. "two numbers whose distance is 9". Order does not matter. */
  | { type: 'pair'; relation: PairRelation; style: NumberStyle; example: [Rational, Rational] }
  | { type: 'pickPoint'; correctIds: string[] }
  | { type: 'order'; items: OrderItem[]; direction: 'asc' | 'desc' }
  | { type: 'table'; rows: TableRowSpec[]; style: NumberStyle };

/** A known wrong answer and the explanation that addresses the idea behind it. */
export interface Trap {
  /** Canonical answer text: a choice id, a formatted number, or the encoded set/order. */
  answer: string;
  messageKey: string;
  values?: Record<string, string | number>;
}

export interface SignedQuestion {
  id: string;
  unit: SignedUnit;
  /** Stable machine name of the question family, for coverage tests and reports. */
  family: string;
  difficulty: SignedDifficulty;
  promptKey: string;
  promptValues?: Record<string, string | number>;
  /** Maths shown under the prompt, rendered LTR (`|-7| = ?`, `-8 □ -3`). */
  expression?: string;
  line?: LineSpec;
  response: ResponseSpec;
  /** Short, child-facing explanation shown after an answer. */
  explanationKey: string;
  explanationValues?: Record<string, string | number>;
  /** Worked steps shown beside the explanation, as math strings. */
  steps?: string[];
  traps?: Trap[];
  /** Text shown for the correct answer (feedback and records). */
  answerText: string;
}

// --- answer encoding -----------------------------------------------------------

/** The marker for "this has no solution" inside a `set` or table answer. */
export const NO_SOLUTION = 'none';

export function encodeSet(values: Rational[], style: NumberStyle = 'auto'): string {
  if (values.length === 0) return NO_SOLUTION;
  return JSON.stringify(sortAscending(uniqueValues(values)).map((value) => formatRational(value, style)));
}

export function decodeSet(answer: string): Rational[] | 'none' | null {
  if (answer === NO_SOLUTION) return 'none';
  try {
    const parsed: unknown = JSON.parse(answer);
    if (!Array.isArray(parsed)) return null;
    const values: Rational[] = [];
    for (const entry of parsed) {
      const value = typeof entry === 'string' ? parseRational(entry) : null;
      if (!value) return null;
      values.push(value);
    }
    return values;
  } catch {
    return null;
  }
}

export interface TableAnswerRow {
  cells: Partial<Record<TableColumn, string>>;
  /** The student's claim that no number fits this row. */
  none?: boolean;
}

export function encodeTable(rows: TableAnswerRow[]): string {
  return JSON.stringify(rows);
}

function decodeTable(answer: string): TableAnswerRow[] | null {
  try {
    const parsed: unknown = JSON.parse(answer);
    return Array.isArray(parsed) ? (parsed as TableAnswerRow[]) : null;
  } catch {
    return null;
  }
}

// --- table logic -----------------------------------------------------------------

export interface RowTruth {
  number: Rational;
  opposite: Rational;
  abs: Rational;
}

/**
 * Every complete row consistent with the given cells. Empty when the given
 * absolute value is negative (no number is a negative distance from zero);
 * two rows when only a positive absolute value is given.
 */
export function rowSolutions(given: TableRowSpec['given']): RowTruth[] {
  const make = (n: Rational): RowTruth => ({ number: n, opposite: neg(n), abs: abs(n) });
  if (given.abs && sign(given.abs) < 0) return [];

  let candidates: RowTruth[];
  if (given.number) candidates = [make(given.number)];
  else if (given.opposite) candidates = [make(neg(given.opposite))];
  else if (given.abs) candidates = uniqueRows([make(given.abs), make(neg(given.abs))]);
  else return [];

  return candidates.filter(
    (row) =>
      (!given.number || eq(row.number, given.number)) &&
      (!given.opposite || eq(row.opposite, given.opposite)) &&
      (!given.abs || eq(row.abs, given.abs)),
  );
}

function uniqueRows(rows: RowTruth[]): RowTruth[] {
  return rows.filter((row, index) => rows.findIndex((other) => eq(other.number, row.number)) === index);
}

// --- grading ---------------------------------------------------------------------

export const encodePair = (a: Rational, b: Rational, style: NumberStyle = 'auto'): string =>
  JSON.stringify([formatRational(a, style), formatRational(b, style)]);

export function decodePair(answer: string): [Rational, Rational] | null {
  const decoded = decodeSet(answer);
  return decoded && decoded !== 'none' && decoded.length === 2 ? [decoded[0], decoded[1]] : null;
}

export function satisfiesPair(a: Rational, b: Rational, relation: PairRelation): boolean {
  if (relation.different && eq(a, b)) return false;
  if (relation.distance && !eq(distance(a, b), relation.distance)) return false;
  if (relation.opposites === true && !eq(a, neg(b))) return false;
  if (relation.opposites === false && eq(a, neg(b))) return false;
  if (relation.each && !(satisfies(a, relation.each) && satisfies(b, relation.each))) return false;
  return true;
}

/** Order answers are the item ids joined with commas. */
export const encodeOrder = (ids: string[]): string => ids.join(',');

function gradeOrder(spec: Extract<ResponseSpec, { type: 'order' }>, answer: string): boolean {
  const ids = answer.split(',').filter(Boolean);
  if (ids.length !== spec.items.length || new Set(ids).size !== ids.length) return false;
  const byId = new Map(spec.items.map((item) => [item.id, item]));
  const keys: Rational[] = [];
  for (const id of ids) {
    const item = byId.get(id);
    if (!item) return false;
    keys.push(item.key);
  }
  const expected = sortAscending(spec.items.map((item) => item.key));
  if (spec.direction === 'desc') expected.reverse();
  // Items with equal keys are interchangeable, so compare the keys, not the ids.
  return keys.every((key, index) => eq(key, expected[index]));
}

function gradeTable(spec: Extract<ResponseSpec, { type: 'table' }>, answer: string): boolean {
  const rows = decodeTable(answer);
  if (!rows || rows.length !== spec.rows.length) return false;
  return spec.rows.every((rowSpec, index) => {
    const solutions = rowSolutions(rowSpec.given);
    const row = rows[index];
    if (solutions.length === 0) return row.none === true;
    if (row.none) return false;
    const typed = {
      number: rowSpec.given.number ?? parseRational(row.cells.number ?? ''),
      opposite: rowSpec.given.opposite ?? parseRational(row.cells.opposite ?? ''),
      abs: rowSpec.given.abs ?? parseRational(row.cells.abs ?? ''),
    };
    if (!typed.number || !typed.opposite || !typed.abs) return false;
    return solutions.some(
      (truth) => eq(truth.number, typed.number!) && eq(truth.opposite, typed.opposite!) && eq(truth.abs, typed.abs!),
    );
  });
}

/** Is this answer mathematically correct for the question? */
export function gradeAnswer(question: SignedQuestion, answer: string): boolean {
  const spec = question.response;
  switch (spec.type) {
    case 'choice':
      return spec.correctIds.includes(answer);
    case 'pickPoint':
      return spec.correctIds.includes(answer);
    case 'numeric': {
      const value = parseRational(answer);
      return value !== null && satisfies(value, spec.accept);
    }
    case 'set': {
      const decoded = decodeSet(answer);
      if (decoded === null) return false;
      if (decoded === 'none') return spec.solutions.length === 0;
      return spec.solutions.length > 0 && sameSet(decoded, spec.solutions);
    }
    case 'place': {
      const value = parseRational(answer);
      if (value === null) return false;
      return spec.accept ? satisfies(value, spec.accept) : isWithinTolerance(value, spec.target, spec.tolerance);
    }
    case 'pair': {
      const pair = decodePair(answer);
      return pair !== null && satisfiesPair(pair[0], pair[1], spec.relation);
    }
    case 'order':
      return gradeOrder(spec, answer);
    case 'table':
      return gradeTable(spec, answer);
  }
}

/** Canonical text for an answer, so traps written as `-7` match a typed `-7.0` or `−7`. */
function normaliseForTraps(spec: ResponseSpec, answer: string): string {
  if (spec.type === 'numeric' || spec.type === 'place') {
    const value = parseRational(answer);
    return value ? formatRational(value, spec.style) : answer;
  }
  if (spec.type === 'set') {
    const decoded = decodeSet(answer);
    return decoded && decoded !== 'none' ? encodeSet(decoded, spec.style) : answer;
  }
  return answer;
}

/**
 * The explanation key for a recognised wrong idea, or `null`. Checks the
 * question's own declared traps first, then the generic ones every question
 * of a kind shares (a partial solution set, a reversed order).
 */
export function findMisconception(
  question: SignedQuestion,
  answer: string,
): { key: string; values?: Record<string, string | number> } | null {
  const normalised = normaliseForTraps(question.response, answer);
  // A pair is two numbers in either order, written however the student typed them.
  const response = question.response;
  const pair = response.type === 'pair' ? decodePair(answer) : null;
  const pairStyle: NumberStyle = response.type === 'pair' ? response.style : 'auto';
  const candidates = pair ? [encodePair(pair[0], pair[1], pairStyle), encodePair(pair[1], pair[0], pairStyle)] : [normalised];
  const declared = question.traps?.find((trap) => candidates.includes(trap.answer));
  if (declared) return { key: declared.messageKey, values: declared.values };

  const spec = question.response;
  if (spec.type === 'set' && spec.solutions.length > 0) {
    const decoded = decodeSet(answer);
    if (decoded === 'none') return { key: 'signedFoundation.misconception.noneButThereAre' };
    if (decoded && decoded.length > 0) {
      const wanted = uniqueValues(spec.solutions);
      const given = uniqueValues(decoded);
      const subset = given.every((value) => wanted.some((solution) => eq(solution, value)));
      if (subset && given.length < wanted.length) {
        return { key: 'signedFoundation.misconception.missingSolution' };
      }
    }
  }
  if (spec.type === 'set' && spec.solutions.length === 0 && decodeSet(answer) !== 'none') {
    return { key: 'signedFoundation.misconception.impossibleCondition' };
  }
  if (spec.type === 'order' && !gradeOrder(spec, answer)) {
    const reversed = answer.split(',').reverse().join(',');
    if (gradeOrder(spec, reversed)) return { key: 'signedFoundation.misconception.orderReversed' };
  }
  return null;
}

/** Display text for the right answer when a question has several: the first. */
export function describeNumeric(spec: Extract<ResponseSpec, { type: 'numeric' }>): string {
  return formatRational(spec.example, spec.style);
}
