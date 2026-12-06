import {
  buildGeo4Session,
  decodeGridPoints,
  decodeIds,
  defineGeo4Activity,
  encodeGridPoints,
  encodeIds,
  sameIds,
  setMarks,
  type ChoiceOption,
  type Evaluation,
  type FamilyContext,
  type Geo4Difficulty,
  type Geo4Family,
  type Geo4Question,
  type Mark,
} from '../../question';
import { classifyTriangle, type AngleClass, type Pt, type SideClass, type TriangleInfo } from '../../math';
import type { GeoScene } from '../../scene';
import { pickName } from '../../names';
import {
  ALL_CELLS,
  ANGLE_KINDS,
  POSSIBLE_CELLS,
  SIDE_KINDS,
  angleDegrees,
  cellBoxes,
  cellKey,
  cellOf,
  classOf,
  designTriangle,
  fromAngles,
  fromLengths,
  isInsideStage,
  labelsAreClear,
  makeTriangle,
  obtuseAngleVertex,
  outwardAngle,
  pick,
  pickLetters,
  place,
  rand,
  randomPlacement,
  rightAngleVertex,
  shuffle,
  sideIds,
  thumbScene,
  tickMarks,
  triangleScene,
  triangleSet,
  visualMargins,
  type Cell,
  type TriSceneOptions,
} from './tri';
import { COUNTER_STATEMENTS, STATEMENTS, holds, statementTruth } from './statements';

const K = (key: string): string => `geometry4.triangles.${key}`;
const rng = (ctx: FamilyContext) => ctx.random;
const LETTER_IDS = ['A', 'B', 'C'];

// ---------------------------------------------------------------- helpers

const matchesSide = (info: TriangleInfo, target: SideClass): boolean => (target === 'isosceles' ? info.atLeastTwoEqual : info.sides === target);
/** Cells (possible ones) filtered by side and/or angle kinds. */
function cells(filter: { sides?: readonly SideClass[]; angles?: readonly AngleClass[] } = {}): Cell[] {
  return POSSIBLE_CELLS.filter((c) => (!filter.sides || filter.sides.includes(c.sides)) && (!filter.angles || filter.angles.includes(c.angles)));
}
/** A random cell with a bias against equilateral (it can only be acute) so every kind appears. */
function randomCell(random: () => number, filter: { sides?: readonly SideClass[]; angles?: readonly AngleClass[] } = {}): Cell {
  const pool = cells(filter);
  const weighted = pool.flatMap((c) => (c.sides === 'equilateral' ? [c] : [c, c]));
  return pick(random, weighted);
}
const sideLabel = (s: SideClass): ChoiceOption => ({ id: s, labelKey: K(`name.sides.${s}`) });
const angleLabel = (a: AngleClass): ChoiceOption => ({ id: a, labelKey: K(`name.angles.${a}`) });

/** Indices (0..2, side opposite vertex i) of the sides that share their length with another side. */
function equalSideIndices(info: TriangleInfo): number[] {
  const l = info.lengths;
  return [0, 1, 2].filter((i) => [0, 1, 2].some((j) => j !== i && Math.abs(l[i] - l[j]) <= 1e-6 * Math.max(1, l[i])));
}

interface Single {
  pts: Pt[];
  letters: string[];
  scene: GeoScene;
  info: TriangleInfo;
  sides: string[];
}

/** One labelled triangle with clear labels, built to the cell and checked from its coordinates. */
function single(
  random: () => number,
  cell: Cell,
  opts: { sceneOpts?: (pts: Pt[]) => TriSceneOptions; avoidAxes?: boolean; margin?: number } = {},
): Single {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const pts = makeTriangle(cell, random, { avoidAxes: opts.avoidAxes, margin: opts.margin });
    const letters = pickLetters(random);
    const scene = triangleScene(pts, { letters, ...(opts.sceneOpts?.(pts) ?? {}) });
    if (!isInsideStage(pts, 28) || !labelsAreClear(scene)) continue;
    return { pts, letters, scene, info: classOf(pts), sides: sideIds(letters) };
  }
  throw new Error('could not build a readable triangle scene');
}

function choiceQuestion(
  ctx: FamilyContext,
  family: string,
  base: {
    promptKey: string;
    promptParams?: Record<string, string | number>;
    noteKey?: string;
    scene?: GeoScene;
    options: ChoiceOption[];
    columns?: 1 | 2 | 3;
    correct: string;
    message: (value: string) => string;
    marks?: Record<string, Mark>;
    answerText: string;
  },
): Geo4Question {
  return {
    id: ctx.id,
    family,
    difficulty: ctx.difficulty,
    promptKey: base.promptKey,
    promptParams: base.promptParams,
    noteKey: base.noteKey,
    scene: base.scene,
    response: { type: 'choice', options: base.options, columns: base.columns },
    evaluate: (value): Evaluation => ({ correct: value === base.correct, messageKey: base.message(value), marks: base.marks }),
    solution: base.correct,
    answerText: base.answerText,
  };
}

const EXCLUSIVE_NOTE = K('notes.sidesExclusive');
const ISOSCELES_NOTE = K('notes.isoscelesInclusive');

/** Marks the equal sides (green) or the vertex of the special angle, so the explanation points at the figure. */
function sideMarks(s: Single): Record<string, Mark> {
  const marks: Record<string, Mark> = {};
  for (const i of equalSideIndices(s.info)) marks[s.sides[i]] = 'correct';
  return marks;
}
function angleMarksFor(s: Single): Record<string, Mark> {
  const marks: Record<string, Mark> = {};
  const v = s.info.angles === 'right' ? rightAngleVertex(s.pts) : s.info.angles === 'obtuse' ? obtuseAngleVertex(s.pts) : -1;
  if (v >= 0) marks[s.letters[v]] = 'correct';
  return marks;
}

// ------------------------------------------------------------ basic families

/** Three small triangles; pick the one with the named side property. Exactly one fits, under the inclusive reading too. */
const pickBySides: Geo4Family = {
  family: 'pickBySides',
  skill: 'Identify an equilateral, isosceles or scalene triangle among three pictures',
  difficulties: ['basic'],
  response: 'choice',
  make: (ctx) => {
    const random = rng(ctx);
    const target = pick(random, SIDE_KINDS);
    const cellFor = (sides: SideClass): Cell => randomCell(random, { sides: [sides] });
    const kinds: SideClass[] =
      target === 'equilateral' ? ['equilateral', 'isosceles', 'scalene'] : target === 'isosceles' ? ['isosceles', 'scalene', 'scalene'] : ['scalene', 'isosceles', 'equilateral'];
    const shapes = shuffle(random, kinds).map((sides) => ({ pts: makeTriangle(cellFor(sides), random, { margin: 26 }) }));
    const ids = ['A', 'B', 'C'];
    const options: ChoiceOption[] = shapes.map((shape, i) => ({ id: ids[i], label: ids[i], scene: thumbScene(shape.pts) }));
    const correct = ids.filter((_, i) => matchesSide(classOf(shapes[i].pts), target));
    if (correct.length !== 1) throw new Error('pickBySides: expected exactly one fitting triangle');
    return choiceQuestion(ctx, 'pickBySides', {
      promptKey: K(`prompts.pickSides.${target}`),
      noteKey: target === 'isosceles' ? ISOSCELES_NOTE : undefined,
      options,
      columns: 3,
      correct: correct[0],
      message: () => K(`fb.def.${target}`),
      answerText: correct[0],
    });
  },
};

const pickByAngles: Geo4Family = {
  family: 'pickByAngles',
  skill: 'Identify an acute, right or obtuse triangle among three pictures',
  difficulties: ['basic'],
  response: 'choice',
  make: (ctx) => {
    const random = rng(ctx);
    const target = pick(random, ANGLE_KINDS);
    const shapes = shuffle(random, ANGLE_KINDS).map((angles) => makeTriangle(randomCell(random, { angles: [angles] }), random, { margin: 26 }));
    const ids = ['A', 'B', 'C'];
    const options: ChoiceOption[] = shapes.map((pts, i) => ({ id: ids[i], label: ids[i], scene: thumbScene(pts) }));
    const correct = ids.filter((_, i) => classOf(shapes[i]).angles === target);
    if (correct.length !== 1) throw new Error('pickByAngles: expected exactly one fitting triangle');
    return choiceQuestion(ctx, 'pickByAngles', {
      promptKey: K(`prompts.pickAngles.${target}`),
      options,
      columns: 3,
      correct: correct[0],
      message: () => K(`fb.def.${target}`),
      answerText: correct[0],
    });
  },
};

const nameSides: Geo4Family = {
  family: 'nameSides',
  skill: 'Classify one triangle by its sides (equilateral / isosceles / scalene)',
  difficulties: ['basic'],
  response: 'choice',
  make: (ctx) => {
    const random = rng(ctx);
    const s = single(random, randomCell(random));
    const truth = s.info.sides;
    return choiceQuestion(ctx, 'nameSides', {
      promptKey: K('prompts.nameSides'),
      noteKey: EXCLUSIVE_NOTE,
      scene: s.scene,
      options: SIDE_KINDS.map(sideLabel),
      columns: 1,
      correct: truth,
      message: () => K(`fb.sides.${truth}`),
      marks: sideMarks(s),
      answerText: truth,
    });
  },
};

const nameAngles: Geo4Family = {
  family: 'nameAngles',
  skill: 'Classify one triangle by its angles (acute / right / obtuse)',
  difficulties: ['basic'],
  response: 'choice',
  make: (ctx) => {
    const random = rng(ctx);
    const s = single(random, randomCell(random));
    const truth = s.info.angles;
    return choiceQuestion(ctx, 'nameAngles', {
      promptKey: K('prompts.nameAngles'),
      scene: s.scene,
      options: ANGLE_KINDS.map(angleLabel),
      columns: 1,
      correct: truth,
      message: () => K(`fb.angles.${truth}`),
      marks: angleMarksFor(s),
      answerText: truth,
    });
  },
};

const findEqualSides: Geo4Family = {
  family: 'findEqualSides',
  skill: 'Select the two equal sides of an isosceles triangle',
  difficulties: ['basic'],
  response: 'select',
  make: (ctx) => {
    const random = rng(ctx);
    const s = single(random, { sides: 'isosceles', angles: pick(random, ANGLE_KINDS) });
    const correct = equalSideIndices(s.info).map((i) => s.sides[i]);
    return {
      id: ctx.id,
      family: 'findEqualSides',
      difficulty: ctx.difficulty,
      promptKey: K('prompts.equalSides'),
      noteKey: K('notes.selectTwo'),
      scene: s.scene,
      response: { type: 'select', target: 'segment', max: 2 },
      evaluate: (value) => {
        const chosen = decodeIds(value);
        const ok = sameIds(chosen, correct);
        return { correct: ok, messageKey: ok ? K('fb.equalSides.ok') : K('fb.equalSides.wrong'), marks: setMarks(chosen, correct) };
      },
      solution: encodeIds(correct),
      answerText: correct.map((id) => id.replace('-', '')).join(', '),
    };
  },
};

/** Select the right (or obtuse) angle; all three angles are shown the same way (plain arcs) so nothing gives it away. */
const findSpecialAngle: Geo4Family = {
  family: 'findSpecialAngle',
  skill: 'Select the right angle (or the obtuse angle) of a triangle',
  difficulties: ['basic'],
  response: 'select',
  make: (ctx) => {
    const random = rng(ctx);
    const kind: 'right' | 'obtuse' = random() < 0.55 ? 'right' : 'obtuse';
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const s = single(random, randomCell(random, { angles: [kind], sides: kind === 'right' ? ['isosceles', 'scalene'] : undefined }), {
        margin: 40,
        sceneOpts: () => ({ angles: [{ marker: 'arc' }, { marker: 'arc' }, { marker: 'arc' }] }),
      });
      // tap targets of the three angles must not crowd each other
      const spots = s.pts.map((p, i) => {
        const a = (outwardAngle(s.pts, i) * Math.PI) / 180;
        return { x: p.x - Math.cos(a) * 30, y: p.y - Math.sin(a) * 30 };
      });
      const apart = [0, 1, 2].every((i) => [0, 1, 2].every((j) => i === j || Math.hypot(spots[i].x - spots[j].x, spots[i].y - spots[j].y) >= 46));
      if (!apart) continue;
      const v = kind === 'right' ? rightAngleVertex(s.pts) : obtuseAngleVertex(s.pts);
      const target = `angle-${s.letters[v]}`;
      return {
        id: ctx.id,
        family: 'findSpecialAngle',
        difficulty: ctx.difficulty,
        promptKey: K(`prompts.findAngle.${kind}`),
        scene: s.scene,
        response: { type: 'select', target: 'angle', max: 1 },
        evaluate: (value) => {
          const chosen = decodeIds(value);
          const ok = sameIds(chosen, [target]);
          return { correct: ok, messageKey: ok ? K(`fb.angle.${kind}.ok`) : K(`fb.angle.${kind}.wrong`), marks: { [target]: ok ? 'correct' : 'missing', ...Object.fromEntries(chosen.filter((c) => c !== target).map((c) => [c, 'wrong' as Mark])) } };
        },
        solution: target,
        answerText: s.letters[v],
      };
    }
    throw new Error('findSpecialAngle: no readable figure');
  },
};

// ------------------------------------------------------- intermediate families

const SELECT_ALL_CATEGORIES = ['equilateral', 'isosceles', 'scalene', 'acute', 'right', 'obtuse'] as const;
type Category = (typeof SELECT_ALL_CATEGORIES)[number];
const cellHas = (cell: Cell, cat: Category): boolean =>
  cat === 'equilateral' ? cell.sides === 'equilateral' : cat === 'isosceles' ? cell.sides !== 'scalene' : cat === 'scalene' ? cell.sides === 'scalene' : cell.angles === cat;

const selectAll: Geo4Family = {
  family: 'selectAll',
  skill: 'Select ALL the triangles of one category among several (isosceles includes equilateral)',
  difficulties: ['intermediate'],
  response: 'select',
  make: (ctx) => {
    const random = rng(ctx);
    const cat = pick(random, SELECT_ALL_CATEGORIES);
    const total = random() < 0.5 ? 4 : 6;
    const layout = total === 4 ? { cols: 2, rows: 2 } : { cols: 3, rows: 2 };
    const boxes = cellBoxes(layout);
    const fitting = POSSIBLE_CELLS.filter((c) => cellHas(c, cat));
    const others = POSSIBLE_CELLS.filter((c) => !cellHas(c, cat));
    const nCorrect = 1 + Math.floor(random() * Math.min(3, total - 2));
    let chosenCells: Cell[] = [];
    for (let attempt = 0; attempt < 50; attempt += 1) {
      chosenCells = [];
      for (let i = 0; i < nCorrect; i += 1) chosenCells.push(pick(random, cat === 'isosceles' && i === 0 && random() < 0.4 ? fitting.filter((c) => c.sides === 'equilateral') : fitting));
      for (let i = nCorrect; i < total; i += 1) chosenCells.push(pick(random, others));
      if (new Set(chosenCells.map(cellKey)).size >= Math.min(total - 1, 4)) break;
    }
    const order = shuffle(random, chosenCells);
    const triangles = order.map((cell, i) => makeTriangle(cell, random, { size: boxes[i].size, offset: boxes[i].offset, margin: 14 }));
    const correct = triangles.map((pts, i) => ({ pts, id: `t${i + 1}` })).filter(({ pts }) => cellHas(cellOf(pts), cat)).map((x) => x.id);
    if (correct.length === 0 || correct.length === total) throw new Error('selectAll: needs a mix');
    const eqMissed = (chosen: string[]) => cat === 'isosceles' && correct.some((id) => !chosen.includes(id) && classOf(triangles[Number(id.slice(1)) - 1]).sides === 'equilateral');
    return {
      id: ctx.id,
      family: 'selectAll',
      difficulty: ctx.difficulty,
      promptKey: K(`prompts.selectAll.${cat}`),
      noteKey: cat === 'isosceles' ? K('notes.selectAllIsosceles') : K('notes.selectAll'),
      scene: triangleSet(triangles),
      response: { type: 'select', target: 'polygon' },
      evaluate: (value) => {
        const chosen = decodeIds(value);
        const ok = sameIds(chosen, correct);
        const missing = correct.some((id) => !chosen.includes(id));
        const extra = chosen.some((id) => !correct.includes(id));
        const key = ok ? 'fb.selectAll.ok' : eqMissed(chosen) ? 'fb.selectAll.equilateralToo' : missing && extra ? 'fb.selectAll.mixed' : missing ? 'fb.selectAll.missing' : 'fb.selectAll.extra';
        return { correct: ok, messageKey: K(key), marks: setMarks(chosen, correct) };
      },
      solution: encodeIds(correct),
      answerText: correct.join(', '),
    };
  },
};

const classifyRotated: Geo4Family = {
  family: 'classifyRotated',
  skill: 'Classify a turned triangle (by sides or by angles); turning never changes the kind',
  difficulties: ['intermediate'],
  response: 'choice',
  make: (ctx) => {
    const random = rng(ctx);
    const bySides = random() < 0.5;
    const s = single(random, randomCell(random), { avoidAxes: true });
    const truth = bySides ? s.info.sides : s.info.angles;
    return choiceQuestion(ctx, 'classifyRotated', {
      promptKey: K(bySides ? 'prompts.rotated.sides' : 'prompts.rotated.angles'),
      noteKey: bySides ? EXCLUSIVE_NOTE : undefined,
      scene: s.scene,
      options: bySides ? SIDE_KINDS.map(sideLabel) : ANGLE_KINDS.map(angleLabel),
      columns: 1,
      correct: truth,
      message: () => K(`fb.rot.${bySides ? 'sides' : 'angles'}.${truth}`),
      marks: bySides ? sideMarks(s) : angleMarksFor(s),
      answerText: truth,
    });
  },
};

/** Degree labels at the vertices (outside), an arc at every angle and a square at a right angle. */
function degreeScene(pts: Pt[], prefix = '', letters: string[] = LETTER_IDS): GeoScene {
  const degrees = angleDegrees(pts).map((d) => Math.round(d));
  const right = rightAngleVertex(pts);
  return triangleScene(pts, {
    letters,
    prefix,
    labels: false,
    vertexText: degrees.map((d) => `${d}°`),
    angles: degrees.map((_, i) => ({ marker: i === right ? 'right' : 'arc' })),
  });
}

/** Integer angle triples whose triangle is unambiguous to the eye. */
function angleTriple(random: () => number, kind: AngleClass): [number, number, number] {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    let a: number;
    let b: number;
    let c: number;
    if (kind === 'acute') {
      a = Math.round(rand(random, 42, 78));
      b = Math.round(rand(random, 42, 78));
      c = 180 - a - b;
      if (c < 42 || c > 78) continue;
    } else if (kind === 'right') {
      a = 90;
      b = Math.round(rand(random, 28, 62));
      c = 90 - b;
    } else {
      a = Math.round(rand(random, 104, 132));
      b = Math.round(rand(random, 24, 50));
      c = 180 - a - b;
      if (c < 24) continue;
    }
    const triple = shuffle(random, [a, b, c]) as [number, number, number];
    if (visualMargins(fromAngles(...triple)).nearEqual < 0.08) continue;
    return triple;
  }
  return kind === 'acute' ? [50, 60, 70] : kind === 'right' ? [90, 35, 55] : [115, 40, 25];
}

const rotatedReference: Geo4Family = {
  family: 'rotatedReference',
  skill: 'The same triangle is shown marked and turned: classify the turned one (rotation does not change it)',
  difficulties: ['intermediate'],
  response: 'choice',
  make: (ctx) => {
    const random = rng(ctx);
    const bySides = true;
    for (let attempt = 0; attempt < 60; attempt += 1) {
      let design: Pt[];
      let cell: Cell;
      if (bySides) {
        cell = randomCell(random);
        design = fromDesign(cell, random);
      } else {
        throw new Error('unreachable');
      }
      const boxes = cellBoxes({ cols: 2, rows: 1 });
      const margin = bySides ? 22 : 44;
      const turn = rand(random, 50, 310);
      const left = place(design, { rotation: 180, size: boxes[0].size, offset: boxes[0].offset, margin });
      const right = place(design, { rotation: 180 + turn, size: boxes[1].size, offset: boxes[1].offset, margin });
      const info = classOf(right);
      if (info.sides !== classOf(left).sides || info.angles !== classOf(left).angles) continue;
      const m = visualMargins(right);
      if (m.nearRight < 10 || m.nearEqual < 0.08) continue;
      const lScene = bySides ? triangleScene(left, { prefix: 'L', labels: false, ticks: tickMarks(left) }) : degreeScene(left, 'L');
      const rScene = triangleScene(right, { prefix: 'R', labels: false });
      const scene: GeoScene = {
        points: [...lScene.points, ...rScene.points],
        segments: [...(lScene.segments ?? []), ...(rScene.segments ?? [])],
        angles: lScene.angles,
      };
      if (!labelsAreClear(scene) || !isInsideStage([...left, ...right], 14)) continue;
      const truth = bySides ? info.sides : info.angles;
      const sides = sideIds(['RA', 'RB', 'RC']);
      const marks: Record<string, Mark> = {};
      if (bySides) for (const i of equalSideIndices(info)) marks[sides[i]] = 'correct';
      return choiceQuestion(ctx, 'rotatedReference', {
        promptKey: K('prompts.rotRef.sides'),
        noteKey: K('notes.rotRefSides'),
        scene,
        options: bySides ? SIDE_KINDS.map(sideLabel) : ANGLE_KINDS.map(angleLabel),
        columns: 1,
        correct: truth,
        message: () => K(`fb.rot.${bySides ? 'sides' : 'angles'}.${truth}`),
        marks,
        answerText: truth,
      });
    }
    throw new Error('rotatedReference: no readable figure');
  },
};

function fromDesign(cell: Cell, random: () => number): Pt[] {
  for (let i = 0; i < 40; i += 1) {
    const d = designTriangle(cell, random);
    const m = visualMargins(place(d, { rotation: 0 }));
    if (m.nearRight >= 10 && m.nearEqual >= 0.08 && m.minAngle >= 24) return d;
  }
  throw new Error('no design');
}

const classifyWithTicks: Geo4Family = {
  family: 'classifyWithTicks',
  skill: 'Classify a triangle by its sides using equal-length tick marks',
  difficulties: ['intermediate'],
  response: 'choice',
  make: (ctx) => {
    const random = rng(ctx);
    const s = single(random, randomCell(random), { sceneOpts: (pts) => ({ ticks: tickMarks(pts), labels: random() < 0.5 }) });
    const truth = s.info.sides;
    return choiceQuestion(ctx, 'classifyWithTicks', {
      promptKey: K('prompts.ticks'),
      noteKey: K('notes.ticksMeaning'),
      scene: s.scene,
      options: SIDE_KINDS.map(sideLabel),
      columns: 1,
      correct: truth,
      message: () => K(`fb.ticks.${truth}`),
      answerText: truth,
    });
  },
};

/** Integer side lengths drawn to scale. */
function lengthsFor(random: () => number, kind: SideClass): [number, number, number] {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    let l: number[];
    if (kind === 'equilateral') {
      const n = 3 + Math.floor(random() * 7);
      l = [n, n, n];
    } else if (kind === 'isosceles') {
      const m = 4 + Math.floor(random() * 6);
      const n = 2 + Math.floor(random() * (2 * m - 3));
      if (n === m) continue;
      l = [m, m, n];
    } else {
      const a = 3 + Math.floor(random() * 6);
      const b = a + 1 + Math.floor(random() * 3);
      const c = b + 1 + Math.floor(random() * 3);
      l = [a, b, c];
    }
    const [x, y, z] = l;
    if (x + y <= z || x + z <= y || y + z <= x) continue;
    const shuffled = shuffle(random, l) as [number, number, number];
    const m = visualMargins(fromLengths(...shuffled));
    if (m.nearRight < 10 || m.nearEqual < 0.08 || m.minAngle < 24) continue;
    return shuffled;
  }
  return kind === 'equilateral' ? [5, 5, 5] : kind === 'isosceles' ? [6, 6, 4] : [4, 5, 7];
}

const classifyWithLengths: Geo4Family = {
  family: 'classifyWithLengths',
  skill: 'Classify a triangle by its sides from the given side lengths',
  difficulties: ['intermediate'],
  response: 'choice',
  make: (ctx) => {
    const random = rng(ctx);
    const kind = pick(random, SIDE_KINDS);
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const lengths = lengthsFor(random, kind);
      const design = fromLengths(...lengths);
      const placement = randomPlacement(random);
      const pts = place(design, { ...placement, margin: 62 });
      const info = classOf(pts);
      // sides: vertex 0..2 are opposite lengths a, b, c as built; after shifting vertices, read lengths from the final shape.
      if (info.sides !== kind) continue;
      // Label each side with the exact integer it was built from.
      const built = [lengths[0], lengths[1], lengths[2]];
      const shift = placement.shift;
      // pts[i] = fitted[(i + shift) % 3]; side opposite vertex i of `pts` is the side opposite design vertex (i + shift) % 3.
      const lens = [0, 1, 2].map((i) => String(built[(i + shift) % 3]));
      const scene = triangleScene(pts, { labels: false, lengths: lens });
      if (!labelsAreClear(scene) || !isInsideStage(pts, 30)) continue;
      return choiceQuestion(ctx, 'classifyWithLengths', {
        promptKey: K('prompts.lengths'),
        noteKey: EXCLUSIVE_NOTE,
        scene,
        options: SIDE_KINDS.map(sideLabel),
        columns: 1,
        correct: kind,
        message: () => K(`fb.lengths.${kind}`),
        answerText: kind,
      });
    }
    throw new Error('classifyWithLengths: no readable figure');
  },
};

const classifyWithAngleMarks: Geo4Family = {
  family: 'classifyWithAngleMarks',
  skill: 'Classify a triangle by its angles using angle markings (square right-angle marker, arcs with degrees)',
  difficulties: ['intermediate'],
  response: 'choice',
  make: (ctx) => {
    const random = rng(ctx);
    const kind = pick(random, ANGLE_KINDS);
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const design = fromAngles(...angleTriple(random, kind));
      const pts = place(design, { ...randomPlacement(random), margin: 62 });
      if (classOf(pts).angles !== kind) continue;
      const scene = degreeScene(pts);
      if (!labelsAreClear(scene) || !isInsideStage(pts, 30)) continue;
      return choiceQuestion(ctx, 'classifyWithAngleMarks', {
        promptKey: K('prompts.angleMarks'),
        noteKey: K('notes.angleMarks'),
        scene,
        options: ANGLE_KINDS.map(angleLabel),
        columns: 1,
        correct: kind,
        message: () => K(`fb.angleMarks.${kind}`),
        answerText: kind,
      });
    }
    throw new Error('classifyWithAngleMarks: no readable figure');
  },
};

const baseAndLegs: Geo4Family = {
  family: 'baseAndLegs',
  skill: 'Select the two legs (or the base) of an isosceles triangle',
  difficulties: ['intermediate'],
  response: 'select',
  make: (ctx) => {
    const random = rng(ctx);
    const askLegs = random() < 0.6;
    const withTicks = random() < 0.4;
    const s = single(random, { sides: 'isosceles', angles: pick(random, ANGLE_KINDS) }, { sceneOpts: (pts) => ({ ticks: withTicks ? tickMarks(pts) : undefined }) });
    const equal = equalSideIndices(s.info);
    const baseIndex = [0, 1, 2].find((i) => !equal.includes(i))!;
    const legs = equal.map((i) => s.sides[i]);
    const base = [s.sides[baseIndex]];
    const correct = askLegs ? legs : base;
    return {
      id: ctx.id,
      family: 'baseAndLegs',
      difficulty: ctx.difficulty,
      promptKey: K(askLegs ? 'prompts.legs' : 'prompts.base'),
      noteKey: K(askLegs ? 'notes.selectTwo' : 'notes.selectOne'),
      scene: s.scene,
      response: { type: 'select', target: 'segment', max: askLegs ? 2 : 1 },
      evaluate: (value) => {
        const chosen = decodeIds(value);
        const ok = sameIds(chosen, correct);
        return { correct: ok, messageKey: K(askLegs ? (ok ? 'fb.baseLegs.legsOk' : 'fb.baseLegs.legs') : ok ? 'fb.baseLegs.baseOk' : 'fb.baseLegs.base'), marks: setMarks(chosen, correct) };
      },
      solution: encodeIds(correct),
      answerText: correct.map((id) => id.replace('-', '')).join(', '),
    };
  },
};

/** Four combination options around the true one: same sides/other angle, other sides/same angle, both different. */
function comboOptions(random: () => number, truth: Cell): Cell[] {
  const others = POSSIBLE_CELLS.filter((c) => cellKey(c) !== cellKey(truth));
  const sameSides = others.filter((c) => c.sides === truth.sides);
  const sameAngles = others.filter((c) => c.angles === truth.angles);
  const neither = others.filter((c) => c.sides !== truth.sides && c.angles !== truth.angles);
  const picks: Cell[] = [];
  const take = (pool: Cell[]) => {
    const fresh = pool.filter((c) => !picks.some((p) => cellKey(p) === cellKey(c)));
    if (fresh.length) picks.push(pick(random, fresh));
  };
  take(sameSides);
  take(sameAngles);
  take(neither);
  while (picks.length < 3) take(others);
  return shuffle(random, [truth, ...picks]);
}

const classifyBoth: Geo4Family = {
  family: 'classifyBoth',
  skill: 'Classify a triangle by BOTH its sides and its angles',
  difficulties: ['intermediate'],
  response: 'choice',
  make: (ctx) => {
    const random = rng(ctx);
    const truth = randomCell(random);
    const s = single(random, truth);
    const options = comboOptions(random, truth);
    return choiceQuestion(ctx, 'classifyBoth', {
      promptKey: K('prompts.both'),
      noteKey: EXCLUSIVE_NOTE,
      scene: s.scene,
      options: options.map((c) => ({ id: cellKey(c), labelKey: K(`combo.${cellKey(c)}`) })),
      columns: 1,
      correct: cellKey(truth),
      message: () => K(`fb.both.${cellKey(truth)}`),
      marks: { ...sideMarks(s), ...angleMarksFor(s) },
      answerText: cellKey(truth),
    });
  },
};

const matchDescription: Geo4Family = {
  family: 'matchDescription',
  skill: 'Match a verbal description (sides AND angles) to one of four triangles',
  difficulties: ['intermediate'],
  response: 'select',
  make: (ctx) => {
    const random = rng(ctx);
    const target = pick(random, POSSIBLE_CELLS);
    const distractors = comboOptions(random, target).filter((c) => cellKey(c) !== cellKey(target));
    const order = shuffle(random, [target, ...distractors]);
    const boxes = cellBoxes({ cols: 2, rows: 2 });
    const triangles = order.map((cell, i) => makeTriangle(cell, random, { size: boxes[i].size, offset: boxes[i].offset, margin: 14 }));
    const correctIndex = order.findIndex((c) => cellKey(c) === cellKey(target));
    const correct = [`t${correctIndex + 1}`];
    return {
      id: ctx.id,
      family: 'matchDescription',
      difficulty: ctx.difficulty,
      promptKey: K(`prompts.match.${cellKey(target)}`),
      noteKey: EXCLUSIVE_NOTE,
      scene: triangleSet(triangles),
      response: { type: 'select', target: 'polygon', max: 1 },
      evaluate: (value) => {
        const chosen = decodeIds(value);
        if (sameIds(chosen, correct)) return { correct: true, messageKey: K('fb.match.ok'), marks: setMarks(chosen, correct) };
        if (chosen.length === 1 && /^t\d+$/.test(chosen[0])) {
          const idx = Number(chosen[0].slice(1)) - 1;
          if (triangles[idx]) return { correct: false, messageKey: K(`fb.match.is.${cellKey(cellOf(triangles[idx]))}`), marks: setMarks(chosen, correct) };
        }
        return { correct: false, messageKey: K('fb.match.wrong'), marks: setMarks(chosen, correct) };
      },
      solution: correct[0],
      answerText: correct[0],
    };
  },
};

// --------------------------------------------------------- the double matrix

const ROW_IDS: string[] = [...SIDE_KINDS];
const COL_IDS: string[] = [...ANGLE_KINDS];

function matrixQuestion(ctx: FamilyContext, family: string, count: number, promptKey: string, noteKey: string): Geo4Question {
  const random = rng(ctx);
  const chosen = shuffle(random, POSSIBLE_CELLS).slice(0, count);
  const items = chosen.map((cell, i) => {
    const pts = makeTriangle(cell, random, { margin: 22 });
    return { id: `t${i + 1}`, pts, cell: cellOf(pts) };
  });
  const truth = new Map(items.map((it) => [it.id, it.cell]));
  const solution = items.map((it) => `${it.id}:${it.cell.sides}/${it.cell.angles}`).sort().join(',');
  return {
    id: ctx.id,
    family,
    difficulty: ctx.difficulty,
    promptKey,
    noteKey,
    response: { type: 'matrix', items: items.map((it) => ({ id: it.id, scene: thumbScene(it.pts) })), rows: ROW_IDS, cols: COL_IDS },
    evaluate: (value) => {
      const placed = parseMatrix(value);
      const marks: Record<string, Mark> = {};
      let firstWrong: string | null = null;
      for (const it of items) {
        const got = placed.get(it.id);
        if (!got) continue;
        const ok = got.sides === it.cell.sides && got.angles === it.cell.angles;
        marks[it.id] = ok ? 'correct' : 'wrong';
        if (!ok && firstWrong === null) firstWrong = it.id;
      }
      if (placed.size < items.length) return { correct: false, messageKey: K('fb.matrix.incomplete'), marks };
      if (firstWrong === null) return { correct: true, messageKey: K('fb.matrix.ok'), marks };
      const cell = truth.get(firstWrong)!;
      return { correct: false, messageKey: K(`fb.matrix.item.${cellKey(cell)}`), messageParams: { n: Number(firstWrong.slice(1)) }, marks };
    },
    solution,
    answerText: solution,
  };
}

/** "item:side/angle,..." -> map. Unknown or malformed pieces are ignored. */
export function parseMatrix(value: string): Map<string, { sides: SideClass; angles: AngleClass }> {
  const out = new Map<string, { sides: SideClass; angles: AngleClass }>();
  for (const piece of value.split(',')) {
    const m = /^([\w-]+):(scalene|isosceles|equilateral)\/(acute|right|obtuse)$/.exec(piece);
    if (m) out.set(m[1], { sides: m[2] as SideClass, angles: m[3] as AngleClass });
  }
  return out;
}

const matrixPlace: Geo4Family = {
  family: 'matrixPlace',
  skill: 'Place triangles into the sides x angles table (tap a triangle, then a box)',
  difficulties: ['intermediate'],
  response: 'matrix',
  make: (ctx) => matrixQuestion(ctx, 'matrixPlace', 2, K('prompts.matrixPlace'), EXCLUSIVE_NOTE),
};

const matrixComplete: Geo4Family = {
  family: 'matrixComplete',
  skill: 'Complete the double classification table with five triangles',
  difficulties: ['advanced'],
  response: 'matrix',
  make: (ctx) => matrixQuestion(ctx, 'matrixComplete', 5, K('prompts.matrixComplete'), EXCLUSIVE_NOTE),
};

// -------------------------------------------------------- possible / impossible

const yesNo: ChoiceOption[] = [
  { id: 'yes', labelKey: K('opt.yes') },
  { id: 'no', labelKey: K('opt.no') },
];

const combinationPossible: Geo4Family = {
  family: 'combinationPossible',
  skill: 'Decide whether a triangle with a given side kind and angle kind can exist',
  difficulties: ['advanced'],
  response: 'choice',
  make: (ctx) => {
    const random = rng(ctx);
    // Impossible cells are only ever shown when the question asks "can it exist?".
    const cell = random() < 0.4 ? pick(random, ALL_CELLS.filter((c) => !POSSIBLE_CELLS.includes(c))) : pick(random, POSSIBLE_CELLS);
    const possible = POSSIBLE_CELLS.some((c) => cellKey(c) === cellKey(cell));
    return choiceQuestion(ctx, 'combinationPossible', {
      promptKey: K(`prompts.canExist.${cellKey(cell)}`),
      options: yesNo,
      columns: 2,
      correct: possible ? 'yes' : 'no',
      message: () => K(`fb.combo.${cellKey(cell)}`),
      answerText: possible ? 'yes' : 'no',
    });
  },
};

const whichImpossible: Geo4Family = {
  family: 'whichImpossible',
  skill: 'Find the one combination of side kind and angle kind that no triangle can have',
  difficulties: ['advanced'],
  response: 'choice',
  make: (ctx) => {
    const random = rng(ctx);
    const impossible = pick(random, ALL_CELLS.filter((c) => !POSSIBLE_CELLS.includes(c)));
    const possible = shuffle(random, POSSIBLE_CELLS.filter((c) => c.sides !== 'equilateral' || random() < 0.3)).slice(0, 3);
    const options = shuffle(random, [impossible, ...possible]);
    return choiceQuestion(ctx, 'whichImpossible', {
      promptKey: K('prompts.whichImpossible'),
      options: options.map((c) => ({ id: cellKey(c), labelKey: K(`combo.${cellKey(c)}`) })),
      columns: 1,
      correct: cellKey(impossible),
      message: (value) => K(`fb.combo.${ALL_CELLS.some((c) => cellKey(c) === value) ? value : cellKey(impossible)}`),
      answerText: cellKey(impossible),
    });
  },
};

const COUNT_KINDS: { kind: string; answer: number }[] = [
  { kind: 'all', answer: POSSIBLE_CELLS.length },
  { kind: 'equilateral', answer: POSSIBLE_CELLS.filter((c) => c.sides === 'equilateral').length },
  { kind: 'right', answer: POSSIBLE_CELLS.filter((c) => c.angles === 'right').length },
  { kind: 'obtuse', answer: POSSIBLE_CELLS.filter((c) => c.angles === 'obtuse').length },
  { kind: 'acute', answer: POSSIBLE_CELLS.filter((c) => c.angles === 'acute').length },
];

const countPossible: Geo4Family = {
  family: 'countPossible',
  skill: 'Investigate the table: how many boxes can hold a real triangle?',
  difficulties: ['advanced'],
  response: 'count',
  make: (ctx) => {
    const { kind, answer } = pick(rng(ctx), COUNT_KINDS);
    return {
      id: ctx.id,
      family: 'countPossible',
      difficulty: ctx.difficulty,
      promptKey: K(`prompts.countPossible.${kind}`),
      noteKey: EXCLUSIVE_NOTE,
      response: { type: 'count', max: 9 },
      evaluate: (value) => ({ correct: value.trim() === String(answer), messageKey: K(`fb.countPossible.${kind}`) }),
      solution: String(answer),
      answerText: String(answer),
    };
  },
};

// ----------------------------------------------------------- construction on a grid

export const GRID_N = 6;
const GRID = { cols: GRID_N, rows: GRID_N, spacing: 44, originX: 28, originY: 28 };
let triples: { pts: Pt[]; info: TriangleInfo }[] | null = null;
function allGridTriangles(): { pts: Pt[]; info: TriangleInfo }[] {
  if (triples) return triples;
  const points: Pt[] = [];
  for (let x = 0; x <= GRID_N; x += 1) for (let y = 0; y <= GRID_N; y += 1) points.push({ x, y });
  const out: { pts: Pt[]; info: TriangleInfo }[] = [];
  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) {
      for (let k = j + 1; k < points.length; k += 1) {
        const info = classifyTriangle(points[i], points[j], points[k]);
        if (info.valid) out.push({ pts: [points[i], points[j], points[k]], info });
      }
    }
  }
  triples = out;
  return out;
}

type GridTarget = { sides?: 'isosceles' | 'scalene'; angles?: AngleClass };
const gridFits = (info: TriangleInfo, t: GridTarget): boolean => info.valid && (!t.sides || (t.sides === 'isosceles' ? info.atLeastTwoEqual : info.sides === 'scalene')) && (!t.angles || info.angles === t.angles);

/** Exposed for tests: every grid triangle that satisfies a target. */
export const gridSolutionsFor = (t: GridTarget): Pt[][] => allGridTriangles().filter((x) => gridFits(x.info, t)).map((x) => x.pts);

export function evaluateGridTriangle(value: string, target: GridTarget): Evaluation {
  const pts = decodeGridPoints(value);
  const valid = pts.length === 3 && pts.every((p) => Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= 0 && p.y >= 0 && p.x <= GRID_N && p.y <= GRID_N);
  if (!valid || new Set(pts.map((p) => `${p.x},${p.y}`)).size !== 3) return { correct: false, messageKey: K('fb.construct.incomplete') };
  const info = classifyTriangle(pts[0], pts[1], pts[2]);
  if (!info.valid) return { correct: false, messageKey: K('fb.construct.degenerate') };
  if (gridFits(info, target)) return { correct: true, messageKey: K('fb.construct.ok') };
  const s = info.atLeastTwoEqual ? 'isosceles' : 'scalene';
  return { correct: false, messageKey: K(`fb.construct.your.${s}.${info.angles}`) };
}

function constructQuestion(ctx: FamilyContext, family: string, target: GridTarget, promptKey: string): Geo4Question {
  const pool = gridSolutionsFor(target);
  const example = pick(rng(ctx), pool);
  const solution = encodeGridPoints(example);
  const scene: GeoScene = { points: [], grid: GRID };
  return {
    id: ctx.id,
    family,
    difficulty: ctx.difficulty,
    promptKey,
    noteKey: K('notes.construct'),
    scene,
    response: { type: 'grid', cols: GRID_N, rows: GRID_N, minPoints: 3, maxPoints: 3, closed: true },
    evaluate: (value) => evaluateGridTriangle(value, target),
    solution,
    answerText: example.map((p) => `(${p.x},${p.y})`).join(' '),
  };
}

const constructBySides: Geo4Family = {
  family: 'constructBySides',
  skill: 'Construct on a grid a triangle with a given side classification (any valid example)',
  difficulties: ['advanced'],
  response: 'grid',
  make: (ctx) => {
    const sides = rng(ctx)() < 0.5 ? 'isosceles' : 'scalene';
    return constructQuestion(ctx, 'constructBySides', { sides }, K(`prompts.construct.sides.${sides}`));
  },
};

const constructByAngles: Geo4Family = {
  family: 'constructByAngles',
  skill: 'Construct on a grid a triangle with a given angle classification (any valid example)',
  difficulties: ['advanced'],
  response: 'grid',
  make: (ctx) => {
    const angles = pick(rng(ctx), ANGLE_KINDS);
    return constructQuestion(ctx, 'constructByAngles', { angles }, K(`prompts.construct.angles.${angles}`));
  },
};

const constructBoth: Geo4Family = {
  family: 'constructBoth',
  skill: 'Construct on a grid a triangle that has a given side kind AND a given angle kind (any valid example)',
  difficulties: ['advanced'],
  response: 'grid',
  make: (ctx) => {
    const random = rng(ctx);
    const sides = pick(random, ['isosceles', 'scalene'] as const);
    const angles = pick(random, ANGLE_KINDS);
    return constructQuestion(ctx, 'constructBoth', { sides, angles }, K(`prompts.construct.both.${sides}.${angles}`));
  },
};

// ------------------------------------------------------- statements, counterexamples

const trueFalse: ChoiceOption[] = [
  { id: 'true', labelKey: K('opt.true') },
  { id: 'false', labelKey: K('opt.false') },
];

const statementFamily: Geo4Family = {
  family: 'statement',
  skill: 'Decide whether a statement about triangle kinds is true or false',
  difficulties: ['advanced'],
  response: 'choice',
  make: (ctx) => {
    const st = pick(rng(ctx), STATEMENTS);
    const truth = statementTruth(st);
    return choiceQuestion(ctx, 'statement', {
      promptKey: K(`statements.${st.id}.text`),
      noteKey: st.usesIsosceles ? ISOSCELES_NOTE : K('notes.trueFalse'),
      options: trueFalse,
      columns: 2,
      correct: truth ? 'true' : 'false',
      message: () => K(`statements.${st.id}.why`),
      answerText: truth ? 'true' : 'false',
    });
  },
};

const counterexample: Geo4Family = {
  family: 'counterexample',
  skill: 'Select the triangle(s) that prove a false statement wrong (counterexamples)',
  difficulties: ['advanced'],
  response: 'select',
  make: (ctx) => {
    const random = rng(ctx);
    const st = pick(random, COUNTER_STATEMENTS);
    const isCounter = (c: Cell) => holds(c, st.x) && !holds(c, st.y);
    const counters = POSSIBLE_CELLS.filter(isCounter);
    const nCounter = random() < 0.6 ? 1 : 2;
    const fine = POSSIBLE_CELLS.filter((c) => !isCounter(c));
    const picked: Cell[] = [];
    const poolC = shuffle(random, counters);
    for (let i = 0; i < nCounter; i += 1) picked.push(poolC[i % poolC.length]);
    // at least one triangle that obeys the statement because it fits the first half and the second (a genuine example)
    const agree = fine.filter((c) => holds(c, st.x) && holds(c, st.y));
    if (agree.length) picked.push(pick(random, agree));
    const rest = shuffle(random, fine);
    for (const c of rest) {
      if (picked.length >= 4) break;
      if (picked.length === nCounter + (agree.length ? 1 : 0) || !picked.some((p) => cellKey(p) === cellKey(c))) picked.push(c);
    }
    while (picked.length < 4) picked.push(pick(random, fine));
    const order = shuffle(random, picked.slice(0, 4));
    const boxes = cellBoxes({ cols: 2, rows: 2 });
    const triangles = order.map((cell, i) => makeTriangle(cell, random, { size: boxes[i].size, offset: boxes[i].offset, margin: 14 }));
    const correct = triangles.map((pts, i) => ({ id: `t${i + 1}`, cell: cellOf(pts) })).filter((x) => isCounter(x.cell)).map((x) => x.id);
    return {
      id: ctx.id,
      family: 'counterexample',
      difficulty: ctx.difficulty,
      promptKey: K(`counter.${st.id}`),
      promptParams: { name: pickName(random) },
      noteKey: st.usesIsosceles ? K('notes.counterIsosceles') : K('notes.counter'),
      scene: triangleSet(triangles),
      response: { type: 'select', target: 'polygon' },
      evaluate: (value) => {
        const chosen = decodeIds(value);
        const ok = sameIds(chosen, correct);
        return { correct: ok, messageKey: K(`fb.counter.${st.id}`), marks: setMarks(chosen, correct) };
      },
      solution: encodeIds(correct),
      answerText: correct.join(', '),
    };
  },
};

const correctClassification: Geo4Family = {
  family: 'correctClassification',
  skill: 'Check a classmate\'s classification and correct it when it is wrong',
  difficulties: ['advanced'],
  response: 'choice',
  make: (ctx) => {
    const random = rng(ctx);
    const bySides = random() < 0.5;
    const s = single(random, randomCell(random), { avoidAxes: random() < 0.5 });
    const kinds: string[] = bySides ? [...SIDE_KINDS] : [...ANGLE_KINDS];
    const truth: string = bySides ? s.info.sides : s.info.angles;
    const claim = random() < 0.5 ? truth : pick(random, kinds.filter((k) => k !== truth));
    const others = kinds.filter((k) => k !== claim);
    const options: ChoiceOption[] = [
      { id: 'yes', labelKey: K('opt.claimRight') },
      ...others.map((k) => ({ id: `no-${k}`, labelKey: K(`fix.${k}`) })),
    ];
    const correct = claim === truth ? 'yes' : `no-${truth}`;
    return choiceQuestion(ctx, 'correctClassification', {
      promptKey: K(`prompts.claim.${claim}`),
      promptParams: { name: pickName(random) },
      noteKey: bySides ? EXCLUSIVE_NOTE : undefined,
      scene: s.scene,
      options: shuffle(random, options),
      columns: 1,
      correct,
      message: () => K(`fb.${bySides ? 'sides' : 'angles'}.${truth}`),
      marks: bySides ? sideMarks(s) : angleMarksFor(s),
      answerText: correct,
    });
  },
};

// -------------------------------------------------------------------- export

export const FAMILIES: Geo4Family[] = [
  pickBySides,
  pickByAngles,
  nameSides,
  nameAngles,
  findEqualSides,
  findSpecialAngle,
  selectAll,
  classifyRotated,
  rotatedReference,
  classifyWithTicks,
  classifyWithLengths,
  classifyWithAngleMarks,
  baseAndLegs,
  classifyBoth,
  matchDescription,
  matrixPlace,
  matrixComplete,
  combinationPossible,
  whichImpossible,
  countPossible,
  constructBySides,
  constructByAngles,
  constructBoth,
  statementFamily,
  counterexample,
  correctClassification,
];

export const geo4TrianglesActivity = defineGeo4Activity({ id: 'geo4Triangles', i18nPrefix: 'geometry4.triangles', rulesVersion: 1, families: FAMILIES });

export const generateTrianglesQuestions = (args: { difficulty: Geo4Difficulty; count: number; seed?: number }) => buildGeo4Session(FAMILIES, args);
