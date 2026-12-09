/**
 * Helpers shared by the powers and square-root generators: how maths is shown
 * in prose, builders for the small trees these units use, answer sets for
 * choice questions, the "tap the next operation" body and the exact comparison
 * of two values.
 */
import { abs, cmp, rat, type NumberStyle, type Rational } from '../rational';
import { display, getAt, neg1, num, operationPaths, pathKey, pw, toText, type Node, type Path } from '../exprTree';
import { readyPaths, whyNotReady } from '../exprSolver';
import { pickReasonKey, type ChoiceOption, type SignedQuestion, type Trap } from '../question';
import { comparisonOf, optionsFromLabels } from '../generatorKit';
import { traceLines, type Ctx } from './mulDivKit';

export const SUPERSCRIPT_DIGITS = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];

/** Text for a sentence: `^2` becomes a superscript, so a prompt reads `(−3)²` instead of `(−3)^2`. */
export const prose = (text: string): string => display(text).replace(/\^(\d+)/g, (_, digits: string) => [...digits].map((d) => SUPERSCRIPT_DIGITS[Number(d)]).join(''));

/** A tree as it is written in a sentence. */
export const proseOf = (tree: Node): string => prose(toText(tree));

/** `base ^ exp` as a tree. A negative or fractional base is bracketed when printed. */
export const power = (base: number | Rational, exp: number, style?: NumberStyle): Node => pw(num(base, style), exp);
/** `−base ^ exp`: the minus is applied after the power. */
export const minusPower = (base: number, exp: number): Node => neg1(pw(num(base), exp));

/** A choice option set from translated ids: `prefix.id`. */
export const keyOptions = (prefix: string, ids: string[]): ChoiceOption[] => ids.map((id) => ({ id, labelKey: `${prefix}.${id}` }));

/** Options that are written maths (their ids are their labels). */
export const mathOptions = (labels: string[]): ChoiceOption[] => optionsFromLabels(labels);

export const COMPARE_GLYPH = { '<': '<', '=': '=', '>': '>' } as const;
export const compareValues = (left: Rational, right: Rational): '<' | '=' | '>' => comparisonOf(left, right);

/** Wrong options of a choice question as traps, each with the message for the idea behind it. */
export function trapsFor(options: ChoiceOption[], correct: string[], messageOf: (id: string) => string): Trap[] {
  return options.filter((option) => !correct.includes(option.id)).map((option) => ({ answer: option.id, messageKey: messageOf(option.id) }));
}

/** All integers whose `exp`-th power equals `value` (independent of the generator's own root search): used to state the full solution set. */
export function integerBases(value: Rational, exp: number, limit = 40): Rational[] {
  const out: Rational[] = [];
  for (let x = -limit; x <= limit; x += 1) {
    const result = x ** exp;
    if (result === value.n / value.d) out.push(rat(x));
  }
  return out;
}

export const magnitudeAtMost = (value: Rational, limit: number): boolean => cmp(abs(value), rat(limit)) <= 0;

function opText(tree: Node, path: Path): string {
  const node = getAt(tree, path);
  return node ? prose(toText(node)) : '';
}

/**
 * "Tap the operation that comes next" over a tree with powers or roots. Every
 * ready operation is correct (independent powers can go in either order);
 * each other operation is a trap that explains why it must wait.
 */
export function pickOpQuestion(
  make: (ctx: Ctx, family: string, body: Omit<SignedQuestion, 'id' | 'unit' | 'family' | 'difficulty'>) => SignedQuestion,
  ctx: Ctx,
  tree: Node,
  family: string,
): SignedQuestion {
  const ready = readyPaths(tree);
  const all = operationPaths(tree);
  const wrong = all.filter((path) => !ready.some((candidate) => pathKey(candidate) === pathKey(path)));
  return make(ctx, family, {
    promptKey: 'signedFoundation.precedence.prompt.nextOp',
    tree,
    expression: toText(tree),
    response: { type: 'pickOp', tree },
    explanationKey: ready.length > 1 ? 'signedFoundation.precedence.explain.pickMany' : 'signedFoundation.precedence.explain.pickOne',
    explanationValues: { op: ready.map((path) => opText(tree, path)).join('  /  ') },
    steps: traceLines(tree).slice(0, 3),
    traps: wrong.map((path) => ({ answer: pathKey(path), messageKey: pickReasonKey(whyNotReady(tree, path)) })),
    answerText: ready.map((path) => opText(tree, path)).join(' / '),
  });
}
