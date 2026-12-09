/**
 * Shared helpers for the three Signed Numbers question generators, plus the
 * soundness checker every generated question must pass.
 *
 * Generators stay deterministic: all randomness comes from the seeded random
 * function they are handed, so a seed reproduces a session exactly and a test
 * can run thousands of seeds looking for an unsolvable or ambiguous question.
 */
import type {
  TrainingActivityDefinition,
  TrainingCapabilities,
  TrainingMode,
  TrainingQuestion,
} from '../types/training';
import { createSeededRandom, pickRandom, randomInt } from '../utils/seededRandom';
import { shuffle } from '../utils/shuffle';
import {
  abs,
  cmp,
  eq,
  formatRational,
  neg,
  parseRational,
  rat,
  sign,
  uniqueValues,
  type NumberStyle,
  type Rational,
} from './rational';
import {
  anchorsDetermineScale,
  containsValue,
  intervalCount,
  isValidScale,
  labeledIndices,
  type LineScale,
} from './numberLineModel';
import { figureProblems, encodePoints, uniquePoints } from './plane/planeModel';
import { figureProblems as angleFigureProblems } from './angles/angleModel';
import { figureProblems as polyFigureProblems } from './polygons/polyModel';
import { solidFigureProblems } from './solids/solidModel';
import { formatAbbreviated } from './expression';
import { readyPaths } from './exprSolver';
import { evaluate, isUndefined, variablesOf, contains } from './exprTree';
import {
  bankSolutions,
  encodeBank,
  encodeCells,
  gradeAnswer,
  puzzleSolutionKind,
  satisfies,
  satisfiesPair,
  type ChoiceOption,
  type SignedDifficulty,
  type SignedQuestion,
} from './question';

export { createSeededRandom, pickRandom, randomInt, shuffle };

export type Random = () => number;

export const SIGNED_DIFFICULTIES: SignedDifficulty[] = ['basic', 'intermediate', 'advanced'];

/** Accepts the ids the training UI passes (and the legacy `hard`) and returns a known difficulty. */
export function resolveDifficulty(id: string | null): SignedDifficulty {
  if (id === 'intermediate') return 'intermediate';
  if (id === 'advanced' || id === 'hard') return 'advanced';
  return 'basic';
}

export function newSeed(): number {
  return Math.floor(Math.random() * 0x7fffffff);
}

/** An integer in [min, max] as a rational. */
export function randomInteger(random: Random, min: number, max: number): Rational {
  return rat(randomInt(random, min, max));
}

/** A non-zero integer in [-limit, limit]. */
export function randomNonZero(random: Random, limit: number): Rational {
  const magnitude = randomInt(random, 1, limit);
  return rat(random() < 0.5 ? -magnitude : magnitude);
}

/** A value with the given denominator, e.g. halves: -3/2, 5/2. Numerator is never 0. */
export function randomFraction(random: Random, denominator: number, maxWhole: number): Rational {
  const numerator = randomInt(random, 1, maxWhole * denominator);
  return rat(random() < 0.5 ? -numerator : numerator, denominator);
}

/** One-decimal value such as -2.5 (never an integer, never zero). */
export function randomTenths(random: Random, maxWhole: number): Rational {
  let tenths = randomInt(random, 1, maxWhole * 10 - 1);
  if (tenths % 10 === 0) tenths += 1;
  return rat(random() < 0.5 ? -tenths : tenths, 10);
}

/** Distinct values: asks the supplier until `count` different values are collected (bounded). */
export function distinctValues(count: number, supply: () => Rational, attempts = 200): Rational[] {
  const values: Rational[] = [];
  for (let attempt = 0; attempt < attempts && values.length < count; attempt += 1) {
    const candidate = supply();
    if (!values.some((value) => eq(value, candidate))) values.push(candidate);
  }
  if (values.length < count) throw new Error('could not draw enough distinct values');
  return values;
}

export const textOf = (value: Rational, style: NumberStyle = 'auto'): string => formatRational(value, style);

/** Choice options from verbatim labels; ids are the labels. Duplicates are dropped. */
export function optionsFromLabels(labels: string[]): ChoiceOption[] {
  return [...new Set(labels)].map((label) => ({ id: label, label }));
}

export const COMPARISON_OPTIONS: ChoiceOption[] = [
  { id: '<', label: '<' },
  { id: '=', label: '=' },
  { id: '>', label: '>' },
];

export const TRUE_FALSE_OPTIONS: ChoiceOption[] = [
  { id: 'true', labelKey: 'signedFoundation.common.true' },
  { id: 'false', labelKey: 'signedFoundation.common.false' },
];

export const comparisonOf = (left: Rational, right: Rational): '<' | '=' | '>' => {
  const c = cmp(left, right);
  return c < 0 ? '<' : c > 0 ? '>' : '=';
};

/**
 * Several plausible number choices around the answer, all different: used for
 * "which number is…" questions where distractors should be real mistakes
 * (the opposite, a neighbouring value) and not random noise.
 */
export function numberChoices(
  answer: Rational,
  distractors: Rational[],
  random: Random,
  style: NumberStyle = 'auto',
  count = 4,
): ChoiceOption[] {
  const unique = uniqueValues([answer, ...distractors]).slice(0, count);
  if (!unique.some((value) => eq(value, answer))) unique[unique.length - 1] = answer;
  return shuffle(unique, random).map((value) => ({ id: textOf(value, style), label: textOf(value, style) }));
}

/** The `TrainingQuestion` the engine runs, with mathematical grading attached. */
export function toTrainingQuestion(question: SignedQuestion): TrainingQuestion<SignedQuestion> {
  const options =
    question.response.type === 'choice'
      ? question.response.options.map((option) => option.id)
      : [];
  return {
    id: question.id,
    prompt: question.expression ?? question.promptKey,
    answer: question.answerText,
    options,
    payload: question,
    grade: (value: string) => gradeAnswer(question, value),
  };
}

/**
 * Throws when a generated question is malformed: unsolvable, ambiguous, or
 * showing the answer. Generators call it before returning, so an invalid
 * question can never reach a student; tests call it over many seeds.
 */
export function assertQuestionIsSound(question: SignedQuestion): void {
  const fail = (message: string): never => {
    throw new Error(`${question.id} (${question.family}): ${message}`);
  };
  const { response, line } = question;

  if (!question.answerText) fail('missing answer text');
  if (!question.promptKey || !question.explanationKey) fail('missing copy keys');
  if (question.plane) {
    const problems = figureProblems(question.plane);
    if (problems.length > 0) fail(problems.join('; '));
  }

  if (question.angle) {
    const problems = angleFigureProblems(question.angle);
    if (problems.length > 0) fail(problems.join('; '));
  }

  if (question.poly) {
    const problems = polyFigureProblems(question.poly);
    if (problems.length > 0) fail(problems.join('; '));
  }

  if (question.solid) {
    const problems = solidFigureProblems(question.solid);
    if (problems.length > 0) fail(problems.join('; '));
  }

  if (line) {
    if (!isValidScale(line.scale)) fail('scale step does not divide the span');
    const points = line.points ?? [];
    const ids = points.map((point) => point.id);
    if (new Set(ids).size !== ids.length) fail('duplicate point ids');
    for (const point of points) if (!containsValue(line.scale, point.value)) fail(`point ${point.id} is off the line`);
    const count = intervalCount(line.scale) ?? 0;
    const labelled = labeledIndices(line.scale, line.labels);
    if (labelled.some((index) => index > count)) fail('label index off the line');
    if (line.labels.kind === 'some' && line.showTicks !== false && !line.labelOverrides) {
      const zeroVisible = (line.forceZeroLabel ?? true) && sign(line.scale.min) <= 0 && sign(line.scale.max) >= 0;
      if (question.family.startsWith('scale') && !anchorsDetermineScale(line.scale, line.labels, zeroVisible)) {
        fail('labels do not determine the scale');
      }
    }
  }

  switch (response.type) {
    case 'choice': {
      const ids = response.options.map((option) => option.id);
      if (new Set(ids).size !== ids.length) fail('duplicate options');
      if (response.correctIds.length === 0) fail('no correct option');
      for (const id of response.correctIds) if (!ids.includes(id)) fail('correct option missing from options');
      const labels = response.options.map((option) => option.label ?? `${option.labelKey}${JSON.stringify(option.labelValues ?? {})}`);
      if (new Set(labels).size !== labels.length) fail('two options look identical');
      break;
    }
    case 'pickPoint': {
      const ids = (line?.points ?? []).map((point) => point.id);
      if (response.correctIds.length === 0) fail('no correct point');
      for (const id of response.correctIds) if (!ids.includes(id)) fail('correct point is not on the line');
      break;
    }
    case 'numeric': {
      if (!satisfies(response.example, response.accept)) fail('example does not satisfy its own constraint');
      if (!gradeAnswer(question, formatRational(response.example, response.style))) fail('example is not graded correct');
      break;
    }
    case 'set': {
      const solutions = uniqueValues(response.solutions);
      if (solutions.length !== response.solutions.length) fail('duplicate solutions');
      break;
    }
    case 'place': {
      if (sign(response.snap) <= 0) fail('non-positive snap');
      if (line && !containsValue(line.scale, response.target)) fail('target is off the line');
      break;
    }
    case 'pair': {
      if (!satisfiesPair(response.example[0], response.example[1], response.relation)) fail('example pair breaks its own relation');
      break;
    }
    case 'order': {
      const ids = response.items.map((item) => item.id);
      if (new Set(ids).size !== ids.length) fail('duplicate order items');
      if (response.items.length < 2) fail('nothing to order');
      break;
    }
    case 'table': {
      if (response.rows.length === 0) fail('empty table');
      break;
    }
    case 'signs': {
      if (response.slots.length === 0) fail('no sign slots');
      if (!response.expected && !response.targetSum) fail('signs question has neither expected signs nor a target');
      if (response.expected && response.expected.length !== response.slots.length) fail('expected signs do not match the slots');
      if (response.targetSum) {
        // At least one choice of signs must reach the target, or the puzzle is unsolvable.
        const reachable = Array.from({ length: 1 << response.slots.length }, (_, mask) =>
          gradeAnswer(question, response.slots.map((_s, at) => (mask & (1 << at) ? '-' : '+')).join('')),
        ).some(Boolean);
        if (!reachable) fail('no choice of signs reaches the target');
      }
      break;
    }
    case 'expression': {
      if (response.terms.length === 0) fail('empty expression');
      if (!gradeAnswer(question, formatAbbreviated(response.terms, response.style))) fail('example expression is not graded correct');
      break;
    }
    case 'build': {
      if (response.terms.length === 0) fail('nothing to build');
      break;
    }
    case 'cells': {
      const ids = response.cells.map((cell) => cell.id);
      if (new Set(ids).size !== ids.length) fail('duplicate cell ids');
      for (const row of response.rows) for (const item of row) if ('cell' in item && !ids.includes(item.cell)) fail('layout names an unknown cell');
      const solution = puzzleSolutionKind(response);
      if (solution.kind !== 'unique') return fail(`puzzle has ${solution.kind === 'none' ? 'no' : 'more than one'} solution`);
      const typed = Object.fromEntries(Object.entries(solution.values).map(([id, value]) => [id, formatRational(value, response.style)]));
      if (!gradeAnswer(question, encodeCells(typed))) fail('the solved puzzle is not graded correct');
      break;
    }
    case 'pickOp': {
      if (readyPaths(response.tree).length === 0) fail('no operation to pick');
      if (contains(response.tree, 'var')) fail('a solver tree cannot hold unknowns');
      break;
    }
    case 'solve': {
      if (variablesOf(response.tree).length > 0) fail('a solver tree cannot hold unknowns');
      if (readyPaths(response.tree).length === 0) fail('nothing to evaluate');
      const value = evaluate(response.tree);
      if (!isUndefined(value) && !gradeAnswer(question, formatRational(value, response.style))) fail('the value is not graded correct');
      break;
    }
    case 'open': {
      if (response.example.length !== response.vars.length) fail('example does not match the unknowns');
      if (!gradeAnswer(question, JSON.stringify(response.example.map((value) => formatRational(value, response.style))))) fail('example does not answer its own task');
      break;
    }
    case 'typedExpr': {
      if (!gradeAnswer(question, response.example)) fail('example expression is not graded correct');
      break;
    }
    case 'algExpr': {
      if (response.vars.length === 0) fail('no variables allowed');
      if (!gradeAnswer(question, response.example)) fail('example expression is not graded correct');
      for (const trap of question.traps ?? []) if (gradeAnswer(question, trap.answer)) fail(`trap ${trap.answer} is accepted`);
      break;
    }
    case 'points': {
      if (!gradeAnswer(question, encodePoints(response.example))) fail('example points are not graded correct');
      if (response.mode === 'set' && (response.solutions ?? []).length === 0) fail('an empty solution set');
      if (response.mode === 'set' && uniquePoints(response.solutions ?? []).length !== (response.solutions ?? []).length) fail('duplicate solution points');
      if (response.mode === 'list' && !response.shape) fail('a list answer needs a shape rule');
      if (response.mode === 'one' && !response.rule) fail('a point answer needs a rule');
      if (response.mode === 'many' && (!response.rule || (response.count ?? 0) < 2)) fail('a many-points answer needs a rule and a count of at least 2');
      if (response.mode === 'many' && uniquePoints(response.example).length !== response.count) fail('the example of a many-points answer must hold `count` different points');
      break;
    }
    case 'multi': {
      const ids = response.options.map((option) => option.id);
      if (new Set(ids).size !== ids.length) fail('duplicate options');
      if (response.correctIds.length === 0) fail('nothing to choose');
      for (const id of response.correctIds) if (!ids.includes(id)) fail('correct option missing from options');
      if (response.correctIds.length === ids.length) fail('every option is correct');
      break;
    }
    case 'bank': {
      if (bankSolutions(response).length === 0) fail('no selection reaches the target');
      const first = bankSolutions(response)[0];
      if (!gradeAnswer(question, encodeBank(first))) fail('a legal selection is not graded correct');
      break;
    }
  }

  // The canonical answer text must itself be accepted, when it can be typed.
  if (response.type === 'numeric' || response.type === 'place') {
    const typed = parseRational(question.answerText);
    if (typed && !gradeAnswer(question, question.answerText)) fail('answer text is not graded correct');
  }
}

/** Builds a seeded session: question `index` is made by `make(index, random)`. */
export function buildSession(
  count: number,
  seed: number | undefined,
  make: (index: number, random: Random) => SignedQuestion,
): TrainingQuestion<SignedQuestion>[] {
  const random = createSeededRandom(seed ?? newSeed());
  const questions: TrainingQuestion<SignedQuestion>[] = [];
  const seen = new Set<string>();
  for (let index = 0; index < count; index += 1) {
    let question = make(index, random);
    // Avoid an immediate repeat of the very same question within a session.
    for (let retry = 0; retry < 6 && seen.has(signature(question)); retry += 1) question = make(index, random);
    seen.add(signature(question));
    assertQuestionIsSound(question);
    questions.push(toTrainingQuestion(question));
  }
  return questions;
}

function signature(question: SignedQuestion): string {
  return `${question.family}|${question.expression ?? ''}|${JSON.stringify(question.promptValues ?? {})}|${question.answerText}`;
}

/** Picks the family for question `index` so a session cycles through all of a level's families. */
export function familyForIndex<T>(families: readonly T[], index: number, random: Random, offset = 0): T {
  // The first pass through the list is in a shuffled-by-seed order, later ones random.
  return index < families.length ? families[(index + offset) % families.length] : pickRandom(random, families);
}

/** The opposite number, kept here so generators read naturally. */
export const opposite = (value: Rational): Rational => neg(value);
export const absolute = (value: Rational): Rational => abs(value);

/** A scale from min to max with the given step; throws when invalid. */
export function makeScale(min: Rational | number, max: Rational | number, step: Rational | number): LineScale {
  const toRat = (value: Rational | number): Rational => (typeof value === 'number' ? rat(value) : value);
  const scale = { min: toRat(min), max: toRat(max), step: toRat(step) };
  if (!isValidScale(scale)) throw new Error('invalid scale');
  return scale;
}

export interface SignedActivityOptions {
  /** Matches the `Game.id`; stable because records are keyed by it. */
  id: string;
  /** i18n prefix holding `intro` and `difficulty.{basic,intermediate,advanced}`. */
  i18nPrefix: string;
  /** Bump whenever generation rules materially change. */
  rulesVersion: number;
  generate: (input: { difficulty: SignedDifficulty; count: number; seed?: number; mode?: TrainingMode }) => TrainingQuestion<SignedQuestion>[];
  /** Offer an optional timed fluency challenge (10 or 20 questions). The generator is told the mode. */
  fluency?: boolean;
}

/**
 * Wraps a generator as a training activity. Conceptual practice, so: no speed
 * challenge, no time pressure — the same 5/10/20 lengths and three levels for
 * every Signed Numbers unit.
 */
export function defineSignedActivity(options: SignedActivityOptions): TrainingActivityDefinition<SignedQuestion> {
  const capabilities: TrainingCapabilities = {
    questionCounts: [5, 10, 20],
    defaultQuestionCount: 10,
    difficulties: SIGNED_DIFFICULTIES.map((id) => ({
      id,
      labelKey: `signedFoundation.difficulty.${id}`,
      descriptionKey: `${options.i18nPrefix}.difficulty.${id}`,
    })),
    defaultDifficultyId: 'basic',
    supportsChallenge: Boolean(options.fluency),
    challengeQuestionCounts: options.fluency ? [10, 20] : [],
    paceRecordMinAccuracy: 1,
    rulesVersion: options.rulesVersion,
  };
  return {
    id: options.id,
    i18nPrefix: options.i18nPrefix,
    capabilities,
    generateQuestions: ({ difficultyId, count, mode }) =>
      options.generate({ difficulty: resolveDifficulty(difficultyId), count, mode }),
  };
}
