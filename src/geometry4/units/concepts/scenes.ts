import { fitToStage, segmentKey, segmentsProperlyCross, validatePolygon, type Pt } from '../../math';
import type { GeoScene } from '../../scene';
import {
  STAGE,
  between,
  inStage,
  intIn,
  placeLabels,
  plus,
  polygonOutline,
  randomPolygon,
  retry,
  unit,
  type Rand,
} from './helpers';

/** A single labelled point. */
export function pointFig(r: Rand, label?: string): GeoScene {
  const scene: GeoScene = { points: [{ id: label ?? 'pt', x: between(r, 90, 230), y: between(r, 90, 230), label }] };
  return label ? placeLabels(scene) : scene;
}

/** A segment with two visible endpoints. */
export function segmentFig(r: Rand, names?: [string, string]): GeoScene {
  return retry(80, () => {
    const c = { x: between(r, 130, 190), y: between(r, 130, 190) };
    const u = unit(r() * 360);
    const h = between(r, 55, 90);
    const a = plus(c, u, -h);
    const b = plus(c, u, h);
    if (!inStage(a, 40) || !inStage(b, 40)) return null;
    const [ia, ib] = names ?? ['a', 'b'];
    const key = segmentKey(ia, ib);
    const scene: GeoScene = {
      points: [
        { id: ia, ...a, label: names?.[0] },
        { id: ib, ...b, label: names?.[1] },
      ],
      segments: [{ id: key, a: ia, b: ib }],
    };
    return names ? placeLabels(scene) : scene;
  }, 'segment');
}

/** A ray: one visible endpoint and an arrowhead where it leaves the figure. */
export function rayFig(r: Rand, names?: [string, string]): GeoScene {
  return retry(120, () => {
    const p = { x: between(r, 70, 250), y: between(r, 70, 250) };
    const u = unit(r() * 360);
    const q = plus(p, u, 75);
    const room = Math.min(u.x > 0 ? (STAGE - 6 - p.x) / u.x : u.x < 0 ? (6 - p.x) / u.x : Infinity, u.y > 0 ? (STAGE - 6 - p.y) / u.y : u.y < 0 ? (6 - p.y) / u.y : Infinity);
    if (!inStage(q, 34) || room < 125) return null;
    const [ip, iq] = names ?? ['o', 'q'];
    const scene: GeoScene = {
      points: [
        { id: ip, ...p, label: names?.[0] },
        { id: iq, ...q, label: names?.[1], dot: names !== undefined },
      ],
      rays: [{ id: 'ray', from: ip, through: iq }],
    };
    return names ? placeLabels(scene) : scene;
  }, 'ray');
}

/** A line: no endpoints. Two marked points are shown only when named. */
export function lineFig(r: Rand, names?: [string, string]): GeoScene {
  return retry(120, () => {
    const c = { x: between(r, 120, 200), y: between(r, 120, 200) };
    const u = unit(r() * 360);
    const a = plus(c, u, -between(r, 40, 60));
    const b = plus(c, u, between(r, 40, 60));
    if (!inStage(a, 34) || !inStage(b, 34)) return null;
    const [ia, ib] = names ?? ['a', 'b'];
    const key = segmentKey(ia, ib);
    const scene: GeoScene = {
      points: [
        { id: ia, ...a, label: names?.[0], dot: names !== undefined },
        { id: ib, ...b, label: names?.[1], dot: names !== undefined },
      ],
      lines: [{ id: key, a: ia, b: ib }],
    };
    return names ? placeLabels(scene) : scene;
  }, 'line');
}

export interface AngleOptions {
  /** Names (vertex, arm-1 point, arm-2 point). Without names the points are hidden. */
  names?: [string, string, string];
  marker?: 'arc' | 'right' | null;
  /** Fixed arm direction (degrees) for the first arm; random when omitted. */
  rotation?: number;
}

/** An angle drawn as two rays from a vertex. The size is exact: arm directions are `degrees` apart. */
export function angleFig(r: Rand, degrees: number, options: AngleOptions = {}): GeoScene {
  const { names, marker = 'arc', rotation } = options;
  return retry(200, () => {
    const phi = rotation ?? r() * 360;
    const sign = r() < 0.5 ? -1 : 1;
    const v = { x: between(r, 100, 220), y: between(r, 100, 220) };
    const p = plus(v, unit(phi), between(r, 80, 105));
    const q = plus(v, unit(phi + sign * degrees), between(r, 80, 105));
    if (!inStage(p, 36) || !inStage(q, 36)) return null;
    const [iv, ip, iq] = names ?? ['v', 'p', 'q'];
    const scene: GeoScene = {
      points: [
        { id: iv, ...v, label: names?.[0] },
        { id: ip, ...p, label: names?.[1], dot: names !== undefined },
        { id: iq, ...q, label: names?.[2], dot: names !== undefined },
      ],
      rays: [
        { id: 'arm-1', from: iv, through: ip },
        { id: 'arm-2', from: iv, through: iq },
      ],
      angles: marker ? [{ id: 'ang', vertex: iv, a: ip, b: iq, marker }] : [],
    };
    return names ? placeLabels(scene) : scene;
  }, 'angle');
}

export type LineRelation = 'parallel' | 'perpendicular' | 'intersecting';

export interface TwoLines {
  scene: GeoScene;
  /** Scene ids of the two lines. */
  ids: [string, string];
  /** Direction angles (degrees) of the two lines. */
  directions: [number, number];
}

/**
 * Two lines. `parallel`: same direction, well apart and shifted along their length.
 * `perpendicular`: exactly 90 degrees. `intersecting`: crossing at least 28 degrees away from both 0 and 90.
 */
export function twoLinesFig(r: Rand, relation: LineRelation, options: { names?: [string, string, string, string]; marker?: boolean; direction?: number; defer?: boolean } = {}): TwoLines {
  const { names, marker = false } = options;
  return retry(200, () => {
    const phi = options.direction ?? r() * 360;
    const second = relation === 'parallel' ? phi : relation === 'perpendicular' ? phi + 90 : phi + pickAngle(r);
    const u1 = unit(phi);
    const u2 = unit(second);
    const c = { x: between(r, 140, 180), y: between(r, 140, 180) };
    let c1 = c;
    let c2 = c;
    if (relation === 'parallel') {
      const n = unit(phi + 90);
      const gap = between(r, 64, 110);
      c1 = plus(plus(c, n, -gap / 2), u1, between(r, -22, 22));
      c2 = plus(plus(c, n, gap / 2), u1, between(r, -22, 22));
    }
    const ends = [plus(c1, u1, -between(r, 42, 66)), plus(c1, u1, between(r, 42, 66)), plus(c2, u2, -between(r, 42, 66)), plus(c2, u2, between(r, 42, 66))];
    if (ends.some((p) => !inStage(p, 34))) return null;
    const ids = names ?? ['p1', 'p2', 'p3', 'p4'];
    const scene: GeoScene = {
      points: ends.map((p, i) => ({ id: ids[i], ...p, label: names?.[i], dot: names !== undefined })),
      lines: [
        { id: segmentKey(ids[0], ids[1]), a: ids[0], b: ids[1] },
        { id: segmentKey(ids[2], ids[3]), a: ids[2], b: ids[3] },
      ],
      angles: [],
    };
    if (marker && relation === 'perpendicular') {
      scene.points.push({ id: 'X', ...c, dot: false });
      scene.angles = [{ id: 'right', vertex: 'X', a: ids[1], b: ids[3], marker: 'right' }];
    }
    const placed = names && !options.defer ? placeLabels(scene) : scene;
    return { scene: placed, ids: [scene.lines![0].id, scene.lines![1].id] as [string, string], directions: [phi, second] as [number, number] };
  }, 'two lines');
}

/** A crossing angle that is clearly not 90 and clearly not 0/180. */
export function pickAngle(r: Rand): number {
  return (r() < 0.5 ? 1 : -1) * (r() < 0.5 ? between(r, 30, 62) : between(r, 118, 150));
}

// ------------------------------------------------------------------ figures

export type FigureKind = 'convex' | 'concave' | 'open' | 'circle' | 'crossing';

export interface Figure {
  kind: FigureKind;
  isPolygon: boolean;
  pts: Pt[];
  circle?: { cx: number; cy: number; r: number };
  sides?: number;
}

export function makeFigure(r: Rand, kind: FigureKind, o: { size?: number; margin?: number; n?: number } = {}): Figure {
  const { size = STAGE, margin = 44 } = o;
  const opts = { size, margin, minSide: 52 };
  switch (kind) {
    case 'convex': {
      const n = o.n ?? intIn(r, 3, 6);
      return { kind, isPolygon: true, pts: randomPolygon(r, n, 'convex', opts), sides: n };
    }
    case 'concave': {
      const n = o.n ?? intIn(r, 4, 6);
      return { kind, isPolygon: true, pts: randomPolygon(r, n, 'concave', opts), sides: n };
    }
    case 'open': {
      const n = o.n ?? intIn(r, 4, 5);
      return { kind, isPolygon: false, pts: randomPolygon(r, n, 'convex', opts), sides: n };
    }
    case 'circle': {
      const radius = (size - margin * 2) / 2;
      return { kind, isPolygon: false, pts: [], circle: { cx: size / 2, cy: size / 2, r: radius } };
    }
    case 'crossing': {
      const q = randomPolygon(r, 4, 'convex', { ...opts, minSide: 60 });
      const pts = [q[0], q[2], q[1], q[3]];
      if (validatePolygon(pts).ok || !segmentsProperlyCross(pts[0], pts[1], pts[2], pts[3])) throw new Error('bowtie is not self-crossing');
      return { kind, isPolygon: false, pts, sides: 4 };
    }
  }
}

/** A figure as a scene. `open` figures are drawn as an open path; a circle gets one hidden anchor point. */
export function figureScene(fig: Figure, id = 'fig', origin: Pt = { x: 0, y: 0 }): GeoScene {
  if (fig.circle) {
    const { cx, cy, r } = fig.circle;
    return { points: [{ id: `${id}-c`, x: cx + origin.x, y: cy + origin.y, dot: false }], circles: [{ id, cx: cx + origin.x, cy: cy + origin.y, r }] };
  }
  const pts = fig.pts.map((p) => ({ x: p.x + origin.x, y: p.y + origin.y }));
  return polygonOutline(pts, id, { open: fig.kind === 'open' });
}

export const bounds = (pts: readonly Pt[]) => {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
};

export { fitToStage };
