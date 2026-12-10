/**
 * Shared helpers of the volume, capacity and density units (G4G-08). Every number and every verdict comes from the shared
 * solid engine (`src/geometry/solids`: voxels, volume, exact units, density); a generator only chooses seeded, bounded,
 * whole numbers, a layout and a viewpoint. Questions are built on the same Geo4 engine as the other Grade 4 units.
 */
import {
  decodeIds,
  encodeIds,
  type ChoiceOption,
  type Evaluation,
  type Geo4Difficulty,
  type Geo4Question,
  type VoxelSpec,
} from '../../question';
import { PITCHES, YAWS, type UnitId, type View, type Voxel } from '../../../geometry/solids';
import { int, pick, shuffled, type Rand } from '../area/common';
import { dimsText, multiQuestion, type Feedback } from '../surface/common';
import { choiceQuestion } from '../polygons/common';

export { int, pick, shuffled, dimsText, multiQuestion, choiceQuestion };
export type { Rand, Feedback };

export const VOL = 'geometry4.volume';
export const CAP = 'geometry4.capacity';
export const DEN = 'geometry4.density';
export const kv = (suffix: string): string => `${VOL}.${suffix}`;
export const kc = (suffix: string): string => `${CAP}.${suffix}`;
export const kd = (suffix: string): string => `${DEN}.${suffix}`;

/** A unit written in the language of the page: the question view turns `i18n:` values into the localized symbol. */
export const unitText = (unit: UnitId): string => `i18n:solids.unit.${unit}`;
export const unitKey = (unit: UnitId): string => `solids.unit.${unit}`;

export const MAX_DIGITS = 5;
export const MAX_NUMBER = 99_999;

interface NumberSpec {
  id: string;
  family: string;
  difficulty: Geo4Difficulty;
  promptKey: string;
  promptParams?: Record<string, string | number>;
  noteKey?: string;
  answer: number;
  /** Unit label shown after the input. */
  unit?: UnitId;
  feedbackKey: string;
  feedbackParams?: Record<string, string | number>;
  /** Common wrong values with their own explanation (the surface area instead of the volume ...). */
  mistakes?: { value: number; key: string; params?: Record<string, string | number> }[];
}

/** A "type the number" question for whole numbers up to five digits; the explanation comes from the engine's numbers. */
export function numQuestion(spec: NumberSpec): Geo4Question {
  const { answer, unit, feedbackKey, feedbackParams, mistakes, ...base } = spec;
  if (!Number.isInteger(answer) || answer < 0 || answer > MAX_NUMBER) throw new Error(`${spec.family}: answer ${answer} is not a whole number from 0 to ${MAX_NUMBER}`);
  return {
    ...base,
    response: { type: 'count', max: MAX_NUMBER, unit: unit ? unitText(unit) : undefined },
    evaluate: (value): Evaluation => {
      const given = /^\d{1,5}$/.test(value) ? Number(value) : null;
      if (given === answer) return { correct: true, messageKey: feedbackKey, messageParams: feedbackParams };
      const mistake = given === null ? undefined : mistakes?.find((m) => m.value === given);
      if (mistake) return { correct: false, messageKey: mistake.key, messageParams: mistake.params ?? feedbackParams };
      return { correct: false, messageKey: feedbackKey, messageParams: feedbackParams };
    },
    solution: String(answer),
    answerText: String(answer),
  };
}

/** "a,b,c": the three dimensions of a built box. Anything else is not a box. */
export const encodeDims = (dims: readonly number[]): string => dims.join(',');
export function decodeDims(value: string): [number, number, number] | null {
  if (!/^\d{1,3},\d{1,3},\d{1,3}$/.test(value)) return null;
  const dims = value.split(',').map(Number);
  return dims.every((d) => d >= 1) ? (dims as [number, number, number]) : null;
}

interface DimsSpec {
  id: string;
  family: string;
  difficulty: Geo4Difficulty;
  promptKey: string;
  promptParams?: Record<string, string | number>;
  noteKey?: string;
  max: number;
  unit?: UnitId;
  /** One box that is right (for the results screen); `judge` must accept it. */
  solution: readonly number[];
  /** The verdict for any box the student builds: it reads the numbers, never a stored answer. */
  judge: (dims: [number, number, number]) => Feedback & { correct: boolean };
  /** What to say when the value is not three dimensions. */
  invalid: Feedback;
  answerText: string;
}

/** A "build a box" question: every box that matches the description is right. */
export function dimsQuestion(spec: DimsSpec): Geo4Question {
  const { max, unit, solution, judge, invalid, answerText, ...base } = spec;
  return {
    ...base,
    response: { type: 'dims', min: 1, max, unit: unit ? unitText(unit) : undefined },
    evaluate: (value): Evaluation => {
      const dims = decodeDims(value);
      if (!dims || dims.some((d) => d > max)) return { correct: false, ...invalid };
      return judge(dims);
    },
    solution: encodeDims(solution),
    answerText,
  };
}

interface PlanSpec {
  id: string;
  family: string;
  difficulty: Geo4Difficulty;
  promptKey: string;
  promptParams?: Record<string, string | number>;
  noteKey?: string;
  cols: number;
  rows: number;
  maxHeight: number;
  solution: string;
  judge: (plan: number[][]) => Feedback & { correct: boolean };
  invalid: Feedback;
  answerText: string;
}

/** A "build a solid of unit cubes" question: every solid that matches the description is right. */
export function planQuestion(spec: PlanSpec, decode: (value: string) => number[][] | null): Geo4Question {
  const { cols, rows, maxHeight, solution, judge, invalid, answerText, ...base } = spec;
  return {
    ...base,
    response: { type: 'plan', cols, rows, maxHeight },
    evaluate: (value): Evaluation => {
      const plan = decode(value);
      return plan ? judge(plan) : { correct: false, ...invalid };
    },
    solution,
    answerText,
  };
}

/** A viewpoint of a stack of cubes: one of the four turns that show no face edge-on, mostly from above. */
export const stackView = (r: Rand): View => ({ yaw: pick(r, YAWS), pitch: PITCHES[0] });

export const voxelSpec = (cells: Voxel[], r: Rand, extra: Partial<VoxelSpec> = {}): VoxelSpec => ({ cells, view: stackView(r), ...extra });

/** A pick-all question over labelled options: right when the chosen set is exactly the right set. */
export const pickAll = multiQuestion;

export { decodeIds, encodeIds };
export type { ChoiceOption };

/** Distinct whole numbers near `value` for wrong options, never `value` itself. */
export function nearby(r: Rand, value: number, count: number, lo = 1): number[] {
  const out = new Set<number>();
  for (let guard = 0; out.size < count && guard < 300; guard += 1) {
    const step = pick(r, [-3, -2, -1, 1, 2, 3, 4]);
    const candidate = value + step * Math.max(1, Math.round(value / 10));
    if (candidate !== value && candidate >= lo) out.add(candidate);
  }
  return [...out];
}

export { YES_NO } from '../area/common';

/** Kilograms and litres are printed as decimals ("1.5", "4.75") from the exact rational, never from a float. */
export { formatRational } from '../../../signedNumbers/rational';
