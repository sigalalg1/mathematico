import { ALL_SHAPES, builderFor, choiceQuestion, createBooksActivity, dist, distinctShapes, pick, randomInt, shuffle, type RandomSource } from './common';
import type { BDirection, BGridStep, BShape, Pt } from './types';

/**
 * Place and direction words (book 2 pp. 144-150, book 3 pp. 134-139): above / below / beside, left / right,
 * nearest / farthest and following directions on a grid. Practice questions with simple drawings.
 */

function otherShapes(answer: BShape, pool: readonly BShape[], random: RandomSource, howMany = 3): BShape[] {
  return shuffle(pool.filter((shape) => shape !== answer), random).slice(0, howMany);
}

/** Above / below / beside: a ball and a box, then neighbours on shelves. */
export const placeBuilder = builderFor((difficulty, random, index) => {
  const id = `g1bPlace-${index}`;
  if (difficulty === 'basic') {
    const where = pick(random, ['above', 'below', 'beside'] as const);
    return choiceQuestion({
      id,
      prompt: where,
      answer: where,
      wrong: ['above', 'below', 'beside'].filter((word) => word !== where),
      random,
      keepOrder: true,
      payload: {
        promptKey: 'grade1Books.place.prompt.ball',
        visual: { kind: 'placeBox', where, side: pick(random, ['left', 'right'] as const) },
        optionStyle: 'word',
        explainKey: 'grade1Books.place.explain.ball',
      },
    });
  }
  const cols = 3;
  const rows = difficulty === 'intermediate' ? 2 : 3;
  const shapes = distinctShapes(random, 6);
  const askAbove = random() < 0.5;
  let cells: (BShape | null)[] = shapes;
  let candidates: number[] = [];
  for (let attempt = 0; attempt < 100 && candidates.length === 0; attempt += 1) {
    if (rows === 2) cells = shapes;
    else {
      const spots = shuffle(Array.from({ length: cols * rows }, (_, i) => i), random).slice(0, 6);
      cells = Array.from({ length: cols * rows }, () => null);
      spots.forEach((spot, i) => {
        cells[spot] = shapes[i];
      });
    }
    candidates = [];
    cells.forEach((shape, cell) => {
      if (!shape) return;
      const neighbour = askAbove ? cell - cols : cell + cols;
      if (neighbour >= 0 && neighbour < cells.length && cells[neighbour]) candidates.push(cell);
    });
  }
  const focus = pick(random, candidates);
  const answer = cells[askAbove ? focus - cols : focus + cols] as BShape;
  return choiceQuestion({
    id,
    prompt: askAbove ? 'above' : 'below',
    answer,
    wrong: otherShapes(answer, shapes.filter((shape) => shape !== cells[focus]), random),
    random,
    payload: {
      promptKey: askAbove ? 'grade1Books.place.prompt.whatAbove' : 'grade1Books.place.prompt.whatBelow',
      visual: { kind: 'shelf', cols, rows, cells, focus },
      optionStyle: 'shape',
      explainKey: 'grade1Books.place.explain.shelf',
    },
  });
});

/** Left and right in a row of shapes. */
export const leftRightBuilder = builderFor((difficulty, random, index) => {
  const id = `g1bLeftRight-${index}`;
  const size = difficulty === 'basic' ? 3 : 5;
  const items = distinctShapes(random, size);
  if (difficulty !== 'hard') {
    const askRight = random() < 0.5;
    const focus = askRight ? randomInt(random, 0, size - 2) : randomInt(random, 1, size - 1);
    const answer = items[askRight ? focus + 1 : focus - 1];
    return choiceQuestion({
      id,
      prompt: askRight ? 'right' : 'left',
      answer,
      wrong: otherShapes(answer, items.filter((shape) => shape !== items[focus]), random, size > 3 ? 3 : 1).concat(size > 3 ? [] : otherShapes(answer, ALL_SHAPES.filter((shape) => !items.includes(shape)), random, 2)),
      random,
      payload: {
        promptKey: askRight ? 'grade1Books.place.prompt.whatRight' : 'grade1Books.place.prompt.whatLeft',
        visual: { kind: 'row', items, focus, second: null },
        optionStyle: 'shape',
        explainKey: 'grade1Books.place.explain.row',
      },
    });
  }
  const [first, second] = shuffle(Array.from({ length: size }, (_, i) => i), random);
  const answer = first > second ? 'right' : 'left';
  return choiceQuestion({
    id,
    prompt: answer,
    answer,
    wrong: [answer === 'right' ? 'left' : 'right'],
    random,
    keepOrder: true,
    payload: {
      promptKey: 'grade1Books.place.prompt.firstWhere',
      visual: { kind: 'row', items, focus: first, second },
      optionStyle: 'word',
      explainKey: 'grade1Books.place.explain.rowTwo',
    },
  });
});

const VIEW = { w: 340, h: 200 };

function lineLayout(random: RandomSource, count: number): { ref: Pt; items: Pt[] } {
  const xs = shuffle([95, 150, 205, 260, 315].slice(0, count), random);
  return { ref: { x: 30, y: 100 }, items: xs.map((x) => ({ x, y: 100 })) };
}

function scatterLayout(random: RandomSource, count: number): { ref: Pt; items: Pt[] } {
  const ref = { x: VIEW.w / 2, y: VIEW.h / 2 };
  for (let attempt = 0; attempt < 4000; attempt += 1) {
    const items: Pt[] = [];
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const radius = 45 + random() * 100;
      items.push({ x: Math.round(ref.x + radius * Math.cos(angle)), y: Math.round(ref.y + radius * Math.sin(angle) * 0.75) });
    }
    if (items.some((p) => p.x < 24 || p.x > VIEW.w - 24 || p.y < 24 || p.y > VIEW.h - 24)) continue;
    const distances = items.map((p) => dist(p, ref)).sort((x, y) => x - y);
    if (distances.some((d, i) => i > 0 && d - distances[i - 1] < 20)) continue;
    if (items.some((p, i) => items.some((q, j) => j > i && dist(p, q) < 40))) continue;
    return { ref, items };
  }
  return lineLayout(random, count);
}

/** Nearest and farthest from a flag. */
export const nearFarBuilder = builderFor((difficulty, random, index) => {
  const id = `g1bNearFar-${index}`;
  const count = difficulty === 'basic' ? 3 : difficulty === 'intermediate' ? 4 : 5;
  const layout = difficulty === 'basic' ? lineLayout(random, count) : scatterLayout(random, count);
  const shapes = distinctShapes(random, count);
  const items = layout.items.map((at, i) => ({ shape: shapes[i], at }));
  const nearest = difficulty === 'basic' ? true : random() < 0.5;
  const ordered = [...items].sort((x, y) => dist(x.at, layout.ref) - dist(y.at, layout.ref));
  const answer = (nearest ? ordered[0] : ordered[ordered.length - 1]).shape;
  const wrongPool = items.map((item) => item.shape);
  return choiceQuestion({
    id,
    prompt: nearest ? 'nearest' : 'farthest',
    answer,
    wrong: shuffle(wrongPool.filter((shape) => shape !== answer), random).slice(0, 3).concat(count < 4 ? otherShapes(answer, ALL_SHAPES.filter((shape) => !wrongPool.includes(shape)), random, 4 - count) : []),
    random,
    payload: {
      promptKey: nearest ? 'grade1Books.place.prompt.nearest' : 'grade1Books.place.prompt.farthest',
      visual: { kind: 'nearFar', ref: layout.ref, items },
      optionStyle: 'shape',
      explainKey: 'grade1Books.place.explain.nearFar',
    },
  });
});

const DELTA: Record<BDirection, { dc: number; dr: number }> = {
  up: { dc: 0, dr: -1 },
  down: { dc: 0, dr: 1 },
  left: { dc: -1, dr: 0 },
  right: { dc: 1, dr: 0 },
};

/** Follow the steps from the start square and pick what is found there. */
export const gridPathBuilder = builderFor((difficulty, random, index) => {
  const id = `g1bGridPath-${index}`;
  const cols = difficulty === 'basic' ? 3 : difficulty === 'intermediate' ? 4 : 5;
  const rows = difficulty === 'hard' ? 4 : difficulty === 'intermediate' ? 4 : 3;
  const stepCount = difficulty === 'basic' ? randomInt(random, 1, 2) : difficulty === 'intermediate' ? randomInt(random, 2, 3) : randomInt(random, 3, 4);
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const start = { c: randomInt(random, 0, cols - 1), r: randomInt(random, 0, rows - 1) };
    let at = { ...start };
    const steps: BGridStep[] = [];
    let ok = true;
    for (let s = 0; s < stepCount && ok; s += 1) {
      const options = (['up', 'down', 'left', 'right'] as const).filter((dir) => dir !== steps[steps.length - 1]?.dir);
      const feasible = options.flatMap((dir) => [1, 2].filter((n) => {
        const c = at.c + DELTA[dir].dc * n;
        const r = at.r + DELTA[dir].dr * n;
        return c >= 0 && c < cols && r >= 0 && r < rows;
      }).map((n) => ({ dir, n })));
      if (feasible.length === 0) {
        ok = false;
        break;
      }
      const step = pick(random, feasible);
      steps.push(step);
      at = { c: at.c + DELTA[step.dir].dc * step.n, r: at.r + DELTA[step.dir].dr * step.n };
    }
    if (!ok || (at.c === start.c && at.r === start.r)) continue;
    const free: { c: number; r: number }[] = [];
    for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) if (!(c === start.c && r === start.r) && !(c === at.c && r === at.r)) free.push({ c, r });
    const shapes = distinctShapes(random, 4);
    const spots = shuffle(free, random).slice(0, 3);
    const answer = shapes[0];
    const items = [{ shape: answer, c: at.c, r: at.r }, ...spots.map((spot, i) => ({ shape: shapes[i + 1], ...spot }))];
    return choiceQuestion({
      id,
      prompt: steps.map((step) => `${step.dir}${step.n}`).join(' '),
      answer,
      wrong: shapes.slice(1),
      random,
      payload: {
        promptKey: 'grade1Books.place.prompt.gridPath',
        visual: { kind: 'gridPath', cols, rows, start, items, steps },
        optionStyle: 'shape',
        explainKey: 'grade1Books.place.explain.gridPath',
      },
    });
  }
  throw new Error('grade1Books: could not lay out a grid path');
});

/** The end square of a path, for the tests. */
export function endOfPath(start: { c: number; r: number }, steps: readonly BGridStep[]): { c: number; r: number } {
  return steps.reduce((at, step) => ({ c: at.c + DELTA[step.dir].dc * step.n, r: at.r + DELTA[step.dir].dr * step.n }), start);
}

export const placeActivity = createBooksActivity('g1bPlace', 'grade1Books.place.skills.g1bPlace', placeBuilder);
export const leftRightActivity = createBooksActivity('g1bLeftRight', 'grade1Books.place.skills.g1bLeftRight', leftRightBuilder);
export const nearFarActivity = createBooksActivity('g1bNearFar', 'grade1Books.place.skills.g1bNearFar', nearFarBuilder);
export const gridPathActivity = createBooksActivity('g1bGridPath', 'grade1Books.place.skills.g1bGridPath', gridPathBuilder);

export const placeActivities = [placeActivity, leftRightActivity, nearFarActivity, gridPathActivity];
