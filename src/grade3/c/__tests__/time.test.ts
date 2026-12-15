import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import { handAngles, isSameClockTime } from '../../../grade1Late/clock';
import { addMinutes, clockDistractors, fromMinutes, generateConvertSpec, generateElapsedSpec, generateScheduleSpec, gradeTimeBoxes, minutesBetween, scheduleRows, TIME_BUILDERS, toMinutes } from '../time';
import { forEachQuestion, LEVELS } from './soundness';

describe('clock arithmetic', () => {
  it('wraps on a 12-hour face and shows 12, never 0', () => {
    expect(addMinutes({ hour: 11, minute: 45 }, 30)).toEqual({ hour: 12, minute: 15 });
    expect(addMinutes({ hour: 12, minute: 50 }, 20)).toEqual({ hour: 1, minute: 10 });
    expect(fromMinutes(0)).toEqual({ hour: 12, minute: 0 });
    expect(toMinutes({ hour: 12, minute: 0 })).toBe(0);
    expect(minutesBetween({ hour: 2, minute: 10 }, { hour: 2, minute: 55 })).toBe(45);
    expect(minutesBetween({ hour: 12, minute: 40 }, { hour: 1, minute: 5 })).toBe(25);
  });

  it('typed times: 12 and 0 are the same hour, a 24-hour hour is accepted, minutes must match', () => {
    const noon = { hour: 12, minute: 5 };
    expect(gradeTimeBoxes('12,5', noon)).toBe(true);
    expect(gradeTimeBoxes('0,05', noon)).toBe(true);
    expect(gradeTimeBoxes('12,6', noon)).toBe(false);
    expect(gradeTimeBoxes('1,5', noon)).toBe(false);
    expect(gradeTimeBoxes('15,20', { hour: 3, minute: 20 })).toBe(true);
    expect(gradeTimeBoxes('3', { hour: 3, minute: 0 })).toBe(false);
    expect(gradeTimeBoxes('3,x', { hour: 3, minute: 0 })).toBe(false);
  });

  it('three distinct wrong clock times, never the right one', () => {
    const random = seededRandom(2);
    for (let i = 0; i < 300; i += 1) {
      const time = { hour: 1 + (i % 12), minute: (i * 7) % 60 };
      const wrong = clockDistractors(time, 5, random);
      expect(wrong).toHaveLength(3);
      for (const w of wrong) expect(isSameClockTime(w, time)).toBe(false);
      expect(new Set(wrong.map((w) => `${w.hour}:${w.minute}`)).size).toBe(3);
    }
  });
});

describe('time activities', () => {
  it('read: the clock face angles come from the same time as the answer; minutes by 5 on basic and intermediate, to the minute on hard', () => {
    let offFive = 0;
    forEachQuestion(TIME_BUILDERS.g3ClockRead, 60, (question, level) => {
      const visual = question.payload!.visual;
      expect(visual.kind).toBe('clock');
      if (visual.kind !== 'clock') return;
      const [hour, minute] = level === 'basic' ? question.answer.split(':').map(Number) : question.answer.split(',').map(Number);
      expect(visual.hour).toBe(hour);
      expect(visual.minute).toBe(minute);
      expect(handAngles(visual).minute).toBe(minute * 6);
      expect(question.payload!.response).toBe(level === 'basic' ? 'choice' : 'steps');
      if (level !== 'hard') expect(minute % 5).toBe(0);
      else if (minute % 5 !== 0) offFive += 1;
    });
    expect(offFive).toBeGreaterThan(20);
  });

  it('match: a digital time and four analogue options, one right', () => {
    forEachQuestion(TIME_BUILDERS.g3ClockMatch, 40, (question, level) => {
      expect(question.payload!.optionStyle).toBe('clock');
      const minute = Number(question.answer.split(':')[1]);
      if (level === 'basic') expect(minute % 15).toBe(0);
      if (level === 'intermediate') expect(minute % 5).toBe(0);
    });
  });

  it('elapsed: the end is start plus the minutes; the answer agrees with both clocks', () => {
    const random = seededRandom(21);
    for (const level of LEVELS) {
      for (let i = 0; i < 200; i += 1) {
        const spec = generateElapsedSpec(level, random);
        expect(minutesBetween(spec.start, spec.end)).toBe(spec.minutes % 720);
        expect(spec.minutes).toBeGreaterThan(0);
        expect(spec.minutes).toBeLessThan(180);
        if (level === 'basic') {
          expect(spec.start.minute % 15).toBe(0);
          expect(spec.ask === 'end' || spec.ask === 'minutes').toBe(true);
        }
        if (level !== 'hard') expect(spec.minutes % 5).toBe(0);
      }
    }
    forEachQuestion(TIME_BUILDERS.g3Elapsed, 60, (question) => {
      const visual = question.payload!.visual;
      expect(visual.kind).toBe('clockPair');
    });
  });

  it('convert: answers agree with 60 minutes = 1 hour and 24 hours = 1 day; plural-only prompts', () => {
    const random = seededRandom(22);
    for (const level of LEVELS) {
      for (let i = 0; i < 300; i += 1) {
        const spec = generateConvertSpec(level, random);
        if (spec.kind === 'hToMin') expect(spec.answers[0]).toBe(spec.hours * 60);
        if (spec.kind === 'minToH') expect(spec.answers[0] * 60).toBe(spec.minutes);
        if (spec.kind === 'minToHM') expect(spec.answers[0] * 60 + spec.answers[1]).toBe(spec.minutes);
        if (spec.kind === 'hmToMin') expect(spec.answers[0]).toBe(spec.hours * 60 + spec.minutes);
        if (spec.kind === 'daysToH') expect(spec.answers[0]).toBe(spec.hours * 24);
        if (spec.kind === 'hToDays') expect(spec.answers[0] * 24).toBe(spec.hours);
        if (spec.kind !== 'minToHM' && spec.kind !== 'minToH') expect(spec.hours).toBeGreaterThanOrEqual(2);
      }
    }
    forEachQuestion(TIME_BUILDERS.g3Convert, 60, () => undefined);
  });

  it('schedule: durations chain from the start; only the last end is asked and the table never shows it', () => {
    const random = seededRandom(23);
    for (const level of LEVELS) {
      for (let i = 0; i < 100; i += 1) {
        const spec = generateScheduleSpec(level, random);
        expect(spec.durations).toHaveLength(level === 'basic' ? 1 : level === 'intermediate' ? 2 : 3);
        expect(new Set(spec.keys).size).toBe(spec.keys.length);
        expect(spec.end).toEqual(addMinutes(spec.start, spec.durations.reduce((x, y) => x + y, 0)));
        const rows = scheduleRows(spec);
        expect(rows.map((row) => row.minutes)).toEqual(spec.durations);
        expect(rows.filter((row) => row.asked)).toHaveLength(1);
        expect(rows[rows.length - 1].asked).toBe(true);
        expect(rows[0].start).toEqual(spec.start);
      }
    }
    forEachQuestion(TIME_BUILDERS.g3Schedule, 40, (question, level) => {
      expect(question.payload!.response).toBe(level === 'basic' ? 'choice' : 'steps');
    });
  });
});
