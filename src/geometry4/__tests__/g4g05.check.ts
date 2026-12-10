import { expect } from 'vitest';
import { assertQuestionIsSound, type Geo4Question } from '../question';

/** Invariants every generated question must satisfy, whatever its type. */
export function checkQuestion(q: Geo4Question): void {
  assertQuestionIsSound(q);
  const solved = q.evaluate(q.solution);
  expect(solved.correct, q.id).toBe(true);
  expect(solved.messageKey, q.id).toBeTruthy();
  for (const junk of ['', 'garbage', '\u0000', '1;2;3', 'a,b', '-5', '999999', '0,0;0,0']) {
    // never throws, whatever the string
    expect(() => q.evaluate(junk), `${q.id} ${junk}`).not.toThrow();
  }
  const r = q.response;
  if (r.type === 'choice') {
    const right = r.options.filter((o) => q.evaluate(o.id).correct);
    expect(right.length, `${q.id} exactly one correct option`).toBe(1);
    expect(right[0].id).toBe(q.solution);
    // every option explains itself
    for (const o of r.options) expect(q.evaluate(o.id).messageKey, q.id).toBeTruthy();
  }
  if (r.type === 'axes') {
    expect(r.candidates.length).toBeGreaterThanOrEqual(4);
    expect(new Set(r.candidates).size).toBe(r.candidates.length);
    const ids = new Set(q.symFigure!.lines!.map((l) => l.id));
    for (const c of r.candidates) expect(ids.has(c), `${q.id} ${c}`).toBe(true);
  }
  if (r.type === 'multi') {
    const ids = r.options.map((o) => o.id);
    expect(new Set(ids).size).toBe(ids.length);
    // choosing every option is correct only if every option is right
    const all = q.evaluate([...ids].sort().join(','));
    expect(all.correct === ids.every((id) => q.solution.split(',').includes(id))).toBe(true);
  }
  if (r.type === 'symgrid') {
    expect(r.given.length).toBeGreaterThan(0);
    // the unchanged pattern is not yet the answer
    expect(q.evaluate(r.given.join(';')).correct, `${q.id} the given pattern alone is not complete`).toBe(false);
  }
  if (r.type === 'turn') {
    expect(r.step).toBeGreaterThan(0);
    expect(q.evaluate('0').correct).toBe(false);
    expect(q.evaluate('360').correct).toBe(false);
  }
  if (q.symFigure) {
    const [x1, y1, x2, y2] = q.symFigure.box;
    expect(x2 > x1 && y2 > y1, q.id).toBe(true);
  }
}

