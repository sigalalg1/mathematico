/** Scene builders for the Polygons unit: single figures, lettered multi-figure sets, marked quadrilaterals and grid tasks. */
import { fitToStage, type Pt } from '../../math';
import type { GeoScene, SceneAngle, ScenePoint, SceneSegment, ScenePolygon } from '../../scene';
import { shuffle, type Fig, type QuadKind, type Rand } from './shapes';

export const STAGE = 320;
export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

interface Box {
  x: number;
  y: number;
  size: number;
  margin: number;
}

interface Layout {
  cells: Box[];
  /** Where the letter of cell i is anchored (top-left band). */
  labelAt: (box: Box) => Pt;
  lettered: boolean;
}

/** Cells (square boxes) for `k` figures. Multi-figure layouts leave a band on top for the figure's letter. */
export function layoutFor(k: number): Layout {
  if (k <= 1) return { cells: [{ x: 0, y: 0, size: STAGE, margin: 44 }], labelAt: () => ({ x: 0, y: 0 }), lettered: false };
  const make = (cols: number, rows: number, cell: number, band: number, margin: number): Box[] => {
    const offsetY = (STAGE - rows * cell) / 2;
    const offsetX = (STAGE - cols * cell) / 2;
    const boxes: Box[] = [];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const size = cell - band;
        boxes.push({ x: offsetX + c * cell + band / 2, y: offsetY + r * cell + band, size, margin });
      }
    }
    return boxes;
  };
  if (k <= 4) {
    const cells = make(2, 2, 160, 18, 14);
    return { cells, lettered: true, labelAt: (b) => ({ x: b.x + 6, y: b.y - 9 }) };
  }
  const cells = make(3, 2, 106, 16, 8);
  return { cells, lettered: true, labelAt: (b) => ({ x: b.x + 6, y: b.y - 8 }) };
}

const mapPts = (pts: readonly Pt[], box: Box, rotation: number): Pt[] =>
  fitToStage(pts, { rotation, size: box.size, margin: box.margin }).map((p) => ({ x: p.x + box.x, y: p.y + box.y }));

export interface PlaceOptions {
  /** Show a dot at every corner (default true). */
  dots?: boolean;
  /** Fixed rotations per figure (otherwise random 0..360). */
  rotations?: number[];
}

/**
 * One scene holding the given figures, each in its own cell (shuffled) with
 * its own rotation. Polygon ids are the letters A, B, … (or `fig` for a single
 * figure); `positions` tells which letter holds which figure index.
 */
export function placeFigures(random: Rand, figs: readonly Fig[], { dots = true, rotations }: PlaceOptions = {}): { scene: GeoScene; ids: string[] } {
  const layout = layoutFor(figs.length);
  const order = shuffle(random, layout.cells.map((_, i) => i)).slice(0, figs.length);
  const scene: GeoScene = { points: [], segments: [], polygons: [], circles: [] };
  const ids: string[] = [];
  figs.forEach((fig, k) => {
    const id = layout.lettered ? LETTERS[k] : 'fig';
    ids.push(id);
    const box = layout.cells[order[k]];
    const rotation = rotations?.[k] ?? random() * 360;
    addFigure(scene, fig, id, box, rotation, dots);
    if (layout.lettered) {
      const anchor = layout.labelAt(box);
      scene.points.push({ id: `${id}_label`, x: anchor.x, y: anchor.y, label: id, dot: false, labelAngle: 0 });
    }
  });
  return { scene, ids };
}

/** Draws one figure into the scene. */
export function addFigure(scene: GeoScene, fig: Fig, id: string, box: Box, rotation: number, dots = true): void {
  if (fig.kind === 'circle') {
    scene.circles!.push({ id, cx: box.x + box.size / 2, cy: box.y + box.size / 2, r: (box.size - box.margin * 2) / 2 });
    return;
  }
  if (fig.kind === 'apart') {
    const flat = fig.pieces.flat();
    const placed = mapPts(flat, box, rotation);
    fig.pieces.forEach((_, i) => {
      const a = `${id}_${2 * i}`;
      const b = `${id}_${2 * i + 1}`;
      scene.points.push({ id: a, ...placed[2 * i], dot: dots }, { id: b, ...placed[2 * i + 1], dot: dots });
      scene.segments!.push({ id: `${id}_s${i}`, a, b });
    });
    return;
  }
  const placed = mapPts(fig.pts, box, rotation);
  const vertexIds = placed.map((p, i) => {
    scene.points.push({ id: `${id}_${i}`, ...p, dot: dots });
    return `${id}_${i}`;
  });
  const polygon: ScenePolygon = { id, vertices: vertexIds, open: fig.kind === 'open' ? true : undefined };
  scene.polygons!.push(polygon);
}

/** A single polygon figure (one cell, full stage) with optional vertex letters. */
export function singleFigureScene(random: Rand, fig: Fig, opts: PlaceOptions = {}): GeoScene {
  return placeFigures(random, [fig], opts).scene;
}

/** Each thumbnail is a full single-figure scene, used for choice options. */
export function thumbScene(random: Rand, fig: Fig): GeoScene {
  const box: Box = { x: 0, y: 0, size: STAGE, margin: 30 };
  const scene: GeoScene = { points: [], segments: [], polygons: [], circles: [] };
  addFigure(scene, fig, 'fig', box, random() * 360, true);
  return scene;
}

// ---------------------------------------------------------------- quadrilaterals

/**
 * A quadrilateral drawn as four labelled-free segments with the markings the
 * question gives as information: equal-length ticks, parallel marks and
 * right-angle markers. The markings are derived from the kind, and the kind is
 * confirmed from the coordinates by the caller.
 */
export function markedQuadScene(pts: readonly Pt[], kind: QuadKind, rotation: number, opts: { showMarks: boolean } = { showMarks: true }): GeoScene {
  const box: Box = { x: 0, y: 0, size: STAGE, margin: 56 };
  const placed = mapPts(pts, box, rotation);
  const points: ScenePoint[] = placed.map((p, i) => ({ id: `q${i}`, ...p }));
  const ticks: Record<QuadKind, (1 | 2 | undefined)[]> = {
    square: [1, 1, 1, 1],
    rectangle: [1, 2, 1, 2],
    rhombus: [1, 1, 1, 1],
    parallelogram: [1, 2, 1, 2],
    trapezoid: [undefined, undefined, undefined, undefined],
    kite: [1, 2, 2, 1],
  };
  // Kite A(0,0) B C D: sides AB=DA and BC=CD.
  const segments: SceneSegment[] = placed.map((_, i) => ({
    id: `s${i}`,
    a: `q${i}`,
    b: `q${(i + 1) % 4}`,
    ticks: opts.showMarks ? ticks[kind][i] : undefined,
    parallelMarks: opts.showMarks && kind === 'trapezoid' && (i === 0 || i === 2) ? 1 : undefined,
  }));
  const angles: SceneAngle[] =
    opts.showMarks && (kind === 'square' || kind === 'rectangle')
      ? placed.map((_, i) => ({ id: `r${i}`, vertex: `q${i}`, a: `q${(i + 3) % 4}`, b: `q${(i + 1) % 4}`, marker: 'right' as const }))
      : [];
  return { points, segments, angles };
}

/** Generic polygon scene with letters on the vertices (A, B, C …). */
export function lettersScene(pts: readonly Pt[], rotation: number, margin = 52): GeoScene {
  const box: Box = { x: 0, y: 0, size: STAGE, margin };
  const placed = mapPts(pts, box, rotation);
  const points: ScenePoint[] = placed.map((p, i) => ({ id: `v${i}`, ...p, label: LETTERS[i] }));
  return { points, polygons: [{ id: 'fig', vertices: points.map((p) => p.id) }] };
}
