import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CuboidViewer } from '../../../solids/CuboidViewer';
import { Stepper } from '../../../solids/Stepper';
import { VoxelViewer } from '../../../solids/VoxelViewer';
import {
  DEFAULT_VIEW,
  YAWS,
  boundingBox,
  boxCells,
  boxVolume,
  boxesOfVolume,
  countVoxels,
  cuboidDims,
  emptyPlan,
  layerCounts,
  packVerdict,
  planTotal,
  planVoxels,
  scaleBox,
  sortedDims,
  stepColumn,
  triplesOfVolume,
  volumeFactor,
  type EdgeLabel,
  type Plan,
  type Vec,
} from '../../../../geometry/solids';
import { edgeById, axisGroup } from '../../../../geometry/solids';
import { ltr } from '../../../../geometry4/format';
import './volume.css';
import '../cuboids/cuboids.css';

const text = (dims: readonly number[]): string => ltr(dims.join(' × '));
const lengthLabels = (dims: Vec): EdgeLabel[] => [0, 1, 2].map((axis) => ({ edge: edgeById(axisGroup(axis as 0 | 1 | 2)[0]).name, text: String(dims[axis]), value: dims[axis] }));
const useAxisNames = (): string[] => {
  const { t } = useTranslation();
  return [t('geometry4.volume.edge.l'), t('geometry4.volume.edge.w'), t('geometry4.volume.edge.h')];
};
const setAt = (dims: Vec, axis: number, n: number): Vec => dims.map((v, i) => (i === axis ? n : v)) as Vec;

// --- 1: the voxel builder ---------------------------------------------------------------------------------------------------------------------------------------

const COLS = 3;
const ROWS = 3;
const MAX_H = 4;

/** Build a solid cube by cube on a floor of 3 by 3 places: add and remove, undo and reset, turn it, show its layers, and see whether it is a cuboid. */
export function VoxelBuilderDemo() {
  const { t } = useTranslation();
  const [plan, setPlan] = useState<Plan>(() => [[2, 1, 0], [1, 0, 0], [0, 0, 0]]);
  const [history, setHistory] = useState<Plan[]>([]);
  const [removing, setRemoving] = useState(false);
  const cells = useMemo(() => planVoxels(plan), [plan]);
  const total = planTotal(plan);
  const box = cuboidDims(cells);
  const bound = boundingBox(cells).dims;
  const layers = layerCounts(cells);
  const change = (next: Plan) => {
    setHistory((h) => [...h, plan]);
    setPlan(next);
  };
  return (
    <div className="cb-demo" data-testid="voxel-builder">
      <div className="cv-modes" role="group" aria-label={t('geometry4.volume.ui.stackMode')}>
        {[false, true].map((remove) => (
          <button key={String(remove)} type="button" className="cv-btn" aria-pressed={removing === remove} data-testid={`vb-mode-${remove ? 'remove' : 'add'}`} onClick={() => setRemoving(remove)}>
            {t(`geometry4.volume.ui.${remove ? 'removeCube' : 'addCube'}`)}
          </button>
        ))}
      </div>
      <div className="vb-floor" role="group" aria-label={t('geometry4.volume.ui.floor')} style={{ gridTemplateColumns: `repeat(${COLS}, 3.25rem)` }}>
        {Array.from({ length: ROWS }, (_, row) =>
          Array.from({ length: COLS }, (_, col) => (
            <button
              key={`${row}-${col}`}
              type="button"
              className="vb-cell"
              data-testid={`vb-cell-${row}-${col}`}
              aria-label={t('geometry4.volume.ui.cell', { row: ROWS - row, col: col + 1, h: plan[row][col] })}
              onClick={() => {
                const next = stepColumn(plan, row, col, removing ? -1 : 1, MAX_H);
                if (next[row][col] !== plan[row][col]) change(next);
              }}
            >
              {plan[row][col]}
            </button>
          )),
        )}
      </div>
      {total > 0 ? <VoxelViewer cells={cells} initialView={{ yaw: YAWS[0], pitch: 25 }} showCount testId="vb-viewer" /> : <p className="cb-pick-hint">{t('geometry4.volume.ui.emptyStack')}</p>}
      <p className="cb-fact" role="status" data-testid="vb-fact">
        {total === 0 ? t('geometry4.volume.demo.builder.none') : t('geometry4.volume.demo.builder.count', { n: countVoxels(cells), layers: layers.join(' + ') })}
      </p>
      {total > 0 && (
        <p className={`cb-fact ${box ? 'is-right' : ''}`} role="status" data-testid="vb-cuboid">
          {box ? t('geometry4.volume.demo.builder.cuboid', { dims: text(box), n: total }) : t('geometry4.volume.demo.builder.notCuboid', { dims: text(bound), full: boxVolume(bound), n: total, missing: boxVolume(bound) - total })}
        </p>
      )}
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="vb-undo" disabled={history.length === 0} onClick={() => { setPlan(history[history.length - 1]); setHistory((h) => h.slice(0, -1)); }}>
          {t('geometry4.common.undo')}
        </button>
        <button type="button" className="geo4-secondary" data-testid="vb-reset" disabled={total === 0} onClick={() => change(emptyPlan(COLS, ROWS))}>
          {t('geometry4.common.reset')}
        </button>
      </div>
    </div>
  );
}

// --- 2: the volume lab: layers, then length × width × height ---------------------------------------------------------------------------------------------------

/** Predict the number of cubes, then build the box layer by layer and see that one layer times the layers is the volume. */
export function LayerLabDemo() {
  const { t } = useTranslation();
  const names = useAxisNames();
  const [dims, setDims] = useState<Vec>([3, 2, 4]);
  const [guess, setGuess] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const volume = boxVolume(dims);
  const guesses = [...new Set([Math.max(1, dims[0] + dims[1] + dims[2]), volume, volume + dims[0] * dims[1]])].sort((a, b) => a - b);
  const change = (axis: number, n: number) => {
    setDims((d) => setAt(d, axis, n));
    setGuess(null);
    setRevealed(false);
  };
  const cells = useMemo(() => boxCells(dims), [dims]);
  return (
    <div className="cb-demo" data-testid="layer-lab">
      <div className="cb-steppers">
        {names.map((name, axis) => (
          <Stepper key={axis} id={`ll-${axis}`} label={name} value={dims[axis]} set={(n) => change(axis, n)} max={5} />
        ))}
      </div>
      <p className="cb-fact">{t('geometry4.volume.demo.layers.predict', { dims: text(dims) })}</p>
      <div className="cv-modes" role="group" aria-label={t('geometry4.volume.demo.layers.predict', { dims: text(dims) })}>
        {guesses.map((n) => (
          <button key={n} type="button" className="cv-btn" aria-pressed={guess === n} data-testid={`ll-guess-${n}`} onClick={() => setGuess(n)}>
            {n}
          </button>
        ))}
      </div>
      <VoxelViewer key={dims.join('-')} cells={cells} initialView={{ yaw: YAWS[0], pitch: 25 }} showCount={revealed} testId="ll-viewer" />
      <p className="cb-fact" data-testid="ll-layer">
        {t('geometry4.volume.demo.layers.layer', { a: dims[0], b: dims[1], n: dims[0] * dims[1], h: dims[2] })}
      </p>
      <div className="cv-modes">
        <button type="button" className="cv-btn" data-testid="ll-reveal" onClick={() => setRevealed(true)}>
          {t('geometry4.volume.demo.layers.reveal')}
        </button>
      </div>
      {revealed && (
        <p className={`cb-fact ${guess === null ? '' : guess === volume ? 'is-right' : 'is-off'}`} role="status" data-testid="ll-total">
          {t('geometry4.volume.demo.layers.total', { dims: text(dims), n: volume, counted: countVoxels(cells) })}
          {guess !== null && ` ${t(guess === volume ? 'geometry4.volume.demo.layers.right' : 'geometry4.volume.demo.layers.off', { guess })}`}
        </p>
      )}
    </div>
  );
}

// --- 3: boxes with the same volume -------------------------------------------------------------------------------------------------------------------------------------

const VOLUMES = [12, 16, 24, 36];

/** Every box of a given volume, listed once: a box turned on its side is the same box. */
export function SameVolumeDemo() {
  const { t } = useTranslation();
  const [volume, setVolume] = useState(24);
  const boxes = useMemo(() => boxesOfVolume(volume), [volume]);
  const [chosen, setChosen] = useState(0);
  const box = boxes[Math.min(chosen, boxes.length - 1)];
  const orders = triplesOfVolume(volume, volume).filter((x) => sortedDims(x).join() === box.join()).length;
  return (
    <div className="cb-demo" data-testid="same-volume">
      <div className="cv-modes" role="group" aria-label={t('geometry4.volume.demo.same.volume')}>
        {VOLUMES.map((v) => (
          <button key={v} type="button" className="cv-btn" aria-pressed={volume === v} data-testid={`sv-vol-${v}`} onClick={() => { setVolume(v); setChosen(0); }}>
            {v}
          </button>
        ))}
      </div>
      <div className="vb-boxes" role="group" aria-label={t('geometry4.volume.demo.same.boxes')}>
        {boxes.map((b, i) => (
          <button key={b.join('x')} type="button" className="vb-box" aria-pressed={i === chosen} data-testid={`sv-box-${b.join('x')}`} onClick={() => setChosen(i)}>
            {text(b)}
          </button>
        ))}
      </div>
      <CuboidViewer key={box.join('x')} dims={box} initialView={DEFAULT_VIEW} initialMode="transparent" labels={lengthLabels(box)} unitGrid={false} testId="cuboid-viewer" />
      <p className="cb-fact" role="status" data-testid="sv-fact">
        {t('geometry4.volume.demo.same.fact', { dims: text(box), n: volume, k: boxes.length, orders })}
      </p>
    </div>
  );
}

// --- 4: doubling the dimensions ---------------------------------------------------------------------------------------------------------------------------------------------

/** Double one, two or all three edges: predict the new volume, then compare the two boxes. The pictures are not to scale. */
export function DoublingDemo() {
  const { t } = useTranslation();
  const names = useAxisNames();
  const base: Vec = [2, 2, 3];
  const [doubled, setDoubled] = useState<boolean[]>([true, false, false]);
  const [guess, setGuess] = useState<number | null>(null);
  const factors = doubled.map((d) => (d ? 2 : 1)) as Vec;
  const bigger = scaleBox(base, factors);
  const times = volumeFactor(factors);
  const k = doubled.filter(Boolean).length;
  return (
    <div className="cb-demo" data-testid="doubling">
      <div className="cv-modes" role="group" aria-label={t('geometry4.volume.demo.double.which')}>
        {names.map((name, axis) => (
          <button key={axis} type="button" className="cv-btn" aria-pressed={doubled[axis]} data-testid={`dbl-axis-${axis}`} onClick={() => { setDoubled((d) => d.map((v, i) => (i === axis ? !v : v))); setGuess(null); }}>
            {t('geometry4.volume.demo.double.axis', { name })}
          </button>
        ))}
      </div>
      <div className="cb-steppers">
        <div>
          <CuboidViewer dims={base} initialView={DEFAULT_VIEW} initialMode="transparent" labels={lengthLabels(base)} letters={false} testId="dbl-small" />
        </div>
        <div>
          <CuboidViewer key={bigger.join('x')} dims={bigger} initialView={DEFAULT_VIEW} initialMode="transparent" labels={lengthLabels(bigger)} letters={false} testId="dbl-big" />
        </div>
      </div>
      <p className="cb-pick-hint">{t('geometry4.volume.note.notToScale')}</p>
      <p className="cb-fact">{t('geometry4.volume.demo.double.predict', { k })}</p>
      <div className="cv-modes" role="group" aria-label={t('geometry4.volume.demo.double.predict', { k })}>
        {[2, 4, 6, 8].map((n) => (
          <button key={n} type="button" className="cv-btn" aria-pressed={guess === n} data-testid={`dbl-guess-${n}`} onClick={() => setGuess(n)}>
            × {n}
          </button>
        ))}
      </div>
      {k === 0 ? (
        <p className="cb-fact" data-testid="dbl-fact">{t('geometry4.volume.demo.double.none')}</p>
      ) : (
        <p className={`cb-fact ${guess === null ? '' : guess === times ? 'is-right' : 'is-off'}`} role="status" data-testid="dbl-fact">
          {t('geometry4.volume.demo.double.fact', { small: text(base), big: text(bigger), v: boxVolume(base), w: boxVolume(bigger), t: times })}
          {guess !== null && ` ${t(guess === times ? 'geometry4.volume.demo.double.right' : 'geometry4.volume.demo.double.off', { t: times })}`}
        </p>
      )}
    </div>
  );
}

// --- 5: does it fit? --------------------------------------------------------------------------------------------------------------------------------------------------------------

/** Enough volume is necessary but not enough: a long thin block can have a small volume and still not go in the box. */
export function FitDemo() {
  const { t } = useTranslation();
  const names = useAxisNames();
  const [box, setBox] = useState<Vec>([3, 3, 4]);
  const [block, setBlock] = useState<Vec>([1, 1, 5]);
  const verdict = packVerdict(block, box);
  return (
    <div className="cb-demo" data-testid="fit-demo">
      <CuboidViewer dims={box} initialView={DEFAULT_VIEW} initialMode="transparent" labels={lengthLabels(box)} letters={false} testId="fit-box" />
      <p className="cb-fact">{t('geometry4.volume.demo.fit.box', { dims: text(box), n: boxVolume(box) })}</p>
      <div className="cb-steppers">
        {names.map((name, axis) => (
          <Stepper key={axis} id={`fit-box-${axis}`} label={name} value={box[axis]} set={(n) => setBox((d) => setAt(d, axis, n))} max={8} />
        ))}
      </div>
      <p className="cb-fact">{t('geometry4.volume.demo.fit.block', { dims: text(block), n: boxVolume(block) })}</p>
      <div className="cb-steppers">
        {names.map((name, axis) => (
          <Stepper key={axis} id={`fit-block-${axis}`} label={name} value={block[axis]} set={(n) => setBlock((d) => setAt(d, axis, n))} max={9} />
        ))}
      </div>
      <p className={`cb-fact ${verdict === 'fits' ? 'is-right' : 'is-off'}`} role="status" data-testid="fit-verdict" data-verdict={verdict}>
        {t(`geometry4.volume.demo.fit.${verdict}`, { block: text(block), box: text(box), vb: boxVolume(box), vi: boxVolume(block), long: Math.max(...block), longest: Math.max(...box) })}
      </p>
      <p className="cb-pick-hint" data-testid="fit-sand">
        {t('geometry4.volume.demo.fit.sand', { ok: boxVolume(block) <= boxVolume(box) ? t('geometry4.volume.demo.fit.sandYes') : t('geometry4.volume.demo.fit.sandNo') })}
      </p>
    </div>
  );
}
