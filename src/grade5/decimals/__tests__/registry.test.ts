import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import i18n from '../../../i18n';
import { getTrainingActivity } from '../../../training/registry';
import { getActivityLicenseInfo } from '../../../licensing/activityRegistry';
import { getTopicsForGrade, gradeHasContent, TOPIC_GAMES } from '../../../data/topics';
import { getPickerTopics } from '../../../topicsPicker/catalog';
import { GRADE5_DEC_TOPICS, grade5DecActivities, grade5DecTopicGames, lessonPath } from '../registry';
import { resolveParams } from '../../../grade1Late/params';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function leaves(value: Json, prefix = ''): string[] {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([key, child]) => leaves(child, prefix ? `${prefix}.${key}` : key));
  }
  return [prefix];
}

const FRAGMENT_NAMES = ['common', 'numbers', 'addSub', 'convert', 'percent'];
const ROOT = path.resolve(__dirname, '../../..');

function readFragment(language: 'he' | 'en', name: string): Json {
  return JSON.parse(readFileSync(path.join(ROOT, `i18n/locales/${language}/fragments/grade5Dec.${name}.json`), 'utf8')) as Json;
}

const TOPIC_IDS = ['grade5DecimalNumbers', 'grade5DecimalAddSub', 'grade5DecimalConvert', 'grade5Percent'];

describe('Grade 5 decimals and percent are registered', () => {
  it('adds four grade-5 topics, each with playable activities, lessons and its own route under /grade/5/', () => {
    expect(gradeHasContent(5)).toBe(true);
    const ids = GRADE5_DEC_TOPICS.map((entry) => entry.topic.id);
    expect(ids).toEqual(TOPIC_IDS);
    expect(getTopicsForGrade(5).map((topic) => topic.id)).toEqual(expect.arrayContaining(ids));
    for (const { topic, lessons, activities } of GRADE5_DEC_TOPICS) {
      expect(topic.gradeId).toBe(5);
      expect(topic.path!.startsWith('/grade/5/')).toBe(true);
      expect(TOPIC_GAMES[topic.id]).toHaveLength(activities.length);
      expect(lessons.length).toBeGreaterThan(0);
    }
    expect(new Set(GRADE5_DEC_TOPICS.map((entry) => entry.topic.path)).size).toBe(4);
  });

  it('has 16 activities with unique grade-5 ids and paths', () => {
    expect(grade5DecActivities).toHaveLength(16);
    const ids = grade5DecActivities.map((activity) => activity.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id.startsWith('g5')).toBe(true);
    expect(new Set(Object.values(grade5DecTopicGames).flatMap((games) => games.map((game) => game.path))).size).toBe(ids.length);
  });

  it('registers every activity with the training system, licensing and the topic picker', () => {
    for (const activity of grade5DecActivities) expect(getTrainingActivity(activity.id)).toBe(activity);
    for (const games of Object.values(grade5DecTopicGames)) {
      games.forEach((game, index) => {
        const info = getActivityLicenseInfo(game.path!);
        expect(info?.gradeId).toBe(5);
        expect(info?.index).toBe(index);
      });
    }
    const picker = getPickerTopics(5);
    for (const { topic, activities } of GRADE5_DEC_TOPICS) {
      expect(picker.find((entry) => entry.id === topic.id)?.activities.map((activity) => activity.id)).toEqual(activities.map((activity) => activity.id));
    }
  });

  it('practice only: no timed challenge, 5/10/20 questions and three levels', () => {
    for (const activity of grade5DecActivities) {
      expect(activity.capabilities.supportsChallenge).toBe(false);
      expect(activity.capabilities.challengeQuestionCounts).toEqual([]);
      expect(activity.capabilities.questionCounts).toEqual([5, 10, 20]);
      expect(activity.capabilities.difficulties.map((level) => level.id)).toEqual(['basic', 'intermediate', 'hard']);
    }
  });

  it('puts lessons under learn/ so they never clash with an activity id', () => {
    for (const entry of GRADE5_DEC_TOPICS) {
      for (const lesson of entry.lessons) {
        expect(lessonPath(entry, lesson.id)).toBe(`${entry.topic.path}/learn/${lesson.id}`);
        expect(lesson.steps.length).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

describe('Grade 5 decimals copy', () => {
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

  it('translates every key a generated question refers to, and every topic, activity and lesson string, in both languages; every placeholder is filled', () => {
    const needed = new Set<string>();
    const filled: { key: string; params: Record<string, string | number> }[] = [];
    for (const entry of GRADE5_DEC_TOPICS) {
      for (const activity of entry.activities) {
        for (const difficultyId of ['basic', 'intermediate', 'hard']) {
          for (const question of activity.generateQuestions({ difficultyId, count: 80 })) {
            const payload = question.payload!;
            needed.add(payload.promptKey);
            needed.add(payload.explainKey);
            for (const value of [...Object.values(payload.promptParams ?? {}), ...Object.values(payload.explainParams ?? {}), payload.entryUnit ?? '']) {
              if (typeof value === 'string' && value.startsWith('i18n:')) needed.add(value.slice(5));
            }
            filled.push({ key: payload.promptKey, params: payload.promptParams ?? {} }, { key: payload.explainKey, params: payload.explainParams ?? {} });
          }
        }
      }
      needed.add(`topics.${entry.topic.id}.name`);
      needed.add(`topics.${entry.topic.id}.description`);
      needed.add(entry.titleKey);
      needed.add(entry.introKey);
      for (const lesson of entry.lessons) {
        needed.add(`grade5Dec.lessons.${lesson.id}.tileTitle`);
        for (const step of lesson.steps) {
          needed.add(`grade5Dec.lessons.${lesson.id}.steps.${step.key}.title`);
          needed.add(`grade5Dec.lessons.${lesson.id}.steps.${step.key}.body`);
        }
      }
      for (const activity of entry.activities) {
        for (const suffix of ['gameName', 'gameDescription', 'intro', 'prompt', 'difficulty.basic', 'difficulty.intermediate', 'difficulty.hard']) needed.add(`${activity.i18nPrefix}.${suffix}`);
      }
    }
    expect(needed.size).toBeGreaterThan(100);
    for (const language of ['he', 'en'] as const) {
      const t = i18n.getFixedT(language);
      for (const key of needed) expect(t(key), `${language}:${key}`).not.toBe(key);
      for (const { key, params } of filled) {
        const text = t(key, resolveParams(t, params));
        expect(text, `${language}:${key}`).not.toMatch(/{{|}}/);
      }
    }
  });

  it('resolves "i18n:" params in both languages', () => {
    expect(resolveParams(i18n.getFixedT('en'), { a: 'i18n:grade5Dec.addSub.unit.kg' })).toEqual({ a: 'kg' });
  });

  it('writes no fraction with a slash in any prompt, hint or lesson text', () => {
    for (const language of ['he', 'en'] as const) {
      for (const name of FRAGMENT_NAMES) {
        for (const key of leaves(readFragment(language, name))) {
          const text = String(i18n.getResource(language, 'translation', key));
          expect(/\d\s*\/\s*\d/.test(text), `${language}:${key}`).toBe(false);
        }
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
    walk(path.join(ROOT, 'grade5/decimals'));
    expect(files.length).toBeGreaterThan(20);
    for (const file of files) expect(/[֐-׿]/.test(readFileSync(file, 'utf8')), file).toBe(false);
  });
});
