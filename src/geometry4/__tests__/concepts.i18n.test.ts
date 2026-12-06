import { beforeAll, describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import he from '../../i18n/locales/he/fragments/geometry4.concepts.json';
import en from '../../i18n/locales/en/fragments/geometry4.concepts.json';
import type { Geo4Question } from '../question';
import { LIBRARY_SECTIONS } from '../units/concepts/concepts';
import { generateConceptsQuestions } from '../units/concepts/questions';
import { wrongAnswers } from './conceptsTestSupport';

vi.setConfig({ testTimeout: 60_000 });

const flatten = (value: unknown, prefix = ''): Record<string, string> => {
  if (typeof value === 'string') return { [prefix]: value };
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) Object.assign(out, flatten(v, prefix ? `${prefix}.${k}` : k));
  return out;
};
const HE = flatten((he as { geometry4: { concepts: unknown } }).geometry4.concepts);
const EN = flatten((en as { geometry4: { concepts: unknown } }).geometry4.concepts);
const placeholders = (text: string): string[] => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();
const full = (key: string): string => key;

describe('Concepts copy: parity and hygiene', () => {
  it('he and en have exactly the same keys and the same placeholders', () => {
    expect(Object.keys(HE).sort()).toEqual(Object.keys(EN).sort());
    for (const key of Object.keys(HE)) expect(placeholders(HE[key]), key).toEqual(placeholders(EN[key]));
  });

  it('has the registry keys and no empty or placeholder text', () => {
    for (const key of ['title', 'gameName', 'intro', 'prompt', 'lessonName', 'lessonDescription', 'practiceName', 'practiceDescription', 'difficulty.basic', 'difficulty.intermediate', 'difficulty.advanced']) {
      expect(HE[key], key).toBeTruthy();
      expect(EN[key], key).toBeTruthy();
    }
    for (const dict of [HE, EN]) for (const [key, value] of Object.entries(dict)) {
      expect(value.trim().length, key).toBeGreaterThan(0);
      expect(value, key).not.toMatch(/placeholder|TODO/i);
    }
  });

  it('never talks about exams or tests', () => {
    for (const value of Object.values(HE)) expect(value).not.toMatch(/מבחן|מתכוננ|הכנה ל/);
    for (const value of Object.values(EN)) expect(value).not.toMatch(/\bexams?\b|\btests?\b|prepar/i);
  });

  it('Hebrew uses the curriculum terms', () => {
    const text = Object.values(HE).join(' ');
    for (const term of ['נקודה', 'ישר', 'קטע', 'קרן', 'קודקוד', 'צלע', 'זווית ישרה', 'זווית חדה', 'זווית קהה', 'מקבילים', 'מאונכים', 'נחתכים', 'מצולע', 'אלכסון', 'היקף', 'שטח', 'משולש', 'מרובע', 'מחומש', 'משושה', 'משובע', 'מתומן', 'מלבן', 'ריבוע', 'שווה צלעות', 'שווה שוקיים', 'שונה צלעות', 'חד זוויות', 'ישר זווית', 'קהה זווית']) {
      expect(text, term).toContain(term);
    }
  });

  it('resolves in the running i18n instance for both languages (no raw keys)', async () => {
    for (const lng of ['he', 'en'] as const) {
      await i18n.changeLanguage(lng);
      for (const key of Object.keys(HE)) {
        const full = `geometry4.concepts.${key}`;
        expect(i18n.exists(full), full).toBe(true);
        const text = i18n.t(full, { count: 1, degrees: 1, name: 'A', seg: 'AB', side: 'AB', chosen: 'BC', vertex: 'B', arms: 'AB, BC', line: 'AB', current: 1, total: 2, sides: 1, length: 1, vertex2: 'C' });
        expect(text, full).not.toBe(full);
        expect(text).not.toMatch(/\{\{/);
      }
    }
    await i18n.changeLanguage('he');
  });
});

describe('Concepts copy: every key the generators can emit exists in both languages', () => {
  const keys = new Map<string, Set<string>>();
  const note = (kind: string, key: string | undefined, q: Geo4Question) => {
    if (!key) return;
    if (!keys.has(key)) keys.set(key, new Set());
    keys.get(key)!.add(`${kind}:${q.family}`);
  };
  const paramsByKey = new Map<string, Record<string, string | number>>();

  beforeAll(() => {
    for (const difficulty of ['basic', 'intermediate', 'advanced'] as const) {
      for (let seed = 1; seed <= 40; seed += 1) {
        for (const entry of generateConceptsQuestions({ difficulty, count: 20, seed })) {
          const q = entry.payload!;
          note('prompt', q.promptKey, q);
          if (q.promptParams) paramsByKey.set(q.promptKey, q.promptParams);
          note('note', q.noteKey, q);
          if (q.response.type === 'choice') for (const o of q.response.options) note('option', o.labelKey, q);
          if (q.response.type === 'match') for (const o of [...q.response.left, ...q.response.right]) note('item', o.labelKey, q);
          for (const value of [q.solution, ...wrongAnswers(q), '', '\u0000x']) {
            const result = q.evaluate(value);
            note('message', result.messageKey, q);
            if (result.messageParams) paramsByKey.set(result.messageKey, result.messageParams);
          }
        }
      }
    }
  });

  it('prompt, note, option and feedback keys all exist in Hebrew and English', () => {
    expect(keys.size).toBeGreaterThan(100);
    for (const key of keys.keys()) {
      const rel = key.replace('geometry4.concepts.', '');
      expect(HE[rel], `he ${key} (${[...keys.get(key)!].join(', ')})`).toBeTruthy();
      expect(EN[rel], `en ${key}`).toBeTruthy();
    }
  });

  it('every placeholder in an emitted prompt or message is supplied', () => {
    for (const [key, params] of paramsByKey) {
      const rel = key.replace('geometry4.concepts.', '');
      for (const name of placeholders(HE[rel])) expect(Object.keys(params), `${key} {{${name}}}`).toContain(name);
    }
    for (const key of keys.keys()) {
      const rel = key.replace('geometry4.concepts.', '');
      if (placeholders(HE[rel]).length > 0) expect(paramsByKey.has(key), `${key} has placeholders but no params`).toBe(true);
    }
  });

  it('the lesson has a definition, an example and a non-example for every library concept', () => {
    const ids = LIBRARY_SECTIONS.flatMap((s) => s.concepts);
    expect(ids).toHaveLength(19);
    for (const id of ids) {
      for (const key of [`concept.${id}.name`, `concept.${id}.def`, `lesson.c.${id}.example`, `lesson.c.${id}.non`]) {
        expect(HE[key], key).toBeTruthy();
        expect(EN[key], key).toBeTruthy();
      }
    }
    void full;
  });
});
