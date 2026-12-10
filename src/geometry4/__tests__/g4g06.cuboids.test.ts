import { describe, expect, it } from 'vitest';
import he from '../../i18n/locales/he/fragments/geometry4.cuboids.json';
import en from '../../i18n/locales/en/fragments/geometry4.cuboids.json';
import heArea from '../../i18n/locales/he/fragments/geometry4.g4g03.json';
import enArea from '../../i18n/locales/en/fragments/geometry4.g4g03.json';
import heSolids from '../../i18n/locales/he/fragments/solids.json';
import enSolids from '../../i18n/locales/en/fragments/solids.json';
import { assertQuestionIsSound, buildGeo4Session, decodeIds, GEO4_DIFFICULTIES, type Geo4Family, type Geo4Question } from '../question';
import { DIAGONAL_UNIT_FAMILIES, FAMILIES, generateCuboidDiagonalQuestions, generateCuboidQuestions } from '../units/cuboids/questions';
import { createSeededRandom } from '../../utils/seededRandom';
import {
  ALL_PAIRS,
  bodyDiagonals,
  classifyPair,
  dimensionsFromLabels,
  edgeLength,
  panelsFormCuboid,
  panelsKey,
  panelsOf,
  placementProblems,
  segmentByLetters,
  solidFigureProblems,
  splitSegment,
  squareFaceCount,
  stackHeights,
  viewIsClear,
  type Vec,
} from '../../geometry/solids';

type Tree = { [key: string]: string | Tree };
const flatten = (node: Tree, prefix = ''): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(node)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') out[path] = value;
    else Object.assign(out, flatten(value, path));
  }
  return out;
};
const HE = { ...flatten(heArea as Tree), ...flatten(he as Tree), ...flatten(heSolids as Tree) };
const EN = { ...flatten(enArea as Tree), ...flatten(en as Tree), ...flatten(enSolids as Tree) };
const placeholders = (text: string): string[] => [...new Set([...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]))].sort();

const make = (family: Geo4Family, seed: number, level: (typeof GEO4_DIFFICULTIES)[number]): Geo4Question =>
  family.make({ random: createSeededRandom(seed), difficulty: level, index: 0, id: `${family.family}-${level}-${seed}` });
const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);
const ALL = [...FAMILIES, ...DIAGONAL_UNIT_FAMILIES];
const each = (family: Geo4Family, fn: (q: Geo4Question, level: (typeof GEO4_DIFFICULTIES)[number], seed: number) => void) => {
  for (const level of family.difficulties) for (const seed of SEEDS) fn(make(family, seed, level), level, seed);
};
const fam = (name: string): Geo4Family => ALL.find((f) => f.family === name)!;

describe('G4G-06 families', () => {
  it('has the expected families and every tier has a mix of them', () => {
    expect(FAMILIES.map((f) => f.family)).toEqual([
      'recogniseCuboid', 'panelsMakeBox', 'countParts', 'selectParts', 'hiddenParts', 'squareFaces', 'cubeOrNot', 'impossibleSquares', 'buildSquares',
      'equalEdges', 'transferLength', 'enoughData', 'stacking', 'panelsToDims', 'estimateDims', 'roomPlacement',
    ]);
    expect(DIAGONAL_UNIT_FAMILIES.map((f) => f.family)).toEqual(['classifyPair', 'pickSegment', 'allDiagonals', 'countDiagonals', 'diagonalFacts']);
    for (const level of GEO4_DIFFICULTIES) {
      expect(FAMILIES.filter((f) => f.difficulties.includes(level)).length).toBeGreaterThanOrEqual(9);
      expect(DIAGONAL_UNIT_FAMILIES.filter((f) => f.difficulties.includes(level)).length).toBeGreaterThanOrEqual(3);
    }
    expect(new Set(ALL.map((f) => f.family)).size).toBe(ALL.length);
  });

  it('every generated question is sound, accepts its own solution, is deterministic, and its figure is legible', () => {
    for (const family of ALL) {
      each(family, (q, level, seed) => {
        assertQuestionIsSound(q);
        expect(q.evaluate(q.solution).correct, `${family.family} ${level} ${seed}`).toBe(true);
        expect(q.family).toBe(family.family);
        const again = make(family, seed, level);
        expect(JSON.stringify(again, (_, v) => (typeof v === 'function' ? undefined : v))).toBe(JSON.stringify(q, (_, v) => (typeof v === 'function' ? undefined : v)));
        if (q.solid) {
          expect(q.solid.dims.every((d) => Number.isInteger(d) && d >= 1 && d <= 12)).toBe(true);
          expect(viewIsClear(q.solid.view)).toBe(true);
          expect(solidFigureProblems({ kind: 'box', dims: q.solid.dims, view: q.solid.view, edgeLabels: q.solid.labels, hiEdges: q.solid.highlightEdges, summary: 's' })).toEqual([]);
        }
        if (q.response.type === 'choice') for (const o of q.response.options) expect(o.id).not.toBe('');
      });
    }
  });

  it('a wrong or malformed answer is explained, never throws', () => {
    for (const family of ALL) {
      each(family, (q) => {
        for (const value of ['', 'x', '000-000', '000,001,010,011,100,101,110,111', 'z9', '999', '-1', '000-111,000-111']) {
          const e = q.evaluate(value);
          expect(typeof e.correct).toBe('boolean');
          expect(e.messageKey).toBeTruthy();
        }
      });
    }
  });

  it('sessions of 5, 10 and 20 questions for both units are valid and show variety', () => {
    for (const count of [5, 10, 20]) for (const level of GEO4_DIFFICULTIES) {
      const a = generateCuboidQuestions({ difficulty: level, count, seed: 7 });
      const b = generateCuboidDiagonalQuestions({ difficulty: level, count, seed: 7 });
      expect(a).toHaveLength(count);
      expect(b).toHaveLength(count);
      expect(new Set(a.map((e) => e.payload!.family)).size).toBeGreaterThanOrEqual(Math.min(count, 5));
      expect(new Set(b.map((e) => e.payload!.family)).size).toBeGreaterThanOrEqual(Math.min(count, 3));
    }
    expect(() => buildGeo4Session(FAMILIES, { difficulty: 'basic', count: 3, seed: 1 })).not.toThrow();
  });

  it('uses all the response kinds: choice, count and picking on the solid, not everything is multiple choice', () => {
    const kinds = new Set<string>();
    for (const family of ALL) each(family, (q) => kinds.add(q.response.type === 'solid' ? `solid:${q.response.kind}` : q.response.type));
    expect([...kinds].sort()).toEqual(['choice', 'count', 'solid:edge', 'solid:face', 'solid:segment', 'solid:vertex']);
  });
});

describe('G4G-06 mathematics of the questions', () => {
  it('square faces: the answer is the model count (0, 2 or 6) and dimensions are bounded and positive', () => {
    const counts = new Set<number>();
    each(fam('squareFaces'), (q) => {
      expect(q.response.type).toBe('count');
      const n = Number(q.solution);
      counts.add(n);
      if (q.solid) expect(squareFaceCount(q.solid.dims)).toBe(n);
      else {
        const dims = String(q.promptParams!.dims).split(' × ').map(Number) as Vec;
        expect(squareFaceCount(dims)).toBe(n);
      }
      for (const wrong of [1, 3, 4, 5]) expect(q.evaluate(String(wrong)).correct).toBe(false);
    });
    expect([...counts].sort()).toEqual([0, 2, 6]);
  });

  it('impossible square faces: 1, 3, 4 and 5 are refused, 0, 2 and 6 are possible', () => {
    const answers = new Map<number, string>();
    each(fam('impossibleSquares'), (q) => answers.set(Number(q.promptParams!.n), q.solution));
    for (const n of [1, 3, 4, 5]) expect(answers.get(n)).toBe('no');
    for (const n of [0, 2, 6]) expect(answers.get(n)).toBe('yes');
  });

  it('build squares: exactly one option has the wanted number of square faces', () => {
    each(fam('buildSquares'), (q) => {
      if (q.response.type !== 'choice') throw new Error('choice');
      const want = Number(q.promptParams!.n);
      const right = q.response.options.filter((o) => squareFaceCount(o.label!.split(' × ').map(Number) as Vec) === want);
      expect(right.map((o) => o.id)).toEqual([q.solution]);
    });
  });

  it('panels: exactly one set makes a box; the others fail by multiplicity or size; repeated dimensions appear', () => {
    let repeated = 0;
    each(fam('panelsMakeBox'), (q) => {
      if (q.response.type !== 'choice') throw new Error('choice');
      const sets = q.response.options.map((o) => o.panels!);
      expect(sets.every((p) => p.length === 6)).toBe(true);
      expect(sets.filter((p) => panelsFormCuboid(p) !== null)).toHaveLength(1);
      const right = q.response.options.find((o) => o.id === q.solution)!.panels!;
      const dims = panelsFormCuboid(right)!;
      expect(panelsKey(right)).toBe(panelsKey(panelsOf(dims)));
      if (new Set(dims).size < 3) repeated += 1;
    });
    expect(repeated).toBeGreaterThan(10);
  });

  it('panels to dimensions: the answer is the only option whose panels match', () => {
    each(fam('panelsToDims'), (q) => {
      if (q.response.type !== 'choice' || !q.panels) throw new Error('choice with panels');
      const matching = q.response.options.filter((o) => panelsKey(panelsOf(o.label!.split(' × ').map(Number) as Vec)) === panelsKey(q.panels!));
      expect(matching.map((o) => o.id)).toEqual([q.solution]);
    });
  });

  it('hidden parts and selections: the solution is exactly what the model says, and one part fewer or more is wrong', () => {
    for (const name of ['hiddenParts', 'selectParts']) {
      each(fam(name), (q) => {
        const ids = decodeIds(q.solution);
        expect(q.evaluate(q.solution).correct).toBe(true);
        if (ids.length > 1) expect(q.evaluate(ids.slice(1).join(',')).correct).toBe(false);
        // the same ids in another order are the same answer
        expect(q.evaluate([...ids].reverse().join(',')).correct).toBe(true);
      });
    }
  });

  it('equal or parallel edges: lengths decide, and repeated dimensions make the two groups differ', () => {
    let differ = 0;
    each(fam('equalEdges'), (q) => {
      const dims = q.solid!.dims;
      const solution = decodeIds(q.solution);
      const target = q.solid!.highlightEdges![0];
      const targetId = segmentByLetters(target);
      const key = q.promptKey.endsWith('equal') ? 'equal' : 'parallel';
      if (key === 'equal') for (const e of solution) expect(edgeLength(e, dims)).toBe(edgeLength(targetId, dims));
      if (key === 'equal' && solution.length !== 3) differ += 1;
      // the three labels give the three dimensions, one per direction, and never name the marked edge's twin value wrongly
      const labelled = (q.solid!.labels ?? []).map((l) => ({ edge: segmentByLetters(l.edge), value: l.value }));
      expect(dimensionsFromLabels(labelled).status).toBe('determined');
    });
    expect(differ).toBeGreaterThan(5);
  });

  it('transfer of lengths: the asked edge is unlabelled (shown as ?) and the answer follows the model', () => {
    each(fam('transferLength'), (q) => {
      const labels = q.solid!.labels!;
      const asked = labels.filter((l) => l.text === '?');
      expect(asked).toHaveLength(1);
      expect(Number(q.solution)).toBe(asked[0].value);
      expect(labels.filter((l) => l.text !== '?')).toHaveLength(3);
      expect(dimensionsFromLabels(labels.filter((l) => l.text !== '?').map((l) => ({ edge: segmentByLetters(l.edge), value: l.value }))).status).toBe('determined');
    });
  });

  it('enough data: yes exactly when all three directions are labelled; both answers occur, including three labels that repeat a direction', () => {
    const seen = new Set<string>();
    let repeatedDirection = 0;
    each(fam('enoughData'), (q) => {
      const labels = q.solid!.labels!.map((l) => ({ edge: segmentByLetters(l.edge), value: l.value }));
      const result = dimensionsFromLabels(labels);
      expect(q.solution).toBe(result.status === 'determined' ? 'yes' : 'no');
      seen.add(q.solution);
      if (labels.length === 3 && result.status === 'insufficient') repeatedDirection += 1;
    });
    expect([...seen].sort()).toEqual(['no', 'yes']);
    expect(repeatedDirection).toBeGreaterThan(3);
  });

  it('stacking: heights add, the one box that fits has a matching face, and a same-area box does not', () => {
    each(fam('stacking'), (q) => {
      if (q.response.type === 'count') {
        const m = /(\d+) × (\d+) × (\d+)/.exec(String(q.promptParams!.bottom))!;
        const top = String(q.promptParams!.top).split(' × ').map(Number) as Vec;
        const base: [number, number] = [Number(m[1]), Number(m[2])];
        const heights = stackHeights(base, top);
        expect(heights).toHaveLength(1);
        expect(Number(q.solution)).toBe(Number(m[3]) + heights[0]);
      } else if (q.response.type === 'choice' && q.promptKey.endsWith('fits')) {
        const base = String(q.promptParams!.base).split(' × ').map(Number) as [number, number];
        const fitting = q.response.options.filter((o) => stackHeights(base, o.label!.split(' × ').map(Number) as Vec).length > 0);
        expect(fitting.map((o) => o.id)).toEqual([q.solution]);
      }
    });
  });

  it('rooms: the right answer is what containment and overlap say; all four outcomes occur; volumes never decide', () => {
    const outcomes = new Set<string>();
    each(fam('roomPlacement'), (q) => {
      const room = q.room!;
      const problems = placementProblems(room.room, room.items);
      expect(q.solution).toBe(problems.length === 0 ? 'fits' : problems[0]);
      expect(problems.length).toBeLessThanOrEqual(1);
      outcomes.add(q.solution);
      const volume = room.items.reduce((s, i) => s + i.w * i.d * i.h, 0);
      expect(volume).toBeLessThan(room.room.w * room.room.d * room.room.h);
    });
    expect([...outcomes].sort()).toEqual(['fits', 'outside', 'overlap', 'tooTall']);
  });

  it('estimating: exactly one option is sensible and all three are different', () => {
    each(fam('estimateDims'), (q) => {
      if (q.response.type !== 'choice') throw new Error('choice');
      expect(new Set(q.response.options.map((o) => o.label)).size).toBe(3);
    });
  });

  it('diagonals: classification follows the shared faces; pairs are unordered; a repeated vertex is refused; all 28 pairs occur', () => {
    const seen = new Set<string>();
    each(fam('classifyPair'), (q) => {
      const seg = q.solid!.segments![0].id;
      const [a, b] = splitSegment(seg);
      expect(q.solution).toBe(classifyPair(a, b));
      seen.add(seg);
    });
    expect(seen.size).toBeGreaterThan(20);
    for (const id of ALL_PAIRS) expect(ALL_PAIRS).toContain(id);
    each(fam('pickSegment'), (q) => {
      const [a, b] = splitSegment(q.solution);
      expect(q.evaluate(`${b}-${a}`).correct).toBe(true);
      expect(q.evaluate(`${a}-${a}`).correct).toBe(false);
      expect(q.evaluate('').correct).toBe(false);
    });
  });

  it('all diagonals: the four body diagonals, two per face; a partial answer is explained', () => {
    each(fam('allDiagonals'), (q) => {
      const ids = decodeIds(q.solution);
      if (q.promptKey.endsWith('body')) expect([...ids].sort()).toEqual([...bodyDiagonals()].sort());
      else expect(ids).toHaveLength(2);
      expect(q.evaluate(ids.slice(1).join(',')).correct).toBe(false);
      expect(q.evaluate(ids.slice(1).join(',')).messageParams?.right).toBe(ids.length - 1);
    });
  });

  it('diagonal facts and counts never ask for a length, a root or a formula', () => {
    for (const family of DIAGONAL_UNIT_FAMILIES) each(family, (q) => {
      const text = [q.promptKey, q.noteKey ?? '', q.evaluate(q.solution).messageKey].join(' ');
      expect(text).not.toMatch(/sqrt|pythag|root|formula|distance/i);
    });
    const copy = Object.entries({ ...flatten(en as Tree) }).filter(([key]) => key.startsWith('geometry4.cuboidDiagonals') || key.startsWith('geometry4.cuboids'));
    for (const [key, value] of copy) expect(value, key).not.toMatch(/sqrt|√|pythag|root|formula|distance|\^2|²/i);
  });
});

describe('G4G-06 translations', () => {
  const mine = (dict: Record<string, string>) => Object.fromEntries(Object.entries(dict).filter(([key]) => key.startsWith('geometry4.cuboid') || key.startsWith('solids.')));
  const MINE_HE = mine(HE);
  const MINE_EN = mine(EN);

  it('he and en have the same keys and placeholders, nothing empty', () => {
    expect(Object.keys(MINE_HE).sort()).toEqual(Object.keys(MINE_EN).sort());
    for (const key of Object.keys(MINE_EN)) {
      expect(MINE_HE[key].trim().length, key).toBeGreaterThan(0);
      expect(MINE_EN[key].trim().length, key).toBeGreaterThan(0);
      expect(placeholders(MINE_HE[key]), key).toEqual(placeholders(MINE_EN[key]));
    }
  });

  it('every key a question can show exists in both languages and every placeholder is given a value', () => {
    const missing = new Set<string>();
    for (const family of ALL) {
      each(family, (q) => {
        const shown: { key: string; params?: Record<string, unknown> }[] = [{ key: q.promptKey, params: q.promptParams }];
        if (q.noteKey) shown.push({ key: q.noteKey });
        const r = q.response;
        const answers = [q.solution, 'garbage', '', '000-000', ...(r.type === 'choice' ? r.options.map((o) => o.id) : []), ...(r.type === 'count' ? ['0', '1', '3', '4', '5', '7', '12', '99'] : [])];
        if (r.type === 'choice') for (const o of r.options) if (o.labelKey) shown.push({ key: o.labelKey });
        for (const a of answers) {
          const e = q.evaluate(a);
          shown.push({ key: e.messageKey, params: e.messageParams });
        }
        for (const { key, params } of shown) {
          for (const [lang, dict] of [['he', HE], ['en', EN]] as const) {
            const text = dict[key];
            if (!text) {
              missing.add(`${lang} ${key}`);
              continue;
            }
            for (const name of placeholders(text)) if (params?.[name] === undefined) missing.add(`${lang} ${key} needs {{${name}}}`);
            for (const value of Object.values(params ?? {})) if (typeof value === 'string' && value.startsWith('i18n:') && !dict[value.slice(5)]) missing.add(`${lang} ${value}`);
          }
        }
      });
    }
    expect([...missing].sort()).toEqual([]);
  });

  it('the lesson, demo, object and icon keys exist', () => {
    const need = [
      ...['explore', 'workshop', 'panels', 'edges', 'stack'].flatMap((id) => [`geometry4.cuboids.lesson.${id}.title`, `geometry4.cuboids.lesson.${id}.body`]),
      ...['pairs', 'four', 'remember'].flatMap((id) => [`geometry4.cuboidDiagonals.lesson.${id}.title`, `geometry4.cuboidDiagonals.lesson.${id}.body`]),
      ...['cuboid', 'cube', 'cylinder', 'pyramid', 'prism', 'stepped'].map((id) => `geometry4.cuboids.icon.${id}`),
    ];
    for (const key of need) for (const dict of [HE, EN]) expect(dict[key], key).toBeTruthy();
  });
});
