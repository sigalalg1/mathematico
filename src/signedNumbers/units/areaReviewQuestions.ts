/**
 * G7A-11, mixed review of perimeter and area: questions of the four topic
 * units side by side, plus a composite chain (a rectangle with a triangular
 * roof) that needs the rectangle area, the triangle height and the
 * half-product in one figure.
 */
import { display } from '../exprTree';
import type { SignedDifficulty, SignedQuestion } from '../question';
import type { Raw } from '../polygons/polyBuild';
import { rat } from '../rational';
import { defineAlgUnit } from './algKit';
import { rectUnit } from './areaRectQuestions';
import { rtUnit } from './areaRightTriQuestions';
import { triAreaUnit } from './areaTriQuestions';
import { diagUnit } from './areaDiagQuestions';
import { K, SUMMARY, T, answer, area, chance, figureOf, given, makeFor, num, ri, rightAt, sound, traps, vertexNames, type Ctx } from './areaKit';

const make = makeFor('paReview');

export const REVIEW_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['rect.rectBoth', 'rt.areaLegs', 'tri.areaBH', 'pd.areaFromDiag', 'rect.missingSide', 'tri.heightPick', 'rect.priceTiles'],
  intermediate: ['rect.compPerimeter', 'rt.missingLeg', 'tri.obtuseExternal', 'pd.kiteArea', 'rect.frame', 'house', 'pd.sailCost'],
  advanced: ['rect.cutout', 'rt.cutCorner', 'tri.dragInvariant', 'pd.composite', 'house', 'pd.counterQuad', 'rect.priceBorder'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const REVIEW_SKILLS: Record<string, string> = {
  house: 'A rectangle with a triangular roof: area from the rectangle, the triangle height and the half-product',
};

const UNITS = { rect: rectUnit, rt: rtUnit, tri: triAreaUnit, pd: diagUnit } as const;

/** A question of one of the four topic units, re-labelled as a review question (its figure and checks are unchanged). */
const borrowed = (unit: keyof typeof UNITS, family: string) => (ctx: Ctx): SignedQuestion => {
  const source = UNITS[unit].build({ family, difficulty: ctx.difficulty, random: ctx.random, id: ctx.id });
  return { ...source, unit: 'paReview', family: `${unit}.${family}` };
};

function house(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const W = 2 * ri(random, 3, 6);
    const H = ri(random, 3, 8);
    const t = ri(random, 2, 6);
    const [A, B, C, D, E, M] = vertexNames(random, 6);
    const raw: Raw = { [A]: [0, 0], [B]: [W, 0], [C]: [W, H], [D]: [0, H], [E]: [W / 2, H + t], [M]: [W / 2, H] };
    const unit = chance(random) ? 'cm' : 'm';
    const rectArea = W * H;
    const roof = rat(W * t, 2);
    const value = rat(rectArea * 2 + W * t, 2);
    const figure = figureOf(
      random,
      raw,
      {
        outline: [A, B, C, E, D],
        segments: [{ a: D, b: C, dashed: true }, { a: M, b: E, dashed: true }],
        sides: [given(A, B, W), given(B, C, H), given(M, E, t)],
        angles: [rightAt(M, E, C)],
        measures: [area('ask', value, [[A, B, C, D], [D, C, E]])],
        summary: SUMMARY('roof'),
      },
      { turn: false, mirror: false },
    );
    return make(ctx, 'house', {
      promptKey: K('review.q.house'),
      promptValues: { name: `${A}${B}${C}${E}${D}`, rect: `${A}${B}${C}${D}`, roof: `${D}${C}${E}`, W, H, t, u: unit, u2: `${unit}²` },
      poly: figure,
      response: answer(value),
      explanationKey: K('review.x.house'),
      explanationValues: { W, H, t, rectArea, roof: num(roof), value: num(value), u2: `${unit}²` },
      steps: [display(`${W} × ${H} = ${rectArea}`), display(`${W} × ${t} ÷ 2 = ${num(roof)}`), display(`${rectArea} + ${num(roof)} = ${num(value)}`)],
      traps: traps(value, [[rectArea, T('rectOnly')], [roof, T('triOnly')], [rectArea + W * t, T('triAsRect')]]),
      answerText: num(value),
    });
  });
}

const builders: Record<string, (ctx: Ctx) => SignedQuestion> = { house };
for (const families of Object.values(REVIEW_FAMILIES)) {
  for (const name of families) {
    if (name === 'house') continue;
    const [unit, family] = name.split('.') as [keyof typeof UNITS, string];
    builders[name] = borrowed(unit, family);
  }
}

export const paReviewUnit = defineAlgUnit({
  id: 'paReview',
  prefix: 'areaUnit.review',
  unit: 'paReview',
  families: REVIEW_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders,
});

export const paReviewActivity = paReviewUnit.activity;
