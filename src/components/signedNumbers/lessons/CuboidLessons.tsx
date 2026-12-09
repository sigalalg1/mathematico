/**
 * "Learn and understand" for the four G7A-12 topics: the cuboid and the cube,
 * nets, surface area and volume. Every step is a small experiment on the same
 * exact 3D model as the practice. Turning the solid, picking an edge and
 * folding a net all work with buttons and the keyboard (no dragging), so a
 * swipe on a phone still scrolls the page.
 */
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { LessonSteps, type LessonStep } from './LessonSteps';
import { Block, Choice, Equation } from './MulDivLessons';
import { FoldView, SolidView, type PickKind } from '../SolidView';
import { isolateMath } from './isolateMath';
import { DIM_TIMES } from '../../../i18n/mathOps';
import { superscripts } from '../../../signedNumbers/exprTree';
import {
  CUBE_NETS,
  EDGES,
  FACES,
  FACE_NAMES,
  HEXOMINOES,
  VERTEX_NAMES,
  YAWS,
  checkBoxNet,
  edgeByName,
  edgeVisible,
  faceVisible,
  hasBlock,
  rectsOfCells,
  vertexVisible,
  voxelsOfBox,
  type Vec,
  type View,
} from '../../../signedNumbers/solids/solidModel';
import {
  CUBE_CASES,
  CUBOID_DIMS,
  DEFAULT_VIEW,
  LAYER_DIMS,
  LESSON_PATTERNS,
  PAIRS,
  SCALE_DIMS,
  SOLID_DIMS,
  SURFACE_CASES,
  SURFACE_DIMS,
  VOLUME_CASES,
  box,
  cuboidNetCases,
  edgesOfAxis,
  threeLabels,
} from '../../../signedNumbers/units/solidLessonFigures';
import './MulDivLessons.css';
import './TriangleLessons.css';

const LRI = '⁦';
const PDI = '⁩';

function useSay() {
  const { t } = useTranslation();
  return (key: string, values: Record<string, string | number> = {}): string =>
    superscripts(t(key, Object.fromEntries(Object.entries(values).map(([name, value]) => [name, `${LRI}${String(value)}${PDI}`]))));
}

function Para({ children, note, testId }: { children: ReactNode; note?: boolean; testId?: string }) {
  return (
    <p className={`mdl-text${note ? ' mdl-note' : ''}`} data-testid={testId} role={note ? 'status' : undefined}>
      {typeof children === 'string' ? isolateMath(children) : children}
    </p>
  );
}

const K = (name: string) => `cuboidUnit.lesson.${name}`;
// --- 1. the cuboid and the cube -------------------------------------------------------------------------------------------------

function SolidParts() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('solid.steps.parts');
  const [turn, setTurn] = useState(0);
  const [below, setBelow] = useState(false);
  const [part, setPart] = useState<'faces' | 'edges' | 'vertices'>('faces');
  const [picked, setPicked] = useState<{ kind: PickKind; name: string } | null>(null);
  const view: View = { yaw: YAWS[turn], pitch: below ? -25 : 25 };
  const total = { faces: FACES.length, edges: EDGES.length, vertices: VERTEX_NAMES.length };
  const seen = {
    faces: FACES.filter((face) => faceVisible(face, view)).length,
    edges: EDGES.filter((edge) => edgeVisible(edge, view)).length,
    vertices: VERTEX_NAMES.filter((_, i) => vertexVisible(i, view)).length,
  };
  const isHidden = (kind: PickKind, name: string): boolean =>
    kind === 'face' ? !faceVisible(FACES[FACE_NAMES.indexOf(name)], view) : kind === 'edge' ? !edgeVisible(edgeByName(name), view) : !vertexVisible(VERTEX_NAMES.indexOf(name), view);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <SolidView figure={box(SOLID_DIMS, { view, vertexLetters: true })} testId="solid-parts-fig" onPick={(kind, name) => setPicked({ kind, name })} picked={picked} />
      <div className="mdl-choice">
        <button type="button" className="mdl-chip" data-testid="solid-turn" onClick={() => setTurn((value) => (value + 1) % YAWS.length)}>
          {t(`${base}.turn`)}
        </button>
        <button type="button" className="mdl-chip" aria-pressed={below} data-testid="solid-flip" onClick={() => setBelow((value) => !value)}>
          {t(`${base}.${below ? 'fromAbove' : 'fromBelow'}`)}
        </button>
      </div>
      <Choice options={['faces', 'edges', 'vertices'] as const} value={part} onChange={setPart} label={t(`${base}.pickPart`)} testId="solid-part" render={(option) => t(`${base}.part.${option}`)} />
      <Para note testId="solid-parts-note">
        {say(`${base}.note`, { part: t(`${base}.part.${part}`), total: total[part], seen: seen[part], hidden: total[part] - seen[part] })}
      </Para>
      <Para note testId="solid-picked-note">
        {picked ? say(`${base}.picked.${isHidden(picked.kind, picked.name) ? 'hidden' : 'seen'}`, { name: picked.name, kind: t(`${base}.kind.${picked.kind}`) }) : t(`${base}.tapHint`)}
      </Para>
    </Block>
  );
}

function SolidParallel() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('solid.steps.parallel');
  const [axis, setAxis] = useState<0 | 1 | 2>(0);
  const names = edgesOfAxis(axis);
  const AXES = ['length', 'width', 'height'] as const;
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <SolidView figure={box(SOLID_DIMS, { vertexLetters: true, hiEdges: names })} testId="solid-parallel-fig" onPick={(kind, name) => kind === 'edge' && setAxis(edgeByName(name).axis)} />
      <Choice options={[0, 1, 2] as const} value={axis} onChange={setAxis} label={t(`${base}.pick`)} testId="solid-axis" render={(option) => t(`${base}.axis.${AXES[option]}`)} />
      <Equation testId="solid-parallel-eq">{names.map(() => String(SOLID_DIMS[axis])).join(' = ')}</Equation>
      <Para note testId="solid-parallel-note">
        {say(`${base}.note`, { names: names.join(', '), value: SOLID_DIMS[axis], word: t(`${base}.axis.${AXES[axis]}`) })}
      </Para>
    </Block>
  );
}

function SolidCube() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('solid.steps.cube');
  const [pick, setPick] = useState<keyof typeof CUBE_CASES>('cube');
  const dims = CUBE_CASES[pick];
  const isCube = dims[0] === dims[1] && dims[1] === dims[2];
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['cube', 'box', 'long'] as const} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="solid-case" render={(option) => CUBE_CASES[option].join(` ${DIM_TIMES} `)} />
      <SolidView figure={box(dims, { edgeLabels: threeLabels(dims) })} testId="solid-cube-fig" />
      <Para note testId="solid-cube-note">
        {say(`${base}.note.${isCube ? 'cube' : 'cuboid'}`, { a: dims[0], b: dims[1], c: dims[2] })}
      </Para>
    </Block>
  );
}

export function SolidLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('solid.steps');
  const steps: LessonStep[] = [
    { id: 'parts', title: t(`${base}.parts.title`), body: <SolidParts /> },
    { id: 'parallel', title: t(`${base}.parallel.title`), body: <SolidParallel /> },
    { id: 'cube', title: t(`${base}.cube.title`), body: <SolidCube /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}

// --- 2. nets --------------------------------------------------------------------------------------------------------------------

function NetFold() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('net.steps.fold');
  const [pattern, setPattern] = useState<keyof typeof LESSON_PATTERNS>('cross');
  const [degrees, setDegrees] = useState(0);
  const rects = rectsOfCells(LESSON_PATTERNS[pattern]);
  const check = checkBoxNet(rects, [1, 1, 1]);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['cross', 'row', 'stairs', 'block'] as const} value={pattern} onChange={(next) => { setPattern(next); setDegrees(0); }} label={t(`${base}.pick`)} testId="net-pattern" render={(option) => t(`${base}.pattern.${option}`)} />
      {check.ok ? (
        <>
          <FoldView rects={rects} faces={check.faces!} degrees={degrees} view={{ yaw: 30, pitch: 28 }} label={t('cuboidUnit.summary.folding')} testId="net-fold-fig" />
          <label className="mdl-text" htmlFor="net-fold-range">
            {t(`${base}.slider`)}
          </label>
          <input id="net-fold-range" type="range" min={0} max={90} step={5} value={degrees} data-testid="net-fold-range" onChange={(event) => setDegrees(Number(event.target.value))} />
          <div className="mdl-choice">
            <button type="button" className="mdl-chip" data-testid="net-fold-shut" onClick={() => setDegrees(90)}>
              {t(`${base}.fold`)}
            </button>
            <button type="button" className="mdl-chip" data-testid="net-fold-flat" onClick={() => setDegrees(0)}>
              {t(`${base}.unfold`)}
            </button>
          </div>
        </>
      ) : (
        <SolidView figure={{ kind: 'nets', nets: [{ rects }], summary: 'cuboidUnit.summary.net' }} testId="net-fold-fig" />
      )}
      <Para note testId="net-fold-note">
        {check.ok ? say(`${base}.note.${degrees === 90 ? 'closed' : degrees === 0 ? 'flat' : 'folding'}`, { degrees }) : t(`${base}.note.${hasBlock(LESSON_PATTERNS[pattern]) ? 'block' : 'overlap'}`)}
      </Para>
    </Block>
  );
}

function NetEleven() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('net.steps.eleven');
  const [mode, setMode] = useState<'all' | 'nets'>('nets');
  const [index, setIndex] = useState(0);
  const list = mode === 'all' ? HEXOMINOES : CUBE_NETS;
  const at = Math.min(index, list.length - 1);
  const cells = list[at];
  const rects = rectsOfCells(cells);
  const folds = checkBoxNet(rects, [1, 1, 1]).ok;
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['nets', 'all'] as const} value={mode} onChange={(next) => { setMode(next); setIndex(0); }} label={t(`${base}.pickMode`)} testId="net-mode" render={(option) => t(`${base}.mode.${option}`, { count: option === 'all' ? HEXOMINOES.length : CUBE_NETS.length })} />
      <SolidView figure={{ kind: 'nets', nets: [{ rects }], summary: 'cuboidUnit.summary.net' }} testId="net-eleven-fig" />
      <div className="mdl-choice">
        <button type="button" className="mdl-chip" data-testid="net-prev" disabled={at === 0} onClick={() => setIndex(at - 1)}>
          {t(`${base}.prev`)}
        </button>
        <button type="button" className="mdl-chip" data-testid="net-next" disabled={at === list.length - 1} onClick={() => setIndex(at + 1)}>
          {t(`${base}.next`)}
        </button>
      </div>
      <Para note testId="net-eleven-note">
        {say(`${base}.note.${folds ? 'yes' : 'no'}`, { position: at + 1, total: list.length })}
      </Para>
    </Block>
  );
}

function NetCuboid() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('net.steps.cuboid');
  const [pick, setPick] = useState<'fits' | 'wrong' | 'shifted'>('fits');
  const cases = cuboidNetCases();
  const rects = cases[pick];
  const ok = checkBoxNet(rects, CUBOID_DIMS).ok;
  return (
    <Block>
      <Para>{say(`${base}.intro`, { a: CUBOID_DIMS[0], b: CUBOID_DIMS[1], c: CUBOID_DIMS[2] })}</Para>
      <Choice options={['fits', 'wrong', 'shifted'] as const} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="net-case" render={(option) => t(`${base}.case.${option}`)} />
      <SolidView figure={{ kind: 'nets', nets: [{ rects, grid: true }], summary: 'cuboidUnit.summary.netGrid' }} testId="net-cuboid-fig" />
      <Para note testId="net-cuboid-note">
        {t(`${base}.note.${ok ? 'fits' : pick}`)}
      </Para>
    </Block>
  );
}

export function NetLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('net.steps');
  const steps: LessonStep[] = [
    { id: 'fold', title: t(`${base}.fold.title`), body: <NetFold /> },
    { id: 'eleven', title: t(`${base}.eleven.title`), body: <NetEleven /> },
    { id: 'cuboid', title: t(`${base}.cuboid.title`), body: <NetCuboid /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}

// --- 3. surface area -----------------------------------------------------------------------------------------------------------

function SurfaceFaces() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('surface.steps.faces');
  const [pair, setPair] = useState<keyof typeof PAIRS>('top');
  const spec = PAIRS[pair];
  const [p, q] = spec.dims.map((k) => SURFACE_DIMS[k]);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['top', 'front', 'side'] as const} value={pair} onChange={setPair} label={t(`${base}.pick`)} testId="surface-pair" render={(option) => t(`${base}.pair.${option}`)} />
      <SolidView figure={box(SURFACE_DIMS, { shadeFaces: [...spec.faces], edgeLabels: threeLabels(SURFACE_DIMS) })} testId="surface-faces-fig" />
      <Equation testId="surface-faces-eq">{`${p} × ${q} = ${p * q}`}</Equation>
      <Para note testId="surface-faces-note">
        {say(`${base}.note`, { p, q, area: p * q, both: 2 * p * q })}
      </Para>
    </Block>
  );
}

function SurfaceFormula() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('surface.steps.formula');
  const [pick, setPick] = useState<keyof typeof SURFACE_CASES>('b235');
  const [a, b, c] = SURFACE_CASES[pick];
  const total = 2 * (a * b + a * c + b * c);
  const cube = a === b && b === c;
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['b235', 'cube4', 'b146'] as const} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="surface-case" render={(option) => SURFACE_CASES[option].join(` ${DIM_TIMES} `)} />
      <SolidView figure={box([a, b, c], { edgeLabels: threeLabels([a, b, c]) })} testId="surface-formula-fig" />
      <Equation testId="surface-formula-eq">{`2 × (${a} × ${b} + ${a} × ${c} + ${b} × ${c}) = ${total}`}</Equation>
      {cube && <Equation testId="surface-cube-eq">{`6 × ${a} × ${a} = ${6 * a * a}`}</Equation>}
      <Para note testId="surface-formula-note">
        {say(`${base}.note.${cube ? 'cube' : 'cuboid'}`, { total })}
      </Para>
    </Block>
  );
}

function SurfaceOpen() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('surface.steps.open');
  const [open, setOpen] = useState(false);
  const [a, b, c] = SURFACE_DIMS;
  const closed = 2 * (a * b + a * c + b * c);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['closed', 'open'] as const} value={open ? 'open' : 'closed'} onChange={(next) => setOpen(next === 'open')} label={t(`${base}.pick`)} testId="surface-lid" render={(option) => t(`${base}.${option}`)} />
      <SolidView figure={box(SURFACE_DIMS, { open, summary: open ? 'cuboidUnit.summary.openBox' : 'cuboidUnit.summary.cuboid' })} testId="surface-open-fig" />
      <Equation testId="surface-open-eq">{open ? `${closed} − ${a} × ${b} = ${closed - a * b}` : `${closed}`}</Equation>
      <Para note testId="surface-open-note">
        {say(`${base}.note.${open ? 'open' : 'closed'}`, { closed, lid: a * b, open: closed - a * b })}
      </Para>
    </Block>
  );
}

export function SurfaceLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('surface.steps');
  const steps: LessonStep[] = [
    { id: 'faces', title: t(`${base}.faces.title`), body: <SurfaceFaces /> },
    { id: 'formula', title: t(`${base}.formula.title`), body: <SurfaceFormula /> },
    { id: 'open', title: t(`${base}.open.title`), body: <SurfaceOpen /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}

// --- 4. volume ------------------------------------------------------------------------------------------------------------------

function VolumeLayers() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('volume.steps.layers');
  const [layers, setLayers] = useState(1);
  const cells = voxelsOfBox(LAYER_DIMS);
  const accent = cells.filter((v) => v[2] < layers);
  const layer = LAYER_DIMS[0] * LAYER_DIMS[1];
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[1, 2, 3] as const} value={layers} onChange={setLayers} label={t(`${base}.pick`)} testId="volume-layers" render={(option) => String(option)} />
      <SolidView figure={{ kind: 'voxels', cells, accent, view: DEFAULT_VIEW, summary: 'cuboidUnit.summary.cubesBox' }} testId="volume-layers-fig" />
      <Equation testId="volume-layers-eq">{`${layer} × ${layers} = ${layer * layers}`}</Equation>
      <Para note testId="volume-layers-note">
        {say(`${base}.note`, { layer, layers, count: layer * layers })}
      </Para>
    </Block>
  );
}

function VolumeFormula() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('volume.steps.formula');
  const [pick, setPick] = useState<keyof typeof VOLUME_CASES>('b235');
  const dims = VOLUME_CASES[pick];
  const [a, b, c] = dims;
  const cube = a === b && b === c;
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['b235', 'cube3', 'b422'] as const} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="volume-case" render={(option) => VOLUME_CASES[option].join(` ${DIM_TIMES} `)} />
      <SolidView figure={{ kind: 'voxels', cells: voxelsOfBox(dims), view: DEFAULT_VIEW, summary: 'cuboidUnit.summary.cubesBox' }} testId="volume-formula-fig" />
      <Equation testId="volume-formula-eq">{`${a} × ${b} × ${c} = ${a * b * c}`}</Equation>
      <Para note testId="volume-formula-note">
        {say(`${base}.note.${cube ? 'cube' : 'cuboid'}`, { count: a * b * c, a })}
      </Para>
    </Block>
  );
}

function VolumeScale() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('volume.steps.scale');
  const [k, setK] = useState(1);
  const dims = SCALE_DIMS.map((d) => d * k) as Vec;
  const volume = dims[0] * dims[1] * dims[2];
  const surface = 2 * (dims[0] * dims[1] + dims[0] * dims[2] + dims[1] * dims[2]);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[1, 2, 3] as const} value={k} onChange={setK} label={t(`${base}.pick`)} testId="volume-scale" render={(option) => `${DIM_TIMES} ${option}`} />
      <SolidView figure={box(dims, { edgeLabels: threeLabels(dims) })} testId="volume-scale-fig" />
      <Equation testId="volume-scale-eq">{`${volume} = 24 × ${k * k * k}`}</Equation>
      <Equation testId="volume-scale-eq2">{`${surface} = 52 × ${k * k}`}</Equation>
      <Para note testId="volume-scale-note">
        {say(`${base}.note`, { k, volume, surface, kv: k * k * k, ks: k * k })}
      </Para>
    </Block>
  );
}

export function VolumeLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('volume.steps');
  const steps: LessonStep[] = [
    { id: 'layers', title: t(`${base}.layers.title`), body: <VolumeLayers /> },
    { id: 'formula', title: t(`${base}.formula.title`), body: <VolumeFormula /> },
    { id: 'scale', title: t(`${base}.scale.title`), body: <VolumeScale /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}
