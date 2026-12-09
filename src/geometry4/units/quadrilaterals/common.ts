import { decodeIds, encodeIds, sameIds, setMarks, type ChoiceOption, type Evaluation, type Geo4Difficulty, type Geo4Question, type Mark } from '../../question';
import type { GeoScene } from '../../scene';
import { cornerDegrees, type QuadName } from '../../exact';
import type { Pt } from '../../math';
import { VERTEX_LETTERS } from './scenes';

export const Q = 'geometry4.quadrilaterals';
export const k = (suffix: string): string => `${Q}.${suffix}`;

/** `i18n:` values are translated by the question view (names, kinds); everything else is shown as letters/numbers. */
export const nameParam = (name: QuadName): string => `i18n:${k(`names.${name}`)}`;

export const TRUE_FALSE: ChoiceOption[] = [
  { id: 'true', labelKey: k('opt.true') },
  { id: 'false', labelKey: k('opt.false') },
];
export const YES_NO: ChoiceOption[] = [
  { id: 'yes', labelKey: k('opt.yes') },
  { id: 'no', labelKey: k('opt.no') },
];

export const letterList = (corners: readonly number[]): string => corners.map((i) => VERTEX_LETTERS[i % 4]).join(', ');

export const degreesAt = (pts: readonly Pt[], i: number): number => Math.round(cornerDegrees(pts, i));

interface SelectSpec {
  id: string;
  family: string;
  difficulty: Geo4Difficulty;
  promptKey: string;
  promptParams?: Record<string, string | number>;
  noteKey?: string;
  scene: GeoScene;
  target: 'point' | 'segment';
  /** Every id the student can tap (wrong picks must be recognised to be explained and marked). */
  selectable: string[];
  correctIds: string[];
  max?: number;
  okKey: string;
  okParams?: Record<string, string | number>;
  explain: (chosen: string[], correctIds: string[]) => { messageKey: string; messageParams?: Record<string, string | number> };
}

/** A select question for points or segments: unlike the polygon version, wrong picks are recognised from the list of selectable ids. */
export function selectOf(spec: SelectSpec): Geo4Question {
  const { target, selectable, correctIds, max, okKey, okParams, explain, ...base } = spec;
  return {
    ...base,
    response: { type: 'select', target, max },
    evaluate: (value): Evaluation => {
      const chosen = decodeIds(value);
      const known = chosen.filter((id) => selectable.includes(id));
      if (sameIds(chosen, correctIds)) return { correct: true, messageKey: okKey, messageParams: okParams, marks: setMarks(chosen, correctIds) };
      return { correct: false, ...explain(known, correctIds), marks: setMarks(known, correctIds) };
    },
    solution: encodeIds(correctIds),
    answerText: correctIds.join(', '),
  };
}

interface CountSpec {
  id: string;
  family: string;
  difficulty: Geo4Difficulty;
  promptKey: string;
  promptParams?: Record<string, string | number>;
  noteKey?: string;
  scene: GeoScene;
  answer: number;
  /** Feedback for the answer (the same wording for a right and a wrong answer). */
  explain: (given: number | null) => { messageKey: string; messageParams?: Record<string, string | number> };
  /** Objects to mark on the canvas when answered. */
  marks?: Record<string, Mark>;
}

/** A "type the number" question whose feedback and marks are built from the exact facts. */
export function countOf(spec: CountSpec): Geo4Question {
  const { answer, explain, marks, ...base } = spec;
  return {
    ...base,
    response: { type: 'count', max: 12 },
    evaluate: (value): Evaluation => {
      const given = /^\d+$/.test(value) ? Number(value) : null;
      return { correct: given === answer, ...explain(given), marks };
    },
    solution: String(answer),
    answerText: String(answer),
  };
}
