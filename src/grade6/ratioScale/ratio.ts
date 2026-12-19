import { builderFor, ltr, createG6Activity, decimalAnswer, gcd, NS as ROOT, pick, randomInt, ratioChoice, ratioKey, ratioText, shuffledOptions, textQuestion, UNITS, type G6Builder, type G6Difficulty, type RandomSource } from './common';

/**
 * Topic `grade6Ratio`: ratio. Writing a ratio in the right order (the order matters), the simplest form of a ratio, equal
 * ratios, amounts that follow a ratio, and which of several mixes has the larger share. Every number is a whole number.
 */

const NS = `${ROOT}.ratio`;
const i18n = (key: string): string => `i18n:${ROOT}.${key}`;

/* ---------------------------------------------------------------- writing a ratio */

export const PAIRS = ['tiles', 'flowers', 'pens'] as const;
export type Pair = (typeof PAIRS)[number];
export type WriteAsk = 'AB' | 'BA' | 'AT' | 'BT';

export interface WriteSpec {
  pair: Pair;
  a: number;
  b: number;
  ask: WriteAsk;
}

export function generateWrite(difficulty: G6Difficulty, random: RandomSource): WriteSpec {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const [lo, hi] = difficulty === 'basic' ? [2, 9] : difficulty === 'intermediate' ? [2, 15] : [5, 40];
    const a = randomInt(random, lo, hi);
    const b = randomInt(random, lo, hi);
    if (a === b) continue;
    const ask = pick(random, difficulty === 'basic' ? (['AB', 'BA'] as const) : (['AB', 'BA', 'AT', 'BT'] as const));
    return { pair: pick(random, PAIRS), a, b, ask };
  }
  return { pair: 'tiles', a: 4, b: 7, ask: 'AB' };
}

export function assertSoundWrite(spec: WriteSpec, difficulty?: G6Difficulty): void {
  if (spec.a < 2 || spec.b < 2 || spec.a === spec.b) throw new Error('write: two different counts of at least 2');
  if (difficulty === 'basic' && (spec.ask === 'AT' || spec.ask === 'BT')) throw new Error('write: part to part at the basic level');
}

export const writeAnswer = (spec: WriteSpec): number[] => {
  const { a, b, ask } = spec;
  return ask === 'AB' ? [a, b] : ask === 'BA' ? [b, a] : ask === 'AT' ? [a, a + b] : [b, a + b];
};

export const writeBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateWrite(difficulty, random);
  assertSoundWrite(spec, difficulty);
  const { pair, a, b, ask } = spec;
  const total = a + b;
  return ratioChoice({
    id: `g6raw-${index}`,
    prompt: `write ${pair} ${a} ${b} ${ask}`,
    answer: writeAnswer(spec),
    wrong: [[b, a], [a, total], [b, total], [total, a], [total, b], [a, b]],
    filler: (step) => [[a + step, b], [a, b + step], [a + step, total]],
    random,
    payload: {
      promptKey: `${NS}.prompt.write.${ask}`,
      promptParams: { m: a, n: b, a: i18n(`pairs.${pair}.a`), b: i18n(`pairs.${pair}.b`) },
      visual: { kind: 'none' },
      explainKey: `${NS}.explain.write.${ask}`,
    },
  });
});

/* ---------------------------------------------------------------- the simplest form */

export interface SimplifySpec {
  /** The ratio in lowest terms, and the number it was multiplied by. */
  simple: number[];
  g: number;
}

export function generateSimplify(difficulty: G6Difficulty, random: RandomSource): SimplifySpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    if (difficulty === 'hard') {
      const simple = [randomInt(random, 1, 9), randomInt(random, 1, 9), randomInt(random, 1, 9)];
      if (gcd(gcd(simple[0], simple[1]), simple[2]) === 1 && new Set(simple).size >= 2) return { simple, g: randomInt(random, 2, 7) };
    } else {
      const simple = [randomInt(random, 1, difficulty === 'basic' ? 5 : 9), randomInt(random, 1, difficulty === 'basic' ? 5 : 9)];
      if (gcd(simple[0], simple[1]) === 1 && simple[0] !== simple[1]) return { simple, g: randomInt(random, 2, difficulty === 'basic' ? 5 : 12) };
    }
  }
  return { simple: [2, 3], g: 4 };
}

export function assertSoundSimplify(spec: SimplifySpec, difficulty?: G6Difficulty): void {
  if (spec.simple.reduce((acc, n) => gcd(acc, n), 0) !== 1 || spec.g < 2) throw new Error('simplify: a ratio in lowest terms, multiplied by at least 2');
  if (difficulty === 'hard' ? spec.simple.length !== 3 : spec.simple.length !== 2) throw new Error('simplify: three parts at the hard level, two at the others');
}

export const simplifyBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateSimplify(difficulty, random);
  assertSoundSimplify(spec, difficulty);
  const { simple, g } = spec;
  const given = simple.map((n) => n * g);
  // equal in value but not yet in lowest terms (the first steps of the simplifying), then ratios that change the value
  const partial = [2, 3, 4, 5, 6, 7, 9, 12].filter((d) => g % d === 0 && d < g).map((d) => simple.map((n) => n * (g / d)));
  const changed = simple.map((_, at) => simple.map((n, i) => (i === at ? n + 1 : n)));
  const swapped = [[...simple].reverse()];
  return ratioChoice({
    id: `g6ras-${index}`,
    prompt: `simplify ${ratioText(given)}`,
    answer: simple,
    // the first steps of the simplifying (equal in value, not yet in lowest terms), then ratios that change the value
    wrong: [...partial.slice(0, 2), changed[0], ...swapped, ...changed.slice(1), simple.map((n) => n * 2)],
    filler: (step) => [simple.map((n, i) => (i === 0 ? n + step + 1 : n)), simple.map((n, i) => (i === simple.length - 1 ? n + step + 1 : n))],
    sameAs: 'text',
    random,
    payload: { promptKey: `${NS}.prompt.simplify`, math: `${ratioText(given)}`, visual: { kind: 'none' }, explainKey: `${NS}.explain.simplify` },
  });
});

/* ---------------------------------------------------------------- equal ratios */

export interface MissingSpec {
  /** The ratio in lowest terms, and the two multipliers of the two equal ratios. */
  p: number;
  q: number;
  m1: number;
  m2: number;
  /** Which of the four numbers is hidden: 0 and 1 in the left ratio, 2 and 3 in the right one. */
  hide: 0 | 1 | 2 | 3;
}

export function generateMissing(difficulty: G6Difficulty, random: RandomSource): MissingSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const p = randomInt(random, 1, difficulty === 'hard' ? 12 : 7);
    const q = randomInt(random, 1, difficulty === 'hard' ? 12 : 7);
    if (gcd(p, q) !== 1 || p === q) continue;
    const m1 = randomInt(random, 1, difficulty === 'basic' ? 3 : 9);
    const m2 = randomInt(random, difficulty === 'basic' ? 2 : 1, difficulty === 'basic' ? 6 : 9);
    if (m1 === m2) continue;
    const hide = (difficulty === 'basic' ? 3 : randomInt(random, 0, 3)) as 0 | 1 | 2 | 3;
    return { p, q, m1, m2, hide };
  }
  return { p: 2, q: 3, m1: 2, m2: 5, hide: 3 };
}

export function assertSoundMissing(spec: MissingSpec, difficulty?: G6Difficulty): void {
  if (gcd(spec.p, spec.q) !== 1 || spec.m1 === spec.m2 || spec.m1 < 1 || spec.m2 < 1) throw new Error('missing: two different multiples of a ratio in lowest terms');
  if (difficulty === 'basic' && spec.hide !== 3) throw new Error('missing: the last number at the basic level');
}

export const missingBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateMissing(difficulty, random);
  assertSoundMissing(spec, difficulty);
  const { p, q, m1, m2, hide } = spec;
  const numbers = [p * m1, q * m1, p * m2, q * m2];
  const answer = numbers[hide];
  const shown = numbers.map((n, at) => (at === hide ? '?' : String(n)));
  // the slip of adding the same number instead of multiplying by the same number
  const additive = hide === 0 ? numbers[2] - (numbers[3] - numbers[1]) : hide === 1 ? numbers[3] - (numbers[2] - numbers[0]) : hide === 2 ? numbers[0] + (numbers[3] - numbers[1]) : numbers[1] + (numbers[2] - numbers[0]);
  const partner = hide === 0 ? numbers[1] : hide === 1 ? numbers[0] : hide === 2 ? numbers[3] : numbers[2];
  return decimalAnswer({
    id: `g6ram-${index}`,
    prompt: `missing ${shown.join(' ')}`,
    units: answer * UNITS,
    slips: [additive, partner, answer + 1, answer - 1, answer * 2].filter((n) => n > 0).map((n) => n * UNITS),
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.missing`, math: `${shown[0]} : ${shown[1]} = ${shown[2]} : ${shown[3]}`, visual: { kind: 'none' }, explainKey: `${NS}.explain.missing` },
  });
});

/* ---------------------------------------------------------------- amounts that follow a ratio */

export const BATCH_SCENES = ['paint', 'dough', 'sand'] as const;
export type BatchScene = (typeof BATCH_SCENES)[number];
export const BATCH_THREE = ['nuts', 'raisins', 'seeds'] as const;

export interface BatchSpec {
  scene: BatchScene | 'mix';
  parts: number[];
  /** How many times the ratio is taken; the amounts are the parts times this. */
  m: number;
  given: number;
  ask: number;
}

export function generateBatch(difficulty: G6Difficulty, random: RandomSource): BatchSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    if (difficulty === 'hard') {
      const parts = [randomInt(random, 1, 6), randomInt(random, 1, 6), randomInt(random, 1, 6)];
      const given = randomInt(random, 0, 2);
      const ask = randomInt(random, 0, 2);
      if (given !== ask && gcd(gcd(parts[0], parts[1]), parts[2]) === 1 && new Set(parts).size === 3) return { scene: 'mix', parts, m: randomInt(random, 2, 25), given, ask };
    } else {
      const parts = [randomInt(random, 1, difficulty === 'basic' ? 5 : 9), randomInt(random, 1, difficulty === 'basic' ? 5 : 9)];
      if (gcd(parts[0], parts[1]) !== 1 || parts[0] === parts[1]) continue;
      const given = difficulty === 'basic' ? 0 : randomInt(random, 0, 1);
      return { scene: pick(random, BATCH_SCENES), parts, m: randomInt(random, 2, difficulty === 'basic' ? 6 : 12), given, ask: 1 - given };
    }
  }
  return { scene: 'paint', parts: [2, 3], m: 4, given: 0, ask: 1 };
}

export function assertSoundBatch(spec: BatchSpec, difficulty?: G6Difficulty): void {
  if (spec.given === spec.ask || spec.m < 2 || spec.parts.length !== (difficulty === 'hard' ? 3 : 2)) throw new Error('batch: a different part is asked than is given, and the ratio is taken at least twice');
  if (spec.parts.reduce((acc, n) => gcd(acc, n), 0) !== 1) throw new Error('batch: a ratio in lowest terms');
}

export const batchBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateBatch(difficulty, random);
  assertSoundBatch(spec, difficulty);
  const { scene, parts, m, given, ask } = spec;
  const x = parts[given] * m;
  const answer = parts[ask] * m;
  const names = scene === 'mix' ? BATCH_THREE.map((name) => i18n(`items.${name}`)) : [i18n(`batch.${scene}.a`), i18n(`batch.${scene}.b`)];
  const params: Record<string, string | number> = scene === 'mix' ? { ratio: ltr(ratioText(parts)), x, given: names[given], ask: names[ask], a: names[0], b: names[1], c: names[2] } : { ratio: ltr(ratioText(parts)), x, given: names[given], ask: names[ask], a: names[0], b: names[1], unit: i18n(`batch.${scene}.unit`) };
  return decimalAnswer({
    id: `g6rab-${index}`,
    prompt: `batch ${scene} ${ratioText(parts)} ${x} ${given}`,
    units: answer * UNITS,
    slips: [parts[ask], answer + parts[ask], answer * 2, x + parts[ask] - parts[given], Math.round((x * parts[given]) / parts[ask])].filter((n) => n > 0).map((n) => n * UNITS),
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: scene === 'mix' ? `${NS}.prompt.batchThree` : `${NS}.prompt.batch`, promptParams: params, visual: { kind: 'none' }, explainKey: `${NS}.explain.batch` },
  });
});

/* ---------------------------------------------------------------- which mix has the larger share */

export const MIX_SCENES = ['syrup', 'paint'] as const;
export type MixScene = (typeof MIX_SCENES)[number];

export interface MixSpec {
  scene: MixScene;
  /** Four mixes, each as `first : second`; the answer is the mix with the largest first part for its second. */
  mixes: number[][];
}

const share = (mix: readonly number[]): number => mix[0] / mix[1];

export function generateMix(difficulty: G6Difficulty, random: RandomSource): MixSpec {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const mixes: number[][] = [];
    if (difficulty === 'basic') {
      const b = randomInt(random, 6, 12);
      while (mixes.length < 4) {
        const a = randomInt(random, 1, b - 1);
        if (!mixes.some((mix) => mix[0] === a)) mixes.push([a, b]);
      }
    } else {
      while (mixes.length < 4) {
        const b = randomInt(random, 3, difficulty === 'hard' ? 16 : 12);
        const a = randomInt(random, 1, b - 1);
        if (!mixes.some((mix) => ratioKey(mix) === ratioKey([a, b]))) mixes.push([a, b]);
      }
    }
    const values = mixes.map(share).sort((x, y) => y - x);
    const gaps = values.slice(0, -1).map((value, at) => value - values[at + 1]);
    if (Math.min(...gaps) >= (difficulty === 'hard' ? 0.015 : 0.04)) return { scene: pick(random, MIX_SCENES), mixes };
  }
  return { scene: 'syrup', mixes: [[1, 4], [2, 7], [3, 8], [3, 10]] };
}

export function assertSoundMix(spec: MixSpec): void {
  if (spec.mixes.length !== 4 || new Set(spec.mixes.map((mix) => ratioKey(mix))).size !== 4) throw new Error('mix: four mixes with different values');
  const values = spec.mixes.map(share).sort((x, y) => y - x);
  if (values[0] - values[1] < 0.01) throw new Error('mix: one mix is clearly the strongest');
}

export const mixBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateMix(difficulty, random);
  assertSoundMix(spec);
  const best = spec.mixes.reduce((top, mix) => (share(mix) > share(top) ? mix : top));
  const answer = ratioText(best);
  const others = spec.mixes.map(ratioText).filter((text) => text !== answer);
  return textQuestion({
    id: `g6rax-${index}`,
    prompt: `mix ${spec.mixes.map(ratioText).join(' ')}`,
    answer,
    options: shuffledOptions(answer, others, random),
    payload: { promptKey: `${NS}.prompt.mix.${spec.scene}`, visual: { kind: 'none' }, response: 'choice', optionStyle: 'text', explainKey: `${NS}.explain.mix` },
  });
});

/* ---------------------------------------------------------------- activities */

export const RATIO_SKILLS = {
  write: 'g6RaWrite',
  simplify: 'g6RaSimplify',
  missing: 'g6RaMissing',
  batch: 'g6RaBatch',
  mix: 'g6RaMix',
} as const;

export const ratioActivities = [
  createG6Activity(RATIO_SKILLS.write, `${NS}.skills.${RATIO_SKILLS.write}`, writeBuilder),
  createG6Activity(RATIO_SKILLS.simplify, `${NS}.skills.${RATIO_SKILLS.simplify}`, simplifyBuilder),
  createG6Activity(RATIO_SKILLS.missing, `${NS}.skills.${RATIO_SKILLS.missing}`, missingBuilder),
  createG6Activity(RATIO_SKILLS.batch, `${NS}.skills.${RATIO_SKILLS.batch}`, batchBuilder),
  createG6Activity(RATIO_SKILLS.mix, `${NS}.skills.${RATIO_SKILLS.mix}`, mixBuilder),
];
