import { randomInt, randomOf } from '../utils/random';
import {
  MINUS,
  buildSession,
  levelOf,
  makeQuestion,
  numberOptions,
  padOptions,
  sentence,
  type G1Level,
  type G1Question,
  type Op,
  type Rand,
} from './common';
import type { SessionInput } from './numbersTo10';

/**
 * A03 - basic facts: make 10, adding and subtracting 0 and 1, doubles, and
 * using 5 as a stepping stone. Sums that reach 20 only appear in doubles.
 */

// --- make 10 -------------------------------------------------------------------------------------

function genMakeTen(level: G1Level, rng: Rand): G1Question {
  const known = level === 'hard' ? randomInt(rng, 0, 10) : randomInt(rng, 1, 9);
  const form: 'plus' | 'minus' = level === 'basic' ? 'plus' : rng() < 0.5 ? 'plus' : 'minus';
  const showFrame = level === 'basic' || (level === 'intermediate' && rng() < 0.5);
  const missing = 10 - known;
  const expression = form === 'plus' ? `${known} + ? = 10` : `10 ${MINUS} ${known} = ?`;
  return makeQuestion(
    't',
    {
      task: 'makeTen',
      known,
      showFrame,
      form,
      expression,
      input: level === 'basic' ? 'choice' : 'number',
      numberMax: 10,
      explanation: `${known} + ${missing} = 10`,
    },
    expression,
    level === 'basic' ? numberOptions(missing, rng, 0, 10) : padOptions(10),
  );
}

// --- zero and one -----------------------------------------------------------------------------------

function genZeroOne(level: G1Level, rng: Rand): G1Question {
  const k: 0 | 1 = rng() < 0.5 ? 0 : 1;
  const n = randomInt(rng, level === 'basic' ? 1 : 0, level === 'basic' ? 5 : 10);
  const op: Op = level === 'basic' || n < k || rng() < 0.5 ? '+' : MINUS;
  const kFirst = op === '+' && level !== 'basic' && rng() < 0.4;
  const expression = kFirst ? `${k} + ${n} = ?` : `${n} ${op} ${k} = ?`;
  const result = op === '+' ? n + k : n - k;
  return makeQuestion(
    'z',
    {
      task: 'zeroOne',
      n,
      k,
      op,
      kFirst,
      showCounters: level === 'basic',
      expression,
      input: level === 'basic' ? 'choice' : 'number',
      numberMax: 11,
      explanation: kFirst ? sentence(k, '+', n, result) : sentence(n, op, k, result),
    },
    expression,
    level === 'basic' ? numberOptions(result, rng, 0, 6) : padOptions(11),
  );
}

// --- doubles ---------------------------------------------------------------------------------------------

function genDoubles(level: G1Level, rng: Rand): G1Question {
  const kind = level === 'basic' ? 'double' : level === 'intermediate' ? randomOf(rng, ['double', 'double', 'half'] as const) : randomOf(rng, ['double', 'near', 'half'] as const);
  const n = kind === 'near' ? randomInt(rng, 1, 9) : randomInt(rng, 1, level === 'basic' ? 5 : 10);
  const expression = kind === 'double' ? `${n} + ${n} = ?` : kind === 'near' ? `${n} + ${n + 1} = ?` : `? + ? = ${n * 2}`;
  const answer = kind === 'double' ? n * 2 : kind === 'near' ? n * 2 + 1 : n;
  const explanation =
    kind === 'near' ? `${n} + ${n} = ${n * 2},  ${n} + ${n + 1} = ${n * 2 + 1}` : kind === 'half' ? `${n} + ${n} = ${n * 2}` : sentence(n, '+', n, n * 2);
  return makeQuestion(
    'd',
    {
      task: 'doubles',
      n,
      kind,
      expression,
      input: level === 'basic' ? 'choice' : 'number',
      numberMax: 20,
      explanation,
    },
    expression,
    level === 'basic' ? numberOptions(answer, rng, 2, 10) : padOptions(20),
  );
}

// --- using 5 -----------------------------------------------------------------------------------------------

function genUseFive(level: G1Level, rng: Rand): G1Question {
  const kind = level === 'basic' ? 'fiveAnd' : level === 'intermediate' ? randomOf(rng, ['fiveAnd', 'splitFive'] as const) : randomOf(rng, ['bridge', 'bridge', 'splitFive'] as const);
  let a: number;
  let b: number;
  let expression: string;
  let answer: number;
  if (kind === 'fiveAnd') {
    a = 5;
    b = randomInt(rng, 1, 5);
    answer = 5 + b;
    expression = `5 + ${b} = ?`;
  } else if (kind === 'splitFive') {
    a = randomInt(rng, 6, 10);
    b = a - 5;
    answer = b;
    expression = `${a} = 5 + ?`;
  } else {
    a = randomInt(rng, 6, 8);
    b = randomInt(rng, 1, 10 - a);
    answer = a + b;
    expression = `${a} + ${b} = ?`;
  }
  const explanation =
    kind === 'bridge' ? `${a} = 5 + ${a - 5},  5 + ${a - 5 + b} = ${answer}` : kind === 'splitFive' ? `${a} = 5 + ${b}` : sentence(5, '+', b, answer);
  return makeQuestion(
    'u',
    {
      task: 'useFive',
      kind,
      a,
      b,
      expression,
      input: level === 'basic' ? 'choice' : 'number',
      numberMax: 10,
      explanation,
    },
    expression,
    level === 'basic' ? numberOptions(answer, rng, 5, 10) : padOptions(10),
  );
}

const session = (prefix: string, generator: (level: G1Level, rng: Rand) => G1Question) =>
  (input: SessionInput, rng: Rand): G1Question[] => {
    const level = levelOf(input.difficultyId);
    return buildSession(prefix, input.count, () => generator(level, rng));
  };

export const buildMakeTenSession = session('g1t', genMakeTen);
export const buildZeroOneSession = session('g1z', genZeroOne);
export const buildDoublesSession = session('g1d2', genDoubles);
export const buildUseFiveSession = session('g1u', genUseFive);
