/**
 * A07 - word problems for grade 1: find the whole or a part from a short story or a picture, including the
 * missing part and the missing whole. Wording is one or two short sentences about familiar things; the picture
 * (when there is one) and the answer are computed from the same numbers, and `storyNumbers` lets a test read
 * the numbers back out of a question to prove it. Levels: `basic` (to 10, picture-supported), `up20` (to 20),
 * `missing` (missing part, missing change, missing start).
 */
import { defineGrade1Activity, ITEM_IDS, pickRandom, rint, type G1Family, type G1Question, type G1Spec, type ItemId, type Rand } from './common';

export const WORD_PROBLEMS_ID = 'grade1WordProblems';
export const WORD_PROBLEMS_LEVELS = ['basic', 'up20', 'missing'] as const;
export type WordLevel = (typeof WORD_PROBLEMS_LEVELS)[number];

const KEY = 'grade1.wordProblems';

export const wordMax = (level: string): number => (level === 'basic' ? 10 : 20);

/** `i18n:` values are translated by the view; every story pulls its nouns and verbs from the item's own copy. */
function itemParams(item: ItemId): Record<string, string> {
  const base = `${KEY}.items.${item}`;
  return {
    plural: `i18n:${base}.plural`,
    place: `i18n:${base}.place`,
    addVerb: `i18n:${base}.addVerb`,
    goneVerb: `i18n:${base}.goneVerb`,
    partA: `i18n:${base}.partA`,
    partB: `i18n:${base}.partB`,
  };
}

type Ctx = { random: Rand; level: string };

function build(
  family: string,
  item: ItemId,
  numbers: Record<string, number>,
  answer: number,
  scene: G1Question['scene'],
  prompt: string,
  max: number,
  wrong: number[],
  textKey = `${KEY}.s.${family}`,
): G1Spec {
  return {
    prompt,
    answer: String(answer),
    wrong,
    range: [0, max],
    model: { family, textKey, textParams: { ...itemParams(item), ...numbers }, scene },
  };
}

const pickItem = (random: Rand): ItemId => pickRandom(random, ITEM_IDS);

function joinTotal({ random, level }: Ctx, withPicture = true): G1Spec {
  const max = wordMax(level);
  const item = pickItem(random);
  const a = rint(random, 1, max - 1);
  const b = rint(random, 1, max - a);
  return build(
    'joinTotal',
    item,
    { a, b },
    a + b,
    withPicture ? { kind: 'groups', item, groups: [{ count: a }, { count: b }], join: 'plus' } : undefined,
    `${a} + ${b}`,
    max,
    [a, b, a + b + 1, a + b - 1, Math.abs(a - b)],
  );
}

function partsTotal({ random, level }: Ctx): G1Spec {
  const max = wordMax(level);
  const item = pickItem(random);
  const a = rint(random, 1, max - 1);
  const b = rint(random, 1, max - a);
  return build('partsTotal', item, { a, b }, a + b, { kind: 'groups', item, groups: [{ count: a }, { count: b }], join: 'plus' }, `${a} + ${b}`, max, [a, b, a + b + 1, a + b - 1]);
}

function takeAway({ random, level }: Ctx): G1Spec {
  const max = wordMax(level);
  const item = pickItem(random);
  const a = rint(random, 3, max);
  const b = rint(random, 1, a - 1);
  return build(
    'takeAway',
    item,
    { a, b },
    a - b,
    { kind: 'groups', item, groups: [{ count: a, crossed: b }], join: 'minus' },
    `${a} − ${b}`,
    max,
    [a + b, b, a, a - b + 1, a - b - 1],
  );
}

/** The whole and one part are given; the other part is the unknown. */
function missingPart({ random, level }: Ctx): G1Spec {
  const max = wordMax(level);
  const item = pickItem(random);
  const w = rint(random, 3, max);
  const a = rint(random, 1, w - 1);
  return build(
    'missingPart',
    item,
    { w, a },
    w - a,
    { kind: 'partWhole', whole: w, parts: [a, null] },
    `${w} = ${a} + ?`,
    max,
    [w + a, a, w, w - a + 1, w - a - 1],
  );
}

/** Some were there, some more came, now there are `t`: how many came? */
function changeUnknown({ random, level }: Ctx): G1Spec {
  const max = wordMax(level);
  const item = pickItem(random);
  const t = rint(random, 3, max);
  const a = rint(random, 1, t - 1);
  return build(
    'changeUnknown',
    item,
    { a, t },
    t - a,
    { kind: 'partWhole', whole: t, parts: [a, null] },
    `${a} + ? = ${t}`,
    max,
    [t + a, a, t, t - a + 1, t - a - 1],
  );
}

/** Some went away, `r` are left: how many were there at the start? */
function startUnknown({ random, level }: Ctx): G1Spec {
  const max = wordMax(level);
  const item = pickItem(random);
  const b = rint(random, 1, max - 2);
  const r = rint(random, 1, max - b);
  return build(
    'startUnknown',
    item,
    { b, r },
    b + r,
    { kind: 'partWhole', whole: null, parts: [b, r] },
    `? − ${b} = ${r}`,
    max,
    [b, r, Math.abs(b - r), b + r + 1, b + r - 1],
  );
}

function pictureJoin(ctx: Ctx): G1Spec {
  const spec = joinTotal(ctx);
  return { ...spec, model: { ...spec.model, family: 'pictureJoin', textKey: `${KEY}.s.pictureJoin`, textParams: undefined } };
}

function pictureTake(ctx: Ctx): G1Spec {
  const spec = takeAway(ctx);
  return { ...spec, model: { ...spec.model, family: 'pictureTake', textKey: `${KEY}.s.pictureTake`, textParams: undefined } };
}

/** The whole numbers a question's story or picture shows, for tests: `{a, b, ...}` as given to the sentence. */
export function storyNumbers(model: G1Question): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(model.textParams ?? {})) if (typeof v === 'number') out[k] = v;
  return out;
}

export const WORD_PROBLEMS_FAMILIES: G1Family[] = [
  { id: 'pictureJoin', levels: ['basic'], make: pictureJoin },
  { id: 'pictureTake', levels: ['basic'], make: pictureTake },
  { id: 'joinTotal', levels: ['basic', 'up20'], make: (ctx) => joinTotal(ctx) },
  { id: 'partsTotal', levels: ['basic', 'up20'], make: partsTotal },
  { id: 'takeAway', levels: ['basic', 'up20', 'missing'], make: takeAway },
  { id: 'missingPart', levels: ['up20', 'missing'], make: missingPart },
  { id: 'changeUnknown', levels: ['missing'], make: changeUnknown },
  { id: 'startUnknown', levels: ['missing'], make: startUnknown },
];

export const WORD_PROBLEMS_CONFIG = {
  id: WORD_PROBLEMS_ID,
  i18nPrefix: KEY,
  families: WORD_PROBLEMS_FAMILIES,
  levels: WORD_PROBLEMS_LEVELS,
  rulesVersion: 1,
};

export const wordProblemsActivity = defineGrade1Activity(WORD_PROBLEMS_CONFIG);
