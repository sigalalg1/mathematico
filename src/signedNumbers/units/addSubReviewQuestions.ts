/**
 * Mixed review of chapters 7–9 (addition, subtraction, abbreviated notation).
 * It owns no questions: each one is built by the unit that teaches it, so the
 * review can never drift from the practice pages. Families are interleaved
 * across the three units so no two neighbours come from the same chapter.
 */
import {
  buildSession,
  createSeededRandom,
  defineSignedActivity,
  newSeed,
  pickRandom,
  randomInt,
  shuffle,
  type Random,
} from '../generatorKit';
import type { SignedDifficulty } from '../question';
import { ADDITION_FAMILIES, FLUENCY_FAMILIES as ADDITION_FLUENCY, buildAdditionQuestion } from './additionQuestions';
import { SUBTRACTION_FAMILIES, FLUENCY_FAMILIES as SUBTRACTION_FLUENCY, buildSubtractionQuestion } from './subtractionQuestions';
import { NOTATION_FAMILIES, CORE_FAMILIES, buildNotationQuestion } from './notationQuestions';
import { PUZZLE_FLUENCY_FAMILIES } from './notationPuzzleQuestions';

type Chapter = 'addition' | 'subtraction' | 'notation';

interface Slot {
  chapter: Chapter;
  family: string;
}

const CHAPTERS: Chapter[] = ['addition', 'subtraction', 'notation'];

const FAMILIES: Record<Chapter, Record<SignedDifficulty, string[]>> = {
  addition: ADDITION_FAMILIES,
  subtraction: SUBTRACTION_FAMILIES,
  notation: NOTATION_FAMILIES,
};

/** Direct-answer families only, for the optional fluency challenge. */
const FLUENCY: Record<Chapter, string[]> = {
  addition: ADDITION_FLUENCY,
  subtraction: SUBTRACTION_FLUENCY,
  notation: PUZZLE_FLUENCY_FAMILIES,
};

export function reviewPool(difficulty: SignedDifficulty, mode: 'practice' | 'challenge' = 'practice'): Record<Chapter, string[]> {
  const pool = {} as Record<Chapter, string[]>;
  for (const chapter of CHAPTERS) {
    pool[chapter] = mode === 'challenge' ? FLUENCY[chapter] : FAMILIES[chapter][difficulty];
  }
  return pool;
}

export const REVIEW_CORE: Record<SignedDifficulty, string[]> = CORE_FAMILIES;

export function buildReviewQuestion(input: { chapter: Chapter; family: string; difficulty: SignedDifficulty; random: Random; id: string }) {
  const { chapter, ...rest } = input;
  if (chapter === 'addition') return buildAdditionQuestion(rest);
  if (chapter === 'subtraction') return buildSubtractionQuestion(rest);
  return buildNotationQuestion(rest);
}

export interface ReviewInput {
  difficulty: SignedDifficulty;
  count: number;
  seed?: number;
  mode?: 'practice' | 'challenge';
}

export function generateReviewQuestions({ difficulty, count, seed, mode = 'practice' }: ReviewInput) {
  const resolvedSeed = seed ?? newSeed();
  const pool = reviewPool(difficulty, mode);
  const shuffleRandom = createSeededRandom(resolvedSeed ^ 0x2545f491);
  // One shuffled family list per chapter, dealt round-robin so chapters alternate.
  const decks = CHAPTERS.map((chapter) => ({ chapter, families: shuffle(pool[chapter], shuffleRandom) }));
  const rotation = shuffle(decks, shuffleRandom);
  const slotFor = (index: number, random: Random): Slot => {
    const deck = rotation[index % rotation.length];
    const turn = Math.floor(index / rotation.length);
    const family = turn < deck.families.length ? deck.families[turn] : pickRandom(random, deck.families);
    return { chapter: deck.chapter, family };
  };
  return buildSession(count, resolvedSeed, (index, random) => {
    const { chapter, family } = slotFor(index, random);
    return buildReviewQuestion({
      chapter,
      family,
      difficulty,
      random,
      id: `review-${difficulty}-${index}-${chapter}-${family}-${randomInt(random, 0, 99999)}`,
    });
  });
}

export const addSubReviewActivity = defineSignedActivity({
  id: 'signedAddSubReview',
  i18nPrefix: 'signedFoundation.review',
  rulesVersion: 1,
  fluency: true,
  generate: generateReviewQuestions,
});
