import type { GeoScene } from '../../scene';
import { buildScene, concavePolygon, diagonalSegment, diagonalsOf, isHorizontal, makePolygon, placementOf, untilLegible, type Random } from './geometry';

export interface TrueFalseStatement {
  id: string;
  truth: boolean;
  /** Letters interpolated into the statement text (shown left-to-right inside a Hebrew sentence). */
  params?: Record<string, string>;
  scene?: (random: Random) => GeoScene;
}

/** Statements are keyed `geometry4.diagonals.tf.<id>.text` / `.why` (the explanation shown for both answers). */
export const TRUE_FALSE_STATEMENTS: TrueFalseStatement[] = [
  {
    id: 'insideOnly',
    truth: false,
    scene: (random) =>
      untilLegible(() => {
        const poly = concavePolygon(random, [4, 5]);
        const outside = diagonalsOf(poly).filter((k) => placementOf(poly, k) === 'outside');
        const key = outside.length > 0 ? outside[Math.floor(random() * outside.length)] : diagonalsOf(poly)[0];
        return { scene: buildScene(poly, { segments: [diagonalSegment(key)] }) };
      }).scene,
  },
  { id: 'adjacent', truth: false },
  {
    id: 'triangleNone',
    truth: true,
    scene: (random) =>
      untilLegible(() => ({ scene: buildScene(makePolygon(random, { n: 3, shape: 'irregular', rotation: random() < 0.5 ? 'tilted' : 'upright' })) })).scene,
  },
  {
    id: 'horizontalOk',
    truth: true,
    scene: (random) =>
      untilLegible(() => {
        const poly = makePolygon(random, { n: random() < 0.5 ? 4 : 5, shape: 'symmetric', rotation: random() < 0.5 ? 0 : 180 });
        const key = diagonalsOf(poly).find((k) => isHorizontal(poly, k))!;
        return { scene: buildScene(poly, { segments: [diagonalSegment(key)] }) };
      }).scene,
  },
  { id: 'sameReverse', truth: true, params: { a: 'AC', b: 'CA' } },
  { id: 'quadTwo', truth: true },
  { id: 'midSide', truth: false },
  { id: 'severalFromVertex', truth: true },
  {
    id: 'firstLast',
    truth: false,
    params: { poly: 'ABCDE', seg: 'AE' },
    scene: (random) =>
      untilLegible(() => {
        const poly = makePolygon(random, { n: 5, shape: 'irregular', rotation: random() < 0.5 ? 'tilted' : 'upright' });
        return { scene: buildScene({ ...poly, ids: ['A', 'B', 'C', 'D', 'E'] }) };
      }).scene,
  },
  { id: 'moreVertices', truth: true },
  { id: 'turnChanges', truth: false },
];
