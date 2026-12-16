import type { TrainingQuestion } from '../../types/training';
import type { RandomSource } from '../../utils/random';
import { MINUS, PLUS, B57_PREFIX, builderFor, createB57Activity, makeQuestion, numberOptions, pick, randomIn, responseFor, sameNumber, type B57Builder } from './common';
import type { B57Difficulty, B57Payload, JumpStep } from './types';

/**
 * Book 6, chapter "subtraction with regrouping" (pp. 88-109: 100 - 1) and book 7, chapter
 * "vertical addition and subtraction" (pp. 74-100: jumps on an empty number line, adding
 * tens and ones separately, 100 - 42) (B-6-08, B-7-06, B-7-07).
 */

export type OpsSkillId = 'g2b57SubFrom100' | 'g2b57JumpAdd' | 'g2b57JumpSub' | 'g2b57SplitAdd';
export const OPS_SKILL_IDS: OpsSkillId[] = ['g2b57SubFrom100', 'g2b57JumpAdd', 'g2b57JumpSub', 'g2b57SplitAdd'];
const PREFIX = `${B57_PREFIX}.ops`;

// --- subtracting from 100 ----------------------------------------------------------------------------

export interface SubFrom100Spec {
  kind: 'result' | 'missing';
  subtrahend: number;
  answer: number;
}

export function generateSubFrom100(difficulty: B57Difficulty, random: RandomSource): SubFrom100Spec {
  if (difficulty === 'basic') {
    const subtrahend = random() < 0.5 ? randomIn(random, 1, 9) : randomIn(random, 1, 9) * 10;
    return { kind: 'result', subtrahend, answer: 100 - subtrahend };
  }
  if (difficulty === 'intermediate') {
    let subtrahend = randomIn(random, 11, 99);
    if (subtrahend % 10 === 0) subtrahend += 3;
    return { kind: 'result', subtrahend, answer: 100 - subtrahend };
  }
  if (random() < 0.5) {
    let subtrahend = randomIn(random, 11, 99);
    if (subtrahend % 10 === 0) subtrahend += 7;
    return { kind: 'result', subtrahend, answer: 100 - subtrahend };
  }
  const result = randomIn(random, 6, 94);
  return { kind: 'missing', subtrahend: 100 - result, answer: 100 - result };
}

const subFrom100Question = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generateSubFrom100(difficulty, random);
  const { subtrahend } = spec;
  const result = 100 - subtrahend;
  const slips = [result + 10, result - 10, result + 1, result - 1, subtrahend, Number(`${9 - Math.floor(subtrahend / 10)}${subtrahend % 10}`)];
  if (spec.kind === 'missing') {
    return makeQuestion({
      id: `g2b57s1-${index}`,
      prompt: `100 ${MINUS} ? = ${result}`,
      answer: String(spec.answer),
      options: numberOptions(spec.answer, slips, random, { min: 1, max: 99 }),
      payload: { promptKey: `${PREFIX}.subFrom100.promptMissing`, math: `100 ${MINUS} ? = ${result}`, visual: { kind: 'none' }, response: 'entry', optionMode: 'text', explainKey: `${PREFIX}.subFrom100.explain.missing` },
      grade: sameNumber(spec.answer),
    });
  }
  const resultMask = String(result)
    .split('')
    .map(() => '?')
    .join('');
  return makeQuestion({
    id: `g2b57s1-${index}`,
    prompt: `100 ${MINUS} ${subtrahend}`,
    answer: String(result),
    options: numberOptions(result, slips, random, { min: 0, max: 99 }),
    payload: {
      promptKey: `${PREFIX}.subFrom100.prompt`,
      visual: { kind: 'column', op: MINUS, top: '100', bottom: String(subtrahend), result: resultMask },
      response: responseFor(difficulty),
      optionMode: 'text',
      explainKey: `${PREFIX}.subFrom100.explain.result`,
    },
    grade: sameNumber(result),
  });
};

// --- jumps on an empty number line: adding ---------------------------------------------------------------------

export interface JumpAddSpec {
  a: number;
  b: number;
  steps: { delta: number; to: number }[];
  /** Which landing is hidden: an index into `steps`. */
  hidden: number;
  answer: number;
}

/** a + b as tens first, then to the next ten if the ones carry, then the rest. */
export function generateJumpAdd(difficulty: B57Difficulty, random: RandomSource): JumpAddSpec {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const a = randomIn(random, 11, difficulty === 'basic' ? 58 : 78);
    const b = difficulty === 'basic' ? randomIn(random, 11, 40) : randomIn(random, 12, 49);
    const onesSum = (a % 10) + (b % 10);
    const carries = onesSum >= 10;
    if (difficulty === 'basic' ? carries || b % 10 === 0 : !carries && difficulty !== 'hard') continue;
    if (a + b > 99 || b % 10 === 0 || a % 10 === 0 || (carries && onesSum === 10)) continue;
    const afterTens = a + Math.floor(b / 10) * 10;
    const steps: { delta: number; to: number }[] = [{ delta: Math.floor(b / 10) * 10, to: afterTens }];
    if (carries) {
      const toNext = 10 - (a % 10);
      steps.push({ delta: toNext, to: afterTens + toNext }, { delta: (b % 10) - toNext, to: a + b });
    } else {
      steps.push({ delta: b % 10, to: a + b });
    }
    const hidden = difficulty === 'hard' ? steps.length - 1 : randomIn(random, 0, steps.length - 1);
    return { a, b, steps, hidden, answer: steps[hidden].to as number };
  }
  throw new Error('generateJumpAdd: no spec');
}

const jumpAddQuestion = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generateJumpAdd(difficulty, random);
  const steps: JumpStep[] = spec.steps.map((step, i) => ({ delta: step.delta, to: i === spec.hidden ? null : step.to }));
  return makeQuestion({
    id: `g2b57ja-${index}`,
    prompt: `${spec.a} ${PLUS} ${spec.b}`,
    answer: String(spec.answer),
    options: numberOptions(spec.answer, [spec.answer + 1, spec.answer - 1, spec.answer + 10, spec.answer - 10, spec.a + spec.b + 10], random, { min: 10, max: 120 }),
    payload: {
      promptKey: `${PREFIX}.jumpAdd.${spec.hidden === spec.steps.length - 1 ? 'promptSum' : 'promptLanding'}`,
      math: `${spec.a} ${PLUS} ${spec.b}`,
      visual: { kind: 'jumps', start: spec.a, steps },
      response: responseFor(difficulty),
      optionMode: 'text',
      explainKey: `${PREFIX}.jumpAdd.explain`,
    },
    grade: sameNumber(spec.answer),
  });
};

// --- jumps on an empty number line: subtracting -------------------------------------------------------------------

export interface JumpSubSpec {
  kind: 'back' | 'complement' | 'difference';
  a: number;
  b: number;
  steps: JumpStep[];
  start: number;
  answer: number;
}

export function generateJumpSub(difficulty: B57Difficulty, random: RandomSource): JumpSubSpec {
  const kind: JumpSubSpec['kind'] = difficulty === 'basic' ? 'back' : difficulty === 'intermediate' ? pick(random, ['back', 'complement'] as const) : pick(random, ['complement', 'difference'] as const);
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const a = randomIn(random, 31, 95);
    const b = randomIn(random, 12, Math.min(a - 5, 59));
    const regroup = (a % 10) < (b % 10);
    if (a % 10 === 0) continue;
    if (difficulty === 'basic' && (regroup || b % 10 === 0 || a % 10 === 0)) continue;
    if (difficulty !== 'basic' && !regroup) continue;
    const diff = a - b;
    if (kind === 'back') {
      // a - tens of b, then to the ten below, then the rest
      const tens = Math.floor(b / 10) * 10;
      const afterTens = a - tens;
      const ones = b % 10;
      const steps: JumpStep[] = [{ delta: -tens, to: afterTens }];
      if (regroup) {
        const toTen = a % 10;
        steps.push({ delta: -toTen, to: afterTens - toTen }, { delta: -(ones - toTen), to: diff });
      } else {
        steps.push({ delta: -ones, to: diff });
      }
      const hidden = difficulty === 'basic' ? randomIn(random, 0, steps.length - 1) : steps.length - 1;
      return { kind, a, b, start: a, steps: steps.map((s, i) => ({ ...s, to: i === hidden ? null : s.to })), answer: steps[hidden].to as number };
    }
    if (kind === 'complement') {
      // from b up to a: to the next ten, then the tens, then the rest; the last jump is hidden
      const toTen = 10 - (b % 10);
      const afterTen = b + toTen;
      const tens = Math.floor((a - afterTen) / 10) * 10;
      const rest = a - afterTen - tens;
      if (tens <= 0 || rest <= 0) continue;
      const steps: JumpStep[] = [
        { delta: toTen, to: afterTen },
        { delta: tens, to: afterTen + tens },
        { delta: null, to: a },
      ];
      return { kind, a, b, start: b, steps, answer: rest };
    }
    return { kind, a, b, start: b, steps: [{ delta: null, to: a }], answer: diff };
  }
  throw new Error('generateJumpSub: no spec');
}

const jumpSubQuestion = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generateJumpSub(difficulty, random);
  const response = spec.kind === 'back' ? responseFor(difficulty) : difficulty === 'hard' ? 'entry' : 'choice';
  const promptKey = spec.kind === 'back' ? (spec.steps[spec.steps.length - 1].to === null ? 'promptBackResult' : 'promptBackLanding') : spec.kind === 'complement' ? 'promptComplement' : 'promptDifference';
  return makeQuestion({
    id: `g2b57js-${index}`,
    prompt: `${spec.a} ${MINUS} ${spec.b}`,
    answer: String(spec.answer),
    options: numberOptions(spec.answer, [spec.answer + 1, spec.answer - 1, spec.answer + 10, spec.answer - 10, spec.a - spec.b + 2], random, { min: 1, max: 99 }),
    payload: {
      promptKey: `${PREFIX}.jumpSub.${promptKey}`,
      math: spec.kind === 'back' ? `${spec.a} ${MINUS} ${spec.b}` : spec.kind === 'difference' ? `${spec.a} = ? ${PLUS} ${spec.b}` : undefined,
      visual: { kind: 'jumps', start: spec.start, steps: spec.steps },
      response,
      optionMode: 'text',
      explainKey: `${PREFIX}.jumpSub.explain.${spec.kind}`,
    },
    grade: sameNumber(spec.answer),
  });
};

// --- adding tens and ones separately -------------------------------------------------------------------------------

export interface SplitAddSpec {
  a: number;
  b: number;
  tens: number;
  ones: number;
  ask: 'tens' | 'ones' | 'total';
  answer: number;
}

export function generateSplitAdd(difficulty: B57Difficulty, random: RandomSource): SplitAddSpec {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const a = randomIn(random, 11, 78);
    const b = randomIn(random, 11, 49);
    if (a + b > 99 || a % 10 === 0 || b % 10 === 0) continue;
    const ones = (a % 10) + (b % 10);
    const tens = Math.floor(a / 10) * 10 + Math.floor(b / 10) * 10;
    const carries = ones >= 10;
    if (difficulty === 'basic' && carries) continue;
    if (difficulty !== 'basic' && !carries) continue;
    const ask = difficulty === 'basic' ? pick(random, ['tens', 'ones'] as const) : difficulty === 'intermediate' ? pick(random, ['ones', 'total'] as const) : 'total';
    return { a, b, tens, ones, ask, answer: ask === 'tens' ? tens : ask === 'ones' ? ones : a + b };
  }
  throw new Error('generateSplitAdd: no spec');
}

const splitAddQuestion = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generateSplitAdd(difficulty, random);
  const { a, b } = spec;
  const tensLine = `${Math.floor(a / 10) * 10} ${PLUS} ${Math.floor(b / 10) * 10} = ${spec.ask === 'tens' ? '?' : spec.tens}`;
  const onesLine = `${a % 10} ${PLUS} ${b % 10} = ${spec.ask === 'ones' ? '?' : spec.ones}`;
  const totalLine = `${spec.tens} ${PLUS} ${spec.ones} = ?`;
  const lines = spec.ask === 'total' ? [tensLine, onesLine, totalLine] : [tensLine, onesLine];
  return makeQuestion({
    id: `g2b57sa-${index}`,
    prompt: `${a} ${PLUS} ${b}`,
    answer: String(spec.answer),
    options: numberOptions(spec.answer, [spec.answer + 10, spec.answer - 10, spec.answer + 1, spec.answer - 1, spec.tens, spec.ones], random, { min: 0, max: 120 }),
    payload: {
      promptKey: `${PREFIX}.splitAdd.${spec.ask === 'tens' ? 'promptTens' : spec.ask === 'ones' ? 'promptOnes' : 'promptTotal'}`,
      math: `${a} ${PLUS} ${b}`,
      visual: difficulty === 'hard' ? { kind: 'none' } : { kind: 'lines', lines },
      response: responseFor(difficulty),
      optionMode: 'text',
      explainKey: `${PREFIX}.splitAdd.explain.${spec.ask}`,
    },
    grade: sameNumber(spec.answer),
  });
};

export const OPS_BUILDERS: Record<OpsSkillId, B57Builder> = {
  g2b57SubFrom100: builderFor(subFrom100Question),
  g2b57JumpAdd: builderFor(jumpAddQuestion),
  g2b57JumpSub: builderFor(jumpSubQuestion),
  g2b57SplitAdd: builderFor(splitAddQuestion),
};

const NAMES: Record<OpsSkillId, string> = {
  g2b57SubFrom100: 'subFrom100',
  g2b57JumpAdd: 'jumpAdd',
  g2b57JumpSub: 'jumpSub',
  g2b57SplitAdd: 'splitAdd',
};

export const opsActivities = OPS_SKILL_IDS.map((id) => createB57Activity(id, `${PREFIX}.${NAMES[id]}`, OPS_BUILDERS[id]));
