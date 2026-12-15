import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import type { RandomSource } from '../../utils/random';
import { shuffle } from '../../utils/shuffle';
import data from './data/gematria.json';
import { builderFor, createG3Activity, entryOptions, makeQuestion, pick, pickDistractors, sameBoxes, shuffledOptions } from './common';
import type { G3Difficulty, G3Payload, StepRow } from './types';

/**
 * C13 - gematria (gimatriya, in Hebrew): the numeric value of Hebrew letters and of short
 * words.
 *
 * SCOPE NEEDS VERIFICATION: the owner has no source for how gematria appears
 * in grade 3. Product choices (docs/grade-3-progress-c.md): the standard
 * letter values 1-9, 10-90, 100-400; the five final letters (the five Hebrew final forms) take
 * the value of their ordinary form and no word here uses one, so the table is
 * all a child needs; only short, familiar words; every value is below 1,000.
 * The letters and words are subject matter held in `data/gematria.json`, not
 * interface copy.
 */

export type GemSkillId = 'g3GemLetters' | 'g3GemWord' | 'g3GemFind';
export const GEM_SKILL_IDS: GemSkillId[] = ['g3GemLetters', 'g3GemWord', 'g3GemFind'];

const PREFIX = 'grade3Gematria';

export const LETTERS: readonly string[] = data.letters;
export const LETTER_VALUES: readonly number[] = data.values;
export const WORDS: readonly string[] = data.words;

export const letterValue = (letter: string): number => {
  const at = LETTERS.indexOf(letter);
  if (at < 0) throw new Error(`gematria: ${letter} is not a letter of the table`);
  return LETTER_VALUES[at];
};

export const wordLetters = (word: string): string[] => [...word];
export const wordValue = (word: string): number => wordLetters(word).reduce((sum, letter) => sum + letterValue(letter), 0);

/** Letters a level uses: basic only 1-90 (no hundreds), intermediate and hard all 22. */
export function lettersFor(difficulty: G3Difficulty): string[] {
  return difficulty === 'basic' ? LETTERS.filter((letter) => letterValue(letter) < 100) : [...LETTERS];
}

/** Words a level uses: basic 2-3 letters without the hundreds letters; intermediate up to 3 letters; hard up to 4. */
export function wordsFor(difficulty: G3Difficulty): string[] {
  if (difficulty === 'basic') return WORDS.filter((word) => word.length <= 3 && wordLetters(word).every((letter) => letterValue(letter) < 100));
  if (difficulty === 'intermediate') return WORDS.filter((word) => word.length <= 3);
  return [...WORDS];
}

// --- letters ---------------------------------------------------------------

function letterQuestion(difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> {
  const letters = lettersFor(difficulty);
  const letter = pick(random, letters);
  const value = letterValue(letter);
  // Basic and intermediate: letter -> value. Hard: value -> letter as well.
  const reverse = difficulty === 'hard' && random() < 0.5;
  if (reverse) {
    const wrong = shuffle(
      letters.filter((other) => other !== letter),
      random,
    ).slice(0, 3);
    return makeQuestion({
      id: `g3gletter-${index}`,
      prompt: `${value}`,
      answer: letter,
      options: shuffledOptions(letter, wrong, random),
      payload: {
        promptKey: `${PREFIX}.letters.promptReverse`,
        promptParams: { value },
        visual: { kind: 'none' },
        response: 'choice',
        optionStyle: 'hebrew',
        explainKey: `${PREFIX}.explain.letterTable`,
      },
    });
  }
  const candidates = difficulty === 'basic' ? [value + 1, value - 1, value + 10, value * 10] : [value * 10, value / 10, value + 10, value - 10, value + 100, value + 1, value - 1];
  const wrong = pickDistractors(value, candidates.filter((n) => Number.isInteger(n) && n > 0), { min: 1, max: 400 });
  return makeQuestion({
    id: `g3gletter-${index}`,
    prompt: letter,
    answer: String(value),
    options: shuffledOptions(String(value), wrong.map(String), random),
    payload: {
      promptKey: `${PREFIX}.letters.prompt`,
      visual: { kind: 'letters', text: letter },
      response: 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.explain.letterTable`,
    },
  });
}

// --- the value of a word ---------------------------------------------------

function wordQuestion(difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> {
  const word = pick(random, wordsFor(difficulty));
  const letters = wordLetters(word);
  const values = letters.map(letterValue);
  const total = wordValue(word);
  const answers = difficulty === 'hard' ? [total] : [...values, total];
  const rows: StepRow[] = [];
  if (difficulty !== 'hard') {
    letters.forEach((letter) => rows.push({ cells: [{ k: 'text', v: letter, he: true }, { k: 'text', v: '=' }, { k: 'input', label: `${PREFIX}.field.letter` }] }));
  }
  rows.push({ cells: [{ k: 'label', key: `${PREFIX}.word.totalLabel` }, { k: 'text', v: '=' }, { k: 'input', label: `${PREFIX}.field.total` }] });
  return makeQuestion({
    id: `g3gword-${index}`,
    prompt: word,
    answer: answers.join(','),
    options: entryOptions(answers.join(',')),
    payload: {
      promptKey: `${PREFIX}.word.${difficulty === 'hard' ? 'promptTotal' : 'prompt'}`,
      visual: { kind: 'letters', text: word },
      response: 'steps',
      optionStyle: 'text',
      rows,
      answers,
      explainKey: `${PREFIX}.explain.word`,
    },
    grade: (value) => sameBoxes(value, answers),
  });
}

// --- find the word ---------------------------------------------------------

/** Four words of the level with four different values; the first is the answer. */
export function pickWordSet(difficulty: G3Difficulty, random: RandomSource): string[] {
  const words = wordsFor(difficulty);
  const answer = pick(random, words);
  const chosen = [answer];
  const taken = new Set([wordValue(answer)]);
  for (const word of shuffle(words, random)) {
    if (chosen.length === 4) break;
    const value = wordValue(word);
    if (taken.has(value)) continue;
    taken.add(value);
    chosen.push(word);
  }
  if (chosen.length < 4) throw new Error('gematria: not enough words with different values');
  return chosen;
}

function findQuestion(difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> {
  const [answer, ...wrong] = pickWordSet(difficulty, random);
  const value = wordValue(answer);
  return makeQuestion({
    id: `g3gfind-${index}`,
    prompt: String(value),
    answer,
    options: shuffledOptions(answer, wrong, random),
    payload: {
      promptKey: `${PREFIX}.find.prompt`,
      promptParams: { value },
      visual: { kind: 'none' },
      response: 'choice',
      optionStyle: 'hebrew',
      explainKey: `${PREFIX}.explain.find`,
    },
    // Typed or odd input must be refused, never throw: only a word of table letters can be right.
    grade: (picked) => picked !== '' && wordLetters(picked).every((letter) => LETTERS.includes(letter)) && wordValue(picked) === value,
  });
}

export const GEM_BUILDERS = {
  g3GemLetters: builderFor(letterQuestion),
  g3GemWord: builderFor(wordQuestion),
  g3GemFind: builderFor(findQuestion),
} as const;

export const gematriaActivities: TrainingActivityDefinition<G3Payload>[] = GEM_SKILL_IDS.map((id) => createG3Activity(id, `${PREFIX}.skills.${id}`, GEM_BUILDERS[id]));

/** The word the lesson works through. */
export const LESSON_WORD: string = data.lessonWord;
