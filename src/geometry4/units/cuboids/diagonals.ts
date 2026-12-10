/**
 * Diagonals of a cuboid (G4G-06, B21-B27): a mixed practice integrated into the cuboid topic. A pair of vertices is an
 * edge, a face diagonal or a body diagonal, decided by the faces the two vertices share (2, 1 or 0), which is the number
 * of differing binary coordinates 1, 2 or 3. Nothing here measures or calculates a diagonal length.
 */
import type { ChoiceOption, Geo4Family } from '../../question';
import { sameIds, setMarks, type Evaluation } from '../../question';
import { choiceQuestion } from '../polygons/common';
import { countQuestion } from '../area/common';
import {
  ALL_PAIRS,
  CUBOID_FACES,
  VERTEX_IDS,
  bodyDiagonals,
  classifyPair,
  faceDiagonals,
  faceDiagonalsOf,
  faceById,
  incidentFaces,
  pairsFrom,
  pairsOfKind,
  segmentName,
  splitSegment,
  vertexLetter,
  type PairKind,
} from '../../../geometry/solids';
import { kd, pick, randomDims, randomView, shuffled, solidOf, solidPickQuestion } from './common';

const KINDS: PairKind[] = ['edge', 'face', 'body'];
const kindOf = (segment: string): PairKind => classifyPair(...splitSegment(segment))!;
/** How many faces the two vertices share: 2 for an edge, 1 for a face diagonal, 0 for a body diagonal. */
const sharedFaces = (segment: string): number => {
  const [a, b] = splitSegment(segment);
  const fa = incidentFaces(a);
  return incidentFaces(b).filter((f) => fa.includes(f)).length;
};
const kindOptions = (): ChoiceOption[] => KINDS.map((kind) => ({ id: kind, labelKey: kd(`opt.${kind}`) }));

const classifyPairFamily: Geo4Family = {
  family: 'classifyPair',
  skill: 'B21-B24: two vertices are joined by an edge, a face diagonal or a body diagonal (hidden vertices included)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const segment = pick(r, ALL_PAIRS);
    const kind = kindOf(segment);
    const dims = randomDims(r, pick(r, ['distinct', 'two', 'cube'] as const), 1, 7);
    const [a, b] = splitSegment(segment);
    const params = { a: vertexLetter(a), b: vertexLetter(b), n: sharedFaces(segment) };
    return {
      ...choiceQuestion({
        id,
        family: 'classifyPair',
        difficulty,
        promptKey: kd('prompt.classify'),
        promptParams: params,
        options: kindOptions(),
        correctId: kind,
        columns: 1,
        explain: () => ({ messageKey: kd(`fb.classify.${kind}`), messageParams: params }),
        answerText: kind,
      }),
      solid: solidOf(dims, r, { mode: difficulty === 'basic' ? 'transparent' : 'wireframe', segments: [{ id: segment, tone: 'accent' }] }),
    };
  },
};

type Want = { kind: PairKind; face?: string };

const WANTS: Want[] = [{ kind: 'body' }, { kind: 'face' }, { kind: 'edge' }, ...CUBOID_FACES.map((f) => ({ kind: 'face' as const, face: f.id }))];

const pickSegment: Geo4Family = {
  family: 'pickSegment',
  skill: 'B21-B25: choose two different vertices that make a body diagonal, a face diagonal (of a given face) or an edge',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'solid',
  make: ({ random: r, difficulty, id }) => {
    const want = pick(r, difficulty === 'basic' ? WANTS.slice(0, 3) : WANTS);
    const dims = randomDims(r, pick(r, ['distinct', 'two', 'cube'] as const), 1, 7);
    const valid = (segment: string): boolean => kindOf(segment) === want.kind && (!want.face || splitSegment(segment).every((v) => faceById(want.face!).vertices.includes(v)));
    const pool = ALL_PAIRS.filter(valid);
    const params: Record<string, string | number> = want.face ? { f: faceById(want.face).name } : {};
    const key = want.face ? 'faceOf' : want.kind;
    const example = pool[Math.floor(r() * pool.length) % pool.length];
    return solidPickQuestion({
      id,
      family: 'pickSegment',
      difficulty,
      promptKey: kd(`prompt.pick.${key}`),
      promptParams: params,
      noteKey: kd('note.pickTwo'),
      solid: { dims, view: randomView(r), mode: difficulty === 'advanced' ? 'wireframe' : 'transparent' },
      kind: 'segment',
      max: 1,
      solution: [example],
      answerText: segmentName(example),
      judge: (chosen): Evaluation => {
        if (chosen.length !== 1) return { correct: false, messageKey: kd('fb.pick.count'), messageParams: params };
        const segment = chosen[0];
        const [a, b] = splitSegment(segment);
        // a vertex joined to itself is not a segment
        if (a === b) return { correct: false, messageKey: kd('fb.pick.same'), messageParams: params };
        const ok = valid(segment);
        return {
          correct: ok,
          messageKey: kd(ok ? `fb.pick.ok.${key}` : `fb.pick.no.${key}`),
          messageParams: { ...params, a: vertexLetter(a), b: vertexLetter(b), kind: `i18n:${kd(`name.${kindOf(segment)}`)}` },
          marks: { [segment]: ok ? 'correct' : 'wrong' },
        };
      },
    });
  },
};

const allDiagonals: Geo4Family = {
  family: 'allDiagonals',
  skill: 'B22-B23: draw all four body diagonals, or both diagonals of a face',
  difficulties: ['intermediate', 'advanced'],
  response: 'solid',
  make: ({ random: r, difficulty, id }) => {
    const ofFace = r() < 0.5;
    const face = pick(r, CUBOID_FACES);
    const correct = ofFace ? faceDiagonalsOf(face.id) : bodyDiagonals();
    const dims = randomDims(r, pick(r, ['distinct', 'two', 'cube'] as const), 1, 7);
    const params: Record<string, string | number> = ofFace ? { f: face.name, n: correct.length } : { n: correct.length };
    const key = ofFace ? 'faceOf' : 'body';
    return solidPickQuestion({
      id,
      family: 'allDiagonals',
      difficulty,
      promptKey: kd(`prompt.all.${key}`),
      promptParams: params,
      noteKey: kd('note.pickTwo'),
      solid: { dims, view: randomView(r), mode: 'wireframe' },
      kind: 'segment',
      max: correct.length,
      solution: correct,
      answerText: String(correct.length),
      judge: (chosen): Evaluation => {
        const marks = setMarks(chosen, correct);
        if (sameIds(chosen, correct)) return { correct: true, messageKey: kd(`fb.all.ok.${key}`), messageParams: params, marks };
        const right = chosen.filter((c) => correct.includes(c)).length;
        return { correct: false, messageKey: kd(`fb.all.no.${key}`), messageParams: { ...params, right }, marks };
      },
    });
  },
};

interface CountDef {
  key: string;
  levels: ('basic' | 'intermediate' | 'advanced')[];
  answer: (vertex: string, faceId: string) => number;
}
const COUNTS: CountDef[] = [
  { key: 'bodyTotal', levels: ['basic', 'intermediate'], answer: () => bodyDiagonals().length },
  { key: 'faceDiagsOfFace', levels: ['basic', 'intermediate'], answer: (_v, f) => faceDiagonalsOf(f).length },
  { key: 'bodyFromVertex', levels: ['basic', 'intermediate'], answer: (v) => pairsFrom(v, 'body').length },
  { key: 'faceDiagsFromVertex', levels: ['intermediate', 'advanced'], answer: (v) => pairsFrom(v, 'face').length },
  { key: 'edgesFromVertex', levels: ['intermediate', 'advanced'], answer: (v) => pairsFrom(v, 'edge').length },
  { key: 'faceDiagsTotal', levels: ['advanced'], answer: () => faceDiagonals().length },
  { key: 'segmentsTotal', levels: ['advanced'], answer: () => ALL_PAIRS.length },
];

const countDiagonals: Geo4Family = {
  family: 'countDiagonals',
  skill: 'B22-B25: how many body diagonals, face diagonals and edges (in all, on one face, from one vertex)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const def = pick(r, COUNTS.filter((c) => c.levels.includes(difficulty)));
    const vertex = pick(r, VERTEX_IDS);
    const face = pick(r, CUBOID_FACES);
    const n = def.answer(vertex, face.id);
    const params = { v: vertexLetter(vertex), f: face.name };
    const q = countQuestion({
      id,
      family: 'countDiagonals',
      difficulty,
      promptKey: kd(`prompt.count.${def.key}`),
      promptParams: params,
      answer: n,
      feedbackKey: kd(`fb.count.${def.key}`),
      feedbackParams: { ...params, n, e: pairsOfKind('edge').length, fd: pairsOfKind('face').length, bd: pairsOfKind('body').length },
    });
    return { ...q, solid: solidOf(randomDims(r, 'distinct', 1, 7), r, { mode: 'wireframe' }) };
  },
};

interface Fact {
  id: string;
  levels: ('basic' | 'intermediate' | 'advanced')[];
  /** The truth, from the model where the model can decide it. */
  truth: (n: number) => boolean;
  n?: number[];
}
const onSomeFace = (segment: string): boolean => sharedFaces(segment) > 0;
const FACTS: Fact[] = [
  { id: 'bodyOnFace', levels: ['basic', 'intermediate'], truth: () => pairsOfKind('body').some(onSomeFace) },
  { id: 'faceDiagOnFace', levels: ['basic', 'intermediate'], truth: () => pairsOfKind('face').every(onSomeFace) },
  { id: 'bodyCount', levels: ['basic', 'intermediate', 'advanced'], n: [3, 4, 6, 8], truth: (n) => n === bodyDiagonals().length },
  { id: 'faceDiagCount', levels: ['intermediate', 'advanced'], n: [6, 8, 12, 24], truth: (n) => n === faceDiagonals().length },
  { id: 'edgeIsDiagonal', levels: ['basic', 'intermediate'], truth: () => false },
  { id: 'bodyEqual', levels: ['intermediate', 'advanced'], truth: () => true },
  { id: 'bodyLongest', levels: ['intermediate', 'advanced'], truth: () => true },
  { id: 'faceDiagEqual', levels: ['intermediate', 'advanced'], truth: () => true },
  { id: 'allEqual', levels: ['advanced'], truth: () => false },
  { id: 'bodyThroughInside', levels: ['advanced'], truth: () => true },
];

const diagonalFacts: Geo4Family = {
  family: 'diagonalFacts',
  skill: 'B25-B27: true or false statements about diagonals (where they lie, how many, equal lengths, the longest segments) without any calculation',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const fact = pick(r, FACTS.filter((f) => f.levels.includes(difficulty)));
    const n = fact.n ? pick(r, fact.n) : 0;
    const truth = fact.truth(n);
    const options: ChoiceOption[] = shuffled(r, [
      { id: 'true', labelKey: kd('opt.true') },
      { id: 'false', labelKey: kd('opt.false') },
    ]);
    return choiceQuestion({
      id,
      family: 'diagonalFacts',
      difficulty,
      promptKey: kd(`fact.${fact.id}`),
      promptParams: { n },
      options,
      correctId: truth ? 'true' : 'false',
      columns: 2,
      explain: () => ({ messageKey: kd(`fb.fact.${fact.id}.${truth ? 'true' : 'false'}`), messageParams: { n } }),
      answerText: truth ? 'true' : 'false',
    });
  },
};

export const DIAGONAL_FAMILIES: Geo4Family[] = [classifyPairFamily, pickSegment, allDiagonals, countDiagonals, diagonalFacts];
