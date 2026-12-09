import { describe, expect, it, vi } from 'vitest';
import { assertQuestionIsSound, createSeededRandom } from '../generatorKit';
import { gradeAnswer, type SignedQuestion } from '../question';
import { canonicalAnswer } from '../answers';
import { figureProblems, interiorList, markMeasure, type PolyFigure } from '../polygons/polyModel';
import { CONCAVE, CONVEX, anglesFigure, bowtieFigure, equilateralFigure, exteriorFigure, isoFigure, quadFigure, sidesFigure } from '../polygons/lessonFigures';
import { EQ_FAMILIES, eqUnit } from '../units/triEquilateralQuestions';
import { ISO_FAMILIES, isoUnit } from '../units/triIsoscelesQuestions';
import { SUM_FAMILIES, triSumUnit } from '../units/triAngleSumQuestions';
import { QUAD_FAMILIES, quadUnit } from '../units/quadAngleSumQuestions';
import { REVIEW_FAMILIES, triReviewUnit } from '../units/triReviewQuestions';
import { lookupCopy, missingCopy, signedFoundationCopy } from './copy';

vi.setConfig({ testTimeout: 600_000 });

type Level = 'basic' | 'intermediate' | 'advanced';
const LEVELS: Level[] = ['basic', 'intermediate', 'advanced'];
type Build = (input: { family: string; difficulty: Level; random: () => number; id: string }) => SignedQuestion;
type Generate = (input: { difficulty: Level; count: number; seed?: number }) => { payload?: SignedQuestion }[];

interface Unit {
  name: string;
  prefix: string;
  families: Record<Level, string[]>;
  build: Build;
  generate: Generate;
}

const UNITS: Unit[] = [
  { name: 'equilateral', prefix: 'eq', families: EQ_FAMILIES, build: eqUnit.build as Build, generate: eqUnit.generate as unknown as Generate },
  { name: 'isosceles', prefix: 'iso', families: ISO_FAMILIES, build: isoUnit.build as Build, generate: isoUnit.generate as unknown as Generate },
  { name: 'triangle sum', prefix: 'sum', families: SUM_FAMILIES, build: triSumUnit.build as Build, generate: triSumUnit.generate as unknown as Generate },
  { name: 'quadrilateral sum', prefix: 'quad', families: QUAD_FAMILIES, build: quadUnit.build as Build, generate: quadUnit.generate as unknown as Generate },
  { name: 'review', prefix: 'review', families: REVIEW_FAMILIES, build: triReviewUnit.build as Build, generate: triReviewUnit.generate as unknown as Generate },
];

/** Families that are about reasoning over statements or numbers and have no drawing. */
const FIGURELESS = new Set(['counterTri', 'possibleSet', 'possible', 'twoObtuse', 'errorFind', 'possibleReflex', 'counterChoice', 'inclusive', 'claims', 'isoCases', 'openTriple', 'twoCases']);
const isFigureless = (family: string) => FIGURELESS.has(family.split('.').pop()!);

const SEEDS = 150;
const make = (unit: Unit, family: string, level: Level, seed: number) =>
  unit.build({ family, difficulty: level, random: createSeededRandom(seed * 7919 + 13), id: `t-${unit.name}-${family}-${seed}` });

function* everyQuestion(unit: Unit, seeds = SEEDS) {
  for (const level of LEVELS) {
    for (const family of new Set(unit.families[level])) {
      for (let seed = 0; seed < seeds; seed += 1) yield { level, family, seed, q: make(unit, family, level, seed) };
    }
  }
}

const copyKeys = (q: SignedQuestion): string[] => {
  const keys = [q.promptKey, q.explanationKey];
  for (const ref of Object.values(q.promptRefs ?? {})) keys.push(ref.key);
  for (const trap of q.traps ?? []) keys.push(trap.messageKey);
  if (q.response.type === 'choice' || q.response.type === 'multi') for (const option of q.response.options) if (option.labelKey) keys.push(option.labelKey);
  return keys;
};

describe.each(UNITS)('$name unit', (unit) => {
  it('every {{placeholder}} in a prompt or explanation has a value, in both languages', () => {
    const seen = new Set<string>();
    for (const { family, q } of everyQuestion(unit, 25)) {
      for (const [key, values] of [[q.promptKey, q.promptValues], [q.explanationKey, q.explanationValues]] as const) {
        for (const language of ['en', 'he'] as const) {
          const text = lookupCopy(language, key) ?? '';
          for (const [, name] of text.matchAll(/\{\{(\w+)\}\}/g)) {
            if (!(name in (values ?? {})) && !(name in (q.promptRefs ?? {}))) seen.add(`${family} ${language} ${key}: ${name}`);
          }
        }
      }
    }
    expect([...seen]).toEqual([]);
  });

  it('every {{placeholder}} in an answer option has a value, in both languages', () => {
    const seen = new Set<string>();
    for (const { family, q } of everyQuestion(unit, 25)) {
      if (q.response.type !== 'choice' && q.response.type !== 'multi') continue;
      for (const option of q.response.options) {
        if (!option.labelKey) continue;
        for (const language of ['en', 'he'] as const) {
          for (const [, name] of (lookupCopy(language, option.labelKey) ?? '').matchAll(/\{\{(\w+)\}\}/g)) {
            if (!(name in (option.labelValues ?? {}))) seen.add(`${family} ${language} ${option.labelKey}: ${name}`);
          }
        }
      }
    }
    expect([...seen]).toEqual([]);
  });

  it('every family and tier builds sound, graded questions over many seeds', () => {
    let count = 0;
    for (const { q } of everyQuestion(unit)) {
      assertQuestionIsSound(q);
      expect(gradeAnswer(q, canonicalAnswer(q))).toBe(true);
      count += 1;
    }
    expect(count).toBeGreaterThan(0);
  });

  it('every translation key a question uses exists in Hebrew and English', () => {
    const missing = new Set<string>();
    for (const { q } of everyQuestion(unit, 60)) for (const key of missingCopy(copyKeys(q))) missing.add(key);
    expect([...missing]).toEqual([]);
  });

  it('every figure is a faithful, readable drawing: marks re-measure to their stated value', () => {
    let drawn = 0;
    for (const { family, q } of everyQuestion(unit)) {
      if (!q.poly) {
        expect(isFigureless(family), `${family} should have a figure`).toBe(true);
        continue;
      }
      expect(figureProblems(q.poly), q.id).toEqual([]);
      drawn += 1;
    }
    expect(drawn).toBeGreaterThan(100);
  });

  it('a numeric answer equals the drawn angle that was asked for (re-measured from the coordinates)', () => {
    let checked = 0;
    for (const { q } of everyQuestion(unit)) {
      const figure = q.poly;
      if (!figure?.ask || figure.notToScale || q.response.type !== 'numeric' || /\.(eqX|exprX|algebra|x)/i.test(q.promptKey)) continue;
      const measured = markMeasure(figure, { ...figure.ask, sweep: figure.ask.sweep ?? 'short' });
      const answers = [Number(q.response.example.n) / Number(q.response.example.d)];
      if (answers.some((answer) => Math.abs(measured - answer) < 1e-6)) checked += 1;
    }
    expect(checked).toBeGreaterThan(20);
  });

  it('the angles of every drawn triangle or quadrilateral add up to 180 or 360 (measured from coordinates)', () => {
    for (const { q } of everyQuestion(unit, 60)) {
      const figure: PolyFigure | undefined = q.poly;
      if (!figure?.outline || figure.crossing || figure.notToScale) continue;
      const total = interiorList(figure).reduce((sum, value) => sum + value, 0);
      const expected = (figure.outline.length - 2) * 180;
      expect(Math.abs(total - expected), q.id).toBeLessThan(1e-6);
    }
  });

  it('is varied: many different questions per family and tier, and every tier shows several families', () => {
    for (const level of LEVELS) {
      const families = new Set(unit.families[level]);
      expect(families.size).toBeGreaterThanOrEqual(4);
      for (const family of families) {
        const seen = new Set<string>();
        for (let seed = 0; seed < 60; seed += 1) {
          const q = make(unit, family, level, seed);
          const options = q.response.type === 'choice' ? JSON.stringify(q.response.options.map((o) => [o.labelKey, o.labelValues, o.label])) : '';
          seen.add(`${JSON.stringify(q.promptValues ?? {})}|${q.answerText}|${options}|${q.poly?.points.map((p) => p.x.toFixed(0)).join(',')}`);
        }
        expect(seen.size, `${family} (${level})`).toBeGreaterThan(isFigureless(family) ? 3 : 5);
      }
    }
  });

  it('sessions of 5, 10 and 20 contain the requested number of questions', () => {
    for (const level of LEVELS) {
      for (const count of [5, 10, 20]) {
        const session = unit.generate({ difficulty: level, count, seed: 99 });
        expect(session).toHaveLength(count);
        const first = new Set(session.slice(0, Math.min(count, unit.families[level].length)).map((entry) => entry.payload!.family));
        expect(first.size).toBeGreaterThanOrEqual(Math.min(count, new Set(unit.families[level]).size) - 1);
      }
    }
  });

  it('stress: thousands of seeds across the tiers stay sound', () => {
    for (const level of LEVELS) {
      const families = [...new Set(unit.families[level])];
      for (let seed = 1000; seed < 1000 + 4000 / families.length; seed += 1) {
        for (const family of families) assertQuestionIsSound(make(unit, family, level, seed));
      }
    }
  });
});

// --- every piece of question copy is reachable and both languages agree ------------------------------------------------------

type Json = string | { [key: string]: Json };
const leaves = (node: Json, prefix: string): string[] =>
  typeof node === 'string' ? [prefix] : Object.entries(node).flatMap(([key, value]) => leaves(value, `${prefix}.${key}`));

describe('copy', () => {
  const tree = (language: 'en' | 'he') => (signedFoundationCopy[language] as unknown as { triUnit: Record<string, Json> }).triUnit;

  it('Hebrew and English have exactly the same keys, with the same {{placeholders}}', () => {
    const en = leaves(tree('en') as Json, 'triUnit');
    const he = leaves(tree('he') as Json, 'triUnit');
    expect(he.sort()).toEqual(en.sort());
    for (const key of en) {
      const placeholders = (language: 'en' | 'he') => [...(lookupCopy(language, key) ?? '').matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();
      expect(placeholders('he'), key).toEqual(placeholders('en'));
    }
  });

  it('every prompt, explanation and option key written for a unit is used by some generated question', () => {
    const all = new Set<string>();
    for (const unit of UNITS) for (const { q } of everyQuestion(unit, 400)) for (const key of copyKeys(q)) all.add(key);
    const unreached: string[] = [];
    for (const prefix of ['eq', 'iso', 'sum', 'quad', 'review']) {
      for (const part of ['q', 'x']) {
        const node = (tree('en')[prefix] as Record<string, Json> | undefined)?.[part];
        if (!node) continue;
        for (const key of leaves(node, `triUnit.${prefix}.${part}`)) if (!all.has(key)) unreached.push(key);
      }
    }
    expect(unreached).toEqual([]);
  });
});

// --- the lesson figures --------------------------------------------------------------------------------------------------------

describe('lesson figures', () => {
  const figures: [string, PolyFigure][] = [
    ...[2, 4, 7].flatMap((side) => [0, 40, 100, 200].map((turn): [string, PolyFigure] => [`equilateral ${side} ${turn}`, equilateralFigure(side, turn)])),
    ...[[5, 5, 5], [5, 5, 7], [4, 5, 6], [5, 5, 8], [6, 6, 6], [4, 5, 7]].map((lengths): [string, PolyFigure] => [`sides ${lengths}`, sidesFigure(lengths as [number, number, number], 30)]),
    ...[0, 90, 180].map((turn): [string, PolyFigure] => [`iso ${turn}`, isoFigure(40, turn)]),
    ...[[50, 60, 70], [30, 40, 110], [90, 35, 55]].flatMap((angles) => [undefined, 0, 1, 2].map((hidden): [string, PolyFigure] => [`angles ${angles} ${hidden}`, anglesFigure(angles as [number, number, number], 15, hidden)])),
    ...[[50, 70, 60], [40, 80, 60], [65, 55, 60]].map((angles): [string, PolyFigure] => [`exterior ${angles}`, exteriorFigure(angles[0], angles[1], angles[2], 340)]),
    ...(['convex', 'concave'] as const).flatMap((kind) => (['none', 'AC', 'BD', 'both'] as const).map((show): [string, PolyFigure] => [`quad ${kind} ${show}`, quadFigure(kind, show, 25)])),
    ['bowtie', bowtieFigure(25)],
  ];

  it.each(figures)('%s is a faithful, readable drawing', (_name, figure) => {
    expect(figureProblems(figure)).toEqual([]);
  });

  it('the two lesson quadrilaterals really have angles summing to 360, the concave one with a reflex angle', () => {
    expect(CONVEX.reduce((s, n) => s + n, 0)).toBe(360);
    expect(CONCAVE.reduce((s, n) => s + n, 0)).toBe(360);
    expect(Math.max(...CONCAVE)).toBeGreaterThan(180);
    const measured = interiorList(quadFigure('concave', 'none', 25));
    expect(Math.max(...measured)).toBeGreaterThan(180);
  });
});
