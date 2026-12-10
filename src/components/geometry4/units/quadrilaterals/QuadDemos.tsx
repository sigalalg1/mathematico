import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { GeoCanvas } from '../../GeoCanvas';
import { PieceBoard } from './PieceBoard';
import { cornerDegrees, quadFacts, quadMemberships, QUAD_KIND_NAMES, type QuadName } from '../../../../geometry4/exact';
import type { Pt } from '../../../../geometry4/math';
import { analyzePieces, type Piece } from '../../../../geometry4/trianglePieces';
import { makeLatticeQuad, type LatticeKind } from '../../../../geometry4/units/quadrilaterals/figures';
import { gridQuadScene, quadScene, sideId, sideName, VERTEX_LETTERS } from '../../../../geometry4/units/quadrilaterals/scenes';
import { BOARD } from '../../../../geometry4/units/quadrilaterals/compose';
import { gridPx } from '../../../../geometry4/units/lines/figures';
import { createSeededRandom } from '../../../../utils/seededRandom';
import './QuadDemos.css';

const P = 'geometry4.quadrilaterals';

const nameLabel = (t: (key: string) => string, name: QuadName) => t(`${P}.names.${name === 'other' ? 'other' : name}`);

// ------------------------------------------------------------------ 1: parts of a quadrilateral

const PARTS_QUAD: Pt[] = [{ x: 0, y: 1 }, { x: 5, y: 0 }, { x: 6, y: 4 }, { x: 1, y: 5 }];

/** Tap a side: its opposite side and its two adjacent sides are named. */
export function SidesDemo() {
  const { t } = useTranslation();
  const [side, setSide] = useState(0);
  const scene = useMemo(() => quadScene(PARTS_QUAD, { letters: true, rotation: 0 }), []);
  const ids = [0, 1, 2, 3].map((i) => sideId(i, true));
  return (
    <div className="quad-demo" data-testid="quad-sides">
      <GeoCanvas
        scene={scene}
        label={t(`${P}.demo.sides.canvas`)}
        interaction={{ mode: 'select', target: 'segment', selected: [ids[side]], onToggle: (id) => setSide(Math.max(0, ids.indexOf(id))) }}
        marks={{ [ids[(side + 2) % 4]]: 'correct' }}
      />
      <div className="quad-facts" role="status" aria-live="polite">
        <p data-testid="sides-chosen">{t(`${P}.demo.sides.chosen`, { side: sideName(side) })}</p>
        <p data-testid="sides-opposite">{t(`${P}.demo.sides.opposite`, { side: sideName(side + 2) })}</p>
        <p data-testid="sides-adjacent">{t(`${P}.demo.sides.adjacent`, { a: sideName(side + 1), b: sideName(side + 3) })}</p>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ 2/3: explore the families

const EXPLORER_KINDS: { id: string; kind: LatticeKind }[] = [
  { id: 'square', kind: 'square' },
  { id: 'rectangle', kind: 'rectangle' },
  { id: 'rhombus', kind: 'rhombus' },
  { id: 'parallelogram', kind: 'parallelogram' },
  { id: 'trapezoid', kind: 'trapezoid' },
  { id: 'kite', kind: 'kite' },
  { id: 'other', kind: 'other' },
];

/**
 * Pick a family, turn it, see its markings and the exact facts. The figure is
 * a lattice quadrilateral, so the facts shown are exact; turning is display only.
 */
export function FamilyExplorer({ start = 'rectangle' }: { start?: string }) {
  const { t } = useTranslation();
  const [choice, setChoice] = useState(start);
  const [version, setVersion] = useState(0);
  const [turns, setTurns] = useState(0);
  const [marked, setMarked] = useState(true);
  const entry = EXPLORER_KINDS.find((e) => e.id === choice) ?? EXPLORER_KINDS[0];
  const quad = useMemo(() => {
    const index = EXPLORER_KINDS.indexOf(entry) + 1;
    return makeLatticeQuad(createSeededRandom(index * 101 + version * 7), entry.kind, { orientation: version === 0 && entry.kind !== 'rhombus' ? 'axis' : 'any', maxExtent: 8 });
  }, [entry, version]);
  const scene = useMemo(
    () => quadScene(quad.pts, { rotation: turns * 37, letters: false, info: marked ? { right: true, ticks: true, parallel: true } : {} }),
    [quad, turns, marked],
  );
  const f = quad.facts;
  const member = quadMemberships(f);
  const fits = QUAD_KIND_NAMES.filter((n) => member[n] && n !== 'kite');
  const equal = f.allSidesEqual ? 'all' : f.oppositeSidesEqual ? 'opposite' : 'none';
  return (
    <div className="quad-demo" data-testid="quad-explorer">
      <p>{t(`${P}.demo.explore.pick`)}</p>
      <div className="quad-chips" role="group" aria-label={t(`${P}.demo.explore.pick`)}>
        {EXPLORER_KINDS.map((e) => (
          <button
            key={e.id}
            type="button"
            className="quad-chip"
            aria-pressed={choice === e.id}
            data-testid={`explore-${e.id}`}
            onClick={() => {
              setChoice(e.id);
              setVersion(0);
            }}
          >
            {t(`${P}.names.${e.id}`)}
          </button>
        ))}
      </div>
      <GeoCanvas scene={scene} label={t(`${P}.names.${f.name === 'other' ? 'other' : f.name}`)} />
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="explore-turn" onClick={() => setTurns((x) => x + 1)}>
          {t(`${P}.demo.explore.turn`)}
        </button>
        <button type="button" className="geo4-secondary" data-testid="explore-another" onClick={() => setVersion((v) => v + 1)}>
          {t(`${P}.demo.explore.another`)}
        </button>
        <button type="button" className="geo4-secondary" data-testid="explore-marks" aria-pressed={marked} onClick={() => setMarked((m) => !m)}>
          {t(`${P}.demo.explore.${marked ? 'hideMarks' : 'showMarks'}`)}
        </button>
      </div>
      <div className="quad-facts" role="status" aria-live="polite">
        <p data-testid="explore-right">{t(`${P}.demo.explore.right`, { n: f.rightCorners.length })}</p>
        <p data-testid="explore-parallel">{t(`${P}.demo.explore.parallel`, { n: f.parallelPairCount })}</p>
        <p data-testid="explore-equal">{t(`${P}.demo.explore.equal.${equal}`)}</p>
        <p data-testid="explore-fits">{t(`${P}.demo.explore.fits`)}</p>
        <ul className="quad-names" data-testid="explore-names">
          {fits.length === 0 && <li className="is-top">{nameLabel(t, 'other')}</li>}
          {fits.map((n) => (
            <li key={n} className={n === f.name ? 'is-top' : undefined}>
              {nameLabel(t, n)}
            </li>
          ))}
          {f.name === 'kite' && <li className="is-top">{nameLabel(t, 'kite')}</li>}
        </ul>
        {f.name === 'trapezoid' && <p data-testid="explore-convention">{t(`${P}.demo.explore.trapezoidRule`)}</p>}
        {f.isSquare && <p data-testid="explore-squareIsRect">{t(`${P}.demo.explore.squareIsRect`)}</p>}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ 4: is it exactly a right angle?

const START: Pt[] = [{ x: 1, y: 6 }, { x: 7, y: 6 }, { x: 7, y: 2 }, { x: 1, y: 2 }];

/** Move corner D with the arrow buttons; every corner is tested exactly, and the angle in degrees is shown for comparison. */
export function PreciseCheck() {
  const { t } = useTranslation();
  const [d, setD] = useState<Pt>(START[3]);
  const pts = [START[0], START[1], START[2], d];
  const facts = quadFacts(pts);
  const move = (dx: number, dy: number) => setD((p) => ({ x: Math.min(8, Math.max(0, p.x + dx)), y: Math.min(8, Math.max(0, p.y + dy)) }));
  // A shape that is not a proper quadrilateral (crossing or flat) is shown as its four points only.
  const scene = facts ? gridQuadScene(pts, { letters: true, info: { right: true } }) : gridQuadScene(START, { letters: true, outline: false, info: {} });
  const shown = facts ? scene : { ...scene, points: scene.points.map((p, i) => ({ ...p, x: gridPx(pts[i].x), y: gridPx(pts[i].y) })) };
  return (
    <div className="quad-demo" data-testid="quad-precise">
      <GeoCanvas scene={shown} label={t(`${P}.demo.precise.canvas`)} />
      <div className="quad-arrows" role="group" aria-label={t(`${P}.demo.precise.move`)}>
        <button type="button" className="quad-chip quad-up" data-testid="precise-up" aria-label={t(`${P}.demo.precise.up`)} onClick={() => move(0, -1)}>↑</button>
        <button type="button" className="quad-chip quad-left" data-testid="precise-left" aria-label={t(`${P}.demo.precise.left`)} onClick={() => move(-1, 0)}>←</button>
        <button type="button" className="quad-chip quad-down" data-testid="precise-down" aria-label={t(`${P}.demo.precise.down`)} onClick={() => move(0, 1)}>↓</button>
        <button type="button" className="quad-chip quad-right" data-testid="precise-right" aria-label={t(`${P}.demo.precise.right`)} onClick={() => move(1, 0)}>→</button>
      </div>
      <div className="quad-facts" role="status" aria-live="polite">
        {!facts && <p data-testid="precise-invalid">{t(`${P}.demo.precise.invalid`)}</p>}
        {facts && (
          <>
            <ul className="quad-corner-list" data-testid="precise-corners">
              {pts.map((_, i) => {
                const right = facts.cornerDot[i] === 0;
                return (
                  <li key={i} className={right ? 'is-right' : undefined} data-right={right}>
                    {t(`${P}.demo.precise.corner`, { v: VERTEX_LETTERS[i], deg: Math.round(cornerDegrees(pts, i)) })} {t(`${P}.demo.precise.${right ? 'isRight' : 'notRight'}`)}
                  </li>
                );
              })}
            </ul>
            <p data-testid="precise-verdict">{t(`${P}.demo.precise.verdict.${facts.name === 'other' ? 'other' : facts.name}`)}</p>
          </>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ 5: build from triangles

/** Free play on the snap board; what the pieces make is named exactly. */
export function ComposeDemo() {
  const { t } = useTranslation();
  const [pieces, setPieces] = useState<Piece[]>([]);
  const a = analyzePieces(pieces, BOARD);
  let status = t(`${P}.demo.compose.empty`);
  if (a.status === 'overlap' || a.status === 'badPiece') status = t(`${P}.fb.compose.overlap`);
  else if (a.status === 'separate') status = t(`${P}.fb.compose.separate`);
  else if (a.status === 'touching') status = t(`${P}.fb.compose.touching`);
  else if (a.status === 'ok') {
    status = a.facts
      ? t(`${P}.demo.compose.made`, { n: a.pieceCount, name: nameLabel(t, a.facts.name) })
      : t(`${P}.demo.compose.corners`, { n: a.pieceCount, corners: a.cornerCount });
  }
  return (
    <div className="quad-demo" data-testid="quad-compose">
      <PieceBoard board={BOARD} pieces={pieces} onChange={setPieces} label={t(`${P}.board.label`)} />
      <p className="geo4-note" role="status" aria-live="polite" data-testid="compose-status">{status}</p>
      <p className="geo4-note" data-testid="compose-demo-count">{t(`${P}.demo.compose.placed`, { n: pieces.length })}</p>
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="compose-clear" disabled={pieces.length === 0} onClick={() => setPieces([])}>
          {t('geometry4.common.reset')}
        </button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ 6: triangles live in their own unit

export function TrianglesLink() {
  const { t } = useTranslation();
  return (
    <div className="quad-demo">
      <Link className="geo4-primary geo4-link-button" to="/grade/4/geometry/triangles/learn" data-testid="quad-triangles-link">
        {t(`${P}.demo.trianglesLink`)}
      </Link>
    </div>
  );
}
