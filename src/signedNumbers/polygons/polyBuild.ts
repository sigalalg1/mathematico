/**
 * Builds the coordinates of triangles and quadrilaterals from their angles or
 * sides, so a figure's numbers are always consistent: nothing is drawn first
 * and labelled afterwards. Raw coordinates use y pointing up; `place` turns
 * and mirrors the whole figure at random and fits it to the picture.
 */
import type { Random } from '../generatorKit';
import { PAD, VIEW, type PolyPoint } from './polyModel';

export type Raw = Record<string, [number, number]>;

const RAD = Math.PI / 180;
export const sin = (deg: number): number => Math.sin(deg * RAD);
export const cos = (deg: number): number => Math.cos(deg * RAD);

/** Triangle ABC with the angles at A, B and C (they must add up to 180). Sides follow the law of sines. */
export function triFromAngles(a: number, b: number, c: number): Raw {
  return { A: [0, 0], B: [sin(c), 0], C: [sin(b) * cos(a), sin(b) * sin(a)] };
}

/** Triangle with sides a = BC, b = CA, c = AB (they must satisfy the triangle inequality). */
export function triFromSides(a: number, b: number, c: number): Raw {
  const cosA = (b * b + c * c - a * a) / (2 * b * c);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  return { A: [0, 0], B: [c, 0], C: [b * cosA, b * sinA] };
}

/**
 * A convex or concave quadrilateral ABCD from its four angles, built from the
 * diagonal BD: triangle ABD has angles a, p, a2 (at A, B, D) and triangle CBD
 * has c, q, c2 with p + q = b and a2 + c2 = d. The diagonal is always interior.
 */
export function quadFromSplit(a: number, p: number, d1: number, c: number, q: number, d2: number): Raw {
  // B = (0, 0), D = (1, 0); A above the diagonal, C below.
  const ab = sin(d1) / sin(a); // sine rule in ABD (BD = 1)
  const cb = sin(d2) / sin(c);
  return { A: [ab * cos(p), ab * sin(p)], B: [0, 0], C: [cb * cos(q), -cb * sin(q)], D: [1, 0] };
}

/** A point on the line through `from` and `through`, beyond `through`, at `factor` times the length. */
export function extend(raw: Raw, from: string, through: string, factor: number): [number, number] {
  const [x0, y0] = raw[from];
  const [x1, y1] = raw[through];
  return [x1 + (x1 - x0) * factor, y1 + (y1 - y0) * factor];
}

export interface PlaceOptions {
  /** Turn by this many degrees (default: at random). `false` keeps the figure upright. */
  turn?: number | false;
  mirror?: boolean;
  /** Fraction of the free picture the figure may fill (1 fills it). */
  fill?: number;
}

/** Turns, mirrors and fits raw coordinates into the picture, centred. */
export function place(raw: Raw, random: Random, options: PlaceOptions = {}): PolyPoint[] {
  const turn = options.turn === false ? 0 : (options.turn ?? Math.floor(random() * 360));
  const mirror = options.mirror ?? random() < 0.5;
  const ids = Object.keys(raw);
  const turned = ids.map((id) => {
    const [x0, y0] = raw[id];
    const x = mirror ? -x0 : x0;
    return { id, x: x * cos(turn) - y0 * sin(turn), y: x * sin(turn) + y0 * cos(turn) };
  });
  const xs = turned.map((p) => p.x);
  const ys = turned.map((p) => p.y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const free = (VIEW - 2 * PAD) * (options.fill ?? 1);
  const scale = free / Math.max(maxX - minX, maxY - minY, 1e-9);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return turned.map((p) => ({ id: p.id, x: VIEW / 2 + (p.x - cx) * scale, y: VIEW / 2 - (p.y - cy) * scale }));
}
