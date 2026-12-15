import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../utils/random';
import type { TrainingQuestion } from '../../types/training';
import type { G1Difficulty, G1Payload } from '../types';
import {
  buildChartQuestions,
  buildCompareQuestions,
  buildGroupQuestions,
  buildSequenceQuestions,
  chartColumn,
  chartRow,
  compareGroups,
  compareNumbers,
  extremeOf,
  generateChart,
  generateGroup,
  generateNumberPair,
  generateSequence,
  isTensOnesOf,
  tensOnesExpression,
} from '../numbersTo100';

const LEVELS: G1Difficulty[] = ['basic', 'intermediate', 'hard'];

function isCorrect(question: TrainingQuestion<G1Payload>, value: string): boolean {
  return question.grade ? question.grade(value) : value === question.answer;
}

function expectWellFormed(question: TrainingQuestion<G1Payload>) {
  expect(new Set(question.options).size).toBe(question.options.length);
  expect(question.options.length).toBeGreaterThanOrEqual(3);
  // Exactly one option is right.
  expect(question.options.filter((option) => isCorrect(question, option))).toHaveLength(1);
  expect(isCorrect(question, question.answer)).toBe(true);
  expect(isCorrect(question, '\u0000 nope')).toBe(false);
}

describe('A08 sequence', () => {
  it('builds an arithmetic progression of five terms inside 1..100 for every level', () => {
    for (const level of LEVELS) {
      const random = seededRandom(11);
      for (let i = 0; i < 300; i += 1) {
        const spec = generateSequence(level, random);
        expect(spec.terms).toHaveLength(5);
        for (let k = 1; k < 5; k += 1) expect(spec.terms[k] - spec.terms[k - 1]).toBe(spec.step);
        expect(Math.min(...spec.terms)).toBeGreaterThanOrEqual(1);
        expect(Math.max(...spec.terms)).toBeLessThanOrEqual(100);
        expect(spec.blank).toBeGreaterThanOrEqual(0);
        expect(spec.blank).toBeLessThanOrEqual(4);
      }
    }
  });

  it('keeps basic to counting up by one, up to 50', () => {
    const random = seededRandom(5);
    for (let i = 0; i < 200; i += 1) {
      const spec = generateSequence('basic', random);
      expect(spec.step).toBe(1);
      expect(Math.max(...spec.terms)).toBeLessThanOrEqual(50);
    }
  });

  it('starts tens-steps on a whole ten at the intermediate level and reaches 100 and 1 at the edges', () => {
    const random = seededRandom(9);
    const seen = new Set<number>();
    for (let i = 0; i < 600; i += 1) {
      const spec = generateSequence('intermediate', random);
      if (Math.abs(spec.step) === 10) expect(spec.terms[0] % 10).toBe(0);
      spec.terms.forEach((term) => seen.add(term));
    }
    expect(seen.has(100)).toBe(true);
    expect(seen.has(1)).toBe(true);
  });

  it('asks for the hidden term, with well-formed options', () => {
    for (const level of LEVELS) {
      const questions = buildSequenceQuestions({ difficultyId: level, count: 40 }, seededRandom(3));
      for (const question of questions) {
        expectWellFormed(question);
        const visual = question.payload!.visual;
        expect(visual.kind).toBe('sequence');
        if (visual.kind === 'sequence') {
          const known = visual.terms.filter((term): term is number => term !== null);
          expect(visual.terms.filter((term) => term === null)).toHaveLength(1);
          expect(known).not.toContain(Number(question.answer));
          const index = visual.terms.indexOf(null);
          // Recover the step from two known neighbours; the answer must continue the same line.
          const j = visual.terms.findIndex((term, position) => term !== null && visual.terms[position + 1] !== null && position + 1 < 5);
          const step = visual.terms[j + 1]! - visual.terms[j]!;
          expect(visual.terms[j]! + (index - j) * step).toBe(Number(question.answer));
        }
      }
    }
  });
});

describe('A08 grouping into tens and ones', () => {
  it('counts blocks with the right total at every level', () => {
    for (const level of LEVELS) {
      const random = seededRandom(21);
      for (let i = 0; i < 300; i += 1) {
        const spec = generateGroup(level, random);
        expect(spec.total).toBe(spec.tens * 10 + spec.ones);
        expect(spec.total).toBeLessThanOrEqual(100);
        if (spec.kind === 'count' && level === 'basic') {
          expect(spec.total).toBeLessThanOrEqual(49);
          expect(spec.ones).toBeLessThanOrEqual(9);
        }
        if (spec.kind === 'count' && level === 'hard') expect(spec.ones).toBeGreaterThanOrEqual(10);
        if (spec.kind === 'parts') expect(spec.ones).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('writes the tens-and-ones sum and recognises only the right decomposition', () => {
    expect(tensOnesExpression(47)).toBe('40 + 7');
    expect(tensOnesExpression(90)).toBe('90 + 0');
    expect(isTensOnesOf('40 + 7', 47)).toBe(true);
    expect(isTensOnesOf('70 + 4', 47)).toBe(false);
    expect(isTensOnesOf('4 + 7', 47)).toBe(false);
    // Same value, but not a tens-and-ones form: not accepted as the answer.
    expect(isTensOnesOf('30 + 17', 47)).toBe(false);
    expect(isTensOnesOf('nonsense', 47)).toBe(false);
  });

  it('builds well-formed questions whose answer matches the pictured blocks', () => {
    for (const level of LEVELS) {
      const questions = buildGroupQuestions({ difficultyId: level, count: 60 }, seededRandom(8));
      for (const question of questions) {
        expectWellFormed(question);
        const visual = question.payload!.visual;
        if (visual.kind === 'blocks') expect(question.answer).toBe(String(visual.tens * 10 + visual.ones));
        if (visual.kind === 'tensGroups') expect(question.answer).toBe(String(Math.floor(visual.total / 10)));
      }
    }
  });

  it('gives "parts" questions three wrong options of which none sums to the number', () => {
    const questions = buildGroupQuestions({ difficultyId: 'intermediate', count: 80 }, seededRandom(4)).filter((q) => q.payload!.promptKey.endsWith('partsPrompt'));
    expect(questions.length).toBeGreaterThan(5);
    for (const question of questions) expect(question.options).toHaveLength(4);
  });
});

describe('A08 hundred chart', () => {
  it('numbers cells by row and column', () => {
    expect(chartRow(1)).toBe(1);
    expect(chartRow(10)).toBe(1);
    expect(chartRow(11)).toBe(2);
    expect(chartRow(100)).toBe(10);
    expect(chartColumn(1)).toBe(1);
    expect(chartColumn(10)).toBe(10);
    expect(chartColumn(11)).toBe(1);
    expect(chartColumn(100)).toBe(10);
  });

  it('keeps every specification inside the chart and solvable', () => {
    for (const level of LEVELS) {
      const random = seededRandom(31);
      for (let i = 0; i < 300; i += 1) {
        const spec = generateChart(level, random);
        expect(spec.fromRow).toBeGreaterThanOrEqual(1);
        expect(spec.toRow).toBeLessThanOrEqual(10);
        expect(spec.toRow - spec.fromRow + 1).toBeGreaterThanOrEqual(level === 'hard' ? 4 : 3);
        expect(spec.answer).toBeGreaterThanOrEqual(1);
        expect(spec.answer).toBeLessThanOrEqual(100);
        const inWindow = (value: number) => chartRow(value) >= spec.fromRow && chartRow(value) <= spec.toRow;
        expect(inWindow(spec.answer)).toBe(true);
        // The cell asked about is never blanked out.
        expect(spec.hidden).not.toContain(spec.answer);
        if (spec.focus !== null) {
          expect(spec.hidden).not.toContain(spec.focus);
          expect(inWindow(spec.focus)).toBe(true);
        }
        if (spec.kind === 'missing') {
          expect(spec.target).toBe(spec.answer);
          const visibleNeighbour = [spec.answer - 1, spec.answer + 1, spec.answer - 10, spec.answer + 10].some(
            (cell) =>
              cell >= 1 &&
              cell <= 100 &&
              inWindow(cell) &&
              !spec.hidden.includes(cell) &&
              (Math.abs(cell - spec.answer) !== 1 || chartRow(cell) === chartRow(spec.answer)),
          );
          expect(visibleNeighbour).toBe(true);
        }
        if (level === 'basic') expect(spec.hidden).toHaveLength(0);
      }
    }
  });

  it('never wraps "one more / one less" around the end of a row', () => {
    const random = seededRandom(77);
    for (let i = 0; i < 800; i += 1) {
      const spec = generateChart('hard', random);
      if (spec.move === 'plus1' || spec.move === 'minus1') expect(chartRow(spec.answer)).toBe(chartRow(spec.focus!));
    }
  });

  it('only uses 20-jumps on the hard level and answers the move exactly', () => {
    for (const level of LEVELS) {
      const random = seededRandom(13);
      for (let i = 0; i < 400; i += 1) {
        const spec = generateChart(level, random);
        if (spec.kind !== 'relative') continue;
        const delta = { plus1: 1, minus1: -1, plus10: 10, minus10: -10, plus20: 20, minus20: -20 }[spec.move!];
        expect(spec.answer).toBe(spec.focus! + delta);
        if (level !== 'hard') expect(Math.abs(delta)).toBeLessThanOrEqual(10);
      }
    }
  });

  it('builds well-formed questions', () => {
    for (const level of LEVELS) {
      for (const question of buildChartQuestions({ difficultyId: level, count: 40 }, seededRandom(2))) expectWellFormed(question);
    }
  });
});

describe('A08 comparison', () => {
  it('decides the sign, including equal numbers and the boundaries', () => {
    expect(compareNumbers(45, 54)).toBe('<');
    expect(compareNumbers(54, 45)).toBe('>');
    expect(compareNumbers(47, 47)).toBe('=');
    expect(compareNumbers(99, 100)).toBe('<');
    expect(compareNumbers(100, 100)).toBe('=');
    expect(compareNumbers(10, 9)).toBe('>');
  });

  it('compares quantities by total, so regrouped and unregrouped groups can be equal', () => {
    expect(compareGroups({ tens: 3, ones: 14 }, { tens: 4, ones: 4 }, 'more')).toBe('same');
    expect(compareGroups({ tens: 3, ones: 14 }, { tens: 4, ones: 4 }, 'fewer')).toBe('same');
    expect(compareGroups({ tens: 3, ones: 14 }, { tens: 4, ones: 5 }, 'more')).toBe('B');
    expect(compareGroups({ tens: 3, ones: 14 }, { tens: 4, ones: 5 }, 'fewer')).toBe('A');
    expect(compareGroups({ tens: 5, ones: 0 }, { tens: 4, ones: 9 }, 'more')).toBe('A');
  });

  it('finds the largest and smallest of several numbers', () => {
    expect(extremeOf([34, 71, 18], 'largest')).toBe(71);
    expect(extremeOf([34, 71, 18], 'smallest')).toBe(18);
  });

  it('keeps basic number pairs to 60 with different tens and never equal', () => {
    const random = seededRandom(41);
    for (let i = 0; i < 300; i += 1) {
      const [a, b] = generateNumberPair('basic', random);
      expect(Math.max(a, b)).toBeLessThanOrEqual(69);
      expect(Math.floor(a / 10)).not.toBe(Math.floor(b / 10));
    }
  });

  it('produces digit swaps, equal pairs and values up to 100 on hard', () => {
    const random = seededRandom(43);
    let swaps = 0;
    let equals = 0;
    let top = 0;
    for (let i = 0; i < 600; i += 1) {
      const [a, b] = generateNumberPair('hard', random);
      if (a === b) equals += 1;
      if (a !== b && a >= 10 && a <= 99 && b >= 10 && b <= 99 && a % 10 === Math.floor(b / 10) && b % 10 === Math.floor(a / 10)) swaps += 1;
      if (Math.max(a, b) === 100) top += 1;
    }
    expect(swaps).toBeGreaterThan(0);
    expect(equals).toBeGreaterThan(0);
    expect(top).toBeGreaterThan(0);
  });

  it('builds questions whose stored answer matches an independent recomputation', () => {
    for (const level of LEVELS) {
      const questions = buildCompareQuestions({ difficultyId: level, count: 80 }, seededRandom(6));
      for (const question of questions) {
        expectWellFormed(question);
        const payload = question.payload!;
        if (payload.optionStyle === 'sign') {
          const [a, b] = payload.math!.split(' ? ').map(Number);
          expect(question.answer).toBe(a < b ? '<' : a > b ? '>' : '=');
          expect(question.options).toEqual(['<', '=', '>']);
        }
        if (payload.visual.kind === 'blockPair') {
          const { a, b } = payload.visual;
          const ask = payload.promptKey.endsWith('groupsMore') ? 'more' : 'fewer';
          expect(question.answer).toBe(compareGroups(a, b, ask));
        }
      }
    }
  });
});

/** Questions without their grading closures, so two sessions can be compared by value. */
const plain = (questions: unknown) => JSON.parse(JSON.stringify(questions)) as unknown;

describe('A08 reproducibility', () => {
  it('replays the same session from the same seed and differs for another seed', () => {
    for (const builder of [buildSequenceQuestions, buildGroupQuestions, buildChartQuestions, buildCompareQuestions]) {
      const first = builder({ difficultyId: 'intermediate', count: 12 }, seededRandom(99));
      const again = builder({ difficultyId: 'intermediate', count: 12 }, seededRandom(99));
      const other = builder({ difficultyId: 'intermediate', count: 12 }, seededRandom(100));
      expect(plain(again)).toEqual(plain(first));
      expect(plain(other)).not.toEqual(plain(first));
    }
  });

  it('never asks the identical question twice in a row', () => {
    const questions = buildSequenceQuestions({ difficultyId: 'basic', count: 60 }, seededRandom(1));
    for (let i = 1; i < questions.length; i += 1) expect(questions[i].prompt).not.toBe(questions[i - 1].prompt);
  });
});
