import type { Geo4Question } from '../question';
import { angleFig, twoLinesFig } from '../units/concepts/scenes';
import { triangleFig, type TriangleKind } from '../units/concepts/shapes';

export { angleFig, twoLinesFig };

/** A deterministic triangle of the given kind (seeded by a simple sequence). */
export function triangleFigForTest(kind: TriangleKind) {
  let n = 0;
  const random = () => ((n += 1) * 0.7548776662) % 1;
  return triangleFig(random, kind, 'none');
}

/** Wrong answers a student could give, in the encoding of the question's response type. */
export function wrongAnswers(q: Geo4Question): string[] {
  const r = q.response;
  if (r.type === 'choice') return r.options.filter((o) => !q.evaluate(o.id).correct).map((o) => o.id);
  if (r.type === 'select') {
    const ids: string[] = [''];
    const s = q.scene!;
    const pool = r.target === 'point' ? s.points.map((p) => p.id) : r.target === 'segment' ? (s.segments ?? []).map((x) => x.id) : r.target === 'line' ? (s.lines ?? []).map((x) => x.id) : r.target === 'angle' ? (s.angles ?? []).map((x) => x.id) : (s.polygons ?? []).map((x) => x.id);
    for (const id of pool) if (!q.evaluate(id).correct) ids.push(id);
    return ids;
  }
  if (r.type === 'match') {
    const pairs = matchPairs(q);
    const swapped = pairs.map((p, i) => ({ left: p.left, right: pairs[(i + 1) % pairs.length].right }));
    return [swapped.map((p) => `${p.left}:${p.right}`).sort().join(',')];
  }
  return ['999'];
}


const matchPairs = (q: Geo4Question): { left: string; right: string }[] => q.solution.split(',').map((p) => ({ left: p.split(':')[0], right: p.split(':')[1] }));
