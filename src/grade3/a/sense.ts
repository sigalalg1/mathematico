import { builderFor, createG3Activity, entryOr, makeQuestion, MINUS, numericQuestion, pick, randomInt, shuffledOptions, type G3Builder, type RandomSource } from './common';
import { roundTo } from './rounding';
import type { G3Difficulty } from './types';

/**
 * C12 - calculation and number sense: relations between exercises (from 38 + 27 = 65 to 38 + 28), mental strategies
 * (compensating with a round number, completing to a round number) and estimation by rounding. Needs verification:
 * the exact set of strategies Grade 3 teaches, and whether multiplication relations belong here (kept to the tables).
 */

type Sign = '+' | '−' | '×' | '÷';

export interface Expr {
  x: number;
  op: Sign;
  y: number;
}

export function evalExpr({ x, op, y }: Expr): number {
  return op === '+' ? x + y : op === '−' ? x - y : op === '×' ? x * y : x / y;
}

export const showExpr = ({ x, op, y }: Expr): string => `${x} ${op} ${y}`;

// --- relations between exercises ---------------------------------------------------------------------------------------------------

export type RelationKind =
  | 'addPlusOne' | 'addTenMore' | 'addSwap' | 'addInverse' | 'addDouble'
  | 'subPlusOne' | 'subSameDiff' | 'subInverse'
  | 'mulNext' | 'mulSwap' | 'mulDivide' | 'mulDouble';

export interface RelationSpec {
  kind: RelationKind;
  given: Expr;
  ask: Expr;
  answer: number;
}

const KINDS: Record<G3Difficulty, RelationKind[]> = {
  basic: ['addPlusOne', 'addSwap', 'addInverse', 'subPlusOne'],
  intermediate: ['addPlusOne', 'addTenMore', 'addInverse', 'subPlusOne', 'subInverse', 'mulNext', 'mulSwap'],
  hard: ['addTenMore', 'addDouble', 'subSameDiff', 'subInverse', 'mulNext', 'mulDivide', 'mulDouble', 'addInverse'],
};

export function generateRelation(difficulty: G3Difficulty, random: RandomSource): RelationSpec {
  const kind = pick(random, KINDS[difficulty]);
  const big = difficulty === 'basic' ? { lo: 12, hi: 69 } : difficulty === 'intermediate' ? { lo: 120, hi: 640 } : random() < 0.5 ? { lo: 120, hi: 640 } : { lo: 1200, hi: 2400 };
  const draw = (): number => randomInt(random, big.lo, big.hi);
  if (kind.startsWith('mul')) {
    const a = randomInt(random, 3, 9);
    let b = randomInt(random, 3, 9);
    if (b === a) b = a === 9 ? 8 : a + 1; // the swapped exercise must look different
    const given: Expr = { x: a, op: '×', y: b };
    const p = a * b;
    if (kind === 'mulNext') {
      const up = random() < 0.5 || b === 3;
      const ask: Expr = { x: a, op: '×', y: up ? b + 1 : b - 1 };
      return { kind, given, ask, answer: evalExpr(ask) };
    }
    if (kind === 'mulSwap') return { kind, given, ask: { x: b, op: '×', y: a }, answer: p };
    if (kind === 'mulDivide') return { kind, given, ask: { x: p, op: '÷', y: a }, answer: b };
    const ask: Expr = { x: 2 * a, op: '×', y: b };
    return { kind, given, ask, answer: evalExpr(ask) };
  }
  if (kind.startsWith('add')) {
    const a = draw();
    let b = draw();
    if (b === a) b += 1;
    const given: Expr = { x: a, op: '+', y: b };
    const c = a + b;
    if (kind === 'addPlusOne') {
      const which = pick(random, ['b+', 'b-', 'a+'] as const);
      const ask: Expr = which === 'b+' ? { x: a, op: '+', y: b + 1 } : which === 'b-' ? { x: a, op: '+', y: b - 1 } : { x: a + 1, op: '+', y: b };
      return { kind, given, ask, answer: evalExpr(ask) };
    }
    if (kind === 'addTenMore') {
      const unit = difficulty === 'hard' && big.lo > 1000 ? 100 : 10;
      const ask: Expr = random() < 0.5 ? { x: a + unit, op: '+', y: b } : { x: a, op: '+', y: b + unit };
      return { kind, given, ask, answer: evalExpr(ask) };
    }
    if (kind === 'addSwap') return { kind, given, ask: { x: b, op: '+', y: a }, answer: c };
    if (kind === 'addInverse') {
      const ask: Expr = random() < 0.5 ? { x: c, op: '−', y: a } : { x: c, op: '−', y: b };
      return { kind, given, ask, answer: evalExpr(ask) };
    }
    const ask: Expr = { x: 2 * a, op: '+', y: 2 * b };
    return { kind: 'addDouble', given, ask, answer: evalExpr(ask) };
  }
  const b = draw();
  const r = draw();
  const a = b + r;
  const given: Expr = { x: a, op: '−', y: b };
  if (kind === 'subPlusOne') {
    const ask: Expr = pick(random, [{ x: a + 1, op: '−', y: b }, { x: a, op: '−', y: b + 1 }, { x: a - 1, op: '−', y: b }] as Expr[]);
    return { kind, given, ask, answer: evalExpr(ask) };
  }
  if (kind === 'subSameDiff') {
    const unit = big.lo > 1000 ? 100 : 10;
    const ask: Expr = { x: a + unit, op: '−', y: b + unit };
    return { kind, given, ask, answer: r };
  }
  const ask: Expr = random() < 0.5 ? { x: r, op: '+', y: b } : { x: a, op: '−', y: r };
  return { kind: 'subInverse', given, ask, answer: evalExpr(ask) };
}

export function assertSoundRelation(spec: RelationSpec): void {
  const { given, ask, answer } = spec;
  if (!Number.isInteger(evalExpr(given)) || evalExpr(ask) !== answer) throw new Error('relation: wrong answer');
  if (answer < 1 || answer > 100000) throw new Error('relation: out of range');
  if (given.op === '−' && given.x <= given.y) throw new Error('relation: bad given');
  if (ask.op === '−' && ask.x <= ask.y) throw new Error('relation: bad ask');
  if (showExpr(given) === showExpr(ask)) throw new Error('relation: the same exercise');
}

export const relationsBuilder: G3Builder = builderFor((difficulty, random, index) => {
  const spec = generateRelation(difficulty, random);
  assertSoundRelation(spec);
  const { given, ask, answer } = spec;
  const value = evalExpr(given);
  return numericQuestion({
    id: `g3rel-${index}`,
    prompt: `${showExpr(given)} = ${value} ; ${showExpr(ask)}`,
    answer,
    wrong: [answer + 1, answer - 1, answer + 10, answer - 10, value, value + 1, value - 1, answer + 100, answer - 100],
    range: { min: 0, max: 100000 },
    random,
    payload: {
      promptKey: 'grade3A.sense.prompt.relation',
      math: `${showExpr(given)} = ${value}`,
      math2: `${showExpr(ask)} = ?`,
      visual: { kind: 'none' },
      response: entryOr(difficulty, 'hard'),
      explainKey: `grade3A.sense.explain.${spec.kind}`,
    },
  });
});

// --- mental strategies ------------------------------------------------------------------------------------------------------------------

/** Evaluates a chain of + and − such as "400 + 47 − 2" (the options of a strategy question). */
export function evalChain(text: string): number {
  const tokens = text.split(' ');
  let total = Number(tokens[0]);
  for (let i = 1; i < tokens.length; i += 2) total = tokens[i] === '+' ? total + Number(tokens[i + 1]) : total - Number(tokens[i + 1]);
  return total;
}

export type StrategyKind = 'helper' | 'result' | 'complete';

export interface StrategySpec {
  kind: StrategyKind;
  /** helper / result: the exercise `a op b` where one number is just under or over a round number. */
  a: number;
  op: '+' | '−';
  b: number;
  /** The round number the near number is moved to, and the gap (signed: round - near). */
  round: number;
  gap: number;
  /** Which operand is the near one. */
  near: 'a' | 'b';
  /** complete: a + ? = target. */
  target: number;
  answer: number;
}

function nearRound(difficulty: G3Difficulty, random: RandomSource): { round: number; near: number } {
  const unit = difficulty === 'basic' ? 10 : difficulty === 'intermediate' ? 100 : pick(random, [100, 1000]);
  const round = unit * randomInt(random, unit === 10 ? 3 : unit === 100 ? 3 : 2, unit === 10 ? 9 : unit === 100 ? 9 : 8);
  const gap = randomInt(random, 1, 3);
  return { round, near: random() < 0.5 ? round - gap : round + gap };
}

export function generateStrategy(difficulty: G3Difficulty, random: RandomSource): StrategySpec {
  const kind: StrategyKind = difficulty === 'basic' ? pick(random, ['helper', 'helper', 'complete'] as const) : difficulty === 'intermediate' ? pick(random, ['helper', 'result', 'complete'] as const) : pick(random, ['result', 'result', 'helper', 'complete'] as const);
  if (kind === 'complete') {
    const target = difficulty === 'basic' ? 100 : difficulty === 'intermediate' ? 1000 : pick(random, [1000, 10000]);
    const step = target === 100 ? 1 : target === 1000 ? (difficulty === 'intermediate' ? 10 : 1) : 100;
    const a = target - step * randomInt(random, 1, Math.floor((target * 0.9) / step));
    return { kind, a, op: '+', b: 0, round: target, gap: 0, near: 'a', target, answer: target - a };
  }
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const { round, near } = nearRound(difficulty, random);
    const other = difficulty === 'basic' ? randomInt(random, 11, 69) : difficulty === 'intermediate' ? randomInt(random, 21, 380) : randomInt(random, 120, 2400);
    const op = random() < 0.65 ? '+' : MINUS;
    // subtraction: the near number is the subtrahend (503 - 198) or the minuend is large (a - b with b near)
    const spec: StrategySpec =
      op === '+'
        ? random() < 0.5
          ? { kind, a: near, op, b: other, round, gap: round - near, near: 'a', target: 0, answer: near + other }
          : { kind, a: other, op, b: near, round, gap: round - near, near: 'b', target: 0, answer: other + near }
        : { kind, a: other + near + randomInt(random, 10, 99), op, b: near, round, gap: round - near, near: 'b', target: 0, answer: 0 };
    if (op === MINUS) spec.answer = spec.a - spec.b;
    if (spec.gap === 0 || spec.answer < 1 || spec.answer > 10000 || spec.a > 10000) continue;
    return spec;
  }
  return { kind: 'result', a: 398, op: '+', b: 47, round: 400, gap: 2, near: 'a', target: 0, answer: 445 };
}

export function assertSoundStrategy(spec: StrategySpec): void {
  if (spec.kind === 'complete') {
    if (spec.a + spec.answer !== spec.target || spec.answer < 1) throw new Error('strategy: wrong completion');
    return;
  }
  const value = spec.op === '+' ? spec.a + spec.b : spec.a - spec.b;
  if (value !== spec.answer || value < 1) throw new Error('strategy: wrong result');
  const nearValue = spec.near === 'a' ? spec.a : spec.b;
  if (spec.round - nearValue !== spec.gap || Math.abs(spec.gap) > 3 || spec.gap === 0) throw new Error('strategy: the near number is not close to the round number');
}

/** The helper exercise written with the round number, and slips that change the value. */
export function helperOptions(spec: StrategySpec): { right: string; wrong: string[] } {
  const { a, b, op, round, gap } = spec;
  const g = Math.abs(gap);
  // value = base op (round -+ gap): moving near -> round changes the value by `gap`; compensate the other way
  const stays = (n: number, operand: 'a' | 'b'): string => {
    if (operand === 'a') return `${round} ${op} ${n}`;
    return `${n} ${op} ${round}`;
  };
  const other = spec.near === 'a' ? b : a;
  const base = stays(other, spec.near);
  // adding: near + other = round + other - gap ; subtracting near: other - near = other - round + gap
  const sign = op === '+' ? (gap > 0 ? '−' : '+') : gap > 0 ? '+' : '−';
  const flip = sign === '+' ? '−' : '+';
  const right = `${base} ${sign} ${g}`;
  const wrong = [`${base} ${flip} ${g}`, `${base} ${sign} ${g * 2}`, `${base} ${flip} ${g * 2}`];
  return { right, wrong };
}

export const strategyBuilder: G3Builder = builderFor((difficulty, random, index) => {
  const spec = generateStrategy(difficulty, random);
  assertSoundStrategy(spec);
  if (spec.kind === 'complete') {
    return numericQuestion({
      id: `g3str-${index}`,
      prompt: `${spec.a} + ? = ${spec.target}`,
      answer: spec.answer,
      wrong: [spec.answer + 1, spec.answer - 1, spec.answer + 10, spec.answer - 10, spec.target - spec.a + 100, spec.a],
      range: { min: 0, max: spec.target },
      random,
      payload: { promptKey: 'grade3A.sense.prompt.complete', math: `${spec.a} + ? = ${spec.target}`, visual: { kind: 'none' }, response: entryOr(difficulty, 'hard'), explainKey: 'grade3A.sense.explain.complete' },
    });
  }
  if (spec.kind === 'helper') {
    const { right, wrong } = helperOptions(spec);
    return makeQuestion({
      id: `g3str-${index}`,
      prompt: `${spec.a} ${spec.op} ${spec.b}`,
      answer: right,
      options: shuffledOptions(right, wrong, random),
      payload: { promptKey: 'grade3A.sense.prompt.helper', math: `${spec.a} ${spec.op} ${spec.b}`, visual: { kind: 'none' }, response: 'choice', optionStyle: 'order', explainKey: 'grade3A.sense.explain.helper' },
    });
  }
  const { answer } = spec;
  return numericQuestion({
    id: `g3str-${index}`,
    prompt: `${spec.a} ${spec.op} ${spec.b}`,
    answer,
    wrong: [answer + spec.gap * 2, answer - spec.gap, answer + 10, answer - 10, answer + 100, answer - 100, answer + 1, answer - 1],
    range: { min: 0, max: 10000 },
    random,
    payload: {
      promptKey: 'grade3A.sense.prompt.strategy',
      math: `${spec.a} ${spec.op} ${spec.b} = ?`,
      visual: { kind: 'none' },
      response: entryOr(difficulty, 'hard'),
      explainKey: 'grade3A.sense.explain.compensate',
      explainParams: { round: spec.round },
    },
  });
});

// --- estimation -------------------------------------------------------------------------------------------------------------------------

export type EstimateKind = 'estimate' | 'reasonable' | 'moreLess';

export interface EstimateSpec {
  kind: EstimateKind;
  a: number;
  op: '+' | '−';
  b: number;
  /** The unit both numbers are rounded to: 10, 100 or 1000. */
  unit: number;
  exact: number;
  estimate: number;
  /** moreLess: the number compared with. */
  threshold: number;
  answer: string;
}

export function generateEstimate(difficulty: G3Difficulty, random: RandomSource): EstimateSpec {
  const kind: EstimateKind = difficulty === 'basic' ? pick(random, ['estimate', 'estimate', 'reasonable'] as const) : pick(random, ['estimate', 'reasonable', 'moreLess'] as const);
  for (let attempt = 0; attempt < 600; attempt += 1) {
    const unit = difficulty === 'basic' ? 10 : difficulty === 'intermediate' ? 100 : pick(random, [100, 1000, 1000]);
    const lo = unit === 10 ? 12 : unit === 100 ? 120 : 1200;
    const hi = unit === 10 ? 89 : unit === 100 ? 899 : 8999;
    const op = random() < 0.6 ? '+' : MINUS;
    const a = randomInt(random, lo, hi);
    const b = randomInt(random, lo, hi);
    if (a % unit === 0 || b % unit === 0) continue; // a number to round
    if (op === MINUS && a <= b) continue;
    const exact = op === '+' ? a + b : a - b;
    const estimate = op === '+' ? roundTo(a, unit) + roundTo(b, unit) : roundTo(a, unit) - roundTo(b, unit);
    if (estimate < unit || exact > 10000 || estimate > 10000) continue;
    if (kind === 'estimate') return { kind, a, op, b, unit, exact, estimate, threshold: 0, answer: String(estimate) };
    if (kind === 'reasonable') return { kind, a, op, b, unit, exact, estimate, threshold: 0, answer: String(exact) };
    const threshold = estimate + (random() < 0.5 ? 2 : -2) * unit;
    if (threshold < unit) continue;
    return { kind, a, op, b, unit, exact, estimate, threshold, answer: exact > threshold ? 'yes' : 'no' };
  }
  return { kind: 'estimate', a: 387, op: '+', b: 212, unit: 100, exact: 599, estimate: 600, threshold: 0, answer: '600' };
}

export function assertSoundEstimate(spec: EstimateSpec): void {
  const value = spec.op === '+' ? spec.a + spec.b : spec.a - spec.b;
  if (value !== spec.exact) throw new Error('estimate: wrong exact value');
  const rounded = spec.op === '+' ? roundTo(spec.a, spec.unit) + roundTo(spec.b, spec.unit) : roundTo(spec.a, spec.unit) - roundTo(spec.b, spec.unit);
  if (rounded !== spec.estimate) throw new Error('estimate: wrong estimate');
  if (Math.abs(spec.exact - spec.estimate) > spec.unit) throw new Error('estimate: too far from the exact value');
  if (spec.kind === 'moreLess' && (spec.answer === 'yes') !== spec.exact > spec.threshold) throw new Error('estimate: wrong comparison');
  if (spec.kind === 'moreLess' && Math.abs(spec.exact - spec.threshold) <= spec.unit / 2) throw new Error('estimate: the estimate must decide the comparison');
}

export const estimateBuilder: G3Builder = builderFor((difficulty, random, index) => {
  const spec = generateEstimate(difficulty, random);
  assertSoundEstimate(spec);
  const { a, op, b, unit, exact, estimate } = spec;
  const math = `${a} ${op} ${b}`;
  const unitWord = `i18n:grade3A.sense.unit.${unit}`;
  if (spec.kind === 'moreLess') {
    return makeQuestion({
      id: `g3est-${index}`,
      prompt: `${math} ? ${spec.threshold}`,
      answer: spec.answer,
      options: ['yes', 'no'],
      payload: { promptKey: 'grade3A.sense.prompt.moreLess', promptParams: { threshold: spec.threshold }, math, visual: { kind: 'none' }, response: 'choice', optionStyle: 'yesno', explainKey: 'grade3A.sense.explain.moreLess', explainParams: { unit: unitWord } },
    });
  }
  if (spec.kind === 'reasonable') {
    const wrong = [2, -2, 3, -3, 5].map((k) => exact + k * unit).filter((value) => value > 0 && value <= 99999 && Math.abs(value - estimate) >= unit);
    return makeQuestion({
      id: `g3est-${index}`,
      prompt: `${math} reasonable`,
      answer: String(exact),
      options: shuffledOptions(String(exact), wrong.slice(0, 3).map(String), random),
      payload: { promptKey: 'grade3A.sense.prompt.reasonable', math, visual: { kind: 'none' }, response: 'choice', optionStyle: 'text', explainKey: 'grade3A.sense.explain.reasonable', explainParams: { unit: unitWord } },
    });
  }
  return numericQuestion({
    id: `g3est-${index}`,
    prompt: `${math} estimate`,
    answer: estimate,
    wrong: [exact, estimate + unit, estimate - unit, op === '+' ? roundTo(a, unit) : roundTo(a, unit) + roundTo(b, unit), Math.floor(a / unit) * unit + Math.floor(b / unit) * unit, estimate + 10 * unit],
    range: { min: 0, max: 20000 },
    random,
    payload: { promptKey: 'grade3A.sense.prompt.estimate', promptParams: { unit: unitWord }, math, visual: { kind: 'none' }, response: entryOr(difficulty, 'hard'), explainKey: 'grade3A.sense.explain.estimate', explainParams: { unit: unitWord } },
  });
});

export const SENSE_SKILLS = ['g3Relations', 'g3Strategy', 'g3Estimate'] as const;
export const SENSE_BUILDERS = { g3Relations: relationsBuilder, g3Strategy: strategyBuilder, g3Estimate: estimateBuilder };
export const senseActivities = SENSE_SKILLS.map((id) => createG3Activity(id, `grade3A.sense.skills.${id}`, SENSE_BUILDERS[id]));
