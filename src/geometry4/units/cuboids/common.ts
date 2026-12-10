/**
 * Shared helpers of the cuboid units (G4G-06). Every number and every correct answer comes from the shared
 * cuboid model (`src/geometry/solids`), never from what a generator intended; the generators only choose
 * seeded, bounded, positive whole dimensions, an orientation and a viewpoint.
 */
import { decodeIds, encodeIds, sameIds, setMarks, type Evaluation, type Geo4Difficulty, type Geo4Question, type Mark, type SolidSpec } from '../../question';
import { PITCHES, YAWS, type EdgeLabel, type Vec, type View } from '../../../geometry/solids';
import { CUBOID_EDGES, axisGroup, edgeById, isSegmentId, isVertexId, FACE_IDS, EDGE_IDS, type Axis, type EdgeId } from '../../../geometry/solids';
import { int, pick, shuffled, type Rand } from '../area/common';

export { int, pick, shuffled };
export type { Rand };

export const C = 'geometry4.cuboids';
export const D = 'geometry4.cuboidDiagonals';
/** `prompt.x` is written under `ask.x`: `<unit>.prompt` is already the activity's own one-line description. */
const under = (root: string, suffix: string): string => `${root}.${suffix.startsWith('prompt.') ? `ask.${suffix.slice('prompt.'.length)}` : suffix}`;
export const k = (suffix: string): string => under(C, suffix);
export const kd = (suffix: string): string => under(D, suffix);

export interface Feedback {
  messageKey: string;
  messageParams?: Record<string, string | number>;
}

export const dimsText = (dims: readonly number[]): string => dims.join(' × ');

/** A viewpoint: one of the four turns that show no face edge-on, mostly from above. */
export const randomView = (r: Rand): View => ({ yaw: pick(r, YAWS), pitch: pick(r, [PITCHES[0], PITCHES[0], PITCHES[1]]) });

export type DimsKind = 'distinct' | 'two' | 'cube';

/** Bounded positive whole dimensions of the stated kind, in a random order (so no axis is always the longest). */
export function randomDims(r: Rand, kind: DimsKind, lo = 1, hi = 8): Vec {
  // a range too small for the kind would never end: say so instead of hanging
  if ((kind === 'distinct' && hi - lo < 2) || (kind === 'two' && hi - lo < 1)) throw new Error(`no ${kind} dimensions from ${lo} to ${hi}`);
  if (kind === 'cube') {
    const a = int(r, lo, hi);
    return [a, a, a];
  }
  if (kind === 'two') {
    for (;;) {
      const a = int(r, lo, hi);
      const b = int(r, lo, hi);
      if (a !== b) return shuffled(r, [a, a, b]) as Vec;
    }
  }
  for (;;) {
    const d: Vec = [int(r, lo, hi), int(r, lo, hi), int(r, lo, hi)];
    if (new Set(d).size === 3) return shuffled(r, d) as Vec;
  }
}

/** A label on one edge of the axis, chosen at random: the printed length. */
export const lengthLabel = (r: Rand, axis: Axis, dims: Vec, avoid: readonly string[] = []): EdgeLabel => {
  const names = axisGroup(axis).map((id) => edgeById(id).name).filter((name) => !avoid.includes(name));
  const edge = pick(r, names);
  return { edge, text: String(dims[axis]), value: dims[axis] };
};
export const unknownLabel = (edge: string, dims: Vec, axis: Axis): EdgeLabel => ({ edge, text: '?', value: dims[axis], tone: 'warn' });

export const solidOf = (dims: Vec, r: Rand, extra: Partial<SolidSpec> = {}): SolidSpec => ({ dims, view: randomView(r), ...extra });

export const edgeName = (id: EdgeId): string => edgeById(id).name;
export const edgeIdsOfNames = (names: readonly string[]): EdgeId[] => names.map((name) => CUBOID_EDGES.find((edge) => edge.name === name)!.id);

const known = (kind: 'face' | 'edge' | 'vertex' | 'segment', id: string): boolean =>
  kind === 'face' ? FACE_IDS.includes(id) : kind === 'edge' ? EDGE_IDS.includes(id) : kind === 'vertex' ? isVertexId(id) : isSegmentId(id);

interface PickSpec {
  id: string;
  family: string;
  difficulty: Geo4Difficulty;
  promptKey: string;
  promptParams?: Record<string, string | number>;
  noteKey?: string;
  solid: SolidSpec;
  kind: 'face' | 'edge' | 'vertex' | 'segment';
  max?: number;
  /** One answer that is correct (open tasks: any valid example). */
  solution: string[];
  answerText: string;
  /** Decides an answer from the known ids picked; must use the model, not a stored list, for open tasks. */
  judge: (chosen: string[]) => Feedback & { correct: boolean; marks?: Record<string, Mark> };
}

/** A "pick parts of the solid" question; unknown ids and impossible answers are wrong, never errors. */
export function solidPickQuestion(spec: PickSpec): Geo4Question {
  const { solution, answerText, judge, kind, max, ...base } = spec;
  return {
    ...base,
    response: { type: 'solid', kind, max },
    evaluate: (value): Evaluation => {
      const chosen = decodeIds(value).filter((id) => known(kind, id));
      return judge(chosen);
    },
    solution: encodeIds(solution),
    answerText,
  };
}

/** Judge for "exactly these parts": right, or wrong with the explanation `wrong` picks. */
export const exactSet =
  (correct: readonly string[], okKey: string, okParams: Record<string, string | number>, wrong: (chosen: string[]) => Feedback) =>
  (chosen: string[]): Feedback & { correct: boolean; marks: Record<string, Mark> } => {
    const marks = setMarks(chosen, correct);
    if (sameIds(chosen, correct)) return { correct: true, messageKey: okKey, messageParams: okParams, marks };
    return { correct: false, ...wrong(chosen), marks };
  };
