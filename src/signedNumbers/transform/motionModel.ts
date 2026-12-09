/**
 * The exact model of rigid motions on the coordinate plane (G7A-10).
 *
 * A motion is plain data: a translation by a vector, a reflection in a mirror
 * line (horizontal, vertical or one of the two grid diagonals) or a rotation
 * about a centre by a whole number of quarter turns. Everything is exact
 * rational arithmetic, so a fixed point is exactly fixed and an image is
 * exactly where it is, never "about". Congruence is decided by a rigid-motion
 * correspondence (every squared distance between vertices is preserved), never
 * by area alone.
 */
import { abs, add, cmp, eq, formatRational, mul, neg, rat, sign, sub, type Rational } from '../rational';
import { pt, ptEq, type Pt } from '../plane/planeModel';

export type MirrorLine =
  /** `y = c` */
  | { kind: 'h'; c: Rational }
  /** `x = c` */
  | { kind: 'v'; c: Rational }
  /** `y = x + c` */
  | { kind: 'up'; c: Rational }
  /** `y = -x + c` */
  | { kind: 'down'; c: Rational };

/** Quarter turns counterclockwise: 1 is 90 degrees counterclockwise, 2 is a half turn, 3 is 90 degrees clockwise. */
export type Turns = 1 | 2 | 3;

export type Motion =
  | { kind: 'translate'; dx: Rational; dy: Rational }
  | { kind: 'reflect'; line: MirrorLine }
  | { kind: 'rotate'; center: Pt; turns: Turns };

const two = rat(2);

export function applyMotion(motion: Motion, p: Pt): Pt {
  switch (motion.kind) {
    case 'translate':
      return { x: add(p.x, motion.dx), y: add(p.y, motion.dy) };
    case 'reflect': {
      const { line } = motion;
      switch (line.kind) {
        case 'h':
          return { x: p.x, y: sub(mul(two, line.c), p.y) };
        case 'v':
          return { x: sub(mul(two, line.c), p.x), y: p.y };
        case 'up':
          return { x: sub(p.y, line.c), y: add(p.x, line.c) };
        case 'down':
          return { x: sub(line.c, p.y), y: sub(line.c, p.x) };
      }
      break;
    }
    case 'rotate': {
      const { center, turns } = motion;
      const dx = sub(p.x, center.x);
      const dy = sub(p.y, center.y);
      const [rx, ry] = turns === 1 ? [neg(dy), dx] : turns === 2 ? [neg(dx), neg(dy)] : [dy, neg(dx)];
      return { x: add(center.x, rx), y: add(center.y, ry) };
    }
  }
  throw new Error('unknown motion');
}

export const applyAll = (motions: Motion[], p: Pt): Pt => motions.reduce((current, motion) => applyMotion(motion, current), p);
export const mapPoints = (motion: Motion, points: Pt[]): Pt[] => points.map((p) => applyMotion(motion, p));

export function inverseOf(motion: Motion): Motion {
  switch (motion.kind) {
    case 'translate':
      return { kind: 'translate', dx: neg(motion.dx), dy: neg(motion.dy) };
    case 'reflect':
      return motion;
    case 'rotate':
      return { kind: 'rotate', center: motion.center, turns: (4 - motion.turns) as Turns };
  }
}

/** The motion that undoes a sequence: the inverses, last first. */
export const inverseAll = (motions: Motion[]): Motion[] => [...motions].reverse().map(inverseOf);

// --- mirror lines as text ----------------------------------------------------------------------------------

/** `x = 3`, `y = -2`, `y = x + 1`, `y = -x + 4`: the line as maths text (a real minus sign is added by the display layer). */
export function lineText(line: MirrorLine): string {
  const c = formatRational(line.c);
  switch (line.kind) {
    case 'h':
      return `y = ${c}`;
    case 'v':
      return `x = ${c}`;
    case 'up':
      return eq(line.c, rat(0)) ? 'y = x' : sign(line.c) > 0 ? `y = x + ${c}` : `y = x − ${formatRational(abs(line.c))}`;
    case 'down':
      return eq(line.c, rat(0)) ? 'y = −x' : sign(line.c) > 0 ? `y = −x + ${c}` : `y = −x − ${formatRational(abs(line.c))}`;
  }
}

export const sameLine = (a: MirrorLine, b: MirrorLine): boolean => a.kind === b.kind && eq(a.c, b.c);

/** The turn as a student says it: 90 counterclockwise, 180, 90 clockwise (3 quarter turns counterclockwise). */
export const turnDegrees = (turns: Turns): 90 | 180 | 270 => (turns * 90) as 90 | 180 | 270;

/** A point of the mirror line and a direction along it, used only to draw it. */
export function lineEnds(line: MirrorLine, box: { x1: number; x2: number; y1: number; y2: number }): [Pt, Pt] {
  const c = line.c;
  switch (line.kind) {
    case 'h':
      return [pt(rat(box.x1), c), pt(rat(box.x2), c)];
    case 'v':
      return [pt(c, rat(box.y1)), pt(c, rat(box.y2))];
    case 'up': {
      // y = x + c: clip to the box.
      const lo = Math.max(box.x1, box.y1 - c.n / c.d);
      const hi = Math.min(box.x2, box.y2 - c.n / c.d);
      return [pt(rat(lo), add(rat(lo), c)), pt(rat(hi), add(rat(hi), c))];
    }
    case 'down': {
      // y = -x + c.
      const lo = Math.max(box.x1, c.n / c.d - box.y2);
      const hi = Math.min(box.x2, c.n / c.d - box.y1);
      return [pt(rat(lo), sub(c, rat(lo))), pt(rat(hi), sub(c, rat(hi)))];
    }
  }
}

export function onLine(line: MirrorLine, p: Pt): boolean {
  switch (line.kind) {
    case 'h':
      return eq(p.y, line.c);
    case 'v':
      return eq(p.x, line.c);
    case 'up':
      return eq(p.y, add(p.x, line.c));
    case 'down':
      return eq(p.y, sub(line.c, p.x));
  }
}

// --- rotation centres -------------------------------------------------------------------------------------------

/** The unique centre about which `turns` quarter turns send `p` to `q`, or `null` when it is not a turn (p = q). Exact. */
export function rotationCenter(p: Pt, q: Pt, turns: Turns): Pt | null {
  if (ptEq(p, q)) return null;
  const half = rat(1, 2);
  if (turns === 2) return { x: mul(half, add(p.x, q.x)), y: mul(half, add(p.y, q.y)) };
  // (I - R) c = q - R p, with R the quarter-turn matrix.
  const [rx, ry] = turns === 1 ? [neg(p.y), p.x] : [p.y, neg(p.x)];
  const bx = sub(q.x, rx);
  const by = sub(q.y, ry);
  // turns 1: I - R = [[1, 1], [-1, 1]]; inverse = 1/2 [[1, -1], [1, 1]]. turns 3: I - R^3 = [[1, -1], [1, 1]]; inverse = 1/2 [[1, 1], [-1, 1]].
  return turns === 1 ? { x: mul(half, sub(bx, by)), y: mul(half, add(bx, by)) } : { x: mul(half, add(bx, by)), y: mul(half, sub(by, bx)) };
}

// --- polygons --------------------------------------------------------------------------------------------------

export const sqDist = (a: Pt, b: Pt): Rational => {
  const dx = sub(a.x, b.x);
  const dy = sub(a.y, b.y);
  return add(mul(dx, dx), mul(dy, dy));
};

/** Twice the signed area (counterclockwise is positive): exact. */
export function area2(poly: Pt[]): Rational {
  let total = rat(0);
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    total = add(total, sub(mul(a.x, b.y), mul(b.x, a.y)));
  }
  return total;
}

/** +1 counterclockwise, -1 clockwise, 0 degenerate. */
export const orientation = (poly: Pt[]): -1 | 0 | 1 => sign(area2(poly));

/** Are two vertex lists the same polygon? Any starting vertex, either direction. */
export function sameCycle(a: Pt[], b: Pt[]): boolean {
  const n = a.length;
  if (b.length !== n) return false;
  for (let start = 0; start < n; start += 1) {
    for (const dir of [1, -1]) {
      if (a.every((p, i) => ptEq(p, b[(((start + dir * i) % n) + n) % n]))) return true;
    }
  }
  return false;
}

/** Same vertices, any order (the set of corners). */
export const sameVertexSet = (a: Pt[], b: Pt[]): boolean => a.length === b.length && a.every((p) => b.some((q) => ptEq(p, q))) && b.every((q) => a.some((p) => ptEq(p, q)));

/** Does `map(i)` carry every vertex distance of `a` onto the matching distance of `b`? */
function distancesMatch(a: Pt[], b: Pt[], map: (i: number) => number): boolean {
  for (let i = 0; i < a.length; i += 1) {
    for (let j = i + 1; j < a.length; j += 1) {
      if (!eq(sqDist(a[i], a[j]), sqDist(b[map(i)], b[map(j)]))) return false;
    }
  }
  return true;
}

/** Every way the corners of `a` can be matched to the corners of `b` going round the same way or the other way. */
export function correspondences(a: Pt[], b: Pt[]): number[][] {
  const n = a.length;
  if (b.length !== n) return [];
  const found: number[][] = [];
  for (let start = 0; start < n; start += 1) {
    for (const dir of [1, -1]) {
      const map = (i: number): number => (((start + dir * i) % n) + n) % n;
      if (distancesMatch(a, b, map)) found.push(Array.from({ length: n }, (_, i) => map(i)));
    }
  }
  return found;
}

/** Congruent polygons: a rigid motion (turn, slide or flip) matches the corners one to one. Area alone never decides it. */
export const congruent = (a: Pt[], b: Pt[]): boolean => correspondences(a, b).length > 0;

/** Does some rigid motion carry `pre[i]` to `img[i]` for every i (the stated correspondence)? */
export const isRigidImage = (pre: Pt[], img: Pt[]): boolean => pre.length === img.length && distancesMatch(pre, img, (i) => i);

/**
 * Every supported motion (translation, reflection in a horizontal, vertical or diagonal grid line,
 * quarter-turn rotation about a rational centre) that carries `pre[i]` to `img[i]` for every i. Found
 * by solving for the motion from the first corner that moves, then checking all the others.
 */
export function motionsBetween(pre: Pt[], img: Pt[]): Motion[] {
  if (pre.length === 0 || pre.length !== img.length) return [];
  const works = (motion: Motion): boolean => pre.every((p, i) => ptEq(applyMotion(motion, p), img[i]));
  const out: Motion[] = [];
  const consider = (motion: Motion | null) => {
    if (motion && works(motion)) out.push(motion);
  };
  const p = pre[0];
  const q = img[0];
  consider({ kind: 'translate', dx: sub(q.x, p.x), dy: sub(q.y, p.y) });
  consider({ kind: 'reflect', line: { kind: 'h', c: mul(rat(1, 2), add(p.y, q.y)) } });
  consider({ kind: 'reflect', line: { kind: 'v', c: mul(rat(1, 2), add(p.x, q.x)) } });
  consider({ kind: 'reflect', line: { kind: 'up', c: sub(q.y, p.x) } });
  consider({ kind: 'reflect', line: { kind: 'down', c: add(q.x, p.y) } });
  for (const turns of [1, 2, 3] as const) {
    const center = rotationCenter(p, q, turns);
    if (center) consider({ kind: 'rotate', center, turns });
  }
  // A first corner that does not move says nothing about a rotation centre: look at the first corner that does.
  if (ptEq(p, q)) {
    const i = pre.findIndex((v, at) => !ptEq(v, img[at]));
    if (i >= 0) {
      for (const turns of [1, 2, 3] as const) {
        const center = rotationCenter(pre[i], img[i], turns);
        if (center) consider({ kind: 'rotate', center, turns });
      }
      consider({ kind: 'reflect', line: { kind: 'h', c: mul(rat(1, 2), add(pre[i].y, img[i].y)) } });
      consider({ kind: 'reflect', line: { kind: 'v', c: mul(rat(1, 2), add(pre[i].x, img[i].x)) } });
      consider({ kind: 'reflect', line: { kind: 'up', c: sub(img[i].y, pre[i].x) } });
      consider({ kind: 'reflect', line: { kind: 'down', c: add(img[i].x, pre[i].y) } });
    }
  }
  return out;
}

export type MotionKind = Motion['kind'];

/** The kinds of supported motion that match pre to img corner for corner, without repeats. */
export const kindsBetween = (pre: Pt[], img: Pt[]): MotionKind[] => [...new Set(motionsBetween(pre, img).map((motion) => motion.kind))];

// --- symmetry ---------------------------------------------------------------------------------------------------

/** A line `a x + b y = c`, normalised so its first non-zero coefficient is 1. */
export interface GeneralLine {
  a: Rational;
  b: Rational;
  c: Rational;
}

const lineKey = (l: GeneralLine): string => `${formatRational(l.a)}|${formatRational(l.b)}|${formatRational(l.c)}`;

function normalise(a: Rational, b: Rational, c: Rational): GeneralLine {
  const lead = sign(a) !== 0 ? a : b;
  const inv = rat(lead.d * (lead.n < 0 ? -1 : 1), Math.abs(lead.n));
  return { a: mul(a, inv), b: mul(b, inv), c: mul(c, inv) };
}

/** The perpendicular bisector of two different points. */
export function bisectorOf(p: Pt, q: Pt): GeneralLine {
  const a = sub(q.x, p.x);
  const b = sub(q.y, p.y);
  const c = mul(rat(1, 2), sub(add(mul(q.x, q.x), mul(q.y, q.y)), add(mul(p.x, p.x), mul(p.y, p.y))));
  return normalise(a, b, c);
}

export function reflectInLine(p: Pt, line: GeneralLine): Pt {
  const dist = sub(add(mul(line.a, p.x), mul(line.b, p.y)), line.c);
  const norm = add(mul(line.a, line.a), mul(line.b, line.b));
  // p - 2 (a x + b y - c) / (a^2 + b^2) * (a, b)
  const scale = mul(mul(two, dist), rat(norm.d, norm.n));
  return { x: sub(p.x, mul(scale, line.a)), y: sub(p.y, mul(scale, line.b)) };
}

/**
 * Every axis of symmetry of a polygon, found exactly. An axis reverses the cycle of corners, so for each of the n
 * ways of reversing the cycle the axis is the perpendicular bisector of a corner and its partner; it is an axis
 * when every other corner meets its partner in the same line.
 */
export function symmetryAxes(poly: Pt[]): GeneralLine[] {
  const n = poly.length;
  const found = new Map<string, GeneralLine>();
  for (let s = 0; s < n; s += 1) {
    const partner = (i: number): number => (((s - i) % n) + n) % n;
    const i = poly.findIndex((p, at) => !ptEq(p, poly[partner(at)]));
    if (i < 0) continue;
    const line = bisectorOf(poly[i], poly[partner(i)]);
    if (poly.every((p, at) => ptEq(reflectInLine(p, line), poly[partner(at)]))) found.set(lineKey(line), line);
  }
  return [...found.values()];
}

/** Is a grid mirror line an axis of symmetry of the polygon? */
export function isAxis(poly: Pt[], line: MirrorLine): boolean {
  const image = poly.map((p) => applyMotion({ kind: 'reflect', line }, p));
  return sameCycle(poly, image);
}

/** The centre of a polygon's corners: the only possible centre of a turn symmetry. */
export function cornerCentre(poly: Pt[]): Pt {
  const sum = poly.reduce((total, p) => ({ x: add(total.x, p.x), y: add(total.y, p.y) }), { x: rat(0), y: rat(0) });
  return { x: mul(sum.x, rat(1, poly.length)), y: mul(sum.y, rat(1, poly.length)) };
}

/** The quarter turns (1, 2, 3) about the corner centre that carry the polygon onto itself. */
export function turnSymmetries(poly: Pt[]): Turns[] {
  const center = cornerCentre(poly);
  return ([1, 2, 3] as const).filter((turns) => sameCycle(poly, poly.map((p) => applyMotion({ kind: 'rotate', center, turns }, p))));
}

/** Is the polygon a simple closed curve (no two sides cross or touch except at shared corners)? */
export function isSimplePolygon(poly: Pt[]): boolean {
  const n = poly.length;
  if (n < 3 || sign(area2(poly)) === 0) return false;
  const cross = (o: Pt, a: Pt, b: Pt): Rational => sub(mul(sub(a.x, o.x), sub(b.y, o.y)), mul(sub(a.y, o.y), sub(b.x, o.x)));
  const within = (a: Pt, b: Pt, p: Pt): boolean =>
    cmp(p.x, cmp(a.x, b.x) <= 0 ? a.x : b.x) >= 0 && cmp(p.x, cmp(a.x, b.x) >= 0 ? a.x : b.x) <= 0 && cmp(p.y, cmp(a.y, b.y) <= 0 ? a.y : b.y) >= 0 && cmp(p.y, cmp(a.y, b.y) >= 0 ? a.y : b.y) <= 0;
  const touch = (a: Pt, b: Pt, c: Pt, d: Pt): boolean => {
    const d1 = sign(cross(a, b, c));
    const d2 = sign(cross(a, b, d));
    const d3 = sign(cross(c, d, a));
    const d4 = sign(cross(c, d, b));
    if (d1 * d2 < 0 && d3 * d4 < 0) return true;
    return (d1 === 0 && within(a, b, c)) || (d2 === 0 && within(a, b, d)) || (d3 === 0 && within(c, d, a)) || (d4 === 0 && within(c, d, b));
  };
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const adjacent = j === i + 1 || (i === 0 && j === n - 1);
      const a = poly[i];
      const b = poly[(i + 1) % n];
      const c = poly[j];
      const d = poly[(j + 1) % n];
      if (adjacent) {
        // Neighbouring sides share exactly one corner; they must not fold back along each other.
        const shared = j === i + 1 ? b : a;
        const other1 = j === i + 1 ? a : b;
        const other2 = j === i + 1 ? d : c;
        if (sign(cross(shared, other1, other2)) === 0 && (within(shared, other1, other2) || within(shared, other2, other1))) return false;
      } else if (touch(a, b, c, d)) return false;
    }
  }
  return true;
}

export { pt, ptEq };
