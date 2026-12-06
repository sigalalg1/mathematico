/**
 * Chapter 9 of Signed Numbers: abbreviated notation (כותבים אחרת), core families.
 *
 * Removing the brackets around a signed operand: `a+(+b) -> a+b`,
 * `a+(-b) -> a-b`, `a-(+b) -> a-b`, `a-(-b) -> a+b`. Every question here is
 * derived from ONE structure, a chain of `{op, operand}` terms, so the
 * displayed chain, its abbreviation and its value can never disagree.
 *
 * The practice families that are not about rewriting itself (fill-ins, grids,
 * banks, claims, word problems) live in `notationPuzzleQuestions.ts` and are
 * merged into `NOTATION_FAMILIES` below.
 */
import {
  abs,
  eq,
  formatRational,
  isZero,
  neg,
  rat,
  sign,
  ZERO,
  type NumberStyle,
  type Rational,
} from '../rational';
import {
  abbreviate,
  chainValue,
  formatAbbreviated,
  formatChain,
  formatOperand,
  formatPartialChain,
  makeChain,
  sameSequence,
  sumOf,
  type ChainTerm,
  type Sign,
} from '../expression';
import {
  encodeSigns,
  type SignedDifficulty,
  type SignedQuestion,
  type Trap,
} from '../question';
import {
  buildSession,
  createSeededRandom,
  defineSignedActivity,
  newSeed,
  optionsFromLabels,
  pickRandom,
  randomInt,
  shuffle,
  type Random,
} from '../generatorKit';
import { PUZZLE_FAMILIES, buildPuzzleQuestion } from './notationPuzzleQuestions';

const PREFIX = 'signedFoundation.notation';
const key = (name: string): string => `${PREFIX}.${name}`;

// --- family catalogue ---------------------------------------------------------------------------------

export const CORE_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['matchAbbrev', 'chooseSigns', 'typeRewrite', 'evalChain', 'evalAbbrev', 'buildForm', 'directRewrite'],
  intermediate: ['matchAbbrev', 'chooseSigns', 'typeRewrite', 'evalChain', 'evalAbbrev', 'buildForm', 'directRewrite'],
  advanced: ['firstWrongStep', 'correctRewrite', 'typeRewrite', 'evalChain', 'groupEval', 'buildForm', 'matchAbbrev'],
};

/** Core families first, then the puzzle families another module supplies. */
export const NOTATION_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: [...CORE_FAMILIES.basic, ...PUZZLE_FAMILIES.basic],
  intermediate: [...CORE_FAMILIES.intermediate, ...PUZZLE_FAMILIES.intermediate],
  advanced: [...CORE_FAMILIES.advanced, ...PUZZLE_FAMILIES.advanced],
};

// --- shared helpers ----------------------------------------------------------------------------------------

interface Ctx {
  random: Random;
  difficulty: SignedDifficulty;
  id: string;
}

type Body = Omit<SignedQuestion, 'id' | 'unit' | 'family' | 'difficulty'>;

function make(ctx: Ctx, family: string, body: Body): SignedQuestion {
  return { id: ctx.id, unit: 'notation', family, difficulty: ctx.difficulty, ...body };
}

type Kind = 'int' | 'frac' | 'dec' | 'dec2' | 'mixed';

const STYLE_OF: Record<Kind, NumberStyle> = { int: 'auto', frac: 'fraction', dec: 'decimal', dec2: 'decimal', mixed: 'mixed' };

const signedText = (value: Rational, style: NumberStyle): string =>
  value.n < 0 ? formatRational(value, style) : `+${formatRational(value, style)}`;

/** `3` -> `+3`, `-3` -> `-3`; used for the second and later terms of an abbreviated expression. */
const flipSign = (value: Rational): Rational => neg(value);

function drawMagnitude(random: Random, kind: Kind, max: number, den: number): Rational {
  switch (kind) {
    case 'int':
      return rat(randomInt(random, 1, max));
    case 'frac':
      return random() < 0.2 ? rat(randomInt(random, 1, 3)) : rat(randomInt(random, 1, den * 2 - 1), den);
    case 'mixed':
      return rat(randomInt(random, 1, 2) * den + randomInt(random, 1, den - 1), den);
    case 'dec': {
      let tenths = randomInt(random, 1, Math.min(max, 9) * 10 - 1);
      if (tenths % 10 === 0) tenths += 1;
      return rat(tenths, 10);
    }
    case 'dec2': {
      let hundredths = randomInt(random, 11, Math.min(max, 9) * 100 - 1);
      if (hundredths % 10 === 0) hundredths += 1;
      return rat(hundredths, 100);
    }
  }
}

/** Distinct non-zero magnitudes (bounded retries); falls back to whatever was drawn. */
function drawMagnitudes(random: Random, count: number, kind: Kind, max: number): Rational[] {
  const den = kind === 'frac' || kind === 'mixed' ? pickRandom(random, kind === 'mixed' ? [3, 4] : count >= 4 ? [3, 4, 5, 6, 8, 10] : [2, 3, 4, 5, 6, 8, 10]) : 1;
  const out: Rational[] = [];
  for (let attempt = 0; attempt < 200 && out.length < count; attempt += 1) {
    const candidate = drawMagnitude(random, kind, max, den);
    if (!out.some((value) => eq(value, candidate))) out.push(candidate);
  }
  if (out.length < count) throw new Error('could not draw distinct magnitudes');
  return out;
}

const withSign = (random: Random, value: Rational): Rational => (random() < 0.5 ? neg(value) : value);

interface DrawnChain {
  terms: ChainTerm[];
  style: NumberStyle;
}

/** A chain of `count` terms with independent operation and operand signs. */
function drawChain(random: Random, count: number, kind: Kind, max: number, options: { zero?: boolean } = {}): DrawnChain {
  const magnitudes = drawMagnitudes(random, count, kind, max);
  const operands = magnitudes.map((value) => withSign(random, value));
  if (options.zero && random() < 0.35) operands[randomInt(random, 0, count - 1)] = ZERO;
  const ops: Sign[] = Array.from({ length: count - 1 }, () => (random() < 0.5 ? '+' : '-'));
  return { terms: makeChain(operands, ops), style: STYLE_OF[kind] };
}

/** Signed abbreviated terms (each with its own sign). */
function drawSigned(random: Random, count: number, kind: Kind, max: number, options: { zero?: boolean } = {}): Rational[] {
  const values = drawMagnitudes(random, count, kind, max).map((value) => withSign(random, value));
  if (options.zero && random() < 0.35) values[randomInt(random, 0, count - 1)] = ZERO;
  return values;
}

/** The chain as the student sees it: sometimes with the leading term written without brackets. */
function chainText(random: Random, terms: ChainTerm[], style: NumberStyle, allowBare = true): string {
  if (allowBare && random() < 0.35) return formatPartialChain(terms, terms.map((_term, index) => index > 0), style);
  return formatChain(terms, style);
}

/** Retries a generator until it returns something (some random draws cannot make a good question). */
function attempt<T>(fn: () => T | null, what: string): T {
  for (let tries = 0; tries < 80; tries += 1) {
    const value = fn();
    if (value !== null) return value;
  }
  throw new Error(`could not build ${what}`);
}

const KIND_WEIGHTS: Record<'basic' | 'intermediate' | 'advanced', Kind[]> = {
  basic: ['int'],
  intermediate: ['int', 'int', 'frac', 'frac', 'dec', 'dec'],
  advanced: ['int', 'frac', 'dec', 'dec2'],
};
const kindFor = (ctx: Ctx, extra: Kind[] = []): Kind => pickRandom(ctx.random, [...KIND_WEIGHTS[ctx.difficulty], ...extra]);
const maxFor = (difficulty: SignedDifficulty): number => (difficulty === 'basic' ? 9 : difficulty === 'intermediate' ? 12 : 15);

/** How many terms: basic 2-3, intermediate 3-4, advanced 4-6; fractions stay short so the line fits a phone. */
function termCount(ctx: Ctx, kind: Kind): number {
  const [lo, hi] = ctx.difficulty === 'basic' ? [2, 2] : ctx.difficulty === 'intermediate' ? [3, 4] : [4, 6];
  let count = randomInt(ctx.random, lo, hi);
  const longest = kind === 'int' || kind === 'dec' ? 6 : 4;
  if (count > longest) count = longest;
  return count;
}

/** One line of the worked rewrite of a single term: subtraction is shown as adding the opposite first. */
export function termStep(term: ChainTerm, style: NumberStyle): string {
  const first = formatOperand(term.operand, style);
  if (term.op === null) return `${first} → ${formatRational(term.operand, style)}`;
  if (term.op === '+') return `+${first} → ${signedText(term.operand, style)}`;
  const opposite = neg(term.operand);
  return `-${first} → +${formatOperand(opposite, style)} → ${signedText(opposite, style)}`;
}

const chainSteps = (terms: ChainTerm[], style: NumberStyle): string[] => terms.map((term) => termStep(term, style));

// --- wrong rewrites (the misconceptions behind the distractors) ------------------------------------------

type WrongKind = 'operandOnly' | 'opOnly' | 'flipOne' | 'flipAll';
interface WrongRewrite {
  kind: WrongKind;
  values: Rational[];
}

/** Plausible wrong abbreviations of a chain: the sign in front lost, the sign inside lost, one sign flipped, all flipped. */
function wrongRewrites(terms: ChainTerm[]): WrongRewrite[] {
  const correct = abbreviate(terms);
  const out: WrongRewrite[] = [
    { kind: 'operandOnly', values: terms.map((term) => term.operand) },
    {
      kind: 'opOnly',
      values: terms.map((term, index) => (index === 0 ? term.operand : term.op === '-' ? neg(abs(term.operand)) : abs(term.operand))),
    },
  ];
  correct.forEach((_value, at) => out.push({ kind: 'flipOne', values: correct.map((value, index) => (index === at ? flipSign(value) : value)) }));
  out.push({ kind: 'flipAll', values: correct.map(flipSign) });
  return out;
}

const WRONG_MESSAGE: Record<WrongKind, string> = {
  operandOnly: 'trap.operandOnly',
  opOnly: 'trap.opOnly',
  flipOne: 'trap.flipOne',
  flipAll: 'trap.flipAll',
};

/** Wrong rewrites that really differ from the right one; optionally also in total. */
function validWrong(terms: ChainTerm[], requireDifferentTotal: boolean): WrongRewrite[] {
  const correct = abbreviate(terms);
  const total = sumOf(correct);
  return wrongRewrites(terms).filter(
    (wrong) => !sameSequence(wrong.values, correct) && (!requireDifferentTotal || !eq(sumOf(wrong.values), total)),
  );
}

// --- family 1: match a chain to its abbreviated form ---------------------------------------------------------

function matchAbbrev(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return attempt(() => {
    const kind = kindFor(ctx);
    const count = difficulty === 'advanced' ? randomInt(random, 4, 5) : difficulty === 'basic' ? randomInt(random, 2, 3) : randomInt(random, 3, 4);
    const { terms, style } = drawChain(random, count > 4 && kind !== 'int' && kind !== 'dec' ? 4 : count, kind, maxFor(difficulty));
    const correct = abbreviate(terms);
    const correctText = formatAbbreviated(correct, style);
    const seen = new Set([correctText]);
    const distractors: { text: string; kind: WrongKind }[] = [];
    const candidates = validWrong(terms, true);
    // The two "lost a sign" mistakes first, then single flips in a random order.
    const named = candidates.filter((wrong) => wrong.kind === 'operandOnly' || wrong.kind === 'opOnly');
    const rest = shuffle(candidates.filter((wrong) => wrong.kind !== 'operandOnly' && wrong.kind !== 'opOnly'), random);
    for (const wrong of [...named, ...rest]) {
      const text = formatAbbreviated(wrong.values, style);
      if (seen.has(text)) continue;
      seen.add(text);
      distractors.push({ text, kind: wrong.kind });
      if (distractors.length === 3) break;
    }
    if (distractors.length < 3) return null;
    const bare = random() < 0.35;
    const shown = bare ? formatPartialChain(terms, terms.map((_t, index) => index > 0), style) : formatChain(terms, style);
    const traps: Trap[] = distractors.map((item) => ({ answer: item.text, messageKey: key(WRONG_MESSAGE[item.kind]) }));
    return make(ctx, 'matchAbbrev', {
      promptKey: key('prompt.matchAbbrev'),
      expression: shown,
      response: { type: 'choice', options: shuffle(optionsFromLabels([correctText, ...distractors.map((item) => item.text)]), random), correctIds: [correctText] },
      explanationKey: key('explain.matchAbbrev'),
      explanationValues: { abbr: correctText },
      steps: [...chainSteps(terms, style), correctText],
      traps,
      answerText: correctText,
    });
  }, 'matchAbbrev');
}

// --- family 2: remove the brackets ---------------------------------------------------------------------------------

function chooseSigns(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const kind = kindFor(ctx);
  const count = difficulty === 'basic' ? (random() < 0.7 ? 2 : 3) : randomInt(random, 3, 4);
  const { terms, style } = drawChain(random, count, kind, maxFor(difficulty));
  const values = abbreviate(terms);
  const expected: Sign[] = values.map((value) => (value.n < 0 ? '-' : '+'));
  const text = formatAbbreviated(values, style);
  const wrongs = validWrong(terms, false);
  const traps: Trap[] = [];
  for (const kindName of ['operandOnly', 'opOnly'] as const) {
    const wrong = wrongs.find((candidate) => candidate.kind === kindName);
    if (!wrong) continue;
    const answer = encodeSigns(wrong.values.map((value): Sign => (value.n < 0 ? '-' : '+')));
    if (answer !== encodeSigns(expected) && !traps.some((trap) => trap.answer === answer)) traps.push({ answer, messageKey: key(WRONG_MESSAGE[kindName]) });
  }
  return make(ctx, 'chooseSigns', {
    promptKey: key('prompt.chooseSigns'),
    expression: formatChain(terms, style),
    response: {
      type: 'signs',
      slots: terms.map((term) => ({ shown: `${term.op ?? ''}${formatOperand(term.operand, style)}`, magnitude: abs(term.operand) })),
      expected,
      style,
    },
    explanationKey: key('explain.chooseSigns'),
    explanationValues: { abbr: text },
    steps: [...chainSteps(terms, style), text],
    traps,
    answerText: text,
  });
}

function typeRewrite(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const kind = kindFor(ctx);
  const typedKind: Kind = kind === 'mixed' ? 'frac' : kind;
  const count = termCount(ctx, typedKind);
  const draw = (): DrawnChain => {
    const chain = drawChain(random, count, typedKind, maxFor(difficulty), { zero: difficulty !== 'basic' || random() < 0.15 });
    // Advanced: often a +(-b) ... -(-b) pair, where the two lost-a-sign mistakes keep the total but break the sequence.
    if (difficulty === 'advanced' && count >= 3 && random() < 0.6) {
      const operands = chain.terms.map((term) => term.operand);
      const ops = chain.terms.slice(1).map((term) => term.op as Sign);
      const i = randomInt(random, 1, count - 2);
      const j = randomInt(random, i + 1, count - 1);
      const b = abs(operands[j]);
      if (!isZero(b)) {
        operands[i] = neg(b);
        operands[j] = neg(b);
        ops[i - 1] = '+';
        ops[j - 1] = '-';
        return { terms: makeChain(operands, ops), style: chain.style };
      }
    }
    return chain;
  };
  const { terms, style } = draw();
  const values = abbreviate(terms);
  const text = formatAbbreviated(values, style);
  // Only wrong rewrites whose TOTAL differs are declared traps: a wrong sequence with the right total
  // gets the dedicated "right total, wrong rewrite" message from the grader.
  const traps: Trap[] = [];
  for (const wrong of validWrong(terms, true)) {
    if (wrong.kind !== 'operandOnly' && wrong.kind !== 'opOnly') continue;
    const answer = formatAbbreviated(wrong.values, style);
    if (!traps.some((trap) => trap.answer === answer)) traps.push({ answer, messageKey: key(WRONG_MESSAGE[wrong.kind]) });
  }
  return make(ctx, 'typeRewrite', {
    promptKey: key('prompt.typeRewrite'),
    expression: chainText(random, terms, style),
    response: { type: 'expression', terms: values, order: 'sequence', style },
    explanationKey: key('explain.typeRewrite'),
    explanationValues: { abbr: text },
    steps: [...chainSteps(terms, style), text],
    traps,
    answerText: text,
  });
}

// --- the worked-rewrite diagnosis families (advanced) ------------------------------------------------------------------

interface FlawedRewrite {
  terms: ChainTerm[];
  style: NumberStyle;
  correct: Rational[];
  written: Rational[];
  wrongAt: number[];
  sameTotal: boolean;
}

/** A chain, and a term-by-term rewrite of it with one or two flipped signs (or a swapped pair that keeps the total). */
function flawedRewrite(ctx: Ctx, allowTwo: boolean): FlawedRewrite {
  const { random, difficulty } = ctx;
  return attempt(() => {
    const kind: Kind = pickRandom(random, ['int', 'int', 'int', 'dec']);
    const count = randomInt(random, 4, 5);
    const sameTotal = random() < 0.35;
    const { terms: drawn, style } = drawChain(random, count, kind, maxFor(difficulty));
    let terms = drawn;
    let wrongAt: number[];
    if (sameTotal) {
      // Make two terms equal-and-opposite once abbreviated, then flip both: the total survives, the rewrite does not.
      const i = randomInt(random, 0, count - 2);
      const j = randomInt(random, i + 1, count - 1);
      const target = neg(termValueOf(terms[i]));
      const operands = terms.map((term) => term.operand);
      const ops = terms.slice(1).map((term) => term.op as Sign);
      const op = ops[j - 1];
      operands[j] = op === '-' ? neg(target) : target;
      terms = makeChain(operands, ops);
      wrongAt = [i, j];
    } else {
      const first = randomInt(random, 0, count - 1);
      wrongAt = [first];
      if (allowTwo && random() < 0.5) {
        const second = randomInt(random, 0, count - 1);
        if (second !== first) wrongAt = [first, second].sort((a, b) => a - b);
      }
    }
    const correct = abbreviate(terms);
    if (correct.some(isZero)) return null;
    const written = correct.map((value, at) => (wrongAt.includes(at) ? flipSign(value) : value));
    const stillSameTotal = eq(sumOf(written), sumOf(correct));
    if (sameTotal !== stillSameTotal) return null;
    if (new Set(correct.map((value) => formatRational(value))).size !== correct.length) return null;
    return { terms, style, correct, written, wrongAt, sameTotal };
  }, 'a flawed rewrite');
}

const termValueOf = (term: ChainTerm): Rational => abbreviate([term])[0];

function firstWrongStep(ctx: Ctx): SignedQuestion {
  const flaw = flawedRewrite(ctx, true);
  const { terms, style, correct, written, wrongAt } = flaw;
  const first = wrongAt[0];
  const termLabel = (term: ChainTerm) => `${term.op ?? ''}${formatOperand(term.operand, style)}`;
  const writtenLabel = (value: Rational, at: number) => (at === 0 ? formatRational(value, style) : signedText(value, style));
  const options = terms.map((term, at) => ({ id: `step${at + 1}`, label: `${at + 1}. ${termLabel(term)} → ${writtenLabel(written[at], at)}` }));
  const traps: Trap[] = options
    .filter((_option, at) => at !== first)
    .map((option) => {
      const at = Number(option.id.slice(4)) - 1;
      return { answer: option.id, messageKey: key(wrongAt.includes(at) ? 'trap.laterError' : 'trap.stepFine') };
    });
  return make(ctx, 'firstWrongStep', {
    promptKey: key(flaw.sameTotal ? 'prompt.firstWrongTotal' : 'prompt.firstWrong'),
    expression: `${formatChain(terms, style)} → ${formatAbbreviated(written, style)}`,
    response: { type: 'choice', options, correctIds: [`step${first + 1}`] },
    explanationKey: key(flaw.sameTotal ? 'explain.firstWrongTotal' : 'explain.firstWrong'),
    explanationValues: {
      step: first + 1,
      term: termLabel(terms[first]),
      right: writtenLabel(correct[first], first),
      wrong: writtenLabel(written[first], first),
      abbr: formatAbbreviated(correct, style),
    },
    steps: [...chainSteps(terms, style), formatAbbreviated(correct, style)],
    traps,
    answerText: options[first].label,
  });
}

function correctRewrite(ctx: Ctx): SignedQuestion {
  const flaw = flawedRewrite(ctx, false);
  const { terms, style, correct, written } = flaw;
  const correctText = formatAbbreviated(correct, style);
  const shownWrong = formatAbbreviated(written, style);
  const traps: Trap[] = flaw.sameTotal ? [] : [{ answer: shownWrong, messageKey: key('trap.repeatedMistake') }];
  return make(ctx, 'correctRewrite', {
    promptKey: key('prompt.correctRewrite'),
    expression: `${formatChain(terms, style)} → ${shownWrong}`,
    response: { type: 'expression', terms: correct, order: 'sequence', style },
    explanationKey: key('explain.correctRewrite'),
    explanationValues: { abbr: correctText },
    steps: [...chainSteps(terms, style), correctText],
    traps,
    answerText: correctText,
  });
}

// --- family 3: evaluate -------------------------------------------------------------------------------------------------

function numericTraps(answer: Rational, style: NumberStyle, candidates: [Rational, string][]): Trap[] {
  const out: Trap[] = [];
  const used = [answer];
  for (const [value, messageKey] of candidates) {
    if (used.some((seen) => eq(seen, value))) continue;
    used.push(value);
    out.push({ answer: formatRational(value, style), messageKey: key(messageKey) });
  }
  return out;
}

function evalChain(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const kind = kindFor(ctx, difficulty === 'advanced' ? ['mixed'] : []);
  const count = termCount(ctx, kind);
  const { terms, style } = drawChain(random, count, kind, maxFor(difficulty), { zero: difficulty === 'basic' ? random() < 0.3 : true });
  const total = chainValue(terms);
  const values = abbreviate(terms);
  const abbr = formatAbbreviated(values, style);
  const wrongs = wrongRewrites(terms);
  const sumOfWrong = (kindName: WrongKind) => sumOf(wrongs.find((wrong) => wrong.kind === kindName)!.values);
  const answerStyle: NumberStyle = style;
  return make(ctx, 'evalChain', {
    promptKey: key('prompt.evalChain'),
    expression: `${chainText(random, terms, style)} = ?`,
    response: { type: 'numeric', accept: { kind: 'equals', values: [total] }, style: answerStyle, example: total },
    explanationKey: key('explain.evalChain'),
    explanationValues: { abbr, answer: formatRational(total, answerStyle) },
    steps: [abbr, `${abbr} = ${formatRational(total, answerStyle)}`],
    traps: numericTraps(total, answerStyle, [
      [sumOfWrong('operandOnly'), 'trap.evalOperandOnly'],
      [sumOfWrong('opOnly'), 'trap.evalOpOnly'],
      [neg(total), 'trap.negated'],
    ]),
    answerText: formatRational(total, answerStyle),
  });
}

/** Running totals, one step per term: `-7+3 = -4`, then `-4+5 = 1`. */
function runningSteps(values: Rational[], style: NumberStyle): string[] {
  const steps: string[] = [];
  let running = values[0];
  for (let at = 1; at < values.length; at += 1) {
    const next = sumOf([running, values[at]]);
    steps.push(`${formatAbbreviated([running, values[at]], style)} = ${formatRational(next, style)}`);
    running = next;
  }
  return steps;
}

function evalAbbrev(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const kind = kindFor(ctx);
  const count = difficulty === 'basic' ? randomInt(random, 2, 3) : difficulty === 'intermediate' ? 4 : randomInt(random, 4, 5);
  const style = STYLE_OF[kind];
  const values = drawSigned(random, kind === 'int' || kind === 'dec' ? count : Math.min(count, 4), kind, maxFor(difficulty), { zero: difficulty === 'basic' ? random() < 0.2 : true });
  const total = sumOf(values);
  const abbr = formatAbbreviated(values, style);
  return make(ctx, 'evalAbbrev', {
    promptKey: key('prompt.evalAbbrev'),
    expression: `${abbr} = ?`,
    response: { type: 'numeric', accept: { kind: 'equals', values: [total] }, style, example: total },
    explanationKey: key('explain.evalAbbrev'),
    explanationValues: { abbr, answer: formatRational(total, style) },
    steps: runningSteps(values, style),
    traps: numericTraps(total, style, [
      [sumOf(values.map(abs)), 'trap.addedMagnitudes'],
      [neg(total), 'trap.negated'],
    ]),
    answerText: formatRational(total, style),
  });
}

interface Grouped {
  value: Rational;
  group: number;
}

/** Advanced: terms that cancel or round off when grouped, written far apart so the student has to look for them. */
function groupEval(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return attempt(() => {
    const kind: Kind = pickRandom(random, ['int', 'int', 'frac', 'dec']);
    const style = STYLE_OF[kind];
    const pairCount = randomInt(random, 1, 2);
    const loose = randomInt(random, 2, 2);
    const magnitudes = drawMagnitudes(random, pairCount + loose, kind, 9);
    const grouped: Grouped[] = [];
    const sums: Rational[] = [];
    for (let at = 0; at < pairCount; at += 1) {
      const m = magnitudes[at];
      const s: Sign = random() < 0.5 ? '-' : '+';
      let pair: [Rational, Rational];
      let pairSum: Rational;
      if (random() < 0.5 || kind === 'int') {
        // cancelling pair: x and -x
        pair = [withSignOf(s, m), neg(withSignOf(s, m))];
        pairSum = ZERO;
      } else {
        // complementary pair of one sign: a + (whole - a) is a round number
        const whole = rat(1);
        const rest = rat(whole.n * m.d - m.n * whole.d, m.d * whole.d);
        if (sign(rest) <= 0) return null;
        pair = [withSignOf(s, m), withSignOf(s, rest)];
        pairSum = pair[0].n < 0 ? neg(whole) : whole;
      }
      grouped.push({ value: pair[0], group: at }, { value: pair[1], group: at });
      sums.push(pairSum);
    }
    const rest = magnitudes.slice(pairCount).map((m) => withSign(random, m));
    // the remaining terms form one group so every group has at least two terms
    rest.forEach((value) => grouped.push({ value, group: pairCount }));
    sums.push(sumOf(rest));
    const order = shuffle(grouped, random);
    // each pair must be apart (otherwise there is nothing to look for)
    for (let group = 0; group < pairCount; group += 1) {
      const at = order.map((item, index) => (item.group === group ? index : -1)).filter((index) => index >= 0);
      if (at[1] - at[0] === 1) return null;
    }
    const values = order.map((item) => item.value);
    if (values.some(isZero) || new Set(values.map((value) => formatRational(value))).size !== values.length) return null;
    // groups in order of first appearance
    const groupOrder: number[] = [];
    for (const item of order) if (!groupOrder.includes(item.group)) groupOrder.push(item.group);
    const groupTexts = groupOrder.map((group) => `(${formatAbbreviated(order.filter((item) => item.group === group).map((item) => item.value), style)})`);
    const total = sumOf(values);
    const groupSums = groupOrder.map((group) => sums[group]);
    const abbr = formatAbbreviated(values, style);
    return make(ctx, 'groupEval', {
      promptKey: key('prompt.groupEval'),
      expression: `${abbr} = ?`,
      response: { type: 'numeric', accept: { kind: 'equals', values: [total] }, style, example: total },
      explanationKey: key('explain.groupEval'),
      explanationValues: { abbr, answer: formatRational(total, style) },
      steps: [groupTexts.join('+'), formatAbbreviated(groupSums, style), formatRational(total, style)],
      traps: numericTraps(total, style, [[sumOf(values.map(abs)), 'trap.addedMagnitudes'], [neg(total), 'trap.negated']]),
      answerText: formatRational(total, style),
    });
  }, 'groupEval');
}

const withSignOf = (s: Sign, value: Rational): Rational => (s === '-' ? neg(value) : value);

// --- family 4: reverse conversion ------------------------------------------------------------------------------------------------

/** `-7+3` written in brackets, term by term: operations all `+` (adding signed numbers) or all `-` (subtracting the opposite). */
function bracketForms(values: Rational[]): { adding: ChainTerm[]; subtracting: ChainTerm[] } {
  return {
    adding: makeChain(values, values.slice(1).map((): Sign => '+')),
    subtracting: makeChain(
      values.map((value, at) => (at === 0 ? value : neg(value))),
      values.slice(1).map((): Sign => '-'),
    ),
  };
}

function buildForm(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const kind = kindFor(ctx);
  const count = difficulty === 'basic' ? 2 : difficulty === 'intermediate' ? randomInt(random, 3, 4) : randomInt(random, 4, 6);
  const values = drawSigned(random, kind === 'int' || kind === 'dec' ? count : Math.min(count, 4), kind, maxFor(difficulty));
  const style = STYLE_OF[kind];
  const abbr = formatAbbreviated(values, style);
  const forms = bracketForms(values);
  return make(ctx, 'buildForm', {
    promptKey: key('prompt.buildForm'),
    expression: abbr,
    response: { type: 'build', terms: values, style },
    explanationKey: key('explain.buildForm'),
    explanationValues: { abbr },
    steps: [`${abbr} = ${formatChain(forms.adding, style)}`, `${abbr} = ${formatChain(forms.subtracting, style)}`],
    answerText: formatChain(forms.adding, style),
  });
}

/** A chain whose terms contribute exactly `values`, in order, each written in a random valid form. */
function randomForm(random: Random, values: Rational[]): ChainTerm[] {
  const ops = values.slice(1).map((): Sign => (random() < 0.5 ? '+' : '-'));
  const operands = values.map((value, at) => (at > 0 && ops[at - 1] === '-' ? neg(value) : value));
  return makeChain(operands, ops);
}

function directRewrite(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return attempt(() => {
    const kind = kindFor(ctx);
    const count = difficulty === 'basic' ? 2 : randomInt(random, 3, 4);
    const style = STYLE_OF[kind];
    const values = drawSigned(random, count, kind, maxFor(difficulty));
    const abbr = formatAbbreviated(values, style);
    const correctChain = randomForm(random, values);
    const text = (chain: ChainTerm[]) => formatChain(chain, style);
    const correctText = text(correctChain);

    const candidates: { values: Rational[]; messageKey: string }[] = [];
    // same numbers, different order: the total survives, the rewrite does not
    const swaps: [number, number][] = [];
    for (let i = 0; i < count; i += 1) for (let j = i + 1; j < count; j += 1) if (!eq(values[i], values[j])) swaps.push([i, j]);
    for (const [i, j] of shuffle(swaps, random).slice(0, 2)) {
      const copy = [...values];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      candidates.push({ values: copy, messageKey: 'trap.reordered' });
    }
    // one number changed
    const changeAt = randomInt(random, 0, count - 1);
    const changed = [...values];
    const bump = abs(values[changeAt]);
    const bigger = kind === 'int' ? sumOf([bump, rat(randomInt(random, 1, 2))]) : sumOf([bump, rat(1, 2)]);
    changed[changeAt] = values[changeAt].n < 0 ? neg(bigger) : bigger;
    candidates.push({ values: changed, messageKey: 'trap.magnitude' });
    // one sign flipped
    shuffle(values.map((_v, at) => at), random).slice(0, 2).forEach((at) => {
      candidates.push({ values: values.map((value, index) => (index === at ? flipSign(value) : value)), messageKey: 'trap.flipOne' });
    });

    const seen = new Set([correctText]);
    const picked: { text: string; messageKey: string }[] = [];
    for (const candidate of candidates) {
      if (sameSequence(candidate.values, values)) continue;
      const wrongText = text(randomForm(random, candidate.values));
      if (seen.has(wrongText)) continue;
      seen.add(wrongText);
      picked.push({ text: wrongText, messageKey: candidate.messageKey });
      if (picked.length === 3) break;
    }
    if (picked.length < 3) return null;
    return make(ctx, 'directRewrite', {
      promptKey: key('prompt.directRewrite'),
      expression: abbr,
      response: { type: 'choice', options: shuffle(optionsFromLabels([correctText, ...picked.map((item) => item.text)]), random), correctIds: [correctText] },
      explanationKey: key('explain.directRewrite'),
      explanationValues: { abbr },
      steps: [`${abbr} = ${correctText}`],
      traps: picked.map((item) => ({ answer: item.text, messageKey: key(item.messageKey) })),
      answerText: correctText,
    });
  }, 'directRewrite');
}

// --- registry and session ------------------------------------------------------------------------------------------------------------

const CORE_MAKERS: Record<string, (ctx: Ctx) => SignedQuestion> = {
  matchAbbrev,
  chooseSigns,
  typeRewrite,
  evalChain,
  evalAbbrev,
  buildForm,
  directRewrite,
  firstWrongStep,
  correctRewrite,
  groupEval,
};

/** ONE question of a family (the mixed review unit calls this). Families outside the core go to the puzzle module. */
export function buildNotationQuestion(input: { family: string; difficulty: SignedDifficulty; random: Random; id: string }): SignedQuestion {
  const maker = CORE_MAKERS[input.family];
  if (maker) return maker({ random: input.random, difficulty: input.difficulty, id: input.id });
  return buildPuzzleQuestion(input);
}

export interface NotationInput {
  difficulty: SignedDifficulty;
  count: number;
  seed?: number;
  mode?: 'practice' | 'challenge';
}

export function generateNotationQuestions({ difficulty, count, seed }: NotationInput) {
  const resolvedSeed = seed ?? newSeed();
  const order = shuffle(NOTATION_FAMILIES[difficulty], createSeededRandom(resolvedSeed ^ 0x5bd1e995));
  return buildSession(count, resolvedSeed, (index, random) => {
    const family = index < order.length ? order[index] : pickRandom(random, order);
    const id = `notation-${difficulty}-${index}-${family}-${randomInt(random, 0, 99999)}`;
    return buildNotationQuestion({ family, difficulty, random, id });
  });
}

export const notationActivity = defineSignedActivity({
  id: 'signedNotation',
  i18nPrefix: 'signedFoundation.notation',
  rulesVersion: 1,
  fluency: false,
  generate: generateNotationQuestions,
});
