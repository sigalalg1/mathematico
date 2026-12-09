import { describe, expect, it, vi } from 'vitest';
import { assertQuestionIsSound, createSeededRandom } from '../generatorKit';
import { findMisconception, gradeAnswer, type SignedQuestion } from '../question';
import { rat } from '../rational';
import { encodePoints, pointsSatisfying, pt, satisfiesPoint, type Pt } from '../plane/planeModel';
import { readingUnit } from '../units/coordReadingQuestions';
import { RELATION_BUILDERS, relationOf, type RelKind } from '../units/coordRelationQuestions';
import { lookupCopy } from './copy';

vi.setConfig({ testTimeout: 300_000 });

type Level = 'basic' | 'intermediate' | 'advanced';
const FAMILIES = Object.keys(RELATION_BUILDERS);
const LEVEL_OF: Record<string, Level[]> = {
  relCompare: ['basic'],
  relPlaceDerived: ['intermediate'],
  relPickPoint: ['intermediate', 'advanced'],
  relWhichHold: ['intermediate'],
  relFourPoints: ['advanced'],
  relWhichPoints: ['advanced'],
};
const make = (family: string, level: Level, seed: number): SignedQuestion =>
  readingUnit.build({ family, difficulty: level, random: createSeededRandom(seed * 104729 + 7), id: `rel-${family}-${seed}` });

function* each(family: string, seeds: number) {
  for (const level of LEVEL_OF[family]) for (let seed = 0; seed < seeds; seed += 1) yield { level, seed, q: make(family, level, seed) };
}

// --- reading maths back out of the question (independent of the generators) -------------------------------------

const PAIR = /\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/g;
const pairsIn = (text: string): [number, number][] => [...text.replace(/−/g, '-').matchAll(PAIR)].map((m) => [Number(m[1]), Number(m[2])]);
const asNumber = (text: string): number => {
  const clean = text.replace('−', '-');
  if (clean.includes('/')) {
    const [n, d] = clean.split('/');
    return Number(n) / Number(d);
  }
  return Number(clean);
};

/** The book's relations, written as plain arithmetic on plain numbers. */
const holds = (kind: string, n: number, x: number, y: number): boolean => {
  switch (kind) {
    case 'eq':
      return x === y;
    case 'sum':
      return x + y === n;
    case 'yMore':
      return y === x + n;
    case 'yLess':
      return y === x - n;
    case 'xMore':
      return x === y + n;
    case 'xLess':
      return x === y - n;
    case 'yTimes':
      return y === n * x;
    case 'xTimes':
      return x === n * y;
    default:
      throw new Error(`unknown relation ${kind}`);
  }
};
const relationInQuestion = (q: SignedQuestion): { kind: string; n: number } => {
  const ref = q.promptRefs!.rel;
  return { kind: ref.key.split('.').pop()!, n: Number(ref.values?.n ?? 0) };
};
const planePoints = (q: SignedQuestion): Record<string, [number, number]> =>
  Object.fromEntries((q.plane!.points ?? []).map((p) => [p.id, [p.at.x.n / p.at.x.d, p.at.y.n / p.at.y.d] as [number, number]]));

describe('relation rule (a x + b y = c)', () => {
  it('matches the book examples: x = y, x + y = 7, y larger by 1 than x, y twice x', () => {
    const cases: [RelKind, number, [number, number], boolean][] = [
      ['eq', 0, [3, 3], true],
      ['eq', 0, [3, 4], false],
      ['sum', 7, [2, 5], true],
      ['sum', 7, [-2, 9], true],
      ['sum', 7, [3, 3], false],
      ['yMore', 1, [4, 5], true],
      ['yMore', 1, [5, 4], false],
      ['yTimes', 2, [3, 6], true],
      ['yTimes', 2, [6, 3], false],
      ['xTimes', 2, [6, 3], true],
    ];
    for (const [kind, n, [x, y], expected] of cases) expect(satisfiesPoint(pt(x, y), relationOf(kind, n).rule), `${kind}${n} ${x},${y}`).toBe(expected);
  });

  it('works with fractions and agrees with plain arithmetic over a whole box', () => {
    const kinds: [RelKind, number][] = [['eq', 0], ['sum', 7], ['yMore', 2], ['yLess', 1], ['xMore', 3], ['xLess', 2], ['yTimes', 3], ['xTimes', 2]];
    for (const [kind, n] of kinds) {
      const rule = relationOf(kind, n).rule;
      const found = pointsSatisfying(rule, { min: -6, max: 12 }, [1, 2]);
      expect(found.length).toBeGreaterThan(5);
      for (const p of found) expect(holds(kind, n, p.x.n / p.x.d, p.y.n / p.y.d), `${kind}${n} ${p.x.n}/${p.x.d}`).toBe(true);
      // Half-integer solutions exist and are accepted (y = x + 2 at (1/2, 5/2)).
    }
    expect(satisfiesPoint(pt(rat(1, 2), rat(5, 2)), relationOf('yMore', 2).rule)).toBe(true);
    expect(satisfiesPoint(pt(rat(1, 2), rat(2, 1)), relationOf('yMore', 2).rule)).toBe(false);
  });
});

describe.each(FAMILIES)('%s', (family) => {
  it('is deterministic, sound and canonically gradable (thousands of seeds)', () => {
    for (const { q, seed } of each(family, 1200)) {
      assertQuestionIsSound(q);
      expect(JSON.stringify(make(family, q.difficulty, seed)), `${family}#${seed}`).toBe(JSON.stringify(q));
      const canonical = q.response.type === 'points' ? encodePoints(q.response.example) : q.response.type === 'multi' ? [...q.response.correctIds].sort().join(',') : q.response.type === 'choice' ? q.response.correctIds[0] : undefined;
      if (canonical !== undefined) expect(gradeAnswer(q, canonical), `${family}#${seed}`).toBe(true);
      for (const trap of q.traps ?? []) {
        expect(gradeAnswer(q, trap.answer)).toBe(false);
        expect(findMisconception(q, trap.answer)?.key).toBe(trap.messageKey);
      }
    }
  });

  it('has Hebrew and English copy for every key it uses, with all placeholders supplied', () => {
    const problems = new Set<string>();
    const check = (key: string | undefined, values: Record<string, unknown> | undefined) => {
      if (!key) return;
      for (const language of ['en', 'he'] as const) {
        const text = lookupCopy(language, key);
        if (!text) problems.add(`${language}:${key}`);
        else for (const [, name] of text.matchAll(/\{\{(\w+)\}\}/g)) if (!values || !(name in values)) problems.add(`${language}:${key}:{{${name}}}`);
      }
    };
    for (const { q } of each(family, 150)) {
      check(q.promptKey, { ...q.promptValues, ...Object.fromEntries(Object.keys(q.promptRefs ?? {}).map((name) => [name, true])) });
      for (const ref of Object.values(q.promptRefs ?? {})) check(ref.key, ref.values);
      check(q.explanationKey, q.explanationValues);
      for (const trap of q.traps ?? []) check(trap.messageKey, trap.values);
      if (q.response.type === 'choice' || q.response.type === 'multi') for (const option of q.response.options) check(option.labelKey, option.labelValues);
    }
    expect([...problems]).toEqual([]);
  });
});

describe('relCompare (book ch.2 ex 13)', () => {
  it('every verdict is recomputed from the points drawn in the picture', () => {
    const seen = new Set<string>();
    for (const { q, seed } of each('relCompare', 1500)) {
      const label = String(q.promptValues!.P);
      const points = planePoints(q);
      const [x, y] = points[label];
      const variant = q.promptKey.split('.').slice(-2).join('.');
      seen.add(q.promptKey);
      if (q.promptKey.endsWith('eqDiff')) {
        const ids = q.response.type === 'choice' ? q.response.correctIds : [];
        expect(ids, `#${seed}`).toEqual([x === y ? 'equal' : 'different']);
      } else if (q.promptKey.endsWith('times')) {
        expect(q.response.type === 'choice' && q.response.correctIds.length).toBe(1);
        const correct = q.response.type === 'choice' ? q.response.correctIds[0] : '';
        expect(Math.abs(x / y - asNumber(correct)), `#${seed}`).toBeLessThan(1e-9);
        // The reciprocal is offered and is wrong with its own message.
        const reciprocal = (q.traps ?? []).find((t) => t.messageKey === 'coordRelation.trap.reciprocal');
        expect(reciprocal && Math.abs(asNumber(reciprocal.answer) * (x / y) - 1) < 1e-9, `#${seed}`).toBe(true);
      } else if (q.promptKey.includes('offset')) {
        const axis = q.promptKey.endsWith('.x') ? 0 : 1;
        const other = points[String(q.promptValues!.R)];
        const diff = points[label][axis] - other[axis];
        expect(Math.abs(diff), `#${seed}`).toBe(Number(q.promptValues!.d));
        expect(q.response.type === 'choice' && q.response.correctIds, `#${seed}`).toEqual([diff > 0 ? 'larger' : 'smaller']);
      } else {
        expect(variant).toBe('compare.quotient');
        expect(x).not.toBe(y);
        expect(gradeAnswer(q, `${x}/${y}`)).toBe(true);
        expect(gradeAnswer(q, `${y}/${x}`)).toBe(false);
        expect(findMisconception(q, `${y}/${x}`)?.key).toBe('coordRelation.trap.invertedQuotient');
      }
    }
    expect(seen.size).toBe(5);
  });

  it('shows both verdicts of the equal / different question and every factor', () => {
    const verdicts = new Set<string>();
    const factors = new Set<string>();
    for (const { q } of each('relCompare', 800)) {
      if (q.promptKey.endsWith('eqDiff') && q.response.type === 'choice') verdicts.add(q.response.correctIds[0]);
      if (q.promptKey.endsWith('times') && q.response.type === 'choice') factors.add(q.response.correctIds[0]);
    }
    expect([...verdicts].sort()).toEqual(['different', 'equal']);
    expect([...factors].sort()).toEqual(['1/2', '1/3', '1/4', '2', '3', '4']);
  });
});

describe('relPlaceDerived (book ch.2 ex 20)', () => {
  it('C is recomputed from the printed A and B; only that point is right', () => {
    const variants = new Set<string>();
    for (const { q, seed } of each('relPlaceDerived', 1200)) {
      const [a, b] = [pairsIn(String(q.promptValues!.A))[0], pairsIn(String(q.promptValues!.B))[0]];
      expect(a).not.toEqual(b);
      const variant = q.promptKey.split('.').pop()!;
      variants.add(variant);
      let c: [number, number];
      if (variant === 'times') c = [b[0], Number(q.promptValues!.k) * a[1]];
      else if (variant === 'plus') c = [b[0] + Number(q.promptValues!.d), a[1]];
      else c = [a[0], b[1] - Number(q.promptValues!.d)];
      expect(c[0] >= 1 && c[1] >= 1, `#${seed} stays in the first quadrant`).toBe(true);
      expect(gradeAnswer(q, encodePoints([pt(c[0], c[1])])), `#${seed}`).toBe(true);
      expect(gradeAnswer(q, encodePoints([pt(c[1], c[0])])), `#${seed} swapped`).toBe(c[0] === c[1]);
      expect(gradeAnswer(q, encodePoints([pt(c[0] + 1, c[1])]))).toBe(false);
      // The student is told where the points are: A and B are drawn exactly where the text says.
      const drawn = planePoints(q);
      expect(drawn.A).toEqual(a);
      expect(drawn.B).toEqual(b);
    }
    expect([...variants].sort()).toEqual(['minus', 'plus', 'times']);
  });
});

describe('relPickPoint (book ch.2 ex 22)', () => {
  it('a brute-force search of the plane agrees with plain arithmetic and with the grader, point by point', () => {
    const kinds = new Set<string>();
    for (const { q, seed } of each('relPickPoint', 300)) {
      if (q.response.type !== 'points' || !q.response.rule) throw new Error('shape');
      const { kind, n } = relationInQuestion(q);
      kinds.add(kind);
      const found = pointsSatisfying(q.response.rule, { min: -12, max: 12 }, [1, 2]);
      expect(found.length, `#${seed}`).toBeGreaterThan(3);
      const box: Pt[] = [];
      for (let x = -12; x <= 12; x += 0.5) for (let y = -12; y <= 12; y += 0.5) box.push(pt(rat(Math.round(x * 2), 2), rat(Math.round(y * 2), 2)));
      for (const p of box) {
        const expected = holds(kind, n, p.x.n / p.x.d, p.y.n / p.y.d);
        expect(gradeAnswer(q, encodePoints([p])), `${kind}${n} #${seed} (${p.x.n}/${p.x.d}, ${p.y.n}/${p.y.d})`).toBe(expected);
      }
      expect(gradeAnswer(q, encodePoints(q.response.example))).toBe(true);
      // Two points is the wrong number of answers for a single-point task.
      expect(gradeAnswer(q, encodePoints(found.slice(0, 2)))).toBe(false);
    }
    expect([...kinds].sort()).toEqual(['eq', 'sum', 'xLess', 'xMore', 'xTimes', 'yLess', 'yMore', 'yTimes']);
  });

  it('a swapped answer to an asymmetric relation gets the swapped message', () => {
    let tested = 0;
    for (const { q } of each('relPickPoint', 400)) {
      if (q.response.type !== 'points' || !q.response.rule) throw new Error('shape');
      const [p] = q.response.example;
      const swapped = pt(p.y, p.x);
      if (satisfiesPoint(swapped, q.response.rule)) continue;
      if (!satisfiesPoint(p, q.response.rule)) throw new Error('example');
      // The swapped point fails, and swapping it back would give the right answer: that is the "x and y reversed" message.
      expect(gradeAnswer(q, encodePoints([swapped]))).toBe(false);
      expect(findMisconception(q, encodePoints([swapped]))?.key).toBe('coordUnit.fb.swapped');
      tested += 1;
    }
    expect(tested).toBeGreaterThan(50);
  });
});

describe('relFourPoints (book ch.2 ex 22)', () => {
  it('any set of different points on the relation is right; a wrong, repeated or missing point is not', () => {
    for (const { q, seed } of each('relFourPoints', 300)) {
      if (q.response.type !== 'points' || q.response.mode !== 'many' || !q.response.rule) throw new Error('shape');
      const { kind, n } = relationInQuestion(q);
      const count = q.response.count!;
      expect(Number(q.promptValues!.count)).toBe(count);
      for (const p of q.response.example) expect(holds(kind, n, p.x.n / p.x.d, p.y.n / p.y.d), `#${seed}`).toBe(true);
      // A different valid answer found by brute force (not the stored one).
      const all = pointsSatisfying(q.response.rule, { min: -8, max: 14 });
      expect(all.length).toBeGreaterThanOrEqual(count);
      const other = [...all].reverse().slice(0, count);
      expect(gradeAnswer(q, encodePoints(other)), `#${seed} another valid set`).toBe(true);
      // One point off the relation.
      const off = [...other.slice(1), pt(other[0].x, rat(other[0].y.n + other[0].y.d, other[0].y.d))];
      const offOk = holds(kind, n, off[count - 1].x.n, off[count - 1].y.n);
      expect(gradeAnswer(q, encodePoints(off))).toBe(offOk);
      if (!offOk) expect(findMisconception(q, encodePoints(off))?.key).toBe('coordUnit.fb.points.rule');
      // The same point twice, and one too few.
      const twice = [other[0], other[0], ...other.slice(2)];
      expect(gradeAnswer(q, encodePoints(twice))).toBe(false);
      expect(findMisconception(q, encodePoints(twice))?.key).toBe('coordUnit.fb.points.duplicate');
      expect(gradeAnswer(q, encodePoints(other.slice(1)))).toBe(false);
      expect(findMisconception(q, encodePoints(other.slice(1)))?.key).toBe('coordUnit.fb.points.count');
    }
  });
});

describe('relWhichHold', () => {
  it('each statement is checked against the printed point with plain arithmetic', () => {
    for (const { q, seed } of each('relWhichHold', 1000)) {
      if (q.response.type !== 'multi') throw new Error('shape');
      const [x, y] = pairsIn(String(q.promptValues!.P))[0];
      const right = q.response.options
        .filter((o) => {
          const kind = o.labelKey!.split('.').pop()!;
          return holds(kind, Number(o.labelValues?.n ?? 0), x, y);
        })
        .map((o) => o.id);
      expect([...right].sort(), `#${seed}`).toEqual([...q.response.correctIds].sort());
      expect(right.length).toBeGreaterThanOrEqual(1);
      expect(right.length).toBeLessThan(q.response.options.length);
    }
  });

  it('offers near misses of the swapped kind (x and y roles reversed) for an asymmetric point', () => {
    let swappedOffered = 0;
    for (const { q } of each('relWhichHold', 600)) {
      if (q.response.type !== 'multi') continue;
      const kinds = q.response.options.map((o) => o.labelKey!.split('.').pop()!);
      if (kinds.includes('yMore') && kinds.includes('xMore')) swappedOffered += 1;
    }
    expect(swappedOffered).toBeGreaterThan(10);
  });
});

describe('relWhichPoints', () => {
  it('the right set is exactly the listed points on the relation, negatives included', () => {
    let negatives = 0;
    for (const { q, seed } of each('relWhichPoints', 1000)) {
      if (q.response.type !== 'multi') throw new Error('shape');
      const { kind, n } = relationInQuestion(q);
      const right = q.response.options
        .filter((o) => {
          const [[x, y]] = pairsIn(o.label!);
          if (x < 0 || y < 0) negatives += 1;
          return holds(kind, n, x, y);
        })
        .map((o) => o.id);
      expect([...right].sort(), `#${seed}`).toEqual([...q.response.correctIds].sort());
      expect(right.length).toBeGreaterThanOrEqual(2);
      expect(right.length).toBeLessThanOrEqual(3);
      expect(q.response.options).toHaveLength(6);
      const unique = new Set(q.response.options.map((o) => o.label));
      expect(unique.size).toBe(6);
    }
    expect(negatives).toBeGreaterThan(200);
  });
});
