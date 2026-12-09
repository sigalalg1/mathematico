/**
 * Signed division (Grade 7 chapter 12 of the textbook).
 *
 * Core ideas: division undoes multiplication (fact families); sign first,
 * then magnitude; dividing is multiplying by the reciprocal, which is not the
 * opposite; zero divided by a nonzero number is 0 while division by zero —
 * 0 ÷ 0 included — is undefined; division is neither commutative nor
 * associative.
 */
import { abs, cmp, eq, mul, neg, rat, sign, type NumberStyle, type Rational, ZERO } from '../rational';
import { applyOp, bin, chain, display, evaluate, grp, isUndefined, num, toText, vr, type Node, type Op } from '../exprTree';
import type { ChoiceOption, SignedDifficulty, SignedQuestion, Trap } from '../question';
import {
  buildSession,
  COMPARISON_OPTIONS,
  comparisonOf,
  defineSignedActivity,
  familyForIndex,
  makeScale,
  newSeed,
  optionsFromLabels,
  pickRandom,
  randomInt,
  TRUE_FALSE_OPTIONS,
  type Random,
} from '../generatorKit';
import type { TrainingMode } from '../../types/training';
import { STORY_FAMILIES, storyBuilders, storyFamilyInfo } from './debtStoryQuestions';
import {
  COUNT_OPTIONS,
  MAGNITUDE_OPTIONS,
  NEGATIVE,
  NONZERO,
  POSITIVE,
  SCENARIOS,
  SIGN_OPTIONS,
  SIGN_OPTIONS_UNDEFINED,
  UNDEFINED_OPTION,
  cond,
  counterexampleBody,
  dedupeTraps,
  dsp,
  factOf,
  factory,
  foldRight,
  inferSignBody,
  nonZeroInt,
  numeric,
  par,
  reciprocalOf,
  shuffled,
  signTraps,
  signWord,
  signedInt,
  statementBody,
  t,
  traceLines,
  type Ctx,
  type Statement,
  type Verdict,
} from './mulDivKit';
import { absN } from '../exprTree';

const PREFIX = 'signedFoundation.division';
const key = (name: string): string => `${PREFIX}.${name}`;
const make = factory('division');

export const DIVISION_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['divSign', 'divDirect', 'divZeroOne', 'factFamily', 'zeroUndefined', 'divContext', ...STORY_FAMILIES.division.basic],
  intermediate: [
    ...STORY_FAMILIES.division.intermediate,
    'divRational',
    'reciprocalOf',
    'reciprocalVsOpposite',
    'noReciprocal',
    'divAsMultiplication',
    'missingDividend',
    'missingDivisor',
    'zeroCases',
    'compareQuotients',
    'estimateQuotient',
    'divChain',
    'notCommutativeAssociative',
    'magnitudeDivisor',
    'divContext',
  ],
  advanced: [
    'inferSignFacts',
    'statementDiv',
    'counterexample',
    'openQuotient',
    'rewriteChain',
    'divChainError',
    'divReverseContext',
    'reciprocalRational',
    'lettersLine',
    'signTableCount',
    'zeroCases',
    'missingDivisor',
    'notCommutativeAssociative',
    ...STORY_FAMILIES.division.advanced,
  ],
};

/** Direct-answer families for the optional fluency challenge. */
export const FLUENCY_FAMILIES: string[] = ['divDirect', 'divZeroOne'];

export interface FamilyInfo {
  family: string;
  skill: string;
  response: string;
}

export const FAMILIES: FamilyInfo[] = [
  { family: 'divSign', skill: 'Sign of a quotient (zero numerator included)', response: 'choice' },
  { family: 'divDirect', skill: 'Exact integer quotients, every sign combination', response: 'numeric' },
  { family: 'divZeroOne', skill: 'Dividing 0, by 1, by -1 and by itself', response: 'numeric' },
  { family: 'factFamily', skill: 'Division as the inverse of multiplication (fact families)', response: 'numeric' },
  { family: 'zeroUndefined', skill: '0 divided by a number versus division by zero (undefined)', response: 'choice' },
  { family: 'divContext', skill: 'Average change per unit of time / equal sharing of a signed change', response: 'numeric' },
  { family: 'divRational', skill: 'Quotients of fractions, decimals, mixed numbers and non-integer results', response: 'numeric' },
  { family: 'reciprocalOf', skill: 'The reciprocal of an integer, fraction, decimal or negative mixed number', response: 'numeric' },
  { family: 'reciprocalVsOpposite', skill: 'Reciprocal versus opposite', response: 'choice' },
  { family: 'noReciprocal', skill: 'Which number has no reciprocal', response: 'choice' },
  { family: 'divAsMultiplication', skill: 'Rewrite a division as multiplication by the reciprocal', response: 'choice' },
  { family: 'missingDividend', skill: 'Missing dividend', response: 'numeric' },
  { family: 'missingDivisor', skill: 'Missing divisor (never assumed to be unique)', response: 'numeric' },
  { family: 'zeroCases', skill: 'Zero cases: no, exactly one or many numbers fit', response: 'choice' },
  { family: 'compareQuotients', skill: 'Compare quotients without computing', response: 'choice' },
  { family: 'estimateQuotient', skill: 'Estimate and choose the plausible quotient', response: 'choice' },
  { family: 'divChain', skill: 'Mixed multiplication and division chains, left to right', response: 'numeric' },
  { family: 'notCommutativeAssociative', skill: 'Division is not commutative or associative', response: 'choice' },
  { family: 'magnitudeDivisor', skill: 'Dividing by a number whose absolute value is below, equal to or above 1', response: 'choice' },
  { family: 'inferSignFacts', skill: 'What sign can a quotient have, with "cannot determine" and "undefined"', response: 'choice' },
  { family: 'statementDiv', skill: 'Always / sometimes / never true statements about quotients', response: 'choice' },
  { family: 'counterexample', skill: 'Find a counterexample (open)', response: 'open' },
  { family: 'openQuotient', skill: 'Choose operands with a given quotient or quotient sign (open, many solutions)', response: 'open' },
  { family: 'rewriteChain', skill: 'Rewrite each division as multiplication by the reciprocal of its divisor', response: 'choice' },
  { family: 'divChainError', skill: 'Find the error in a division chain', response: 'choice' },
  { family: 'divReverseContext', skill: 'Reverse a multiplication story with division', response: 'numeric' },
  { family: 'reciprocalRational', skill: 'Divide by a fraction or negative mixed number via its reciprocal', response: 'numeric' },
  { family: 'lettersLine', skill: 'Letters on the number line: quotient sign and magnitude relative to +-1', response: 'choice' },
  { family: 'signTableCount', skill: 'Sign table: in how many sign combinations is a quotient positive / negative / zero / undefined', response: 'numeric' },
  ...storyFamilyInfo('division'),
];

// --- helpers ------------------------------------------------------------------------------------------------------

const quo = (a: Rational, b: Rational, style?: NumberStyle): string => toText(bin('÷', num(a, style), num(b, style)));

function divide(a: Rational, b: Rational): Rational {
  const v = applyOp('÷', a, b);
  if (isUndefined(v)) throw new Error('division by zero in a generator');
  return v;
}

function quotientTraps(a: Rational, b: Rational, style: NumberStyle): Trap[] {
  const answer = divide(a, b);
  const same = sign(a) * sign(b) > 0;
  const traps: Trap[] = [{ answer: t(neg(answer), style), messageKey: key(same ? 'trap.sameSignPositive' : 'trap.differentSignNegative') }];
  if (sign(a) !== 0 && cmp(abs(a), abs(b)) !== 0) {
    const swapped = divide(b, a);
    traps.push({ answer: t(swapped, style), messageKey: key('trap.swappedOrder') });
  }
  return dedupeTraps(traps, [t(answer, style)]);
}

// --- basic --------------------------------------------------------------------------------------------------------------

function divSign(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const kind = pickRandom(random, ['pp', 'pn', 'np', 'nn', 'zero'] as const);
  const m = (): number => randomInt(random, 1, 9);
  const b = rat(kind === 'pp' || kind === 'np' ? m() : -m());
  const a = kind === 'zero' ? ZERO : rat(kind === 'pp' || kind === 'pn' ? m() : -m());
  const answer = signWord(divide(a, b));
  return make(ctx, 'divSign', {
    promptKey: key('prompt.divSign'),
    expression: quo(a, b),
    response: { type: 'choice', options: SIGN_OPTIONS, correctIds: [answer] },
    explanationKey: key(`explain.divSign.${answer}`),
    explanationValues: { a: dsp(a), b: dsp(b) },
    traps: signTraps(answer, { positive: key(kind === 'zero' ? 'trap.zeroQuotient' : 'trap.sameSignPositive'), negative: key(kind === 'nn' ? 'trap.negNegNegative' : 'trap.differentSignNegative'), zero: key('trap.zeroNotZero') }, SIGN_OPTIONS),
    answerText: answer,
  });
}

function divDirect(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const limit = difficulty === 'basic' ? 9 : 12;
  const b = nonZeroInt(random, limit);
  const q = signedInt(random, limit, difficulty === 'basic' ? 0 : 12);
  const a = mul(q, b);
  return make(ctx, 'divDirect', {
    promptKey: key('prompt.divDirect'),
    expression: quo(a, b),
    response: numeric(q, 'auto'),
    explanationKey: key('explain.divDirect'),
    explanationValues: { a: dsp(a), b: dsp(b), answer: dsp(q), check: `${par(q)} × ${par(b)} = ${dsp(a)}` },
    steps: [`${dsp(abs(a))} ÷ ${dsp(abs(b))} = ${dsp(abs(q))}`, `${quo(a, b)} = ${dsp(q)}`],
    traps: quotientTraps(a, b, 'auto'),
    answerText: t(q),
  });
}

function divZeroOne(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const a = nonZeroInt(random, difficulty === 'basic' ? 15 : 99);
  const kind = pickRandom(random, ['zeroOver', 'byOne', 'byMinusOne', 'bySelf', 'byOpposite'] as const);
  const [left, right]: [Rational, Rational] =
    kind === 'zeroOver' ? [ZERO, a] : kind === 'byOne' ? [a, rat(1)] : kind === 'byMinusOne' ? [a, rat(-1)] : kind === 'bySelf' ? [a, a] : [a, neg(a)];
  const answer = divide(left, right);
  const traps: Trap[] =
    kind === 'zeroOver'
      ? [{ answer: t(a), messageKey: key('trap.zeroQuotient') }, { answer: '1', messageKey: key('trap.zeroQuotient') }]
      : kind === 'byMinusOne'
        ? [{ answer: t(a), messageKey: key('trap.minusOneKeeps') }]
        : kind === 'bySelf'
          ? [{ answer: '0', messageKey: key('trap.selfZero') }, { answer: t(a), messageKey: key('trap.selfZero') }]
          : kind === 'byOpposite'
            ? [{ answer: '1', messageKey: key('trap.selfOne') }]
            : [{ answer: t(neg(a)), messageKey: key('trap.oneKeeps') }];
  return make(ctx, 'divZeroOne', {
    promptKey: key('prompt.divZeroOne'),
    expression: quo(left, right),
    response: numeric(answer, 'auto'),
    explanationKey: key(`explain.divSpecial.${kind}`),
    explanationValues: { a: dsp(a), answer: dsp(answer) },
    traps: dedupeTraps(traps, [t(answer)]),
    answerText: t(answer),
  });
}

function factFamily(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const a = nonZeroInt(random, 9);
  const b = nonZeroInt(random, 9);
  const p = mul(a, b);
  const askFirst = random() < 0.5;
  const divisor = askFirst ? b : a;
  const answer = askFirst ? a : b;
  return make(ctx, 'factFamily', {
    promptKey: key('prompt.factFamily'),
    expression: `${toText(bin('×', num(a), num(b)))} = ${dsp(p)}\n${quo(p, divisor)} = □`,
    response: numeric(answer, 'auto'),
    explanationKey: key('explain.factFamily'),
    explanationValues: { a: dsp(a), b: dsp(b), p: dsp(p), answer: dsp(answer) },
    traps: dedupeTraps(
      [
        { answer: t(neg(answer)), messageKey: key('trap.signSlip') },
        { answer: t(divisor), messageKey: key('trap.factOther') },
      ],
      [t(answer)],
    ),
    answerText: t(answer),
  });
}

function zeroUndefined(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const a = rat(randomInt(random, 2, 9) * (random() < 0.5 ? -1 : 1));
  const kind = pickRandom(random, ['zeroOver', 'overZero', 'zeroOverZero'] as const);
  const [left, right]: [Rational, Rational] = kind === 'zeroOver' ? [ZERO, a] : kind === 'overZero' ? [a, ZERO] : [ZERO, ZERO];
  const answer = kind === 'zeroOver' ? '0' : 'undefined';
  const labels: ChoiceOption[] = [{ id: '0', label: '0' }, UNDEFINED_OPTION, { id: t(a), label: t(a) }, { id: '1', label: '1' }];
  const options = shuffled(labels, random);
  return make(ctx, 'zeroUndefined', {
    promptKey: key('prompt.zeroUndefined'),
    expression: quo(left, right),
    response: { type: 'choice', options, correctIds: [answer] },
    explanationKey: key(`explain.zeroUndefined.${kind}`),
    explanationValues: { a: dsp(a) },
    traps: options.filter((option) => option.id !== answer).map((option) => ({ answer: option.id, messageKey: key(kind === 'zeroOver' ? 'trap.zeroQuotient' : option.id === '0' ? 'trap.divideByZeroZero' : 'trap.divideByZeroNumber') })),
    answerText: answer,
  });
}

function divContext(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const scenario = pickRandom(random, SCENARIOS);
  const decimal = difficulty !== 'basic' && random() < 0.5;
  const style: NumberStyle = decimal ? 'decimal' : 'auto';
  const n = randomInt(random, 2, 8);
  let q = decimal ? rat(randomInt(random, 2, 39), 10) : rat(randomInt(random, 2, 9));
  if (decimal && q.d === 1) q = rat(q.n * 10 + 5, 10);
  if (random() < 0.7) q = neg(q);
  const total = mul(q, rat(n));
  return make(ctx, 'divContext', {
    promptKey: key(`prompt.divContext.${scenario}`),
    promptValues: { total: dsp(total, style), n },
    expression: quo(total, rat(n), style),
    response: numeric(q, style),
    explanationKey: key(sign(q) < 0 ? 'explain.divContext.down' : 'explain.divContext.up'),
    explanationValues: { total: dsp(total, style), n, answer: dsp(q, style) },
    traps: dedupeTraps([{ answer: t(neg(q), style), messageKey: key('trap.contextSign') }], [t(q, style)]),
    answerText: t(q, style),
  });
}

// --- intermediate ---------------------------------------------------------------------------------------------------------------

function fractionOperand(random: Random, maxDen: number): Rational {
  const den = randomInt(random, 2, maxDen);
  let numerator = randomInt(random, 1, den * 2 - 1);
  if (numerator % den === 0) numerator += 1;
  return rat(random() < 0.5 ? -numerator : numerator, den);
}

function divRational(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const kind = pickRandom(random, ['fraction', 'decimal', 'mixed', 'nonInteger', 'fraction'] as const);
  let a: Rational;
  let b: Rational;
  let style: NumberStyle = 'fraction';
  let answerStyle: NumberStyle = 'fraction';
  if (kind === 'decimal') {
    const tenth = (): Rational => {
      let n = randomInt(random, 2, 49);
      if (n % 10 === 0) n += 1;
      return rat(random() < 0.5 ? -n : n, 10);
    };
    b = tenth();
    const q = tenth();
    a = mul(q, b);
    style = 'decimal';
    answerStyle = 'decimal';
  } else if (kind === 'nonInteger') {
    b = nonZeroInt(random, 9);
    let n = nonZeroInt(random, 40);
    if (Number(n.n) % Number(b.n) === 0) n = rat(Number(n.n) + (n.n < 0 ? -1 : 1));
    a = n;
    style = 'auto';
    answerStyle = 'fraction';
  } else if (kind === 'mixed') {
    const mixedValue = (): Rational => {
      const whole = randomInt(random, 1, 3);
      const den = randomInt(random, 2, 4);
      return rat((random() < 0.5 ? -1 : 1) * (whole * den + randomInt(random, 1, den - 1)), den);
    };
    a = mixedValue();
    b = mixedValue();
    style = 'mixed';
  } else {
    a = fractionOperand(random, 6);
    b = fractionOperand(random, 6);
  }
  const q = divide(a, b);
  return make(ctx, 'divRational', {
    promptKey: key('prompt.divRational'),
    expression: quo(a, b, style),
    response: numeric(q, answerStyle),
    explanationKey: key(kind === 'decimal' ? 'explain.divDecimal' : 'explain.divFraction'),
    explanationValues: { a: dsp(a, style), b: dsp(b, style), recip: dsp(reciprocalOf(b), 'fraction'), answer: dsp(q, answerStyle) },
    steps: [`${quo(a, b, style)} = ${toText(bin('×', num(a, style), num(reciprocalOf(b), 'fraction')))} = ${dsp(q, answerStyle)}`],
    traps: dedupeTraps(
      [
        { answer: t(neg(q), answerStyle), messageKey: key('trap.signSlip') },
        { answer: t(mul(a, b), answerStyle), messageKey: key('trap.multipliedInstead') },
        { answer: t(divide(b, a), answerStyle), messageKey: key('trap.swappedOrder') },
      ],
      [t(q, answerStyle)],
    ),
    answerText: t(q, answerStyle),
  });
}

const RECIPROCAL_INPUTS: Array<[Rational, NumberStyle]> = [
  [rat(5), 'auto'],
  [rat(-4), 'auto'],
  [rat(-7), 'auto'],
  [rat(3, 4), 'fraction'],
  [rat(-2, 5), 'fraction'],
  [rat(-9, 2), 'fraction'],
  [rat(1, 2), 'decimal'],
  [rat(-1, 4), 'decimal'],
  [rat(-5, 2), 'decimal'],
  [rat(-3, 2), 'mixed'],
  [rat(-7, 3), 'mixed'],
  [rat(5, 4), 'mixed'],
];

function reciprocalOfQ(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const [x, style] = pickRandom(random, RECIPROCAL_INPUTS);
  const answer = reciprocalOf(x);
  return make(ctx, 'reciprocalOf', {
    promptKey: key('prompt.reciprocalOf'),
    promptValues: { x: dsp(x, style) },
    expression: `${dsp(x, style)} × □ = 1`,
    response: numeric(answer, 'fraction'),
    explanationKey: key('explain.reciprocalOf'),
    explanationValues: { x: dsp(x, style), answer: dsp(answer, 'fraction') },
    traps: dedupeTraps(
      [
        { answer: t(neg(x), 'fraction'), messageKey: key('trap.reciprocalOpposite') },
        { answer: t(neg(answer), 'fraction'), messageKey: key('trap.reciprocalSign') },
      ],
      [t(answer, 'fraction')],
    ),
    answerText: t(answer, 'fraction'),
  });
}

function reciprocalVsOpposite(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  let x: Rational = rat(0);
  for (let attempt = 0; attempt < 30; attempt += 1) {
    x = random() < 0.5 ? nonZeroInt(random, 9) : fractionOperand(random, 7);
    if (cmp(abs(x), rat(1)) !== 0) break;
  }
  const askReciprocal = random() < 0.5;
  const reciprocal = reciprocalOf(x);
  const candidates = [reciprocal, neg(x), neg(reciprocal), x];
  const correct = askReciprocal ? reciprocal : neg(x);
  const labels = candidates.map((value) => t(value, 'fraction'));
  if (new Set(labels).size !== 4) return reciprocalVsOpposite({ ...ctx, random });
  const options = optionsFromLabels(shuffled(labels, random));
  return make(ctx, 'reciprocalVsOpposite', {
    promptKey: key(askReciprocal ? 'prompt.reciprocalOfX' : 'prompt.oppositeOfX'),
    promptValues: { x: dsp(x, 'fraction') },
    response: { type: 'choice', options, correctIds: [t(correct, 'fraction')] },
    explanationKey: key(askReciprocal ? 'explain.reciprocalVsOpposite.reciprocal' : 'explain.reciprocalVsOpposite.opposite'),
    explanationValues: { x: dsp(x, 'fraction'), reciprocal: dsp(reciprocal, 'fraction'), opposite: dsp(neg(x), 'fraction') },
    traps: candidates
      .filter((value) => !eq(value, correct))
      .map((value) => ({
        answer: t(value, 'fraction'),
        messageKey: key(askReciprocal ? (eq(value, neg(x)) ? 'trap.reciprocalOpposite' : eq(value, neg(reciprocal)) ? 'trap.reciprocalSign' : 'trap.sameNumber') : eq(value, reciprocal) ? 'trap.oppositeReciprocal' : eq(value, neg(reciprocal)) ? 'trap.oppositeBoth' : 'trap.sameNumber'),
      })),
    answerText: t(correct, 'fraction'),
  });
}

function noReciprocal(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const extras = shuffled([rat(1), rat(-1), rat(1, 2), rat(-3), rat(2, 3), rat(-1, 10)], random).slice(0, 3);
  const labels = [rat(0), ...extras].map((value) => t(value, 'fraction'));
  const options = optionsFromLabels(shuffled(labels, random));
  return make(ctx, 'noReciprocal', {
    promptKey: key('prompt.noReciprocal'),
    response: { type: 'choice', options, correctIds: ['0'] },
    explanationKey: key('explain.noReciprocal'),
    traps: labels.filter((label) => label !== '0').map((label) => ({ answer: label, messageKey: key('trap.noReciprocal') })),
    answerText: '0',
  });
}

function divAsMultiplication(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const a = nonZeroInt(random, 12);
    const b = random() < 0.5 ? nonZeroInt(random, 9) : fractionOperand(random, 5);
    if (cmp(abs(b), rat(1)) === 0) continue;
    const correct = bin('×', num(a), num(reciprocalOf(b), 'fraction'));
    const wrong = [bin('×', num(a), num(b, 'fraction')), bin('×', num(a), num(neg(reciprocalOf(b)), 'fraction')), bin('×', num(reciprocalOf(a), 'fraction'), num(b, 'fraction'))];
    const target = evaluate(bin('÷', num(a), num(b)));
    const values = wrong.map((node) => evaluate(node));
    if (isUndefined(target) || values.some((value) => isUndefined(value) || eq(value, target))) continue;
    const labels = [correct, ...wrong].map((node) => toText(node));
    if (new Set(labels).size !== 4) continue;
    return make(ctx, 'divAsMultiplication', {
      promptKey: key('prompt.divAsMultiplication'),
      expression: quo(a, b, 'fraction'),
      response: { type: 'choice', options: optionsFromLabels(shuffled(labels, random)), correctIds: [labels[0]] },
      explanationKey: key('explain.divAsMultiplication'),
      explanationValues: { b: dsp(b, 'fraction'), recip: dsp(reciprocalOf(b), 'fraction') },
      steps: [`${quo(a, b, 'fraction')} = ${labels[0]} = ${dsp(target, 'fraction')}`],
      traps: wrong.map((node, index) => ({ answer: toText(node), messageKey: key(index === 0 ? 'trap.multipliedInstead' : index === 1 ? 'trap.reciprocalSign' : 'trap.reciprocalWrongNumber') })),
      answerText: labels[0],
    });
  }
  throw new Error('could not build a rewrite question');
}

function missingDividend(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const b = nonZeroInt(random, 9);
  const q = nonZeroInt(random, 9);
  const a = mul(q, b);
  return make(ctx, 'missingDividend', {
    promptKey: key('prompt.missingDividend'),
    expression: `□ ÷ ${par(b)} = ${dsp(q)}`,
    response: numeric(a, 'auto'),
    explanationKey: key('explain.missingDividend'),
    explanationValues: { b: dsp(b), q: dsp(q), answer: dsp(a) },
    traps: dedupeTraps([{ answer: t(divide(q, b)), messageKey: key('trap.inverseWrong') }, { answer: t(neg(a)), messageKey: key('trap.signSlip') }], [t(a)]),
    answerText: t(a),
  });
}

function missingDivisor(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const d = nonZeroInt(random, 9);
  const q = nonZeroInt(random, 9);
  const a = mul(q, d);
  return make(ctx, 'missingDivisor', {
    promptKey: key('prompt.missingDivisor'),
    expression: `${dsp(a)} ÷ □ = ${dsp(q)}`,
    response: numeric(d, 'auto'),
    explanationKey: key('explain.missingDivisor'),
    explanationValues: { a: dsp(a), q: dsp(q), answer: dsp(d) },
    traps: dedupeTraps(
      [
        { answer: t(mul(a, q)), messageKey: key('trap.inverseWrong') },
        { answer: t(neg(d)), messageKey: key('trap.signSlip') },
      ],
      [t(d)],
    ),
    answerText: t(d),
  });
}

function zeroCases(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const a = nonZeroInt(random, 9);
  const kind = pickRandom(random, ['one', 'many', 'none', 'noneZeroDivisor'] as const);
  const expression = kind === 'one' ? `□ ÷ ${par(a)} = 0` : kind === 'many' ? '0 ÷ □ = 0' : kind === 'none' ? `${dsp(a)} ÷ □ = 0` : `□ ÷ 0 = ${dsp(a)}`;
  const answer = kind === 'noneZeroDivisor' ? 'none' : kind;
  return make(ctx, 'zeroCases', {
    promptKey: key('prompt.zeroCases'),
    expression,
    response: { type: 'choice', options: COUNT_OPTIONS, correctIds: [answer] },
    explanationKey: key(`explain.zeroCases.${kind}`),
    explanationValues: { a: dsp(a) },
    traps: COUNT_OPTIONS.filter((option) => option.id !== answer).map((option) => ({ answer: option.id, messageKey: key(`trap.zeroCases.${option.id}`) })),
    answerText: answer,
  });
}

function compareQuotients(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const style = pickRandom(random, ['sameDivisor', 'sameNumerator', 'sameDivisor', 'mirror'] as const);
  let left: [Rational, Rational];
  let right: [Rational, Rational];
  if (style === 'sameDivisor') {
    const k = rat((random() < 0.5 ? -1 : 1) * randomInt(random, 2, 9));
    const x = randomInt(random, 20, 90);
    const sx = random() < 0.5 ? -1 : 1;
    left = [rat(sx * x * 10), k];
    right = [rat(sx * (x + (random() < 0.5 ? 1 : -1)) * 10), k];
  } else if (style === 'sameNumerator') {
    const n = rat(randomInt(random, 12, 96));
    const d1 = randomInt(random, 2, 6);
    const d2 = d1 + randomInt(random, 1, 4);
    const sign1 = random() < 0.5 ? -1 : 1;
    left = [n, rat(sign1 * d1)];
    right = [n, rat(sign1 * d2)];
  } else {
    const x = randomInt(random, 2, 9) * randomInt(random, 2, 9);
    const y = randomInt(random, 2, 9);
    left = [rat(x), rat(-y)];
    right = [rat(-x), rat(y)];
  }
  const l = divide(left[0], left[1]);
  const r = divide(right[0], right[1]);
  const answer = comparisonOf(l, r);
  const flipped = style !== 'mirror' && sign(left[1]) < 0;
  return make(ctx, 'compareQuotients', {
    promptKey: key('prompt.compareQuotients'),
    expression: `${quo(left[0], left[1])} □ ${quo(right[0], right[1])}`,
    response: { type: 'choice', options: COMPARISON_OPTIONS, correctIds: [answer] },
    explanationKey: key(style === 'sameDivisor' ? 'explain.compareSameDivisor' : style === 'sameNumerator' ? 'explain.compareSameNumerator' : 'explain.compareMirror'),
    explanationValues: { left: dsp(l, 'fraction'), right: dsp(r, 'fraction') },
    traps: COMPARISON_OPTIONS.filter((option) => option.id !== answer).map((option) => ({
      answer: option.id,
      messageKey: key(flipped ? 'trap.negativeFlips' : 'trap.compareGeneric'),
    })),
    answerText: answer,
  });
}

function estimateQuotient(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const divisor = rat(randomInt(random, 21, 79), 10);
  const target = randomInt(random, 12, 40);
  const a = mul(divisor, rat(target));
  const left = random() < 0.5 ? neg(a) : a;
  const right = random() < 0.5 ? neg(divisor) : divisor;
  const q = divide(left, right);
  const rounded = Math.round(Math.abs(Number(q.n) / Number(q.d)) / 5) * 5;
  const estimate = rat(sign(q) * rounded);
  const wrong = [neg(estimate), mul(estimate, rat(10)), mul(estimate, rat(1, 10))];
  const options = optionsFromLabels(shuffled([estimate, ...wrong].map((value) => t(value)), random));
  return make(ctx, 'estimateQuotient', {
    promptKey: key('prompt.estimateQuotient'),
    expression: quo(left, right, 'decimal'),
    response: { type: 'choice', options, correctIds: [t(estimate)] },
    explanationKey: key('explain.estimateQuotient'),
    explanationValues: { estimate: dsp(estimate), exact: dsp(q, 'decimal') },
    traps: [
      { answer: t(wrong[0]), messageKey: key('trap.estimateSign') },
      { answer: t(wrong[1]), messageKey: key('trap.estimateMagnitude') },
      { answer: t(wrong[2]), messageKey: key('trap.estimateMagnitude') },
    ],
    answerText: t(estimate),
  });
}

function divChain(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const length = randomInt(random, 2, 3);
    let current = rat(randomInt(random, 2, 12) * randomInt(random, 2, 9) * (random() < 0.5 ? -1 : 1));
    const operands: Rational[] = [current];
    const ops: Op[] = [];
    let ok = true;
    for (let step = 0; step < length; step += 1) {
      const wantDivide = step === 0 || random() < 0.6;
      if (wantDivide) {
        const divisors = [2, 3, 4, 5, 6, 8, 9, 12].filter((d) => Number(abs(current).n) % d === 0);
        if (divisors.length === 0) {
          ok = false;
          break;
        }
        const d = rat(pickRandom(random, divisors) * (random() < 0.4 ? -1 : 1));
        current = divide(current, d);
        operands.push(d);
        ops.push('÷');
      } else {
        const f = rat(randomInt(random, 2, 6) * (random() < 0.4 ? -1 : 1));
        current = mul(current, f);
        operands.push(f);
        ops.push('×');
      }
    }
    if (!ok || Number(abs(current).n) > 400) continue;
    const tree = chain(num(operands[0]), ops.map((op, index): [Op, Node] => [op, num(operands[index + 1])]));
    const wrongWay = foldRight(operands, ops);
    if (!ops.includes('÷')) continue;
    const lines = traceLines(tree);
    return make(ctx, 'divChain', {
      promptKey: key('prompt.divChain'),
      expression: toText(tree),
      response: numeric(current, 'auto'),
      explanationKey: key('explain.divChain'),
      explanationValues: { answer: dsp(current) },
      steps: lines.length > 1 ? [lines.join('  →  ')] : undefined,
      traps: dedupeTraps(
        [
          ...(!isUndefined(wrongWay) ? [{ answer: t(wrongWay), messageKey: key('trap.rightToLeft') }] : []),
          { answer: t(neg(current)), messageKey: key('trap.signSlip') },
        ],
        [t(current)],
      ),
      answerText: t(current),
    });
  }
  throw new Error('could not build a division chain');
}

function notCommutativeAssociative(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const associative = random() < 0.6;
  if (associative) {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const c = rat(pickRandom(random, [2, 3, 2, 4, 1, -2, -3]));
      const b = rat(pickRandom(random, [2, 3, 4, 6, -2, -3]));
      const q = rat(randomInt(random, 2, 6) * (random() < 0.5 ? -1 : 1));
      const a = mul(mul(q, b), c);
      const left = bin('÷', bin('÷', num(a), num(b)), num(c));
      const right = bin('÷', num(a), grp(bin('÷', num(b), num(c))));
      const lv = evaluate(left);
      const rv = evaluate(right);
      if (isUndefined(lv) || isUndefined(rv)) continue;
      const equal = eq(lv, rv);
      const answer = equal ? 'true' : 'false';
      return make(ctx, 'notCommutativeAssociative', {
        promptKey: key('prompt.notAssociative'),
        expression: `${toText(left)}  =  ${toText(right)}`,
        response: { type: 'choice', options: TRUE_FALSE_OPTIONS, correctIds: [answer] },
        explanationKey: key(equal ? 'explain.notAssociative.equal' : 'explain.notAssociative.different'),
        explanationValues: { left: dsp(lv), right: dsp(rv) },
        steps: [`${toText(left)} = ${dsp(lv)}`, `${toText(right)} = ${dsp(rv)}`],
        traps: [{ answer: equal ? 'false' : 'true', messageKey: key(equal ? 'trap.assocFalse' : 'trap.assocTrue') }],
        answerText: answer,
      });
    }
  }
  const a = nonZeroInt(random, 12);
  const b = random() < 0.25 ? rat(sign(a) * -1 * Number(abs(a).n)) : nonZeroInt(random, 9);
  const left = bin('÷', num(a), num(b));
  const right = bin('÷', num(b), num(a));
  const lv = evaluate(left);
  const rv = evaluate(right);
  if (isUndefined(lv) || isUndefined(rv)) throw new Error('unexpected undefined');
  const equal = eq(lv, rv);
  return make(ctx, 'notCommutativeAssociative', {
    promptKey: key('prompt.notCommutative'),
    expression: `${toText(left)}  =  ${toText(right)}`,
    response: { type: 'choice', options: TRUE_FALSE_OPTIONS, correctIds: [equal ? 'true' : 'false'] },
    explanationKey: key(equal ? 'explain.notCommutative.equal' : 'explain.notCommutative.different'),
    explanationValues: { left: dsp(lv, 'fraction'), right: dsp(rv, 'fraction') },
    steps: [`${toText(left)} = ${dsp(lv, 'fraction')}`, `${toText(right)} = ${dsp(rv, 'fraction')}`],
    traps: [{ answer: equal ? 'false' : 'true', messageKey: key(equal ? 'trap.commFalse' : 'trap.commTrue') }],
    answerText: equal ? 'true' : 'false',
  });
}

const DIVISORS_BELOW_ONE: Array<[Rational, NumberStyle]> = [
  [rat(1, 2), 'fraction'],
  [rat(-1, 2), 'fraction'],
  [rat(1, 4), 'decimal'],
  [rat(-3, 4), 'fraction'],
  [rat(1, 10), 'decimal'],
  [rat(-2, 3), 'fraction'],
];
const DIVISORS_ABOVE_ONE: Array<[Rational, NumberStyle]> = [
  [rat(2), 'auto'],
  [rat(-4), 'auto'],
  [rat(5, 2), 'decimal'],
  [rat(-3, 2), 'fraction'],
  [rat(10), 'auto'],
];

function magnitudeDivisor(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const bucket = pickRandom(random, ['below', 'equal', 'above'] as const);
  const [d, style] =
    bucket === 'below' ? pickRandom(random, DIVISORS_BELOW_ONE) : bucket === 'above' ? pickRandom(random, DIVISORS_ABOVE_ONE) : ([rat(random() < 0.5 ? 1 : -1), 'auto'] as [Rational, NumberStyle]);
  const a = nonZeroInt(random, 9);
  const q = divide(a, d);
  const answer = comparisonOf(abs(q), abs(a)) === '<' ? 'smaller' : comparisonOf(abs(q), abs(a)) === '=' ? 'equal' : 'larger';
  return make(ctx, 'magnitudeDivisor', {
    promptKey: key('prompt.magnitudeDivisor'),
    promptValues: { a: dsp(a), d: dsp(d, style) },
    expression: quo(a, d, style),
    response: { type: 'choice', options: MAGNITUDE_OPTIONS, correctIds: [answer] },
    explanationKey: key(`explain.magnitudeDivisor.${bucket}`),
    explanationValues: { a: dsp(a), d: dsp(d, style), answer: dsp(q, 'fraction') },
    traps: MAGNITUDE_OPTIONS.filter((option) => option.id !== answer).map((option) => ({
      answer: option.id,
      messageKey: key(option.id === 'smaller' ? 'trap.divideAlwaysSmaller' : 'trap.magnitudeGeneric'),
    })),
    answerText: answer,
  });
}

// --- advanced ---------------------------------------------------------------------------------------------------------------------

const a = vr('a');
const b = vr('b');
const c = vr('c');
const aDivB = bin('÷', a, b);

const SIGN_POOLS = {
  vars: ['a', 'b', 'c'],
  expressions: [aDivB, bin('÷', bin('÷', a, b), c), bin('÷', a, bin('÷', b, c)), bin('÷', b, a)],
  facts: [
    factOf.negative('a'),
    factOf.positive('a'),
    factOf.negative('b'),
    factOf.positive('b'),
    factOf.positive('c'),
    factOf.negative('c'),
    factOf.nonzero('a'),
    factOf.nonzero('b'),
    factOf.nonzero('c'),
    factOf.zero('a'),
    factOf.zero('b'),
    factOf.less('a', 'b'),
  ],
  allowUndefined: true,
};

function inferSignFacts(ctx: Ctx): SignedQuestion {
  return make(ctx, 'inferSignFacts', inferSignBody(ctx, SIGN_POOLS, ctx.random() < 0.5));
}

const stmt = (vars: string[], domains: Statement['domains'], condition: Statement['condition']): Statement => ({ vars, domains, condition });

export const QUOTIENT_STATEMENTS: Statement[] = [
  stmt(['a', 'b'], [NONZERO, NONZERO], cond(aDivB, '=', bin('÷', b, a))),
  stmt(['a', 'b', 'c'], [NONZERO, NONZERO, NONZERO], cond(bin('÷', bin('÷', a, b), c), '=', bin('÷', a, grp(bin('÷', b, c))))),
  stmt(['a', 'b'], [NEGATIVE, NONZERO], cond(aDivB, '>', num(0))),
  stmt(['a', 'b'], [NEGATIVE, POSITIVE], cond(aDivB, '>', num(0))),
  stmt(['a', 'b'], [NEGATIVE, NEGATIVE], cond(aDivB, '>', num(0))),
  stmt(['a', 'b'], [NONZERO, NONZERO], cond(aDivB, '=', num(0))),
  stmt(['a'], [NONZERO], cond(bin('÷', num(0), a), '=', a)),
  stmt(['a'], [NONZERO], cond(bin('÷', num(0), a), '=', num(0))),
  stmt(['a', 'b'], [NONZERO, { kind: 'equals', values: [rat(1)] }], cond(aDivB, '=', a)),
  stmt(['a', 'b'], [NONZERO, NONZERO], cond(bin('×', aDivB, b), '=', a)),
  stmt(['a', 'b'], [NONZERO, { kind: 'absLess', bound: rat(1) }], cond(absN(aDivB), '>', absN(a))),
  stmt(['a', 'b'], [NONZERO, { kind: 'absGreater', bound: rat(1) }], cond(absN(aDivB), '<', absN(a))),
  stmt(['a', 'b'], [NONZERO, NONZERO], cond(bin('÷', neg1(a), b), '=', neg1(aDivB))),
  stmt(['a', 'b'], [NONZERO, NONZERO], cond(aDivB, '>', a)),
];

function neg1(node: Node): Node {
  return { kind: 'neg', arg: node };
}

function statementDiv(ctx: Ctx): SignedQuestion {
  const wanted = pickRandom(ctx.random, ['always', 'sometimes', 'never', 'sometimes'] as Verdict[]);
  return make(ctx, 'statementDiv', statementBody(ctx, QUOTIENT_STATEMENTS, wanted, ctx.random() < 0.5));
}

function counterexample(ctx: Ctx): SignedQuestion {
  return make(ctx, 'counterexample', counterexampleBody(ctx, QUOTIENT_STATEMENTS));
}

function openQuotient(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const kind = pickRandom(random, ['target', 'targetNegativeDivisor', 'negativeSum'] as const);
  const integerNonzero = { kind: 'all' as const, of: [{ kind: 'integer' as const }, NONZERO] };
  if (kind === 'negativeSum') {
    return make(ctx, 'openQuotient', {
      promptKey: key('prompt.openNegativeSum'),
      expression: 'a ÷ b < 0   ·   a + b > 0',
      response: {
        type: 'open',
        vars: ['a', 'b'],
        domains: [NONZERO, NONZERO],
        holds: true,
        conditions: [cond(aDivB, '<', num(0)), cond(bin('+', a, b), '>', num(0))],
        style: 'auto',
        example: [rat(-2), rat(5)],
      },
      explanationKey: key('explain.openNegativeSum'),
      explanationValues: { example: display('a = −2, b = 5') },
      answerText: display('a = −2, b = 5'),
    });
  }
  const q = rat(randomInt(random, 2, 6) * (random() < 0.7 ? -1 : 1));
  const divisor = rat(randomInt(random, 2, 7) * (kind === 'targetNegativeDivisor' ? -1 : random() < 0.5 ? -1 : 1));
  const dividend = mul(q, divisor);
  return make(ctx, 'openQuotient', {
    promptKey: key(kind === 'targetNegativeDivisor' ? 'prompt.openQuotientNegative' : 'prompt.openQuotient'),
    promptValues: { q: dsp(q) },
    expression: `a ÷ b = ${dsp(q)}`,
    response: {
      type: 'open',
      vars: ['a', 'b'],
      domains: [integerNonzero, kind === 'targetNegativeDivisor' ? { kind: 'all', of: [integerNonzero, NEGATIVE] } : integerNonzero],
      holds: true,
      conditions: [cond(aDivB, '=', num(q))],
      style: 'auto',
      example: [dividend, divisor],
    },
    explanationKey: key('explain.openQuotient'),
    explanationValues: { q: dsp(q), example: display(`a = ${dsp(dividend)}, b = ${dsp(divisor)}`) },
    answerText: display(`a = ${dsp(dividend)}, b = ${dsp(divisor)}`),
  });
}

function rewriteChain(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const x = nonZeroInt(random, 20);
    const y = rat(pickRandom(random, [2, 3, 4, 5, -2, -3, -4]));
    const z = rat(pickRandom(random, [2, 3, 4, -2, -3]));
    const original = bin('÷', bin('÷', num(x), num(y)), num(z));
    const correct = bin('×', bin('×', num(x), num(reciprocalOf(y), 'fraction')), num(reciprocalOf(z), 'fraction'));
    const wrong = [
      bin('×', bin('×', num(x), num(y)), num(z)),
      bin('×', bin('×', num(x), num(reciprocalOf(y), 'fraction')), num(z)),
      bin('×', bin('×', num(x), num(neg(reciprocalOf(y)), 'fraction')), num(reciprocalOf(z), 'fraction')),
    ];
    const target = evaluate(original);
    if (isUndefined(target)) continue;
    const values = wrong.map((node) => evaluate(node));
    if (values.some((value) => isUndefined(value) || eq(value, target))) continue;
    const labels = [correct, ...wrong].map((node) => toText(node));
    if (new Set(labels).size !== 4) continue;
    return make(ctx, 'rewriteChain', {
      promptKey: key('prompt.rewriteChain'),
      expression: toText(original),
      response: { type: 'choice', options: optionsFromLabels(shuffled(labels, random)), correctIds: [labels[0]] },
      explanationKey: key('explain.rewriteChain'),
      steps: [`${toText(original)} = ${labels[0]} = ${dsp(target, 'fraction')}`],
      traps: wrong.map((node, index) => ({ answer: toText(node), messageKey: key(index === 0 ? 'trap.multipliedInstead' : index === 1 ? 'trap.reciprocalMissed' : 'trap.reciprocalSign') })),
      answerText: labels[0],
    });
  }
  throw new Error('could not build a rewrite chain');
}

function divChainError(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const kind = pickRandom(random, ['rightFirst', 'sign', 'arithmetic'] as const);
  const options: ChoiceOption[] = ['rightFirst', 'sign', 'arithmetic'].map((id) => ({ id, labelKey: key(`option.error.${id}`) }));
  let line: string;
  if (kind === 'rightFirst') {
    const d2 = randomInt(random, 2, 4);
    const d1 = d2 * randomInt(random, 2, 3);
    const x = d1 * randomInt(random, 2, 5);
    const wrong = x / (d1 / d2);
    line = `${toText(bin('÷', bin('÷', num(x), num(d1)), num(d2)))} = ${toText(bin('÷', num(x), num(d1 / d2)))} = ${wrong}`;
  } else if (kind === 'sign') {
    const d = randomInt(random, 2, 9);
    const q = randomInt(random, 2, 9);
    line = `${toText(bin('÷', num(-d * q), num(d)))} = ${q}`;
  } else {
    const d = randomInt(random, 3, 9);
    const q = randomInt(random, 3, 9);
    const wrong = q + (random() < 0.5 ? 1 : -1);
    line = `${toText(bin('÷', num(d * q), num(d)))} = ${wrong}`;
  }
  return make(ctx, 'divChainError', {
    promptKey: key('prompt.divChainError'),
    expression: display(line),
    response: { type: 'choice', options, correctIds: [kind] },
    explanationKey: key(`explain.error.${kind}`),
    traps: options.filter((option) => option.id !== kind).map((option) => ({ answer: option.id, messageKey: key('trap.errorOther') })),
    answerText: kind,
  });
}

function divReverseContext(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const scenario = pickRandom(random, SCENARIOS);
  const rate = rat(randomInt(random, 2, 9) * (random() < 0.5 ? -1 : 1));
  const time = randomInt(random, 2, 9);
  const total = mul(rate, rat(time));
  return make(ctx, 'divReverseContext', {
    promptKey: key(`prompt.divReverse.${scenario}`),
    promptValues: { rate: dsp(rate), total: dsp(total) },
    expression: `${par(rate)} × □ = ${dsp(total)}`,
    response: numeric(rat(time), 'auto'),
    explanationKey: key('explain.divReverse'),
    explanationValues: { rate: dsp(rate), total: dsp(total), answer: time },
    traps: dedupeTraps([{ answer: t(neg(rat(time))), messageKey: key('trap.reverseSign') }, { answer: t(mul(rate, total)), messageKey: key('trap.inverseWrong') }], [String(time)]),
    answerText: String(time),
  });
}

function reciprocalRational(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const mixedValue = (): Rational => {
    const whole = randomInt(random, 1, 3);
    const den = randomInt(random, 2, 4);
    return rat((random() < 0.7 ? -1 : 1) * (whole * den + randomInt(random, 1, den - 1)), den);
  };
  const x = fractionOperand(random, 6);
  const d = mixedValue();
  const q = divide(x, d);
  return make(ctx, 'reciprocalRational', {
    promptKey: key('prompt.reciprocalRational'),
    expression: quo(x, d, 'mixed'),
    response: numeric(q, 'fraction'),
    explanationKey: key('explain.reciprocalRational'),
    explanationValues: { d: dsp(d, 'mixed'), improper: dsp(d, 'fraction'), recip: dsp(reciprocalOf(d), 'fraction'), answer: dsp(q, 'fraction') },
    steps: [`${quo(x, d, 'mixed')} = ${toText(bin('×', num(x, 'fraction'), num(reciprocalOf(d), 'fraction')))} = ${dsp(q, 'fraction')}`],
    traps: dedupeTraps(
      [
        { answer: t(neg(q), 'fraction'), messageKey: key('trap.signSlip') },
        { answer: t(mul(x, d), 'fraction'), messageKey: key('trap.multipliedInstead') },
        { answer: t(divide(d, x), 'fraction'), messageKey: key('trap.swappedOrder') },
      ],
      [t(q, 'fraction')],
    ),
    answerText: t(q, 'fraction'),
  });
}

function lettersLine(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  if (random() < 0.5) {
    const positions = shuffled([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5], random).slice(0, 2);
    const answer = positions[0] * positions[1] > 0 ? 'positive' : 'negative';
    return make(ctx, 'lettersLine', {
      promptKey: key('prompt.lettersSign'),
      expression: 'A ÷ B',
      line: {
        scale: makeScale(-6, 6, 1),
        labels: { kind: 'some', indices: [] },
        forceZeroLabel: false,
        showTicks: false,
        points: [{ id: 'zero', value: rat(0), label: '0' }, ...['A', 'B'].map((letter, index) => ({ id: letter, value: rat(positions[index]), label: letter }))],
      },
      response: { type: 'choice', options: SIGN_OPTIONS.filter((option) => option.id !== 'zero'), correctIds: [answer] },
      explanationKey: key('explain.lettersSign'),
      traps: [{ answer: answer === 'positive' ? 'negative' : 'positive', messageKey: key('trap.signGeneric') }],
      answerText: answer,
    });
  }
  const bTwice = pickRandom(random, [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]);
  const bValue = rat(bTwice, 2);
  const answer = cmp(abs(bValue), rat(1)) < 0 ? 'larger' : cmp(abs(bValue), rat(1)) === 0 ? 'equal' : 'smaller';
  const aValue = rat(pickRandom(random, [-5, -4, -3, 3, 4, 5].filter((twice) => !eq(rat(twice, 2), bValue))), 2);
  return make(ctx, 'lettersLine', {
    promptKey: key('prompt.lettersMagnitude'),
    expression: '|A ÷ B| □ |A|',
    line: {
      scale: makeScale(-3, 3, rat(1, 2)),
      labels: { kind: 'some', indices: [4, 6, 8] },
      forceZeroLabel: true,
      points: [
        { id: 'A', value: aValue, label: 'A' },
        { id: 'B', value: bValue, label: 'B' },
      ],
    },
    response: { type: 'choice', options: MAGNITUDE_OPTIONS, correctIds: [answer] },
    explanationKey: key(`explain.lettersMagnitude.${answer}`),
    explanationValues: { b: dsp(bValue, 'decimal') },
    traps: MAGNITUDE_OPTIONS.filter((option) => option.id !== answer).map((option) => ({ answer: option.id, messageKey: key(option.id === 'smaller' ? 'trap.divideAlwaysSmaller' : 'trap.magnitudeGeneric') })),
    answerText: answer,
  });
}

function signTableCount(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const want = pickRandom(random, ['positive', 'negative', 'zero', 'undefined'] as const);
  const classes: Array<[string, Rational]> = [
    ['positive', rat(2)],
    ['negative', rat(-3)],
    ['zero', rat(0)],
  ];
  let count = 0;
  for (const [, av] of classes) {
    for (const [, bv] of classes) {
      const value = applyOp('÷', av, bv);
      const word = isUndefined(value) ? 'undefined' : signWord(value);
      if (word === want) count += 1;
    }
  }
  return make(ctx, 'signTableCount', {
    promptKey: key(`prompt.signTable.${want}`),
    expression: 'a ÷ b',
    response: numeric(rat(count), 'auto'),
    explanationKey: key(`explain.signTable.${want}`),
    explanationValues: { count },
    traps: dedupeTraps(
      [
        { answer: String(count + 1), messageKey: key('trap.signTable') },
        { answer: String(Math.max(0, count - 1)), messageKey: key('trap.signTable') },
      ],
      [String(count)],
    ),
    answerText: String(count),
  });
}

// --- dispatch ---------------------------------------------------------------------------------------------------------------------

const BUILDERS: Record<string, (ctx: Ctx) => SignedQuestion> = {
  divSign,
  divDirect,
  divZeroOne,
  factFamily,
  zeroUndefined,
  divContext,
  divRational,
  reciprocalOf: reciprocalOfQ,
  reciprocalVsOpposite,
  noReciprocal,
  divAsMultiplication,
  missingDividend,
  missingDivisor,
  zeroCases,
  compareQuotients,
  estimateQuotient,
  divChain,
  notCommutativeAssociative,
  magnitudeDivisor,
  inferSignFacts,
  statementDiv,
  counterexample,
  openQuotient,
  rewriteChain,
  divChainError,
  divReverseContext,
  reciprocalRational,
  lettersLine,
  signTableCount,
  ...storyBuilders('division'),
};

export function buildDivisionQuestion(input: { family: string; difficulty: SignedDifficulty; random: Random; id: string }): SignedQuestion {
  const builder = BUILDERS[input.family];
  if (!builder) throw new Error(`unknown division family ${input.family}`);
  return builder({ random: input.random, difficulty: input.difficulty, id: input.id });
}

export function generateDivisionQuestions(input: { difficulty: SignedDifficulty; count: number; seed?: number; mode?: TrainingMode }) {
  const { difficulty, count, mode } = input;
  const seed = input.seed ?? newSeed();
  const families = mode === 'challenge' ? FLUENCY_FAMILIES : DIVISION_FAMILIES[difficulty];
  const offset = seed % families.length;
  return buildSession(count, seed, (index, random) => {
    const family = familyForIndex(families, index, random, offset);
    const id = `division-${difficulty}-${index}-${family}-${randomInt(random, 0, 99999)}`;
    return buildDivisionQuestion({ family, difficulty, random, id });
  });
}

export const divisionActivity = defineSignedActivity({
  id: 'signedDivision',
  i18nPrefix: PREFIX,
  rulesVersion: 1,
  fluency: true,
  generate: generateDivisionQuestions,
});

export { SIGN_OPTIONS_UNDEFINED };
