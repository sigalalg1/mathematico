/**
 * G7A-06 (textbook gap, ch. 17 ex. 37-39 and the example on p. 198) —
 * building an expression from a CONSTRAINT. Two numbers whose sum is 20 are
 * `a` and `20 − a`; 50 seedlings in two beds give `a` and `50 − a`, and the
 * total yield `2a + 3(50 − a)`; three consecutive numbers are `x`, `x + 1`,
 * `x + 2`. The answer is typed and decided by exact polynomial equivalence, so
 * every correct way of writing it is accepted (`20 − a`, `−a + 20`, `20 + (−a)`).
 *
 * Nothing here trusts a closed formula alone: each target is re-evaluated at
 * several values of the variable and compared with a count made from the story.
 */
import { eq, rat, type Rational } from '../rational';
import { evaluate, isUndefined } from '../exprTree';
import { pickRandom, randomInt, type Random } from '../generatorKit';
import type { SignedQuestion, Trap } from '../question';
import { simplifiedText, type AlgExprResponse } from '../algebra/algExpr';
import { type Ctx } from './mulDivKit';
import { K, T, choiceOf, makeFor, pickMany, sameEverywhere, type Option } from './algKit';
import { book } from './algBook';

const make = makeFor('algWords');
const C = (name: string): string => K(`constraint.${name}`);

const VARS = ['a', 'x', 'n', 'k'];

/** The exact value of an expression in one variable at a whole number. */
function at(text: string, v: string, value: number): Rational {
  const result = evaluate(T(text, [v]), { [v]: rat(value) });
  if (isUndefined(result)) throw new Error(`constraint: ${text} is undefined at ${v} = ${value}`);
  return result;
}

interface Wrong {
  text: string;
  key: string;
}

/** Traps that are really wrong (a candidate equal to the target for every input is dropped). */
function wrongTraps(target: string, wrongs: Wrong[], vars: string[]): Wrong[] {
  const seen = new Set<string>();
  return wrongs.filter((wrong) => {
    if (sameEverywhere(wrong.text, target, vars) || seen.has(book(wrong.text, vars))) return false;
    seen.add(book(wrong.text, vars));
    return true;
  });
}

function typed(ctx: Ctx, family: string, v: string, target: string, wrongs: Wrong[], prompt: { key: string; values: Record<string, string | number>; refs?: SignedQuestion['promptRefs'] }): SignedQuestion {
  const response: AlgExprResponse = { type: 'algExpr', vars: [v], accept: { kind: 'equivalent', to: target }, example: target };
  const traps: Trap[] = wrongTraps(target, wrongs, [v]).map((wrong) => ({ answer: wrong.text, messageKey: C(`trap.${wrong.key}`) }));
  return make(ctx, family, {
    promptKey: prompt.key,
    promptValues: prompt.values,
    ...(prompt.refs ? { promptRefs: prompt.refs } : {}),
    response,
    explanationKey: C('x.typed'),
    explanationValues: { answer: book(target, [v]) },
    traps,
    answerText: book(target, [v]),
  });
}

// --- a quantity split in two -----------------------------------------------------------------------------------------------

type OtherKind = 'numbers' | 'pupils' | 'ribbon' | 'pockets' | 'beds' | 'diff' | 'product' | 'times';
const PLAIN: OtherKind[] = ['numbers', 'pupils', 'ribbon', 'pockets', 'beds'];

function otherSpec(kind: OtherKind, S: number, v: string, k: number): { target: string; wrongs: Wrong[] } {
  switch (kind) {
    case 'diff':
      return {
        target: `${v}−(${S}−${v})`,
        wrongs: [
          { text: `${S}−${v}`, key: 'onlySecond' },
          { text: `(${S}−${v})−${v}`, key: 'reversedDifference' },
          { text: `${v}−${S}−${v}`, key: 'noBrackets' },
        ],
      };
    case 'product':
      return {
        target: `${v}(${S}−${v})`,
        wrongs: [
          { text: `${S}−${v}`, key: 'onlySecond' },
          { text: `${v}×${S}`, key: 'forgotRest' },
          { text: `${v}(${S}+${v})`, key: 'added' },
        ],
      };
    case 'times':
      return {
        target: `${k}(${S}−${v})`,
        wrongs: [
          { text: `${k}×${S}−${v}`, key: 'noBrackets' },
          { text: `${S}−${k}${v}`, key: 'multipliedFirst' },
          { text: `${k}(${v}−${S})`, key: 'swapped' },
        ],
      };
    default:
      return {
        target: `${S}−${v}`,
        wrongs: [
          { text: `${v}−${S}`, key: 'swapped' },
          { text: `${S}+${v}`, key: 'added' },
          { text: `${S}${v}`, key: 'timesInstead' },
        ],
      };
  }
}

/** Counts made from the story itself: the first part is `first`, so the rest is `S - first`; the target must agree at every value. */
function checkOther(kind: OtherKind, S: number, v: string, k: number, target: string): void {
  for (let first = -3; first <= S + 3; first += 1) {
    const second = S - first;
    const expected = { numbers: second, pupils: second, ribbon: second, pockets: second, beds: second, diff: first - second, product: first * second, times: k * second }[kind];
    if (!eq(at(target, v, first), rat(expected))) throw new Error(`constraint ${kind}: ${target} at ${v}=${first} is not ${expected}`);
  }
}

export function constraintOther(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const v = pickRandom(random, VARS);
  const S = pickRandom(random, [20, 30, 40, 50, 60, 100]);
  const k = pickRandom(random, [2, 3, 5]);
  const kind: OtherKind = difficulty === 'advanced' ? pickRandom(random, ['diff', 'product', 'times', 'beds'] as OtherKind[]) : pickRandom(random, PLAIN);
  const { target, wrongs } = otherSpec(kind, S, v, k);
  checkOther(kind, S, v, k, target);
  return typed(ctx, 'constraintOther', v, target, wrongs, { key: C(`q.other.${kind}`), values: { S, v, k } });
}

// --- totals over two groups --------------------------------------------------------------------------------------------------

type TotalStory = 'beds' | 'tickets' | 'pens';
const TOTAL_STORIES: TotalStory[] = ['beds', 'tickets', 'pens'];

interface Total {
  story: TotalStory;
  v: string;
  N: number;
  p: number;
  q: number;
  target: string;
  wrongs: Wrong[];
}

function total(random: Random): Total {
  const story = pickRandom(random, TOTAL_STORIES);
  const v = pickRandom(random, VARS);
  const N = pickRandom(random, [20, 30, 40, 50, 60, 100]);
  const p = randomInt(random, 2, 6);
  let q = randomInt(random, 2, 9);
  if (q === p) q = q === 9 ? 3 : q + 1;
  const target = `${p}${v}+${q}(${N}−${v})`;
  // Counts from the story: v in the first group, N - v in the second, p each and q each.
  for (let first = 0; first <= N; first += 1) {
    if (!eq(at(target, v, first), rat(p * first + q * (N - first)))) throw new Error(`total ${target} at ${first}`);
  }
  return {
    story,
    v,
    N,
    p,
    q,
    target,
    wrongs: [
      { text: `${p}${v}+${q}×${N}`, key: 'forgotRest' },
      { text: `(${p}+${q})${v}`, key: 'sameCount' },
      { text: `${p}${v}+${q}−${v}`, key: 'noBrackets' },
      { text: `${q}${v}+${p}(${N}−${v})`, key: 'swappedPrices' },
    ],
  };
}

const totalPrompt = (t: Total) => ({ key: C(`q.total.${t.story}`), values: { N: t.N, v: t.v, p: t.p, q: t.q } });

export function constraintTotal(ctx: Ctx): SignedQuestion {
  const t = total(ctx.random);
  return typed(ctx, 'constraintTotal', t.v, t.target, t.wrongs, totalPrompt(t));
}

export function constraintChoice(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const t = total(random);
  const wrongs = wrongTraps(t.target, t.wrongs, [t.v]);
  const right = book(t.target, [t.v]);
  const options: Option[] = [
    { id: right, right: true },
    ...pickMany(wrongs, 3, random).map((wrong) => ({ id: book(wrong.text, [t.v]), why: C(`trap.${wrong.key}`) })),
  ];
  const { response, traps, answerText } = choiceOf(options, random);
  const prompt = totalPrompt(t);
  return make(ctx, 'constraintChoice', {
    promptKey: prompt.key,
    promptValues: prompt.values,
    response,
    explanationKey: C('x.typed'),
    explanationValues: { answer: right },
    traps,
    answerText,
  });
}

// --- consecutive numbers -----------------------------------------------------------------------------------------------------------

type Step = 1 | 2;
type Spot = 'smallest' | 'middle' | 'largest';
const SPOTS: Spot[] = ['smallest', 'middle', 'largest'];
const OFFSET: Record<Spot, number> = { smallest: 0, middle: 1, largest: 2 };

/** `2x` plus an offset as trusted text (`2x+1`, `2x−2`, `x`). */
function withOffset(anchor: string, offset: number): string {
  if (offset === 0) return anchor;
  return `${anchor}${offset > 0 ? '+' : '−'}${Math.abs(offset)}`;
}

export function consecutive(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const advanced = difficulty === 'advanced';
  const kind = pickRandom(random, advanced ? (['consecutive', 'even', 'odd', 'even', 'odd'] as const) : (['consecutive'] as const));
  const step: Step = kind === 'consecutive' ? 1 : 2;
  const v = pickRandom(random, VARS);
  const anchors = kind === 'odd' ? [v, `2${v}+1`] : kind === 'even' ? [v, `2${v}`] : advanced ? [v, `2${v}`, `2${v}+1`] : [v, v, `2${v}`];
  const anchor = pickRandom(random, anchors);
  const given = pickRandom(random, SPOTS);
  const asks: (Spot | 'sum')[] = advanced ? [...SPOTS.filter((spot) => spot !== given), 'sum', 'sum'] : SPOTS.filter((spot) => spot !== given);
  const ask = pickRandom(random, asks);
  const expressionAt = (spot: Spot, stepSize: number = step) => withOffset(anchor, (OFFSET[spot] - OFFSET[given]) * stepSize);
  // The example answer is shown in its simplest form (`2x + 3`, `3x + 3`), however the student writes theirs.
  const raw = ask === 'sum' ? SPOTS.map((spot) => expressionAt(spot)).join('+') : expressionAt(ask);
  const target = simplifiedText(T(raw, [v])) ?? raw;
  // The truth, from the story: positions are consecutive numbers `step` apart, so the numbers are n, n + step, n + 2 step.
  for (let value = -3; value <= 6; value += 1) {
    const anchorValue = at(anchor, v, value);
    const first = anchorValue.n / anchorValue.d - OFFSET[given] * step;
    const wanted = ask === 'sum' ? 3 * first + 3 * step : first + OFFSET[ask] * step;
    if (!eq(at(target, v, value), rat(wanted))) throw new Error(`consecutive ${anchor}/${given}/${ask}: ${target} at ${value}`);
  }
  const wrongs: Wrong[] = [];
  if (ask !== 'sum') {
    const offset = (OFFSET[ask] - OFFSET[given]) * step;
    if (step === 2) wrongs.push({ text: withOffset(anchor, offset / 2), key: 'stepOne' });
    wrongs.push({ text: withOffset(anchor, -offset), key: 'wrongDirection' });
    if (anchor === `2${v}`) wrongs.push({ text: `2(${withOffset(v, offset)})`, key: 'bracketAnchor' });
  } else {
    wrongs.push({ text: `3(${anchor})`, key: 'allEqual' });
    if (step === 2) wrongs.push({ text: SPOTS.map((spot) => expressionAt(spot, 1)).join('+'), key: 'stepOne' });
    wrongs.push({ text: SPOTS.map((spot) => `(${expressionAt(spot)})`).join('×'), key: 'productForSum' });
  }
  return typed(ctx, 'consecutive', v, target, wrongs, {
    key: C('q.consecutive'),
    values: {},
    refs: {
      kind: { key: C(`consecutive.kind.${kind}`) },
      given: { key: C(`consecutive.given.${given}`), values: { e: book(anchor, [v]) } },
      ask: { key: C(`consecutive.ask.${ask}`) },
    },
  });
}

export const CONSTRAINT_BUILDERS: Record<string, (ctx: Ctx) => SignedQuestion> = { constraintOther, constraintTotal, constraintChoice, consecutive };

export const CONSTRAINT_SKILLS: Record<string, string> = {
  constraintOther: 'Two parts of a known total: if one part is a, the other is S − a; also their difference, product and a multiple of one',
  constraintTotal: 'Total over two groups of a known size (50 seedlings in two beds): 2a + 3(50 − a)',
  constraintChoice: 'Choose the expression for a total over two groups; the wrong ones lose the second group or its brackets',
  consecutive: 'Consecutive numbers (and even or odd ones): x, x + 1, x + 2; also the sum of the three',
};
