import { useTranslation } from 'react-i18next';
import { NET_COLOR_SYMBOL as COLOR_SYMBOL, type CornerSpec, type NetSpec } from '../../geometry4/question';
import type { NetSlot } from '../../geometry/solids/net';
import { netBounds, type NetRect } from '../../signedNumbers/solids/solidModel';
import './NetFigure.css';

const U = 40;
const PAD = 22;
const f = (n: number): string => n.toFixed(1);

export type SlotMark = 'correct' | 'wrong' | 'missing';

interface NetFigureProps {
  net: NetSpec;
  label: string;
  compact?: boolean;
  /** Places where a missing panel may go (tapped to choose). */
  slots?: NetSlot[];
  selected?: string[];
  marks?: Record<string, SlotMark>;
  onToggleSlot?: (id: string) => void;
  disabled?: boolean;
  testId?: string;
}

/**
 * A net on a unit grid: every panel is its true rectangle, the numbers written beside the sides are the lengths, and
 * the picture is always read left to right. Choosing a place for a missing panel is by tap or by keyboard (Enter or
 * Space on a focused place). Style lives in NetFigure.css behind CSS variables.
 */
export function NetFigure({ net, label, compact = false, slots = [], selected = [], marks = {}, onToggleSlot, disabled = false, testId = 'net-figure' }: NetFigureProps) {
  const { t } = useTranslation();
  const everything: NetRect[] = [...net.rects, ...slots.map((s) => s.rect)];
  const { w, h } = netBounds(everything);
  const x0 = Math.min(...everything.map((r) => r.x));
  const y1 = Math.max(...everything.map((r) => r.y + r.h));
  const width = w * U + 2 * PAD;
  const height = h * U + 2 * PAD + (net.caption ? 16 : 0);
  const top = PAD + (net.caption ? 16 : 0);
  const box = (r: NetRect) => ({ x: PAD + (r.x - x0) * U, y: top + (y1 - (r.y + r.h)) * U, w: r.w * U, h: r.h * U });
  return (
    <figure className={`nf${compact ? ' is-compact' : ''}`} dir="ltr" data-testid={testId}>
      <svg className="nf-svg" viewBox={`0 0 ${width} ${height}`} style={{ maxWidth: compact ? undefined : `${width}px` }} role="img" aria-label={label}>
        {net.caption && (
          <text className="nf-caption" x={f(width / 2)} y={12} textAnchor="middle" data-testid="net-caption">
            {net.caption}
          </text>
        )}
        {slots.map((slot) => {
          const p = box(slot.rect);
          const picked = selected.includes(slot.id);
          const mark = marks[slot.id];
          const name = t(picked ? 'solids.net.slotPicked' : 'solids.net.slotFree', { w: slot.rect.w, h: slot.rect.h });
          return (
            <g
              key={slot.id}
              className={`nf-slot${picked ? ' is-picked' : ''}${mark ? ` is-${mark}` : ''}${disabled ? ' is-disabled' : ''}`}
              role="button"
              tabIndex={disabled ? -1 : 0}
              aria-pressed={picked}
              aria-disabled={disabled}
              aria-label={name}
              data-testid={`net-slot-${slot.id}`}
              onClick={() => !disabled && onToggleSlot?.(slot.id)}
              onKeyDown={(event) => {
                if (disabled) return;
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onToggleSlot?.(slot.id);
                }
              }}
            >
              <rect className="nf-slot-box" x={f(p.x)} y={f(p.y)} width={f(p.w)} height={f(p.h)} />
              <text className="nf-slot-text" x={f(p.x + p.w / 2)} y={f(p.y + p.h / 2)} textAnchor="middle" dominantBaseline="central">
                {picked ? '✓' : `${slot.rect.w}×${slot.rect.h}`}
              </text>
            </g>
          );
        })}
        {net.rects.map((rect, i) => {
          const p = box(rect);
          const color = net.colors?.[i] ?? null;
          const unknown = net.unknown === i;
          const text = net.texts?.[i];
          return (
            <g key={i} data-testid={`net-panel-${i}`} data-color={color ?? ''}>
              <rect className={`nf-panel${color ? ` nf-c-${color}` : ''}${unknown ? ' is-unknown' : ''}`} x={f(p.x)} y={f(p.y)} width={f(p.w)} height={f(p.h)} />
              {net.grid &&
                Array.from({ length: rect.w - 1 }, (_, k) => <line key={`v${k}`} className="nf-grid" x1={f(p.x + (k + 1) * U)} y1={f(p.y)} x2={f(p.x + (k + 1) * U)} y2={f(p.y + p.h)} />)}
              {net.grid &&
                Array.from({ length: rect.h - 1 }, (_, k) => <line key={`h${k}`} className="nf-grid" x1={f(p.x)} y1={f(p.y + (k + 1) * U)} x2={f(p.x + p.w)} y2={f(p.y + (k + 1) * U)} />)}
              {(color || unknown || text !== undefined) && (
                <text className="nf-face-text" x={f(p.x + p.w / 2)} y={f(p.y + p.h / 2)} textAnchor="middle" dominantBaseline="central">
                  {unknown ? '?' : text !== undefined ? text : color ? COLOR_SYMBOL[color] : ''}
                </text>
              )}
              {color && !compact && (
                <text className="nf-color-name" x={f(p.x + p.w / 2)} y={f(p.y + p.h - 5)} textAnchor="middle">
                  {t(`solids.net.color.${color}`)}
                </text>
              )}
            </g>
          );
        })}
        {(net.sides ?? []).map((side, i) => {
          const p = box(net.rects[side.rect]);
          const at: Record<string, [number, number]> = {
            N: [p.x + p.w / 2, p.y - 9],
            S: [p.x + p.w / 2, p.y + p.h + 10],
            E: [p.x + p.w + 11, p.y + p.h / 2],
            W: [p.x - 11, p.y + p.h / 2],
          };
          const [tx, ty] = at[side.side];
          return (
            <text key={i} className="nf-side" x={f(tx)} y={f(ty)} textAnchor="middle" dominantBaseline="central" data-testid="net-side-label">
              {side.text}
            </text>
          );
        })}
      </svg>
    </figure>
  );
}

/** A cube seen from a corner: top, front and right faces, each with its colour and symbol. */
export function ColorCube({ corner, label, compact = false, testId = 'color-cube' }: { corner: CornerSpec; label: string; compact?: boolean; testId?: string }) {
  const { t } = useTranslation();
  const faces: { key: 'top' | 'front' | 'right'; points: string; cx: number; cy: number }[] = [
    { key: 'top', points: '60,10 110,32 60,54 10,32', cx: 60, cy: 32 },
    { key: 'front', points: '10,32 60,54 60,112 10,90', cx: 35, cy: 72 },
    { key: 'right', points: '60,54 110,32 110,90 60,112', cx: 85, cy: 72 },
  ];
  return (
    <figure className={`nf nf-cube${compact ? ' is-compact' : ''}`} dir="ltr" data-testid={testId}>
      <svg className="nf-svg" viewBox="0 0 120 122" role="img" aria-label={label}>
        {faces.map(({ key, points, cx, cy }) => {
          const color = corner[key];
          return (
            <g key={key} data-testid={`color-cube-${key}`} data-color={color ?? ''}>
              <polygon className={`nf-panel${color ? ` nf-c-${color}` : ' is-unknown'}`} points={points} />
              <text className="nf-face-text" x={cx} y={cy - (compact || !color ? 0 : 5)} textAnchor="middle" dominantBaseline="central">
                {color ? COLOR_SYMBOL[color] : '?'}
              </text>
              {!compact && color && (
                <text className="nf-color-name" x={cx} y={cy + 11} textAnchor="middle">
                  {t(`solids.net.color.${color}`)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
