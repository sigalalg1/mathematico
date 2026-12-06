import { centroidOf, classifyTriangle, rotatePoint, type AngleClass, type Pt, type SideClass } from '../../../../geometry4/math';
import { fromAngles, fromLengths, triangleScene, tickMarks, type TriSceneOptions } from '../../../../geometry4/units/triangles/tri';
import type { GeoScene } from '../../../../geometry4/scene';

/** Fixed, hand-checked lesson triangles (design space, y up). Lengths are integers so a child can read and compare them. */
export interface DemoShape {
  id: string;
  design: Pt[];
  /** Side lengths opposite each design vertex, when they are whole numbers worth showing. */
  lengths?: number[];
}

const equilateral: Pt[] = [{ x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: Math.sqrt(3) }];

export const DEMO: Record<string, DemoShape> = {
  equilateral: { id: 'equilateral', design: equilateral, lengths: [5, 5, 5] },
  isoscelesAcute: { id: 'isoscelesAcute', design: fromLengths(6, 6, 4), lengths: [6, 6, 4] },
  isoscelesRight: { id: 'isoscelesRight', design: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }] },
  isoscelesObtuse: { id: 'isoscelesObtuse', design: [{ x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 0.6 }] },
  scaleneAcute: { id: 'scaleneAcute', design: fromLengths(5, 6, 7), lengths: [5, 6, 7] },
  scaleneRight: { id: 'scaleneRight', design: fromLengths(3, 4, 5), lengths: [3, 4, 5] },
  scaleneObtuse: { id: 'scaleneObtuse', design: fromAngles(115, 40, 25) },
};

/** Rotate about the centroid, flip y so "up" is up on screen, scale so the farthest corner is `radius` from the stage centre. */
export function demoPoints(design: readonly Pt[], rotation = 0, radius = 100): Pt[] {
  const flipped = design.map((p) => ({ x: p.x, y: -p.y }));
  const c = centroidOf(flipped);
  const far = Math.max(...flipped.map((p) => Math.hypot(p.x - c.x, p.y - c.y)));
  const scale = radius / far;
  return flipped.map((p) => {
    const r = rotatePoint(p, rotation, c);
    return { x: 160 + (r.x - c.x) * scale, y: 160 + (r.y - c.y) * scale };
  });
}

export const kindOf = (pts: readonly Pt[]): { sides: SideClass; angles: AngleClass } => {
  const info = classifyTriangle(pts[0], pts[1], pts[2]);
  return { sides: info.sides, angles: info.angles };
};

export function demoScene(pts: readonly Pt[], opts: TriSceneOptions & { showTicks?: boolean } = {}): GeoScene {
  const { showTicks, ...rest } = opts;
  return triangleScene(pts, { ticks: showTicks ? tickMarks(pts) : undefined, ...rest });
}
