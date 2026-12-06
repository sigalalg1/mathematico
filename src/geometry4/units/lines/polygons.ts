/** Integer polygons for "sides of a polygon" tasks, with exact side relationships. */
import { areParallel, areSameLine, arePerpendicular, centroidOf, dist, fitToStage, segmentKey, validatePolygon, type Pt } from '../../math';
import type { GeoScene } from '../../scene';
import { chance, distanceToSegment, int, isUnambiguous, pick, type R, type Seg } from './geometry';

export interface PolygonFigure {
  /** World (integer) vertices in order. */
  pts: Pt[];
  /** Vertex letters A, B, C... */
  letters: string[];
  scene: GeoScene;
  /** Side i joins vertex i to vertex i+1; `sideId(i)` is its scene segment id (e.g. "A-B"). */
  sideIds: string[];
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export const sideSeg = (pts: readonly Pt[], i: number): Seg => ({ a: pts[i], b: pts[(i + 1) % pts.length] });

/** Index sets of sides parallel / perpendicular to side i (exact, computed from coordinates). */
export function sideRelations(pts: readonly Pt[], i: number): { parallel: number[]; perpendicular: number[] } {
  const s = sideSeg(pts, i);
  const parallel: number[] = [];
  const perpendicular: number[] = [];
  for (let j = 0; j < pts.length; j += 1) {
    if (j === i) continue;
    const t = sideSeg(pts, j);
    if (areParallel(s.a, s.b, t.a, t.b)) parallel.push(j);
    else if (arePerpendicular(s.a, s.b, t.a, t.b)) perpendicular.push(j);
  }
  return { parallel, perpendicular };
}

export type PolygonKind = 'rectangle' | 'parallelogram' | 'trapezoid' | 'rightTrapezoid' | 'lShape' | 'house' | 'rightQuad';

export function templatePolygon(r: R, kind: PolygonKind): Pt[] {
  switch (kind) {
    case 'rectangle': {
      const w = int(r, 4, 9);
      const h = int(r, 2, 6);
      return [
        { x: 0, y: 0 },
        { x: w, y: 0 },
        { x: w, y: h },
        { x: 0, y: h },
      ];
    }
    case 'parallelogram': {
      const w = int(r, 4, 7);
      const h = int(r, 2, 5);
      const s = int(r, 1, 3) * (chance(r, 0.5) ? 1 : -1);
      return [
        { x: 0, y: 0 },
        { x: w, y: 0 },
        { x: w + s, y: h },
        { x: s, y: h },
      ];
    }
    case 'trapezoid': {
      const w1 = int(r, 6, 10);
      const w2 = int(r, 2, w1 - 3);
      const o = int(r, 0, w1 - w2);
      const h = int(r, 2, 5);
      return [
        { x: 0, y: 0 },
        { x: w1, y: 0 },
        { x: o + w2, y: h },
        { x: o, y: h },
      ];
    }
    case 'rightTrapezoid': {
      const w1 = int(r, 6, 10);
      const w2 = int(r, 2, w1 - 3);
      const h = int(r, 3, 6);
      return [
        { x: 0, y: 0 },
        { x: w1, y: 0 },
        { x: w2, y: h },
        { x: 0, y: h },
      ];
    }
    case 'lShape': {
      const w = int(r, 6, 9);
      const h = int(r, 6, 9);
      const w2 = int(r, 2, w - 3);
      const h1 = int(r, 2, h - 3);
      return [
        { x: 0, y: 0 },
        { x: w, y: 0 },
        { x: w, y: h1 },
        { x: w2, y: h1 },
        { x: w2, y: h },
        { x: 0, y: h },
      ];
    }
    case 'house': {
      const p = int(r, 2, 4);
      const roof = int(r, 1, 4);
      const h = int(r, 3, 5);
      return [
        { x: 0, y: 0 },
        { x: 2 * p, y: 0 },
        { x: 2 * p, y: h },
        { x: p, y: h + roof },
        { x: 0, y: h },
      ];
    }
    case 'rightQuad': {
      const w = int(r, 4, 8);
      const h = int(r, 3, 6);
      return [
        { x: 0, y: 0 },
        { x: w, y: 0 },
        { x: w, y: h },
        { x: int(r, -3, w - 2), y: int(r, h + 1, h + 5) },
      ];
    }
  }
}

/** Every pair of sides is exactly parallel/perpendicular or clearly oblique, no two sides are collinear. */
export function isClearPolygon(pts: readonly Pt[]): boolean {
  if (!validatePolygon(pts).ok) return false;
  for (let i = 0; i < pts.length; i += 1) {
    for (let j = i + 1; j < pts.length; j += 1) {
      const s = sideSeg(pts, i);
      const t = sideSeg(pts, j);
      if (areSameLine(s.a, s.b, t.a, t.b)) return false;
      if (!isUnambiguous(s, t)) return false;
    }
  }
  return true;
}

/** Draws the polygon (rotated, shifted start letter) as selectable sides; null when a letter would collide. */
export function renderPolygon(r: R, world: readonly Pt[], rotation: number, mirror: boolean, shift: number): PolygonFigure | null {
  const n = world.length;
  const ordered = world.map((_, k) => world[(k + shift) % n]);
  const fx = mirror ? -1 : 1;
  const fitted = fitToStage(
    ordered.map((p) => ({ x: p.x * fx, y: p.y })),
    { rotation, margin: 50 },
  );
  const letters = LETTERS.slice(0, n);
  const center = centroidOf(fitted);
  // Letter positions as the canvas places them (20 px away from the centre).
  const labelPts = fitted.map((p) => {
    const ang = Math.atan2(p.y - center.y, p.x - center.x);
    return { x: p.x + Math.cos(ang) * 20, y: p.y + Math.sin(ang) * 20 };
  });
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      if (j > i && dist(labelPts[i], labelPts[j]) < 22) return null;
      // keep a letter off every side that does not end at its own vertex
      if (j !== i && (j + 1) % n !== i && distanceToSegment(labelPts[i], fitted[j], fitted[(j + 1) % n]) < 12) return null;
    }
  }
  const sideIds = fitted.map((_, i) => segmentKey(letters[i], letters[(i + 1) % n]));
  const scene: GeoScene = {
    points: fitted.map((p, i) => ({ id: letters[i], x: p.x, y: p.y, label: letters[i] })),
    segments: fitted.map((_, i) => ({ id: sideIds[i], a: letters[i], b: letters[(i + 1) % n] })),
  };
  void r;
  return { pts: ordered, letters, scene, sideIds };
}

export const POLYGON_KINDS: PolygonKind[] = ['rectangle', 'parallelogram', 'trapezoid', 'rightTrapezoid', 'lShape', 'house', 'rightQuad'];

/** A clear, rendered polygon of one of the given kinds. */
export function randomPolygon(r: R, kinds: readonly PolygonKind[] = POLYGON_KINDS): PolygonFigure & { kind: PolygonKind } {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const kind = pick(r, kinds);
    const world = templatePolygon(r, kind);
    if (!isClearPolygon(world)) continue;
    const rotation = chance(r, 0.35) ? 0 : int(r, 1, 71) * 5;
    const figure = renderPolygon(r, world, rotation, chance(r, 0.5), int(r, 0, world.length - 1));
    if (figure) return { ...figure, kind };
  }
  throw new Error('randomPolygon: failed');
}
