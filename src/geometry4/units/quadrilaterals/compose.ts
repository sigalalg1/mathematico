/**
 * Composing quadrilaterals from congruent right isosceles triangles.
 *
 * Chosen design (the simpler robust option): a snap-to-grid piece board. Each
 * grid cell can hold half a cell (a triangle) in four turns, or a whole cell
 * made of two triangles. ANY non-overlapping arrangement is accepted when it
 * makes one simple shape that is what the task asks for; the check is exact
 * (see ../../trianglePieces.ts) and never compares with a stored picture.
 */
import type { Evaluation, Geo4Family, Geo4Question } from '../../question';
import {
  analyzePieces,
  comparePerimeters,
  encodePieces,
  goalHolds,
  outlineEdgeCounts,
  parsePieces,
  pieceCorners,
  quadShapeCatalog,
  solveGoal,
  type Board,
  type CatalogEntry,
  type ComposeGoal,
} from '../../trianglePieces';
import type { GeoScene, ScenePoint, ScenePolygon } from '../../scene';
import { choiceQuestion } from '../polygons/common';
import { k, nameParam } from './common';
import { shuffleOf, type Rand } from './figures';

export const BOARD: Board = { cols: 4, rows: 4 };

export interface ComposeSpec {
  n: number;
  goal: ComposeGoal;
  level: 'intermediate' | 'advanced';
}

/** Every spec is checked solvable by exhaustive search in the tests. */
export const COMPOSE_SPECS: ComposeSpec[] = [
  { n: 2, goal: 'square', level: 'intermediate' },
  { n: 2, goal: 'parallelogramNotRectangle', level: 'intermediate' },
  { n: 3, goal: 'trapezoid', level: 'intermediate' },
  { n: 3, goal: 'anyQuad', level: 'intermediate' },
  { n: 4, goal: 'square', level: 'advanced' },
  { n: 4, goal: 'rectangleNotSquare', level: 'advanced' },
  { n: 4, goal: 'parallelogramNotRectangle', level: 'advanced' },
  { n: 4, goal: 'trapezoid', level: 'advanced' },
  { n: 3, goal: 'trapezoid', level: 'advanced' },
];

export function composeEvaluator(spec: { n: number; goal: ComposeGoal }): (value: string) => Evaluation {
  const wrong = (messageKey: string, messageParams?: Record<string, string | number>): Evaluation => ({ correct: false, messageKey, messageParams });
  return (value) => {
    const pieces = parsePieces(value, BOARD);
    if (!pieces) return wrong(k('fb.compose.invalid'));
    const a = analyzePieces(pieces, BOARD);
    if (a.status === 'empty') return wrong(k('fb.compose.empty'), { n: spec.n });
    if (a.status === 'badPiece') return wrong(k('fb.compose.invalid'));
    if (a.status === 'overlap') return wrong(k('fb.compose.overlap'));
    if (pieces.length !== spec.n) return wrong(k('fb.compose.count'), { n: spec.n, used: pieces.length });
    if (a.status === 'separate') return wrong(k('fb.compose.separate'));
    if (a.status === 'touching') return wrong(k('fb.compose.touching'));
    if (!a.facts) return wrong(k('fb.compose.notQuad'), { corners: a.cornerCount });
    if (!goalHolds(spec.goal, a.facts)) return wrong(k('fb.compose.wrongShape'), { name: nameParam(a.facts.name), goal: `i18n:${k(`goals.${spec.goal}`)}` });
    return { correct: true, messageKey: k('fb.compose.ok'), messageParams: { n: spec.n, name: nameParam(a.facts.name) } };
  };
}

const composeShape: Geo4Family = {
  family: 'composeShape',
  skill: 'Snap right isosceles triangles on a grid board to make a square, rectangle, parallelogram or trapezoid from 2, 3 or 4 pieces; any non-overlapping arrangement that makes the asked shape is accepted.',
  difficulties: ['intermediate', 'advanced'],
  response: 'compose',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const pool = COMPOSE_SPECS.filter((s) => s.level === difficulty);
    const spec = pool[Math.floor(r() * pool.length) % pool.length];
    const solution = solveGoal(spec.n, spec.goal, BOARD);
    if (!solution) throw new Error(`composeShape: ${spec.n}/${spec.goal} has no solution on the board`);
    return {
      id,
      family: 'composeShape',
      difficulty,
      promptKey: k('q.compose'),
      promptParams: { n: spec.n, goal: `i18n:${k(`goals.${spec.goal}`)}` },
      noteKey: k(spec.goal === 'trapezoid' ? 'note.composeTrapezoid' : spec.goal === 'square' || spec.goal === 'rectangleNotSquare' ? 'note.composeRect' : 'note.compose'),
      response: { type: 'compose', cols: BOARD.cols, rows: BOARD.rows, pieces: spec.n },
      evaluate: composeEvaluator(spec),
      solution: encodePieces(solution),
      answerText: String(spec.n),
    };
  },
};

// ------------------------------------------------------------------ compare two assemblies

const SCENE_BOX = 140;

/** Two assemblies side by side, drawn from their pieces at the same scale, letters A and B above them. */
export function compareScene(entries: [CatalogEntry, CatalogEntry]): GeoScene {
  const extentOf = (e: CatalogEntry) => {
    const xs = e.corners.map((p) => p.x);
    const ys = e.corners.map((p) => p.y);
    return { minX: Math.min(...xs), minY: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  };
  const exts = entries.map(extentOf);
  const unit = Math.floor(SCENE_BOX / Math.max(...exts.flatMap((e) => [e.w, e.h]), 1));
  const points: ScenePoint[] = [];
  const polygons: ScenePolygon[] = [];
  entries.forEach((entry, side) => {
    const ext = exts[side];
    const left = side === 0 ? 10 : 170;
    const ox = left + (SCENE_BOX - ext.w * unit) / 2 - ext.minX * unit;
    const oy = 56 + (SCENE_BOX - ext.h * unit) / 2 - ext.minY * unit;
    const letter = side === 0 ? 'A' : 'B';
    entry.pieces.forEach((piece, pi) => {
      const ids = pieceCorners(piece).map((c, vi) => {
        const pid = `${letter}${pi}_${vi}`;
        points.push({ id: pid, x: ox + c.x * unit, y: oy + c.y * unit, dot: false });
        return pid;
      });
      polygons.push({ id: `${letter}${pi}`, vertices: ids, fill: true });
    });
    points.push({ id: `${letter}_label`, x: left + 4, y: 34, label: letter, dot: false, labelAngle: 0 });
  });
  return { points, polygons };
}

let compareCache: CatalogEntry[] | null = null;
const compareShapes = (): CatalogEntry[] => (compareCache ??= quadShapeCatalog(4, BOARD));

const composeCompare: Geo4Family = {
  family: 'composeCompare',
  skill: 'Compare two shapes made from the same four triangles: the area is the same, but which outline is longer? (exact: the long side of a triangle is shorter than two short sides).',
  difficulties: ['advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }) => {
    const shapes = compareShapes();
    const order = shuffleOf(r as Rand, shapes);
    const [a, b] = [order[0], order[1]];
    const askArea = r() < 0.4;
    const countsA = outlineEdgeCounts(a.corners);
    const countsB = outlineEdgeCounts(b.corners);
    const cmp = comparePerimeters(countsA, countsB);
    const answer = askArea ? 'same' : cmp > 0 ? 'A' : cmp < 0 ? 'B' : 'same';
    const params = { al: countsA.legs, ad: countsA.diagonals, bl: countsB.legs, bd: countsB.diagonals };
    return choiceQuestion({
      id,
      family: 'composeCompare',
      difficulty,
      promptKey: k(askArea ? 'q.compareArea' : 'q.comparePerimeter'),
      noteKey: k('note.compare'),
      scene: compareScene([a, b]),
      options: [
        { id: 'A', labelKey: k('opt.shapeA') },
        { id: 'B', labelKey: k('opt.shapeB') },
        { id: 'same', labelKey: k('opt.same') },
      ],
      columns: 3,
      correctId: answer,
      explain: () => ({ messageKey: k(askArea ? 'fb.cmp.area' : `fb.cmp.perimeter.${answer}`), messageParams: params }),
      answerText: answer === 'A' ? '1' : answer === 'B' ? '2' : '3',
    });
  },
};

export const COMPOSE_FAMILIES: Geo4Family[] = [composeShape, composeCompare];
