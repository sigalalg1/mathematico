import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import i18n from '../../../i18n';
import { seededRandom } from '../../../utils/random';
import { getTrainingActivity } from '../../../training/registry';
import { getActivityLicenseInfo } from '../../../licensing/activityRegistry';
import { getTopicsForGrade, TOPIC_GAMES } from '../../../data/topics';
import { TOPIC_MOTIF } from '../../../pages/topicMotifs';
import { getExamScene } from '../../../exam/examScenes';
import { GRADE2BOOKS57_TOPICS, grade2Books57Activities, grade2Books57TopicGames } from '../registry';
import { FACTS_BUILDERS } from '../facts';
import { MEASURES_BUILDERS, DAY_PARTS } from '../measures';
import { MULT_BUILDERS } from '../mult';
import { NUMBERS_BUILDERS } from '../numbers';
import { OPS_BUILDERS } from '../ops';
import { durationText, resolveParams } from '../params';
import { EVENT_KEYS } from '../measures';
import { checkQuestion, LEVELS } from './soundness';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function leaves(value: Json, prefix = ''): string[] {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([key, child]) => leaves(child, prefix ? `${prefix}.${key}` : key));
  }
  return [prefix];
}

const FRAGMENTS = ['common', 'facts', 'numbers', 'ops', 'mult', 'measures'];
const ROOT = path.resolve(__dirname, '../../..');
const read = (language: 'he' | 'en', name: string): Json => JSON.parse(readFileSync(path.join(ROOT, `i18n/locales/${language}/fragments/grade2books57.${name}.json`), 'utf8')) as Json;

const ALL_BUILDERS = { ...FACTS_BUILDERS, ...NUMBERS_BUILDERS, ...OPS_BUILDERS, ...MULT_BUILDERS, ...MEASURES_BUILDERS };

describe('books 5-7 topics are registered', () => {
  it('adds five Grade 2 topics with activities and motifs, without assuming other Grade 2 branches', () => {
    expect(getTopicsForGrade(2).map((topic) => topic.id)).toEqual(expect.arrayContaining(['grade2Books57Facts', 'grade2Books57Numbers', 'grade2Books57Ops', 'grade2Books57Mult', 'grade2Books57Measures']));
    for (const { topic } of GRADE2BOOKS57_TOPICS) {
      expect(topic.path!.startsWith('/grade/2/books57-')).toBe(true);
      expect(TOPIC_GAMES[topic.id]?.length).toBeGreaterThan(0);
      expect(TOPIC_MOTIF[topic.id]).toBeTruthy();
    }
  });

  it('has 26 activities with unique ids and paths, all registered with training and licensing', () => {
    expect(grade2Books57Activities).toHaveLength(26);
    expect(new Set(grade2Books57Activities.map((a) => a.id)).size).toBe(26);
    expect(Object.keys(ALL_BUILDERS).sort()).toEqual(grade2Books57Activities.map((a) => a.id).sort());
    for (const activity of grade2Books57Activities) {
      expect(activity.id.startsWith('g2b57')).toBe(true);
      expect(activity.i18nPrefix.startsWith('grade2books57.')).toBe(true);
      expect(getTrainingActivity(activity.id)).toBe(activity);
    }
    for (const games of Object.values(grade2Books57TopicGames)) {
      games.forEach((game, index) => {
        expect(game.icon).toBeTruthy();
        const info = getActivityLicenseInfo(game.path!);
        expect(info?.gradeId).toBe(2);
        expect(info?.index).toBe(index);
      });
    }
    for (const { activities, icons } of GRADE2BOOKS57_TOPICS) expect(icons).toHaveLength(activities.length);
  });

  it('is practice only: 5, 10, 20 questions and three levels', () => {
    for (const activity of grade2Books57Activities) {
      const caps = activity.capabilities;
      expect(caps.supportsChallenge).toBe(false);
      expect(caps.questionCounts).toEqual([5, 10, 20]);
      expect(caps.difficulties.map((level) => level.id)).toEqual(['basic', 'intermediate', 'hard']);
    }
  });

  it('is discovered by the exam composer: every activity has a custom scene whose prompt key is <i18nPrefix>.prompt', () => {
    for (const activity of grade2Books57Activities) {
      const scene = getExamScene(activity.id);
      expect(scene?.kind, activity.id).toBe('custom');
      expect(scene?.promptKey).toBe(`${activity.i18nPrefix}.prompt`);
    }
  });

  it('never throws and always builds sound questions, over many seeds (the randomness of a real session)', () => {
    for (const [id, build] of Object.entries(ALL_BUILDERS)) {
      for (const difficultyId of LEVELS) {
        for (let seed = 1; seed <= 40; seed += 1) {
          for (const question of build({ difficultyId, count: 10 }, seededRandom(seed * 7919))) {
            try {
              checkQuestion(question);
            } catch (error) {
              throw new Error(`${id} ${difficultyId} seed ${seed}: ${(error as Error).message}`, { cause: error });
            }
          }
        }
      }
    }
  });

  it('keeps the hard level typing and the others choosing, except where the answer is not a number', () => {
    for (const [id, build] of Object.entries(ALL_BUILDERS)) {
      const basic = build({ difficultyId: 'basic', count: 20 }, seededRandom(5));
      const hard = build({ difficultyId: 'hard', count: 20 }, seededRandom(5));
      for (const question of basic) expect(question.payload!.response, id).toBe('choice');
      for (const question of hard) {
        if (question.payload!.response === 'entry') expect(Number.isFinite(Number(question.answer)), id).toBe(true);
      }
    }
  });
});

describe('books 5-7 copy', () => {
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
    const random = seededRandom(2026);
    for (const build of Object.values(ALL_BUILDERS)) {
      for (const difficultyId of LEVELS) {
        for (const question of build({ difficultyId, count: 60 }, random)) {
          const payload = question.payload!;
          needed.add(payload.promptKey);
          needed.add(payload.explainKey);
          for (const value of Object.values(payload.promptParams ?? {})) {
            if (typeof value === 'string' && value.startsWith('i18n:')) needed.add(value.slice(5));
          }
          if (payload.optionMode === 'term') for (const option of question.options) needed.add(`grade2books57.common.terms.${option}`);
          if (payload.optionMode === 'letter') for (const option of question.options) needed.add(`grade2books57.common.letters.${option}`);
          if (payload.optionMode === 'key') for (const option of question.options) needed.add(`${payload.optionKeyPrefix}.${option}`);
          if (payload.visual.kind === 'events') for (const item of payload.visual.items) needed.add(`grade2books57.measures.event.${item.key}`);
          if (payload.visual.kind === 'groupSets') for (const set of payload.visual.sets) needed.add(`grade2books57.common.letters.${set.letter}`);
        }
      }
    }
    for (const key of EVENT_KEYS) needed.add(`grade2books57.measures.event.${key}`);
    for (const part of DAY_PARTS) needed.add(`grade2books57.measures.dayPart.${part}`);
    for (const container of ['car', 'shelf', 'box']) needed.add(`grade2books57.mult.container.${container}`);
    for (const activity of grade2Books57Activities) {
      for (const suffix of ['gameName', 'gameDescription', 'intro', 'prompt']) needed.add(`${activity.i18nPrefix}.${suffix}`);
      for (const level of LEVELS) needed.add(`${activity.i18nPrefix}.difficulty.${level}`);
    }
    for (const { topic, titleKey, introKey } of GRADE2BOOKS57_TOPICS) {
      needed.add(`topics.${topic.id}.name`);
      needed.add(`topics.${topic.id}.description`);
      needed.add(titleKey);
      needed.add(introKey);
    }
    expect(needed.size).toBeGreaterThan(150);
    for (const language of ['he', 'en'] as const) {
      const t = i18n.getFixedT(language);
      for (const key of needed) expect(t(key), `${language}:${key}`).not.toBe(key);
    }
  });

  it('resolves i18n:, dur: and part: params, with the right Hebrew for an hour and a half', () => {
    const he = i18n.getFixedT('he');
    expect(resolveParams(he, { event: 'i18n:grade2books57.measures.event.lunch' }).event).toBe('ארוחת צהריים');
    expect(durationText(he, 1)).toBe('שעה');
    expect(durationText(he, 1.5)).toBe('שעה וחצי');
    expect(durationText(he, 2)).toBe('שעתיים');
    expect(durationText(he, 2.5)).toBe('שעתיים וחצי');
    expect(durationText(he, 3.5)).toBe('3 שעות וחצי');
    expect(resolveParams(he, { time: 'part:3:00|afternoon' }).time).toBe('3:00 אחר הצהריים');
    const en = i18n.getFixedT('en');
    expect(durationText(en, 2.5)).toBe('2 and a half hours');
  });

  it('keeps hints and Hebrew copy free of gendered forms and of the words the textbook does not use', () => {
    const he = i18n.getFixedT('he');
    for (const name of FRAGMENTS) {
      for (const key of leaves(read('he', name))) {
        const text = he(key);
        expect(text, key).not.toMatch(/אסימון/);
        // second person singular verbs or pronouns are gendered in Hebrew
        for (const word of text.split(/[\s,.:!?]+/)) expect(['אתה', 'שלך', 'תבחר', 'תבחרי', 'בחר', 'בחרי', 'תכתוב', 'תכתבי']).not.toContain(word);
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
    walk(path.join(ROOT, 'grade2/books57'));
    expect(files.length).toBeGreaterThan(8);
    for (const file of files) expect(/[֐-׿]/.test(readFileSync(file, 'utf8')), file).toBe(false);
  });
});
