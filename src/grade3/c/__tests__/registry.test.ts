import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import i18n from '../../../i18n';
import { seededRandom } from '../../../utils/random';
import { getTrainingActivity } from '../../../training/registry';
import { getActivityLicenseInfo } from '../../../licensing/activityRegistry';
import { getTopicsForGrade, TOPIC_GAMES } from '../../../data/topics';
import { TOPIC_MOTIF } from '../../../pages/topicMotifs';
import { GRADE3C_TOPICS, grade3cActivities, grade3cTopicGames } from '../registry';
import { DIST_BUILDERS } from '../distributive';
import { DIV_BUILDERS, STORY_ITEMS } from '../division';
import { GEM_BUILDERS } from '../gematria';
import { TIME_BUILDERS, SCHEDULE_ITEMS } from '../time';
import { G3_LESSONS } from '../lessons';
import { resolveParams } from '../params';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function leaves(value: Json, prefix = ''): string[] {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([key, child]) => leaves(child, prefix ? `${prefix}.${key}` : key));
  }
  return [prefix];
}

const FRAGMENT_NAMES = ['common', 'distributive', 'division', 'gematria', 'time'];
const ROOT = path.resolve(__dirname, '../../..');

function readFragment(language: 'he' | 'en', name: string): Json {
  return JSON.parse(readFileSync(path.join(ROOT, `i18n/locales/${language}/fragments/grade3c.${name}.json`), 'utf8')) as Json;
}

describe('Grade 3 part C topics are registered', () => {
  it('lists four topics under /grade/3/, each with playable activities, a lesson and a motif', () => {
    expect(getTopicsForGrade(3).map((topic) => topic.id)).toEqual(expect.arrayContaining(['grade3Distributive', 'grade3DivOneDigit', 'grade3Gematria', 'grade3Time']));
    for (const { topic, lessonPath } of GRADE3C_TOPICS) {
      expect(topic.gradeId).toBe(3);
      expect(topic.path!.startsWith('/grade/3/')).toBe(true);
      expect(lessonPath).toBe(`${topic.path}/lesson`);
      expect(TOPIC_GAMES[topic.id]?.length).toBeGreaterThan(0);
      expect(TOPIC_MOTIF[topic.id]).toBeTruthy();
    }
  });

  it('has 15 activities with unique ids and unique paths under their topic', () => {
    expect(grade3cActivities).toHaveLength(15);
    expect(new Set(grade3cActivities.map((activity) => activity.id)).size).toBe(15);
    const paths = Object.values(grade3cTopicGames).flatMap((games) => games.map((game) => game.path));
    expect(new Set(paths).size).toBe(15);
    for (const { topic } of GRADE3C_TOPICS) {
      for (const game of grade3cTopicGames[topic.id]) {
        expect(game.path!.startsWith(`${topic.path}/`)).toBe(true);
        expect(game.path).not.toBe(`${topic.path}/lesson`);
        expect(game.icon).toBeTruthy();
      }
    }
    for (const activity of grade3cActivities) expect(activity.id.startsWith('g3')).toBe(true);
  });

  it('registers every activity with the training system and the licensing map', () => {
    for (const activity of grade3cActivities) expect(getTrainingActivity(activity.id)).toBe(activity);
    for (const games of Object.values(grade3cTopicGames)) {
      games.forEach((game, index) => {
        const info = getActivityLicenseInfo(game.path!);
        expect(info?.gradeId).toBe(3);
        expect(info?.index).toBe(index);
      });
    }
  });

  it('is practice only (5, 10, 20 questions, three levels, no timed challenge)', () => {
    for (const activity of grade3cActivities) {
      const caps = activity.capabilities;
      expect(caps.supportsChallenge).toBe(false);
      expect(caps.challengeQuestionCounts).toEqual([]);
      expect(caps.questionCounts).toEqual([5, 10, 20]);
      expect(caps.defaultQuestionCount).toBe(5);
      expect(caps.difficulties.map((level) => level.id)).toEqual(['basic', 'intermediate', 'hard']);
    }
  });

  it('every question refuses garbage and empty answers without throwing', () => {
    for (const activity of grade3cActivities) {
      for (const difficultyId of ['basic', 'intermediate', 'hard']) {
        for (const question of activity.generateQuestions({ difficultyId, count: 10 })) {
          for (const junk of ['', ' ', '\u0000 not an answer \u0000', ',', '-5', '1.5', '99999']) expect(question.grade ? question.grade(junk) : question.answer === junk, `${activity.id} ${JSON.stringify(junk)}`).toBe(false);
        }
      }
    }
  });

  it('every activity builds 5, 10 and 20 questions for each level without throwing', () => {
    for (const activity of grade3cActivities) {
      for (const difficultyId of ['basic', 'intermediate', 'hard']) {
        for (const count of [5, 10, 20]) expect(activity.generateQuestions({ difficultyId, count }), activity.id).toHaveLength(count);
      }
    }
  });
});

describe('Grade 3 part C copy', () => {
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
    const builders = { ...DIST_BUILDERS, ...DIV_BUILDERS, ...GEM_BUILDERS, ...TIME_BUILDERS };
    const random = seededRandom(2024);
    for (const build of Object.values(builders)) {
      for (const difficultyId of ['basic', 'intermediate', 'hard']) {
        for (const question of build({ difficultyId, count: 60 }, random)) {
          const payload = question.payload!;
          needed.add(payload.promptKey);
          needed.add(payload.explainKey);
          if (payload.entryUnit) needed.add(payload.entryUnit);
          for (const value of Object.values(payload.promptParams ?? {})) if (typeof value === 'string' && value.startsWith('i18n:')) needed.add(value.slice(5));
          for (const row of payload.rows ?? []) for (const cell of row.cells) {
            if (cell.k === 'input') {
              if (cell.label) needed.add(cell.label);
              if (cell.unit) needed.add(cell.unit);
            }
            if (cell.k === 'label') needed.add(cell.key);
          }
        }
      }
    }
    for (const item of STORY_ITEMS) needed.add(`grade3Division.items.${item}`);
    for (const item of SCHEDULE_ITEMS) needed.add(`grade3Time.schedule.items.${item}`);
    for (const key of ['quotientDigit', 'product', 'difference']) needed.add(`grade3Division.field.${key}`);
    for (const activity of grade3cActivities) {
      for (const suffix of ['gameName', 'gameDescription', 'intro', 'prompt']) needed.add(`${activity.i18nPrefix}.${suffix}`);
      for (const level of ['basic', 'intermediate', 'hard']) needed.add(`${activity.i18nPrefix}.difficulty.${level}`);
    }
    for (const { topic, titleKey, introKey, lesson } of GRADE3C_TOPICS) {
      needed.add(`topics.${topic.id}.name`);
      needed.add(`topics.${topic.id}.description`);
      needed.add(titleKey);
      needed.add(introKey);
      for (const suffix of ['title', 'intro', 'tileTitle', 'tileDescription']) needed.add(`grade3c.lesson.${lesson}.${suffix}`);
      for (const step of G3_LESSONS[lesson]) {
        needed.add(`grade3c.lesson.${lesson}.steps.${step.key}.title`);
        needed.add(`grade3c.lesson.${lesson}.steps.${step.key}.body`);
      }
    }
    expect(needed.size).toBeGreaterThan(120);
    for (const language of ['he', 'en'] as const) {
      const t = i18n.getFixedT(language);
      for (const key of needed) expect(t(key), `${language}:${key}`).not.toBe(key);
    }
  });

  it('resolves "i18n:" params and leaves plain ones alone', () => {
    const t = i18n.getFixedT('en');
    expect(resolveParams(t, { item: 'i18n:grade3Division.items.coin', n: 5 })).toEqual({ item: 'coins', n: 5 });
    expect(resolveParams(t, undefined)).toEqual({});
  });

  it('keeps explain hints from stating an answer: no digits at all in any generic hint', () => {
    const t = i18n.getFixedT('he');
    for (const key of ['grade3Distributive.explain.steps', 'grade3Distributive.explain.choose', 'grade3Division.explain.partial', 'grade3Division.explain.long', 'grade3Division.explain.quotient', 'grade3Gematria.explain.word']) {
      expect(t(key), key).not.toMatch(/\d/);
    }
  });

  it('has no hard-coded Hebrew in the feature code (the gematria letters live in data/gematria.json)', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name !== '__tests__') walk(full);
        } else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full);
      }
    };
    walk(path.join(ROOT, 'grade3/c'));
    expect(files.length).toBeGreaterThan(15);
    for (const file of files) expect(/[֐-׿]/.test(readFileSync(file, 'utf8')), file).toBe(false);
  });
});
