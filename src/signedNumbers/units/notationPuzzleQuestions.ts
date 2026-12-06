/**
 * Chapter 9 (abbreviated notation): puzzle and reasoning families.
 *
 * Fill-in tasks, solution sets over a stated finite domain, choosing signs to
 * reach a target, grids / pyramids / paths, number banks, always/sometimes/never
 * claims, unknown line positions and real-life stories.
 *
 * Every answer is decided by exact rational arithmetic or by enumeration
 * (solution sets, claims, orderings); nothing here is decided by an ad-hoc
 * rule. Questions are plain data (see ../question.ts).
 */
import { abs, add, cmp, eq, neg, rat, sign, sub, type NumberStyle, type Rational } from '../rational';
import { formatAbbreviated, formatBinary, formatOperand, sumOf, type Sign } from '../expression';
import { possibleSigns, type Fact, type SignOutcome } from '../reasoning';
import {
  bankSolutions,
  encodeSet,
  puzzleSolutionKind,
  type ChoiceOption,
  type PuzzleCell,
  type PuzzleItem,
  type SignedDifficulty,
  type SignedQuestion,
  type Trap,
} from '../question';
import {
  COMPARISON_OPTIONS,
  assertQuestionIsSound,
  comparisonOf,
  makeScale,
  optionsFromLabels,
  pickRandom,
  randomInt,
  randomNonZero,
  shuffle,
  textOf,
  type Random,
} from '../generatorKit';

const PREFIX = 'signedFoundation.notation';
const P = (name: string): string => `${PREFIX}.prompt.${name}`;
const E = (name: string): string => `${PREFIX}.explain.${name}`;
const T = (name: string): string => `${PREFIX}.trap.${name}`;

const t = textOf;
/** A value as an operand: negative numbers in brackets. */
const br = (value: Rational, style: NumberStyle = 'auto'): string => (value.n < 0 ? `(${t(value, style)})` : t(value, style));
/** `+5` / `-8`: a change written with its own sign. */
const sg = (value: Rational, style: NumberStyle = 'auto'): string => (sign(value) > 0 ? `+${t(value, style)}` : t(value, style));
const abbr = (values: Rational[], style: NumberStyle = 'auto'): string => formatAbbreviated(values, style);

const YES_NO_OPTIONS: ChoiceOption[] = [
  { id: 'yes', labelKey: 'signedFoundation.common.yes' },
  { id: 'no', labelKey: 'signedFoundation.common.no' },
];

// --- families per tier ------------------------------------------------------------------

export const PUZZLE_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['fillNumber', 'fillOpSign', 'fillCompare', 'gridMini', 'pathForward', 'bankEasy', 'storyExpr'],
  intermediate: ['fillNumber', 'claimCompare', 'fillSet', 'gridMini', 'pyramid', 'pathReverse', 'bankMulti', 'signsTarget', 'storyResult', 'storyWrite', 'storyTable'],
  advanced: ['fillSet', 'fillCount', 'signsTarget', 'signsPossible', 'pyramid', 'bankZero', 'claimAlways', 'claimCounter', 'claimSignError', 'claimOrder', 'storyStart'],
};

/** Quick direct-answer families (numeric / choice); they work at every tier. */
export const PUZZLE_FLUENCY_FAMILIES: string[] = ['fillNumber', 'fillOpSign', 'fillCompare'];

// --- shared helpers -----------------------------------------------------------------------

interface Ctx {
  random: Random;
  difficulty: SignedDifficulty;
}

type Body = Omit<SignedQuestion, 'id' | 'unit' | 'family' | 'difficulty'>;

type FlavorName = 'int' | 'tenths' | 'halves' | 'quarters';
interface Flavor {
  name: FlavorName;
  style: NumberStyle;
  draw: (random: Random, limit: number) => Rational;
}

const signed = (random: Random, n: number, d: number): Rational => rat(random() < 0.5 ? -n : n, d);

const FLAVORS: Record<FlavorName, Flavor> = {
  int: { name: 'int', style: 'auto', draw: (random, limit) => randomNonZero(random, limit) },
  tenths: { name: 'tenths', style: 'decimal', draw: (random, limit) => signed(random, randomInt(random, 1, limit * 10), 10) },
  halves: { name: 'halves', style: 'fraction', draw: (random, limit) => signed(random, randomInt(random, 1, limit * 2), 2) },
  quarters: { name: 'quarters', style: 'fraction', draw: (random, limit) => signed(random, randomInt(random, 1, limit * 4), 4) },
};

function pickFlavor(random: Random, difficulty: SignedDifficulty): Flavor {
  if (difficulty === 'basic') return FLAVORS.int;
  return FLAVORS[pickRandom(random, ['int', 'tenths', 'halves', 'quarters', 'tenths'] as FlavorName[])];
}

function dedupeTraps(traps: Trap[], correct: string[]): Trap[] {
  const seen = new Set(correct);
  const out: Trap[] = [];
  for (const trap of traps) {
    if (seen.has(trap.answer)) continue;
    seen.add(trap.answer);
    out.push(trap);
  }
  return out;
}

const listText = (values: Rational[], style: NumberStyle = 'auto'): string => (values.length === 0 ? '∅' : values.map((value) => t(value, style)).join(', '));

// --- 5a. fill a missing number --------------------------------------------------------------

function fillNumber(ctx: Ctx): Body {
  const { random, difficulty } = ctx;
  const flavor = pickFlavor(random, difficulty);
  const limit = difficulty === 'basic' ? 9 : 6;
  const style = flavor.style;
  const x = flavor.draw(random, limit);
  const o = flavor.draw(random, limit);
  const form = randomInt(random, 0, 3);
  let expression: string;
  let c: Rational;
  let wrongDirect: Rational;
  let step: string;
  if (form === 0) {
    c = add(o, x);
    expression = `${t(o, style)}+□=${t(c, style)}`;
    wrongDirect = add(c, o);
    step = `□=${formatBinary(c, '-', o, style)}`;
  } else if (form === 1) {
    c = sub(o, x);
    expression = `${t(o, style)}-□=${t(c, style)}`;
    wrongDirect = add(o, c);
    step = `□=${formatBinary(o, '-', c, style)}`;
  } else if (form === 2) {
    c = add(x, o);
    expression = `□+${br(o, style)}=${t(c, style)}`;
    wrongDirect = add(c, o);
    step = `□=${formatBinary(c, '-', o, style)}`;
  } else {
    c = sub(x, o);
    expression = `□-${br(o, style)}=${t(c, style)}`;
    wrongDirect = sub(c, o);
    step = `□=${formatBinary(c, '+', o, style)}`;
  }
  const traps: Trap[] = [
    { answer: t(neg(x), style), messageKey: T('fillOpposite') },
    { answer: t(wrongDirect, style), messageKey: T('fillWrongOp') },
  ];
  return {
    promptKey: P('fillNumber'),
    expression,
    response: { type: 'numeric', accept: { kind: 'equals', values: [x] }, style, example: x },
    explanationKey: E('fillNumber'),
    explanationValues: { answer: t(x, style), equation: expression.replace('□', br(x, style)) },
    steps: [step, `□=${t(x, style)}`],
    traps: dedupeTraps(traps, [t(x, style)]),
    answerText: t(x, style),
  };
}

// --- 5b. fill an operation sign (or the sign inside the brackets) ------------------------------

function fillOpSign(ctx: Ctx): Body {
  const { random, difficulty } = ctx;
  const flavor = pickFlavor(random, difficulty);
  const style = flavor.style;
  const limit = difficulty === 'basic' ? 9 : 6;
  const a = flavor.draw(random, limit);
  const b = flavor.draw(random, limit);
  const options = optionsFromLabels(['+', '-']);
  if (random() < 0.5) {
    const op: Sign = random() < 0.5 ? '+' : '-';
    const c = op === '+' ? add(a, b) : sub(a, b);
    return {
      promptKey: P('fillOpSign.op'),
      expression: `${t(a, style)} □ ${br(b, style)} = ${t(c, style)}`,
      response: { type: 'choice', options, correctIds: [op] },
      explanationKey: E('fillOpSign'),
      explanationValues: { answer: formatBinary(a, op, b, style), result: t(c, style) },
      steps: [`${formatBinary(a, op, b, style)} = ${t(c, style)}`],
      traps: [{ answer: op === '+' ? '-' : '+', messageKey: T('fillSignSlip') }],
      answerText: op,
    };
  }
  const outer: Sign = random() < 0.5 ? '+' : '-';
  const inner: Sign = random() < 0.5 ? '+' : '-';
  const m = abs(b);
  const operand = inner === '-' ? neg(m) : m;
  const c = outer === '+' ? add(a, operand) : sub(a, operand);
  const combined: Sign = outer === inner ? '+' : '-';
  return {
    promptKey: P('fillOpSign.inner'),
    expression: `${t(a, style)}${outer}(□${t(m, style)}) = ${t(c, style)}`,
    response: { type: 'choice', options, correctIds: [inner] },
    explanationKey: E('fillOpSign'),
    explanationValues: { answer: formatBinary(a, outer, operand, style), result: t(c, style) },
    steps: [`${formatBinary(a, outer, operand, style)} = ${t(a, style)}${combined}${t(m, style)} = ${t(c, style)}`],
    traps: [{ answer: inner === '+' ? '-' : '+', messageKey: T('fillSignSlip') }],
    answerText: inner,
  };
}

// --- 5c. fill a comparison sign ------------------------------------------------------------------

interface TwoTerms {
  a: Rational;
  op: Sign;
  b: Rational;
  value: Rational;
}
const twoTerms = (a: Rational, op: Sign, b: Rational): TwoTerms => ({ a, op, b, value: op === '+' ? add(a, b) : sub(a, b) });

function fillCompare(ctx: Ctx): Body {
  const { random, difficulty } = ctx;
  const flavor = pickFlavor(random, difficulty);
  const style = flavor.style;
  const limit = difficulty === 'basic' ? 8 : 6;
  const randomSide = (): TwoTerms => twoTerms(flavor.draw(random, limit), random() < 0.5 ? '+' : '-', flavor.draw(random, limit));
  const left = randomSide();
  let right = randomSide();
  if (random() < 0.25) {
    const op: Sign = random() < 0.5 ? '+' : '-';
    const first = flavor.draw(random, limit);
    right = twoTerms(first, op, op === '+' ? sub(left.value, first) : sub(first, left.value));
  }
  const symbol = comparisonOf(left.value, right.value);
  const magnitudeSymbol = comparisonOf(abs(left.value), abs(right.value));
  const text = (side: TwoTerms): string => formatBinary(side.a, side.op, side.b, style);
  if (text(left) === text(right)) throw new Error('fillCompare: identical sides');
  const traps: Trap[] = magnitudeSymbol !== symbol ? [{ answer: magnitudeSymbol, messageKey: T('fillCompareMagnitude') }] : [];
  return {
    promptKey: P('fillCompare'),
    expression: `${text(left)} □ ${text(right)}`,
    response: { type: 'choice', options: COMPARISON_OPTIONS, correctIds: [symbol] },
    explanationKey: E('fillCompare'),
    explanationValues: { left: t(left.value, style), right: t(right.value, style), symbol },
    steps: [`${text(left)} = ${t(left.value, style)}`, `${text(right)} = ${t(right.value, style)}`],
    traps,
    answerText: symbol,
  };
}

// --- 8a. compare without computing everything -----------------------------------------------------

function claimCompare(ctx: Ctx): Body {
  const { random, difficulty } = ctx;
  const flavor = pickFlavor(random, difficulty);
  const style = flavor.style;
  const x = flavor.draw(random, 9);
  const a = flavor.draw(random, 8);
  let b = flavor.draw(random, 8);
  for (let attempt = 0; attempt < 20 && eq(a, b); attempt += 1) b = flavor.draw(random, 8);
  const form = pickRandom(random, ['add', 'subtract', 'sameSub'] as const);
  let leftText: string;
  let rightText: string;
  let leftValue: Rational;
  let rightValue: Rational;
  if (form === 'add') {
    leftText = `${t(x, style)}+${br(a, style)}`;
    rightText = `${t(x, style)}+${br(b, style)}`;
    leftValue = add(x, a);
    rightValue = add(x, b);
  } else if (form === 'subtract') {
    leftText = `${t(x, style)}-${br(a, style)}`;
    rightText = `${t(x, style)}-${br(b, style)}`;
    leftValue = sub(x, a);
    rightValue = sub(x, b);
  } else {
    leftText = `${t(a, style)}-${br(x, style)}`;
    rightText = `${t(b, style)}-${br(x, style)}`;
    leftValue = sub(a, x);
    rightValue = sub(b, x);
  }
  const symbol = comparisonOf(leftValue, rightValue);
  const naive = comparisonOf(a, b);
  return {
    promptKey: P('claimCompare'),
    expression: `${leftText} □ ${rightText}`,
    response: { type: 'choice', options: COMPARISON_OPTIONS, correctIds: [symbol] },
    explanationKey: E(`claimCompare.${form}`),
    explanationValues: { a: t(a, style), b: t(b, style), x: t(x, style), symbol },
    steps: [`${leftText} = ${t(leftValue, style)}`, `${rightText} = ${t(rightValue, style)}`],
    traps: naive !== symbol ? [{ answer: naive, messageKey: T('claimCompareFlip') }] : [],
    answerText: symbol,
  };
}

// --- conditions over a finite integer domain ------------------------------------------------------

type Rel = '=' | '<' | '>' | '≤' | '≥';
const relHolds = (left: Rational, rel: Rel, right: Rational): boolean => {
  const c = cmp(left, right);
  return rel === '=' ? c === 0 : rel === '<' ? c < 0 : rel === '>' ? c > 0 : rel === '≤' ? c <= 0 : c >= 0;
};
const FLIP_STRICT: Partial<Record<Rel, Rel>> = { '<': '≤', '>': '≥', '≤': '<', '≥': '>' };

interface Condition {
  text: string;
  holds: (n: Rational) => boolean;
  /** The same condition with the strictness of its inequality changed (a classic slip). */
  boundary?: Condition;
}

function linearCondition(random: Random, rels: Rel[]): Condition {
  const a = randomNonZero(random, 6);
  const c = rat(randomInt(random, -6, 6));
  const rel = pickRandom(random, rels);
  const form = randomInt(random, 0, 2);
  const lhsText = form === 0 ? `n+${br(a)}` : form === 1 ? `${t(a)}-n` : `n-${br(a)}`;
  const lhs = (n: Rational): Rational => (form === 0 ? add(n, a) : form === 1 ? sub(a, n) : sub(n, a));
  const make = (r: Rel): Condition => ({ text: `${lhsText} ${r} ${t(c)}`, holds: (n) => relHolds(lhs(n), r, c) });
  const condition = make(rel);
  const flipped = FLIP_STRICT[rel];
  if (flipped) condition.boundary = make(flipped);
  return condition;
}

function absCondition(random: Random): Condition {
  const k = rat(randomInt(random, -1, 5));
  const rel = pickRandom(random, ['<', '>', '≤', '≥', '='] as Rel[]);
  const make = (r: Rel): Condition => ({ text: `|n| ${r} ${t(k)}`, holds: (n) => relHolds(abs(n), r, k) });
  const condition = make(rel);
  const flipped = FLIP_STRICT[rel];
  if (flipped) condition.boundary = make(flipped);
  return condition;
}

const SPECIAL_CONDITIONS: Condition[] = [
  { text: 'n+3 = n+5', holds: (n) => eq(add(n, rat(3)), add(n, rat(5))) },
  { text: 'n+3 = 3+n', holds: (n) => eq(add(n, rat(3)), add(rat(3), n)) },
  { text: 'n-n = 0', holds: (n) => eq(sub(n, n), rat(0)) },
  { text: 'n-n = 1', holds: (n) => eq(sub(n, n), rat(1)) },
  { text: '|n| = -2', holds: (n) => eq(abs(n), rat(-2)) },
];

const domainOf = (lo: number, hi: number): Rational[] => Array.from({ length: hi - lo + 1 }, (_, i) => rat(lo + i));
const solutionsOf = (holds: (n: Rational) => boolean, lo: number, hi: number): Rational[] => domainOf(lo, hi).filter(holds);

type SolutionClass = 'none' | 'one' | 'many';
const classOf = (count: number): SolutionClass => (count === 0 ? 'none' : count === 1 ? 'one' : 'many');

interface Task {
  holds: (n: Rational) => boolean;
  /** The condition(s) as shown. */
  texts: string[];
  boundary?: (n: Rational) => boolean;
}

function drawTask(random: Random, difficulty: SignedDifficulty, special: boolean): Task {
  const roll = random();
  if (special && roll < 0.25) {
    const c = pickRandom(random, SPECIAL_CONDITIONS);
    return { holds: c.holds, texts: [c.text] };
  }
  if (difficulty === 'advanced' && roll < 0.5) {
    const c = absCondition(random);
    return { holds: c.holds, texts: [c.text], boundary: c.boundary?.holds };
  }
  if (difficulty === 'advanced' && roll < 0.8) {
    const first = linearCondition(random, ['<', '>', '≤', '≥']);
    const second = linearCondition(random, ['<', '>', '≤', '≥']);
    return { holds: (n) => first.holds(n) && second.holds(n), texts: [first.text, second.text] };
  }
  const c = linearCondition(random, difficulty === 'basic' ? ['='] : ['=', '<', '>', '≤', '≥']);
  return { holds: c.holds, texts: [c.text], boundary: c.boundary?.holds };
}

/** Draws tasks until one has the wanted number of solutions (bounded). */
function taskWithClass(random: Random, difficulty: SignedDifficulty, want: SolutionClass, lo: number, hi: number, maxCount: number, special: boolean): Task {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const task = drawTask(random, difficulty, special);
    const count = solutionsOf(task.holds, lo, hi).length;
    if (classOf(count) === want && count <= maxCount) return task;
  }
  throw new Error('no task with the wanted number of solutions');
}

const pickClass = (random: Random): SolutionClass => {
  const roll = random();
  return roll < 0.25 ? 'none' : roll < 0.6 ? 'one' : 'many';
};

// --- 5d. all the solutions over a finite domain ----------------------------------------------------

function fillSet(ctx: Ctx): Body {
  const { random, difficulty } = ctx;
  const lo = difficulty === 'advanced' ? -6 : -5;
  const hi = -lo;
  const want = pickClass(random);
  const task = taskWithClass(random, difficulty, want, lo, hi, 6, false);
  const solutions = solutionsOf(task.holds, lo, hi);
  const kind = classOf(solutions.length);
  const both = task.texts.length === 2;
  const traps: Trap[] = [];
  if (task.boundary) {
    const wrong = solutionsOf(task.boundary, lo, hi);
    if (wrong.length > 0) traps.push({ answer: encodeSet(wrong, 'auto'), messageKey: T('fillBoundary') });
  }
  return {
    promptKey: P(both ? 'fillSet.both' : 'fillSet.one'),
    promptValues: both
      ? { lo: String(lo), hi: String(hi), first: task.texts[0], second: task.texts[1] }
      : { lo: String(lo), hi: String(hi), condition: task.texts[0] },
    expression: both ? `${task.texts[0]}    ${task.texts[1]}` : task.texts[0],
    response: { type: 'set', solutions, style: 'auto' },
    explanationKey: E(`fillSet.${kind}`),
    explanationValues: { answer: listText(solutions) },
    traps: dedupeTraps(traps, [encodeSet(solutions, 'auto')]),
    answerText: listText(solutions),
  };
}

// --- 5e. none / exactly one / more than one -------------------------------------------------------

function fillCount(ctx: Ctx): Body {
  const { random, difficulty } = ctx;
  const lo = -8;
  const hi = 8;
  const want = pickClass(random);
  const task = taskWithClass(random, difficulty, want, lo, hi, 99, true);
  const solutions = solutionsOf(task.holds, lo, hi);
  const kind = classOf(solutions.length);
  const both = task.texts.length === 2;
  const options: ChoiceOption[] = (['none', 'one', 'many'] as const).map((id) => ({ id, labelKey: P(`fillCount.options.${id}`) }));
  const shownSolutions = solutions.length > 6 ? `${listText(solutions.slice(0, 6))}, …` : listText(solutions);
  return {
    promptKey: P(both ? 'fillCount.both' : 'fillCount.one'),
    promptValues: both
      ? { lo: String(lo), hi: String(hi), first: task.texts[0], second: task.texts[1] }
      : { lo: String(lo), hi: String(hi), condition: task.texts[0] },
    expression: both ? `${task.texts[0]}    ${task.texts[1]}` : task.texts[0],
    response: { type: 'choice', options, correctIds: [kind] },
    explanationKey: E(`fillCount.${kind}`),
    explanationValues: { answer: shownSolutions, count: solutions.length },
    traps: [],
    answerText: kind,
  };
}

// --- 5f. choose signs to reach a target --------------------------------------------------------------

function signedSum(magnitudes: Rational[], signs: Sign[]): Rational {
  return sumOf(magnitudes.map((m, i) => (signs[i] === '-' ? neg(m) : m)));
}

function signCombinations(count: number): Sign[][] {
  return Array.from({ length: 1 << count }, (_, mask) => Array.from({ length: count }, (_s, at): Sign => (mask & (1 << at) ? '-' : '+')));
}

function signsTarget(ctx: Ctx): Body {
  const { random, difficulty } = ctx;
  const count = difficulty === 'advanced' ? randomInt(random, 4, 5) : difficulty === 'basic' ? 2 : 3;
  const useTenths = difficulty === 'intermediate' && random() < 0.4;
  const style: NumberStyle = useTenths ? 'decimal' : 'auto';
  const limit = difficulty === 'advanced' ? 12 : 9;
  const magnitudes: Rational[] = [];
  while (magnitudes.length < count) {
    const m = useTenths ? rat(randomInt(random, 2, 59), 10) : rat(randomInt(random, 1, limit));
    if (!magnitudes.some((other) => eq(other, m))) magnitudes.push(m);
  }
  let signs: Sign[] = magnitudes.map(() => (random() < 0.5 ? '-' : '+'));
  if (signs.every((s) => s === '+')) signs = signs.map((s, i) => (i === 1 ? '-' : s));
  const target = signedSum(magnitudes, signs);
  const solved = magnitudes.map((m, i) => (signs[i] === '-' ? neg(m) : m));
  return {
    promptKey: P('signsTarget'),
    promptValues: { target: t(target, style) },
    response: {
      type: 'signs',
      slots: magnitudes.map((m) => ({ shown: t(m, style), magnitude: m })),
      targetSum: target,
      style,
    },
    explanationKey: E('signsTarget'),
    explanationValues: { example: `${abbr(solved, style)} = ${t(target, style)}` },
    steps: [`${abbr(solved, style)} = ${t(target, style)}`],
    traps: [],
    answerText: `${abbr(solved, style)} = ${t(target, style)}`,
  };
}

const toInt = (value: Rational): number => value.n / value.d;

function signsPossible(ctx: Ctx): Body {
  const { random } = ctx;
  const wantYes = random() < 0.5;
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const count = randomInt(random, 3, 4);
    const numbers: Rational[] = [];
    while (numbers.length < count) {
      const m = rat(randomInt(random, 1, 9));
      if (!numbers.some((other) => eq(other, m))) numbers.push(m);
    }
    const total = toInt(sumOf(numbers));
    const target = rat(randomInt(random, -total - 2, total + 2));
    const combos = signCombinations(count);
    const totals = combos.map((signs) => signedSum(numbers, signs));
    const reachable = totals.some((value) => eq(value, target));
    if (reachable !== wantYes) continue;
    const distinct = [...new Map(totals.map((value) => [t(value), value])).values()].sort(cmp);
    const solved = combos.find((signs) => eq(signedSum(numbers, signs), target));
    const example = solved ? abbr(numbers.map((m, i) => (solved[i] === '-' ? neg(m) : m))) : '';
    return {
      promptKey: P('signsPossible'),
      promptValues: { numbers: numbers.map((m) => t(m)).join(', '), target: t(target) },
      response: { type: 'choice', options: YES_NO_OPTIONS, correctIds: [reachable ? 'yes' : 'no'] },
      explanationKey: E(`signsPossible.${reachable ? 'yes' : 'no'}`),
      explanationValues: { example: `${example} = ${t(target)}`, totals: distinct.map((value) => t(value)).join(', ') },
      traps: [],
      answerText: reachable ? 'yes' : 'no',
    };
  }
  throw new Error('signsPossible: no suitable numbers');
}

// --- 6. puzzles with cells ---------------------------------------------------------------------------

function cellsUnique(cells: PuzzleCell[], equations: { terms: { id: string; coef: number }[]; equals: Rational }[]): boolean {
  const spec = { type: 'cells' as const, cells, rows: [], equations, style: 'auto' as const };
  return puzzleSolutionKind(spec).kind === 'unique';
}

const unknownValuesText = (cells: PuzzleCell[], values: Record<string, Rational>, style: NumberStyle): string =>
  cells
    .filter((cell) => cell.given === undefined)
    .map((cell) => t(values[cell.id], style))
    .join(', ');

function gridMini(ctx: Ctx): Body {
  const { random, difficulty } = ctx;
  const flavor = difficulty === 'basic' ? FLAVORS.int : pickRandom(random, [FLAVORS.tenths, FLAVORS.halves, FLAVORS.int]);
  const style = flavor.style;
  const limit = difficulty === 'basic' ? 9 : 6;
  const v = [
    [flavor.draw(random, limit), flavor.draw(random, limit)],
    [flavor.draw(random, limit), flavor.draw(random, limit)],
  ];
  const rowSums = v.map((row) => add(row[0], row[1]));
  const colSums = [add(v[0][0], v[1][0]), add(v[0][1], v[1][1])];
  const id = (r: number, c: number): string => `g${r}${c}`;
  const givenSet =
    difficulty === 'basic'
      ? random() < 0.5
        ? [[0, 0], [1, 1]]
        : [[0, 1], [1, 0]]
      : [[randomInt(random, 0, 1), randomInt(random, 0, 1)]];
  const cells: PuzzleCell[] = [];
  for (let r = 0; r < 2; r += 1) {
    for (let c = 0; c < 2; c += 1) {
      cells.push({ id: id(r, c), given: givenSet.some(([gr, gc]) => gr === r && gc === c) ? v[r][c] : undefined });
    }
  }
  const equations = [
    ...[0, 1].map((r) => ({ terms: [{ id: id(r, 0), coef: 1 }, { id: id(r, 1), coef: 1 }], equals: rowSums[r] })),
    ...[0, 1].map((c) => ({ terms: [{ id: id(0, c), coef: 1 }, { id: id(1, c), coef: 1 }], equals: colSums[c] })),
  ];
  if (!cellsUnique(cells, equations)) throw new Error('gridMini: not unique');
  const rows: PuzzleItem[][] = [
    [{ cell: id(0, 0) }, { cell: id(0, 1) }, { text: `= ${t(rowSums[0], style)}` }],
    [{ cell: id(1, 0) }, { cell: id(1, 1) }, { text: `= ${t(rowSums[1], style)}` }],
    [{ text: `= ${t(colSums[0], style)}` }, { text: `= ${t(colSums[1], style)}` }],
  ];
  const values: Record<string, Rational> = {};
  for (let r = 0; r < 2; r += 1) for (let c = 0; c < 2; c += 1) values[id(r, c)] = v[r][c];
  return {
    promptKey: P('gridMini'),
    response: { type: 'cells', cells, rows, equations, style },
    explanationKey: E('gridMini'),
    explanationValues: { answer: unknownValuesText(cells, values, style) },
    steps: [`${t(v[0][0], style)}+${br(v[0][1], style)} = ${t(rowSums[0], style)}`, `${t(v[1][0], style)}+${br(v[1][1], style)} = ${t(rowSums[1], style)}`],
    traps: [],
    answerText: unknownValuesText(cells, values, style),
  };
}

function pyramid(ctx: Ctx): Body {
  const { random, difficulty } = ctx;
  const levels = difficulty === 'advanced' ? 4 : 3;
  const flavor = difficulty === 'advanced' ? FLAVORS.int : pickRandom(random, [FLAVORS.int, FLAVORS.tenths, FLAVORS.halves]);
  const style = flavor.style;
  const limit = difficulty === 'advanced' ? 6 : 5;
  // value[r][c]: row 0 is the top.
  const value: Rational[][] = Array.from({ length: levels }, (_, r) => Array.from({ length: r + 1 }, () => rat(0)));
  for (let c = 0; c < levels; c += 1) value[levels - 1][c] = flavor.draw(random, limit);
  for (let r = levels - 2; r >= 0; r -= 1) for (let c = 0; c <= r; c += 1) value[r][c] = add(value[r + 1][c], value[r + 1][c + 1]);
  const id = (r: number, c: number): string => `p${r}${c}`;
  const ids: string[] = [];
  for (let r = 0; r < levels; r += 1) for (let c = 0; c <= r; c += 1) ids.push(id(r, c));
  const equations = [];
  for (let r = 0; r < levels - 1; r += 1) {
    for (let c = 0; c <= r; c += 1) {
      equations.push({ terms: [{ id: id(r, c), coef: 1 }, { id: id(r + 1, c), coef: -1 }, { id: id(r + 1, c + 1), coef: -1 }], equals: rat(0) });
    }
  }
  const givenCount = levels === 3 ? randomInt(random, 3, 4) : randomInt(random, 4, 5);
  let cells: PuzzleCell[] | null = null;
  for (let attempt = 0; attempt < 400 && !cells; attempt += 1) {
    const chosen = new Set(shuffle([...ids], random).slice(0, givenCount));
    const candidate: PuzzleCell[] = ids.map((cellId) => ({
      id: cellId,
      given: chosen.has(cellId) ? value[Number(cellId[1])][Number(cellId[2])] : undefined,
    }));
    if (cellsUnique(candidate, equations)) cells = candidate;
  }
  if (!cells) throw new Error('pyramid: no unique arrangement');
  const rows: PuzzleItem[][] = value.map((row, r) => row.map((_v, c) => ({ cell: id(r, c) })));
  const values: Record<string, Rational> = {};
  for (let r = 0; r < levels; r += 1) for (let c = 0; c <= r; c += 1) values[id(r, c)] = value[r][c];
  return {
    promptKey: P('pyramid'),
    response: { type: 'cells', cells, rows, equations, align: 'center', style },
    explanationKey: E('pyramid'),
    explanationValues: { top: t(value[0][0], style) },
    steps: [`${t(value[levels - 2][0], style)} = ${t(value[levels - 1][0], style)}+${br(value[levels - 1][1], style)}`],
    traps: [],
    answerText: unknownValuesText(cells, values, style),
  };
}

function pathQuestion(ctx: Ctx, reverse: boolean): Body {
  const { random, difficulty } = ctx;
  const flavor = reverse ? pickFlavor(random, difficulty) : FLAVORS.int;
  const style = flavor.style;
  const steps = reverse ? 3 : 2;
  const limit = reverse ? 7 : 9;
  const start = flavor.draw(random, limit);
  const values: Rational[] = [start];
  const opTexts: string[] = [];
  const equations = [];
  for (let i = 0; i < steps; i += 1) {
    const op: Sign = random() < 0.5 ? '+' : '-';
    let operand = flavor.draw(random, limit);
    if (!reverse) operand = abs(operand);
    const delta = op === '-' ? neg(operand) : operand;
    values.push(add(values[i], delta));
    opTexts.push(reverse ? `${op}${formatOperand(operand, style)}` : `${op}${t(operand, style)}`);
    equations.push({ terms: [{ id: `v${i + 1}`, coef: 1 }, { id: `v${i}`, coef: -1 }], equals: delta });
  }
  const cells: PuzzleCell[] = values.map((value, i) => ({
    id: `v${i}`,
    given: (reverse ? i === steps : i === 0) ? value : undefined,
  }));
  const rows: PuzzleItem[][] = [];
  values.forEach((_value, i) => {
    rows.push([{ cell: `v${i}` }]);
    if (i < steps) rows.push([{ text: `↓ ${opTexts[i]}` }]);
  });
  const byId: Record<string, Rational> = {};
  values.forEach((value, i) => (byId[`v${i}`] = value));
  const undo = opTexts[steps - 1].startsWith('+') ? '-' : '+';
  return {
    promptKey: P(reverse ? 'pathReverse' : 'pathForward'),
    response: { type: 'cells', cells, rows, equations, align: 'center', style },
    explanationKey: E(reverse ? 'pathReverse' : 'pathForward'),
    explanationValues: { answer: unknownValuesText(cells, byId, style) },
    steps: reverse
      ? [`${t(values[steps - 1], style)} = ${t(values[steps], style)}${undo}${opTexts[steps - 1].slice(1)}`]
      : [`${t(values[0], style)}${opTexts[0]} = ${t(values[1], style)}`],
    traps: [],
    answerText: unknownValuesText(cells, byId, style),
  };
}

// --- 7. choose numbers from a bank ---------------------------------------------------------------------

const bankTiles = (values: Rational[]): { id: string; value: Rational }[] => values.map((value, i) => ({ id: `t${i}`, value }));

function drawDistinct(count: number, supply: () => Rational): Rational[] {
  const values: Rational[] = [];
  for (let attempt = 0; attempt < 400 && values.length < count; attempt += 1) {
    const candidate = supply();
    if (candidate.n !== 0 && !values.some((other) => eq(other, candidate))) values.push(candidate);
  }
  if (values.length < count) throw new Error('could not draw a bank');
  return values;
}

function bankQuestion(
  head: { promptKey: string; promptValues: Record<string, string | number>; explainKey: string },
  values: Rational[],
  target: Rational,
  count: number | undefined,
  style: NumberStyle,
): Body {
  const tiles = bankTiles(values);
  const spec = { type: 'bank' as const, tiles, target, count, style };
  const solutions = bankSolutions(spec);
  const shown = (ids: string[]): string => abbr(ids.map((id) => tiles.find((tile) => tile.id === id)!.value), style);
  const first = solutions[0];
  return {
    promptKey: head.promptKey,
    promptValues: head.promptValues,
    response: spec,
    explanationKey: head.explainKey,
    explanationValues: { example: `${shown(first)} = ${t(target, style)}` },
    steps: solutions.slice(0, 4).map((ids) => `${shown(ids)} = ${t(target, style)}`),
    traps: [],
    answerText: `${shown(first)} = ${t(target, style)}`,
  };
}

function bankEasy(ctx: Ctx): Body {
  const { random } = ctx;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const values = drawDistinct(5, () => randomNonZero(random, 9));
    if (!values.some((v) => v.n < 0) || !values.some((v) => v.n > 0)) continue;
    const pair = shuffle([...values], random).slice(0, 2);
    const target = add(pair[0], pair[1]);
    return bankQuestion({ promptKey: P('bankEasy'), promptValues: { count: 2, target: t(target) }, explainKey: E('bankEasy') }, values, target, 2, 'auto');
  }
  throw new Error('bankEasy: no bank');
}

function bankMulti(ctx: Ctx): Body {
  const { random, difficulty } = ctx;
  const flavor = pickFlavor(random, difficulty);
  const style = flavor.style;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const values = drawDistinct(6, () => flavor.draw(random, 6));
    const useCount = random() < 0.5;
    const size = useCount ? 3 : randomInt(random, 2, 4);
    const chosen = shuffle([...values], random).slice(0, size);
    const target = sumOf(chosen);
    const count = useCount ? 3 : undefined;
    const solutions = bankSolutions({ type: 'bank', tiles: bankTiles(values), target, count, style });
    if (solutions.length < 2) continue;
    return bankQuestion(
      {
        promptKey: P(useCount ? 'bankMulti.count' : 'bankMulti.any'),
        promptValues: { count: 3, target: t(target, style) },
        explainKey: E('bankMulti'),
      },
      values,
      target,
      count,
      style,
    );
  }
  throw new Error('bankMulti: no bank with several solutions');
}

function bankZero(ctx: Ctx): Body {
  const { random } = ctx;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const x = randomNonZero(random, 8);
    const y = randomNonZero(random, 8);
    const z = neg(add(x, y));
    if (z.n === 0 || Math.abs(z.n) > 9) continue;
    const base = [x, y, z];
    if (new Set(base.map((v) => t(v))).size < 3) continue;
    const extra = drawDistinct(4, () => randomNonZero(random, 9)).filter((v) => !base.some((b) => eq(b, v)));
    const values = shuffle([...base, ...extra], random).slice(0, 7);
    if (values.length < 6) continue;
    const solutions = bankSolutions({ type: 'bank', tiles: bankTiles(values), target: rat(0), count: 3, style: 'auto' });
    if (solutions.length === 0) continue;
    return bankQuestion({ promptKey: P('bankZero'), promptValues: { count: 3 }, explainKey: E('bankZero') }, values, rat(0), 3, 'auto');
  }
  throw new Error('bankZero: no bank');
}

// --- 8b. always / sometimes / never --------------------------------------------------------------------------

type Env = Record<string, Rational>;

function factHolds(fact: Fact, env: Env): boolean {
  switch (fact.kind) {
    case 'sign': {
      const s = sign(env[fact.of]);
      return fact.is === 'positive' ? s > 0 : fact.is === 'negative' ? s < 0 : s === 0;
    }
    case 'less':
      return cmp(env[fact.left], env[fact.right]) < 0;
    case 'absLess':
      return cmp(abs(env[fact.left]), abs(env[fact.right])) < 0;
    case 'absEqual':
      return eq(abs(env[fact.left]), abs(env[fact.right]));
  }
}

const factText = (fact: Fact): string => {
  switch (fact.kind) {
    case 'sign':
      return `${fact.of}${fact.is === 'positive' ? '>0' : fact.is === 'negative' ? '<0' : '=0'}`;
    case 'less':
      return `${fact.left}<${fact.right}`;
    case 'absLess':
      return `|${fact.left}|<|${fact.right}|`;
    case 'absEqual':
      return `|${fact.left}|=|${fact.right}|`;
  }
};

export interface ClaimTemplate {
  facts: Fact[];
  exprText: string;
  expr: (env: Env) => Rational;
  outcome: SignOutcome;
}

const pos = (of: string): Fact => ({ kind: 'sign', of, is: 'positive' });
const negative = (of: string): Fact => ({ kind: 'sign', of, is: 'negative' });
const plusAB = (env: Env): Rational => add(env.a, env.b);
const minusAB = (env: Env): Rational => sub(env.a, env.b);

export const CLAIM_TEMPLATES: ClaimTemplate[] = [
  { facts: [pos('a'), negative('b')], exprText: 'a+b', expr: plusAB, outcome: 'positive' },
  { facts: [pos('a'), negative('b')], exprText: 'a+b', expr: plusAB, outcome: 'negative' },
  { facts: [negative('a'), negative('b')], exprText: 'a+b', expr: plusAB, outcome: 'negative' },
  { facts: [pos('a'), negative('b')], exprText: 'a-b', expr: minusAB, outcome: 'positive' },
  { facts: [negative('a'), negative('b')], exprText: 'a-b', expr: minusAB, outcome: 'positive' },
  { facts: [{ kind: 'less', left: 'a', right: 'b' }], exprText: 'a-b', expr: minusAB, outcome: 'negative' },
  { facts: [{ kind: 'less', left: 'b', right: 'a' }], exprText: 'a+b', expr: plusAB, outcome: 'positive' },
  { facts: [pos('a'), pos('b')], exprText: 'a-b', expr: minusAB, outcome: 'negative' },
  { facts: [negative('a'), pos('b')], exprText: 'a-b', expr: minusAB, outcome: 'negative' },
  { facts: [negative('a'), pos('b')], exprText: 'a-b', expr: minusAB, outcome: 'positive' },
  { facts: [{ kind: 'absLess', left: 'a', right: 'b' }, pos('b')], exprText: 'a+b', expr: plusAB, outcome: 'positive' },
  { facts: [{ kind: 'absLess', left: 'a', right: 'b' }, negative('b')], exprText: 'a+b', expr: plusAB, outcome: 'positive' },
  { facts: [{ kind: 'absLess', left: 'a', right: 'b' }, negative('b')], exprText: 'a+b', expr: plusAB, outcome: 'negative' },
  { facts: [{ kind: 'less', left: 'a', right: 'b' }, { kind: 'absEqual', left: 'a', right: 'b' }], exprText: 'a+b', expr: plusAB, outcome: 'zero' },
  { facts: [negative('a'), pos('b')], exprText: 'a+b', expr: plusAB, outcome: 'zero' },
  { facts: [pos('a'), pos('b')], exprText: 'a+b', expr: plusAB, outcome: 'negative' },
  { facts: [pos('a'), pos('b')], exprText: 'a+b', expr: plusAB, outcome: 'positive' },
];

const outcomeSymbol = (outcome: SignOutcome): string => (outcome === 'positive' ? '>0' : outcome === 'negative' ? '<0' : '=0');
export const claimTextOf = (template: ClaimTemplate): string => `${template.exprText}${outcomeSymbol(template.outcome)}`;
export const factsTextOf = (template: ClaimTemplate): string => template.facts.map(factText).join(', ');
const outcomeOf = (value: Rational): SignOutcome => (sign(value) > 0 ? 'positive' : sign(value) < 0 ? 'negative' : 'zero');

export type ClaimVerdict = 'always' | 'sometimes' | 'never';

/** Decides the verdict by enumeration over integers and halves (`possibleSigns`). */
export function claimVerdict(template: ClaimTemplate): ClaimVerdict {
  const possible = possibleSigns(['a', 'b'], template.facts, template.expr);
  if (possible.size === 0) throw new Error('contradictory facts');
  if (!possible.has(template.outcome)) return 'never';
  return possible.size === 1 ? 'always' : 'sometimes';
}

/** Pairs of values satisfying the facts, split by whether the claim holds for them. */
function claimCases(template: ClaimTemplate, values: Rational[]): { holds: Env[]; fails: Env[] } {
  const holds: Env[] = [];
  const fails: Env[] = [];
  for (const a of values) {
    for (const b of values) {
      const env = { a, b };
      if (!template.facts.every((fact) => factHolds(fact, env))) continue;
      (outcomeOf(template.expr(env)) === template.outcome ? holds : fails).push(env);
    }
  }
  return { holds, fails };
}

const INTEGERS = domainOf(-6, 6);
const envText = (env: Env): string => `a=${t(env.a)}, b=${t(env.b)}`;

function claimAlways(ctx: Ctx): Body {
  const { random } = ctx;
  const template = pickRandom(random, CLAIM_TEMPLATES);
  const verdict = claimVerdict(template);
  const options: ChoiceOption[] = (['always', 'sometimes', 'never'] as const).map((id) => ({ id, labelKey: P(`claimOptions.${id}`) }));
  const cases = claimCases(template, INTEGERS);
  const yes = cases.holds.length > 0 ? pickRandom(random, cases.holds) : null;
  const no = cases.fails.length > 0 ? pickRandom(random, cases.fails) : null;
  const claim = claimTextOf(template);
  const traps: Trap[] = verdict === 'sometimes' ? [{ answer: 'always', messageKey: T('claimOneExample') }] : [];
  const steps: string[] = [];
  if (yes) steps.push(`${envText(yes)}  →  ${template.exprText} = ${t(template.expr(yes))}`);
  if (no) steps.push(`${envText(no)}  →  ${template.exprText} = ${t(template.expr(no))}`);
  return {
    promptKey: P('claimAlways'),
    promptValues: { facts: factsTextOf(template), claim },
    expression: claim,
    response: { type: 'choice', options, correctIds: [verdict] },
    explanationKey: E(`claimAlways.${verdict}`),
    explanationValues: { claim, yes: yes ? envText(yes) : '', no: no ? envText(no) : '' },
    steps,
    traps,
    answerText: verdict,
  };
}

function claimCounter(ctx: Ctx): Body {
  const { random } = ctx;
  const candidates = CLAIM_TEMPLATES.filter((template) => claimVerdict(template) === 'sometimes');
  const template = pickRandom(random, candidates);
  const cases = claimCases(template, INTEGERS);
  const counter = pickRandom(random, cases.fails);
  const fitting = shuffle([...cases.holds], random).slice(0, 3);
  if (fitting.length < 3) throw new Error('claimCounter: not enough fitting examples');
  const all = shuffle([counter, ...fitting], random);
  const options = optionsFromLabels(all.map(envText));
  const claim = claimTextOf(template);
  const counterLabel = envText(counter);
  return {
    promptKey: P('claimCounter'),
    promptValues: { facts: factsTextOf(template), claim },
    expression: claim,
    response: { type: 'choice', options, correctIds: [counterLabel] },
    explanationKey: E('claimCounter'),
    explanationValues: { claim, example: counterLabel, value: t(template.expr(counter)) },
    steps: [`${counterLabel}  →  ${template.exprText} = ${t(template.expr(counter))}`],
    traps: fitting.map((env) => ({ answer: envText(env), messageKey: T('claimCounterFits') })),
    answerText: counterLabel,
  };
}

// --- 8c. explain a sign error -----------------------------------------------------------------------------------

type ErrorKind = 'keptMinus' | 'droppedInner' | 'subtractPositive' | 'plusPositive';

function claimSignError(ctx: Ctx): Body {
  const { random } = ctx;
  const a = rat(randomInt(random, 1, 9));
  const m = rat(randomInt(random, 1, 9));
  const cases: { op: Sign; inner: Sign; kind: ErrorKind }[] = [
    { op: '-', inner: '-', kind: 'keptMinus' },
    { op: '+', inner: '-', kind: 'droppedInner' },
    { op: '-', inner: '+', kind: 'subtractPositive' },
    { op: '+', inner: '+', kind: 'plusPositive' },
  ];
  const chosen = pickRandom(random, cases);
  const operand = chosen.inner === '-' ? neg(m) : m;
  const correctSign: Sign = chosen.op === chosen.inner ? '+' : '-';
  const wrongSign: Sign = correctSign === '+' ? '-' : '+';
  const shown = `${t(a)}${chosen.op}${formatOperand(operand)}`;
  const line = `${shown} = ${t(a)}${wrongSign}${t(m)}`;
  const trueValue = chosen.op === '+' ? add(a, operand) : sub(a, operand);
  const wrongValue = wrongSign === '+' ? add(a, m) : sub(a, m);
  if (eq(trueValue, wrongValue)) throw new Error('claimSignError: the error is invisible');
  const others = shuffle(cases.filter((c) => c.kind !== chosen.kind).map((c) => c.kind), random).slice(0, 2);
  const kinds: (ErrorKind | 'noError')[] = shuffle([chosen.kind, ...others, 'noError' as const], random);
  const options: ChoiceOption[] = kinds.map((kind) => ({ id: kind, labelKey: P(`claimSignOptions.${kind}`) }));
  const traps: Trap[] = kinds
    .filter((kind) => kind !== chosen.kind)
    .map((kind) => ({ answer: kind, messageKey: T(kind === 'noError' ? 'claimSignNoError' : 'claimSignReason') }));
  return {
    promptKey: P('claimSignError'),
    expression: line,
    response: { type: 'choice', options, correctIds: [chosen.kind] },
    explanationKey: E('claimSignError'),
    explanationValues: { right: `${shown} = ${t(a)}${correctSign}${t(m)} = ${t(trueValue)}`, wrong: t(wrongValue) },
    steps: [`${shown} = ${t(a)}${correctSign}${t(m)}`],
    traps,
    answerText: chosen.kind,
  };
}

// --- 8d. unknown positions on a line with a stated order --------------------------------------------------------------

function claimOrder(ctx: Ctx): Body {
  const { random } = ctx;
  const letters = ['A', 'B', 'C'];
  const wantDetermined = random() < 0.5;
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const order = shuffle([...letters, '0'], random);
    const zeroAt = order.indexOf('0');
    const left = order.slice(0, zeroAt);
    const right = order.slice(zeroAt + 1);
    // Strictly increasing positions on each side of zero, with uneven gaps.
    const leftValues = shuffle([-9, -8, -7, -6, -5, -4, -3, -2, -1], random).slice(0, left.length).sort((p, q) => p - q);
    const rightValues = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], random).slice(0, right.length).sort((p, q) => p - q);
    const positions = new Map<string, number>();
    left.forEach((letter, i) => positions.set(letter, leftValues[i]));
    right.forEach((letter, i) => positions.set(letter, rightValues[i]));

    const [x, y] = shuffle([...letters], random).slice(0, 2);
    const op: Sign = random() < 0.5 ? '+' : '-';
    const facts: Fact[] = [];
    for (const letter of [x, y]) facts.push(left.includes(letter) ? negative(letter) : pos(letter));
    facts.push(order.indexOf(x) < order.indexOf(y) ? { kind: 'less', left: x, right: y } : { kind: 'less', left: y, right: x });
    const possible = possibleSigns([x, y], facts, (env) => (op === '+' ? add(env[x], env[y]) : sub(env[x], env[y])));
    if (possible.size === 0) throw new Error('claimOrder: contradictory facts');
    const determined = possible.size === 1;
    if (determined !== wantDetermined) continue;
    const answer: SignOutcome | 'cannot' = determined ? [...possible][0] : 'cannot';
    const expression = `${x}${op}${y}`;
    const chain = order.join('<');
    const options: ChoiceOption[] = (['positive', 'negative', 'zero', 'cannot'] as const).map((id) => ({ id, labelKey: P(`claimOrderOptions.${id}`) }));
    const traps: Trap[] = options
      .filter((option) => option.id !== answer)
      .map((option) => ({
        answer: option.id,
        messageKey: T(option.id === 'cannot' ? 'claimOrderCannot' : answer === 'cannot' ? 'claimOrderOverreach' : 'claimOrderSignSlip'),
      }));
    return {
      promptKey: P('claimOrder'),
      promptValues: { expression },
      expression: chain,
      line: {
        scale: makeScale(-10, 10, 1),
        labels: { kind: 'some', indices: [10] },
        showTicks: false,
        points: letters.map((letter) => ({ id: letter, value: rat(positions.get(letter)!), label: letter })),
      },
      response: { type: 'choice', options, correctIds: [answer] },
      explanationKey: E(`claimOrder.${determined ? 'determined' : 'cannot'}`),
      explanationValues: { expression, order: chain },
      traps,
      answerText: answer,
    };
  }
  throw new Error('claimOrder: no suitable ordering');
}

// --- 9. real-life stories -----------------------------------------------------------------------------------------------

type Context = 'balance' | 'temp' | 'level';
const CONTEXTS: Context[] = ['balance', 'temp', 'level'];

interface StoryNumbers {
  context: Context;
  style: NumberStyle;
  start: Rational;
  changes: Rational[];
}

function storyNumbers(random: Random, difficulty: SignedDifficulty, count: number): StoryNumbers {
  const context = pickRandom(random, CONTEXTS);
  const decimals = difficulty !== 'basic' && context === 'temp' && random() < 0.5;
  const draw = (): Rational => {
    if (context === 'balance') return signed(random, randomInt(random, 1, 12) * 5, 1);
    if (decimals) return signed(random, randomInt(random, 5, 45), 10);
    if (context === 'temp') return randomNonZero(random, 9);
    return randomNonZero(random, 25);
  };
  const start = draw();
  let changes: Rational[] = [];
  // A story whose changes cancel out would make the start equal the end: not worth asking about.
  while (changes.length < count || eq(sumOf(changes), rat(0))) changes = Array.from({ length: count }, draw);
  return { context, style: decimals ? 'decimal' : 'auto', start, changes };
}

const logText = (changes: Rational[], style: NumberStyle): string => changes.map((c) => sg(c, style)).join(', ');
const total = (s: StoryNumbers): Rational => sumOf([s.start, ...s.changes]);

function storyExpr(ctx: Ctx): Body {
  const { random } = ctx;
  const context = pickRandom(random, CONTEXTS);
  const magnitude = (): Rational => (context === 'balance' ? rat(randomInt(random, 1, 12) * 5) : rat(randomInt(random, 2, context === 'temp' ? 9 : 20)));
  const startMagnitude = magnitude();
  const start = random() < 0.5 ? neg(startMagnitude) : startMagnitude;
  const first = magnitude();
  const second = magnitude();
  const gainFirst = random() < 0.5;
  const gainSecond = random() < 0.5;
  const c1 = gainFirst ? first : neg(first);
  const c2 = gainSecond ? second : neg(second);
  const combo = `${gainFirst ? 'g' : 'l'}${gainSecond ? 'g' : 'l'}`;
  const correct = [start, c1, c2];
  const variants: { terms: Rational[]; key: string }[] = [
    { terms: [start, neg(c1), c2], key: 'storyFlipped' },
    { terms: [start, c1, neg(c2)], key: 'storyFlipped' },
    { terms: [start, neg(c1), neg(c2)], key: 'storyFlipped' },
    { terms: [neg(start), c1, c2], key: 'storyStartSign' },
  ];
  const picked = shuffle(variants, random).slice(0, 3);
  const correctText = abbr(correct);
  const options = optionsFromLabels(shuffle([correctText, ...picked.map((v) => abbr(v.terms))], random));
  return {
    promptKey: P(`storyExpr.${context}.${combo}`),
    promptValues: { start: t(start), first: t(first), second: t(second) },
    response: { type: 'choice', options, correctIds: [correctText] },
    explanationKey: E('storyExpr'),
    explanationValues: { answer: correctText, result: t(sumOf(correct)) },
    steps: [`${correctText} = ${t(sumOf(correct))}`],
    traps: dedupeTraps(picked.map((v) => ({ answer: abbr(v.terms), messageKey: T(v.key) })), [correctText]),
    answerText: correctText,
  };
}

function storyResult(ctx: Ctx): Body {
  const { random, difficulty } = ctx;
  const s = storyNumbers(random, difficulty, difficulty === 'basic' ? 2 : 3);
  const result = total(s);
  const flippedStart = sumOf([neg(s.start), ...s.changes]);
  const lossesAdded = sumOf([s.start, ...s.changes.map((c) => abs(c))]);
  const traps: Trap[] = [
    { answer: t(flippedStart, s.style), messageKey: T('storyStartSign') },
    { answer: t(lossesAdded, s.style), messageKey: T('storyLossAdded') },
  ];
  return {
    promptKey: P(`storyResult.${s.context}`),
    promptValues: { start: t(s.start, s.style), changes: logText(s.changes, s.style) },
    response: { type: 'numeric', accept: { kind: 'equals', values: [result] }, style: s.style, example: result },
    explanationKey: E('storyResult'),
    explanationValues: { result: t(result, s.style) },
    steps: [`${abbr([s.start, ...s.changes], s.style)} = ${t(result, s.style)}`],
    traps: dedupeTraps(traps, [t(result, s.style)]),
    answerText: t(result, s.style),
  };
}

function storyWrite(ctx: Ctx): Body {
  const { random, difficulty } = ctx;
  const s = storyNumbers(random, difficulty, 3);
  const terms = [s.start, ...s.changes];
  return {
    promptKey: P(`storyWrite.${s.context}`),
    promptValues: { start: t(s.start, s.style), changes: logText(s.changes, s.style) },
    response: { type: 'expression', terms, order: 'sequence', style: s.style },
    explanationKey: E('storyWrite'),
    explanationValues: { answer: abbr(terms, s.style), result: t(total(s), s.style) },
    steps: [`${abbr(terms, s.style)} = ${t(total(s), s.style)}`],
    traps: [],
    answerText: abbr(terms, s.style),
  };
}

function storyTable(ctx: Ctx): Body {
  const { random, difficulty } = ctx;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const s = storyNumbers(random, difficulty, 4);
    const runs: Rational[] = [];
    let running = s.start;
    for (const c of s.changes) {
      running = add(running, c);
      runs.push(running);
    }
    const min = runs.reduce((lowest, value) => (cmp(value, lowest) < 0 ? value : lowest));
    const lowestAt = runs.map((value, i) => (eq(value, min) ? i : -1)).filter((i) => i >= 0);
    if (lowestAt.length !== 1) continue;
    const answer = lowestAt[0];
    const biggestDrop = s.changes.reduce((best, value, i) => (cmp(value, s.changes[best]) < 0 ? i : best), 0);
    const ids = ['1', '2', '3', '4'];
    const traps: Trap[] = biggestDrop !== answer ? [{ answer: ids[biggestDrop], messageKey: T('storyBiggestDrop') }] : [];
    return {
      promptKey: P(`storyTable.${s.context}`),
      promptValues: { start: t(s.start, s.style), changes: logText(s.changes, s.style) },
      response: { type: 'choice', options: optionsFromLabels(ids), correctIds: [ids[answer]] },
      explanationKey: E('storyTable'),
      explanationValues: { hour: ids[answer], value: t(min, s.style) },
      steps: runs.map((value, i) => `${i + 1}: ${t(value, s.style)}`),
      traps,
      answerText: ids[answer],
    };
  }
  throw new Error('storyTable: no unique minimum');
}

function storyStart(ctx: Ctx): Body {
  const { random, difficulty } = ctx;
  const s = storyNumbers(random, difficulty, randomInt(random, 2, 3));
  const final = total(s);
  const changeSum = sumOf(s.changes);
  const traps: Trap[] = [
    { answer: t(add(final, changeSum), s.style), messageKey: T('storyStartWrongWay') },
    { answer: t(neg(s.start), s.style), messageKey: T('storyStartSign') },
  ];
  return {
    promptKey: P(`storyStart.${s.context}`),
    promptValues: { final: t(final, s.style), changes: logText(s.changes, s.style) },
    response: { type: 'numeric', accept: { kind: 'equals', values: [s.start] }, style: s.style, example: s.start },
    explanationKey: E('storyStart'),
    explanationValues: { start: t(s.start, s.style), final: t(final, s.style) },
    steps: [`${t(final, s.style)} = □ ${logText(s.changes, s.style).replace(/, /g, ' ')}`, `□ = ${formatBinary(final, '-', changeSum, s.style)} = ${t(s.start, s.style)}`],
    traps: dedupeTraps(traps, [t(s.start, s.style)]),
    answerText: t(s.start, s.style),
  };
}

// --- entry point ------------------------------------------------------------------------------------------------------

const BUILDERS: Record<string, (ctx: Ctx) => Body> = {
  fillNumber,
  fillOpSign,
  fillCompare,
  claimCompare,
  fillSet,
  fillCount,
  signsTarget,
  signsPossible,
  gridMini,
  pyramid,
  pathForward: (ctx) => pathQuestion(ctx, false),
  pathReverse: (ctx) => pathQuestion(ctx, true),
  bankEasy,
  bankMulti,
  bankZero,
  claimAlways,
  claimCounter,
  claimSignError,
  claimOrder,
  storyExpr,
  storyResult,
  storyWrite,
  storyTable,
  storyStart,
};

/** ONE question of a puzzle / reasoning family (the mixed review calls this too). */
export function buildPuzzleQuestion(input: { family: string; difficulty: SignedDifficulty; random: Random; id: string }): SignedQuestion {
  const builder = BUILDERS[input.family];
  if (!builder) throw new Error(`unknown puzzle family: ${input.family}`);
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const question: SignedQuestion = {
        id: input.id,
        unit: 'notation',
        family: input.family,
        difficulty: input.difficulty,
        ...builder({ random: input.random, difficulty: input.difficulty }),
      };
      assertQuestionIsSound(question);
      return question;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error(`could not build ${input.family}`);
}
