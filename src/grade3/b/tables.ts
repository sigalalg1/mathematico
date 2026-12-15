import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import { randomInt, type RandomSource } from '../../utils/random';
import { DIVIDE, TIMES, builderFor, createG3Activity, makeQuestion, numberOptions, parseWholeNumber, pick, pickTextDistractors, shuffled, type G3Builder } from './common';
import type { G3Difficulty, G3Payload } from './types';

/**
 * C01 - the multiplication table 1-10 and its division facts: facts, x0 and
 * x1, fact families, the missing number.
 *
 * Grade 3 configuration of its own (the Grade 4 tables drill is not edited or
 * reused: it fixes its factor lists and has no pictures). Products stay at 100
 * or below. All ranges are product choices: needs verification.
 */

export type TablesSkillId = 'g3TablesMultiply' | 'g3TablesDivide' | 'g3ZeroOne' | 'g3FactFamily' | 'g3MissingFactor';
export const TABLES_SKILL_IDS: TablesSkillId[] = ['g3TablesMultiply', 'g3TablesDivide', 'g3ZeroOne', 'g3FactFamily', 'g3MissingFactor'];

const PREFIX = 'grade3b.tables';
export const TABLES_MAX_PRODUCT = 100;
/** The tables of the basic level: the ones met first. */
export const BASIC_TABLES = [2, 3, 4, 5, 10] as const;
/** The picture is only drawn while the array stays readable. */
export const MAX_PICTURE_PRODUCT = 50;

const arrayVisual = (rows: number, cols: number, product: number): G3Payload['visual'] => (product <= MAX_PICTURE_PRODUCT ? { kind: 'array', rows, cols } : { kind: 'none' });

// --- multiplication facts -------------------------------------------------------

export interface TableFact {
  left: number;
  right: number;
  product: number;
}

export function generateTableFact(difficulty: G3Difficulty, random: RandomSource): TableFact {
  if (difficulty === 'basic') {
    const left = pick(random, BASIC_TABLES);
    const right = randomInt(random, 1, 10);
    return { left, right, product: left * right };
  }
  // Intermediate: every table 2-10 by 2-10. Hard: also 0 and 1 (as a factor).
  const low = difficulty === 'hard' ? 0 : 2;
  const left = randomInt(random, low, 10);
  const right = randomInt(random, low, 10);
  return { left, right, product: left * right };
}

const multiplyQuestion = (difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> => {
  const { left, right, product } = generateTableFact(difficulty, random);
  const candidates = [product + left, product - left, product + right, product - right, left + right, product + 1, product - 1, product + 10, product - 10];
  return makeQuestion({
    id: `g3tm-${index}`,
    prompt: `${left} ${TIMES} ${right}`,
    answer: String(product),
    options: numberOptions(product, candidates, random, { min: 0, max: TABLES_MAX_PRODUCT }),
    payload: {
      promptKey: `${PREFIX}.multiply.prompt`,
      math: `${left} ${TIMES} ${right} = ?`,
      visual: difficulty === 'basic' ? arrayVisual(left, right, product) : { kind: 'none' },
      response: difficulty === 'hard' ? 'entry' : 'choice',
      optionStyle: 'text',
      explainKey: left === 0 || right === 0 ? `${PREFIX}.multiply.explain.zero` : left === 1 || right === 1 ? `${PREFIX}.multiply.explain.one` : `${PREFIX}.multiply.explain.plain`,
      explainParams: { table: right >= 2 ? right : left },
    },
    grade: (value) => parseWholeNumber(value) === product,
  });
};

// --- division facts ---------------------------------------------------------------

export interface DivisionFact {
  dividend: number;
  divisor: number;
  quotient: number;
}

export function generateDivisionFact(difficulty: G3Difficulty, random: RandomSource): DivisionFact {
  const divisor = difficulty === 'basic' ? pick(random, BASIC_TABLES) : randomInt(random, 2, 10);
  // The divisor is never 0 (and 1 only in the x0/x1 activity); a zero dividend only at the hard level.
  const quotient = difficulty === 'hard' ? randomInt(random, 0, 10) : randomInt(random, 1, 10);
  return { dividend: divisor * quotient, divisor, quotient };
}

const divideQuestion = (difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> => {
  const { dividend, divisor, quotient } = generateDivisionFact(difficulty, random);
  const candidates = [quotient + 1, quotient - 1, divisor, dividend - divisor, quotient + 2, quotient - 2, dividend / 2 === quotient ? quotient + 3 : Math.floor(dividend / 2)];
  return makeQuestion({
    id: `g3td-${index}`,
    prompt: `${dividend} ${DIVIDE} ${divisor}`,
    answer: String(quotient),
    options: numberOptions(quotient, candidates, random, { min: 0, max: 100 }),
    payload: {
      promptKey: `${PREFIX}.divide.prompt`,
      math: `${dividend} ${DIVIDE} ${divisor} = ?`,
      visual: difficulty === 'basic' ? arrayVisual(divisor, quotient, dividend) : { kind: 'none' },
      response: difficulty === 'hard' ? 'entry' : 'choice',
      optionStyle: 'text',
      explainKey: quotient === 0 ? `${PREFIX}.divide.explainZero` : `${PREFIX}.divide.explain`,
      explainParams: { divisor, dividend },
    },
    grade: (value) => parseWholeNumber(value) === quotient,
  });
};

// --- x0, x1, 0 / n, n / 1, n / n ----------------------------------------------------

export type ZeroOneKind = 'timesZero' | 'timesOne' | 'zeroDivided' | 'dividedByOne' | 'dividedBySelf';
export interface ZeroOneSpec {
  kind: ZeroOneKind;
  n: number;
  /** Operands as shown, in order. */
  left: number;
  right: number;
  op: '×' | '÷';
  result: number;
}

const BASIC_KINDS: ZeroOneKind[] = ['timesZero', 'timesOne'];
const MORE_KINDS: ZeroOneKind[] = ['timesZero', 'timesOne', 'zeroDivided', 'dividedByOne'];
const ALL_KINDS: ZeroOneKind[] = [...MORE_KINDS, 'dividedBySelf'];

export function generateZeroOne(difficulty: G3Difficulty, random: RandomSource): ZeroOneSpec {
  const kind = pick(random, difficulty === 'basic' ? BASIC_KINDS : difficulty === 'intermediate' ? MORE_KINDS : ALL_KINDS);
  const n = randomInt(random, 2, difficulty === 'basic' ? 20 : difficulty === 'intermediate' ? 100 : 1000);
  const flip = randomInt(random, 0, 1) === 1;
  switch (kind) {
    case 'timesZero':
      return flip ? { kind, n, left: 0, right: n, op: '×', result: 0 } : { kind, n, left: n, right: 0, op: '×', result: 0 };
    case 'timesOne':
      return flip ? { kind, n, left: 1, right: n, op: '×', result: n } : { kind, n, left: n, right: 1, op: '×', result: n };
    case 'zeroDivided':
      return { kind, n, left: 0, right: n, op: '÷', result: 0 };
    case 'dividedByOne':
      return { kind, n, left: n, right: 1, op: '÷', result: n };
    case 'dividedBySelf':
      return { kind, n, left: n, right: n, op: '÷', result: 1 };
  }
}

const zeroOneQuestion = (difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> => {
  const spec = generateZeroOne(difficulty, random);
  const { n, result } = spec;
  const candidates = [0, 1, n, n + 1, n - 1, spec.left + spec.right, 10 * n];
  return makeQuestion({
    id: `g3zo-${index}`,
    prompt: `${spec.left} ${spec.op} ${spec.right}`,
    answer: String(result),
    options: numberOptions(result, candidates, random, { min: 0, max: 1100 }),
    payload: {
      promptKey: `${PREFIX}.zeroOne.prompt`,
      math: `${spec.left} ${spec.op} ${spec.right} = ?`,
      visual: { kind: 'none' },
      response: difficulty === 'hard' ? 'entry' : 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.zeroOne.explain.${spec.kind}`,
    },
    grade: (value) => parseWholeNumber(value) === result,
  });
};

// --- fact families -------------------------------------------------------------------

export interface FamilySpec {
  a: number;
  b: number;
  c: number;
}

/** Two different factors: a square such as 3 x 3 has a smaller family and is skipped. */
export function generateFamily(difficulty: G3Difficulty, random: RandomSource): FamilySpec {
  const max = difficulty === 'basic' ? 5 : 10;
  let a = randomInt(random, 2, max);
  let b = randomInt(random, 2, max);
  while (b === a) b = randomInt(random, 2, max);
  if (difficulty === 'basic' && randomInt(random, 0, 1) === 1) [a, b] = [b, a];
  return { a, b, c: a * b };
}

export const familyEquations = ({ a, b, c }: FamilySpec): string[] => [`${a} ${TIMES} ${b} = ${c}`, `${b} ${TIMES} ${a} = ${c}`, `${c} ${DIVIDE} ${a} = ${b}`, `${c} ${DIVIDE} ${b} = ${a}`];

/** An equation of the form `x op y = z` that is true and uses exactly the numbers of the family. */
export function isFamilyEquation(family: FamilySpec, text: string): boolean {
  return familyEquations(family).includes(text.replace(/\s+/g, ' ').trim());
}

const familyQuestion = (difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> => {
  const family = generateFamily(difficulty, random);
  const { a, b, c } = family;
  if (difficulty === 'hard') {
    // Use the multiplication fact to solve a division (or the other way round), typed.
    const toDivision = randomInt(random, 0, 1) === 0;
    const known = toDivision ? `${a} ${TIMES} ${b} = ${c}` : `${c} ${DIVIDE} ${a} = ${b}`;
    const ask = toDivision ? `${c} ${DIVIDE} ${a} = ?` : `${a} ${TIMES} ${b} = ?`;
    const math = `${known} ⇒ ${ask}`;
    const answer = toDivision ? b : c;
    return makeQuestion({
      id: `g3ff-${index}`,
      prompt: math,
      answer: String(answer),
      options: numberOptions(answer, [answer + 1, answer - 1, a, c - a], random, { min: 0, max: 100 }),
      payload: {
        promptKey: `${PREFIX}.family.useFact`,
        math,
        visual: { kind: 'none' },
        response: 'entry',
        optionStyle: 'text',
        explainKey: `${PREFIX}.family.explainUse`,
      },
      grade: (value) => parseWholeNumber(value) === answer,
    });
  }
  // Basic and intermediate: which equation belongs to the same family?
  const shown = `${a} ${TIMES} ${b} = ${c}`;
  const right = familyEquations(family).filter((eq) => eq !== shown);
  const answer = pick(random, right);
  const wrongPool = [`${a} ${DIVIDE} ${c} = ${b}`, `${b} ${DIVIDE} ${c} = ${a}`, `${c} ${DIVIDE} ${a} = ${a}`, `${c} ${DIVIDE} ${b} = ${b}`, `${a} ${TIMES} ${c} = ${b}`, `${c} ${TIMES} ${a} = ${b}`, `${a} ${TIMES} ${b} = ${c + a}`];
  const wrong = pickTextDistractors(answer, shuffled(wrongPool, random), (value) => isFamilyEquation(family, value));
  return makeQuestion({
    id: `g3ff-${index}`,
    prompt: shown,
    answer,
    options: shuffled([answer, ...wrong], random),
    payload: {
      promptKey: `${PREFIX}.family.prompt`,
      math: shown,
      visual: difficulty === 'basic' ? arrayVisual(a, b, c) : { kind: 'none' },
      response: 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.family.explain`,
    },
    grade: (value) => isFamilyEquation(family, value) && value.replace(/\s+/g, ' ').trim() !== shown,
  });
};

// --- the missing number --------------------------------------------------------------

export type MissingForm = 'timesRight' | 'timesLeft' | 'divideBy' | 'divideResult' | 'dividend';

export interface MissingSpec {
  form: MissingForm;
  a: number;
  b: number;
  c: number;
  text: string;
  answer: number;
}

export function generateMissing(difficulty: G3Difficulty, random: RandomSource): MissingSpec {
  const forms: MissingForm[] = difficulty === 'basic' ? ['timesRight', 'timesLeft'] : difficulty === 'intermediate' ? ['timesRight', 'timesLeft', 'divideBy', 'divideResult'] : ['timesRight', 'timesLeft', 'divideBy', 'divideResult', 'dividend'];
  const form = pick(random, forms);
  const a = difficulty === 'basic' ? pick(random, BASIC_TABLES) : randomInt(random, 2, 10);
  const b = randomInt(random, difficulty === 'basic' ? 1 : 2, 10);
  const c = a * b;
  switch (form) {
    case 'timesRight':
      return { form, a, b, c, text: `${a} ${TIMES} ? = ${c}`, answer: b };
    case 'timesLeft':
      return { form, a, b, c, text: `? ${TIMES} ${b} = ${c}`, answer: a };
    case 'divideBy':
      return { form, a, b, c, text: `${c} ${DIVIDE} ? = ${b}`, answer: a };
    case 'divideResult':
      return { form, a, b, c, text: `${c} ${DIVIDE} ${a} = ?`, answer: b };
    case 'dividend':
      return { form, a, b, c, text: `? ${DIVIDE} ${a} = ${b}`, answer: c };
  }
}

const missingQuestion = (difficulty: G3Difficulty, random: RandomSource, index: number): TrainingQuestion<G3Payload> => {
  const spec = generateMissing(difficulty, random);
  const { answer, a, b } = spec;
  const candidates = [answer + 1, answer - 1, a + b, spec.c - a, a, b, answer + 2];
  return makeQuestion({
    id: `g3mf-${index}`,
    prompt: spec.text,
    answer: String(answer),
    options: numberOptions(answer, candidates, random, { min: 1, max: 100 }),
    payload: {
      promptKey: `${PREFIX}.missing.prompt`,
      math: spec.text,
      visual: difficulty === 'basic' ? arrayVisual(a, b, spec.c) : { kind: 'none' },
      response: difficulty === 'hard' ? 'entry' : 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.missing.explain.${spec.form === 'dividend' ? 'dividend' : spec.form.startsWith('times') ? 'times' : 'divide'}`,
    },
    grade: (value) => parseWholeNumber(value) === answer,
  });
};

export const TABLES_BUILDERS: Record<TablesSkillId, G3Builder> = {
  g3TablesMultiply: builderFor(multiplyQuestion),
  g3TablesDivide: builderFor(divideQuestion),
  g3ZeroOne: builderFor(zeroOneQuestion),
  g3FactFamily: builderFor(familyQuestion),
  g3MissingFactor: builderFor(missingQuestion),
};

export const tablesActivities: TrainingActivityDefinition<G3Payload>[] = TABLES_SKILL_IDS.map((id) => createG3Activity(id, `${PREFIX}.skills.${id}`, TABLES_BUILDERS[id]));
