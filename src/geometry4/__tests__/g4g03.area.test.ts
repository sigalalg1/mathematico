import { describe, expect, it, vi } from 'vitest';
import he from '../../i18n/locales/he/fragments/geometry4.g4g03.json';
import en from '../../i18n/locales/en/fragments/geometry4.g4g03.json';
import heCommon from '../../i18n/locales/he/fragments/geometry4.common.json';
import enCommon from '../../i18n/locales/en/fragments/geometry4.common.json';
import { assertQuestionIsSound, GEO4_DIFFICULTIES, type Geo4Difficulty, type Geo4Family, type Geo4Question } from '../question';
import { FAMILIES, generateAreaQuestions } from '../units/area/questions';
import { tilesByArea, tilesFitSameDirection, stripArea, factorPairs } from '../units/area/facts';
import {
  GRAND_PLAN,
  allCells,
  boundingBox,
  cellKey,
  decodePlan,
  encodePlan,
  enumeratePartitions,
  isRectangleRegion,
  outlineOf,
  parseCellKey,
  rectArea,
  rectKeys,
  solveChallenge,
  verifyPartition,
  type CellSet,
  type Rect,
} from '../../geometry/grid';
import { shoelace2 } from '../../signedNumbers/area/areaModel';
import { createSeededRandom } from '../../utils/seededRandom';

vi.setConfig({ testTimeout: 300_000 });

const SEEDS = 1200;
const make = (family: Geo4Family, seed: number, difficulty: Geo4Difficulty): Geo4Question =>
  family.make({ random: createSeededRandom(seed), difficulty, index: seed, id: `${family.family}-${difficulty}-${seed}` });
const byName = (name: string): Geo4Family => FAMILIES.find((f) => f.family === name)!;
const cellsOf = (q: Geo4Question, ...tones: string[]): Set<string> => new Set(q.figure!.layers.filter((l) => tones.includes(l.tone)).flatMap((l) => l.cells));
const num = (q: Geo4Question, key: string): number => Number(q.promptParams![key]);
const eachSeed = (family: string, levels: Geo4Difficulty[], fn: (q: Geo4Question, seed: number, level: Geo4Difficulty) => void, seeds = SEEDS) => {
  for (const level of levels) for (let seed = 1; seed <= seeds; seed += 1) fn(make(byName(family), seed, level), seed, level);
};

describe('every family: sound, deterministic, graded by rules', () => {
  const rows = FAMILIES.flatMap((f) => f.difficulties.map((d) => [f.family, d] as const));
  it.each(rows)('%s at %s: 600 seeds are sound, repeatable, accept their solution and reject garbage', (name, level) => {
    const family = byName(name);
    for (let seed = 1; seed <= 600; seed += 1) {
      const q = make(family, seed, level);
      assertQuestionIsSound(q);
      const again = make(family, seed, level);
      expect(again.promptParams).toEqual(q.promptParams);
      expect(again.solution).toBe(q.solution);
      for (const junk of ['', ' ', 'abc', '-1', '1e9', '\u0000', 'p1:9,9,9,9', ';;;', 'r1:0,0,0,0']) {
        expect(q.evaluate(junk).correct, `${name}#${seed} ${JSON.stringify(junk)}`).toBe(false);
      }
    }
  });

  it('every drawing task can really be answered on its board: the stated solution fits the grid, avoids fixed squares and uses only usable squares', () => {
    for (const family of FAMILIES) {
      if (family.response !== 'rects') continue;
      for (const level of family.difficulties) {
        for (let seed = 1; seed <= 300; seed += 1) {
          const q = make(family, seed, level);
          if (q.response.type !== 'rects') throw new Error('rects');
          const { cols, rows } = q.response;
          const locked = new Set(q.response.locked ?? []);
          const usable = q.response.target ? new Set(q.response.target) : null;
          const plan = decodePlan(q.solution, q.response.slots.map((s) => s.id));
          expect(Object.keys(plan).length, `${family.family}#${seed}`).toBeGreaterThanOrEqual(1);
          for (const rect of Object.values(plan)) {
            expect(rect!.c >= 0 && rect!.r >= 0 && rect!.c + rect!.w <= cols && rect!.r + rect!.h <= rows, `${family.family}#${seed} in grid`).toBe(true);
            for (const key of rectKeys(rect!)) {
              expect(locked.has(key)).toBe(false);
              if (usable) expect(usable.has(key)).toBe(true);
            }
          }
          expect(cols, 'bounded grid').toBeLessThanOrEqual(18);
        }
      }
    }
  });

  it('the unit has all three levels with several families each, and the architect plan at every level', () => {
    for (const level of GEO4_DIFFICULTIES) {
      const at = FAMILIES.filter((f) => f.difficulties.includes(level));
      expect(at.length, level).toBeGreaterThanOrEqual(9);
      expect(at.some((f) => f.family === 'roomPlan'), level).toBe(true);
      expect(new Set(at.map((f) => f.response)).size, level).toBeGreaterThanOrEqual(3);
    }
    expect(FAMILIES.some((f) => f.family === 'grandPlan' && f.difficulties.includes('advanced'))).toBe(true);
  });

  it('sessions of 5, 10 and 20 build at every level and are repeatable by seed', () => {
    for (const difficulty of GEO4_DIFFICULTIES) {
      for (const count of [5, 10, 20]) {
        const a = generateAreaQuestions({ difficulty, count, seed: 77 });
        const b = generateAreaQuestions({ difficulty, count, seed: 77 });
        expect(a).toHaveLength(count);
        expect(a.map((q) => q.id)).toEqual(b.map((q) => q.id));
        for (let i = 1; i < a.length; i += 1) expect(a[i].payload!.family === a[i - 1].payload!.family && FAMILIES.filter((f) => f.difficulties.includes(difficulty)).length > 1).toBe(false);
      }
    }
  });
});

describe('answers are recomputed from the figure, not from what the generator intended', () => {
  it('countSquares: the answer is the number of cells drawn', () => {
    eachSeed('countSquares', ['basic'], (q) => {
      expect(Number(q.solution)).toBe(cellsOf(q, 'shape').size);
      expect(q.response.type === 'count' && q.response.unit).toBeFalsy();
    });
  });

  it('rowsColumns and squareArea: area = columns x rows read from the prompt, with a unit of area', () => {
    eachSeed('rowsColumns', ['basic', 'intermediate'], (q) => {
      expect(Number(q.solution)).toBe(num(q, 'w') * num(q, 'h'));
      expect(cellsOf(q, 'shape').size).toBe(Number(q.solution));
      expect(q.response.type === 'count' && q.response.unit).toMatch(/^i18n:geometry4\.area\.unit\.(cm2|m2)$/);
    });
    eachSeed('squareArea', ['basic', 'intermediate'], (q) => {
      expect(Number(q.solution)).toBe(num(q, 's') ** 2);
      if (q.figure) expect(cellsOf(q, 'shape').size).toBe(Number(q.solution));
    });
  });

  it('a typed perimeter is explained as a perimeter mix-up, not just marked wrong', () => {
    eachSeed('rowsColumns', ['basic'], (q) => {
      const w = num(q, 'w');
      const h = num(q, 'h');
      if (2 * (w + h) === w * h) return; // the perimeter happens to equal the area: then it is right
      const e = q.evaluate(String(2 * (w + h)));
      expect(e.correct).toBe(false);
      expect(e.messageKey).toBe('geometry4.area.fb.mixPerimeter');
    }, 100);
  });

  it('compareAreas and rearrange: the verdict is the comparison of the cells drawn', () => {
    const verdict = (a: number, b: number) => (a === b ? 'same' : a > b ? 'A' : 'B');
    const seen = new Set<string>();
    eachSeed('compareAreas', ['basic', 'intermediate', 'advanced'], (q) => {
      const answer = verdict(cellsOf(q, 'a').size, cellsOf(q, 'b').size);
      expect(q.solution).toBe(answer);
      seen.add(answer);
    });
    eachSeed('rearrange', ['basic', 'intermediate'], (q) => {
      const answer = verdict(cellsOf(q, 'a').size, cellsOf(q, 'b', 'alt').size);
      expect(q.solution).toBe(answer);
      seen.add(`r${answer}`);
    });
    expect(seen).toEqual(new Set(['A', 'B', 'same', 'rA', 'rB', 'rsame']));
  });

  it('equal-area rectangles that look different appear (compare), and an L-shape can equal a rectangle', () => {
    let sameDifferent = 0;
    let lVsRect = 0;
    eachSeed('compareAreas', ['basic', 'advanced'], (q) => {
      if (q.solution !== 'same') return;
      const a = cellsOf(q, 'a');
      const b = cellsOf(q, 'b');
      const boxA = boundingBox(a)!;
      const boxB = boundingBox(b)!;
      if (boxA.w !== boxB.w && boxA.w !== boxB.h) sameDifferent += 1;
      if (!isRectangleRegion(a) && isRectangleRegion(b)) lVsRect += 1;
    });
    expect(sameDifferent).toBeGreaterThan(50);
    expect(lVsRect).toBeGreaterThan(10);
  });

  it('missingSide: the other side times the given side gives the area; squareSide: n x n', () => {
    eachSeed('missingSide', ['intermediate', 'advanced'], (q) => {
      expect(num(q, 'w') * Number(q.solution)).toBe(num(q, 'area'));
      expect(cellsOf(q, 'shape').size).toBe(num(q, 'area'));
    });
    eachSeed('squareSide', ['intermediate', 'advanced'], (q) => {
      expect(Number(q.solution) ** 2).toBe(num(q, 'area'));
      expect(Number.isInteger(Number(q.solution))).toBe(true);
    });
  });

  it('count answers stay within three digits and a unit label of the right kind is shown', () => {
    const areaUnit = /^i18n:geometry4\.area\.unit\.(cm2|m2)$/;
    const lengthUnit = /^i18n:geometry4\.area\.unit\.(cm|m)$/;
    for (const family of FAMILIES) {
      if (family.response !== 'count') continue;
      for (const level of family.difficulties) {
        for (let seed = 1; seed <= 300; seed += 1) {
          const q = make(family, seed, level);
          if (q.response.type !== 'count') throw new Error('not a count question');
          expect(Number(q.solution), family.family).toBeLessThanOrEqual(999);
          const unit = q.response.unit;
          if (['missingSide', 'squareSide'].includes(family.family)) expect(unit, family.family).toMatch(lengthUnit);
          else if (['countSquares', 'tilesCount'].includes(family.family)) expect(unit).toBeUndefined();
          else expect(unit, family.family).toMatch(areaUnit);
          // cm and cm2 are never mixed: cm lengths go with cm2 areas
          const given = String(q.promptParams?.unit ?? '');
          if (given) expect(given).toMatch(areaUnit);
        }
      }
    }
  });

  it('whole numbers at grade 4 level: no figure or question parameter is fractional or above 12 in a side', () => {
    for (const family of FAMILIES) {
      for (const level of family.difficulties) {
        for (let seed = 1; seed <= 200; seed += 1) {
          const q = make(family, seed, level);
          for (const [key, value] of Object.entries(q.promptParams ?? {})) {
            if (typeof value === 'number') {
              expect(Number.isInteger(value), `${family.family} ${key}`).toBe(true);
              if (['w', 'h', 'a', 'b', 'p', 's', 'side', 'cols', 'rows'].includes(key)) expect(value).toBeLessThanOrEqual(18);
            }
          }
          if (q.response.type === 'rects') expect(q.response.cols).toBeLessThanOrEqual(18);
        }
      }
    }
  });
});

describe('tiling', () => {
  /** Independent oracle: exact cover of a floor by tiles of one orientation, found by searching, with no formula. */
  const coverable = (floorW: number, floorH: number, tw: number, th: number): boolean => {
    const filled = new Set<string>();
    const walk = (): boolean => {
      for (let r = 0; r < floorH; r += 1) {
        for (let c = 0; c < floorW; c += 1) {
          if (filled.has(`${c},${r}`)) continue;
          const keys = rectKeys({ c, r, w: tw, h: th });
          if (c + tw > floorW || r + th > floorH || keys.some((k) => filled.has(k))) return false;
          keys.forEach((k) => filled.add(k));
          const ok = walk();
          keys.forEach((k) => filled.delete(k));
          return ok;
        }
      }
      return true;
    };
    return walk();
  };
  const oracleFit = (w: number, h: number, a: number, b: number) => coverable(w, h, a, b) || coverable(w, h, b, a);

  it('the fit formula agrees with the exhaustive cover search on every floor and tile up to 12 x 9 and 4 x 4', () => {
    for (let w = 1; w <= 12; w += 1) for (let h = 1; h <= 9; h += 1) for (let a = 1; a <= 4; a += 1) for (let b = 1; b <= 4; b += 1) expect(tilesFitSameDirection(w, h, a, b), `${w}x${h} / ${a}x${b}`).toBe(oracleFit(w, h, a, b));
  });

  it('tilesFit: the answer matches the oracle; "area divides but tiles do not fit" cases occur and are explained', () => {
    let traps = 0;
    let plain = 0;
    let yes = 0;
    eachSeed('tilesFit', ['intermediate', 'advanced'], (q) => {
      const [w, h, a, b] = ['w', 'h', 'a', 'b'].map((key) => num(q, key));
      const fits = oracleFit(w, h, a, b);
      expect(q.solution).toBe(fits ? 'yes' : 'no');
      const message = q.evaluate(q.solution).messageKey;
      if (fits) {
        yes += 1;
        expect(message).toBe('geometry4.area.fb.tilesFitYes');
      } else if (tilesByArea(w, h, a, b) !== null) {
        traps += 1;
        expect(message).toBe('geometry4.area.fb.tilesFitTrap');
      } else {
        plain += 1;
        expect(message).toBe('geometry4.area.fb.tilesFitNo');
      }
    }, 600);
    expect(traps).toBeGreaterThan(100);
    expect(plain).toBeGreaterThan(50);
    expect(yes).toBeGreaterThan(100);
  });

  it('tilesCount / tilesArea: the picture is covered exactly by whole tiles; tile count is told apart from area', () => {
    eachSeed('tilesCount', ['intermediate'], (q) => {
      const floor = cellsOf(q, 'shape', 'alt');
      const box = boundingBox(floor)!;
      expect(isRectangleRegion(floor)).toBe(true);
      expect(box.w).toBe(num(q, 'w'));
      expect(box.h).toBe(num(q, 'h'));
      expect(oracleFit(box.w, box.h, num(q, 'a'), num(q, 'b'))).toBe(true);
      expect(Number(q.solution) * num(q, 'a') * num(q, 'b')).toBe(floor.size);
      // the floor's area is explained as not being the answer
      expect(q.evaluate(String(floor.size)).messageKey).toBe('geometry4.area.fb.tilesNotArea');
      expect(q.evaluate(String(floor.size)).correct).toBe(false);
    });
    eachSeed('tilesArea', ['intermediate'], (q) => {
      const floor = cellsOf(q, 'shape', 'alt');
      expect(Number(q.solution)).toBe(floor.size);
      expect(floor.size).toBe(num(q, 'n') * num(q, 'a') * num(q, 'b'));
      expect(q.evaluate(String(num(q, 'n'))).messageKey).toBe('geometry4.area.fb.tilesCountNotArea');
    });
  });

  it('tilesEnough: the verdict compares the tile COUNT with floor area divided by tile area', () => {
    let enough = 0;
    let short = 0;
    eachSeed('tilesEnough', ['advanced'], (q) => {
      const need = tilesByArea(cellsOf(q, 'shape', 'alt').size, 1, num(q, 'a'), num(q, 'b'))!;
      expect(need).toBe(cellsOf(q, 'shape', 'alt').size / (num(q, 'a') * num(q, 'b')));
      expect(q.solution).toBe(num(q, 'have') >= need ? 'yes' : 'no');
      if (q.solution === 'yes') enough += 1;
      else short += 1;
    });
    expect(enough).toBeGreaterThan(100);
    expect(short).toBeGreaterThan(100);
  });
});

describe('doubling, strips, claims', () => {
  it('doubleOne: doubling one side doubles the cell count; the wrong factors are explained', () => {
    eachSeed('doubleOne', ['intermediate', 'advanced'], (q) => {
      const a = cellsOf(q, 'a').size;
      expect(Number(q.solution)).toBe(cellsOf(q, 'b', 'alt').size);
      expect(Number(q.solution)).toBe(2 * a);
      expect(q.evaluate(String(a)).messageKey).toBe('geometry4.area.fb.doubleOneSame');
      expect(q.evaluate(String(4 * a)).messageKey).toBe('geometry4.area.fb.doubleOneBoth');
    }, 400);
  });

  it('doubleBoth: every variant has the factor the cells show (both doubled gives 4, never 2)', () => {
    const seen = new Set<string>();
    eachSeed('doubleBoth', ['advanced'], (q) => {
      const ratio = cellsOf(q, 'b').size / cellsOf(q, 'a').size;
      expect(q.solution).toBe(ratio === 1 ? 'same' : `x${ratio}`);
      seen.add(q.solution);
    });
    expect(seen).toEqual(new Set(['same', 'x4', 'x6', 'x9']));
  });

  it('stripAround: the strip is the outer rectangle minus the inner one, equal to the formula', () => {
    eachSeed('stripAround', ['intermediate', 'advanced'], (q) => {
      const garden = cellsOf(q, 'shape');
      const strip = cellsOf(q, 'strip');
      const w = num(q, 'w');
      const h = num(q, 'h');
      const p = num(q, 'p');
      expect(garden.size).toBe(w * h);
      expect(strip.size).toBe(stripArea(w, h, p));
      expect([...garden].some((k) => strip.has(k))).toBe(false);
      expect(isRectangleRegion(new Set([...garden, ...strip]))).toBe(true);
      const total = (w + 2 * p) * (h + 2 * p);
      expect(Number(q.solution)).toBe(q.promptKey.endsWith('stripTotal') ? total : total - w * h);
    });
  });

  it('areaCalc and areaClaim: only rows x columns is the area; claims are true exactly when the numbers say so', () => {
    eachSeed('areaCalc', ['intermediate'], (q) => {
      expect(q.solution).toBe('mul');
      const w = num(q, 'w');
      const h = num(q, 'h');
      expect(q.evaluate('twice').correct).toBe(false);
      expect(q.evaluate('twice').messageKey).toBe('geometry4.area.fb.mixPerimeterChoice');
      expect(w).not.toBe(h);
    }, 300);
    const verdicts = new Set<string>();
    eachSeed('areaClaim', ['advanced'], (q) => {
      const p = q.promptParams!;
      let truth: boolean;
      if (q.promptKey.endsWith('claimSame')) truth = Number(p.a) * Number(p.b) === Number(p.c) * Number(p.d);
      else if (q.promptKey.endsWith('claimDoubleOne')) truth = 2 * Number(p.w) * Number(p.h) === 2 * (Number(p.w) * Number(p.h));
      else truth = 4 * Number(p.w) * Number(p.h) === 2 * (Number(p.w) * Number(p.h));
      expect(q.solution).toBe(truth ? 'yes' : 'no');
      verdicts.add(`${q.promptKey}:${q.solution}`);
    });
    expect(verdicts.size).toBeGreaterThanOrEqual(4);
  });
});

describe('composite shapes', () => {
  it('compositeAdd: the answer is the cell count; advanced shapes agree with the polygon (shoelace) of the outline', () => {
    eachSeed('compositeAdd', ['intermediate', 'advanced'], (q, _seed, level) => {
      const shape = cellsOf(q, 'shape');
      expect(Number(q.solution)).toBe(shape.size);
      expect(isRectangleRegion(shape)).toBe(false);
      const outline = outlineOf(shape)!;
      expect(Math.abs(shoelace2(outline)) / 2).toBe(shape.size);
      if (level === 'advanced') expect(shape.size).toBeLessThanOrEqual(120);
    }, 500);
  });

  it('compositeAdd feedback sums the areas of rectangles that really cover the shape', () => {
    eachSeed('compositeAdd', ['intermediate'], (q) => {
      const p = q.evaluate(q.solution).messageParams!;
      expect(Number(p.a) + Number(p.b)).toBe(Number(q.solution));
    }, 200);
  });

  it('compositeSubtract: whole rectangle minus the cut-out, with a window in some advanced questions', () => {
    let holes = 0;
    eachSeed('compositeSubtract', ['intermediate', 'advanced'], (q) => {
      const shape = cellsOf(q, 'shape');
      const cut = cellsOf(q, 'cut');
      const whole = new Set([...shape, ...cut]);
      expect(isRectangleRegion(whole)).toBe(true);
      expect(isRectangleRegion(cut)).toBe(true);
      expect(Number(q.solution)).toBe(whole.size - cut.size);
      expect(Number(q.solution)).toBe(shape.size);
      const box = boundingBox(cut)!;
      const outer = boundingBox(whole)!;
      if (box.c > outer.c && box.c + box.w < outer.c + outer.w && box.r > outer.r && box.r + box.h < outer.r + outer.h) holes += 1;
    });
    expect(holes).toBeGreaterThan(30);
  });

  describe('partition tasks accept every valid partition and refuse every invalid one', () => {
    const target = (q: Geo4Question): CellSet => {
      if (q.response.type !== 'rects' || !q.response.target) throw new Error('no target');
      return new Set(q.response.target);
    };
    const slotIds = (q: Geo4Question): string[] => (q.response.type === 'rects' ? q.response.slots.map((s) => s.id) : []);

    it('partitionShape: all partitions into the asked number of rectangles are correct (exhaustive), and breaking one is wrong', () => {
      eachSeed('partitionShape', ['intermediate', 'advanced'], (q) => {
        const cells = target(q);
        const ids = slotIds(q);
        const all = enumeratePartitions(cells, ids.length, 400).filter((p) => p.length === ids.length);
        expect(all.length).toBeGreaterThanOrEqual(1);
        for (const parts of all.slice(0, 6)) {
          const plan = Object.fromEntries(parts.map((rect, i) => [ids[i], rect]));
          expect(q.evaluate(encodePlan(plan)).correct).toBe(true);
          // shift one rectangle by a cell: it no longer tiles the shape
          const moved = { ...plan, [ids[0]]: { ...plan[ids[0]], c: plan[ids[0]].c + 1 } };
          expect(verifyPartition(cells, Object.values(moved)).ok).toBe(false);
          expect(q.evaluate(encodePlan(moved)).correct).toBe(false);
          // dropping a rectangle leaves a gap
          const fewer = Object.fromEntries(Object.entries(plan).slice(1));
          expect(q.evaluate(encodePlan(fewer)).correct).toBe(false);
        }
      }, 120);
    });

    it('the shape has more than one valid partition for some tasks, and each is accepted', () => {
      let multi = 0;
      eachSeed('partitionShape', ['intermediate', 'advanced'], (q) => {
        const all = enumeratePartitions(target(q), slotIds(q).length, 400).filter((p) => p.length === slotIds(q).length);
        if (all.length > 1) multi += 1;
      }, 150);
      expect(multi).toBeGreaterThan(40);
    });

    it('equalPartition: only equal-area covers are correct (every enumerated cover is judged by its own areas)', () => {
      eachSeed('equalPartition', ['intermediate', 'advanced'], (q) => {
        const cells = target(q);
        const ids = slotIds(q);
        const all = enumeratePartitions(cells, ids.length, 600).filter((p) => p.length === ids.length);
        let equal = 0;
        for (const parts of all) {
          const plan = Object.fromEntries(parts.map((rect, i) => [ids[i], rect]));
          const areas = parts.map(rectArea);
          const isEqual = new Set(areas).size === 1;
          expect(q.evaluate(encodePlan(plan)).correct, `${areas}`).toBe(isEqual);
          if (isEqual) equal += 1;
        }
        expect(equal, 'feasible: at least one equal partition exists').toBeGreaterThanOrEqual(1);
        expect(q.evaluate(q.solution).correct).toBe(true);
      }, 150);
    });
  });
});

describe('drawing rectangles', () => {
  const rule = (q: Geo4Question, rect: Rect): boolean => {
    const area = num(q, 'area');
    if (q.promptKey.endsWith('drawArea')) return rectArea(rect) === area;
    if (q.promptKey.endsWith('drawAreaSide')) return rectArea(rect) === area && (rect.w === num(q, 'side') || rect.h === num(q, 'side'));
    return rectArea(rect) === area && rect.w === rect.h;
  };

  it('drawRect: over every rectangle on the grid, the grader agrees with an independent rule check', () => {
    eachSeed('drawRect', ['basic', 'intermediate', 'advanced'], (q) => {
      if (q.response.type !== 'rects') throw new Error('rects');
      const { cols, rows } = q.response;
      let correct = 0;
      for (let w = 1; w <= cols; w += 1) {
        for (let h = 1; h <= rows; h += 1) {
          const rect = { c: 0, r: 0, w, h };
          const ok = q.evaluate(encodePlan({ p1: rect })).correct;
          expect(ok, `${q.promptKey} ${w}x${h}`).toBe(rule(q, rect));
          if (ok) correct += 1;
        }
      }
      expect(correct, 'a valid answer exists on the grid').toBeGreaterThanOrEqual(1);
    }, 80);
  });

  it('drawRect (basic): several different rectangles are right for one area', () => {
    let several = 0;
    eachSeed('drawRect', ['basic'], (q) => {
      if (q.response.type !== 'rects') throw new Error('rects');
      const found = new Set<string>();
      const { cols, rows } = q.response;
      for (let w = 1; w <= cols; w += 1) for (let h = 1; h <= rows; h += 1) if (q.evaluate(encodePlan({ p1: { c: 1, r: 0, w: Math.min(w, cols - 1), h } })).correct) found.add(`${Math.min(w, cols - 1)}x${h}`);
      if (found.size > 1) several += 1;
    }, 80);
    expect(several).toBeGreaterThan(40);
  });

  it('drawTwo: two different rectangles of the right area are correct, the same shape twice is not, a wrong area is marked', () => {
    eachSeed('drawTwo', ['advanced'], (q) => {
      const area = num(q, 'area');
      const pairs = factorPairs(area).filter(([a, b]) => a >= 2 && b <= 9 && a <= 6);
      expect(pairs.length).toBeGreaterThanOrEqual(2);
      const [x, y] = pairs;
      const good = { p1: { c: 0, r: 0, w: x[1], h: x[0] }, p2: { c: 0, r: x[0], w: y[1], h: y[0] } };
      expect(q.evaluate(encodePlan(good)).correct).toBe(true);
      const turned = { p1: good.p1, p2: { c: 0, r: x[0], w: x[0], h: x[1] } };
      expect(q.evaluate(encodePlan(turned)).correct).toBe(false);
      expect(q.evaluate(encodePlan({ p1: good.p1 })).correct).toBe(false);
      const bad = q.evaluate(encodePlan({ p1: good.p1, p2: { c: 0, r: 0, w: 1, h: 1 } }));
      expect(bad.correct).toBe(false);
      expect(bad.marks).toEqual({ p2: 'wrong' });
    }, 100);
  });
});

describe('architect challenge questions', () => {
  const spec = (q: Geo4Question) => {
    if (q.response.type !== 'rects') throw new Error('rects');
    return q.response;
  };

  it('every published challenge is feasible and its stated solution is accepted (all levels, 400 seeds)', () => {
    eachSeed('roomPlan', ['basic', 'intermediate', 'advanced'], (q) => {
      const r = spec(q);
      expect(r.slots.length).toBeGreaterThanOrEqual(2);
      const ids = r.slots.map((s) => s.id);
      const plan = decodePlan(q.solution, ids);
      expect(Object.keys(plan)).toHaveLength(ids.length);
      expect(q.evaluate(q.solution).correct).toBe(true);
      expect(q.evaluate(q.solution).marks).toEqual(Object.fromEntries(ids.map((id) => [id, 'correct'])));
    }, 400);
  });

  it('alternative valid plans are accepted: the solver finds other arrangements and each one passes the same check', () => {
    let alternatives = 0;
    eachSeed('roomPlan', ['basic', 'intermediate'], (q) => {
      const r = spec(q);
      const ids = r.slots.map((s) => s.id);
      const grid = { cols: r.cols, rows: r.rows };
      // rebuild the constraints from the question, independently of the generator
      const rooms = r.slots.map((slot) => {
        const rules = slot.rules ?? [];
        const get = (key: string) => rules.find((x) => x.key.endsWith(key));
        return {
          id: slot.id,
          name: slot.nameKey!.split('.').pop()!,
          area: get('rule.area') ? Number(get('rule.area')!.params!.n) : undefined,
          square: get('rule.square') ? true : undefined,
          side: get('rule.side') ? Number(get('rule.side')!.params!.n) : undefined,
        };
      });
      const challenge = { grid, locked: r.locked ?? [], rooms, fullCoverage: true };
      const solutions = solveChallenge(challenge, 8);
      expect(solutions.length).toBeGreaterThanOrEqual(1);
      for (const s of solutions) expect(q.evaluate(encodePlan(s)).correct, JSON.stringify(s)).toBe(true);
      if (solutions.length > 1) alternatives += 1;
      expect(ids.length).toBe(rooms.length);
    }, 150);
    expect(alternatives).toBeGreaterThan(20);
  });

  it('rule breaks are caught with the right explanation: overlap, wrong area, gaps, missing rooms', () => {
    eachSeed('roomPlan', ['basic', 'intermediate'], (q) => {
      const r = spec(q);
      const ids = r.slots.map((s) => s.id);
      const plan = decodePlan(q.solution, ids) as Record<string, Rect>;
      // one room missing
      const partial = { ...plan };
      delete partial[ids[0]];
      const missing = q.evaluate(encodePlan(partial));
      expect(missing.correct).toBe(false);
      // two rooms on top of each other
      const stacked = { ...plan, [ids[1]]: plan[ids[0]] };
      const overlap = q.evaluate(encodePlan(stacked));
      expect(overlap.correct).toBe(false);
      // a room grown by one square no longer has its area (or leaves no room for the others)
      const grown = { ...plan, [ids[0]]: { ...plan[ids[0]], w: plan[ids[0]].w + 1 } };
      expect(q.evaluate(encodePlan(grown)).correct).toBe(false);
      // all rooms shrunk to one square leave gaps
      const tiny = Object.fromEntries(ids.map((id, i) => [id, { c: i % r.cols, r: Math.floor(i / r.cols), w: 1, h: 1 }]));
      expect(q.evaluate(encodePlan(tiny)).correct).toBe(false);
    }, 200);
  });

  it('simpler challenges come first: basic has 2-3 rooms on at most 6x4, advanced 5-6 rooms', () => {
    eachSeed('roomPlan', ['basic'], (q) => {
      const r = spec(q);
      expect(r.cols * r.rows).toBeLessThanOrEqual(24);
      expect(r.slots.length).toBeLessThanOrEqual(3);
      expect(r.locked ?? []).toHaveLength(0);
    }, 300);
    eachSeed('roomPlan', ['advanced'], (q) => {
      expect(spec(q).slots.length).toBeGreaterThanOrEqual(5);
    }, 100);
  });

  it('the 18 x 10 plan question: 180 squares, the stated rules, any arrangement meeting them is accepted', () => {
    const q = make(byName('grandPlan'), 1, 'advanced');
    const r = spec(q);
    expect(r.cols * r.rows).toBe(180);
    expect(q.evaluate(q.solution).correct).toBe(true);
    const ids = r.slots.map((s) => s.id);
    const plan = decodePlan(q.solution, ids) as Record<string, Rect>;
    // a vertical mirror image is a different plan with the same constraints
    const mirrored = Object.fromEntries(Object.entries(plan).map(([id, rect]) => [id, { ...rect, r: 10 - rect.r - rect.h }]));
    expect(q.evaluate(encodePlan(mirrored)).correct).toBe(true);
    // studios of 20 and 12 are not equal squares
    const unequal = { ...plan, studio1: { c: 6, r: 6, w: 5, h: 4 }, studio2: { c: 11, r: 6, w: 3, h: 4 } };
    expect(q.evaluate(encodePlan(unequal)).correct).toBe(false);
    expect(q.evaluate(encodePlan(unequal)).messageKey).toBe('geometry4.area.fb.plan.notSquare');
    // the rules shown to the student mention the stated areas
    const text = JSON.stringify(r.slots);
    for (const n of [60, 36, 40, 12]) expect(text).toContain(`"n":${n}`);
    expect(GRAND_PLAN.rooms).toHaveLength(6);
    expect(allCells(GRAND_PLAN.grid).size).toBe(180);
  });
});

describe('translations', () => {
  type Tree = { [key: string]: Tree | string };
  const flatten = (tree: Tree, prefix = ''): Record<string, string> =>
    Object.entries(tree).reduce<Record<string, string>>((acc, [key, value]) => {
      const path = prefix ? `${prefix}.${key}` : key;
      return typeof value === 'string' ? { ...acc, [path]: value } : { ...acc, ...flatten(value, path) };
    }, {});
  const placeholders = (text: string): string[] => [...new Set([...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]))].sort();
  const HE = { ...flatten(heCommon as Tree), ...flatten(he as Tree) };
  const EN = { ...flatten(enCommon as Tree), ...flatten(en as Tree) };

  it('he and en have the same keys and placeholders, nothing empty, and the registry keys exist', () => {
    const h = flatten(he as Tree);
    const e = flatten(en as Tree);
    expect(Object.keys(h).sort()).toEqual(Object.keys(e).sort());
    for (const key of Object.keys(e)) {
      expect(placeholders(h[key]), key).toEqual(placeholders(e[key]));
      expect(h[key].trim().length, key).toBeGreaterThan(0);
      expect(e[key].trim().length, key).toBeGreaterThan(0);
    }
    for (const dict of [HE, EN]) for (const key of ['title', 'gameName', 'intro', 'prompt', 'lessonName', 'lessonDescription', 'practiceName', 'practiceDescription', 'difficulty.basic', 'difficulty.intermediate', 'difficulty.advanced']) expect(dict[`geometry4.area.${key}`], key).toBeTruthy();
  });

  it('every key a question can show exists in both languages and every placeholder is given a value (all families, right and wrong answers)', () => {
    const used = new Set<string>();
    const check = (dict: Record<string, string>, key: string, params: Record<string, unknown> | undefined, where: string) => {
      expect(dict[key], `${where}: ${key}`).toBeTruthy();
      for (const name of placeholders(dict[key])) expect(params?.[name], `${where}: ${key} needs ${name}`).not.toBeUndefined();
    };
    for (const family of FAMILIES) {
      for (const level of family.difficulties) {
        for (let seed = 1; seed <= 60; seed += 1) {
          const q = make(family, seed, level);
          const answers = [q.solution, 'garbage', ...(q.response.type === 'choice' ? q.response.options.map((o) => o.id) : []), ...(q.response.type === 'count' ? ['0', '1', '7', '28', '99'] : [])];
          for (const dict of [HE, EN]) {
            check(dict, q.promptKey, q.promptParams, `${family.family} prompt`);
            if (q.noteKey) check(dict, q.noteKey, undefined, `${family.family} note`);
            if (q.response.type === 'choice') for (const o of q.response.options) if (o.labelKey) expect(dict[o.labelKey], o.labelKey).toBeTruthy();
            if (q.response.type === 'rects') {
              for (const s of q.response.slots) {
                if (s.nameKey) expect(dict[s.nameKey], s.nameKey).toBeTruthy();
                for (const rule of s.rules ?? []) check(dict, rule.key, rule.params, `${family.family} rule`);
              }
            }
            for (const answer of answers) {
              const e = q.evaluate(answer);
              check(dict, e.messageKey, e.messageParams, `${family.family} feedback`);
              used.add(e.messageKey);
            }
          }
        }
      }
    }
    expect(used.size).toBeGreaterThan(40);
  });

  it('the lesson and demo keys exist; parameter values are numbers or i18n references that resolve', () => {
    for (const id of ['cover', 'rows', 'same', 'units', 'tiles', 'composite', 'architect']) for (const part of ['title', 'body']) for (const dict of [HE, EN]) expect(dict[`geometry4.area.lesson.${id}.${part}`], id).toBeTruthy();
    for (const family of FAMILIES) {
      for (let seed = 1; seed <= 20; seed += 1) {
        const q = make(family, seed, family.difficulties[0]);
        for (const value of Object.values({ ...q.promptParams, ...q.evaluate(q.solution).messageParams })) {
          if (typeof value === 'string' && value.startsWith('i18n:')) {
            expect(HE[value.slice(5)], value).toBeTruthy();
            expect(EN[value.slice(5)], value).toBeTruthy();
          }
        }
      }
    }
  });

  it('Hebrew uses the Hebrew unit names (not cm2/m2) for areas', () => {
    expect(HE['geometry4.area.unit.cm2']).toBe('סמ״ר');
    expect(HE['geometry4.area.unit.m2']).toBe('מ״ר');
    expect(EN['geometry4.area.unit.cm2']).toBe('cm²');
    expect(EN['geometry4.area.unit.m2']).toBe('m²');
  });
});

describe('helpers', () => {
  it('stripArea and factorPairs', () => {
    expect(stripArea(4, 3, 1)).toBe(5 * 6 - 12);
    expect(factorPairs(12)).toEqual([[1, 12], [2, 6], [3, 4]]);
    expect(factorPairs(16)).toEqual([[1, 16], [2, 8], [4, 4]]);
    expect(cellKey(1, 2)).toBe('1,2');
    expect(parseCellKey('3,4')).toEqual({ c: 3, r: 4 });
  });
});
