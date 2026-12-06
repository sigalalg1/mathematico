import { useMemo, useState, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { GeoCanvas, type DrawnSegment } from '../../GeoCanvas';
import { ltr } from '../../../../geometry4/format';
import { fitToStage, segmentKey, classifyConnection, type Pt } from '../../../../geometry4/math';
import type { GeoScene } from '../../../../geometry4/scene';
import { plus, unit } from '../../../../geometry4/units/concepts/helpers';
import { ALL_DIAGONALS, DIAG_NAMES, DIAG_SCENE, NAME_KEYS, NAME_SHAPE, POLY_NAMES, POLY_SCENE, QUIZ, QUIZ_SCENES, SIDE_IDS, TRI_BASE, TRI_KINDS, angleDemoScene, linesDemoScene, namedPolygonScene, type Relation } from './demoScenes';
import './concepts.css';

const nameOf = (id: string): string => (/^[A-Za-z]{1,2}-[A-Za-z]{1,2}$/.test(id) ? id.replace('-', '') : id);
const STAGE = 320;

function Controls({ children }: { children: React.ReactNode }) {
  return <div className="c1-controls">{children}</div>;
}
function Status({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <p className="c1-status" data-testid={id} role="status" aria-live="polite">
      {children}
    </p>
  );
}

// --------------------------------------------------------------------- point

const PRESETS: Pt[] = [{ x: 90, y: 110 }, { x: 220, y: 90 }, { x: 150, y: 220 }, { x: 250, y: 210 }, { x: 70, y: 230 }, { x: 180, y: 150 }];
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function PointDemo() {
  const { t } = useTranslation();
  const [points, setPoints] = useState<Pt[]>([PRESETS[0]]);
  const add = (p: Pt) => setPoints((cur) => (cur.length >= LETTERS.length ? cur : [...cur, p]));
  const onBoard = (event: MouseEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0) return;
    add({ x: ((event.clientX - rect.left) / rect.width) * STAGE, y: ((event.clientY - rect.top) / rect.height) * STAGE });
  };
  return (
    <div className="c1-demo" data-testid="c1-demo-point">
      <p className="c1-hint">{t('geometry4.concepts.demo.point.hint')}</p>
      <svg className="geo4-canvas c1-board" viewBox={`0 0 ${STAGE} ${STAGE}`} role="img" aria-label={t('geometry4.concepts.demo.point.label')} onClick={onBoard} style={{ direction: 'ltr' }}>
        {points.map((p, i) => (
          <g key={`${p.x}-${p.y}-${i}`} className="c1-pop">
            <circle cx={p.x} cy={p.y} r={7} className="geo4-dot" />
            <text x={p.x + 14} y={p.y - 12} className="geo4-label">{LETTERS[i]}</text>
          </g>
        ))}
      </svg>
      <Controls>
        <button type="button" className="geo4-secondary" data-testid="c1-point-clear" onClick={() => setPoints([])} disabled={points.length === 0}>
          {t('geometry4.concepts.demo.point.clear')}
        </button>
        <button type="button" className="geo4-primary" data-testid="c1-point-add" onClick={() => add(PRESETS[points.length % PRESETS.length])} disabled={points.length >= LETTERS.length}>
          {t('geometry4.concepts.demo.point.add')}
        </button>
      </Controls>
      <Status id="c1-point-count">{t('geometry4.concepts.demo.point.count', { count: points.length })}</Status>
    </div>
  );
}

// ------------------------------------------------------- segment / ray / line

const A: Pt = { x: 110, y: 190 };
const B: Pt = { x: 210, y: 130 };
function edgePoint(from: Pt, dir: Pt): Pt {
  const lim = (p: number, d: number) => (d > 0 ? (STAGE - 8 - p) / d : d < 0 ? (8 - p) / d : Infinity);
  const t = Math.min(lim(from.x, dir.x), lim(from.y, dir.y));
  return { x: from.x + dir.x * t, y: from.y + dir.y * t };
}
function arrow(at: Pt, dir: Pt): string {
  const s = 11;
  const n = { x: -dir.y, y: dir.x };
  return `${at.x},${at.y} ${at.x - dir.x * s + n.x * s * 0.55},${at.y - dir.y * s + n.y * s * 0.55} ${at.x - dir.x * s - n.x * s * 0.55},${at.y - dir.y * s - n.y * s * 0.55}`;
}

type Stage = 0 | 1 | 2;
const STAGE_KEY = ['segment', 'ray', 'line'] as const;

export function ExtendDemo({ initial = 'segment' }: { initial?: 'segment' | 'ray' | 'line' }) {
  const { t } = useTranslation();
  const [stage, setStage] = useState<Stage>(STAGE_KEY.indexOf(initial) as Stage);
  const d = { x: B.x - A.x, y: B.y - A.y };
  const l = Math.hypot(d.x, d.y);
  const u = { x: d.x / l, y: d.y / l };
  const far = edgePoint(B, u);
  const back = edgePoint(A, { x: -u.x, y: -u.y });
  const endpoints = 2 - stage;
  return (
    <div className="c1-demo" data-testid="c1-demo-extend" data-stage={STAGE_KEY[stage]}>
      <svg className="geo4-canvas" viewBox={`0 0 ${STAGE} ${STAGE}`} role="img" aria-label={t('geometry4.concepts.demo.extend.label')} style={{ direction: 'ltr' }}>
        <g className="c1-ext" data-on={stage >= 1}>
          <line x1={B.x} y1={B.y} x2={far.x} y2={far.y} className="geo4-stroke" />
          <polygon points={arrow(far, u)} className="geo4-arrow" />
        </g>
        <g className="c1-ext" data-on={stage >= 2}>
          <line x1={A.x} y1={A.y} x2={back.x} y2={back.y} className="geo4-stroke" />
          <polygon points={arrow(back, { x: -u.x, y: -u.y })} className="geo4-arrow" />
        </g>
        <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} className="geo4-stroke" />
        <circle cx={A.x} cy={A.y} r={15} className="c1-ring" data-on={stage <= 1} />
        <circle cx={B.x} cy={B.y} r={15} className="c1-ring" data-on={stage === 0} />
        <circle cx={A.x} cy={A.y} r={7} className="geo4-dot" />
        <circle cx={B.x} cy={B.y} r={7} className="geo4-dot" />
        <text x={A.x - 6} y={A.y + 34} className="geo4-label">A</text>
        <text x={B.x - 6} y={B.y + 34} className="geo4-label">B</text>
      </svg>
      <Status id="c1-extend-status">
        {t(`geometry4.concepts.demo.extend.about.${STAGE_KEY[stage]}`)} {t('geometry4.concepts.demo.extend.endpoints', { count: endpoints })}
      </Status>
      <Controls>
        <button type="button" className="geo4-secondary" data-testid="c1-extend-back" disabled={stage === 0} onClick={() => setStage(0)}>
          {t('geometry4.concepts.demo.extend.back')}
        </button>
        <button type="button" className="geo4-secondary" data-testid="c1-extend-one" disabled={stage !== 0} onClick={() => setStage(1)}>
          {t('geometry4.concepts.demo.extend.one')}
        </button>
        <button type="button" className="geo4-primary" data-testid="c1-extend-both" disabled={stage === 2} onClick={() => setStage(2)}>
          {t('geometry4.concepts.demo.extend.both')}
        </button>
      </Controls>
    </div>
  );
}

// ------------------------------------------------------------- vertex / side

export function VertexSideDemo({ initial = 'vertices' }: { initial?: 'vertices' | 'sides' }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<'vertices' | 'sides'>(initial);
  const [marked, setMarked] = useState<{ vertices: string[]; sides: string[] }>({ vertices: [], sides: [] });
  const [last, setLast] = useState<{ kind: 'vertex' | 'side'; id: string } | null>(null);
  const selected = mode === 'vertices' ? marked.vertices : marked.sides;
  const total = mode === 'vertices' ? POLY_NAMES.length : SIDE_IDS.length;
  const toggle = (id: string) => {
    const key = mode;
    setMarked((cur) => ({ ...cur, [key]: cur[key].includes(id) ? cur[key].filter((x) => x !== id) : [...cur[key], id] }));
    setLast({ kind: mode === 'vertices' ? 'vertex' : 'side', id });
  };
  return (
    <div className="c1-demo" data-testid="c1-demo-vertexside" data-mode={mode}>
      <Controls>
        {(['vertices', 'sides'] as const).map((m) => (
          <button key={m} type="button" className={`geo4-secondary c1-tab${mode === m ? ' is-on' : ''}`} aria-pressed={mode === m} data-testid={`c1-vs-mode-${m}`} onClick={() => { setMode(m); setLast(null); }}>
            {t(`geometry4.concepts.demo.vs.${m}`)}
          </button>
        ))}
      </Controls>
      <p className="c1-hint">{t(mode === 'vertices' ? 'geometry4.concepts.demo.vs.hintVertices' : 'geometry4.concepts.demo.vs.hintSides')}</p>
      <GeoCanvas scene={POLY_SCENE} label={t(`geometry4.concepts.demo.vs.${mode}`)} interaction={{ mode: 'select', target: mode === 'vertices' ? 'point' : 'segment', selected, onToggle: toggle }} nameOf={nameOf} />
      <Status id="c1-vs-status">
        {last
          ? t(last.kind === 'vertex' ? 'geometry4.concepts.demo.vs.vertex' : 'geometry4.concepts.demo.vs.side', { name: ltr(nameOf(last.id)) })
          : t('geometry4.concepts.demo.vs.count', { count: selected.length, total })}
      </Status>
      <p className="c1-hint" data-testid="c1-vs-count">{t('geometry4.concepts.demo.vs.count', { count: selected.length, total })}</p>
      <Controls>
        <button type="button" className="geo4-secondary" data-testid="c1-vs-clear" onClick={() => { setMarked({ vertices: [], sides: [] }); setLast(null); }}>
          {t('geometry4.concepts.demo.vs.clear')}
        </button>
        <button type="button" className="geo4-primary" data-testid="c1-vs-all" onClick={() => setMarked((cur) => ({ ...cur, [mode]: mode === 'vertices' ? [...POLY_NAMES] : [...SIDE_IDS] }))}>
          {t('geometry4.concepts.demo.vs.showAll')}
        </button>
      </Controls>
    </div>
  );
}

// ---------------------------------------------------------------- angle size

export function AngleDemo({ initial = 60, showParts = false }: { initial?: number; showParts?: boolean }) {
  const { t } = useTranslation();
  const [degrees, setDegrees] = useState(initial);
  const kind = degrees < 90 ? 'acute' : degrees === 90 ? 'right' : 'obtuse';
  const scene = useMemo(() => angleDemoScene(degrees), [degrees]);
  return (
    <div className="c1-demo" data-testid="c1-demo-angle" data-kind={kind}>
      <GeoCanvas scene={scene} label={t('geometry4.concepts.demo.angle.label')} />
      <label className="c1-slider">
        <span>{t('geometry4.concepts.demo.angle.slider')}</span>
        <input type="range" min={10} max={170} step={5} value={degrees} data-testid="c1-angle-slider" onChange={(e) => setDegrees(Number(e.target.value))} />
      </label>
      <Controls>
        {([['acute', 45], ['right', 90], ['obtuse', 135]] as const).map(([k, value]) => (
          <button key={k} type="button" className={`geo4-secondary c1-tab${kind === k ? ' is-on' : ''}`} data-testid={`c1-angle-preset-${k}`} onClick={() => setDegrees(value)}>
            {t(`geometry4.concepts.concept.${k}Angle.name`)}
          </button>
        ))}
      </Controls>
      <Status id="c1-angle-status">{t(`geometry4.concepts.demo.angle.status.${kind}`, { degrees: ltr(String(degrees)) })}</Status>
      {showParts && <p className="c1-hint">{t('geometry4.concepts.demo.angle.parts')}</p>}
    </div>
  );
}

export function RotateDemo() {
  const { t } = useTranslation();
  const [rotation, setRotation] = useState(0);
  const scene = useMemo(() => {
    const v: Pt = { x: 160, y: 160 };
    const a = plus(v, unit(rotation), 100);
    const c = plus(v, unit(rotation - 90), 100);
    return {
      points: [{ id: 'B', ...v, dot: true }, { id: 'A', ...a, dot: false }, { id: 'C', ...c, dot: false }],
      rays: [{ id: 'arm-1', from: 'B', through: 'A' }, { id: 'arm-2', from: 'B', through: 'C' }],
      angles: [{ id: 'ang', vertex: 'B', a: 'A', b: 'C', marker: 'right' as const }],
    } satisfies GeoScene;
  }, [rotation]);
  return (
    <div className="c1-demo" data-testid="c1-demo-rotate" data-rotation={rotation}>
      <GeoCanvas scene={scene} label={t('geometry4.concepts.demo.rotate.label')} />
      <label className="c1-slider">
        <span>{t('geometry4.concepts.demo.rotate.slider')}</span>
        <input type="range" min={0} max={345} step={15} value={rotation} data-testid="c1-rotate-slider" onChange={(e) => setRotation(Number(e.target.value))} />
      </label>
      <Controls>
        <button type="button" className="geo4-primary" data-testid="c1-rotate-button" onClick={() => setRotation((r) => (r + 45) % 360)}>
          {t('geometry4.concepts.demo.rotate.button')}
        </button>
      </Controls>
      <Status id="c1-rotate-status">{t('geometry4.concepts.demo.rotate.status', { degrees: ltr(String(rotation)) })}</Status>
    </div>
  );
}

// ---------------------------------------------------------------- line pairs

export function LinesDemo({ initial = 'parallel' }: { initial?: Relation }) {
  const { t } = useTranslation();
  const [relation, setRelation] = useState<Relation>(initial);
  const [rotation, setRotation] = useState(20);
  const [gap, setGap] = useState(80);
  const scene = useMemo(() => linesDemoScene(relation, rotation, gap), [relation, rotation, gap]);
  return (
    <div className="c1-demo" data-testid="c1-demo-lines" data-relation={relation}>
      <Controls>
        {(['parallel', 'perpendicular', 'intersecting'] as const).map((r) => (
          <button key={r} type="button" className={`geo4-secondary c1-tab${relation === r ? ' is-on' : ''}`} aria-pressed={relation === r} data-testid={`c1-lines-rel-${r}`} onClick={() => setRelation(r)}>
            {t(`geometry4.concepts.demo.lines.${r}`)}
          </button>
        ))}
      </Controls>
      <GeoCanvas scene={scene} label={t('geometry4.concepts.demo.lines.label')} />
      <label className="c1-slider">
        <span>{t('geometry4.concepts.demo.lines.rotate')}</span>
        <input type="range" min={0} max={180} step={15} value={rotation} data-testid="c1-lines-rotate" onChange={(e) => setRotation(Number(e.target.value))} />
      </label>
      {relation === 'parallel' && (
        <label className="c1-slider">
          <span>{t('geometry4.concepts.demo.lines.gap')}</span>
          <input type="range" min={40} max={120} step={10} value={gap} data-testid="c1-lines-gap" onChange={(e) => setGap(Number(e.target.value))} />
        </label>
      )}
      <Status id="c1-lines-status">{t(`geometry4.concepts.demo.lines.status.${relation}`)}</Status>
    </div>
  );
}

// ------------------------------------------------------------ is it a polygon?

export function PolygonQuizDemo() {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<boolean | null>(null);
  const fig = QUIZ[index];
  const respond = (guess: boolean) => setAnswer(guess);
  return (
    <div className="c1-demo" data-testid="c1-demo-polygon" data-kind={fig.kind}>
      <p className="c1-hint">{t('geometry4.concepts.demo.polygon.question')}</p>
      <GeoCanvas scene={QUIZ_SCENES[index]} label={t('geometry4.concepts.demo.polygon.question')} />
      <Controls>
        <button type="button" className="geo4-secondary" data-testid="c1-polygon-no" disabled={answer !== null} onClick={() => respond(false)}>
          {t('geometry4.concepts.demo.polygon.no')}
        </button>
        <button type="button" className="geo4-primary" data-testid="c1-polygon-yes" disabled={answer !== null} onClick={() => respond(true)}>
          {t('geometry4.concepts.demo.polygon.yes')}
        </button>
      </Controls>
      {answer !== null && (
        <>
          <Status id="c1-polygon-feedback">
            {t(answer === fig.isPolygon ? 'geometry4.concepts.demo.polygon.right' : 'geometry4.concepts.demo.polygon.wrong')}
            {t(`geometry4.concepts.demo.polygon.reason.${fig.kind}`)}
          </Status>
          <Controls>
            <button type="button" className="geo4-primary" data-testid="c1-polygon-next" onClick={() => { setIndex((i) => (i + 1) % QUIZ.length); setAnswer(null); }}>
              {t('geometry4.concepts.demo.polygon.next')}
            </button>
          </Controls>
        </>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ diagonals

export function DiagonalDemo() {
  const { t } = useTranslation();
  const [active, setActive] = useState<string | null>(null);
  const [found, setFound] = useState<string[]>([]);
  const [message, setMessage] = useState<{ kind: 'side' | 'diagonal'; seg: string } | null>(null);
  const onVertex = (id: string) => {
    if (active === null) return setActive(id);
    if (active === id) return setActive(null);
    const kind = classifyConnection(DIAG_NAMES, active, id) === 'side' ? 'side' : 'diagonal';
    const key = segmentKey(active, id);
    if (kind === 'diagonal') setFound((cur) => (cur.includes(key) ? cur : [...cur, key]));
    setMessage({ kind, seg: nameOf(key) });
    setActive(null);
  };
  const drawn: DrawnSegment[] = found.map((key) => ({ key, a: key.split('-')[0], b: key.split('-')[1] }));
  return (
    <div className="c1-demo" data-testid="c1-demo-diagonal">
      <p className="c1-hint">{active ? t('geometry4.concepts.demo.diagonal.picked', { vertex: ltr(active) }) : t('geometry4.concepts.demo.diagonal.hint')}</p>
      <GeoCanvas scene={DIAG_SCENE} label={t('geometry4.concepts.demo.diagonal.label')} interaction={{ mode: 'draw', activeVertex: active, onVertex }} drawn={drawn} nameOf={nameOf} />
      <Status id="c1-diag-status">{message ? t(`geometry4.concepts.demo.diagonal.${message.kind}`, { seg: ltr(message.seg) }) : t('geometry4.concepts.demo.diagonal.hint')}</Status>
      <p className="c1-hint" data-testid="c1-diag-found">{t('geometry4.concepts.demo.diagonal.found', { count: found.length, total: ALL_DIAGONALS.length })}</p>
      <Controls>
        <button type="button" className="geo4-secondary" data-testid="c1-diag-clear" onClick={() => { setFound([]); setActive(null); setMessage(null); }}>
          {t('geometry4.concepts.demo.diagonal.clear')}
        </button>
        <button type="button" className="geo4-primary" data-testid="c1-diag-all" onClick={() => setFound(ALL_DIAGONALS)}>
          {t('geometry4.concepts.demo.diagonal.showAll')}
        </button>
      </Controls>
    </div>
  );
}

// -------------------------------------------------------- perimeter and area

const RECT = { x: 60, y: 100, w: 200, h: 120, cell: 40 };
const RECT_SIDES: { from: Pt; to: Pt; length: number }[] = [
  { from: { x: RECT.x, y: RECT.y }, to: { x: RECT.x + RECT.w, y: RECT.y }, length: 5 },
  { from: { x: RECT.x + RECT.w, y: RECT.y }, to: { x: RECT.x + RECT.w, y: RECT.y + RECT.h }, length: 3 },
  { from: { x: RECT.x + RECT.w, y: RECT.y + RECT.h }, to: { x: RECT.x, y: RECT.y + RECT.h }, length: 5 },
  { from: { x: RECT.x, y: RECT.y + RECT.h }, to: { x: RECT.x, y: RECT.y }, length: 3 },
];

export function MeasureDemo({ initial = 'perimeter' }: { initial?: 'perimeter' | 'area' }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<'perimeter' | 'area'>(initial);
  const [sides, setSides] = useState(0);
  const length = RECT_SIDES.slice(0, sides).reduce((s, x) => s + x.length, 0);
  return (
    <div className="c1-demo" data-testid="c1-demo-measure" data-mode={mode} data-sides={sides}>
      <Controls>
        {(['perimeter', 'area'] as const).map((m) => (
          <button key={m} type="button" className={`geo4-secondary c1-tab${mode === m ? ' is-on' : ''}`} aria-pressed={mode === m} data-testid={`c1-measure-mode-${m}`} onClick={() => setMode(m)}>
            {t(`geometry4.concepts.demo.measure.${m}`)}
          </button>
        ))}
      </Controls>
      <svg className="geo4-canvas" viewBox={`0 0 ${STAGE} ${STAGE}`} role="img" aria-label={t('geometry4.concepts.demo.measure.label')} style={{ direction: 'ltr' }}>
        {Array.from({ length: 5 }, (_, c) =>
          Array.from({ length: 3 }, (_, r) => (
            <rect key={`${c}-${r}`} x={RECT.x + c * RECT.cell} y={RECT.y + r * RECT.cell} width={RECT.cell} height={RECT.cell} className={`c1-cell${mode === 'area' ? ' is-shaded' : ''}`} />
          )),
        )}
        <rect x={RECT.x} y={RECT.y} width={RECT.w} height={RECT.h} className="geo4-polygon-shape" />
        {mode === 'perimeter' &&
          RECT_SIDES.slice(0, sides).map((s, i) => <line key={i} x1={s.from.x} y1={s.from.y} x2={s.to.x} y2={s.to.y} className="c1-trace" />)}
      </svg>
      {mode === 'perimeter' ? (
        <>
          <Status id="c1-measure-status">
            {sides === 0
              ? t('geometry4.concepts.demo.measure.perimeterIntro')
              : sides < RECT_SIDES.length
                ? t('geometry4.concepts.demo.measure.progress', { sides, total: RECT_SIDES.length, length })
                : t('geometry4.concepts.demo.measure.done', { length })}
          </Status>
          <Controls>
            <button type="button" className="geo4-secondary" data-testid="c1-measure-restart" disabled={sides === 0} onClick={() => setSides(0)}>
              {t('geometry4.concepts.demo.measure.restart')}
            </button>
            <button type="button" className="geo4-primary" data-testid="c1-measure-next" disabled={sides >= RECT_SIDES.length} onClick={() => setSides((s) => s + 1)}>
              {t('geometry4.concepts.demo.measure.nextSide')}
            </button>
          </Controls>
        </>
      ) : (
        <Status id="c1-measure-status">{t('geometry4.concepts.demo.measure.areaText', { count: 15 })}</Status>
      )}
    </div>
  );
}

// --------------------------------------------------------- names of polygons

export function NamesDemo() {
  const { t } = useTranslation();
  const [key, setKey] = useState<(typeof NAME_KEYS)[number]>('n3');
  const scene = useMemo(() => namedPolygonScene(key), [key]);
  const label = key === 'rectangle' || key === 'square' ? t(`geometry4.concepts.shape.${key}`) : t(`geometry4.concepts.shape.${NAME_SHAPE[Number(key.slice(1)) - 3]}`);
  return (
    <div className="c1-demo" data-testid="c1-demo-names" data-shape={key}>
      <Controls>
        {NAME_KEYS.map((k) => (
          <button key={k} type="button" className={`geo4-secondary c1-chip${key === k ? ' is-on' : ''}`} aria-pressed={key === k} data-testid={`c1-shape-${k}`} onClick={() => setKey(k)}>
            {k === 'rectangle' || k === 'square' ? t(`geometry4.concepts.shape.${k}`) : t(`geometry4.concepts.shape.${NAME_SHAPE[Number(k.slice(1)) - 3]}`)}
          </button>
        ))}
      </Controls>
      <GeoCanvas scene={scene} label={label} />
      <Status id="c1-names-status">{t(`geometry4.concepts.demo.names.${key}`)}</Status>
    </div>
  );
}

// ------------------------------------------------------------ triangle kinds

export function TriangleDemo() {
  const { t } = useTranslation();
  const [kind, setKind] = useState<(typeof TRI_KINDS)[number]>('equilateral');
  const [turn, setTurn] = useState(0);
  const scene = useMemo(() => {
    const base = TRI_BASE[kind];
    const moved = fitToStage(base.pts, { rotation: turn, margin: 56 });
    return { ...base.scene, points: base.scene.points.map((p, i) => ({ ...p, x: moved[i].x, y: moved[i].y })) } satisfies GeoScene;
  }, [kind, turn]);
  return (
    <div className="c1-demo" data-testid="c1-demo-triangles" data-kind={kind} data-turn={turn}>
      <Controls>
        {TRI_KINDS.map((k) => (
          <button key={k} type="button" className={`geo4-secondary c1-chip${kind === k ? ' is-on' : ''}`} aria-pressed={kind === k} data-testid={`c1-tri-${k}`} onClick={() => { setKind(k); setTurn(0); }}>
            {t(`geometry4.concepts.tri.${k === 'isosceles' ? 'isosceles' : k}.name`).replace(/ \(.*\)/, '')}
          </button>
        ))}
      </Controls>
      <GeoCanvas scene={scene} label={t(`geometry4.concepts.tri.${kind}.name`)} />
      <Status id="c1-tri-status">{t(`geometry4.concepts.demo.tri.${kind}`)} {turn !== 0 ? t('geometry4.concepts.demo.tri.rotated') : ''}</Status>
      <Controls>
        <button type="button" className="geo4-primary" data-testid="c1-tri-rotate" onClick={() => setTurn((x) => (x + 40) % 360)}>
          {t('geometry4.concepts.demo.tri.rotate')}
        </button>
      </Controls>
    </div>
  );
}

