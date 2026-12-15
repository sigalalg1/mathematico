import { builderFor, createG2Activity, makeQuestion, MINUS, numericQuestion, pick, randomInt, shuffledOptions, type G2Builder, type RandomSource } from './common';
import type { G2Difficulty, G2Operator } from './types';

/**
 * B02 (part 2) - even and odd numbers: recognise and classify, find the next even/odd number, and the parity of
 * sums and differences. The curriculum depth for Grade 2 is not confirmed (marked "needs verification" in the
 * progress doc): parity of sums stays a pattern to notice (even + even, odd + odd, even + odd), never a theorem.
 */

export type EvenOddSkillId = 'g2EvenOdd' | 'g2ParitySums';
export const EVEN_ODD_SKILL_IDS: EvenOddSkillId[] = ['g2EvenOdd', 'g2ParitySums'];

const PREFIX = 'grade2A.evenOdd';

export type Parity = 'even' | 'odd';

export function parityOf(n: number): Parity {
  return n % 2 === 0 ? 'even' : 'odd';
}

const PARITIES: Parity[] = ['even', 'odd'];

// --- recognising ---------------------------------------------------------------------------------------------------

export type EvenOddKind = 'classify' | 'which' | 'next';

export interface EvenOddSpec {
  kind: EvenOddKind;
  /** classify: the number. which: the four numbers. next: the number the sentence names. */
  numbers: number[];
  parity: Parity;
  answer: string;
}

export function generateEvenOdd(difficulty: G2Difficulty, random: RandomSource): EvenOddSpec {
  const kind: EvenOddKind = difficulty === 'basic' ? 'classify' : difficulty === 'intermediate' ? pick(random, ['classify', 'classify', 'which'] as const) : pick(random, ['classify', 'which', 'next', 'next'] as const);
  const parity = pick(random, PARITIES);
  if (kind === 'classify') {
    const n = difficulty === 'basic' ? randomInt(random, 1, 20) : randomInt(random, 1, 100);
    return { kind, numbers: [n], parity, answer: parityOf(n) };
  }
  if (kind === 'which') {
    const pool: number[] = [];
    for (let n = 1; n <= 99; n += 1) pool.push(n);
    const matching = pool.filter((n) => parityOf(n) === parity);
    const other = pool.filter((n) => parityOf(n) !== parity);
    const answer = pick(random, matching);
    const numbers = [answer];
    while (numbers.length < 4) {
      const candidate = pick(random, other);
      if (!numbers.includes(candidate)) numbers.push(candidate);
    }
    return { kind, numbers, parity, answer: String(answer) };
  }
  // next: the first number of the asked parity after n
  const n = randomInt(random, 1, 98);
  const answer = parityOf(n + 1) === parity ? n + 1 : n + 2;
  return { kind, numbers: [n], parity, answer: String(answer) };
}

export function assertSoundEvenOdd(spec: EvenOddSpec, difficulty: G2Difficulty): void {
  if (spec.kind === 'classify') {
    if (parityOf(spec.numbers[0]) !== spec.answer) throw new Error('evenOdd: wrong parity');
    if (difficulty === 'basic' && spec.numbers[0] > 20) throw new Error('evenOdd: basic stays within 20');
    return;
  }
  if (spec.kind === 'which') {
    const matching = spec.numbers.filter((n) => parityOf(n) === spec.parity);
    if (matching.length !== 1 || String(matching[0]) !== spec.answer || new Set(spec.numbers).size !== 4) throw new Error('evenOdd: exactly one matching option');
    return;
  }
  const answer = Number(spec.answer);
  if (parityOf(answer) !== spec.parity || answer <= spec.numbers[0] || answer - spec.numbers[0] > 2) throw new Error('evenOdd: wrong next number');
}

const evenOddBuilder = builderFor((difficulty, random, index) => {
  const spec = generateEvenOdd(difficulty, random);
  assertSoundEvenOdd(spec, difficulty);
  const base = { visual: { kind: 'none' } as const, response: 'choice' as const };
  if (spec.kind === 'classify') {
    const n = spec.numbers[0];
    return makeQuestion({
      id: `g2eo-${index}`,
      prompt: String(n),
      answer: spec.answer,
      options: ['even', 'odd'],
      payload: {
        ...base,
        promptKey: `${PREFIX}.prompt.classify`,
        promptParams: { n },
        math: String(n),
        visual: difficulty === 'basic' ? { kind: 'pairs', total: n } : { kind: 'none' },
        optionStyle: 'parity',
        explainKey: `${PREFIX}.explain.${difficulty === 'basic' ? 'pairs' : 'lastDigit'}`,
      },
    });
  }
  if (spec.kind === 'which') {
    return makeQuestion({
      id: `g2eo-${index}`,
      prompt: `${spec.parity} ${spec.numbers.join(' ')}`,
      answer: spec.answer,
      options: shuffledOptions(spec.answer, spec.numbers.map(String).filter((value) => value !== spec.answer), random),
      payload: { ...base, promptKey: `${PREFIX}.prompt.which.${spec.parity}`, optionStyle: 'text', explainKey: `${PREFIX}.explain.lastDigit` },
    });
  }
  const n = spec.numbers[0];
  const answer = Number(spec.answer);
  return numericQuestion({
    id: `g2eo-${index}`,
    prompt: `${spec.parity} after ${n}`,
    answer,
    wrong: [n + 1 === answer ? n + 2 : n + 1, n - 1, n, answer + 2, answer - 2],
    range: { min: 1, max: 100 },
    random,
    payload: { ...base, promptKey: `${PREFIX}.prompt.next.${spec.parity}`, promptParams: { n }, explainKey: `${PREFIX}.explain.next` },
  });
});

// --- parity of sums and differences ----------------------------------------------------------------------------------

export type ParityKind = 'sum' | 'diff' | 'rule' | 'whichSum';

export interface ParitySpec {
  kind: ParityKind;
  op: G2Operator;
  a: number;
  b: number;
  /** rule: the two named parities. */
  left: Parity;
  right: Parity;
  parity: Parity;
  /** whichSum: four expressions "a op b". */
  expressions: string[];
  answer: string;
}

function evaluate(op: G2Operator, a: number, b: number): number {
  return op === '+' ? a + b : a - b;
}

export function generateParity(difficulty: G2Difficulty, random: RandomSource): ParitySpec {
  const kind: ParityKind = difficulty === 'basic' ? 'sum' : difficulty === 'intermediate' ? pick(random, ['sum', 'diff', 'rule'] as const) : pick(random, ['sum', 'diff', 'rule', 'whichSum', 'whichSum'] as const);
  const max = difficulty === 'basic' ? 10 : 50;
  const blank = { expressions: [] as string[], left: 'even' as Parity, right: 'even' as Parity };
  if (kind === 'rule') {
    const left = pick(random, PARITIES);
    const right = pick(random, PARITIES);
    return { kind, op: '+', a: 0, b: 0, ...blank, left, right, parity: left === right ? 'even' : 'odd', answer: left === right ? 'even' : 'odd' };
  }
  if (kind === 'whichSum') {
    const parity = pick(random, PARITIES);
    const op = pick(random, ['+', MINUS] as const);
    const expressions: string[] = [];
    let answerExpression = '';
    // exactly one expression with the asked parity, three with the other
    const winner = randomInt(random, 0, 3);
    for (let position = 0; position < 4; position += 1) {
      const wanted: Parity = position === winner ? parity : parity === 'even' ? 'odd' : 'even';
      for (let attempt = 0; attempt < 200; attempt += 1) {
        const a = randomInt(random, 12, 60);
        const b = randomInt(random, 3, op === '+' ? 40 : a - 1);
        if (parityOf(evaluate(op, a, b)) !== wanted) continue;
        const expression = `${a} ${op} ${b}`;
        if (expressions.includes(expression)) continue;
        expressions.push(expression);
        if (position === winner) answerExpression = expression;
        break;
      }
    }
    return { kind, op, a: 0, b: 0, ...blank, expressions, parity, answer: answerExpression };
  }
  const op: G2Operator = kind === 'diff' ? MINUS : '+';
  const a = randomInt(random, kind === 'diff' ? 4 : 1, max);
  const b = randomInt(random, 1, kind === 'diff' ? a - 1 : max);
  return { kind, op, a, b, ...blank, parity: parityOf(evaluate(op, a, b)), answer: parityOf(evaluate(op, a, b)) };
}

export function assertSoundParity(spec: ParitySpec, difficulty: G2Difficulty): void {
  if (spec.kind === 'rule') {
    const expected = spec.left === spec.right ? 'even' : 'odd';
    if (spec.answer !== expected) throw new Error('parity: wrong rule');
    return;
  }
  if (spec.kind === 'whichSum') {
    const matching = spec.expressions.filter((expression) => {
      const [a, op, b] = expression.split(' ');
      return parityOf(evaluate(op as G2Operator, Number(a), Number(b))) === spec.parity;
    });
    if (spec.expressions.length !== 4 || matching.length !== 1 || matching[0] !== spec.answer) throw new Error('parity: exactly one expression has the asked parity');
    return;
  }
  const value = evaluate(spec.op, spec.a, spec.b);
  if (value < 1 || parityOf(value) !== spec.answer) throw new Error('parity: wrong parity of the result');
  if (difficulty === 'basic' && (spec.op !== '+' || spec.a > 10 || spec.b > 10)) throw new Error('parity: basic adds numbers to 10');
}

const parityBuilder = builderFor((difficulty, random, index) => {
  const spec = generateParity(difficulty, random);
  assertSoundParity(spec, difficulty);
  if (spec.kind === 'rule') {
    return makeQuestion({
      id: `g2par-${index}`,
      prompt: `${spec.left} + ${spec.right}`,
      answer: spec.answer,
      options: ['even', 'odd'],
      payload: {
        promptKey: `${PREFIX}.prompt.rule`,
        promptParams: { a: `i18n:${PREFIX}.parity.${spec.left}Word`, b: `i18n:${PREFIX}.parity.${spec.right}Word` },
        visual: { kind: 'none' },
        response: 'choice',
        optionStyle: 'parity',
        explainKey: `${PREFIX}.explain.rule`,
      },
    });
  }
  if (spec.kind === 'whichSum') {
    return makeQuestion({
      id: `g2par-${index}`,
      prompt: spec.expressions.join(' | '),
      answer: spec.answer,
      options: shuffledOptions(spec.answer, spec.expressions.filter((expression) => expression !== spec.answer), random),
      payload: {
        promptKey: `${PREFIX}.prompt.whichResult.${spec.parity}`,
        visual: { kind: 'none' },
        response: 'choice',
        optionStyle: 'text',
        explainKey: `${PREFIX}.explain.sumParity`,
      },
    });
  }
  const expression = `${spec.a} ${spec.op} ${spec.b}`;
  return makeQuestion({
    id: `g2par-${index}`,
    prompt: expression,
    answer: spec.answer,
    options: ['even', 'odd'],
    payload: {
      promptKey: `${PREFIX}.prompt.${spec.kind === 'sum' ? 'sumParity' : 'diffParity'}`,
      math: expression,
      visual: difficulty === 'basic' ? { kind: 'pairs', total: spec.a + spec.b } : { kind: 'none' },
      response: 'choice',
      optionStyle: 'parity',
      explainKey: `${PREFIX}.explain.${difficulty === 'basic' ? 'pairs' : 'sumParity'}`,
    },
  });
});

export const EVEN_ODD_BUILDERS: Record<EvenOddSkillId, G2Builder> = {
  g2EvenOdd: evenOddBuilder,
  g2ParitySums: parityBuilder,
};

export const evenOddActivities = EVEN_ODD_SKILL_IDS.map((id) => createG2Activity(id, `${PREFIX}.skills.${id}`, EVEN_ODD_BUILDERS[id]));
