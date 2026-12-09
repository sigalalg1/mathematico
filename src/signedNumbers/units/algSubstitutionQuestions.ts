/**
 * G7A-06 A4 — substitution. Every occurrence of the variable is replaced; a
 * negative value is wrapped in brackets; the result is evaluated by the order
 * of operations on exact rationals. An undefined value (division by zero) is
 * a result, not an error. Finding an input by trying values in a stated
 * finite range is not solving an equation: the task says which values to try.
 */
import { eq, formatRational, rat, type Rational } from '../rational';
import { display, fr } from '../exprTree';
import { pickRandom, randomInt, type Random } from '../generatorKit';
import { algSegments, algText, type Seg } from '../algebra/algPrint';
import type { PuzzleCell, PuzzleItem, SignedDifficulty, SignedQuestion, Trap } from '../question';
import { dedupeTraps, numeric, traceLines, type Ctx } from './mulDivKit';
import { K, T, choiceOf, defineAlgUnit, makeFor, rationalEnv, shown, substitute, valueAt, type Option } from './algKit';
import { COMPOUND_BUILDERS, COMPOUND_SKILLS } from './algCompoundQuestions';

const PREFIX = 'algebraUnit.substitution';
const make = makeFor('algSubstitution');

export const SUBSTITUTION_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['subOne', 'subNegative', 'highlightOcc', 'valueTable'],
  intermediate: ['subTwoVars', 'subPower', 'subFraction', 'compareOutputs', 'validInput', 'boundedTrial', 'contextSub', 'valueTable', 'compoundSub', 'knownValue'],
  advanced: ['subStepSolve', 'undefinedSub', 'errorFind', 'outputsEqual', 'constraintInput', 'subPower', 'compareOutputs', 'compoundSub', 'knownValue', 'compoundStory'],
};
/** Direct-answer families for the optional fluency challenge. */
export const FLUENCY_FAMILIES: string[] = ['subOne', 'subNegative', 'subTwoVars', 'subPower'];

export const SUBSTITUTION_SKILLS: Record<string, string> = {
  subOne: 'Substitute a whole number into a linear expression',
  subNegative: 'Substitute a negative number (in brackets) into a linear expression',
  highlightOcc: 'Which line shows every occurrence replaced, with brackets round the negative value',
  valueTable: 'Complete a table of inputs and outputs',
  subTwoVars: 'Two variables, integers including negatives and zero',
  subPower: 'Expressions with powers: 2x² − 3x at x = −2 is 14',
  subFraction: 'Fractions and decimals as values',
  compareOutputs: 'Which input gives the greater output',
  validInput: 'Which input makes the denominator zero (the expression is undefined there)',
  boundedTrial: 'Which whole numbers in a stated range give a stated output (no solving)',
  contextSub: 'Substitute into a story expression, with units',
  subStepSolve: 'Substitute and evaluate with the step-by-step solver',
  undefinedSub: 'Substitute into a fraction: a value, or undefined',
  errorFind: 'What went wrong in a student’s substitution line',
  outputsEqual: 'For which inputs in a range do two expressions give the same output',
  constraintInput: 'The largest whole input that keeps a story price within a budget',
  ...COMPOUND_SKILLS,
};

// --- expression templates ---------------------------------------------------------------------------------------------------------

interface P {
  a: number;
  b: number;
  p: number;
  q: number;
}

interface Template {
  id: string;
  vars: string[];
  text: (p: P) => string;
  /** The classic wrong reading, as an expression to evaluate at the same inputs. */
  trap?: { text: (p: P) => string; key: string };
  /** The x occurs at least twice (a substitution line can miss one). */
  repeated?: boolean;
}

const TEMPLATES: Record<string, Template> = {
  lin1: { id: 'lin1', vars: ['x'], text: ({ a, b }) => `${a}x+${b}`, trap: { text: ({ a, b }) => `${a}+x+${b}`, key: 'timesAsPlus' } },
  lin2: { id: 'lin2', vars: ['x'], text: ({ a, b }) => `${a}x−${b}`, trap: { text: ({ a, b }) => `${a}+x−${b}`, key: 'timesAsPlus' } },
  lin3: { id: 'lin3', vars: ['x'], text: ({ a, b }) => `${b}−${a}x`, trap: { text: ({ a, b }) => `(${b}−${a})x`, key: 'order' } },
  lin4: { id: 'lin4', vars: ['x'], text: ({ a, b }) => `${a}(x+${b})`, trap: { text: ({ a, b }) => `${a}x+${b}`, key: 'brackets' } },
  lin5: { id: 'lin5', vars: ['x'], text: ({ a, b }) => `${a}(x−${b})`, trap: { text: ({ a, b }) => `${a}x−${b}`, key: 'brackets' } },
  quad1: { id: 'quad1', vars: ['x'], text: ({ b }) => `x^2+${b}`, trap: { text: ({ b }) => `2x+${b}`, key: 'powerAsTimes' } },
  quad2: { id: 'quad2', vars: ['x'], text: ({ a }) => `${a}x^2`, trap: { text: ({ a }) => `(${a}x)^2`, key: 'powerBeforeTimes' } },
  quad3: { id: 'quad3', vars: ['x'], text: ({ a, b }) => `${a}x^2−${b}x`, repeated: true, trap: { text: ({ a, b }) => `${a}x×2−${b}x`, key: 'powerAsTimes' } },
  quad4: { id: 'quad4', vars: ['x'], text: ({ b }) => `x^2+${b}x`, repeated: true, trap: { text: ({ b }) => `2x+${b}x`, key: 'powerAsTimes' } },
  rep1: { id: 'rep1', vars: ['x'], text: ({ a }) => `${a}x−x^2`, repeated: true, trap: { text: ({ a }) => `${a}x−2x`, key: 'powerAsTimes' } },
  two1: { id: 'two1', vars: ['a', 'b'], text: ({ p, q }) => `${p}a−${q}b`, trap: { text: ({ p, q }) => `${p}b−${q}a`, key: 'swapped' } },
  two2: { id: 'two2', vars: ['a', 'b'], text: () => `ab+a`, repeated: true, trap: { text: () => `a+b+a`, key: 'timesAsPlus' } },
  two3: { id: 'two3', vars: ['a', 'b'], text: () => `a^2+b`, trap: { text: () => `2a+b`, key: 'powerAsTimes' } },
  two4: { id: 'two4', vars: ['a', 'b'], text: ({ p, q }) => `${p}a+${q}b`, trap: { text: ({ p, q }) => `${p}b+${q}a`, key: 'swapped' } },
  two5: { id: 'two5', vars: ['a', 'b'], text: ({ p }) => `a(b−${p})`, trap: { text: ({ p }) => `ab−${p}`, key: 'brackets' } },
};

const LINEAR = ['lin1', 'lin2', 'lin3', 'lin4', 'lin5'];
const POWERS = ['quad1', 'quad2', 'quad3', 'quad4', 'rep1'];
const TWO = ['two1', 'two2', 'two3', 'two4', 'two5'];

function params(random: Random): P {
  const a = randomInt(random, 2, 6);
  let b = randomInt(random, 1, 9);
  if (b === a) b = b === 9 ? 1 : b + 1;
  return { a, b, p: randomInt(random, 2, 5), q: randomInt(random, 2, 5) };
}

const nodeOf = (template: Template, p: P) => T(template.text(p), template.vars);
const envText = (env: Record<string, Rational>): string =>
  Object.entries(env)
    .map(([name, value]) => `${name} = ${formatRational(value)}`)
    .join(', ')
    .replace(/-/g, '−');

/** The line `2 × (−2)^2 − 3 × (−2)` and every following step of the calculation. */
function workedSteps(template: Template, p: P, env: Record<string, Rational>): string[] {
  const tree = nodeOf(template, p);
  const lines = [algText(tree, { env }), ...traceLines(substitute(tree, env)).slice(1)];
  return lines.filter((line, index) => index === 0 || line !== lines[index - 1]);
}

interface Numeric {
  template: Template;
  p: P;
  env: Record<string, Rational>;
}

function numericQuestion(ctx: Ctx, family: string, input: Numeric, extraTraps: Trap[] = []): SignedQuestion {
  const { template, p, env } = input;
  const answer = valueAt(nodeOf(template, p), env);
  const traps: Trap[] = [...extraTraps];
  if (template.trap) {
    const wrong = valueAt(T(template.trap.text(p), template.vars), env);
    traps.push({ answer: formatRational(wrong), messageKey: K(`trap.sub.${template.trap.key}`) });
  }
  return make(ctx, family, {
    promptKey: K('q.sub'),
    promptValues: { vals: envText(env) },
    expression: shown(template.text(p), template.vars),
    response: numeric(answer, 'auto'),
    explanationKey: K('x.sub'),
    explanationValues: { vals: envText(env), answer: formatRational(answer) },
    steps: workedSteps(template, p, env),
    traps: dedupeTraps(traps, [formatRational(answer)]),
    answerText: formatRational(answer),
  });
}

const negative = (random: Random, max: number): number => -randomInt(random, 1, max);

function subOne(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const template = TEMPLATES[pickRandom(random, difficulty === 'basic' ? LINEAR.slice(0, 3) : LINEAR)];
  const p = params(random);
  const x = randomInt(random, 0, difficulty === 'basic' ? 9 : 12);
  return numericQuestion(ctx, 'subOne', { template, p, env: rationalEnv({ x }) });
}

function subNegative(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const template = TEMPLATES[pickRandom(random, difficulty === 'basic' ? LINEAR.slice(0, 3) : LINEAR)];
  const p = params(random);
  const x = negative(random, difficulty === 'basic' ? 6 : 9);
  const droppedSign = valueAt(nodeOf(template, p), { x: Math.abs(x) });
  return numericQuestion(ctx, 'subNegative', { template, p, env: rationalEnv({ x }) }, [{ answer: formatRational(droppedSign), messageKey: K('trap.sub.droppedSign') }]);
}

function subTwoVars(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const template = TEMPLATES[pickRandom(random, TWO)];
  const p = params(random);
  return numericQuestion(ctx, 'subTwoVars', { template, p, env: rationalEnv({ a: randomInt(random, -4, 6), b: randomInt(random, -4, 6) }) });
}

function subPower(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const template = TEMPLATES[pickRandom(random, POWERS)];
  const p = params(random);
  const x = difficulty === 'advanced' ? randomInt(random, -5, -2) : pickRandom(random, [-4, -3, -2, -2, -1, 2, 3, 4]);
  const extra: Trap[] = [];
  if (x < 0) {
    // (−2)² read as −2²: the minus is left outside the power.
    const text = template.text(p).replace(/x\^2/g, '(−(x^2))');
    const wrong = valueAt(T(text, ['x']), { x });
    extra.push({ answer: formatRational(wrong), messageKey: K('trap.sub.negSquare') });
  }
  return numericQuestion(ctx, 'subPower', { template, p, env: rationalEnv({ x }) }, extra);
}

function subFraction(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const template = TEMPLATES[pickRandom(random, ['lin1', 'lin2', 'lin3', 'quad1', 'quad4'])];
  const p = params(random);
  const sign = random() < 0.5 ? -1 : 1;
  const x = pickRandom(random, [rat(sign, 2), rat(sign, 3), rat(2 * sign, 3), rat(sign, 4), rat(sign * 3, 2), rat(sign * 5, 10), rat(sign * 2, 10)]);
  return numericQuestion(ctx, 'subFraction', { template, p, env: { x } });
}

// --- tables, lines, choices -------------------------------------------------------------------------------------------------

function valueTable(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const template = TEMPLATES[pickRandom(random, difficulty === 'basic' ? ['lin1', 'lin2', 'lin3'] : ['lin1', 'lin3', 'quad1', 'quad3'])];
  const p = params(random);
  const inputs = difficulty === 'basic' ? [0, 1, 2, 3] : [-2, -1, 0, 1, 2];
  const cells: PuzzleCell[] = inputs.map((_x, index) => ({ id: `o${index}` }));
  const rows: PuzzleItem[][] = inputs.map((x, index) => [{ text: display(`x = ${x}`) }, { text: '→' }, { cell: `o${index}` }]);
  const values = inputs.map((x) => valueAt(nodeOf(template, p), { x }));
  const equations = cells.map((cell, index) => ({ terms: [{ id: cell.id, coef: 1 }], equals: values[index] }));
  return make(ctx, 'valueTable', {
    promptKey: K('q.valueTable'),
    expression: shown(template.text(p), template.vars),
    response: { type: 'cells', cells, rows, equations, align: 'center', style: 'auto' },
    explanationKey: K('x.valueTable'),
    explanationValues: { answer: values.map((value) => formatRational(value)).join(', ') },
    steps: workedSteps(template, p, rationalEnv({ x: inputs[inputs.length - 1] })),
    traps: [],
    answerText: values.map((value) => formatRational(value)).join(', '),
  });
}

type LineKind = 'correct' | 'noBrackets' | 'oneOccurrence' | 'dropSign';

/** The substitution line with one specific mistake: built from the same segments as the correct line. */
function lineWith(segs: Seg[], kind: LineKind, value: Rational): string {
  let seen = 0;
  return segs
    .map((seg) => {
      if (!seg.hl) return seg.text;
      seen += 1;
      const plain = formatRational(value).replace(/-/g, '−');
      if (kind === 'noBrackets') return plain;
      if (kind === 'dropSign') return formatRational(rat(Math.abs(value.n), value.d));
      if (kind === 'oneOccurrence') return seen === 1 ? seg.text : 'x';
      return seg.text;
    })
    .join('');
}

function repeatedTemplate(random: Random, pool: string[]): Template {
  return TEMPLATES[pickRandom(random, pool.filter((id) => TEMPLATES[id].repeated && TEMPLATES[id].vars.length === 1))];
}

function highlightOcc(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const template = repeatedTemplate(random, ['quad3', 'quad4', 'rep1']);
  const p = params(random);
  const value = rat(-randomInt(random, 2, 5));
  const segs = algSegments(nodeOf(template, p), { env: { x: value } });
  const kinds: LineKind[] = ['correct', 'noBrackets', 'oneOccurrence', 'dropSign'];
  const options: Option[] = kinds.map((kind) => ({ id: lineWith(segs, kind, value), right: kind === 'correct', why: K(`trap.line.${kind}`) }));
  const { response, traps, answerText } = choiceOf(options, random);
  return make(ctx, 'highlightOcc', {
    promptKey: K('q.highlightOcc'),
    promptValues: { vals: envText({ x: value }) },
    expression: shown(template.text(p), template.vars),
    response,
    explanationKey: K('x.highlightOcc'),
    explanationValues: { answer: answerText },
    traps,
    answerText,
  });
}

function errorFind(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const template = repeatedTemplate(random, ['quad3', 'quad4', 'rep1']);
  const p = params(random);
  const value = rat(-randomInt(random, 2, 5));
  const segs = algSegments(nodeOf(template, p), { env: { x: value } });
  const kind = pickRandom(random, ['noBrackets', 'oneOccurrence', 'dropSign', 'correct'] as LineKind[]);
  const options: Option[] = (['noBrackets', 'oneOccurrence', 'dropSign', 'correct'] as LineKind[]).map((id) => ({ id, labelKey: K(`err.line.${id}`), right: id === kind, why: K('trap.errNot') }));
  const { response, traps, answerText } = choiceOf(options, random);
  return make(ctx, 'errorFind', {
    promptKey: K('q.errorFind'),
    promptValues: { vals: envText({ x: value }) },
    expression: `${shown(template.text(p), template.vars)}\n${lineWith(segs, kind, value)}`,
    response,
    explanationKey: K(`x.errorFind.${kind}`),
    explanationValues: { answer: lineWith(segs, 'correct', value) },
    traps,
    answerText,
  });
}

function compareOutputs(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const template = TEMPLATES[pickRandom(random, difficulty === 'advanced' ? ['quad1', 'quad2', 'quad3', 'lin3'] : ['lin1', 'lin3', 'quad1', 'quad2'])];
    const p = params(random);
    const x1 = randomInt(random, -5, 5);
    const x2 = difficulty === 'advanced' && random() < 0.4 ? -x1 : randomInt(random, -5, 5);
    if (x1 === x2) continue;
    const v1 = valueAt(nodeOf(template, p), { x: x1 });
    const v2 = valueAt(nodeOf(template, p), { x: x2 });
    const answer = eq(v1, v2) ? 'same' : v1.n * v2.d > v2.n * v1.d ? 'first' : 'second';
    const options: Option[] = [
      { id: 'first', labelKey: K('opt.compare.input'), labelValues: { x: formatRational(rat(x1)) }, right: answer === 'first', why: K('trap.compare.wrong'), whyValues: { x1: formatRational(rat(x1)), v1: formatRational(v1), x2: formatRational(rat(x2)), v2: formatRational(v2) } },
      { id: 'second', labelKey: K('opt.compare.input'), labelValues: { x: formatRational(rat(x2)) }, right: answer === 'second', why: K('trap.compare.wrong'), whyValues: { x1: formatRational(rat(x1)), v1: formatRational(v1), x2: formatRational(rat(x2)), v2: formatRational(v2) } },
      { id: 'same', labelKey: K('opt.compare.same'), right: answer === 'same', why: K('trap.compare.wrong'), whyValues: { x1: formatRational(rat(x1)), v1: formatRational(v1), x2: formatRational(rat(x2)), v2: formatRational(v2) } },
    ];
    const { response, traps, answerText } = choiceOf(options, random);
    return make(ctx, 'compareOutputs', {
      promptKey: K('q.compareOutputs'),
      promptValues: { x1: formatRational(rat(x1)), x2: formatRational(rat(x2)) },
      expression: shown(template.text(p), template.vars),
      response,
      explanationKey: K('x.compareOutputs'),
      explanationValues: { x1: formatRational(rat(x1)), v1: formatRational(v1), x2: formatRational(rat(x2)), v2: formatRational(v2) },
      traps,
      answerText,
    });
  }
  throw new Error('compareOutputs: no pair');
}

function validInput(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const top = randomInt(random, 2, 9);
  const q = randomInt(random, 1, 6);
  const sign = random() < 0.5 ? 1 : -1;
  const denText = sign === 1 ? `x−${q}` : `x+${q}`;
  const bad = sign === 1 ? q : -q;
  const values = new Set<number>([bad]);
  while (values.size < 4) values.add(randomInt(random, -7, 9));
  const options: Option[] = [...values].map((value) => ({
    id: String(value),
    right: value === bad,
    why: K('trap.valid.defined'),
    whyValues: { x: formatRational(rat(value)), den: formatRational(valueAt(denText, { x: value })) },
  }));
  const { response, traps, answerText } = choiceOf(options, random);
  return make(ctx, 'validInput', {
    promptKey: K('q.validInput'),
    tree: fr(T(String(top)), T(denText)),
    response,
    explanationKey: K('x.validInput'),
    explanationValues: { x: bad, den: denText.replace('-', '−') },
    traps,
    answerText,
  });
}

// --- bounded trial, stories, budget ---------------------------------------------------------------------------------------------

function boundedTrial(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const template = TEMPLATES[pickRandom(random, ['lin1', 'lin2', 'lin4', 'quad1'])];
  const p = params(random);
  const symmetric = template.id === 'quad1';
  const lo = symmetric ? -4 : 0;
  const hi = symmetric ? 4 : 6;
  const choose = randomInt(random, lo, hi);
  const reachable = random() < 0.75;
  const base = valueAt(nodeOf(template, p), { x: choose });
  const target = reachable ? base : rat(base.n + 1, base.d);
  const solutions: Rational[] = [];
  for (let x = lo; x <= hi; x += 1) if (eq(valueAt(nodeOf(template, p), { x }), target)) solutions.push(rat(x));
  return make(ctx, 'boundedTrial', {
    promptKey: K('q.boundedTrial'),
    promptValues: { lo, hi, target: formatRational(target) },
    expression: shown(template.text(p), template.vars),
    response: { type: 'set', solutions, style: 'auto' },
    explanationKey: K(solutions.length === 0 ? 'x.boundedTrial.none' : 'x.boundedTrial.some'),
    explanationValues: { answer: solutions.map((value) => formatRational(value)).join(', '), target: formatRational(target) },
    traps: [],
    answerText: solutions.length === 0 ? 'none' : solutions.map((value) => formatRational(value)).join(', '),
  });
}

function contextSub(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const story = pickRandom(random, ['taxi', 'rect'] as const);
  const a = randomInt(random, 2, 6);
  const b = randomInt(random, 5, 15);
  const k = randomInt(random, 3, 12);
  const text = story === 'taxi' ? `${a}k+${b}` : `2x+2(x+${a})`;
  const env: Record<string, number> = story === 'taxi' ? { k } : { x: k };
  const vars = story === 'taxi' ? ['k'] : ['x'];
  const answer = valueAt(text, env, vars);
  const wrong = story === 'taxi' ? valueAt(`${a}(k+${b})`, env, vars) : valueAt(`x(x+${a})`, env, vars);
  return make(ctx, 'contextSub', {
    promptKey: K(`q.ctxSub.${story}`),
    promptValues: { a, b, k },
    expression: shown(text, vars),
    response: numeric(answer, 'auto'),
    explanationKey: K(`x.ctxSub.${story}`),
    explanationValues: { a, b, k, answer: formatRational(answer) },
    traps: dedupeTraps([{ answer: formatRational(wrong), messageKey: K(`trap.ctxSub.${story}`) }], [formatRational(answer)]),
    answerText: formatRational(answer),
  });
}

function constraintInput(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const c = randomInt(random, 5, 20);
  const r = randomInt(random, 3, 9);
  const max = randomInt(random, 8, 15);
  const nBest = randomInt(random, 2, max - 1);
  const budget = c + r * nBest + randomInt(random, 0, r - 1);
  let best = -1;
  for (let n = 0; n <= max; n += 1) if (c + r * n <= budget) best = n;
  return make(ctx, 'constraintInput', {
    promptKey: K('q.constraintInput'),
    promptValues: { c, r, max, budget },
    expression: shown(`${r}n+${c}`, ['n']),
    response: numeric(rat(best), 'auto'),
    explanationKey: K('x.constraintInput'),
    explanationValues: { n: best, price: c + r * best, next: c + r * (best + 1), budget },
    traps: dedupeTraps([{ answer: String(best + 1), messageKey: K('trap.constraint.over'), values: { price: c + r * (best + 1), budget } }], [String(best)]),
    answerText: String(best),
  });
}

function outputsEqual(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const pairs: [string, string][] = [
    ['x^2', '2x'],
    ['x^2', 'x+2'],
    ['x^2+x', '2'],
    ['x^2', '4'],
    ['x+3', '3x'],
    ['2x+1', 'x+4'],
    ['x^2−x', '6'],
    ['x^2+2x', '3'],
  ];
  const [a, b] = pickRandom(random, pairs);
  const solutions: Rational[] = [];
  for (let x = -4; x <= 4; x += 1) if (eq(valueAt(a, { x }, ['x']), valueAt(b, { x }, ['x']))) solutions.push(rat(x));
  return make(ctx, 'outputsEqual', {
    promptKey: K('q.outputsEqual'),
    promptValues: { a: shown(a), b: shown(b) },
    expression: `${shown(a)}   ${shown(b)}`,
    response: { type: 'set', solutions, style: 'auto' },
    explanationKey: K(solutions.length === 0 ? 'x.outputsEqual.none' : 'x.outputsEqual.some'),
    explanationValues: { answer: solutions.map((value) => formatRational(value)).join(', ') },
    traps: [],
    answerText: solutions.length === 0 ? 'none' : solutions.map((value) => formatRational(value)).join(', '),
  });
}

// --- the step solver ------------------------------------------------------------------------------------------------------------------

function subStepSolve(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const template = TEMPLATES[pickRandom(random, [...POWERS, 'lin3', 'lin5', 'two1', 'two3'])];
  const p = params(random);
  const env = template.vars.length === 2 ? rationalEnv({ a: randomInt(random, -4, 4), b: randomInt(random, -4, 4) }) : rationalEnv({ x: randomInt(random, -5, 4) });
  const tree = substitute(nodeOf(template, p), env);
  const answer = valueAt(nodeOf(template, p), env);
  return make(ctx, 'subStepSolve', {
    promptKey: K('q.subStepSolve'),
    promptValues: { vals: envText(env), expr: shown(template.text(p), template.vars) },
    response: { type: 'solve', tree, guided: true, style: 'auto' },
    explanationKey: K('x.sub'),
    explanationValues: { vals: envText(env), answer: formatRational(answer) },
    steps: workedSteps(template, p, env),
    traps: [],
    answerText: formatRational(answer),
  });
}

function undefinedSub(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const top = randomInt(random, 1, 3);
  const q = randomInt(random, 1, 5);
  const topText = random() < 0.5 ? `x+${top}` : `${top}x`;
  const denText = `x−${q}`;
  const undefinedCase = random() < 0.5;
  const x = undefinedCase ? q : q + randomInt(random, 1, 4) * (random() < 0.5 ? 1 : -1);
  const env = rationalEnv({ x });
  const fraction = fr(T(topText), T(denText));
  const value = undefinedCase ? null : valueAt(`(${topText})÷(${denText})`, { x }, ['x']);
  return make(ctx, 'undefinedSub', {
    promptKey: K('q.undefinedSub'),
    promptValues: { vals: envText(env) },
    response: { type: 'solve', tree: substitute(fraction, env), guided: false, style: 'auto' },
    explanationKey: K(undefinedCase ? 'x.undefinedSub.undefined' : 'x.undefinedSub.value'),
    explanationValues: { x, answer: value ? formatRational(value) : '', den: denText.replace('-', '−') },
    traps: [],
    answerText: value ? formatRational(value) : 'undefined',
  });
}

export const substitutionUnit = defineAlgUnit({
  id: 'algSubstitute',
  prefix: PREFIX,
  unit: 'algSubstitution',
  families: SUBSTITUTION_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: { subOne, subNegative, subTwoVars, subPower, subFraction, valueTable, highlightOcc, errorFind, compareOutputs, validInput, boundedTrial, contextSub, constraintInput, outputsEqual, subStepSolve, undefinedSub, ...COMPOUND_BUILDERS },
});

export const buildSubstitutionQuestion = substitutionUnit.build;
export const generateSubstitutionQuestions = substitutionUnit.generate;
export const substitutionActivity = substitutionUnit.activity;
