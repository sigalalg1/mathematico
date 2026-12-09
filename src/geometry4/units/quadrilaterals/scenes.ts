/**
 * Scene builders for the Quadrilaterals unit. The markings a figure shows
 * (right-angle markers, equal-side ticks, parallel arrows) are derived from the
 * exact facts of its coordinates, never from the kind the generator asked for.
 *
 * Ids: with letters, vertex i is the point "A".."D" and side i is the segment
 * `segmentKey` of its two letters ("A-B", "B-C", "C-D", "A-D"); without
 * letters they are `q0..q3` and `s0..s3`.
 */
import { fitToStage, segmentKey, type Pt } from '../../math';
import type { GeoScene, SceneAngle, ScenePoint, SceneSegment } from '../../scene';
import { quadFacts, type QuadFacts } from '../../exact';
import { GRID, gridPx } from '../lines/figures';
import type { Rand } from './figures';

export const STAGE = 320;
export const VERTEX_LETTERS = ['A', 'B', 'C', 'D'];

export const pointId = (i: number, letters: boolean): string => (letters ? VERTEX_LETTERS[i % 4] : `q${i % 4}`);
export const sideId = (i: number, letters: boolean): string => (letters ? segmentKey(VERTEX_LETTERS[i % 4], VERTEX_LETTERS[(i + 1) % 4]) : `s${i % 4}`);
/** "AB" for side 0, "BC" for side 1, "CD", "DA". */
export const sideName = (i: number): string => `${VERTEX_LETTERS[i % 4]}${VERTEX_LETTERS[(i + 1) % 4]}`;

export interface InfoMarks {
  /** Square markers at every exact right angle. */
  right?: boolean;
  /** The same number of ticks on sides of exactly equal length. */
  ticks?: boolean;
  /** The same number of arrows on sides that are parallel. */
  parallel?: boolean;
}

export interface QuadSceneOptions {
  /** Display-only turn in degrees. Turning keeps every fact. */
  rotation?: number;
  info?: InfoMarks;
  letters?: boolean;
  margin?: number;
}

function addInfo(segments: SceneSegment[], angles: SceneAngle[], facts: QuadFacts, info: InfoMarks, letters: boolean): void {
  if (info.ticks) {
    // Groups of sides with the same squared length; only groups of two or more get ticks.
    const groups = new Map<number, number[]>();
    facts.sidesSq.forEach((s, i) => groups.set(s, [...(groups.get(s) ?? []), i]));
    let next: 1 | 2 | 3 = 1;
    for (const members of groups.values()) {
      if (members.length < 2) continue;
      for (const i of members) segments[i].ticks = next;
      next = Math.min(3, next + 1) as 1 | 2 | 3;
    }
  }
  if (info.parallel) {
    let next: 1 | 2 = 1;
    facts.parallelPairs.forEach((isParallel, pair) => {
      if (!isParallel) return;
      segments[pair].parallelMarks = next;
      segments[pair + 2].parallelMarks = next;
      next = 2;
    });
  }
  if (info.right) {
    for (const i of facts.rightCorners) angles.push({ id: `r${i}`, vertex: pointId(i, letters), a: pointId(i + 3, letters), b: pointId(i + 1, letters), marker: 'right' });
  }
}

function build(placed: readonly Pt[], facts: QuadFacts, letters: boolean, info: InfoMarks, outline: boolean): Pick<GeoScene, 'points' | 'segments' | 'angles' | 'polygons'> {
  const points: ScenePoint[] = placed.map((p, i) => ({ id: pointId(i, letters), ...p, label: letters ? VERTEX_LETTERS[i] : undefined }));
  const segments: SceneSegment[] = outline ? placed.map((_, i) => ({ id: sideId(i, letters), a: pointId(i, letters), b: pointId(i + 1, letters) })) : [];
  const angles: SceneAngle[] = [];
  if (outline) addInfo(segments, angles, facts, info, letters);
  return { points, segments, angles, polygons: outline ? [{ id: 'fig', vertices: points.map((p) => p.id) }] : undefined };
}

/** One quadrilateral, fitted to the stage (and optionally turned). */
export function quadScene(pts: readonly Pt[], { rotation = 0, info = {}, letters = true, margin = 56 }: QuadSceneOptions = {}): GeoScene {
  const facts = quadFacts(pts);
  if (!facts) throw new Error('quadScene: not a quadrilateral on whole-number points');
  const placed = fitToStage(pts, { rotation, size: STAGE, margin });
  return build(placed, facts, letters, info, true);
}

/** Moves lattice points so the figure sits at a random spot inside the 0..8 grid. */
export function placeOnGrid(r: Rand, pts: readonly Pt[]): Pt[] {
  const w = Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x));
  const h = Math.max(...pts.map((p) => p.y)) - Math.min(...pts.map((p) => p.y));
  const ox = Math.floor(r() * (GRID.cols - w + 1)) - Math.min(...pts.map((p) => p.x));
  const oy = Math.floor(r() * (GRID.rows - h + 1)) - Math.min(...pts.map((p) => p.y));
  return pts.map((p) => ({ x: p.x + ox, y: p.y + oy }));
}

export interface GridQuadOptions {
  letters?: boolean;
  info?: InfoMarks;
  /** Draw the outline as sides (default true). */
  outline?: boolean;
}

/** A quadrilateral on the dotted grid; `pts` are grid coordinates (0..8). */
export function gridQuadScene(pts: readonly Pt[], { letters = true, info = {}, outline = true }: GridQuadOptions = {}): GeoScene {
  const facts = quadFacts(pts);
  if (!facts) throw new Error('gridQuadScene: not a quadrilateral on whole-number points');
  const placed = pts.map((p) => ({ x: gridPx(p.x), y: gridPx(p.y) }));
  return { ...build(placed, facts, letters, info, outline), grid: { ...GRID } };
}
