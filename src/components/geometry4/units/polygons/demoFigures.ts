import { makeApart, makeCrossing, makeOpen, makePolygon, type Fig, type PolyFig } from '../../../../geometry4/units/polygons/shapes';
import type { Pt } from '../../../../geometry4/math';
import { createSeededRandom } from '../../../../utils/seededRandom';

export const poly = (pts: Pt[], convex = true): PolyFig => ({ kind: 'polygon', pts, n: pts.length, convex, regular: false });

// ---------------------------------------------------------------- example figures (fixed, so the lesson is stable)

export type GalleryId = 'regular' | 'irregular' | 'dent' | 'narrow' | 'tilted' | 'lopsided' | 'open' | 'circle' | 'crossing' | 'apart';

export const GALLERY: Record<GalleryId, { fig: Fig; rotation: number }> = {
  regular: { fig: makePolygon(createSeededRandom(11), 6, 'regular'), rotation: 12 },
  irregular: { fig: makePolygon(createSeededRandom(23), 5, 'convex'), rotation: 40 },
  dent: { fig: makePolygon(createSeededRandom(5), 6, 'concave'), rotation: 75 },
  narrow: { fig: poly([{ x: 0, y: 0 }, { x: 9, y: 1.4 }, { x: 2, y: 2.4 }]), rotation: -20 },
  tilted: { fig: poly([{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 1.3 }, { x: 0, y: 1.3 }]), rotation: 90 },
  lopsided: { fig: poly([{ x: 0, y: 0 }, { x: 4, y: 0.5 }, { x: 3.4, y: 3 }, { x: 0.8, y: 1.7 }]), rotation: 15 },
  open: { fig: makeOpen(createSeededRandom(3), 5), rotation: 30 },
  circle: { fig: { kind: 'circle' }, rotation: 0 },
  crossing: { fig: makeCrossing(createSeededRandom(8), 5), rotation: 20 },
  apart: { fig: makeApart(createSeededRandom(4)), rotation: 10 },
};
export const POLYGON_IDS: GalleryId[] = ['regular', 'irregular', 'dent', 'narrow', 'tilted', 'lopsided'];
export const NON_POLYGON_IDS: GalleryId[] = ['open', 'circle', 'crossing', 'apart'];
export const RULE_IDS: GalleryId[] = ['irregular', 'dent', 'open', 'circle', 'crossing', 'apart'];

/** The three rules, computed from the figure's kind (a polygon is closed, straight and does not cross itself). */
export function rulesOf(fig: Fig): { closed: boolean; straight: boolean; noCross: boolean } {
  return {
    closed: fig.kind !== 'open' && fig.kind !== 'apart',
    straight: fig.kind !== 'circle',
    noCross: fig.kind !== 'crossing',
  };
}

export const DENT_POLYGON = makePolygon(createSeededRandom(6), 6, 'concave');
