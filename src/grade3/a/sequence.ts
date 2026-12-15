import { builderFor, createG3Activity, numericQuestion, pick, randomInt, type G3Builder, type RandomSource } from './common';
import { rangeOf } from './numbers';
import type { G3Difficulty, Scale } from './types';

/**
 * C03 / C07 - number sequences: a number missing from a run (counting by 1, 10, 100, 1,000 ..., up or down, over a
 * hundred or a thousand) and the number before / after / between.
 */

export type SeqKind = 'blank' | 'after' | 'before' | 'between';

export interface SeqSpec {
  kind: SeqKind;
  scale: Scale;
  /** Signed: negative counts down. */
  step: number;
  terms: number[];
  blank: number;
  given: number;
  answer: number;
}

function stepsFor(scale: Scale, difficulty: G3Difficulty): number[] {
  if (scale === 1000) return difficulty === 'basic' ? [1, 10] : difficulty === 'intermediate' ? [1, 10, 100] : [2, 5, 20, 25, 50, 100, 10, 1];
  return difficulty === 'basic' ? [100, 1000] : difficulty === 'intermediate' ? [10, 100, 1000] : [1, 10, 50, 500, 250, 100, 1000];
}

/** The size of the next place up: counting across it is the interesting case (198, 199, 200). */
function boundaryOf(step: number, scale: Scale): number {
  return step === 1 ? (scale === 1000 ? 100 : 1000) : step * 10;
}

export function generateSeq(scale: Scale, difficulty: G3Difficulty, random: RandomSource): SeqSpec {
  const { min, max } = rangeOf(scale, difficulty);
  if (difficulty === 'hard' && random() < 0.35) {
    const kind = pick(random, ['after', 'before', 'between'] as const);
    const lo = kind === 'after' ? min : min + 1;
    const hi = kind === 'before' ? max : max - 1;
    const special = (scale === 1000 ? [199, 200, 299, 300, 499, 500, 899, 900, 999, 1000] : [1999, 2000, 4999, 5000, 5999, 6000, 9099, 9100, 9999, 10000]).filter((value) => value >= lo && value <= hi);
    const n = random() < 0.5 ? pick(random, special) : randomInt(random, lo, hi);
    const answer = kind === 'after' ? n + 1 : kind === 'before' ? n - 1 : n;
    return { kind, scale, step: 1, terms: [], blank: -1, given: kind === 'between' ? n - 1 : n, answer };
  }
  const step = pick(random, stepsFor(scale, difficulty));
  const descending = difficulty !== 'basic' && random() < (difficulty === 'hard' ? 0.5 : 0.25);
  const span = step * 4;
  const align = step === 1 || step === 2 || step === 250 || step === 25 ? 1 : step;
  let start: number | null = null;
  const boundary = boundaryOf(step, scale);
  if (difficulty !== 'basic' && step <= 100 && boundary <= scale && random() < 0.5) {
    const crossing = Math.ceil((min + span + 1) / boundary) * boundary + boundary * randomInt(random, 0, Math.max(0, Math.floor((max - min) / boundary) - 3));
    const candidate = crossing - step * randomInt(random, 1, 3);
    if (candidate >= min && candidate + span <= max) start = candidate;
  }
  if (start === null) {
    const lowest = Math.ceil(min / align) * align;
    const highest = Math.floor((max - span) / align) * align;
    start = lowest + randomInt(random, 0, Math.floor((highest - lowest) / align)) * align;
  }
  const ascending = Array.from({ length: 5 }, (_, i) => (start as number) + step * i);
  const terms = descending ? [...ascending].reverse() : ascending;
  const blank = randomInt(random, 0, 4);
  return { kind: 'blank', scale, step: descending ? -step : step, terms, blank, given: 0, answer: terms[blank] };
}

export function assertSoundSeq(spec: SeqSpec, difficulty: G3Difficulty): void {
  const { min, max } = rangeOf(spec.scale, difficulty);
  if (spec.kind !== 'blank') {
    if (spec.answer < min || spec.answer > max) throw new Error('seq: neighbour outside the range');
    return;
  }
  for (let i = 1; i < spec.terms.length; i += 1) if (spec.terms[i] - spec.terms[i - 1] !== spec.step) throw new Error('seq: not an arithmetic sequence');
  if (spec.terms.some((term) => term < min || term > max)) throw new Error('seq: term outside the level range');
  if (spec.terms[spec.blank] !== spec.answer) throw new Error('seq: wrong answer');
}

export function seqBuilder(scale: Scale): G3Builder {
  const prefix = 'grade3A.numbers.prompt';
  return builderFor((difficulty, random, index) => {
    const spec = generateSeq(scale, difficulty, random);
    assertSoundSeq(spec, difficulty);
    const { min } = rangeOf(scale, difficulty);
    const range = { min: Math.max(0, min - 10), max: scale };
    if (spec.kind !== 'blank') {
      return numericQuestion({
        id: `g3s${scale}-${index}`,
        prompt: `${spec.kind} ${spec.given}`,
        answer: spec.answer,
        wrong: [spec.answer + 1, spec.answer - 1, spec.answer + 10, spec.answer - 10, spec.answer + 100, spec.answer - 100],
        range,
        random,
        payload: { promptKey: `${prefix}.${spec.kind}`, promptParams: { n: spec.given, m: spec.given + 2 }, visual: { kind: 'none' }, explainKey: 'grade3A.numbers.explain.neighbour' },
      });
    }
    const step = Math.abs(spec.step);
    const direction = Math.sign(spec.step);
    return numericQuestion({
      id: `g3s${scale}-${index}`,
      prompt: spec.terms.map((term, position) => (position === spec.blank ? '?' : String(term))).join(', '),
      answer: spec.answer,
      wrong: [spec.answer + step, spec.answer - step, spec.answer + 10 * direction, spec.answer - 10, spec.answer + 1, spec.answer - 1, spec.answer + 100, spec.answer - 100, spec.answer + 2 * step * direction],
      range,
      random,
      payload: {
        promptKey: `${prefix}.seq`,
        visual: { kind: 'sequence', terms: spec.terms.map((term, position) => (position === spec.blank ? null : term)) },
        explainKey: direction > 0 ? 'grade3A.numbers.explain.seqUp' : 'grade3A.numbers.explain.seqDown',
        explainParams: { step },
      },
    });
  });
}

export const SEQ_SKILLS = { 1000: 'g3Seq1000', 10000: 'g3Seq10000' } as const;
export const seqActivities = ([1000, 10000] as const).map((scale) => createG3Activity(SEQ_SKILLS[scale], `grade3A.numbers${scale}.skills.${SEQ_SKILLS[scale]}`, seqBuilder(scale)));
