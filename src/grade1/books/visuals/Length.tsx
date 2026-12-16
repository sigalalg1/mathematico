import { useTranslation } from 'react-i18next';
import type { BBar, BUnit } from '../types';

const GUTTER = 44;
const BAR_H = 22;

function unitWidth(max: number, available = 300, cap = 26): number {
  return Math.min(cap, available / max);
}

function Badge({ id, y }: { id: string; y: number }) {
  const { t } = useTranslation();
  return (
    <g>
      <circle className="b1-badge" cx={20} cy={y} r={15} />
      <text className="b1-badge-text" x={20} y={y} textAnchor="middle" dominantBaseline="central">
        {t(`grade1Books.words.${id}`)}
      </text>
    </g>
  );
}

/** Strips to compare directly. The strips are measured by `len`; `offset` and `tilt` only move the picture. */
export function BarsVisual({ bars, max }: { bars: BBar[]; max: number }) {
  const { t } = useTranslation();
  const u = unitWidth(max);
  const width = GUTTER + max * u + 14;
  const height = bars.length * 54 + 14;
  const aligned = bars.every((bar) => bar.offset === 0 && bar.tilt === 0);
  return (
    <svg className="b1-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={t('grade1Books.length.alt.bars')} data-testid="b1-bars">
      {aligned && <line className="b1-guide" x1={GUTTER} x2={GUTTER} y1={4} y2={height - 4} />}
      {bars.map((bar, row) => {
        const y = 34 + row * 54;
        const x = GUTTER + bar.offset * u;
        return (
          <g key={bar.id} data-bar={bar.id} data-len={bar.len}>
            <Badge id={bar.id} y={y} />
            <rect className={`b1-bar b1-bar-${bar.id}`} x={x} y={y - BAR_H / 2} width={bar.len * u} height={BAR_H} rx={6} transform={`rotate(${bar.tilt} ${x + (bar.len * u) / 2} ${y})`} />
          </g>
        );
      })}
    </svg>
  );
}

/** Indirect comparison: the ribbon is laid along A, then along B. */
export function ViaVisual({ lenA, lenB, tiltB, max }: { lenA: number; lenB: number; tiltB: number; max: number }) {
  const { t } = useTranslation();
  const u = unitWidth(max, 270);
  const x0 = GUTTER + 6;
  const width = x0 + max * u + 14;
  const row = (y: number, len: number, id: string, tilt: number, key: string) => (
    <g key={key}>
      <Badge id={id} y={y} />
      <rect className={`b1-bar b1-bar-${id}`} x={x0} y={y - BAR_H / 2} width={len * u} height={BAR_H} rx={6} transform={`rotate(${tilt} ${x0 + (len * u) / 2} ${y})`} />
    </g>
  );
  const ribbon = (y: number, key: string) => (
    <g key={key}>
      <text className="b1-ribbon-label" x={20} y={y} textAnchor="middle" dominantBaseline="central">
        {t('grade1Books.words.ribbon')}
      </text>
      <rect className="b1-bar b1-bar-ribbon" x={x0} y={y - 9} width={lenA * u} height={18} rx={5} />
    </g>
  );
  return (
    <svg className="b1-svg" viewBox={`0 0 ${width} 218`} role="img" aria-label={t('grade1Books.length.alt.via')} data-testid="b1-via">
      <line className="b1-guide" x1={x0 + lenA * u} x2={x0 + lenA * u} y1={30} y2={198} />
      {row(26, lenA, 'a', 0, 'a')}
      {ribbon(60, 'r1')}
      <line className="b1-divider" x1={8} x2={width - 8} y1={90} y2={90} />
      {row(124, lenB, 'b', tiltB, 'b')}
      {ribbon(160, 'r2')}
    </svg>
  );
}

/** A stick and a gap between two posts. */
export function FitVisual({ gap, stick, max }: { gap: number; stick: number; max: number }) {
  const { t } = useTranslation();
  const u = unitWidth(max, 290);
  const x0 = 26;
  const width = x0 + max * u + 26 + 14;
  return (
    <svg className="b1-svg" viewBox={`0 0 ${width} 150`} role="img" aria-label={t('grade1Books.length.alt.fit')} data-testid="b1-fit">
      <rect className="b1-post" x={x0 + 40} y={14} width={12} height={62} rx={3} />
      <rect className="b1-post" x={x0 + 40 + 12 + gap * u} y={14} width={12} height={62} rx={3} />
      <line className="b1-floor" x1={x0 + 30} x2={x0 + 40 + 24 + gap * u + 10} y1={78} y2={78} />
      <rect className="b1-bar b1-bar-b" x={x0 - 14} y={100} width={stick * u} height={BAR_H} rx={6} />
    </svg>
  );
}

function UnitTile({ unit, x, y, w }: { unit: BUnit; x: number; y: number; w: number }) {
  if (unit === 'cube') return <rect className="b1-unit b1-unit-cube" x={x + 1} y={y - w / 2 + 1} width={w - 2} height={w - 2} rx={3} />;
  if (unit === 'step') {
    return (
      <g className="b1-unit b1-unit-step">
        <ellipse cx={x + w / 2} cy={y + 2} rx={w * 0.32} ry={w * 0.42} />
        <ellipse cx={x + w / 2} cy={y - w * 0.42} rx={w * 0.2} ry={w * 0.12} />
      </g>
    );
  }
  return (
    <g className="b1-unit b1-unit-clip">
      <rect x={x + 1} y={y - w * 0.26} width={w - 2} height={w * 0.52} rx={w * 0.26} />
      <rect className="b1-clip-inner" x={x + w * 0.22} y={y - w * 0.12} width={w * 0.56} height={w * 0.24} rx={w * 0.12} />
    </g>
  );
}

/** Strips measured with unit tiles laid end to end. */
export function UnitsVisual({ rows, unit }: { rows: { id: string; units: number }[]; unit: BUnit }) {
  const { t } = useTranslation();
  const maxUnits = Math.max(...rows.map((row) => row.units));
  const w = Math.min(28, 290 / maxUnits);
  const width = GUTTER + maxUnits * w + 14;
  return (
    <svg className="b1-svg" viewBox={`0 0 ${width} ${rows.length * 50 + 10}`} role="img" aria-label={t('grade1Books.length.alt.units')} data-testid="b1-units">
      {rows.map((row, r) => {
        const y = 28 + r * 50;
        return (
          <g key={row.id} data-bar={row.id} data-units={row.units}>
            {rows.length > 1 && <Badge id={row.id} y={y} />}
            <rect className="b1-strip" x={GUTTER} y={y - w / 2 - 3} width={row.units * w} height={w + 6} rx={5} />
            {Array.from({ length: row.units }, (_, i) => (
              <UnitTile key={i} unit={unit} x={GUTTER + i * w} y={y} w={w} />
            ))}
          </g>
        );
      })}
    </svg>
  );
}

const RULER_X = 22;

/** A centimetre ruler 0..max. `from..to` draws a crayon lying on it; `flag` draws the child's marker. */
export function RulerVisual({ max, from, to, flag }: { max: number; from: number; to?: number; flag?: number }) {
  const { t } = useTranslation();
  const u = unitWidth(max, 320, 40);
  const width = RULER_X * 2 + max * u;
  const showCrayon = to !== undefined;
  const crayonX = RULER_X + from * u;
  const crayonW = ((to ?? from) - from) * u;
  return (
    <svg className="b1-svg" viewBox={`0 0 ${width} 118`} role="img" aria-label={t('grade1Books.length.alt.ruler')} data-testid="b1-ruler" data-from={from} data-to={to ?? ''}>
      {showCrayon && (
        <g>
          <rect className="b1-crayon" x={crayonX} y={16} width={Math.max(crayonW - 10, 2)} height={22} />
          <polygon className="b1-crayon-tip" points={`${crayonX + crayonW - 10},16 ${crayonX + crayonW},27 ${crayonX + crayonW - 10},38`} />
          <line className="b1-guide" x1={crayonX} x2={crayonX} y1={38} y2={58} />
          <line className="b1-guide" x1={crayonX + crayonW} x2={crayonX + crayonW} y1={38} y2={58} />
        </g>
      )}
      <rect className="b1-ruler" x={RULER_X - 12} y={58} width={max * u + 24} height={44} rx={6} />
      {Array.from({ length: max + 1 }, (_, cm) => (
        <g key={cm}>
          <line className="b1-tick" x1={RULER_X + cm * u} x2={RULER_X + cm * u} y1={58} y2={74} />
          <text className="b1-tick-number" x={RULER_X + cm * u} y={90} textAnchor="middle">
            {cm}
          </text>
        </g>
      ))}
      {flag !== undefined && (
        <g data-testid="b1-flag" data-pos={flag}>
          <line className="b1-flag-pole" x1={RULER_X + flag * u} x2={RULER_X + flag * u} y1={8} y2={58} />
          <polygon className="b1-flag" points={`${RULER_X + flag * u},8 ${RULER_X + flag * u + 20},16 ${RULER_X + flag * u},24`} />
        </g>
      )}
    </svg>
  );
}
