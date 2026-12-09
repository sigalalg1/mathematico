/**
 * Chapter 8 of Signed Numbers: Subtraction.
 *
 * Core ideas: subtraction finds a (directed) difference; a - b = a + (-b), so
 * subtracting a negative number moves right; the order of the numbers matters.
 *
 * Questions are plain data (see ../question.ts). Every answer is decided with
 * exact rational arithmetic, "can you tell the sign?" questions are decided by
 * enumeration (reasoning.possibleSigns), and nothing is ever evaluated from text.
 */
import { abs, add, cmp, eq, neg, rat, sign, sub, ZERO, type NumberStyle, type Rational } from '../rational';
import {
  chainValue,
  formatAbbreviated,
  formatBinary,
  formatChain,
  formatPartialChain,
  makeChain,
  resultSign,
  sumOf,
  type ChainTerm,
  type Sign,
} from '../expression';
import { possibleSigns, type Fact } from '../reasoning';
import type { ChoiceOption, LineAnnotation, ResponseSpec, SignedDifficulty, SignedQuestion, SignSlot, Trap } from '../question';
import {
  COMPARISON_OPTIONS,
  buildSession,
  comparisonOf,
  defineSignedActivity,
  familyForIndex,
  makeScale,
  newSeed,
  optionsFromLabels,
  pickRandom,
  randomInt,
  randomTenths,
  shuffle,
  textOf,
  type Random,
} from '../generatorKit';
import type { TrainingMode } from '../../types/training';
import { STORY_FAMILIES, storyBuilders, storyFamilyInfo } from './debtStoryQuestions';

const PREFIX = 'signedFoundation.subtraction';
const key = (name: string): string => `${PREFIX}.${name}`;

const t = textOf;
const sg = (value: Rational, style: NumberStyle = 'auto'): string => (sign(value) > 0 ? `+${t(value, style)}` : t(value, style));
/** A number written after an operator: negative ones are bracketed. */
const after = (value: Rational, style: NumberStyle = 'auto'): string => (value.n < 0 ? `(${t(value, style)})` : t(value, style));

// --- family catalogue -------------------------------------------------------------

export const SUBTRACTION_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: [
    'diffDirect',
    'moveDirection',
    'lineHops',
    'diffNegSubtrahend',
    'subToAdd',
    'oppositeStep',
    'counterZeroPairs',
    'minusMeanings',
    'contextChange',
    ...STORY_FAMILIES.subtraction.basic,
  ],
  intermediate: [
    ...STORY_FAMILIES.subtraction.intermediate,
    'diffRational',
    'addToSub',
    'rewriteAsAddition',
    'missingTerm',
    'missingOperation',
    'chainEval',
    'compareDiffs',
    'orderMatters',
    'zeroPairsNeeded',
    'directedVsDistance',
    'contextExpression',
    'lineHops',
    'minusMeanings',
    'contextChange',
  ],
  advanced: [
    'diffRational',
    'missingTerm',
    'missingBracketSign',
    'chainEval',
    'chainGrouping',
    'compareDiffs',
    'invalidRearrange',
    'inferSign',
    'lettersLine',
    'errorDiagnosis',
    'contextInitial',
    'directedVsDistance',
    'orderMatters',
    ...STORY_FAMILIES.subtraction.advanced,
  ],
};

/** The challenge (timed) mode only uses quick, direct numeric differences. */
export const FLUENCY_FAMILIES: string[] = ['diffDirect', 'diffNegSubtrahend'];

export interface FamilyInfo {
  family: string;
  skill: string;
  response: string;
}

export const FAMILIES: FamilyInfo[] = [
  { family: 'diffDirect', skill: 'Direct difference of two numbers, every sign combination, zero and equal operands', response: 'numeric' },
  { family: 'diffNegSubtrahend', skill: 'Subtract a negative number (a - (-b) = a + b)', response: 'numeric' },
  { family: 'diffRational', skill: 'Differences of decimals, fractions and mixed numbers', response: 'numeric' },
  { family: 'moveDirection', skill: 'Which way does the point move when we subtract?', response: 'choice' },
  { family: 'lineHops', skill: 'Subtract by moving on the number line', response: 'place' },
  { family: 'subToAdd', skill: 'Match a subtraction to the equivalent addition', response: 'choice' },
  { family: 'addToSub', skill: 'Match an addition to the equivalent subtraction', response: 'choice' },
  { family: 'oppositeStep', skill: 'Complete a - b = a + ?', response: 'numeric' },
  { family: 'rewriteAsAddition', skill: 'Rewrite a chain as an addition of signed terms', response: 'signs' },
  { family: 'counterZeroPairs', skill: 'Subtract with counters, adding zero pairs', response: 'numeric' },
  { family: 'zeroPairsNeeded', skill: 'How many zero pairs must be added to take counters away?', response: 'numeric' },
  { family: 'minusMeanings', skill: 'Sign of a number, subtraction, or opposite: what does this minus mean?', response: 'choice' },
  { family: 'missingTerm', skill: 'Missing minuend or subtrahend', response: 'numeric' },
  { family: 'missingOperation', skill: 'Missing operation sign', response: 'choice' },
  { family: 'missingBracketSign', skill: 'Missing sign inside the brackets', response: 'choice' },
  { family: 'chainEval', skill: 'Add and subtract several terms', response: 'numeric' },
  { family: 'chainGrouping', skill: 'Group opposite terms after converting to addition', response: 'numeric' },
  { family: 'compareDiffs', skill: 'Compare differences without computing', response: 'choice' },
  { family: 'orderMatters', skill: 'Subtraction is not commutative or associative', response: 'choice' },
  { family: 'invalidRearrange', skill: 'Valid and invalid rearrangements of a chain', response: 'choice' },
  { family: 'inferSign', skill: 'The sign of a - b from facts, with "cannot determine"', response: 'choice' },
  { family: 'lettersLine', skill: 'Letters on a line with known order and unknown values', response: 'choice' },
  { family: 'directedVsDistance', skill: 'Directed difference or non-negative distance', response: 'numeric' },
  { family: 'errorDiagnosis', skill: 'Diagnose a wrong subtraction', response: 'choice' },
  { family: 'contextChange', skill: 'Change between an initial and a final state', response: 'numeric' },
  { family: 'contextExpression', skill: 'Choose the expression for a change', response: 'choice' },
  { family: 'contextInitial', skill: 'Find the initial state from the final state and the change', response: 'numeric' },
  ...storyFamilyInfo('subtraction'),
];

// --- shared helpers ----------------------------------------------------------------

interface Ctx {
  random: Random;
  difficulty: SignedDifficulty;
  id: string;
}

type Body = Omit<SignedQuestion, 'id' | 'unit' | 'family' | 'difficulty'>;

function make(ctx: Ctx, family: string, body: Body): SignedQuestion {
  return { id: ctx.id, unit: 'subtraction', family, difficulty: ctx.difficulty, ...body };
}

const numeric = (answer: Rational, style: NumberStyle): ResponseSpec => ({
  type: 'numeric',
  accept: { kind: 'equals', values: [answer] },
  style,
  example: answer,
});

const flip = (random: Random, value: Rational): Rational => (random() < 0.5 ? neg(value) : value);
const magnitude = (random: Random, limit: number): number => randomInt(random, 1, limit);
const signedInt = (random: Random, limit: number): Rational => rat(random() < 0.5 ? -magnitude(random, limit) : magnitude(random, limit));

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

/** The common wrong ideas about a - b, each with the message that addresses it. */
function diffTraps(a: Rational, b: Rational, style: NumberStyle, wrongDirection = false): Trap[] {
  const answer = sub(a, b);
  const traps: Trap[] = [
    {
      answer: t(add(a, b), style),
      messageKey: key(wrongDirection ? 'trap.wrongDirection' : sign(b) < 0 ? 'trap.negativeSubtrahend' : 'trap.ignoredSubtraction'),
    },
  ];
  if (sign(b) < 0) traps.push({ answer: t(neg(add(abs(a), abs(b))), style), messageKey: key('trap.negativeSubtrahend') });
  traps.push({ answer: t(sub(b, a), style), messageKey: key('trap.swappedOrder') });
  traps.push({ answer: t(sub(abs(a), abs(b)), style), messageKey: key('trap.magnitudesOnly') });
  return dedupeTraps(traps, [t(answer, style)]);
}

/** Steps shown after answering: the subtraction, its addition form, the result. */
function diffSteps(a: Rational, b: Rational, style: NumberStyle): string[] {
  return [
    `${formatBinary(a, '-', b, style)} = ${formatBinary(a, '+', neg(b), style)}`,
    `${formatBinary(a, '+', neg(b), style)} = ${t(sub(a, b), style)}`,
  ];
}

function diffExplanation(a: Rational, b: Rational, style: NumberStyle): Pick<Body, 'explanationKey' | 'explanationValues' | 'steps'> {
  return {
    explanationKey: key('explain.difference'),
    explanationValues: { a: t(a, style), b: t(b, style), opposite: t(neg(b), style), answer: t(sub(a, b), style) },
    steps: diffSteps(a, b, style),
  };
}

// --- numbers ------------------------------------------------------------------------

type PairCombo = 'pp' | 'pn' | 'np' | 'nn' | 'za' | 'zb' | 'eq';
const COMBOS: PairCombo[] = ['pp', 'pn', 'pn', 'np', 'np', 'nn', 'nn', 'za', 'zb', 'eq'];

function integerPair(random: Random, limit: number, combo: PairCombo): [Rational, Rational] {
  const m = () => magnitude(random, limit);
  switch (combo) {
    case 'pp':
      return [rat(m()), rat(m())];
    case 'pn':
      return [rat(m()), rat(-m())];
    case 'np':
      return [rat(-m()), rat(m())];
    case 'nn':
      return [rat(-m()), rat(-m())];
    case 'za':
      return [ZERO, signedInt(random, limit)];
    case 'zb':
      return [signedInt(random, limit), ZERO];
    case 'eq': {
      const value = signedInt(random, limit);
      return [value, value];
    }
  }
}

/** Operands for the quick direct-difference families. Integers; advanced adds tenths. */
function directPair(ctx: Ctx, negativeSubtrahend: boolean): { a: Rational; b: Rational; style: NumberStyle } {
  const { random, difficulty } = ctx;
  const limit = difficulty === 'basic' ? 9 : difficulty === 'intermediate' ? 15 : 20;
  if (difficulty === 'advanced' && random() < 0.4) {
    const a = randomTenths(random, 6);
    const b = negativeSubtrahend ? neg(abs(randomTenths(random, 6))) : randomTenths(random, 6);
    return { a, b, style: 'decimal' };
  }
  if (negativeSubtrahend) {
    const a = random() < 0.15 ? ZERO : signedInt(random, limit);
    return { a, b: rat(-magnitude(random, limit)), style: 'auto' };
  }
  const [a, b] = integerPair(random, limit, pickRandom(random, COMBOS));
  return { a, b, style: 'auto' };
}

type RationalKind = 'decimal' | 'fraction' | 'mixed' | 'hundredths';
const DENOMINATORS = [2, 3, 4, 5, 6, 8, 10];

function fractionValue(random: Random, denominator: number, maxWhole: number): Rational {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const numerator = randomInt(random, 1, maxWhole * denominator);
    if (numerator % denominator !== 0) return flip(random, rat(numerator, denominator));
  }
  return rat(1, denominator);
}

/** A pair of non-integer decimals / fractions / mixed numbers sharing a friendly common denominator. */
function rationalPair(random: Random, difficulty: SignedDifficulty): { a: Rational; b: Rational; style: NumberStyle } {
  const kinds: RationalKind[] =
    difficulty === 'advanced' ? ['decimal', 'fraction', 'mixed', 'hundredths', 'fraction', 'mixed'] : ['decimal', 'fraction', 'mixed'];
  const kind = pickRandom(random, kinds);
  if (kind === 'decimal') return { a: randomTenths(random, 5), b: randomTenths(random, 5), style: 'decimal' };
  if (kind === 'hundredths') {
    const hundredth = (): Rational => {
      let n = randomInt(random, 1, 59);
      if (n % 20 === 0) n += 1;
      return flip(random, rat(n, 20));
    };
    return { a: hundredth(), b: hundredth(), style: 'decimal' };
  }
  const d1 = pickRandom(random, difficulty === 'advanced' ? DENOMINATORS : [2, 3, 4, 5]);
  const multiples = DENOMINATORS.filter((d) => d % d1 === 0);
  const d2 = pickRandom(random, [d1, d1, ...multiples]);
  const maxWhole = kind === 'mixed' ? 3 : 2;
  return { a: fractionValue(random, d1, maxWhole), b: fractionValue(random, d2, maxWhole), style: kind === 'mixed' ? 'mixed' : 'fraction' };
}

// --- 1. diffDirect / diffNegSubtrahend / diffRational --------------------------------

function diffDirect(ctx: Ctx): SignedQuestion {
  const { a, b, style } = directPair(ctx, false);
  const answer = sub(a, b);
  return make(ctx, 'diffDirect', {
    promptKey: key('prompt.diffDirect'),
    expression: formatBinary(a, '-', b, style),
    response: numeric(answer, style),
    ...diffExplanation(a, b, style),
    traps: diffTraps(a, b, style),
    answerText: t(answer, style),
  });
}

function diffNegSubtrahend(ctx: Ctx): SignedQuestion {
  const { a, b, style } = directPair(ctx, true);
  const answer = sub(a, b);
  return make(ctx, 'diffNegSubtrahend', {
    promptKey: key('prompt.diffNeg'),
    expression: formatBinary(a, '-', b, style),
    response: numeric(answer, style),
    ...diffExplanation(a, b, style),
    traps: diffTraps(a, b, style),
    answerText: t(answer, style),
  });
}

function diffRational(ctx: Ctx): SignedQuestion {
  const { a, b, style } = rationalPair(ctx.random, ctx.difficulty);
  const answer = sub(a, b);
  return make(ctx, 'diffRational', {
    promptKey: key('prompt.diffDirect'),
    expression: formatBinary(a, '-', b, style),
    response: numeric(answer, style),
    ...diffExplanation(a, b, style),
    traps: diffTraps(a, b, style),
    answerText: t(answer, style),
  });
}

// --- 2. moveDirection -------------------------------------------------------------------

const DIRECTION_OPTIONS: ChoiceOption[] = [
  { id: 'right', labelKey: key('option.right') },
  { id: 'left', labelKey: key('option.left') },
  { id: 'stay', labelKey: key('option.stay') },
];

function moveDirection(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const a = signedInt(random, 6);
  const b = random() < 0.12 ? ZERO : signedInt(random, 6);
  const correct = sign(b) < 0 ? 'right' : sign(b) > 0 ? 'left' : 'stay';
  const wrongKey = sign(b) === 0 ? 'trap.subtractZero' : 'trap.wrongDirection';
  return make(ctx, 'moveDirection', {
    promptKey: key('prompt.moveDirection'),
    promptValues: { a: t(a), b: after(b) },
    expression: formatBinary(a, '-', b),
    response: { type: 'choice', options: DIRECTION_OPTIONS, correctIds: [correct] },
    explanationKey: key(correct === 'right' ? 'explain.moveRight' : correct === 'left' ? 'explain.moveLeft' : 'explain.moveStay'),
    explanationValues: { a: t(a), b: t(b), opposite: t(neg(b)), answer: t(sub(a, b)) },
    steps: diffSteps(a, b, 'auto'),
    traps: DIRECTION_OPTIONS.filter((option) => option.id !== correct).map((option) => ({ answer: option.id, messageKey: key(wrongKey) })),
    answerText: correct,
  });
}

// --- 3. lineHops ---------------------------------------------------------------------------

function lineHops(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  let a: Rational;
  let b: Rational;
  let limit = rat(8);
  let step = rat(1);
  let style: NumberStyle = 'auto';
  const variant = difficulty === 'basic' ? 'ones' : pickRandom(random, ['twos', 'halves']);
  if (variant === 'ones') {
    a = signedInt(random, 4);
    b = signedInt(random, 4);
  } else if (variant === 'twos') {
    limit = rat(16);
    step = rat(2);
    a = rat(2 * (random() < 0.5 ? -magnitude(random, 4) : magnitude(random, 4)));
    b = rat(2 * (random() < 0.5 ? -magnitude(random, 4) : magnitude(random, 4)));
  } else {
    limit = rat(4);
    step = rat(1, 2);
    style = 'decimal';
    const half = (): Rational => rat(randomInt(random, 1, 4) * (random() < 0.5 ? -1 : 1), 2);
    a = half();
    b = half();
  }
  const answer = sub(a, b);
  const reveal: LineAnnotation[] = [
    { kind: 'hop', from: a, to: answer, label: sg(neg(b), style) },
    { kind: 'marker', value: answer, label: t(answer, style) },
  ];
  return make(ctx, 'lineHops', {
    promptKey: key('prompt.lineHops'),
    promptValues: { a: t(a, style), b: after(b, style) },
    expression: formatBinary(a, '-', b, style),
    line: {
      scale: makeScale(neg(limit), limit, step),
      labels: { kind: 'all' },
      labelStyle: style === 'decimal' ? 'decimal' : 'auto',
      points: [{ id: 'start', value: a, label: t(a, style) }],
      reveal,
    },
    response: { type: 'place', target: answer, snap: step, tolerance: ZERO, style },
    explanationKey: key('explain.difference'),
    explanationValues: { a: t(a, style), b: t(b, style), opposite: t(neg(b), style), answer: t(answer, style) },
    steps: diffSteps(a, b, style),
    traps: dedupeTraps([{ answer: t(add(a, b), style), messageKey: key('trap.wrongDirection') }], [t(answer, style)]),
    answerText: t(answer, style),
  });
}

// --- 4. match a subtraction to an addition, and back -------------------------------------

function nonzeroDistinctPair(random: Random, limit: number): [Rational, Rational] {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const a = signedInt(random, limit);
    const b = signedInt(random, limit);
    if (!eq(a, b) && !eq(a, neg(b))) return [a, b];
  }
  return [rat(5), rat(-3)];
}

function matchEquivalent(ctx: Ctx, family: 'subToAdd' | 'addToSub'): SignedQuestion {
  const { random, difficulty } = ctx;
  let a: Rational;
  let b: Rational;
  let style: NumberStyle = 'auto';
  if (difficulty === 'basic') [a, b] = nonzeroDistinctPair(random, 9);
  else if (random() < 0.5) [a, b] = nonzeroDistinctPair(random, 12);
  else {
    ({ a, b, style } = rationalPair(random, 'intermediate'));
    if (eq(a, b) || eq(a, neg(b))) b = neg(rat(1, 2));
  }
  const toAdd = family === 'subToAdd';
  const given = toAdd ? sub(a, b) : add(a, b);
  const shown = toAdd ? formatBinary(a, '-', b, style) : formatBinary(a, '+', b, style);
  const correctText = toAdd ? formatBinary(a, '+', neg(b), style) : formatBinary(a, '-', neg(b), style);
  const wrongPool: { text: string; value: Rational; trapKey: string }[] = toAdd
    ? [
        { text: formatBinary(a, '+', b, style), value: add(a, b), trapKey: 'trap.keptSubtrahend' },
        { text: formatBinary(neg(a), '+', b, style), value: sub(b, a), trapKey: 'trap.wrongRewrite' },
        { text: formatBinary(neg(a), '+', neg(b), style), value: neg(add(a, b)), trapKey: 'trap.wrongRewrite' },
      ]
    : [
        { text: formatBinary(a, '-', b, style), value: sub(a, b), trapKey: 'trap.keptAddend' },
        { text: formatBinary(neg(a), '-', b, style), value: neg(add(a, b)), trapKey: 'trap.wrongRewrite' },
        { text: formatBinary(neg(a), '-', neg(b), style), value: sub(b, a), trapKey: 'trap.wrongRewrite' },
      ];
  // A distractor must really be a different value; otherwise it would also be a correct answer.
  const wrong = wrongPool.filter((entry) => !eq(entry.value, given));
  const options = optionsFromLabels(shuffle([correctText, ...wrong.map((entry) => entry.text)], random));
  return make(ctx, family, {
    promptKey: key(toAdd ? 'prompt.subToAdd' : 'prompt.addToSub'),
    expression: shown,
    response: { type: 'choice', options, correctIds: [correctText] },
    explanationKey: key(toAdd ? 'explain.subToAdd' : 'explain.addToSub'),
    explanationValues: { b: t(b, style), opposite: t(neg(b), style), a: t(a, style) },
    steps: [`${shown} = ${correctText}`, `= ${t(given, style)}`],
    traps: wrong.map((entry) => ({ answer: entry.text, messageKey: key(entry.trapKey) })),
    answerText: correctText,
  });
}

// --- 5. oppositeStep: a - b = a + ? -------------------------------------------------------------

function oppositeStep(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const [a, b] = nonzeroDistinctPair(random, 9);
  const answer = neg(b);
  return make(ctx, 'oppositeStep', {
    promptKey: key('prompt.oppositeStep'),
    expression: `${formatBinary(a, '-', b)} = ${t(a)}+□`,
    response: numeric(answer, 'auto'),
    ...diffExplanation(a, b, 'auto'),
    traps: [{ answer: t(b), messageKey: key('trap.keptSubtrahend') }],
    answerText: t(answer),
  });
}

// --- 6. rewrite a chain as an addition of signed terms ------------------------------------------

/** A chain of operands with its operations; at least one subtraction of a negative number when asked. */
function drawChain(
  ctx: Ctx,
  count: number,
  decimals: boolean,
  wantNegativeSubtraction: boolean,
): { chain: ChainTerm[]; style: NumberStyle } {
  const { random } = ctx;
  const draw = (): Rational => (decimals ? randomTenths(random, 5) : signedInt(random, 9));
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const operands = Array.from({ length: count }, draw);
    const ops: Sign[] = Array.from({ length: count - 1 }, () => (random() < 0.55 ? '-' : '+'));
    const chain = makeChain(operands, ops);
    const hasSubtraction = chain.some((term) => term.op === '-');
    const hasNegativeSubtraction = chain.some((term) => term.op === '-' && term.operand.n < 0);
    if (!hasSubtraction) continue;
    if (wantNegativeSubtraction && !hasNegativeSubtraction) continue;
    if (abs(chainValue(chain)).n > 25 * abs(chainValue(chain)).d) continue;
    return { chain, style: decimals ? 'decimal' : 'auto' };
  }
  return { chain: makeChain([rat(5), rat(-3), rat(2)].slice(0, count), ['-', '+'].slice(0, count - 1) as Sign[]), style: 'auto' };
}

function rewriteAsAddition(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const { chain, style } = drawChain(ctx, random() < 0.5 ? 2 : 3, false, true);
  const slots: SignSlot[] = chain.map((term) => ({
    shown: `${term.op ?? ''}(${sg(term.operand, style)})`,
    magnitude: abs(term.operand),
  }));
  const expected = chain.map((term) => resultSign(term.op, term.operand));
  const total = chainValue(chain);
  const addition = formatAbbreviated(chain.map((term) => (term.op === '-' ? neg(term.operand) : term.operand)));
  return make(ctx, 'rewriteAsAddition', {
    promptKey: key('prompt.rewriteAsAddition'),
    expression: formatChain(chain, style),
    response: { type: 'signs', slots, expected, style },
    explanationKey: key('explain.rewriteAsAddition'),
    explanationValues: { total: t(total, style) },
    steps: [formatChain(chain, style), `${addition} = ${t(total, style)}`],
    answerText: addition,
  });
}

// --- 7. counters with zero pairs ----------------------------------------------------------------------

const countersOf = (value: Rational): { positive: number; negative: number } => ({
  positive: value.n > 0 ? value.n : 0,
  negative: value.n < 0 ? -value.n : 0,
});

function counterZeroPairs(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const a = signedInt(random, 4);
  const b = signedInt(random, 4);
  const answer = sub(a, b);
  return make(ctx, 'counterZeroPairs', {
    promptKey: key('prompt.counters'),
    promptValues: { a: t(a), b: after(b) },
    expression: formatBinary(a, '-', b),
    counters: countersOf(a),
    response: numeric(answer, 'auto'),
    explanationKey: key('explain.counters'),
    explanationValues: { a: t(a), b: t(b), answer: t(answer) },
    steps: diffSteps(a, b, 'auto'),
    traps: diffTraps(a, b, 'auto'),
    answerText: t(answer),
  });
}

function zeroPairsNeeded(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const a = signedInt(random, 5);
  const b = signedInt(random, 5);
  const have = countersOf(a);
  const needPositive = b.n > 0;
  const needed = Math.abs(b.n);
  const answer = rat(Math.max(0, needed - (needPositive ? have.positive : have.negative)));
  return make(ctx, 'zeroPairsNeeded', {
    promptKey: key(needPositive ? 'prompt.zeroPairsPositive' : 'prompt.zeroPairsNegative'),
    promptValues: { a: t(a), n: needed },
    expression: formatBinary(a, '-', b),
    counters: have,
    response: numeric(answer, 'auto'),
    explanationKey: key('explain.zeroPairs'),
    explanationValues: { n: needed, answer: t(answer) },
    traps: dedupeTraps([{ answer: String(needed), messageKey: key('trap.allNeeded') }], [t(answer)]),
    answerText: t(answer),
  });
}

// --- 8. what does this minus mean? -----------------------------------------------------------------------

type Meaning = 'sign' | 'subtract' | 'opposite';
const MEANING_OPTIONS: ChoiceOption[] = (['sign', 'subtract', 'opposite'] as const).map((id) => ({ id, labelKey: key(`option.meaning.${id}`) }));
const ORDINALS = ['only', 'first', 'second', 'third'] as const;

function minusMeanings(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const n = magnitude(random, 9);
  let m = magnitude(random, 9);
  if (m === n) m = (m % 9) + 1;
  const shapes: { text: string; roles: Meaning[] }[] = [
    { text: `-${n}-${m}`, roles: ['sign', 'subtract'] },
    { text: `${n}-(-${m})`, roles: ['subtract', 'sign'] },
    { text: `-${n}-(-${m})`, roles: ['sign', 'subtract', 'sign'] },
    { text: `${n}-${m}`, roles: ['subtract'] },
  ];
  if (difficulty !== 'basic') {
    shapes.push({ text: `-(-${m})`, roles: ['opposite', 'sign'] }, { text: `-(+${m})`, roles: ['opposite'] }, { text: `${n}-(+${m})`, roles: ['subtract'] });
  }
  const shape = pickRandom(random, shapes);
  const at = randomInt(random, 0, shape.roles.length - 1);
  const role = shape.roles[at];
  const ordinal = shape.roles.length === 1 ? 'only' : ORDINALS[at + 1];
  return make(ctx, 'minusMeanings', {
    promptKey: key(`prompt.minusMeaning.${ordinal}`),
    expression: shape.text,
    response: { type: 'choice', options: MEANING_OPTIONS, correctIds: [role] },
    explanationKey: key(`explain.meaning.${role}`),
    explanationValues: { expression: shape.text },
    traps: MEANING_OPTIONS.filter((option) => option.id !== role).map((option) => ({ answer: option.id, messageKey: key('trap.minusConfusion') })),
    answerText: role,
  });
}

// --- 9. missing terms ---------------------------------------------------------------------------------------

function missingTerm(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  let a: Rational;
  let b: Rational;
  let style: NumberStyle = 'auto';
  if (difficulty === 'advanced' && random() < 0.6) ({ a, b, style } = rationalPair(random, difficulty));
  else {
    a = signedInt(random, 9);
    b = signedInt(random, 9);
  }
  const result = sub(a, b);
  const missingMinuend = random() < 0.5;
  if (missingMinuend) {
    // □ - b = result
    return make(ctx, 'missingTerm', {
      promptKey: key('prompt.missingTerm'),
      expression: `□-${after(b, style)} = ${t(result, style)}`,
      response: numeric(a, style),
      explanationKey: key('explain.missingMinuend'),
      explanationValues: { result: t(result, style), b: t(b, style), answer: t(a, style) },
      steps: [`□ = ${t(result, style)}+${after(b, style)}`, `□ = ${t(a, style)}`],
      traps: dedupeTraps([{ answer: t(sub(result, b), style), messageKey: key('trap.inverseWrong') }], [t(a, style)]),
      answerText: t(a, style),
    });
  }
  // a - □ = result
  return make(ctx, 'missingTerm', {
    promptKey: key('prompt.missingTerm'),
    expression: `${t(a, style)}-□ = ${t(result, style)}`,
    response: numeric(b, style),
    explanationKey: key('explain.missingSubtrahend'),
    explanationValues: { a: t(a, style), result: t(result, style), answer: t(b, style) },
    steps: [`□ = ${t(a, style)}-${after(result, style)}`, `□ = ${t(b, style)}`],
    traps: dedupeTraps(
      [
        { answer: t(add(a, result), style), messageKey: key('trap.inverseWrongSub') },
        { answer: t(sub(result, a), style), messageKey: key('trap.inverseWrongSub') },
      ],
      [t(b, style)],
    ),
    answerText: t(b, style),
  });
}

const SIGN_OPTIONS: ChoiceOption[] = [
  { id: '+', label: '+' },
  { id: '-', label: '-' },
];

function missingOperation(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const a = signedInt(random, 9);
  const b = signedInt(random, 9);
  const op: Sign = random() < 0.6 ? '-' : '+';
  const result = op === '-' ? sub(a, b) : add(a, b);
  const other = op === '-' ? add(a, b) : sub(a, b);
  return make(ctx, 'missingOperation', {
    promptKey: key('prompt.missingOperation'),
    expression: `${t(a)} □ ${after(b)} = ${t(result)}`,
    response: { type: 'choice', options: SIGN_OPTIONS, correctIds: [op] },
    explanationKey: key('explain.missingOperation'),
    explanationValues: { a: t(a), b: after(b), op, result: t(result), other: t(other) },
    traps: [{ answer: op === '-' ? '+' : '-', messageKey: key('trap.wrongOperation') }],
    answerText: op,
  });
}

function missingBracketSign(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  let a: Rational;
  let m: Rational;
  let style: NumberStyle = 'auto';
  if (random() < 0.4) {
    const pair = rationalPair(random, difficulty);
    a = pair.a;
    m = abs(pair.b);
    style = pair.style;
  } else {
    a = signedInt(random, 9);
    m = rat(magnitude(random, 9));
  }
  const inside: Sign = random() < 0.5 ? '-' : '+';
  const operand = inside === '-' ? neg(m) : m;
  const result = sub(a, operand);
  const wrongResult = sub(a, neg(operand));
  return make(ctx, 'missingBracketSign', {
    promptKey: key('prompt.missingBracketSign'),
    expression: `${t(a, style)}-(□${t(m, style)}) = ${t(result, style)}`,
    response: { type: 'choice', options: SIGN_OPTIONS, correctIds: [inside] },
    explanationKey: key('explain.missingBracketSign'),
    explanationValues: { a: t(a, style), result: t(result, style), inside, m: t(m, style), wrong: t(wrongResult, style) },
    steps: [`${t(a, style)}-(${inside}${t(m, style)}) = ${t(a, style)}+(${inside === '-' ? '+' : '-'}${t(m, style)}) = ${t(result, style)}`],
    traps: [{ answer: inside === '-' ? '+' : '-', messageKey: key('trap.wrongOperation') }],
    answerText: inside,
  });
}

// --- 10. chains --------------------------------------------------------------------------------------------------

function chainText(random: Random, chain: ChainTerm[], style: NumberStyle): string {
  const bracketed = chain.map((term, index) => index > 0 && (term.operand.n < 0 || random() < 0.4));
  return formatPartialChain(chain, bracketed, style);
}

function chainTraps(chain: ChainTerm[], style: NumberStyle): Trap[] {
  const total = chainValue(chain);
  const traps: Trap[] = [{ answer: t(sumOf(chain.map((term) => term.operand)), style), messageKey: key('trap.minusIgnored') }];
  chain.forEach((term, index) => {
    if (index === 0) return;
    traps.push({ answer: t(sub(total, term.op === '-' ? neg(term.operand) : term.operand), style), messageKey: key('trap.omittedTerm') });
    if (term.op === '-') {
      const flipped = chain.map((entry, at) => (at === index ? { ...entry, op: '+' as Sign } : entry));
      traps.push({ answer: t(chainValue(flipped), style), messageKey: key('trap.minusIgnored') });
    }
  });
  return dedupeTraps(traps, [t(total, style)]);
}

function chainEval(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const count = difficulty === 'advanced' ? randomInt(random, 4, 5) : 3;
  const decimals = difficulty === 'advanced' && random() < 0.4;
  const { chain, style } = drawChain(ctx, count, decimals, true);
  const total = chainValue(chain);
  const asAddition = formatAbbreviated(chain.map((term) => (term.op === '-' ? neg(term.operand) : term.operand)), style);
  const text = chainText(random, chain, style);
  return make(ctx, 'chainEval', {
    promptKey: key('prompt.chainEval'),
    expression: text,
    response: numeric(total, style),
    explanationKey: key('explain.chain'),
    explanationValues: { total: t(total, style) },
    steps: [text, `${asAddition} = ${t(total, style)}`],
    traps: chainTraps(chain, style),
    answerText: t(total, style),
  });
}

function chainGrouping(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const count = randomInt(random, 4, 5);
  const x = rat(magnitude(random, 9));
  const first = randomInt(random, 0, count - 1);
  let second = randomInt(random, 0, count - 1);
  if (second === first) second = (second + 1) % count;
  const values: Rational[] = Array.from({ length: count }, () => signedInt(random, 9));
  values[first] = random() < 0.5 ? x : neg(x);
  values[second] = neg(values[first]);
  const ops: Sign[] = values.slice(1).map(() => (random() < 0.5 ? '-' : '+'));
  const operands = values.map((value, index) => (index > 0 && ops[index - 1] === '-' ? neg(value) : value));
  const chain = makeChain(operands, ops);
  const total = chainValue(chain);
  const text = chainText(random, chain, 'auto');
  const rest = sumOf(values.filter((_, index) => index !== first && index !== second));
  return make(ctx, 'chainGrouping', {
    promptKey: key('prompt.chainGrouping'),
    expression: text,
    response: numeric(total, 'auto'),
    explanationKey: key('explain.chainGrouping'),
    explanationValues: { x: t(x), total: t(total) },
    steps: [formatAbbreviated(values), `${formatBinary(values[first], '+', values[second])} = 0`, `0 + ${after(rest)} = ${t(total)}`],
    traps: chainTraps(chain, 'auto'),
    answerText: t(total),
  });
}

// --- 11. compare differences without computing -----------------------------------------------------------------------------

function distinctInts(random: Random, count: number, limit: number): number[] {
  const out: number[] = [];
  while (out.length < count) {
    const value = randomInt(random, -limit, limit);
    if (!out.includes(value)) out.push(value);
  }
  return out;
}

function compareDiffs(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const variants = difficulty === 'advanced' ? ['cross', 'shift', 'cross', 'minuend'] : ['minuend', 'subtrahend'];
  const variant = pickRandom(random, variants);
  let left: [Rational, Rational];
  let right: [Rational, Rational];
  let explain = 'explain.compareMinuend';
  if (variant === 'minuend') {
    const [a, b, c] = distinctInts(random, 3, 9).map((v) => rat(v));
    left = [a, b];
    right = [a, c];
  } else if (variant === 'subtrahend') {
    const [a, b, c] = distinctInts(random, 3, 9).map((v) => rat(v));
    left = [a, c];
    right = [b, c];
    explain = 'explain.compareSubtrahend';
  } else if (variant === 'shift') {
    const [a, b] = distinctInts(random, 2, 6).map((v) => rat(v));
    const k = signedInt(random, 6);
    left = [a, b];
    right = [add(a, k), add(b, k)];
    explain = 'explain.compareShift';
  } else {
    // a < c and b > d: the first difference is smaller, whatever the exact numbers are.
    let nums = distinctInts(random, 4, 9);
    for (let attempt = 0; attempt < 200 && !(nums[0] < nums[1] && nums[2] > nums[3]); attempt += 1) nums = distinctInts(random, 4, 9);
    if (!(nums[0] < nums[1] && nums[2] > nums[3])) nums = [1, 4, 6, 2];
    const [a, c, b, d] = nums;
    left = [rat(a), rat(b)];
    right = [rat(c), rat(d)];
    explain = 'explain.compareCross';
  }
  const leftValue = sub(left[0], left[1]);
  const rightValue = sub(right[0], right[1]);
  const relation = comparisonOf(leftValue, rightValue);
  const expression = `${formatBinary(left[0], '-', left[1])} □ ${formatBinary(right[0], '-', right[1])}`;
  return make(ctx, 'compareDiffs', {
    promptKey: key('prompt.compareDiffs'),
    expression,
    response: { type: 'choice', options: COMPARISON_OPTIONS, correctIds: [relation] },
    explanationKey: key(explain),
    explanationValues: { left: t(leftValue), right: t(rightValue) },
    steps: [`${formatBinary(left[0], '-', left[1])} = ${t(leftValue)}`, `${formatBinary(right[0], '-', right[1])} = ${t(rightValue)}`],
    traps: COMPARISON_OPTIONS.filter((option) => option.id !== relation).map((option) => ({ answer: option.id, messageKey: key('trap.compareGuess') })),
    answerText: relation,
  });
}

// --- 12. order matters ------------------------------------------------------------------------------------------------------------

function orderMatters(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const variant = pickRandom(random, ['swap', 'swap', 'group', 'afterRewrite']);
  const a = signedInt(random, 9);
  let b = signedInt(random, 9);
  if (variant === 'swap' && random() < 0.15) b = a;
  let expression: string;
  let leftValue: Rational;
  let rightValue: Rational;
  let explain: string;
  let steps: string[];
  if (variant === 'swap') {
    expression = `${formatBinary(a, '-', b)} □ ${formatBinary(b, '-', a)}`;
    leftValue = sub(a, b);
    rightValue = sub(b, a);
    explain = 'explain.orderSwap';
    steps = [`${formatBinary(a, '-', b)} = ${t(leftValue)}`, `${formatBinary(b, '-', a)} = ${t(rightValue)}`];
  } else if (variant === 'group') {
    let c = random() < 0.12 ? ZERO : signedInt(random, 9);
    if (sign(c) === 0 && random() < 0.5) c = signedInt(random, 9);
    expression = `(${formatBinary(a, '-', b)})-${after(c)} □ ${t(a)}-(${formatBinary(b, '-', c)})`;
    leftValue = sub(sub(a, b), c);
    rightValue = sub(a, sub(b, c));
    explain = 'explain.orderGroup';
    steps = [`(${formatBinary(a, '-', b)})-${after(c)} = ${t(leftValue)}`, `${t(a)}-(${formatBinary(b, '-', c)}) = ${t(rightValue)}`];
  } else {
    expression = `${formatBinary(a, '-', b)} □ ${formatBinary(neg(b), '+', a)}`;
    leftValue = sub(a, b);
    rightValue = add(neg(b), a);
    explain = 'explain.orderRewrite';
    steps = [`${formatBinary(a, '-', b)} = ${formatBinary(a, '+', neg(b))}`, `${formatBinary(a, '+', neg(b))} = ${formatBinary(neg(b), '+', a)}`];
  }
  const relation = comparisonOf(leftValue, rightValue);
  return make(ctx, 'orderMatters', {
    promptKey: key(`prompt.order.${variant}`),
    expression,
    response: { type: 'choice', options: COMPARISON_OPTIONS, correctIds: [relation] },
    explanationKey: key(explain),
    explanationValues: { left: t(leftValue), right: t(rightValue) },
    steps,
    traps: COMPARISON_OPTIONS.filter((option) => option.id !== relation).map((option) => ({
      answer: option.id,
      messageKey: key(option.id === '=' ? 'trap.assumedCommutative' : 'trap.compareGuess'),
    })),
    answerText: relation,
  });
}

// --- 13. valid and invalid rearrangements -----------------------------------------------------------------------------------------

function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items];
  return items.flatMap((item, index) => permutations([...items.slice(0, index), ...items.slice(index + 1)]).map((rest) => [item, ...rest]));
}

function invalidRearrange(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const magnitudes = distinctInts(random, 3, 9).map((v) => Math.abs(v) || 7);
    if (new Set(magnitudes).size < 3) continue;
    const values = magnitudes.map((m) => rat(random() < 0.5 ? -m : m));
    const original = formatAbbreviated(values);
    const total = sumOf(values);
    const valid = permutations(values)
      .map((perm) => formatAbbreviated(perm))
      .filter((text) => text !== original);
    // Invalid: the numbers move but each sign stays in its place, so the signs no longer travel with their numbers.
    const invalid = permutations(magnitudes)
      .map((perm) => perm.map((m, index) => (values[index].n < 0 ? rat(-m) : rat(m))))
      .filter((perm) => !eq(sumOf(perm), total))
      .map((perm) => formatAbbreviated(perm))
      .filter((text) => text !== original);
    const validUnique = [...new Set(valid)];
    const invalidUnique = [...new Set(invalid)].filter((text) => !validUnique.includes(text));
    const findInvalid = random() < 0.5;
    if (findInvalid ? validUnique.length < 3 || invalidUnique.length < 1 : validUnique.length < 1 || invalidUnique.length < 3) continue;
    const goodOnes = shuffle(validUnique, random);
    const badOnes = shuffle(invalidUnique, random);
    const correct = findInvalid ? badOnes[0] : goodOnes[0];
    const others = findInvalid ? goodOnes.slice(0, 3) : badOnes.slice(0, 3);
    return make(ctx, 'invalidRearrange', {
      promptKey: key(findInvalid ? 'prompt.rearrangeInvalid' : 'prompt.rearrangeValid'),
      expression: original,
      response: { type: 'choice', options: optionsFromLabels(shuffle([correct, ...others], random)), correctIds: [correct] },
      explanationKey: key('explain.rearrange'),
      explanationValues: { total: t(total) },
      steps: [`${original} = ${t(total)}`, `${correct} = ${t(sumOf(parseTerms(correct)))}`],
      traps: others.map((text) => ({ answer: text, messageKey: key(findInvalid ? 'trap.validNotInvalid' : 'trap.signsLeftBehind') })),
      answerText: correct,
    });
  }
  throw new Error('could not build a rearrangement question');
}

/** The signed terms of a text produced by formatAbbreviated (generator-made text only). */
function parseTerms(text: string): Rational[] {
  return (text.match(/[+-]?\d+/g) ?? []).map((piece) => rat(Number(piece)));
}

// --- 14. what can we tell about the sign of a - b? -------------------------------------------------------------------------------------

interface FactDef {
  text: string;
  fact: Fact;
}

const FACT_POOL: FactDef[] = [
  { text: 'a < b', fact: { kind: 'less', left: 'a', right: 'b' } },
  { text: 'a > b', fact: { kind: 'less', left: 'b', right: 'a' } },
  { text: 'a > 0', fact: { kind: 'sign', of: 'a', is: 'positive' } },
  { text: 'a < 0', fact: { kind: 'sign', of: 'a', is: 'negative' } },
  { text: 'b > 0', fact: { kind: 'sign', of: 'b', is: 'positive' } },
  { text: 'b < 0', fact: { kind: 'sign', of: 'b', is: 'negative' } },
  { text: '|a| < |b|', fact: { kind: 'absLess', left: 'a', right: 'b' } },
  { text: '|b| < |a|', fact: { kind: 'absLess', left: 'b', right: 'a' } },
];

const SIGN_EXPRESSIONS: { text: string; value: (env: Record<string, Rational>) => Rational }[] = [
  { text: 'a-b', value: (env) => sub(env.a, env.b) },
  { text: 'b-a', value: (env) => sub(env.b, env.a) },
  { text: 'a-(-b)', value: (env) => add(env.a, env.b) },
];

const SIGN_ANSWERS: ChoiceOption[] = ['positive', 'negative', 'zero', 'unknown'].map((id) => ({ id, labelKey: key(`option.sign.${id}`) }));

/** What the facts allow `a-b` (and friends) to be, decided by enumeration. */
export function signVerdict(facts: Fact[], expression: (env: Record<string, Rational>) => Rational): string {
  const outcomes = possibleSigns(['a', 'b'], facts, expression);
  if (outcomes.size === 0) throw new Error('contradictory facts');
  return outcomes.size === 1 ? [...outcomes][0] : 'unknown';
}

function inferSign(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const wantDetermined = random() < 0.5;
  let chosen: { defs: FactDef[]; expression: (typeof SIGN_EXPRESSIONS)[number]; verdict: string } | null = null;
  for (let attempt = 0; attempt < 80 && !chosen; attempt += 1) {
    const defs = shuffle(FACT_POOL, random).slice(0, randomInt(random, 1, 3));
    const expression = pickRandom(random, SIGN_EXPRESSIONS);
    const outcomes = possibleSigns(
      ['a', 'b'],
      defs.map((def) => def.fact),
      expression.value,
    );
    if (outcomes.size === 0) continue;
    if ((outcomes.size === 1) !== wantDetermined) continue;
    chosen = { defs, expression, verdict: outcomes.size === 1 ? [...outcomes][0] : 'unknown' };
  }
  chosen ??= { defs: [FACT_POOL[0]], expression: SIGN_EXPRESSIONS[0], verdict: 'negative' };
  const facts = chosen.defs.map((def) => def.text).join(', ');
  return make(ctx, 'inferSign', {
    promptKey: key('prompt.inferSign'),
    promptValues: { facts, expr: chosen.expression.text },
    response: { type: 'choice', options: SIGN_ANSWERS, correctIds: [chosen.verdict] },
    explanationKey: key(`explain.inferSign.${chosen.verdict}`),
    explanationValues: { facts, expr: chosen.expression.text },
    traps: SIGN_ANSWERS.filter((option) => option.id !== chosen!.verdict).map((option) => ({
      answer: option.id,
      messageKey: key(option.id === 'unknown' ? 'trap.guessedSign' : chosen!.verdict === 'unknown' ? 'trap.needMoreInfo' : 'trap.wrongSign'),
    })),
    answerText: chosen.verdict,
  });
}

// --- 15. letters on a line ------------------------------------------------------------------------------------------------------------------

function lettersLine(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const positions = shuffle([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5], random).slice(0, 3);
  const letters = ['A', 'B', 'C'];
  const at = new Map(letters.map((letter, index) => [letter, positions[index]]));
  const wantNegative = random() < 0.5;
  const pairs: [string, string][] = [];
  for (const x of letters) for (const y of letters) if (x !== y) pairs.push([x, y]);
  // X - Y is negative exactly when X is left of Y: only the order matters, not the distances.
  const isNegative = ([x, y]: [string, string]): boolean => at.get(x)! < at.get(y)!;
  const matching = shuffle(pairs.filter((pair) => isNegative(pair) === wantNegative), random);
  const others = shuffle(pairs.filter((pair) => isNegative(pair) !== wantNegative), random);
  const correct = matching[0];
  const labelOf = ([x, y]: [string, string]): string => `${x}-${y}`;
  const options = optionsFromLabels(shuffle([labelOf(correct), ...others.map(labelOf)], random));
  return make(ctx, 'lettersLine', {
    promptKey: key(wantNegative ? 'prompt.lettersNegative' : 'prompt.lettersPositive'),
    line: {
      scale: makeScale(-6, 6, 1),
      labels: { kind: 'some', indices: [] },
      forceZeroLabel: false,
      showTicks: false,
      points: [
        { id: 'zero', value: ZERO, label: '0' },
        ...letters.map((letter) => ({ id: letter, value: rat(at.get(letter)!), label: letter })),
      ],
    },
    response: { type: 'choice', options, correctIds: [labelOf(correct)] },
    explanationKey: key('explain.lettersLine'),
    explanationValues: { answer: labelOf(correct) },
    traps: others.map((pair) => ({ answer: labelOf(pair), messageKey: key('trap.lettersOrder') })),
    answerText: labelOf(correct),
  });
}

// --- 16. directed difference or distance ---------------------------------------------------------------------------------------------------------

function directedVsDistance(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  let a: Rational;
  let b: Rational;
  let style: NumberStyle = 'auto';
  let limit = rat(7);
  let step = rat(1);
  if (difficulty === 'advanced' && random() < 0.5) {
    limit = rat(4);
    step = rat(1, 2);
    style = 'decimal';
    const half = (): Rational => rat(randomInt(random, 1, 7) * (random() < 0.5 ? -1 : 1), 2);
    a = half();
    b = half();
  } else {
    a = signedInt(random, 6);
    b = signedInt(random, 6);
  }
  if (eq(a, b)) b = add(b, step);
  const directedVariant = random() < 0.5;
  const directed = sub(a, b);
  const distance = abs(directed);
  const answer = directedVariant ? directed : distance;
  const traps: Trap[] = directedVariant
    ? [
        { answer: t(distance, style), messageKey: key('trap.distanceNotDirected') },
        { answer: t(sub(b, a), style), messageKey: key('trap.swappedOrder') },
      ]
    : [
        { answer: t(directed, style), messageKey: key('trap.directedNotDistance') },
        { answer: t(sub(abs(a), abs(b)), style), messageKey: key('trap.magnitudesOnly') },
        { answer: t(abs(sub(abs(a), abs(b))), style), messageKey: key('trap.magnitudesOnly') },
      ];
  return make(ctx, 'directedVsDistance', {
    promptKey: key(directedVariant ? 'prompt.directed' : 'prompt.distance'),
    promptValues: { a: t(a, style), b: t(b, style) },
    line: {
      scale: makeScale(neg(limit), limit, step),
      labels: { kind: 'all' },
      labelStyle: style === 'decimal' ? 'decimal' : 'auto',
      points: [
        { id: 'A', value: a, label: 'A' },
        { id: 'B', value: b, label: 'B' },
      ],
      reveal: [{ kind: 'span', from: cmp(a, b) <= 0 ? a : b, to: cmp(a, b) <= 0 ? b : a, label: t(distance, style) }],
    },
    response: numeric(answer, style),
    explanationKey: key(directedVariant ? 'explain.directed' : 'explain.distance'),
    explanationValues: { a: t(a, style), b: t(b, style), directed: t(directed, style), distance: t(distance, style) },
    steps: [`${formatBinary(a, '-', b, style)} = ${t(directed, style)}`, `|${t(directed, style)}| = ${t(distance, style)}`],
    traps: dedupeTraps(traps, [t(answer, style)]),
    answerText: t(answer, style),
  });
}

// --- 17. diagnose a wrong subtraction ------------------------------------------------------------------------------------------------------------------

interface Mistake {
  id: string;
  value: (a: Rational, b: Rational) => Rational;
}

const MISTAKES: Mistake[] = [
  { id: 'added', value: (a, b) => add(a, b) },
  { id: 'swapped', value: (a, b) => sub(b, a) },
  { id: 'sizes', value: (a, b) => sub(abs(a), abs(b)) },
  { id: 'sizesAdded', value: (a, b) => neg(add(abs(a), abs(b))) },
];

const MISTAKE_OPTIONS: ChoiceOption[] = MISTAKES.map((mistake) => ({ id: mistake.id, labelKey: key(`option.mistake.${mistake.id}`) }));

function errorDiagnosis(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  // A mistake can be keyed only if it is the one and only mistake that produces the shown (wrong) value.
  const unique = (x: Rational, y: Rational, mistake: Mistake): boolean => {
    const shown = mistake.value(x, y);
    return !eq(shown, sub(x, y)) && MISTAKES.filter((other) => eq(other.value(x, y), shown)).length === 1;
  };
  let a = signedInt(random, 9);
  let b = signedInt(random, 9);
  let mistake = pickRandom(random, MISTAKES);
  for (let attempt = 0; attempt < 200 && !unique(a, b, mistake); attempt += 1) {
    a = signedInt(random, 9);
    b = signedInt(random, 9);
    mistake = pickRandom(random, MISTAKES);
  }
  if (!unique(a, b, mistake)) {
    a = rat(4);
    b = rat(-7);
    mistake = MISTAKES[0];
  }
  const shown = mistake.value(a, b);
  const correct = sub(a, b);
  return make(ctx, 'errorDiagnosis', {
    promptKey: key('prompt.errorDiagnosis'),
    expression: `${formatBinary(a, '-', b)} = ${t(shown)}`,
    response: { type: 'choice', options: MISTAKE_OPTIONS, correctIds: [mistake.id] },
    explanationKey: key('explain.errorDiagnosis'),
    explanationValues: { correct: t(correct), shown: t(shown) },
    steps: diffSteps(a, b, 'auto'),
    traps: MISTAKE_OPTIONS.filter((option) => option.id !== mistake.id).map((option) => ({ answer: option.id, messageKey: key('trap.diagnosisGuess') })),
    answerText: mistake.id,
  });
}

// --- 18. contexts: change between two states -------------------------------------------------------------------------------------------------------------------

type Scenario = 'temp' | 'balance' | 'elevation';
const SCENARIOS: Scenario[] = ['temp', 'balance', 'elevation'];

function drawState(ctx: Ctx, scenario: Scenario, decimal: boolean): Rational {
  const { random } = ctx;
  if (scenario === 'balance') return rat(10 * (random() < 0.5 ? -magnitude(random, 6) : magnitude(random, 6)));
  if (decimal) return randomTenths(random, 4);
  return signedInt(random, scenario === 'temp' ? 9 : 12);
}

/** Two different, non-zero states that are not opposites (so no wrong expression accidentally gives the right value). */
function drawStates(ctx: Ctx, scenario: Scenario, decimal: boolean): { initial: Rational; final: Rational } {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const initial = drawState(ctx, scenario, decimal);
    const final = drawState(ctx, scenario, decimal);
    if (sign(initial) !== 0 && sign(final) !== 0 && !eq(initial, final) && !eq(initial, neg(final))) return { initial, final };
  }
  return scenario === 'balance' ? { initial: rat(30), final: rat(-20) } : { initial: rat(3), final: rat(-5) };
}

function contextChange(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const scenario = pickRandom(random, SCENARIOS);
  const decimal = difficulty !== 'basic' && scenario === 'temp' && random() < 0.5;
  const style: NumberStyle = decimal ? 'decimal' : 'auto';
  const states = drawStates(ctx, scenario, decimal);
  const initial = { value: states.initial };
  const final = { value: states.final };
  const change = sub(final.value, initial.value);
  const expression = formatBinary(final.value, '-', initial.value, style);
  return make(ctx, 'contextChange', {
    promptKey: key(`prompt.contextChange.${scenario}`),
    promptValues: { initial: t(initial.value, style), final: t(final.value, style) },
    response: numeric(change, style),
    explanationKey: key(sign(change) > 0 ? 'explain.changeUp' : 'explain.changeDown'),
    explanationValues: { initial: t(initial.value, style), final: t(final.value, style), change: t(change, style), size: t(abs(change), style) },
    steps: [`${expression} = ${formatBinary(final.value, '+', neg(initial.value), style)}`, `= ${t(change, style)}`],
    traps: dedupeTraps(
      [
        { answer: t(neg(change), style), messageKey: key('trap.changeBackwards') },
        { answer: t(add(final.value, initial.value), style), messageKey: key('trap.changeAdded') },
      ],
      [t(change, style)],
    ),
    answerText: t(change, style),
  });
}

function contextExpression(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const scenario = pickRandom(random, SCENARIOS);
  const { initial, final } = drawStates(ctx, scenario, false);
  const correct = formatBinary(final, '-', initial);
  const reversed = formatBinary(initial, '-', final);
  const summed = formatBinary(final, '+', initial);
  const negated = formatBinary(neg(initial), '-', final);
  const wrong = [
    { text: reversed, trapKey: 'trap.changeBackwards' },
    { text: summed, trapKey: 'trap.changeAdded' },
    { text: negated, trapKey: 'trap.changeAdded' },
  ];
  const options = optionsFromLabels(shuffle([correct, ...wrong.map((entry) => entry.text)], random));
  return make(ctx, 'contextExpression', {
    promptKey: key(`prompt.contextExpression.${scenario}`),
    promptValues: { initial: t(initial), final: t(final) },
    response: { type: 'choice', options, correctIds: [correct] },
    explanationKey: key('explain.contextExpression'),
    explanationValues: { initial: t(initial), final: t(final), change: t(sub(final, initial)) },
    steps: [`${correct} = ${formatBinary(final, '+', neg(initial))}`, `= ${t(sub(final, initial))}`],
    traps: wrong.map((entry) => ({ answer: entry.text, messageKey: key(entry.trapKey) })),
    answerText: correct,
  });
}

function contextInitial(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const scenario = pickRandom(random, SCENARIOS);
  const final = drawState(ctx, scenario, false);
  let change = drawState(ctx, scenario, false);
  if (sign(change) === 0) change = rat(scenario === 'balance' ? 10 : 2);
  const initial = sub(final, change);
  return make(ctx, 'contextInitial', {
    promptKey: key(`prompt.contextInitial.${scenario}`),
    promptValues: { final: t(final), change: t(change) },
    response: numeric(initial, 'auto'),
    explanationKey: key('explain.contextInitial'),
    explanationValues: { final: t(final), change: t(change), initial: t(initial) },
    steps: [`${formatBinary(final, '-', change)} = ${formatBinary(final, '+', neg(change))}`, `= ${t(initial)}`],
    traps: dedupeTraps(
      [
        { answer: t(add(final, change)), messageKey: key('trap.initialAdded') },
        { answer: t(sub(change, final)), messageKey: key('trap.swappedOrder') },
      ],
      [t(initial)],
    ),
    answerText: t(initial),
  });
}

// --- dispatch -----------------------------------------------------------------------------------------------------------------------

const BUILDERS: Record<string, (ctx: Ctx) => SignedQuestion> = {
  diffDirect,
  diffNegSubtrahend,
  diffRational,
  moveDirection,
  lineHops,
  subToAdd: (ctx) => matchEquivalent(ctx, 'subToAdd'),
  addToSub: (ctx) => matchEquivalent(ctx, 'addToSub'),
  oppositeStep,
  rewriteAsAddition,
  counterZeroPairs,
  zeroPairsNeeded,
  minusMeanings,
  missingTerm,
  missingOperation,
  missingBracketSign,
  chainEval,
  chainGrouping,
  compareDiffs,
  orderMatters,
  invalidRearrange,
  inferSign,
  lettersLine,
  directedVsDistance,
  errorDiagnosis,
  contextChange,
  contextExpression,
  contextInitial,
  ...storyBuilders('subtraction'),
};

/** One question of one family (the mixed review unit calls this too). */
export function buildSubtractionQuestion(input: {
  family: string;
  difficulty: SignedDifficulty;
  random: Random;
  id: string;
}): SignedQuestion {
  const builder = BUILDERS[input.family];
  if (!builder) throw new Error(`unknown subtraction family ${input.family}`);
  return builder({ random: input.random, difficulty: input.difficulty, id: input.id });
}

export function generateSubtractionQuestions(input: { difficulty: SignedDifficulty; count: number; seed?: number; mode?: TrainingMode }) {
  const { difficulty, count, mode } = input;
  const seed = input.seed ?? newSeed();
  const families = mode === 'challenge' ? FLUENCY_FAMILIES : SUBTRACTION_FAMILIES[difficulty];
  const offset = seed % families.length;
  return buildSession(count, seed, (index, random) => {
    const family = familyForIndex(families, index, random, offset);
    const id = `subtraction-${difficulty}-${index}-${family}-${randomInt(random, 0, 99999)}`;
    return buildSubtractionQuestion({ family, difficulty, random, id });
  });
}

export const subtractionActivity = defineSignedActivity({
  id: 'signedSubtraction',
  i18nPrefix: PREFIX,
  rulesVersion: 1,
  fluency: true,
  generate: generateSubtractionQuestions,
});
