import { describe, expect, it, vi } from 'vitest';
import { createSeededRandom } from '../generatorKit';
import { rat, toNumber } from '../rational';
import { pt, ptEq, type Pt } from '../plane/planeModel';
import {
  applyMotion,
  bisectorOf,
  congruent,
  correspondences,
  cornerCentre,
  inverseOf,
  isAxis,
  kindsBetween,
  mapPoints,
  motionsBetween,
  onLine,
  orientation,
  reflectInLine,
  rotationCenter,
  sqDist,
  symmetryAxes,
  turnSymmetries,
  type MirrorLine,
  type Motion,
  type Turns,
} from '../transform/motionModel';
import { cellsCongruent, halvings, polyOf, randomCells, symmetricShape, type Cell } from '../transform/shapes';

vi.setConfig({ testTimeout: 300_000 });

const int = (random: () => number, lo: number, hi: number) => lo + Math.floor(random() * (hi - lo + 1));
const randomPt = (random: () => number, span = 9): Pt => pt(int(random, -span, span), int(random, -span, span));

function randomMotion(random: () => number): Motion {
  const kind = int(random, 0, 2);
  if (kind === 0) return { kind: 'translate', dx: rat(int(random, -8, 8)), dy: rat(int(random, -8, 8)) };
  if (kind === 1) {
    const c = rat(int(random, -8, 8), int(random, 1, 2));
    const lines: MirrorLine[] = [
      { kind: 'h', c },
      { kind: 'v', c },
      { kind: 'up', c },
      { kind: 'down', c },
    ];
    return { kind: 'reflect', line: lines[int(random, 0, 3)] };
  }
  return { kind: 'rotate', center: pt(rat(int(random, -8, 8), int(random, 1, 2)), rat(int(random, -8, 8), int(random, 1, 2))), turns: int(random, 1, 3) as Turns };
}

describe('motion model', () => {
  it('the inverse undoes every motion, and every motion keeps all distances', () => {
    const random = createSeededRandom(11);
    for (let i = 0; i < 3000; i += 1) {
      const motion = randomMotion(random);
      const p = randomPt(random);
      const q = randomPt(random);
      expect(ptEq(applyMotion(inverseOf(motion), applyMotion(motion, p)), p)).toBe(true);
      expect(ptEq(applyMotion(motion, applyMotion(inverseOf(motion), p)), p)).toBe(true);
      expect(sqDist(applyMotion(motion, p), applyMotion(motion, q))).toEqual(sqDist(p, q));
    }
  });

  it('rotations compose by adding quarter turns, and four quarter turns are the identity', () => {
    const random = createSeededRandom(12);
    for (let i = 0; i < 1000; i += 1) {
      const center = pt(rat(int(random, -6, 6), 2), rat(int(random, -6, 6), 2));
      const p = randomPt(random);
      const turn = (turns: Turns, from: Pt) => applyMotion({ kind: 'rotate', center, turns }, from);
      expect(ptEq(turn(1, turn(1, turn(1, turn(1, p)))), p)).toBe(true);
      expect(ptEq(turn(1, turn(1, p)), turn(2, p))).toBe(true);
      expect(ptEq(turn(1, turn(3, p)), p)).toBe(true);
      expect(ptEq(turn(2, turn(3, p)), turn(1, p))).toBe(true);
      expect(ptEq(turn(2, center), center)).toBe(true);
    }
  });

  it('a quarter turn about the origin is (x, y) to (-y, x) and a clockwise one is (y, -x)', () => {
    const o = pt(0, 0);
    expect(applyMotion({ kind: 'rotate', center: o, turns: 1 }, pt(3, 1))).toEqual(pt(-1, 3));
    expect(applyMotion({ kind: 'rotate', center: o, turns: 3 }, pt(3, 1))).toEqual(pt(1, -3));
    expect(applyMotion({ kind: 'rotate', center: o, turns: 2 }, pt(3, 1))).toEqual(pt(-3, -1));
  });

  it('known reflections about mirror lines off the origin, checked from the definition (midpoint on the line, segment perpendicular)', () => {
    expect(applyMotion({ kind: 'reflect', line: { kind: 'v', c: rat(3) } }, pt(5, 1))).toEqual(pt(1, 1));
    expect(applyMotion({ kind: 'reflect', line: { kind: 'h', c: rat(-1, 2) } }, pt(2, 3))).toEqual(pt(2, rat(-4)));
    expect(applyMotion({ kind: 'reflect', line: { kind: 'up', c: rat(2) } }, pt(1, 0))).toEqual(pt(-2, 3));
    expect(applyMotion({ kind: 'reflect', line: { kind: 'down', c: rat(1) } }, pt(3, 0))).toEqual(pt(1, -2));
    const random = createSeededRandom(13);
    for (let i = 0; i < 1500; i += 1) {
      const m = randomMotion(random);
      if (m.kind !== 'reflect') continue;
      const p = randomPt(random);
      const q = applyMotion(m, p);
      const mid = pt(rat(2 * toNumber(p.x) + 2 * toNumber(q.x), 4), rat(2 * toNumber(p.y) + 2 * toNumber(q.y), 4));
      if (ptEq(p, q)) {
        expect(onLine(m.line, p)).toBe(true);
        continue;
      }
      // the midpoint lies on the mirror and the segment is perpendicular to it
      const mx = toNumber(mid.x);
      const my = toNumber(mid.y);
      const c = toNumber(m.line.c);
      const lineValue = { h: my - c, v: mx - c, up: my - mx - c, down: my + mx - c }[m.line.kind];
      expect(Math.abs(lineValue)).toBeLessThan(1e-9);
      const [ux, uy] = { h: [1, 0], v: [0, 1], up: [1, 1], down: [1, -1] }[m.line.kind];
      expect(Math.abs((toNumber(q.x) - toNumber(p.x)) * ux + (toNumber(q.y) - toNumber(p.y)) * uy)).toBeLessThan(1e-9);
    }
  });

  it('a translation and a rotation keep the order of the corners, a reflection reverses it', () => {
    const random = createSeededRandom(14);
    const tri = polyOf([[0, 0], [3, 0], [1, 2]]);
    for (let i = 0; i < 500; i += 1) {
      const m = randomMotion(random);
      const o = orientation(mapPoints(m, tri));
      expect(o).toBe(m.kind === 'reflect' ? -orientation(tri) : orientation(tri));
    }
  });

  it('rotationCenter agrees with a search of every half-integer centre', () => {
    const random = createSeededRandom(15);
    for (let i = 0; i < 400; i += 1) {
      const p = randomPt(random, 5);
      const q = randomPt(random, 5);
      const turns = int(random, 1, 3) as Turns;
      const found: Pt[] = [];
      for (let cx = -30; cx <= 30; cx += 1) {
        for (let cy = -30; cy <= 30; cy += 1) {
          const c = pt(rat(cx, 2), rat(cy, 2));
          if (ptEq(applyMotion({ kind: 'rotate', center: c, turns }, p), q)) found.push(c);
        }
      }
      const center = rotationCenter(p, q, turns);
      if (ptEq(p, q)) {
        expect(center).toBeNull();
        continue;
      }
      if (center && Math.abs(toNumber(center.x)) <= 15 && Math.abs(toNumber(center.y)) <= 15 && Number.isInteger(2 * toNumber(center.x)) && Number.isInteger(2 * toNumber(center.y))) {
        expect(found).toEqual([center]);
      } else {
        expect(found).toEqual([]);
      }
      if (center) expect(ptEq(applyMotion({ kind: 'rotate', center, turns }, p), q)).toBe(true);
    }
  });

  it('motionsBetween finds the motion that was applied, and nothing that does not match', () => {
    const random = createSeededRandom(16);
    const tri = polyOf([[0, 0], [3, 0], [1, 2]]);
    for (let i = 0; i < 600; i += 1) {
      const m = randomMotion(random);
      const image = mapPoints(m, tri);
      const kinds = kindsBetween(tri, image);
      expect(kinds, JSON.stringify(m)).toContain(m.kind);
      for (const found of motionsBetween(tri, image)) expect(mapPoints(found, tri).every((p, at) => ptEq(p, image[at]))).toBe(true);
    }
  });

  it('a pair that no motion carries over (one corner moved) is never claimed as a motion', () => {
    const tri = polyOf([[0, 0], [3, 0], [1, 2]]);
    expect(motionsBetween(tri, polyOf([[5, 5], [8, 5], [7, 8]]))).toEqual([]);
  });
});

describe('congruence by corners, not by area', () => {
  it('rectangles with the same area but different sides are not congruent; a turned one is', () => {
    const a = polyOf([[0, 0], [6, 0], [6, 2], [0, 2]]);
    expect(congruent(a, polyOf([[0, 0], [3, 0], [3, 4], [0, 4]]))).toBe(false);
    expect(congruent(a, polyOf([[0, 0], [2, 0], [2, 6], [0, 6]]))).toBe(true);
    expect(correspondences(a, mapPoints({ kind: 'rotate', center: pt(1, 1), turns: 1 }, a)).length).toBeGreaterThan(0);
  });

  it('every image of a shape under a motion is congruent to it; a stretched one is not', () => {
    const random = createSeededRandom(17);
    for (let i = 0; i < 400; i += 1) {
      const shape = symmetricShape(random).poly;
      expect(congruent(shape, mapPoints(randomMotion(random), shape))).toBe(true);
      expect(congruent(shape, shape.map((p) => pt(rat(2 * toNumber(p.x)), p.y)))).toBe(false);
    }
  });
});

// --- symmetry, checked a second way ----------------------------------------------------------------------------------------------

/** Brute force by vertex sets: a line is an axis when it is the bisector of some vertex pair and reflecting maps the vertex set onto itself, and the cyclic order is reversed. */
function bruteAxes(poly: Pt[]): number {
  const seen = new Set<string>();
  for (let i = 0; i < poly.length; i += 1) {
    for (let j = i + 1; j < poly.length; j += 1) {
      const line = bisectorOf(poly[i], poly[j]);
      const image = poly.map((p) => reflectInLine(p, line));
      const sameSet = image.every((p) => poly.some((q) => ptEq(p, q)));
      if (!sameSet) continue;
      // keep only a genuine symmetry of the outline: neighbours stay neighbours
      const index = (p: Pt) => poly.findIndex((q) => ptEq(p, q));
      const n = poly.length;
      const adjacent = image.every((p, at) => {
        const a = index(p);
        const b = index(image[(at + 1) % n]);
        return Math.abs(a - b) === 1 || Math.abs(a - b) === n - 1;
      });
      if (adjacent) seen.add(`${line.a.n / line.a.d}|${line.b.n / line.b.d}|${line.c.n / line.c.d}`);
    }
  }
  return seen.size;
}

describe('symmetry', () => {
  const NAMES = ['rectangle', 'square', 'isosceles', 'rhombus', 'kite', 'parallelogram', 'trapezoid', 'scalene', 'house', 'rightIsosceles'] as const;

  it.each(NAMES)('a %s has exactly the axes and turns it is built to have, in every size and position', (name) => {
    const random = createSeededRandom(21);
    for (let i = 0; i < 80; i += 1) {
      const shape = symmetricShape(random, name);
      expect(symmetryAxes(shape.poly).length).toBe(shape.axes);
      expect(bruteAxes(shape.poly)).toBe(shape.axes);
      expect(turnSymmetries(shape.poly).length).toBe(shape.turns);
    }
  });

  it('turn symmetry is only possible about the corner centre', () => {
    const square = polyOf([[0, 0], [4, 0], [4, 4], [0, 4]]);
    expect(cornerCentre(square)).toEqual(pt(2, 2));
    expect(turnSymmetries(square)).toEqual([1, 2, 3]);
    expect(turnSymmetries(polyOf([[0, 0], [6, 0], [6, 2], [0, 2]]))).toEqual([2]);
    expect(turnSymmetries(polyOf([[0, 0], [4, 0], [2, 3]]))).toEqual([]);
  });

  it('a diagonal of a rectangle that is not a square is not an axis; both are for a square', () => {
    const rectangle = polyOf([[0, 0], [6, 0], [6, 2], [0, 2]]);
    const square = polyOf([[0, 0], [4, 0], [4, 4], [0, 4]]);
    expect(isAxis(rectangle, { kind: 'up', c: rat(0) })).toBe(false);
    expect(isAxis(rectangle, { kind: 'v', c: rat(3) })).toBe(true);
    expect(isAxis(rectangle, { kind: 'h', c: rat(1) })).toBe(true);
    expect(isAxis(square, { kind: 'up', c: rat(0) })).toBe(true);
    expect(isAxis(square, { kind: 'down', c: rat(4) })).toBe(true);
  });
});

// --- polyomino halvings, checked by an independent implementation ------------------------------------------------------------------

/** Independent congruence for cell sets: try each signed permutation matrix, then align by the lexicographically smallest cell. */
function independentCongruent(a: Cell[], b: Cell[]): boolean {
  if (a.length !== b.length) return false;
  const matrices: [number, number, number, number][] = [];
  for (const s of [1, -1]) for (const t of [1, -1]) {
    matrices.push([s, 0, 0, t]);
    matrices.push([0, s, t, 0]);
  }
  const canon = (cells: Cell[]) => {
    const xs = cells.map((c) => c[0]);
    const ys = cells.map((c) => c[1]);
    const mx = Math.min(...xs);
    const my = Math.min(...ys);
    return new Set(cells.map(([x, y]) => (x - mx) * 100 + (y - my)));
  };
  const target = canon(b);
  return matrices.some(([p, q, r, s]) => {
    const moved = canon(a.map(([x, y]): Cell => [p * x + q * y, r * x + s * y]));
    return moved.size === target.size && [...moved].every((v) => target.has(v));
  });
}

describe('polyomino cuts', () => {
  it('congruence of cell sets agrees with an independent implementation', () => {
    const random = createSeededRandom(31);
    for (let i = 0; i < 1500; i += 1) {
      const n = int(random, 3, 6);
      const a = randomCells(random, n, 4, 4);
      const b = randomCells(random, n, 4, 4);
      expect(cellsCongruent(a, b)).toBe(independentCongruent(a, b));
      const moved = a.map(([x, y]): Cell => [y + 2, -x + 5]);
      expect(cellsCongruent(a, moved)).toBe(true);
    }
  });

  it('every cut halves the shape into two connected equal pieces and is labelled congruent exactly when the independent check says so', () => {
    const random = createSeededRandom(32);
    let congruentSeen = 0;
    let differentSeen = 0;
    for (let i = 0; i < 300; i += 1) {
      const cells = randomCells(random, int(random, 4, 5) * 2, 4, 4);
      for (const split of halvings(cells)) {
        expect(split.a.length).toBe(cells.length / 2);
        expect(split.b.length).toBe(cells.length / 2);
        expect(split.congruent).toBe(independentCongruent(split.a, split.b));
        if (split.congruent) congruentSeen += 1;
        else differentSeen += 1;
      }
    }
    expect(congruentSeen).toBeGreaterThan(20);
    expect(differentSeen).toBeGreaterThan(20);
  });
});
