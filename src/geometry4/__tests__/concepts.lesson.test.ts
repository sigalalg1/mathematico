import { describe, expect, it } from 'vitest';
import { classifyTriangle, isConvexPolygon, validatePolygon } from '../math';
import { LIBRARY_SECTIONS } from '../units/concepts/concepts';
import { labelProblems } from '../units/concepts/helpers';
import { nonExampleScene } from '../../components/geometry4/units/concepts/lessonScenes';
import { DIAG_SCENE, NAME_KEYS, POLY_SCENE, QUIZ, TRI_BASE, angleDemoScene, linesDemoScene, namedPolygonScene } from '../../components/geometry4/units/concepts/demoScenes';

describe('Concept library figures', () => {
  it('every concept has a non-example with readable labels', () => {
    for (const id of LIBRARY_SECTIONS.flatMap((s) => s.concepts)) {
      const scene = nonExampleScene(id);
      expect(scene, id).not.toBeNull();
      expect(labelProblems(scene!), id).toEqual([]);
    }
  });
  it('demo figures are valid and labels are clear for every slider position', () => {
    for (let d = 10; d <= 170; d += 5) expect(labelProblems(angleDemoScene(d)), `${d}`).toEqual([]);
    expect(labelProblems(POLY_SCENE)).toEqual([]);
    expect(labelProblems(DIAG_SCENE)).toEqual([]);
    for (const f of QUIZ.filter((x) => x.pts.length && x.kind !== 'open')) expect(validatePolygon(f.pts).ok).toBe(f.isPolygon);
    for (const k of NAME_KEYS) {
      const s = namedPolygonScene(k);
      const pts = s.points.map((p) => p);
      expect(validatePolygon(pts).ok && isConvexPolygon(pts)).toBe(true);
      expect(pts.length).toBe(k.startsWith('n') ? Number(k.slice(1)) : 4);
    }
    for (const rel of ['parallel', 'perpendicular', 'intersecting'] as const) {
      for (let rot = 0; rot <= 180; rot += 15) for (const gap of [40, 120]) for (const p of linesDemoScene(rel, rot, gap).points) expect(p.x > 4 && p.x < 316 && p.y > 4 && p.y < 316).toBe(true);
    }
  });
  it('the triangle demo shows exactly the kinds it names', () => {
    for (const [kind, fig] of Object.entries(TRI_BASE)) {
      const info = classifyTriangle(fig.pts[0], fig.pts[1], fig.pts[2]);
      if (['equilateral', 'isosceles', 'scalene'].includes(kind)) expect(info.sides).toBe(kind);
      else expect(info.angles).toBe(kind);
    }
  });
});
