import { builderFor, choiceQuestion, createBooksActivity, distinctShapes, makeQuestion, numberQuestion, parseWholeNumber, pick, randomInt, scatterPoints, shuffle } from './common';
import type { BMixedGroup, BShape } from './types';

/**
 * Whole and parts of mixed groups (book 2 pp. 58-61), counting scattered objects to 20 (book 2 pp. 75-77), and a
 * "tap to mark N objects" task. The parts of a mixed group are its two kinds of object.
 */

const KIND_SHAPES: readonly BShape[] = ['circle', 'square', 'triangle', 'star'];

/** Whole and parts with two kinds of object. */
export const mixedPartsBuilder = builderFor((difficulty, random, index) => {
  const id = `g1bMixedParts-${index}`;
  const maxTotal = difficulty === 'basic' ? 8 : 10;
  const [s1, s2] = distinctShapes(random, 2, KIND_SHAPES);
  let a = randomInt(random, 1, maxTotal - 1);
  let b = randomInt(random, 1, maxTotal - a);
  if (a + b < 3) b = 2;
  if (difficulty === 'basic') a = Math.min(a, 5);
  if (difficulty === 'basic') b = Math.min(b, 5);
  const part1: BMixedGroup = { shape: s1, count: a };
  const part2: BMixedGroup = { shape: s2, count: b };
  const total = a + b;
  const kind = difficulty === 'basic' ? 'whole' : difficulty === 'intermediate' ? pick(random, ['missing', 'pick'] as const) : pick(random, ['whole', 'missing', 'pick'] as const);
  if (kind === 'whole') {
    return numberQuestion({
      id,
      prompt: `${a}+${b}`,
      answer: total,
      slips: [a, b, total + 1, total - 1],
      range: { min: 1, max: 12 },
      random,
      payload: {
        promptKey: 'grade1Books.groups.prompt.wholeOf',
        visual: { kind: 'mixed', whole: null, wholeTotal: null, part1, part2 },
        explainKey: 'grade1Books.groups.explain.wholeOf',
      },
    });
  }
  const whole = [part1, part2];
  if (kind === 'missing') {
    return numberQuestion({
      id,
      prompt: `${total}-${a}`,
      answer: b,
      slips: [a, total, b + 1, b - 1],
      range: { min: 1, max: 12 },
      random,
      payload: {
        promptKey: 'grade1Books.groups.prompt.missingCount',
        visual: { kind: 'mixed', whole, wholeTotal: total, part1, part2: null },
        explainKey: 'grade1Books.groups.explain.missing',
      },
    });
  }
  const answer = `${s2}:${b}`;
  const wrong = [`${s2}:${b === 1 ? b + 2 : b - 1}`, `${s2}:${b + 1}`, `${s1}:${b}`];
  return choiceQuestion({
    id,
    prompt: `${total}-${a}`,
    answer,
    wrong,
    random,
    payload: {
      promptKey: 'grade1Books.groups.prompt.missingPart',
      visual: { kind: 'mixed', whole, wholeTotal: total, part1, part2: null },
      optionStyle: 'group',
      explainKey: 'grade1Books.groups.explain.missingPart',
    },
  });
});

/** Counting scattered objects: choose the number. */
export const countScatteredBuilder = builderFor((difficulty, random, index) => {
  const id = `g1bCountScattered-${index}`;
  const kind = pick(random, KIND_SHAPES);
  if (difficulty !== 'hard') {
    const n = difficulty === 'basic' ? randomInt(random, 6, 12) : randomInt(random, 11, 18);
    const points = scatterPoints(random, n).map((at) => ({ shape: kind, at }));
    return numberQuestion({
      id,
      prompt: String(n),
      answer: n,
      slips: [n - 1, n + 1, n + 2, n - 2],
      range: { min: 1, max: 20 },
      random,
      payload: {
        promptKey: 'grade1Books.groups.prompt.howMany',
        visual: { kind: 'scatter', points, target: null, select: false, goal: null },
        explainKey: 'grade1Books.groups.explain.countOnce',
      },
    });
  }
  const other = pick(random, KIND_SHAPES.filter((shape) => shape !== kind));
  const total = randomInt(random, 14, 20);
  const target = randomInt(random, 6, Math.min(14, total - 3));
  const shapes = shuffle([...Array.from({ length: target }, () => kind), ...Array.from({ length: total - target }, () => other)], random);
  const points = scatterPoints(random, total).map((at, i) => ({ shape: shapes[i], at }));
  return numberQuestion({
    id,
    prompt: String(target),
    answer: target,
    slips: [target - 1, target + 1, total - target, total],
    range: { min: 1, max: 20 },
    random,
    payload: {
      promptKey: 'grade1Books.groups.prompt.howManyOfKind',
      visual: { kind: 'scatter', points, target: kind, select: false, goal: null },
      explainKey: 'grade1Books.groups.explain.countKind',
    },
  });
});

/** Tap to mark exactly N of the scattered objects. */
export const tapCountBuilder = builderFor((difficulty, random, index) => {
  const id = `g1bTapCount-${index}`;
  const goal = difficulty === 'basic' ? randomInt(random, 3, 10) : difficulty === 'intermediate' ? randomInt(random, 11, 16) : randomInt(random, 15, 20);
  const total = Math.min(24, goal + randomInt(random, 2, 4));
  const kind = pick(random, KIND_SHAPES);
  const points = scatterPoints(random, total).map((at) => ({ shape: kind, at }));
  return makeQuestion({
    id,
    prompt: String(goal),
    answer: String(goal),
    options: [String(goal)],
    grade: (value) => parseWholeNumber(value) === goal,
    payload: {
      promptKey: 'grade1Books.groups.prompt.markN',
      promptParams: { n: goal },
      visual: { kind: 'scatter', points, target: null, select: true, goal },
      response: 'tapSelect',
      optionStyle: 'text',
      explainKey: 'grade1Books.groups.explain.markN',
    },
  });
});

export const mixedPartsActivity = createBooksActivity('g1bMixedParts', 'grade1Books.groups.skills.g1bMixedParts', mixedPartsBuilder);
export const countScatteredActivity = createBooksActivity('g1bCountScattered', 'grade1Books.groups.skills.g1bCountScattered', countScatteredBuilder);
export const tapCountActivity = createBooksActivity('g1bTapCount', 'grade1Books.groups.skills.g1bTapCount', tapCountBuilder);

export const groupsActivities = [mixedPartsActivity, countScatteredActivity, tapCountActivity];
