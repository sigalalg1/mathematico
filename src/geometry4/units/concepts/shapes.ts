import { centroidOf, classifyTriangle, fitToStage, segmentKey, type AngleClass, type Pt, type SideClass } from '../../math';
import type { GeoScene, SceneAngle } from '../../scene';
import {
  STAGE,
  angleKindAt,
  between,
  chance,
  deg,
  intIn,
  interiorAngle,
  letters,
  minSideLength,
  pick,
  placeLabels,
  polygonOutline,
  polygonSegments,
  randomPolygon,
  retry,
  sideId,
  type AngleKind,
  type Rand,
} from './helpers';

// -------------------------------------------------------- polygons with angles

/** Right-angled templates (integer coordinates), so right angles are exact. */
function rightTemplate(r: Rand): Pt[] {
  const kind = pick(r, ['trapezoid', 'triangle', 'house']);
  const flip = chance(r) ? -1 : 1;
  let pts: Pt[];
  if (kind === 'trapezoid') {
    const a = intIn(r, 5, 8);
    const b = intIn(r, 2, 3);
    const h = intIn(r, 3, 5);
    pts = [{ x: 0, y: 0 }, { x: a, y: 0 }, { x: b, y: h }, { x: 0, y: h }];
  } else if (kind === 'triangle') {
    pts = [{ x: 0, y: 0 }, { x: intIn(r, 3, 6), y: 0 }, { x: 0, y: intIn(r, 2, 4) }];
    if (pts[1].x === pts[2].y) pts[1].x += 1;
  } else {
    const w = intIn(r, 4, 6);
    const h = intIn(r, 3, 4);
    pts = [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: w / 2, y: h + intIn(r, 1, 2) }, { x: 0, y: h }];
  }
  return pts.map((p) => ({ x: p.x * flip, y: p.y }));
}

export interface AnglePolygon {
  pts: Pt[];
  names: string[];
  kinds: AngleKind[];
}

/**
 * A convex polygon whose angles are all clearly acute, right or obtuse: a "right" angle is exact,
 * every other angle is at least 20 degrees from 90. When `want` is given, at least one angle of
 * that kind exists and at least one does not.
 */
export function anglePolygon(r: Rand, want?: AngleKind, ns: number[] = [3, 4, 5]): AnglePolygon {
  return retry(300, () => {
    const pts =
      want === 'right' || (want === undefined && chance(r, 0.35))
        ? fitToStage(rightTemplate(r), { rotation: r() * 360, margin: 58 })
        : tryPolygon(r, pick(r, ns));
    if (!pts) return null;
    const kinds: AngleKind[] = [];
    for (let i = 0; i < pts.length; i += 1) {
      const k = angleKindAt(pts, i);
      if (k === 'reflex') return null;
      const a = interiorAngle(pts, i);
      if (k !== 'right' && Math.abs(a - 90) < 20) return null;
      if (a < 28 || a > 160) return null;
      kinds.push(k);
    }
    if (minSideLength(pts) < 62) return null;
    if (want && (!kinds.includes(want) || kinds.every((k) => k === want))) return null;
    if (hitCentresTooClose(pts)) return null;
    return { pts, names: letters(r, pts.length), kinds };
  }, 'polygon with angles');
}

const tryPolygon = (r: Rand, n: number): Pt[] | null => {
  try {
    return randomPolygon(r, n, 'convex', { margin: 58, minSide: 66, irregular: true, angleOk: (a) => Math.abs(a - 90) >= 20 && a >= 28 && a <= 160 });
  } catch {
    return null;
  }
};

/** Tap targets of the angle markers sit 30px inside each vertex; neighbours must not overlap. */
function hitCentresTooClose(pts: readonly Pt[]): boolean {
  const n = pts.length;
  const centres = pts.map((p, i) => {
    const prev = pts[(i + n - 1) % n];
    const next = pts[(i + 1) % n];
    const ua = unitVec(prev, p);
    const ub = unitVec(next, p);
    const bis = { x: ua.x + ub.x, y: ua.y + ub.y };
    const l = Math.hypot(bis.x, bis.y) || 1;
    return { x: p.x + (bis.x / l) * 30, y: p.y + (bis.y / l) * 30 };
  });
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) if (Math.hypot(centres[i].x - centres[j].x, centres[i].y - centres[j].y) < 44) return true;
    for (let j = 0; j < n; j += 1) if (j !== i && Math.hypot(centres[i].x - pts[j].x, centres[i].y - pts[j].y) < 24) return true;
  }
  return false;
}
const unitVec = (from: Pt, to: Pt): Pt => {
  const d = { x: from.x - to.x, y: from.y - to.y };
  const l = Math.hypot(d.x, d.y) || 1;
  return { x: d.x / l, y: d.y / l };
};

export const angleId = (name: string): string => `ang-${name}`;

/** Polygon sides as segments, letters on the vertices, and an arc marker on every angle (or only the listed ones). */
export function polygonWithAngles(poly: AnglePolygon, only?: readonly string[]): GeoScene {
  const base = polygonSegments(poly.pts, poly.names);
  const n = poly.names.length;
  const angles: SceneAngle[] = poly.names
    .map((name, i) => ({ id: angleId(name), vertex: name, a: poly.names[(i + n - 1) % n], b: poly.names[(i + 1) % n], marker: 'arc' as const }))
    .filter((a) => !only || only.includes(a.vertex));
  return placeLabels({ ...base, angles });
}

// ----------------------------------------------------------------- triangles

export type TriangleKind = 'equilateral' | 'isosceles' | 'scalene' | 'right' | 'acute' | 'obtuse';

export interface TriangleFig {
  scene: GeoScene;
  pts: Pt[];
  sides: SideClass;
  angles: AngleClass;
}

const ids3 = ['a', 'b', 'c'] as const;

function triangleCoords(r: Rand, kind: TriangleKind): Pt[] {
  switch (kind) {
    case 'equilateral':
      return [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0.5, y: Math.sqrt(3) / 2 }];
    case 'isosceles': {
      const h = chance(r) ? between(r, 0.6, 0.72) : between(r, 1.05, 1.8);
      return [{ x: -0.5, y: 0 }, { x: 0.5, y: 0 }, { x: 0, y: h }];
    }
    case 'right': {
      const k = between(r, 1.45, 2.4);
      return [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: k }];
    }
    case 'obtuse': {
      const t = between(r, 114, 142);
      const k = chance(r) ? between(r, 0.45, 0.7) : between(r, 1.35, 1.9);
      return [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: k * Math.cos((t * Math.PI) / 180), y: -k * Math.sin((t * Math.PI) / 180) }];
    }
    case 'acute':
    case 'scalene': {
      const acute = kind === 'acute';
      return retry(6000, () => {
        const hi = acute ? 74 : 84;
        const a1 = between(r, 32, hi);
        const a2 = between(r, 32, hi);
        const a3 = 180 - a1 - a2;
        if (a3 < 32 || a3 > hi) return null;
        const s = [Math.sin((a1 * Math.PI) / 180), Math.sin((a2 * Math.PI) / 180), Math.sin((a3 * Math.PI) / 180)];
        if (!acute) for (let i = 0; i < 3; i += 1) for (let j = i + 1; j < 3; j += 1) if (Math.abs(s[i] / s[j] - 1) < 0.12 && Math.abs(s[j] / s[i] - 1) < 0.12) return null;
        // Side lengths proportional to sin of the opposite angle: put side s[2] on the x axis.
        const base = s[2];
        const x = (s[1] * s[1] - s[0] * s[0] + base * base) / (2 * base);
        const y = Math.sqrt(Math.max(0, s[1] * s[1] - x * x));
        return [{ x: 0, y: 0 }, { x: base, y: 0 }, { x, y }];
      }, 'scalene triangle');
    }
  }
}

/**
 * A triangle of the requested kind on exact coordinates, rotated and mirrored at random.
 * `marks: 'sides'` adds equal-length ticks, `marks: 'angles'` adds the angle markers (a square on a right angle).
 */
export function triangleFig(r: Rand, kind: TriangleKind, marks: 'sides' | 'angles' | 'none' = 'none'): TriangleFig {
  const raw = triangleCoords(r, kind);
  const mirrored = chance(r) ? raw.map((p) => ({ x: -p.x, y: p.y })) : raw;
  const pts = fitToStage(mirrored, { rotation: r() * 360, margin: 52 });
  const info = classifyTriangle(pts[0], pts[1], pts[2]);
  const expectSides: SideClass | null = kind === 'equilateral' ? 'equilateral' : kind === 'isosceles' ? 'isosceles' : kind === 'scalene' ? 'scalene' : null;
  const expectAngles: AngleClass | null = kind === 'right' ? 'right' : kind === 'obtuse' ? 'obtuse' : kind === 'acute' ? 'acute' : null;
  if (!info.valid || (expectSides && info.sides !== expectSides) || (expectAngles && info.angles !== expectAngles)) throw new Error(`triangle ${kind} failed validation`);
  const segs = [0, 1, 2].map((i) => ({ id: segmentKey(ids3[i], ids3[(i + 1) % 3]), a: ids3[i], b: ids3[(i + 1) % 3], ticks: undefined as 1 | 2 | 3 | undefined }));
  if (marks === 'sides') {
    if (kind === 'equilateral') segs.forEach((s) => (s.ticks = 1));
    else if (kind === 'isosceles') {
      // sides opposite vertices: the two equal ones are those touching the apex.
      const apex = info.apex!;
      segs.forEach((s, i) => {
        if (i === apex || (i + 1) % 3 === apex) s.ticks = 1;
      });
    } else if (kind === 'scalene') {
      const order = [0, 1, 2].sort((i, j) => info.lengths[(i + 2) % 3] - info.lengths[(j + 2) % 3]);
      order.forEach((segIndex, rank) => (segs[segIndex].ticks = (rank + 1) as 1 | 2 | 3));
    }
  }
  const angles: SceneAngle[] = [];
  if (marks === 'angles') {
    for (let i = 0; i < 3; i += 1) {
      const k = angleKindAt(pts, i);
      if (kind === 'right' && k !== 'right') continue;
      if (kind === 'obtuse' && k !== 'obtuse') continue;
      angles.push({ id: `ang-${ids3[i]}`, vertex: ids3[i], a: ids3[(i + 2) % 3], b: ids3[(i + 1) % 3], marker: k === 'right' ? 'right' : 'arc' });
    }
  }
  return {
    scene: { points: pts.map((p, i) => ({ id: ids3[i], ...p, dot: false })), segments: segs, angles },
    pts,
    sides: info.sides,
    angles: info.angles,
  };
}

// ------------------------------------------------------ perimeter and area art

/** Convex polygon drawn with a dashed path around it: the perimeter. */
export function fenceFig(r: Rand, size = STAGE): GeoScene {
  const pts = randomPolygon(r, intIn(r, 3, 5), 'convex', { margin: size * 0.22, size, minSide: 50 * (size / STAGE) });
  const c = centroidOf(pts);
  const outer = pts.map((p) => ({ x: c.x + (p.x - c.x) * 1.16, y: c.y + (p.y - c.y) * 1.16 }));
  const n = pts.length;
  return {
    points: [...pts.map((p, i) => ({ id: `p${i}`, ...p, dot: false })), ...outer.map((p, i) => ({ id: `q${i}`, ...p, dot: false }))],
    segments: [
      ...pts.map((_, i) => ({ id: `in${i}`, a: `p${i}`, b: `p${(i + 1) % n}` })),
      ...outer.map((_, i) => ({ id: `out${i}`, a: `q${i}`, b: `q${(i + 1) % n}`, dashed: true })),
    ],
  };
}

/** Convex polygon with its inside shaded: the area. */
export function shadedFig(r: Rand, size = STAGE): GeoScene {
  const pts = randomPolygon(r, intIn(r, 3, 5), 'convex', { margin: size * 0.15, size, minSide: 50 * (size / STAGE) });
  return polygonOutline(pts, 'poly', { fill: true });
}

/** Polygon with one dashed diagonal. */
export function diagonalFig(r: Rand, size = STAGE): GeoScene {
  const n = intIn(r, 4, 5);
  const pts = randomPolygon(r, n, 'convex', { margin: size * 0.15, size, minSide: 50 * (size / STAGE) });
  const names = pts.map((_, i) => `p${i}`);
  const base = polygonSegments(pts, names, { labels: false });
  const i = intIn(r, 0, n - 1);
  const j = (i + (chance(r) ? 2 : n - 2)) % n;
  return { ...base, segments: [...base.segments!, { id: 'diag', a: names[i], b: names[j], dashed: true }] };
}

export { deg, sideId };
