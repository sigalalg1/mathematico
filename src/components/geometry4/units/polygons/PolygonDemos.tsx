import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GeoCanvas } from '../../GeoCanvas';
import '../../Geo4QuestionView.css';
import './PolygonDemos.css';
import { classifyQuad, makePolygon, makeQuad, QUAD_KINDS, type QuadKind } from '../../../../geometry4/units/polygons/shapes';
import { DENT_POLYGON, GALLERY, poly, NON_POLYGON_IDS, POLYGON_IDS, RULE_IDS, rulesOf, type GalleryId } from './demoFigures';
import { lettersScene, markedQuadScene, singleFigureScene } from '../../../../geometry4/units/polygons/scenes';
import { gridScene, shapeProblem } from '../../../../geometry4/units/polygons/gridTasks';
import { nameKey } from '../../../../geometry4/units/polygons/common';
import { fitToStage, reflexVertices, validatePolygon, type Pt } from '../../../../geometry4/math';
import type { GeoScene } from '../../../../geometry4/scene';
import { createSeededRandom } from '../../../../utils/seededRandom';

const P = 'geometry4.polygons';

function useScene(id: GalleryId): GeoScene {
  return useMemo(() => singleFigureScene(createSeededRandom(1), GALLERY[id].fig, { rotations: [GALLERY[id].rotation] }), [id]);
}

function Thumb({ id, label }: { id: GalleryId; label: string }) {
  const scene = useScene(id);
  return <GeoCanvas scene={scene} label={label} className="geo4-thumb" />;
}

// ---------------------------------------------------------------- 1 & 2: gallery and rules

export function ExampleGallery({ rules = false }: { rules?: boolean }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'polygons' | 'not'>('polygons');
  const [selected, setSelected] = useState<GalleryId | null>(null);
  const ids = rules ? RULE_IDS : tab === 'polygons' ? POLYGON_IDS : NON_POLYGON_IDS;
  const fig = selected ? GALLERY[selected].fig : null;
  const r = fig ? rulesOf(fig) : null;
  const isPolygon = r ? r.closed && r.straight && r.noCross : false;
  return (
    <div className="poly-demo" data-testid="poly-gallery">
      {!rules && (
        <div className="poly-chips" role="group">
          <button type="button" className="poly-chip" aria-pressed={tab === 'polygons'} data-testid="gallery-tab-polygons" onClick={() => { setTab('polygons'); setSelected(null); }}>
            {t(`${P}.demo.tab.polygons`)}
          </button>
          <button type="button" className="poly-chip" aria-pressed={tab === 'not'} data-testid="gallery-tab-not" onClick={() => { setTab('not'); setSelected(null); }}>
            {t(`${P}.demo.tab.notPolygons`)}
          </button>
        </div>
      )}
      <div className="poly-cards">
        {ids.map((id) => (
          <button key={id} type="button" className="poly-card" aria-pressed={selected === id} data-testid={`gallery-${id}`} onClick={() => setSelected(id)}>
            <Thumb id={id} label={t(`${P}.demo.card.${id}`)} />
            <span>{t(`${P}.demo.card.${id}`)}</span>
          </button>
        ))}
      </div>
      <div className="poly-verdict" role="status" aria-live="polite" data-testid="gallery-verdict">
        {!selected && <p>{t(`${P}.demo.tapFigure`)}</p>}
        {selected && !rules && (
          <p>{GALLERY[selected].fig.kind === 'polygon' ? t(`${P}.demo.ex.${selected}`) : t(`${P}.fb.reason.${GALLERY[selected].fig.kind}`)}</p>
        )}
        {selected && rules && r && (
          <>
            <ul className="poly-rules">
              {([['closed', r.closed], ['straight', r.straight], ['noCross', r.noCross]] as const).map(([rule, ok]) => (
                <li key={rule} data-testid={`rule-${rule}`} data-ok={ok}>
                  <span aria-hidden="true">{ok ? '✓' : '✕'}</span> {t(`${P}.demo.rule.${rule}`)} <strong>{t(`${P}.demo.rule.${ok ? 'yes' : 'no'}`)}</strong>
                </li>
              ))}
            </ul>
            <p data-testid="rule-verdict">{t(`${P}.demo.rule.${isPolygon ? 'verdictYes' : 'verdictNo'}`)}</p>
          </>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 3: sides and vertices

const PARTS_POLYGON = makePolygon(createSeededRandom(31), 5, 'convex');

export function SidesVerticesDemo() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<'sides' | 'vertices'>('sides');
  const [selected, setSelected] = useState<string[]>([]);
  const [turns, setTurns] = useState(0);
  const n = PARTS_POLYGON.n;
  const scene = useMemo<GeoScene>(() => {
    const placed = fitToStage(PARTS_POLYGON.pts, { rotation: 10 + turns * 40, margin: 56 });
    return {
      points: placed.map((p, i) => ({ id: `v${i}`, ...p })),
      segments: placed.map((_, i) => ({ id: `s${i}`, a: `v${i}`, b: `v${(i + 1) % n}` })),
    };
  }, [turns, n]);
  const allIds = Array.from({ length: n }, (_, i) => `${mode === 'sides' ? 's' : 'v'}${i}`);
  const toggle = (id: string) => setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const change = (m: 'sides' | 'vertices') => {
    setMode(m);
    setSelected([]);
  };
  return (
    <div className="poly-demo" data-testid="poly-parts">
      <div className="poly-chips" role="group">
        {(['sides', 'vertices'] as const).map((m) => (
          <button key={m} type="button" className="poly-chip" aria-pressed={mode === m} data-testid={`parts-${m}`} onClick={() => change(m)}>
            {t(`${P}.demo.parts.${m}`)}
          </button>
        ))}
      </div>
      <GeoCanvas
        scene={scene}
        label={t(`${P}.lesson.parts.title`)}
        interaction={{ mode: 'select', target: mode === 'sides' ? 'segment' : 'point', selected, onToggle: toggle }}
        nameOf={(id) => `${t(`${P}.demo.parts.${id.startsWith('s') ? 'sides' : 'vertices'}`)} ${Number(id.slice(1)) + 1}`}
      />
      <p className="poly-count" role="status" aria-live="polite" data-testid="parts-count">
        {t(`${P}.demo.parts.count`, { count: selected.length, total: n })}
      </p>
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="parts-all" onClick={() => setSelected(allIds)}>
          {t(`${P}.demo.parts.all`)}
        </button>
        <button type="button" className="geo4-secondary" data-testid="parts-turn" onClick={() => setTurns((x) => x + 1)}>
          {t(`${P}.demo.parts.turn`)}
        </button>
      </div>
      {turns > 0 && <p data-testid="parts-same">{t(`${P}.demo.parts.same`, { n })}</p>}
    </div>
  );
}

// ---------------------------------------------------------------- 4: names

const NAME_FIGS = [3, 4, 5, 6, 7, 8].map((n) => makePolygon(createSeededRandom(40 + n), n, 'regular'));

export function NamesDemo() {
  const { t } = useTranslation();
  const rectangle = useMemo(() => singleFigureScene(createSeededRandom(1), poly([{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 1.6 }, { x: 0, y: 1.6 }]), { rotations: [0] }), []);
  const square = useMemo(() => singleFigureScene(createSeededRandom(1), poly([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }]), { rotations: [0] }), []);
  const scenes = useMemo(() => NAME_FIGS.map((fig, i) => singleFigureScene(createSeededRandom(1), fig, { rotations: [i * 7 + 8] })), []);
  return (
    <div className="poly-demo" data-testid="poly-names">
      <div className="poly-cards">
        {NAME_FIGS.map((fig, i) => (
          <figure key={fig.n} className="poly-card" data-testid={`name-card-${fig.n}`}>
            <GeoCanvas scene={scenes[i]} label={t(nameKey(fig.n))} className="geo4-thumb" />
            <figcaption>
              <strong>{t(nameKey(fig.n))}</strong>
              <span>{t(`${P}.demo.names.caption`, { n: fig.n })}</span>
            </figcaption>
          </figure>
        ))}
        <figure className="poly-card" data-testid="name-card-rectangle">
          <GeoCanvas scene={rectangle} label={t(`${P}.demo.names.rectangle`)} className="geo4-thumb" />
          <figcaption>
            <strong>{t(`${P}.demo.names.rectangle`)}</strong>
            <span>{t(`${P}.demo.names.caption`, { n: 4 })}</span>
          </figcaption>
        </figure>
        <figure className="poly-card" data-testid="name-card-square">
          <GeoCanvas scene={square} label={t(`${P}.demo.names.square`)} className="geo4-thumb" />
          <figcaption>
            <strong>{t(`${P}.demo.names.square`)}</strong>
            <span>{t(`${P}.demo.names.caption`, { n: 4 })}</span>
          </figcaption>
        </figure>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 5: explorer

type ExploreStyle = 'regular' | 'uneven' | 'dent';
const STYLE_OF: Record<ExploreStyle, 'regular' | 'convex' | 'concave'> = { regular: 'regular', uneven: 'convex', dent: 'concave' };

export function PolygonExplorer() {
  const { t } = useTranslation();
  const [n, setN] = useState(5);
  const [style, setStyle] = useState<ExploreStyle>('regular');
  const [turn, setTurn] = useState(0);
  const [seed, setSeed] = useState(1);
  const shape = useMemo(() => makePolygon(createSeededRandom(seed * 97 + n * 7 + (style === 'regular' ? 1 : style === 'uneven' ? 2 : 3)), n, STYLE_OF[style]), [n, style, seed]);
  const scene = useMemo(() => singleFigureScene(createSeededRandom(1), shape, { rotations: [18 + turn] }), [shape, turn]);
  const valid = validatePolygon(shape.pts).ok;
  const setCount = (next: number) => {
    setN(next);
    if (next < 4 && style === 'dent') setStyle('uneven');
  };
  return (
    <div className="poly-demo" data-testid="poly-explorer">
      <GeoCanvas scene={scene} label={t(nameKey(n))} />
      <div className="poly-facts" role="status" aria-live="polite">
        <p data-testid="explore-counts">{t(`${P}.demo.explore.counts`, { n })}</p>
        <p>
          <strong data-testid="explore-name">{t(nameKey(n))}</strong>
        </p>
        <p data-testid="explore-dentinfo">{t(`${P}.demo.explore.${shape.convex ? 'dentNo' : 'dentYes'}`)}</p>
        {valid && <p>{t(`${P}.demo.explore.valid`)}</p>}
      </div>
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="explore-fewer" disabled={n <= 3} onClick={() => setCount(n - 1)}>
          {t(`${P}.demo.explore.fewer`)}
        </button>
        <button type="button" className="geo4-secondary" data-testid="explore-more" disabled={n >= 8} onClick={() => setCount(n + 1)}>
          {t(`${P}.demo.explore.more`)}
        </button>
      </div>
      <div className="poly-chips" role="group">
        {(['regular', 'uneven', 'dent'] as const).map((s) => (
          <button key={s} type="button" className="poly-chip" aria-pressed={style === s} disabled={s === 'dent' && n < 4} data-testid={`explore-${s}`} onClick={() => setStyle(s)}>
            {t(`${P}.demo.explore.${s}`)}
          </button>
        ))}
      </div>
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="explore-turn" onClick={() => setTurn((x) => x + 35)}>
          {t(`${P}.demo.explore.turn`)}
        </button>
        <button type="button" className="geo4-secondary" data-testid="explore-another" disabled={style === 'regular'} onClick={() => setSeed((x) => x + 1)}>
          {t(`${P}.demo.explore.another`)}
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 6: the dent


export function DentDemo() {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<string[]>([]);
  const scene = useMemo(() => {
    const s = lettersScene(DENT_POLYGON.pts, 25);
    return { ...s, points: s.points.map((p) => ({ ...p, label: undefined })) };
  }, []);
  const dents = reflexVertices(DENT_POLYGON.pts).map((i) => `v${i}`);
  const last = picked[picked.length - 1];
  return (
    <div className="poly-demo" data-testid="poly-dent">
      <p>{t(`${P}.demo.dent.tap`)}</p>
      <GeoCanvas
        scene={scene}
        label={t(`${P}.lesson.dent.title`)}
        interaction={{ mode: 'select', target: 'point', selected: picked, onToggle: (id) => setPicked([id]) }}
        marks={last ? { [last]: dents.includes(last) ? 'correct' : 'wrong' } : {}}
      />
      {last && (
        <p className="poly-verdict" role="status" aria-live="polite" data-testid="dent-feedback">
          {t(`${P}.demo.dent.${dents.includes(last) ? 'right' : 'wrong'}`)}
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- 7: squares and rectangles

export function QuadDemo() {
  const { t } = useTranslation();
  const [kind, setKind] = useState<QuadKind>('rectangle');
  const pts = useMemo(() => makeQuad(createSeededRandom(QUAD_KINDS.indexOf(kind) + 50), kind), [kind]);
  const scene = useMemo(() => markedQuadScene(pts, kind, 14), [pts, kind]);
  const truth = classifyQuad(pts);
  const right = truth === 'square' || truth === 'rectangle';
  const equal = truth === 'square' || truth === 'rhombus';
  return (
    <div className="poly-demo" data-testid="poly-quad">
      <p>{t(`${P}.demo.quad.pick`)}</p>
      <div className="poly-chips" role="group">
        {QUAD_KINDS.map((k) => (
          <button key={k} type="button" className="poly-chip" aria-pressed={kind === k} data-testid={`quad-${k}`} onClick={() => setKind(k)}>
            {t(`${P}.demo.quad.k.${k}`)}
          </button>
        ))}
      </div>
      <GeoCanvas scene={scene} label={t(`${P}.demo.quad.k.${kind}`)} />
      <div className="poly-facts" role="status" aria-live="polite">
        <p data-testid="quad-right">{t(`${P}.demo.quad.${right ? 'rightYes' : 'rightNo'}`)}</p>
        <p data-testid="quad-equal">{t(`${P}.demo.quad.${equal ? 'equalYes' : 'equalNo'}`)}</p>
        <p data-testid="quad-verdict">{t(`${P}.fb.quad.${truth}`)}</p>
        {truth === 'square' && <p data-testid="quad-squareIsRect">{t(`${P}.demo.quad.squareIsRect`)}</p>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 8: build your own

export function GridBuilderDemo() {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<Pt[]>([]);
  const scene = useMemo(() => gridScene(), []);
  const onPick = (x: number, y: number) =>
    setPicked((current) => {
      const last = current[current.length - 1];
      if (last && last.x === x && last.y === y) return current.slice(0, -1);
      if (current.some((p) => p.x === x && p.y === y) || current.length >= 10) return current;
      return [...current, { x, y }];
    });
  const problem = picked.length >= 3 ? shapeProblem(picked) : null;
  const n = picked.length;
  return (
    <div className="poly-demo" data-testid="poly-builder">
      <GeoCanvas scene={scene} label={t(`${P}.lesson.build.title`)} interaction={{ mode: 'grid', picked, closed: true, onPick }} />
      <p className={`poly-verdict${problem ? ' is-problem' : ''}`} role="status" aria-live="polite" data-testid="build-status">
        {n < 3 && t(`${P}.demo.build.empty`)}
        {n >= 3 && problem && t(problem.key, problem.params)}
        {n >= 3 && !problem && (
          <>
            {t(`${P}.demo.build.ok`, { n })}{' '}
            {n <= 8 ? (
              <>
                {t(`${P}.demo.build.named`)}
                <strong>{t(nameKey(n))}</strong>
              </>
            ) : (
              t(`${P}.demo.build.many`, { n })
            )}
          </>
        )}
      </p>
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="build-undo" disabled={n === 0} onClick={() => setPicked((c) => c.slice(0, -1))}>
          {t('geometry4.common.undo')}
        </button>
        <button type="button" className="geo4-secondary" data-testid="build-reset" disabled={n === 0} onClick={() => setPicked([])}>
          {t('geometry4.common.reset')}
        </button>
      </div>
    </div>
  );
}
