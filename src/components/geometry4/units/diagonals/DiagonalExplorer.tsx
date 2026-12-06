import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GeoCanvas, type DrawnSegment } from '../../GeoCanvas';
import { ltr } from '../../../../geometry4/format';
import { classifyConnection, diagonalsFromVertex, polygonDiagonals, segmentKey } from '../../../../geometry4/math';
import type { Mark } from '../../../../geometry4/question';
import { buildScene, isHorizontal, isVertical, placementOf } from '../../../../geometry4/units/diagonals/geometry';
import { buildPreset, type PresetId } from './demoShapes';
import '../../Geo4QuestionView.css';
import './DiagonalsLesson.css';

interface Entry extends DrawnSegment {
  kind: 'diagonal' | 'side' | 'invalid';
}

type Message =
  | { id: 'idle' }
  | { id: 'picked'; v: string }
  | { id: 'same'; v: string }
  | { id: 'already'; pair: string }
  | { id: 'side' | 'sideWrap' | 'diagonal' | 'diagonalOutside' | 'diagonalHorizontal' | 'diagonalVertical'; pair: string; a: string; b: string }
  | { id: 'notVertex' }
  | { id: 'all'; count: number }
  | { id: 'fromVertex'; v: string; count: number };

export interface ExplorerProps {
  preset: PresetId;
  /** Offer buttons to draw every diagonal / every diagonal from the first vertex. */
  showAll?: boolean;
  showFromFirst?: boolean;
  /** Called whenever the set of drawn diagonals changes. */
  onDiagonals?: (keys: string[], total: number) => void;
}

/**
 * Tap two vertices: the segment appears and the explorer says whether it is a side, a diagonal, or not a
 * diagonal at all (same vertex, or a point that is not a vertex). Nothing is blocked: guided exploring.
 */
export function DiagonalExplorer(props: ExplorerProps) {
  // A new figure starts with a clean slate (no stale segments from another polygon).
  return <ExplorerBody key={props.preset} {...props} />;
}

function ExplorerBody({ preset, showAll = false, showFromFirst = false, onDiagonals }: ExplorerProps) {
  const { t } = useTranslation();
  const { poly, extra } = useMemo(() => buildPreset(preset), [preset]);
  const scene = useMemo(() => buildScene(poly, { extraPoints: extra }), [poly, extra]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [message, setMessage] = useState<Message>({ id: 'idle' });
  const total = polygonDiagonals(poly.ids).length;
  const diagonals = entries.filter((e) => e.kind === 'diagonal').map((e) => e.key);

  useEffect(() => {
    onDiagonals?.(diagonals, total);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diagonals.join(','), total]);

  const onVertex = (id: string) => {
    if (active === null) {
      setActive(id);
      setMessage({ id: 'picked', v: id });
      return;
    }
    if (active === id) {
      setActive(null);
      setMessage({ id: 'same', v: id });
      return;
    }
    const key = segmentKey(active, id);
    const a = active;
    setActive(null);
    if (!poly.ids.includes(a) || !poly.ids.includes(id)) {
      setEntries((current) => (current.some((e) => e.key === key) ? current : [...current, { key, a, b: id, kind: 'invalid' }]));
      setMessage({ id: 'notVertex' });
      return;
    }
    const pair = key.replace('-', '');
    if (entries.some((e) => e.key === key)) {
      setMessage({ id: 'already', pair });
      return;
    }
    const kind = classifyConnection(poly.ids, a, id);
    if (kind === 'side') {
      const wrap = Math.abs(poly.ids.indexOf(a) - poly.ids.indexOf(id)) === poly.ids.length - 1;
      setEntries((current) => [...current, { key, a, b: id, kind: 'side' }]);
      setMessage({ id: wrap ? 'sideWrap' : 'side', pair, a, b: id });
      return;
    }
    const where = placementOf(poly, key);
    const messageId = where !== 'inside' ? 'diagonalOutside' : isHorizontal(poly, key) ? 'diagonalHorizontal' : isVertical(poly, key) ? 'diagonalVertical' : 'diagonal';
    setEntries((current) => [...current, { key, a, b: id, kind: 'diagonal' }]);
    setMessage({ id: messageId, pair, a, b: id });
  };

  const drawKeys = (keys: string[], next: Message) => {
    setActive(null);
    setEntries(keys.map((key) => ({ key, a: key.split('-')[0], b: key.split('-')[1], kind: 'diagonal' as const })));
    setMessage(next);
  };
  const marks: Record<string, Mark> = Object.fromEntries(entries.map((e) => [e.key, e.kind === 'diagonal' ? 'correct' : 'wrong']));
  const params = (m: Message): Record<string, string | number> => {
    const out: Record<string, string | number> = {};
    for (const [k, v] of Object.entries(m)) if (k !== 'id') out[k] = typeof v === 'string' ? ltr(v) : v;
    return out;
  };

  return (
    <div className="diag-explorer" data-testid="diag-explorer" data-preset={preset}>
      <GeoCanvas
        scene={scene}
        label={t('geometry4.diagonals.lesson.canvasLabel')}
        interaction={{ mode: 'draw', activeVertex: active, onVertex }}
        drawn={entries}
        marks={marks}
        nameOf={(id) => (poly.ids.includes(id) ? id : t('geometry4.diagonals.lesson.midPoint'))}
      />
      <p className="diag-message" role="status" aria-live="polite" data-testid="diag-message" data-kind={message.id}>
        {t(`geometry4.diagonals.lesson.msg.${message.id}`, params(message))}
      </p>
      <p className="diag-found" data-testid="diag-found">
        {t('geometry4.diagonals.lesson.found', { count: diagonals.length })}
        {diagonals.length > 0 && <span dir="ltr"> {diagonals.map((k) => k.replace('-', '')).join(', ')}</span>}
      </p>
      <div className="geo4-actions">
        <button
          type="button"
          className="geo4-secondary"
          data-testid="diag-reset"
          onClick={() => {
            setEntries([]);
            setActive(null);
            setMessage({ id: 'idle' });
          }}
        >
          {t('geometry4.common.reset')}
        </button>
        {showFromFirst && (
          <button
            type="button"
            className="geo4-secondary"
            data-testid="diag-from-first"
            onClick={() => {
              const v = poly.ids[0];
              const keys = diagonalsFromVertex(poly.ids, v);
              drawKeys(keys, { id: 'fromVertex', v, count: keys.length });
            }}
          >
            {t('geometry4.diagonals.lesson.showFrom', { v: ltr(poly.ids[0]) })}
          </button>
        )}
        {showAll && (
          <button
            type="button"
            className="geo4-primary"
            data-testid="diag-all"
            onClick={() => drawKeys(polygonDiagonals(poly.ids), { id: 'all', count: total })}
          >
            {t('geometry4.diagonals.lesson.showAll')}
          </button>
        )}
      </div>
    </div>
  );
}
