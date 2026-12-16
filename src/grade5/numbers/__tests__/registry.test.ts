import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import i18n from '../../../i18n';
import { getTrainingActivity } from '../../../training/registry';
import { getActivityLicenseInfo } from '../../../licensing/activityRegistry';
import { getTopicsForGrade, gradeHasContent, TOPIC_GAMES } from '../../../data/topics';
import { getPickerTopics } from '../../../topicsPicker/catalog';
import { GRADE5_NUMBERS_TOPICS, grade5NumbersActivities, grade5NumbersTopicGames } from '../registry';
import { resolveParams } from '../../../grade1Late/params';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function leaves(value: Json, prefix = ''): string[] {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([key, child]) => leaves(child, prefix ? `${prefix}.${key}` : key));
  }
  return [prefix];
}

const ROOT = path.resolve(__dirname, '../../..');
const read = (language: 'he' | 'en'): Json => JSON.parse(readFileSync(path.join(ROOT, `i18n/locales/${language}/fragments/grade5Numbers.json`), 'utf8')) as Json;

const TOPIC_IDS = ['grade5DecimalStructure', 'grade5ColAddSub', 'grade5ColMultiply', 'grade5CompareProblems', 'grade5LongDivision', 'grade5Times10', 'grade5OrderOps', 'grade5Primes', 'grade5Average', 'grade5BigNumbers', 'grade5Roman', 'grade5TimeCalc', 'grade5WordProblems'];

describe('Grade 5 numbers is registered', () => {
  it('adds nine grade-5 topics, each with playable activities and its own route under /grade/5/', () => {
    expect(gradeHasContent(5)).toBe(true);
    const ids = GRADE5_NUMBERS_TOPICS.map((entry) => entry.topic.id);
    expect(ids).toEqual(TOPIC_IDS);
    expect(getTopicsForGrade(5).map((topic) => topic.id)).toEqual(expect.arrayContaining(ids));
    for (const { topic, activities } of GRADE5_NUMBERS_TOPICS) {
      expect(topic.gradeId).toBe(5);
      expect(topic.path!.startsWith('/grade/5/')).toBe(true);
      expect(TOPIC_GAMES[topic.id]).toHaveLength(activities.length);
    }
    expect(new Set(GRADE5_NUMBERS_TOPICS.map((entry) => entry.topic.path)).size).toBe(13);
  });

  it('has 31 activities with unique g5 ids and paths, registered with training, licensing and the topic picker', () => {
    expect(grade5NumbersActivities).toHaveLength(44);
    const ids = grade5NumbersActivities.map((activity) => activity.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id.startsWith('g5')).toBe(true);
    expect(new Set(Object.values(grade5NumbersTopicGames).flatMap((games) => games.map((game) => game.path))).size).toBe(ids.length);
    for (const activity of grade5NumbersActivities) expect(getTrainingActivity(activity.id)).toBe(activity);
    for (const games of Object.values(grade5NumbersTopicGames)) {
      games.forEach((game, index) => {
        const info = getActivityLicenseInfo(game.path!);
        expect(info?.gradeId).toBe(5);
        expect(info?.index).toBe(index);
      });
    }
    const picker = getPickerTopics(5);
    for (const { topic, activities } of GRADE5_NUMBERS_TOPICS) {
      expect(picker.find((entry) => entry.id === topic.id)?.activities.map((activity) => activity.id)).toEqual(activities.map((activity) => activity.id));
    }
  });

  it('practice only: no timed challenge, 5/10/20 questions and three levels', () => {
    for (const activity of grade5NumbersActivities) {
      expect(activity.capabilities.supportsChallenge).toBe(false);
      expect(activity.capabilities.challengeQuestionCounts).toEqual([]);
      expect(activity.capabilities.questionCounts).toEqual([5, 10, 20]);
      expect(activity.capabilities.difficulties.map((level) => level.id)).toEqual(['basic', 'intermediate', 'hard']);
    }
  });

  it('every topic has an icon per activity and a source note', () => {
    for (const entry of GRADE5_NUMBERS_TOPICS) {
      expect(entry.icons).toHaveLength(entry.activities.length);
      expect(entry.source.length).toBeGreaterThan(5);
    }
  });
});

describe('Grade 5 numbers copy', () => {
  it('has identical keys in Hebrew and English, with matching placeholders', () => {
    expect(leaves(read('he')).sort()).toEqual(leaves(read('en')).sort());
    const placeholders = (text: string) => [...text.matchAll(/{{\s*(\w+)\s*}}/g)].map((match) => match[1]).sort();
    for (const key of leaves(read('he'))) {
      const he = i18n.getResource('he', 'translation', key);
      const en = i18n.getResource('en', 'translation', key);
      expect(typeof he, key).toBe('string');
      expect((he as string).trim(), key).not.toBe('');
      expect((en as string).trim(), key).not.toBe('');
      expect(placeholders(he as string), key).toEqual(placeholders(en as string));
    }
  });

  it('translates every key a generated question refers to, fills every placeholder, and shows no ASCII fraction', () => {
    const needed = new Set<string>();
    const rendered: { key: string; params: Record<string, string | number> }[] = [];
    const addParams = (params: Record<string, string | number> | undefined) => {
      for (const value of Object.values(params ?? {})) if (typeof value === 'string' && value.startsWith('i18n:')) needed.add(value.slice(5));
    };
    for (const entry of GRADE5_NUMBERS_TOPICS) {
      for (const activity of entry.activities) {
        for (const difficultyId of ['basic', 'intermediate', 'hard']) {
          for (const question of activity.generateQuestions({ difficultyId, count: 60 } as Parameters<typeof activity.generateQuestions>[0])) {
            const payload = question.payload!;
            needed.add(payload.promptKey);
            needed.add(payload.explainKey);
            addParams(payload.promptParams);
            addParams(payload.explainParams);
            rendered.push({ key: payload.promptKey, params: payload.promptParams ?? {} }, { key: payload.explainKey, params: payload.explainParams ?? {} });
            expect(/\d\/\d/.test(question.prompt) || /\d\/\d/.test(payload.math ?? ''), question.prompt).toBe(false);
          }
        }
      }
      needed.add(`topics.${entry.topic.id}.name`);
      needed.add(`topics.${entry.topic.id}.description`);
      needed.add(entry.titleKey);
      needed.add(entry.introKey);
      for (const activity of entry.activities) {
        for (const suffix of ['gameName', 'gameDescription', 'prompt', 'difficulty.basic', 'difficulty.intermediate', 'difficulty.hard']) needed.add(`${activity.i18nPrefix}.${suffix}`);
      }
    }
    for (const key of ['correct', 'wrong', 'tryAgain', 'yes', 'no', 'kind.prime', 'kind.composite', 'kind.neither', 'sign.less', 'sign.equal', 'sign.greater']) needed.add(`grade5N.common.${key}`);
    expect(needed.size).toBeGreaterThan(200);
    for (const language of ['he', 'en'] as const) {
      const t = i18n.getFixedT(language);
      for (const key of needed) expect(t(key), `${language}:${key}`).not.toBe(key);
      for (const { key, params } of rendered) {
        const text = t(key, resolveParams(t, params));
        expect(text, `${language}:${key}`).not.toMatch(/{{|undefined|NaN/);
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
    walk(path.join(ROOT, 'grade5/numbers'));
    expect(files.length).toBeGreaterThan(12);
    for (const file of files) expect(/[֐-׿]/.test(readFileSync(file, 'utf8')), file).toBe(false);
  });
});
