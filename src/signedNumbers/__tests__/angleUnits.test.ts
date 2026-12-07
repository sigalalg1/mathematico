import { describe, expect, it, vi } from 'vitest';
import { assertQuestionIsSound, createSeededRandom } from '../generatorKit';
import { gradeAnswer, type SignedQuestion } from '../question';
import { canonicalAnswer } from '../answers';
import { between, figureProblems, labelSpots, type AngleFigure } from '../angles/angleModel';
import { SUM_FAMILIES, sumUnit } from '../units/angleSumQuestions';
import { BISECTOR_FAMILIES, bisectorUnit } from '../units/angleBisectorQuestions';
import { LINEAR_FAMILIES, linearUnit } from '../units/angleLinearQuestions';
import { VERTICAL_FAMILIES, verticalUnit } from '../units/angleVerticalQuestions';
import { REVIEW_FAMILIES, reviewUnit } from '../units/angleReviewQuestions';
import { lookupCopy, missingCopy, signedFoundationCopy } from './copy';

vi.setConfig({ testTimeout: 180_000 });

type Level = 'basic' | 'intermediate' | 'advanced';
const LEVELS: Level[] = ['basic', 'intermediate', 'advanced'];
type Build = (input: { family: string; difficulty: Level; random: () => number; id: string }) => SignedQuestion;
type Generate = (input: { difficulty: Level; count: number; seed?: number }) => { payload?: SignedQuestion }[];

interface Unit {
  name: string;
  families: Record<Level, string[]>;
  build: Build;
  generate: Generate;
}

const UNITS: Unit[] = [
  { name: 'sum', families: SUM_FAMILIES, build: sumUnit.build as Build, generate: sumUnit.generate as unknown as Generate },
  { name: 'bisector', families: BISECTOR_FAMILIES, build: bisectorUnit.build as Build, generate: bisectorUnit.generate as unknown as Generate },
  { name: 'linear', families: LINEAR_FAMILIES, build: linearUnit.build as Build, generate: linearUnit.generate as unknown as Generate },
  { name: 'vertical', families: VERTICAL_FAMILIES, build: verticalUnit.build as Build, generate: verticalUnit.generate as unknown as Generate },
  { name: 'review', families: REVIEW_FAMILIES, build: reviewUnit.build as Build, generate: reviewUnit.generate as unknown as Generate },
];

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

const rayDeg = (figure: AngleFigure, id: string) => figure.rays.find((ray) => ray.id === id)!.deg;

describe.each(UNITS)('$name angle unit', (unit) => {
  it('every {{placeholder}} in a prompt or explanation has a value, in both languages', () => {
    const seen = new Set<string>();
    for (const { family, q } of everyQuestion(unit, 25)) {
      for (const [key, values] of [[q.promptKey, q.promptValues], [q.explanationKey, q.explanationValues]] as const) {
        for (const language of ['en', 'he'] as const) {
          const text = lookupCopy(language, key) ?? '';
          for (const [, name] of text.matchAll(/\{\{(\w+)\}\}/g)) {
            const refs = q.promptRefs ?? {};
            if (!(name in (values ?? {})) && !(name in refs)) seen.add(`${family} ${language} ${key}: ${name}`);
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

  it('every diagram is a faithful, readable drawing: arcs re-measure to their stated value', () => {
    for (const { q } of everyQuestion(unit)) {
      expect(q.angle, `${q.family} has a figure`).toBeDefined();
      const figure = q.angle!;
      expect(figureProblems(figure), q.id).toEqual([]);
      if (!figure.notToScale) {
        for (const arc of [...figure.arcs, ...(figure.reveal ?? [])]) {
          const a = rayDeg(figure, arc.from);
          const b = rayDeg(figure, arc.to);
          expect(Math.abs(between(a, b) - arc.value), `${q.family}: ${arc.from}${arc.to}`).toBeLessThan(1e-9);
        }
      }
      for (const spot of labelSpots(figure)) {
        expect(Math.hypot(spot.x, spot.y)).toBeLessThan(110);
      }
    }
  });

  it('a numeric answer equals the drawn angle that was asked for (re-measured from the rays)', () => {
    let checked = 0;
    for (const { q } of everyQuestion(unit)) {
      const figure = q.angle!;
      if (q.response.type !== 'numeric' || !figure.ask || figure.notToScale || /\.(eqX|exprX)$/.test(q.promptKey)) continue;
      const measuredAsk = between(rayDeg(figure, figure.ask.from), rayDeg(figure, figure.ask.to));
      expect(Math.abs(measuredAsk - Number(q.response.example.n) / Number(q.response.example.d)), q.id).toBeLessThan(1e-9);
      checked += 1;
    }
    expect(checked).toBeGreaterThan(50);
  });

  it('is varied: many different questions per family and tier, and every tier shows several families', () => {
    for (const level of LEVELS) {
      const families = new Set(unit.families[level]);
      expect(families.size).toBeGreaterThanOrEqual(4);
      for (const family of families) {
        const seen = new Set<string>();
        for (let seed = 0; seed < 60; seed += 1) {
          const q = make(unit, family, level, seed);
          seen.add(`${JSON.stringify(q.promptValues ?? {})}|${q.answerText}|${q.angle?.rays.map((r) => r.deg).join(',')}`);
        }
        expect(seen.size, `${family} (${level})`).toBeGreaterThan(8);
      }
    }
  });

  it('sessions of 5, 10 and 20 contain the requested number of questions and start with different families', () => {
    for (const level of LEVELS) {
      for (const count of [5, 10, 20]) {
        const session = unit.generate({ difficulty: level, count, seed: 99 });
        expect(session).toHaveLength(count);
        const first = new Set(session.slice(0, Math.min(count, unit.families[level].length)).map((entry) => entry.payload!.family));
        expect(first.size).toBeGreaterThanOrEqual(Math.min(count, new Set(unit.families[level]).size) - 1);
      }
    }
  });
});

// --- every piece of question copy is reachable (no dead or unreachable variants) -------------------------------------

type Json = string | { [key: string]: Json };
const leaves = (node: Json, prefix: string): string[] =>
  typeof node === 'string' ? [prefix] : Object.entries(node).flatMap(([key, value]) => leaves(value, `${prefix}.${key}`));

describe('copy coverage', () => {
  it('every prompt, explanation and option key written for a unit is used by some generated question', () => {
    const copy = signedFoundationCopy.en as unknown as { angleUnit: Record<string, Json> };
    const seenByUnit = new Map<string, Set<string>>();
    for (const unit of UNITS) {
      const seen = new Set<string>();
      for (const { q } of everyQuestion(unit, 400)) for (const key of copyKeys(q)) seen.add(key);
      seenByUnit.set(unit.name, seen);
    }
    const all = new Set([...seenByUnit.values()].flatMap((set) => [...set]));
    const unreached: string[] = [];
    for (const prefix of ['sum', 'bis', 'lin', 'vert', 'review']) {
      for (const part of ['q', 'x']) {
        const node = (copy.angleUnit[prefix] as Record<string, Json> | undefined)?.[part];
        if (!node) continue;
        for (const key of leaves(node, `angleUnit.${prefix}.${part}`)) if (!all.has(key)) unreached.push(key);
      }
    }
    expect(unreached).toEqual([]);
  });
});
