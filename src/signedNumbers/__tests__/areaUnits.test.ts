import { describe, expect, it, vi } from 'vitest';
import { assertQuestionIsSound, createSeededRandom } from '../generatorKit';
import { gradeAnswer, type SignedQuestion } from '../question';
import { canonicalAnswer } from '../answers';
import { encodePoints, intervalsOf, pt, type Pt } from '../plane/planeModel';
import { pointOf, figureProblems } from '../polygons/polyModel';
import { halfProductFits, shoelace2, type XY } from '../area/areaModel';
import { RECT_FAMILIES, rectUnit } from '../units/areaRectQuestions';
import { RT_FAMILIES, rtUnit } from '../units/areaRightTriQuestions';
import { TRI_FAMILIES, triAreaUnit } from '../units/areaTriQuestions';
import { PD_FAMILIES, diagUnit } from '../units/areaDiagQuestions';
import { REVIEW_FAMILIES, paReviewUnit } from '../units/areaReviewQuestions';
import { lookupCopy, missingCopy, signedFoundationCopy } from './copy';

vi.setConfig({ testTimeout: 900_000 });

type Level = 'basic' | 'intermediate' | 'advanced';
const LEVELS: Level[] = ['basic', 'intermediate', 'advanced'];
type Build = (input: { family: string; difficulty: Level; random: () => number; id: string }) => SignedQuestion;
type Generate = (input: { difficulty: Level; count: number; seed?: number }) => { payload?: SignedQuestion }[];

interface Unit {
  name: string;
  prefix: string;
  families: Record<Level, string[]>;
  build: Build;
  generate: Generate;
}

const UNITS: Unit[] = [
  { name: 'rectangles and composite shapes', prefix: 'rect', families: RECT_FAMILIES, build: rectUnit.build as Build, generate: rectUnit.generate as unknown as Generate },
  { name: 'right triangles', prefix: 'rt', families: RT_FAMILIES, build: rtUnit.build as Build, generate: rtUnit.generate as unknown as Generate },
  { name: 'triangle height and area', prefix: 'tri', families: TRI_FAMILIES, build: triAreaUnit.build as Build, generate: triAreaUnit.generate as unknown as Generate },
  { name: 'perpendicular diagonals', prefix: 'pd', families: PD_FAMILIES, build: diagUnit.build as Build, generate: diagUnit.generate as unknown as Generate },
  { name: 'review', prefix: 'review', families: REVIEW_FAMILIES, build: paReviewUnit.build as Build, generate: paReviewUnit.generate as unknown as Generate },
];

const SEEDS = 120;
const make = (unit: Unit, family: string, level: Level, seed: number) =>
  unit.build({ family, difficulty: level, random: createSeededRandom(seed * 7919 + 13), id: `t-${unit.name}-${family}-${seed}` });

function* everyQuestion(unit: Unit, seeds = SEEDS, from = 0) {
  for (const level of LEVELS) {
    for (const family of new Set(unit.families[level])) {
      for (let seed = from; seed < from + seeds; seed += 1) yield { level, family, seed, q: make(unit, family, level, seed) };
    }
  }
}

const copyKeys = (q: SignedQuestion): string[] => {
  const keys = [q.promptKey, q.explanationKey];
  for (const ref of Object.values(q.promptRefs ?? {})) keys.push(ref.key);
  for (const trap of q.traps ?? []) keys.push(trap.messageKey);
  if (q.response.type === 'choice' || q.response.type === 'multi') for (const option of q.response.options) if (option.labelKey) keys.push(option.labelKey);
  if (q.poly?.summary?.includes('.')) keys.push(q.poly.summary);
  return keys;
};

const placeholders = (text: string): string[] => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]);
const num = (r: { n: number; d: number }): number => r.n / r.d;
const planePoint = (p: Pt): XY => [num(p.x), num(p.y)];

describe.each(UNITS)('$name unit', (unit) => {
  it('every tier has at least four families', () => {
    for (const level of LEVELS) expect(new Set(unit.families[level]).size).toBeGreaterThanOrEqual(4);
  });

  it('every family and tier builds sound, graded questions over many seeds', () => {
    let count = 0;
    for (const { q } of everyQuestion(unit)) {
      assertQuestionIsSound(q);
      expect(gradeAnswer(q, canonicalAnswer(q)), q.id).toBe(true);
      count += 1;
    }
    expect(count).toBeGreaterThan(0);
  });

  it('no wrong-answer trap is accepted as correct, and every plane figure has at most 24 intervals', () => {
    let traps = 0;
    for (const { q } of everyQuestion(unit, 60)) {
      for (const trap of q.traps ?? []) {
        expect(gradeAnswer(q, trap.answer), `${q.id} trap ${trap.messageKey}`).toBe(false);
        traps += 1;
      }
      if (q.plane) {
        expect(intervalsOf(q.plane.x), q.id).toBeLessThanOrEqual(24);
        expect(intervalsOf(q.plane.y), q.id).toBeLessThanOrEqual(24);
      }
    }
    expect(traps).toBeGreaterThan(20);
  });

  it('a choice answer is accepted only for its right options', () => {
    for (const { q } of everyQuestion(unit, 40)) {
      if (q.response.type === 'choice') {
        const rights = q.response.correctIds;
        expect(rights.length, q.id).toBeGreaterThan(0);
        for (const option of q.response.options) expect(gradeAnswer(q, option.id), `${q.id} ${option.id}`).toBe(rights.includes(option.id));
      }
    }
  });

  it('every {{placeholder}} in a prompt, explanation, reference, trap or option has a value, in both languages', () => {
    const seen = new Set<string>();
    for (const { family, q } of everyQuestion(unit, 40)) {
      for (const language of ['en', 'he'] as const) {
        for (const [key, values] of [[q.promptKey, q.promptValues], [q.explanationKey, q.explanationValues]] as const) {
          for (const name of placeholders(lookupCopy(language, key) ?? '')) if (!(name in (values ?? {})) && !(name in (q.promptRefs ?? {}))) seen.add(`${family} ${language} ${key}: ${name}`);
        }
        for (const ref of Object.values(q.promptRefs ?? {})) for (const name of placeholders(lookupCopy(language, ref.key) ?? '')) if (!(name in (ref.values ?? {}))) seen.add(`${family} ${language} ref ${ref.key}: ${name}`);
        for (const trap of q.traps ?? []) for (const name of placeholders(lookupCopy(language, trap.messageKey) ?? '')) if (!(name in (trap.values ?? {}))) seen.add(`${family} ${language} trap ${trap.messageKey}: ${name}`);
        if (q.response.type === 'choice' || q.response.type === 'multi') {
          for (const option of q.response.options) {
            if (!option.labelKey) continue;
            for (const name of placeholders(lookupCopy(language, option.labelKey) ?? '')) if (!(name in (option.labelValues ?? {}))) seen.add(`${family} ${language} ${option.labelKey}: ${name}`);
          }
        }
      }
    }
    expect([...seen]).toEqual([]);
  });

  it('every translation key a question uses exists in Hebrew and English', () => {
    const missing = new Set<string>();
    for (const { q } of everyQuestion(unit, 60)) for (const key of missingCopy(copyKeys(q))) missing.add(key);
    expect([...missing]).toEqual([]);
  });

  it('is varied: many different questions per family and tier', () => {
    for (const level of LEVELS) {
      for (const family of new Set(unit.families[level])) {
        const seen = new Set<string>();
        for (let seed = 0; seed < 60; seed += 1) {
          const q = make(unit, family, level, seed);
          const options = q.response.type === 'choice' || q.response.type === 'multi' ? JSON.stringify(q.response.options.map((o) => [o.id, o.labelKey, o.labelValues, o.label])) : '';
          seen.add(`${JSON.stringify(q.promptValues ?? {})}|${q.answerText}|${options}|${JSON.stringify(q.plane?.polygons?.map((p) => p.vertices.length))}|${q.plane?.points?.map((p) => `${p.at.x.n}/${p.at.y.n}`).join(',')}`);
        }
        expect(seen.size, `${family} (${level})`).toBeGreaterThan(3);
      }
    }
  });

  it('sessions of 5, 10 and 20 contain the requested number of questions', () => {
    for (const level of LEVELS) {
      for (const count of [5, 10, 20]) {
        const session = unit.generate({ difficulty: level, count, seed: 99 });
        expect(session).toHaveLength(count);
        const families = new Set(session.map((entry) => entry.payload!.family));
        expect(families.size).toBeGreaterThanOrEqual(Math.min(count, 4) - 1);
      }
    }
  });

  it('stress: thousands of seeds across the tiers stay sound and graded', () => {
    for (const level of LEVELS) {
      const families = [...new Set(unit.families[level])];
      for (let seed = 1000; seed < 1000 + 5000 / families.length; seed += 1) {
        for (const family of families) {
          const q = make(unit, family, level, seed);
          assertQuestionIsSound(q);
          expect(gradeAnswer(q, canonicalAnswer(q)), q.id).toBe(true);
        }
      }
    }
  });

  it('the number a figure says it asks for is the number the answer says, and the drawing measures it back', () => {
    let asked = 0;
    for (const { q } of everyQuestion(unit, 80)) {
      if (!q.poly?.measures || q.response.type !== 'numeric') continue;
      expect(figureProblems(q.poly), q.id).toEqual([]);
      for (const measure of q.poly.measures) {
        if (measure.role !== 'ask') continue;
        expect(measure.value, `${q.id} ${q.family}`).toBeCloseTo(Number(canonicalAnswer(q)), 9);
        asked += 1;
      }
    }
    expect(asked).toBeGreaterThan(0);
  });
});

// --- independent oracles for the families that have one --------------------------------------------------------------------

const all = (unit: Unit, family: string, seeds: number, level?: Level) => {
  const found: SignedQuestion[] = [];
  for (const lvl of level ? [level] : LEVELS) {
    if (!unit.families[lvl].includes(family)) continue;
    for (let seed = 0; seed < seeds; seed += 1) found.push(make(unit, family, lvl, seed));
  }
  expect(found.length, family).toBeGreaterThan(0);
  return found;
};
const [RECT, RT, TRI, PD] = UNITS;

describe('independent checks', () => {
  it('heightPick: exactly one candidate segment is perpendicular to the base, and it is the answer', () => {
    for (const family of ['heightPick', 'externalPick']) {
      for (const q of all(TRI, family, 300)) {
        if (q.response.type !== 'choice') continue;
        const figure = q.poly!;
        const [A, B, C] = figure.outline!;
        const base = { x: pointOf(figure, B).x - pointOf(figure, A).x, y: pointOf(figure, B).y - pointOf(figure, A).y };
        const perpendicular = q.response.options.filter((option) => {
          const foot = pointOf(figure, option.id[1]);
          const apex = pointOf(figure, C);
          return Math.abs((foot.x - apex.x) * base.x + (foot.y - apex.y) * base.y) < 1e-6 * Math.hypot(base.x, base.y) * 100;
        });
        expect(perpendicular.map((o) => o.id), q.id).toEqual(q.response.correctIds);
      }
    }
  });

  it('heightYesNo: the segment is perpendicular exactly when the answer is yes', () => {
    for (const q of all(TRI, 'heightYesNo', 400)) {
      if (q.response.type !== 'choice') continue;
      const mark = q.poly!.angles[0];
      expect(mark.right === true, q.id).toBe(q.response.correctIds[0] === 'yes');
    }
  });

  it('plane areas agree with the shoelace formula over the stated vertices', () => {
    for (const [unit, family] of [[TRI, 'coordTriArea'], [RT, 'coordTri'], [PD, 'coordDiag']] as const) {
      for (const q of all(unit, family, 300)) {
        const vertices = q.plane!.polygons![0].vertices.map(planePoint);
        expect(Math.abs(shoelace2(vertices)) / 2, `${q.id} ${family}`).toBe(Number(canonicalAnswer(q)));
      }
    }
  });

  it('constructApex: a point is accepted exactly when it makes a triangle of the stated area (grid brute force)', () => {
    for (const q of all(TRI, 'constructApex', 40)) {
      const [A, B] = q.plane!.points!.map((p) => planePoint(p.at));
      const S = Number(q.promptValues!.S);
      let accepted = 0;
      for (let x = -12; x <= 12; x += 1) {
        for (let y = -12; y <= 12; y += 1) {
          const area = Math.abs(shoelace2([A, B, [x, y]])) / 2;
          const says = gradeAnswer(q, encodePoints([pt(x, y)]));
          expect(says, `${q.id} (${x}, ${y})`).toBe(area === S);
          if (says) accepted += 1;
        }
      }
      expect(accepted).toBeGreaterThan(0);
    }
  });

  it('rt coordConstruct: accepted exactly when the angle at B is right and the area is as stated', () => {
    for (const q of all(RT, 'coordConstruct', 40)) {
      const [A, B] = q.plane!.points!.map((p) => planePoint(p.at));
      const S = Number(q.promptValues!.S);
      for (let x = -12; x <= 12; x += 1) {
        for (let y = -12; y <= 12; y += 1) {
          const right = (A[0] - B[0]) * (x - B[0]) + (A[1] - B[1]) * (y - B[1]) === 0;
          const area = Math.abs(shoelace2([A, B, [x, y]])) / 2;
          expect(gradeAnswer(q, encodePoints([pt(x, y)])), `${q.id} (${x}, ${y})`).toBe(right && area === S);
        }
      }
    }
  });

  it('pd coordMissing: accepted exactly when the quadrilateral is convex, has perpendicular diagonals and the stated area', () => {
    const convex = (quad: XY[]): boolean => {
      let sign = 0;
      for (let i = 0; i < 4; i += 1) {
        const [x1, y1] = quad[i];
        const [x2, y2] = quad[(i + 1) % 4];
        const [x3, y3] = quad[(i + 2) % 4];
        const cross = (x2 - x1) * (y3 - y2) - (y2 - y1) * (x3 - x2);
        if (cross === 0) return false;
        if (sign === 0) sign = Math.sign(cross);
        else if (Math.sign(cross) !== sign) return false;
      }
      return true;
    };
    for (const q of all(PD, 'coordMissing', 40)) {
      const [A, B, C] = q.plane!.points!.map((p) => planePoint(p.at));
      const S = Number(q.promptValues!.S);
      let accepted = 0;
      for (let x = -12; x <= 12; x += 1) {
        for (let y = -12; y <= 12; y += 1) {
          const quad: XY[] = [A, B, C, [x, y]];
          const fits = convex(quad) && halfProductFits(quad) && Math.abs(shoelace2(quad)) / 2 === S;
          const says = gradeAnswer(q, encodePoints([pt(x, y)]));
          expect(says, `${q.id} (${x}, ${y})`).toBe(fits);
          if (says) accepted += 1;
        }
      }
      expect(accepted).toBe(1);
    }
  });

  it('counterQuad: exactly one option fails the diagonal test, decided from the coordinates', () => {
    for (const q of all(PD, 'counterQuad', 300)) {
      if (q.response.type !== 'choice') continue;
      const fails = q.response.options.filter((option) => {
        const quad = [...option.id.matchAll(/\((-?\d+), (-?\d+)\)/g)].map((m): XY => [Number(m[1]), Number(m[2])]);
        expect(quad, q.id).toHaveLength(4);
        return !halfProductFits(quad);
      });
      expect(fails.map((o) => o.id), q.id).toEqual(q.response.correctIds);
    }
  });

  it('existence: the verdict matches the discriminant and an integer brute force', () => {
    for (const q of all(RECT, 'existence', 400)) {
      if (q.promptKey !== 'areaUnit.rect.q.existBoth') continue;
      const S = Number(q.promptValues!.S);
      const P = Number(q.promptValues!.P);
      const half = P / 2;
      const realExists = half * half >= 4 * S;
      let integerExists = false;
      for (let w = 1; w <= half; w += 1) if (w * (half - w) === S) integerExists = true;
      if (q.answerText === 'none') {
        expect(realExists, q.id).toBe(false);
        expect(integerExists, q.id).toBe(false);
      } else {
        expect(q.answerText, q.id).toBe('determined');
        expect(realExists, q.id).toBe(true);
        expect(integerExists, q.id).toBe(true);
      }
    }
  });

  it('unitConvert: the answers follow the sides drawn and 1 m² = 10 000 cm²', () => {
    for (const q of all(RECT, 'unitConvert', 300)) {
      const key = q.promptKey.split('.').pop()!;
      const answer = Number(canonicalAnswer(q));
      if (key === 'squareUp') expect(answer).toBeCloseTo(Number(q.promptValues!.given) * 10000, 6);
      else if (key === 'squareDown') expect(answer).toBeCloseTo(Number(q.promptValues!.given) / 10000, 6);
      else {
        const [m, cm] = q.poly!.sides!.map((side) => Number(side.label!.split(' ')[0]));
        expect(answer, q.id).toBeCloseTo(key === 'areaM2' ? (m * cm) / 100 : key === 'areaCm2' ? m * 100 * cm : 2 * (m * 100 + cm), 6);
      }
    }
  });

  it('the algebra answers equal the area or perimeter of the stated sides for several values of x', () => {
    const evaluate = (expression: string, x: number): number => Function('x', `return (${expression.replace(/(\d)x/g, '$1*x').replace(/\^/g, '**')});`)(x) as number;
    const cases: [Unit, string, (labels: string[], key: string) => (x: number) => number][] = [
      [RECT, 'algebraicDims', (labels, key) => (x) => (key.endsWith('algArea') ? evaluate(labels[0], x) * evaluate(labels[1], x) : 2 * (evaluate(labels[0], x) + evaluate(labels[1], x)))],
      [RT, 'algebraArea', (labels) => (x) => (evaluate(labels[0], x) * evaluate(labels[1], x)) / 2],
      [TRI, 'algebraTri', (labels) => (x) => (evaluate(labels[0], x) * evaluate(labels[1], x)) / 2],
      [PD, 'algebraDiag', (labels) => (x) => (evaluate(labels[0], x) * evaluate(labels[1], x)) / 2],
    ];
    for (const [unit, family, expected] of cases) {
      for (const q of all(unit, family, 200)) {
        const labels = q.poly!.sides!.map((side) => side.label!);
        const f = expected(labels, q.promptKey);
        for (const x of [1, 2, 3, 5, 8]) expect(evaluate(q.answerText.replace(/·/g, '*'), x), `${q.id} x=${x}`).toBeCloseTo(f(x), 9);
      }
    }
  });

  it('the rectangle with a triangular roof adds the two areas (review)', () => {
    for (const q of all(UNITS[4], 'house', 300)) {
      const { W, H, t } = q.promptValues as { W: number; H: number; t: number };
      expect(Number(canonicalAnswer(q))).toBe(W * H + (W * t) / 2);
    }
  });

  it('a perpendicular-diagonal question never states a right angle that the drawing does not have', () => {
    for (const family of ['applies', 'checkClaim']) {
      for (const q of all(PD, family, 300)) {
        const O = q.poly!.angles[0];
        const figure = q.poly!;
        const ac = { x: pointOf(figure, figure.outline![2]).x - pointOf(figure, figure.outline![0]).x, y: pointOf(figure, figure.outline![2]).y - pointOf(figure, figure.outline![0]).y };
        const bd = { x: pointOf(figure, figure.outline![3]).x - pointOf(figure, figure.outline![1]).x, y: pointOf(figure, figure.outline![3]).y - pointOf(figure, figure.outline![1]).y };
        const dotProduct = ac.x * bd.x + ac.y * bd.y;
        const perpendicular = Math.abs(dotProduct) < 1e-6 * Math.hypot(ac.x, ac.y) * Math.hypot(bd.x, bd.y);
        expect(perpendicular, q.id).toBe(O.right === true);
      }
    }
  });
});

// --- every piece of question copy is reachable and both languages agree ----------------------------------------------

type Json = string | { [key: string]: Json };
const leaves = (node: Json, prefix: string): string[] => (typeof node === 'string' ? [prefix] : Object.entries(node).flatMap(([key, value]) => leaves(value, `${prefix}.${key}`)));

describe('copy', () => {
  const tree = (language: 'en' | 'he') => (signedFoundationCopy[language] as unknown as { areaUnit: Record<string, Json> }).areaUnit;

  it('Hebrew and English have exactly the same keys, with the same {{placeholders}} (practice and lessons)', () => {
    const en = leaves(tree('en') as Json, 'areaUnit');
    const he = leaves(tree('he') as Json, 'areaUnit');
    expect([...he].sort()).toEqual([...en].sort());
    for (const key of en) expect(placeholders(lookupCopy('he', key) ?? '').sort(), key).toEqual(placeholders(lookupCopy('en', key) ?? '').sort());
  });

  it('no Hebrew string is empty and none repeats the English one word for word (translated, not copied)', () => {
    for (const key of leaves(tree('he') as Json, 'areaUnit')) {
      const text = lookupCopy('he', key) ?? '';
      expect(text.length, key).toBeGreaterThan(0);
      if (/[A-Za-z]{4}/.test(text.replace(/\{\{\w+\}\}/g, ''))) expect(text, key).not.toBe(lookupCopy('en', key));
    }
  });

  const reached = (seeds: number): Set<string> => {
    const used = new Set<string>();
    for (const unit of UNITS) for (const { q } of everyQuestion(unit, seeds)) for (const key of copyKeys(q)) used.add(key);
    return used;
  };

  it('every prompt, explanation, context and option key written for a unit is used by some generated question', () => {
    const used = reached(500);
    const unreached: string[] = [];
    for (const prefix of ['rect', 'rt', 'tri', 'pd', 'review']) {
      for (const part of ['q', 'x', 'ctx', 'opt']) {
        const node = (tree('en')[prefix] as Record<string, Json> | undefined)?.[part];
        if (!node) continue;
        for (const key of leaves(node, `areaUnit.${prefix}.${part}`)) if (!used.has(key)) unreached.push(key);
      }
    }
    expect(unreached).toEqual([]);
  });

  it('every trap message, shared answer and figure description written is used by some generated question', () => {
    const used = reached(500);
    const unreached = [...leaves(tree('en').trap, 'areaUnit.trap'), ...leaves(tree('en').summary, 'areaUnit.summary'), ...leaves(tree('en').common, 'areaUnit.common')].filter((key) => !used.has(key));
    expect(unreached).toEqual([]);
  });
});
