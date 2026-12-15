import { describe, expect, it } from 'vitest';
import i18n from '../../../i18n';
import { ITEM_IDS, seededSession, type Grade1UnitConfig } from '../common';
import { NUMBERS_TO_20_CONFIG } from '../numbersTo20';
import { ADD_SUB_TO_20_CONFIG } from '../addSubTo20';
import { FIRST_COMPOUND_CONFIG } from '../firstCompound';
import { WORD_PROBLEMS_CONFIG } from '../wordProblems';
import { ADD_SUB_LESSON_STEPS } from '../lessonSteps';
import { grade1A04A07Topics } from '../registry';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

const heFiles = import.meta.glob('../../../i18n/locales/he/fragments/grade1.*.json', { eager: true, import: 'default' }) as Record<string, Json>;
const enFiles = import.meta.glob('../../../i18n/locales/en/fragments/grade1.*.json', { eager: true, import: 'default' }) as Record<string, Json>;

function leaves(value: Json, prefix = ''): [string, string][] {
  if (Array.isArray(value)) return value.flatMap((v, i) => leaves(v, `${prefix}.${i}`));
  if (value !== null && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k));
  return [[prefix, String(value)]];
}

const base = (path: string) => path.split('/').pop()!;
const placeholders = (text: string) => [...new Set([...text.matchAll(/{{\s*(\w+)\s*}}/g)].map((m) => m[1]))].sort();

describe('Grade 1 A04-A07 copy fragments', () => {
  const names = Object.keys(heFiles).map(base).sort();

  it('has one fragment per topic plus the shared kit, in both languages', () => {
    const mine = ['grade1.a04a07.kit.json', 'grade1.addSubTo20.json', 'grade1.firstCompound.json', 'grade1.numbersTo20.json', 'grade1.wordProblems.json'];
    for (const name of mine) expect(names).toContain(name);
    expect(Object.keys(enFiles).map(base).sort()).toEqual(names);
  });

  it.each(names)('%s has identical keys, identical placeholders and no empty strings in he and en', (name) => {
    const he = leaves(Object.entries(heFiles).find(([p]) => base(p) === name)![1]);
    const en = leaves(Object.entries(enFiles).find(([p]) => base(p) === name)![1]);
    expect(he.map(([k]) => k).sort()).toEqual(en.map(([k]) => k).sort());
    const enMap = new Map(en);
    for (const [key, text] of he) {
      expect(text.trim(), key).not.toBe('');
      expect((enMap.get(key) ?? '').trim(), key).not.toBe('');
      expect(placeholders(text), key).toEqual(placeholders(enMap.get(key)!));
    }
  });

  it('Hebrew copy is Hebrew and English copy has no Hebrew letters', () => {
    for (const file of Object.values(enFiles)) for (const [key, text] of leaves(file)) expect(text, key).not.toMatch(/[֐-׿]/);
    for (const file of Object.values(heFiles)) for (const [key, text] of leaves(file)) expect(text, key).toMatch(/[\u0590-\u05FF]/);
  });
});

describe('every key a question, level or topic uses resolves in both languages', () => {
  const configs: Grade1UnitConfig[] = [NUMBERS_TO_20_CONFIG, ADD_SUB_TO_20_CONFIG, FIRST_COMPOUND_CONFIG, WORD_PROBLEMS_CONFIG];

  it.each(['he', 'en'] as const)('%s', (language) => {
    const t = i18n.getFixedT(language);
    const has = (key: string) => expect(t(key), key).not.toBe(key);
    for (const config of configs) {
      for (const suffix of ['gameName', 'intro', 'prompt']) has(`${config.i18nPrefix}.${suffix}`);
      for (const level of config.levels) {
        has(`${config.i18nPrefix}.level.${level}.label`);
        has(`${config.i18nPrefix}.level.${level}.description`);
        for (const q of seededSession(config, level, 40, 3)) {
          has(q.payload!.textKey);
          for (const k of Object.values(q.payload!.optionLabelKeys ?? {})) has(k);
          for (const v of Object.values(q.payload!.textParams ?? {})) if (typeof v === 'string') has(v.slice(5));
        }
      }
    }
    for (const topic of grade1A04A07Topics) {
      has(`topics.${topic.id}.name`);
      has(`topics.${topic.id}.description`);
    }
    for (const item of ITEM_IDS) for (const f of ['plural', 'place', 'addVerb', 'goneVerb', 'partA', 'partB']) has(`grade1.wordProblems.items.${item}.${f}`);
    for (const step of ADD_SUB_LESSON_STEPS) {
      has(`grade1.addSubTo20.lesson.steps.${step.id}.title`);
      has(`grade1.addSubTo20.lesson.steps.${step.id}.body`);
    }
    for (const k of ['title', 'intro', 'next', 'previous', 'toPractice', 'back']) has(`grade1.addSubTo20.lesson.${k}`);
    for (const k of ['backToTopics', 'options', 'scene.dots', 'scene.tenAndOnes', 'scene.numberLine', 'scene.groups', 'scene.partWhole']) has(`grade1.kit.${k}`);
  });

  it('every story sentence renders into plain words (no leftover placeholders) in both languages', () => {
    for (const language of ['he', 'en'] as const) {
      const t = i18n.getFixedT(language);
      for (const level of ['basic', 'up20', 'missing']) {
        for (const q of seededSession(WORD_PROBLEMS_CONFIG, level, 40, 11)) {
          const params = Object.fromEntries(Object.entries(q.payload!.textParams ?? {}).map(([k, v]) => [k, typeof v === 'string' ? t(v.slice(5)) : v]));
          const text = t(q.payload!.textKey, params);
          expect(text).not.toMatch(/{{|}}|undefined/);
          // Short wording: a few short sentences at most.
          expect(text.split(/[.?]/).filter(Boolean).length).toBeLessThanOrEqual(4);
          expect(text.length).toBeLessThanOrEqual(110);
        }
      }
    }
  });
});
