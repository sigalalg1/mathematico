import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import { randomInt, type RandomSource } from '../../utils/random';
import { DIVIDE, TIMES, builderFor, createG2Activity, makeQuestion, parseWholeNumber, pick, pickDistractors, shuffled, type G2Builder } from './common';
import type { G2Difficulty, G2Payload } from './types';

/**
 * B08 - the 2, 4, 5 and 10 times tables: facts (including 0 and 1), division
 * facts from the same tables, and skip counting.
 *
 * This is a Grade 2 configuration of its own, not an edit of the Grade 4
 * multiplication tables drill: that drill fixes its factor lists, shuffles
 * without a seeded source and has no pictures, so it cannot be re-configured
 * into this unit. Products stay at 100 or below (10 x 10 at most).
 */

export type TablesSkillId = 'g2TablesMultiply' | 'g2TablesDivide' | 'g2TablesSkip';
export const TABLES_SKILL_IDS: TablesSkillId[] = ['g2TablesMultiply', 'g2TablesDivide', 'g2TablesSkip'];

const PREFIX = 'grade2b.tables';

/** The tables of this unit. */
export const TABLE_NUMBERS = [2, 4, 5, 10] as const;
/** The tables of the basic level: the ones children meet first. */
export const BASIC_TABLE_NUMBERS = [2, 5, 10] as const;
export const TABLES_MAX_PRODUCT = 100;

function numberOptions(answer: number, candidates: number[], random: RandomSource) {
  const wrong = pickDistractors(answer, candidates, { min: 0, max: TABLES_MAX_PRODUCT });
  return shuffled([answer, ...wrong].map(String), random);
}

// --- multiplication facts ------------------------------------------------------

export interface TableFact {
  left: number;
  right: number;
  /** The table number of the fact (2, 4, 5 or 10). */
  table: number;
  product: number;
}

export function generateTableFact(difficulty: G2Difficulty, random: RandomSource): TableFact {
  const table = pick(random, difficulty === 'basic' ? BASIC_TABLE_NUMBERS : TABLE_NUMBERS);
  // Basic: 1 to 5 (no zero), the table number second so the array reads "b rows of the table number".
  if (difficulty === 'basic') {
    const count = randomInt(random, 1, 5);
    return { left: count, right: table, table, product: count * table };
  }
  const other = randomInt(random, 0, 10);
  const tableFirst = randomInt(random, 0, 1) === 0;
  return { left: tableFirst ? table : other, right: tableFirst ? other : table, table, product: table * other };
}

export function factHintKind(fact: TableFact): 'zero' | 'one' | 'plain' {
  const other = fact.product / fact.table;
  return other === 0 ? 'zero' : other === 1 ? 'one' : 'plain';
}

const multiplyQuestion = (difficulty: G2Difficulty, random: RandomSource, index: number): TrainingQuestion<G2Payload> => {
  const fact = generateTableFact(difficulty, random);
  const { left, right, table, product } = fact;
  const candidates = [product + table, product - table, left + right, product + 1, product - 1, product + 10, product - 10, table];
  return makeQuestion({
    id: `g2tm-${index}`,
    prompt: `${left} ${TIMES} ${right}`,
    answer: String(product),
    options: numberOptions(product, candidates, random),
    payload: {
      promptKey: `${PREFIX}.multiply.prompt`,
      math: `${left} ${TIMES} ${right} = ?`,
      visual: difficulty === 'basic' ? { kind: 'array', rows: left, cols: right } : { kind: 'none' },
      response: difficulty === 'hard' ? 'entry' : 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.multiply.explain.${factHintKind(fact)}`,
      explainParams: { table },
    },
    grade: (value) => parseWholeNumber(value) === product,
  });
};

// --- division facts from the same tables ---------------------------------------

export interface DivisionFact {
  dividend: number;
  divisor: number;
  quotient: number;
}

export function generateDivisionFact(difficulty: G2Difficulty, random: RandomSource): DivisionFact {
  const divisor = pick(random, difficulty === 'basic' ? BASIC_TABLE_NUMBERS : TABLE_NUMBERS);
  // The divisor is never 0; a zero dividend (0 / 5) only appears at the hard level.
  const quotient = difficulty === 'basic' ? randomInt(random, 1, 5) : randomInt(random, difficulty === 'hard' ? 0 : 1, 10);
  return { dividend: divisor * quotient, divisor, quotient };
}

const divideQuestion = (difficulty: G2Difficulty, random: RandomSource, index: number): TrainingQuestion<G2Payload> => {
  const { dividend, divisor, quotient } = generateDivisionFact(difficulty, random);
  const candidates = [quotient + 1, quotient - 1, divisor, dividend - divisor, dividend / 2 === quotient ? quotient + 2 : Math.floor(dividend / 2), quotient + 2];
  return makeQuestion({
    id: `g2td-${index}`,
    prompt: `${dividend} ${DIVIDE} ${divisor}`,
    answer: String(quotient),
    options: numberOptions(quotient, candidates, random),
    payload: {
      promptKey: `${PREFIX}.divide.prompt`,
      math: `${dividend} ${DIVIDE} ${divisor} = ?`,
      visual: difficulty === 'basic' ? { kind: 'array', rows: divisor, cols: quotient } : { kind: 'none' },
      response: difficulty === 'hard' ? 'entry' : 'choice',
      optionStyle: 'text',
      explainKey: quotient === 0 ? `${PREFIX}.divide.explainZero` : `${PREFIX}.divide.explain`,
      explainParams: { divisor, dividend },
    },
    grade: (value) => parseWholeNumber(value) === quotient,
  });
};

// --- skip counting ---------------------------------------------------------------

export interface SkipSpec {
  table: number;
  /** Which multiple the strip starts at (1 = the table number itself). */
  from: number;
  terms: number[];
  blank: number;
}

const SKIP_LENGTH = 5;

export function generateSkip(difficulty: G2Difficulty, random: RandomSource): SkipSpec {
  const table = pick(random, difficulty === 'basic' ? BASIC_TABLE_NUMBERS : TABLE_NUMBERS);
  const from = difficulty === 'basic' ? 1 : randomInt(random, 1, 11 - SKIP_LENGTH);
  const terms = Array.from({ length: SKIP_LENGTH }, (_, i) => (from + i) * table);
  // Basic keeps the first term as a starting point; the other levels can hide any term.
  const blank = difficulty === 'basic' ? randomInt(random, 1, SKIP_LENGTH - 1) : randomInt(random, 0, SKIP_LENGTH - 1);
  return { table, from, terms, blank };
}

const skipQuestion = (difficulty: G2Difficulty, random: RandomSource, index: number): TrainingQuestion<G2Payload> => {
  const { table, terms, blank } = generateSkip(difficulty, random);
  const answer = terms[blank];
  const candidates = [answer + 1, answer - 1, answer + table, answer - table, answer + 2, answer - 2];
  return makeQuestion({
    id: `g2tk-${index}`,
    prompt: terms.map((term, position) => (position === blank ? '?' : String(term))).join(', '),
    answer: String(answer),
    options: numberOptions(answer, candidates, random),
    payload: {
      promptKey: `${PREFIX}.skip.prompt`,
      promptParams: { table },
      visual: { kind: 'sequence', terms: terms.map((term, position) => (position === blank ? null : term)) },
      response: difficulty === 'hard' ? 'entry' : 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.skip.explain`,
      explainParams: { table },
    },
    grade: (value) => parseWholeNumber(value) === answer,
  });
};

export const TABLES_BUILDERS: Record<TablesSkillId, G2Builder> = {
  g2TablesMultiply: builderFor(multiplyQuestion),
  g2TablesDivide: builderFor(divideQuestion),
  g2TablesSkip: builderFor(skipQuestion),
};

export const tablesActivities: TrainingActivityDefinition<G2Payload>[] = TABLES_SKILL_IDS.map((id) =>
  createG2Activity(id, `${PREFIX}.skills.${id}`, TABLES_BUILDERS[id]),
);
