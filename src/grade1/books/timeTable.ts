import { builderFor, choiceQuestion, createBooksActivity, distinctShapes, makeQuestion, numberQuestion, pick, randomInt, shuffle, type RandomSource } from './common';
import type { BShape, BVisual } from './types';

/**
 * Time and a simple table (book 3 pp. 118-127, book 4 pp. 106-112): set the hands on an analogue clock, hours that
 * passed, before / on time / after, days of the week, months, and reading a small table with tally marks.
 */

/** The hour after adding `hours` (1-12 clock). */
export function addHours(hour: number, hours: number): number {
  return ((((hour - 1 + hours) % 12) + 12) % 12) + 1;
}

/** Tap the number the hand points to. */
export const clockSetBuilder = builderFor((difficulty, random, index) => {
  const id = `g1bClockSet-${index}`;
  if (difficulty === 'hard') {
    const hour = randomInt(random, 1, 12);
    const half = random() < 0.5;
    const answer = half ? '6' : '12';
    return choiceQuestionTap(id, answer, `${hour}:${half ? '30' : '00'}`, {
      promptKey: 'grade1Books.time.prompt.tapMinute',
      visual: { kind: 'clockSet', ask: 'minute', hour, minute: half ? 30 : 0 },
      explainKey: 'grade1Books.time.explain.minuteHand',
    });
  }
  const hour = difficulty === 'basic' ? randomInt(random, 1, 6) : randomInt(random, 1, 12);
  return choiceQuestionTap(id, String(hour), `${hour}:00`, {
    promptKey: 'grade1Books.time.prompt.tapHour',
    visual: { kind: 'clockSet', ask: 'hour', hour, minute: 0 },
    explainKey: 'grade1Books.time.explain.hourHand',
  });
});

function choiceQuestionTap(id: string, answer: string, math: string, payload: { promptKey: string; visual: BVisual; explainKey: string }) {
  return makeQuestion({
    id,
    prompt: math,
    answer,
    options: [answer],
    payload: { ...payload, math, response: 'clockTap', optionStyle: 'text' },
  });
}

type Arrival = 'before' | 'ontime' | 'after';

/** Hours that passed between two clocks, and before / on time / after. */
export const durationBuilder = builderFor((difficulty, random, index) => {
  const id = `g1bDuration-${index}`;
  const eventChance = difficulty === 'basic' ? 0 : difficulty === 'intermediate' ? 0.3 : 0.5;
  if (random() < eventChance) {
    const hour = randomInt(random, 1, 12);
    const arrival = pick<Arrival>(random, ['before', 'ontime', 'after']);
    const arrived = arrival === 'before' ? addHours(hour, -1) : arrival === 'after' ? addHours(hour, 1) : hour;
    return choiceQuestion({
      id,
      prompt: `${hour}/${arrived}`,
      answer: arrival,
      wrong: (['before', 'ontime', 'after'] as const).filter((word) => word !== arrival),
      random,
      keepOrder: true,
      payload: {
        promptKey: 'grade1Books.time.prompt.onTime',
        visual: { kind: 'clockPair', first: { hour }, second: { hour: arrived }, labelled: 'event' },
        optionStyle: 'word',
        explainKey: 'grade1Books.time.explain.onTime',
      },
    });
  }
  const hours = difficulty === 'basic' ? randomInt(random, 1, 3) : difficulty === 'intermediate' ? randomInt(random, 1, 5) : randomInt(random, 2, 6);
  const start = difficulty === 'basic' ? randomInt(random, 1, 12 - hours) : randomInt(random, 1, 12);
  const end = addHours(start, hours);
  return numberQuestion({
    id,
    prompt: `${start}-${end}`,
    answer: hours,
    slips: [hours + 1, hours - 1, hours + 2, hours - 2],
    range: { min: 1, max: 9 },
    random,
    payload: {
      promptKey: 'grade1Books.time.prompt.hoursPassed',
      visual: { kind: 'clockPair', first: { hour: start }, second: { hour: end }, labelled: 'duration' },
      explainKey: 'grade1Books.time.explain.hoursPassed',
    },
  });
});

function wrapAround(value: number, size: number): number {
  return ((value % size) + size) % size;
}

function otherItems(prefix: string, size: number, answer: number, random: RandomSource): string[] {
  return shuffle(Array.from({ length: size }, (_, i) => i).filter((i) => i !== answer), random).slice(0, 3).map((i) => `${prefix}${i}`);
}

/** Days of the week (Sunday is the first day). */
export const daysBuilder = builderFor((difficulty, random, index) => {
  const id = `g1bDays-${index}`;
  const day = randomInt(random, 0, 6);
  const shifts = difficulty === 'basic' ? [1] : difficulty === 'intermediate' ? [1, -1] : [2, -2];
  const shift = pick(random, shifts);
  const answer = wrapAround(day + shift, 7);
  const promptKey = `grade1Books.time.prompt.day${shift > 0 ? 'After' : 'Before'}${Math.abs(shift) === 2 ? '2' : ''}`;
  return choiceQuestion({
    id,
    prompt: `${day}${shift}`,
    answer: `d${answer}`,
    wrong: otherItems('d', 7, answer, random),
    random,
    payload: {
      promptKey,
      promptParams: { day: `i18n:grade1Books.words.d${day}` },
      visual: { kind: 'week', highlight: day },
      optionStyle: 'word',
      explainKey: 'grade1Books.time.explain.week',
    },
  });
});

/** Months of the year (the civil months). */
export const monthsBuilder = builderFor((difficulty, random, index) => {
  const id = `g1bMonths-${index}`;
  const month = randomInt(random, 0, 11);
  if (difficulty === 'hard' && random() < 0.5) {
    const before = wrapAround(month - 1, 12);
    const after = wrapAround(month + 1, 12);
    return choiceQuestion({
      id,
      prompt: `${before}_${after}`,
      answer: `m${month}`,
      wrong: otherItems('m', 12, month, random),
      random,
      payload: {
        promptKey: 'grade1Books.time.prompt.monthBetween',
        promptParams: { a: `i18n:grade1Books.words.m${before}`, b: `i18n:grade1Books.words.m${after}` },
        visual: { kind: 'none' },
        optionStyle: 'word',
        explainKey: 'grade1Books.time.explain.months',
      },
    });
  }
  const after = difficulty === 'basic' || random() < 0.5;
  const answer = wrapAround(month + (after ? 1 : -1), 12);
  return choiceQuestion({
    id,
    prompt: `${month}${after ? '+' : '-'}`,
    answer: `m${answer}`,
    wrong: otherItems('m', 12, answer, random),
    random,
    payload: {
      promptKey: after ? 'grade1Books.time.prompt.monthAfter' : 'grade1Books.time.prompt.monthBefore',
      promptParams: { month: `i18n:grade1Books.words.m${month}` },
      visual: { kind: 'none' },
      optionStyle: 'word',
      explainKey: 'grade1Books.time.explain.months',
    },
  });
});

const TABLE_SHAPES: readonly BShape[] = ['circle', 'square', 'triangle', 'star'];

/** Reading a small table. */
export const tableBuilder = builderFor((difficulty, random, index) => {
  const id = `g1bTable-${index}`;
  const shapes = distinctShapes(random, 3, TABLE_SHAPES);
  if (difficulty === 'basic') {
    const counts = [randomInt(random, 1, 8), randomInt(random, 1, 8), randomInt(random, 1, 8)];
    const focus = randomInt(random, 0, 2);
    const rows = shapes.map((shape, i) => ({ shape, count: counts[i] }));
    return numberQuestion({
      id,
      prompt: String(counts[focus]),
      answer: counts[focus],
      slips: [counts[focus] + 1, counts[focus] - 1, ...counts.filter((_, i) => i !== focus)],
      range: { min: 0, max: 10 },
      random,
      payload: {
        promptKey: 'grade1Books.time.prompt.tableRow',
        visual: { kind: 'table', rows, show: 'number', focus },
        explainKey: 'grade1Books.time.explain.tableRow',
      },
    });
  }
  if (difficulty === 'intermediate') {
    const counts = shuffle([1, 2, 3, 4, 5, 6, 7, 8], random).slice(0, 3);
    const rows = shapes.map((shape, i) => ({ shape, count: counts[i] }));
    const most = random() < 0.5;
    const target = [...rows].sort((a, b) => (most ? b.count - a.count : a.count - b.count))[0];
    const wrong = rows.filter((row) => row.shape !== target.shape).map((row) => row.shape);
    return choiceQuestion({
      id,
      prompt: most ? 'most' : 'least',
      answer: target.shape,
      wrong: wrong.concat(distinctShapes(random, 1, ['diamond', 'heart'])),
      random,
      payload: {
        promptKey: most ? 'grade1Books.time.prompt.tableMost' : 'grade1Books.time.prompt.tableLeast',
        visual: { kind: 'table', rows, show: 'tally', focus: null },
        optionStyle: 'shape',
        explainKey: 'grade1Books.time.explain.tableCompare',
      },
    });
  }
  const counts = [randomInt(random, 3, 8), randomInt(random, 3, 8), randomInt(random, 3, 8)];
  const total = counts[0] + counts[1] + counts[2];
  const rows = shapes.map((shape, i) => ({ shape, count: counts[i] }));
  return numberQuestion({
    id,
    prompt: String(total),
    answer: total,
    slips: [total - 1, total + 1, counts[0] + counts[1], total + 2],
    range: { min: 1, max: 26 },
    random,
    payload: {
      promptKey: 'grade1Books.time.prompt.tableTotal',
      visual: { kind: 'table', rows, show: 'tally', focus: null },
      explainKey: 'grade1Books.time.explain.tableTotal',
    },
  });
});

export const clockSetActivity = createBooksActivity('g1bClockSet', 'grade1Books.time.skills.g1bClockSet', clockSetBuilder);
export const durationActivity = createBooksActivity('g1bDuration', 'grade1Books.time.skills.g1bDuration', durationBuilder);
export const daysActivity = createBooksActivity('g1bDays', 'grade1Books.time.skills.g1bDays', daysBuilder);
export const monthsActivity = createBooksActivity('g1bMonths', 'grade1Books.time.skills.g1bMonths', monthsBuilder);
export const tableActivity = createBooksActivity('g1bTable', 'grade1Books.time.skills.g1bTable', tableBuilder);

export const timeTableActivities = [clockSetActivity, durationActivity, daysActivity, monthsActivity, tableActivity];
