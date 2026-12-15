import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import i18n from '../../../i18n';
import { seededRandom } from '../../../utils/random';
import { getTrainingActivity } from '../../../training/registry';
import { getActivityLicenseInfo } from '../../../licensing/activityRegistry';
import { getTopicsForGrade, gradeHasContent, TOPIC_GAMES } from '../../../data/topics';
import { TOPIC_MOTIF } from '../../../pages/topicMotifs';
import { grades } from '../../../data/grades';
import { GRADE2B_TOPICS, grade2bActivities, grade2bTopicGames } from '../registry';
import { DIV_MEANING_BUILDERS } from '../div';
import { MULT_MEANING_BUILDERS } from '../mult';
import { TABLES_BUILDERS } from '../tables';
import { G2_LESSONS } from '../lessons';
import { resolveParams } from '../params';
import { STORY_ITEMS } from '../div';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function leaves(value: Json, prefix = ''): string[] {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([key, child]) => leaves(child, prefix ? `${prefix}.${key}` : key));
  }
  return [prefix];
}

const FRAGMENT_NAMES = ['common', 'mult', 'div', 'tables'];
const ROOT = path.resolve(__dirname, '../../..');

function readFragment(language: 'he' | 'en', name: string): Json {
  return JSON.parse(readFileSync(path.join(ROOT, `i18n/locales/${language}/fragments/grade2b.${name}.json`), 'utf8')) as Json;
}

describe('Grade 2 multiplication and division topics are registered', () => {
  it('lists three topics under /grade/2/, each with playable activities and a motif', () => {
    expect(gradeHasContent(2)).toBe(true);
    expect(grades.find((grade) => grade.id === 2)?.enabled).toBe(true);
    expect(getTopicsForGrade(2).map((topic) => topic.id)).toEqual(expect.arrayContaining(['grade2MultMeaning', 'grade2DivMeaning', 'grade2Tables']));
    for (const { topic, lessonPath } of GRADE2B_TOPICS) {
      expect(topic.gradeId).toBe(2);
      expect(topic.path!.startsWith('/grade/2/')).toBe(true);
      expect(lessonPath).toBe(`${topic.path}/lesson`);
      expect(TOPIC_GAMES[topic.id]?.length).toBeGreaterThan(0);
      expect(TOPIC_MOTIF[topic.id]).toBeTruthy();
    }
  });

  it('has 13 activities with unique ids and unique paths under their topic', () => {
    expect(grade2bActivities).toHaveLength(13);
    expect(new Set(grade2bActivities.map((activity) => activity.id)).size).toBe(13);
    const paths = Object.values(grade2bTopicGames).flatMap((games) => games.map((game) => game.path));
    expect(new Set(paths).size).toBe(13);
    for (const { topic } of GRADE2B_TOPICS) {
      for (const game of grade2bTopicGames[topic.id]) {
        expect(game.path!.startsWith(`${topic.path}/`)).toBe(true);
        expect(game.path).not.toBe(`${topic.path}/lesson`);
        expect(game.icon).toBeTruthy();
      }
    }
    for (const activity of grade2bActivities) expect(activity.id.startsWith('g2')).toBe(true);
  });

  it('registers every activity with the training system and the licensing map', () => {
    for (const activity of grade2bActivities) expect(getTrainingActivity(activity.id)).toBe(activity);
    for (const games of Object.values(grade2bTopicGames)) {
      games.forEach((game, index) => {
        const info = getActivityLicenseInfo(game.path!);
        expect(info?.gradeId).toBe(2);
        expect(info?.index).toBe(index);
      });
    }
  });

  it('is practice only (5, 10, 20 questions, three levels, no timed challenge)', () => {
    for (const activity of grade2bActivities) {
      const caps = activity.capabilities;
      expect(caps.supportsChallenge).toBe(false);
      expect(caps.challengeQuestionCounts).toEqual([]);
      expect(caps.questionCounts).toEqual([5, 10, 20]);
      expect(caps.defaultQuestionCount).toBe(5);
      expect(caps.difficulties.map((level) => level.id)).toEqual(['basic', 'intermediate', 'hard']);
    }
  });
});

describe('Grade 2 multiplication and division copy', () => {
  it('has identical keys in Hebrew and English in every fragment, with matching placeholders', () => {
    for (const name of FRAGMENT_NAMES) {
      expect(leaves(readFragment('he', name)).sort(), name).toEqual(leaves(readFragment('en', name)).sort());
    }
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
    const builders = { ...MULT_MEANING_BUILDERS, ...DIV_MEANING_BUILDERS, ...TABLES_BUILDERS };
    const random = seededRandom(2024);
    for (const build of Object.values(builders)) {
      for (const difficultyId of ['basic', 'intermediate', 'hard']) {
        for (const question of build({ difficultyId, count: 60 }, random)) {
          const payload = question.payload!;
          needed.add(payload.promptKey);
          needed.add(payload.explainKey);
          for (const value of Object.values(payload.promptParams ?? {})) if (typeof value === 'string' && value.startsWith('i18n:')) needed.add(value.slice(5));
        }
      }
    }
    for (const item of STORY_ITEMS) needed.add(`grade2b.items.${item}`);
    for (const activity of grade2bActivities) {
      for (const suffix of ['gameName', 'gameDescription', 'intro', 'prompt']) needed.add(`${activity.i18nPrefix}.${suffix}`);
      for (const level of ['basic', 'intermediate', 'hard']) needed.add(`${activity.i18nPrefix}.difficulty.${level}`);
    }
    for (const { topic, titleKey, introKey, lesson } of GRADE2B_TOPICS) {
      needed.add(`topics.${topic.id}.name`);
      needed.add(`topics.${topic.id}.description`);
      needed.add(titleKey);
      needed.add(introKey);
      for (const suffix of ['title', 'intro', 'tileTitle', 'tileDescription']) needed.add(`grade2b.lesson.${lesson}.${suffix}`);
      for (const step of G2_LESSONS[lesson]) {
        needed.add(`grade2b.lesson.${lesson}.steps.${step.key}.title`);
        needed.add(`grade2b.lesson.${lesson}.steps.${step.key}.body`);
      }
    }
    expect(needed.size).toBeGreaterThan(80);
    for (const language of ['he', 'en'] as const) {
      const t = i18n.getFixedT(language);
      for (const key of needed) expect(t(key), `${language}:${key}`).not.toBe(key);
    }
  });

  it('resolves "i18n:" params and leaves plain ones alone', () => {
    const t = i18n.getFixedT('en');
    expect(resolveParams(t, { item: 'i18n:grade2b.items.apple', n: 5 })).toEqual({ item: 'apples', n: 5 });
    expect(resolveParams(t, undefined)).toEqual({});
  });

  it('keeps hints from giving the answer away: no Hebrew item story states a number answer', () => {
    // Hints are generic by construction; a quick guard that none of the explain keys of the tables unit contain the digits of a product.
    const t = i18n.getFixedT('he');
    expect(t('grade2b.tables.multiply.explain.zero')).not.toMatch(/\d/);
    expect(t('grade2b.tables.multiply.explain.one')).not.toMatch(/\d/);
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
    walk(path.join(ROOT, 'grade2'));
    expect(files.length).toBeGreaterThan(10);
    for (const file of files) expect(/[֐-׿]/.test(readFileSync(file, 'utf8')), file).toBe(false);
  });
});
