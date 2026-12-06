/**
 * Question generator for the Grade 7 "Absolute Value" unit.
 *
 * Absolute value is taught as a DISTANCE from zero on the number line, never
 * as "removing the minus sign". Every question is plain data (see
 * `../question.ts`); grading is mathematical, so open-ended questions carry a
 * `Constraint`, and "find all the numbers" questions carry a complete `set`.
 *
 * Difficulty reflects cognitive load rather than bigger numbers: basic is
 * recognition and direct calculation, intermediate combines ideas (decimals,
 * fractions, scales, inequalities, context), advanced is abstract reasoning
 * (letters, counterexamples, reverse and impossible problems).
 */
import {
  abs,
  add,
  cmp,
  eq,
  formatRational,
  isInteger,
  mul,
  neg,
  rat,
  sign,
  sub,
  uniqueValues,
  type NumberStyle,
  type Rational,
} from '../rational';
import { tickAt } from '../numberLineModel';
import {
  encodeOrder,
  encodePair,
  encodeSet,
  gradeAnswer,
  satisfies,
  type ChoiceOption,
  type Constraint,
  type LinePoint,
  type LineSpec,
  type PairRelation,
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
  createSeededRandom,
  defineSignedActivity,
  distinctValues,
  familyForIndex,
  makeScale,
  newSeed,
  pickRandom,
  randomFraction,
  randomInt,
  randomNonZero,
  randomTenths,
  shuffle,
  type Random,
} from '../generatorKit';

// --- the family table ---------------------------------------------------------

export interface FamilyInfo {
  family: string;
  skill: string;
  difficulties: SignedDifficulty[];
  response: string;
}

export const FAMILIES: FamilyInfo[] = [
  { family: 'calcAbs', skill: 'Evaluate |x| for integers, zero, decimals and fractions', difficulties: ['basic', 'intermediate'], response: 'numeric|choice' },
  { family: 'distanceFromZero', skill: 'Read the distance of a point from zero on a line (any scale)', difficulties: ['basic', 'intermediate'], response: 'numeric|pickPoint' },
  { family: 'compareAbs', skill: 'Compare two absolute values with < = >', difficulties: ['basic', 'intermediate'], response: 'choice' },
  { family: 'compareSignedWithAbs', skill: 'Compare a signed number with an absolute value', difficulties: ['basic', 'intermediate', 'advanced'], response: 'choice' },
  { family: 'outsideMinus', skill: 'Evaluate a minus sign outside the bars', difficulties: ['basic', 'intermediate', 'advanced'], response: 'numeric' },
  { family: 'findWithAbs', skill: 'Find a number with a stated absolute value or constraints', difficulties: ['intermediate', 'advanced'], response: 'numeric' },
  { family: 'findBoth', skill: 'Find both numbers with a given absolute value', difficulties: ['basic', 'intermediate', 'advanced'], response: 'set' },
  { family: 'impossible', skill: 'Recognise a condition no number can meet', difficulties: ['advanced'], response: 'set|choice' },
  { family: 'absInequality', skill: 'Integers meeting an absolute-value inequality', difficulties: ['intermediate', 'advanced'], response: 'set|numeric' },
  { family: 'greaterAbsPoint', skill: 'Which lettered point has the greater (smaller) absolute value', difficulties: ['basic', 'intermediate'], response: 'pickPoint' },
  { family: 'unknownPoints', skill: 'Reason about points with no numbers: |a| vs |b|, a vs b', difficulties: ['advanced'], response: 'choice' },
  { family: 'orderingVsAbs', skill: 'Order by value versus by absolute value', difficulties: ['intermediate'], response: 'order|choice' },
  { family: 'conceptualTF', skill: 'True/false reasoning and counterexamples', difficulties: ['basic', 'advanced'], response: 'choice|numeric|pair' },
  { family: 'fractionsDecimalsAbs', skill: 'Absolute value with fractions and decimals', difficulties: ['intermediate', 'advanced'], response: 'numeric|choice' },
  { family: 'fourthTick', skill: 'The 4th tick is not necessarily 4: use the scale', difficulties: ['intermediate'], response: 'numeric' },
  { family: 'realWorldAbs', skill: 'Distance from a reference point in a real situation', difficulties: ['basic', 'intermediate'], response: 'numeric' },
  { family: 'reverseAbs', skill: 'Reverse problems: build numbers from their absolute value', difficulties: ['advanced'], response: 'pair|numeric' },
  { family: 'absExpression', skill: 'Evaluate expressions such as |a| + |b|', difficulties: ['advanced'], response: 'numeric' },
];

// --- copy keys -------------------------------------------------------------------

const ROOT = 'signedFoundation.absolute';
const P = (name: string): string => `${ROOT}.prompt.${name}`;
const E = (name: string): string => `${ROOT}.explain.${name}`;
const T = (name: string): string => `${ROOT}.trap.${name}`;

// --- small helpers ---------------------------------------------------------------

interface Ctx {
  random: Random;
  difficulty: SignedDifficulty;
  index: number;
}

type Body = Omit<SignedQuestion, 'id' | 'unit' | 'family' | 'difficulty'>;

const fmt = (value: Rational, style: NumberStyle = 'auto'): string => formatRational(value, style);
const plus = (value: Rational, style: NumberStyle = 'auto'): string => (sign(value) > 0 ? `+${fmt(value, style)}` : fmt(value, style));
const barsOf = (value: Rational, style: NumberStyle = 'auto'): string => `|${plus(value, style)}|`;
const joinValues = (values: Rational[], style: NumberStyle): string => values.map((value) => fmt(value, style)).join(', ');

/** Builds the question, dropping any trap that is actually a correct answer or a duplicate. */
function finish(c: Ctx, family: string, body: Body): SignedQuestion {
  const question: SignedQuestion = {
    id: `abs-${c.difficulty}-${c.index}`,
    unit: 'absolute',
    family,
    difficulty: c.difficulty,
    ...body,
  };
  if (question.traps) {
    const seen = new Set<string>();
    const kept = question.traps.filter((trap) => {
      if (seen.has(trap.answer) || gradeAnswer(question, trap.answer)) return false;
      seen.add(trap.answer);
      return true;
    });
    if (kept.length > 0) question.traps = kept;
    else delete question.traps;
  }
  return question;
}

const exact = (answer: Rational, style: NumberStyle): ResponseSpec => ({
  type: 'numeric',
  accept: { kind: 'equals', values: [answer] },
  style,
  example: answer,
});

const numTrap = (value: Rational, style: NumberStyle, messageKey: string): Trap => ({
  answer: fmt(value, style),
  messageKey,
});

const symbolResponse = (symbol: string): ResponseSpec => ({ type: 'choice', options: COMPARISON_OPTIONS, correctIds: [symbol] });
const trueFalse = (truth: boolean): ResponseSpec => ({ type: 'choice', options: TRUE_FALSE_OPTIONS, correctIds: [truth ? 'true' : 'false'] });
const yesNoOptions: ChoiceOption[] = [
  { id: 'yes', labelKey: 'signedFoundation.common.yes' },
  { id: 'no', labelKey: 'signedFoundation.common.no' },
];

const LETTERS = ['A', 'B', 'C', 'P', 'Q', 'R', 'T'];
const letters = (random: Random, count: number): string[] => shuffle(LETTERS, random).slice(0, count);

/** A line from -half*step to +half*step; zero is tick number `half`. */
const scaleOf = (half: number, step: Rational) => makeScale(neg(mul(step, rat(half))), mul(step, rat(half)), step);

const fraction = (random: Random, maxWhole: number, denominators: number[] = [2, 3, 4, 5, 8]): Rational => {
  let value = randomFraction(random, pickRandom(random, denominators), maxWhole);
  while (isInteger(value)) value = randomFraction(random, pickRandom(random, denominators), maxWhole);
  return value;
};

const signedRandom = (random: Random, magnitude: Rational): Rational => (random() < 0.5 ? neg(magnitude) : magnitude);

// --- sides of a comparison (also used by fractionsDecimalsAbs) ---------------------

type SideKind = 'num' | 'abs' | 'negAbs';
interface Side {
  kind: SideKind;
  value: Rational;
  style?: NumberStyle;
}

const sideValue = (side: Side): Rational => (side.kind === 'num' ? side.value : side.kind === 'abs' ? abs(side.value) : neg(abs(side.value)));
const sideText = (side: Side): string => {
  const text = plus(side.value, side.style);
  return side.kind === 'num' ? `(${text})` : side.kind === 'abs' ? `|${text}|` : `-|${text}|`;
};
/** What a child gets by treating the bars as brackets. */
const sideDropBars = (side: Side): Rational => (side.kind === 'negAbs' ? neg(side.value) : side.value);
/** What a child gets by ignoring the minus outside the bars. */
const sideDropMinus = (side: Side): Rational => (side.kind === 'negAbs' ? abs(side.value) : sideValue(side));

function compareQuestion(c: Ctx, family: string, left: Side, right: Side, explainKey: string): SignedQuestion {
  const lv = sideValue(left);
  const rv = sideValue(right);
  const symbol = comparisonOf(lv, rv);
  const dropBars = comparisonOf(sideDropBars(left), sideDropBars(right));
  const dropMinus = comparisonOf(sideDropMinus(left), sideDropMinus(right));
  const style = left.style ?? right.style ?? 'auto';
  const lt = sideText(left);
  const rt = sideText(right);
  return finish(c, family, {
    promptKey: P('compare'),
    expression: `${lt} □ ${rt}`,
    response: symbolResponse(symbol),
    explanationKey: explainKey,
    explanationValues: { left: fmt(lv, style), right: fmt(rv, style), symbol },
    steps: [`${lt} = ${fmt(lv, style)}`, `${rt} = ${fmt(rv, style)}`, `${fmt(lv, style)} ${symbol} ${fmt(rv, style)}`],
    traps: [
      { answer: dropBars, messageKey: T('valueVsAbs') },
      { answer: dropMinus, messageKey: T('outsideMinus') },
    ],
    answerText: symbol,
  });
}

// --- 1. calcAbs ---------------------------------------------------------------------

function numericCalc(c: Ctx, family: string, value: Rational, style: NumberStyle, promptKey = P('calc')): SignedQuestion {
  const answer = abs(value);
  const text = barsOf(value, style);
  return finish(c, family, {
    promptKey,
    expression: `${text} = ?`,
    response: exact(answer, style),
    explanationKey: sign(value) === 0 ? E('zero') : E('distance'),
    explanationValues: { value: fmt(value, style), result: fmt(answer, style) },
    steps: [`${text} = ${fmt(answer, style)}`],
    traps: sign(value) === 0 ? [] : [numTrap(neg(answer), style, T('distanceNotNegative'))],
    answerText: fmt(answer, style),
  });
}

function calcAbs(c: Ctx): SignedQuestion {
  const { random, difficulty } = c;
  if (difficulty === 'basic') {
    const variant = pickRandom(random, ['int', 'int', 'zero', 'big', 'choice'] as const);
    if (variant === 'zero') return numericCalc(c, 'calcAbs', rat(0), 'auto');
    if (variant === 'big') return numericCalc(c, 'calcAbs', rat(randomInt(random, 100, 2999) * (random() < 0.5 ? -1 : 1)), 'auto');
    if (variant === 'int') return numericCalc(c, 'calcAbs', randomNonZero(random, 12), 'auto');
    // Textbook style: which of these equations is true?
    const value = randomNonZero(random, 9);
    const answer = abs(value);
    const labels = [answer, neg(answer), rat(0)].map((result) => `${barsOf(value)} = ${fmt(result)}`);
    const wrongNegative = `${barsOf(value)} = ${fmt(neg(answer))}`;
    return finish(c, 'calcAbs', {
      promptKey: P('calcTrue'),
      response: {
        type: 'choice',
        options: shuffle(labels, random).map((label) => ({ id: label, label })),
        correctIds: [`${barsOf(value)} = ${fmt(answer)}`],
      },
      explanationKey: E('distance'),
      explanationValues: { value: fmt(value), result: fmt(answer) },
      steps: [`${barsOf(value)} = ${fmt(answer)}`],
      traps: [{ answer: wrongNegative, messageKey: T('distanceNotNegative') }],
      answerText: `${barsOf(value)} = ${fmt(answer)}`,
    });
  }
  const variant = pickRandom(random, ['tenths', 'fraction', 'tenths', 'fraction'] as const);
  if (variant === 'tenths') return numericCalc(c, 'calcAbs', randomTenths(random, 9), 'auto');
  return numericCalc(c, 'calcAbs', fraction(random, randomInt(random, 2, 15)), 'mixed');
}

// --- 2. distanceFromZero ----------------------------------------------------------

function distanceFromZero(c: Ctx): SignedQuestion {
  const { random, difficulty } = c;
  const basic = difficulty === 'basic';
  const step = basic ? rat(1) : pickRandom(random, [rat(2), rat(5), rat(1, 2), rat(10)]);
  const half = basic ? randomInt(random, 4, 7) : 5;
  const scale = scaleOf(half, step);
  const style: NumberStyle = 'decimal';
  const valueAt = (offset: number): Rational => tickAt(scale, half + offset);

  if (random() < 0.6) {
    const offset = randomInt(random, 1, half) * (random() < 0.5 ? -1 : 1);
    const value = valueAt(offset);
    const answer = abs(value);
    const line: LineSpec = {
      scale,
      labels: { kind: 'all' },
      points: [{ id: 'P', value, label: 'P' }],
      reveal: [{ kind: 'span', from: rat(0), to: value, label: fmt(answer, style) }],
    };
    return finish(c, 'distanceFromZero', {
      promptKey: P('distanceOf'),
      promptValues: { point: 'P' },
      line,
      response: exact(answer, style),
      explanationKey: E('distance'),
      explanationValues: { value: fmt(value, style), result: fmt(answer, style) },
      traps: offset < 0 ? [numTrap(value, style, T('distanceNotNegative'))] : [],
      answerText: fmt(answer, style),
    });
  }
  const offsets = shuffle(
    Array.from({ length: half }, (_, i) => i + 1),
    random,
  )
    .slice(0, 3)
    .map((k) => (random() < 0.5 ? -k : k));
  const names = letters(random, 3);
  const points: LinePoint[] = offsets.map((offset, i) => ({ id: names[i], value: valueAt(offset), label: names[i] }));
  const target = pickRandom(random, points);
  const distanceText = fmt(abs(target.value), style);
  return finish(c, 'distanceFromZero', {
    promptKey: P('pointAtDistance'),
    promptValues: { distance: distanceText },
    line: {
      scale,
      labels: { kind: 'all' },
      points,
      reveal: [{ kind: 'span', from: rat(0), to: target.value, label: distanceText }],
    },
    response: { type: 'pickPoint', correctIds: [target.id] },
    explanationKey: E('pointDistance'),
    explanationValues: { point: target.id, result: distanceText },
    answerText: target.id,
  });
}

// --- 3. compareAbs --------------------------------------------------------------------

function compareAbs(c: Ctx): SignedQuestion {
  const { random, difficulty } = c;
  if (difficulty === 'basic') {
    const a = randomNonZero(random, 12);
    const mode = pickRandom(random, ['mixed', 'mixed', 'mixed', 'equal', 'same'] as const);
    let b = randomNonZero(random, 12);
    if (mode === 'equal') b = neg(a);
    else if (mode === 'same') b = a;
    else if (sign(a) === sign(b)) b = neg(b);
    return compareQuestion(c, 'compareAbs', { kind: 'abs', value: a }, { kind: 'abs', value: b }, E('compareAbs'));
  }
  const variant = pickRandom(random, ['tenths', 'fraction'] as const);
  if (variant === 'tenths') {
    const [a, b] = distinctValues(2, () => randomTenths(random, 5));
    return compareQuestion(c, 'compareAbs', { kind: 'abs', value: a }, { kind: 'abs', value: signedRandom(random, abs(random() < 0.2 ? a : b)) }, E('compareAbs'));
  }
  const [a, b] = distinctValues(2, () => fraction(random, 2, [2, 3, 4, 5]));
  return compareQuestion(c, 'compareAbs', { kind: 'abs', value: a, style: 'fraction' }, { kind: 'abs', value: neg(b), style: 'fraction' }, E('compareAbs'));
}

// --- 4. compareSignedWithAbs --------------------------------------------------------

function compareSignedWithAbs(c: Ctx): SignedQuestion {
  const { random, difficulty } = c;
  const int = (limit: number): Rational => randomNonZero(random, limit);
  const flip = <T,>(a: T, b: T): [T, T] => (random() < 0.5 ? [a, b] : [b, a]);
  let sides: [Side, Side];
  if (difficulty === 'basic') {
    const num = int(9);
    const absSide = random() < 0.35 ? neg(num) : int(9);
    sides = flip({ kind: 'num', value: num }, { kind: 'abs', value: absSide });
  } else if (difficulty === 'intermediate') {
    const variant = pickRandom(random, ['decimal', 'fraction', 'negAbsInt', 'negAbsInt'] as const);
    if (variant === 'decimal') {
      const [a, b] = distinctValues(2, () => randomTenths(random, 6));
      sides = flip({ kind: 'num', value: a }, { kind: 'abs', value: b });
    } else if (variant === 'fraction') {
      const [a, b] = distinctValues(2, () => fraction(random, 1, [2, 3, 4, 5]));
      sides = flip({ kind: 'num', value: a, style: 'fraction' }, { kind: 'abs', value: neg(b), style: 'fraction' });
    } else {
      sides = flip({ kind: 'num', value: int(9) }, { kind: 'negAbs', value: int(9) });
    }
  } else {
    const variant = pickRandom(random, ['bothNeg', 'bothNegSame', 'negVsAbs', 'numVsNeg'] as const);
    const a = int(15);
    if (variant === 'bothNegSame') sides = [{ kind: 'negAbs', value: a }, { kind: 'negAbs', value: neg(a) }];
    else if (variant === 'bothNeg') sides = [{ kind: 'negAbs', value: a }, { kind: 'negAbs', value: distinctValues(1, () => int(15))[0] }];
    else if (variant === 'negVsAbs') sides = flip({ kind: 'negAbs', value: a }, { kind: 'abs', value: int(15) });
    else sides = flip({ kind: 'num', value: neg(abs(a)) }, { kind: 'negAbs', value: int(15) });
  }
  return compareQuestion(c, 'compareSignedWithAbs', sides[0], sides[1], E('compareSigned'));
}

// --- 5. outsideMinus ---------------------------------------------------------------------

function outsideMinus(c: Ctx): SignedQuestion {
  const { random, difficulty } = c;
  let value: Rational;
  let style: NumberStyle = 'auto';
  if (difficulty === 'basic') {
    value = random() < 0.15 ? rat(0) : randomNonZero(random, 12);
  } else if (difficulty === 'intermediate') {
    if (random() < 0.5) value = randomTenths(random, 9);
    else {
      value = fraction(random, 4);
      style = 'mixed';
    }
  } else {
    value = random() < 0.1 ? rat(0) : randomNonZero(random, 15);
  }
  const absolute = abs(value);
  const inner = barsOf(value, style);
  const double = difficulty === 'advanced' && random() < 0.7;
  const answer = double ? absolute : neg(absolute);
  const expression = double ? `-(-${inner}) = ?` : `-${inner} = ?`;
  return finish(c, 'outsideMinus', {
    promptKey: P('outsideMinus'),
    expression,
    response: exact(answer, style),
    explanationKey: double ? E('outsideMinusDouble') : E('outsideMinus'),
    explanationValues: { inner: fmt(value, style), abs: fmt(absolute, style), result: fmt(answer, style) },
    steps: double
      ? [`${inner} = ${fmt(absolute, style)}`, `-${inner} = ${fmt(neg(absolute), style)}`, `-(${fmt(neg(absolute), style)}) = ${fmt(answer, style)}`]
      : [`${inner} = ${fmt(absolute, style)}`, `-${inner} = ${fmt(answer, style)}`],
    traps: [numTrap(double ? neg(absolute) : absolute, style, T('outsideMinus'))],
    answerText: fmt(answer, style),
  });
}

// --- 6. findWithAbs --------------------------------------------------------------------

function findWithAbs(c: Ctx): SignedQuestion {
  const { random, difficulty } = c;
  const make = (promptKey: string, promptValues: Record<string, string>, accept: Constraint, example: Rational, style: NumberStyle, expression?: string) =>
    finish(c, 'findWithAbs', {
      promptKey,
      promptValues,
      expression,
      response: { type: 'numeric', accept, style, example },
      explanationKey: E('findWithAbs'),
      explanationValues: { example: fmt(example, style), abs: fmt(abs(example), style) },
      answerText: fmt(example, style),
    });

  if (difficulty === 'intermediate') {
    const variant = pickRandom(random, ['negGreater', 'posLess', 'absEquals', 'lessMixed'] as const);
    if (variant === 'negGreater') {
      const n = randomInt(random, 3, 9);
      return make(P('findNegGreater'), { n: String(n) }, { kind: 'all', of: [{ kind: 'sign', sign: 'negative' }, { kind: 'absGreater', bound: rat(n) }] }, rat(-(n + 1)), 'auto', `x < 0 , |x| > ${n}`);
    }
    if (variant === 'posLess') {
      const n = randomInt(random, 2, 6);
      return make(P('findPosLess'), { n: String(n) }, { kind: 'all', of: [{ kind: 'sign', sign: 'positive' }, { kind: 'absLess', bound: rat(n) }] }, rat(1), 'auto', `x > 0 , |x| < ${n}`);
    }
    if (variant === 'absEquals') {
      const n = randomInt(random, 2, 12);
      return make(P('findAbsEquals'), { n: String(n) }, { kind: 'absEquals', value: rat(n) }, rat(random() < 0.5 ? n : -n), 'auto', `|x| = ${n}`);
    }
    const bound = add(rat(randomInt(random, 1, 4)), rat(randomInt(random, 1, 6), pickRandom(random, [3, 4, 5, 7])));
    return make(P('findAbsLess'), { n: fmt(bound, 'mixed') }, { kind: 'absLess', bound }, rat(1), 'mixed', `|□| < ${fmt(bound, 'mixed')}`);
  }

  // advanced: two conditions at once
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const low = randomInt(random, -12, 4);
    const high = low + randomInt(random, 4, 9);
    const n = randomInt(random, 2, 7);
    const greater = random() < 0.6;
    const accept: Constraint = {
      kind: 'all',
      of: [{ kind: 'between', low: rat(low), high: rat(high) }, greater ? { kind: 'absGreater', bound: rat(n) } : { kind: 'absLess', bound: rat(n) }],
    };
    // A small search for an example; skip configurations with none or a trivial overlap.
    const examples: Rational[] = [];
    for (let quarter = low * 4; quarter <= high * 4; quarter += 2) {
      const candidate = rat(quarter, 4);
      if (satisfies(candidate, accept)) examples.push(candidate);
    }
    if (examples.length < 3) continue;
    const example = examples[Math.floor(examples.length / 2)];
    return make(
      P('findMulti'),
      { first: `${low} < x < ${high}`, second: `|x| ${greater ? '>' : '<'} ${n}` },
      accept,
      example,
      'auto',
    );
  }
  return make(P('findNegGreater'), { n: '8' }, { kind: 'all', of: [{ kind: 'sign', sign: 'negative' }, { kind: 'absGreater', bound: rat(8) }] }, rat(-9), 'auto', 'x < 0 , |x| > 8');
}

// --- 7. findBoth ----------------------------------------------------------------------

function setQuestion(c: Ctx, family: string, body: { promptKey: string; promptValues?: Record<string, string | number>; expression: string; solutions: Rational[]; style: NumberStyle; explanationKey: string; explanationValues?: Record<string, string | number>; steps?: string[] }): SignedQuestion {
  const { solutions, style, ...rest } = body;
  const traps: Trap[] =
    solutions.length === 2
      ? solutions.map((value) => ({ answer: encodeSet([value], style), messageKey: T('foundOne') }))
      : [];
  return finish(c, family, {
    ...rest,
    response: { type: 'set', solutions, style },
    traps,
    answerText: solutions.length === 0 ? '∅' : joinValues(solutions, style),
  });
}

function findBoth(c: Ctx): SignedQuestion {
  const { random, difficulty } = c;
  const both = (n: Rational, expression: string, style: NumberStyle, steps?: string[]) =>
    setQuestion(c, 'findBoth', {
      promptKey: P('findAll'),
      expression,
      solutions: [n, neg(n)],
      style,
      explanationKey: E('findBoth'),
      explanationValues: { abs: fmt(n, style), pos: fmt(n, style), neg: fmt(neg(n), style) },
      steps,
    });

  if (difficulty === 'basic') {
    if (random() < 0.15) {
      return setQuestion(c, 'findBoth', {
        promptKey: P('findAll'),
        expression: '|x| = 0',
        solutions: [rat(0)],
        style: 'auto',
        explanationKey: E('findBothZero'),
      });
    }
    const n = randomInt(random, 1, 12);
    return both(rat(n), `|x| = ${n}`, 'auto');
  }
  if (difficulty === 'intermediate') {
    const variant = pickRandom(random, ['decimal', 'fraction', 'ofAbs'] as const);
    if (variant === 'decimal') {
      const n = abs(randomTenths(random, 8));
      return both(n, `|x| = ${fmt(n)}`, 'auto');
    }
    if (variant === 'fraction') {
      const n = abs(fraction(random, 3, [2, 4]));
      return both(n, `|x| = ${fmt(n, 'fraction')}`, 'fraction');
    }
    const m = randomNonZero(random, 12);
    return both(abs(m), `|x| = ${barsOf(m)}`, 'auto');
  }
  const variant = pickRandom(random, ['plus', 'minus', 'double'] as const);
  if (variant === 'plus') {
    const k = randomInt(random, 1, 6);
    const n = randomInt(random, 1, 9);
    return both(rat(n), `|x| + ${k} = ${n + k}`, 'auto', [`|x| = ${n + k} - ${k} = ${n}`]);
  }
  if (variant === 'minus') {
    const k = randomInt(random, 1, 6);
    const n = randomInt(random, 1, 9);
    return both(rat(n), `|x| - ${k} = ${n - k}`, 'auto', [`|x| = ${n - k} + ${k} = ${n}`]);
  }
  const total = randomInt(random, 3, 19);
  const n = rat(total, 2);
  return both(n, `2 · |x| = ${total}`, 'decimal', [`|x| = ${total} : 2 = ${fmt(n, 'decimal')}`]);
}

// --- 8. impossible ----------------------------------------------------------------------

function impossible(c: Ctx): SignedQuestion {
  const { random } = c;
  const k = randomInt(random, 1, 9);
  const variant = pickRandom(random, ['eq', 'less', 'shifted', 'yesNo', 'yesNo', 'double', 'possible'] as const);
  const impossibleExpressions: Record<string, string> = {
    eq: `|x| = -${k}`,
    less: `|x| < -${k}`,
    shifted: `|x| + ${k + 3} = ${randomInt(random, 0, 2)}`,
    double: `2 · |x| = -${k * 2}`,
  };
  if (variant === 'yesNo' || variant === 'possible') {
    const possibleList = [`|x| = ${k}`, `|x| = 0`, `|x| < ${k}`, `|x| > ${k}`];
    const expression = variant === 'possible' ? pickRandom(random, possibleList) : pickRandom(random, [`|x| = -${k}`, `|x| < -${k}`, `|x| ≤ -${k}`]);
    const answer = variant === 'possible' ? 'yes' : 'no';
    return finish(c, 'impossible', {
      promptKey: P('hasSolution'),
      expression,
      response: { type: 'choice', options: yesNoOptions, correctIds: [answer] },
      explanationKey: answer === 'no' ? E('impossible') : E('possible'),
      explanationValues: { condition: expression },
      traps: answer === 'no' ? [{ answer: 'yes', messageKey: T('negativeDistance') }] : [{ answer: 'no', messageKey: 'signedFoundation.misconception.noneButThereAre' }],
      answerText: answer === 'no' ? '∅' : fmt(rat(0)),
    });
  }
  const expression = impossibleExpressions[variant];
  return setQuestion(c, 'impossible', {
    promptKey: P('findAll'),
    expression,
    solutions: [],
    style: 'auto',
    explanationKey: E('impossible'),
    explanationValues: { condition: expression },
  });
}

// --- 9. absInequality --------------------------------------------------------------------

type Op = '<' | '≤' | '>' | '≥';
const opHolds = (op: Op, left: Rational, right: Rational): boolean => {
  const result = cmp(left, right);
  return op === '<' ? result < 0 : op === '≤' ? result <= 0 : op === '>' ? result > 0 : result >= 0;
};

function absInequality(c: Ctx): SignedQuestion {
  const { random, difficulty } = c;
  const advanced = difficulty === 'advanced';

  if (random() < (advanced ? 0.2 : 0.3)) {
    const n = randomInt(random, 3, 9);
    const atMost = advanced ? random() < 0.5 : false;
    const answer = rat(atMost ? 2 * n + 1 : 2 * n - 1);
    const wrongNoNegatives = [rat(n - 1), rat(n)];
    const boundary = rat(atMost ? 2 * n - 1 : 2 * n + 1);
    return finish(c, 'absInequality', {
      promptKey: P(atMost ? 'countAtMost' : 'countLess'),
      promptValues: { n },
      response: exact(answer, 'auto'),
      explanationKey: E('countIntegers'),
      explanationValues: { n, low: atMost ? -n : -(n - 1), high: atMost ? n : n - 1, count: fmt(answer) },
      traps: [...wrongNoNegatives.map((value) => numTrap(value, 'auto', T('negativesToo'))), numTrap(boundary, 'auto', T('boundary'))],
      answerText: fmt(answer),
    });
  }

  const k = randomInt(random, advanced ? 3 : 2, advanced ? 6 : 4);
  const domain = advanced ? 8 : k + 3;
  const range = advanced && random() < 0.3;
  let expression: string;
  let holds: (x: Rational) => boolean;
  let op: Op | null = null;
  if (range) {
    const lowK = randomInt(random, 1, k - 1);
    expression = `${lowK} < |x| ≤ ${k}`;
    holds = (x) => cmp(abs(x), rat(lowK)) > 0 && cmp(abs(x), rat(k)) <= 0;
  } else {
    op = pickRandom(random, advanced ? (['>', '≥', '≤', '>'] as const) : (['<', '≤'] as const));
    const chosen = op;
    expression = `|x| ${chosen} ${k}`;
    holds = (x) => opHolds(chosen, abs(x), rat(k));
  }
  const domainValues = Array.from({ length: 2 * domain + 1 }, (_, i) => rat(i - domain));
  const solutions = domainValues.filter(holds);
  const traps: Trap[] = [];
  const positives = solutions.filter((value) => sign(value) > 0);
  if (positives.length > 0 && positives.length < solutions.length) traps.push({ answer: encodeSet(positives, 'auto'), messageKey: T('negativesToo') });
  if (op) {
    const edge = [rat(k), rat(-k)];
    const inclusive = op === '≤' || op === '≥';
    const wrong = inclusive ? solutions.filter((value) => !edge.some((e) => eq(e, value))) : uniqueValues([...solutions, ...edge]);
    traps.push({ answer: encodeSet(wrong, 'auto'), messageKey: T('boundary') });
  }
  return finish(c, 'absInequality', {
    promptKey: P('findAllIntegers'),
    promptValues: { from: String(-domain), to: String(domain) },
    expression,
    response: { type: 'set', solutions, style: 'auto' },
    explanationKey: E('absInequality'),
    explanationValues: { condition: expression, solutions: joinValues(solutions, 'auto') },
    traps,
    answerText: joinValues(solutions, 'auto'),
  });
}

// --- 10. greaterAbsPoint -------------------------------------------------------------------

function greaterAbsPoint(c: Ctx): SignedQuestion {
  const { random, difficulty } = c;
  const basic = difficulty === 'basic';
  const step = basic ? rat(1) : pickRandom(random, [rat(1), rat(2), rat(5), rat(1, 2), rat(10)]);
  const half = basic ? 5 : pickRandom(random, [5, 6]);
  const scale = scaleOf(half, step);
  const count = basic ? 2 : 3;
  const style: NumberStyle = 'decimal';
  const smaller = !basic && random() < 0.3;

  const offsets = shuffle(
    Array.from({ length: half }, (_, i) => i + 1),
    random,
  )
    .slice(0, count)
    .sort((a, b) => a - b);
  // Signs: both sides present. Half the time the farthest point is negative and the nearest positive.
  let signs: number[];
  if (random() < 0.5) {
    signs = offsets.map((_, i) => (i === offsets.length - 1 ? -1 : i === 0 ? 1 : random() < 0.5 ? 1 : -1));
  } else {
    signs = offsets.map(() => (random() < 0.5 ? 1 : -1));
    if (signs.every((s) => s === signs[0])) signs[randomInt(random, 0, count - 1)] *= -1;
  }
  const names = letters(random, count);
  const points: LinePoint[] = offsets.map((offset, i) => ({ id: names[i], value: tickAt(scale, half + signs[i] * offset), label: names[i] }));
  const ordered = [...points].sort((a, b) => cmp(abs(a.value), abs(b.value)));
  const winner = smaller ? ordered[0] : ordered[ordered.length - 1];
  const byValue = [...points].sort((a, b) => cmp(a.value, b.value));
  const naive = smaller ? byValue[0] : byValue[byValue.length - 1];
  const distances = points.map((point) => `${point.id}: ${fmt(abs(point.value), style)}`).join(', ');
  const line: LineSpec = {
    scale,
    labels: basic ? { kind: 'all' } : { kind: 'some', indices: [0, half, 2 * half] },
    points,
    reveal: points.map((point) => ({ kind: 'span', from: rat(0), to: point.value, label: `${point.id}: ${fmt(abs(point.value), style)}` })),
  };
  return finish(c, 'greaterAbsPoint', {
    promptKey: P(smaller ? 'pickSmaller' : 'pickGreater'),
    line,
    response: { type: 'pickPoint', correctIds: [winner.id] },
    explanationKey: E(smaller ? 'smallerAbs' : 'greaterAbs'),
    explanationValues: { winner: winner.id, distances },
    traps: [{ answer: naive.id, messageKey: T('valueVsAbs') }],
    answerText: winner.id,
  });
}

// --- 11. unknownPoints ------------------------------------------------------------------------

function unknownPoints(c: Ctx): SignedQuestion {
  const { random } = c;
  const variant = pickRandom(random, ['symbolAbs', 'symbolValue', 'both', 'both', 'lineStatement', 'lineStatement'] as const);

  if (variant === 'lineStatement') {
    const step = pickRandom(random, [rat(1), rat(2), rat(5)]);
    const half = 6;
    const scale = scaleOf(half, step);
    const offsets = distinctValues(2, () => rat(randomInt(random, 1, half - 1))).map((v) => v.n);
    const [mo, po] = [offsets[0] * (random() < 0.5 ? -1 : 1), offsets[1] * (random() < 0.5 ? -1 : 1)];
    const M = tickAt(scale, half + mo);
    const Pv = tickAt(scale, half + po);
    const threshold = mul(step, rat(randomInt(random, 1, half - 1)));
    const statements: { text: string; truth: boolean; naive: boolean }[] = [
      { text: '|M| > |P|', truth: cmp(abs(M), abs(Pv)) > 0, naive: cmp(M, Pv) > 0 },
      { text: '|M| < |P|', truth: cmp(abs(M), abs(Pv)) < 0, naive: cmp(M, Pv) < 0 },
      { text: `|P| > ${fmt(threshold)}`, truth: cmp(abs(Pv), threshold) > 0, naive: cmp(Pv, threshold) > 0 },
      { text: `|M| < ${fmt(threshold)}`, truth: cmp(abs(M), threshold) < 0, naive: cmp(M, threshold) < 0 },
    ];
    const statement = pickRandom(random, statements);
    return finish(c, 'unknownPoints', {
      promptKey: P('lineStatement'),
      expression: statement.text,
      line: {
        scale,
        labels: { kind: 'some', indices: Array.from({ length: half + 1 }, (_, i) => i * 2) },
        points: [
          { id: 'M', value: M, label: 'M' },
          { id: 'P', value: Pv, label: 'P' },
        ],
        reveal: [
          { kind: 'span', from: rat(0), to: M, label: `|M| = ${fmt(abs(M))}` },
          { kind: 'span', from: rat(0), to: Pv, label: `|P| = ${fmt(abs(Pv))}` },
        ],
      },
      response: trueFalse(statement.truth),
      explanationKey: statement.truth ? E('statementHolds') : E('statementFails'),
      explanationValues: { statement: statement.text },
      traps: statement.naive !== statement.truth ? [{ answer: statement.naive ? 'true' : 'false', messageKey: T('valueVsAbs') }] : [],
      answerText: statement.truth ? 'true' : 'false',
    });
  }

  // Points with no numbers: only their positions relative to zero.
  const scale = scaleOf(10, rat(1));
  let a = randomNonZero(random, 9);
  let b = randomNonZero(random, 9);
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const wantMixed = random() < 0.7;
    const ok = !eq(a, b) && !eq(abs(a), abs(b)) && (!wantMixed || sign(a) !== sign(b));
    if (ok) break;
    a = randomNonZero(random, 9);
    b = randomNonZero(random, 9);
  }
  if (eq(a, b) || eq(abs(a), abs(b))) {
    a = rat(-7);
    b = rat(3);
  }
  const line: LineSpec = {
    scale,
    labels: { kind: 'some', indices: [10] },
    showTicks: false,
    points: [
      { id: 'a', value: a, label: 'a' },
      { id: 'b', value: b, label: 'b' },
    ],
    reveal: [
      { kind: 'span', from: rat(0), to: a, label: '|a|' },
      { kind: 'span', from: rat(0), to: b, label: '|b|' },
    ],
  };
  const absSymbol = comparisonOf(abs(a), abs(b));
  const valueSymbol = comparisonOf(a, b);
  if (variant === 'symbolAbs' || variant === 'symbolValue') {
    const isAbs = variant === 'symbolAbs';
    const symbol = isAbs ? absSymbol : valueSymbol;
    return finish(c, 'unknownPoints', {
      promptKey: P('statementCompare'),
      expression: isAbs ? '|a| □ |b|' : 'a □ b',
      line,
      response: symbolResponse(symbol),
      explanationKey: isAbs ? E('unknownAbs') : E('unknownValue'),
      explanationValues: { symbol },
      traps: [{ answer: isAbs ? valueSymbol : absSymbol, messageKey: T('valueVsAbs') }],
      answerText: symbol,
    });
  }
  const labelFor = (v: '<' | '>', w: '<' | '>'): string => `a ${v} b ; |a| ${w} |b|`;
  const combos = shuffle(
    (['<', '>'] as const).flatMap((v) => (['<', '>'] as const).map((w) => labelFor(v, w))),
    random,
  );
  const correct = labelFor(valueSymbol as '<' | '>', absSymbol as '<' | '>');
  return finish(c, 'unknownPoints', {
    promptKey: P('statementPair'),
    line,
    response: { type: 'choice', options: combos.map((label) => ({ id: label, label })), correctIds: [correct] },
    explanationKey: E('unknownBoth'),
    traps: [{ answer: labelFor(valueSymbol as '<' | '>', valueSymbol as '<' | '>'), messageKey: T('valueVsAbs') }],
    answerText: correct,
  });
}

// --- 12. orderingVsAbs -----------------------------------------------------------------------

function orderingVsAbs(c: Ctx): SignedQuestion {
  const { random } = c;
  const variant = pickRandom(random, ['value', 'abs', 'abs', 'xVsAbs'] as const);

  if (variant === 'xVsAbs') {
    const kind = pickRandom(random, ['neg', 'neg', 'pos', 'zero'] as const);
    const symbol = kind === 'neg' ? '<' : '=';
    return finish(c, 'orderingVsAbs', {
      promptKey: P(kind === 'neg' ? 'xNegative' : kind === 'pos' ? 'xPositive' : 'xZero'),
      expression: 'x □ |x|',
      response: symbolResponse(symbol),
      explanationKey: kind === 'neg' ? E('xNegative') : E('xNotNegative'),
      traps: kind === 'neg' ? [{ answer: '=', messageKey: T('valueVsAbs') }, { answer: '>', messageKey: T('valueVsAbs') }] : [],
      answerText: symbol,
    });
  }

  const byAbs = variant === 'abs';
  let values: Rational[] = [];
  for (let attempt = 0; attempt < 100; attempt += 1) {
    values = distinctValues(4, () => rat(randomInt(random, -9, 9)));
    const absDistinct = uniqueValues(values.map(abs)).length === 4;
    const valueOrder = [...values].sort(cmp).map((v) => fmt(v)).join();
    const absOrder = [...values].sort((x, y) => cmp(abs(x), abs(y))).map((v) => fmt(v)).join();
    if (absDistinct && valueOrder !== absOrder && values.some((v) => sign(v) < 0)) break;
  }
  const items = shuffle(values, random).map((value, i) => ({ id: `n${i}`, label: fmt(value), key: byAbs ? abs(value) : value, value }));
  const orderBy = (key: (v: Rational) => Rational): string =>
    encodeOrder([...items].sort((x, y) => cmp(key(x.value), key(y.value)) || x.id.localeCompare(y.id)).map((item) => item.id));
  const other = orderBy(byAbs ? (v) => v : abs);
  const sortedText = [...items].sort((x, y) => cmp(x.key, y.key)).map((item) => item.label).join(' , ');
  return finish(c, 'orderingVsAbs', {
    promptKey: P(byAbs ? 'orderAbs' : 'orderValue'),
    response: { type: 'order', items: items.map(({ id, label, key }) => ({ id, label, key })), direction: 'asc' },
    explanationKey: byAbs ? E('orderAbs') : E('orderValue'),
    explanationValues: { result: sortedText },
    traps: [{ answer: other, messageKey: byAbs ? T('valueVsAbs') : T('absNotValue') }],
    answerText: sortedText,
  });
}

// --- 13. conceptualTF ------------------------------------------------------------------------

interface Statement {
  name: string;
  truth: boolean;
  /** Message for the wrong answer, keyed under trap.*. */
  trap: string;
}

const BASIC_STATEMENTS: Statement[] = [
  { name: 'zeroAbs', truth: true, trap: 'zeroIsZero' },
  { name: 'oppositesSame', truth: true, trap: 'oppositesSameAbs' },
  { name: 'absNeg', truth: false, trap: 'distanceNotNegative' },
];
const ADVANCED_STATEMENTS: Statement[] = [
  { name: 'sameAbsDiff', truth: true, trap: 'oppositesSameAbs' },
  { name: 'negAbsBigger', truth: true, trap: 'valueVsAbs' },
  { name: 'biggerBiggerAbs', truth: false, trap: 'valueVsAbs' },
  { name: 'absGreaterThanX', truth: false, trap: 'tfCounter' },
  { name: 'eqOwnAbsPositive', truth: false, trap: 'zeroCounter' },
  { name: 'absNeg', truth: false, trap: 'distanceNotNegative' },
];

function conceptualTF(c: Ctx): SignedQuestion {
  const { random, difficulty } = c;
  const advanced = difficulty === 'advanced';
  const variant = advanced ? pickRandom(random, ['tf', 'tf', 'tf', 'counterZero', 'counterSmaller', 'samePair'] as const) : 'tf';

  if (variant === 'counterZero') {
    return finish(c, 'conceptualTF', {
      promptKey: P('counterZero'),
      response: {
        type: 'numeric',
        accept: { kind: 'all', of: [{ kind: 'equalsOwnAbs' }, { kind: 'not', of: { kind: 'sign', sign: 'positive' } }] },
        style: 'auto',
        example: rat(0),
      },
      explanationKey: E('counterZero'),
      answerText: '0',
    });
  }
  if (variant === 'counterSmaller') {
    const n = randomInt(random, 2, 6);
    return finish(c, 'conceptualTF', {
      promptKey: P('counterSmaller'),
      promptValues: { n: String(n) },
      response: {
        type: 'numeric',
        accept: { kind: 'all', of: [{ kind: 'between', low: rat(-1000), high: rat(n) }, { kind: 'absGreater', bound: rat(n) }] },
        style: 'auto',
        example: rat(-(n + 1)),
      },
      explanationKey: E('counterSmaller'),
      explanationValues: { n, example: String(-(n + 1)) },
      answerText: String(-(n + 1)),
    });
  }
  if (variant === 'samePair') {
    const n = randomInt(random, 2, 15);
    return finish(c, 'conceptualTF', {
      promptKey: P('samePair'),
      response: { type: 'pair', relation: { opposites: true, different: true }, style: 'auto', example: [rat(n), rat(-n)] },
      explanationKey: E('samePair'),
      explanationValues: { pos: String(n), neg: String(-n) },
      traps: [{ answer: encodePair(rat(n), rat(n)), messageKey: T('sameNumber') }],
      answerText: `${n}, ${-n}`,
    });
  }
  const statement = pickRandom(random, advanced ? ADVANCED_STATEMENTS : BASIC_STATEMENTS);
  return finish(c, 'conceptualTF', {
    promptKey: P(`tf.${statement.name}`),
    response: trueFalse(statement.truth),
    explanationKey: E(`tf.${statement.name}`),
    traps: [{ answer: statement.truth ? 'false' : 'true', messageKey: T(statement.trap) }],
    answerText: statement.truth ? 'true' : 'false',
  });
}

// --- 14. fractionsDecimalsAbs --------------------------------------------------------------

function fractionsDecimalsAbs(c: Ctx): SignedQuestion {
  const { random, difficulty } = c;
  if (difficulty === 'intermediate') {
    const variant = pickRandom(random, ['decimalForm', 'mixedCompare', 'mixedCompare'] as const);
    if (variant === 'decimalForm') {
      const value = signedRandom(random, abs(fraction(random, 2, [2, 4, 5, 8])));
      const answer = abs(value);
      return finish(c, 'fractionsDecimalsAbs', {
        promptKey: P('calcDecimal'),
        expression: `|${fmt(value, 'fraction')}| = ?`,
        response: exact(answer, 'decimal'),
        explanationKey: E('distance'),
        explanationValues: { value: fmt(value, 'fraction'), result: fmt(answer, 'decimal') },
        traps: [numTrap(neg(answer), 'decimal', T('distanceNotNegative'))],
        answerText: fmt(answer, 'decimal'),
      });
    }
    // a fraction against a decimal, e.g. |-1/2| □ |+0.45|
    const half = pickRandom(random, [rat(1, 2), rat(1, 4), rat(3, 4), rat(1, 5)]);
    const decimal = pickRandom(random, [half, add(half, rat(1, 20)), sub(half, rat(1, 20))]);
    const left: Side = { kind: 'abs', value: neg(half), style: 'fraction' };
    const right: Side = { kind: 'abs', value: decimal, style: 'decimal' };
    return compareQuestion(c, 'fractionsDecimalsAbs', left, right, E('compareAbs'));
  }
  // advanced: unlike denominators, minus outside
  const [a, b] = distinctValues(2, () => fraction(random, 1, [3, 4, 5, 6, 7]));
  const forms = pickRandom(random, ['abs', 'negAbs'] as const);
  return compareQuestion(c, 'fractionsDecimalsAbs', { kind: forms, value: neg(a), style: 'fraction' }, { kind: forms, value: b, style: 'fraction' }, E('compareSigned'));
}

// --- 15. fourthTick -----------------------------------------------------------------------------

function fourthTick(c: Ctx): SignedQuestion {
  const { random } = c;
  const stated = random() < 0.5;
  const k = stated ? randomInt(random, 2, 6) : randomInt(random, 3, 6);
  const step = pickRandom(random, [rat(1, 2), rat(2), rat(5), rat(10), rat(1, 4), rat(3)]);
  const half = k + 1;
  const scale = scaleOf(half, step);
  const side = random() < 0.5 ? -1 : 1;
  const value = tickAt(scale, half + side * k);
  const answer = abs(value);
  const style: NumberStyle = 'decimal';
  const [pointName] = letters(random, 1);
  return finish(c, 'fourthTick', {
    promptKey: P(stated ? 'fourthTickStated' : 'fourthTickRead'),
    promptValues: stated ? { point: pointName, k, step: fmt(step, style) } : { point: pointName, k },
    line: {
      scale,
      labels: { kind: 'some', indices: stated ? [half] : [half, half + 2] },
      points: [{ id: pointName, value, label: pointName }],
      reveal: [{ kind: 'span', from: rat(0), to: value, label: fmt(answer, style) }],
    },
    response: exact(answer, style),
    explanationKey: E('fourthTick'),
    explanationValues: { k, step: fmt(step, style), result: fmt(answer, style) },
    steps: [`${k} · ${fmt(step, style)} = ${fmt(answer, style)}`],
    traps: [numTrap(rat(k), style, T('tickIsNotValue')), numTrap(neg(answer), style, T('distanceNotNegative'))],
    answerText: fmt(answer, style),
  });
}

// --- 16. realWorldAbs ------------------------------------------------------------------------------

function realWorldAbs(c: Ctx): SignedQuestion {
  const { random, difficulty } = c;
  const decimals = difficulty === 'intermediate';
  const scenario = pickRandom(random, ['temp', 'floor', 'altitude', 'debt'] as const);
  let magnitude: Rational;
  switch (scenario) {
    case 'temp':
      magnitude = decimals && random() < 0.6 ? abs(randomTenths(random, 14)) : rat(randomInt(random, 1, 15));
      break;
    case 'floor':
      magnitude = rat(randomInt(random, 1, 6));
      break;
    case 'altitude':
      magnitude = decimals && random() < 0.5 ? abs(randomTenths(random, 40)) : rat(randomInt(random, 2, 40) * 5);
      break;
    default:
      magnitude = rat(randomInt(random, 2, 60) * (decimals ? 5 : 10));
      break;
  }
  const value = neg(magnitude);
  return finish(c, 'realWorldAbs', {
    promptKey: P(`rw.${scenario}`),
    promptValues: { value: fmt(value) },
    response: exact(magnitude, 'auto'),
    explanationKey: E(`rw.${scenario}`),
    explanationValues: { value: fmt(value), result: fmt(magnitude) },
    traps: [numTrap(value, 'auto', T('distanceNotNegative'))],
    answerText: fmt(magnitude),
  });
}

// --- 17. reverseAbs --------------------------------------------------------------------------------

function reverseAbs(c: Ctx): SignedQuestion {
  const { random } = c;
  const variant = pickRandom(random, ['same', 'same', 'opposites', 'opposites', 'greaterThanOpposite', 'equalsOwn', 'oppositeIsAbs'] as const);
  if (variant === 'same') {
    const n = randomInt(random, 2, 25);
    const relation: PairRelation = { different: true, each: { kind: 'absEquals', value: rat(n) } };
    return finish(c, 'reverseAbs', {
      promptKey: P('reverseSame'),
      promptValues: { n: String(n) },
      expression: `|□| = |□| = ${n}`,
      response: { type: 'pair', relation, style: 'auto', example: [rat(n), rat(-n)] },
      explanationKey: E('reversePair'),
      explanationValues: { abs: String(n), pos: String(n), neg: String(-n) },
      traps: [{ answer: encodePair(rat(n), rat(n)), messageKey: T('sameNumber') }],
      answerText: `${n}, ${-n}`,
    });
  }
  if (variant === 'opposites') {
    const d = pickRandom(random, [6, 10, 24, 9, 1, 12, 3, 7]);
    const half = rat(d, 2);
    return finish(c, 'reverseAbs', {
      promptKey: P('reverseOpposites'),
      promptValues: { d: String(d) },
      response: { type: 'pair', relation: { opposites: true, distance: rat(d) }, style: 'decimal', example: [half, neg(half)] },
      explanationKey: E('reverseOpposites'),
      explanationValues: { d: String(d), half: fmt(half, 'decimal') },
      answerText: `${fmt(half, 'decimal')}, ${fmt(neg(half), 'decimal')}`,
    });
  }
  const numeric = {
    greaterThanOpposite: { prompt: 'reverseGreaterThanOpposite', expression: '|x| > -x', accept: { kind: 'sign', sign: 'positive' } as Constraint, example: rat(randomInt(random, 1, 9)), explain: 'reverseGreaterThanOpposite' },
    equalsOwn: { prompt: 'reverseEqualsOwn', expression: '|x| = x', accept: { kind: 'equalsOwnAbs' } as Constraint, example: rat(randomInt(random, 0, 9)), explain: 'reverseEqualsOwn' },
    oppositeIsAbs: { prompt: 'reverseOppositeIsAbs', expression: '|x| = -x', accept: { kind: 'sign', sign: 'nonpositive' } as Constraint, example: rat(-randomInt(random, 0, 9)), explain: 'reverseOppositeIsAbs' },
  }[variant];
  return finish(c, 'reverseAbs', {
    promptKey: P(numeric.prompt),
    expression: numeric.expression,
    response: { type: 'numeric', accept: numeric.accept, style: 'auto', example: numeric.example },
    explanationKey: E(numeric.explain),
    explanationValues: { example: fmt(numeric.example) },
    answerText: fmt(numeric.example),
  });
}

// --- 18. absExpression ---------------------------------------------------------------------------

function absExpression(c: Ctx): SignedQuestion {
  const { random } = c;
  const [a, b] = distinctValues(2, () => randomNonZero(random, 9));
  const variant = pickRandom(random, ['add', 'sub', 'double', 'negAdd'] as const);
  const A = barsOf(a);
  const B = barsOf(b);
  const absA = abs(a);
  const absB = abs(b);
  let expression: string;
  let answer: Rational;
  let naive: Rational;
  let steps: string[];
  if (variant === 'add') {
    expression = `${A} + ${B}`;
    answer = add(absA, absB);
    naive = add(a, b);
    steps = [`${fmt(absA)} + ${fmt(absB)}`];
  } else if (variant === 'sub') {
    expression = `${A} - ${B}`;
    answer = sub(absA, absB);
    naive = sub(a, b);
    steps = [`${fmt(absA)} - ${fmt(absB)}`];
  } else if (variant === 'double') {
    expression = `2 · ${B}`;
    answer = mul(rat(2), absB);
    naive = mul(rat(2), b);
    steps = [`2 · ${fmt(absB)}`];
  } else {
    expression = `-${A} + ${B}`;
    answer = add(neg(absA), absB);
    naive = add(neg(a), b);
    steps = [`-${fmt(absA)} + ${fmt(absB)}`];
  }
  steps.push(`= ${fmt(answer)}`);
  return finish(c, 'absExpression', {
    promptKey: P('calc'),
    expression: `${expression} = ?`,
    response: exact(answer, 'auto'),
    explanationKey: E('expression'),
    explanationValues: { result: fmt(answer) },
    steps,
    traps: [numTrap(naive, 'auto', T('barsNotBrackets'))],
    answerText: fmt(answer),
  });
}

// --- the session -----------------------------------------------------------------------------------

const GENERATORS: Record<string, (c: Ctx) => SignedQuestion> = {
  calcAbs,
  distanceFromZero,
  compareAbs,
  compareSignedWithAbs,
  outsideMinus,
  findWithAbs,
  findBoth,
  impossible,
  absInequality,
  greaterAbsPoint,
  unknownPoints,
  orderingVsAbs,
  conceptualTF,
  fractionsDecimalsAbs,
  fourthTick,
  realWorldAbs,
  reverseAbs,
  absExpression,
};

export const familiesFor = (difficulty: SignedDifficulty): string[] =>
  FAMILIES.filter((info) => info.difficulties.includes(difficulty)).map((info) => info.family);

export function generateAbsoluteQuestions({ difficulty, count, seed }: { difficulty: SignedDifficulty; count: number; seed?: number }) {
  const sessionSeed = seed ?? newSeed();
  const order = shuffle(familiesFor(difficulty), createSeededRandom(sessionSeed ^ 0x5bd1e995));
  return buildSession(count, sessionSeed, (index, random) => {
    const family = familyForIndex(order, index, random);
    return GENERATORS[family]({ random, difficulty, index });
  });
}

export const absoluteValueActivity = defineSignedActivity({
  id: 'absoluteValue',
  i18nPrefix: 'signedFoundation.absolute',
  rulesVersion: 3,
  generate: generateAbsoluteQuestions,
});
