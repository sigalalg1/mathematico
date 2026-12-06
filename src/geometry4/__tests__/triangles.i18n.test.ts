import { describe, expect, it, vi } from 'vitest';
import he from '../../i18n/locales/he/fragments/geometry4.triangles.json';
import en from '../../i18n/locales/en/fragments/geometry4.triangles.json';
import { GEO4_DIFFICULTIES, decodeIds, type Geo4Question } from '../question';
import { ALL_CELLS, POSSIBLE_CELLS, cellKey } from '../units/triangles/tri';
import { evaluateGridTriangle, generateTrianglesQuestions, gridSolutionsFor } from '../units/triangles/questions';
import { encodeGridPoints } from '../question';

vi.setConfig({ testTimeout: 120_000 });

const flatten = (obj: unknown, prefix = ''): Record<string, string> =>
  Object.entries(obj as Record<string, unknown>).reduce<Record<string, string>>((acc, [k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    return typeof v === 'string' ? { ...acc, [key]: v } : { ...acc, ...flatten(v, key) };
  }, {});
const HE = flatten(he);
const EN = flatten(en);
const placeholders = (s: string) => [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();

describe('Triangles i18n', () => {
  it('has the same keys and placeholders in Hebrew and English, no empty strings', () => {
    expect(Object.keys(HE).sort()).toEqual(Object.keys(EN).sort());
    for (const key of Object.keys(EN)) {
      expect(EN[key].trim(), key).not.toBe('');
      expect(HE[key].trim(), key).not.toBe('');
      expect(placeholders(HE[key]), key).toEqual(placeholders(EN[key]));
      expect(EN[key]).not.toBe(key);
    }
  });

  it('has every required registry key', () => {
    for (const k of ['title', 'gameName', 'intro', 'prompt', 'lessonName', 'lessonDescription', 'practiceName', 'practiceDescription', 'difficulty.basic', 'difficulty.intermediate', 'difficulty.advanced']) {
      expect(EN[`geometry4.triangles.${k}`], k).toBeTruthy();
      expect(HE[`geometry4.triangles.${k}`], k).toBeTruthy();
    }
  });

  it('never mentions exams and uses the required Hebrew terms', () => {
    const he_all = Object.values(HE).join(' ');
    const en_all = Object.values(EN).join(' ');
    expect(he_all).not.toMatch(/מבחן|מתכוננ|הכנה/);
    expect(en_all).not.toMatch(/\bexams?\b|\btests?\b/i);
    for (const term of ['שווה צלעות', 'שווה שוקיים', 'שונה צלעות', 'חד זוויות', 'ישר זווית', 'קהה זווית', 'שוקיים', 'בסיס']) expect(he_all).toContain(term);
  });

  it('every key any generated question can emit exists in both languages', () => {
    const keys = new Set<string>();
    const probe = (q: Geo4Question) => {
      keys.add(q.promptKey);
      if (q.noteKey) keys.add(q.noteKey);
      const values = new Set<string>(['', q.solution, 'zzz', '0', '99']);
      const r = q.response;
      if (r.type === 'choice') for (const o of r.options) { values.add(o.id); if (o.labelKey) keys.add(o.labelKey); }
      if (r.type === 'count') for (let n = 0; n < 12; n += 1) values.add(String(n));
      if (q.scene) {
        const ids = [...q.scene.points.map((p) => p.id), ...(q.scene.segments ?? []).map((s) => s.id), ...(q.scene.polygons ?? []).map((p) => p.id), ...(q.scene.angles ?? []).map((a) => a.id)];
        for (const id of ids) values.add(id);
        values.add(ids.join(','));
        for (const id of decodeIds(q.solution)) values.add(id);
      }
      if (r.type === 'matrix') {
        const pairs = q.solution.split(',');
        values.add(pairs.slice(1).join(','));
        for (const sw of ['scalene/acute', 'isosceles/right', 'isosceles/obtuse', 'scalene/right', 'scalene/obtuse', 'isosceles/acute', 'equilateral/acute']) values.add(pairs.map((p) => p.replace(/:.*/, `:${sw}`)).join(','));
        for (let i = 0; i < pairs.length; i += 1) for (const sw of ['scalene/acute', 'isosceles/right', 'isosceles/obtuse', 'scalene/right', 'scalene/obtuse', 'isosceles/acute', 'equilateral/acute']) values.add(pairs.map((p, j) => (i === j ? p.replace(/:.*/, `:${sw}`) : p)).join(','));
      }
      for (const v of values) keys.add(q.evaluate(v).messageKey);
    };
    for (let seed = 1; seed <= 150; seed += 1) for (const d of GEO4_DIFFICULTIES) for (const e of generateTrianglesQuestions({ difficulty: d, count: 20, seed })) probe(e.payload!);
    // construction feedback for every kind of wrong triangle
    for (const target of [{ sides: 'isosceles' as const }, { angles: 'right' as const }]) for (const pts of gridSolutionsFor({}).filter((_, i) => i % 13 === 0)) keys.add(evaluateGridTriangle(encodeGridPoints(pts), target).messageKey);
    // keys that depend on the whole table of cells
    for (const c of ALL_CELLS) { keys.add(`geometry4.triangles.fb.combo.${cellKey(c)}`); keys.add(`geometry4.triangles.prompts.canExist.${cellKey(c)}`); keys.add(`geometry4.triangles.combo.${cellKey(c)}`); }
    for (const c of POSSIBLE_CELLS) { keys.add(`geometry4.triangles.prompts.match.${cellKey(c)}`); keys.add(`geometry4.triangles.fb.both.${cellKey(c)}`); keys.add(`geometry4.triangles.fb.match.is.${cellKey(c)}`); keys.add(`geometry4.triangles.fb.matrix.item.${cellKey(c)}`); }
    expect(keys.size).toBeGreaterThan(120);
    for (const key of keys) {
      expect(EN[key], `en ${key}`).toBeTruthy();
      expect(HE[key], `he ${key}`).toBeTruthy();
    }
  });
});
