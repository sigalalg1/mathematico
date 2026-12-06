import {
  decodeIds,
  encodeIds,
  sameIds,
  setMarks,
  type ChoiceOption,
  type Evaluation,
  type Geo4Difficulty,
  type Geo4Question,
  type Mark,
} from '../../question';
import type { GeoScene } from '../../scene';
import type { Fig, NonPolygonKind } from './shapes';

export const P = 'geometry4.polygons';
export const k = (suffix: string): string => `${P}.${suffix}`;

export const NAME_SIDES = [3, 4, 5, 6, 7, 8] as const;
export const nameKey = (n: number): string => k(`names.n${n}`);
export const nameOption = (n: number): ChoiceOption => ({ id: `n${n}`, labelKey: nameKey(n) });

export const YES_NO: ChoiceOption[] = [
  { id: 'yes', labelKey: k('opt.yes') },
  { id: 'no', labelKey: k('opt.no') },
];

/** Feedback key explaining what a figure is (or why it is not a polygon). Neutral wording, valid for right and wrong answers. */
export function figureReason(fig: Fig): { messageKey: string; messageParams?: Record<string, number> } {
  if (fig.kind === 'polygon') {
    return fig.convex ? { messageKey: k('fb.reason.polygon'), messageParams: { n: fig.n } } : { messageKey: k('fb.reason.polygonDent'), messageParams: { n: fig.n } };
  }
  return { messageKey: k(`fb.reason.${fig.kind}`) };
}

export const nonPolygonKindOf = (fig: Fig): NonPolygonKind | null => (fig.kind === 'polygon' ? null : fig.kind);

export interface Feedback {
  messageKey: string;
  messageParams?: Record<string, string | number>;
}

interface BaseArgs {
  id: string;
  family: string;
  difficulty: Geo4Difficulty;
  promptKey: string;
  promptParams?: Record<string, string | number>;
  noteKey?: string;
  scene?: GeoScene;
}

/** Single-answer choice question. */
export function choiceQuestion(
  args: BaseArgs & {
    options: ChoiceOption[];
    correctId: string;
    columns?: 1 | 2 | 3;
    /** Feedback for whatever the student picked (also used, neutrally worded, for a right answer). */
    explain: (pickedId: string | null) => { messageKey: string; messageParams?: Record<string, string | number> };
    marks?: (pickedId: string | null) => Record<string, Mark> | undefined;
    answerText: string;
  },
): Geo4Question {
  const { options, correctId, explain, marks, answerText, columns, ...base } = args;
  const ids = new Set(options.map((o) => o.id));
  return {
    ...base,
    response: { type: 'choice', options, columns },
    evaluate: (value) => {
      const picked = ids.has(value) ? value : null;
      return { correct: picked === correctId, ...explain(picked), marks: marks?.(picked) };
    },
    solution: correctId,
    answerText,
  };
}

/** Select-objects question; `explain` is given the (known) ids the student picked and returns feedback. */
export function selectQuestion(
  args: BaseArgs & {
    scene: GeoScene;
    target: 'polygon' | 'point' | 'segment';
    correctIds: string[];
    max?: number;
    okKey: string;
    okParams?: Record<string, string | number>;
    explain: (chosen: string[], correctIds: string[]) => { messageKey: string; messageParams?: Record<string, string | number> };
  },
): Geo4Question {
  const { target, correctIds, max, okKey, okParams, explain, ...base } = args;
  return {
    ...base,
    response: { type: 'select', target, max },
    evaluate: (value): Evaluation => {
      const chosen = decodeIds(value);
      const known = chosen.filter((id) => correctIds.includes(id) || (base.scene.polygons?.some((p) => p.id === id) ?? false));
      if (sameIds(chosen, correctIds)) return { correct: true, messageKey: okKey, messageParams: okParams, marks: setMarks(chosen, correctIds) };
      return { correct: false, ...explain(known, correctIds), marks: setMarks(known, correctIds) };
    },
    solution: encodeIds(correctIds),
    answerText: correctIds.join(', '),
  };
}

export interface CountArgs extends BaseArgs {
  answer: number;
  okKey: string;
  wrongKey: string;
  params?: Record<string, number>;
  marks?: Record<string, Mark>;
  max?: number;
}

export function countQuestion(args: CountArgs): Geo4Question {
  const { answer, okKey, wrongKey, params, marks, max, ...base } = args;
  return {
    ...base,
    response: { type: 'count', max: max ?? 12 },
    evaluate: (value) => {
      const ok = /^\d+$/.test(value) && Number(value) === answer;
      return { correct: ok, messageKey: ok ? okKey : wrongKey, messageParams: params, marks: marks ? Object.fromEntries(Object.keys(marks).map((id) => [id, ok ? 'correct' : 'wrong'])) as Record<string, Mark> : undefined };
    },
    solution: String(answer),
    answerText: String(answer),
  };
}
