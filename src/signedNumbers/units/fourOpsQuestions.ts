/**
 * Four-operation review: the bridge between addition/subtraction (chapters
 * 7-9) and multiplication/division (chapters 11-12), before precedence.
 *
 * Single operations on signed numbers in every combination, choosing the
 * operation that fits a result (several may fit), missing operands and
 * comparison signs, claims about unknown numbers (always / sometimes /
 * never, or insufficient information versus false) and open constructions.
 * Expressions that are undefined are named as such.
 */
import { eq, mul, neg, rat, sign, type NumberStyle, type Rational } from '../rational';
import { applyOp, bin, display, evaluate, grp, isUndefined, num, toText, vr, type Node, type Op } from '../exprTree';
import type { ChoiceOption, SignedDifficulty, SignedQuestion } from '../question';
import {
  buildSession,
  COMPARISON_OPTIONS,
  comparisonOf,
  defineSignedActivity,
  familyForIndex,
  newSeed,
  optionsFromLabels,
  pickRandom,
  randomInt,
  type Random,
} from '../generatorKit';
import type { TrainingMode } from '../../types/training';
import {
  NEGATIVE,
  NONZERO,
  POSITIVE,
  SIGN_OPTIONS,
  cond,
  counterexampleBody,
  dedupeTraps,
  dsp,
  factOf,
  factory,
  inferSignBody,
  nonZeroInt,
  numeric,
  shuffled,
  signTraps,
  signWord,
  signedInt,
  statementBody,
  t,
  type Ctx,
  type Statement,
  type Verdict,
  signOutcomes,
} from './mulDivKit';

const PREFIX = 'signedFoundation.fourOps';
const key = (name: string): string => `${PREFIX}.${name}`;
const make = factory('fourOperations');

export const FOUR_OPS_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['opSingle', 'opSign', 'opMatch', 'minusWhich'],
  intermediate: ['opSingle', 'opMatch', 'missingOperand', 'missingComparison', 'compareNoCalc', 'createExpression', 'inferSignFacts', 'undefinedWhich', 'opRational'],
  advanced: ['opMatch', 'statementOps', 'claimVerdict', 'inferSignFacts', 'lettersLineOps', 'openRelations', 'counterexample', 'undefinedWhich', 'missingComparison'],
};

/** Direct-answer families for the optional fluency challenge. */
export const FLUENCY_FAMILIES: string[] = ['opSingle'];

export interface FamilyInfo {
  family: string;
  skill: string;
  response: string;
}

export const FAMILIES: FamilyInfo[] = [
  { family: 'opSingle', skill: 'One operation (+ - × ÷) on two signed numbers', response: 'numeric' },
  { family: 'opSign', skill: 'Sign of the result of one operation', response: 'choice' },
  { family: 'opMatch', skill: 'Select the operation that gives a result (several may be valid)', response: 'choice' },
  { family: 'minusWhich', skill: 'Which minus is the subtraction and which is the sign of a number', response: 'choice' },
  { family: 'missingOperand', skill: 'Missing operand in any of the four operations', response: 'numeric' },
  { family: 'missingComparison', skill: 'Missing comparison sign between two operations', response: 'choice' },
  { family: 'compareNoCalc', skill: 'Compare two expressions by their signs, without calculating', response: 'choice' },
  { family: 'createExpression', skill: 'Create numbers with a prescribed sum and product, difference and product, ... (open)', response: 'open' },
  { family: 'inferSignFacts', skill: 'What sign can the expression have, including "cannot determine" and "undefined"', response: 'choice' },
  { family: 'undefinedWhich', skill: 'Which expression is undefined', response: 'choice' },
  { family: 'opRational', skill: 'One operation on fractions and decimals', response: 'numeric' },
  { family: 'statementOps', skill: 'Always / sometimes / never true statements with several operations', response: 'choice' },
  { family: 'claimVerdict', skill: 'True, false or cannot be determined (insufficient information is not false)', response: 'choice' },
  { family: 'lettersLineOps', skill: 'Letters with known places relative to zero: which expression is always negative', response: 'choice' },
  { family: 'openRelations', skill: 'Two numbers satisfying two relations (open, all valid answers accepted)', response: 'open' },
  { family: 'counterexample', skill: 'Find a counterexample (open)', response: 'open' },
];

// --- helpers ----------------------------------------------------------------------------------------------------------------

const OPS: Op[] = ['+', '-', '×', '÷'];
const opGlyph = (op: Op): string => (op === '-' ? '−' : op);

const exprOf = (a: Rational, op: Op, b: Rational, style?: NumberStyle): string => toText(bin(op, num(a, style), num(b, style)));

function operandsFor(random: Random, op: Op, limit: number): [Rational, Rational] {
  if (op === '÷') {
    const b = nonZeroInt(random, Math.min(limit, 9));
    const q = signedInt(random, Math.min(limit, 9), 10);
    return [mul(q, b), b];
  }
  return [signedInt(random, limit, 12), signedInt(random, limit, 12)];
}

const value = (a: Rational, op: Op, b: Rational): Rational => {
  const v = applyOp(op, a, b);
  if (isUndefined(v)) throw new Error('unexpected undefined');
  return v;
};

// --- basic ----------------------------------------------------------------------------------------------------------------------

function opSingle(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const op = pickRandom(random, OPS);
  const [a, b] = operandsFor(random, op, difficulty === 'basic' ? 9 : 15);
  const answer = value(a, op, b);
  const traps = dedupeTraps(
    [
      { answer: t(neg(answer)), messageKey: key('trap.signSlip') },
      ...OPS.filter((other) => other !== op).flatMap((other) => {
        const v = applyOp(other, a, b);
        return isUndefined(v) ? [] : [{ answer: t(v), messageKey: key('trap.otherOperation') }];
      }),
    ],
    [t(answer)],
  );
  return make(ctx, 'opSingle', {
    promptKey: key('prompt.opSingle'),
    expression: exprOf(a, op, b),
    response: numeric(answer, 'auto'),
    explanationKey: key(`explain.op.${op === '-' ? 'sub' : op === '+' ? 'add' : op === '×' ? 'mul' : 'div'}`),
    explanationValues: { a: dsp(a), b: dsp(b), answer: dsp(answer) },
    traps,
    answerText: t(answer),
  });
}

function opSign(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const op = pickRandom(random, OPS);
  const [a, b] = operandsFor(random, op, 9);
  const answer = signWord(value(a, op, b));
  return make(ctx, 'opSign', {
    promptKey: key('prompt.opSign'),
    expression: exprOf(a, op, b),
    response: { type: 'choice', options: SIGN_OPTIONS, correctIds: [answer] },
    explanationKey: key(`explain.opSign.${answer}`),
    explanationValues: { a: dsp(a), b: dsp(b), answer: dsp(value(a, op, b)) },
    traps: signTraps(answer, {}, SIGN_OPTIONS).map((trap) => ({ ...trap, messageKey: key('trap.signGeneric') })),
    answerText: answer,
  });
}

const OP_OPTIONS: ChoiceOption[] = OPS.map((op) => ({ id: op, label: opGlyph(op) }));

function opMatch(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const a = signedInt(random, 6, 12);
    const b = signedInt(random, 6, 12);
    const chosenOp = pickRandom(random, OPS);
    const target = applyOp(chosenOp, a, b);
    if (isUndefined(target)) continue;
    const works = OPS.filter((op) => {
      const v = applyOp(op, a, b);
      return !isUndefined(v) && eq(v, target);
    });
    if (works.length === OPS.length) continue;
    return make(ctx, 'opMatch', {
      promptKey: key(works.length > 1 ? 'prompt.opMatchMany' : 'prompt.opMatch'),
      promptValues: { target: dsp(target) },
      expression: `${display(t(a).startsWith('-') ? `(${t(a)})` : t(a))} □ ${display(t(b).startsWith('-') ? `(${t(b)})` : t(b))} = ${dsp(target)}`,
      response: { type: 'choice', options: OP_OPTIONS, correctIds: works },
      explanationKey: key('explain.opMatch'),
      explanationValues: { ops: works.map(opGlyph).join(' , '), target: dsp(target) },
      traps: OPS.filter((op) => !works.includes(op)).map((op) => ({ answer: op, messageKey: key('trap.opMatch') })),
      answerText: works.map(opGlyph).join(' , '),
    });
  }
  throw new Error('could not build an operation-match question');
}

function minusWhich(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const a = rat(randomInt(random, 2, 9));
  const b = rat(randomInt(random, 2, 9));
  const signFirst = random() < 0.5;
  const tree = signFirst ? bin('-', num(neg(a)), num(b)) : bin('-', num(a), num(neg(b)));
  const options: ChoiceOption[] = [
    { id: 'first', labelKey: key('option.minus.first') },
    { id: 'second', labelKey: key('option.minus.second') },
  ];
  const answer = signFirst ? 'second' : 'first';
  return make(ctx, 'minusWhich', {
    promptKey: key('prompt.minusWhich'),
    expression: toText(tree),
    response: { type: 'choice', options, correctIds: [answer] },
    explanationKey: key(signFirst ? 'explain.minusWhichSecond' : 'explain.minusWhichFirst'),
    traps: [{ answer: signFirst ? 'first' : 'second', messageKey: key('trap.minusKind') }],
    answerText: answer,
  });
}

// --- intermediate -----------------------------------------------------------------------------------------------------------------

function missingOperand(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const op = pickRandom(random, OPS);
  const unknownFirst = random() < 0.5;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const [a, b] = operandsFor(random, op, 9);
    if (sign(a) === 0 || sign(b) === 0) continue;
    const result = value(a, op, b);
    const known = unknownFirst ? b : a;
    const answer = unknownFirst ? a : b;
    const text = unknownFirst ? `□ ${opGlyph(op)} ${display(t(known).startsWith('-') ? `(${t(known)})` : t(known))}` : `${display(t(known).startsWith('-') ? `(${t(known)})` : t(known))} ${opGlyph(op)} □`;
    // The unknown is the only whole number that works (checked over a bounded range).
    const solutions: Rational[] = [];
    for (let k = -90; k <= 90; k += 1) {
      const v = unknownFirst ? applyOp(op, rat(k), known) : applyOp(op, known, rat(k));
      if (!isUndefined(v) && eq(v, result)) solutions.push(rat(k));
    }
    if (solutions.length !== 1) continue;
    return make(ctx, 'missingOperand', {
      promptKey: key('prompt.missingOperand'),
      expression: `${text} = ${dsp(result)}`,
      response: numeric(answer, 'auto'),
      explanationKey: key(`explain.missing.${op === '-' ? 'sub' : op === '+' ? 'add' : op === '×' ? 'mul' : 'div'}`),
      explanationValues: { answer: dsp(answer), result: dsp(result), known: dsp(known) },
      traps: dedupeTraps([{ answer: t(neg(answer)), messageKey: key('trap.signSlip') }], [t(answer)]),
      answerText: t(answer),
    });
  }
  throw new Error('could not build a missing-operand question');
}

function missingComparison(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const opA = pickRandom(random, OPS);
    const opB = pickRandom(random, OPS);
    const [a1, b1] = operandsFor(random, opA, 9);
    const [a2, b2] = operandsFor(random, opB, 9);
    const left = value(a1, opA, b1);
    const right = value(a2, opB, b2);
    const answer = comparisonOf(left, right);
    // Mostly strict comparisons; an equality now and then, never more than one in five at random.
    if (answer === '=' && random() < 0.6 && difficulty !== 'advanced') continue;
    return make(ctx, 'missingComparison', {
      promptKey: key('prompt.missingComparison'),
      expression: `${exprOf(a1, opA, b1)} □ ${exprOf(a2, opB, b2)}`,
      response: { type: 'choice', options: COMPARISON_OPTIONS, correctIds: [answer] },
      explanationKey: key('explain.missingComparison'),
      explanationValues: { left: dsp(left), right: dsp(right) },
      steps: [`${exprOf(a1, opA, b1)} = ${dsp(left)}`, `${exprOf(a2, opB, b2)} = ${dsp(right)}`],
      traps: COMPARISON_OPTIONS.filter((option) => option.id !== answer).map((option) => ({ answer: option.id, messageKey: key('trap.compare') })),
      answerText: answer,
    });
  }
  throw new Error('could not build a comparison');
}

function compareNoCalc(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const opA = pickRandom(random, ['×', '÷'] as Op[]);
    const opB = pickRandom(random, ['+', '-', '×', '÷'] as Op[]);
    const [a1, b1] = operandsFor(random, opA, 9);
    const [a2, b2] = operandsFor(random, opB, 9);
    const left = value(a1, opA, b1);
    const right = value(a2, opB, b2);
    if (sign(left) === 0 || sign(right) === 0 || sign(left) === sign(right)) continue;
    const answer = comparisonOf(left, right);
    return make(ctx, 'compareNoCalc', {
      promptKey: key('prompt.compareNoCalc'),
      expression: `${exprOf(a1, opA, b1)} □ ${exprOf(a2, opB, b2)}`,
      response: { type: 'choice', options: COMPARISON_OPTIONS, correctIds: [answer] },
      explanationKey: key(sign(left) > 0 ? 'explain.compareNoCalc.positiveFirst' : 'explain.compareNoCalc.negativeFirst'),
      explanationValues: { left: dsp(left), right: dsp(right) },
      traps: COMPARISON_OPTIONS.filter((option) => option.id !== answer).map((option) => ({ answer: option.id, messageKey: key('trap.compare') })),
      answerText: answer,
    });
  }
  throw new Error('could not build a sign comparison');
}

const a = vr('a');
const b = vr('b');

interface RelationKind {
  id: string;
  /** Builds the two conditions from an integer pair (x, y); returns null when the pair does not suit. */
  build: (x: number, y: number) => { conditions: ReturnType<typeof cond>[]; text: string } | null;
}

const RELATIONS: RelationKind[] = [
  { id: 'sumProduct', build: (x, y) => ({ conditions: [cond(bin('+', a, b), '=', num(x + y)), cond(bin('×', a, b), '=', num(x * y))], text: `a + b = ${display(String(x + y))}   ·   a × b = ${display(String(x * y))}` }) },
  { id: 'diffProduct', build: (x, y) => ({ conditions: [cond(bin('-', a, b), '=', num(x - y)), cond(bin('×', a, b), '=', num(x * y))], text: `a − b = ${display(String(x - y))}   ·   a × b = ${display(String(x * y))}` }) },
  {
    id: 'quotientSum',
    build: (x, y) => (y !== 0 && x % y === 0 ? { conditions: [cond(bin('÷', a, b), '=', num(x / y)), cond(bin('+', a, b), '=', num(x + y))], text: `a ÷ b = ${display(String(x / y))}   ·   a + b = ${display(String(x + y))}` } : null),
  },
];

function integerPair(random: Random): [number, number] {
  return [randomInt(random, 1, 8) * (random() < 0.5 ? -1 : 1), randomInt(random, 1, 8) * (random() < 0.5 ? -1 : 1)];
}

function createExpression(ctx: Ctx): SignedQuestion {
  return relationQuestion(ctx, 'createExpression', RELATIONS.slice(0, 2));
}

function relationQuestion(ctx: Ctx, family: string, pool: RelationKind[]): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const [x, y] = integerPair(random);
    if (x === y) continue;
    const kind = pickRandom(random, pool);
    const built = kind.build(x, y);
    if (!built) continue;
    return make(ctx, family, {
      promptKey: key('prompt.relations'),
      expression: built.text,
      response: { type: 'open', vars: ['a', 'b'], holds: true, conditions: built.conditions, style: 'auto', example: [rat(x), rat(y)] },
      explanationKey: key('explain.relations'),
      explanationValues: { example: display(`a = ${x}, b = ${y}`) },
      answerText: display(`a = ${x}, b = ${y}`),
    });
  }
  throw new Error('could not build a relation question');
}

function openRelations(ctx: Ctx): SignedQuestion {
  return relationQuestion(ctx, 'openRelations', RELATIONS);
}

const FACT_POOL = {
  vars: ['a', 'b', 'c'],
  expressions: [bin('-', a, b), bin('+', a, b), bin('×', a, b), bin('÷', a, b), bin('-', bin('×', a, b), a)],
  facts: [
    factOf.negative('a'),
    factOf.positive('a'),
    factOf.negative('b'),
    factOf.positive('b'),
    factOf.nonzero('b'),
    factOf.less('a', 'b'),
    factOf.absLess('a', 'b'),
    factOf.zero('a'),
    factOf.zero('b'),
  ],
  allowUndefined: true,
};

function inferSignFacts(ctx: Ctx): SignedQuestion {
  return make(ctx, 'inferSignFacts', inferSignBody(ctx, FACT_POOL, ctx.random() < 0.5));
}

function undefinedWhich(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const k = randomInt(random, 2, 9) * (random() < 0.5 ? -1 : 1);
    const m = randomInt(random, 2, 9);
    const n = randomInt(random, 2, 9);
    const N = (v: number): Node => num(v);
    const undef: Node[] = [
      bin('÷', N(k), grp(bin('-', N(m), N(m)))),
      bin('÷', grp(bin('-', N(n), N(n))), grp(bin('-', N(m), N(m)))),
      bin('×', N(n), grp(bin('÷', N(k), N(0)))),
    ];
    const fine: Node[] = [
      bin('÷', grp(bin('-', N(m), N(m))), N(k)),
      bin('÷', N(k), grp(bin('-', N(m), N(m + 1)))),
      bin('×', grp(bin('-', N(n), N(n))), N(k)),
      bin('+', N(k), bin('÷', N(0), N(m))),
      bin('÷', N(0), grp(bin('+', N(m), N(n)))),
    ];
    const wrong = pickRandom(random, undef);
    const right = shuffled(fine, random).slice(0, 3);
    const nodes = [wrong, ...right];
    const labels = nodes.map((node) => toText(node));
    if (new Set(labels).size !== 4) continue;
    if (nodes.filter((node) => isUndefined(evaluate(node))).length !== 1) continue;
    return make(ctx, 'undefinedWhich', {
      promptKey: key('prompt.undefinedWhich'),
      response: { type: 'choice', options: optionsFromLabels(shuffled(labels, random)), correctIds: [labels[0]] },
      explanationKey: key('explain.undefinedWhich'),
      explanationValues: { expr: labels[0] },
      traps: labels.slice(1).map((label) => ({ answer: label, messageKey: key('trap.undefinedWhich') })),
      answerText: labels[0],
    });
  }
  throw new Error('could not build an undefined-expression question');
}

function opRational(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const op = pickRandom(random, OPS);
  const fraction = random() < 0.5;
  const pick = (): Rational => {
    if (fraction) {
      const d = randomInt(random, 2, 6);
      return rat((random() < 0.5 ? -1 : 1) * randomInt(random, 1, d * 2 - 1), d);
    }
    let n = randomInt(random, 2, 49);
    if (n % 10 === 0) n += 1;
    return rat(random() < 0.5 ? -n : n, 10);
  };
  const style: NumberStyle = fraction ? 'fraction' : 'decimal';
  const x = pick();
  const y = pick();
  const answer = value(x, op, y);
  const answerStyle: NumberStyle = fraction || answer.d !== 1 && ![2, 5, 10, 4, 20, 25, 50, 100, 8].includes(answer.d) ? 'fraction' : fraction ? 'fraction' : 'decimal';
  return make(ctx, 'opRational', {
    promptKey: key('prompt.opRational'),
    expression: exprOf(x, op, y, style),
    response: numeric(answer, answerStyle),
    explanationKey: key(`explain.op.${op === '-' ? 'sub' : op === '+' ? 'add' : op === '×' ? 'mul' : 'div'}`),
    explanationValues: { a: dsp(x, style), b: dsp(y, style), answer: dsp(answer, answerStyle) },
    traps: dedupeTraps([{ answer: t(neg(answer), answerStyle), messageKey: key('trap.signSlip') }], [t(answer, answerStyle)]),
    answerText: t(answer, answerStyle),
  });
}

// --- advanced -----------------------------------------------------------------------------------------------------------------------------

const stmt = (vars: string[], domains: Statement['domains'], condition: Statement['condition']): Statement => ({ vars, domains, condition });
const sum = bin('+', a, b);
const product = bin('×', a, b);

export const MIXED_STATEMENTS: Statement[] = [
  stmt(['a', 'b'], [NEGATIVE, NEGATIVE], cond(product, '>', sum)),
  stmt(['a', 'b'], [NEGATIVE, POSITIVE], cond(product, '<', sum)),
  stmt(['a', 'b'], [POSITIVE, POSITIVE], cond(product, '>', sum)),
  stmt(['a', 'b'], [NEGATIVE, POSITIVE], cond(bin('-', a, b), '<', num(0))),
  stmt(['a', 'b'], [NEGATIVE, NEGATIVE], cond(bin('-', a, b), '<', num(0))),
  stmt(['a', 'b'], [NEGATIVE, NEGATIVE], cond(bin('+', a, b), '<', num(0))),
  stmt(['a', 'b'], [NEGATIVE, POSITIVE], cond(bin('+', a, b), '<', num(0))),
  stmt(['a', 'b'], [NEGATIVE, NONZERO], cond(bin('÷', a, b), '<', num(0))),
  stmt(['a', 'b'], [NEGATIVE, POSITIVE], cond(bin('÷', a, b), '<', num(0))),
  stmt(['a', 'b'], [], cond(bin('-', a, b), '=', bin('-', b, a))),
  stmt(['a', 'b'], [], cond(bin('+', a, b), '=', bin('+', b, a))),
  stmt(['a', 'b'], [NONZERO, NONZERO], cond(bin('÷', a, b), '=', bin('÷', b, a))),
  stmt(['a', 'b'], [{ kind: 'absLess', bound: rat(1) }, NONZERO], cond(bin('×', a, b), '=', b)),
  stmt(['a', 'b'], [POSITIVE, POSITIVE], cond(bin('+', a, b), '>', a)),
  stmt(['a', 'b'], [POSITIVE, NEGATIVE], cond(bin('-', a, b), '>', a)),
];

function statementOps(ctx: Ctx): SignedQuestion {
  const wanted = pickRandom(ctx.random, ['always', 'sometimes', 'never', 'always'] as Verdict[]);
  return make(ctx, 'statementOps', statementBody(ctx, MIXED_STATEMENTS, wanted));
}

function claimVerdict(ctx: Ctx): SignedQuestion {
  const wanted = pickRandom(ctx.random, ['always', 'sometimes', 'never'] as Verdict[]);
  return make(ctx, 'claimVerdict', statementBody(ctx, MIXED_STATEMENTS, wanted, true));
}

function counterexample(ctx: Ctx): SignedQuestion {
  return make(ctx, 'counterexample', counterexampleBody(ctx, MIXED_STATEMENTS));
}

function lettersLineOps(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const letters = ['a', 'b'];
  const aLeft = random() < 0.5;
  const facts = aLeft ? [factOf.negative('a'), factOf.positive('b')] : [factOf.positive('a'), factOf.negative('b')];
  const candidates: Array<[string, Node]> = [
    ['a × b', bin('×', a, b)],
    ['a + b', bin('+', a, b)],
    ['a − b', bin('-', a, b)],
    ['b − a', bin('-', b, a)],
    ['a ÷ b', bin('÷', a, b)],
    ['b ÷ a', bin('÷', b, a)],
  ];
  const always = candidates.filter(([, node]) => {
    const outcomes = signOutcomes(letters, facts, node);
    return outcomes.size === 1 && outcomes.has('negative');
  });
  const notAlways = candidates.filter(([, node]) => !always.some(([, other]) => other === node));
  const correct = pickRandom(random, always);
  const wrong = shuffled(notAlways, random).slice(0, 3);
  const options = optionsFromLabels(shuffled([correct[0], ...wrong.map(([label]) => label)], random));
  const factText = display(facts.map((fact) => fact.text).join(', '));
  return make(ctx, 'lettersLineOps', {
    promptKey: key('prompt.lettersLineOps'),
    promptValues: { facts: factText },
    line: {
      scale: { min: rat(-6), max: rat(6), step: rat(1) },
      labels: { kind: 'some', indices: [] },
      forceZeroLabel: false,
      showTicks: false,
      points: [
        { id: 'zero', value: rat(0), label: '0' },
        { id: 'a', value: rat(aLeft ? -3 : 3), label: 'a' },
        { id: 'b', value: rat(aLeft ? 3 : -3), label: 'b' },
      ],
    },
    response: { type: 'choice', options, correctIds: [correct[0]] },
    explanationKey: key('explain.lettersLineOps'),
    explanationValues: { answer: correct[0], facts: factText },
    traps: wrong.map(([label]) => ({ answer: label, messageKey: key('trap.lettersLineOps') })),
    answerText: correct[0],
  });
}

// --- dispatch -------------------------------------------------------------------------------------------------------------------------------

const BUILDERS: Record<string, (ctx: Ctx) => SignedQuestion> = {
  opSingle,
  opSign,
  opMatch,
  minusWhich,
  missingOperand,
  missingComparison,
  compareNoCalc,
  createExpression,
  inferSignFacts,
  undefinedWhich,
  opRational,
  statementOps,
  claimVerdict,
  lettersLineOps,
  openRelations,
  counterexample,
};

export function buildFourOpsQuestion(input: { family: string; difficulty: SignedDifficulty; random: Random; id: string }): SignedQuestion {
  const builder = BUILDERS[input.family];
  if (!builder) throw new Error(`unknown four-operations family ${input.family}`);
  return builder({ random: input.random, difficulty: input.difficulty, id: input.id });
}

export function generateFourOpsQuestions(input: { difficulty: SignedDifficulty; count: number; seed?: number; mode?: TrainingMode }) {
  const { difficulty, count, mode } = input;
  const seed = input.seed ?? newSeed();
  const families = mode === 'challenge' ? FLUENCY_FAMILIES : FOUR_OPS_FAMILIES[difficulty];
  const offset = seed % families.length;
  return buildSession(count, seed, (index, random) => {
    const family = familyForIndex(families, index, random, offset);
    const id = `fourOps-${difficulty}-${index}-${family}-${randomInt(random, 0, 99999)}`;
    return buildFourOpsQuestion({ family, difficulty, random, id });
  });
}

export const fourOpsActivity = defineSignedActivity({
  id: 'signedFourOps',
  i18nPrefix: PREFIX,
  rulesVersion: 1,
  fluency: true,
  generate: generateFourOpsQuestions,
});

