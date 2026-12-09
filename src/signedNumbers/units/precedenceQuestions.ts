/**
 * Order of operations with signed numbers (Grade 7 chapter 13 of the textbook).
 *
 * Every expression here is a typed tree (see ../exprTree.ts): brackets
 * innermost first, multiplication and division left to right, then addition
 * and subtraction left to right; a fraction bar groups its numerator and
 * denominator; a minus in front of a bracket is an operation, a minus glued to
 * a number is part of the number, a minus between two terms is a subtraction.
 * Division by zero makes the whole expression undefined — never silently 0.
 *
 * The step-by-step families run on the shared solver (../exprSolver.ts): which
 * operation may come next is decided by the tree, so independent brackets can
 * be done in either order while `24 ÷ 3 × 2` can never start with the `×`.
 */
import { abs, cmp, eq, formatRational, neg, rat, type NumberStyle, type Rational } from '../rational';
import {
  UNDEFINED,
  applyOp,
  bin,
  chain,
  contains,
  display,
  evaluate,
  getAt,
  grp,
  isUndefined,
  neg1,
  normalize,
  num,
  operationPaths,
  parseExpr,
  pathKey,
  toText,
  vr,
  type Node,
  type Op,
  type Path,
} from '../exprTree';
import { applyStep, readyPaths, resultOf, startSolver, trace, whyNotReady } from '../exprSolver';
import { naiveValue, type ChoiceOption, type SignedDifficulty, type SignedQuestion, type Trap } from '../question';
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
import { STORY_FAMILIES, storyBuilders, storyFamilyInfo } from './debtStoryQuestions';
import {
  SCENARIOS,
  SIGN_OPTIONS,
  UNDEFINED_OPTION,
  dedupeTraps,
  dsp,
  factory,
  numeric,
  shuffled,
  signTraps,
  signWord,
  t,
  traceLines,
  type Ctx,
} from './mulDivKit';
import {
  ALL_OPS,
  enumerateExpressions,
  fractionBarTree,
  groupDepth,
  hasGroup,
  parenthesizations,
  randomTree,
  squareNested,
  type GenConfig,
} from './precedenceKit';

const PREFIX = 'signedFoundation.precedence';
const key = (name: string): string => `${PREFIX}.${name}`;
const make = factory('precedence');

export const PRECEDENCE_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['nextOp', 'equalPrecedence', 'nextStepValue', 'finalValue', 'minusBeforeParens', 'stepSolve', ...STORY_FAMILIES.precedence.basic],
  intermediate: [
    ...STORY_FAMILIES.precedence.intermediate,
    'nextOp',
    'independentGroups',
    'equalPrecedence',
    'finalValue',
    'fractionBar',
    'nestedGroups',
    'missingOperand',
    'missingOperator',
    'insertParens',
    'matchEquivalent',
    'signPredict',
    'stepSolve',
    'contextExpression',
    'contextEval',
    'compareExpr',
    'zeroVsUndefined',
    'minusBeforeParens',
  ],
  advanced: [
    'finalValue',
    'fractionBar',
    'nestedGroups',
    'undefinedIntermediate',
    'zeroVsUndefined',
    'errorFirstStep',
    'errorFix',
    'construct',
    'insertParens',
    'matchEquivalent',
    'stepSolve',
    'contextEval',
    'signPredict',
    ...STORY_FAMILIES.precedence.advanced,
  ],
};

/** Direct-answer families for the optional fluency challenge. */
export const FLUENCY_FAMILIES: string[] = ['finalValue', 'nextStepValue'];

export interface FamilyInfo {
  family: string;
  skill: string;
  response: string;
}

export const FAMILIES: FamilyInfo[] = [
  { family: 'nextOp', skill: 'Select the operation that may be done next', response: 'pickOp' },
  { family: 'equalPrecedence', skill: 'Equal-precedence traps (24 ÷ 3 × 2, 8 − 5 + 2): left to right', response: 'pickOp' },
  { family: 'nextStepValue', skill: 'Do the next step: the exact result of the operation that comes first', response: 'numeric' },
  { family: 'finalValue', skill: 'Evaluate a whole expression (2-5 operations, brackets, decimals, fractions)', response: 'numeric' },
  { family: 'minusBeforeParens', skill: 'A minus before a bracket, negative operands and double signs', response: 'numeric' },
  { family: 'stepSolve', skill: 'Interactive solver: pick the legal operation, enter its result, history, undo, hints, final-answer mode', response: 'solve' },
  { family: 'independentGroups', skill: 'Several independent brackets: either may be done first', response: 'pickOp' },
  { family: 'fractionBar', skill: 'A fraction bar groups numerator and denominator', response: 'solve' },
  { family: 'nestedGroups', skill: 'Nested round and square brackets', response: 'numeric' },
  { family: 'missingOperand', skill: 'Missing operand (checked by enumeration)', response: 'numeric' },
  { family: 'missingOperator', skill: 'Missing operator (every valid operator accepted)', response: 'choice' },
  { family: 'insertParens', skill: 'Insert brackets to reach a target (every valid placement accepted)', response: 'choice' },
  { family: 'matchEquivalent', skill: 'Match an equivalent expression', response: 'choice' },
  { family: 'signPredict', skill: 'Predict the sign without full calculation', response: 'choice' },
  { family: 'contextExpression', skill: 'Choose the expression that matches a story', response: 'choice' },
  { family: 'contextEval', skill: 'Several-operation word problem', response: 'numeric' },
  { family: 'compareExpr', skill: 'Compare two expressions', response: 'choice' },
  { family: 'zeroVsUndefined', skill: 'A zero result versus an undefined expression', response: 'choice' },
  { family: 'undefinedIntermediate', skill: 'Find an undefined intermediate division (0 × (1 ÷ 0) is undefined)', response: 'solve' },
  { family: 'errorFirstStep', skill: 'Identify the first erroneous step', response: 'choice' },
  { family: 'errorFix', skill: 'Correct the erroneous step', response: 'numeric' },
  { family: 'construct', skill: 'Build an expression from given numbers and operations to reach a target (open, bounded enumeration)', response: 'typedExpr' },
  ...storyFamilyInfo('precedence'),
];

// --- configurations ---------------------------------------------------------------------------------------------

const config = (overrides: Partial<GenConfig>): GenConfig => ({
  minOps: 2,
  maxOps: 3,
  style: 'int',
  negatives: 0.25,
  extraGroups: 0,
  limit: 150,
  wholeSteps: true,
  leafMax: 9,
  ...overrides,
});

const CONFIGS: Record<SignedDifficulty, GenConfig> = {
  basic: config({ minOps: 2, maxOps: 3, negatives: 0.15, leafMax: 9 }),
  intermediate: config({ minOps: 3, maxOps: 4, style: 'decimal', wholeSteps: false, negatives: 0.3, extraGroups: 0.2, limit: 200 }),
  advanced: config({ minOps: 4, maxOps: 5, style: 'fraction', wholeSteps: false, negatives: 0.3, extraGroups: 0.25, limit: 300 }),
};

const intConfig = (difficulty: SignedDifficulty, overrides: Partial<GenConfig> = {}): GenConfig =>
  config({ ...CONFIGS[difficulty], style: 'int', wholeSteps: true, ...overrides });

const valueOf = (tree: Node): Rational => {
  const value = evaluate(tree);
  if (isUndefined(value)) throw new Error('unexpected undefined');
  return value;
};

const styleOfTree = (tree: Node): NumberStyle => {
  if (contains(tree, 'frac')) return 'fraction';
  const leaves: Node[] = [];
  const visit = (node: Node): void => {
    if (node.kind === 'num') leaves.push(node);
    else if (node.kind === 'bin') {
      visit(node.left);
      visit(node.right);
    } else if (node.kind === 'group' || node.kind === 'neg') visit(node.arg);
  };
  visit(tree);
  if (leaves.some((leaf) => leaf.kind === 'num' && leaf.style === 'fraction')) return 'fraction';
  if (leaves.some((leaf) => leaf.kind === 'num' && leaf.style === 'decimal')) {
    const result = valueOf(tree);
    return result.d === 1 || [2, 5, 10, 20, 25, 50, 100, 4, 8].includes(result.d) ? 'decimal' : 'fraction';
  }
  return 'auto';
};

/** The tree on screen: always set for interactive questions, and for fraction bars. */
const withTree = (tree: Node) => ({ tree, expression: toText(tree) });

// --- pick the next operation --------------------------------------------------------------------------------------------

function opText(tree: Node, path: Path): string {
  const node = getAt(tree, path);
  return node ? toText(node) : '';
}

function pickOpBody(tree: Node, ctx: Ctx, promptKey: string, family: string): SignedQuestion {
  const ready = readyPaths(tree);
  const all = operationPaths(tree);
  const wrong = all.filter((path) => !ready.some((r) => pathKey(r) === pathKey(path)));
  const traps: Trap[] = wrong.map((path) => ({ answer: pathKey(path), messageKey: `${PREFIX}.misconception.pick.${whyNotReady(tree, path)}` }));
  return make(ctx, family, {
    promptKey,
    ...withTree(tree),
    response: { type: 'pickOp', tree },
    explanationKey: key(ready.length > 1 ? 'explain.pickMany' : 'explain.pickOne'),
    explanationValues: { op: display(ready.map((path) => opText(tree, path)).join('  /  ')) },
    steps: traceLines(tree).slice(0, 3),
    traps,
    answerText: display(ready.map((path) => opText(tree, path)).join(' / ')),
  });
}

function nextOp(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const cfg = difficulty === 'basic' ? intConfig('basic', { minOps: 2, maxOps: 3 }) : intConfig('intermediate', { minOps: 3, maxOps: 4, extraGroups: 0.15 });
  const tree = randomTree(random, cfg, { accept: (candidate) => operationPaths(candidate).length >= 2 });
  return pickOpBody(tree, ctx, key('prompt.nextOp'), 'nextOp');
}

function equalPrecedence(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const length = difficulty === 'basic' ? 2 : 3;
  const mulType = random() < 0.5;
  const pool: Op[] = mulType ? ['×', '÷'] : ['+', '-'];
  const divisorsOf = (value: number): number[] => [2, 3, 4, 5, 6, 8, 9, 12].filter((d) => value % d === 0);
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const magnitude = randomInt(random, 2, 12) * randomInt(random, 2, 8);
    const first = rat(magnitude * (random() < 0.15 ? -1 : 1));
    let running = Number(first.n);
    const steps: Array<[Op, Node]> = [];
    for (let i = 0; i < length; i += 1) {
      let op = pickRandom(random, pool);
      if (op === '÷' && divisorsOf(Math.abs(running)).length === 0) op = '×';
      const operand = op === '÷' ? pickRandom(random, divisorsOf(Math.abs(running))) : randomInt(random, 2, 9);
      const signed = operand * (difficulty === 'basic' || random() < 0.7 ? 1 : -1);
      steps.push([op, num(signed)]);
      running = op === '÷' ? running / signed : op === '×' ? running * signed : op === '+' ? running + signed : running - signed;
    }
    const tree = chain(num(first), steps);
    if (!wellBehavedInt(tree)) continue;
    return pickOpBody(tree, ctx, key('prompt.equalPrecedence'), 'equalPrecedence');
  }
  throw new Error('could not build an equal-precedence expression');
}

function wellBehavedInt(tree: Node): boolean {
  try {
    const result = trace(tree);
    return result.outcome === 'value' && result.steps.every((step) => !isUndefined(step.value) && step.value.d === 1 && cmp(abs(step.value), rat(200)) <= 0);
  } catch {
    return false;
  }
}

function independentGroups(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const cfg = intConfig('basic', { minOps: 1, maxOps: 1, negatives: 0.2 });
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const left = randomTree(random, cfg, { accept: (candidate) => candidate.kind === 'bin' });
    const right = randomTree(random, cfg, { accept: (candidate) => candidate.kind === 'bin' });
    const rootOp = pickRandom(random, ['×', '+', '-', '÷'] as Op[]);
    const tree = bin(rootOp, grp(left), grp(right));
    if (!wellBehavedInt(tree)) continue;
    return pickOpBody(normalize(tree), ctx, key('prompt.independentGroups'), 'independentGroups');
  }
  throw new Error('could not build independent groups');
}

// --- numeric families --------------------------------------------------------------------------------------------------------

function naiveFirst(tree: Node): Node | null {
  // The operation a student would do first if they ignored precedence: the leftmost operator of the top-level chain.
  const operands: Node[] = [];
  const ops: Op[] = [];
  const walk = (node: Node): void => {
    if (node.kind === 'bin') {
      walk(node.left);
      ops.push(node.op);
      walk(node.right);
    } else operands.push(node);
  };
  walk(tree);
  if (operands.length < 2 || operands[0].kind !== 'num' || operands[1].kind !== 'num') return null;
  return bin(ops[0], operands[0], operands[1]);
}

function nextStepValue(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const cfg = difficulty === 'basic' ? intConfig('basic') : intConfig(difficulty === 'intermediate' ? 'intermediate' : 'advanced', { minOps: 3, maxOps: 4 });
  const tree = randomTree(random, cfg, { accept: (candidate) => readyPaths(candidate).length === 1 && operationPaths(candidate).length >= 2 });
  const [path] = readyPaths(tree);
  const value = resultOf(tree, path);
  if (isUndefined(value)) throw new Error('undefined step');
  const trapNode = naiveFirst(tree);
  const trapValue = trapNode ? evaluate(trapNode) : UNDEFINED;
  const style = styleOfTree(tree) === 'auto' ? 'auto' : value.d === 1 ? 'auto' : 'fraction';
  return make(ctx, 'nextStepValue', {
    promptKey: key('prompt.nextStepValue'),
    ...withTree(tree),
    response: numeric(value, style),
    explanationKey: key('explain.nextStepValue'),
    explanationValues: { op: display(opText(tree, path)), answer: dsp(value, style) },
    traps: dedupeTraps(
      [
        ...(!isUndefined(trapValue) ? [{ answer: t(trapValue, style), messageKey: key('trap.firstWritten') }] : []),
        { answer: t(neg(value), style), messageKey: key('trap.signSlip') },
      ],
      [t(value, style)],
    ),
    answerText: t(value, style),
  });
}

function finalValue(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const cfg = difficulty === 'basic' ? intConfig('basic', { minOps: 2, maxOps: 3, extraGroups: 0.4 }) : CONFIGS[difficulty];
  const tree = randomTree(random, cfg, {
    accept: (candidate) => {
      const value = evaluate(candidate);
      if (isUndefined(value)) return false;
      // Prefer expressions where ignoring precedence gives a different (wrong) value.
      const naive = naiveValue(candidate);
      return !isUndefined(naive) && !eq(naive, value) ? true : random() < 0.3;
    },
  });
  const value = valueOf(tree);
  const style: NumberStyle = styleOfTree(tree);
  const naive = naiveValue(tree);
  const lines = traceLines(tree);
  return make(ctx, 'finalValue', {
    promptKey: key('prompt.finalValue'),
    ...withTree(tree),
    response: numeric(value, style),
    explanationKey: key('explain.finalValue'),
    explanationValues: { answer: dsp(value, style) },
    steps: lines.length > 1 ? [lines.join('  →  ')] : undefined,
    traps: dedupeTraps(
      [
        ...(!isUndefined(naive) ? [{ answer: t(naive, style), messageKey: key('trap.noPrecedence') }] : []),
        { answer: t(neg(value), style), messageKey: key('trap.signSlip') },
      ],
      [t(value, style)],
    ),
    answerText: t(value, style),
  });
}

interface MinusTemplate {
  id: string;
  build: (a: number, b: number, c: number) => { tree: Node; wrong: Node };
  advanced: boolean;
}

const N = (value: number): Node => num(value);

const MINUS_TEMPLATES: MinusTemplate[] = [
  { id: 'subtractGroupSum', advanced: false, build: (a, b, c) => ({ tree: bin('-', N(a), grp(bin('+', N(b), N(c)))), wrong: chain(N(a), [['-', N(b)], ['+', N(c)]]) }) },
  { id: 'subtractGroupDiff', advanced: false, build: (a, b, c) => ({ tree: bin('-', N(a), grp(bin('-', N(b), N(c)))), wrong: chain(N(a), [['-', N(b)], ['-', N(c)]]) }) },
  { id: 'doubleSign', advanced: false, build: (a, b, c) => ({ tree: chain(N(a), [['-', N(-b)], ['+', N(c)]]), wrong: chain(N(a), [['-', N(b)], ['+', N(c)]]) }) },
  { id: 'oppositeOfSum', advanced: true, build: (a, b, c) => ({ tree: bin('+', neg1(grp(bin('+', N(a), N(b)))), N(c)), wrong: chain(N(-a), [['+', N(b)], ['+', N(c)]]) }) },
  { id: 'oppositeOfDiff', advanced: true, build: (a, b, c) => ({ tree: bin('-', neg1(grp(bin('-', N(a), N(b)))), N(c)), wrong: chain(N(-a), [['-', N(b)], ['-', N(c)]]) }) },
];

function minusBeforeParens(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const pool = MINUS_TEMPLATES.filter((template) => difficulty !== 'basic' || !template.advanced);
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const template = pickRandom(random, pool);
    const [a, b, c] = [randomInt(random, 2, 12), randomInt(random, 2, 9), randomInt(random, 2, 9)];
    const { tree, wrong } = template.build(a, b, c);
    const value = valueOf(tree);
    const wrongValue = valueOf(wrong);
    if (eq(value, wrongValue)) continue;
    return make(ctx, 'minusBeforeParens', {
      promptKey: key('prompt.minusBeforeParens'),
      ...withTree(tree),
      response: numeric(value, 'auto'),
      explanationKey: key(`explain.minus.${template.id}`),
      explanationValues: { answer: dsp(value) },
      steps: [traceLines(tree).join('  →  ')],
      traps: dedupeTraps(
        [
          { answer: t(wrongValue), messageKey: key(template.id === 'doubleSign' ? 'trap.doubleSign' : 'trap.minusNotDistributed') },
          { answer: t(neg(value)), messageKey: key('trap.signSlip') },
        ],
        [t(value)],
      ),
      answerText: t(value),
    });
  }
  throw new Error('could not build a minus question');
}

function stepSolve(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const cfg = difficulty === 'basic' ? intConfig('basic', { minOps: 2, maxOps: 3, extraGroups: 0.4 }) : CONFIGS[difficulty];
  const tree = randomTree(random, cfg);
  const value = valueOf(tree);
  const style = styleOfTree(tree);
  const guided = difficulty !== 'advanced';
  return make(ctx, 'stepSolve', {
    promptKey: key(guided ? 'prompt.stepSolve' : 'prompt.stepSolveFinal'),
    ...withTree(tree),
    response: { type: 'solve', tree, guided, style },
    explanationKey: key('explain.stepSolve'),
    explanationValues: { answer: dsp(value, style) },
    steps: [traceLines(tree).join('  →  ')],
    answerText: t(value, style),
  });
}

function fractionBar(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const cfg = difficulty === 'advanced' ? CONFIGS.advanced : intConfig('intermediate', { minOps: 1, maxOps: 2, extraGroups: 0, negatives: 0.25 });
  const tree = fractionBarTree(random, difficulty === 'advanced' ? { ...cfg, style: 'int', wholeSteps: true, limit: 120 } : cfg, 1, 2);
  const value = valueOf(tree);
  const style: NumberStyle = value.d === 1 ? 'auto' : 'fraction';
  const guided = difficulty !== 'advanced';
  const wrongTree = naiveBar(tree);
  const wrong = wrongTree ? evaluate(wrongTree) : UNDEFINED;
  return make(ctx, 'fractionBar', {
    promptKey: key(guided ? 'prompt.fractionBar' : 'prompt.fractionBarFinal'),
    ...withTree(tree),
    response: { type: 'solve', tree, guided, style },
    explanationKey: key('explain.fractionBar'),
    explanationValues: { answer: dsp(value, style) },
    steps: [traceLines(tree).join('  →  ')],
    traps: !isUndefined(wrong) && !eq(wrong, value) ? [{ answer: t(wrong, style), messageKey: key('trap.fractionBar') }] : [],
    answerText: t(value, style),
  });
}

/** What you get by dividing only the last term of the numerator by the denominator (the classic slip). */
function naiveBar(tree: Node): Node | null {
  if (tree.kind !== 'frac' || tree.num.kind !== 'bin') return null;
  return bin(tree.num.op, tree.num.left, bin('÷', tree.num.right, tree.den));
}

function nestedGroups(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const cfg = difficulty === 'advanced' ? { ...CONFIGS.advanced, style: 'int' as const, wholeSteps: true, extraGroups: 0.5, limit: 400 } : intConfig('intermediate', { minOps: 3, maxOps: 4, extraGroups: 0.5 });
  const tree = randomTree(random, cfg, { accept: (candidate) => groupDepth(candidate) >= 2 });
  const value = valueOf(tree);
  const style = styleOfTree(tree);
  const naive = naiveValue(tree);
  return make(ctx, 'nestedGroups', {
    promptKey: key('prompt.nestedGroups'),
    ...withTree(tree),
    response: numeric(value, style),
    explanationKey: key('explain.nestedGroups'),
    explanationValues: { answer: dsp(value, style) },
    steps: [traceLines(tree).join('  →  ')],
    traps: dedupeTraps(
      [
        ...(!isUndefined(naive) ? [{ answer: t(naive, style), messageKey: key('trap.noPrecedence') }] : []),
        { answer: t(neg(value), style), messageKey: key('trap.signSlip') },
      ],
      [t(value, style)],
    ),
    answerText: t(value, style),
  });
}

// --- missing operand / operator, brackets ---------------------------------------------------------------------------------------

function replaceLeaf(tree: Node, index: number, counter = { at: 0 }): Node {
  if (tree.kind === 'num') {
    const mine = counter.at;
    counter.at += 1;
    return mine === index ? vr('□') : tree;
  }
  if (tree.kind === 'bin') return { ...tree, left: replaceLeaf(tree.left, index, counter), right: replaceLeaf(tree.right, index, counter) };
  if (tree.kind === 'group' || tree.kind === 'neg') return { ...tree, arg: replaceLeaf(tree.arg, index, counter) };
  return tree;
}

function leafValues(tree: Node): Rational[] {
  if (tree.kind === 'num') return [tree.value];
  if (tree.kind === 'bin') return [...leafValues(tree.left), ...leafValues(tree.right)];
  if (tree.kind === 'group' || tree.kind === 'neg') return leafValues(tree.arg);
  return [];
}

/** Integers k in [-40, 40] for which the expression with the blank filled in equals `target`. */
export function blankSolutions(tree: Node, target: Rational): Rational[] {
  const found: Rational[] = [];
  for (let k = -40; k <= 40; k += 1) {
    const value = evaluate(tree, { '□': rat(k) });
    if (!isUndefined(value) && eq(value, target)) found.push(rat(k));
  }
  return found;
}

function missingOperand(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const tree = randomTree(random, intConfig('intermediate', { minOps: 2, maxOps: 3, extraGroups: 0.2, negatives: 0.2 }));
    const leaves = leafValues(tree);
    const index = randomInt(random, 0, leaves.length - 1);
    if (leaves[index].n === 0) continue;
    const blanked = replaceLeaf(tree, index);
    const target = valueOf(tree);
    const solutions = blankSolutions(blanked, target);
    // Unique among the integers the answer can be, and the unknown is a whole number.
    if (solutions.length !== 1 || !eq(solutions[0], leaves[index])) continue;
    return make(ctx, 'missingOperand', {
      promptKey: key('prompt.missingOperand'),
      expression: `${toText(blanked)} = ${dsp(target)}`,
      response: numeric(leaves[index], 'auto'),
      explanationKey: key('explain.missingOperand'),
      explanationValues: { answer: dsp(leaves[index]) },
      steps: [`${toText(tree)} = ${dsp(target)}`],
      traps: [],
      answerText: t(leaves[index]),
    });
  }
  throw new Error('could not build a missing-operand question');
}

const flatValue = (numbers: Rational[], ops: Op[]): Rational | typeof UNDEFINED => {
  const text = numbers.map((value) => (value.n < 0 ? `(${formatRational(value)})` : formatRational(value))).reduce((acc, piece, index) => `${acc} ${ops[index - 1]} ${piece}`);
  const parsed = parseExpr(text);
  if (!parsed.ok) throw new Error('flat expression did not parse');
  return evaluate(parsed.node);
};

const OPERATOR_OPTIONS: ChoiceOption[] = [
  { id: '+', label: '+' },
  { id: '-', label: '−' },
  { id: '×', label: '×' },
  { id: '÷', label: '÷' },
];

function missingOperator(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const numbers = [0, 1, 2].map(() => rat(randomInt(random, 2, 9) * (random() < 0.2 ? -1 : 1)));
    const ops: Op[] = [pickRandom(random, ALL_OPS), pickRandom(random, ALL_OPS)];
    const blank = randomInt(random, 0, 1);
    const target = flatValue(numbers, ops);
    if (isUndefined(target)) continue;
    const works = ALL_OPS.filter((op) => {
      const trial = [...ops];
      trial[blank] = op;
      const value = flatValue(numbers, trial);
      return !isUndefined(value) && eq(value, target);
    });
    if (works.length === 0 || works.length === 4) continue;
    const shown = numbers.map((value) => (value.n < 0 ? `(${formatRational(value)})` : formatRational(value)));
    const pieces = [shown[0], blank === 0 ? '□' : ops[0], shown[1], blank === 1 ? '□' : ops[1], shown[2]];
    return make(ctx, 'missingOperator', {
      promptKey: key('prompt.missingOperator'),
      expression: `${display(pieces.join(' '))} = ${dsp(target)}`,
      response: { type: 'choice', options: OPERATOR_OPTIONS, correctIds: works },
      explanationKey: key('explain.missingOperator'),
      explanationValues: { ops: works.map((op) => (op === '-' ? '−' : op)).join(' , ') },
      traps: ALL_OPS.filter((op) => !works.includes(op)).map((op) => ({ answer: op, messageKey: key('trap.operatorNo') })),
      answerText: works.map((op) => (op === '-' ? '−' : op)).join(' , '),
    });
  }
  throw new Error('could not build a missing-operator question');
}

function insertParens(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const count = difficulty === 'advanced' && random() < 0.6 ? 4 : 3;
    const numbers = Array.from({ length: count }, () => rat(randomInt(random, 2, 9) * (random() < 0.15 ? -1 : 1)));
    const ops = Array.from({ length: count - 1 }, () => pickRandom(random, ALL_OPS));
    const leaves = numbers.map((value) => num(value));
    const trees = parenthesizations(leaves, ops);
    const flatText = display(numbers.map((value) => (value.n < 0 ? `(${formatRational(value)})` : formatRational(value))).reduce((acc, piece, index) => `${acc} ${ops[index - 1]} ${piece}`));
    const flat = flatValue(numbers, ops);
    // Distinct looking options: the unbracketed line and the bracketed variants.
    const options: Array<{ text: string; value: Rational | typeof UNDEFINED }> = [{ text: flatText, value: flat }];
    for (const tree of trees) {
      const text = toText(tree);
      if (!options.some((option) => option.text === text)) options.push({ text, value: evaluate(tree) });
    }
    const definedValues = options.filter((option) => !isUndefined(option.value)).map((option) => option.value as Rational);
    if (definedValues.length < 2) continue;
    const target = pickRandom(random, definedValues);
    const correct = options.filter((option) => !isUndefined(option.value) && eq(option.value, target));
    const wrong = options.filter((option) => isUndefined(option.value) || !eq(option.value, target));
    if (correct.length === 0 || wrong.length === 0) continue;
    // The bracketed form must actually be needed: the unbracketed line must not already give the target.
    if (!isUndefined(flat) && eq(flat, target)) continue;
    const chosen = shuffled([...shuffled(correct, random).slice(0, 2), ...shuffled(wrong, random).slice(0, 4 - Math.min(2, correct.length))], random).slice(0, 4);
    if (!chosen.some((option) => correct.includes(option)) || !chosen.some((option) => wrong.includes(option))) continue;
    const labels = chosen.map((option) => option.text);
    if (new Set(labels).size !== labels.length) continue;
    const correctLabels = chosen.filter((option) => correct.includes(option)).map((option) => option.text);
    return make(ctx, 'insertParens', {
      promptKey: key('prompt.insertParens'),
      promptValues: { target: dsp(target) },
      expression: `${flatText} = ${dsp(target)}`,
      response: { type: 'choice', options: optionsFromLabels(labels), correctIds: correctLabels },
      explanationKey: key('explain.insertParens'),
      explanationValues: { answer: correctLabels[0], target: dsp(target) },
      traps: chosen.filter((option) => !correct.includes(option)).map((option) => ({ answer: option.text, messageKey: key('trap.parensWrong') })),
      answerText: correctLabels.join('  /  '),
    });
  }
  throw new Error('could not build an insert-brackets question');
}

interface EquivalentTemplate {
  id: string;
  build: (a: number, b: number, c: number) => { original: Node; equal: Node; unequal: Node[] };
}

const EQUIVALENTS: EquivalentTemplate[] = [
  { id: 'subtractSum', build: (a, b, c) => ({ original: bin('-', N(a), grp(bin('+', N(b), N(c)))), equal: chain(N(a), [['-', N(b)], ['-', N(c)]]), unequal: [chain(N(a), [['-', N(b)], ['+', N(c)]]), chain(N(a), [['+', N(b)], ['-', N(c)]]), chain(N(a), [['+', N(b)], ['+', N(c)]])] }) },
  { id: 'subtractDiff', build: (a, b, c) => ({ original: bin('-', N(a), grp(bin('-', N(b), N(c)))), equal: chain(N(a), [['-', N(b)], ['+', N(c)]]), unequal: [chain(N(a), [['-', N(b)], ['-', N(c)]]), chain(N(a), [['+', N(b)], ['-', N(c)]]), chain(N(a), [['+', N(b)], ['+', N(c)]])] }) },
  { id: 'distribute', build: (a, b, c) => ({ original: bin('×', N(a), grp(bin('+', N(b), N(c)))), equal: bin('+', bin('×', N(a), N(b)), bin('×', N(a), N(c))), unequal: [bin('+', bin('×', N(a), N(b)), N(c)), bin('+', N(a), bin('×', N(b), N(c))), bin('×', bin('×', N(a), N(b)), N(c))] }) },
  { id: 'oppositeSum', build: (a, b, c) => ({ original: bin('+', neg1(grp(bin('+', N(a), N(b)))), N(c)), equal: chain(N(-a), [['-', N(b)], ['+', N(c)]]), unequal: [chain(N(-a), [['+', N(b)], ['+', N(c)]]), chain(N(a), [['-', N(b)], ['+', N(c)]]), chain(N(-a), [['-', N(b)], ['-', N(c)]])] }) },
];

function matchEquivalent(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const template = pickRandom(random, EQUIVALENTS);
    const [a, b, c] = [randomInt(random, 2, 12), randomInt(random, 2, 9), randomInt(random, 2, 9)];
    const { original, equal, unequal } = template.build(a, b, c);
    const target = valueOf(original);
    if (!eq(valueOf(equal), target)) throw new Error('template is not an equivalence');
    const wrong = unequal.filter((node) => !eq(valueOf(node), target));
    if (wrong.length < 3) continue;
    const labels = [toText(equal), ...wrong.slice(0, 3).map((node) => toText(node))];
    if (new Set(labels).size !== 4) continue;
    return make(ctx, 'matchEquivalent', {
      promptKey: key('prompt.matchEquivalent'),
      ...withTree(original),
      response: { type: 'choice', options: optionsFromLabels(shuffled(labels, random)), correctIds: [labels[0]] },
      explanationKey: key(`explain.equivalent.${template.id}`),
      explanationValues: { answer: labels[0] },
      traps: labels.slice(1).map((label) => ({ answer: label, messageKey: key('trap.equivalentNo') })),
      answerText: labels[0],
    });
  }
  throw new Error('could not build an equivalent-expression question');
}

function signPredict(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const useDominant = difficulty !== 'basic' && random() < 0.5;
  let tree: Node;
  if (useDominant) {
    const big = randomInt(random, 40, 90) * (random() < 0.5 ? -1 : 1);
    const small = bin(pickRandom(random, ['×', '÷'] as Op[]), N(randomInt(random, 2, 4) * 3), N(3));
    const op: Op = random() < 0.5 ? '+' : '-';
    tree = random() < 0.5 ? bin(op, N(big), small) : bin(op, small, N(big));
  } else {
    const factors = Array.from({ length: randomInt(random, 4, 6) }, () => num(randomInt(random, 2, 9) * (random() < 0.5 ? -1 : 1)));
    const ops: Op[] = factors.slice(1).map((_f, index) => (index % 2 === 1 || random() < 0.5 ? '×' : '÷'));
    tree = chain(factors[0], ops.map((op, index): [Op, Node] => [op, factors[index + 1]]));
    if (isUndefined(evaluate(tree))) return signPredict(ctx);
  }
  const value = valueOf(tree);
  const answer = signWord(value);
  if (answer === 'zero') return signPredict(ctx);
  return make(ctx, 'signPredict', {
    promptKey: key(useDominant ? 'prompt.signPredictDominant' : 'prompt.signPredictChain'),
    ...withTree(tree),
    response: { type: 'choice', options: SIGN_OPTIONS.filter((option) => option.id !== 'zero'), correctIds: [answer] },
    explanationKey: key(useDominant ? 'explain.signPredictDominant' : 'explain.signPredictChain'),
    explanationValues: { answer: dsp(value) },
    traps: signTraps(answer, {}, SIGN_OPTIONS.filter((option) => option.id !== 'zero')).map((trap) => ({ ...trap, messageKey: key('trap.signPredict') })),
    answerText: answer,
  });
}

// --- stories -------------------------------------------------------------------------------------------------------------------------

function storyNumbers(random: Random, difficulty: SignedDifficulty): { start: number; rate: number; time: number } {
  return {
    start: randomInt(random, 5, 40) * (random() < 0.5 ? -1 : 1),
    rate: randomInt(random, 2, difficulty === 'basic' ? 5 : 9) * (random() < 0.7 ? -1 : 1),
    time: randomInt(random, 2, 6),
  };
}

function contextExpression(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const scenario = pickRandom(random, SCENARIOS);
    const { start, rate, time } = storyNumbers(random, difficulty);
    const S = N(start);
    const R = N(rate);
    const T = N(time);
    const correct = bin('+', S, bin('×', R, T));
    const wrong = [bin('×', grp(bin('+', S, R)), T), bin('+', bin('×', S, T), R), bin('-', S, bin('×', R, T))];
    const target = valueOf(correct);
    if (wrong.some((node) => eq(valueOf(node), target))) continue;
    const labels = [correct, ...wrong].map((node) => toText(node));
    if (new Set(labels).size !== 4) continue;
    return make(ctx, 'contextExpression', {
      promptKey: key(`prompt.contextExpression.${scenario}`),
      promptValues: { start: dsp(rat(start)), rate: dsp(rat(rate)), time },
      response: { type: 'choice', options: optionsFromLabels(shuffled(labels, random)), correctIds: [labels[0]] },
      explanationKey: key('explain.contextExpression'),
      explanationValues: { expr: labels[0], answer: dsp(target) },
      traps: labels.slice(1).map((label) => ({ answer: label, messageKey: key('trap.contextExpression') })),
      answerText: labels[0],
    });
  }
  throw new Error('could not build a story expression');
}

function contextEval(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const scenario = pickRandom(random, SCENARIOS);
  const twoPhase = difficulty === 'advanced';
  const first = storyNumbers(random, difficulty);
  const second = storyNumbers(random, difficulty);
  const tree = twoPhase
    ? chain(N(first.start), [['+', bin('×', N(first.rate), N(first.time))], ['+', bin('×', N(second.rate), N(second.time))]])
    : bin('+', N(first.start), bin('×', N(first.rate), N(first.time)));
  const value = valueOf(tree);
  const wrong = twoPhase ? chain(N(first.start), [['+', N(first.rate)], ['×', N(first.time)]]) : bin('×', grp(bin('+', N(first.start), N(first.rate))), N(first.time));
  const wrongValue = valueOf(wrong);
  return make(ctx, 'contextEval', {
    promptKey: key(twoPhase ? `prompt.contextEval2.${scenario}` : `prompt.contextEval.${scenario}`),
    promptValues: {
      start: dsp(rat(first.start)),
      rate: dsp(rat(first.rate)),
      time: first.time,
      rate2: dsp(rat(second.rate)),
      time2: second.time,
    },
    expression: toText(tree),
    response: numeric(value, 'auto'),
    explanationKey: key('explain.contextEval'),
    explanationValues: { expr: toText(tree), answer: dsp(value) },
    steps: [traceLines(tree).join('  →  ')],
    traps: dedupeTraps(
      [
        { answer: t(wrongValue), messageKey: key('trap.noPrecedence') },
        { answer: t(neg(value)), messageKey: key('trap.signSlip') },
      ],
      [t(value)],
    ),
    answerText: t(value),
  });
}

function compareExpr(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const [a, b, c] = [randomInt(random, 2, 9) * (random() < 0.3 ? -1 : 1), randomInt(random, 2, 9) * (random() < 0.3 ? -1 : 1), randomInt(random, 2, 9) * (random() < 0.3 ? -1 : 1)];
    const pairs: Array<[Node, Node]> = [
      [bin('+', N(a), bin('×', N(b), N(c))), bin('×', grp(bin('+', N(a), N(b))), N(c))],
      [chain(N(a), [['-', N(b)], ['+', N(c)]]), bin('-', N(a), grp(bin('+', N(b), N(c))))],
      [bin('-', N(a), bin('×', N(b), N(c))), bin('×', grp(bin('-', N(a), N(b))), N(c))],
    ];
    const [left, right] = pickRandom(random, pairs);
    const l = valueOf(left);
    const r = valueOf(right);
    const answer = comparisonOf(l, r);
    if (random() < 0.5 && answer === '=') continue;
    return make(ctx, 'compareExpr', {
      promptKey: key('prompt.compareExpr'),
      expression: `${toText(left)} □ ${toText(right)}`,
      response: { type: 'choice', options: COMPARISON_OPTIONS, correctIds: [answer] },
      explanationKey: key('explain.compareExpr'),
      explanationValues: { left: dsp(l), right: dsp(r) },
      steps: [`${toText(left)} = ${dsp(l)}`, `${toText(right)} = ${dsp(r)}`],
      traps: COMPARISON_OPTIONS.filter((option) => option.id !== answer).map((option) => ({ answer: option.id, messageKey: key('trap.compareExpr') })),
      answerText: answer,
    });
  }
  throw new Error('could not build a comparison');
}

// --- zero and undefined -------------------------------------------------------------------------------------------------------------

function zeroVsUndefined(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const k = randomInt(random, 2, 9) * (random() < 0.5 ? -1 : 1);
  const m = randomInt(random, 2, 9);
  const zero = (): Node => grp(bin('-', N(m), N(m)));
  const templates: Node[] = [
    bin('÷', zero(), N(k)),
    bin('÷', N(k), zero()),
    bin('÷', zero(), zero()),
    bin('×', zero(), N(k)),
    bin('+', N(k), bin('÷', N(0), N(m))),
  ];
  const tree = pickRandom(random, templates);
  const value = evaluate(tree);
  const answer = isUndefined(value) ? 'undefined' : t(value);
  const distractors = isUndefined(value) ? [rat(0), rat(k), rat(1)] : [neg(value), rat(1), rat(0), rat(k)].filter((candidate) => !eq(candidate, value));
  const labels = [...new Set([answer, 'undefined', ...distractors.map((candidate) => t(candidate))])].slice(0, 4);
  if (!labels.includes(answer)) labels[labels.length - 1] = answer;
  const options: ChoiceOption[] = labels.map((label) => (label === 'undefined' ? UNDEFINED_OPTION : { id: label, label }));
  return make(ctx, 'zeroVsUndefined', {
    promptKey: key('prompt.zeroVsUndefined'),
    ...withTree(tree),
    response: { type: 'choice', options: shuffled(options, random), correctIds: [answer] },
    explanationKey: key(isUndefined(value) ? 'explain.undefinedResult' : 'explain.zeroResult'),
    explanationValues: { answer: isUndefined(value) ? '' : dsp(value) },
    steps: [traceLines(tree).join('  →  ')],
    traps: labels.filter((label) => label !== answer).map((label) => ({ answer: label, messageKey: key(label === '0' ? 'trap.zeroNotUndefined' : label === 'undefined' ? 'trap.undefinedNotZero' : 'trap.signSlip') })),
    answerText: answer,
  });
}

function undefinedIntermediate(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const k = randomInt(random, 2, 9) * (random() < 0.5 ? -1 : 1);
  const m = randomInt(random, 2, 9);
  const n = randomInt(random, 2, 9);
  const templates: Node[] = [
    bin('×', N(0), grp(bin('÷', N(1), N(0)))),
    bin('+', N(k), bin('÷', N(m), grp(bin('-', N(n), N(n))))),
    bin('÷', grp(bin('-', N(m), N(m))), grp(bin('-', N(n), N(n)))),
    bin('×', grp(bin('÷', N(k), grp(bin('-', N(m), N(m))))), N(0)),
    // defined look-alikes:
    bin('+', bin('÷', N(0), N(m)), N(k)),
    bin('×', grp(bin('-', N(n), N(n))), grp(bin('÷', N(m), N(n)))),
    bin('÷', N(m), grp(bin('-', N(m), N(n + 1)))),
  ];
  const tree = pickRandom(random, templates);
  const value = evaluate(tree);
  const style: NumberStyle = isUndefined(value) || value.d === 1 ? 'auto' : 'fraction';
  return make(ctx, 'undefinedIntermediate', {
    promptKey: key('prompt.undefinedIntermediate'),
    ...withTree(tree),
    response: { type: 'solve', tree, guided: random() < 0.5, style },
    explanationKey: key(isUndefined(value) ? 'explain.undefinedResult' : 'explain.zeroResult'),
    explanationValues: { answer: isUndefined(value) ? '' : dsp(value, style) },
    steps: [traceLines(tree).join('  →  ')],
    answerText: isUndefined(value) ? 'undefined' : t(value, style),
  });
}

// --- worked solutions with a mistake -----------------------------------------------------------------------------------------

interface Worked {
  lines: string[];
  firstWrong: number;
  correctValue: Rational;
  wrongValue: Rational;
  opText: string;
  kind: 'arith' | 'precedence';
}

function workedWithMistake(random: Random, wantPrecedence: boolean): Worked | null {
  if (wantPrecedence) {
    const hi = pickRandom(random, ['×', '÷'] as Op[]);
    const lo = pickRandom(random, ['+', '-'] as Op[]);
    const c = randomInt(random, 2, 6);
    const b = hi === '÷' ? c * randomInt(random, 2, 6) : randomInt(random, 2, 9);
    const a = randomInt(random, 2, 12);
    const tree = bin(lo, N(a), bin(hi, N(b), N(c)));
    const early = applyOp(lo, rat(a), rat(b));
    if (isUndefined(early)) return null;
    const wrongTree = bin(hi, num(early), N(c));
    const wrongFinal = evaluate(wrongTree);
    if (isUndefined(wrongFinal) || eq(wrongFinal, valueOf(tree)) || wrongFinal.d !== 1) return null;
    return {
      lines: [toText(tree), toText(wrongTree), t(wrongFinal)],
      firstWrong: 1,
      correctValue: valueOf(tree),
      wrongValue: wrongFinal,
      opText: toText(bin(lo, N(a), N(b))),
      kind: 'precedence',
    };
  }
  const tree = randomTree(random, intConfig('intermediate', { minOps: 3, maxOps: 4, extraGroups: 0.3 }), { accept: (candidate) => operationPaths(candidate).length >= 3 });
  let state = startSolver(tree);
  const stepsTotal = trace(tree).steps.length;
  const k = randomInt(random, 1, stepsTotal);
  const lines = [toText(state.initial)];
  let step = 0;
  let correctValue = rat(0);
  let wrongValue = rat(0);
  let opLine = '';
  while (state.outcome === 'running') {
    const [path] = readyPaths(state.current);
    const value = resultOf(state.current, path);
    if (isUndefined(value)) return null;
    step += 1;
    let used: Rational = value;
    if (step === k) {
      correctValue = value;
      opLine = toText(getAt(state.current, path)!);
      const delta = pickRandom(random, [-2, -1, 1, 2, 10, -10]);
      used = random() < 0.4 && value.n !== 0 ? neg(value) : rat(value.n + delta * value.d, value.d);
      if (eq(used, value)) used = rat(value.n + value.d, value.d);
      wrongValue = used;
    }
    state = applyStep(state, path, used);
    lines.push(toText(state.current));
  }
  return { lines, firstWrong: k, correctValue, wrongValue, opText: opLine, kind: 'arith' };
}

function numberedLines(lines: string[]): string {
  return lines.map((line, index) => (index === 0 ? display(line) : `${index})  ${display(line)}`)).join('\n');
}

function errorFirstStep(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const worked = workedWithMistake(random, random() < 0.35);
    if (!worked) continue;
    const count = worked.lines.length - 1;
    const options: ChoiceOption[] = Array.from({ length: count }, (_, index) => ({ id: String(index + 1), label: String(index + 1) }));
    const answer = String(worked.firstWrong);
    return make(ctx, 'errorFirstStep', {
      promptKey: key('prompt.errorFirstStep'),
      expression: numberedLines(worked.lines),
      response: { type: 'choice', options, correctIds: [answer] },
      explanationKey: key(worked.kind === 'precedence' ? 'explain.errorPrecedence' : 'explain.errorArithmetic'),
      explanationValues: { line: worked.firstWrong, op: display(worked.opText), correct: dsp(worked.correctValue) },
      traps: options.filter((option) => option.id !== answer).map((option) => ({ answer: option.id, messageKey: key(Number(option.id) > worked.firstWrong ? 'trap.errorLater' : 'trap.errorEarlier') })),
      answerText: answer,
    });
  }
  throw new Error('could not build a worked solution with a mistake');
}

function errorFix(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const worked = workedWithMistake(random, false);
    if (!worked || worked.kind !== 'arith') continue;
    return make(ctx, 'errorFix', {
      promptKey: key('prompt.errorFix'),
      promptValues: { line: worked.firstWrong, op: display(worked.opText) },
      expression: numberedLines(worked.lines),
      response: numeric(worked.correctValue, 'auto'),
      explanationKey: key('explain.errorFix'),
      explanationValues: { op: display(worked.opText), answer: dsp(worked.correctValue) },
      traps: dedupeTraps([{ answer: t(worked.wrongValue), messageKey: key('trap.sameMistake') }], [t(worked.correctValue)]),
      answerText: t(worked.correctValue),
    });
  }
  throw new Error('could not build a fix question');
}

// --- construct an expression -------------------------------------------------------------------------------------------------------------

function construct(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const count = random() < 0.6 ? 3 : 4;
    const numbers = Array.from({ length: count }, () => rat(randomInt(random, 1, 9) * (random() < 0.2 ? -1 : 1)));
    const candidates = enumerateExpressions(numbers, ALL_OPS).filter((candidate) => !isUndefined(candidate.value));
    const byValue = new Map<string, typeof candidates>();
    for (const candidate of candidates) {
      const valueKey = formatRational(candidate.value as Rational, 'fraction');
      byValue.set(valueKey, [...(byValue.get(valueKey) ?? []), candidate]);
    }
    const targets = [...byValue.entries()].filter(([text, list]) => {
      const value = candidates.find((c) => formatRational(c.value as Rational, 'fraction') === text)!.value as Rational;
      return value.d === 1 && cmp(abs(value), rat(60)) <= 0 && value.n !== 0 && list.length >= 1 && list.length <= 40;
    });
    if (targets.length === 0) continue;
    const [, list] = pickRandom(random, targets);
    const target = list[0].value as Rational;
    // Prefer an example that needs a bracket, so the task is about structure and not just ordering.
    const example = list.find((candidate) => hasGroup(candidate.node)) ?? list[0];
    return make(ctx, 'construct', {
      promptKey: key('prompt.construct'),
      promptValues: { numbers: display(numbers.map((value) => t(value)).join(' , ')), target: dsp(target) },
      expression: display(`${numbers.map((value) => t(value)).join('   ')}   →   ${t(target)}`),
      response: { type: 'typedExpr', numbers, ops: ALL_OPS, target, style: 'auto', example: toText(squareNested(example.node)) },
      explanationKey: key('explain.construct'),
      explanationValues: { example: toText(squareNested(example.node)), count: list.length },
      answerText: toText(squareNested(example.node)),
    });
  }
  throw new Error('could not build a construct question');
}

// --- dispatch --------------------------------------------------------------------------------------------------------------------------------

const BUILDERS: Record<string, (ctx: Ctx) => SignedQuestion> = {
  nextOp,
  equalPrecedence,
  nextStepValue,
  finalValue,
  minusBeforeParens,
  stepSolve,
  independentGroups,
  fractionBar,
  nestedGroups,
  missingOperand,
  missingOperator,
  insertParens,
  matchEquivalent,
  signPredict,
  contextExpression,
  contextEval,
  compareExpr,
  zeroVsUndefined,
  undefinedIntermediate,
  errorFirstStep,
  errorFix,
  construct,
  ...storyBuilders('precedence'),
};

export function buildPrecedenceQuestion(input: { family: string; difficulty: SignedDifficulty; random: Random; id: string }): SignedQuestion {
  const builder = BUILDERS[input.family];
  if (!builder) throw new Error(`unknown precedence family ${input.family}`);
  return builder({ random: input.random, difficulty: input.difficulty, id: input.id });
}

export function generatePrecedenceQuestions(input: { difficulty: SignedDifficulty; count: number; seed?: number; mode?: TrainingMode }) {
  const { difficulty, count, mode } = input;
  const seed = input.seed ?? newSeed();
  const families = mode === 'challenge' ? FLUENCY_FAMILIES : PRECEDENCE_FAMILIES[difficulty];
  const offset = seed % families.length;
  return buildSession(count, seed, (index, random) => {
    const family = familyForIndex(families, index, random, offset);
    const id = `precedence-${difficulty}-${index}-${family}-${randomInt(random, 0, 99999)}`;
    return buildPrecedenceQuestion({ family, difficulty, random, id });
  });
}

export const precedenceActivity = defineSignedActivity({
  id: 'signedPrecedence',
  i18nPrefix: PREFIX,
  rulesVersion: 1,
  fluency: true,
  generate: generatePrecedenceQuestions,
});

