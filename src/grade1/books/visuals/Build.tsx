import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { parseDrawing } from '../build';

const FRAME_CELLS = 10;

type Cells = boolean[];

function filled(count: number): Cells {
  return Array.from({ length: FRAME_CELLS }, (_, i) => i < count);
}

function countOf(cells: Cells): number {
  return cells.filter(Boolean).length;
}

/**
 * Ten-frames the child works on. `build`: tap an empty square to put a counter, tap a counter to take it away.
 * `make`: tap a counter of the second frame to move it into the first frame (tap one of the moved counters to move
 * it back). The child presses the check button; the answer is `first,second`.
 */
export function FramesBoard({
  frames,
  mode,
  start,
  locked,
  onSubmit,
}: {
  frames: 1 | 2;
  mode: 'build' | 'make';
  start: [number, number];
  locked: boolean;
  onSubmit: (value: string) => void;
}) {
  const { t } = useTranslation();
  const [first, setFirst] = useState<Cells>(() => filled(start[0]));
  const [second, setSecond] = useState<Cells>(() => filled(start[1]));
  const total = countOf(first) + countOf(second);

  const toggle = (which: 1 | 2, index: number) => {
    if (locked) return;
    if (mode === 'build') {
      const set = which === 1 ? setFirst : setSecond;
      set((cells) => cells.map((value, i) => (i === index ? !value : value)));
      return;
    }
    const from = which === 1 ? first : second;
    const to = which === 1 ? second : first;
    if (!from[index]) return;
    if (which === 1 && index < start[0]) return; // the counters that were already there stay
    const target = to.findIndex((value) => !value);
    if (target === -1) return;
    const nextFrom = from.map((value, i) => (i === index ? false : value));
    const nextTo = to.map((value, i) => (i === target ? true : value));
    if (which === 1) {
      setFirst(nextFrom);
      setSecond(nextTo);
    } else {
      setSecond(nextFrom);
      setFirst(nextTo);
    }
  };

  const reset = () => {
    setFirst(filled(start[0]));
    setSecond(filled(start[1]));
  };

  const frame = (which: 1 | 2, cells: Cells) => (
    <div className="b1-frame" role="group" aria-label={t(which === 1 ? 'grade1Books.build.frameFirst' : 'grade1Books.build.frameSecond')} data-testid={`b1-frame-${which}`} data-count={countOf(cells)}>
      {cells.map((on, i) => (
        <button
          key={i}
          type="button"
          className={`b1-cell-btn${on ? ' is-on' : ''}`}
          aria-pressed={on}
          aria-label={t('grade1Books.build.cellLabel', { n: i + 1, state: t(on ? 'grade1Books.build.full' : 'grade1Books.build.empty') })}
          data-testid={`b1-frame-${which}-cell-${i}`}
          disabled={locked}
          onClick={() => toggle(which, i)}
        >
          {on && <span className="b1-counter" aria-hidden="true" />}
        </button>
      ))}
    </div>
  );

  return (
    <div className="b1-frames" data-testid="b1-frames" data-mode={mode}>
      {frame(1, first)}
      {frames === 2 && frame(2, second)}
      <div className="b1-frames-actions">
        <p className="b1-frames-count" data-testid="b1-frames-count" aria-live="polite">
          {total}
        </p>
        {mode === 'make' && (
          <button type="button" className="btn-secondary b1-action" data-testid="b1-reset" disabled={locked} onClick={reset}>
            {t('grade1Books.build.reset')}
          </button>
        )}
        <button type="button" className="btn-primary b1-action" data-testid="b1-check" disabled={locked} onClick={() => onSubmit(`${countOf(first)},${countOf(second)}`)}>
          {t('grade1Books.common.check')}
        </button>
      </div>
    </div>
  );
}

const DOT = 14;

/** A quick drawing: a rectangle stands for ten, circles for the ones, `+` separates two groups. */
export function QuickDrawing({ option }: { option: string }) {
  const { t } = useTranslation();
  const drawing = parseDrawing(option);
  if (!drawing) return null;
  const perRow = drawing.more === null && drawing.dots > 10 ? 10 : 5;
  const dotCols = Math.min(perRow, Math.max(drawing.dots, 1));
  const rectW = drawing.rects > 0 ? 62 : 0;
  const dotsW = drawing.dots > 0 ? dotCols * DOT : 0;
  const moreCols = drawing.more === null ? 0 : Math.min(5, drawing.more);
  const plusW = drawing.more === null ? 0 : 22;
  const width = 8 + rectW + (drawing.rects > 0 && drawing.dots > 0 ? 8 : 0) + dotsW + plusW + moreCols * DOT + 8;
  const rows = Math.max(drawing.rects, Math.ceil(drawing.dots / perRow) * 0.8, drawing.more ? Math.ceil(drawing.more / 5) * 0.8 : 0, 1);
  const height = Math.max(34, 12 + rows * 28);
  const dots = (count: number, x0: number, cols: number, prefix: string) =>
    Array.from({ length: count }, (_, i) => <circle key={`${prefix}${i}`} className="b1-quick-dot" cx={x0 + (i % cols) * DOT + DOT / 2} cy={14 + Math.floor(i / cols) * DOT} r={5.2} />);
  let x = 8;
  const parts: ReactNode[] = [];
  if (drawing.rects > 0) {
    for (let r = 0; r < drawing.rects; r += 1) parts.push(<rect key={`r${r}`} className="b1-quick-rect" x={x} y={6 + r * 28} width={54} height={22} rx={4} />);
    x += rectW + (drawing.dots > 0 ? 8 : 0);
  }
  if (drawing.dots > 0) {
    parts.push(...dots(drawing.dots, x, perRow, 'd'));
    x += dotsW;
  }
  if (drawing.more !== null) {
    parts.push(
      <text key="plus" className="b1-quick-plus" x={x + plusW / 2} y={20} textAnchor="middle" dominantBaseline="central">
        +
      </text>,
    );
    x += plusW;
    parts.push(...dots(drawing.more, x, 5, 'm'));
  }
  return (
    <svg className="b1-quick" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={t('grade1Books.build.alt.quick', { rects: drawing.rects, dots: drawing.dots, more: drawing.more ?? 0 })} data-drawing={option}>
      {parts}
    </svg>
  );
}
