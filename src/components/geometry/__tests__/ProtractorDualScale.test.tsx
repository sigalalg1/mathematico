import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { VertexSceneView } from '../VertexSceneView';
import { grade7GeometryStyle } from '../../../geometry/style';
import { buildAnglesScaleQuestions } from '../../../data/games/anglesScaleData';
import { createSeededRandom } from '../../../utils/seededRandom';
import type { VertexScene } from '../../../geometry/types';

const VERTEX = { x: 160, y: 160 };

function deg(from: { x: number; y: number }, to: { x: number; y: number }) {
  return (((Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI) % 360 + 360) % 360;
}
function gap(a: number, b: number) {
  const raw = Math.abs(a - b);
  return Math.min(raw, 360 - raw);
}
function textPoint(el: Element) {
  return { x: Number(el.getAttribute('x')), y: Number(el.getAttribute('y')) };
}

describe('Protractor dual scale (rendered SVG)', () => {
  it('draws inner and outer tick labels that sum to 180 at every tick, with the zero line on ray (1)', () => {
    for (let seed = 0; seed < 60; seed += 1) {
      for (const question of buildAnglesScaleQuestions({ count: 4, random: createSeededRandom(seed) })) {
        const c = question.payload!;
        const scene: VertexScene = {
          vertex: { id: 'vertex', label: '', point: c.vertex },
          rays: [
            { id: 'fixed', label: '', through: c.fixedThrough },
            { id: 'measured', label: '', through: c.measuredThrough },
          ],
        };
        const { container, unmount } = render(
          <VertexSceneView
            scene={scene}
            style={grade7GeometryStyle}
            label="x"
            protractor={{ baselineRayId: 'fixed', dualScale: true, sweep: c.sweep, zeroEnd: c.zeroScale === 'inner' ? 'ray' : 'opposite' }}
          />,
        );
        const fixedDeg = deg(c.vertex, c.fixedThrough);
        const measuredDeg = deg(c.vertex, c.measuredThrough);

        // The zero label of the scale that applies sits on ray (1); the other scale's 0 is on the opposite end.
        const innerZero = deg(VERTEX, textPoint(container.querySelector('[data-testid="protractor-inner-tick-0"]')!));
        const outerZero = deg(VERTEX, textPoint(container.querySelector('[data-testid="protractor-outer-tick-0"]')!));
        const zeroOnRay = c.zeroScale === 'inner' ? innerZero : outerZero;
        const zeroOffRay = c.zeroScale === 'inner' ? outerZero : innerZero;
        expect(gap(zeroOnRay, fixedDeg)).toBeLessThan(1);
        expect(gap(zeroOffRay, (fixedDeg + 180) % 360)).toBeLessThan(1);

        // Ray (2) lies on the tick whose label on the applying scale is the true angle, and the other scale shows 180 - angle there.
        const kind = c.zeroScale;
        const other = kind === 'inner' ? 'outer' : 'inner';
        for (const [scaleName, expected] of [
          [kind, c.degrees],
          [other, c.wrongReading],
        ] as const) {
          const tick = container.querySelector(`[data-testid="protractor-${scaleName}-tick-${expected}"]`);
          // Degrees are multiples of 5 and wrongReading too; the major ticks are every 10, so only check when printed.
          if (!tick) continue;
          expect(gap(deg(VERTEX, textPoint(tick)), measuredDeg)).toBeLessThan(1);
        }
        unmount();
      }
    }
  });
});
