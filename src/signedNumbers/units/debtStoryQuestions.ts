/**
 * Word problems with directed numbers, as the Hebrew Grade 7 textbook poses them:
 * debt and balance in a bank account (including a multi-day table), profit and loss
 * of two shops, scoring games, instalments, and a fraction-bar payment problem.
 *
 * The families live inside the existing units (addition, subtraction,
 * multiplication, division, order of operations) and, through them, in the two
 * mixed reviews. Every question is graded mathematically with exact rationals:
 * the story fixes the sign model ("a debt is a negative number") and the answer
 * is the number the model gives, so a student can only be right by modelling it.
 *
 * Numbers are written without a thousands separator (1500, not 1,500) so that
 * what a student reads is exactly what they can type.
 */
import { abs, add, eq, mul, neg, rat, sign, type NumberStyle, type Rational } from '../rational';
import { bin, evaluate, fr, isUndefined, num, toText, type Node } from '../exprTree';
import type { ChoiceOption, ResponseSpec, SignedDifficulty, SignedQuestion, SignedUnit, StoryCell, StoryLedger, Trap } from '../question';
import { optionsFromLabels, pickRandom, randomInt, shuffle, textOf, type Random } from '../generatorKit';

export type StoryUnit = 'addition' | 'subtraction' | 'multiplication' | 'division' | 'precedence';

const PREFIX = 'signedFoundation.debtStories';
const key = (name: string): string => `${PREFIX}.${name}`;
const t = textOf;

interface Ctx {
  random: Random;
  difficulty: SignedDifficulty;
  id: string;
  unit: StoryUnit;
}

type Body = Omit<SignedQuestion, 'id' | 'unit' | 'family' | 'difficulty'>;

function make(ctx: Ctx, family: string, body: Body): SignedQuestion {
  return { id: ctx.id, unit: ctx.unit as SignedUnit, family, difficulty: ctx.difficulty, ...body };
}

// --- family catalogue ---------------------------------------------------------------------------------------------------------

/** Which families each unit gains, by tier. The review units draw them through the unit that owns them. */
export const STORY_FAMILIES: Record<StoryUnit, Record<SignedDifficulty, string[]>> = {
  addition: {
    basic: ['storyDebtChange'],
    intermediate: ['storyExprSum', 'storyRunningBalance', 'storyPath'],
    advanced: ['storyBalanceDay', 'storyProfitTable', 'storyRunningBalance'],
  },
  subtraction: {
    basic: ['storyHowMuchMore'],
    intermediate: ['storyCancelDebt', 'storyExprAbbrev', 'storyHowMuchMore'],
    advanced: ['storyExprAbbrev', 'storyFindEarlier', 'storyCancelDebt'],
  },
  multiplication: {
    basic: ['storyTranslate', 'storyRepeat'],
    intermediate: ['storyRepeat', 'storyProductExpr'],
    advanced: ['storyProductExpr', 'storyRepeat'],
  },
  division: {
    basic: ['storyShare'],
    intermediate: ['storyAverage', 'storyCount'],
    advanced: ['storyCount', 'storyCreditPlan'],
  },
  precedence: {
    basic: ['storyScore'],
    intermediate: ['storyScoreExpr', 'storyBarPayment'],
    advanced: ['storyScore', 'storyRateStart', 'storyBarPayment'],
  },
};

export interface StoryFamilyInfo {
  family: string;
  unit: StoryUnit;
  skill: string;
  response: string;
  /** The textbook exercise the family is modelled on. */
  book: string;
}

export const STORY_FAMILY_INFO: StoryFamilyInfo[] = [
  { family: 'storyDebtChange', unit: 'addition', skill: 'Balance after a purchase, payment or deposit (debt = negative)', response: 'numeric', book: 'ch.7 ex.25, ch.9 ex.26' },
  { family: 'storyExprSum', unit: 'addition', skill: 'Choose the sum of directed numbers that models a bank story', response: 'choice', book: 'ch.7 ex.25-26 (write a matching exercise)' },
  { family: 'storyRunningBalance', unit: 'addition', skill: 'Running balance from a table of deposits and withdrawals', response: 'numeric', book: 'ch.8 Omri bank account, ch.7 ex.40' },
  { family: 'storyPath', unit: 'addition', skill: 'Two moves from a start level below zero (sea level, temperature)', response: 'numeric', book: 'ch.7 ex.26, ex.41, ch.9 ex.27' },
  { family: 'storyBalanceDay', unit: 'addition', skill: 'Read a running-balance table: the first day in debt, the lowest balance', response: 'choice', book: 'ch.8 Omri bank account' },
  { family: 'storyProfitTable', unit: 'addition', skill: 'Profit and loss of two shops over three days', response: 'numeric/choice', book: 'ch.7 ex.42' },
  { family: 'storyHowMuchMore', unit: 'subtraction', skill: 'How much higher is one directed value than another', response: 'numeric', book: 'ch.8 opening task' },
  { family: 'storyCancelDebt', unit: 'subtraction', skill: 'Cancel a negative entry: subtracting a negative number', response: 'numeric', book: 'ch.8 (subtract the opposite)' },
  { family: 'storyExprAbbrev', unit: 'subtraction', skill: 'Choose the abbreviated expression that describes the transactions', response: 'choice', book: 'ch.9 ex.26-27' },
  { family: 'storyFindEarlier', unit: 'subtraction', skill: 'Find the earlier value from the later one and the difference', response: 'numeric', book: 'ch.8 opening task (reversed)' },
  { family: 'storyTranslate', unit: 'multiplication', skill: 'Write a yearly/monthly loss or gain as a directed number', response: 'numeric', book: 'ch.11 ex.7(A)' },
  { family: 'storyRepeat', unit: 'multiplication', skill: 'Total change after several equal periods', response: 'numeric', book: 'ch.11 ex.6-7' },
  { family: 'storyProductExpr', unit: 'multiplication', skill: 'Choose the product that models a story', response: 'choice', book: 'ch.11 ex.6-7(B)' },
  { family: 'storyShare', unit: 'division', skill: 'Share a debt or a loss equally', response: 'numeric', book: 'ch.11 ex.42' },
  { family: 'storyAverage', unit: 'division', skill: 'Average change per day or hour', response: 'numeric', book: 'ch.11 ex.42' },
  { family: 'storyCount', unit: 'division', skill: 'How many periods: a signed total divided by a signed step', response: 'numeric', book: 'ch.11 ex.43' },
  { family: 'storyCreditPlan', unit: 'division', skill: 'Balance at the start of a month while a debt is repaid in equal payments', response: 'numeric', book: 'ch.11 ex.54' },
  { family: 'storyScore', unit: 'precedence', skill: 'Total score with positive and negative points per answer', response: 'numeric', book: 'ch.13 ex.16-19' },
  { family: 'storyScoreExpr', unit: 'precedence', skill: 'Choose the exercise that computes a score', response: 'choice', book: 'ch.13 ex.19(A)' },
  { family: 'storyBarPayment', unit: 'precedence', skill: 'Choose the expression with a fraction bar for an equal payment', response: 'choice', book: 'ch.13 ex.24' },
  { family: 'storyRateStart', unit: 'precedence', skill: 'Value after repeated equal drops from a start value', response: 'numeric', book: 'ch.13 ex.20' },
];

// --- helpers --------------------------------------------------------------------------------------------------------------------

/** A signed number in book style: `(+500)` or `(-3100)`. */
const bracketed = (value: Rational): string => (sign(value) < 0 ? `(${t(value)})` : `(+${t(value)})`);
/** `+10`, `-2`: the value with an explicit plus. */
const signed = (value: Rational): string => (sign(value) > 0 ? `+${t(value)}` : t(value));
const wrapNeg = (value: Rational): string => (sign(value) < 0 ? `(${t(value)})` : t(value));
/** The textbook's multiplication: a centred dot, never a cross. */
const dot = (a: Rational, b: Rational): string => `${t(a)} · ${wrapNeg(b)}`;

const R = (value: number): Rational => rat(value);
const hundreds = (random: Random, low: number, high: number): number => 100 * randomInt(random, low, high);

interface NumericIn {
  ctx: Ctx;
  family: string;
  promptKey: string;
  promptValues: Record<string, string | number>;
  answer: Rational;
  style?: NumberStyle;
  explanationKey: string;
  explanationValues?: Record<string, string | number>;
  steps: string[];
  wrong: { value: Rational; key: string }[];
  ledger?: StoryLedger;
}

function numericStory(input: NumericIn): SignedQuestion {
  const style = input.style ?? 'auto';
  const correct = t(input.answer, style);
  const seen = new Set<string>([correct]);
  const traps: Trap[] = [];
  for (const entry of input.wrong) {
    const text = t(entry.value, style);
    if (seen.has(text)) continue;
    seen.add(text);
    traps.push({ answer: text, messageKey: key(entry.key) });
  }
  const response: ResponseSpec = { type: 'numeric', accept: { kind: 'equals', values: [input.answer] }, style, example: input.answer };
  return make(input.ctx, input.family, {
    promptKey: key(input.promptKey),
    promptValues: input.promptValues,
    ...(input.ledger ? { ledger: input.ledger } : {}),
    response,
    explanationKey: key(input.explanationKey),
    explanationValues: input.explanationValues ?? { answer: correct },
    steps: input.steps,
    traps,
    answerText: correct,
  });
}

interface ChoiceIn {
  ctx: Ctx;
  family: string;
  promptKey: string;
  promptValues: Record<string, string | number>;
  options: ChoiceOption[];
  correctId: string;
  /** Trap message per wrong option id. */
  trapKeys: Record<string, string>;
  explanationKey: string;
  explanationValues: Record<string, string | number>;
  steps?: string[];
  ledger?: StoryLedger;
  answerText: string;
}

function choiceStory(input: ChoiceIn): SignedQuestion {
  const traps: Trap[] = input.options
    .filter((option) => option.id !== input.correctId)
    .map((option) => {
      const trapKey = input.trapKeys[option.id];
      if (!trapKey) throw new Error(`wrong option ${option.id} has no explanation`);
      return { answer: option.id, messageKey: key(trapKey) };
    });
  return make(input.ctx, input.family, {
    promptKey: key(input.promptKey),
    promptValues: input.promptValues,
    ...(input.ledger ? { ledger: input.ledger } : {}),
    response: { type: 'choice', options: shuffle(input.options, input.ctx.random), correctIds: [input.correctId] },
    explanationKey: key(input.explanationKey),
    explanationValues: input.explanationValues,
    ...(input.steps ? { steps: input.steps } : {}),
    traps,
    answerText: input.answerText,
  });
}

// --- 1. balance after one movement (ch.7 ex.25, ch.9 ex.26) -----------------------------------------------------------------

type BalanceVariant = 'owesBuys' | 'owesDeposit' | 'hasSpends' | 'hasDeposit';
const BALANCE_VARIANTS: BalanceVariant[] = ['owesBuys', 'owesDeposit', 'hasSpends', 'hasDeposit'];

interface BalanceScenario {
  variant: BalanceVariant;
  start: Rational;
  change: Rational;
  startSize: number;
  changeSize: number;
}

function balanceScenario(ctx: Ctx): BalanceScenario {
  const { random, difficulty } = ctx;
  const step = difficulty === 'advanced' ? 50 : 100;
  const top = difficulty === 'basic' ? 30 : 60;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const variant = pickRandom(random, BALANCE_VARIANTS);
    const startSize = step * randomInt(random, 2, top / (step === 50 ? 2 : 1));
    const changeSize = step * randomInt(random, 2, top / (step === 50 ? 2 : 1));
    if (startSize === changeSize) continue;
    const start = R(variant === 'owesBuys' || variant === 'owesDeposit' ? -startSize : startSize);
    const change = R(variant === 'owesBuys' || variant === 'hasSpends' ? -changeSize : changeSize);
    if (variant === 'hasSpends' && random() < 0.5 && changeSize < startSize) continue;
    return { variant, start, change, startSize, changeSize };
  }
  return { variant: 'owesBuys', start: R(-1500), change: R(-3500), startSize: 1500, changeSize: 3500 };
}

function storyDebtChange(ctx: Ctx): SignedQuestion {
  const s = balanceScenario(ctx);
  const answer = add(s.start, s.change);
  const sizesAdded = R(sign(answer) >= 0 ? s.startSize + s.changeSize : -(s.startSize + s.changeSize));
  return numericStory({
    ctx,
    family: 'storyDebtChange',
    promptKey: `balance.result.${s.variant}`,
    promptValues: { start: s.startSize, change: s.changeSize },
    answer,
    explanationKey: 'explain.balance',
    explanationValues: { start: signed(s.start), change: signed(s.change), answer: t(answer) },
    steps: [`${bracketed(s.start)} + ${bracketed(s.change)} = ${t(answer)}`],
    wrong: [
      { value: neg(answer), key: 'trap.signFlipped' },
      { value: sizesAdded, key: 'trap.addedSizes' },
      { value: R(-Math.abs(s.startSize - s.changeSize)), key: 'trap.subtractedSizes' },
    ],
  });
}

function storyExprSum(ctx: Ctx): SignedQuestion {
  const s = balanceScenario(ctx);
  const labelOf = (startNegative: boolean, changeNegative: boolean): string =>
    `${bracketed(R(startNegative ? -s.startSize : s.startSize))} + ${bracketed(R(changeNegative ? -s.changeSize : s.changeSize))}`;
  const startNegative = sign(s.start) < 0;
  const changeNegative = sign(s.change) < 0;
  const correct = labelOf(startNegative, changeNegative);
  const options = optionsFromLabels([correct, labelOf(!startNegative, changeNegative), labelOf(startNegative, !changeNegative), labelOf(!startNegative, !changeNegative)]);
  return choiceStory({
    ctx,
    family: 'storyExprSum',
    promptKey: `balance.expr.${s.variant}`,
    promptValues: { start: s.startSize, change: s.changeSize },
    options,
    correctId: correct,
    trapKeys: {
      [labelOf(!startNegative, changeNegative)]: 'trap.startSign',
      [labelOf(startNegative, !changeNegative)]: 'trap.changeSign',
      [labelOf(!startNegative, !changeNegative)]: 'trap.bothSigns',
    },
    explanationKey: 'explain.exprSum',
    explanationValues: { start: signed(s.start), change: signed(s.change) },
    steps: [`${correct} = ${t(add(s.start, s.change))}`],
    answerText: correct,
  });
}

// --- 2. bank table: running balance (ch.8 Omri, ch.7 ex.40) -------------------------------------------------------------------

interface Move {
  deposit: boolean;
  amount: number;
}

function drawMoves(random: Random, days: number): Move[] {
  const moves: Move[] = [{ deposit: true, amount: hundreds(random, 2, 8) }];
  for (let day = 1; day < days; day += 1) moves.push({ deposit: random() < 0.45, amount: hundreds(random, 1, 10) });
  return moves;
}

const balancesOf = (moves: Move[]): number[] => {
  const out: number[] = [];
  let total = 0;
  for (const move of moves) {
    total += move.deposit ? move.amount : -move.amount;
    out.push(total);
  }
  return out;
};

function movesLedger(moves: Move[]): StoryLedger {
  return {
    heads: [key('ledger.head.day'), key('ledger.head.action'), key('ledger.head.amount')],
    rows: moves.map(
      (move, index): StoryCell[] => [{ key: key('ledger.day'), values: { n: index + 1 } }, { key: key(move.deposit ? 'ledger.deposit' : 'ledger.withdraw') }, { text: String(move.amount) }],
    ),
  };
}

function storyRunningBalance(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const days = difficulty === 'advanced' ? 6 : 5;
  let moves: Move[] = drawMoves(random, days);
  let at = days;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    moves = drawMoves(random, days);
    at = random() < 0.45 ? days : randomInt(random, 3, days - 1);
    const balances = balancesOf(moves);
    const hasWithdrawal = moves.slice(1, at).some((move) => !move.deposit);
    if (balances[at - 1] !== 0 && hasWithdrawal && (difficulty === 'basic' || balances.some((b) => b < 0))) break;
  }
  const balances = balancesOf(moves);
  const answer = R(balances[at - 1]);
  const allAdded = moves.slice(0, at).reduce((sum, move) => sum + move.amount, 0);
  const missedLast = at > 1 ? R(balances[at - 2]) : R(0);
  const asLabel = (move: Move): string => (move.deposit ? `+${move.amount}` : `-${move.amount}`);
  return numericStory({
    ctx,
    family: 'storyRunningBalance',
    promptKey: at === days ? 'runningBalance.last' : 'runningBalance.atDay',
    promptValues: at === days ? { days, first: moves[0].amount } : { days, first: moves[0].amount, k: at },
    ledger: movesLedger(moves),
    answer,
    explanationKey: 'explain.runningBalance',
    explanationValues: { answer: t(answer) },
    steps: [`${moves.slice(0, at).map(asLabel).join(' ')} = ${t(answer)}`],
    wrong: [
      { value: R(allAdded), key: 'trap.allAdded' },
      { value: missedLast, key: 'trap.missedLastMove' },
      { value: abs(answer), key: 'trap.debtSign' },
    ],
  });
}

function storyBalanceDay(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const days = 6;
  const ask = random() < 0.5 ? 'firstDebt' : 'lowest';
  let moves: Move[] = drawMoves(random, days);
  let balances: number[] = balancesOf(moves);
  const unique = (): boolean => {
    if (ask === 'firstDebt') return balances.some((b) => b < 0) && balances.findIndex((b) => b < 0) > 0;
    const min = Math.min(...balances);
    return balances.filter((b) => b === min).length === 1 && min < 0;
  };
  for (let attempt = 0; attempt < 400 && !unique(); attempt += 1) {
    moves = drawMoves(random, days);
    balances = balancesOf(moves);
  }
  if (!unique()) {
    moves = [200, -300, 100, -400, 500, -100].map((value) => ({ deposit: value > 0, amount: Math.abs(value) }));
    balances = balancesOf(moves);
  }
  const correctDay = (ask === 'firstDebt' ? balances.findIndex((b) => b < 0) : balances.indexOf(Math.min(...balances))) + 1;
  const options: ChoiceOption[] = Array.from({ length: days }, (_, index) => ({ id: `d${index + 1}`, labelKey: key(`ledger.optionDay.${index + 1}`) }));
  const trapKeys: Record<string, string> = {};
  for (let day = 1; day <= days; day += 1) {
    if (day === correctDay) continue;
    trapKeys[`d${day}`] = ask === 'lowest' ? 'trap.notLowest' : day < correctDay ? 'trap.stillPositive' : 'trap.alreadyNegative';
  }
  return choiceStory({
    ctx,
    family: 'storyBalanceDay',
    promptKey: ask === 'firstDebt' ? 'balanceDay.firstDebt' : 'balanceDay.lowest',
    promptValues: { days, first: moves[0].amount },
    ledger: movesLedger(moves),
    options,
    correctId: `d${correctDay}`,
    trapKeys,
    explanationKey: ask === 'firstDebt' ? 'explain.firstDebt' : 'explain.lowest',
    explanationValues: { day: correctDay, balance: balances[correctDay - 1] },
    steps: [balances.map((b) => String(b)).join(',  ')],
    answerText: `d${correctDay}`,
  });
}

// --- 3. profit and loss of two shops (ch.7 ex.42) ----------------------------------------------------------------------------

function storyProfitTable(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const draw = (): number => 10 * randomInt(random, -20, 20);
  let a: number[] = [];
  let b: number[] = [];
  for (let attempt = 0; attempt < 400; attempt += 1) {
    a = [draw(), draw(), draw()];
    b = [draw(), draw(), draw()];
    const sumA = a[0] + a[1] + a[2];
    const sumB = b[0] + b[1] + b[2];
    const mixed = (xs: number[]): boolean => xs.some((x) => x < 0) && xs.some((x) => x > 0);
    if (sumA !== sumB && sumA !== 0 && sumB !== 0 && sumA + sumB !== 0 && mixed(a) && mixed(b)) break;
  }
  const sumA = a[0] + a[1] + a[2];
  const sumB = b[0] + b[1] + b[2];
  const ledger: StoryLedger = {
    heads: [key('profit.head.day'), key('profit.head.oranges'), key('profit.head.pomegranate')],
    rows: [0, 1, 2].map((i): StoryCell[] => [{ key: key('ledger.day'), values: { n: i + 1 } }, { text: signed(R(a[i])) }, { text: signed(R(b[i])) }]),
  };
  const ask = pickRandom(random, ['stall', 'both', 'better'] as const);
  const positivesOnly = (xs: number[]): number => xs.filter((x) => x > 0).reduce((s, x) => s + x, 0);
  const absSum = (xs: number[]): number => xs.reduce((s, x) => s + Math.abs(x), 0);
  if (ask === 'better') {
    const winner = sumA > sumB ? 'oranges' : 'pomegranate';
    const options: ChoiceOption[] = [
      { id: 'oranges', labelKey: key('profit.option.oranges') },
      { id: 'pomegranate', labelKey: key('profit.option.pomegranate') },
    ];
    return choiceStory({
      ctx,
      family: 'storyProfitTable',
      promptKey: 'profit.better',
      promptValues: {},
      ledger,
      options,
      correctId: winner,
      trapKeys: { [winner === 'oranges' ? 'pomegranate' : 'oranges']: 'trap.compareTotals' },
      explanationKey: 'explain.profitBetter',
      explanationValues: { first: signed(R(sumA)), second: signed(R(sumB)) },
      steps: [`${a.map((x) => `(${signed(R(x))})`).join(' + ')} = ${t(R(sumA))}`, `${b.map((x) => `(${signed(R(x))})`).join(' + ')} = ${t(R(sumB))}`],
      answerText: winner,
    });
  }
  if (ask === 'both') {
    const total = R(sumA + sumB);
    return numericStory({
      ctx,
      family: 'storyProfitTable',
      promptKey: 'profit.both',
      promptValues: {},
      ledger,
      answer: total,
      explanationKey: 'explain.profitTotal',
      explanationValues: { answer: t(total) },
      steps: [`${[...a, ...b].map((x) => `(${signed(R(x))})`).join(' + ')} = ${t(total)}`],
      wrong: [
        { value: R(absSum([...a, ...b])), key: 'trap.allAdded' },
        { value: R(positivesOnly([...a, ...b])), key: 'trap.ignoredLosses' },
      ],
    });
  }
  const first = random() < 0.5;
  const xs = first ? a : b;
  const total = R(first ? sumA : sumB);
  return numericStory({
    ctx,
    family: 'storyProfitTable',
    promptKey: first ? 'profit.oranges' : 'profit.pomegranate',
    promptValues: {},
    ledger,
    answer: total,
    explanationKey: 'explain.profitTotal',
    explanationValues: { answer: t(total) },
    steps: [`${xs.map((x) => `(${signed(R(x))})`).join(' + ')} = ${t(total)}`],
    wrong: [
      { value: R(absSum(xs)), key: 'trap.allAdded' },
      { value: R(positivesOnly(xs)), key: 'trap.ignoredLosses' },
    ],
  });
}

// --- 4. two moves from a start below zero (ch.7 ex.26, ex.41, ch.9 ex.27) ---------------------------------------------------

function storyPath(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const variant = random() < 0.5 ? 'hikers' : 'temperature';
  const unitStep = variant === 'hikers' ? 10 : 1;
  let startSize = 12 * unitStep;
  let first = 23 * unitStep;
  let second = 30 * unitStep;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    startSize = unitStep * (variant === 'hikers' ? randomInt(random, 4, 20) : randomInt(random, 3, 9));
    first = unitStep * (variant === 'hikers' ? randomInt(random, 6, 30) : randomInt(random, 3, 12));
    second = unitStep * (variant === 'hikers' ? randomInt(random, 6, 30) : randomInt(random, 2, 10));
    const total = first - startSize - second;
    if (total !== 0 && first !== startSize && first - startSize !== second) break;
  }
  const start = -startSize;
  const answer = start + first - second;
  const ok = R(answer);
  return numericStory({
    ctx,
    family: 'storyPath',
    promptKey: `path.${variant}`,
    promptValues: { start: variant === 'hikers' ? startSize : t(R(start)), up: first, down: second },
    answer: ok,
    explanationKey: variant === 'hikers' ? 'explain.pathHikers' : 'explain.pathTemperature',
    explanationValues: { answer: t(ok) },
    steps: [`${bracketed(R(start))} + ${bracketed(R(first))} + ${bracketed(R(-second))} = ${t(ok)}`],
    wrong: [
      { value: R(startSize + first - second), key: 'trap.startSignLost' },
      { value: R(start + first + second), key: 'trap.lastMoveWrongWay' },
      { value: R(-start - first - second), key: 'trap.allSignsFlipped' },
    ],
  });
}

// --- 5. how much higher (ch.8 opening task) ------------------------------------------------------------------------------------

function storyHowMuchMore(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const variant = pickRandom(random, ['temp', 'balance', 'friends'] as const);
  let a = 0;
  let b = 0;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    if (variant === 'temp') {
      a = randomInt(random, -4, 15);
      b = randomInt(random, -12, 3);
    } else {
      const step = difficulty === 'basic' ? 10 : 50;
      a = step * randomInt(random, -12, 6);
      b = step * randomInt(random, -20, 2);
    }
    if (a > b && a !== 0 && b !== 0 && a + b !== 0) break;
  }
  if (!(a > b)) {
    a = 10;
    b = -2;
  }
  const answer = R(a - b);
  const sameSigns = (a < 0) === (b < 0);
  return numericStory({
    ctx,
    family: 'storyHowMuchMore',
    promptKey: `more.${variant}`,
    promptValues: { a: signed(R(a)), b: signed(R(b)) },
    answer,
    explanationKey: 'explain.howMuchMore',
    explanationValues: { answer: t(answer) },
    steps: [`${bracketed(R(a))} - ${bracketed(R(b))} = ${bracketed(R(a))} + ${bracketed(R(-b))} = ${t(answer)}`],
    wrong: [
      { value: R(b - a), key: 'trap.howMuchSwapped' },
      { value: R(Math.abs(a) + Math.abs(b)), key: 'trap.addedSizes' },
      { value: R(sameSigns ? Math.abs(a) + Math.abs(b) : Math.abs(Math.abs(a) - Math.abs(b))), key: 'trap.sizesOnly' },
    ],
  });
}

// --- 6. cancel a negative entry: a - (-b) ----------------------------------------------------------------------------------------

function storyCancelDebt(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const variant = pickRandom(random, ['bankError', 'forgive'] as const);
  const cancelled = hundreds(random, 1, 8) / (variant === 'forgive' ? 2 : 1);
  let balance = 0;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    balance = variant === 'forgive' ? -hundreds(random, 1, 12) / 2 : hundreds(random, -10, 10);
    if (balance !== 0 && balance + cancelled !== 0 && (variant === 'bankError' || -balance > cancelled)) break;
  }
  if (variant === 'forgive' && !(-balance > cancelled)) balance = -(cancelled + 100);
  const answer = R(balance + cancelled);
  return numericStory({
    ctx,
    family: 'storyCancelDebt',
    promptKey: `cancel.${variant}`,
    promptValues: { balance: t(R(balance)), amount: cancelled, charge: t(R(-cancelled)) },
    answer,
    explanationKey: 'explain.cancelDebt',
    explanationValues: { amount: t(R(-cancelled)), answer: t(answer) },
    steps: [`${bracketed(R(balance))} - ${bracketed(R(-cancelled))} = ${bracketed(R(balance))} + ${bracketed(R(cancelled))} = ${t(answer)}`],
    wrong: [
      { value: R(balance - cancelled), key: 'trap.cancelAsPositive' },
      { value: R(-balance - cancelled), key: 'trap.cancelFlipped' },
      { value: R(-(balance + cancelled)), key: 'trap.signFlipped' },
    ],
  });
}

// --- 7. choose the abbreviated expression (ch.9 ex.26-27) --------------------------------------------------------------

const minus = '−';

function abbreviated(terms: number[]): string {
  return terms.map((term, index) => (index === 0 ? (term < 0 ? `${minus}${-term}` : String(term)) : `${term < 0 ? minus : '+'} ${Math.abs(term)}`)).join(' ');
}

function storyExprAbbrev(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const variant = pickRandom(random, ['bank', 'debt', 'temp'] as const);
  const small = variant === 'temp';
  const size = (low: number, high: number): number => (small ? randomInt(random, low, high) : hundreds(random, low, high));
  const startSize = size(3, 9);
  let firstSize = size(2, 9);
  let secondSize = size(2, 9);
  if (firstSize === secondSize) secondSize += small ? 1 : 100;
  if (difficulty === 'advanced' && firstSize === startSize) firstSize += small ? 2 : 200;
  const terms = variant === 'bank' ? [startSize, -firstSize, secondSize] : variant === 'debt' ? [-startSize, firstSize, -secondSize] : [-startSize, firstSize, -secondSize];
  const flip = (index: number): number[] => terms.map((term, at) => (at === index ? -term : term));
  const correct = abbreviated(terms);
  const wrongs = [0, 1, 2].map((index) => ({ label: abbreviated(flip(index)), key: ['trap.startSign', 'trap.firstMoveSign', 'trap.secondMoveSign'][index] }));
  const options = optionsFromLabels([correct, ...wrongs.map((entry) => entry.label)]);
  const total = terms[0] + terms[1] + terms[2];
  return choiceStory({
    ctx,
    family: 'storyExprAbbrev',
    promptKey: `abbrev.${variant}`,
    promptValues: { start: startSize, first: firstSize, second: secondSize },
    options,
    correctId: correct,
    trapKeys: Object.fromEntries(wrongs.map((entry) => [entry.label, entry.key])),
    explanationKey: 'explain.exprAbbrev',
    explanationValues: { answer: String(total) },
    steps: [`${correct} = ${total}`],
    answerText: correct,
  });
}

// --- 8. find the earlier value ---------------------------------------------------------------------------------------------------

function storyFindEarlier(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const variant = pickRandom(random, ['balance', 'temp'] as const);
  const money = variant === 'balance';
  let a = 0;
  let diff = 0;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    a = money ? 10 * randomInt(random, -12, 8) : randomInt(random, -4, 10);
    diff = money ? 10 * randomInt(random, 3, 12) : randomInt(random, 3, 12);
    if (a !== 0 && a - diff !== 0 && a + diff !== 0) break;
  }
  const answer = R(a - diff);
  return numericStory({
    ctx,
    family: 'storyFindEarlier',
    promptKey: `earlier.${variant}`,
    promptValues: { a: signed(R(a)), diff },
    answer,
    explanationKey: 'explain.findEarlier',
    explanationValues: { answer: t(answer) },
    steps: [`${bracketed(R(a))} - ${bracketed(R(diff))} = ${t(answer)}`],
    wrong: [
      { value: R(a + diff), key: 'trap.earlierAdded' },
      { value: R(diff - a), key: 'trap.swappedOrder' },
      { value: R(-(a - diff)), key: 'trap.signFlipped' },
    ],
  });
}

// --- 9. multiplication stories ---------------------------------------------------------------------------------------------------

type TranslateVariant = { id: string; direction: 1 | -1; low: number; high: number };
const TRANSLATE: TranslateVariant[] = [
  { id: 'glacier', direction: -1, low: 2, high: 9 },
  { id: 'fee', direction: -1, low: 10, high: 60 },
  { id: 'temperature', direction: -1, low: 2, high: 9 },
  { id: 'plant', direction: 1, low: 2, high: 9 },
  { id: 'savings', direction: 1, low: 10, high: 90 },
];

function storyTranslate(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const variant = pickRandom(random, TRANSLATE);
  const size = randomInt(random, variant.low, variant.high);
  const answer = R(variant.direction * size);
  return numericStory({
    ctx,
    family: 'storyTranslate',
    promptKey: `translate.${variant.id}`,
    promptValues: { k: size },
    answer,
    explanationKey: variant.direction < 0 ? 'explain.translateLoss' : 'explain.translateGain',
    explanationValues: { answer: t(answer) },
    steps: [t(answer)],
    wrong: [{ value: neg(answer), key: 'trap.translateSign' }],
  });
}

type RepeatVariant = { id: string; direction: 1 | -1; rateLow: number; rateHigh: number; periodsLow: number; periodsHigh: number; decimal?: boolean };
const REPEAT: RepeatVariant[] = [
  { id: 'glacier', direction: -1, rateLow: 2, rateHigh: 9, periodsLow: 3, periodsHigh: 9 },
  { id: 'fee', direction: -1, rateLow: 10, rateHigh: 60, periodsLow: 3, periodsHigh: 12 },
  { id: 'temperature', direction: -1, rateLow: 2, rateHigh: 6, periodsLow: 3, periodsHigh: 9, decimal: true },
  { id: 'deposit', direction: 1, rateLow: 10, rateHigh: 90, periodsLow: 3, periodsHigh: 12 },
];

function repeatScenario(ctx: Ctx): { variant: RepeatVariant; rate: Rational; periods: number } {
  const { random, difficulty } = ctx;
  const pool = difficulty === 'basic' ? REPEAT.filter((entry) => entry.direction < 0 && !entry.decimal) : REPEAT;
  const variant = pickRandom(random, pool);
  const halves = Boolean(variant.decimal) && difficulty !== 'basic' && random() < 0.6;
  const base = randomInt(random, variant.rateLow, variant.rateHigh);
  const rate = halves ? rat(variant.direction * (2 * base + 1), 2) : R(variant.direction * base);
  const periods = halves ? 2 * randomInt(random, 2, 5) : randomInt(random, variant.periodsLow, variant.periodsHigh);
  return { variant, rate, periods };
}

function storyRepeat(ctx: Ctx): SignedQuestion {
  const { variant, rate, periods } = repeatScenario(ctx);
  const style: NumberStyle = rate.d === 1 ? 'auto' : 'decimal';
  const answer = mul(R(periods), rate);
  return numericStory({
    ctx,
    family: 'storyRepeat',
    promptKey: `repeat.${variant.id}`,
    promptValues: { k: t(abs(rate), style), n: periods },
    answer,
    style,
    explanationKey: variant.direction < 0 ? 'explain.repeatLoss' : 'explain.repeatGain',
    explanationValues: { answer: t(answer, style) },
    steps: [`${periods} · ${wrapNeg(rate)} = ${t(answer, style)}`],
    wrong: [
      { value: neg(answer), key: 'trap.repeatSign' },
      { value: add(R(periods), rate), key: 'trap.repeatAdded' },
    ],
  });
}

function storyProductExpr(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const variant = pickRandom(random, ['planet', 'glacier', 'fee'] as const);
  const factor = variant === 'planet' ? randomInt(random, 2, 5) : randomInt(random, 3, 9);
  const rateSize = variant === 'fee' ? 10 * randomInt(random, 2, 9) : randomInt(random, 2, 15);
  const rate = R(-rateSize);
  const n = R(factor);
  const correct = dot(n, rate);
  const wrong = [
    { label: `${factor} · ${rateSize}`, key: 'trap.productSignLost' },
    { label: dot(R(-factor), rate), key: 'trap.productBothNegative' },
    { label: `${factor} + ${wrapNeg(rate)}`, key: 'trap.productAdded' },
  ];
  const options = optionsFromLabels([correct, ...wrong.map((entry) => entry.label)]);
  return choiceStory({
    ctx,
    family: 'storyProductExpr',
    promptKey: `productExpr.${variant}`,
    promptValues: { n: factor, k: rateSize },
    options,
    correctId: correct,
    trapKeys: Object.fromEntries(wrong.map((entry) => [entry.label, entry.key])),
    explanationKey: 'explain.productExpr',
    explanationValues: { answer: t(mul(n, rate)) },
    steps: [`${correct} = ${t(mul(n, rate))}`],
    answerText: correct,
  });
}

// --- 10. division stories --------------------------------------------------------------------------------------------------------------

function storyShare(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const variant = pickRandom(random, ['friends', 'team'] as const);
  const people = randomInt(random, 3, 8);
  const each = 10 * randomInt(random, 2, 30);
  const total = people * each;
  const answer = R(-each);
  return numericStory({
    ctx,
    family: 'storyShare',
    promptKey: `share.${variant}`,
    promptValues: { total, n: people },
    answer,
    explanationKey: 'explain.share',
    explanationValues: { answer: t(answer) },
    steps: [`${bracketed(R(-total))} : ${people} = ${t(answer)}`],
    wrong: [
      { value: R(each), key: 'trap.shareSign' },
      { value: R(-total * people), key: 'trap.shareMultiplied' },
    ],
  });
}

function storyAverage(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const variant = pickRandom(random, ['shopLoss', 'shopGain', 'tempDrop', 'tempRise'] as const);
  const periods = randomInt(random, 3, 9);
  const per = variant.startsWith('shop') ? 10 * randomInt(random, 3, 40) : randomInt(random, 2, 9);
  const direction = variant === 'shopLoss' || variant === 'tempDrop' ? -1 : 1;
  const total = periods * per;
  const answer = R(direction * per);
  return numericStory({
    ctx,
    family: 'storyAverage',
    promptKey: `average.${variant}`,
    promptValues: { total, n: periods },
    answer,
    explanationKey: direction < 0 ? 'explain.averageNegative' : 'explain.averagePositive',
    explanationValues: { answer: t(answer) },
    steps: [`${bracketed(R(direction * total))} : ${periods} = ${t(answer)}`],
    wrong: [
      { value: R(-direction * per), key: 'trap.averageSign' },
      { value: R(direction * total * periods), key: 'trap.shareMultiplied' },
    ],
  });
}

function storyCount(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const variant = pickRandom(random, ['debtGrows', 'tempFalls', 'savingsRise'] as const);
  const stepSize = variant === 'tempFalls' ? randomInt(random, 2, 6) : 50 * randomInt(random, 2, 10);
  const count = randomInt(random, 3, 12);
  const direction = variant === 'savingsRise' ? 1 : -1;
  const answer = R(count);
  return numericStory({
    ctx,
    family: 'storyCount',
    promptKey: `count.${variant}`,
    promptValues: { step: t(R(direction * stepSize)), total: t(R(direction * stepSize * count)) },
    answer,
    explanationKey: 'explain.count',
    explanationValues: { answer: t(answer) },
    steps: [`${bracketed(R(direction * stepSize * count))} : ${bracketed(R(direction * stepSize))} = ${count}`],
    wrong: [
      { value: R(-count), key: 'trap.countNegative' },
      { value: rat(1, count), key: 'trap.countInverted' },
    ],
  });
}

function storyCreditPlan(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const months = randomInt(random, 4, 8);
  const payment = 50 * randomInt(random, 2, 12);
  const debt = months * payment;
  const month = randomInt(random, 2, months);
  const answer = R(-debt + (month - 1) * payment);
  return numericStory({
    ctx,
    family: 'storyCreditPlan',
    promptKey: 'creditPlan',
    promptValues: { debt, balance: t(R(-debt)), months, month },
    answer,
    explanationKey: 'explain.creditPlan',
    explanationValues: { payment, answer: t(answer) },
    steps: [`${debt} : ${months} = ${payment}`, `${bracketed(R(-debt))} + ${month - 1} · ${payment} = ${t(answer)}`],
    wrong: [
      { value: R(-debt + month * payment), key: 'trap.offByOne' },
      { value: R(payment), key: 'trap.paymentOnly' },
      { value: R(-debt - (month - 1) * payment), key: 'trap.debtGrows' },
    ],
  });
}

// --- 11. scoring, instalments, repeated drops (order of operations) --------------------------------------------------

type ScoreVariant = { id: 'quiz' | 'olympiad' | 'darts'; points: [number, number, number]; total: number };
const SCORES: ScoreVariant[] = [
  { id: 'quiz', points: [5, -3, -1], total: 12 },
  { id: 'olympiad', points: [6, -2, 0], total: 10 },
  { id: 'darts', points: [10, -2, -6], total: 8 },
];

function storyScore(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const pool = difficulty === 'basic' ? SCORES.filter((entry) => entry.id !== 'darts') : SCORES;
  const variant = pickRandom(random, pool);
  const { points, total } = variant;
  let a = 0;
  let b = 0;
  let c = 0;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    a = randomInt(random, 1, total - 2);
    b = randomInt(random, 1, total - a - 1);
    c = total - a - b;
    if (c >= 1 && a * points[0] + b * points[1] + c * points[2] !== 0) break;
  }
  if (c < 1) {
    a = 3;
    b = 4;
    c = total - 7;
  }
  const answer = R(a * points[0] + b * points[1] + c * points[2]);
  const terms = [
    `${a} · ${points[0]}`,
    `${b} · (${points[1]})`,
    ...(points[2] !== 0 ? [`${c} · (${points[2]})`] : []),
  ];
  return numericStory({
    ctx,
    family: 'storyScore',
    promptKey: `score.${variant.id}`,
    promptValues: { a, b, c, total, p1: String(points[0]), p2: String(points[1]), p3: String(points[2]) },
    answer,
    explanationKey: 'explain.score',
    explanationValues: { answer: t(answer) },
    steps: [`${terms.join(' + ')} = ${t(answer)}`],
    wrong: [
      { value: R(a * points[0] + b * Math.abs(points[1]) + c * Math.abs(points[2])), key: 'trap.penaltyAdded' },
      { value: R(a * points[0]), key: 'trap.penaltyIgnored' },
    ],
  });
}

type ScoreExprVariant = { id: 'olympiad' | 'game' | 'quiz'; right: number; wrong: number; total: number };
const SCORE_EXPR: ScoreExprVariant[] = [
  { id: 'olympiad', right: 6, wrong: -2, total: 10 },
  { id: 'game', right: 4, wrong: -3, total: 9 },
  { id: 'quiz', right: 5, wrong: -3, total: 12 },
];

function storyScoreExpr(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const variant = pickRandom(random, SCORE_EXPR);
  let a = 0;
  let b = 0;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    a = randomInt(random, 2, variant.total - 3);
    b = variant.id === 'olympiad' ? randomInt(random, 1, variant.total - a - 1) : variant.total - a;
    const values = [a * variant.right + b * variant.wrong, a * variant.right - b * variant.wrong, a * variant.right + b * Math.abs(variant.wrong), b * variant.right + a * variant.wrong];
    if (b >= 1 && a !== b && values.slice(1).every((value) => value !== values[0])) break;
  }
  const correct = `${a} · ${variant.right} + ${b} · (${variant.wrong})`;
  const wrongs = [
    { label: `${a} · ${variant.right} - ${b} · (${variant.wrong})`, key: 'trap.scoreMinusPenalty' },
    { label: `${a} · ${variant.right} + ${b} · ${Math.abs(variant.wrong)}`, key: 'trap.penaltyAdded' },
    { label: `${b} · ${variant.right} + ${a} · (${variant.wrong})`, key: 'trap.countsSwapped' },
  ];
  const options = optionsFromLabels([correct, ...wrongs.map((entry) => entry.label)]);
  const value = a * variant.right + b * variant.wrong;
  return choiceStory({
    ctx,
    family: 'storyScoreExpr',
    promptKey: `scoreExpr.${variant.id}`,
    promptValues: { a, b, total: variant.total, right: String(variant.right), wrong: String(variant.wrong) },
    options,
    correctId: correct,
    trapKeys: Object.fromEntries(wrongs.map((entry) => [entry.label, entry.key])),
    explanationKey: 'explain.scoreExpr',
    explanationValues: { answer: String(value) },
    steps: [`${correct} = ${value}`],
    answerText: correct,
  });
}

function barOption(node: Node): ChoiceOption {
  return { id: toText(node), label: toText(node), tree: node };
}

function storyBarPayment(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const variant = pickRandom(random, ['loan', 'discount'] as const);
  const payments = randomInt(random, 4, 10);
  let price = 0;
  let cut = 0;
  let fee = 0;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const each = 50 * randomInt(random, 2, 20);
    cut = 100 * randomInt(random, 1, 6);
    fee = difficulty === 'advanced' ? 10 * randomInt(random, 3, 12) : 0;
    price = payments * each + cut - fee;
    if (price > cut + 100 && price > 0) break;
  }
  const n = (value: number): Node => num(value);
  const withFee = fee > 0;
  const top: Node = withFee ? bin('+', bin('-', n(price), n(cut)), n(fee)) : bin('-', n(price), n(cut));
  const correct = fr(top, n(payments));
  const partial: Node = withFee ? bin('+', bin('-', n(price), n(cut)), fr(n(fee), n(payments))) : bin('-', n(price), fr(n(cut), n(payments)));
  const added: Node = fr(withFee ? bin('+', bin('+', n(price), n(cut)), n(fee)) : bin('+', n(price), n(cut)), n(payments));
  const divFirst: Node = withFee ? fr(bin('-', bin('-', n(price), n(cut)), n(fee)), n(payments)) : bin('-', fr(n(price), n(payments)), n(cut));
  const nodes = [correct, partial, added, divFirst];
  const values = nodes.map((node) => evaluate(node));
  const first = values[0];
  if (isUndefined(first) || values.slice(1).some((value) => isUndefined(value) || eq(value, first))) throw new Error('the payment options are not distinct');
  const answer = first;
  return choiceStory({
    ctx,
    family: 'storyBarPayment',
    promptKey: `barPayment.${variant}${withFee ? 'Fee' : ''}`,
    promptValues: { price, cut, fee, n: payments },
    options: nodes.map(barOption),
    correctId: toText(correct),
    trapKeys: {
      [toText(partial)]: 'trap.barPartial',
      [toText(added)]: 'trap.barAdded',
      [toText(divFirst)]: withFee ? 'trap.barFeeSign' : 'trap.barDivideFirst',
    },
    explanationKey: withFee ? 'explain.barPaymentFee' : 'explain.barPayment',
    explanationValues: { answer: t(answer) },
    steps: [`${toText(correct).replaceAll('÷', ':')} = ${t(answer)}`],
    answerText: toText(correct),
  });
}

function storyRateStart(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const variant = pickRandom(random, ['thermometer', 'account'] as const);
  let start = 0;
  let step = 0;
  let count = 0;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    start = variant === 'thermometer' ? randomInt(random, -3, 6) : 10 * randomInt(random, 2, 20);
    step = variant === 'thermometer' ? randomInt(random, 2, 4) : 10 * randomInt(random, 2, 6);
    count = randomInt(random, 4, 12);
    const answer = start - step * count;
    if (start !== 0 && answer !== 0 && (start - step) * count !== answer) break;
  }
  const answer = R(start - step * count);
  return numericStory({
    ctx,
    family: 'storyRateStart',
    promptKey: `rateStart.${variant}`,
    promptValues: { start: t(R(start)), step, n: count },
    answer,
    explanationKey: 'explain.rateStart',
    explanationValues: { answer: t(answer) },
    steps: [`${t(R(start))} + ${count} · (${-step}) = ${t(R(start))} + (${-step * count}) = ${t(answer)}`],
    wrong: [
      { value: R((start - step) * count), key: 'trap.leftToRight' },
      { value: R(start + step * count), key: 'trap.dropAsRise' },
    ],
  });
}

// --- dispatch --------------------------------------------------------------------------------------------------------------------------------

const BUILDERS: Record<string, (ctx: Ctx) => SignedQuestion> = {
  storyDebtChange,
  storyExprSum,
  storyRunningBalance,
  storyPath,
  storyBalanceDay,
  storyProfitTable,
  storyHowMuchMore,
  storyCancelDebt,
  storyExprAbbrev,
  storyFindEarlier,
  storyTranslate,
  storyRepeat,
  storyProductExpr,
  storyShare,
  storyAverage,
  storyCount,
  storyCreditPlan,
  storyScore,
  storyScoreExpr,
  storyBarPayment,
  storyRateStart,
};

/** Every story family name, for tests and docs. */
export const ALL_STORY_FAMILIES: string[] = Object.keys(BUILDERS);

/** The builders a unit adds to its own table, already bound to that unit. */
export function storyBuilders(unit: StoryUnit): Record<string, (ctx: { random: Random; difficulty: SignedDifficulty; id: string }) => SignedQuestion> {
  const names = new Set(Object.values(STORY_FAMILIES[unit]).flat());
  return Object.fromEntries([...names].map((family) => [family, (ctx: { random: Random; difficulty: SignedDifficulty; id: string }) => BUILDERS[family]({ ...ctx, unit })]));
}

export const storyFamilyInfo = (unit: StoryUnit): { family: string; skill: string; response: string }[] =>
  STORY_FAMILY_INFO.filter((entry) => entry.unit === unit).map(({ family, skill, response }) => ({ family, skill, response }));
