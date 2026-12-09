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
  add,
  cmp,
  distance,
  eq,
  formatRational,
  isInteger,
  isPerfectSquare,
  mul,
  neg,
  parseRational,
  rat,
  sameSet,
  sign,
  sortAscending,
  sub,
  uniqueValues,
  type NumberStyle,
  type Rational,
} from './rational';
import { isWithinTolerance, type LabelPlan, type LineScale } from './numberLineModel';
import { parseAbbreviated, samePermutation, sameSequence, sumOf, type Sign } from './expression';
import { solveLinear, type LinearEquation } from './reasoning';
import {
  UNDEFINED,
  evaluate,
  isUndefined,
  literalsOf,
  operatorsOf,
  parseExpr,
  parsePathKey,
  contains,
  type Node,
  type Op,
  type Undefined,
} from './exprTree';
import { UNDEFINED_ANSWER, checkFinalAnswer, isReady, whyNotReady } from './exprSolver';
import { diagnoseAlg, type AlgExprResponse } from './algebra/algExpr';
import { parseAlgebra } from './algebra/algParse';
import { polyEquals, polyOf } from './algebra/poly';
import {
  decodePoints,
  diagnoseShape,
  samePointSet,
  satisfiesPoint,
  swapPt,
  uniquePoints,
  type PlaneFigure,
  type PointRule,
  type Pt,
  type ShapeProblem,
  type ShapeRule,
} from './plane/planeModel';

import type { AngleFigure } from './angles/angleModel';
import type { PolyFigure } from './polygons/polyModel';
import type { SolidFigure } from './solids/solidModel';

export type { AlgExprResponse };

/** Points the student gives: one point meeting a rule, every point meeting it, or the ordered vertices of a shape. */
export interface PointsResponse {
  type: 'points';
  mode: 'one' | 'set' | 'list' | 'many';
  /** `one`: any point meeting this rule is right. `many`: every one of `count` different points must meet it. */
  rule?: PointRule;
  /** `set`: this is the complete set (the order never matters). */
  solutions?: Pt[];
  /** `list`: the points, in order, form a shape meeting this rule. */
  shape?: ShapeRule;
  /** `list`: how many vertices to give. `many`: how many different points to give. */
  count?: number;
  /** One right answer, for the explanation and for tests. */
  example: Pt[];
  /** Offer to place the point by tapping the plane (mode `one`). */
  tap?: boolean;
}

/** Choose every statement that is true (or every item that fits). */
export interface MultiResponse {
  type: 'multi';
  options: ChoiceOption[];
  correctIds: string[];
}

export const encodeMulti = (ids: string[]): string => [...ids].sort().join(',');

/** A drawing a question carries: a growing dot pattern (fixed and growing parts) or a rectangle split into parts. */
export type AlgFigure =
  | {
      kind: 'dots';
      /** The number of the first stage shown (stages are numbered from here, and the question says so). */
      first: number;
      stages: { cells: [number, number, 'fixed' | 'grow'][] }[];
    }
  | { kind: 'rect'; height: string; parts: { label: string; width: number }[] };

export type SignedUnit =
  | 'numberLine'
  | 'absolute'
  | 'opposite'
  | 'addition'
  | 'subtraction'
  | 'notation'
  | 'review'
  | 'multiplication'
  | 'division'
  | 'fourOperations'
  | 'precedence'
  | 'mulDivReview'
  | 'powers'
  | 'roots'
  | 'algVariable'
  | 'algWords'
  | 'algPatterns'
  | 'algSubstitution'
  | 'algEquality'
  | 'coordSegments'
  | 'coordPerimArea'
  | 'coordQuadrants'
  | 'coordReading'
  | 'angleSum'
  | 'angleBisector'
  | 'angleLinear'
  | 'angleVertical'
  | 'angleReview'
  | 'triEquilateral'
  | 'triIsosceles'
  | 'triAngleSum'
  | 'quadAngleSum'
  | 'triReview'
  | 'transCongruent'
  | 'transTranslate'
  | 'transReflect'
  | 'transRotate'
  | 'transReview'
  | 'paRect'
  | 'paRightTri'
  | 'paTri'
  | 'paDiag'
  | 'paReview'
  | 'cbSolid'
  | 'cbNet'
  | 'cbSurface'
  | 'cbVolume'
  | 'cbReview';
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
  /** A positive rational whose numerator and denominator are both perfect squares (4, 9/16, 0.25). */
  | { kind: 'perfectSquare' }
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
    case 'perfectSquare':
      return sign(value) > 0 && isPerfectSquare(value);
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
  /** Draws the option as an expression tree (real fraction bars); `label` stays its plain-text identity. */
  tree?: Node;
  /** Translated label, for words ("True", "No solution"). */
  labelKey?: string;
  /** Values interpolated into the translated label (a phrase such as "{{a}} more than {{v}}"). */
  labelValues?: Record<string, string | number>;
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

/** One term whose resulting sign the student decides. `shown` is the term as written; `magnitude` is |term|. */
export interface SignSlot {
  shown: string;
  magnitude: Rational;
}

/** A cell of a grid / pyramid / path puzzle. Given cells are fixed; the others are typed in. */
export interface PuzzleCell {
  id: string;
  given?: Rational;
}

/** What sits in one position of a puzzle row: a cell, or fixed text (an operator, a total, an arrow). */
export type PuzzleItem = { cell: string } | { text: string };

/** A value the student can pick from a bank. */
export interface BankTile {
  id: string;
  value: Rational;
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
  | { type: 'table'; rows: TableRowSpec[]; style: NumberStyle }
  /**
   * Choose a `+` or `-` for each term. With `expected` this is a rewrite (each
   * resulting sign is checked, not just the total); with `targetSum` any
   * choice of signs that reaches the target is accepted.
   */
  | { type: 'signs'; slots: SignSlot[]; expected?: Sign[]; targetSum?: Rational; style: NumberStyle }
  /** Type an abbreviated expression. The ordered term sequence is what is graded, never only the total. */
  | { type: 'expression'; terms: Rational[]; order: 'sequence' | 'permutation'; style: NumberStyle }
  /**
   * Build a bracketed form of an abbreviated sequence: for each term pick the
   * operation sign (not for the first) and the sign inside the brackets. Any
   * pair whose combination gives the term's sign is accepted.
   */
  | { type: 'build'; terms: Rational[]; style: NumberStyle }
  /** Fill in the blank cells of a puzzle. Correct when every equation holds. */
  | {
      type: 'cells';
      cells: PuzzleCell[];
      rows: PuzzleItem[][];
      equations: LinearEquation[];
      align?: 'start' | 'center';
      style: NumberStyle;
    }
  /** Pick tiles from a bank so that they sum to the target. */
  | { type: 'bank'; tiles: BankTile[]; target: Rational; count?: number; style: NumberStyle }
  /** Tap the operation that may be done next. Every ready operation is correct (independent groups). */
  | { type: 'pickOp'; tree: Node }
  /** Evaluate the whole expression: step by step with the solver, or by typing only the final answer (or "undefined"). */
  | { type: 'solve'; tree: Node; guided: boolean; style: NumberStyle }
  | OpenResponse
  | TypedExprResponse
  | AlgExprResponse
  | PointsResponse
  | MultiResponse;

/** One comparison between two expressions of the open task's unknowns, e.g. `a × b × c = -24`. */
export interface OpenCondition {
  left: Node;
  cmp: '<' | '<=' | '=' | '>=' | '>' | '!=';
  right: Node;
}

export type OpenResponse = {
  type: 'open';
  /** The unknowns the student supplies, in the order of the entry fields. */
  vars: string[];
  /** Per-unknown requirement (parallel to `vars`). */
  domains?: Constraint[];
  /** The numbers must all differ. */
  distinct?: boolean;
  /** How many of the numbers may be negative. */
  negatives?: { min?: number; max?: number };
  /** `true`: every condition must hold. `false`: a counterexample — the conditions must all be defined and NOT all hold. */
  holds: boolean;
  conditions: OpenCondition[];
  style: NumberStyle;
  /** One valid answer, for the explanation and for tests; any answer meeting the conditions is accepted. */
  example: Rational[];
};

/** A short expression typed by the student from given numbers and operations. */
export type TypedExprResponse = {
  type: 'typedExpr';
  /** Each of these numbers must be used exactly once. */
  numbers: Rational[];
  /** The only operations that may be used. */
  ops: Op[];
  target: Rational;
  style: NumberStyle;
  example: string;
};

/** A known wrong answer and the explanation that addresses the idea behind it. */
export interface Trap {
  /** Canonical answer text: a choice id, a formatted number, or the encoded set/order. */
  answer: string;
  messageKey: string;
  values?: Record<string, string | number>;
}

/** One cell of a story table: plain maths text (`+200`, `400`), or a translated word (`deposit`, `Day 2`). */
export interface StoryCell {
  text?: string;
  key?: string;
  values?: Record<string, string | number>;
}

/** A small table a word problem carries (bank days, shop profits). Heads are translation keys. */
export interface StoryLedger {
  heads: string[];
  rows: StoryCell[][];
}

export interface SignedQuestion {
  id: string;
  unit: SignedUnit;
  /** Stable machine name of the question family, for coverage tests and reports. */
  family: string;
  difficulty: SignedDifficulty;
  promptKey: string;
  promptValues?: Record<string, string | number>;
  /** Phrases translated on their own and placed into the prompt (`{{phrase}}`): a sentence such as "twice the sum of x and 3". */
  promptRefs?: Record<string, { key: string; values?: Record<string, string | number> }>;
  /** Maths shown under the prompt, rendered LTR (`|-7| = ?`, `-8 □ -3`). */
  expression?: string;
  /** A counter model: positive and negative counters (a zero pair is one of each). */
  counters?: { positive: number; negative: number; caption?: string };
  line?: LineSpec;
  /** A table the story refers to (bank movements by day, profit and loss of two shops). */
  ledger?: StoryLedger;
  /** The expression as a tree, drawn with real fraction bars and brackets (and tappable for `pickOp`/`solve`). */
  tree?: Node;
  /** A dot pattern or a rectangle (algebra units). */
  figure?: AlgFigure;
  /** A coordinate plane with points, segments and shapes (coordinate units). */
  plane?: PlaneFigure;
  /** An angle diagram built from the semantic ray model (angle units). */
  angle?: AngleFigure;
  /** A triangle or quadrilateral drawn from real coordinates (G7A-09 units). */
  poly?: PolyFigure;
  /** A cuboid, a stack of unit cubes or nets, drawn from the 3D model (G7A-12 units). */
  solid?: SolidFigure;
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

// --- answers for the add/subtract response types -----------------------------------------------

/** Sign answers are the chosen signs joined: `+-+`. */
export const encodeSigns = (signs: Sign[]): string => signs.join('');

export function decodeSigns(answer: string, count: number): Sign[] | null {
  if (answer.length !== count || !/^[+-]+$/.test(answer)) return null;
  return answer.split('') as Sign[];
}

/** A built form is a list of `[operation, operandSign]`; the first term has no operation (`null`). */
export type BuildEntry = [Sign | null, Sign];
export const encodeBuild = (entries: BuildEntry[]): string => JSON.stringify(entries);

export function decodeBuild(answer: string, count: number): BuildEntry[] | null {
  try {
    const parsed: unknown = JSON.parse(answer);
    if (!Array.isArray(parsed) || parsed.length !== count) return null;
    for (const [index, entry] of parsed.entries()) {
      if (!Array.isArray(entry) || entry.length !== 2) return null;
      const [op, operand] = entry as [unknown, unknown];
      if (operand !== '+' && operand !== '-') return null;
      if (index === 0 ? op !== null : op !== '+' && op !== '-') return null;
    }
    return parsed as BuildEntry[];
  } catch {
    return null;
  }
}

export const encodeCells = (values: Record<string, string>): string => JSON.stringify(values);

export function decodeCells(answer: string): Record<string, Rational> | null {
  try {
    const parsed: unknown = JSON.parse(answer);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const values: Record<string, Rational> = {};
    for (const [id, text] of Object.entries(parsed as Record<string, unknown>)) {
      const value = typeof text === 'string' ? parseRational(text) : null;
      if (!value) return null;
      values[id] = value;
    }
    return values;
  } catch {
    return null;
  }
}

export const encodeBank = (ids: string[]): string => ids.join(',');

/** The unknown (non-given) cell ids of a puzzle. */
export const blankCellIds = (cells: PuzzleCell[]): string[] => cells.filter((cell) => cell.given === undefined).map((cell) => cell.id);

/** Does every equation hold for this assignment of the blank cells? */
export function puzzleHolds(spec: Extract<ResponseSpec, { type: 'cells' }>, values: Record<string, Rational>): boolean {
  const known: Record<string, Rational> = {};
  for (const cell of spec.cells) {
    const value = cell.given ?? values[cell.id];
    if (!value) return false;
    known[cell.id] = value;
  }
  return spec.equations.every((equation) => {
    let total = rat(0);
    for (const { id, coef } of equation.terms) total = add(total, mul(rat(coef), known[id]));
    return eq(total, equation.equals);
  });
}

/** Every subset of the bank that is a legal answer (used by tests and by feedback). */
export function bankSolutions(spec: Extract<ResponseSpec, { type: 'bank' }>): string[][] {
  const out: string[][] = [];
  const { tiles } = spec;
  for (let mask = 1; mask < 1 << tiles.length; mask += 1) {
    const chosen = tiles.filter((_, index) => mask & (1 << index));
    if (spec.count !== undefined && chosen.length !== spec.count) continue;
    if (eq(sumOf(chosen.map((tile) => tile.value)), spec.target)) out.push(chosen.map((tile) => tile.id));
  }
  return out;
}

/** How many solutions a puzzle has (1 = a well-posed puzzle). */
export function puzzleSolutionKind(spec: Extract<ResponseSpec, { type: 'cells' }>) {
  const blanks = blankCellIds(spec.cells);
  const equations: LinearEquation[] = spec.equations.map((equation) => {
    let equals = equation.equals;
    const terms: LinearEquation['terms'] = [];
    for (const term of equation.terms) {
      const given = spec.cells.find((cell) => cell.id === term.id)?.given;
      if (given !== undefined) equals = sub(equals, mul(rat(term.coef), given));
      else terms.push(term);
    }
    return { terms, equals };
  });
  return solveLinear(equations, blanks);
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
    case 'signs': {
      const chosen = decodeSigns(answer, spec.slots.length);
      if (!chosen) return false;
      if (spec.expected) return chosen.every((sgn, index) => sgn === spec.expected![index]);
      if (!spec.targetSum) return false;
      const total = sumOf(spec.slots.map((slot, index) => (chosen[index] === '-' ? neg(slot.magnitude) : slot.magnitude)));
      return eq(total, spec.targetSum);
    }
    case 'expression': {
      const parsed = parseAbbreviated(answer);
      if (!parsed.ok) return false;
      return spec.order === 'sequence' ? sameSequence(parsed.terms, spec.terms) : samePermutation(parsed.terms, spec.terms);
    }
    case 'build': {
      const entries = decodeBuild(answer, spec.terms.length);
      if (!entries) return false;
      return entries.every(([op, operand], index) => {
        const value = operand === '-' ? neg(abs(spec.terms[index])) : abs(spec.terms[index]);
        const contributed = op === '-' ? neg(value) : value;
        return eq(contributed, spec.terms[index]);
      });
    }
    case 'cells': {
      const values = decodeCells(answer);
      return values !== null && blankCellIds(spec.cells).every((id) => values[id] !== undefined) && puzzleHolds(spec, values);
    }
    case 'bank': {
      const ids = answer.split(',').filter(Boolean);
      if (ids.length === 0 || new Set(ids).size !== ids.length) return false;
      const chosen: Rational[] = [];
      for (const id of ids) {
        const tile = spec.tiles.find((candidate) => candidate.id === id);
        if (!tile) return false;
        chosen.push(tile.value);
      }
      if (spec.count !== undefined && chosen.length !== spec.count) return false;
      return eq(sumOf(chosen), spec.target);
    }
    case 'pickOp': {
      const path = parsePathKey(answer);
      return path !== null && isReady(spec.tree, path);
    }
    case 'solve':
      return checkFinalAnswer(spec.tree, answer);
    case 'open': {
      const values = decodeSet(answer);
      return values !== null && values !== 'none' && diagnoseOpen(spec, values) === null;
    }
    case 'typedExpr':
      return diagnoseTyped(spec, answer) === null;
    case 'algExpr':
      return diagnoseAlg(spec, answer) === null;
    case 'points':
      return diagnosePoints(spec, answer) === null;
    case 'multi': {
      const chosen = answer.split(',').filter(Boolean);
      return new Set(chosen).size === chosen.length && chosen.length === spec.correctIds.length && chosen.every((id) => spec.correctIds.includes(id));
    }
  }
}

export type PointsProblem = 'unreadable' | 'count' | 'rule' | 'missing' | 'extra' | 'wrongSet' | ShapeProblem;

/** `null` when the points answer the task; otherwise the first thing wrong. */
export function diagnosePoints(spec: PointsResponse, answer: string): PointsProblem | null {
  const points = decodePoints(answer);
  if (!points) return 'unreadable';
  if (spec.mode === 'one') return points.length === 1 && spec.rule && satisfiesPoint(points[0], spec.rule) ? null : points.length === 1 ? 'rule' : 'count';
  if (spec.mode === 'set') {
    const wanted = spec.solutions ?? [];
    if (points.length === 0) return 'count';
    if (samePointSet(points, wanted)) return null;
    const given = uniquePoints(points);
    const inWanted = given.filter((p) => wanted.some((q) => satisfiesPoint(p, { kind: 'is', points: [q] })));
    if (inWanted.length === given.length) return 'missing';
    return inWanted.length === wanted.length ? 'extra' : 'wrongSet';
  }
  if (points.length !== (spec.count ?? 4)) return 'count';
  if (spec.mode === 'many') {
    if (uniquePoints(points).length !== points.length) return 'duplicate';
    return spec.rule && points.every((p) => satisfiesPoint(p, spec.rule!)) ? null : 'rule';
  }
  return diagnoseShape(spec.shape!, points);
}

// --- open tasks and typed expressions -------------------------------------------------------------

export type OpenProblem = 'count' | 'domain' | 'distinct' | 'negatives' | 'undefined' | 'condition';

function conditionHolds(condition: OpenCondition, env: Record<string, Rational>): boolean | null {
  const left = evaluate(condition.left, env);
  const right = evaluate(condition.right, env);
  if (isUndefined(left) !== isUndefined(right) && (condition.cmp === '=' || condition.cmp === '!=')) {
    // The square root of a rational that is not a perfect square is irrational, so it can never equal a rational number.
    const missing = isUndefined(left) ? left : (right as Undefined);
    if (missing.reason === 'notExact') return condition.cmp === '!=';
  }
  if (isUndefined(left) || isUndefined(right)) return null;
  const c = cmp(left, right);
  switch (condition.cmp) {
    case '<':
      return c < 0;
    case '<=':
      return c <= 0;
    case '=':
      return c === 0;
    case '>=':
      return c >= 0;
    case '>':
      return c > 0;
    case '!=':
      return c !== 0;
  }
}

/** `null` when the numbers answer the open task; otherwise the first thing wrong with them. */
export function diagnoseOpen(spec: OpenResponse, values: Rational[]): OpenProblem | null {
  if (values.length !== spec.vars.length) return 'count';
  if (spec.domains && !values.every((value, index) => !spec.domains![index] || satisfies(value, spec.domains![index]))) return 'domain';
  if (spec.distinct && uniqueValues(values).length !== values.length) return 'distinct';
  const negatives = values.filter((value) => sign(value) < 0).length;
  if (spec.negatives?.min !== undefined && negatives < spec.negatives.min) return 'negatives';
  if (spec.negatives?.max !== undefined && negatives > spec.negatives.max) return 'negatives';
  const env = Object.fromEntries(spec.vars.map((name, index) => [name, values[index]]));
  const results = spec.conditions.map((condition) => conditionHolds(condition, env));
  if (results.some((result) => result === null)) return 'undefined';
  const all = results.every((result) => result === true);
  return all === spec.holds ? null : 'condition';
}

export type TypedProblem = 'empty' | 'syntax' | 'brackets' | 'notAllowed' | 'numbers' | 'operators' | 'value' | 'undefined';

/** `null` when the typed expression uses exactly the given numbers, only allowed operations, and reaches the target. */
export function diagnoseTyped(spec: TypedExprResponse, answer: string): TypedProblem | null {
  const parsed = parseExpr(answer);
  if (!parsed.ok) return parsed.problem === 'number' ? 'syntax' : parsed.problem;
  const { node } = parsed;
  if (contains(node, 'neg') || contains(node, 'var') || contains(node, 'abs') || contains(node, 'frac') || contains(node, 'pow') || contains(node, 'sqrt')) return 'notAllowed';
  const used = literalsOf(node);
  const rest = [...spec.numbers];
  for (const value of used) {
    const at = rest.findIndex((candidate) => eq(candidate, value));
    if (at < 0) return 'numbers';
    rest.splice(at, 1);
  }
  if (rest.length > 0) return 'numbers';
  if (operatorsOf(node).some((op) => !spec.ops.includes(op))) return 'operators';
  const value = evaluate(node);
  if (isUndefined(value)) return 'undefined';
  return eq(value, spec.target) ? null : 'value';
}

/** The result of reading an expression with no precedence at all: every chain strictly left to right. */
export function naiveValue(node: Node): Rational | typeof UNDEFINED {
  const operands: Node[] = [];
  const ops: Op[] = [];
  const walk = (current: Node): void => {
    if (current.kind === 'bin') {
      walk(current.left);
      ops.push(current.op);
      walk(current.right);
    } else {
      operands.push(current);
    }
  };
  walk(node);
  const read = (operand: Node): Rational | typeof UNDEFINED => {
    switch (operand.kind) {
      case 'group':
        return naiveValue(operand.arg);
      case 'neg': {
        const inner = naiveValue(operand.arg);
        return isUndefined(inner) ? inner : neg(inner);
      }
      case 'frac': {
        const top = naiveValue(operand.num);
        const bottom = naiveValue(operand.den);
        const v = isUndefined(top) || isUndefined(bottom) ? UNDEFINED : evaluate({ kind: 'frac', num: { kind: 'num', value: top }, den: { kind: 'num', value: bottom } });
        return v;
      }
      default:
        return evaluate(operand);
    }
  };
  let total = read(operands[0]);
  ops.forEach((op, index) => {
    const right = read(operands[index + 1]);
    total = isUndefined(total) || isUndefined(right) ? UNDEFINED : evaluate({ kind: 'bin', op, left: { kind: 'num', value: total }, right: { kind: 'num', value: right } });
  });
  return total;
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

/** The feedback for tapping an operation that is not ready; the two reasons only powers and roots have live in the powers copy. */
export const pickReasonKey = (reason: string): string =>
  reason === 'powerFirst' || reason === 'radicand' ? `signedFoundation.powers.misconception.pick.${reason}` : `signedFoundation.precedence.misconception.pick.${reason}`;

/**
 * The explanation key for a recognised wrong idea, or `null`. Checks the
 * question's own declared traps first, then the generic ones every question
 * of a kind shares (a partial solution set, a reversed order).
 */
export function findMisconception(
  question: SignedQuestion,
  answer: string,
): { key: string; values?: Record<string, string | number> } | null {
  if (question.response.type === 'algExpr') return algMisconception(question, question.response, answer);
  if (question.response.type === 'points') return pointsMisconception(question, question.response, answer);
  if (question.response.type === 'multi') {
    const declared = question.traps?.find((trap) => trap.answer === encodeMulti(answer.split(',').filter(Boolean)));
    if (declared) return { key: declared.messageKey, values: declared.values };
    const chosen = answer.split(',').filter(Boolean);
    const right = question.response.correctIds;
    if (chosen.every((id) => right.includes(id)) && chosen.length < right.length) return { key: 'coordUnit.fb.multiMissing' };
    if (right.every((id) => chosen.includes(id)) && chosen.length > right.length) return { key: 'coordUnit.fb.multiExtra' };
    return null;
  }
  const normalised = normaliseForTraps(question.response, answer);
  // A pair is two numbers in either order, written however the student typed them.
  const response = question.response;
  const pair = response.type === 'pair' ? decodePair(answer) : null;
  const pairStyle: NumberStyle = response.type === 'pair' ? response.style : 'auto';
  const candidates = pair ? [encodePair(pair[0], pair[1], pairStyle), encodePair(pair[1], pair[0], pairStyle)] : [normalised];
  const declared = question.traps?.find((trap) => candidates.includes(trap.answer));
  if (declared) return { key: declared.messageKey, values: declared.values };

  const spec = question.response;
  if (spec.type === 'pickOp') {
    const path = parsePathKey(answer);
    if (path === null || isReady(spec.tree, path)) return null;
    return { key: pickReasonKey(whyNotReady(spec.tree, path)) };
  }
  if (spec.type === 'solve') {
    if (gradeAnswer(question, answer)) return null;
    const expected = evaluate(spec.tree);
    const typed = answer.trim().toLowerCase() === UNDEFINED_ANSWER ? null : parseRational(answer);
    if (isUndefined(expected)) return typed ? { key: 'signedFoundation.precedence.misconception.shouldBeUndefined' } : null;
    if (answer.trim().toLowerCase() === UNDEFINED_ANSWER) return { key: 'signedFoundation.precedence.misconception.notUndefined' };
    if (!typed) return { key: 'signedFoundation.precedence.misconception.unreadable' };
    if (eq(typed, neg(expected))) return { key: 'signedFoundation.precedence.misconception.signSlip' };
    const naive = naiveValue(spec.tree);
    if (!isUndefined(naive) && eq(naive, typed)) return { key: 'signedFoundation.precedence.misconception.ignoredPrecedence' };
    return null;
  }
  if (spec.type === 'open') {
    const values = decodeSet(answer);
    if (values === null || values === 'none') return { key: 'signedFoundation.signedMulDiv.open.count' };
    const problem = diagnoseOpen(spec, values);
    if (problem === 'condition' && question.unit === 'algEquality') {
      // A counterexample task: the typed input made both expressions equal.
      const env = Object.fromEntries(spec.vars.map((name, index) => [name, values[index]]));
      const same = evaluate(spec.conditions[0].left, env);
      return { key: 'algebraUnit.fb.notCounter', values: { at: spec.vars.map((name, index) => `${name} = ${formatRational(values[index])}`).join(', ').replace(/-/g, '−'), v: isUndefined(same) ? '?' : formatRational(same) } };
    }
    if (problem === 'undefined' && spec.conditions.some((condition) => contains(condition.left, 'sqrt') || contains(condition.right, 'sqrt'))) {
      return { key: 'signedFoundation.powers.open.undefinedRoot' };
    }
    return problem ? { key: `signedFoundation.signedMulDiv.open.${problem}` } : null;
  }
  if (spec.type === 'typedExpr') {
    const problem = diagnoseTyped(spec, answer);
    return problem ? { key: `signedFoundation.precedence.misconception.typed.${problem}` } : null;
  }
  if (spec.type === 'expression') {
    const parsed = parseAbbreviated(answer);
    if (!parsed.ok) return { key: `signedFoundation.misconception.parse.${parsed.problem}` };
    if (eq(sumOf(parsed.terms), sumOf(spec.terms))) return { key: 'signedFoundation.misconception.rewriteTotalOnly' };
  }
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

/** Feedback for typed or tapped points: swapped x and y, a missing or extra point, or what is wrong with a shape. */
function pointsMisconception(question: SignedQuestion, spec: PointsResponse, answer: string): { key: string; values?: Record<string, string | number> } | null {
  const declared = question.traps?.find((trap) => trap.answer === answer);
  if (declared) return { key: declared.messageKey, values: declared.values };
  const problem = diagnosePoints(spec, answer);
  if (!problem) return null;
  const points = decodePoints(answer);
  if (problem === 'unreadable' || !points) return { key: 'coordUnit.fb.unreadable' };
  if (spec.mode === 'one' && problem === 'rule' && spec.rule && satisfiesPoint(swapPt(points[0]), spec.rule)) return { key: 'coordUnit.fb.swapped' };
  if (spec.mode === 'many' && problem === 'rule' && spec.rule && points.every((p) => satisfiesPoint(swapPt(p), spec.rule!))) return { key: 'coordUnit.fb.swapped' };
  if (spec.mode === 'set' && points.length > 0 && !(problem === 'missing' || problem === 'extra') && points.every((p) => satisfiesPoint(swapPt(p), { kind: 'is', points: spec.solutions ?? [] }))) {
    return { key: 'coordUnit.fb.swapped' };
  }
  return { key: `coordUnit.fb.points.${problem}` };
}

/**
 * Feedback for a typed algebraic expression. A declared trap matches by
 * equivalence (so `3 + x` is recognised as `x + 3`); otherwise the message
 * says what is wrong with the text, or names an input where it differs from
 * the target.
 */
function algMisconception(question: SignedQuestion, spec: AlgExprResponse, answer: string): { key: string; values?: Record<string, string | number> } | null {
  const mine = parseAlgebra(answer, spec.vars);
  if (mine.ok) {
    const mineResult = polyOf(mine.node);
    for (const trap of question.traps ?? []) {
      const theirs = parseAlgebra(trap.answer, spec.vars);
      const theirsResult = theirs.ok ? polyOf(theirs.node) : null;
      if (mineResult.ok && theirsResult?.ok && polyEquals(mineResult.poly, theirsResult.poly)) return { key: trap.messageKey, values: trap.values };
    }
  }
  const diagnosis = diagnoseAlg(spec, answer);
  if (!diagnosis) return null;
  const base = 'algebraUnit.fb';
  switch (diagnosis.problem) {
    case 'notEquivalent':
      return diagnosis.counter
        ? { key: `${base}.notEquivalent`, values: { at: diagnosis.counter.label, yours: diagnosis.counter.yours, target: diagnosis.counter.target } }
        : { key: `${base}.notEquivalentNoWitness` };
    case 'notMatching':
      return { key: `${base}.notMatching`, values: { at: diagnosis.miss!.at, yours: diagnosis.miss!.yours, target: diagnosis.miss!.target } };
    case 'unknownVariable':
      return { key: `${base}.unknownVariable`, values: { letter: diagnosis.detail ?? '?', allowed: spec.vars.join(', ') } };
    case 'degree':
      return { key: `${base}.degree`, values: { max: diagnosis.detail ?? '2' } };
    default:
      return { key: `${base}.${diagnosis.problem}` };
  }
}

/** Display text for the right answer when a question has several: the first. */
export function describeNumeric(spec: Extract<ResponseSpec, { type: 'numeric' }>): string {
  return formatRational(spec.example, spec.style);
}
