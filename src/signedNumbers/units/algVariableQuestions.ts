/**
 * G7A-06 A1 — the meaning of a variable. A variable is a quantity that can
 * change; a constant stays; a coefficient says how many times; the same letter
 * has the same value everywhere in one expression, different letters may differ.
 * `3x` (three times x), `x + 3` (three more) and `x³` (x times itself three
 * times) are three different things.
 */
import { formatRational, rat } from '../rational';
import { pickRandom, randomInt, type Random } from '../generatorKit';
import type { SignedDifficulty, SignedQuestion, Trap } from '../question';
import type { AlgExprResponse } from '../algebra/algExpr';
import { dedupeTraps, numeric, type Ctx } from './mulDivKit';
import { K, choiceOf, defineAlgUnit, makeFor, pickMany, sameEverywhere, shown, valueAt, type Option } from './algKit';

const PREFIX = 'algebraUnit.variable';
const make = makeFor('algVariable');

export const VARIABLE_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['roleOf', 'unitOf', 'machineOut', 'threeWays'],
  intermediate: ['machineOut', 'machineRule', 'machineReverse', 'repeatedVar', 'differentVars', 'roleOf', 'unitOf'],
  advanced: ['errorDiagnose', 'allowedValue', 'varOrConst', 'threeWays', 'machineReverse', 'machineRule'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const VARIABLE_SKILLS: Record<string, string> = {
  roleOf: 'Name the variable, the coefficient and the constant in an expression',
  unitOf: 'What quantity (and unit) an expression such as 5n gives in a story',
  machineOut: 'Input/output machine: the output for a given input',
  machineRule: 'Describe a machine by an expression (order of the steps matters)',
  machineReverse: 'Which input (from a stated whole-number range) gave this output',
  repeatedVar: 'The same letter has the same value everywhere in an expression',
  differentVars: 'Different letters may have different values: which pairs fit',
  threeWays: '3x, x + 3 and x³ are three different things',
  errorDiagnose: 'Diagnose the idea behind a wrong value of 3x, x + 3 or x³',
  allowedValue: 'Which values can a count variable take (whole, not negative, within a limit)',
  varOrConst: 'Which quantity in a story changes, which stays, which depends on the other',
};

const LETTERS = ['n', 'k', 'm', 't', 'p', 'a'];
const letter = (random: Random): string => pickRandom(random, LETTERS);

// --- roles ---------------------------------------------------------------------------------------------------------------------------

function roleOf(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const v = letter(random);
  const a = randomInt(random, 2, 9);
  let b = randomInt(random, 2, 9);
  if (b === a) b = b === 9 ? 2 : b + 1;
  const role = pickRandom(random, ['coefficient', 'constant', 'variable'] as const);
  const text = `${a}${v}+${b}`;
  const right = role === 'coefficient' ? String(a) : role === 'constant' ? String(b) : v;
  const chose = (id: string): string => (id === String(a) ? 'coefficient' : id === String(b) ? 'constant' : id === v ? 'variable' : 'term');
  const options: Option[] = [String(a), String(b), v, `${a}${v}`].map((id) => ({ id, right: id === right, why: K(`trap.role.${chose(id)}`), whyValues: { expr: `${a}${v}`, a, v, b } }));
  const { response, traps, answerText } = choiceOf(options, random);
  return make(ctx, 'roleOf', {
    promptKey: K(`q.role.${role}`),
    promptValues: { expr: shown(text, [v]) },
    expression: shown(text, [v]),
    response,
    explanationKey: K('x.role'),
    explanationValues: { expr: shown(text, [v]), a, b, v },
    traps,
    answerText,
  });
}

const UNIT_CONTEXTS = ['tickets', 'walk'] as const;

function unitOf(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const story = pickRandom(random, UNIT_CONTEXTS);
  const a = randomInt(random, 2, 9);
  const v = story === 'tickets' ? 'n' : 't';
  const options: Option[] = (['total', 'count', 'rate'] as const).map((kind) => ({
    id: kind,
    labelKey: K(`opt.unit.${story}.${kind}`),
    right: kind === 'total',
    why: K(`trap.unit.${kind}`),
    whyValues: { a, v },
  }));
  const { response, traps, answerText } = choiceOf(options, random);
  return make(ctx, 'unitOf', {
    promptKey: K(`q.unitOf.${story}`),
    promptValues: { a, v, expr: shown(`${a}${v}`, [v]) },
    expression: shown(`${a}${v}`, [v]),
    response,
    explanationKey: K(`x.unitOf.${story}`),
    explanationValues: { a, v },
    traps,
    answerText,
  });
}

// --- machines -------------------------------------------------------------------------------------------------------------------------

interface Machine {
  kind: 'timesPlus' | 'timesMinus' | 'plusTimes';
  a: number;
  b: number;
}

const machineSteps = (m: Machine): string => (m.kind === 'plusTimes' ? `+${m.b} → ×${m.a}` : m.kind === 'timesPlus' ? `×${m.a} → +${m.b}` : `×${m.a} → −${m.b}`);
const machineText = (m: Machine): string => (m.kind === 'plusTimes' ? `${m.a}(x+${m.b})` : m.kind === 'timesPlus' ? `${m.a}x+${m.b}` : `${m.a}x−${m.b}`);
/** The same steps done in the wrong order (the classic slip). */
const swappedText = (m: Machine): string => (m.kind === 'plusTimes' ? `${m.a}x+${m.b}` : m.kind === 'timesPlus' ? `${m.a}(x+${m.b})` : `${m.a}(x−${m.b})`);

function randomMachine(random: Random, difficulty: SignedDifficulty): Machine {
  const kinds: Machine['kind'][] = difficulty === 'basic' ? ['timesPlus', 'timesMinus'] : ['timesPlus', 'timesMinus', 'plusTimes'];
  return { kind: pickRandom(random, kinds), a: randomInt(random, 2, 6), b: randomInt(random, 1, 9) };
}

function machineOut(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const m = randomMachine(random, difficulty);
  const x = difficulty === 'basic' ? randomInt(random, 1, 9) : randomInt(random, -5, 9);
  const right = valueAt(machineText(m), { x });
  const wrong = valueAt(swappedText(m), { x });
  return make(ctx, 'machineOut', {
    promptKey: K('q.machineOut'),
    promptValues: { x: formatRational(rat(x)) },
    expression: `${x < 0 ? `(${x})` : x} → ${machineSteps(m)} → ?`.replace(/-/g, '−'),
    response: numeric(right, 'auto'),
    explanationKey: K('x.machineOut'),
    explanationValues: { x: formatRational(rat(x)), steps: machineSteps(m), answer: formatRational(right) },
    traps: dedupeTraps([{ answer: formatRational(wrong), messageKey: K('trap.machineOrder') }], [formatRational(right)]),
    answerText: formatRational(right),
  });
}

function machineRule(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  let m = randomMachine(random, difficulty);
  for (let i = 0; i < 20 && sameEverywhere(machineText(m), swappedText(m)); i += 1) m = randomMachine(random, difficulty);
  const right = shown(machineText(m));
  if (difficulty === 'advanced') {
    // Typed: any expression equal to the machine is accepted.
    const response: AlgExprResponse = { type: 'algExpr', vars: ['x'], accept: { kind: 'equivalent', to: machineText(m) }, example: machineText(m) };
    const traps: Trap[] = [
      { answer: swappedText(m), messageKey: K('trap.machineOrder') },
      { answer: `x+${m.a}+${m.b}`, messageKey: K('trap.machineAddAll') },
    ];
    return make(ctx, 'machineRule', {
      promptKey: K('q.machineRule'),
      expression: `x → ${machineSteps(m)}`.replace(/-/g, '−'),
      response,
      explanationKey: K('x.machineRule'),
      explanationValues: { answer: right },
      traps,
      answerText: right,
    });
  }
  const options: Option[] = [
    { id: right, right: true },
    { id: shown(swappedText(m)), why: K('trap.machineOrder') },
    { id: shown(`x+${m.a}+${m.b}`), why: K('trap.machineAddAll') },
    { id: shown(`${m.a}${m.b}x`), why: K('trap.machineGlue') },
  ];
  const { response, traps, answerText } = choiceOf(options, random);
  return make(ctx, 'machineRule', {
    promptKey: K('q.machineRule'),
    expression: `x → ${machineSteps(m)}`.replace(/-/g, '−'),
    response,
    explanationKey: K('x.machineRule'),
    explanationValues: { answer: right },
    traps,
    answerText,
  });
}

function machineReverse(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const m = randomMachine(random, difficulty);
  const x = randomInt(random, 0, 9);
  const out = valueAt(machineText(m), { x });
  const wrongs = new Set<number>();
  while (wrongs.size < 3) {
    const candidate = randomInt(random, 0, 9);
    if (candidate !== x) wrongs.add(candidate);
  }
  const options: Option[] = [x, ...wrongs].map((value) => ({
    id: String(value),
    right: value === x,
    why: K('trap.reverseWrong'),
    whyValues: { x: value, got: formatRational(valueAt(machineText(m), { x: value })), out: formatRational(out) },
  }));
  const { response, traps, answerText } = choiceOf(options, random);
  return make(ctx, 'machineReverse', {
    promptKey: K('q.machineReverse'),
    promptValues: { out: formatRational(out) },
    expression: `x → ${machineSteps(m)} → ${formatRational(out)}`.replace(/-/g, '−'),
    response,
    explanationKey: K('x.machineReverse'),
    explanationValues: { x, out: formatRational(out), steps: machineSteps(m) },
    traps,
    answerText,
  });
}

// --- the same letter, different letters ------------------------------------------------------------------------------------

const REPEATED: { text: string; dropped: string }[] = [
  { text: 'x+x+y', dropped: 'x+y' },
  { text: 'x+y+x', dropped: 'x+y' },
  { text: 'xy+x', dropped: 'xy' },
  { text: 'x(x+y)', dropped: 'x+y' },
  { text: '2x+x+y', dropped: '2x+y' },
];

function repeatedVar(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const item = pickRandom(random, REPEATED);
  const x = randomInt(random, -4, 7);
  let y = randomInt(random, -4, 7);
  if (y === x) y += 1;
  const vars = ['x', 'y'];
  const right = valueAt(item.text, { x, y }, vars);
  const wrong = valueAt(item.dropped, { x, y }, vars);
  return make(ctx, 'repeatedVar', {
    promptKey: K('q.repeatedVar'),
    promptValues: { x: formatRational(rat(x)), y: formatRational(rat(y)) },
    expression: shown(item.text, vars),
    response: numeric(right, 'auto'),
    explanationKey: K('x.repeatedVar'),
    explanationValues: { x: formatRational(rat(x)), answer: formatRational(right) },
    traps: dedupeTraps([{ answer: formatRational(wrong), messageKey: K('trap.repeatedDropped'), values: { x: formatRational(rat(x)) } }], [formatRational(right)]),
    answerText: formatRational(right),
  });
}

function differentVars(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const s = randomInt(random, 6, 14);
  const x = randomInt(random, 1, s - 1);
  const pairs = new Set<number>([x]);
  while (pairs.size < 4) pairs.add(randomInt(random, 1, s - 1));
  const sums = new Map<number, number>();
  const options: Option[] = [...pairs].map((px, index) => {
    // The first pair fits; every other pair is off by a small amount.
    const py = index === 0 ? s - px : s - px + pickRandom(random, [-2, -1, 1, 2]);
    sums.set(px, px + py);
    return { id: `x = ${px}, y = ${py}`, right: px + py === s, why: K('trap.pairSum'), whyValues: { got: px + py, s } };
  });
  const { response, traps, answerText } = choiceOf(options, random);
  return make(ctx, 'differentVars', {
    promptKey: K('q.differentVars'),
    promptValues: { s },
    expression: shown('x+y', ['x', 'y']).concat(` = ${s}`),
    response,
    explanationKey: K('x.differentVars'),
    explanationValues: { s, answer: answerText },
    traps,
    answerText,
  });
}

// --- 3x, x + 3 and x³ ---------------------------------------------------------------------------------------------------------------

type ThreeKind = 'times' | 'plus' | 'power' | 'minus';
const threeText = (kind: ThreeKind, k: number): string => ({ times: `${k}x`, plus: `x+${k}`, power: `x^${k}`, minus: `x−${k}` })[kind];

function threeWays(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const k = difficulty === 'advanced' ? pickRandom(random, [3, 4]) : randomInt(random, 2, 4);
    const x = difficulty === 'advanced' ? randomInt(random, -4, -2) : randomInt(random, 2, 6);
    const kinds: ThreeKind[] = ['times', 'plus', 'power', 'minus'];
    const values = kinds.map((kind) => valueAt(threeText(kind, k), { x }));
    if (new Set(values.map((value) => formatRational(value))).size !== 4) continue;
    const asked = pickRandom(random, ['times', 'plus', 'power'] as const);
    const target = values[kinds.indexOf(asked)];
    const options: Option[] = kinds.map((kind, index) => ({
      id: shown(threeText(kind, k)),
      right: kind === asked,
      why: K(`trap.three.${kind}`),
      whyValues: { expr: shown(threeText(kind, k)), k, x: formatRational(rat(x)), got: formatRational(values[index]) },
    }));
    const { response, traps, answerText } = choiceOf(options, random);
    return make(ctx, 'threeWays', {
      promptKey: K('q.threeWays'),
      promptValues: { x: formatRational(rat(x)), value: formatRational(target) },
      response,
      explanationKey: K(`x.three.${asked}`),
      explanationValues: { k, x: formatRational(rat(x)), value: formatRational(target) },
      traps,
      answerText,
    });
  }
  throw new Error('threeWays: no distinct values');
}

// --- diagnosing a wrong value --------------------------------------------------------------------------------------------------

interface Mistake {
  id: string;
  /** The expression kind it applies to. */
  kind: ThreeKind;
  wrong: (x: number, k: number) => number;
}

const MISTAKES: Mistake[] = [
  { id: 'powerAsTimes', kind: 'power', wrong: (x, k) => x * k },
  { id: 'timesAsPlus', kind: 'times', wrong: (x, k) => x + k },
  { id: 'timesAsDigits', kind: 'times', wrong: (x, k) => Number(`${k}${x}`) },
  { id: 'plusAsTimes', kind: 'plus', wrong: (x, k) => x * k },
  { id: 'powerAsPlus', kind: 'power', wrong: (x, k) => x + k },
  { id: 'timesAsPower', kind: 'times', wrong: (x, k) => x ** k },
];

function errorDiagnose(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const mistake = pickRandom(random, MISTAKES);
    const k = randomInt(random, 2, 4);
    const x = randomInt(random, 2, 9);
    const text = threeText(mistake.kind, k);
    const claimed = mistake.wrong(x, k);
    const truth = valueAt(text, { x });
    if (claimed === Number(formatRational(truth))) continue;
    // No other mistake of this kind may explain the same wrong value.
    if (MISTAKES.some((other) => other !== mistake && other.kind === mistake.kind && other.wrong(x, k) === claimed)) continue;
    const pool = MISTAKES.filter((other) => other !== mistake);
    const chosen = [mistake, ...pickMany(pool, 3, random)];
    const options: Option[] = chosen.map((item) => ({ id: item.id, labelKey: K(`err.${item.id}`), right: item === mistake, why: K('trap.errNot') }));
    const { response, traps, answerText } = choiceOf(options, random);
    return make(ctx, 'errorDiagnose', {
      promptKey: K('q.errorDiagnose'),
      promptValues: { x, expr: shown(text), claimed },
      response,
      explanationKey: K('x.errorDiagnose'),
      explanationValues: { x, expr: shown(text), claimed, answer: formatRational(truth) },
      traps,
      answerText,
    });
  }
  throw new Error('errorDiagnose: no unambiguous mistake');
}

// --- which values are allowed, which quantity changes ------------------------------------------------------------------------

const ALLOWED = ['cars', 'pens'] as const;

function allowedValue(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const story = pickRandom(random, ALLOWED);
  const max = randomInt(random, 6, 12);
  const good = randomInt(random, 1, max - 1);
  const options: Option[] = [
    { id: String(good), right: true },
    { id: `-${randomInt(random, 1, 5)}`, why: K('trap.allowedNegative') },
    { id: `${randomInt(random, 1, max - 1)}.5`, why: K('trap.allowedFraction') },
    { id: String(max + randomInt(random, 1, 5)), why: K('trap.allowedTooBig'), whyValues: { max } },
  ];
  const { response, traps, answerText } = choiceOf(options, random);
  return make(ctx, 'allowedValue', {
    promptKey: K(`q.allowed.${story}`),
    promptValues: { max },
    response,
    explanationKey: K('x.allowed'),
    explanationValues: { max, answer: answerText },
    traps,
    answerText,
  });
}

const VC_STORIES = ['shop', 'walk'] as const;

function varOrConst(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const story = pickRandom(random, VC_STORIES);
  const ask = pickRandom(random, ['constant', 'dependent'] as const);
  const right = ask === 'constant' ? 'fixed' : 'total';
  const options: Option[] = (['fixed', 'count', 'total'] as const).map((kind) => ({
    id: kind,
    labelKey: K(`opt.vc.${story}.${kind}`),
    right: kind === right,
    why: K(`trap.vc.${kind}`),
  }));
  const { response, traps, answerText } = choiceOf(options, random);
  return make(ctx, 'varOrConst', {
    promptKey: K(`q.vc.${story}.${ask}`),
    response,
    explanationKey: K(`x.vc.${ask}`),
    traps,
    answerText,
  });
}

export const variableUnit = defineAlgUnit({
  id: 'algVariable',
  prefix: PREFIX,
  unit: 'algVariable',
  families: VARIABLE_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: { roleOf, unitOf, machineOut, machineRule, machineReverse, repeatedVar, differentVars, threeWays, errorDiagnose, allowedValue, varOrConst },
});

export const buildVariableQuestion = variableUnit.build;
export const generateVariableQuestions = variableUnit.generate;
export const variableActivity = variableUnit.activity;
