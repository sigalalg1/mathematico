/**
 * Helpers shared by the multiplication, division, four-operation and
 * precedence generators: question factories, sign/verdict option sets and —
 * most importantly — the enumeration that decides statements about unknown
 * numbers ("always / sometimes / never", "what sign can it have?").
 *
 * Nothing here trusts a hand-written answer for an abstract claim: a claim is
 * evaluated over every sample number (integers, halves and thirds, so values
 * inside (-1, 1) and exactly ±1 are always represented) that fits its givens.
 */
import { abs, add, cmp, eq, formatRational, neg, rat, sign, sub, type NumberStyle, type Rational } from '../rational';
import { UNDEFINED, applyOp, bin, display, evaluate, isUndefined, normalize, num, toText, vr, absN, type Node, type Op, type Value } from '../exprTree';
import { trace } from '../exprSolver';
import { satisfies, type ChoiceOption, type Constraint, type OpenCondition, type ResponseSpec, type SignedDifficulty, type SignedQuestion, type SignedUnit, type Trap } from '../question';
import { randomInt, textOf, type Random } from '../generatorKit';

export interface Ctx {
  random: Random;
  difficulty: SignedDifficulty;
  id: string;
}

export type Body = Omit<SignedQuestion, 'id' | 'unit' | 'family' | 'difficulty'>;

export function factory(unit: SignedUnit) {
  return (ctx: Ctx, family: string, body: Body): SignedQuestion => ({ id: ctx.id, unit, family, difficulty: ctx.difficulty, ...body });
}

export const t = textOf;
/** A value as a bracketed term: negatives and mixed numbers get brackets. */
export const par = (value: Rational, style: NumberStyle = 'auto'): string => display(value.n < 0 || (style === 'mixed' && value.d !== 1) ? `(${t(value, style)})` : t(value, style));
export const dsp = (value: Rational, style: NumberStyle = 'auto'): string => display(t(value, style));

export const numeric = (answer: Rational, style: NumberStyle): ResponseSpec => ({
  type: 'numeric',
  accept: { kind: 'equals', values: [answer] },
  style,
  example: answer,
});

export function dedupeTraps(traps: Trap[], correct: string[]): Trap[] {
  const seen = new Set(correct);
  const out: Trap[] = [];
  for (const trap of traps) {
    if (seen.has(trap.answer)) continue;
    seen.add(trap.answer);
    out.push(trap);
  }
  return out;
}

export const nonZeroInt = (random: Random, limit: number): Rational => {
  const magnitude = randomInt(random, 1, limit);
  return rat(random() < 0.5 ? -magnitude : magnitude);
};

/** An integer in [-limit, limit] where zero shows up about one time in `zeroOneIn`. */
export const signedInt = (random: Random, limit: number, zeroOneIn = 0): Rational =>
  zeroOneIn > 0 && random() < 1 / zeroOneIn ? rat(0) : nonZeroInt(random, limit);

export const withSign = (magnitude: Rational, negative: boolean): Rational => (negative ? neg(abs(magnitude)) : abs(magnitude));

// --- shared answer sets ----------------------------------------------------------------------------

const common = (name: string): string => `signedFoundation.signedMulDiv.${name}`;

export const SIGN_OPTIONS: ChoiceOption[] = ['positive', 'negative', 'zero'].map((id) => ({ id, labelKey: common(`sign.${id}`) }));
export const SIGN_OPTIONS_UNKNOWN: ChoiceOption[] = [
  ...SIGN_OPTIONS,
  { id: 'unknown', labelKey: common('sign.unknown') },
];
export const SIGN_OPTIONS_UNDEFINED: ChoiceOption[] = [...SIGN_OPTIONS_UNKNOWN, { id: 'undefined', labelKey: common('sign.undefined') }];
export const STATEMENT_OPTIONS: ChoiceOption[] = ['always', 'sometimes', 'never'].map((id) => ({ id, labelKey: common(`stmt.${id}`) }));
export const VERDICT_OPTIONS: ChoiceOption[] = ['true', 'false', 'cannot'].map((id) => ({ id, labelKey: common(`verdict.${id}`) }));
export const MAGNITUDE_OPTIONS: ChoiceOption[] = ['smaller', 'equal', 'larger'].map((id) => ({ id, labelKey: common(`magnitude.${id}`) }));
export const COUNT_OPTIONS: ChoiceOption[] = ['none', 'one', 'many'].map((id) => ({ id, labelKey: common(`count.${id}`) }));
export const UNDEFINED_OPTION: ChoiceOption = { id: 'undefined', labelKey: common('undefinedWord') };

export const signWord = (value: Rational): 'positive' | 'negative' | 'zero' => (sign(value) > 0 ? 'positive' : sign(value) < 0 ? 'negative' : 'zero');

export const signTraps = (correct: string, messageKeys: Partial<Record<string, string>>, options: ChoiceOption[]): Trap[] =>
  options
    .filter((option) => option.id !== correct)
    .map((option) => ({ answer: option.id, messageKey: messageKeys[option.id] ?? common('trap.signGeneric') }));

// --- statements about unknowns -----------------------------------------------------------------------

/** Numbers tried for each unknown: integers, halves and thirds — so |x| < 1, ±1 and 0 are all there. */
export const SAMPLES: Rational[] = (() => {
  const out: Rational[] = [];
  for (let n = -6; n <= 6; n += 1) out.push(rat(n));
  for (const twice of [-5, -3, -1, 1, 3, 5]) out.push(rat(twice, 2));
  for (const third of [-2, -1, 1, 2]) out.push(rat(third, 3));
  return out;
})();

export const CMP_GLYPH: Record<OpenCondition['cmp'], string> = { '<': '<', '<=': '≤', '=': '=', '>=': '≥', '>': '>', '!=': '≠' };

export function conditionText(condition: OpenCondition): string {
  return `${toText(condition.left)} ${CMP_GLYPH[condition.cmp]} ${toText(condition.right)}`;
}

export function holdsFor(condition: OpenCondition, env: Record<string, Rational>): boolean | null {
  const left = evaluate(condition.left, env);
  const right = evaluate(condition.right, env);
  if (isUndefined(left) || isUndefined(right)) return null;
  const c = cmp(left, right);
  return { '<': c < 0, '<=': c <= 0, '=': c === 0, '>=': c >= 0, '>': c > 0, '!=': c !== 0 }[condition.cmp];
}

/** Said in words-free maths: `a < 0`, `b ≠ 0`, `|a| < 1`. Only the constraint kinds the generators use. */
export function constraintText(name: string, constraint: Constraint): string {
  switch (constraint.kind) {
    case 'sign':
      return `${name} ${{ positive: '> 0', negative: '< 0', nonnegative: '≥ 0', nonpositive: '≤ 0' }[constraint.sign]}`;
    case 'absLess':
      return `|${name}| ${constraint.inclusive ? '≤' : '<'} ${t(constraint.bound)}`;
    case 'absGreater':
      return `|${name}| ${constraint.inclusive ? '≥' : '>'} ${t(constraint.bound)}`;
    case 'not':
      if (constraint.of.kind === 'equals' && constraint.of.values.length === 1) return `${name} ≠ ${dsp(constraint.of.values[0])}`;
      throw new Error('unsupported constraint text');
    case 'equals':
      if (constraint.values.length === 1) return `${name} = ${dsp(constraint.values[0])}`;
      throw new Error('unsupported constraint text');
    default:
      throw new Error('unsupported constraint text');
  }
}

export const NONZERO: Constraint = { kind: 'not', of: { kind: 'equals', values: [rat(0)] } };
export const POSITIVE: Constraint = { kind: 'sign', sign: 'positive' };
export const NEGATIVE: Constraint = { kind: 'sign', sign: 'negative' };

export interface Statement {
  vars: string[];
  domains: Constraint[];
  condition: OpenCondition;
}

export type Verdict = 'always' | 'sometimes' | 'never';

export interface Classification {
  verdict: Verdict;
  /** Samples where the statement holds / fails (first found), for explanations. */
  holds: Rational[] | null;
  fails: Rational[] | null;
  checked: number;
}

const classificationCache = new Map<string, Classification>();

/** Decides a statement over every sample that fits the givens. Pairs where it is undefined are skipped. */
export function classify(statement: Statement): Classification {
  const key = JSON.stringify(statement);
  const cached = classificationCache.get(key);
  if (cached) return cached;
  const pools = statement.vars.map((_, index) => SAMPLES.filter((value) => !statement.domains[index] || satisfies(value, statement.domains[index])));
  let holds: Rational[] | null = null;
  let fails: Rational[] | null = null;
  let checked = 0;
  const env: Record<string, Rational> = {};
  const visit = (depth: number, picked: Rational[]): void => {
    if (depth === statement.vars.length) {
      const result = holdsFor(statement.condition, env);
      if (result === null) return;
      checked += 1;
      if (result && !holds) holds = [...picked];
      if (!result && !fails) fails = [...picked];
      return;
    }
    for (const value of pools[depth]) {
      env[statement.vars[depth]] = value;
      visit(depth + 1, [...picked, value]);
    }
  };
  visit(0, []);
  if (checked === 0) throw new Error('statement is never defined over the samples');
  const verdict: Verdict = holds && fails ? 'sometimes' : holds ? 'always' : 'never';
  const result = { verdict, holds, fails, checked };
  classificationCache.set(key, result);
  return result;
}

export function statementText(statement: Statement): { givens: string; claim: string } {
  const givens = statement.vars
    .map((name, index) => (statement.domains[index] ? constraintText(name, statement.domains[index]) : null))
    .filter((text): text is string => text !== null)
    .join(', ');
  return { givens, claim: conditionText(statement.condition) };
}

// --- what can the sign be? ---------------------------------------------------------------------------

export interface Fact {
  text: string;
  test: (env: Record<string, Rational>) => boolean;
}

export type SignOutcome = 'positive' | 'negative' | 'zero' | 'undefined';

/** Every sign (or "undefined") the expression can have over the samples that satisfy all the facts. */
export function signOutcomes(vars: string[], facts: Fact[], expression: Node): Set<SignOutcome> {
  const key = JSON.stringify([vars, facts.map((fact) => fact.text), expression]);
  const cached = outcomeCache.get(key);
  if (cached) return cached;
  const outcomes = new Set<SignOutcome>();
  const env: Record<string, Rational> = {};
  const visit = (depth: number): void => {
    if (depth === vars.length) {
      if (!facts.every((fact) => fact.test(env))) return;
      const value = evaluate(expression, env);
      outcomes.add(isUndefined(value) ? 'undefined' : signWord(value));
      return;
    }
    for (const value of SAMPLES) {
      env[vars[depth]] = value;
      visit(depth + 1);
    }
  };
  visit(0);
  outcomeCache.set(key, outcomes);
  return outcomes;
}

const outcomeCache = new Map<string, Set<SignOutcome>>();

const named = (name: string, test: (value: Rational) => boolean): ((env: Record<string, Rational>) => boolean) => (env) => test(env[name]);

export const factOf = {
  negative: (name: string): Fact => ({ text: `${name} < 0`, test: named(name, (v) => sign(v) < 0) }),
  positive: (name: string): Fact => ({ text: `${name} > 0`, test: named(name, (v) => sign(v) > 0) }),
  nonzero: (name: string): Fact => ({ text: `${name} ≠ 0`, test: named(name, (v) => sign(v) !== 0) }),
  zero: (name: string): Fact => ({ text: `${name} = 0`, test: named(name, (v) => sign(v) === 0) }),
  less: (a: string, b: string): Fact => ({ text: `${a} < ${b}`, test: (env) => cmp(env[a], env[b]) < 0 }),
  absLess: (a: string, b: string): Fact => ({ text: `|${a}| < |${b}|`, test: (env) => cmp(abs(env[a]), abs(env[b])) < 0 }),
  absEqual: (a: string, b: string): Fact => ({ text: `|${a}| = |${b}|`, test: (env) => eq(abs(env[a]), abs(env[b])) }),
  absBelowOne: (a: string): Fact => ({ text: `|${a}| < 1`, test: named(a, (v) => cmp(abs(v), rat(1)) < 0) }),
  absAboveOne: (a: string): Fact => ({ text: `|${a}| > 1`, test: named(a, (v) => cmp(abs(v), rat(1)) > 0) }),
};

/** The verdict word for a set of outcomes: a single sign, "undefined", or "unknown" (cannot be determined). */
export function outcomeVerdict(outcomes: Set<SignOutcome>): string {
  if (outcomes.size === 0) throw new Error('the facts contradict each other');
  return outcomes.size === 1 ? [...outcomes][0] : 'unknown';
}

// --- small expression builders -------------------------------------------------------------------------

export const times = (...factors: Node[]): Node => factors.slice(1).reduce((left, right) => bin('×', left, right), factors[0]);
export const N = (value: number | Rational, style?: NumberStyle): Node => num(value, style);
export const cond = (left: Node, op: OpenCondition['cmp'], right: Node): OpenCondition => ({ left, cmp: op, right });
export { vr, absN, add, sub, UNDEFINED, formatRational };

export const comparatorOptions = (): ChoiceOption[] => [
  { id: '<', label: '<' },
  { id: '=', label: '=' },
  { id: '>', label: '>' },
];

// --- shared question bodies: facts, statements, counterexamples -------------------------------------------------

export interface InferPools {
  vars: string[];
  expressions: Node[];
  facts: Fact[];
  /** Offer "undefined" as an answer (division). */
  allowUndefined?: boolean;
}

const FALLBACK_FACT = (name: string): Fact => factOf.negative(name);

/** "Given these facts, what sign can the expression have?" — decided by enumeration, "cannot determine" included. */
export function inferSignBody(ctx: Ctx, pools: InferPools, wantDetermined: boolean): Body {
  const { random } = ctx;
  const options = pools.allowUndefined ? SIGN_OPTIONS_UNDEFINED : SIGN_OPTIONS_UNKNOWN;
  let chosen: { facts: Fact[]; expression: Node; verdict: string } | null = null;
  for (let attempt = 0; attempt < 200 && !chosen; attempt += 1) {
    const facts = shuffleCopy(pools.facts, random).slice(0, randomInt(random, 1, 3));
    const expression = pools.expressions[randomInt(random, 0, pools.expressions.length - 1)];
    const outcomes = signOutcomes(pools.vars, facts, expression);
    if (outcomes.size === 0) continue;
    if ((outcomes.size === 1) !== wantDetermined) continue;
    chosen = { facts, expression, verdict: outcomeVerdict(outcomes) };
  }
  if (!chosen) {
    const facts = [FALLBACK_FACT(pools.vars[0])];
    const expression = pools.expressions[0];
    chosen = { facts, expression, verdict: outcomeVerdict(signOutcomes(pools.vars, facts, expression)) };
  }
  const factText = chosen.facts.map((fact) => fact.text).join(', ');
  const exprText = toText(chosen.expression);
  return {
    promptKey: common('prompt.inferSign'),
    promptValues: { facts: display(factText), expr: exprText },
    response: { type: 'choice', options, correctIds: [chosen.verdict] },
    explanationKey: common(`explain.inferSign.${chosen.verdict}`),
    explanationValues: { facts: display(factText), expr: exprText },
    traps: options.filter((option) => option.id !== chosen!.verdict).map((option) => ({ answer: option.id, messageKey: common(option.id === 'unknown' ? 'trap.inferSureTooSoon' : 'trap.inferGeneric') })),
    answerText: chosen.verdict,
  };
}

function shuffleCopy<T>(items: readonly T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const shuffled = shuffleCopy;

const VERDICT_TO_CLAIM: Record<Verdict, string> = { always: 'true', sometimes: 'cannot', never: 'false' };

/** "Is it always, sometimes or never true?" (or true / false / cannot be determined). */
export function statementBody(ctx: Ctx, pool: Statement[], wanted: Verdict | null, claimStyle = false): Body {
  const { random } = ctx;
  const candidates = pool.map((statement) => ({ statement, result: classify(statement) }));
  const matching = wanted ? candidates.filter((entry) => entry.result.verdict === wanted) : candidates;
  const source = matching.length > 0 ? matching : candidates;
  const { statement, result } = source[randomInt(random, 0, source.length - 1)];
  const { givens, claim } = statementText(statement);
  const options = claimStyle ? VERDICT_OPTIONS : STATEMENT_OPTIONS;
  const answer = claimStyle ? VERDICT_TO_CLAIM[result.verdict] : result.verdict;
  const show = (values: Rational[] | null): string => (values ? statement.vars.map((name, index) => `${name} = ${dsp(values[index])}`).join(', ') : '');
  return {
    promptKey: common(givens ? (claimStyle ? 'prompt.claimGivens' : 'prompt.statementGivens') : claimStyle ? 'prompt.claim' : 'prompt.statement'),
    promptValues: { givens: display(givens), claim: display(claim) },
    expression: display(claim),
    response: { type: 'choice', options, correctIds: [answer] },
    explanationKey: common(`explain.statement.${result.verdict}`),
    explanationValues: { holds: display(show(result.holds)), fails: display(show(result.fails)), claim: display(claim) },
    traps: options.filter((option) => option.id !== answer).map((option) => ({ answer: option.id, messageKey: common(`trap.statement.${option.id}`) })),
    answerText: answer,
  };
}

/** "Find numbers that show the claim is false." Open: any numbers that fit the givens and break the claim count. */
export function counterexampleBody(ctx: Ctx, pool: Statement[]): Body {
  const { random } = ctx;
  const candidates = pool.map((statement) => ({ statement, result: classify(statement) })).filter((entry) => entry.result.fails);
  const { statement, result } = candidates[randomInt(random, 0, candidates.length - 1)];
  const { givens, claim } = statementText(statement);
  const example = result.fails!;
  return {
    promptKey: common(givens ? 'prompt.counterexampleGivens' : 'prompt.counterexample'),
    promptValues: { givens: display(givens), claim: display(claim) },
    expression: display(claim),
    response: {
      type: 'open',
      vars: statement.vars,
      domains: statement.domains,
      holds: false,
      conditions: [statement.condition],
      style: 'auto',
      example,
    },
    explanationKey: common('explain.counterexample'),
    explanationValues: { example: display(statement.vars.map((name, index) => `${name} = ${dsp(example[index])}`).join(', ')), claim: display(claim) },
    answerText: display(statement.vars.map((name, index) => `${name} = ${dsp(example[index])}`).join(', ')),
  };
}

// --- word-problem scenarios -------------------------------------------------------------------------------------

export const SCENARIOS = ['temp', 'balance', 'altitude'] as const;
export type Scenario = (typeof SCENARIOS)[number];

export const sgn = (value: Rational): string => (sign(value) > 0 ? `+${dsp(value)}` : dsp(value));
export { cmp as compareRationals };

// --- worked solutions ------------------------------------------------------------------------------------------

/** The expression after each step of a worked solution: `24 ÷ 6 ÷ 2`, `4 ÷ 2`, `2`. Ends with "undefined" when it is. */
export function traceLines(tree: Node, undefinedText = 'undefined'): string[] {
  const { steps, end, outcome } = trace(tree);
  const lines = [toText(normalize(tree))];
  for (const step of steps.slice(1)) lines.push(toText(step.before));
  lines.push(outcome === 'undefined' ? undefinedText : toText(end));
  return lines;
}

/** A value as a reciprocal node: `1/b` already reduced, with the sign carried by the number. */
export function reciprocalOf(value: Rational): Rational {
  if (value.n === 0) throw new Error('zero has no reciprocal');
  return rat(value.d * (value.n < 0 ? -1 : 1), Math.abs(value.n));
}

/** Right-nested evaluation of a chain: x0 op1 (x1 op2 (x2 ...)). Used as a "wrong way round" trap. */
export function foldRight(operands: Rational[], ops: Op[]): Value {
  let acc: Value = operands[operands.length - 1];
  for (let index = ops.length - 1; index >= 0; index -= 1) {
    if (isUndefined(acc)) return acc;
    acc = applyOp(ops[index], operands[index], acc);
  }
  return acc;
}
