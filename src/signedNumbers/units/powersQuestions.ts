/**
 * Powers (Grade 7 chapter 14): natural exponents only. A power is repeated
 * multiplication, the exponent counts the factors; `3^4` is not `3 × 4`;
 * `(−3)²` is not `−3²`; the sign of a power of a negative base follows the
 * parity of the exponent. Exponent laws, zero and negative exponents are not
 * taught here (they belong to later grades).
 *
 * Every answer is decided on exact rationals (see ../rational.ts and the
 * typed tree in ../exprTree.ts). Statements about unknown numbers are decided
 * by enumeration, never by a hand-written verdict.
 */
import { eq, neg, powRational, rat, type NumberStyle, type Rational } from '../rational';
import { chain, display, evaluate, grp, isUndefined, neg1, num, pw, toText, vr, bin, fr, type Node, type Op } from '../exprTree';
import { traceLines } from './mulDivKit';
import { encodeSet, NO_SOLUTION, type Constraint, type SignedDifficulty, type SignedQuestion, type Trap } from '../question';
import { buildSession, COMPARISON_OPTIONS, defineSignedActivity, familyForIndex, newSeed, pickRandom, randomInt, shuffle, type Random } from '../generatorKit';
import type { TrainingMode } from '../../types/training';
import {
  NEGATIVE,
  POSITIVE,
  SIGN_OPTIONS,
  cond,
  dedupeTraps,
  dsp,
  factOf,
  factory,
  inferSignBody,
  numeric,
  signWord,
  statementBody,
  counterexampleBody,
  t,
  type Body,
  type Ctx,
  type Fact,
  type Statement,
} from './mulDivKit';
import { compareValues, integerBases, keyOptions, magnitudeAtMost, mathOptions, minusPower, pickOpQuestion, power, prose, proseOf, trapsFor } from './powersKit';
import { wellBehaved } from './precedenceKit';

const PREFIX = 'signedFoundation.powers';
const key = (name: string): string => `${PREFIX}.${name}`;
const make = factory('powers');

export const POWERS_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['readPower', 'toPower', 'expandPower', 'squareArea', 'evalNatural', 'evalNegBase', 'negVsBase', 'powerNextOp'],
  intermediate: [
    'toPower',
    'evalNatural',
    'evalFraction',
    'evalDecimal',
    'zeroOne',
    'parity',
    'negVsBase',
    'compareBase',
    'missingBase',
    'missingExponent',
    'erroneousExpansion',
    'constructPower',
    'solutionCount',
    'contextGrowth',
    'areaScale',
    'powerOrder',
    'powerNextOp',
    'powerStepSolve',
  ],
  advanced: [
    'compareBase',
    'missingBase',
    'solutionCount',
    'constructPower',
    'erroneousExpansion',
    'errorDiagnose',
    'statement',
    'counterexample',
    'inferSign',
    'growthKind',
    'growthCompare',
    'powerOrder',
    'powerStepSolve',
    'powerFractionBar',
  ],
};

/** Direct-answer families for the optional fluency challenge. */
export const FLUENCY_FAMILIES: string[] = ['evalNatural', 'evalNegBase', 'negVsBase'];

export interface FamilyInfo {
  family: string;
  skill: string;
  response: string;
}

export const FAMILIES: FamilyInfo[] = [
  { family: 'readPower', skill: 'Read a power: which number is the base, which is the exponent', response: 'choice' },
  { family: 'toPower', skill: 'Write a repeated product as a power (3 × 3 × 3 × 3 = 3^4, not 3 × 4)', response: 'choice' },
  { family: 'expandPower', skill: 'Write a power as a repeated product', response: 'choice' },
  { family: 'squareArea', skill: 'Square-area introduction: the area of a square is side × side = side²', response: 'numeric' },
  { family: 'evalNatural', skill: 'Evaluate a power of a natural number', response: 'numeric' },
  { family: 'evalNegBase', skill: 'Evaluate a power of a negative base: the sign follows the parity of the exponent', response: 'numeric' },
  { family: 'negVsBase', skill: '(−3)² against −3²: the bracket decides what is raised to the power', response: 'numeric' },
  { family: 'powerNextOp', skill: 'Which operation comes first when a power is in the expression', response: 'pickOp' },
  { family: 'evalFraction', skill: 'Evaluate a power of a signed fraction', response: 'numeric' },
  { family: 'evalDecimal', skill: 'Evaluate a power of a signed decimal', response: 'numeric' },
  { family: 'zeroOne', skill: 'Powers of 0, 1 and −1', response: 'numeric' },
  { family: 'parity', skill: 'The sign of a power of a negative base, without calculating', response: 'choice' },
  { family: 'compareBase', skill: 'Compare powers without calculating: base above or below 1, same base or same exponent, sign and size', response: 'choice' },
  { family: 'missingBase', skill: 'Find every base that fits (x² = 25 has two integer solutions, x³ = −27 has one), with the domain stated', response: 'set' },
  { family: 'missingExponent', skill: 'Find the missing natural exponent', response: 'numeric' },
  { family: 'erroneousExpansion', skill: 'Spot the wrong (or the right) expansion of a power', response: 'choice' },
  { family: 'constructPower', skill: 'Write one number as different powers (open: every valid pair accepted)', response: 'open' },
  { family: 'solutionCount', skill: 'How many whole numbers satisfy x^n = a (none, one, two)', response: 'choice' },
  { family: 'contextGrowth', skill: 'Repeated growth, doubling and the chessboard story', response: 'numeric' },
  { family: 'areaScale', skill: 'What happens to the area when the side grows', response: 'numeric' },
  { family: 'powerOrder', skill: 'Order of operations with powers: powers before × ÷ before + −, a minus in front of a power', response: 'numeric' },
  { family: 'powerStepSolve', skill: 'Interactive step-by-step solver with powers', response: 'solve' },
  { family: 'powerFractionBar', skill: 'Powers inside a fraction bar', response: 'solve' },
  { family: 'errorDiagnose', skill: 'Diagnose the idea behind a wrong calculation with powers', response: 'choice' },
  { family: 'statement', skill: 'Always, sometimes or never true: statements about powers (counterexamples to "a power always grows")', response: 'choice' },
  { family: 'counterexample', skill: 'Find a counterexample to a false statement about powers (open)', response: 'open' },
  { family: 'inferSign', skill: 'What can we say about a number from facts about its powers, including "cannot be determined"', response: 'choice' },
  { family: 'growthKind', skill: 'Adding the same number or multiplying by the same number: which growth is it', response: 'choice' },
  { family: 'growthCompare', skill: 'Repeated multiplication against repeated addition', response: 'choice' },
];

const valueOf = (tree: Node): Rational => {
  const value = evaluate(tree);
  if (isUndefined(value)) throw new Error('unexpected undefined');
  return value;
};

const product = (factor: Node, count: number): Node => chain(factor, Array.from({ length: count - 1 }, () => ['×', factor] as [Op, Node]));
const withTree = (tree: Node) => ({ tree, expression: toText(tree) });
const ints = (random: Random, min: number, max: number) => randomInt(random, min, max);

// --- reading and writing powers (basic) ---------------------------------------------------------------------

function readPower(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const base = ints(random, 2, 9);
  let exp = ints(random, 2, 6);
  if (exp === base) exp += 1;
  const askBase = random() < 0.5;
  const tree = power(base, exp);
  const correct = askBase ? base : exp;
  const options = mathOptions([...new Set([base, exp, base * exp, base ** exp > 99 ? exp + base : base ** exp])].map(String)).slice(0, 4);
  return make(ctx, 'readPower', {
    promptKey: key(askBase ? 'prompt.readBase' : 'prompt.readExponent'),
    promptValues: { expr: prose(toText(tree)) },
    ...withTree(tree),
    response: { type: 'choice', options, correctIds: [String(correct)] },
    explanationKey: key('explain.readPower'),
    explanationValues: { base, exp, expr: prose(toText(tree)) },
    traps: trapsFor(options, [String(correct)], (id) => key(Number(id) === (askBase ? exp : base) ? (askBase ? 'trap.exponentNotBase' : 'trap.baseNotExponent') : 'trap.notInPower')),
    answerText: String(correct),
  });
}

/** `b × b × … × b` (e factors) and what it equals. */
function powerFormChoice(ctx: Ctx, toPowerForm: boolean): SignedQuestion {
  const { random, difficulty } = ctx;
  const negative = difficulty !== 'basic' && random() < 0.5;
  const base = ints(random, 2, toPowerForm ? 9 : 5);
  let exp = ints(random, 2, toPowerForm ? 5 : 4);
  if (exp === base) exp = exp === 2 ? 3 : exp - 1;
  const factor = num(negative ? -base : base);
  const given = toPowerForm ? product(factor, exp) : power(negative ? -base : base, exp);
  const right = toPowerForm ? power(negative ? -base : base, exp) : product(factor, exp);
  const wrong: Array<{ tree: Node; key: string }> = toPowerForm
    ? negative
      ? [
          { tree: minusPower(base, exp), key: 'trap.bracketMissing' },
          { tree: power(base, exp), key: 'trap.lostSign' },
          { tree: bin('×', num(-base), num(exp)), key: 'trap.multipliedInstead' },
        ]
      : [
          { tree: power(exp, base), key: 'trap.swapped' },
          { tree: bin('×', num(base), num(exp)), key: 'trap.multipliedInstead' },
          { tree: power(base, exp + 1), key: 'trap.countOff' },
        ]
    : negative
      ? [
          { tree: neg1(grp(product(num(base), exp))), key: 'trap.bracketMissing' },
          { tree: bin('×', num(-base), num(exp)), key: 'trap.multipliedInstead' },
          { tree: product(factor, exp + 1), key: 'trap.countOff' },
        ]
      : [
          { tree: bin('×', num(base), num(exp)), key: 'trap.multipliedInstead' },
          { tree: product(num(exp), base), key: 'trap.swapped' },
          { tree: product(factor, exp + 1), key: 'trap.countOff' },
        ];
  const labels = [toText(right), ...wrong.map((entry) => toText(entry.tree))];
  if (new Set(labels).size !== labels.length) return powerFormChoice(ctx, toPowerForm);
  const order = shuffle(labels, random);
  const options = mathOptions(order);
  const family = toPowerForm ? 'toPower' : 'expandPower';
  return make(ctx, family, {
    promptKey: key(toPowerForm ? 'prompt.toPower' : 'prompt.expandPower'),
    ...withTree(given),
    response: { type: 'choice', options, correctIds: [labels[0]] },
    explanationKey: key(toPowerForm ? 'explain.toPower' : 'explain.expandPower'),
    explanationValues: { answer: prose(labels[0]), base: negative ? `(−${base})` : String(base), exp },
    traps: wrong.map((entry) => ({ answer: toText(entry.tree), messageKey: key(entry.key) })),
    answerText: labels[0],
  });
}

const toPower = (ctx: Ctx) => powerFormChoice(ctx, true);
const expandPower = (ctx: Ctx) => powerFormChoice(ctx, false);

// --- the square and its area ----------------------------------------------------------------------------------------------------

function squareArea(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const side = ints(random, 2, 15);
  const area = side * side;
  return make(ctx, 'squareArea', {
    promptKey: key('prompt.squareArea'),
    promptValues: { side },
    response: numeric(rat(area), 'auto'),
    explanationKey: key('explain.squareArea'),
    explanationValues: { side, area },
    steps: [`${side} × ${side} = ${side}^2 = ${area}`],
    traps: dedupeTraps(
      [
        { answer: String(side * 2), messageKey: key('trap.perimeterLike') },
        { answer: String(side), messageKey: key('trap.sideNotArea') },
      ],
      [String(area)],
    ),
    answerText: String(area),
  });
}

function areaScale(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const side = ints(random, 2, 8);
  const factor = ints(random, 2, 3);
  const answer = (side * factor) ** 2;
  return make(ctx, 'areaScale', {
    promptKey: key('prompt.areaScale'),
    promptValues: { side, factor, area: side * side },
    response: numeric(rat(answer), 'auto'),
    explanationKey: key('explain.areaScale'),
    explanationValues: { side, factor, newSide: side * factor, answer, times: factor * factor },
    steps: [`${side * factor} × ${side * factor} = ${side * factor}^2 = ${answer}`],
    traps: dedupeTraps(
      [
        { answer: String(side * side * factor), messageKey: key('trap.areaNotScaled') },
        { answer: String(side * factor), messageKey: key('trap.sideNotArea') },
      ],
      [String(answer)],
    ),
    answerText: String(answer),
  });
}

// --- evaluating ------------------------------------------------------------------------------------------------------------------------------

function evalNatural(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const base = ints(random, 2, difficulty === 'basic' ? 9 : 10);
    const exp = ints(random, 2, difficulty === 'basic' ? 3 : 6);
    const tree = power(base, exp);
    const value = valueOf(tree);
    if (!magnitudeAtMost(value, difficulty === 'basic' ? 1000 : 20000)) continue;
    return make(ctx, 'evalNatural', {
      promptKey: key('prompt.evaluate'),
      ...withTree(tree),
      response: numeric(value, 'auto'),
      explanationKey: key('explain.evalNatural'),
      explanationValues: { base, exp, answer: dsp(value) },
      steps: [`${Array.from({ length: exp }, () => base).join(' × ')} = ${value.n}`],
      traps: dedupeTraps(
        [
          { answer: String(base * exp), messageKey: key('trap.multipliedInstead') },
          { answer: String(exp ** base), messageKey: key('trap.swapped') },
        ],
        [t(value)],
      ),
      answerText: t(value),
    });
  }
  throw new Error('could not build a power');
}

function evalNegBase(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const base = ints(random, 2, difficulty === 'basic' ? 5 : 6);
    const exp = ints(random, 2, difficulty === 'basic' ? 3 : 5);
    const tree = power(-base, exp);
    const value = valueOf(tree);
    if (!magnitudeAtMost(value, 5000)) continue;
    const even = exp % 2 === 0;
    return make(ctx, 'evalNegBase', {
      promptKey: key('prompt.evaluate'),
      ...withTree(tree),
      response: numeric(value, 'auto'),
      explanationKey: key(even ? 'explain.evalNegBase.even' : 'explain.evalNegBase.odd'),
      explanationValues: { base, exp, answer: dsp(value) },
      steps: [`${Array.from({ length: exp }, () => `(−${base})`).join(' × ')} = ${display(String(value.n))}`],
      traps: dedupeTraps(
        [
          { answer: t(neg(value)), messageKey: key(even ? 'trap.evenPositive' : 'trap.oddNegative') },
          { answer: String(-base * exp), messageKey: key('trap.multipliedInstead') },
        ],
        [t(value)],
      ),
      answerText: t(value),
    });
  }
  throw new Error('could not build a power of a negative base');
}

function negVsBase(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const external = random() < 0.5;
  const exp = difficulty === 'basic' ? 2 : pickRandom(random, [2, 4]);
  const base = ints(random, 2, exp === 4 ? 4 : 9);
  const tree = external ? minusPower(base, exp) : power(-base, exp);
  const value = valueOf(tree);
  const other = valueOf(external ? power(-base, exp) : minusPower(base, exp));
  return make(ctx, 'negVsBase', {
    promptKey: key('prompt.evaluate'),
    ...withTree(tree),
    response: numeric(value, 'auto'),
    explanationKey: key(external ? 'explain.negVsBase.external' : 'explain.negVsBase.inside'),
    explanationValues: { base, exp, answer: dsp(value), other: dsp(other) },
    steps: [external ? `−(${Array.from({ length: exp }, () => base).join(' × ')}) = −${base ** exp}` : `${Array.from({ length: exp }, () => `(−${base})`).join(' × ')} = ${base ** exp}`],
    traps: dedupeTraps([{ answer: t(other), messageKey: key(external ? 'trap.minusOutside' : 'trap.minusInside') }], [t(value)]),
    answerText: t(value),
  });
}

function evalFraction(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const den = ints(random, 2, 5);
    const top = ints(random, 1, den - 1);
    const exp = ints(random, 2, 3);
    const negative = random() < 0.4;
    const base = rat(negative ? -top : top, den);
    const tree = power(base, exp, 'fraction');
    const value = valueOf(tree);
    const topOnly = rat(Math.abs(base.n) ** exp * (negative && exp % 2 === 1 ? -1 : 1), base.d);
    return make(ctx, 'evalFraction', {
      promptKey: key('prompt.evaluate'),
      ...withTree(tree),
      response: numeric(value, 'fraction'),
      explanationKey: key('explain.evalFraction'),
      explanationValues: { base: dsp(base, 'fraction'), exp, answer: dsp(value, 'fraction') },
      traps: dedupeTraps(
        [
          { answer: t(topOnly, 'fraction'), messageKey: key('trap.numeratorOnly') },
          ...(exp % 2 === 1 || !negative ? [] : [{ answer: t(neg(value), 'fraction'), messageKey: key('trap.evenPositive') }]),
        ],
        [t(value, 'fraction')],
      ),
      answerText: t(value, 'fraction'),
    });
  }
  throw new Error('could not build a fraction power');
}

function evalDecimal(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const bases = ['0.1', '0.2', '0.3', '0.4', '0.5', '0.6', '1.1', '1.2', '1.5', '2.5'];
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const text = pickRandom(random, bases);
    const tenths = Math.round(Number(text) * 10);
    const exp = ints(random, 2, 3);
    if (exp === 3 && tenths > 15) continue;
    const negative = random() < 0.35;
    const base = rat(negative ? -tenths : tenths, 10);
    const tree = power(base, exp, 'decimal');
    const value = valueOf(tree);
    const digitsOnly = rat(Math.abs(tenths) ** exp * (negative && exp % 2 === 1 ? -1 : 1), 10);
    const asProduct = rat(base.n * exp, base.d);
    return make(ctx, 'evalDecimal', {
      promptKey: key('prompt.evaluate'),
      ...withTree(tree),
      response: numeric(value, 'decimal'),
      explanationKey: key('explain.evalDecimal'),
      explanationValues: { base: dsp(base, 'decimal'), exp, answer: dsp(value, 'decimal') },
      traps: dedupeTraps(
        [
          { answer: t(digitsOnly, 'decimal'), messageKey: key('trap.decimalPlaces') },
          { answer: t(asProduct, 'decimal'), messageKey: key('trap.multipliedInstead') },
        ],
        [t(value, 'decimal')],
      ),
      answerText: t(value, 'decimal'),
    });
  }
  throw new Error('could not build a decimal power');
}

function zeroOne(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const kind = pickRandom(random, ['zero', 'one', 'minusOne', 'minusOne']);
  const exp = ints(random, 2, kind === 'minusOne' ? 9 : 8);
  const base = kind === 'zero' ? 0 : kind === 'one' ? 1 : -1;
  const tree = power(base, exp);
  const value = valueOf(tree);
  return make(ctx, 'zeroOne', {
    promptKey: key('prompt.evaluate'),
    ...withTree(tree),
    response: numeric(value, 'auto'),
    explanationKey: key(`explain.zeroOne.${kind}`),
    explanationValues: { exp, answer: dsp(value) },
    traps: dedupeTraps(
      [
        ...(kind === 'minusOne' ? [] : [{ answer: String(exp), messageKey: key(kind === 'zero' ? 'trap.zeroPower' : 'trap.onePower') }]),
        { answer: t(neg(value)), messageKey: key('trap.parityMissed') },
      ],
      [t(value)],
    ),
    answerText: t(value),
  });
}

// --- the sign of a power ---------------------------------------------------------------------------------------------------------

function parity(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const outside = random() < 0.35;
  const base = ints(random, 2, 9);
  const exp = ints(random, 2, 7);
  const tree = outside ? minusPower(base, exp) : power(-base, exp);
  const answer = signWord(valueOf(tree));
  const even = exp % 2 === 0;
  return make(ctx, 'parity', {
    promptKey: key('prompt.parity'),
    ...withTree(tree),
    response: { type: 'choice', options: SIGN_OPTIONS, correctIds: [answer] },
    explanationKey: key(outside ? 'explain.parity.outside' : even ? 'explain.parity.even' : 'explain.parity.odd'),
    explanationValues: { base, exp },
    traps: trapsFor(SIGN_OPTIONS, [answer], (id) => key(id === 'zero' ? 'trap.notZero' : outside ? 'trap.minusOutside' : even ? 'trap.evenPositive' : 'trap.oddNegative')),
    answerText: answer,
  });
}

// --- comparing powers without calculating --------------------------------------------------------------------------

interface ComparePair {
  id: string;
  left: Node;
  right: Node;
  advanced?: boolean;
}

function comparePair(random: Random, difficulty: SignedDifficulty): ComparePair {
  const small = (): number => ints(random, 2, 5);
  const builders: Array<() => ComparePair> = [
    () => {
      const base = small();
      const e = ints(random, 2, 4);
      return { id: 'sameBaseBig', left: power(base, e), right: power(base, e + ints(random, 1, 2)) };
    },
    () => {
      const q = ints(random, 2, 4);
      const e = ints(random, 2, 3);
      return { id: 'sameBaseSmall', left: power(rat(1, q), e, 'fraction'), right: power(rat(1, q), e + ints(random, 1, 2), 'fraction') };
    },
    () => {
      const a = small();
      const b = a + ints(random, 1, 3);
      const e = ints(random, 2, 4);
      return { id: 'sameExp', left: power(a, e), right: power(b, e) };
    },
    () => {
      const a = small();
      return { id: 'negOdd', left: power(-a, pickRandom(random, [3, 5])), right: power(ints(random, 2, 4), 2) };
    },
    () => {
      const a = ints(random, 2, 5);
      return { id: 'minusOutside', left: minusPower(a, 2), right: power(-a, 2) };
    },
    () => {
      const a = ints(random, 2, 6);
      return { id: 'equalNeg', left: power(-a, pickRandom(random, [2, 4])), right: power(a, 2) };
    },
    () => ({ id: 'oneBase', left: power(1, ints(random, 2, 9)), right: power(1, ints(random, 2, 9)) }),
    () => {
      const q = ints(random, 2, 3);
      return { id: 'fractionVsBase', left: power(rat(1, q), 2, 'fraction'), right: num(rat(1, q), 'fraction') };
    },
    () => {
      const a = ints(random, 2, 3);
      const b = a + 1;
      return { id: 'bothNegative', left: power(-a, 5), right: power(-b, 3), advanced: true };
    },
    () => {
      const a = ints(random, 2, 4);
      return { id: 'negMagnitude', left: power(-a, 3), right: power(-a, 5), advanced: true };
    },
  ];
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const pair = pickRandom(random, builders)();
    if (pair.advanced && difficulty !== 'advanced') continue;
    if (difficulty === 'intermediate' && ['oneBase', 'fractionVsBase'].includes(pair.id) && random() < 0.5) continue;
    return random() < 0.5 ? pair : { ...pair, left: pair.right, right: pair.left };
  }
  throw new Error('could not build a comparison');
}

function compareBase(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const pair = comparePair(random, difficulty);
  const left = valueOf(pair.left);
  const right = valueOf(pair.right);
  const answer = compareValues(left, right);
  return make(ctx, 'compareBase', {
    promptKey: key('prompt.compareBase'),
    expression: `${toText(pair.left)}  □  ${toText(pair.right)}`,
    response: { type: 'choice', options: COMPARISON_OPTIONS, correctIds: [answer] },
    explanationKey: key(`explain.compare.${pair.id}`),
    explanationValues: { left: proseOf(pair.left), right: proseOf(pair.right), lv: dsp(left, 'fraction'), rv: dsp(right, 'fraction') },
    traps: trapsFor(COMPARISON_OPTIONS, [answer], () => key(`trap.compare.${pair.id}`)),
    answerText: answer,
  });
}

// --- the unknown base or exponent ---------------------------------------------------------------------------------------

function missingBase(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const rational = difficulty === 'advanced' && random() < 0.5;
  const kind = pickRandom(random, ['two', 'two', 'one', 'one', 'none', 'zero']);
  const exp = kind === 'one' ? pickRandom(random, [3, 3, 5]) : kind === 'zero' ? pickRandom(random, [2, 3, 4]) : pickRandom(random, [2, 2, 4]);
  const limit = exp === 2 ? 12 : exp === 3 ? 5 : exp === 4 ? 4 : 3;
  const root: Rational = rational ? rat(ints(random, 1, 4), ints(random, 2, 5)) : rat(ints(random, 1, limit));
  const positive = powRational(root, exp)!;
  const negativeTarget = kind === 'none' || (kind === 'one' && random() < 0.5);
  const target = kind === 'zero' ? rat(0) : negativeTarget ? neg(positive) : positive;
  const style: NumberStyle = rational ? 'fraction' : 'auto';
  const solutions: Rational[] =
    kind === 'zero' ? [rat(0)] : kind === 'none' ? [] : kind === 'two' ? [neg(root), root] : negativeTarget ? [neg(root)] : [root];
  if (!rational) {
    const brute = integerBases(target, exp).map((value) => String(value.n)).join(',');
    if (brute !== solutions.map((value) => String(value.n)).join(',')) throw new Error('solution set disagrees with enumeration');
  }
  const equation = `${toText(pw(vr('x'), exp))} = ${dsp(target, style)}`;
  const traps: Trap[] = [];
  if (kind === 'two') traps.push({ answer: encodeSet([root], style), messageKey: key('trap.missingNegativeBase') });
  if (kind === 'one') traps.push({ answer: encodeSet([neg(solutions[0])], style), messageKey: key('trap.oddSign') });
  if (kind === 'none') traps.push({ answer: encodeSet([root], style), messageKey: key('trap.negativeSquare') });
  return make(ctx, 'missingBase', {
    promptKey: key(rational ? 'prompt.missingBase.rational' : 'prompt.missingBase.integer'),
    promptValues: { eq: prose(equation) },
    expression: equation,
    response: { type: 'set', solutions, style },
    explanationKey: key(`explain.missingBase.${kind}`),
    explanationValues: { eq: prose(equation), answer: solutions.map((value) => dsp(value, style)).join(' , '), root: dsp(root, style) },
    traps,
    answerText: solutions.length === 0 ? NO_SOLUTION : solutions.map((value) => dsp(value, style)).join(' , '),
  });
}

function missingExponent(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const base = pickRandom(random, [2, 3, 4, 5, 10, -2, -3, 2, 3]);
    const exp = ints(random, 2, 7);
    const value = powRational(rat(base), exp);
    if (!value || !magnitudeAtMost(value, 100000)) continue;
    const fits = Array.from({ length: 12 }, (_, i) => i + 1).filter((n) => {
      const candidate = powRational(rat(base), n);
      return candidate !== null && eq(candidate, value);
    });
    if (fits.length !== 1) continue;
    const baseText = toText(num(base), 'powBase');
    const quotient = Math.abs(value.n) % Math.abs(base) === 0 ? value.n / base : null;
    return make(ctx, 'missingExponent', {
      promptKey: key('prompt.missingExponent'),
      expression: `${baseText}^□ = ${dsp(value)}`,
      response: numeric(rat(exp), 'auto'),
      explanationKey: key('explain.missingExponent'),
      explanationValues: { base: display(baseText), value: dsp(value), exp },
      steps: [`${Array.from({ length: exp }, () => display(baseText)).join(' × ')} = ${dsp(value)}`],
      traps: dedupeTraps(quotient === null ? [] : [{ answer: String(quotient), messageKey: key('trap.dividedInstead') }], [String(exp)]),
      answerText: String(exp),
    });
  }
  throw new Error('could not build a missing exponent');
}

// --- expansions and equal powers ---------------------------------------------------------------------------------------

interface Equality {
  left: Node;
  right: Node;
  text: string;
  holds: boolean;
}

function equality(left: Node, right: Node): Equality {
  const l = evaluate(left);
  const r = evaluate(right);
  return { left, right, text: `${toText(left)} = ${toText(right)}`, holds: !isUndefined(l) && !isUndefined(r) && eq(l, r) };
}

function equalityPool(random: Random): Equality[] {
  const b = ints(random, 2, 6);
  const e = ints(random, 3, 5);
  const c = ints(random, 2, 6);
  const wrongPlain = e === b ? e + 1 : e;
  return [
    equality(power(b, e), product(num(b), e)),
    equality(power(-c, 2), product(num(-c), 2)),
    equality(minusPower(c, 2), neg1(grp(product(num(c), 2)))),
    equality(power(b, 2), bin('×', num(b), num(b))),
    equality(power(b, e), bin('×', num(b), num(e))),
    equality(power(b, wrongPlain), power(wrongPlain, b)),
    equality(power(-c, 2), neg1(grp(product(num(c), 2)))),
    equality(minusPower(c, 2), product(num(c), 2)),
    equality(power(-c, 3), product(num(c), 3)),
    equality(power(b, 2), bin('+', num(b), num(b))),
  ];
}

function erroneousExpansion(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const pool = equalityPool(random);
    const right = shuffle(pool.filter((entry) => entry.holds), random);
    const wrong = shuffle(pool.filter((entry) => !entry.holds), random);
    const askWrong = random() < 0.6;
    const odd = askWrong ? wrong : right;
    const rest = askWrong ? right : wrong;
    if (odd.length < 1 || rest.length < 3) continue;
    const chosen = shuffle([odd[0], ...rest.slice(0, 3)], random);
    const labels = chosen.map((entry) => entry.text);
    if (new Set(labels).size !== 4) continue;
    return make(ctx, 'erroneousExpansion', {
      promptKey: key(askWrong ? 'prompt.findWrongExpansion' : 'prompt.findRightExpansion'),
      response: { type: 'choice', options: mathOptions(labels), correctIds: [odd[0].text] },
      explanationKey: key(askWrong ? 'explain.wrongExpansion' : 'explain.rightExpansion'),
      explanationValues: { answer: prose(odd[0].text) },
      traps: chosen.filter((entry) => entry !== odd[0]).map((entry) => ({ answer: entry.text, messageKey: key(askWrong ? 'trap.thatOneIsTrue' : 'trap.thatOneIsFalse') })),
      answerText: odd[0].text,
    });
  }
  throw new Error('could not build an expansion question');
}

const EQUAL_POWERS: Array<{ n: number; exps: number[] }> = [
  { n: 64, exps: [2, 3, 6] },
  { n: 729, exps: [2, 3, 6] },
  { n: 16, exps: [2, 4] },
  { n: 81, exps: [2, 4] },
  { n: 256, exps: [2, 4, 8] },
  { n: 625, exps: [2, 4] },
  { n: 1296, exps: [2, 4] },
  { n: 4096, exps: [2, 3, 4, 6, 12] },
];

function constructPower(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const entry = pickRandom(random, EQUAL_POWERS);
  const [k1, k2] = shuffle(entry.exps, random).slice(0, 2);
  const integer: Constraint = { kind: 'integer' };
  const example = [k1, k2].map((k) => integerBases(rat(entry.n), k, 100).filter((x) => x.n > 0).pop()!);
  const first = `a^${k1} = ${entry.n}`;
  const second = `b^${k2} = ${entry.n}`;
  return make(ctx, 'constructPower', {
    promptKey: key('prompt.constructPower'),
    promptValues: { first: prose(first), second: prose(second) },
    expression: `${first}\n${second}`,
    response: {
      type: 'open',
      vars: ['a', 'b'],
      domains: [integer, integer],
      holds: true,
      conditions: [cond(pw(vr('a'), k1), '=', num(entry.n)), cond(pw(vr('b'), k2), '=', num(entry.n))],
      style: 'auto',
      example,
    },
    explanationKey: key('explain.constructPower'),
    explanationValues: { first: prose(first), second: prose(second), example: `a = ${dsp(example[0])}, b = ${dsp(example[1])}` },
    answerText: `a = ${dsp(example[0])}, b = ${dsp(example[1])}`,
  });
}

function solutionCount(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const exp = pickRandom(random, [2, 2, 3, 4]);
  const root = ints(random, 1, exp === 2 ? 9 : 4);
  const choose = pickRandom(random, ['two', 'one', 'zeroNegative', 'zeroNotSquare']);
  let value = rat(root ** exp);
  if (choose === 'one') value = rat(-(root ** exp));
  if (choose === 'zeroNegative') value = rat(-(root ** exp));
  if (choose === 'zeroNotSquare') value = rat(root ** exp + 1);
  const solutions = integerBases(value, exp);
  const count = solutions.length === 0 ? 'zero' : solutions.length === 1 ? 'one' : 'two';
  const equation = `${toText(pw(vr('x'), exp))} = ${dsp(value)}`;
  const options = keyOptions(key('count'), ['zero', 'one', 'two']);
  return make(ctx, 'solutionCount', {
    promptKey: key('prompt.solutionCount'),
    promptValues: { eq: prose(equation) },
    expression: equation,
    response: { type: 'choice', options, correctIds: [count] },
    explanationKey: key(`explain.solutionCount.${count}`),
    explanationValues: { eq: prose(equation), solutions: solutions.map((x) => dsp(x)).join(' , ') },
    traps: trapsFor(options, [count], (id) => key(`trap.count.${id}`)),
    answerText: count,
  });
}

// --- contexts: repeated growth ----------------------------------------------------------------------------------------------

function contextGrowth(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const kind = pickRandom(random, ['doubling', 'tripling', 'chessboard']);
  const n = kind === 'doubling' ? ints(random, 3, 9) : kind === 'tripling' ? ints(random, 2, 5) : ints(random, 4, 9);
  const answer = kind === 'doubling' ? 2 ** n : kind === 'tripling' ? 3 ** n : 2 ** (n - 1);
  const base = kind === 'tripling' ? 3 : 2;
  const wrong =
    kind === 'chessboard'
      ? [
          { answer: 2 ** n, messageKey: 'trap.offByOne' },
          { answer: 2 * n, messageKey: 'trap.additive' },
        ]
      : [
          { answer: base * n, messageKey: 'trap.additive' },
          { answer: n * n, messageKey: 'trap.squareInstead' },
        ];
  return make(ctx, 'contextGrowth', {
    promptKey: key(`prompt.growth.${kind}`),
    promptValues: { n },
    response: numeric(rat(answer), 'auto'),
    explanationKey: key(`explain.growth.${kind}`),
    explanationValues: { n, answer, exp: kind === 'chessboard' ? n - 1 : n },
    steps: [kind === 'chessboard' ? `${base}^${n - 1} = ${answer}` : `${base}^${n} = ${answer}`],
    traps: dedupeTraps(wrong.map((entry) => ({ answer: String(entry.answer), messageKey: key(entry.messageKey) })), [String(answer)]),
    answerText: String(answer),
  });
}

function growthKind(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const kind = pickRandom(random, ['additive', 'multiplicative', 'neither', 'multiplicative', 'additive']);
  let terms: number[];
  if (kind === 'additive') {
    const start = ints(random, 1, 6);
    const step = ints(random, 2, 5);
    terms = Array.from({ length: 5 }, (_, i) => start + step * i);
  } else if (kind === 'multiplicative') {
    const start = ints(random, 1, 3);
    const ratio = ints(random, 2, 3);
    terms = Array.from({ length: 5 }, (_, i) => start * ratio ** i);
  } else {
    const start = ints(random, 1, 4);
    terms = Array.from({ length: 5 }, (_, i) => (start + i) ** 2);
  }
  // Decide from the terms themselves, not from the template that made them.
  const diffs = new Set(terms.slice(1).map((value, i) => value - terms[i]));
  const ratios = new Set(terms.slice(1).map((value, i) => value / terms[i]));
  const answer = diffs.size === 1 ? 'additive' : ratios.size === 1 ? 'multiplicative' : 'neither';
  if (answer !== kind) throw new Error('sequence does not match its template');
  const step = answer === 'additive' ? [...diffs][0] : answer === 'multiplicative' ? [...ratios][0] : 0;
  const options = keyOptions(key('growth.option'), ['additive', 'multiplicative', 'neither']);
  return make(ctx, 'growthKind', {
    promptKey: key('prompt.growthKind'),
    expression: `${terms.join(' , ')} , …`,
    response: { type: 'choice', options, correctIds: [answer] },
    explanationKey: key(`explain.growthKind.${answer}`),
    explanationValues: { step },
    traps: trapsFor(options, [answer], (id) => key(`trap.growthKind.${id}`)),
    answerText: answer,
  });
}

function growthCompare(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const base = pickRandom(random, [2, 3]);
  const step = ints(random, 2, 5);
  const n = ints(random, 1, 6);
  const left = power(base, n);
  const right = bin('×', num(step), num(n));
  const l = valueOf(left);
  const r = valueOf(right);
  const answer = compareValues(l, r);
  return make(ctx, 'growthCompare', {
    promptKey: key('prompt.growthCompare'),
    promptValues: { n, base, step },
    expression: `${toText(left)}  □  ${toText(right)}`,
    response: { type: 'choice', options: COMPARISON_OPTIONS, correctIds: [answer] },
    explanationKey: key('explain.growthCompare'),
    explanationValues: { left: proseOf(left), right: proseOf(right), lv: dsp(l), rv: dsp(r) },
    traps: trapsFor(COMPARISON_OPTIONS, [answer], () => key('trap.growthCompare')),
    answerText: answer,
  });
}

// --- order of operations with powers ---------------------------------------------------------------------------------------

interface OrderTemplate {
  id: string;
  advanced: boolean;
  build: (a: number, b: number, c: number) => { tree: Node; wrong: Node | null; wrongKey: string };
}

const N = (value: number): Node => num(value);

const ORDER_TEMPLATES: OrderTemplate[] = [
  { id: 'negPowerPlusProduct', advanced: false, build: (a, b, c) => ({ tree: bin('+', minusPower(a, 2), bin('×', N(b), N(-c))), wrong: bin('+', power(-a, 2), bin('×', N(b), N(-c))), wrongKey: 'trap.minusOutside' }) },
  { id: 'sumTimesSquare', advanced: false, build: (a, b, c) => ({ tree: bin('+', N(a), bin('×', N(b), power(c, 2))), wrong: bin('+', N(a), pw(grp(bin('×', N(b), N(c))), 2)), wrongKey: 'trap.powerOnlyBase' }) },
  { id: 'sumSquared', advanced: false, build: (a, b, c) => ({ tree: bin('-', pw(grp(bin('+', N(a), N(b))), 2), N(c)), wrong: bin('-', bin('+', power(a, 2), power(b, 2)), N(c)), wrongKey: 'trap.sumOfSquares' }) },
  { id: 'diffSquares', advanced: false, build: (a, b) => ({ tree: bin('-', power(a + b, 2), power(b, 2)), wrong: pw(grp(bin('-', N(a + b), N(b))), 2), wrongKey: 'trap.squareOfDifference' }) },
  { id: 'negBaseMix', advanced: false, build: (a, b) => ({ tree: bin('+', bin('-', power(-a, 2), power(a, 2)), N(b)), wrong: bin('+', bin('-', minusPower(a, 2), power(a, 2)), N(b)), wrongKey: 'trap.minusInside' }) },
  { id: 'negOfSquareDiff', advanced: false, build: (a, b) => ({ tree: neg1(pw(grp(bin('-', N(a + b), N(b))), 2)), wrong: pw(neg1(grp(bin('-', N(a + b), N(b)))), 2), wrongKey: 'trap.minusOutside' }) },
  { id: 'powerThenDivide', advanced: false, build: (a, b, c) => ({ tree: bin('+', bin('÷', power(a * 2, 2), N(b * 2)), power(c, 2)), wrong: null, wrongKey: '' }) },
  { id: 'nestedSquare', advanced: true, build: (a, b, c) => ({ tree: bin('×', grp(bin('-', N(a + 6), pw(grp(bin('-', N(b + 3), N(c))), 2)), 'square'), N(2)), wrong: null, wrongKey: '' }) },
  { id: 'cubeAndSquare', advanced: true, build: (a, _b, c) => ({ tree: bin('-', power(-2, 3), bin('×', N(a), power(-c, 2))), wrong: bin('-', minusPower(2, 3), bin('×', N(a), minusPower(c, 2))), wrongKey: 'trap.minusInside' }) },
  { id: 'powerOfPower', advanced: true, build: (a, b) => ({ tree: bin('-', pw(grp(bin('-', power(a + 1, 2), N(b * b))), 2), N(b)), wrong: null, wrongKey: '' }) },
];

function orderTree(random: Random, difficulty: SignedDifficulty): { tree: Node; wrong: Node | null; wrongKey: string; id: string } {
  const pool = ORDER_TEMPLATES.filter((template) => difficulty === 'advanced' || !template.advanced);
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const template = pickRandom(random, pool);
    const [a, b, c] = [ints(random, 2, 6), ints(random, 2, 6), ints(random, 2, 5)];
    const built = template.build(a, b, c);
    const value = evaluate(built.tree);
    if (isUndefined(value) || !magnitudeAtMost(value, 600) || value.d !== 1) continue;
    // Every step of the worked solution is a whole number of moderate size.
    if (!wellBehaved(built.tree, { limit: 600, wholeSteps: true })) continue;
    return { ...built, id: template.id };
  }
  throw new Error('could not build a powers expression');
}

function powerOrder(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const { tree, wrong, wrongKey, id } = orderTree(random, difficulty);
  const value = valueOf(tree);
  const wrongValue = wrong ? evaluate(wrong) : null;
  const lines = traceLines(tree);
  return make(ctx, 'powerOrder', {
    promptKey: key('prompt.powerOrder'),
    ...withTree(tree),
    response: numeric(value, 'auto'),
    explanationKey: key('explain.powerOrder'),
    explanationValues: { answer: dsp(value), template: id },
    steps: lines.length > 1 ? [lines.join('  →  ')] : undefined,
    traps: dedupeTraps(
      [
        ...(wrongValue && !isUndefined(wrongValue) ? [{ answer: t(wrongValue), messageKey: key(wrongKey) }] : []),
        { answer: t(neg(value)), messageKey: 'signedFoundation.precedence.trap.signSlip' },
      ],
      [t(value)],
    ),
    answerText: t(value),
  });
}

function powerStepSolve(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const { tree } = orderTree(random, difficulty);
  const value = valueOf(tree);
  const guided = difficulty !== 'advanced';
  return make(ctx, 'powerStepSolve', {
    promptKey: `signedFoundation.precedence.prompt.${guided ? 'stepSolve' : 'stepSolveFinal'}`,
    ...withTree(tree),
    response: { type: 'solve', tree, guided, style: 'auto' },
    explanationKey: 'signedFoundation.precedence.explain.stepSolve',
    explanationValues: { answer: dsp(value) },
    steps: [traceLines(tree).join('  →  ')],
    answerText: t(value),
  });
}

function powerFractionBar(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const a = ints(random, 4, 9);
  const b = ints(random, 2, a - 1);
  const variant = random() < 0.5;
  const tree = variant ? fr(bin('-', power(a, 2), power(b, 2)), bin('-', N(a), N(b))) : fr(bin('+', power(a, 2), power(b, 2)), bin('+', N(1), N(b - 1)));
  const value = valueOf(tree);
  const style: NumberStyle = value.d === 1 ? 'auto' : 'fraction';
  return make(ctx, 'powerFractionBar', {
    promptKey: 'signedFoundation.precedence.prompt.fractionBarFinal',
    ...withTree(tree),
    response: { type: 'solve', tree, guided: false, style },
    explanationKey: 'signedFoundation.precedence.explain.fractionBar',
    explanationValues: { answer: dsp(value, style) },
    steps: [traceLines(tree).join('  →  ')],
    answerText: t(value, style),
  });
}

function powerNextOp(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const a = ints(random, 2, 9);
  const b = ints(random, 2, 5);
  const c = ints(random, 2, 4);
  const trees: Node[] = [
    bin('+', N(a), power(b, c)),
    bin('×', N(a), power(b, 2)),
    bin('+', minusPower(b, 2), N(a)),
    bin('-', pw(grp(bin('+', N(a), N(b))), 2), N(c)),
    bin('+', power(a, 2), power(b, 2)),
    bin('-', N(a * 3), bin('×', N(b), power(c, 2))),
  ];
  return pickOpQuestion(make, ctx, pickRandom(random, trees), 'powerNextOp');
}

// --- statements about unknown numbers ---------------------------------------------------------------------------------------

const x = vr('x');
const S = (domains: Constraint[], left: Node, op: Statement['condition']['cmp'], right: Node): Statement => ({ vars: ['x'], domains, condition: cond(left, op, right) });
const ABS_OVER_ONE: Constraint = { kind: 'absGreater', bound: rat(1) };
const ABS_UNDER_ONE: Constraint = { kind: 'absLess', bound: rat(1) };

const STATEMENTS: Statement[] = [
  S([], pw(x, 2), '>', x),
  S([POSITIVE], pw(x, 2), '>', x),
  S([ABS_OVER_ONE], pw(x, 2), '>', x),
  S([], pw(x, 2), '>=', num(0)),
  S([], pw(x, 3), '>', pw(x, 2)),
  S([POSITIVE], pw(x, 3), '>', pw(x, 2)),
  S([], pw(grp(neg1(x)), 2), '=', pw(x, 2)),
  S([], neg1(pw(x, 2)), '=', pw(grp(neg1(x)), 2)),
  S([NEGATIVE], pw(x, 3), '<', num(0)),
  S([NEGATIVE], pw(x, 2), '<', pw(x, 3)),
  S([], pw(x, 2), '=', pw(x, 4)),
  S([ABS_UNDER_ONE], pw(x, 2), '<', x),
  S([POSITIVE], pw(x, 3), '>', x),
  S([ABS_OVER_ONE], pw(x, 3), '>', pw(x, 2)),
];

const proseValues = (values: Record<string, string | number> | undefined): Record<string, string | number> | undefined =>
  values && Object.fromEntries(Object.entries(values).map(([name, value]) => [name, typeof value === 'string' ? prose(value) : value]));

const withProse = (body: Body): Body => ({ ...body, promptValues: proseValues(body.promptValues), explanationValues: proseValues(body.explanationValues) });

function statement(ctx: Ctx): SignedQuestion {
  return make(ctx, 'statement', withProse(statementBody(ctx, STATEMENTS, pickRandom(ctx.random, ['always', 'sometimes', 'sometimes', 'never', null]))));
}

function counterexample(ctx: Ctx): SignedQuestion {
  return make(ctx, 'counterexample', withProse(counterexampleBody(ctx, STATEMENTS)));
}

const fact = (text: string, test: (value: Rational) => boolean): Fact => ({ text, test: (env) => test(env.a) });
const powOf = (value: Rational, exp: number): Rational => powRational(value, exp) ?? rat(0);

const SIGN_FACTS: Fact[] = [
  fact('a² = 9', (v) => eq(powOf(v, 2), rat(9))),
  fact('a² = 4', (v) => eq(powOf(v, 2), rat(4))),
  fact('a³ = −8', (v) => eq(powOf(v, 3), rat(-8))),
  fact('a³ = 27', (v) => eq(powOf(v, 3), rat(27))),
  fact('a² = 1/4', (v) => eq(powOf(v, 2), rat(1, 4))),
  factOf.negative('a'),
  factOf.positive('a'),
  factOf.nonzero('a'),
];

function inferSign(ctx: Ctx): SignedQuestion {
  const a = vr('a');
  const body = inferSignBody(ctx, { vars: ['a'], expressions: [a, pw(a, 3), pw(a, 2), neg1(pw(a, 2)), pw(grp(neg1(a)), 3)], facts: SIGN_FACTS }, ctx.random() < 0.5);
  return make(ctx, 'inferSign', withProse(body));
}

// --- diagnosing a wrong calculation ---------------------------------------------------------------------------------------------

type Mistake = 'multiplied' | 'bracketLost' | 'minusIncluded' | 'parityIgnored' | 'partOnly';
const MISTAKES: Mistake[] = ['multiplied', 'bracketLost', 'minusIncluded', 'parityIgnored', 'partOnly'];

function wrongStatement(random: Random, mistake: Mistake): { left: Node; wrongText: string; wrongValue: Rational; rightValue: Rational } {
  const b = ints(random, 3, 7);
  const c = ints(random, 2, 4);
  switch (mistake) {
    case 'multiplied': {
      const left = power(b, c + 1);
      return { left, wrongText: String(b * (c + 1)), wrongValue: rat(b * (c + 1)), rightValue: valueOf(left) };
    }
    case 'bracketLost': {
      const left = power(-b, 2);
      return { left, wrongText: display(String(-(b * b))), wrongValue: rat(-(b * b)), rightValue: valueOf(left) };
    }
    case 'minusIncluded': {
      const left = minusPower(b, 2);
      return { left, wrongText: String(b * b), wrongValue: rat(b * b), rightValue: valueOf(left) };
    }
    case 'parityIgnored': {
      const left = power(-b, 3);
      return { left, wrongText: String(b ** 3), wrongValue: rat(b ** 3), rightValue: valueOf(left) };
    }
    case 'partOnly': {
      const den = ints(random, 3, 5);
      const top = ints(random, 2, den - 1);
      const left = power(rat(top, den), 2, 'fraction');
      const wrongValue = rat(top * top, den);
      return { left, wrongText: dsp(wrongValue, 'fraction'), wrongValue, rightValue: valueOf(left) };
    }
  }
}

function errorDiagnose(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const mistake = pickRandom(random, MISTAKES);
    const { left, wrongText, wrongValue, rightValue } = wrongStatement(random, mistake);
    if (eq(wrongValue, rightValue)) continue;
    const labels = shuffle([mistake, ...shuffle(MISTAKES.filter((id) => id !== mistake), random).slice(0, 3)], random);
    const equation = `${toText(left)} = ${wrongText}`;
    const options = keyOptions(key('diagnose'), labels);
    return make(ctx, 'errorDiagnose', {
      promptKey: key('prompt.errorDiagnose'),
      promptValues: { eq: prose(equation) },
      expression: equation,
      response: { type: 'choice', options, correctIds: [mistake] },
      explanationKey: key(`explain.errorDiagnose.${mistake}`),
      explanationValues: { right: dsp(rightValue, 'fraction'), eq: prose(equation) },
      traps: trapsFor(options, [mistake], () => key('trap.diagnoseOther')),
      answerText: mistake,
    });
  }
  throw new Error('could not build a diagnosis question');
}

// --- dispatch --------------------------------------------------------------------------------------------------------------------------------

const BUILDERS: Record<string, (ctx: Ctx) => SignedQuestion> = {
  readPower,
  toPower,
  expandPower,
  squareArea,
  areaScale,
  evalNatural,
  evalNegBase,
  negVsBase,
  evalFraction,
  evalDecimal,
  zeroOne,
  parity,
  compareBase,
  missingBase,
  missingExponent,
  erroneousExpansion,
  constructPower,
  solutionCount,
  contextGrowth,
  growthKind,
  growthCompare,
  powerOrder,
  powerStepSolve,
  powerFractionBar,
  powerNextOp,
  statement,
  counterexample,
  inferSign,
  errorDiagnose,
};

export function buildPowersQuestion(input: { family: string; difficulty: SignedDifficulty; random: Random; id: string }): SignedQuestion {
  const builder = BUILDERS[input.family];
  if (!builder) throw new Error(`unknown powers family ${input.family}`);
  return builder({ random: input.random, difficulty: input.difficulty, id: input.id });
}

export function generatePowersQuestions(input: { difficulty: SignedDifficulty; count: number; seed?: number; mode?: TrainingMode }) {
  const { difficulty, count, mode } = input;
  const seed = input.seed ?? newSeed();
  const families = mode === 'challenge' ? FLUENCY_FAMILIES : POWERS_FAMILIES[difficulty];
  const offset = seed % families.length;
  return buildSession(count, seed, (index, random) => {
    const family = familyForIndex(families, index, random, offset);
    const id = `powers-${difficulty}-${index}-${family}-${randomInt(random, 0, 99999)}`;
    return buildPowersQuestion({ family, difficulty, random, id });
  });
}

export const powersActivity = defineSignedActivity({
  id: 'signedPowers',
  i18nPrefix: PREFIX,
  rulesVersion: 1,
  fluency: true,
  generate: generatePowersQuestions,
});
