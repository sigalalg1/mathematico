import { describe, expect, it, vi } from 'vitest';
import { assertQuestionIsSound, createSeededRandom } from '../generatorKit';
import { gradeAnswer, type SignedQuestion } from '../question';
import { canonicalAnswer } from '../answers';
import { SUBSTITUTION_FAMILIES, substitutionUnit } from '../units/algSubstitutionQuestions';
import { WORDS_FAMILIES, wordsUnit } from '../units/algWordsQuestions';
import { lookupCopy } from './copy';

vi.setConfig({ testTimeout: 180_000 });

type Level = 'basic' | 'intermediate' | 'advanced';
const LEVELS: Level[] = ['basic', 'intermediate', 'advanced'];
type Unit = typeof substitutionUnit | typeof wordsUnit;

const build = (unit: Unit, family: string, level: Level, seed: number): SignedQuestion =>
  unit.build({ family, difficulty: level, random: createSeededRandom(seed * 104729 + 7), id: `cc-${family}-${level}-${seed}` });

const COMPOUND = ['compoundSub', 'knownValue', 'compoundStory'];
const CONSTRAINT = ['constraintOther', 'constraintTotal', 'constraintChoice', 'consecutive'];

const tiersOf = (unit: Unit, family: string): Level[] => {
  const families: Record<Level, string[]> = unit === substitutionUnit ? SUBSTITUTION_FAMILIES : WORDS_FAMILIES;
  return LEVELS.filter((level) => families[level].includes(family));
};

/** An independent evaluator of the printed maths (the book's `·` and `:` included); shares no code with the engine. */
function calc(text: string, env: Record<string, number> = {}): number {
  let source = text
    .replace(/[−–]/g, '-')
    .replace(/[×·]/g, '*')
    .replace(/[÷:]/g, '/')
    .replace(/\^/g, '**');
  for (let pass = 0; pass < 3; pass += 1) {
    source = source
      .replace(/(\d)\s*([a-z(])/g, '$1*$2')
      .replace(/([a-z)])\s*\(/g, '$1*(')
      .replace(/(\))\s*([a-z\d])/g, '$1*$2')
      .replace(/([a-z])\s*([a-z])/g, '$1*$2');
  }
  const names = Object.keys(env);
  return new Function(...names, `return (${source});`)(...names.map((name) => env[name])) as number;
}

const num = (text: string): number => {
  const clean = text.replace('−', '-');
  if (clean.includes('/')) {
    const [n, d] = clean.split('/');
    return Number(n) / Number(d);
  }
  return Number(clean);
};

/** Whole-number-ish pairs that satisfy `a + b = 3` (or −, :, product), found by plain search. */
function pairsFor(given: string): { u: string; v: string; pairs: Record<string, number>[] } {
  const match = /^([a-z])\s*(?:([+−:])\s*)?([a-z])\s*=\s*(−?\d+)$/.exec(given);
  if (!match) throw new Error(`cannot read ${given}`);
  const [, u, op, v, sText] = match;
  const s = num(sText);
  const pairs: Record<string, number>[] = [];
  for (let t = -12; t <= 12; t += 1) {
    if (op === '+') pairs.push({ [u]: t, [v]: s - t });
    else if (op === '−') pairs.push({ [u]: t + s, [v]: t });
    else if (op === ':') {
      if (t !== 0) pairs.push({ [u]: s * t, [v]: t });
    } else if (t !== 0) pairs.push({ [u]: t, [v]: s / t });
  }
  return { u, v, pairs };
}

const choiceOf = (q: SignedQuestion) => q.response as Extract<SignedQuestion['response'], { type: 'choice' }>;

describe('compound substitution (ch. 18 pp. 216-217)', () => {
  const tiers = ['intermediate', 'advanced'] as Level[];

  it('compoundSub: the answer is the value of the printed expression at every pair that fits the given (independent evaluator)', () => {
    let checked = 0;
    let negative = 0;
    let fractional = 0;
    const relations = new Set<string>();
    for (const level of tiers) {
      for (let seed = 0; seed < 600; seed += 1) {
        const q = build(substitutionUnit, 'compoundSub', level, seed);
        assertQuestionIsSound(q);
        const { u, v, pairs } = pairsFor(String(q.promptValues!.given));
        relations.add(String(q.promptValues!.given).replace(/[a-z]/g, 'x').replace(/−?\d+$/, 'n'));
        const answer = num(q.answerText);
        for (const pair of pairs) expect(calc(q.expression!, pair), `${q.id} ${q.promptValues!.given} ${q.expression} at ${JSON.stringify(pair)}`).toBeCloseTo(answer, 8);
        expect(String(q.promptValues!.u)).toBe(u);
        expect(String(q.promptValues!.v)).toBe(v);
        // The book's signs: a dot and a colon, never the older × and ÷.
        expect(q.expression).not.toMatch(/[×÷]/);
        if (answer < 0) negative += 1;
        if (!Number.isInteger(answer)) fractional += 1;
        checked += 1;
      }
    }
    expect(checked).toBe(1200);
    expect(relations.size).toBe(4);
    expect(negative).toBeGreaterThan(100);
    expect(fractional).toBeGreaterThan(20);
  });

  it('intermediate keeps to a positive given and whole-number answers', () => {
    for (let seed = 0; seed < 600; seed += 1) {
      const q = build(substitutionUnit, 'compoundSub', 'intermediate', seed);
      expect(String(q.promptValues!.given)).not.toMatch(/=\s*−/);
      expect(Number.isInteger(num(q.answerText)), q.id).toBe(true);
    }
  });

  it('the book examples appear: 2(a + b), (a + b) : d, b + a − k, −a − b', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 1500; seed += 1) {
      const q = build(substitutionUnit, 'compoundSub', seed % 2 ? 'advanced' : 'intermediate', seed);
      const e = q.expression!;
      if (/^\d\(a \+ b\)$/.test(e) || /^\d\([xmp] \+ [ynq]\)$/.test(e)) seen.add('times');
      if (/^\([a-z] \+ [a-z]\) : \d+$/.test(e)) seen.add('over');
      if (/^b \+ a [+−] \d+$/.test(e) || /^y \+ x [+−] \d+$/.test(e) || /^n \+ m [+−] \d+$/.test(e) || /^q \+ p [+−] \d+$/.test(e)) seen.add('reorder');
      if (/^−[a-z] − [a-z]$/.test(e)) seen.add('opposite');
    }
    expect([...seen].sort()).toEqual(['opposite', 'over', 'reorder', 'times']);
  });

  it('every worked line ends at the answer: each letter-free part of the last line equals the value', () => {
    for (const level of tiers) {
      for (let seed = 0; seed < 400; seed += 1) {
        const q = build(substitutionUnit, 'compoundSub', level, seed);
        const last = q.steps![q.steps!.length - 1];
        const answer = num(q.answerText);
        const free = last.split(' = ').filter((part) => !/[a-z]/.test(part));
        expect(free.length, `${q.id} ${last}`).toBeGreaterThanOrEqual(1);
        for (const part of free) expect(calc(part), `${q.id} ${last}`).toBeCloseTo(answer, 8);
      }
    }
  });

  it('a wrong answer that a trap names is wrong, and a typed fraction or decimal for the answer is accepted', () => {
    for (let seed = 0; seed < 400; seed += 1) {
      const q = build(substitutionUnit, 'compoundSub', 'advanced', seed);
      expect(gradeAnswer(q, canonicalAnswer(q))).toBe(true);
      const value = num(q.answerText);
      // A terminating decimal is accepted as well as the fraction shown (1/4 and 0.25).
      expect(gradeAnswer(q, Number.isInteger(value * 1000) ? String(value) : q.answerText)).toBe(true);
      expect(gradeAnswer(q, String(value + 1))).toBe(false);
    }
  });

  it('knownValue: the right option is constant on every pair, every other option takes two different values (and its message names two pairs)', () => {
    for (const level of tiers) {
      for (let seed = 0; seed < 400; seed += 1) {
        const q = build(substitutionUnit, 'knownValue', level, seed);
        assertQuestionIsSound(q);
        const { pairs } = pairsFor(String(q.promptValues!.given));
        const spec = choiceOf(q);
        expect(spec.options).toHaveLength(4);
        for (const option of spec.options) {
          const values = new Set(pairs.map((pair) => Math.round(calc(option.label ?? option.id, pair) * 1e9)));
          if (spec.correctIds.includes(option.id)) expect(values.size, `${q.id} right ${option.id}`).toBe(1);
          else expect(values.size, `${q.id} wrong ${option.id}`).toBeGreaterThan(1);
        }
        for (const trap of q.traps ?? []) {
          const values = trap.values as Record<string, string>;
          expect(values.r1).not.toBe(values.r2);
        }
      }
    }
  });

  it('compoundStory: p pairs cost p times the given sum', () => {
    for (let seed = 0; seed < 300; seed += 1) {
      const q = build(substitutionUnit, 'compoundStory', 'advanced', seed);
      assertQuestionIsSound(q);
      const { pairs } = pairsFor(String(q.promptValues!.given));
      const p = Number(q.promptValues!.p);
      const { u, v } = pairsFor(String(q.promptValues!.given));
      for (const pair of pairs) expect(p * pair[u] + p * pair[v], q.id).toBeCloseTo(num(q.answerText), 8);
    }
  });

  it('every new family is dealt in its unit, deterministic and sound over thousands of seeds (all tiers it appears in)', () => {
    for (const family of COMPOUND) {
      const where = tiersOf(substitutionUnit, family);
      expect(where.length, family).toBeGreaterThan(0);
      for (const level of where) {
        for (let seed = 0; seed < 1500; seed += 1) {
          const q = build(substitutionUnit, family, level, seed);
          assertQuestionIsSound(q);
          expect(JSON.stringify(build(substitutionUnit, family, level, seed))).toBe(JSON.stringify(q));
        }
      }
    }
  });
});

describe('building an expression from a constraint (ch. 17 ex. 37-39, p. 198)', () => {
  const tiers = ['intermediate', 'advanced'] as Level[];

  it('every new family is dealt in its unit, deterministic and sound over thousands of seeds', () => {
    for (const family of CONSTRAINT) {
      const where = tiersOf(wordsUnit, family);
      expect(where.length, family).toBeGreaterThan(0);
      for (const level of where) {
        for (let seed = 0; seed < 1500; seed += 1) {
          const q = build(wordsUnit, family, level, seed);
          assertQuestionIsSound(q);
          expect(JSON.stringify(build(wordsUnit, family, level, seed))).toBe(JSON.stringify(q));
        }
      }
    }
  });

  it('constraintOther: the accepted expression is the count the story gives, and equivalent writings are accepted while the traps are not', () => {
    const kinds = new Set<string>();
    for (const level of tiers) {
      for (let seed = 0; seed < 500; seed += 1) {
        const q = build(wordsUnit, 'constraintOther', level, seed);
        const kind = q.promptKey.split('.').pop()!;
        kinds.add(kind);
        const S = Number(q.promptValues!.S);
        const k = Number(q.promptValues!.k);
        const v = String(q.promptValues!.v);
        const spec = q.response as Extract<SignedQuestion['response'], { type: 'algExpr' }>;
        expect(spec.vars).toEqual([v]);
        for (let first = -4; first <= S + 4; first += 1) {
          const second = S - first;
          const expected = { diff: first - second, product: first * second, times: k * second }[kind] ?? second;
          expect(calc(spec.example, { [v]: first }), `${q.id} ${spec.example}`).toBe(expected);
        }
        expect(gradeAnswer(q, spec.example)).toBe(true);
        // A correct expression written another way.
        if (kind === 'numbers' || kind === 'pupils' || kind === 'ribbon' || kind === 'pockets' || kind === 'beds') {
          for (const other of [`−${v}+${S}`, `${S} + (−${v})`, `${S}−1·${v}`, `${S}-${v}`]) expect(gradeAnswer(q, other), `${q.id} ${other}`).toBe(true);
          for (const bad of [`${v}−${S}`, `${S}+${v}`, `${S}`, `${v}`]) expect(gradeAnswer(q, bad), `${q.id} ${bad}`).toBe(false);
        }
        if (kind === 'diff') {
          expect(gradeAnswer(q, `2${v}−${S}`)).toBe(true);
          expect(gradeAnswer(q, `${S}−2${v}`)).toBe(false);
        }
        if (kind === 'product') {
          expect(gradeAnswer(q, `${S}${v}−${v}^2`)).toBe(true);
          expect(gradeAnswer(q, `${S}${v}`)).toBe(false);
        }
        if (kind === 'times') {
          expect(gradeAnswer(q, `${k * S}−${k}${v}`)).toBe(true);
          expect(gradeAnswer(q, `${k}${S}−${v}`)).toBe(false);
        }
        // One example at one value is not enough: an expression that agrees at a single point is still wrong.
        expect(gradeAnswer(q, String(calc(spec.example, { [v]: 7 })))).toBe(false);
      }
    }
    expect([...kinds].sort()).toEqual(['beds', 'diff', 'numbers', 'pockets', 'product', 'pupils', 'ribbon', 'times']);
  });

  it('constraintTotal and constraintChoice: the total is p·a + q(N − a) at every a, whichever way it is written', () => {
    for (const family of ['constraintTotal', 'constraintChoice']) {
      for (const level of tiersOf(wordsUnit, family)) {
        for (let seed = 0; seed < 400; seed += 1) {
          const q = build(wordsUnit, family, level, seed);
          const { N, p, q: price, v } = q.promptValues as { N: number; p: number; q: number; v: string };
          const text = family === 'constraintTotal' ? (q.response as { example: string }).example : choiceOf(q).correctIds[0];
          for (let a = 0; a <= N; a += 1) expect(calc(text, { [v]: a }), `${q.id} ${text}`).toBe(p * a + price * (N - a));
          if (family === 'constraintTotal') {
            expect(gradeAnswer(q, `${p - price}${v}+${price * N}`)).toBe(true);
            expect(gradeAnswer(q, `${p}${v}+${price * N}`)).toBe(false);
            expect(gradeAnswer(q, `${p}${v}+${price}(${N}+${v})`)).toBe(false);
          } else {
            const spec = choiceOf(q);
            expect(spec.options).toHaveLength(4);
            for (const option of spec.options) {
              const matches = Array.from({ length: N + 1 }, (_, a) => calc(option.label ?? option.id, { [v]: a })).every((value, a) => value === p * a + price * (N - a));
              expect(matches, `${q.id} ${option.id}`).toBe(spec.correctIds.includes(option.id));
            }
          }
        }
      }
    }
  });

  it('consecutive: the expression is the number in that place, from the story (a brute-force walk over the numbers)', () => {
    const kinds = new Set<string>();
    const asks = new Set<string>();
    for (const level of tiers) {
      for (let seed = 0; seed < 600; seed += 1) {
        const q = build(wordsUnit, 'consecutive', level, seed);
        const refs = q.promptRefs!;
        const kind = refs.kind.key.split('.').pop()!;
        const given = refs.given.key.split('.').pop()!;
        const ask = refs.ask.key.split('.').pop()!;
        kinds.add(kind);
        asks.add(ask);
        const step = kind === 'consecutive' ? 1 : 2;
        const spec = q.response as Extract<SignedQuestion['response'], { type: 'algExpr' }>;
        const v = spec.vars[0];
        const anchor = String(refs.given.values!.e);
        const place = { smallest: 0, middle: 1, largest: 2 };
        for (let x = -3; x <= 9; x += 1) {
          const givenValue = calc(anchor, { [v]: x });
          const first = givenValue - place[given as keyof typeof place] * step;
          const expected = ask === 'sum' ? 3 * first + 3 * step : first + place[ask as keyof typeof place] * step;
          expect(calc(spec.example, { [v]: x }), `${q.id} ${anchor}/${given}/${ask} ${spec.example}`).toBe(expected);
        }
        expect(gradeAnswer(q, spec.example)).toBe(true);
        if (kind === 'even' && ask !== 'sum' && given === 'smallest' && anchor === v) {
          // x, x + 2, x + 4: the step of 1 is the trap.
          expect(gradeAnswer(q, `${v}+${place[ask as keyof typeof place]}`)).toBe(false);
        }
      }
    }
    expect([...kinds].sort()).toEqual(['consecutive', 'even', 'odd']);
    expect([...asks].sort()).toEqual(['largest', 'middle', 'smallest', 'sum']);
  });

  it('the intermediate consecutive tasks are the plain ones (step 1)', () => {
    for (let seed = 0; seed < 300; seed += 1) {
      const q = build(wordsUnit, 'consecutive', 'intermediate', seed);
      expect(q.promptRefs!.kind.key.endsWith('.consecutive')).toBe(true);
      expect(q.promptRefs!.ask.key.endsWith('.sum')).toBe(false);
    }
  });

  it('the book notation is used in answers and options (a dot and a colon, no cross or obelus)', () => {
    for (const family of ['constraintChoice', 'constraintTotal', 'consecutive', 'constraintOther']) {
      for (const level of tiersOf(wordsUnit, family)) {
        for (let seed = 0; seed < 200; seed += 1) {
          const q = build(wordsUnit, family, level, seed);
          expect(q.answerText).not.toMatch(/[×÷]/);
          if (q.response.type === 'choice') for (const option of q.response.options) expect(option.label ?? option.id).not.toMatch(/[×÷]/);
        }
      }
    }
  });
});

describe('copy', () => {
  it('both languages have the lesson copy and the key sentences for the new families', () => {
    for (const language of ['en', 'he'] as const) {
      for (const key of ['compound.lesson.title', 'compound.lesson.intro', 'compound.lesson.note', 'constraint.lesson.title', 'constraint.lesson.intro', 'constraint.lesson.note', 'compound.q.sub', 'constraint.q.consecutive']) {
        expect(lookupCopy(language, `algebraUnit.${key}`), `${language}:${key}`).toBeTruthy();
      }
    }
  });
});
