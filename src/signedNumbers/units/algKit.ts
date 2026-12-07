/**
 * Helpers shared by the Grade 7 algebra generators (variables, words to
 * expressions, patterns, substitution, equality of expressions): reading
 * trusted expression text, exact evaluation, substitution, choice questions
 * built from tagged options, and the dot-pattern figures.
 */
import { eq, rat, type Rational } from '../rational';
import { evaluate, isUndefined, replaceAt, bin, num, vr, type Node } from '../exprTree';
import { algNode, equivalentTrees } from '../algebra/algExpr';
import { algText } from '../algebra/algPrint';
import { buildSession, defineSignedActivity, familyForIndex, newSeed, randomInt, shuffle, type Random } from '../generatorKit';
import type { TrainingMode } from '../../types/training';
import type { AlgFigure, ChoiceOption, SignedDifficulty, SignedQuestion, Trap } from '../question';
import { factory, type Body, type Ctx } from './mulDivKit';

export type { Body, Ctx };

export const K = (name: string): string => `algebraUnit.${name}`;
export const makeFor = factory;

export const ALL_TIERS: SignedDifficulty[] = ['basic', 'intermediate', 'advanced'];

/** Trusted expression text to a tree. */
export const T = (text: string, vars: readonly string[] = ['x']): Node => algNode(text, vars);

/** The canonical way an expression is shown to a student (`3(x + 2)`, `x^2`, `5 − x`). */
export const shown = (text: string, vars: readonly string[] = ['x']): string => algText(T(text, vars));

export const rationalEnv = (env: Record<string, number | Rational>): Record<string, Rational> =>
  Object.fromEntries(Object.entries(env).map(([name, value]) => [name, typeof value === 'number' ? rat(value) : value]));

/** The exact value of an expression at an input; throws when it is undefined (a generator bug unless the question is about that). */
export function valueAt(text: string | Node, env: Record<string, number | Rational>, vars: readonly string[] = Object.keys(env)): Rational {
  const node = typeof text === 'string' ? T(text, vars) : text;
  const value = evaluate(node, rationalEnv(env));
  if (isUndefined(value)) throw new Error(`undefined value: ${typeof text === 'string' ? text : algText(text)}`);
  return value;
}

/** Replaces each variable by a number, keeping the structure (so the worked solution starts from `2 × (−3)^2`). */
export function substitute(node: Node, env: Record<string, Rational>): Node {
  switch (node.kind) {
    case 'var':
      return env[node.name] ? num(env[node.name]) : node;
    case 'num':
      return node;
    case 'neg':
    case 'abs':
    case 'group':
    case 'sqrt':
      return { ...node, arg: substitute(node.arg, env) };
    case 'pow':
      return { ...node, base: substitute(node.base, env) };
    case 'bin':
      return { ...node, left: substitute(node.left, env), right: substitute(node.right, env) };
    case 'frac':
      return { ...node, num: substitute(node.num, env), den: substitute(node.den, env) };
  }
}

export { bin, num, vr, replaceAt, eq, equivalentTrees };

/** Every expression text pair equal for all inputs? Throws when either is outside the polynomial grammar (a generator bug). */
export function sameEverywhere(a: string, b: string, vars: readonly string[] = ['x']): boolean {
  const result = equivalentTrees(T(a, vars), T(b, vars));
  if (result === null) throw new Error(`not polynomial: ${a} / ${b}`);
  return result;
}

// --- choice questions from tagged options --------------------------------------------------------------------------

export interface Option {
  /** Id and, unless `labelKey` is given, the maths shown. */
  id: string;
  labelKey?: string;
  labelValues?: Record<string, string | number>;
  /** The message for choosing this option, when it is wrong. */
  why?: string;
  whyValues?: Record<string, string | number>;
  right?: boolean;
}

/** A shuffled choice response with one trap message per wrong option. */
export function choiceOf(options: Option[], random: Random): { response: Extract<SignedQuestion['response'], { type: 'choice' }>; traps: Trap[]; answerText: string } {
  const order = shuffle(options, random);
  const choices: ChoiceOption[] = order.map((option) => ({
    id: option.id,
    ...(option.labelKey ? { labelKey: option.labelKey, ...(option.labelValues ? { labelValues: option.labelValues } : {}) } : { label: option.id }),
  }));
  const correct = options.filter((option) => option.right).map((option) => option.id);
  return {
    response: { type: 'choice', options: choices, correctIds: correct },
    traps: options.filter((option) => !option.right && option.why).map((option) => ({ answer: option.id, messageKey: option.why!, values: option.whyValues })),
    answerText: correct[0],
  };
}

export const unique = <T>(items: T[]): T[] => [...new Set(items)];

/** Picks `count` different items. */
export function pickMany<T>(items: readonly T[], count: number, random: Random): T[] {
  return shuffle([...items], random).slice(0, count);
}

// --- dot patterns -------------------------------------------------------------------------------------------------------

export type PatternShape =
  | { kind: 'rows'; fixed: number; grow: number }
  | { kind: 'square' }
  | { kind: 'rectangle' }
  | { kind: 'lShape' };

/** Dots of one stage; `units` is the number of growing units (1, 2, 3 ...). */
export function stageCells(shape: PatternShape, units: number): [number, number, 'fixed' | 'grow'][] {
  const cells: [number, number, 'fixed' | 'grow'][] = [];
  switch (shape.kind) {
    case 'rows':
      for (let row = 0; row < shape.grow; row += 1) for (let col = 0; col < units; col += 1) cells.push([col, row, 'grow']);
      for (let k = 0; k < shape.fixed; k += 1) cells.push([units, k, 'fixed']);
      break;
    case 'square':
      for (let row = 0; row < units; row += 1) for (let col = 0; col < units; col += 1) cells.push([col, row, 'grow']);
      break;
    case 'rectangle':
      for (let row = 0; row < units; row += 1) for (let col = 0; col < units; col += 1) cells.push([col, row, 'grow']);
      for (let row = 0; row < units; row += 1) cells.push([units, row, 'fixed']);
      break;
    case 'lShape':
      for (let col = 0; col < units; col += 1) cells.push([col, 0, 'grow']);
      for (let row = 1; row < units; row += 1) cells.push([0, row, 'grow']);
      break;
  }
  return cells;
}

/** The rule of a pattern as text in the stage number `n`, when stages are numbered from `first` (the stage with `u` units is stage `first + u - 1`). */
export function patternRuleText(shape: PatternShape, first: number, variable = 'n'): string {
  const units = first === 1 ? variable : first === 0 ? `(${variable} + 1)` : `(${variable} − ${first - 1})`;
  switch (shape.kind) {
    case 'rows':
      return `${shape.grow === 1 ? '' : shape.grow}${units}+${shape.fixed}`;
    case 'square':
      return `${units}^2`;
    case 'rectangle':
      return `${units}(${units}+1)`;
    case 'lShape':
      return `2${units}−1`;
  }
}

/** Number of dots at a given stage number, from the rule (independent of the drawing). */
export function patternCount(shape: PatternShape, first: number, stage: number): number {
  const units = stage - first + 1;
  switch (shape.kind) {
    case 'rows':
      return shape.grow * units + shape.fixed;
    case 'square':
      return units * units;
    case 'rectangle':
      return units * (units + 1);
    case 'lShape':
      return 2 * units - 1;
  }
}

export function patternFigure(shape: PatternShape, first: number, shownStages = 3): AlgFigure {
  return { kind: 'dots', first, stages: Array.from({ length: shownStages }, (_, index) => ({ cells: stageCells(shape, index + 1) })) };
}

// --- one unit: families by tier, builders, session generator, activity -------------------------------------------------------

export interface AlgUnitConfig {
  /** The `Game.id`. */
  id: string;
  /** i18n prefix holding `gameName`, `gameDescription` and `difficulty.*`. */
  prefix: string;
  unit: SignedQuestion['unit'];
  families: Record<SignedDifficulty, string[]>;
  /** Direct-answer families offered in the optional fluency challenge (none: no challenge). */
  fluency: string[];
  builders: Record<string, (ctx: Ctx) => SignedQuestion>;
}

export function defineAlgUnit(config: AlgUnitConfig) {
  const build = (input: { family: string; difficulty: SignedDifficulty; random: Random; id: string }): SignedQuestion => {
    const builder = config.builders[input.family];
    if (!builder) throw new Error(`unknown ${config.unit} family ${input.family}`);
    return builder({ random: input.random, difficulty: input.difficulty, id: input.id });
  };
  const generate = (input: { difficulty: SignedDifficulty; count: number; seed?: number; mode?: TrainingMode }) => {
    const seed = input.seed ?? newSeed();
    const families = input.mode === 'challenge' && config.fluency.length > 0 ? config.fluency : config.families[input.difficulty];
    const offset = seed % families.length;
    return buildSession(input.count, seed, (index, random) => {
      const family = familyForIndex(families, index, random, offset);
      const id = `${config.unit}-${input.difficulty}-${index}-${family}-${randomInt(random, 0, 99999)}`;
      return build({ family, difficulty: input.difficulty, random, id });
    });
  };
  const activity = defineSignedActivity({ id: config.id, i18nPrefix: config.prefix, rulesVersion: 1, fluency: config.fluency.length > 0, generate });
  return { build, generate, activity };
}
