import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import type { RandomSource } from '../../utils/random';
import { B8_PREFIX, builderFor, createB8Activity, makeQuestion, numberOptions, parseWholeNumber, pick, randomIn, responseFor, sameNumber, shuffled, textOptions, type B8Builder } from './common';
import type { B8Difficulty, B8Payload, Hidden } from './types';

/**
 * Numbers to 1,000: two-digit riddles by digit clues,
 * a missing digit in a comparison, number names in words,
 * placing a number on a number line, sequences with equal jumps and their
 * rule, a partial hundred board and the "number between 1 and 60"
 * riddle. Everything here needs verification.
 */

export type NumbersSkillId = 'b8DigitPuzzle' | 'b8DigitCompare' | 'b8NumberWords' | 'b8NumberLine' | 'b8Sequence' | 'b8Board' | 'b8Riddle';
export const NUMBERS_SKILL_IDS: NumbersSkillId[] = ['b8DigitPuzzle', 'b8DigitCompare', 'b8NumberWords', 'b8NumberLine', 'b8Sequence', 'b8Board', 'b8Riddle'];
const PREFIX = `${B8_PREFIX}.numbers`;

// --- clue riddles ----------------------------------------------------------

export type Clue =
  | { kind: 'unitsLess' | 'unitsMore' | 'bothOdd' | 'bothEven' | 'same' | 'sumTen' | 'odd' | 'even' }
  | { kind: 'multOf' | 'gt' | 'lt' | 'endsIn'; n: number };

export function clueHolds(clue: Clue, value: number): boolean {
  const tens = Math.floor(value / 10) % 10;
  const units = value % 10;
  switch (clue.kind) {
    case 'unitsLess':
      return units < tens;
    case 'unitsMore':
      return units > tens;
    case 'bothOdd':
      return tens % 2 === 1 && units % 2 === 1;
    case 'bothEven':
      return tens % 2 === 0 && units % 2 === 0;
    case 'same':
      return tens === units;
    case 'sumTen':
      return tens + units === 10;
    case 'odd':
      return value % 2 === 1;
    case 'even':
      return value % 2 === 0;
    case 'endsIn':
      return units === clue.n;
    case 'multOf':
      return value % clue.n === 0;
    case 'gt':
      return value > clue.n;
    default:
      return value < clue.n;
  }
}

export const clueItem = (clue: Clue) => ({ key: `${PREFIX}.clues.${clue.kind}`, ...('n' in clue ? { n: clue.n } : {}) });
export const allClues = (clues: Clue[], value: number) => clues.every((clue) => clueHolds(clue, value));

interface RiddleSpec {
  clues: Clue[];
  lo: number;
  hi: number;
  solutions: number[];
  answer: number;
}

function riddleFrom(random: RandomSource, pool: Clue[][], lo: number, hi: number): RiddleSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const clues = pick(random, pool);
    const solutions = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter((v) => allClues(clues, v));
    if (solutions.length >= 1 && solutions.length <= 12 && hi - lo + 1 - solutions.length >= 6) return { clues, lo, hi, solutions, answer: pick(random, solutions) };
  }
  throw new Error('riddle: no spec');
}

const DIGIT_POOL_1: Clue[][] = [[{ kind: 'unitsLess' }], [{ kind: 'unitsMore' }], [{ kind: 'bothOdd' }], [{ kind: 'bothEven' }], [{ kind: 'same' }], [{ kind: 'sumTen' }]];
const DIGIT_POOL_2: Clue[][] = [
  [{ kind: 'unitsLess' }, { kind: 'bothOdd' }],
  [{ kind: 'unitsMore' }, { kind: 'bothEven' }],
  [{ kind: 'unitsLess' }, { kind: 'sumTen' }],
  [{ kind: 'unitsMore' }, { kind: 'bothOdd' }],
  [{ kind: 'bothEven' }, { kind: 'unitsLess' }],
  [{ kind: 'same' }, { kind: 'bothOdd' }],
  [{ kind: 'sumTen' }, { kind: 'bothOdd' }, { kind: 'unitsMore' }],
];

export function generateDigitPuzzle(difficulty: B8Difficulty, random: RandomSource): RiddleSpec {
  return riddleFrom(random, difficulty === 'basic' ? DIGIT_POOL_1 : DIGIT_POOL_2, 10, 99);
}

export function generateRiddle(difficulty: B8Difficulty, random: RandomSource): RiddleSpec {
  const multiples = [6, 7, 8, 9] as const;
  const one: Clue[][] = multiples.map((n) => [{ kind: 'multOf', n } as Clue]);
  const two: Clue[][] = [
    [{ kind: 'multOf', n: 3 }, { kind: 'odd' }, { kind: 'gt', n: 30 }],
    [{ kind: 'multOf', n: 9 }, { kind: 'even' }],
    [{ kind: 'multOf', n: 4 }, { kind: 'endsIn', n: 6 }],
    [{ kind: 'multOf', n: 7 }, { kind: 'lt', n: 40 }],
    [{ kind: 'multOf', n: 6 }, { kind: 'gt', n: 40 }],
    [{ kind: 'odd' }, { kind: 'multOf', n: 5 }, { kind: 'lt', n: 35 }],
    [{ kind: 'endsIn', n: 2 }, { kind: 'multOf', n: 3 }],
    [{ kind: 'multOf', n: 7 }, { kind: 'even' }, { kind: 'gt', n: 20 }],
  ];
  return riddleFrom(random, difficulty === 'basic' ? one : two, 1, 60);
}

function riddleQuestion(spec: RiddleSpec, difficulty: B8Difficulty, random: RandomSource, id: string, promptKey: string, explainKey: string): TrainingQuestion<B8Payload> {
  const universe = Array.from({ length: spec.hi - spec.lo + 1 }, (_, i) => spec.lo + i);
  const fails = universe.filter((v) => !allClues(spec.clues, v));
  // Wrong choices satisfy all clues but one when possible: that is the typical slip.
  const nearMiss = fails.filter((v) => spec.clues.filter((clue) => clueHolds(clue, v)).length === spec.clues.length - 1);
  const wrong = [...shuffled(nearMiss, random), ...shuffled(fails, random)].filter((v, i, list) => list.indexOf(v) === i).slice(0, 3);
  return makeQuestion({
    id,
    prompt: spec.clues.map((clue) => clue.kind).join(','),
    answer: String(spec.answer),
    options: shuffled([spec.answer, ...wrong].map(String), random),
    payload: { promptKey: `${promptKey}.${difficulty === 'hard' ? 'write' : 'pick'}`, visual: { kind: 'conditions', items: spec.clues.map(clueItem) }, response: responseFor(difficulty), optionMode: 'text', explainKey },
    grade: (value) => {
      const parsed = parseWholeNumber(value);
      return parsed !== null && parsed >= spec.lo && parsed <= spec.hi && allClues(spec.clues, parsed);
    },
  });
}

const digitPuzzleQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number) =>
  riddleQuestion(generateDigitPuzzle(difficulty, random), difficulty, random, `b8dp-${index}`, `${PREFIX}.digitPuzzle.prompt`, `${PREFIX}.digitPuzzle.explain`);

const riddleNumberQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number) =>
  riddleQuestion(generateRiddle(difficulty, random), difficulty, random, `b8rd-${index}`, `${PREFIX}.riddle.prompt`, `${PREFIX}.riddle.explain`);

// --- a missing digit in a comparison ------------------------------------------------------

export interface DigitCompareSpec {
  /** Digits of the number with the hole; `null` is the hole. */
  digits: Hidden[];
  fixed: number;
  sign: '>' | '<';
  /** The hole is on the left of the sign. */
  holeLeft: boolean;
  solutions: number[];
}

export const fillDigits = (digits: Hidden[], x: number) => Number(digits.map((d) => d ?? x).join(''));

export function generateDigitCompare(difficulty: B8Difficulty, random: RandomSource): DigitCompareSpec {
  const length = difficulty === 'basic' ? 2 : 3;
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const digits: Hidden[] = Array.from({ length }, (_, i) => randomIn(random, i === 0 ? 1 : 0, 9));
    const holeAt = difficulty === 'hard' ? randomIn(random, 0, length - 1) : length - 1 - randomIn(random, 0, Math.min(1, length - 1));
    digits[holeAt] = null;
    const fixed = randomIn(random, 10 ** (length - 1), 10 ** length - 1);
    const sign = pick(random, ['>', '<'] as const);
    const holeLeft = random() < 0.5;
    const valid = (x: number) => (holeAt === 0 ? x >= 1 : true);
    const holds = (x: number) => {
      const filled = fillDigits(digits, x);
      const [l, r] = holeLeft ? [filled, fixed] : [fixed, filled];
      return sign === '>' ? l > r : l < r;
    };
    const solutions = Array.from({ length: 10 }, (_, x) => x).filter((x) => valid(x) && holds(x));
    if (solutions.length >= 1 && solutions.length <= 6) return { digits, fixed, sign, holeLeft, solutions };
  }
  throw new Error('generateDigitCompare: no spec');
}

const digitCompareQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number): TrainingQuestion<B8Payload> => {
  const spec = generateDigitCompare(difficulty, random);
  const holeAt = spec.digits.indexOf(null);
  const valid = (x: number) => holeAt !== 0 || x >= 1;
  const holds = (x: number) => valid(x) && spec.solutions.includes(x);
  const answer = pick(random, spec.solutions);
  const shown = spec.digits.map((d) => d ?? '?').join('');
  const math = spec.holeLeft ? `${shown} ${spec.sign} ${spec.fixed}` : `${spec.fixed} ${spec.sign} ${shown}`;
  const wrong = shuffled(
    Array.from({ length: 10 }, (_, x) => x).filter((x) => !holds(x)),
    random,
  ).slice(0, 3);
  return makeQuestion({
    id: `b8dc-${index}`,
    prompt: math,
    answer: String(answer),
    options: shuffled([answer, ...wrong].map(String), random),
    payload: {
      promptKey: `${PREFIX}.digitCompare.prompt.${difficulty === 'hard' ? 'write' : 'pick'}`,
      math,
      visual: { kind: 'none' },
      response: responseFor(difficulty),
      optionMode: 'text',
      explainKey: `${PREFIX}.digitCompare.explain`,
    },
    grade: (value) => {
      const parsed = parseWholeNumber(value);
      return parsed !== null && parsed <= 9 && holds(parsed);
    },
  });
};

// --- number names ---------------------------------------------------------------------------

/** Numbers that have a name in this unit: whole tens up to 990, and 1,000. */
export const NAMED_NUMBERS: number[] = [...Array.from({ length: 99 }, (_, i) => (i + 1) * 10), 1000];

export interface WordParts {
  thousand: boolean;
  hundreds: number;
  tens: number;
}

/** The pieces of the name of a whole-tens number; the text itself comes from the translation files. */
export function wordParts(value: number): WordParts {
  if (value === 1000) return { thousand: true, hundreds: 0, tens: 0 };
  return { thousand: false, hundreds: Math.floor(value / 100), tens: Math.floor((value % 100) / 10) };
}

/** Words for a number, built from translated pieces (`t`). */
export function numberWords(t: (key: string) => string, value: number): string {
  const { thousand, hundreds, tens } = wordParts(value);
  if (thousand) return t(`${B8_PREFIX}.words.thousand`);
  const h = hundreds > 0 ? t(`${B8_PREFIX}.words.hundreds.${hundreds}`) : '';
  const tt = tens > 0 ? t(`${B8_PREFIX}.words.tens.${tens}`) : '';
  if (h && tt) return t(`${B8_PREFIX}.words.join`).replace('{{h}}', h).replace('{{t}}', tt);
  return h || tt;
}

export function generateNamed(difficulty: B8Difficulty, random: RandomSource): number {
  if (difficulty === 'basic') return pick(random, [...Array.from({ length: 9 }, (_, i) => (i + 1) * 100), ...Array.from({ length: 9 }, (_, i) => (i + 1) * 10)]);
  if (difficulty === 'intermediate') return randomIn(random, 11, 99) * 10;
  return pick(random, NAMED_NUMBERS.filter((n) => n > 100));
}

/** Wrong numbers that also have a name: the same digits in another order or a neighbouring ten or hundred. */
export function namedDistractors(value: number, random: RandomSource): number[] {
  const text = String(value / 10).padStart(2, '0');
  const swapped = Number(text.split('').reverse().join('')) * 10;
  const candidates = [swapped, value + 10, value - 10, value + 100, value - 100, value * 10 > 1000 ? 0 : value * 10, value / 10 >= 10 ? value / 10 : 0];
  const valid = (n: number) => n !== value && NAMED_NUMBERS.includes(n);
  const chosen = candidates.filter((n, i, list) => valid(n) && list.indexOf(n) === i).slice(0, 3);
  if (chosen.length < 3) {
    for (const extra of shuffled(NAMED_NUMBERS, random)) {
      if (chosen.length >= 3) break;
      if (valid(extra) && !chosen.includes(extra)) chosen.push(extra);
    }
  }
  return chosen;
}

const wordsQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number): TrainingQuestion<B8Payload> => {
  const value = generateNamed(difficulty, random);
  const options = shuffled([value, ...namedDistractors(value, random)].map(String), random);
  const toWords = difficulty === 'intermediate';
  return makeQuestion({
    id: `b8nw-${index}`,
    prompt: `${value}`,
    answer: String(value),
    options,
    payload: {
      promptKey: `${PREFIX}.words.prompt.${toWords ? 'toWords' : difficulty === 'hard' ? 'write' : 'toDigits'}`,
      promptParams: toWords ? { n: value } : { words: `words:${value}` },
      visual: { kind: 'none' },
      response: responseFor(difficulty),
      optionMode: toWords ? 'words' : 'text',
      explainKey: `${PREFIX}.words.explain`,
    },
    grade: sameNumber(value),
  });
};

// --- number line --------------------------------------------------------------------------------

export interface LineSpec {
  from: number;
  to: number;
  step: number;
  marker: number;
}

export function generateLine(difficulty: B8Difficulty, random: RandomSource): LineSpec {
  let from: number;
  let to: number;
  let step: number;
  if (difficulty === 'basic') {
    from = pick(random, [0, 100, 200, 300, 400, 500]);
    to = from + 100;
    step = 10;
  } else if (difficulty === 'intermediate') {
    const kind = pick(random, ['wide', 'mid'] as const);
    if (kind === 'wide') {
      from = 0;
      to = pick(random, [500, 1000]);
      step = to === 1000 ? 100 : 50;
    } else {
      from = 100 * randomIn(random, 1, 8);
      to = from + 200;
      step = 20;
    }
  } else {
    const kind = pick(random, ['five', 'fifty', 'offset'] as const);
    from = kind === 'five' ? pick(random, [0, 50, 100]) : kind === 'fifty' ? 0 : 10 * randomIn(random, 1, 80);
    to = kind === 'five' ? from + 50 : kind === 'fifty' ? 500 : from + 100;
    step = kind === 'five' ? 5 : kind === 'fifty' ? 50 : 10;
  }
  const ticks = (to - from) / step;
  return { from, to, step, marker: from + step * randomIn(random, 1, ticks - 1) };
}

const lineQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number): TrainingQuestion<B8Payload> => {
  const s = generateLine(difficulty, random);
  return makeQuestion({
    id: `b8nl-${index}`,
    prompt: `${s.from}-${s.to}:${s.marker}`,
    answer: String(s.marker),
    options: numberOptions(s.marker, [s.marker + s.step, s.marker - s.step, s.marker + 2 * s.step, s.marker - 2 * s.step, s.marker + 1], random, { min: s.from, max: s.to }),
    payload: {
      promptKey: `${PREFIX}.line.prompt`,
      visual: { kind: 'numberLine', from: s.from, to: s.to, step: s.step, marker: s.marker },
      response: responseFor(difficulty),
      optionMode: 'text',
      explainKey: `${PREFIX}.line.explain`,
    },
    grade: sameNumber(s.marker),
  });
};

// --- sequences with equal jumps ---------------------------------------------------------------------

export interface SequenceSpec {
  start: number;
  jump: number;
  up: boolean;
  terms: number[];
}

export function generateSequence(difficulty: B8Difficulty, random: RandomSource): SequenceSpec {
  const jump = pick(random, difficulty === 'hard' ? [3, 4, 5, 6, 10, 20, 50, 100] : [3, 4, 5, 6]);
  const up = random() < 0.5;
  const length = 5;
  const span = jump * (length - 1);
  const top = difficulty === 'hard' ? 1000 : 100;
  const start = up ? randomIn(random, 0, top - span) : randomIn(random, span, top);
  const terms = Array.from({ length }, (_, i) => (up ? start + i * jump : start - i * jump));
  return { start, jump, up, terms };
}

const ruleValue = (up: boolean, jump: number) => `${up ? '+' : '-'}${jump}`;
const seqText = (terms: number[]) => terms.join(', ');

const sequenceQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number): TrainingQuestion<B8Payload> => {
  const s = generateSequence(difficulty, random);
  if (difficulty === 'basic') {
    const answer = ruleValue(s.up, s.jump);
    const wrong = [ruleValue(s.up, s.jump + 1), ruleValue(s.up, s.jump - 1), ruleValue(!s.up, s.jump), ruleValue(s.up, s.jump + 2)].filter((v) => v !== answer && !v.endsWith('0') && !v.endsWith('+0'));
    return makeQuestion({
      id: `b8sq-${index}`,
      prompt: seqText(s.terms),
      answer,
      options: shuffled([answer, ...wrong.slice(0, 3)], random),
      payload: { promptKey: `${PREFIX}.sequence.promptRule`, visual: { kind: 'sequence', terms: s.terms }, response: 'choice', optionMode: 'rule', explainKey: `${PREFIX}.sequence.explainRule` },
    });
  }
  if (difficulty === 'intermediate') {
    const make = (start: number, jump: number, up: boolean) => seqText(Array.from({ length: 4 }, (_, i) => (up ? start + i * jump : start - i * jump)));
    const answer = make(s.start, s.jump, s.up);
    const candidates = [make(s.start, s.jump + 1, s.up), make(s.start, s.jump - 1, s.up), make(s.start, s.jump, !s.up), make(s.start, s.jump + 2, s.up)];
    const isRight = (value: string) => value === answer;
    return makeQuestion({
      id: `b8sq-${index}`,
      prompt: `${s.start} ${ruleValue(s.up, s.jump)}`,
      answer,
      options: textOptions(answer, candidates, isRight, random),
      payload: {
        promptKey: `${PREFIX}.sequence.promptMatch.${s.up ? 'up' : 'down'}`,
        promptParams: { start: s.start, n: s.jump },
        visual: { kind: 'none' },
        response: 'choice',
        optionMode: 'text',
        explainKey: `${PREFIX}.sequence.explainMatch`,
      },
    });
  }
  const blank = randomIn(random, 0, s.terms.length - 1);
  const answer = s.terms[blank];
  const shown: Hidden[] = s.terms.map((term, i) => (i === blank ? null : term));
  return makeQuestion({
    id: `b8sq-${index}`,
    prompt: `${seqText(s.terms)}@${blank}`,
    answer: String(answer),
    options: numberOptions(answer, [answer + 1, answer - 1, answer + s.jump, answer - s.jump, answer + 2 * s.jump], random, { min: 0, max: 1000 }),
    payload: { promptKey: `${PREFIX}.sequence.promptMissing`, visual: { kind: 'sequence', terms: shown }, response: 'entry', optionMode: 'text', explainKey: `${PREFIX}.sequence.explainMissing` },
    grade: sameNumber(answer),
  });
};

// --- hundred board ----------------------------------------------------------------------------------

export function boardValue(row: number, col: number, reversed: boolean): number {
  return (reversed ? 9 - row : row) * 10 + col + 1;
}

export interface BoardSpec {
  reversed: boolean;
  row0: number;
  col0: number;
  rows: number;
  cols: number;
  hiddenRow: number;
  hiddenCol: number;
  answer: number;
}

export function generateBoard(difficulty: B8Difficulty, random: RandomSource): BoardSpec {
  const reversed = difficulty === 'basic' ? false : difficulty === 'intermediate' ? true : random() < 0.5;
  const rows = difficulty === 'hard' ? 2 : 3;
  const cols = difficulty === 'hard' ? 2 : 3;
  const row0 = randomIn(random, 0, 10 - rows);
  const col0 = randomIn(random, 0, 10 - cols);
  const hiddenRow = randomIn(random, 0, rows - 1);
  const hiddenCol = randomIn(random, 0, cols - 1);
  return { reversed, row0, col0, rows, cols, hiddenRow, hiddenCol, answer: boardValue(row0 + hiddenRow, col0 + hiddenCol, reversed) };
}

const boardQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number): TrainingQuestion<B8Payload> => {
  const s = generateBoard(difficulty, random);
  const rows: Hidden[][] = Array.from({ length: s.rows }, (_, r) =>
    Array.from({ length: s.cols }, (_, c) => (r === s.hiddenRow && c === s.hiddenCol ? null : boardValue(s.row0 + r, s.col0 + c, s.reversed))),
  );
  return makeQuestion({
    id: `b8bd-${index}`,
    prompt: `${s.row0},${s.col0},${s.reversed}`,
    answer: String(s.answer),
    options: numberOptions(s.answer, [s.answer + 1, s.answer - 1, s.answer + 10, s.answer - 10, s.answer + 9, s.answer - 9], random, { min: 1, max: 100 }),
    payload: {
      promptKey: `${PREFIX}.board.prompt.${s.reversed ? 'reversed' : 'normal'}`,
      visual: { kind: 'board', rows },
      response: responseFor(difficulty),
      optionMode: 'text',
      explainKey: `${PREFIX}.board.explain`,
    },
    grade: sameNumber(s.answer),
  });
};

export const NUMBERS_BUILDERS: Record<NumbersSkillId, B8Builder> = {
  b8DigitPuzzle: builderFor(digitPuzzleQuestion),
  b8DigitCompare: builderFor(digitCompareQuestion),
  b8NumberWords: builderFor(wordsQuestion),
  b8NumberLine: builderFor(lineQuestion),
  b8Sequence: builderFor(sequenceQuestion),
  b8Board: builderFor(boardQuestion),
  b8Riddle: builderFor(riddleNumberQuestion),
};

export const numbersActivities: TrainingActivityDefinition<B8Payload>[] = NUMBERS_SKILL_IDS.map((id) => createB8Activity(id, `${PREFIX}.skills.${id}`, NUMBERS_BUILDERS[id]));
