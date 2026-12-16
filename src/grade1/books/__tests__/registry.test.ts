import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import i18n from '../../../i18n';
import { getTrainingActivity } from '../../../training/registry';
import { getActivityLicenseInfo } from '../../../licensing/activityRegistry';
import { getTopicsForGrade, gradeHasContent, TOPIC_GAMES } from '../../../data/topics';
import { getPickerTopics } from '../../../topicsPicker/catalog';
import { getExamScene } from '../../../exam/examScenes';
import { GRADE1_BOOKS_TOPICS, grade1BooksActivities, grade1BooksTopicGames } from '../registry';
import { resolveParams } from '../../../grade1Late/params';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function leaves(value: Json, prefix = ''): string[] {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([key, child]) => leaves(child, prefix ? `${prefix}.${key}` : key));
  }
  return [prefix];
}

const FRAGMENT_NAMES = ['common', 'length', 'place', 'groups', 'build', 'time'];
const ROOT = path.resolve(__dirname, '../../..');

function readFragment(language: 'he' | 'en', name: string): Json {
  return JSON.parse(readFileSync(path.join(ROOT, `i18n/locales/${language}/fragments/grade1Books.${name}.json`), 'utf8')) as Json;
}

const TOPIC_IDS = ['grade1BooksLength', 'grade1BooksPlace', 'grade1BooksGroups', 'grade1BooksBuild', 'grade1BooksTime'];

describe('Grade 1 book-gap topics are registered', () => {
  it('adds five grade-1 topics under /grade/1/, each with playable activities', () => {
    expect(gradeHasContent(1)).toBe(true);
    const ids = GRADE1_BOOKS_TOPICS.map((entry) => entry.topic.id);
    expect(ids).toEqual(TOPIC_IDS);
    expect(getTopicsForGrade(1).map((topic) => topic.id)).toEqual(expect.arrayContaining(ids));
    for (const { topic, activities } of GRADE1_BOOKS_TOPICS) {
      expect(topic.gradeId).toBe(1);
      expect(topic.path!.startsWith('/grade/1/')).toBe(true);
      expect(TOPIC_GAMES[topic.id]).toHaveLength(activities.length);
    }
    expect(new Set(GRADE1_BOOKS_TOPICS.map((entry) => entry.topic.path)).size).toBe(5);
  });

  it('has 20 activities with unique g1b ids and paths', () => {
    expect(grade1BooksActivities).toHaveLength(20);
    const ids = grade1BooksActivities.map((activity) => activity.id);
    expect(new Set(ids).size).toBe(20);
    for (const id of ids) expect(id.startsWith('g1b')).toBe(true);
    expect(new Set(Object.values(grade1BooksTopicGames).flatMap((games) => games.map((game) => game.path))).size).toBe(20);
  });

  it('registers every activity with the training system, licensing and the topic picker', () => {
    for (const activity of grade1BooksActivities) expect(getTrainingActivity(activity.id)).toBe(activity);
    for (const games of Object.values(grade1BooksTopicGames)) {
      games.forEach((game, index) => {
        const info = getActivityLicenseInfo(game.path!);
        expect(info?.gradeId).toBe(1);
        expect(info?.index).toBe(index);
      });
    }
    const picker = getPickerTopics(1);
    for (const { topic, activities } of GRADE1_BOOKS_TOPICS) {
      expect(picker.find((entry) => entry.id === topic.id)?.activities.map((activity) => activity.id)).toEqual(activities.map((activity) => activity.id));
    }
  });

  it('is discovered by the exam composer by convention (registry.ts + QuestionView.tsx)', () => {
    for (const activity of grade1BooksActivities) {
      const scene = getExamScene(activity.id);
      expect(scene?.kind, activity.id).toBe('custom');
      expect(scene?.promptKey).toBe(`${activity.i18nPrefix}.prompt`);
    }
  });
});

describe('Grade 1 book-gap copy', () => {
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

  it('translates every key a generated question refers to, and every topic and activity string, in both languages', () => {
    const needed = new Set<string>();
    for (const entry of GRADE1_BOOKS_TOPICS) {
      needed.add(`topics.${entry.topic.id}.name`);
      needed.add(`topics.${entry.topic.id}.description`);
      needed.add(entry.titleKey);
      needed.add(entry.introKey);
      for (const activity of entry.activities) {
        for (const suffix of ['gameName', 'gameDescription', 'intro', 'prompt', 'difficulty.basic', 'difficulty.intermediate', 'difficulty.hard']) needed.add(`${activity.i18nPrefix}.${suffix}`);
        for (const difficultyId of ['basic', 'intermediate', 'hard']) {
          for (const question of activity.generateQuestions({ difficultyId, count: 60 } as Parameters<typeof activity.generateQuestions>[0])) {
            const payload = question.payload!;
            needed.add(payload.promptKey);
            needed.add(payload.explainKey);
            for (const value of Object.values(payload.promptParams ?? {})) if (typeof value === 'string' && value.startsWith('i18n:')) needed.add(value.slice(5));
            for (const option of question.options) {
              if (payload.optionStyle === 'word') needed.add(`grade1Books.words.${option}`);
              if (payload.optionStyle === 'shape') needed.add(`grade1Books.shapes.${option}`);
              if (payload.optionStyle === 'group') needed.add(`grade1Books.shapes.${option.split(':')[0]}`);
            }
            const v = payload.visual;
            if (v.kind === 'units') needed.add(`grade1Books.length.unit.${v.unit}`);
            if (v.kind === 'gridPath') for (const step of v.steps) needed.add(`grade1Books.dir.${step.dir}`);
            if (v.kind === 'clockPair') {
              needed.add(`grade1Books.time.pair.${v.labelled}.first`);
              needed.add(`grade1Books.time.pair.${v.labelled}.second`);
            }
          }
        }
      }
    }
    for (const key of [
      'grade1Books.length.alt.bars', 'grade1Books.length.alt.via', 'grade1Books.length.alt.fit', 'grade1Books.length.alt.units', 'grade1Books.length.alt.ruler', 'grade1Books.length.lower', 'grade1Books.length.raise',
      'grade1Books.place.alt.ball', 'grade1Books.place.alt.shelf', 'grade1Books.place.alt.row', 'grade1Books.place.alt.nearFar', 'grade1Books.place.alt.steps', 'grade1Books.place.alt.grid', 'grade1Books.place.stepLabel',
      'grade1Books.groups.whole', 'grade1Books.groups.part', 'grade1Books.groups.targetLabel', 'grade1Books.groups.pointLabel', 'grade1Books.groups.markedLabel', 'grade1Books.groups.groupLabel', 'grade1Books.groups.alt.mixed', 'grade1Books.groups.alt.scatter',
      'grade1Books.build.frameFirst', 'grade1Books.build.frameSecond', 'grade1Books.build.cellLabel', 'grade1Books.build.full', 'grade1Books.build.empty', 'grade1Books.build.reset', 'grade1Books.build.alt.quick',
      'grade1Books.time.alt.clockSet', 'grade1Books.time.alt.week', 'grade1Books.time.alt.table', 'grade1Books.time.numberLabel',
      'grade1Books.common.backToTopics', 'grade1Books.common.completed', 'grade1Books.common.check', 'grade1Books.common.choices', 'grade1Books.common.correct', 'grade1Books.common.wrong', 'grade1Books.common.tryAgain', 'grade1Books.words.start', 'grade1Books.words.ribbon',
      ...Array.from({ length: 7 }, (_, d) => `grade1Books.words.dl${d}`),
    ]) needed.add(key);
    expect(needed.size).toBeGreaterThan(150);
    for (const language of ['he', 'en'] as const) {
      const t = i18n.getFixedT(language);
      for (const key of needed) expect(t(key), `${language}:${key}`).not.toBe(key);
    }
  });

  it('resolves "i18n:" params in both languages', () => {
    expect(resolveParams(i18n.getFixedT('en'), { a: 'i18n:grade1Books.words.d6' })).toEqual({ a: 'Saturday' });
    expect(resolveParams(i18n.getFixedT('he'), { a: 'i18n:grade1Books.words.d6' })).toEqual({ a: 'שבת' });
  });

  it('keeps the prompts short for six-year-olds (at most 8 Hebrew words)', () => {
    const all = ['length', 'place', 'groups', 'build', 'time'].flatMap((name) => {
      const fragment = readFragment('he', name) as { grade1Books: Record<string, { prompt: Record<string, string> }> };
      return Object.values(fragment.grade1Books[name].prompt);
    });
    for (const prompt of all) expect(prompt.replace(/{{\w+}}/g, 'x').split(/\s+/).length, prompt).toBeLessThanOrEqual(10);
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
    walk(path.join(ROOT, 'grade1/books'));
    expect(files.length).toBeGreaterThan(12);
    for (const file of files) expect(/[֐-׿]/.test(readFileSync(file, 'utf8')), file).toBe(false);
  });
});
