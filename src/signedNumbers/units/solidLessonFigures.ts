/**
 * The exact figures the G7A-12 lessons draw (so the tests can run the same
 * figure checks on them as on the practice figures).
 */
import { EDGES, edgeByName, overlapRects, unfoldOver, type Cell, type EdgeLabel, type NetRect, type SolidFigure, type Vec, type View } from '../solids/solidModel';

export const DEFAULT_VIEW: View = { yaw: 30, pitch: 25 };

export const box = (dims: Vec, extra: Partial<Extract<SolidFigure, { kind: 'box' }>> = {}): SolidFigure => ({ kind: 'box', dims, view: DEFAULT_VIEW, summary: 'cuboidUnit.summary.cuboid', ...extra });

export const edgeLabel = (edge: string, dims: Vec): EdgeLabel => {
  const value = dims[edgeByName(edge).axis];
  return { edge, text: String(value), value };
};

export const threeLabels = (dims: Vec): EdgeLabel[] => [edgeLabel('AB', dims), edgeLabel('AD', dims), edgeLabel('AE', dims)];

export const edgesOfAxis = (axis: number): string[] => EDGES.filter((edge) => edge.axis === axis).map((edge) => edge.name);

export const SOLID_DIMS: Vec = [4, 3, 2];
export const CUBE_CASES: Record<string, Vec> = { cube: [3, 3, 3], box: [4, 3, 2], long: [3, 3, 5] };

/** Four patterns of six squares: three fold into a cube, one does not (it has a 2 by 2 block). */
export const LESSON_PATTERNS: Record<'cross' | 'row' | 'stairs' | 'block', Cell[]> = {
  cross: [[0, 1], [1, 1], [2, 1], [3, 1], [1, 0], [1, 2]],
  row: [[0, 1], [1, 1], [2, 1], [3, 1], [0, 0], [3, 2]],
  stairs: [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2]],
  block: [[0, 0], [1, 0], [0, 1], [1, 1], [2, 0], [3, 0]],
};

export const CUBOID_DIMS: Vec = [2, 3, 4];

export function cuboidNetCases(): Record<'fits' | 'wrong' | 'shifted', NetRect[]> {
  const cells = LESSON_PATTERNS.cross;
  const fits = unfoldOver(cells, CUBOID_DIMS, 0, [0, 1, 2])!;
  const wrong = unfoldOver(cells, [2, 3, 3], 0, [0, 1, 2])!;
  const moved = (i: number) => fits.map((r, k) => (k === i ? { ...r, x: r.x + 1 } : r));
  const shiftedAt = [1, 2, 3, 4, 5].find((i) => !overlapRects(moved(i)))!;
  return { fits, wrong, shifted: moved(shiftedAt) };
}

export const SURFACE_DIMS: Vec = [2, 3, 5];
export const PAIRS = {
  top: { faces: ['ABCD', 'EFGH'], dims: [0, 1] },
  front: { faces: ['ABFE', 'DCGH'], dims: [0, 2] },
  side: { faces: ['ADHE', 'BCGF'], dims: [1, 2] },
} as const;
export const SURFACE_CASES: Record<string, Vec> = { b235: [2, 3, 5], cube4: [4, 4, 4], b146: [1, 4, 6] };

export const LAYER_DIMS: Vec = [4, 3, 3];
export const VOLUME_CASES: Record<string, Vec> = { b235: [2, 3, 5], cube3: [3, 3, 3], b422: [4, 2, 2] };
export const SCALE_DIMS: Vec = [2, 3, 4];

export const LESSON_BOX_FIGURES: SolidFigure[] = [
  box(SOLID_DIMS, { vertexLetters: true, hiEdges: edgesOfAxis(0) }),
  ...Object.values(CUBE_CASES).map((dims) => box(dims, { edgeLabels: threeLabels(dims) })),
  box(SURFACE_DIMS, { open: true }),
  ...Object.values(PAIRS).map((pair) => box(SURFACE_DIMS, { shadeFaces: [...pair.faces], edgeLabels: threeLabels(SURFACE_DIMS) })),
  ...[1, 2, 3].map((k) => box(SCALE_DIMS.map((d) => d * k) as Vec, { edgeLabels: threeLabels(SCALE_DIMS.map((d) => d * k) as Vec) })),
];
