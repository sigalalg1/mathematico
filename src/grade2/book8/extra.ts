import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import type { RandomSource } from '../../utils/random';
import { DIVIDE, MINUS, PLUS, TIMES, B8_PREFIX, builderFor, createB8Activity, makeQuestion, numberOptions, pick, randomIn, responseFor, sameNumber, textOptions, type B8Builder } from './common';
import { fitsTemplate } from './mult';
import type { B8Difficulty, B8Payload, Hidden } from './types';

/**
 * Extra arithmetic from the Shvilim book 7 summary (grade 2): can the sharing
 * be equal and the remainder (2), matching a division to its multiplication
 * (3), the add/subtract relation and checking by the opposite operation (7)
 * and sum pyramids (7). Everything here needs verification.
 */

export type ExtraMultSkillId = 'b8Possible' | 'b8FactMatch';
export type ExtraOpsSkillId = 'b8Inverse' | 'b8Pyramid';
export const EXTRA_MULT_IDS: ExtraMultSkillId[] = ['b8Possible', 'b8FactMatch'];
export const EXTRA_OPS_IDS: ExtraOpsSkillId[] = ['b8Inverse', 'b8Pyramid'];
const MP = `${B8_PREFIX}.mult`;
const OP = `${B8_PREFIX}.ops`;

// --- can it be shared equally? --------------------------------------------------------------

export interface PossibleSpec {
  total: number;
  parts: number;
  quotient: number;
  remainder: number;
}

export function generatePossible(random: RandomSource): PossibleSpec {
  for (;;) {
    const parts = randomIn(random, 2, 10);
    const total = randomIn(random, 11, 50);
    if (total > parts) return { total, parts, quotient: Math.floor(total / parts), remainder: total % parts };
  }
}

const possibleQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number): TrainingQuestion<B8Payload> => {
  let spec = generatePossible(random);
  if (difficulty === 'basic') {
    // Half of the yes/no questions are exact.
    const exact = random() < 0.5;
    for (let attempt = 0; attempt < 100 && (spec.remainder === 0) !== exact; attempt += 1) spec = generatePossible(random);
    const answer = spec.remainder === 0 ? 'yes' : 'no';
    return makeQuestion({
      id: `b8po-${index}`,
      prompt: `${spec.total}/${spec.parts}`,
      answer,
      options: ['yes', 'no'],
      payload: {
        promptKey: `${MP}.possible.promptYesNo`,
        promptParams: { total: spec.total, parts: spec.parts },
        visual: { kind: 'none' },
        response: 'choice',
        optionMode: 'term',
        explainKey: `${MP}.possible.explainYesNo`,
      },
    });
  }
  const left = difficulty === 'hard';
  const answer = left ? spec.remainder : spec.quotient;
  return makeQuestion({
    id: `b8po-${index}`,
    prompt: `${spec.total}/${spec.parts}${left ? 'r' : 'q'}`,
    answer: String(answer),
    options: numberOptions(answer, [spec.quotient, spec.remainder, spec.quotient + 1, spec.quotient - 1, spec.parts - spec.remainder], random, { min: 0, max: 50 }),
    payload: {
      promptKey: `${MP}.possible.${left ? 'promptLeft' : 'promptFull'}`,
      promptParams: { total: spec.total, parts: spec.parts },
      visual: { kind: 'none' },
      response: responseFor(difficulty),
      optionMode: 'text',
      explainKey: `${MP}.possible.${left ? 'explainLeft' : 'explainFull'}`,
    },
    grade: sameNumber(answer),
  });
};

// --- division and its multiplication fact ------------------------------------------------------

const factMatchQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number): TrainingQuestion<B8Payload> => {
  const b = pick(random, [2, 3, 4, 5, 6, 7, 8, 9, 10]);
  let c = randomIn(random, 2, 10);
  if (c === b) c = b === 10 ? 9 : b + 1;
  const total = b * c;
  const spec = { containers: b, each: c, total };
  const division = `${total} ${DIVIDE} ${b} = ${c}`;
  const fits = (value: string) => fitsTemplate(value, spec, 'mult');
  const right = `${c} ${TIMES} ${b} = ${total}`;
  const wrongs = [`${b} ${TIMES} ${c} = ${total + b}`, `${total} ${TIMES} ${b} = ${c}`, `${b} ${TIMES} ${total} = ${c}`, `${b} ${TIMES} ${c} = ${total - c}`, `${b} ${PLUS} ${c} = ${total}`];
  if (difficulty === 'basic') {
    return makeQuestion({
      id: `b8fm-${index}`,
      prompt: division,
      answer: right,
      options: textOptions(right, wrongs, fits, random),
      payload: { promptKey: `${MP}.factMatch.promptMatch`, math: division, visual: { kind: 'none' }, response: 'choice', optionMode: 'text', explainKey: `${MP}.factMatch.explain` },
      grade: fits,
    });
  }
  if (difficulty === 'intermediate') {
    const isTrue = random() < 0.5;
    const shown = isTrue ? pick(random, [right, `${b} ${TIMES} ${c} = ${total}`]) : pick(random, wrongs.slice(0, 3));
    const answer = isTrue ? 'yes' : 'no';
    return makeQuestion({
      id: `b8fm-${index}`,
      prompt: `${division} ${shown}`,
      answer,
      options: ['yes', 'no'],
      payload: { promptKey: `${MP}.factMatch.promptTrue`, math: `${division}\n${shown}`, visual: { kind: 'none' }, response: 'choice', optionMode: 'term', explainKey: `${MP}.factMatch.explain` },
    });
  }
  return makeQuestion({
    id: `b8fm-${index}`,
    prompt: division,
    answer: right,
    options: textOptions(right, wrongs, fits, random),
    payload: { promptKey: `${MP}.factMatch.promptWrite`, math: division, visual: { kind: 'none' }, response: 'sentence', optionMode: 'text', explainKey: `${MP}.factMatch.explain` },
    grade: fits,
  });
};

// --- add/subtract relation --------------------------------------------------------------------------

const inverseQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number): TrainingQuestion<B8Payload> => {
  const a = randomIn(random, 11, 80);
  const b = randomIn(random, 11, Math.min(80, 99 - a));
  const c = a + b;
  // basic: from a + b = c ask c - b; intermediate: check a subtraction by addition; hard: c - a or the check, typed.
  const kind = difficulty === 'basic' ? 'sub' : difficulty === 'intermediate' ? 'check' : pick(random, ['sub', 'check'] as const);
  const answer = kind === 'sub' ? (difficulty === 'hard' && random() < 0.5 ? b : a) : c;
  const subtrahend = kind === 'sub' ? (answer === a ? b : a) : b;
  const math = kind === 'sub' ? `${a} ${PLUS} ${b} = ${c}\n${c} ${MINUS} ${subtrahend} = ?` : `${c} ${MINUS} ${b} = ${a}\n${a} ${PLUS} ${b} = ?`;
  return makeQuestion({
    id: `b8iv-${index}`,
    prompt: math,
    answer: String(answer),
    options: numberOptions(answer, [c, a, b, answer + 1, answer - 1, answer + 10], random),
    payload: { promptKey: `${OP}.inverse.prompt.${kind}`, math, visual: { kind: 'none' }, response: responseFor(difficulty), optionMode: 'text', explainKey: `${OP}.inverse.explain.${kind}` },
    grade: sameNumber(answer),
  });
};

// --- sum pyramid -------------------------------------------------------------------------------------

export interface PyramidSpec {
  base: [number, number, number];
  mid: [number, number];
  top: number;
  hidden: 'top' | 'mid' | 'base';
  at: number;
  answer: number;
}

export function generatePyramid(difficulty: B8Difficulty, random: RandomSource): PyramidSpec {
  const max = difficulty === 'basic' ? 10 : difficulty === 'intermediate' ? 20 : 25;
  const base: [number, number, number] = [randomIn(random, 1, max), randomIn(random, 1, max), randomIn(random, 1, max)];
  const mid: [number, number] = [base[0] + base[1], base[1] + base[2]];
  const top = mid[0] + mid[1];
  const hidden = difficulty === 'basic' ? pick(random, ['top', 'mid'] as const) : 'base';
  const at = hidden === 'top' ? 0 : hidden === 'mid' ? randomIn(random, 0, 1) : randomIn(random, 0, 2);
  const answer = hidden === 'top' ? top : hidden === 'mid' ? mid[at] : base[at];
  return { base, mid, top, hidden, at, answer };
}

const pyramidQuestion = (difficulty: B8Difficulty, random: RandomSource, index: number): TrainingQuestion<B8Payload> => {
  const s = generatePyramid(difficulty, random);
  const rows: Hidden[][] = [[s.top], [...s.mid], [...s.base]];
  const row = s.hidden === 'top' ? 0 : s.hidden === 'mid' ? 1 : 2;
  rows[row][s.at] = null;
  return makeQuestion({
    id: `b8py-${index}`,
    prompt: `${s.base.join(',')} ${s.hidden}${s.at}`,
    answer: String(s.answer),
    options: numberOptions(s.answer, [s.answer + 1, s.answer - 1, s.answer + 10, s.answer - 10, s.answer + 2], random),
    payload: { promptKey: `${OP}.pyramid.prompt`, visual: { kind: 'pyramid', rows }, response: responseFor(difficulty), optionMode: 'text', explainKey: `${OP}.pyramid.explain.${s.hidden}` },
    grade: sameNumber(s.answer),
  });
};

export const EXTRA_BUILDERS: Record<ExtraMultSkillId | ExtraOpsSkillId, B8Builder> = {
  b8Possible: builderFor(possibleQuestion),
  b8FactMatch: builderFor(factMatchQuestion),
  b8Inverse: builderFor(inverseQuestion),
  b8Pyramid: builderFor(pyramidQuestion),
};

export const extraMultActivities: TrainingActivityDefinition<B8Payload>[] = EXTRA_MULT_IDS.map((id) => createB8Activity(id, `${MP}.skills.${id}`, EXTRA_BUILDERS[id]));
export const extraOpsActivities: TrainingActivityDefinition<B8Payload>[] = EXTRA_OPS_IDS.map((id) => createB8Activity(id, `${OP}.skills.${id}`, EXTRA_BUILDERS[id]));
