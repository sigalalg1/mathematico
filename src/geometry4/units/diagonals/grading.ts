import { areAdjacent, segmentKey } from '../../math';
import { decodeIds, setMarks, type ChoiceOption, type Evaluation, type Mark } from '../../question';

const P = 'geometry4.diagonals.fb';

/** "AC, BD" for a list of segment keys. */
export const nameOf = (key: string): string => key.replace('-', '');
export const namesOf = (keys: readonly string[]): string => keys.map(nameOf).join(', ');

type Params = Record<string, string | number>;

export interface DrawSpec {
  /** Polygon vertex ids in order. */
  ids: string[];
  /** Segments already in the picture (the student must not just repeat them). */
  existing?: string[];
  /** `one`: the student draws exactly one segment and it must be in `valid`. `set`: the student must draw exactly `valid`. */
  mode: 'one' | 'set';
  valid: string[];
  /** Tasks tied to one vertex. */
  vertex?: string;
  orientation?: 'horizontal' | 'vertical';
  okKey: string;
  okParams?: Params;
  /** Message for a drawn diagonal that is not in the required set (tasks that are not tied to one vertex or an orientation). */
  offKey?: string;
  offParams?: Params;
  /** Message when part of a required set is missing. */
  missingKey?: string;
  missingParams?: Params;
}

interface Parsed {
  key: string;
  a: string;
  b: string;
}

function parse(ids: string[], keys: string[]): Parsed[] | null {
  const out: Parsed[] = [];
  for (const key of keys) {
    const parts = key.split('-');
    if (parts.length !== 2) return null;
    const [a, b] = parts;
    if (!ids.includes(a) || !ids.includes(b) || a === b) return null;
    out.push({ key: segmentKey(a, b), a, b });
  }
  return out;
}

/** Grades a drawing of segments between polygon vertices. Pure, never throws. */
export function drawEvaluator(spec: DrawSpec): (value: string) => Evaluation {
  const { ids, existing = [], mode, valid, vertex, orientation } = spec;
  const n = ids.length;
  const isSide = (p: Parsed) => areAdjacent(n, ids.indexOf(p.a), ids.indexOf(p.b));
  return (value): Evaluation => {
    const parsed = parse(ids, decodeIds(value));
    if (parsed === null) return { correct: false, messageKey: `${P}.draw.invalid` };
    if (parsed.length === 0) return { correct: false, messageKey: `${P}.draw.none` };
    const marks: Record<string, Mark> = {};
    const sides = parsed.filter(isSide);
    const already = parsed.filter((p) => existing.includes(p.key));
    const validDrawn = parsed.filter((p) => valid.includes(p.key));
    const off = parsed.filter((p) => !isSide(p) && !existing.includes(p.key) && !valid.includes(p.key));
    for (const p of validDrawn) marks[p.key] = 'correct';
    if (sides.length > 0) {
      for (const p of sides) marks[p.key] = 'wrong';
      return { correct: false, messageKey: `${P}.draw.side`, messageParams: { segs: namesOf(sides.map((p) => p.key)) }, marks };
    }
    if (already.length > 0) {
      for (const p of already) marks[p.key] = 'wrong';
      return { correct: false, messageKey: `${P}.draw.already`, messageParams: { segs: namesOf(already.map((p) => p.key)) }, marks };
    }
    if (off.length > 0) {
      for (const p of off) marks[p.key] = 'wrong';
      const segs = namesOf(off.map((p) => p.key));
      if (vertex) return { correct: false, messageKey: `${P}.draw.notFromVertex`, messageParams: { segs, v: vertex }, marks };
      if (orientation) return { correct: false, messageKey: `${P}.draw.not${orientation === 'horizontal' ? 'Horizontal' : 'Vertical'}`, messageParams: { segs }, marks };
      if (spec.offKey) return { correct: false, messageKey: spec.offKey, messageParams: { ...spec.offParams, segs }, marks };
      return { correct: false, messageKey: `${P}.draw.invalid`, marks };
    }
    if (mode === 'one') {
      if (parsed.length > 1) return { correct: false, messageKey: `${P}.draw.tooMany` };
      return { correct: true, messageKey: spec.okKey, messageParams: { ...spec.okParams, segs: namesOf([parsed[0].key]) }, marks };
    }
    const missing = valid.filter((key) => !parsed.some((p) => p.key === key));
    if (missing.length > 0) {
      for (const key of missing) for (const end of key.split('-')) if (end !== vertex) marks[end] = 'missing';
      return {
        correct: false,
        messageKey: spec.missingKey ?? `${P}.draw.missingSome`,
        messageParams: { v: vertex ?? '', ...spec.missingParams, count: missing.length },
        marks,
      };
    }
    return { correct: true, messageKey: spec.okKey, messageParams: spec.okParams, marks };
  };
}

export interface ChoiceSpec {
  id: string;
  correct: boolean;
  messageKey: string;
  messageParams?: Params;
  marks?: Record<string, Mark>;
}

/** Grades a choice question from a per-option table; unknown ids are wrong with a generic message. */
export function choiceEvaluator(table: ChoiceSpec[]): (value: string) => Evaluation {
  return (value) => {
    const row = table.find((r) => r.id === value);
    if (!row) return { correct: false, messageKey: `${P}.choice.unknown` };
    return { correct: row.correct, messageKey: row.messageKey, messageParams: row.messageParams, marks: row.marks };
  };
}

export interface CountSpec {
  answer: number;
  okKey: string;
  okParams?: Params;
  wrongKey: string;
  wrongParams?: Params;
  marks?: Record<string, Mark>;
}

export function countEvaluator(spec: CountSpec): (value: string) => Evaluation {
  return (value) => {
    if (!/^\d+$/.test(value)) return { correct: false, messageKey: `${P}.count.notNumber` };
    const ok = Number(value) === spec.answer;
    return ok
      ? { correct: true, messageKey: spec.okKey, messageParams: spec.okParams, marks: spec.marks }
      : { correct: false, messageKey: spec.wrongKey, messageParams: spec.wrongParams, marks: spec.marks };
  };
}

export interface SelectSpec {
  /** Ids that must be selected (exactly these). */
  correct: string[];
  /** Ids that are sides (reported first), decoys (not ending at vertices), and the rest. */
  sides?: string[];
  decoys?: string[];
  /** Everything selectable that is not correct and not a side/decoy is reported with `otherKey`. */
  okKey: string;
  okParams?: Params;
  sideKey?: string;
  decoyKey?: string;
  otherKey?: string;
  missingKey: string;
  missingParams?: Params;
}

export function selectEvaluator(spec: SelectSpec): (value: string) => Evaluation {
  const { correct, sides = [], decoys = [] } = spec;
  return (value): Evaluation => {
    const chosen = decodeIds(value);
    const marks = setMarks(chosen, correct);
    const side = chosen.filter((id) => sides.includes(id));
    const decoy = chosen.filter((id) => decoys.includes(id));
    const other = chosen.filter((id) => !correct.includes(id) && !sides.includes(id) && !decoys.includes(id));
    const missing = correct.filter((id) => !chosen.includes(id));
    // `missingParams` (for example the named vertex) are available to every explanation of the same question.
    if (side.length > 0) return { correct: false, messageKey: spec.sideKey ?? `${P}.select.side`, messageParams: { ...spec.missingParams, segs: namesOf(side) }, marks };
    if (decoy.length > 0) return { correct: false, messageKey: spec.decoyKey ?? `${P}.select.decoy`, messageParams: { ...spec.missingParams, segs: decoy.length }, marks };
    if (other.length > 0) return { correct: false, messageKey: spec.otherKey ?? `${P}.select.other`, messageParams: { ...spec.missingParams, segs: namesOf(other) }, marks };
    if (missing.length > 0) return { correct: false, messageKey: spec.missingKey, messageParams: { ...spec.missingParams, count: missing.length }, marks };
    return { correct: true, messageKey: spec.okKey, messageParams: spec.okParams, marks };
  };
}

/** Choice options for a text label (letters, numbers). */
export const textOption = (id: string, label: string): ChoiceOption => ({ id, label });
