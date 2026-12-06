/**
 * Unit 1 of Grade 7 Signed Numbers: the number line (ציר המספרים).
 *
 * Every question is plain data (see ../question.ts). Each family below builds
 * one kind of question from a seeded random; nothing here grades an answer —
 * `gradeAnswer` does that from the data, mathematically.
 */
import {
  abs,
  add,
  cmp,
  distance,
  eq,
  isInteger,
  isZero,
  mul,
  neg,
  parseRational,
  rat,
  sign,
  sortAscending,
  sub,
  type NumberStyle,
  type Rational,
} from '../rational';
import {
  isConsistentLabelling,
  tickAt,
  tickIndexOf,
  tickValues,
  type LabelPlan,
  type LineScale,
} from '../numberLineModel';
import {
  encodeOrder,
  encodeSet,
  satisfies,
  type ChoiceOption,
  type Constraint,
  type LineAnnotation,
  type LinePoint,
  type LineSpec,
  type ResponseSpec,
  type SignedDifficulty,
  type SignedQuestion,
  type Trap,
} from '../question';
import {
  COMPARISON_OPTIONS,
  TRUE_FALSE_OPTIONS,
  buildSession,
  comparisonOf,
  defineSignedActivity,
  distinctValues,
  familyForIndex,
  makeScale,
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

const PREFIX = 'signedFoundation.numberLine';
const key = (group: string, name: string): string => `${PREFIX}.${group}.${name}`;
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

interface Ctx {
  random: Random;
  difficulty: SignedDifficulty;
  family: string;
  id: string;
}
type Fields = Omit<SignedQuestion, 'id' | 'unit' | 'family' | 'difficulty'>;
const build = (ctx: Ctx, fields: Fields): SignedQuestion => ({
  id: ctx.id,
  unit: 'numberLine',
  family: ctx.family,
  difficulty: ctx.difficulty,
  ...fields,
});

// --- small helpers -------------------------------------------------------------

const ALL: LabelPlan = { kind: 'all' };
const ONE = rat(1);
const scaleOf = (lowTicks: number, highTicks: number, step: Rational = ONE): LineScale =>
  makeScale(mul(rat(lowTicks), step), mul(rat(highTicks), step), step);
const multipleOf = (value: Rational, unit: Rational): boolean => isInteger(mul(value, rat(unit.d, unit.n)));
const labelWhere = (scale: LineScale, test: (value: Rational, index: number) => boolean): LabelPlan => ({
  kind: 'some',
  indices: tickValues(scale)
    .map((value, index) => (test(value, index) ? index : -1))
    .filter((index) => index >= 0),
});
const labelEvery = (scale: LineScale, every: number): LabelPlan => {
  const zero = tickIndexOf(scale, rat(0)) ?? 0;
  return labelWhere(scale, (_, index) => (((index - zero) % every) + every) % every === 0);
};
const point = (id: string, value: Rational, label = id): LinePoint => ({ id, value, label });
const numericOf = (accept: Constraint, example: Rational, style: NumberStyle = 'auto'): ResponseSpec => ({
  type: 'numeric',
  accept,
  style,
  example,
});
const exactly = (value: Rational, style: NumberStyle = 'auto'): ResponseSpec =>
  numericOf({ kind: 'equals', values: [value] }, value, style);
const ints = (random: Random, count: number, low: number, high: number, nonZero = false): Rational[] =>
  distinctValues(count, () => {
    let n = randomInt(random, low, high);
    while (nonZero && n === 0) n = randomInt(random, low, high);
    return rat(n);
  });
const signedFloor = (value: Rational): number => Math.floor(value.n / value.d);
const signedCeil = (value: Rational): number => Math.ceil(value.n / value.d);

/** Traps on numbers: dropped when the "wrong" value is actually accepted, deduplicated by text. */
function numberTraps(
  accept: Constraint,
  style: NumberStyle,
  candidates: Array<[Rational, string]>,
): Trap[] {
  const result: Trap[] = [];
  for (const [value, name] of candidates) {
    const answer = textOf(value, style);
    if (satisfies(value, accept) || result.some((trap) => trap.answer === answer)) continue;
    result.push({ answer, messageKey: key('trap', name) });
  }
  return result;
}
const idTraps = (ids: string[], name: string, correct: string[]): Trap[] =>
  ids.filter((id) => !correct.includes(id)).map((id) => ({ answer: id, messageKey: key('trap', name) }));

/** A line around two values, with a tick every `step` and a label on each whole number. */
function lineAround(low: Rational, high: Rational, step: Rational, points: LinePoint[], style?: NumberStyle): LineSpec {
  const scale = makeScale(rat(signedFloor(low) - 1), rat(signedCeil(high) + 1), step);
  const labels = eq(step, ONE) ? ALL : labelWhere(scale, (value) => isInteger(value));
  return { scale, labels, labelStyle: style, points };
}

// --- 1. readValue ----------------------------------------------------------------

function readValueInteger(ctx: Ctx): SignedQuestion {
  const half = randomInt(ctx.random, 4, 7);
  const value = randomNonZero(ctx.random, half);
  const accept: Constraint = { kind: 'equals', values: [value] };
  return build(ctx, {
    promptKey: key('prompt', 'readPoint'),
    promptValues: { point: 'P' },
    line: { scale: scaleOf(-half, half), labels: ALL, points: [point('P', value)] },
    response: exactly(value),
    explanationKey: key('explain', 'readPoint'),
    explanationValues: { value: textOf(value) },
    traps: numberTraps(accept, 'auto', [[neg(value), 'oppositeSign']]),
    answerText: textOf(value),
  });
}

function readValuePick(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const target = randomNonZero(random, 5);
  const others = distinctValues(2, () => randomNonZero(random, 6)).filter(
    (value) => !eq(value, target) && !eq(value, neg(target)),
  );
  const extra = distinctValues(2, () => randomNonZero(random, 6), 400).filter(
    (value) => !eq(value, target) && !eq(value, neg(target)),
  );
  const values = [target, neg(target), ...(others.length >= 2 ? others : extra).slice(0, 2)];
  if (values.length < 4) return readValuePick(ctx);
  const placed = shuffle(values, random).map((value, index) => point(LETTERS[index], value));
  const correct = placed.find((p) => eq(p.value, target))!;
  const opposite = placed.find((p) => eq(p.value, neg(target)))!;
  return build(ctx, {
    promptKey: key('prompt', 'readPick'),
    promptValues: { value: textOf(target) },
    line: { scale: scaleOf(-6, 6), labels: ALL, points: placed },
    response: { type: 'pickPoint', correctIds: [correct.id] },
    explanationKey: key('explain', 'readPick'),
    explanationValues: { value: textOf(target), point: correct.id },
    traps: [{ answer: opposite.id, messageKey: key('trap', 'oppositeSign') }],
    answerText: correct.id,
  });
}

/** A point on an unlabelled tick that has to be read from the labelled ones around it. */
function readBetween(
  ctx: Ctx,
  step: Rational,
  every: number,
  below: number,
  above: number,
  style: NumberStyle,
  mode: 'scaled' | 'decimal',
): SignedQuestion {
  const scale = scaleOf(-below, above, step);
  const candidates: number[] = [];
  for (let k = -below; k <= above; k += 1) if (k % every !== 0) candidates.push(k);
  const k = pickRandom(ctx.random, candidates);
  const value = mul(rat(k), step);
  const accept: Constraint = { kind: 'equals', values: [value] };
  const asTicks = rat(k);
  return build(ctx, {
    promptKey: key('prompt', 'readPoint'),
    promptValues: { point: 'P' },
    line: { scale, labels: labelEvery(scale, every), labelStyle: style, points: [point('P', value)] },
    response: exactly(value, style),
    explanationKey: key('explain', mode === 'scaled' ? 'readScaled' : 'readDecimal'),
    explanationValues: { value: textOf(value, style), step: textOf(step, style) },
    steps: [`${textOf(step, style)} × ${k} = ${textOf(value, style)}`],
    traps: numberTraps(accept, style, [
      [neg(value), 'oppositeSign'],
      [asTicks, 'tickCountNotValue'],
    ]),
    answerText: textOf(value, style),
  });
}

function readValueScaled(ctx: Ctx): SignedQuestion {
  const step = rat(pickRandom(ctx.random, [2, 3, 5, 10, 20]));
  return readBetween(ctx, step, 2, randomInt(ctx.random, 3, 5), randomInt(ctx.random, 3, 5), 'auto', 'scaled');
}

function readValueDecimal(ctx: Ctx): SignedQuestion {
  if (ctx.difficulty === 'intermediate') {
    return readBetween(ctx, rat(1, 2), 2, randomInt(ctx.random, 3, 4), randomInt(ctx.random, 3, 4), 'decimal', 'decimal');
  }
  if (ctx.random() < 0.5) return readBetween(ctx, rat(1, 4), 4, 8, 8, 'decimal', 'decimal');
  return readBetween(ctx, rat(1, 10), 5, 10, 10, 'decimal', 'decimal');
}

// --- 2. placePoint -----------------------------------------------------------------

interface PlaceOptions {
  scale: LineScale;
  labels: LabelPlan;
  snap: Rational;
  target: Rational;
  style: NumberStyle;
  labelStyle?: NumberStyle;
  orientation?: 'vertical';
  promptKey: string;
  promptValues?: Record<string, string>;
  explainName: string;
  traps?: Array<[Rational, string]>;
  tolerance?: Rational;
  accept?: Constraint;
  expression?: string;
  answerText?: string;
  steps?: string[];
  forceZeroLabel?: boolean;
}
function placeQuestion(ctx: Ctx, o: PlaceOptions): SignedQuestion {
  const tolerance = o.tolerance ?? rat(0);
  const grade: Constraint =
    o.accept ?? { kind: 'between', low: sub(o.target, tolerance), high: add(o.target, tolerance), inclusive: true };
  return build(ctx, {
    promptKey: o.promptKey,
    promptValues: o.promptValues ?? { value: textOf(o.target, o.style) },
    expression: o.expression,
    line: {
      scale: o.scale,
      labels: o.labels,
      labelStyle: o.labelStyle,
      orientation: o.orientation,
      forceZeroLabel: o.forceZeroLabel,
      reveal: [{ kind: 'marker', value: o.target, label: textOf(o.target, o.style) }],
    },
    response: {
      type: 'place',
      target: o.target,
      snap: o.snap,
      tolerance,
      style: o.style,
      ...(o.accept ? { accept: o.accept } : {}),
    },
    explanationKey: key('explain', o.explainName),
    explanationValues: { value: textOf(o.target, o.style) },
    steps: o.steps,
    traps: numberTraps(grade, o.style, o.traps ?? []),
    answerText: o.answerText ?? textOf(o.target, o.style),
  });
}

function placePointInteger(ctx: Ctx): SignedQuestion {
  const half = randomInt(ctx.random, 5, 7);
  const target = randomNonZero(ctx.random, half);
  return placeQuestion(ctx, {
    scale: scaleOf(-half, half),
    labels: ALL,
    snap: ONE,
    target,
    style: 'auto',
    promptKey: key('prompt', 'placeNumber'),
    explainName: 'placeNumber',
    traps: [[neg(target), 'oppositeSign']],
  });
}

function placePointDecimal(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const half = randomInt(random, 3, 5);
  const target = mul(rat(randomNonZero(random, half - 1).n * 2 + (random() < 0.5 ? 1 : -1)), rat(1, 2));
  const finer = random() < 0.5;
  const scale = finer ? scaleOf(-half * 2, half * 2, rat(1, 2)) : scaleOf(-half, half);
  const labels = finer ? labelWhere(scale, (value) => isInteger(value)) : ALL;
  const wholes: Array<[Rational, string]> = [
    [rat(signedFloor(target)), 'halfBetween'],
    [rat(signedCeil(target)), 'halfBetween'],
  ];
  return placeQuestion(ctx, {
    scale,
    labels,
    snap: rat(1, 2),
    target,
    style: 'decimal',
    promptKey: key('prompt', 'placeNumber'),
    explainName: 'placeHalf',
    traps: [[neg(target), 'oppositeSign'], ...wholes],
  });
}

function placePointFraction(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const quarters = ctx.difficulty === 'advanced';
  const parts = quarters ? 4 : 2;
  let numerator = randomInt(random, 1, 3 * parts - 1);
  if (numerator % parts === 0) numerator += 1;
  const target = rat(random() < 0.5 ? -numerator : numerator, parts);
  const scale = quarters ? scaleOf(-12, 12, rat(1, 4)) : scaleOf(-3, 3);
  const labels = quarters ? labelWhere(scale, (value) => isInteger(value)) : ALL;
  return placeQuestion(ctx, {
    scale,
    labels,
    snap: rat(1, parts),
    target,
    style: 'fraction',
    promptKey: key('prompt', 'placeNumber'),
    explainName: 'placeFraction',
    traps: [[neg(target), 'oppositeSign']],
  });
}

// --- 3. approxPlace ----------------------------------------------------------------

function approxPlaceTolerance(ctx: Ctx): SignedQuestion {
  const target = randomTenths(ctx.random, 4);
  const snapped = [rat(signedFloor(mul(target, rat(2))), 2), rat(signedCeil(mul(target, rat(2))), 2)];
  return placeQuestion(ctx, {
    scale: scaleOf(-5, 5),
    labels: ALL,
    snap: rat(1, 2),
    tolerance: rat(1, 2),
    target,
    style: 'decimal',
    promptKey: key('prompt', 'placeApprox'),
    explainName: 'placeApprox',
    traps: snapped.map((value): [Rational, string] => [neg(value), 'oppositeSign']),
  });
}

function approxPlaceOpen(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const variant = randomInt(random, 0, 2);
  const scale = scaleOf(-5, 5);
  let accept: Constraint;
  let promptName: string;
  let values: Record<string, string>;
  let expression: string | undefined;
  if (variant === 0) {
    const low = randomInt(random, -4, 1);
    const high = low + randomInt(random, 2, 3);
    accept = { kind: 'between', low: rat(low), high: rat(high) };
    promptName = 'placeBetween';
    values = { low: textOf(rat(low)), high: textOf(rat(high)) };
    expression = `${low} < □ < ${high}`;
  } else if (variant === 1) {
    const low = -randomInt(random, 2, 4);
    accept = { kind: 'all', of: [{ kind: 'sign', sign: 'negative' }, { kind: 'between', low: rat(low), high: rat(0) }] };
    promptName = 'placeNegativeAbove';
    values = { low: textOf(rat(low)) };
    expression = `${low} < □ < 0`;
  } else {
    const bound = randomInt(random, 2, 3);
    accept = { kind: 'absLess', bound: rat(bound) };
    promptName = 'placeAbsLess';
    values = { bound: String(bound) };
    expression = `|□| < ${bound}`;
  }
  const example = tickValues(scale).find((value) => satisfies(value, accept) && !isZero(value))!;
  const half = rat(1, 2);
  const candidates = tickValues(makeScale(rat(-5), rat(5), half)).filter((value) => satisfies(value, accept));
  const chosen = candidates.length > 0 ? candidates[Math.floor(candidates.length / 2)] : example;
  return placeQuestion(ctx, {
    scale,
    labels: ALL,
    snap: half,
    target: chosen,
    accept,
    style: 'decimal',
    promptKey: key('prompt', promptName),
    promptValues: values,
    expression,
    explainName: 'placeOpen',
  });
}

// --- 4. signIdentify -----------------------------------------------------------------

const SIGN_OPTIONS: ChoiceOption[] = [
  { id: 'positive', labelKey: key('option', 'positive') },
  { id: 'negative', labelKey: key('option', 'negative') },
  { id: 'zero', labelKey: key('option', 'zero') },
];

function signIdentifyClassify(ctx: Ctx): SignedQuestion {
  const value = ctx.random() < 0.2 ? rat(0) : randomNonZero(ctx.random, 9);
  const correct = sign(value) > 0 ? 'positive' : sign(value) < 0 ? 'negative' : 'zero';
  const traps: Trap[] = [];
  if (correct === 'zero') {
    traps.push({ answer: 'positive', messageKey: key('trap', 'zeroNeither') });
    traps.push({ answer: 'negative', messageKey: key('trap', 'zeroNeither') });
  } else if (correct === 'negative') {
    traps.push({ answer: 'positive', messageKey: key('trap', 'minusMeansNegative') });
  } else {
    traps.push({ answer: 'negative', messageKey: key('trap', 'noMinusPositive') });
  }
  return build(ctx, {
    promptKey: key('prompt', 'signClassify'),
    expression: textOf(value),
    response: { type: 'choice', options: SIGN_OPTIONS, correctIds: [correct] },
    explanationKey: key('explain', `sign.${correct}`),
    explanationValues: { value: textOf(value) },
    traps,
    answerText: correct,
  });
}

function signIdentifyPick(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const wantPositive = random() < 0.5;
  const odd = rat(randomInt(random, 1, 6));
  const rest = ints(random, 3, 1, 6).map((value) => (wantPositive ? neg(value) : value));
  const values = shuffle([wantPositive ? odd : neg(odd), ...rest], random);
  const placed = values.map((value, index) => point(LETTERS[index], value));
  const correct = placed.find((p) => (wantPositive ? sign(p.value) > 0 : sign(p.value) < 0))!;
  return build(ctx, {
    promptKey: key('prompt', wantPositive ? 'signPickPositive' : 'signPickNegative'),
    line: { scale: scaleOf(-6, 6), labels: ALL, points: placed },
    response: { type: 'pickPoint', correctIds: [correct.id] },
    explanationKey: key('explain', wantPositive ? 'signPickPositive' : 'signPickNegative'),
    explanationValues: { point: correct.id, value: textOf(correct.value) },
    traps: idTraps(
      placed.map((p) => p.id),
      wantPositive ? 'minusMeansNegative' : 'noMinusPositive',
      [correct.id],
    ),
    answerText: correct.id,
  });
}

// --- 5. compare ------------------------------------------------------------------------

const mixedSigns = (a: Rational, b: Rational): boolean => sign(a) * sign(b) < 0;

function compareGreater(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const type = randomInt(random, 0, 2);
  let a: Rational;
  let b: Rational;
  if (type === 0) {
    [a, b] = ints(random, 2, 1, 9).map(neg); // both negative: -7 vs -3
  } else if (type === 1) {
    a = randomNonZero(random, 9);
    b = neg(abs(randomNonZero(random, 9)));
    a = sign(b) < 0 ? abs(a) : a;
    if (eq(abs(a), abs(b))) b = neg(rat(abs(a).n + 1));
  } else {
    [a, b] = ints(random, 2, 0, 9);
  }
  const wantGreater = random() < 0.65;
  const answer = (cmp(a, b) > 0) === wantGreater ? a : b;
  const other = eq(answer, a) ? b : a;
  const bothNegative = sign(a) < 0 && sign(b) < 0;
  return build(ctx, {
    promptKey: key('prompt', wantGreater ? 'compareGreater' : 'compareSmaller'),
    response: {
      type: 'choice',
      options: numberChoices(answer, [other], random, 'auto', 2),
      correctIds: [textOf(answer)],
    },
    explanationKey: key('explain', 'compareGreater'),
    explanationValues: { greater: textOf(cmp(a, b) > 0 ? a : b), smaller: textOf(cmp(a, b) > 0 ? b : a) },
    traps: mixedSigns(a, b) || bothNegative ? [{ answer: textOf(other), messageKey: key('trap', bothNegative ? 'digitCompare' : 'signCompare') }] : [],
    answerText: textOf(answer),
  });
}

const EQUIVALENT_PAIRS: Array<[string, string]> = [
  ['-1/2', '-0.5'],
  ['3/4', '0.75'],
  ['-3/2', '-1.5'],
  ['1/4', '0.25'],
  ['-1/4', '-0.25'],
  ['1/5', '0.2'],
];

function parse(text: string): Rational {
  const value = parseRational(text);
  if (!value) throw new Error(`bad literal ${text}`);
  return value;
}

function compareSymbol(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  let left: Rational;
  let right: Rational;
  let leftText: string;
  let rightText: string;
  if (ctx.difficulty === 'basic') {
    const type = randomInt(random, 0, 2);
    if (type === 0) {
      [left, right] = ints(random, 2, 1, 9).map(neg);
    } else if (type === 1) {
      [left, right] = [randomNonZero(random, 9), rat(randomInt(random, 0, 3) * (random() < 0.5 ? 1 : -1))];
    } else {
      [left, right] = ints(random, 2, -9, 9);
    }
    [leftText, rightText] = [textOf(left), textOf(right)];
  } else {
    const type = randomInt(random, 0, 3);
    if (type === 0) {
      [left, right] = distinctValues(2, () => randomTenths(random, 3));
      [leftText, rightText] = [textOf(left, 'decimal'), textOf(right, 'decimal')];
    } else if (type === 1) {
      const d = pickRandom(random, [2, 3, 4, 5]);
      [left, right] = distinctValues(2, () => randomFraction(random, d, 2));
      [leftText, rightText] = [textOf(left, 'fraction'), textOf(right, 'fraction')];
    } else if (type === 2) {
      const [fraction, decimal] = pickRandom(random, EQUIVALENT_PAIRS);
      const asFraction = parse(fraction);
      const asDecimal = parse(decimal);
      if (random() < 0.5) {
        [left, right] = [asFraction, asDecimal];
        [leftText, rightText] = [textOf(asFraction, 'fraction'), textOf(asDecimal, 'decimal')];
      } else {
        [left, right] = [asDecimal, asFraction];
        [leftText, rightText] = [textOf(asDecimal, 'decimal'), textOf(asFraction, 'fraction')];
      }
    } else {
      left = randomTenths(random, 3);
      right = randomFraction(random, pickRandom(random, [2, 4]), 3);
      [leftText, rightText] = [textOf(left, 'decimal'), textOf(right, 'fraction')];
    }
  }
  const answer = comparisonOf(left, right);
  const flipped = answer === '<' ? '>' : answer === '>' ? '<' : null;
  const bothNegative = sign(left) < 0 && sign(right) < 0;
  const traps: Trap[] = [];
  if (flipped) {
    if (bothNegative || mixedSigns(left, right)) {
      traps.push({ answer: flipped, messageKey: key('trap', bothNegative ? 'digitCompare' : 'signCompare') });
    }
  } else {
    traps.push({ answer: '<', messageKey: key('trap', 'sameValue') });
    traps.push({ answer: '>', messageKey: key('trap', 'sameValue') });
  }
  return build(ctx, {
    promptKey: key('prompt', 'compareSymbol'),
    expression: `${leftText} □ ${rightText}`,
    response: { type: 'choice', options: COMPARISON_OPTIONS, correctIds: [answer] },
    explanationKey: key('explain', 'compareSymbol'),
    explanationValues: { left: leftText, right: rightText, symbol: answer },
    traps,
    answerText: answer,
  });
}

function compareBetween(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  let low: Rational;
  let high: Rational;
  let style: NumberStyle = 'auto';
  if (ctx.difficulty === 'intermediate') {
    low = rat(randomInt(random, -6, 2));
    high = add(low, rat(randomInt(random, 2, 5)));
  } else if (random() < 0.5) {
    style = 'decimal';
    low = randomTenths(random, 3);
    high = add(low, rat(1, 10));
  } else {
    style = 'fraction';
    low = rat(randomInt(random, -7, 3), 4);
    high = add(low, rat(1, 2));
    if (isInteger(low) && isInteger(high)) high = add(high, rat(1, 4));
  }
  const accept: Constraint = { kind: 'between', low, high };
  const example = mul(add(low, high), rat(1, 2));
  const exampleStyle: NumberStyle = style === 'fraction' ? 'fraction' : 'auto';
  return build(ctx, {
    promptKey: key('prompt', 'compareBetween'),
    expression: `${textOf(low, style)} < □ < ${textOf(high, style)}`,
    response: numericOf(accept, example, exampleStyle),
    explanationKey: key('explain', 'between'),
    explanationValues: { low: textOf(low, style), high: textOf(high, style) },
    traps: numberTraps(accept, style, [
      [low, 'boundaryNotIncluded'],
      [high, 'boundaryNotIncluded'],
    ]),
    answerText: textOf(example, exampleStyle),
  });
}

// --- 6. order -----------------------------------------------------------------------------

interface ItemSource {
  value: Rational;
  style: NumberStyle;
}
function orderQuestion(
  ctx: Ctx,
  sources: ItemSource[],
  direction: 'asc' | 'desc',
  explainName: string,
): SignedQuestion {
  const items = sources.map((source, index) => ({
    id: `i${index}`,
    label: textOf(source.value, source.style),
    key: source.value,
  }));
  const byKey = (list: typeof items, keyOf: (item: (typeof items)[number]) => Rational): string[] => {
    const sorted = [...list].sort((x, y) => cmp(keyOf(x), keyOf(y)));
    if (direction === 'desc') sorted.reverse();
    return sorted.map((item) => item.id);
  };
  const correct = byKey(items, (item) => item.key);
  const traps: Trap[] = [];
  const absKeys = items.map((item) => abs(item.key));
  const absTies = absKeys.some((value, i) => absKeys.some((other, j) => i !== j && eq(value, other)));
  if (!absTies) {
    const byAbs = encodeOrder(byKey(items, (item) => abs(item.key)));
    if (byAbs !== encodeOrder(correct)) traps.push({ answer: byAbs, messageKey: key('trap', 'orderByAbs') });
  }
  const labelsInOrder = correct.map((id) => items.find((item) => item.id === id)!.label);
  return build(ctx, {
    promptKey: key('prompt', direction === 'asc' ? 'orderAsc' : 'orderDesc'),
    response: { type: 'order', items: shuffle(items, ctx.random), direction },
    explanationKey: key('explain', explainName),
    explanationValues: { order: labelsInOrder.join(direction === 'asc' ? ' < ' : ' > ') },
    traps,
    answerText: labelsInOrder.join(direction === 'asc' ? ' < ' : ' > '),
  });
}

function orderAscending(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  let values = ints(random, 3, -8, 8);
  while (!values.some((value) => sign(value) < 0)) values = ints(random, 3, -8, 8);
  return orderQuestion(ctx, values.map((value) => ({ value, style: 'auto' as NumberStyle })), 'asc', 'order');
}

function mixedSources(random: Random, count: number, withZero: boolean): ItemSource[] {
  const sources: ItemSource[] = [];
  if (withZero) sources.push({ value: rat(0), style: 'auto' });
  let guard = 0;
  while (sources.length < count && guard < 500) {
    guard += 1;
    const kind = randomInt(random, 0, 2);
    const candidate: ItemSource =
      kind === 0
        ? { value: randomNonZero(random, 4), style: 'auto' }
        : kind === 1
          ? { value: randomTenths(random, 3), style: 'decimal' }
          : { value: randomFraction(random, pickRandom(random, [2, 4]), 2), style: 'fraction' };
    if (!sources.some((source) => eq(source.value, candidate.value))) sources.push(candidate);
  }
  if (sources.length < count) throw new Error('could not draw enough distinct values');
  return shuffle(sources, random);
}

function orderDescending(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const useDecimals = random() < 0.5;
  const values = distinctValues(4, () => (useDecimals ? randomTenths(random, 4) : randomNonZero(random, 9)));
  const style: NumberStyle = useDecimals ? 'decimal' : 'auto';
  return orderQuestion(ctx, values.map((value) => ({ value, style })), 'desc', 'order');
}

function orderMixed(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const advanced = ctx.difficulty === 'advanced';
  const count = advanced ? randomInt(random, 5, 6) : 4;
  return orderQuestion(
    ctx,
    mixedSources(random, count, advanced || random() < 0.4),
    random() < 0.5 ? 'asc' : 'desc',
    'orderMixed',
  );
}

// --- 7. distance ----------------------------------------------------------------------------

function distanceQuestion(ctx: Ctx, a: Rational, b: Rational, step: Rational, kind: 'same' | 'across'): SignedQuestion {
  const [from, to] = cmp(a, b) <= 0 ? [a, b] : [b, a];
  const d = distance(from, to);
  const accept: Constraint = { kind: 'equals', values: [d] };
  const wrongSum = add(abs(from), abs(to));
  const wrongDiff = abs(sub(abs(from), abs(to)));
  const reveal: LineAnnotation[] = [{ kind: 'span', from, to, label: textOf(d) }];
  const line = lineAround(from, to, step, [point('A', from), point('B', to)]);
  return build(ctx, {
    promptKey: key('prompt', 'distance'),
    line: { ...line, reveal },
    response: exactly(d),
    explanationKey: key('explain', kind === 'same' ? 'distanceSame' : 'distanceAcross'),
    explanationValues: { a: textOf(from), b: textOf(to), distance: textOf(d) },
    steps: [
      kind === 'same'
        ? `${textOf(abs(to))} - ${textOf(abs(from))}`.replace(/^(.*) - (.*)$/, (_, x: string, y: string) => (cmp(abs(to), abs(from)) >= 0 ? `${x} - ${y}` : `${y} - ${x}`))
        : `${textOf(abs(from))} + ${textOf(abs(to))}`,
    ],
    traps: numberTraps(accept, 'auto', [
      [neg(d), 'distanceNeverNegative'],
      kind === 'same' ? [wrongSum, 'sameSideAdded'] : [wrongDiff, 'acrossSubtracted'],
    ]),
    answerText: textOf(d),
  });
}

function distanceSame(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const [m1, m2] = ints(random, 2, 1, 9).map((value) => value.n).sort((x, y) => x - y);
  const gap = m2 - m1 < 2 ? 1 : 0;
  const high = m2 + gap > 9 ? 9 : m2 + gap;
  const negative = random() < 0.5;
  return negative
    ? distanceQuestion(ctx, rat(-high), rat(-m1), ONE, 'same')
    : distanceQuestion(ctx, rat(m1), rat(high), ONE, 'same');
}

function distanceAcross(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const a = randomInt(random, 1, 8);
  const b = randomInt(random, 1, 8);
  return distanceQuestion(ctx, rat(-a), rat(b), ONE, 'across');
}

function distanceDecimal(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const step = ctx.difficulty === 'advanced' ? rat(1, 4) : rat(1, 2);
  const unitsPerWhole = step.d;
  const across = random() < 0.5;
  for (;;) {
    const m1 = randomInt(random, 1, 4 * unitsPerWhole);
    const m2 = randomInt(random, 1, 4 * unitsPerWhole);
    const a = across ? rat(-m1, unitsPerWhole) : rat(Math.min(m1, m2), unitsPerWhole);
    const b = across ? rat(m2, unitsPerWhole) : rat(Math.max(m1, m2), unitsPerWhole);
    if (cmp(a, b) === 0) continue;
    if (isInteger(a) && isInteger(b)) continue;
    if (!across && eq(abs(a), abs(b))) continue;
    return distanceQuestion(ctx, a, b, step, across ? 'across' : 'same');
  }
}

// --- 8. missingLabel ----------------------------------------------------------------------------

function missingLabelScale(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const advanced = ctx.difficulty === 'advanced';
  const step = rat(...(pickRandom(random, advanced ? [[1, 4], [4, 1], [10, 1], [25, 1], [3, 1]] : [[1, 2], [2, 1], [5, 1]]) as [number, number]));
  const count = advanced ? 10 : 8;
  const low = randomInt(random, -(count - 3), -3);
  const scale = scaleOf(low, low + count, step);
  const labels = advanced ? labelEvery(scale, 2) : ALL;
  const labelled = labels.kind === 'all' ? tickValues(scale).map((_, i) => i) : labels.indices;
  const candidates = labelled.filter((index) => {
    const value = tickAt(scale, index);
    return !isZero(value) && labelled.filter((other) => other !== index).length >= 3;
  });
  const missing = pickRandom(random, candidates);
  const value = tickAt(scale, missing);
  const accept: Constraint = { kind: 'equals', values: [value] };
  const style: NumberStyle = advanced && step.d > 1 ? 'decimal' : 'auto';
  return build(ctx, {
    promptKey: key('prompt', 'missingLabel'),
    line: { scale, labels, labelStyle: style, labelOverrides: { [missing]: '?' } },
    response: exactly(value, style),
    explanationKey: key('explain', 'missingLabel'),
    explanationValues: { value: textOf(value, style), step: textOf(advanced && labels.kind === 'some' ? mul(step, rat(2)) : step, style) },
    traps: numberTraps(accept, style, [[neg(value), 'oppositeSign']]),
    answerText: textOf(value, style),
  });
}

// --- 9. scaleInfer ----------------------------------------------------------------------------------

function scaleInferStep(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const step = rat(...(pickRandom(random, [[2, 1], [3, 1], [4, 1], [5, 1], [10, 1], [20, 1], [25, 1], [1, 2]]) as [number, number]));
  const below = randomInt(random, 3, 5);
  const above = randomInt(random, 4, 6);
  const scale = scaleOf(-below, above, step);
  const zero = below;
  const k = randomInt(random, 2, 4);
  const useNegative = random() < 0.4 && below >= k;
  const labelIndex = useNegative ? zero - k : zero + k;
  const labelValue = tickAt(scale, labelIndex);
  const accept: Constraint = { kind: 'equals', values: [step] };
  const style: NumberStyle = step.d > 1 ? 'decimal' : 'auto';
  return build(ctx, {
    promptKey: key('prompt', 'scaleStep'),
    line: { scale, labels: { kind: 'some', indices: [zero, labelIndex] }, labelStyle: style },
    response: exactly(step, style),
    explanationKey: key('explain', 'scaleStep'),
    explanationValues: { label: textOf(labelValue, style), count: String(k), step: textOf(step, style) },
    steps: [`${textOf(abs(labelValue), style)} ÷ ${k} = ${textOf(step, style)}`],
    traps: numberTraps(accept, style, [
      [labelValue, 'labelNotStep'],
      [abs(labelValue), 'labelNotStep'],
      [rat(k), 'countOnly'],
    ]),
    answerText: textOf(step, style),
  });
}

function scaleInferValue(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const step = rat(...(pickRandom(random, [[3, 1], [4, 1], [5, 1], [6, 1], [10, 1], [1, 2], [1, 4]]) as [number, number]));
  const style: NumberStyle = step.d > 1 ? 'decimal' : 'auto';
  const low = randomInt(random, -7, 0);
  const scale = scaleOf(low, low + 10, step);
  for (;;) {
    const first = randomInt(random, 0, 8);
    const second = randomInt(random, first + 2, 10);
    const p = randomInt(random, 0, 10);
    if (p === first || p === second || isZero(tickAt(scale, p))) continue;
    const value = tickAt(scale, p);
    const nearest = Math.abs(p - first) <= Math.abs(p - second) ? first : second;
    const accept: Constraint = { kind: 'equals', values: [value] };
    return build(ctx, {
      promptKey: key('prompt', 'readPoint'),
      promptValues: { point: 'P' },
      line: {
        scale,
        labels: { kind: 'some', indices: [first, second] },
        forceZeroLabel: false,
        labelStyle: style,
        points: [point('P', value)],
      },
      response: exactly(value, style),
      explanationKey: key('explain', 'scaleValue'),
      explanationValues: { value: textOf(value, style), step: textOf(step, style) },
      traps: numberTraps(accept, style, [
        [neg(value), 'oppositeSign'],
        [add(tickAt(scale, nearest), rat(p - nearest)), 'assumeStepOne'],
      ]),
      answerText: textOf(value, style),
    });
  }
}

// --- 10. validLine ---------------------------------------------------------------------------------------

function validLineCheck(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const step = rat(...(pickRandom(random, [[1, 1], [2, 1], [5, 1], [10, 1], [1, 2]]) as [number, number]));
  const count = 5;
  const fault = pickRandom(random, ['none', 'none', 'one', 'reversed', 'skipZero']);
  let low = randomInt(random, -3, 0);
  if (fault === 'skipZero') low = -2;
  const scale = scaleOf(low, low + count, step);
  const overrides: Record<number, string> = {};
  if (fault === 'one') {
    const index = randomInt(random, 1, count - 1);
    const shift = mul(step, rat(random() < 0.5 ? 1 : -1));
    overrides[index] = textOf(add(tickAt(scale, index), shift));
  } else if (fault === 'reversed') {
    for (let index = 0; index <= count; index += 1) overrides[index] = textOf(tickAt(scale, count - index));
  } else if (fault === 'skipZero') {
    for (let index = 2; index <= count; index += 1) overrides[index] = textOf(add(tickAt(scale, index), step));
  }
  const labels = tickValues(scale).map((value, index) => (overrides[index] ? parse(overrides[index]) : value));
  const valid = isConsistentLabelling(labels);
  const correct = valid ? 'yes' : 'no';
  return build(ctx, {
    promptKey: key('prompt', 'validLine'),
    line: {
      scale,
      labels: ALL,
      labelOverrides: Object.keys(overrides).length > 0 ? overrides : undefined,
      labelStyle: step.d > 1 ? 'decimal' : 'auto',
    },
    response: {
      type: 'choice',
      options: [
        { id: 'yes', labelKey: 'signedFoundation.common.yes' },
        { id: 'no', labelKey: 'signedFoundation.common.no' },
      ],
      correctIds: [correct],
    },
    explanationKey: key('explain', valid ? 'validLineYes' : 'validLineNo'),
    explanationValues: { step: textOf(step) },
    traps: [{ answer: valid ? 'no' : 'yes', messageKey: key('trap', valid ? 'validLineWrongNo' : 'unevenLabels') }],
    answerText: correct,
  });
}

// --- 11. unmarkedZero ---------------------------------------------------------------------------------------

function unmarkedZeroSetup(random: Random): { scale: LineScale; labels: LabelPlan; below: number; above: number; step: Rational } {
  const step = rat(pickRandom(random, [1, 2, 5]));
  const below = randomInt(random, 3, 5);
  const above = randomInt(random, 3, 5);
  const scale = scaleOf(-below, above, step);
  const negativeLabel = randomInt(random, 0, below - 1);
  const positiveLabel = randomInt(random, below + 1, below + above);
  return { scale, labels: { kind: 'some', indices: [negativeLabel, positiveLabel] }, below, above, step };
}

function unmarkedZeroPick(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const { scale, labels, below, above } = unmarkedZeroSetup(random);
  const count = below + above;
  const middle = count % 2 === 0 ? count / 2 : -1;
  const pool = Array.from({ length: count + 1 }, (_, i) => i).filter((i) => i !== below);
  const chosen: number[] = [];
  if (middle >= 0 && middle !== below && random() < 0.8) chosen.push(middle);
  for (const index of shuffle(pool, random)) if (chosen.length < 3 && !chosen.includes(index)) chosen.push(index);
  const indices = shuffle([below, ...chosen], random);
  const placed = indices.map((index, i) => point(LETTERS[i], tickAt(scale, index)));
  const zeroPoint = placed.find((p) => isZero(p.value))!;
  const middlePoint = middle >= 0 ? placed.find((p) => eq(p.value, tickAt(scale, middle))) : undefined;
  return build(ctx, {
    promptKey: key('prompt', 'unmarkedZeroPick'),
    line: { scale, labels, forceZeroLabel: false, points: placed },
    response: { type: 'pickPoint', correctIds: [zeroPoint.id] },
    explanationKey: key('explain', 'unmarkedZeroPick'),
    explanationValues: { point: zeroPoint.id },
    traps: middlePoint && middlePoint.id !== zeroPoint.id ? [{ answer: middlePoint.id, messageKey: key('trap', 'middleNotZero') }] : [],
    answerText: zeroPoint.id,
  });
}

function unmarkedZeroPlace(ctx: Ctx): SignedQuestion {
  const { scale, labels, step } = unmarkedZeroSetup(ctx.random);
  return placeQuestion(ctx, {
    scale,
    labels,
    snap: step,
    target: rat(0),
    style: 'auto',
    promptKey: key('prompt', 'unmarkedZeroPlace'),
    promptValues: {},
    explainName: 'unmarkedZeroPlace',
    forceZeroLabel: false,
  });
}

// --- 12. lettersOrder ----------------------------------------------------------------------------------------------

function lettersLine(random: Random, values: Rational[], zeroMarked: boolean): LineSpec {
  const scale = scaleOf(-8, 8);
  const placed = shuffle(values, random).map((value, i) => point(LETTERS[i], value));
  return zeroMarked
    ? { scale, labels: { kind: 'some', indices: [8] }, points: placed }
    : { scale, labels: { kind: 'some', indices: [] }, forceZeroLabel: false, showTicks: false, points: placed };
}

function lettersOrderOrder(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const count = randomInt(random, 3, 5);
  const direction = random() < 0.5 ? 'asc' : 'desc';
  const zeroMarked = random() < 0.5;
  let line: LineSpec;
  let correctIds: string[];
  for (;;) {
    const values = ints(random, count, -7, 7, !zeroMarked);
    line = lettersLine(random, values, zeroMarked);
    const sorted = [...(line.points ?? [])].sort((x, y) => cmp(x.value, y.value));
    if (direction === 'desc') sorted.reverse();
    correctIds = sorted.map((p) => p.id);
    if (correctIds.join('') !== [...correctIds].sort().join('')) break;
  }
  const points = line.points ?? [];
  const items = points.map((p) => ({ id: p.id, label: p.label, key: p.value }));
  const text = correctIds.join(direction === 'asc' ? ' < ' : ' > ');
  return build(ctx, {
    promptKey: key('prompt', direction === 'asc' ? 'lettersAsc' : 'lettersDesc'),
    line: { ...line, reveal: points.map((p) => ({ kind: 'marker' as const, value: p.value, label: textOf(p.value) })) },
    response: { type: 'order', items, direction },
    explanationKey: key('explain', 'lettersOrder'),
    explanationValues: { order: text },
    answerText: text,
  });
}

function lettersOrderExtreme(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const count = randomInt(random, 3, 4);
  const greatest = random() < 0.5;
  const zeroMarked = random() < 0.5;
  for (;;) {
    const values = ints(random, count, -7, 7, !zeroMarked);
    const sorted = sortAscending(values);
    const extreme = greatest ? sorted[sorted.length - 1] : sorted[0];
    const line = lettersLine(random, values, zeroMarked);
    const points = line.points ?? [];
    const correct = points.find((p) => eq(p.value, extreme))!;
    const byAbs = [...points].sort((x, y) => cmp(abs(x.value), abs(y.value)));
    const absTie = points.some((p, i) => points.some((q, j) => i !== j && eq(abs(p.value), abs(q.value))));
    if (absTie) continue;
    const trapPoint = greatest ? byAbs[byAbs.length - 1] : byAbs[0];
    return build(ctx, {
      promptKey: key('prompt', greatest ? 'lettersGreatest' : 'lettersSmallest'),
      line: { ...line, reveal: points.map((p) => ({ kind: 'marker' as const, value: p.value, label: textOf(p.value) })) },
      response: { type: 'pickPoint', correctIds: [correct.id] },
      explanationKey: key('explain', greatest ? 'lettersGreatest' : 'lettersSmallest'),
      explanationValues: { point: correct.id },
      traps: trapPoint.id !== correct.id ? [{ answer: trapPoint.id, messageKey: key('trap', 'farIsNotGreater') }] : [],
      answerText: correct.id,
    });
  }
}

// --- 13. closerFarther --------------------------------------------------------------------------------------------------

function closerFarther(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const advanced = ctx.difficulty === 'advanced';
  const closer = random() < 0.5;
  for (;;) {
    const count = advanced ? 3 : 2;
    const values = ints(random, count, -9, 9, true);
    const absolutes = values.map(abs);
    if (absolutes.some((value, i) => absolutes.some((other, j) => i !== j && eq(value, other)))) continue;
    if (advanced && !(values.some((value) => sign(value) < 0) && values.some((value) => sign(value) > 0))) continue;
    const placed = values.map((value, i) => point(LETTERS[i], value));
    const sorted = [...placed].sort((x, y) => cmp(abs(x.value), abs(y.value)));
    const correct = closer ? sorted[0] : sorted[sorted.length - 1];
    const scale = scaleOf(-9, 9);
    return build(ctx, {
      promptKey: key('prompt', closer ? 'closer' : 'farther'),
      line: {
        scale,
        labels: advanced ? labelEvery(scale, 3) : ALL,
        points: placed,
        reveal: placed.map((p) => ({ kind: 'span' as const, from: rat(0), to: p.value, label: textOf(abs(p.value)) })),
      },
      response: { type: 'pickPoint', correctIds: [correct.id] },
      explanationKey: key('explain', closer ? 'closer' : 'farther'),
      explanationValues: { point: correct.id, distance: textOf(abs(correct.value)) },
      traps: idTraps(placed.map((p) => p.id), 'signedDistance', [correct.id]),
      answerText: correct.id,
    });
  }
}

// --- 14. between ------------------------------------------------------------------------------------------------------------

function betweenNumber(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  let low: Rational;
  let high: Rational;
  let line: LineSpec;
  if (ctx.difficulty === 'advanced') {
    const whole = randomInt(random, -3, 2);
    const tenth = randomInt(random, 0, 8);
    low = rat(whole * 10 + tenth, 10);
    high = add(low, rat(1, 10));
    const scale = makeScale(rat(whole), rat(whole + 1), rat(1, 10));
    line = { scale, labels: ALL, labelStyle: 'decimal', points: [point('A', low), point('B', high)] };
  } else {
    low = rat(randomInt(random, -6, 3));
    high = add(low, rat(randomInt(random, 1, 3)));
    line = lineAround(low, high, ONE, [point('A', low), point('B', high)]);
  }
  const accept: Constraint = { kind: 'between', low, high };
  const example = mul(add(low, high), rat(1, 2));
  const style: NumberStyle = ctx.difficulty === 'advanced' ? 'decimal' : 'auto';
  return build(ctx, {
    promptKey: key('prompt', 'betweenNumber'),
    line,
    response: numericOf(accept, example, style),
    explanationKey: key('explain', 'between'),
    explanationValues: { low: textOf(low, style), high: textOf(high, style) },
    traps: numberTraps(accept, style, [
      [low, 'boundaryNotIncluded'],
      [high, 'boundaryNotIncluded'],
    ]),
    answerText: textOf(example, style),
  });
}

function betweenCount(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const kind = randomInt(random, 0, 2);
  let low: Rational;
  let high: Rational;
  if (kind === 0) {
    low = rat(randomInt(random, -7, -1));
    high = rat(randomInt(random, 2, 7));
  } else if (kind === 1) {
    low = rat(randomInt(random, -6, 0) * 2 - 1, 2);
    high = rat(randomInt(random, 1, 6) * 2 + 1, 2);
  } else {
    low = rat(randomInt(random, -8, -4));
    high = add(low, rat(randomInt(random, 3, 6)));
  }
  const count = Math.max(0, signedCeil(high) - 1 - signedFloor(low));
  const accept: Constraint = { kind: 'equals', values: [rat(count)] };
  const bothWhole = isInteger(low) && isInteger(high);
  const style: NumberStyle = 'decimal';
  return build(ctx, {
    promptKey: key('prompt', 'betweenCount'),
    promptValues: { low: textOf(low, style), high: textOf(high, style) },
    line: lineAround(low, high, ONE, [point('A', low), point('B', high)], style),
    response: exactly(rat(count)),
    explanationKey: key('explain', 'betweenCount'),
    explanationValues: { count: String(count), low: textOf(low, style), high: textOf(high, style) },
    traps: numberTraps(accept, 'auto', bothWhole ? [[rat(count + 2), 'endpointsCounted']] : []),
    answerText: String(count),
  });
}

// --- 15. atDistance ------------------------------------------------------------------------------------------------------------

function atDistanceSet(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const center = rat(randomInt(random, -6, 6));
  const d = rat(randomInt(random, 1, 6));
  const variant = pickRandom(random, ['plain', 'plain', 'positive', 'negative']);
  const all = [sub(center, d), add(center, d)];
  const solutions = all.filter((value) =>
    variant === 'plain' ? true : variant === 'positive' ? sign(value) > 0 : sign(value) < 0,
  );
  const traps: Trap[] = [];
  const ignoringCenter = encodeSet([d, neg(d)]);
  if (ignoringCenter !== encodeSet(solutions)) traps.push({ answer: ignoringCenter, messageKey: key('trap', 'centerIgnored') });
  const suffix = variant === 'plain' ? '' : variant === 'positive' ? 'Positive' : 'Negative';
  return build(ctx, {
    promptKey: key('prompt', `atDistanceSet${suffix}`),
    promptValues: { center: textOf(center), distance: textOf(d) },
    response: { type: 'set', solutions, style: 'auto' },
    explanationKey: key('explain', solutions.length === 0 ? 'atDistanceNone' : 'atDistanceSet'),
    explanationValues: { center: textOf(center), distance: textOf(d), left: textOf(all[0]), right: textOf(all[1]) },
    traps,
    answerText: solutions.length === 0 ? 'none' : solutions.map((value) => textOf(value)).join(', '),
  });
}

function atDistanceDirection(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const right = random() < 0.5;
  let center = rat(randomInt(random, -6, 6));
  const d = rat(randomInt(random, 2, 7));
  let answer = right ? add(center, d) : sub(center, d);
  while (cmp(abs(answer), rat(10)) > 0) {
    center = rat(randomInt(random, -6, 6));
    answer = right ? add(center, d) : sub(center, d);
  }
  const accept: Constraint = { kind: 'equals', values: [answer] };
  const wrongWay = right ? sub(center, d) : add(center, d);
  return build(ctx, {
    promptKey: key('prompt', right ? 'atDistanceRight' : 'atDistanceLeft'),
    promptValues: { center: textOf(center), distance: textOf(d) },
    line: {
      scale: scaleOf(-10, 10),
      labels: ALL,
      points: [point('P', center)],
      reveal: [{ kind: 'hop', from: center, to: answer, label: textOf(d) }],
    },
    response: exactly(answer),
    explanationKey: key('explain', right ? 'atDistanceRight' : 'atDistanceLeft'),
    explanationValues: { center: textOf(center), distance: textOf(d), answer: textOf(answer) },
    traps: numberTraps(accept, 'auto', [[wrongWay, 'wrongDirection']]),
    answerText: textOf(answer),
  });
}

function atDistanceReverse(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const magnitude = randomInt(random, 2, 7);
  const center = rat(random() < 0.5 ? -magnitude : magnitude);
  const d = rat(randomInt(random, magnitude + 1, magnitude + 6));
  const answer = sign(center) < 0 ? add(center, d) : sub(center, d);
  const sameSide = sign(center) < 0 ? sub(center, d) : add(center, d);
  const accept: Constraint = { kind: 'equals', values: [answer] };
  return build(ctx, {
    promptKey: key('prompt', 'atDistanceReverse'),
    promptValues: { center: textOf(center), distance: textOf(d) },
    response: exactly(answer),
    explanationKey: key('explain', 'atDistanceReverse'),
    explanationValues: { center: textOf(center), distance: textOf(d), answer: textOf(answer), other: textOf(sameSide) },
    traps: numberTraps(accept, 'auto', [[sameSide, 'otherSide']]),
    answerText: textOf(answer),
  });
}

function atDistancePair(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const d = rat(randomInt(random, 3, 9));
  const variant = pickRandom(random, ['plain', 'positive', 'negative'] as const);
  const each: Constraint | undefined =
    variant === 'plain' ? undefined : { kind: 'sign', sign: variant === 'positive' ? 'positive' : 'negative' };
  const example: [Rational, Rational] =
    variant === 'plain' ? [rat(-1), sub(d, rat(1))] : variant === 'positive' ? [rat(1), add(d, rat(1))] : [rat(-1), neg(add(d, rat(1)))];
  const suffix = variant === 'plain' ? '' : variant === 'positive' ? 'Positive' : 'Negative';
  return build(ctx, {
    promptKey: key('prompt', `atDistancePair${suffix}`),
    promptValues: { distance: textOf(d) },
    response: { type: 'pair', relation: { distance: d, different: true, each }, style: 'auto', example },
    explanationKey: key('explain', 'atDistancePair'),
    explanationValues: { distance: textOf(d), a: textOf(example[0]), b: textOf(example[1]) },
    answerText: `${textOf(example[0])}, ${textOf(example[1])}`,
  });
}

// --- 16. alwaysTrue -------------------------------------------------------------------------------------------------------------------

interface Statement {
  id: string;
  /** Both numbers are drawn from the domain; the statement is about every pair that satisfies `hypothesis`. */
  hypothesis: (a: Rational, b: Rational) => boolean;
  conclusion: (a: Rational, b: Rational) => boolean;
}
const STATEMENTS: Statement[] = [
  { id: 'rightGreater', hypothesis: (a, b) => cmp(a, b) < 0, conclusion: (a, b) => cmp(b, a) > 0 },
  { id: 'negLessPos', hypothesis: (a, b) => sign(a) < 0 && sign(b) > 0, conclusion: (a, b) => cmp(a, b) < 0 },
  { id: 'leftOfZero', hypothesis: (a) => cmp(a, rat(0)) < 0, conclusion: (a) => sign(a) < 0 },
  { id: 'transNegative', hypothesis: (a, b) => cmp(a, b) < 0 && sign(b) < 0, conclusion: (a) => sign(a) < 0 },
  { id: 'zeroPositive', hypothesis: () => true, conclusion: () => false },
  { id: 'negDigits', hypothesis: (a, b) => sign(a) < 0 && sign(b) < 0 && cmp(abs(a), abs(b)) > 0, conclusion: (a, b) => cmp(a, b) > 0 },
  { id: 'negGreaterPos', hypothesis: (a, b) => sign(a) < 0 && sign(b) > 0, conclusion: (a, b) => cmp(a, b) > 0 },
  { id: 'nearerSmaller', hypothesis: (a, b) => cmp(a, b) < 0, conclusion: (a, b) => cmp(abs(a), abs(b)) < 0 },
  { id: 'greaterFarther', hypothesis: (a, b) => cmp(a, b) < 0, conclusion: (a, b) => cmp(abs(b), abs(a)) > 0 },
  { id: 'oppositeNegative', hypothesis: () => true, conclusion: (a) => sign(neg(a)) < 0 },
  { id: 'greaterThanOpposite', hypothesis: () => true, conclusion: (a) => cmp(a, neg(a)) > 0 },
];

type Truth = 'always' | 'sometimes' | 'never';
const STATEMENT_DOMAIN: Rational[] = Array.from({ length: 17 }, (_, i) => rat(i - 8, 2));
function classify(statement: Statement): Truth {
  let holds = 0;
  let fails = 0;
  for (const a of STATEMENT_DOMAIN) {
    for (const b of STATEMENT_DOMAIN) {
      if (!statement.hypothesis(a, b)) continue;
      if (statement.conclusion(a, b)) holds += 1;
      else fails += 1;
    }
  }
  if (holds + fails === 0) throw new Error(`statement ${statement.id} has no cases`);
  return fails === 0 ? 'always' : holds === 0 ? 'never' : 'sometimes';
}

function alwaysTrueStatement(ctx: Ctx): SignedQuestion {
  const statement = pickRandom(ctx.random, STATEMENTS);
  const truth = classify(statement);
  const options: ChoiceOption[] = (['always', 'sometimes', 'never'] as const).map((id) => ({
    id,
    labelKey: key('option', id),
  }));
  const traps: Trap[] = [];
  if (truth === 'sometimes') {
    traps.push({ answer: 'always', messageKey: key('trap', 'oneExampleIsNotProof') });
    traps.push({ answer: 'never', messageKey: key('trap', 'someExampleWorks') });
  } else if (truth === 'always') {
    traps.push({ answer: 'sometimes', messageKey: key('trap', 'alwaysNotSometimes') });
  } else {
    traps.push({ answer: 'sometimes', messageKey: key('trap', 'neverNotSometimes') });
  }
  return build(ctx, {
    promptKey: key('prompt', `statement.${statement.id}`),
    response: { type: 'choice', options, correctIds: [truth] },
    explanationKey: key('explain', `statement.${statement.id}`),
    traps,
    answerText: truth,
  });
}

function alwaysTrueTrueFalse(ctx: Ctx): SignedQuestion {
  const usable = STATEMENTS.filter((statement) => classify(statement) !== 'sometimes');
  const statement = pickRandom(ctx.random, usable);
  const correct = classify(statement) === 'always' ? 'true' : 'false';
  return build(ctx, {
    promptKey: key('prompt', `tf.${statement.id}`),
    response: { type: 'choice', options: TRUE_FALSE_OPTIONS, correctIds: [correct] },
    explanationKey: key('explain', `statement.${statement.id}`),
    traps: [{ answer: correct === 'true' ? 'false' : 'true', messageKey: key('trap', correct === 'true' ? 'tfAlwaysTrue' : 'tfCheckExample') }],
    answerText: correct,
  });
}

function alwaysTrueCounterexample(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const variant = randomInt(random, 0, 2);
  if (variant === 0) {
    const b = randomInt(random, 2, 7);
    const accept: Constraint = { kind: 'all', of: [{ kind: 'sign', sign: 'negative' }, { kind: 'absGreater', bound: rat(b), inclusive: true }] };
    const example = rat(-b - 1);
    return build(ctx, {
      promptKey: key('prompt', 'counterAbs'),
      promptValues: { b: String(b) },
      expression: `a < ${b}  ⟹  |a| < ${b}`,
      response: numericOf(accept, example),
      explanationKey: key('explain', 'counterAbs'),
      explanationValues: { example: textOf(example), b: String(b) },
      answerText: textOf(example),
    });
  }
  if (variant === 1) {
    const accept: Constraint = { kind: 'sign', sign: 'nonpositive' };
    const example = rat(-randomInt(random, 1, 6));
    return build(ctx, {
      promptKey: key('prompt', 'counterOpposite'),
      expression: '-a < 0',
      response: numericOf(accept, example),
      explanationKey: key('explain', 'counterOpposite'),
      explanationValues: { example: textOf(example) },
      answerText: textOf(example),
    });
  }
  const n = randomInt(random, 2, 6);
  const accept: Constraint = { kind: 'all', of: [{ kind: 'sign', sign: 'nonnegative' }, { kind: 'absLess', bound: rat(n) }] };
  const example = rat(randomInt(random, 0, n - 1));
  return build(ctx, {
    promptKey: key('prompt', 'counterLeft'),
    promptValues: { n: String(n) },
    expression: `a < ${n}  ⟹  a < 0`,
    response: numericOf(accept, example),
    explanationKey: key('explain', 'counterLeft'),
    explanationValues: { example: textOf(example), n: String(n) },
    answerText: textOf(example),
  });
}

// --- 17. context ---------------------------------------------------------------------------------------------------------------------------

interface ContextKind {
  id: string;
  positive: string;
  negative: string;
}
const CONTEXTS: ContextKind[] = [
  { id: 'temp', positive: 'above', negative: 'below' },
  { id: 'floor', positive: 'above', negative: 'below' },
  { id: 'altitude', positive: 'above', negative: 'below' },
  { id: 'bank', positive: 'credit', negative: 'debt' },
  { id: 'year', positive: 'after', negative: 'before' },
];

function contextWrite(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const kind = pickRandom(random, CONTEXTS);
  const negative = random() < 0.6;
  const n = kind.id === 'bank' ? randomInt(random, 1, 18) * 5 : randomInt(random, 1, 15);
  const answer = rat(negative ? -n : n);
  const accept: Constraint = { kind: 'equals', values: [answer] };
  return build(ctx, {
    promptKey: key('prompt', `context.${kind.id}.${negative ? kind.negative : kind.positive}`),
    promptValues: { n: String(n) },
    response: exactly(answer),
    explanationKey: key('explain', `context.${negative ? 'negative' : 'positive'}`),
    explanationValues: { value: textOf(answer) },
    traps: numberTraps(accept, 'auto', [[neg(answer), 'contextSign']]),
    answerText: textOf(answer),
  });
}

function contextPlace(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const kind = pickRandom(random, CONTEXTS.slice(0, 2));
  const negative = random() < 0.5;
  const n = pickRandom(random, [1, 3, 5, 7]);
  const target = rat(negative ? -n : n);
  const scale = scaleOf(-8, 8);
  return placeQuestion(ctx, {
    scale,
    labels: labelEvery(scale, 2),
    snap: ONE,
    target,
    style: 'auto',
    orientation: 'vertical',
    promptKey: key('prompt', `contextPlace.${kind.id}.${negative ? kind.negative : kind.positive}`),
    promptValues: { n: String(n) },
    explainName: 'contextPlace',
    traps: [[neg(target), 'contextSign']],
  });
}

function contextCompare(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const colder = random() < 0.6;
  const type = randomInt(random, 0, 1);
  let first: Rational;
  let second: Rational;
  if (type === 0) [first, second] = ints(random, 2, 1, 12).map(neg);
  else [first, second] = [randomNonZero(random, 10), neg(rat(randomInt(random, 1, 10)))];
  if (eq(first, second)) second = neg(rat(abs(first).n + 1));
  if (random() < 0.5) [first, second] = [second, first];
  const answer = (cmp(first, second) < 0) === colder ? 'monday' : 'tuesday';
  const wrong = answer === 'monday' ? 'tuesday' : 'monday';
  const valueOf = (id: string): Rational => (id === 'monday' ? first : second);
  const bothNegative = sign(first) < 0 && sign(second) < 0;
  return build(ctx, {
    promptKey: key('prompt', colder ? 'contextColder' : 'contextWarmer'),
    promptValues: { monday: textOf(first), tuesday: textOf(second) },
    response: {
      type: 'choice',
      options: [
        { id: 'monday', labelKey: key('option', 'monday') },
        { id: 'tuesday', labelKey: key('option', 'tuesday') },
      ],
      correctIds: [answer],
    },
    explanationKey: key('explain', 'contextCompare'),
    explanationValues: { low: textOf(sortAscending([first, second])[0]), high: textOf(sortAscending([first, second])[1]) },
    traps: [{ answer: wrong, messageKey: key('trap', bothNegative ? 'digitCompare' : 'signCompare') }],
    answerText: `${answer}: ${textOf(valueOf(answer))}`,
  });
}

// --- 18. referencePoint ---------------------------------------------------------------------------------------------------------------------------

function referenceShift(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const floors = random() < 0.5;
  const ref = rat(floors ? randomInt(random, 2, 8) : randomInt(random, 3, 15));
  let object = rat(randomInt(random, -6, 14));
  while (eq(object, ref) || isZero(object)) object = rat(randomInt(random, -6, 14));
  const answer = sub(object, ref);
  const accept: Constraint = { kind: 'equals', values: [answer] };
  return build(ctx, {
    promptKey: key('prompt', floors ? 'referenceShiftFloor' : 'referenceShiftHeight'),
    promptValues: { ref: textOf(ref), object: textOf(object) },
    response: exactly(answer),
    explanationKey: key('explain', 'referenceShift'),
    explanationValues: { ref: textOf(ref), object: textOf(object), answer: textOf(answer) },
    steps: [`${textOf(object)} - ${textOf(ref)} = ${textOf(answer)}`],
    traps: numberTraps(accept, 'auto', [
      [object, 'zeroNotMoved'],
      [add(object, ref), 'shiftWrongWay'],
      [neg(answer), 'shiftWrongWay'],
    ]),
    answerText: textOf(answer),
  });
}

function referenceReverse(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const floors = random() < 0.5;
  const ref = rat(randomInt(random, 2, 12));
  const relative = randomNonZero(random, 8);
  const answer = add(ref, relative);
  const accept: Constraint = { kind: 'equals', values: [answer] };
  return build(ctx, {
    promptKey: key('prompt', floors ? 'referenceReverseFloor' : 'referenceReverseHeight'),
    promptValues: { ref: textOf(ref), relative: textOf(relative) },
    response: exactly(answer),
    explanationKey: key('explain', 'referenceReverse'),
    explanationValues: { ref: textOf(ref), relative: textOf(relative), answer: textOf(answer) },
    steps: [`${textOf(ref)} + ${textOf(relative)} = ${textOf(answer)}`],
    traps: numberTraps(accept, 'auto', [
      [relative, 'zeroNotMoved'],
      [sub(ref, relative), 'shiftWrongWay'],
    ]),
    answerText: textOf(answer),
  });
}

// --- 19. verticalRead ----------------------------------------------------------------------------------------------------------------------------------

function verticalRead(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const half = randomInt(random, 6, 10);
  const scale = scaleOf(-half, half);
  const odd = Array.from({ length: half * 2 + 1 }, (_, i) => i - half).filter((k) => Math.abs(k) % 2 === 1);
  const value = rat(pickRandom(random, odd));
  const thermometer = random() < 0.5;
  const accept: Constraint = { kind: 'equals', values: [value] };
  return build(ctx, {
    promptKey: key('prompt', thermometer ? 'verticalReadTemp' : 'verticalReadFloor'),
    promptValues: { point: thermometer ? 'T' : 'E' },
    line: {
      scale,
      labels: labelEvery(scale, 2),
      orientation: 'vertical',
      points: [point(thermometer ? 'T' : 'E', value)],
    },
    response: exactly(value),
    explanationKey: key('explain', 'verticalRead'),
    explanationValues: { value: textOf(value) },
    traps: numberTraps(accept, 'auto', [[neg(value), 'verticalDirection']]),
    answerText: textOf(value),
  });
}

function verticalPlace(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const half = rat(1, 2);
  const useHalves = random() < 0.4;
  const scale = useHalves ? scaleOf(-12, 12, half) : scaleOf(-6, 6);
  const raw = useHalves ? rat(randomNonZero(random, 5).n * 2 + 1, 2) : rat(pickRandom(random, [-5, -3, -1, 1, 3, 5]));
  const target = useHalves && random() < 0.5 ? neg(raw) : raw;
  return placeQuestion(ctx, {
    scale,
    labels: useHalves ? labelWhere(scale, (value) => isInteger(value) && multipleOf(value, rat(2))) : labelEvery(scale, 2),
    snap: useHalves ? half : ONE,
    target,
    style: useHalves ? 'decimal' : 'auto',
    orientation: 'vertical',
    promptKey: key('prompt', 'verticalPlace'),
    explainName: 'verticalPlace',
    traps: [[neg(target), 'verticalDirection']],
  });
}

// --- 20. decimalFractionLines -----------------------------------------------------------------------------------------------------------------------------------

function decimalFractionRead(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  if (random() < 0.5) {
    return readBetween(ctx, rat(1, 4), 2, 8, 8, 'fraction', 'decimal');
  }
  return readBetween(ctx, rat(1, 10), 5, 10, 10, 'decimal', 'decimal');
}

function decimalFractionPlace(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  if (ctx.difficulty === 'intermediate') {
    const scale = scaleOf(-8, 8, rat(1, 4));
    const odd = Array.from({ length: 17 }, (_, i) => i - 8).filter((k) => Math.abs(k) % 2 === 1);
    const target = rat(pickRandom(random, odd), 4);
    return placeQuestion(ctx, {
      scale,
      labels: labelEvery(scale, 2),
      labelStyle: 'fraction',
      snap: rat(1, 4),
      target,
      style: 'fraction',
      promptKey: key('prompt', 'placeNumber'),
      explainName: 'placeFraction',
      traps: [[neg(target), 'oppositeSign']],
    });
  }
  const scale = scaleOf(-6, 6, rat(1, 2));
  let numerator = randomInt(random, 1, 11);
  if (numerator % 2 === 0) numerator += 1;
  const target = rat(random() < 0.5 ? -numerator : numerator, 4);
  return placeQuestion(ctx, {
    scale,
    labels: ALL,
    labelStyle: 'mixed',
    snap: rat(1, 4),
    target,
    style: 'fraction',
    promptKey: key('prompt', 'placeNumber'),
    promptValues: { value: textOf(target, 'mixed') },
    explainName: 'placeFraction',
    traps: [[neg(target), 'oppositeSign']],
  });
}

// --- the table of families ---------------------------------------------------------------------------------------------------------------------------------------------------

export interface FamilyInfo {
  family: string;
  skill: string;
  difficulties: SignedDifficulty[];
  response: string;
}
interface FamilyDef extends FamilyInfo {
  make: (ctx: Ctx) => SignedQuestion;
}

const B: SignedDifficulty = 'basic';
const I: SignedDifficulty = 'intermediate';
const A: SignedDifficulty = 'advanced';

const DEFINITIONS: FamilyDef[] = [
  { family: 'readValue.integer', skill: 'Read the value of a point on a fully labelled line', difficulties: [B], response: 'numeric', make: readValueInteger },
  { family: 'readValue.pick', skill: 'Pick the lettered point that sits at a given number', difficulties: [B], response: 'pickPoint', make: readValuePick },
  { family: 'readValue.scaled', skill: 'Read a point on a line whose step is not 1 and labels are partial', difficulties: [I], response: 'numeric', make: readValueScaled },
  { family: 'readValue.decimal', skill: 'Read a decimal value between labelled ticks', difficulties: [I, A], response: 'numeric', make: readValueDecimal },
  { family: 'placePoint.integer', skill: 'Place an integer by tapping the line', difficulties: [B], response: 'place', make: placePointInteger },
  { family: 'placePoint.decimal', skill: 'Place a decimal such as -2.5 halfway between ticks', difficulties: [I], response: 'place', make: placePointDecimal },
  { family: 'placePoint.fraction', skill: 'Place a simple fraction on halves or quarters', difficulties: [I, A], response: 'place', make: placePointFraction },
  { family: 'approxPlace.tolerance', skill: 'Place a number approximately (half a tick of slack)', difficulties: [I], response: 'place', make: approxPlaceTolerance },
  { family: 'approxPlace.open', skill: 'Mark any number that meets a condition (open-ended)', difficulties: [A], response: 'place', make: approxPlaceOpen },
  { family: 'signIdentify.classify', skill: 'Positive, negative or zero', difficulties: [B], response: 'choice', make: signIdentifyClassify },
  { family: 'signIdentify.pick', skill: 'Pick the positive or negative lettered point', difficulties: [B], response: 'pickPoint', make: signIdentifyPick },
  { family: 'compare.greater', skill: 'Which of two signed numbers is greater or smaller', difficulties: [B], response: 'choice', make: compareGreater },
  { family: 'compare.symbol', skill: 'Complete a comparison with <, = or >', difficulties: [B, I], response: 'choice', make: compareSymbol },
  { family: 'compare.between', skill: 'Complete an inequality chain with a number in between', difficulties: [I, A], response: 'numeric', make: compareBetween },
  { family: 'order.ascending', skill: 'Order three integers from smallest to largest', difficulties: [B], response: 'order', make: orderAscending },
  { family: 'order.descending', skill: 'Order integers or decimals from largest to smallest', difficulties: [I], response: 'order', make: orderDescending },
  { family: 'order.mixed', skill: 'Order integers, decimals and fractions (with zero)', difficulties: [I, A], response: 'order', make: orderMixed },
  { family: 'distance.same', skill: 'Distance between two points on the same side of zero', difficulties: [B], response: 'numeric', make: distanceSame },
  { family: 'distance.across', skill: 'Distance between points on opposite sides of zero', difficulties: [I], response: 'numeric', make: distanceAcross },
  { family: 'distance.decimal', skill: 'Distance between points at halves or quarters', difficulties: [I, A], response: 'numeric', make: distanceDecimal },
  { family: 'missingLabel.scale', skill: 'Fill in the missing tick label from the scale', difficulties: [I, A], response: 'numeric', make: missingLabelScale },
  { family: 'scaleInfer.step', skill: 'Infer the value of one step from two labels', difficulties: [I], response: 'numeric', make: scaleInferStep },
  { family: 'scaleInfer.value', skill: 'Infer the scale from two labels and read an unlabelled point', difficulties: [A], response: 'numeric', make: scaleInferValue },
  { family: 'validLine.check', skill: 'Decide whether a labelled line is a valid number line', difficulties: [I], response: 'choice', make: validLineCheck },
  { family: 'unmarkedZero.pick', skill: 'Find zero when it is not labelled (pick a letter)', difficulties: [I], response: 'pickPoint', make: unmarkedZeroPick },
  { family: 'unmarkedZero.place', skill: 'Find zero when it is not labelled (tap the line)', difficulties: [I], response: 'place', make: unmarkedZeroPlace },
  { family: 'lettersOrder.order', skill: 'Order lettered points with no numbers on the line', difficulties: [A], response: 'order', make: lettersOrderOrder },
  { family: 'lettersOrder.extreme', skill: 'Greatest or smallest lettered point on a bare line', difficulties: [A], response: 'pickPoint', make: lettersOrderExtreme },
  { family: 'closerFarther.point', skill: 'Which point is closer to or farther from zero', difficulties: [I, A], response: 'pickPoint', make: closerFarther },
  { family: 'between.number', skill: 'Find a number between two given numbers', difficulties: [I, A], response: 'numeric', make: betweenNumber },
  { family: 'between.count', skill: 'How many integers lie between two numbers', difficulties: [A], response: 'numeric', make: betweenCount },
  { family: 'atDistance.direction', skill: 'The number a given distance to the left or right', difficulties: [I], response: 'numeric', make: atDistanceDirection },
  { family: 'atDistance.set', skill: 'All numbers at a given distance from a number', difficulties: [A], response: 'set', make: atDistanceSet },
  { family: 'atDistance.reverse', skill: 'Reverse problem: a point on the other side of zero', difficulties: [A], response: 'numeric', make: atDistanceReverse },
  { family: 'atDistance.pair', skill: 'Two numbers a given distance apart', difficulties: [A], response: 'pair', make: atDistancePair },
  { family: 'alwaysTrue.truefalse', skill: 'True or false statements about order and signs', difficulties: [I], response: 'choice', make: alwaysTrueTrueFalse },
  { family: 'alwaysTrue.statement', skill: 'Always, sometimes or never true', difficulties: [A], response: 'choice', make: alwaysTrueStatement },
  { family: 'alwaysTrue.counterexample', skill: 'Find a counterexample that breaks a claim', difficulties: [A], response: 'numeric', make: alwaysTrueCounterexample },
  { family: 'context.write', skill: 'Write a real-world situation as a signed number', difficulties: [I], response: 'numeric', make: contextWrite },
  { family: 'context.place', skill: 'Mark a real-world value on a vertical line', difficulties: [I], response: 'place', make: contextPlace },
  { family: 'context.compare', skill: 'Compare temperatures below zero', difficulties: [I], response: 'choice', make: contextCompare },
  { family: 'referencePoint.shift', skill: 'Re-measure from a new reference point', difficulties: [A], response: 'numeric', make: referenceShift },
  { family: 'referencePoint.reverse', skill: 'Reverse problem with a reference point other than zero', difficulties: [A], response: 'numeric', make: referenceReverse },
  { family: 'verticalRead.read', skill: 'Read a value on a vertical line', difficulties: [I], response: 'numeric', make: verticalRead },
  { family: 'verticalRead.place', skill: 'Place a value on a vertical line', difficulties: [I], response: 'place', make: verticalPlace },
  { family: 'decimalFractionLines.read', skill: 'Read values on decimal and fraction lines', difficulties: [I], response: 'numeric', make: decimalFractionRead },
  { family: 'decimalFractionLines.place', skill: 'Place values on fraction and mixed-number lines', difficulties: [I, A], response: 'place', make: decimalFractionPlace },
];

export const FAMILIES: FamilyInfo[] = DEFINITIONS.map(({ family, skill, difficulties, response }) => ({
  family,
  skill,
  difficulties,
  response,
}));

export interface NumberLineInput {
  difficulty: SignedDifficulty;
  count: number;
  seed?: number;
}

export function generateNumberLineQuestions({ difficulty, count, seed }: NumberLineInput) {
  const level = DEFINITIONS.filter((definition) => definition.difficulties.includes(difficulty));
  let order: FamilyDef[] | null = null;
  return buildSession(count, seed, (index, random) => {
    order ??= shuffle(level, random);
    const definition = familyForIndex(order, index, random);
    return definition.make({
      random,
      difficulty,
      family: definition.family,
      id: `numberLine-${difficulty}-${index}`,
    });
  });
}

export const numberLineActivity = defineSignedActivity({
  id: 'numberLineSkills',
  i18nPrefix: PREFIX,
  rulesVersion: 1,
  generate: generateNumberLineQuestions,
});
