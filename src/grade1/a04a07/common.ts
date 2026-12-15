/**
 * Shared kit of the Grade 1 units A04-A07 (numbers to 20, add/subtract to 20, first compound
 * exercises, word problems). Pure and seeded: no DOM, no Math.random inside a generator, no eval.
 *
 * Every question is multiple choice (a six-year-old taps, never types). The grader still accepts any
 * equivalent spelling of the number (" 07 ", Arabic-Indic digits) so a typed or injected answer is judged
 * mathematically, not by string identity.
 */
import type { TrainingActivityDefinition, TrainingCapabilities, TrainingQuestion } from '../../types/training';
import { createSeededRandom, pickRandom, randomInt } from '../../utils/seededRandom';
import { shuffle } from '../../utils/shuffle';

export type Rand = () => number;
export { randomInt, pickRandom };

/** The minus sign (U+2212), as in the rest of the app. */
export const MINUS = '−';

/** Names of the story objects (word problems); the view draws a small picture for each. */
export type ItemId = 'apples' | 'balloons' | 'cookies' | 'flowers' | 'books' | 'cars';
export const ITEM_IDS: readonly ItemId[] = ['apples', 'balloons', 'cookies', 'flowers', 'books', 'cars'];

/** What a question draws. Always built from the same numbers the answer is computed from. */
export type G1Scene =
  /** Ten-frames: `count` filled cells (1..20), frames of ten. */
  | { kind: 'dots'; count: number }
  /** A full ten-frame next to `ones` loose dots: the structure of 11-19. */
  | { kind: 'tenAndOnes'; ones: number }
  /** A 0..max number line with optional hops (arrows) and marked points. */
  | { kind: 'numberLine'; max: number; hops?: { from: number; to: number }[]; marks?: number[]; mystery?: number }
  /** Rows of story objects; `crossed` of them are struck out. */
  | { kind: 'groups'; item: ItemId; groups: { count: number; crossed?: number }[]; join: 'plus' | 'minus' | 'none' }
  /** Part-whole boxes: whole above two parts; `null` is the unknown drawn as "?". */
  | { kind: 'partWhole'; whole: number | null; parts: [number | null, number | null] };

/** The model a question view renders: text with params, optional equation line and scene. */
export interface G1Question {
  family: string;
  /** i18n key of the instruction line; params may hold `i18n:<key>` values (translated by the view). */
  textKey: string;
  textParams?: Record<string, string | number>;
  /** Math line shown big and left-to-right, e.g. `7 + ? = 12`. */
  equation?: string;
  scene?: G1Scene;
  /** Maps a displayed option to an accessible label (comparison signs). */
  optionLabelKeys?: Record<string, string>;
}

/** What a family returns: the correct answer and the model; options are built by the kit. */
export interface G1Spec {
  prompt: string;
  answer: string;
  /** Fixed option list (comparison signs, two numbers); omit to build numeric distractors. */
  options?: string[];
  /** Candidate wrong numbers in order of how tempting they are; the kit pads and clips them. */
  wrong?: number[];
  /** Inclusive bounds for padded numeric distractors. */
  range?: [number, number];
  model: G1Question;
}

export interface G1Family {
  id: string;
  /** Levels this family appears in. */
  levels: readonly string[];
  make: (ctx: { random: Rand; level: string }) => G1Spec;
}

export const OPTION_COUNT = 4;

const DIGITS: Record<string, string> = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };

/**
 * Canonical form of a submitted answer: trimmed, Arabic-Indic digits mapped, leading zeros dropped.
 * `"07"`, `" 7 "` and `"٧"` are all the number 7; comparison signs pass through unchanged.
 */
export function normalizeAnswer(value: string): string {
  const mapped = [...value.trim()].map((ch) => DIGITS[ch] ?? ch).join('');
  if (/^\d+$/.test(mapped)) return String(Number(mapped));
  return mapped;
}

/** Distinct numeric options: the answer, then tempting wrong numbers, then padding by distance; all inside `range`. */
export function numericOptions(
  answer: number,
  wrong: readonly number[],
  range: [number, number],
  random: Rand,
  howMany = OPTION_COUNT,
): string[] {
  const [lo, hi] = range;
  const taken = new Set<number>([answer]);
  const chosen: number[] = [answer];
  const take = (n: number) => {
    if (chosen.length >= howMany) return;
    if (!Number.isInteger(n) || n < lo || n > hi || taken.has(n)) return;
    taken.add(n);
    chosen.push(n);
  };
  for (const n of wrong) take(n);
  for (let d = 1; chosen.length < howMany && d <= hi - lo; d += 1) {
    take(answer + d);
    take(answer - d);
  }
  if (chosen.length < Math.min(howMany, hi - lo + 1)) throw new Error(`grade1: cannot build options around ${answer} in ${lo}..${hi}`);
  return shuffle(chosen, random).map(String);
}

const newSeed = () => Math.floor(Math.random() * 0xffffffff);

/**
 * A seeded session: families of the level take turns in a shuffled order (every family appears before any
 * repeats) and an identical prompt is never asked twice in a row. Same seed, same questions.
 */
export function buildSession(
  families: readonly G1Family[],
  { level, count, seed, idPrefix }: { level: string; count: number; seed?: number; idPrefix: string },
): TrainingQuestion<G1Question>[] {
  const pool = families.filter((family) => family.levels.includes(level));
  if (pool.length === 0) throw new Error(`grade1: no families for level ${level}`);
  const random = createSeededRandom(seed ?? newSeed());

  const order: G1Family[] = [];
  while (order.length < count) {
    let round = shuffle(pool, random);
    // Do not start a round with the family that just ended the previous one.
    if (order.length > 0 && round.length > 1 && round[0] === order[order.length - 1]) round = [...round.slice(1), round[0]];
    order.push(...round);
  }

  const questions: TrainingQuestion<G1Question>[] = [];
  let previous = '';
  for (let index = 0; index < count; index += 1) {
    const family = order[index];
    let spec = family.make({ random, level });
    for (let attempt = 0; attempt < 8 && spec.prompt === previous; attempt += 1) spec = family.make({ random, level });
    previous = spec.prompt;
    questions.push(toQuestion(spec, `${idPrefix}-${index}`, random));
  }
  return questions;
}

function toQuestion(spec: G1Spec, id: string, random: Rand): TrainingQuestion<G1Question> {
  const answer = normalizeAnswer(spec.answer);
  const options = spec.options ?? numericOptions(Number(answer), spec.wrong ?? [], spec.range ?? [0, 20], random);
  if (new Set(options).size !== options.length || !options.includes(answer)) throw new Error(`grade1: bad options for ${spec.prompt}`);
  return {
    id,
    prompt: spec.prompt,
    answer,
    options,
    payload: spec.model,
    grade: (value) => normalizeAnswer(value) === answer,
  };
}

export interface Grade1UnitConfig {
  id: string;
  i18nPrefix: string;
  families: readonly G1Family[];
  levels: readonly string[];
  rulesVersion: number;
}

/** A training activity for one unit: three-to-four levels, no timed challenge (a first-grader is never raced). */
export function defineGrade1Activity(config: Grade1UnitConfig): TrainingActivityDefinition<G1Question> {
  const capabilities: TrainingCapabilities = {
    questionCounts: [5, 10, 15],
    defaultQuestionCount: 10,
    difficulties: config.levels.map((level) => ({
      id: level,
      labelKey: `${config.i18nPrefix}.level.${level}.label`,
      descriptionKey: `${config.i18nPrefix}.level.${level}.description`,
    })),
    defaultDifficultyId: config.levels[0],
    supportsChallenge: false,
    challengeQuestionCounts: [],
    paceRecordMinAccuracy: 1,
    rulesVersion: config.rulesVersion,
  };
  return {
    id: config.id,
    capabilities,
    i18nPrefix: config.i18nPrefix,
    generateQuestions: ({ difficultyId, count }) =>
      buildSession(config.families, { level: difficultyId ?? config.levels[0], count, idPrefix: config.id }),
  };
}

/** Test/preview helper: a seeded session for one level. */
export function seededSession(config: Grade1UnitConfig, level: string, count: number, seed: number): TrainingQuestion<G1Question>[] {
  return buildSession(config.families, { level, count, seed, idPrefix: config.id });
}

export const rint = (random: Rand, min: number, max: number): number => randomInt(random, min, max);
