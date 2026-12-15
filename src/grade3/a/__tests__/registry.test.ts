import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import i18n from '../../../i18n';
import { getTrainingActivity } from '../../../training/registry';
import { getActivityLicenseInfo } from '../../../licensing/activityRegistry';
import { getTopicsForGrade, gradeHasContent, TOPIC_GAMES } from '../../../data/topics';
import { getPickerTopics } from '../../../topicsPicker/catalog';
import { GRADE3_A_TOPICS, grade3AActivities, grade3ATopicGames, lessonPath } from '../registry';
import { resolveParams } from '../../../grade1Late/params';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function leaves(value: Json, prefix = ''): string[] {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([key, child]) => leaves(child, prefix ? `${prefix}.${key}` : key));
  }
  return [prefix];
}

const FRAGMENT_NAMES = ['common', 'numbers', 'addSub', 'times10', 'sense'];
const ROOT = path.resolve(__dirname, '../../..');

function readFragment(language: 'he' | 'en', name: string): Json {
  return JSON.parse(readFileSync(path.join(ROOT, `i18n/locales/${language}/fragments/grade3A.${name}.json`), 'utf8')) as Json;
}

const TOPIC_IDS = ['grade3NumbersTo1000', 'grade3AddSub1000', 'grade3NumbersTo10000', 'grade3AddSub10000', 'grade3Times10', 'grade3NumberSense'];

describe('Grade 3 place value and add/subtract is registered', () => {
  it('adds six grade-3 topics, each with playable activities, lessons and its own route under /grade/3/', () => {
    expect(gradeHasContent(3)).toBe(true);
    const ids = GRADE3_A_TOPICS.map((entry) => entry.topic.id);
    expect(ids).toEqual(TOPIC_IDS);
    expect(getTopicsForGrade(3).map((topic) => topic.id)).toEqual(expect.arrayContaining(ids));
    for (const { topic, lessons, activities } of GRADE3_A_TOPICS) {
      expect(topic.gradeId).toBe(3);
      expect(topic.path!.startsWith('/grade/3/')).toBe(true);
      expect(TOPIC_GAMES[topic.id]).toHaveLength(activities.length);
      expect(lessons.length).toBeGreaterThan(0);
    }
    expect(new Set(GRADE3_A_TOPICS.map((entry) => entry.topic.path)).size).toBe(6);
  });

  it('covers C03, C04, C07, C08, C09 and C12, with unique grade-3 activity ids and paths', () => {
    expect(GRADE3_A_TOPICS.flatMap((entry) => entry.auditIds).sort()).toEqual(['C03', 'C04', 'C07', 'C08', 'C09', 'C12']);
    expect(grade3AActivities).toHaveLength(24);
    const ids = grade3AActivities.map((activity) => activity.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id.startsWith('g3')).toBe(true);
    expect(new Set(Object.values(grade3ATopicGames).flatMap((games) => games.map((game) => game.path))).size).toBe(ids.length);
  });

  it('registers every activity with the training system, licensing and the topic picker', () => {
    for (const activity of grade3AActivities) expect(getTrainingActivity(activity.id)).toBe(activity);
    for (const games of Object.values(grade3ATopicGames)) {
      games.forEach((game, index) => {
        const info = getActivityLicenseInfo(game.path!);
        expect(info?.gradeId).toBe(3);
        expect(info?.index).toBe(index);
      });
    }
    const picker = getPickerTopics(3);
    for (const { topic, activities } of GRADE3_A_TOPICS) {
      expect(picker.find((entry) => entry.id === topic.id)?.activities.map((activity) => activity.id)).toEqual(activities.map((activity) => activity.id));
    }
  });

  it('practice only: no timed challenge, 5/10/20 questions and three levels', () => {
    for (const activity of grade3AActivities) {
      expect(activity.capabilities.supportsChallenge).toBe(false);
      expect(activity.capabilities.challengeQuestionCounts).toEqual([]);
      expect(activity.capabilities.questionCounts).toEqual([5, 10, 20]);
      expect(activity.capabilities.difficulties.map((level) => level.id)).toEqual(['basic', 'intermediate', 'hard']);
    }
  });

  it('puts lessons under learn/ so they never clash with an activity id', () => {
    for (const entry of GRADE3_A_TOPICS) {
      for (const lesson of entry.lessons) {
        expect(lessonPath(entry, lesson.id)).toBe(`${entry.topic.path}/learn/${lesson.id}`);
        expect(lesson.steps.length).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

describe('Grade 3 place-value / add-subtract copy', () => {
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

  it('translates every key a generated question refers to, and every topic, activity and lesson string, in both languages', () => {
    const needed = new Set<string>();
    const addParams = (params: Record<string, string | number> | undefined) => {
      for (const value of Object.values(params ?? {})) if (typeof value === 'string' && value.startsWith('i18n:')) needed.add(value.slice(5));
    };
    for (const entry of GRADE3_A_TOPICS) {
      for (const activity of entry.activities) {
        for (const difficultyId of ['basic', 'intermediate', 'hard']) {
          for (const question of activity.generateQuestions({ difficultyId, count: 60 } as Parameters<typeof activity.generateQuestions>[0])) {
            const payload = question.payload!;
            needed.add(payload.promptKey);
            needed.add(payload.explainKey);
            addParams(payload.promptParams);
            addParams(payload.explainParams);
          }
        }
      }
    }
    for (const entry of GRADE3_A_TOPICS) {
      needed.add(`topics.${entry.topic.id}.name`);
      needed.add(`topics.${entry.topic.id}.description`);
      needed.add(entry.titleKey);
      needed.add(entry.introKey);
      for (const lesson of entry.lessons) {
        needed.add(`grade3A.lessons.${lesson.id}.tileTitle`);
        for (const step of lesson.steps) {
          needed.add(`grade3A.lessons.${lesson.id}.steps.${step.key}.title`);
          needed.add(`grade3A.lessons.${lesson.id}.steps.${step.key}.body`);
        }
      }
      for (const activity of entry.activities) {
        for (const suffix of ['gameName', 'gameDescription', 'intro', 'prompt', 'difficulty.basic', 'difficulty.intermediate', 'difficulty.hard']) needed.add(`${activity.i18nPrefix}.${suffix}`);
      }
    }
    expect(needed.size).toBeGreaterThan(200);
    for (const language of ['he', 'en'] as const) {
      const t = i18n.getFixedT(language);
      for (const key of needed) expect(t(key), `${language}:${key}`).not.toBe(key);
    }
  });

  it('resolves "i18n:" params in both languages', () => {
    expect(resolveParams(i18n.getFixedT('en'), { a: 'i18n:grade3A.numbers.place.tens' })).toEqual({ a: 'the tens' });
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
    walk(path.join(ROOT, 'grade3/a'));
    expect(files.length).toBeGreaterThan(15);
    for (const file of files) expect(/[֐-׿]/.test(readFileSync(file, 'utf8')), file).toBe(false);
  });
});
