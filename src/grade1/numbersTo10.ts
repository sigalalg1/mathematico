import { randomInt, randomOf } from '../utils/random';
import { shuffle } from '../utils/shuffle';
import {
  buildSession,
  counterCells,
  levelOf,
  makeQuestion,
  numberOptions,
  padOptions,
  type G1Level,
  type G1Question,
  type Rand,
} from './common';

/**
 * A01 - numbers to 10: match a quantity to a number, sequence, number line,
 * composition and comparison. Each generator draws every number it shows from
 * the payload it returns, so the picture and the answer share one source.
 */

// --- match quantity and number -----------------------------------------------------

function genMatch(level: G1Level, rng: Rand): G1Question {
  const range: [number, number] = level === 'basic' ? [1, 5] : level === 'intermediate' ? [1, 10] : [0, 10];
  const n = randomInt(rng, range[0], range[1]);

  if (rng() < 0.5) {
    const layout = level === 'basic' ? 'frame' : 'scatter';
    const cells = counterCells(n, layout, rng);
    const useNumber = level === 'hard';
    return makeQuestion(
      'm',
      {
        task: 'count',
        cells,
        input: useNumber ? 'number' : 'choice',
        numberMax: 10,
        explanation: `${n}`,
      },
      `count ${n}`,
      useNumber ? padOptions(10) : numberOptions(n, rng, range[0], range[1]),
    );
  }

  // Number to quantity: pick the group that has that many.
  const others = shuffle(
    Array.from({ length: range[1] - range[0] + 1 }, (_, index) => index + range[0]).filter((value) => value !== n),
    rng,
  ).slice(0, level === 'basic' ? 2 : 3);
  return makeQuestion(
    'm',
    { task: 'pickGroup', n, input: 'choice', optionStyle: 'groups', explanation: `${n}` },
    `show ${n}`,
    shuffle([n, ...others], rng).map(String),
  );
}

// --- sequence ------------------------------------------------------------------------

function genSequence(level: G1Level, rng: Rand): G1Question {
  const descending = level !== 'basic' && rng() < 0.4;
  const step: 1 | -1 = descending ? -1 : 1;
  const length = level === 'basic' ? 4 : randomInt(rng, 2, 5);
  const low = level === 'basic' ? 1 : 0;
  const high = level === 'basic' ? 5 : 10;
  // The window lies inside [low, high]; the gap may sit anywhere, ends included, at the harder levels.
  const startValue = randomInt(rng, low, high - (length - 1));
  const values = Array.from({ length }, (_, index) => (descending ? startValue + length - 1 - index : startValue + index));
  const gapAt =
    level === 'basic'
      ? randomInt(rng, 1, length - 2)
      : length === 2
        ? randomInt(rng, 0, 1)
        : randomInt(rng, 0, length - 1);
  const answer = values[gapAt];
  const items = values.map((value, index) => (index === gapAt ? null : value));
  const useNumber = level === 'hard';
  return makeQuestion(
    's',
    {
      task: 'sequence',
      items,
      step,
      input: useNumber ? 'number' : 'choice',
      numberMax: 10,
      explanation: values.join(', '),
    },
    `sequence ${items.map((item) => item ?? '?').join(' ')}`,
    useNumber ? padOptions(10) : numberOptions(answer, rng, low, high),
  );
}

// --- number line -----------------------------------------------------------------------

function genLine(level: G1Level, rng: Rand): G1Question {
  if (level === 'basic' && rng() < 0.5) {
    // Tapping ticks is only offered on a short line, so every tick stays a comfortable touch target.
    const target = randomInt(rng, 0, 5);
    return makeQuestion(
      'l',
      { task: 'lineTap', max: 5, target, input: 'choice', explanation: `${target}` },
      `tap ${target}`,
      padOptions(5),
    );
  }
  const max = level === 'basic' ? 5 : 10;
  const marked = randomInt(rng, 0, max);
  const sparse = level === 'hard';
  const useNumber = level === 'hard';
  return makeQuestion(
    'l',
    {
      task: 'lineRead',
      max,
      marked,
      sparse,
      input: useNumber ? 'number' : 'choice',
      numberMax: 10,
      explanation: `${marked}`,
    },
    `line ${marked}`,
    useNumber ? padOptions(10) : numberOptions(marked, rng, 0, max),
  );
}

// --- composition -----------------------------------------------------------------------

function genCompose(level: G1Level, rng: Rand): G1Question {
  const whole = level === 'basic' ? randomInt(rng, 3, 5) : level === 'intermediate' ? randomInt(rng, 3, 10) : randomInt(rng, 4, 10);
  // Hard levels also allow the 0 and whole parts, the edge of composition.
  const known = level === 'hard' ? randomInt(rng, 0, whole) : randomInt(rng, 1, whole - 1);
  const missing = whole - known;
  const useNumber = level !== 'basic';
  return makeQuestion(
    'c',
    {
      task: 'compose',
      whole,
      known,
      expression: `${whole} = ${known} + ?`,
      input: useNumber ? 'number' : 'choice',
      numberMax: 10,
      explanation: `${whole} = ${known} + ${missing}`,
    },
    `${whole} = ${known} + ?`,
    useNumber ? padOptions(10) : numberOptions(missing, rng, 0, 5),
  );
}

// --- comparison -------------------------------------------------------------------------

function genCompare(level: G1Level, rng: Rand): G1Question {
  if (level === 'hard') {
    const left = randomInt(rng, 0, 10);
    const right = rng() < 0.25 ? left : randomInt(rng, 0, 10);
    return makeQuestion(
      'k',
      { task: 'compare', left, right, mode: 'sign', showCounters: false, expression: `${left} ? ${right}`, input: 'choice', explanation: `${left} ${left < right ? '<' : left > right ? '>' : '='} ${right}` },
      `${left} ? ${right}`,
      ['<', '=', '>'],
    );
  }
  const max = level === 'basic' ? 5 : 10;
  const left = randomInt(rng, level === 'basic' ? 1 : 0, max);
  let right = randomInt(rng, level === 'basic' ? 1 : 0, max);
  if (right === left) right = left === max ? left - 1 : left + 1;
  const mode = level === 'basic' ? 'bigger' : randomOf(rng, ['bigger', 'smaller'] as const);
  const showCounters = level === 'basic' || rng() < 0.5;
  return makeQuestion(
    'k',
    { task: 'compare', left, right, mode, showCounters, input: 'choice', explanation: `${Math.max(left, right)} > ${Math.min(left, right)}` },
    `${mode} ${left} ${right}`,
    shuffle([left, right], rng).map(String),
  );
}

// --- activities -----------------------------------------------------------------------------

export type SessionInput = { difficultyId: string | null; count: number };

const session = (prefix: string, generator: (level: G1Level, rng: Rand) => G1Question) =>
  (input: SessionInput, rng: Rand): G1Question[] => {
    const level = levelOf(input.difficultyId);
    return buildSession(prefix, input.count, () => generator(level, rng));
  };

export const buildMatchSession = session('g1m', genMatch);
export const buildSequenceSession = session('g1s', genSequence);
export const buildLineSession = session('g1l', genLine);
export const buildComposeSession = session('g1c', genCompose);
export const buildCompareSession = session('g1k', genCompare);
