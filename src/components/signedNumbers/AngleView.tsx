import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CENTER,
  LABEL_RING,
  RAY_LENGTH,
  VIEW,
  arcMiddle,
  arcRadius,
  labelSpots,
  shownArcs,
  norm360,
  point,
  rayOf,
  vertexLabelDirection,
  type AngleArc,
  type AngleFigure,
} from '../../signedNumbers/angles/angleModel';
import './AngleView.css';

/** A ray the student can turn: by dragging its end or with the arrow keys. */
export interface AngleHandle {
  rayId: string;
  /** Called with the new direction in whole degrees (already rounded). */
  onTurn: (degrees: number) => void;
  /** Accessible name of the handle. */
  label: string;
  /** Accessible value text. */
  valueText?: string;
}

interface Props {
  figure: AngleFigure;
  /** Show the sector that was asked for. */
  revealed?: boolean;
  handle?: AngleHandle;
  /** Rays drawn in the accent colour (e.g. a bisector). */
  emphasis?: string[];
  testId?: string;
  className?: string;
}

const fix = (value: number): string => value.toFixed(2);
const at = (degrees: number, radius: number) => {
  const p = point(degrees, radius);
  return { x: CENTER + p.x, y: CENTER + p.y };
};

function arcPath(figure: AngleFigure, arc: AngleArc, extra = 0, closed = false): string {
  const a = rayOf(figure, arc.from).deg;
  const b = rayOf(figure, arc.to).deg;
  const radius = arcRadius(arc.level) + extra;
  const start = at(a, radius);
  const end = at(b, radius);
  let flag: 0 | 1;
  if (arc.value >= 180 - 1e-9) flag = norm360(arcMiddle(figure, arc) - a) < 180 ? 0 : 1;
  else flag = ((b - a + 540) % 360) - 180 > 0 ? 0 : 1;
  const curve = `A ${radius} ${radius} 0 0 ${flag} ${fix(end.x)} ${fix(end.y)}`;
  return closed
    ? `M ${CENTER} ${CENTER} L ${fix(start.x)} ${fix(start.y)} ${curve} Z`
    : `M ${fix(start.x)} ${fix(start.y)} ${curve}`;
}

const wedgePath = (figure: AngleFigure, arc: AngleArc): string => arcPath(figure, arc, 4, true);

function rightMark(figure: AngleFigure, arc: AngleArc): string {
  const a = rayOf(figure, arc.from).deg;
  const b = rayOf(figure, arc.to).deg;
  const size = 17;
  const p = at(a, size);
  const q = at(b, size);
  const corner = { x: p.x + q.x - CENTER, y: p.y + q.y - CENTER };
  return `M ${fix(p.x)} ${fix(p.y)} L ${fix(corner.x)} ${fix(corner.y)} L ${fix(q.x)} ${fix(q.y)}`;
}

function ArcShape({ figure, arc, kind }: { figure: AngleFigure; arc: AngleArc; kind: 'given' | 'reveal' }) {
  const tone = arc.tone ?? (kind === 'reveal' ? 'accent' : 'main');
  const middle = arcMiddle(figure, arc);
  const radius = arcRadius(arc.level);
  return (
    <g className={`av-arc av-${tone}${kind === 'reveal' ? ' is-reveal' : ''}`} data-testid={`av-arc-${arc.from}${arc.to}`}>
      {arc.right ? <path className="av-arcline" d={rightMark(figure, arc)} fill="none" /> : <path className="av-arcline" d={arcPath(figure, arc)} fill="none" />}
      {!arc.right &&
        arc.ticks &&
        Array.from({ length: arc.ticks }, (_, index) => {
          const spread = (index - (arc.ticks! - 1) / 2) * 7;
          const inner = at(middle + spread, radius - 5);
          const outer = at(middle + spread, radius + 5);
          return <line key={index} className="av-tick" x1={fix(inner.x)} y1={fix(inner.y)} x2={fix(outer.x)} y2={fix(outer.y)} />;
        })}
    </g>
  );
}

/** An angle diagram drawn from the semantic model (always left to right, whatever the page direction). */
export function AngleView({ figure, revealed = false, handle, emphasis = [], testId = 'angle-view', className }: Props) {
  const { t } = useTranslation();
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const arcs = shownArcs(figure, revealed);
  const spots = labelSpots(figure, arcs);
  const vertexAt = at(vertexLabelDirection(figure), 17);
  const summaryKey = `angleUnit.common.summary.${figure.summary ?? 'generic'}`;

  const turnFromPointer = (event: PointerEvent<SVGElement>) => {
    const svg = svgRef.current;
    if (!svg || !handle) return;
    const box = svg.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * VIEW - CENTER;
    const y = ((event.clientY - box.top) / box.height) * VIEW - CENTER;
    if (Math.hypot(x, y) < 6) return;
    handle.onTurn(Math.round(norm360((Math.atan2(-y, x) * 180) / Math.PI)) % 360);
  };
  const onKey = (event: KeyboardEvent<SVGGElement>) => {
    if (!handle) return;
    const step = event.shiftKey ? 5 : 1;
    const current = rayOf(figure, handle.rayId).deg;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') handle.onTurn(norm360(current + step));
    else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') handle.onTurn(norm360(current - step));
    else return;
    event.preventDefault();
  };

  return (
    <figure className={`av${className ? ` ${className}` : ''}${handle ? ' is-drag' : ''}`} data-testid={testId} dir="ltr">
      <svg
        ref={svgRef}
        className="av-svg"
        viewBox={`0 0 ${VIEW} ${VIEW}`}
        role="img"
        aria-label={t(summaryKey, { defaultValue: t('angleUnit.common.summary.generic') })}
        onPointerMove={(event) => dragging.current && turnFromPointer(event)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
      >
        {figure.axes && (
          <g className="av-axes" aria-hidden="true">
            <line x1={8} y1={CENTER} x2={VIEW - 8} y2={CENTER} />
            <line x1={CENTER} y1={8} x2={CENTER} y2={VIEW - 8} />
          </g>
        )}
        {arcs.map((arc, index) => arc.fill && <ArcFill key={`f${index}`} figure={figure} arc={arc} />)}
        {figure.rays.map((ray) => {
          const end = at(ray.deg, RAY_LENGTH);
          const strong = emphasis.includes(ray.id);
          return (
            <g key={ray.id} className={`av-ray${strong ? ' is-strong' : ''}`} data-testid={`av-ray-${ray.id}`}>
              <line x1={CENTER} y1={CENTER} x2={fix(end.x)} y2={fix(end.y)} />
              <circle cx={fix(end.x)} cy={fix(end.y)} r={3} />
              {(() => {
                const label = at(ray.deg, LABEL_RING);
                return (
                  <text x={fix(label.x)} y={fix(label.y)} textAnchor="middle" dominantBaseline="central" className="av-point">
                    {ray.id}
                  </text>
                );
              })()}
            </g>
          );
        })}
        {arcs.map((arc, index) => (
          <ArcShape key={`a${index}`} figure={figure} arc={arc} kind={figure.reveal?.includes(arc) ? 'reveal' : 'given'} />
        ))}
        <circle className="av-vertex" cx={CENTER} cy={CENTER} r={3.6} />
        <text className="av-point av-vertex-name" x={fix(vertexAt.x)} y={fix(vertexAt.y)} textAnchor="middle" dominantBaseline="central">
          {figure.vertex}
        </text>
        {spots.map((spot, index) => (
          <text
            key={index}
            className={`av-label av-${spot.arc.tone ?? (figure.reveal?.includes(spot.arc) ? 'accent' : 'main')}`}
            x={fix(CENTER + spot.x)}
            y={fix(CENTER + spot.y)}
            textAnchor="middle"
            dominantBaseline="central"
            data-testid="av-label"
          >
            {spot.text}
          </text>
        ))}
        {handle &&
          (() => {
            const ray = rayOf(figure, handle.rayId);
            const end = at(ray.deg, RAY_LENGTH);
            return (
              <g
                className="av-handle"
                tabIndex={0}
                role="slider"
                aria-label={handle.label}
                aria-valuemin={0}
                aria-valuemax={360}
                aria-valuenow={Math.round(ray.deg)}
                aria-valuetext={handle.valueText}
                data-testid="av-handle"
                onKeyDown={onKey}
                onPointerDown={(event) => {
                  dragging.current = true;
                  (event.currentTarget.ownerSVGElement as SVGSVGElement | null)?.setPointerCapture?.(event.pointerId);
                  turnFromPointer(event);
                }}
              >
                <circle cx={fix(end.x)} cy={fix(end.y)} r={20} className="av-handle-hit" />
                <circle cx={fix(end.x)} cy={fix(end.y)} r={9} className="av-handle-dot" />
              </g>
            );
          })()}
      </svg>
      {figure.notToScale && (
        <figcaption className="av-note" data-testid="av-not-to-scale">
          {t('angleUnit.common.notToScale')}
        </figcaption>
      )}
    </figure>
  );
}

function ArcFill({ figure, arc }: { figure: AngleFigure; arc: AngleArc }) {
  return <path className={`av-wedge av-${arc.tone ?? 'main'}`} d={wedgePath(figure, arc)} />;
}
