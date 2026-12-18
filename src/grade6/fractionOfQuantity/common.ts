import type { TrainingQuestion } from '../../types/training';
import { makeQuestion, shuffledOptions, type RandomSource } from '../../grade5/fractions/common';
import { frac, sameValue, type Frac } from '../../grade5/fractions/frac';
import type { G5Payload } from '../../grade5/fractions/types';

export { builderFor, createG6Activity, fractionChoice, fractionEntry, numericQuestion, pick, randomInt } from '../fractions/common';
export type { G6Builder, G6Difficulty, G6Payload, RandomSource } from '../fractions/common';

/** A short arithmetic expression read from left to right, such as `24 ÷ 4 × 3`, with its exact value. */
export interface Expr {
  text: string;
  value: Frac;
}

export type Op = '×' | '÷';

export function expr(start: number, steps: readonly (readonly [Op, number])[]): Expr {
  let value = frac(start, 1);
  let text = String(start);
  for (const [op, number] of steps) {
    value = op === '×' ? frac(value.n * number, value.d) : frac(value.n, value.d * number);
    text += ` ${op} ${number}`;
  }
  return { text, value };
}

/**
 * A choice among expressions (one per row): the right one, and three others whose values differ from it and from each
 * other, so exactly one option finds the number the question asks for.
 */
export function expressionChoice(input: {
  id: string;
  prompt: string;
  correct: Expr;
  pool: readonly Expr[];
  payload: Omit<G5Payload, 'response' | 'optionStyle'>;
  random: RandomSource;
}): TrainingQuestion<G5Payload> {
  const chosen: Expr[] = [];
  for (const candidate of input.pool) {
    if (chosen.length >= 3) break;
    if (sameValue(candidate.value, input.correct.value) || chosen.some((other) => sameValue(other.value, candidate.value))) continue;
    chosen.push(candidate);
  }
  if (chosen.length < 3) throw new Error('expression choice: not enough different wrong options');
  return makeQuestion({
    id: input.id,
    prompt: input.prompt,
    answer: input.correct.text,
    options: shuffledOptions(input.correct.text, chosen.map((item) => item.text), input.random),
    payload: { response: 'choice', optionStyle: 'order', ...input.payload },
  });
}
