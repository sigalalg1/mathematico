/**
 * Surface area of boxes in whole units (G4G-07): the area of each face, the three pairs of opposite faces, the
 * total, the cube and its reverse (from the surface back to the edge with multiplication facts, no roots), an open
 * box. The exact rational versions are `surfaceOf` and `faceAreasOf` in the solid model; these are the integer
 * forms a Grade 4 activity uses, and the tests check them against counting the unit squares of the solid.
 */
import { exposedFaces, voxelsOfBox, type Vec } from '../../signedNumbers/solids/solidModel';

/** Areas of the three kinds of face, in the order length x width, length x height, width x height. */
export const pairAreas = ([a, b, c]: Vec): [number, number, number] => [a * b, a * c, b * c];

/** Each pair of opposite faces counts twice: 2(ab + ac + bc). */
export const surfaceArea = (dims: Vec): number => 2 * pairAreas(dims).reduce((sum, area) => sum + area, 0);

/** The six faces one by one, in the order of the face ids: x0, x1, y0, y1, z0, z1. */
export const sixFaceAreas = ([a, b, c]: Vec): number[] => [b * c, b * c, a * c, a * c, a * b, a * b];

/** The surface area counted unit square by unit square: every unit face with no cube against it. */
export const surfaceByUnitSquares = (dims: Vec): number => exposedFaces(voxelsOfBox(dims));

export const cubeSurface = (edge: number): number => 6 * edge * edge;

/**
 * The edge of the cube whose surface area is `total`: divide by 6 and find the number that multiplies by itself to
 * give the result. Null when total / 6 is not a whole number made that way.
 */
export function cubeEdgeFromSurface(total: number): number | null {
  if (!Number.isInteger(total) || total <= 0 || total % 6 !== 0) return null;
  const face = total / 6;
  for (let edge = 1; edge * edge <= face; edge += 1) if (edge * edge === face) return edge;
  return null;
}

/** Does six times the area of this face give the surface area? Always for a cube; for other boxes only by coincidence. */
export const sixTimesFaceWorks = (dims: Vec, face: number): boolean => 6 * pairAreas(dims)[face] === surfaceArea(dims);
export const anySixTimesWorks = (dims: Vec): boolean => [0, 1, 2].some((face) => sixTimesFaceWorks(dims, face));

/** A box without its lid (the face of area `ofPair` is missing): the surface area of the five faces. */
export const openSurfaceArea = (dims: Vec, missingPair: 0 | 1 | 2): number => surfaceArea(dims) - pairAreas(dims)[missingPair];

/** The faces (0 = ab, 1 = ac, 2 = bc) with a given area. */
export const pairsWithArea = (dims: Vec, area: number): number[] => pairAreas(dims).flatMap((a, i) => (a === area ? [i] : []));
