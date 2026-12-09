import { describe, expect, it } from 'vitest';
import { createSeededRandom } from '../generatorKit';
import { type CompositeKind, compositeShape, diagonalQuad, edgesOf, halfProductFits, inferHidden, perimeterOf, polygonArea, shoelace2, type XY } from '../area/areaModel';
import { figureProblems, measureProblems, type PolyFigure } from '../polygons/polyModel';
import { rectilinearProperties, isPolygonProblem, pt } from '../plane/planeModel';
import { rectUnit } from '../units/areaRectQuestions';

/** Independent oracle: count unit cells whose centre is inside the polygon, and the cell edges between inside and outside. */
function rasterise(pts: XY[]): { area: number; perimeter: number } {
  const maxX = Math.max(...pts.map((p) => p[0]));
  const maxY = Math.max(...pts.map((p) => p[1]));
  const inside = (cx: number, cy: number): boolean => {
    let hit = false;
    for (let i = 0; i < pts.length; i += 1) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[(i + 1) % pts.length];
      if (y1 > cy !== y2 > cy && cx < ((x2 - x1) * (cy - y1)) / (y2 - y1) + x1) hit = !hit;
    }
    return hit;
  };
  const cell = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < maxX && y < maxY && inside(x + 0.5, y + 0.5);
  let area = 0;
  let perimeter = 0;
  for (let x = -1; x <= maxX; x += 1) {
    for (let y = -1; y <= maxY; y += 1) {
      if (!cell(x, y)) continue;
      area += 1;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!cell(x + dx, y + dy)) perimeter += 1;
    }
  }
  return { area, perimeter };
}

const KINDS: CompositeKind[] = ['L', 'T', 'U', 'step'];

describe('composite shapes', () => {
  it('area and perimeter agree with cell counting, the shoelace formula and the plane model (thousands of seeds)', () => {
    for (const kind of KINDS) {
      for (let seed = 0; seed < 1500; seed += 1) {
        const shape = compositeShape(createSeededRandom(seed * 31 + 5), kind);
        const raster = rasterise(shape.pts);
        expect(shape.area, `${kind} ${seed}`).toBe(raster.area);
        expect(shape.perimeter, `${kind} ${seed}`).toBe(raster.perimeter);
        expect(Math.abs(shoelace2(shape.pts)) / 2).toBe(shape.area);
        const exact = rectilinearProperties(shape.pts.map(([x, y]) => pt(x, y)));
        expect(isPolygonProblem(exact)).toBe(false);
        if (!isPolygonProblem(exact)) {
          expect(exact.area.n / exact.area.d).toBe(shape.area);
          expect(exact.perimeter.n / exact.perimeter.d).toBe(shape.perimeter);
        }
        expect(shape.parts.reduce((sum, [, , w, h]) => sum + w * h, 0)).toBe(shape.area);
        expect(shape.boundingBox).toBeGreaterThan(shape.area);
      }
    }
  });

  it('a hidden side found by closure is always the real length', () => {
    for (const kind of KINDS) {
      for (let seed = 0; seed < 600; seed += 1) {
        const shape = compositeShape(createSeededRandom(seed * 17 + 3), kind);
        const edges = edgesOf(shape.pts);
        const horizontal = edges.map((e, i) => ({ e, i })).filter(({ e }) => e.horizontal);
        const vertical = edges.map((e, i) => ({ e, i })).filter(({ e }) => !e.horizontal);
        for (const hiddenH of horizontal) {
          for (const hiddenV of vertical) {
            const hidden = [hiddenH.i, hiddenV.i];
            expect(inferHidden(shape.pts, hidden, hiddenH.i), `${kind} ${seed}`).toBe(hiddenH.e.length);
            expect(inferHidden(shape.pts, hidden, hiddenV.i), `${kind} ${seed}`).toBe(hiddenV.e.length);
          }
        }
        // Two hidden sides in the same direction cannot be recovered from closure.
        if (horizontal.length >= 2) expect(inferHidden(shape.pts, [horizontal[0].i, horizontal[1].i], horizontal[0].i)).toBeNull();
      }
    }
  });

  it('the perimeter of a notched or stepped shape equals the perimeter of its bounding box when the notch is at a corner', () => {
    for (let seed = 0; seed < 300; seed += 1) {
      const shape = compositeShape(createSeededRandom(seed + 9), 'L');
      expect(shape.perimeter).toBe(2 * (shape.width + shape.height));
    }
  });
});

describe('quadrilaterals with perpendicular diagonals', () => {
  it('the area is exactly half the product of the diagonals, whether or not they bisect each other', () => {
    for (let left = 1; left <= 9; left += 1) {
      for (let right = 1; right <= 9; right += 1) {
        for (let up = 1; up <= 7; up += 1) {
          for (let down = 1; down <= 7; down += 1) {
            const quad = diagonalQuad(left, right, up, down);
            expect(quad.area * 2).toBe((left + right) * (up + down));
            expect(polygonArea(quad.pts)).toBe(quad.area);
            expect(halfProductFits(quad.pts)).toBe(true);
          }
        }
      }
    }
  });

  it('the formula fails exactly when the diagonals are not perpendicular', () => {
    const parallelogram: XY[] = [[0, 0], [6, 0], [8, 3], [2, 3]];
    expect(halfProductFits(parallelogram)).toBe(false);
    const rectangle: XY[] = [[0, 0], [6, 0], [6, 3], [0, 3]];
    expect(halfProductFits(rectangle)).toBe(false);
    // A square is the exception that proves it is about perpendicularity: its diagonals are perpendicular.
    const square: XY[] = [[0, 0], [4, 0], [4, 4], [0, 4]];
    expect(halfProductFits(square)).toBe(true);
    const diamond: XY[] = [[0, 0], [3, 4], [0, 8], [-3, 4]];
    expect(halfProductFits(diamond)).toBe(true);
    // A brute-force sweep: whenever the area is exactly half the product of the diagonals, the diagonals are perpendicular.
    let checked = 0;
    for (let a = -4; a <= 4; a += 1) {
      for (let b = -4; b <= 4; b += 1) {
        const quad: XY[] = [[0, 0], [5, 0], [5 + a, 4 + b], [a, 6]];
        const d1 = Math.hypot(quad[2][0] - quad[0][0], quad[2][1] - quad[0][1]);
        const d2 = Math.hypot(quad[3][0] - quad[1][0], quad[3][1] - quad[1][1]);
        const dot = (quad[2][0] - quad[0][0]) * (quad[3][0] - quad[1][0]) + (quad[2][1] - quad[0][1]) * (quad[3][1] - quad[1][1]);
        const crossAbs = Math.abs((quad[2][0] - quad[0][0]) * (quad[3][1] - quad[1][1]) - (quad[2][1] - quad[0][1]) * (quad[3][0] - quad[1][0]));
        if (Math.abs(crossAbs - d1 * d2) < 1e-9) expect(dot).toBe(0);
        expect(halfProductFits(quad)).toBe(dot === 0 && crossAbs > 0);
        checked += 1;
      }
    }
    expect(checked).toBe(81);
  });
});

describe('measured numbers are checked against the drawing', () => {
  it('a figure whose stated area does not match its drawing is rejected, and the matching one is not', () => {
    const q = rectUnit.build({ family: 'rectBoth', difficulty: 'basic', random: createSeededRandom(4), id: 'm' });
    const good = q.poly as PolyFigure;
    expect(good.measures?.length).toBeGreaterThan(0);
    const bad: PolyFigure = { ...good, measures: good.measures!.map((measure) => ({ ...measure, value: measure.value * 1.1 })) };
    expect(measureProblems(good)).toEqual([]);
    expect(measureProblems(bad).length).toBeGreaterThan(0);
    expect(figureProblems(bad).some((problem) => problem.includes('the drawing measures'))).toBe(true);
    // A figure with the measure removed is not a problem (nothing is stated).
    expect(measureProblems({ ...good, measures: [] })).toEqual([]);
  });

  it('perimeter helpers agree', () => {
    expect(perimeterOf([[0, 0], [4, 0], [4, 3], [0, 3]])).toBe(14);
  });
});
