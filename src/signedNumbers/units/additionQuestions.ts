/**
 * Chapter 7 of Signed Numbers: Addition (חיבור מספרים מכוונים).
 *
 * Core ideas: the first number is a position on the line, the second number is
 * a movement (right for positive, left for negative), and the sum is the new
 * position. Equivalently, positive and negative counters make zero pairs.
 * Same signs: add the magnitudes and keep the sign. Different signs: subtract
 * the smaller magnitude from the larger and keep the sign of the larger one.
 * Addition may be reordered and regrouped, so opposite numbers can be
 * cancelled first.
 *
 * Questions are plain data (see ../question.ts). Every correct answer is decided
 * by exact rational arithmetic; "can you tell?" questions are decided by
 * enumeration (`possibleSigns`), never by an ad-hoc rule.
 */
import { abs, add, cmp, eq, neg, rat, sign, sub, ZERO, type NumberStyle, type Rational } from '../rational';
import { possibleSigns, SAMPLE_VALUES, type Fact } from '../reasoning';
import { sumOf } from '../expression';
import type { ChoiceOption, Constraint, LineAnnotation, LinePoint, SignedDifficulty, SignedQuestion, Trap } from '../question';
import {
  COMPARISON_OPTIONS,
  buildSession,
  comparisonOf,
  createSeededRandom,
  defineSignedActivity,
  makeScale,
  newSeed,
  optionsFromLabels,
  pickRandom,
  randomInt,
  shuffle,
  textOf,
  type Random,
} from '../generatorKit';

import { STORY_FAMILIES, storyBuilders } from './debtStoryQuestions';

const PREFIX = 'signedFoundation.addition';
const key = (name: string): string => `${PREFIX}.${name}`;
const t = textOf;

// --- family catalogue ----------------------------------------------------------------

export const ADDITION_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: [
    'lineMove',
    'moveDirection',
    'roleOfNumbers',
    'counterSum',
    'zeroPairs',
    'ruleChoice',
    'signDecider',
    'signOfSum',
    'directSum',
    ...STORY_FAMILIES.addition.basic,
  ],
  intermediate: [
    ...STORY_FAMILIES.addition.intermediate,
    'lineMoveParts',
    'lineMissingMove',
    'directSum',
    'directSumRational',
    'missingAddend',
    'missingSign',
    'compareSums',
    'multiTerm',
    'lawChoice',
    'lawMissing',
    'findCancelPair',
    'contextMatch',
    'contextResult',
    'contextInterpret',
    'signOfSum',
  ],
  advanced: [
    'directSum',
    'directSumRational',
    'missingAddend',
    'groupedSum',
    'findCancelPair',
    'predictSign',
    'compareReason',
    'alwaysSometimes',
    'openPlaceSum',
    'errorDiagnosis',
    'contextReverse',
    'contextMatch',
    ...STORY_FAMILIES.addition.advanced,
  ],
};

/** The quick direct-answer families allowed in the timed challenge: numeric sums only. */
export const FLUENCY_FAMILIES: string[] = ['directSum', 'directSumRational'];

// --- shared draw helpers ----------------------------------------------------------------

interface Ctx {
  random: Random;
  difficulty: SignedDifficulty;
  id: string;
}

type Body = Omit<SignedQuestion, 'id' | 'unit' | 'family' | 'difficulty'>;

function make(ctx: Ctx, family: string, body: Body): SignedQuestion {
  return { id: ctx.id, unit: 'addition', family, difficulty: ctx.difficulty, ...body };
}

const flip = (random: Random, value: Rational): Rational => (random() < 0.5 ? neg(value) : value);
const withSign = (positive: boolean, value: Rational): Rational => (positive ? value : neg(value));
const br = (value: Rational, style: NumberStyle = 'auto'): string => (value.n < 0 ? `(${t(value, style)})` : t(value, style));
const signed = (value: Rational, style: NumberStyle = 'auto'): string => (sign(value) > 0 ? `+${t(value, style)}` : t(value, style));

/** `-3+5`, `4+(-2)+7`: the addition chain with every later negative number in brackets. */
export function sumText(values: Rational[], style: NumberStyle = 'auto'): string {
  return values.map((value, index) => (index === 0 ? t(value, style) : br(value, style))).join('+');
}

const sumValue = (values: Rational[]): Rational => sumOf(values);

function numericResponse(answer: Rational, style: NumberStyle): Body['response'] {
  return { type: 'numeric', accept: { kind: 'equals', values: [answer] }, style, example: answer };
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

const randomMagnitude = (random: Random, lo: number, hi: number): Rational => rat(randomInt(random, lo, hi));

type PairKind = 'pp' | 'nn' | 'pn' | 'np' | 'zeroFirst' | 'zeroSecond' | 'cancel';
const PAIR_KINDS: PairKind[] = ['pp', 'nn', 'pn', 'np', 'pn', 'np', 'zeroFirst', 'zeroSecond', 'cancel'];

/** Two addends of the requested sign pattern, drawn from `drawMagnitude` (always positive values). */
function signedPair(random: Random, drawMagnitude: () => Rational, kind: PairKind): [Rational, Rational] {
  const a = drawMagnitude();
  let b = drawMagnitude();
  if (kind === 'pn' || kind === 'np') {
    for (let attempt = 0; attempt < 60 && eq(a, b); attempt += 1) b = drawMagnitude();
    if (eq(a, b)) throw new Error('could not draw different magnitudes');
  }
  switch (kind) {
    case 'pp':
      return [a, b];
    case 'nn':
      return [neg(a), neg(b)];
    case 'pn':
      return [a, neg(b)];
    case 'np':
      return [neg(a), b];
    case 'zeroFirst':
      return [ZERO, flip(random, b)];
    case 'zeroSecond':
      return [flip(random, a), ZERO];
    case 'cancel':
      return random() < 0.5 ? [a, neg(a)] : [neg(a), a];
  }
}

type SumCase = 'zeroTerm' | 'cancel' | 'same' | 'different';
function sumCase(a: Rational, b: Rational): SumCase {
  if (sign(a) === 0 || sign(b) === 0) return 'zeroTerm';
  if (sign(a) === sign(b)) return 'same';
  return eq(abs(a), abs(b)) ? 'cancel' : 'different';
}

/** Worked steps for one two-term sum: magnitudes first, then the whole sum. */
export function sumSteps(a: Rational, b: Rational, style: NumberStyle): string[] {
  const total = add(a, b);
  const expression = sumText([a, b], style);
  const kind = sumCase(a, b);
  if (kind === 'same') return [`${t(abs(a), style)}+${t(abs(b), style)} = ${t(add(abs(a), abs(b)), style)}`, `${expression} = ${t(total, style)}`];
  if (kind === 'different') {
    const [larger, smaller] = cmp(abs(a), abs(b)) > 0 ? [a, b] : [b, a];
    return [
      `${t(abs(larger), style)}-${t(abs(smaller), style)} = ${t(sub(abs(larger), abs(smaller)), style)}`,
      `${expression} = ${t(total, style)}`,
    ];
  }
  return [`${expression} = ${t(total, style)}`];
}

export function sumExplanation(a: Rational, b: Rational, style: NumberStyle): { key: string; values: Record<string, string> } {
  const total = add(a, b);
  const kind = sumCase(a, b);
  const values = {
    a: t(a, style),
    b: t(b, style),
    answer: t(total, style),
    absA: t(abs(a), style),
    absB: t(abs(b), style),
    total: t(add(abs(a), abs(b)), style),
    larger: t(abs(cmp(abs(a), abs(b)) >= 0 ? a : b), style),
    smaller: t(abs(cmp(abs(a), abs(b)) >= 0 ? b : a), style),
    diff: t(abs(sub(abs(a), abs(b))), style),
    owner: t(cmp(abs(a), abs(b)) >= 0 ? a : b, style),
    calc:
      kind === 'same'
        ? `${t(abs(a), style)}+${t(abs(b), style)}=${t(add(abs(a), abs(b)), style)}`
        : `${t(abs(cmp(abs(a), abs(b)) >= 0 ? a : b), style)}-${t(abs(cmp(abs(a), abs(b)) >= 0 ? b : a), style)}=${t(abs(sub(abs(a), abs(b))), style)}`,
  };
  const name = kind === 'zeroTerm' ? 'zeroTerm' : kind === 'cancel' ? 'opposites' : kind;
  return { key: key(`explain.sum.${name}`), values };
}

/** Wrong answers a student plausibly gives for a + b, each with the idea behind it. */
function sumTraps(a: Rational, b: Rational, style: NumberStyle): Trap[] {
  const traps: Trap[] = [];
  const push = (value: Rational, name: string) => traps.push({ answer: t(value, style), messageKey: key(`trap.${name}`) });
  const kind = sumCase(a, b);
  const magnitudes = add(abs(a), abs(b));
  const gap = abs(sub(abs(a), abs(b)));
  if (kind === 'same') {
    push(withSign(sign(a) > 0, gap), 'subtractedSameSign');
    if (sign(a) < 0) push(magnitudes, 'droppedSign');
  } else if (kind === 'different') {
    const [larger, smaller] = cmp(abs(a), abs(b)) > 0 ? [a, b] : [b, a];
    push(withSign(sign(larger) > 0, magnitudes), 'addedMagnitudes');
    push(withSign(sign(smaller) > 0, gap), 'smallerSign');
    push(magnitudes, 'signsIgnored');
  } else if (kind === 'cancel') {
    push(magnitudes, 'cancelNotZero');
    push(neg(magnitudes), 'cancelNotZero');
  } else {
    push(neg(add(a, b)), 'zeroChangesSign');
  }
  return dedupeTraps(traps, [t(add(a, b), style)]);
}

// --- number flavours --------------------------------------------------------------------------

type Flavor = 'fraction' | 'decimal' | 'mixed';

const SIMPLE_DENOMINATORS = [2, 3, 4, 5, 6, 8, 10];
const RELATED_DENOMINATORS: Array<[number, number]> = [
  [2, 4],
  [3, 6],
  [4, 8],
  [5, 10],
  [2, 3],
  [2, 5],
  [3, 4],
  [2, 6],
];

function properFraction(random: Random, denominator: number, whole = 0): Rational {
  let numerator = randomInt(random, 1, denominator - 1);
  if (denominator === 2) numerator = 1;
  return rat(whole * denominator + numerator, denominator);
}

/** A source of positive magnitudes for fractions, decimals or mixed numbers; also says how answers are written. */
function magnitudeSource(random: Random, flavor: Flavor, difficulty: SignedDifficulty): { draw: () => Rational; style: NumberStyle } {
  if (flavor === 'decimal') {
    const hundredths = difficulty === 'advanced';
    return {
      style: 'decimal',
      draw: () => {
        if (hundredths && random() < 0.5) {
          let n = randomInt(random, 5, 299);
          if (n % 10 === 0) n += 1;
          return rat(n, 100);
        }
        let n = randomInt(random, 1, 79);
        if (n % 10 === 0) n += 1;
        return rat(n, 10);
      },
    };
  }
  const related = difficulty === 'advanced' && random() < 0.7;
  const [d1, d2] = related ? pickRandom(random, RELATED_DENOMINATORS) : ([0, 0] as [number, number]);
  const same = pickRandom(random, SIMPLE_DENOMINATORS);
  const dens = related ? [d1, d2] : [same, same];
  let turn = 0;
  return {
    style: flavor === 'mixed' ? 'mixed' : 'fraction',
    draw: () => {
      const denominator = dens[turn % 2];
      turn += 1;
      const whole = flavor === 'mixed' ? randomInt(random, 1, 4) : random() < 0.3 ? 1 : 0;
      return properFraction(random, denominator, whole);
    },
  };
}

// --- 1. lineMove (place) -------------------------------------------------------------------------

interface LineMoveSetup {
  scale: ReturnType<typeof makeScale>;
  snap: Rational;
  style: NumberStyle;
  start: Rational;
  move: Rational;
}

function lineMoveQuestion(ctx: Ctx, family: string, setup: LineMoveSetup): SignedQuestion {
  const { scale, snap, style, start, move } = setup;
  const result = add(start, move);
  const point: LinePoint = { id: 'start', value: start, label: t(start, style) };
  const reveal: LineAnnotation[] = [
    { kind: 'hop', from: start, to: result, label: signed(move, style) },
    { kind: 'marker', value: result, label: t(result, style) },
  ];
  const direction = sign(move) > 0 ? 'right' : sign(move) < 0 ? 'left' : 'stay';
  const traps: Trap[] = [
    { answer: t(sub(start, move), style), messageKey: key('trap.wrongDirection') },
    { answer: t(move, style), messageKey: key('trap.movementAsPosition') },
  ];
  return make(ctx, family, {
    promptKey: key('prompt.lineMove'),
    promptValues: { start: t(start, style), move: t(move, style) },
    expression: sumText([start, move], style),
    line: { scale, labels: { kind: 'all' }, labelStyle: style === 'decimal' ? 'decimal' : 'auto', points: [point], reveal },
    response: { type: 'place', target: result, snap, tolerance: ZERO, style },
    explanationKey: key(`explain.lineMove.${direction}`),
    explanationValues: { start: t(start, style), move: t(abs(move), style), answer: t(result, style) },
    steps: [`${t(start, style)} ${sign(move) >= 0 ? '→' : '←'} ${t(result, style)}`, `${sumText([start, move], style)} = ${t(result, style)}`],
    traps: dedupeTraps(traps, [t(result, style)]),
    answerText: t(result, style),
  });
}

function lineMove(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const limit = 10;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const start = rat(randomInt(random, -7, 7));
    const roll = random();
    const move = roll < 0.07 ? ZERO : rat(randomInt(random, 1, 8) * (random() < 0.5 ? -1 : 1));
    // Crossing zero is the interesting case: prefer it half of the time.
    const result = add(start, move);
    const crosses = sign(start) !== 0 && sign(result) !== 0 && sign(start) !== sign(result);
    if (Math.abs(result.n) > limit) continue;
    if (attempt < 40 && !crosses && random() < 0.5) continue;
    return lineMoveQuestion(ctx, 'lineMove', { scale: makeScale(-limit, limit, 1), snap: rat(1), style: 'auto', start, move });
  }
  throw new Error('lineMove: no draw');
}

function lineMoveParts(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const variant = pickRandom(random, ['halves', 'tenths', 'quarters'] as const);
  for (let attempt = 0; attempt < 100; attempt += 1) {
    let setup: LineMoveSetup;
    if (variant === 'halves') {
      const start = rat(randomInt(random, -6, 6), 2);
      const move = rat(randomInt(random, 1, 7) * (random() < 0.5 ? -1 : 1), 2);
      setup = { scale: makeScale(-4, 4, rat(1, 2)), snap: rat(1, 2), style: 'decimal', start, move };
    } else if (variant === 'tenths') {
      const start = rat(randomInt(random, -24, 24), 10);
      const move = rat(randomInt(random, 1, 30) * (random() < 0.5 ? -1 : 1), 10);
      setup = { scale: makeScale(-3, 3, 1), snap: rat(1, 10), style: 'decimal', start, move };
    } else {
      const start = rat(randomInt(random, -6, 6), 4);
      const move = rat(randomInt(random, 1, 6) * (random() < 0.5 ? -1 : 1), 4);
      setup = { scale: makeScale(-2, 2, rat(1, 2)), snap: rat(1, 4), style: 'decimal', start, move };
    }
    const result = add(setup.start, setup.move);
    const limit = setup.scale.max;
    if (cmp(abs(result), limit) > 0 || cmp(abs(setup.start), limit) > 0) continue;
    const crosses = sign(setup.start) !== 0 && sign(result) !== 0 && sign(setup.start) !== sign(result);
    if (attempt < 40 && !crosses && random() < 0.5) continue;
    return lineMoveQuestion(ctx, 'lineMoveParts', setup);
  }
  throw new Error('lineMoveParts: no draw');
}

// --- 2. moveDirection --------------------------------------------------------------------------------

const DIRECTION_OPTIONS: ChoiceOption[] = [
  { id: 'right', labelKey: key('option.direction.right') },
  { id: 'left', labelKey: key('option.direction.left') },
  { id: 'stay', labelKey: key('option.direction.stay') },
];

function moveDirection(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const start = flip(random, rat(randomInt(random, 1, 8)));
  const move = random() < 0.12 ? ZERO : flip(random, rat(randomInt(random, 1, 8)));
  const answer = sign(move) > 0 ? 'right' : sign(move) < 0 ? 'left' : 'stay';
  const traps: Trap[] = DIRECTION_OPTIONS.filter((option) => option.id !== answer).map((option) => ({
    answer: option.id,
    messageKey: key(answer === 'stay' ? 'trap.moveDirectionZero' : option.id === 'stay' ? 'trap.moveDirectionZero' : 'trap.moveDirection'),
  }));
  return make(ctx, 'moveDirection', {
    promptKey: key('prompt.moveDirection'),
    promptValues: { start: t(start), move: t(move) },
    expression: sumText([start, move]),
    response: { type: 'choice', options: DIRECTION_OPTIONS, correctIds: [answer] },
    explanationKey: key(`explain.moveDirection.${answer}`),
    explanationValues: { start: t(start), move: t(move), answer: t(add(start, move)) },
    steps: [`${sumText([start, move])} = ${t(add(start, move))}`],
    traps,
    answerText: t(add(start, move)),
  });
}

// --- 3. roleOfNumbers (position vs movement vs result) ------------------------------------------------

function roleOfNumbers(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const a = flip(random, rat(randomInt(random, 1, 9)));
    const b = flip(random, rat(randomInt(random, 1, 9)));
    const r = add(a, b);
    if (sign(r) === 0 || eq(r, a) || eq(r, b) || eq(a, b)) continue;
    const asked = pickRandom(random, ['start', 'movement', 'result'] as const);
    const byRole = { start: a, movement: b, result: r };
    const options = optionsFromLabels(shuffle([t(a), t(b), t(r)], random));
    if (options.length !== 3) continue;
    const roleOfLabel = (label: string): 'start' | 'movement' | 'result' => (['start', 'movement', 'result'] as const).find((role) => t(byRole[role]) === label)!;
    const traps: Trap[] = options
      .filter((option) => option.id !== t(byRole[asked]))
      .map((option) => ({ answer: option.id, messageKey: key(`trap.role.${roleOfLabel(option.id)}`) }));
    return make(ctx, 'roleOfNumbers', {
      promptKey: key(`prompt.role.${asked}`),
      promptValues: { a: t(a), b: t(b) },
      expression: `${sumText([a, b])} = ${t(r)}`,
      response: { type: 'choice', options, correctIds: [t(byRole[asked])] },
      explanationKey: key(`explain.role.${asked}`),
      explanationValues: { start: t(a), move: t(b), answer: t(r) },
      traps,
      answerText: t(byRole[asked]),
    });
  }
  throw new Error('roleOfNumbers: no draw');
}

// --- 4. counterSum ------------------------------------------------------------------------------------

function counterSum(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const kind = pickRandom(random, ['pp', 'nn', 'pn', 'np', 'pn', 'np', 'cancel'] as const);
  const max = ctx.difficulty === 'basic' ? 5 : 7;
  let a: Rational;
  let b: Rational;
  let positive: number;
  let negative: number;
  if (kind === 'pp' || kind === 'nn') {
    const m1 = randomInt(random, 1, 4);
    const m2 = randomInt(random, 1, 4);
    if (kind === 'pp') [a, b, positive, negative] = [rat(m1), rat(m2), m1 + m2, 0];
    else [a, b, positive, negative] = [rat(-m1), rat(-m2), 0, m1 + m2];
  } else if (kind === 'cancel') {
    const m = randomInt(random, 1, max);
    [a, b, positive, negative] = random() < 0.5 ? [rat(m), rat(-m), m, m] : [rat(-m), rat(m), m, m];
  } else {
    const p = randomInt(random, 1, max);
    let n = randomInt(random, 1, max);
    if (n === p) n = p === max ? p - 1 : p + 1;
    [a, b, positive, negative] = kind === 'pn' ? [rat(p), rat(-n), p, n] : [rat(-n), rat(p), p, n];
  }
  const answer = add(a, b);
  const pairs = Math.min(positive, negative);
  const left = abs(answer);
  const steps = pairs > 0 ? [`(+1)+(-1) = 0`, `${sumText([a, b])} = ${t(answer)}`] : [`${sumText([a, b])} = ${t(answer)}`];
  const traps: Trap[] = [];
  if (positive > 0 && negative > 0) {
    traps.push({ answer: t(rat(positive + negative)), messageKey: key('trap.countedAll') });
    traps.push({ answer: t(neg(answer)), messageKey: key('trap.counterSide') });
  }
  if (positive === 0 || negative === 0) traps.push({ answer: t(neg(answer)), messageKey: key('trap.sameSignCounters') });
  const explainName = positive > 0 && negative > 0 ? (pairs === Math.max(positive, negative) ? 'cancel' : 'different') : 'same';
  return make(ctx, 'counterSum', {
    promptKey: key('prompt.counterSum'),
    expression: sumText([a, b]),
    counters: { positive, negative },
    response: numericResponse(answer, 'auto'),
    explanationKey: key(`explain.counterSum.${explainName}`),
    explanationValues: { positive, negative, pairs, left: t(left), answer: t(answer) },
    steps,
    traps: dedupeTraps(traps, [t(answer)]),
    answerText: t(answer),
  });
}

// --- 5. zeroPairs ---------------------------------------------------------------------------------------

function zeroPairs(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const positive = randomInt(random, 1, 7);
  let negative = randomInt(random, 1, 7);
  if (random() < 0.8 && negative === positive) negative = positive === 7 ? 6 : positive + 1;
  const pairs = Math.min(positive, negative);
  const traps: Trap[] = [{ answer: t(rat(positive + negative)), messageKey: key('trap.pairsAll') }];
  if (positive !== negative) traps.push({ answer: t(rat(Math.abs(positive - negative))), messageKey: key('trap.pairsLeft') });
  return make(ctx, 'zeroPairs', {
    promptKey: key('prompt.zeroPairs'),
    counters: { positive, negative },
    response: numericResponse(rat(pairs), 'auto'),
    explanationKey: key('explain.zeroPairs'),
    explanationValues: { positive, negative, pairs, left: Math.abs(positive - negative) },
    steps: [`(+1)+(-1) = 0`, `${t(rat(positive))}+(${t(rat(-negative))}) = ${t(rat(positive - negative))}`],
    traps: dedupeTraps(traps, [t(rat(pairs))]),
    answerText: t(rat(pairs)),
  });
}

// --- 6. ruleChoice ----------------------------------------------------------------------------------------

const RULE_OPTIONS: ChoiceOption[] = [
  { id: 'same', labelKey: key('option.rule.same') },
  { id: 'different', labelKey: key('option.rule.different') },
  { id: 'opposites', labelKey: key('option.rule.opposites') },
  { id: 'ignore', labelKey: key('option.rule.ignore') },
];

function ruleChoice(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const kind = pickRandom(random, ['pp', 'nn', 'pn', 'np', 'cancel'] as const);
  const decimal = ctx.difficulty !== 'basic' && random() < 0.4;
  const draw = () => (decimal ? rat(randomInt(random, 11, 79), 10) : rat(randomInt(random, 1, 9)));
  const [a, b] = signedPair(random, () => {
    let value = draw();
    if (decimal && value.d === 1) value = add(value, rat(1, 10));
    return value;
  }, kind);
  const case_ = sumCase(a, b);
  const answer = case_ === 'same' ? 'same' : case_ === 'cancel' ? 'opposites' : 'different';
  const total = add(a, b);
  const traps: Trap[] = RULE_OPTIONS.filter((option) => option.id !== answer).map((option) => ({
    answer: option.id,
    messageKey: key(`trap.rule.${option.id}`),
  }));
  return make(ctx, 'ruleChoice', {
    promptKey: key('prompt.ruleChoice'),
    expression: sumText([a, b]),
    response: { type: 'choice', options: RULE_OPTIONS, correctIds: [answer] },
    explanationKey: key(`explain.ruleChoice.${answer}`),
    explanationValues: { a: t(a), b: t(b), answer: t(total) },
    steps: sumSteps(a, b, 'auto'),
    traps,
    answerText: t(total),
  });
}

// --- 7. signDecider (magnitude, not numerical order) ---------------------------------------------------------

function signDecider(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const decimal = ctx.difficulty !== 'basic' && random() < 0.5;
  const draw = () => (decimal ? rat(randomInt(random, 11, 99), 10) : rat(randomInt(random, 1, 12)));
  const positiveFirst = random() < 0.5;
  const equal = random() < 0.15;
  const x = draw();
  let y = equal ? x : draw();
  if (!equal && eq(x, y)) y = add(y, decimal ? rat(1, 10) : rat(1));
  const [a, b] = positiveFirst ? [x, neg(y)] : [neg(x), y];
  const options: ChoiceOption[] = [
    { id: t(a), label: t(a) },
    { id: t(b), label: t(b) },
    { id: 'equal', labelKey: key('option.equalMagnitude') },
  ];
  const bigger = eq(abs(a), abs(b)) ? 'equal' : cmp(abs(a), abs(b)) > 0 ? t(a) : t(b);
  const greater = cmp(a, b) > 0 ? t(a) : t(b);
  const traps: Trap[] = [];
  if (bigger !== greater && !eq(a, b)) traps.push({ answer: greater, messageKey: key('trap.orderNotMagnitude') });
  const total = add(a, b);
  return make(ctx, 'signDecider', {
    promptKey: key('prompt.signDecider'),
    expression: sumText([a, b]),
    response: { type: 'choice', options, correctIds: [bigger] },
    explanationKey: key(bigger === 'equal' ? 'explain.signDecider.equal' : 'explain.signDecider.bigger'),
    explanationValues: { a: t(a), b: t(b), bigger: bigger === 'equal' ? '0' : bigger, answer: t(total) },
    steps: [`|${t(a)}| = ${t(abs(a))}`, `|${t(b)}| = ${t(abs(b))}`],
    traps: dedupeTraps(traps, [bigger]),
    answerText: bigger === 'equal' ? '=' : bigger,
  });
}

// --- 8. signOfSum -----------------------------------------------------------------------------------------------

const SIGN_OPTIONS: ChoiceOption[] = [
  { id: 'positive', labelKey: key('option.sign.positive') },
  { id: 'negative', labelKey: key('option.sign.negative') },
  { id: 'zero', labelKey: key('option.sign.zero') },
];

function signOfSum(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const kind = pickRandom(random, ['pp', 'nn', 'pn', 'np', 'pn', 'np', 'cancel', 'zeroFirst'] as const);
  let style: NumberStyle = 'auto';
  let drawMagnitude = () => rat(randomInt(random, 1, 15));
  if (ctx.difficulty !== 'basic') {
    const flavor = pickRandom(random, ['int', 'decimal', 'fraction'] as const);
    if (flavor === 'decimal') {
      style = 'decimal';
      drawMagnitude = () => {
        let n = randomInt(random, 1, 59);
        if (n % 10 === 0) n += 1;
        return rat(n, 10);
      };
    } else if (flavor === 'fraction') {
      style = 'fraction';
      drawMagnitude = () => properFraction(random, pickRandom(random, [2, 3, 4, 5, 6, 8]), random() < 0.4 ? 1 : 0);
    }
  }
  const [a, b] = signedPair(random, drawMagnitude, kind);
  const total = add(a, b);
  const answer = sign(total) > 0 ? 'positive' : sign(total) < 0 ? 'negative' : 'zero';
  const traps: Trap[] = SIGN_OPTIONS.filter((option) => option.id !== answer).map((option) => ({ answer: option.id, messageKey: key('trap.signOfSum') }));
  return make(ctx, 'signOfSum', {
    promptKey: key('prompt.signOfSum'),
    expression: sumText([a, b], style),
    response: { type: 'choice', options: SIGN_OPTIONS, correctIds: [answer] },
    explanationKey: key(`explain.signOfSum.${answer}`),
    explanationValues: { a: t(a, style), b: t(b, style), answer: t(total, style) },
    steps: sumSteps(a, b, style),
    traps,
    answerText: t(total, style),
  });
}

// --- 9. directSum --------------------------------------------------------------------------------------------------

function directSum(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const max = difficulty === 'basic' ? 9 : difficulty === 'intermediate' ? 20 : 60;
  const kind = pickRandom(random, PAIR_KINDS);
  const [a, b] = signedPair(random, () => randomMagnitude(random, 1, max), kind);
  const total = add(a, b);
  const explanation = sumExplanation(a, b, 'auto');
  return make(ctx, 'directSum', {
    promptKey: key('prompt.directSum'),
    expression: sumText([a, b]),
    response: numericResponse(total, 'auto'),
    explanationKey: explanation.key,
    explanationValues: explanation.values,
    steps: sumSteps(a, b, 'auto'),
    traps: sumTraps(a, b, 'auto'),
    answerText: t(total),
  });
}

// --- 10. directSumRational -------------------------------------------------------------------------------------------

function directSumRational(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const flavor = pickRandom(random, ['fraction', 'decimal', 'mixed', 'fraction', 'decimal'] as const);
  const source = magnitudeSource(random, flavor, difficulty);
  const kind = pickRandom(random, ['pp', 'nn', 'pn', 'np', 'pn', 'np', 'zeroSecond', 'cancel'] as const);
  const [a, b] = signedPair(random, source.draw, kind);
  const style = source.style;
  const total = add(a, b);
  const explanation = sumExplanation(a, b, style);
  return make(ctx, 'directSumRational', {
    promptKey: key('prompt.directSum'),
    expression: sumText([a, b], style),
    response: numericResponse(total, style),
    explanationKey: explanation.key,
    explanationValues: explanation.values,
    steps: sumSteps(a, b, style),
    traps: sumTraps(a, b, style),
    answerText: t(total, style),
  });
}

// --- 11. missingAddend -------------------------------------------------------------------------------------------

function missingAddend(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  let style: NumberStyle = 'auto';
  let drawNumber: () => Rational;
  if (difficulty === 'advanced' && random() < 0.6) {
    const flavor = pickRandom(random, ['fraction', 'decimal'] as const);
    const source = magnitudeSource(random, flavor, difficulty);
    style = source.style;
    drawNumber = () => flip(random, source.draw());
  } else if (difficulty === 'intermediate' && random() < 0.3) {
    style = 'decimal';
    drawNumber = () => {
      let n = randomInt(random, 1, 59);
      if (n % 10 === 0) n += 1;
      return flip(random, rat(n, 10));
    };
  } else {
    const max = difficulty === 'basic' ? 9 : 15;
    drawNumber = () => flip(random, randomMagnitude(random, 1, max));
  }
  const known = drawNumber();
  const result = drawNumber();
  const missing = sub(result, known);
  const missingFirst = random() < 0.4;
  const knownText = t(known, style);
  const expression = missingFirst ? `□+${br(known, style)}=${t(result, style)}` : `${knownText}+□=${t(result, style)}`;
  const traps: Trap[] = [
    { answer: t(add(result, known), style), messageKey: key('trap.addedInstead') },
    { answer: t(neg(missing), style), messageKey: key('trap.missingDirection') },
    { answer: t(result, style), messageKey: key('trap.resultAsAddend') },
  ];
  return make(ctx, 'missingAddend', {
    promptKey: key('prompt.missingAddend'),
    expression,
    response: numericResponse(missing, style),
    explanationKey: key('explain.missingAddend'),
    explanationValues: { known: t(known, style), result: t(result, style), answer: t(missing, style) },
    steps: [`${t(result, style)}-${br(known, style)} = ${t(missing, style)}`, `${sumText([known, missing], style)} = ${t(result, style)}`],
    traps: dedupeTraps(traps, [t(missing, style)]),
    answerText: t(missing, style),
  });
}

// --- 12. missingSign ----------------------------------------------------------------------------------------------

const PLUS_MINUS_OPTIONS: ChoiceOption[] = [
  { id: '+', label: '+' },
  { id: '-', label: '-' },
];

function missingSign(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const known = flip(random, randomMagnitude(random, 1, ctx.difficulty === 'basic' ? 8 : 12));
  const magnitude = randomMagnitude(random, 1, ctx.difficulty === 'basic' ? 8 : 12);
  const positive = random() < 0.5;
  const hidden = withSign(positive, magnitude);
  const result = add(known, hidden);
  const hiddenFirst = random() < 0.4;
  const expression = hiddenFirst ? `(□${t(magnitude)})+${br(known)}=${t(result)}` : `${t(known)}+(□${t(magnitude)})=${t(result)}`;
  const answer = positive ? '+' : '-';
  const wrong = positive ? '-' : '+';
  return make(ctx, 'missingSign', {
    promptKey: key('prompt.missingSign'),
    expression,
    response: { type: 'choice', options: PLUS_MINUS_OPTIONS, correctIds: [answer] },
    explanationKey: key('explain.missingSign'),
    explanationValues: { known: t(known), hidden: t(hidden), result: t(result), answer },
    steps: [`${sumText([known, hidden])} = ${t(result)}`],
    traps: [{ answer: wrong, messageKey: key('trap.missingSign') }],
    answerText: answer,
  });
}

// --- 13. compareSums (without calculating) -----------------------------------------------------------------------------

function compareSums(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const decimal = ctx.difficulty !== 'basic' && random() < 0.35;
  const style: NumberStyle = decimal ? 'decimal' : 'auto';
  const draw = (): Rational => {
    if (decimal) {
      let n = randomInt(random, 1, 59);
      if (n % 10 === 0) n += 1;
      return flip(random, rat(n, 10));
    }
    return flip(random, randomMagnitude(random, 1, 12));
  };
  const variant = pickRandom(random, ['sharedSecond', 'sharedFirst', 'swapped', 'mirror'] as const);
  let left: Rational[];
  let right: Rational[];
  if (variant === 'swapped') {
    const a = draw();
    const b = draw();
    left = [a, b];
    right = [b, a];
  } else if (variant === 'mirror') {
    const x = abs(draw());
    const y = abs(draw());
    [left, right] = random() < 0.5 ? [[neg(x), neg(y)], [x, y]] : [[x, y], [neg(x), neg(y)]];
  } else {
    const shared = draw();
    const b = draw();
    let c = draw();
    for (let attempt = 0; attempt < 50 && eq(b, c); attempt += 1) c = draw();
    if (variant === 'sharedFirst') {
      left = [shared, b];
      right = [shared, c];
    } else {
      left = [b, shared];
      right = [c, shared];
    }
  }
  const leftSum = sumValue(left);
  const rightSum = sumValue(right);
  const answer = comparisonOf(leftSum, rightSum);
  const messageName = variant === 'swapped' ? 'swapped' : variant === 'mirror' ? 'mirror' : 'shared';
  const traps: Trap[] = COMPARISON_OPTIONS.filter((option) => option.id !== answer).map((option) => ({
    answer: option.id,
    messageKey: key(`trap.compare.${messageName}`),
  }));
  return make(ctx, 'compareSums', {
    promptKey: key('prompt.compareSums'),
    expression: `${sumText(left, style)} □ ${sumText(right, style)}`,
    response: { type: 'choice', options: COMPARISON_OPTIONS, correctIds: [answer] },
    explanationKey: key(`explain.compare.${messageName}`),
    explanationValues: { left: t(leftSum, style), right: t(rightSum, style), answer },
    steps: [`${sumText(left, style)} = ${t(leftSum, style)}`, `${sumText(right, style)} = ${t(rightSum, style)}`],
    traps,
    answerText: answer,
  });
}

// --- 14. multiTerm (3-6 terms) -------------------------------------------------------------------------------------------

function runningSteps(values: Rational[], style: NumberStyle): string[] {
  const steps: string[] = [];
  let running = values[0];
  for (let index = 1; index < values.length; index += 1) {
    const next = add(running, values[index]);
    steps.push(`${t(running, style)}+${br(values[index], style)} = ${t(next, style)}`);
    running = next;
  }
  return steps;
}

function multiTerm(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const count = difficulty === 'advanced' ? randomInt(random, 4, 6) : randomInt(random, 3, 4);
  const decimal = difficulty === 'intermediate' && random() < 0.3;
  const style: NumberStyle = decimal ? 'decimal' : 'auto';
  let values: Rational[] = [];
  for (let attempt = 0; attempt < 100; attempt += 1) {
    values = Array.from({ length: count }, () => {
      if (decimal) {
        let n = randomInt(random, 1, 49);
        if (n % 10 === 0) n += 1;
        return flip(random, rat(n, 10));
      }
      return flip(random, randomMagnitude(random, 1, 9));
    });
    const negatives = values.filter((value) => sign(value) < 0).length;
    if (negatives > 0 && negatives < values.length) break;
  }
  const total = sumValue(values);
  const negatives = values.filter((value) => sign(value) < 0);
  const traps: Trap[] = [];
  if (negatives.length > 0) traps.push({ answer: t(add(total, add(abs(negatives[0]), abs(negatives[0]))), style), messageKey: key('trap.signDropped') });
  const omitted = values[values.length - 1];
  traps.push({ answer: t(sub(total, omitted), style), messageKey: key('trap.omittedTerm') });
  return make(ctx, 'multiTerm', {
    promptKey: key('prompt.multiTerm'),
    expression: sumText(values, style),
    response: numericResponse(total, style),
    explanationKey: key('explain.multiTerm'),
    explanationValues: { answer: t(total, style), count },
    steps: [...runningSteps(values, style)],
    traps: dedupeTraps(traps, [t(total, style)]),
    answerText: t(total, style),
  });
}

// --- 15/16. groupedSum and findCancelPair (convenient grouping of opposites) ----------------------------------------------------

/** Distinct non-zero integers: `pairs` opposite pairs plus `others` terms with magnitudes that cancel nothing, shuffled. */
function termsWithOppositePairs(random: Random, pairs: number, others: number): { terms: Rational[]; pairValues: number[]; rest: Rational[] } {
  const magnitudes = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], random);
  const pairMagnitudes = magnitudes.slice(0, pairs);
  const restMagnitudes = magnitudes.slice(pairs, pairs + others);
  const terms: Rational[] = [];
  for (const m of pairMagnitudes) terms.push(rat(m), rat(-m));
  const rest = restMagnitudes.map((m) => flip(random, rat(m)));
  terms.push(...rest);
  return { terms: shuffle(terms, random), pairValues: pairMagnitudes, rest };
}

function groupedSum(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const pairs = random() < 0.4 ? 2 : 1;
  const others = randomInt(random, pairs === 2 ? 1 : 3, pairs === 2 ? 2 : 4);
  const { terms, pairValues, rest } = termsWithOppositePairs(random, pairs, others);
  const total = sumValue(terms);
  const pairText = pairValues.map((m) => `(${m}+(-${m}))`).join('+');
  const restText = rest.length > 0 ? sumText(rest) : '0';
  const traps: Trap[] = [];
  const firstPair = pairValues[0];
  traps.push({ answer: t(add(total, rat(2 * firstPair))), messageKey: key('trap.pairNotCancelled') });
  traps.push({ answer: t(sub(total, rat(firstPair))), messageKey: key('trap.omittedTerm') });
  return make(ctx, 'groupedSum', {
    promptKey: key('prompt.groupedSum'),
    expression: sumText(terms),
    response: numericResponse(total, 'auto'),
    explanationKey: key('explain.grouped'),
    explanationValues: { answer: t(total), pair: t(rat(firstPair)) },
    steps: [`${pairText}+${rest.length > 1 ? `(${restText})` : restText.startsWith('-') ? `(${restText})` : restText}`, `0+${br(sumValue(rest))} = ${t(total)}`],
    traps: dedupeTraps(traps, [t(total)]),
    answerText: t(total),
  });
}

function findCancelPair(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const others = randomInt(random, 3, 4);
  const { terms, pairValues } = termsWithOppositePairs(random, 1, others);
  const x = pairValues[0];
  const positions = terms.map((_, index) => index);
  const correctPair = positions.filter((index) => abs(terms[index]).n === x).sort((p, q) => p - q) as [number, number];
  const labelOf = ([p, q]: number[]) => `${t(terms[p])}, ${t(terms[q])}`;
  const wrong: string[] = [];
  const allPairs: [number, number][] = [];
  for (let p = 0; p < terms.length; p += 1) for (let q = p + 1; q < terms.length; q += 1) allPairs.push([p, q]);
  for (const pair of shuffle(allPairs, random)) {
    if (wrong.length === 3) break;
    if (eq(add(terms[pair[0]], terms[pair[1]]), ZERO)) continue;
    wrong.push(labelOf(pair));
  }
  const correct = labelOf(correctPair);
  const options = optionsFromLabels(shuffle([correct, ...wrong], random));
  const rest = terms.filter((_, index) => !correctPair.includes(index));
  const total = sumValue(terms);
  const traps: Trap[] = options.filter((option) => option.id !== correct).map((option) => ({ answer: option.id, messageKey: key('trap.cancelPair') }));
  return make(ctx, 'findCancelPair', {
    promptKey: key('prompt.findCancelPair'),
    expression: sumText(terms),
    response: { type: 'choice', options, correctIds: [correct] },
    explanationKey: key('explain.cancelPair'),
    explanationValues: { x: t(rat(x)), negX: t(rat(-x)), answer: t(total) },
    steps: [`${x}+(-${x}) = 0`, `${t(rat(0))}+${br(sumValue(rest))} = ${t(total)}`],
    traps,
    answerText: correct,
  });
}

// --- 17. lawChoice and lawMissing (commutative and associative) -----------------------------------------------------------------

function shapeText(order: Rational[], shape: 'flat' | 'left' | 'right'): string {
  const [x, y, z] = order;
  if (shape === 'left') return `(${t(x)}+${br(y)})+${br(z)}`;
  if (shape === 'right') return `${t(x)}+(${t(y)}+${br(z)})`;
  return sumText(order);
}

const PERMUTATIONS: number[][] = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
];

function lawChoice(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const terms = [0, 1, 2].map(() => flip(random, randomMagnitude(random, 1, 9)));
    const variant = random() < 0.5 ? 'reorder' : 'group';
    const originalShape = variant === 'reorder' ? 'flat' : pickRandom(random, ['left', 'right'] as const);
    const otherShape = variant === 'reorder' ? 'flat' : originalShape === 'left' ? 'right' : 'left';
    const original = shapeText(terms, originalShape);
    const total = sumValue(terms);
    const permutation = pickRandom(random, PERMUTATIONS.slice(1));
    const reordered = permutation.map((index) => terms[index]);
    const correct = shapeText(variant === 'reorder' ? reordered : random() < 0.5 ? terms : reordered, otherShape);
    const wrong: string[] = [];
    for (let tryAt = 0; tryAt < 30 && wrong.length < 3; tryAt += 1) {
      const order = pickRandom(random, PERMUTATIONS).map((index) => terms[index]);
      const flipAt = randomInt(random, 0, 2);
      const changed = order.map((value, index) => (index === flipAt ? neg(value) : value));
      const text = shapeText(changed, variant === 'reorder' ? 'flat' : pickRandom(random, ['left', 'right'] as const));
      if (text === original || text === correct || wrong.includes(text)) continue;
      wrong.push(text);
    }
    if (wrong.length < 3 || correct === original) continue;
    const options = optionsFromLabels(shuffle([correct, ...wrong], random));
    if (options.length !== 4) continue;
    const traps: Trap[] = options.filter((option) => option.id !== correct).map((option) => ({ answer: option.id, messageKey: key('trap.rearrange') }));
    return make(ctx, 'lawChoice', {
      promptKey: key(variant === 'reorder' ? 'prompt.lawReorder' : 'prompt.lawGroup'),
      expression: original,
      response: { type: 'choice', options, correctIds: [correct] },
      explanationKey: key(variant === 'reorder' ? 'explain.law.reorder' : 'explain.law.group'),
      explanationValues: { answer: t(total) },
      steps: [`${original} = ${t(total)}`, `${correct} = ${t(total)}`],
      traps,
      answerText: correct,
    });
  }
  throw new Error('lawChoice: no draw');
}

function lawMissing(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const draw = () => flip(random, randomMagnitude(random, 1, 9));
  const [a, b, c] = [draw(), draw(), draw()];
  if (random() < 0.5) {
    const expression = `${sumText([a, b])}=${t(b)}+□`;
    return make(ctx, 'lawMissing', {
      promptKey: key('prompt.lawMissing'),
      expression,
      response: numericResponse(a, 'auto'),
      explanationKey: key('explain.lawMissing.commute'),
      explanationValues: { answer: t(a), sum: t(add(a, b)) },
      steps: [`${sumText([a, b])} = ${sumText([b, a])} = ${t(add(a, b))}`],
      traps: dedupeTraps(
        [
          { answer: t(neg(a)), messageKey: key('trap.lawSign') },
          { answer: t(add(a, b)), messageKey: key('trap.lawSumNotTerm') },
        ],
        [t(a)],
      ),
      answerText: t(a),
    });
  }
  const bc = add(b, c);
  const expression = `(${sumText([a, b])})+${br(c)}=${t(a)}+□`;
  return make(ctx, 'lawMissing', {
    promptKey: key('prompt.lawMissing'),
    expression,
    response: numericResponse(bc, 'auto'),
    explanationKey: key('explain.lawMissing.associate'),
    explanationValues: { answer: t(bc), b: t(b), c: t(c), calc: `${sumText([b, c])}=${t(bc)}` },
    steps: [`${sumText([b, c])} = ${t(bc)}`, `${t(a)}+${br(bc)} = ${t(sumValue([a, b, c]))}`],
    traps: dedupeTraps(
      [
        { answer: t(sumValue([a, b, c])), messageKey: key('trap.lawWholeSum') },
        { answer: t(add(b, neg(c))), messageKey: key('trap.lawSign') },
      ],
      [t(bc)],
    ),
    answerText: t(bc),
  });
}

// --- 18. context (temperature, balance, altitude, movement) --------------------------------------------------------------------

type Context = 'temp' | 'bank' | 'altitude' | 'walk';
const CONTEXTS: Context[] = ['temp', 'bank', 'altitude', 'walk'];
type Direction = 'gain' | 'loss';

interface Story {
  context: Context;
  direction: Direction;
  start: Rational;
  n: Rational;
  change: Rational;
  result: Rational;
  style: NumberStyle;
}

function drawStory(ctx: Ctx, { allowZeroResult = true, decimals = false }: { allowZeroResult?: boolean; decimals?: boolean } = {}): Story {
  const { random } = ctx;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const context = pickRandom(random, CONTEXTS);
    const direction: Direction = random() < 0.5 ? 'gain' : 'loss';
    const style: NumberStyle = decimals ? 'decimal' : 'auto';
    const scale = context === 'bank' ? 5 : 1;
    const drawN = () => (decimals ? rat(randomInt(random, 11, 99), 10) : rat(randomInt(random, 1, 12) * scale));
    const start = decimals ? flip(random, rat(randomInt(random, 11, 99), 10)) : flip(random, rat(randomInt(random, 1, 12) * scale));
    const n = drawN();
    if (decimals && (n.d === 1 || start.d === 1)) continue;
    const change = direction === 'gain' ? n : neg(n);
    const result = add(start, change);
    if (!allowZeroResult && sign(result) === 0) continue;
    // Crossing zero is the interesting situation.
    const crosses = sign(start) !== 0 && sign(result) !== 0 && sign(start) !== sign(result);
    if (attempt < 80 && !crosses && random() < 0.4) continue;
    return { context, direction, start, n, change, result, style };
  }
  throw new Error('drawStory: no draw');
}

const resultSignName = (value: Rational): 'pos' | 'neg' | 'zero' => (sign(value) > 0 ? 'pos' : sign(value) < 0 ? 'neg' : 'zero');

function contextResult(ctx: Ctx): SignedQuestion {
  const story = drawStory(ctx, { decimals: ctx.difficulty === 'advanced' });
  const { context, direction, start, n, change, result, style } = story;
  const traps: Trap[] = [
    { answer: t(sub(start, change), style), messageKey: key('trap.contextDirection') },
  ];
  if (sign(result) < 0) traps.push({ answer: t(abs(result), style), messageKey: key('trap.contextSign') });
  return make(ctx, 'contextResult', {
    promptKey: key(`prompt.context.result.${context}.${direction}`),
    promptValues: { start: t(start, style), n: t(n, style) },
    response: numericResponse(result, style),
    explanationKey: key(`explain.context.${context}.${resultSignName(result)}`),
    explanationValues: { start: t(start, style), change: t(change, style), answer: t(result, style), abs: t(abs(result), style) },
    steps: [`${sumText([start, change], style)} = ${t(result, style)}`],
    traps: dedupeTraps(traps, [t(result, style)]),
    answerText: t(result, style),
  });
}

function contextMatch(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const story = drawStory(ctx, { allowZeroResult: false, decimals: ctx.difficulty === 'advanced' && random() < 0.5 });
  const { context, direction, start, n, change, result, style } = story;
  const correct = sumText([start, change], style);
  const wrong = [sumText([start, neg(change)], style), sumText([neg(start), change], style), sumText([neg(start), neg(change)], style)];
  const options = optionsFromLabels(shuffle([correct, ...wrong], random));
  const traps: Trap[] = options.filter((option) => option.id !== correct).map((option) => ({ answer: option.id, messageKey: key('trap.contextExpression') }));
  return make(ctx, 'contextMatch', {
    promptKey: key(`prompt.context.match.${context}.${direction}`),
    promptValues: { start: t(start, style), n: t(n, style) },
    response: { type: 'choice', options, correctIds: [correct] },
    explanationKey: key('explain.context.match'),
    explanationValues: { start: t(start, style), change: t(change, style), expr: correct, answer: t(result, style) },
    steps: [`${correct} = ${t(result, style)}`],
    traps,
    answerText: correct,
  });
}

function contextInterpret(ctx: Ctx): SignedQuestion {
  const story = drawStory(ctx);
  const { context, direction, start, n, change, result, style } = story;
  const name = resultSignName(result);
  const idOf = (value: 'pos' | 'neg' | 'zero') => (value === 'pos' ? 'positive' : value === 'neg' ? 'negative' : 'zero');
  const options: ChoiceOption[] = (['pos', 'neg', 'zero'] as const).map((value) => ({ id: idOf(value), labelKey: key(`option.meaning.${context}.${idOf(value)}`) }));
  const traps: Trap[] = options.filter((option) => option.id !== idOf(name)).map((option) => ({ answer: option.id, messageKey: key('trap.contextMeaning') }));
  return make(ctx, 'contextInterpret', {
    promptKey: key(`prompt.context.interpret.${context}.${direction}`),
    promptValues: { start: t(start, style), n: t(n, style) },
    response: { type: 'choice', options, correctIds: [idOf(name)] },
    explanationKey: key(`explain.context.${context}.${name}`),
    explanationValues: { start: t(start, style), change: t(change, style), answer: t(result, style), abs: t(abs(result), style) },
    steps: [`${sumText([start, change], style)} = ${t(result, style)}`],
    traps,
    answerText: t(result, style),
  });
}

function contextReverse(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const decimals = random() < 0.35;
  const style: NumberStyle = decimals ? 'decimal' : 'auto';
  const context = pickRandom(random, CONTEXTS);
  const scale = context === 'bank' ? 5 : 1;
  const draw = (): Rational => {
    if (decimals) {
      let value = randomInt(random, 11, 99);
      if (value % 10 === 0) value += 1;
      return flip(random, rat(value, 10));
    }
    return flip(random, rat(randomInt(random, 1, 12) * scale));
  };
  const start = draw();
  let change = draw();
  for (let attempt = 0; attempt < 50 && sign(add(start, change)) === 0; attempt += 1) change = draw();
  const end = add(start, change);
  if (random() < 0.5) {
    // The missing number is the change.
    const traps: Trap[] = [
      { answer: t(add(start, end), style), messageKey: key('trap.reverseAdded') },
      { answer: t(neg(change), style), messageKey: key('trap.contextReverse') },
    ];
    return make(ctx, 'contextReverse', {
      promptKey: key(`prompt.context.reverseChange.${context}`),
      promptValues: { start: t(start, style), end: t(end, style) },
      expression: `${t(start, style)}+□=${t(end, style)}`,
      response: numericResponse(change, style),
      explanationKey: key('explain.context.reverseChange'),
      explanationValues: { start: t(start, style), end: t(end, style), answer: t(change, style) },
      steps: [`${t(end, style)}-${br(start, style)} = ${t(change, style)}`],
      traps: dedupeTraps(traps, [t(change, style)]),
      answerText: t(change, style),
    });
  }
  const traps: Trap[] = [
    { answer: t(add(end, change), style), messageKey: key('trap.reverseAdded') },
    { answer: t(neg(start), style), messageKey: key('trap.contextReverse') },
  ];
  return make(ctx, 'contextReverse', {
    promptKey: key(`prompt.context.reverseStart.${context}`),
    promptValues: { change: t(change, style), end: t(end, style) },
    expression: `□+${br(change, style)}=${t(end, style)}`,
    response: numericResponse(start, style),
    explanationKey: key('explain.context.reverseStart'),
    explanationValues: { change: t(change, style), end: t(end, style), answer: t(start, style) },
    steps: [`${t(end, style)}-${br(change, style)} = ${t(start, style)}`],
    traps: dedupeTraps(traps, [t(start, style)]),
    answerText: t(start, style),
  });
}

// --- 19. predictSign (with "cannot determine") ---------------------------------------------------------------------------------------

const pos = (of: string): Fact => ({ kind: 'sign', of, is: 'positive' });
const negFact = (of: string): Fact => ({ kind: 'sign', of, is: 'negative' });
const zeroFact = (of: string): Fact => ({ kind: 'sign', of, is: 'zero' });
const less = (left: string, right: string): Fact => ({ kind: 'less', left, right });
const absLess = (left: string, right: string): Fact => ({ kind: 'absLess', left, right });
const absEqual = (left: string, right: string): Fact => ({ kind: 'absEqual', left, right });

export interface PredictScenario {
  id: string;
  names: string[];
  facts: Fact[];
}

export const PREDICT_SCENARIOS: PredictScenario[] = [
  { id: 'bothPos', names: ['A', 'B'], facts: [pos('A'), pos('B')] },
  { id: 'bothNeg', names: ['A', 'B'], facts: [negFact('A'), negFact('B')] },
  { id: 'posBigger', names: ['A', 'B'], facts: [pos('A'), negFact('B'), absLess('B', 'A')] },
  { id: 'negBigger', names: ['A', 'B'], facts: [pos('A'), negFact('B'), absLess('A', 'B')] },
  { id: 'posNegOnly', names: ['A', 'B'], facts: [pos('A'), negFact('B')] },
  { id: 'oppositePair', names: ['A', 'B'], facts: [pos('A'), negFact('B'), absEqual('A', 'B')] },
  { id: 'zeroPlusPos', names: ['A', 'B'], facts: [zeroFact('A'), pos('B')] },
  { id: 'absBigNeg', names: ['A', 'B'], facts: [negFact('A'), absLess('B', 'A')] },
  { id: 'absBigPos', names: ['A', 'B'], facts: [pos('A'), absLess('B', 'A')] },
  { id: 'absSmallUnknown', names: ['A', 'B'], facts: [negFact('A'), absLess('A', 'B')] },
  { id: 'orderPos', names: ['A', 'B'], facts: [pos('A'), less('A', 'B')] },
  { id: 'orderNeg', names: ['A', 'B'], facts: [negFact('B'), less('A', 'B')] },
  { id: 'orderOnly', names: ['A', 'B'], facts: [less('A', 'B')] },
  { id: 'threeNeg', names: ['A', 'B', 'C'], facts: [negFact('A'), negFact('B'), negFact('C')] },
  { id: 'threeMixed', names: ['A', 'B', 'C'], facts: [pos('A'), negFact('B'), negFact('C')] },
];

const PREDICT_OPTIONS: ChoiceOption[] = [...SIGN_OPTIONS, { id: 'cannot', labelKey: key('option.sign.cannot') }];

/** What the facts allow for the sum: its sign if they decide it, otherwise `cannot`. Decided by enumeration. */
export function predictOutcome(scenario: PredictScenario): 'positive' | 'negative' | 'zero' | 'cannot' {
  const outcomes = possibleSigns(scenario.names, scenario.facts, (env) => sumValue(scenario.names.map((name) => env[name])));
  if (outcomes.size === 0) throw new Error(`facts of ${scenario.id} contradict each other`);
  return outcomes.size === 1 ? [...outcomes][0] : 'cannot';
}

function predictSign(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const scenario = pickRandom(random, PREDICT_SCENARIOS);
  const answer = predictOutcome(scenario);
  const traps: Trap[] = PREDICT_OPTIONS.filter((option) => option.id !== answer).map((option) => ({
    answer: option.id,
    messageKey: key(answer === 'cannot' ? 'trap.predictOverconfident' : option.id === 'cannot' ? 'trap.predictTooCautious' : 'trap.predictSign'),
  }));
  return make(ctx, 'predictSign', {
    promptKey: key(`prompt.predict.${scenario.id}`),
    expression: scenario.names.join('+'),
    response: { type: 'choice', options: PREDICT_OPTIONS, correctIds: [answer] },
    explanationKey: key(`explain.predict.${scenario.id}`),
    traps,
    answerText: answer,
  });
}

// --- 20. compareReason (without calculating, letters) ------------------------------------------------------------------------------------

interface CompareScenario {
  id: string;
  names: string[];
  facts: Fact[];
  left: string;
  right: string;
  value: (env: Record<string, Rational>) => [Rational, Rational];
}

export const COMPARE_SCENARIOS: CompareScenario[] = [
  { id: 'sameAdd', names: ['A', 'B', 'C'], facts: [less('A', 'B')], left: 'A+C', right: 'B+C', value: (e) => [add(e.A, e.C), add(e.B, e.C)] },
  { id: 'sameFirst', names: ['A', 'B', 'C'], facts: [less('B', 'C')], left: 'A+B', right: 'A+C', value: (e) => [add(e.A, e.B), add(e.A, e.C)] },
  { id: 'addPos', names: ['A', 'B'], facts: [pos('B')], left: 'A+B', right: 'A', value: (e) => [add(e.A, e.B), e.A] },
  { id: 'addNeg', names: ['A', 'B'], facts: [negFact('B')], left: 'A+B', right: 'A', value: (e) => [add(e.A, e.B), e.A] },
  { id: 'addZero', names: ['A', 'B'], facts: [zeroFact('B')], left: 'A+B', right: 'A', value: (e) => [add(e.A, e.B), e.A] },
  { id: 'addUnknown', names: ['A', 'B'], facts: [], left: 'A+B', right: 'A', value: (e) => [add(e.A, e.B), e.A] },
  { id: 'commute', names: ['A', 'B'], facts: [], left: 'A+B', right: 'B+A', value: (e) => [add(e.A, e.B), add(e.B, e.A)] },
  { id: 'doubleNeg', names: ['A'], facts: [negFact('A')], left: 'A+A', right: 'A', value: (e) => [add(e.A, e.A), e.A] },
];

const COMPARE_OPTIONS: ChoiceOption[] = [...COMPARISON_OPTIONS, { id: 'cannot', labelKey: key('option.sign.cannot') }];

export function compareOutcome(scenario: CompareScenario): '<' | '=' | '>' | 'cannot' {
  const outcomes = possibleSigns(scenario.names, scenario.facts, (env) => {
    const [left, right] = scenario.value(env);
    return sub(left, right);
  });
  if (outcomes.size === 0) throw new Error(`facts of ${scenario.id} contradict each other`);
  if (outcomes.size > 1) return 'cannot';
  const [only] = [...outcomes];
  return only === 'positive' ? '>' : only === 'negative' ? '<' : '=';
}

function compareReason(ctx: Ctx): SignedQuestion {
  const scenario = pickRandom(ctx.random, COMPARE_SCENARIOS);
  const answer = compareOutcome(scenario);
  const traps: Trap[] = COMPARE_OPTIONS.filter((option) => option.id !== answer).map((option) => ({
    answer: option.id,
    messageKey: key(answer === 'cannot' ? 'trap.predictOverconfident' : option.id === 'cannot' ? 'trap.predictTooCautious' : 'trap.compareReason'),
  }));
  return make(ctx, 'compareReason', {
    promptKey: key(`prompt.compareReason.${scenario.id}`),
    expression: `${scenario.left} □ ${scenario.right}`,
    response: { type: 'choice', options: COMPARE_OPTIONS, correctIds: [answer] },
    explanationKey: key(`explain.compareReason.${scenario.id}`),
    traps,
    answerText: answer,
  });
}

// --- 21. alwaysSometimes ----------------------------------------------------------------------------------------------------------------

export interface Claim {
  id: string;
  pre: (a: Rational, b: Rational) => boolean;
  holds: (a: Rational, b: Rational) => boolean;
}

export const CLAIMS: Claim[] = [
  { id: 'bothNegNeg', pre: (a, b) => sign(a) < 0 && sign(b) < 0, holds: (a, b) => sign(add(a, b)) < 0 },
  { id: 'posNegPos', pre: (a, b) => sign(a) > 0 && sign(b) < 0, holds: (a, b) => sign(add(a, b)) > 0 },
  { id: 'bothPosLess', pre: (a, b) => sign(a) > 0 && sign(b) > 0, holds: (a, b) => cmp(add(a, b), a) < 0 },
  { id: 'greaterThanFirst', pre: () => true, holds: (a, b) => cmp(add(a, b), a) > 0 },
  { id: 'oppositesZero', pre: (a, b) => eq(a, neg(b)), holds: (a, b) => sign(add(a, b)) === 0 },
  { id: 'commutes', pre: () => true, holds: (a, b) => eq(add(a, b), add(b, a)) },
  { id: 'negFirstLessSecond', pre: (a) => sign(a) < 0, holds: (a, b) => cmp(add(a, b), b) < 0 },
  { id: 'largerMagnitudeSign', pre: (a, b) => cmp(abs(a), abs(b)) > 0, holds: (a, b) => sign(add(a, b)) === sign(a) },
  { id: 'mixedZero', pre: (a, b) => sign(a) > 0 && sign(b) < 0, holds: (a, b) => sign(add(a, b)) === 0 },
  { id: 'bothNegLess', pre: (a, b) => sign(a) < 0 && sign(b) < 0, holds: (a, b) => cmp(add(a, b), a) < 0 },
  { id: 'bothPosNeg', pre: (a, b) => sign(a) > 0 && sign(b) > 0, holds: (a, b) => sign(add(a, b)) < 0 },
  { id: 'oppositePositive', pre: (a, b) => eq(a, neg(b)), holds: (a, b) => sign(add(a, b)) > 0 },
  { id: 'negFirstSumPos', pre: (a) => sign(a) < 0, holds: (a, b) => sign(add(a, b)) > 0 },
  { id: 'sumEqualsFirst', pre: () => true, holds: (a, b) => eq(add(a, b), a) },
  { id: 'mixedSmallerMagnitude', pre: (a, b) => sign(a) * sign(b) < 0, holds: (a, b) => cmp(abs(add(a, b)), add(abs(a), abs(b))) < 0 },
];

export type ClaimVerdict = 'always' | 'sometimes' | 'never';

/** Decided by enumerating every pair of sample values that fits the claim's condition. */
export function claimVerdict(claim: Claim): ClaimVerdict {
  let applicable = 0;
  let holding = 0;
  for (const a of SAMPLE_VALUES) {
    for (const b of SAMPLE_VALUES) {
      if (!claim.pre(a, b)) continue;
      applicable += 1;
      if (claim.holds(a, b)) holding += 1;
    }
  }
  if (applicable === 0) throw new Error(`no case fits ${claim.id}`);
  return holding === applicable ? 'always' : holding === 0 ? 'never' : 'sometimes';
}

const VERDICT_OPTIONS: ChoiceOption[] = [
  { id: 'always', labelKey: key('option.always') },
  { id: 'sometimes', labelKey: key('option.sometimes') },
  { id: 'never', labelKey: key('option.never') },
];

function alwaysSometimes(ctx: Ctx): SignedQuestion {
  const claim = pickRandom(ctx.random, CLAIMS);
  const answer = claimVerdict(claim);
  const traps: Trap[] = VERDICT_OPTIONS.filter((option) => option.id !== answer).map((option) => ({
    answer: option.id,
    messageKey: key(option.id === 'always' ? 'trap.claimAlways' : option.id === 'never' ? 'trap.claimNever' : 'trap.claimSometimes'),
  }));
  return make(ctx, 'alwaysSometimes', {
    promptKey: key(`prompt.claim.${claim.id}`),
    response: { type: 'choice', options: VERDICT_OPTIONS, correctIds: [answer] },
    explanationKey: key(`explain.claim.${claim.id}`),
    traps,
    answerText: answer,
  });
}

// --- 22. openPlaceSum ---------------------------------------------------------------------------------------------------------------------

function openPlaceSum(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const limit = 9;
  const a = flip(random, rat(randomInt(random, 1, 6)));
  const want = pickRandom(random, ['positive', 'negative', 'zero'] as const);
  const big = rat(limit + 1);
  // B must satisfy a + B > 0, < 0 or = 0.
  let accept: Constraint;
  if (want === 'zero') accept = { kind: 'equals', values: [neg(a)] };
  else if (want === 'positive') accept = { kind: 'between', low: neg(a), high: big };
  else accept = { kind: 'between', low: neg(big), high: neg(a) };
  const candidates: Rational[] = [];
  for (let n = -limit; n <= limit; n += 1) {
    const total = add(a, rat(n));
    const fits = want === 'zero' ? sign(total) === 0 : want === 'positive' ? sign(total) > 0 : sign(total) < 0;
    if (fits) candidates.push(rat(n));
  }
  const example = pickRandom(random, candidates);
  const point: LinePoint = { id: 'A', value: a, label: 'A' };
  return make(ctx, 'openPlaceSum', {
    promptKey: key(`prompt.openSum.${want}`),
    promptValues: { a: t(a) },
    expression: `A+B`,
    line: {
      scale: makeScale(-limit, limit, 1),
      labels: { kind: 'all' },
      points: [point],
      reveal: [
        { kind: 'hop', from: a, to: add(a, example), label: signed(example) },
        { kind: 'marker', value: example, label: 'B' },
      ],
    },
    response: { type: 'place', target: example, snap: rat(1), tolerance: ZERO, style: 'auto', accept },
    explanationKey: key(`explain.openSum.${want}`),
    explanationValues: { a: t(a), example: t(example), total: t(add(a, example)), opposite: t(neg(a)) },
    steps: [`${sumText([a, example])} = ${t(add(a, example))}`],
    answerText: t(example),
  });
}

// --- 23. errorDiagnosis ------------------------------------------------------------------------------------------------------------------------

function errorDiagnosis(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const sameSigns = random() < 0.4;
    const m1 = randomInt(random, 2, 12);
    let m2 = randomInt(random, 2, 12);
    if (m1 === m2) m2 += 1;
    const a = rat(sameSigns ? -m1 : random() < 0.5 ? m1 : -m1);
    const b = sameSigns ? rat(-m2) : rat(sign(a) > 0 ? -m2 : m2);
    const total = add(a, b);
    const magnitudes = rat(m1 + m2);
    const gap = rat(Math.abs(m1 - m2));
    const [larger, smaller] = m1 > m2 ? [a, b] : [b, a];
    const kinds: Array<{ id: string; value: Rational }> = sameSigns
      ? [
          { id: 'subtracted', value: neg(gap) },
          { id: 'droppedSign', value: magnitudes },
        ]
      : [
          { id: 'added', value: withSign(sign(larger) > 0, magnitudes) },
          { id: 'smallerSign', value: withSign(sign(smaller) > 0, gap) },
        ];
    const chosen = pickRandom(random, kinds);
    if (eq(chosen.value, total)) continue;
    // sameSigns: `subtracted` keeps the common sign, so -gap is right only when both are negative (they are).
    const options: ChoiceOption[] = [...kinds, { id: 'correctAlready', value: total }].map((kind) => ({ id: kind.id, labelKey: key(`option.error.${kind.id}`) }));
    const traps: Trap[] = options.filter((option) => option.id !== chosen.id).map((option) => ({ answer: option.id, messageKey: key('trap.error') }));
    return make(ctx, 'errorDiagnosis', {
      promptKey: key('prompt.errorDiagnosis'),
      promptValues: { wrong: t(chosen.value) },
      expression: `${sumText([a, b])} = ${t(chosen.value)}`,
      response: { type: 'choice', options: shuffle(options, random), correctIds: [chosen.id] },
      explanationKey: key(`explain.error.${chosen.id}`),
      explanationValues: { answer: t(total), wrong: t(chosen.value) },
      steps: sumSteps(a, b, 'auto'),
      traps,
      answerText: chosen.id,
    });
  }
  throw new Error('errorDiagnosis: no draw');
}

// --- 24. lineMissingMove ----------------------------------------------------------------------------------------------------------------------------

function lineMissingMove(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const halves = ctx.difficulty !== 'basic' && random() < 0.4;
  const style: NumberStyle = halves ? 'decimal' : 'auto';
  const limit = halves ? 5 : 10;
  const unit = halves ? 2 : 1;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const start = rat(randomInt(random, -limit * unit + unit, limit * unit - unit), unit);
    const end = rat(randomInt(random, -limit * unit, limit * unit), unit);
    const move = sub(end, start);
    if (sign(move) === 0) continue;
    const crosses = sign(start) !== 0 && sign(end) !== 0 && sign(start) !== sign(end);
    if (attempt < 40 && !crosses && random() < 0.5) continue;
    const points: LinePoint[] = [
      { id: 'start', value: start, label: t(start, style) },
      { id: 'end', value: end, label: t(end, style) },
    ];
    const traps: Trap[] = [
      { answer: t(neg(move), style), messageKey: key('trap.missingDirection') },
      { answer: t(end, style), messageKey: key('trap.positionNotMove') },
    ];
    return make(ctx, 'lineMissingMove', {
      promptKey: key('prompt.lineMissingMove'),
      expression: `${t(start, style)}+□=${t(end, style)}`,
      line: {
        scale: makeScale(-limit, limit, halves ? rat(1, 2) : 1),
        labels: { kind: 'all' },
        labelStyle: halves ? 'decimal' : 'auto',
        points,
        reveal: [{ kind: 'hop', from: start, to: end, label: signed(move, style) }],
      },
      response: numericResponse(move, style),
      explanationKey: key(sign(move) > 0 ? 'explain.lineMissingMove.right' : 'explain.lineMissingMove.left'),
      explanationValues: { start: t(start, style), end: t(end, style), answer: t(move, style), distance: t(abs(move), style) },
      steps: [`${t(end, style)}-${br(start, style)} = ${t(move, style)}`],
      traps: dedupeTraps(traps, [t(move, style)]),
      answerText: t(move, style),
    });
  }
  throw new Error('lineMissingMove: no draw');
}

// --- registry, sessions, activity ------------------------------------------------------------------------------------------------------------------------

type Maker = (ctx: Ctx) => SignedQuestion;

const MAKERS: Record<string, Maker> = {
  lineMove,
  lineMoveParts,
  lineMissingMove,
  moveDirection,
  roleOfNumbers,
  counterSum,
  zeroPairs,
  ruleChoice,
  signDecider,
  signOfSum,
  directSum,
  directSumRational,
  missingAddend,
  missingSign,
  compareSums,
  multiTerm,
  groupedSum,
  findCancelPair,
  lawChoice,
  lawMissing,
  contextResult,
  contextMatch,
  contextInterpret,
  contextReverse,
  predictSign,
  compareReason,
  alwaysSometimes,
  openPlaceSum,
  errorDiagnosis,
  ...storyBuilders('addition'),
};

export interface BuildAdditionInput {
  family: string;
  difficulty: SignedDifficulty;
  random: Random;
  id: string;
}

/** ONE question of a family (used by sessions, tests and the mixed review unit). */
export function buildAdditionQuestion({ family, difficulty, random, id }: BuildAdditionInput): SignedQuestion {
  const maker = MAKERS[family];
  if (!maker) throw new Error(`unknown addition family: ${family}`);
  return maker({ random, difficulty, id });
}

export interface AdditionInput {
  difficulty: SignedDifficulty;
  count: number;
  seed?: number;
  mode?: 'practice' | 'challenge';
}

export function generateAdditionQuestions({ difficulty, count, seed, mode = 'practice' }: AdditionInput) {
  const resolvedSeed = seed ?? newSeed();
  const pool = ADDITION_FAMILIES[difficulty].filter((family) => mode !== 'challenge' || FLUENCY_FAMILIES.includes(family));
  const order = shuffle(pool, createSeededRandom(resolvedSeed ^ 0x5bd1e995));
  return buildSession(count, resolvedSeed, (index, random) => {
    const family = index < order.length ? order[index] : pickRandom(random, order);
    return buildAdditionQuestion({
      family,
      difficulty,
      random,
      id: `addition-${difficulty}-${index}-${family}-${randomInt(random, 0, 99999)}`,
    });
  });
}

export const additionActivity = defineSignedActivity({
  id: 'signedAddition',
  i18nPrefix: 'signedFoundation.addition',
  rulesVersion: 1,
  fluency: true,
  generate: generateAdditionQuestions,
});
