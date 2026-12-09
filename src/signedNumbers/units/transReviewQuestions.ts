/**
 * G7A-10, mixed review of the four topics (congruence, translation,
 * reflection, rotation): questions of the four units side by side, plus a chain
 * that combines a slide, a flip and a turn on one point. A reviewed question is
 * built by its own topic, so its figure and its checks are unchanged.
 */
import { rat } from '../rational';
import type { SignedDifficulty, SignedQuestion } from '../question';
import { pt, ptEq, type Pt } from '../plane/planeModel';
import { applyAll, applyMotion, type Motion, type Turns } from '../transform/motionModel';
import { defineAlgUnit } from './algKit';
import { congruentUnit } from './transCongruentQuestions';
import { translateUnit } from './transTranslateQuestions';
import { reflectUnit } from './transReflectQuestions';
import { rotateUnit } from './transRotateQuestions';
import { K, T, allInside, chance, makeFor, moveKey, named, pick, pointAnswer, prime, retry, ri, scene, shuffle, turnKey, fail, ptT, type Ctx } from './transKit';

const make = makeFor('transReview');

export const REVIEW_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['tr.imagePoint', 'rf.reflectAxis', 'rot.quarterOrigin', 'tr.classifyOne', 'cong.sameShape', 'rf.fixedPoints'],
  intermediate: ['tr.preimage', 'rf.offAxis', 'rot.offCenter', 'tr.classifyOne', 'cong.pairsCongruent', 'rot.findCenter'],
  advanced: ['mixChain', 'rf.composeReflect', 'rot.composeRot', 'cong.verdict', 'rf.axesCount', 'rot.symmetricTurns'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const REVIEW_SKILLS: Record<string, string> = {
  mixChain: 'A slide, a flip and a turn in a row: the order matters',
};

const UNITS = { cong: congruentUnit, tr: translateUnit, rf: reflectUnit, rot: rotateUnit } as const;

/** A question of one of the four topic units, re-labelled as a review question (its figure and checks are unchanged). */
const borrowed = (unit: keyof typeof UNITS, family: string) => (ctx: Ctx): SignedQuestion => {
  const source = UNITS[unit].build({ family, difficulty: ctx.difficulty, random: ctx.random, id: ctx.id });
  return { ...source, unit: 'transReview', family: `${unit}.${family}` };
};

type Step = { motion: Motion; key: string; values: Record<string, string | number> };

function makeStep(random: () => number, kind: 'slide' | 'flip' | 'turn'): Step {
  if (kind === 'slide') {
    const dx = ri(random, -4, 4);
    const dy = ri(random, -4, 4);
    if (dx === 0 && dy === 0) return makeStep(random, kind);
    const phrase = moveKey(dx, dy, 'common.stepMove');
    return { motion: { kind: 'translate', dx: rat(dx), dy: rat(dy) }, key: phrase.key, values: phrase.values };
  }
  if (kind === 'flip') {
    const axis = pick(random, ['xAxis', 'yAxis'] as const);
    return { motion: { kind: 'reflect', line: { kind: axis === 'xAxis' ? 'h' : 'v', c: rat(0) } }, key: K(`common.stepFlip.${axis}`), values: {} };
  }
  const turns = pick(random, [1, 2, 3] as const) as Turns;
  return { motion: { kind: 'rotate', center: pt(0, 0), turns }, key: K(`common.stepTurn.t${turns}`), values: {} };
}

function mixChain(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const kinds = shuffle(['slide', 'flip', 'turn'] as const, random);
    const steps = kinds.slice(0, 3).map((kind) => makeStep(random, kind));
    const p = pt(ri(random, -5, 5), ri(random, -5, 5));
    const stages: Pt[] = [p];
    for (const step of steps) stages.push(applyMotion(step.motion, stages[stages.length - 1]));
    if (!allInside(stages, 8) || ptEq(stages[0], stages[3])) return fail('outside or back where it started');
    const end = stages[3];
    // Doing the first two steps in the other order gives a different place (so the order really matters here).
    const swapped = applyAll([steps[1].motion, steps[0].motion, steps[2].motion], p);
    if (ptEq(swapped, end)) return fail('the order does not matter here');
    const answer = pointAnswer(end, [
      [swapped, T('wrongOrder')],
      [stages[2], T('stoppedEarly')],
      [applyAll([steps[1].motion, steps[2].motion], p), T('skippedFirst')],
    ]);
    return make(ctx, 'mixChain', {
      promptKey: K('review.q.mixChain'),
      promptValues: { P: named('P', p) },
      promptRefs: { s1: { key: steps[0].key, values: steps[0].values }, s2: { key: steps[1].key, values: steps[1].values }, s3: { key: steps[2].key, values: steps[2].values } },
      plane: scene({ points: [{ id: 'P', at: p, label: 'P' }], reveal: { points: [{ id: prime('P'), at: stages[1], label: prime('P'), tone: 'alt' }, { id: 'P″', at: stages[2], label: 'P″', tone: 'alt' }, { id: 'P‴', at: end, label: 'P‴', tone: 'accent' }] }, alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'turn' }),
      response: answer.response,
      explanationKey: K('review.x.mixChain'),
      explanationValues: { P: ptT(p), A: ptT(stages[1]), B: ptT(stages[2]), E: ptT(end) },
      traps: answer.traps,
      answerText: answer.answerText,
    });
  });
}

void chance;
void turnKey;

const builders: Record<string, (ctx: Ctx) => SignedQuestion> = { mixChain };
for (const families of Object.values(REVIEW_FAMILIES)) {
  for (const name of families) {
    if (name === 'mixChain') continue;
    const [unit, family] = name.split('.') as [keyof typeof UNITS, string];
    builders[name] = borrowed(unit, family);
  }
}

export const transReviewUnit = defineAlgUnit({
  id: 'transformReview',
  prefix: 'transUnit.review',
  unit: 'transReview',
  families: REVIEW_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders,
});

export const transReviewActivity = transReviewUnit.activity;
