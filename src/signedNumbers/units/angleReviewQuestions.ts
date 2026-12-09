/**
 * G7A-08, mixed review of the four angle-property topics: questions of the
 * four units side by side, plus multi-step questions that need several ideas
 * in a row (crossing lines, a bisector, a straight line). The triangle angle
 * sum is deliberately not used: it comes later in the course.
 */
import { display } from '../exprTree';
import type { SignedDifficulty, SignedQuestion } from '../question';
import { defineAlgUnit } from './algKit';
import { sound } from './angleSumQuestions';
import { sumUnit } from './angleSumQuestions';
import { bisectorUnit } from './angleBisectorQuestions';
import { linearUnit } from './angleLinearQuestions';
import { verticalUnit } from './angleVerticalQuestions';
import { K, ang, degreeTraps, degreesAnswer, deg, figureOf, letters, makeFor, ri, type Ctx } from './angleKit';

const make = makeFor('angleReview');

export const REVIEW_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['sum.sumWhole', 'bis.halfFromWhole', 'lin.supplement', 'vert.oppositeEqual', 'lin.isLinearPair', 'vert.identifyPair'],
  intermediate: ['sum.chooseEquation', 'bis.nestedBisector', 'lin.ratioPair', 'vert.sumTwoVertical', 'mixAll', 'bis.isBisector'],
  advanced: ['mixAll', 'sum.determined', 'lin.notAdjacent', 'vert.threeLines', 'bis.linearBisectors', 'vert.chainSteps'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const REVIEW_SKILLS: Record<string, string> = {
  mixAll: 'Crossing lines, a bisector and a straight line in one question: vertical angles, half, supplement',
};

const UNITS = { sum: sumUnit, bis: bisectorUnit, lin: linearUnit, vert: verticalUnit } as const;

/** A question of one of the four topic units, re-labelled as a review question (its diagram and checks are unchanged). */
const borrowed = (unit: keyof typeof UNITS, family: string) => (ctx: Ctx): SignedQuestion => {
  const source = UNITS[unit].build({ family, difficulty: ctx.difficulty, random: ctx.random, id: ctx.id });
  return { ...source, unit: 'angleReview', family: `${unit}.${family}` };
};

function mixAll(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 5);
    const [A, B, C, D, E] = ids;
    const alpha = 2 * ri(random, 25, 65);
    const half = alpha / 2;
    const answer = 180 - half;
    const angle = figureOf(
      random,
      v,
      [A, B, C, D, E],
      [0, alpha, 180, 180 + alpha, 180 + half],
      [
        { from: A, to: B, value: alpha, label: deg(alpha), level: 0 },
        { from: C, to: E, value: half, ticks: 1, level: 0 },
        { from: E, to: D, value: half, ticks: 1, level: 0 },
        { from: E, to: B, value: answer, label: '?', level: 2, tone: 'warn' },
      ],
      { opposite: [[A, C], [B, D]], reveal: [{ from: E, to: B, value: answer, label: deg(answer), level: 2 }], ask: { from: E, to: B }, summary: 'cross' },
    );
    return make(ctx, 'mixAll', {
      promptKey: K('review.q.mixAll'),
      promptValues: { l1: `${A}${v}${C}`, l2: `${B}${v}${D}`, one: ang(random, A, v, B), a: deg(alpha), ray: `${v}${E}`, bis: ang(random, C, v, D), target: ang(random, E, v, B) },
      angle,
      response: degreesAnswer(answer),
      explanationKey: K('review.x.mixAll'),
      explanationValues: { a: deg(alpha), half: deg(half), answer: deg(answer), bis: `∠${C}${v}${D}`, half2: `∠${D}${v}${E}`, target: `∠${E}${v}${B}`, line: `${B}${v}${D}` },
      steps: [display(`∠${C}${v}${D} = ${alpha}°`), display(`∠${D}${v}${E} = ${alpha}° ÷ 2 = ${half}°`), display(`∠${E}${v}${B} = 180° − ${half}° = ${answer}°`)],
      traps: degreeTraps(answer, [[half, K('trap.stoppedAtHalf')], [180 - alpha, K('trap.wrongOne')], [alpha + half, K('trap.gaveSum')]]),
      answerText: deg(answer),
    });
  });
}

const builders: Record<string, (ctx: Ctx) => SignedQuestion> = { mixAll };
for (const families of Object.values(REVIEW_FAMILIES)) {
  for (const name of families) {
    if (name === 'mixAll') continue;
    const [unit, family] = name.split('.') as [keyof typeof UNITS, string];
    builders[name] = borrowed(unit, family);
  }
}

export const reviewUnit = defineAlgUnit({
  id: 'angleReview',
  prefix: 'angleUnit.review',
  unit: 'angleReview',
  families: REVIEW_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders,
});

export const reviewActivity = reviewUnit.activity;
