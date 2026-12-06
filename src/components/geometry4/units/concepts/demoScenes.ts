import { fitToStage, polygonDiagonals, type Pt } from '../../../../geometry4/math';
import type { GeoScene } from '../../../../geometry4/scene';
import { placeLabels, plus, polygonSegments, unit } from '../../../../geometry4/units/concepts/helpers';
import { figureScene, makeFigure, type Figure, type FigureKind } from '../../../../geometry4/units/concepts/scenes';
import { triangleFig, type TriangleKind } from '../../../../geometry4/units/concepts/shapes';
import { createSeededRandom } from '../../../../utils/seededRandom';

export type Relation = 'parallel' | 'perpendicular' | 'intersecting';

export const POLY_PTS: Pt[] = fitToStage([{ x: 0, y: 1 }, { x: 4, y: 0 }, { x: 6, y: 3 }, { x: 3, y: 6 }, { x: -1, y: 4 }], { rotation: 18, margin: 58 });
export const POLY_NAMES = ['A', 'B', 'C', 'D', 'E'];
export const POLY_SCENE: GeoScene = placeLabels(polygonSegments(POLY_PTS, POLY_NAMES));
export const SIDE_IDS = POLY_SCENE.segments!.map((s) => s.id);

export const ANGLE_V: Pt = { x: 150, y: 220 };

/** An angle at B with arms BA and BC (`degrees` apart, first arm turned by `rotation`). Right angles get the square marker. */
export function angleDemoScene(degrees: number, rotation = 0, names = true): GeoScene {
  const a = plus(ANGLE_V, unit(rotation), 100);
  const c = plus(ANGLE_V, unit(rotation - degrees), 100);
  const scene: GeoScene = {
    points: [
      { id: 'B', ...ANGLE_V, label: names ? 'B' : undefined },
      { id: 'A', ...a, label: names ? 'A' : undefined, dot: names },
      { id: 'C', ...c, label: names ? 'C' : undefined, dot: names },
    ],
    rays: [{ id: 'arm-1', from: 'B', through: 'A' }, { id: 'arm-2', from: 'B', through: 'C' }],
    angles: [{ id: 'ang', vertex: 'B', a: 'A', b: 'C', marker: degrees === 90 ? 'right' : 'arc' }],
  };
  return names ? placeLabels(scene) : scene;
}

export function linesDemoScene(relation: Relation, rotation: number, gap: number): GeoScene {
  const c: Pt = { x: 160, y: 160 };
  const u1 = unit(rotation);
  const n = unit(rotation + 90);
  const second = relation === 'perpendicular' ? n : relation === 'intersecting' ? unit(rotation + 55) : u1;
  const c1 = relation === 'parallel' ? plus(c, n, -gap / 2) : c;
  const c2 = relation === 'parallel' ? plus(c, n, gap / 2) : c;
  const pts = [plus(c1, u1, -55), plus(c1, u1, 55), plus(c2, second, -55), plus(c2, second, 55)];
  const scene: GeoScene = {
    points: pts.map((p, i) => ({ id: `p${i}`, ...p, dot: false })),
    lines: [{ id: 'l1', a: 'p0', b: 'p1' }, { id: 'l2', a: 'p2', b: 'p3' }],
    angles: [],
  };
  if (relation === 'perpendicular') {
    scene.points.push({ id: 'X', ...c, dot: false });
    scene.angles = [{ id: 'right', vertex: 'X', a: 'p1', b: 'p3', marker: 'right' }];
  }
  return scene;
}

export const QUIZ: Figure[] = (() => {
  const r = createSeededRandom(77);
  const kinds: [FigureKind, number | undefined][] = [['convex', 3], ['open', 5], ['concave', 5], ['circle', undefined], ['convex', 5], ['crossing', undefined]];
  return kinds.map(([k, n]) => makeFigure(r, k, { n, margin: 50 }));
})();
export const QUIZ_SCENES = QUIZ.map((f) => figureScene(f));

export const DIAG_PTS = fitToStage([{ x: 0, y: 2 }, { x: 3, y: 0 }, { x: 6, y: 2 }, { x: 5, y: 6 }, { x: 1, y: 6 }], { rotation: 24, margin: 62 });
export const DIAG_NAMES = ['A', 'B', 'C', 'D', 'E'];
export const DIAG_SCENE: GeoScene = placeLabels(polygonSegments(DIAG_PTS, DIAG_NAMES));
export const ALL_DIAGONALS = polygonDiagonals(DIAG_NAMES);

export const NAME_KEYS = ['n3', 'n4', 'n5', 'n6', 'n7', 'n8', 'rectangle', 'square'] as const;
export const NAME_SHAPE = ['triangle', 'quadrilateral', 'pentagon', 'hexagon', 'heptagon', 'octagon'];

/** A polygon with `n` sides that is deliberately not regular. */
export function namedPolygonScene(key: (typeof NAME_KEYS)[number]): GeoScene {
  if (key === 'rectangle' || key === 'square') {
    const w = key === 'square' ? 4 : 6;
    const h = key === 'square' ? 4 : 3.4;
    const pts = fitToStage([{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }], { rotation: key === 'square' ? 12 : -9, margin: 56 });
    const names = ['A', 'B', 'C', 'D'];
    const base = polygonSegments(pts, names, { labels: false });
    if (key === 'square') base.segments = base.segments!.map((s) => ({ ...s, ticks: 1 as const }));
    return { ...base, angles: names.map((n, i) => ({ id: `ang-${n}`, vertex: n, a: names[(i + 3) % 4], b: names[(i + 1) % 4], marker: 'right' as const })) };
  }
  const n = Number(key.slice(1));
  const raw = Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2 + 0.2 * Math.sin(i * 2.1);
    const rho = 1 + 0.16 * Math.sin(i * 2.7 + 1);
    return { x: Math.cos(t) * rho * 1.15, y: Math.sin(t) * rho };
  });
  const pts = fitToStage(raw, { rotation: 7 * n, margin: 56 });
  return polygonSegments(pts, pts.map((_, i) => `v${i}`), { labels: false });
}

export const TRI_KINDS = ['equilateral', 'isosceles', 'scalene', 'acute', 'right', 'obtuse'] as const;
export const TRI_BASE = Object.fromEntries(TRI_KINDS.map((k, i) => [k, triangleFig(createSeededRandom(100 + i * 7), k as TriangleKind, i < 3 ? 'sides' : 'angles')])) as Record<(typeof TRI_KINDS)[number], ReturnType<typeof triangleFig>>;

