import { describe, expect, it, vi } from 'vitest';
import { assertQuestionIsSound, createSeededRandom } from '../generatorKit';
import { gradeAnswer, type SignedQuestion } from '../question';
import { canonicalAnswer } from '../answers';
import { solidUnit, SOLID_FAMILIES } from '../units/solidFeatureQuestions';
import { netUnit, NET_FAMILIES } from '../units/solidNetQuestions';
import { surfaceUnit, SURFACE_FAMILIES } from '../units/solidSurfaceQuestions';
import { volumeUnit, VOLUME_FAMILIES } from '../units/solidVolumeQuestions';
import { cbReviewUnit, REVIEW_FAMILIES } from '../units/solidReviewQuestions';
import { CUBE_NETS, checkBoxNet, foldNet3D, rectsOfCells, solidFigureProblems, type Vec } from '../solids/solidModel';
import { LESSON_BOX_FIGURES, LESSON_PATTERNS } from '../units/solidLessonFigures';
import { lookupCopy, missingCopy } from './copy';

vi.setConfig({ testTimeout: 900_000 });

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
  { name: 'cuboid and cube', families: SOLID_FAMILIES, build: solidUnit.build as Build, generate: solidUnit.generate as unknown as Generate },
  { name: 'nets', families: NET_FAMILIES, build: netUnit.build as Build, generate: netUnit.generate as unknown as Generate },
  { name: 'surface area', families: SURFACE_FAMILIES, build: surfaceUnit.build as Build, generate: surfaceUnit.generate as unknown as Generate },
  { name: 'volume', families: VOLUME_FAMILIES, build: volumeUnit.build as Build, generate: volumeUnit.generate as unknown as Generate },
  { name: 'review', families: REVIEW_FAMILIES, build: cbReviewUnit.build as Build, generate: cbReviewUnit.generate as unknown as Generate },
];

const SEEDS = 100;
const make = (unit: Unit, family: string, level: Level, seed: number) =>
  unit.build({ family, difficulty: level, random: createSeededRandom(seed * 7919 + 13), id: `t-${unit.name}-${family}-${seed}` });

function* everyQuestion(unit: Unit, seeds = SEEDS, from = 0) {
  for (const level of LEVELS) {
    for (const family of new Set(unit.families[level])) {
      for (let seed = from; seed < from + seeds; seed += 1) yield { level, family, seed, q: make(unit, family, level, seed) };
    }
  }
}

const copyKeys = (q: SignedQuestion): string[] => {
  const keys = [q.promptKey, q.explanationKey];
  for (const ref of Object.values(q.promptRefs ?? {})) keys.push(ref.key);
  for (const trap of q.traps ?? []) keys.push(trap.messageKey);
  if (q.response.type === 'choice' || q.response.type === 'multi') for (const option of q.response.options) if (option.labelKey) keys.push(option.labelKey);
  if (q.solid?.summary?.includes('.')) keys.push(q.solid.summary);
  return keys;
};

const placeholders = (text: string): string[] => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]);

describe.each(UNITS)('$name unit', (unit) => {
  it('every tier has at least three families', () => {
    for (const level of LEVELS) expect(new Set(unit.families[level]).size).toBeGreaterThanOrEqual(3);
  });

  it('every family and tier builds sound, graded questions with a sound figure', () => {
    let count = 0;
    for (const { q } of everyQuestion(unit)) {
      assertQuestionIsSound(q);
      if (q.solid) expect(solidFigureProblems(q.solid), q.id).toEqual([]);
      expect(gradeAnswer(q, canonicalAnswer(q)), q.id).toBe(true);
      count += 1;
    }
    expect(count).toBeGreaterThan(0);
  });

  it('no wrong-answer trap is accepted as correct', () => {
    let traps = 0;
    for (const { q } of everyQuestion(unit, 60)) {
      for (const trap of q.traps ?? []) {
        expect(gradeAnswer(q, trap.answer), `${q.id} trap ${trap.messageKey}`).toBe(false);
        traps += 1;
      }
    }
    expect(traps).toBeGreaterThan(20);
  });

  it('a choice answer is accepted only for its right options', () => {
    for (const { q } of everyQuestion(unit, 40)) {
      if (q.response.type === 'choice') {
        const rights = q.response.correctIds;
        expect(rights.length, q.id).toBeGreaterThan(0);
        for (const option of q.response.options) expect(gradeAnswer(q, option.id), `${q.id} ${option.id}`).toBe(rights.includes(option.id));
      }
    }
  });

  it('every {{placeholder}} has a value, in both languages', () => {
    const seen = new Set<string>();
    for (const { family, q } of everyQuestion(unit, 40)) {
      for (const language of ['en', 'he'] as const) {
        for (const [key, values] of [[q.promptKey, q.promptValues], [q.explanationKey, q.explanationValues]] as const) {
          for (const name of placeholders(lookupCopy(language, key) ?? '')) if (!(name in (values ?? {})) && !(name in (q.promptRefs ?? {}))) seen.add(`${family} ${language} ${key}: ${name}`);
        }
        for (const ref of Object.values(q.promptRefs ?? {})) for (const name of placeholders(lookupCopy(language, ref.key) ?? '')) if (!(name in (ref.values ?? {}))) seen.add(`${family} ${language} ref ${ref.key}: ${name}`);
        for (const trap of q.traps ?? []) for (const name of placeholders(lookupCopy(language, trap.messageKey) ?? '')) if (!(name in (trap.values ?? {}))) seen.add(`${family} ${language} trap ${trap.messageKey}: ${name}`);
        if (q.response.type === 'choice' || q.response.type === 'multi') {
          for (const option of q.response.options) {
            if (!option.labelKey) continue;
            for (const name of placeholders(lookupCopy(language, option.labelKey) ?? '')) if (!(name in (option.labelValues ?? {}))) seen.add(`${family} ${language} ${option.labelKey}: ${name}`);
          }
        }
      }
    }
    expect([...seen]).toEqual([]);
  });

  it('every translation key a question uses exists in Hebrew and English', () => {
    const missing = new Set<string>();
    for (const { q } of everyQuestion(unit, 60)) for (const key of missingCopy(copyKeys(q))) missing.add(key);
    expect([...missing]).toEqual([]);
  });

  it('is varied: many different questions per family and tier', () => {
    for (const level of LEVELS) {
      for (const family of new Set(unit.families[level])) {
        const seen = new Set<string>();
        for (let seed = 0; seed < 60; seed += 1) {
          const q = make(unit, family, level, seed);
          const options = q.response.type === 'choice' || q.response.type === 'multi' ? JSON.stringify(q.response.options.map((o) => [o.id, o.labelKey, o.labelValues, o.label])) : '';
          seen.add(`${JSON.stringify(q.promptValues ?? {})}|${q.answerText}|${options}|${JSON.stringify(q.solid)}`);
        }
        expect(seen.size, `${family} (${level})`).toBeGreaterThan(3);
      }
    }
  });

  it('sessions of 5, 10 and 20 contain the requested number of questions', () => {
    for (const level of LEVELS) {
      for (const count of [5, 10, 20]) {
        const session = unit.generate({ difficulty: level, count, seed: 99 });
        expect(session).toHaveLength(count);
      }
    }
  });

  it('stress: thousands of seeds across the tiers stay sound and graded', () => {
    for (const level of LEVELS) {
      const families = [...new Set(unit.families[level])];
      for (let seed = 1000; seed < 1000 + 4000 / families.length; seed += 1) {
        for (const family of families) {
          const q = make(unit, family, level, seed);
          assertQuestionIsSound(q);
          expect(gradeAnswer(q, canonicalAnswer(q)), q.id).toBe(true);
        }
      }
    }
  });
});

describe('independent checks', () => {
  const [SOLID, NET, SURFACE, VOLUME] = UNITS;
  const boxOf = (q: SignedQuestion): Vec => {
    expect(q.solid?.kind, q.id).toBe('box');
    return (q.solid as { dims: Vec }).dims;
  };

  it('volumeBasic answers a*b*c of the drawn box', () => {
    for (let seed = 0; seed < 300; seed += 1) {
      const q = make(VOLUME, 'volumeBasic', 'basic', seed);
      const [a, b, c] = boxOf(q);
      expect(Number(canonicalAnswer(q)), q.id).toBe(a * b * c);
    }
  });

  it('surfaceBasic answers the sum of the six drawn faces', () => {
    for (let seed = 0; seed < 300; seed += 1) {
      const q = make(SURFACE, 'surfaceBasic', 'basic', seed);
      const [a, b, c] = boxOf(q);
      expect(Number(canonicalAnswer(q)), q.id).toBe(2 * (a * b + a * c + b * c));
    }
  });

  it('edgeTotal answers 4(a+b+c) of the drawn box', () => {
    for (let seed = 0; seed < 300; seed += 1) {
      const q = make(SOLID, 'edgeTotal', 'intermediate', seed);
      const [a, b, c] = boxOf(q);
      expect(Number(canonicalAnswer(q)), q.id).toBe(4 * (a + b + c));
    }
  });

  it('the net verdict of every cube-net question agrees with a real 3D fold', () => {
    let yes = 0;
    let no = 0;
    for (let seed = 0; seed < 400; seed += 1) {
      const q = make(NET, 'cubeNetYesNo', 'basic', seed);
      if (q.solid?.kind !== 'nets') throw new Error('expected a net figure');
      const folds = foldNet3D(q.solid.nets[0].rects);
      expect(gradeAnswer(q, 'yes'), q.id).toBe(folds.ok);
      expect(gradeAnswer(q, 'no'), q.id).toBe(!folds.ok);
      if (folds.ok) yes += 1;
      else no += 1;
    }
    expect(yes).toBeGreaterThan(50);
    expect(no).toBeGreaterThan(50);
  });

  it('every one of the 11 cube nets folds in 3D and rolls as a cube', () => {
    expect(CUBE_NETS).toHaveLength(11);
    for (const cells of CUBE_NETS) {
      const rects = rectsOfCells(cells);
      expect(checkBoxNet(rects, [1, 1, 1]).ok).toBe(true);
      expect(foldNet3D(rects).ok).toBe(true);
    }
  });

  it('lesson figures are sound and the lesson patterns fold as the lesson says', () => {
    for (const figure of LESSON_BOX_FIGURES) expect(solidFigureProblems(figure)).toEqual([]);
    for (const [id, cells] of Object.entries(LESSON_PATTERNS)) {
      const rects = rectsOfCells(cells);
      expect(checkBoxNet(rects, [1, 1, 1]).ok, id).toBe(id !== 'block');
      expect(foldNet3D(rects).ok, id).toBe(id !== 'block');
    }
  });
});
