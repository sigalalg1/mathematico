import { builderFor, createG2Activity, MINUS, numericQuestion, pick, randomInt, type G2Builder, type RandomSource } from './common';
import type { G2Difficulty, G2Operator } from './types';

/**
 * B01 - add and subtract to 20 (Grade 2 review and extension of Grade 1): missing-number equations and doubles.
 * Levels: basic keeps inside a ten, intermediate/hard cross the ten. Every claim a level makes is re-checked by
 * `assertSoundMissing` / `assertSoundDouble` on every generated problem.
 */

export type AddSub20SkillId = 'g2MissingTo20' | 'g2Doubles20';
export const ADD_SUB_20_SKILL_IDS: AddSub20SkillId[] = ['g2MissingTo20', 'g2Doubles20'];

const PREFIX = 'grade2A.addSub20';
const MAX = 20;

export type MissingUnknown = 'first' | 'second' | 'result';

export interface MissingProblem {
  op: G2Operator;
  a: number;
  b: number;
  result: number;
  unknown: MissingUnknown;
  answer: number;
}

/** True when the calculation passes through 10 (a carry for +, a borrow for -). */
export function crossesTen(op: G2Operator, a: number, b: number): boolean {
  return op === '+' ? a < 10 && a + b > 10 : a > 10 && a - b < 10;
}

export function missingExpression(p: MissingProblem): string {
  const a = p.unknown === 'first' ? '?' : String(p.a);
  const b = p.unknown === 'second' ? '?' : String(p.b);
  const c = p.unknown === 'result' ? '?' : String(p.result);
  return `${a} ${p.op} ${b} = ${c}`;
}

function build(op: G2Operator, a: number, b: number, unknown: MissingUnknown): MissingProblem {
  const result = op === '+' ? a + b : a - b;
  const answer = unknown === 'first' ? a : unknown === 'second' ? b : result;
  return { op, a, b, result, unknown, answer };
}

export function assertSoundMissing(p: MissingProblem, difficulty: G2Difficulty): void {
  const { a, b, result, op } = p;
  for (const value of [a, b, result]) {
    if (!Number.isInteger(value) || value < 0 || value > MAX) throw new Error(`addSub20: ${value} is outside 0..${MAX}`);
  }
  if (a < 1 || b < 1) throw new Error('addSub20: operands start at 1');
  if (op === '+' ? a + b !== result : a - b !== result) throw new Error('addSub20: wrong result');
  if (difficulty === 'basic' && crossesTen(op, a, b)) throw new Error('addSub20: basic must not cross ten');
  if (difficulty !== 'basic' && !crossesTen(op, a, b)) throw new Error('addSub20: this level always crosses ten');
  if (difficulty === 'basic' && p.unknown === 'result') throw new Error('addSub20: a missing number is never the result at basic');
}

/** Draws operands until the ten-crossing rule of the level holds (bounded, then a fixed fallback). */
export function generateMissing(difficulty: G2Difficulty, random: RandomSource): MissingProblem {
  const forms: Array<{ op: G2Operator; unknown: MissingUnknown }> =
    difficulty === 'basic'
      ? [
          { op: '+', unknown: 'second' },
          { op: '+', unknown: 'first' },
          { op: MINUS, unknown: 'second' },
        ]
      : [
          { op: '+', unknown: 'second' },
          { op: '+', unknown: 'first' },
          { op: MINUS, unknown: 'second' },
          { op: MINUS, unknown: 'first' },
        ];
  const form = pick(random, forms);
  const wantCross = difficulty !== 'basic';
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const a = randomInt(random, form.op === '+' ? 2 : 3, 19);
    const b = randomInt(random, 2, 9);
    const result = form.op === '+' ? a + b : a - b;
    if (result < 1 || result > MAX) continue;
    if (crossesTen(form.op, a, b) !== wantCross) continue;
    return build(form.op, a, b, form.unknown);
  }
  return wantCross ? build(form.op, form.op === '+' ? 8 : 13, form.op === '+' ? 5 : 6, form.unknown) : build(form.op, form.op === '+' ? 3 : 9, form.op === '+' ? 4 : 4, form.unknown);
}

const missingBuilder = builderFor((difficulty, random, index) => {
  const p = generateMissing(difficulty, random);
  assertSoundMissing(p, difficulty);
  const expression = missingExpression(p);
  const wrong =
    p.unknown === 'result'
      ? []
      : [p.answer + 1, p.answer - 1, p.answer + 2, p.answer - 2, p.unknown === 'second' ? p.result : p.a, p.op === '+' ? p.a + p.b : p.a - p.b];
  return numericQuestion({
    id: `g2miss-${index}`,
    prompt: expression,
    answer: p.answer,
    wrong,
    range: { min: 0, max: MAX },
    random,
    payload: {
      promptKey: `${PREFIX}.prompt.missing`,
      math: expression,
      visual: { kind: 'none' },
      response: difficulty === 'hard' ? 'entry' : 'choice',
      explainKey: `${PREFIX}.explain.${p.op === '+' ? 'missingAdd' : 'missingSub'}`,
      explainParams: { a: p.a, b: p.b, c: p.result },
    },
  });
});

// --- doubles -------------------------------------------------------------------------------------------------------

export type DoubleKind = 'double' | 'half' | 'near';

export interface DoubleProblem {
  kind: DoubleKind;
  a: number;
  b: number;
  sum: number;
  answer: number;
}

export function assertSoundDouble(p: DoubleProblem, difficulty: G2Difficulty): void {
  if (p.a + p.b !== p.sum || p.sum > MAX || p.a < 1 || p.b < 1) throw new Error('doubles: bad sum');
  if (p.kind === 'double' && p.a !== p.b) throw new Error('doubles: a double has equal addends');
  if (p.kind === 'half' && (p.a !== p.b || p.answer !== p.a)) throw new Error('doubles: a half is the shared addend');
  if (p.kind === 'near' && Math.abs(p.a - p.b) !== 1) throw new Error('doubles: near doubles differ by 1');
  if (difficulty === 'basic' && p.kind !== 'double') throw new Error('doubles: basic is doubles only');
  if (difficulty === 'intermediate' && p.kind === 'near') throw new Error('doubles: near doubles are hard');
}

export function generateDouble(difficulty: G2Difficulty, random: RandomSource): DoubleProblem {
  const kind: DoubleKind = difficulty === 'basic' ? 'double' : difficulty === 'intermediate' ? pick(random, ['double', 'half'] as const) : pick(random, ['double', 'half', 'near', 'near'] as const);
  if (kind === 'near') {
    const small = randomInt(random, 3, 9);
    const [a, b] = random() < 0.5 ? [small, small + 1] : [small + 1, small];
    return { kind, a, b, sum: a + b, answer: a + b };
  }
  const n = randomInt(random, difficulty === 'basic' ? 1 : 2, 10);
  return { kind, a: n, b: n, sum: 2 * n, answer: kind === 'half' ? n : 2 * n };
}

const doublesBuilder = builderFor((difficulty, random, index) => {
  const p = generateDouble(difficulty, random);
  assertSoundDouble(p, difficulty);
  const expression = p.kind === 'half' ? `? + ? = ${p.sum}` : `${p.a} + ${p.b} = ?`;
  const small = Math.min(p.a, p.b);
  return numericQuestion({
    id: `g2dbl-${index}`,
    prompt: expression,
    answer: p.answer,
    wrong:
      p.kind === 'half'
        ? [p.answer + 1, p.answer - 1, p.sum, p.sum - 2, p.answer + 2]
        : [p.answer + 1, p.answer - 1, p.answer + 2, p.answer - 2, p.a + p.b + 10 > MAX ? p.answer - 3 : p.answer + 10],
    range: { min: 1, max: MAX },
    random,
    payload: {
      promptKey: `${PREFIX}.prompt.${p.kind}`,
      math: expression,
      visual: p.kind === 'half' ? { kind: 'none' } : { kind: 'rows', a: p.a, b: p.b },
      response: difficulty === 'hard' ? 'entry' : 'choice',
      explainKey: `${PREFIX}.explain.${p.kind}`,
      explainParams: { n: small, sum: p.sum },
    },
  });
});

export const ADD_SUB_20_BUILDERS: Record<AddSub20SkillId, G2Builder> = {
  g2MissingTo20: missingBuilder,
  g2Doubles20: doublesBuilder,
};

export const addSub20Activities = ADD_SUB_20_SKILL_IDS.map((id) => createG2Activity(id, `${PREFIX}.skills.${id}`, ADD_SUB_20_BUILDERS[id]));
