import { describe, expect, it } from 'vitest';
import type { Geo4Family, Geo4Question } from '../question';
import type { SymFig, V2 } from '../symFigure';
import { FAMILIAR, REFLECTION, ROTATION } from '../units/symmetry/questions';
import { FAMILIAR_FACTS, FAMILIAR_KINDS, analyzePolygon, familiarShape, randomlyOriented, type FamiliarKind } from '../../geometry/transform';
import { createSeededRandom } from '../../utils/seededRandom';

const make = (families: Geo4Family[], name: string, seed: number, level: 'basic' | 'intermediate' | 'advanced'): Geo4Question => {
  const family = families.find((f) => f.family === name)!;
  return family.make({ random: createSeededRandom(seed), difficulty: level, index: 0, id: `${name}-${level}-${seed}` });
};
const LEVELS = ['basic', 'intermediate', 'advanced'] as const;
const kindOf = (q: Geo4Question): FamiliarKind => String(q.promptParams!.shape).split('.').pop() as FamiliarKind;

/** Independent check straight from the drawing: reflect every corner across the line and compare the corner SETS. */
const mirrorsOnto = (pts: V2[], a: V2, b: V2): boolean => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const reflect = ([x, y]: V2): V2 => {
    const t = ((x - a[0]) * dx + (y - a[1]) * dy) / len2;
    const fx = a[0] + t * dx;
    const fy = a[1] + t * dy;
    return [2 * fx - x, 2 * fy - y];
  };
  const scale = Math.max(...pts.map(([x, y]) => Math.hypot(x, y)), 1);
  return pts.every((p) => {
    const r = reflect(p);
    return pts.some((q) => Math.hypot(q[0] - r[0], q[1] - r[1]) < 1e-6 * scale);
  });
};
const figureShape = (fig: SymFig): V2[] => fig.polys.filter((p) => p.tone === 'shape').flatMap((p) => p.pts);

describe('the familiar-shape facts (G4G-05)', () => {
  it('axes and order of a randomly turned and re-started drawing equal the table, for every shape and 150 seeds', () => {
    for (const kind of FAMILIAR_KINDS) {
      for (let seed = 1; seed <= 150; seed += 1) {
        const random = createSeededRandom(seed * 31);
        const poly = randomlyOriented(random, familiarShape(kind, random));
        const sym = analyzePolygon(poly);
        expect(sym.axisCount, `${kind} ${seed}`).toBe(FAMILIAR_FACTS[kind].axes);
        expect(sym.order, `${kind} ${seed}`).toBe(FAMILIAR_FACTS[kind].order);
      }
    }
  });

  it('the questions about a named shape agree with the table (axes, order, true or false), 200 seeds', () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      for (const level of ['basic', 'intermediate', 'advanced'] as const) {
        const axes = make(FAMILIAR, 'shapeAxes', seed, level);
        if (axes.family === 'shapeAxes') expect(axes.solution, `${axes.id}`).toBe(String(FAMILIAR_FACTS[kindOf(axes)].axes));
        const order = make(FAMILIAR, 'shapeOrder', seed, level);
        expect(order.solution, order.id).toBe(String(FAMILIAR_FACTS[kindOf(order)].order));
      }
      for (const level of ['intermediate', 'advanced'] as const) {
        const tf = make(FAMILIAR, 'trueFalse', seed, level);
        const kind = kindOf(tf);
        const claimed = Number(tf.promptParams!.n);
        const about = tf.promptKey.endsWith('axes') ? 'axes' : 'order';
        expect(tf.solution, tf.id).toBe(claimed === FAMILIAR_FACTS[kind][about] ? 'true' : 'false');
      }
    }
  });

  it('diagonal versus axis: graded from the drawing itself (a diagonal of a rectangle or a parallelogram is never an axis)', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 300; seed += 1) {
      for (const level of ['intermediate', 'advanced'] as const) {
        const q = make(FAMILIAR, 'diagonalVsAxis', seed, level);
        const fig = q.symFigure!;
        const diagonal = fig.lines!.find((l) => l.tone === 'diagonal')!;
        const isAxis = mirrorsOnto(figureShape(fig), diagonal.a, diagonal.b);
        expect(q.solution, q.id).toBe(isAxis ? 'yes' : 'no');
        const kind = kindOf(q);
        if (kind === 'rectangle' || kind === 'parallelogram') expect(isAxis, `${kind} diagonal`).toBe(false);
        if (kind === 'square' || kind === 'rhombus') expect(isAxis, `${kind} diagonal`).toBe(true);
        seen.add(kind);
      }
    }
    expect(seen.size).toBeGreaterThanOrEqual(4);
  });

  it('circle: every line is an axis and every turn fits, so the answer is "infinitely many" in both questions', () => {
    const answers = new Set<string>();
    for (let seed = 1; seed <= 60; seed += 1) {
      const q = make(FAMILIAR, 'circle', seed, 'intermediate');
      expect(q.solution).toMatch(/infinite/);
      answers.add(q.promptKey);
    }
    expect(answers.size).toBe(2);
  });

  it('the counterexample is a real counterexample: premise true and conclusion false, others are not', () => {
    for (let seed = 1; seed <= 150; seed += 1) {
      const q = make(FAMILIAR, 'counterexample', seed, 'advanced');
      expect(q.evaluate(q.solution).correct).toBe(true);
      if (q.response.type !== 'choice') throw new Error('choice');
      expect(q.response.options.filter((o) => q.evaluate(o.id).correct)).toHaveLength(1);
    }
  });
});

describe('reflection questions are graded from the drawing (G4G-05)', () => {
  it('isAxis agrees with an independent point-set reflection, whatever the figure, 400 seeds per level', () => {
    const answers = { yes: 0, no: 0 };
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 400; seed += 1) {
        const q = make(REFLECTION, 'isAxis', seed, level);
        const fig = q.symFigure!;
        const line = fig.lines![0];
        const truth = mirrorsOnto(figureShape(fig), line.a, line.b);
        expect(q.solution, q.id).toBe(truth ? 'yes' : 'no');
        answers[truth ? 'yes' : 'no'] += 1;
      }
    }
    // a balanced mixture: true axes as well as near-misses
    expect(answers.yes).toBeGreaterThan(150);
    expect(answers.no).toBeGreaterThan(150);
  });

  it('equalHalves: the line cuts equal areas but is graded as an axis only when the halves mirror', () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const q = make(REFLECTION, 'equalHalves', seed, 'advanced');
      const fig = q.symFigure!;
      const line = fig.lines![0];
      expect(q.solution, q.id).toBe(mirrorsOnto(figureShape(fig), line.a, line.b) ? 'yes' : 'no');
    }
  });
});

describe('rotation questions (G4G-05)', () => {
  it('classify: all four classes occur, and the answer follows the axes and the order', () => {
    const classes = new Set<string>();
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 300; seed += 1) {
        const q = make(ROTATION, 'classify', seed, level);
        classes.add(q.solution);
        const r = q.response;
        if (r.type !== 'choice') throw new Error('choice');
        expect(r.options.map((o) => o.id).sort()).toEqual(['both', 'neither', 'reflection', 'rotation']);
        const fb = q.evaluate(q.solution);
        expect(fb.messageKey).toContain(`classify.${q.solution}`);
        const axes = Number(fb.messageParams!.axes);
        const order = Number(fb.messageParams!.order);
        const expected = axes > 0 && order > 1 ? 'both' : axes > 0 ? 'reflection' : order > 1 ? 'rotation' : 'neither';
        expect(q.solution, q.id).toBe(expected);
      }
    }
    expect([...classes].sort()).toEqual(['both', 'neither', 'reflection', 'rotation']);
  });

  it('order counting: the full turn is counted once, so order 1 occurs and 0 is never the answer', () => {
    const orders = new Set<number>();
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 300; seed += 1) {
        const q = make(ROTATION, 'orderCount', seed, level);
        orders.add(Number(q.solution));
        expect(Number(q.solution)).toBeGreaterThanOrEqual(1);
        expect(q.evaluate('0').correct).toBe(false);
        if (q.solution === '1') expect(q.evaluate('1').messageKey).toContain('orderCount.one');
        else expect(q.evaluate(String(Number(q.solution) + 1)).correct).toBe(false); // the full turn is not counted twice
      }
    }
    expect(orders.has(1)).toBe(true);
    expect([...orders].some((n) => n >= 5)).toBe(true);
  });

  it('turnToMatch and selectTurns never accept the full turn as a turn that fits', () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const turn = make(ROTATION, 'turnToMatch', seed, 'intermediate');
      expect(turn.evaluate('360').correct).toBe(false);
      expect(turn.evaluate('0').correct).toBe(false);
      const pick = make(ROTATION, 'selectTurns', seed, 'advanced');
      const solved = pick.solution === '' ? [] : pick.solution.split(',');
      expect(solved.every((id) => !/360/.test(id))).toBe(true);
    }
  });
});
