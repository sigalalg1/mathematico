import type { TrainingQuestion } from '../../types/training';
import type { RandomSource } from '../../utils/random';
import { MINUS, PLUS, B57_PREFIX, builderFor, createB57Activity, makeQuestion, numberOptions, pick, randomIn, responseFor, sameNumber, shuffled, type B57Builder } from './common';
import type { B57Difficulty, B57Payload, Hidden } from './types';

/**
 * Book 5, chapters "addition and subtraction to 20" (pp. 3-66): the whole-and-parts
 * template (B-5-01, 5-06, 5-15), the difference template and the subtraction terms
 * (B-5-02), bridging through ten (B-5-05), the addition table with headers 5-8 and
 * 8-10 and related exercises (B-5-05, 5-18) and an even number as two equal parts (B-5-04).
 */

export type FactsSkillId = 'g2b57PartWhole' | 'g2b57DiffTemplate' | 'g2b57SubTerms' | 'g2b57Bridge' | 'g2b57AddTable' | 'g2b57Halves';
export const FACTS_SKILL_IDS: FactsSkillId[] = ['g2b57PartWhole', 'g2b57DiffTemplate', 'g2b57SubTerms', 'g2b57Bridge', 'g2b57AddTable', 'g2b57Halves'];
const PREFIX = `${B57_PREFIX}.facts`;

// --- whole and parts ---------------------------------------------------------------------

export interface PartWholeSpec {
  whole: number;
  parts: number[];
  /** -1 hides the whole, otherwise the index of the hidden part. */
  hidden: number;
  answer: number;
}

/** A whole of 6..20 split into two parts (three at the hard level); one number is hidden. */
export function generatePartWhole(difficulty: B57Difficulty, random: RandomSource): PartWholeSpec {
  const count = difficulty === 'hard' ? 3 : 2;
  const whole = difficulty === 'basic' ? randomIn(random, 6, 15) : randomIn(random, 11, 20);
  const parts: number[] = [];
  let left = whole;
  for (let i = 0; i < count - 1; i += 1) {
    const part = randomIn(random, 1, left - (count - 1 - i));
    parts.push(part);
    left -= part;
  }
  parts.push(left);
  const hidden = random() < (difficulty === 'basic' ? 0.4 : 0.25) ? -1 : randomIn(random, 0, count - 1);
  return { whole, parts, hidden, answer: hidden === -1 ? whole : parts[hidden] };
}

const partWholeQuestion = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generatePartWhole(difficulty, random);
  const shown: Hidden[] = spec.parts.map((part, i) => (i === spec.hidden ? null : part));
  const visualWhole: Hidden = spec.hidden === -1 ? null : spec.whole;
  const others = spec.parts.filter((_, i) => i !== spec.hidden);
  const sumOthers = others.reduce((a, b) => a + b, 0);
  return makeQuestion({
    id: `g2b57pw-${index}`,
    prompt: `${spec.whole} = ${spec.parts.join(' + ')}`,
    answer: String(spec.answer),
    options: numberOptions(spec.answer, spec.hidden === -1 ? [spec.whole - 1, spec.whole + 1, Math.max(...spec.parts)] : [Math.abs(spec.whole - sumOthers) + 1, spec.whole + sumOthers, spec.whole], random, { min: 0, max: 40 }),
    payload: {
      promptKey: `${PREFIX}.partWhole.prompt`,
      visual: { kind: 'partWhole', whole: visualWhole, parts: shown },
      response: responseFor(difficulty),
      optionMode: 'text',
      explainKey: `${PREFIX}.partWhole.explain.${spec.hidden === -1 ? 'whole' : 'part'}`,
    },
    grade: sameNumber(spec.answer),
  });
};

// --- difference template -----------------------------------------------------------------

export interface DiffSpec {
  big: number;
  small: number;
  diff: number;
  /** Which of the three numbers is hidden. */
  unknown: 'diff' | 'small' | 'big';
  answer: number;
}

export function generateDiff(difficulty: B57Difficulty, random: RandomSource): DiffSpec {
  const max = difficulty === 'basic' ? 20 : difficulty === 'intermediate' ? 50 : 100;
  const big = randomIn(random, Math.max(8, Math.floor(max / 3)), max);
  const diff = randomIn(random, 1, Math.min(big - 1, difficulty === 'basic' ? 9 : 40));
  const small = big - diff;
  const unknown: DiffSpec['unknown'] = difficulty === 'basic' ? 'diff' : pick(random, ['diff', 'small', 'big'] as const);
  return { big, small, diff, unknown, answer: unknown === 'diff' ? diff : unknown === 'small' ? small : big };
}

const diffQuestion = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generateDiff(difficulty, random);
  return makeQuestion({
    id: `g2b57df-${index}`,
    prompt: `${spec.big} ${MINUS} ${spec.small} = ${spec.diff}`,
    answer: String(spec.answer),
    options: numberOptions(spec.answer, [spec.big + spec.small, spec.big - spec.small, spec.big, spec.small, spec.diff + 1], random, { min: 0, max: 120 }),
    payload: {
      promptKey: `${PREFIX}.diffTemplate.prompt`,
      visual: { kind: 'difference', big: spec.unknown === 'big' ? null : spec.big, small: spec.unknown === 'small' ? null : spec.small, diff: spec.unknown === 'diff' ? null : spec.diff },
      response: responseFor(difficulty),
      optionMode: 'text',
      explainKey: `${PREFIX}.diffTemplate.explain.${spec.unknown}`,
    },
    grade: sameNumber(spec.answer),
  });
};

// --- subtraction terms and differences ------------------------------------------------------

export type TermName = 'minuend' | 'subtrahend' | 'difference';

export interface SubTermsSpec {
  kind: 'name' | 'withDifference' | 'smallestPair';
  /** `name`: the exercise and the asked term. */
  exercise?: { a: number; b: number; c: number };
  term?: TermName;
  /** `withDifference`: the asked difference. */
  diff?: number;
  /** The options (exercises or pairs) and the right one. */
  choices?: string[];
  answer: string;
  numbers?: number[];
}

export function generateSubTerms(difficulty: B57Difficulty, random: RandomSource): SubTermsSpec {
  if (difficulty === 'basic') {
    for (;;) {
      const a = randomIn(random, 6, 20);
      const b = randomIn(random, 1, a - 1);
      const c = a - b;
      if (new Set([a, b, c]).size < 3) continue;
      const term = pick(random, ['minuend', 'subtrahend', 'difference'] as const);
      return { kind: 'name', exercise: { a, b, c }, term, answer: term };
    }
  }
  if (difficulty === 'intermediate') {
    const diff = randomIn(random, 0, 3);
    const top = randomIn(random, 12, 20);
    const right = `${top} ${MINUS} ${top - diff}`;
    const wrongs = new Set<string>();
    while (wrongs.size < 3) {
      const a = randomIn(random, 8, 20);
      const b = randomIn(random, 0, a);
      if (a - b !== diff) wrongs.add(`${a} ${MINUS} ${b}`);
    }
    return { kind: 'withDifference', diff, choices: [right, ...wrongs], answer: right };
  }
  // hard: four numbers, which two have the smallest difference
  for (;;) {
    const numbers = new Set<number>();
    while (numbers.size < 4) numbers.add(randomIn(random, 20, 99));
    const list = [...numbers];
    const pairs: [number, number][] = [];
    for (let i = 0; i < 4; i += 1) for (let j = i + 1; j < 4; j += 1) pairs.push([list[i], list[j]]);
    const diffs = pairs.map(([x, y]) => Math.abs(x - y));
    const min = Math.min(...diffs);
    if (diffs.filter((d) => d === min).length !== 1) continue;
    const label = ([x, y]: [number, number]) => `${Math.max(x, y)}, ${Math.min(x, y)}`;
    const right = label(pairs[diffs.indexOf(min)]);
    const others = pairs.filter((_, i) => diffs[i] !== min).map(label);
    return { kind: 'smallestPair', numbers: list, choices: [right, ...shuffled(others, random).slice(0, 3)], answer: right };
  }
}

const subTermsQuestion = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generateSubTerms(difficulty, random);
  if (spec.kind === 'name') {
    const { a, b, c } = spec.exercise!;
    const asked = spec.term === 'minuend' ? a : spec.term === 'subtrahend' ? b : c;
    return makeQuestion({
      id: `g2b57st-${index}`,
      prompt: `${a} ${MINUS} ${b} = ${c}`,
      answer: spec.answer,
      options: shuffled(['minuend', 'subtrahend', 'difference'], random),
      payload: {
        promptKey: `${PREFIX}.subTerms.promptName`,
        promptParams: { n: asked },
        math: `${a} ${MINUS} ${b} = ${c}`,
        visual: { kind: 'none' },
        response: 'choice',
        optionMode: 'term',
        explainKey: `${PREFIX}.subTerms.explain.name`,
      },
    });
  }
  if (spec.kind === 'withDifference') {
    return makeQuestion({
      id: `g2b57st-${index}`,
      prompt: `difference ${spec.diff}`,
      answer: spec.answer,
      options: shuffled(spec.choices!, random),
      payload: {
        promptKey: `${PREFIX}.subTerms.promptDiff`,
        promptParams: { n: spec.diff! },
        visual: { kind: 'none' },
        response: 'choice',
        optionMode: 'text',
        explainKey: `${PREFIX}.subTerms.explain.diff`,
      },
    });
  }
  return makeQuestion({
    id: `g2b57st-${index}`,
    prompt: `smallest difference ${spec.numbers!.join(' ')}`,
    answer: spec.answer,
    options: shuffled(spec.choices!, random),
    payload: {
      promptKey: `${PREFIX}.subTerms.promptSmallest`,
      math: spec.numbers!.join(',  '),
      visual: { kind: 'none' },
      response: 'choice',
      optionMode: 'text',
      explainKey: `${PREFIX}.subTerms.explain.smallest`,
    },
  });
};

// --- bridging through ten ---------------------------------------------------------------------

export interface BridgeSpec {
  kind: 'tokens' | 'firstLanding' | 'sum' | 'split' | 'subtract';
  a: number;
  b: number;
  /** The part that completes the ten. */
  toTen: number;
  answer: number;
}

/** a + b with a in 6..9 and a + b over 10; the bridge splits b into the part that makes ten and the rest. */
export function generateBridge(difficulty: B57Difficulty, random: RandomSource): BridgeSpec {
  const kinds: BridgeSpec['kind'][] = difficulty === 'basic' ? ['tokens', 'firstLanding'] : difficulty === 'intermediate' ? ['firstLanding', 'sum', 'split'] : ['sum', 'split', 'subtract'];
  const kind = pick(random, kinds);
  if (kind === 'subtract') {
    const b = randomIn(random, 4, 9);
    const a = randomIn(random, 11, 18);
    const toTen = a - 10;
    if (b <= toTen) return generateBridge(difficulty, random);
    return { kind, a, b, toTen, answer: a - b };
  }
  const a = randomIn(random, difficulty === 'basic' ? 7 : 6, 9);
  const b = randomIn(random, 10 - a + 1, 9);
  const toTen = 10 - a;
  const answer = kind === 'tokens' ? toTen : kind === 'firstLanding' ? 10 : kind === 'split' ? b - toTen : a + b;
  return { kind, a, b, toTen, answer };
}

const bridgeQuestion = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generateBridge(difficulty, random);
  const { a, b, toTen } = spec;
  const rest = b - toTen;
  const base = { id: `g2b57br-${index}`, answer: String(spec.answer), grade: sameNumber(spec.answer) };
  switch (spec.kind) {
    case 'tokens':
      return makeQuestion({
        ...base,
        prompt: `${a} ${PLUS} ${b}: ${toTen}`,
        options: numberOptions(spec.answer, [b, a, toTen + 1, 10], random, { min: 1, max: 10 }),
        payload: { promptKey: `${PREFIX}.bridge.promptTokens`, promptParams: { a, b }, math: `${a} ${PLUS} ${b}`, visual: { kind: 'tenFrames', a, b }, response: 'choice', optionMode: 'text', explainKey: `${PREFIX}.bridge.explain.tokens` },
      });
    case 'firstLanding':
      return makeQuestion({
        ...base,
        prompt: `${a} ${PLUS} ${b}: ten`,
        options: numberOptions(10, [a + b, a + 1, 9, 11], random, { min: 0, max: 20 }),
        payload: {
          promptKey: `${PREFIX}.bridge.promptLanding`,
          math: `${a} ${PLUS} ${b}`,
          visual: { kind: 'jumps', start: a, steps: [{ delta: toTen, to: null }, { delta: rest, to: a + b }] },
          response: responseFor(difficulty),
          optionMode: 'text',
          explainKey: `${PREFIX}.bridge.explain.landing`,
        },
        grade: sameNumber(10),
      });
    case 'sum':
      return makeQuestion({
        ...base,
        prompt: `${a} ${PLUS} ${b}`,
        options: numberOptions(spec.answer, [a + b + 1, a + b - 1, a + b + 10, rest + 10], random, { min: 0, max: 20 }),
        payload: {
          promptKey: `${PREFIX}.bridge.promptSum`,
          math: `${a} ${PLUS} ${b}`,
          visual: { kind: 'jumps', start: a, steps: [{ delta: toTen, to: 10 }, { delta: rest, to: null }] },
          response: responseFor(difficulty),
          optionMode: 'text',
          explainKey: `${PREFIX}.bridge.explain.sum`,
        },
      });
    case 'split':
      return makeQuestion({
        ...base,
        prompt: `${a} ${PLUS} ${b} = ${a} ${PLUS} ${toTen} ${PLUS} ?`,
        options: numberOptions(spec.answer, [b, toTen, rest + 1, rest - 1], random, { min: 0, max: 10 }),
        payload: { promptKey: `${PREFIX}.bridge.promptSplit`, math: `${a} ${PLUS} ${b} = ${a} ${PLUS} ${toTen} ${PLUS} ?`, visual: { kind: 'none' }, response: responseFor(difficulty), optionMode: 'text', explainKey: `${PREFIX}.bridge.explain.split` },
      });
    default:
      return makeQuestion({
        ...base,
        prompt: `${a} ${MINUS} ${b}`,
        options: numberOptions(spec.answer, [a + b, a - b + 1, a - b - 1, b - toTen], random, { min: 0, max: 20 }),
        payload: {
          promptKey: `${PREFIX}.bridge.promptSubtract`,
          math: `${a} ${MINUS} ${b}`,
          visual: { kind: 'jumps', start: a, steps: [{ delta: -toTen, to: 10 }, { delta: -(b - toTen), to: null }] },
          response: responseFor(difficulty),
          optionMode: 'text',
          explainKey: `${PREFIX}.bridge.explain.subtract`,
        },
      });
  }
};

// --- the addition table and related exercises --------------------------------------------------------

export interface AddTableSpec {
  kind: 'cell' | 'header' | 'related';
  cols: number[];
  rows: number[];
  /** `cell`/`header`: the hidden position. */
  hiddenCell?: [number, number];
  hiddenHead?: { axis: 'col' | 'row'; index: number };
  /** `related`: the first pair (a, b) and the step. */
  pair?: [number, number];
  answer: number;
}

export function generateAddTable(difficulty: B57Difficulty, random: RandomSource): AddTableSpec {
  const kind: AddTableSpec['kind'] = difficulty === 'basic' ? 'cell' : difficulty === 'intermediate' ? pick(random, ['cell', 'header'] as const) : pick(random, ['related', 'header'] as const);
  if (kind === 'related') {
    const a = randomIn(random, 9, 12);
    const b = randomIn(random, 3, 6);
    return { kind, cols: [], rows: [], pair: [a, b], answer: a + b };
  }
  const colStart = difficulty === 'basic' ? 5 : randomIn(random, 4, 6);
  const rowStart = difficulty === 'basic' ? 8 : randomIn(random, 7, 8);
  const cols = [0, 1, 2, 3].map((i) => colStart + i);
  const rows = [0, 1, 2].map((i) => rowStart + i);
  if (kind === 'cell') {
    const r = randomIn(random, 0, 2);
    const c = randomIn(random, 0, 3);
    return { kind, cols, rows, hiddenCell: [r, c], answer: rows[r] + cols[c] };
  }
  const axis = random() < 0.5 ? 'col' : 'row';
  const index = axis === 'col' ? randomIn(random, 0, 3) : randomIn(random, 0, 2);
  return { kind, cols, rows, hiddenHead: { axis, index }, answer: axis === 'col' ? cols[index] : rows[index] };
}

const addTableQuestion = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generateAddTable(difficulty, random);
  const base = { id: `g2b57at-${index}`, answer: String(spec.answer), grade: sameNumber(spec.answer) };
  if (spec.kind === 'related') {
    const [a, b] = spec.pair!;
    return makeQuestion({
      ...base,
      prompt: `${a} ${PLUS} ${b}`,
      options: numberOptions(spec.answer, [spec.answer + 1, spec.answer - 1, spec.answer + 2, a + b + 10], random, { min: 0, max: 30 }),
      payload: {
        promptKey: `${PREFIX}.addTable.promptRelated`,
        visual: { kind: 'lines', lines: [`${a} ${PLUS} ${b} = ${spec.answer}`, `${a - 1} ${PLUS} ${b + 1} = ${spec.answer}`, `${a - 2} ${PLUS} ${b + 2} = ?`] },
        response: responseFor(difficulty),
        optionMode: 'text',
        explainKey: `${PREFIX}.addTable.explain.related`,
      },
    });
  }
  const cells: Hidden[][] = spec.rows.map((r, ri) =>
    spec.cols.map((c, ci) => {
      if (spec.hiddenCell && spec.hiddenCell[0] === ri && spec.hiddenCell[1] === ci) return null;
      return r + c;
    }),
  );
  const colHeads: Hidden[] = spec.cols.map((c, ci) => (spec.hiddenHead?.axis === 'col' && spec.hiddenHead.index === ci ? null : c));
  const rowHeads: Hidden[] = spec.rows.map((r, ri) => (spec.hiddenHead?.axis === 'row' && spec.hiddenHead.index === ri ? null : r));
  return makeQuestion({
    ...base,
    prompt: `table ${spec.kind}`,
    options: numberOptions(spec.answer, [spec.answer + 1, spec.answer - 1, spec.answer + 10, spec.answer - 10], random, { min: 0, max: 30 }),
    payload: {
      promptKey: `${PREFIX}.addTable.${spec.kind === 'cell' ? 'promptCell' : 'promptHeader'}`,
      visual: { kind: 'table', corner: PLUS, colHeads, rowHeads, cells },
      response: responseFor(difficulty),
      optionMode: 'text',
      explainKey: `${PREFIX}.addTable.explain.${spec.kind}`,
    },
  });
};

// --- an even number as two equal parts -------------------------------------------------------------

export interface HalvesSpec {
  kind: 'both' | 'yesNo';
  whole: number;
  /** `yesNo`: whether the whole is a sum of two equal numbers. */
  even: boolean;
  answer: string;
}

export function generateHalves(difficulty: B57Difficulty, random: RandomSource): HalvesSpec {
  if (difficulty === 'hard') {
    const whole = randomIn(random, 7, 20);
    return { kind: 'yesNo', whole, even: whole % 2 === 0, answer: whole % 2 === 0 ? 'yes' : 'no' };
  }
  const half = difficulty === 'basic' ? randomIn(random, 3, 6) : randomIn(random, 7, 10);
  return { kind: 'both', whole: half * 2, even: true, answer: String(half) };
}

const halvesQuestion = (difficulty: B57Difficulty, random: RandomSource, index: number): TrainingQuestion<B57Payload> => {
  const spec = generateHalves(difficulty, random);
  if (spec.kind === 'yesNo') {
    return makeQuestion({
      id: `g2b57hv-${index}`,
      prompt: `${spec.whole} equal parts?`,
      answer: spec.answer,
      options: ['yes', 'no'],
      payload: { promptKey: `${PREFIX}.halves.promptYesNo`, promptParams: { n: spec.whole }, visual: { kind: 'none' }, response: 'choice', optionMode: 'term', explainKey: `${PREFIX}.halves.explain.yesNo` },
    });
  }
  const half = Number(spec.answer);
  return makeQuestion({
    id: `g2b57hv-${index}`,
    prompt: `${spec.whole} = ? + ?`,
    answer: spec.answer,
    options: numberOptions(half, [spec.whole, half + 1, half - 1, spec.whole - 1], random, { min: 1, max: 20 }),
    payload: {
      promptKey: `${PREFIX}.halves.promptBoth`,
      visual: { kind: 'partWhole', whole: spec.whole, parts: [null, null], equal: true },
      response: responseFor(difficulty),
      optionMode: 'text',
      explainKey: `${PREFIX}.halves.explain.both`,
    },
    grade: sameNumber(half),
  });
};

export const FACTS_BUILDERS: Record<FactsSkillId, B57Builder> = {
  g2b57PartWhole: builderFor(partWholeQuestion),
  g2b57DiffTemplate: builderFor(diffQuestion),
  g2b57SubTerms: builderFor(subTermsQuestion),
  g2b57Bridge: builderFor(bridgeQuestion),
  g2b57AddTable: builderFor(addTableQuestion),
  g2b57Halves: builderFor(halvesQuestion),
};

export const factsActivities = FACTS_SKILL_IDS.map((id) => createB57Activity(id, `${PREFIX}.${id.replace('g2b57', '').replace(/^./, (c) => c.toLowerCase())}`, FACTS_BUILDERS[id]));
