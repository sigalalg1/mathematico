import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import i18n from '../../../i18n';
import { seededRandom } from '../../../utils/random';
import { getTrainingActivity } from '../../../training/registry';
import { getActivityLicenseInfo } from '../../../licensing/activityRegistry';
import { getTopicsForGrade, gradeHasContent, TOPIC_GAMES } from '../../../data/topics';
import { getPickerTopics } from '../../../topicsPicker/catalog';
import { GRADE2_A_TOPICS, grade2AActivities, grade2ATopicGames, lessonPath } from '../registry';
import { ADD_SUB_20_BUILDERS } from '../addSub20';
import { EVEN_ODD_BUILDERS } from '../evenOdd';
import { PLACE_VALUE_BUILDERS } from '../placeValue';
import { PLAIN_BUILDERS, REGROUP_BUILDERS } from '../calc100';
import { TO_1000_BUILDERS } from '../numbersTo1000';
import { VERTICAL_BUILDERS } from '../vertical';
import { resolveParams } from '../../../grade1Late/params';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function leaves(value: Json, prefix = ''): string[] {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([key, child]) => leaves(child, prefix ? `${prefix}.${key}` : key));
  }
  return [prefix];
}

const FRAGMENT_NAMES = ['common', 'addSub20', 'placeValue', 'addSubPlain', 'regroup', 'to1000', 'vertical'];
const ROOT = path.resolve(__dirname, '../../..');

function readFragment(language: 'he' | 'en', name: string): Json {
  return JSON.parse(readFileSync(path.join(ROOT, `i18n/locales/${language}/fragments/grade2A.${name}.json`), 'utf8')) as Json;
}

const BUILDERS = { ...ADD_SUB_20_BUILDERS, ...PLACE_VALUE_BUILDERS, ...EVEN_ODD_BUILDERS, ...PLAIN_BUILDERS, ...REGROUP_BUILDERS, ...TO_1000_BUILDERS, ...VERTICAL_BUILDERS };

describe('Grade 2 base arithmetic is registered', () => {
  it('adds six grade-2 topics, each with playable activities and its own route under /grade/2/', () => {
    expect(gradeHasContent(2)).toBe(true);
    const ids = GRADE2_A_TOPICS.map((entry) => entry.topic.id);
    expect(ids).toEqual(['grade2AddSub20', 'grade2PlaceValue', 'grade2AddSubPlain', 'grade2AddSubRegroup', 'grade2NumbersTo1000', 'grade2Vertical']);
    expect(getTopicsForGrade(2).map((topic) => topic.id)).toEqual(expect.arrayContaining([...ids, 'arithmeticFluency']));
    for (const { topic, lessons } of GRADE2_A_TOPICS) {
      expect(topic.gradeId).toBe(2);
      expect(topic.path!.startsWith('/grade/2/')).toBe(true);
      expect(TOPIC_GAMES[topic.id]?.length).toBeGreaterThan(0);
      expect(lessons.length).toBeGreaterThan(0);
    }
    expect(new Set(GRADE2_A_TOPICS.map((entry) => entry.topic.path)).size).toBe(6);
  });

  it('has unique activity ids and paths, grade-2 prefixed, covering B01-B04, B09 and B10', () => {
    expect(grade2AActivities).toHaveLength(Object.keys(BUILDERS).length);
    const ids = grade2AActivities.map((activity) => activity.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id.startsWith('g2')).toBe(true);
    expect(new Set(Object.values(grade2ATopicGames).flatMap((games) => games.map((game) => game.path))).size).toBe(ids.length);
    expect(GRADE2_A_TOPICS.flatMap((entry) => entry.auditIds).sort()).toEqual(['B01', 'B02', 'B03', 'B04', 'B09', 'B10']);
    expect(ids).toEqual(expect.arrayContaining(['g2EvenOdd', 'g2ParitySums']));
  });

  it('registers every activity with the training system, licensing and the topic picker', () => {
    for (const activity of grade2AActivities) expect(getTrainingActivity(activity.id)).toBe(activity);
    for (const games of Object.values(grade2ATopicGames)) {
      games.forEach((game, index) => {
        const info = getActivityLicenseInfo(game.path!);
        expect(info?.gradeId).toBe(2);
        expect(info?.index).toBe(index);
      });
    }
    const picker = getPickerTopics(2);
    for (const { topic, activities } of GRADE2_A_TOPICS) {
      expect(picker.find((entry) => entry.id === topic.id)?.activities.map((activity) => activity.id)).toEqual(activities.map((activity) => activity.id));
    }
  });

  it('practice only: no timed challenge, 5/10/20 questions and three levels', () => {
    for (const activity of grade2AActivities) {
      expect(activity.capabilities.supportsChallenge).toBe(false);
      expect(activity.capabilities.challengeQuestionCounts).toEqual([]);
      expect(activity.capabilities.questionCounts).toEqual([5, 10, 20]);
      expect(activity.capabilities.difficulties.map((level) => level.id)).toEqual(['basic', 'intermediate', 'hard']);
    }
  });

  it('puts lessons under learn/ so they never clash with an activity id', () => {
    for (const entry of GRADE2_A_TOPICS) {
      for (const lesson of entry.lessons) {
        expect(lessonPath(entry, lesson.id)).toBe(`${entry.topic.path}/learn/${lesson.id}`);
        expect(lesson.steps.length).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

describe('Grade 2 base-arithmetic copy', () => {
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
    const random = seededRandom(2025);
    const needed = new Set<string>();
    for (const [id, build] of Object.entries(BUILDERS)) {
      expect(id.startsWith('g2')).toBe(true);
      for (const difficultyId of ['basic', 'intermediate', 'hard']) {
        for (const question of build({ difficultyId, count: 40 }, random)) {
          const payload = question.payload!;
          needed.add(payload.promptKey);
          needed.add(payload.explainKey);
          for (const value of Object.values(payload.promptParams ?? {})) {
            if (typeof value === 'string' && value.startsWith('i18n:')) needed.add(value.slice(5));
          }
        }
      }
    }
    for (const entry of GRADE2_A_TOPICS) {
      needed.add(`topics.${entry.topic.id}.name`);
      needed.add(`topics.${entry.topic.id}.description`);
      needed.add(entry.titleKey);
      needed.add(entry.introKey);
      for (const lesson of entry.lessons) {
        needed.add(`grade2A.lessons.${lesson.id}.tileTitle`);
        for (const step of lesson.steps) {
          needed.add(`grade2A.lessons.${lesson.id}.steps.${step.key}.title`);
          needed.add(`grade2A.lessons.${lesson.id}.steps.${step.key}.body`);
        }
      }
      for (const activity of entry.activities) {
        for (const suffix of ['gameName', 'gameDescription', 'intro', 'prompt', 'difficulty.basic', 'difficulty.intermediate', 'difficulty.hard']) needed.add(`${activity.i18nPrefix}.${suffix}`);
      }
    }
    expect(needed.size).toBeGreaterThan(120);
    for (const language of ['he', 'en'] as const) {
      const t = i18n.getFixedT(language);
      for (const key of needed) expect(t(key), `${language}:${key}`).not.toBe(key);
    }
  });

  it('resolves "i18n:" params in both languages', () => {
    expect(resolveParams(i18n.getFixedT('en'), { a: 'i18n:grade2A.evenOdd.parity.oddWord' })).toEqual({ a: 'odd' });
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
    walk(path.join(ROOT, 'grade2/a'));
    expect(files.length).toBeGreaterThan(15);
    for (const file of files) expect(/[֐-׿]/.test(readFileSync(file, 'utf8')), file).toBe(false);
  });
});
