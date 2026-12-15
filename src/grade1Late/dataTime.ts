import type { TrainingActivityDefinition, TrainingQuestion } from '../types/training';
import { randomInt, type RandomSource } from '../utils/random';
import { shuffle } from '../utils/shuffle';
import {
  buildQuestions,
  createG1Activity,
  difficultyOf,
  makeQuestion,
  parseWholeNumber,
  pick,
  pickDistractors,
  shuffledOptions,
  type G1BuildInput,
} from './common';
import {
  formatClockTime,
  isSameClockTime,
  minutesForLevel,
  parseClockTime,
  swappedHands,
  type ClockLevel,
  type ClockTime,
} from './clock';
import type { G1DataRow, G1DataShape, G1Difficulty, G1Payload } from './types';

/**
 * A10 - data and time: reading an analogue clock and reading simple data
 * displays (pictogram, tally table, bar chart).
 *
 * SCOPE NEEDS VERIFICATION: the source material does not specify the exact
 * clock or data level for Grade 1, so every range and template below is a
 * product choice, documented as such in docs/grade-1-progress-a08-a10.md.
 */

export type DataTimeSkillId = 'g1Clock' | 'g1Data';
export const DATA_TIME_SKILL_IDS: DataTimeSkillId[] = ['g1Clock', 'g1Data'];

const PREFIX = 'grade1Late.dataTime';

// --- clock ---------------------------------------------------------------

export function clockLevelFor(difficulty: G1Difficulty): ClockLevel {
  return difficulty === 'basic' ? 'hours' : difficulty === 'intermediate' ? 'halves' : 'quarters';
}

export function generateClockTime(difficulty: G1Difficulty, random: RandomSource): ClockTime {
  return { hour: randomInt(random, 1, 12), minute: pick(random, minutesForLevel(clockLevelFor(difficulty))) };
}

/** Wrong times a child could plausibly pick, most likely mistake first. */
export function clockDistractors(time: ClockTime, difficulty: G1Difficulty, random: RandomSource): ClockTime[] {
  const level = minutesForLevel(clockLevelFor(difficulty));
  const nextHour = (time.hour % 12) + 1;
  const previousHour = ((time.hour + 10) % 12) + 1;
  const candidates: Array<ClockTime | null> = [
    // The hour hand is read as the number it is closest to, not the one it has passed.
    { hour: nextHour, minute: time.minute },
    { hour: previousHour, minute: time.minute },
    ...level.filter((minute) => minute !== time.minute).map((minute) => ({ hour: time.hour, minute })),
    // The two hands taken for each other.
    difficulty === 'basic' ? null : swappedHands(time),
  ];
  const chosen: ClockTime[] = [];
  const add = (candidate: ClockTime | null) => {
    if (!candidate || chosen.length >= 3) return;
    if (isSameClockTime(candidate, time) || chosen.some((existing) => isSameClockTime(existing, candidate))) return;
    chosen.push(candidate);
  };
  candidates.forEach(add);
  // Padding: other hours with the same minute, so there are always three.
  for (const hour of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], random)) add({ hour, minute: time.minute });
  if (chosen.length < 3) throw new Error(`clock: cannot build distractors for ${formatClockTime(time)}`);
  return chosen;
}

function clockQuestion(difficulty: G1Difficulty, random: RandomSource, index: number): TrainingQuestion<G1Payload> {
  const time = generateClockTime(difficulty, random);
  const answer = formatClockTime(time);
  const wrong = clockDistractors(time, difficulty, random).map(formatClockTime);
  // Basic only reads a clock; later levels also pick the clock that shows a given time.
  const showMode = difficulty !== 'basic' && random() < 0.4;
  const explainKey = time.minute === 0 ? `${PREFIX}.clock.explainHour` : time.minute === 30 ? `${PREFIX}.clock.explainHalf` : `${PREFIX}.clock.explainQuarter`;
  return makeQuestion({
    id: `g1clock-${index}`,
    prompt: answer,
    answer,
    options: shuffledOptions(answer, wrong, random),
    payload: showMode
      ? {
          promptKey: `${PREFIX}.clock.showPrompt`,
          math: answer,
          visual: { kind: 'none' },
          response: 'choice',
          optionStyle: 'clock',
          explainKey,
        }
      : {
          promptKey: `${PREFIX}.clock.readPrompt`,
          visual: { kind: 'clock', hour: time.hour, minute: time.minute },
          response: 'choice',
          optionStyle: 'text',
          explainKey,
        },
    grade: (value) => {
      const parsed = parseClockTime(value);
      return parsed !== null && isSameClockTime(parsed, time);
    },
  });
}

// --- data ----------------------------------------------------------------

export type DataTheme = 'fruit' | 'pets' | 'toys';
export const DATA_THEMES: Record<DataTheme, string[]> = {
  fruit: ['apple', 'banana', 'grapes', 'pear'],
  pets: ['cat', 'dog', 'fish', 'bird'],
  toys: ['ball', 'kite', 'bike', 'doll'],
};
const SHAPES: G1DataShape[] = ['circle', 'square', 'triangle', 'star'];

export type DataAsk = 'count' | 'most' | 'least' | 'more' | 'total';
export type DataStyle = 'icons' | 'tally' | 'bars';

export interface DataSpec {
  theme: DataTheme;
  style: DataStyle;
  rows: G1DataRow[];
  ask: DataAsk;
  /** Row indexes the question is about (one row for count, two for more/total). */
  subjects: number[];
}

/** Distinct counts, so "most" and "least" always have exactly one answer. */
function distinctCounts(random: RandomSource, howMany: number, max: number): number[] {
  const pool = Array.from({ length: max }, (_, i) => i + 1);
  return shuffle(pool, random).slice(0, howMany);
}

export function generateDataSpec(difficulty: G1Difficulty, random: RandomSource): DataSpec {
  const theme = pick(random, Object.keys(DATA_THEMES) as DataTheme[]);
  const rowCount = difficulty === 'basic' ? 3 : 4;
  const maxCount = difficulty === 'basic' ? 6 : 10;
  const style: DataStyle = difficulty === 'basic' ? 'icons' : difficulty === 'intermediate' ? 'tally' : pick(random, ['bars', 'tally'] as const);
  const keys = shuffle(DATA_THEMES[theme], random).slice(0, rowCount);
  const counts = distinctCounts(random, rowCount, maxCount);
  const rows: G1DataRow[] = keys.map((key, i) => ({ key, shape: SHAPES[i], count: counts[i] }));
  const asks: DataAsk[] =
    difficulty === 'basic' ? ['count', 'most', 'least'] : difficulty === 'intermediate' ? ['count', 'most', 'least', 'more'] : ['more', 'total', 'most', 'count'];
  const ask = pick(random, asks);
  const order = shuffle(
    rows.map((_, i) => i),
    random,
  );
  let subjects: number[];
  if (ask === 'count') subjects = [order[0]];
  else if (ask === 'more' || ask === 'total') subjects = [order[0], order[1]];
  else subjects = [];
  // "How many more A than B": A is always the longer row, so the difference is positive.
  if (ask === 'more' && rows[subjects[0]].count < rows[subjects[1]].count) subjects.reverse();
  return { theme, style, rows, ask, subjects };
}

/** The one place a data question's answer is worked out, from the same rows that are drawn. */
export function dataAnswer(spec: DataSpec): string {
  const { rows, ask, subjects } = spec;
  switch (ask) {
    case 'count':
      return String(rows[subjects[0]].count);
    case 'most':
      return rows.reduce((best, row) => (row.count > best.count ? row : best)).key;
    case 'least':
      return rows.reduce((best, row) => (row.count < best.count ? row : best)).key;
    case 'more':
      return String(rows[subjects[0]].count - rows[subjects[1]].count);
    case 'total':
      return String(rows[subjects[0]].count + rows[subjects[1]].count);
  }
}

function dataQuestion(difficulty: G1Difficulty, random: RandomSource, index: number): TrainingQuestion<G1Payload> {
  const spec = generateDataSpec(difficulty, random);
  const answer = dataAnswer(spec);
  const { rows, ask, subjects } = spec;
  const nameOf = (rowIndex: number) => `i18n:${PREFIX}.items.${rows[rowIndex].key}`;

  let options: string[];
  if (ask === 'most' || ask === 'least') {
    options = shuffle(
      rows.map((row) => row.key),
      random,
    );
  } else {
    const value = Number(answer);
    const counts = rows.map((row) => row.count);
    const wrong = pickDistractors(
      value,
      [value + 1, value - 1, ...counts, counts.reduce((sum, c) => sum + c, 0), value + 2, value - 2],
      { min: 1, max: 40 },
    );
    options = shuffledOptions(answer, wrong.map(String), random);
  }

  const params: Record<string, string | number> = { title: `i18n:${PREFIX}.themes.${spec.theme}` };
  if (subjects[0] !== undefined) params.a = nameOf(subjects[0]);
  if (subjects[1] !== undefined) params.b = nameOf(subjects[1]);

  return makeQuestion({
    id: `g1data-${index}`,
    prompt: `${ask} ${subjects.join(',')} ${answer}`,
    answer,
    options,
    payload: {
      promptKey: `${PREFIX}.data.${ask}Prompt`,
      promptParams: params,
      visual: { kind: 'data', style: spec.style, rows },
      response: 'choice',
      optionStyle: ask === 'most' || ask === 'least' ? 'item' : 'text',
      explainKey: `${PREFIX}.data.explain.${spec.style}`,
    },
    grade: (value) => (ask === 'most' || ask === 'least' ? value === answer : parseWholeNumber(value) === Number(answer)),
  });
}

// --- builders and activity definitions -------------------------------------

function builderFor(make: (difficulty: G1Difficulty, random: RandomSource, index: number) => TrainingQuestion<G1Payload>) {
  return (input: G1BuildInput, random: RandomSource) => {
    const difficulty = difficultyOf(input.difficultyId);
    return buildQuestions(input.count, (index) => make(difficulty, random, index));
  };
}

export const buildClockQuestions = builderFor(clockQuestion);
export const buildDataQuestions = builderFor(dataQuestion);

export const DATA_TIME_BUILDERS: Record<DataTimeSkillId, ReturnType<typeof builderFor>> = {
  g1Clock: buildClockQuestions,
  g1Data: buildDataQuestions,
};

export const dataTimeActivities: TrainingActivityDefinition<G1Payload>[] = DATA_TIME_SKILL_IDS.map((id) =>
  createG1Activity(id, `${PREFIX}.skills.${id}`, DATA_TIME_BUILDERS[id]),
);
