import { builderFor, createG5Activity, entryOr, fmt, numericQuestion, pick, randomInt, textQuestion, type G5Builder, type RandomSource } from './common';
import type { G5Difficulty } from './types';

/**
 * Book 15 chapter D (pp. 46-53): the four operations in one exercise, multiplication and division before addition and
 * subtraction, parentheses first, left to right otherwise. Exercises are small trees (`Node`): the printed text and the
 * value both come from the same tree, so they cannot disagree. Every step is a whole number, never negative.
 */

export type Op = '+' | '−' | '×' | ':';
export type Node = number | { op: Op; left: Node; right: Node; paren: boolean };

const PREC: Record<Op, number> = { '+': 1, '−': 1, '×': 2, ':': 2 };

export function isLeaf(node: Node): node is number {
  return typeof node === 'number';
}

/** The value, or null when a step is not a whole number >= 0 (so the exercise is not allowed). */
export function evaluate(node: Node): number | null {
  if (isLeaf(node)) return node;
  const left = evaluate(node.left);
  const right = evaluate(node.right);
  if (left === null || right === null) return null;
  switch (node.op) {
    case '+':
      return left + right;
    case '−':
      return left >= right ? left - right : null;
    case '×':
      return left * right;
    case ':':
      return right > 0 && left % right === 0 ? left / right : null;
  }
}

function needsParen(parent: { op: Op }, child: Node, side: 'left' | 'right'): boolean {
  if (isLeaf(child)) return false;
  if (PREC[child.op] < PREC[parent.op]) return true;
  if (PREC[child.op] === PREC[parent.op] && side === 'right') return true;
  return child.paren;
}

/** The exercise as text; thousands separators are added by `fmtText` at display time. */
export function print(node: Node): string {
  if (isLeaf(node)) return fmt(node);
  const side = (child: Node, where: 'left' | 'right'): string => (needsParen(node, child, where) ? `(${print(child)})` : print(child));
  return `${side(node.left, 'left')} ${node.op} ${side(node.right, 'right')}`;
}

export function opCount(node: Node): number {
  return isLeaf(node) ? 0 : 1 + opCount(node.left) + opCount(node.right);
}

export function hasParen(node: Node): boolean {
  if (isLeaf(node)) return false;
  return needsParen(node, node.left, 'left') || needsParen(node, node.right, 'right') || hasParen(node.left) || hasParen(node.right);
}

/** The operation that is done first: inside parentheses first, then x and : before + and -, then left to right. */
export function firstStep(node: Node): { op: Op; left: number; right: number } | null {
  const candidates: { op: Op; left: number; right: number; inParen: boolean }[] = [];
  const collect = (current: Node, inParen: boolean): void => {
    if (isLeaf(current)) return;
    if (isLeaf(current.left) && isLeaf(current.right)) candidates.push({ op: current.op, left: current.left, right: current.right, inParen });
    collect(current.left, inParen || needsParen(current, current.left, 'left'));
    collect(current.right, inParen || needsParen(current, current.right, 'right'));
  };
  collect(node, false);
  if (candidates.length === 0) return null;
  const pool = candidates.some((candidate) => candidate.inParen) ? candidates.filter((candidate) => candidate.inParen) : candidates;
  const best = pool.reduce((chosen, candidate) => (PREC[candidate.op] > PREC[chosen.op] ? candidate : chosen));
  return { op: best.op, left: best.left, right: best.right };
}

// --- generating exercises --------------------------------------------------------------------------------------------------------------

const OPS: Op[] = ['+', '−', '×', ':'];

function leafFor(difficulty: G5Difficulty, random: RandomSource, op: Op): number {
  if (difficulty === 'basic') return randomInt(random, 2, 12);
  const unit = difficulty === 'intermediate' ? pick(random, [10, 100, 1000]) : pick(random, [10, 100, 1000, 10000]);
  const digit = randomInt(random, 2, 9);
  if (op === '×' || op === ':') return pick(random, [digit * 10, digit, digit * 100, randomInt(random, 11, 40)]);
  return digit * unit + (random() < 0.3 ? randomInt(random, 1, 9) * (unit / 10) : 0);
}

function build(difficulty: G5Difficulty, random: RandomSource, ops: number, forceParen: boolean): Node {
  const make = (count: number): Node => {
    if (count === 0) return 0;
    const op = pick(random, OPS);
    const leftCount = randomInt(random, 0, count - 1);
    const left = make(leftCount);
    const right = make(count - 1 - leftCount);
    const fillLeaf = (node: Node): Node => (isLeaf(node) ? leafFor(difficulty, random, op) : node);
    return { op, left: fillLeaf(left), right: fillLeaf(right), paren: forceParen && count < ops && random() < 0.7 };
  };
  return make(ops);
}

export interface OrderSpec {
  tree: Node;
  value: number;
}

export function generateOrder(difficulty: G5Difficulty, random: RandomSource, options: { needParen?: boolean; ops?: number } = {}): OrderSpec {
  const ops = options.ops ?? (difficulty === 'hard' ? 3 : 2);
  for (let attempt = 0; attempt < 3000; attempt += 1) {
    const tree = build(difficulty, random, ops, difficulty !== 'basic');
    const value = evaluate(tree);
    if (value === null || value < 1 || value > 2_000_000_000) continue;
    const text = print(tree);
    if (difficulty === 'basic' && /\(/.test(text)) continue;
    if ((options.needParen ?? difficulty === 'hard') && !hasParen(tree)) continue;
    if (!(OPS.some((op) => text.includes(` ${op} `)))) continue;
    // Mixed precedence is the point of the topic: at least one of x or : together with + or -.
    const kinds = new Set(text.match(/ [+−×:] /g)?.map((value) => PREC[value.trim() as Op]));
    if (kinds.size < 2 && difficulty !== 'hard') continue;
    return { tree, value };
  }
  const tree: Node = { op: '−', left: 2_750_000, right: { op: '×', left: 250_000, right: 4, paren: false }, paren: false };
  return { tree, value: 1_750_000 };
}

export function assertSoundOrder(spec: OrderSpec, difficulty: G5Difficulty): void {
  if (evaluate(spec.tree) !== spec.value) throw new Error('order: the value does not match the tree');
  if (difficulty === 'basic' && opCount(spec.tree) !== 2) throw new Error('order: basic has two operations');
  if (difficulty === 'hard' && opCount(spec.tree) !== 3) throw new Error('order: hard has three operations');
}

/** The usual slip: evaluating strictly left to right. */
export function leftToRight(node: Node): number | null {
  const flat = (current: Node): (number | Op)[] => {
    if (isLeaf(current)) return [current];
    const left = needsParen(current, current.left, 'left') ? [leftToRightValue(current.left)] : flat(current.left);
    const right = needsParen(current, current.right, 'right') ? [leftToRightValue(current.right)] : flat(current.right);
    return [...left, current.op, ...right];
  };
  const leftToRightValue = (inner: Node): number => leftToRight(inner) ?? 0;
  const items = flat(node);
  let total = items[0] as number;
  for (let i = 1; i < items.length; i += 2) {
    const op = items[i] as Op;
    const next = items[i + 1] as number;
    total = op === '+' ? total + next : op === '−' ? total - next : op === '×' ? total * next : total / next;
  }
  return Number.isInteger(total) && total >= 0 ? total : null;
}

export const evalBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateOrder(difficulty, random);
  assertSoundOrder(spec, difficulty);
  const text = print(spec.tree);
  const slip = leftToRight(spec.tree);
  return numericQuestion({
    id: `g5o-${index}`,
    prompt: text,
    answer: spec.value,
    wrong: [slip ?? spec.value + 10, spec.value + 10, spec.value * 10, Math.max(0, spec.value - 10), Math.floor(spec.value / 10)],
    range: { min: 0, max: 20_000_000_000 },
    random,
    payload: { promptKey: 'grade5N.order.q.eval', math: `${text} = ?`, response: entryOr(difficulty, 'intermediate'), explainKey: 'grade5N.order.x.eval', explainParams: { value: fmt(spec.value) } },
  });
});

// --- which operation first --------------------------------------------------------------------------------------------------------------

export const firstBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateOrder(difficulty, random, { needParen: difficulty !== 'basic' ? random() < 0.5 : false, ops: difficulty === 'hard' ? 3 : 2 });
  const step = firstStep(spec.tree);
  if (!step) throw new Error('order: no first step');
  const text = print(spec.tree);
  const label = (s: { op: Op; left: number; right: number }): string => `${fmt(s.left)} ${s.op} ${fmt(s.right)}`;
  // Wrong options: the other operations of the exercise, then the same numbers with a different sign.
  const others: string[] = [];
  const collect = (node: Node): void => {
    if (isLeaf(node)) return;
    if (isLeaf(node.left) && isLeaf(node.right)) others.push(label({ op: node.op, left: node.left, right: node.right }));
    collect(node.left);
    collect(node.right);
  };
  collect(spec.tree);
  const answer = label(step);
  const swapped = OPS.filter((op) => op !== step.op).map((op) => label({ op, left: step.left, right: step.right }));
  const wrong = [...others.filter((value) => value !== answer), ...swapped];
  return textQuestion({
    id: `g5f-${index}`,
    prompt: text,
    answer,
    wrong,
    random,
    payload: { promptKey: 'grade5N.order.q.first', math: text, optionStyle: 'order', explainKey: 'grade5N.order.x.first', explainParams: { step: answer } },
  });
});

// --- fill in the signs -------------------------------------------------------------------------------------------------------------------

export interface SignsSpec {
  numbers: [number, number, number];
  signs: [Op, Op];
  value: number;
}

function evalSigns(numbers: readonly [number, number, number], signs: readonly [Op, Op]): number | null {
  const tree: Node = (() => {
    const [a, b, c] = numbers;
    if (PREC[signs[1]] > PREC[signs[0]]) return { op: signs[0], left: a, right: { op: signs[1], left: b, right: c, paren: false }, paren: false };
    return { op: signs[1], left: { op: signs[0], left: a, right: b, paren: false }, right: c, paren: false };
  })();
  return evaluate(tree);
}

export function evalSignsPublic(numbers: readonly [number, number, number], signs: readonly [Op, Op]): number | null {
  return evalSigns(numbers, signs);
}

export function generateSigns(difficulty: G5Difficulty, random: RandomSource): SignsSpec & { options: [Op, Op][] } {
  for (let attempt = 0; attempt < 2000; attempt += 1) {
    const pool = difficulty === 'basic' ? [2, 3, 4, 5, 6, 8, 10, 12] : difficulty === 'intermediate' ? [20, 30, 40, 50, 100, 200, 500, 1000] : [500, 1000, 5000, 25000, 60000, 100, 30000, 10000];
    const numbers: [number, number, number] = [pick(random, pool), pick(random, pool), pick(random, pool)];
    const signs: [Op, Op] = [pick(random, OPS), pick(random, OPS)];
    const value = evalSigns(numbers, signs);
    if (value === null) continue;
    if (difficulty === 'basic' && (signs[0] === ':' || signs[1] === ':')) continue;
    // Four candidate sign pairs, exactly one of which gives the value.
    const all: [Op, Op][] = OPS.flatMap((a) => OPS.map((b): [Op, Op] => [a, b]));
    const same = all.filter((pair) => evalSigns(numbers, pair) === value);
    if (same.length !== 1) continue;
    const others = all.filter((pair) => pair[0] !== signs[0] || pair[1] !== signs[1]);
    const chosen = [signs];
    const shuffledOthers = others.slice().sort((x, y) => (x[0] + x[1]).localeCompare(y[0] + y[1]));
    while (chosen.length < 4) {
      const next = shuffledOthers.splice(randomInt(random, 0, shuffledOthers.length - 1), 1)[0];
      chosen.push(next);
    }
    return { numbers, signs, value, options: chosen };
  }
  return { numbers: [60000, 30000, 10000], signs: ['−', '+'], value: 40000, options: [['−', '+'], ['+', '+'], ['×', '+'], [':', '−']] };
}

export function assertSoundSigns(spec: SignsSpec & { options: [Op, Op][] }): void {
  if (evalSigns(spec.numbers, spec.signs) !== spec.value) throw new Error('signs: the answer does not give the value');
  const matching = spec.options.filter((pair) => evalSigns(spec.numbers, pair) === spec.value);
  if (matching.length !== 1) throw new Error('signs: exactly one option must work');
  if (new Set(spec.options.map((pair) => pair.join(''))).size !== 4) throw new Error('signs: options must differ');
}

export const signsBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateSigns(difficulty, random);
  assertSoundSigns(spec);
  const [a, b, c] = spec.numbers;
  const label = (pair: readonly [Op, Op]): string => `${pair[0]} , ${pair[1]}`;
  return textQuestion({
    id: `g5g-${index}`,
    prompt: `${a} ? ${b} ? ${c} = ${spec.value}`,
    answer: label(spec.signs),
    wrong: spec.options.filter((pair) => pair !== spec.signs).map(label),
    random,
    payload: {
      promptKey: 'grade5N.order.q.signs',
      math: `${fmt(a)} ? ${fmt(b)} ? ${fmt(c)} = ${fmt(spec.value)}`,
      optionStyle: 'order',
      explainKey: 'grade5N.order.x.signs',
      explainParams: { exercise: `${fmt(a)} ${spec.signs[0]} ${fmt(b)} ${spec.signs[1]} ${fmt(c)}` },
    },
  });
});

// --- parentheses -------------------------------------------------------------------------------------------------------------------------

export interface ParenSpec {
  numbers: [number, number, number];
  signs: [Op, Op];
  versions: { text: string; value: number }[];
  targetIndex: number;
}

export function generateParens(difficulty: G5Difficulty, random: RandomSource): ParenSpec {
  for (let attempt = 0; attempt < 3000; attempt += 1) {
    const pool = difficulty === 'basic' ? [2, 3, 4, 5, 6, 8, 10, 12] : difficulty === 'intermediate' ? [20, 30, 40, 50, 100, 200, 400, 1000, 6000] : [500, 1000, 5000, 25000, 60000, 100, 30000, 10000, 120];
    const numbers: [number, number, number] = [pick(random, pool), pick(random, pool), pick(random, pool)];
    const signs: [Op, Op] = [pick(random, OPS), pick(random, OPS)];
    if (PREC[signs[0]] === PREC[signs[1]]) continue;
    const [a, b, c] = numbers;
    const left: Node = { op: signs[1], left: { op: signs[0], left: a, right: b, paren: true }, right: c, paren: false };
    const right: Node = { op: signs[0], left: a, right: { op: signs[1], left: b, right: c, paren: true }, paren: false };
    const leftValue = evaluate(left);
    const rightValue = evaluate(right);
    if (leftValue === null || rightValue === null || leftValue === rightValue || leftValue < 1 || rightValue < 1) continue;
    return { numbers, signs, versions: [{ text: print(left), value: leftValue }, { text: print(right), value: rightValue }], targetIndex: random() < 0.5 ? 0 : 1 };
  }
  return { numbers: [2, 3, 4], signs: ['+', '×'], versions: [{ text: '(2 + 3) × 4', value: 20 }, { text: '2 + (3 × 4)', value: 14 }], targetIndex: 0 };
}

export function assertSoundParens(spec: ParenSpec): void {
  if (spec.versions.length !== 2 || spec.versions[0].value === spec.versions[1].value) throw new Error('parens: the two versions must differ');
  if (!spec.versions.every((version) => /\(/.test(version.text))) throw new Error('parens: both versions show their parentheses');
}

export const parensBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateParens(difficulty, random);
  assertSoundParens(spec);
  const target = spec.versions[spec.targetIndex];
  const other = spec.versions[1 - spec.targetIndex];
  const [a, b, c] = spec.numbers;
  const plainText = `${fmt(a)} ${spec.signs[0]} ${fmt(b)} ${spec.signs[1]} ${fmt(c)}`;
  return textQuestion({
    id: `g5p-${index}`,
    prompt: `${plainText} = ${target.value}`,
    answer: target.text,
    wrong: [other.text],
    howMany: 1,
    random,
    payload: { promptKey: 'grade5N.order.q.parens', math: `${plainText} = ${fmt(target.value)}`, optionStyle: 'order', explainKey: 'grade5N.order.x.parens', explainParams: { exercise: target.text, value: fmt(target.value) } },
  });
});

export const ORDER_SKILLS = ['g5OrderEval', 'g5OrderFirst', 'g5OrderSigns', 'g5OrderParens'] as const;
export const ORDER_BUILDERS = { g5OrderEval: evalBuilder, g5OrderFirst: firstBuilder, g5OrderSigns: signsBuilder, g5OrderParens: parensBuilder };
export const orderActivities = ORDER_SKILLS.map((id) => createG5Activity(id, `grade5N.order.skills.${id}`, ORDER_BUILDERS[id]));
