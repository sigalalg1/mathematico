/**
 * Shared helpers of the Area unit (G4G-03): question builders for count, choice and draw-rectangles
 * tasks, and the figure helpers that turn rectangles into pictures made of unit squares.
 * All numbers come from the grid engine (`src/geometry/grid`), never from the generator's intention.
 */
import { choiceQuestion } from '../polygons/common';
import type { ChoiceOption, Evaluation, Geo4Difficulty, Geo4Question, Mark, RectsResponse } from '../../question';
import { rectKeys, type Rect } from '../../../geometry/grid/cells';
import type { FigureLayer, FigureText, GridFigure } from '../../../geometry/grid/figure';
import { figureExtent } from '../../../geometry/grid/figure';

export const A = 'geometry4.area';
export const k = (suffix: string): string => `${A}.${suffix}`;

export type Rand = () => number;
export const int = (r: Rand, min: number, max: number): number => min + Math.floor(r() * (max - min + 1));
export const pick = <T,>(r: Rand, items: readonly T[]): T => items[Math.floor(r() * items.length) % items.length];
export function shuffled<T>(r: Rand, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export type UnitId = 'cm' | 'm' | 'cm2' | 'm2';
/** A translated unit name or symbol (the question view resolves `i18n:` values). */
export const unitText = (unit: UnitId): string => `i18n:${k(`unit.${unit}`)}`;

export const rectLayer = (rect: Rect, tone: FigureLayer['tone'], extra: Partial<FigureLayer> = {}): FigureLayer => ({ tone, cells: rectKeys(rect), ...extra });

export function makeFigure(layers: FigureLayer[], texts: FigureText[] = []): GridFigure {
  const draft: GridFigure = { cols: 0, rows: 0, layers, texts };
  const { cols, rows } = figureExtent(draft);
  return { ...draft, cols, rows };
}

/** Length labels for a rectangle: the width above and the height at the left. */
export const rectDims = (rect: Rect, widthText = String(rect.w), heightText = String(rect.h)): FigureText[] => [
  { x: rect.c + rect.w / 2, y: rect.r - 0.5, text: widthText, tone: 'dim' },
  { x: rect.c - 0.5, y: rect.r + rect.h / 2, text: heightText, tone: 'dim' },
];

interface CountSpec {
  id: string;
  family: string;
  difficulty: Geo4Difficulty;
  promptKey: string;
  promptParams?: Record<string, string | number>;
  noteKey?: string;
  figure?: GridFigure;
  answer: number;
  /** Unit label shown after the input. */
  unit?: UnitId;
  /** Feedback for the right answer and for any other: the same neutral wording explaining the idea. */
  feedbackKey: string;
  feedbackParams?: Record<string, string | number>;
  /** Common wrong values with their own explanation (e.g. the perimeter instead of the area). */
  mistakes?: { value: number; key: string; params?: Record<string, string | number> }[];
}

/** A "type the number" question; the feedback is built from the engine's numbers. */
export function countQuestion(spec: CountSpec): Geo4Question {
  const { answer, unit, feedbackKey, feedbackParams, mistakes, ...base } = spec;
  return {
    ...base,
    response: { type: 'count', max: 999, unit: unit ? unitText(unit) : undefined },
    evaluate: (value): Evaluation => {
      const given = /^\d{1,3}$/.test(value) ? Number(value) : null;
      if (given === answer) return { correct: true, messageKey: feedbackKey, messageParams: feedbackParams };
      const mistake = given === null ? undefined : mistakes?.find((m) => m.value === given);
      if (mistake) return { correct: false, messageKey: mistake.key, messageParams: mistake.params ?? feedbackParams };
      return { correct: false, messageKey: feedbackKey, messageParams: feedbackParams };
    },
    solution: String(answer),
    answerText: String(answer),
  };
}

interface ChoiceSpec {
  id: string;
  family: string;
  difficulty: Geo4Difficulty;
  promptKey: string;
  promptParams?: Record<string, string | number>;
  noteKey?: string;
  figure?: GridFigure;
  options: ChoiceOption[];
  correctId: string;
  columns?: 1 | 2 | 3;
  explain: (pickedId: string | null) => { messageKey: string; messageParams?: Record<string, string | number> };
}

/** A choice question with a unit-square picture; the answer text is the option's position (1-based). */
export function figureChoice(spec: ChoiceSpec): Geo4Question {
  const { figure, ...rest } = spec;
  const q = choiceQuestion({ ...rest, answerText: String(spec.options.findIndex((o) => o.id === spec.correctId) + 1) });
  return figure ? { ...q, figure } : q;
}

interface RectsSpec {
  id: string;
  family: string;
  difficulty: Geo4Difficulty;
  promptKey: string;
  promptParams?: Record<string, string | number>;
  noteKey?: string;
  response: RectsResponse;
  evaluate: (value: string) => Evaluation;
  solution: string;
  answerText: string;
}

export function rectsQuestion(spec: RectsSpec): Geo4Question {
  return spec;
}

export const marksFor = (ids: readonly string[], tone: Mark): Record<string, Mark> => Object.fromEntries(ids.map((id) => [id, tone]));

/** The tone shown for "yes / no" and "true / false" options. */
export const YES_NO: ChoiceOption[] = [
  { id: 'yes', labelKey: k('opt.yes') },
  { id: 'no', labelKey: k('opt.no') },
];
