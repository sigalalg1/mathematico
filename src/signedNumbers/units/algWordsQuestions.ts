/**
 * G7A-06 A2 — from words to expressions and back: sum, difference, product,
 * quotient, twice, half, more/less than, brackets and order (5 − x is not
 * x − 5; twice the sum is not the sum of twice), and costs, ages, perimeters,
 * areas and machines. Typed answers are decided by exact normalisation, so
 * every equivalent way of writing the expression is accepted.
 */
import { pickRandom, randomInt, type Random } from '../generatorKit';
import type { SignedDifficulty, SignedQuestion, Trap } from '../question';
import type { AlgExprResponse } from '../algebra/algExpr';
import { simplifiedText } from '../algebra/algExpr';
import { type Ctx } from './mulDivKit';
import { K, T, choiceOf, defineAlgUnit, makeFor, pickMany, sameEverywhere, shown, type Option } from './algKit';
import { CONSTRAINT_BUILDERS, CONSTRAINT_SKILLS } from './algConstraintQuestions';

const PREFIX = 'algebraUnit.words';
const make = makeFor('algWords');

export const WORDS_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['wordToExpr', 'exprToWord', 'storyChoice', 'phraseType'],
  intermediate: ['wordToExpr', 'phraseType', 'storyChoice', 'storyType', 'machineExpr', 'constraintOther', 'constraintChoice', 'consecutive'],
  advanced: ['phraseType', 'storyType', 'storyChoice', 'machineExpr', 'possibleValue', 'exprToWord', 'constraintOther', 'constraintTotal', 'consecutive'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const WORDS_SKILLS: Record<string, string> = {
  wordToExpr: 'Choose the expression for a phrase (sum, difference, product, quotient, twice, half, more/less than, brackets)',
  exprToWord: 'Choose the phrase for an expression',
  phraseType: 'Type an expression for a phrase; every equivalent form is accepted',
  storyChoice: 'Choose the expression for a story (cost, age, perimeter, area)',
  storyType: 'Type the expression for a story; every equivalent form is accepted',
  machineExpr: 'Type the expression for a multi-step machine (the order of the steps matters)',
  possibleValue: 'Which values a story expression can take when the variable is a whole count within a limit',
  ...CONSTRAINT_SKILLS,
};

// --- phrases ---------------------------------------------------------------------------------------------------------------------------

interface Phrase {
  id: string;
  tier: SignedDifficulty;
  /** Whether the expression is a polynomial (can be typed and normalised). */
  poly: boolean;
  expr: (a: number, b: number, v: string) => string;
  wrong: { expr: (a: number, b: number, v: string) => string; why: string }[];
  usesB?: boolean;
}

const PHRASES: Phrase[] = [
  { id: 'sum', tier: 'basic', poly: true, expr: (a, _b, v) => `${v}+${a}`, wrong: [{ expr: (a, _b, v) => `${a}${v}`, why: 'timesForSum' }, { expr: (a, _b, v) => `${v}−${a}`, why: 'minusForSum' }] },
  { id: 'more', tier: 'basic', poly: true, expr: (a, _b, v) => `${v}+${a}`, wrong: [{ expr: (a, _b, v) => `${a}${v}`, why: 'timesForSum' }, { expr: (a, _b, v) => `${a}−${v}`, why: 'orderSwapped' }] },
  { id: 'minus', tier: 'basic', poly: true, expr: (a, _b, v) => `${v}−${a}`, wrong: [{ expr: (a, _b, v) => `${a}−${v}`, why: 'orderSwapped' }, { expr: (a, _b, v) => `${v}+${a}`, why: 'plusForMinus' }] },
  { id: 'minusRev', tier: 'basic', poly: true, expr: (a, _b, v) => `${a}−${v}`, wrong: [{ expr: (a, _b, v) => `${v}−${a}`, why: 'orderSwapped' }, { expr: (a, _b, v) => `${a}+${v}`, why: 'plusForMinus' }] },
  { id: 'twice', tier: 'basic', poly: true, expr: (_a, _b, v) => `2${v}`, wrong: [{ expr: (_a, _b, v) => `${v}+2`, why: 'plusForTimes' }, { expr: (_a, _b, v) => `${v}^2`, why: 'squareForTwice' }] },
  { id: 'times', tier: 'basic', poly: true, expr: (a, _b, v) => `${a}${v}`, wrong: [{ expr: (a, _b, v) => `${v}+${a}`, why: 'plusForTimes' }, { expr: (a, _b, v) => `${v}^${Math.min(a, 6)}`, why: 'powerForTimes' }] },
  { id: 'half', tier: 'basic', poly: true, expr: (_a, _b, v) => `${v}÷2`, wrong: [{ expr: (_a, _b, v) => `2${v}`, why: 'doubleForHalf' }, { expr: (_a, _b, v) => `${v}−2`, why: 'minusForHalf' }] },
  { id: 'quotient', tier: 'basic', poly: false, expr: (a, _b, v) => `${v}÷${a}`, wrong: [{ expr: (a, _b, v) => `${a}÷${v}`, why: 'orderSwapped' }, { expr: (a, _b, v) => `${a}${v}`, why: 'timesForQuotient' }] },
  { id: 'square', tier: 'basic', poly: true, expr: (_a, _b, v) => `${v}^2`, wrong: [{ expr: (_a, _b, v) => `2${v}`, why: 'twiceForSquare' }, { expr: (_a, _b, v) => `${v}+2`, why: 'plusForTimes' }] },
  { id: 'cube', tier: 'basic', poly: true, expr: (_a, _b, v) => `${v}^3`, wrong: [{ expr: (_a, _b, v) => `3${v}`, why: 'timesForCube' }, { expr: (_a, _b, v) => `${v}+3`, why: 'plusForTimes' }] },
  { id: 'prodSum', tier: 'intermediate', poly: true, usesB: true, expr: (a, b, v) => `${a}(${v}+${b})`, wrong: [{ expr: (a, b, v) => `${a}${v}+${b}`, why: 'noBrackets' }, { expr: (a, b, v) => `${a}+${v}+${b}`, why: 'plusForTimes' }] },
  { id: 'sumProd', tier: 'intermediate', poly: true, usesB: true, expr: (a, b, v) => `${a}${v}+${b}`, wrong: [{ expr: (a, b, v) => `${a}(${v}+${b})`, why: 'extraBrackets' }, { expr: (a, b, v) => `${v}+${a}${b}`, why: 'wrongPart' }] },
  { id: 'twiceMinus', tier: 'intermediate', poly: true, expr: (a, _b, v) => `2${v}−${a}`, wrong: [{ expr: (a, _b, v) => `2(${v}−${a})`, why: 'extraBrackets' }, { expr: (a, _b, v) => `${a}−2${v}`, why: 'orderSwapped' }] },
  { id: 'lessTwice', tier: 'intermediate', poly: true, expr: (a, _b, v) => `2${v}−${a}`, wrong: [{ expr: (a, _b, v) => `${a}−2${v}`, why: 'orderSwapped' }, { expr: (a, _b, v) => `2(${v}−${a})`, why: 'extraBrackets' }] },
  { id: 'diffTimes', tier: 'intermediate', poly: true, usesB: true, expr: (a, b, v) => `${a}(${v}−${b})`, wrong: [{ expr: (a, b, v) => `${a}${v}−${b}`, why: 'noBrackets' }, { expr: (a, b, v) => `${a}(${b}−${v})`, why: 'orderSwapped' }] },
  { id: 'halfSum', tier: 'intermediate', poly: true, expr: (a, _b, v) => `(${v}+${a})÷2`, wrong: [{ expr: (a, _b, v) => `${v}÷2+${a}`, why: 'noBrackets' }, { expr: (a, _b, v) => `2(${v}+${a})`, why: 'doubleForHalf' }] },
];

const phraseOf = (random: Random, tiers: SignedDifficulty[], needPoly = false): Phrase => pickRandom(random, PHRASES.filter((p) => tiers.includes(p.tier) && (!needPoly || p.poly)));
const numbers = (random: Random) => {
  const a = randomInt(random, 2, 9);
  let b = randomInt(random, 2, 9);
  if (b === a) b = b === 9 ? 2 : b + 1;
  return { a, b };
};
const VARIABLES = ['x', 'n', 'k', 'm'];
const phraseRef = (p: Phrase, a: number, b: number, v: string) => ({ phrase: { key: K(`ph.${p.id}`), values: { a, b, v } } });

function wordToExpr(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const phrase = phraseOf(random, difficulty === 'basic' ? ['basic'] : ['intermediate']);
  const { a, b } = numbers(random);
  const v = pickRandom(random, VARIABLES);
  const right = shown(phrase.expr(a, b, v), [v]);
  const options: Option[] = [
    { id: right, right: true },
    ...phrase.wrong.map((wrong) => ({ id: shown(wrong.expr(a, b, v), [v]), why: K(`trap.word.${wrong.why}`), whyValues: { expr: shown(wrong.expr(a, b, v), [v]) } })),
  ];
  // A third distractor from another phrase keeps four options.
  const other = pickRandom(random, PHRASES.filter((p) => p.id !== phrase.id && p.tier === phrase.tier));
  const otherText = shown(other.expr(a, b, v), [v]);
  const equivalent = other.poly && phrase.poly && sameEverywhere(other.expr(a, b, v), phrase.expr(a, b, v), [v]);
  if (!equivalent && !options.some((option) => option.id === otherText)) options.push({ id: otherText, why: K('trap.word.wrongPart'), whyValues: { expr: otherText } });
  const { response, traps, answerText } = choiceOf(options, random);
  return make(ctx, 'wordToExpr', {
    promptKey: K('q.wordToExpr'),
    promptRefs: phraseRef(phrase, a, b, v),
    response,
    explanationKey: K('x.wordToExpr'),
    explanationValues: { answer: right },
    traps,
    answerText,
  });
}

function exprToWord(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const tiers: SignedDifficulty[] = difficulty === 'basic' ? ['basic'] : ['intermediate'];
  const pool = PHRASES.filter((p) => tiers.includes(p.tier) && p.poly);
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const { a, b } = numbers(random);
    const v = pickRandom(random, VARIABLES);
    const chosen = pickMany(pool, 4, random);
    const [target, ...rest] = chosen;
    const text = target.expr(a, b, v);
    if (rest.some((p) => sameEverywhere(p.expr(a, b, v), text, [v]))) continue;
    const options: Option[] = chosen.map((p) => ({
      id: p.id,
      labelKey: K(`ph.${p.id}`),
      labelValues: { a, b, v },
      right: p === target,
      why: K('trap.phraseNot'),
      whyValues: { expr: shown(p.expr(a, b, v), [v]) },
    }));
    const { response, traps, answerText } = choiceOf(options, random);
    return make(ctx, 'exprToWord', {
      promptKey: K('q.exprToWord'),
      expression: shown(text, [v]),
      response,
      explanationKey: K('x.exprToWord'),
      explanationValues: { expr: shown(text, [v]) },
      traps,
      answerText,
    });
  }
  throw new Error('exprToWord: no distinct phrases');
}

function phraseType(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const phrase = phraseOf(random, difficulty === 'advanced' ? ['basic', 'intermediate'] : [difficulty], true);
  const { a, b } = numbers(random);
  const v = pickRandom(random, VARIABLES);
  const target = phrase.expr(a, b, v);
  const response: AlgExprResponse = { type: 'algExpr', vars: [v], accept: { kind: 'equivalent', to: target }, example: target };
  const traps: Trap[] = phrase.wrong
    .filter((wrong) => !sameEverywhere(wrong.expr(a, b, v), target, [v]))
    .map((wrong) => ({ answer: wrong.expr(a, b, v), messageKey: K(`trap.word.${wrong.why}`), values: { expr: shown(wrong.expr(a, b, v), [v]) } }));
  return make(ctx, 'phraseType', {
    promptKey: K('q.phraseType'),
    promptValues: { v },
    promptRefs: phraseRef(phrase, a, b, v),
    response,
    explanationKey: K('x.phraseType'),
    explanationValues: { answer: shown(target, [v]) },
    traps,
    answerText: shown(target, [v]),
  });
}

// --- stories ---------------------------------------------------------------------------------------------------------------------------

interface Story {
  id: string;
  tier: SignedDifficulty[];
  vars: string[];
  expr: (a: number, b: number) => string;
  wrong: { expr: (a: number, b: number) => string; why: string }[];
}

const STORIES: Story[] = [
  { id: 'pens', tier: ['basic'], vars: ['n'], expr: (a) => `${a}n`, wrong: [{ expr: (a) => `n+${a}`, why: 'addInstead' }, { expr: (a) => `n÷${a}`, why: 'divideInstead' }, { expr: (a) => `${a}−n`, why: 'subtractInstead' }] },
  { id: 'older', tier: ['basic'], vars: ['x'], expr: (a) => `x+${a}`, wrong: [{ expr: (a) => `${a}x`, why: 'timesForMore' }, { expr: (a) => `x−${a}`, why: 'signSlip' }, { expr: (a) => `${a}−x`, why: 'signSlip' }] },
  { id: 'younger', tier: ['basic'], vars: ['x'], expr: (a) => `x−${a}`, wrong: [{ expr: (a) => `x+${a}`, why: 'signSlip' }, { expr: (a) => `${a}−x`, why: 'orderSwapped' }, { expr: (a) => `${a}x`, why: 'timesForMore' }] },
  { id: 'discount', tier: ['basic'], vars: ['p'], expr: (a) => `p−${a}`, wrong: [{ expr: (a) => `${a}−p`, why: 'orderSwapped' }, { expr: (a) => `p+${a}`, why: 'signSlip' }, { expr: (a) => `${a}p`, why: 'timesForMore' }] },
  { id: 'taxi', tier: ['intermediate'], vars: ['k'], expr: (a, b) => `${a}k+${b}`, wrong: [{ expr: (a, b) => `${a}(k+${b})`, why: 'bracketWrong' }, { expr: (a, b) => `(${a}+${b})k`, why: 'ratesAdded' }, { expr: (a, b) => `k+${a}+${b}`, why: 'addAll' }] },
  { id: 'perimeter', tier: ['intermediate', 'advanced'], vars: ['x'], expr: (a) => `2x+2(x+${a})`, wrong: [{ expr: (a) => `4x+${a}`, why: 'halfPerimeter' }, { expr: (a) => `x(x+${a})`, why: 'areaForPerimeter' }, { expr: (a) => `2x+${a}`, why: 'halfPerimeter' }] },
  { id: 'area', tier: ['intermediate', 'advanced'], vars: ['x'], expr: (a) => `x(x+${a})`, wrong: [{ expr: (a) => `4x+${2 * a}`, why: 'perimeterForArea' }, { expr: (a) => `x^2+${a}`, why: 'distributeSlip' }, { expr: (a) => `2x+${a}`, why: 'halfPerimeter' }] },
  { id: 'twoItems', tier: ['advanced'], vars: ['a', 'b'], expr: () => `3a+2b`, wrong: [{ expr: () => `5(a+b)`, why: 'sameCount' }, { expr: () => `6ab`, why: 'productAll' }, { expr: () => `3a+b`, why: 'lostCount' }] },
  { id: 'ageSum', tier: ['advanced'], vars: ['x'], expr: (a) => `(x+${a})+(3x+${a})`, wrong: [{ expr: (a) => `4x+${a}`, why: 'lostCount' }, { expr: (a) => `3x+${2 * a}`, why: 'wrongPart' }, { expr: (a) => `x+${a}+3x`, why: 'lostCount' }] },
];

function storyOf(ctx: Ctx): { story: Story; a: number; b: number } {
  const { random, difficulty } = ctx;
  const story = pickRandom(random, STORIES.filter((s) => s.tier.includes(difficulty)));
  return { story, ...numbers(random) };
}

function storyChoice(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const { story, a, b } = storyOf(ctx);
  const text = (expr: string) => shown(expr, story.vars);
  const right = text(story.expr(a, b));
  const options: Option[] = [{ id: right, right: true }];
  for (const wrong of story.wrong) {
    const id = text(wrong.expr(a, b));
    if (options.some((o) => o.id === id) || sameEverywhere(wrong.expr(a, b), story.expr(a, b), story.vars)) continue;
    options.push({ id, why: K(`trap.story.${wrong.why}`), whyValues: { expr: id } });
  }
  const { response, traps, answerText } = choiceOf(options.slice(0, 4), random);
  return make(ctx, 'storyChoice', {
    promptKey: K(`q.story.${story.id}`),
    promptValues: { a, b },
    response,
    explanationKey: K(`x.story.${story.id}`),
    explanationValues: { a, b, answer: right, simplified: simplifiedText(T(story.expr(a, b), story.vars)) ?? '' },
    traps,
    answerText,
  });
}

function storyType(ctx: Ctx): SignedQuestion {
  const { story, a, b } = storyOf(ctx);
  const target = story.expr(a, b);
  const response: AlgExprResponse = { type: 'algExpr', vars: story.vars, accept: { kind: 'equivalent', to: target }, example: target };
  const traps: Trap[] = story.wrong
    .filter((wrong) => !sameEverywhere(wrong.expr(a, b), target, story.vars))
    .map((wrong) => ({ answer: wrong.expr(a, b), messageKey: K(`trap.story.${wrong.why}`), values: { expr: shown(wrong.expr(a, b), story.vars) } }));
  return make(ctx, 'storyType', {
    promptKey: K(`q.story.${story.id}`),
    promptValues: { a, b },
    response,
    explanationKey: K(`x.story.${story.id}`),
    explanationValues: { a, b, answer: shown(target, story.vars), simplified: simplifiedText(T(target, story.vars)) ?? '' },
    traps,
    answerText: shown(target, story.vars),
  });
}

// --- machines as expressions ----------------------------------------------------------------------------------------------------

type Step = { op: '×' | '+' | '−'; n: number };

function machineSteps(random: Random, difficulty: SignedDifficulty): Step[] {
  const add = (): Step => ({ op: pickRandom(random, ['+', '−'] as const), n: randomInt(random, 1, 9) });
  const times = (): Step => ({ op: '×', n: randomInt(random, 2, 5) });
  const shapes: (() => Step[])[] =
    difficulty === 'advanced'
      ? [() => [times(), add(), times()], () => [add(), times(), add()], () => [add(), times()]]
      : [() => [times(), add()], () => [add(), times()]];
  return pickRandom(random, shapes)();
}

function machineExpr(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const steps = machineSteps(random, difficulty);
    let text = 'x';
    let compound = false;
    for (const step of steps) {
      if (step.op === '×') {
        text = compound ? `${step.n}(${text})` : `${step.n}${text}`;
        compound = false;
      } else {
        text = `${text}${step.op}${step.n}`;
        compound = true;
      }
    }
    const naive = `x${steps.map((step) => `${step.op === '×' ? '*' : step.op}${step.n}`).join('')}`;
    const traps: Trap[] = sameEverywhere(naive, text) ? [] : [{ answer: naive, messageKey: K('trap.machineOrder') }];
    if (traps.length === 0 && attempt < 49) continue;
    const line = `x → ${steps.map((step) => `${step.op}${step.n}`).join(' → ')}`;
    const response: AlgExprResponse = { type: 'algExpr', vars: ['x'], accept: { kind: 'equivalent', to: text }, example: text };
    return make(ctx, 'machineExpr', {
      promptKey: K('q.machineExpr'),
      expression: line,
      response,
      explanationKey: K('x.machineExpr'),
      explanationValues: { answer: shown(text), simplified: simplifiedText(T(text)) ?? '' },
      traps,
      answerText: shown(text),
    });
  }
  throw new Error('machineExpr: no machine');
}

// --- values a count expression can take --------------------------------------------------------------------------------------

function possibleValue(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const c = randomInt(random, 5, 20);
    const r = randomInt(random, 3, 9);
    const max = randomInt(random, 4, 9);
    const reachable = new Set(Array.from({ length: max + 1 }, (_, n) => c + r * n));
    const good = c + r * randomInt(random, 1, max);
    const candidates: Option[] = [
      { id: String(good), right: true },
      { id: String(good + 1), why: K('trap.possible.offByOne'), whyValues: { c, r } },
      { id: String(c + r * (max + 1)), why: K('trap.possible.tooMany'), whyValues: { max } },
      { id: String(r * randomInt(random, 2, max)), why: K('trap.possible.noFee'), whyValues: { c } },
    ];
    const ids = candidates.map((candidate) => candidate.id);
    const wrongOk = candidates.slice(1).every((candidate) => !reachable.has(Number(candidate.id)));
    if (new Set(ids).size !== 4 || !wrongOk) continue;
    const { response, traps, answerText } = choiceOf(candidates, random);
    return make(ctx, 'possibleValue', {
      promptKey: K('q.possibleValue'),
      promptValues: { c, r, max },
      expression: shown(`${r}n+${c}`, ['n']),
      response,
      explanationKey: K('x.possibleValue'),
      explanationValues: { c, r, max, answer: good, n: (good - c) / r },
      traps,
      answerText,
    });
  }
  throw new Error('possibleValue: no distinct options');
}

export const wordsUnit = defineAlgUnit({
  id: 'algWords',
  prefix: PREFIX,
  unit: 'algWords',
  families: WORDS_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: { wordToExpr, exprToWord, phraseType, storyChoice, storyType, machineExpr, possibleValue, ...CONSTRAINT_BUILDERS },
});

export const buildWordsQuestion = wordsUnit.build;
export const generateWordsQuestions = wordsUnit.generate;
export const wordsActivity = wordsUnit.activity;
