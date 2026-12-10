import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { NetColor } from '../../geometry4/question';
import { diagnoseNet, foldAngles, foldedCorners, hingeTree } from '../../geometry/solids/net';
import { depthOf, project, type NetRect, type Vec, type View } from '../../signedNumbers/solids/solidModel';
import './CuboidViewer.css';
import './NetFigure.css';

const VIEW: View = { yaw: 30, pitch: 50 };
const W = 300;
const H = 240;
const PAD = 24;
const f = (n: number): string => n.toFixed(1);
const reduced = (): boolean => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Props {
  rects: NetRect[];
  /** Colour of each panel, when the net is coloured. */
  colors?: (NetColor | null)[];
  label: string;
  testId?: string;
}

/**
 * Folds a net that really folds: every hinge turns by its own angle about its real crease (the hinge tree of the
 * net engine), the outer panels after the inner ones. The picture is only a picture: whether the net folds was
 * decided by `diagnoseNet`. A net that does not fold is never animated; the reason is stated instead.
 * The slider, the buttons and the keyboard work; with reduced motion the fold jumps instead of moving.
 */
export function NetFolder({ rects, colors, label, testId = 'net-folder' }: Props) {
  const { t } = useTranslation();
  const diagnosis = useMemo(() => diagnoseNet(rects), [rects]);
  const tree = useMemo(() => hingeTree(rects), [rects]);
  const [value, setValue] = useState(0); // 0 to 100
  const timer = useRef<number | null>(null);
  const stop = () => {
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);
  // a different net starts flat again (state is adjusted while rendering, not in an effect)
  const [shown, setShown] = useState(rects);
  if (shown !== rects) {
    setShown(rects);
    setValue(0);
  }
  useEffect(() => stop, [rects]);

  const frames = useMemo(() => {
    if (!diagnosis.ok) return [];
    return [0, tree.maxDepth / 2, tree.maxDepth].map((p) => foldedCorners(rects, tree, foldAngles(tree, p)).flat().map((v) => project(v, VIEW)));
  }, [rects, tree, diagnosis.ok]);

  if (!diagnosis.ok) {
    return (
      <p className="nfold-status" role="status" data-testid={`${testId}-cannot`}>
        {t(`solids.net.fault.${diagnosis.fault ?? 'noBox'}`)}
      </p>
    );
  }

  const all = frames.flat();
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = Math.min((W - 2 * PAD) / Math.max(x1 - x0, 1e-6), (H - 2 * PAD) / Math.max(y1 - y0, 1e-6), 46);
  const at = ([x, y]: [number, number]): [number, number] => [W / 2 + (x - (x0 + x1) / 2) * scale, H / 2 - (y - (y0 + y1) / 2) * scale];

  const progress = (value / 100) * tree.maxDepth;
  const corners = foldedCorners(rects, tree, foldAngles(tree, progress));
  const order = corners.map((c, i) => ({ i, c, depth: c.reduce((sum, p) => sum + depthOf(p as Vec, VIEW), 0) / 4 })).sort((a, b) => a.depth - b.depth);
  const state = value <= 0 ? 'flat' : value >= 100 ? 'folded' : 'folding';

  const play = (to: number) => {
    stop();
    if (reduced()) return setValue(to);
    timer.current = window.setInterval(() => {
      setValue((v) => {
        const next = v < to ? Math.min(to, v + 2) : Math.max(to, v - 2);
        if (next === to) stop();
        return next;
      });
    }, 25);
  };

  return (
    <div className="nfold" data-testid={testId}>
      <svg className="nfold-stage" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} data-state={state}>
        {order.map(({ i, c }) => {
          const color = colors?.[i];
          const axis = diagnosis.faces ? 'xyz'.indexOf(diagnosis.faces[i][0]) : 0;
          return (
            <polygon
              key={i}
              className={`nfold-face ${color ? `nf-c-${color}` : `nfold-${'xyz'[axis]}`}`}
              points={c.map((p) => at(project(p as Vec, VIEW)).map(f).join(',')).join(' ')}
              data-testid={`fold-panel-${i}`}
            />
          );
        })}
      </svg>
      <div className="nfold-controls">
        <button type="button" className="cv-btn" data-testid="fold-play" onClick={() => play(value >= 100 ? 0 : 100)}>
          {t(value >= 100 ? 'solids.net.unfold' : 'solids.net.fold')}
        </button>
        <input
          className="nfold-slider"
          type="range"
          min={0}
          max={100}
          step={1}
          value={value}
          data-testid="fold-slider"
          aria-label={t('solids.net.foldSlider')}
          aria-valuetext={t(`solids.net.state.${state}`)}
          onChange={(event) => {
            stop();
            setValue(Number(event.target.value));
          }}
        />
        <button type="button" className="cv-btn" data-testid="fold-reset" disabled={value === 0} onClick={() => { stop(); setValue(0); }}>
          {t('solids.net.flat')}
        </button>
      </div>
      <p className="nfold-status" role="status" data-testid="fold-status">
        {t(`solids.net.state.${state}`)}
      </p>
    </div>
  );
}
