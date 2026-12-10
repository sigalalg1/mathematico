import { describe, expect, it, vi } from 'vitest';
import he from '../../i18n/locales/he/fragments/geometry4.g4g02.json';
import en from '../../i18n/locales/en/fragments/geometry4.g4g02.json';
import heCommon from '../../i18n/locales/he/fragments/geometry4.common.json';
import enCommon from '../../i18n/locales/en/fragments/geometry4.common.json';
import hePolygons from '../../i18n/locales/he/fragments/geometry4.polygons.json';
import enPolygons from '../../i18n/locales/en/fragments/geometry4.polygons.json';
import { encodeGridPoints, encodeIds, type Geo4Difficulty, type Geo4Question } from '../question';
import { generateQuadrilateralsQuestions } from '../units/quadrilaterals/questions';
import { STATEMENTS } from '../units/quadrilaterals/recognition';
import { BUILD_SPECS } from '../units/quadrilaterals/construct';
import { COMPOSE_SPECS, composeEvaluator } from '../units/quadrilaterals/compose';

vi.setConfig({ testTimeout: 180_000 });

type Tree = { [key: string]: Tree | string };
const flatten = (tree: Tree, prefix = ''): Record<string, string> =>
  Object.entries(tree).reduce<Record<string, string>>((acc, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === 'string' ? { ...acc, [path]: value } : { ...acc, ...flatten(value, path) };
  }, {});

// the shared grid-shape checker (reused from the polygons unit) speaks through its own namespace
const HE = { ...flatten(heCommon as Tree), ...flatten(hePolygons as Tree), ...flatten(he as Tree) };
const EN = { ...flatten(enCommon as Tree), ...flatten(enPolygons as Tree), ...flatten(en as Tree) };
const OWN = (dict: Record<string, string>) => Object.fromEntries(Object.entries(dict).filter(([k]) => k.startsWith('geometry4.quadrilaterals.')));
const placeholders = (text: string): string[] => [...new Set([...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]))].sort();

describe('quadrilaterals i18n files', () => {
  it('have the same keys and the same placeholders in he and en', () => {
    const h = flatten(he as Tree);
    const e = flatten(en as Tree);
    expect(Object.keys(h).sort()).toEqual(Object.keys(e).sort());
    for (const key of Object.keys(e)) expect(placeholders(h[key]), key).toEqual(placeholders(e[key]));
  });

  it('have no empty strings, no leftovers, no exam wording', () => {
    for (const [lang, dict] of [['he', flatten(he as Tree)], ['en', flatten(en as Tree)]] as const) {
      for (const [key, value] of Object.entries(dict)) {
        expect(value.trim().length, `${lang} ${key}`).toBeGreaterThan(0);
        expect(value, `${lang} ${key}`).not.toMatch(/placeholder|TODO|geometry4\./i);
        expect(value, `${lang} ${key}`).not.toMatch(/מבחן|\bexam\b|\btest\b/i);
      }
    }
  });

  it('define the keys the activity registry requires', () => {
    for (const dict of [HE, EN]) {
      for (const key of ['title', 'gameName', 'intro', 'prompt', 'lessonName', 'lessonDescription', 'practiceName', 'practiceDescription', 'difficulty.basic', 'difficulty.intermediate', 'difficulty.advanced']) {
        expect(dict[`geometry4.quadrilaterals.${key}`], key).toBeTruthy();
      }
    }
  });

  it('state the trapezoid convention explicitly in the UI help (exactly one pair of parallel sides), in both languages', () => {
    expect(EN['geometry4.quadrilaterals.note.trapezoid']).toMatch(/exactly one pair of parallel sides/);
    expect(EN['geometry4.quadrilaterals.lesson.trapezoid.body']).toMatch(/exactly one pair of parallel sides/);
    expect(HE['geometry4.quadrilaterals.note.trapezoid']).toMatch(/בדיוק זוג אחד של צלעות מקבילות/);
    expect(HE['geometry4.quadrilaterals.lesson.trapezoid.body']).toMatch(/בדיוק זוג אחד של צלעות מקבילות/);
  });

  it('cover every statement, build task and compose goal in both languages', () => {
    for (const dict of [HE, EN]) {
      for (const s of STATEMENTS) for (const part of ['text', 'why']) expect(dict[`geometry4.quadrilaterals.st.${s.id}.${part}`], s.id).toBeTruthy();
      for (const spec of BUILD_SPECS) {
        expect(dict[`geometry4.quadrilaterals.q.build.${spec.id}`], spec.id).toBeTruthy();
        expect(dict[`geometry4.quadrilaterals.fb.build.ok.${spec.id}`], spec.id).toBeTruthy();
      }
      for (const spec of COMPOSE_SPECS) expect(dict[`geometry4.quadrilaterals.goals.${spec.goal}`], spec.goal).toBeTruthy();
      for (let state = 0; state <= 6; state += 1) expect(dict[`geometry4.quadrilaterals.board.state.${state}`]).toBeTruthy();
    }
  });
});

describe('every key the generators can emit exists in both languages with its parameters supplied', () => {
  const needs: { key: string; params: Record<string, unknown> | undefined; where: string }[] = [];
  const note = (key: string | undefined, params: Record<string, unknown> | undefined, where: string) => {
    if (!key) return;
    needs.push({ key, params, where });
    // names passed as `i18n:<key>` must exist too
    for (const value of Object.values(params ?? {})) if (typeof value === 'string' && value.startsWith('i18n:')) needs.push({ key: value.slice(5), params: undefined, where: `${where} (parameter)` });
  };

  const visit = (q: Geo4Question) => {
    note(q.promptKey, q.promptParams, `${q.family} prompt`);
    note(q.noteKey, undefined, `${q.family} note`);
    const values: string[] = [q.solution, '', '\u0000', '0', '99'];
    const r = q.response;
    if (r.type === 'choice') {
      for (const o of r.options) {
        note(o.labelKey, undefined, `${q.family} option`);
        values.push(o.id);
      }
    } else if (r.type === 'count') {
      for (let n = 0; n <= 12; n += 1) values.push(String(n));
    } else if (r.type === 'select') {
      const ids = [...(q.scene!.polygons ?? []).map((p) => p.id), ...(q.scene!.segments ?? []).map((s) => s.id), ...q.scene!.points.filter((p) => p.dot !== false).map((p) => p.id)];
      for (const id of ids) values.push(id, encodeIds([id]));
      for (let i = 0; i < ids.length; i += 1) for (let j = i + 1; j < ids.length; j += 1) values.push(encodeIds([ids[i], ids[j]]));
      values.push(encodeIds(ids));
    } else if (r.type === 'grid') {
      for (let x = 0; x <= 8; x += 3) for (let y = 0; y <= 8; y += 3) {
        for (let dx = 1; dx <= 4; dx += 1) for (let dy = 1; dy <= 4; dy += 1) values.push(encodeGridPoints([{ x, y }, { x: (x + dx) % 9, y: (y + dy) % 9 }]));
      }
      for (let x = 0; x <= 8; x += 1) for (let y = 0; y <= 8; y += 1) values.push(encodeGridPoints([{ x, y }]));
      for (let x = 0; x <= 8; x += 1) for (let y = 0; y <= 8; y += 3) {
        values.push(encodeGridPoints([{ x, y }]), encodeGridPoints([{ x, y }, { x: (x + 3) % 9, y: (y + 4) % 9 }]));
        values.push(encodeGridPoints([{ x, y }, { x: (x + 2) % 9, y }, { x: (x + 2) % 9, y: (y + 3) % 9 }, { x, y: (y + 3) % 9 }]));
        values.push(encodeGridPoints([{ x, y }, { x: (x + 2) % 9, y }, { x: (x + 2) % 9, y: (y + 2) % 9 }, { x, y: (y + 2) % 9 }]));
        values.push(encodeGridPoints([{ x, y }, { x: (x + 2) % 9, y: (y + 3) % 9 }, { x: (x + 2) % 9, y }, { x, y: (y + 3) % 9 }]));
        values.push(encodeGridPoints([{ x, y }, { x: (x + 1) % 9, y: (y + 1) % 9 }, { x: (x + 4) % 9, y: (y + 1) % 9 }, { x: (x + 2) % 9, y: (y + 5) % 9 }]));
      }
    } else if (r.type === 'compose') {
      values.push('0,0,0', '0,0,0;0,0,1', '0,0,0;3,3,2', '0,0,0;1,0,1', '0,0,0;0,0,2;1,0,0', '0,0,0;0,0,2;2,0,0', '0,0,0;0,0,2;1,1,0;1,1,2', '0,0,0;0,0,2;1,0,0;1,0,2', '0,0,1;0,0,3;1,0,1;1,0,3', '0,0,0;0,0,2;1,0,1', '0,0,0;1,0,0;2,0,0;3,0,0', '0,0,0;0,0,2;1,0,0;2,0,0', '0,0,0;0,0,2;1,0,3;1,0,1', '0,0,0;1,0,1;1,0,3;0,1,0', '0,0,0;1,0,0;0,1,0;1,1,0');
      for (let a = 0; a < 4; a += 1) for (let b = 0; b < 4; b += 1) for (let c = 0; c < 4; c += 1) values.push(`0,0,${a};1,0,${b};2,0,${c}`, `0,0,${a};0,0,${(a + 2) % 4};1,0,${b};1,0,${c}`);
    }
    for (const value of values) {
      const result = q.evaluate(value);
      note(result.messageKey, result.messageParams, `${q.family} message for "${value}"`);
    }
  };

  // every set of 2-4 pieces on the middle 2x2 cells, through each task's evaluator (reaches the rarer messages, e.g. "not four corners")
  const cells = [0, 1].flatMap((x) => [0, 1].flatMap((y) => [0, 1, 2, 3].map((o) => `${x},${y},${o}`)));
  const subsets: string[][] = [];
  const pick = (from: number, chosen: string[]) => {
    if (chosen.length >= 2) subsets.push([...chosen]);
    if (chosen.length === 4) return;
    for (let i = from; i < cells.length; i += 1) pick(i + 1, [...chosen, cells[i]]);
  };
  pick(0, []);
  for (const spec of COMPOSE_SPECS) {
    const evaluate = composeEvaluator(spec);
    for (const set of subsets) {
      const result = evaluate(set.join(';'));
      note(result.messageKey, result.messageParams, `compose sweep ${spec.goal}/${spec.n} "${set.join(';')}"`);
    }
  }

  const levels: Geo4Difficulty[] = ['basic', 'intermediate', 'advanced'];
  for (let seed = 1; seed <= 120; seed += 1) {
    for (const difficulty of levels) for (const entry of generateQuadrilateralsQuestions({ difficulty, count: 20, seed })) visit(entry.payload!);
  }

  it('exist in he and en', () => {
    expect(needs.length).toBeGreaterThan(5000);
    const unique = new Map(needs.map((n) => [n.key, n.where]));
    for (const [key, where] of unique) {
      expect(HE[key], `he ${key} (${where})`).toBeTruthy();
      expect(EN[key], `en ${key} (${where})`).toBeTruthy();
    }
    // nothing leaks out of the unit's own namespace except the shared names
    for (const key of unique.keys()) expect(key.startsWith('geometry4.quadrilaterals.') || key.startsWith('geometry4.names.') || key.startsWith('geometry4.polygons.fb.grid.'), key).toBe(true);
  });

  it('are given every {{parameter}} their text uses', () => {
    for (const { key, params, where } of needs) {
      for (const name of placeholders(EN[key])) expect(params ?? {}, `${key} needs {{${name}}} (${where})`).toHaveProperty(name);
    }
  });

  it('every own key is used by some question or lesson (no dead copy)', () => {
    // keys reachable only through the lesson or the board components are listed here
    const lessonOrBoard = /^geometry4\.quadrilaterals\.(lesson|demo|board)\./;
    const used = new Set(needs.map((n) => n.key));
    const dead = Object.keys(OWN(EN)).filter((k) => !used.has(k) && !lessonOrBoard.test(k) && !/\.(title|gameName|intro|prompt|lessonName|lessonDescription|practiceName|practiceDescription)$/.test(k) && !k.startsWith('geometry4.quadrilaterals.difficulty.'));
    expect(dead).toEqual([]);
  });
});
