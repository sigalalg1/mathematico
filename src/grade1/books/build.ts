import { builderFor, choiceQuestion, createBooksActivity, makeQuestion, randomInt, shuffle } from './common';

/**
 * Build-the-representation tasks that can be graded automatically (book 1 pp. 45-49, book 3 pp. 22-24, book 4 pp. 22-25):
 * place counters on ten-frames, move counters to make ten, pick the right "quick drawing" (a rectangle is ten).
 */

/** The state the child leaves on the ten-frames, as `first,second`. */
export function frameAnswer(total: number): string {
  return total <= 10 ? `${total},0` : `10,${total - 10}`;
}

/** Place N counters on ten-frames, filling the first frame before the second. */
export const tenFrameBuilder = builderFor((difficulty, random, index) => {
  const id = `g1bTenFrame-${index}`;
  let total: number;
  let math: string | undefined;
  if (difficulty === 'basic') total = randomInt(random, 1, 10);
  else if (difficulty === 'intermediate') total = randomInt(random, 11, 15);
  else {
    const a = randomInt(random, 5, 9);
    const b = randomInt(random, Math.max(3, 11 - a), 9);
    total = a + b;
    math = `${a} + ${b}`;
  }
  const expected = frameAnswer(total);
  const frames = total <= 10 && difficulty === 'basic' ? 1 : 2;
  return makeQuestion({
    id,
    prompt: String(total),
    answer: expected,
    options: [expected],
    grade: (value) => value === expected,
    payload: {
      promptKey: math ? 'grade1Books.build.prompt.placeSum' : 'grade1Books.build.prompt.placeN',
      promptParams: { n: total },
      math: math ?? String(total),
      visual: { kind: 'frames', frames, mode: 'build', start: [0, 0] },
      response: 'frames',
      optionStyle: 'text',
      explainKey: 'grade1Books.build.explain.fillFirst',
    },
  });
});

/** Move counters from the second frame to the first until the first holds ten. */
export const makeTenBuilder = builderFor((difficulty, random, index) => {
  const id = `g1bMakeTen-${index}`;
  const [aMin, aMax, bMax] = difficulty === 'basic' ? [8, 9, 5] : difficulty === 'intermediate' ? [6, 9, 9] : [4, 7, 9];
  const a = randomInt(random, aMin, aMax);
  const b = randomInt(random, Math.max(2, 11 - a), bMax);
  const expected = `10,${a + b - 10}`;
  return makeQuestion({
    id,
    prompt: `${a}+${b}`,
    answer: expected,
    options: [expected],
    grade: (value) => value === expected,
    payload: {
      promptKey: 'grade1Books.build.prompt.makeTen',
      math: `${a} + ${b}`,
      visual: { kind: 'frames', frames: 2, mode: 'make', start: [a, b] },
      response: 'frames',
      optionStyle: 'text',
      explainKey: 'grade1Books.build.explain.makeTen',
    },
  });
});

interface Drawing {
  rects: number;
  dots: number;
  more: number | null;
}

function drawingKey(drawing: Drawing): string {
  return `${drawing.rects}:${drawing.dots}${drawing.more === null ? '' : `+${drawing.more}`}`;
}

function uniqueDrawings(drawings: Drawing[]): Drawing[] {
  return [...new Map(drawings.map((drawing) => [drawingKey(drawing), drawing])).values()];
}

/** Parses `rects:dots` or `rects:dots+more`; used by the view and the tests. */
export function parseDrawing(option: string): Drawing | null {
  const match = /^(\d):(\d+)(?:\+(\d+))?$/.exec(option);
  return match ? { rects: Number(match[1]), dots: Number(match[2]), more: match[3] === undefined ? null : Number(match[3]) } : null;
}

/** The number a drawing stands for (a rectangle is ten). */
export function drawingValue(drawing: Drawing): number {
  return drawing.rects * 10 + drawing.dots + (drawing.more ?? 0);
}

/** Quick drawing: a rectangle for ten and circles for the ones. */
export const quickDrawBuilder = builderFor((difficulty, random, index) => {
  const id = `g1bQuickDraw-${index}`;
  if (difficulty !== 'hard') {
    const total = difficulty === 'basic' ? randomInt(random, 11, 19) : randomInt(random, 11, 20);
    const answer: Drawing = total === 20 ? { rects: 2, dots: 0, more: null } : { rects: 1, dots: total - 10, more: null };
    const ones = total - 10;
    const pool: Drawing[] = [
      { rects: 1, dots: ones + 1, more: null },
      { rects: 1, dots: ones - 1, more: null },
      { rects: 0, dots: ones, more: null },
      { rects: 1, dots: total, more: null },
      { rects: 2, dots: ones, more: null },
      { rects: 1, dots: 0, more: null },
      { rects: 1, dots: 9, more: null },
    ].filter((drawing) => drawing.dots >= 0 && drawing.dots <= 20 && drawingValue(drawing) !== total && drawingValue(drawing) <= 30);
    const wrong = shuffle(uniqueDrawings(pool), random).slice(0, 3).map(drawingKey);
    return choiceQuestion({
      id,
      prompt: String(total),
      answer: drawingKey(answer),
      wrong,
      random,
      payload: {
        promptKey: 'grade1Books.build.prompt.quickDraw',
        math: String(total),
        visual: { kind: 'none' },
        optionStyle: 'drawing',
        explainKey: 'grade1Books.build.explain.quickDraw',
      },
    });
  }
  const first = randomInt(random, 11, 18);
  const second = randomInt(random, 1, Math.min(9, 20 - first));
  const ones = first - 10;
  const answer: Drawing = { rects: 1, dots: ones, more: second };
  const pool: Drawing[] = [
    { rects: 1, dots: second, more: ones },
    { rects: 1, dots: ones, more: second + 1 },
    { rects: 1, dots: ones + 1, more: second },
    { rects: 1, dots: ones, more: second - 1 },
    { rects: 0, dots: ones, more: second },
  ].filter((drawing) => (drawing.more === null || drawing.more >= 1) && drawing.dots >= 1 && drawingKey(drawing) !== drawingKey(answer));
  const wrong = shuffle(uniqueDrawings(pool), random).slice(0, 3).map(drawingKey);
  return choiceQuestion({
    id,
    prompt: `${first}+${second}`,
    answer: drawingKey(answer),
    wrong,
    random,
    payload: {
      promptKey: 'grade1Books.build.prompt.quickDrawSum',
      math: `${first} + ${second}`,
      visual: { kind: 'none' },
      optionStyle: 'drawing',
      explainKey: 'grade1Books.build.explain.quickDrawSum',
    },
  });
});

export const tenFrameActivity = createBooksActivity('g1bTenFrame', 'grade1Books.build.skills.g1bTenFrame', tenFrameBuilder);
export const makeTenActivity = createBooksActivity('g1bMakeTen', 'grade1Books.build.skills.g1bMakeTen', makeTenBuilder);
export const quickDrawActivity = createBooksActivity('g1bQuickDraw', 'grade1Books.build.skills.g1bQuickDraw', quickDrawBuilder);

export const buildActivities = [tenFrameActivity, makeTenActivity, quickDrawActivity];
