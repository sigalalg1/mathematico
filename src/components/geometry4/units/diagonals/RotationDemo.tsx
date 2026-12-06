import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GeoCanvas } from '../../GeoCanvas';
import { centroidOf, dist, polygonDiagonals, rotatePoint } from '../../../../geometry4/math';
import { buildScene, diagonalSegment, outwardAngle, type Poly } from '../../../../geometry4/units/diagonals/geometry';
import { buildPreset } from './demoShapes';
import '../../Geo4QuestionView.css';
import './DiagonalsLesson.css';

const STEP = 15;

/** The same polygon at any angle: the picture turns, the list of diagonals does not. Slider and buttons (no dragging needed). */
export function RotationDemo() {
  const { t } = useTranslation();
  const base = useMemo(() => buildPreset('irregular').poly, []);
  const [angle, setAngle] = useState(0);
  const poly: Poly = useMemo(() => {
    const c = centroidOf(base.pts);
    const radius = Math.max(...base.pts.map((p) => dist(p, c)));
    const k = 105 / radius;
    const pts = base.pts.map((p) => rotatePoint({ x: 160 + (p.x - c.x) * k, y: 160 + (p.y - c.y) * k }, angle, { x: 160, y: 160 }));
    return { ids: base.ids, pts, convex: base.convex };
  }, [base, angle]);
  const diagonals = polygonDiagonals(poly.ids);
  const scene = useMemo(() => {
    const s = buildScene(poly, { segments: diagonals.map((k) => diagonalSegment(k, { dashed: true })) });
    return { ...s, points: s.points.map((p, i) => ({ ...p, labelAngle: outwardAngle(poly.pts, i) })) };
  }, [poly, diagonals]);
  const turn = (delta: number) => setAngle((a) => (((a + delta) % 360) + 360) % 360);

  return (
    <div className="diag-rotation" data-testid="diag-rotation" data-angle={angle}>
      <GeoCanvas scene={scene} label={t('geometry4.diagonals.lesson.rotation.canvasLabel')} />
      <label className="diag-slider">
        <span>{t('geometry4.diagonals.lesson.rotation.angle', { deg: angle })}</span>
        <input type="range" min={0} max={360} step={5} value={angle} onChange={(event) => setAngle(Number(event.target.value))} data-testid="diag-angle" />
      </label>
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="diag-turn-left" onClick={() => turn(-STEP)}>
          {t('geometry4.diagonals.lesson.rotation.left')}
        </button>
        <button type="button" className="geo4-secondary" data-testid="diag-turn-right" onClick={() => turn(STEP)}>
          {t('geometry4.diagonals.lesson.rotation.right')}
        </button>
      </div>
      <p className="diag-found" data-testid="diag-rotation-list">
        {t('geometry4.diagonals.lesson.rotation.same')} <span dir="ltr">{diagonals.map((k) => k.replace('-', '')).join(', ')}</span>
      </p>
    </div>
  );
}
