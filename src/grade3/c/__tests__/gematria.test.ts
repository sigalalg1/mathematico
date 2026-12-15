import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import { GEM_BUILDERS, LESSON_WORD, LETTERS, LETTER_VALUES, letterValue, pickWordSet, WORDS, wordLetters, wordsFor, wordValue } from '../gematria';
import { forEachQuestion, LEVELS } from './soundness';

const FINALS = ['ך', 'ם', 'ן', 'ף', 'ץ'];

describe('gematria letter table', () => {
  it('has the 22 standard values: 1-9, 10-90 and 100-400', () => {
    expect(LETTERS).toHaveLength(22);
    expect(LETTER_VALUES).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 200, 300, 400]);
    expect(letterValue('א')).toBe(1);
    expect(letterValue('י')).toBe(10);
    expect(letterValue('ק')).toBe(100);
    expect(letterValue('ת')).toBe(400);
    expect(() => letterValue('ך')).toThrow();
  });

  it('known word values', () => {
    expect(wordValue('דג')).toBe(7);
    expect(wordValue('בית')).toBe(412);
    expect(wordValue('כלב')).toBe(52);
    expect(wordValue(LESSON_WORD)).toBe(7);
  });

  it('the word list is short, familiar-length, final-letter free and every value is below 1,000', () => {
    expect(WORDS.length).toBeGreaterThan(30);
    expect(new Set(WORDS).size).toBe(WORDS.length);
    for (const word of WORDS) {
      expect(word.length, word).toBeGreaterThanOrEqual(2);
      expect(word.length, word).toBeLessThanOrEqual(5);
      for (const letter of wordLetters(word)) expect(FINALS.includes(letter), word).toBe(false);
      expect(wordValue(word), word).toBeLessThan(1000);
    }
  });

  it('each level has enough words with different values to build four options', () => {
    for (const level of LEVELS) {
      const words = wordsFor(level);
      expect(words.length, level).toBeGreaterThanOrEqual(10);
      expect(new Set(words.map(wordValue)).size, level).toBeGreaterThanOrEqual(10);
    }
    expect(wordsFor('basic').every((word) => word.length <= 3 && wordLetters(word).every((letter) => letterValue(letter) < 100))).toBe(true);
    expect(wordsFor('intermediate').every((word) => word.length <= 3)).toBe(true);
  });

  it('pickWordSet returns four words of four different values', () => {
    const random = seededRandom(12);
    for (const level of LEVELS) {
      for (let i = 0; i < 100; i += 1) {
        const set = pickWordSet(level, random);
        expect(new Set(set.map(wordValue)).size).toBe(4);
      }
    }
  });
});

describe('gematria activities', () => {
  it('letters: choice of the value; hard also asks the letter for a value', () => {
    let reversed = 0;
    forEachQuestion(GEM_BUILDERS.g3GemLetters, 60, (question, level) => {
      const payload = question.payload!;
      if (payload.optionStyle === 'hebrew') {
        reversed += 1;
        expect(level).toBe('hard');
        expect(letterValue(question.answer)).toBe(Number(question.prompt));
      } else {
        expect(payload.visual.kind === 'letters' && payload.visual.text).toBe(question.prompt);
        expect(letterValue(question.prompt)).toBe(Number(question.answer));
        if (level === 'basic') expect(Number(question.answer)).toBeLessThan(100);
      }
    });
    expect(reversed).toBeGreaterThan(5);
  });

  it('word: a box per letter then the total (basic, intermediate), only the total on hard', () => {
    forEachQuestion(GEM_BUILDERS.g3GemWord, 40, (question, level) => {
      const payload = question.payload!;
      const word = question.prompt;
      expect(payload.visual.kind === 'letters' && payload.visual.text).toBe(word);
      const total = wordValue(word);
      expect(payload.answers![payload.answers!.length - 1]).toBe(total);
      if (level === 'hard') expect(payload.answers).toEqual([total]);
      else expect(payload.answers).toEqual([...wordLetters(word).map(letterValue), total]);
    });
  });

  it('find: the answer word has the asked value and no other option has it', () => {
    forEachQuestion(GEM_BUILDERS.g3GemFind, 40, (question) => {
      const value = Number(question.prompt);
      expect(wordValue(question.answer)).toBe(value);
      expect(question.options.filter((option) => wordValue(option) === value)).toEqual([question.answer]);
    });
  });
});
