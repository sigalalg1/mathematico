import {
  decodeIds,
  encodeIds,
  sameIds,
  setMarks,
  type ChoiceOption,
  type Evaluation,
  type FamilyContext,
  type Geo4Question,
  type Mark,
} from '../../question';
import type { GeoScene, SelectTarget } from '../../scene';
import { shuffle, type Rand } from './helpers';

export const K = 'geometry4.concepts';
/** Shown for an answer the question cannot make sense of (never for a normal wrong answer). */
export const GENERIC_WRONG = `${K}.fb.generic`;

export interface Message {
  key: string;
  params?: Record<string, string | number>;
}
const msg = (m: Message | string): Message => (typeof m === 'string' ? { key: m } : m);

export interface BaseQuestion {
  family: string;
  promptKey: string;
  promptParams?: Record<string, string | number>;
  noteKey?: string;
  scene?: GeoScene;
}

const base = (ctx: FamilyContext, p: BaseQuestion) => ({
  id: ctx.id,
  family: p.family,
  difficulty: ctx.difficulty,
  promptKey: p.promptKey,
  promptParams: p.promptParams,
  noteKey: p.noteKey,
  scene: p.scene,
});

const toEvaluation = (correct: boolean, m: Message | string, marks?: Record<string, Mark>): Evaluation => {
  const message = msg(m);
  return { correct, messageKey: message.key, messageParams: message.params, marks };
};

export interface ChoiceSpec extends BaseQuestion {
  options: ChoiceOption[];
  correct: string;
  /** Explanation for a chosen option (also used for the correct one unless `ok` is given). */
  why: (chosen: string) => Message | string;
  ok?: Message | string;
  columns?: 1 | 2 | 3;
  answerText?: string;
}

export function choiceQuestion(ctx: FamilyContext, spec: ChoiceSpec): Geo4Question {
  const ids = spec.options.map((o) => o.id);
  const answerOption = spec.options.find((o) => o.id === spec.correct);
  return {
    ...base(ctx, spec),
    response: { type: 'choice', options: spec.options, columns: spec.columns },
    evaluate: (value) => {
      if (!ids.includes(value)) return toEvaluation(false, GENERIC_WRONG);
      return value === spec.correct ? toEvaluation(true, spec.ok ?? spec.why(value)) : toEvaluation(false, spec.why(value));
    },
    solution: spec.correct,
    answerText: spec.answerText ?? answerOption?.label ?? spec.correct,
  };
}

export interface SelectSpec extends BaseQuestion {
  scene: GeoScene;
  target: SelectTarget;
  max?: number;
  /** Ids that must be selected (exactly). */
  correctIds: string[];
  /** Custom acceptance (several valid answers); defaults to selecting exactly `correctIds`. */
  accepts?: (chosen: string[]) => boolean;
  solution?: string;
  ok: Message | string;
  wrong: (chosen: string[]) => Message | string;
  /** Marks for a wrong answer; defaults to right/wrong/missing against `correctIds`. */
  marks?: (chosen: string[]) => Record<string, Mark>;
  answerText: string;
}

export function selectQuestion(ctx: FamilyContext, spec: SelectSpec): Geo4Question {
  const accepts = spec.accepts ?? ((chosen: string[]) => sameIds(chosen, spec.correctIds));
  return {
    ...base(ctx, spec),
    scene: spec.scene,
    response: { type: 'select', target: spec.target, max: spec.max },
    evaluate: (value) => {
      const chosen = decodeIds(value);
      if (accepts(chosen)) return toEvaluation(true, spec.ok);
      return toEvaluation(false, spec.wrong(chosen), spec.marks ? spec.marks(chosen) : setMarks(chosen, spec.correctIds));
    },
    solution: spec.solution ?? encodeIds(spec.correctIds),
    answerText: spec.answerText,
  };
}

export interface MatchPair {
  /** Concept/item id; the left item is `c-<id>`, the right item `r-<id>`. */
  id: string;
  left: Omit<ChoiceOption, 'id'>;
  right: Omit<ChoiceOption, 'id'>;
  /** Explanation shown when this pair was matched wrongly or left out. */
  explain: Message | string;
}

export const leftId = (id: string): string => `c-${id}`;
export const rightId = (id: string): string => `r-${id}`;

export function matchQuestion(ctx: FamilyContext, spec: BaseQuestion & { pairs: MatchPair[] }): Geo4Question {
  const r: Rand = ctx.random;
  const left = shuffle(r, spec.pairs);
  let right = shuffle(r, spec.pairs);
  // Never present the pairs already lined up in order.
  if (spec.pairs.length > 1 && right.every((p, i) => p.id === left[i].id)) right = [...right.slice(1), right[0]];
  const answer: Record<string, string> = Object.fromEntries(spec.pairs.map((p) => [leftId(p.id), rightId(p.id)]));
  const explain = new Map(spec.pairs.map((p) => [leftId(p.id), p.explain]));
  const rightIds = new Set(spec.pairs.map((p) => rightId(p.id)));
  const encode = (pairs: [string, string][]) => pairs.map(([l, rr]) => `${l}:${rr}`).sort().join(',');
  const solution = encode(Object.entries(answer));
  const answerText = left.map((p, i) => `${i + 1}-${String.fromCharCode(65 + right.findIndex((x) => x.id === p.id))}`).join(', ');
  return {
    ...base(ctx, spec),
    response: {
      type: 'match',
      left: left.map((p) => ({ id: leftId(p.id), ...p.left })),
      right: right.map((p) => ({ id: rightId(p.id), ...p.right })),
    },
    evaluate: (value) => {
      const chosen = new Map<string, string>();
      for (const part of value.split(',')) {
        const [l, rr] = part.split(':');
        if (l && rr && answer[l] !== undefined && rightIds.has(rr)) chosen.set(l, rr);
      }
      const marks: Record<string, Mark> = {};
      let firstWrong: string | null = null;
      for (const l of Object.keys(answer)) {
        const picked = chosen.get(l);
        if (picked === undefined) {
          marks[l] = 'missing';
          firstWrong ??= l;
        } else if (picked === answer[l]) {
          marks[l] = 'correct';
          marks[picked] = 'correct';
        } else {
          marks[l] = 'wrong';
          marks[picked] = 'wrong';
          firstWrong ??= l;
        }
      }
      if (firstWrong === null) return toEvaluation(true, `${K}.fb.match.ok`, marks);
      if (chosen.size < Object.keys(answer).length) return toEvaluation(false, `${K}.fb.match.incomplete`, marks);
      return toEvaluation(false, explain.get(firstWrong)!, marks);
    },
    solution,
    answerText,
  };
}

/** `A`, `B`, … labels for picture options, so they can be named in a sentence and read by a screen reader. */
export const withLetters = (options: Omit<ChoiceOption, 'label'>[]): ChoiceOption[] =>
  options.map((o, i) => ({ ...o, label: String.fromCharCode(65 + i) }));
