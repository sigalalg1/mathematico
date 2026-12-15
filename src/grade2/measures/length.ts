import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import { randomInt, type RandomSource } from '../../utils/random';
import { shuffle } from '../../utils/shuffle';
import { builderFor, createG2Activity, difficultyOf, makeQuestion, parseWholeNumber, pick, pickDistractors, shuffledOptions } from './common';
import type { BarSpec, G2Difficulty, G2Payload, G2Visual, LengthUnit } from './types';

/**
 * B11 - length: compare lengths, measure with a ruler, centimetres and
 * metres, which unit fits, add and subtract lengths in one unit.
 *
 * SCOPE NEEDS VERIFICATION: the owner has no source material for Grade 2
 * measurement, so every range and template below is a product choice,
 * documented as such in docs/grade-2-progress-measures.md.
 */

export type LengthSkillId = 'grade2LengthCompare' | 'grade2LengthRuler' | 'grade2LengthUnit' | 'grade2LengthAddSub';
export const LENGTH_SKILL_IDS: LengthSkillId[] = ['grade2LengthCompare', 'grade2LengthRuler', 'grade2LengthUnit', 'grade2LengthAddSub'];

const PREFIX = 'grade2Length';

/** Things drawn as a bar or laid along the ruler (`grade2Length.items.*`). */
export const BAR_ITEMS = ['ribbon', 'rope', 'stick', 'scarf', 'nail', 'snake', 'string', 'pencil', 'pen', 'leaf'];
/** Masculine items only, so the Hebrew sentences agree (`grade2Length.items.*`). */
export const STORY_ITEMS = ['ribbon', 'rope', 'stick', 'scarf', 'string', 'snake'];

/** n distinct lengths in [min, max], any two at least `gap` apart; deterministic for a seeded source. */
export function distinctLengths(random: RandomSource, howMany: number, min: number, max: number, gap: number): number[] {
  const pool = shuffle(Array.from({ length: max - min + 1 }, (_, i) => min + i), random);
  const chosen: number[] = [];
  for (const value of pool) {
    if (chosen.every((other) => Math.abs(other - value) >= gap)) chosen.push(value);
    if (chosen.length === howMany) return chosen;
  }
  throw new Error(`length: no ${howMany} lengths ${gap} apart in ${min}..${max}`);
}

// --- compare ---------------------------------------------------------------

export type CompareAsk = 'longest' | 'shortest' | 'difference';

export interface CompareSpec {
  bars: BarSpec[];
  ask: CompareAsk;
  /** The bar names used by a "how many longer" sentence: first is the longer. */
  longerKey: string;
  shorterKey: string;
}

export function generateCompareSpec(difficulty: G2Difficulty, random: RandomSource): CompareSpec {
  const howMany = difficulty === 'intermediate' ? 3 : 2;
  const [min, max, gap] = difficulty === 'basic' ? [3, 12, 3] : difficulty === 'intermediate' ? [3, 16, 2] : [4, 15, 1];
  const lengths = distinctLengths(random, howMany, min, max, gap);
  const keys = shuffle(BAR_ITEMS, random).slice(0, howMany);
  const bars = keys.map((key, i) => ({ key, length: lengths[i] }));
  const ask: CompareAsk = difficulty === 'hard' ? 'difference' : random() < 0.5 ? 'longest' : 'shortest';
  const sorted = [...bars].sort((a, b) => b.length - a.length);
  return { bars, ask, longerKey: sorted[0].key, shorterKey: sorted[sorted.length - 1].key };
}

/** The one place a compare answer is worked out, from the same bars that are drawn. */
export function compareAnswer(spec: CompareSpec): string {
  const longest = spec.bars.reduce((best, bar) => (bar.length > best.length ? bar : best));
  const shortest = spec.bars.reduce((best, bar) => (bar.length < best.length ? bar : best));
  if (spec.ask === 'longest') return longest.key;
  if (spec.ask === 'shortest') return shortest.key;
  return String(longest.length - shortest.length);
}

function compareQuestion(difficulty: G2Difficulty, random: RandomSource, index: number): TrainingQuestion<G2Payload> {
  const spec = generateCompareSpec(difficulty, random);
  const answer = compareAnswer(spec);
  if (spec.ask === 'difference') {
    const value = Number(answer);
    const lengths = spec.bars.map((bar) => bar.length);
    const wrong = pickDistractors(value, [value + 1, value - 1, ...lengths, value + 2], { min: 1, max: 20 });
    return makeQuestion({
      id: `g2lencmp-${index}`,
      prompt: `${spec.longerKey} ${spec.shorterKey} ${answer}`,
      answer,
      options: shuffledOptions(answer, wrong.map(String), random),
      payload: {
        promptKey: `${PREFIX}.compare.differencePrompt`,
        promptParams: { a: `i18n:${PREFIX}.items.${spec.longerKey}`, b: `i18n:${PREFIX}.items.${spec.shorterKey}` },
        visual: { kind: 'bars', bars: spec.bars, cells: true },
        response: 'choice',
        optionStyle: 'text',
        explainKey: `${PREFIX}.compare.explain.difference`,
      },
      grade: (value) => parseWholeNumber(value) === Number(answer),
    });
  }
  return makeQuestion({
    id: `g2lencmp-${index}`,
    prompt: `${spec.ask} ${spec.bars.map((bar) => `${bar.key}${bar.length}`).join(',')}`,
    answer,
    options: shuffle(
      spec.bars.map((bar) => bar.key),
      random,
    ),
    payload: {
      promptKey: `${PREFIX}.compare.${spec.ask}Prompt`,
      visual: { kind: 'bars', bars: spec.bars, cells: false },
      response: 'choice',
      optionStyle: 'key',
      optionKeyPrefix: `${PREFIX}.items`,
      explainKey: `${PREFIX}.compare.explain.${spec.ask}`,
    },
  });
}

// --- ruler -----------------------------------------------------------------

export interface RulerSpec {
  itemKey: string;
  length: number;
  max: number;
  labelEvery: number;
}

export function generateRulerSpec(difficulty: G2Difficulty, random: RandomSource): RulerSpec {
  const itemKey = pick(random, BAR_ITEMS);
  if (difficulty === 'basic') return { itemKey, length: randomInt(random, 2, 9), max: 10, labelEvery: 1 };
  if (difficulty === 'intermediate') return { itemKey, length: randomInt(random, 3, 15), max: 15, labelEvery: 1 };
  return { itemKey, length: randomInt(random, 6, 24), max: 25, labelEvery: 5 };
}

function rulerQuestion(difficulty: G2Difficulty, random: RandomSource, index: number): TrainingQuestion<G2Payload> {
  const spec = generateRulerSpec(difficulty, random);
  const answer = String(spec.length);
  // Likely slips: counting the mark you start from (one too many) or stopping one short.
  const wrong = pickDistractors(spec.length, [spec.length + 1, spec.length - 1, spec.length + 2, spec.length - 2], { min: 1, max: 30 });
  return makeQuestion({
    id: `g2lenruler-${index}`,
    prompt: `${spec.itemKey} ${answer}`,
    answer,
    options: shuffledOptions(answer, wrong.map(String), random),
    payload: {
      promptKey: `${PREFIX}.ruler.prompt`,
      promptParams: { item: `i18n:${PREFIX}.items.${spec.itemKey}` },
      visual: { kind: 'ruler', length: spec.length, max: spec.max, labelEvery: spec.labelEvery, itemKey: spec.itemKey },
      response: difficulty === 'hard' ? 'entry' : 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.ruler.explain.${difficulty === 'hard' ? 'ticks' : 'zero'}`,
      entryUnit: 'cm',
    },
    grade: (value) => parseWholeNumber(value) === spec.length,
  });
}

// --- unit ------------------------------------------------------------------

export interface UnitItem {
  key: string;
  unit: LengthUnit;
  /** A typical length in `unit`. */
  typical: number;
}

/** Product choice: ordinary things a 7-8 year old knows. Typical sizes are rounded on purpose. */
export const UNIT_ITEMS: UnitItem[] = [
  { key: 'pencil', unit: 'cm', typical: 15 },
  { key: 'eraser', unit: 'cm', typical: 5 },
  { key: 'key', unit: 'cm', typical: 6 },
  { key: 'book', unit: 'cm', typical: 25 },
  { key: 'shoe', unit: 'cm', typical: 20 },
  { key: 'spoon', unit: 'cm', typical: 15 },
  { key: 'door', unit: 'm', typical: 2 },
  { key: 'bed', unit: 'm', typical: 2 },
  { key: 'car', unit: 'm', typical: 4 },
  { key: 'tree', unit: 'm', typical: 6 },
  { key: 'classroom', unit: 'm', typical: 8 },
  { key: 'bus', unit: 'm', typical: 10 },
  { key: 'pool', unit: 'm', typical: 25 },
];

export type UnitAsk = 'unit' | 'estimate' | 'convert';

export function formatMeasure(value: number, unit: LengthUnit): string {
  return `${value}:${unit}`;
}

export function parseMeasure(text: string): { value: number; unit: LengthUnit } | null {
  const match = /^(\d+):(cm|m)$/.exec(text);
  return match ? { value: Number(match[1]), unit: match[2] as LengthUnit } : null;
}

/** Wrong sizes for an estimate: right number in the wrong unit, and sizes ten and many times too big. */
export function estimateDistractors(item: UnitItem): string[] {
  const other: LengthUnit = item.unit === 'cm' ? 'm' : 'cm';
  return [
    formatMeasure(item.typical, other),
    formatMeasure(item.typical * 10, item.unit),
    formatMeasure(item.typical * (item.unit === 'm' ? 100 : 30), item.unit),
  ];
}

function unitQuestion(difficulty: G2Difficulty, random: RandomSource, index: number): TrainingQuestion<G2Payload> {
  const asks: UnitAsk[] = difficulty === 'basic' ? ['unit'] : difficulty === 'intermediate' ? ['unit', 'estimate'] : ['estimate', 'estimate', 'convert', 'unit'];
  const ask = pick(random, asks);
  if (ask === 'convert') {
    const metres = randomInt(random, 1, 3);
    const answer = String(metres * 100);
    const wrong = pickDistractors(metres * 100, [metres * 10, metres * 1000, metres, metres * 100 + 10, metres * 100 - 10], { min: 1, max: 5000 });
    return makeQuestion({
      id: `g2lenunit-${index}`,
      prompt: `convert ${metres}`,
      answer,
      options: shuffledOptions(answer, wrong.map(String), random),
      payload: {
        promptKey: `${PREFIX}.unit.convertPrompt`,
        promptParams: { n: metres },
        visual: { kind: 'none' },
        response: 'choice',
        optionStyle: 'text',
        explainKey: `${PREFIX}.unit.explain.convert`,
      },
      grade: (value) => parseWholeNumber(value) === metres * 100,
    });
  }
  const item = pick(random, UNIT_ITEMS);
  const itemParams = { item: `i18n:${PREFIX}.unitItems.${item.key}` };
  if (ask === 'unit') {
    return makeQuestion({
      id: `g2lenunit-${index}`,
      prompt: `unit ${item.key}`,
      answer: item.unit,
      options: shuffle(['cm', 'm'], random),
      payload: {
        promptKey: `${PREFIX}.unit.unitPrompt`,
        promptParams: itemParams,
        visual: { kind: 'none' },
        response: 'choice',
        optionStyle: 'key',
        optionKeyPrefix: `${PREFIX}.unitName`,
        explainKey: `${PREFIX}.unit.explain.${item.unit}`,
      },
    });
  }
  const answer = formatMeasure(item.typical, item.unit);
  return makeQuestion({
    id: `g2lenunit-${index}`,
    prompt: `estimate ${item.key}`,
    answer,
    options: shuffledOptions(answer, estimateDistractors(item), random),
    payload: {
      promptKey: `${PREFIX}.unit.estimatePrompt`,
      promptParams: itemParams,
      visual: { kind: 'none' },
      response: 'choice',
      optionStyle: 'measure',
      explainKey: `${PREFIX}.unit.explain.${item.unit}`,
    },
  });
}

// --- add and subtract ------------------------------------------------------

export type AddSubKind = 'together' | 'cutOff' | 'longer' | 'missing';

export interface AddSubSpec {
  kind: AddSubKind;
  unit: LengthUnit;
  itemKey: string;
  /** together: first part; cutOff/longer: the longer length; missing: the known part. */
  a: number;
  /** together: second part; cutOff/longer: the part taken away / the shorter length; missing: the total. */
  b: number;
  answer: number;
}

export function generateAddSubSpec(difficulty: G2Difficulty, random: RandomSource): AddSubSpec {
  const kinds: AddSubKind[] = difficulty === 'basic' ? ['together', 'cutOff'] : difficulty === 'intermediate' ? ['together', 'cutOff', 'longer'] : ['together', 'cutOff', 'longer', 'missing'];
  const kind = pick(random, kinds);
  const unit: LengthUnit = difficulty === 'hard' && random() < 0.4 ? 'm' : 'cm';
  const limit = unit === 'm' ? 20 : difficulty === 'basic' ? 20 : difficulty === 'intermediate' ? 50 : 100;
  const itemKey = pick(random, STORY_ITEMS);
  if (kind === 'together' || kind === 'missing') {
    // Two parts that always fit inside the limit.
    const first = randomInt(random, 1, limit - 1);
    const second = randomInt(random, 1, limit - first);
    return kind === 'together' ? { kind, unit, itemKey, a: first, b: second, answer: first + second } : { kind, unit, itemKey, a: first, b: first + second, answer: second };
  }
  // A longer length and a shorter one: the difference is at least 1.
  const longer = randomInt(random, 2, limit);
  const shorter = randomInt(random, 1, longer - 1);
  return { kind, unit, itemKey, a: longer, b: shorter, answer: longer - shorter };
}

/** The expression shown large; built from the same numbers as the answer. */
export function addSubExpression(spec: AddSubSpec): string {
  switch (spec.kind) {
    case 'together':
      return `${spec.a} + ${spec.b}`;
    case 'missing':
      return `${spec.a} + ? = ${spec.b}`;
    default:
      return `${spec.a} − ${spec.b}`;
  }
}

function addSubQuestion(difficulty: G2Difficulty, random: RandomSource, index: number): TrainingQuestion<G2Payload> {
  const spec = generateAddSubSpec(difficulty, random);
  const answer = String(spec.answer);
  const other = spec.kind === 'together' ? Math.abs(spec.a - spec.b) : spec.kind === 'missing' ? spec.b : spec.a + spec.b;
  const wrong = pickDistractors(spec.answer, [other, spec.answer + 1, spec.answer - 1, spec.answer + 10, spec.answer - 10, spec.a, spec.b], { min: 1, max: 200 });
  const params: Record<string, string | number> = {
    item: `i18n:${PREFIX}.items.${spec.itemKey}`,
    unit: `i18n:${PREFIX}.unitShort.${spec.unit}`,
    a: spec.a,
    b: spec.b,
  };
  if (spec.kind === 'missing') params.c = spec.b;
  const visual: G2Visual =
    spec.kind === 'together'
      ? { kind: 'segments', total: spec.answer, parts: [spec.a, spec.b], unknown: 'total', unit: spec.unit }
      : spec.kind === 'missing'
        ? { kind: 'segments', total: spec.b, parts: [spec.a, spec.answer], unknown: 1, unit: spec.unit }
        : { kind: 'segments', total: spec.a, parts: [spec.b, spec.answer], unknown: 1, unit: spec.unit };
  return makeQuestion({
    id: `g2lenaddsub-${index}`,
    prompt: `${spec.kind} ${addSubExpression(spec)}`,
    answer,
    options: shuffledOptions(answer, wrong.map(String), random),
    payload: {
      promptKey: `${PREFIX}.addSub.${spec.kind}Prompt`,
      promptParams: params,
      math: addSubExpression(spec),
      visual,
      response: difficulty === 'hard' ? 'entry' : 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.addSub.explain.${spec.kind}`,
      entryUnit: spec.unit,
    },
    grade: (value) => parseWholeNumber(value) === spec.answer,
  });
}

// --- builders and activity definitions -------------------------------------

export const LENGTH_BUILDERS = {
  grade2LengthCompare: builderFor(compareQuestion, difficultyOf),
  grade2LengthRuler: builderFor(rulerQuestion, difficultyOf),
  grade2LengthUnit: builderFor(unitQuestion, difficultyOf),
  grade2LengthAddSub: builderFor(addSubQuestion, difficultyOf),
} as const;

export const lengthActivities: TrainingActivityDefinition<G2Payload>[] = LENGTH_SKILL_IDS.map((id) => createG2Activity(id, `${PREFIX}.skills.${id}`, LENGTH_BUILDERS[id]));
