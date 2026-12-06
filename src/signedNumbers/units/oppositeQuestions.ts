/**
 * Unit 3 of Signed Numbers: Opposite Numbers (מספרים נגדיים).
 *
 * Core idea: opposite numbers are reflections of each other across zero — the
 * same distance from zero, opposite directions, equal absolute values.
 *
 * Questions are plain data (see ../question.ts). Every correct answer is
 * decided by exact rational arithmetic; nothing is compared as text.
 */
import {
  abs,
  add,
  cmp,
  distance,
  eq,
  isInteger,
  isZero,
  neg,
  rat,
  sign,
  ZERO,
  type NumberStyle,
  type Rational,
} from '../rational';
import { intervalCount, tickAt } from '../numberLineModel';
import {
  encodePair,
  rowSolutions,
  satisfies,
  type ChoiceOption,
  type Constraint,
  type LineAnnotation,
  type LinePoint,
  type PairRelation,
  type SignedDifficulty,
  type SignedQuestion,
  type TableRowSpec,
  type Trap,
} from '../question';
import {
  COMPARISON_OPTIONS,
  TRUE_FALSE_OPTIONS,
  buildSession,
  comparisonOf,
  createSeededRandom,
  defineSignedActivity,
  distinctValues,
  makeScale,
  newSeed,
  numberChoices,
  pickRandom,
  randomFraction,
  randomInt,
  randomNonZero,
  randomTenths,
  shuffle,
  textOf,
  type Random,
} from '../generatorKit';

const PREFIX = 'signedFoundation.opposite';
const key = (name: string): string => `${PREFIX}.${name}`;

const t = textOf;
const sg = (value: Rational, style: NumberStyle = 'auto'): string =>
  sign(value) > 0 ? `+${t(value, style)}` : t(value, style);

const YES_NO_OPTIONS: ChoiceOption[] = [
  { id: 'yes', labelKey: 'signedFoundation.common.yes' },
  { id: 'no', labelKey: 'signedFoundation.common.no' },
];

// --- family catalogue -------------------------------------------------------------

export interface FamilyInfo {
  family: string;
  skill: string;
  difficulties: SignedDifficulty[];
  /** Response types the family may use, `|`-separated. */
  response: string;
}

export const FAMILIES: FamilyInfo[] = [
  { family: 'findOpposite', skill: 'Write the opposite of an integer, decimal or fraction', difficulties: ['basic', 'intermediate'], response: 'numeric' },
  { family: 'placeOpposite', skill: 'Place the opposite of a marked point (reflection across zero)', difficulties: ['basic', 'intermediate'], response: 'place' },
  { family: 'identifyPairs', skill: 'Recognise (or reject) a pair of opposite numbers', difficulties: ['basic', 'intermediate'], response: 'choice' },
  { family: 'oppositeChoose', skill: 'Choose the opposite among four candidates', difficulties: ['basic', 'intermediate'], response: 'choice' },
  { family: 'tableComplete', skill: 'Complete a number / opposite / absolute value table', difficulties: ['basic', 'intermediate', 'advanced'], response: 'table' },
  { family: 'distanceOpposites', skill: 'Two opposite numbers a given distance apart', difficulties: ['intermediate', 'advanced'], response: 'pair' },
  { family: 'distanceNonOpposites', skill: 'Two numbers a given distance apart that are not opposites (open-ended)', difficulties: ['advanced'], response: 'pair' },
  { family: 'impossible', skill: 'Decide whether a condition on opposite numbers can hold', difficulties: ['advanced'], response: 'choice|set' },
  { family: 'zeroReasoning', skill: 'Zero is its own opposite, and the only one', difficulties: ['basic', 'intermediate', 'advanced'], response: 'choice|numeric|set' },
  { family: 'oppositeTF', skill: 'True or false about opposites, with counterexamples', difficulties: ['basic', 'advanced'], response: 'choice|numeric' },
  { family: 'compareWithOpposite', skill: 'Compare a number with its opposite', difficulties: ['basic', 'intermediate'], response: 'choice' },
  { family: 'partialLineOpposite', skill: 'Find the opposite point on a partly labelled line', difficulties: ['intermediate', 'advanced'], response: 'pickPoint' },
  { family: 'lettersOpposites', skill: 'What follows when two letters stand for opposite numbers', difficulties: ['advanced'], response: 'choice' },
  { family: 'oppositeAbsRelation', skill: 'Relate a number, its opposite and its absolute value', difficulties: ['intermediate', 'advanced'], response: 'numeric|set' },
  { family: 'contextOpposites', skill: 'Opposites in real situations (above/below, east/west, credit/debt)', difficulties: ['basic', 'intermediate'], response: 'numeric|pair' },
  { family: 'countBetween', skill: 'Count the whole numbers between a number and its opposite', difficulties: ['intermediate'], response: 'numeric' },
  { family: 'minusMeanings', skill: 'The different meanings of the minus sign', difficulties: ['advanced'], response: 'numeric|choice' },
  { family: 'openPlaceOpposites', skill: 'Mark any number that fits a condition about opposites', difficulties: ['advanced'], response: 'place' },
  { family: 'doubleOpposite', skill: 'The opposite of the opposite', difficulties: ['intermediate', 'advanced'], response: 'numeric' },
];

// --- shared draw helpers -----------------------------------------------------------

interface Ctx {
  random: Random;
  difficulty: SignedDifficulty;
  index: number;
}

type Body = Omit<SignedQuestion, 'id' | 'unit' | 'family' | 'difficulty'>;

function make(ctx: Ctx, family: string, body: Body): SignedQuestion {
  return {
    id: `opposite-${ctx.difficulty}-${ctx.index}-${family}-${randomInt(ctx.random, 0, 99999)}`,
    unit: 'opposite',
    family,
    difficulty: ctx.difficulty,
    ...body,
  };
}

const flip = (random: Random, value: Rational): Rational => (random() < 0.5 ? neg(value) : value);

const BIG_INTEGERS = [11, 12, 17, 24, 36, 48, 75, 243, 309];

function randomHundredths(random: Random): Rational {
  let n = randomInt(random, 11, 999);
  if (n % 10 === 0) n += 1;
  return flip(random, rat(n, 100));
}

function randomProperFraction(random: Random, maxWhole = 3): Rational {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const value = randomFraction(random, pickRandom(random, [2, 3, 4, 5, 8]), maxWhole);
    if (!isInteger(value)) return value;
  }
  return rat(-3, 4);
}

type Flavor = 'integer' | 'decimal' | 'fraction';

function drawValue(random: Random, flavor: Flavor): { value: Rational; style: NumberStyle } {
  if (flavor === 'integer') return { value: randomNonZero(random, 12), style: 'auto' };
  if (flavor === 'decimal') {
    return { value: random() < 0.5 ? randomTenths(random, 9) : randomHundredths(random), style: 'decimal' };
  }
  const value = randomProperFraction(random, 3);
  return { value, style: abs(value).n > abs(value).d && random() < 0.5 ? 'mixed' : 'fraction' };
}

const reciprocal = (value: Rational): Rational => rat(value.d, value.n);

/** Two numbers such as 12 and -12 written in explicit-sign notation. */
const pairText = (a: Rational, b: Rational, style: NumberStyle = 'fraction', plus = false): string =>
  plus ? `(${sg(a, style)}, ${sg(b, style)})` : `(${t(a, style)}, ${t(b, style)})`;

const answerListText = (values: Rational[], style: NumberStyle): string =>
  values.length === 0 ? '∅' : values.map((value) => t(value, style)).join(', ');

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

// --- 1. findOpposite --------------------------------------------------------------

function findOpposite(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  let value: Rational;
  let style: NumberStyle;
  let flavor: Flavor = 'integer';
  if (difficulty === 'basic') {
    style = 'auto';
    if (random() < 0.1) value = ZERO;
    else if (random() < 0.3) value = flip(random, rat(pickRandom(random, BIG_INTEGERS)));
    else value = randomNonZero(random, 12);
  } else {
    flavor = pickRandom(random, ['decimal', 'fraction', 'decimal', 'fraction', 'integer'] as Flavor[]);
    if (flavor === 'integer') {
      value = flip(random, rat(pickRandom(random, BIG_INTEGERS)));
      style = 'auto';
    } else ({ value, style } = drawValue(random, flavor));
  }
  const answer = neg(value);
  const traps: Trap[] = [];
  if (!isZero(value)) {
    traps.push({ answer: t(value, style), messageKey: key('trap.sameNumber') });
    if (flavor !== 'decimal' && cmp(abs(value), rat(1)) !== 0) {
      traps.push({ answer: t(reciprocal(value), style), messageKey: key('trap.reciprocal') });
      traps.push({ answer: t(neg(reciprocal(value)), style), messageKey: key('trap.reciprocal') });
    }
  }
  const shown = sg(value, style);
  return make(ctx, 'findOpposite', {
    promptKey: key('prompt.findOpposite'),
    expression: shown,
    response: { type: 'numeric', accept: { kind: 'equals', values: [answer] }, style, example: answer },
    explanationKey: key('explain.findOpposite'),
    explanationValues: { value: t(value, style), answer: t(answer, style) },
    steps: [`${shown} ↔ ${sg(answer, style)}`, `|${t(value, style)}| = |${t(answer, style)}| = ${t(abs(value), style)}`],
    traps: dedupeTraps(traps, [t(answer, style)]),
    answerText: t(answer, style),
  });
}

// --- 2. placeOpposite ---------------------------------------------------------------

function reflectionReveal(value: Rational, style: NumberStyle): LineAnnotation[] {
  const opposite = neg(value);
  const span = (a: Rational, b: Rational): LineAnnotation => ({
    kind: 'span',
    from: cmp(a, b) <= 0 ? a : b,
    to: cmp(a, b) <= 0 ? b : a,
    label: t(abs(value), style),
  });
  return [span(ZERO, value), span(ZERO, opposite), { kind: 'marker', value: opposite, label: t(opposite, style) }];
}

function placeOpposite(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  let limit = rat(randomInt(random, 3, 8));
  let step = rat(1);
  let snap = rat(1);
  let style: NumberStyle = 'auto';
  let value: Rational;
  if (difficulty === 'basic') {
    value = randomNonZero(random, limit.n);
  } else {
    const variant = pickRandom(random, ['scale2', 'scale5', 'halves', 'halfTick']);
    if (variant === 'scale2') {
      limit = rat(12);
      step = rat(2);
      snap = step;
      value = flip(random, rat(2 * randomInt(random, 1, 6)));
    } else if (variant === 'scale5') {
      limit = rat(25);
      step = rat(5);
      snap = step;
      value = flip(random, rat(5 * randomInt(random, 1, 5)));
    } else if (variant === 'halves') {
      limit = rat(4);
      step = rat(1, 2);
      snap = step;
      style = 'decimal';
      value = flip(random, rat(randomInt(random, 1, 7), 2));
    } else {
      limit = rat(5);
      step = rat(1);
      snap = rat(1, 2);
      style = 'decimal';
      value = flip(random, rat(2 * randomInt(random, 0, 4) + 1, 2));
    }
  }
  const scale = makeScale(neg(limit), limit, step);
  const answer = neg(value);
  const point: LinePoint = { id: 'A', value, label: 'A' };
  return make(ctx, 'placeOpposite', {
    promptKey: key('prompt.placeOpposite'),
    line: {
      scale,
      labels: { kind: 'all' },
      labelStyle: style === 'decimal' ? 'decimal' : 'auto',
      points: [point],
      reveal: reflectionReveal(value, style),
    },
    response: { type: 'place', target: answer, snap, tolerance: ZERO, style },
    explanationKey: key('explain.placeOpposite'),
    explanationValues: { value: t(value, style), answer: t(answer, style), distance: t(abs(value), style) },
    steps: [`A = ${t(value, style)}`, `${t(value, style)} ↔ ${t(answer, style)}`],
    traps: [{ answer: t(value, style), messageKey: key('trap.sameNumber') }],
    answerText: t(answer, style),
  });
}

// --- 3. identifyPairs ---------------------------------------------------------------

interface PairOption {
  a: Rational;
  b: Rational;
  text: string;
  trap?: string;
}

function identifyPairs(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const notVariant = difficulty !== 'basic' && random() < 0.5;
  const flavor: Flavor = difficulty === 'basic' ? 'integer' : pickRandom(random, ['integer', 'decimal', 'fraction'] as Flavor[]);
  const style: NumberStyle = flavor === 'decimal' ? 'decimal' : 'fraction';
  const draw = (): Rational => {
    if (flavor === 'integer') return flip(random, rat(randomInt(random, 2, 9)));
    if (flavor === 'decimal') return randomTenths(random, 6);
    return randomProperFraction(random, 2);
  };
  const usePlus = random() < 0.4;
  const oppositePair = (value: Rational): PairOption => {
    const text =
      flavor === 'integer' && difficulty !== 'basic' && random() < 0.3
        ? `(${t(value)}, ${t(neg(value))}.0)`
        : pairText(value, neg(value), style, usePlus);
    return { a: value, b: neg(value), text };
  };
  const wrongKinds = (value: Rational): PairOption[] => {
    const swapped = add(abs(value), flavor === 'decimal' ? rat(1, 10) : rat(1));
    return [
      { a: value, b: value, text: pairText(value, value, style, usePlus), trap: 'trap.sameNumber' },
      { a: value, b: reciprocal(value), text: pairText(value, reciprocal(value), style), trap: 'trap.reciprocal' },
      { a: value, b: neg(swapped), text: pairText(value, neg(swapped), style), trap: 'trap.nearMiss' },
    ];
  };
  const values = distinctValues(4, () => abs(draw())).map((v) => flip(random, v));
  let options: PairOption[];
  if (notVariant) {
    const odd = pickRandom(random, wrongKinds(values[0]));
    options = [odd, ...values.slice(1).map(oppositePair)];
  } else {
    const wrong = shuffle(wrongKinds(values[0]), random);
    options = [oppositePair(values[0]), ...wrong];
  }
  // Make every option distinct by text.
  const distinct = options.filter((o, i) => options.findIndex((p) => p.text === o.text) === i);
  const choices = shuffle(distinct, random);
  const isOpposite = (o: PairOption): boolean => eq(o.a, neg(o.b));
  const correct = choices.filter((o) => (notVariant ? !isOpposite(o) : isOpposite(o)));
  if (correct.length !== 1 || choices.length < 4) {
    throw new Error('identifyPairs: could not build an unambiguous question');
  }
  const traps: Trap[] = choices
    .filter((o) => !correct.includes(o))
    .map((o) => ({
      answer: o.text,
      messageKey: key(notVariant ? 'trap.isOpposite' : (o.trap ?? 'trap.nearMiss')),
    }));
  const answerPair = correct[0];
  return make(ctx, 'identifyPairs', {
    promptKey: key(notVariant ? 'prompt.identifyPairsNot' : 'prompt.identifyPairs'),
    response: {
      type: 'choice',
      options: choices.map((o) => ({ id: o.text, label: o.text })),
      correctIds: [answerPair.text],
    },
    explanationKey: key(notVariant ? 'explain.identifyPairsNot' : 'explain.identifyPairs'),
    explanationValues: { answer: answerPair.text },
    steps: [`${t(answerPair.a, style)}  →  ${t(abs(answerPair.a), style)}`, `${t(answerPair.b, style)}  →  ${t(abs(answerPair.b), style)}`],
    traps: dedupeTraps(traps, [answerPair.text]),
    answerText: answerPair.text,
  });
}

// --- 4. oppositeChoose --------------------------------------------------------------

function oppositeChoose(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const flavor: Flavor = difficulty === 'basic' ? 'integer' : pickRandom(random, ['decimal', 'fraction', 'fraction'] as Flavor[]);
  let value: Rational;
  let style: NumberStyle;
  if (flavor === 'integer') {
    value = flip(random, rat(randomInt(random, 2, 9)));
    style = 'fraction';
  } else ({ value, style } = drawValue(random, flavor));
  if (style === 'mixed') style = 'fraction';
  const answer = neg(value);
  let lookalike: Rational;
  if (flavor === 'decimal') {
    const m = abs(value);
    const digits = Math.round(m.n * 100 / m.d);
    const last = digits % 10;
    const tens = Math.floor(digits / 10) % 10;
    const swappedDigits = last !== tens ? digits - tens * 10 - last + last * 10 + tens : digits + 1;
    lookalike = rat(sign(value) * swappedDigits, 100);
  } else lookalike = reciprocal(value);
  const distractors = [value, lookalike, neg(lookalike)];
  const options = numberChoices(answer, distractors, random, style);
  if (options.length < 4) throw new Error('oppositeChoose: not enough distinct options');
  const traps: Trap[] = [
    { answer: t(value, style), messageKey: key('trap.sameNumber') },
    { answer: t(lookalike, style), messageKey: key(flavor === 'decimal' ? 'trap.digits' : 'trap.reciprocal') },
    { answer: t(neg(lookalike), style), messageKey: key(flavor === 'decimal' ? 'trap.digits' : 'trap.reciprocal') },
  ];
  return make(ctx, 'oppositeChoose', {
    promptKey: key('prompt.oppositeChoose'),
    expression: sg(value, style),
    response: { type: 'choice', options, correctIds: [t(answer, style)] },
    explanationKey: key('explain.findOpposite'),
    explanationValues: { value: t(value, style), answer: t(answer, style) },
    steps: [`${sg(value, style)} ↔ ${sg(answer, style)}`],
    traps: dedupeTraps(traps, [t(answer, style)]),
    answerText: t(answer, style),
  });
}

// --- 5. tableComplete ---------------------------------------------------------------

function tableComplete(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const flavor: 'decimal' | 'fraction' = random() < 0.5 ? 'decimal' : 'fraction';
  const style: NumberStyle = difficulty === 'basic' ? 'auto' : flavor === 'decimal' ? 'decimal' : 'mixed';
  const rowCount = difficulty === 'basic' ? 4 : difficulty === 'intermediate' ? 5 : 6;
  const noneFlavor = (): Rational => drawValue(random, flavor).value;
  const magnitudes = distinctValues(rowCount, () => (difficulty === 'basic' ? rat(randomInt(random, 1, 30)) : abs(noneFlavor())));
  const signed = (m: Rational): Rational => flip(random, m);
  const intMag = (): Rational => rat(randomInt(random, 2, 40));
  const given: TableRowSpec['given'][] = [];
  if (difficulty === 'basic') {
    given.push({ number: abs(magnitudes[0]) }, { number: neg(abs(magnitudes[1])) });
    given.push({ opposite: signed(magnitudes[2]) }, { opposite: signed(magnitudes[3]) });
  } else {
    given.push({ number: signed(intMag()) });
    given.push({ number: signed(magnitudes[0]) });
    given.push({ opposite: signed(magnitudes[1]) });
    given.push({ opposite: signed(magnitudes[2]) });
    const absRow = random() < 0.12 ? ZERO : intMag();
    given.push({ abs: absRow });
    if (difficulty === 'advanced') given.push({ abs: neg(intMag()) });
    // Row values must be distinct so no two rows look identical.
  }
  const keyOf = (g: TableRowSpec['given']): string =>
    Object.entries(g)
      .map(([column, value]) => `${column}:${t(value, style)}`)
      .join('|');
  if (new Set(given.map(keyOf)).size !== given.length) throw new Error('tableComplete: duplicate rows');
  const rows: TableRowSpec[] = shuffle(given, random).map((g) => ({ given: g }));
  const rowText = (spec: TableRowSpec): string => {
    const solutions = rowSolutions(spec.given);
    if (solutions.length === 0) return '∅';
    if (solutions.length === 2) {
      const m = t(solutions[0].abs, style);
      return `±${m} | ∓${m} | ${m}`;
    }
    const [row] = solutions;
    return `${t(row.number, style)} | ${t(row.opposite, style)} | ${t(row.abs, style)}`;
  };
  return make(ctx, 'tableComplete', {
    promptKey: key('prompt.tableComplete'),
    response: { type: 'table', rows, style },
    explanationKey: key('explain.table'),
    steps: rows.map(rowText),
    answerText: rows.map(rowText).join(' ; '),
  });
}

// --- 6/7. distance of two numbers -----------------------------------------------------

const EVEN_DISTANCES = [4, 6, 8, 10, 12, 14, 24, 30];
const ODD_DISTANCES = [1, 3, 5, 7, 9, 15, 11, 13];
const DECIMAL_DISTANCES = [rat(3, 5), rat(3, 2), rat(12, 5), rat(5, 2), rat(7, 2), rat(9, 5)];

function distanceOpposites(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const useDecimal = difficulty === 'advanced' && random() < 0.6;
  const d = useDecimal
    ? pickRandom(random, DECIMAL_DISTANCES)
    : rat(pickRandom(random, random() < 0.5 ? EVEN_DISTANCES : ODD_DISTANCES));
  const half = rat(d.n, d.d * 2);
  const style: NumberStyle = isInteger(half) ? 'auto' : 'decimal';
  const relation: PairRelation = { distance: d, opposites: true };
  const dText = t(d, isInteger(d) ? 'auto' : 'decimal');
  const traps: Trap[] = [
    { answer: encodePair(neg(d), d, style), messageKey: key('trap.halfDistance') },
    { answer: encodePair(d, neg(d), style), messageKey: key('trap.halfDistance') },
  ];
  return make(ctx, 'distanceOpposites', {
    promptKey: key('prompt.distanceOpposites'),
    promptValues: { distance: dText },
    response: { type: 'pair', relation, style, example: [neg(half), half] },
    explanationKey: key('explain.distanceOpposites'),
    explanationValues: { distance: dText, half: t(half, style) },
    steps: [`${dText} ÷ 2 = ${t(half, style)}`, `${t(neg(half), style)} ↔ ${t(half, style)}`],
    traps,
    answerText: `${t(neg(half), style)}, ${t(half, style)}`,
  });
}

function distanceNonOpposites(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const useDecimal = random() < 0.4;
  const d = useDecimal ? pickRandom(random, DECIMAL_DISTANCES) : rat(pickRandom(random, [2, 3, 4, 5, 6, 8, 9, 10, 12]));
  const dStyle: NumberStyle = isInteger(d) ? 'auto' : 'decimal';
  const half = rat(d.n, d.d * 2);
  let start = rat(randomInt(random, -4, 4));
  const exampleEnd = (): Rational => rat(start.n * d.d + d.n, d.d);
  if (eq(start, neg(half))) start = rat(start.n + 1, start.d);
  const end = exampleEnd();
  const style: NumberStyle = isInteger(d) ? 'auto' : 'decimal';
  const relation: PairRelation = { distance: d, opposites: false };
  const traps: Trap[] = [
    { answer: encodePair(neg(half), half, style), messageKey: key('trap.areOpposites') },
    { answer: encodePair(half, neg(half), style), messageKey: key('trap.areOpposites') },
  ];
  return make(ctx, 'distanceNonOpposites', {
    promptKey: key('prompt.distanceNonOpposites'),
    promptValues: { distance: t(d, dStyle) },
    response: { type: 'pair', relation, style, example: [start, end] },
    explanationKey: key('explain.distanceNonOpposites'),
    explanationValues: { distance: t(d, dStyle), a: t(start, style), b: t(end, style) },
    steps: [`${t(start, style)}, ${t(end, style)}`],
    traps,
    answerText: `${t(start, style)}, ${t(end, style)}`,
  });
}

// --- 8. impossible ---------------------------------------------------------------------

export const IMPOSSIBLE_IDS = [
  'bothPositive',
  'bothNegative',
  'distanceNegative',
  'distancePositive',
  'differentAbs',
  'sameAbsNotOpp',
  'sameAbs',
  'oneEach',
] as const;
export type ImpossibleId = (typeof IMPOSSIBLE_IDS)[number];

/** Does the pair (a, b) satisfy condition `id`? `param` is the distance for the distance cases. */
export function impossibleHolds(id: string, a: Rational, b: Rational, param?: Rational): boolean {
  const opposites = eq(a, neg(b));
  switch (id) {
    case 'bothPositive':
      return opposites && sign(a) > 0 && sign(b) > 0;
    case 'bothNegative':
      return opposites && sign(a) < 0 && sign(b) < 0;
    case 'distanceNegative':
    case 'distancePositive':
      return opposites && param !== undefined && eq(distance(a, b), param);
    case 'differentAbs':
      return opposites && !eq(abs(a), abs(b));
    case 'sameAbsNotOpp':
      return !eq(a, b) && eq(abs(a), abs(b)) && !opposites;
    case 'sameAbs':
      return opposites && eq(abs(a), abs(b)) && !isZero(a);
    case 'oneEach':
      return opposites && sign(a) > 0 && sign(b) < 0;
    default:
      return false;
  }
}

const HALF_GRID: Rational[] = Array.from({ length: 49 }, (_, i) => rat(i - 24, 2));

function conditionIsPossible(id: string, param?: Rational): boolean {
  return HALF_GRID.some((a) => HALF_GRID.some((b) => impossibleHolds(id, a, b, param)));
}

function impossible(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const variant = pickRandom(random, ['choice', 'choice', 'choice', 'absSet', 'posOwnOpp']);
  if (variant === 'absSet' || variant === 'posOwnOpp') {
    let solutions: Rational[];
    let style: NumberStyle = 'auto';
    let expression: string;
    let promptValues: Record<string, string> | undefined;
    if (variant === 'posOwnOpp') {
      solutions = [];
      expression = 'x > 0,  x = -x';
    } else {
      const kind = pickRandom(random, ['pos', 'pos', 'neg', 'neg', 'zero', 'dec']);
      let v: Rational;
      if (kind === 'zero') v = ZERO;
      else if (kind === 'dec') {
        v = randomTenths(random, 9);
        style = 'decimal';
        v = abs(v);
      } else v = rat(randomInt(random, 2, 25) * (kind === 'neg' ? -1 : 1));
      solutions = sign(v) > 0 ? [v, neg(v)] : isZero(v) ? [ZERO] : [];
      expression = `|x| = ${t(v, style)}`;
      promptValues = { value: t(v, style) };
    }
    const explain = variant === 'posOwnOpp' ? 'posOwnOpp' : solutions.length === 0 ? 'absNone' : 'absSet';
    return make(ctx, 'impossible', {
      promptKey: key(variant === 'posOwnOpp' ? 'prompt.impossible.posOwnOpp' : 'prompt.impossible.absSet'),
      promptValues,
      expression,
      response: { type: 'set', solutions, style },
      explanationKey: key(`explain.impossible.${explain}`),
      explanationValues: promptValues,
      answerText: answerListText(solutions, style),
    });
  }
  const id = pickRandom(random, IMPOSSIBLE_IDS);
  let param: Rational | undefined;
  if (id === 'distanceNegative') param = rat(-pickRandom(random, [2, 4, 6, 8]));
  if (id === 'distancePositive') param = rat(pickRandom(random, [3, 5, 7, 8, 9, 10]));
  const possible = conditionIsPossible(id, param);
  const traps: Trap[] = [
    possible
      ? { answer: 'no', messageKey: 'signedFoundation.misconception.noneButThereAre' }
      : { answer: 'yes', messageKey: 'signedFoundation.misconception.impossibleCondition' },
  ];
  return make(ctx, 'impossible', {
    promptKey: key(`prompt.impossible.${id}`),
    promptValues: param ? { distance: t(param) } : undefined,
    response: { type: 'choice', options: YES_NO_OPTIONS, correctIds: [possible ? 'yes' : 'no'] },
    explanationKey: key(`explain.impossible.${id}`),
    explanationValues: param ? { distance: t(param) } : undefined,
    traps,
    answerText: possible ? 'yes' : 'no',
  });
}

// --- 9. zeroReasoning --------------------------------------------------------------------

function zeroReasoning(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const variant =
    difficulty === 'basic'
      ? pickRandom(random, ['self', 'opposite', 'self'])
      : difficulty === 'intermediate'
        ? 'set'
        : pickRandom(random, ['another', 'set']);
  if (variant === 'self') {
    const extra = rat(pickRandom(random, [10, 2, 5, 7]));
    const options = numberChoices(ZERO, [rat(1), rat(-1), extra], random);
    const traps: Trap[] = ['1', '-1', t(extra)].map((answer) => ({ answer, messageKey: key('trap.notSelfOpposite') }));
    return make(ctx, 'zeroReasoning', {
      promptKey: key('prompt.zero.self'),
      response: { type: 'choice', options, correctIds: ['0'] },
      explanationKey: key('explain.zero.self'),
      traps,
      answerText: '0',
    });
  }
  if (variant === 'opposite') {
    return make(ctx, 'zeroReasoning', {
      promptKey: key('prompt.zero.opposite'),
      expression: '0',
      response: { type: 'numeric', accept: { kind: 'equals', values: [ZERO] }, style: 'auto', example: ZERO },
      explanationKey: key('explain.zero.opposite'),
      answerText: '0',
    });
  }
  if (variant === 'set') {
    return make(ctx, 'zeroReasoning', {
      promptKey: key('prompt.zero.set'),
      expression: 'x = -x',
      response: { type: 'set', solutions: [ZERO], style: 'auto' },
      explanationKey: key('explain.zero.set'),
      answerText: '0',
    });
  }
  return make(ctx, 'zeroReasoning', {
    promptKey: key('prompt.zero.another'),
    response: { type: 'choice', options: YES_NO_OPTIONS, correctIds: ['no'] },
    explanationKey: key('explain.zero.another'),
    traps: [{ answer: 'yes', messageKey: key('trap.notSelfOpposite') }],
    answerText: 'no',
  });
}

// --- 10. oppositeTF ----------------------------------------------------------------------

export interface Claim {
  id: string;
  truth: boolean;
  /** Plain enough for the basic level. */
  basic: boolean;
  /** For claims about every number x: does the claim hold for x? */
  holds?: (x: Rational) => boolean;
  /** Numbers x for which a false claim fails (a valid counterexample). */
  counter?: Constraint;
  counterExample?: Rational;
}

export const CLAIMS: Claim[] = [
  { id: 'posNegOpp', truth: true, basic: true, holds: (x) => sign(x) <= 0 || sign(neg(x)) < 0 },
  { id: 'negNoOpp', truth: false, basic: true, holds: (x) => sign(x) >= 0, counter: { kind: 'sign', sign: 'negative' }, counterExample: rat(-3) },
  { id: 'oppNegPos', truth: true, basic: true, holds: (x) => sign(x) >= 0 || sign(neg(x)) > 0 },
  { id: 'everyHasOpp', truth: true, basic: true },
  { id: 'oneSelfOpp', truth: true, basic: false },
  { id: 'alwaysGreater', truth: false, basic: false, holds: (x) => cmp(x, neg(x)) > 0, counter: { kind: 'sign', sign: 'nonpositive' }, counterExample: rat(-2) },
  { id: 'minusXNeg', truth: false, basic: false, holds: (x) => sign(neg(x)) < 0, counter: { kind: 'sign', sign: 'nonpositive' }, counterExample: rat(-2) },
  { id: 'alwaysDifferent', truth: false, basic: false, holds: (x) => !eq(x, neg(x)), counter: { kind: 'equals', values: [ZERO] }, counterExample: ZERO },
  { id: 'diffAbs', truth: false, basic: false, holds: (x) => !eq(abs(x), abs(neg(x))) },
  { id: 'sameAbsOpp', truth: true, basic: false },
  { id: 'posGreater', truth: true, basic: false },
];

function oppositeTF(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const pool = difficulty === 'basic' ? CLAIMS.filter((c) => c.basic) : CLAIMS;
  const wantCounter = difficulty === 'advanced' && random() < 0.4;
  const claim = wantCounter ? pickRandom(random, CLAIMS.filter((c) => c.counter)) : pickRandom(random, pool);
  if (wantCounter && claim.counter && claim.counterExample) {
    const witness = rat(5);
    return make(ctx, 'oppositeTF', {
      promptKey: key(`prompt.tfCounter.${claim.id}`),
      response: { type: 'numeric', accept: claim.counter, style: 'auto', example: claim.counterExample },
      explanationKey: key(`explain.tf.${claim.id}`),
      traps: [{ answer: t(witness), messageKey: key('trap.counterFits') }],
      answerText: t(claim.counterExample),
    });
  }
  return make(ctx, 'oppositeTF', {
    promptKey: key(`prompt.tf.${claim.id}`),
    response: { type: 'choice', options: TRUE_FALSE_OPTIONS, correctIds: [claim.truth ? 'true' : 'false'] },
    explanationKey: key(`explain.tf.${claim.id}`),
    traps: [
      claim.truth
        ? { answer: 'false', messageKey: key('trap.claimTrue') }
        : { answer: 'true', messageKey: key('trap.claimFalse') },
    ],
    answerText: claim.truth ? 'true' : 'false',
  });
}

// --- 11. compareWithOpposite ----------------------------------------------------------------

function compareWithOpposite(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const greaterVariant = difficulty !== 'basic' && random() < 0.4;
  let value: Rational;
  let style: NumberStyle = 'auto';
  if (difficulty === 'basic') value = random() < 0.15 ? ZERO : randomNonZero(random, 12);
  else {
    const flavor = pickRandom(random, ['decimal', 'fraction', 'integer'] as Flavor[]);
    if (flavor === 'integer') value = randomNonZero(random, 30);
    else {
      const drawn = drawValue(random, flavor);
      value = drawn.value;
      style = drawn.style === 'mixed' ? 'fraction' : drawn.style;
    }
  }
  const opposite = neg(value);
  const explainKey = isZero(value) ? 'zero' : sign(value) < 0 ? 'negative' : 'positive';
  if (greaterVariant) {
    const bigger = sign(value) > 0 ? value : opposite;
    const smaller = neg(bigger);
    return make(ctx, 'compareWithOpposite', {
      promptKey: key('prompt.compareGreater'),
      expression: `${t(value, style)} ↔ ${t(opposite, style)}`,
      response: {
        type: 'choice',
        options: shuffle([smaller, bigger], random).map((v) => ({ id: t(v, style), label: t(v, style) })),
        correctIds: [t(bigger, style)],
      },
      explanationKey: key(`explain.compare.${explainKey}`),
      explanationValues: { value: t(value, style), opposite: t(opposite, style) },
      traps: [{ answer: t(smaller, style), messageKey: key('trap.negLooksBigger') }],
      answerText: t(bigger, style),
    });
  }
  const left = random() < 0.5 ? value : opposite;
  const right = neg(left);
  const correct = comparisonOf(left, right);
  const traps: Trap[] = COMPARISON_OPTIONS.filter((o) => o.id !== correct && !isZero(value)).map((o) => ({
    answer: o.id,
    messageKey: key(o.id === '=' ? 'trap.equalAbs' : 'trap.negLooksBigger'),
  }));
  return make(ctx, 'compareWithOpposite', {
    promptKey: key('prompt.compare'),
    expression: `${t(left, style)} □ ${t(right, style)}`,
    response: { type: 'choice', options: COMPARISON_OPTIONS, correctIds: [correct] },
    explanationKey: key(`explain.compare.${explainKey}`),
    explanationValues: { value: t(left, style), opposite: t(right, style) },
    traps,
    answerText: correct,
  });
}

// --- 12. partialLineOpposite ------------------------------------------------------------------

function partialLineOpposite(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const limit = randomInt(random, 4, 6);
  const scale = makeScale(-limit, limit, 1);
  const zeroIndex = limit;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const a = randomNonZero(random, limit);
    const target = neg(a);
    const near = rat(target.n + (random() < 0.5 ? 1 : -1));
    const used: Rational[] = [a, target];
    const decoys: Rational[] = [];
    for (const candidate of [near, rat(randomInt(random, -limit, limit)), rat(randomInt(random, -limit, limit))]) {
      if (cmp(candidate, rat(-limit)) < 0 || cmp(candidate, rat(limit)) > 0) continue;
      if ([...used, ...decoys].some((v) => eq(v, candidate))) continue;
      decoys.push(candidate);
    }
    if (decoys.length < 2) continue;
    // Which ticks are labelled?
    let labelIndices: number[];
    let forceZeroLabel = true;
    if (difficulty === 'intermediate') labelIndices = [zeroIndex];
    else {
      forceZeroLabel = false;
      const forbidden = (v: number): boolean => v === 0 || v === a.n || v === target.n;
      const candidates = Array.from({ length: 2 * limit + 1 }, (_, i) => i - limit).filter((v) => !forbidden(v));
      const first = pickRandom(random, candidates);
      const second = pickRandom(random, candidates.filter((v) => Math.abs(v - first) >= 2));
      if (second === undefined) continue;
      labelIndices = [first + limit, second + limit];
    }
    const letters = shuffle(['B', 'C', 'D'], random);
    const placed = shuffle([target, ...decoys.slice(0, 2)], random);
    const points: LinePoint[] = [{ id: 'A', value: a, label: 'A' }];
    placed.forEach((value, i) => points.push({ id: letters[i], value, label: letters[i] }));
    const correctId = points.find((p) => eq(p.value, target))?.id;
    if (!correctId) continue;
    const reveal: LineAnnotation[] = [
      { kind: 'marker', value: ZERO, label: '0' },
      { kind: 'hop', from: a, to: target },
    ];
    return make(ctx, 'partialLineOpposite', {
      promptKey: key('prompt.partialLine'),
      line: {
        scale,
        labels: { kind: 'some', indices: labelIndices },
        forceZeroLabel,
        labelStyle: 'auto',
        points,
        reveal,
      },
      response: { type: 'pickPoint', correctIds: [correctId] },
      explanationKey: key('explain.partialLine'),
      explanationValues: { point: correctId },
      traps: [{ answer: 'A', messageKey: key('trap.sameNumber') }],
      answerText: correctId,
    });
  }
  throw new Error('partialLineOpposite: no layout found');
}

// --- 13. lettersOpposites -----------------------------------------------------------------------

interface Statement {
  text: string;
  test: (a: Rational, b: Rational) => boolean;
}

const LETTER_STATEMENTS: Statement[] = [
  { text: 'A < 0', test: (a) => sign(a) < 0 },
  { text: 'A > 0', test: (a) => sign(a) > 0 },
  { text: 'B < 0', test: (_a, b) => sign(b) < 0 },
  { text: 'B > 0', test: (_a, b) => sign(b) > 0 },
  { text: 'A = B', test: (a, b) => eq(a, b) },
  { text: 'A < B', test: (a, b) => cmp(a, b) < 0 },
  { text: 'A > B', test: (a, b) => cmp(a, b) > 0 },
  { text: '|A| = |B|', test: (a, b) => eq(abs(a), abs(b)) },
  { text: '|A| > |B|', test: (a, b) => cmp(abs(a), abs(b)) > 0 },
  { text: '|A| < |B|', test: (a, b) => cmp(abs(a), abs(b)) < 0 },
];

const LETTER_DOMAIN: Rational[] = [-3, -2, -1, 0, 1, 2, 3].flatMap((n) => [rat(n), rat(2 * n + 1, 2)]);

const PREMISES = ['A > 0', 'A < 0', 'B > 0', 'B < 0', 'A < B', 'A > B'];

function lettersOpposites(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const premiseText = random() < 0.2 ? null : pickRandom(random, PREMISES);
  const premise = premiseText ? LETTER_STATEMENTS.find((s) => s.text === premiseText) : undefined;
  const domain = LETTER_DOMAIN.filter((a) => (premise ? premise.test(a, neg(a)) : true));
  const alwaysTrue = (s: Statement): boolean => domain.every((a) => s.test(a, neg(a)));
  const candidates = LETTER_STATEMENTS.filter((s) => s.text !== premiseText);
  const trues = candidates.filter(alwaysTrue);
  const falses = candidates.filter((s) => !alwaysTrue(s));
  if (trues.length === 0 || falses.length < 3) throw new Error('lettersOpposites: bad pool');
  const right = pickRandom(random, trues);
  const wrong = shuffle(falses, random).slice(0, 3);
  const sameSide: Record<string, string> = { 'A > 0': 'B > 0', 'A < 0': 'B < 0', 'B > 0': 'A > 0', 'B < 0': 'A < 0' };
  const traps: Trap[] = wrong.map((s) => ({
    answer: s.text,
    messageKey: key(
      s.text === 'A = B'
        ? 'trap.sameNumber'
        : premiseText && sameSide[premiseText] === s.text
          ? 'trap.sameSide'
          : 'trap.confusion',
    ),
  }));
  return make(ctx, 'lettersOpposites', {
    promptKey: key(premiseText ? 'prompt.lettersGiven' : 'prompt.lettersPlain'),
    expression: premiseText ?? undefined,
    response: {
      type: 'choice',
      options: shuffle([right, ...wrong], random).map((s) => ({ id: s.text, label: s.text })),
      correctIds: [right.text],
    },
    explanationKey: key(premiseText ? 'explain.lettersGiven' : 'explain.lettersPlain'),
    traps,
    answerText: right.text,
  });
}

// --- 14. oppositeAbsRelation -----------------------------------------------------------------------

function oppositeAbsRelation(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const variants = difficulty === 'intermediate' ? ['absFromOpposite'] : ['xFromAbs', 'oppositeSet', 'distanceHalf', 'absFromOpposite'];
  const variant = pickRandom(random, variants);
  const flavor: Flavor = pickRandom(random, ['integer', 'decimal', 'fraction'] as Flavor[]);
  const { value: drawn, style: drawnStyle } = drawValue(random, flavor);
  const style: NumberStyle = drawnStyle === 'mixed' ? 'fraction' : drawnStyle;
  const m = abs(drawn);
  if (variant === 'absFromOpposite') {
    const givenOpposite = drawn; // the opposite of x
    const x = neg(givenOpposite);
    return make(ctx, 'oppositeAbsRelation', {
      promptKey: key('prompt.absFromOpposite'),
      promptValues: { value: t(givenOpposite, style) },
      expression: `-x = ${t(givenOpposite, style)},  |x| = ?`,
      response: { type: 'numeric', accept: { kind: 'equals', values: [m] }, style, example: m },
      explanationKey: key('explain.absFromOpposite'),
      explanationValues: { value: t(givenOpposite, style), x: t(x, style), answer: t(m, style) },
      steps: [`x = ${t(x, style)}`, `|x| = ${t(m, style)}`],
      traps: dedupeTraps(
        [
          { answer: t(neg(m), style), messageKey: key('trap.absNotNegative') },
          { answer: t(x, style), messageKey: key('trap.absNotNegative') },
        ],
        [t(m, style)],
      ),
      answerText: t(m, style),
    });
  }
  if (variant === 'xFromAbs') {
    const negative = random() < 0.5;
    const x = negative ? neg(m) : m;
    return make(ctx, 'oppositeAbsRelation', {
      promptKey: key(negative ? 'prompt.xFromAbsNegative' : 'prompt.xFromAbsPositive'),
      promptValues: { abs: t(m, style) },
      expression: `|x| = ${t(m, style)}`,
      response: { type: 'numeric', accept: { kind: 'equals', values: [x] }, style, example: x },
      explanationKey: key('explain.xFromAbs'),
      explanationValues: { abs: t(m, style), answer: t(x, style) },
      traps: [{ answer: t(neg(x), style), messageKey: key('trap.wrongSide') }],
      answerText: t(x, style),
    });
  }
  if (variant === 'oppositeSet') {
    const solutions = [neg(m), m];
    return make(ctx, 'oppositeAbsRelation', {
      promptKey: key('prompt.oppositeSet'),
      promptValues: { abs: t(m, style) },
      expression: `|x| = ${t(m, style)}`,
      response: { type: 'set', solutions, style },
      explanationKey: key('explain.oppositeSet'),
      explanationValues: { abs: t(m, style) },
      answerText: answerListText(solutions, style),
    });
  }
  // distanceHalf
  const total = rat(m.n * 2, m.d);
  return make(ctx, 'oppositeAbsRelation', {
    promptKey: key('prompt.distanceHalf'),
    promptValues: { distance: t(total, style) },
    response: { type: 'numeric', accept: { kind: 'equals', values: [m] }, style, example: m },
    explanationKey: key('explain.distanceHalf'),
    explanationValues: { distance: t(total, style), answer: t(m, style) },
    steps: [`${t(total, style)} ÷ 2 = ${t(m, style)}`],
    traps: [{ answer: t(total, style), messageKey: key('trap.distanceWhole') }],
    answerText: t(m, style),
  });
}

// --- 15. contextOpposites ---------------------------------------------------------------------------

type ContextId = 'diver' | 'floors' | 'temp' | 'bank' | 'walk';
const CONTEXTS: ContextId[] = ['diver', 'floors', 'temp', 'bank', 'walk'];

function contextOpposites(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const context = pickRandom(random, CONTEXTS);
  const kind = difficulty === 'basic' ? 'signed' : pickRandom(random, ['opposite', 'distance', 'pair', 'distance']);
  const decimalOk = context === 'diver' || context === 'temp' || context === 'bank';
  const useDecimal = difficulty !== 'basic' && decimalOk && random() < 0.4;
  const walkLike = context === 'walk';
  let n: Rational;
  if (useDecimal) n = rat(2 * randomInt(random, 1, 9) + 1, 2);
  else if (walkLike) n = rat(pickRandom(random, [10, 15, 20, 25, 30, 40, 50]));
  else if (context === 'floors') n = rat(randomInt(random, 1, 5));
  else n = rat(randomInt(random, 2, 9));
  const style: NumberStyle = isInteger(n) ? 'auto' : 'decimal';
  const nText = t(n, style);
  const values = { n: nText, signedN: `+${nText}` };
  if (kind === 'signed') {
    const positive = random() < 0.5;
    const answer = positive ? n : neg(n);
    return make(ctx, 'contextOpposites', {
      promptKey: key(`prompt.context.signed.${context}.${positive ? 'pos' : 'neg'}`),
      promptValues: values,
      response: { type: 'numeric', accept: { kind: 'equals', values: [answer] }, style, example: answer },
      explanationKey: key('explain.context.signed'),
      explanationValues: { n: nText, answer: t(answer, style) },
      traps: [{ answer: t(neg(answer), style), messageKey: key('trap.contextSign') }],
      answerText: t(answer, style),
    });
  }
  if (kind === 'opposite') {
    const answer = neg(n);
    return make(ctx, 'contextOpposites', {
      promptKey: key(`prompt.context.opposite.${context}`),
      promptValues: values,
      response: { type: 'numeric', accept: { kind: 'equals', values: [answer] }, style, example: answer },
      explanationKey: key('explain.context.opposite'),
      explanationValues: { n: nText, answer: t(answer, style) },
      traps: [{ answer: t(n, style), messageKey: key('trap.sameNumber') }],
      answerText: t(answer, style),
    });
  }
  if (kind === 'distance') {
    const total = rat(n.n * 2, n.d);
    return make(ctx, 'contextOpposites', {
      promptKey: key(`prompt.context.distance.${context}`),
      promptValues: values,
      response: { type: 'numeric', accept: { kind: 'equals', values: [total] }, style, example: total },
      explanationKey: key('explain.context.distance'),
      explanationValues: { n: nText, answer: t(total, style) },
      steps: [`${nText} + ${nText} = ${t(total, style)}`],
      traps: [{ answer: nText, messageKey: key('trap.distanceHalf') }],
      answerText: t(total, style),
    });
  }
  return make(ctx, 'contextOpposites', {
    promptKey: key(`prompt.context.pair.${context}`),
    promptValues: values,
    response: {
      type: 'pair',
      relation: { opposites: true, each: { kind: 'absEquals', value: n } },
      style,
      example: [neg(n), n],
    },
    explanationKey: key('explain.context.pair'),
    explanationValues: { n: nText },
    answerText: `${t(neg(n), style)}, ${t(n, style)}`,
  });
}

// --- 16. countBetween ------------------------------------------------------------------------------

function countBetween(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const half = random() < 0.4;
  const k = half ? rat(2 * randomInt(random, 0, 8) + 1, 2) : rat(randomInt(random, 1, 12));
  const style: NumberStyle = half ? 'decimal' : 'auto';
  const count = integersBetween(neg(k), k);
  const value = flip(random, k);
  const inclusive = integersBetween(neg(k), k, true);
  const traps: Trap[] = [
    { answer: String(inclusive), messageKey: key('trap.endpoints') },
    { answer: String(count - 1), messageKey: key('trap.zeroCounts') },
    { answer: String((count - 1) / 2), messageKey: key('trap.oneSide') },
  ];
  return make(ctx, 'countBetween', {
    promptKey: key('prompt.countBetween'),
    expression: `${t(value, style)} ↔ ${t(neg(value), style)}`,
    response: { type: 'numeric', accept: { kind: 'equals', values: [rat(count)] }, style: 'auto', example: rat(count) },
    explanationKey: key('explain.countBetween'),
    explanationValues: { low: t(neg(k), style), high: t(k, style), answer: String(count) },
    traps: dedupeTraps(traps, [String(count)]),
    answerText: String(count),
  });
}

/** How many integers n satisfy low < n < high (or low <= n <= high). */
function integersBetween(low: Rational, high: Rational, inclusive = false): number {
  let total = 0;
  for (let n = Math.floor(low.n / low.d) - 1; n <= Math.ceil(high.n / high.d) + 1; n += 1) {
    const c1 = cmp(rat(n), low);
    const c2 = cmp(rat(n), high);
    if (inclusive ? c1 >= 0 && c2 <= 0 : c1 > 0 && c2 < 0) total += 1;
  }
  return total;
}

// --- 17. minusMeanings -------------------------------------------------------------------------------

function minusMeanings(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const variant = pickRandom(random, ['value', 'value', 'which', 'outside', 'inside']);
  if (variant === 'value') {
    const flavor = pickRandom(random, ['integer', 'integer', 'decimal'] as Flavor[]);
    let x: Rational = random() < 0.12 ? ZERO : drawValue(random, flavor).value;
    const style: NumberStyle = flavor === 'decimal' ? 'decimal' : 'auto';
    if (flavor === 'decimal' && isZero(x)) x = rat(-5, 2);
    const answer = neg(x);
    return make(ctx, 'minusMeanings', {
      promptKey: key('prompt.minusValue'),
      expression: `x = ${t(x, style)},  -x = ?`,
      response: { type: 'numeric', accept: { kind: 'equals', values: [answer] }, style, example: answer },
      explanationKey: key('explain.minus.value'),
      explanationValues: { x: t(x, style), answer: t(answer, style) },
      traps: isZero(x) ? [] : [{ answer: t(x, style), messageKey: key('trap.minusIsNegative') }],
      answerText: t(answer, style),
    });
  }
  if (variant === 'which') {
    const a = rat(randomInt(random, 2, 9));
    const options: { text: string; value: Rational }[] = [
      { text: `-(+${a.n})`, value: neg(a) },
      { text: `-(-${a.n})`, value: a },
      { text: `|-${a.n}|`, value: a },
      { text: `1/${a.n}`, value: rat(1, a.n) },
    ];
    const correct = options.filter((o) => eq(o.value, neg(a)));
    if (correct.length !== 1) throw new Error('minusMeanings: ambiguous options');
    return make(ctx, 'minusMeanings', {
      promptKey: key('prompt.minusWhich'),
      promptValues: { value: t(a) },
      response: {
        type: 'choice',
        options: shuffle(options, random).map((o) => ({ id: o.text, label: o.text })),
        correctIds: [correct[0].text],
      },
      explanationKey: key('explain.minus.which'),
      explanationValues: { value: t(a), answer: t(neg(a)) },
      traps: options
        .filter((o) => o !== correct[0])
        .map((o) => ({ answer: o.text, messageKey: key(o.text.startsWith('1/') ? 'trap.reciprocal' : o.text.startsWith('|') ? 'trap.absNotOpposite' : 'trap.minusIsNegative') })),
      answerText: correct[0].text,
    });
  }
  const a = rat(randomInt(random, 2, 9));
  const inside = variant === 'inside';
  const optionKeys = ['opposite', 'negative', 'absolute'];
  return make(ctx, 'minusMeanings', {
    promptKey: key(inside ? 'prompt.minusInside' : 'prompt.minusOutside'),
    expression: inside ? `-(-${a.n})` : `-(+${a.n})`,
    response: {
      type: 'choice',
      options: shuffle(optionKeys, random).map((id) => ({ id, labelKey: key(`option.minus.${id}`) })),
      correctIds: [inside ? 'negative' : 'opposite'],
    },
    explanationKey: key(inside ? 'explain.minus.inside' : 'explain.minus.outside'),
    explanationValues: { value: t(a) },
    traps: [
      inside
        ? { answer: 'opposite', messageKey: key('trap.minusOutsideInside') }
        : { answer: 'negative', messageKey: key('trap.minusOutsideInside') },
    ],
    answerText: inside ? 'negative' : 'opposite',
  });
}

// --- 18. openPlaceOpposites ----------------------------------------------------------------------------

export const OPEN_CASES = ['between', 'oppGreater', 'oppLess', 'smallerThanOpp', 'oppBetween', 'farApart'] as const;

function openPlaceOpposites(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const half = random() < 0.35;
  const limit = rat(8);
  const step = half ? rat(1, 2) : rat(1);
  const style: NumberStyle = half ? 'decimal' : 'auto';
  const scale = makeScale(neg(limit), limit, step);
  const id = pickRandom(random, OPEN_CASES);
  let accept: Constraint;
  let promptValues: Record<string, string> | undefined;
  const points: LinePoint[] = [];
  let reveal: LineAnnotation[] | undefined;
  switch (id) {
    case 'between': {
      const p = flip(random, half ? rat(randomInt(random, 5, 13), 2) : rat(randomInt(random, 2, 6)));
      accept = { kind: 'between', low: neg(abs(p)), high: abs(p) };
      points.push({ id: 'P', value: p, label: 'P' });
      reveal = [
        { kind: 'marker', value: neg(p), label: t(neg(p), style) },
        { kind: 'span', from: neg(abs(p)), to: abs(p) },
      ];
      break;
    }
    case 'oppGreater': {
      const bound = rat(randomInt(random, 1, 4));
      accept = { kind: 'all', of: [{ kind: 'sign', sign: 'negative' }, { kind: 'absGreater', bound }] };
      promptValues = { bound: t(bound) };
      break;
    }
    case 'oppLess': {
      const bound = rat(randomInt(random, 1, 4));
      accept = { kind: 'all', of: [{ kind: 'sign', sign: 'positive' }, { kind: 'absGreater', bound }] };
      promptValues = { bound: t(neg(bound)) };
      break;
    }
    case 'smallerThanOpp':
      accept = { kind: 'sign', sign: 'negative' };
      break;
    case 'oppBetween': {
      const low = rat(randomInt(random, 0, 3));
      const high = rat(randomInt(random, low.n + 3, 7));
      accept = { kind: 'between', low: neg(high), high: neg(low) };
      promptValues = { low: t(low), high: t(high) };
      break;
    }
    default: {
      const bound = rat(randomInt(random, 2, 3) * 2);
      accept = { kind: 'absGreater', bound: rat(bound.n, 2) };
      promptValues = { bound: t(bound) };
    }
  }
  const ticks = intervalCount(scale) ?? 0;
  const candidates = Array.from({ length: ticks + 1 }, (_, i) => tickAt(scale, i)).filter((v) => satisfies(v, accept));
  if (candidates.length === 0) throw new Error('openPlaceOpposites: no valid tick');
  const example = candidates[Math.floor(candidates.length / 2)];
  const base: Body = {
    promptKey: key(`prompt.open.${id}`),
    promptValues,
    line: {
      scale,
      labels: half ? { kind: 'some', indices: Array.from({ length: 17 }, (_, i) => i * 2) } : { kind: 'all' },
      labelStyle: half ? 'decimal' : 'auto',
      points,
      reveal,
    },
    response: { type: 'place', target: example, snap: step, tolerance: ZERO, style, accept },
    explanationKey: key('explain.openPlace'),
    explanationValues: { example: t(example, style) },
    answerText: t(example, style),
  };
  return make(ctx, 'openPlaceOpposites', base);
}

// --- 19. doubleOpposite --------------------------------------------------------------------------------

function doubleOpposite(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const variant = difficulty === 'intermediate' ? pickRandom(random, ['words', 'eval']) : pickRandom(random, ['eval', 'eval', 'reverse', 'words']);
  const flavor: Flavor = pickRandom(random, ['integer', 'integer', 'decimal', 'fraction'] as Flavor[]);
  let { value: b, style } = drawValue(random, flavor);
  if (style === 'mixed') style = 'fraction';
  if (random() < 0.1) {
    b = ZERO;
    style = 'auto';
  }
  if (variant === 'words') {
    return make(ctx, 'doubleOpposite', {
      promptKey: key('prompt.doubleWords'),
      expression: sg(b, style),
      response: { type: 'numeric', accept: { kind: 'equals', values: [b] }, style, example: b },
      explanationKey: key('explain.double.words'),
      explanationValues: { value: t(b, style), opposite: t(neg(b), style) },
      steps: [`${t(b, style)} → ${t(neg(b), style)} → ${t(b, style)}`],
      traps: isZero(b) ? [] : [{ answer: t(neg(b), style), messageKey: key('trap.doubleFlip') }],
      answerText: t(b, style),
    });
  }
  if (variant === 'reverse') {
    return make(ctx, 'doubleOpposite', {
      promptKey: key('prompt.doubleReverse'),
      promptValues: { value: t(b, style) },
      response: { type: 'numeric', accept: { kind: 'equals', values: [b] }, style, example: b },
      explanationKey: key('explain.double.reverse'),
      explanationValues: { value: t(b, style) },
      traps: isZero(b) ? [] : [{ answer: t(neg(b), style), messageKey: key('trap.doubleFlip') }],
      answerText: t(b, style),
    });
  }
  const times = difficulty === 'intermediate' ? 2 : pickRandom(random, [2, 3, 3, 4]);
  let expression = `-(${sg(b, style)})`;
  for (let i = 1; i < times; i += 1) expression = `-(${expression})`;
  const answer = times % 2 === 0 ? b : neg(b);
  return make(ctx, 'doubleOpposite', {
    promptKey: key('prompt.doubleEval'),
    expression: `${expression} = ?`,
    response: { type: 'numeric', accept: { kind: 'equals', values: [answer] }, style, example: answer },
    explanationKey: key('explain.double.eval'),
    explanationValues: { value: t(b, style), answer: t(answer, style) },
    steps: Array.from({ length: times + 1 }, (_, i) => t(i % 2 === 0 ? b : neg(b), style)),
    traps: isZero(b) ? [] : [{ answer: t(neg(answer), style), messageKey: key('trap.doubleFlip') }],
    answerText: t(answer, style),
  });
}

// --- registry and session --------------------------------------------------------------------------------

const MAKERS: Record<string, (ctx: Ctx) => SignedQuestion> = {
  findOpposite,
  placeOpposite,
  identifyPairs,
  oppositeChoose,
  tableComplete,
  distanceOpposites,
  distanceNonOpposites,
  impossible,
  zeroReasoning,
  oppositeTF,
  compareWithOpposite,
  partialLineOpposite,
  lettersOpposites,
  oppositeAbsRelation,
  contextOpposites,
  countBetween,
  minusMeanings,
  openPlaceOpposites,
  doubleOpposite,
};

export const familiesFor = (difficulty: SignedDifficulty): string[] =>
  FAMILIES.filter((f) => f.difficulties.includes(difficulty)).map((f) => f.family);

export interface OppositeInput {
  difficulty: SignedDifficulty;
  count: number;
  seed?: number;
}

export function generateOppositeQuestions({ difficulty, count, seed }: OppositeInput) {
  const resolvedSeed = seed ?? newSeed();
  const order = shuffle(familiesFor(difficulty), createSeededRandom(resolvedSeed ^ 0x5bd1e995));
  return buildSession(count, resolvedSeed, (index, random) => {
    const family = index < order.length ? order[index] : pickRandom(random, order);
    return MAKERS[family]({ random, difficulty, index });
  });
}

export const oppositeNumbersActivity = defineSignedActivity({
  id: 'oppositeNumbers',
  i18nPrefix: 'signedFoundation.opposite',
  rulesVersion: 1,
  generate: generateOppositeQuestions,
});
