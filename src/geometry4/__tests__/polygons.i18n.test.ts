import { describe, expect, it, vi } from 'vitest';
import he from '../../i18n/locales/he/fragments/geometry4.polygons.json';
import en from '../../i18n/locales/en/fragments/geometry4.polygons.json';
import { decodeIds, encodeGridPoints, type Geo4Difficulty, type Geo4Question } from '../question';
import { FAMILIES, generatePolygonsQuestions } from '../units/polygons/questions';
import { CONSTRUCT_SPECS } from '../units/polygons/gridTasks';
import { STATEMENTS } from '../units/polygons/advanced';
import { GALLERY } from '../../components/geometry4/units/polygons/demoFigures';
import { validatePolygon } from '../math';

vi.setConfig({ testTimeout: 120_000 });

type Tree = { [key: string]: Tree | string };
const flatten = (tree: Tree, prefix = ''): Record<string, string> =>
  Object.entries(tree).reduce<Record<string, string>>((acc, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === 'string' ? { ...acc, [path]: value } : { ...acc, ...flatten(value, path) };
  }, {});

const HE = flatten(he as Tree);
const EN = flatten(en as Tree);
const placeholders = (text: string): string[] => [...new Set([...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]))].sort();

describe('polygons i18n files', () => {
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
        expect(dict[`geometry4.polygons.${key}`], key).toBeTruthy();
      }
    }
  });

  it('use the Hebrew polygon vocabulary of the spec', () => {
    for (const [n, name] of [[3, 'משולש'], [4, 'מרובע'], [5, 'מחומש'], [6, 'משושה'], [7, 'משובע'], [8, 'מתומן']] as const) expect(HE[`geometry4.polygons.names.n${n}`]).toBe(name);
    expect(HE['geometry4.polygons.demo.names.rectangle']).toBe('מלבן');
    expect(HE['geometry4.polygons.demo.names.square']).toBe('ריבוע');
  });
});

describe('every key the generators can emit exists in both languages with its parameters supplied', () => {
  const emitted = new Set<string>();
  const needs: { key: string; params: Record<string, unknown> | undefined; where: string }[] = [];
  const note = (key: string | undefined, params: Record<string, unknown> | undefined, where: string) => {
    if (!key) return;
    emitted.add(key);
    needs.push({ key, params, where });
  };

  const visit = (q: Geo4Question) => {
    note(q.promptKey, q.promptParams, `${q.family} prompt`);
    note(q.noteKey, undefined, `${q.family} note`);
    const evaluations = [q.evaluate(q.solution), q.evaluate('\u0000 x \u0000')];
    const r = q.response;
    if (r.type === 'choice') {
      for (const o of r.options) {
        note(o.labelKey, undefined, `${q.family} option`);
        evaluations.push(q.evaluate(o.id));
      }
    } else if (r.type === 'select') {
      for (const id of q.scene!.polygons?.map((p) => p.id) ?? []) evaluations.push(q.evaluate(id));
      for (const id of q.scene!.points.map((p) => p.id)) evaluations.push(q.evaluate(id));
      evaluations.push(q.evaluate(''), q.evaluate(decodeIds(q.solution).slice(1).join(',')));
    } else if (r.type === 'count') {
      evaluations.push(q.evaluate('0'), q.evaluate('99'));
    } else if (r.type === 'grid') {
      for (const pts of [
        [[0, 0], [1, 0]],
        [[0, 0], [2, 0], [2, 0], [0, 2]],
        [[0, 0], [2, 0], [4, 0], [4, 3]],
        [[0, 0], [3, 3], [3, 0], [0, 3]],
        [[0, 0], [4, 0], [2, 0], [2, 3]],
        [[0, 0], [4, 0], [4, 3], [0, 3]],
        [[0, 0], [4, 0], [4, 3], [2, 4], [0, 3]],
        [[0, 0], [4, 1], [3, 3], [0, 4]],
        [[0, 0], [4, 0], [1, 1], [0, 4]],
        [[0, 0], [3, 0], [4, 2], [1, 2]],
        [[0, 0], [4, 0], [4, 2], [1, 2]],
        [[0, 0], [5, 0], [5, 4], [0, 4], [0, 2]],
      ]) evaluations.push(q.evaluate(encodeGridPoints(pts.map(([x, y]) => ({ x, y })))));
      evaluations.push(q.evaluate('x'));
    }
    for (const e of evaluations) note(e.messageKey, e.messageParams, `${q.family} feedback`);
  };

  for (const level of ['basic', 'intermediate', 'advanced'] as Geo4Difficulty[]) {
    for (let seed = 1; seed <= 60; seed += 1) for (const t of generatePolygonsQuestions({ difficulty: level, count: 20, seed })) visit(t.payload!);
  }

  it('exist in he and en', () => {
    expect(needs.length).toBeGreaterThan(500);
    for (const { key, where } of needs) {
      expect(HE[key], `${where}: ${key} (he)`).toBeTruthy();
      expect(EN[key], `${where}: ${key} (en)`).toBeTruthy();
    }
  });

  it('are given every placeholder their text uses', () => {
    for (const { key, params, where } of needs) {
      for (const name of placeholders(EN[key])) expect(params && name in params, `${where}: ${key} needs {{${name}}}`).toBe(true);
    }
  });

  it('cover every family of the unit and every dynamic key family', () => {
    expect(FAMILIES.length).toBeGreaterThanOrEqual(20);
    for (let n = 3; n <= 8; n += 1) {
      for (const key of [`names.n${n}`, `fb.name.n${n}`, `q.nameToSides.n${n}`, `q.nameToVertices.n${n}`]) expect(EN[`geometry4.polygons.${key}`], key).toBeTruthy();
    }
    for (let n = 3; n <= 7; n += 1) expect(EN[`geometry4.polygons.q.selectType.n${n}`]).toBeTruthy();
    for (let n = 4; n <= 7; n += 1) for (const key of [`q.constructNGon.n${n}`, `q.claim.n${n}`]) expect(EN[`geometry4.polygons.${key}`]).toBeTruthy();
    for (let n = 4; n <= 6; n += 1) expect(EN[`geometry4.polygons.q.complete.n${n}`]).toBeTruthy();
    for (const spec of CONSTRUCT_SPECS) expect(EN[`geometry4.polygons.q.construct.${spec.id}`], spec.id).toBeTruthy();
    for (const s of STATEMENTS) for (const part of ['wrong', 'ok', 'd1', 'd2', 'why']) expect(EN[`geometry4.polygons.statements.${s.id}.${part}`], `${s.id}.${part}`).toBeTruthy();
    for (const kind of ['square', 'rectangle', 'rhombus', 'parallelogram', 'trapezoid', 'kite']) expect(EN[`geometry4.polygons.fb.quad.${kind}`]).toBeTruthy();
    for (const id of Object.keys(GALLERY)) expect(EN[`geometry4.polygons.demo.card.${id}`], id).toBeTruthy();
  });
});

describe('lesson gallery figures', () => {
  it('polygons in the gallery are valid and non-polygons are not', () => {
    for (const [id, { fig }] of Object.entries(GALLERY)) {
      if (fig.kind === 'polygon') {
        expect(validatePolygon(fig.pts).ok, id).toBe(true);
        expect(fig.n).toBe(fig.pts.length);
      } else if (fig.kind === 'crossing') {
        expect(validatePolygon(fig.pts).ok, id).toBe(false);
      }
    }
    expect(['regular', 'irregular', 'dent', 'narrow', 'tilted', 'lopsided'].every((id) => GALLERY[id as keyof typeof GALLERY].fig.kind === 'polygon')).toBe(true);
    const dent = GALLERY.dent.fig;
    expect(dent.kind === 'polygon' && dent.convex).toBe(false);
  });
});
