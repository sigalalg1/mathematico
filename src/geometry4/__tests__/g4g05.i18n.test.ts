import { describe, expect, it } from 'vitest';
import blocksSrc from '../../components/geometry4/units/symmetry/SymBlocks.tsx?raw';
import demosSrc from '../../components/geometry4/units/symmetry/SymDemos.tsx?raw';
import toolsSrc from '../../components/geometry4/units/symmetry/SymTools.tsx?raw';
import boardSrc from '../../components/geometry4/units/symmetry/SymBoard.tsx?raw';
import figureSrc from '../../components/geometry4/units/symmetry/SymFigure.tsx?raw';
import hooksSrc from '../../components/geometry4/units/symmetry/symHooks.ts?raw';
import he from '../../i18n/locales/he/fragments/geometry4.g4g05.json';
import en from '../../i18n/locales/en/fragments/geometry4.g4g05.json';
import heCommon from '../../i18n/locales/he/fragments/geometry4.common.json';
import enCommon from '../../i18n/locales/en/fragments/geometry4.common.json';
import { GEO4_DIFFICULTIES, type Geo4Family, type Geo4Question } from '../question';
import { REFLECTION_FAMILIES } from '../units/symmetry/reflection';
import { ROTATION_FAMILIES } from '../units/symmetry/rotation';
import { FAMILIAR_FAMILIES } from '../units/symmetry/familiar';
import { createSeededRandom } from '../../utils/seededRandom';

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
const MINE_HE = flatten(he as Tree);
const MINE_EN = flatten(en as Tree);
const HE = { ...flatten(heCommon as Tree), ...MINE_HE };
const EN = { ...flatten(enCommon as Tree), ...MINE_EN };
const placeholders = (text: string): string[] => [...new Set([...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]))].sort();

const UNITS: [string, Geo4Family[]][] = [
  ['reflection', REFLECTION_FAMILIES],
  ['rotation', ROTATION_FAMILIES],
  ['familiarShapes', FAMILIAR_FAMILIES],
];

const make = (family: Geo4Family, seed: number, level: (typeof GEO4_DIFFICULTIES)[number]): Geo4Question =>
  family.make({ random: createSeededRandom(seed), difficulty: level, index: 0, id: `${family.family}-${level}-${seed}` });

/** Every (key, parameters) pair a question can show: the prompt, note, option labels and the feedback for many answers. */
function shownKeys(q: Geo4Question): { key: string; params?: Record<string, unknown>; where: string }[] {
  const out: { key: string; params?: Record<string, unknown>; where: string }[] = [{ key: q.promptKey, params: q.promptParams, where: 'prompt' }];
  if (q.noteKey) out.push({ key: q.noteKey, where: 'note' });
  const r = q.response;
  if (r.type === 'choice') for (const o of r.options) if (o.labelKey) out.push({ key: o.labelKey, where: 'option' });
  if (r.type === 'multi' || r.type === 'turn' || r.type === 'axes') {
    // nothing to translate in the options themselves
  }
  const counts = Array.from({ length: 40 }, (_, i) => String(i));
  const answers = [q.solution, 'garbage', '', ...(r.type === 'choice' ? r.options.map((o) => o.id) : []), ...(r.type === 'count' ? counts : []), ...(r.type === 'turn' ? ['0', '360', '60', '90', '120', '180', '45'] : [])];
  for (const answer of answers) {
    const e = q.evaluate(answer);
    out.push({ key: e.messageKey, params: e.messageParams, where: 'feedback' });
  }
  return out;
}

describe('translations of the symmetry units (G4G-05)', () => {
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
    for (const [, families] of UNITS) {
      for (const family of families) {
        for (const level of family.difficulties) {
          for (let seed = 1; seed <= 25; seed += 1) {
            for (const { key, params, where } of shownKeys(make(family, seed, level))) {
              for (const [lang, dict] of [['he', HE], ['en', EN]] as const) {
                const text = dict[key];
                if (!text) {
                  missing.add(`${lang} ${key} ${where}`);
                  continue;
                }
                for (const name of placeholders(text)) if (params?.[name] === undefined) missing.add(`${lang} ${key} needs {{${name}}} (${where}, ${family.family})`);
              }
            }
          }
        }
      }
    }
    expect([...missing].sort()).toEqual([]);
  });

  it('values that point at other keys (i18n:...) resolve in both languages', () => {
    const missing = new Set<string>();
    for (const [, families] of UNITS) {
      for (const family of families) {
        for (const level of family.difficulties) {
          for (let seed = 1; seed <= 40; seed += 1) {
            for (const { params } of shownKeys(make(family, seed, level))) {
              for (const value of Object.values(params ?? {})) {
                if (typeof value === 'string' && value.startsWith('i18n:')) {
                  if (!HE[value.slice(5)]) missing.add(`he ${value}`);
                  if (!EN[value.slice(5)]) missing.add(`en ${value}`);
                }
              }
            }
          }
        }
      }
    }
    expect([...missing]).toEqual([]);
  });

  it('every unit has its framework texts, difficulty descriptions and lesson steps', () => {
    const lessons: Record<string, string[]> = {
      reflection: ['fold', 'axes', 'diagonal', 'paint', 'foldcut'],
      rotation: ['turn', 'order', 'classify', 'paint', 'tri', 'mandala', 'ideal'],
      familiarShapes: ['table', 'diagonal', 'circle', 'claims', 'infer'],
    };
    const missing: string[] = [];
    for (const [unit, ids] of Object.entries(lessons)) {
      for (const dict of [HE, EN]) {
        for (const part of ['title', 'gameName', 'intro', 'prompt', 'lessonName', 'lessonDescription', 'practiceName', 'practiceDescription', 'difficulty.basic', 'difficulty.intermediate', 'difficulty.advanced']) if (!dict[`geometry4.${unit}.${part}`]) missing.push(`${unit}.${part}`);
        for (const id of ids) for (const part of ['title', 'body']) if (!dict[`geometry4.${unit}.lesson.${id}.${part}`]) missing.push(`${unit}.lesson.${id}.${part}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('every key the symmetry components and demos use exists in both languages', () => {
    const files = [blocksSrc, demosSrc, toolsSrc, boardSrc, figureSrc, hooksSrc].join('\n');
    const keys = new Set<string>();
    for (const m of files.matchAll(/'(geometry4\.(?:symmetry|familiarShapes)\.[\w.]+)'/g)) keys.add(m[1]);
    for (const m of files.matchAll(/tk\('([\w.]+)'\)/g)) keys.add(`geometry4.symmetry.demo.${m[1]}`);
    // the template families
    for (const f of ['v', 'h', 'u', 'd']) keys.add(`geometry4.symmetry.fold.${f}`);
    for (const c of ['reflection', 'rotation', 'both', 'neither']) keys.add(`geometry4.symmetry.opt.class.${c}`);
    for (const f of ['butterfly', 'H', 'F', 'scalene', 'pinwheel4', 'snowflake6', 'S', 'equilateral', 'pinwheel5']) keys.add(`geometry4.symmetry.demo.fig.${f}`);
    for (const m of ['none', 'v', 'h', 'vh', 'up', 'diagonals', 'turn2', 'turn4', 'mandala']) keys.add(`geometry4.symmetry.demo.paint.${m}`);
    for (const o of ['6', '3', '2']) keys.add(`geometry4.symmetry.demo.tri.${o}`);
    for (const l of [0, 1, 2, 3]) keys.add(`geometry4.symmetry.demo.ideal.level.${l}`);
    for (const c of ['axisThenTurn', 'turnThenAxis', 'fourSidesAxis', 'axesEqualSides', 'twoAxesOrderFour', 'orderEqualsAxes']) keys.add(`geometry4.familiarShapes.claim.${c}`);
    for (const k of ['equilateral', 'isosceles', 'scalene', 'square', 'rectangle', 'parallelogram', 'rhombus', 'kite', 'trapezoid', 'isoTrapezoid', 'pentagon', 'hexagon', 'circle']) keys.add(`geometry4.familiarShapes.name.${k}`);
    const missing = [...keys].filter((k) => !HE[k] || !EN[k]);
    expect(keys.size).toBeGreaterThan(60);
    expect(missing).toEqual([]);
  });
});
