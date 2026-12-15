import { builderFor, createG3Activity, entryOr, makeQuestion, numericQuestion, pick, randomInt, shuffledOptions, type G3Builder, type RandomSource } from './common';
import { fmtRange } from './format';
import type { G3Difficulty, Scale } from './types';

/**
 * C03 / C07 - the number line: read the marked number, and between which two hundreds / thousands a number lies.
 * A line is a segment of ten equal steps; the labelled ends and the step tell the child where the mark is.
 */

export interface LineSegment {
  lo: number;
  hi: number;
  /** The size of one of the ten steps. */
  unit: number;
}

export interface LineSpec {
  kind: 'read' | 'between';
  scale: Scale;
  segment: LineSegment;
  marker: number;
  answer: string;
}

function segmentFor(scale: Scale, difficulty: G3Difficulty, random: RandomSource): LineSegment {
  if (scale === 1000) {
    if (difficulty === 'basic') {
      const lo = randomInt(random, 0, 9) * 100;
      return { lo, hi: lo + 100, unit: 10 };
    }
    if (difficulty === 'intermediate') return { lo: 0, hi: 1000, unit: 100 };
    const lo = pick(random, [0, 100, 200, 300, 400, 500]);
    return { lo, hi: lo + 500, unit: 50 };
  }
  if (difficulty === 'basic') {
    const lo = randomInt(random, 0, 9) * 1000;
    return { lo, hi: lo + 1000, unit: 100 };
  }
  if (difficulty === 'intermediate') return { lo: 0, hi: 10000, unit: 1000 };
  const lo = pick(random, [0, 1000, 2000, 3000, 4000, 5000]);
  return { lo, hi: lo + 5000, unit: 500 };
}

export function generateLine(scale: Scale, difficulty: G3Difficulty, random: RandomSource): LineSpec {
  const segment = segmentFor(scale, difficulty, random);
  const kind = difficulty === 'basic' ? 'read' : pick(random, ['read', 'read', 'between'] as const);
  if (kind === 'between') {
    // a number with a non-zero remainder, asked against the whole hundreds (1,000 scale) or thousands (10,000 scale)
    const block = scale === 1000 ? 100 : 1000;
    for (;;) {
      const n = randomInt(random, block, scale - 1);
      if (n % block === 0) continue;
      const lower = Math.floor(n / block) * block;
      return { kind, scale, segment: { lo: 0, hi: scale, unit: block }, marker: n, answer: fmtRange(lower, lower + block) };
    }
  }
  const marker = segment.lo + segment.unit * randomInt(random, 1, 9);
  return { kind, scale, segment, marker, answer: String(marker) };
}

export function assertSoundLine(spec: LineSpec): void {
  const { segment: s, marker } = spec;
  if (s.hi - s.lo !== s.unit * 10) throw new Error('line: ten steps');
  if (marker <= s.lo || marker >= s.hi) throw new Error('line: marker outside the segment');
  if (spec.kind === 'read' && (marker - s.lo) % s.unit !== 0) throw new Error('line: marker off the ticks');
  if (spec.kind === 'between' && marker % s.unit === 0) throw new Error('line: marker on a boundary');
}

export function lineBuilder(scale: Scale): G3Builder {
  return builderFor((difficulty, random, index) => {
    const spec = generateLine(scale, difficulty, random);
    assertSoundLine(spec);
    const { segment, marker } = spec;
    if (spec.kind === 'between') {
      const block = segment.unit;
      const lower = Math.floor(marker / block) * block;
      const wrongRanges = [lower - block, lower + block, lower - 2 * block, lower + 2 * block].filter((value) => value >= 0 && value + block <= scale).map((value) => fmtRange(value, value + block));
      return makeQuestion({
        id: `g3l${scale}-${index}`,
        prompt: `between ${marker}`,
        answer: spec.answer,
        options: shuffledOptions(spec.answer, wrongRanges.slice(0, 3), random),
        payload: {
          promptKey: `grade3A.numbers.prompt.between${scale === 1000 ? 'Hundreds' : 'Thousands'}`,
          promptParams: { n: marker },
          visual: { kind: 'numberLine', lo: 0, hi: scale, marker, label: 'value', ends: true },
          response: 'choice',
          optionStyle: 'order',
          explainKey: 'grade3A.numbers.explain.between',
        },
      });
    }
    return numericQuestion({
      id: `g3l${scale}-${index}`,
      prompt: `read ${marker}`,
      answer: marker,
      wrong: [marker + segment.unit, marker - segment.unit, marker + 1, marker - 1, segment.lo + (10 - (marker - segment.lo) / segment.unit) * segment.unit, marker + 10 * segment.unit],
      range: { min: segment.lo, max: segment.hi },
      random,
      payload: {
        promptKey: 'grade3A.numbers.prompt.read',
        promptParams: { unit: segment.unit },
        visual: { kind: 'numberLine', lo: segment.lo, hi: segment.hi, marker, label: 'question', ends: true },
        response: entryOr(difficulty, 'hard'),
        explainKey: 'grade3A.numbers.explain.read',
        explainParams: { unit: segment.unit },
      },
    });
  });
}

export const LINE_SKILLS = { 1000: 'g3Line1000', 10000: 'g3Line10000' } as const;
export const lineActivities = ([1000, 10000] as const).map((scale) => createG3Activity(LINE_SKILLS[scale], `grade3A.numbers${scale}.skills.${LINE_SKILLS[scale]}`, lineBuilder(scale)));
