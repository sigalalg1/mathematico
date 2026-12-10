/**
 * Unit-cube solids (G4G-08, V01-V13): a solid is a set of integer cells. The builder rules (a column of cubes stands on
 * the floor, one cube above another), counting without double counting, layers, the cuboid test and the hidden cubes are
 * all here, pure, on top of the shared G7A-12 voxel model (`solidModel`: `voxelsFromPlan`, `visibleVoxels`, `exposedFaces`).
 * Nothing in this file draws or styles anything.
 */
import { voxelKey, visibleVoxels, voxelsFromPlan, voxelsOfBox, type Voxel, type Vec, type View } from '../../signedNumbers/solids/solidModel';

export type Plan = number[][];

/** The same cells without repeats, in a stable order (z, then y, then x). */
export function uniqueVoxels(cells: readonly Voxel[]): Voxel[] {
  const seen = new Map<string, Voxel>();
  for (const cell of cells) seen.set(voxelKey(cell), [cell[0], cell[1], cell[2]]);
  return [...seen.values()].sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
}

/** How many different cubes: a cell listed twice is one cube. */
export const countVoxels = (cells: readonly Voxel[]): number => new Set(cells.map(voxelKey)).size;

export const hasVoxel = (cells: readonly Voxel[], v: Voxel): boolean => cells.some((c) => voxelKey(c) === voxelKey(v));

/** Adds a cube (nothing happens when it is already there). */
export const addVoxel = (cells: readonly Voxel[], v: Voxel): Voxel[] => uniqueVoxels([...cells, v]);

export const removeVoxel = (cells: readonly Voxel[], v: Voxel): Voxel[] => uniqueVoxels(cells.filter((c) => voxelKey(c) !== voxelKey(v)));

/** Every cube above the floor has a cube directly beneath it: nothing floats. */
export function isSupported(cells: readonly Voxel[]): boolean {
  const keys = new Set(cells.map(voxelKey));
  return cells.every(([x, y, z]) => z === 0 || keys.has(voxelKey([x, y, z - 1])));
}

/** The corner nearest the origin and the size of the smallest box that holds the solid. */
export function boundingBox(cells: readonly Voxel[]): { min: Vec; dims: Vec } {
  if (cells.length === 0) return { min: [0, 0, 0], dims: [0, 0, 0] };
  const min = [0, 1, 2].map((k) => Math.min(...cells.map((c) => c[k]))) as Vec;
  const max = [0, 1, 2].map((k) => Math.max(...cells.map((c) => c[k]))) as Vec;
  return { min, dims: [max[0] - min[0] + 1, max[1] - min[1] + 1, max[2] - min[2] + 1] };
}

/** The dimensions when the cubes fill their bounding box exactly (a cuboid, or a cube), otherwise null. */
export function cuboidDims(cells: readonly Voxel[]): Vec | null {
  const n = countVoxels(cells);
  if (n === 0) return null;
  const { dims } = boundingBox(cells);
  return n === dims[0] * dims[1] * dims[2] ? dims : null;
}

export const isCuboidSolid = (cells: readonly Voxel[]): boolean => cuboidDims(cells) !== null;

/** Cubes in each horizontal layer, from the floor up. */
export function layerCounts(cells: readonly Voxel[]): number[] {
  const unique = uniqueVoxels(cells);
  if (unique.length === 0) return [];
  const top = Math.max(...unique.map((c) => c[2]));
  return Array.from({ length: top + 1 }, (_, z) => unique.filter((c) => c[2] === z).length);
}

export const layerOf = (cells: readonly Voxel[], z: number): Voxel[] => uniqueVoxels(cells).filter((c) => c[2] === z);

/** The cubes with no face in view from `view`: counted in the total, but not seen. */
export function hiddenCount(cells: readonly Voxel[], view: View): number {
  const unique = uniqueVoxels(cells);
  return unique.length - visibleVoxels(unique, view).length;
}

/** Heights of the columns of a supported solid, `plan[row][col]`; null when a cube floats or the solid has a gap in a column. */
export function planOf(cells: readonly Voxel[], cols: number, rows: number): Plan | null {
  if (!isSupported(cells)) return null;
  const plan: Plan = Array.from({ length: rows }, () => Array(cols).fill(0));
  for (const [x, y, z] of uniqueVoxels(cells)) {
    if (x < 0 || y < 0 || x >= cols || y >= rows) return null;
    plan[y][x] = Math.max(plan[y][x], z + 1);
  }
  return plan;
}

export const planTotal = (plan: Plan): number => plan.reduce((sum, row) => sum + row.reduce((s, h) => s + h, 0), 0);

export const planVoxels = (plan: Plan): Voxel[] => voxelsFromPlan(plan);

/** A tap on a column: one more cube on top (up to `maxHeight`), or one fewer. Never changes the plan it is given. */
export function stepColumn(plan: Plan, row: number, col: number, delta: 1 | -1, maxHeight: number): Plan {
  return plan.map((r, y) => r.map((h, x) => (y === row && x === col ? Math.min(maxHeight, Math.max(0, h + delta)) : h)));
}

export const emptyPlan = (cols: number, rows: number): Plan => Array.from({ length: rows }, () => Array(cols).fill(0));

/** "2,0,1;0,1,0": rows joined by ";", heights by ",". */
export const encodePlan = (plan: Plan): string => plan.map((row) => row.join(',')).join(';');

/** The plan of an encoded answer, or null for anything that is not a `cols` by `rows` grid of heights 0 to `maxHeight`. */
export function decodePlan(value: string, cols: number, rows: number, maxHeight: number): Plan | null {
  if (!/^\d+(,\d+)*(;\d+(,\d+)*)*$/.test(value)) return null;
  const plan = value.split(';').map((row) => row.split(',').map(Number));
  if (plan.length !== rows || plan.some((row) => row.length !== cols || row.some((h) => h > maxHeight))) return null;
  return plan;
}

/** The solid of a full box: every cell of `dims`. */
export const boxCells = (dims: Vec): Voxel[] => voxelsOfBox(dims);

/** A solid made of the cubes of a plan, in which a cube is missing from a full box (a notch): `missing` cells are taken away. */
export function boxWithout(dims: Vec, missing: readonly Voxel[]): Voxel[] {
  const gone = new Set(missing.map(voxelKey));
  return voxelsOfBox(dims).filter((c) => !gone.has(voxelKey(c)));
}

/** Plans whose heights are a staircase or a random supported stack with cubes in every column (never empty). */
export function randomPlan(random: () => number, cols: number, rows: number, maxHeight: number): Plan {
  const int = (lo: number, hi: number) => lo + Math.floor(random() * (hi - lo + 1));
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => int(1, maxHeight)));
}
