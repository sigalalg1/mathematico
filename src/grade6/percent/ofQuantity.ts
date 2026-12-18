import { amountAnswer, builderFor, createG6Activity, gcdOf, makeChoice, multiplesOf, NS as ROOT, percentOfUnits, pick, randomInt, SCENES, shuffledOptions, showUnits, UNITS, type G6Builder, type G6Difficulty, type RandomSource, type Scene } from './common';

/**
 * Topic `grade6PercentOfQuantity`: p% of a quantity. A picture (a bar of tenths, a 100-square grid), plain calculation, the
 * shortcuts (a tenth, a quarter, a half), a table built from a known 10% or 1%, and short stories. Quantities and answers are
 * whole numbers of thousandths (exact), so no floating point ever decides an answer.
 */

const NS = `${ROOT}.ofQuantity`;

/* ---------------------------------------------------------------- picture */

export interface PictureSpec {
  p: number;
  /** The whole, in thousandths. */
  n: number;
  /** The drawing: tenths of a bar, or a hundred-square grid (with whole squares above 100%). */
  kind: 'bar' | 'grid';
}

export function generatePicture(difficulty: G6Difficulty, random: RandomSource): PictureSpec {
  if (difficulty === 'basic') return { kind: 'bar', p: pick(random, [10, 20, 30, 40, 50, 60, 70, 80, 90]), n: pick(random, multiplesOf(10, 20, 200)) * UNITS };
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const p = difficulty === 'intermediate' ? randomInt(random, 2, 99) : pick(random, [randomInt(random, 101, 199), randomInt(random, 101, 160), 200]);
    const step = 100 / gcdOf(p, 100);
    const n = step * randomInt(random, 1, Math.max(1, Math.floor((difficulty === 'hard' ? 120 : 300) / step)));
    if (n >= 10) return { kind: 'grid', p, n: n * UNITS };
  }
  return { kind: 'grid', p: 35, n: 200 * UNITS };
}

export function assertSoundPicture(spec: PictureSpec): void {
  if (percentOfUnits(spec.p, spec.n) === null) throw new Error('picture: the part is not an exact amount');
  if (spec.kind === 'bar' && (spec.p % 10 !== 0 || spec.p > 90 || spec.n % (10 * UNITS) !== 0)) throw new Error('picture: a bar shows whole tenths of a whole that splits in ten');
}

export const pictureBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generatePicture(difficulty, random);
  assertSoundPicture(spec);
  const { p, n } = spec;
  const answer = percentOfUnits(p, n)!;
  const whole = Math.floor(p / 100) - (p % 100 === 0 && p >= 100 ? 1 : 0);
  const visual = spec.kind === 'bar' ? ({ kind: 'bar', percent: p } as const) : ({ kind: 'grid', whole, shaded: p - whole * 100, of: 100 } as const);
  return amountAnswer({
    id: `g6pcp-${index}`,
    prompt: `picture ${p} ${n / UNITS}`,
    units: answer,
    slips: [n - answer, answer * 10, n / 10, p * UNITS],
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.${spec.kind}`, promptParams: { p, n: n / UNITS }, visual, explainKey: `${NS}.explain.picture`, explainParams: { p, n: n / UNITS, part: showUnits(answer) } },
  });
});

/* ---------------------------------------------------------------- compute */

export interface ComputeSpec {
  p: number;
  /** The quantity, thousandths. */
  n: number;
}

/** A quantity, as a whole number of thousandths, for which p% is an exact amount; the amount never equals the quantity. */
export function generateCompute(difficulty: G6Difficulty, random: RandomSource): ComputeSpec {
  if (difficulty === 'basic') {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const p = pick(random, [10, 20, 25, 50]);
      const n = pick(random, multiplesOf(20, 20, 200));
      if ((p * n) % 100 === 0) return { p, n: n * UNITS };
    }
  }
  if (difficulty === 'intermediate') {
    const p = randomInt(random, 2, 99);
    const step = 100 / gcdOf(p, 100);
    return { p, n: step * randomInt(random, Math.ceil(10 / step), Math.max(Math.ceil(10 / step), Math.floor(400 / step))) * UNITS };
  }
  if (difficulty === 'hard') {
    if (random() < 0.5) {
      // a quantity with a tenth: p% of 12.4 is exact in thousandths
      const p = randomInt(random, 2, 99);
      return { p, n: randomInt(random, 12, 480) * 100 };
    }
    const p = pick(random, [randomInt(random, 101, 250), randomInt(random, 101, 180), 150, 120, 125, 200]);
    const step = 100 / gcdOf(p, 100);
    return { p, n: step * randomInt(random, Math.ceil(10 / step), Math.max(Math.ceil(10 / step), Math.floor(200 / step))) * UNITS };
  }
  return { p: 50, n: 80 * UNITS };
}

export function assertSoundCompute(spec: ComputeSpec): void {
  const part = percentOfUnits(spec.p, spec.n);
  if (part === null) throw new Error('compute: the amount is not exact');
  if (part === spec.n) throw new Error('compute: 100% asks nothing');
}

export const computeBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateCompute(difficulty, random);
  assertSoundCompute(spec);
  const { p, n } = spec;
  const answer = percentOfUnits(p, n)!;
  return amountAnswer({
    id: `g6pcc-${index}`,
    prompt: `${p}% of ${showUnits(n)}`,
    units: answer,
    slips: [n - answer, answer * 10, answer / 10, p * UNITS, n + answer],
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.compute`, promptParams: { p, n: showUnits(n) }, math: `${p}% × ${showUnits(n)}`, visual: { kind: 'none' }, explainKey: `${NS}.explain.compute`, explainParams: { p, n: showUnits(n) } },
  });
});

/* ---------------------------------------------------------------- shortcut: which calculation gives p% */

export interface ShortcutSpec {
  p: number;
  /** The quantity (whole number). */
  n: number;
  /** The right calculation as a text and every wrong one; all have distinct percents. */
  right: string;
  wrong: string[];
}

interface Calc {
  /** The percent of the whole this calculation really gives. */
  percent: number;
  text: string;
}

/** `n ÷ d × a` is a/d of n, which is 100·a/d percent. */
function divTimes(n: number, d: number, a: number): Calc {
  if (d < 2) return { percent: 0, text: '' };
  return { percent: (100 * a) / d, text: a === 1 ? `${n} ÷ ${d}` : `${n} ÷ ${d} × ${a}` };
}

/** `n ÷ 10 × a (+ n ÷ 20)` is 10a (+5) percent. */
function tenths(n: number, a: number, five: boolean): Calc {
  const left = a === 0 ? '' : a === 1 ? `${n} ÷ 10` : `${n} ÷ 10 × ${a}`;
  const right = five ? `${n} ÷ 20` : '';
  return { percent: 10 * a + (five ? 5 : 0), text: left && right ? `${left} + ${right}` : left || right };
}

function distinctWrong(right: Calc, candidates: Calc[]): string[] {
  const seen = new Set<number>([right.percent]);
  const out: string[] = [];
  for (const candidate of candidates) {
    if (out.length >= 3) break;
    if (seen.has(candidate.percent) || candidate.percent <= 0) continue;
    seen.add(candidate.percent);
    out.push(candidate.text);
  }
  return out;
}

export function generateShortcut(difficulty: G6Difficulty, random: RandomSource): ShortcutSpec {
  const n = pick(random, multiplesOf(20, 40, 400));
  const divisors = [2, 4, 5, 10, 20, 25, 100];
  if (difficulty === 'basic') {
    const p = pick(random, [10, 20, 25, 50]);
    const d = 100 / p;
    const right = divTimes(n, d, 1);
    const slips = [divTimes(n, p, 1), ...divisors.map((other) => divTimes(n, other, 1))];
    return { p, n, right: right.text, wrong: distinctWrong(right, slips) };
  }
  if (difficulty === 'intermediate') {
    const options: [number, number][] = [[20, 1], [100, 1], [4, 3], [10, 3], [10, 4], [5, 2], [5, 3], [10, 7]];
    const [d, a] = pick(random, options);
    const right = divTimes(n, d, a);
    const slips = [divTimes(n, a, d), divTimes(n, d, a + 1), divTimes(n, d, Math.max(1, a - 1)), divTimes(n, a * d, 1), ...divisors.map((other) => divTimes(n, other, 1)), ...[2, 3, 4].map((times) => divTimes(n, d, times))];
    return { p: right.percent, n, right: right.text, wrong: distinctWrong(right, slips) };
  }
  const a = randomInt(random, 1, 9);
  const five = a === 1 ? true : random() < 0.75;
  const right = tenths(n, a, five);
  const slips = [tenths(n, a, !five), tenths(n, a + 1, five), tenths(n, Math.max(0, a - 1), five), tenths(n, a + 2, !five), tenths(n, 0, true), tenths(n, a * 2, five), tenths(n, a, false)];
  return { p: right.percent, n, right: right.text, wrong: distinctWrong(right, slips) };
}

export function assertSoundShortcut(spec: ShortcutSpec): void {
  if (spec.wrong.length !== 3) throw new Error('shortcut: needs three wrong calculations');
  const all = [spec.right, ...spec.wrong];
  if (new Set(all).size !== 4) throw new Error('shortcut: options must differ');
  if (spec.n % 20 !== 0) throw new Error('shortcut: n must split by 20');
}

export const shortcutBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateShortcut(difficulty, random);
  assertSoundShortcut(spec);
  return makeChoice({
    id: `g6pcs-${index}`,
    prompt: `shortcut ${spec.p} ${spec.n}`,
    answer: spec.right,
    options: shuffledOptions(spec.right, spec.wrong, random),
    optionStyle: 'order',
    payload: { promptKey: `${NS}.prompt.shortcut`, promptParams: { p: spec.p, n: spec.n }, visual: { kind: 'none' }, explainKey: `${NS}.explain.shortcut`, explainParams: { p: spec.p, n: spec.n } },
  });
});

/* ---------------------------------------------------------------- table: from a known 10%, 5% or 1% */

export interface TableSpec {
  /** The known percent (10, 5 or 1), its amount x, and the percent asked. */
  known: 10 | 5 | 1;
  x: number;
  p: number;
}

export function generateTable(difficulty: G6Difficulty, random: RandomSource): TableSpec {
  if (difficulty === 'basic') return { known: 10, x: randomInt(random, 2, 30), p: pick(random, [20, 30, 40, 50, 60, 70, 80, 90]) };
  if (difficulty === 'intermediate') {
    if (random() < 0.5) return { known: 1, x: randomInt(random, 2, 24), p: pick(random, [randomInt(random, 2, 9), randomInt(random, 11, 99)]) };
    return { known: 10, x: 2 * randomInt(random, 1, 15), p: pick(random, [5, 15, 25, 35, 45, 55, 65, 75, 85, 95]) };
  }
  if (random() < 0.5) return { known: 5, x: randomInt(random, 2, 30), p: pick(random, [15, 25, 35, 45, 55, 65, 75, 85, 95, 105, 115, 125, 150, 175]) };
  return { known: 10, x: 2 * randomInt(random, 1, 20), p: pick(random, [105, 115, 125, 135, 145, 155, 175, 190, 110, 120, 140, 150]) };
}

/** The asked amount, thousandths: x times p over known (exact), or null. */
export function tableAnswer(spec: TableSpec): number | null {
  const product = spec.x * spec.p * UNITS;
  return product % spec.known === 0 ? product / spec.known : null;
}

export function assertSoundTable(spec: TableSpec): void {
  const answer = tableAnswer(spec);
  if (answer === null) throw new Error('table: the amount is not exact');
  if (spec.p === spec.known) throw new Error('table: asks what is given');
}

export const tableBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateTable(difficulty, random);
  assertSoundTable(spec);
  const { known, x, p } = spec;
  const answer = tableAnswer(spec)!;
  return amountAnswer({
    id: `g6pct-${index}`,
    prompt: `table ${known} ${x} ${p}`,
    units: answer,
    slips: [x * (p / known + 1) * UNITS, x * p * UNITS * 10 / known, x * UNITS + (p - known) * UNITS, x * p * UNITS, (answer * known) / 10, answer + x * UNITS].filter((value) => Number.isInteger(value)),
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.table.${known}`, promptParams: { x, p }, visual: { kind: 'none' }, explainKey: `${NS}.explain.table.${known}`, explainParams: { x, p, known, part: showUnits(answer) } },
  });
});

/* ---------------------------------------------------------------- story */

export interface StorySpec {
  scene: Scene;
  p: number;
  n: number;
  /** `part`: the amount that is p% of n; `left`: what remains after it. */
  ask: 'part' | 'left';
}

export function generateStory(difficulty: G6Difficulty, random: RandomSource): StorySpec {
  const scene = pick(random, SCENES);
  if (difficulty === 'basic') {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const p = pick(random, [10, 20, 25, 50]);
      const n = pick(random, multiplesOf(20, 40, 400));
      if ((p * n) % 100 === 0) return { scene, p, n, ask: 'part' };
    }
  }
  const p = difficulty === 'intermediate' ? pick(random, [5, 15, 30, 35, 40, 45, 60, 65, 70, 75, 80, 90]) : randomInt(random, 2, 98);
  const step = 100 / gcdOf(p, 100);
  const top = difficulty === 'hard' ? 600 : 300;
  const n = step * randomInt(random, Math.ceil(40 / step), Math.max(Math.ceil(40 / step), Math.floor(top / step)));
  return { scene, p, n, ask: difficulty === 'hard' ? 'left' : 'part' };
}

export function assertSoundStory(spec: StorySpec): void {
  if ((spec.p * spec.n) % 100 !== 0) throw new Error('story: the part is not a whole number');
  if (spec.p <= 0 || spec.p >= 100) throw new Error('story: p must be between 0 and 100');
}

export const storyBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateStory(difficulty, random);
  assertSoundStory(spec);
  const { scene, p, n, ask } = spec;
  const part = (p * n) / 100;
  const answer = (ask === 'part' ? part : n - part) * UNITS;
  return amountAnswer({
    id: `g6pcy-${index}`,
    prompt: `story ${scene} ${ask} ${p} ${n}`,
    units: answer,
    slips: ask === 'part' ? [(n - part) * UNITS, part * UNITS * 10, p * UNITS, n * UNITS / 10] : [part * UNITS, (n - part) * UNITS * 10, (100 - p) * UNITS, n * UNITS / 10],
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.story.${ask}.${scene}`, promptParams: { p, n }, visual: { kind: 'none' }, explainKey: `${NS}.explain.story.${ask}`, explainParams: { p, n, part, rest: n - part } },
  });
});

/* ---------------------------------------------------------------- activities */

export const OF_QUANTITY_SKILLS = {
  picture: 'g6PcPicture',
  compute: 'g6PcCompute',
  shortcut: 'g6PcShortcut',
  table: 'g6PcTable',
  story: 'g6PcStory',
} as const;

export const ofQuantityActivities = [
  createG6Activity(OF_QUANTITY_SKILLS.picture, `${NS}.skills.${OF_QUANTITY_SKILLS.picture}`, pictureBuilder),
  createG6Activity(OF_QUANTITY_SKILLS.compute, `${NS}.skills.${OF_QUANTITY_SKILLS.compute}`, computeBuilder),
  createG6Activity(OF_QUANTITY_SKILLS.shortcut, `${NS}.skills.${OF_QUANTITY_SKILLS.shortcut}`, shortcutBuilder),
  createG6Activity(OF_QUANTITY_SKILLS.table, `${NS}.skills.${OF_QUANTITY_SKILLS.table}`, tableBuilder),
  createG6Activity(OF_QUANTITY_SKILLS.story, `${NS}.skills.${OF_QUANTITY_SKILLS.story}`, storyBuilder),
];
