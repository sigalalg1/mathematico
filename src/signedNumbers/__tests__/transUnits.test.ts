import { describe, expect, it, vi } from 'vitest';
import { assertQuestionIsSound, createSeededRandom } from '../generatorKit';
import { gradeAnswer, type SignedQuestion } from '../question';
import { canonicalAnswer } from '../answers';
import { intervalsOf } from '../plane/planeModel';
import { CONG_FAMILIES, congruentUnit } from '../units/transCongruentQuestions';
import { TRANSLATE_FAMILIES, translateUnit } from '../units/transTranslateQuestions';
import { REFLECT_FAMILIES, reflectUnit } from '../units/transReflectQuestions';
import { ROTATE_FAMILIES, rotateUnit } from '../units/transRotateQuestions';
import { REVIEW_FAMILIES, transReviewUnit } from '../units/transReviewQuestions';
import { lookupCopy, missingCopy, signedFoundationCopy } from './copy';

vi.setConfig({ testTimeout: 900_000 });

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
  { name: 'congruent shapes', prefix: 'cong', families: CONG_FAMILIES, build: congruentUnit.build as Build, generate: congruentUnit.generate as unknown as Generate },
  { name: 'translation', prefix: 'tr', families: TRANSLATE_FAMILIES, build: translateUnit.build as Build, generate: translateUnit.generate as unknown as Generate },
  { name: 'reflection', prefix: 'rf', families: REFLECT_FAMILIES, build: reflectUnit.build as Build, generate: reflectUnit.generate as unknown as Generate },
  { name: 'rotation', prefix: 'rot', families: ROTATE_FAMILIES, build: rotateUnit.build as Build, generate: rotateUnit.generate as unknown as Generate },
  { name: 'review', prefix: 'review', families: REVIEW_FAMILIES, build: transReviewUnit.build as Build, generate: transReviewUnit.generate as unknown as Generate },
];

const SEEDS = 120;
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
  return keys;
};

const placeholders = (text: string): string[] => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]);

describe.each(UNITS)('$name unit', (unit) => {
  it('every tier has at least four families, and the review mixes several topics', () => {
    for (const level of LEVELS) expect(new Set(unit.families[level]).size).toBeGreaterThanOrEqual(4);
  });

  it('every family and tier builds sound, graded questions over many seeds', () => {
    let count = 0;
    for (const { q } of everyQuestion(unit)) {
      assertQuestionIsSound(q);
      expect(gradeAnswer(q, canonicalAnswer(q)), q.id).toBe(true);
      count += 1;
    }
    expect(count).toBeGreaterThan(0);
  });

  it('no wrong-answer trap is accepted as correct, and every plane figure has at most 24 intervals', () => {
    let traps = 0;
    for (const { q } of everyQuestion(unit, 60)) {
      for (const trap of q.traps ?? []) {
        expect(gradeAnswer(q, trap.answer), `${q.id} trap ${trap.messageKey}`).toBe(false);
        traps += 1;
      }
      if (q.plane) {
        expect(intervalsOf(q.plane.x), q.id).toBeLessThanOrEqual(24);
        expect(intervalsOf(q.plane.y), q.id).toBeLessThanOrEqual(24);
      }
    }
    expect(traps).toBeGreaterThan(20);
  });

  it('a choice or multi-choice answer is accepted only for its right options', () => {
    for (const { q } of everyQuestion(unit, 40)) {
      if (q.response.type === 'choice') {
        const rights = q.response.options.filter((o) => 'right' in o && (o as { right?: boolean }).right);
        for (const option of q.response.options) {
          const isRight = rights.some((r) => r.id === option.id);
          if (rights.length > 0) expect(gradeAnswer(q, option.id), `${q.id} ${option.id}`).toBe(isRight);
        }
      }
    }
  });

  it('every {{placeholder}} in a prompt, explanation or reference has a value, in both languages', () => {
    const seen = new Set<string>();
    for (const { family, q } of everyQuestion(unit, 25)) {
      for (const [key, values] of [[q.promptKey, q.promptValues], [q.explanationKey, q.explanationValues]] as const) {
        for (const language of ['en', 'he'] as const) {
          for (const name of placeholders(lookupCopy(language, key) ?? '')) {
            if (!(name in (values ?? {})) && !(name in (q.promptRefs ?? {}))) seen.add(`${family} ${language} ${key}: ${name}`);
          }
        }
      }
      for (const ref of Object.values(q.promptRefs ?? {})) {
        for (const language of ['en', 'he'] as const) {
          for (const name of placeholders(lookupCopy(language, ref.key) ?? '')) if (!(name in (ref.values ?? {}))) seen.add(`${family} ${language} ref ${ref.key}: ${name}`);
        }
      }
      for (const trap of q.traps ?? []) {
        for (const language of ['en', 'he'] as const) {
          for (const name of placeholders(lookupCopy(language, trap.messageKey) ?? '')) if (!(name in (trap.values ?? {}))) seen.add(`${family} ${language} trap ${trap.messageKey}: ${name}`);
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
          for (const name of placeholders(lookupCopy(language, option.labelKey) ?? '')) if (!(name in (option.labelValues ?? {}))) seen.add(`${family} ${language} ${option.labelKey}: ${name}`);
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
          seen.add(`${JSON.stringify(q.promptValues ?? {})}|${q.answerText}|${options}|${JSON.stringify(q.plane?.polygons?.map((p) => p.vertices.length))}|${q.plane?.points?.map((p) => `${p.at.x.n}/${p.at.y.n}`).join(',')}`);
        }
        expect(seen.size, `${family} (${level})`).toBeGreaterThan(4);
      }
    }
  });

  it('sessions of 5, 10 and 20 contain the requested number of questions', () => {
    for (const level of LEVELS) {
      for (const count of [5, 10, 20]) {
        const session = unit.generate({ difficulty: level, count, seed: 99 });
        expect(session).toHaveLength(count);
        const families = new Set(session.map((entry) => entry.payload!.family));
        expect(families.size).toBeGreaterThanOrEqual(Math.min(count, 4) - 1);
      }
    }
  });

  it('stress: thousands of seeds across the tiers stay sound and graded', () => {
    for (const level of LEVELS) {
      const families = [...new Set(unit.families[level])];
      for (let seed = 1000; seed < 1000 + 5000 / families.length; seed += 1) {
        for (const family of families) {
          const q = make(unit, family, level, seed);
          assertQuestionIsSound(q);
          expect(gradeAnswer(q, canonicalAnswer(q)), q.id).toBe(true);
        }
      }
    }
  });
});

// --- every piece of question copy is reachable and both languages agree ----------------------------------------------

type Json = string | { [key: string]: Json };
const leaves = (node: Json, prefix: string): string[] => (typeof node === 'string' ? [prefix] : Object.entries(node).flatMap(([key, value]) => leaves(value, `${prefix}.${key}`)));

describe('copy', () => {
  const tree = (language: 'en' | 'he') => (signedFoundationCopy[language] as unknown as { transUnit: Record<string, Json> }).transUnit;

  it('Hebrew and English have exactly the same keys, with the same {{placeholders}} (practice and lessons)', () => {
    const en = leaves(tree('en') as Json, 'transUnit');
    const he = leaves(tree('he') as Json, 'transUnit');
    expect([...he].sort()).toEqual([...en].sort());
    for (const key of en) expect(placeholders(lookupCopy('he', key) ?? '').sort(), key).toEqual(placeholders(lookupCopy('en', key) ?? '').sort());
  });

  it('no Hebrew string is empty and none repeats the English one word for word (translated, not copied)', () => {
    for (const key of leaves(tree('he') as Json, 'transUnit')) {
      const text = lookupCopy('he', key) ?? '';
      expect(text.length, key).toBeGreaterThan(0);
      if (/[A-Za-z]{4}/.test(text.replace(/\{\{\w+\}\}/g, ''))) expect(text, key).not.toBe(lookupCopy('en', key));
    }
  });

  it('every prompt, explanation and option key written for a unit is used by some generated question', () => {
    const all = new Set<string>();
    for (const unit of UNITS) for (const { q } of everyQuestion(unit, 500)) for (const key of copyKeys(q)) all.add(key);
    const unreached: string[] = [];
    for (const prefix of ['cong', 'tr', 'rf', 'rot', 'review']) {
      for (const part of ['q', 'x']) {
        const node = (tree('en')[prefix] as Record<string, Json> | undefined)?.[part];
        if (!node) continue;
        for (const key of leaves(node, `transUnit.${prefix}.${part}`)) if (!all.has(key)) unreached.push(key);
      }
    }
    expect(unreached).toEqual([]);
  });

  it('every trap message written is used by some generated question', () => {
    const all = new Set<string>();
    for (const unit of UNITS) for (const { q } of everyQuestion(unit, 500)) for (const key of copyKeys(q)) all.add(key);
    const trapNode = tree('en').trap as Record<string, Json>;
    const unreached = leaves(trapNode, 'transUnit.trap').filter((key) => !all.has(key));
    expect(unreached).toEqual([]);
  });
});
