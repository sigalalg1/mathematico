/**
 * G7A-06 A3 — patterns of numbers and shapes. Every question states how the
 * stages are numbered. A dot pattern is drawn from its structure (a growing
 * part in colour and a fixed part in grey), so the count is found by
 * decomposing, not by counting tiny cells. A rule typed for stage n is decided
 * by exact normalisation (all equivalent forms are accepted); a task that says
 * "any rule that gives these first terms" is decided on the stated finite set
 * of stages, so every valid rule is accepted.
 */
import { formatRational, rat } from '../rational';
import { pickRandom, randomInt, type Random } from '../generatorKit';
import type { PuzzleCell, PuzzleItem, SignedDifficulty, SignedQuestion, Trap } from '../question';
import type { AlgExprResponse } from '../algebra/algExpr';
import { simplifiedText } from '../algebra/algExpr';
import { dedupeTraps, numeric, type Ctx } from './mulDivKit';
import { K, T, choiceOf, defineAlgUnit, makeFor, patternCount, patternFigure, sameEverywhere, shown, valueAt, type Option, type PatternShape } from './algKit';

const PREFIX = 'algebraUnit.patterns';
const make = makeFor('algPatterns');

export const PATTERNS_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['countStage', 'completeTable', 'decomposeChoice', 'nextTerm'],
  intermediate: ['ruleType', 'distantStage', 'reverseStage', 'samePattern', 'sequenceRule', 'completeTable'],
  advanced: ['nonLinearRule', 'anyRule', 'comparePatterns', 'isThereStage', 'samePattern', 'ruleType'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const PATTERNS_SKILLS: Record<string, string> = {
  countStage: 'Count the dots of a later stage by decomposing into the fixed and the growing part',
  completeTable: 'Complete a table of stages and dot counts',
  decomposeChoice: 'Choose the rule that matches the fixed and growing parts of the picture',
  nextTerm: 'The next term of a sequence built by adding the same number each time',
  ruleType: 'Type a rule for stage n (any equivalent form); the first stage may be 0 or 1',
  distantStage: 'Predict a distant stage',
  reverseStage: 'Which stage has this many dots',
  samePattern: 'Do two rules describe the same pattern (equivalent expressions)',
  sequenceRule: 'Type the rule of a sequence that adds the same number each stage',
  nonLinearRule: 'Square, rectangular and L-shaped dot patterns: the rule for stage n',
  anyRule: 'Write any rule that gives the first terms (accept every valid rule on the stated stages)',
  comparePatterns: 'Compare two patterns: at which stage are they equal',
  isThereStage: 'Is there a stage with exactly this many dots (a stage, or no such stage)',
};

const NUM_VARS = ['n'];

interface Pattern {
  shape: PatternShape;
  first: number;
}

/** `u` is the number of growing units at stage n: n, n + 1 (first stage 0), n − 1 (first stage 2). */
const unitsText = (first: number): string => (first === 1 ? 'n' : first === 0 ? '(n+1)' : `(n−${first - 1})`);
const withUnits = (template: string, first: number): string => template.replace(/u/g, unitsText(first));

interface Forms {
  right: string[];
  wrong: { text: string; why: string }[];
}

function formsOf(shape: PatternShape): Forms {
  switch (shape.kind) {
    case 'rows': {
      const { grow: g, fixed: f } = shape;
      const gu = g === 1 ? 'u' : `${g}u`;
      const alt = f >= g ? `${g}(u+1)+${f - g}` : `${g}(u+1)−${g - f}`;
      return {
        right: [`${gu}+${f}`, `${f}+${gu}`, alt],
        wrong: [
          { text: `${f === 1 ? '' : f}u+${g}`, why: 'swapped' },
          { text: `${g + f}u`, why: 'addedParts' },
          { text: `${gu}+${f + 1}`, why: 'offByOne' },
          { text: `u+${g + f}`, why: 'forgotCoefficient' },
        ],
      };
    }
    case 'square':
      return { right: ['u^2', 'u*u'], wrong: [{ text: '2u', why: 'squareAsDouble' }, { text: 'u^2+1', why: 'offByOne' }, { text: 'u+u+1', why: 'squareAsDouble' }] };
    case 'rectangle':
      return { right: ['u(u+1)', 'u^2+u'], wrong: [{ text: 'u^2+1', why: 'offByOne' }, { text: '2u+1', why: 'squareAsDouble' }, { text: 'u^2', why: 'forgotFixed' }] };
    case 'lShape':
      return { right: ['2u−1', 'u+(u−1)'], wrong: [{ text: '2u+1', why: 'offByOne' }, { text: 'u^2', why: 'squareAsDouble' }, { text: '2u', why: 'forgotFixed' }] };
  }
}

const ruleOf = (p: Pattern): string => withUnits(formsOf(p.shape).right[0], p.first);

function randomPattern(random: Random, difficulty: SignedDifficulty, options: { nonLinear?: boolean } = {}): Pattern {
  const grow = randomInt(random, 1, 3);
  const fixed = randomInt(random, 1, 4);
  const first = difficulty === 'basic' ? 1 : pickRandom(random, [1, 1, 0]);
  if (options.nonLinear) {
    const shape = pickRandom(random, [{ kind: 'square' }, { kind: 'rectangle' }, { kind: 'lShape' }] as PatternShape[]);
    return { shape, first: pickRandom(random, [1, 0]) };
  }
  return { shape: { kind: 'rows', grow, fixed }, first };
}

const figureOf = (p: Pattern) => patternFigure(p.shape, p.first);
const stageNumbers = (p: Pattern): string => [p.first, p.first + 1, p.first + 2].join(', ');

// --- counting and tables --------------------------------------------------------------------------------------------------------------

function countStage(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const p = randomPattern(random, difficulty);
  const stage = p.first + 2 + randomInt(random, 1, 2);
  const count = patternCount(p.shape, p.first, stage);
  const grown = p.shape.kind === 'rows' ? p.shape.grow * (stage - p.first + 1) : -1;
  return make(ctx, 'countStage', {
    promptKey: K('q.countStage'),
    promptValues: { stage, first: p.first, stages: stageNumbers(p) },
    figure: figureOf(p),
    response: numeric(rat(count), 'auto'),
    explanationKey: K('x.countStage'),
    explanationValues: { stage, answer: count, rule: shown(ruleOf(p), NUM_VARS) },
    traps: dedupeTraps(grown >= 0 ? [{ answer: String(grown), messageKey: K('trap.pattern.forgotFixed') }] : [], [String(count)]),
    answerText: String(count),
  });
}

function completeTable(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const p = randomPattern(random, difficulty);
  const stages = [p.first, p.first + 1, p.first + 2, p.first + 3, p.first + 4, p.first + 5];
  const cells: PuzzleCell[] = stages.map((stage, index) => ({ id: `s${index}`, given: index < 3 ? rat(patternCount(p.shape, p.first, stage)) : undefined }));
  const rows: PuzzleItem[][] = stages.map((stage, index) => [{ text: String(stage) }, { text: '→' }, { cell: `s${index}` }]);
  const equations = cells.map((cell, index) => ({ terms: [{ id: cell.id, coef: 1 }], equals: rat(patternCount(p.shape, p.first, stages[index])) }));
  const answers = stages.slice(3).map((stage) => patternCount(p.shape, p.first, stage));
  return make(ctx, 'completeTable', {
    promptKey: K('q.completeTable'),
    promptValues: { first: p.first },
    figure: figureOf(p),
    response: { type: 'cells', cells, rows, equations, align: 'center', style: 'auto' },
    explanationKey: K('x.completeTable'),
    explanationValues: { rule: shown(ruleOf(p), NUM_VARS) },
    traps: [],
    answerText: answers.join(', '),
  });
}

function decomposeChoice(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const p = randomPattern(random, 'basic');
    const forms = formsOf(p.shape);
    const right = shown(withUnits(forms.right[0], p.first), NUM_VARS);
    const options: Option[] = [{ id: right, right: true }];
    for (const wrong of forms.wrong) {
      const text = withUnits(wrong.text, p.first);
      if (sameEverywhere(text, forms.right[0].replace(/u/g, unitsText(p.first)), NUM_VARS)) continue;
      const id = shown(text, NUM_VARS);
      if (!options.some((option) => option.id === id)) options.push({ id, why: K(`trap.pattern.${wrong.why}`), whyValues: { expr: id } });
    }
    if (options.length < 4) continue;
    const { response, traps, answerText } = choiceOf(options.slice(0, 4), random);
    return make(ctx, 'decomposeChoice', {
      promptKey: K('q.decomposeChoice'),
      promptValues: { first: p.first },
      figure: figureOf(p),
      response,
      explanationKey: K('x.decomposeChoice'),
      explanationValues: { answer: right },
      traps,
      answerText,
    });
  }
  throw new Error('decomposeChoice: no options');
}

function nextTerm(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const start = randomInt(random, 1, 9);
  const d = randomInt(random, 2, 6);
  const position = randomInt(random, 6, 9);
  const terms = [0, 1, 2, 3].map((index) => start + d * index);
  const ask = position;
  const answer = start + d * (ask - 1);
  return make(ctx, 'nextTerm', {
    promptKey: K('q.nextTerm'),
    promptValues: { position: ask },
    expression: `${terms.join(' , ')} , …`,
    response: numeric(rat(answer), 'auto'),
    explanationKey: K('x.nextTerm'),
    explanationValues: { d, position: ask, answer, start },
    traps: dedupeTraps([{ answer: String(start + d * ask), messageKey: K('trap.pattern.positionOff') }], [String(answer)]),
    answerText: String(answer),
  });
}

// --- rules ----------------------------------------------------------------------------------------------------------------------------------

function typedRule(ctx: Ctx, family: string, p: Pattern, promptKey: string): SignedQuestion {
  const target = ruleOf(p);
  const forms = formsOf(p.shape);
  const response: AlgExprResponse = { type: 'algExpr', vars: NUM_VARS, accept: { kind: 'equivalent', to: target }, example: target };
  const traps: Trap[] = [];
  if (p.first !== 1) {
    // The classic slip: the rule of a pattern numbered from 1, used with other stage numbers.
    const slip = forms.right[0];
    if (!sameEverywhere(slip.replace(/u/g, 'n'), target, NUM_VARS)) traps.push({ answer: slip.replace(/u/g, 'n'), messageKey: K('trap.pattern.numbering') });
  }
  for (const wrong of forms.wrong) {
    const text = withUnits(wrong.text, p.first);
    if (!sameEverywhere(text, target, NUM_VARS) && !traps.some((trap) => trap.answer === text)) traps.push({ answer: text, messageKey: K(`trap.pattern.${wrong.why}`), values: { expr: shown(text, NUM_VARS) } });
  }
  return make(ctx, family, {
    promptKey,
    promptValues: { first: p.first, stages: stageNumbers(p) },
    figure: figureOf(p),
    response,
    explanationKey: K(`x.${family}`),
    explanationValues: { answer: shown(target, NUM_VARS), simplified: simplifiedText(T(target, NUM_VARS)) ?? '', first: p.first },
    traps: traps.slice(0, 4),
    answerText: shown(target, NUM_VARS),
  });
}

const ruleType = (ctx: Ctx): SignedQuestion => typedRule(ctx, 'ruleType', randomPattern(ctx.random, ctx.difficulty), K('q.ruleType'));
const nonLinearRule = (ctx: Ctx): SignedQuestion => typedRule(ctx, 'nonLinearRule', randomPattern(ctx.random, 'advanced', { nonLinear: true }), K('q.ruleType'));

function distantStage(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const p = randomPattern(random, difficulty);
  const stage = randomInt(random, 20, 60);
  const count = patternCount(p.shape, p.first, stage);
  const grown = p.shape.kind === 'rows' ? p.shape.grow * (stage - p.first + 1) : -1;
  return make(ctx, 'distantStage', {
    promptKey: K('q.distantStage'),
    promptValues: { stage, first: p.first },
    figure: figureOf(p),
    response: numeric(rat(count), 'auto'),
    explanationKey: K('x.distantStage'),
    explanationValues: { stage, answer: count, rule: shown(ruleOf(p), NUM_VARS) },
    traps: dedupeTraps(grown >= 0 ? [{ answer: String(grown), messageKey: K('trap.pattern.forgotFixed') }] : [], [String(count)]),
    answerText: String(count),
  });
}

function reverseStage(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const p = randomPattern(random, difficulty);
  const stage = randomInt(random, p.first + 4, p.first + 15);
  const count = patternCount(p.shape, p.first, stage);
  const naive = p.shape.kind === 'rows' ? Math.round(count / p.shape.grow) : -1;
  return make(ctx, 'reverseStage', {
    promptKey: K('q.reverseStage'),
    promptValues: { count, first: p.first },
    figure: figureOf(p),
    response: numeric(rat(stage), 'auto'),
    explanationKey: K('x.reverseStage'),
    explanationValues: { count, answer: stage, rule: shown(ruleOf(p), NUM_VARS) },
    traps: dedupeTraps(naive >= 0 ? [{ answer: String(naive), messageKey: K('trap.pattern.reverseForgotFixed') }] : [], [String(stage)]),
    answerText: String(stage),
  });
}

function samePattern(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const p = randomPattern(random, difficulty === 'advanced' ? 'advanced' : 'basic', { nonLinear: difficulty === 'advanced' && random() < 0.5 });
    const forms = formsOf(p.shape);
    const target = ruleOf(p);
    const rights = forms.right.map((f) => withUnits(f, p.first));
    const wrongs = forms.wrong.map((w) => withUnits(w.text, p.first));
    const scenario = randomInt(random, 0, 3);
    const pick = (list: string[], index: number) => list[index % list.length];
    const offset = randomInt(random, 0, 2);
    const pair: [string, string] =
      scenario === 0 ? [pick(rights, offset), pick(rights, offset + 1)] : scenario === 1 ? [pick(rights, offset), pick(wrongs, offset)] : scenario === 2 ? [pick(wrongs, offset), pick(rights, offset)] : [pick(wrongs, offset), pick(wrongs, offset + 1)];
    if (pair[0] === pair[1]) continue;
    const verdict = pair.map((text) => sameEverywhere(text, target, NUM_VARS));
    const answer = verdict[0] && verdict[1] ? 'both' : verdict[0] ? 'first' : verdict[1] ? 'second' : 'neither';
    const options: Option[] = ['both', 'first', 'second', 'neither'].map((id) => ({ id, labelKey: K(`opt.pair.${id}`), right: id === answer, why: K('trap.pair.wrong') }));
    const { response, traps, answerText } = choiceOf(options, random);
    return make(ctx, 'samePattern', {
      promptKey: K('q.samePattern'),
      promptValues: { first: p.first, a: shown(pair[0], NUM_VARS), b: shown(pair[1], NUM_VARS) },
      figure: figureOf(p),
      response,
      explanationKey: K(`x.same.${answer}`),
      explanationValues: { a: shown(pair[0], NUM_VARS), b: shown(pair[1], NUM_VARS), simplified: simplifiedText(T(target, NUM_VARS)) ?? '' },
      traps,
      answerText,
    });
  }
  throw new Error('samePattern: no distinct pair');
}

function sequenceRule(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const start = randomInt(random, 2, 9);
  const d = randomInt(random, 2, 6);
  const text = start - d >= 0 ? `${d}n+${start - d}` : `${d}n−${d - start}`;
  const response: AlgExprResponse = { type: 'algExpr', vars: NUM_VARS, accept: { kind: 'equivalent', to: text }, example: text };
  const slip = `${d}n+${start}`;
  return make(ctx, 'sequenceRule', {
    promptKey: K('q.sequenceRule'),
    promptValues: { start, d },
    expression: [0, 1, 2, 3].map((index) => start + d * index).join(' , ') + ' , …',
    response,
    explanationKey: K('x.sequenceRule'),
    explanationValues: { start, d, answer: shown(text, NUM_VARS) },
    traps: [{ answer: slip, messageKey: K('trap.pattern.noShift'), values: { start } }],
    answerText: shown(text, NUM_VARS),
  });
}

// --- any rule, comparisons, existence ------------------------------------------------------------------------------------------------

function anyRule(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const a = pickRandom(random, [0, 1, 1, 2]);
  const b = randomInt(random, -3, 4);
  const c = randomInt(random, 1, 6);
  const raw = `${a}n^2+(${b})n+${c}`;
  const text = simplifiedText(T(raw, NUM_VARS)) ?? raw;
  const points = [1, 2, 3].map((n) => ({ at: String(n), value: formatRational(valueAt(raw, { n }, NUM_VARS)) }));
  const terms = points.map((point) => point.value);
  if (new Set(terms).size < 3) return anyRule(ctx);
  const response: AlgExprResponse = { type: 'algExpr', vars: NUM_VARS, accept: { kind: 'agreesAt', variable: 'n', points, maxDegree: 3 }, example: text };
  return make(ctx, 'anyRule', {
    promptKey: K('q.anyRule'),
    promptValues: { t1: terms[0], t2: terms[1], t3: terms[2] },
    expression: `${terms.join(' , ')} , …`,
    response,
    explanationKey: K('x.anyRule'),
    explanationValues: { answer: shown(text, NUM_VARS), t1: terms[0], t2: terms[1], t3: terms[2] },
    traps: [],
    answerText: shown(text, NUM_VARS),
  });
}

function comparePatterns(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const stage = randomInt(random, 3, 9);
  const gB = randomInt(random, 1, 3);
  const gA = gB + randomInt(random, 1, 3);
  const fA = randomInt(random, 1, 5);
  const fB = fA + (gA - gB) * stage;
  const ask = pickRandom(random, ['equal', 'firstMore'] as const);
  const answer = ask === 'equal' ? stage : stage + 1;
  const A = `${gA}n+${fA}`;
  const B = `${gB === 1 ? '' : gB}n+${fB}`;
  return make(ctx, 'comparePatterns', {
    promptKey: K(`q.compare.${ask}`),
    promptValues: { a: shown(A, NUM_VARS), b: shown(B, NUM_VARS) },
    expression: `A: ${shown(A, NUM_VARS)}   B: ${shown(B, NUM_VARS)}`,
    response: numeric(rat(answer), 'auto'),
    explanationKey: K(`x.compare.${ask}`),
    explanationValues: { stage, answer, countA: formatRational(valueAt(A, { n: stage }, NUM_VARS)), countB: formatRational(valueAt(B, { n: stage }, NUM_VARS)) },
    traps: dedupeTraps([{ answer: String(ask === 'equal' ? stage + 1 : stage), messageKey: K('trap.pattern.compareOff') }], [String(answer)]),
    answerText: String(answer),
  });
}

function isThereStage(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const g = randomInt(random, 2, 5);
  const f = randomInt(random, 1, 4);
  const stage = randomInt(random, 4, 12);
  const exists = random() < 0.5;
  const count = g * stage + f + (exists ? 0 : randomInt(random, 1, g - 1));
  const rule = `${g}n+${f}`;
  const correct = exists ? String(stage) : 'none';
  const numberOptions = new Set<number>([stage, stage + 1, stage - 1]);
  const options: Option[] = [
    ...[...numberOptions].map((value) => ({ id: String(value), right: correct === String(value), why: K('trap.pattern.stageDots'), whyValues: { stage: value, dots: g * value + f } })),
    { id: 'none', labelKey: K('opt.noStage'), right: correct === 'none', why: K('trap.pattern.stageExists'), whyValues: { stage } },
  ];
  const { response, traps, answerText } = choiceOf(options, random);
  return make(ctx, 'isThereStage', {
    promptKey: K('q.isThereStage'),
    promptValues: { count, rule: shown(rule, NUM_VARS) },
    expression: `${shown(rule, NUM_VARS)}  (n = 1, 2, 3, …)`,
    response,
    explanationKey: K(exists ? 'x.isThereStage.yes' : 'x.isThereStage.no'),
    explanationValues: { count, stage, g, f, near: Math.floor((count - f) / g) },
    traps,
    answerText,
  });
}

export const patternsUnit = defineAlgUnit({
  id: 'algPatternsRules',
  prefix: PREFIX,
  unit: 'algPatterns',
  families: PATTERNS_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: { countStage, completeTable, decomposeChoice, nextTerm, ruleType, distantStage, reverseStage, samePattern, sequenceRule, nonLinearRule, anyRule, comparePatterns, isThereStage },
});

export const buildPatternsQuestion = patternsUnit.build;
export const generatePatternsQuestions = patternsUnit.generate;
export const patternsActivity = patternsUnit.activity;
