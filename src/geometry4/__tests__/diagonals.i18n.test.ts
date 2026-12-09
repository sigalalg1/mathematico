import { describe, expect, it, vi } from 'vitest';
import he from '../../i18n/locales/he/fragments/geometry4.diagonals.json';
import en from '../../i18n/locales/en/fragments/geometry4.diagonals.json';
import heG4g from '../../i18n/locales/he/fragments/geometry4.g4g01.json';
import enG4g from '../../i18n/locales/en/fragments/geometry4.g4g01.json';
import { decodeIds, encodeIds, type Geo4Difficulty, type Geo4Question } from '../question';
import { segmentKey } from '../math';
import { generateDiagonalsQuestions } from '../units/diagonals/questions';
import { TRUE_FALSE_STATEMENTS } from '../units/diagonals/statements';

vi.setConfig({ testTimeout: 120_000 });

type Tree = { [key: string]: Tree | string };
const flatten = (tree: Tree, prefix = ''): Record<string, string> =>
  Object.entries(tree).reduce<Record<string, string>>((acc, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === 'string' ? { ...acc, [path]: value } : { ...acc, ...flatten(value, path) };
  }, {});

const HE = { ...flatten(he as Tree), ...flatten(heG4g as Tree) };
const EN = { ...flatten(en as Tree), ...flatten(enG4g as Tree) };
const placeholders = (text: string): string[] => [...new Set([...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]))].sort();

describe('diagonals i18n files', () => {
  it('have the same keys and the same placeholders in he and en', () => {
    expect(Object.keys(HE).sort()).toEqual(Object.keys(EN).sort());
    for (const key of Object.keys(EN)) expect(placeholders(HE[key]), key).toEqual(placeholders(EN[key]));
  });

  it('have no empty strings, no leftovers and no exam wording', () => {
    for (const [lang, dict] of [['he', HE], ['en', EN]] as const) {
      for (const [key, value] of Object.entries(dict)) {
        expect(value.trim().length, `${lang} ${key}`).toBeGreaterThan(0);
        expect(value, `${lang} ${key}`).not.toMatch(/placeholder|TODO|geometry4\./i);
        expect(value, `${lang} ${key}`).not.toMatch(/מבחן|מתכוננ|\bexam\b|\btest\b/i);
      }
    }
  });

  it('define the keys the activity registry requires', () => {
    for (const dict of [HE, EN]) {
      for (const key of ['title', 'gameName', 'intro', 'prompt', 'lessonName', 'lessonDescription', 'practiceName', 'practiceDescription', 'difficulty.basic', 'difficulty.intermediate', 'difficulty.advanced']) {
        expect(dict[`geometry4.diagonals.${key}`], key).toBeTruthy();
      }
    }
  });

  it('use the Hebrew terms of the spec', () => {
    expect(HE['geometry4.diagonals.title']).toBe('אלכסונים');
    expect(HE['geometry4.diagonals.q.identify']).toBe('איזה מהקטעים הוא אלכסון?');
    expect(HE['geometry4.diagonals.q.selectAll']).toBe('סמנו את כל האלכסונים המופיעים בשרטוט.');
    expect(HE['geometry4.diagonals.fb.selAll.missing']).toContain('מצאתם חלק מהאלכסונים');
    expect(HE['geometry4.diagonals.fb.draw.side']).toContain('אלכסון מחבר שני קודקודים שאינם סמוכים');
  });

  it('cover every true/false statement in both languages', () => {
    for (const s of TRUE_FALSE_STATEMENTS) for (const part of ['text', 'why']) {
      expect(HE[`geometry4.diagonals.tf.${s.id}.${part}`]).toBeTruthy();
      expect(EN[`geometry4.diagonals.tf.${s.id}.${part}`]).toBeTruthy();
    }
  });
});

describe('every key the generators can emit exists in both languages with its parameters supplied', () => {
  const needs: { key: string; params: Record<string, unknown> | undefined; where: string }[] = [];
  const note = (key: string | undefined, params: Record<string, unknown> | undefined, where: string) => {
    if (key) needs.push({ key, params, where });
  };

  const visit = (q: Geo4Question) => {
    note(q.promptKey, q.promptParams, `${q.family} prompt`);
    note(q.noteKey, undefined, `${q.family} note`);
    const values: string[] = [q.solution, '', '\u0000', '0', '99', 'A-A', 'A-Z'];
    const r = q.response;
    if (r.type === 'choice') {
      for (const o of r.options) {
        note(o.labelKey, undefined, `${q.family} option`);
        values.push(o.id);
      }
    } else if (r.type === 'count') {
      for (let n = 1; n <= 30; n += 1) values.push(String(n));
    } else {
      const ids = q.scene!.polygons?.[0]?.vertices ?? q.scene!.points.filter((p) => p.label && /^[A-Z]$/.test(p.label)).map((p) => p.id);
      const pairs: string[] = [];
      for (let i = 0; i < ids.length; i += 1) for (let j = i + 1; j < ids.length; j += 1) pairs.push(segmentKey(ids[i], ids[j]));
      const solution = decodeIds(q.solution);
      values.push(...pairs, ...(q.scene!.segments ?? []).map((s) => s.id), encodeIds(pairs), encodeIds(solution.slice(1)), encodeIds([...solution, pairs[0]]));
      for (const p of pairs) values.push(encodeIds([...solution, p]), encodeIds([p, pairs[pairs.length - 1]]));
    }
    for (const value of values) {
      const result = q.evaluate(value);
      note(result.messageKey, result.messageParams, `${q.family} message for "${value}"`);
    }
  };

  const levels: Geo4Difficulty[] = ['basic', 'intermediate', 'advanced'];
  for (let seed = 1; seed <= 150; seed += 1) {
    for (const difficulty of levels) for (const entry of generateDiagonalsQuestions({ difficulty, count: 20, seed })) visit(entry.payload!);
  }

  it('exist in he and en', () => {
    expect(needs.length).toBeGreaterThan(1000);
    for (const { key, where } of needs) {
      expect(HE[key], `he ${key} (${where})`).toBeTruthy();
      expect(EN[key], `en ${key} (${where})`).toBeTruthy();
    }
  });

  it('are given every {{parameter}} their text uses', () => {
    for (const { key, params, where } of needs) {
      for (const name of placeholders(EN[key])) expect(params ?? {}, `${key} needs {{${name}}} (${where})`).toHaveProperty(name);
    }
  });
});
