import { builderFor, ltr, createG6Activity, decimalAnswer, NS as ROOT, pick, placesOf, randomInt, ratioText, shuffledOptions, showUnits, textQuestion, UNITS, type G6Builder, type G6Difficulty, type RandomSource } from './common';

/**
 * Topic `grade6Scale`: scale. A scale of `1 : k` says that 1 cm in the drawing is k cm in reality. Converting a length on a
 * map, a model or a plan into the real length and back, finding the scale from a drawn and a real length, which scale shows
 * the most detail, the real area of a plan, and short stories. All lengths are whole numbers of thousandths (of a cm in the
 * drawing, of a metre or a kilometre in reality), so every answer is exact.
 */

const NS = `${ROOT}.scale`;

export type RealUnit = 'm' | 'km';
const DIVISOR: Record<RealUnit, number> = { m: 100, km: 100000 };

/** The real length (thousandths of the unit) of a drawn length (thousandths of a cm), or null when it is not a whole number of thousandths. */
export function realUnits(drawn: number, k: number, unit: RealUnit): number | null {
  const product = drawn * k;
  return product % DIVISOR[unit] === 0 ? product / DIVISOR[unit] : null;
}

/** The drawn length (thousandths of a cm) of a real length (thousandths of the unit), or null when it is not a whole number of thousandths. */
export function drawnUnits(real: number, k: number, unit: RealUnit): number | null {
  const product = real * DIVISOR[unit];
  return product % k === 0 ? product / k : null;
}

const scaleText = (k: number): string => ratioText([1, k]);
const unitFor = (k: number): RealUnit => (k >= 50000 ? 'km' : 'm');

/* ---------------------------------------------------------------- map length and real length */

export interface ConvertSpec {
  k: number;
  unit: RealUnit;
  /** The drawn length in cm and the real length in `unit`, thousandths. */
  drawn: number;
  real: number;
  /** `forward`: the drawn length is given and the real length asked; `back`: the other way round. */
  dir: 'forward' | 'back';
}

export function generateConvert(difficulty: G6Difficulty, random: RandomSource): ConvertSpec {
  for (let attempt = 0; attempt < 600; attempt += 1) {
    const ks = difficulty === 'basic' ? [100, 1000, 10000, 100000] : difficulty === 'intermediate' ? [200, 500, 2000, 5000, 20000, 25000, 50000] : [250, 400, 2500, 4000, 25000, 40000, 250000];
    const k = pick(random, ks);
    const unit = unitFor(k);
    const drawn = difficulty === 'basic' ? randomInt(random, 2, 9) * UNITS : difficulty === 'intermediate' ? randomInt(random, 21, 99) * 100 : randomInt(random, 105, 995) * 10;
    if (drawn % UNITS === 0 && difficulty !== 'basic') continue;
    const real = realUnits(drawn, k, unit);
    if (real === null) continue;
    return { k, unit, drawn, real, dir: difficulty === 'hard' ? 'back' : 'forward' };
  }
  return { k: 1000, unit: 'm', drawn: 4000, real: 40000, dir: 'forward' };
}

export function assertSoundConvert(spec: ConvertSpec, difficulty?: G6Difficulty): void {
  if (realUnits(spec.drawn, spec.k, spec.unit) !== spec.real || drawnUnits(spec.real, spec.k, spec.unit) !== spec.drawn) throw new Error('convert: the real length is the drawn length times the scale, exactly');
  if (spec.unit !== unitFor(spec.k)) throw new Error('convert: metres for the smaller scales, kilometres for the larger ones');
  if (difficulty === 'hard' && spec.dir !== 'back') throw new Error('convert: the hard level goes from the real length to the drawing');
  if (difficulty !== 'hard' && spec.dir !== 'forward') throw new Error('convert: the first levels go from the drawing to the real length');
}

export const convertBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateConvert(difficulty, random);
  assertSoundConvert(spec, difficulty);
  const { k, unit, drawn, real, dir } = spec;
  const shown = dir === 'forward' ? drawn : real;
  const answer = dir === 'forward' ? real : drawn;
  return decimalAnswer({
    id: `g6sc-${index}`,
    prompt: `convert ${dir} ${scaleText(k)} ${showUnits(shown)}`,
    units: answer,
    slips: dir === 'forward' ? [drawn * k, real * 10, real / 10, drawn * 10, Math.round((drawn * k) / (unit === 'm' ? 1000 : 1000000)) * UNITS] : [real * 10, drawn * 10, drawn / 10, real, Math.round(real / k) * UNITS].map((n) => Math.round(n)),
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.convert.${dir}.${unit}`, promptParams: { scale: ltr(scaleText(k)), v: showUnits(shown) }, visual: { kind: 'none' }, explainKey: `${NS}.explain.convert.${dir}.${unit}` },
  });
});

/* ---------------------------------------------------------------- finding the scale */

export interface FindSpec {
  k: number;
  unit: RealUnit;
  drawn: number;
  real: number;
}

export function generateFind(difficulty: G6Difficulty, random: RandomSource): FindSpec {
  for (let attempt = 0; attempt < 600; attempt += 1) {
    const ks = difficulty === 'basic' ? [100, 1000, 500, 200] : difficulty === 'intermediate' ? [250, 400, 2000, 2500, 5000, 20000, 50000] : [125, 250, 4000, 25000, 40000, 125000, 250000];
    const k = pick(random, ks);
    const unit = unitFor(k);
    const drawn = difficulty === 'basic' ? randomInt(random, 2, 9) * UNITS : difficulty === 'intermediate' ? randomInt(random, 21, 99) * 100 : randomInt(random, 105, 995) * 10;
    if (drawn % UNITS === 0 && difficulty !== 'basic') continue;
    const real = realUnits(drawn, k, unit);
    if (real !== null && placesOf(real) <= 3) return { k, unit, drawn, real };
  }
  return { k: 1000, unit: 'm', drawn: 4000, real: 40000 };
}

export function assertSoundFind(spec: FindSpec): void {
  if (realUnits(spec.drawn, spec.k, spec.unit) !== spec.real || spec.k < 2) throw new Error('find: the scale times the drawn length is the real length, exactly');
}

export const findBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateFind(difficulty, random);
  assertSoundFind(spec);
  const { k, unit, drawn, real } = spec;
  return decimalAnswer({
    id: `g6sf-${index}`,
    prompt: `find ${showUnits(real)} ${unit} ${showUnits(drawn)}`,
    units: k * UNITS,
    slips: [k * 10, k % 10 === 0 ? k / 10 : -1, k * 100, k % 100 === 0 ? k / 100 : -1, Math.round(real / drawn) * UNITS].filter((n) => Number.isInteger(n) && n > 0),
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.find.${unit}`, promptParams: { real: showUnits(real), map: showUnits(drawn) }, visual: { kind: 'none' }, explainKey: `${NS}.explain.find` },
  });
});

/* ---------------------------------------------------------------- which scale shows more detail */

export interface CompareSpec {
  /** Four different scales `1 : k`, and whether the one with the most or the least detail is asked. */
  ks: number[];
  ask: 'most' | 'least';
}

const COMPARE_POOL: Record<G6Difficulty, number[]> = {
  basic: [100, 200, 500, 1000, 2000, 5000, 10000],
  intermediate: [50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000],
  hard: [2000, 2500, 4000, 5000, 20000, 25000, 40000, 50000, 200000, 250000],
};

export function generateCompare(difficulty: G6Difficulty, random: RandomSource): CompareSpec {
  const pool = COMPARE_POOL[difficulty];
  const ks: number[] = [];
  while (ks.length < 4) {
    const k = pick(random, pool);
    if (!ks.includes(k)) ks.push(k);
  }
  return { ks, ask: difficulty === 'basic' ? 'most' : pick(random, ['most', 'least'] as const) };
}

export function assertSoundCompare(spec: CompareSpec, difficulty?: G6Difficulty): void {
  if (spec.ks.length !== 4 || new Set(spec.ks).size !== 4) throw new Error('compare: four different scales');
  if (difficulty === 'basic' && spec.ask !== 'most') throw new Error('compare: the most detail at the basic level');
}

export const compareAnswer = (spec: CompareSpec): number => (spec.ask === 'most' ? Math.min(...spec.ks) : Math.max(...spec.ks));

export const compareBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateCompare(difficulty, random);
  assertSoundCompare(spec, difficulty);
  const answer = scaleText(compareAnswer(spec));
  return textQuestion({
    id: `g6sp-${index}`,
    prompt: `compare ${spec.ask} ${spec.ks.join(' ')}`,
    answer,
    options: shuffledOptions(answer, spec.ks.map(scaleText).filter((text) => text !== answer), random),
    payload: { promptKey: `${NS}.prompt.compare.${spec.ask}`, visual: { kind: 'none' }, response: 'choice', optionStyle: 'text', explainKey: `${NS}.explain.compare` },
  });
});

/* ---------------------------------------------------------------- the real area of a plan */

export interface AreaSpec {
  k: number;
  /** The two drawn sides, thousandths of a cm. */
  a: number;
  b: number;
}

export function generateArea(difficulty: G6Difficulty, random: RandomSource): AreaSpec {
  for (let attempt = 0; attempt < 600; attempt += 1) {
    const k = difficulty === 'basic' ? 100 : difficulty === 'intermediate' ? pick(random, [200, 500]) : pick(random, [250, 400, 1000, 2000]);
    const side = () => (difficulty === 'hard' ? randomInt(random, 12, 95) * 100 : randomInt(random, 2, 9) * UNITS);
    const a = side();
    const b = side();
    if (a === b) continue;
    const sa = realUnits(a, k, 'm');
    const sb = realUnits(b, k, 'm');
    if (sa !== null && sb !== null && (sa * sb) % UNITS === 0) return { k, a, b };
  }
  return { k: 100, a: 4000, b: 7000 };
}

export function assertSoundArea(spec: AreaSpec): void {
  const sa = realUnits(spec.a, spec.k, 'm');
  const sb = realUnits(spec.b, spec.k, 'm');
  if (sa === null || sb === null || (sa * sb) % UNITS !== 0 || spec.a === spec.b) throw new Error('area: whole thousandths of a metre in the sides and in the area, for two different sides');
}

export const areaBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateArea(difficulty, random);
  assertSoundArea(spec);
  const { k, a, b } = spec;
  const sa = realUnits(a, k, 'm')!;
  const sb = realUnits(b, k, 'm')!;
  const area = (sa * sb) / UNITS;
  return decimalAnswer({
    id: `g6sa-${index}`,
    prompt: `area ${scaleText(k)} ${showUnits(a)} ${showUnits(b)}`,
    units: area,
    slips: [(a * b) / UNITS, (a * b * k) / (UNITS * 100), sa + sb, 2 * (sa + sb), area * 10, Math.round(area / 10)].filter((n) => Number.isInteger(n) && n > 0),
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.area`, promptParams: { scale: ltr(scaleText(k)), a: showUnits(a), b: showUnits(b) }, visual: { kind: 'none' }, explainKey: `${NS}.explain.area` },
  });
});

/* ---------------------------------------------------------------- stories */

export const STORY_SCENES = ['trail', 'model', 'plan'] as const;
export type StoryScene = (typeof STORY_SCENES)[number];

const STORY_SCALES: Record<StoryScene, { ks: number[]; unit: RealUnit }> = {
  trail: { ks: [25000, 50000, 100000, 200000], unit: 'km' },
  model: { ks: [20, 25, 40, 50, 100, 200], unit: 'm' },
  plan: { ks: [50, 100, 200, 250], unit: 'm' },
};

export interface StorySpec {
  scene: StoryScene;
  k: number;
  unit: RealUnit;
  drawn: number;
  real: number;
  dir: 'forward' | 'back';
}

export function generateStory(difficulty: G6Difficulty, random: RandomSource): StorySpec {
  const scene = pick(random, STORY_SCENES);
  const { ks, unit } = STORY_SCALES[scene];
  for (let attempt = 0; attempt < 600; attempt += 1) {
    const k = pick(random, difficulty === 'basic' ? ks.slice(0, 2) : ks);
    const drawn = difficulty === 'basic' ? randomInt(random, 2, 9) * UNITS : randomInt(random, 21, 195) * 100;
    if (drawn % UNITS === 0 && difficulty !== 'basic') continue;
    const real = realUnits(drawn, k, unit);
    if (real === null || drawn !== drawnUnits(real, k, unit)) continue;
    const dir = difficulty === 'basic' ? 'forward' : difficulty === 'intermediate' ? pick(random, ['forward', 'back'] as const) : 'back';
    return { scene, k, unit, drawn, real, dir };
  }
  return { scene: 'plan', k: 100, unit: 'm', drawn: 4000, real: 4000, dir: 'forward' };
}

export function assertSoundStory(spec: StorySpec, difficulty?: G6Difficulty): void {
  if (spec.unit !== STORY_SCALES[spec.scene].unit || !STORY_SCALES[spec.scene].ks.includes(spec.k)) throw new Error('story: a scale and a unit that suit the scene');
  if (realUnits(spec.drawn, spec.k, spec.unit) !== spec.real) throw new Error('story: the real length is the drawn length times the scale, exactly');
  if (difficulty === 'basic' && spec.dir !== 'forward') throw new Error('story: the basic level goes from the drawing to the real length');
  if (difficulty === 'hard' && spec.dir !== 'back') throw new Error('story: the hard level goes from the real length to the drawing');
}

export const storyBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateStory(difficulty, random);
  assertSoundStory(spec, difficulty);
  const { scene, k, drawn, real, dir } = spec;
  const shown = dir === 'forward' ? drawn : real;
  const answer = dir === 'forward' ? real : drawn;
  return decimalAnswer({
    id: `g6st-${index}`,
    prompt: `story ${scene} ${dir} ${scaleText(k)} ${showUnits(shown)}`,
    units: answer,
    slips: (dir === 'forward' ? [drawn * k, real * 10, real / 10, drawn * 10, real + drawn] : [real * 10, drawn * 10, drawn / 10, real, drawn + real]).map((n) => Math.round(n)),
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.story.${scene}.${dir}`, promptParams: { scale: ltr(scaleText(k)), v: showUnits(shown) }, visual: { kind: 'none' }, explainKey: `${NS}.explain.story.${dir}` },
  });
});

/* ---------------------------------------------------------------- activities */

export const SCALE_SKILLS = {
  convert: 'g6ScConvert',
  find: 'g6ScFind',
  compare: 'g6ScCompare',
  area: 'g6ScArea',
  story: 'g6ScStory',
} as const;

export const scaleActivities = [
  createG6Activity(SCALE_SKILLS.convert, `${NS}.skills.${SCALE_SKILLS.convert}`, convertBuilder),
  createG6Activity(SCALE_SKILLS.find, `${NS}.skills.${SCALE_SKILLS.find}`, findBuilder),
  createG6Activity(SCALE_SKILLS.compare, `${NS}.skills.${SCALE_SKILLS.compare}`, compareBuilder),
  createG6Activity(SCALE_SKILLS.area, `${NS}.skills.${SCALE_SKILLS.area}`, areaBuilder),
  createG6Activity(SCALE_SKILLS.story, `${NS}.skills.${SCALE_SKILLS.story}`, storyBuilder),
];
