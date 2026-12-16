import { builderFor, createG5Activity, entryOr, numericQuestion, randomInt, textQuestion, type G5Builder, type RandomSource } from './common';
import type { G5Difficulty } from './types';

/**
 * Book 15 pp. 54-58 ("time calculations"): the time between two clock times, the time after or before a given number
 * of minutes, and the 24-hour clock against the 12-hour clock. Times are minutes after midnight, shown as hh:mm.
 * Calendars and months (pp. 55-56) are not part of this engine.
 */

export function fmtTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function parseTime(text: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  return h < 24 && m < 60 ? h * 60 + m : null;
}

function minuteFor(difficulty: G5Difficulty, random: RandomSource): number {
  return difficulty === 'basic' ? randomInt(random, 0, 11) * 5 : randomInt(random, 0, 59);
}

// --- duration --------------------------------------------------------------------------------------------------------------------------

export interface DurationSpec {
  start: number;
  end: number;
  minutes: number;
}

export function generateDuration(difficulty: G5Difficulty, random: RandomSource): DurationSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const startHour = difficulty === 'hard' ? randomInt(random, 0, 20) : randomInt(random, 6, 17);
    const start = startHour * 60 + minuteFor(difficulty, random);
    const maxSpan = difficulty === 'basic' ? 90 : difficulty === 'intermediate' ? 240 : 780;
    const minSpan = difficulty === 'basic' ? 20 : 45;
    const minutes = randomInt(random, minSpan, maxSpan);
    const end = start + minutes;
    if (end >= 24 * 60 || (difficulty === 'basic' && minutes % 5 !== 0)) continue;
    // From intermediate on the interval crosses a full hour mark.
    if (difficulty !== 'basic' && Math.floor(start / 60) === Math.floor(end / 60)) continue;
    return { start, end, minutes };
  }
  return { start: 8 * 60 + 15, end: 9 * 60 + 58, minutes: 103 };
}

export function assertSoundDuration(spec: DurationSpec): void {
  if (spec.end - spec.start !== spec.minutes || spec.end >= 24 * 60 || spec.minutes < 1) throw new Error('duration: wrong span');
}

export const durationBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateDuration(difficulty, random);
  assertSoundDuration(spec);
  const hours = Math.floor(spec.minutes / 60);
  const rest = spec.minutes % 60;
  return numericQuestion({
    id: `g5td-${index}`,
    prompt: `${fmtTime(spec.start)} - ${fmtTime(spec.end)}`,
    answer: spec.minutes,
    wrong: [spec.minutes + 10, spec.minutes - 10, spec.minutes + 40, spec.minutes - 40, hours * 100 + rest, Math.abs(spec.end - spec.start - 60 * hours) + 60],
    range: { min: 1, max: 1200 },
    random,
    payload: {
      promptKey: 'grade5N.time.q.duration',
      math: `${fmtTime(spec.start)}  →  ${fmtTime(spec.end)}`,
      visual: { kind: 'digital', time: fmtTime(spec.start) },
      response: entryOr(difficulty, 'intermediate'),
      explainKey: 'grade5N.time.x.duration',
      explainParams: { hours, rest, total: spec.minutes },
    },
  });
});

// --- the time after / before ------------------------------------------------------------------------------------------------------------------

export interface AfterSpec {
  start: number;
  minutes: number;
  direction: 'after' | 'before';
  result: number;
}

export function generateAfter(difficulty: G5Difficulty, random: RandomSource): AfterSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const start = randomInt(random, 6, 20) * 60 + minuteFor(difficulty, random);
    const maxMinutes = difficulty === 'basic' ? 55 : difficulty === 'intermediate' ? 180 : 420;
    const step = difficulty === 'basic' ? 5 : 1;
    const minutes = randomInt(random, 1, Math.floor(maxMinutes / step)) * step;
    const direction = difficulty === 'basic' ? 'after' : random() < 0.35 ? 'before' : 'after';
    const result = direction === 'after' ? start + minutes : start - minutes;
    if (result < 0 || result >= 24 * 60) continue;
    // The addition must cross the hour mark, otherwise there is nothing to learn.
    if (Math.floor(result / 60) === Math.floor(start / 60)) continue;
    return { start, minutes, direction, result };
  }
  return { start: 8 * 60 + 40, minutes: 50, direction: 'after', result: 9 * 60 + 30 };
}

export function assertSoundAfter(spec: AfterSpec): void {
  const real = spec.direction === 'after' ? spec.start + spec.minutes : spec.start - spec.minutes;
  if (real !== spec.result || spec.result < 0 || spec.result >= 24 * 60) throw new Error('after: result outside the day');
}

export const afterBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateAfter(difficulty, random);
  assertSoundAfter(spec);
  const near = [10, -10, 60, -60, 5, -5, 1, -1, 30, -30, 40, -40]
    .map((delta) => spec.result + delta)
    .filter((value) => value >= 0 && value < 24 * 60 && value !== spec.result)
    .map(fmtTime);
  return textQuestion({
    id: `g5ta-${index}`,
    prompt: `${fmtTime(spec.start)} ${spec.direction === 'after' ? '+' : '−'} ${spec.minutes}`,
    answer: fmtTime(spec.result),
    wrong: near,
    random,
    payload: {
      promptKey: `grade5N.time.q.${spec.direction}`,
      promptParams: { minutes: spec.minutes },
      math: fmtTime(spec.start),
      visual: { kind: 'digital', time: fmtTime(spec.start) },
      explainKey: `grade5N.time.x.${spec.direction}`,
      explainParams: { start: fmtTime(spec.start), minutes: spec.minutes, result: fmtTime(spec.result) },
    },
  });
});

// --- 24-hour clock ----------------------------------------------------------------------------------------------------------------------------

export interface ClockSpec {
  form: 'to24' | 'to12';
  /** Hour 1-11 on the 12-hour clock, minutes 0-59, afternoon or not. */
  hour12: number;
  minute: number;
  pm: boolean;
  time24: string;
}

export function generateClock(difficulty: G5Difficulty, random: RandomSource): ClockSpec {
  const hour12 = randomInt(random, 1, 11);
  const minute = minuteFor(difficulty, random);
  const pm = difficulty === 'basic' ? random() < 0.7 : random() < 0.5;
  const hour24 = pm ? hour12 + 12 : hour12;
  const form = difficulty === 'basic' ? 'to24' : random() < 0.5 ? 'to24' : 'to12';
  return { form, hour12, minute, pm, time24: fmtTime(hour24 * 60 + minute) };
}

export function assertSoundClock(spec: ClockSpec): void {
  const time = parseTime(spec.time24);
  if (time === null) throw new Error('clock: bad time');
  const hour = Math.floor(time / 60);
  if ((hour >= 12) !== spec.pm || (hour % 12) !== spec.hour12 || time % 60 !== spec.minute) throw new Error('clock: the two clocks disagree');
}

export const clockBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateClock(difficulty, random);
  assertSoundClock(spec);
  const mm = String(spec.minute).padStart(2, '0');
  const period = spec.pm ? 'i18n:grade5N.time.pm' : 'i18n:grade5N.time.am';
  if (spec.form === 'to24') {
    const hour24 = Math.floor((parseTime(spec.time24) as number) / 60);
    const other = spec.pm ? hour24 - 12 : hour24 + 12;
    const wrong = [other, hour24 + 1, hour24 - 1, hour24 + 10, hour24 - 10, hour24 + 2]
      .filter((hour) => hour >= 0 && hour < 24 && hour !== hour24)
      .map((hour) => fmtTime(hour * 60 + spec.minute));
    return textQuestion({
      id: `g5tc-${index}`,
      prompt: `${spec.hour12}:${mm}`,
      answer: spec.time24,
      wrong,
      random,
      payload: {
        promptKey: 'grade5N.time.q.to24',
        promptParams: { time: `${spec.hour12}:${mm}`, period },
        math: `${spec.hour12}:${mm}`,
        explainKey: spec.pm ? 'grade5N.time.x.to24pm' : 'grade5N.time.x.to24am',
        explainParams: { time: spec.time24, hour12: spec.hour12 },
      },
    });
  }
  const hour24 = Math.floor((parseTime(spec.time24) as number) / 60);
  return numericQuestion({
    id: `g5tc-${index}`,
    prompt: spec.time24,
    answer: spec.hour12,
    wrong: [hour24, hour24 - 10, spec.hour12 + 1, spec.hour12 - 1, 12 - spec.hour12],
    range: { min: 1, max: 24 },
    random,
    payload: {
      promptKey: 'grade5N.time.q.to12',
      promptParams: { time: spec.time24, period },
      math: spec.time24,
      visual: { kind: 'digital', time: spec.time24 },
      response: entryOr(difficulty, 'intermediate'),
      explainKey: spec.pm ? 'grade5N.time.x.to12pm' : 'grade5N.time.x.to12am',
      explainParams: { time: spec.time24, hour12: spec.hour12 },
    },
  });
});

export const TIME_SKILLS = ['g5TimeDuration', 'g5TimeAfter', 'g5Clock24'] as const;
export const TIME_BUILDERS = { g5TimeDuration: durationBuilder, g5TimeAfter: afterBuilder, g5Clock24: clockBuilder };
export const timeActivities = TIME_SKILLS.map((id) => createG5Activity(id, `grade5N.time.skills.${id}`, TIME_BUILDERS[id]));
