/** Figure builders for the Lines unit: multi-segment diagrams, pair figures, point-grid scenes. */
import type { GeoScene } from '../../scene';
import { sub, type Pt } from '../../math';
import {
  LETTERS,
  chance,
  makePair,
  pickGroupDirections,
  pickRotation,
  placeSegments,
  relationOf,
  renderSegments,
  shuffled,
  type PairMode,
  type R,
  type Relation,
  type Seg,
} from './geometry';

export interface GroupFigure {
  /** World (integer) segments, in letter order a, b, c... */
  segs: Seg[];
  scene: GeoScene;
  /** Direction group of every segment. */
  group: number[];
  ids: string[];
}

/**
 * Several labelled segments grouped by direction: members of a group are parallel,
 * groups are perpendicular where `perpOf` says so and clearly oblique otherwise.
 * Segments never touch; letters are shuffled so the layout carries no pattern.
 */
export function groupFigure(
  r: R,
  sizes: number[],
  perpOf: (number | undefined)[] = [],
  opts: { accept?: (segs: Seg[]) => boolean } = {},
): GroupFigure {
  const total = sizes.reduce((s, n) => s + n, 0);
  const lengths = total >= 5 ? { minLen: 3.6, maxLen: 8 } : { minLen: 4.2, maxLen: 9.5 };
  for (let attempt = 0; attempt < 150; attempt += 1) {
    const dirs = pickGroupDirections(
      r,
      sizes.map((_, i) => ({ perpOf: perpOf[i] })),
    );
    const flat = sizes.flatMap((n, g) => Array.from({ length: n }, () => g));
    const placed = placeSegments(
      r,
      flat.map((g) => dirs[g]),
      { gap: 2.2, attempts: 12, ...lengths, accept: opts.accept },
    );
    if (!placed) continue;
    const order = shuffled(
      r,
      placed.map((_, i) => i),
    );
    const segs = order.map((i) => placed[i]);
    const group = order.map((i) => flat[i]);
    const scene = renderSegments(segs, { rotation: pickRotation(r), mirror: chance(r, 0.5), labels: true });
    if (!scene) continue;
    return { segs, scene, group, ids: LETTERS.slice(0, segs.length) };
  }
  throw new Error('groupFigure: could not lay out the figure');
}

export function relationBetween(fig: { segs: Seg[] }, i: number, j: number): Relation {
  return relationOf(fig.segs[i], fig.segs[j]);
}

/** A pair of unlabelled segments (or the infinite lines through them). */
export function pairScene(r: R, rel: Relation, mode: PairMode, asLines = false, accept?: (s: Seg, t: Seg) => boolean): { scene: GeoScene; segs: [Seg, Seg] } {
  const segs = makePair(r, rel, mode, { accept });
  const scene = renderSegments(segs, { rotation: pickRotation(r), mirror: chance(r, 0.5) });
  if (!scene) throw new Error('pairScene: render failed');
  if (asLines) {
    return {
      segs,
      scene: {
        points: scene.points.map((p) => ({ ...p, dot: false })),
        lines: [
          { id: 'a', a: 'p0', b: 'p1' },
          { id: 'b', a: 'p2', b: 'p3' },
        ],
      },
    };
  }
  return { segs, scene };
}

/** Same pair with the letters a and b drawn beside the segments (retries until the letters are clear). */
export function labelledPair(r: R, rel: Relation, mode: PairMode, accept?: (s: Seg, t: Seg) => boolean): { scene: GeoScene; segs: [Seg, Seg] } {
  for (let i = 0; i < 80; i += 1) {
    const segs = makePair(r, rel, mode, { accept });
    const scene = renderSegments(segs, { rotation: pickRotation(r), mirror: chance(r, 0.5), labels: true });
    if (scene) return { segs, scene };
  }
  throw new Error('labelledPair: failed');
}

/** A small unlabelled picture for an answer option. */
export function thumbScene(segs: readonly Seg[], rotation: number, mirror: boolean): GeoScene {
  const scene = renderSegments(segs, { rotation, mirror, margin: 52 });
  if (!scene) throw new Error('thumbScene: render failed');
  return scene;
}

// ------------------------------------------------------------------ point grid scenes

export const GRID = { cols: 8, rows: 8, spacing: 34, originX: 24, originY: 24 } as const;
export const gridPx = (g: number): number => GRID.originX + g * GRID.spacing;

export interface GridPoint extends Pt {
  id: string;
  label?: string;
}

export function gridScene(points: readonly GridPoint[], segments: [string, string][] = [], openPath?: string[]): GeoScene {
  return {
    points: points.map((p) => ({ id: p.id, x: gridPx(p.x), y: gridPx(p.y), label: p.label })),
    segments: segments.map(([a, b]) => ({ id: `${a}-${b}`, a, b })),
    polygons: openPath ? [{ id: 'path', vertices: openPath, open: true }] : undefined,
    grid: { ...GRID },
  };
}

/** Every integer point of the 9x9 grid. */
export const ALL_GRID_POINTS: Pt[] = Array.from({ length: (GRID.cols + 1) * (GRID.rows + 1) }, (_, i) => ({ x: Math.floor(i / (GRID.rows + 1)), y: i % (GRID.rows + 1) }));

export const inGrid = (p: Pt): boolean => Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= 0 && p.y >= 0 && p.x <= GRID.cols && p.y <= GRID.rows;

export const vec = (a: Pt, b: Pt): Pt => sub(b, a);
