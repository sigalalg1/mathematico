import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../utils/random';
import { parseWholeNumber, pickDistractors } from '../common';
import {
  assertSoundTensProblem,
  buildTensAddQuestions,
  buildTensMissingQuestions,
  buildTensSubQuestions,
  generateTensAdd,
  generateTensMissing,
  generateTensSub,
  tensExpression,
} from '../wholeTens';
import type { G1Difficulty } from '../types';

const LEVELS: G1Difficulty[] = ['basic', 'intermediate', 'hard'];

describe('A09 whole tens', () => {
  it('adds whole tens inside 50 (basic) and 100 (others), never starting from 0', () => {
    for (const level of LEVELS) {
      const random = seededRandom(17);
      let reachedTop = false;
      for (let i = 0; i < 400; i += 1) {
        const p = generateTensAdd(level, random);
        assertSoundTensProblem(p);
        expect(p.first).toBeGreaterThanOrEqual(10);
        expect(p.second).toBeGreaterThanOrEqual(10);
        expect(p.result).toBe(p.first + p.second);
        expect(p.result).toBeLessThanOrEqual(level === 'basic' ? 50 : 100);
        if (p.result === 100) reachedTop = true;
      }
      if (level !== 'basic') expect(reachedTop).toBe(true);
    }
  });

  it('subtracts whole tens without a negative result; only hard may reach 0', () => {
    for (const level of LEVELS) {
      const random = seededRandom(19);
      let zero = false;
      for (let i = 0; i < 600; i += 1) {
        const p = generateTensSub(level, random);
        assertSoundTensProblem(p);
        expect(p.result).toBe(p.first - p.second);
        expect(p.result).toBeGreaterThanOrEqual(0);
        expect(p.first).toBeLessThanOrEqual(level === 'basic' ? 50 : 100);
        if (p.result === 0) zero = true;
      }
      expect(zero).toBe(level === 'hard');
    }
  });

  it('builds missing-number forms; basic only asks for the second number', () => {
    for (const level of LEVELS) {
      const random = seededRandom(23);
      const unknowns = new Set<string>();
      for (let i = 0; i < 400; i += 1) {
        const p = generateTensMissing(level, random);
        assertSoundTensProblem(p);
        unknowns.add(p.unknown);
        expect(p.answer).toBeGreaterThan(0);
        expect(tensExpression(p)).toContain('?');
        if (level === 'basic') expect(p.result).toBeLessThanOrEqual(50);
      }
      expect(unknowns.has('second')).toBe(true);
      if (level === 'basic') expect(unknowns.has('first')).toBe(false);
      else expect(unknowns.has('first')).toBe(true);
    }
  });

  it('writes the expression with a real minus sign and the unknown in place', () => {
    expect(tensExpression({ operator: '+', first: 30, second: 20, result: 50, unknown: 'result', answer: 50 })).toBe('30 + 20 = ?');
    expect(tensExpression({ operator: '−', first: 70, second: 30, result: 40, unknown: 'second', answer: 30 })).toBe('70 − ? = 40');
  });

  it('rejects an unsound problem', () => {
    expect(() => assertSoundTensProblem({ operator: '+', first: 35, second: 20, result: 55, unknown: 'result', answer: 55 })).toThrow();
    expect(() => assertSoundTensProblem({ operator: '+', first: 60, second: 50, result: 110, unknown: 'result', answer: 110 })).toThrow();
    expect(() => assertSoundTensProblem({ operator: '−', first: 20, second: 50, result: -30, unknown: 'result', answer: -30 })).toThrow();
  });

  it('accepts equivalent typed answers and rejects wrong ones', () => {
    const [question] = buildTensAddQuestions({ difficultyId: 'hard', count: 1 }, seededRandom(2));
    const answer = Number(question.answer);
    expect(question.payload!.response).toBe('entry');
    expect(question.grade!(String(answer))).toBe(true);
    expect(question.grade!(` ${answer} `)).toBe(true);
    expect(question.grade!(`0${answer}`)).toBe(true);
    expect(question.grade!(String(answer / 10))).toBe(false);
    expect(question.grade!(String(answer + 10))).toBe(false);
    expect(question.grade!(`${answer}.5`)).toBe(false);
    expect(question.grade!(`-${answer}`)).toBe(false);
    expect(question.grade!('')).toBe(false);
    expect(question.grade!('five')).toBe(false);
  });

  it('parses typed whole numbers strictly', () => {
    expect(parseWholeNumber('40')).toBe(40);
    expect(parseWholeNumber(' 040 ')).toBe(40);
    expect(parseWholeNumber('٤٠')).toBe(40);
    expect(parseWholeNumber('4 0')).toBeNull();
    expect(parseWholeNumber('4.0')).toBeNull();
    expect(parseWholeNumber('+40')).toBeNull();
    expect(parseWholeNumber('')).toBeNull();
    expect(parseWholeNumber('12345')).toBeNull();
  });

  it('gives three distinct wrong options inside range, never the answer, and includes the "forgot the zero" slip', () => {
    for (const level of LEVELS) {
      for (const build of [buildTensAddQuestions, buildTensSubQuestions, buildTensMissingQuestions]) {
        for (const question of build({ difficultyId: level, count: 40 }, seededRandom(5))) {
          expect(question.options).toHaveLength(4);
          expect(new Set(question.options).size).toBe(4);
          expect(question.options).toContain(question.answer);
          for (const option of question.options) {
            const value = Number(option);
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThanOrEqual(100);
          }
          const answer = Number(question.answer);
          if (answer >= 20) expect(question.options).toContain(String(answer / 10));
        }
      }
    }
  });

  it('only shows the rods picture at the basic level, and types the answer only on hard', () => {
    const basic = buildTensAddQuestions({ difficultyId: 'basic', count: 10 }, seededRandom(3));
    const mid = buildTensAddQuestions({ difficultyId: 'intermediate', count: 10 }, seededRandom(3));
    const hard = buildTensSubQuestions({ difficultyId: 'hard', count: 10 }, seededRandom(3));
    expect(basic.every((q) => q.payload!.visual.kind === 'tensSum' && q.payload!.response === 'choice')).toBe(true);
    expect(mid.every((q) => q.payload!.visual.kind === 'none')).toBe(true);
    expect(hard.every((q) => q.payload!.response === 'entry')).toBe(true);
    const sub = buildTensSubQuestions({ difficultyId: 'basic', count: 10 }, seededRandom(3));
    for (const q of sub) {
      const visual = q.payload!.visual;
      expect(visual.kind).toBe('blocks');
      if (visual.kind === 'blocks') expect(visual.tens - visual.crossedTens!).toBe(Number(q.answer) / 10);
    }
  });

  it('draws the rods from the same numbers as the expression', () => {
    for (const question of buildTensAddQuestions({ difficultyId: 'basic', count: 30 }, seededRandom(8))) {
      const visual = question.payload!.visual;
      if (visual.kind !== 'tensSum') throw new Error('expected tensSum');
      expect(question.prompt).toBe(`${visual.first * 10} + ${visual.second * 10} = ?`);
      expect(question.answer).toBe(String((visual.first + visual.second) * 10));
    }
  });

  it('is reproducible from a seed', () => {
    const plain = (questions: unknown) => JSON.parse(JSON.stringify(questions)) as unknown;
    const run = (seed: number) => plain(buildTensMissingQuestions({ difficultyId: 'intermediate', count: 15 }, seededRandom(seed)));
    expect(run(7)).toEqual(run(7));
    expect(run(8)).not.toEqual(run(7));
  });
});

describe('distractor helper', () => {
  it('always returns the requested count of distinct in-range values', () => {
    for (let answer = 0; answer <= 100; answer += 5) {
      const wrong = pickDistractors(answer, [answer + 1], { min: 0, max: 100 });
      expect(wrong).toHaveLength(3);
      expect(new Set([...wrong, answer]).size).toBe(4);
    }
    // Too small a range to hold three different wrong answers is an error, not a duplicate option.
    expect(() => pickDistractors(2, [], { min: 1, max: 3 })).toThrow();
    expect(pickDistractors(2, [], { min: 1, max: 4 })).toHaveLength(3);
  });
});
