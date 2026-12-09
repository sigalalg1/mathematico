import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GeoCanvas, type DrawnSegment } from '../../GeoCanvas';
import { ltr } from '../../../../geometry4/format';
import { diagonalsFromVertex } from '../../../../geometry4/math';
import type { Mark } from '../../../../geometry4/question';
import { buildScene } from '../../../../geometry4/units/diagonals/geometry';
import { buildPreset, type PresetId } from './demoShapes';
import '../../Geo4QuestionView.css';
import './DiagonalsLesson.css';

const SHAPES: { id: PresetId; labelKey: string }[] = [
  { id: 'hexagon', labelKey: 'g4g01.lesson.vc.hexagon' },
  { id: 'dent', labelKey: 'g4g01.lesson.vc.dent' },
];

/**
 * Lesson step: tap different vertices of one polygon and see the diagonals that start at each of them.
 * The table fills in; the student notices that every vertex has the same number. No formula is shown.
 */
export function VertexCompare() {
  const [shape, setShape] = useState<PresetId>('hexagon');
  return <VertexCompareBody key={shape} shape={shape} onShape={setShape} />;
}

function VertexCompareBody({ shape, onShape }: { shape: PresetId; onShape: (id: PresetId) => void }) {
  const { t } = useTranslation();
  const { poly } = useMemo(() => buildPreset(shape), [shape]);
  const scene = useMemo(() => buildScene(poly), [poly]);
  const [current, setCurrent] = useState<string | null>(null);
  const [tried, setTried] = useState<Record<string, number>>({});

  const pick = (id: string) => {
    if (!poly.ids.includes(id)) return;
    setCurrent(id);
    setTried((all) => ({ ...all, [id]: diagonalsFromVertex(poly.ids, id).length }));
  };
  const keys = current ? diagonalsFromVertex(poly.ids, current) : [];
  const drawn: DrawnSegment[] = keys.map((key) => ({ key, a: key.split('-')[0], b: key.split('-')[1] }));
  const marks: Record<string, Mark> = Object.fromEntries(keys.map((key) => [key, 'correct' as const]));
  const counts = Object.values(tried);
  const allSame = counts.length >= 3 && counts.every((c) => c === counts[0]);
  const segs = keys.map((k) => k.replace('-', '')).join(', ');

  let message = t('g4g01.lesson.vc.idle');
  if (current) message = keys.length === 0 ? t('g4g01.lesson.vc.none', { v: ltr(current) }) : t('g4g01.lesson.vc.shown', { v: ltr(current), count: keys.length, segs: ltr(segs) });

  return (
    <div className="diag-explorer" data-testid="vc-demo" data-preset={shape}>
      <div className="diag-choices" role="group" aria-label={t('g4g01.lesson.vc.pick')}>
        {SHAPES.map((s) => (
          <button key={s.id} type="button" className={`geo4-secondary${s.id === shape ? ' is-current' : ''}`} aria-pressed={s.id === shape} data-testid={`vc-shape-${s.id}`} onClick={() => onShape(s.id)}>
            {t(s.labelKey)}
          </button>
        ))}
      </div>
      <GeoCanvas
        scene={scene}
        label={t('g4g01.lesson.vc.canvasLabel')}
        interaction={{ mode: 'draw', activeVertex: current, onVertex: pick }}
        drawn={drawn}
        marks={marks}
      />
      <p className="diag-message" role="status" aria-live="polite" data-testid="vc-message">
        {message}
      </p>
      <table className="diag-table" data-testid="vc-table">
        <thead>
          <tr>
            <th scope="col">{t('g4g01.lesson.vc.tableVertex')}</th>
            <th scope="col">{t('g4g01.lesson.vc.tableCount')}</th>
          </tr>
        </thead>
        <tbody>
          {poly.ids.map((id) => (
            <tr key={id} className={id === current ? 'is-current' : ''}>
              <td dir="ltr">{id}</td>
              <td data-testid={`vc-row-${id}`}>{tried[id] ?? '?'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="diag-message" role="status" aria-live="polite" data-testid="vc-summary" data-state={allSame ? 'same' : 'keep'}>
        {allSame ? t('g4g01.lesson.vc.same', { count: counts[0] }) : t('g4g01.lesson.vc.keepGoing')}
      </p>
    </div>
  );
}
