/**
 * A06 - first compound exercises: chains of additions and subtractions read left to right, and comparing an
 * expression's value with a number. Built on the exact expression tree of the signed-numbers engine
 * (`src/signedNumbers/exprTree`) but with grade-1-safe ranges: every intermediate result stays inside
 * 1..max, nothing is negative, and there is no multiplication, no brackets, no signed numbers.
 */
import { chain, evaluate, isUndefined, num, toText, type Node, type Op } from '../../signedNumbers/exprTree';
import { shuffle } from '../../utils/shuffle';
import { defineGrade1Activity, rint, type G1Family, type G1Spec, type Rand } from './common';

export const FIRST_COMPOUND_ID = 'grade1FirstCompound';
export const FIRST_COMPOUND_LEVELS = ['basic', 'chain20', 'longChain'] as const;
export type CompoundLevel = (typeof FIRST_COMPOUND_LEVELS)[number];

const KEY = 'grade1.firstCompound';

export interface LevelShape {
  /** Largest value any intermediate or final result may take. */
  max: number;
  /** Number of terms in a chain (operations = terms - 1). */
  terms: number;
}

export function levelShape(level: string): LevelShape {
  if (level === 'basic') return { max: 10, terms: 3 };
  if (level === 'chain20') return { max: 20, terms: 3 };
  return { max: 20, terms: 4 };
}

export interface ChainSpec {
  first: number;
  steps: { op: '+' | '-'; value: number }[];
}

/** A random chain whose every partial result is inside 1..max. */
export function randomChain(random: Rand, { max, terms }: LevelShape): ChainSpec {
  const first = rint(random, 1, max - 1);
  let current = first;
  const steps: ChainSpec['steps'] = [];
  for (let i = 1; i < terms; i += 1) {
    const canAdd = current < max;
    const canSub = current > 1;
    const add = canAdd && (!canSub || random() < 0.5);
    if (add) {
      const value = rint(random, 1, Math.min(max - current, 9));
      steps.push({ op: '+', value });
      current += value;
    } else {
      const value = rint(random, 1, Math.min(current - 1, 9));
      steps.push({ op: '-', value });
      current -= value;
    }
  }
  return { first, steps };
}

export function chainNode(spec: ChainSpec): Node {
  return chain(
    num(spec.first),
    spec.steps.map(({ op, value }): [Op, Node] => [op, num(value)]),
  );
}

export interface ChainEvaluation {
  value: number;
  /** The result after each operation, in reading order. */
  partials: number[];
}

/** Exact value and every intermediate result, read from the expression tree (never `eval`). */
export function evaluateChain(node: Node): ChainEvaluation {
  const partials: number[] = [];
  const walk = (n: Node): void => {
    if (n.kind !== 'bin') return;
    walk(n.left);
    const v = evaluate(n);
    if (isUndefined(v) || v.d !== 1) throw new Error(`grade1 chain: ${toText(n)} is not a whole number`);
    partials.push(v.n);
  };
  walk(node);
  const top = evaluate(node);
  if (isUndefined(top) || top.d !== 1) throw new Error('grade1 chain: undefined');
  return { value: top.n, partials };
}

/** Throws unless the chain obeys the grade-1 rules: only + and -, whole numbers, every partial in 1..max. */
export function assertChainInRange(node: Node, max: number): ChainEvaluation {
  const check = (n: Node): void => {
    if (n.kind === 'num') return;
    if (n.kind !== 'bin' || (n.op !== '+' && n.op !== '-')) throw new Error(`grade1 chain: unexpected ${n.kind}`);
    check(n.left);
    check(n.right);
  };
  check(node);
  const result = evaluateChain(node);
  for (const p of result.partials) if (p < 1 || p > max) throw new Error(`grade1 chain: partial ${p} outside 1..${max} in ${toText(node)}`);
  return result;
}

type Ctx = { random: Rand; level: string };

function chainValue({ random, level }: Ctx): G1Spec {
  const shape = levelShape(level);
  const spec = randomChain(random, shape);
  const node = chainNode(spec);
  const { value, partials } = assertChainInRange(node, shape.max);
  const text = toText(node);
  // Typical slips: adding every number, or stopping after the first step.
  const addAll = spec.first + spec.steps.reduce((s, st) => s + st.value, 0);
  return {
    prompt: text,
    answer: String(value),
    wrong: [addAll, partials[0], value + 1, value - 1, value + 2, value - 2],
    range: [0, shape.max],
    model: { family: 'chainValue', textKey: `${KEY}.q.chain`, equation: `${text} = ?` },
  };
}

const SIGN_KEYS: Record<string, string> = { '<': `${KEY}.cmp.lt`, '=': `${KEY}.cmp.eq`, '>': `${KEY}.cmp.gt` };

function compareValue({ random, level }: Ctx): G1Spec {
  const shape = levelShape(level);
  // A two-term expression compared with a number keeps the first compound idea small.
  const spec = randomChain(random, { max: shape.max, terms: level === 'longChain' ? 3 : 2 });
  const node = chainNode(spec);
  const { value } = assertChainInRange(node, shape.max);
  const delta = [0, 0, -2, -1, 1, 2][rint(random, 0, 5)];
  const n = Math.min(shape.max, Math.max(1, value + delta));
  const expressionLeft = random() < 0.5;
  const text = toText(node);
  const left = expressionLeft ? value : n;
  const right = expressionLeft ? n : value;
  const answer = left < right ? '<' : left > right ? '>' : '=';
  const equation = expressionLeft ? `${text} ? ${n}` : `${n} ? ${text}`;
  return {
    prompt: equation,
    answer,
    options: ['<', '=', '>'],
    model: { family: 'compareValue', textKey: `${KEY}.q.compare`, equation, optionLabelKeys: SIGN_KEYS },
  };
}

/** Which expression is worth `target`? Exactly one option has that value; the others are one to three away. */
function matchValue({ random, level }: Ctx): G1Spec {
  const shape = levelShape(level);
  const target = rint(random, 4, shape.max);
  const terms = level === 'basic' ? 2 : 3;
  const make = (accept: (v: number) => boolean): string => {
    for (let i = 0; i < 400; i += 1) {
      const node = chainNode(randomChain(random, { max: shape.max, terms }));
      const { value } = assertChainInRange(node, shape.max);
      if (accept(value)) return toText(node);
    }
    throw new Error('grade1 matchValue: could not build an option');
  };
  const right = make((v) => v === target);
  const options = [right];
  while (options.length < 3) {
    const wrong = make((v) => v !== target && Math.abs(v - target) <= 3);
    if (!options.includes(wrong)) options.push(wrong);
  }
  return {
    prompt: `? = ${target}`,
    answer: right,
    options: shuffle(options, random),
    model: { family: 'matchValue', textKey: `${KEY}.q.match`, textParams: { n: target } },
  };
}

export const FIRST_COMPOUND_FAMILIES: G1Family[] = [
  { id: 'chainValue', levels: FIRST_COMPOUND_LEVELS, make: chainValue },
  { id: 'compareValue', levels: FIRST_COMPOUND_LEVELS, make: compareValue },
  { id: 'matchValue', levels: FIRST_COMPOUND_LEVELS, make: matchValue },
];

export const FIRST_COMPOUND_CONFIG = {
  id: FIRST_COMPOUND_ID,
  i18nPrefix: KEY,
  families: FIRST_COMPOUND_FAMILIES,
  levels: FIRST_COMPOUND_LEVELS,
  rulesVersion: 1,
};

export const firstCompoundActivity = defineGrade1Activity(FIRST_COMPOUND_CONFIG);
