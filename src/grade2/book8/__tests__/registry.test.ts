import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import i18n from '../../../i18n';
import { seededRandom } from '../../../utils/random';
import { getTrainingActivity } from '../../../training/registry';
import { getActivityLicenseInfo } from '../../../licensing/activityRegistry';
import { getTopicsForGrade, TOPIC_GAMES } from '../../../data/topics';
import { TOPIC_MOTIF } from '../../../pages/topicMotifs';
import { GRADE2BOOK8_TOPICS, grade2Book8Activities, grade2Book8TopicGames } from '../registry';
import { EXTRA_BUILDERS } from '../extra';
import { MULT_BUILDERS } from '../mult';
import { NUMBERS_BUILDERS } from '../numbers';
import { OPS_BUILDERS, STORY_CONTAINERS, STORY_ITEMS } from '../ops';
import { resolveParams } from '../params';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function leaves(value: Json, prefix = ''): string[] {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([key, child]) => leaves(child, prefix ? `${prefix}.${key}` : key));
  }
  return [prefix];
}

const FRAGMENTS = ['common', 'mult', 'numbers', 'ops'];
const ROOT = path.resolve(__dirname, '../../..');
const read = (language: 'he' | 'en', name: string): Json => JSON.parse(readFileSync(path.join(ROOT, `i18n/locales/${language}/fragments/grade2book8.${name}.json`), 'utf8')) as Json;

describe('book 8 topics are registered', () => {
  it('adds three Grade 2 topics with activities and motifs, without assuming other Grade 2 branches', () => {
    expect(getTopicsForGrade(2).map((topic) => topic.id)).toEqual(expect.arrayContaining(['grade2Book8Mult', 'grade2Book8Numbers', 'grade2Book8Ops']));
    for (const { topic } of GRADE2BOOK8_TOPICS) {
      expect(topic.path!.startsWith('/grade/2/')).toBe(true);
      expect(TOPIC_GAMES[topic.id]?.length).toBeGreaterThan(0);
      expect(TOPIC_MOTIF[topic.id]).toBeTruthy();
    }
  });

  it('has 25 activities with unique ids and paths, all registered with training and licensing', () => {
    expect(grade2Book8Activities).toHaveLength(25);
    expect(new Set(grade2Book8Activities.map((a) => a.id)).size).toBe(25);
    for (const activity of grade2Book8Activities) {
      expect(activity.id.startsWith('b8')).toBe(true);
      expect(getTrainingActivity(activity.id)).toBe(activity);
    }
    for (const games of Object.values(grade2Book8TopicGames)) {
      games.forEach((game, index) => {
        expect(game.icon).toBeTruthy();
        const info = getActivityLicenseInfo(game.path!);
        expect(info?.gradeId).toBe(2);
        expect(info?.index).toBe(index);
      });
    }
  });

  it('is practice only: 5, 10, 20 questions and three levels', () => {
    for (const activity of grade2Book8Activities) {
      const caps = activity.capabilities;
      expect(caps.supportsChallenge).toBe(false);
      expect(caps.questionCounts).toEqual([5, 10, 20]);
      expect(caps.difficulties.map((level) => level.id)).toEqual(['basic', 'intermediate', 'hard']);
    }
  });
});

describe('book 8 copy', () => {
  it('has identical keys and placeholders in Hebrew and English', () => {
    const placeholders = (text: string) => [...text.matchAll(/{{\s*(\w+)\s*}}/g)].map((match) => match[1]).sort();
    for (const name of FRAGMENTS) {
      expect(leaves(read('he', name)).sort(), name).toEqual(leaves(read('en', name)).sort());
      for (const key of leaves(read('he', name))) {
        const he = i18n.getResource('he', 'translation', key);
        const en = i18n.getResource('en', 'translation', key);
        expect(typeof he, key).toBe('string');
        expect((he as string).trim(), key).not.toBe('');
        expect((en as string).trim(), key).not.toBe('');
        expect(placeholders(he as string), key).toEqual(placeholders(en as string));
      }
    }
  });

  it('translates every key a question, activity or topic uses, in both languages', () => {
    const needed = new Set<string>();
    const random = seededRandom(2025);
    for (const build of Object.values({ ...MULT_BUILDERS, ...NUMBERS_BUILDERS, ...OPS_BUILDERS, ...EXTRA_BUILDERS })) {
      for (const difficultyId of ['basic', 'intermediate', 'hard']) {
        for (const question of build({ difficultyId, count: 80 }, random)) {
          const payload = question.payload!;
          needed.add(payload.promptKey);
          needed.add(payload.explainKey);
          for (const value of Object.values(payload.promptParams ?? {})) if (typeof value === 'string' && value.startsWith('i18n:')) needed.add(value.slice(5));
          if (payload.visual.kind === 'conditions') for (const item of payload.visual.items) needed.add(item.key);
          if (payload.optionMode === 'term') for (const option of question.options) needed.add(`grade2book8.terms.${option}`);
        }
      }
    }
    for (const item of STORY_ITEMS) needed.add(`grade2book8.items.${item}`);
    for (const c of STORY_CONTAINERS) for (const form of ['one', 'many']) needed.add(`grade2book8.containers.${c}.${form}`);
    for (let n = 1; n <= 9; n += 1) {
      needed.add(`grade2book8.words.hundreds.${n}`);
      needed.add(`grade2book8.words.tens.${n}`);
    }
    for (const activity of grade2Book8Activities) {
      for (const suffix of ['gameName', 'gameDescription', 'intro', 'prompt']) needed.add(`${activity.i18nPrefix}.${suffix}`);
      for (const level of ['basic', 'intermediate', 'hard']) needed.add(`${activity.i18nPrefix}.difficulty.${level}`);
    }
    for (const { topic, titleKey, introKey } of GRADE2BOOK8_TOPICS) {
      needed.add(`topics.${topic.id}.name`);
      needed.add(`topics.${topic.id}.description`);
      needed.add(titleKey);
      needed.add(introKey);
    }
    expect(needed.size).toBeGreaterThan(120);
    for (const language of ['he', 'en'] as const) {
      const t = i18n.getFixedT(language);
      for (const key of needed) expect(t(key), `${language}:${key}`).not.toBe(key);
    }
  });

  it('resolves i18n: and words: params', () => {
    const t = i18n.getFixedT('en');
    expect(resolveParams(t, { item: 'i18n:grade2book8.items.apple', n: 5, words: 'words:430' })).toEqual({ item: 'apples', n: 5, words: 'four hundred thirty' });
    const he = i18n.getFixedT('he');
    expect(resolveParams(he, { words: 'words:430' }).words).toBe('ארבע מאות ושלושים');
    expect(resolveParams(he, { words: 'words:200' }).words).toBe('מאתיים');
  });

  it('keeps hints free of digits that would give an answer away (only generic hints)', () => {
    const t = i18n.getFixedT('he');
    for (const key of ['grade2book8.mult.zeroOne.explain.timesZero', 'grade2book8.ops.three.explain', 'grade2book8.mult.possible.explainYesNo']) expect(t(key)).not.toMatch(/\d/);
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
    walk(path.join(ROOT, 'grade2/book8'));
    expect(files.length).toBeGreaterThan(8);
    for (const file of files) expect(/[֐-׿]/.test(readFileSync(file, 'utf8')), file).toBe(false);
  });
});
