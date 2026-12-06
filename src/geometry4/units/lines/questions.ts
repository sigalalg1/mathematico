import {
  buildGeo4Session,
  decodeIds,
  defineGeo4Activity,
  encodeIds,
  setMarks,
  type ChoiceOption,
  type Evaluation,
  type Geo4Difficulty,
  type Geo4Family,
  type Geo4Question,
} from '../../question';
import { BUILD_FAMILY, COMPLETE_FAMILY, DRAW_FAMILIES } from './construct';
import { COUNTEREXAMPLE_FAMILY, TRUE_FALSE_FAMILY } from './statements';
import { groupFigure, pairScene, relationBetween } from './figures';
import { chance, dirOf, int, lineAngle, pick, projectionOverlap, segLength, shuffled, type PairMode, type R, type Relation } from './geometry';
import { randomPolygon, sideRelations } from './polygons';

const k = (s: string) => `geometry4.lines.${s}`;

const REL_SYMBOL: Record<Relation, string> = { parallel: '∥', perpendicular: '⟂', oblique: '×' };
const RELATIONS: Relation[] = ['parallel', 'perpendicular', 'oblique'];
const relationOptions = (r: R): ChoiceOption[] => shuffled(r, RELATIONS).map((rel) => ({ id: rel, labelKey: k(`opt.${rel}`) }));
const YES_NO: ChoiceOption[] = [
  { id: 'yes', labelKey: k('opt.yes') },
  { id: 'no', labelKey: k('opt.no') },
];

/** A choice whose single right answer is `truth`; the explanation comes from the truth, not from the pick. */
function choiceEvaluate(truth: string, messageFor: (correct: boolean) => string) {
  return (value: string): Evaluation => ({ correct: value === truth, messageKey: messageFor(value === truth) });
}

// ------------------------------------------------------------------ Basic

function selectPairFamily(kind: 'parallel' | 'perpendicular'): Geo4Family {
  const family = `select-${kind}-pair`;
  return {
    family,
    skill: `Select the two segments that are ${kind} in a figure of four segments (horizontal, vertical and rotated figures).`,
    difficulties: ['basic'],
    response: 'select',
    make: ({ random: r, difficulty, id }): Geo4Question => {
      const fig =
        kind === 'parallel'
          ? groupFigure(r, [2, 1, 1], [undefined, chance(r, 0.5) ? 0 : undefined, undefined])
          : chance(r, 0.45)
            ? groupFigure(r, [1, 1, 2], [undefined, 0, undefined])
            : groupFigure(r, [1, 1, 1, 1], [undefined, 0, undefined, undefined]);
      // The parallel pair is group 0; the perpendicular pair is groups 0 and 1.
      const wanted = kind === 'parallel' ? [0] : [0, 1];
      const correct = fig.ids.filter((_, i) => wanted.includes(fig.group[i]));
      return {
        id,
        family,
        difficulty,
        promptKey: k(`q.select.${kind}`),
        noteKey: k('note.selectTwo'),
        scene: fig.scene,
        response: { type: 'select', target: 'segment', max: 2 },
        evaluate: (value) => {
          const chosen = decodeIds(value);
          const index = chosen.map((c) => fig.ids.indexOf(c));
          if (chosen.length !== 2 || index.some((i) => i < 0)) return { correct: false, messageKey: k('fb.needTwo') };
          const rel = relationBetween(fig, index[0], index[1]);
          if (rel === kind) return { correct: true, messageKey: k(`fb.pair.${kind}.ok`), marks: setMarks(chosen, chosen) };
          return { correct: false, messageKey: k(`fb.pair.${kind}.${rel}`), marks: setMarks(chosen, correct) };
        },
        solution: encodeIds(correct),
        answerText: correct.join(', '),
      };
    },
  };
}

/** A rotation-rich pair figure with three-way classification. */
function classifyFamily(name: string, level: 'basic' | 'intermediate'): Geo4Family {
  return {
    family: name,
    skill:
      level === 'basic'
        ? 'Classify two lines as parallel, perpendicular, or crossing without a right angle (any orientation).'
        : 'Classify two segments that touch at an end (L, T and V shapes) as parallel, perpendicular or neither.',
    difficulties: [level],
    response: 'choice',
    make: ({ random: r, difficulty, id }): Geo4Question => {
      const rel: Relation = level === 'basic' ? pick(r, RELATIONS) : pick(r, ['perpendicular', 'perpendicular', 'oblique', 'oblique', 'parallel'] as const);
      const mode: PairMode = rel === 'parallel' ? 'apart' : level === 'basic' ? pick(r, ['cross', 'cross', 'tee', 'touch'] as const) : pick(r, ['tee', 'touch'] as const);
      const { scene } = pairScene(r, rel, mode, level === 'basic' && rel !== 'parallel' && chance(r, 0.3));
      return {
        id,
        family: name,
        difficulty,
        promptKey: k(level === 'basic' ? 'q.classify' : 'q.classifyTouching'),
        scene,
        response: { type: 'choice', options: relationOptions(r), columns: 1 },
        evaluate: choiceEvaluate(rel, () => k(`fb.is.${rel}`)),
        solution: rel,
        answerText: REL_SYMBOL[rel],
      };
    },
  };
}

const RIGHT_ANGLE_FAMILY: Geo4Family = {
  family: 'right-angle',
  skill: 'Decide whether two lines meet at a right angle (perpendicular) or cross at another angle.',
  difficulties: ['basic'],
  response: 'choice',
  make: ({ random: r, difficulty, id }): Geo4Question => {
    const perpendicular = chance(r, 0.5);
    const rel: Relation = perpendicular ? 'perpendicular' : 'oblique';
    const { scene } = pairScene(r, rel, pick(r, ['cross', 'tee', 'touch'] as const));
    const answer = perpendicular ? 'yes' : 'no';
    return {
      id,
      family: 'right-angle',
      difficulty,
      promptKey: k('q.rightAngle'),
      scene,
      response: { type: 'choice', options: YES_NO, columns: 2 },
      evaluate: choiceEvaluate(answer, () => k(`fb.right.${answer}`)),
      solution: answer,
      answerText: perpendicular ? '✓' : '✕',
    };
  },
};

// ------------------------------------------------------------------ Intermediate

/** "Select ALL" with a verdict: ok / extra pick / missing pick / picked the given segment itself. */
function setEvaluate(prefix: string, correct: readonly string[], base: string) {
  return (value: string): Evaluation => {
    const chosen = decodeIds(value);
    const marks = setMarks(chosen, correct);
    if (chosen.includes(base)) return { correct: false, messageKey: k(`${prefix}.self`), marks: { ...marks, [base]: 'wrong' } };
    const extra = chosen.some((id) => !correct.includes(id));
    if (!extra && correct.every((id) => chosen.includes(id))) return { correct: true, messageKey: k(`${prefix}.ok`), marks };
    return { correct: false, messageKey: k(`${prefix}.${extra ? 'extra' : 'missing'}`), marks };
  };
}

function selectAllFamily(kind: 'parallel' | 'perpendicular'): Geo4Family {
  const family = `select-all-${kind}-to-given`;
  return {
    family,
    skill: `Select ALL segments that are ${kind} to a named segment in a diagram of several segments that need not touch.`,
    difficulties: ['intermediate'],
    response: 'select',
    make: ({ random: r, difficulty, id }): Geo4Question => {
      let sizes: number[];
      let perpOf: (number | undefined)[];
      if (kind === 'parallel') {
        const m0 = chance(r, 0.5) ? 2 : 3;
        const g1 = int(r, 1, 2);
        const g2 = Math.min(int(r, 1, 2), 6 - m0 - g1);
        sizes = g2 > 0 ? [m0, g1, g2] : [m0, g1];
        perpOf = [undefined, chance(r, 0.6) ? 0 : undefined, undefined];
      } else {
        const g0 = int(r, 1, 2);
        const g1 = int(r, 1, 3);
        const g2 = chance(r, 0.6) ? Math.min(int(r, 1, 2), 6 - g0 - g1) : 0;
        sizes = g2 > 0 ? [g0, g1, g2] : [g0, g1];
        perpOf = [undefined, 0, undefined];
      }
      const fig = groupFigure(r, sizes, perpOf);
      const baseIndex = pick(
        r,
        fig.group.map((g, i) => ({ g, i })).filter(({ g }) => g === 0),
      ).i;
      const correct = fig.ids.filter((_, i) => i !== baseIndex && relationBetween(fig, baseIndex, i) === kind);
      const base = fig.ids[baseIndex];
      return {
        id,
        family,
        difficulty,
        promptKey: k(`q.selectAll.${kind}`),
        promptParams: { seg: base },
        noteKey: k('note.selectAllSegments'),
        scene: fig.scene,
        response: { type: 'select', target: 'segment' },
        evaluate: setEvaluate(`fb.all.${kind}`, correct, base),
        solution: encodeIds(correct),
        answerText: correct.join(', '),
      };
    },
  };
}

const PARALLEL_COUNT_SHAPES: number[][] = [[2, 2, 1], [3, 2], [2, 1, 1], [3, 1, 1], [2, 2, 2], [3, 3], [2, 2]];

function countFamily(kind: 'parallel' | 'perpendicular'): Geo4Family {
  const family = `count-${kind}-pairs`;
  return {
    family,
    skill: `Count every pair of ${kind} segments in a diagram of several segments (segments need not touch).`,
    difficulties: ['intermediate'],
    response: 'count',
    make: ({ random: r, difficulty, id }): Geo4Question => {
      let sizes: number[];
      let perpOf: (number | undefined)[] = [];
      if (kind === 'parallel') {
        sizes = shuffled(r, pick(r, PARALLEL_COUNT_SHAPES));
        if (sizes.length > 1 && chance(r, 0.4)) perpOf = [undefined, 0];
      } else {
        const g0 = int(r, 1, 2);
        const g1 = int(r, 1, 3);
        const g2 = chance(r, 0.5) ? Math.min(int(r, 1, 2), 6 - g0 - g1) : 0;
        sizes = g2 > 0 ? [g0, g1, g2] : [g0, g1];
        perpOf = [undefined, 0];
      }
      const fig = groupFigure(r, sizes, perpOf);
      let answer = 0;
      for (let i = 0; i < fig.segs.length; i += 1) for (let j = i + 1; j < fig.segs.length; j += 1) if (relationBetween(fig, i, j) === kind) answer += 1;
      return {
        id,
        family,
        difficulty,
        promptKey: k(`q.count.${kind}`),
        noteKey: k('note.countPairs'),
        scene: fig.scene,
        response: { type: 'count', max: 20 },
        evaluate: (value) => {
          const n = /^\d+$/.test(value) ? Number(value) : Number.NaN;
          return { correct: n === answer, messageKey: k(`fb.count.${kind}.${n === answer ? 'ok' : 'wrong'}`) };
        },
        solution: String(answer),
        answerText: String(answer),
      };
    },
  };
}

function polygonFamily(kind: 'parallel' | 'perpendicular'): Geo4Family {
  const family = `polygon-${kind}-sides`;
  return {
    family,
    skill: `Select ALL sides of a polygon (rectangle, parallelogram, trapezoid, L-shape, pentagon...) that are ${kind} to a named side.`,
    difficulties: ['intermediate'],
    response: 'select',
    make: ({ random: r, difficulty, id }): Geo4Question => {
      for (let attempt = 0; attempt < 200; attempt += 1) {
        const fig = randomPolygon(r);
        const n = fig.pts.length;
        const options = fig.pts.map((_, i) => i).filter((i) => sideRelations(fig.pts, i)[kind].length >= 1);
        if (options.length === 0) continue;
        const i = pick(r, options);
        const correct = sideRelations(fig.pts, i)[kind].map((j) => fig.sideIds[j]);
        return {
          id,
          family,
          difficulty,
          promptKey: k(`q.poly.${kind}`),
          promptParams: { side: `${fig.letters[i]}${fig.letters[(i + 1) % n]}` },
          noteKey: k('note.selectAll'),
          scene: fig.scene,
          response: { type: 'select', target: 'segment' },
          evaluate: setEvaluate(`fb.poly.${kind}`, correct, fig.sideIds[i]),
          solution: encodeIds(correct),
          answerText: correct.map((c) => c.replace('-', '')).join(', '),
        };
      }
      throw new Error('polygonFamily: failed');
    },
  };
}

const DIFFERENT_LENGTHS_FAMILY: Geo4Family = {
  family: 'parallel-different-lengths',
  skill: 'Find the parallel pair when the parallel segments have clearly different lengths.',
  difficulties: ['intermediate'],
  response: 'choice',
  make: ({ random: r, difficulty, id }): Geo4Question => {
    const fig = groupFigure(r, [2, 1], [undefined, chance(r, 0.5) ? 0 : undefined], {
      accept: (segs) => Math.max(segLength(segs[0]), segLength(segs[1])) / Math.min(segLength(segs[0]), segLength(segs[1])) >= 1.6,
    });
    const letters = fig.ids.slice(0, 3);
    const pairs = [
      [0, 1],
      [0, 2],
      [1, 2],
    ].map(([i, j]) => ({ id: `${letters[i]}${letters[j]}`, label: `${letters[i]}, ${letters[j]}`, rel: relationBetween(fig, i, j) }));
    const answer = pairs.filter((p) => p.rel === 'parallel');
    if (answer.length !== 1) throw new Error('parallel-different-lengths: expected exactly one parallel pair');
    return {
      id,
      family: 'parallel-different-lengths',
      difficulty,
      promptKey: k('q.diffLengths'),
      scene: fig.scene,
      response: { type: 'choice', options: shuffled(r, pairs).map(({ id: oid, label }) => ({ id: oid, label })), columns: 3 },
      evaluate: choiceEvaluate(answer[0].id, (ok) => k(`fb.diffLengths.${ok ? 'ok' : 'wrong'}`)),
      solution: answer[0].id,
      answerText: answer[0].label,
    };
  },
};

const OFFSET_FAMILY: Geo4Family = {
  family: 'offset-parallel',
  skill: 'Decide whether two staggered (offset) segments are parallel; parallel segments need not sit opposite each other.',
  difficulties: ['intermediate'],
  response: 'choice',
  make: ({ random: r, difficulty, id }): Geo4Question => {
    const parallel = chance(r, 0.55);
    const { scene } = parallel
      ? pairScene(r, 'parallel', 'apart', false, (s, t) => projectionOverlap(s, t) < 0.05)
      : pairScene(r, 'oblique', 'apart', false, (s, t) => lineAngle(dirOf(s), dirOf(t)) >= 30);
    const answer = parallel ? 'yes' : 'no';
    return {
      id,
      family: 'offset-parallel',
      difficulty,
      promptKey: k('q.offset'),
      scene,
      response: { type: 'choice', options: YES_NO, columns: 2 },
      evaluate: choiceEvaluate(answer, () => k(`fb.offset.${answer}`)),
      solution: answer,
      answerText: parallel ? '✓' : '✕',
    };
  },
};

const SUPPORTING_FAMILY: Geo4Family = {
  family: 'supporting-lines',
  skill: 'Classify the lines that contain two separate segments, even when those lines meet outside the visible segments.',
  difficulties: ['intermediate'],
  response: 'choice',
  make: ({ random: r, difficulty, id }): Geo4Question => {
    const rel: Relation = pick(r, ['perpendicular', 'perpendicular', 'oblique', 'parallel'] as const);
    const { scene } = pairScene(r, rel, 'apart');
    return {
      id,
      family: 'supporting-lines',
      difficulty,
      promptKey: k('q.supporting'),
      scene,
      response: { type: 'choice', options: relationOptions(r), columns: 1 },
      evaluate: choiceEvaluate(rel, () => k(`fb.ext.${rel}`)),
      solution: rel,
      answerText: REL_SYMBOL[rel],
    };
  },
};

// ------------------------------------------------------------------ assembly

export const FAMILIES: Geo4Family[] = [
  // Basic
  selectPairFamily('parallel'),
  selectPairFamily('perpendicular'),
  classifyFamily('classify-pair', 'basic'),
  RIGHT_ANGLE_FAMILY,
  // Intermediate
  selectAllFamily('parallel'),
  selectAllFamily('perpendicular'),
  countFamily('parallel'),
  countFamily('perpendicular'),
  polygonFamily('parallel'),
  polygonFamily('perpendicular'),
  DIFFERENT_LENGTHS_FAMILY,
  OFFSET_FAMILY,
  SUPPORTING_FAMILY,
  classifyFamily('classify-touching', 'intermediate'),
  // Advanced
  ...DRAW_FAMILIES,
  COMPLETE_FAMILY,
  BUILD_FAMILY,
  TRUE_FALSE_FAMILY,
  COUNTEREXAMPLE_FAMILY,
];

export const geo4LinesActivity = defineGeo4Activity({ id: 'geo4Lines', i18nPrefix: 'geometry4.lines', rulesVersion: 1, families: FAMILIES });

export function generateLinesQuestions({ difficulty, count, seed }: { difficulty: Geo4Difficulty; count: number; seed?: number }) {
  return buildGeo4Session(FAMILIES, { difficulty, count, seed });
}
