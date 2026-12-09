/**
 * Signed multiplication (Grade 7 chapter 11 of the textbook).
 *
 * Core ideas: sign first, then magnitude; an even number of negative factors
 * gives a positive product, an odd number a negative one, and a zero factor
 * overrides everything; multiplying by a number whose absolute value is below
 * 1 shrinks the magnitude, by exactly 1 keeps it, above 1 grows it.
 *
 * Questions are plain data. Concrete answers use exact rationals; abstract
 * claims ("always / sometimes / never", "what sign can it have?") are decided
 * by enumeration in `mulDivKit`; open tasks validate a property, not a string.
 */
import { abs, cmp, eq, mul, neg, rat, sign, type NumberStyle, type Rational } from '../rational';
import { absN, bin, display, evaluate, grp, isUndefined, num, toText, vr, type Node } from '../exprTree';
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
  SIGN_OPTIONS_UNKNOWN,
  cond,
  counterexampleBody,
  dedupeTraps,
  dsp,
  factOf,
  factory,
  inferSignBody,
  nonZeroInt,
  numeric,
  par,
  shuffled,
  signTraps,
  signWord,
  signedInt,
  statementBody,
  t,
  times,
  type Ctx,
  type Statement,
  type Verdict,
} from './mulDivKit';
import { ZERO } from '../rational';

const PREFIX = 'signedFoundation.multiplication';
const key = (name: string): string => `${PREFIX}.${name}`;
const make = factory('multiplication');

export const MULTIPLICATION_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['signOnly', 'productDirect', 'patternAcrossZero', 'zeroAndOne', 'minusRole', 'contextRate', 'magnitudeFactor', ...STORY_FAMILIES.multiplication.basic],
  intermediate: [
    ...STORY_FAMILIES.multiplication.intermediate,
    'productRational',
    'missingFactor',
    'missingSign',
    'zeroProductCases',
    'multiFactorsSign',
    'compareProducts',
    'estimateProduct',
    'efficientGrouping',
    'cancelFractions',
    'validRewrite',
    'openProduct',
    'contextRate',
    'magnitudeFactor',
  ],
  advanced: [
    'multiFactorsSign',
    'parityCount',
    'compareProducts',
    'openFourFactors',
    'openSignConstraint',
    'lettersLine',
    'inferSignFacts',
    'statementProduct',
    'counterexample',
    'errorDiagnosis',
    'productRational',
    'openProduct',
    ...STORY_FAMILIES.multiplication.advanced,
  ],
};

/** Direct-answer families for the optional fluency challenge. */
export const FLUENCY_FAMILIES: string[] = ['productDirect', 'zeroAndOne'];

export interface FamilyInfo {
  family: string;
  skill: string;
  response: string;
}

export const FAMILIES: FamilyInfo[] = [
  { family: 'signOnly', skill: 'Sign of a product of two integers (positive, negative or zero)', response: 'choice' },
  { family: 'productDirect', skill: 'Product of two integers, every sign combination', response: 'numeric' },
  { family: 'patternAcrossZero', skill: 'Continue a multiplication pattern across zero', response: 'numeric' },
  { family: 'zeroAndOne', skill: 'Multiplying by 0, 1 and -1', response: 'numeric' },
  { family: 'minusRole', skill: 'Unary minus versus subtraction in products', response: 'choice' },
  { family: 'contextRate', skill: 'Signed rate times duration (temperature, balance, altitude)', response: 'numeric' },
  { family: 'magnitudeFactor', skill: 'Multiplying by a factor whose absolute value is below, equal to or above 1', response: 'choice' },
  { family: 'productRational', skill: 'Products of fractions, decimals and mixed numbers', response: 'numeric' },
  { family: 'missingFactor', skill: 'Missing factor', response: 'numeric' },
  { family: 'missingSign', skill: 'Missing sign of a factor', response: 'choice' },
  { family: 'zeroProductCases', skill: 'Zero products: no, one or many numbers fit', response: 'choice' },
  { family: 'multiFactorsSign', skill: 'Sign of a product of 3-6 factors by parity (zero and +-1 included)', response: 'choice' },
  { family: 'parityCount', skill: 'How many negative factors can there be (several valid answers)', response: 'choice' },
  { family: 'compareProducts', skill: 'Compare products without calculating', response: 'choice' },
  { family: 'estimateProduct', skill: 'Estimate magnitude and choose the plausible product', response: 'choice' },
  { family: 'efficientGrouping', skill: 'Group factors to calculate efficiently', response: 'numeric' },
  { family: 'cancelFractions', skill: 'Strategic cancellation in products of fractions', response: 'numeric' },
  { family: 'validRewrite', skill: 'Valid and invalid rewrites of a product', response: 'choice' },
  { family: 'openProduct', skill: 'Three factors with a given product (open)', response: 'open' },
  { family: 'openFourFactors', skill: 'Four factors with a positive/negative product and sign constraints (open)', response: 'open' },
  { family: 'openSignConstraint', skill: 'Two numbers with a product sign and a sum sign (open)', response: 'open' },
  { family: 'lettersLine', skill: 'Letters on the number line: sign and magnitude relative to +-1', response: 'choice' },
  { family: 'inferSignFacts', skill: 'What sign can the product have, including "cannot determine"', response: 'choice' },
  { family: 'statementProduct', skill: 'Always / sometimes / never true statements about products', response: 'choice' },
  { family: 'counterexample', skill: 'Find a counterexample (open)', response: 'open' },
  { family: 'errorDiagnosis', skill: 'Which sign rule was broken?', response: 'choice' },
  ...storyFamilyInfo('multiplication'),
];

// --- helpers ------------------------------------------------------------------------------------------------------

const prod = (a: Rational, b: Rational, style?: NumberStyle): string => toText(bin('×', num(a, style), num(b, style)));
const magnitude = (random: Random, limit: number): number => randomInt(random, 1, limit);

function productTraps(a: Rational, b: Rational, style: NumberStyle): Trap[] {
  const answer = mul(a, b);
  const sameSign = sign(a) * sign(b) > 0;
  return dedupeTraps(
    [
      { answer: t(neg(answer), style), messageKey: key(sameSign ? 'trap.sameSignPositive' : 'trap.differentSignNegative') },
      { answer: t(abs(answer), style), messageKey: key('trap.differentSignNegative') },
    ].filter((trap) => !(trap.messageKey.endsWith('sameSignPositive') && sign(answer) <= 0)),
    [t(answer, style)],
  );
}

function productSteps(a: Rational, b: Rational): string[] {
  const p = mul(a, b);
  return [`${display(t(abs(a)))} × ${display(t(abs(b)))} = ${display(t(abs(p)))}`, `${prod(a, b)} = ${display(t(p))}`];
}

// --- basic ------------------------------------------------------------------------------------------------------------

function signOnly(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const kind = pickRandom(random, ['pp', 'pn', 'np', 'nn', 'zero'] as const);
  const m = (): number => magnitude(random, 9);
  let a = rat(kind === 'pp' || kind === 'pn' ? m() : -m());
  let b = rat(kind === 'pp' || kind === 'np' ? m() : -m());
  if (kind === 'zero') {
    if (random() < 0.5) a = ZERO;
    else b = ZERO;
  }
  const p = mul(a, b);
  const answer = signWord(p);
  return make(ctx, 'signOnly', {
    promptKey: key('prompt.signOnly'),
    expression: prod(a, b),
    response: { type: 'choice', options: SIGN_OPTIONS, correctIds: [answer] },
    explanationKey: key(`explain.signOnly.${answer}`),
    explanationValues: { a: dsp(a), b: dsp(b) },
    traps: signTraps(
      answer,
      { positive: key(kind === 'zero' ? 'trap.zeroProduct' : 'trap.sameSignPositive'), negative: key(kind === 'nn' ? 'trap.negNegNegative' : 'trap.differentSignNegative'), zero: key('trap.zeroNotZero') },
      SIGN_OPTIONS,
    ),
    answerText: answer,
  });
}

function productDirect(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const limit = difficulty === 'basic' ? 9 : 12;
  const a = signedInt(random, limit, difficulty === 'basic' ? 0 : 10);
  const b = signedInt(random, limit, difficulty === 'basic' ? 0 : 10);
  const p = mul(a, b);
  return make(ctx, 'productDirect', {
    promptKey: key('prompt.productDirect'),
    expression: prod(a, b),
    response: numeric(p, 'auto'),
    explanationKey: key('explain.productDirect'),
    explanationValues: { a: dsp(a), b: dsp(b), answer: dsp(p) },
    steps: productSteps(a, b),
    traps: productTraps(a, b, 'auto'),
    answerText: t(p),
  });
}

function patternAcrossZero(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const m = nonZeroInt(random, 9);
  const asked = pickRandom(random, [0, -1, -2]);
  const rows: string[] = [];
  for (let k = asked + 3; k > asked; k -= 1) rows.push(`${toText(bin('×', num(k), num(m)))} = ${dsp(mul(rat(k), m))}`);
  rows.push(`${toText(bin('×', num(asked), num(m)))} = □`);
  const answer = mul(rat(asked), m);
  return make(ctx, 'patternAcrossZero', {
    promptKey: key('prompt.patternAcrossZero'),
    expression: rows.join('\n'),
    response: numeric(answer, 'auto'),
    explanationKey: key('explain.patternAcrossZero'),
    explanationValues: { m: dsp(m), step: dsp(neg(m)), answer: dsp(answer) },
    steps: [`${dsp(mul(rat(asked + 1), m))} ${sign(neg(m)) < 0 ? '−' : '+'} ${dsp(abs(m))} = ${dsp(answer)}`],
    traps: dedupeTraps(
      [{ answer: t(neg(answer)), messageKey: key('trap.patternSign') }],
      [t(answer)],
    ),
    answerText: t(answer),
  });
}

function zeroAndOne(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const a = nonZeroInt(random, difficulty === 'basic' ? 15 : 99);
  const kind = pickRandom(random, ['times1', 'timesMinus1', 'times0', 'zeroTimes', 'minusOneTimes'] as const);
  const [left, right]: [Rational, Rational] =
    kind === 'times1' ? [a, rat(1)] : kind === 'timesMinus1' ? [a, rat(-1)] : kind === 'times0' ? [a, ZERO] : kind === 'zeroTimes' ? [ZERO, a] : [rat(-1), a];
  const answer = mul(left, right);
  const traps: Trap[] = [];
  if (kind === 'timesMinus1' || kind === 'minusOneTimes') {
    traps.push({ answer: t(a), messageKey: key('trap.minusOneKeeps') }, { answer: '0', messageKey: key('trap.zeroProduct') });
  } else if (kind === 'times0' || kind === 'zeroTimes') {
    traps.push({ answer: t(a), messageKey: key('trap.zeroProduct') }, { answer: t(neg(a)), messageKey: key('trap.zeroProduct') });
  } else {
    traps.push({ answer: t(neg(a)), messageKey: key('trap.oneKeeps') });
  }
  return make(ctx, 'zeroAndOne', {
    promptKey: key('prompt.zeroAndOne'),
    expression: prod(left, right),
    response: numeric(answer, 'auto'),
    explanationKey: key(kind === 'times0' || kind === 'zeroTimes' ? 'explain.zero' : kind === 'times1' ? 'explain.one' : 'explain.minusOne'),
    explanationValues: { a: dsp(a), answer: dsp(answer) },
    traps: dedupeTraps(traps, [t(answer)]),
    answerText: t(answer),
  });
}

function minusRole(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const a = rat(randomInt(random, 2, 9));
  let b = rat(randomInt(random, 2, 9));
  if (eq(a, b)) b = rat(Number(b.n) + 1);
  const asProduct = random() < 0.5;
  const text = (node: Node): string => toText(node);
  if (asProduct) {
    const correct = text(bin('×', num(a), num(neg(b))));
    const wrong = [text(bin('-', num(a), num(b))), text(bin('-', num(a), num(neg(b)))), text(bin('+', num(a), num(neg(b))))];
    return make(ctx, 'minusRole', {
      promptKey: key('prompt.minusRoleProduct'),
      promptValues: { a: dsp(a), b: dsp(b) },
      response: { type: 'choice', options: optionsFromLabels(shuffled([correct, ...wrong], random)), correctIds: [correct] },
      explanationKey: key('explain.minusRoleProduct'),
      explanationValues: { a: dsp(a), b: dsp(b), expr: correct },
      traps: wrong.map((label) => ({ answer: label, messageKey: key('trap.minusRole') })),
      answerText: correct,
    });
  }
  const correct = text(bin('-', num(a), num(b)));
  const wrong = [text(bin('×', num(a), num(neg(b)))), text(bin('×', num(neg(a)), num(b))), text(bin('×', num(neg(a)), num(neg(b))))];
  return make(ctx, 'minusRole', {
    promptKey: key('prompt.minusRoleSubtraction'),
    response: { type: 'choice', options: optionsFromLabels(shuffled([correct, ...wrong], random)), correctIds: [correct] },
    explanationKey: key('explain.minusRoleSubtraction'),
    explanationValues: { expr: correct },
    traps: wrong.map((label) => ({ answer: label, messageKey: key('trap.minusRole') })),
    answerText: correct,
  });
}

function contextRate(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const scenario = pickRandom(random, SCENARIOS);
  const decimal = difficulty !== 'basic' && random() < 0.6;
  const style: NumberStyle = decimal ? 'decimal' : 'auto';
  let rate = decimal ? rat(randomInt(random, 2, 39), 10) : rat(randomInt(random, 2, 9));
  if (decimal && rate.d === 1) rate = rat(rate.n * 10 + 5, 10);
  if (random() < 0.5) rate = neg(rate);
  const time = randomInt(random, 2, 8);
  const answer = mul(rate, rat(time));
  return make(ctx, 'contextRate', {
    promptKey: key(`prompt.contextRate.${scenario}`),
    promptValues: { rate: dsp(rate, style), time },
    expression: prod(rate, rat(time), style),
    response: numeric(answer, style),
    explanationKey: key(sign(rate) < 0 ? 'explain.contextRate.down' : 'explain.contextRate.up'),
    explanationValues: { rate: dsp(rate, style), time, answer: dsp(answer, style), size: dsp(abs(answer), style) },
    traps: dedupeTraps(
      [
        { answer: t(neg(answer), style), messageKey: key('trap.contextSign') },
        { answer: t(abs(answer), style), messageKey: key('trap.contextSign') },
      ].filter((trap) => sign(rate) < 0 || trap.answer !== t(abs(answer), style)),
      [t(answer, style)],
    ),
    answerText: t(answer, style),
  });
}

const FACTORS_BELOW_ONE: Array<[Rational, NumberStyle]> = [
  [rat(1, 2), 'fraction'],
  [rat(-1, 2), 'fraction'],
  [rat(1, 3), 'fraction'],
  [rat(-2, 3), 'fraction'],
  [rat(3, 4), 'fraction'],
  [rat(-1, 4), 'decimal'],
  [rat(1, 10), 'decimal'],
  [rat(-9, 10), 'decimal'],
];
const FACTORS_ABOVE_ONE: Array<[Rational, NumberStyle]> = [
  [rat(2), 'auto'],
  [rat(-3), 'auto'],
  [rat(5, 2), 'decimal'],
  [rat(-3, 2), 'fraction'],
  [rat(4), 'auto'],
  [rat(-12, 10), 'decimal'],
];

function magnitudeFactor(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const bucket = pickRandom(random, ['below', 'equal', 'above'] as const);
  const [a, style] =
    bucket === 'below' ? pickRandom(random, FACTORS_BELOW_ONE) : bucket === 'above' ? pickRandom(random, FACTORS_ABOVE_ONE) : ([rat(random() < 0.5 ? 1 : -1), 'auto'] as [Rational, NumberStyle]);
  const b = nonZeroInt(random, 9);
  const p = mul(a, b);
  const answer = comparisonOf(abs(p), abs(b)) === '<' ? 'smaller' : comparisonOf(abs(p), abs(b)) === '=' ? 'equal' : 'larger';
  return make(ctx, 'magnitudeFactor', {
    promptKey: key('prompt.magnitudeFactor'),
    promptValues: { a: dsp(a, style), b: dsp(b) },
    expression: `${prod(a, b, style)}`,
    response: { type: 'choice', options: MAGNITUDE_OPTIONS, correctIds: [answer] },
    explanationKey: key(`explain.magnitude.${bucket}`),
    explanationValues: { a: dsp(a, style), b: dsp(b), answer: dsp(p, style) },
    traps: MAGNITUDE_OPTIONS.filter((option) => option.id !== answer).map((option) => ({
      answer: option.id,
      messageKey: key(option.id === 'larger' ? 'trap.alwaysBigger' : 'trap.magnitudeGeneric'),
    })),
    answerText: answer,
  });
}

// --- intermediate -----------------------------------------------------------------------------------------------------------

function fractionOperand(random: Random, maxDen: number): Rational {
  let den = randomInt(random, 2, maxDen);
  let numerator = randomInt(random, 1, den * 2 - 1);
  if (numerator % den === 0) numerator += 1;
  if (den === 1) den = 2;
  return rat(random() < 0.5 ? -numerator : numerator, den);
}

function productRational(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const kind = pickRandom(random, difficulty === 'advanced' ? (['fraction', 'mixed', 'decimal', 'mixed'] as const) : (['fraction', 'decimal', 'intFraction', 'mixed'] as const));
  let a: Rational;
  let b: Rational;
  let style: NumberStyle = 'fraction';
  let answerStyle: NumberStyle = 'fraction';
  if (kind === 'decimal') {
    const tenth = (): Rational => {
      let n = randomInt(random, 2, 59);
      if (n % 10 === 0) n += 1;
      return rat(random() < 0.5 ? -n : n, 10);
    };
    a = tenth();
    b = tenth();
    style = 'decimal';
    answerStyle = 'decimal';
  } else if (kind === 'intFraction') {
    a = nonZeroInt(random, 9);
    b = fractionOperand(random, 5);
  } else if (kind === 'mixed') {
    const mixedValue = (): Rational => {
      const whole = randomInt(random, 1, 3);
      const den = randomInt(random, 2, 4);
      const part = randomInt(random, 1, den - 1);
      return rat((random() < 0.5 ? -1 : 1) * (whole * den + part), den);
    };
    a = mixedValue();
    b = mixedValue();
    style = 'mixed';
  } else {
    a = fractionOperand(random, 6);
    b = fractionOperand(random, 6);
  }
  const p = mul(a, b);
  const traps: Trap[] = [{ answer: t(neg(p), answerStyle), messageKey: key('trap.signSlip') }];
  if (kind === 'decimal') {
    traps.push({ answer: t(mul(p, rat(10)), answerStyle), messageKey: key('trap.decimalPlace') }, { answer: t(mul(p, rat(1, 10)), answerStyle), messageKey: key('trap.decimalPlace') });
  }
  return make(ctx, 'productRational', {
    promptKey: key('prompt.productRational'),
    expression: prod(a, b, style),
    response: numeric(p, answerStyle),
    explanationKey: key(kind === 'decimal' ? 'explain.productDecimal' : 'explain.productFraction'),
    explanationValues: { a: dsp(a, style), b: dsp(b, style), answer: dsp(p, answerStyle) },
    steps: [`${prod(a, b, style)} = ${dsp(p, answerStyle)}`],
    traps: dedupeTraps(traps, [t(p, answerStyle)]),
    answerText: t(p, answerStyle),
  });
}

function missingFactor(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const a = nonZeroInt(random, 9);
  const q = nonZeroInt(random, 9);
  const p = mul(a, q);
  const left = random() < 0.5;
  const expression = left ? `${par(a)} × □ = ${dsp(p)}` : `□ × ${par(a)} = ${dsp(p)}`;
  return make(ctx, 'missingFactor', {
    promptKey: key('prompt.missingFactor'),
    expression,
    response: numeric(q, 'auto'),
    explanationKey: key('explain.missingFactor'),
    explanationValues: { a: dsp(a), p: dsp(p), answer: dsp(q) },
    traps: dedupeTraps(
      [
        { answer: t(neg(q)), messageKey: key('trap.signSlip') },
        { answer: t(mul(a, p)), messageKey: key('trap.multipliedAgain') },
      ],
      [t(q)],
    ),
    answerText: t(q),
  });
}

const PLUS_MINUS: ChoiceOption[] = [
  { id: '+', label: '+' },
  { id: '-', label: '−' },
];

function missingSign(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const a = nonZeroInt(random, 9);
  const m = rat(randomInt(random, 2, 9));
  const wantNegative = random() < 0.5;
  const q = wantNegative ? neg(m) : m;
  const p = mul(a, q);
  const answer = wantNegative ? '-' : '+';
  return make(ctx, 'missingSign', {
    promptKey: key('prompt.missingSign'),
    expression: `${par(a)} × (□${dsp(m)}) = ${dsp(p)}`,
    response: { type: 'choice', options: PLUS_MINUS, correctIds: [answer] },
    explanationKey: key('explain.missingSign'),
    explanationValues: { a: dsp(a), p: dsp(p), answer: wantNegative ? '−' : '+' },
    traps: [{ answer: wantNegative ? '+' : '-', messageKey: key('trap.missingSign') }],
    answerText: answer,
  });
}

function zeroProductCases(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const kind = pickRandom(random, ['many', 'none', 'one'] as const);
  const k = nonZeroInt(random, 9);
  const expression = kind === 'many' ? `0 × □ = 0` : kind === 'none' ? `0 × □ = ${dsp(k)}` : `${par(k)} × □ = 0`;
  return make(ctx, 'zeroProductCases', {
    promptKey: key('prompt.zeroProductCases'),
    expression,
    response: { type: 'choice', options: COUNT_OPTIONS, correctIds: [kind] },
    explanationKey: key(`explain.zeroCases.${kind}`),
    explanationValues: { k: dsp(k) },
    traps: COUNT_OPTIONS.filter((option) => option.id !== kind).map((option) => ({ answer: option.id, messageKey: key(`trap.zeroCases.${option.id}`) })),
    answerText: kind,
  });
}

/** `n` nonzero factors with the requested number of negatives, in random order. */
function factorsWith(random: Random, count: number, negatives: number, allowOnes: boolean): Rational[] {
  const out: Rational[] = [];
  for (let i = 0; i < count; i += 1) {
    const m = allowOnes && random() < 0.3 ? 1 : randomInt(random, 2, 9);
    out.push(rat(i < negatives ? -m : m));
  }
  return shuffled(out, random);
}

function multiFactorsSign(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const advanced = difficulty === 'advanced';
  const count = advanced ? randomInt(random, 5, 6) : randomInt(random, 3, 4);
  const withZero = advanced && random() < 0.25;
  const negatives = randomInt(random, 0, count - (withZero ? 1 : 0));
  const factors = factorsWith(random, count, negatives, advanced);
  if (withZero) factors[randomInt(random, 0, count - 1)] = ZERO;
  const negativeCount = factors.filter((factor) => sign(factor) < 0).length;
  const product = factors.reduce((total, factor) => mul(total, factor), rat(1));
  const answer = signWord(product);
  const explanation = withZero ? 'zero' : negativeCount % 2 === 0 ? 'even' : 'odd';
  return make(ctx, 'multiFactorsSign', {
    promptKey: key('prompt.multiFactorsSign'),
    expression: toText(times(...factors.map((factor) => num(factor)))),
    response: { type: 'choice', options: SIGN_OPTIONS, correctIds: [answer] },
    explanationKey: key(`explain.signCount.${explanation}`),
    explanationValues: { count: negativeCount },
    traps: signTraps(answer, { positive: key('trap.parityPositive'), negative: key('trap.parityNegative'), zero: key('trap.zeroNotZero') }, SIGN_OPTIONS),
    answerText: answer,
  });
}

function parityCount(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const n = randomInt(random, 4, 7);
  const positive = random() < 0.5;
  const parityOk = (count: number): boolean => (count % 2 === 0) === positive;
  const all = Array.from({ length: n + 1 }, (_, count) => count);
  const good = shuffled(all.filter(parityOk), random).slice(0, 2);
  const bad = shuffled(all.filter((count) => !parityOk(count)), random).slice(0, 2);
  const options = optionsFromLabels(shuffled([...good, ...bad].map(String), random));
  return make(ctx, 'parityCount', {
    promptKey: key(positive ? 'prompt.parityPositive' : 'prompt.parityNegative'),
    promptValues: { n },
    response: { type: 'choice', options, correctIds: good.map(String) },
    explanationKey: key(positive ? 'explain.parityPositive' : 'explain.parityNegative'),
    explanationValues: { n },
    traps: bad.map((count) => ({ answer: String(count), messageKey: key('trap.parityCount') })),
    answerText: good.map(String).join(', '),
  });
}

function compareProducts(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const style = pickRandom(random, ['near', 'near', 'near', 'signs', 'mirror'] as const);
  const big = difficulty === 'advanced';
  const k = rat(big ? randomInt(random, 101, 199) : randomInt(random, 2, 9));
  const kSign = random() < 0.5 ? -1 : 1;
  const xSign = random() < 0.5 ? -1 : 1;
  const x = rat(big ? randomInt(random, 21, 98) : randomInt(random, 11, 49));
  const y = rat(Number(x.n) + (random() < 0.5 ? 1 : -1));
  let left: [Rational, Rational];
  let right: [Rational, Rational];
  if (style === 'near') {
    left = [rat(xSign * Number(x.n)), rat(kSign * Number(k.n))];
    right = [rat(xSign * Number(y.n)), rat(kSign * Number(k.n))];
  } else if (style === 'signs') {
    left = [rat(Number(x.n)), rat(kSign * Number(k.n))];
    right = [rat(-Number(y.n)), rat(kSign * Number(k.n))];
  } else {
    left = [rat(Number(x.n)), rat(-Number(k.n))];
    right = [rat(-Number(x.n)), rat(Number(k.n))];
  }
  const l = mul(left[0], left[1]);
  const r = mul(right[0], right[1]);
  const answer = comparisonOf(l, r);
  return make(ctx, 'compareProducts', {
    promptKey: key('prompt.compareProducts'),
    expression: `${prod(left[0], left[1])} □ ${prod(right[0], right[1])}`,
    response: { type: 'choice', options: COMPARISON_OPTIONS, correctIds: [answer] },
    explanationKey: key(style === 'near' ? (kSign < 0 ? 'explain.compareNear.negative' : 'explain.compareNear.positive') : style === 'signs' ? 'explain.compareSigns' : 'explain.compareMirror'),
    explanationValues: { left: dsp(l), right: dsp(r) },
    traps: COMPARISON_OPTIONS.filter((option) => option.id !== answer).map((option) => ({
      answer: option.id,
      messageKey: key(style === 'near' && kSign < 0 && option.id === (answer === '<' ? '>' : '<') ? 'trap.negativeFlips' : 'trap.compareGeneric'),
    })),
    answerText: answer,
  });
}

function estimateProduct(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const wholeA = randomInt(random, 3, 9);
  const wholeB = randomInt(random, 3, 9);
  const a = rat(wholeA * 10 + randomInt(random, 1, 9), 10);
  const b = rat(wholeB * 10 + randomInt(random, 1, 9), 10);
  const aNeg = random() < 0.5;
  const bNeg = random() < 0.5;
  const left = aNeg ? neg(a) : a;
  const right = bNeg ? neg(b) : b;
  const p = mul(left, right);
  const rounded = Math.round(Math.abs(Number(p.n) / Number(p.d)) / 5) * 5;
  const estimate = rat(sign(p) * rounded);
  const wrong = [neg(estimate), mul(estimate, rat(10)), mul(estimate, rat(1, 10))];
  const options = optionsFromLabels(shuffled([estimate, ...wrong].map((value) => t(value)), random));
  return make(ctx, 'estimateProduct', {
    promptKey: key('prompt.estimateProduct'),
    expression: prod(left, right, 'decimal'),
    response: { type: 'choice', options, correctIds: [t(estimate)] },
    explanationKey: key('explain.estimateProduct'),
    explanationValues: { a: dsp(left, 'decimal'), b: dsp(right, 'decimal'), estimate: dsp(estimate), exact: dsp(p, 'decimal') },
    traps: [
      { answer: t(wrong[0]), messageKey: key('trap.estimateSign') },
      { answer: t(wrong[1]), messageKey: key('trap.estimateMagnitude') },
      { answer: t(wrong[2]), messageKey: key('trap.estimateMagnitude') },
    ],
    answerText: t(estimate),
  });
}

const GROUPING_PAIRS: Array<[number, number]> = [
  [4, 25],
  [2, 50],
  [5, 20],
  [8, 125],
  [4, 75],
  [20, 5],
];

function efficientGrouping(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const [p1, p2] = pickRandom(random, GROUPING_PAIRS);
  const middle = nonZeroInt(random, 19);
  const factors = [rat(random() < 0.3 ? -p1 : p1), middle, rat(p2)];
  const order = random() < 0.5 ? [0, 1, 2] : [2, 1, 0];
  const shown = order.map((index) => factors[index]);
  const answer = factors.reduce((total, factor) => mul(total, factor), rat(1));
  const paired = mul(factors[0], factors[2]);
  return make(ctx, 'efficientGrouping', {
    promptKey: key('prompt.efficientGrouping'),
    expression: toText(times(...shown.map((factor) => num(factor)))),
    response: numeric(answer, 'auto'),
    explanationKey: key('explain.efficientGrouping'),
    explanationValues: { pair: dsp(paired), answer: dsp(answer) },
    steps: [`${prod(factors[0], factors[2])} = ${dsp(paired)}`, `${prod(paired, middle)} = ${dsp(answer)}`],
    traps: dedupeTraps([{ answer: t(neg(answer)), messageKey: key('trap.signSlip') }], [t(answer)]),
    answerText: t(answer),
  });
}

function gcd(a: number, b: number): number {
  return b === 0 ? Math.abs(a) : gcd(b, a % b);
}

function cancelFractions(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  let a = rat(1);
  let b = rat(1);
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const n1 = randomInt(random, 1, 9);
    const d1 = randomInt(random, 2, 12);
    const n2 = randomInt(random, 1, 12);
    const d2 = randomInt(random, 2, 12);
    if (gcd(n1, d2) === 1 && gcd(n2, d1) === 1) continue;
    if (gcd(n1, d1) !== 1 || gcd(n2, d2) !== 1) continue;
    a = rat(random() < 0.5 ? -n1 : n1, d1);
    b = rat(random() < 0.5 ? -n2 : n2, d2);
    break;
  }
  const p = mul(a, b);
  return make(ctx, 'cancelFractions', {
    promptKey: key('prompt.cancelFractions'),
    expression: prod(a, b, 'fraction'),
    response: numeric(p, 'fraction'),
    explanationKey: key('explain.cancelFractions'),
    explanationValues: { a: dsp(a, 'fraction'), b: dsp(b, 'fraction'), answer: dsp(p, 'fraction') },
    steps: [`${prod(a, b, 'fraction')} = ${dsp(p, 'fraction')}`],
    traps: dedupeTraps([{ answer: t(neg(p), 'fraction'), messageKey: key('trap.signSlip') }], [t(p, 'fraction')]),
    answerText: t(p, 'fraction'),
  });
}

function validRewrite(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const a = nonZeroInt(random, 9);
    const b = nonZeroInt(random, 9);
    const c = nonZeroInt(random, 9);
    const A = num(a);
    const B = num(b);
    const C = num(c);
    const original = times(A, B, C);
    const valid = [
      times(C, A, B),
      bin('×', grp(bin('×', A, C)), B),
      bin('×', A, grp(bin('×', B, C))),
      times(num(neg(a)), num(neg(b)), C),
      times(B, C, A),
    ];
    const invalid = [times(num(neg(a)), B, C), times(A, B, num(neg(c))), bin('+', bin('×', A, B), C), bin('-', bin('×', A, B), C)];
    const wrong = invalid[randomInt(random, 0, invalid.length - 1)];
    const target = evaluate(original);
    const wrongValue = evaluate(wrong);
    if (isUndefined(target) || isUndefined(wrongValue) || eq(target, wrongValue)) continue;
    const chosen = shuffled(valid, random).slice(0, 3);
    if (!chosen.every((node) => { const v = evaluate(node); return !isUndefined(v) && eq(v, target); })) continue;
    const labels = [...chosen.map((node) => toText(node)), toText(wrong)];
    if (new Set(labels).size !== 4) continue;
    return make(ctx, 'validRewrite', {
      promptKey: key('prompt.validRewrite'),
      expression: toText(original),
      response: { type: 'choice', options: optionsFromLabels(shuffled(labels, random)), correctIds: [toText(wrong)] },
      explanationKey: key('explain.validRewrite'),
      explanationValues: { wrong: toText(wrong) },
      traps: chosen.map((node) => ({ answer: toText(node), messageKey: key('trap.validRewrite') })),
      answerText: toText(wrong),
    });
  }
  throw new Error('could not build a rewrite question');
}

const THREE_FACTOR_TARGETS: Array<[number, number[]]> = [
  [-24, [-2, 3, 4]],
  [-12, [2, -3, 2]],
  [-30, [-5, 3, 2]],
  [18, [-3, -2, 3]],
  [-36, [4, -3, 3]],
  [24, [-2, -3, 4]],
  [-20, [2, 5, -2]],
];

function openProduct(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const [target, example] = pickRandom(random, THREE_FACTOR_TARGETS);
  const targetValue = rat(target);
  const integerNonzero = { kind: 'all' as const, of: [{ kind: 'integer' as const }, NONZERO] };
  return make(ctx, 'openProduct', {
    promptKey: key('prompt.openProduct'),
    promptValues: { target: dsp(targetValue) },
    expression: `a × b × c = ${dsp(targetValue)}`,
    response: {
      type: 'open',
      vars: ['a', 'b', 'c'],
      domains: [integerNonzero, integerNonzero, integerNonzero],
      holds: true,
      conditions: [cond(times(vr('a'), vr('b'), vr('c')), '=', num(targetValue))],
      style: 'auto',
      example: example.map((value) => rat(value)),
    },
    explanationKey: key('explain.openProduct'),
    explanationValues: { target: dsp(targetValue), example: display(example.map((value) => dsp(rat(value))).join(' × ')) },
    answerText: display(example.map((value) => dsp(rat(value))).join(' × ')),
  });
}

// --- advanced --------------------------------------------------------------------------------------------------------------

function openFourFactors(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const positive = random() < 0.5;
  const integerNonzero = { kind: 'all' as const, of: [{ kind: 'integer' as const }, NONZERO] };
  let example: Rational[] = [];
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const picks = shuffled([-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6], random).slice(0, 4);
    const negatives = picks.filter((value) => value < 0).length;
    if (positive ? negatives % 2 === 0 && negatives >= 2 : negatives % 2 === 1 && negatives <= 3) {
      example = picks.map((value) => rat(value));
      break;
    }
  }
  if (example.length === 0) example = positive ? [rat(-1), rat(-2), rat(3), rat(4)] : [rat(-1), rat(2), rat(3), rat(4)];
  return make(ctx, 'openFourFactors', {
    promptKey: key(positive ? 'prompt.openFourPositive' : 'prompt.openFourNegative'),
    expression: positive ? 'a × b × c × d > 0' : 'a × b × c × d < 0',
    response: {
      type: 'open',
      vars: ['a', 'b', 'c', 'd'],
      domains: [integerNonzero, integerNonzero, integerNonzero, integerNonzero],
      distinct: true,
      negatives: positive ? { min: 1 } : { min: 1, max: 3 },
      holds: true,
      conditions: [cond(times(vr('a'), vr('b'), vr('c'), vr('d')), positive ? '>' : '<', num(0))],
      style: 'auto',
      example,
    },
    explanationKey: key(positive ? 'explain.openFourPositive' : 'explain.openFourNegative'),
    explanationValues: { example: display(example.map((value) => dsp(value)).join(', ')) },
    answerText: display(example.map((value) => dsp(value)).join(', ')),
  });
}

const SIGN_CONSTRAINTS: Array<{ id: string; product: '>' | '<' | '='; sum: '>' | '<' | '='; example: [number, number] }> = [
  { id: 'bothNegative', product: '>', sum: '<', example: [-2, -5] },
  { id: 'bothPositive', product: '>', sum: '>', example: [2, 5] },
  { id: 'negativeSmaller', product: '<', sum: '>', example: [-2, 5] },
  { id: 'negativeLarger', product: '<', sum: '<', example: [2, -5] },
  { id: 'opposites', product: '<', sum: '=', example: [-3, 3] },
];

function openSignConstraint(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const spec = pickRandom(random, SIGN_CONSTRAINTS);
  const example = spec.example.map((value) => rat(value));
  const mulNode = bin('×', vr('a'), vr('b'));
  const sumNode = bin('+', vr('a'), vr('b'));
  return make(ctx, 'openSignConstraint', {
    promptKey: key('prompt.openSignConstraint'),
    expression: `a × b ${spec.product} 0   ·   a + b ${spec.sum} 0`,
    response: {
      type: 'open',
      vars: ['a', 'b'],
      holds: true,
      conditions: [cond(mulNode, spec.product, num(0)), cond(sumNode, spec.sum, num(0))],
      style: 'auto',
      example,
    },
    explanationKey: key(`explain.openSign.${spec.id}`),
    explanationValues: { example: display(example.map((value) => dsp(value)).join(', ')) },
    answerText: display(example.map((value) => dsp(value)).join(', ')),
  });
}

function lettersLine(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  if (random() < 0.5) {
    const letters = ['A', 'B', 'C'];
    const count = random() < 0.5 ? 2 : 3;
    const positions = shuffled([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5], random).slice(0, 3);
    const asked = letters.slice(0, count);
    const product = asked.reduce((total, _l, index) => total * Math.sign(positions[index]), 1);
    const answer = product > 0 ? 'positive' : 'negative';
    return make(ctx, 'lettersLine', {
      promptKey: key('prompt.lettersSign'),
      expression: asked.join(' × '),
      line: {
        scale: makeScale(-6, 6, 1),
        labels: { kind: 'some', indices: [] },
        forceZeroLabel: false,
        showTicks: false,
        points: [{ id: 'zero', value: rat(0), label: '0' }, ...letters.map((letter, index) => ({ id: letter, value: rat(positions[index]), label: letter }))],
      },
      response: { type: 'choice', options: SIGN_OPTIONS.filter((option) => option.id !== 'zero'), correctIds: [answer] },
      explanationKey: key('explain.lettersSign'),
      explanationValues: { count: asked.filter((_l, index) => positions[index] < 0).length },
      traps: [{ answer: answer === 'positive' ? 'negative' : 'positive', messageKey: key('trap.parityGeneric') }],
      answerText: answer,
    });
  }
  const a = rat(pickRandom(random, [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]), 2);
  const answer = cmp(abs(a), rat(1)) < 0 ? 'smaller' : cmp(abs(a), rat(1)) === 0 ? 'equal' : 'larger';
  const b = rat(pickRandom(random, [-5, -4, -3, 3, 4, 5].filter((twice) => !eq(rat(twice, 2), a))), 2);
  return make(ctx, 'lettersLine', {
    promptKey: key('prompt.lettersMagnitude'),
    expression: '|A × B| □ |B|',
    line: {
      scale: makeScale(-3, 3, rat(1, 2)),
      labels: { kind: 'some', indices: [4, 6, 8] },
      forceZeroLabel: true,
      points: [
        { id: 'A', value: a, label: 'A' },
        { id: 'B', value: b, label: 'B' },
      ],
    },
    response: { type: 'choice', options: MAGNITUDE_OPTIONS, correctIds: [answer] },
    explanationKey: key(`explain.lettersMagnitude.${answer}`),
    explanationValues: { a: dsp(a, 'decimal') },
    traps: MAGNITUDE_OPTIONS.filter((option) => option.id !== answer).map((option) => ({ answer: option.id, messageKey: key(option.id === 'larger' ? 'trap.alwaysBigger' : 'trap.magnitudeGeneric') })),
    answerText: answer,
  });
}

const SIGN_POOLS = {
  vars: ['a', 'b', 'c'],
  expressions: [
    bin('×', vr('a'), vr('b')),
    bin('×', bin('×', vr('a'), vr('b')), vr('c')),
    bin('×', bin('×', vr('a'), vr('a')), vr('b')),
    bin('×', vr('a'), bin('×', vr('b'), vr('b'))),
  ],
  facts: [
    factOf.negative('a'),
    factOf.positive('a'),
    factOf.negative('b'),
    factOf.positive('b'),
    factOf.positive('c'),
    factOf.negative('c'),
    factOf.nonzero('a'),
    factOf.nonzero('b'),
    factOf.zero('a'),
    factOf.less('a', 'b'),
    factOf.absLess('a', 'b'),
  ],
};

function inferSignFacts(ctx: Ctx): SignedQuestion {
  // A signed-product question over two or three unknowns; the expression pool already mixes products of two and three.
  const pools = { ...SIGN_POOLS, vars: ['a', 'b', 'c'] };
  return make(ctx, 'inferSignFacts', inferSignBody(ctx, pools, ctx.random() < 0.5));
}

const stmt = (vars: string[], domains: Statement['domains'], condition: Statement['condition']): Statement => ({ vars, domains, condition });
const a = vr('a');
const b = vr('b');
const c = vr('c');
const ab = bin('×', a, b);

export const PRODUCT_STATEMENTS: Statement[] = [
  stmt(['a', 'b'], [NEGATIVE, NEGATIVE], cond(ab, '>', num(0))),
  stmt(['a', 'b'], [NEGATIVE, POSITIVE], cond(ab, '>', num(0))),
  stmt(['a', 'b'], [NEGATIVE, { kind: 'sign', sign: 'nonnegative' }], cond(ab, '<', num(0))),
  stmt(['a', 'b'], [NEGATIVE, NONZERO], cond(ab, '>', num(0))),
  stmt(['a', 'b'], [NONZERO, NONZERO], cond(ab, '=', num(0))),
  stmt(['a', 'b'], [], cond(ab, '=', num(0))),
  stmt(['a', 'b'], [], cond(ab, '=', bin('×', b, a))),
  stmt(['a'], [], cond(bin('×', a, a), '>=', num(0))),
  stmt(['a', 'b'], [POSITIVE, { kind: 'absGreater', bound: rat(1) }], cond(ab, '>', a)),
  stmt(['a', 'b'], [POSITIVE, { kind: 'sign', sign: 'positive' }], cond(ab, '>', a)),
  stmt(['a', 'b'], [NEGATIVE, { kind: 'absGreater', bound: rat(1) }], cond(ab, '>', a)),
  stmt(['a', 'b'], [{ kind: 'absLess', bound: rat(1) }, NONZERO], cond(absN(ab), '<', absN(b))),
  stmt(['a', 'b'], [{ kind: 'absGreater', bound: rat(1) }, NONZERO], cond(absN(ab), '>', absN(b))),
  stmt(['a', 'b'], [{ kind: 'equals', values: [rat(1)] }], cond(ab, '=', b)),
  stmt(['a', 'b', 'c'], [NEGATIVE, NEGATIVE, NEGATIVE], cond(times(a, b, c), '<', num(0))),
  stmt(['a', 'b', 'c'], [NEGATIVE, NEGATIVE], cond(times(a, b, c), '>', num(0))),
  stmt(['a', 'b'], [{ kind: 'equals', values: [rat(-1)] }], cond(ab, '=', neg1(b))),
];

function neg1(node: Node): Node {
  return { kind: 'neg', arg: node };
}

function statementProduct(ctx: Ctx): SignedQuestion {
  const wanted = pickRandom(ctx.random, ['always', 'sometimes', 'never', 'always'] as Verdict[]);
  return make(ctx, 'statementProduct', statementBody(ctx, PRODUCT_STATEMENTS, wanted));
}

function counterexample(ctx: Ctx): SignedQuestion {
  return make(ctx, 'counterexample', counterexampleBody(ctx, PRODUCT_STATEMENTS));
}

const MISTAKES = [
  { id: 'negNeg', claim: (x: number, y: number): [string, number] => [`${par(rat(-x))} × ${par(rat(-y))}`, -x * y] },
  { id: 'zero', claim: (x: number, y: number): [string, number] => [`${par(rat(-x))} × 0 × ${y}`, x] },
  { id: 'minusOne', claim: (x: number): [string, number] => [`${par(rat(-1))} × ${par(rat(x))}`, x] },
  { id: 'parity', claim: (x: number, y: number): [string, number] => [`${par(rat(-x))} × ${par(rat(-y))} × ${par(rat(-2))}`, x * y * 2] },
] as const;

function errorDiagnosis(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const mistake = pickRandom(random, MISTAKES);
  const x = randomInt(random, 2, 9);
  const y = randomInt(random, 2, 9);
  const [left, claimed] = mistake.claim(x, y);
  const options: ChoiceOption[] = ['negNeg', 'zero', 'minusOne', 'parity'].map((id) => ({ id, labelKey: key(`option.mistake.${id}`) }));
  const trueValue = mistake.id === 'negNeg' ? x * y : mistake.id === 'zero' ? 0 : mistake.id === 'minusOne' ? -x : -(x * y * 2);
  return make(ctx, 'errorDiagnosis', {
    promptKey: key('prompt.errorDiagnosis'),
    expression: `${display(left)} = ${display(String(claimed))}`,
    response: { type: 'choice', options, correctIds: [mistake.id] },
    explanationKey: key(`explain.mistake.${mistake.id}`),
    explanationValues: { claimed: display(String(claimed)), correct: display(String(trueValue)) },
    traps: options.filter((option) => option.id !== mistake.id).map((option) => ({ answer: option.id, messageKey: key('trap.mistakeOther') })),
    answerText: mistake.id,
  });
}

// --- dispatch ----------------------------------------------------------------------------------------------------------

const BUILDERS: Record<string, (ctx: Ctx) => SignedQuestion> = {
  signOnly,
  productDirect,
  patternAcrossZero,
  zeroAndOne,
  minusRole,
  contextRate,
  magnitudeFactor,
  productRational,
  missingFactor,
  missingSign,
  zeroProductCases,
  multiFactorsSign,
  parityCount,
  compareProducts,
  estimateProduct,
  efficientGrouping,
  cancelFractions,
  validRewrite,
  openProduct,
  openFourFactors,
  openSignConstraint,
  lettersLine,
  inferSignFacts,
  statementProduct,
  counterexample,
  errorDiagnosis,
  ...storyBuilders('multiplication'),
};

export function buildMultiplicationQuestion(input: { family: string; difficulty: SignedDifficulty; random: Random; id: string }): SignedQuestion {
  const builder = BUILDERS[input.family];
  if (!builder) throw new Error(`unknown multiplication family ${input.family}`);
  return builder({ random: input.random, difficulty: input.difficulty, id: input.id });
}

export function generateMultiplicationQuestions(input: { difficulty: SignedDifficulty; count: number; seed?: number; mode?: TrainingMode }) {
  const { difficulty, count, mode } = input;
  const seed = input.seed ?? newSeed();
  const families = mode === 'challenge' ? FLUENCY_FAMILIES : MULTIPLICATION_FAMILIES[difficulty];
  const offset = seed % families.length;
  return buildSession(count, seed, (index, random) => {
    const family = familyForIndex(families, index, random, offset);
    const id = `multiplication-${difficulty}-${index}-${family}-${randomInt(random, 0, 99999)}`;
    return buildMultiplicationQuestion({ family, difficulty, random, id });
  });
}

export const multiplicationActivity = defineSignedActivity({
  id: 'signedMultiplication',
  i18nPrefix: PREFIX,
  rulesVersion: 1,
  fluency: true,
  generate: generateMultiplicationQuestions,
});

export { SIGN_OPTIONS_UNKNOWN };
