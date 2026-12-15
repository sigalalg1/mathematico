import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../utils/random';
import {
  formatClockTime,
  handAngles,
  isSameClockTime,
  minutesForLevel,
  numeralPosition,
  parseClockTime,
  polar,
  swappedHands,
} from '../clock';
import {
  buildClockQuestions,
  buildDataQuestions,
  clockDistractors,
  dataAnswer,
  generateClockTime,
  generateDataSpec,
  type DataSpec,
} from '../dataTime';
import type { G1Difficulty } from '../types';

const LEVELS: G1Difficulty[] = ['basic', 'intermediate', 'hard'];
const plain = (value: unknown) => JSON.parse(JSON.stringify(value)) as unknown;

describe('clock geometry', () => {
  it('puts the hands where a real clock has them', () => {
    expect(handAngles({ hour: 3, minute: 0 })).toEqual({ hour: 90, minute: 0 });
    expect(handAngles({ hour: 12, minute: 0 })).toEqual({ hour: 0, minute: 0 });
    // At half past the hour hand sits half way between two numbers.
    expect(handAngles({ hour: 3, minute: 30 })).toEqual({ hour: 105, minute: 180 });
    expect(handAngles({ hour: 6, minute: 45 })).toEqual({ hour: 202.5, minute: 270 });
    expect(handAngles({ hour: 12, minute: 15 })).toEqual({ hour: 7.5, minute: 90 });
  });

  it('measures angles clockwise from 12', () => {
    const center = { x: 100, y: 100 };
    const top = polar(center, 50, 0);
    const right = polar(center, 50, 90);
    const bottom = polar(center, 50, 180);
    expect(top.x).toBeCloseTo(100);
    expect(top.y).toBeCloseTo(50);
    expect(right.x).toBeCloseTo(150);
    expect(right.y).toBeCloseTo(100);
    expect(bottom.y).toBeCloseTo(150);
    expect(numeralPosition(center, 60, 12).y).toBeCloseTo(40);
    expect(numeralPosition(center, 60, 3).x).toBeCloseTo(160);
    expect(numeralPosition(center, 60, 6).y).toBeCloseTo(160);
    expect(numeralPosition(center, 60, 9).x).toBeCloseTo(40);
  });

  it('formats and parses times, accepting equivalent spellings only', () => {
    expect(formatClockTime({ hour: 3, minute: 0 })).toBe('3:00');
    expect(formatClockTime({ hour: 12, minute: 5 })).toBe('12:05');
    expect(parseClockTime('3:30')).toEqual({ hour: 3, minute: 30 });
    expect(parseClockTime(' 03:30 ')).toEqual({ hour: 3, minute: 30 });
    expect(parseClockTime('12:00')).toEqual({ hour: 12, minute: 0 });
    expect(parseClockTime('0:30')).toBeNull();
    expect(parseClockTime('13:00')).toBeNull();
    expect(parseClockTime('3:60')).toBeNull();
    expect(parseClockTime('3.30')).toBeNull();
    expect(parseClockTime('3:5')).toBeNull();
    expect(parseClockTime('')).toBeNull();
    expect(isSameClockTime({ hour: 3, minute: 30 }, { hour: 3, minute: 30 })).toBe(true);
    expect(isSameClockTime({ hour: 3, minute: 30 }, { hour: 4, minute: 30 })).toBe(false);
  });

  it('lists the minutes each level may use', () => {
    expect(minutesForLevel('hours')).toEqual([0]);
    expect(minutesForLevel('halves')).toEqual([0, 30]);
    expect(minutesForLevel('quarters')).toEqual([0, 15, 30, 45]);
  });

  it('swaps the hands the way a child misreads them', () => {
    expect(swappedHands({ hour: 3, minute: 0 })).toEqual({ hour: 12, minute: 15 });
    expect(swappedHands({ hour: 3, minute: 30 })).toEqual({ hour: 6, minute: 15 });
    expect(swappedHands({ hour: 3, minute: 7 })).toBeNull();
  });
});

describe('A10 clock questions', () => {
  it('only uses the minutes of the level', () => {
    for (const [level, minutes] of [
      ['basic', [0]],
      ['intermediate', [0, 30]],
      ['hard', [0, 15, 30, 45]],
    ] as const) {
      const random = seededRandom(3);
      const seen = new Set<number>();
      for (let i = 0; i < 300; i += 1) {
        const time = generateClockTime(level, random);
        expect(time.hour).toBeGreaterThanOrEqual(1);
        expect(time.hour).toBeLessThanOrEqual(12);
        expect(minutes).toContain(time.minute);
        seen.add(time.minute);
      }
      expect([...seen].sort((a, b) => a - b)).toEqual([...minutes]);
    }
  });

  it('always has three distinct wrong times, none equal to the right one', () => {
    for (const level of LEVELS) {
      const random = seededRandom(14);
      for (let i = 0; i < 300; i += 1) {
        const time = generateClockTime(level, random);
        const wrong = clockDistractors(time, level, random);
        expect(wrong).toHaveLength(3);
        expect(new Set(wrong.map(formatClockTime)).size).toBe(3);
        expect(wrong.some((candidate) => isSameClockTime(candidate, time))).toBe(false);
        // Every wrong clock really looks different: different hand angles.
        for (const candidate of wrong) expect(handAngles(candidate)).not.toEqual(handAngles(time));
      }
    }
  });

  it('includes the "read the hour hand as the next number" slip for half hours', () => {
    expect(clockDistractors({ hour: 3, minute: 30 }, 'intermediate', seededRandom(1)).map(formatClockTime)).toContain('4:30');
  });

  it('builds questions with the picture and the answer from the same time', () => {
    for (const level of LEVELS) {
      for (const question of buildClockQuestions({ difficultyId: level, count: 60 }, seededRandom(6))) {
        const payload = question.payload!;
        expect(new Set(question.options).size).toBe(4);
        expect(question.options).toContain(question.answer);
        expect(question.grade!(question.answer)).toBe(true);
        expect(question.grade!('0' + question.answer)).toBe(question.answer.length === 4);
        for (const option of question.options) expect(parseClockTime(option)).not.toBeNull();
        if (payload.visual.kind === 'clock') {
          expect(formatClockTime({ hour: payload.visual.hour, minute: payload.visual.minute })).toBe(question.answer);
          expect(payload.optionStyle).toBe('text');
        } else {
          expect(payload.math).toBe(question.answer);
          expect(payload.optionStyle).toBe('clock');
          expect(level).not.toBe('basic');
        }
      }
    }
  });

  it('rejects the wrong times', () => {
    const [question] = buildClockQuestions({ difficultyId: 'hard', count: 1 }, seededRandom(4));
    for (const option of question.options) expect(question.grade!(option)).toBe(option === question.answer);
    expect(question.grade!('banana')).toBe(false);
  });

  it('is reproducible from a seed', () => {
    const run = (seed: number) => plain(buildClockQuestions({ difficultyId: 'hard', count: 12 }, seededRandom(seed)));
    expect(run(5)).toEqual(run(5));
    expect(run(6)).not.toEqual(run(5));
  });
});

describe('A10 data questions', () => {
  it('draws distinct counts so most and least are unique, with 3 rows on basic and 4 after', () => {
    for (const level of LEVELS) {
      const random = seededRandom(27);
      for (let i = 0; i < 200; i += 1) {
        const spec = generateDataSpec(level, random);
        expect(spec.rows).toHaveLength(level === 'basic' ? 3 : 4);
        const counts = spec.rows.map((row) => row.count);
        expect(new Set(counts).size).toBe(counts.length);
        expect(Math.min(...counts)).toBeGreaterThanOrEqual(1);
        expect(Math.max(...counts)).toBeLessThanOrEqual(level === 'basic' ? 6 : 10);
        expect(new Set(spec.rows.map((row) => row.shape)).size).toBe(spec.rows.length);
        expect(new Set(spec.rows.map((row) => row.key)).size).toBe(spec.rows.length);
        expect(spec.style).toBe(level === 'basic' ? 'icons' : level === 'intermediate' ? 'tally' : spec.style);
        if (level === 'basic') expect(['count', 'most', 'least']).toContain(spec.ask);
      }
    }
  });

  it('works the answer out from the rows that are drawn', () => {
    const rows = [
      { key: 'apple', shape: 'circle' as const, count: 3 },
      { key: 'banana', shape: 'square' as const, count: 7 },
      { key: 'grapes', shape: 'triangle' as const, count: 5 },
    ];
    const base: Omit<DataSpec, 'ask' | 'subjects'> = { theme: 'fruit', style: 'icons', rows };
    expect(dataAnswer({ ...base, ask: 'count', subjects: [2] })).toBe('5');
    expect(dataAnswer({ ...base, ask: 'most', subjects: [] })).toBe('banana');
    expect(dataAnswer({ ...base, ask: 'least', subjects: [] })).toBe('apple');
    expect(dataAnswer({ ...base, ask: 'more', subjects: [1, 0] })).toBe('4');
    expect(dataAnswer({ ...base, ask: 'total', subjects: [0, 2] })).toBe('8');
  });

  it('always asks "how many more" with the longer row first', () => {
    const random = seededRandom(33);
    let seen = 0;
    for (let i = 0; i < 400; i += 1) {
      const spec = generateDataSpec('hard', random);
      if (spec.ask !== 'more') continue;
      seen += 1;
      expect(spec.rows[spec.subjects[0]].count).toBeGreaterThan(spec.rows[spec.subjects[1]].count);
      expect(Number(dataAnswer(spec))).toBeGreaterThan(0);
    }
    expect(seen).toBeGreaterThan(10);
  });

  it('builds well-formed questions with exactly one right option', () => {
    for (const level of LEVELS) {
      for (const question of buildDataQuestions({ difficultyId: level, count: 60 }, seededRandom(12))) {
        const payload = question.payload!;
        expect(new Set(question.options).size).toBe(question.options.length);
        expect(question.options.filter((option) => question.grade!(option))).toHaveLength(1);
        expect(question.grade!(question.answer)).toBe(true);
        expect(payload.visual.kind).toBe('data');
        if (payload.visual.kind === 'data') {
          if (payload.optionStyle === 'item') {
            const keys = payload.visual.rows.map((row) => row.key);
            expect([...question.options].sort()).toEqual([...keys].sort());
          } else {
            expect(question.options).toHaveLength(4);
          }
        }
      }
    }
  });

  it('is reproducible from a seed', () => {
    const run = (seed: number) => plain(buildDataQuestions({ difficultyId: 'hard', count: 12 }, seededRandom(seed)));
    expect(run(2)).toEqual(run(2));
    expect(run(3)).not.toEqual(run(2));
  });
});
