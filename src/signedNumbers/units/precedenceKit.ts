/**
 * Random, exactly-evaluable expression trees for the order-of-operations
 * generators, and the bounded enumeration that proves a "make this target"
 * task has an answer.
 *
 * A tree is only accepted when every step of its worked solution is defined,
 * small, and (in integer mode) a whole number — so a child never meets a
 * surprise remainder or a division by zero unless the question is *about*
 * division by zero.
 */
import { abs, cmp, hasTerminatingDecimal, rat, type Rational } from '../rational';
import { UNDEFINED, applyOp, bin, evaluate, fr, grp, isUndefined, num, type Node, type Op, type Value } from '../exprTree';
import { trace } from '../exprSolver';
import { pickRandom, randomInt, type Random } from '../generatorKit';

export type LeafStyle = 'int' | 'decimal' | 'fraction';

export interface GenConfig {
  minOps: number;
  maxOps: number;
  ops?: Op[];
  style: LeafStyle;
  /** Chance that a leaf is negative. */
  negatives: number;
  /** Chance of a redundant (not required) bracket around a sub-expression. */
  extraGroups: number;
  /** Largest magnitude any intermediate value may reach. */
  limit: number;
  /** In int mode every step is a whole number. Otherwise any exact rational is fine. */
  wholeSteps: boolean;
  /** Largest leaf magnitude (integers). */
  leafMax: number;
}

export const ALL_OPS: Op[] = ['+', '-', '×', '÷'];
const precedence = (op: Op): number => (op === '×' || op === '÷' ? 2 : 1);

export function leaf(random: Random, config: GenConfig): Node {
  const negative = random() < config.negatives;
  let value: Rational;
  if (config.style === 'decimal' && random() < 0.5) {
    let tenths = randomInt(random, 2, 39);
    if (tenths % 10 === 0) tenths += 1;
    value = rat(tenths, 10);
    return num(negative ? rat(-tenths, 10) : value, 'decimal');
  }
  if (config.style === 'fraction' && random() < 0.6) {
    const den = pickRandom(random, [2, 3, 4, 5, 6]);
    const n = randomInt(random, 1, den - 1);
    return num(rat(negative ? -n : n, den), 'fraction');
  }
  const magnitude = randomInt(random, 1, config.leafMax);
  return num(negative ? -magnitude : magnitude);
}

function wrap(child: Node, parent: Op, side: 'left' | 'right', random: Random, extra: number): Node {
  if (child.kind !== 'bin') return child;
  const required = precedence(child.op) < precedence(parent) || (precedence(child.op) === precedence(parent) && side === 'right');
  return required || random() < extra ? grp(child) : child;
}

function generate(random: Random, ops: number, config: GenConfig): Node {
  if (ops === 0) return leaf(random, config);
  const leftOps = randomInt(random, 0, ops - 1);
  const op = pickRandom(random, config.ops ?? ALL_OPS);
  const left = generate(random, leftOps, config);
  const right = generate(random, ops - 1 - leftOps, config);
  return bin(op, wrap(left, op, 'left', random, config.extraGroups), wrap(right, op, 'right', random, config.extraGroups));
}

/** A group that holds another group is drawn with square brackets, as on paper. */
export function squareNested(node: Node, insideGroup = false): Node {
  switch (node.kind) {
    case 'group': {
      const inner = squareNested(node.arg, true);
      const holdsGroup = hasGroup(node.arg);
      return { ...node, arg: inner, bracket: holdsGroup ? 'square' : 'round' };
    }
    case 'bin':
      return { ...node, left: squareNested(node.left, insideGroup), right: squareNested(node.right, insideGroup) };
    case 'neg':
    case 'abs':
    case 'sqrt':
      return { ...node, arg: squareNested(node.arg, insideGroup) };
    case 'pow':
      return { ...node, base: squareNested(node.base, insideGroup) };
    case 'frac':
      return { ...node, num: squareNested(node.num, insideGroup), den: squareNested(node.den, insideGroup) };
    default:
      return node;
  }
}

export function hasGroup(node: Node): boolean {
  switch (node.kind) {
    case 'group':
      return true;
    case 'bin':
      return hasGroup(node.left) || hasGroup(node.right);
    case 'neg':
    case 'abs':
    case 'sqrt':
      return hasGroup(node.arg);
    case 'pow':
      return hasGroup(node.base);
    case 'frac':
      return hasGroup(node.num) || hasGroup(node.den);
    default:
      return false;
  }
}

export function groupDepth(node: Node): number {
  switch (node.kind) {
    case 'group':
      return 1 + groupDepth(node.arg);
    case 'bin':
      return Math.max(groupDepth(node.left), groupDepth(node.right));
    case 'neg':
    case 'abs':
    case 'sqrt':
      return groupDepth(node.arg);
    case 'pow':
      return groupDepth(node.base);
    case 'frac':
      return Math.max(groupDepth(node.num), groupDepth(node.den));
    default:
      return 0;
  }
}

/** Does every step of the worked solution stay defined, small and (optionally) whole? */
export function wellBehaved(tree: Node, config: Pick<GenConfig, 'limit' | 'wholeSteps'> & { style?: LeafStyle }): boolean {
  let result;
  try {
    result = trace(tree);
  } catch {
    return false;
  }
  if (result.outcome !== 'value') return false;
  for (const step of result.steps) {
    if (isUndefined(step.value)) return false;
    if (cmp(abs(step.value), rat(config.limit)) > 0) return false;
    if (config.wholeSteps && step.value.d !== 1) return false;
    if (config.style === 'decimal' && !hasTerminatingDecimal(step.value)) return false;
    if (config.style === 'fraction' && step.value.d > 40) return false;
  }
  return true;
}

export interface RandomTreeOptions {
  /** Retry until this holds as well. */
  accept?: (tree: Node) => boolean;
}

export function randomTree(random: Random, config: GenConfig, options: RandomTreeOptions = {}): Node {
  for (let attempt = 0; attempt < 600; attempt += 1) {
    const ops = randomInt(random, config.minOps, config.maxOps);
    const tree = squareNested(generate(random, ops, config));
    if (!wellBehaved(tree, config)) continue;
    if (options.accept && !options.accept(tree)) continue;
    return tree;
  }
  throw new Error('could not generate an expression');
}

export function fractionBarTree(random: Random, config: GenConfig, minPartOps: number, maxPartOps: number): Node {
  for (let attempt = 0; attempt < 600; attempt += 1) {
    const top = squareNested(generate(random, randomInt(random, minPartOps, maxPartOps), config));
    const bottom = squareNested(generate(random, randomInt(random, minPartOps, maxPartOps), config));
    const tree = fr(top, bottom);
    if (top.kind === 'num' || bottom.kind === 'num') continue;
    const bottomValue = evaluate(bottom);
    if (isUndefined(bottomValue) || bottomValue.n === 0) continue;
    if (!wellBehaved(top, config) || !wellBehaved(bottom, config)) continue;
    if (!wellBehaved(tree, { limit: config.limit, wholeSteps: false })) continue;
    return tree;
  }
  throw new Error('could not generate a fraction-bar expression');
}

// --- enumeration (bounded) ---------------------------------------------------------------------------------

export interface Candidate {
  node: Node;
  value: Value;
}

function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items];
  const out: T[][] = [];
  items.forEach((item, index) => {
    const rest = [...items.slice(0, index), ...items.slice(index + 1)];
    for (const tail of permutations(rest)) out.push([item, ...tail]);
  });
  return out;
}

/** Every full parenthesization of numbers joined by the given operators, in the given order. */
export function parenthesizations(numbers: Node[], ops: Op[]): Node[] {
  if (numbers.length === 1) return [numbers[0]];
  const out: Node[] = [];
  for (let split = 1; split < numbers.length; split += 1) {
    const lefts = parenthesizations(numbers.slice(0, split), ops.slice(0, split - 1));
    const rights = parenthesizations(numbers.slice(split), ops.slice(split));
    for (const left of lefts) {
      for (const right of rights) {
        out.push(bin(ops[split - 1], left.kind === 'bin' ? grp(left) : left, right.kind === 'bin' ? grp(right) : right));
      }
    }
  }
  return out;
}

/**
 * Every expression that uses each number exactly once, in any order, with
 * any allowed binary operators and any bracketing. Bounded: at most 4
 * numbers (7680 candidates). Used to prove a construction task is solvable
 * and to list every valid answer in tests.
 */
export function enumerateExpressions(values: Rational[], ops: Op[]): Candidate[] {
  if (values.length > 4) throw new Error('enumeration is bounded to four numbers');
  const out: Candidate[] = [];
  const opSequences = (length: number): Op[][] => (length === 0 ? [[]] : opSequences(length - 1).flatMap((seq) => ops.map((op) => [...seq, op])));
  for (const order of permutations(values)) {
    const leaves = order.map((value) => num(value));
    for (const sequence of opSequences(values.length - 1)) {
      for (const node of parenthesizations(leaves, sequence)) out.push({ node, value: evaluate(node) });
    }
  }
  return out;
}

export { UNDEFINED, applyOp };
