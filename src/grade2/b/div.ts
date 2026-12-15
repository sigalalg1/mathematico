import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import { randomInt, type RandomSource } from '../../utils/random';
import {
  DIVIDE,
  MINUS,
  TIMES,
  builderFor,
  createG2Activity,
  makeQuestion,
  parseWholeNumber,
  pick,
  pickDistractors,
  pickTextDistractors,
  shuffled,
  type G2Builder,
} from './common';
import { isDivisionOf, isFamilyDivision } from './sentence';
import type { G2Difficulty, G2Payload, G2Visual } from './types';

/**
 * B06 - the meaning of division (sharing equally, grouping) and B07 - the
 * relation between multiplication and division (fact families, the missing
 * factor).
 *
 * Decision (not a verified curriculum requirement): Grade 2 division here has
 * NO remainders. Every dividend is the product of two whole numbers and stays
 * at 50 or below.
 */

export type DivMeaningSkillId = 'g2DivShare' | 'g2DivGroup' | 'g2DivSentence' | 'g2FactFamily' | 'g2MissingFactor';
export const DIV_MEANING_SKILL_IDS: DivMeaningSkillId[] = ['g2DivShare', 'g2DivGroup', 'g2DivSentence', 'g2FactFamily', 'g2MissingFactor'];

const PREFIX = 'grade2b.div';

export const DIV_MEANING_MAX_TOTAL = 50;

/** Things that can be shared or grouped; copy lives under `grade2b.items.*`. All are plural nouns without adjectives, so no gender agreement is needed. */
export const STORY_ITEMS = ['apple', 'star', 'ball', 'cookie', 'sticker', 'flower'] as const;

export interface DivSpec {
  total: number;
  /** Number of plates (sharing) or of bags (grouping). */
  parts: number;
  /** Objects on each plate or in each bag. */
  per: number;
}

function spec(parts: number, per: number): DivSpec {
  return { total: parts * per, parts, per };
}

function itemParam(random: RandomSource): string {
  return `i18n:grade2b.items.${pick(random, STORY_ITEMS)}`;
}

function numberOptions(answer: number, candidates: number[], random: RandomSource, min = 1) {
  const wrong = pickDistractors(answer, candidates, { min, max: 100 });
  return shuffled([answer, ...wrong].map(String), random);
}

// --- B06a: sharing equally -----------------------------------------------------

export function generateShare(difficulty: G2Difficulty, random: RandomSource): DivSpec {
  if (difficulty === 'basic') return spec(randomInt(random, 2, 5), randomInt(random, 2, 5));
  if (difficulty === 'intermediate') return spec(pick(random, [2, 3, 4, 5, 10]), randomInt(random, 2, 5));
  return spec(randomInt(random, 2, 5), randomInt(random, 2, 10));
}

const shareQuestion = (difficulty: G2Difficulty, random: RandomSource, index: number): TrainingQuestion<G2Payload> => {
  const { total, parts, per } = generateShare(difficulty, random);
  const candidates = [parts, per + 1, per - 1, total - parts, per + parts, per + 2];
  const visual: G2Visual = difficulty === 'hard' ? { kind: 'none' } : { kind: 'share', total, parts, per, mode: difficulty === 'basic' ? 'dealt' : 'pile' };
  return makeQuestion({
    id: `g2dsh-${index}`,
    prompt: `${total} ${DIVIDE} ${parts}`,
    answer: String(per),
    options: numberOptions(per, candidates, random),
    payload: {
      promptKey: `${PREFIX}.share.prompt`,
      promptParams: { total, parts, item: itemParam(random) },
      visual,
      response: difficulty === 'hard' ? 'entry' : 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.share.explain`,
      explainParams: { total, parts },
    },
    grade: (value) => parseWholeNumber(value) === per,
  });
};

// --- B06b: grouping ------------------------------------------------------------

export function generateGroupDiv(difficulty: G2Difficulty, random: RandomSource): DivSpec {
  if (difficulty === 'basic') return spec(randomInt(random, 2, 5), randomInt(random, 2, 5));
  if (difficulty === 'intermediate') return spec(randomInt(random, 2, 5), pick(random, [2, 3, 4, 5, 10]));
  return spec(randomInt(random, 2, 10), randomInt(random, 2, 5));
}

const groupQuestion = (difficulty: G2Difficulty, random: RandomSource, index: number): TrainingQuestion<G2Payload> => {
  const { total, parts, per } = generateGroupDiv(difficulty, random);
  const candidates = [per, parts + 1, parts - 1, total - per, parts + per, parts + 2];
  const visual: G2Visual = difficulty === 'hard' ? { kind: 'none' } : { kind: 'share', total, parts, per, mode: difficulty === 'basic' ? 'grouped' : 'loose' };
  return makeQuestion({
    id: `g2dg-${index}`,
    prompt: `${total} ${DIVIDE} ${per}`,
    answer: String(parts),
    options: numberOptions(parts, candidates, random),
    payload: {
      promptKey: `${PREFIX}.group.prompt`,
      promptParams: { total, per, item: itemParam(random) },
      visual,
      response: difficulty === 'hard' ? 'entry' : 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.group.explain`,
      explainParams: { total, per },
    },
    grade: (value) => parseWholeNumber(value) === parts,
  });
};

// --- B06c: the division sentence of a story -----------------------------------

export function divisionDistractors(total: number, divisor: number): string[] {
  const quotient = total / divisor;
  const answer = `${total} ${DIVIDE} ${divisor}`;
  const candidates = [
    `${divisor} ${DIVIDE} ${total}`,
    `${total} ${MINUS} ${divisor}`,
    `${total} ${TIMES} ${divisor}`,
    `${total} + ${divisor}`,
    `${total} ${DIVIDE} ${quotient}`,
    `${total + divisor} ${DIVIDE} ${divisor}`,
  ];
  return pickTextDistractors(answer, candidates, (value) => isDivisionOf(value, total, divisor));
}

const sentenceQuestion = (difficulty: G2Difficulty, random: RandomSource, index: number): TrainingQuestion<G2Payload> => {
  const sharing = randomInt(random, 0, 1) === 0;
  const { total, parts, per } = difficulty === 'basic' ? spec(randomInt(random, 2, 5), randomInt(random, 2, 5)) : sharing ? generateShare('hard', random) : generateGroupDiv('hard', random);
  const divisor = sharing ? parts : per;
  const answer = `${total} ${DIVIDE} ${divisor}`;
  const story = sharing ? 'share' : 'group';
  const visual: G2Visual =
    difficulty === 'basic' ? { kind: 'share', total, parts, per, mode: sharing ? 'dealt' : 'grouped' } : { kind: 'none' };
  return makeQuestion({
    id: `g2dn-${index}`,
    prompt: answer,
    answer,
    options: shuffled([answer, ...divisionDistractors(total, divisor)], random),
    payload: {
      promptKey: `${PREFIX}.sentence.${story}`,
      promptParams: { total, parts, per, item: itemParam(random) },
      visual,
      response: difficulty === 'hard' ? 'sentence' : 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.sentence.explain`,
      explainParams: { total },
    },
    grade: (value) => isDivisionOf(value, total, divisor),
  });
};

// --- B07a: fact families -------------------------------------------------------

export interface FamilySpec {
  a: number;
  b: number;
  c: number;
}

export function generateFamily(difficulty: G2Difficulty, random: RandomSource): FamilySpec {
  for (;;) {
    const a = difficulty === 'basic' ? randomInt(random, 2, 5) : randomInt(random, 2, 10);
    const b = difficulty === 'basic' ? randomInt(random, 2, 5) : randomInt(random, 2, 10);
    // Two different factors, so the family really has four members; the product stays at 50 or below.
    if (a !== b && a * b <= DIV_MEANING_MAX_TOTAL) return { a, b, c: a * b };
  }
}

interface Equation {
  left: number;
  op: '×' | '÷';
  right: number;
  result: number;
}

export function equationText(e: Equation, hide?: 'left' | 'right' | 'result'): string {
  const left = hide === 'left' ? '?' : e.left;
  const right = hide === 'right' ? '?' : e.right;
  const result = hide === 'result' ? '?' : e.result;
  return `${left} ${e.op} ${right} = ${result}`;
}

export function isTrueEquation(e: Equation): boolean {
  return e.op === '×' ? e.left * e.right === e.result : e.right !== 0 && e.left / e.right === e.result;
}

/** The four true members of the family of `a x b = c`. */
export function familyMembers({ a, b, c }: FamilySpec): Equation[] {
  return [
    { left: a, op: '×', right: b, result: c },
    { left: b, op: '×', right: a, result: c },
    { left: c, op: '÷', right: a, result: b },
    { left: c, op: '÷', right: b, result: a },
  ];
}

/** Every false equation that can be written with the three numbers of the family, in the shape `x op y = z`. */
export function falseFamilyEquations({ a, b, c }: FamilySpec): Equation[] {
  const trio = [a, b, c];
  const result: Equation[] = [];
  for (const left of trio) {
    for (const right of trio) {
      for (const outcome of trio) {
        if (left === right || right === outcome || left === outcome) continue;
        for (const op of ['×', '÷'] as const) {
          const candidate: Equation = { left, op, right, result: outcome };
          if (!isTrueEquation(candidate)) result.push(candidate);
        }
      }
    }
  }
  return result;
}

const familyQuestion = (difficulty: G2Difficulty, random: RandomSource, index: number): TrainingQuestion<G2Payload> => {
  const family = generateFamily(difficulty, random);
  const { a, b, c } = family;
  const members = familyMembers(family);

  if (difficulty === 'basic') {
    const member = pick(random, members);
    const hide = 'result' as const;
    const answer = member.result;
    return makeQuestion({
      id: `g2ff-${index}`,
      prompt: equationText(member, hide),
      answer: String(answer),
      options: numberOptions(answer, [a, b, c, answer + 1, answer - 1, a + b], random),
      payload: {
        promptKey: `${PREFIX}.family.promptFill`,
        math: equationText(member, hide),
        visual: { kind: 'array', rows: a, cols: b },
        response: 'choice',
        optionStyle: 'text',
        explainKey: `${PREFIX}.family.explainFill`,
        explainParams: { a, b },
      },
      grade: (value) => parseWholeNumber(value) === answer,
    });
  }

  if (difficulty === 'intermediate') {
    // Which equation belongs to the family of the one shown? Exactly one option is true.
    const base = members[0];
    const answerEquation = pick(random, members.slice(1));
    const falses = shuffled(falseFamilyEquations(family), random).slice(0, 3);
    const answer = equationText(answerEquation);
    return makeQuestion({
      id: `g2ff-${index}`,
      prompt: equationText(base),
      answer,
      options: shuffled([answer, ...falses.map((e) => equationText(e))], random),
      payload: {
        promptKey: `${PREFIX}.family.promptWhich`,
        math: equationText(base),
        visual: { kind: 'none' },
        response: 'choice',
        optionStyle: 'text',
        explainKey: `${PREFIX}.family.explainWhich`,
        explainParams: { a, b },
      },
    });
  }

  const answer = equationText(members[2]);
  return makeQuestion({
    id: `g2ff-${index}`,
    prompt: equationText(members[0]),
    answer,
    options: shuffled([answer, ...falseFamilyEquations(family).slice(0, 3).map((e) => equationText(e))], random),
    payload: {
      promptKey: `${PREFIX}.family.promptWrite`,
      math: equationText(members[0]),
      visual: { kind: 'none' },
      response: 'sentence',
      optionStyle: 'text',
      explainKey: `${PREFIX}.family.explainWrite`,
      explainParams: { a, b },
    },
    grade: (value) => isFamilyDivision(value, a, b),
  });
};

// --- B07b: the missing factor ----------------------------------------------------

export type MissingForm = 'factorSecond' | 'factorFirst' | 'quotient' | 'divisor';

export interface MissingSpec {
  form: MissingForm;
  /** The known table number. */
  known: number;
  /** The other factor (the quotient in a division). */
  other: number;
  total: number;
  answer: number;
  text: string;
}

export function missingText(form: MissingForm, known: number, other: number): string {
  const total = known * other;
  switch (form) {
    case 'factorSecond':
      return `${known} ${TIMES} ? = ${total}`;
    case 'factorFirst':
      return `? ${TIMES} ${known} = ${total}`;
    case 'quotient':
      return `${total} ${DIVIDE} ${known} = ?`;
    case 'divisor':
      return `${total} ${DIVIDE} ? = ${other}`;
  }
}

export function generateMissing(difficulty: G2Difficulty, random: RandomSource): MissingSpec {
  const tables = difficulty === 'basic' ? [2, 5, 10] : [2, 4, 5, 10];
  const forms: MissingForm[] = difficulty === 'basic' ? ['factorSecond', 'quotient'] : ['factorSecond', 'factorFirst', 'quotient', 'divisor'];
  const form = pick(random, forms);
  const known = pick(random, tables);
  const maxOther = Math.min(difficulty === 'basic' ? 5 : 10, Math.floor(DIV_MEANING_MAX_TOTAL / known));
  const other = randomInt(random, 2, Math.max(2, maxOther));
  const answer = form === 'divisor' ? known : other;
  return { form, known, other, total: known * other, answer, text: missingText(form, known, other) };
}

const missingQuestion = (difficulty: G2Difficulty, random: RandomSource, index: number): TrainingQuestion<G2Payload> => {
  const { form, known, other, total, answer, text } = generateMissing(difficulty, random);
  const candidates = [answer + 1, answer - 1, total - known, known, other, answer + 2, known + other];
  return makeQuestion({
    id: `g2mf-${index}`,
    prompt: text,
    answer: String(answer),
    options: numberOptions(answer, candidates, random),
    payload: {
      promptKey: `${PREFIX}.missing.prompt`,
      math: text,
      visual: difficulty === 'basic' ? { kind: 'array', rows: known, cols: other } : { kind: 'none' },
      response: difficulty === 'hard' ? 'entry' : 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.missing.explain.${form}`,
      explainParams: { known, total },
    },
    grade: (value) => parseWholeNumber(value) === answer,
  });
};

export const DIV_MEANING_BUILDERS: Record<DivMeaningSkillId, G2Builder> = {
  g2DivShare: builderFor(shareQuestion),
  g2DivGroup: builderFor(groupQuestion),
  g2DivSentence: builderFor(sentenceQuestion),
  g2FactFamily: builderFor(familyQuestion),
  g2MissingFactor: builderFor(missingQuestion),
};

export const divMeaningActivities: TrainingActivityDefinition<G2Payload>[] = DIV_MEANING_SKILL_IDS.map((id) =>
  createG2Activity(id, `${PREFIX}.skills.${id}`, DIV_MEANING_BUILDERS[id]),
);
