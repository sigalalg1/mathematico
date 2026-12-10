import { describe, expect, it, vi } from 'vitest';
import { assertQuestionIsSound, GEO4_DIFFICULTIES, type Geo4Difficulty, type Geo4Family, type Geo4Question } from '../question';
import { FAMILIES, generatePerimeterQuestions, geo4PerimeterActivity } from '../units/perimeter/questions';
import { consistentRectangles, asksArea } from '../units/perimeter/rectangles';
import {
  cellKey,
  connectedShapes,
  decodePlan,
  encodeCells,
  encodePlan,
  minPerimeterForArea,
  parseCellKey,
  rectKeys,
  type Rect,
} from '../../geometry/grid';
import { createSeededRandom } from '../../utils/seededRandom';

// ------------------------------------------------------------------ independent oracles (nothing below uses the engine's perimeter code)

vi.setConfig({ testTimeout: 300_000 });

type Params = Record<string, number | string>;

/** Edges that appear on exactly one cell of the shape: the boundary, by counting sides. Keys `h:x,y` / `v:x,y`. */
function oracleBoundary(cells: ReadonlySet<string>): Set<string> {
  const count = new Map<string, number>();
  for (const key of cells) {
    const { c, r } = parseCellKey(key);
    for (const edge of [`h:${c},${r}`, `h:${c},${r + 1}`, `v:${c},${r}`, `v:${c + 1},${r}`]) count.set(edge, (count.get(edge) ?? 0) + 1);
  }
  return new Set([...count].filter(([, n]) => n === 1).map(([edge]) => edge));
}
const oraclePerimeter = (cells: ReadonlySet<string>): number => oracleBoundary(cells).size;

/** Empty cells that cannot reach the outside by moving between side-neighbouring empty cells. */
function oracleHoles(cells: ReadonlySet<string>): Set<string> {
  const pts = [...cells].map(parseCellKey);
  const minC = Math.min(...pts.map((p) => p.c)) - 1;
  const maxC = Math.max(...pts.map((p) => p.c)) + 1;
  const minR = Math.min(...pts.map((p) => p.r)) - 1;
  const maxR = Math.max(...pts.map((p) => p.r)) + 1;
  const seen = new Set<string>([cellKey(minC, minR)]);
  const queue = [{ c: minC, r: minR }];
  while (queue.length > 0) {
    const { c, r } = queue.pop()!;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc;
      const nr = r + dr;
      const key = cellKey(nc, nr);
      if (nc < minC || nc > maxC || nr < minR || nr > maxR || cells.has(key) || seen.has(key)) continue;
      seen.add(key);
      queue.push({ c: nc, r: nr });
    }
  }
  const holes = new Set<string>();
  for (let r = minR; r <= maxR; r += 1) for (let c = minC; c <= maxC; c += 1) if (!cells.has(cellKey(c, r)) && !seen.has(cellKey(c, r))) holes.add(cellKey(c, r));
  return holes;
}

function oracleComponents(cells: ReadonlySet<string>): number {
  const left = new Set(cells);
  let parts = 0;
  while (left.size > 0) {
    parts += 1;
    const stack = [[...left][0]];
    left.delete(stack[0]);
    while (stack.length > 0) {
      const { c, r } = parseCellKey(stack.pop()!);
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const key = cellKey(c + dc, r + dr);
        if (left.delete(key)) stack.push(key);
      }
    }
  }
  return parts;
}

/** Tiny calculator for the expressions shown on the screen: numbers, +, ×, parentheses. */
function evalExpr(text: string): number {
  const tokens = text.replace(/×/g, '*').match(/\d+|[()+*]/g) ?? [];
  let i = 0;
  const expr = (): number => {
    let v = term();
    while (tokens[i] === '+') {
      i += 1;
      v += term();
    }
    return v;
  };
  const term = (): number => {
    let v = factor();
    while (tokens[i] === '*') {
      i += 1;
      v *= factor();
    }
    return v;
  };
  const factor = (): number => {
    if (tokens[i] === '(') {
      i += 1;
      const v = expr();
      i += 1;
      return v;
    }
    i += 1;
    return Number(tokens[i - 1]);
  };
  return expr();
}

// ------------------------------------------------------------------ helpers

const LEVELS: Geo4Difficulty[] = [...GEO4_DIFFICULTIES];
const make = (family: Geo4Family, seed: number, level: Geo4Difficulty): Geo4Question =>
  family.make({ random: createSeededRandom(seed), difficulty: level, index: 0, id: `${family.family}-${level}-${seed}` });
const fam = (name: string): Geo4Family => {
  const f = FAMILIES.find((x) => x.family === name);
  if (!f) throw new Error(`no family ${name}`);
  return f;
};
const params = (q: Geo4Question): Params => (q.promptParams ?? {}) as Params;
const num = (q: Geo4Question, name: string): number => Number(params(q)[name]);
const layer = (q: Geo4Question, tone: string): Set<string> => new Set(q.figure!.layers.filter((l) => l.tone === tone).flatMap((l) => l.cells));
const shapeOf = (q: Geo4Question): Set<string> => layer(q, 'shape');
const answerOf = (q: Geo4Question): number => Number(q.solution);
const unitOf = (q: Geo4Question): string => (q.response.type === 'count' ? (q.response.unit ?? '') : '');
const eachSeed = (family: string, level: Geo4Difficulty, seeds: number, check: (q: Geo4Question, seed: number) => void) => {
  const f = fam(family);
  for (let seed = 1; seed <= seeds; seed += 1) check(make(f, seed, level), seed);
};

/** Every connected shape of n squares with its independently computed facts, computed once per n and shared by the tests. */
type ShapeInfo = { cells: Set<string>; w: number; h: number; perimeter: number; holes: boolean };
const infoCache = new Map<number, ShapeInfo[]>();
const shapeInfo = (n: number): ShapeInfo[] => {
  let list = infoCache.get(n);
  if (!list) {
    list = connectedShapes(n).map((shape) => {
      const cells = new Set(shape);
      const pts = shape.map(parseCellKey);
      return { cells, w: Math.max(...pts.map((x) => x.c)) + 1, h: Math.max(...pts.map((x) => x.r)) + 1, perimeter: oraclePerimeter(cells), holes: oracleHoles(cells).size > 0 };
    });
    infoCache.set(n, list);
  }
  return list;
};

const area = (dims: { a: number; b: number }): number => dims.a * dims.b;
const per = (dims: { a: number; b: number }): number => 2 * (dims.a + dims.b);
const parseDims = (label: string): { a: number; b: number } => {
  const [x, y] = label.split('×').map((s) => Number(s.trim()));
  return { a: Math.min(x, y), b: Math.max(x, y) };
};
const unitKey = (u: string): string => u.replace('i18n:geometry4.area.unit.', '');
/** Wrong values with their own explanation, in the order the question lists them: the first entry with a value wins; the right answer is always right. */
function expectMistakes(q: Geo4Question, list: [number, RegExp][]): void {
  for (const [value] of list) {
    if (value === answerOf(q)) {
      expect(q.evaluate(String(value)).correct).toBe(true);
      continue;
    }
    const first = list.find(([x]) => x === value)!;
    const e = q.evaluate(String(value));
    expect(e.correct).toBe(false);
    expect(e.messageKey).toMatch(first[1]);
  }
}

// ------------------------------------------------------------------ every family

describe('every family: sound, deterministic, graded by rules (120 seeds per family and level)', () => {
  for (const family of FAMILIES) {
    for (const level of family.difficulties) {
      it(`${family.family} (${level})`, () => {
        for (let seed = 1; seed <= 120; seed += 1) {
          const q = make(family, seed, level);
          assertQuestionIsSound(q);
          expect(q.family).toBe(family.family);
          expect(q.difficulty).toBe(level);
          expect(q.response.type).toBe(family.response);
          expect(q.evaluate(q.solution).correct).toBe(true);
          for (const bad of ['garbage', '', '\u0000', '-1', '1e9', 'x:1,1,1,1']) expect(q.evaluate(bad).correct, `${bad}`).toBe(false);
          const again = make(family, seed, level);
          expect(again.promptKey).toBe(q.promptKey);
          expect(again.promptParams).toEqual(q.promptParams);
          expect(again.solution).toBe(q.solution);
          expect(again.figure).toEqual(q.figure);
          // whole numbers only, at Grade 4 size
          for (const value of Object.values(q.promptParams ?? {})) if (typeof value === 'number') expect(Number.isInteger(value) && value >= 0 && value <= 400, `${value}`).toBe(true);
          if (q.response.type === 'count') {
            expect(Number.isInteger(answerOf(q))).toBe(true);
            expect(answerOf(q)).toBeGreaterThanOrEqual(1);
            expect(answerOf(q)).toBeLessThanOrEqual(999);
          }
        }
      });
    }
  }

  it('three levels, enough families at each, no timed challenge for construction', () => {
    expect(geo4PerimeterActivity.capabilities.supportsChallenge).toBe(false);
    for (const level of LEVELS) {
      const names = FAMILIES.filter((f) => f.difficulties.includes(level)).map((f) => f.family);
      expect(names.length, level).toBeGreaterThanOrEqual(12);
    }
    for (const level of LEVELS) {
      const session = generatePerimeterQuestions({ difficulty: level, count: 20, seed: 9 });
      expect(session).toHaveLength(20);
      expect(new Set(session.map((s) => s.payload!.family)).size).toBeGreaterThanOrEqual(10);
    }
    const types = new Set(FAMILIES.map((f) => f.response));
    for (const needed of ['count', 'choice', 'rects', 'cells', 'trace']) expect(types.has(needed), needed).toBe(true);
  });

  it('the basic level starts with the boundary and counting; the advanced level holds the harder reasoning', () => {
    const basic = FAMILIES.filter((f) => f.difficulties.includes('basic')).map((f) => f.family);
    expect(basic).toEqual(expect.arrayContaining(['traceEdges', 'countAround', 'rectPerimeter', 'squarePerimeter']));
    const advanced = FAMILIES.filter((f) => f.difficulties.includes('advanced')).map((f) => f.family);
    expect(advanced).toEqual(expect.arrayContaining(['impossibleCombo', 'cutout', 'extremeShape', 'determined', 'joinShapes']));
    expect(basic).not.toContain('impossibleCombo');
  });
});

// ------------------------------------------------------------------ tracing and counting edges

describe('trace the boundary', () => {
  it('the solution is exactly the edges seen on one cell only (independent count), for 400 shapes', () => {
    for (const level of ['basic', 'intermediate', 'advanced'] as const) {
      const f = level === 'basic' ? fam('traceEdges') : fam('traceHole');
      for (let seed = 1; seed <= 200; seed += 1) {
        const q = make(f, seed, level);
        if (q.response.type !== 'trace') throw new Error('trace');
        const cells = new Set(q.response.cells);
        const all = oracleBoundary(cells);
        const holes = oracleHoles(cells);
        const holeEdges = new Set([...all].filter((edge) => {
          // the edge is a hole edge when the empty cell on its other side is a hole cell
          const [kind, xy] = edge.split(':');
          const [x, y] = xy.split(',').map(Number);
          const sides = kind === 'h' ? [cellKey(x, y - 1), cellKey(x, y)] : [cellKey(x - 1, y), cellKey(x, y)];
          return sides.some((s) => holes.has(s));
        }));
        const expected = q.response.scope === 'all' ? all : q.response.scope === 'holes' ? holeEdges : new Set([...all].filter((e) => !holeEdges.has(e)));
        expect(new Set(q.solution.split(';'))).toEqual(expected);
        expect(Number(q.answerText)).toBe(expected.size);
        if (level === 'basic') expect(holes.size).toBe(0);
        else expect(holes.size).toBeGreaterThan(0);
      }
    }
  });

  it('grades every subset of the edges of small shapes (exhaustive): only the exact boundary is right', () => {
    let checked = 0;
    for (let seed = 1; seed <= 400 && checked < 12; seed += 1) {
      const q = make(fam('traceEdges'), seed, 'basic');
      if (q.response.type !== 'trace' || q.response.cells.length > 3) continue;
      checked += 1;
      const cells = new Set(q.response.cells);
      const incident = new Set<string>();
      for (const key of cells) {
        const { c, r } = parseCellKey(key);
        for (const e of [`h:${c},${r}`, `h:${c},${r + 1}`, `v:${c},${r}`, `v:${c + 1},${r}`]) incident.add(e);
      }
      const edges = [...incident].sort();
      const boundary = oracleBoundary(cells);
      for (let mask = 1; mask < 1 << edges.length; mask += 1) {
        const chosen = edges.filter((_, i) => mask & (1 << i));
        const exact = chosen.length === boundary.size && chosen.every((e) => boundary.has(e));
        expect(q.evaluate(chosen.join(';')).correct).toBe(exact);
      }
    }
    expect(checked).toBeGreaterThanOrEqual(5);
  });

  it('feedback names the real mistake: an inside edge, a missing edge, an edge of the wrong boundary', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const q = make(fam('traceEdges'), seed, 'basic');
      if (q.response.type !== 'trace') throw new Error('trace');
      const cells = new Set(q.response.cells);
      const boundary = [...oracleBoundary(cells)].sort();
      const missing = q.evaluate(boundary.slice(1).join(';'));
      expect(missing.correct).toBe(false);
      expect(missing.messageKey).toMatch(/fb\.trace\.missing$/);
      expect(missing.marks![boundary[0]]).toBe('missing');
      const incident = new Set<string>();
      for (const key of cells) {
        const { c, r } = parseCellKey(key);
        for (const e of [`h:${c},${r}`, `h:${c},${r + 1}`, `v:${c},${r}`, `v:${c + 1},${r}`]) incident.add(e);
      }
      const inside = [...incident].find((e) => !boundary.includes(e));
      if (inside) {
        const wrong = q.evaluate([...boundary, inside].join(';'));
        expect(wrong.correct).toBe(false);
        expect(wrong.messageKey).toMatch(/fb\.trace\.inside$/);
        expect(wrong.marks![inside]).toBe('wrong');
      }
    }
    // hole shapes: asking for the outer boundary and tracing the hole is explained, and the other way round
    let seen = 0;
    for (let seed = 1; seed <= 200 && seen < 20; seed += 1) {
      const q = make(fam('traceHole'), seed, 'intermediate');
      if (q.response.type !== 'trace' || q.response.scope === 'all') continue;
      seen += 1;
      const cells = new Set(q.response.cells);
      const all = oracleBoundary(cells);
      const solution = new Set(q.solution.split(';'));
      const other = [...all].filter((e) => !solution.has(e));
      const bad = q.evaluate([...solution, ...other].join(';'));
      expect(bad.correct).toBe(false);
      expect(bad.messageKey).toMatch(q.response.scope === 'outer' ? /holeEdge$/ : /outerEdge$/);
    }
    expect(seen).toBeGreaterThan(5);
  });
});

describe('count the edges around a shape', () => {
  it('the answer is the oracle perimeter of the drawn cells; the bounding box and the area are told apart', () => {
    for (const level of ['basic', 'intermediate'] as const) {
      eachSeed('countAround', level, 300, (q) => {
        const cells = shapeOf(q);
        expect(oracleComponents(cells)).toBe(1);
        expect(oracleHoles(cells).size).toBe(0);
        const p = oraclePerimeter(cells);
        expect(answerOf(q)).toBe(p);
        expect(q.evaluate(String(p)).correct).toBe(true);
        expect(q.evaluate(String(p + 2)).correct).toBe(false);
        // the area is the usual wrong answer and gets its own explanation
        if (cells.size !== p) expect(q.evaluate(String(cells.size)).messageKey).toMatch(/mixArea$/);
        const pts = [...cells].map(parseCellKey);
        const box = 2 * (Math.max(...pts.map((x) => x.c)) - Math.min(...pts.map((x) => x.c)) + 1 + Math.max(...pts.map((x) => x.r)) - Math.min(...pts.map((x) => x.r)) + 1);
        if (level === 'intermediate') expect(box).toBeLessThan(p); // concave: the box would give a smaller, wrong number
        if (box !== p && box !== cells.size) expect(q.evaluate(String(box)).messageKey).toMatch(/mixBox$/);
        expect(unitOf(q)).toMatch(/\.unit\.(cm|m)$/);
      });
    }
  });

  it('compare shapes: the answer follows the counted perimeters or areas, never the picture', () => {
    for (const level of ['basic', 'intermediate'] as const) {
      eachSeed('compareShapes', level, 300, (q) => {
        const a = layer(q, 'a');
        const b = layer(q, 'b');
        const askPerimeter = q.promptKey.endsWith('compareLonger');
        if (askPerimeter) expect(a.size).toBe(b.size);
        else expect(oraclePerimeter(a)).toBe(oraclePerimeter(b));
        const va = askPerimeter ? oraclePerimeter(a) : a.size;
        const vb = askPerimeter ? oraclePerimeter(b) : b.size;
        const correct = va === vb ? 'same' : va > vb ? 'A' : 'B';
        expect(q.evaluate(correct).correct).toBe(true);
        for (const other of ['A', 'B', 'same'].filter((x) => x !== correct)) expect(q.evaluate(other).correct).toBe(false);
      });
    }
  });

  it('ribbon: too short, exact, or more than enough, from the counted perimeter', () => {
    eachSeed('ribbonFit', 'basic', 300, (q) => {
      const p = oraclePerimeter(shapeOf(q));
      const length = num(q, 'length');
      const correct = length < p ? 'short' : length === p ? 'exact' : 'extra';
      expect(q.evaluate(correct).correct).toBe(true);
      expect(q.evaluate(correct === 'exact' ? 'short' : 'exact').correct).toBe(false);
    });
  });
});

describe('perimeter or area, and units', () => {
  const KIND: Record<string, ['perimeter' | 'area', 'cm' | 'm']> = {
    fenceGarden: ['perimeter', 'm'], ribbonFrame: ['perimeter', 'cm'], joggingField: ['perimeter', 'm'], borderPoster: ['perimeter', 'cm'],
    paintWall: ['area', 'm'], carpetRoom: ['area', 'm'], coverNotebook: ['area', 'cm'], grassLawn: ['area', 'm'], tileKitchen: ['area', 'm'],
  };
  const story = (q: Geo4Question) => String(params(q).story).replace('i18n:geometry4.perimeter.scn.', '');

  it('perimeterOrAreaWord: fence, ribbon, border and jogging are perimeters; paint, carpet, tiles, grass and wrapping are areas', () => {
    const seen = new Set<string>();
    for (const level of ['basic', 'intermediate'] as const) {
      eachSeed('perimeterOrAreaWord', level, 200, (q) => {
        seen.add(story(q));
        expect(q.evaluate(KIND[story(q)][0]).correct).toBe(true);
        expect(q.evaluate(KIND[story(q)][0] === 'area' ? 'perimeter' : 'area').correct).toBe(false);
      });
    }
    expect(seen.size).toBe(Object.keys(KIND).length);
  });

  it('unitsFor: lengths in cm or m for perimeters, square units for areas, and the right size', () => {
    eachSeed('unitsFor', 'basic', 300, (q) => {
      const [kind, scale] = KIND[story(q)];
      const correct = kind === 'perimeter' ? scale : `${scale}2`;
      expect(q.evaluate(correct).correct).toBe(true);
      for (const other of ['cm', 'm', 'cm2', 'm2'].filter((x) => x !== correct)) {
        const e = q.evaluate(other);
        expect(e.correct).toBe(false);
        // the same kind but the wrong size is told apart from the wrong kind
        const sameKind = other.endsWith('2') === (kind === 'area');
        expect(e.messageKey).toMatch(sameKind ? /units\.scale$/ : /units\.kind\.(area|perimeter)$/);
      }
    });
  });

  it('count questions carry a length unit for perimeters and a square unit for areas', () => {
    eachSeed('rectPerimeter', 'basic', 100, (q) => expect(unitKey(unitOf(q))).toMatch(/^(cm|m)$/));
    eachSeed('squareFrom', 'intermediate', 200, (q) => {
      const fromPerimeter = q.promptKey.endsWith('squareFromP');
      expect(unitKey(unitOf(q))).toMatch(fromPerimeter ? /^(cm2|m2)$/ : /^(cm|m)$/);
    });
    eachSeed('paving', 'intermediate', 200, (q) => expect(unitKey(unitOf(q))).toBe(q.promptKey.endsWith('tiles') ? 'm2' : 'm'));
  });
});

// ------------------------------------------------------------------ calculating from lengths

describe('rectangles, squares and polygons from lengths', () => {
  it('rectangle perimeter is 2 x (w + h); the area, two sides and three sides get their own explanation', () => {
    for (const level of ['basic', 'intermediate'] as const) {
      eachSeed('rectPerimeter', level, 300, (q) => {
        const w = num(q, 'w');
        const h = num(q, 'h');
        expect(w).not.toBe(h);
        expect(answerOf(q)).toBe(2 * (w + h));
        if (q.figure) expect(shapeOf(q).size).toBe(w * h);
        expect(w * h).not.toBe(2 * (w + h));
        expectMistakes(q, [[w * h, /mixArea$/], [w + h, /twoSides$/], [2 * w + h, /threeSides$/], [w + 2 * h, /threeSides$/]]);
        expect(q.evaluate(String(2 * (w + h))).correct).toBe(true);
        // turning the rectangle does not change anything
        expect(2 * (h + w)).toBe(answerOf(q));
      });
    }
  });

  it('square perimeter is 4 x side', () => {
    for (const level of ['basic', 'intermediate'] as const) {
      eachSeed('squarePerimeter', level, 300, (q) => {
        const s = num(q, 's');
        expect(answerOf(q)).toBe(4 * s);
        expect(s * s).not.toBe(4 * s);
        expectMistakes(q, [[s * s, /mixArea$/], [2 * s, /twoSides$/], [3 * s, /threeSides$/]]);
      });
    }
  });

  it('polygons: the sum of the sides (a real polygon exists: the longest side is shorter than the others together), or n x side', () => {
    for (const level of ['basic', 'intermediate'] as const) {
      eachSeed('sidesSum', level, 400, (q) => {
        if (q.promptKey.endsWith('regular')) {
          expect(answerOf(q)).toBe(num(q, 'n') * num(q, 's'));
          return;
        }
        const sides = String(params(q).list).split(',').map((s) => Number(s.trim()));
        expect(sides).toHaveLength(num(q, 'n'));
        const total = sides.reduce((x, y) => x + y, 0);
        expect(Math.max(...sides)).toBeLessThan(total - Math.max(...sides));
        expect(answerOf(q)).toBe(total);
        expect(q.evaluate(String(total - sides[sides.length - 1])).messageKey).toMatch(/missedSide$/);
      });
    }
  });

  it('L-shapes: the answer counts the edges of the figure; the hidden-side version needs the two sides that are not written', () => {
    for (const level of ['intermediate', 'advanced'] as const) {
      eachSeed('lShapePerimeter', level, 300, (q) => {
        const cells = shapeOf(q);
        const p = oraclePerimeter(cells);
        expect(answerOf(q)).toBe(p);
        const labels = q.figure!.texts!;
        expect(labels.length).toBe(level === 'intermediate' ? 6 : 4);
        const shown = labels.reduce((sum, t) => sum + Number(t.text), 0);
        if (level === 'advanced') expect(shown).toBeLessThan(p);
        else expect(shown).toBe(p);
        // an L-shape's perimeter equals the perimeter of the rectangle around it
        const pts = [...cells].map(parseCellKey);
        const box = 2 * (Math.max(...pts.map((x) => x.c)) - Math.min(...pts.map((x) => x.c)) + 1 + Math.max(...pts.map((x) => x.r)) - Math.min(...pts.map((x) => x.r)) + 1);
        expect(p).toBe(box);
        if (level === 'advanced') expectMistakes(q, [[cells.size, /mixArea$/], [shown, /missedSides$/]]);
      });
    }
  });

  it('missing side: the other side, the side of a square, or the last side of a polygon', () => {
    for (const level of ['intermediate', 'advanced'] as const) {
      eachSeed('missingSide', level, 400, (q) => {
        const key = q.promptKey.split('.').pop()!;
        const a = answerOf(q);
        if (key === 'missingRect') {
          expect(2 * (num(q, 'w') + a)).toBe(num(q, 'p'));
          expect(q.evaluate(String(num(q, 'p') / 2)).messageKey).toMatch(/halfOnly$/);
          expect(q.evaluate(String(num(q, 'p') - 2 * num(q, 'w'))).correct).toBe(false);
        } else if (key === 'missingSquare') {
          expect(4 * a).toBe(num(q, 'p'));
          expect(q.evaluate(String(num(q, 'p') / 2)).messageKey).toMatch(/divTwo$/);
        } else {
          const known = String(params(q).list).split(',').map((s) => Number(s.trim()));
          expect(known.reduce((x, y) => x + y, 0) + a).toBe(num(q, 'p'));
          expect(a).toBeGreaterThan(0);
          expect(a).toBeLessThan(known.reduce((x, y) => x + y, 0));
          expect(q.evaluate(String(num(q, 'p'))).messageKey).toMatch(/mixTotal$/);
        }
      });
    }
  });

  it('strategies: each option is evaluated as arithmetic; exactly the right ones give the perimeter', () => {
    for (const level of ['basic', 'intermediate'] as const) {
      eachSeed('strategyChoice', level, 300, (q) => {
        if (q.response.type !== 'choice') throw new Error('choice');
        const w = num(q, 'w');
        const h = num(q, 'h');
        const p = 2 * (w + h);
        const giving = q.promptKey.endsWith('strategyGives');
        const good = q.response.options.filter((o) => evalExpr(o.label!) === p);
        expect(good.length).toBe(giving ? 1 : 3);
        for (const o of q.response.options) expect(q.evaluate(o.id).correct, o.label).toBe(giving ? evalExpr(o.label!) === p : evalExpr(o.label!) !== p);
        expect(new Set(q.response.options.map((o) => o.label)).size).toBe(q.response.options.length);
      });
    }
  });

  it('error finding: the shown calculation is classified from its own numbers', () => {
    const seen = new Set<string>();
    for (const level of ['intermediate', 'advanced'] as const) {
      eachSeed('errorFind', level, 400, (q) => {
        const w = num(q, 'w');
        const h = num(q, 'h');
        const [left, right] = String(params(q).calc).split('=').map((s) => s.trim());
        const shown = Number(right);
        expect(evalExpr(left)).toBe(shown);
        const kind = shown === 2 * (w + h) ? 'none' : shown === w + h ? 'twoSides' : shown === w * h ? 'area' : shown === 2 * w + h ? 'threeSides' : 'unknown';
        expect(kind).not.toBe('unknown');
        seen.add(kind);
        expect(q.evaluate(kind).correct).toBe(true);
        for (const other of ['twoSides', 'area', 'threeSides', 'none'].filter((x) => x !== kind)) expect(q.evaluate(other).correct).toBe(false);
      });
    }
    expect(seen).toEqual(new Set(['none', 'twoSides', 'area', 'threeSides']));
  });
});

// ------------------------------------------------------------------ fixed area / fixed perimeter

describe('fixed area, fixed perimeter', () => {
  it('drawFixed accepts exactly the right rectangles in either orientation (every size on the board, every pair)', () => {
    for (const level of LEVELS) {
      eachSeed('drawFixed', level, 40, (q) => {
        if (q.response.type !== 'rects') throw new Error('rects');
        const { cols, rows } = q.response;
        const n = num(q, 'n');
        const byArea = q.promptKey.includes('.area.');
        const extreme = q.promptKey.endsWith('extreme');
        const rule = (w: number, h: number) => (byArea ? w * h === n : 2 * (w + h) === n);
        const measure = (w: number, h: number) => (byArea ? 2 * (w + h) : w * h);
        const sizes: [number, number][] = [];
        for (let w = 1; w <= cols; w += 1) for (let h = 1; h <= rows; h += 1) sizes.push([w, h]);
        const legal = sizes.filter(([w, h]) => rule(w, h));
        expect(legal.length).toBeGreaterThanOrEqual(2); // feasible before it is shown
        const best = byArea ? Math.min(...legal.map(([w, h]) => measure(w, h))) : Math.max(...legal.map(([w, h]) => measure(w, h)));
        const at = (w: number, h: number): Rect => ({ c: 0, r: 0, w, h });
        const ids = q.response.slots.map((s) => s.id);
        if (extreme) {
          for (const [w, h] of sizes) expect(q.evaluate(encodePlan({ p1: at(w, h) })).correct, `${w}x${h}`).toBe(rule(w, h) && measure(w, h) === best);
          // rotated equivalents are both accepted
          for (const [w, h] of legal) if (measure(w, h) === best && w <= rows && h <= cols) expect(q.evaluate(encodePlan({ p1: at(h, w) })).correct).toBe(true);
        } else {
          expect(ids).toEqual(['p1', 'p2']);
          for (const [w1, h1] of sizes) {
            for (const [w2, h2] of sizes) {
              const same = Math.min(w1, h1) === Math.min(w2, h2) && Math.max(w1, h1) === Math.max(w2, h2);
              const expected = rule(w1, h1) && rule(w2, h2) && !same;
              expect(q.evaluate(encodePlan({ p1: at(w1, h1), p2: at(w2, h2) })).correct).toBe(expected);
            }
          }
        }
      });
    }
  });

  it('drawFixed explains: same rectangle turned, wrong area, wrong perimeter, not the best one', () => {
    const keys = new Set<string>();
    for (const level of LEVELS) {
      eachSeed('drawFixed', level, 60, (q) => {
        if (q.response.type !== 'rects') throw new Error('rects');
        const sol = decodePlan(q.solution, q.response.slots.map((s) => s.id));
        const first = sol.p1 as Rect;
        if (!q.promptKey.endsWith('extreme')) {
          keys.add(q.evaluate(encodePlan({ p1: first, p2: { ...first, w: first.h, h: first.w } })).messageKey.split('.').pop()!);
          keys.add(q.evaluate(encodePlan({ p1: first })).messageKey.split('.').pop()!);
        }
        keys.add(q.evaluate(encodePlan({ p1: { c: 0, r: 0, w: 1, h: 1 }, p2: first })).messageKey.split('.').pop()!);
      });
    }
    expect([...keys]).toEqual(expect.arrayContaining(['same', 'missing']));
    expect(keys.has('area') || keys.has('perimeter')).toBe(true);
  });

  it('fixedCompare: the option with the least or greatest perimeter (or area) among the shown rectangles', () => {
    for (const level of ['basic', 'intermediate'] as const) {
      eachSeed('fixedCompare', level, 300, (q) => {
        if (q.response.type !== 'choice') throw new Error('choice');
        const n = num(q, 'n');
        const byArea = q.promptKey.includes('.area.');
        const most = q.promptKey.endsWith('.most');
        const dims = q.response.options.map((o) => parseDims(o.label!));
        for (const d of dims) expect(byArea ? area(d) : per(d)).toBe(n);
        const value = (d: { a: number; b: number }) => (byArea ? per(d) : area(d));
        const values = dims.map(value);
        expect(new Set(values).size).toBe(values.length); // no tie
        const target = most ? Math.max(...values) : Math.min(...values);
        for (const o of q.response.options) expect(q.evaluate(o.id).correct).toBe(value(parseDims(o.label!)) === target);
      });
    }
  });

  it('spec examples: area 12 has 3 rectangles, perimeter 20 has 5, a square of perimeter 28 has area 49', () => {
    const find = (name: string, level: Geo4Difficulty, test: (q: Geo4Question) => boolean): Geo4Question => {
      for (let seed = 1; seed <= 2000; seed += 1) {
        const q = make(fam(name), seed, level);
        if (test(q)) return q;
      }
      throw new Error(`no ${name} example`);
    };
    expect(answerOf(find('howManyRects', 'intermediate', (q) => q.promptKey.endsWith('area') && num(q, 'n') === 12))).toBe(3);
    expect(answerOf(find('howManyRects', 'advanced', (q) => q.promptKey.endsWith('perimeter') && num(q, 'n') === 20))).toBe(5);
    expect(answerOf(find('squareFrom', 'intermediate', (q) => q.promptKey.endsWith('squareFromP') && num(q, 'n') === 28))).toBe(49);
    expect(find('determined', 'intermediate', (q) => q.promptKey.endsWith('squareP') && num(q, 'n') === 28).evaluate('yes').correct).toBe(true);
    expect(find('determined', 'intermediate', (q) => q.promptKey.endsWith('rectP') && num(q, 'n') === 20).evaluate('no').correct).toBe(true);
  });
});

describe('how many, extremes, and whether the information fixes the answer', () => {
  it('howMany counts the rectangles by brute force (a turned one is the same)', () => {
    for (const level of ['intermediate', 'advanced'] as const) {
      eachSeed('howManyRects', level, 300, (q) => {
        const n = num(q, 'n');
        const byArea = q.promptKey.endsWith('area');
        const found = new Set<string>();
        for (let w = 1; w <= 200; w += 1) for (let h = 1; h <= 200; h += 1) if (byArea ? w * h === n : 2 * (w + h) === n) found.add(`${Math.min(w, h)}x${Math.max(w, h)}`);
        expect(answerOf(q)).toBe(found.size);
        let ordered = 0;
        for (let w = 1; w <= 200; w += 1) for (let h = 1; h <= 200; h += 1) if (byArea ? w * h === n : 2 * (w + h) === n) ordered += 1;
        if (ordered !== found.size) expect(q.evaluate(String(ordered)).messageKey).toMatch(/howMany\.turned$/);
      });
    }
  });

  it('extremum equals the best option found by brute force, within the stated bound', () => {
    for (const level of ['intermediate', 'advanced'] as const) {
      eachSeed('extremum', level, 400, (q) => {
        const n = num(q, 'n');
        const kind = q.promptKey.split('.').pop()!;
        const bound = kind.startsWith('bounded') ? num(q, 'bound') : Infinity;
        const options: number[] = [];
        for (let w = 1; w <= 100; w += 1) {
          for (let h = 1; h <= 100; h += 1) {
            if (w > bound || h > bound) continue;
            if (kind === 'maxArea' ? 2 * (w + h) === n : w * h === n) options.push(kind === 'maxArea' ? w * h : 2 * (w + h));
          }
        }
        expect(options.length).toBeGreaterThan(0);
        const best = kind === 'maxArea' || kind === 'boundedMax' ? Math.max(...options) : Math.min(...options);
        expect(answerOf(q)).toBe(best);
        if (kind.startsWith('bounded')) expect(options.length).toBeGreaterThanOrEqual(2);
      });
    }
  });

  it('determined matches an independent search over every rectangle up to 60 x 60', () => {
    const verdicts = new Set<string>();
    for (const level of ['intermediate', 'advanced'] as const) {
      eachSeed('determined', level, 400, (q) => {
        const givens = q.promptKey.split('.').pop() as 'rectP' | 'rectA' | 'squareP' | 'squareA' | 'rectPside' | 'rectAside';
        const n = num(q, 'n');
        const side = num(q, 'side');
        const targets = new Set<number>();
        for (let a = 1; a <= 60; a += 1) {
          for (let b = a; b <= 60; b += 1) {
            const ok =
              givens === 'rectP' ? 2 * (a + b) === n
              : givens === 'rectA' ? a * b === n
              : givens === 'squareP' ? a === b && 4 * a === n
              : givens === 'squareA' ? a === b && a * a === n
              : givens === 'rectPside' ? 2 * (a + b) === n && (a === side || b === side)
              : a * b === n && (a === side || b === side);
            if (ok) targets.add(givens === 'rectP' || givens === 'squareP' || givens === 'rectPside' ? a * b : 2 * (a + b));
          }
        }
        expect(asksArea(givens)).toBe(givens.endsWith('P') || givens === 'rectPside');
        expect(targets.size).toBeGreaterThan(0);
        const fixed = targets.size === 1;
        verdicts.add(`${givens}:${fixed}`);
        expect(q.evaluate(fixed ? 'yes' : 'no').correct).toBe(true);
        expect(q.evaluate(fixed ? 'no' : 'yes').correct).toBe(false);
        expect(consistentRectangles(givens, n, side).length).toBeGreaterThan(0);
      });
    }
    // a rectangle's perimeter alone does not fix its area, a square's does, a side plus the perimeter does
    expect(verdicts.has('rectP:false')).toBe(true);
    expect(verdicts.has('rectP:true')).toBe(false);
    expect(verdicts.has('squareP:true')).toBe(true);
    expect(verdicts.has('squareA:true')).toBe(true);
    expect(verdicts.has('rectPside:true')).toBe(true);
    expect(verdicts.has('rectAside:true')).toBe(true);
  });

  it('square from perimeter or area', () => {
    for (const level of ['intermediate', 'advanced'] as const) {
      eachSeed('squareFrom', level, 300, (q) => {
        const n = num(q, 'n');
        if (q.promptKey.endsWith('squareFromP')) {
          expect(n % 4).toBe(0);
          expect(answerOf(q)).toBe((n / 4) ** 2);
        } else {
          const s = Math.round(Math.sqrt(n));
          expect(s * s).toBe(n);
          expect(answerOf(q)).toBe(4 * s);
        }
      });
    }
  });

  it('drawBoth accepts every rectangle that has both (or the side and the perimeter), turned or not, and no other', () => {
    for (const level of ['intermediate', 'advanced'] as const) {
      eachSeed('drawBoth', level, 60, (q) => {
        if (q.response.type !== 'rects') throw new Error('rects');
        const { cols, rows } = q.response;
        const withSide = q.promptKey.endsWith('drawBothSide');
        const accepted: string[] = [];
        for (let w = 1; w <= cols; w += 1) {
          for (let h = 1; h <= rows; h += 1) {
            const ok = withSide ? 2 * (w + h) === num(q, 'p') && (w === num(q, 'side') || h === num(q, 'side')) : w * h === num(q, 'area') && 2 * (w + h) === num(q, 'p');
            expect(q.evaluate(encodePlan({ p1: { c: 0, r: 0, w, h } })).correct, `${w}x${h}`).toBe(ok);
            if (ok) accepted.push(`${w}x${h}`);
          }
        }
        expect(accepted.length).toBeGreaterThanOrEqual(1);
        // the numbers fit: there is a solution on the board, in the orientation shown by the stored one
        expect(accepted).toContain(`${(decodePlan(q.solution, ['p1']).p1 as Rect).w}x${(decodePlan(q.solution, ['p1']).p1 as Rect).h}`);
      });
    }
  });
});

// ------------------------------------------------------------------ constructing shapes

describe('build a shape under constraints: only feasible challenges are published', () => {
  const rulesOf = (q: Geo4Question) => ({ area: num(q, 'area'), p: q.promptKey.includes('extreme') ? null : num(q, 'p') });

  it('buildShape: every published challenge has a solution (found independently), and every shape on the board is graded by the rules', () => {
    for (const level of LEVELS) {
      eachSeed('buildShape', level, 15, (q) => {
        if (q.response.type !== 'cells') throw new Error('cells');
        const { cols, rows } = q.response;
        const { area: n, p } = rulesOf(q);
        const notRect = q.promptKey.endsWith('buildNot');
        let solutions = 0;
        for (const info of shapeInfo(n)) {
          const { cells, w, h } = info;
          if (w > cols || h > rows) continue;
          const isRect = n === w * h;
          const expected = info.perimeter === p && !info.holes && !(notRect && isRect);
          if (expected) solutions += 1;
          expect(q.evaluate(encodeCells(cells)).correct).toBe(expected);
          // placed somewhere else on the board it is still the same answer
          if (w < cols && h < rows) expect(q.evaluate(encodeCells(new Set([...cells].map((key) => cellKey(parseCellKey(key).c + 1, parseCellKey(key).r + 1))))).correct).toBe(expected);
        }
        expect(solutions).toBeGreaterThan(0);
        expect(q.evaluate(q.solution).correct).toBe(true);
        if (n >= 4) expect(solutions).toBeGreaterThan(0);
        // the perimeter is even and within what n squares can make
        expect(p! % 2).toBe(0);
        expect(p!).toBeGreaterThanOrEqual(minPerimeterForArea(n));
        expect(p!).toBeLessThanOrEqual(2 * n + 2);
      });
    }
  });

  it('rejects disconnected shapes, shapes with a hole, the wrong area, the wrong perimeter, and a rectangle when it is excluded', () => {
    const keys = new Set<string>();
    for (const level of LEVELS) {
      eachSeed('buildShape', level, 80, (q) => {
        if (q.response.type !== 'cells') throw new Error('cells');
        const solution = new Set(q.solution.split(';'));
        const pts = [...solution].map(parseCellKey);
        const maxC = Math.max(...pts.map((x) => x.c));
        // one square moved far away: two pieces
        const apart = new Set(solution);
        apart.delete([...solution][0]);
        apart.add(cellKey(maxC + 2, 0));
        if (oracleComponents(apart) > 1) {
          const e = q.evaluate(encodeCells(apart));
          expect(e.correct).toBe(false);
          keys.add(e.messageKey.split('.').pop()!);
        }
        // one square less: wrong area
        const fewer = new Set(solution);
        fewer.delete([...solution][0]);
        if (oracleComponents(fewer) === 1) keys.add(q.evaluate(encodeCells(fewer)).messageKey.split('.').pop()!);
        expect(q.evaluate(encodeCells(solution)).messageKey).toMatch(/build\.ok$/);
      });
    }
    expect(keys.has('disconnected')).toBe(true);
    expect(keys.has('area')).toBe(true);
    // a ring of squares has a hole and is refused whatever its numbers
    const ring = new Set(rectKeys({ c: 0, r: 0, w: 3, h: 3 }));
    ring.delete('1,1');
    const probe = fam('buildShape');
    for (let seed = 1; seed <= 300; seed += 1) {
      const q = make(probe, seed, 'advanced');
      if (num(q, 'area') === 8) {
        expect(q.evaluate(encodeCells(ring)).correct).toBe(false);
        expect(q.evaluate(encodeCells(ring)).messageKey).toMatch(/holes$/);
        return;
      }
    }
  });

  it('extremeShape: the greatest perimeter is 2n + 2 and the least is that of the squarest shape, both checked by enumeration', () => {
    for (const level of ['intermediate', 'advanced'] as const) {
      eachSeed('extremeShape', level, 25, (q) => {
        if (q.response.type !== 'cells') throw new Error('cells');
        const n = num(q, 'area');
        const most = q.promptKey.endsWith('extremeMost');
        const perimeters = shapeInfo(n).filter((s) => !s.holes).map((s) => s.perimeter);
        const target = most ? Math.max(...perimeters) : Math.min(...perimeters);
        expect(target).toBe(most ? 2 * n + 2 : minPerimeterForArea(n));
        for (const info of shapeInfo(n)) {
          if (info.w > q.response.cols || info.h > q.response.rows) continue;
          expect(q.evaluate(encodeCells(info.cells)).correct).toBe(info.perimeter === target && !info.holes);
        }
        expect(q.evaluate(q.solution).correct).toBe(true);
      });
    }
  });

  it('impossibleCombo: yes or no from exhaustive enumeration; odd, too small and too large are impossible', () => {
    const reasons = new Set<string>();
    for (const level of ['intermediate', 'advanced'] as const) {
      eachSeed('impossibleCombo', level, 150, (q) => {
        const n = num(q, 'area');
        const p = num(q, 'p');
        const possible = shapeInfo(n).some((s) => !s.holes && s.perimeter === p);
        expect(q.evaluate(possible ? 'yes' : 'no').correct).toBe(true);
        expect(q.evaluate(possible ? 'no' : 'yes').correct).toBe(false);
        reasons.add(q.evaluate('garbage').messageKey.split('.').pop()!);
        reasons.add(possible ? 'possible' : 'impossible');
        if (p % 2 === 1) expect(possible).toBe(false);
        if (p > 2 * n + 2) expect(possible).toBe(false);
        if (p < minPerimeterForArea(n)) expect(possible).toBe(false);
      });
    }
    expect(reasons.has('possible') && reasons.has('impossible')).toBe(true);
  });

  it('an independent bitmask search agrees with the enumeration for 1 to 5 squares (which perimeters are possible)', () => {
    for (let n = 1; n <= 5; n += 1) {
      const all: string[] = [];
      for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) all.push(cellKey(c, r));
      const found = new Set<number>();
      const walk = (start: number, chosen: string[]) => {
        if (chosen.length === n) {
          const set = new Set(chosen);
          if (oracleComponents(set) === 1 && oracleHoles(set).size === 0) found.add(oraclePerimeter(set));
          return;
        }
        for (let i = start; i < all.length; i += 1) walk(i + 1, [...chosen, all[i]]);
      };
      walk(0, []);
      const fromEnumeration = new Set(connectedShapes(n).filter((s) => oracleHoles(new Set(s)).size === 0).map((s) => oraclePerimeter(new Set(s))));
      expect(found).toEqual(fromEnumeration);
    }
  });
});

// ------------------------------------------------------------------ joining, cutting, rearranging, cut-outs

describe('splitting, joining, rearranging and cut-outs', () => {
  it('joinShapes: the perimeter of the union, the sum of the two is the common wrong answer', () => {
    for (const level of ['intermediate', 'advanced'] as const) {
      eachSeed('joinShapes', level, 300, (q) => {
        const a = layer(q, 'a');
        const b = layer(q, 'b');
        const joined = new Set([...a, ...b]);
        expect(joined.size).toBe(a.size + b.size); // no overlap
        expect(oracleComponents(joined)).toBe(1);
        const pa = oraclePerimeter(a);
        const pb = oraclePerimeter(b);
        const p = oraclePerimeter(joined);
        expect(answerOf(q)).toBe(p);
        expect(p).toBeLessThan(pa + pb); // the shared side is hidden
        expect((pa + pb - p) / 2).toBeGreaterThanOrEqual(1);
        expect(q.evaluate(String(pa + pb)).messageKey).toMatch(/joinSum$/);
      });
    }
  });

  it('cutPieces: the two perimeters add up to the original plus twice the cut', () => {
    for (const level of ['intermediate', 'advanced'] as const) {
      eachSeed('cutPieces', level, 300, (q) => {
        const a = layer(q, 'a');
        const b = layer(q, 'b');
        const whole = new Set([...a, ...b]);
        const sum = oraclePerimeter(a) + oraclePerimeter(b);
        expect(answerOf(q)).toBe(sum);
        const cut = (sum - oraclePerimeter(whole)) / 2;
        expect(Number.isInteger(cut) && cut >= 3).toBe(true);
        expect(q.evaluate(String(oraclePerimeter(whole))).messageKey).toMatch(/cutSame$/);
      });
    }
  });

  it('rearrange: the area never changes when one square moves; the perimeter may', () => {
    const outcomes = new Set<string>();
    for (const level of ['intermediate', 'advanced'] as const) {
      eachSeed('rearrange', level, 400, (q) => {
        const a = layer(q, 'a');
        const b = layer(q, 'b');
        expect(a.size).toBe(b.size);
        expect(oracleComponents(a)).toBe(1);
        expect(oracleComponents(b)).toBe(1);
        const correct = oraclePerimeter(a) === oraclePerimeter(b) ? 'both' : 'areaOnly';
        outcomes.add(correct);
        expect(q.evaluate(correct).correct).toBe(true);
        for (const other of ['both', 'areaOnly', 'perimeterOnly', 'neither'].filter((x) => x !== correct)) expect(q.evaluate(other).correct).toBe(false);
      });
    }
    expect(outcomes).toEqual(new Set(['both', 'areaOnly']));
  });

  it('cutout: corner cut keeps the perimeter, a notch adds its walls, a hole adds its own boundary, as the wording says', () => {
    const kinds = new Set<string>();
    for (const level of ['intermediate', 'advanced'] as const) {
      eachSeed('cutout', level, 400, (q) => {
        const shape = shapeOf(q);
        const cut = layer(q, 'cut');
        const w = num(q, 'w');
        const h = num(q, 'h');
        expect(shape.size + cut.size).toBe(w * h);
        const holes = oracleHoles(shape);
        const all = oraclePerimeter(shape);
        const outer = oraclePerimeter(new Set([...shape, ...holes]));
        const key = q.promptKey.split('.').slice(-2).join('.');
        kinds.add(key);
        if (key.endsWith('corner')) {
          expect(holes.size).toBe(0);
          expect(answerOf(q)).toBe(2 * (w + h));
        } else if (key.endsWith('notch')) {
          expect(holes.size).toBe(0);
          expect(answerOf(q)).toBeGreaterThan(2 * (w + h));
        } else {
          expect(holes.size).toBe(cut.size);
          expect(outer).toBe(2 * (w + h));
          expect(answerOf(q)).toBe(key.endsWith('outer') ? outer : key.endsWith('hole') ? all - outer : all);
        }
        expect(answerOf(q)).toBe(key.endsWith('outer') ? outer : key.endsWith('hole') ? all - outer : all);
      });
    }
    expect(kinds.size).toBe(5);
  });

  it('cutout: the hole question accepts only the boundary it names', () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const q = make(fam('cutout'), seed, 'advanced');
      if (!q.promptKey.includes('.hole.')) continue;
      const shape = shapeOf(q);
      const all = oraclePerimeter(shape);
      const outer = oraclePerimeter(new Set([...shape, ...oracleHoles(shape)]));
      const asked = q.promptKey.split('.').pop()!;
      for (const [name, value] of [['outer', outer], ['hole', all - outer], ['all', all]] as const) expect(q.evaluate(String(value)).correct).toBe(name === asked);
    }
  });
});

// ------------------------------------------------------------------ stories

describe('fencing, paving, relevant data, claims', () => {
  it('fencing: all round, minus the wall side or the gate, times the price', () => {
    for (const level of ['intermediate', 'advanced'] as const) {
      eachSeed('fencing', level, 300, (q) => {
        const w = num(q, 'w');
        const h = num(q, 'h');
        const p = 2 * (w + h);
        const kind = q.promptKey.split('.').pop()!;
        const expected = { all: p, wall: p - w, gate: p - num(q, 'gate'), cost: (p - num(q, 'gate')) * num(q, 'price') }[kind]!;
        expect(answerOf(q)).toBe(expected);
        expectMistakes(q, [
          [w * h, /mixArea$/],
          ...(kind === 'wall' ? ([[p, /wallForgot$/]] as [number, RegExp][]) : []),
          ...(kind === 'gate' ? ([[p, /gateForgot$/]] as [number, RegExp][]) : []),
          ...(kind === 'cost' ? ([[p - num(q, 'gate'), /costNotLength$/], [p * num(q, 'price'), /gateForgot$/]] as [number, RegExp][]) : []),
        ]);
      });
    }
  });

  it('paving: path tiles are an area (strip squares), the outer fence and the pool edging are perimeters', () => {
    for (const level of ['intermediate', 'advanced'] as const) {
      eachSeed('paving', level, 300, (q) => {
        const pool = shapeOf(q);
        const strip = layer(q, 'strip');
        const outer = new Set([...pool, ...strip]);
        expect(pool.size).toBe(num(q, 'w') * num(q, 'h'));
        const kind = q.promptKey.split('.').pop()!;
        const expected = { tiles: strip.size, fence: oraclePerimeter(outer), edging: oraclePerimeter(pool) }[kind]!;
        expect(answerOf(q)).toBe(expected);
        expect(strip.size).toBe(2 * (num(q, 'w') + num(q, 'h')) + 4);
      });
    }
  });

  it('relevantData: only the length and width count, never the price, the children or the windows', () => {
    for (const level of ['intermediate', 'advanced'] as const) {
      eachSeed('relevantData', level, 300, (q) => {
        const w = num(q, 'w');
        const h = num(q, 'h');
        const byArea = q.promptKey.endsWith('area');
        expect(answerOf(q)).toBe(byArea ? w * h : 2 * (w + h));
        expect(q.evaluate(String(answerOf(q) * num(q, 'price'))).messageKey).toMatch(/relevantCost$/);
      });
    }
  });

  it('whichData: a rectangle needs two sides, a square one, and never the cost or the number of people', () => {
    for (const level of ['basic', 'intermediate'] as const) {
      eachSeed('whichData', level, 200, (q) => {
        if (q.response.type !== 'choice') throw new Error('choice');
        const square = q.promptKey.includes('.square.');
        const correct = q.response.options.filter((o) => q.evaluate(o.id).correct);
        expect(correct).toHaveLength(1);
        expect(correct[0].id).toBe(square ? 'side' : 'length+width');
      });
    }
  });

  it('claimCheck: the truth of "larger area means larger perimeter" (and the two other claims) is computed from the two rectangles', () => {
    const outcomes = new Set<string>();
    for (const level of ['intermediate', 'advanced'] as const) {
      eachSeed('claimCheck', level, 400, (q) => {
        const dims = (cells: Set<string>) => {
          const pts = [...cells].map(parseCellKey);
          const w = Math.max(...pts.map((p) => p.c)) - Math.min(...pts.map((p) => p.c)) + 1;
          const h = Math.max(...pts.map((p) => p.r)) - Math.min(...pts.map((p) => p.r)) + 1;
          expect(w * h).toBe(cells.size);
          return { w, h };
        };
        const a = dims(layer(q, 'a'));
        const b = dims(layer(q, 'b'));
        const [aa, ab, pa, pb] = [a.w * a.h, b.w * b.h, 2 * (a.w + a.h), 2 * (b.w + b.h)];
        const claim = q.promptKey.split('.').pop()!;
        const premise = claim === 'areaBigger' ? aa > ab : claim === 'sameArea' ? aa === ab : pa === pb;
        expect(premise).toBe(true);
        const truth = claim === 'areaBigger' ? pa > pb : claim === 'sameArea' ? pa === pb : aa === ab;
        outcomes.add(`${claim}:${truth}`);
        expect(q.evaluate(truth ? 'true' : 'false').correct).toBe(true);
        expect(q.evaluate(truth ? 'false' : 'true').correct).toBe(false);
      });
    }
    expect(outcomes.has('areaBigger:false')).toBe(true);
    expect(outcomes.has('sameArea:false')).toBe(true);
    expect(outcomes.has('samePerimeter:false')).toBe(true);
  });
});
