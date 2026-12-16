import type { TrainingQuestion } from '../../types/training';
import type { RandomSource } from '../../utils/random';
import { B57_PREFIX, builderFor, createB57Activity, makeQuestion, numberOptions, pick, randomIn, responseFor, sameNumber, shuffled, textOptions, type B57Builder } from './common';
import type { B57Difficulty, B57Payload, Hidden } from './types';

/**
 * Book 5, chapter "the number sequence to 100" (pp. 69-79: between whole tens, placing a
 * number on a line, B-5-08), book 5 ordering (B-5-09) and book 7, chapter "numbers to 200"
 * (pp. 65-73: the hundred board past 100, number lines 100-200, neighbours, B-7-05); the
 * board is extended to 1000 by the same pattern (needs verification against book 7 pp. 101-115).
 * Number names of non-round numbers are not covered (an owner decision about Hebrew gender is open).
 */

export type NumbersSkillId = 'g2b57BetweenTens' | 'g2b57Placement' | 'g2b57LineTicks' | 'g2b57BoardBig' | 'g2b57Order';
export const NUMBERS_SKILL_IDS: NumbersSkillId[] = ['g2b57BetweenTens', 'g2b57Placement', 'g2b57LineTicks', 'g2b57BoardBig', 'g2b57Order'];
const PREFIX = `${B57_PREFIX}.numbers`;

const interval = (low: number) => `${low}-${low + 10}`;

// --- between which whole tens --------------------------------------------------------------

export interface BetweenSpec {
  n: number;
  low: number;
  kind: 'interval' | 'tenAfter' | 'tenBefore';
  answer: string;
}

/** A number that is not a whole ten, with the whole tens on both sides. */
export function generateBetween(difficulty: B57Difficulty, random: RandomSource): BetweenSpec {
  const n = randomIn(random, 11, difficulty === 'basic' ? 59 : 99);
  const safe = n % 10 === 0 ? n + 3 : n;
  const low = Math.floor(safe / 10) * 10;
  if (difficulty === 'hard') {
    const kind = random() < 0.5 ? 'tenAfter' : 'tenBefore';
    return { n: safe, low, kind, answer: String(kind === 'tenAfter' ? low + 10 : low) };
  }
  return { n: safe, low, kind: 'interval', answer: interval(low) };
}

const betweenQuestion = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generateBetween(difficulty, random);
  const visual = { kind: 'ticks' as const, from: spec.low, to: spec.low + 10, step: 1, major: 10, labels: [], marker: { value: spec.n, label: 'value' as const }, boxes: [spec.low, spec.low + 10] };
  if (spec.kind === 'interval') {
    const lows = [spec.low, spec.low - 10, spec.low + 10, spec.low + 20, spec.low - 20, spec.low - 30, spec.low + 30].filter((low) => low >= 0 && low <= 90);
    const wrong = lows.filter((low) => low !== spec.low).slice(0, 3);
    return makeQuestion({
      id: `g2b57bt-${index}`,
      prompt: `${spec.n} between tens`,
      answer: spec.answer,
      options: shuffled([spec.answer, ...wrong.map(interval)], random),
      payload: { promptKey: `${PREFIX}.betweenTens.promptInterval`, promptParams: { n: spec.n }, visual, response: 'choice', optionMode: 'interval', explainKey: `${PREFIX}.betweenTens.explain.interval` },
    });
  }
  const answer = Number(spec.answer);
  return makeQuestion({
    id: `g2b57bt-${index}`,
    prompt: `${spec.n} ${spec.kind}`,
    answer: spec.answer,
    options: numberOptions(answer, [spec.low, spec.low + 10, spec.low - 10, spec.low + 20], random, { min: 0, max: 100 }),
    payload: {
      promptKey: `${PREFIX}.betweenTens.${spec.kind === 'tenAfter' ? 'promptAfter' : 'promptBefore'}`,
      promptParams: { n: spec.n },
      visual: { kind: 'none' },
      response: responseFor(difficulty),
      optionMode: 'text',
      explainKey: `${PREFIX}.betweenTens.explain.${spec.kind}`,
    },
    grade: sameNumber(answer),
  });
};

// --- placing a number on a line, the nearest ten -------------------------------------------------

export interface PlacementSpec {
  kind: 'place' | 'nearestTen';
  n: number;
  from: number;
  to: number;
  step: number;
  /** The tens that are written on the line. */
  labels: number[];
  options: number[];
  answer: number;
}

export function generatePlacement(difficulty: B57Difficulty, random: RandomSource): PlacementSpec {
  if (difficulty === 'hard') {
    for (;;) {
      const n = randomIn(random, 11, 99);
      if (n % 5 === 0) continue;
      const answer = Math.round(n / 10) * 10;
      return { kind: 'nearestTen', n, from: 0, to: 100, step: 10, labels: [], options: [], answer };
    }
  }
  const gap = difficulty === 'basic' ? 20 : 12;
  const from = difficulty === 'basic' ? 0 : pick(random, [20, 30, 40, 50]);
  const to = difficulty === 'basic' ? 100 : from + 50;
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const n = randomIn(random, from + 3, to - 3);
    if (n % 10 === 0) continue;
    const options = [n];
    for (let tries = 0; tries < 60 && options.length < 4; tries += 1) {
      const candidate = randomIn(random, from + 2, to - 2);
      if (candidate % 10 !== 0 && options.every((o) => Math.abs(o - candidate) >= gap)) options.push(candidate);
    }
    if (options.length < 4) continue;
    const labels: number[] = [];
    for (let v = from; v <= to; v += 10) labels.push(v);
    return { kind: 'place', n, from, to, step: difficulty === 'basic' ? 10 : 5, labels, options, answer: n };
  }
  throw new Error('generatePlacement: no spec');
}

const placementQuestion = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generatePlacement(difficulty, random);
  if (spec.kind === 'nearestTen') {
    return makeQuestion({
      id: `g2b57pl-${index}`,
      prompt: `nearest ten ${spec.n}`,
      answer: String(spec.answer),
      options: numberOptions(spec.answer, [spec.answer - 10, spec.answer + 10, Math.floor(spec.n / 10) * 10, Math.ceil(spec.n / 10) * 10], random, { min: 0, max: 100 }),
      payload: { promptKey: `${PREFIX}.placement.promptNearest`, promptParams: { n: spec.n }, visual: { kind: 'none' }, response: 'entry', optionMode: 'text', explainKey: `${PREFIX}.placement.explain.nearest` },
      grade: sameNumber(spec.answer),
    });
  }
  return makeQuestion({
    id: `g2b57pl-${index}`,
    prompt: `place ${spec.n}`,
    answer: String(spec.answer),
    options: shuffled(spec.options.map(String), random),
    payload: {
      promptKey: `${PREFIX}.placement.promptPlace`,
      visual: { kind: 'ticks', from: spec.from, to: spec.to, step: spec.step, major: 10, labels: spec.labels, marker: { value: spec.n, label: '?' }, boxes: [] },
      response: 'choice',
      optionMode: 'text',
      explainKey: `${PREFIX}.placement.explain.place`,
    },
  });
};

// --- missing number on a line with ticks (100-200 and beyond) ------------------------------------------------

export interface TicksSpec {
  from: number;
  step: number;
  /** The tick with the question mark (index from `from`, 1..9). */
  markerIndex: number;
  labelIndexes: number[];
  answer: number;
}

export function generateTicks(difficulty: B57Difficulty, random: RandomSource): TicksSpec {
  const step = difficulty === 'basic' ? 1 : difficulty === 'intermediate' ? pick(random, [2, 5]) : 10;
  const base = difficulty === 'basic' ? randomIn(random, 90, 190) : difficulty === 'intermediate' ? randomIn(random, 80, 140) : randomIn(random, 10, 90) * 10;
  const from = step === 2 ? Math.floor(base / 2) * 2 : step === 5 ? Math.floor(base / 5) * 5 : base;
  const markerIndex = randomIn(random, 1, 9);
  const pool = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((i) => i !== markerIndex);
  const first = pick(random, pool);
  const second = pick(random, pool.filter((i) => Math.abs(i - first) >= 2));
  return { from, step, markerIndex, labelIndexes: [first, second].sort((a, b) => a - b), answer: from + markerIndex * step };
}

const ticksQuestion = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generateTicks(difficulty, random);
  const to = spec.from + 10 * spec.step;
  return makeQuestion({
    id: `g2b57tk-${index}`,
    prompt: `tick ${spec.from}..${to}`,
    answer: String(spec.answer),
    options: numberOptions(spec.answer, [spec.answer + spec.step, spec.answer - spec.step, spec.answer + 2 * spec.step, spec.answer - 2 * spec.step], random, { min: 0, max: 1000 }),
    payload: {
      promptKey: `${PREFIX}.lineTicks.prompt`,
      visual: { kind: 'ticks', from: spec.from, to, step: spec.step, major: spec.step * 5, labels: spec.labelIndexes.map((i) => spec.from + i * spec.step), marker: { value: spec.answer, label: '?' }, boxes: [] },
      response: responseFor(difficulty),
      optionMode: 'text',
      explainKey: `${PREFIX}.lineTicks.explain`,
    },
    grade: sameNumber(spec.answer),
  });
};

// --- the hundred board beyond 100 ---------------------------------------------------------------------------

export interface BoardSpec {
  /** The board holds the numbers `hundred * 100 + 1` .. `hundred * 100 + 100`. */
  hundred: number;
  rows: Hidden[][];
  answer: number;
}

/** A cut-out of the board past 100: three or four rows of four numbers, one of them hidden. */
export function generateBoardBig(difficulty: B57Difficulty, random: RandomSource): BoardSpec {
  const hundred = difficulty === 'basic' ? 1 : difficulty === 'intermediate' ? randomIn(random, 2, 4) : randomIn(random, 4, 9);
  const rowCount = randomIn(random, 3, 4);
  const top = randomIn(random, 0, 9 - rowCount + 1);
  const left = randomIn(random, 0, 6);
  const value = (r: number, c: number) => hundred * 100 + (top + r) * 10 + left + c + 1;
  const hiddenRow = randomIn(random, 0, rowCount - 1);
  const hiddenCol = randomIn(random, 0, 3);
  const rows: Hidden[][] = Array.from({ length: rowCount }, (_, r) => Array.from({ length: 4 }, (_, c) => (r === hiddenRow && c === hiddenCol ? null : value(r, c))));
  return { hundred, rows, answer: value(hiddenRow, hiddenCol) };
}

const boardQuestion = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generateBoardBig(difficulty, random);
  return makeQuestion({
    id: `g2b57bb-${index}`,
    prompt: `board ${spec.answer}`,
    answer: String(spec.answer),
    options: numberOptions(spec.answer, [spec.answer + 1, spec.answer - 1, spec.answer + 10, spec.answer - 10], random, { min: 100, max: 1000 }),
    payload: { promptKey: `${PREFIX}.boardBig.prompt`, visual: { kind: 'board', rows: spec.rows }, response: responseFor(difficulty), optionMode: 'text', explainKey: `${PREFIX}.boardBig.explain` },
    grade: sameNumber(spec.answer),
  });
};

// --- ordering numbers and neighbours -----------------------------------------------------------------------

export interface OrderSpec {
  kind: 'order' | 'neighbor';
  /** `order`: the four numbers sorted ascending; `neighbor`: the number whose neighbour is asked. */
  numbers: number[];
  direction: 'up' | 'down' | 'before' | 'after';
  answer: string;
  options: string[];
}

const sequence = (list: number[]) => list.join(', ');

export function generateOrder(difficulty: B57Difficulty, random: RandomSource): OrderSpec {
  const max = difficulty === 'basic' ? 99 : difficulty === 'intermediate' ? 200 : 999;
  const min = difficulty === 'basic' ? 10 : difficulty === 'intermediate' ? 60 : 100;
  if (random() < 0.3) {
    const special = difficulty === 'basic' ? [100, 90, 80] : difficulty === 'intermediate' ? [100, 110, 120, 150, 199, 200] : [200, 300, 400, 500, 700, 900, 1000];
    const n = pick(random, special);
    const direction = pick(random, ['before', 'after'] as const);
    const answer = direction === 'before' ? n - 1 : n + 1;
    const candidates = [n, answer + 2, answer - 2, direction === 'before' ? n - 10 : n + 10, direction === 'before' ? n + 1 : n - 1];
    return { kind: 'neighbor', numbers: [n], direction, answer: String(answer), options: numberOptions(answer, candidates, random, { min: 0, max: 1000 }) };
  }
  for (;;) {
    const set = new Set<number>();
    const closeTogether = difficulty === 'hard' && random() < 0.6;
    const hundredBase = randomIn(random, 1, 9) * 100;
    while (set.size < 4) {
      set.add(closeTogether ? hundredBase + randomIn(random, 0, 99) : randomIn(random, min, max));
    }
    const sorted = [...set].sort((a, b) => a - b);
    if (sorted.some((v, i) => i > 0 && v - sorted[i - 1] < 2)) continue;
    const direction = pick(random, ['up', 'down'] as const);
    const right = direction === 'up' ? sorted : [...sorted].reverse();
    const answer = sequence(right);
    const swap = (list: number[], i: number) => {
      const copy = [...list];
      [copy[i], copy[i + 1]] = [copy[i + 1], copy[i]];
      return copy;
    };
    const candidates = [sequence(right.slice().reverse()), sequence(swap(right, 0)), sequence(swap(right, 1)), sequence(swap(right, 2))];
    const options = textOptions(answer, candidates, (value) => value === answer, random);
    return { kind: 'order', numbers: sorted, direction, answer, options };
  }
}

const orderQuestion = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generateOrder(difficulty, random);
  if (spec.kind === 'neighbor') {
    const answer = Number(spec.answer);
    return makeQuestion({
      id: `g2b57or-${index}`,
      prompt: `${spec.direction} ${spec.numbers[0]}`,
      answer: spec.answer,
      options: spec.options,
      payload: { promptKey: `${PREFIX}.order.${spec.direction === 'before' ? 'promptBefore' : 'promptAfter'}`, promptParams: { n: spec.numbers[0] }, visual: { kind: 'none' }, response: responseFor(difficulty), optionMode: 'text', explainKey: `${PREFIX}.order.explain.neighbor` },
      grade: sameNumber(answer),
    });
  }
  const shownOrder = shuffled(spec.numbers, random);
  return makeQuestion({
    id: `g2b57or-${index}`,
    prompt: `${spec.direction} ${spec.numbers.join(' ')}`,
    answer: spec.answer,
    options: spec.options,
    payload: { promptKey: `${PREFIX}.order.${spec.direction === 'up' ? 'promptUp' : 'promptDown'}`, math: shownOrder.join(',  '), visual: { kind: 'none' }, response: 'choice', optionMode: 'text', explainKey: `${PREFIX}.order.explain.order` },
  });
};

export const NUMBERS_BUILDERS: Record<NumbersSkillId, B57Builder> = {
  g2b57BetweenTens: builderFor(betweenQuestion),
  g2b57Placement: builderFor(placementQuestion),
  g2b57LineTicks: builderFor(ticksQuestion),
  g2b57BoardBig: builderFor(boardQuestion),
  g2b57Order: builderFor(orderQuestion),
};

const NAMES: Record<NumbersSkillId, string> = {
  g2b57BetweenTens: 'betweenTens',
  g2b57Placement: 'placement',
  g2b57LineTicks: 'lineTicks',
  g2b57BoardBig: 'boardBig',
  g2b57Order: 'order',
};

export const numbersActivities = NUMBERS_SKILL_IDS.map((id) => createB57Activity(id, `${PREFIX}.${NAMES[id]}`, NUMBERS_BUILDERS[id]));
