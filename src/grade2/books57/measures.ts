import type { TrainingQuestion } from '../../types/training';
import type { RandomSource } from '../../utils/random';
import { swappedHands } from '../../grade1Late/clock';
import { B57_PREFIX, builderFor, createB57Activity, makeQuestion, numberOptions, pick, pickTextDistractors, randomIn, responseFor, sameNumber, shuffled, textOptions, time24, type B57Builder } from './common';
import type { B57Difficulty, B57Payload, Hidden } from './types';

/**
 * Book 5, chapter "measuring length" (pp. 157-193: a ruler read from a mark other than 0,
 * ordering by length, a line of several segments, marking a segment of a given length),
 * book 6, chapter "measuring time, part A" (pp. 162-170: setting the hands, order of events)
 * and book 7, chapter "measuring time, part B" (pp. 145-151: the 24-hour clock, parts of the
 * day, how many hours passed) (B-5-19, 6-14, 7-12). Drawing and setting are practised by choosing:
 * the child picks the end mark or the clock whose hands are set right.
 * Boundaries of the parts of the day are a product choice (needs verification).
 */

export type MeasuresSkillId =
  | 'g2b57RulerOffset'
  | 'g2b57LengthOrder'
  | 'g2b57Segments'
  | 'g2b57DrawSegment'
  | 'g2b57SetHands'
  | 'g2b57Clock24'
  | 'g2b57DayParts'
  | 'g2b57Elapsed'
  | 'g2b57EventOrder';
export const MEASURES_SKILL_IDS: MeasuresSkillId[] = [
  'g2b57RulerOffset',
  'g2b57LengthOrder',
  'g2b57Segments',
  'g2b57DrawSegment',
  'g2b57SetHands',
  'g2b57Clock24',
  'g2b57DayParts',
  'g2b57Elapsed',
  'g2b57EventOrder',
];
const PREFIX = `${B57_PREFIX}.measures`;

// --- a ruler read from a mark other than 0 ------------------------------------------------------------

export interface RulerSpec {
  from: number;
  to: number;
  max: number;
  labelEvery: number;
  answer: number;
}

export function generateRuler(difficulty: B57Difficulty, random: RandomSource): RulerSpec {
  if (difficulty === 'basic') {
    const to = randomIn(random, 3, 11);
    return { from: 0, to, max: 12, labelEvery: 1, answer: to };
  }
  if (difficulty === 'intermediate') {
    const from = randomIn(random, 1, 6);
    const to = randomIn(random, from + 2, 12);
    return { from, to, max: 12, labelEvery: 1, answer: to - from };
  }
  const from = randomIn(random, 2, 12);
  const to = randomIn(random, from + 3, 20);
  return { from, to, max: 20, labelEvery: 2, answer: to - from };
}

const rulerQuestion = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generateRuler(difficulty, random);
  return makeQuestion({
    id: `g2b57ru-${index}`,
    prompt: `${spec.from}..${spec.to}`,
    answer: String(spec.answer),
    options: numberOptions(spec.answer, [spec.to, spec.from, spec.to + spec.from, spec.answer + 1, spec.answer - 1], random, { min: 1, max: 25 }),
    payload: {
      promptKey: `${PREFIX}.rulerOffset.prompt`,
      visual: { kind: 'ruler', from: spec.from, to: spec.to, max: spec.max, labelEvery: spec.labelEvery },
      response: responseFor(difficulty),
      optionMode: 'text',
      entryUnit: 'cm',
      explainKey: `${PREFIX}.rulerOffset.explain.${spec.from === 0 ? 'zero' : 'offset'}`,
    },
    grade: sameNumber(spec.answer),
  });
};

// --- ordering by length ----------------------------------------------------------------------------------

export const LENGTH_ITEMS = ['ribbon', 'rope', 'stick', 'scarf', 'snake', 'string', 'pencil', 'pen'];

export interface LengthOrderSpec {
  bars: { key: string; length: number }[];
  ask: 'longest' | 'shortest' | 'secondLongest' | 'secondShortest';
  answer: string;
}

export function generateLengthOrder(difficulty: B57Difficulty, random: RandomSource): LengthOrderSpec {
  const count = difficulty === 'basic' ? 3 : 4;
  const keys = shuffled(LENGTH_ITEMS, random).slice(0, count);
  const lengths = new Set<number>();
  while (lengths.size < count) {
    const candidate = randomIn(random, 3, 20);
    if ([...lengths].every((l) => Math.abs(l - candidate) >= 2)) lengths.add(candidate);
  }
  const bars = keys.map((key, i) => ({ key, length: [...lengths][i] }));
  const sorted = [...bars].sort((a, b) => b.length - a.length);
  const ask = difficulty === 'basic' ? pick(random, ['longest', 'shortest'] as const) : difficulty === 'intermediate' ? pick(random, ['longest', 'shortest'] as const) : pick(random, ['secondLongest', 'secondShortest'] as const);
  const answer = ask === 'longest' ? sorted[0].key : ask === 'shortest' ? sorted[count - 1].key : ask === 'secondLongest' ? sorted[1].key : sorted[count - 2].key;
  return { bars, ask, answer };
}

const lengthOrderQuestion = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generateLengthOrder(difficulty, random);
  return makeQuestion({
    id: `g2b57lo-${index}`,
    prompt: `${spec.ask}`,
    answer: spec.answer,
    options: shuffled(spec.bars.map((bar) => bar.key), random),
    payload: {
      promptKey: `${PREFIX}.lengthOrder.${spec.ask}`,
      visual: { kind: 'bars', bars: spec.bars },
      response: 'choice',
      optionMode: 'key',
      optionKeyPrefix: 'grade2Length.items',
      explainKey: `${PREFIX}.lengthOrder.explain`,
    },
  });
};

// --- a line of several segments ------------------------------------------------------------------------------

export interface SegmentsSpec {
  segments: number[];
  total: number;
  /** Index of the hidden segment, or -1 when the total is hidden. */
  hidden: number;
  answer: number;
}

export function generateSegments(difficulty: B57Difficulty, random: RandomSource): SegmentsSpec {
  const count = difficulty === 'basic' ? 2 : difficulty === 'intermediate' ? 3 : randomIn(random, 3, 4);
  const max = difficulty === 'basic' ? 9 : difficulty === 'intermediate' ? 10 : 15;
  const segments = Array.from({ length: count }, () => randomIn(random, 2, max));
  const total = segments.reduce((a, b) => a + b, 0);
  const hidden = difficulty === 'hard' ? randomIn(random, 0, count - 1) : -1;
  return { segments, total, hidden, answer: hidden === -1 ? total : segments[hidden] };
}

const segmentsQuestion = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generateSegments(difficulty, random);
  const shown: Hidden[] = spec.segments.map((s, i) => (i === spec.hidden ? null : s));
  return makeQuestion({
    id: `g2b57sg-${index}`,
    prompt: `${spec.segments.join(' + ')}`,
    answer: String(spec.answer),
    options: numberOptions(spec.answer, [spec.answer + 1, spec.answer - 1, spec.answer + 10, spec.total + 1, Math.max(...spec.segments)], random, { min: 1, max: 60 }),
    payload: {
      promptKey: `${PREFIX}.segments.${spec.hidden === -1 ? 'promptTotal' : 'promptPart'}`,
      visual: { kind: 'path', segments: shown, total: spec.hidden === -1 ? null : spec.total },
      response: responseFor(difficulty),
      optionMode: 'text',
      entryUnit: 'cm',
      explainKey: `${PREFIX}.segments.explain.${spec.hidden === -1 ? 'total' : 'part'}`,
    },
    grade: sameNumber(spec.answer),
  });
};

// --- marking a segment of a given length ----------------------------------------------------------------------

export interface DrawSpec {
  kind: 'end' | 'start';
  length: number;
  /** `end`: where the segment starts; `start`: where it ends. */
  mark: number;
  max: number;
  answer: number;
}

export function generateDraw(difficulty: B57Difficulty, random: RandomSource): DrawSpec {
  if (difficulty === 'hard') {
    const length = randomIn(random, 3, 10);
    const mark = randomIn(random, length + 1, 20);
    return { kind: 'start', length, mark, max: 20, answer: mark - length };
  }
  const length = randomIn(random, 3, difficulty === 'basic' ? 8 : 7);
  const from = difficulty === 'basic' ? 0 : randomIn(random, 1, 12 - length - 1);
  return { kind: 'end', length, mark: from, max: 12, answer: from + length };
}

const drawQuestion = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generateDraw(difficulty, random);
  const labelEvery = spec.max > 12 ? 2 : 1;
  const visual = spec.kind === 'end' ? { kind: 'ruler' as const, from: spec.mark, to: null, max: spec.max, labelEvery } : { kind: 'ruler' as const, from: null, to: spec.mark, max: spec.max, labelEvery };
  return makeQuestion({
    id: `g2b57dr-${index}`,
    prompt: `${spec.kind} ${spec.length}`,
    answer: String(spec.answer),
    options: numberOptions(spec.answer, [spec.length, spec.mark, spec.mark + spec.length + 1, spec.answer + 1, spec.answer - 1], random, { min: 0, max: spec.max }),
    payload: {
      promptKey: `${PREFIX}.drawSegment.${spec.kind === 'end' ? (spec.mark === 0 ? 'promptFromZero' : 'promptEnd') : 'promptStart'}`,
      promptParams: { length: spec.length, mark: spec.mark },
      visual,
      response: responseFor(difficulty),
      optionMode: 'text',
      explainKey: `${PREFIX}.drawSegment.explain.${spec.kind}`,
    },
    grade: sameNumber(spec.answer),
  });
};

// --- setting the hands -------------------------------------------------------------------------------------------

const clockText = (hour: number, minute: number) => `${hour}:${String(minute).padStart(2, '0')}`;

/** Four clock times (12-hour clock, `h:mm`) with the right one among them; the others are classic slips. */
export function clockChoices(hour: number, minute: number, random: RandomSource): string[] {
  const answer = clockText(hour, minute);
  const nextHour = hour === 12 ? 1 : hour + 1;
  const prevHour = hour === 1 ? 12 : hour - 1;
  const otherMinute = minute === 0 ? 30 : minute === 30 ? 0 : minute === 15 ? 45 : 15;
  const swapped = swappedHands({ hour, minute });
  const candidates = [clockText(nextHour, minute), clockText(prevHour, minute), clockText(hour, otherMinute), swapped ? clockText(swapped.hour, swapped.minute) : '', clockText(nextHour, otherMinute), clockText(prevHour, otherMinute)].filter((c) => c !== '');
  return shuffled([answer, ...pickTextDistractors(answer, candidates, (value) => value === answer)], random);
}

export interface HandsSpec {
  hour: number;
  minute: number;
  options: string[];
}

export function generateHands(difficulty: B57Difficulty, random: RandomSource): HandsSpec {
  const minutes = difficulty === 'basic' ? [0] : difficulty === 'intermediate' ? [0, 30] : [0, 15, 30, 45];
  const hour = randomIn(random, 1, 12);
  const minute = pick(random, minutes);
  return { hour, minute, options: clockChoices(hour, minute, random) };
}

const handsQuestion = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generateHands(difficulty, random);
  const answer = clockText(spec.hour, spec.minute);
  const promptKey = spec.minute === 0 ? 'promptWhole' : spec.minute === 30 ? 'promptHalf' : 'promptDigital';
  return makeQuestion({
    id: `g2b57sh-${index}`,
    prompt: answer,
    answer,
    options: spec.options,
    payload: {
      promptKey: `${PREFIX}.setHands.${promptKey}`,
      promptParams: { h: spec.hour, time: answer },
      visual: { kind: 'none' },
      response: 'choice',
      optionMode: 'clock',
      explainKey: `${PREFIX}.setHands.explain.${spec.minute === 30 ? 'half' : 'hands'}`,
    },
  });
};

// --- the 24-hour clock ---------------------------------------------------------------------------------------------------

export type DayPart = 'morning' | 'noon' | 'afternoon' | 'evening' | 'night';
export const DAY_PARTS: DayPart[] = ['morning', 'noon', 'afternoon', 'evening', 'night'];

/** Hours (24-hour) that are clearly inside a part of the day; the borderline hours (6, 11, 14, 17, 22) are never asked. */
export const DAY_PART_HOURS: Record<DayPart, number[]> = {
  morning: [7, 8, 9, 10],
  noon: [12, 13],
  afternoon: [15, 16],
  evening: [18, 19, 20, 21],
  night: [23, 0, 1, 2, 3],
};

export const partOfHour = (hour24: number): DayPart => DAY_PARTS.find((part) => DAY_PART_HOURS[part].includes(hour24))!;
const hour12 = (hour24: number) => (hour24 % 12 === 0 ? 12 : hour24 % 12);
/** `h:mm|part` is a time said on a 12-hour clock with its part of the day. */
const dayTime = (hour24: number, minute: number) => `${clockText(hour12(hour24), minute)}|${partOfHour(hour24)}`;

export interface Clock24Spec {
  kind: 'to24' | 'from24' | 'face';
  hour24: number;
  minute: number;
  answer: string;
  options: string[];
}

export function generateClock24(difficulty: B57Difficulty, random: RandomSource): Clock24Spec {
  const kind: Clock24Spec['kind'] = difficulty === 'basic' ? 'to24' : difficulty === 'intermediate' ? pick(random, ['to24', 'from24'] as const) : pick(random, ['face', 'from24'] as const);
  const parts: readonly DayPart[] = difficulty === 'basic' ? ['afternoon', 'evening'] : DAY_PARTS;
  const part = pick(random, parts);
  const hour24 = pick(random, DAY_PART_HOURS[part]);
  const minute = difficulty === 'basic' ? 0 : pick(random, [0, 30]);
  if (kind === 'to24') {
    const answer = time24(hour24, minute);
    const h12 = hour12(hour24);
    const candidates = [time24(h12, minute), time24((hour24 + 12) % 24, minute), time24((hour24 + 1) % 24, minute), time24((hour24 + 23) % 24, minute), time24((h12 + 12) % 24, minute)];
    return { kind, hour24, minute, answer, options: textOptions(answer, candidates, (value) => value === answer, random) };
  }
  if (kind === 'from24') {
    const answer = dayTime(hour24, minute);
    const h12 = hour12(hour24);
    const candidates = DAY_PARTS.filter((p) => p !== partOfHour(hour24)).map((p) => `${clockText(h12, minute)}|${p}`);
    return { kind, hour24, minute, answer, options: textOptions(answer, candidates, (value) => value === answer, random) };
  }
  return { kind, hour24, minute, answer: clockText(hour12(hour24), minute), options: clockChoices(hour12(hour24), minute, random) };
}

const clock24Question = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generateClock24(difficulty, random);
  const base = { id: `g2b57c24-${index}`, answer: spec.answer, options: spec.options };
  if (spec.kind === 'to24') {
    const h12 = hour12(spec.hour24);
    const part = partOfHour(spec.hour24);
    return makeQuestion({
      ...base,
      prompt: `${h12} ${part}`,
      payload: { promptKey: `${PREFIX}.clock24.promptTo24`, promptParams: { time: `part:${clockText(h12, spec.minute)}|${part}` }, visual: { kind: 'none' }, response: 'choice', optionMode: 'text', explainKey: `${PREFIX}.clock24.explain.to24` },
    });
  }
  if (spec.kind === 'from24') {
    return makeQuestion({
      ...base,
      prompt: time24(spec.hour24, spec.minute),
      payload: { promptKey: `${PREFIX}.clock24.promptFrom24`, visual: { kind: 'digital', hour: spec.hour24, minute: spec.minute }, response: 'choice', optionMode: 'dayTime', explainKey: `${PREFIX}.clock24.explain.from24` },
    });
  }
  return makeQuestion({
    ...base,
    prompt: time24(spec.hour24, spec.minute),
    payload: { promptKey: `${PREFIX}.clock24.promptFace`, visual: { kind: 'digital', hour: spec.hour24, minute: spec.minute }, response: 'choice', optionMode: 'clock', explainKey: `${PREFIX}.clock24.explain.face` },
  });
};

// --- parts of the day -----------------------------------------------------------------------------------------------------

export interface DayPartsSpec {
  kind: 'part' | 'which';
  hour24: number;
  minute: number;
  part: DayPart;
  answer: string;
  options: string[];
}

export function generateDayParts(difficulty: B57Difficulty, random: RandomSource): DayPartsSpec {
  const part = pick(random, DAY_PARTS);
  const hour24 = pick(random, DAY_PART_HOURS[part]);
  const minute = difficulty === 'basic' ? 0 : pick(random, [0, 30]);
  if (difficulty !== 'hard') {
    const wrong = shuffled(DAY_PARTS.filter((p) => p !== part), random).slice(0, 3);
    return { kind: 'part', hour24, minute, part, answer: part, options: shuffled([part, ...wrong], random) };
  }
  const answer = time24(hour24, minute);
  const others = shuffled(
    DAY_PARTS.filter((p) => p !== part),
    random,
  ).slice(0, 3);
  const options = shuffled([answer, ...others.map((p) => time24(pick(random, DAY_PART_HOURS[p]), pick(random, [0, 30])))], random);
  return { kind: 'which', hour24, minute, part, answer, options };
}

const dayPartsQuestion = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generateDayParts(difficulty, random);
  if (spec.kind === 'part') {
    return makeQuestion({
      id: `g2b57dp-${index}`,
      prompt: time24(spec.hour24, spec.minute),
      answer: spec.answer,
      options: spec.options,
      payload: { promptKey: `${PREFIX}.dayParts.promptPart`, visual: { kind: 'digital', hour: spec.hour24, minute: spec.minute }, response: 'choice', optionMode: 'key', optionKeyPrefix: `${PREFIX}.dayPart`, explainKey: `${PREFIX}.dayParts.explain` },
    });
  }
  return makeQuestion({
    id: `g2b57dp-${index}`,
    prompt: `${spec.part}`,
    answer: spec.answer,
    options: spec.options,
    payload: { promptKey: `${PREFIX}.dayParts.promptWhich`, promptParams: { part: `i18n:${PREFIX}.dayPart.${spec.part}` }, visual: { kind: 'none' }, response: 'choice', optionMode: 'text', explainKey: `${PREFIX}.dayParts.explain` },
  });
};

// --- how many hours passed, what time will it be --------------------------------------------------------------------------------

export interface ElapsedSpec {
  kind: 'duration' | 'later';
  start: { hour: number; minute: number };
  end: { hour: number; minute: number };
  /** The elapsed time in hours (steps of 0.5). */
  hours: number;
  answer: string;
  options: string[];
}

const addHours = (time: { hour: number; minute: number }, hours: number) => {
  const total = time.hour * 60 + time.minute + hours * 60;
  return { hour: Math.floor(total / 60), minute: total % 60 };
};

export function generateElapsed(difficulty: B57Difficulty, random: RandomSource): ElapsedSpec {
  const kind: ElapsedSpec['kind'] = difficulty === 'basic' ? 'duration' : difficulty === 'intermediate' ? 'duration' : pick(random, ['duration', 'later'] as const);
  const halves = difficulty !== 'basic';
  const hours = difficulty === 'basic' ? randomIn(random, 1, 6) : kind === 'later' ? pick(random, [1.5, 2.5, 3.5]) : randomIn(random, 1, difficulty === 'intermediate' ? 5 : 8) + (random() < 0.5 && halves ? 0.5 : 0);
  const startMinute = halves ? pick(random, [0, 30]) : 0;
  const startHour = randomIn(random, difficulty === 'hard' ? 6 : 7, difficulty === 'hard' ? 14 : 12);
  const start = { hour: startHour, minute: startMinute };
  const end = addHours(start, hours);
  if (kind === 'later') {
    const answer = time24(end.hour, end.minute);
    const candidates = [time24(end.hour + 1, end.minute), time24(end.hour - 1, end.minute), time24(end.hour, end.minute === 0 ? 30 : 0), time24(start.hour + Math.floor(hours), start.minute), time24(end.hour + 2, end.minute)];
    return { kind, start, end, hours, answer, options: textOptions(answer, candidates, (value) => value === answer, random) };
  }
  const candidates = [hours + 1, hours - 1, hours + 0.5, hours - 0.5, Math.floor(hours) + (hours % 1 === 0 ? 0.5 : 0)].filter((d) => d > 0).map(String);
  return { kind, start, end, hours, answer: String(hours), options: textOptions(String(hours), candidates, (value) => value === String(hours), random) };
}

export function durationParts(hours: number): { key: string; n: number } {
  const whole = Math.floor(hours);
  const half = hours % 1 !== 0;
  if (whole === 0) return { key: 'half', n: 0 };
  if (whole === 1) return { key: half ? 'h1half' : 'h1', n: 1 };
  if (whole === 2) return { key: half ? 'h2half' : 'h2', n: 2 };
  return { key: half ? 'hNhalf' : 'hN', n: whole };
}

const elapsedQuestion = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generateElapsed(difficulty, random);
  if (spec.kind === 'duration') {
    return makeQuestion({
      id: `g2b57el-${index}`,
      prompt: `${time24(spec.start.hour, spec.start.minute)} - ${time24(spec.end.hour, spec.end.minute)}`,
      answer: spec.answer,
      options: spec.options,
      payload: { promptKey: `${PREFIX}.elapsed.promptDuration`, visual: { kind: 'digitalPair', start: spec.start, end: spec.end }, response: 'choice', optionMode: 'duration', explainKey: `${PREFIX}.elapsed.explain.duration` },
    });
  }
  return makeQuestion({
    id: `g2b57el-${index}`,
    prompt: `${time24(spec.start.hour, spec.start.minute)} + ${spec.hours}`,
    answer: spec.answer,
    options: spec.options,
    payload: { promptKey: `${PREFIX}.elapsed.promptLater`, promptParams: { d: `dur:${spec.hours}` }, visual: { kind: 'digital', hour: spec.start.hour, minute: spec.start.minute }, response: 'choice', optionMode: 'text', explainKey: `${PREFIX}.elapsed.explain.later` },
  });
};

// --- the order of events ------------------------------------------------------------------------------------------------------

export const EVENT_KEYS = ['breakfast', 'school', 'lunch', 'homework', 'dinner', 'sleep'];
const EVENT_HOURS = [7, 8, 13, 16, 19, 21];

export interface EventOrderSpec {
  ask: 'first' | 'last' | 'after';
  events: { key: string; hour: number; minute: number }[];
  /** `after`: the event that the question is about. */
  anchor: string | null;
  answer: string;
  options: string[];
  face: boolean;
}

export function generateEventOrder(difficulty: B57Difficulty, random: RandomSource): EventOrderSpec {
  const count = difficulty === 'basic' ? 3 : difficulty === 'intermediate' ? 4 : 5;
  const startIndex = randomIn(random, 0, EVENT_KEYS.length - count);
  const events = EVENT_KEYS.slice(startIndex, startIndex + count).map((key, i) => ({ key, hour: EVENT_HOURS[startIndex + i], minute: difficulty === 'basic' ? 0 : pick(random, [0, 30]) }));
  const ask = difficulty === 'basic' ? pick(random, ['first', 'last'] as const) : pick(random, ['first', 'last', 'after'] as const);
  let anchor: string | null = null;
  let answer: string;
  let options = events.map((e) => e.key);
  if (ask === 'first') answer = events[0].key;
  else if (ask === 'last') answer = events[count - 1].key;
  else {
    const at = randomIn(random, 0, count - 2);
    anchor = events[at].key;
    answer = events[at + 1].key;
    options = options.filter((key) => key !== anchor);
  }
  const chosen = options.length > 4 ? [answer, ...shuffled(options.filter((key) => key !== answer), random).slice(0, 3)] : options;
  return { ask, events, anchor, answer, options: shuffled(chosen, random), face: difficulty === 'basic' };
}

const eventOrderQuestion = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generateEventOrder(difficulty, random);
  return makeQuestion({
    id: `g2b57ev-${index}`,
    prompt: `${spec.ask} ${spec.anchor ?? ''}`,
    answer: spec.answer,
    options: spec.options,
    payload: {
      promptKey: `${PREFIX}.eventOrder.${spec.ask === 'after' ? 'promptAfter' : spec.ask === 'first' ? 'promptFirst' : 'promptLast'}`,
      promptParams: spec.anchor ? { event: `i18n:${PREFIX}.event.${spec.anchor}` } : undefined,
      visual: { kind: 'events', face: spec.face, items: shuffled(spec.events, random) },
      response: 'choice',
      optionMode: 'key',
      optionKeyPrefix: `${PREFIX}.event`,
      explainKey: `${PREFIX}.eventOrder.explain`,
    },
  });
};

export const MEASURES_BUILDERS: Record<MeasuresSkillId, B57Builder> = {
  g2b57RulerOffset: builderFor(rulerQuestion),
  g2b57LengthOrder: builderFor(lengthOrderQuestion),
  g2b57Segments: builderFor(segmentsQuestion),
  g2b57DrawSegment: builderFor(drawQuestion),
  g2b57SetHands: builderFor(handsQuestion),
  g2b57Clock24: builderFor(clock24Question),
  g2b57DayParts: builderFor(dayPartsQuestion),
  g2b57Elapsed: builderFor(elapsedQuestion),
  g2b57EventOrder: builderFor(eventOrderQuestion),
};

const NAMES: Record<MeasuresSkillId, string> = {
  g2b57RulerOffset: 'rulerOffset',
  g2b57LengthOrder: 'lengthOrder',
  g2b57Segments: 'segments',
  g2b57DrawSegment: 'drawSegment',
  g2b57SetHands: 'setHands',
  g2b57Clock24: 'clock24',
  g2b57DayParts: 'dayParts',
  g2b57Elapsed: 'elapsed',
  g2b57EventOrder: 'eventOrder',
};

export const measuresActivities = MEASURES_SKILL_IDS.map((id) => createB57Activity(id, `${PREFIX}.${NAMES[id]}`, MEASURES_BUILDERS[id]));
