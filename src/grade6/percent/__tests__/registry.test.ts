import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import i18n from '../../../i18n';
import { resolveParams } from '../../../grade1Late/params';
import { GRADE6_PERCENT_TOPICS, grade6PercentActivities, lessonPath } from '../registry';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function leaves(value: Json, prefix = ''): string[] {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([key, child]) => leaves(child, prefix ? `${prefix}.${key}` : key));
  }
  return [prefix];
}

const SRC = path.resolve(__dirname, '../../..');
const read = (language: 'he' | 'en'): Json => JSON.parse(readFileSync(path.join(SRC, `i18n/locales/${language}/fragments/grade6Percent.json`), 'utf8')) as Json;
const textOf = (language: 'he' | 'en', key: string) => i18n.getResource(language, 'translation', key) as string;

/** Names and motifs of the source books that must not appear in any string (docs/grade-6-gap-map.md, section 4). */
const DENYLIST = ['ליאת', 'אסף', 'אריאל', 'אילת', 'אפרת', 'נורית', 'גידי', 'מאיה', 'יערה', 'דניאל', 'דביר', 'דורי', 'עפרי', 'יונית', 'כרמית', 'שקד', 'נמרוד', 'איתי', 'אלים', 'קוסמ', 'חגב', 'אוגר', 'תמרים', 'סוכרי', 'מנטה', 'קרית נוף', 'אזוטופוס', 'חיידק', 'מיקרוסקופ', 'wizard', 'magician', 'grasshopper', 'hamster', 'candy', 'candies', 'mint', 'microscope', 'bacteria'];
/** The fruit-water table and the camera and book discounts of the source book (gap map, section 4). */
const SCENARIO_DENYLIST = ['תות', 'אשכולית', 'מלפפון', 'עגבני', 'מנגו', 'תפוח', 'מצלמ', 'strawberr', 'grapefruit', 'cucumber', 'tomato', 'mango', 'apple', 'camera', 'books'];

/** A Hebrew word is matched where a word starts (so "אלים" does not match inside "ושואלים"); English words are matched whole (so "books" does not match "notebooks"). */
const mentions = (text: string, word: string): boolean => (/[א-ת]/.test(word) ? new RegExp(`(^|[^א-ת])${word}`).test(text) : new RegExp(`\\b${word}`).test(text));

describe('Grade 6 percent package', () => {
  it('has three topics with 4-5 activities each, a lesson, and its own routes under /grade/6/', () => {
    expect(GRADE6_PERCENT_TOPICS.map((entry) => entry.topic.id)).toEqual(['grade6PercentOfQuantity', 'grade6WhatPercent', 'grade6PercentProblems']);
    for (const entry of GRADE6_PERCENT_TOPICS) {
      expect(entry.topic.path!.startsWith('/grade/6/')).toBe(true);
      expect(entry.activities.length).toBeGreaterThanOrEqual(4);
      expect(entry.activities.length).toBeLessThanOrEqual(5);
      expect(entry.icons).toHaveLength(entry.activities.length);
      expect(entry.lessons).toHaveLength(1);
      expect(entry.lessons[0].steps.length).toBeGreaterThanOrEqual(3);
      expect(lessonPath(entry, entry.lessons[0].id)).toBe(`${entry.topic.path}/learn/${entry.lessons[0].id}`);
    }
    expect(grade6PercentActivities.map((activity) => activity.id)).toEqual([
      'g6PcPicture', 'g6PcCompute', 'g6PcShortcut', 'g6PcTable', 'g6PcStory',
      'g6WpPart', 'g6WpFraction', 'g6WpCompare', 'g6WpStory',
      'g6PpDiscount', 'g6PpIncrease', 'g6PpFinal', 'g6PpBefore', 'g6PpCompare',
    ]);
  });

  it('is practice only with 5/10/20 questions and three levels', () => {
    for (const activity of grade6PercentActivities) {
      expect(activity.capabilities.supportsChallenge).toBe(false);
      expect(activity.capabilities.questionCounts).toEqual([5, 10, 20]);
      expect(activity.capabilities.difficulties.map((level) => level.id)).toEqual(['basic', 'intermediate', 'hard']);
    }
  });
});

describe('Grade 6 percent copy', () => {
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
    for (const entry of GRADE6_PERCENT_TOPICS) {
      for (const activity of entry.activities) {
        for (const difficultyId of ['basic', 'intermediate', 'hard']) {
          for (const question of activity.generateQuestions({ difficultyId, count: 80 } as Parameters<typeof activity.generateQuestions>[0])) {
            const payload = question.payload!;
            needed.add(payload.promptKey);
            needed.add(payload.explainKey);
            for (const params of [payload.promptParams, payload.explainParams]) {
              for (const value of Object.values(params ?? {})) if (typeof value === 'string' && value.startsWith('i18n:')) needed.add(value.slice(5));
            }
          }
        }
        for (const suffix of ['gameName', 'gameDescription', 'intro', 'prompt', 'difficulty.basic', 'difficulty.intermediate', 'difficulty.hard']) needed.add(`${activity.i18nPrefix}.${suffix}`);
      }
      needed.add(`topics.${entry.topic.id}.name`);
      needed.add(`topics.${entry.topic.id}.description`);
      needed.add(entry.titleKey);
      needed.add(entry.introKey);
      for (const lesson of entry.lessons) {
        needed.add(`grade6Percent.lessons.${lesson.id}.tileTitle`);
        for (const step of lesson.steps) {
          needed.add(`grade6Percent.lessons.${lesson.id}.steps.${step.key}.title`);
          needed.add(`grade6Percent.lessons.${lesson.id}.steps.${step.key}.body`);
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

  it('uses none of the names, scenarios or data of the source books (originality denylist)', () => {
    for (const language of ['he', 'en'] as const) {
      for (const key of leaves(read(language))) {
        const text = textOf(language, key).toLowerCase();
        for (const word of [...DENYLIST, ...SCENARIO_DENYLIST]) expect(mentions(text, word.toLowerCase()), `${key}: ${word}`).toBe(false);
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
    walk(path.join(SRC, 'grade6/percent'));
    expect(files.length).toBeGreaterThan(8);
    for (const file of files) expect(/[֐-׿]/.test(readFileSync(file, 'utf8')), file).toBe(false);
  });
});
