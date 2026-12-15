import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import i18n from '../../../i18n';
import { seededRandom } from '../../../utils/random';
import { getTrainingActivity } from '../../../training/registry';
import { getActivityLicenseInfo } from '../../../licensing/activityRegistry';
import { getTopicsForGrade, TOPIC_GAMES, topics } from '../../../data/topics';
import { TOPIC_MOTIF } from '../../../pages/topicMotifs';
import { resolveParams } from '../../../grade2/b/params';
import { GRADE3B_TOPICS, grade3bActivities, grade3bTopicGames } from '../registry';
import { DIVIS_BUILDERS } from '../divis';
import { ORDER_BUILDERS } from '../order';
import { REMAINDER_BUILDERS, STORY_ITEMS } from '../remainder';
import { TABLES_BUILDERS } from '../tables';
import { G3_LESSONS } from '../lessons';
import { parseExpr, evaluate } from '../../../signedNumbers/exprTree';
import { toNumber } from '../../../signedNumbers/rational';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function leaves(value: Json, prefix = ''): string[] {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([key, child]) => leaves(child, prefix ? `${prefix}.${key}` : key));
  }
  return [prefix];
}

const FRAGMENT_NAMES = ['common', 'tables', 'divis', 'order', 'rem'];
const ROOT = path.resolve(__dirname, '../../..');
const readFragment = (language: 'he' | 'en', name: string): Json => JSON.parse(readFileSync(path.join(ROOT, `i18n/locales/${language}/fragments/grade3b.${name}.json`), 'utf8')) as Json;

describe('Grade 3 multiplication, division and rules topics are registered', () => {
  it('lists four topics under /grade/3/, each with playable activities and a motif', () => {
    expect(getTopicsForGrade(3).map((topic) => topic.id)).toEqual(expect.arrayContaining(['grade3Tables', 'grade3Divisibility', 'grade3OrderOfOperations', 'grade3Remainder']));
    for (const { topic, lessonPath } of GRADE3B_TOPICS) {
      expect(topic.gradeId).toBe(3);
      expect(topic.path!.startsWith('/grade/3/')).toBe(true);
      expect(lessonPath).toBe(`${topic.path}/lesson`);
      expect(TOPIC_GAMES[topic.id]?.length).toBeGreaterThan(0);
      expect(TOPIC_MOTIF[topic.id]).toBeTruthy();
    }
  });

  it('leaves the hidden, empty Grade 4 remainder topic untouched', () => {
    const grade4 = topics.find((topic) => topic.id === 'divisionWithRemainder');
    expect(grade4?.gradeId).toBe(4);
    expect(grade4?.hidden).toBe(true);
    expect(TOPIC_GAMES.divisionWithRemainder ?? []).toHaveLength(0);
  });

  it('has 16 activities with unique ids and unique paths under their topic', () => {
    expect(grade3bActivities).toHaveLength(16);
    expect(new Set(grade3bActivities.map((activity) => activity.id)).size).toBe(16);
    const paths = Object.values(grade3bTopicGames).flatMap((games) => games.map((game) => game.path));
    expect(new Set(paths).size).toBe(16);
    for (const { topic } of GRADE3B_TOPICS) {
      for (const game of grade3bTopicGames[topic.id]) {
        expect(game.path!.startsWith(`${topic.path}/`)).toBe(true);
        expect(game.path).not.toBe(`${topic.path}/lesson`);
        expect(game.icon).toBeTruthy();
      }
    }
    for (const activity of grade3bActivities) expect(activity.id.startsWith('g3')).toBe(true);
  });

  it('registers every activity with the training system and the licensing map', () => {
    for (const activity of grade3bActivities) expect(getTrainingActivity(activity.id)).toBe(activity);
    for (const games of Object.values(grade3bTopicGames)) {
      games.forEach((game, index) => {
        const info = getActivityLicenseInfo(game.path!);
        expect(info?.gradeId).toBe(3);
        expect(info?.index).toBe(index);
      });
    }
  });

  it('is practice only (5, 10, 20 questions, three levels, no timed challenge)', () => {
    for (const activity of grade3bActivities) {
      const caps = activity.capabilities;
      expect(caps.supportsChallenge).toBe(false);
      expect(caps.challengeQuestionCounts).toEqual([]);
      expect(caps.questionCounts).toEqual([5, 10, 20]);
      expect(caps.defaultQuestionCount).toBe(5);
      expect(caps.difficulties.map((level) => level.id)).toEqual(['basic', 'intermediate', 'hard']);
    }
  });

  it('is deterministic for a fixed seed', () => {
    for (const activity of grade3bActivities) {
      const builders = { ...TABLES_BUILDERS, ...DIVIS_BUILDERS, ...ORDER_BUILDERS, ...REMAINDER_BUILDERS } as Record<string, (i: { difficultyId: string; count: number }, r: () => number) => unknown>;
      const a = builders[activity.id]({ difficultyId: 'intermediate', count: 8 }, seededRandom(77));
      const b = builders[activity.id]({ difficultyId: 'intermediate', count: 8 }, seededRandom(77));
      const strip = (list: unknown) => (list as { grade?: unknown }[]).map((question) => ({ ...question, grade: typeof question.grade }));
      expect(strip(a)).toEqual(strip(b));
    }
  });
});

describe('Grade 3 multiplication, division and rules copy', () => {
  it('has identical keys in Hebrew and English in every fragment, with matching placeholders', () => {
    for (const name of FRAGMENT_NAMES) expect(leaves(readFragment('he', name)).sort(), name).toEqual(leaves(readFragment('en', name)).sort());
    const placeholders = (text: string) => [...text.matchAll(/{{\s*(\w+)\s*}}/g)].map((match) => match[1]).sort();
    for (const name of FRAGMENT_NAMES) {
      for (const key of leaves(readFragment('he', name))) {
        const he = i18n.getResource('he', 'translation', key);
        const en = i18n.getResource('en', 'translation', key);
        expect(typeof he, key).toBe('string');
        expect((he as string).trim(), key).not.toBe('');
        expect((en as string).trim(), key).not.toBe('');
        expect(placeholders(he as string), key).toEqual(placeholders(en as string));
      }
    }
  });

  it('translates every key a generated question, activity, topic or lesson refers to, in both languages', () => {
    const needed = new Set<string>();
    const builders = { ...TABLES_BUILDERS, ...DIVIS_BUILDERS, ...ORDER_BUILDERS, ...REMAINDER_BUILDERS };
    const random = seededRandom(2024);
    for (const build of Object.values(builders)) {
      for (const difficultyId of ['basic', 'intermediate', 'hard']) {
        for (const question of build({ difficultyId, count: 60 }, random)) {
          const payload = question.payload!;
          needed.add(payload.promptKey);
          needed.add(payload.explainKey);
          for (const value of Object.values(payload.promptParams ?? {})) if (typeof value === 'string' && value.startsWith('i18n:')) needed.add(value.slice(5));
          if (payload.optionStyle === 'label') for (const option of question.options) needed.add(`${payload.labelPrefix}.${option}`);
        }
      }
    }
    for (const item of STORY_ITEMS) needed.add(`grade2b.items.${item}`);
    for (const activity of grade3bActivities) {
      for (const suffix of ['gameName', 'gameDescription', 'intro', 'prompt']) needed.add(`${activity.i18nPrefix}.${suffix}`);
      for (const level of ['basic', 'intermediate', 'hard']) needed.add(`${activity.i18nPrefix}.difficulty.${level}`);
    }
    for (const { topic, titleKey, introKey, lesson } of GRADE3B_TOPICS) {
      needed.add(`topics.${topic.id}.name`);
      needed.add(`topics.${topic.id}.description`);
      needed.add(titleKey);
      needed.add(introKey);
      for (const suffix of ['title', 'intro', 'tileTitle', 'tileDescription']) needed.add(`grade3b.lesson.${lesson}.${suffix}`);
      for (const step of G3_LESSONS[lesson]) {
        needed.add(`grade3b.lesson.${lesson}.steps.${step.key}.title`);
        needed.add(`grade3b.lesson.${lesson}.steps.${step.key}.body`);
      }
    }
    expect(needed.size).toBeGreaterThan(120);
    for (const language of ['he', 'en'] as const) {
      const t = i18n.getFixedT(language);
      for (const key of needed) expect(t(key), `${language}:${key}`).not.toBe(key);
    }
  });

  it('resolves "i18n:" params and keeps hints from stating answers', () => {
    const t = i18n.getFixedT('en');
    expect(resolveParams(t, { item: 'i18n:grade2b.items.apple', n: 5 })).toEqual({ item: 'apples', n: 5 });
    const he = i18n.getFixedT('he');
    expect(he('grade3b.tables.multiply.explain.zero')).not.toMatch(/\d/);
  });

  it('lesson equations are true arithmetic (those without a remainder letter)', () => {
    for (const steps of Object.values(G3_LESSONS)) {
      for (const step of steps) {
        if (/[R,]/.test(step.equation) || !step.equation.includes('=')) continue;
        const sides = step.equation.split('=').map((side) => parseExpr(side));
        const values = sides.map((side) => (side.ok ? toNumber(evaluate(side.node) as { n: number; d: number }) : NaN));
        expect(new Set(values).size, step.equation).toBe(1);
        expect(Number.isNaN(values[0]), step.equation).toBe(false);
      }
    }
  });

  it('has no hard-coded Hebrew in the feature code', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name !== '__tests__') walk(full);
        } else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full);
      }
    };
    walk(path.join(ROOT, 'grade3'));
    expect(files.length).toBeGreaterThan(10);
    for (const file of files) expect(/[֐-׿]/.test(readFileSync(file, 'utf8')), file).toBe(false);
  });
});
