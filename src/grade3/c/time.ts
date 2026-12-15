import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import { randomInt, type RandomSource } from '../../utils/random';
import { shuffle } from '../../utils/shuffle';
import { formatClockTime, isSameClockTime, parseClockTime, swappedHands, type ClockTime } from '../../grade1Late/clock';
import { builderFor, createG3Activity, entryOptions, makeQuestion, parseBoxes, parseWholeNumber, pick, pickDistractors, sameBoxes, shuffledOptions } from './common';
import type { G3Difficulty, G3Payload, ScheduleRow, StepRow } from './types';

/**
 * C16 - time measurement: analogue and digital clocks to five minutes (and to
 * the minute on the hard level), elapsed time, converting hours and minutes,
 * and simple schedules. The clock geometry is the Grade 1 helper
 * (`../../grade1Late/clock`), imported and not changed.
 *
 * SCOPE NEEDS VERIFICATION: ranges and templates are product choices,
 * documented in docs/grade-3-progress-c.md. Times are on a 12-hour clock (no
 * a.m./p.m.); the answer's hour box accepts 12 or 0 for twelve o'clock.
 */

export type TimeSkillId = 'g3ClockRead' | 'g3ClockMatch' | 'g3Elapsed' | 'g3Convert' | 'g3Schedule';
export const TIME_SKILL_IDS: TimeSkillId[] = ['g3ClockRead', 'g3ClockMatch', 'g3Elapsed', 'g3Convert', 'g3Schedule'];

const PREFIX = 'grade3Time';

// --- clock arithmetic ------------------------------------------------------

export const toMinutes = (time: ClockTime): number => (time.hour % 12) * 60 + time.minute;

export function fromMinutes(total: number): ClockTime {
  const wrapped = ((total % 720) + 720) % 720;
  return { hour: Math.floor(wrapped / 60) || 12, minute: wrapped % 60 };
}

export const addMinutes = (time: ClockTime, minutes: number): ClockTime => fromMinutes(toMinutes(time) + minutes);

/** Minutes from `from` forward to `to` on the 12-hour face (0 up to 719). */
export function minutesBetween(from: ClockTime, to: ClockTime): number {
  return (((toMinutes(to) - toMinutes(from)) % 720) + 720) % 720;
}

const FIVES = Array.from({ length: 12 }, (_, i) => i * 5);

export function randomTime(random: RandomSource, minutes: readonly number[], hours: { min: number; max: number } = { min: 1, max: 12 }): ClockTime {
  return { hour: randomInt(random, hours.min, hours.max), minute: pick(random, minutes) };
}

/** Three wrong, distinct times a child could plausibly choose. */
export function clockDistractors(time: ClockTime, step: number, random: RandomSource): ClockTime[] {
  const swapped = swappedHands(time);
  const candidates: Array<ClockTime | null> = [
    { hour: (time.hour % 12) + 1, minute: time.minute },
    { hour: ((time.hour + 10) % 12) + 1, minute: time.minute },
    // The minute hand's number read as minutes (the hand on 4 is 20 minutes, not 4).
    time.minute % 5 === 0 && time.minute > 0 ? { hour: time.hour, minute: time.minute / 5 } : null,
    swapped,
    { hour: time.hour, minute: (time.minute + step) % 60 },
    { hour: time.hour, minute: (time.minute + 60 - step) % 60 },
  ];
  const chosen: ClockTime[] = [];
  const add = (candidate: ClockTime | null) => {
    if (!candidate || chosen.length >= 3) return;
    if (isSameClockTime(candidate, time) || chosen.some((existing) => isSameClockTime(existing, candidate))) return;
    chosen.push(candidate);
  };
  candidates.forEach(add);
  for (const hour of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], random)) add({ hour, minute: time.minute });
  return chosen;
}

/** The two boxes of a typed time: hour, minute. */
function timeRows(): StepRow[] {
  return [{ cells: [{ k: 'input', label: `${PREFIX}.field.hour` }, { k: 'text', v: ':' }, { k: 'input', label: `${PREFIX}.field.minute` }] }];
}

/** Grades `hour,minute` boxes: twelve o'clock may be written 12 or 0, and a 24-hour hour (13) is the same hour. */
export function gradeTimeBoxes(value: string, time: ClockTime): boolean {
  const boxes = parseBoxes(value);
  return boxes !== null && boxes.length === 2 && boxes[0] % 12 === time.hour % 12 && boxes[1] === time.minute;
}

const timeAnswer = (time: ClockTime): string => `${time.hour},${time.minute}`;

// --- reading a clock -------------------------------------------------------

function minuteChoices(difficulty: G3Difficulty, random: RandomSource): number[] {
  return difficulty === 'hard' ? Array.from({ length: 60 }, (_, i) => i).filter((m) => m % 5 !== 0 || random() < 0.25) : FIVES;
}

function clockReadQuestion(difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> {
  const time = randomTime(random, minuteChoices(difficulty, random));
  const visual = { kind: 'clock', hour: time.hour, minute: time.minute } as const;
  const explainKey = difficulty === 'hard' ? `${PREFIX}.explain.clockMinute` : `${PREFIX}.explain.clockFive`;
  if (difficulty === 'basic') {
    const answer = formatClockTime(time);
    const wrong = clockDistractors(time, 5, random).map(formatClockTime);
    return makeQuestion({
      id: `g3clock-${index}`,
      prompt: answer,
      answer,
      options: shuffledOptions(answer, wrong, random),
      payload: { promptKey: `${PREFIX}.clock.readPrompt`, visual, response: 'choice', optionStyle: 'text', explainKey },
      grade: (value) => {
        const parsed = parseClockTime(value);
        return parsed !== null && isSameClockTime(parsed, time);
      },
    });
  }
  return makeQuestion({
    id: `g3clock-${index}`,
    prompt: formatClockTime(time),
    answer: timeAnswer(time),
    options: entryOptions(timeAnswer(time)),
    payload: { promptKey: `${PREFIX}.clock.typePrompt`, visual, response: 'steps', optionStyle: 'text', rows: timeRows(), answers: [time.hour, time.minute], explainKey },
    grade: (value) => gradeTimeBoxes(value, time),
  });
}

function clockMatchQuestion(difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> {
  const time = randomTime(random, difficulty === 'basic' ? [0, 15, 30, 45] : minuteChoices(difficulty, random));
  const answer = formatClockTime(time);
  const wrong = clockDistractors(time, difficulty === 'hard' ? 3 : 5, random).map(formatClockTime);
  return makeQuestion({
    id: `g3match-${index}`,
    prompt: answer,
    answer,
    options: shuffledOptions(answer, wrong, random),
    payload: {
      promptKey: `${PREFIX}.clock.matchPrompt`,
      math: answer,
      visual: { kind: 'none' },
      response: 'choice',
      optionStyle: 'clock',
      explainKey: `${PREFIX}.explain.match`,
    },
    grade: (value) => {
      const parsed = parseClockTime(value);
      return parsed !== null && isSameClockTime(parsed, time);
    },
  });
}

// --- elapsed time ----------------------------------------------------------

export type ElapsedAsk = 'end' | 'minutes' | 'hm';

export interface ElapsedSpec {
  ask: ElapsedAsk;
  start: ClockTime;
  minutes: number;
  end: ClockTime;
}

export function generateElapsedSpec(difficulty: G3Difficulty, random: RandomSource): ElapsedSpec {
  let ask: ElapsedAsk;
  let start: ClockTime;
  let minutes: number;
  if (difficulty === 'basic') {
    ask = random() < 0.5 ? 'end' : 'minutes';
    start = randomTime(random, [0, 15, 30, 45]);
    minutes = pick(random, [15, 30, 45, 60]);
  } else if (difficulty === 'intermediate') {
    ask = pick(random, ['end', 'minutes', 'hm'] as const);
    start = randomTime(random, FIVES);
    minutes = ask === 'hm' ? randomInt(random, 13, 35) * 5 : randomInt(random, 2, 11) * 5;
  } else {
    ask = pick(random, ['end', 'minutes', 'hm'] as const);
    start = randomTime(random, Array.from({ length: 60 }, (_, i) => i));
    minutes = ask === 'hm' ? randomInt(random, 61, 179) : randomInt(random, 7, 59);
  }
  return { ask, start, minutes, end: addMinutes(start, minutes) };
}

function elapsedQuestion(difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> {
  const spec = generateElapsedSpec(difficulty, random);
  const choose = difficulty === 'basic';
  const base = { optionStyle: 'text' as const, explainKey: `${PREFIX}.explain.elapsed.${spec.ask}` };
  const prompt = `${spec.ask} ${formatClockTime(spec.start)} ${spec.minutes}`;
  if (spec.ask === 'end') {
    const visual = { kind: 'clockPair', start: spec.start, end: null } as const;
    const promptKey = `${PREFIX}.elapsed.endPrompt`;
    if (choose) {
      const wrong = [spec.start, addMinutes(spec.end, 15), addMinutes(spec.end, -15), addMinutes(spec.end, 30)].filter((time, i, all) => !isSameClockTime(time, spec.end) && all.findIndex((x) => isSameClockTime(x, time)) === i).slice(0, 3);
      const answer = formatClockTime(spec.end);
      return makeQuestion({
        id: `g3elapsed-${index}`,
        prompt,
        answer,
        options: shuffledOptions(answer, wrong.map(formatClockTime), random),
        payload: { ...base, promptKey, promptParams: { minutes: spec.minutes }, visual, response: 'choice' },
        grade: (value) => {
          const parsed = parseClockTime(value);
          return parsed !== null && isSameClockTime(parsed, spec.end);
        },
      });
    }
    return makeQuestion({
      id: `g3elapsed-${index}`,
      prompt,
      answer: timeAnswer(spec.end),
      options: entryOptions(timeAnswer(spec.end)),
      payload: { ...base, promptKey, promptParams: { minutes: spec.minutes }, visual, response: 'steps', rows: timeRows(), answers: [spec.end.hour, spec.end.minute] },
      grade: (value) => gradeTimeBoxes(value, spec.end),
    });
  }
  const visual = { kind: 'clockPair', start: spec.start, end: spec.end } as const;
  if (spec.ask === 'minutes') {
    const answer = String(spec.minutes);
    if (choose) {
      const wrong = pickDistractors(spec.minutes, [spec.minutes + 15, spec.minutes - 15, spec.minutes + 30, 60 - spec.minutes], { min: 5, max: 90 });
      return makeQuestion({
        id: `g3elapsed-${index}`,
        prompt,
        answer,
        options: shuffledOptions(answer, wrong.map(String), random),
        payload: { ...base, promptKey: `${PREFIX}.elapsed.minutesPrompt`, visual, response: 'choice' },
        grade: (value) => parseWholeNumber(value) === spec.minutes,
      });
    }
    return makeQuestion({
      id: `g3elapsed-${index}`,
      prompt,
      answer,
      options: entryOptions(answer),
      payload: { ...base, promptKey: `${PREFIX}.elapsed.minutesPrompt`, visual, response: 'entry', entryUnit: `${PREFIX}.unit.minutes` },
      grade: (value) => parseWholeNumber(value) === spec.minutes,
    });
  }
  const answers = [Math.floor(spec.minutes / 60), spec.minutes % 60];
  return makeQuestion({
    id: `g3elapsed-${index}`,
    prompt,
    answer: answers.join(','),
    options: entryOptions(answers.join(',')),
    payload: { ...base, promptKey: `${PREFIX}.elapsed.hmPrompt`, visual, response: 'steps', rows: hoursMinutesRows(), answers },
    grade: (value) => sameBoxes(value, answers),
  });
}

/** `[ ] hours [ ] minutes`. */
function hoursMinutesRows(): StepRow[] {
  return [
    {
      cells: [
        { k: 'input', label: `${PREFIX}.field.hours`, unit: `${PREFIX}.unit.hours` },
        { k: 'input', label: `${PREFIX}.field.minutes`, unit: `${PREFIX}.unit.minutes` },
      ],
    },
  ];
}

// --- converting ------------------------------------------------------------

export type ConvertKind = 'hToMin' | 'minToH' | 'minToHM' | 'hmToMin' | 'daysToH' | 'hToDays';

export interface ConvertSpec {
  kind: ConvertKind;
  /** Numbers of the prompt (see `convertPrompt`). */
  hours: number;
  minutes: number;
  answers: number[];
}

const KINDS: Record<G3Difficulty, ConvertKind[]> = {
  basic: ['hToMin', 'minToH'],
  intermediate: ['minToHM', 'hmToMin', 'hToMin'],
  hard: ['minToHM', 'hmToMin', 'daysToH', 'hToDays'],
};

export function generateConvertSpec(difficulty: G3Difficulty, random: RandomSource): ConvertSpec {
  const kind = pick(random, KINDS[difficulty]);
  switch (kind) {
    case 'hToMin': {
      const hours = randomInt(random, 2, difficulty === 'basic' ? 5 : 9);
      return { kind, hours, minutes: 0, answers: [hours * 60] };
    }
    case 'minToH': {
      const hours = randomInt(random, 2, 5);
      return { kind, hours: 0, minutes: hours * 60, answers: [hours] };
    }
    case 'minToHM': {
      const total = difficulty === 'hard' ? randomInt(random, 61, 299) : randomInt(random, 14, 47) * 5;
      return { kind, hours: 0, minutes: total, answers: [Math.floor(total / 60), total % 60] };
    }
    case 'hmToMin': {
      const hours = randomInt(random, 2, difficulty === 'hard' ? 5 : 3);
      const minutes = difficulty === 'hard' ? randomInt(random, 1, 59) : randomInt(random, 1, 11) * 5;
      return { kind, hours, minutes, answers: [hours * 60 + minutes] };
    }
    case 'daysToH': {
      const days = randomInt(random, 2, 4);
      return { kind, hours: days, minutes: 0, answers: [days * 24] };
    }
    case 'hToDays': {
      const days = randomInt(random, 2, 4);
      return { kind, hours: days * 24, minutes: 0, answers: [days] };
    }
  }
}

function convertQuestion(difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> {
  const spec = generateConvertSpec(difficulty, random);
  const two = spec.answers.length === 2;
  const unit = spec.kind === 'hToMin' || spec.kind === 'hmToMin' ? 'minutes' : spec.kind === 'daysToH' ? 'hours' : spec.kind === 'hToDays' ? 'days' : 'hours';
  const answerText = spec.answers.join(',');
  const common = {
    id: `g3convert-${index}`,
    prompt: `${spec.kind} ${spec.hours} ${spec.minutes}`,
    answer: answerText,
    options: entryOptions(answerText),
    grade: (value: string) => (two ? sameBoxes(value, spec.answers) : parseWholeNumber(value) === spec.answers[0]),
  };
  return makeQuestion({
    ...common,
    payload: {
      promptKey: `${PREFIX}.convert.${spec.kind}`,
      promptParams: { hours: spec.hours, minutes: spec.minutes },
      visual: { kind: 'none' },
      response: two ? 'steps' : 'entry',
      optionStyle: 'text',
      ...(two ? { rows: hoursMinutesRows(), answers: spec.answers } : { entryUnit: `${PREFIX}.unit.${unit}` }),
      explainKey: `${PREFIX}.explain.convert.${spec.kind}`,
    },
  });
}

// --- schedules -------------------------------------------------------------

export const SCHEDULE_ITEMS = ['math', 'reading', 'break', 'art', 'sport', 'lunch', 'music'] as const;

export interface ScheduleSpec {
  start: ClockTime;
  /** Durations in minutes, in order; the answer is the end of the last one. */
  durations: number[];
  keys: string[];
  end: ClockTime;
}

export function generateScheduleSpec(difficulty: G3Difficulty, random: RandomSource): ScheduleSpec {
  const count = difficulty === 'basic' ? 1 : difficulty === 'intermediate' ? 2 : 3;
  const start = randomTime(random, difficulty === 'basic' ? [0, 30] : FIVES, { min: 8, max: 11 });
  const durations = Array.from({ length: count }, () => (difficulty === 'basic' ? pick(random, [30, 45, 60]) : randomInt(random, 3, 12) * 5));
  const keys = shuffle([...SCHEDULE_ITEMS], random).slice(0, count);
  return { start, durations, keys, end: addMinutes(start, durations.reduce((sum, d) => sum + d, 0)) };
}

/** Rows as drawn: the start of a single row; for a chain only the first start and every duration (the child adds them up). */
export function scheduleRows(spec: ScheduleSpec): ScheduleRow[] {
  const chain = spec.durations.length > 1;
  let cursor = spec.start;
  return spec.durations.map((minutes, i) => {
    const start = cursor;
    cursor = addMinutes(cursor, minutes);
    const last = i === spec.durations.length - 1;
    return {
      key: spec.keys[i],
      start: !chain || i === 0 ? start : null,
      minutes,
      asked: last,
    };
  });
}

function scheduleQuestion(difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> {
  const spec = generateScheduleSpec(difficulty, random);
  const rows = scheduleRows(spec);
  const base = {
    promptKey: `${PREFIX}.schedule.prompt`,
    promptParams: { item: `i18n:${PREFIX}.schedule.items.${spec.keys[spec.keys.length - 1]}` },
    visual: { kind: 'schedule', rows } as const,
    optionStyle: 'text' as const,
    explainKey: `${PREFIX}.explain.schedule`,
  };
  const prompt = `${formatClockTime(spec.start)} ${spec.durations.join('+')}`;
  if (difficulty === 'basic') {
    const answer = formatClockTime(spec.end);
    const wrong = [spec.start, addMinutes(spec.end, 15), addMinutes(spec.end, -15), addMinutes(spec.end, 30)].filter((time, i, all) => !isSameClockTime(time, spec.end) && all.findIndex((x) => isSameClockTime(x, time)) === i).slice(0, 3);
    return makeQuestion({
      id: `g3sched-${index}`,
      prompt,
      answer,
      options: shuffledOptions(answer, wrong.map(formatClockTime), random),
      payload: { ...base, response: 'choice' },
      grade: (value) => {
        const parsed = parseClockTime(value);
        return parsed !== null && isSameClockTime(parsed, spec.end);
      },
    });
  }
  return makeQuestion({
    id: `g3sched-${index}`,
    prompt,
    answer: timeAnswer(spec.end),
    options: entryOptions(timeAnswer(spec.end)),
    payload: { ...base, response: 'steps', rows: timeRows(), answers: [spec.end.hour, spec.end.minute] },
    grade: (value) => gradeTimeBoxes(value, spec.end),
  });
}

export const TIME_BUILDERS = {
  g3ClockRead: builderFor(clockReadQuestion),
  g3ClockMatch: builderFor(clockMatchQuestion),
  g3Elapsed: builderFor(elapsedQuestion),
  g3Convert: builderFor(convertQuestion),
  g3Schedule: builderFor(scheduleQuestion),
} as const;

export const timeActivities: TrainingActivityDefinition<G3Payload>[] = TIME_SKILL_IDS.map((id) => createG3Activity(id, `${PREFIX}.skills.${id}`, TIME_BUILDERS[id]));
