import { randomInt, randomOf } from '../utils/random';
import { shuffle } from '../utils/shuffle';
import {
  ARITHMETIC_FACTS_TO_20,
  generateArithmeticExpression,
  type ArithmeticExpression,
} from '../data/games/arithmeticFluencyData';
import {
  MINUS,
  buildSession,
  evaluate,
  familyEquations,
  familyLines,
  levelOf,
  makeQuestion,
  numberOptions,
  padOptions,
  sentence,
  type G1Level,
  type G1Payload,
  type G1Question,
  type Op,
  type Rand,
} from './common';
import type { SessionInput } from './numbersTo10';

/**
 * A02 - add and subtract to 10: the meaning of the operations, whole and
 * parts, fact families, drawing and number-line solving, and a plain facts
 * drill. Nothing here ever asks for a negative result.
 */

const maxFor = (level: G1Level) => (level === 'basic' ? 5 : 10);

/** `a op b` with operands chosen so the result stays in `0..max` (and, below `hard`, above 0). */
function pickOperands(level: G1Level, rng: Rand): { a: number; op: Op; b: number } {
  const max = maxFor(level);
  const op: Op = rng() < 0.5 ? '+' : MINUS;
  if (op === '+') {
    const a = randomInt(rng, level === 'hard' ? 0 : 1, max - 1);
    return { a, op, b: randomInt(rng, 1, max - a) };
  }
  const a = randomInt(rng, 2, max);
  return { a, op, b: randomInt(rng, 1, level === 'hard' ? a : a - 1) };
}

// --- meaning of the operations --------------------------------------------------------

function genStory(level: G1Level, rng: Rand): G1Question {
  const { a: start, op, b: change } = pickOperands(level, rng);
  const result = evaluate(start, op, change);
  const answer = sentence(start, op, change, result);

  const candidates: string[] = [];
  const flipped: Op = op === '+' ? MINUS : '+';
  const tryAdd = (left: number, o: Op, right: number) => {
    if (left < 0 || right < 0) return;
    if (o === MINUS && right > left) return;
    const text = sentence(left, o, right, evaluate(left, o, right));
    if (text !== answer && !candidates.includes(text)) candidates.push(text);
  };
  tryAdd(start, flipped, change);
  tryAdd(start + 1, op, change);
  tryAdd(start, op, change + 1);
  tryAdd(start - 1, op, change);
  tryAdd(start, op, change - 1);
  tryAdd(change, flipped, start);
  const picked = [candidates[0], ...shuffle(candidates.slice(1), rng)].slice(0, level === 'basic' ? 2 : 3);

  return makeQuestion(
    'st',
    { task: 'story', start, change, op, input: 'choice', explanation: answer },
    `story ${start} ${op} ${change}`,
    shuffle([answer, ...picked], rng),
  );
}

// --- whole and parts --------------------------------------------------------------------

function genParts(level: G1Level, rng: Rand): G1Question {
  const max = maxFor(level);
  const whole = randomInt(rng, 3, max);
  const a = level === 'hard' ? randomInt(rng, 0, whole) : randomInt(rng, 1, whole - 1);
  const b = whole - a;
  const unknown = randomOf(rng, ['whole', 'a', 'b'] as const);
  const payload: G1Payload = {
    task: 'parts',
    whole: unknown === 'whole' ? null : whole,
    a: unknown === 'a' ? null : a,
    b: unknown === 'b' ? null : b,
    showCounters: level === 'basic',
    input: level === 'basic' ? 'choice' : 'number',
    numberMax: 10,
    explanation: `${a} + ${b} = ${whole}`,
  };
  const answer = unknown === 'whole' ? whole : unknown === 'a' ? a : b;
  return makeQuestion(
    'p',
    payload,
    `parts ${payload.task === 'parts' ? [payload.whole ?? '?', payload.a ?? '?', payload.b ?? '?'].join(' ') : ''}`,
    level === 'basic' ? numberOptions(answer, rng, 1, max) : padOptions(10),
  );
}

// --- fact families -------------------------------------------------------------------------

function randomTrio(level: G1Level, rng: Rand, distinct: boolean): [number, number, number] {
  const max = maxFor(level);
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const a = randomInt(rng, 1, max - 1);
    const b = randomInt(rng, 1, max - a);
    if (!distinct || a !== b) return [a, b, a + b];
  }
  return [2, 3, 5];
}

function genFamily(level: G1Level, rng: Rand): G1Question {
  const wantsOdd = level !== 'basic' && rng() < 0.35;
  if (wantsOdd) {
    const trio = randomTrio(level, rng, true);
    const members = [...new Set(familyLines(trio, null))];
    let stranger = '';
    for (let attempt = 0; attempt < 50 && !stranger; attempt += 1) {
      const other = randomTrio(level, rng, false);
      const text = sentence(other[0], '+', other[1], other[2]);
      if (!members.includes(text)) stranger = text;
    }
    const equations = shuffle([...shuffle(members, rng).slice(0, 3), stranger], rng);
    return makeQuestion(
      'f',
      { task: 'familyOdd', trio, equations, input: 'choice', explanation: members.join('   ') },
      `family ${trio.join(' ')} odd`,
      equations,
    );
  }
  const trio = randomTrio(level, rng, false);
  const slot = randomInt(rng, 0, 11);
  const answer = Number(
    String(familyEquations(trio)[Math.floor(slot / 3)][slot % 3 === 0 ? 0 : slot % 3 === 1 ? 2 : 3]),
  );
  return makeQuestion(
    'f',
    { task: 'family', trio, slot, input: level === 'basic' ? 'choice' : 'number', numberMax: 10, explanation: familyLines(trio, null)[Math.floor(slot / 3)] },
    `family ${trio.join(' ')} slot ${slot}`,
    level === 'basic' ? numberOptions(answer, rng, 1, 5) : padOptions(10),
  );
}

// --- drawing and number line ---------------------------------------------------------------

function genDraw(level: G1Level, rng: Rand): G1Question {
  const { a, op, b } = pickOperands(level, rng);
  const result = evaluate(a, op, b);
  return makeQuestion(
    'd',
    { task: 'draw', a, b, op, expression: `${a} ${op} ${b} = ?`, input: level === 'basic' ? 'choice' : 'number', numberMax: 10, explanation: sentence(a, op, b, result) },
    `${a} ${op} ${b}`,
    level === 'basic' ? numberOptions(result, rng, 0, 5) : padOptions(10),
  );
}

function genLineSolve(level: G1Level, rng: Rand): G1Question {
  const { a, op, b } = pickOperands(level, rng);
  const result = evaluate(a, op, b);
  return makeQuestion(
    'j',
    { task: 'lineSolve', a, b, op, expression: `${a} ${op} ${b} = ?`, input: level === 'basic' ? 'choice' : 'number', numberMax: 10, explanation: sentence(a, op, b, result) },
    `${a} ${op} ${b}`,
    level === 'basic' ? numberOptions(result, rng, 0, 5) : padOptions(10),
  );
}

// --- facts drill: the Grade 2 facts-to-20 generator, re-ranged for Grade 1 ----------------------

/**
 * Draws from the Grade 2 `facts-to-20` generator (basic level: everything stays
 * inside one ten) and keeps it inside the Grade 1 range: within 5 at the first
 * level, within 10 beyond. The Grade 2 module is only imported, never changed.
 */
export function gradeOneFact(level: G1Level, rng: Rand): ArithmeticExpression {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const expression = generateArithmeticExpression(ARITHMETIC_FACTS_TO_20, 'basic', rng);
    if (expression.left > 10 || expression.right > 10 || expression.answer > 10) continue;
    if (level === 'basic' && (expression.left > 5 || expression.right > 5 || expression.answer > 5)) continue;
    return expression;
  }
  return { left: 2, right: 1, operator: '+', answer: 3 };
}

export function factExpression(left: number, op: Op, right: number, missing: 'result' | 'left' | 'right'): string {
  const result = evaluate(left, op, right);
  const l = missing === 'left' ? '?' : String(left);
  const r = missing === 'right' ? '?' : String(right);
  const res = missing === 'result' ? '?' : String(result);
  return `${l} ${op} ${r} = ${res}`;
}

function genFacts(level: G1Level, rng: Rand): G1Question {
  const fact = gradeOneFact(level, rng);
  const op: Op = fact.operator === '+' ? '+' : MINUS;
  const missing = level === 'hard' ? randomOf(rng, ['left', 'right'] as const) : 'result';
  const answer = missing === 'result' ? fact.answer : missing === 'left' ? fact.left : fact.right;
  const expression = factExpression(fact.left, op, fact.right, missing);
  return makeQuestion(
    'a',
    {
      task: 'fact',
      left: fact.left,
      right: fact.right,
      op,
      missing,
      expression,
      input: level === 'basic' ? 'choice' : 'number',
      numberMax: 10,
      explanation: sentence(fact.left, op, fact.right, fact.answer),
    },
    expression,
    level === 'basic' ? numberOptions(answer, rng, 0, 5) : padOptions(10),
  );
}

// --- sessions ----------------------------------------------------------------------------------

const session = (prefix: string, generator: (level: G1Level, rng: Rand) => G1Question) =>
  (input: SessionInput, rng: Rand): G1Question[] => {
    const level = levelOf(input.difficultyId);
    return buildSession(prefix, input.count, () => generator(level, rng));
  };

export const buildStorySession = session('g1st', genStory);
export const buildPartsSession = session('g1p', genParts);
export const buildFamilySession = session('g1f', genFamily);
export const buildDrawSession = session('g1d', genDraw);
export const buildLineSolveSession = session('g1j', genLineSolve);
export const buildFactsSession = session('g1a', genFacts);
