/**
 * G7A-09, mixed review of the four triangle and quadrilateral topics:
 * questions of the four units side by side, plus a multi-step chain that
 * needs the triangle angle sum, an exterior angle, a bisector and a straight
 * line in one figure (the angle-property ideas of G7A-08 applied to a triangle).
 */
import { display } from '../exprTree';
import type { SignedDifficulty, SignedQuestion } from '../question';
import { triFromAngles, type Raw } from '../polygons/polyBuild';
import { defineAlgUnit } from './algKit';
import { eqUnit } from './triEquilateralQuestions';
import { isoUnit } from './triIsoscelesQuestions';
import { triSumUnit } from './triAngleSumQuestions';
import { quadUnit } from './quadAngleSumQuestions';
import { K, T, askedMark, chance, corner, degreeTraps, degreesAnswer, figure, makeFor, mark, placed, ri, sound, vertexNames, type Ctx } from './triKit';
import type { AngleMark } from '../polygons/polyModel';

const make = makeFor('triReview');

export const REVIEW_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['eq.eachAngle', 'iso.baseAngleEqual', 'sum.missingAngle', 'quad.missingAngle', 'sum.isoAngles', 'quad.splitDiagonal'],
  intermediate: ['eq.roofAngle', 'sum.exterior', 'sum.bisector', 'quad.reflex', 'iso.perimeter', 'mixChain'],
  advanced: ['sum.nested', 'quad.multiStep', 'mixChain', 'sum.isoCases', 'quad.concaveDiagonal', 'sum.crossLines'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const REVIEW_SKILLS: Record<string, string> = {
  mixChain: 'Triangle sum, exterior angle, bisector and straight line in one chain',
};

const UNITS = { eq: eqUnit, iso: isoUnit, sum: triSumUnit, quad: quadUnit } as const;

/** A question of one of the four topic units, re-labelled as a review question (its figure and checks are unchanged). */
const borrowed = (unit: keyof typeof UNITS, family: string) => (ctx: Ctx): SignedQuestion => {
  const source = UNITS[unit].build({ family, difficulty: ctx.difficulty, random: ctx.random, id: ctx.id });
  return { ...source, unit: 'triReview', family: `${unit}.${family}` };
};

const FREE = ['D', 'E', 'F', 'G', 'H', 'K', 'L', 'M', 'N', 'P', 'Q', 'R', 'S', 'T'];

function mixChain(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 3);
    const [A, B, C] = names;
    const free = FREE.filter((letter) => !names.includes(letter));
    const [d, e] = free;
    const a = ri(random, 30, 90);
    const b = ri(random, 30, 90);
    if ((a + b) % 2 !== 0 || a + b > 150) throw new Error('need an even exterior angle');
    const c = 180 - a - b;
    const half = (a + b) / 2;
    const raw: Raw = triFromAngles(a, b, c);
    const [cx, cy] = raw.C;
    raw.D = [cx + (cx - raw.B[0]) * 0.5, cy + (cy - raw.B[1]) * 0.5];
    const ca = [raw.A[0] - cx, raw.A[1] - cy];
    const cd = [raw.D[0] - cx, raw.D[1] - cy];
    const la = Math.hypot(ca[0], ca[1]);
    const ld = Math.hypot(cd[0], cd[1]);
    const bis = [ca[0] / la + cd[0] / ld, ca[1] / la + cd[1] / ld];
    const lb = Math.hypot(bis[0], bis[1]);
    raw.E = [cx + (bis[0] / lb) * ld * 0.9, cy + (bis[1] / lb) * ld * 0.9];
    const points = placed(raw, [A, B, C, d, e], random);
    const outline = [A, B, C];
    const askBCE = chance(random);
    const upper = mark(C, A, e, half, { ticks: 1 });
    const lower = mark(C, e, d, half, { ticks: 1 });
    const bce = mark(C, B, e, 180 - half, { level: 1 });
    const tag = askBCE ? askedMark(bce) : askedMark(upper);
    const marks: AngleMark[] = [corner(outline, A, a, { label: `${a}°` }), corner(outline, B, b, { label: `${b}°` }), askBCE ? upper : { ...tag.shown, ticks: 1 }, lower];
    if (askBCE) marks.push(tag.shown);
    const answer = askBCE ? 180 - half : half;
    return make(ctx, 'mixChain', {
      promptKey: K('review.q.mixChain'),
      promptValues: { name: `${A}${B}${C}`, line: `${B}${C}${d}`, ray: `${C}${e}`, ext: `∠${A}${C}${d}`, a: `${a}°`, b: `${b}°`, target: askBCE ? `∠${B}${C}${e}` : `∠${A}${C}${e}` },
      poly: figure(points, {
        outline,
        segments: [{ a: C, b: d, dashed: true }, { a: C, b: e }],
        angles: marks,
        reveal: [askBCE ? tag.revealed : { ...tag.revealed, ticks: 1 }],
        ask: askBCE ? { at: C, from: B, to: e } : { at: C, from: A, to: e },
        summary: 'bisector',
      }),
      response: degreesAnswer(answer),
      explanationKey: K('review.x.mixChain'),
      explanationValues: { a: `${a}°`, b: `${b}°`, ext: `${a + b}°`, half: `${half}°`, answer: `${answer}°` },
      steps: [display(`∠${A}${C}${d} = ${a}° + ${b}° = ${a + b}°`), display(`${a + b}° ÷ 2 = ${half}°`), ...(askBCE ? [display(`180° − ${half}° = ${180 - half}°`)] : [])],
      traps: degreeTraps(answer, askBCE ? [[half, T('stoppedAtHalf')], [a + b, T('stoppedAtExterior')], [180 - a - b, T('gaveInteriorC')]] : [[a + b, T('stoppedAtExterior')], [c, T('gaveInteriorC')], [180 - half, T('gaveSupplement')]]),
      answerText: `${answer}°`,
    });
  });
}

const builders: Record<string, (ctx: Ctx) => SignedQuestion> = { mixChain };
for (const families of Object.values(REVIEW_FAMILIES)) {
  for (const name of families) {
    if (name === 'mixChain') continue;
    const [unit, family] = name.split('.') as [keyof typeof UNITS, string];
    builders[name] = borrowed(unit, family);
  }
}

export const triReviewUnit = defineAlgUnit({
  id: 'triReview',
  prefix: 'triUnit.review',
  unit: 'triReview',
  families: REVIEW_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders,
});

export const triReviewActivity = triReviewUnit.activity;
