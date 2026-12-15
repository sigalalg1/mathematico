import { builderFor, createG5Activity, decimalQuestion, entryFrom, optionsFor, pick, randomInt, textQuestion, type G5Builder, type RandomSource } from './common';
import { fmtExact, fmtUnits, gcd, parseDecimal, placesOf, UNITS } from './dec';
import type { G5Difficulty } from './types';

/**
 * Book 15, percent (printed pp. 97-112): a percent is a part of 100. Hundred-square pictures and jugs lead to "31 out
 * of 100 = 31% = 0.31", the common percents (10%, 20%, 25%, 50%, 75%, 100%) are tied to simple fractions, and a
 * percent of a quantity is found through them (25% of 40 students). Over 100% appears in the book (113%, 450%).
 */

const pct = (n: number) => `${n}%`;
const asPercent = (value: string): number | null => parseDecimal(value);

/** A percent answer: the option text is "n%", a typed answer may omit the sign; graded by value. */
function percentQuestion(input: { id: string; prompt: string; n: number; wrong: number[]; random: RandomSource; payload: Parameters<typeof textQuestion>[0]['payload']; difficulty: G5Difficulty; typedFrom: G5Difficulty | null }) {
  const { n, random } = input;
  const options = optionsFor(pct(n), input.wrong.filter((v) => v > 0).map(pct), (k) => [pct(n + k), pct(Math.max(1, n - k))], random);
  const response = input.typedFrom === null ? 'choice' : entryFrom(input.difficulty, input.typedFrom);
  return textQuestion({ id: input.id, prompt: input.prompt, answer: pct(n), options, payload: { ...input.payload, response, entryUnit: '%' }, grade: (value) => asPercent(value) === n * UNITS });
}

const properFractions = (texts: string[]): string[] => texts.filter((text) => {
  const [n, d] = text.split('/').map(Number);
  return n >= 1 && n < d;
});

const swapDigits = (n: number) => (n >= 10 && n < 100 ? (n % 10) * 10 + Math.floor(n / 10) : n + 1);

/* ------------------------------------------------------------------ meaning: shaded hundred squares */

export function generateMeaning(difficulty: G5Difficulty, random: RandomSource): number {
  if (difficulty === 'basic') return pick(random, [10, 20, 30, 40, 50, 60, 70, 80, 90, 25, 75, 100, 1, 5]);
  if (difficulty === 'intermediate') return randomInt(random, 2, 99);
  return pick(random, [randomInt(random, 101, 199), 200, randomInt(random, 101, 160), randomInt(random, 2, 99)]);
}

export function meaningBuilder(): G5Builder {
  return builderFor((difficulty, random, index) => {
    const p = generateMeaning(difficulty, random);
    const whole = Math.floor(p / 100) - (p % 100 === 0 && p >= 100 ? 1 : 0);
    const shaded = p - whole * 100;
    const visual = { kind: 'grid', whole, shaded, of: 100 } as const;
    const id = `g5pm-${index}`;
    if (random() < 0.35) {
      const answer = `${p}/100`;
      return textQuestion({
        id,
        prompt: `frac ${p}`,
        answer,
        options: optionsFor(answer, [`${swapDigits(p)}/100`, `${p}/10`, `${p + 1}/100`, `${p}/1000`, `${100 - p}/100`].filter((v) => !v.startsWith('-')), (k) => [`${p + k}/100`, `${Math.max(1, p - k)}/100`], random),
        payload: { promptKey: 'grade5Dec.percent.prompt.gridToFraction', visual, explainKey: 'grade5Dec.percent.explain.grid' },
      });
    }
    return percentQuestion({ id, prompt: `pct ${p}`, n: p, wrong: [swapDigits(p), p * 10, 100 - p < 1 ? p + 10 : 100 - p, p + 1, p - 1, Math.floor(p / 10) || 1], random, payload: { promptKey: 'grade5Dec.percent.prompt.gridToPercent', visual, response: 'choice', optionStyle: 'text', explainKey: 'grade5Dec.percent.explain.grid' }, difficulty, typedFrom: 'hard' });
  });
}

export const MEANING_SKILL = 'g5PercentMeaning';
export const meaningActivity = createG5Activity(MEANING_SKILL, `grade5Dec.percent.skills.${MEANING_SKILL}`, meaningBuilder());

/* ------------------------------------------------------------------ convert: fraction / percent / decimal */

export type ConvertForm = 'fracToPct' | 'pctToFrac' | 'pctToDec' | 'decToPct';

export function generateConvertPct(difficulty: G5Difficulty, random: RandomSource): { form: ConvertForm; n: number } {
  const form = pick(random, ['fracToPct', 'pctToFrac', 'pctToDec', 'decToPct'] as ConvertForm[]);
  if (difficulty === 'basic') return { form: pick(random, ['fracToPct', 'pctToFrac', 'fracToPct']), n: randomInt(random, 1, 99) };
  if (difficulty === 'intermediate') return { form, n: form === 'pctToDec' || form === 'decToPct' ? pick(random, [randomInt(random, 1, 99), randomInt(random, 1, 9) * 10, randomInt(random, 1, 9)]) : randomInt(random, 2, 99) };
  return { form, n: pick(random, [randomInt(random, 101, 499), randomInt(random, 101, 250), randomInt(random, 2, 99)]) };
}

export function convertPctBuilder(): G5Builder {
  return builderFor((difficulty, random, index) => {
    const { form, n } = generateConvertPct(difficulty, random);
    const id = `g5pc-${index}`;
    const dec = n * 10; // thousandths of n / 100
    if (form === 'fracToPct') {
      return percentQuestion({ id, prompt: `${n}/100`, n, wrong: [swapDigits(n), n * 10, Math.max(1, Math.floor(n / 10)), n + 1, n - 1], random, payload: { promptKey: 'grade5Dec.percent.prompt.fracToPct', math: `${n}/100`, visual: { kind: 'none' }, response: 'choice', optionStyle: 'text', explainKey: 'grade5Dec.percent.explain.convert' }, difficulty, typedFrom: 'hard' });
    }
    if (form === 'decToPct') {
      return percentQuestion({ id, prompt: fmtUnits(dec, Math.max(1, placesOf(dec))), n, wrong: [n * 10, Math.max(1, Math.floor(n / 10)), swapDigits(n), n + 10, n - 10], random, payload: { promptKey: 'grade5Dec.percent.prompt.decToPct', math: fmtUnits(dec, Math.max(1, placesOf(dec))), visual: { kind: 'none' }, response: 'choice', optionStyle: 'text', explainKey: 'grade5Dec.percent.explain.convert' }, difficulty, typedFrom: 'hard' });
    }
    if (form === 'pctToFrac') {
      const answer = `${n}/100`;
      return textQuestion({
        id,
        prompt: `${n}%`,
        answer,
        options: optionsFor(answer, [`${n}/10`, `${swapDigits(n)}/100`, `${n}/1000`, `${100 - n > 0 ? 100 - n : n + 1}/100`], (k) => [`${n + k}/100`, `${Math.max(1, n - k)}/100`], random),
        payload: { promptKey: 'grade5Dec.percent.prompt.pctToFrac', math: `${n}%`, visual: { kind: 'none' }, explainKey: 'grade5Dec.percent.explain.convert' },
      });
    }
    return decimalQuestion({
      id,
      prompt: `${n}% dec`,
      answer: dec,
      places: Math.max(1, placesOf(dec)),
      wrong: [dec * 10, dec % 10 === 0 ? dec / 10 : 0, swapDigits(n) * 10, n * UNITS, dec + 10, dec - 10].filter((v) => v > 0),
      step: n % 10 === 0 ? 100 : 10,
      random,
      payload: { promptKey: 'grade5Dec.percent.prompt.pctToDec', math: `${n}%`, visual: { kind: 'none' }, response: entryFrom(difficulty, 'hard'), explainKey: 'grade5Dec.percent.explain.convert' },
    });
  });
}

export const CONVERT_PCT_SKILL = 'g5PercentConvert';
export const convertPctActivity = createG5Activity(CONVERT_PCT_SKILL, `grade5Dec.percent.skills.${CONVERT_PCT_SKILL}`, convertPctBuilder());

/* ------------------------------------------------------------------ common percents */

export type CommonForm = 'bar' | 'fracToPct' | 'pctToFrac';

const COMMON_BAR = [10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90, 100];
const COMMON_FRACTIONS: [number, number][] = [[1, 2], [1, 4], [3, 4], [1, 10], [3, 10], [7, 10], [1, 5], [2, 5], [3, 5], [4, 5]];
const HARD_FRACTIONS: [number, number][] = [[3, 20], [7, 20], [9, 20], [4, 25], [7, 25], [12, 25], [4, 50], [9, 50], [21, 50], [1, 20], [11, 20], [13, 20]];

export function generateCommon(difficulty: G5Difficulty, random: RandomSource): { form: CommonForm; n: number; d: number; percent: number } {
  const form: CommonForm = difficulty === 'basic' ? pick(random, ['bar', 'bar', 'pctToFrac', 'fracToPct']) : pick(random, ['fracToPct', 'pctToFrac', 'bar']);
  const [n, d] = difficulty === 'hard' ? pick(random, HARD_FRACTIONS) : pick(random, COMMON_FRACTIONS);
  const percent = (n * 100) / d;
  return { form: difficulty === 'hard' && form === 'bar' ? 'fracToPct' : form, n, d, percent };
}

export function commonBuilder(): G5Builder {
  return builderFor((difficulty, random, index) => {
    const { form, n, d, percent } = generateCommon(difficulty, random);
    const id = `g5pcm-${index}`;
    if (form === 'bar') {
      const p = pick(random, COMMON_BAR);
      return percentQuestion({ id, prompt: `bar ${p}`, n: p, wrong: [100 - p, p + 10, p - 10, p * 2 <= 100 ? p * 2 : 5, Math.floor(p / 2)], random, payload: { promptKey: 'grade5Dec.percent.prompt.bar', visual: { kind: 'bar', percent: p }, response: 'choice', optionStyle: 'text', explainKey: 'grade5Dec.percent.explain.bar' }, difficulty, typedFrom: null });
    }
    const g = gcd(n, d);
    const rn = n / g;
    const rd = d / g;
    if (form === 'pctToFrac') {
      const answer = `${rn}/${rd}`;
      return textQuestion({
        id,
        prompt: `${fmtExact(percent * UNITS)}%`,
        answer,
        options: optionsFor(answer, properFractions([`${rd}/${rn}`, `${rn}/${rd * 10}`, `${rn + 1}/${rd}`, `${rn}/${rd + 1}`, `1/${rn + rd}`]), (k) => properFractions([`${rn + k}/${rd + k}`, `${rn}/${rd + k * 2}`, `${rn}/${rd + k * 3}`]), random, (a, b) => {
          const [an, ad] = a.split('/').map(Number);
          const [bn, bd] = b.split('/').map(Number);
          return an * bd === bn * ad;
        }),
        payload: { promptKey: 'grade5Dec.percent.prompt.pctToFrac2', math: `${percent}%`, visual: { kind: 'none' }, explainKey: 'grade5Dec.percent.explain.common' },
      });
    }
    return percentQuestion({ id, prompt: `${n}/${d}`, n: percent, wrong: [swapDigits(percent), percent * 10 > 100 ? percent + 10 : percent * 10, Math.round(100 / d), n * d > 100 ? 25 : n * d, percent + 5, percent - 5], random, payload: { promptKey: 'grade5Dec.percent.prompt.fracToPct2', math: `${n}/${d}`, visual: { kind: 'none' }, response: 'choice', optionStyle: 'text', explainKey: 'grade5Dec.percent.explain.common' }, difficulty, typedFrom: 'hard' });
  });
}

export const COMMON_SKILL = 'g5PercentCommon';
export const commonActivity = createG5Activity(COMMON_SKILL, `grade5Dec.percent.skills.${COMMON_SKILL}`, commonBuilder());

/* ------------------------------------------------------------------ percent of a quantity */

export type OfKind = 'of' | 'story' | 'whatPercent';
export const STORY_KINDS = ['students', 'money', 'stickers', 'pages', 'cookies'] as const;

export const OF_PERCENTS: Record<G5Difficulty, number[]> = { basic: [50, 10, 25, 100], intermediate: [20, 75, 5, 30, 40, 60, 70, 80, 90, 10, 25, 50], hard: [12, 15, 35, 45, 55, 65, 85, 95, 2, 4, 8, 20, 75, 1] };
export const OF_QUANTITIES: Record<G5Difficulty, number[]> = { basic: [20, 40, 60, 80, 100, 200, 120], intermediate: [20, 40, 60, 80, 100, 120, 200, 140, 160], hard: [100, 200, 300, 400, 500, 120, 250, 40, 20, 50, 60, 80] };

export interface OfSpec {
  kind: OfKind;
  p: number;
  n: number;
  /** The answer: the part for `of` and `story`, the percent for `whatPercent`. */
  answer: number;
  story: (typeof STORY_KINDS)[number];
}

export function generateOf(difficulty: G5Difficulty, random: RandomSource): OfSpec {
  const story = pick(random, STORY_KINDS);
  if (difficulty === 'hard' && random() < 0.3) {
    const n = pick(random, [10, 20, 25, 40, 50, 100, 200]);
    const part = randomInt(random, 1, n - 1);
    if ((part * 100) % n === 0) return { kind: 'whatPercent', p: (part * 100) / n, n, answer: (part * 100) / n, story };
  }
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const p = pick(random, OF_PERCENTS[difficulty]);
    const n = pick(random, OF_QUANTITIES[difficulty]);
    if ((p * n) % 100 !== 0 || p * n === 0) continue;
    return { kind: difficulty === 'basic' && random() < 0.5 ? 'of' : pick(random, ['of', 'story', 'story'] as OfKind[]), p, n, answer: (p * n) / 100, story };
  }
  return { kind: 'of', p: 50, n: 80, answer: 40, story };
}

export function ofBuilder(): G5Builder {
  return builderFor((difficulty, random, index) => {
    const spec = generateOf(difficulty, random);
    const id = `g5pof-${index}`;
    const { p, n, answer } = spec;
    const response = entryFrom(difficulty, 'intermediate');
    if (spec.kind === 'whatPercent') {
      const part = (answer * n) / 100;
      return percentQuestion({ id, prompt: `${part} of ${n}`, n: answer, wrong: [part, n - part > 0 ? Math.round(((n - part) * 100) / n) : 10, answer + 10, Math.max(1, answer - 10), part * 10], random, payload: { promptKey: 'grade5Dec.percent.prompt.whatPercent', promptParams: { part, n }, visual: { kind: 'none' }, response, optionStyle: 'text', explainKey: 'grade5Dec.percent.explain.whatPercent' }, difficulty, typedFrom: 'hard' });
    }
    const wrong = [p, n - answer, answer * 10, Math.max(1, Math.round(answer / 10)), answer + 10, answer - 10, Math.round(n / 4), n].filter((v) => v > 0 && v !== answer);
    return decimalQuestion({
      id,
      prompt: `${p}% of ${n}`,
      answer: answer * UNITS,
      places: 0,
      wrong: wrong.map((v) => v * UNITS),
      step: UNITS,
      random,
      payload: spec.kind === 'story'
        ? { promptKey: `grade5Dec.percent.story.${spec.story}`, promptParams: { p, n }, visual: { kind: 'none' }, response, explainKey: 'grade5Dec.percent.explain.of', explainParams: { p, n } }
        : { promptKey: 'grade5Dec.percent.prompt.of', promptParams: { p, n }, math: `${p}% × ${n}`, visual: { kind: 'none' }, response, explainKey: 'grade5Dec.percent.explain.of', explainParams: { p, n } },
    });
  });
}

export const OF_SKILL = 'g5PercentOf';
export const ofActivity = createG5Activity(OF_SKILL, `grade5Dec.percent.skills.${OF_SKILL}`, ofBuilder());
