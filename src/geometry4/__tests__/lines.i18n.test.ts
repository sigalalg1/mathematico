import { describe, expect, it, vi } from 'vitest';
import en from '../../i18n/locales/en/fragments/geometry4.lines.json';
import he from '../../i18n/locales/he/fragments/geometry4.lines.json';
import { generateLinesQuestions, FAMILIES } from '../units/lines/questions';
import { encodeGridPoints, type Geo4Difficulty, type Geo4Question } from '../question';
import { ALL_GRID_POINTS } from '../units/lines/figures';

vi.setConfig({ testTimeout: 120_000 });

type Tree = { [key: string]: string | Tree };
const flatten = (tree: Tree, prefix = ''): Record<string, string> =>
  Object.entries(tree).reduce<Record<string, string>>((acc, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') acc[path] = value;
    else Object.assign(acc, flatten(value, path));
    return acc;
  }, {});

/** A rectangle, a parallelogram, a trapezoid, a right trapezoid and a kite-like quadrilateral. */
const FIXED_QUADS = [
  [{ x: 1, y: 1 }, { x: 5, y: 1 }, { x: 5, y: 4 }, { x: 1, y: 4 }],
  [{ x: 1, y: 1 }, { x: 5, y: 1 }, { x: 7, y: 4 }, { x: 3, y: 4 }],
  [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 5, y: 3 }, { x: 2, y: 3 }],
  [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 3, y: 3 }, { x: 0, y: 3 }],
  [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }, { x: 1, y: 4 }],
  [{ x: 0, y: 0 }, { x: 4, y: 1 }, { x: 5, y: 4 }, { x: 1, y: 3 }],
];

const EN = flatten(en as Tree);
const HE = flatten(he as Tree);
const placeholders = (text: string) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();

describe('Lines unit i18n', () => {
  it('has the required keys in both languages under geometry4.lines', () => {
    for (const key of ['title', 'gameName', 'intro', 'prompt', 'lessonName', 'lessonDescription', 'practiceName', 'practiceDescription', 'difficulty.basic', 'difficulty.intermediate', 'difficulty.advanced']) {
      expect(EN[`geometry4.lines.${key}`], key).toBeTruthy();
      expect(HE[`geometry4.lines.${key}`], key).toBeTruthy();
    }
    expect(Object.keys(en)).toEqual(['geometry4']);
    expect(Object.keys((en as Tree).geometry4 as Tree)).toEqual(['lines']);
  });

  it('English and Hebrew have identical key sets and identical placeholders; nothing is empty', () => {
    expect(Object.keys(HE).sort()).toEqual(Object.keys(EN).sort());
    for (const key of Object.keys(EN)) {
      expect(EN[key].trim().length, key).toBeGreaterThan(0);
      expect(HE[key].trim().length, key).toBeGreaterThan(0);
      expect(placeholders(HE[key]), key).toEqual(placeholders(EN[key]));
      expect(EN[key], key).not.toMatch(/placeholder|TODO/i);
    }
  });

  it('Hebrew copy is Hebrew, never mentions exams, and English copy never mentions exams', () => {
    for (const [key, text] of Object.entries(HE)) {
      expect(text, key).toMatch(/[֐-׿]/);
      expect(text, key).not.toMatch(/מבחן|הכנה למבחן/);
    }
    for (const [key, text] of Object.entries(EN)) expect(text, key).not.toMatch(/\b(exam|test)\b/i);
  });

  it('uses the spec terminology in Hebrew', () => {
    const joined = Object.values(HE).join(' ');
    for (const word of ['מקבילים', 'מאונכים', 'זווית ישרה', 'קטע', 'צלע']) expect(joined).toContain(word);
  });

  it('every prompt, note, option label and feedback key a question can emit exists in both languages, and prompt placeholders are supplied', () => {
    const levels: Geo4Difficulty[] = ['basic', 'intermediate', 'advanced'];
    const emitted = new Set<string>();
    const note = (q: Geo4Question, text: string) => {
      emitted.add(text);
      void q;
    };
    const seenFamily = new Map<string, number>();
    for (const seed of Array.from({ length: 60 }, (_, i) => i + 1)) {
      for (const difficulty of levels) {
        for (const entry of generateLinesQuestions({ difficulty, count: 20, seed })) {
          const q = entry.payload!;
          note(q, q.promptKey);
          if (q.noteKey) note(q, q.noteKey);
          const need = placeholders(EN[q.promptKey]);
          for (const p of need) expect(q.promptParams?.[p], `${q.promptKey} needs ${p}`).toBeDefined();
          if (q.response.type === 'choice') for (const o of q.response.options) if (o.labelKey) note(q, o.labelKey);
          const probe = (value: string) => emitted.add(q.evaluate(value).messageKey);
          probe(q.solution);
          probe('');
          probe('x');
          if (q.response.type === 'choice') q.response.options.forEach((o) => probe(o.id));
          if (q.response.type === 'count') ['0', '1', '2', '3', '50'].forEach(probe);
          if (q.response.type === 'select') {
            const ids = [...(q.scene!.segments ?? []).map((s) => s.id)];
            ids.forEach((id) => probe(id));
            probe(ids.join(','));
            ids.forEach((id) => probe(`${q.solution},${id}`));
            ids.forEach((id) => probe(q.solution.split(',').filter((x) => x !== id).join(',')));
            for (let i = 0; i < ids.length; i += 1) for (let j = i + 1; j < ids.length; j += 1) probe(`${ids[i]},${ids[j]}`);
          }
          if (q.response.type === 'grid') {
            const n = q.response.maxPoints;
            const seen = seenFamily.get(q.family) ?? 0;
            seenFamily.set(q.family, seen + 1);
            if (seen < 6) {
              if (n === 1) for (const p of ALL_GRID_POINTS) probe(encodeGridPoints([p]));
              else if (n === 2) for (const p of ALL_GRID_POINTS) for (const r of ALL_GRID_POINTS) probe(encodeGridPoints([p, r]));
              else for (const quad of FIXED_QUADS) probe(encodeGridPoints(quad));
              if (n === 4) for (let i = 0; i < 4000; i += 1) probe(encodeGridPoints(Array.from({ length: n }, (_, k) => ALL_GRID_POINTS[(i * (k + 3) * 7 + k * 11 + i * i) % ALL_GRID_POINTS.length])));
            }
          }
        }
      }
    }
    expect(emitted.size).toBeGreaterThan(80);
    for (const key of emitted) {
      expect(EN[key], `en ${key}`).toBeTruthy();
      expect(HE[key], `he ${key}`).toBeTruthy();
    }
    // every build explanation and every drawing explanation was reached
    for (const key of ['fb.build.needParallel', 'fb.build.noPerpAllowed', 'fb.draw.sameLine', 'fb.draw.missesPoint', 'fb.complete.badShape', 'fb.complete.badPoint', 'fb.all.parallel.self']) {
      expect(emitted.has(`geometry4.lines.${key}`), key).toBe(true);
    }
  });

  it('every feedback and prompt key in the file is used by some family (no dead copy)', () => {
    const used = new Set<string>();
    for (const seed of Array.from({ length: 40 }, (_, i) => i + 1)) {
      for (const difficulty of ['basic', 'intermediate', 'advanced'] as const) {
        for (const entry of generateLinesQuestions({ difficulty, count: 20, seed })) {
          const q = entry.payload!;
          used.add(q.promptKey);
          if (q.noteKey) used.add(q.noteKey);
        }
      }
    }
    for (const key of Object.keys(EN).filter((k) => k.startsWith('geometry4.lines.q.'))) expect(used.has(key), key).toBe(true);
    expect(FAMILIES.length).toBeGreaterThanOrEqual(19);
  });
});
