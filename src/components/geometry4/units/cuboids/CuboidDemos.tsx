import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CuboidViewer } from '../../../solids/CuboidViewer';
import type { PickKind, SolidSegment } from '../../../signedNumbers/SolidView';
import { DEFAULT_VIEW, type EdgeLabel, type Vec } from '../../../../geometry/solids';
import {
  CUBOID_EDGES,
  CUBOID_FACES,
  VERTEX_IDS,
  axisGroup,
  bodyDiagonals,
  classifyPair,
  edgeAxis,
  edgeById,
  equalLengthEdges,
  incidentFaces,
  panelsOf,
  segmentId,
  squareClassOf,
  squareFaceCount,
  vertexLetter,
  type PairKind,
} from '../../../../geometry/solids';
import { ltr } from '../../../../geometry4/format';
import { PanelsFigure } from './CuboidFigures';
import './cuboids.css';

const text = (dims: readonly number[]): string => ltr(dims.join(' × '));

function Stepper({ label, value, set, id }: { label: string; value: number; set: (n: number) => void; id: string }) {
  return (
    <div className="cb-stepper" role="group" aria-label={label}>
      <button type="button" className="geo4-secondary cb-step" data-testid={`${id}-less`} aria-label={`${label} −`} disabled={value <= 1} onClick={() => set(value - 1)}>
        −
      </button>
      <span className="cb-step-value" data-testid={`${id}-value`} dir="ltr">
        {label} {value}
      </span>
      <button type="button" className="geo4-secondary cb-step" data-testid={`${id}-more`} aria-label={`${label} +`} disabled={value >= 8} onClick={() => set(value + 1)}>
        +
      </button>
    </div>
  );
}

const lengthLabels = (dims: Vec): EdgeLabel[] => [0, 1, 2].map((axis) => ({ edge: edgeById(axisGroup(axis as 0 | 1 | 2)[0]).name, text: String(dims[axis]), value: dims[axis] }));

// --- 1: explore a box and count its parts ---------------------------------------------------------------------------------------

const KIND_TOTAL: Record<PickKind, number> = { face: CUBOID_FACES.length, edge: CUBOID_EDGES.length, vertex: VERTEX_IDS.length };

/** Turn the box, change how it is drawn, and select faces, edges or vertices: the count of what is selected is shown. */
export function ExploreDemo() {
  const { t } = useTranslation();
  const [kind, setKind] = useState<PickKind>('face');
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <div className="cb-demo" data-testid="cuboid-explore">
      <CuboidViewer
        dims={[4, 3, 2]}
        initialView={DEFAULT_VIEW}
        initialMode="solid"
        testId="cuboid-viewer"
        selection={{ kinds: [kind], selected, onToggle: (_, id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])) }}
      />
      <div className="cv-modes" role="group" aria-label={t('geometry4.cuboids.demo.kindLabel')}>
        {(['face', 'edge', 'vertex'] as const).map((k) => (
          <button key={k} type="button" className="cv-btn" aria-pressed={kind === k} data-testid={`explore-kind-${k}`} onClick={() => { setKind(k); setSelected([]); }}>
            {t(`geometry4.cuboids.demo.kind.${k}`)}
          </button>
        ))}
        <button type="button" className="cv-btn" data-testid="explore-all" onClick={() => setSelected(kind === 'face' ? CUBOID_FACES.map((f) => f.id) : kind === 'edge' ? CUBOID_EDGES.map((e) => e.id) : [...VERTEX_IDS])}>
          {t('geometry4.cuboids.demo.selectAll')}
        </button>
        <button type="button" className="cv-btn" data-testid="explore-clear" onClick={() => setSelected([])}>
          {t('geometry4.common.clear')}
        </button>
      </div>
      <p className="cb-fact" role="status" data-testid="explore-fact">
        {t(`geometry4.cuboids.demo.exploreFact.${kind}`, { n: selected.length, total: KIND_TOTAL[kind] })}
      </p>
    </div>
  );
}

// --- 2: the workshop: choose dimensions, predict the square faces ---------------------------------------------------------------

export function WorkshopDemo() {
  const { t } = useTranslation();
  const [dims, setDims] = useState<Vec>([4, 4, 6]);
  const [guess, setGuess] = useState<number | null>(null);
  const set = (axis: number, n: number) => {
    setDims((d) => d.map((v, i) => (i === axis ? n : v)) as Vec);
    setGuess(null);
  };
  const actual = squareFaceCount(dims);
  return (
    <div className="cb-demo" data-testid="cuboid-workshop">
      <CuboidViewer dims={dims} initialView={DEFAULT_VIEW} initialMode="transparent" labels={lengthLabels(dims)} unitGrid tintFaces testId="cuboid-viewer" />
      <div className="cb-steppers">
        {[t('geometry4.cuboids.demo.length'), t('geometry4.cuboids.demo.width'), t('geometry4.cuboids.demo.height')].map((name, axis) => (
          <Stepper key={axis} id={`workshop-${axis}`} label={name} value={dims[axis]} set={(n) => set(axis, n)} />
        ))}
      </div>
      <p className="cb-fact">{t('geometry4.cuboids.demo.predict')}</p>
      <div className="cv-modes" role="group" aria-label={t('geometry4.cuboids.demo.predict')}>
        {[0, 2, 4, 6].map((n) => (
          <button key={n} type="button" className="cv-btn" aria-pressed={guess === n} data-testid={`workshop-guess-${n}`} onClick={() => setGuess(n)}>
            {n}
          </button>
        ))}
      </div>
      {guess !== null && (
        <p className={`cb-fact ${guess === actual ? 'is-right' : 'is-off'}`} role="status" data-testid="workshop-fact">
          {t(guess === actual ? 'geometry4.cuboids.demo.guessRight' : 'geometry4.cuboids.demo.guessWrong', { n: actual, dims: text(dims) })} {t(`geometry4.cuboids.fb.square.${squareClassOf(dims)}`, { dims: text(dims), n: actual })}
        </p>
      )}
    </div>
  );
}

// --- 3: six panels ----------------------------------------------------------------------------------------------------------------

export function PanelsDemo() {
  const { t } = useTranslation();
  const [dims, setDims] = useState<Vec>([2, 3, 5]);
  return (
    <div className="cb-demo" data-testid="cuboid-panels">
      <PanelsFigure panels={panelsOf(dims)} label={t('geometry4.cuboids.panelsLabel')} />
      <div className="cb-steppers">
        {[t('geometry4.cuboids.demo.length'), t('geometry4.cuboids.demo.width'), t('geometry4.cuboids.demo.height')].map((name, axis) => (
          <Stepper key={axis} id={`panels-${axis}`} label={name} value={dims[axis]} set={(n) => setDims((d) => d.map((v, i) => (i === axis ? n : v)) as Vec)} />
        ))}
      </div>
      <p className="cb-fact" role="status" data-testid="panels-fact">
        {t('geometry4.cuboids.demo.panelsFact', { dims: text(dims) })}
      </p>
    </div>
  );
}

// --- 4: edges: parallel or equal --------------------------------------------------------------------------------------------------

export function EdgesDemo() {
  const { t } = useTranslation();
  const [dims, setDims] = useState<Vec>([4, 4, 6]);
  const [edge, setEdge] = useState<string | null>(null);
  const [by, setBy] = useState<'parallel' | 'equal'>('parallel');
  const group = edge ? (by === 'parallel' ? axisGroup(edgeAxis(edge)) : equalLengthEdges(edge, dims)) : [];
  return (
    <div className="cb-demo" data-testid="cuboid-edges">
      <CuboidViewer
        dims={dims}
        initialView={DEFAULT_VIEW}
        labels={lengthLabels(dims)}
        testId="cuboid-viewer"
        selection={{ kinds: ['edge'], selected: group, onToggle: (_, id) => setEdge(id) }}
      />
      <div className="cv-modes" role="group" aria-label={t('geometry4.cuboids.demo.edgesBy')}>
        {(['parallel', 'equal'] as const).map((m) => (
          <button key={m} type="button" className="cv-btn" aria-pressed={by === m} data-testid={`edges-by-${m}`} onClick={() => setBy(m)}>
            {t(`geometry4.cuboids.demo.by.${m}`)}
          </button>
        ))}
        {([[3, 4, 5], [4, 4, 6]] as Vec[]).map((d) => (
          <button key={d.join()} type="button" className="cv-btn" aria-pressed={dims.join() === d.join()} data-testid={`edges-dims-${d.join('-')}`} onClick={() => { setDims(d); setEdge(null); }}>
            {text(d)}
          </button>
        ))}
      </div>
      <p className="cb-fact" role="status" data-testid="edges-fact">
        {edge ? t(`geometry4.cuboids.demo.edgesFact.${by}`, { n: group.length, e: edgeById(edge).name, len: dims[edgeAxis(edge)] }) : t('geometry4.cuboids.demo.edgesStart')}
      </p>
    </div>
  );
}

// --- 5: stacking ------------------------------------------------------------------------------------------------------------------

export function StackDemo() {
  const { t } = useTranslation();
  const [h1, setH1] = useState(2);
  const [h2, setH2] = useState(3);
  const whole: Vec = [4, 3, h1 + h2];
  return (
    <div className="cb-demo" data-testid="cuboid-stack">
      <CuboidViewer dims={whole} initialView={DEFAULT_VIEW} labels={[{ edge: 'AB', text: '4', value: 4 }, { edge: 'AD', text: '3', value: 3 }, { edge: 'AE', text: '?', value: whole[2], tone: 'warn' }]} testId="cuboid-viewer" />
      <div className="cb-steppers">
        <Stepper id="stack-1" label={t('geometry4.cuboids.demo.bottomHeight')} value={h1} set={setH1} />
        <Stepper id="stack-2" label={t('geometry4.cuboids.demo.topHeight')} value={h2} set={setH2} />
      </div>
      <p className="cb-fact" role="status" data-testid="stack-fact">
        {t('geometry4.cuboids.demo.stackFact', { h1, h2, total: h1 + h2, base: text([4, 3]) })}
      </p>
    </div>
  );
}

// --- diagonals --------------------------------------------------------------------------------------------------------------------

const sharedFacesOf = (a: string, b: string): number => incidentFaces(a).filter((f) => incidentFaces(b).includes(f)).length;

/** Select two vertices, predict what joins them, then see the explanation. Hidden vertices are visible in the wireframe. */
export function PairsDemo() {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<string[]>([]);
  const [guess, setGuess] = useState<PairKind | null>(null);
  const [reveal, setReveal] = useState(false);
  const onToggle = (_: PickKind, id: string) => {
    setGuess(null);
    setReveal(false);
    setPicked((current) => (current.includes(id) ? current.filter((x) => x !== id) : current.length >= 2 ? [current[1], id] : [...current, id]));
  };
  const kind = picked.length === 2 ? classifyPair(picked[0], picked[1]) : null;
  const segments: SolidSegment[] = reveal && picked.length === 2 ? [{ id: segmentId(picked[0], picked[1]), tone: 'accent' }] : [];
  return (
    <div className="cb-demo" data-testid="diag-pairs">
      <CuboidViewer dims={[4, 3, 2]} initialView={DEFAULT_VIEW} initialMode="wireframe" testId="cuboid-viewer" segments={segments} selection={{ kinds: ['vertex'], selected: picked, onToggle }} />
      {kind && (
        <>
          <p className="cb-fact">{t('geometry4.cuboidDiagonals.demo.predict', { a: ltr(vertexLetter(picked[0])), b: ltr(vertexLetter(picked[1])) })}</p>
          <div className="cv-modes" role="group" aria-label={t('geometry4.cuboidDiagonals.demo.predictLabel')}>
            {(['edge', 'face', 'body'] as const).map((m) => (
              <button key={m} type="button" className="cv-btn" aria-pressed={guess === m} data-testid={`pairs-guess-${m}`} onClick={() => { setGuess(m); setReveal(true); }}>
                {t(`geometry4.cuboidDiagonals.opt.${m}`)}
              </button>
            ))}
          </div>
        </>
      )}
      <p className={`cb-fact${reveal && kind ? (guess === kind ? ' is-right' : ' is-off') : ''}`} role="status" data-testid="pairs-fact">
        {reveal && kind
          ? `${t(guess === kind ? 'geometry4.cuboidDiagonals.demo.right' : 'geometry4.cuboidDiagonals.demo.notYet')} ${t(`geometry4.cuboidDiagonals.fb.classify.${kind}`, { a: ltr(vertexLetter(picked[0])), b: ltr(vertexLetter(picked[1])), n: sharedFacesOf(picked[0], picked[1]) })}`
          : t(picked.length === 2 ? 'geometry4.cuboidDiagonals.demo.pickedTwo' : 'geometry4.cuboidDiagonals.demo.pickTwo')}
      </p>
    </div>
  );
}

/** The four body diagonals on request: they all cross in the middle of the box, and each is the longest segment in its box. */
export function AllFourDemo() {
  const { t } = useTranslation();
  const [shown, setShown] = useState(false);
  const [count, setCount] = useState(0);
  const segments: SolidSegment[] = shown ? bodyDiagonals().map((id) => ({ id, tone: 'accent' })) : bodyDiagonals().slice(0, count).map((id) => ({ id, tone: 'accent' }));
  return (
    <div className="cb-demo" data-testid="diag-four">
      <CuboidViewer dims={[4, 3, 3]} initialView={DEFAULT_VIEW} initialMode="wireframe" testId="cuboid-viewer" segments={segments} />
      <div className="cv-modes">
        <button type="button" className="cv-btn" data-testid="four-next" disabled={shown || count >= 4} onClick={() => setCount((c) => c + 1)}>
          {t('geometry4.cuboidDiagonals.demo.addOne')}
        </button>
        <button type="button" className="cv-btn" data-testid="four-show" aria-pressed={shown} onClick={() => setShown((s) => !s)}>
          {t(shown ? 'geometry4.cuboidDiagonals.demo.hideAll' : 'geometry4.cuboidDiagonals.demo.showAll')}
        </button>
      </div>
      <p className="cb-fact" role="status" data-testid="four-fact">
        {t('geometry4.cuboidDiagonals.demo.fourFact', { n: shown ? 4 : count })}
      </p>
    </div>
  );
}
