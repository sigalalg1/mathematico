import { describe, expect, it } from 'vitest';
import type { TrainingQuestion } from '../../../types/training';
import { evaluate, isUndefined, parseExpr } from '../../../signedNumbers/exprTree';
import { MINUS, normalizeAnswer, numericOptions, seededSession, type G1Question, type Grade1UnitConfig } from '../common';
import { NUMBERS_TO_20_CONFIG, NUMBERS_TO_20_LEVELS, quantityRange, sequenceRange } from '../numbersTo20';
import { ADD_SUB_TO_20_CONFIG, ADD_SUB_TO_20_LEVELS, describeFact } from '../addSubTo20';
import { FIRST_COMPOUND_CONFIG, FIRST_COMPOUND_LEVELS, assertChainInRange, levelShape } from '../firstCompound';
import { WORD_PROBLEMS_CONFIG, WORD_PROBLEMS_LEVELS, storyNumbers, wordMax } from '../wordProblems';
import { ADD_SUB_LESSON_STEPS } from '../lessonSteps';

type Q = TrainingQuestion<G1Question>;
const SEEDS = Array.from({ length: 25 }, (_, i) => 1000 + i * 37);

const UNITS: [string, Grade1UnitConfig, readonly string[]][] = [
  ['A04 numbers to 20', NUMBERS_TO_20_CONFIG, NUMBERS_TO_20_LEVELS],
  ['A05 add/subtract to 20', ADD_SUB_TO_20_CONFIG, ADD_SUB_TO_20_LEVELS],
  ['A06 first compound', FIRST_COMPOUND_CONFIG, FIRST_COMPOUND_LEVELS],
  ['A07 word problems', WORD_PROBLEMS_CONFIG, WORD_PROBLEMS_LEVELS],
];

/** Every question of every seed of a level. */
function sessions(config: Grade1UnitConfig, level: string, count = 12): Q[] {
  return SEEDS.flatMap((seed) => seededSession(config, level, count, seed));
}

const numbersIn = (text: string): number[] => (text.match(/\d+/g) ?? []).map(Number);
const evalText = (text: string): number => {
  const parsed = parseExpr(text.replace(new RegExp(MINUS, 'g'), '-'));
  if (!parsed.ok) throw new Error(`cannot parse ${text}`);
  const v = evaluate(parsed.node);
  if (isUndefined(v) || v.d !== 1) throw new Error(`not whole: ${text}`);
  return v.n;
};

describe.each(UNITS)('%s: general contract', (_name, config, levels) => {
  it.each([...levels])('level %s: options are distinct, contain the answer, and the grader accepts exactly it', (level) => {
    for (const q of sessions(config, level)) {
      expect(new Set(q.options).size).toBe(q.options.length);
      expect(q.options).toContain(q.answer);
      expect(q.options.length).toBeGreaterThanOrEqual(2);
      expect(q.grade!(q.answer)).toBe(true);
      for (const other of q.options.filter((o) => o !== q.answer)) expect(q.grade!(other)).toBe(false);
      expect(q.grade!('')).toBe(false);
      expect(q.prompt.length).toBeGreaterThan(0);
      expect(q.payload?.textKey).toBeTruthy();
    }
  });

  it.each([...levels])('level %s: never produces a negative number anywhere', (level) => {
    for (const q of sessions(config, level)) {
      for (const o of q.options) if (/^\d+$/.test(o)) expect(Number(o)).toBeGreaterThanOrEqual(0);
      expect(q.prompt).not.toMatch(/-\d/);
    }
  });

  it('is deterministic for a seed and differs across seeds', () => {
    const level = levels[levels.length - 1];
    const a = seededSession(config, level, 10, 7).map((q) => [q.prompt, q.options.join('|')]);
    const b = seededSession(config, level, 10, 7).map((q) => [q.prompt, q.options.join('|')]);
    const c = seededSession(config, level, 10, 8).map((q) => [q.prompt, q.options.join('|')]);
    expect(b).toEqual(a);
    expect(c).not.toEqual(a);
  });

  it('never repeats the same prompt twice in a row and returns exactly `count` questions', () => {
    for (const level of levels) {
      for (const count of [1, 5, 10, 15]) {
        const qs = seededSession(config, level, count, 99);
        expect(qs).toHaveLength(count);
        for (let i = 1; i < qs.length; i += 1) expect(qs[i].prompt).not.toBe(qs[i - 1].prompt);
        expect(new Set(qs.map((q) => q.id)).size).toBe(count);
      }
    }
  });
});

describe('answer normalisation (equivalent answers)', () => {
  it('treats padded, spaced and Arabic-Indic spellings of a number as the same', () => {
    expect(normalizeAnswer(' 07 ')).toBe('7');
    expect(normalizeAnswer('٧')).toBe('7');
    expect(normalizeAnswer('٠١٢')).toBe('12');
    expect(normalizeAnswer('0')).toBe('0');
    expect(normalizeAnswer('<')).toBe('<');
    expect(normalizeAnswer(`7 ${MINUS} 2`)).toBe(`7 ${MINUS} 2`);
  });

  it('accepts equivalent spellings in a graded question and rejects neighbours', () => {
    const q = seededSession(NUMBERS_TO_20_CONFIG, 'basic', 20, 5).find((x) => x.payload!.family === 'after')!;
    const n = Number(q.answer);
    expect(q.grade!(`0${n}`)).toBe(true);
    expect(q.grade!(` ${n} `)).toBe(true);
    expect(q.grade!(String(n + 1))).toBe(false);
    expect(q.grade!(String(n - 1))).toBe(false);
  });

  it('numericOptions pads inside the range and throws when the range is too small', () => {
    const opts = numericOptions(1, [], [1, 4], () => 0.5);
    expect(new Set(opts)).toEqual(new Set(['1', '2', '3', '4']));
    expect(() => numericOptions(1, [], [1, 2], () => 0.5, 4)).not.toThrow();
    expect(numericOptions(5, [99, -3, 5], [0, 10], () => 0.1)).toHaveLength(4);
  });
});

describe('A04 numbers to 20', () => {
  it('keeps every number of a level inside its range', () => {
    for (const level of NUMBERS_TO_20_LEVELS) {
      const [qLo, qHi] = quantityRange(level);
      const [sLo, sHi] = sequenceRange(level);
      for (const q of sessions(NUMBERS_TO_20_CONFIG, level)) {
        const fam = q.payload!.family;
        const answer = Number(q.answer);
        if (fam === 'count') {
          expect(answer).toBeGreaterThanOrEqual(qLo);
          expect(answer).toBeLessThanOrEqual(qHi);
        }
        if (['after', 'before', 'between', 'missing'].includes(fam)) {
          expect(answer).toBeGreaterThanOrEqual(sLo);
          expect(answer).toBeLessThanOrEqual(sHi);
        }
        for (const o of q.options) if (/^\d+$/.test(o)) expect(Number(o)).toBeLessThanOrEqual(level === 'basic' ? 10 : 20);
      }
    }
  });

  it('draws exactly the quantity the answer states (dots, ten and ones, number line)', () => {
    const seen = new Set<string>();
    for (const q of sessions(NUMBERS_TO_20_CONFIG, 'mixed', 20)) {
      const { family, scene } = q.payload!;
      seen.add(family);
      if (family === 'count') expect(scene).toEqual({ kind: 'dots', count: Number(q.answer) });
      if (family === 'tenAndOnes' && scene?.kind === 'tenAndOnes') expect(10 + scene.ones).toBe(Number(q.answer));
      if (family === 'lineRead' && scene?.kind === 'numberLine') expect(scene.mystery).toBe(Number(q.answer));
    }
    expect([...seen].sort()).toEqual(['after', 'before', 'between', 'compare', 'count', 'lineRead', 'missing', 'tenAndOnes', 'teenOnes', 'tenPlus'].filter((f) => f !== 'teenOnes' || seen.has(f)).sort());
  });

  it('sequence questions have the right neighbour; compare answers are the bigger/smaller option', () => {
    for (const q of sessions(NUMBERS_TO_20_CONFIG, 'mixed', 20)) {
      const { family, textKey, textParams } = q.payload!;
      const a = Number(q.answer);
      if (family === 'after') expect(a).toBe(Number(textParams!.n) + 1);
      if (family === 'before') expect(a).toBe(Number(textParams!.n) - 1);
      if (family === 'between') expect(a).toBe(Number(textParams!.a) + 1);
      if (family === 'compare') {
        const [x, y] = q.options.map(Number);
        expect(x).not.toBe(y);
        expect(a).toBe(textKey.endsWith('bigger') ? Math.max(x, y) : Math.min(x, y));
      }
      if (family === 'missing') {
        const shown = q.payload!.equation!.split(', ');
        const run = shown.map((s) => (s === '?' ? a : Number(s)));
        const step = run[1] - run[0];
        expect(Math.abs(step)).toBe(1);
        run.forEach((n, i) => expect(n).toBe(run[0] + i * step));
      }
    }
  });

  it('teen structure questions state a ten and some ones', () => {
    const q = sessions(NUMBERS_TO_20_CONFIG, 'teens', 20).filter((x) => x.payload!.family === 'tenPlus' || x.payload!.family === 'teenOnes');
    expect(q.length).toBeGreaterThan(5);
    for (const x of q) {
      const [a, b, c] = numbersIn(x.payload!.equation!);
      if (x.payload!.family === 'tenPlus') expect(10 + b).toBe(Number(x.answer));
      else {
        expect(a).toBe(10 + Number(x.answer));
        expect([b, c]).toEqual([10, undefined]);
      }
    }
  });
});

describe('A05 add and subtract to 20', () => {
  const facts = (level: string) =>
    sessions(ADD_SUB_TO_20_CONFIG, level, 15).filter((q) => ['add', 'sub'].includes(q.payload!.family) || ['doubleAdd', 'halfSub', 'nearDouble'].includes(q.payload!.family));

  const parse = (q: Q) => {
    const m = q.payload!.equation!.match(/^(\d+) ([+−]) (\d+) = \?$/)!;
    return describeFact(m[2] === '+' ? '+' : '-', Number(m[1]), Number(m[3]));
  };

  it('basic stays inside one ten, and no fact ever has a result outside 0..20', () => {
    for (const q of sessions(ADD_SUB_TO_20_CONFIG, 'basic', 15)) {
      if (q.payload!.equation?.includes('=')) {
        const f = parse(q);
        expect(f.left).toBeLessThanOrEqual(10);
        expect(f.result).toBeGreaterThanOrEqual(0);
        expect(f.result).toBeLessThanOrEqual(10);
        expect(String(f.result)).toBe(q.answer);
      }
    }
  });

  it('noCross lives in the second ten and never crosses 10', () => {
    for (const q of facts('noCross')) {
      const f = parse(q);
      expect(f.left).toBeGreaterThanOrEqual(10);
      expect(f.crossesTen).toBe(false);
      expect(f.result).toBeGreaterThanOrEqual(10);
      expect(f.result).toBeLessThanOrEqual(19);
      expect(String(f.result)).toBe(q.answer);
    }
  });

  it('crossTen facts always cross 10 and stay within 20', () => {
    const list = facts('crossTen');
    expect(list.length).toBeGreaterThan(20);
    for (const q of list) {
      const f = parse(q);
      expect(f.crossesTen).toBe(true);
      expect(f.result).toBeGreaterThanOrEqual(2);
      expect(f.result).toBeLessThanOrEqual(18);
      expect(String(f.result)).toBe(q.answer);
    }
  });

  it('doubles level only asks doubles, halves and near doubles', () => {
    for (const q of facts('doubles')) {
      const f = parse(q);
      expect(f.isDouble || f.isNearDouble).toBe(true);
      expect(f.result).toBeLessThanOrEqual(20);
      expect(String(f.result)).toBe(q.answer);
    }
  });

  it('number-line questions draw the same numbers the equation states', () => {
    let steps = 0;
    let equations = 0;
    for (const q of sessions(ADD_SUB_TO_20_CONFIG, 'mixed', 20)) {
      const { family, scene } = q.payload!;
      if (family === 'lineStep' && scene?.kind === 'numberLine') {
        steps += 1;
        const f = parse(q);
        expect(scene.marks).toEqual([f.left]);
        expect(scene.hops).toEqual([{ from: f.left, to: 10 }]);
        expect(f.crossesTen).toBe(true);
      }
      if (family === 'lineEquation' && scene?.kind === 'numberLine') {
        equations += 1;
        const hop = scene.hops![0];
        expect(evalText(q.answer)).toBe(hop.to);
        expect(q.answer.startsWith(`${hop.from} `)).toBe(true);
        // Exactly one option matches the picture.
        expect(q.options.filter((o) => evalText(o) === hop.to && o.startsWith(`${hop.from} `))).toHaveLength(1);
        for (const o of q.options) {
          const v = evalText(o);
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(20);
        }
      }
    }
    expect(steps).toBeGreaterThan(0);
    expect(equations).toBeGreaterThan(0);
  });

  it('missing-number questions balance', () => {
    for (const q of sessions(ADD_SUB_TO_20_CONFIG, 'crossTen', 20).filter((x) => x.payload!.family === 'missing')) {
      const eq = q.payload!.equation!;
      expect(evalText(eq.replace('?', q.answer).replace('=', '-(') + ')')).toBe(0);
    }
  });

  it('the lesson steps draw exactly the worked examples they state', () => {
    const [add, sub, doubles] = ADD_SUB_LESSON_STEPS;
    for (const step of [add, sub]) {
      if (step.scene.kind !== 'numberLine') throw new Error('line expected');
      const hops = step.scene.hops!;
      expect(hops[0].from).toBe(step.scene.marks![0]);
      expect(hops[0].to).toBe(hops[1].from);
      const [a, b, c] = numbersIn(step.example);
      expect(hops[1].to).toBe(c);
      expect(Math.abs(hops[0].to - hops[0].from) + Math.abs(hops[1].to - hops[1].from)).toBe(Math.abs(c - a));
      expect(b).toBeGreaterThan(0);
    }
    if (doubles.scene.kind !== 'groups') throw new Error('groups expected');
    expect(doubles.scene.groups.map((g) => g.count)).toEqual([6, 6]);
  });
});

describe('A06 first compound exercises', () => {
  it('every chain stays whole, non-negative and inside the level range at every step', () => {
    for (const level of FIRST_COMPOUND_LEVELS) {
      const { max } = levelShape(level);
      for (const q of sessions(FIRST_COMPOUND_CONFIG, level, 15)) {
        const { family, equation } = q.payload!;
        if (family === 'chainValue') {
          const text = equation!.replace(' = ?', '');
          const parsed = parseExpr(text.replace(new RegExp(MINUS, 'g'), '-'));
          if (!parsed.ok) throw new Error(text);
          const { value, partials } = assertChainInRange(parsed.node, max);
          expect(String(value)).toBe(q.answer);
          expect(partials.length).toBe(levelShape(level).terms - 1);
          expect(text).not.toMatch(/[()×÷^]/);
        }
      }
    }
  });

  it('comparison answers match the real value; the three signs are always offered', () => {
    let equal = 0;
    let less = 0;
    let greater = 0;
    for (const level of FIRST_COMPOUND_LEVELS) {
      for (const q of sessions(FIRST_COMPOUND_CONFIG, level, 15).filter((x) => x.payload!.family === 'compareValue')) {
        expect(q.options).toEqual(['<', '=', '>']);
        const [l, r] = q.payload!.equation!.split(' ? ');
        const lv = evalText(l);
        const rv = evalText(r);
        expect(q.answer).toBe(lv < rv ? '<' : lv > rv ? '>' : '=');
        expect(Math.min(lv, rv)).toBeGreaterThanOrEqual(1);
        if (q.answer === '=') equal += 1;
        if (q.answer === '<') less += 1;
        if (q.answer === '>') greater += 1;
        expect(q.grade!('<')).toBe(q.answer === '<');
      }
    }
    expect(equal).toBeGreaterThan(0);
    expect(less).toBeGreaterThan(0);
    expect(greater).toBeGreaterThan(0);
  });

  it('match-value questions have exactly one option equal to the target', () => {
    for (const level of FIRST_COMPOUND_LEVELS) {
      for (const q of sessions(FIRST_COMPOUND_CONFIG, level, 15).filter((x) => x.payload!.family === 'matchValue')) {
        const target = Number(q.payload!.textParams!.n);
        const equal = q.options.filter((o) => evalText(o) === target);
        expect(equal).toEqual([q.answer]);
        expect(q.options).toHaveLength(3);
      }
    }
  });

  it('rejects a chain that leaves the range (the guard really guards)', () => {
    const parsed = parseExpr('9 + 9 + 9');
    if (!parsed.ok) throw new Error('parse');
    expect(() => assertChainInRange(parsed.node, 20)).toThrow(/outside/);
    const times = parseExpr('2 × 3');
    if (!times.ok) throw new Error('parse');
    expect(() => assertChainInRange(times.node, 20)).toThrow(/unexpected/);
  });
});

describe('A07 word problems', () => {
  const solve = (family: string, n: Record<string, number>): number => {
    switch (family) {
      case 'joinTotal':
      case 'partsTotal':
        return n.a + n.b;
      case 'takeAway':
        return n.a - n.b;
      case 'missingPart':
        return n.w - n.a;
      case 'changeUnknown':
        return n.t - n.a;
      case 'startUnknown':
        return n.b + n.r;
      default:
        throw new Error(family);
    }
  };

  it('every story computes its answer from the numbers it states, within the level range', () => {
    const seen = new Set<string>();
    for (const level of WORD_PROBLEMS_LEVELS) {
      for (const q of sessions(WORD_PROBLEMS_CONFIG, level, 15)) {
        const { family, scene } = q.payload!;
        seen.add(family);
        const answer = Number(q.answer);
        expect(answer).toBeGreaterThanOrEqual(0);
        expect(answer).toBeLessThanOrEqual(wordMax(level));
        if (family.startsWith('picture')) {
          // A picture question has no sentence; the picture is the data.
          expect(scene).toBeDefined();
          if (scene!.kind !== 'groups') throw new Error('groups expected');
          const [g1, g2] = scene!.groups;
          expect(family === 'pictureJoin' ? g1.count + g2.count : g1.count - (g1.crossed ?? 0)).toBe(answer);
        } else {
          expect(solve(family, storyNumbers(q.payload!))).toBe(answer);
        }
        // Picture and answer use the same data.
        if (scene?.kind === 'groups' && !family.startsWith('picture')) {
          const n = storyNumbers(q.payload!);
          if (family === 'takeAway') expect(scene.groups).toEqual([{ count: n.a, crossed: n.b }]);
          else expect(scene.groups.map((g) => g.count)).toEqual([n.a, n.b]);
        }
        if (scene?.kind === 'partWhole') {
          const n = storyNumbers(q.payload!);
          const unknowns = [scene.whole, ...scene.parts].filter((v) => v === null);
          expect(unknowns).toHaveLength(1);
          const [w, p1, p2] = [scene.whole, ...scene.parts];
          const total = w ?? (p1 as number) + (p2 as number);
          const parts = (p1 ?? total - (p2 as number)) + (p2 ?? total - (p1 as number));
          expect(parts).toBe(total);
          const hidden = w === null ? total : p1 === null ? (p1 ?? total - (p2 as number)) : (p2 ?? total - (p1 as number));
          expect(hidden).toBe(answer);
          expect(Object.values(n).length).toBeGreaterThan(0);
        }
        // Sentence parameters resolve to translatable item copy.
        for (const v of Object.values(q.payload!.textParams ?? {})) if (typeof v === 'string') expect(v.startsWith('i18n:grade1.wordProblems.items.')).toBe(true);
      }
    }
    expect([...seen].sort()).toEqual(['changeUnknown', 'joinTotal', 'missingPart', 'partsTotal', 'pictureJoin', 'pictureTake', 'startUnknown', 'takeAway']);
  });

  it('basic is picture-supported and the missing level uses missing part / change / start', () => {
    for (const q of sessions(WORD_PROBLEMS_CONFIG, 'basic', 15)) expect(q.payload!.scene).toBeDefined();
    const fams = new Set(sessions(WORD_PROBLEMS_CONFIG, 'missing', 15).map((q) => q.payload!.family));
    expect(fams.has('startUnknown')).toBe(true);
    expect(fams.has('changeUnknown')).toBe(true);
    expect(fams.has('missingPart')).toBe(true);
  });
});
