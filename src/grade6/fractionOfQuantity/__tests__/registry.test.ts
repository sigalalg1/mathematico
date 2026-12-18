import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import i18n from '../../../i18n';
import { resolveParams } from '../../../grade1Late/params';
import { GRADE6_FOQ_TOPICS, grade6FoqActivities, lessonPath } from '../registry';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function leaves(value: Json, prefix = ''): string[] {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([key, child]) => leaves(child, prefix ? `${prefix}.${key}` : key));
  }
  return [prefix];
}

const SRC = path.resolve(__dirname, '../../..');
const FILE = 'grade6FractionOfQuantity.json';
const read = (language: 'he' | 'en'): Json => JSON.parse(readFileSync(path.join(SRC, `i18n/locales/${language}/fragments/${FILE}`), 'utf8')) as Json;
const textOf = (language: 'he' | 'en', key: string) => i18n.getResource(language, 'translation', key) as string;

/** Names and motifs of the source books that must not appear in any string (docs/grade-6-gap-map.md, section 4). */
const DENYLIST = ['ליאת', 'אסף', 'אריאל', 'אילת', 'אפרת', 'נורית', 'גידי', 'מאיה', 'יערה', 'דניאל', 'דביר', 'דורי', 'עפרי', 'יונית', 'כרמית', 'שקד', 'נמרוד', 'איתי', 'אלים', 'קוסמ', 'חגב', 'אוגר', 'תמרים', 'סוכרי', 'מנטה', 'קרית נוף', 'אזוטופוס', 'חיידק', 'מיקרוסקופ', 'הר של סוכר', 'קסמי מדע', 'מיני ישראל', 'wizard', 'magician', 'grasshopper', 'hamster', 'candy', 'candies', 'mint', 'microscope', 'bacteria', 'sugar mountain', 'mini israel'];

describe('Grade 6 fraction-of-quantity package', () => {
  it('has three topics with 4-5 activities each, a lesson, and its own routes under /grade/6/', () => {
    expect(GRADE6_FOQ_TOPICS.map((entry) => entry.topic.id)).toEqual(['grade6FractionOfQuantity', 'grade6FractionFindWhole', 'grade6WhatFraction']);
    for (const entry of GRADE6_FOQ_TOPICS) {
      expect(entry.activities.length).toBeGreaterThanOrEqual(4);
      expect(entry.activities.length).toBeLessThanOrEqual(5);
      expect(entry.icons).toHaveLength(entry.activities.length);
      expect(entry.lessons).toHaveLength(1);
      expect(entry.lessons[0].steps.length).toBeGreaterThanOrEqual(3);
      expect(lessonPath(entry, entry.lessons[0].id)).toBe(`${entry.topic.path}/learn/${entry.lessons[0].id}`);
    }
    expect(grade6FoqActivities.map((activity) => activity.id)).toEqual([
      'g6QpPicture', 'g6QpCompute', 'g6QpMatch', 'g6QpLeft', 'g6QpStory',
      'g6WhFromPart', 'g6WhCompute', 'g6WhWhich', 'g6WhCheck', 'g6WhStory',
      'g6WfPicture', 'g6WfCount', 'g6WfCompare', 'g6WfStory',
    ]);
  });

  it('is practice only with 5/10/20 questions and three levels', () => {
    for (const activity of grade6FoqActivities) {
      expect(activity.capabilities.supportsChallenge).toBe(false);
      expect(activity.capabilities.questionCounts).toEqual([5, 10, 20]);
      expect(activity.capabilities.difficulties.map((level) => level.id)).toEqual(['basic', 'intermediate', 'hard']);
    }
  });

  it('gives every question a hint for a wrong answer, with a translation', () => {
    for (const activity of grade6FoqActivities) {
      for (const level of ['basic', 'intermediate', 'hard']) {
        for (const question of activity.generateQuestions({ difficultyId: level, count: 20 } as Parameters<typeof activity.generateQuestions>[0])) {
          expect(question.payload!.explainKey, activity.id).toBeTruthy();
          expect(i18n.getFixedT('he')(question.payload!.explainKey), question.payload!.explainKey).not.toBe(question.payload!.explainKey);
        }
      }
    }
  });
});

describe('Grade 6 fraction-of-quantity copy', () => {
  it('has identical keys in Hebrew and English with matching placeholders and no empty text', () => {
    const he = leaves(read('he')).sort();
    expect(he).toEqual(leaves(read('en')).sort());
    const placeholders = (text: string) => [...text.matchAll(/{{\s*(\w+)\s*}}/g)].map((match) => match[1]).sort();
    for (const key of he) {
      expect(textOf('he', key)?.trim(), key).toBeTruthy();
      expect(textOf('en', key)?.trim(), key).toBeTruthy();
      expect(placeholders(textOf('he', key)), key).toEqual(placeholders(textOf('en', key)));
    }
  });

  it('translates every key a generated question refers to, and every topic, activity and lesson string', () => {
    const needed = new Set<string>();
    for (const entry of GRADE6_FOQ_TOPICS) {
      for (const activity of entry.activities) {
        for (const difficultyId of ['basic', 'intermediate', 'hard']) {
          for (const question of activity.generateQuestions({ difficultyId, count: 80 } as Parameters<typeof activity.generateQuestions>[0])) {
            const payload = question.payload!;
            needed.add(payload.promptKey);
            needed.add(payload.explainKey);
          }
        }
        for (const suffix of ['gameName', 'gameDescription', 'intro', 'prompt', 'difficulty.basic', 'difficulty.intermediate', 'difficulty.hard']) needed.add(`${activity.i18nPrefix}.${suffix}`);
      }
      needed.add(`topics.${entry.topic.id}.name`);
      needed.add(`topics.${entry.topic.id}.description`);
      needed.add(entry.titleKey);
      needed.add(entry.introKey);
      for (const lesson of entry.lessons) {
        needed.add(`grade6Foq.lessons.${lesson.id}.tileTitle`);
        for (const step of lesson.steps) {
          needed.add(`grade6Foq.lessons.${lesson.id}.steps.${step.key}.title`);
          needed.add(`grade6Foq.lessons.${lesson.id}.steps.${step.key}.body`);
        }
      }
    }
    expect(needed.size).toBeGreaterThan(100);
    for (const language of ['he', 'en'] as const) {
      const t = i18n.getFixedT(language);
      for (const key of needed) expect(t(key), `${language}:${key}`).not.toBe(key);
    }
    expect(resolveParams(i18n.getFixedT('en'), { a: 'plain' })).toEqual({ a: 'plain' });
  });

  it('uses none of the names or scenarios of the source books (originality denylist)', () => {
    for (const language of ['he', 'en'] as const) {
      for (const key of leaves(read(language))) {
        const text = textOf(language, key).toLowerCase();
        for (const word of DENYLIST) expect(text.includes(word.toLowerCase()), `${language}:${key}: ${word}`).toBe(false);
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
    walk(path.join(SRC, 'grade6/fractionOfQuantity'));
    expect(files.length).toBeGreaterThan(8);
    for (const file of files) expect(/[֐-׿]/.test(readFileSync(file, 'utf8')), file).toBe(false);
  });

  it('never sorts with a random comparator (seeded shuffles only)', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name !== '__tests__') walk(full);
        } else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full);
      }
    };
    walk(path.join(SRC, 'grade6/fractionOfQuantity'));
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      expect(/Math\.random/.test(text), file).toBe(false);
      expect(/sort\(\(\) =>/.test(text), file).toBe(false);
    }
  });
});
