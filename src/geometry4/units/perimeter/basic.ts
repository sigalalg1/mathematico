/**
 * Perimeter as the length around a shape (G4G-04): trace the exposed edges, count them, compare and
 * estimate, tell perimeter from area, and units. Every answer is read from the cells of the figure.
 */
import type { Evaluation, Geo4Family, Geo4Question, Mark } from '../../question';
import { boundaryEdgeKeys, boundaryLength, incidentEdgeKeys, parseEdgeKey, shapeFacts, type BoundaryScope } from '../../../geometry/grid';
import { countQuestion, figureChoice, int, k, lengthUnit, pairFigure, pick, randomShape, rectWithHole, shapeFigure, shuffled, unitText, type UnitId } from './common';
import type { ChoiceOption, Geo4Difficulty } from '../../question';

// ------------------------------------------------------------------ trace the boundary

interface TraceSpec {
  id: string;
  family: string;
  difficulty: Geo4Difficulty;
  cells: Set<string>;
  scope: BoundaryScope;
  promptKey: string;
  noteKey?: string;
}

/** The boundary is read from the exposed edges of the cells; the answer is graded edge by edge. */
function traceQuestion(spec: TraceSpec): Geo4Question {
  const { cells, scope } = spec;
  const expected = boundaryEdgeKeys(cells, scope);
  const holeEdges = boundaryEdgeKeys(cells, 'holes');
  const incident = incidentEdgeKeys(cells);
  const solution = [...expected].sort().join(';');
  return {
    id: spec.id,
    family: spec.family,
    difficulty: spec.difficulty,
    promptKey: spec.promptKey,
    noteKey: spec.noteKey,
    response: { type: 'trace', cells: [...cells], scope },
    solution,
    answerText: String(expected.size),
    evaluate: (value): Evaluation => {
      const tokens = value === '' ? [] : value.split(';');
      const chosen = new Set(tokens.filter((token) => parseEdgeKey(token) !== null && incident.has(token)));
      const params = { p: expected.size, n: chosen.size };
      const marks: Record<string, Mark> = {};
      for (const key of chosen) marks[key] = expected.has(key) ? 'correct' : 'wrong';
      for (const key of expected) if (!chosen.has(key)) marks[key] = 'missing';
      const extra = [...chosen].filter((key) => !expected.has(key));
      const missing = [...expected].filter((key) => !chosen.has(key));
      if (extra.length === 0 && missing.length === 0 && chosen.size === tokens.length) return { correct: true, messageKey: k('fb.trace.ok'), messageParams: params, marks };
      const kind = extra.some((key) => !boundaryEdgeKeys(cells, 'all').has(key))
        ? 'inside'
        : extra.some((key) => scope === 'outer' && holeEdges.has(key))
          ? 'holeEdge'
          : extra.some((key) => scope === 'holes' && !holeEdges.has(key))
            ? 'outerEdge'
            : missing.length > 0
              ? 'missing'
              : 'wrong';
      return { correct: false, messageKey: k(`fb.trace.${kind}`), messageParams: { ...params, missing: missing.length }, marks };
    },
  };
}

const traceEdges: Geo4Family = {
  family: 'traceEdges',
  skill: 'The perimeter is the path around a shape: tap every exposed unit edge (edges shared by two squares are inside, not on the path).',
  difficulties: ['basic'],
  response: 'trace',
  make: ({ random: r, id, difficulty }) =>
    traceQuestion({ id, family: 'traceEdges', difficulty, cells: randomShape(r, int(r, 3, 6), 3, 3), scope: 'all', promptKey: k('q.trace'), noteKey: k('note.trace') }),
};

const SCOPE_PROMPTS: Record<BoundaryScope, string> = { all: 'q.traceAll', outer: 'q.traceOuter', holes: 'q.traceHole' };

const traceHole: Geo4Family = {
  family: 'traceHole',
  skill: 'A shape with a hole has two boundaries: trace the outer boundary, the boundary of the hole, or all of it, as the wording says.',
  difficulties: ['intermediate', 'advanced'],
  response: 'trace',
  make: ({ random: r, id, difficulty }) => {
    const w = int(r, 4, 5);
    const h = int(r, 3, 4);
    const { cells } = rectWithHole(r, w, h, 1, h >= 4 && r() < 0.5 ? 2 : 1);
    const scope = pick(r, ['outer', 'holes', 'all'] as const);
    return traceQuestion({ id, family: 'traceHole', difficulty, cells, scope, promptKey: k(SCOPE_PROMPTS[scope]), noteKey: k('note.traceHole') });
  },
};

// ------------------------------------------------------------------ count the unit edges around a shape

const countAround: Geo4Family = {
  family: 'countAround',
  skill: 'Perimeter of a shape made of unit squares: count the unit edges on its boundary (shared edges are not counted), not the squares.',
  difficulties: ['basic', 'intermediate'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const basic = difficulty === 'basic';
    let cells = randomShape(r, basic ? int(r, 4, 7) : int(r, 7, 11), basic ? 4 : 5, basic ? 4 : 5);
    for (let attempt = 0; attempt < 200 && !basic && shapeFacts(cells).boundingBoxPerimeter === shapeFacts(cells).perimeter; attempt += 1) cells = randomShape(r, int(r, 7, 11), 5, 5);
    const facts = shapeFacts(cells);
    const { len } = lengthUnit(r);
    const params = { p: facts.perimeter, area: facts.area, box: facts.boundingBoxPerimeter, len: unitText(len) };
    const mistakes = [{ value: facts.area, key: k('fb.mixArea'), params }];
    if (facts.boundingBoxPerimeter !== facts.perimeter && facts.boundingBoxPerimeter !== facts.area) mistakes.push({ value: facts.boundingBoxPerimeter, key: k('fb.mixBox'), params });
    return countQuestion({
      id,
      family: 'countAround',
      difficulty,
      promptKey: k('q.countAround'),
      promptParams: { len: unitText(len) },
      noteKey: k('note.countAround'),
      figure: shapeFigure(cells),
      answer: facts.perimeter,
      unit: len,
      feedbackKey: k('fb.countAround'),
      feedbackParams: params,
      mistakes,
    });
  },
};

// ------------------------------------------------------------------ perimeter or area? (words), units

interface Scenario {
  id: string;
  kind: 'perimeter' | 'area';
  scale: 'cm' | 'm';
}

const SCENARIOS: Scenario[] = [
  { id: 'fenceGarden', kind: 'perimeter', scale: 'm' },
  { id: 'ribbonFrame', kind: 'perimeter', scale: 'cm' },
  { id: 'joggingField', kind: 'perimeter', scale: 'm' },
  { id: 'borderPoster', kind: 'perimeter', scale: 'cm' },
  { id: 'paintWall', kind: 'area', scale: 'm' },
  { id: 'carpetRoom', kind: 'area', scale: 'm' },
  { id: 'coverNotebook', kind: 'area', scale: 'cm' },
  { id: 'grassLawn', kind: 'area', scale: 'm' },
  { id: 'tileKitchen', kind: 'area', scale: 'm' },
];

const perimeterOrAreaWord: Geo4Family = {
  family: 'perimeterOrAreaWord',
  skill: 'Tell from a story whether it asks for the perimeter (the length around: fence, ribbon, border) or the area (the surface covered: paint, carpet, tiles).',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const s = pick(r, SCENARIOS);
    const options: ChoiceOption[] = shuffled(r, [
      { id: 'perimeter', labelKey: k('opt.perimeter') },
      { id: 'area', labelKey: k('opt.area') },
    ]);
    return figureChoice({
      id,
      family: 'perimeterOrAreaWord',
      difficulty,
      promptKey: k('q.kindWord'),
      promptParams: { story: `i18n:${k(`scn.${s.id}`)}` },
      options,
      correctId: s.kind,
      columns: 2,
      explain: () => ({ messageKey: k(`fb.kind.${s.kind}`), messageParams: { story: `i18n:${k(`scn.${s.id}`)}` } }),
    });
  },
};

const UNIT_OPTIONS: ChoiceOption[] = (['cm', 'm', 'cm2', 'm2'] as const).map((u) => ({ id: u, labelKey: `geometry4.area.unit.${u}` }));

const unitsFor: Geo4Family = {
  family: 'unitsFor',
  skill: 'Perimeter is a length (cm, m); area is a surface (cm2, m2): choose the unit for a story.',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const s = pick(r, SCENARIOS);
    const correct: UnitId = s.kind === 'perimeter' ? s.scale : (`${s.scale}2` as UnitId);
    return figureChoice({
      id,
      family: 'unitsFor',
      difficulty,
      promptKey: k('q.unitsFor'),
      promptParams: { story: `i18n:${k(`scn.${s.id}`)}` },
      options: UNIT_OPTIONS,
      correctId: correct,
      columns: 2,
      explain: (picked) => {
        const wrongKind = picked !== null && (picked.endsWith('2') !== (s.kind === 'area'));
        const key = picked === correct ? 'fb.units.ok' : wrongKind ? `fb.units.kind.${s.kind}` : 'fb.units.scale';
        return { messageKey: k(key), messageParams: { story: `i18n:${k(`scn.${s.id}`)}`, unit: unitText(correct) } };
      },
    });
  },
};

// ------------------------------------------------------------------ compare perimeters by looking, estimate with a ribbon

const CMP_OPTIONS: ChoiceOption[] = [
  { id: 'A', labelKey: k('opt.a') },
  { id: 'B', labelKey: k('opt.b') },
  { id: 'same', labelKey: k('opt.same') },
];

const BARS: [Set<string>, Set<string>] = [
  new Set(['0,0', '1,0', '0,1', '1,1']),
  new Set(['0,0', '1,0', '2,0', '3,0']),
];

/** Two shapes with the same area (ask about the perimeter) or the same perimeter (ask about the area). */
function findPair(r: () => number, mode: 'perimeter' | 'area', maxCells: number): { a: Set<string>; b: Set<string> } {
  const wantSame = r() < 0.3;
  for (let attempt = 0; attempt < 300; attempt += 1) {
    if (mode === 'perimeter') {
      const n = int(r, 4, maxCells);
      const a = randomShape(r, n, 4, 4);
      const b = randomShape(r, n, 5, 5);
      if ((boundaryLength(a) === boundaryLength(b)) === wantSame) return { a, b };
    } else {
      const a = randomShape(r, int(r, 3, maxCells), 4, 4);
      const b = randomShape(r, int(r, 3, maxCells), 5, 5);
      if (boundaryLength(a) === boundaryLength(b) && (a.size === b.size) === wantSame) return { a, b };
    }
  }
  return mode === 'perimeter' ? { a: BARS[0], b: BARS[1] } : { a: new Set(['0,0', '1,0', '2,0', '0,1', '1,1', '2,1']), b: new Set(['0,0', '1,0', '2,0', '3,0']) };
}

const compareShapes: Geo4Family = {
  family: 'compareShapes',
  skill: 'Compare shapes: the same area can have different perimeters, and the same perimeter different areas (counted on the squares, not by eye).',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const mode = r() < 0.55 ? 'perimeter' : 'area';
    const { a, b } = findPair(r, mode, difficulty === 'basic' ? 6 : 8);
    const fa = shapeFacts(a);
    const fb = shapeFacts(b);
    const va = mode === 'perimeter' ? fa.perimeter : fa.area;
    const vb = mode === 'perimeter' ? fb.perimeter : fb.area;
    const correct = va === vb ? 'same' : mode === 'perimeter' ? (va > vb ? 'A' : 'B') : va > vb ? 'A' : 'B';
    return figureChoice({
      id,
      family: 'compareShapes',
      difficulty,
      promptKey: k(mode === 'perimeter' ? 'q.compareLonger' : 'q.compareLarger'),
      noteKey: k(mode === 'perimeter' ? 'note.compareLonger' : 'note.compareLarger'),
      figure: pairFigure(a, b),
      options: CMP_OPTIONS,
      correctId: correct,
      columns: 3,
      explain: () => ({
        messageKey: k(`fb.compare.${mode}.${correct === 'same' ? 'same' : 'diff'}`),
        messageParams: { pa: fa.perimeter, pb: fb.perimeter, aa: fa.area, ab: fb.area },
      }),
    });
  },
};

const ribbonFit: Geo4Family = {
  family: 'ribbonFit',
  skill: 'Estimate and check: is a ribbon of a given length too short, exact or longer than needed to go once around a shape?',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const cells = randomShape(r, int(r, 4, difficulty === 'basic' ? 7 : 10), 4, 4);
    const p = boundaryLength(cells);
    const delta = pick(r, [-2, 0, 0, 2]) + (r() < 0.3 ? pick(r, [-4, 4]) : 0);
    const length = Math.max(2, p + delta);
    const correct = length < p ? 'short' : length === p ? 'exact' : 'extra';
    return figureChoice({
      id,
      family: 'ribbonFit',
      difficulty,
      promptKey: k('q.ribbon'),
      promptParams: { length },
      figure: shapeFigure(cells),
      options: [
        { id: 'short', labelKey: k('opt.tooShort') },
        { id: 'exact', labelKey: k('opt.exact') },
        { id: 'extra', labelKey: k('opt.extra') },
      ],
      correctId: correct,
      columns: 3,
      explain: () => ({ messageKey: k(`fb.ribbon.${correct}`), messageParams: { length, p, diff: Math.abs(length - p) } }),
    });
  },
};

export const BASIC_FAMILIES: Geo4Family[] = [traceEdges, traceHole, countAround, perimeterOrAreaWord, unitsFor, compareShapes, ribbonFit];
