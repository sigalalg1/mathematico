import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import { formatClockTime, handAngles, parseClockTime, type ClockTime } from '../../../grade1Late/clock';
import {
  DAY_KEYS,
  MONTH_KEYS,
  TIME_BUILDERS,
  addMinutes,
  clockDistractors,
  cycleStep,
  elapsedAnswer,
  generateClockTime,
  generateElapsedSpec,
  minutesBetween,
  minutesFor,
  weekdayOfDate,
} from '../time';
import type { G2Difficulty } from '../types';

const LEVELS: G2Difficulty[] = ['basic', 'intermediate', 'hard'];
const plain = (value: unknown) => JSON.parse(JSON.stringify(value)) as unknown;

describe('clock ranges', () => {
  it('uses hour and half hour, then quarters, then five minutes', () => {
    expect(minutesFor('basic')).toEqual([0, 30]);
    expect(minutesFor('intermediate')).toEqual([0, 15, 30, 45]);
    expect(minutesFor('hard')).toEqual([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]);
  });

  it('only generates times of its level, hours 1 to 12', () => {
    const random = seededRandom(4);
    for (const level of LEVELS) {
      const minutes = new Set<number>();
      for (let i = 0; i < 400; i += 1) {
        const time = generateClockTime(level, random);
        expect(time.hour).toBeGreaterThanOrEqual(1);
        expect(time.hour).toBeLessThanOrEqual(12);
        expect(minutesFor(level)).toContain(time.minute);
        minutes.add(time.minute);
      }
      expect(minutes.size).toBe(minutesFor(level).length);
    }
  });

  it('puts the hour hand between numbers at five-minute times', () => {
    expect(handAngles({ hour: 3, minute: 20 })).toEqual({ hour: 100, minute: 120 });
    expect(handAngles({ hour: 12, minute: 55 })).toEqual({ hour: 27.5, minute: 330 });
  });

  it('always gives three distinct wrong times for every possible time', () => {
    const random = seededRandom(8);
    for (const level of LEVELS) {
      for (let hour = 1; hour <= 12; hour += 1) {
        for (const minute of minutesFor(level)) {
          const time = { hour, minute };
          const wrong = clockDistractors(time, level, random);
          expect(wrong).toHaveLength(3);
          const texts = wrong.map(formatClockTime);
          expect(new Set(texts).size).toBe(3);
          expect(texts).not.toContain(formatClockTime(time));
          for (const item of wrong) expect(parseClockTime(formatClockTime(item))).toEqual(item);
        }
      }
    }
  });

  it('read and match questions agree with the drawn time and accept only the right one', () => {
    const random = seededRandom(17);
    for (const level of LEVELS) {
      for (const q of TIME_BUILDERS.grade2ClockRead({ difficultyId: level, count: 40 }, random)) {
        const { visual } = q.payload!;
        if (visual.kind !== 'clock') throw new Error('clock expected');
        expect(formatClockTime({ hour: visual.hour, minute: visual.minute })).toBe(q.answer);
        expect(q.options).toContain(q.answer);
        expect(q.grade!(q.answer)).toBe(true);
        expect(q.grade!(` ${q.answer} `)).toBe(true);
        for (const option of q.options.filter((o) => o !== q.answer)) expect(q.grade!(option)).toBe(false);
      }
      for (const q of TIME_BUILDERS.grade2ClockMatch({ difficultyId: level, count: 40 }, random)) {
        expect(q.payload!.optionStyle).toBe('clock');
        expect(q.payload!.math).toBe(q.answer);
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options).size).toBe(4);
        expect(q.options).toContain(q.answer);
      }
    }
  });
});

describe('elapsed time', () => {
  it('adds minutes around the 12-hour face', () => {
    expect(addMinutes({ hour: 11, minute: 0 }, 120)).toEqual({ hour: 1, minute: 0 });
    expect(addMinutes({ hour: 12, minute: 30 }, 60)).toEqual({ hour: 1, minute: 30 });
    expect(addMinutes({ hour: 3, minute: 50 }, 10)).toEqual({ hour: 4, minute: 0 });
    expect(addMinutes({ hour: 1, minute: 0 }, -60)).toEqual({ hour: 12, minute: 0 });
  });

  it('measures the minutes between two readings', () => {
    expect(minutesBetween({ hour: 3, minute: 10 }, { hour: 3, minute: 25 })).toBe(15);
    expect(minutesBetween({ hour: 11, minute: 0 }, { hour: 2, minute: 0 })).toBe(180);
  });

  it('stays in whole hours on basic and intermediate, and inside one hour on hard', () => {
    const random = seededRandom(6);
    for (let i = 0; i < 400; i += 1) {
      const basic = generateElapsedSpec('basic', random);
      expect(basic.start.minute).toBe(0);
      expect(basic.ask).toBe('end');
      expect(basic.amount).toBeGreaterThanOrEqual(2);
      expect(minutesBetween(basic.start, basic.end)).toBe(basic.amount * 60);
      const middle = generateElapsedSpec('intermediate', random);
      expect([0, 30]).toContain(middle.start.minute);
      expect(middle.end.minute).toBe(middle.start.minute);
      expect(minutesBetween(middle.start, middle.end)).toBe(middle.amount * 60);
      const hard = generateElapsedSpec('hard', random);
      expect(hard.amount % 5).toBe(0);
      expect(hard.start.minute + hard.amount).toBeLessThanOrEqual(60);
      expect(minutesBetween(hard.start, hard.end)).toBe(hard.amount);
    }
  });

  it('draws the clocks and answers from the same times', () => {
    const random = seededRandom(19);
    for (const level of LEVELS) {
      for (const q of TIME_BUILDERS.grade2Elapsed({ difficultyId: level, count: 60 }, random)) {
        const { visual, promptKey } = q.payload!;
        if (visual.kind !== 'clockPair') throw new Error('clock pair expected');
        expect(q.options).toContain(q.answer);
        expect(new Set(q.options).size).toBe(q.options.length);
        expect(q.options).toHaveLength(4);
        if (promptKey.includes('end')) {
          expect(visual.end).toBeNull();
          const n = Number(q.payload!.promptParams!.n);
          const unitMinutes = promptKey.includes('Hours') ? 60 : 1;
          expect(formatClockTime(addMinutes(visual.start, n * unitMinutes))).toBe(q.answer);
        } else {
          expect(visual.end).not.toBeNull();
          const minutes = minutesBetween(visual.start, visual.end as ClockTime);
          expect(Number(q.answer)).toBe(promptKey.includes('hours') ? minutes / 60 : minutes);
        }
        expect(q.grade!(q.answer)).toBe(true);
        for (const option of q.options.filter((o) => o !== q.answer)) expect(q.grade!(option)).toBe(false);
      }
    }
  });

  it('gives the end time as the answer for an end question', () => {
    const spec = generateElapsedSpec('basic', seededRandom(1));
    expect(elapsedAnswer(spec)).toBe(formatClockTime(spec.end));
  });
});

describe('days, months and the calendar', () => {
  it('cycles forwards and backwards', () => {
    expect(cycleStep(6, 1, 7)).toBe(0);
    expect(cycleStep(0, -1, 7)).toBe(6);
    expect(cycleStep(11, 3, 12)).toBe(2);
    expect(cycleStep(1, -4, 12)).toBe(9);
    expect(DAY_KEYS).toHaveLength(7);
    expect(MONTH_KEYS).toHaveLength(12);
  });

  it('finds the weekday of a date from the weekday of the 1st', () => {
    expect(weekdayOfDate(0, 1)).toBe(0);
    expect(weekdayOfDate(0, 8)).toBe(0);
    expect(weekdayOfDate(3, 1)).toBe(3);
    expect(weekdayOfDate(3, 5)).toBe(0);
    expect(weekdayOfDate(5, 30)).toBe(cycleStep(5, 29, 7));
  });

  it('keeps basic to weekday strips without wrapping, and the strip agrees with the answer', () => {
    const random = seededRandom(23);
    const questions = TIME_BUILDERS.grade2Calendar({ difficultyId: 'basic', count: 200 }, random);
    for (const q of questions) {
      const { visual } = q.payload!;
      if (visual.kind === 'strip' && visual.blank >= 0) {
        expect(visual.set).toBe('days');
        expect(visual.items).toHaveLength(3);
        expect(visual.items[1] - visual.items[0]).toBe(1);
        expect(visual.items[2] - visual.items[1]).toBe(1);
        expect(DAY_KEYS[visual.items[visual.blank]]).toBe(q.answer);
        expect(q.options).toHaveLength(4);
      } else {
        expect(q.answer).toBe('7');
      }
      expect(q.options).toContain(q.answer);
      expect(new Set(q.options).size).toBe(q.options.length);
    }
  });

  it('marks the right weekday on the hard calendar page and steps around the cycle', () => {
    const random = seededRandom(31);
    const questions = TIME_BUILDERS.grade2Calendar({ difficultyId: 'hard', count: 300 }, random);
    const kinds = new Set<string>();
    for (const q of questions) {
      const { visual, promptKey, promptParams } = q.payload!;
      kinds.add(visual.kind);
      if (visual.kind === 'calendar') {
        expect(visual.mark).toBeGreaterThanOrEqual(2);
        expect(visual.mark).toBeLessThanOrEqual(visual.days);
        expect(DAY_KEYS[weekdayOfDate(visual.firstDay, visual.mark)]).toBe(q.answer);
        expect(promptParams!.date).toBe(visual.mark);
      } else if (promptKey.includes('Step')) {
        const set = promptKey.includes('days') ? DAY_KEYS : MONTH_KEYS;
        const from = String(promptParams!.from).split('.').pop()!;
        const n = Number(promptParams!.n);
        const steps = promptKey.includes('After') ? n : -n;
        expect(set[cycleStep((set as readonly string[]).indexOf(from), steps, set.length)]).toBe(q.answer);
      }
      expect(q.options).toContain(q.answer);
      expect(new Set(q.options).size).toBe(q.options.length);
    }
    expect(kinds).toEqual(new Set(['calendar', 'none']));
  });

  it('wraps over the end of the cycle on the intermediate level (after December comes January)', () => {
    const random = seededRandom(41);
    const questions = TIME_BUILDERS.grade2Calendar({ difficultyId: 'intermediate', count: 400 }, random);
    const wrapped = questions.some((q) => q.payload!.promptKey === 'grade2Time.calendar.monthsNextAfterPrompt' && q.answer === 'jan');
    expect(wrapped).toBe(true);
  });
});

describe('determinism', () => {
  it('replays the same session for the same seed', () => {
    for (const [id, build] of Object.entries(TIME_BUILDERS)) {
      for (const level of LEVELS) {
        const a = build({ difficultyId: level, count: 10 }, seededRandom(77));
        const b = build({ difficultyId: level, count: 10 }, seededRandom(77));
        expect(plain(a.map((q) => [q.answer, q.options, q.payload])), id).toEqual(plain(b.map((q) => [q.answer, q.options, q.payload])));
        expect(a).toHaveLength(10);
      }
    }
  });
});
