import { bin, chain, evaluate, getAt, grp, isUndefined, normalize, num, parseExpr, replaceAt, toText, type Node, type Op, type Path } from '../../signedNumbers/exprTree';
import { isInteger, toNumber } from '../../signedNumbers/rational';
import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import { randomInt, type RandomSource } from '../../utils/random';
import { builderFor, createG3Activity, makeQuestion, numberOptions, parseWholeNumber, pick, shuffled, type G3Builder } from './common';
import type { G3Difficulty, G3Payload } from './types';

/**
 * C05 - order of operations on natural numbers: multiplication and division
 * before addition and subtraction, parentheses first, equal rank left to right.
 *
 * Built on the expression tree of the Grade 7 signed-numbers work
 * (`signedNumbers/exprTree`): the tree is printed, evaluated and walked step by
 * step with the same helpers. Grade 3 safety rule, checked for every expression
 * and every step: whole numbers only, no negative value, every division exact,
 * every value at most LIMIT. Shapes and ranges are a product choice: needs
 * verification.
 */

export type OrderSkillId = 'g3OrderValue' | 'g3OrderFirst' | 'g3OrderStep';
export const ORDER_SKILL_IDS: OrderSkillId[] = ['g3OrderValue', 'g3OrderFirst', 'g3OrderStep'];

const PREFIX = 'grade3b.order';

/** The largest value any step may reach. */
export const ORDER_LIMIT: Record<G3Difficulty, number> = { basic: 100, intermediate: 200, hard: 500 };

/** Left-to-right isolate: keeps `3 × 4` in reading order inside a right-to-left sentence. */
export const ltr = (text: string): string => `⁦${text}⁩`;

// --- walking an expression -----------------------------------------------------------

/**
 * The operations that may be done next: everything ready (two plain numbers) in
 * the innermost unfinished parentheses; with no parentheses left, the ready
 * multiplications and divisions, or else the ready additions and subtractions.
 */
export function nextPaths(root: Node, scope: Path = []): Path[] {
  const start = getAt(root, scope);
  if (!start) return [];
  const groups: Path[] = [];
  const ready: { path: Path; op: Op }[] = [];
  const walk = (node: Node, path: Path) => {
    if (node.kind === 'group') {
      if (node.arg.kind !== 'num') groups.push(path);
      return;
    }
    if (node.kind !== 'bin') return;
    walk(node.left, [...path, 0]);
    if (node.left.kind === 'num' && node.right.kind === 'num') ready.push({ path, op: node.op });
    walk(node.right, [...path, 1]);
  };
  walk(start, scope);
  if (groups.length > 0) return groups.flatMap((path) => nextPaths(root, [...path, 0]));
  const strong = ready.filter((entry) => entry.op === '×' || entry.op === '÷');
  return (strong.length > 0 ? strong : ready).map((entry) => entry.path);
}

export interface OrderStep {
  /** The expression before this step. */
  before: Node;
  /** The operation done, e.g. `3 × 4`. */
  opText: string;
  result: number;
  /** How many operations could validly be done now (1 means the next step is forced). */
  choices: number;
  /** The expression after this step. */
  after: Node;
}

/** The step-by-step solution, or `null` when any step leaves the Grade 3 world. */
export function solve(expression: Node, limit: number): OrderStep[] | null {
  const steps: OrderStep[] = [];
  let current = normalize(expression);
  for (let guard = 0; guard < 8 && current.kind !== 'num'; guard += 1) {
    const paths = nextPaths(current);
    if (paths.length === 0) return null;
    const target = getAt(current, paths[0])!;
    const value = evaluate(target);
    if (isUndefined(value) || !isInteger(value) || value.n < 0 || value.n > limit) return null;
    const after = normalize(replaceAt(current, paths[0], num(value.n)));
    steps.push({ before: current, opText: toText(target), result: value.n, choices: paths.length, after });
    current = after;
  }
  return current.kind === 'num' ? steps : null;
}

/** The value of the whole expression. */
export function valueOf(expression: Node): number {
  const value = evaluate(expression);
  if (isUndefined(value)) throw new Error('order: undefined expression');
  return toNumber(value);
}

/** What a child who ignores the rule gets: every operation left to right (brackets still respected). */
export function leftToRight(expression: Node): number {
  const tokens: (number | Op)[] = [];
  const flatten = (node: Node) => {
    if (node.kind === 'bin') {
      flatten(node.left);
      tokens.push(node.op);
      flatten(node.right);
    } else tokens.push(valueOf(node));
  };
  flatten(expression);
  let total = tokens[0] as number;
  for (let i = 1; i < tokens.length; i += 2) {
    const right = tokens[i + 1] as number;
    const op = tokens[i] as Op;
    total = op === '+' ? total + right : op === '-' ? total - right : op === '×' ? total * right : total / right;
  }
  return total;
}

/** What a child who ignores the parentheses gets (precedence still respected); equal to the value when there are none. */
export function ignoringBrackets(expression: Node): number {
  const parsed = parseExpr(toText(expression).replace(/[()]/g, ''));
  return parsed.ok ? valueOf(parsed.node) : valueOf(expression);
}

// --- generating expressions -------------------------------------------------------------

export interface Shape {
  ops: Op[];
  /** Index of the operator whose two operands are wrapped in parentheses. */
  group?: number;
}

const s = (ops: Op[], group?: number): Shape => ({ ops, group });

const BASIC_SHAPES: Shape[] = [s(['+', '×']), s(['×', '+']), s(['-', '×']), s(['×', '-'])];
const INTERMEDIATE_SHAPES: Shape[] = [
  ...BASIC_SHAPES,
  s(['+', '÷']),
  s(['÷', '+']),
  s(['-', '÷']),
  s(['×', '+', '×']),
  s(['+', '×'], 0),
  s(['×', '+'], 1),
  s(['-', '×'], 0),
  s(['×', '-'], 1),
];
const HARD_SHAPES: Shape[] = [
  s(['+', '×', '-']),
  s(['-', '×', '+']),
  s(['+', '×', '+']),
  s(['×', '-', '×']),
  s(['÷', '×', '+']),
  s(['÷', '×']),
  s(['×', '÷']),
  s(['+', '×', '-'], 0),
  s(['×', '+', '+'], 1),
  s(['×', '+'], 1),
  s(['+', '÷', '×'], 0),
  s(['-', '×', '+'], 1),
  s(['+', '×'], 0),
];

export const SHAPES: Record<G3Difficulty, Shape[]> = { basic: BASIC_SHAPES, intermediate: INTERMEDIATE_SHAPES, hard: HARD_SHAPES };

/** Four-number shapes for "which is done first?": no ambiguity, so brackets only on the hard level. */
export const FIRST_SHAPES: Record<G3Difficulty, Shape[]> = {
  basic: [s(['+', '×', '-']), s(['-', '×', '+']), s(['+', '×', '+']), s(['×', '+', '+']), s(['+', '+', '×']), s(['+', '-', '×'])],
  intermediate: [s(['+', '×', '-']), s(['-', '÷', '+']), s(['+', '÷', '+']), s(['×', '+', '+']), s(['+', '+', '÷']), s(['+', '-', '×']), s(['-', '×', '+'])],
  hard: [s(['+', '×', '-'], 0), s(['×', '+', '+'], 1), s(['+', '×', '-'], 1), s(['+', '+', '×'], 1), s(['×', '-', '+'], 1), s(['+', '÷', '+'], 0), s(['-', '×', '+'], 2)],
};

/** Builds the tree: multiplications and divisions bind first, the rest chains left to right. */
export function buildTree(operands: Node[], ops: Op[]): Node {
  const values: Node[] = [operands[0]];
  const rest: Op[] = [];
  ops.forEach((op, i) => {
    if (op === '×' || op === '÷') values[values.length - 1] = bin(op, values[values.length - 1], operands[i + 1]);
    else {
      rest.push(op);
      values.push(operands[i + 1]);
    }
  });
  return chain(values[0], rest.map((op, i): [Op, Node] => [op, values[i + 1]]));
}

export interface OrderExpr {
  node: Node;
  text: string;
  value: number;
  steps: OrderStep[];
  /** The plain numbers in reading order (used for the "which first" options). */
  numbers: number[];
  ops: Op[];
}

function drawOperands(random: RandomSource, shape: Shape, difficulty: G3Difficulty): number[] {
  const { ops } = shape;
  const addMax = difficulty === 'hard' ? 50 : 20;
  const operands = Array.from({ length: ops.length + 1 }, (_, i) => {
    const strong = [ops[i - 1], ops[i]].some((op) => op === '×' || op === '÷');
    return strong ? randomInt(random, 2, 9) : randomInt(random, 1, addMax);
  });
  // A division starting an operand run: make the dividend a multiple of the divisor.
  ops.forEach((op, i) => {
    const previous = ops[i - 1];
    const plainDividend = i === 0 || previous === '+' || previous === '-';
    if (op === '÷' && plainDividend && shape.group !== i - 1) operands[i] = operands[i + 1] * randomInt(random, 2, 9);
    if (op === '÷' && shape.group === i) operands[i] = operands[i + 1] * randomInt(random, 1, 9);
  });
  return operands;
}

export function treeOf(operands: number[], shape: Shape): Node {
  const nodes: Node[] = operands.map((value) => num(value));
  if (shape.group === undefined) return buildTree(nodes, shape.ops);
  const at = shape.group;
  const merged: Node[] = [];
  const mergedOps: Op[] = [];
  for (let i = 0; i < nodes.length; i += 1) {
    if (i === at) {
      merged.push(grp(bin(shape.ops[at], nodes[at], nodes[at + 1])));
      i += 1;
      if (i < nodes.length - 1) mergedOps.push(shape.ops[i]);
    } else {
      merged.push(nodes[i]);
      if (i < nodes.length - 1) mergedOps.push(shape.ops[i]);
    }
  }
  return buildTree(merged, mergedOps);
}

/**
 * Draws an expression of one of the shapes. `unique` asks for a forced first
 * step (exactly one valid first operation); `different` asks that ignoring the
 * rule gives another result. Falls back to a fixed expression after many
 * attempts, so a session can never stall.
 */
export function generateExpression(random: RandomSource, shapes: Shape[], difficulty: G3Difficulty, options: { unique?: boolean; different?: boolean } = {}): OrderExpr {
  const limit = ORDER_LIMIT[difficulty];
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const shape = pick(random, shapes);
    const operands = drawOperands(random, shape, difficulty);
    const node = treeOf(operands, shape);
    const steps = solve(node, limit);
    if (!steps) continue;
    if (options.unique && steps[0].choices !== 1) continue;
    if (options.different && attempt < 300 && leftToRight(node) === valueOf(node) && ignoringBrackets(node) === valueOf(node)) continue;
    return { node, text: toText(node), value: steps[steps.length - 1].result, steps, numbers: operands, ops: shape.ops };
  }
  const operands = [3, 4, 5, 2];
  const shape = shapes[0].ops.length === 3 ? s(['+', '×', '-']) : s(['+', '×']);
  const node = treeOf(shape.ops.length === 3 ? operands : [3, 4, 5], shape);
  const steps = solve(node, limit)!;
  return { node, text: toText(node), value: steps[steps.length - 1].result, steps, numbers: shape.ops.length === 3 ? operands : [3, 4, 5], ops: shape.ops };
}

// --- activities ------------------------------------------------------------------------

const hintKey = (expr: OrderExpr) => (expr.node.kind === 'group' || expr.text.includes('(') ? `${PREFIX}.explain.brackets` : `${PREFIX}.explain.rank`);

const valueQuestion = (difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> => {
  const expr = generateExpression(random, SHAPES[difficulty], difficulty, { different: true });
  const answer = expr.value;
  const candidates = [leftToRight(expr.node), ignoringBrackets(expr.node), answer + 1, answer - 1, answer + 10, answer - 10, answer + 2];
  return makeQuestion({
    id: `g3ov-${index}`,
    prompt: expr.text,
    answer: String(answer),
    options: numberOptions(answer, candidates, random, { min: 0, max: ORDER_LIMIT[difficulty] * 2 }),
    payload: {
      promptKey: `${PREFIX}.value.prompt`,
      math: `${expr.text} = ?`,
      visual: { kind: 'none' },
      response: difficulty === 'hard' ? 'entry' : 'choice',
      optionStyle: 'text',
      explainKey: hintKey(expr),
      explainParams: { first: ltr(expr.steps[0].opText) },
    },
    grade: (value) => parseWholeNumber(value) === answer,
  });
};

/** Texts of the neighbouring pairs of numbers, e.g. `2 + 3`, `3 × 4`, `4 − 1`. */
export function pairTexts(expr: OrderExpr): string[] {
  return expr.ops.map((op, i) => toText(bin(op, num(expr.numbers[i]), num(expr.numbers[i + 1]))));
}

const firstQuestion = (difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> => {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const expr = generateExpression(random, FIRST_SHAPES[difficulty], difficulty, { unique: true });
    const pairs = pairTexts(expr);
    const answer = expr.steps[0].opText;
    if (new Set(pairs).size !== pairs.length || !pairs.includes(answer)) continue;
    return makeQuestion({
      id: `g3of-${index}`,
      prompt: expr.text,
      answer,
      options: shuffled(pairs, random),
      payload: {
        promptKey: `${PREFIX}.first.prompt`,
        math: expr.text,
        visual: { kind: 'none' },
        response: 'choice',
        optionStyle: 'text',
        explainKey: expr.text.includes('(') ? `${PREFIX}.first.explainBrackets` : `${PREFIX}.first.explainRank`,
      },
    });
  }
  throw new Error('order: cannot build a "which first" question');
};

const stepQuestion = (difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> => {
  const expr = generateExpression(random, SHAPES[difficulty], difficulty, { unique: true, different: true });
  const first = expr.steps[0];
  const answer = first.result;
  // Slips: the result of a neighbouring pair that must NOT be done first.
  const others = pairTexts(expr)
    .filter((text) => text !== first.opText)
    .map((text) => {
      const parsed = parseExpr(text);
      return parsed.ok ? valueOf(parsed.node) : NaN;
    });
  return makeQuestion({
    id: `g3os-${index}`,
    prompt: expr.text,
    answer: String(answer),
    options: numberOptions(answer, [...others, answer + 1, answer - 1, answer + 10], random, { min: 0, max: ORDER_LIMIT[difficulty] * 2 }),
    payload: {
      promptKey: `${PREFIX}.step.prompt`,
      math: expr.text,
      visual: { kind: 'none' },
      response: difficulty === 'hard' ? 'entry' : 'choice',
      optionStyle: 'text',
      explainKey: expr.text.includes('(') ? `${PREFIX}.explain.stepBrackets` : `${PREFIX}.explain.stepRank`,
    },
    grade: (value) => parseWholeNumber(value) === answer,
  });
};

export const ORDER_BUILDERS: Record<OrderSkillId, G3Builder> = {
  g3OrderValue: builderFor(valueQuestion),
  g3OrderFirst: builderFor(firstQuestion),
  g3OrderStep: builderFor(stepQuestion),
};

export const orderActivities: TrainingActivityDefinition<G3Payload>[] = ORDER_SKILL_IDS.map((id) => createG3Activity(id, `${PREFIX}.skills.${id}`, ORDER_BUILDERS[id]));
