import { useTranslation } from 'react-i18next';
import type { RoomFigure, SolidIconId } from '../../../../geometry4/question';
import type { Panel } from '../../../../geometry/solids';
import { ltr } from '../../../../geometry4/format';
import './cuboids.css';

/** Small original pictures of solid shapes, for "which of these is a cuboid". Style comes from CSS classes only. */
export function ShapeIcon({ id }: { id: SolidIconId }) {
  const { t } = useTranslation();
  return (
    <svg className="cb-icon" viewBox="0 0 100 80" role="img" aria-label={t(`geometry4.cuboids.icon.${id}`)} data-testid={`shape-icon-${id}`}>
      {id === 'cuboid' && (
        <g>
          <polygon className="cb-f1" points="12,30 62,30 62,68 12,68" />
          <polygon className="cb-f2" points="12,30 32,14 82,14 62,30" />
          <polygon className="cb-f3" points="62,30 82,14 82,52 62,68" />
        </g>
      )}
      {id === 'cube' && (
        <g>
          <polygon className="cb-f1" points="14,30 54,30 54,70 14,70" />
          <polygon className="cb-f2" points="14,30 34,12 74,12 54,30" />
          <polygon className="cb-f3" points="54,30 74,12 74,52 54,70" />
        </g>
      )}
      {id === 'cylinder' && (
        <g>
          <path className="cb-f1" d="M24 20 V60 A26 9 0 0 0 76 60 V20 Z" />
          <ellipse className="cb-f2" cx="50" cy="20" rx="26" ry="9" />
        </g>
      )}
      {id === 'pyramid' && (
        <g>
          <polygon className="cb-f1" points="16,62 58,72 50,10" />
          <polygon className="cb-f3" points="58,72 86,56 50,10" />
          <polyline className="cb-hidden" points="16,62 44,48 86,56" />
          <line className="cb-hidden" x1="44" y1="48" x2="50" y2="10" />
        </g>
      )}
      {id === 'prism' && (
        <g>
          <polygon className="cb-f3" points="30,30 66,16 82,52 46,66" />
          <polygon className="cb-f1" points="12,66 46,66 30,30" />
          <polygon className="cb-f2" points="12,66 30,30 66,16 48,52" opacity="0.5" />
        </g>
      )}
      {id === 'stepped' && (
        <g>
          <polygon className="cb-f1" points="10,70 10,50 32,50 32,34 54,34 54,18 76,18 76,70" />
          <polygon className="cb-f2" points="10,50 18,44 40,44 32,50" />
          <polygon className="cb-f2" points="32,34 40,28 62,28 54,34" />
          <polygon className="cb-f2" points="54,18 62,12 84,12 76,18" />
          <polygon className="cb-f3" points="76,18 84,12 84,64 76,70" />
        </g>
      )}
    </svg>
  );
}

/** Six rectangular panels drawn to scale, each with its sides written under it (the numbers decide, never the picture). */
export function PanelsFigure({ panels, label, compact = false }: { panels: Panel[]; label: string; compact?: boolean }) {
  const cols = 3;
  const cellW = 100;
  const cellH = 82;
  const longest = Math.max(...panels.map((p) => p[1]));
  const shortest = Math.max(...panels.map((p) => p[0]));
  const unit = Math.min(86 / longest, 44 / shortest);
  const rows = Math.ceil(panels.length / cols);
  return (
    <svg className={`cb-panels${compact ? ' is-compact' : ''}`} viewBox={`0 0 ${cols * cellW} ${rows * cellH}`} role="img" aria-label={label} data-testid="panels-figure">
      {panels.map((p, i) => {
        const w = p[1] * unit;
        const h = p[0] * unit;
        const x = (i % cols) * cellW + (cellW - w) / 2;
        const y = Math.floor(i / cols) * cellH + 6 + (46 - h) / 2;
        return (
          <g key={i} data-testid={`panel-${i}`}>
            <rect className="cb-panel" x={x.toFixed(1)} y={y.toFixed(1)} width={w.toFixed(1)} height={h.toFixed(1)} />
            <text className="cb-panel-text" x={(i % cols) * cellW + cellW / 2} y={Math.floor(i / cols) * cellH + 70} textAnchor="middle">
              {p[0]} × {p[1]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** A room seen from above on a unit grid with the objects standing in it; the legend states every length and corner in numbers. */
export function RoomPlan({ figure }: { figure: RoomFigure }) {
  const { t } = useTranslation();
  const { room, items } = figure;
  const right = Math.max(room.w, ...items.map((i) => i.x + i.w));
  const bottom = Math.max(room.d, ...items.map((i) => i.y + i.d));
  const unit = Math.min(300 / right, 190 / bottom);
  const pad = 6;
  const px = (n: number) => (pad + n * unit).toFixed(1);
  return (
    <figure className="cb-room" data-testid="room-plan">
      <svg viewBox={`0 0 ${(right * unit + 2 * pad).toFixed(0)} ${(bottom * unit + 2 * pad).toFixed(0)}`} role="img" aria-label={t('geometry4.cuboids.room.label')}>
        {Array.from({ length: right + 1 }, (_, i) => (
          <line key={`v${i}`} className="cb-grid" x1={px(i)} y1={px(0)} x2={px(i)} y2={px(bottom)} />
        ))}
        {Array.from({ length: bottom + 1 }, (_, i) => (
          <line key={`h${i}`} className="cb-grid" x1={px(0)} y1={px(i)} x2={px(right)} y2={px(i)} />
        ))}
        <rect className="cb-room-box" x={px(0)} y={px(0)} width={(room.w * unit).toFixed(1)} height={(room.d * unit).toFixed(1)} />
        {items.map((item) => (
          <g key={item.id} data-testid={`room-item-${item.id}`}>
            <rect className="cb-item" x={px(item.x)} y={px(item.y)} width={(item.w * unit).toFixed(1)} height={(item.d * unit).toFixed(1)} />
            <text className="cb-item-text" x={(pad + (item.x + item.w / 2) * unit).toFixed(1)} y={(pad + (item.y + item.d / 2) * unit).toFixed(1)} textAnchor="middle" dominantBaseline="central">
              {item.id}
            </text>
          </g>
        ))}
      </svg>
      <figcaption className="cb-room-legend" data-testid="room-legend">
        <p>{t('geometry4.cuboids.room.size', { base: ltr(`${room.w} × ${room.d}`), h: room.h })}</p>
        {items.map((item) => (
          <p key={item.id}>
            {t('geometry4.cuboids.room.item', { id: item.id, base: ltr(`${item.w} × ${item.d}`), h: item.h, corner: ltr(`(${item.x}, ${item.y})`) })}
          </p>
        ))}
      </figcaption>
    </figure>
  );
}
