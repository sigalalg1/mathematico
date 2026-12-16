import type { TrainingQuestion } from '../../types/training';
import { builderFor, choiceQuestion, createBooksActivity, numberQuestion, makeQuestion, parseWholeNumber, pick, randomInt, shuffle, type RandomSource } from './common';
import type { BBar, BPayload, BUnit } from './types';

/**
 * Length measurement (books 2-3): direct comparison, indirect comparison through a strip, non-standard units,
 * centimetres with a ruler. Every drawing is built from the numbers below; the answer is computed from the same numbers.
 */

const LETTERS = ['a', 'b', 'c'] as const;

function barsMax(bars: BBar[]): number {
  return Math.max(...bars.map((bar) => bar.offset + bar.len)) + 1;
}

/** Direct comparison of strips. */
export const compareBuilder = builderFor((difficulty, random, index) => {
  const id = `g1bLenCompare-${index}`;
  if (difficulty === 'basic') {
    const la = randomInt(random, 3, 10);
    let lb = randomInt(random, 3, 10);
    while (Math.abs(la - lb) < 2) lb = randomInt(random, 3, 10);
    const bars: BBar[] = [
      { id: 'a', len: la, offset: 0, tilt: 0 },
      { id: 'b', len: lb, offset: 0, tilt: 0 },
    ];
    const longer = random() < 0.5;
    const answer = longer === la > lb ? 'a' : 'b';
    return choiceQuestion({
      id,
      prompt: longer ? 'longer' : 'shorter',
      answer,
      wrong: [answer === 'a' ? 'b' : 'a'],
      random,
      payload: {
        promptKey: longer ? 'grade1Books.length.prompt.longer' : 'grade1Books.length.prompt.shorter',
        visual: { kind: 'bars', bars, max: barsMax(bars) },
        optionStyle: 'word',
        explainKey: 'grade1Books.length.explain.alignEnd',
      },
    });
  }
  if (difficulty === 'intermediate') {
    const equal = random() < 0.25;
    const long = randomInt(random, 5, 10);
    const short = equal ? long : randomInt(random, 3, long - 1);
    // The shorter strip starts further right, so its end can stick out: the child must compare lengths, not ends.
    const shortOffset = randomInt(random, 1, 3);
    const longOffset = randomInt(random, 0, 1);
    const longIsA = random() < 0.5;
    const bars: BBar[] = [
      { id: 'a', len: longIsA ? long : short, offset: longIsA ? longOffset : shortOffset, tilt: 0 },
      { id: 'b', len: longIsA ? short : long, offset: longIsA ? shortOffset : longOffset, tilt: 0 },
    ];
    const longer = random() < 0.5;
    const answer = equal ? 'equal' : longer === longIsA ? 'a' : 'b';
    const others = ['a', 'b', 'equal'].filter((option) => option !== answer);
    return choiceQuestion({
      id,
      prompt: longer ? 'longer' : 'shorter',
      answer,
      wrong: others,
      random,
      payload: {
        promptKey: longer ? 'grade1Books.length.prompt.longer' : 'grade1Books.length.prompt.shorter',
        visual: { kind: 'bars', bars, max: barsMax(bars) },
        optionStyle: 'word',
        explainKey: 'grade1Books.length.explain.alignEnd',
      },
    });
  }
  const lens = shuffle([3, 4, 5, 6, 7, 8, 9, 10, 11], random).slice(0, 3);
  const bars: BBar[] = lens.map((len, position) => ({ id: LETTERS[position], len, offset: randomInt(random, 0, 3), tilt: randomInt(random, -10, 10) }));
  const longest = random() < 0.5;
  const target = [...bars].sort((x, y) => (longest ? y.len - x.len : x.len - y.len))[0].id;
  return choiceQuestion({
    id,
    prompt: longest ? 'longest' : 'shortest',
    answer: target,
    wrong: LETTERS.filter((letter) => letter !== target),
    random,
    payload: {
      promptKey: longest ? 'grade1Books.length.prompt.longest' : 'grade1Books.length.prompt.shortest',
      visual: { kind: 'bars', bars, max: barsMax(bars) },
      optionStyle: 'word',
      explainKey: 'grade1Books.length.explain.alignEnd',
    },
  });
});

function viaQuestion(id: string, minDiff: number, random: RandomSource): TrainingQuestion<BPayload> {
  const lenA = randomInt(random, 3, 10);
  let lenB = randomInt(random, 3, 10);
  while (Math.abs(lenA - lenB) < minDiff) lenB = randomInt(random, 3, 10);
  const answer = lenA > lenB ? 'a' : 'b';
  return choiceQuestion({
    id,
    prompt: 'via',
    answer,
    wrong: [answer === 'a' ? 'b' : 'a'],
    random,
    payload: {
      promptKey: 'grade1Books.length.prompt.via',
      visual: { kind: 'via', lenA, lenB, tiltB: pick(random, [-8, 8]), max: 11 },
      optionStyle: 'word',
      explainKey: 'grade1Books.length.explain.viaStrip',
    },
  });
}

function fitQuestion(id: string, random: RandomSource): TrainingQuestion<BPayload> {
  const gap = randomInt(random, 4, 10);
  const fits = random() < 0.5;
  const stick = fits ? randomInt(random, Math.max(2, gap - 3), gap - 1) : randomInt(random, gap + 1, Math.min(11, gap + 3));
  return choiceQuestion({
    id,
    prompt: 'fit',
    answer: fits ? 'yes' : 'no',
    wrong: [fits ? 'no' : 'yes'],
    random,
    keepOrder: true,
    payload: {
      promptKey: 'grade1Books.length.prompt.fit',
      visual: { kind: 'fit', gap, stick, max: 12 },
      optionStyle: 'word',
      explainKey: 'grade1Books.length.explain.fit',
    },
  });
}

/** Indirect comparison. */
export const indirectBuilder = builderFor((difficulty, random, index) => {
  const id = `g1bLenIndirect-${index}`;
  if (difficulty === 'basic') return viaQuestion(id, 2, random);
  if (difficulty === 'intermediate') return viaQuestion(id, 1, random);
  return random() < 0.5 ? viaQuestion(id, 1, random) : fitQuestion(id, random);
});

const UNITS: BUnit[] = ['clip', 'cube', 'step'];

/** Non-standard units: count the units along a strip, compare two strips measured with the same unit. */
export const unitsBuilder = builderFor((difficulty, random, index) => {
  const id = `g1bLenUnits-${index}`;
  const unit = pick(random, UNITS);
  const unitParams = { unit: `i18n:grade1Books.length.unit.${unit}` };
  if (difficulty === 'basic') {
    const n = randomInt(random, 2, 10);
    return numberQuestion({
      id,
      prompt: String(n),
      answer: n,
      slips: [n - 1, n + 1, n + 2, n - 2],
      range: { min: 1, max: 12 },
      random,
      payload: {
        promptKey: 'grade1Books.length.prompt.countUnits',
        promptParams: unitParams,
        visual: { kind: 'units', rows: [{ id: 'a', units: n }], unit },
        explainKey: 'grade1Books.length.explain.countUnits',
      },
    });
  }
  const ua = randomInt(random, 3, intermediateMax(difficulty));
  let ub = randomInt(random, 3, intermediateMax(difficulty));
  while (ua === ub) ub = randomInt(random, 3, intermediateMax(difficulty));
  const visual = { kind: 'units' as const, rows: [{ id: 'a', units: ua }, { id: 'b', units: ub }], unit };
  if (difficulty === 'intermediate') {
    const longer = random() < 0.5;
    const answer = longer === ua > ub ? 'a' : 'b';
    return choiceQuestion({
      id,
      prompt: longer ? 'longer' : 'shorter',
      answer,
      wrong: [answer === 'a' ? 'b' : 'a'],
      random,
      payload: {
        promptKey: longer ? 'grade1Books.length.prompt.longer' : 'grade1Books.length.prompt.shorter',
        visual,
        optionStyle: 'word',
        explainKey: 'grade1Books.length.explain.sameUnit',
      },
    });
  }
  const diff = Math.abs(ua - ub);
  return numberQuestion({
    id,
    prompt: String(diff),
    answer: diff,
    slips: [diff + 1, diff - 1, ua, ub],
    range: { min: 1, max: 14 },
    random,
    payload: {
      promptKey: 'grade1Books.length.prompt.howManyMore',
      promptParams: unitParams,
      visual,
      explainKey: 'grade1Books.length.explain.sameUnit',
    },
  });
});

function intermediateMax(difficulty: string): number {
  return difficulty === 'hard' ? 14 : 12;
}

/** Centimetres with a ruler: read the length of a crayon. */
export const cmBuilder = builderFor((difficulty, random, index) => {
  const id = `g1bLenCm-${index}`;
  const max = difficulty === 'basic' ? 10 : 15;
  const from = difficulty === 'hard' ? randomInt(random, 1, 5) : 0;
  const len = difficulty === 'basic' ? randomInt(random, 2, 10) : difficulty === 'intermediate' ? randomInt(random, 3, 15) : randomInt(random, 3, Math.min(10, max - from));
  const to = from + len;
  return numberQuestion({
    id,
    prompt: String(len),
    answer: len,
    slips: from > 0 ? [to, len + 1, len - 1, from] : [len + 1, len - 1, len + 2, len - 2],
    range: { min: 1, max: 15 },
    random,
    payload: {
      promptKey: 'grade1Books.length.prompt.readCm',
      visual: { kind: 'ruler', max, from, to },
      explainKey: from > 0 ? 'grade1Books.length.explain.cmFromMark' : 'grade1Books.length.explain.cmFromZero',
    },
  });
});

/** Centimetres with a ruler: move the flag to the right mark. */
export const rulerMarkBuilder = builderFor((difficulty, random, index) => {
  const id = `g1bRulerMark-${index}`;
  const max = difficulty === 'basic' ? 10 : 15;
  const from = difficulty === 'hard' ? randomInt(random, 1, 5) : 0;
  const len = difficulty === 'basic' ? randomInt(random, 1, 10) : difficulty === 'intermediate' ? randomInt(random, 1, 15) : randomInt(random, 2, Math.min(10, max - from));
  const target = from + len;
  return makeQuestion({
    id,
    prompt: String(target),
    answer: String(target),
    options: [String(target)],
    grade: (value) => parseWholeNumber(value) === target,
    payload: {
      promptKey: from > 0 ? 'grade1Books.length.prompt.markEnd' : 'grade1Books.length.prompt.markCm',
      promptParams: from > 0 ? { from, n: len } : { n: target },
      visual: { kind: 'rulerMark', max, from },
      response: 'rulerStep',
      optionStyle: 'text',
      explainKey: from > 0 ? 'grade1Books.length.explain.markEnd' : 'grade1Books.length.explain.markCm',
    },
  });
});

export const lenCompareActivity = createBooksActivity('g1bLenCompare', 'grade1Books.length.skills.g1bLenCompare', compareBuilder);
export const lenIndirectActivity = createBooksActivity('g1bLenIndirect', 'grade1Books.length.skills.g1bLenIndirect', indirectBuilder);
export const lenUnitsActivity = createBooksActivity('g1bLenUnits', 'grade1Books.length.skills.g1bLenUnits', unitsBuilder);
export const lenCmActivity = createBooksActivity('g1bLenCm', 'grade1Books.length.skills.g1bLenCm', cmBuilder);
export const rulerMarkActivity = createBooksActivity('g1bRulerMark', 'grade1Books.length.skills.g1bRulerMark', rulerMarkBuilder);

export const lengthActivities = [lenCompareActivity, lenIndirectActivity, lenUnitsActivity, lenCmActivity, rulerMarkActivity];
