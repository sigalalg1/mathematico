/**
 * Mixed review of chapters 10-13 (multiplication, division, four operations,
 * order of operations). It owns no questions: each one is built by the unit
 * that teaches it, so the review can never drift from the practice pages.
 * Families are dealt round-robin across the four units so no two neighbours
 * come from the same chapter.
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
import { MULTIPLICATION_FAMILIES, FLUENCY_FAMILIES as MULTIPLICATION_FLUENCY, buildMultiplicationQuestion } from './multiplicationQuestions';
import { DIVISION_FAMILIES, FLUENCY_FAMILIES as DIVISION_FLUENCY, buildDivisionQuestion } from './divisionQuestions';
import { FOUR_OPS_FAMILIES, FLUENCY_FAMILIES as FOUR_OPS_FLUENCY, buildFourOpsQuestion } from './fourOpsQuestions';
import { PRECEDENCE_FAMILIES, FLUENCY_FAMILIES as PRECEDENCE_FLUENCY, buildPrecedenceQuestion } from './precedenceQuestions';

export type MulDivChapter = 'multiplication' | 'division' | 'fourOps' | 'precedence';

export const MUL_DIV_CHAPTERS: MulDivChapter[] = ['multiplication', 'division', 'fourOps', 'precedence'];

const FAMILIES: Record<MulDivChapter, Record<SignedDifficulty, string[]>> = {
  multiplication: MULTIPLICATION_FAMILIES,
  division: DIVISION_FAMILIES,
  fourOps: FOUR_OPS_FAMILIES,
  precedence: PRECEDENCE_FAMILIES,
};

/** Direct-answer families only, for the optional fluency challenge. */
const FLUENCY: Record<MulDivChapter, string[]> = {
  multiplication: MULTIPLICATION_FLUENCY,
  division: DIVISION_FLUENCY,
  fourOps: FOUR_OPS_FLUENCY,
  precedence: PRECEDENCE_FLUENCY,
};

export function mulDivReviewPool(difficulty: SignedDifficulty, mode: 'practice' | 'challenge' = 'practice'): Record<MulDivChapter, string[]> {
  const pool = {} as Record<MulDivChapter, string[]>;
  for (const chapter of MUL_DIV_CHAPTERS) pool[chapter] = mode === 'challenge' ? FLUENCY[chapter] : FAMILIES[chapter][difficulty];
  return pool;
}

export function buildMulDivReviewQuestion(input: { chapter: MulDivChapter; family: string; difficulty: SignedDifficulty; random: Random; id: string }) {
  const { chapter, ...rest } = input;
  if (chapter === 'multiplication') return buildMultiplicationQuestion(rest);
  if (chapter === 'division') return buildDivisionQuestion(rest);
  if (chapter === 'fourOps') return buildFourOpsQuestion(rest);
  return buildPrecedenceQuestion(rest);
}

export interface MulDivReviewInput {
  difficulty: SignedDifficulty;
  count: number;
  seed?: number;
  mode?: 'practice' | 'challenge';
}

export function generateMulDivReviewQuestions({ difficulty, count, seed, mode = 'practice' }: MulDivReviewInput) {
  const resolvedSeed = seed ?? newSeed();
  const pool = mulDivReviewPool(difficulty, mode);
  const shuffleRandom = createSeededRandom(resolvedSeed ^ 0x2545f491);
  const decks = MUL_DIV_CHAPTERS.map((chapter) => ({ chapter, families: shuffle(pool[chapter], shuffleRandom) }));
  const rotation = shuffle(decks, shuffleRandom);
  return buildSession(count, resolvedSeed, (index, random) => {
    const deck = rotation[index % rotation.length];
    const turn = Math.floor(index / rotation.length);
    const family = turn < deck.families.length ? deck.families[turn] : pickRandom(random, deck.families);
    return buildMulDivReviewQuestion({
      chapter: deck.chapter,
      family,
      difficulty,
      random,
      id: `mdreview-${difficulty}-${index}-${deck.chapter}-${family}-${randomInt(random, 0, 99999)}`,
    });
  });
}

export const mulDivReviewActivity = defineSignedActivity({
  id: 'signedMulDivReview',
  i18nPrefix: 'signedFoundation.mulDivReview',
  rulesVersion: 1,
  fluency: true,
  generate: generateMulDivReviewQuestions,
});
