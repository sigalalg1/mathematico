/**
 * G7A-06 A5 — equality of algebraic expressions. Two expressions are equal for
 * every permitted input, or equal only at some inputs, or never. Agreement at
 * one or two inputs is evidence, never proof: it is exact normalisation of the
 * expressions (and a named input where they differ) that decides.
 */
import { eq, formatRational, rat } from '../rational';
import { bin } from '../exprTree';
import { pickRandom, randomInt, type Random } from '../generatorKit';
import { simplifiedText, witnessOfDifference } from '../algebra/algExpr';
import { polyEquals, polyOf } from '../algebra/poly';
import type { SignedDifficulty, SignedQuestion, Trap } from '../question';
import type { AlgExprResponse } from '../algebra/algExpr';
import { cond, type Ctx } from './mulDivKit';
import { K, T, choiceOf, defineAlgUnit, makeFor, pickMany, sameEverywhere, shown, valueAt, type Option } from './algKit';

const PREFIX = 'algebraUnit.equality';
const make = makeFor('algEquality');

export const EQUALITY_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['oneExampleNotProof', 'matchEquivalent', 'alwaysSometimesNever', 'constructEquivalent'],
  intermediate: ['matchEquivalent', 'rectDecomp', 'constructEquivalent', 'erroneousStep', 'alwaysSometimesNever', 'counterexample'],
  advanced: ['constructEquivalent', 'twoStudents', 'showFalse', 'matchEquivalent', 'alwaysSometimesNever', 'counterexample', 'erroneousStep'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const EQUALITY_SKILLS: Record<string, string> = {
  oneExampleNotProof: 'Agreement at one input does not prove two expressions are equal',
  matchEquivalent: 'Choose the expression equal to a given one for every x (x + x = 2x, 3(x + 2) = 3x + 6)',
  rectDecomp: 'Area of a split rectangle: a(x + b) = ax + ab',
  constructEquivalent: 'Write an expression equal to a given one for every x (all equivalent forms accepted)',
  erroneousStep: 'Find the false transformation',
  alwaysSometimesNever: 'Equal for every x, for some x, or for no x',
  counterexample: 'Find an input where two expressions differ',
  twoStudents: 'Two simplifications of one expression: who is right',
  showFalse: 'Which input shows a claim of equality is false',
};

// --- identities ------------------------------------------------------------------------------------------------------------------------

interface N {
  a: number;
  b: number;
  c: number;
}

interface Identity {
  id: string;
  tiers: SignedDifficulty[];
  left: (n: N) => string;
  right: (n: N) => string;
  /** Written with brackets that can be removed. */
  brackets: boolean;
  wrong: { expr: (n: N) => string; why: string }[];
}

const IDENTITIES: Identity[] = [
  { id: 'distribute', tiers: ['basic', 'intermediate'], brackets: true, left: ({ a, b }) => `${a}(x+${b})`, right: ({ a, b }) => `${a}x+${a * b}`, wrong: [{ expr: ({ a, b }) => `${a}x+${b}`, why: 'forgotDistribute' }, { expr: ({ a, b }) => `x+${a + b}`, why: 'addedNumbers' }, { expr: ({ a, b }) => `${a + b}x`, why: 'combinedUnlike' }] },
  { id: 'double', tiers: ['basic'], brackets: false, left: () => 'x+x', right: () => '2x', wrong: [{ expr: () => 'x^2', why: 'squareForDouble' }, { expr: () => 'x+2', why: 'plusTwo' }, { expr: () => '2x^2', why: 'squareForDouble' }] },
  { id: 'like', tiers: ['basic', 'intermediate'], brackets: false, left: ({ a, b }) => `${a}x+${b}x`, right: ({ a, b }) => `${a + b}x`, wrong: [{ expr: ({ a, b }) => `${a * b}x`, why: 'multipliedCoefficients' }, { expr: ({ a, b }) => `${a + b}x^2`, why: 'squareForDouble' }, { expr: ({ a, b }) => `${a}+${b}x`, why: 'combinedUnlike' }] },
  { id: 'distributeMinus', tiers: ['intermediate'], brackets: true, left: ({ a, b }) => `${a}(x−${b})`, right: ({ a, b }) => `${a}x−${a * b}`, wrong: [{ expr: ({ a, b }) => `${a}x−${b}`, why: 'forgotDistribute' }, { expr: ({ a, b }) => `${a}x+${a * b}`, why: 'signSlip' }, { expr: ({ a, b }) => `x−${a * b}`, why: 'forgotDistribute' }] },
  { id: 'collect', tiers: ['intermediate', 'advanced'], brackets: false, left: ({ a, b, c }) => `${a}x+${b}+${c}x`, right: ({ a, b, c }) => `${a + c}x+${b}`, wrong: [{ expr: ({ a, b, c }) => `${a + b + c}x`, why: 'combinedUnlike' }, { expr: ({ a, b, c }) => `${a + c}x^2+${b}`, why: 'squareForDouble' }, { expr: ({ a, b, c }) => `${a + c}x+${b + c}`, why: 'wrongTerm' }] },
  { id: 'minusBracket', tiers: ['advanced'], brackets: true, left: ({ a, b }) => `${a + 1}x−(x−${b})`, right: ({ a, b }) => `${a}x+${b}`, wrong: [{ expr: ({ a, b }) => `${a}x−${b}`, why: 'signSlip' }, { expr: ({ a, b }) => `${a + 2}x−${b}`, why: 'signSlip' }, { expr: ({ a, b }) => `${a + 1}x+${b}`, why: 'wrongTerm' }] },
  { id: 'cancel', tiers: ['advanced'], brackets: true, left: ({ a, b }) => `${a}(x+${b})−${a}x`, right: ({ a, b }) => `${a * b}`, wrong: [{ expr: ({ a, b }) => `${a * b}x`, why: 'keptX' }, { expr: ({ a, b }) => `${a + b}`, why: 'addedNumbers' }, { expr: ({ b }) => `${b}`, why: 'wrongTerm' }] },
];

const numbers = (random: Random): N => {
  const a = randomInt(random, 2, 6);
  let b = randomInt(random, 2, 7);
  if (b === a) b += 1;
  let c = randomInt(random, 2, 5);
  if (c === a) c += 1;
  return { a, b, c };
};
const identityFor = (random: Random, difficulty: SignedDifficulty): Identity => pickRandom(random, IDENTITIES.filter((identity) => identity.tiers.includes(difficulty)));

function matchEquivalent(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const identity = identityFor(random, difficulty);
  const n = numbers(random);
  const left = identity.left(n);
  const right = shown(identity.right(n));
  const options: Option[] = [{ id: right, right: true }];
  for (const wrong of identity.wrong) {
    const text = wrong.expr(n);
    const id = shown(text);
    if (sameEverywhere(text, left) || options.some((option) => option.id === id) || id === shown(left)) continue;
    options.push({ id, why: K(`trap.eq.${wrong.why}`), whyValues: { expr: id } });
  }
  const { response, traps, answerText } = choiceOf(options.slice(0, 4), random);
  return make(ctx, 'matchEquivalent', {
    promptKey: K('q.matchEquivalent'),
    promptValues: { expr: shown(left) },
    expression: shown(left),
    response,
    explanationKey: K(`x.eq.${identity.id}`),
    explanationValues: { left: shown(left), answer: right, a: n.a, b: n.b, c: n.c },
    traps,
    answerText,
  });
}

function constructEquivalent(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const identity = identityFor(random, difficulty);
  const n = numbers(random);
  const left = identity.left(n);
  const right = identity.right(n);
  const noBrackets = identity.brackets && random() < 0.7;
  const response: AlgExprResponse = {
    type: 'algExpr',
    vars: ['x'],
    accept: { kind: 'equivalent', to: left },
    ...(noBrackets ? { form: 'noBrackets' as const } : { differFrom: left }),
    example: right,
  };
  const traps: Trap[] = identity.wrong
    .filter((wrong) => !sameEverywhere(wrong.expr(n), left))
    .map((wrong) => ({ answer: wrong.expr(n), messageKey: K(`trap.eq.${wrong.why}`), values: { expr: shown(wrong.expr(n)) } }));
  return make(ctx, 'constructEquivalent', {
    promptKey: K(noBrackets ? 'q.constructNoBrackets' : 'q.constructDifferent'),
    promptValues: { expr: shown(left) },
    expression: shown(left),
    response,
    explanationKey: K(`x.eq.${identity.id}`),
    explanationValues: { left: shown(left), answer: shown(right), a: n.a, b: n.b, c: n.c },
    traps: traps.slice(0, 4),
    answerText: shown(right),
  });
}

function rectDecomp(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const a = randomInt(random, 2, 5);
  const b = randomInt(random, 2, 6);
  const showFactored = random() < 0.5;
  const right = showFactored ? `${a}(x+${b})` : `${a}x+${a * b}`;
  const wrongs: { text: string; why: string }[] = [
    { text: `${a}x+${b}`, why: 'forgotDistribute' },
    { text: `x+${a * b}`, why: 'wrongTerm' },
    { text: `${a}+x+${b}`, why: 'addedNumbers' },
    { text: `${a + b}x`, why: 'combinedUnlike' },
  ];
  const options: Option[] = [{ id: shown(right), right: true }];
  for (const wrong of wrongs) if (options.length < 4 && !sameEverywhere(wrong.text, right)) options.push({ id: shown(wrong.text), why: K(`trap.eq.${wrong.why}`), whyValues: { expr: shown(wrong.text) } });
  const { response, traps, answerText } = choiceOf(options, random);
  return make(ctx, 'rectDecomp', {
    promptKey: K('q.rectDecomp'),
    figure: { kind: 'rect', height: String(a), parts: [{ label: 'x', width: 4 }, { label: String(b), width: Math.min(b, 5) }] },
    response,
    explanationKey: K('x.rectDecomp'),
    explanationValues: { a, b, ab: a * b, answer: shown(right) },
    traps,
    answerText,
  });
}

function erroneousStep(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const pool = IDENTITIES.filter((identity) => identity.tiers.includes(difficulty) || identity.tiers.includes('intermediate'));
    const chosen = pickMany(pool, 4, random);
    if (chosen.length < 4) continue;
    const n = numbers(random);
    const [bad, ...good] = chosen;
    const wrong = pickRandom(random, bad.wrong);
    if (sameEverywhere(wrong.expr(n), bad.left(n))) continue;
    const line = (left: string, right: string) => `${shown(left)} = ${shown(right)}`;
    const options: Option[] = [
      { id: line(bad.left(n), wrong.expr(n)), right: true },
      ...good.map((identity) => ({ id: line(identity.left(n), identity.right(n)), why: K('trap.eq.thisIsTrue') })),
    ];
    if (new Set(options.map((option) => option.id)).size !== 4) continue;
    const { response, traps, answerText } = choiceOf(options, random);
    const witness = witnessOfDifference(T(bad.left(n)), T(wrong.expr(n)))!;
    return make(ctx, 'erroneousStep', {
      promptKey: K('q.erroneousStep'),
      response,
      explanationKey: K('x.eqWrong'),
      explanationValues: { left: shown(bad.left(n)), wrong: shown(wrong.expr(n)), at: formatRational(witness.env.x), va: formatRational(witness.a), vb: formatRational(witness.b) },
      traps,
      answerText,
    });
  }
  throw new Error('erroneousStep: no distinct lines');
}

// --- always, sometimes, never ------------------------------------------------------------------------------------------------------

const STATEMENTS: { a: string; b: string; tier: 'easy' | 'hard' }[] = [
  { a: 'x+x', b: '2x', tier: 'easy' },
  { a: '3(x+2)', b: '3x+6', tier: 'easy' },
  { a: '2x+3x', b: '5x', tier: 'easy' },
  { a: '4x−2x', b: '2x', tier: 'easy' },
  { a: '2(x−1)', b: '2x−2', tier: 'easy' },
  { a: 'x+1', b: 'x', tier: 'easy' },
  { a: '2(x+3)', b: '2x+3', tier: 'easy' },
  { a: '3x+2', b: '3x−2', tier: 'easy' },
  { a: 'x^2', b: '2x', tier: 'easy' },
  { a: 'x+3', b: '3x', tier: 'easy' },
  { a: '2x+1', b: 'x+4', tier: 'easy' },
  { a: 'x^2', b: 'x', tier: 'easy' },
  { a: 'x^2', b: '9', tier: 'hard' },
  { a: 'x(x+1)', b: 'x^2+1', tier: 'hard' },
  { a: 'x^2', b: 'x^2+1', tier: 'hard' },
  { a: '3(x−2)', b: '3x−6', tier: 'hard' },
  { a: '5x−(2x−3)', b: '3x+3', tier: 'hard' },
  { a: '5x−(2x−3)', b: '3x−3', tier: 'hard' },
  { a: 'x(x+2)', b: 'x^2+2x', tier: 'hard' },
  { a: '(x+1)(x+1)', b: 'x^2+1', tier: 'hard' },
];

export type Verdict = 'always' | 'sometimes' | 'never';

/** The exact verdict: identical normal forms (always), a non-zero constant difference (never), otherwise some x works. */
export function statementVerdict(a: string, b: string): { verdict: Verdict; simplified: string; difference: string } {
  const left = T(a);
  const right = T(b);
  const pa = polyOf(left);
  const pb = polyOf(right);
  if (!pa.ok || !pb.ok) throw new Error('statement outside the polynomial grammar');
  if (polyEquals(pa.poly, pb.poly)) return { verdict: 'always', simplified: simplifiedText(left)!, difference: '0' };
  const difference = simplifiedText(bin('-', left, right))!;
  const constant = !/[a-z]/.test(difference);
  return { verdict: constant ? 'never' : 'sometimes', simplified: simplifiedText(left)!, difference };
}

function alwaysSometimesNever(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const pool = STATEMENTS.filter((statement) => difficulty !== 'basic' || statement.tier === 'easy');
  const { a, b } = pickRandom(random, pool);
  const { verdict, simplified, difference } = statementVerdict(a, b);
  // Values where it holds / fails, for the explanation (the verdict itself is exact).
  let holds = '';
  let fails = '';
  for (let twice = -12; twice <= 12; twice += 1) {
    const x = rat(twice, 2);
    const same = eq(valueAt(a, { x }, ['x']), valueAt(b, { x }, ['x']));
    if (same && !holds) holds = formatRational(x);
    if (!same && !fails) fails = formatRational(x);
  }
  const options: Option[] = (['always', 'sometimes', 'never'] as const).map((id) => ({
    id,
    labelKey: K(`opt.asn.${id}`),
    right: id === verdict,
    why: K(`trap.asn.${verdict}.${id}`),
    whyValues: { holds, fails, simplified, difference },
  }));
  const { response, traps, answerText } = choiceOf(options, random);
  return make(ctx, 'alwaysSometimesNever', {
    promptKey: K('q.alwaysSometimesNever'),
    promptValues: { a: shown(a), b: shown(b) },
    expression: `${shown(a)} = ${shown(b)}`,
    response,
    explanationKey: K(`x.asn.${verdict}`),
    explanationValues: { simplified, difference, holds, fails },
    traps,
    answerText,
  });
}

// --- the input that shows two expressions differ ----------------------------------------------------------------------------------------

function counterexample(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const pool = STATEMENTS.filter((statement) => !sameEverywhere(statement.a, statement.b) && (difficulty !== 'intermediate' || statement.tier === 'easy'));
  const { a, b } = pickRandom(random, pool);
  const left = T(a);
  const right = T(b);
  const witness = witnessOfDifference(left, right)!;
  return make(ctx, 'counterexample', {
    promptKey: K('q.counterexample'),
    promptValues: { a: shown(a), b: shown(b) },
    expression: `${shown(a)} = ${shown(b)}`,
    response: { type: 'open', vars: ['x'], holds: false, conditions: [cond(left, '=', right)], style: 'auto', example: [witness.env.x] },
    explanationKey: K('x.counterexample'),
    explanationValues: { x: formatRational(witness.env.x), va: formatRational(witness.a), vb: formatRational(witness.b) },
    traps: [],
    answerText: `x = ${formatRational(witness.env.x)}`.replace(/-/g, '−'),
  });
}

function showFalse(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const k = randomInt(random, 1, 3);
  const a = 'x^3';
  const b = `${k * k}x`;
  const roots = [-k, 0, k];
  const candidates = [-4, -3, -2, -1, 1, 2, 3, 4].filter((value) => !roots.includes(value));
  const bad = pickRandom(random, candidates);
  const options: Option[] = [
    { id: String(bad), right: true },
    ...roots.map((value) => ({
      id: String(value),
      why: K('trap.show.agrees'),
      whyValues: { x: formatRational(rat(value)), v: formatRational(valueAt(a, { x: value }, ['x'])) },
    })),
  ];
  const { response, traps, answerText } = choiceOf(options, random);
  return make(ctx, 'showFalse', {
    promptKey: K('q.showFalse'),
    promptValues: { a: shown(a), b: shown(b) },
    expression: `${shown(a)} = ${shown(b)}`,
    response,
    explanationKey: K('x.showFalse'),
    explanationValues: { x: bad, va: formatRational(valueAt(a, { x: bad }, ['x'])), vb: formatRational(valueAt(b, { x: bad }, ['x'])), k },
    traps,
    answerText,
  });
}

// --- one example is not a proof; two students -----------------------------------------------------------------------------------------

function agreeingPair(random: Random): { a: string; b: string; x: number } {
  const kind = pickRandom(random, ['quad', 'lines', 'equal'] as const);
  if (kind === 'quad') {
    const k = randomInt(random, 2, 6);
    return { a: 'x^2', b: `${k}x`, x: k };
  }
  if (kind === 'lines') {
    const x = randomInt(random, 1, 5);
    const m = randomInt(random, 2, 5);
    const n = randomInt(random, 1, m - 1);
    const c = randomInt(random, 1, 6);
    return { a: `${m}x+${c}`, b: `${n}x+${c + (m - n) * x}`, x };
  }
  const n = numbers(random);
  return { a: `${n.a}(x+${n.b})`, b: `${n.a}x+${n.a * n.b}`, x: randomInt(random, 1, 6) };
}

function oneExampleNotProof(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const { a, b, x } = agreeingPair(random);
  const value = valueAt(a, { x }, ['x']);
  const same = sameEverywhere(a, b);
  const witness = witnessOfDifference(T(a), T(b));
  const options: Option[] = ['proved', 'only', 'differ'].map((id) => ({ id, labelKey: K(`opt.proof.${id}`), labelValues: { x }, right: id === 'only', why: K(`trap.proof.${id}`), whyValues: { x } }));
  const { response, traps, answerText } = choiceOf(options, random);
  return make(ctx, 'oneExampleNotProof', {
    promptKey: K('q.oneExample'),
    promptValues: { a: shown(a), b: shown(b), x, v: formatRational(value) },
    expression: `${shown(a)}   ${shown(b)}`,
    response,
    explanationKey: K(same ? 'x.oneExample.same' : 'x.oneExample.differ'),
    explanationValues: { x, v: formatRational(value), at: witness ? formatRational(witness.env.x) : '', va: witness ? formatRational(witness.a) : '', vb: witness ? formatRational(witness.b) : '', simplified: simplifiedText(T(a)) ?? '' },
    traps,
    answerText,
  });
}

function twoStudents(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const identity = pickRandom(random, IDENTITIES.filter((candidate) => candidate.tiers.includes('advanced')));
    const n = numbers(random);
    const original = identity.left(n);
    const candidates = [identity.right(n), ...identity.wrong.map((wrong) => wrong.expr(n))];
    const [first, second] = pickMany(candidates, 2, random);
    const verdicts = [first, second].map((text) => sameEverywhere(text, original));
    const answer = verdicts[0] && verdicts[1] ? 'both' : verdicts[0] ? 'first' : verdicts[1] ? 'second' : 'neither';
    if (shown(first) === shown(second)) continue;
    const options: Option[] = ['both', 'first', 'second', 'neither'].map((id) => ({ id, labelKey: K(`opt.pair.${id}`), right: id === answer, why: K('trap.pair.wrong') }));
    const { response, traps, answerText } = choiceOf(options, random);
    return make(ctx, 'twoStudents', {
      promptKey: K('q.twoStudents'),
      promptValues: { expr: shown(original), a: shown(first), b: shown(second) },
      expression: shown(original),
      response,
      explanationKey: K('x.twoStudents'),
      explanationValues: { simplified: simplifiedText(T(original)) ?? '', a: shown(first), b: shown(second) },
      traps,
      answerText,
    });
  }
  throw new Error('twoStudents: no pair');
}

export const equalityUnit = defineAlgUnit({
  id: 'algEquality',
  prefix: PREFIX,
  unit: 'algEquality',
  families: EQUALITY_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: { oneExampleNotProof, matchEquivalent, rectDecomp, constructEquivalent, erroneousStep, alwaysSometimesNever, counterexample, twoStudents, showFalse },
});

export const buildEqualityQuestion = equalityUnit.build;
export const generateEqualityQuestions = equalityUnit.generate;
export const equalityActivity = equalityUnit.activity;

