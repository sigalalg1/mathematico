import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import { randomInt, type RandomSource } from '../../utils/random';
import { shuffle } from '../../utils/shuffle';
import { formatClockTime, isSameClockTime, parseClockTime, swappedHands, type ClockTime } from '../../grade1Late/clock';
import { builderFor, createG2Activity, difficultyOf, makeQuestion, parseWholeNumber, pick, pickDistractors, shuffledOptions } from './common';
import type { G2Difficulty, G2Payload, G2Visual, StripSet } from './types';

/**
 * B14 - time: read an analogue clock to the hour, half hour, quarter hour
 * and five minutes, match digital and analogue, simple elapsed time, days of
 * the week and months of the year as ordered sequences, calendar basics.
 *
 * SCOPE NEEDS VERIFICATION: the owner has no source material for Grade 2
 * time, so every range and template below is a product choice, documented as
 * such in docs/grade-2-progress-measures.md. The clock geometry is the Grade 1
 * helper (`../../grade1Late/clock`), imported and not changed.
 */

export type TimeSkillId = 'grade2ClockRead' | 'grade2ClockMatch' | 'grade2Elapsed' | 'grade2Calendar';
export const TIME_SKILL_IDS: TimeSkillId[] = ['grade2ClockRead', 'grade2ClockMatch', 'grade2Elapsed', 'grade2Calendar'];

const PREFIX = 'grade2Time';

// --- clock -----------------------------------------------------------------

/** Minutes a level may show: basic hour and half hour, intermediate adds quarters, hard every five minutes. */
export function minutesFor(difficulty: G2Difficulty): number[] {
  if (difficulty === 'basic') return [0, 30];
  if (difficulty === 'intermediate') return [0, 15, 30, 45];
  return Array.from({ length: 12 }, (_, i) => i * 5);
}

export function generateClockTime(difficulty: G2Difficulty, random: RandomSource): ClockTime {
  return { hour: randomInt(random, 1, 12), minute: pick(random, minutesFor(difficulty)) };
}

/** Adds minutes on a 12-hour clock (12 is shown as 12, never 0). */
export function addMinutes(time: ClockTime, minutes: number): ClockTime {
  const total = (time.hour % 12) * 60 + time.minute + minutes;
  const wrapped = ((total % 720) + 720) % 720;
  return { hour: Math.floor(wrapped / 60) || 12, minute: wrapped % 60 };
}

/** Wrong times a child could plausibly pick; exactly three, all distinct and different from `time`. */
export function clockDistractors(time: ClockTime, difficulty: G2Difficulty, random: RandomSource): ClockTime[] {
  const nextHour = (time.hour % 12) + 1;
  const previousHour = ((time.hour + 10) % 12) + 1;
  const candidates: Array<ClockTime | null> = [
    // The hour hand is read as the number it is closest to, not the one it has passed.
    { hour: nextHour, minute: time.minute },
    { hour: previousHour, minute: time.minute },
    // The minute hand's number read as minutes (the hand on 3 is 15 minutes, not 3).
    time.minute > 0 && time.minute / 5 !== time.minute ? { hour: time.hour, minute: time.minute / 5 } : null,
    ...minutesFor(difficulty)
      .filter((minute) => minute !== time.minute)
      .map((minute) => ({ hour: time.hour, minute })),
    swappedHands(time),
  ];
  const chosen: ClockTime[] = [];
  const add = (candidate: ClockTime | null) => {
    if (!candidate || chosen.length >= 3) return;
    if (isSameClockTime(candidate, time) || chosen.some((existing) => isSameClockTime(existing, candidate))) return;
    chosen.push(candidate);
  };
  candidates.forEach(add);
  for (const hour of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], random)) add({ hour, minute: time.minute });
  if (chosen.length < 3) throw new Error(`clock: cannot build distractors for ${formatClockTime(time)}`);
  return chosen;
}

function explainKeyFor(time: ClockTime): string {
  return time.minute === 0 ? `${PREFIX}.clock.explainHour` : time.minute === 30 ? `${PREFIX}.clock.explainHalf` : time.minute % 15 === 0 ? `${PREFIX}.clock.explainQuarter` : `${PREFIX}.clock.explainFive`;
}

function gradeTime(time: ClockTime) {
  return (value: string) => {
    const parsed = parseClockTime(value);
    return parsed !== null && isSameClockTime(parsed, time);
  };
}

function clockReadQuestion(difficulty: G2Difficulty, random: RandomSource, index: number): TrainingQuestion<G2Payload> {
  const time = generateClockTime(difficulty, random);
  const answer = formatClockTime(time);
  const wrong = clockDistractors(time, difficulty, random).map(formatClockTime);
  return makeQuestion({
    id: `g2clockread-${index}`,
    prompt: answer,
    answer,
    options: shuffledOptions(answer, wrong, random),
    payload: {
      promptKey: `${PREFIX}.clock.readPrompt`,
      visual: { kind: 'clock', hour: time.hour, minute: time.minute },
      response: 'choice',
      optionStyle: 'text',
      explainKey: explainKeyFor(time),
    },
    grade: gradeTime(time),
  });
}

function clockMatchQuestion(difficulty: G2Difficulty, random: RandomSource, index: number): TrainingQuestion<G2Payload> {
  const time = generateClockTime(difficulty, random);
  const answer = formatClockTime(time);
  const wrong = clockDistractors(time, difficulty, random).map(formatClockTime);
  return makeQuestion({
    id: `g2clockmatch-${index}`,
    prompt: answer,
    answer,
    options: shuffledOptions(answer, wrong, random),
    payload: {
      promptKey: `${PREFIX}.clock.matchPrompt`,
      math: answer,
      visual: { kind: 'none' },
      response: 'choice',
      optionStyle: 'clock',
      explainKey: explainKeyFor(time),
    },
    grade: gradeTime(time),
  });
}

// --- elapsed time ----------------------------------------------------------

export type ElapsedAsk = 'end' | 'hours' | 'minutes';

export interface ElapsedSpec {
  ask: ElapsedAsk;
  start: ClockTime;
  /** Whole hours (basic, intermediate) or minutes (hard, within one hour). */
  amount: number;
  unit: 'hours' | 'minutes';
  end: ClockTime;
}

export function generateElapsedSpec(difficulty: G2Difficulty, random: RandomSource): ElapsedSpec {
  if (difficulty === 'hard') {
    const minute = randomInt(random, 0, 9) * 5;
    // Stays inside the same hour: the end is at most the next full hour.
    const amount = randomInt(random, 1, Math.min(6, (60 - minute) / 5)) * 5;
    const start = { hour: randomInt(random, 1, 12), minute };
    return { ask: random() < 0.5 ? 'end' : 'minutes', start, amount, unit: 'minutes', end: addMinutes(start, amount) };
  }
  const start = { hour: randomInt(random, 1, 12), minute: difficulty === 'basic' ? 0 : pick(random, [0, 30]) };
  // At least 2 hours, so the sentence never needs the singular "1 hours".
  const amount = randomInt(random, 2, difficulty === 'basic' ? 4 : 5);
  const ask: ElapsedAsk = difficulty === 'basic' ? 'end' : random() < 0.5 ? 'end' : 'hours';
  return { ask, start, amount, unit: 'hours', end: addMinutes(start, amount * 60) };
}

/** The one place the elapsed answer is worked out: the end time, or the amount of time that passed. */
export function elapsedAnswer(spec: ElapsedSpec): string {
  return spec.ask === 'end' ? formatClockTime(spec.end) : String(spec.amount);
}

/** Minutes between two clock readings, going forward (at most 12 hours). */
export function minutesBetween(from: ClockTime, to: ClockTime): number {
  const a = (from.hour % 12) * 60 + from.minute;
  const b = (to.hour % 12) * 60 + to.minute;
  return (((b - a) % 720) + 720) % 720;
}

function elapsedQuestion(difficulty: G2Difficulty, random: RandomSource, index: number): TrainingQuestion<G2Payload> {
  const spec = generateElapsedSpec(difficulty, random);
  const answer = elapsedAnswer(spec);
  let options: string[];
  if (spec.ask === 'end') {
    const wrong: ClockTime[] = [];
    const add = (time: ClockTime) => {
      if (isSameClockTime(time, spec.end) || wrong.some((w) => isSameClockTime(w, time)) || wrong.length >= 3) return;
      wrong.push(time);
    };
    const step = spec.unit === 'hours' ? 60 : 5;
    add(spec.start);
    add(addMinutes(spec.end, step));
    add(addMinutes(spec.end, -step));
    add(addMinutes(spec.end, 2 * step));
    add(addMinutes(spec.end, -2 * step));
    options = shuffledOptions(answer, wrong.map(formatClockTime), random);
  } else {
    const step = spec.unit === 'hours' ? 1 : 5;
    const candidates = [spec.amount + step, spec.amount - step, spec.amount + 2 * step, spec.amount - 2 * step, spec.amount + 3 * step];
    const wrong = pickDistractors(spec.amount, candidates, spec.unit === 'hours' ? { min: 1, max: 12 } : { min: 5, max: 60 }, 3);
    options = shuffledOptions(answer, wrong.map(String), random);
  }
  const visual: G2Visual = { kind: 'clockPair', start: spec.start, end: spec.ask === 'end' ? null : spec.end };
  return makeQuestion({
    id: `g2elapsed-${index}`,
    prompt: `${spec.ask} ${formatClockTime(spec.start)} ${spec.amount}${spec.unit}`,
    answer,
    options,
    payload: {
      promptKey: `${PREFIX}.elapsed.${spec.ask === 'end' ? (spec.unit === 'hours' ? 'endHours' : 'endMinutes') : spec.ask}Prompt`,
      promptParams: { n: spec.amount },
      visual,
      response: 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.elapsed.explain.${spec.ask === 'end' ? 'end' : spec.unit}`,
    },
    grade: (value) => (spec.ask === 'end' ? gradeTime(spec.end)(value) : parseWholeNumber(value) === spec.amount),
  });
}

// --- days, months, calendar ------------------------------------------------

/** Sunday first, as in an Israeli school week. Product choice, see the progress document. */
export const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
export const MONTH_KEYS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'] as const;

export const setKeys = (set: StripSet): readonly string[] => (set === 'days' ? DAY_KEYS : MONTH_KEYS);

/** The element `steps` after position `index` in a cycle of `size` (negative steps go back). */
export function cycleStep(index: number, steps: number, size: number): number {
  return (((index + steps) % size) + size) % size;
}

/** Weekday (0 = Sunday) of a date on a month page whose 1st is on `firstDay`. */
export function weekdayOfDate(firstDay: number, date: number): number {
  return cycleStep(firstDay, date - 1, 7);
}

function keyOptions(set: StripSet, answerIndex: number, random: RandomSource, howMany = 4): string[] {
  const keys = setKeys(set);
  const others = shuffle(
    keys.filter((_, i) => i !== answerIndex),
    random,
  ).slice(0, howMany - 1);
  return shuffle([keys[answerIndex], ...others], random);
}

function stripQuestion(set: StripSet, random: RandomSource, index: number, allowWrap: boolean): TrainingQuestion<G2Payload> {
  const size = setKeys(set).length;
  const start = allowWrap ? randomInt(random, 0, size - 1) : randomInt(random, 0, size - 3);
  const items = [0, 1, 2].map((offset) => cycleStep(start, offset, size));
  const blank = randomInt(random, 0, 2);
  const answer = setKeys(set)[items[blank]];
  return makeQuestion({
    id: `g2cal-${set}-${index}`,
    prompt: `${set} ${items.join(',')} ${blank}`,
    answer,
    options: keyOptions(set, items[blank], random),
    payload: {
      promptKey: `${PREFIX}.calendar.${set}MissingPrompt`,
      visual: { kind: 'strip', set, items, blank },
      response: 'choice',
      optionStyle: 'key',
      optionKeyPrefix: `${PREFIX}.${set}`,
      explainKey: `${PREFIX}.calendar.explain.${set}Order`,
    },
  });
}

function countQuestion(set: StripSet, random: RandomSource, index: number): TrainingQuestion<G2Payload> {
  const total = setKeys(set).length;
  const wrong = pickDistractors(total, set === 'days' ? [5, 6, 8, 10] : [10, 11, 13, 24], { min: 1, max: 31 });
  return makeQuestion({
    id: `g2cal-count-${index}`,
    prompt: `count ${set}`,
    answer: String(total),
    options: shuffledOptions(String(total), wrong.map(String), random),
    payload: {
      promptKey: `${PREFIX}.calendar.${set}CountPrompt`,
      visual: { kind: 'strip', set, items: Array.from({ length: total }, (_, i) => i), blank: -1 },
      response: 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.calendar.explain.${set}Count`,
    },
  });
}

function stepQuestion(set: StripSet, random: RandomSource, index: number, hard: boolean): TrainingQuestion<G2Payload> {
  const size = setKeys(set).length;
  const from = randomInt(random, 0, size - 1);
  const steps = hard ? randomInt(random, 2, 4) : 1;
  const direction: 'after' | 'before' = random() < 0.5 ? 'after' : 'before';
  const target = cycleStep(from, direction === 'after' ? steps : -steps, size);
  return makeQuestion({
    id: `g2cal-step-${set}-${index}`,
    prompt: `${set} ${direction} ${from} ${steps}`,
    answer: setKeys(set)[target],
    options: keyOptions(set, target, random),
    payload: {
      promptKey: `${PREFIX}.calendar.${set}${steps === 1 ? 'Next' : 'Step'}${direction === 'after' ? 'After' : 'Before'}Prompt`,
      promptParams: { from: `i18n:${PREFIX}.${set}.${setKeys(set)[from]}`, n: steps },
      visual: { kind: 'none' },
      response: 'choice',
      optionStyle: 'key',
      optionKeyPrefix: `${PREFIX}.${set}`,
      explainKey: `${PREFIX}.calendar.explain.${set}Order`,
    },
  });
}

function calendarGridQuestion(random: RandomSource, index: number): TrainingQuestion<G2Payload> {
  const firstDay = randomInt(random, 0, 6);
  const days = 30;
  const mark = randomInt(random, 2, days);
  const target = weekdayOfDate(firstDay, mark);
  return makeQuestion({
    id: `g2cal-grid-${index}`,
    prompt: `grid ${firstDay} ${mark}`,
    answer: DAY_KEYS[target],
    options: keyOptions('days', target, random),
    payload: {
      promptKey: `${PREFIX}.calendar.gridPrompt`,
      promptParams: { date: mark },
      visual: { kind: 'calendar', firstDay, days, mark },
      response: 'choice',
      optionStyle: 'key',
      optionKeyPrefix: `${PREFIX}.days`,
      explainKey: `${PREFIX}.calendar.explain.grid`,
    },
  });
}

function calendarQuestion(difficulty: G2Difficulty, random: RandomSource, index: number): TrainingQuestion<G2Payload> {
  if (difficulty === 'basic') {
    return random() < 0.2 ? countQuestion('days', random, index) : stripQuestion('days', random, index, false);
  }
  if (difficulty === 'intermediate') {
    const choice = randomInt(random, 0, 4);
    if (choice <= 1) return stripQuestion('months', random, index, false);
    if (choice === 2) return stepQuestion('days', random, index, false);
    if (choice === 3) return stepQuestion('months', random, index, false);
    return countQuestion('months', random, index);
  }
  const choice = randomInt(random, 0, 3);
  if (choice <= 1) return calendarGridQuestion(random, index);
  return stepQuestion(choice === 2 ? 'days' : 'months', random, index, true);
}

// --- builders and activity definitions -------------------------------------

export const TIME_BUILDERS = {
  grade2ClockRead: builderFor(clockReadQuestion, difficultyOf),
  grade2ClockMatch: builderFor(clockMatchQuestion, difficultyOf),
  grade2Elapsed: builderFor(elapsedQuestion, difficultyOf),
  grade2Calendar: builderFor(calendarQuestion, difficultyOf),
} as const;

export const timeActivities: TrainingActivityDefinition<G2Payload>[] = TIME_SKILL_IDS.map((id) => createG2Activity(id, `${PREFIX}.skills.${id}`, TIME_BUILDERS[id]));
