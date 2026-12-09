/**
 * G7A-12, mixed review of cuboids and cubes: questions of the four topic
 * units side by side, plus a family that asks which measure a situation needs
 * (surface area, volume or total edge length) and which unit goes with it.
 */
import type { SignedDifficulty, SignedQuestion } from '../question';
import { defineAlgUnit } from './algKit';
import { solidUnit } from './solidFeatureQuestions';
import { netUnit } from './solidNetQuestions';
import { surfaceUnit } from './solidSurfaceQuestions';
import { volumeUnit } from './solidVolumeQuestions';
import { K, T, choiceOf, makeFor, pick, type Ctx, type Option } from './solidKit';

const make = makeFor('cbReview');

export const REVIEW_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['solid.countParts', 'net.cubeNetYesNo', 'surface.surfaceBasic', 'volume.volumeBasic', 'measureWhich', 'solid.isCube', 'volume.levelFromVolume'],
  intermediate: ['solid.edgeTotal', 'net.cuboidNetValid', 'surface.openTop', 'volume.capacity', 'measureWhich', 'volume.packing', 'volume.levelLitres'],
  advanced: ['net.netToSurface', 'surface.joined', 'volume.cubesPainted', 'volume.scaleVolume', 'surface.scaleSurface', 'measureWhich', 'volume.displacement'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const REVIEW_SKILLS: Record<string, string> = {
  measureWhich: 'Which measure a situation needs (surface area, volume or total edge length) and its unit (cm², cm³, cm)',
};

const UNITS = { solid: solidUnit, net: netUnit, surface: surfaceUnit, volume: volumeUnit } as const;

/** A question of one of the four topic units, re-labelled as a review question (its figure and checks are unchanged). */
const borrowed = (unit: keyof typeof UNITS, family: string) => (ctx: Ctx): SignedQuestion => {
  const source = UNITS[unit].build({ family, difficulty: ctx.difficulty, random: ctx.random, id: ctx.id });
  return { ...source, unit: 'cbReview', family: `${unit}.${family}` };
};

const SCENARIOS: { id: string; measure: 'surface' | 'volume' | 'edges' }[] = [
  { id: 'paint', measure: 'surface' },
  { id: 'wrap', measure: 'surface' },
  { id: 'water', measure: 'volume' },
  { id: 'sand', measure: 'volume' },
  { id: 'ribbon', measure: 'edges' },
  { id: 'wire', measure: 'edges' },
];
const UNIT_OF = { surface: 'cm²', volume: 'cm³', edges: 'cm' } as const;

function measureWhich(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const scenario = pick(random, SCENARIOS);
  const askUnit = random() < 0.5;
  const ids = ['surface', 'volume', 'edges'] as const;
  const options: Option[] = askUnit
    ? ids.map((id) => ({ id: UNIT_OF[id], right: id === scenario.measure, why: id === scenario.measure ? undefined : T('unitMix') }))
    : ids.map((id) => ({ id, labelKey: K(`review.measure.${id}`), right: id === scenario.measure, why: id === scenario.measure ? undefined : T('measureMix') }));
  const picked = choiceOf(options, random);
  return make(ctx, 'measureWhich', {
    promptKey: K(askUnit ? 'review.q.unitOf' : 'review.q.measureOf'),
    promptRefs: { situation: { key: K(`review.scenario.${scenario.id}`) } },
    response: picked.response,
    explanationKey: K(`review.x.${scenario.measure}`),
    traps: picked.traps,
    answerText: askUnit ? UNIT_OF[scenario.measure] : scenario.measure,
  });
}

const builders: Record<string, (ctx: Ctx) => SignedQuestion> = { measureWhich };
for (const families of Object.values(REVIEW_FAMILIES)) {
  for (const name of families) {
    if (name === 'measureWhich') continue;
    const [unit, family] = name.split('.') as [keyof typeof UNITS, string];
    builders[name] = borrowed(unit, family);
  }
}

export const cbReviewUnit = defineAlgUnit({
  id: 'cbReview',
  prefix: 'cuboidUnit.review',
  unit: 'cbReview',
  families: REVIEW_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders,
});

export const cbReviewActivity = cbReviewUnit.activity;
