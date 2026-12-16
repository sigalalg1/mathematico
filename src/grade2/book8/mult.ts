import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import type { RandomSource } from '../../utils/random';
import { parseSentence } from '../b/sentence';
import { DIVIDE, TIMES, B8_PREFIX, builderFor, createB8Activity, evalSimple, makeQuestion, numberOptions, pick, randomIn, responseFor, sameNumber, shuffled, textOptions, type B8Builder } from './common';
import type { B8Difficulty, B8Payload, Hidden } from './types';

/**
 * Book 8, chapter 1 (multiplication and division, part 2): the terms game
 * (1.1), the multiplication and division template (1.2, 1.3, 1.5), the
 * multiplication table with missing cells and headers (1.6), comparing
 * expressions without computing (1.16) and 0 and 1 (1.14).
 * Ranges follow the book summary: tables 2, 4, 5, 10 (plus 0 and 1), products
 * up to 100, no remainders. Everything here needs verification.
 */

export type MultSkillId = 'b8Terms' | 'b8Template' | 'b8Table' | 'b8CompareMD' | 'b8ZeroOne';
export const MULT_SKILL_IDS: MultSkillId[] = ['b8Terms', 'b8Template', 'b8Table', 'b8CompareMD', 'b8ZeroOne'];
const PREFIX = `${B8_PREFIX}.mult`;

export const TABLE_NUMBERS = [2, 4, 5, 10] as const;

// --- 1.1 terms game ------------------------------------------------------------

export const TERM_NAMES = ['factor', 'product', 'dividend', 'divisor', 'quotient'] as const;
export type TermName = (typeof TERM_NAMES)[number];

export interface TermsSpec {
  kind: 'mult' | 'div';
  a: number;
  b: number;
  c: number;
  /** The three numbers of the equation, left to right, with the name of each. */
  parts: { value: number; term: TermName }[];
  text: string;
}

export function generateTerms(random: RandomSource, kind: 'mult' | 'div'): TermsSpec {
  // Three different numbers, so a number has exactly one name.
  let a: number;
  let b: number;
  do {
    a = pick(random, [2, 3, 4, 5, 6, 7, 8, 9, 10]);
    b = pick(random, [2, 3, 4, 5, 6, 7, 8, 9, 10]);
  } while (a === b || (kind === 'mult' && a * b > 100));
  const c = a * b;
  if (kind === 'mult') {
    return { kind, a, b, c, parts: [{ value: a, term: 'factor' }, { value: b, term: 'factor' }, { value: c, term: 'product' }], text: `${a} ${TIMES} ${b} = ${c}` };
  }
  return { kind, a, b, c, parts: [{ value: c, term: 'dividend' }, { value: a, term: 'divisor' }, { value: b, term: 'quotient' }], text: `${c} ${DIVIDE} ${a} = ${b}` };
}

const termsQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number): TrainingQuestion<B8Payload> => {
  const kind = difficulty === 'basic' ? 'mult' : difficulty === 'intermediate' ? 'div' : pick(random, ['mult', 'div'] as const);
  const spec = generateTerms(random, kind);
  const part = pick(random, spec.parts);
  const terms: readonly TermName[] = kind === 'mult' ? ['factor', 'product'] : ['dividend', 'divisor', 'quotient'];
  if (difficulty === 'hard') {
    // The other way round: which number has this name? (a factor has two answers, so ask the product, dividend, divisor or quotient).
    const named = pick(random, spec.parts.filter((p) => p.term !== 'factor'));
    return makeQuestion({
      id: `b8tm-${index}`,
      prompt: `${spec.text} ${named.term}`,
      answer: String(named.value),
      options: numberOptions(named.value, [spec.a, spec.b, spec.c, spec.a + spec.b], random),
      payload: {
        promptKey: `${PREFIX}.terms.promptFind`,
        promptParams: { term: `i18n:${B8_PREFIX}.terms.${named.term}` },
        math: spec.text,
        visual: { kind: 'none' },
        response: 'entry',
        optionMode: 'text',
        explainKey: `${PREFIX}.terms.explain.${named.term}`,
      },
      grade: sameNumber(named.value),
    });
  }
  const pool: TermName[] = [...terms, ...TERM_NAMES.filter((term) => !terms.includes(term))];
  const options = [part.term, ...pool.filter((term) => term !== part.term).slice(0, 3)];
  return makeQuestion({
    id: `b8tn-${index}`,
    prompt: `${spec.text} ${part.value}`,
    answer: part.term,
    options: shuffled(options, random),
    payload: {
      promptKey: `${PREFIX}.terms.promptName`,
      promptParams: { n: part.value },
      math: spec.text,
      visual: { kind: 'none' },
      response: 'choice',
      optionMode: 'term',
      explainKey: `${PREFIX}.terms.explain.${part.term}`,
    },
  });
};

// --- 1.2, 1.3, 1.5 template ----------------------------------------------------

export interface TemplateSpec {
  containers: number;
  each: number;
  total: number;
}

export function generateTemplate(difficulty: B8Difficulty, random: RandomSource): TemplateSpec {
  const each = pick(random, difficulty === 'basic' ? [2, 5, 10] : TABLE_NUMBERS);
  const containers = randomIn(random, 2, difficulty === 'basic' ? 5 : 10);
  return { containers, each, total: containers * each };
}

/** Does the written equation belong to the template: `containers x each = total` in either order, or the total divided by one part? */
export function fitsTemplate(raw: string, spec: TemplateSpec, kind?: 'mult' | 'div'): boolean {
  const parsed = parseSentence(raw);
  if (!parsed || parsed.result === null) return false;
  const { left, op, right, result } = parsed;
  if (op === '×' && kind !== 'div') {
    return result === spec.total && ((left === spec.containers && right === spec.each) || (left === spec.each && right === spec.containers));
  }
  if (op === '÷' && kind !== 'mult') {
    return left === spec.total && ((right === spec.containers && result === spec.each) || (right === spec.each && result === spec.containers));
  }
  return false;
}

/** The four equations of a template: two multiplications and two divisions. */
export function templateEquations(spec: TemplateSpec): string[] {
  const { containers: c, each: e, total: t } = spec;
  return [`${c} ${TIMES} ${e} = ${t}`, `${e} ${TIMES} ${c} = ${t}`, `${t} ${DIVIDE} ${c} = ${e}`, `${t} ${DIVIDE} ${e} = ${c}`];
}

const templateQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number): TrainingQuestion<B8Payload> => {
  const spec = generateTemplate(difficulty, random);
  const { containers: c, each: e, total: t } = spec;
  if (difficulty === 'basic') {
    const answer = pick(random, templateEquations(spec));
    const wrong = [`${t} ${TIMES} ${c} = ${e}`, `${c} ${DIVIDE} ${t} = ${e}`, `${e} ${DIVIDE} ${t} = ${c}`, `${c} ${TIMES} ${t} = ${e}`, `${t} ${DIVIDE} ${c} = ${c}`, `${c} ${TIMES} ${e} = ${t + e}`, `${t} ${DIVIDE} ${e} = ${e}`];
    return makeQuestion({
      id: `b8tp-${index}`,
      prompt: answer,
      answer,
      options: textOptions(answer, wrong, (value) => fitsTemplate(value, spec), random),
      payload: { promptKey: `${PREFIX}.template.promptFit`, visual: { kind: 'template', containers: c, each: e, total: t }, response: 'choice', optionMode: 'text', explainKey: `${PREFIX}.template.explainFit` },
      grade: (value) => fitsTemplate(value, spec),
    });
  }
  if (difficulty === 'intermediate') {
    const hiddenIndex = randomIn(random, 0, 2);
    const values: Hidden[] = [c, e, t];
    const answer = [c, e, t][hiddenIndex];
    values[hiddenIndex] = null;
    return makeQuestion({
      id: `b8tm-${index}`,
      prompt: `${values.map((v) => v ?? '?').join(' ')}`,
      answer: String(answer),
      options: numberOptions(answer, [c + e, t - e, t + e, c, e, t], random),
      payload: {
        promptKey: `${PREFIX}.template.promptMissing`,
        visual: { kind: 'template', containers: values[0], each: values[1], total: values[2] },
        response: 'choice',
        optionMode: 'text',
        explainKey: `${PREFIX}.template.explainMissing`,
      },
      grade: sameNumber(answer),
    });
  }
  const kind = pick(random, ['mult', 'div'] as const);
  const answer = pick(random, templateEquations(spec).filter((eq) => eq.includes(kind === 'mult' ? TIMES : DIVIDE)));
  return makeQuestion({
    id: `b8tw-${index}`,
    prompt: `${answer} ${kind}`,
    answer,
    options: textOptions(answer, templateEquations(spec).filter((eq) => eq !== answer).concat([`${t} ${TIMES} ${c} = ${e}`, `${c} ${DIVIDE} ${t} = ${e}`]), (value) => fitsTemplate(value, spec, kind), random),
    payload: {
      promptKey: `${PREFIX}.template.promptWrite.${kind}`,
      visual: { kind: 'template', containers: c, each: e, total: t },
      response: 'sentence',
      optionMode: 'text',
      explainKey: `${PREFIX}.template.explainWrite.${kind}`,
    },
    grade: (value) => fitsTemplate(value, spec, kind),
  });
};

// --- 1.6 multiplication table ----------------------------------------------------

export interface TableSpec {
  table: number;
  factors: number[];
  products: number[];
  /** What is hidden: a product cell, a factor header, or the table number. */
  hide: 'cell' | 'header' | 'table';
  at: number;
  answer: number;
}

export function generateTable(difficulty: B8Difficulty, random: RandomSource): TableSpec {
  const table = difficulty === 'basic' ? pick(random, [2, 5, 10]) : difficulty === 'intermediate' ? pick(random, [0, 1, 2, 4, 5, 10]) : pick(random, TABLE_NUMBERS);
  const factors = Array.from({ length: 10 }, (_, i) => i + 1);
  const products = factors.map((f) => f * table);
  const hide = difficulty === 'basic' ? 'cell' : difficulty === 'intermediate' ? (table === 0 || table === 1 ? 'cell' : pick(random, ['cell', 'header'] as const)) : 'table';
  const at = randomIn(random, 0, 9);
  const answer = hide === 'cell' ? products[at] : hide === 'header' ? factors[at] : table;
  return { table, factors, products, hide, at, answer };
}

const tableQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number): TrainingQuestion<B8Payload> => {
  const spec = generateTable(difficulty, random);
  const colHeads: Hidden[] = spec.factors.map((f, i) => (spec.hide === 'header' && i === spec.at ? null : f));
  const cells: Hidden[] = spec.products.map((p, i) => (spec.hide === 'cell' && i === spec.at ? null : p));
  const rowHead: Hidden = spec.hide === 'table' ? null : spec.table;
  const candidates =
    spec.hide === 'cell'
      ? [spec.answer + spec.table, spec.answer - spec.table, spec.answer + 1, spec.answer - 1, spec.answer + 10]
      : spec.hide === 'header'
        ? [spec.answer + 1, spec.answer - 1, spec.answer + 2, spec.answer - 2, spec.table]
        : [2, 4, 5, 10, spec.table + 1, spec.table - 1];
  return makeQuestion({
    id: `b8tb-${index}`,
    prompt: `${spec.table} ${spec.hide} ${spec.at}`,
    answer: String(spec.answer),
    options: numberOptions(spec.answer, candidates, random, { min: 0, max: 100 }),
    payload: {
      promptKey: `${PREFIX}.table.prompt.${spec.hide}`,
      visual: { kind: 'table', corner: TIMES, colHeads, rowHeads: [rowHead], cells: [cells] },
      response: responseFor(difficulty),
      optionMode: 'text',
      explainKey: `${PREFIX}.table.explain.${spec.hide}`,
    },
    grade: sameNumber(spec.answer),
  });
};

// --- 1.16 compare multiplication and division expressions ----------------------------

export interface Expr {
  a: number;
  op: '×' | '÷';
  b: number;
}

export const exprText = (expr: Expr) => `${expr.a} ${expr.op} ${expr.b}`;
export const exprValue = (expr: Expr): number => evalSimple(expr.a, expr.op, expr.b) as number;

export interface CompareSpec {
  left: Expr;
  right: Expr;
  sign: '>' | '<' | '=';
  /** The reason that lets the child decide without computing, or `compute` for mixed expressions. */
  reason: 'sameFactor' | 'swap' | 'sameDividend' | 'compute';
}

export const signOf = (l: number, r: number): '>' | '<' | '=' => (l > r ? '>' : l < r ? '<' : '=');

export function generateCompareMD(difficulty: B8Difficulty, random: RandomSource): CompareSpec {
  const reasons: CompareSpec['reason'][] = difficulty === 'basic' ? ['sameFactor', 'swap'] : difficulty === 'intermediate' ? ['sameFactor', 'swap', 'sameDividend'] : ['compute', 'sameDividend', 'sameFactor'];
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const reason = pick(random, reasons);
    let left: Expr;
    let right: Expr;
    if (reason === 'sameFactor') {
      const a = pick(random, TABLE_NUMBERS);
      const b = randomIn(random, 2, 10);
      let c = randomIn(random, 2, 10);
      if (c === b) c = b === 10 ? 9 : b + 1;
      left = { a, op: '×', b };
      right = random() < 0.5 ? { a, op: '×', b: c } : { a: c, op: '×', b: a };
    } else if (reason === 'swap') {
      const a = randomIn(random, 2, 10);
      const b = randomIn(random, 2, 10);
      left = { a, op: '×', b };
      right = { a: b, op: '×', b: a };
    } else if (reason === 'sameDividend') {
      const divisors = [2, 4, 5, 10];
      const total = pick(random, [20, 40, 60, 80, 100]);
      const x = pick(random, divisors);
      let y = pick(random, divisors);
      if (y === x) y = x === 10 ? 5 : 10;
      left = { a: total, op: '÷', b: x };
      right = { a: total, op: '÷', b: y };
    } else {
      const a = randomIn(random, 2, 10);
      const b = pick(random, TABLE_NUMBERS);
      const divisor = pick(random, [2, 4, 5]);
      const quotient = randomIn(random, 2, 10);
      left = { a, op: '×', b };
      right = { a: divisor * quotient, op: '÷', b: divisor };
    }
    if (random() < 0.5) [left, right] = [right, left];
    return { left, right, sign: signOf(exprValue(left), exprValue(right)), reason };
  }
  throw new Error('generateCompareMD: no spec');
}

const compareMDQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number): TrainingQuestion<B8Payload> => {
  const spec = generateCompareMD(difficulty, random);
  return makeQuestion({
    id: `b8cm-${index}`,
    prompt: `${exprText(spec.left)} ? ${exprText(spec.right)}`,
    answer: spec.sign,
    options: ['>', '=', '<'],
    payload: {
      promptKey: `${PREFIX}.compare.prompt`,
      math: `${exprText(spec.left)}  ?  ${exprText(spec.right)}`,
      visual: { kind: 'none' },
      response: 'choice',
      optionMode: 'text',
      explainKey: `${PREFIX}.compare.explain.${spec.reason}`,
    },
  });
};

// --- 1.14 zero and one ---------------------------------------------------------------

export interface ZeroOneSpec {
  text: string;
  n: number;
  answer: number;
  kind: 'timesOne' | 'timesZero' | 'zeroDivided' | 'dividedByOne' | 'dividedBySelf';
}

export function generateZeroOne(difficulty: B8Difficulty, random: RandomSource): ZeroOneSpec {
  const n = difficulty === 'hard' ? randomIn(random, 11, 100) : randomIn(random, 2, 10);
  const kinds: ZeroOneSpec['kind'][] = difficulty === 'basic' ? ['timesOne', 'timesZero'] : ['timesOne', 'timesZero', 'zeroDivided', 'dividedByOne', 'dividedBySelf'];
  const kind = pick(random, kinds);
  const flip = random() < 0.5;
  switch (kind) {
    case 'timesOne':
      return { kind, n, answer: n, text: flip ? `${n} ${TIMES} 1` : `1 ${TIMES} ${n}` };
    case 'timesZero':
      return { kind, n, answer: 0, text: flip ? `${n} ${TIMES} 0` : `0 ${TIMES} ${n}` };
    case 'zeroDivided':
      return { kind, n, answer: 0, text: `0 ${DIVIDE} ${n}` };
    case 'dividedByOne':
      return { kind, n, answer: n, text: `${n} ${DIVIDE} 1` };
    default:
      return { kind, n, answer: 1, text: `${n} ${DIVIDE} ${n}` };
  }
}

const zeroOneQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number): TrainingQuestion<B8Payload> => {
  const spec = generateZeroOne(difficulty, random);
  const n = spec.n;
  return makeQuestion({
    id: `b8zo-${index}`,
    prompt: spec.text,
    answer: String(spec.answer),
    options: numberOptions(spec.answer, [0, 1, n, n + 1, spec.answer + 1, spec.answer + 10], random),
    payload: {
      promptKey: `${PREFIX}.zeroOne.prompt`,
      math: `${spec.text} = ?`,
      visual: { kind: 'none' },
      response: responseFor(difficulty),
      optionMode: 'text',
      explainKey: `${PREFIX}.zeroOne.explain.${spec.kind}`,
    },
    grade: sameNumber(spec.answer),
  });
};

export const MULT_BUILDERS: Record<MultSkillId, B8Builder> = {
  b8Terms: builderFor(termsQuestion),
  b8Template: builderFor(templateQuestion),
  b8Table: builderFor(tableQuestion),
  b8CompareMD: builderFor(compareMDQuestion),
  b8ZeroOne: builderFor(zeroOneQuestion),
};

export const multActivities: TrainingActivityDefinition<B8Payload>[] = MULT_SKILL_IDS.map((id) => createB8Activity(id, `${PREFIX}.skills.${id}`, MULT_BUILDERS[id]));
