import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import i18n from '../../i18n';
import { seededRandom } from '../../utils/random';
import { getTrainingActivity } from '../../training/registry';
import { getActivityLicenseInfo } from '../../licensing/activityRegistry';
import { getTopicsForGrade, gradeHasContent, TOPIC_GAMES } from '../../data/topics';
import { grades } from '../../data/grades';
import { GRADE1_LATE_TOPICS, grade1LateActivities, grade1LateTopicGames } from '../registry';
import { NUMBERS_TO_100_BUILDERS } from '../numbersTo100';
import { WHOLE_TENS_BUILDERS } from '../wholeTens';
import { DATA_TIME_BUILDERS } from '../dataTime';
import { resolveParams } from '../params';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function leaves(value: Json, prefix = ''): string[] {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([key, child]) => leaves(child, prefix ? `${prefix}.${key}` : key));
  }
  return [prefix];
}

const FRAGMENT_NAMES = ['common', 'numbersTo100', 'wholeTens', 'dataTime'];
const ROOT = path.resolve(__dirname, '../..');

function readFragment(language: 'he' | 'en', name: string): Json {
  return JSON.parse(readFileSync(path.join(ROOT, `i18n/locales/${language}/fragments/grade1Late.${name}.json`), 'utf8')) as Json;
}

describe('Grade 1 late topics (A08-A10) are registered', () => {
  it('makes Grade 1 visible with three topics, each with playable activities', () => {
    expect(gradeHasContent(1)).toBe(true);
    expect(grades.find((grade) => grade.id === 1)?.enabled).toBe(true);
    expect(getTopicsForGrade(1).map((topic) => topic.id)).toEqual(expect.arrayContaining(['grade1NumbersTo100', 'grade1WholeTens', 'grade1DataTime']));
    for (const { topic } of GRADE1_LATE_TOPICS) {
      expect(topic.gradeId).toBe(1);
      expect(TOPIC_GAMES[topic.id]?.length).toBeGreaterThan(0);
    }
  });

  it('lists 9 activities with unique ids and unique paths under their topic', () => {
    expect(grade1LateActivities).toHaveLength(9);
    expect(new Set(grade1LateActivities.map((activity) => activity.id)).size).toBe(9);
    const paths = Object.values(grade1LateTopicGames).flatMap((games) => games.map((game) => game.path));
    expect(new Set(paths).size).toBe(9);
    for (const { topic } of GRADE1_LATE_TOPICS) {
      for (const game of grade1LateTopicGames[topic.id]) expect(game.path!.startsWith(`${topic.path}/`)).toBe(true);
    }
  });

  it('registers every activity with the training system and the licensing map', () => {
    for (const activity of grade1LateActivities) {
      expect(getTrainingActivity(activity.id)).toBe(activity);
    }
    for (const games of Object.values(grade1LateTopicGames)) {
      games.forEach((game, index) => {
        const info = getActivityLicenseInfo(game.path!);
        expect(info?.gradeId).toBe(1);
        expect(info?.index).toBe(index);
      });
    }
  });

  it('does not offer a timed challenge to six-year-olds', () => {
    for (const activity of grade1LateActivities) {
      expect(activity.capabilities.supportsChallenge).toBe(false);
      expect(activity.capabilities.challengeQuestionCounts).toEqual([]);
      expect(activity.capabilities.questionCounts).toContain(activity.capabilities.defaultQuestionCount);
    }
  });
});

describe('Grade 1 late copy', () => {
  it('has identical keys in Hebrew and English in every fragment, with matching placeholders', () => {
    for (const name of FRAGMENT_NAMES) {
      const he = leaves(readFragment('he', name)).sort();
      const en = leaves(readFragment('en', name)).sort();
      expect(he, name).toEqual(en);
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

  it('translates every key a generated question refers to, in both languages', () => {
    const builders = { ...NUMBERS_TO_100_BUILDERS, ...WHOLE_TENS_BUILDERS, ...DATA_TIME_BUILDERS };
    const random = seededRandom(2024);
    const needed = new Set<string>();
    for (const [id, build] of Object.entries(builders)) {
      for (const difficultyId of ['basic', 'intermediate', 'hard']) {
        for (const question of build({ difficultyId, count: 40 }, random)) {
          const payload = question.payload!;
          needed.add(payload.promptKey);
          needed.add(payload.explainKey);
          for (const value of Object.values(payload.promptParams ?? {})) {
            if (typeof value === 'string' && value.startsWith('i18n:')) needed.add(value.slice(5));
          }
          if (payload.optionStyle === 'item') for (const option of question.options) needed.add(`grade1Late.dataTime.items.${option}`);
        }
      }
      expect(id.startsWith('g1')).toBe(true);
    }
    expect(needed.size).toBeGreaterThan(30);
    for (const language of ['he', 'en'] as const) {
      const t = i18n.getFixedT(language);
      for (const key of needed) expect(t(key), `${language}:${key}`).not.toBe(key);
    }
  });

  it('resolves "i18n:" params and leaves plain ones alone', () => {
    const t = i18n.getFixedT('en');
    expect(resolveParams(t, { a: 'i18n:grade1Late.dataTime.items.apple', n: 5 })).toEqual({ a: 'Apple', n: 5 });
    expect(resolveParams(t, undefined)).toEqual({});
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
    walk(path.join(ROOT, 'grade1Late'));
    expect(files.length).toBeGreaterThan(8);
    for (const file of files) expect(/[֐-׿]/.test(readFileSync(file, 'utf8')), file).toBe(false);
  });
});
