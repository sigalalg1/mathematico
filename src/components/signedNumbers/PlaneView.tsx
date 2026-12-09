/**
 * The coordinate plane drawn from a `PlaneFigure`: axes with their own tick
 * numbers, an optional grid, points, segments and shapes. Every value is exact
 * data; pixels only appear here, and a tap is converted straight back to a
 * coordinate and snapped, so zooming or a large finger never changes the maths.
 * One grid interval is one square on screen on both axes, so a shape keeps its
 * true proportions whatever the tick numbers say.
 */
import { useId, useRef, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { formatRational, toNumber, type Rational } from '../../signedNumbers/rational';
import { display } from '../../signedNumbers/exprTree';
import { intervalsOf, locate, tickValue, type AxisSpec, type PlaneFigure, type PlaneLayer, type Pt } from '../../signedNumbers/plane/planeModel';
import './PlaneView.css';

const PAD_L = 40;
const PAD_R = 18;
const PAD_T = 22;
const PAD_B = 36;

export interface PlaneInteraction {
  /** Snap tapped places to multiples of this value. */
  snap: Rational;
  onPick: (point: Pt) => void;
  /** Keep following the pointer while it is down (a draggable handle). */
  drag?: boolean;
  /** Points marked by the student, drawn as rings. */
  picked?: Pt[];
  disabled?: boolean;
}

interface Props {
  figure: PlaneFigure;
  revealed?: boolean;
  interaction?: PlaneInteraction;
  className?: string;
  testId?: string;
}

const num = (value: Rational): number => toNumber(value);

function cellSizeFor(nx: number, ny: number): number {
  // Keep the picture inside about 340 x 340 viewBox units and never smaller than 12 per interval.
  const byWidth = (340 - PAD_L - PAD_R) / nx;
  const byHeight = (340 - PAD_T - PAD_B) / ny;
  return Math.max(12, Math.min(30, byWidth, byHeight));
}

export function PlaneView({ figure, revealed = false, interaction, className, testId = 'plane' }: Props) {
  const { t } = useTranslation();
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const markerId = useId();
  const nx = intervalsOf(figure.x);
  const ny = intervalsOf(figure.y);
  const cell = cellSizeFor(nx, ny);
  const width = PAD_L + nx * cell + PAD_R;
  const height = PAD_T + ny * cell + PAD_B;
  const xMin = num(figure.x.min);
  const yMax = num(figure.y.max);
  const xStep = num(figure.x.step);
  const yStep = num(figure.y.step);
  const px = (value: Rational): number => PAD_L + ((num(value) - xMin) / xStep) * cell;
  const py = (value: Rational): number => PAD_T + ((yMax - num(value)) / yStep) * cell;
  const at = (p: Pt): [number, number] => [px(p.x), py(p.y)];

  const xAxisY = num(figure.y.min) <= 0 && num(figure.y.max) >= 0 ? py({ n: 0, d: 1 }) : py(figure.y.min);
  const yAxisX = num(figure.x.min) <= 0 && num(figure.x.max) >= 0 ? px({ n: 0, d: 1 }) : px(figure.x.min);

  const layers: PlaneLayer[] = revealed && figure.reveal ? [figure, figure.reveal] : [figure];

  function labelFor(axis: AxisSpec, index: number): string | null {
    if (axis.labels && index in axis.labels) return axis.labels[index];
    const value = tickValue(axis, index);
    const zeroIndex = Math.round(-num(axis.min) / num(axis.step));
    const every = axis.labelEvery ?? 1;
    const hasZero = num(axis.min) <= 0 && num(axis.max) >= 0;
    if (every > 1 && (index - (hasZero ? zeroIndex : 0)) % every !== 0) return null;
    return display(formatRational(value));
  }

  function toPoint(event: PointerEvent<SVGSVGElement> | React.MouseEvent<SVGSVGElement>): Pt | null {
    const svg = svgRef.current;
    if (!svg || !interaction) return null;
    const box = svg.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return null;
    const vx = ((event.clientX - box.left) / box.width) * width;
    const vy = ((event.clientY - box.top) / box.height) * height;
    const snapRound = (raw: number, min: Rational, max: Rational): Rational => {
      const snap = interaction.snap;
      const steps = Math.round(raw / (snap.n / snap.d));
      const value = { n: steps * snap.n, d: snap.d };
      // Clamp to the plane.
      if (value.n * min.d < min.n * value.d) return clampUp(min, snap);
      if (value.n * max.d > max.n * value.d) return clampDown(max, snap);
      return reduce(value);
    };
    const rawX = xMin + ((vx - PAD_L) / cell) * xStep;
    const rawY = yMax - ((vy - PAD_T) / cell) * yStep;
    return { x: snapRound(rawX, figure.x.min, figure.x.max), y: snapRound(rawY, figure.y.min, figure.y.max) };
  }

  const interactive = Boolean(interaction) && !interaction!.disabled;
  const toneClass = (tone: string | undefined): string => `pl-${tone ?? 'main'}`;

  return (
    <figure className={`plane${className ? ` ${className}` : ''}${interactive ? ' is-interactive' : ''}${interaction?.drag ? ' is-drag' : ''}`} data-testid={testId} dir="ltr">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className="plane-svg"
        role="img"
        aria-label={t(`coordUnit.plane.summary.${figure.summary ?? 'generic'}`, { defaultValue: t('coordUnit.plane.summary.generic') })}
        onClick={(event) => {
          if (!interactive || interaction!.drag) return;
          const point = toPoint(event);
          if (point) interaction!.onPick(point);
        }}
        onPointerDown={(event) => {
          if (!interactive || !interaction!.drag) return;
          dragging.current = true;
          event.currentTarget.setPointerCapture?.(event.pointerId);
          const point = toPoint(event);
          if (point) interaction!.onPick(point);
        }}
        onPointerMove={(event) => {
          if (!interactive || !interaction!.drag || !dragging.current) return;
          const point = toPoint(event);
          if (point) interaction!.onPick(point);
        }}
        onPointerUp={() => {
          dragging.current = false;
        }}
        onPointerCancel={() => {
          dragging.current = false;
        }}
      >
        <defs>
          <marker id={`${markerId}-end`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" className="pl-arrow" />
          </marker>
        </defs>

        <rect x={PAD_L} y={PAD_T} width={nx * cell} height={ny * cell} className="pl-bg" />

        {/* unit squares of a filled shape */}
        {layers.flatMap((layer, layerIndex) =>
          (layer.polygons ?? [])
            .filter((polygon) => polygon.fill)
            .flatMap((polygon, polygonIndex) => {
              const cells: React.ReactNode[] = [];
              for (let i = 0; i < nx; i += 1) {
                for (let j = 0; j < ny; j += 1) {
                  const centre: Pt = {
                    x: { n: Math.round((num(figure.x.min) + (i + 0.5) * xStep) * 1000), d: 1000 },
                    y: { n: Math.round((num(figure.y.min) + (j + 0.5) * yStep) * 1000), d: 1000 },
                  };
                  if (locate(centre, polygon.vertices) === 'interior') {
                    cells.push(<rect key={`${layerIndex}-${polygonIndex}-${i}-${j}`} x={PAD_L + i * cell} y={PAD_T + (ny - 1 - j) * cell} width={cell} height={cell} className="pl-cell" data-testid="plane-cell" />);
                  }
                }
              }
              return cells;
            }),
        )}

        {figure.grid !== 'none' &&
          Array.from({ length: nx + 1 }, (_, i) =>
            figure.grid === 'full' ? <line key={`gx${i}`} x1={PAD_L + i * cell} x2={PAD_L + i * cell} y1={PAD_T} y2={PAD_T + ny * cell} className="pl-grid" /> : null,
          )}
        {figure.grid === 'full' && Array.from({ length: ny + 1 }, (_, j) => <line key={`gy${j}`} x1={PAD_L} x2={PAD_L + nx * cell} y1={PAD_T + j * cell} y2={PAD_T + j * cell} className="pl-grid" />)}

        {/* axes */}
        <line x1={PAD_L} x2={PAD_L + nx * cell + 10} y1={xAxisY} y2={xAxisY} className="pl-axis" markerEnd={`url(#${markerId}-end)`} />
        <line x1={yAxisX} x2={yAxisX} y1={PAD_T + ny * cell} y2={PAD_T - 10} className="pl-axis" markerEnd={`url(#${markerId}-end)`} />

        {/* ticks and numbers */}
        {Array.from({ length: nx + 1 }, (_, i) => {
          const label = labelFor(figure.x, i);
          const x = PAD_L + i * cell;
          return (
            <g key={`tx${i}`}>
              <line x1={x} x2={x} y1={xAxisY - 3} y2={xAxisY + 3} className="pl-tick" />
              {label !== null && (
                <text x={x} y={xAxisY + 15} textAnchor="middle" className={`pl-num${label === '?' ? ' is-unknown' : ''}`} data-testid="plane-xnum">
                  {label}
                </text>
              )}
            </g>
          );
        })}
        {Array.from({ length: ny + 1 }, (_, j) => {
          const index = j;
          const label = labelFor(figure.y, index);
          const y = PAD_T + (ny - j) * cell;
          const skipZero = label === '0' && num(figure.x.min) <= 0 && num(figure.x.max) >= 0 && num(figure.y.min) <= 0 && num(figure.y.max) >= 0;
          return (
            <g key={`ty${j}`}>
              <line x1={yAxisX - 3} x2={yAxisX + 3} y1={y} y2={y} className="pl-tick" />
              {label !== null && !skipZero && (
                <text x={yAxisX - 7} y={y + 4} textAnchor="end" className={`pl-num${label === '?' ? ' is-unknown' : ''}`} data-testid="plane-ynum">
                  {label}
                </text>
              )}
            </g>
          );
        })}
        <text x={PAD_L + nx * cell + 12} y={xAxisY - 6} textAnchor="end" className="pl-axisname">
          {figure.x.title ? '' : 'x'}
        </text>
        <text x={yAxisX + 8} y={PAD_T - 8} textAnchor="start" className="pl-axisname">
          {figure.y.title ? '' : 'y'}
        </text>
        {figure.x.title && (
          <text x={PAD_L + (nx * cell) / 2} y={height - 5} textAnchor="middle" className="pl-title" data-testid="plane-xtitle">
            {t(figure.x.title, { defaultValue: figure.x.title })}
          </text>
        )}
        {figure.y.title && (
          <text x={PAD_L} y={11} textAnchor="start" className="pl-title" data-testid="plane-ytitle">
            {t(figure.y.title, { defaultValue: figure.y.title })}
          </text>
        )}

        {/* shapes, segments, points */}
        {layers.map((layer, layerIndex) => (
          <g key={`layer${layerIndex}`}>
            {(layer.polygons ?? []).map((polygon, i) => (
              <polygon key={`poly${i}`} points={polygon.vertices.map((v) => at(v).join(',')).join(' ')} className={`pl-polygon ${toneClass(polygon.tone)}${polygon.tint ? ' is-tint' : ''}`} />
            ))}
            {(layer.polygons ?? [])
              .filter((polygon) => polygon.label)
              .map((polygon, i) => {
                const spots = polygon.vertices.map(at);
                const cx = spots.reduce((sum, s) => sum + s[0], 0) / spots.length;
                const cy = spots.reduce((sum, s) => sum + s[1], 0) / spots.length;
                return (
                  <text key={`polylabel${i}`} x={cx} y={cy} textAnchor="middle" dominantBaseline="central" className={`pl-shapename ${toneClass(polygon.tone)}`} data-testid="plane-shape-label">
                    {polygon.label}
                  </text>
                );
              })}
            {(layer.segments ?? []).map((segment, i) => {
              const [x1, y1] = at(segment.from);
              const [x2, y2] = at(segment.to);
              return <line key={`seg${i}`} x1={x1} y1={y1} x2={x2} y2={y2} className={`pl-segment ${toneClass(segment.tone)}${segment.dimension ? ' is-dimension' : ''}`} />;
            })}
            {(layer.points ?? []).map((point) => {
              const [x, y] = at(point.at);
              return (
                <g key={point.id} data-testid={`plane-point-${point.id}`}>
                  <circle cx={x} cy={y} r={5.5} className={`pl-point ${toneClass(point.tone)}${point.ring ? ' is-ring' : ''}`} />
                  {point.label && (
                    <text x={x + 8} y={y - 8} className="pl-label">
                      {point.label}
                    </text>
                  )}
                  {point.showPair && (
                    <text x={x + 8} y={y + 16} className="pl-pair">
                      {display(`(${formatRational(point.at.x)}, ${formatRational(point.at.y)})`)}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        ))}

        {(interaction?.picked ?? []).map((p, i) => {
          const [x, y] = at(p);
          return <circle key={`picked${i}`} cx={x} cy={y} r={7} className="pl-picked" data-testid="plane-picked" />;
        })}
      </svg>
    </figure>
  );
}

function reduce(value: Rational): Rational {
  const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) || 1 : gcd(b, a % b));
  const g = gcd(value.n, value.d);
  return { n: value.n / g + 0, d: value.d / g };
}

/** The smallest multiple of `snap` that is not below `min`. */
function clampUp(min: Rational, snap: Rational): Rational {
  const steps = Math.ceil((min.n * snap.d) / (min.d * snap.n));
  return reduce({ n: steps * snap.n, d: snap.d });
}

/** The largest multiple of `snap` that is not above `max`. */
function clampDown(max: Rational, snap: Rational): Rational {
  const steps = Math.floor((max.n * snap.d) / (max.d * snap.n));
  return reduce({ n: steps * snap.n, d: snap.d });
}
