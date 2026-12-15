import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import { randomInt, type RandomSource } from '../../utils/random';
import {
  builderFor,
  createG2Activity,
  makeQuestion,
  parseWholeNumber,
  pick,
  pickDistractors,
  pickTextDistractors,
  product,
  shuffled,
  type G2Builder,
} from './common';
import { isMultiplicationOf } from './sentence';
import type { G2Difficulty, G2Payload, G2Visual, PictureOption } from './types';

/**
 * B05 - the meaning of multiplication: equal groups, arrays, repeated
 * addition and jumps on a number line.
 *
 * Convention (taught in the lesson and stated on every picture question):
 * "3 x 4" is 3 groups of 4, 3 rows of 4, or 3 jumps of 4. Products stay at 50
 * or below. Choice questions never offer the swapped sentence (4 x 3) as a
 * wrong answer, because it has the same value; typed sentences accept both orders.
 */

export type MultMeaningSkillId = 'g2MultGroups' | 'g2MultSentence' | 'g2MultRepeated' | 'g2MultDraw' | 'g2MultJumps';
export const MULT_MEANING_SKILL_IDS: MultMeaningSkillId[] = ['g2MultGroups', 'g2MultSentence', 'g2MultRepeated', 'g2MultDraw', 'g2MultJumps'];

const PREFIX = 'grade2b.mult';

/** The largest product any question of this topic uses. */
export const MULT_MEANING_MAX_PRODUCT = 50;

type Shape = 'groups' | 'array';

/** A picture of `count` groups (or rows) of `size`. */
export function shapeVisual(shape: Shape, count: number, size: number): G2Visual {
  return shape === 'groups' ? { kind: 'groups', groups: count, size } : { kind: 'array', rows: count, cols: size };
}

/** Option keys for picture answers, e.g. `g3x4`. */
export function pictureKey(option: PictureOption): string {
  return `${option.kind}${option.count}x${option.size}`;
}

export function parsePictureKey(key: string): PictureOption | null {
  const match = /^([gaj])(\d+)x(\d+)$/.exec(key);
  return match ? { kind: match[1] as PictureOption['kind'], count: Number(match[2]), size: Number(match[3]) } : null;
}

/** `5 + 5 + 5` for three fives. */
export function repeatedSum(count: number, term: number): string {
  return Array.from({ length: count }, () => String(term)).join(' + ');
}

function numberChoices(answer: number, candidates: number[], random: RandomSource) {
  const wrong = pickDistractors(answer, candidates, { min: 1, max: 100 });
  return shuffled([answer, ...wrong].map(String), random);
}

// --- B05a: how many in all? --------------------------------------------------

export interface TotalSpec {
  shape: Shape;
  count: number;
  size: number;
}

export function generateTotal(difficulty: G2Difficulty, random: RandomSource): TotalSpec {
  if (difficulty === 'basic') return { shape: 'groups', count: randomInt(random, 2, 5), size: pick(random, [2, 5, 10]) };
  if (difficulty === 'intermediate') return { shape: 'array', count: randomInt(random, 2, 5), size: pick(random, [2, 3, 4, 5, 10]) };
  return { shape: pick(random, ['groups', 'array'] as const), count: randomInt(random, 2, 5), size: randomInt(random, 2, 10) };
}

const totalQuestion = (difficulty: G2Difficulty, random: RandomSource, index: number): TrainingQuestion<G2Payload> => {
  const { shape, count, size } = generateTotal(difficulty, random);
  const answer = count * size;
  const candidates = [count + size, answer + size, answer - size, answer + count, answer - count, answer + 1, answer - 1];
  return makeQuestion({
    id: `g2mg-${index}`,
    prompt: product(count, size),
    answer: String(answer),
    options: numberChoices(answer, candidates, random),
    payload: {
      promptKey: `${PREFIX}.groups.prompt.${shape}`,
      visual: shapeVisual(shape, count, size),
      response: difficulty === 'hard' ? 'entry' : 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.groups.explain.${shape}`,
      explainParams: { count, size },
    },
    grade: (value) => parseWholeNumber(value) === answer,
  });
};

// --- B05b: write the sentence for a picture ----------------------------------

export interface SentenceSpec {
  shape: Shape | 'jumps';
  count: number;
  size: number;
}

export function generateSentence(difficulty: G2Difficulty, random: RandomSource): SentenceSpec {
  if (difficulty === 'basic') return { shape: 'groups', count: randomInt(random, 2, 5), size: randomInt(random, 2, 5) };
  if (difficulty === 'intermediate') return { shape: 'array', count: randomInt(random, 2, 5), size: randomInt(random, 2, 6) };
  return { shape: pick(random, ['groups', 'array', 'jumps'] as const), count: randomInt(random, 2, 5), size: randomInt(random, 2, 10) };
}

/** Wrong multiplication sentences for `count x size`: adding, a repeated factor and off-by-one counts. Never the swapped (equal) sentence. */
export function sentenceDistractors(count: number, size: number): string[] {
  const answer = product(count, size);
  const candidates = [
    `${count} + ${size}`,
    product(count, count),
    product(size, size),
    product(count + 1, size),
    product(count, size + 1),
    `${count} ${'−'} ${size}`,
    product(count, size + 2),
    product(count + 2, size),
    product(count + 1, size + 1),
  ];
  return pickTextDistractors(answer, candidates, (value) => isMultiplicationOf(value, count, size));
}

export function jumpsVisual(count: number, size: number, drawn: number, hideEnd: boolean): G2Visual {
  return { kind: 'jumps', size, drawn, total: count, hideEnd };
}

const sentenceQuestion = (difficulty: G2Difficulty, random: RandomSource, index: number): TrainingQuestion<G2Payload> => {
  const { shape, count, size } = generateSentence(difficulty, random);
  const answer = product(count, size);
  const wrong = sentenceDistractors(count, size);
  const visual = shape === 'jumps' ? jumpsVisual(count, size, count, false) : shapeVisual(shape, count, size);
  return makeQuestion({
    id: `g2ms-${index}`,
    prompt: answer,
    answer,
    options: shuffled([answer, ...wrong], random),
    payload: {
      promptKey: difficulty === 'hard' ? `${PREFIX}.sentence.promptWrite` : `${PREFIX}.sentence.prompt.${shape}`,
      visual,
      response: difficulty === 'hard' ? 'sentence' : 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.sentence.explain.${shape}`,
      explainParams: { count, size },
    },
    grade: (value) => isMultiplicationOf(value, count, size),
  });
};

// --- B05c: repeated addition and multiplication ------------------------------

const repeatedQuestion = (difficulty: G2Difficulty, random: RandomSource, index: number): TrainingQuestion<G2Payload> => {
  const count = randomInt(random, 2, difficulty === 'basic' ? 4 : 5);
  const size = difficulty === 'hard' ? randomInt(random, 2, 10) : randomInt(random, 2, 5);

  if (difficulty === 'intermediate') {
    // Multiplication given: pick the repeated addition with the right number of equal terms.
    const answer = repeatedSum(count, size);
    const sumOf = (value: string) => value.split(' + ').reduce((total, term) => total + Number(term), 0);
    const termsOf = (value: string) => value.split(' + ');
    const candidates = [
      `${count} + ${size}`,
      repeatedSum(count + 1, size),
      repeatedSum(Math.max(2, count - 1), size),
      repeatedSum(count, size + 1),
      repeatedSum(Math.max(2, size), count + 1),
      repeatedSum(count + 2, size),
    ];
    const wrong = pickTextDistractors(answer, candidates, (value) => sumOf(value) === count * size && termsOf(value).length === count);
    return makeQuestion({
      id: `g2mr-${index}`,
      prompt: product(count, size),
      answer,
      options: shuffled([answer, ...wrong], random),
      payload: {
        promptKey: `${PREFIX}.repeated.promptToSum`,
        math: product(count, size),
        visual: { kind: 'none' },
        response: 'choice',
        optionStyle: 'text',
        explainKey: `${PREFIX}.repeated.explainToSum`,
        explainParams: { count, size },
      },
    });
  }

  // Basic (with a picture, choose) and hard (no picture, type): repeated addition given, find the multiplication.
  const answer = product(count, size);
  const wrong = sentenceDistractors(count, size);
  return makeQuestion({
    id: `g2mr-${index}`,
    prompt: repeatedSum(count, size),
    answer,
    options: shuffled([answer, ...wrong], random),
    payload: {
      promptKey: difficulty === 'hard' ? `${PREFIX}.repeated.promptWrite` : `${PREFIX}.repeated.promptToProduct`,
      math: repeatedSum(count, size),
      visual: difficulty === 'basic' ? { kind: 'groups', groups: count, size } : { kind: 'none' },
      response: difficulty === 'hard' ? 'sentence' : 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.repeated.explainToProduct`,
      explainParams: { count, size },
    },
    grade: (value) => isMultiplicationOf(value, count, size),
  });
};

// --- B05d: choose the picture for a sentence ---------------------------------

export function drawOptions(kind: PictureOption['kind'], count: number, size: number): PictureOption[] {
  const raw: PictureOption[] = [
    { kind, count, size },
    { kind, count: size, size: count },
    { kind, count, size: size + 1 },
    { kind, count: count + 1, size },
    { kind, count: Math.max(2, count - 1), size },
    { kind, count, size: Math.max(2, size - 1) },
    { kind, count: count + 1, size: size + 1 },
    { kind, count: count + 2, size },
  ];
  const seen = new Set<string>();
  const unique: PictureOption[] = [];
  for (const option of raw) {
    if (option.count > 6 || option.size > 6) continue;
    const key = pictureKey(option);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(option);
  }
  return unique.slice(0, 4);
}

const drawQuestion = (difficulty: G2Difficulty, random: RandomSource, index: number): TrainingQuestion<G2Payload> => {
  const kind: PictureOption['kind'] = difficulty === 'basic' ? 'g' : difficulty === 'intermediate' ? 'a' : pick(random, ['g', 'a', 'j'] as const);
  const count = randomInt(random, 2, 4);
  const size = randomInt(random, 2, 5);
  const options = drawOptions(kind, count, size);
  const answer = pictureKey({ kind, count, size });
  const kindName = kind === 'g' ? 'groups' : kind === 'a' ? 'array' : 'jumps';
  return makeQuestion({
    id: `g2md-${index}`,
    prompt: product(count, size),
    answer,
    options: shuffled(options.map(pictureKey), random),
    payload: {
      promptKey: `${PREFIX}.draw.prompt.${kindName}`,
      promptParams: { count, size },
      math: product(count, size),
      visual: { kind: 'none' },
      response: 'choice',
      optionStyle: 'picture',
      explainKey: `${PREFIX}.draw.explain.${kindName}`,
      explainParams: { count, size },
    },
  });
};

// --- B05e: jumps on a number line --------------------------------------------

const jumpsQuestion = (difficulty: G2Difficulty, random: RandomSource, index: number): TrainingQuestion<G2Payload> => {
  const count = difficulty === 'basic' ? randomInt(random, 2, 5) : randomInt(random, 3, 6);
  const size = difficulty === 'basic' ? pick(random, [2, 5, 10]) : pick(random, [2, 3, 4, 5, 10]);
  const capped = count * size > MULT_MEANING_MAX_PRODUCT ? Math.floor(MULT_MEANING_MAX_PRODUCT / size) : count;
  const jumps = Math.max(2, capped);
  const answer = jumps * size;
  const drawn = difficulty === 'basic' ? jumps : difficulty === 'intermediate' ? 2 : 0;
  const candidates = [answer + size, answer - size, jumps + size, answer + 1, answer - 1, answer + jumps];
  return makeQuestion({
    id: `g2mj-${index}`,
    prompt: `${jumps} / ${size}`,
    answer: String(answer),
    options: numberChoices(answer, candidates, random),
    payload: {
      promptKey: `${PREFIX}.jumps.prompt`,
      promptParams: { count: jumps, size },
      visual: jumpsVisual(jumps, size, drawn, true),
      response: difficulty === 'hard' ? 'entry' : 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.jumps.explain`,
      explainParams: { size },
    },
    grade: (value) => parseWholeNumber(value) === answer,
  });
};

export const MULT_MEANING_BUILDERS: Record<MultMeaningSkillId, G2Builder> = {
  g2MultGroups: builderFor(totalQuestion),
  g2MultSentence: builderFor(sentenceQuestion),
  g2MultRepeated: builderFor(repeatedQuestion),
  g2MultDraw: builderFor(drawQuestion),
  g2MultJumps: builderFor(jumpsQuestion),
};

export const multMeaningActivities: TrainingActivityDefinition<G2Payload>[] = MULT_MEANING_SKILL_IDS.map((id) =>
  createG2Activity(id, `${PREFIX}.skills.${id}`, MULT_MEANING_BUILDERS[id]),
);
