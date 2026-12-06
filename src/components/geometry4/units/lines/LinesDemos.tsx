import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GeoCanvas } from '../../GeoCanvas';
import { areParallel, arePerpendicular, fitToStage, segmentKey, supportingLinesIntersection, dist, type Pt } from '../../../../geometry4/math';
import type { GeoScene } from '../../../../geometry4/scene';
import { sideRelations } from '../../../../geometry4/units/lines/polygons';
import { ltr } from '../../../../geometry4/format';
import '../../Geo4QuestionView.css';
import './LinesDemos.css';

const C = { x: 160, y: 160 };
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Two lines through points on either side of the centre, direction `deg`, `gap` apart. */
function parallelLinesScene(deg: number, gap: number, withDistance: boolean): GeoScene {
  const u = { x: Math.cos(rad(deg)), y: Math.sin(rad(deg)) };
  const n = { x: -u.y, y: u.x };
  const centres = [1, -1].map((s) => ({ x: C.x + n.x * (gap / 2) * s, y: C.y + n.y * (gap / 2) * s }));
  const points = centres.flatMap((o, i) => [
    { id: `p${i}a`, x: o.x - u.x * 50, y: o.y - u.y * 50, dot: false },
    { id: `p${i}b`, x: o.x + u.x * 50, y: o.y + u.y * 50, dot: false },
  ]);
  const scene: GeoScene = {
    points,
    lines: [
      { id: 'l0', a: 'p0a', b: 'p0b' },
      { id: 'l1', a: 'p1a', b: 'p1b' },
    ],
  };
  if (withDistance) {
    scene.points.push({ id: 'o0', x: centres[0].x, y: centres[0].y }, { id: 'o1', x: centres[1].x, y: centres[1].y });
    scene.segments = [{ id: 'd', a: 'o0', b: 'o1', dashed: true }];
  }
  return scene;
}

const pointById = (scene: GeoScene, id: string): Pt => scene.points.find((p) => p.id === id)!;

interface StepperProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  display: string;
  testid: string;
  smaller: string;
  larger: string;
  bigStep?: number;
}

/** A slider with minus/plus buttons: the non-drag, keyboard- and tap-friendly way to move a demo. */
function Stepper({ label, value, min, max, step, onChange, display, testid, smaller, larger, bigStep = step }: StepperProps) {
  const clamp = (v: number) => Math.max(min, Math.min(max, v));
  return (
    <div className="lines-demo-controls">
      <button type="button" className="lines-demo-step" aria-label={smaller} data-testid={`${testid}-minus`} onClick={() => onChange(clamp(value - bigStep))}>
        −
      </button>
      <input
        className="lines-demo-slider"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        data-testid={`${testid}-slider`}
        onChange={(event) => onChange(clamp(Number(event.target.value)))}
      />
      <button type="button" className="lines-demo-step" aria-label={larger} data-testid={`${testid}-plus`} onClick={() => onChange(clamp(value + bigStep))}>
        +
      </button>
      <span className="lines-demo-value" data-testid={`${testid}-value`} aria-live="polite">
        {display}
      </span>
    </div>
  );
}

export function StaticFigure({ scene, labelKey }: { scene: GeoScene; labelKey: string }) {
  const { t } = useTranslation();
  return <GeoCanvas scene={scene} label={t(labelKey)} />;
}

/** Demo 1: turn a pair of parallel lines together; they stay parallel. */
export function ParallelRotateDemo() {
  const { t } = useTranslation();
  const [deg, setDeg] = useState(20);
  const scene = useMemo(() => parallelLinesScene(deg, 90, false), [deg]);
  const p = (id: string) => pointById(scene, id);
  const parallel = areParallel(p('p0a'), p('p0b'), p('p1a'), p('p1b'));
  return (
    <div className="lines-demo" data-testid="demo-rotate">
      <GeoCanvas scene={scene} label={t('geometry4.lines.lesson.demo.rotateFigure')} />
      <Stepper
        label={t('geometry4.lines.lesson.demo.turnBoth')}
        value={deg}
        min={0}
        max={175}
        step={5}
        onChange={setDeg}
        display={`${deg}°`}
        testid="rotate"
        smaller={t('geometry4.lines.lesson.demo.turnLess')}
        larger={t('geometry4.lines.lesson.demo.turnMore')}
        bigStep={5}
      />
      <p className="lines-demo-status" data-testid="demo-rotate-status" data-parallel={String(parallel)}>
        {t(parallel ? 'geometry4.lines.lesson.demo.stillParallel' : 'geometry4.lines.lesson.demo.notParallel')}
      </p>
    </div>
  );
}

/** Demo 2: change the distance between the parallel lines; direction is untouched. */
export function ParallelDistanceDemo() {
  const { t } = useTranslation();
  const [gap, setGap] = useState(80);
  const scene = useMemo(() => parallelLinesScene(35, gap, true), [gap]);
  const p = (id: string) => pointById(scene, id);
  const parallel = areParallel(p('p0a'), p('p0b'), p('p1a'), p('p1b'));
  return (
    <div className="lines-demo" data-testid="demo-distance">
      <GeoCanvas scene={scene} label={t('geometry4.lines.lesson.demo.distanceFigure')} />
      <Stepper
        label={t('geometry4.lines.lesson.demo.distance')}
        value={gap}
        min={30}
        max={150}
        step={10}
        onChange={setGap}
        display={`${Math.round(dist(p('o0'), p('o1')) / 10)}`}
        testid="distance"
        smaller={t('geometry4.lines.lesson.demo.closer')}
        larger={t('geometry4.lines.lesson.demo.farther')}
      />
      <p className="lines-demo-status" data-testid="demo-distance-status" data-parallel={String(parallel)}>
        {t('geometry4.lines.lesson.demo.sameDistance')}
      </p>
    </div>
  );
}

/** Demo 3: turn one line until it is perpendicular; the right-angle marker appears only at exactly 90 degrees. */
export function PerpendicularDemo() {
  const { t } = useTranslation();
  const [turn, setTurn] = useState(62);
  const base = 20;
  const scene = useMemo<GeoScene>(() => {
    const dirA = { x: Math.cos(rad(base)), y: Math.sin(rad(base)) };
    const dirB = { x: Math.cos(rad(base + turn)), y: Math.sin(rad(base + turn)) };
    const at = (d: Pt, s: number) => ({ x: C.x + d.x * s, y: C.y + d.y * s });
    const perpendicular = arePerpendicular(C, at(dirA, 1), C, at(dirB, 1));
    return {
      points: [
        { id: 'X', ...C, dot: true },
        { id: 'a0', ...at(dirA, -120), dot: false },
        { id: 'a1', ...at(dirA, 120), dot: false },
        { id: 'b0', ...at(dirB, -120), dot: false },
        { id: 'b1', ...at(dirB, 120), dot: false },
      ],
      lines: [
        { id: 'la', a: 'a0', b: 'a1' },
        { id: 'lb', a: 'b0', b: 'b1' },
      ],
      angles: [{ id: 'ang', vertex: 'X', a: 'a1', b: 'b1', marker: perpendicular ? 'right' : 'arc' }],
    };
  }, [turn]);
  const perpendicular = scene.angles![0].marker === 'right';
  return (
    <div className="lines-demo" data-testid="demo-perpendicular">
      <GeoCanvas scene={scene} label={t('geometry4.lines.lesson.demo.perpFigure')} />
      <Stepper
        label={t('geometry4.lines.lesson.demo.turnOne')}
        value={turn}
        min={10}
        max={170}
        step={1}
        onChange={setTurn}
        display={`${turn}°`}
        testid="perp"
        smaller={t('geometry4.lines.lesson.demo.turnLess')}
        larger={t('geometry4.lines.lesson.demo.turnMore')}
        bigStep={1}
      />
      <div className="lines-demo-presets">
        <button type="button" className="geo4-secondary" data-testid="perp-snap" onClick={() => setTurn(90)}>
          {t('geometry4.lines.lesson.demo.makeRight')}
        </button>
      </div>
      <p className={`lines-demo-status${perpendicular ? ' is-right' : ''}`} data-testid="demo-perp-status" data-perpendicular={String(perpendicular)}>
        {t(perpendicular ? 'geometry4.lines.lesson.demo.isPerpendicular' : 'geometry4.lines.lesson.demo.notPerpendicular')}
      </p>
    </div>
  );
}

type ExtendCase = 'perpendicular' | 'oblique' | 'parallel';

const EXTEND_SEGMENTS: Record<ExtendCase, [Pt, Pt, Pt, Pt]> = {
  perpendicular: [{ x: 40, y: 250 }, { x: 130, y: 250 }, { x: 230, y: 60 }, { x: 230, y: 170 }],
  oblique: [{ x: 40, y: 250 }, { x: 120, y: 250 }, { x: 230, y: 60 }, { x: 190, y: 140 }],
  parallel: [{ x: 40, y: 230 }, { x: 130, y: 230 }, { x: 150, y: 110 }, { x: 260, y: 110 }],
};

/** Demo 4: extend two separate segments to see how their supporting lines relate. */
export function ExtendDemo() {
  const { t } = useTranslation();
  const [which, setWhich] = useState<ExtendCase>('perpendicular');
  const [extended, setExtended] = useState(false);
  const [s1a, s1b, s2a, s2b] = EXTEND_SEGMENTS[which];
  const meet = supportingLinesIntersection(s1a, s1b, s2a, s2b);
  const isPerp = arePerpendicular(s1a, s1b, s2a, s2b);
  const isPar = areParallel(s1a, s1b, s2a, s2b);
  const relation: ExtendCase = isPar ? 'parallel' : isPerp ? 'perpendicular' : 'oblique';
  const scene = useMemo<GeoScene>(() => {
    const points: GeoScene['points'] = [
      { id: 's1a', ...s1a },
      { id: 's1b', ...s1b },
      { id: 's2a', ...s2a },
      { id: 's2b', ...s2b },
    ];
    const scn: GeoScene = {
      points,
      segments: [
        { id: 'u', a: 's1a', b: 's1b' },
        { id: 'v', a: 's2a', b: 's2b' },
      ],
    };
    if (extended) {
      scn.lines = [
        { id: 'lu', a: 's1a', b: 's1b' },
        { id: 'lv', a: 's2a', b: 's2b' },
      ];
      if (meet) {
        points.push({ id: 'X', ...meet });
        const nearest = (idA: string, a: Pt, idB: string, b: Pt) => (dist(a, meet) <= dist(b, meet) ? idA : idB);
        if (isPerp) scn.angles = [{ id: 'right', vertex: 'X', a: nearest('s1a', s1a, 's1b', s1b), b: nearest('s2a', s2a, 's2b', s2b), marker: 'right' }];
      }
    }
    return scn;
  }, [extended, meet, isPerp, s1a, s1b, s2a, s2b]);
  const cases: ExtendCase[] = ['perpendicular', 'oblique', 'parallel'];
  return (
    <div className="lines-demo" data-testid="demo-extend">
      <GeoCanvas scene={scene} label={t('geometry4.lines.lesson.demo.extendFigure')} />
      <div className="lines-demo-presets" role="group" aria-label={t('geometry4.lines.lesson.demo.pickExample')}>
        {cases.map((c) => (
          <button key={c} type="button" className="lines-demo-step" aria-pressed={which === c} data-testid={`extend-case-${c}`} onClick={() => setWhich(c)}>
            {t(`geometry4.lines.lesson.demo.example.${c}`)}
          </button>
        ))}
      </div>
      <div className="lines-demo-presets">
        <button type="button" className="geo4-primary" aria-pressed={extended} data-testid="extend-toggle" onClick={() => setExtended((e) => !e)}>
          {t(extended ? 'geometry4.lines.lesson.demo.hideExtension' : 'geometry4.lines.lesson.demo.extend')}
        </button>
      </div>
      <p className="lines-demo-status" data-testid="demo-extend-status" data-relation={extended ? relation : 'hidden'}>
        {extended ? t(`geometry4.lines.lesson.demo.extended.${relation}`) : t('geometry4.lines.lesson.demo.extendHint')}
      </p>
    </div>
  );
}

type ShapeId = 'rectangle' | 'parallelogram' | 'trapezoid' | 'house' | 'lShape';
const SHAPES: Record<ShapeId, Pt[]> = {
  rectangle: [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 4 }, { x: 0, y: 4 }],
  parallelogram: [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 8, y: 4 }, { x: 2, y: 4 }],
  trapezoid: [{ x: 0, y: 0 }, { x: 8, y: 0 }, { x: 6, y: 4 }, { x: 2, y: 4 }],
  house: [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 4 }, { x: 3, y: 7 }, { x: 0, y: 4 }],
  lShape: [{ x: 0, y: 0 }, { x: 8, y: 0 }, { x: 8, y: 3 }, { x: 4, y: 3 }, { x: 4, y: 6 }, { x: 0, y: 6 }],
};
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** Demo 5: tap a side of a polygon to see which sides are parallel / perpendicular to it. */
export function PolygonSidesDemo() {
  const { t } = useTranslation();
  const [shape, setShape] = useState<ShapeId>('rectangle');
  const [selected, setSelected] = useState<number | null>(null);
  const world = SHAPES[shape];
  const n = world.length;
  const fitted = useMemo(() => fitToStage(world, { margin: 56 }), [world]);
  const relations = useMemo(() => (selected === null ? null : sideRelations(world, selected)), [world, selected]);
  const sideId = (i: number) => segmentKey(LETTERS[i], LETTERS[(i + 1) % n]);
  const scene = useMemo<GeoScene>(() => {
    const marked = new Set<number>(relations ? [selected!, ...relations.parallel] : []);
    const angles: NonNullable<GeoScene['angles']> = [];
    if (relations) {
      for (let v = 0; v < n; v += 1) {
        const prev = (v + n - 1) % n;
        const sidesHere = [prev, v];
        const other = sidesHere.find((s) => s !== selected);
        if (sidesHere.includes(selected!) && other !== undefined && relations.perpendicular.includes(other)) {
          angles.push({ id: `r${v}`, vertex: LETTERS[v], a: LETTERS[prev], b: LETTERS[(v + 1) % n], marker: 'right' });
        }
      }
    }
    return {
      points: fitted.map((p, i) => ({ id: LETTERS[i], x: p.x, y: p.y, label: LETTERS[i] })),
      segments: fitted.map((_, i) => ({ id: sideId(i), a: LETTERS[i], b: LETTERS[(i + 1) % n], ...(marked.has(i) ? { parallelMarks: 1 as const } : {}) })),
      angles,
    };
    // sideId and n are derived from `world`, which `fitted` already tracks
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitted, selected, relations]);
  const names = (list: number[]) => (list.length ? list.map((i) => ltr(`${LETTERS[i]}${LETTERS[(i + 1) % n]}`)).join(', ') : t('geometry4.lines.lesson.demo.none'));
  const shapes: ShapeId[] = ['rectangle', 'parallelogram', 'trapezoid', 'house', 'lShape'];
  return (
    <div className="lines-demo" data-testid="demo-polygon">
      <div className="lines-demo-presets" role="group" aria-label={t('geometry4.lines.lesson.demo.pickShape')}>
        {shapes.map((s) => (
          <button
            key={s}
            type="button"
            className="lines-demo-step"
            aria-pressed={shape === s}
            data-testid={`shape-${s}`}
            onClick={() => {
              setShape(s);
              setSelected(null);
            }}
          >
            {t(`geometry4.lines.lesson.demo.shape.${s}`)}
          </button>
        ))}
      </div>
      <GeoCanvas
        scene={scene}
        label={t('geometry4.lines.lesson.demo.polygonFigure')}
        interaction={{
          mode: 'select',
          target: 'segment',
          selected: selected === null ? [] : [sideId(selected)],
          onToggle: (id) => {
            const index = Array.from({ length: n }, (_, i) => i).find((i) => sideId(i) === id)!;
            setSelected((current) => (current === index ? null : index));
          },
        }}
        nameOf={(id) => id.replace('-', '')}
      />
      <p className="lines-demo-status" data-testid="demo-polygon-status" aria-live="polite">
        {relations && selected !== null ? (
          <>
            {t('geometry4.lines.lesson.demo.sideChosen', { side: ltr(`${LETTERS[selected]}${LETTERS[(selected + 1) % n]}`) })}
            <br />
            {t('geometry4.lines.lesson.demo.parallelTo', { sides: names(relations.parallel) })}
            <br />
            {t('geometry4.lines.lesson.demo.perpendicularTo', { sides: names(relations.perpendicular) })}
          </>
        ) : (
          t('geometry4.lines.lesson.demo.tapSide')
        )}
      </p>
    </div>
  );
}

