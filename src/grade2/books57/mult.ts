import type { TrainingQuestion } from '../../types/training';
import type { RandomSource } from '../../utils/random';
import { B57_PREFIX, builderFor, createB57Activity, makeQuestion, numberOptions, pick, randomIn, responseFor, sameNumber, type B57Builder } from './common';
import type { B57Difficulty, B57Payload } from './types';

/**
 * Book 6, chapter "multiplication situations" (pp. 5-16: is it equal groups, fix a
 * situation to fit the rule) and the rectangular array of pp. 37-47 with two exercises
 * for the same arrangement (B-6-01, 6-03). Practice questions only.
 */

export type MultSkillId = 'g2b57EqualGroups' | 'g2b57Array';
export const MULT_SKILL_IDS: MultSkillId[] = ['g2b57EqualGroups', 'g2b57Array'];
const PREFIX = `${B57_PREFIX}.mult`;
const LETTERS = ['a', 'b', 'c', 'd'];

type Container = 'car' | 'shelf' | 'box';
const CONTAINERS: Container[] = ['car', 'shelf', 'box'];

const allEqual = (groups: number[]) => groups.every((g) => g === groups[0]);

/** A group list with the given size that is not equal groups: one group differs. */
function unevenGroups(random: RandomSource, count: number, size: number, offByOne: boolean): number[] {
  const groups = Array.from({ length: count }, () => size);
  const at = randomIn(random, 0, count - 1);
  const delta = offByOne ? pick(random, [-1, 1]) : pick(random, [-2, 2, -1, 1]);
  const next = Math.max(1, size + delta);
  groups[at] = next === size ? size + 1 : next;
  if (allEqual(groups)) groups[at] = size + 1;
  return groups;
}

export interface EqualGroupsSpec {
  kind: 'yesNo' | 'pickSet' | 'fix';
  container: Container;
  groups: number[];
  sets: { letter: string; groups: number[] }[];
  answer: string;
}

export function generateEqualGroups(difficulty: B57Difficulty, random: RandomSource): EqualGroupsSpec {
  const container = pick(random, CONTAINERS);
  const kinds: EqualGroupsSpec['kind'][] = difficulty === 'basic' ? ['yesNo', 'pickSet'] : difficulty === 'intermediate' ? ['yesNo', 'pickSet'] : ['fix', 'yesNo'];
  const kind = pick(random, kinds);
  const size = randomIn(random, 2, difficulty === 'basic' ? 4 : 6);
  const count = randomIn(random, 3, difficulty === 'basic' ? 4 : 5);
  const offByOne = difficulty !== 'basic';
  if (kind === 'yesNo') {
    const equal = random() < 0.5;
    const groups = equal ? Array.from({ length: count }, () => size) : unevenGroups(random, count, size, offByOne);
    return { kind, container, groups, sets: [], answer: equal ? 'yes' : 'no' };
  }
  if (kind === 'fix') {
    const groups = unevenGroups(random, count, size, true);
    return { kind, container, groups, sets: [], answer: String(size) };
  }
  const rightIndex = randomIn(random, 0, 3);
  const sets = LETTERS.map((letter, i) => {
    const n = randomIn(random, 3, 4);
    const s = randomIn(random, 2, 5);
    return { letter, groups: i === rightIndex ? Array.from({ length: n }, () => s) : unevenGroups(random, n, s, offByOne) };
  });
  return { kind, container, groups: [], sets, answer: LETTERS[rightIndex] };
}

const equalGroupsQuestion = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generateEqualGroups(difficulty, random);
  const params = { c: `i18n:${PREFIX}.container.${spec.container}` };
  const base = { id: `g2b57eg-${index}`, answer: spec.answer };
  if (spec.kind === 'yesNo') {
    return makeQuestion({
      ...base,
      prompt: `equal groups ${spec.groups.join(',')}`,
      options: ['yes', 'no'],
      payload: { promptKey: `${PREFIX}.equalGroups.promptYesNo`, promptParams: params, visual: { kind: 'groups', container: spec.container, groups: spec.groups }, response: 'choice', optionMode: 'term', explainKey: `${PREFIX}.equalGroups.explain.yesNo` },
    });
  }
  if (spec.kind === 'fix') {
    const size = Number(spec.answer);
    return makeQuestion({
      ...base,
      prompt: `fix ${spec.groups.join(',')}`,
      options: numberOptions(size, [size + 1, size - 1, Math.max(...spec.groups), Math.min(...spec.groups)], random, { min: 1, max: 12 }),
      payload: { promptKey: `${PREFIX}.equalGroups.promptFix`, promptParams: params, visual: { kind: 'groups', container: spec.container, groups: spec.groups }, response: 'entry', optionMode: 'text', explainKey: `${PREFIX}.equalGroups.explain.fix` },
      grade: sameNumber(size),
    });
  }
  return makeQuestion({
    ...base,
    prompt: `pick ${spec.sets.map((s) => s.groups.join('')).join(' ')}`,
    options: LETTERS,
    payload: { promptKey: `${PREFIX}.equalGroups.promptPick`, promptParams: params, visual: { kind: 'groupSets', container: spec.container, sets: spec.sets }, response: 'choice', optionMode: 'letter', explainKey: `${PREFIX}.equalGroups.explain.pick` },
  });
};

// --- rectangular arrangements -------------------------------------------------------------------------------

export interface ArraySpec {
  kind: 'total' | 'perRow' | 'second';
  rows: number;
  cols: number;
  answer: number;
}

export function generateArray(difficulty: B57Difficulty, random: RandomSource): ArraySpec {
  const rows = randomIn(random, 2, difficulty === 'basic' ? 4 : 6);
  let cols = randomIn(random, 2, difficulty === 'basic' ? 5 : 6);
  if (rows === cols) cols = cols === 6 ? 5 : cols + 1;
  const kind: ArraySpec['kind'] = difficulty === 'basic' ? 'total' : difficulty === 'intermediate' ? pick(random, ['total', 'perRow'] as const) : 'second';
  return { kind, rows, cols, answer: kind === 'total' ? rows * cols : cols };
}

const arrayQuestion = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generateArray(difficulty, random);
  const total = spec.rows * spec.cols;
  const base = { id: `g2b57ar-${index}`, answer: String(spec.answer), grade: sameNumber(spec.answer), prompt: `${spec.rows} x ${spec.cols}` };
  const visual = { kind: 'array' as const, rows: spec.rows, cols: spec.cols };
  const slips = [spec.rows + spec.cols, total + spec.rows, total - spec.cols, spec.rows, spec.cols];
  if (spec.kind === 'total') {
    return makeQuestion({
      ...base,
      options: numberOptions(spec.answer, slips, random, { min: 1, max: 40 }),
      payload: { promptKey: `${PREFIX}.array.promptTotal`, promptParams: { rows: spec.rows, cols: spec.cols }, math: `${spec.rows} × ${spec.cols} = ?`, visual, response: responseFor(difficulty), optionMode: 'text', explainKey: `${PREFIX}.array.explain.total` },
    });
  }
  if (spec.kind === 'perRow') {
    return makeQuestion({
      ...base,
      options: numberOptions(spec.answer, [spec.rows, total, spec.cols + 1, spec.cols - 1], random, { min: 1, max: 12 }),
      payload: { promptKey: `${PREFIX}.array.promptPerRow`, promptParams: { rows: spec.rows, total }, math: `${spec.rows} × ? = ${total}`, visual, response: 'choice', optionMode: 'text', explainKey: `${PREFIX}.array.explain.perRow` },
    });
  }
  return makeQuestion({
    ...base,
    options: numberOptions(spec.answer, [spec.rows, total, spec.cols + 1, spec.cols - 1], random, { min: 1, max: 12 }),
    payload: { promptKey: `${PREFIX}.array.promptSecond`, math: `${spec.rows} × ${spec.cols} = ${total}\n? × ${spec.rows} = ${total}`, visual, response: 'entry', optionMode: 'text', explainKey: `${PREFIX}.array.explain.second` },
  });
};

export const MULT_BUILDERS: Record<MultSkillId, B57Builder> = {
  g2b57EqualGroups: builderFor(equalGroupsQuestion),
  g2b57Array: builderFor(arrayQuestion),
};

const NAMES: Record<MultSkillId, string> = { g2b57EqualGroups: 'equalGroups', g2b57Array: 'array' };

export const multActivities = MULT_SKILL_IDS.map((id) => createB57Activity(id, `${PREFIX}.${NAMES[id]}`, MULT_BUILDERS[id]));
