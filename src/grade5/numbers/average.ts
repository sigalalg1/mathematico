import { builderFor, createG5Activity, entryOr, numericQuestion, pick, randomInt, sumOf, textQuestion, type G5Builder, type RandomSource } from './common';
import { shuffle as shuffled } from '../../utils/shuffle';
import type { G5Difficulty } from './types';

/**
 * Book 15 pp. 117-155 (the average, its properties, the median). The average is the number each would have if the
 * total were shared equally; the median is the middle value of the ordered data (the mean of the two middle values
 * when there is an even number of values). Every data set here has a whole-number average and median.
 */

export function mean(values: readonly number[]): number {
  return sumOf(values) / values.length;
}

export function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function ranges(difficulty: G5Difficulty): { count: [number, number]; max: number; meanRange: [number, number] } {
  if (difficulty === 'basic') return { count: [3, 4], max: 20, meanRange: [3, 14] };
  if (difficulty === 'intermediate') return { count: [4, 5], max: 100, meanRange: [20, 70] };
  return { count: [5, 7], max: 1000, meanRange: [100, 700] };
}

/** A data set of `count` whole numbers in [0, max] whose average is exactly `target`. */
export function dataWithMean(count: number, target: number, max: number, random: RandomSource): number[] {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const spread = Math.min(target, max - target, Math.max(2, Math.floor(max / 3)));
    const values = Array.from({ length: count - 1 }, () => target + randomInt(random, -spread, spread));
    const last = target * count - sumOf(values);
    if (last < 0 || last > max) continue;
    const all = [...values, last];
    if (new Set(all).size < Math.min(count, 3)) continue;
    return all;
  }
  return Array.from({ length: count }, () => target);
}

// --- the average --------------------------------------------------------------------------------------------------------------------

export interface MeanSpec {
  values: number[];
  mean: number;
}

export function generateMean(difficulty: G5Difficulty, random: RandomSource): MeanSpec {
  const r = ranges(difficulty);
  const count = randomInt(random, r.count[0], r.count[1]);
  const target = randomInt(random, r.meanRange[0], r.meanRange[1]);
  const values = shuffled(dataWithMean(count, target, r.max, random), random);
  return { values, mean: target };
}

export function assertSoundMean(spec: MeanSpec): void {
  if (mean(spec.values) !== spec.mean || !Number.isInteger(spec.mean)) throw new Error('mean: not the whole-number average');
}

export const meanBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateMean(difficulty, random);
  assertSoundMean(spec);
  const total = sumOf(spec.values);
  return numericQuestion({
    id: `g5m-${index}`,
    prompt: spec.values.join(', '),
    answer: spec.mean,
    wrong: [total, median(spec.values) === spec.mean ? spec.mean + 1 : median(spec.values), spec.mean + 1, spec.mean - 1, Math.max(...spec.values), Math.floor(total / (spec.values.length + 1))],
    range: { min: 0, max: Math.max(spec.mean * 3, total + 5) },
    random,
    payload: {
      promptKey: 'grade5N.average.q.mean',
      visual: { kind: 'chips', values: spec.values },
      response: entryOr(difficulty, 'intermediate'),
      explainKey: 'grade5N.average.x.mean',
      explainParams: { total, count: spec.values.length, mean: spec.mean },
    },
  });
});

// --- the median ---------------------------------------------------------------------------------------------------------------------

export interface MedianSpec {
  values: number[];
  median: number;
  sortedGiven: boolean;
}

export function generateMedian(difficulty: G5Difficulty, random: RandomSource): MedianSpec {
  const max = difficulty === 'basic' ? 30 : difficulty === 'intermediate' ? 200 : 1000;
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const count = difficulty === 'hard' ? pick(random, [4, 6, 6, 5, 7]) : difficulty === 'intermediate' ? pick(random, [5, 7, 4]) : pick(random, [3, 5, 5]);
    const values = Array.from({ length: count }, () => randomInt(random, 0, max));
    const m = median(values);
    if (!Number.isInteger(m)) continue;
    if (new Set(values).size < Math.min(count, 3)) continue;
    const sortedGiven = difficulty === 'basic';
    return { values: sortedGiven ? [...values].sort((a, b) => a - b) : values, median: m, sortedGiven };
  }
  return { values: [3, 7, 9], median: 7, sortedGiven: true };
}

export function assertSoundMedian(spec: MedianSpec, difficulty: G5Difficulty): void {
  if (median(spec.values) !== spec.median || !Number.isInteger(spec.median)) throw new Error('median: wrong or not whole');
  if (difficulty === 'basic' && spec.values.length % 2 === 0) throw new Error('median: basic has an odd count');
}

export const medianBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateMedian(difficulty, random);
  assertSoundMedian(spec, difficulty);
  const sorted = [...spec.values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const wrongPositional = spec.values[Math.floor(spec.values.length / 2)];
  return numericQuestion({
    id: `g5d-${index}`,
    prompt: spec.values.join(', '),
    answer: spec.median,
    wrong: [wrongPositional, mean(spec.values), sorted[middle - 1], sorted[middle + (sorted.length % 2 === 0 ? 0 : 1)], sorted[sorted.length - 1], sorted[0]].map(Math.round),
    range: { min: 0, max: Math.max(...spec.values) + 5 },
    random,
    payload: {
      promptKey: 'grade5N.average.q.median',
      visual: { kind: 'chips', values: spec.values },
      response: entryOr(difficulty, 'intermediate'),
      explainKey: sorted.length % 2 === 1 ? 'grade5N.average.x.medianOdd' : 'grade5N.average.x.medianEven',
      explainParams: { sorted: sorted.join(', '), median: spec.median },
    },
  });
});

// --- the missing value --------------------------------------------------------------------------------------------------------------

export interface MissingSpec {
  values: number[];
  missingIndex: number;
  mean: number;
}

export function generateMissing(difficulty: G5Difficulty, random: RandomSource): MissingSpec {
  const r = ranges(difficulty);
  const count = randomInt(random, Math.max(3, r.count[0]), Math.min(5, r.count[1] + 1));
  const target = randomInt(random, r.meanRange[0], r.meanRange[1]);
  const values = dataWithMean(count, target, r.max, random);
  return { values, missingIndex: randomInt(random, 0, count - 1), mean: target };
}

export function assertSoundMissing(spec: MissingSpec): void {
  if (mean(spec.values) !== spec.mean) throw new Error('missing: the average does not match');
}

export const missingBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateMissing(difficulty, random);
  assertSoundMissing(spec);
  const answer = spec.values[spec.missingIndex];
  const shown = spec.values.map((value, position) => (position === spec.missingIndex ? null : value));
  const known = sumOf(spec.values) - answer;
  return numericQuestion({
    id: `g5x-${index}`,
    prompt: shown.map((value) => (value === null ? '?' : value)).join(', '),
    answer,
    wrong: [spec.mean, known, spec.mean * spec.values.length, spec.mean * (spec.values.length - 1) - known, answer + 1, Math.abs(spec.mean - known)],
    range: { min: 0, max: spec.mean * spec.values.length + 5 },
    random,
    payload: {
      promptKey: 'grade5N.average.q.missing',
      promptParams: { count: spec.values.length, mean: spec.mean },
      visual: { kind: 'chips', values: shown },
      response: entryOr(difficulty, 'intermediate'),
      explainKey: 'grade5N.average.x.missing',
      explainParams: { total: spec.mean * spec.values.length, known, answer },
    },
  });
});

// --- which group has this average ------------------------------------------------------------------------------------------------------

export interface PickSpec {
  target: number;
  groups: number[][];
  correctIndex: number;
}

export function generatePick(difficulty: G5Difficulty, random: RandomSource): PickSpec {
  const r = ranges(difficulty);
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const target = randomInt(random, r.meanRange[0], r.meanRange[1]);
    const count = randomInt(random, 3, 4);
    const right = dataWithMean(count, target, r.max, random);
    const groups: number[][] = [right];
    const seen = new Set([target]);
    while (groups.length < 4) {
      const otherMean = target + randomInt(random, -3, 3) * (difficulty === 'hard' ? 10 : 1);
      if (otherMean < 0 || otherMean > r.max || seen.has(otherMean)) continue;
      seen.add(otherMean);
      // A decoy: close in spirit (same median or same largest number as the right group) but another average.
      const decoy = dataWithMean(randomInt(random, 3, 4), otherMean, r.max, random);
      if (mean(decoy) === target) continue;
      groups.push(decoy);
    }
    const order = shuffled([0, 1, 2, 3], random);
    return { target, groups: order.map((i) => groups[i]), correctIndex: order.indexOf(0) };
  }
  return { target: 8, groups: [[2, 4, 6], [8, 8, 8, 8], [16, 0], [1, 3, 5]], correctIndex: 1 };
}

export function assertSoundPick(spec: PickSpec): void {
  const matching = spec.groups.filter((group) => mean(group) === spec.target);
  if (matching.length !== 1 || mean(spec.groups[spec.correctIndex]) !== spec.target) throw new Error('pick: exactly one group has this average');
}

export const pickBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generatePick(difficulty, random);
  assertSoundPick(spec);
  const labels = spec.groups.map((group) => group.join(', '));
  return textQuestion({
    id: `g5y-${index}`,
    prompt: String(spec.target),
    answer: labels[spec.correctIndex],
    wrong: labels.filter((_, position) => position !== spec.correctIndex),
    random,
    payload: {
      promptKey: 'grade5N.average.q.pick',
      promptParams: { mean: spec.target },
      optionStyle: 'order',
      explainKey: 'grade5N.average.x.pick',
      explainParams: { group: labels[spec.correctIndex], total: sumOf(spec.groups[spec.correctIndex]), count: spec.groups[spec.correctIndex].length, mean: spec.target },
    },
  });
});

export const AVERAGE_SKILLS = ['g5Mean', 'g5Median', 'g5MeanMissing', 'g5MeanPick'] as const;
export const AVERAGE_BUILDERS = { g5Mean: meanBuilder, g5Median: medianBuilder, g5MeanMissing: missingBuilder, g5MeanPick: pickBuilder };
export const averageActivities = AVERAGE_SKILLS.map((id) => createG5Activity(id, `grade5N.average.skills.${id}`, AVERAGE_BUILDERS[id]));
