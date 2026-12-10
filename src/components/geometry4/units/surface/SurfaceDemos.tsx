import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CuboidViewer } from '../../../solids/CuboidViewer';
import {
  DEFAULT_VIEW,
  FACE_IDS,
  axisGroup,
  cubeEdgeFromSurface,
  cubeSurface,
  edgeById,
  faceDims,
  faceName,
  faceAxis,
  oppositeFace,
  pairAreas,
  panelsOf,
  surfaceArea,
  surfaceByUnitSquares,
  type EdgeLabel,
  type Vec,
} from '../../../../geometry/solids';
import { ltr } from '../../../../geometry4/format';
import { PanelsFigure } from '../cuboids/CuboidFigures';
import '../cuboids/cuboids.css';

const text = (dims: readonly number[]): string => ltr(dims.join(' × '));
const lengthLabels = (dims: Vec): EdgeLabel[] => [0, 1, 2].map((axis) => ({ edge: edgeById(axisGroup(axis as 0 | 1 | 2)[0]).name, text: String(dims[axis]), value: dims[axis] }));

function Stepper({ label, value, set, id, min = 1, max = 6 }: { label: string; value: number; set: (n: number) => void; id: string; min?: number; max?: number }) {
  return (
    <div className="cb-stepper" role="group" aria-label={label}>
      <button type="button" className="geo4-secondary cb-step" data-testid={`${id}-less`} aria-label={`${label} −`} disabled={value <= min} onClick={() => set(value - 1)}>
        −
      </button>
      <span className="cb-step-value" data-testid={`${id}-value`} dir="ltr">
        {label} {value}
      </span>
      <button type="button" className="geo4-secondary cb-step" data-testid={`${id}-more`} aria-label={`${label} +`} disabled={value >= max} onClick={() => set(value + 1)}>
        +
      </button>
    </div>
  );
}

const useAxisNames = () => {
  const { t } = useTranslation();
  return [t('geometry4.cuboids.demo.length'), t('geometry4.cuboids.demo.width'), t('geometry4.cuboids.demo.height')];
};

const areaOf = (face: string, dims: Vec): number => faceDims(face, dims).reduce((p, q) => p * q, 1);

// --- 1: predict, then reveal and count the unit squares on every face ----------------------------------------------------------------

/** Predict the number of unit squares that cover the whole box, then tap the faces (hidden ones are reachable by the buttons) and count them. */
export function SurfaceWorkshopDemo() {
  const { t } = useTranslation();
  const names = useAxisNames();
  const [dims, setDims] = useState<Vec>([2, 3, 4]);
  const [revealed, setRevealed] = useState<string[]>([]);
  const [guess, setGuess] = useState<number | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const total = surfaceArea(dims);
  const guesses = [...new Set([Math.max(1, Math.round(total * 0.6)), total, Math.round(total * 1.4)])].sort((a, b) => a - b);
  const set = (axis: number, n: number) => {
    setDims((d) => d.map((v, i) => (i === axis ? n : v)) as Vec);
    setRevealed([]);
    setGuess(null);
    setLast(null);
  };
  const sofar = revealed.reduce((s, f) => s + areaOf(f, dims), 0);
  const all = revealed.length === 6;
  return (
    <div className="cb-demo" data-testid="surface-workshop">
      <CuboidViewer
        dims={dims}
        initialView={DEFAULT_VIEW}
        initialMode="transparent"
        labels={lengthLabels(dims)}
        unitGrid
        tintFaces
        testId="cuboid-viewer"
        selection={{
          kinds: ['face'],
          selected: revealed,
          onToggle: (_, id) => {
            setLast(id);
            setRevealed((current) => (current.includes(id) ? current : [...current, id]));
          },
        }}
      />
      <div className="cb-steppers">
        {names.map((name, axis) => (
          <Stepper key={axis} id={`sw-${axis}`} label={name} value={dims[axis]} set={(n) => set(axis, n)} />
        ))}
      </div>
      <p className="cb-fact">{t('geometry4.surfaceArea.demo.predict')}</p>
      <div className="cv-modes" role="group" aria-label={t('geometry4.surfaceArea.demo.predict')}>
        {guesses.map((n) => (
          <button key={n} type="button" className="cv-btn" aria-pressed={guess === n} data-testid={`sw-guess-${n}`} onClick={() => setGuess(n)}>
            {n}
          </button>
        ))}
      </div>
      <p className="cb-fact" role="status" data-testid="sw-fact">
        {last ? t('geometry4.surfaceArea.demo.faceFact', { face: ltr(faceName(last)), a: faceDims(last, dims)[0], b: faceDims(last, dims)[1], n: areaOf(last, dims) }) : t('geometry4.surfaceArea.demo.tapFace')}
      </p>
      <p className="cb-fact" data-testid="sw-sofar">
        {t('geometry4.surfaceArea.demo.sofar', { k: revealed.length, n: sofar })}
      </p>
      <div className="cv-modes">
        <button type="button" className="cv-btn" data-testid="sw-all" onClick={() => setRevealed([...FACE_IDS])}>
          {t('geometry4.surfaceArea.demo.revealAll')}
        </button>
        <button type="button" className="cv-btn" data-testid="sw-clear" onClick={() => { setRevealed([]); setLast(null); }}>
          {t('geometry4.common.clear')}
        </button>
      </div>
      {all && (
        <p className={`cb-fact ${guess === null ? '' : guess === total ? 'is-right' : 'is-off'}`} role="status" data-testid="sw-total">
          {t('geometry4.surfaceArea.demo.total', { n: total, dims: text(dims), counted: surfaceByUnitSquares(dims) })}
          {guess !== null && ` ${t(guess === total ? 'geometry4.surfaceArea.demo.guessRight' : 'geometry4.surfaceArea.demo.guessOff', { guess })}`}
        </p>
      )}
    </div>
  );
}

// --- 2: six rectangles ------------------------------------------------------------------------------------------------------------------------

/** Unfold the box into its six rectangles, and add them. */
export function SixRectanglesDemo() {
  const { t } = useTranslation();
  const names = useAxisNames();
  const [dims, setDims] = useState<Vec>([2, 3, 5]);
  const [ab, ac, bc] = pairAreas(dims);
  return (
    <div className="cb-demo" data-testid="surface-six">
      <PanelsFigure panels={panelsOf(dims)} label={t('geometry4.cuboids.panelsLabel')} />
      <div className="cb-steppers">
        {names.map((name, axis) => (
          <Stepper key={axis} id={`six-${axis}`} label={name} value={dims[axis]} set={(n) => setDims((d) => d.map((v, i) => (i === axis ? n : v)) as Vec)} />
        ))}
      </div>
      <p className="cb-fact" role="status" data-testid="six-fact">
        {t('geometry4.surfaceArea.demo.sixFact', { dims: text(dims), ab, ac, bc, total: surfaceArea(dims) })}
      </p>
    </div>
  );
}

// --- 3: opposite faces in pairs: 2(ab + ac + bc) ------------------------------------------------------------------------------------------

/** Tap a face and its opposite face is chosen with it: the pair is counted twice. Three pairs give 2(ab + ac + bc). */
export function OppositePairsDemo() {
  const { t } = useTranslation();
  const dims: Vec = [3, 4, 5];
  const [pairs, setPairs] = useState<number[]>([]);
  const [chosen, setChosen] = useState<string | null>(null);
  const selected = chosen ? [chosen, oppositeFace(chosen)] : [];
  const sum = pairs.reduce((s, axis) => s + areaOf(FACE_IDS.find((f) => faceAxis(f) === axis)!, dims), 0);
  return (
    <div className="cb-demo" data-testid="surface-pairs">
      <CuboidViewer
        dims={dims}
        initialView={DEFAULT_VIEW}
        initialMode="transparent"
        labels={lengthLabels(dims)}
        tintFaces
        testId="cuboid-viewer"
        selection={{
          kinds: ['face'],
          selected,
          onToggle: (_, id) => {
            setChosen(id);
            setPairs((current) => (current.includes(faceAxis(id)) ? current : [...current, faceAxis(id)]));
          },
        }}
      />
      <p className="cb-fact" role="status" data-testid="pairs-fact">
        {chosen
          ? t('geometry4.surfaceArea.demo.pairFact', { f: ltr(faceName(chosen)), g: ltr(faceName(oppositeFace(chosen))), a: faceDims(chosen, dims)[0], b: faceDims(chosen, dims)[1], n: areaOf(chosen, dims), two: 2 * areaOf(chosen, dims) })
          : t('geometry4.surfaceArea.demo.pairStart')}
      </p>
      <p className="cb-fact" data-testid="pairs-sofar">
        {t('geometry4.surfaceArea.demo.pairsSoFar', { k: pairs.length, sum })}
      </p>
      {pairs.length === 3 && (
        <p className="cb-fact is-right" role="status" data-testid="pairs-total">
          {t('geometry4.surfaceArea.demo.pairsTotal', { sum, total: surfaceArea(dims) })}
        </p>
      )}
    </div>
  );
}

// --- 4: the cube, forward and back --------------------------------------------------------------------------------------------------------------

/** A cube: six equal faces. Forward from the edge, and back from the surface (divide by six, find the square). */
export function CubeDemo() {
  const { t } = useTranslation();
  const [edge, setEdge] = useState(3);
  const [mode, setMode] = useState<'forward' | 'reverse'>('forward');
  const [guess, setGuess] = useState<number | null>(null);
  const total = cubeSurface(edge);
  const face = total / 6;
  const dims: Vec = [edge, edge, edge];
  const candidates = [...new Set([edge - 1, edge, edge + 1])].filter((n) => n >= 1);
  const found = cubeEdgeFromSurface(total);
  return (
    <div className="cb-demo" data-testid="surface-cube">
      <CuboidViewer
        dims={dims}
        initialView={DEFAULT_VIEW}
        initialMode="transparent"
        labels={mode === 'forward' ? [{ edge: 'AB', text: String(edge), value: edge }] : [{ edge: 'AB', text: '?', value: edge, tone: 'warn' }]}
        unitGrid={edge <= 4}
        tintFaces
        testId="cuboid-viewer"
      />
      <Stepper id="cube" label={t('geometry4.surfaceArea.demo.edge')} value={edge} set={(n) => { setEdge(n); setGuess(null); }} max={9} />
      <div className="cv-modes" role="group" aria-label={t('geometry4.surfaceArea.demo.direction')}>
        {(['forward', 'reverse'] as const).map((m) => (
          <button key={m} type="button" className="cv-btn" aria-pressed={mode === m} data-testid={`cube-${m}`} onClick={() => { setMode(m); setGuess(null); }}>
            {t(`geometry4.surfaceArea.demo.${m}`)}
          </button>
        ))}
      </div>
      {mode === 'forward' ? (
        <p className="cb-fact" role="status" data-testid="cube-fact">
          {t('geometry4.surfaceArea.demo.cubeForward', { e: edge, face, total })}
        </p>
      ) : (
        <>
          <p className="cb-fact" role="status" data-testid="cube-fact">
            {t('geometry4.surfaceArea.demo.cubeReverse', { total, face })}
          </p>
          <div className="cv-modes" role="group" aria-label={t('geometry4.surfaceArea.demo.guessEdge')}>
            {candidates.map((n) => (
              <button key={n} type="button" className="cv-btn" aria-pressed={guess === n} data-testid={`cube-guess-${n}`} onClick={() => setGuess(n)}>
                {n} × {n}
              </button>
            ))}
          </div>
          {guess !== null && (
            <p className={`cb-fact ${guess * guess === face ? 'is-right' : 'is-off'}`} role="status" data-testid="cube-verdict">
              {t(guess * guess === face ? 'geometry4.surfaceArea.demo.cubeRight' : 'geometry4.surfaceArea.demo.cubeNotYet', { g: guess, sq: guess * guess, face, e: found ?? edge })}
            </p>
          )}
        </>
      )}
    </div>
  );
}

// --- 5: covering and filling ---------------------------------------------------------------------------------------------------------------------------

/** Surface area covers the outside, in square units; volume fills the inside, in cubic units (the volume unit comes later). */
export function CoverFillDemo() {
  const { t } = useTranslation();
  const [what, setWhat] = useState<'cover' | 'fill'>('cover');
  const dims: Vec = [3, 2, 2];
  return (
    <div className="cb-demo" data-testid="surface-contrast">
      <CuboidViewer dims={dims} initialView={DEFAULT_VIEW} initialMode={what === 'cover' ? 'solid' : 'transparent'} unitGrid tintFaces={what === 'cover'} labels={lengthLabels(dims)} testId="cuboid-viewer" key={what} />
      <div className="cv-modes" role="group" aria-label={t('geometry4.surfaceArea.demo.contrastLabel')}>
        {(['cover', 'fill'] as const).map((w) => (
          <button key={w} type="button" className="cv-btn" aria-pressed={what === w} data-testid={`contrast-${w}`} onClick={() => setWhat(w)}>
            {t(`geometry4.surfaceArea.demo.${w}`)}
          </button>
        ))}
      </div>
      <p className="cb-fact" role="status" data-testid="contrast-fact">
        {t(`geometry4.surfaceArea.demo.${what}Fact`)}
      </p>
    </div>
  );
}
