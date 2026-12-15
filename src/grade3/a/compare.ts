import { blocksOf } from '../../grade2/a/common';
import { builderFor, createG3Activity, makeQuestion, pick, randomInt, shuffledOptions, type G3Builder, type RandomSource } from './common';
import { drawNumber, expandedParts, placesOf, rangeOf, signOf } from './numbers';
import type { G3Difficulty, G3Payload, Scale } from './types';

/**
 * C03 / C07 - comparing and ordering: < = >, the largest / smallest of three, putting three numbers in order, and
 * a number written in expanded form against a number.
 */

export type CompareKind = 'sign' | 'expanded' | 'largest' | 'smallest' | 'order';

export interface CompareSpec {
  kind: CompareKind;
  scale: Scale;
  numbers: number[];
  leftParts?: number[];
  answer: string;
}

function permutation(n: number, random: RandomSource): number {
  const digits = String(n).split('');
  for (let attempt = 0; attempt < 20; attempt += 1) {
    for (let i = digits.length - 1; i > 0; i -= 1) {
      const j = randomInt(random, 0, i);
      [digits[i], digits[j]] = [digits[j], digits[i]];
    }
    const candidate = Number(digits.join(''));
    if (digits[0] !== '0' && candidate !== n) return candidate;
  }
  return n;
}

/** A partner that shares the top digits (so the comparison reaches a lower place), shares all digits, or is the same. */
function partnerOf(a: number, scale: Scale, difficulty: G3Difficulty, random: RandomSource): number {
  const { min, max } = rangeOf(scale, difficulty);
  const places = placesOf(scale);
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const mode = randomInt(random, 0, 5);
    let candidate: number;
    if (mode <= 1) {
      const keep = 10 ** randomInt(random, 1, places - 1);
      candidate = Math.floor(a / keep) * keep + randomInt(random, 0, keep - 1);
    } else if (mode === 2) candidate = permutation(a, random);
    else if (mode === 3) candidate = a;
    else candidate = randomInt(random, min, max);
    if (candidate < min || candidate > max) continue;
    if (difficulty === 'basic' && String(candidate).includes('0')) continue;
    return candidate;
  }
  return a;
}

export function generateCompare(scale: Scale, difficulty: G3Difficulty, random: RandomSource): CompareSpec {
  const kind: CompareKind =
    difficulty === 'basic' ? pick(random, ['sign', 'sign', 'largest', 'smallest'] as const) : difficulty === 'intermediate' ? pick(random, ['sign', 'order', 'largest', 'smallest', 'expanded'] as const) : pick(random, ['sign', 'expanded', 'order', 'order', 'largest'] as const);
  if (kind === 'largest' || kind === 'smallest' || kind === 'order') {
    const set = new Set<number>();
    const base = drawNumber(scale, difficulty, random);
    set.add(base);
    for (let attempt = 0; attempt < 200 && set.size < 3; attempt += 1) set.add(random() < 0.6 ? partnerOf(base, scale, difficulty, random) : drawNumber(scale, difficulty, random));
    while (set.size < 3) set.add(drawNumber(scale, difficulty, random));
    const numbers = [...set];
    const sorted = [...numbers].sort((x, y) => x - y);
    const answer = kind === 'largest' ? String(sorted[2]) : kind === 'smallest' ? String(sorted[0]) : sorted.join(' < ');
    return { kind, scale, numbers: random() < 0.5 ? numbers : [...numbers].reverse(), answer };
  }
  const a = drawNumber(scale, difficulty, random, { below: kind === 'expanded' });
  const b = partnerOf(a, scale, difficulty, random);
  if (kind === 'expanded') {
    const parts = expandedParts(a);
    if (parts.length >= 2) return { kind, scale, numbers: [a, b], leftParts: parts, answer: signOf(a, b) };
  }
  return { kind: 'sign', scale, numbers: [a, b], answer: signOf(a, b) };
}

export function assertSoundCompare(spec: CompareSpec, difficulty: G3Difficulty): void {
  const { min, max } = rangeOf(spec.scale, difficulty);
  if (spec.numbers.some((value) => value < min || value > max)) throw new Error('compare: outside the level range');
  if (spec.kind === 'sign' || spec.kind === 'expanded') {
    if (spec.answer !== signOf(spec.numbers[0], spec.numbers[1])) throw new Error('compare: wrong sign');
    if (spec.kind === 'expanded' && spec.leftParts!.reduce((sum, part) => sum + part, 0) !== spec.numbers[0]) throw new Error('compare: left side does not add up');
    return;
  }
  if (new Set(spec.numbers).size !== 3) throw new Error('compare: three different numbers');
  const sorted = [...spec.numbers].sort((x, y) => x - y);
  const expected = spec.kind === 'largest' ? String(sorted[2]) : spec.kind === 'smallest' ? String(sorted[0]) : sorted.join(' < ');
  if (spec.answer !== expected) throw new Error('compare: wrong answer');
}

/** Three wrong orders for the "put in order" question: every other arrangement, nearest slips first. */
export function wrongOrders(numbers: number[]): string[] {
  const sorted = [...numbers].sort((x, y) => x - y);
  const [a, b, c] = sorted;
  return [[a, c, b], [b, a, c], [c, b, a], [b, c, a], [c, a, b]].map((order) => order.join(' < '));
}

export function compareBuilder(scale: Scale): G3Builder {
  const prefix = 'grade3A.numbers.prompt';
  return builderFor((difficulty, random, index) => {
    const spec = generateCompare(scale, difficulty, random);
    assertSoundCompare(spec, difficulty);
    if (spec.kind === 'largest' || spec.kind === 'smallest') {
      return makeQuestion({
        id: `g3c${scale}-${index}`,
        prompt: `${spec.kind} ${spec.numbers.join(' ')}`,
        answer: spec.answer,
        options: shuffledOptions(spec.answer, spec.numbers.map(String).filter((value) => value !== spec.answer), random),
        payload: { promptKey: `${prefix}.${spec.kind}`, visual: { kind: 'none' }, response: 'choice', optionStyle: 'text', explainKey: 'grade3A.numbers.explain.leftFirst' },
      });
    }
    if (spec.kind === 'order') {
      return makeQuestion({
        id: `g3c${scale}-${index}`,
        prompt: `order ${spec.numbers.join(' ')}`,
        answer: spec.answer,
        options: shuffledOptions(spec.answer, wrongOrders(spec.numbers).slice(0, 3), random),
        payload: { promptKey: `${prefix}.order`, math: spec.numbers.join(' , '), visual: { kind: 'none' }, response: 'choice', optionStyle: 'order', explainKey: 'grade3A.numbers.explain.leftFirst' },
      });
    }
    const [a, b] = spec.numbers;
    const left = spec.kind === 'expanded' ? spec.leftParts!.join(' + ') : String(a);
    const visual: G3Payload['visual'] = scale === 1000 && difficulty === 'basic' && a < 1000 && b < 1000 ? { kind: 'blockPair', a: blocksOf(a), b: blocksOf(b) } : { kind: 'none' };
    return makeQuestion({
      id: `g3c${scale}-${index}`,
      prompt: `${left} ? ${b}`,
      answer: spec.answer,
      options: ['<', '=', '>'],
      payload: { promptKey: `${prefix}.sign`, math: `${left} ? ${b}`, visual, response: 'choice', optionStyle: 'sign', explainKey: 'grade3A.numbers.explain.leftFirst' },
    });
  });
}

export const COMPARE_SKILLS = { 1000: 'g3Compare1000', 10000: 'g3Compare10000' } as const;
export const compareActivities = ([1000, 10000] as const).map((scale) => createG3Activity(COMPARE_SKILLS[scale], `grade3A.numbers${scale}.skills.${COMPARE_SKILLS[scale]}`, compareBuilder(scale)));
