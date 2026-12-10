/**
 * Original outlines for the symmetry units (G4G-05): the familiar shapes, stylised letters with fixed
 * geometry, pinwheels, snowflakes and nature-inspired designs. All coordinates are plain numbers
 * (y up), drawn from nothing but the maths below; no artwork is copied. Whether a figure is
 * symmetric is never stored here: the engine (`analyzePolygon`) decides it.
 *
 * The builders return corners only. How a figure looks (colours, stroke, decoration) is the job of the
 * presentation layer, so another age's graphics can draw the same outlines.
 */
import { centroidOf, flipAll, regularPolygon, repeatMotif, turnAll, type Vec } from './polygonSymmetry';

export type Random = () => number;

const between = (random: Random, lo: number, hi: number): number => lo + random() * (hi - lo);
const intBetween = (random: Random, lo: number, hi: number): number => lo + Math.floor(random() * (hi - lo + 1));
const polar = (r: number, deg: number): Vec => ({ x: r * Math.cos((deg * Math.PI) / 180), y: r * Math.sin((deg * Math.PI) / 180) });
const pts = (coords: readonly (readonly [number, number])[]): Vec[] => coords.map(([x, y]) => ({ x, y }));

// --- familiar shapes ----------------------------------------------------------------------------------------------

export const FAMILIAR_KINDS = ['equilateral', 'isosceles', 'scalene', 'square', 'rectangle', 'parallelogram', 'rhombus', 'kite', 'trapezoid', 'isoTrapezoid', 'pentagon', 'hexagon'] as const;
export type FamiliarKind = (typeof FAMILIAR_KINDS)[number];

/**
 * Number of mirror lines and of turns (the full turn counted once) of each familiar shape, known by construction.
 * Used to check the engine, never to answer a question. The trapezoid follows the repository convention (G4G-02):
 * exactly one pair of parallel sides, so a parallelogram is not a trapezoid; the isosceles trapezoid has one axis.
 */
export const FAMILIAR_FACTS: Record<FamiliarKind, { axes: number; order: number; sides: number }> = {
  equilateral: { axes: 3, order: 3, sides: 3 },
  isosceles: { axes: 1, order: 1, sides: 3 },
  scalene: { axes: 0, order: 1, sides: 3 },
  square: { axes: 4, order: 4, sides: 4 },
  rectangle: { axes: 2, order: 2, sides: 4 },
  parallelogram: { axes: 0, order: 2, sides: 4 },
  rhombus: { axes: 2, order: 2, sides: 4 },
  kite: { axes: 1, order: 1, sides: 4 },
  trapezoid: { axes: 0, order: 1, sides: 4 },
  isoTrapezoid: { axes: 1, order: 1, sides: 4 },
  pentagon: { axes: 5, order: 5, sides: 5 },
  hexagon: { axes: 6, order: 6, sides: 6 },
};

/** A familiar shape at a random size, centred at the origin and drawn upright (it is turned later with `orient`). */
export function familiarShape(kind: FamiliarKind, random: Random): Vec[] {
  const a = between(random, 0.7, 1.3);
  switch (kind) {
    case 'equilateral':
      return regularPolygon(3, a * 1.2, 90);
    case 'isosceles': {
      // Height not 0.866 x the base times two (that would be equilateral): keep a clear gap.
      const h = a * (random() < 0.5 ? between(random, 0.7, 1.1) : between(random, 2.1, 2.7));
      return pts([[-a, -h / 3], [a, -h / 3], [0, (2 * h) / 3]]);
    }
    case 'scalene':
      return pts([[-1.3 * a, -0.6 * a], [1.2 * a, -0.5 * a], [between(random, 0.1, 0.5) * a, 1.0 * a + 0.2]]);
    case 'square':
      return pts([[-a, -a], [a, -a], [a, a], [-a, a]]);
    case 'rectangle': {
      const w = a * between(random, 1.5, 2.1);
      const h = a * between(random, 0.6, 0.95);
      return pts([[-w, -h], [w, -h], [w, h], [-w, h]]);
    }
    case 'parallelogram': {
      const w = a * between(random, 1.3, 1.7);
      const h = a * between(random, 0.7, 1.0);
      const s = a * between(random, 0.35, 0.7);
      return pts([[-w - s / 2, -h], [w - s / 2, -h], [w + s / 2, h], [-w + s / 2, h]]);
    }
    case 'rhombus': {
      const p = a * between(random, 1.3, 1.7);
      const q = a * between(random, 0.6, 0.9);
      return pts([[0, -q], [p, 0], [0, q], [-p, 0]]);
    }
    case 'kite': {
      const wide = a * between(random, 0.7, 1.0);
      return pts([[0, -a * between(random, 0.7, 1.0)], [wide, 0], [0, a * between(random, 1.5, 1.9)], [-wide, 0]]);
    }
    case 'trapezoid': {
      // One pair of parallel sides, the legs different: no symmetry.
      const w = a * between(random, 1.3, 1.6);
      return pts([[-w, -0.7 * a], [w, -0.7 * a], [between(random, 0.2, 0.5) * a, 0.7 * a], [-between(random, 0.7, 1.0) * a, 0.7 * a]]);
    }
    case 'isoTrapezoid': {
      const w = a * between(random, 1.4, 1.7);
      const top = a * between(random, 0.5, 0.9);
      return pts([[-w, -0.7 * a], [w, -0.7 * a], [top, 0.7 * a], [-top, 0.7 * a]]);
    }
    case 'pentagon':
      return regularPolygon(5, a * 1.2, 90);
    case 'hexagon':
      return regularPolygon(6, a * 1.2, 0);
  }
}

/** Turns a figure by `deg` about its corner centre and starts the corner list at `start`, optionally listed the other way round. */
export function orient(poly: readonly Vec[], deg: number, start = 0, reversed = false): Vec[] {
  const turned = turnAll(poly, centroidOf(poly), deg);
  const n = turned.length;
  const shifted = turned.map((_, i) => turned[(i + start) % n]);
  return reversed ? shifted.reverse() : shifted;
}

/** A familiar shape with a random turn (any multiple of 15 degrees), starting corner and direction. */
export function randomlyOriented(random: Random, poly: readonly Vec[]): Vec[] {
  return orient(poly, 15 * intBetween(random, 0, 23), intBetween(random, 0, poly.length - 1), random() < 0.5);
}

// --- stylised letters (whole-number coordinates, fixed geometry) ----------------------------------------------------

export const LETTER_IDS = ['H', 'T', 'E', 'L', 'F', 'S', 'X'] as const;
export type LetterId = (typeof LETTER_IDS)[number];

/** Letter-like outlines on a grid: drawn with straight strokes only, so they are not real fonts. */
export const LETTERS: Record<LetterId, Vec[]> = {
  H: pts([[0, 0], [1, 0], [1, 2], [2, 2], [2, 0], [3, 0], [3, 5], [2, 5], [2, 3], [1, 3], [1, 5], [0, 5]]),
  T: pts([[1, 0], [2, 0], [2, 4], [3, 4], [3, 5], [0, 5], [0, 4], [1, 4]]),
  E: pts([[0, 0], [3, 0], [3, 1], [1, 1], [1, 2], [2, 2], [2, 3], [1, 3], [1, 4], [3, 4], [3, 5], [0, 5]]),
  L: pts([[0, 0], [3, 0], [3, 1], [1, 1], [1, 5], [0, 5]]),
  F: pts([[0, 0], [1, 0], [1, 2], [2, 2], [2, 3], [1, 3], [1, 4], [3, 4], [3, 5], [0, 5]]),
  S: pts([[1, 0], [3, 0], [3, 1], [2, 1], [2, 2], [0, 2], [0, 1], [1, 1]]),
  X: pts([[1, 0], [2, 0], [2, 1], [3, 1], [3, 2], [2, 2], [2, 3], [1, 3], [1, 2], [0, 2], [0, 1], [1, 1]]),
};

/** Mirror lines and turns of each stylised letter, known by construction (checked against the engine in the tests). */
export const LETTER_FACTS: Record<LetterId, { axes: number; order: number }> = {
  H: { axes: 2, order: 2 },
  T: { axes: 1, order: 1 },
  E: { axes: 1, order: 1 },
  L: { axes: 0, order: 1 },
  F: { axes: 0, order: 1 },
  S: { axes: 0, order: 2 },
  X: { axes: 4, order: 4 },
};

// --- pinwheels, snowflakes, flowers and other designs -----------------------------------------------------------------

/** A pinwheel of `n` blades: every blade the same, each leaning the same way, so n turns fit and no mirror line does. */
export function pinwheel(n: number, lean = 0.5): Vec[] {
  const sector = 360 / n;
  const blade = [polar(0.3, 0), polar(1, sector * lean), polar(0.6, sector * (lean + 0.35))];
  return repeatMotif(blade, n);
}

/**
 * A snowflake of `n` arms: one sector, flipped about its own middle line, repeated: n mirror lines and n turns.
 * `spiky` changes the depth of the notches only.
 */
export function snowflake(n: number, spiky = 0.55): Vec[] {
  const s = 360 / n;
  const sector = [polar(1, 0), polar(spiky, 0.2 * s), polar(0.85, 0.35 * s), polar(0.7, 0.5 * s), polar(0.85, 0.65 * s), polar(spiky, 0.8 * s)];
  return repeatMotif(sector, n);
}

/** A flower of `n` petals (rounder notches than a snowflake): n mirror lines and n turns. */
export function flower(n: number): Vec[] {
  const s = 360 / n;
  const sector = [polar(1, 0), polar(0.8, 0.12 * s), polar(0.45, 0.3 * s), polar(0.4, 0.5 * s), polar(0.45, 0.7 * s), polar(0.8, 0.88 * s)];
  return repeatMotif(sector, n);
}

/** A butterfly outline (nature-inspired): one mirror line (the vertical), no turn. */
export function butterfly(): Vec[] {
  const half = [[0.12, 0.8], [0.9, 1.0], [1.05, 0.2], [0.7, -0.2], [0.8, -0.8], [0.15, -0.55], [0.1, 0]] as const;
  const right = pts(half);
  const left = flipAll(right, { x: 0, y: 0 }, 90).reverse();
  return [...right, ...left];
}

/** A leaf outline: one mirror line (the vertical), no turn. */
export function leaf(): Vec[] {
  const right = pts([[0, 1.3], [0.45, 0.9], [0.7, 0.2], [0.45, -0.6], [0, -1.1]]);
  const left = flipAll(right.slice(1, -1), { x: 0, y: 0 }, 90).reverse();
  return [...right, ...left];
}

/** An irregular pebble with a different radius at every corner: no mirror line and no turn (the engine confirms it). */
export function pebble(random: Random, corners = 7): Vec[] {
  return Array.from({ length: corners }, (_, i) => polar(between(random, 0.55, 1.1), (360 / corners) * i + between(random, -12, 12)));
}

export type DesignId = 'snowflake5' | 'snowflake6' | 'snowflake8' | 'flower5' | 'flower6' | 'starfish' | 'pinwheel3' | 'pinwheel4' | 'pinwheel5' | 'pinwheel6' | 'butterfly' | 'leaf';

export const DESIGNS: Record<DesignId, () => Vec[]> = {
  snowflake5: () => snowflake(5),
  snowflake6: () => snowflake(6),
  snowflake8: () => snowflake(8, 0.6),
  flower5: () => flower(5),
  flower6: () => flower(6),
  starfish: () => snowflake(5, 0.35),
  pinwheel3: () => pinwheel(3),
  pinwheel4: () => pinwheel(4),
  pinwheel5: () => pinwheel(5),
  pinwheel6: () => pinwheel(6),
  butterfly,
  leaf,
};

/** Known by construction: mirror lines and turns of each design (checked against the engine in the tests). */
export const DESIGN_FACTS: Record<DesignId, { axes: number; order: number }> = {
  snowflake5: { axes: 5, order: 5 },
  snowflake6: { axes: 6, order: 6 },
  snowflake8: { axes: 8, order: 8 },
  flower5: { axes: 5, order: 5 },
  flower6: { axes: 6, order: 6 },
  starfish: { axes: 5, order: 5 },
  pinwheel3: { axes: 0, order: 3 },
  pinwheel4: { axes: 0, order: 4 },
  pinwheel5: { axes: 0, order: 5 },
  pinwheel6: { axes: 0, order: 6 },
  butterfly: { axes: 1, order: 1 },
  leaf: { axes: 1, order: 1 },
};

/**
 * An "approximate" copy of a figure, as a photograph of a real snowflake or butterfly would be: some corners are
 * moved by a visible amount (a fraction of the figure's radius), so the symmetry of the ideal drawing is gone.
 */
export function approximate(poly: readonly Vec[], random: Random, amount = 0.09): Vec[] {
  const c = centroidOf(poly);
  const radius = Math.max(...poly.map((p) => Math.hypot(p.x - c.x, p.y - c.y)));
  const out = poly.map((p) => ({ ...p }));
  const moved = new Set<number>();
  while (moved.size < Math.max(2, Math.round(poly.length / 4))) moved.add(Math.floor(random() * poly.length));
  for (const i of moved) {
    const angle = random() * 2 * Math.PI;
    out[i] = { x: out[i].x + Math.cos(angle) * amount * radius, y: out[i].y + Math.sin(angle) * amount * radius };
  }
  return out;
}
