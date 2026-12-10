/**
 * Volume of boxes and cubes (G4G-08, V05-V23): exact whole-number arithmetic. The volume of a box, every box of a given
 * volume (with and without turned copies), missing dimensions, the integer side of a square or cube found with
 * multiplication facts (never a root), exact tiling by identical cubes, doubling the dimensions, and the difference
 * between enough volume and a real fit. Pure; shared by Grade 4 and Grade 7.
 */
import type { Vec } from '../../signedNumbers/solids/solidModel';

export const boxVolume = ([a, b, c]: Vec): number => a * b * c;

/** One layer: the base of the box, the cubes that stand on the floor. */
export const layerSize = ([a, b]: Vec): number => a * b;

/** The dimensions sorted, so that a box and its turned copies compare equal. */
export const sortedDims = (dims: readonly number[]): Vec => [...dims].sort((x, y) => x - y) as Vec;
export const sameBox = (a: readonly number[], b: readonly number[]): boolean => sortedDims(a).join() === sortedDims(b).join();

/** Every box with whole dimensions a <= b <= c and exactly this volume (turned copies are one box). */
export function boxesOfVolume(volume: number): Vec[] {
  const out: Vec[] = [];
  for (let a = 1; a * a * a <= volume; a += 1) {
    if (volume % a !== 0) continue;
    for (let b = a; a * b * b <= volume; b += 1) {
      if ((volume / a) % b !== 0) continue;
      out.push([a, b, volume / a / b]);
    }
  }
  return out;
}

/** Every ordered triple (a, b, c) of whole numbers up to `max` with a * b * c = volume. */
export function triplesOfVolume(volume: number, max: number): Vec[] {
  const out: Vec[] = [];
  for (let a = 1; a <= max; a += 1) {
    if (volume % a !== 0) continue;
    for (let b = 1; b <= max; b += 1) {
      if ((volume / a) % b !== 0) continue;
      const c = volume / a / b;
      if (c >= 1 && c <= max) out.push([a, b, c]);
    }
  }
  return out;
}

/** The third dimension when the volume and two dimensions are known; null when it is not a whole number. */
export function missingDimension(volume: number, a: number, b: number): number | null {
  const base = a * b;
  return base > 0 && volume % base === 0 ? volume / base : null;
}

/** The whole number that times itself is `area` (found by trying, a multiplication fact), or null. */
export function squareSide(area: number): number | null {
  for (let e = 1; e * e <= area; e += 1) if (e * e === area) return e;
  return null;
}

/** The whole number that times itself three times is `volume`, or null. */
export function cubeEdge(volume: number): number | null {
  for (let e = 1; e * e * e <= volume; e += 1) if (e * e * e === volume) return e;
  return null;
}

/** Doubling (or tripling ...) each dimension by its own factor: the new box. */
export const scaleBox = (dims: Vec, factors: Vec): Vec => [dims[0] * factors[0], dims[1] * factors[1], dims[2] * factors[2]];

/** By how many times the volume grows when the dimensions are scaled by these factors. */
export const volumeFactor = (factors: Vec): number => factors[0] * factors[1] * factors[2];

/** Whole cubes of this edge that tile the box exactly, with no gap and no cutting: needs every dimension to be a multiple of the edge. */
export function tilingCount(box: Vec, edge: number): number | null {
  if (edge < 1 || box.some((d) => d % edge !== 0)) return null;
  return (box[0] / edge) * (box[1] / edge) * (box[2] / edge);
}

/** Every cube edge that tiles the box exactly. */
export function tilingEdges(box: Vec): number[] {
  const out: number[] = [];
  for (let e = 1; e <= Math.min(...box); e += 1) if (tilingCount(box, e) !== null) out.push(e);
  return out;
}

/** Does a box fit inside another with its edges parallel to the walls, turned in steps of 90 degrees? */
export function fitsInside(item: Vec, container: Vec): boolean {
  const a = sortedDims(item);
  const b = sortedDims(container);
  return a[0] <= b[0] && a[1] <= b[1] && a[2] <= b[2];
}

export type FitVerdict = 'fits' | 'tooMuch' | 'noFit';

/**
 * What to say about putting one solid block into a box (edges parallel to the walls). Enough volume is not enough:
 * a long thin block can have a small volume and still not fit.
 */
export function packVerdict(item: Vec, container: Vec): FitVerdict {
  if (boxVolume(item) > boxVolume(container)) return 'tooMuch';
  return fitsInside(item, container) ? 'fits' : 'noFit';
}

/** What is left when `used` of a `capacity` is taken; negative means it does not all fit. */
export const remaining = (capacity: number, used: number): number => capacity - used;

/** Outside dimensions of a hollow box with walls of `wall` on every side, to the inside dimensions. */
export const insideDims = (outside: Vec, wall: number): Vec => [outside[0] - 2 * wall, outside[1] - 2 * wall, outside[2] - 2 * wall];

/** Does `dims` have an edge of length `edge`, and the volume `volume`? (Used to accept every box that matches the description.) */
export const matchesBox = (dims: readonly number[], volume: number, edge?: number): boolean =>
  dims.length === 3 && dims.every((d) => Number.isInteger(d) && d >= 1) && dims[0] * dims[1] * dims[2] === volume && (edge === undefined || dims.includes(edge));
