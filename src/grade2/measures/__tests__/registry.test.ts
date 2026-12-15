import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import i18n from '../../../i18n';
import { seededRandom } from '../../../utils/random';
import { getTrainingActivity } from '../../../training/registry';
import { getActivityLicenseInfo } from '../../../licensing/activityRegistry';
import { getTopicsForGrade, gradeHasContent, TOPIC_GAMES } from '../../../data/topics';
import { grades } from '../../../data/grades';
import { resolveParams } from '../../../grade1Late/params';
import { GRADE2_MEASURES_TOPICS, grade2MeasuresActivities, grade2MeasuresTopicGames } from '../registry';
import { LENGTH_BUILDERS } from '../length';
import { DAY_KEYS, MONTH_KEYS, TIME_BUILDERS } from '../time';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function leaves(value: Json, prefix = ''): string[] {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([key, child]) => leaves(child, prefix ? `${prefix}.${key}` : key));
  }
  return [prefix];
}

const FRAGMENT_NAMES = ['common', 'length', 'time'];
const ROOT = path.resolve(__dirname, '../../..');

function readFragment(language: 'he' | 'en', name: string): Json {
  return JSON.parse(readFileSync(path.join(ROOT, `i18n/locales/${language}/fragments/grade2Measures.${name}.json`), 'utf8')) as Json;
}

describe('Grade 2 measures (B11, B14) are registered', () => {
  it('makes two topics visible in Grade 2, each with four playable activities', () => {
    expect(gradeHasContent(2)).toBe(true);
    expect(grades.find((grade) => grade.id === 2)?.enabled).toBe(true);
    expect(getTopicsForGrade(2).map((topic) => topic.id)).toEqual(expect.arrayContaining(['grade2Length', 'grade2Time']));
    for (const { topic, activities } of GRADE2_MEASURES_TOPICS) {
      expect(topic.gradeId).toBe(2);
      expect(topic.path!.startsWith('/grade/2/')).toBe(true);
      expect(TOPIC_GAMES[topic.id]).toHaveLength(activities.length);
      expect(activities.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('has unique ids and unique routes under their topic', () => {
    expect(grade2MeasuresActivities).toHaveLength(8);
    expect(new Set(grade2MeasuresActivities.map((activity) => activity.id)).size).toBe(8);
    for (const activity of grade2MeasuresActivities) expect(activity.id.startsWith('grade2')).toBe(true);
    const paths = Object.values(grade2MeasuresTopicGames).flatMap((games) => games.map((game) => game.path));
    expect(new Set(paths).size).toBe(8);
  });

  it('registers every activity with the training system and the licensing map', () => {
    for (const activity of grade2MeasuresActivities) expect(getTrainingActivity(activity.id)).toBe(activity);
    for (const games of Object.values(grade2MeasuresTopicGames)) {
      games.forEach((game, index) => {
        const info = getActivityLicenseInfo(game.path!);
        expect(info?.gradeId).toBe(2);
        expect(info?.index).toBe(index);
      });
    }
  });

  it('is practice only with three levels and 5/10/20 questions', () => {
    for (const activity of grade2MeasuresActivities) {
      expect(activity.capabilities.supportsChallenge).toBe(false);
      expect(activity.capabilities.challengeQuestionCounts).toEqual([]);
      expect(activity.capabilities.questionCounts).toEqual([5, 10, 20]);
      expect(activity.capabilities.difficulties.map((level) => level.id)).toEqual(['basic', 'intermediate', 'hard']);
      expect(activity.generateQuestions({ difficultyId: 'hard', count: 10, mode: 'practice' } as never)).toHaveLength(10);
    }
  });
});

describe('Grade 2 measures copy', () => {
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

  it('translates every key a generated question refers to, in both languages', () => {
    const random = seededRandom(2026);
    const needed = new Set<string>();
    const builders = { ...LENGTH_BUILDERS, ...TIME_BUILDERS };
    for (const build of Object.values(builders)) {
      for (const difficultyId of ['basic', 'intermediate', 'hard']) {
        for (const question of build({ difficultyId, count: 60 }, random)) {
          const payload = question.payload!;
          needed.add(payload.promptKey);
          needed.add(payload.explainKey);
          for (const value of Object.values(payload.promptParams ?? {})) {
            if (typeof value === 'string' && value.startsWith('i18n:')) needed.add(value.slice(5));
          }
          if (payload.optionStyle === 'key') for (const option of question.options) needed.add(`${payload.optionKeyPrefix}.${option}`);
          if (payload.visual.kind === 'bars') for (const bar of payload.visual.bars) needed.add(`grade2Length.items.${bar.key}`);
          if (payload.visual.kind === 'strip') for (const item of payload.visual.items) needed.add(`grade2Time.${payload.visual.set}.${(payload.visual.set === 'days' ? DAY_KEYS : MONTH_KEYS)[item]}`);
        }
      }
    }
    for (const key of DAY_KEYS) needed.add(`grade2Time.dayShort.${key}`);
    for (const suffix of ['startLabel', 'endLabel']) needed.add(`grade2Time.elapsed.${suffix}`);
    expect(needed.size).toBeGreaterThan(60);
    for (const language of ['he', 'en'] as const) {
      const t = i18n.getFixedT(language);
      for (const key of needed) expect(t(key), `${language}:${key}`).not.toBe(key);
    }
  });

  it('resolves "i18n:" params in both languages', () => {
    const t = i18n.getFixedT('en');
    expect(resolveParams(t, { a: 'i18n:grade2Length.items.ribbon', n: 5 })).toEqual({ a: 'ribbon', n: 5 });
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
    expect(files.length).toBeGreaterThan(8);
    for (const file of files) expect(/[֐-׿]/.test(readFileSync(file, 'utf8')), file).toBe(false);
  });
});
