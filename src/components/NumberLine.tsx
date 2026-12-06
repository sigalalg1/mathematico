import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { formatSigned } from '../utils/signedNumbers';
import { labelStride } from '../signedNumbers/numberLineModel';
import './NumberLine.css';

export type NumberLineVariant = 'default' | 'start' | 'result' | 'ghost' | 'correct' | 'incorrect';

export interface NumberLineMarker {
  id: string;
  value: number;
  /** Short caption drawn beside the marker, e.g. "A" or "-3". */
  label?: string;
  variant?: NumberLineVariant;
}

export interface NumberLineClickable {
  id: string;
  value: number;
  /** When given, the point is drawn as a named dot; otherwise as a bare clickable tick. */
  label?: string;
}

/** A curved arrow beside the line showing a move from one value to another. */
export interface NumberLineHop {
  id: string;
  from: number;
  to: number;
  label?: string;
  variant?: 'default' | 'correct' | 'incorrect';
}

/** A bracket under (or beside) the line measuring the gap between two values, e.g. a distance from 0. */
export interface NumberLineSpan {
  id: string;
  from: number;
  to: number;
  label?: string;
  variant?: 'default' | 'correct' | 'incorrect';
}

/** A translucent band along the line, e.g. "every number greater than -3". */
export interface NumberLineRegion {
  id: string;
  from: number;
  to: number;
  variant?: 'default' | 'correct' | 'incorrect';
}

/**
 * A point the student places by tapping the line or dragging the handle. The
 * position is a whole number of `steps` — the snap interval chosen by the
 * question — so the caller gets an exact integer, never a pixel or a float.
 */
export interface NumberLinePlacement {
  /** Number of equal snap intervals between `min` and `max`. */
  steps: number;
  /** Current snap position (0…steps), or null before the first tap. */
  index: number | null;
  onChange: (index: number) => void;
  locked?: boolean;
  state?: 'idle' | 'correct' | 'incorrect';
  /** Caption above the handle. Describe what the student chose, never the answer. */
  label?: string;
  ariaLabel: string;
  /** Spoken value for assistive tech, e.g. "-2.5". */
  valueText?: (index: number) => string;
}

interface NumberLineProps {
  min: number;
  max: number;
  /** Distance between drawn ticks, in value units. Defaults to 1. */
  step?: number;
  /** Which tick values show their number. Omit (or pass null) to label every tick that fits. */
  labeledValues?: number[] | null;
  /** Full control of tick captions: return text, or null for a bare tick. Wins over `labeledValues`. */
  tickLabel?: (value: number, index: number) => string | null;
  /**
   * With `tickLabel`, still drop labels that would collide (keeping zero and every n-th tick from it).
   * Leave off when the caller chose exactly which ticks to label — those must all show.
   */
  thinLabels?: boolean;
  /** `false` draws a bare line with no tick marks (only points and what is added to it). */
  showTicks?: boolean;
  /** `vertical` puts larger values higher; negatives below zero. Never mirrored by page direction. */
  orientation?: 'horizontal' | 'vertical';
  markers?: NumberLineMarker[];
  /** A marker that slides smoothly whenever its value changes. */
  walker?: { value: number; label?: string } | null;
  hops?: NumberLineHop[];
  /** Replays the hop draw-in animation whenever this changes. */
  hopSeed?: number | string;
  spans?: NumberLineSpan[];
  regions?: NumberLineRegion[];
  clickablePoints?: NumberLineClickable[];
  onSelectPoint?: (id: string) => void;
  selectedPointId?: string | null;
  correctPointId?: string | null;
  /** Reveals correct/incorrect styling on the clickable points. */
  pointsAnswered?: boolean;
  /** Blocks further clicks. Defaults to `pointsAnswered`. */
  pointsLocked?: boolean;
  /** A dashed line of symmetry drawn through this value (0 for opposite numbers). */
  symmetryAxisAt?: number | null;
  placement?: NumberLinePlacement;
  /** Accessible description of what the line shows. */
  ariaLabel?: string;
  size?: 'md' | 'lg';
}

const FALLBACK_WIDTH = 640;
const MIN_WIDTH = 260;
const MAX_WIDTH = 760;
const VIEW_H = 172;
const PAD = 34;
const LINE_Y = 86;
const TICK_HALF = 6;
const MIN_ARC = 30;
const MAX_ARC = 62;
const MIN_LABEL_GAP = 40;

const VERTICAL_W = 300;
const VERTICAL_H = 400;
const VERTICAL_AXIS_X = 170;
const VERTICAL_PAD = 40;

const round6 = (value: number) => Math.round(value * 1e6) / 1e6;
const isZero = (value: number) => Math.abs(value) < 1e-9;

/** Reads the rendered width so the drawing is 1:1 with the screen and text stays a real, readable size. */
function useMeasuredWidth(fallback: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const apply = () => {
      const measured = element.clientWidth;
      if (measured > 0) setWidth(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(measured))));
    };
    apply(); // measure before the first paint so the line never flashes at the fallback size
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(apply);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

interface ParsedFraction {
  negative: boolean;
  whole: string;
  numerator: string;
  denominator: string;
}

/** Recognises "-3/4" and "-2 1/2" so ticks can show a stacked fraction instead of a slash. */
function parseFractionLabel(text: string): ParsedFraction | null {
  const match = /^(-?)(?:(\d+) )?(\d+)\/(\d+)$/.exec(text);
  return match ? { negative: match[1] === '-', whole: match[2] ?? '', numerator: match[3], denominator: match[4] } : null;
}

/**
 * A number caption in the SVG. Plain numbers are text; a fraction is drawn
 * stacked (numerator, bar, denominator) like on paper, so `-1/2` never reads as
 * a slash-separated string.
 */
function Caption({
  x,
  y,
  text,
  anchor,
  className,
  vertical,
}: {
  x: number;
  y: number;
  text: string;
  anchor: 'start' | 'middle' | 'end';
  className: string;
  vertical: boolean;
}) {
  const fraction = parseFractionLabel(text);
  const baseline = vertical ? { dominantBaseline: 'central' as const } : {};
  if (!fraction) {
    return (
      <text x={x} y={y} textAnchor={anchor} className={className} {...baseline}>
        {text}
      </text>
    );
  }
  const charW = 7.4;
  const lead = `${fraction.negative ? '-' : ''}${fraction.whole}`;
  const leadW = lead.length * charW + (lead ? 3 : 0);
  const fracW = Math.max(fraction.numerator.length, fraction.denominator.length) * charW + 6;
  const total = leadW + fracW;
  const x0 = anchor === 'middle' ? x - total / 2 : anchor === 'end' ? x - total : x;
  const midY = vertical ? y : y - 4;
  return (
    <g className="number-line-fraction" role="img" aria-label={text}>
      {lead && (
        <text x={x0} y={midY + 5} textAnchor="start" className={className}>
          {lead}
        </text>
      )}
      <text x={x0 + leadW + fracW / 2} y={midY - 3} textAnchor="middle" className={className}>
        {fraction.numerator}
      </text>
      <line x1={x0 + leadW} y1={midY + 1} x2={x0 + leadW + fracW} y2={midY + 1} className="number-line-fraction-bar" />
      <text x={x0 + leadW + fracW / 2} y={midY + 13} textAnchor="middle" className={className}>
        {fraction.denominator}
      </text>
    </g>
  );
}

/**
 * A prop-driven number line shared by every Signed Numbers activity. It keeps
 * no mathematical state and generates nothing: what it draws is decided by the
 * caller, exactly like `CoordinateGrid` does for the plane.
 *
 * Direction is a mathematical fact, not a layout choice: values always
 * increase to the right (or upward when vertical), whatever the page
 * direction. The whole component is `dir="ltr"` for that reason.
 */
export function NumberLine({
  min,
  max,
  step = 1,
  labeledValues = null,
  tickLabel,
  thinLabels = false,
  showTicks = true,
  orientation = 'horizontal',
  markers = [],
  walker = null,
  hops = [],
  hopSeed = 0,
  spans = [],
  regions = [],
  clickablePoints = [],
  onSelectPoint,
  selectedPointId = null,
  correctPointId = null,
  pointsAnswered = false,
  pointsLocked = pointsAnswered,
  symmetryAxisAt = null,
  placement,
  ariaLabel,
  size = 'md',
}: NumberLineProps) {
  const lineId = useId();
  const vertical = orientation === 'vertical';
  const { ref: stageRef, width: measured } = useMeasuredWidth(FALLBACK_WIDTH);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);

  const viewW = vertical ? VERTICAL_W : measured;
  const viewH = vertical ? VERTICAL_H : VIEW_H;
  const axisAcross = vertical ? VERTICAL_AXIS_X : LINE_Y;
  const pad = vertical ? VERTICAL_PAD : PAD;
  const span = max - min;
  const usable = (vertical ? viewH : viewW) - pad * 2;

  /** Position along the axis in drawing units. Vertical grows upward. */
  const along = (value: number) => {
    const fraction = span === 0 ? 0.5 : (value - min) / span;
    return vertical ? viewH - pad - fraction * usable : pad + fraction * usable;
  };
  /** A drawing point at `a` along the axis and `c` across it (+c = caption side, -c = marker side). */
  const at = (a: number, c: number) => (vertical ? { x: axisAcross - c, y: a } : { x: a, y: axisAcross + c });

  const tickCount = Math.max(0, Math.round(span / step));
  const ticks: number[] = Array.from({ length: tickCount + 1 }, (_, index) => round6(min + index * step));

  const showsLabel = (value: number, index: number): string | null => {
    if (tickLabel) {
      const text = tickLabel(value, index);
      if (text === null || !thinLabels) return text;
      const zero = ticks.findIndex(isZero);
      return (index - (zero >= 0 ? zero : 0)) % labelStrideFor === 0 ? text : null;
    }
    if (labeledValues !== null) {
      return labeledValues.some((labeled) => Math.abs(labeled - value) < 1e-6) ? formatSigned(value) : null;
    }
    // Labels the line can fit: every `stride`-th tick, counted from zero when it is a tick.
    const zeroIndex = ticks.findIndex(isZero);
    const origin = zeroIndex >= 0 ? zeroIndex : 0;
    return (index - origin) % labelStrideFor === 0 ? formatSigned(value) : null;
  };
  const labelStrideFor = labelStride(ticks.length, usable, vertical ? 30 : MIN_LABEL_GAP);

  const labelTexts = ticks.map((value, index) => (showTicks || tickLabel ? showsLabel(value, index) : null));
  const hasFractionLabels = labelTexts.some((text) => text !== null && parseFractionLabel(text) !== null);
  const captionC = vertical ? 16 : hasFractionLabels ? 28 : 24;
  const spanTop = vertical ? 70 : hasFractionLabels ? 52 : 32;
  const spanBottom = spanTop + 20;

  const isInteractive = clickablePoints.length > 0 || Boolean(placement);
  const dense = ticks.length > 21;

  function handleKeyDown(event: KeyboardEvent, id: string) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelectPoint?.(id);
    }
  }

  // --- placement (tap anywhere on the line, or drag the handle) --------------
  function indexFromPointer(event: PointerEvent): number {
    const svg = svgRef.current;
    const steps = placement?.steps ?? 1;
    if (!svg) return 0;
    const rect = svg.getBoundingClientRect();
    const scaleX = rect.width > 0 ? viewW / rect.width : 1;
    const scaleY = rect.height > 0 ? viewH / rect.height : 1;
    const a = vertical ? (event.clientY - rect.top) * scaleY : (event.clientX - rect.left) * scaleX;
    const fraction = vertical ? (viewH - pad - a) / usable : (a - pad) / usable;
    return Math.min(steps, Math.max(0, Math.round(fraction * steps)));
  }

  function onPlacementDown(event: PointerEvent<SVGGElement>) {
    if (!placement || placement.locked) return;
    dragging.current = true;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    placement.onChange(indexFromPointer(event));
  }
  function onPlacementMove(event: PointerEvent<SVGGElement>) {
    if (!placement || placement.locked || !dragging.current) return;
    const next = indexFromPointer(event);
    if (next !== placement.index) placement.onChange(next);
  }
  function onPlacementUp(event: PointerEvent<SVGGElement>) {
    dragging.current = false;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  }
  function onHandleKey(event: KeyboardEvent<SVGGElement>) {
    if (!placement || placement.locked) return;
    const current = placement.index ?? Math.round(placement.steps / 2);
    const jump = event.shiftKey ? Math.max(1, Math.round(placement.steps / 10)) : 1;
    let next: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = current + jump;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = current - jump;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = placement.steps;
    if (next === null) return;
    event.preventDefault();
    placement.onChange(Math.min(placement.steps, Math.max(0, next)));
  }

  // --- arcs ----------------------------------------------------------------------
  function arcHeight(from: number, to: number) {
    return Math.min(MAX_ARC, Math.max(MIN_ARC, Math.abs(along(to) - along(from)) * 0.55));
  }
  function arcPath(from: number, to: number): string {
    const height = arcHeight(from, to);
    const a = at(along(from), -4);
    const b = at(along(to), -4);
    const control = at((along(from) + along(to)) / 2, -4 - height * 2);
    return `M ${a.x} ${a.y} Q ${control.x} ${control.y} ${b.x} ${b.y}`;
  }

  const axisFrom = vertical ? at(viewH - pad + 18, 0) : at(pad - 18, 0);
  const axisTo = vertical ? at(pad - 18, 0) : at(viewW - pad + 18, 0);
  const tailEnd = vertical ? at(viewH - pad + 4, 0) : at(pad - 4, 0);

  const handleValue = placement && placement.index !== null ? min + (placement.index / placement.steps) * span : null;
  const handleAt = handleValue === null ? null : at(along(handleValue), 0);
  const placementClass = placement?.state && placement.state !== 'idle' ? ` is-${placement.state}` : '';

  const markerLabelAnchor = vertical ? 'start' : 'middle';
  const markerLabelC = -16;

  return (
    <div className={`number-line ${size === 'lg' ? 'number-line-lg' : ''} ${vertical ? 'number-line-vertical' : ''}`} dir="ltr">
      <div ref={stageRef} className="number-line-stage">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${viewW} ${viewH}`}
          width={vertical ? VERTICAL_W : undefined}
          className={`number-line-svg ${dense ? 'number-line-dense' : ''}`}
          role={isInteractive ? undefined : 'img'}
          aria-label={ariaLabel}
          aria-hidden={isInteractive || ariaLabel ? undefined : true}
        >
          <defs>
            <marker id={`${lineId}-axis-arrow`} markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 Z" className="number-line-arrow-head" />
            </marker>
            <marker id={`${lineId}-hop-arrow`} markerWidth="7" markerHeight="7" refX="5.5" refY="3.5" orient="auto">
              <path d="M0,0 L7,3.5 L0,7 Z" className="number-line-hop-head" />
            </marker>
          </defs>

          {regions.map((region) => {
            const a1 = along(Math.min(region.from, region.to));
            const a2 = along(Math.max(region.from, region.to));
            const lo = Math.min(a1, a2);
            const length = Math.max(2, Math.abs(a2 - a1));
            const box = vertical
              ? { x: axisAcross - 20, y: lo, width: 40, height: length }
              : { x: lo, y: axisAcross - 20, width: length, height: 40 };
            return (
              <rect
                key={`region-${region.id}`}
                {...box}
                className={`number-line-region number-line-region-${region.variant ?? 'default'}`}
              />
            );
          })}

          {symmetryAxisAt !== null && (
            <line
              x1={at(along(symmetryAxisAt), -44).x}
              y1={at(along(symmetryAxisAt), -44).y}
              x2={at(along(symmetryAxisAt), 44).x}
              y2={at(along(symmetryAxisAt), 44).y}
              className="number-line-symmetry"
            />
          )}

          <line
            x1={axisFrom.x}
            y1={axisFrom.y}
            x2={axisTo.x}
            y2={axisTo.y}
            className="number-line-axis"
            markerEnd={`url(#${lineId}-axis-arrow)`}
          />
          <line x1={axisFrom.x} y1={axisFrom.y} x2={tailEnd.x} y2={tailEnd.y} className="number-line-axis-tail" />

          {(showTicks || tickLabel) &&
            ticks.map((value, index) => {
              const a = along(value);
              const p1 = at(a, -TICK_HALF);
              const p2 = at(a, TICK_HALF);
              const text = labelTexts[index];
              const labelPoint = at(a, captionC);
              return (
                <g key={`tick-${index}`}>
                  {showTicks && (
                    <line
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      className={isZero(value) ? 'number-line-tick number-line-tick-zero' : 'number-line-tick'}
                    />
                  )}
                  {text !== null && (
                    <Caption
                      x={labelPoint.x}
                      y={labelPoint.y}
                      text={text}
                      anchor={vertical ? 'end' : 'middle'}
                      className="number-line-tick-label"
                      vertical={vertical}
                    />
                  )}
                </g>
              );
            })}

          {hops.map((hop) => {
            const peak = at((along(hop.from) + along(hop.to)) / 2, -4 - arcHeight(hop.from, hop.to) - 6);
            return (
              <g key={`hop-${hop.id}-${hopSeed}`} className={`number-line-hop number-line-hop-${hop.variant ?? 'default'}`}>
                <path d={arcPath(hop.from, hop.to)} className="number-line-hop-path" markerEnd={`url(#${lineId}-hop-arrow)`} />
                {hop.label && (
                  <text x={peak.x} y={peak.y} textAnchor={vertical ? 'start' : 'middle'} className="number-line-hop-label">
                    {hop.label}
                  </text>
                )}
              </g>
            );
          })}

          {spans.map((spanItem) => {
            const a1 = along(spanItem.from);
            const a2 = along(spanItem.to);
            const p = [at(a1, spanTop), at(a1, spanBottom), at(a2, spanBottom), at(a2, spanTop)];
            const label = at((a1 + a2) / 2, spanBottom + (vertical ? 10 : 18));
            return (
              <g key={`span-${spanItem.id}`} className={`number-line-span number-line-span-${spanItem.variant ?? 'default'}`}>
                <path
                  d={`M ${p[0].x} ${p[0].y} L ${p[1].x} ${p[1].y} L ${p[2].x} ${p[2].y} L ${p[3].x} ${p[3].y}`}
                  className="number-line-span-bracket"
                />
                {spanItem.label && (
                  <text
                    x={label.x}
                    y={label.y}
                    textAnchor={vertical ? 'end' : 'middle'}
                    dominantBaseline={vertical ? 'central' : undefined}
                    className="number-line-span-label"
                  >
                    {spanItem.label}
                  </text>
                )}
              </g>
            );
          })}

          {markers.map((marker) => {
            const dot = at(along(marker.value), 0);
            const label = at(along(marker.value), markerLabelC);
            return (
              <g key={`marker-${marker.id}`} className={`number-line-marker number-line-marker-${marker.variant ?? 'default'}`}>
                <circle cx={dot.x} cy={dot.y} r={8} className="number-line-marker-dot" />
                {marker.label && (
                  <text
                    x={label.x}
                    y={label.y}
                    textAnchor={markerLabelAnchor}
                    dominantBaseline={vertical ? 'central' : undefined}
                    className="number-line-marker-label"
                  >
                    {marker.label}
                  </text>
                )}
              </g>
            );
          })}

          {walker && (
            <g
              className="number-line-walker"
              transform={`translate(${at(along(walker.value), 0).x}, ${at(along(walker.value), 0).y})`}
            >
              <circle r={10} className="number-line-walker-dot" />
              {walker.label && (
                <text
                  x={vertical ? 18 : 0}
                  y={vertical ? 0 : -18}
                  textAnchor={vertical ? 'start' : 'middle'}
                  dominantBaseline={vertical ? 'central' : undefined}
                  className="number-line-walker-label"
                >
                  {walker.label}
                </text>
              )}
            </g>
          )}

          {clickablePoints.map((candidate) => {
            const stateClass = pointsAnswered
              ? candidate.id === correctPointId
                ? 'is-correct'
                : candidate.id === selectedPointId
                  ? 'is-incorrect'
                  : ''
              : '';
            const dot = at(along(candidate.value), 0);
            const label = at(along(candidate.value), -18);
            const hit = vertical
              ? { x: dot.x - 22, y: dot.y - 13, width: 44, height: 26 }
              : { x: dot.x - 13, y: dot.y - 22, width: 26, height: 44 };
            return (
              <g
                key={`clickable-${candidate.id}`}
                role="button"
                tabIndex={pointsLocked ? -1 : 0}
                aria-label={candidate.label ?? formatSigned(candidate.value)}
                aria-pressed={selectedPointId === candidate.id}
                className={`number-line-point ${candidate.label ? 'is-named' : ''} ${stateClass} ${pointsLocked ? 'is-disabled' : ''}`}
                onClick={() => onSelectPoint?.(candidate.id)}
                onKeyDown={(event) => handleKeyDown(event, candidate.id)}
              >
                <rect {...hit} className="number-line-point-hit" />
                <circle cx={dot.x} cy={dot.y} r={candidate.label ? 8 : 6} className="number-line-point-dot" />
                {candidate.label && (
                  <text
                    x={label.x}
                    y={label.y}
                    textAnchor={markerLabelAnchor}
                    dominantBaseline={vertical ? 'central' : undefined}
                    className="number-line-point-label"
                  >
                    {candidate.label}
                  </text>
                )}
              </g>
            );
          })}

          {placement && (
            <g
              className={`number-line-placement${placementClass}${placement.locked ? ' is-locked' : ''}`}
              onPointerDown={onPlacementDown}
              onPointerMove={onPlacementMove}
              onPointerUp={onPlacementUp}
              onPointerCancel={onPlacementUp}
            >
              {/* A generous tap band along the whole line: no pixel-perfect aiming. */}
              <rect
                x={vertical ? axisAcross - 40 : 0}
                y={vertical ? 0 : axisAcross - 34}
                width={vertical ? 80 : viewW}
                height={vertical ? viewH : 68}
                className="number-line-placement-band"
                data-testid="number-line-band"
              />
              {/*
                Always present as a slider so a keyboard or screen-reader user can place the point
                (the first arrow key starts from the middle). Until it is placed there is no dot,
                so nothing on screen hints at where the answer is.
              */}
              <g
                role="slider"
                tabIndex={placement.locked ? -1 : 0}
                aria-label={placement.ariaLabel}
                aria-orientation={vertical ? 'vertical' : 'horizontal'}
                aria-valuemin={0}
                aria-valuemax={placement.steps}
                aria-valuenow={placement.index ?? undefined}
                aria-valuetext={placement.index === null ? undefined : placement.valueText?.(placement.index)}
                aria-disabled={placement.locked}
                onKeyDown={onHandleKey}
                data-testid="number-line-handle"
                className={`number-line-handle${handleAt ? '' : ' is-unplaced'}`}
              >
                {handleAt && (
                  <>
                    <circle cx={handleAt.x} cy={handleAt.y} r={16} className="number-line-handle-halo" />
                    <circle cx={handleAt.x} cy={handleAt.y} r={9} className="number-line-handle-dot" />
                    {placement.label && (
                      <text
                        x={vertical ? handleAt.x + 24 : handleAt.x}
                        y={vertical ? handleAt.y : handleAt.y - 24}
                        textAnchor={vertical ? 'start' : 'middle'}
                        dominantBaseline={vertical ? 'central' : undefined}
                        className="number-line-handle-label"
                      >
                        {placement.label}
                      </text>
                    )}
                  </>
                )}
              </g>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
