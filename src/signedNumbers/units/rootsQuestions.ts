/**
 * Square roots (Grade 7 chapter 15): the side of a square with a known area;
 * the principal (non-negative) root; exact roots of perfect squares,
 * fractions and decimals; bounds between consecutive integers for roots that
 * are not rational; the radical bar groups its whole radicand. Radical
 * simplification and rounding are not part of this unit.
 *
 * Roots are exact: a radicand is a perfect square when its numerator and its
 * denominator both are (see `sqrtExact`). A root of a number that is not a
 * perfect square is never turned into a rounded decimal; it is only compared
 * and bounded (by squaring, in exact arithmetic).
 */
import { cmp, eq, isPerfectSquare, neg, rat, type NumberStyle, type Rational } from '../rational';
import { bin, display, evaluate, fr, grp, isUndefined, neg1, num, pw, sq, toText, vr, type Node } from '../exprTree';
import { traceLines } from './mulDivKit';
import { encodeSet, NO_SOLUTION, type Constraint, type SignedDifficulty, type SignedQuestion, type Trap } from '../question';
import { buildSession, COMPARISON_OPTIONS, defineSignedActivity, familyForIndex, newSeed, pickRandom, randomInt, shuffle, type Random } from '../generatorKit';
import type { TrainingMode } from '../../types/training';
import { cond, dedupeTraps, dsp, factory, numeric, t, type Ctx } from './mulDivKit';
import { compareValues, keyOptions, magnitudeAtMost, mathOptions, pickOpQuestion, power, prose, proseOf, trapsFor } from './powersKit';
import { wellBehaved } from './precedenceKit';

const PREFIX = 'signedFoundation.roots';
const key = (name: string): string => `${PREFIX}.${name}`;
const make = factory('roots');

export const ROOTS_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['squareSide', 'perfectRoot', 'principalChoice', 'whichPerfectSquare', 'rootNextOp'],
  intermediate: [
    'perfectRoot',
    'rationalRoot',
    'bounds',
    'compareRoots',
    'reverseRoot',
    'radicalBar',
    'squareContext',
    'rootOfSquare',
    'squareEquation',
    'mixedExpr',
    'rootStepSolve',
    'rootNextOp',
    'principalChoice',
  ],
  advanced: [
    'bounds',
    'compareRoots',
    'reverseRoot',
    'rootUndefined',
    'impossible',
    'claimVerdict',
    'errorDiagnose',
    'counterexample',
    'integersBetween',
    'compareRootsPowers',
    'mixedExpr',
    'rootStepSolve',
    'radicalBar',
  ],
};

/** Direct-answer families for the optional fluency challenge. */
export const FLUENCY_FAMILIES: string[] = ['perfectRoot', 'squareSide', 'rationalRoot'];

export interface FamilyInfo {
  family: string;
  skill: string;
  response: string;
}

export const FAMILIES: FamilyInfo[] = [
  { family: 'squareSide', skill: 'Square with a known area: find the side', response: 'numeric' },
  { family: 'perfectRoot', skill: 'Square root of a perfect square (including 0 and 1)', response: 'numeric' },
  { family: 'principalChoice', skill: 'The principal root: √16 is 4, not −4 and not ±4', response: 'choice' },
  { family: 'whichPerfectSquare', skill: 'Recognise a perfect square among near-misses', response: 'choice' },
  { family: 'rootNextOp', skill: 'Which operation comes first when a root is in the expression (the bar groups its radicand)', response: 'pickOp' },
  { family: 'rationalRoot', skill: 'Exact square root of a fraction or a decimal perfect square', response: 'numeric' },
  { family: 'bounds', skill: 'Between which two consecutive integers is a root that is not a perfect square', response: 'choice' },
  { family: 'compareRoots', skill: 'Compare roots with numbers and with each other, exactly, without rounding', response: 'choice' },
  { family: 'reverseRoot', skill: 'Missing radicand (√□ = r, √(□ + b) = r)', response: 'numeric' },
  { family: 'radicalBar', skill: 'The bar covers the whole radicand: √(9 + 16) is 5, √9 + √16 is 7', response: 'numeric' },
  { family: 'squareContext', skill: 'Square-area and side applications', response: 'numeric' },
  { family: 'rootOfSquare', skill: '√((−5)²) is 5, (√49)² is 49, −√49 is −7', response: 'numeric' },
  { family: 'squareEquation', skill: 'x² = N: every solution (two, one or none), against the root √N', response: 'set' },
  { family: 'mixedExpr', skill: 'Mixed review: powers, roots and the four operations', response: 'numeric' },
  { family: 'rootStepSolve', skill: 'Interactive step-by-step solver with roots and powers', response: 'solve' },
  { family: 'rootUndefined', skill: 'A negative radicand: the expression has no value', response: 'solve' },
  { family: 'impossible', skill: 'Which expression has no value (negative radicand)', response: 'choice' },
  { family: 'claimVerdict', skill: 'True, false or no value: statements about roots', response: 'choice' },
  { family: 'errorDiagnose', skill: 'Diagnose the idea behind a wrong calculation with roots (including √(a+b) = √a + √b)', response: 'choice' },
  { family: 'counterexample', skill: 'Counterexample to √(a + b) = √a + √b (open: every valid pair accepted)', response: 'open' },
  { family: 'integersBetween', skill: 'How many whole numbers lie between two roots', response: 'numeric' },
  { family: 'compareRootsPowers', skill: 'Compare a root with a power', response: 'choice' },
];

const ints = (random: Random, min: number, max: number) => randomInt(random, min, max);
const N = (value: number | Rational, style?: NumberStyle): Node => num(value, style);
const root = (radicand: number | Rational, style?: NumberStyle): Node => sq(num(radicand, style));
const withTree = (tree: Node) => ({ tree, expression: toText(tree) });

const valueOf = (tree: Node): Rational => {
  const value = evaluate(tree);
  if (isUndefined(value)) throw new Error('unexpected undefined');
  return value;
};

/** Pythagorean triples: sums and differences of squares that are themselves perfect squares. */
const TRIPLES: Array<[number, number, number]> = [
  [3, 4, 5],
  [5, 12, 13],
  [6, 8, 10],
  [8, 15, 17],
  [9, 12, 15],
  [7, 24, 25],
];

// --- the square and its side (basic) ----------------------------------------------------------------------------------------

function squareSide(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const side = ints(random, 2, 15);
  const area = side * side;
  return make(ctx, 'squareSide', {
    promptKey: key('prompt.squareSide'),
    promptValues: { area },
    response: numeric(rat(side), 'auto'),
    explanationKey: key('explain.squareSide'),
    explanationValues: { area, side },
    steps: [`${side} × ${side} = ${area}`, `√(${area}) = ${side}`],
    traps: dedupeTraps(
      [
        { answer: t(rat(area, 2)), messageKey: key('trap.halved') },
        { answer: t(rat(area, 4)), messageKey: key('trap.areaOverFour') },
      ],
      [String(side)],
    ),
    answerText: String(side),
  });
}

function perfectRoot(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const side = ints(random, 0, difficulty === 'basic' ? 12 : 25);
  const tree = root(side * side);
  return make(ctx, 'perfectRoot', {
    promptKey: key('prompt.perfectRoot'),
    ...withTree(tree),
    response: numeric(rat(side), 'auto'),
    explanationKey: key(side === 0 ? 'explain.perfectRootZero' : 'explain.perfectRoot'),
    explanationValues: { n: side * side, side },
    traps: dedupeTraps(
      [
        ...(side > 0 ? [{ answer: String(-side), messageKey: key('trap.rootNotNegative') }] : []),
        { answer: t(rat(side * side, 2)), messageKey: key('trap.halved') },
      ],
      [String(side)],
    ),
    answerText: String(side),
  });
}

function principalChoice(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const side = ints(random, 3, 12);
  const tree = root(side * side);
  const correct = String(side);
  const wrong: Array<{ label: string; key: string }> = [
    { label: display(`-${side}`), key: 'trap.rootNotNegative' },
    { label: `±${side}`, key: 'trap.plusMinus' },
    { label: t(rat(side * side, 2)), key: 'trap.halved' },
  ];
  const options = mathOptions(shuffle([correct, ...wrong.map((entry) => entry.label)], random));
  return make(ctx, 'principalChoice', {
    promptKey: key('prompt.principalChoice'),
    ...withTree(tree),
    response: { type: 'choice', options, correctIds: [correct] },
    explanationKey: key('explain.principalChoice'),
    explanationValues: { n: side * side, side },
    traps: wrong.map((entry) => ({ answer: entry.label, messageKey: key(entry.key) })),
    answerText: correct,
  });
}

function whichPerfectSquare(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const side = ints(random, 4, 14);
    const square = side * side;
    const candidates = [square + 1, square - 1, square + side, square - side, side * (side + 2), ints(random, 20, 200)].filter((n) => !isPerfectSquare(rat(n)));
    const wrong = [...new Set(shuffle(candidates, random))].slice(0, 3);
    if (wrong.length < 3) continue;
    const labels = shuffle([String(square), ...wrong.map(String)], random);
    const options = mathOptions(labels);
    return make(ctx, 'whichPerfectSquare', {
      promptKey: key('prompt.whichPerfectSquare'),
      response: { type: 'choice', options, correctIds: [String(square)] },
      explanationKey: key('explain.whichPerfectSquare'),
      explanationValues: { n: square, side },
      traps: wrong.map((n) => ({ answer: String(n), messageKey: key('trap.notPerfectSquare') })),
      answerText: String(square),
    });
  }
  throw new Error('could not build a perfect-square question');
}

function rootNextOp(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const [a, b, c] = pickRandom(random, TRIPLES);
  const trees: Node[] = [
    bin('-', sq(bin('+', N(a * a), N(b * b))), N(ints(random, 1, 3))),
    bin('+', root(a * a), root(b * b)),
    bin('×', N(ints(random, 2, 5)), sq(bin('-', N(c * c), N(a * a)))),
    bin('-', root(c * c), power(ints(random, 2, 3), 2)),
    bin('+', N(ints(random, 2, 9)), sq(bin('+', N(a * a), N(b * b)))),
  ];
  return pickOpQuestion(make, ctx, pickRandom(random, trees), 'rootNextOp');
}

// --- exact roots of fractions and decimals ---------------------------------------------------------------------------

function rationalRoot(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const decimal = random() < 0.45;
  if (decimal) {
    const tenths = pickRandom(random, [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 15]);
    const radicand = rat(tenths * tenths, 100);
    const answer = rat(tenths, 10);
    const tree = root(radicand, 'decimal');
    return make(ctx, 'rationalRoot', {
      promptKey: key('prompt.perfectRoot'),
      ...withTree(tree),
      response: numeric(answer, 'decimal'),
      explanationKey: key('explain.rationalRoot.decimal'),
      explanationValues: { n: dsp(radicand, 'decimal'), answer: dsp(answer, 'decimal'), tenths },
      traps: dedupeTraps(
        [
          { answer: t(rat(tenths, 100), 'decimal'), messageKey: key('trap.decimalPlaces') },
          { answer: t(rat(radicand.n, radicand.d * 2), 'decimal'), messageKey: key('trap.halved') },
        ],
        [t(answer, 'decimal')],
      ),
      answerText: t(answer, 'decimal'),
    });
  }
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const den = ints(random, 2, 9);
    const top = ints(random, 1, den + 4);
    const answer = rat(top, den);
    if (answer.d === 1) continue;
    const radicand = rat(answer.n * answer.n, answer.d * answer.d);
    const tree = root(radicand, 'fraction');
    return make(ctx, 'rationalRoot', {
      promptKey: key('prompt.perfectRoot'),
      ...withTree(tree),
      response: numeric(answer, 'fraction'),
      explanationKey: key('explain.rationalRoot.fraction'),
      explanationValues: { n: dsp(radicand, 'fraction'), answer: dsp(answer, 'fraction'), top: answer.n, bottom: answer.d },
      traps: dedupeTraps(
        [
          { answer: t(rat(answer.n, answer.d * answer.d), 'fraction'), messageKey: key('trap.numeratorOnly') },
          { answer: t(rat(answer.n * answer.n, answer.d), 'fraction'), messageKey: key('trap.denominatorOnly') },
        ],
        [t(answer, 'fraction')],
      ),
      answerText: t(answer, 'fraction'),
    });
  }
  throw new Error('could not build a rational root');
}

// --- between consecutive integers ---------------------------------------------------------------------------------------

/** The integer k with k² ≤ r < (k+1)², found by exact comparison. */
function floorRoot(radicand: Rational): number {
  let k = 0;
  while (cmp(rat((k + 1) * (k + 1)), radicand) <= 0) k += 1;
  return k;
}

function bounds(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const decimal = difficulty === 'advanced' && random() < 0.5;
    const radicand = decimal ? rat(ints(random, 21, 899), 10) : rat(ints(random, 2, difficulty === 'advanced' ? 200 : 100));
    if (isPerfectSquare(radicand)) continue;
    const k = floorRoot(radicand);
    const pairs = shuffle(
      [k - 1, k + 1, k - 2, k + 2].filter((low) => low >= 0 && low !== k),
      random,
    ).slice(0, 3);
    if (pairs.length < 3) continue;
    const label = (low: number): string => `(${low} , ${low + 1})`;
    const options = mathOptions(shuffle([k, ...pairs], random).map(label));
    const style: NumberStyle = decimal ? 'decimal' : 'auto';
    return make(ctx, 'bounds', {
      promptKey: key('prompt.bounds'),
      ...withTree(root(radicand, style)),
      response: { type: 'choice', options, correctIds: [label(k)] },
      explanationKey: key('explain.bounds'),
      explanationValues: { n: dsp(radicand, style), low: k, high: k + 1, lowSq: (k * k).toString(), highSq: ((k + 1) * (k + 1)).toString() },
      traps: pairs.map((low) => ({ answer: label(low), messageKey: key(low < k ? 'trap.boundsLow' : 'trap.boundsHigh') })),
      answerText: label(k),
    });
  }
  throw new Error('could not build a bounds question');
}

// --- comparing roots, exactly --------------------------------------------------------------------------------------------

interface RootSide {
  tree: Node;
  /** The side equals √square, so two sides compare as their squares do. */
  square: Rational | null;
}

function compareRoots(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const id = pickRandom(random, difficulty === 'advanced' ? ['rootVsNumber', 'rootVsRoot', 'rootVsSelf', 'sumOfRoots'] : ['rootVsNumber', 'rootVsRoot', 'rootVsSelf']);
    let left: RootSide;
    let right: RootSide;
    if (id === 'rootVsNumber') {
      const n = ints(random, 5, 150);
      const m = floorRoot(rat(n)) + ints(random, 0, 1);
      if (m < 2) continue;
      left = { tree: root(n), square: rat(n) };
      right = { tree: N(m), square: rat(m * m) };
    } else if (id === 'rootVsRoot') {
      const a = ints(random, 2, 90);
      const b = a + ints(random, -3, 3);
      if (a === b || b < 2) continue;
      left = { tree: root(a), square: rat(a) };
      right = { tree: root(b), square: rat(b) };
    } else if (id === 'rootVsSelf') {
      const x = pickRandom(random, [rat(1, 4), rat(1, 9), rat(1, 16), rat(4), rat(9), rat(16), rat(25), rat(4, 9), rat(9, 4)]);
      left = { tree: root(x, 'fraction'), square: x };
      right = { tree: N(x, 'fraction'), square: rat(x.n * x.n, x.d * x.d) };
    } else {
      const [a, b, c] = pickRandom(random, TRIPLES);
      left = { tree: bin('+', root(a * a), root(b * b)), square: null };
      right = { tree: root(c * c), square: null };
    }
    const swap = random() < 0.5;
    if (swap) [left, right] = [right, left];
    const answer =
      left.square && right.square ? compareValues(left.square, right.square) : compareValues(valueOf(left.tree), valueOf(right.tree));
    const l = left.square ? null : valueOf(left.tree);
    const r = right.square ? null : valueOf(right.tree);
    return make(ctx, 'compareRoots', {
      promptKey: key('prompt.compareRoots'),
      expression: `${toText(left.tree)}  □  ${toText(right.tree)}`,
      response: { type: 'choice', options: COMPARISON_OPTIONS, correctIds: [answer] },
      explanationKey: key(`explain.compareRoots.${id}`),
      explanationValues: {
        left: proseOf(left.tree),
        right: proseOf(right.tree),
        ls: left.square ? dsp(left.square, 'fraction') : '',
        rs: right.square ? dsp(right.square, 'fraction') : '',
        lv: l ? dsp(l, 'fraction') : '',
        rv: r ? dsp(r, 'fraction') : '',
      },
      traps: trapsFor(COMPARISON_OPTIONS, [answer], () => key(`trap.compareRoots.${id}`)),
      answerText: answer,
    });
  }
  throw new Error('could not build a root comparison');
}

// --- reverse tasks: the missing radicand ------------------------------------------------------------------------------

function reverseRoot(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const variant = pickRandom(random, difficulty === 'advanced' ? ['fraction', 'decimal', 'inside', 'inside'] : ['integer', 'integer', 'inside']);
  if (variant === 'integer') {
    const r = ints(random, 2, 15);
    return make(ctx, 'reverseRoot', {
      promptKey: key('prompt.reverseRoot'),
      expression: `√(□) = ${r}`,
      response: numeric(rat(r * r), 'auto'),
      explanationKey: key('explain.reverseRoot'),
      explanationValues: { r: String(r), answer: String(r * r) },
      traps: dedupeTraps(
        [
          // Taking the root of r instead of squaring it (only a perfect square has one).
          ...(isPerfectSquare(rat(r)) ? [{ answer: String(Math.round(Math.sqrt(r))), messageKey: key('trap.rootInstead') }] : []),
          { answer: String(2 * r), messageKey: key('trap.doubled') },
        ],
        [String(r * r)],
      ),
      answerText: String(r * r),
    });
  }
  if (variant === 'fraction') {
    const den = ints(random, 2, 6);
    const r = rat(ints(random, 1, den - 1), den);
    if (r.d === 1) return reverseRoot(ctx);
    const answer = rat(r.n * r.n, r.d * r.d);
    return make(ctx, 'reverseRoot', {
      promptKey: key('prompt.reverseRoot'),
      expression: `√(□) = ${dsp(r, 'fraction')}`,
      response: numeric(answer, 'fraction'),
      explanationKey: key('explain.reverseRoot'),
      explanationValues: { r: dsp(r, 'fraction'), answer: dsp(answer, 'fraction') },
      traps: dedupeTraps([{ answer: t(rat(2 * r.n, r.d), 'fraction'), messageKey: key('trap.doubled') }], [t(answer, 'fraction')]),
      answerText: t(answer, 'fraction'),
    });
  }
  if (variant === 'decimal') {
    const tenths = ints(random, 2, 15);
    if (tenths % 10 === 0) return reverseRoot(ctx);
    const r = rat(tenths, 10);
    const answer = rat(tenths * tenths, 100);
    return make(ctx, 'reverseRoot', {
      promptKey: key('prompt.reverseRoot'),
      expression: `√(□) = ${dsp(r, 'decimal')}`,
      response: numeric(answer, 'decimal'),
      explanationKey: key('explain.reverseRoot'),
      explanationValues: { r: dsp(r, 'decimal'), answer: dsp(answer, 'decimal') },
      traps: dedupeTraps(
        [
          { answer: t(rat(2 * tenths, 10), 'decimal'), messageKey: key('trap.doubled') },
          { answer: t(rat(tenths * tenths, 10), 'decimal'), messageKey: key('trap.decimalPlaces') },
        ],
        [t(answer, 'decimal')],
      ),
      answerText: t(answer, 'decimal'),
    });
  }
  // √(□ + b) = r  or  √(a − □) = r : one whole-number answer.
  const r = ints(random, 3, 9);
  const plus = random() < 0.5;
  const b = ints(random, 2, 20);
  const answer = plus ? r * r - b : r * r + b;
  if (answer < 1) return reverseRoot(ctx);
  return make(ctx, 'reverseRoot', {
    promptKey: key('prompt.reverseRoot'),
    expression: plus ? `√(□ + ${b}) = ${r}` : `√(${r * r + b} − □) = ${r}`,
    response: numeric(rat(plus ? answer : b), 'auto'),
    explanationKey: key(plus ? 'explain.reverseRootPlus' : 'explain.reverseRootMinus'),
    explanationValues: { r, b, total: r * r, answer: plus ? answer : b, a: r * r + b },
    traps: dedupeTraps(
      plus
        ? [
            { answer: String(r - b), messageKey: key('trap.forgotSquare') },
            { answer: String(r * r + b), messageKey: key('trap.wrongInverse') },
          ]
        : [
            { answer: String(r), messageKey: key('trap.forgotSquare') },
            { answer: String(r * r + b), messageKey: key('trap.wrongInverse') },
          ],
      [String(plus ? answer : b)],
    ),
    answerText: String(plus ? answer : b),
  });
}

// --- the radical bar ---------------------------------------------------------------------------------------------------------

function radicalBar(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const [a, b, c] = pickRandom(random, TRIPLES);
  const kind = pickRandom(random, ['sum', 'difference', 'sumOfRoots']);
  const swap = random() < 0.5;
  const [x, y] = swap ? [b, a] : [a, b];
  let tree: Node;
  let answer: number;
  let trap: { value: number; message: string };
  if (kind === 'sum') {
    tree = sq(bin('+', N(x * x), N(y * y)));
    answer = c;
    trap = { value: x + y, message: 'trap.splitRoot' };
  } else if (kind === 'difference') {
    tree = sq(bin('-', N(c * c), N(a * a)));
    answer = b;
    trap = { value: c - a, message: 'trap.splitRoot' };
  } else {
    tree = bin('+', root(x * x), root(y * y));
    answer = x + y;
    trap = { value: c, message: 'trap.mergedRoot' };
  }
  const value = valueOf(tree);
  if (!eq(value, rat(answer))) throw new Error('radical bar answer disagrees with the tree');
  return make(ctx, 'radicalBar', {
    promptKey: key('prompt.radicalBar'),
    ...withTree(tree),
    response: numeric(rat(answer), 'auto'),
    explanationKey: key(`explain.radicalBar.${kind}`),
    explanationValues: { answer, other: trap.value },
    steps: [traceLines(tree).join('  →  ')],
    traps: dedupeTraps([{ answer: String(trap.value), messageKey: key(trap.message) }], [String(answer)]),
    answerText: String(answer),
  });
}

// --- applications ---------------------------------------------------------------------------------------------------------------

function squareContext(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const kind = pickRandom(random, ['perimeter', 'decimalSide', 'tiles', 'twoSquares']);
  if (kind === 'perimeter') {
    const side = ints(random, 2, 14);
    return make(ctx, 'squareContext', {
      promptKey: key('prompt.context.perimeter'),
      promptValues: { area: side * side },
      response: numeric(rat(4 * side), 'auto'),
      explanationKey: key('explain.context.perimeter'),
      explanationValues: { area: side * side, side, answer: 4 * side },
      traps: dedupeTraps([{ answer: String(side), messageKey: key('trap.sideNotPerimeter') }, { answer: String(side * side * 4), messageKey: key('trap.perimeterOfArea') }], [String(4 * side)]),
      answerText: String(4 * side),
    });
  }
  if (kind === 'decimalSide') {
    const tenths = pickRandom(random, [3, 5, 7, 12, 15, 25]);
    const area = rat(tenths * tenths, 100);
    const side = rat(tenths, 10);
    return make(ctx, 'squareContext', {
      promptKey: key('prompt.context.decimalSide'),
      promptValues: { area: dsp(area, 'decimal') },
      response: numeric(side, 'decimal'),
      explanationKey: key('explain.context.decimalSide'),
      explanationValues: { area: dsp(area, 'decimal'), side: dsp(side, 'decimal') },
      traps: dedupeTraps([{ answer: t(rat(tenths, 100), 'decimal'), messageKey: key('trap.decimalPlaces') }, { answer: t(rat(area.n, area.d * 2), 'decimal'), messageKey: key('trap.halved') }], [t(side, 'decimal')]),
      answerText: t(side, 'decimal'),
    });
  }
  if (kind === 'tiles') {
    const side = ints(random, 6, 20);
    return make(ctx, 'squareContext', {
      promptKey: key('prompt.context.tiles'),
      promptValues: { tiles: side * side },
      response: numeric(rat(side), 'auto'),
      explanationKey: key('explain.context.tiles'),
      explanationValues: { tiles: side * side, side },
      traps: dedupeTraps([{ answer: t(rat(side * side, 2)), messageKey: key('trap.halved') }], [String(side)]),
      answerText: String(side),
    });
  }
  const [a, b, c] = pickRandom(random, TRIPLES);
  return make(ctx, 'squareContext', {
    promptKey: key('prompt.context.twoSquares'),
    promptValues: { first: a * a, second: b * b },
    response: numeric(rat(c), 'auto'),
    explanationKey: key('explain.context.twoSquares'),
    explanationValues: { first: a * a, second: b * b, total: a * a + b * b, side: c, sum: a + b },
    traps: dedupeTraps([{ answer: String(a + b), messageKey: key('trap.splitRoot') }], [String(c)]),
    answerText: String(c),
  });
}

// --- principal root of a square --------------------------------------------------------------------------------------------

function rootOfSquare(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const kind = pickRandom(random, ['squareInside', 'squareInside', 'squareOutside', 'minusInFront']);
  const s = ints(random, 2, 12);
  let tree: Node;
  let answer: number;
  let trap: number;
  if (kind === 'squareInside') {
    tree = sq(power(-s, 2));
    answer = s;
    trap = -s;
  } else if (kind === 'squareOutside') {
    tree = pw(grp(root(s * s)), 2);
    answer = s * s;
    trap = s;
  } else {
    tree = neg1(root(s * s));
    answer = -s;
    trap = s;
  }
  return make(ctx, 'rootOfSquare', {
    promptKey: key('prompt.rootOfSquare'),
    ...withTree(tree),
    response: numeric(rat(answer), 'auto'),
    explanationKey: key(`explain.rootOfSquare.${kind}`),
    explanationValues: { s, square: s * s, answer: display(String(answer)) },
    steps: [traceLines(tree).join('  →  ')],
    traps: dedupeTraps([{ answer: String(trap), messageKey: key(`trap.rootOfSquare.${kind}`) }], [String(answer)]),
    answerText: String(answer),
  });
}

function squareEquation(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const kind = pickRandom(random, ['two', 'two', 'zero', 'negative', 'notSquare']);
  const s = ints(random, 2, 12);
  const target = kind === 'zero' ? 0 : kind === 'negative' ? -(s * s) : kind === 'notSquare' ? s * s + 1 : s * s;
  const solutions: Rational[] = kind === 'two' ? [rat(-s), rat(s)] : kind === 'zero' ? [rat(0)] : [];
  const equation = `x^2 = ${display(String(target))}`;
  const traps: Trap[] =
    kind === 'two' ? [{ answer: encodeSet([rat(s)]), messageKey: key('trap.missingNegativeRoot') }] : kind === 'negative' ? [{ answer: encodeSet([rat(s)]), messageKey: key('trap.negativeSquare') }] : [];
  return make(ctx, 'squareEquation', {
    promptKey: key('prompt.squareEquation'),
    promptValues: { eq: prose(equation) },
    expression: equation,
    response: { type: 'set', solutions, style: 'auto' },
    explanationKey: key(`explain.squareEquation.${kind}`),
    explanationValues: { eq: prose(equation), s, square: s * s },
    traps,
    answerText: solutions.length === 0 ? NO_SOLUTION : solutions.map((value) => dsp(value)).join(' , '),
  });
}

// --- mixed review ---------------------------------------------------------------------------------------------------------------

interface MixedTemplate {
  id: string;
  advanced: boolean;
  build: (random: Random) => { tree: Node; wrong: Node | null; wrongKey: string };
}

const MIXED: MixedTemplate[] = [
  {
    id: 'barFirst',
    advanced: false,
    build: (random) => {
      const [a, b] = pickRandom(random, TRIPLES);
      const z = ints(random, 1, 6);
      // The slip: the bar covers only the first number, so √(a² + b²) + z becomes √(a²) + b² + z.
      return { tree: bin('+', sq(bin('+', N(a * a), N(b * b))), N(z)), wrong: bin('+', bin('+', root(a * a), N(b * b)), N(z)), wrongKey: 'trap.barShort' };
    },
  },
  {
    id: 'rootProductPower',
    advanced: false,
    build: (random) => {
      const a = ints(random, 2, 5);
      const b = ints(random, 2, 9);
      const c = ints(random, 2, 4);
      return { tree: bin('-', bin('×', N(a), root(b * b)), power(c, 2)), wrong: null, wrongKey: '' };
    },
  },
  {
    id: 'rootDivPower',
    advanced: false,
    build: (random) => {
      const a = ints(random, 2, 6) * 5;
      const c = ints(random, 2, 3);
      return { tree: bin('+', bin('÷', root(a * a), N(5)), power(c, 3)), wrong: null, wrongKey: '' };
    },
  },
  {
    id: 'rootPrecedence',
    advanced: false,
    build: (random) => {
      const a = ints(random, 3, 12);
      const b = ints(random, 2, 6);
      const c = ints(random, 2, 4);
      return { tree: bin('-', root(a * a), bin('×', root(b * b), N(c))), wrong: bin('×', bin('-', root(a * a), root(b * b)), N(c)), wrongKey: 'signedFoundation.precedence.trap.noPrecedence' };
    },
  },
  {
    id: 'rootPlusPower',
    advanced: false,
    build: (random) => {
      const a = ints(random, 2, 9);
      const b = ints(random, 2, 6);
      return { tree: bin('+', root(a * a), power(b, 2)), wrong: root(a * a + b * b), wrongKey: 'trap.mergedRoot' };
    },
  },
  {
    id: 'nestedRoot',
    advanced: true,
    build: (random) => {
      const inner = ints(random, 2, 6);
      const m = ints(random, inner + 1, 9);
      return { tree: sq(bin('+', root(inner * inner), N(m * m - inner))), wrong: null, wrongKey: '' };
    },
  },
  {
    id: 'differenceUnderBar',
    advanced: true,
    build: (random) => {
      const [a, , c] = pickRandom(random, TRIPLES);
      const k = ints(random, 2, 4);
      // The slip: √(c² − a²) read as √(c²) − √(a²).
      return {
        tree: bin('-', bin('×', sq(bin('-', N(c * c), N(a * a))), N(2)), power(k, 2)),
        wrong: bin('-', bin('×', bin('-', root(c * c), root(a * a)), N(2)), power(k, 2)),
        wrongKey: 'trap.splitRoot',
      };
    },
  },
  {
    id: 'squareOfRootDifference',
    advanced: true,
    build: (random) => {
      const a = ints(random, 3, 12);
      const b = ints(random, 1, 5);
      return { tree: pw(grp(bin('-', root(a * a), N(b)), 'square'), 2), wrong: null, wrongKey: '' };
    },
  },
  {
    id: 'rootsOverBar',
    advanced: true,
    build: (random) => {
      const a = ints(random, 2, 12);
      const b = ints(random, 2, 12);
      const c = ints(random, 2, 14);
      return { tree: fr(bin('+', root(a * a), root(b * b)), N(c)), wrong: null, wrongKey: '' };
    },
  },
];

function mixedTree(random: Random, difficulty: SignedDifficulty, wholeSteps = true): { tree: Node; wrong: Node | null; wrongKey: string; id: string } {
  const pool = MIXED.filter((template) => difficulty === 'advanced' || !template.advanced);
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const template = pickRandom(random, pool);
    const built = template.build(random);
    const value = evaluate(built.tree);
    if (isUndefined(value) || !magnitudeAtMost(value, 600)) continue;
    if (!wellBehaved(built.tree, { limit: 600, wholeSteps })) continue;
    return { ...built, id: template.id };
  }
  throw new Error('could not build a mixed expression');
}

function mixedExpr(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const { tree, wrong, wrongKey, id } = mixedTree(random, difficulty);
  const value = valueOf(tree);
  const wrongValue = wrong ? evaluate(wrong) : null;
  return make(ctx, 'mixedExpr', {
    promptKey: key('prompt.mixedExpr'),
    ...withTree(tree),
    response: numeric(value, 'auto'),
    explanationKey: key('explain.mixedExpr'),
    explanationValues: { answer: dsp(value), template: id },
    steps: [traceLines(tree).join('  →  ')],
    traps: dedupeTraps(
      [
        ...(wrongValue && !isUndefined(wrongValue) && wrongKey ? [{ answer: t(wrongValue), messageKey: wrongKey.startsWith('signedFoundation') ? wrongKey : key(wrongKey) }] : []),
        { answer: t(neg(value)), messageKey: 'signedFoundation.precedence.trap.signSlip' },
      ],
      [t(value)],
    ),
    answerText: t(value),
  });
}

function rootStepSolve(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const { tree } = mixedTree(random, difficulty);
  const value = valueOf(tree);
  const guided = difficulty !== 'advanced';
  const style: NumberStyle = value.d === 1 ? 'auto' : 'fraction';
  return make(ctx, 'rootStepSolve', {
    promptKey: `signedFoundation.precedence.prompt.${guided ? 'stepSolve' : 'stepSolveFinal'}`,
    ...withTree(tree),
    response: { type: 'solve', tree, guided, style },
    explanationKey: 'signedFoundation.precedence.explain.stepSolve',
    explanationValues: { answer: dsp(value, style) },
    steps: [traceLines(tree).join('  →  ')],
    answerText: t(value, style),
  });
}

// --- no value --------------------------------------------------------------------------------------------------------------------

function rootUndefined(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const a = ints(random, 2, 12);
  const b = a + ints(random, 3, 20);
  const c = ints(random, 2, 9);
  const trees: Node[] = [
    sq(bin('-', N(a), N(b))),
    bin('+', N(c), sq(bin('-', N(a), N(b)))),
    bin('×', root(c * c), sq(bin('-', N(a), power(b, 2)))),
    root(-(a * a)),
  ];
  const tree = pickRandom(random, trees);
  if (!isUndefined(evaluate(tree))) throw new Error('expected an undefined expression');
  return make(ctx, 'rootUndefined', {
    promptKey: 'signedFoundation.precedence.prompt.undefinedIntermediate',
    ...withTree(tree),
    response: { type: 'solve', tree, guided: true, style: 'auto' },
    explanationKey: key('explain.rootUndefined'),
    steps: [traceLines(tree, 'undefined').join('  →  ')],
    answerText: 'undefined',
  });
}

function impossible(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const [a, b, c] = pickRandom(random, TRIPLES);
    const s = ints(random, 2, 9);
    const noValue: Node[] = [sq(N(-(s * s))), sq(bin('-', N(a * a), N(c * c))), sq(neg1(power(s, 2))), sq(bin('-', N(b), N(b + s)))];
    const fine: Node[] = [sq(bin('-', N(c * c), N(a * a))), sq(N(0)), neg1(root(s * s)), sq(power(-s, 2)), pw(grp(root(a * a)), 2), sq(bin('+', N(a * a), N(b * b)))];
    const bad = pickRandom(random, noValue);
    const good = shuffle(fine, random).slice(0, 3);
    if (!good.every((tree) => !isUndefined(evaluate(tree))) || !isUndefined(evaluate(bad))) continue;
    const labels = [bad, ...good].map((tree) => toText(tree));
    if (new Set(labels).size !== 4) continue;
    const options = mathOptions(shuffle(labels, random));
    return make(ctx, 'impossible', {
      promptKey: key('prompt.impossible'),
      response: { type: 'choice', options, correctIds: [toText(bad)] },
      explanationKey: key('explain.impossible'),
      explanationValues: { answer: proseOf(bad) },
      traps: good.map((tree) => ({ answer: toText(tree), messageKey: key('trap.hasValue') })),
      answerText: toText(bad),
    });
  }
  throw new Error('could not build an impossible-expression question');
}

type Verdict = 'true' | 'false' | 'noValue';

function claimVerdict(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const s = ints(random, 2, 12);
  const [a, b, c] = pickRandom(random, TRIPLES);
  const claims: Array<[Node, Node]> = [
    [root(s * s), N(s)],
    [root(s * s), N(-s)],
    [root(-(s * s)), N(s)],
    [root(-(s * s)), N(-s)],
    [sq(power(-s, 2)), N(s)],
    [sq(power(-s, 2)), N(-s)],
    [sq(bin('+', N(a * a), N(b * b))), bin('+', N(a), N(b))],
    [sq(bin('+', N(a * a), N(b * b))), N(c)],
    [sq(bin('-', N(c * c), N(a * a))), bin('-', N(c), N(a))],
    [pw(grp(root(s * s)), 2), N(s * s)],
  ];
  const [left, right] = pickRandom(random, claims);
  const l = evaluate(left);
  const r = evaluate(right);
  const verdict: Verdict = isUndefined(l) || isUndefined(r) ? 'noValue' : eq(l, r) ? 'true' : 'false';
  const options = keyOptions(key('verdict'), ['true', 'false', 'noValue']);
  const claim = `${toText(left)} = ${toText(right)}`;
  return make(ctx, 'claimVerdict', {
    promptKey: key('prompt.claimVerdict'),
    expression: claim,
    response: { type: 'choice', options, correctIds: [verdict] },
    explanationKey: key(`explain.claimVerdict.${verdict}`),
    explanationValues: { claim: prose(claim), left: dsp(isUndefined(l) ? rat(0) : l, 'fraction'), right: dsp(isUndefined(r) ? rat(0) : r, 'fraction') },
    traps: trapsFor(options, [verdict], (id) => key(`trap.verdict.${id}`)),
    answerText: verdict,
  });
}

// --- diagnosing mistakes -----------------------------------------------------------------------------------------------------

type Mistake = 'splitSum' | 'plusMinus' | 'negativeRadicand' | 'halved' | 'decimalPlaces' | 'negativeResult';
const MISTAKES: Mistake[] = ['splitSum', 'plusMinus', 'negativeRadicand', 'halved', 'decimalPlaces', 'negativeResult'];

function mistakeStatement(random: Random, mistake: Mistake): { text: string; correctText: string } {
  const [a, b, c] = pickRandom(random, TRIPLES);
  const s = ints(random, 3, 12);
  switch (mistake) {
    case 'splitSum':
      return { text: `√(${a * a} + ${b * b}) = ${a} + ${b} = ${a + b}`, correctText: String(c) };
    case 'plusMinus':
      return { text: `√(${s * s}) = ±${s}`, correctText: String(s) };
    case 'negativeRadicand':
      return { text: `√(−${s * s}) = −${s}`, correctText: '' };
    case 'halved':
      return { text: `√(${s * s}) = ${t(rat(s * s, 2))}`, correctText: String(s) };
    case 'decimalPlaces': {
      const tenths = ints(random, 2, 9);
      return { text: `√(${dsp(rat(tenths * tenths, 100), 'decimal')}) = ${dsp(rat(tenths, 100), 'decimal')}`, correctText: dsp(rat(tenths, 10), 'decimal') };
    }
    case 'negativeResult':
      return { text: `√(${s * s}) = −${s}`, correctText: String(s) };
  }
}

function errorDiagnose(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const mistake = pickRandom(random, MISTAKES);
  const { text, correctText } = mistakeStatement(random, mistake);
  const labels = shuffle([mistake, ...shuffle(MISTAKES.filter((id) => id !== mistake), random).slice(0, 3)], random);
  const options = keyOptions(key('diagnose'), labels);
  return make(ctx, 'errorDiagnose', {
    promptKey: key('prompt.errorDiagnose'),
    promptValues: { eq: prose(text) },
    expression: display(text),
    response: { type: 'choice', options, correctIds: [mistake] },
    explanationKey: key(`explain.errorDiagnose.${mistake}`),
    explanationValues: { right: correctText, eq: prose(text) },
    traps: trapsFor(options, [mistake], () => key('trap.diagnoseOther')),
    answerText: mistake,
  });
}

function counterexample(ctx: Ctx): SignedQuestion {
  const a = vr('a');
  const b = vr('b');
  const left = sq(bin('+', a, b));
  const right = bin('+', sq(a), sq(b));
  const domain: Constraint = { kind: 'perfectSquare' };
  const claim = `${toText(left)} = ${toText(right)}`;
  const example = [rat(9), rat(16)];
  return make(ctx, 'counterexample', {
    promptKey: key('prompt.counterexample'),
    expression: claim,
    response: { type: 'open', vars: ['a', 'b'], domains: [domain, domain], holds: false, conditions: [cond(left, '=', right)], style: 'auto', example },
    explanationKey: key('explain.counterexample'),
    explanationValues: { example: 'a = 9, b = 16' },
    answerText: 'a = 9, b = 16',
  });
}

function integersBetween(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const a = ints(random, 2, 60);
    const b = a + ints(random, 12, 80);
    const count = Array.from({ length: 40 }, (_, n) => n).filter((n) => a < n * n && n * n < b).length;
    if (count < 1 || count > 8) continue;
    const inclusive = Array.from({ length: 40 }, (_, n) => n).filter((n) => a <= n * n && n * n <= b).length;
    return make(ctx, 'integersBetween', {
      promptKey: key('prompt.integersBetween'),
      promptValues: { a, b },
      expression: `√(${a}) < n < √(${b})`,
      response: numeric(rat(count), 'auto'),
      explanationKey: key('explain.integersBetween'),
      explanationValues: { a, b, count },
      traps: dedupeTraps(
        [
          { answer: String(inclusive), messageKey: key('trap.endpointsIncluded') },
          { answer: String(b - a - 1), messageKey: key('trap.countRadicands') },
        ],
        [String(count)],
      ),
      answerText: String(count),
    });
  }
  throw new Error('could not build an integers-between question');
}

function compareRootsPowers(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const s = ints(random, 2, 9);
  const k = ints(random, 2, 5);
  const tenths = ints(random, 2, 8);
  const pairs: Array<[Node, Node]> = [
    [root(s * s), power(s, 2)],
    [sq(power(-s, 2)), power(-s, 2)],
    [pw(grp(root(s * s)), 2), root(s * s)],
    [sq(pw(num(k), 4)), power(k, 2)],
    [root(rat(tenths * tenths, 100), 'decimal'), power(rat(tenths, 10), 2, 'decimal')],
    [root(rat(1, 4), 'fraction'), power(rat(1, 2), 2, 'fraction')],
    [root(s * s), neg1(power(s, 2))],
  ];
  const [left, right] = pickRandom(random, pairs);
  const l = valueOf(left);
  const r = valueOf(right);
  const answer = compareValues(l, r);
  return make(ctx, 'compareRootsPowers', {
    promptKey: key('prompt.compareRootsPowers'),
    expression: `${toText(left)}  □  ${toText(right)}`,
    response: { type: 'choice', options: COMPARISON_OPTIONS, correctIds: [answer] },
    explanationKey: key('explain.compareRootsPowers'),
    explanationValues: { left: proseOf(left), right: proseOf(right), lv: dsp(l, 'fraction'), rv: dsp(r, 'fraction') },
    traps: trapsFor(COMPARISON_OPTIONS, [answer], () => key('trap.compareRootsPowers')),
    answerText: answer,
  });
}

// --- dispatch ---------------------------------------------------------------------------------------------------------------------

const BUILDERS: Record<string, (ctx: Ctx) => SignedQuestion> = {
  squareSide,
  perfectRoot,
  principalChoice,
  whichPerfectSquare,
  rootNextOp,
  rationalRoot,
  bounds,
  compareRoots,
  reverseRoot,
  radicalBar,
  squareContext,
  rootOfSquare,
  squareEquation,
  mixedExpr,
  rootStepSolve,
  rootUndefined,
  impossible,
  claimVerdict,
  errorDiagnose,
  counterexample,
  integersBetween,
  compareRootsPowers,
};

export function buildRootsQuestion(input: { family: string; difficulty: SignedDifficulty; random: Random; id: string }): SignedQuestion {
  const builder = BUILDERS[input.family];
  if (!builder) throw new Error(`unknown roots family ${input.family}`);
  return builder({ random: input.random, difficulty: input.difficulty, id: input.id });
}

export function generateRootsQuestions(input: { difficulty: SignedDifficulty; count: number; seed?: number; mode?: TrainingMode }) {
  const { difficulty, count, mode } = input;
  const seed = input.seed ?? newSeed();
  const families = mode === 'challenge' ? FLUENCY_FAMILIES : ROOTS_FAMILIES[difficulty];
  const offset = seed % families.length;
  return buildSession(count, seed, (index, random) => {
    const family = familyForIndex(families, index, random, offset);
    const id = `roots-${difficulty}-${index}-${family}-${randomInt(random, 0, 99999)}`;
    return buildRootsQuestion({ family, difficulty, random, id });
  });
}

export const rootsActivity = defineSignedActivity({
  id: 'signedRoots',
  i18nPrefix: PREFIX,
  rulesVersion: 1,
  fluency: true,
  generate: generateRootsQuestions,
});
